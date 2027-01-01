import { ADOPTION_UNLOCKS, SPECIES, STARTER_SPECIES, getSpecies } from './game-data.js';
import { createHome, normalizeHome } from './interior-data.js';

// Competiciones que existen (las claves de completedContests también incluyen categorías de productos).
const COMPETITION_IDS = ['frisbee', 'ball', 'race', 'obstacle', 'aquatic', 'battle'];
const LEVEL_LABELS = { novato: 'Novato', aprendiz: 'Aprendiz', veterano: 'Veterano', maestro: 'Maestro', campeonato: 'Campeonato' };
const COMPETITION_LABELS = { frisbee: 'el lanzamiento de frisbee', ball: 'el lanzamiento de pelota', race: 'la carrera limpia', obstacle: 'la carrera de obstáculos', aquatic: 'la carrera acuática', battle: 'los combates' };

export function countWins(state, level) {
  return (state.progression?.completedContests ?? [])
    .filter((key) => {
      const [competition, wonLevel] = key.split(':');
      return COMPETITION_IDS.includes(competition) && (!level || wonLevel === level);
    }).length;
}

// ¿Se puede adoptar ya esta familia en el Criadero?
export function isSpeciesUnlocked(state, speciesId) {
  const rule = ADOPTION_UNLOCKS[speciesId];
  if (!rule) return true;
  if (rule.type === 'veteranWins') return countWins(state, 'veterano') >= rule.amount;
  if (rule.type === 'contest') return (state.progression?.completedContests ?? []).includes(`${rule.contest}:${rule.level}`);
  return false;
}

// ¿Ha llevado algún Glob a su forma máxima? En las familias de 4 formas basta con la forma 3.
export function hasReachedMaxEvolution(state) {
  const reached = [
    ...getAllGlobs(state).map((glob) => ({ speciesId: glob.speciesId, evolution: glob.evolution ?? 0 })),
    ...(state.memorial ?? []).map((entry) => ({ speciesId: entry.speciesId, evolution: entry.evolution ?? 0 })),
    ...(state.purchasableEvolutions ?? []).map((key) => ({ speciesId: key.split(':')[0], evolution: Number(key.split(':')[1]) })),
  ];
  return reached.some(({ speciesId, evolution }) => {
    const forms = getSpecies(speciesId).forms.length;
    return evolution >= Math.min(forms - 1, 2);
  });
}

export function getProgressCounts(state) {
  return {
    wins: (level) => countWins(state, level),
    walks: state.stats?.walks ?? 0,
    maxEvolutionReached: hasReachedMaxEvolution(state),
  };
}

export function describeSpeciesUnlock(speciesId) {
  const rule = ADOPTION_UNLOCKS[speciesId];
  if (!rule) return '';
  if (rule.type === 'veteranWins') return rule.amount === 1 ? 'Gana una competición en Veterano' : `Gana ${rule.amount} competiciones distintas en Veterano`;
  return `Gana ${COMPETITION_LABELS[rule.contest] ?? rule.contest} en ${LEVEL_LABELS[rule.level] ?? rule.level}`;
}

const SAVE_KEY = 'take-a-glob-care:save-v1';
const DAY_MS = 86_400_000;
// A partir de estos días sin cuidados, Bombot avisa al abrir el juego.
export const NEGLECT_WARNING_DAYS = 7;
// Si se queda sin Globs y no le llegan las PyCoins, Bombot regala uno de estas familias.
export const GIFT_SPECIES = ['green', 'yellow'];

/* ------------------------------------------------------------------ */
/* Descuido y muerte                                                   */
/* ------------------------------------------------------------------ */

// Cuidar = darle de comer, de beber, limpiarlo o hacerle mimos.
export function markCared(glob, now = Date.now()) {
  glob.lastCaredAt = now;
}

export function getNeglectDays(glob, now = Date.now()) {
  return Math.max(0, (now - (glob.lastCaredAt ?? now)) / DAY_MS);
}

// Un Glob agotado aguanta algo menos sin cuidados, pero el sueño nunca es la causa principal.
export function getNeglectLimit(glob) {
  const base = getSpecies(glob.speciesId).neglectDays ?? 18;
  return (glob.rest ?? 100) <= 0 ? base * 0.9 : base;
}

// ——— Sueño ———
// rest: 100 = descansado, 0 = agotado. Baja con el tiempo y con las actividades, y sube durmiendo.
export const REST_DECAY_PER_HOUR = 3;
// Desde 0 necesita cinco horas como máximo para descansar por completo.
export const REST_GAIN_PER_HOUR = 20;
export const TOO_TIRED_REST = 5;
export const REST_COSTS = { contest: 8, rhythm: 4, walk: 6 };

// Los Instantánea Stuneadora se cansan antes; los Granate casi nunca.
export function getRestCostFactor(glob) {
  if (getSpecies(glob.speciesId).tiresFast) return 1.5;
  if (glob.speciesId === 'garnet') return 0.4;
  return 1;
}

export function isAsleep(glob) {
  return typeof glob?.sleepingSince === 'number';
}

export function startSleep(glob, now = Date.now()) {
  if (isAsleep(glob)) return false;
  glob.sleepingSince = now;
  return true;
}

export function wakeGlob(glob) {
  if (!isAsleep(glob)) return false;
  glob.sleepingSince = null;
  return true;
}

export function isRestProtected(glob, now = Date.now()) {
  return Number(glob?.restProtectedUntil ?? 0) > now;
}

export function protectRest(glob, hours, now = Date.now()) {
  const until = now + Math.max(0, hours) * 3_600_000;
  glob.restProtectedUntil = Math.max(Number(glob.restProtectedUntil ?? 0), until);
  return glob.restProtectedUntil;
}

export function restoreRest(glob, amount) {
  const before = glob.rest ?? 100;
  glob.rest = clamp(before + Math.max(0, amount));
  if (glob.rest >= 100) glob.sleepingSince = null;
  return glob.rest - before;
}

