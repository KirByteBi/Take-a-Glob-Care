import './styles.css';
import {
  ASSETS,
  BACKPACK_CATEGORIES,
  FACE_INTERACTIONS,
  ITEM_CATALOG,
  ITEM_CATEGORIES,
  NEEDS,
  PERSONALITY_REACTIONS,
  SPECIES,
  STARTER_SPECIES,
  FORM_NAMES,
  getFormName,
  getSpecies,
  isConsumableItem,
} from './game-data.js';
import {
  addExperience,
  addGlobalExperience,
  addStamina,
  addSwimSkill,
  adoptGlob,
  applyTimeDecay,
  canPerform,
  changeNeeds,
  claimDailyPlayReward,
  completeContest,
  createInitialState,
  evolveGlob,
  getActiveGlob,
  getCareAverage,
  getEvolutionBonuses,
  getEvolutionPrice,
  getEvolutionStatus,
  getMood,
  getStaminaCap,
  getHomeLimit,
  getResidenceLimit,
  keepCurrentForm,
  loadState,
  importState,
  meetsUnlock,
  purchaseEvolution,
  resetSave,
  respondsToCue,
  saveState,
  setActiveGlob,
  getAllGlobs,
  getNewGlobDestination,
  storeInResidence,
  takeFromResidence,
  abandonGlob,
  checkNeglect,
  getRestartOptions,
  markCared,
  mergeStates,
  trainGlob,
  isSpeciesUnlocked,
  describeSpeciesUnlock,
  isAsleep,
  startSleep,
  wakeGlob,
  spendRest,
  getActivityBlock,
  getRestStatus,
  getRestCostFactor,
  isRestProtected,
  protectRest,
  restoreRest,
  grantTrainingRest,
  hasSeenCaretaker,
  REST_COSTS,
} from './game-state.js';
import {
  ACCESSORIES,
  ACCESSORY_SLOTS,
  CARETAKERS,
  COMPETITIONS,
  COMPETITION_LEVELS,
  canEquipAccessory,
  describeContestRequirement,
  describeMoveUnlock,
  getAccessory,
  getAllMoves,
  getBotGlob,
  getEquippedMoves,
  isLevelOpen,
  getGlobContestRank,
  isMoveUnlocked,
  TRAINING_STATS,
} from './world-data.js';
import { getGlobArt, renderAccessoryLayers, renderGlobFigure } from './ui-kit.js';
import { getArtBounds } from './art-bounds.js';
import { getMusicSettings, playMusic, setMusicMuted, setMusicVolume } from './music.js';
import { startCompetition } from './competitions.js';
import { startRhythm } from './rhythm.js';
import { startTrickLesson } from './trick-lesson.js';
import { TRICKS, getTrickLevel, getTrickMastery } from './tricks.js';
import {
  FURNITURE,
  WALLS,
  FLOORS,
  MAX_PLACED_FURNITURE,
  getFurniture,
  getWall,
  getFloor,
  isDecorOwned,
  buyDecor,
  applyDecor,
  getStoredFurniture,
  placeFurniture,
  moveFurniture,
  flipFurniture,
  storeFurniture,
} from './interior-data.js';
import { openBotConversation, startWalk } from './walk.js';
import {
  createAccount,
  flushCloudSave,
  getAccountUsername,
  getExistingSession,
  loadCloudState,
  loadGlobDefendersProgress,
  getGlobDefendersBadgeRewards,
  saveCloudStateNow,
  scheduleCloudSave,
  signInAccount,
  signOutAccount,
} from './supabase.js';

const BUILD_ID = __BUILD_ID__;
const UPDATE_ATTEMPT_PREFIX = 'take-a-glob-care:update-attempt:';

async function checkForPublishedUpdate() {
  if (['localhost', '127.0.0.1'].includes(window.location.hostname)) return;

  try {
    const versionUrl = new URL('./version.json', document.baseURI);
    versionUrl.searchParams.set('cache-bust', Date.now().toString());
    const response = await fetch(versionUrl, {
      cache: 'no-store',
      headers: { 'Cache-Control': 'no-cache' },
    });
    if (!response.ok) return;

    const published = await response.json();
    if (!published.buildId || published.buildId === BUILD_ID) {
      sessionStorage.removeItem(`${UPDATE_ATTEMPT_PREFIX}${published.buildId}`);
      return;
    }

    const attemptKey = `${UPDATE_ATTEMPT_PREFIX}${published.buildId}`;
    const attempts = Number(sessionStorage.getItem(attemptKey) ?? 0);
    if (attempts >= 3) return;
    sessionStorage.setItem(attemptKey, String(attempts + 1));

    const freshUrl = new URL(window.location.href);
    freshUrl.searchParams.set('version', published.buildId);
    freshUrl.searchParams.set('refresh', Date.now().toString());
    window.location.replace(freshUrl);
  } catch (error) {
    console.warn('No se pudo comprobar si existe una versión nueva.', error);
  }
}

void checkForPublishedUpdate();
setInterval(checkForPublishedUpdate, 60_000);

const app = document.querySelector('#app');
const toastRegion = document.querySelector('#toast-region');
let state = loadState();
let view = state.hasAdopted ? 'home' : 'adoption';
let adoptionSelection = 'green';
let adoptionName = '';
let selectedItemCategory = 'food';
let selectedContestCategory = 'disc';
let selectedContestDifficulty = 'principiante';
let contestSession = null;
let actionLocked = false;
let modal = null;
let lastPetRewardAt = 0;
let lastFaceRewardAt = 0;
let faceReactionTimeout = null;
let dragSession = null;
let decorMode = false;
let interiorTab = 'furniture';
const ACCOUNT_OFFLINE_KEY = 'take-a-glob-care:offline-mode';
const ACCOUNT_OWNER_KEY = 'take-a-glob-care:local-owner';
const ACCOUNT_SAVE_PREFIX = 'take-a-glob-care:account-save:';
const ACCOUNT_DIRTY_PREFIX = 'take-a-glob-care:account-dirty:';
const accountSaveKey = (userId) => `${ACCOUNT_SAVE_PREFIX}${userId}`;
const accountDirtyKey = (userId) => `${ACCOUNT_DIRTY_PREFIX}${userId}`;
const isAccountLocalDirty = (userId) => localStorage.getItem(accountDirtyKey(userId)) === 'true';
const markAccountLocalDirty = (userId) => localStorage.setItem(accountDirtyKey(userId), 'true');
const clearAccountLocalDirty = (userId) => localStorage.removeItem(accountDirtyKey(userId));
const readAccountLocalState = (userId) => {
  try {
    const value = localStorage.getItem(accountSaveKey(userId));
    return value ? JSON.parse(value) : null;
  } catch {
    return null;
  }
};
const writeAccountLocalState = (userId, value) => {
  if (!userId || !value) return;
  localStorage.setItem(accountSaveKey(userId), JSON.stringify(value));
};
let account = {
  loading: true,
  busy: false,
  user: null,
  username: '',
  cloudWritable: false,
  offline: localStorage.getItem(ACCOUNT_OFFLINE_KEY) === 'true',
  message: '',
  messageKind: '',
  saveStatus: 'local',
  conflict: null,
};
let accountPanelOpen = false;
const lastFaceReactionByGlob = new Map();

const escapeHtml = (value) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');

const formatNumber = (value) => new Intl.NumberFormat('es-ES').format(Math.floor(value));
const rounded = (value) => Math.round(Math.max(0, Math.min(100, value)));

function grantCaretakerExperience(glob, amount) {
  const previousXp = state.progression.globalXp;
  const gained = addGlobalExperience(state, glob, amount);
  const unlocked = ITEM_CATALOG.filter((item) => item.unlock?.type === 'xp'
    && previousXp < item.unlock.amount
    && state.progression.globalXp >= item.unlock.amount);
  unlocked.forEach((item) => {
    state.progression.unlockCredits[item.id] = glob.id;
  });
  return { gained, unlocked };
}

function announceProductUnlocks(unlocked, glob) {
  if (!unlocked.length) return;
  const firstNames = unlocked.slice(0, 2).map((item) => item.name).join(' y ');
  const extra = unlocked.length > 2 ? ` y ${unlocked.length - 2} productos más` : '';
  setTimeout(() => showBombot(`${glob.name} ha desbloqueado ${firstNames}${extra} en el supermercado.`), 420);
}

// Entorno compartido con los módulos de actividades (competiciones, ritmo y paseos).
const env = {
  get state() { return state; },
  getGlob: () => getActiveGlob(state),
  save: () => saveState(state),
  toast: (message, icon) => showToast(message, icon),
  bombot: (message) => showBombot(message),
  onClosed: () => render(),
  // Sueño gastado en un paseo.
  spendWalkRest(glob) {
    spendRest(glob, REST_COSTS.walk * getRestCostFactor(glob));
  },
  // Entrenamiento ganado durante una competición (por ejemplo, al atrapar el frisbee).
  trainGlob(glob, gains) {
    const applied = {};
    Object.entries(gains ?? {}).forEach(([stat, amount]) => { applied[stat] = trainGlob(glob, stat, amount); });
    saveState(state);
    return applied;
  },
  grantXp(glob, activity, amount, caretakerAmount = amount * 0.45) {
    const before = getEvolutionStatus(glob);
    const learned = addExperience(glob, activity, amount);
    const progress = grantCaretakerExperience(glob, Math.max(2, Math.round(caretakerAmount)));
    const after = getEvolutionStatus(glob);
    if (after.unlocked && !before.unlocked && after.nextIndex === before.nextIndex) {
      setTimeout(() => showBombot(`${glob.name} está preparado para evolucionar. La decisión está disponible en su ficha.`), 700);
    } else {
      announceProductUnlocks(progress.unlocked, glob);
    }
    return { learned, gained: progress.gained, unlocked: progress.unlocked };
  },
  finishContest({ competition, level, glob, score, won }) {
    const levelIndex = COMPETITION_LEVELS.findIndex((candidate) => candidate.id === level.id);
    const unlockedBefore = new Set(ITEM_CATALOG.filter((item) => meetsUnlock(state, item.unlock)).map((item) => item.id));
    const learnedXp = addExperience(glob, competition.activity, 10 + levelIndex * 4 + (won ? 8 : 0));
    grantCaretakerExperience(glob, Math.max(3, Math.round(learnedXp * 0.5)));
    const result = completeContest(state, glob, competition.id, level.id, score, level.rewards, {
      passed: won,
      relatedCategories: competition.unlocks,
    });
    let coins = 0;
    if (won && !result.firstWin) {
      coins = claimDailyPlayReward(state, 6 + levelIndex * 4);
      state.currencies.pycoins += coins;
    }
    changeNeeds(glob, { fun: won ? 10 : 4, friendship: won ? 1.5 : 0.6, food: -4, water: -6 });
    // Los piratas se fuerzan de más para ganar: luego hay que darles mucha más comida y bebida.
    if (getSpecies(glob.speciesId).cheater) changeNeeds(glob, { food: -8, water: -10 });
    // Los eléctricos se cansan antes; los granates casi nunca.
    spendRest(glob, REST_COSTS.contest * getRestCostFactor(glob));
    state.stats.totalCareActions += 1;
    const unlocked = ITEM_CATALOG.filter((item) => !unlockedBefore.has(item.id) && meetsUnlock(state, item.unlock));
    saveState(state);
    return { ...result, coins, learnedXp, unlocked };
  },
  finishRhythm({ glob, accuracy, beats }) {
    const learnedXp = addExperience(glob, 'jump', Math.max(4, Math.round(beats * 0.2 * (accuracy / 100))));
    grantCaretakerExperience(glob, Math.max(2, Math.round(learnedXp * 0.45)));
    const coins = accuracy >= 30 ? claimDailyPlayReward(state, Math.round(3 + accuracy / 12)) : 0;
    state.currencies.pycoins += coins;
    changeNeeds(glob, { fun: 8 + accuracy * 0.12, friendship: 0.6 + accuracy * 0.015, food: -2, water: -3 });
    state.stats.ropeSessions = (state.stats.ropeSessions ?? 0) + 1;
    spendRest(glob, REST_COSTS.rhythm * getRestCostFactor(glob));
    saveState(state);
    return { coins, learnedXp };
  },
};

// Si el Glob duerme o está agotado, Bombot lo avisa y la actividad no empieza.
function blockedByRest() {
  applyTimeDecay(state);
  const message = getActivityBlock(getActiveGlob(state));
  if (message) showBombot(message);
  return Boolean(message);
}

function accountRememberedName() {
  return localStorage.getItem('take-a-glob-care:account-name')
    || localStorage.getItem('glob_login_username')
    || localStorage.getItem('glob_username')
    || '';
}

function renderAccountForm({ compact = false } = {}) {
  return `
    <div class="account-fields ${compact ? 'is-compact' : ''}">
      <label>Usuario de Glob Defenders<input id="account-username" type="text" minlength="3" maxlength="24" autocomplete="username" value="${escapeHtml(accountRememberedName())}" placeholder="Tu usuario" /></label>
      <label>Contraseña<input id="account-password" type="password" minlength="6" autocomplete="current-password" placeholder="Tu contraseña" /></label>
      <div class="account-actions">
        <button type="button" class="primary-button" data-action="account-login" ${account.busy ? 'disabled' : ''}>Entrar</button>
        <button type="button" class="secondary-button" data-action="account-create" ${account.busy ? 'disabled' : ''}>Crear cuenta</button>
      </div>
      ${account.message ? `<p class="account-message is-${account.messageKind || 'info'}">${escapeHtml(account.message)}</p>` : ''}
    </div>`;
}

function renderAccountGate() {
  app.innerHTML = `
    <main class="account-gate">
      <section class="account-gate-art" aria-hidden="true"><span class="brand-mark">G</span><i></i><i></i><i></i></section>
      <section class="account-gate-card">
        <span class="eyebrow">Cuenta Glob compartida</span>
        <h1>Tu Glob te espera.</h1>
        ${account.loading
          ? '<div class="account-loading"><span></span><p>Comprobando tu sesión de Glob Defenders…</p></div>'
          : `<p>Usa el mismo usuario y contraseña de Glob Defenders o Super Glob Maker. Tu partida se guardará en la nube sin reemplazar el progreso de los otros juegos.</p>
            ${renderAccountForm()}
            <button type="button" class="text-button" data-action="account-offline" ${account.busy ? 'disabled' : ''}>Continuar solo en este dispositivo</button>`}
      </section>
    </main>`;
}

function renderAccountPanel() {
  if (!accountPanelOpen) return '';
  const canClose = Boolean((account.user || account.offline) && !account.conflict);
  return `
    <div class="modal-backdrop account-backdrop">
      <section class="modal-card compact-modal account-modal" role="dialog" aria-modal="true" aria-labelledby="account-title">
        ${canClose ? '<button type="button" class="modal-close" data-action="account-close" aria-label="Cerrar">×</button>' : ''}
        <span class="eyebrow">Cuenta y guardado</span>
        ${account.conflict ? `
          <h2 id="account-title">Hay dos partidas distintas</h2>
          <p>Esta cuenta avanzó en la nube y también en este dispositivo mientras no podía sincronizar. Elige cuál conservar; no sustituiremos ninguna sin tu permiso.</p>
          <div class="account-conflict-grid">
            <button type="button" class="account-conflict-option" data-action="account-conflict-local"><strong>Este dispositivo</strong><small>Último guardado: ${new Date(account.conflict.local.lastUpdatedAt || 0).toLocaleString('es-ES')}</small></button>
            <button type="button" class="account-conflict-option" data-action="account-conflict-cloud"><strong>La nube</strong><small>Último guardado: ${new Date(account.conflict.cloud.lastUpdatedAt || 0).toLocaleString('es-ES')}</small></button>
          </div>
        ` : account.user ? `
          <h2 id="account-title">${escapeHtml(account.username)}</h2>
          <div class="account-cloud-state"><span>☁</span><div><strong>Conectado a Glob Defenders</strong><small data-account-save-label>${account.saveStatus === 'saving' ? 'Guardando…' : account.saveStatus === 'error' ? 'Error de nube · copia local segura' : 'Partida guardada en este dispositivo y en Supabase'}</small></div></div>
          ${account.message ? `<p class="account-message is-${account.messageKind || 'info'}">${escapeHtml(account.message)}</p>` : ''}
          ${!account.cloudWritable ? '<button type="button" class="primary-button" data-action="account-retry-cloud" ' + (account.busy ? 'disabled' : '') + '>Reintentar sincronización</button>' : ''}
          <button type="button" class="secondary-button" data-action="account-signout" ${account.busy ? 'disabled' : ''}>Cerrar sesión</button>
        ` : `
          <h2 id="account-title">Conectar una cuenta</h2>
          <p>La partida local se subirá si esa cuenta todavía no tiene una partida de TaGC.</p>
          ${renderAccountForm({ compact: true })}
        `}
      </section>
    </div>`;
}

function updateAccountLabels() {
  document.querySelectorAll('[data-account-save-label]').forEach((label) => {
    label.textContent = account.saveStatus === 'saving'
      ? 'Guardando…'
      : account.saveStatus === 'error'
        ? 'Error de nube · copia local segura'
        : account.user
          ? 'Guardado local y en Supabase'
          : 'Solo en este dispositivo';
  });
}

