import balloonGrounded from './assets/rhythm/balloon-grounded.svg';
import { buildRhythmNotes, capJudgement, TRICKS, getTrickLevel, getTrickMastery } from './tricks.js';
import { ASSETS, ITEM_CATALOG } from './game-data.js';
import { SOUNDTRACK, SOUNDTRACK_GROUP, TRACK_UNLOCKS, getTrackDuration, isTrackUnlocked } from './soundtrack-data.js';
import { getProgressCounts } from './game-state.js';
import { SOUNDTRACK_FILES } from './soundtrack-files.js';
import { MUSIC_REJECTION_MESSAGES, analyzeMusic, checkMusicFile, checkMusicUrl } from './audio-check.js';
import { pauseMusic, resumeMusic } from './music.js';
import { canJumpRope } from './world-data.js';
import {
  clamp,
  drawGlobSprite,
  escapeHtml,
  openOverlay,
  setupCanvas,
  showScreen,
  startLoop,
} from './ui-kit.js';

const JUMP_LEAD = 0.12; // El Glob debe estar en el aire cuando la cuerda toca el suelo.
const JUMP_DURATION = 0.5;
const VIDEO_REJECTION = 'Eso es un vídeo. La Cuerda Rítmica solo admite archivos de música.';

// Carga el archivo sin reproducirlo para saber si tiene imagen (vídeo) o solo sonido.
// Funciona aunque el servidor no deje analizar el audio. Devuelve 'audio', 'video' o 'error'.
function probeMedia(source) {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    let finished = false;
    const finish = (result) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      video.removeAttribute('src');
      video.load();
      resolve(result);
    };
    const timer = setTimeout(() => finish('error'), 12000);
    video.addEventListener('loadedmetadata', () => finish(video.videoWidth > 0 || video.videoHeight > 0 ? 'video' : 'audio'), { once: true });
    video.addEventListener('error', () => finish('error'), { once: true });
    video.src = source;
  });
}

// Reproduce un MP3 o una URL. Sin crossOrigin para que también suenen servidores sin CORS.
const MAX_CUSTOM_SECONDS = 150;

function createElementPlayer(source, bpm, offsetSeconds, durationHint) {
  const audio = new Audio();
  audio.preload = 'auto';
  audio.src = source;
  const beat = 60 / bpm;
  const duration = Math.min(durationHint || 120, MAX_CUSTOM_SECONDS);
  const beatTimes = [];
  for (let time = offsetSeconds; time < duration; time += beat) beatTimes.push(time);
  const leadIn = 3 * beat;
  let startedAt = 0;
  let started = false;
  let playing = false;
  let failed = false;
  let ended = false;
  let timer = null;
  audio.addEventListener('playing', () => { playing = true; });
  audio.addEventListener('ended', () => { ended = true; });
  audio.addEventListener('error', () => { failed = true; });
  return {
    start() {
      startedAt = performance.now();
      started = true;
      // El audio empieza tras tres pulsos de cuenta atrás.
      timer = setTimeout(() => audio.play().catch(() => { failed = true; }), leadIn * 1000);
    },
    // Mientras suena, el reloj es el propio audio para no perder la sincronía.
    getTime: () => {
      if (playing && !audio.paused) return audio.currentTime;
      if (playing) return audio.currentTime;
      return started ? Math.min(0, (performance.now() - startedAt) / 1000 - leadIn) : -leadIn;
    },
    // Duración real cuando el navegador ya la conoce (útil con URL que no se pudieron analizar).
    getDuration: () => (Number.isFinite(audio.duration) ? Math.min(audio.duration, MAX_CUSTOM_SECONDS) : null),
    hasFailed: () => failed,
    hasEnded: () => ended || (playing && audio.currentTime >= MAX_CUSTOM_SECONDS),
    beatTimes,
    duration,
    stop: () => {
      clearTimeout(timer);
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    },
    pause: () => audio.pause(),
    resume: () => audio.play(),
  };
}

function getBestRope(state) {
  const ropes = ITEM_CATALOG.filter((item) => item.category === 'rope' && (state.inventory[item.id] ?? 0) > 0);
  return ropes.sort((a, b) => b.tier - a.tier)[0] ?? null;
}