export function spendRest(glob, amount, now = Date.now()) {
  if (isRestProtected(glob, now)) return 0;
  const before = glob.rest ?? 100;
  glob.rest = clamp(before - amount);
  return before - glob.rest;
}

// Multiplicador suave: descansado (60 o más) rinde entero; agotado, al 75 %.
export function getRestFactor(glob) {
  const rest = glob?.rest ?? 100;
  return rest >= 60 ? 1 : 0.75 + 0.25 * (rest / 60);
}

// Motivo por el que no quiere hacer una actividad ahora mismo (null si puede).
export function getActivityBlock(glob) {
  if (!glob) return null;
  if (isAsleep(glob)) return `${glob.name} está durmiendo. Despiértalo antes de hacer actividades.`;
  if ((glob.rest ?? 100) < TOO_TIRED_REST) return `${glob.name} tiene demasiado sueño y no quiere moverse. Déjalo dormir un rato.`;
  return null;
}

export function getRestStatus(glob, now = Date.now()) {
  const rest = Math.round(glob?.rest ?? 100);
  if (isAsleep(glob)) return 'Durmiendo';
  if (isRestProtected(glob, now)) return 'Con energía (café)';
  if (rest >= 60) return 'Descansado';
  if (rest >= 30) return 'Con sueño';
  if (rest >= TOO_TIRED_REST) return 'Muy cansado';
  return 'Agotado';
}

// Revisa los Globs de casa (los de la residencia los cuida Bombot y no corren peligro).
// Los que superan sus días sin cuidados mueren: se quitan de casa, quedan en el recuerdo
// y sus formas evolucionadas se guardan en el Criadero.
export function checkNeglect(state, now = Date.now()) {
  const died = [];
  const warnings = [];
  state.globs.forEach((glob) => {
    const days = getNeglectDays(glob, now);
    if (days >= getNeglectLimit(glob)) died.push({ glob, days: Math.floor(days) });
    else if (days >= NEGLECT_WARNING_DAYS) warnings.push({ glob, days: Math.floor(days), left: Math.max(1, Math.ceil(getNeglectLimit(glob) - days)) });
  });
  if (!died.length) return { died, warnings, broughtHome: null };

  died.forEach(({ glob, days }) => {
    for (let form = 1; form <= (glob.evolution ?? 0); form += 1) {
      const key = `${glob.speciesId}:${form}`;
      if (!state.purchasableEvolutions.includes(key)) state.purchasableEvolutions.push(key);
    }
    state.memorial.push({ name: glob.name, speciesId: glob.speciesId, evolution: glob.evolution ?? 0, level: glob.level, adoptedAt: glob.adoptedAt, diedAt: now, daysNeglected: days });
  });
  const deadIds = new Set(died.map(({ glob }) => glob.id));
  state.globs = state.globs.filter((glob) => !deadIds.has(glob.id));

  // Si la casa se queda vacía pero hay alguien en la residencia, vuelve a casa.
  let broughtHome = null;
  if (!state.globs.length && state.residence.length) {
    broughtHome = state.residence.shift();
    broughtHome.lastCaredAt = now;
    state.globs.push(broughtHome);
  }
  if (!state.globs.some((glob) => glob.id === state.activeGlobId)) state.activeGlobId = state.globs[0]?.id ?? null;
  saveState(state);
  return { died, warnings, broughtHome };
}

// Cuando no queda ningún Glob: si tiene PyCoins para alguno, debe comprarlo (como castigo);
// si no, Bombot le regala uno a elegir entre el Verde y el Ducky.
export function getRestartOptions(state) {
  const available = SPECIES.filter((species) => isSpeciesUnlocked(state, species.id));
  const cheapest = Math.min(...available.map((species) => species.adoptionCost));
  if (state.currencies.pycoins >= cheapest) {
    return { mode: 'buy', species: available.map((species) => ({ id: species.id, cost: species.adoptionCost, affordable: state.currencies.pycoins >= species.adoptionCost })) };
  }
  return { mode: 'gift', species: GIFT_SPECIES.map((id) => ({ id, cost: 0, affordable: true })) };
}
const MAX_OFFLINE_HOURS = 8;
export const EVOLUTION_THRESHOLDS = [180, 420, 760];

const clamp = (value, min = 0, max = 100) => Math.max(min, Math.min(max, value));

// Solo puede haber 3 Globs en casa a la vez. Hasta 7 más se quedan en la residencia de Bombot.
export const HOME_LIMIT = 3;
export const RESIDENCE_LIMIT = 7;
export const GLOB_ACCOUNT_HOME_LIMIT = 5;
export const GLOB_ACCOUNT_RESIDENCE_LIMIT = 10;

export function getHomeLimit(state) {
  return state?.accountTier === 'glob' ? GLOB_ACCOUNT_HOME_LIMIT : HOME_LIMIT;
}

export function getResidenceLimit(state) {
  return state?.accountTier === 'glob' ? GLOB_ACCOUNT_RESIDENCE_LIMIT : RESIDENCE_LIMIT;
}

export function getAllGlobs(state) {
  return [...state.globs, ...(state.residence ?? [])];
}

// Dónde iría un Glob nuevo: a casa si hay sitio, si no a la residencia, o a ningún sitio.
export function getNewGlobDestination(state) {
  if (state.globs.length < getHomeLimit(state)) return 'home';
  if ((state.residence ?? []).length < getResidenceLimit(state)) return 'residence';
  return null;
}

function placeNewGlob(state, glob, destination) {
  if (destination === 'home') {
    state.globs.push(glob);
    state.activeGlobId = glob.id;
  } else {
    state.residence.push(glob);
  }
}