async function connectAccountSession(session, { created = false } = {}) {
  const userId = session.user.id;
  const previousOwner = localStorage.getItem(ACCOUNT_OWNER_KEY);
  const accountLocal = readAccountLocalState(userId);
  // Una cuenta nunca hereda automáticamente la partida local de otra cuenta.
  const safeLocalCandidate = accountLocal
    ?? (previousOwner === userId || !previousOwner ? state : createInitialState());

  account.user = session.user;
  state.accountTier = 'glob';
  account.username = getAccountUsername(session.user);
  account.offline = false;
  account.cloudWritable = false;
  account.conflict = null;
  account.saveStatus = 'saving';
  localStorage.removeItem(ACCOUNT_OFFLINE_KEY);
  localStorage.setItem('take-a-glob-care:account-name', account.username);
  localStorage.setItem('glob_login_username', account.username.toLowerCase());
  localStorage.setItem(ACCOUNT_OWNER_KEY, userId);

  let offlineHours = 0;
  let cloudState = null;
  let cloudLoadFailed = false;
  let globDefendersProgress = null;
  try {
    globDefendersProgress = await loadGlobDefendersProgress(userId);
  } catch (error) {
    console.warn('No se pudo consultar el progreso de Glob Defenders:', error);
  }
  try {
    cloudState = await loadCloudState(userId);
  } catch (error) {
    cloudLoadFailed = true;
    console.error('No se pudo cargar la partida de Supabase:', error);
  }

  if (cloudLoadFailed) {
    state = importState(safeLocalCandidate);
    account.message = 'Has iniciado sesión, pero la nube no respondió. La copia de esta cuenta sigue segura y no se subirá nada hasta resolver la conexión.';
    account.messageKind = 'error';
    account.saveStatus = 'error';
  } else {
    const localDirty = isAccountLocalDirty(userId);
    const hasDivergentLocalCopy = Boolean(cloudState && accountLocal && localDirty
      && JSON.stringify(cloudState) !== JSON.stringify(accountLocal));
    if (hasDivergentLocalCopy) {
      state = importState(mergeStates(cloudState, accountLocal));
      account.message = 'Se fusionaron los progresos de este dispositivo y de la nube.';
      account.messageKind = 'success';
      account.saveStatus = 'saving';
    } else if (cloudState) {
      state = importState(cloudState);
      account.message = 'Partida de TaGC cargada desde la nube.';
    } else {
      state = importState(safeLocalCandidate);
      account.message = created ? 'Cuenta creada y partida vinculada.' : 'Tu partida local ya está vinculada a esta cuenta.';
    }
    account.messageKind = 'success';
  }

  offlineHours = applyTimeDecay(state);
  saveState(state);
  writeAccountLocalState(userId, state);

  if (!cloudLoadFailed) {
    try {
      const unlockedBadges = getGlobDefendersBadgeRewards(globDefendersProgress);
      const claimed = new Set(state.crossGameRewardsClaimed ?? []);
      const newBadges = unlockedBadges.filter((badge) => !claimed.has(badge));
      if (newBadges.includes('unmenaced')) {
        if (!state.accessories.includes('cristalbrero')) state.accessories.push('cristalbrero');
        state.home.furniture['crystal-furniture'] = (state.home.furniture['crystal-furniture'] ?? 0) + 1;
        state.home.furniture['lilac-orb'] = (state.home.furniture['lilac-orb'] ?? 0) + 1;
      }
      if (newBadges.includes('across_time')) state.home.furniture['clock-furniture'] = (state.home.furniture['clock-furniture'] ?? 0) + 1;
      if (newBadges.includes('paracristal_dimension')) {
        state.currencies.pycoins += 1000;
        state.inventory['glob-kibble'] = (state.inventory['glob-kibble'] ?? 0) + 15;
        state.inventory['glob-cookies'] = (state.inventory['glob-cookies'] ?? 0) + 15;
        state.inventory['fresh-water'] = (state.inventory['fresh-water'] ?? 0) + 15;
        state.inventory['berry-shake'] = (state.inventory['berry-shake'] ?? 0) + 15;
      }
      if (newBadges.includes('fracstral_victory')) {
        state.inventory['glob-kibble'] = (state.inventory['glob-kibble'] ?? 0) + 10;
        state.inventory['glob-cookies'] = (state.inventory['glob-cookies'] ?? 0) + 10;
        state.inventory['fresh-water'] = (state.inventory['fresh-water'] ?? 0) + 10;
        state.inventory['berry-shake'] = (state.inventory['berry-shake'] ?? 0) + 10;
      }
      let generalPycoins = 0;
      let generalFood = 0;
      let generalDrink = 0;
      newBadges.forEach((badge) => {
        if (/^(antiNormal|unnormal)$/i.test(badge)) {
          generalPycoins += 60;
          generalFood += 3;
          generalDrink += 3;
        } else if (/^(winCorrupto|corrupt\d+|corruptMimic|mimicRevenge)$/i.test(badge)) {
          generalPycoins += 30;
          generalFood += 1;
          generalDrink += 1;
        }
      });
      state.currencies.pycoins += generalPycoins;
      state.inventory['glob-kibble'] = (state.inventory['glob-kibble'] ?? 0) + generalFood;
      state.inventory['glob-cookies'] = (state.inventory['glob-cookies'] ?? 0) + generalFood;
      state.inventory['fresh-water'] = (state.inventory['fresh-water'] ?? 0) + generalDrink;
      state.inventory['berry-shake'] = (state.inventory['berry-shake'] ?? 0) + generalDrink;
      newBadges.forEach((badge) => claimed.add(badge));
      state.crossGameRewardsClaimed = [...claimed];
      if (newBadges.length) account.message = 'Se han aplicado recompensas por tus emblemas de Glob Defenders.';
      await saveCloudStateNow(userId, state);
      clearAccountLocalDirty(userId);
      account.cloudWritable = true;
      account.saveStatus = 'saved';
    } catch (error) {
      console.error('La partida se cargó, pero no pudo guardarse en Supabase:', error);
      account.message = 'La partida está abierta y segura en este dispositivo, pero la nube no acepta guardados todavía. Reintenta antes de jugar en otro dispositivo.';
      account.messageKind = 'error';
      account.cloudWritable = false;
      account.saveStatus = 'error';
    }
  }

  view = state.hasAdopted ? 'home' : 'adoption';
  account.loading = false;
  account.busy = false;
  accountPanelOpen = false;
  if (offlineHours > 0.25 && state.hasAdopted) {
    setTimeout(() => showBombot('Mientras no estabas, tus Globs han seguido descansando. Pasa a ver cómo se encuentran.'), 500);
  }
  handleNeglect({ announceWarnings: true });
  render();
}

function applyAccountStartupDecay() {
  const offlineHours = applyTimeDecay(state);
  if (offlineHours > 0) saveState(state);
  if (offlineHours > 0.25 && state.hasAdopted) {
    setTimeout(() => showBombot('Mientras no estabas, tus Globs han seguido descansando. Pasa a ver cómo se encuentran.'), 500);
  }
  handleNeglect({ announceWarnings: true });
}

async function initializeAccount() {
  try {
    const session = await getExistingSession();
    if (session) {
      await connectAccountSession(session);
      return;
    }
  } catch (error) {
    console.error('No se pudo comprobar la sesión Supabase:', error);
    account.message = 'No se pudo comprobar la cuenta. Puedes jugar localmente y conectarla más tarde.';
    account.messageKind = 'error';
  }
  account.loading = false;
  if (account.offline) applyAccountStartupDecay();
  render();
}

async function submitAccount(mode) {
  if (account.busy) return;
  const username = document.querySelector('#account-username')?.value.trim() ?? '';
  const password = document.querySelector('#account-password')?.value ?? '';
  localStorage.setItem('take-a-glob-care:account-name', username);
  account.busy = true;
  account.message = mode === 'create' ? 'Creando la cuenta…' : 'Iniciando sesión…';
  account.messageKind = 'info';
  render();
  try {
    const session = mode === 'create'
      ? await createAccount(username, password)
      : await signInAccount(username, password);
    await connectAccountSession(session, { created: mode === 'create' });
  } catch (error) {
    account.busy = false;
    account.message = error.message || 'No se pudo conectar la cuenta.';
    account.messageKind = 'error';
    render();
    setTimeout(() => document.querySelector('#account-password')?.focus(), 0);
  }
}

async function resolveAccountConflict(source) {
  if (!account.user || !account.conflict || account.busy) return;
  account.busy = true;
  const chosen = source === 'cloud' ? account.conflict.cloud : account.conflict.local;
  account.conflict = null;
  state = importState(chosen);
  const offlineHours = applyTimeDecay(state);
  saveState(state);
  writeAccountLocalState(account.user.id, state);
  view = state.hasAdopted ? 'home' : 'adoption';
  try {
    await saveCloudStateNow(account.user.id, state);
    clearAccountLocalDirty(account.user.id);
    account.cloudWritable = true;
    account.saveStatus = 'saved';
    account.message = source === 'cloud' ? 'Se conserva la partida de la nube.' : 'Se conserva la partida de este dispositivo y ya se actualizó la nube.';
    account.messageKind = 'success';
  } catch (error) {
    console.error('No se pudo guardar la resolución del conflicto:', error);
    account.cloudWritable = false;
    account.saveStatus = 'error';
    account.message = 'La elección está guardada en este dispositivo, pero aún no pudo subirse. Reintenta la sincronización.';
    account.messageKind = 'error';
  }
  account.busy = false;
  accountPanelOpen = false;
  if (offlineHours > 0.25 && state.hasAdopted) setTimeout(() => showBombot('Mientras no estabas, tus Globs han seguido descansando.'), 500);
  handleNeglect({ announceWarnings: true });
  render();
}

async function retryCloudConnection() {
  if (!account.user || account.busy) return;
  account.busy = true;
  account.message = 'Comprobando la partida de la nube antes de permitir nuevos guardados…';
  account.messageKind = 'info';
  render();
  await connectAccountSession({ user: account.user });
}

async function disconnectAccount() {
  if (!account.user || account.busy) return;
  account.busy = true;
  render();
  try {
    writeAccountLocalState(account.user.id, state);
    const { saveError, signOutError } = await signOutAccount();
    const signOutWarning = saveError || signOutError;
    account = {
      ...account,
      loading: false,
      busy: false,
      user: null,
      username: '',
      cloudWritable: false,
      offline: false,
      message: signOutWarning ? 'Sesión cerrada en este dispositivo. Quedó un cambio sin subir o no se pudo avisar al servidor, pero la copia de esa cuenta sigue guardada localmente.' : '',
      messageKind: signOutWarning ? 'error' : '',
      saveStatus: 'local',
    };
    localStorage.removeItem(ACCOUNT_OFFLINE_KEY);
    accountPanelOpen = false;
  } catch (error) {
    account.busy = false;
    account.message = error.message || 'No se pudo cerrar la sesión.';
    account.messageKind = 'error';
  }
  render();
}

function render() {
  if (account.loading || (!account.user && !account.offline)) {
    renderAccountGate();
    return;
  }
  applyTimeDecay(state);
  updateHomeMusic();
  if (!state.hasAdopted) {
    renderFirstAdoption();
    return;
  }
  // Todos sus Globs han muerto y no queda ninguno en la residencia.
  if (!state.globs.length) {
    renderRestart();
    return;
  }

  const activeGlob = getActiveGlob(state);
  app.innerHTML = `
    <div class="app-shell">
      ${renderHeader(activeGlob)}
      <main class="main-content" id="main-content">
        ${view === 'home' ? renderHome(activeGlob) : ''}
        ${view === 'contests' ? renderActivities(activeGlob) : ''}
        ${view === 'shopping' ? renderShoppingHub() : ''}
        ${view === 'shop' ? renderShop() : ''}
        ${view === 'secondhand' ? renderSecondHandShop() : ''}
        ${view === 'interior' ? renderInteriorShop() : ''}
        ${view === 'adoption' ? renderAdoptionCenter() : ''}
        ${view === 'residence' ? renderResidence() : ''}
        ${view === 'profile' ? renderProfile(activeGlob) : ''}
      </main>
      ${renderNavigation()}
      ${modal ? renderModal() : ''}
      ${renderAccountPanel()}
    </div>
  `;

  if (view === 'home') {
    setupPetting();
    setupFurnitureDrag();
  }
}

// Música de casa: Imperio Glob si los Globs de casa están bien cuidados; Glob Humilde al empezar
// o si la casa está neutral; y Glob Humilde más lenta y baja si están descuidados.
// Usa los mismos umbrales que el estado de ánimo (getMood).
function updateHomeMusic() {
  if (document.querySelector('.game-overlay')) return;
  if (!state.hasAdopted || !state.globs.length) {
    playMusic('glob-humilde');
    return;
  }
  const score = state.globs.reduce((sum, glob) => sum + getCareAverage(glob) * 0.72 + glob.needs.friendship * 0.28, 0) / state.globs.length;
  const beginner = state.progression.globalXp < 60;
  if (score < 38) playMusic('glob-humilde', { sad: true });
  else if (score >= 58 && !beginner) playMusic('imperio-glob');
  else playMusic('glob-humilde');
}

function renderMusicControl() {
  const { muted, volume } = getMusicSettings();
  return `
    <div class="music-control">
      <button type="button" class="music-toggle" data-action="toggle-music" aria-label="${muted ? 'Activar la música' : 'Silenciar la música'}" title="${muted ? 'Activar la música' : 'Silenciar la música'}">${muted ? '🔇' : '🔊'}</button>
      <input id="music-volume" type="range" min="0" max="100" step="5" value="${Math.round(volume * 100)}" aria-label="Volumen de la música" />
    </div>`;
}

function refreshMusicToggle() {
  const { muted } = getMusicSettings();
  const button = document.querySelector('.music-toggle');
  if (!button) return;
  const label = muted ? 'Activar la música' : 'Silenciar la música';
  button.textContent = muted ? '🔇' : '🔊';
  button.setAttribute('aria-label', label);
  button.title = label;
}

function renderAccountButton() {
  const label = account.user ? account.username : 'Partida local';
  const status = account.user
    ? account.saveStatus === 'saving' ? 'Guardando…' : account.saveStatus === 'error' ? 'Nube sin conexión' : 'En la nube'
    : 'Solo dispositivo';
  return `<button type="button" class="account-chip ${account.saveStatus === 'error' ? 'has-error' : ''}" data-action="account-open" title="Cuenta y guardado"><span>${account.user ? '☁' : '○'}</span><span><strong>${escapeHtml(label)}</strong><small data-account-save-label>${escapeHtml(status)}</small></span></button>`;
}

function renderHeader(glob) {
  return `
    <header class="topbar">
      <button class="brand" data-action="go-home" aria-label="Volver a la habitación">
        <span class="brand-mark" aria-hidden="true">G</span>
        <span><strong>Take a Glob Care</strong><small>${escapeHtml(glob.name)} está ${getMood(glob).label.toLowerCase()}</small></span>
      </button>
      ${renderMusicControl()}
      ${renderAccountButton()}
      <div class="wallet" aria-label="Monedas y experiencia">
        <div class="caretaker-xp" title="Experiencia global de cuidador"><span>✦</span><strong>${formatNumber(state.progression.globalXp)} XP</strong></div>
        ${renderCurrency('pycoins', 'PyCoins', true)}
        ${renderCurrency('globets', 'Globets', false)}
      </div>
    </header>
  `;
}

function renderCurrency(id, label, active) {
  return `
    <div class="currency-pill ${active ? '' : 'currency-pill--muted'}" title="${label}">
      <img src="${ASSETS.currencies[id]}" alt="" />
      <span>${formatNumber(state.currencies[id])}</span>
      <small>${label}</small>
    </div>
  `;
}

function renderNavigation() {
  const activeSection = ['shop', 'secondhand', 'interior', 'adoption', 'residence'].includes(view) ? 'shopping' : view;
  const navItems = [
    ['home', '⌂', 'Hogar'],
    ['shopping', '▣', 'Compras'],
    ['contests', '♕', 'Actividades'],
    ['profile', '●', 'Mi Glob'],
  ];

  return `
    <nav class="bottom-nav" aria-label="Navegación principal">
      ${navItems
        .map(
          ([id, icon, label]) => `
            <button class="nav-button ${activeSection === id ? 'is-active' : ''}" data-view="${id}">
              <span aria-hidden="true">${icon}</span><small>${label}</small>
            </button>
          `,
        )
        .join('')}
    </nav>
  `;
}

function renderHome(glob) {
  const species = getSpecies(glob.speciesId);
  const mood = getMood(glob);
  const art = species.forms[Math.min(glob.evolution, species.forms.length - 1)] ?? species.art;
  const reactionKey = mood.id === 'good' ? 'happy' : mood.id;
  const reaction = PERSONALITY_REACTIONS[species.id][reactionKey] ?? PERSONALITY_REACTIONS[species.id].neutral;
  const accessoryLayers = renderAccessoryLayers(glob);

  return `
    <section class="home-layout">
      <aside class="needs-card card">
        <div class="section-heading">
          <div><span class="eyebrow">Estado de hoy</span><h2>Cuidados</h2></div>
          <span class="mood-chip">${mood.icon} ${mood.label}</span>
        </div>
        <div class="needs-list">
          ${NEEDS.map((need) => renderNeed(glob, need)).join('')}
          ${renderRestRow(glob)}
        </div>
        <button class="${isAsleep(glob) ? 'secondary-button' : 'primary-button'} sleep-button" data-action="${isAsleep(glob) ? 'wake-glob' : 'sleep-glob'}">${isAsleep(glob) ? '☀ Despertar' : '☾ Echar a dormir'}</button>
        <p class="care-note"><strong>${escapeHtml(glob.name)}</strong> ${reaction}.</p>
      </aside>

      <section class="room-card ${decorMode ? 'is-decorating' : ''}" aria-label="Habitación de ${escapeHtml(glob.name)}">
        ${renderRoomDecor()}
        <div class="room-sun" aria-hidden="true"></div>
        <div class="room-window" aria-hidden="true"><span></span><span></span><span></span></div>
        <div class="room-shelf" aria-hidden="true"><i></i><i></i><i></i></div>
        <div class="room-rug" aria-hidden="true"></div>
        <div id="effect-layer" class="effect-layer" aria-hidden="true"></div>
        <div id="face-reaction" class="face-reaction face-reaction--${species.id}" aria-live="polite" hidden>
          <strong class="face-expression"></strong>
          <span class="face-message"></span>
        </div>
        <div
          id="glob-interaction"
          class="glob-stage mood-${mood.id} ${isAsleep(glob) ? 'is-asleep' : ''}"
          data-action="pet-quick"
          role="button"
          tabindex="0"
          aria-label="Acariciar a ${escapeHtml(glob.name)}"
          style="--glob-color: ${species.color}"
        >
          <span class="glob-shadow"></span>
          ${isAsleep(glob) ? '<span class="sleep-zzz" aria-hidden="true"><i>z</i><i>z</i><i>Z</i></span>' : ''}
          <div class="glob-body">
            ${accessoryLayers.back}
            <img class="glob-main" src="${art}" alt="${species.name}, ${escapeHtml(glob.name)}" style="filter:${species.artFilter || 'none'}" draggable="false" />
            ${accessoryLayers.front}
          </div>
          <button
            class="face-hotspot face-hotspot--${species.id}"
            data-action="face-touch"
            aria-label="${species.faceLabel}"
            style="--face-left:${species.faceZone.left};--face-top:${species.faceZone.top};--face-width:${species.faceZone.width};--face-height:${species.faceZone.height}"
          ><span aria-hidden="true">${species.id === 'black' ? '✦' : '☝'}</span></button>
          <span class="pet-hint">Desliza para acariciar · toca su cara</span>
        </div>
        <div class="glob-nameplate">
          <span>${mood.icon}</span>
          <div><strong>${escapeHtml(glob.name)}</strong><small>${escapeHtml(getFormName(glob))} · Nv. ${glob.level}</small></div>
        </div>
      </section>

      <aside class="actions-card card">
        <div class="section-heading">
          <div><span class="eyebrow">Arrastra hasta la habitación</span><h2>Tu mochila</h2></div>
        </div>
        <div class="item-category-tabs" role="tablist" aria-label="Tipos de objetos">
          ${BACKPACK_CATEGORIES.map((category) => `
            <button
              class="item-category ${selectedItemCategory === category.id ? 'is-active' : ''}"
              data-item-category="${category.id}"
              role="tab"
              aria-selected="${selectedItemCategory === category.id}"
            ><span>${category.icon}</span>${category.label}</button>
          `).join('')}
        </div>
        <div class="item-shelf inventory-shelf" role="tabpanel">
          ${renderInventoryShelf(selectedItemCategory)}
        </div>
        <div class="xp-summary">
          <div><span>Experiencia</span><strong>${glob.xp.total} XP</strong></div>
          <div class="mini-progress"><span style="width:${(glob.xp.total % 60) / 0.6}%"></span></div>
          <small>${60 - (glob.xp.total % 60)} XP para el siguiente nivel</small>
        </div>
      </aside>
    </section>
  `;
}

