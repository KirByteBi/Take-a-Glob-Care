import { getSpecies } from './game-data.js';
import { getAccessory } from './world-data.js';

export const escapeHtml = (value) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');

export function getGlobArt(glob) {
  if (glob?.artOverride) return glob.artOverride;
  const species = getSpecies(glob.speciesId);
  return species.forms[Math.min(glob.evolution ?? 0, species.forms.length - 1)] ?? species.art;
}

const imageCache = new Map();
export function loadImage(src) {
  if (!imageCache.has(src)) {
    const image = new Image();
    image.src = src;
    imageCache.set(src, image);
  }
  return imageCache.get(src);
}

// Puntos medidos en cada ilustración (en % del lienzo cuadrado de 1080 px):
// headX/headTop: centro y borde superior de donde se apoya un sombrero.
// eyesX/eyesY: centro de las gafas (algo por encima del centro de los ojos).
const ART_ANCHORS = {
  green: { headX: 50, headTop: 37, eyesX: 41, eyesY: 53 },
  red: { headX: 51, headTop: 37, eyesX: 41, eyesY: 53 },
  // Ducky ya lleva chistera: los adornos pequeños se apoyan encima de ella.
  yellow: { headX: 33, headTop: 10, eyesX: 41, eyesY: 52 },
  black: { headX: 52, headTop: 38, eyesX: 42, eyesY: 54 },
  // Azul: encima de la pastilla de jabón.
  blue: { headX: 42, headTop: 20, eyesX: 37, eyesY: 52 },
  // Blanco: sobre el cuerpo, a la izquierda del palo de los globos.
  white: { headX: 37, headTop: 51, eyesX: 40, eyesY: 60 },
  gray: { headX: 42, headTop: 38, eyesX: 43, eyesY: 54 },
  // Rosa: sobre la diadema de los cascos.
  pink: { headX: 40, headTop: 35, eyesX: 40, eyesY: 53 },
};

// El SVG de los sombreros deja ~18 % libre abajo; se compensa para que apoyen sobre la cabeza.
const HAT_HEIGHT = 26;
const HAT_SINK = 6;

function getAnchors(species) {
  const left = parseFloat(species.faceZone.left);
  const top = parseFloat(species.faceZone.top);
  const width = parseFloat(species.faceZone.width);
  const height = parseFloat(species.faceZone.height);
  const art = ART_ANCHORS[species.id] ?? { headX: 50, headTop: top - 12, eyesX: left + width * 0.32, eyesY: top + height * 0.16 };
  return {
    hat: { left: art.headX, bottom: 100 - (art.headTop + HAT_SINK), width: 38, height: HAT_HEIGHT },
    glasses: { centerX: art.eyesX, centerY: art.eyesY, width: 36, height: 25 },
    necklace: { centerX: 50, centerY: Math.min(90, top + height + 4), width: 52, height: 20 },
    body: { left: 9, top: 60, width: 82, height: 36 },
    hand: { left: 0, top: 38, width: 24, height: 34 },
  };
}

function accessoryStyle(accessory, anchors) {
  if (accessory.slot === 'hat') {
    const a = anchors.hat;
    return `left:${a.left - a.width / 2}%;bottom:${a.bottom}%;width:${a.width}%;height:${a.height}%`;
  }
  if (accessory.slot === 'face') {
    const a = accessory.kind === 'necklace' ? anchors.necklace : anchors.glasses;
    return `left:${a.centerX - a.width / 2}%;top:${a.centerY - a.height / 2}%;width:${a.width}%;height:${a.height}%`;
  }
  const a = anchors[accessory.slot];
  return `left:${a.left}%;top:${a.top}%;width:${a.width}%;height:${a.height}%`;
}