// Deja un Glob de casa en la residencia. Siempre debe quedar al menos uno en casa.
export function storeInResidence(state, id) {
  const glob = state.globs.find((candidate) => candidate.id === id);
  if (!glob) return { ok: false, reason: 'missing' };
  if (state.globs.length <= 1) return { ok: false, reason: 'last' };
  if (state.residence.length >= getResidenceLimit(state)) return { ok: false, reason: 'residence-full' };
  state.globs = state.globs.filter((candidate) => candidate.id !== id);
  state.residence.push(glob);
  if (state.activeGlobId === id) state.activeGlobId = state.globs[0].id;
  saveState(state);
  return { ok: true, glob };
}

// Despide a un Glob para siempre (abandono o sustitución). Su progreso se pierde, pero las formas
// evolucionadas que llegó a alcanzar quedan guardadas en el Criadero para poder adoptarlas de nuevo.
// No se permite dejar la casa vacía.
export function abandonGlob(state, id) {
  const atHome = state.globs.some((glob) => glob.id === id);
  const glob = atHome ? state.globs.find((candidate) => candidate.id === id) : state.residence.find((candidate) => candidate.id === id);
  if (!glob) return { ok: false, reason: 'missing' };
  if (atHome && state.globs.length <= 1) return { ok: false, reason: 'last' };

  const keptForms = [];
  for (let form = 1; form <= (glob.evolution ?? 0); form += 1) {
    const key = `${glob.speciesId}:${form}`;
    if (!state.purchasableEvolutions.includes(key)) state.purchasableEvolutions.push(key);
    keptForms.push(form);
  }

  if (atHome) {
    state.globs = state.globs.filter((candidate) => candidate.id !== id);
    if (state.activeGlobId === id) state.activeGlobId = state.globs[0].id;
  } else {
    state.residence = state.residence.filter((candidate) => candidate.id !== id);
  }
  saveState(state);
  return { ok: true, glob, keptForms };
}

// Recoge un Glob de la residencia. Bombot lo ha tenido bien cuidado mientras estaba allí.
export function takeFromResidence(state, id) {
  const glob = state.residence.find((candidate) => candidate.id === id);
  if (!glob) return { ok: false, reason: 'missing' };
  if (state.globs.length >= getHomeLimit(state)) return { ok: false, reason: 'home-full' };
  state.residence = state.residence.filter((candidate) => candidate.id !== id);
  ['food', 'water', 'clean', 'fun'].forEach((need) => {
    glob.needs[need] = Math.max(glob.needs[need] ?? 0, 90);
  });
  markCared(glob);
  state.globs.push(glob);
  state.activeGlobId = glob.id;
  saveState(state);
  return { ok: true, glob };
}

// Rendimiento máximo (capacidad de paseo) por etapa evolutiva.
export const STAMINA_CAPS = [60, 90, 120, 150];
const STARTING_STAMINA = 30;

export function getStaminaCap(glob) {
  return STAMINA_CAPS[Math.min(STAMINA_CAPS.length - 1, Math.max(0, glob.evolution ?? 0))];
}

export function addStamina(glob, amount) {
  const before = glob.stamina ?? STARTING_STAMINA;
  glob.stamina = Math.min(getStaminaCap(glob), before + amount);
  return glob.stamina - before;
}

// Punto de referencia diario: entrenar lleva días, no minutos.
export const DAILY_TRAINING_CAP = 36;

// Entrena una cualidad (catch, speed, focus o endurance). Cuanto más alta, más cuesta subirla.
// Después del descanso diario el entrenamiento sigue siendo posible, pero su rendimiento
// disminuye progresivamente en lugar de bloquearse por completo.
export function trainGlob(glob, stat, amount) {
  if (!['catch', 'speed', 'focus', 'endurance'].includes(stat) || amount <= 0) return 0;
  glob.training = { catch: 0, speed: 0, focus: 0, endurance: 0, ...(glob.training ?? {}) };
  const today = new Date().toISOString().slice(0, 10);
  if (glob.trainingDay?.date !== today) glob.trainingDay = { date: today, catch: 0, speed: 0, focus: 0, endurance: 0, restBonus: 0 };
  const before = glob.training[stat];
  const used = glob.trainingDay[stat] ?? 0;
  const softCap = DAILY_TRAINING_CAP + (glob.trainingDay.restBonus ?? 0);
  const overage = Math.max(0, used - softCap);
  let factor = 1 - before / 120;
  // Familia Marrón: le cuesta empezar, pero aprende más de lo que más repite.
  if (getSpecies(glob.speciesId).trainingStyle === 'repetition') factor *= 0.55 + before / 70;
  const softFactor = used >= softCap ? 0.25 / (1 + overage / 36) : 1;
  const gain = amount * factor * softFactor;
  glob.training[stat] = clamp(before + gain);
  const applied = glob.training[stat] - before;
  glob.trainingDay[stat] = (glob.trainingDay[stat] ?? 0) + applied;
  return applied;
}

export function grantTrainingRest(glob, amount) {
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  const today = new Date().toISOString().slice(0, 10);
  if (glob.trainingDay?.date !== today) glob.trainingDay = { date: today, catch: 0, speed: 0, focus: 0, endurance: 0, restBonus: 0 };
  glob.trainingDay.restBonus = (glob.trainingDay.restBonus ?? 0) + amount;
  return amount;
}

export function addSwimSkill(glob, amount) {
  glob.skills = glob.skills ?? { swim: 0 };
  const before = glob.skills.swim ?? 0;
  glob.skills.swim = clamp(before + amount);
  return glob.skills.swim - before;
}