async function loadAudioBuffer(arrayBuffer) {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  const context = new AudioContextClass();
  try {
    return await context.decodeAudioData(arrayBuffer);
  } finally {
    context.close().catch(() => {});
  }
}

export async function startRhythm(env) {
  const glob = env.getGlob();
  const rope = getBestRope(env.state);
  if (!canJumpRope(glob)) env.bombot(`${glob.name} pesa tanto que no puede saltar la cuerda. Puedes intentarlo… pero no despegará del suelo.`);
  if (!rope) {
    env.bombot('Necesitas una cuerda en tu mochila para jugar a la Cuerda Rítmica. Hay una en el supermercado.');
    return;
  }
  // A pantalla completa, pero aquí sí se puede cortar la canción y salir en cualquier momento.
  const ui = openOverlay({ title: 'Cuerda Rítmica', eyebrow: 'Minijuego', onClosed: env.onClosed, fullscreen: true });
  const windowBonus = Math.min(0.05, (rope.tier - 1) * 0.004);

  const selectTrack = () => new Promise((resolve) => {
    ui.resetScreen();
    const counts = getProgressCounts(env.state);
    ui.body.innerHTML = `
      <div class="bombot-says"><img src="${ASSETS.bombot}" alt="" /><div><strong>Bombot</strong><p>${escapeHtml(glob.name)} saltará con ${escapeHtml(rope.name)}. Pulsa Espacio, toca la pantalla o usa el botón justo antes de que la cuerda toque el suelo. Con una cuerda mejor, el margen es mayor.</p></div></div>
      <div class="trick-summary">${TRICKS.map((trick) => {
        const level = Math.min(getTrickLevel(glob, trick.id), getTrickMastery(glob));
        return `<span class="${level >= getTrickMastery(glob) ? 'is-mastered' : ''}">${trick.icon} ${escapeHtml(trick.name)} ${level}/${getTrickMastery(glob)}</span>`;
      }).join('')}</div>
      <p class="game-tip">Las notas especiales van ligadas a trucos. Sin dominarlos, nunca pasan de «Bien». Los trucos se enseñan en casa, en «Trucos».</p>
      <h3 class="game-subtitle">${escapeHtml(SOUNDTRACK_GROUP.name)}</h3>
      <div class="song-list">${SOUNDTRACK.map((song) => isTrackUnlocked(song.id, counts)
        ? `<button type="button" class="song-card" data-song="${song.id}"><strong>${escapeHtml(song.name)}</strong><small>${song.bpm} BPM · ${escapeHtml(song.description)}</small></button>`
        : `<button type="button" class="song-card is-locked" disabled><strong>🔒 ${escapeHtml(song.name)}</strong><small>${escapeHtml(TRACK_UNLOCKS[song.id]?.text ?? 'Bloqueada')}</small></button>`).join('')}</div>
      <h3 class="game-subtitle">Tu propia música</h3>
      <div class="custom-music">
        <label>Archivo de música <input type="file" accept="audio/*,.mp3,.ogg,.wav,.m4a,.aac,.flac,.opus" data-music-file /></label>
        <label>o dirección URL de un archivo de audio <input type="url" placeholder="https://…/cancion.mp3" data-music-url /></label>
        <div class="custom-row">
          <label>BPM <input type="number" min="60" max="180" placeholder="Auto" data-music-bpm /></label>
          <label>Desfase (ms) <input type="number" min="0" max="2000" value="0" data-music-offset /></label>
        </div>
        <p class="game-tip">Solo se admiten canciones: el juego rechaza los vídeos, la voz hablada y los audios sin un ritmo claro. Las páginas como YouTube o Spotify no sirven; hace falta el enlace directo a un archivo de audio. Si el servidor no deja comprobarlo, descarga la canción y súbela como archivo.</p>
        <button type="button" class="primary-button" data-custom-start>Jugar con mi música</button>
        <p class="form-error" data-music-error hidden></p>
      </div>`;
    ui.body.querySelectorAll('[data-song]').forEach((button) => {
      button.addEventListener('click', () => {
        const song = SOUNDTRACK.find((candidate) => candidate.id === button.dataset.song);
        resolve({ kind: 'soundtrack', source: SOUNDTRACK_FILES[song.id], bpm: song.bpm, offset: 0, duration: getTrackDuration(song), name: song.name });
      });
    });
    const errorLabel = ui.body.querySelector('[data-music-error]');
    const showError = (text) => { errorLabel.textContent = text; errorLabel.hidden = false; };
    ui.body.querySelector('[data-custom-start]').addEventListener('click', async (event) => {
      const button = event.currentTarget;
      const file = ui.body.querySelector('[data-music-file]').files?.[0];
      const url = ui.body.querySelector('[data-music-url]').value.trim();
      const manualBpm = Number(ui.body.querySelector('[data-music-bpm]').value);
      const manualOffset = Number(ui.body.querySelector('[data-music-offset]').value || 0) / 1000;
      if (!file && !url) {
        showError('Elige un archivo de música o escribe una dirección URL.');
        return;
      }
      const setStatus = (text) => { button.textContent = text; };
      button.disabled = true;
      errorLabel.hidden = true;
      let source = null;
      let createdBlob = false;
      try {
        let arrayBuffer = null;
        setStatus('Comprobando el archivo…');
        if (file) {
          const fileCheck = checkMusicFile(file);
          if (!fileCheck.ok) throw new Error(fileCheck.message);
          source = URL.createObjectURL(file);
          createdBlob = true;
          arrayBuffer = await file.arrayBuffer();
        } else {
          const urlCheck = checkMusicUrl(url);
          if (!urlCheck.ok) throw new Error(urlCheck.message);
          source = url;
          let contentType = '';
          try {
            const response = await fetch(url, { mode: 'cors' });
            if (response.ok) {
              contentType = response.headers.get('content-type') ?? '';
              arrayBuffer = await response.arrayBuffer();
            }
          } catch (error) {
            arrayBuffer = null;
          }
          if (contentType.startsWith('video/')) throw new Error(VIDEO_REJECTION);
          if (!arrayBuffer) throw new Error('No se puede comprobar que esa dirección sea música: el servidor no lo permite. Descarga la canción y súbela como archivo.');
        }

        // Un vídeo tiene imagen aunque su nombre diga .mp3: se comprueba cargándolo sin reproducirlo.
        const media = await probeMedia(source);
        if (media === 'video') throw new Error(VIDEO_REJECTION);
        if (media !== 'audio') throw new Error('Este navegador no puede reproducir ese audio. Prueba con un archivo .mp3.');

        setStatus('Analizando la canción…');
        let buffer;
        try {
          buffer = await loadAudioBuffer(arrayBuffer);
        } catch (error) {
          throw new Error('El archivo no es un audio válido.');
        }
        const analysis = analyzeMusic(buffer.getChannelData(0), buffer.sampleRate);
        if (!analysis.isMusic) throw new Error(MUSIC_REJECTION_MESSAGES[analysis.verdict] ?? 'Ese audio no parece una canción.');

        let bpm = manualBpm || analysis.bpm;
        while (bpm > 150) bpm /= 2;
        const offset = manualOffset || analysis.offset;
        resolve({ kind: 'custom', source, bpm, offset, duration: buffer.duration, name: file?.name ?? 'Tu música' });
      } catch (error) {
        if (createdBlob && source) URL.revokeObjectURL(source);
        button.disabled = false;
        setStatus('Jugar con mi música');
        showError(error.message || 'No se pudo cargar la música.');
      }
    });
  });

  for (;;) {
    if (ui.closed) return;
    const track = await selectTrack();
    if (ui.closed) return;
    const result = await playRhythm(ui, { glob, rope, track, windowBonus });
    if (ui.closed) return;
    if (!result || result.error) {
      const retry = await showScreen(ui, `<p class="form-error">${escapeHtml(result?.error ?? 'No se pudo iniciar el audio en este navegador.')}</p>`,
        [{ id: 'again', label: 'Elegir otra canción' }, { id: 'back', label: 'Volver', primary: false }]);
      if (retry === 'again') continue;
      break;
    }

    const summary = env.finishRhythm({ glob, accuracy: result.accuracy, beats: result.beats, rope });
    const choice = await showScreen(ui, `
      <div class="result-banner ${result.accuracy >= 60 ? 'is-win' : 'is-loss'}"><span>${'★'.repeat(result.stars)}${'☆'.repeat(3 - result.stars)}</span><div><h3>${result.accuracy >= 60 ? '¡Buen ritmo!' : 'Hay que practicar'}</h3><small>Precisión ${result.accuracy}% · Combo máximo ${result.maxCombo}</small></div></div>
      <ul class="reward-list">
        <li>Perfectos: ${result.perfect} · Buenos: ${result.good} · Justos: ${result.ok} · Fallos: ${result.miss}</li>
        ${result.special?.total ? `<li>Notas especiales superadas: ${result.special.hit} de ${result.special.total}</li>` : ''}
        <li>${summary.coins ? `+${summary.coins} PyCoins` : 'Has completado el límite de recompensas de hoy'}</li>
        <li>${escapeHtml(glob.name)} gana +${summary.learnedXp} XP de salto.</li>
      </ul>`,
    [{ id: 'again', label: 'Elegir otra canción' }, { id: 'back', label: 'Volver', primary: false }]);
    if (choice !== 'again') break;
  }
  ui.close();
}

