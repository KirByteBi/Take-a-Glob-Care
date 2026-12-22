import { ASSETS, ITEM_CATALOG } from './game-data.js';
import { SONGS } from './world-data.js';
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

function midiToFrequency(note) {
  return 440 * 2 ** ((note - 69) / 12);
}

// Sintetiza una canción predeterminada con Web Audio. Devuelve un reloj y una función de parada.
function createBuiltinPlayer(song) {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  const context = new AudioContextClass();
  const beat = 60 / song.bpm;
  const totalBeats = song.bars * 4;
  const leadIn = 3;
  const startAt = context.currentTime + 0.25;
  const master = context.createGain();
  master.gain.value = 0.22;
  master.connect(context.destination);

  let seed = song.id.split('').reduce((sum, char) => sum + char.charCodeAt(0), 7);
  const random = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  const tone = (time, frequency, duration, type, volume) => {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(volume, time + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    oscillator.connect(gain);
    gain.connect(master);
    oscillator.start(time);
    oscillator.stop(time + duration + 0.05);
  };

  const kick = (time) => {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.frequency.setValueAtTime(150, time);
    oscillator.frequency.exponentialRampToValueAtTime(45, time + 0.14);
    gain.gain.setValueAtTime(0.9, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.2);
    oscillator.connect(gain);
    gain.connect(master);
    oscillator.start(time);
    oscillator.stop(time + 0.25);
  };

  const musicStart = startAt + leadIn * beat;
  for (let i = 0; i < totalBeats; i += 1) {
    const time = musicStart + i * beat;
    kick(time);
    if (i % 4 === 0) tone(time, midiToFrequency(song.root - 12 + song.scale[Math.floor(i / 4) % song.scale.length]), beat * 3.6, 'sine', 0.5);
    const degree = song.scale[Math.floor(random() * song.scale.length)];
    tone(time, midiToFrequency(song.root + 12 + degree), beat * 0.45, song.wave, 0.22);
    if (random() > 0.45) tone(time + beat / 2, midiToFrequency(song.root + 12 + song.scale[Math.floor(random() * song.scale.length)]), beat * 0.3, song.wave, 0.16);
  }

  return {
    // Tiempo (s) transcurrido; las pulsaciones de la música empiezan en leadIn * beat.
    getTime: () => context.currentTime - startAt,
    beatTimes: Array.from({ length: totalBeats }, (_, i) => (leadIn + i) * beat),
    duration: (leadIn + totalBeats) * beat + 1,
    stop: () => { context.close().catch(() => {}); },
    pause: () => context.suspend(),
    resume: () => context.resume(),
  };
}

// Detección sencilla de BPM y del primer pulso a partir de la energía de la onda.
function analyzeBuffer(buffer) {
  const data = buffer.getChannelData(0);
  const rate = buffer.sampleRate;
  const hop = Math.floor(rate / 100);
  const energies = [];
  for (let i = 0; i + hop < data.length; i += hop) {
    let sum = 0;
    for (let j = 0; j < hop; j += 1) sum += data[i + j] ** 2;
    energies.push(Math.sqrt(sum / hop));
  }
  const flux = energies.map((value, index) => Math.max(0, value - (energies[index - 1] ?? 0)));
  let best = { bpm: 100, score: -1 };
  for (let bpm = 70; bpm <= 160; bpm += 1) {
    const lag = Math.round((60 / bpm) * 100);
    let score = 0;
    for (let i = lag; i < flux.length; i += 1) score += flux[i] * flux[i - lag];
    if (score > best.score) best = { bpm, score };
  }
  const peak = Math.max(...flux.slice(0, 600), 0);
  const firstOnset = flux.findIndex((value) => value > peak * 0.5);
  return { bpm: best.bpm, offset: Math.max(0, firstOnset) / 100 };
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
  if (!rope) {
    env.bombot('Necesitas una cuerda en tu mochila para jugar a la Cuerda Rítmica. Hay una en el supermercado.');
    return;
  }
  const ui = openOverlay({ title: 'Cuerda Rítmica', eyebrow: 'Minijuego', onClosed: env.onClosed });
  const windowBonus = Math.min(0.05, (rope.tier - 1) * 0.004);

  const selectTrack = () => new Promise((resolve) => {
    ui.resetScreen();
    ui.body.innerHTML = `
      <div class="bombot-says"><img src="${ASSETS.bombot}" alt="" /><div><strong>Bombot</strong><p>${escapeHtml(glob.name)} saltará con ${escapeHtml(rope.name)}. Pulsa Espacio, toca la pantalla o usa el botón justo antes de que la cuerda toque el suelo. Con una cuerda mejor, el margen es mayor.</p></div></div>
      <h3 class="game-subtitle">Canciones del juego</h3>
      <div class="song-list">${SONGS.map((song) => `
        <button type="button" class="song-card" data-song="${song.id}"><strong>${escapeHtml(song.name)}</strong><small>${song.bpm} BPM · ${escapeHtml(song.description)}</small></button>`).join('')}</div>
      <h3 class="game-subtitle">Tu propia música</h3>
      <div class="custom-music">
        <label>Archivo MP3 <input type="file" accept="audio/mpeg,audio/mp3,.mp3" data-music-file /></label>
        <label>o dirección URL <input type="url" placeholder="https://…/cancion.mp3" data-music-url /></label>
        <div class="custom-row">
          <label>BPM <input type="number" min="60" max="180" placeholder="Auto" data-music-bpm /></label>
          <label>Desfase (ms) <input type="number" min="0" max="2000" value="0" data-music-offset /></label>
        </div>
        <p class="game-tip">Si no indicas los BPM, el juego intentará detectarlos. Algunos servidores bloquean las URL externas: en ese caso, indica los BPM a mano o usa un archivo MP3.</p>
        <button type="button" class="primary-button" data-custom-start>Jugar con mi música</button>
        <p class="form-error" data-music-error hidden></p>
      </div>`;
    ui.body.querySelectorAll('[data-song]').forEach((button) => {
      button.addEventListener('click', () => {
        const song = SONGS.find((candidate) => candidate.id === button.dataset.song);
        resolve({ kind: 'builtin', song });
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
        showError('Elige un archivo MP3 o escribe una dirección URL.');
        return;
      }
      button.disabled = true;
      button.textContent = 'Analizando la canción…';
      errorLabel.hidden = true;
      try {
        let source;
        let arrayBuffer = null;
        if (file) {
          arrayBuffer = await file.arrayBuffer();
          source = URL.createObjectURL(file);
        } else {
          if (!/^https?:\/\//i.test(url)) throw new Error('La dirección debe empezar por http:// o https://.');
          source = url;
          try {
            const response = await fetch(url, { mode: 'cors' });
            if (response.ok) arrayBuffer = await response.arrayBuffer();
          } catch (error) {
            arrayBuffer = null;
          }
        }
        let bpm = manualBpm;
        let offset = manualOffset;
        let duration = 0;
        if (arrayBuffer) {
          try {
            const buffer = await loadAudioBuffer(arrayBuffer);
            const analysis = analyzeBuffer(buffer);
            duration = buffer.duration;
            if (!bpm) bpm = analysis.bpm;
            if (!manualOffset) offset = analysis.offset;
          } catch (error) {
            if (!bpm) throw new Error('No se pudo leer el audio. Indica los BPM a mano.');
          }
        }
        if (!bpm) throw new Error('No se pudo detectar el ritmo. Indica los BPM a mano.');
        while (bpm > 150) bpm /= 2;
        resolve({ kind: 'custom', source, bpm, offset, duration, name: file?.name ?? 'Tu música' });
      } catch (error) {
        button.disabled = false;
        button.textContent = 'Jugar con mi música';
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
      <p class="game-tip" data-hud="tip">Prepárate… La cuerda tocará el suelo en cada pulso.</p>`;
    const canvas = ui.body.querySelector('canvas');
    const comboLabel = ui.body.querySelector('[data-hud="combo"]');
    const accuracyLabel = ui.body.querySelector('[data-hud="score"]');
    const { context: c, size, dispose } = setupCanvas(canvas, 0.62, 280, 380);
    ui.onDispose(dispose);

    let player;
    try {
      if (track.kind === 'builtin') {
        player = createBuiltinPlayer(track.song);
      } else {
        player = createElementPlayer(track.source, track.bpm, track.offset, track.duration);
        player.start();
      }
    } catch (error) {
      resolve({ error: 'No se pudo iniciar el audio en este navegador.' });
      return;
    }
    ui.onDispose(() => {
      player.stop();
      if (track.kind === 'custom' && track.source.startsWith('blob:')) URL.revokeObjectURL(track.source);
    });

    let beats = player.beatTimes.map((time) => ({ time, judged: false, result: null }));
    const beatLength = 60 / (track.bpm ?? track.song.bpm);
    let durationTrimmed = false;
    const tally = { perfect: 0, good: 0, ok: 0, miss: 0 };
    let combo = 0;
    let maxCombo = 0;
    let jumpStart = -10;
    let flash = '';
    let flashTimer = 0;
    let finished = false;
    const windows = { perfect: 0.07 + windowBonus, good: 0.14 + windowBonus, ok: 0.22 + windowBonus };

    const judge = (kind) => {
      tally[kind] += 1;
      if (kind === 'miss') combo = 0;
      else combo += 1;
      maxCombo = Math.max(maxCombo, combo);
      flash = { perfect: '¡Perfecto!', good: '¡Bien!', ok: 'Justo', miss: 'Fallo' }[kind];
      flashTimer = 0.6;
      comboLabel.textContent = `Combo ${combo}`;
      const judged = tally.perfect + tally.good + tally.ok + tally.miss;
      const weighted = tally.perfect + tally.good * 0.7 + tally.ok * 0.4;
      accuracyLabel.textContent = `Precisión ${Math.round((weighted / judged) * 100)}%`;
    };

    const press = () => {
      if (finished) return;
      const now = player.getTime();
      if (now - jumpStart < JUMP_DURATION * 0.6) return;
      jumpStart = now;
      const candidate = beats.find((beat) => !beat.judged && Math.abs(now - (beat.time - JUMP_LEAD)) <= windows.ok);
      if (!candidate) return;
      const delta = Math.abs(now - (candidate.time - JUMP_LEAD));
      candidate.judged = true;
      judge(delta <= windows.perfect ? 'perfect' : delta <= windows.good ? 'good' : 'ok');
    };
    ui.body.querySelector('[data-jump]').addEventListener('click', press);
    canvas.addEventListener('pointerdown', press);
    const onKey = (event) => {
      if (event.code === 'Space' || event.code === 'ArrowUp') {
        event.preventDefault();
        press();
      }
    };
    window.addEventListener('keydown', onKey);
    ui.onDispose(() => window.removeEventListener('keydown', onKey));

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

      // Cuerda: sube entre pulso y pulso y toca el suelo justo en cada pulso.
      const nextIndex = beats.findIndex((beat) => beat.time > now);
      const next = beats[nextIndex];
      const previous = beats[nextIndex - 1];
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

      // Glob saltando.
      const jumpProgress = clamp((now - jumpStart) / JUMP_DURATION, 0, 1);
      const inAir = now - jumpStart >= 0 && now - jumpStart <= JUMP_DURATION;
      const lift = inAir ? Math.sin(Math.PI * jumpProgress) * 82 : 0;
      drawGlobSprite(c, glob, cx, groundY + 6 - lift, 118, { squash: inAir ? 1.05 : 1 });

      // Pista de pulsos: marcadores que se acercan.
      const lineY = 26;
      c.fillStyle = 'rgba(255,255,255,.15)';
      c.fillRect(24, lineY - 8, width - 48, 16);
      c.fillStyle = '#f4cf4f';
      c.fillRect(cx - 2, lineY - 14, 4, 28);
      beats.forEach((beat) => {
        const dx = (beat.time - now) * 150;
        if (Math.abs(dx) > width / 2 - 20 || (beat.judged && dx < 0)) return;
        c.fillStyle = beat.judged ? 'rgba(69,191,127,.6)' : '#fffefa';
        c.beginPath();
        c.arc(cx + dx, lineY, 7, 0, Math.PI * 2);
        c.fill();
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
      // La precisión se calcula sobre los pulsos que se han llegado a juzgar.
      const total = tally.perfect + tally.good + tally.ok + tally.miss;
      const weighted = tally.perfect + tally.good * 0.7 + tally.ok * 0.4;
      const accuracy = total ? Math.round((weighted / total) * 100) : 0;
      resolve({ ...tally, accuracy, maxCombo, beats: total, stars: accuracy >= 85 ? 3 : accuracy >= 65 ? 2 : accuracy >= 40 ? 1 : 0 });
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
      // Si la canción es más corta de lo previsto, se quitan los pulsos que sobran.
      const realDuration = player.getDuration?.();
      if (realDuration && !durationTrimmed) {
        durationTrimmed = true;
        beats = beats.filter((beat) => beat.judged || beat.time <= realDuration - 0.2);
      }
      const now = player.getTime();
      beats.forEach((beat) => {
        if (!beat.judged && now - (beat.time - JUMP_LEAD) > windows.ok) {
          beat.judged = true;
          judge('miss');
        }
      });
      const remaining = draw(now);
      const allJudged = beats.length && beats.every((beat) => beat.judged);
      if ((allJudged && remaining < -0.6) || (player.hasEnded?.() && tally.perfect + tally.good + tally.ok + tally.miss > 0)) {
        finishGame();
      }
    });
    ui.onDispose(stop);
    void rope;
  });
}