export function ensureGlobDefaults(glob) {
  glob.xp = { total: 0, ball: 0, jump: 0, walk: 0, race: 0, swim: 0, battle: 0, ...(glob.xp ?? {}) };
  glob.skills = { swim: 0, ...(glob.skills ?? {}) };
  glob.accessories = { hat: null, face: null, body: null, hand: null, ...(glob.accessories ?? {}) };
  glob.equippedMoves = Array.isArray(glob.equippedMoves) ? glob.equippedMoves : [];
  if (typeof glob.stamina !== 'number') glob.stamina = STARTING_STAMINA;
  glob.training = { catch: 0, speed: 0, focus: 0, endurance: 0, ...(glob.training ?? {}) };
  glob.tricks = { spin: 0, crouch: 0, dodge: 0, ...(glob.tricks ?? {}) };
  if (typeof glob.rest !== 'number') glob.rest = 100;
  if (typeof glob.sleepingSince !== 'number') glob.sleepingSince = null;
  if (typeof glob.restProtectedUntil !== 'number') glob.restProtectedUntil = 0;
  // Progreso propio en las competiciones: cada Glob empieza desde Novato.
  glob.contests = {
    completed: Array.isArray(glob.contests?.completed) ? glob.contests.completed : [],
    best: glob.contests?.best && typeof glob.contests.best === 'object' ? glob.contests.best : {},
  };
  glob.trainingDay = glob.trainingDay ?? { date: '', catch: 0, speed: 0, focus: 0, endurance: 0, restBonus: 0 };
  if (typeof glob.lastWalkCompletedAt !== 'number') glob.lastWalkCompletedAt = 0;
  // Partidas antiguas: el contador de descuido empieza ahora, para no castigar de golpe.
  if (typeof glob.lastCaredAt !== 'number') glob.lastCaredAt = Date.now();
  glob.stamina = Math.min(getStaminaCap(glob), glob.stamina);
  return glob;
}

export function createInitialState() {
  return {
    version: 1,
    accountTier: 'guest',
    hasAdopted: false,
    activeGlobId: null,
    globs: [],
    currencies: {
      pycoins: 0,
      globets: 0,
      pyckets: 0,
      duckpass: 0,
    },
    stats: {
      totalCareActions: 0,
      ballsFetched: 0,
      adoptions: 0,
      walks: 0,
      ropeSessions: 0,
    },
    accessories: [],
    residence: [],
    memorial: [],
    purchasableEvolutions: [],
    inventory: {},
    seenCaretakerIds: [],
    crossGameRewardsClaimed: [],
    progression: {
      globalXp: 0,
      completedContests: [],
      contestScores: {},
      unlockCredits: {},
      perGlobContests: true,
    },
    home: createHome(),
    daily: {
      date: '',
      rewardedPlaySessions: 0,
    },
    lastUpdatedAt: Date.now(),
  };
}

function normalizeState(candidate) {
  const fallback = createInitialState();
  if (!candidate || candidate.version !== 1) return fallback;

  return migrateGlobContests({
    ...fallback,
    ...candidate,
    accountTier: candidate.accountTier === 'glob' ? 'glob' : 'guest',
    currencies: { ...fallback.currencies, ...candidate.currencies },
    stats: { ...fallback.stats, ...candidate.stats },
    purchasableEvolutions: Array.isArray(candidate.purchasableEvolutions) ? candidate.purchasableEvolutions : [],
    inventory: candidate.inventory && typeof candidate.inventory === 'object' ? candidate.inventory : {},
    seenCaretakerIds: [...new Set((Array.isArray(candidate.seenCaretakerIds) ? candidate.seenCaretakerIds : []).filter((id) => typeof id === 'string'))],
    crossGameRewardsClaimed: [...new Set((Array.isArray(candidate.crossGameRewardsClaimed) ? candidate.crossGameRewardsClaimed : []).filter((id) => typeof id === 'string'))],
    progression: {
      ...fallback.progression,
      ...(candidate.progression ?? {}),
      completedContests: Array.isArray(candidate.progression?.completedContests) ? candidate.progression.completedContests : [],
      unlockCredits: candidate.progression?.unlockCredits && typeof candidate.progression.unlockCredits === 'object' ? candidate.progression.unlockCredits : {},
      // Solo las partidas que ya pasaron la migración la tienen marcada (no se hereda del valor por defecto).
      perGlobContests: Boolean(candidate.progression?.perGlobContests),
    },
    daily: { ...fallback.daily, ...(candidate.daily ?? {}) },
    home: normalizeHome(candidate.home),
    accessories: Array.isArray(candidate.accessories) ? candidate.accessories : [],
    globs: Array.isArray(candidate.globs) ? candidate.globs.map(ensureGlobDefaults) : [],
    residence: Array.isArray(candidate.residence) ? candidate.residence.map(ensureGlobDefaults) : [],
    memorial: Array.isArray(candidate.memorial) ? candidate.memorial : [],
    lastUpdatedAt: Number(candidate.lastUpdatedAt) || Date.now(),
  });
}

// Partidas de antes del progreso por Glob: cada victoria pasa al Glob que la consiguió.
// Si no consta quién fue, se le da al Glob activo. Solo se hace una vez.
function migrateGlobContests(state) {
  if (state.progression.perGlobContests) return state;
  state.progression.perGlobContests = true;
  const all = [...state.globs, ...state.residence];
  const fallbackGlob = all.find((glob) => glob.id === state.activeGlobId) ?? all[0];
  state.progression.completedContests
    .filter((key) => COMPETITION_IDS.includes(key.split(':')[0]))
    .forEach((key) => {
      const owner = all.find((glob) => glob.id === state.progression.unlockCredits[key]) ?? fallbackGlob;
      if (!owner) return;
      if (!owner.contests.completed.includes(key)) owner.contests.completed.push(key);
      const score = Number(state.progression.contestScores[key] ?? 0);
      if (score) owner.contests.best[key] = Math.max(Number(owner.contests.best[key] ?? 0), score);
    });
  return state;
}

// Partidas antiguas: si había más de 3 Globs en casa, los que sobran pasan a la residencia.
// Se mantiene en casa al Glob activo. Nunca se borra ningún Glob, aunque la residencia supere su límite.
function moveOverflowToResidence(state) {
  const homeLimit = getHomeLimit(state);
  if (state.globs.length <= homeLimit) return state;
  const active = state.globs.find((glob) => glob.id === state.activeGlobId) ?? state.globs[0];
  const others = state.globs.filter((glob) => glob !== active);
  state.globs = [active, ...others.slice(0, homeLimit - 1)];
  state.residence = [...state.residence, ...others.slice(homeLimit - 1)];
  return state;
}