function renderCompetitionCard(competition, glob) {
  const swimLocked = competition.requiresSwim && (glob.skills?.swim ?? 0) < competition.requiresSwim;
  return `
    <article class="competition-card card">
      <div class="competition-icon" aria-hidden="true">${competition.icon}</div>
      <div class="competition-copy">
        <h3>${competition.name}</h3>
        <p>${competition.description}</p>
        ${swimLocked ? `<p class="competition-lock">Necesita ${competition.requiresSwim} de natación. ${escapeHtml(glob.name)} tiene ${Math.round(glob.skills?.swim ?? 0)}.</p>` : ''}
        <div class="level-chips">
          ${COMPETITION_LEVELS.map((level, index) => {
            // Cada Glob tiene su propio progreso: empieza en Novato aunque la cuenta ya haya ganado más.
            const open = isLevelOpen(state, competition.id, index, glob) && !swimLocked;
            const key = `${competition.id}:${level.id}`;
            const won = (glob.contests?.completed ?? []).includes(key);
            const best = glob.contests?.best?.[key];
            return `<button type="button" class="level-chip ${won ? 'is-won' : ''}" data-start-competition="${competition.id}" data-level-index="${index}" ${open ? '' : 'disabled'}><strong>${level.label}${won ? ' ✓' : ''}</strong><small>${best ? `Récord ${best}` : open ? 'Disponible' : 'Bloqueado'}</small></button>`;
          }).join('')}
        </div>
      </div>
    </article>`;
}

function renderActivities(glob) {
  const species = getSpecies(glob.speciesId);
  const knownCaretakers = CARETAKERS.filter((bot) => hasSeenCaretaker(state, bot.id));
  return `
    <section class="page-stack activities-page">
      <div class="page-hero contests-hero">
        <div><span class="eyebrow">Actividades</span><h1>Compite, juega y explora.</h1><p>${escapeHtml(glob.name)} (${species.name}) puede entrenar en cinco niveles de competición: Novato, Aprendiz, Veterano, Maestro y Campeonato. Ganar desbloquea productos y premios.</p><p>Cada Glob lleva su propio progreso y empieza desde Novato. Los premios que ya ha conseguido tu cuenta no se pierden.</p></div>
        <div class="hero-bombot"><img src="${ASSETS.bombot}" alt="Bombot" /></div>
      </div>
      <div class="section-heading"><div><span class="eyebrow">Competiciones</span><h2>Pon a prueba vuestro entrenamiento</h2></div></div>
      <div class="competition-grid">${COMPETITIONS.map((competition) => renderCompetitionCard(competition, glob)).join('')}</div>
      <div class="section-heading"><div><span class="eyebrow">Minijuegos y actividades</span><h2>Sin presión</h2></div></div>
      <div class="activity-grid">
        <article class="activity-card card"><span class="activity-icon">♪</span><div><h3>Cuerda Rítmica</h3><p>Haz que ${escapeHtml(glob.name)} salte al ritmo de una canción del juego, de un MP3 o de una URL. Consigue monedas al completarla.</p></div><button class="primary-button" data-action="start-rhythm">Jugar</button></article>
        <article class="activity-card card"><span class="activity-icon">⟳</span><div><h3>Trucos</h3><p>Enseña a ${escapeHtml(glob.name)} trucos dibujando gestos con el ratón o el dedo. Repítelos para dominarlos y superar las notas especiales de la Cuerda Rítmica.</p></div><button class="primary-button" data-action="start-tricks">Enseñar</button></article>
        <article class="activity-card card"><span class="activity-icon">⌂</span><div><h3>Pasear</h3><p>Traza una ruta por el mapa, visita parques, piscinas y tiendas de gangas, y busca regalos. Rendimiento: ${Math.round(glob.stamina)} / ${getStaminaCap(glob)}.</p></div><button class="primary-button" data-action="start-walk">Salir de paseo</button></article>
      </div>
      <div class="section-heading"><div><span class="eyebrow">Cuidadores</span><h2>Otros cuidadores del barrio</h2></div></div>
      <div class="bot-grid">
        ${knownCaretakers.length ? knownCaretakers.map((bot) => {
          const botGlob = getBotGlob(bot, state);
          const botSpecies = getSpecies(botGlob.speciesId);
          const companionLabel = bot.isBombot ? 'Electric · Worker · Obsidian' : `${botGlob.name} · forma ${botGlob.evolution + 1}`;
          return `<button type="button" class="bot-card card" data-talk-bot="${bot.id}" style="--species-color:${botSpecies.color}"><img src="${getGlobArt(botGlob)}" alt="" /><span><strong>${escapeHtml(bot.name)}</strong><small>${escapeHtml(companionLabel)}</small></span></button>`;
        }).join('') : '<div class="unknown-caretakers card"><span>?</span><div><strong>Aún no conoces a nadie del barrio</strong><p>Encuentra cuidadores durante los paseos para poder hablar con ellos aquí.</p></div></div>'}
      </div>
    </section>
  `;
}

function renderNeed(glob, need) {
  const value = rounded(glob.needs[need.id]);
  const status = value >= 70 ? 'Bien' : value >= 40 ? 'Atención' : 'Bajo';
  return `
    <div class="need-row" data-need-id="${need.id}">
      <span class="need-icon" style="--need-color:${need.color}">${need.icon}</span>
      <div class="need-content">
        <div><span>${need.label}</span><small>${status}</small></div>
        <div class="need-track" role="progressbar" aria-label="${need.label}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${value}">
          <span style="width:${value}%;--need-color:${need.color}"></span>
        </div>
      </div>
      <strong>${value}</strong>
    </div>
  `;
}

// Sueño: no es una necesidad principal, pero afecta al rendimiento y a las ganas de hacer cosas.
function renderRestRow(glob) {
  const value = rounded(glob.rest ?? 100);
  return `
    <div class="need-row rest-row ${isRestProtected(glob) ? 'is-protected' : ''}" title="Dormir mejora el rendimiento. El café conserva el sueño durante unas horas; la leche lo recupera.">
      <span class="need-icon" style="--need-color:#8a7ee0">☾</span>
      <div class="need-content">
        <div><span>Sueño</span><small>${getRestStatus(glob)}</small></div>
        <div class="need-track" role="progressbar" aria-label="Sueño" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${value}">
          <span style="width:${value}%;--need-color:#8a7ee0"></span>
        </div>
      </div>
      <strong>${value}</strong>
    </div>`;
}

function renderInventoryShelf(categoryId) {
  const items = ITEM_CATALOG.filter((item) => item.category === categoryId && (state.inventory[item.id] ?? 0) > 0);
  if (!items.length) {
    return `<div class="empty-inventory"><span>□</span><p>No tienes objetos de esta categoría.</p><button data-view="shop">Ir a la tienda</button></div>`;
  }

  return items.map((item) => {
    const quantity = state.inventory[item.id] ?? 0;
    const amountLabel = isConsumableItem(item) ? `×${quantity}` : '∞';
    return `
      <button class="item-card inventory-item" data-drag-item="${item.id}" title="Arrastra ${escapeHtml(item.name)} hasta la habitación">
        <span class="item-art"><img src="${item.art}" alt="" draggable="false" /></span>
        <span class="item-copy"><strong>${escapeHtml(item.name)}</strong><small>${escapeHtml(item.description)}</small></span>
        <span class="inventory-amount">${amountLabel}</span>
      </button>
    `;
  }).join('');
}

function describeUnlock(requirement) {
  if (!requirement || requirement.type === 'starter') return 'Disponible desde el inicio';
  if (requirement.type === 'xp') return `${requirement.amount} XP de cuidador`;
  if (requirement.type === 'contest') return describeContestRequirement(requirement);
  return 'Requisito pendiente';
}

function renderShopItem(item) {
  const quantity = state.inventory[item.id] ?? 0;
  const durableOwned = !isConsumableItem(item) && quantity > 0;
  const unlocked = meetsUnlock(state, item.unlock);
  const currencyId = item.currency ?? 'pycoins';
  return `
    <article class="shop-item card ${unlocked ? '' : 'is-locked'}">
      <div class="shop-item-art"><img src="${item.art}" alt="${escapeHtml(item.name)}" /></div>
      <div class="shop-item-copy">
        <span class="shop-category">${ITEM_CATEGORIES.find((category) => category.id === item.category)?.label ?? ''} · ${String(item.tier).padStart(2, '0')}</span>
        <h3>${escapeHtml(item.name)}</h3>
        <p>${escapeHtml(item.description)}</p>
        ${unlocked ? '' : `<div class="unlock-requirement"><span>◆</span>${escapeHtml(describeUnlock(item.unlock))}</div>`}
        <div class="shop-item-footer">
          <span class="owned-count">${durableOwned ? 'En tu mochila' : `Tienes ${quantity}`}</span>
          <button class="primary-button" data-buy-item="${item.id}" ${durableOwned || !unlocked ? 'disabled' : ''}>
            ${!unlocked ? 'Bloqueado' : durableOwned ? 'Comprado' : item.cost === 0 ? 'Conseguir' : `<img src="${ASSETS.currencies[currencyId]}" alt="" /> ${item.cost}`}
          </button>
        </div>
      </div>
    </article>
  `;
}

function renderShoppingHub() {
  const destinations = [
    { view: 'shop', className: 'supermarket', number: '01', title: 'Supermercado', description: 'Comida, bebidas, limpieza, pelotas y objetos de entrenamiento.', status: 'Abierto' },
    { view: 'secondhand', className: 'secondhand', number: '02', title: 'Segunda mano', description: 'Vende los objetos que ya no necesites y recupera PyCoins.', status: 'Abierto' },
    { view: 'interior', className: 'interior', number: '03', title: 'Interiorismo', description: 'Muebles para colocar en la habitación, y paredes y suelos nuevos. Los estilos se pagan sobre todo en Globets.', status: 'Abierto' },
    { view: 'adoption', className: 'breeder', number: '04', title: 'Criadero', description: 'Conoce nuevos Globs y adopta evoluciones que hayas desbloqueado.', status: 'Abierto' },
    { view: 'residence', className: 'residence', number: '05', title: 'Residencia de Bombot', description: `En casa caben ${getHomeLimit(state)} Globs. Bombot cuida aquí de hasta ${getResidenceLimit(state)} más.`, status: `${state.residence.length} / ${getResidenceLimit(state)} plazas ocupadas` },
  ];

  return `
    <section class="page-stack shopping-page">
      <div class="page-hero shopping-hero">
        <div><span class="eyebrow">Distrito comercial</span><h1>Compras</h1><p>Elige un establecimiento. Todo lo que compres en el supermercado aparecerá directamente en la mochila de casa.</p></div>
        <div class="shopping-sign" aria-hidden="true"><span>G</span><i></i><i></i><i></i></div>
      </div>
      <div class="shopping-destinations">
        ${destinations.map((destination) => `
          <button class="destination-card destination-card--${destination.className}" data-view="${destination.view}">
            <span class="destination-number">${destination.number}</span>
            <span class="destination-illustration" aria-hidden="true"><i></i><i></i><i></i></span>
            <span class="destination-copy"><small>${destination.status}</small><strong>${destination.title}</strong><span>${destination.description}</span></span>
            <b aria-hidden="true">→</b>
          </button>
        `).join('')}
      </div>
    </section>
  `;
}

function renderSecondHandShop() {
  const ownedItems = ITEM_CATALOG.filter((item) => (item.cost > 0 || item.isTrash) && (state.inventory[item.id] ?? 0) > 0);
  return `
    <section class="page-stack secondhand-page">
      <div class="page-hero secondhand-hero"><div><span class="eyebrow">Tienda de segunda mano</span><h1>Lo que ya no usas puede servir a otro.</h1><p>Vendemos una unidad cada vez. Los objetos se valoran en la mitad de su precio original.</p></div></div>
      <button class="back-to-shopping" data-view="shopping">← Volver a Compras</button>
      <div class="secondhand-grid">
        ${ownedItems.length ? ownedItems.map((item) => {
          const quantity = state.inventory[item.id];
          const sellPrice = item.sellValue ?? Math.max(1, Math.floor(item.cost / 2));
          const sellCurrency = item.currency === 'globets' ? 'Globets' : 'PyCoins';
          return `<article class="secondhand-item card"><img src="${item.art}" alt="${escapeHtml(item.name)}" /><div><h3>${escapeHtml(item.name)}</h3><p>${isConsumableItem(item) ? `Cantidad: ${quantity}` : 'Objeto duradero'}</p></div><button class="secondary-button" data-sell-item="${item.id}">Vender por ${sellPrice} ${sellCurrency}</button></article>`;
        }).join('') : '<div class="empty-shop card"><span>□</span><h2>No tienes objetos para vender</h2><p>Compra suministros en el supermercado o conserva los que ya posees.</p></div>'}
      </div>
    </section>
  `;
}

function renderInteriorShop() {
  return `
    <section class="page-stack interior-page">
      <div class="page-hero interior-hero"><div><span class="eyebrow">Tienda de interiorismo</span><h1>Un hogar con vuestra personalidad.</h1><p>Aquí podrás comprar muebles, paredes, suelos y decoración para la habitación.</p></div><div class="interior-sample" aria-hidden="true"><span></span><i></i><b></b></div></div>
      <button class="back-to-shopping" data-view="shopping">← Volver a Compras</button>
      <div class="item-category-tabs interior-tabs" role="tablist" aria-label="Secciones de interiorismo">
        ${[['furniture', '▤', 'Muebles'], ['wall', '▥', 'Paredes'], ['floor', '▦', 'Suelos']].map(([id, icon, label]) => `
          <button class="item-category ${interiorTab === id ? 'is-active' : ''}" data-interior-tab="${id}" role="tab" aria-selected="${interiorTab === id}"><span>${icon}</span>${label}</button>`).join('')}
      </div>
      <p class="interior-note">${interiorTab === 'furniture'
        ? `Los muebles se colocan en casa con el botón «Decorar». Caben hasta ${MAX_PLACED_FURNITURE} a la vez.`
        : 'Cambiar el estilo de la habitación cuesta mucho más que un mueble. Una vez comprado, puedes volver a ponerlo cuando quieras.'}</p>
      <div class="interior-grid">
        ${interiorTab === 'furniture' ? FURNITURE.map(renderFurnitureCard).join('') : ''}
        ${interiorTab === 'wall' ? WALLS.map((wall) => renderStyleCard('wall', wall)).join('') : ''}
        ${interiorTab === 'floor' ? FLOORS.map((floor) => renderStyleCard('floor', floor)).join('') : ''}
      </div>
    </section>
  `;
}

function renderPrice(item) {
  const currency = item.currency ?? 'pycoins';
  return `<img src="${ASSETS.currencies[currency]}" alt="" /> ${item.cost}`;
}

function renderFurnitureCard(item) {
  const owned = state.home.furniture[item.id] ?? 0;
  return `
    <article class="interior-item card">
      <div class="interior-art"><img src="${item.art}" alt="" /></div>
      <div class="interior-copy">
        <h3>${escapeHtml(item.name)}</h3>
        <p>${escapeHtml(item.description)}</p>
        <div class="shop-item-footer">
          <span class="owned-count">${owned ? `Tienes ${owned}` : item.place === 'wall' ? 'Se cuelga' : 'De suelo'}</span>
          <button class="primary-button" data-buy-decor="furniture" data-decor-id="${item.id}">${renderPrice(item)}</button>
        </div>
      </div>
    </article>`;
}

function renderStyleCard(kind, style) {
  const owned = isDecorOwned(state, kind, style.id);
  const active = (kind === 'wall' ? state.home.wall : state.home.floor) === style.id;
  const button = active
    ? '<button class="secondary-button" disabled>Puesto</button>'
    : owned
      ? `<button class="secondary-button" data-apply-decor="${kind}" data-decor-id="${style.id}">Poner</button>`
      : `<button class="primary-button" data-buy-decor="${kind}" data-decor-id="${style.id}">${renderPrice(style)}</button>`;
  return `
    <article class="interior-item card ${active ? 'is-active' : ''}">
      <div class="interior-swatch interior-swatch--${kind}" style="background:${style.background}"></div>
      <div class="interior-copy">
        <h3>${escapeHtml(style.name)}</h3>
        <p>${kind === 'wall' ? 'Pared' : 'Suelo'}${owned ? ' · comprado' : ''}</p>
        <div class="shop-item-footer"><span class="owned-count">${active ? 'En tu habitación' : ''}</span>${button}</div>
      </div>
    </article>`;
}