function playRhythm(ui, { glob, rope, track, windowBonus }) {
  return new Promise((resolve) => {
    ui.resetScreen();
    ui.body.innerHTML = `
      <div class="game-hud"><span data-hud="combo">Combo 0</span><span data-hud="score">Precisión 100%</span></div>
      <div class="game-canvas-wrap"><canvas aria-label="Cuerda rítmica"></canvas></div>
      <button type="button" class="primary-button game-big-button" data-jump>↑ Saltar <small>(Espacio)</small></button>
      <p class="game-tip" data-hud="tip">Prepárate… La cuerda tocará el suelo en cada pulso.</p>
      <p class="note-legend"><span class="note-dot is-double"></span>Doble: salta dos veces <span class="note-dot is-hold"></span>Larga: mantén pulsado <span class="note-dot is-fake"></span>Falsa: no saltes</p>`;
    const canvas = ui.body.querySelector('canvas');
    const comboLabel = ui.body.querySelector('[data-hud="combo"]');
    const accuracyLabel = ui.body.querySelector('[data-hud="score"]');
    const { context: c, size, dispose } = setupCanvas(canvas, 0.62, 280, 380);
    ui.onDispose(dispose);

    let player;
    try {
      pauseMusic();
      player = createElementPlayer(track.source, track.bpm, track.offset, track.duration);
      player.start();
    } catch (error) {
      resolve({ error: 'No se pudo iniciar el audio en este navegador.' });
      return;
    }
    ui.onDispose(() => {
      player.stop();
      resumeMusic();
      if (track.kind === 'custom' && track.source.startsWith('blob:')) URL.revokeObjectURL(track.source);
    });

    const rhythmGlob = glob.speciesId === 'white' && (glob.evolution ?? 0) === 0
      ? { ...glob, artOverride: balloonGrounded }
      : glob;
    // Notas: normales, dobles (dos saltos), largas (mantener) y falsas (no saltar).
    let beats = buildRhythmNotes(player.beatTimes, track.bpm, track.name ?? track.source);
    const beatLength = 60 / track.bpm;
    const jumpCooldown = Math.min(JUMP_DURATION * 0.6, beatLength * 0.35);
    let durationTrimmed = false;
    const tally = { perfect: 0, good: 0, ok: 0, miss: 0 };
    const special = { hit: 0, total: 0 };
    let combo = 0;
    let maxCombo = 0;
    let jumpStart = -10;
    let spinStart = -10;
    let holding = null;
    let flash = '';
    let flashTimer = 0;
    let finished = false;
    const windows = { perfect: 0.07 + windowBonus, good: 0.14 + windowBonus, ok: 0.22 + windowBonus };
    const isSpecial = (beat) => beat.type !== 'normal' && beat.type !== 'double-tail';

    const judge = (kind, beat = null, label = null) => {
      tally[kind] += 1;
      if (kind === 'miss') combo = 0;
      else combo += 1;
      maxCombo = Math.max(maxCombo, combo);
      if (beat) beat.result = kind;
      if (beat && isSpecial(beat)) {
        special.total += 1;
        if (kind !== 'miss') special.hit += 1;
      }
      flash = label ?? { perfect: '¡Perfecto!', good: '¡Bien!', ok: 'Justo', miss: 'Fallo' }[kind];
      flashTimer = 0.6;
      comboLabel.textContent = `Combo ${combo}`;
      const judged = tally.perfect + tally.good + tally.ok + tally.miss;
      const weighted = tally.perfect + tally.good * 0.7 + tally.ok * 0.4;
      accuracyLabel.textContent = `Precisión ${Math.round((weighted / judged) * 100)}%`;
    };

    const press = () => {
      if (finished || holding) return;
      // Nuclear Glob pesa demasiado: lo intenta, pero no despega del suelo.
      if (!canJumpRope(glob)) {
        flash = '¡Pesa demasiado para saltar!';
        flashTimer = 0.6;
        return;
      }
      const now = player.getTime();
      const candidate = beats.find((beat) => !beat.judged && Math.abs(now - (beat.time - JUMP_LEAD)) <= windows.ok);
      if (!candidate) {
        if (now - jumpStart >= jumpCooldown) jumpStart = now;
        return;
      }
      if (now - jumpStart < jumpCooldown && candidate.type !== 'double-tail') return;
      candidate.judged = true;
      // Nota falsa: la cuerda no baja, así que saltar es un fallo.
      if (candidate.type === 'fake') {
        jumpStart = now;
        judge('miss', candidate, '¡Era falsa!');
        return;
      }
      const delta = Math.abs(now - (candidate.time - JUMP_LEAD));
      const kind = capJudgement(delta <= windows.perfect ? 'perfect' : delta <= windows.good ? 'good' : 'ok', glob, candidate.type);
      // Nota larga: el Glob se agacha y hay que mantener hasta el final de la barra.
      if (candidate.type === 'hold') {
        holding = { beat: candidate, kind };
        flash = '¡Mantén!';
        flashTimer = 0.5;
        return;
      }
      jumpStart = now;
      if (candidate.type === 'double-tail') spinStart = now;
      judge(kind, candidate);
    };

    const release = () => {
      if (!holding || finished) return;
      const now = player.getTime();
      const { beat, kind } = holding;
      holding = null;
      if (now >= beat.holdEnd - JUMP_LEAD - windows.good) judge(kind, beat);
      else judge('miss', beat, 'Soltaste antes');
    };

    const jumpButton = ui.body.querySelector('[data-jump]');
    jumpButton.addEventListener('pointerdown', (event) => { event.preventDefault(); press(); });
    jumpButton.addEventListener('pointerup', release);
    jumpButton.addEventListener('pointerleave', release);
    jumpButton.addEventListener('pointercancel', release);
    // Con el teclado, el botón se activa con Espacio: eso ya lo gestiona onKey.
    jumpButton.addEventListener('click', (event) => { if (event.detail === 0) event.preventDefault(); });
    canvas.addEventListener('pointerdown', press);
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
    const isJumpKey = (event) => event.code === 'Space' || event.code === 'ArrowUp';
    const onKey = (event) => {
      if (!isJumpKey(event)) return;
      event.preventDefault();
      if (!event.repeat) press();
    };
    const onKeyUp = (event) => {
      if (!isJumpKey(event)) return;
      event.preventDefault();
      release();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKeyUp);
    ui.onDispose(() => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKeyUp);
    });

    const noteColor = { normal: '#fffefa', double: '#f4cf4f', 'double-tail': '#f4cf4f', hold: '#6cc6ff', fake: '#ff5a5a' };

    const draw = (now) => {
      const { width, height } = size;
      const gradient = c.createLinearGradient(0, 0, 0, height);
      gradient.addColorStop(0, '#2b2d42');
      gradient.addColorStop(1, '#5b3e8c');
      c.fillStyle = gradient;
      c.fillRect(0, 0, width, height);
      const groundY = height - 64;
      c.fillStyle = '#f8df7f';
      c.fillRect(0, groundY, width, height - groundY);
      c.fillStyle = '#1f2128';
      c.fillRect(0, groundY, width, 3);

      // Cuerda: toca el suelo en cada nota real. En las falsas no baja.
      const ground = beats.filter((beat) => beat.type !== 'fake');
      const nextIndex = ground.findIndex((beat) => beat.time > now);
      const next = ground[nextIndex];
      const previous = ground[nextIndex - 1];
      let phase = 0;
      if (next && (previous || now >= next.time - beatLength)) {
        const start = previous ? previous.time : next.time - beatLength;
        phase = clamp((now - start) / (next.time - start), 0, 1);
      }
      const cx = width / 2;
      const ropeHeight = Math.sin(phase * Math.PI) * (height - 130);
      c.strokeStyle = '#ff6575';
      c.lineWidth = 6;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(cx - 150, groundY - 6);
      c.bezierCurveTo(cx - 120, groundY - 6 - ropeHeight * 1.2, cx + 120, groundY - 6 - ropeHeight * 1.2, cx + 150, groundY - 6);
      c.stroke();
      c.fillStyle = '#fffefa';
      c.fillRect(cx - 158, groundY - 22, 14, 24);
      c.fillRect(cx + 144, groundY - 22, 14, 24);

      // Glob: salta, gira en las notas dobles y se agacha en las largas.
      const jumpProgress = clamp((now - jumpStart) / JUMP_DURATION, 0, 1);
      const inAir = !holding && now - jumpStart >= 0 && now - jumpStart <= JUMP_DURATION;
      // La línea Balloon (familia Blanca) va anclada al suelo: no despega, se estira y se estruja tocando tierra.
      const anchored = glob.speciesId === 'white';
      const arc = inAir ? Math.sin(Math.PI * jumpProgress) : 0;
      const lift = anchored ? arc * 14 : arc * 82;
      const airSquash = anchored ? 1 + arc * 0.28 : 1.05;
      const spinProgress = (now - spinStart) / 0.4;
      const rotate = spinProgress >= 0 && spinProgress <= 1 ? spinProgress * Math.PI * 2 : 0;
      drawGlobSprite(c, rhythmGlob, cx, groundY + 6 - lift, 118, { squash: holding ? (anchored ? 0.55 : 0.68) : inAir ? airSquash : 1, rotate });
      if (anchored) {
        // Cuerda de anclaje del globo al suelo.
        c.strokeStyle = 'rgba(255,255,255,.75)';
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(cx + 34, groundY + 2);
        c.quadraticCurveTo(cx + 46, groundY - 20 - lift / 2, cx + 30, groundY - 30 - lift);
        c.stroke();
        c.fillStyle = '#fffefa';
        c.fillRect(cx + 29, groundY - 4, 10, 6);
      }

      // Pista de notas que se acercan a la línea amarilla.
      const lineY = 26;
      const speed = 150;
      c.fillStyle = 'rgba(255,255,255,.15)';
      c.fillRect(24, lineY - 8, width - 48, 16);
      c.fillStyle = '#f4cf4f';
      c.fillRect(cx - 2, lineY - 14, 4, 28);
      const limit = width / 2 - 20;
      beats.forEach((beat) => {
        const dx = (beat.time - now) * speed;
        // Barra de la nota larga: desde su inicio hasta su final.
        if (beat.type === 'hold') {
          const endDx = Math.min(limit, (beat.holdEnd - now) * speed);
          const startDx = Math.max(-limit, dx);
          const active = holding?.beat === beat;
          if (endDx > -limit && startDx < limit && (!beat.judged || active || endDx > 0) && beat.result !== 'miss') {
            c.fillStyle = active ? 'rgba(108,198,255,.95)' : 'rgba(108,198,255,.55)';
            c.fillRect(cx + Math.max(startDx, active ? 0 : startDx), lineY - 4, Math.max(0, endDx - Math.max(startDx, active ? 0 : startDx)), 8);
          }
        }
        if (Math.abs(dx) > limit || (beat.judged && dx < 0)) return;
        const done = beat.judged && beat.result !== 'miss';
        c.fillStyle = done ? 'rgba(69,191,127,.6)' : noteColor[beat.type] ?? '#fffefa';
        c.beginPath();
        c.arc(cx + dx, lineY, beat.type === 'double-tail' ? 5 : 7, 0, Math.PI * 2);
        c.fill();
        if (beat.type === 'fake' && !beat.judged) {
          c.strokeStyle = '#2b2d42';
          c.lineWidth = 2;
          c.beginPath();
          c.moveTo(cx + dx - 3.5, lineY - 3.5);
          c.lineTo(cx + dx + 3.5, lineY + 3.5);
          c.moveTo(cx + dx + 3.5, lineY - 3.5);
          c.lineTo(cx + dx - 3.5, lineY + 3.5);
          c.stroke();
        }
      });
      if (flashTimer > 0) {
        c.fillStyle = '#fffefa';
        c.font = '800 22px Fredoka, sans-serif';
        c.textAlign = 'center';
        c.fillText(flash, cx, 76);
      }
      const remaining = beats.length ? beats[beats.length - 1].time - now : 0;
      const firstBeat = beats[0]?.time ?? 0;
      if (now < firstBeat - beatLength) {
        c.fillStyle = 'rgba(255,255,255,.9)';
        c.font = '800 54px Fredoka, sans-serif';
        c.textAlign = 'center';
        c.fillText(String(Math.max(1, Math.ceil((firstBeat - beatLength - now) / beatLength))), cx, height / 2);
      }
      return remaining;
    };

    const finishGame = () => {
      finished = true;
      stop();
      player.stop();
      // La precisión se calcula sobre las notas que se han llegado a juzgar.
      const total = tally.perfect + tally.good + tally.ok + tally.miss;
      const weighted = tally.perfect + tally.good * 0.7 + tally.ok * 0.4;
      const accuracy = total ? Math.round((weighted / total) * 100) : 0;
      resolve({ ...tally, accuracy, maxCombo, beats: total, special, stars: accuracy >= 85 ? 3 : accuracy >= 65 ? 2 : accuracy >= 40 ? 1 : 0 });
    };

    const stop = startLoop((dt) => {
      if (finished) return;
      if (flashTimer > 0) flashTimer -= dt;
      if (player.hasFailed?.()) {
        finished = true;
        stop();
        player.stop();
        resolve({ error: 'No se pudo reproducir la música. Prueba con otra dirección o con un archivo MP3.' });
        return;
      }
      // Si la canción es más corta de lo previsto, se quitan las notas que sobran.
      const realDuration = player.getDuration?.();
      if (realDuration && !durationTrimmed) {
        durationTrimmed = true;
        beats = beats.filter((beat) => beat.judged || (beat.holdEnd ?? beat.time) <= realDuration - 0.2);
      }
      const now = player.getTime();
      // Nota larga mantenida hasta el final: cuenta como acierto.
      if (holding && now >= holding.beat.holdEnd - JUMP_LEAD) {
        const { beat, kind } = holding;
        holding = null;
        judge(kind, beat);
      }
      beats.forEach((beat) => {
        if (!beat.judged && now - (beat.time - JUMP_LEAD) > windows.ok) {
          beat.judged = true;
          // Dejar pasar una nota falsa es lo correcto.
          if (beat.type === 'fake') judge(capJudgement('perfect', glob, 'fake'), beat, '¡Finta!');
          else judge('miss', beat);
        }
      });
      const remaining = draw(now);
      const allJudged = beats.length && beats.every((beat) => beat.judged) && !holding;
      if ((allJudged && remaining < -0.6) || (player.hasEnded?.() && tally.perfect + tally.good + tally.ok + tally.miss > 0)) {
        finishGame();
      }
    });
    ui.onDispose(stop);
    void rope;
  });
}