export function loadState() {
  try {
    const saved = localStorage.getItem(SAVE_KEY);
    return saved ? moveOverflowToResidence(normalizeState(JSON.parse(saved))) : createInitialState();
  } catch (error) {
    console.warn('No se pudo cargar la partida guardada.', error);
    return createInitialState();
  }
}

export function importState(candidate) {
  // No se persiste todavía: el arranque debe aplicar primero el tiempo que pasó desde lastUpdatedAt.
  return moveOverflowToResidence(normalizeState(candidate));
}

const mergeMax = (left, right) => Math.max(Number(left) || 0, Number(right) || 0);
const mergeSum = (left, right) => (Number(left) || 0) + (Number(right) || 0);
const mergeUnique = (left, right) => [...new Set([...(Array.isArray(left) ? left : []), ...(Array.isArray(right) ? right : [])])];

function mergeRecordById(left, right, mergeEntry) {
  const entries = new Map();
  [...(Array.isArray(left) ? left : []), ...(Array.isArray(right) ? right : [])].forEach((entry) => {
    if (!entry || typeof entry !== 'object') return;
    const key = entry.id;
    if (!key) return;
    const existing = entries.get(key);
    entries.set(key, existing ? mergeEntry(existing, entry) : JSON.parse(JSON.stringify(entry)));
  });
  return [...entries.values()];
}

function mergeGlob(left, right) {
  const result = JSON.parse(JSON.stringify(left));
  const xp = { ...(left.xp ?? {}), ...(right.xp ?? {}) };
  Object.keys({ ...(left.xp ?? {}), ...(right.xp ?? {}) }).forEach((key) => {
    xp[key] = mergeMax(left.xp?.[key], right.xp?.[key]);
  });
  const training = { ...(left.training ?? {}), ...(right.training ?? {}) };
  Object.keys({ ...(left.training ?? {}), ...(right.training ?? {}) }).forEach((key) => {
    training[key] = mergeMax(left.training?.[key], right.training?.[key]);
  });
  const skills = { ...(left.skills ?? {}), ...(right.skills ?? {}) };
  Object.keys({ ...(left.skills ?? {}), ...(right.skills ?? {}) }).forEach((key) => {
    skills[key] = mergeMax(left.skills?.[key], right.skills?.[key]);
  });
  const contests = {
    completed: mergeUnique(left.contests?.completed, right.contests?.completed),
    best: { ...(left.contests?.best ?? {}), ...(right.contests?.best ?? {}) },
  };
  Object.keys({ ...(left.contests?.best ?? {}), ...(right.contests?.best ?? {}) }).forEach((key) => {
    contests.best[key] = mergeMax(left.contests?.best?.[key], right.contests?.best?.[key]);
  });
  const needs = { ...(left.needs ?? {}) };
  Object.keys({ ...(left.needs ?? {}), ...(right.needs ?? {}) }).forEach((key) => {
    needs[key] = mergeMax(left.needs?.[key], right.needs?.[key]);
  });
  Object.assign(result, right, {
    xp,
    training,
    skills,
    needs,
    contests,
    level: mergeMax(left.level, right.level),
    evolution: mergeMax(left.evolution, right.evolution),
    xpTotal: mergeMax(left.xp?.total, right.xp?.total),
    friendship: mergeMax(left.friendship, right.friendship),
    stamina: mergeMax(left.stamina, right.stamina),
    rest: mergeMax(left.rest, right.rest),
    equippedMoves: mergeUnique(left.equippedMoves, right.equippedMoves),
    accessories: { ...(left.accessories ?? {}), ...(right.accessories ?? {}) },
  });
  result.xp.total = mergeMax(left.xp?.total, right.xp?.total);
  result.name = left.name || right.name;
  result.lastCaredAt = mergeMax(left.lastCaredAt, right.lastCaredAt);
  return ensureGlobDefaults(result);
}

function mergeHome(left, right) {
  const result = normalizeHome(left);
  const other = normalizeHome(right);
  result.wall = other.walls.includes(other.wall) ? other.wall : result.wall;
  result.floor = other.floors.includes(other.floor) ? other.floor : result.floor;
  result.walls = mergeUnique(result.walls, other.walls);
  result.floors = mergeUnique(result.floors, other.floors);
  Object.keys(other.furniture).forEach((id) => {
    result.furniture[id] = mergeSum(result.furniture[id], other.furniture[id]);
  });
  const placed = [...result.placed];
  other.placed.forEach((entry) => {
    const copy = { ...entry };
    while (copy.uid && placed.some((otherEntry) => otherEntry.uid === copy.uid)) copy.uid = result.nextUid++;
    result.nextUid = Math.max(result.nextUid, copy.uid + 1);
    placed.push(copy);
  });
  result.placed = placed.slice(0, 12);
  return result;
}

