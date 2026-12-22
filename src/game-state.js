import { getSpecies } from './game-data.js';

const SAVE_KEY = 'take-a-glob-care:save-v1';
const MAX_OFFLINE_HOURS = 8;
export const EVOLUTION_THRESHOLDS = [180, 420, 760];

const clamp = (value, min = 0, max = 100) => Math.max(min, Math.min(max, value));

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
  glob.stamina = Math.min(getStaminaCap(glob), glob.stamina);
  return glob;
}

export function createInitialState() {
  return {
    version: 1,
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
    purchasableEvolutions: [],
    inventory: {},
    progression: {
      globalXp: 0,
      completedContests: [],
      contestScores: {},
      unlockCredits: {},
    },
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

  return {
    ...fallback,
    ...candidate,
    currencies: { ...fallback.currencies, ...candidate.currencies },
    stats: { ...fallback.stats, ...candidate.stats },
    purchasableEvolutions: Array.isArray(candidate.purchasableEvolutions) ? candidate.purchasableEvolutions : [],
    inventory: candidate.inventory && typeof candidate.inventory === 'object' ? candidate.inventory : {},
    progression: {
      ...fallback.progression,
      ...(candidate.progression ?? {}),
      completedContests: Array.isArray(candidate.progression?.completedContests) ? candidate.progression.completedContests : [],
      unlockCredits: candidate.progression?.unlockCredits && typeof candidate.progression.unlockCredits === 'object' ? candidate.progression.unlockCredits : {},
    },
    daily: { ...fallback.daily, ...(candidate.daily ?? {}) },
    accessories: Array.isArray(candidate.accessories) ? candidate.accessories : [],
    globs: Array.isArray(candidate.globs) ? candidate.globs.map(ensureGlobDefaults) : [],
    lastUpdatedAt: Number(candidate.lastUpdatedAt) || Date.now(),
  };
}

export function loadState() {
  try {
    const saved = localStorage.getItem(SAVE_KEY);
    return saved ? normalizeState(JSON.parse(saved)) : createInitialState();
  } catch (error) {
    console.warn('No se pudo cargar la partida guardada.', error);
    return createInitialState();
  }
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
  return { passed, firstWin, previousBest, bestScore: state.progression.contestScores[key] };
}

export function saveState(state) {
  state.lastUpdatedAt = Date.now();
  localStorage.setItem(SAVE_KEY, JSON.stringify(state));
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

    const careAverage = (glob.needs.food + glob.needs.water + glob.needs.clean + glob.needs.fun) / 4;
    if (careAverage < 35) {
      glob.needs.friendship = clamp(glob.needs.friendship - 0.8 * elapsedHours);
    }
  }

  state.lastUpdatedAt = now;
  return elapsedHours;
}

export function adoptGlob(state, speciesId, name) {
  const species = getSpecies(speciesId);
  const isFirst = !state.hasAdopted;

  if (!isFirst && state.currencies.pycoins < species.adoptionCost) {
    return { ok: false, reason: 'pycoins' };
  }

  if (state.globs.some((glob) => glob.speciesId === speciesId)) {
    return { ok: false, reason: 'owned' };
  }

  if (!isFirst) state.currencies.pycoins -= species.adoptionCost;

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

  state.globs.push(glob);
  state.hasAdopted = true;
  state.activeGlobId = id;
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
  return { ok: true, glob, isFirst };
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
  if (state.globs.some((glob) => glob.speciesId === speciesId && glob.evolution === evolutionIndex)) {
    return { ok: false, reason: 'owned' };
  }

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

  state.globs.push(glob);
  state.activeGlobId = glob.id;
  state.stats.adoptions += 1;
  saveState(state);
  return { ok: true, glob, cost };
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