// Muebles colocados en la habitación. En modo «Decorar» se pueden arrastrar, girar o guardar.
function renderRoomDecor() {
  const pieces = state.home.placed.map((entry) => {
    const item = getFurniture(entry.id);
    if (!item) return '';
    return `
      <div class="furniture-piece furniture-piece--${item.place}" data-furniture-uid="${entry.uid}" style="left:${entry.x}%;top:${entry.y}%;width:${item.size}%;z-index:${Math.round(entry.y)}">
        <img src="${item.art}" alt="${escapeHtml(item.name)}" draggable="false" style="${entry.flip ? 'transform:scaleX(-1)' : ''}" />
        ${decorMode ? `<span class="furniture-tools"><button type="button" data-furniture-flip="${entry.uid}" aria-label="Girar ${escapeHtml(item.name)}">⇋</button><button type="button" data-furniture-store="${entry.uid}" aria-label="Guardar ${escapeHtml(item.name)}">×</button></span>` : ''}
      </div>`;
  }).join('');
  const stored = getStoredFurniture(state);
  const tray = decorMode ? `
    <div class="decor-tray">
      <strong>Decorar</strong>
      ${stored.length
        ? stored.map(({ item, count }) => `<button type="button" class="decor-chip" data-place-furniture="${item.id}"><img src="${item.art}" alt="" />${escapeHtml(item.name)}${count > 1 ? ` ×${count}` : ''}</button>`).join('')
        : '<span class="decor-empty">No tienes muebles guardados. <button type="button" data-view="interior">Ir a Interiorismo</button></span>'}
      <small>Arrastra los muebles para moverlos.</small>
    </div>` : '';
  return `
    <div class="room-wall-paint" aria-hidden="true" style="background:${getWall(state.home.wall).background}"></div>
    <div class="room-floor-paint" aria-hidden="true" style="background:${getFloor(state.home.floor).background}"></div>
    <div class="furniture-layer" data-furniture-layer>${pieces}</div>
    <button type="button" class="decor-toggle ${decorMode ? 'is-active' : ''}" data-action="toggle-decor">${decorMode ? '✓ Terminar' : '✎ Decorar'}</button>
    ${tray}`;
}

// Arrastrar muebles dentro de la habitación (solo en modo «Decorar»).
function setupFurnitureDrag() {
  const room = document.querySelector('.room-card');
  if (!room || !decorMode) return;
  let moving = null;
  room.addEventListener('pointerdown', (event) => {
    const piece = event.target.closest('.furniture-piece');
    if (!piece || event.target.closest('.furniture-tools')) return;
    event.preventDefault();
    event.stopPropagation();
    moving = { piece, uid: Number(piece.dataset.furnitureUid), pointerId: event.pointerId };
    piece.setPointerCapture?.(event.pointerId);
    piece.classList.add('is-moving');
  });
  const toPercent = (event) => {
    const rect = room.getBoundingClientRect();
    return { x: ((event.clientX - rect.left) / rect.width) * 100, y: ((event.clientY - rect.top) / rect.height) * 100 };
  };
  room.addEventListener('pointermove', (event) => {
    if (!moving || event.pointerId !== moving.pointerId) return;
    const { x, y } = toPercent(event);
    moving.piece.style.left = `${Math.max(4, Math.min(96, x))}%`;
    moving.piece.style.top = `${Math.max(8, Math.min(98, y))}%`;
    moving.piece.style.zIndex = String(Math.round(y));
  });
  const finish = (event) => {
    if (!moving || event.pointerId !== moving.pointerId) return;
    const { x, y } = toPercent(event);
    moving.piece.classList.remove('is-moving');
    moveFurniture(state, moving.uid, x, y);
    moving = null;
    saveState(state);
  };
  room.addEventListener('pointerup', finish);
  room.addEventListener('pointercancel', finish);
}

function renderShop() {
  return `
    <section class="page-stack shop-page">
      <div class="page-hero shop-hero">
        <div><span class="eyebrow">Supermercado</span><h1>Todo para cuidar y jugar.</h1><p>Lo que compres aparecerá inmediatamente en tu mochila de casa. Allí podrás cogerlo y arrastrarlo hasta tu Glob.</p></div>
        <div class="shop-hero-shapes" aria-hidden="true"><span></span><span></span><span></span></div>
      </div>
      <button class="back-to-shopping" data-view="shopping">← Volver a Compras</button>
      <div class="shop-toolbar card">
        <div><span class="eyebrow">Catálogo</span><h2>¿Qué necesitas?</h2></div>
        <div class="item-category-tabs" role="tablist">
          ${ITEM_CATEGORIES.map((category) => `<button class="item-category ${selectedItemCategory === category.id ? 'is-active' : ''}" data-item-category="${category.id}" role="tab" aria-selected="${selectedItemCategory === category.id}"><span>${category.icon}</span>${category.label}</button>`).join('')}
        </div>
      </div>
      <div class="shop-grid">
        ${ITEM_CATALOG.filter((item) => item.category === selectedItemCategory && !item.shopHidden).map(renderShopItem).join('')}
      </div>
    </section>
  `;
}

function renderFirstAdoption() {
  const selected = getSpecies(adoptionSelection);
  app.innerHTML = `
    <main class="onboarding">
      <section class="welcome-panel">
        <div class="welcome-copy">
          <span class="logo-lockup"><b>G</b> Take a Glob Care</span>
          <span class="eyebrow">Criadero de Globs</span>
          <h1>Tu nueva amistad<br />empieza aquí.</h1>
          <p>Conoce a los Globs, elige a tu primer compañero y aprended a cuidaros el uno al otro. La primera adopción corre a cargo del criadero.</p>
          <div class="breeder-welcome"><span aria-hidden="true">♡</span><div><strong>Primera adopción gratuita</strong><p>Elige con calma: cada familia tiene una actitud fija y cada Glob posee rasgos individuales.</p></div></div>
        </div>
        <div class="welcome-art" style="--species-color:${selected.color}">
          <div class="art-orbit"><span></span><span></span><span></span></div>
          <img src="${selected.art}" alt="${selected.name}" style="filter:${selected.artFilter || 'none'}" />
          <div class="selected-badge"><small>Has elegido</small><strong>${selected.name}</strong><span>${selected.trait}</span></div>
        </div>
      </section>

      <section class="adoption-setup">
        <div class="setup-heading"><div><span class="step-number">01</span><h2>Elige a tu Glob</h2></div><p>El primero se unirá a ti gratis.</p></div>
        <div class="species-picker">
          ${SPECIES.filter((species) => STARTER_SPECIES.includes(species.id)).map((species) => renderSpeciesChoice(species, species.id === adoptionSelection)).join('')}
        </div>
        <div class="name-step">
          <label for="glob-name"><span class="step-number">02</span><span><strong>¿Cómo se llamará?</strong><small>Puedes usar hasta 18 caracteres.</small></span></label>
          <div class="name-input-wrap">
            <input id="glob-name" maxlength="18" autocomplete="off" placeholder="Escribe un nombre…" value="${escapeHtml(adoptionName)}" />
            <button class="primary-button" data-action="first-adopt">Adoptar gratis <span>→</span></button>
          </div>
        </div>
      </section>
    </main>
  `;

  document.querySelector('#glob-name')?.focus({ preventScroll: true });
}

function renderSpeciesChoice(species, selected) {
  return `
    <button class="species-choice ${selected ? 'is-selected' : ''}" data-species="${species.id}" style="--species-color:${species.color};--species-ink:${species.ink}">
      <span class="choice-art"><img src="${species.art}" alt="" style="filter:${species.artFilter || 'none'}" /></span>
      <span class="choice-copy"><strong>${species.name}</strong><small>${species.trait}</small></span>
      <span class="choice-check">✓</span>
    </button>
  `;
}

function renderAdoptionCenter() {
  const active = getActiveGlob(state);
  const evolutionOffers = state.purchasableEvolutions
    .map((key) => {
      const [speciesId, evolutionIndex] = key.split(':');
      return { speciesId, evolutionIndex: Number(evolutionIndex) };
    })
    .filter(({ speciesId, evolutionIndex }) => getSpecies(speciesId).forms[evolutionIndex]);
  return `
    <section class="page-stack adoption-page">
      <div class="page-hero adoption-hero breeder-hero">
        <div>
          <span class="eyebrow">Criadero de Globs</span>
          <h1>La familia puede crecer.</h1>
          <p>Conoce a los Globs que buscan un hogar y adopta evoluciones que hayas desbloqueado al conservar una forma anterior.</p>
        </div>
        <div class="breeder-mark" aria-hidden="true"><span>♡</span><i></i><i></i></div>
      </div>
      <button class="back-to-shopping" data-view="shopping">← Volver a Compras</button>
      <div class="family-strip card">
        <div><span class="eyebrow">Tu familia</span><strong>${state.globs.length} ${state.globs.length === 1 ? 'Glob' : 'Globs'}</strong></div>
        <div class="family-members">
          ${state.globs
            .map((glob) => {
              const species = getSpecies(glob.speciesId);
              const formArt = species.forms[glob.evolution] ?? species.art;
              return `<button class="family-avatar ${glob.id === active.id ? 'is-active' : ''}" data-switch-glob="${glob.id}" title="Jugar con ${escapeHtml(glob.name)}"><img src="${formArt}" alt="" style="filter:${species.artFilter || 'none'}" /><span>${escapeHtml(glob.name)}</span></button>`;
            })
            .join('')}
        </div>
      </div>
      <div class="adoption-grid">
        ${SPECIES.map((species) => renderAdoptionCard(species)).join('')}
      </div>
      ${evolutionOffers.length ? `
        <section class="evolution-market">
          <div class="section-heading"><div><span class="eyebrow">Evoluciones desbloqueadas</span><h2>Formas disponibles por separado</h2></div></div>
          <p class="evolution-market-intro">Estas formas se desbloquearon al conservar la forma de otro Glob. Cada una cuesta un 15 % más que la etapa anterior.</p>
          <div class="adoption-grid evolution-offer-grid">
            ${evolutionOffers.map(({ speciesId, evolutionIndex }) => renderEvolutionOffer(speciesId, evolutionIndex)).join('')}
          </div>
        </section>
      ` : ''}
      <p class="currency-note"><img src="${ASSETS.currencies.globets}" alt="" /> El criadero nunca te pedirá Globets ni Globetines para adoptar. Los Globets sirven para comprar objetos mejores y contenido especial.</p>
    </section>
  `;
}

const FULL_FAMILY_MESSAGE = `Ya tienes ${getHomeLimit(state)} Globs en casa y la residencia está llena (${getResidenceLimit(state)}). No queda sitio para otro Glob.`;

function farewellMessage(result) {
  const species = getSpecies(result.glob.speciesId);
  const kept = result.keptForms.length
    ? ` Sus formas evolucionadas de ${species.name} te esperan en el Criadero.`
    : '';
  return `${result.glob.name} se ha ido. Gracias por todo lo que le has cuidado.${kept}`;
}

// Despide al Glob elegido (si lo hay) justo antes de adoptar al nuevo, para que nada se pierda si se cancela.
function applyPendingReplacement(cost, isSameGlob) {
  if (!modal?.replaceId) return { ok: true, result: null };
  if (state.currencies.pycoins < cost) return { ok: false, reason: 'pycoins' };
  // Si otro Glob (no el sustituido) ya ocupa esa adopción, no se despide a nadie.
  if (getAllGlobs(state).some((glob) => glob.id !== modal.replaceId && isSameGlob(glob))) return { ok: false, reason: 'owned' };
  const result = abandonGlob(state, modal.replaceId);
  if (!result.ok) return { ok: false, reason: result.reason };
  return { ok: true, result };
}

function announceNewGlob(result) {
  return result.destination === 'home'
    ? `${result.glob.name} ya forma parte de tu familia. Cuidadlo bien.`
    : `En casa ya hay ${getHomeLimit(state)} Globs, así que ${result.glob.name} se queda conmigo en la residencia. Ve a buscarlo cuando haya sitio.`;
}

function renderResidenceGlob(glob, place) {
  const species = getSpecies(glob.speciesId);
  const isActive = place === 'home' && glob.id === state.activeGlobId;
  const moveButton = place === 'home'
    ? `<button class="secondary-button" data-store-glob="${glob.id}" ${state.globs.length <= 1 || state.residence.length >= getResidenceLimit(state) ? 'disabled' : ''}>Dejar en la residencia</button>`
    : `<button class="primary-button" data-take-glob="${glob.id}" ${state.globs.length >= getHomeLimit(state) ? 'disabled' : ''}>Llevar a casa</button>`;
  // No se puede abandonar al único Glob que hay en casa.
  const canAbandon = !(place === 'home' && state.globs.length <= 1);
  const abandonButton = `<button class="text-button danger-link" data-action="abandon-start" data-glob-id="${glob.id}" ${canAbandon ? '' : 'disabled'}>Abandonar</button>`;
  return `
    <article class="residence-glob card" style="--species-color:${species.color}">
      <img src="${getGlobArt(glob)}" alt="${escapeHtml(species.name)}" />
      <div><h3>${escapeHtml(glob.name)}${isActive ? ' <small>· activo</small>' : ''}</h3><p>${escapeHtml(species.name)} · Nv. ${glob.level}</p></div>
      <div class="residence-actions">${moveButton}${abandonButton}</div>
    </article>`;
}

function renderResidence() {
  return `
    <section class="page-stack residence-page">
      <div class="page-hero contests-hero">
        <div><span class="eyebrow">Residencia de Bombot</span><h1>Aquí nadie se queda sin mimos.</h1>        <p>En casa pueden vivir ${getHomeLimit(state)} Globs a la vez. Los demás se quedan aquí, hasta ${getResidenceLimit(state)}, y Bombot los mantiene comidos, limpios y contentos hasta que vuelvas a por ellos.</p></div>
        <div class="hero-bombot"><img src="${ASSETS.bombot}" alt="Bombot" /></div>
      </div>
      <button class="back-to-shopping" data-view="shopping">← Volver a Compras</button>
      <div class="section-heading"><div><span class="eyebrow">En casa</span><h2>${state.globs.length} / ${getHomeLimit(state)}</h2></div></div>
      <div class="residence-grid">${state.globs.map((glob) => renderResidenceGlob(glob, 'home')).join('')}</div>
      <div class="section-heading"><div><span class="eyebrow">En la residencia</span><h2>${state.residence.length} / ${getResidenceLimit(state)}</h2></div></div>
      <div class="residence-grid">${state.residence.length
        ? state.residence.map((glob) => renderResidenceGlob(glob, 'residence')).join('')
        : '<div class="empty-shop card"><span>□</span><h2>La residencia está vacía</h2><p>Cuando tengas más de tres Globs, los que no quepan en casa se quedarán aquí.</p></div>'}</div>
    </section>
  `;
}

function renderAdoptionCard(species) {
  const owned = getAllGlobs(state).some((glob) => glob.speciesId === species.id);
  const affordable = state.currencies.pycoins >= species.adoptionCost;
  const unlocked = isSpeciesUnlocked(state, species.id);
  return `
    <article class="adoption-card ${owned ? 'is-owned' : ''} ${unlocked || owned ? '' : 'is-locked-species'}" style="--species-color:${species.color};--species-ink:${species.ink}">
      <div class="adoption-art"><span>${owned ? 'En tu familia' : unlocked ? species.trait : 'Bloqueado'}</span><img src="${species.art}" alt="${species.name}" style="filter:${unlocked || owned ? species.artFilter || 'none' : 'grayscale(1) brightness(.6)'}" /></div>
      <div class="adoption-card-copy">
        <div><h2>${species.name}</h2><small class="form-names">${escapeHtml((FORM_NAMES[species.id] ?? []).join(' · '))}</small>${species.designer ? `<small class="designer-tag">Diseño de ${escapeHtml(species.designer)}</small>` : ''}</div>
        <p>${species.description}</p>
        <div class="trait-list"><span>${species.trait}</span><span>Personalidad única</span></div>
        ${!owned && !unlocked ? `<div class="unlock-requirement"><span>◆</span>${escapeHtml(describeSpeciesUnlock(species.id))}</div>` : ''}
        ${
          owned
            ? '<button class="secondary-button" disabled>Ya adoptado</button>'
            : !unlocked
              ? '<button class="secondary-button" disabled>Bloqueado</button>'
              : `<button class="primary-button ${affordable ? '' : 'is-muted'}" data-open-adoption="${species.id}"><img src="${ASSETS.currencies.pycoins}" alt="" /> ${species.adoptionCost} PyCoins</button>`
        }
      </div>
    </article>
  `;
}

function renderEvolutionOffer(speciesId, evolutionIndex) {
  const species = getSpecies(speciesId);
  const owned = getAllGlobs(state).some((glob) => glob.speciesId === speciesId && glob.evolution === evolutionIndex);
  const price = getEvolutionPrice(speciesId, evolutionIndex);
  return `
    <article class="adoption-card evolution-offer ${owned ? 'is-owned' : ''}" style="--species-color:${species.color};--species-ink:${species.ink}">
      <div class="adoption-art"><span>Forma ${evolutionIndex + 1}</span><img src="${species.forms[evolutionIndex]}" alt="Evolución ${evolutionIndex} de ${species.name}" /></div>
      <div class="adoption-card-copy">
        <div><h2>${species.name} EVO${evolutionIndex}</h2></div>
        <p>Una forma evolucionada con mayor aprendizaje y un desarrollo superior de su rasgo ${species.trait.toLowerCase()}.</p>
        <div class="trait-list"><span>+${Math.round(evolutionIndex * (species.evolutionGrowth?.learning ?? .12) * 100)}% aprendizaje</span><span>${species.evolutionGrowth?.trait ?? species.trait}</span></div>
        ${owned
          ? '<button class="secondary-button" disabled>Ya forma parte de tu familia</button>'
          : `<button class="primary-button" data-open-evolution-adoption="${speciesId}" data-evolution-index="${evolutionIndex}"><img src="${ASSETS.currencies.pycoins}" alt="" /> ${price} PyCoins</button>`}
      </div>
    </article>
  `;
}