// Fusiona dos ramas de una misma cuenta sin descartar progresos independientes.
export function mergeStates(left, right) {
  const a = importState(left);
  const b = importState(right);
  const globs = mergeRecordById(a.globs, b.globs, mergeGlob);
  const residence = mergeRecordById(a.residence, b.residence, mergeGlob);
  const currencies = {};
  for (const key of new Set([...Object.keys(a.currencies), ...Object.keys(b.currencies)])) {
    currencies[key] = mergeSum(a.currencies[key], b.currencies[key]);
  }
  const stats = {};
  for (const key of new Set([...Object.keys(a.stats), ...Object.keys(b.stats)])) {
    stats[key] = mergeSum(a.stats[key], b.stats[key]);
  }
  const inventory = {};
  for (const key of new Set([...Object.keys(a.inventory), ...Object.keys(b.inventory)])) {
    inventory[key] = mergeSum(a.inventory[key], b.inventory[key]);
  }
  const contestScores = { ...(a.progression.contestScores ?? {}), ...(b.progression.contestScores ?? {}) };
  Object.keys({ ...(a.progression.contestScores ?? {}), ...(b.progression.contestScores ?? {}) }).forEach((key) => {
    contestScores[key] = mergeMax(a.progression.contestScores?.[key], b.progression.contestScores?.[key]);
  });
  const merged = {
    ...a,
    ...b,
    globs,
    residence,
    currencies,
    stats,
    inventory,
    accessories: mergeUnique(a.accessories, b.accessories),
    seenCaretakerIds: mergeUnique(a.seenCaretakerIds, b.seenCaretakerIds),
    crossGameRewardsClaimed: mergeUnique(a.crossGameRewardsClaimed, b.crossGameRewardsClaimed),
    purchasableEvolutions: mergeUnique(a.purchasableEvolutions, b.purchasableEvolutions),
    memorial: mergeRecordById(a.memorial, b.memorial, (leftEntry, rightEntry) => ({ ...leftEntry, ...rightEntry })),
    progression: {
      ...a.progression,
      ...b.progression,
      globalXp: mergeSum(a.progression.globalXp, b.progression.globalXp),
      completedContests: mergeUnique(a.progression.completedContests, b.progression.completedContests),
      contestScores,
      unlockCredits: { ...(a.progression.unlockCredits ?? {}), ...(b.progression.unlockCredits ?? {}) },
    },
    home: mergeHome(a.home, b.home),
    daily: {
      date: a.daily.date === b.daily.date ? a.daily.date : (a.daily.date > b.daily.date ? a.daily.date : b.daily.date),
      rewardedPlaySessions: mergeMax(a.daily.rewardedPlaySessions, b.daily.rewardedPlaySessions),
    },
    lastUpdatedAt: Math.max(Number(a.lastUpdatedAt) || 0, Number(b.lastUpdatedAt) || 0),
  };
  merged.activeGlobId = globs.some((glob) => glob.id === a.activeGlobId)
    ? a.activeGlobId
    : globs.some((glob) => glob.id === b.activeGlobId) ? b.activeGlobId : globs[0]?.id ?? null;
  merged.hasAdopted = globs.length > 0 || residence.length > 0 || merged.hasAdopted;
  return merged;
}

export function meetsUnlock(state, requirement) {
  if (!requirement || requirement.type === 'starter') return true;
  if (requirement.type === 'xp') return state.progression.globalXp >= requirement.amount;
  if (requirement.type === 'contest') {
    return state.progression.completedContests.includes(`${requirement.contest}:${requirement.difficulty}`);
  }
  return false;
}

export function addGlobalExperience(state, glob, amount) {
  const gained = Math.max(0, Math.round(amount));
  state.progression.globalXp += gained;
  return gained;
}

export function claimDailyPlayReward(state, baseReward) {
  const today = new Date().toISOString().slice(0, 10);
  if (state.daily.date !== today) {
    state.daily.date = today;
    state.daily.rewardedPlaySessions = 0;
  }
  const slot = state.daily.rewardedPlaySessions;
  state.daily.rewardedPlaySessions += 1;
  if (slot >= 5) return 0;
  const multiplier = [1, 0.8, 0.6, 0.4, 0.25][slot];
  return Math.max(1, Math.round(baseReward * multiplier));
}

// score: puntuación propia de la prueba (puntos o, en carreras, una puntuación derivada del tiempo).
// passed: si el Glob del jugador ha ganado la prueba.
// relatedCategories: categorías de productos que se desbloquean con esta victoria.
export function completeContest(state, glob, category, difficulty, score, rewards, { passed = score >= 70, relatedCategories = [] } = {}) {
  const key = `${category}:${difficulty}`;
  const previousBest = Number(state.progression.contestScores[key] ?? 0);
  state.progression.contestScores[key] = Math.max(previousBest, Math.round(score));
  const firstWin = passed && !state.progression.completedContests.includes(key);

  // Progreso del propio Glob (abre sus siguientes niveles). Las recompensas de cuenta se dan una sola vez.
  glob.contests = glob.contests ?? { completed: [], best: {} };
  glob.contests.best[key] = Math.max(Number(glob.contests.best[key] ?? 0), Math.round(score));
  const firstGlobWin = passed && !glob.contests.completed.includes(key);
  if (firstGlobWin) glob.contests.completed.push(key);

  if (firstWin) {
    [category, ...relatedCategories].forEach((related) => {
      const relatedKey = `${related}:${difficulty}`;
      if (!state.progression.completedContests.includes(relatedKey)) state.progression.completedContests.push(relatedKey);
    });
    state.currencies.pycoins += rewards.pycoins;
    state.currencies.globets += rewards.globets;
    state.progression.unlockCredits[key] = glob.id;
  }

  saveState(state);
  return { passed, firstWin, firstGlobWin, previousBest, bestScore: state.progression.contestScores[key], globBest: glob.contests.best[key] };
}

export function hasSeenCaretaker(state, id) {
  return (state?.seenCaretakerIds ?? []).includes(id);
}

export function markCaretakerSeen(state, id) {
  if (!id || hasSeenCaretaker(state, id)) return false;
  state.seenCaretakerIds.push(id);
  return true;
}

export function saveState(state) {
  state.lastUpdatedAt = Date.now();
  localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent !== 'undefined') {
    window.dispatchEvent(new CustomEvent('tagc:state-saved', { detail: state }));
  }
}

