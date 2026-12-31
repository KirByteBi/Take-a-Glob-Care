import { ASSETS } from './game-data.js';
import { TRICKS, getTrickLevel, getTrickMastery, practiceTrick, recognizeGesture, DAILY_TRICK_PRACTICE } from './tricks.js';
import { clamp, drawGlobSprite, escapeHtml, openOverlay, setupCanvas, startLoop } from './ui-kit.js';

const GESTURE_NAMES = { circle: 'un círculo', down: 'un deslizamiento hacia abajo', zigzag: 'un zigzag' };
const ANIMATION_SECONDS = 0.7;

// Panel para enseñar trucos: eliges uno y dibujas su gesto sobre la zona del Glob.
export function startTrickLesson(env) {
  const glob = env.getGlob();
  if (!glob) return;
  const ui = openOverlay({ title: 'Trucos', eyebrow: glob.name, onClosed: env.onClosed });
  let selected = TRICKS.find((trick) => getTrickLevel(glob, trick.id) < getTrickMastery(glob)) ?? TRICKS[0];

  const renderCards = () => TRICKS.map((trick) => {
    const mastery = getTrickMastery(glob);
    const level = Math.min(getTrickLevel(glob, trick.id), mastery);
    const percent = Math.round((level / mastery) * 100);
    return `<button type="button" class="trick-card ${trick.id === selected.id ? 'is-selected' : ''} ${level >= mastery ? 'is-mastered' : ''}" data-trick="${trick.id}">
      <span class="trick-icon">${trick.icon}</span>
      <strong>${escapeHtml(trick.name)}</strong>
      <small>${escapeHtml(trick.gestureText)}</small>
      <span class="trick-bar"><span style="width:${percent}%"></span></span>
      <small>${level >= mastery ? 'Dominado' : `${level} / ${mastery} repeticiones`}</small>
    </button>`;
  }).join('');

  ui.body.innerHTML = `
    <div class="bombot-says"><img src="${ASSETS.bombot}" alt="" /><div><strong>Bombot</strong><p>Elige un truco y dibuja su gesto encima de ${escapeHtml(glob.name)} con el ratón o el dedo. Hacen falta ${getTrickMastery(glob)} repeticiones para dominarlo, y como mucho ${DAILY_TRICK_PRACTICE} al día por truco.</p></div></div>
    <div class="trick-list" data-trick-list>${renderCards()}</div>
    <div class="game-canvas-wrap trick-pad"><canvas aria-label="Zona para dibujar el gesto"></canvas></div>
    <p class="game-tip" data-trick-message>${escapeHtml(selected.name)}: ${escapeHtml(selected.gestureText.toLowerCase())}. ${escapeHtml(selected.noteText)}</p>`;

  const list = ui.body.querySelector('[data-trick-list]');
  const message = ui.body.querySelector('[data-trick-message]');
  const canvas = ui.body.querySelector('canvas');
  const { context: c, size, dispose } = setupCanvas(canvas, 0.55, 230, 320);
  ui.onDispose(dispose);

  const say = (text) => { message.textContent = text; };
  list.addEventListener('click', (event) => {
    const card = event.target.closest('[data-trick]');
    if (!card) return;
    selected = TRICKS.find((trick) => trick.id === card.dataset.trick) ?? selected;
    list.innerHTML = renderCards();
    say(`${selected.name}: ${selected.gestureText.toLowerCase()}. ${selected.noteText}`);
  });

  let points = [];
  let drawing = false;
  let animation = null; // { trick, start }
  let clock = 0;

  const toLocal = (event) => {
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  };

  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    drawing = true;
    points = [toLocal(event)];
    canvas.setPointerCapture?.(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!drawing) return;
    points.push(toLocal(event));
  });
  const finish = (event, cancelled = false) => {
    if (!drawing) return;
    drawing = false;
    if (canvas.hasPointerCapture?.(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
    const stroke = points;
    setTimeout(() => { if (points === stroke) points = []; }, 350);
    if (cancelled) return;
    const gesture = recognizeGesture(stroke);
    if (!gesture) {
      say(`No he reconocido el gesto. Para «${selected.name}»: ${selected.gestureText.toLowerCase()}, más grande y de un solo trazo.`);
      return;
    }
    if (gesture !== selected.gesture) {
      say(`Eso parecía ${GESTURE_NAMES[gesture]}. Para «${selected.name}» hay que ${selected.gestureText.toLowerCase()}.`);
      return;
    }
    const result = practiceTrick(glob, selected.id);
    animation = { trick: selected.id, start: clock };
    if (result.capped) {
      say(`${glob.name} ya ha practicado «${selected.name}» ${DAILY_TRICK_PRACTICE} veces hoy. Mañana podrá seguir aprendiendo.`);
    } else if (result.justMastered) {
      say(`¡${glob.name} domina «${selected.name}»! Ya puede sacar «Perfecto» en esas notas especiales.`);
      env.toast?.(`${glob.name} domina el truco ${selected.name}.`, selected.icon);
    } else if (result.mastered) {
      say(`${glob.name} ya domina «${selected.name}». Lo hace de maravilla.`);
    } else {
      say(`¡Bien! «${selected.name}» ${result.level} / ${result.mastery}.`);
    }
    env.save();
    list.innerHTML = renderCards();
  };
  canvas.addEventListener('pointerup', (event) => finish(event));
  canvas.addEventListener('pointercancel', (event) => finish(event, true));

  const stop = startLoop((dt) => {
    clock += dt;
    const { width, height } = size;
    c.fillStyle = '#eef6f0';
    c.fillRect(0, 0, width, height);
    const groundY = height - 34;
    c.fillStyle = '#cfe6d4';
    c.fillRect(0, groundY, width, height - groundY);

    let x = width / 2;
    let squash = 1;
    let rotate = 0;
    let lift = 0;
    if (animation) {
      const progress = clamp((clock - animation.start) / ANIMATION_SECONDS, 0, 1);
      if (animation.trick === 'spin') {
        rotate = progress * Math.PI * 2;
        lift = Math.sin(progress * Math.PI) * 30;
      }
      if (animation.trick === 'crouch') squash = 1 - Math.sin(progress * Math.PI) * 0.35;
      if (animation.trick === 'dodge') x += Math.sin(progress * Math.PI * 4) * 46;
      if (progress >= 1) animation = null;
    }
    drawGlobSprite(c, glob, x, groundY + 4 - lift, Math.min(190, height * 0.85), { squash, rotate });

    // Rastro del gesto que se está dibujando.
    if (points.length > 1) {
      c.strokeStyle = 'rgba(91,62,140,.75)';
      c.lineWidth = 5;
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.beginPath();
      c.moveTo(points[0].x, points[0].y);
      points.slice(1).forEach((point) => c.lineTo(point.x, point.y));
      c.stroke();
    }
  });
  ui.onDispose(stop);
}
