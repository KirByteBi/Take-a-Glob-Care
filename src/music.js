// Música de fondo. Una sola pista suena en bucle y cambia con un fundido según dónde esté el jugador.
// Los navegadores no dejan sonar una web por su cuenta: la música empieza con el primer toque o tecla.
import { SOUNDTRACK_FILES } from './soundtrack-files.js';

const SETTINGS_KEY = 'take-a-glob-care:music';
const FADE_MS = 450;

function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? 'null');
    return { muted: Boolean(saved?.muted), volume: Number.isFinite(saved?.volume) ? Math.max(0, Math.min(1, saved.volume)) : 0.5 };
  } catch (error) {
    return { muted: false, volume: 0.5 };
  }
}

const settings = loadSettings();
const audio = typeof Audio === 'undefined' ? null : new Audio();
if (audio) {
  audio.loop = true;
  audio.preload = 'auto';
}

let current = { id: null, sad: false };
let unlocked = false;
let suspended = false;
let fadeTimer = null;

function saveSettings() {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch (error) {
    // Sin almacenamiento disponible: los ajustes solo duran esta sesión.
  }
}

// Volumen final: «triste» (casa descuidada) suena más bajo.
function targetVolume() {
  if (settings.muted) return 0;
  return settings.volume * (current.sad ? 0.6 : 1);
}

function fadeTo(volume, then) {
  if (!audio) return;
  clearInterval(fadeTimer);
  const steps = 15;
  const start = audio.volume;
  let step = 0;
  fadeTimer = setInterval(() => {
    step += 1;
    audio.volume = Math.max(0, Math.min(1, start + ((volume - start) * step) / steps));
    if (step >= steps) {
      clearInterval(fadeTimer);
      if (then) then();
    }
  }, FADE_MS / steps);
}

function startCurrent() {
  if (!audio || !unlocked || suspended || !current.id || settings.muted) return;
  const source = SOUNDTRACK_FILES[current.id];
  if (!source) return;
  if (!audio.src.endsWith(source)) {
    audio.src = source;
    audio.currentTime = 0;
  }
  // La versión triste va algo más lenta, sin cambiar el tono.
  audio.playbackRate = current.sad ? 0.9 : 1;
  audio.volume = 0;
  audio.play().then(() => fadeTo(targetVolume())).catch(() => {});
}

// Pide que suene una pista. Si ya suena, no se reinicia.
export function playMusic(id, { sad = false } = {}) {
  if (current.id === id && current.sad === sad) return;
  const sameTrack = current.id === id;
  current = { id, sad };
  if (!audio || !unlocked || suspended) return;
  if (sameTrack && !audio.paused) {
    audio.playbackRate = sad ? 0.9 : 1;
    fadeTo(targetVolume());
    return;
  }
  if (audio.paused) {
    startCurrent();
    return;
  }
  fadeTo(0, () => {
    audio.pause();
    startCurrent();
  });
}

// La Cuerda Rítmica tiene su propia música: la de fondo se calla mientras tanto.
export function pauseMusic() {
  suspended = true;
  clearInterval(fadeTimer);
  audio?.pause();
}

export function resumeMusic() {
  if (!suspended) return;
  suspended = false;
  startCurrent();
}

export function getMusicSettings() {
  return { ...settings };
}

export function setMusicMuted(muted) {
  settings.muted = muted;
  saveSettings();
  if (!audio) return;
  if (muted) fadeTo(0, () => audio.pause());
  else startCurrent();
}

export function setMusicVolume(volume) {
  settings.volume = Math.max(0, Math.min(1, volume));
  saveSettings();
  if (audio && !audio.paused) {
    clearInterval(fadeTimer);
    audio.volume = targetVolume();
  }
}

function unlock() {
  if (unlocked) return;
  unlocked = true;
  window.removeEventListener('pointerdown', unlock);
  window.removeEventListener('keydown', unlock);
  startCurrent();
}

if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);
}