export function applyTimeDecay(state, now = Date.now()) {
  if (!state.globs.length) {
    state.lastUpdatedAt = now;
    return 0;
  }

  const elapsedMs = Math.max(0, now - state.lastUpdatedAt);
  const elapsedHours = Math.min(elapsedMs / 3_600_000, MAX_OFFLINE_HOURS);
  if (elapsedHours < 0.001) return 0;

  for (const glob of state.globs) {
    const species = getSpecies(glob.speciesId);
    const decay = species.behavior.needDecay;
    const evolutionEfficiency = Math.max(0.72, 1 - (glob.evolution ?? 0) * (species.evolutionGrowth?.efficiency ?? 0.02));
    glob.needs.food = clamp(glob.needs.food - 4.5 * decay.food * evolutionEfficiency * elapsedHours);
    glob.needs.water = clamp(glob.needs.water - 5.5 * decay.water * evolutionEfficiency * elapsedHours);
    glob.needs.clean = clamp(glob.needs.clean - 2.6 * decay.clean * evolutionEfficiency * elapsedHours);
    glob.needs.fun = clamp(glob.needs.fun - 3.8 * decay.fun * evolutionEfficiency * elapsedHours);

    // Sueño: dormido recupera descanso y se despierta solo al llenarse; despierto se va cansando.
    if (isAsleep(glob)) {
      glob.rest = clamp((glob.rest ?? 100) + REST_GAIN_PER_HOUR * elapsedHours);
      if (glob.rest >= 100) glob.sleepingSince = null;
    } else {
      // El café protege solo la parte del intervalo que cae antes de su caducidad.
      const intervalStart = now - elapsedHours * 3_600_000;
      const protectedUntil = Number(glob.restProtectedUntil ?? 0);
      const protectedMs = Math.max(0, Math.min(now, protectedUntil) - intervalStart);
      const protectedHours = Math.min(elapsedHours, protectedMs / 3_600_000);
      glob.rest = clamp((glob.rest ?? 100) - REST_DECAY_PER_HOUR * Math.max(0, elapsedHours - protectedHours));
      if (protectedUntil <= now) glob.restProtectedUntil = 0;
    }

    const careAverage = (glob.needs.food + glob.needs.water + glob.needs.clean + glob.needs.fun) / 4;
    if (careAverage < 35) {
      glob.needs.friendship = clamp(glob.needs.friendship - 0.8 * elapsedHours);
    }
  }

  state.lastUpdatedAt = now;
  return elapsedHours;
}

// free: adopción regalada por Bombot cuando el jugador se ha quedado sin Globs y sin PyCoins.
export function adoptGlob(state, speciesId, name, { free = false } = {}) {
  const species = getSpecies(speciesId);
  const isFirst = !state.hasAdopted;
  const charged = !isFirst && !free;

  if (charged && state.currencies.pycoins < species.adoptionCost) {
    return { ok: false, reason: 'pycoins' };
  }

  if (getAllGlobs(state).some((glob) => glob.speciesId === speciesId)) {
    return { ok: false, reason: 'owned' };
  }
  // La primera adopción solo permite las familias iniciales; las demás tienen su requisito.
  if (isFirst && !STARTER_SPECIES.includes(speciesId)) return { ok: false, reason: 'locked' };
  if (!isFirst && !isSpeciesUnlocked(state, speciesId)) return { ok: false, reason: 'locked' };

  const destination = getNewGlobDestination(state);
  if (!destination) return { ok: false, reason: 'full' };

  if (charged) state.currencies.pycoins -= species.adoptionCost;

  const secondaryTrait = species.secondaryTraits[Math.floor(Math.random() * species.secondaryTraits.length)];
  const id = `${speciesId}-${Date.now().toString(36)}`;
  const glob = {
    id,
    speciesId,
    name: name.trim().slice(0, 18) || species.shortName,
    secondaryTrait,
    adoptedAt: Date.now(),
    needs: {
      food: 82,
      water: 84,
      clean: 88,
      fun: 76,
      friendship: isFirst ? 28 : 22,
    },
    xp: {
      total: 0,
      ball: 0,
      jump: 0,
      walk: 0,
    },
    level: 1,
    evolution: 0,
    declinedEvolution: null,
  };
  ensureGlobDefaults(glob);

  placeNewGlob(state, glob, destination);
  state.hasAdopted = true;
  state.stats.adoptions += 1;

  if (isFirst) {
    state.currencies.pycoins += 80;
    state.inventory['glob-kibble'] = 3;
    state.inventory['glob-cookies'] = 2;
    state.inventory['fresh-water'] = 3;
    state.inventory['bubble-shampoo'] = 1;
    state.inventory['care-brush'] = 1;
    state.inventory['green-ball'] = 1;
  }
  saveState(state);
  return { ok: true, glob, isFirst, destination };
}

export function getActiveGlob(state) {
  return state.globs.find((glob) => glob.id === state.activeGlobId) ?? state.globs[0] ?? null;
}

export function setActiveGlob(state, id) {
  if (!state.globs.some((glob) => glob.id === id)) return false;
  state.activeGlobId = id;
  saveState(state);
  return true;
}

export function changeNeeds(glob, changes) {
  const species = getSpecies(glob.speciesId);
  const evolutionFriendshipBonus = 1 + (glob.evolution ?? 0) * (species.evolutionGrowth?.friendship ?? 0.04);
  Object.entries(changes).forEach(([need, amount]) => {
    const adjustedAmount = need === 'friendship' && amount > 0
      ? amount * species.behavior.friendshipRate * evolutionFriendshipBonus
      : amount;
    glob.needs[need] = clamp((glob.needs[need] ?? 0) + adjustedAmount);
  });
}

export function addExperience(glob, activity, amount) {
  const species = getSpecies(glob.speciesId);
  const evolutionLearningBonus = 1 + (glob.evolution ?? 0) * (species.evolutionGrowth?.learning ?? 0.12);
  const learnedAmount = Math.max(1, Math.round(amount * species.behavior.learningRate * evolutionLearningBonus));
  glob.xp[activity] = (glob.xp[activity] ?? 0) + learnedAmount;
  glob.xp.total += learnedAmount;
  glob.level = Math.min(20, 1 + Math.floor(glob.xp.total / 60));
  // Las actividades que dan experiencia también mejoran el rendimiento para pasear.
  addStamina(glob, learnedAmount * 0.08);
  return learnedAmount;
}

