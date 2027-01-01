import { ASSETS, getSpecies } from './game-data.js';
import { canPerform } from './game-state.js';
import {
  BOMBOT,
  BOTS,
  COMPETITION_LEVELS,
  getBotGlob,
  getCompetition,
  getEquippedMoves,
  getMove,
  getPerformance,
  getFatigue,
  getTraining,
  getTrainingFor,
  getUnlockedMoves,
  RECOMMENDED_TRAINING,
} from './world-data.js';
import {
  clamp,
  drawGlobSprite,
  escapeHtml,
  getGlobArt,
  openOverlay,
  rand,
  renderGlobFigure,
  setupCanvas,
  showScreen,
  startLoop,
  wait,
} from './ui-kit.js';
import { playMusic } from './music.js';
import { startCompetitionCommentary } from './competition-commentary.js';

const WORLD = 80;

const CHAMPIONSHIP_INDEX = COMPETITION_LEVELS.length - 1;

// En el Campeonato, Bombot compite con uno de sus tres Globs propios y comenta desde la pista.
function pickRivals(count, levelIndex, state) {
  const shuffled = [...BOTS].sort(() => Math.random() - 0.5).slice(0, count);
  const rivals = shuffled.map((bot) => {
    const glob = getBotGlob(bot, state);
    const strength = clamp(0.3 + levelIndex * 0.13 + glob.evolution * 0.02 + rand(-0.05, 0.07), 0.2, 0.97);
    return { bot, glob, strength };
  });
  if (levelIndex === CHAMPIONSHIP_INDEX) {
    rivals[0] = { bot: BOMBOT, glob: getBotGlob(BOMBOT, state), strength: 0.97 };
  }
  return rivals;
}

function bombotSays(text) {
  return `<div class="bombot-says"><img src="${ASSETS.bombot}" alt="" /><div><strong>Bombot</strong><p>${text}</p></div></div>`;
}

// Qué competición entrena cada juguete, para que Bombot lo recomiende.
const TOY_HINT = {
  frisbee: 'el frisbee (recogida) y la cuerda (concentración)',
  ball: 'la pelota (velocidad) y el frisbee (recogida)',
  race: 'la pelota (velocidad)',
  obstacle: 'la cuerda (concentración) y la pelota (velocidad)',
  aquatic: 'la pelota (velocidad) y la natación en las piscinas',
  battle: 'la cuerda (concentración) y la pelota (velocidad)',
};
const PERFORMANCE_KEY = { frisbee: 'frisbee', ball: 'ball', race: 'race', obstacle: 'obstacle', aquatic: 'swim', battle: 'battle' };

function renderTrainingCheck(glob, competition, levelIndex) {
  const current = getTrainingFor(glob, PERFORMANCE_KEY[competition.id] ?? 'race');
  const needed = RECOMMENDED_TRAINING[levelIndex] ?? 50;
  const ratio = Math.min(1, current / needed);
  const status = current >= needed
    ? `<span class="training-ok">Preparado</span>`
    : `<span class="training-low">Le falta entrenamiento</span>`;
  const advice = current >= needed
    ? ''
    : `<p class="game-tip">${escapeHtml(glob.name)} tiene ${current} de entrenamiento y aquí se recomiendan ${needed}. Entrénalo en casa con ${TOY_HINT[competition.id] ?? 'sus juguetes'}; sin entrenar irá más lento y le costará atrapar o hacer caso.</p>`;
  return `<div class="training-check"><div><strong>Entrenamiento</strong>${status}</div><em class="mini-meter"><i style="width:${ratio * 100}%;background:${current >= needed ? 'var(--green)' : '#ff6575'}"></i></em><small>${current} / ${needed} recomendado</small></div>${advice}`;
}

/* ------------------------------------------------------------------ */
/* Comentarios en directo                                              */
/* ------------------------------------------------------------------ */

// La retransmisión reactiva vive en competition-commentary.js. Los minijuegos emiten sucesos
// estructurados (atrapada, distracción, remontada, trampa, crítico...) y el narrador decide
// qué merece comentario, con pausas y memoria antirrepetición.

function rivalList(rivals) {
  return `<div class="rival-list">${rivals.map((rival) => `
    <div class="rival-chip"><img src="${getGlobArt(rival.glob)}" alt="" /><span><strong>${escapeHtml(rival.glob.name)}</strong><small>${escapeHtml(rival.bot.name)}</small></span></div>`).join('')}</div>`;
}

function bombotVerdict(glob, won, extra = '') {
  const notes = [];
  // Bombot nunca critica: si algo no fue bien, consuela y anima.
  if (glob.needs.friendship < 30) notes.push('Os estáis conociendo todavía; cada día haréis mejor equipo.');
  const care = (glob.needs.food + glob.needs.water + glob.needs.clean + glob.needs.fun) / 4;
  if (care < 50) notes.push('Se le veía algo cansado. Unos mimos en casa y la próxima irá todavía mejor.');
  else if (care >= 80) notes.push('Se nota que está muy bien cuidado.');
  const opening = won
    ? `¡Qué actuación de ${escapeHtml(glob.name)}! Habéis sido los mejores de esta prueba.`
    : `${escapeHtml(glob.name)} lo ha dado todo y eso es lo que cuenta. ¡La próxima es vuestra!`;
  return `${opening} ${extra} ${notes.join(' ')}`.trim();
}

/* ------------------------------------------------------------------ */
/* Lanzamiento de frisbee y de pelota                                  */
/* ------------------------------------------------------------------ */