function renderProfile(glob) {
  const species = getSpecies(glob.speciesId);
  const mood = getMood(glob);
  const care = rounded(getCareAverage(glob));
  const adoptedDate = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'long', year: 'numeric' }).format(glob.adoptedAt);
  const evolutionStatus = getEvolutionStatus(glob);
  const evolutionBonuses = getEvolutionBonuses(glob);
  const currentFormArt = species.forms[evolutionStatus.currentIndex] ?? species.art;
  const nextFormArt = evolutionStatus.hasNext ? species.forms[evolutionStatus.nextIndex] : null;

  return `
    <section class="page-stack profile-page">
      <div class="profile-hero" style="--species-color:${species.color}">
        <div class="profile-art"><span class="profile-orbit"></span>${renderGlobFigure(glob, 'profile-figure')}</div>
        <div class="profile-intro">
          <span class="eyebrow">Ficha de compañero</span>
          <h1>${escapeHtml(glob.name)}</h1>
          <p>${escapeHtml(getFormName(glob))} · ${species.name} · Nivel ${glob.level}</p>
          <div class="profile-tags"><span>${mood.icon} ${mood.label}</span><span>◆ ${species.trait}</span><span>◇ ${escapeHtml(glob.secondaryTrait)}</span></div>
        </div>
      </div>
      <div class="profile-grid">
        <article class="card detail-card">
          <span class="eyebrow">Personalidad</span><h2>${species.tagline}</h2><p>${species.description}</p>
          <dl><div><dt>Rasgo de especie</dt><dd>${species.trait}</dd></div><div><dt>Rasgo individual</dt><dd>${escapeHtml(glob.secondaryTrait)}</dd></div><div><dt>Adoptado</dt><dd>${adoptedDate}</dd></div></dl>
        </article>
        <article class="card detail-card">
          <span class="eyebrow">Desarrollo</span><h2>Experiencia y aprendizaje</h2>
          <div class="big-stat"><strong>${glob.xp.total}</strong><span>XP total</span></div>
          <div class="skill-row"><span>Pelota y frisbee</span><strong>${glob.xp.ball} XP</strong></div>
          <div class="skill-row"><span>Salto</span><strong>${glob.xp.jump} XP</strong></div>
          <div class="skill-row"><span>Paseos</span><strong>${glob.xp.walk} XP</strong></div>
          <div class="skill-row"><span>Carreras</span><strong>${glob.xp.race} XP</strong></div>
          <div class="skill-row"><span>Combate</span><strong>${glob.xp.battle} XP</strong></div>
          <div class="skill-row"><span>Natación</span><strong>${Math.round(glob.skills.swim)} / 100</strong></div>
          ${TRAINING_STATS.map((stat) => `<div class="skill-row training-row" title="${escapeHtml(stat.description)}"><span>${stat.label}</span><em class="mini-meter"><i style="width:${Math.round(glob.training?.[stat.id] ?? 0)}%"></i></em><strong>${Math.round(glob.training?.[stat.id] ?? 0)} / 100</strong></div>`).join('')}
          <p class="training-note">El frisbee entrena la recogida, la pelota la velocidad, la cuerda la concentración y los huesos el aguante. Cada cualidad tiene un ritmo diario de 36 puntos; después puedes seguir entrenando con menor rendimiento. Algunas bebidas dan 13 puntos de respiro adicionales.</p>
          ${TRICKS.map((trick) => `<div class="skill-row" title="${escapeHtml(trick.noteText)}"><span>${trick.icon} ${escapeHtml(trick.name)}</span><strong>${getTrickLevel(glob, trick.id) >= getTrickMastery(glob) ? 'Dominado' : `${getTrickLevel(glob, trick.id)} / ${getTrickMastery(glob)}`}</strong></div>`).join('')}
          <div class="skill-row"><span>Rendimiento de paseo</span><strong>${Math.round(glob.stamina)} / ${getStaminaCap(glob)}</strong></div>
          <div class="skill-row evolution-bonus-row"><span>${evolutionBonuses.trait}</span><strong>Etapa ${evolutionBonuses.stage + 1}</strong></div>
          <div class="skill-row evolution-bonus-row"><span>Capacidad de aprendizaje</span><strong>${evolutionBonuses.learningPercent ? `+${evolutionBonuses.learningPercent}%` : 'Base'}</strong></div>
          <div class="skill-row evolution-bonus-row"><span>Respuesta a indicaciones</span><strong>${evolutionBonuses.responsePercent ? `+${evolutionBonuses.responsePercent}%` : 'Base'}</strong></div>
        </article>
        <article class="card detail-card evolution-card ${evolutionStatus.unlocked && !evolutionStatus.declined ? 'is-ready' : ''}">
          <span class="eyebrow">Evolución opcional</span>
          <h2>${evolutionStatus.isMax ? 'Evolución completa' : 'Tu decisión, a su tiempo'}</h2>
          <p>${evolutionStatus.isMax
            ? `${escapeHtml(glob.name)} ha alcanzado su última forma disponible.`
            : `La experiencia desbloquea la siguiente forma, pero tú decides si ${escapeHtml(glob.name)} evoluciona o se queda como está.`}</p>
          <div class="form-counter">Forma ${evolutionStatus.currentIndex + 1} de ${species.forms.length}</div>
          ${evolutionStatus.hasNext ? `
            <div class="evolution-preview" aria-label="Comparación entre la forma actual y la siguiente">
              <div><img src="${currentFormArt}" alt="Forma actual" /><small>Actual</small></div>
              <span aria-hidden="true">→</span>
              <div class="next-form ${evolutionStatus.unlocked ? '' : 'is-locked'}"><img src="${nextFormArt}" alt="Siguiente forma" /><small>${evolutionStatus.declined ? 'En adopciones' : evolutionStatus.unlocked ? 'Desbloqueada' : 'Siguiente'}</small></div>
            </div>
            <div class="evolution-progress">
              <div><span>Progreso de desbloqueo</span><strong>${Math.round(evolutionStatus.progress)}%</strong></div>
              <div><span style="width:${evolutionStatus.progress}%"></span></div>
              <small>${glob.xp.total} / ${evolutionStatus.requiredXp} XP · La amistad no determina la evolución</small>
            </div>
            ${evolutionStatus.unlocked ? `
              <div class="evolution-ready ${evolutionStatus.declined ? 'is-declined' : ''}">
                <strong>${evolutionStatus.declined ? 'Has conservado esta forma' : `${escapeHtml(glob.name)} está a punto de evolucionar`}</strong>
                <p>${evolutionStatus.declined
                  ? `Esta decisión queda aplicada a ${escapeHtml(glob.name)}. La forma siguiente puede adoptarse por separado por ${getEvolutionPrice(glob.speciesId, evolutionStatus.nextIndex)} PyCoins.`
                  : 'Puedes dejar que evolucione gratuitamente o conservar su forma. Si la conservas, la evolución aparecerá como una adopción independiente con un precio un 15 % superior.'}</p>
                <div class="evolution-actions">
                  ${evolutionStatus.declined
                    ? '<button class="primary-button" data-action="open-evolution-center">Ver evolución disponible</button>'
                    : '<button class="primary-button" data-action="evolve-glob">Dejar evolucionar</button><button class="secondary-button" data-action="keep-current-form">Conservar forma</button>'}
                </div>
              </div>
            ` : ''}
          ` : '<div class="evolution-complete"><span>★</span><strong>Última forma alcanzada</strong></div>'}
        </article>
        ${renderGlobRankingCard(glob)}
        ${renderMovesCard(glob)}
        ${renderAccessoriesCard(glob)}
        <article class="card detail-card stats-card">
          <span class="eyebrow">Bienestar</span><h2>${care}% de cuidados</h2><p>La experiencia indica lo que sabe hacer. Los cuidados y la amistad influyen en sus ganas de colaborar.</p>
          <div class="wellbeing-ring" style="--progress:${care * 3.6}deg"><span>${care}<small>/100</small></span></div>
        </article>
      </div>
      <button class="text-button danger-link" data-action="confirm-reset">Reiniciar partida guardada</button>
    </section>
  `;
}

// Qué Glob ha llegado más lejos en las competiciones: primero el nivel más alto ganado, luego el número de victorias.
function renderGlobRankingCard(activeGlob) {
  const ranking = getAllGlobs(state)
    .map((candidate) => ({ glob: candidate, rank: getGlobContestRank(candidate) }))
    .sort((a, b) => b.rank.highest - a.rank.highest || b.rank.wins - a.rank.wins);
  return `
    <article class="card detail-card ranking-card">
      <span class="eyebrow">Competiciones</span><h2>Ranking de tus Globs</h2>
      <p>Cada Glob compite con su propio progreso. Aquí ves quién ha llegado más lejos.</p>
      <ol class="glob-ranking">${ranking.map(({ glob: candidate, rank }, index) => `
        <li class="${candidate.id === activeGlob.id ? 'is-active' : ''}">
          <span class="ranking-position">${index + 1}</span>
          <img src="${getGlobArt(candidate)}" alt="" />
          <div><strong>${escapeHtml(candidate.name)}</strong><small>${escapeHtml(getSpecies(candidate.speciesId).name)}</small></div>
          <div class="ranking-score"><strong>${escapeHtml(rank.highestLabel)}</strong><small>${rank.wins} ${rank.wins === 1 ? 'victoria' : 'victorias'}</small></div>
        </li>`).join('')}</ol>
    </article>`;
}

function renderMovesCard(glob) {
  const moves = getAllMoves(glob.speciesId);
  const equipped = getEquippedMoves(glob);
  return `
    <article class="card detail-card moves-card">
      <span class="eyebrow">Combates</span><h2>Movimientos (${equipped.length}/4 equipados)</h2>
      <p>Cada Glob puede aprender ocho movimientos con amistad y experiencia. En combate solo puedes llevar cuatro. Los tres primeros son comunes a todas las familias.</p>
      <div class="move-list">
        ${moves.map((move, index) => {
          const unlocked = isMoveUnlocked(glob, move);
          const isEquipped = equipped.includes(move.id);
          return `<button type="button" class="move-row ${isEquipped ? 'is-equipped' : ''}" data-toggle-move="${move.id}" ${unlocked ? '' : 'disabled'}>
            <span><strong>${escapeHtml(move.name)}</strong><small>${index < 3 ? 'Genérico' : 'Familia'} · ${escapeHtml(move.description)}</small></span>
            <em>${unlocked ? (isEquipped ? 'Equipado' : 'Equipar') : escapeHtml(describeMoveUnlock(move))}</em>
          </button>`;
        }).join('')}
      </div>
    </article>`;
}

function renderAccessoriesCard(glob) {
  const owned = state.accessories.map(getAccessory).filter(Boolean);
  return `
    <article class="card detail-card accessories-card">
      <span class="eyebrow">Personalización</span><h2>Accesorios</h2>
      <p>Un sombrero, unas gafas o un collar y un traje. Algunas formas también pueden llevar un accesorio de mano. No todos son compatibles con todos los Globs.</p>
      ${ACCESSORY_SLOTS.map((slot) => {
        const slotItems = owned.filter((accessory) => accessory.slot === slot.id);
        const equippedId = glob.accessories?.[slot.id];
        return `<div class="accessory-slot"><h3>${slot.label}${equippedId ? `: ${escapeHtml(getAccessory(equippedId)?.name ?? '')}` : ''}</h3>
          <div class="accessory-options">${slotItems.length ? slotItems.map((accessory) => {
            const compatibility = canEquipAccessory(glob, accessory);
            return `<button type="button" class="accessory-option ${equippedId === accessory.id ? 'is-equipped' : ''} ${compatibility.ok ? '' : 'is-incompatible'}" data-toggle-accessory="${accessory.id}" title="${escapeHtml(compatibility.ok ? accessory.name : compatibility.reason)}"><img src="${accessory.art}" alt="" /><span>${escapeHtml(accessory.name)}</span></button>`;
          }).join('') : '<small class="accessory-empty">Aún no tienes ninguno. Búscalos en los paseos.</small>'}</div></div>`;
      }).join('')}
    </article>`;
}

function findAnyGlob(id) {
  return getAllGlobs(state).find((glob) => glob.id === id) ?? null;
}

// Aviso dentro del modal de adopción cuando el nuevo Glob sustituye a otro.
function renderReplaceNote() {
  const replaced = modal.replaceId ? findAnyGlob(modal.replaceId) : null;
  return replaced ? `<p class="replace-note">Al confirmar, te despedirás de <strong>${escapeHtml(replaced.name)}</strong> para dejarle sitio. Si cierras esta ventana, no pasará nada.</p>` : '';
}

function renderReplacePickModal() {
  const candidates = getAllGlobs(state).filter((glob) => !(state.globs.length <= 1 && state.globs[0]?.id === glob.id));
  return `
    <div class="modal-backdrop" data-action="close-modal">
      <section class="modal-card" role="dialog" aria-modal="true" aria-labelledby="modal-title" data-modal-body>
        <button class="modal-close" data-action="close-modal" aria-label="Cerrar">×</button>
        <span class="eyebrow">No queda sitio</span><h2 id="modal-title">¿Quieres sustituir a uno?</h2>
        <p>Ya tienes ${getHomeLimit(state)} Globs en casa y ${getResidenceLimit(state)} en la residencia. Para que llegue uno nuevo, tendrías que despedirte de otro. Elige a cuál, o cierra para no hacer nada.</p>
        <div class="replace-list">${candidates.map((glob) => {
          const species = getSpecies(glob.speciesId);
          const place = state.globs.some((candidate) => candidate.id === glob.id) ? 'En casa' : 'En la residencia';
          return `<button class="replace-option" data-action="replace-pick" data-glob-id="${glob.id}"><img src="${getGlobArt(glob)}" alt="" /><span><strong>${escapeHtml(glob.name)}</strong><small>${escapeHtml(species.name)} · Nv. ${glob.level} · ${place}</small></span></button>`;
        }).join('')}</div>
      </section>
    </div>`;
}

// Tres advertencias antes de perder a un Glob para siempre.
function renderAbandonModal() {
  const glob = findAnyGlob(modal.globId);
  if (!glob) return '';
  const species = getSpecies(glob.speciesId);
  const name = escapeHtml(glob.name);
  const forms = [];
  for (let form = 1; form <= (glob.evolution ?? 0); form += 1) forms.push(form + 1);
  const replacing = Boolean(modal.pending);
  const header = `<span class="modal-warning">!</span><span class="eyebrow">Advertencia ${modal.step} de 3</span>`;
  let body;
  let confirm;
  if (modal.step === 1) {
    body = `<h2 id="modal-title">¿Seguro que quieres despedirte de ${name}?</h2>
      <p>${replacing ? `Para que llegue tu nuevo Glob, ${name} tendrá que irse.` : `Si abandonas a ${name}, se irá.`} No volverá: una vez se marche, no hay forma de recuperarlo.</p>`;
    confirm = '<button class="danger-button" data-action="abandon-next">Continuar</button>';
  } else if (modal.step === 2) {
    body = `<h2 id="modal-title">Todo su progreso se perderá</h2>
      <ul class="loss-list">
        <li>Nivel ${glob.level} y ${glob.xp.total} XP</li>
        <li>Su amistad contigo (${Math.round(glob.needs.friendship)} / 100)</li>
        <li>Natación (${Math.round(glob.skills?.swim ?? 0)}), rendimiento de paseo y movimientos aprendidos</li>
        <li>Su nombre y su rasgo «${escapeHtml(glob.secondaryTrait ?? '')}»</li>
      </ul>
      <p class="kept-note">${forms.length
        ? `Lo que sí se guarda: sus formas evolucionadas (${forms.map((form) => `forma ${form}`).join(' y ')} de ${escapeHtml(species.name)}) quedarán en el Criadero para que puedas adoptarlas.`
        : `${name} no había evolucionado, así que no hay formas que guardar.`}</p>`;
    confirm = '<button class="danger-button" data-action="abandon-next">Lo entiendo, continuar</button>';
  } else {
    body = `<h2 id="modal-title">Última advertencia</h2>
      <p>Escribe <strong>${name}</strong> para confirmar que quieres despedirte de ${name} para siempre.</p>
      <input id="abandon-name" maxlength="18" autocomplete="off" placeholder="${name}" value="" />`;
    confirm = `<button class="danger-button" data-action="abandon-confirm">${replacing ? 'Continuar con la adopción' : `Despedirme de ${name}`}</button>`;
  }
  return `
    <div class="modal-backdrop" data-action="close-modal">
      <section class="modal-card compact-modal abandon-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" data-modal-body>
        <div class="abandon-portrait"><img src="${getGlobArt(glob)}" alt="${escapeHtml(species.name)}" /></div>
        ${header}${body}
        <div class="modal-actions"><button class="secondary-button" data-action="close-modal">Cancelar</button>${confirm}</div>
      </section>
    </div>`;
}

/* ------------------------------------------------------------------ */
/* Muerte por descuido                                                  */
/* ------------------------------------------------------------------ */

let recentDeaths = [];

function describeDeath({ glob, days }) {
  return `${escapeHtml(glob.name)} pasó ${days} días sin que nadie le diera de comer, de beber, lo limpiara o le hiciera un mimo.`;
}

function renderDeathModal() {
  const deaths = modal.deaths ?? [];
  return `
    <div class="modal-backdrop" data-action="close-modal">
      <section class="modal-card compact-modal death-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" data-modal-body>
        <div class="death-portraits">${deaths.map(({ glob }) => `<img src="${getGlobArt(glob)}" alt="" />`).join('')}</div>
        <span class="eyebrow">Un día triste</span>
        <h2 id="modal-title">${deaths.length === 1 ? `${escapeHtml(deaths[0].glob.name)} se ha ido` : 'Algunos Globs se han ido'}</h2>
        ${deaths.map((death) => `<p>${describeDeath(death)}</p>`).join('')}
        <div class="bombot-says"><img src="${ASSETS.bombot}" alt="" /><div><strong>Bombot</strong><p>Lo siento mucho. Ya no podemos hacer nada por ${deaths.length === 1 ? 'él' : 'ellos'}, pero sí por los que siguen contigo. Cuídalos cada día, aunque sea un mimo.${modal.broughtHome ? ` ${escapeHtml(modal.broughtHome.name)} vuelve de la residencia para hacerte compañía.` : ''}</p></div></div>
        ${deaths.some(({ glob }) => (glob.evolution ?? 0) > 0) ? '<p class="kept-note">Sus formas evolucionadas te esperan en el Criadero.</p>' : ''}
        <div class="modal-actions single-action"><button class="secondary-button" data-action="close-modal">Entendido</button></div>
      </section>
    </div>`;
}