export function getEvolutionBonuses(glob) {
  const species = getSpecies(glob.speciesId);
  const stage = Math.max(0, glob.evolution ?? 0);
  const growth = species.evolutionGrowth ?? { learning: 0.12, response: 0.02, friendship: 0.04, efficiency: 0.02, trait: species.trait };
  return {
    stage,
    learningPercent: Math.round(stage * growth.learning * 100),
    responsePercent: Math.round(stage * growth.response * 100),
    friendshipPercent: Math.round(stage * growth.friendship * 100),
    efficiencyPercent: Math.round(stage * growth.efficiency * 100),
    trait: growth.trait,
  };
}

export function getEvolutionStatus(glob) {
  const species = getSpecies(glob.speciesId);
  const currentIndex = clamp(Math.floor(Number(glob.evolution) || 0), 0, species.forms.length - 1);
  const nextIndex = currentIndex + 1;

  if (nextIndex >= species.forms.length) {
    return {
      currentIndex,
      nextIndex: null,
      hasNext: false,
      isMax: true,
      unlocked: false,
      declined: false,
      progress: 100,
      requiredXp: null,
      previousXp: EVOLUTION_THRESHOLDS[Math.max(0, currentIndex - 1)] ?? 0,
    };
  }

  const requiredXp = EVOLUTION_THRESHOLDS[nextIndex - 1]
    ?? EVOLUTION_THRESHOLDS.at(-1) + (nextIndex - EVOLUTION_THRESHOLDS.length) * 400;
  const previousXp = currentIndex === 0 ? 0 : EVOLUTION_THRESHOLDS[currentIndex - 1] ?? 0;
  const progress = clamp(((glob.xp.total - previousXp) / (requiredXp - previousXp)) * 100);

  return {
    currentIndex,
    nextIndex,
    hasNext: true,
    isMax: false,
    unlocked: glob.xp.total >= requiredXp,
    declined: glob.declinedEvolution === nextIndex,
    progress,
    requiredXp,
    previousXp,
  };
}

export function evolveGlob(glob) {
  const status = getEvolutionStatus(glob);
  if (!status.hasNext || !status.unlocked || status.declined) return false;
  glob.evolution = status.nextIndex;
  glob.declinedEvolution = null;
  return true;
}

export function getEvolutionPrice(speciesId, evolutionIndex) {
  const species = getSpecies(speciesId);
  return Math.ceil((species.adoptionCost * (1.15 ** evolutionIndex)) / 5) * 5;
}

export function keepCurrentForm(state, glob) {
  const status = getEvolutionStatus(glob);
  if (!status.hasNext || !status.unlocked || status.declined) return false;
  glob.declinedEvolution = status.nextIndex;
  const key = `${glob.speciesId}:${status.nextIndex}`;
  if (!state.purchasableEvolutions.includes(key)) state.purchasableEvolutions.push(key);
  return true;
}

export function purchaseEvolution(state, speciesId, evolutionIndex, name) {
  const species = getSpecies(speciesId);
  const key = `${speciesId}:${evolutionIndex}`;
  if (!state.purchasableEvolutions.includes(key) || !species.forms[evolutionIndex]) {
    return { ok: false, reason: 'locked' };
  }
  if (getAllGlobs(state).some((glob) => glob.speciesId === speciesId && glob.evolution === evolutionIndex)) {
    return { ok: false, reason: 'owned' };
  }
  const destination = getNewGlobDestination(state);
  if (!destination) return { ok: false, reason: 'full' };

  const cost = getEvolutionPrice(speciesId, evolutionIndex);
  if (state.currencies.pycoins < cost) return { ok: false, reason: 'pycoins', cost };
  state.currencies.pycoins -= cost;

  const startingXp = EVOLUTION_THRESHOLDS[evolutionIndex - 1] ?? 0;
  const secondaryTrait = species.secondaryTraits[Math.floor(Math.random() * species.secondaryTraits.length)];
  const glob = {
    id: `${speciesId}-evo${evolutionIndex}-${Date.now().toString(36)}`,
    speciesId,
    name: name.trim().slice(0, 18) || `${species.shortName} EVO${evolutionIndex}`,
    secondaryTrait,
    adoptedAt: Date.now(),
    needs: { food: 82, water: 84, clean: 88, fun: 76, friendship: 22 },
    xp: { total: startingXp, ball: 0, jump: 0, walk: 0 },
    level: Math.min(20, 1 + Math.floor(startingXp / 60)),
    evolution: evolutionIndex,
    declinedEvolution: null,
    stamina: STAMINA_CAPS[Math.min(STAMINA_CAPS.length - 1, evolutionIndex)] - 25,
  };
  ensureGlobDefaults(glob);

  placeNewGlob(state, glob, destination);
  state.stats.adoptions += 1;
  saveState(state);
  return { ok: true, glob, cost, destination };
}

export function respondsToCue(glob, randomValue = Math.random()) {
  const species = getSpecies(glob.speciesId);
  const evolutionResponseBonus = (glob.evolution ?? 0) * (species.evolutionGrowth?.response ?? 0.02);
  const chance = clamp(
    species.behavior.responseBase + glob.needs.friendship * species.behavior.friendshipResponse + evolutionResponseBonus,
    0,
    0.99,
  );
  return randomValue <= chance;
}

export function getCareAverage(glob) {
  return ['food', 'water', 'clean', 'fun'].reduce((sum, key) => sum + glob.needs[key], 0) / 4;
}

export function getMood(glob) {
  const care = getCareAverage(glob);
  const combined = care * 0.72 + glob.needs.friendship * 0.28;
  if (combined >= 78) return { id: 'happy', label: 'Radiante', icon: '☀️' };
  if (combined >= 58) return { id: 'good', label: 'Contento', icon: '😊' };
  if (combined >= 38) return { id: 'neutral', label: 'Tranquilo', icon: '🌤️' };
  return { id: 'low', label: 'Necesita cuidados', icon: '🌧️' };
}

export function canPerform(glob) {
  return getCareAverage(glob) >= 22;
}

export function resetSave() {
  localStorage.removeItem(SAVE_KEY);
}
