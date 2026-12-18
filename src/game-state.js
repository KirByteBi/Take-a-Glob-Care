import { getSpecies } from './game-data.js';

const SAVE_KEY = 'take-a-glob-care:save-v1';
const MAX_OFFLINE_HOURS = 8;

const clamp = (value, min = 0, max = 100) => Math.max(min, Math.min(max, value));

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
    globs: Array.isArray(candidate.globs) ? candidate.globs : [],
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
    glob.needs.food = clamp(glob.needs.food - 4.5 * decay.food * elapsedHours);
    glob.needs.water = clamp(glob.needs.water - 5.5 * decay.water * elapsedHours);
    glob.needs.clean = clamp(glob.needs.clean - 2.6 * decay.clean * elapsedHours);
    glob.needs.fun = clamp(glob.needs.fun - 3.8 * decay.fun * elapsedHours);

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
  };

  state.globs.push(glob);
  state.hasAdopted = true;
  state.activeGlobId = id;
  state.stats.adoptions += 1;

  if (isFirst) state.currencies.pycoins += 80;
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
  Object.entries(changes).forEach(([need, amount]) => {
    const adjustedAmount = need === 'friendship' && amount > 0
      ? amount * species.behavior.friendshipRate
      : amount;
    glob.needs[need] = clamp((glob.needs[need] ?? 0) + adjustedAmount);
  });
}

export function addExperience(glob, activity, amount) {
  const species = getSpecies(glob.speciesId);
  const learnedAmount = Math.max(1, Math.round(amount * species.behavior.learningRate));
  glob.xp[activity] = (glob.xp[activity] ?? 0) + learnedAmount;
  glob.xp.total += learnedAmount;
  glob.level = Math.min(20, 1 + Math.floor(glob.xp.total / 60));
  return learnedAmount;
}

export function respondsToCue(glob, randomValue = Math.random()) {
  const species = getSpecies(glob.speciesId);
  const chance = clamp(
    species.behavior.responseBase + glob.needs.friendship * species.behavior.friendshipResponse,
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