// Devuelve el HTML de los accesorios en dos capas: detrás y delante del Glob.
export function renderAccessoryLayers(glob) {
  const species = getSpecies(glob.speciesId);
  const anchors = getAnchors(species);
  const equipped = Object.values(glob.accessories ?? {}).map(getAccessory).filter(Boolean);
  const build = (layer) => {
    const items = equipped.filter((accessory) => (accessory.layer ?? 'front') === layer);
    if (!items.length) return '';
    return `<div class="accessory-frame accessory-frame--${layer}" aria-hidden="true"><div class="accessory-box">${items
      .map((accessory) => `<img class="accessory accessory--${accessory.slot}" src="${accessory.art}" alt="" draggable="false" style="${accessoryStyle(accessory, anchors)}" />`)
      .join('')}</div></div>`;
  };
  return { back: build('back'), front: build('front') };
}

export function renderGlobFigure(glob, className = '') {
  const species = getSpecies(glob.speciesId);
  const layers = renderAccessoryLayers(glob);
  return `<div class="glob-figure ${className}">${layers.back}<img class="glob-figure-art" src="${getGlobArt(glob)}" alt="${escapeHtml(species.name)}" draggable="false" />${layers.front}</div>`;
}

// Panel a pantalla completa para minijuegos, paseos y competiciones.
// fullscreen: ocupa toda la pantalla (paseos, competiciones y Cuerda Rítmica).
export function openOverlay({ title, eyebrow = '', onRequestClose = null, onClosed = null, fullscreen = false }) {
  const root = document.createElement('div');
  root.className = 'game-overlay';
  root.innerHTML = `
    <section class="game-panel" role="dialog" aria-modal="true" aria-label="${escapeHtml(title)}">
      <header class="game-header">
        <div><span class="eyebrow">${escapeHtml(eyebrow)}</span><h2>${escapeHtml(title)}</h2></div>
        <button class="game-close" type="button" aria-label="Cerrar">×</button>
      </header>
      <div class="game-body"></div>
    </section>
  `;
  document.body.append(root);
  document.body.classList.add('has-game-overlay');
  // Recursos de la pantalla actual (bucles, audio, eventos). Se liberan al cambiar de pantalla o cerrar.
  const screenDisposers = [];
  let closed = false;

  const runDisposers = () => {
    screenDisposers.splice(0).forEach((dispose) => {
      try { dispose(); } catch (error) { console.warn(error); }
    });
  };

  // Bloqueado: durante un paseo o una prueba no se puede salir hasta terminar.
  let locked = false;
  let lockMessage = '';
  const closeButton = root.querySelector('.game-close');

  const warnLocked = () => {
    let note = root.querySelector('.game-locked-note');
    if (!note) {
      note = document.createElement('p');
      note.className = 'game-locked-note';
      root.querySelector('.game-header').append(note);
    }
    note.textContent = lockMessage;
    note.classList.remove('is-visible');
    requestAnimationFrame(() => note.classList.add('is-visible'));
  };

  const requestClose = () => {
    if (locked) {
      warnLocked();
      return;
    }
    if (onRequestClose) onRequestClose(ui);
    else close();
  };

  const onKey = (event) => {
    if (event.key !== 'Escape') return;
    requestClose();
  };

  // Pantalla completa del navegador (si lo permite). Si se sale con F11 o Esc, el panel sigue ocupando la ventana.
  const enterFullscreen = () => {
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
      }
    } catch (error) {
      // El navegador no admite pantalla completa: el panel ya ocupa toda la ventana.
    }
  };
  const exitFullscreen = () => {
    try {
      if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
    } catch (error) {
      // Nada que hacer.
    }
  };

  const close = () => {
    if (closed) return;
    closed = true;
    runDisposers();
    window.removeEventListener('keydown', onKey);
    root.remove();
    if (!document.querySelector('.game-overlay')) {
      document.body.classList.remove('has-game-overlay');
      exitFullscreen();
    }
    if (onClosed) onClosed();
  };

  const ui = {
    root,
    body: root.querySelector('.game-body'),
    close,
    get closed() { return closed; },
    onDispose(dispose) { screenDisposers.push(dispose); },
    setTitle(text, eyebrowText) {
      root.querySelector('.game-header h2').textContent = text;
      if (eyebrowText != null) root.querySelector('.game-header .eyebrow').textContent = eyebrowText;
    },
    resetScreen() {
      runDisposers();
      ui.body.innerHTML = '';
    },
    // Impide (o vuelve a permitir) salir del panel.
    setLocked(value, message = 'No puedes salir hasta que termine.') {
      locked = Boolean(value);
      lockMessage = message;
      closeButton.disabled = locked;
      closeButton.title = locked ? message : 'Cerrar';
      root.classList.toggle('is-locked', locked);
      if (!locked) root.querySelector('.game-locked-note')?.remove();
    },
    get locked() { return locked; },
  };

  closeButton.addEventListener('click', requestClose);
  window.addEventListener('keydown', onKey);
  if (fullscreen) {
    root.classList.add('is-fullscreen');
    enterFullscreen();
  }
  return ui;
}