function playThrowGame(ui, { glob, rivals, kind, levelIndex, onEvent = () => {} }) {
  return new Promise((resolve) => {
    ui.resetScreen();
    ui.body.innerHTML = `
      <div class="game-hud"><span data-hud="round"></span><span data-hud="score"></span></div>
      <div class="game-canvas-wrap"><canvas aria-label="Campo de lanzamiento"></canvas></div>
      <p class="game-tip" data-hud="tip"></p>`;
    const canvas = ui.body.querySelector('canvas');
    const roundLabel = ui.body.querySelector('[data-hud="round"]');
    const scoreLabel = ui.body.querySelector('[data-hud="score"]');
    const tip = ui.body.querySelector('[data-hud="tip"]');
    const { context: c, size, dispose } = setupCanvas(canvas, 0.5, 280, 420);
    ui.onDispose(dispose);

    const isFrisbee = kind === 'frisbee';
    // Velocidad: la pelota. Recogida: el frisbee. Concentración: la cuerda.
    const training = getTraining(glob);
    const perf = getPerformance(glob, kind);
    const maxSpeed = 3.5 + training.speed * 8.5 + perf * 3;
    const reaction = 0.15 + (1 - training.focus) * 0.6;
    const catchRadius = 0.8 + training.catch * 1.4;
    const catchChance = 0.35 + training.catch * 0.65;
    // Sin concentración se distrae a menudo o no quiere devolver lo que atrapa.
    const distractChance = Math.max(0.04, 0.45 - training.focus * 0.5);
    const refuseChance = Math.max(0.02, 0.25 - training.focus * 0.3);
    let catches = 0;
    const gravity = isFrisbee ? 4.2 : 9.8;
    const launchSpeed = isFrisbee ? 15 : 24;
    const startX = 4;
    const rounds = 3;
    let round = 0;
    let total = 0;
    const results = [];
    let phase = 'aim';
    let phaseTimer = 0;
    let flightTime = 0;
    let gx = startX;
    let proj = null;
    let aim = null;
    let message = '';
    let jumpTimer = 0;

    const pxPerM = () => (size.width - 60) / WORLD;
    const groundY = () => size.height - 52;
    const scaleY = () => (groundY() - 40) / 22;
    const toScreen = (x, y) => ({ x: 30 + x * pxPerM(), y: groundY() - y * scaleY() });
    const originScreen = () => toScreen(startX + 1, 1.3);

    const updateHud = () => {
      roundLabel.textContent = `Lanzamiento ${Math.min(round + 1, rounds)} de ${rounds}`;
      scoreLabel.textContent = `Puntos: ${Math.round(total)}`;
      tip.textContent = isFrisbee
        ? 'Arrastra hacia atrás desde el disco y suelta para lanzar. Cuanto más lejos lo atrape, más puntos.'
        : 'Arrastra hacia atrás y suelta. La pelota solo puede botar dos veces: al tercer toque, es un fallo.';
    };
    updateHud();

    const preview = (pull) => {
      const length = Math.hypot(pull.x, pull.y);
      const power = clamp(length / 150);
      const angle = clamp(Math.atan2(-pull.y, Math.max(1, pull.x)), 0.17, 1.3);
      const speed = launchSpeed * (0.35 + 0.65 * power);
      return { vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, power };
    };

    const launch = (pull) => {
      const { vx, vy } = preview(pull);
      proj = { x: startX + 1, y: 1.3, vx, vy, bounces: 0, landed: false, landedFor: 0, done: false, distracted: Math.random() < distractChance, attempted: false };
      gx = startX;
      flightTime = 0;
      phase = 'flight';
      message = '';
      onEvent({ type: 'throw.launch', round: round + 1 });
    };

    const endThrow = (caught, reason) => {
      let points = 0;
      let eventType = caught ? 'throw.catch' : 'throw.miss';
      if (!caught && proj.distracted) {
        reason = `¡${glob.name} se ha distraído y no ha ido a por él!`;
        eventType = 'throw.distracted';
      }
      if (caught && Math.random() < refuseChance) {
        caught = false;
        eventType = 'throw.refuse';
        reason = `Lo ha atrapado… pero no quiere devolverlo. ¡Sin puntos!`;
      }
      if (caught) {
        catches += 1;
        points = Math.round(Math.min(100, proj.x * 1.7));
        message = `¡Atrapado a ${proj.x.toFixed(1)} m! +${points}`;
        jumpTimer = 0.5;
      } else {
        message = reason;
      }
      results.push(points);
      total += points;
      phase = 'result';
      phaseTimer = 1.7;
      proj.done = true;
      onEvent({ type: eventType, success: caught, points, distance: proj.x, round: round + 1 });
      updateHud();
    };

    const stepProjectile = (dt) => {
      const sub = 4;
      for (let i = 0; i < sub && !proj.done; i += 1) {
        const h = dt / sub;
        if (proj.landed) {
          proj.landedFor += h;
          proj.x += proj.vx * h;
          proj.vx *= 1 - 3 * h;
        } else {
          proj.vy -= gravity * h;
          if (isFrisbee) proj.vx *= 1 - 0.03 * h;
          proj.x += proj.vx * h;
          proj.y += proj.vy * h;
          if (proj.x >= WORLD - 1) {
            proj.x = WORLD - 1;
            proj.vx = 0;
          }
          if (proj.y <= 0) {
            proj.y = 0;
            proj.bounces += 1;
            if (isFrisbee) {
              proj.landed = true;
              proj.vx *= 0.3;
            } else if (proj.bounces >= 3) {
              endThrow(false, 'Tercer toque: ¡fallo!');
              return;
            } else {
              proj.vy = -proj.vy * 0.62;
              proj.vx *= 0.82;
            }
          }
        }
        // Movimiento del Glob. Si se ha distraído, apenas se mueve.
        if (flightTime >= reaction) {
          const target = proj.landed ? proj.x : proj.x + proj.vx * 0.25;
          const delta = target - gx;
          const speed = proj.distracted ? maxSpeed * 0.15 : maxSpeed;
          gx += Math.sign(delta) * Math.min(Math.abs(delta), speed * h);
        }
        // Solo cuenta como atrapado cuando el objeto ya ha volado unos metros.
        const reach = !proj.attempted && flightTime > 0.35 && proj.x - startX > 4
          && proj.y <= (isFrisbee ? 3.6 : 3) && Math.abs(gx - proj.x) <= catchRadius;
        if (reach) {
          // Con poca recogida, el objeto se le escapa aunque llegue a tiempo.
          proj.attempted = true;
          if (Math.random() < catchChance) {
            endThrow(true);
          } else {
            endThrow(false, '¡Se le ha escapado de las manos!');
          }
          return;
        }
        if (isFrisbee && proj.landed && proj.landedFor > 0.9) {
          endThrow(false, 'No llegó a tiempo: ¡fallo!');
          return;
        }
      }
    };

    const finish = () => {
      const average = total / rounds;
      const rivalScores = rivals.map((rival) => {
        const jitter = () => rand(-7, 7);
        const base = 16 + levelIndex * 11 + rival.strength * 16;
        return { ...rival, score: Math.round(clamp(base + jitter(), 8, 99)) };
      });
      resolve({ score: Math.round(average), results, rivalScores, catches });
    };

    const pointerPos = (event) => {
      const rect = canvas.getBoundingClientRect();
      return { x: event.clientX - rect.left, y: event.clientY - rect.top };
    };
    canvas.style.touchAction = 'none';
    canvas.addEventListener('pointerdown', (event) => {
      if (phase !== 'aim') return;
      canvas.setPointerCapture?.(event.pointerId);
      // Tirachinas: se arrastra desde donde se pulsa en dirección contraria al lanzamiento.
      const position = pointerPos(event);
      aim = { start: position, current: position };
    });
    canvas.addEventListener('pointermove', (event) => {
      if (aim) aim.current = pointerPos(event);
    });
    const release = () => {
      if (!aim) return;
      const pull = { x: aim.start.x - aim.current.x, y: aim.start.y - aim.current.y };
      const length = Math.hypot(pull.x, pull.y);
      aim = null;
      if (length >= 25) launch(pull);
    };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', () => { aim = null; });

    const draw = () => {
      const { width, height } = size;
      const gradient = c.createLinearGradient(0, 0, 0, height);
      gradient.addColorStop(0, '#b6e3f4');
      gradient.addColorStop(1, '#e8f6e0');
      c.fillStyle = gradient;
      c.fillRect(0, 0, width, height);
      c.fillStyle = '#7fd08d';
      c.fillRect(0, groundY(), width, height - groundY());
      c.fillStyle = '#1f2128';
      c.fillRect(0, groundY(), width, 3);
      c.font = '700 11px DM Sans, sans-serif';
      c.textAlign = 'center';
      for (let meters = 10; meters <= WORLD; meters += 10) {
        const p = toScreen(meters, 0);
        c.fillStyle = 'rgba(31,33,40,.35)';
        c.fillRect(p.x, groundY(), 2, 12);
        c.fillText(`${meters} m`, p.x, groundY() + 26);
      }
      // Los Globs miran a la izquierda: se giran cuando el objeto está a su derecha (a su espalda).
      drawGlobSprite(c, glob, toScreen(gx, 0).x, groundY() + 4, 86, { squash: jumpTimer > 0 ? 1.08 : 1, flip: Boolean(proj && proj.x > gx + 0.3) });
      if (aim) {
        const pull = { x: aim.start.x - aim.current.x, y: aim.start.y - aim.current.y };
        const { vx, vy, power } = preview(pull);
        c.fillStyle = 'rgba(31,33,40,.5)';
        for (let t = 0.1; t < 2.4; t += 0.14) {
          const x = startX + 1 + vx * t;
          const y = 1.3 + vy * t - 0.5 * gravity * t * t;
          if (y < 0) break;
          const p = toScreen(x, y);
          c.beginPath();
          c.arc(p.x, p.y, 3, 0, Math.PI * 2);
          c.fill();
        }
        c.strokeStyle = '#ff6575';
        c.lineWidth = 4;
        c.beginPath();
        c.moveTo(aim.start.x, aim.start.y);
        c.lineTo(aim.current.x, aim.current.y);
        c.stroke();
        c.fillStyle = '#1f2128';
        c.fillText(`Fuerza ${Math.round(power * 100)}%`, aim.start.x, aim.start.y - 22);
      }
      const object = proj ?? { x: startX + 1, y: 1.3 };
      const p = toScreen(object.x, object.y);
      if (isFrisbee) {
        c.fillStyle = '#61b8e8';
        c.strokeStyle = '#1f2128';
        c.lineWidth = 3;
        c.beginPath();
        c.ellipse(p.x, p.y, 15, 5, 0, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      } else {
        c.fillStyle = '#45bf7f';
        c.strokeStyle = '#1f2128';
        c.lineWidth = 3;
        c.beginPath();
        c.arc(p.x, p.y, 9, 0, Math.PI * 2);
        c.fill();
        c.stroke();
        if (proj) {
          c.fillStyle = '#1f2128';
          c.font = '800 12px DM Sans, sans-serif';
          c.fillText(`Botes: ${Math.min(proj.bounces, 2)}/2`, size.width - 70, 24);
        }
      }
      if (message) {
        c.fillStyle = '#1f2128';
        c.font = '800 17px Fredoka, DM Sans, sans-serif';
        c.fillText(message, width / 2, 42);
      }
    };

    const stop = startLoop((dt) => {
      if (jumpTimer > 0) jumpTimer -= dt;
      if (phase === 'flight') {
        flightTime += dt;
        stepProjectile(dt);
      } else if (phase === 'result') {
        phaseTimer -= dt;
        if (phaseTimer <= 0) {
          round += 1;
          proj = null;
          message = '';
          gx = startX;
          if (round >= rounds) {
            phase = 'done';
            stop();
            finish();
            return;
          }
          phase = 'aim';
          updateHud();
        }
      }
      draw();
    });
    ui.onDispose(stop);
  });
}

/* ------------------------------------------------------------------ */
/* Carrera limpia y carrera acuática                                   */
/* ------------------------------------------------------------------ */

function playRaceGame(ui, { glob, rivals, levelIndex, mode, onEvent = () => {} }) {
  return new Promise((resolve) => {
    ui.resetScreen();
    ui.body.innerHTML = `
      <div class="game-hud"><span data-hud="status">Preparados...</span><span data-hud="time">0,0 s</span></div>
      <div class="game-canvas-wrap"><canvas aria-label="Pista de carreras"></canvas></div>
      <button type="button" class="primary-button game-big-button" data-pet>♥ Acariciar para animar <small>(Espacio)</small></button>
      <p class="game-tip">Cuando se ilumine un tramo dorado, acaricia a tu Glob para que esprinte unos segundos.</p>`;
    const canvas = ui.body.querySelector('canvas');
    const status = ui.body.querySelector('[data-hud="status"]');
    const timeLabel = ui.body.querySelector('[data-hud="time"]');
    const petButton = ui.body.querySelector('[data-pet]');
    const { context: c, size, dispose } = setupCanvas(canvas, 0.55, 260, 380);
    ui.onDispose(dispose);

    const swim = mode === 'swim';
    let perf = getPerformance(glob, swim ? 'swim' : 'race');
    if (swim) perf = perf * 0.6 + ((glob.skills?.swim ?? 0) / 100) * 0.4;
    const distractRate = Math.max(0.05, 0.6 - getTraining(glob).focus * 0.65);
    let distractedUntil = -1;
    // Cansancio: va perdiendo velocidad a lo largo de la carrera (los eléctricos, mucho).
    const fatigue = getFatigue(glob);
    const LENGTH = 120;
    const zones = [0.2, 0.47, 0.74].map((fraction) => ({ start: LENGTH * fraction, length: 15, used: false }));
    const runners = [
      { glob, isPlayer: true, x: 0, finished: null, base: 5.5 + perf * 6.5 },
      ...rivals.map((rival) => ({ glob: rival.glob, name: rival.glob.name, x: 0, finished: null, base: 5.5 + rival.strength * 6.5, phase: rand(0, 6) })),
    ];
    const player = runners[0];
    let elapsed = -3;
    let boostUntil = -1;
    let flash = '';
    let flashTimer = 0;
    let doneTimer = 0;
    let finished = false;
    let playerWasLeading = false;

    const pet = () => {
      if (elapsed < 0 || player.finished != null) return;
      const zone = zones.find((candidate) => !candidate.used && player.x >= candidate.start && player.x <= candidate.start + candidate.length);
      if (zone) {
        zone.used = true;
        boostUntil = elapsed + 2.5;
        flash = '¡Esprint!';
        onEvent({ type: 'race.boost', success: true });
      } else {
        flash = 'Aún no...';
        onEvent({ type: 'race.missBoost', success: false });
      }
      flashTimer = 0.8;
    };
    petButton.addEventListener('click', pet);
    canvas.addEventListener('pointerdown', pet);
    const onKey = (event) => {
      if (event.code === 'Space') {
        event.preventDefault();
        pet();
      }
    };
    window.addEventListener('keydown', onKey);
    ui.onDispose(() => window.removeEventListener('keydown', onKey));

    const laneHeight = () => size.height / runners.length;
    const trackX = (x) => 48 + (x / LENGTH) * (size.width - 130);

    const draw = () => {
      const { width, height } = size;
      c.clearRect(0, 0, width, height);
      runners.forEach((runner, index) => {
        c.fillStyle = swim ? (index % 2 ? '#8fd3f0' : '#a7dff6') : (index % 2 ? '#e7d9a8' : '#f0e4b8');
        c.fillRect(0, index * laneHeight(), width, laneHeight());
        if (swim) {
          c.strokeStyle = 'rgba(255,255,255,.6)';
          c.lineWidth = 2;
          c.beginPath();
          for (let x = 0; x < width; x += 24) {
            c.moveTo(x, (index + 0.82) * laneHeight());
            c.quadraticCurveTo(x + 6, (index + 0.78) * laneHeight(), x + 12, (index + 0.82) * laneHeight());
          }
          c.stroke();
        }
      });
      zones.forEach((zone) => {
        const active = !zone.used && player.x >= zone.start && player.x <= zone.start + zone.length;
        c.fillStyle = zone.used ? 'rgba(31,33,40,.06)' : active ? 'rgba(244,207,79,.85)' : 'rgba(244,207,79,.4)';
        c.fillRect(trackX(zone.start), 0, trackX(zone.start + zone.length) - trackX(zone.start), laneHeight());
        if (!zone.used) {
          c.fillStyle = '#1f2128';
          c.font = '800 11px DM Sans, sans-serif';
          c.textAlign = 'center';
          c.fillText('♥ ANIMA', (trackX(zone.start) + trackX(zone.start + zone.length)) / 2, 14);
        }
      });
      c.fillStyle = '#1f2128';
      c.fillRect(trackX(LENGTH), 0, 6, height);
      runners.forEach((runner, index) => {
        const bob = elapsed > 0 && runner.finished == null ? Math.abs(Math.sin(elapsed * 9 + index)) * 5 : 0;
        const y = (index + 1) * laneHeight() - 6 - bob;
        drawGlobSprite(c, runner.glob, trackX(runner.x), y, Math.min(laneHeight() * 1.2, 96), { flip: true });
        c.fillStyle = runner.isPlayer ? '#1f2128' : 'rgba(31,33,40,.6)';
        c.font = '800 10px DM Sans, sans-serif';
        c.textAlign = 'left';
        c.fillText(runner.isPlayer ? `${runner.glob.name} (tú)` : runner.name, 6, index * laneHeight() + 13);
      });
      if (elapsed < 0) {
        c.fillStyle = 'rgba(31,33,40,.75)';
        c.font = '800 60px Fredoka, sans-serif';
        c.textAlign = 'center';
        c.fillText(String(Math.ceil(-elapsed)), width / 2, height / 2 + 20);
      }
      if (flashTimer > 0) {
        c.fillStyle = '#1f2128';
        c.font = '800 22px Fredoka, sans-serif';
        c.textAlign = 'center';
        c.fillText(flash, trackX(player.x), 22 + laneHeight() * 0.1);
      }
    };

    const stop = startLoop((dt) => {
      const before = elapsed;
      elapsed += dt;
      if (flashTimer > 0) flashTimer -= dt;
      if (elapsed >= 0 && !finished) {
        runners.forEach((runner) => {
          if (runner.finished != null) return;
          let speed = runner.base;
          if (runner.isPlayer) {
            speed *= elapsed < boostUntil ? 1.4 : 1;
            // Sin concentración se para de vez en cuando a mirar otra cosa.
            speed *= 1 - (runner.x / LENGTH) * fatigue;
            if (elapsed < distractedUntil) speed *= 0.2;
            else if (Math.random() < distractRate * dt) {
              distractedUntil = elapsed + 0.9;
              flash = '¡Se distrae!';
              flashTimer = 0.9;
              onEvent({ type: 'race.distracted', success: false });
            }
          }
          else speed *= 1 + 0.08 * Math.sin(elapsed * 0.9 + runner.phase);
          runner.x += speed * dt;
          if (runner.x >= LENGTH) {
            runner.finished = Math.max(0, elapsed - (runner.x - LENGTH) / speed);
            runner.x = LENGTH;
          }
        });
        const leader = [...runners].sort((a, b) => b.x - a.x)[0];
        const playerLeads = Boolean(leader?.isPlayer && player.x > 5);
        if (playerLeads && !playerWasLeading) onEvent({ type: 'race.lead', success: true });
        playerWasLeading = playerLeads;
        status.textContent = elapsed < boostUntil ? '¡Esprintando!' : 'Corriendo';
        if (player.finished == null) timeLabel.textContent = `${elapsed.toFixed(1).replace('.', ',')} s`;
        else timeLabel.textContent = `${player.finished.toFixed(2).replace('.', ',')} s`;
        if (runners.every((runner) => runner.finished != null) || (player.finished != null && (doneTimer += dt) > 1.6)) {
          finished = true;
          stop();
          // Si algún rival no ha terminado, se estima su tiempo con la distancia que le falta.
          const times = runners.map((runner) => runner.finished ?? (elapsed + (LENGTH - runner.x) / runner.base));
          const order = runners.map((runner, index) => ({ runner, time: times[index] })).sort((a, b) => a.time - b.time);
          const won = order[0].runner.isPlayer;
          onEvent({ type: 'race.finish', success: won, won });
          resolve({
            time: times[0],
            score: Math.round(1500 / Math.max(1, times[0])),
            won,
            placements: order.map((entry) => ({ name: entry.runner.isPlayer ? `${entry.runner.glob.name} (tú)` : entry.runner.name, time: entry.time, isPlayer: Boolean(entry.runner.isPlayer) })),
          });
          return;
        }
      }
      if (before < 0 && elapsed >= 0) {
        status.textContent = '¡Ya!';
        onEvent({ type: 'race.start' });
      }
      draw();
    });
    ui.onDispose(stop);
  });
}

/* ------------------------------------------------------------------ */
/* Carrera de obstáculos                                               */
/* ------------------------------------------------------------------ */

const WATER_SKILL_NEEDED = [0, 0, 30, 45, 60];

function buildCourse(levelIndex) {
  const count = 6 + levelIndex * 2;
  const obstacles = [];
  let x = 22;
  for (let i = 0; i < count; i += 1) {
    x += 15 - levelIndex * 1.5 + rand(0, 6);
    let type = Math.random() < 0.5 ? 'hurdle' : 'tunnel';
    if (levelIndex >= 2 && (i === Math.floor(count / 2) || (levelIndex >= 3 && i === count - 2))) type = 'water';
    obstacles.push({ x, type, resolved: false });
  }
  return { obstacles, length: x + 26 };
}

function playObstacleGame(ui, { glob, rivals, levelIndex, onEvent = () => {} }) {
  return new Promise((resolve) => {
    ui.resetScreen();
    ui.body.innerHTML = `
      <div class="game-hud"><span data-hud="status">Preparados...</span><span data-hud="time">0,0 s</span></div>
      <div class="game-canvas-wrap"><canvas aria-label="Pista de obstáculos"></canvas></div>
      <div class="game-controls"><button type="button" class="primary-button" data-jump>↑ Saltar</button><button type="button" class="secondary-button" data-duck>↓ Agacharse</button></div>
      <p class="game-tip">Salta las vallas, agáchate en los túneles y cruza el agua. Teclas: ↑ / Espacio y ↓. También puedes tocar la mitad superior o inferior de la pista.</p>`;
    const canvas = ui.body.querySelector('canvas');
    const status = ui.body.querySelector('[data-hud="status"]');
    const timeLabel = ui.body.querySelector('[data-hud="time"]');
    const { context: c, size, dispose } = setupCanvas(canvas, 0.5, 260, 380);
    ui.onDispose(dispose);

    const perf = getPerformance(glob, 'obstacle');
    // Sin concentración, a veces no hace caso a la orden de saltar o agacharse.
    const ignoreChance = Math.max(0.03, 0.35 - getTraining(glob).focus * 0.4);
    // Familia Marina: a veces hace trampa en vez de fallar. Haunted Pirate Glob atraviesa casi siempre.
    const cheatChance = getSpecies(glob.speciesId).cheater ? ((glob.evolution ?? 0) >= 3 ? 0.9 : 0.35) : 0;
    let cheats = 0;
    const tryCheat = (text) => {
      if (Math.random() >= cheatChance) return false;
      cheats += 1;
      note(text);
      onEvent({ type: 'obstacle.cheat', success: false, cheats });
      return true;
    };
    const course = buildCourse(levelIndex);
    const needSwim = WATER_SKILL_NEEDED[levelIndex] ?? 0;
    const swimSkill = glob.skills?.swim ?? 0;
    const baseSpeed = 6.5 + perf * 3.5;
    const pxPerM = 36;
    let gx = 0;
    let elapsed = -2.5;
    let jumpT = -1;
    let duckT = -1;
    let slowMul = 1;
    let slowUntil = 0;
    let feedback = '';
    let feedbackTimer = 0;
    let waterZone = null;
    let finished = false;
    let finishTime = null;

    let ignoredUntil = -1;
    const obeys = () => {
      if (elapsed < ignoredUntil) return false;
      if (Math.random() < ignoreChance) {
        ignoredUntil = elapsed + 0.4;
        note('¡No te ha hecho caso!');
        onEvent({ type: 'obstacle.ignored', success: false });
        return false;
      }
      return true;
    };
    const jump = () => {
      if (elapsed < 0 || finished || jumpT >= 0 || duckT >= 0) return;
      if (!obeys()) return;
      jumpT = 0;
    };
    const duck = () => {
      if (elapsed < 0 || finished || jumpT >= 0 || duckT >= 0) return;
      if (!obeys()) return;
      duckT = 0;
    };
    ui.body.querySelector('[data-jump]').addEventListener('click', jump);
    ui.body.querySelector('[data-duck]').addEventListener('click', duck);
    canvas.addEventListener('pointerdown', (event) => {
      const rect = canvas.getBoundingClientRect();
      if (event.clientY - rect.top < rect.height / 2) jump();
      else duck();
    });
    const onKey = (event) => {
      if (event.code === 'Space' || event.code === 'ArrowUp') {
        event.preventDefault();
        jump();
      } else if (event.code === 'ArrowDown' || event.code === 'KeyS') {
        event.preventDefault();
        duck();
      }
    };
    window.addEventListener('keydown', onKey);
    ui.onDispose(() => window.removeEventListener('keydown', onKey));

    const note = (text, slow = 1, duration = 0) => {
      feedback = text;
      feedbackTimer = 1.1;
      if (slow < 1) {
        slowMul = slow;
        slowUntil = elapsed + duration;
      }
    };

    const groundY = () => size.height - 56;
    const playerX = () => size.width * 0.22;
    const screenX = (meters) => playerX() + (meters - gx) * pxPerM;

    const draw = (height) => {
      const { width, height: h } = size;
      c.fillStyle = '#cdeefa';
      c.fillRect(0, 0, width, h);
      c.fillStyle = '#e9d9a0';
      c.fillRect(0, groundY(), width, h - groundY());
      c.fillStyle = '#1f2128';
      c.fillRect(0, groundY(), width, 3);
      course.obstacles.forEach((obstacle) => {
        const x = screenX(obstacle.x);
        if (x < -120 || x > width + 120) return;
        const label = obstacle.type === 'hurdle' ? 'Salta' : obstacle.type === 'tunnel' ? 'Agáchate' : 'Nada';
        if (obstacle.x - gx > 0 && obstacle.x - gx < 14) {
          c.fillStyle = '#1f2128';
          c.font = '800 12px DM Sans, sans-serif';
          c.textAlign = 'center';
          c.fillText(label, x, groundY() - 112);
        }
        if (obstacle.type === 'hurdle') {
          c.fillStyle = '#c9843a';
          c.strokeStyle = '#1f2128';
          c.lineWidth = 3;
          c.fillRect(x - 3, groundY() - 44, 6, 44);
          c.strokeRect(x - 3, groundY() - 44, 6, 44);
          c.fillRect(x - 22, groundY() - 48, 44, 8);
          c.strokeRect(x - 22, groundY() - 48, 44, 8);
        } else if (obstacle.type === 'tunnel') {
          c.fillStyle = '#8f6bd1';
          c.strokeStyle = '#1f2128';
          c.lineWidth = 3;
          c.fillRect(x - 36, groundY() - 100, 72, 34);
          c.strokeRect(x - 36, groundY() - 100, 72, 34);
          c.fillRect(x - 36, groundY() - 100, 8, 100);
          c.fillRect(x + 28, groundY() - 100, 8, 100);
        } else {
          c.fillStyle = '#3fa7dc';
          c.fillRect(x - 3 * pxPerM, groundY() - 2, 6 * pxPerM, h - groundY() + 2);
          c.fillStyle = 'rgba(255,255,255,.55)';
          for (let i = -3 * pxPerM; i < 3 * pxPerM; i += 22) c.fillRect(x + i, groundY() + 6, 12, 3);
        }
      });
      const finishX = screenX(course.length);
      c.fillStyle = '#1f2128';
      c.fillRect(finishX, groundY() - 120, 6, 120);
      c.fillStyle = '#fffefa';
      c.fillRect(finishX + 6, groundY() - 120, 40, 24);
      let squash = 1;
      if (duckT >= 0) squash = 0.62;
      const lift = height * (groundY() - 60) / 14;
      drawGlobSprite(c, glob, playerX(), groundY() + 4 - lift, 92, { squash, flip: true });
      c.fillStyle = 'rgba(31,33,40,.15)';
      c.fillRect(24, 12, width - 48, 8);
      c.fillStyle = '#45bf7f';
      c.fillRect(24, 12, (width - 48) * clamp(gx / course.length), 8);
      if (feedbackTimer > 0) {
        c.fillStyle = '#1f2128';
        c.font = '800 20px Fredoka, sans-serif';
        c.textAlign = 'center';
        c.fillText(feedback, playerX(), 56);
      }
      if (elapsed < 0) {
        c.fillStyle = 'rgba(31,33,40,.75)';
        c.font = '800 60px Fredoka, sans-serif';
        c.textAlign = 'center';
        c.fillText(String(Math.ceil(-elapsed)), width / 2, h / 2);
      }
    };

    const stop = startLoop((dt) => {
      const before = elapsed;
      elapsed += dt;
      if (feedbackTimer > 0) feedbackTimer -= dt;
      let height = 0;
      if (jumpT >= 0) {
        jumpT += dt;
        if (jumpT > 0.55) jumpT = -1;
        else height = Math.sin((Math.PI * jumpT) / 0.55) * 2.4;
      }
      if (duckT >= 0) {
        duckT += dt;
        if (duckT > 0.6) duckT = -1;
      }
      if (elapsed >= 0 && !finished) {
        if (elapsed > slowUntil) slowMul = 1;
        gx += baseSpeed * slowMul * dt;
        for (const obstacle of course.obstacles) {
          if (obstacle.resolved || gx < obstacle.x) continue;
          obstacle.resolved = true;
          if (obstacle.type === 'hurdle') {
            if (height > 0.7) { note('¡Salto limpio!'); onEvent({ type: 'obstacle.clean', success: true }); }
            else if (tryCheat('¡Atraviesa la valla haciendo trampa!')) { /* sin tropiezo */ }
            else { note('¡Tropiezo!', 0.3, 1.1); onEvent({ type: 'obstacle.trip', success: false }); }
          } else if (obstacle.type === 'tunnel') {
            if (duckT >= 0) { note('¡Bien agachado!'); onEvent({ type: 'obstacle.clean', success: true }); }
            else if (tryCheat('¡Se cuela por el túnel haciendo trampa!')) { /* sin golpe */ }
            else { note('¡Golpe en la cabeza!', 0.3, 1.1); onEvent({ type: 'obstacle.trip', success: false }); }
          } else if (swimSkill >= needSwim) {
            note('¡Nada con soltura!', 0.7, 1.4);
            onEvent({ type: 'obstacle.water', success: true });
            waterZone = elapsed;
          } else {
            note('¡No sabe nadar bien!', 0.2, 2.6);
            onEvent({ type: 'obstacle.water', success: false });
            waterZone = elapsed;
          }
        }
        status.textContent = slowMul < 1 ? 'Ralentizado' : 'Corriendo';
        timeLabel.textContent = `${elapsed.toFixed(1).replace('.', ',')} s`;
        if (gx >= course.length) {
          finished = true;
          finishTime = elapsed;
          timeLabel.textContent = `${finishTime.toFixed(2).replace('.', ',')} s`;
          stop();
          const rivalTimes = rivals.map((rival) => {
            const fails = course.obstacles.filter(() => Math.random() < Math.max(0.05, 0.35 - levelIndex * 0.06)).length;
            return { name: rival.glob.name, time: course.length / (6.5 + rival.strength * 3.5) + fails * 1.0 + rand(0, 1.5) };
          });
          const placements = [{ name: `${glob.name} (tú)`, time: finishTime, isPlayer: true }, ...rivalTimes.map((entry) => ({ ...entry, isPlayer: false }))].sort((a, b) => a.time - b.time);
          // Detección de trampas: cuantas más haga, más probable es que le pillen.
          const caught = cheats > 0 && Math.random() < 1 - 0.45 ** cheats;
          const won = !caught && placements[0].isPlayer;
          onEvent({ type: caught ? 'obstacle.disqualified' : 'obstacle.finish', success: won, won, cheats });
          resolve({ time: finishTime, score: caught ? 0 : Math.round(2000 / Math.max(1, finishTime)), won, placements, cheats, disqualified: caught });
          return;
        }
      }
      if (before < 0 && elapsed >= 0) onEvent({ type: 'obstacle.start' });
      draw(height);
    });
    ui.onDispose(stop);
    void waterZone;
  });
}

/* ------------------------------------------------------------------ */
/* Combate de Globs                                                    */
/* ------------------------------------------------------------------ */

function battleStats(glob, level) {
  const evolution = glob.evolution ?? 0;
  // Diferencias de familia: IEx. pega muy fuerte pero es lenta; Granate aguanta muchísimo.
  const family = {
    red: { spd: 2 },
    explosive: { atk: 5, spd: -4 },
    garnet: { def: 5, maxHp: 15, atk: 2, spd: -1 },
    electric: { spd: 4, def: -2 },
    orange: { atk: 1, def: 1 },
  }[glob.speciesId] ?? {};
  return {
    maxHp: 60 + level * 7 + evolution * 12 + (family.maxHp ?? 0),
    atk: 10 + level * 2 + evolution * 3 + (family.atk ?? 0),
    def: 10 + level * 2 + evolution * 3 + (family.def ?? 0),
    spd: 10 + level + evolution * 2 + (family.spd ?? 0),
  };
}

const stageMultiplier = (stage) => Math.max(0.4, 1 + 0.25 * stage);
const STAT_LABELS = { atk: 'el ataque', def: 'la defensa', acc: 'la precisión' };

function playBattle(ui, { glob, rival, level, onEvent = () => {} }) {
  return new Promise((resolve) => {
    const foeGlob = { ...rival.glob, level: level.battleLevel };
    foeGlob.needs = { ...foeGlob.needs, friendship: 96 };
    // La forma del rival crece con el nivel de la competición, sin pasar de la que tiene su cuidador.
    foeGlob.evolution = Math.min(rival.glob.evolution, Math.floor(level.battleLevel / 5));
    const foeMoves = getUnlockedMoves(foeGlob).slice(-4);
    const playerMoves = getEquippedMoves(glob).map((id) => getMove(glob.speciesId, id));

    const fighters = {
      you: (() => {
        const stats = battleStats(glob, glob.level ?? 1);
        const training = getTraining(glob);
        // Concentración: más puntería. Velocidad: ataca antes.
        return { glob, name: glob.name, level: glob.level ?? 1, ...stats, spd: stats.spd + Math.round(training.speed * 8) - 3, accBonus: 0.8 + training.focus * 0.25, stages: { atk: 0, def: 0, acc: 0 } };
      })(),
      foe: { glob: foeGlob, name: foeGlob.name, level: level.battleLevel, ...battleStats(foeGlob, level.battleLevel), stages: { atk: 0, def: 0, acc: 0 } },
    };
    fighters.you.hp = fighters.you.maxHp;
    fighters.foe.hp = fighters.foe.maxHp;

    ui.resetScreen();
    ui.body.innerHTML = `
      <div class="battle">
        <div class="battle-side battle-side--foe">
          <div class="battle-info"><strong>${escapeHtml(fighters.foe.name)}</strong><small>Nv. ${fighters.foe.level} · ${escapeHtml(rival.bot.name)}</small>
            <div class="hp-bar"><span data-hp="foe"></span></div><small data-hp-text="foe"></small></div>
          <div class="battle-figure" data-figure="foe">${renderGlobFigure(foeGlob)}</div>
        </div>
        <div class="battle-side battle-side--you">
          <div class="battle-figure" data-figure="you">${renderGlobFigure(glob)}</div>
          <div class="battle-info"><strong>${escapeHtml(fighters.you.name)}</strong><small>Nv. ${fighters.you.level}</small>
            <div class="hp-bar"><span data-hp="you"></span></div><small data-hp-text="you"></small></div>
        </div>
        <div class="battle-log" aria-live="polite"></div>
        <div class="battle-moves">${playerMoves.map((move, index) => `
          <button type="button" class="battle-move" data-move="${index}" title="${escapeHtml(move.description)}"><strong>${escapeHtml(move.name)}</strong><small>${move.power ? `Pot. ${move.power} · ` : ''}Prec. ${move.accuracy}%</small></button>`).join('')}</div>
      </div>`;
    const log = ui.body.querySelector('.battle-log');
    const moveButtons = [...ui.body.querySelectorAll('[data-move]')];
    let disposed = false;
    ui.onDispose(() => { disposed = true; });

    const say = (text) => {
      const line = document.createElement('p');
      line.textContent = text;
      log.append(line);
      while (log.children.length > 4) log.firstChild.remove();
    };
    const refresh = () => {
      ['you', 'foe'].forEach((side) => {
        const fighter = fighters[side];
        const ratio = clamp(fighter.hp / fighter.maxHp);
        const bar = ui.body.querySelector(`[data-hp="${side}"]`);
        bar.style.width = `${ratio * 100}%`;
        bar.style.background = ratio > 0.5 ? '#45bf7f' : ratio > 0.2 ? '#f4cf4f' : '#ff6575';
        ui.body.querySelector(`[data-hp-text="${side}"]`).textContent = `${Math.ceil(fighter.hp)} / ${fighter.maxHp}`;
      });
    };
    refresh();

    const shake = (side) => {
      const element = ui.body.querySelector(`[data-figure="${side}"]`);
      element?.classList.remove('is-hit');
      requestAnimationFrame(() => element?.classList.add('is-hit'));
    };

    const applyStage = (fighter, stat, amount) => {
      const stats = stat === 'atk+def' ? ['atk', 'def'] : [stat];
      stats.forEach((key) => { fighter.stages[key] = clamp(fighter.stages[key] + amount, -3, 3); });
    };

    const useMove = async (attackerSide, move) => {
      const defenderSide = attackerSide === 'you' ? 'foe' : 'you';
      const attacker = fighters[attackerSide];
      const defender = fighters[defenderSide];
      say(`${attacker.name} usa ${move.name}.`);
      await wait(550);
      if (disposed) return;
      const accuracy = (move.accuracy / 100) * clamp(1 + 0.2 * attacker.stages.acc, 0.4, 1.4) * (attacker.accBonus ?? 1);
      if (Math.random() > accuracy) {
        say('¡Pero falla!');
        onEvent({ type: 'battle.miss', success: attackerSide !== 'you', move: move.name, rival: defender.name });
        await wait(450);
        return;
      }
      const damageTo = (power) => {
        const ratio = (attacker.atk * stageMultiplier(attacker.stages.atk)) / (defender.def * stageMultiplier(defender.stages.def));
        let damage = (ratio * power * 0.34 + 2) * rand(0.9, 1.1);
        const critical = Math.random() < 0.0625 + (move.critBonus ?? 0);
        if (critical) damage *= 1.5;
        return { damage: Math.max(1, Math.round(damage)), critical };
      };
      if (move.effect === 'damage' || move.effect === 'drain' || move.effect === 'chaos') {
        const power = move.effect === 'chaos' ? Math.round(rand(20, 130)) : move.power;
        const { damage, critical } = damageTo(power);
        defender.hp = Math.max(0, defender.hp - damage);
        shake(defenderSide);
        say(`${critical ? '¡Golpe crítico! ' : ''}${defender.name} pierde ${damage} puntos.`);
        onEvent({ type: critical ? 'battle.critical' : 'battle.hit', success: attackerSide === 'you', move: move.name, rival: defender.name, damage });
        if (move.effect === 'drain') {
          const healed = Math.round(damage * (move.drain ?? 0.5));
          attacker.hp = Math.min(attacker.maxHp, attacker.hp + healed);
        }
        if (move.recoil) {
          const recoil = Math.round(damage * move.recoil);
          attacker.hp = Math.max(0, attacker.hp - recoil);
          say(`${attacker.name} se resiente del impacto.`);
        }
      } else if (move.effect === 'heal') {
        const healed = Math.round(attacker.maxHp * (move.amount ?? 0.3));
        attacker.hp = Math.min(attacker.maxHp, attacker.hp + healed);
        say(`${attacker.name} recupera ${healed} puntos.`);
        onEvent({ type: 'battle.heal', success: attackerSide === 'you', move: move.name, rival: defender.name });
      } else if (move.effect === 'buff') {
        applyStage(attacker, move.stat, move.stages ?? 1);
        say(`${attacker.name} mejora ${move.stat === 'atk+def' ? 'su ataque y su defensa' : STAT_LABELS[move.stat]}.`);
        onEvent({ type: 'battle.buff', success: attackerSide === 'you', move: move.name, rival: defender.name });
      } else if (move.effect === 'debuff') {
        applyStage(defender, move.stat, -(move.stages ?? 1));
        say(`${defender.name} empeora ${STAT_LABELS[move.stat]}.`);
        onEvent({ type: 'battle.buff', success: attackerSide === 'you', move: move.name, rival: defender.name });
      }
      refresh();
      await wait(650);
    };

    const chooseFoeMove = () => foeMoves[Math.floor(Math.random() * foeMoves.length)] ?? getMove(foeGlob.speciesId, 'placaje');

    let turns = 0;
    const finish = () => {
      const won = fighters.foe.hp <= 0 || (fighters.you.hp > 0 && fighters.you.hp / fighters.you.maxHp > fighters.foe.hp / fighters.foe.maxHp);
      const ratio = clamp(fighters.you.hp / fighters.you.maxHp);
      const score = won ? Math.round(60 + 40 * ratio) : Math.round(40 * (1 - clamp(fighters.foe.hp / fighters.foe.maxHp)));
      onEvent({ type: 'battle.ko', success: won, won, rival: fighters.foe.name });
      resolve({ won, score, hpLeft: Math.round(ratio * 100), turns });
    };

    const takeTurn = async (index) => {
      moveButtons.forEach((button) => { button.disabled = true; });
      turns += 1;
      const playerMove = playerMoves[index];
      const foeMove = chooseFoeMove();
      const order = fighters.you.spd >= fighters.foe.spd ? ['you', 'foe'] : ['foe', 'you'];
      for (const side of order) {
        if (disposed) return;
        if (fighters.you.hp <= 0 || fighters.foe.hp <= 0) break;
        await useMove(side, side === 'you' ? playerMove : foeMove);
        refresh();
      }
      if (disposed) return;
      if (fighters.you.hp <= 0 || fighters.foe.hp <= 0 || turns >= 30) {
        say(fighters.foe.hp <= 0 ? `¡${fighters.foe.name} no puede continuar!` : fighters.you.hp <= 0 ? `¡${fighters.you.name} no puede continuar!` : 'Se acaba el tiempo del combate.');
        await wait(1100);
        if (!disposed) finish();
        return;
      }
      moveButtons.forEach((button) => { button.disabled = false; });
    };

    moveButtons.forEach((button) => button.addEventListener('click', () => takeTurn(Number(button.dataset.move))));
    say(`¡${fighters.foe.name} quiere combatir!`);
    onEvent({ type: 'battle.start', rival: fighters.foe.name });
  });
}

/* ------------------------------------------------------------------ */
/* Flujo común de una competición                                      */
/* ------------------------------------------------------------------ */

function describePlacements(placements) {
  return `<ol class="placements">${placements.map((entry) => `<li class="${entry.isPlayer ? 'is-player' : ''}"><span>${escapeHtml(entry.name)}</span><strong>${entry.time.toFixed(2).replace('.', ',')} s</strong></li>`).join('')}</ol>`;
}

function describeScores(rows) {
  return `<ol class="placements">${rows.map((entry) => `<li class="${entry.isPlayer ? 'is-player' : ''}"><span>${escapeHtml(entry.name)}</span><strong>${entry.score} pts</strong></li>`).join('')}</ol>`;
}

export async function startCompetition(env, competitionId, levelIndex) {
  const competition = getCompetition(competitionId);
  const level = COMPETITION_LEVELS[levelIndex];
  const glob = env.getGlob();
  if (!canPerform(glob)) {
    env.bombot(`${glob.name} necesita comer, beber o descansar antes de competir.`);
    return;
  }
  if (competition.requiresSwim && (glob.skills?.swim ?? 0) < competition.requiresSwim) {
    env.bombot(`${glob.name} todavía no sabe nadar lo suficiente. Enséñale en una piscina durante los paseos (necesita ${competition.requiresSwim} de natación).`);
    return;
  }

  const ui = openOverlay({ title: competition.name, eyebrow: `Nivel ${level.label}`, onClosed: env.onClosed, fullscreen: true });
  // Novato y Aprendiz: Pasitos Competitivos. Veterano y Maestro: Competición Cometaria.
  // Campeonato: El podio de los astrales.
  playMusic(levelIndex === CHAMPIONSHIP_INDEX ? 'podio-astrales' : levelIndex >= 2 ? 'competicion-cometaria' : 'pasitos-competitivos');

  for (;;) {
    if (ui.closed) return;
    const rivalCount = competition.id === 'battle' ? 1 : 3;
    const rivals = pickRivals(rivalCount, levelIndex, env.state);
    const intro = await showScreen(ui, `
      ${bombotSays(levelIndex === CHAMPIONSHIP_INDEX
        ? `¡Bienvenidos al Campeonato de ${competition.name}! Hoy compito con uno de mis Globs y comentaré desde la pista cuando pueda. Dadlo todo. ${escapeHtml(competition.description)}`
        : `Bienvenidos a ${competition.name}, categoría ${level.label}. Yo seré vuestro presentador. ${escapeHtml(competition.description)}`)}
      <h3 class="game-subtitle">Participantes</h3>
      <div class="rival-list"><div class="rival-chip is-player"><img src="${getGlobArt(glob)}" alt="" /><span><strong>${escapeHtml(glob.name)}</strong><small>Tú</small></span></div></div>
      ${rivalList(rivals)}
      ${renderTrainingCheck(glob, competition, levelIndex)}
      ${competition.id === 'battle' ? `<p class="game-tip">Llevas ${getEquippedMoves(glob).length} movimientos equipados. Puedes cambiarlos en la ficha de tu Glob.</p>` : ''}
      <p class="game-tip">Premio de primera victoria: ${level.rewards.pycoins} PyCoins y ${level.rewards.globets} Globets.</p>`,
    [{ id: 'start', label: 'Empezar' }, { id: 'cancel', label: 'Salir', primary: false }]);
    if (intro === 'cancel') break;

    let outcome;
    let detailsHtml = '';
    let quickChatDisqualified = false;
    // La prueba monta primero su pantalla; después se conecta la retransmisión a sus sucesos reales.
    const live = (makeGame) => {
      const pending = [];
      let commentary = null;
      const onEvent = (event) => {
        if (commentary) commentary.emit(event);
        else pending.push(event);
      };
      const game = makeGame(onEvent);
      commentary = startCompetitionCommentary(ui, { glob, competition, rivals, levelIndex, state: env.state, species: getSpecies(glob.speciesId), trainerName: 'Entrenador', onQuickChatDisqualified: () => {
        quickChatDisqualified = true;
        env.bombot(`${glob.name} ha sido descalificado por abusar del quick chat.`);
      } });
      pending.splice(0).forEach((event) => commentary.emit(event));
      ui.setLocked(true, 'La prueba está en marcha: no puedes salir hasta que termine.');
      return game
        .then(async (result) => {
          // Da tiempo a que el comentario de meta, KO o descalificación se vea antes del resumen.
          await wait(900);
          return result;
        })
        .finally(() => {
          commentary.stop();
          ui.setLocked(false);
        });
    };
    const playerRow = { name: `${glob.name} (tú)`, isPlayer: true };

    if (competition.id === 'frisbee' || competition.id === 'ball') {
      const result = await live((onEvent) => playThrowGame(ui, { glob, rivals, kind: competition.id, levelIndex, onEvent }));
      // Atrapar en competición también entrena: el frisbee la recogida y la pelota la velocidad.
      if (result.catches && env.trainGlob) env.trainGlob(glob, competition.id === 'frisbee' ? { catch: result.catches * 0.8 } : { speed: result.catches * 0.6, catch: result.catches * 0.3 });
      const rows = [{ ...playerRow, score: result.score }, ...result.rivalScores.map((rival) => ({ name: rival.glob.name, score: rival.score, isPlayer: false }))].sort((a, b) => b.score - a.score);
      outcome = { won: rows[0].isPlayer, score: result.score };
      detailsHtml = `<p>Lanzamientos: ${result.results.map((points) => (points ? `${points} pts` : 'fallo')).join(' · ')}</p>${describeScores(rows)}`;
    } else if (competition.id === 'race' || competition.id === 'aquatic') {
      const result = await live((onEvent) => playRaceGame(ui, { glob, rivals, levelIndex, mode: competition.id === 'aquatic' ? 'swim' : 'run', onEvent }));
      outcome = { won: result.won, score: result.score };
      detailsHtml = describePlacements(result.placements);
    } else if (competition.id === 'obstacle') {
      const result = await live((onEvent) => playObstacleGame(ui, { glob, rivals, levelIndex, onEvent }));
      outcome = { won: result.won, score: result.score };
      detailsHtml = result.disqualified
        ? `<p class="form-error">¡Descalificado! El sistema de detección ha pillado a ${escapeHtml(glob.name)} haciendo trampas ${result.cheats} ${result.cheats === 1 ? 'vez' : 'veces'}.</p>${describePlacements(result.placements.filter((entry) => !entry.isPlayer))}`
        : `${result.cheats ? `<p class="game-tip">${escapeHtml(glob.name)} ha hecho ${result.cheats} ${result.cheats === 1 ? 'trampa' : 'trampas'} sin que le pillaran… esta vez.</p>` : ''}${describePlacements(result.placements)}`;
    } else {
      const result = await live((onEvent) => playBattle(ui, { glob, rival: rivals[0], level, onEvent }));
      outcome = { won: result.won, score: result.score };
      detailsHtml = `<p>Turnos: ${result.turns} · Vitalidad restante: ${result.hpLeft}%</p>`;
    }
    if (quickChatDisqualified) {
      outcome = { won: false, score: 0 };
      detailsHtml = `<p class="form-error">¡Descalificado por abusar del quick chat! Bombot ha cerrado el micrófono tras 63 interrupciones.</p>${detailsHtml}`;
    }
    if (ui.closed) return;

    const summary = env.finishContest({ competition, level, glob, score: outcome.score, won: outcome.won });
    const rewardLines = [];
    if (summary.firstWin) rewardLines.push(`<li>Primera victoria: +${level.rewards.pycoins} PyCoins y +${level.rewards.globets} Globets.</li>`);
    else if (summary.coins) rewardLines.push(`<li>Premio de la jornada: +${summary.coins} PyCoins.</li>`);
    if (summary.learnedXp) rewardLines.push(`<li>${escapeHtml(glob.name)} gana +${summary.learnedXp} XP.</li>`);
    summary.unlocked.forEach((item) => rewardLines.push(`<li>Producto desbloqueado: <strong>${escapeHtml(item.name)}</strong></li>`));
    if (summary.firstGlobWin && !summary.firstWin) rewardLines.push(`<li>Primera victoria de ${escapeHtml(glob.name)} en este nivel. Tu cuenta ya cobró este premio con otro Glob.</li>`);
    if (outcome.won && levelIndex < COMPETITION_LEVELS.length - 1 && summary.firstGlobWin) rewardLines.push(`<li>Nuevo nivel disponible para ${escapeHtml(glob.name)}: ${COMPETITION_LEVELS[levelIndex + 1].label}.</li>`);

    const choice = await showScreen(ui, `
      <div class="result-banner ${outcome.won ? 'is-win' : 'is-loss'}"><span>${outcome.won ? '★' : '·'}</span><div><h3>${outcome.won ? '¡Victoria!' : 'Esta vez no ha podido ser'}</h3><small>Mejor marca de ${escapeHtml(glob.name)}: ${summary.globBest ?? summary.bestScore}${summary.bestScore > summary.previousBest ? ' (¡nuevo récord de la cuenta!)' : ''}</small></div></div>
      ${detailsHtml}
      ${bombotSays(bombotVerdict(glob, outcome.won, summary.firstWin ? '' : ''))}
      ${rewardLines.length ? `<ul class="reward-list">${rewardLines.join('')}</ul>` : ''}`,
    [{ id: 'again', label: 'Repetir' }, { id: 'back', label: 'Volver', primary: false }]);
    if (choice !== 'again') break;
    if (!canPerform(glob)) {
      env.bombot(`${glob.name} necesita descansar antes de otra prueba.`);
      break;
    }
  }
  ui.close();
}

export { getSpecies };