function renderRestart() {
  const options = getRestartOptions(state);
  const lost = recentDeaths.length ? recentDeaths : state.memorial.slice(-3).map((entry) => ({ glob: { ...entry, xp: {} }, days: entry.daysNeglected }));
  const choices = options.species.map(({ id, cost, affordable }) => {
    const species = getSpecies(id);
    return `<button class="species-choice restart-choice" data-restart-species="${id}" ${affordable ? '' : 'disabled'} style="--species-color:${species.color};--species-ink:${species.ink}">
      <span class="choice-art"><img src="${species.art}" alt="" /></span>
      <span class="choice-copy"><strong>${species.name}</strong><small>${options.mode === 'gift' ? 'Regalo de Bombot' : `${cost} PyCoins`}</small></span>
    </button>`;
  }).join('');
  app.innerHTML = `
    <main class="onboarding restart-page">
      <section class="restart-hero">
        <span class="eyebrow">Tu casa está vacía</span>
        <h1>No queda ningún Glob.</h1>
        ${lost.map((death) => `<p>${describeDeath(death)}</p>`).join('')}
        <div class="bombot-says"><img src="${ASSETS.bombot}" alt="" /><div><strong>Bombot</strong><p>${options.mode === 'buy'
          ? `Sé que duele. Tienes ${state.currencies.pycoins} PyCoins, así que el próximo Glob tendrás que adoptarlo tú. Esta vez, cuídalo cada día.`
          : 'Sé que duele. No tienes PyCoins suficientes, así que te regalo un Glob. Puedes elegir entre el Verde y el Ducky. Esta vez, cuídalo cada día.'}</p></div></div>
      </section>
      <section class="adoption-setup restart-setup">
        <div class="name-step">
          <label for="restart-name"><span class="step-number">01</span><span><strong>¿Cómo se llamará?</strong><small>Puedes usar hasta 18 caracteres.</small></span></label>
          <div class="name-input-wrap"><input id="restart-name" maxlength="18" autocomplete="off" placeholder="Escribe un nombre…" value="" /></div>
        </div>
        <div class="setup-heading"><div><span class="step-number">02</span><h2>${options.mode === 'buy' ? 'Adopta a un nuevo Glob' : 'Elige tu regalo'}</h2></div><p>${options.mode === 'buy' ? 'Se paga con tus PyCoins. Al pulsar uno, se adopta.' : 'Gratis, de parte de Bombot. Al pulsar uno, es tuyo.'}</p></div>
        <div class="species-picker">${choices}</div>
      </section>
    </main>`;
}

function handleNeglect({ announceWarnings = false } = {}) {
  if (!state.hasAdopted) return;
  const result = checkNeglect(state);
  if (result.died.length) {
    recentDeaths = result.died;
    if (state.globs.length) modal = { type: 'death', deaths: result.died, broughtHome: result.broughtHome };
    view = 'home';
    render();
    return;
  }
  if (announceWarnings && result.warnings.length) {
    const worst = result.warnings.sort((a, b) => a.left - b.left)[0];
    setTimeout(() => showBombot(`${worst.glob.name} lleva ${worst.days} días sin cuidados. Dale de comer, de beber, límpialo o hazle un mimo: si sigue así, en unos ${worst.left} días podría morir.`), 900);
  }
}

function renderModal() {
  if (modal.type === 'death') return renderDeathModal();
  if (modal.type === 'replace-pick') return renderReplacePickModal();
  if (modal.type === 'abandon') return renderAbandonModal();
  if (modal.type === 'adopt') {
    const species = getSpecies(modal.speciesId);
    return `
      <div class="modal-backdrop" data-action="close-modal">
        <section class="modal-card" role="dialog" aria-modal="true" aria-labelledby="modal-title" data-modal-body>
          <button class="modal-close" data-action="close-modal" aria-label="Cerrar">×</button>
          <div class="modal-art" style="--species-color:${species.color}"><img src="${species.art}" alt="${species.name}" style="filter:${species.artFilter || 'none'}" /></div>
          <span class="eyebrow">Nueva adopción</span><h2 id="modal-title">¿Cómo se llamará?</h2><p>${species.name} se unirá a tu familia por ${species.adoptionCost} PyCoins.</p>${renderReplaceNote()}
          <input id="modal-glob-name" maxlength="18" autocomplete="off" placeholder="Nombre de tu Glob" value="" />
          <button class="primary-button full-button" data-action="confirm-adoption" data-species-id="${species.id}"><img src="${ASSETS.currencies.pycoins}" alt="" /> Confirmar por ${species.adoptionCost}</button>
        </section>
      </div>
    `;
  }

  if (modal.type === 'evolution-adopt') {
    const species = getSpecies(modal.speciesId);
    const price = getEvolutionPrice(modal.speciesId, modal.evolutionIndex);
    return `
      <div class="modal-backdrop" data-action="close-modal">
        <section class="modal-card" role="dialog" aria-modal="true" aria-labelledby="modal-title" data-modal-body>
          <button class="modal-close" data-action="close-modal" aria-label="Cerrar">×</button>
          <div class="modal-art" style="--species-color:${species.color}"><img src="${species.forms[modal.evolutionIndex]}" alt="Forma evolucionada de ${species.name}" /></div>
          <span class="eyebrow">Evolución independiente</span><h2 id="modal-title">¿Cómo se llamará?</h2><p>Esta forma evolucionada se unirá como un Glob independiente por ${price} PyCoins.</p>${renderReplaceNote()}
          <input id="modal-glob-name" maxlength="18" autocomplete="off" placeholder="Nombre de tu Glob" value="" />
          <button class="primary-button full-button" data-action="confirm-evolution-adoption" data-species-id="${species.id}" data-evolution-index="${modal.evolutionIndex}"><img src="${ASSETS.currencies.pycoins}" alt="" /> Confirmar por ${price}</button>
        </section>
      </div>
    `;
  }

  return `
    <div class="modal-backdrop" data-action="close-modal">
      <section class="modal-card compact-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" data-modal-body>
        <span class="modal-warning">!</span><h2 id="modal-title">¿Reiniciar la partida?</h2><p>Se borrarán tus Globs, monedas y progreso guardado en este navegador.</p>
        <div class="modal-actions"><button class="secondary-button" data-action="close-modal">Cancelar</button><button class="danger-button" data-action="reset-save">Sí, reiniciar</button></div>
      </section>
    </div>
  `;
}

function showToast(message, icon = '✓') {
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.innerHTML = `<span>${icon}</span><p>${escapeHtml(message)}</p>`;
  toastRegion.append(toast);
  requestAnimationFrame(() => toast.classList.add('is-visible'));
  setTimeout(() => {
    toast.classList.remove('is-visible');
    setTimeout(() => toast.remove(), 250);
  }, 2800);
}

function showBombot(message) {
  const toast = document.createElement('div');
  toast.className = 'bombot-toast';
  toast.innerHTML = `<img src="${ASSETS.bombot}" alt="" /><div><strong>Bombot</strong><p>${escapeHtml(message)}</p></div>`;
  toastRegion.append(toast);
  requestAnimationFrame(() => toast.classList.add('is-visible'));
  setTimeout(() => {
    toast.classList.remove('is-visible');
    setTimeout(() => toast.remove(), 250);
  }, 4200);
}

function createEffects(kind) {
  const layer = document.querySelector('#effect-layer');
  if (!layer) return;
  const content = {
    feed: ['🍎', '✦', '✦'],
    water: ['💧', '💧', '✦'],
    bath: ['○', '◌', '○', '✧', '◌'],
    pet: ['♥', '♥', '♡'],
    ball: ['⚽', '✦'],
  }[kind] ?? ['✦'];

  content.forEach((symbol, index) => {
    const particle = document.createElement('span');
    particle.className = `effect-particle effect-${kind}`;
    particle.textContent = symbol;
    particle.style.setProperty('--x', `${34 + Math.random() * 34}%`);
    particle.style.setProperty('--delay', `${index * 90}ms`);
    layer.append(particle);
    setTimeout(() => particle.remove(), 1400);
  });
}

function reactToFace() {
  const glob = getActiveGlob(state);
  const species = getSpecies(glob.speciesId);
  const reactions = FACE_INTERACTIONS[species.id] ?? FACE_INTERACTIONS.green;
  const previousIndex = lastFaceReactionByGlob.get(glob.id) ?? -1;
  let reactionIndex = Math.floor(Math.random() * reactions.length);
  if (reactions.length > 1 && reactionIndex === previousIndex) {
    reactionIndex = (reactionIndex + 1) % reactions.length;
  }
  lastFaceReactionByGlob.set(glob.id, reactionIndex);
  const reaction = reactions[reactionIndex];
  const bubble = document.querySelector('#face-reaction');
  const stage = document.querySelector('#glob-interaction');
  const layer = document.querySelector('#effect-layer');
  if (!bubble || !stage) return;

  clearTimeout(faceReactionTimeout);
  stage.classList.remove(
    'face-motion-soft',
    'face-motion-nuzzle',
    'face-motion-tilt',
    'face-motion-excited',
    'face-motion-charge',
    'face-motion-sway',
    'face-motion-glitch',
    'face-motion-startled',
    'face-motion-wobble',
  );
  stage.classList.add(`face-motion-${reaction.motion}`);
  bubble.querySelector('.face-expression').textContent = reaction.expression;
  bubble.querySelector('.face-message').textContent = reaction.message;
  bubble.hidden = false;
  requestAnimationFrame(() => bubble.classList.add('is-visible'));

  if (layer) {
    Array.from({ length: species.id === 'black' ? 5 : 3 }, (_, index) => {
      const particle = document.createElement('span');
      particle.className = `effect-particle face-symbol face-symbol--${species.id}`;
      particle.textContent = reaction.symbol;
      particle.style.setProperty('--x', `${36 + Math.random() * 30}%`);
      particle.style.setProperty('--delay', `${index * 75}ms`);
      layer.append(particle);
      setTimeout(() => particle.remove(), 1400);
      return particle;
    });
  }

  const now = Date.now();
  if (now - lastFaceRewardAt >= 8_000) {
    lastFaceRewardAt = now;
    changeNeeds(glob, { friendship: 0.8, fun: 0.5 });
    markCared(glob);
    saveState(state);
  }

  faceReactionTimeout = setTimeout(() => {
    bubble.classList.remove('is-visible');
    stage.classList.remove(`face-motion-${reaction.motion}`);
    setTimeout(() => {
      bubble.hidden = true;
    }, 180);
  }, 2700);
}

function pointInsideRect(x, y, rect) {
  return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
}

// Rectángulo real del dibujo del Glob en pantalla (sin el hueco vacío de la imagen cuadrada).
function getGlobArtRect() {
  const image = document.querySelector('#glob-interaction .glob-main');
  if (!image) return null;
  const box = image.getBoundingClientRect();
  const side = Math.min(box.width, box.height);
  const left = box.left + (box.width - side) / 2;
  const top = box.top + (box.height - side) / 2;
  const bounds = getArtBounds(getActiveGlob(state));
  return {
    left: left + (side * bounds.left) / 100,
    right: left + (side * bounds.right) / 100,
    top: top + (side * bounds.top) / 100,
    bottom: top + (side * bounds.bottom) / 100,
  };
}

function getGlobDropRect() {
  return getGlobArtRect();
}

function createScrubBubble(clientX, clientY) {
  const room = document.querySelector('.room-card');
  const layer = document.querySelector('#effect-layer');
  if (!room || !layer) return;
  const rect = room.getBoundingClientRect();
  const bubble = document.createElement('span');
  bubble.className = 'scrub-bubble';
  bubble.textContent = Math.random() > 0.5 ? '○' : '◌';
  bubble.style.left = `${clientX - rect.left}px`;
  bubble.style.top = `${clientY - rect.top}px`;
  layer.append(bubble);
  setTimeout(() => bubble.remove(), 900);
}

function beginItemDrag(event) {
  const source = event.target.closest('[data-drag-item]');
  if (!source || view !== 'home' || actionLocked || dragSession) return;
  const item = ITEM_CATALOG.find((candidate) => candidate.id === source.dataset.dragItem);
  if (!item || (state.inventory[item.id] ?? 0) <= 0) return;
  event.preventDefault();

  const ghost = document.createElement('img');
  ghost.className = 'dragged-item';
  ghost.src = item.art;
  ghost.alt = '';
  document.body.append(ghost);

  dragSession = {
    item,
    ghost,
    source,
    pointerId: event.pointerId,
    x: event.clientX,
    y: event.clientY,
    lastX: event.clientX,
    lastY: event.clientY,
    lastTime: performance.now(),
    velocityX: 0,
    velocityY: 0,
    scrubDistance: 0,
    bubbleDistance: 0,
  };
  source.setPointerCapture?.(event.pointerId);
  ghost.style.left = `${event.clientX}px`;
  ghost.style.top = `${event.clientY}px`;
  source.classList.add('is-dragging');
  document.body.classList.add('is-dragging-item');
  document.querySelector('.room-card')?.classList.add('is-awaiting-drop');
}

function moveItemDrag(event) {
  if (!dragSession || event.pointerId !== dragSession.pointerId) return;
  event.preventDefault();
  const now = performance.now();
  const elapsed = Math.max(8, now - dragSession.lastTime);
  const deltaX = event.clientX - dragSession.lastX;
  const deltaY = event.clientY - dragSession.lastY;
  const distance = Math.hypot(deltaX, deltaY);
  dragSession.velocityX = dragSession.velocityX * 0.55 + (deltaX / elapsed) * 0.45;
  dragSession.velocityY = dragSession.velocityY * 0.55 + (deltaY / elapsed) * 0.45;
  dragSession.x = event.clientX;
  dragSession.y = event.clientY;
  dragSession.lastX = event.clientX;
  dragSession.lastY = event.clientY;
  dragSession.lastTime = now;
  dragSession.ghost.style.left = `${event.clientX}px`;
  dragSession.ghost.style.top = `${event.clientY}px`;

  const globRect = getGlobDropRect();
  const overGlob = globRect && pointInsideRect(event.clientX, event.clientY, globRect);
  document.querySelector('#glob-interaction')?.classList.toggle('is-drop-target', Boolean(overGlob));

  if (dragSession.item.interaction?.type === 'scrub' && overGlob) {
    dragSession.scrubDistance += distance;
    dragSession.bubbleDistance += distance;
    if (dragSession.bubbleDistance >= 32) {
      dragSession.bubbleDistance = 0;
      createScrubBubble(event.clientX, event.clientY);
    }
  }
}

function finishItemDrag(event) {
  if (!dragSession || event.pointerId !== dragSession.pointerId) return;
  const session = dragSession;
  dragSession = null;
  const room = document.querySelector('.room-card');
  const roomRect = room?.getBoundingClientRect();
  const globRect = getGlobDropRect();
  const inRoom = roomRect && pointInsideRect(event.clientX, event.clientY, roomRect);
  const overGlob = globRect && pointInsideRect(event.clientX, event.clientY, globRect);

  if (session.source?.hasPointerCapture?.(session.pointerId)) session.source.releasePointerCapture(session.pointerId);
  session.ghost.remove();
  document.querySelector('[data-drag-item].is-dragging')?.classList.remove('is-dragging');
  document.body.classList.remove('is-dragging-item');
  room?.classList.remove('is-awaiting-drop');
  document.querySelector('#glob-interaction')?.classList.remove('is-drop-target');

  if (!inRoom) {
    showToast(`${session.item.name} vuelve a la mochila.`, '↩');
    return;
  }

  if (['throw', 'place-in-room'].includes(session.item.interaction?.type)) {
    playWithItem(session.item, {
      x: event.clientX,
      y: event.clientY,
      velocityX: session.velocityX,
      velocityY: session.velocityY,
    });
    return;
  }

  if (session.item.interaction?.type === 'scrub') {
    const requiredDistance = session.item.interaction.minDistance ?? 75;
    if (overGlob && session.scrubDistance >= requiredDistance) {
      useCareItem(session.item);
    } else {
      showToast(`Frota ${session.item.name} suavemente sobre el Glob.`, '○');
    }
    return;
  }

  if (overGlob) useCareItem(session.item);
  else showToast(`Suelta ${session.item.name} sobre el Glob.`, '↩');
}

function cancelItemDrag(event = null) {
  if (!dragSession || (event?.pointerId != null && event.pointerId !== dragSession.pointerId)) return;
  const session = dragSession;
  dragSession = null;
  if (session.source?.hasPointerCapture?.(session.pointerId)) session.source.releasePointerCapture(session.pointerId);
  session.ghost.remove();
  session.source?.classList.remove('is-dragging');
  document.body.classList.remove('is-dragging-item');
  document.querySelector('.room-card')?.classList.remove('is-awaiting-drop');
  document.querySelector('#glob-interaction')?.classList.remove('is-drop-target');
}

function consumeInventoryItem(item) {
  if (!isConsumableItem(item)) return true;
  const quantity = state.inventory[item.id] ?? 0;
  if (quantity <= 0) return false;
  state.inventory[item.id] = quantity - 1;
  return true;
}

function useCareItem(item) {
  if (actionLocked || !item || item.activity) return;
  const glob = getActiveGlob(state);
  if (item.isTrash) {
    showToast(`${glob.name} no quiere ${item.name.toLowerCase()}. Mejor véndelo en Segunda mano.`, '!');
    return;
  }
  if (item.restProtectionHours && isAsleep(glob)) {
    showToast(`${glob.name} está durmiendo. El café será más útil cuando se despierte.`, '☾');
    return;
  }
  if ((state.inventory[item.id] ?? 0) <= 0 || !consumeInventoryItem(item)) {
    showToast(`${item.name} ya no está en tu mochila.`, '!');
    return;
  }

  changeNeeds(glob, item.changes);
  const restoredRest = item.restBoost ? restoreRest(glob, item.restBoost) : 0;
  if (item.restProtectionHours) protectRest(glob, item.restProtectionHours);
  const trainingRest = item.trainingRest ? grantTrainingRest(glob, item.trainingRest) : 0;
  markCared(glob);
  if (item.staminaBoost) addStamina(glob, item.staminaBoost);
  if (item.swimBoost) addSwimSkill(glob, item.swimBoost);
  const evolutionBefore = getEvolutionStatus(glob);
  const bonusXp = item.xpGrant ? addExperience(glob, 'care', item.xpGrant) : 0;
  const evolutionAfter = getEvolutionStatus(glob);
  const evolutionUnlockedNow = evolutionAfter.unlocked && !evolutionBefore.unlocked;
  const caretakerProgress = grantCaretakerExperience(glob, 1);
  state.stats.totalCareActions += 1;
  saveState(state);
  createEffects(item.effect);
  document.querySelector('#glob-interaction')?.classList.add('is-reacting');
  actionLocked = true;
  const restNote = restoredRest ? ` · Sueño +${Math.round(restoredRest)}`
    : item.restProtectionHours ? ` · Sueño protegido ${item.restProtectionHours} h`
      : trainingRest ? ` · Respiro de entrenamiento +${trainingRest}`
        : '';
  showToast(`${item.name}: ${item.reaction}${bonusXp ? ` · +${bonusXp} XP` : ''}${restNote}`, '✦');
  if (evolutionUnlockedNow) {
    setTimeout(() => showBombot(`${glob.name} está preparado para evolucionar. La decisión está disponible en su ficha.`), 350);
  } else {
    announceProductUnlocks(caretakerProgress.unlocked, glob);
  }
  setTimeout(() => {
    actionLocked = false;
    render();
  }, 850);
}