// Prepara un canvas nítido que se adapta a la pantalla: al ancho del contenedor y al alto que
// queda libre en la ventana, para que en portátiles pequeños se vea entero (por ejemplo, tu casa en el mapa).
export function setupCanvas(canvas, aspect = 0.5, minHeight = 260, maxHeight = 400) {
  const context = canvas.getContext('2d');
  const size = { width: 0, height: 0 };
  const resize = () => {
    const width = canvas.parentElement.clientWidth || 640;
    const panel = canvas.closest('.game-body');
    const top = canvas.getBoundingClientRect().top - (panel?.getBoundingClientRect().top ?? 0);
    const viewport = window.visualViewport?.height ?? window.innerHeight;
    // Espacio para la cabecera, los botones de debajo y un margen.
    const available = Math.max(180, viewport - 170 - Math.max(0, top));
    const ceiling = Math.min(maxHeight, available);
    const height = Math.max(Math.min(minHeight, ceiling), Math.min(ceiling, width * aspect));
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    size.width = width;
    size.height = height;
  };
  resize();
  // Al entrar en pantalla completa cambia el espacio disponible: se recalcula.
  const delayed = () => setTimeout(resize, 120);
  window.addEventListener('resize', resize);
  document.addEventListener('fullscreenchange', delayed);
  return {
    context,
    size,
    dispose: () => {
      window.removeEventListener('resize', resize);
      document.removeEventListener('fullscreenchange', delayed);
    },
  };
}

export function startLoop(update) {
  let frame = 0;
  let last = performance.now();
  let running = true;
  const tick = (now) => {
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt, now);
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
  return () => {
    running = false;
    cancelAnimationFrame(frame);
  };
}

export function drawGlobSprite(context, glob, x, groundY, size, { flip = false, squash = 1, rotate = 0 } = {}) {
  const image = loadImage(getGlobArt(glob));
  if (!image.complete || !image.naturalWidth) {
    context.fillStyle = getSpecies(glob.speciesId).color;
    context.beginPath();
    context.ellipse(x, groundY - size * 0.25, size * 0.42, size * 0.25, 0, 0, Math.PI * 2);
    context.fill();
    return;
  }
  context.save();
  context.translate(x, groundY);
  if (rotate) {
    // Gira sobre el centro del dibujo, no sobre los pies.
    context.translate(0, -size * 0.3);
    context.rotate(rotate);
    context.translate(0, size * 0.3);
  }
  if (flip) context.scale(-1, 1);
  context.scale(1 / squash, squash);
  // La ilustración ocupa aproximadamente el 60 % inferior del lienzo cuadrado.
  context.drawImage(image, -size / 2, -size * 0.96, size, size);
  context.restore();
}

export const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, value));
export const rand = (min, max) => min + Math.random() * (max - min);

// Muestra una pantalla con botones y devuelve el id del botón pulsado.
export function showScreen(ui, html, actions = []) {
  ui.resetScreen();
  ui.body.innerHTML = `${html}<div class="game-actions">${actions
    .map((action) => `<button type="button" class="${action.primary === false ? 'secondary-button' : 'primary-button'}" data-game-action="${action.id}">${escapeHtml(action.label)}</button>`)
    .join('')}</div>`;
  return new Promise((resolve) => {
    ui.body.querySelectorAll('[data-game-action]').forEach((button) => {
      button.addEventListener('click', () => resolve(button.dataset.gameAction), { once: true });
    });
  });
}

export function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