function updateNeedRow(glob, needId) {
  const row = document.querySelector(`[data-need-id="${needId}"]`);
  if (!row) return;
  const value = rounded(glob.needs[needId]);
  const status = value >= 70 ? 'Bien' : value >= 40 ? 'Atención' : 'Bajo';
  const bar = row.querySelector('.need-track');
  const fill = row.querySelector('.need-track > span');
  const label = row.querySelector('.need-content small');
  const number = row.querySelector(':scope > strong');
  if (bar) bar.setAttribute('aria-valuenow', String(value));
  if (fill) fill.style.width = `${value}%`;
  if (label) label.textContent = status;
  if (number) number.textContent = String(value);
}

function rewardPetting({ announce = true, intensity = 1 } = {}) {
  const now = Date.now();
  if (now - lastPetRewardAt < 700) return false;
  lastPetRewardAt = now;
  const glob = getActiveGlob(state);
  changeNeeds(glob, { friendship: 2.2 * intensity, fun: 0.8 * intensity });
  markCared(glob);
  state.stats.totalCareActions += 1;
  saveState(state);
  createEffects('pet');
  updateNeedRow(glob, 'friendship');
  updateNeedRow(glob, 'fun');

  const target = document.querySelector('#glob-interaction');
  if (target && Math.random() < 0.48) {
    target.classList.remove('is-shaking');
    requestAnimationFrame(() => target.classList.add('is-shaking'));
    setTimeout(() => target.classList.remove('is-shaking'), 460);
  }
  if (announce) showToast(`${glob.name} disfruta de tus mimos.`, '♥');
  return true;
}

function setupPetting() {
  const target = document.querySelector('#glob-interaction');
  if (!target) return;
  let active = false;
  let travelled = 0;
  let previous = null;
  let pointerId = null;
  let holdStarted = false;
  let holdTimer = null;
  let holdInterval = null;

  const clearHold = () => {
    clearTimeout(holdTimer);
    clearInterval(holdInterval);
    holdTimer = null;
    holdInterval = null;
    target.classList.remove('is-cuddled');
  };

  target.addEventListener('keydown', (event) => {
    if (event.target !== target || !['Enter', ' '].includes(event.key)) return;
    event.preventDefault();
    rewardPetting();
  });

  target.addEventListener('pointerdown', (event) => {
    if (event.target.closest('.face-hotspot') || active) return;
    // Solo se acaricia el dibujo, no el hueco vacío alrededor del Glob.
    const art = getGlobArtRect();
    if (art && !pointInsideRect(event.clientX, event.clientY, art)) return;
    active = true;
    holdStarted = false;
    travelled = 0;
    pointerId = event.pointerId;
    previous = { x: event.clientX, y: event.clientY };
    target.setPointerCapture?.(event.pointerId);
    target.classList.add('is-petting');

    holdTimer = setTimeout(() => {
      if (!active) return;
      holdStarted = true;
      target.classList.add('is-cuddled');
      rewardPetting({ announce: true, intensity: 0.8 });
      holdInterval = setInterval(() => {
        if (active) rewardPetting({ announce: false, intensity: 0.55 });
      }, 1150);
    }, 430);
  });

  target.addEventListener('pointermove', (event) => {
    if (!active || event.pointerId !== pointerId || !previous) return;
    const rect = getGlobArtRect() ?? target.getBoundingClientRect();
    const overTarget = pointInsideRect(event.clientX, event.clientY, rect);
    if (!overTarget) return;
    const distance = Math.hypot(event.clientX - previous.x, event.clientY - previous.y);
    travelled += distance;
    previous = { x: event.clientX, y: event.clientY };

    if (travelled >= 38) {
      createEffects('pet');
      target.classList.add('is-stroked');
      setTimeout(() => target.classList.remove('is-stroked'), 280);
    }
    if (travelled >= 95) {
      rewardPetting({ announce: !holdStarted, intensity: 1 });
      travelled = 0;
    }
  });

  const finish = (event, cancelled = false) => {
    if (!active || (event?.pointerId != null && event.pointerId !== pointerId)) return;
    const wasHolding = holdStarted;
    const remainingTravel = travelled;
    active = false;
    holdStarted = false;
    clearHold();
    target.classList.remove('is-petting', 'is-stroked');
    if (pointerId != null && target.hasPointerCapture?.(pointerId)) target.releasePointerCapture(pointerId);
    pointerId = null;
    previous = null;
    if (!cancelled && !wasHolding) rewardPetting({ announce: true, intensity: remainingTravel > 20 ? 1 : 0.65 });
  };

  target.addEventListener('pointerup', (event) => finish(event));
  target.addEventListener('pointercancel', (event) => finish(event, true));
}

function getToyMotionType(item) {
  if (item.category === 'rope' || item.activity === 'jump' || item.id.includes('rope')) return 'rope';
  if (item.category === 'frisbee' || item.id.includes('frisbee')) return 'frisbee';
  return 'ball';
}

function animateThrownToy(element, motionType, start, target, velocity) {
  const speed = Math.hypot(velocity.x, velocity.y);
  const duration = Math.max(620, 1050 - speed * 170);
  const deltaX = target.x - start.x;
  const peakY = Math.max(55, Math.min(start.y, target.y) - (motionType === 'frisbee' ? 52 : 105 + speed * 18));

  if (motionType === 'frisbee') {
    element.animate([
      { left: `${start.x}px`, top: `${start.y}px`, transform: 'translate(-50%,-50%) rotate(0deg) scale(.86)', offset: 0 },
      { left: `${start.x + deltaX * .38}px`, top: `${peakY}px`, transform: 'translate(-50%,-50%) rotate(190deg) scale(1.08,.9)', offset: .38 },
      { left: `${start.x + deltaX * .78}px`, top: `${target.y - 12}px`, transform: 'translate(-50%,-50%) rotate(430deg) scale(1,.84)', offset: .78 },
      { left: `${target.x}px`, top: `${target.y}px`, transform: 'translate(-50%,-50%) rotate(560deg) scale(.96,.9)', offset: 1 },
    ], { duration, easing: 'cubic-bezier(.18,.72,.25,1)', fill: 'forwards' });
    setTimeout(() => element.classList.add('is-hovering'), duration - 80);
  } else {
    element.animate([
      { left: `${start.x}px`, top: `${start.y}px`, transform: 'translate(-50%,-50%) rotate(0deg) scale(.82)', offset: 0 },
      { left: `${start.x + deltaX * .48}px`, top: `${peakY}px`, transform: 'translate(-50%,-50%) rotate(310deg) scale(1.04)', offset: .46 },
      { left: `${target.x}px`, top: `${target.y}px`, transform: 'translate(-50%,-50%) rotate(650deg) scale(.96,1.04)', offset: .74 },
      { left: `${target.x - Math.sign(deltaX || 1) * 14}px`, top: `${target.y - 30}px`, transform: 'translate(-50%,-50%) rotate(735deg) scale(.98)', offset: .84 },
      { left: `${target.x + Math.sign(deltaX || 1) * 10}px`, top: `${target.y}px`, transform: 'translate(-50%,-50%) rotate(800deg) scale(1)', offset: .93 },
      { left: `${target.x}px`, top: `${target.y}px`, transform: 'translate(-50%,-50%) rotate(840deg) scale(1)', offset: 1 },
    ], { duration: duration + 260, easing: 'cubic-bezier(.2,.65,.3,1)', fill: 'forwards' });
    setTimeout(() => element.classList.add('is-landed'), duration + 190);
  }

  element.style.left = `${target.x}px`;
  element.style.top = `${target.y}px`;
}

function playWithItem(item, throwGesture = null) {
  const motionType = getToyMotionType(item);
  const isToy = ['play', 'ball', 'frisbee', 'rope', 'bone'].includes(item?.category);
  if (actionLocked || !item || !isToy) return;
  const glob = getActiveGlob(state);
  if ((state.inventory[item.id] ?? 0) <= 0) {
    showToast(`${item.name} no está en tu mochila.`, '!');
    return;
  }
  if (!canPerform(glob)) {
    showBombot(`${glob.name} necesita comer, beber o descansar antes de jugar.`);
    return;
  }

  if (!respondsToCue(glob)) {
    const species = getSpecies(glob.speciesId);
    changeNeeds(glob, { friendship: 0.5 });
    saveState(state);
    createEffects('pet');
    const explanation = species.id === 'black'
      ? `${glob.name} ha cambiado de idea de forma impredecible. Ten paciencia: la amistad mejorará su disposición a responder.`
      : `${glob.name} se ha distraído. Una amistad mayor facilitará que responda a tus indicaciones.`;
    showBombot(explanation);
    return;
  }

  const room = document.querySelector('.room-card');
  const stage = document.querySelector('#glob-interaction');
  if (!room || !stage) return;
  actionLocked = true;

  const playObject = document.createElement('img');
  playObject.src = item.art;
  playObject.alt = '';
  playObject.className = `play-object play-object--${motionType}`;
  room.append(playObject);

  if (motionType === 'rope') {
    requestAnimationFrame(() => playObject.classList.add('is-active'));
    setTimeout(() => stage.classList.add('is-jumping'), 250);
  } else {
    const roomRect = room.getBoundingClientRect();
    const startX = Math.max(35, Math.min(roomRect.width - 35, (throwGesture?.x ?? roomRect.left + roomRect.width / 2) - roomRect.left));
    const startY = Math.max(70, Math.min(roomRect.height - 70, (throwGesture?.y ?? roomRect.top + roomRect.height * 0.72) - roomRect.top));
    const velocity = {
      x: throwGesture?.velocityX ?? 0,
      y: throwGesture?.velocityY ?? -0.8,
    };
    const distanceScale = motionType === 'frisbee' ? 245 : 190;
    const targetX = Math.max(55, Math.min(roomRect.width - 55, startX + velocity.x * distanceScale));
    const targetY = Math.max(roomRect.height * 0.24, Math.min(roomRect.height * 0.68, startY + velocity.y * (motionType === 'frisbee' ? 115 : 145)));
    playObject.style.left = `${startX}px`;
    playObject.style.top = `${startY}px`;
    playObject.style.bottom = 'auto';
    const chaseX = Math.max(-roomRect.width * .34, Math.min(roomRect.width * .34, targetX - roomRect.width / 2));
    stage.style.setProperty('--chase-x', `${chaseX}px`);
    // Los Globs miran a la izquierda: si el juguete cae a su derecha (a su espalda), se gira.
    stage.classList.toggle('is-facing-right', chaseX > 8);
    requestAnimationFrame(() => animateThrownToy(playObject, motionType, { x: startX, y: startY }, { x: targetX, y: targetY }, velocity));
    setTimeout(() => stage.classList.add('is-fetching', 'is-chasing'), motionType === 'frisbee' ? 300 : 430);
  }

  setTimeout(() => {
    changeNeeds(glob, item.changes);
    const evolutionBefore = getEvolutionStatus(glob);
    const learnedXp = addExperience(glob, item.activity, item.xp);
    // Cada juguete entrena una cualidad; los mejores juguetes entrenan algo más.
    const trainedStat = { frisbee: 'catch', ball: 'speed', rope: 'focus', bone: 'endurance' }[item.category];
    const trained = trainedStat ? trainGlob(glob, trainedStat, 2.5 + item.tier * 0.25) : 0;
    const trainedLabel = { catch: 'recogida', speed: 'velocidad', focus: 'concentración', endurance: 'aguante' }[trainedStat];
    const caretakerProgress = grantCaretakerExperience(glob, Math.max(2, Math.round(learnedXp * 0.45)));
    const globalXp = caretakerProgress.gained;
    const evolutionAfter = getEvolutionStatus(glob);
    const evolutionUnlockedNow = evolutionAfter.unlocked
      && !evolutionBefore.unlocked
      && evolutionAfter.nextIndex === evolutionBefore.nextIndex;
    const earnedPycoins = claimDailyPlayReward(state, item.reward);
    state.currencies.pycoins += earnedPycoins;
    if (item.activity === 'ball') state.stats.ballsFetched += 1;
    state.stats.totalCareActions += 1;
    saveState(state);
    playObject.remove();
    actionLocked = false;
    const coinMessage = earnedPycoins ? ` · +${earnedPycoins} PyCoins` : ' · recompensa diaria completada';
    const trainingMessage = trainedStat
      ? (trained > 0.05 ? ` · +${trained.toFixed(1)} ${trainedLabel}` : ` · ${trainedLabel}: sin más aprendizaje hoy`)
      : '';
    showToast(`${glob.name} ${item.reaction}: +${learnedXp} XP${trainingMessage} · +${globalXp} XP cuidador${coinMessage}`, '★');
    render();
    if (evolutionUnlockedNow) {
      setTimeout(() => showBombot(`${glob.name} está preparado para evolucionar. Ve a su ficha para decidir si dejas que evolucione o conservas su forma.`), 350);
    } else {
      announceProductUnlocks(caretakerProgress.unlocked, glob);
    }
  }, 2600);
}

function navigate(nextView) {
  if (selectedItemCategory === 'etc' && nextView !== 'home') selectedItemCategory = 'food';
  view = nextView;
  modal = null;
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

app.addEventListener('input', (event) => {
  if (event.target.id === 'music-volume') {
    setMusicVolume(Number(event.target.value) / 100);
    if (getMusicSettings().muted && Number(event.target.value) > 0) {
      setMusicMuted(false);
      refreshMusicToggle();
    }
    return;
  }
  if (event.target.id === 'glob-name') adoptionName = event.target.value;
});

app.addEventListener('keydown', (event) => {
  if (event.ctrlKey && event.altKey && event.code === 'KeyR') {
    event.preventDefault();
    resetSave();
    state = loadState();
    view = 'adoption';
    modal = null;
    adoptionName = '';
    adoptionSelection = 'green';
    selectedItemCategory = 'food';
    cancelItemDrag();
    render();
    showToast('Partida reiniciada al instante.', '↻');
    return;
  }
  if (event.key === 'Enter' && event.target.id === 'glob-name') {
    document.querySelector('[data-action="first-adopt"]')?.click();
  }
  if (event.key === 'Enter' && event.target.id === 'abandon-name') {
    document.querySelector('[data-action="abandon-confirm"]')?.click();
  }
  if (event.key === 'Enter' && event.target.id === 'modal-glob-name') {
    document.querySelector('[data-action="confirm-adoption"], [data-action="confirm-evolution-adoption"]')?.click();
  }
  if (event.key === 'Escape' && modal) {
    modal = null;
    render();
  }
});

app.addEventListener('pointerdown', beginItemDrag);
window.addEventListener('pointermove', moveItemDrag, { passive: false });
window.addEventListener('pointerup', finishItemDrag);
window.addEventListener('pointercancel', cancelItemDrag);
window.addEventListener('blur', () => cancelItemDrag());
document.addEventListener('visibilitychange', () => {
  if (document.hidden) cancelItemDrag();
});

app.addEventListener('click', (event) => {
  const restartButton = event.target.closest('[data-restart-species]');
  if (restartButton) {
    const input = document.querySelector('#restart-name');
    const name = input?.value.trim() ?? '';
    if (!name) {
      input?.classList.add('has-error');
      input?.focus();
      showToast('Escribe primero un nombre para tu nuevo Glob.', '!');
      return;
    }
    const options = getRestartOptions(state);
    const choice = options.species.find((option) => option.id === restartButton.dataset.restartSpecies);
    if (!choice?.affordable) return;
    const result = adoptGlob(state, choice.id, name, { free: options.mode === 'gift' });
    if (!result.ok) {
      showToast(result.reason === 'pycoins' ? 'No tienes suficientes PyCoins.' : 'No se ha podido adoptar.', '!');
      return;
    }
    recentDeaths = [];
    view = 'home';
    modal = null;
    render();
    showBombot(options.mode === 'gift'
      ? `${result.glob.name} es tuyo. Cuídalo mucho: a partir de ahora depende de ti.`
      : `${result.glob.name} ya está en casa. Esta vez no te olvides de él.`);
    return;
  }

  const speciesButton = event.target.closest('[data-species]');
  if (speciesButton) {
    adoptionName = document.querySelector('#glob-name')?.value ?? adoptionName;
    adoptionSelection = speciesButton.dataset.species;
    renderFirstAdoption();
    return;
  }

  const viewButton = event.target.closest('[data-view]');
  if (viewButton) {
    navigate(viewButton.dataset.view);
    return;
  }

  const categoryButton = event.target.closest('[data-item-category]');
  if (categoryButton) {
    selectedItemCategory = categoryButton.dataset.itemCategory;
    render();
    return;
  }

  const keyboardItem = event.target.closest('[data-drag-item]');
  if (keyboardItem && event.detail === 0) {
    const item = ITEM_CATALOG.find((candidate) => candidate.id === keyboardItem.dataset.dragItem);
    if (!item) return;
    if (item.activity) playWithItem(item);
    else useCareItem(item);
    return;
  }

  // Interiorismo y decoración de la habitación.
  const interiorTabButton = event.target.closest('[data-interior-tab]');
  if (interiorTabButton) {
    interiorTab = interiorTabButton.dataset.interiorTab;
    render();
    return;
  }
  const buyDecorButton = event.target.closest('[data-buy-decor]');
  if (buyDecorButton) {
    const result = buyDecor(state, buyDecorButton.dataset.buyDecor, buyDecorButton.dataset.decorId);
    if (result.ok) {
      const kind = buyDecorButton.dataset.buyDecor;
      if (kind !== 'furniture') applyDecor(state, kind, result.item.id);
      saveState(state);
      showToast(kind === 'furniture' ? `Has comprado: ${result.item.name}. Colócalo en casa con «Decorar».` : `Nuevo estilo en tu habitación: ${result.item.name}.`, '✓');
    } else if (result.reason === 'money') {
      showToast(`No tienes suficientes ${result.currency === 'globets' ? 'Globets' : 'PyCoins'}.`, '!');
    }
    render();
    return;
  }
  const applyDecorButton = event.target.closest('[data-apply-decor]');
  if (applyDecorButton) {
    if (applyDecor(state, applyDecorButton.dataset.applyDecor, applyDecorButton.dataset.decorId)) saveState(state);
    render();
    return;
  }
  const placeButton = event.target.closest('[data-place-furniture]');
  if (placeButton) {
    // Aparece a un lado de la habitación para que el Glob no lo tape; luego se puede arrastrar.
    const slots = [12, 88, 27, 73];
    const side = slots[state.home.placed.length % slots.length] + (Math.random() - 0.5) * 6;
    const result = placeFurniture(state, placeButton.dataset.placeFurniture, side);
    if (result.ok) saveState(state);
    else if (result.reason === 'full') showToast(`Ya hay ${MAX_PLACED_FURNITURE} muebles en la habitación. Guarda alguno antes.`, '!');
    render();
    return;
  }
  const flipButton = event.target.closest('[data-furniture-flip]');
  if (flipButton) {
    if (flipFurniture(state, Number(flipButton.dataset.furnitureFlip))) saveState(state);
    render();
    return;
  }
  const storeFurnitureButton = event.target.closest('[data-furniture-store]');
  if (storeFurnitureButton) {
    if (storeFurniture(state, Number(storeFurnitureButton.dataset.furnitureStore))) saveState(state);
    render();
    return;
  }

  const competitionButton = event.target.closest('[data-start-competition]');
  if (competitionButton) {
    if (blockedByRest()) return;
    startCompetition(env, competitionButton.dataset.startCompetition, Number(competitionButton.dataset.levelIndex));
    return;
  }

  const botButton = event.target.closest('[data-talk-bot]');
  if (botButton) {
    const bot = CARETAKERS.find((candidate) => candidate.id === botButton.dataset.talkBot);
    if (bot && hasSeenCaretaker(state, bot.id)) openBotConversation(env, bot);
    return;
  }

  const moveButton = event.target.closest('[data-toggle-move]');
  if (moveButton) {
    const glob = getActiveGlob(state);
    const moveId = moveButton.dataset.toggleMove;
    const current = getEquippedMoves(glob);
    if (current.includes(moveId)) {
      if (current.length <= 1) {
        showToast('Necesitas al menos un movimiento equipado.', '!');
        return;
      }
      glob.equippedMoves = current.filter((id) => id !== moveId);
    } else if (current.length >= 4) {
      showToast('Solo puedes equipar cuatro movimientos. Desequipa uno antes.', '!');
      return;
    } else {
      glob.equippedMoves = [...current, moveId];
    }
    saveState(state);
    render();
    return;
  }

  const accessoryButton = event.target.closest('[data-toggle-accessory]');
  if (accessoryButton) {
    const glob = getActiveGlob(state);
    const accessory = getAccessory(accessoryButton.dataset.toggleAccessory);
    if (!accessory) return;
    if (glob.accessories[accessory.slot] === accessory.id) {
      glob.accessories[accessory.slot] = null;
    } else {
      const compatibility = canEquipAccessory(glob, accessory);
      if (!compatibility.ok) {
        showToast(compatibility.reason, '!');
        return;
      }
      glob.accessories[accessory.slot] = accessory.id;
    }
    saveState(state);
    render();
    return;
  }

  const buyButton = event.target.closest('[data-buy-item]');
  if (buyButton) {
    const item = ITEM_CATALOG.find((candidate) => candidate.id === buyButton.dataset.buyItem);
    if (!item) return;
    if (!meetsUnlock(state, item.unlock)) {
      showToast(`Aún no has cumplido: ${describeUnlock(item.unlock)}.`, '◆');
      return;
    }
    const alreadyOwned = (state.inventory[item.id] ?? 0) > 0;
    if (!isConsumableItem(item) && alreadyOwned) return;
    const currencyId = item.currency ?? 'pycoins';
    const currencyLabel = currencyId === 'globets' ? 'Globets' : 'PyCoins';
    if (state.currencies[currencyId] < item.cost) {
      showToast(`Te faltan ${item.cost - state.currencies[currencyId]} ${currencyLabel}.`, '!');
      return;
    }
    state.currencies[currencyId] -= item.cost;
    state.inventory[item.id] = (state.inventory[item.id] ?? 0) + 1;
    saveState(state);
    render();
    showToast(`${item.name} ya está disponible en la mochila de casa.`, '▣');
    return;
  }

  const sellButton = event.target.closest('[data-sell-item]');
  if (sellButton) {
    const item = ITEM_CATALOG.find((candidate) => candidate.id === sellButton.dataset.sellItem);
    if (!item || (state.inventory[item.id] ?? 0) <= 0) return;
    const sellPrice = item.sellValue ?? Math.max(1, Math.floor(item.cost / 2));
    const currencyId = item.currency ?? 'pycoins';
    const currencyLabel = currencyId === 'globets' ? 'Globets' : 'PyCoins';
    state.inventory[item.id] -= 1;
    state.currencies[currencyId] += sellPrice;
    saveState(state);
    render();
    showToast(`Has vendido ${item.name} por ${sellPrice} ${currencyLabel}.`, '◇');
    return;
  }

  const switchButton = event.target.closest('[data-switch-glob]');
  if (switchButton) {
    setActiveGlob(state, switchButton.dataset.switchGlob);
    view = 'home';
    showToast(`Ahora estás cuidando de ${getActiveGlob(state).name}.`, '♡');
    render();
    return;
  }

  const storeButton = event.target.closest('[data-store-glob]');
  if (storeButton) {
    const result = storeInResidence(state, storeButton.dataset.storeGlob);
    if (result.ok) showBombot(`Yo cuidaré de ${result.glob.name} en la residencia. Puedes venir a por él cuando quieras.`);
    else if (result.reason === 'last') showToast('Tiene que quedar al menos un Glob en casa.', '!');
    else if (result.reason === 'residence-full') showToast(`La residencia está llena (${getResidenceLimit(state)} Globs).`, '!');
    render();
    return;
  }

  const takeButton = event.target.closest('[data-take-glob]');
  if (takeButton) {
    const result = takeFromResidence(state, takeButton.dataset.takeGlob);
    if (result.ok) showBombot(`${result.glob.name} vuelve a casa limpio, comido y con ganas de veros.`);
    else if (result.reason === 'home-full') showToast(`En casa solo caben ${getHomeLimit(state)} Globs. Deja antes a uno en la residencia.`, '!');
    render();
    return;
  }

  const openEvolutionAdoption = event.target.closest('[data-open-evolution-adoption]');
  if (openEvolutionAdoption) {
    const speciesId = openEvolutionAdoption.dataset.openEvolutionAdoption;
    const evolutionIndex = Number(openEvolutionAdoption.dataset.evolutionIndex);
    const price = getEvolutionPrice(speciesId, evolutionIndex);
    if (state.currencies.pycoins < price) {
      showToast(`Necesitas ${price - state.currencies.pycoins} PyCoins más.`, '!');
      return;
    }
    if (!getNewGlobDestination(state)) {
      modal = { type: 'replace-pick', pending: { kind: 'evolution', speciesId, evolutionIndex } };
      render();
      return;
    }
    modal = { type: 'evolution-adopt', speciesId, evolutionIndex };
    render();
    setTimeout(() => document.querySelector('#modal-glob-name')?.focus(), 0);
    return;
  }

  const openAdoption = event.target.closest('[data-open-adoption]');
  if (openAdoption) {
    const species = getSpecies(openAdoption.dataset.openAdoption);
    if (!isSpeciesUnlocked(state, species.id)) {
      showBombot(`${species.name} todavía no está disponible. ${describeSpeciesUnlock(species.id)} para desbloquearla.`);
      return;
    }
    if (state.currencies.pycoins < species.adoptionCost) {
      showBombot(`Necesitas ${species.adoptionCost - state.currencies.pycoins} PyCoins más. Juega y cuida a tu Glob para conseguirlos.`);
      return;
    }
    if (!getNewGlobDestination(state)) {
      modal = { type: 'replace-pick', pending: { kind: 'adopt', speciesId: species.id } };
      render();
      return;
    }
    modal = { type: 'adopt', speciesId: species.id };
    render();
    setTimeout(() => document.querySelector('#modal-glob-name')?.focus(), 0);
    return;
  }

  const actionButton = event.target.closest('[data-action]');
  if (!actionButton) return;
  const action = actionButton.dataset.action;

  if (action === 'account-login') { void submitAccount('login'); return; }
  if (action === 'account-create') { void submitAccount('create'); return; }
  if (action === 'account-offline') {
    account.loading = false;
    account.offline = true;
    account.message = '';
    accountPanelOpen = false;
    localStorage.setItem(ACCOUNT_OFFLINE_KEY, 'true');
    applyAccountStartupDecay();
    render();
    return;
  }
  if (action === 'account-open') {
    accountPanelOpen = true;
    render();
    return;
  }
  if (action === 'account-close') {
    accountPanelOpen = false;
    account.message = '';
    render();
    return;
  }
  if (action === 'account-signout') { void disconnectAccount(); return; }
  if (action === 'account-retry-cloud') { void retryCloudConnection(); return; }
  if (action === 'account-conflict-local') { void resolveAccountConflict('local'); return; }
  if (action === 'account-conflict-cloud') { void resolveAccountConflict('cloud'); return; }

  if (action === 'first-adopt') {
    const input = document.querySelector('#glob-name');
    adoptionName = input?.value.trim() ?? '';
    if (!adoptionName) {
      input?.classList.add('has-error');
      input?.focus();
      showToast('Escribe un nombre para tu Glob.', '!');
      return;
    }
    const result = adoptGlob(state, adoptionSelection, adoptionName);
    if (result.ok) {
      view = 'home';
      showBombot(`¡Adopción completada! Te regalo 80 PyCoins para empezar a cuidar de ${result.glob.name}.`);
      render();
    }
  }

  if (action === 'toggle-music') {
    setMusicMuted(!getMusicSettings().muted);
    refreshMusicToggle();
    return;
  }
  if (action === 'go-home') navigate('home');
  if (action === 'start-rhythm' && !blockedByRest()) startRhythm(env);
  if (action === 'start-tricks' && !blockedByRest()) startTrickLesson(env);
  if (action === 'start-walk' && !blockedByRest()) startWalk(env);
  if (action === 'toggle-decor') {
    decorMode = !decorMode;
    render();
  }
  if (action === 'sleep-glob') {
    const glob = getActiveGlob(state);
    applyTimeDecay(state);
    if (glob && (glob.rest ?? 100) >= 95) showToast(`${glob.name} no tiene sueño ahora mismo.`, '☀');
    else if (glob && startSleep(glob)) {
      saveState(state);
      showToast(`${glob.name} se ha echado a dormir. Recupera el sueño aunque cierres el juego.`, '☾');
      render();
    }
  }
  if (action === 'wake-glob') {
    const glob = getActiveGlob(state);
    if (glob && wakeGlob(glob)) {
      saveState(state);
      showToast(`${glob.name} se ha despertado.`, '☀');
      render();
    }
  }
  if (action === 'face-touch') reactToFace();
  if (action === 'pet-quick' && event.detail === 0) rewardPetting();
  if (action === 'evolve-glob') {
    const glob = getActiveGlob(state);
    if (evolveGlob(glob)) {
      saveState(state);
      render();
      showBombot(`${glob.name} ha evolucionado porque tú lo has decidido. Su forma anterior seguirá formando parte de su historia.`);
    }
  }
  if (action === 'keep-current-form') {
    const glob = getActiveGlob(state);
    if (keepCurrentForm(state, glob)) {
      saveState(state);
      render();
      showBombot(`${glob.name} conservará esta forma. Su evolución ya puede adoptarse por separado desde Compras → Criadero.`);
    }
  }
  if (action === 'open-evolution-center') navigate('adoption');
  if (action === 'confirm-reset') {
    modal = { type: 'reset' };
    render();
  }
  if (action === 'close-modal') {
    // Pinchar dentro de la ventana no la cierra; solo el fondo, la X o un botón «Cancelar».
    if (actionButton.classList.contains('modal-backdrop') && event.target.closest('[data-modal-body]')) return;
    modal = null;
    render();
  }
  if (action === 'abandon-start') {
    modal = { type: 'abandon', globId: actionButton.dataset.globId, step: 1, pending: null };
    render();
  }
  if (action === 'replace-pick' && modal?.type === 'replace-pick') {
    modal = { type: 'abandon', globId: actionButton.dataset.globId, step: 1, pending: modal.pending };
    render();
  }
  if (action === 'abandon-next' && modal?.type === 'abandon') {
    modal = { ...modal, step: Math.min(3, modal.step + 1) };
    render();
    setTimeout(() => document.querySelector('#abandon-name')?.focus(), 0);
  }
  if (action === 'abandon-confirm' && modal?.type === 'abandon' && modal.step === 3) {
    const glob = findAnyGlob(modal.globId);
    const typed = document.querySelector('#abandon-name')?.value.trim().toLowerCase() ?? '';
    if (!glob) {
      modal = null;
      render();
      return;
    }
    if (typed !== glob.name.trim().toLowerCase()) {
      const input = document.querySelector('#abandon-name');
      input?.classList.add('has-error');
      input?.focus();
      showToast(`Escribe «${glob.name}» para confirmar.`, '!');
      return;
    }
    if (modal.pending) {
      // Sustitución: todavía no se pierde nada. Se despide al confirmar la adopción del nuevo Glob.
      const { pending } = modal;
      modal = pending.kind === 'adopt'
        ? { type: 'adopt', speciesId: pending.speciesId, replaceId: glob.id }
        : { type: 'evolution-adopt', speciesId: pending.speciesId, evolutionIndex: pending.evolutionIndex, replaceId: glob.id };
      render();
      setTimeout(() => document.querySelector('#modal-glob-name')?.focus(), 0);
      return;
    }
    const result = abandonGlob(state, glob.id);
    modal = null;
    render();
    if (result.ok) showBombot(farewellMessage(result));
    else if (result.reason === 'last') showToast('Tiene que quedar al menos un Glob en casa.', '!');
  }
  if (action === 'confirm-adoption') {
    const nameInput = document.querySelector('#modal-glob-name');
    const name = nameInput?.value.trim() ?? '';
    if (!name) {
      nameInput?.classList.add('has-error');
      nameInput?.focus();
      return;
    }
    const adoptSpeciesId = actionButton.dataset.speciesId;
    const replacement = applyPendingReplacement(getSpecies(adoptSpeciesId).adoptionCost, (glob) => glob.speciesId === adoptSpeciesId);
    if (!replacement.ok) {
      showToast(replacement.reason === 'pycoins' ? 'No tienes suficientes PyCoins.' : 'No se ha podido hacer la sustitución.', '!');
      return;
    }
    const result = adoptGlob(state, actionButton.dataset.speciesId, name);
    if (result.ok) {
      modal = null;
      view = result.destination === 'home' ? 'home' : 'residence';
      showBombot(replacement.result ? `${farewellMessage(replacement.result)} ${announceNewGlob(result)}` : announceNewGlob(result));
      render();
    } else if (result.reason === 'pycoins') {
      showToast('No tienes suficientes PyCoins.', '!');
    } else if (result.reason === 'full') {
      showBombot(FULL_FAMILY_MESSAGE);
    }
  }
  if (action === 'confirm-evolution-adoption') {
    const nameInput = document.querySelector('#modal-glob-name');
    const name = nameInput?.value.trim() ?? '';
    if (!name) {
      nameInput?.classList.add('has-error');
      nameInput?.focus();
      return;
    }
    const evolutionIndex = Number(actionButton.dataset.evolutionIndex);
    const evolutionSpeciesId = actionButton.dataset.speciesId;
    const replacement = applyPendingReplacement(
      getEvolutionPrice(evolutionSpeciesId, evolutionIndex),
      (glob) => glob.speciesId === evolutionSpeciesId && glob.evolution === evolutionIndex,
    );
    if (!replacement.ok) {
      showToast(replacement.reason === 'pycoins' ? 'No tienes suficientes PyCoins.' : 'No se ha podido hacer la sustitución.', '!');
      return;
    }
    const result = purchaseEvolution(state, actionButton.dataset.speciesId, evolutionIndex, name);
    if (result.ok) {
      modal = null;
      view = result.destination === 'home' ? 'home' : 'residence';
      render();
      showBombot(replacement.result ? `${farewellMessage(replacement.result)} ${announceNewGlob(result)}` : announceNewGlob(result));
    } else if (result.reason === 'pycoins') {
      showToast('No tienes suficientes PyCoins.', '!');
    } else if (result.reason === 'full') {
      showBombot(FULL_FAMILY_MESSAGE);
    }
  }
  if (action === 'reset-save') {
    resetSave();
    state = loadState();
    view = 'adoption';
    modal = null;
    adoptionName = '';
    adoptionSelection = 'green';
    render();
  }
});

window.addEventListener('tagc:state-saved', (event) => {
  if (account.user) {
    writeAccountLocalState(account.user.id, event.detail);
    markAccountLocalDirty(account.user.id);
  }
  if (account.user && account.cloudWritable) scheduleCloudSave(account.user.id, event.detail);
});

window.addEventListener('tagc:cloud-status', (event) => {
  account.saveStatus = event.detail?.status ?? account.saveStatus;
  if (account.user && account.saveStatus === 'saved') clearAccountLocalDirty(account.user.id);
  if (event.detail?.message) {
    account.message = event.detail.message;
    account.messageKind = account.saveStatus === 'error' ? 'error' : 'info';
  }
  updateAccountLabels();
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && account.user) void flushCloudSave();
});

setInterval(() => {
  if (!state.hasAdopted || actionLocked || account.loading || (!account.user && !account.offline)) return;
  const elapsed = applyTimeDecay(state);
  if (elapsed > 0) saveState(state);
  // No se interrumpe una actividad en curso.
  if (!document.querySelector('.game-overlay')) handleNeglect();
}, 30_000);

render();
void initializeAccount();
