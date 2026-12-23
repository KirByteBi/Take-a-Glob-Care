// Genera la banda sonora de Take a Glob Care en MP3 (Recursos/Soundtracks).
// Uso: npm run soundtracks
//
// Todo el audio se sintetiza aquí: no hay muestras grabadas. Los instrumentos imitan
// de forma sencilla un piano, cuerdas, flauta, trompas, arpa, pizzicato y timbales.
// Los datos de cada canción (tempo, compás, compases) están en src/soundtrack-data.js.

const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const lamejs = require('lamejs');

const RATE = 44100;
const KBPS = 96;
const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'Recursos', 'Soundtracks');

/* ------------------------------------------------------------------ */
/* Utilidades                                                          */
/* ------------------------------------------------------------------ */

function mulberry32(seed) {
  return function random() {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seedFrom(text) {
  let hash = 2166136261;
  for (const char of text) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const midiToHz = (midi) => 440 * 2 ** ((midi - 69) / 12);
const pick = (rng, list) => list[Math.floor(rng() * list.length)];

// Tabla de seno para osciladores rápidos.
const TABLE_SIZE = 8192;
const SINE = new Float32Array(TABLE_SIZE + 1);
for (let i = 0; i <= TABLE_SIZE; i += 1) SINE[i] = Math.sin((2 * Math.PI * i) / TABLE_SIZE);
function sine(phase) {
  const position = (phase - Math.floor(phase)) * TABLE_SIZE;
  const index = position | 0;
  return SINE[index] + (SINE[index + 1] - SINE[index]) * (position - index);
}

/* ------------------------------------------------------------------ */
/* Instrumentos                                                        */
/* ------------------------------------------------------------------ */

// Instrumentos de cuerda percutida o pulsada: cada armónico se apaga solo.
const STRUCK = {
  piano: { partials: 10, ampExp: 1.4, tauBase: 1.6, tauMin: 0.35, tauMax: 3.2, hDecay: 0.35, inharm: 0.0003, attack: 0.004, damper: 0.05, gain: 0.32 },
  harp: { partials: 6, ampExp: 2.0, tauBase: 1.3, tauMin: 0.4, tauMax: 2.6, hDecay: 0.6, inharm: 0.0001, attack: 0.003, damper: 0.6, gain: 0.3 },
  pizz: { partials: 6, ampExp: 1.6, tauBase: 0.22, tauMin: 0.12, tauMax: 0.35, hDecay: 0.8, inharm: 0.0002, attack: 0.002, damper: 0.05, gain: 0.42 },
};

function addStruck(buffer, preset, midi, start, duration, velocity) {
  const p = STRUCK[preset];
  const frequency = midiToHz(midi);
  const tau = clamp(p.tauBase * Math.sqrt(220 / frequency), p.tauMin, p.tauMax);
  const startSample = Math.round(start * RATE);
  const noteEnd = Math.round(duration * RATE);
  const length = Math.min(Math.round((duration + p.damper * 4) * RATE), Math.round(tau * 5 * RATE));
  const partials = [];
  for (let n = 1; n <= p.partials; n += 1) {
    const f = frequency * n * Math.sqrt(1 + p.inharm * n * n);
    if (f > RATE * 0.45) break;
    partials.push({ step: f / RATE, amp: 1 / n ** p.ampExp, decay: Math.exp(-(1 + (n - 1) * p.hDecay) / (tau * RATE)), phase: 0, level: 1 });
  }
  const attackSamples = Math.max(1, Math.round(p.attack * RATE));
  const damperFactor = Math.exp(-1 / (p.damper * RATE));
  let damper = 1;
  const end = Math.min(length, buffer.length - startSample);
  for (let i = 0; i < end; i += 1) {
    let sample = 0;
    for (const partial of partials) {
      sample += partial.amp * partial.level * sine(partial.phase);
      partial.phase += partial.step;
      partial.level *= partial.decay;
    }
    if (i > noteEnd) damper *= damperFactor;
    const attack = i < attackSamples ? i / attackSamples : 1;
    buffer[startSample + i] += sample * attack * damper * velocity * p.gain;
  }
}

// Instrumentos de sonido sostenido: cuerdas, flauta y trompas.
const SUSTAINED = {
  strings: { voices: [-7, 0, 7], amps: [1, 0.55, 0.38, 0.27, 0.2, 0.15, 0.11, 0.08], vibRate: 5.2, vibDepth: 0.0035, vibDelay: 0.3, attack: 0.22, release: 0.35, gain: 0.07, breath: 0 },
  violin: { voices: [-4, 4], amps: [1, 0.6, 0.45, 0.32, 0.24, 0.17, 0.12, 0.08], vibRate: 5.6, vibDepth: 0.0045, vibDelay: 0.15, attack: 0.05, release: 0.14, gain: 0.13, breath: 0 },
  staccato: { voices: [-5, 5], amps: [1, 0.55, 0.38, 0.26, 0.18, 0.12], vibRate: 0, vibDepth: 0, vibDelay: 0, attack: 0.012, release: 0.06, gain: 0.12, breath: 0 },
  flute: { voices: [0], amps: [1, 0.32, 0.12, 0.05], vibRate: 5, vibDepth: 0.004, vibDelay: 0.12, attack: 0.05, release: 0.1, gain: 0.26, breath: 0.035 },
  horn: { voices: [-4, 4], amps: [1, 0.72, 0.52, 0.36, 0.24, 0.14], vibRate: 4.5, vibDepth: 0.002, vibDelay: 0.25, attack: 0.07, release: 0.2, gain: 0.13, breath: 0, bright: true },
};

function addSustained(buffer, preset, midi, start, duration, velocity, rng) {
  const p = SUSTAINED[preset];
  const frequency = midiToHz(midi);
  const startSample = Math.round(start * RATE);
  const holdSamples = Math.round(duration * RATE);
  const releaseSamples = Math.round(p.release * RATE);
  const attackSamples = Math.max(1, Math.round(p.attack * RATE));
  const length = Math.min(holdSamples + releaseSamples, buffer.length - startSample);
  const oscillators = [];
  for (const cents of p.voices) {
    const base = frequency * 2 ** (cents / 1200);
    p.amps.forEach((amp, index) => {
      const f = base * (index + 1);
      if (f < RATE * 0.45) oscillators.push({ step: f / RATE, amp: amp / p.voices.length, index, phase: rng() });
    });
  }
  const vibStep = p.vibRate / RATE;
  let vibPhase = rng();
  let noise = 0;
  for (let i = 0; i < length; i += 1) {
    let envelope;
    if (i < attackSamples) envelope = i / attackSamples;
    else if (i < holdSamples) envelope = 1;
    else envelope = Math.max(0, 1 - (i - holdSamples) / releaseSamples);
    const t = i / RATE;
    const vibAmount = p.vibDepth ? p.vibDepth * clamp((t - p.vibDelay) / 0.3, 0, 1) : 0;
    const vibrato = 1 + vibAmount * sine(vibPhase);
    vibPhase += vibStep;
    let sample = 0;
    for (const osc of oscillators) {
      const brightness = p.bright && osc.index > 1 ? envelope ** 1.5 : 1;
      sample += osc.amp * brightness * sine(osc.phase);
      osc.phase += osc.step * vibrato;
    }
    if (p.breath) {
      noise = noise * 0.9 + (rng() * 2 - 1) * 0.1;
      sample += noise * p.breath * 3;
    }
    buffer[startSample + i] += sample * envelope * velocity * p.gain;
  }
}

// Caja de marcha (tambor militar de orquesta): ruido breve con un poco de tono.
function addSnare(buffer, start, velocity, rng) {
  const startSample = Math.round(start * RATE);
  const length = Math.min(Math.round(0.18 * RATE), buffer.length - startSample);
  let low = 0;
  let phase = 0;
  for (let i = 0; i < length; i += 1) {
    const t = i / RATE;
    const noise = rng() * 2 - 1;
    low = low * 0.6 + noise * 0.4;
    const rattle = (noise - low) * Math.exp(-t / 0.06);
    const body = sine(phase) * Math.exp(-t / 0.03);
    phase += 190 / RATE;
    buffer[startSample + i] += (rattle * 0.55 + body * 0.35) * velocity * 0.4;
  }
}

function addTimpani(buffer, midi, start, velocity, rng) {
  const frequency = midiToHz(midi);
  const startSample = Math.round(start * RATE);
  const length = Math.min(Math.round(1.6 * RATE), buffer.length - startSample);
  const ratios = [1, 1.5, 1.98, 2.44];
  const amps = [1, 0.5, 0.25, 0.1];
  const phases = ratios.map(() => 0);
  for (let i = 0; i < length; i += 1) {
    const t = i / RATE;
    const pitchDrop = 1 + 0.03 * Math.exp(-t / 0.05);
    let sample = 0;
    ratios.forEach((ratio, index) => {
      sample += amps[index] * Math.exp(-t / (0.6 / (1 + index * 0.6))) * sine(phases[index]);
      phases[index] += (frequency * ratio * pitchDrop) / RATE;
    });
    if (t < 0.015) sample += (rng() * 2 - 1) * 0.4 * (1 - t / 0.015);
    const attack = Math.min(1, i / 40);
    buffer[startSample + i] += sample * attack * velocity * 0.32;
  }
}

/* ------------------------------------------------------------------ */
/* Armonía y melodía                                                   */
/* ------------------------------------------------------------------ */

const SCALES = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10] };

const PROGRESSIONS = {
  major: {
    A: [0, 5, 3, 4, 0, 5, 1, 4],
    A2: [0, 5, 3, 4, 3, 1, 4, 0],
    B: [3, 4, 2, 5, 3, 0, 1, 4],
    C: [5, 3, 0, 4, 5, 3, 1, 4],
  },
  minor: {
    A: [0, 5, 3, 4, 0, 5, 3, 4],
    A2: [0, 5, 3, 4, 0, 3, 4, 0],
    B: [5, 2, 3, 4, 5, 2, 6, 4],
    C: [3, 0, 5, 4, 3, 0, 1, 4],
  },
};

const PATTERNS = {
  4: [[1, 1, 1, 1], [1.5, 0.5, 1, 1], [0.5, 0.5, 1, 1, 1], [2, 1, 1], [1, 0.5, 0.5, 2], [1, 1, 2], [0.5, 0.5, 0.5, 0.5, 1, 1]],
  3: [[1, 1, 1], [2, 1], [1.5, 0.5, 1], [1, 0.5, 0.5, 1], [1, 2]],
};
const CADENCES = { 4: [[2, 2], [4], [3, 1]], 3: [[3], [2, 1]] };

function degreeToMidi(song, degree, chordRoot) {
  const scale = SCALES[song.mode];
  const octave = Math.floor(degree / 7);
  const index = ((degree % 7) + 7) % 7;
  let midi = song.key + octave * 12 + scale[index];
  // En menor, sobre el acorde de dominante se usa la sensible (séptimo grado elevado).
  if (song.mode === 'minor' && index === 6 && ((chordRoot % 7) + 7) % 7 === 4) midi += 1;
  return midi;
}

function chordMidis(song, chordRoot, octaveShift) {
  const notes = [chordRoot, chordRoot + 2, chordRoot + 4].map((degree) => degreeToMidi(song, degree, chordRoot) + octaveShift * 12);
  if (song.mode === 'minor' && ((chordRoot % 7) + 7) % 7 === 4) notes[1] += 1;
  return notes;
}

function nearestChordTone(chordRoot, position, low, high, rng) {
  const candidates = [];
  for (let degree = low; degree <= high; degree += 1) {
    const relative = (((degree - chordRoot) % 7) + 7) % 7;
    if (relative === 0 || relative === 2 || relative === 4) candidates.push(degree);
  }
  candidates.sort((a, b) => Math.abs(a - position) - Math.abs(b - position) + (rng() - 0.5) * 0.8);
  return candidates[0] ?? position;
}

// Genera una frase de 8 compases. reuseBars: compases que se copian de otra frase (el motivo).
function makePhrase({ song, rng, chords, startBar, low, high, reuse = null, reuseBars = 0, cadence }) {
  const meter = song.meter;
  const notes = [];
  const bars = [];
  let position = Math.round((low + high) / 2);
  for (let bar = 0; bar < chords.length; bar += 1) {
    const chordRoot = chords[bar];
    if (reuse && bar < reuseBars) {
      reuse.bars[bar].forEach((note) => notes.push({ ...note, start: note.start - reuse.startBar * meter + startBar * meter }));
      bars.push(reuse.bars[bar]);
      position = reuse.bars[bar].at(-1)?.degree ?? position;
      continue;
    }
    const isLast = bar === chords.length - 1;
    const pattern = isLast ? pick(rng, CADENCES[meter]) : pick(rng, PATTERNS[meter]);
    const barNotes = [];
    let beat = 0;
    pattern.forEach((length, index) => {
      const strong = beat === 0 || (meter === 4 && beat === 2);
      if (isLast && index === pattern.length - 1) {
        position = cadence === 'tonic'
          ? Math.round(position / 7) * 7
          : nearestChordTone(chordRoot, position, low, high, rng);
      } else if (strong) {
        position = nearestChordTone(chordRoot, position + (rng() < 0.5 ? -1 : 1), low, high, rng);
      } else {
        const direction = position >= high - 1 ? -1 : position <= low + 1 ? 1 : rng() < 0.5 ? -1 : 1;
        position = clamp(position + direction * (rng() < 0.8 ? 1 : 2), low, high);
      }
      barNotes.push({ degree: position, chordRoot, start: (startBar + bar) * meter + beat, duration: length });
      beat += length;
    });
    notes.push(...barNotes);
    bars.push(barNotes);
  }
  return { notes, bars, startBar };
}

function compose(song) {
  const rng = mulberry32(seedFrom(song.theme));
  const progressions = PROGRESSIONS[song.mode];
  const sections = [];
  let bar = 0;
  let firstA = null;
  let secondA = null;
  song.form.forEach((name, index) => {
    const isFinal = index === song.form.length - 1;
    let chords = [...progressions[name === 'A3' ? 'A2' : name]];
    // Las canciones en bucle terminan en la dominante para enlazar con el principio.
    if (isFinal && song.loop) chords[chords.length - 1] = 4;
    let phrase;
    const low = name === 'B' || name === 'C' ? 2 : 0;
    const high = name === 'B' || name === 'C' ? 12 : 10;
    const cadence = isFinal && song.loop ? 'chord' : chords.at(-1) === 0 ? 'tonic' : 'chord';
    if (name === 'A') {
      phrase = makePhrase({ song, rng, chords, startBar: bar, low, high, cadence });
      firstA = phrase;
    } else if (name === 'A2') {
      phrase = makePhrase({ song, rng, chords, startBar: bar, low, high, reuse: firstA, reuseBars: 2, cadence });
      secondA = phrase;
    } else if (name === 'A3') {
      // Repetición del A2 (estribillo), con su final propio si la canción es un bucle.
      phrase = makePhrase({ song, rng, chords, startBar: bar, low, high, reuse: secondA, reuseBars: 6, cadence });
    } else {
      phrase = makePhrase({ song, rng, chords, startBar: bar, low, high, cadence });
    }
    sections.push({ name, chords, startBar: bar, phrase });
    bar += chords.length;
  });
  return sections;
}

/* ------------------------------------------------------------------ */
/* Acompañamientos                                                     */
/* ------------------------------------------------------------------ */

// Cada estilo marca todos los pulsos para que la Cuerda Rítmica tenga un ritmo claro.
function accompany(song, section, events) {
  const meter = song.meter;
  const last = section.chords.length - 1;
  section.chords.forEach((chordRoot, index) => {
    const barStart = (section.startBar + index) * meter;
    const bass = chordMidis(song, chordRoot, -2)[0];
    const chord = chordMidis(song, chordRoot, -1);
    const fifth = chord[2] - 12;
    const add = (instrument, midi, beat, duration, velocity) => events.push({ instrument, midi, start: barStart + beat, duration, velocity });
    switch (song.style) {
      case 'waltz':
        // «Um-pa-pa»: bajo marcado en el 1 y acordes cortos y claros en el 2 y el 3.
        add('piano', bass, 0, 1, 0.9);
        add('pizz', bass, 0, 0.5, 0.6);
        [1, 2].forEach((beat) => chord.forEach((midi) => add('piano', midi, beat, 0.45, 0.48)));
        add('strings', chord[0], 0, meter, 0.18);
        break;
      case 'pizzicato':
        [0, 2].forEach((beat) => add('pizz', bass, beat, 0.5, 0.9));
        [1, 3].forEach((beat) => add('pizz', fifth, beat, 0.5, 0.7));
        [0.5, 1.5, 2.5, 3.5].forEach((beat) => chord.forEach((midi) => add('pizz', midi + 12, beat, 0.3, 0.32)));
        add('strings', chord[0], 0, meter, 0.25);
        break;
      case 'march':
        // Marcha: timbal y bajo en el 1 y el 3; caja y acordes cortos en el 2 y el 4.
        [0, 2].forEach((beat) => add('timpani', bass + 12, beat, 1, beat === 0 ? 0.85 : 0.6));
        [0, 2].forEach((beat) => add('pizz', bass, beat, 0.5, 0.9));
        [1, 3].forEach((beat) => add('snare', 0, beat, 0.2, 0.8));
        if (index === last) [3.5, 3.75].forEach((beat) => add('snare', 0, beat, 0.1, 0.5));
        [1, 3].forEach((beat) => chord.forEach((midi) => add('staccato', midi, beat, 0.3, 0.6)));
        add('strings', chord[1], 0, meter, 0.18);
        break;
      case 'drive':
        [0, 2].forEach((beat) => add('timpani', bass + 12, beat, 1, beat === 0 ? 0.85 : 0.6));
        for (let beat = 0; beat < meter; beat += 1) add('pizz', bass, beat, 0.5, 0.85);
        for (let eighth = 0; eighth < meter * 2; eighth += 1) add('staccato', eighth % 2 ? chord[2] : chord[0], eighth / 2, 0.22, eighth % 2 ? 0.4 : 0.55);
        add('strings', chord[1], 0, meter, 0.28);
        break;
      case 'epic':
        [0, 2].forEach((beat) => add('timpani', bass + 12, beat, 1, beat === 0 ? 0.9 : 0.65));
        if (index === last) [2.5, 2.75, 3, 3.25, 3.5, 3.75].forEach((beat, roll) => add('timpani', bass + 12, beat, 0.25, 0.35 + roll * 0.08));
        for (let beat = 0; beat < meter; beat += 1) add('pizz', bass, beat, 0.5, 0.85);
        chord.forEach((midi) => add('horn', midi, 0, meter, 0.42));
        chord.forEach((midi) => add('strings', midi + 12, 0, meter, 0.3));
        if (section.name === 'B' || section.name === 'C') {
          [...chord, chord[0] + 12, chord[1] + 12, chord[2] + 12, chord[0] + 24, chord[2] + 12].forEach((midi, step) => add('harp', midi, step * 0.5, 0.5, 0.45));
        }
        break;
      case 'harp': {
        [0, 2].forEach((beat) => add('pizz', bass, beat, 0.5, 0.85));
        [1, 3].forEach((beat) => add('pizz', fifth, beat, 0.5, 0.6));
        const arpeggio = [chord[0], chord[1], chord[2], chord[0] + 12, chord[1] + 12, chord[0] + 12, chord[2], chord[1]];
        arpeggio.forEach((midi, step) => add('harp', midi + 12, step * 0.5, 0.5, step % 2 ? 0.38 : 0.5));
        break;
      }
      case 'imperial':
        add('horn', bass + 12, 0, 2, 0.55);
        add('horn', bass + 12, 2, 2, 0.45);
        for (let beat = 0; beat < meter; beat += 1) add('piano', beat % 2 ? chord[1] : chord[0], beat, 1, 0.38);
        add('piano', bass, 0, 2, 0.6);
        add('piano', bass, 2, 2, 0.5);
        chord.forEach((midi) => add('strings', midi, 0, meter, 0.3));
        if (section.name === 'B') {
          [chord[0], chord[1], chord[2], chord[0] + 12, chord[1] + 12, chord[2] + 12, chord[0] + 24, chord[2] + 12].forEach((midi, step) => add('harp', midi + 12, step * 0.5, 0.5, 0.35));
        }
        break;
      case 'humble':
        add('piano', bass, 0, 2, 0.6);
        add('piano', bass, 2, 2, 0.5);
        [1, 3].forEach((beat) => chord.forEach((midi) => add('piano', midi, beat, 0.9, 0.22)));
        break;
      default:
        break;
    }
  });
}

// La versión humilde de la melodía: solo las notas que caen en un pulso, alargadas.
function simplifyMelody(notes) {
  const kept = notes.filter((note) => Number.isInteger(note.start));
  return kept.map((note, index) => ({ ...note, duration: (kept[index + 1]?.start ?? note.start + note.duration) - note.start }));
}

/* ------------------------------------------------------------------ */
/* Efectos y salida                                                    */
/* ------------------------------------------------------------------ */

// Reverberación sencilla (filtros en peine y paso todo) para dar sensación de sala.
function reverb(input, wet) {
  const scale = RATE / 44100;
  const combs = [1116, 1188, 1277, 1356].map((delay) => ({ buffer: new Float32Array(Math.round(delay * scale)), index: 0, filter: 0 }));
  const allpasses = [556, 441].map((delay) => ({ buffer: new Float32Array(Math.round(delay * scale)), index: 0 }));
  const output = new Float32Array(input.length);
  for (let i = 0; i < input.length; i += 1) {
    const dry = input[i];
    let sum = 0;
    for (const comb of combs) {
      const delayed = comb.buffer[comb.index];
      comb.filter = delayed * 0.8 + comb.filter * 0.2;
      comb.buffer[comb.index] = dry * 0.015 + comb.filter * 0.84;
      comb.index = (comb.index + 1) % comb.buffer.length;
      sum += delayed;
    }
    let value = sum;
    for (const allpass of allpasses) {
      const delayed = allpass.buffer[allpass.index];
      allpass.buffer[allpass.index] = value + delayed * 0.5;
      allpass.index = (allpass.index + 1) % allpass.buffer.length;
      value = delayed - value * 0.5;
    }
    output[i] = dry + value * wet * 4;
  }
  return output;
}

function render(song, events) {
  const secondsPerBeat = 60 / song.bpm;
  const length = Math.round(((song.bars * song.meter * 60) / song.bpm) * RATE);
  const tail = Math.round(3 * RATE);
  const buffer = new Float32Array(length + tail);
  const rng = mulberry32(seedFrom(`${song.id}-sound`));
  for (const event of events) {
    const start = event.start * secondsPerBeat;
    const duration = event.duration * secondsPerBeat;
    if (event.instrument === 'timpani') addTimpani(buffer, event.midi, start, event.velocity, rng);
    else if (event.instrument === 'snare') addSnare(buffer, start, event.velocity, rng);
    else if (STRUCK[event.instrument]) addStruck(buffer, event.instrument, event.midi, start, duration, event.velocity);
    else addSustained(buffer, event.instrument, event.midi, start, duration, event.velocity, rng);
  }

  let result;
  if (song.loop) {
    // Bucle sin cortes: la cola del final se suma al principio y la reverberación se
    // calcula sobre dos vueltas seguidas, quedándonos con la segunda.
    const loop = buffer.slice(0, length);
    for (let i = 0; i < tail; i += 1) loop[i % length] += buffer[length + i];
    const twice = new Float32Array(length * 2);
    twice.set(loop, 0);
    twice.set(loop, length);
    result = reverb(twice, song.reverb).slice(length);
  } else {
    result = reverb(buffer.slice(0, length + Math.round(2.5 * RATE)), song.reverb);
  }

  let peak = 0;
  for (const value of result) peak = Math.max(peak, Math.abs(value));
  const gain = peak > 0 ? 0.89 / peak : 1;
  for (let i = 0; i < result.length; i += 1) result[i] = Math.tanh(result[i] * gain * 1.1) / Math.tanh(1.1);
  return result;
}

function encodeMp3(samples) {
  const encoder = new lamejs.Mp3Encoder(1, RATE, KBPS);
  const pcm = new Int16Array(samples.length);
  for (let i = 0; i < samples.length; i += 1) pcm[i] = Math.round(clamp(samples[i], -1, 1) * 32767);
  const parts = [];
  for (let i = 0; i < pcm.length; i += 1152) {
    const chunk = encoder.encodeBuffer(pcm.subarray(i, i + 1152));
    if (chunk.length) parts.push(Buffer.from(chunk));
  }
  const end = encoder.flush();
  if (end.length) parts.push(Buffer.from(end));
  return Buffer.concat(parts);
}

/* ------------------------------------------------------------------ */
/* Arreglos de cada canción                                            */
/* ------------------------------------------------------------------ */

// key: tónica en MIDI (60 = do central). theme: semilla de la melodía (Imperio y Humilde comparten).
const ARRANGEMENTS = {
  'gelatina-pop': { key: 60, mode: 'major', theme: 'gelatina-pop', form: ['A', 'A2', 'B', 'A3'], style: 'waltz', melody: 'piano', melodyOctave: 1, reverb: 0.14 },
  'paseo-pegajoso': { key: 65, mode: 'major', theme: 'paseo-pegajoso', form: ['A', 'A2', 'B', 'A3'], style: 'pizzicato', melody: 'flute', melodyOctave: 0, reverb: 0.16 },
  'pasitos-competitivos': { key: 67, mode: 'major', theme: 'pasitos-competitivos', form: ['A', 'A2', 'B', 'A3'], style: 'march', melody: 'violin', melodyOctave: 0, reverb: 0.12 },
  'competicion-cometaria': { key: 62, mode: 'minor', theme: 'competicion-cometaria', form: ['A', 'A2', 'B', 'A3'], style: 'drive', melody: 'violin', melodyOctave: 0, reverb: 0.14 },
  'podio-astrales': { key: 58, mode: 'major', theme: 'podio-astrales', form: ['A', 'A2', 'B', 'C', 'A3'], style: 'epic', melody: 'horn', melodyOctave: 0, reverb: 0.2 },
  'hora-glob-juego': { key: 57, mode: 'major', theme: 'hora-glob-juego', form: ['A', 'A2', 'B', 'A3'], style: 'harp', melody: 'flute', melodyOctave: 1, reverb: 0.18 },
  'imperio-glob': { key: 62, mode: 'major', theme: 'tema-de-casa', form: ['A', 'A2', 'B', 'A3'], style: 'imperial', melody: 'piano', melodyOctave: 0, doubleMelody: 'violin', reverb: 0.22 },
  'glob-humilde': { key: 62, mode: 'major', theme: 'tema-de-casa', form: ['A', 'A2', 'B', 'A3'], style: 'humble', melody: 'piano', melodyOctave: 0, simple: true, reverb: 0.2 },
};

async function main() {
  const { SOUNDTRACK } = await import(pathToFileURL(path.join(ROOT, 'src', 'soundtrack-data.js')).href);
  const { analyzeMusic } = await import(pathToFileURL(path.join(ROOT, 'src', 'audio-check.js')).href);
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const only = process.argv[2];
  const report = [];

  for (const track of SOUNDTRACK) {
    if (only && track.id !== only) continue;
    const arrangement = ARRANGEMENTS[track.id];
    if (!arrangement) throw new Error(`Falta el arreglo de ${track.id}`);
    const song = { ...track, ...arrangement };
    const formBars = song.form.length * 8;
    if (formBars !== song.bars) throw new Error(`${track.id}: la forma tiene ${formBars} compases y los datos dicen ${song.bars}`);

    const started = Date.now();
    const sections = compose(song);
    const events = [];
    sections.forEach((section) => {
      accompany(song, section, events);
      const melody = song.simple ? simplifyMelody(section.phrase.notes) : section.phrase.notes;
      melody.forEach((note) => {
        const midi = degreeToMidi(song, note.degree, note.chordRoot) + song.melodyOctave * 12;
        events.push({ instrument: song.melody, midi, start: note.start, duration: note.duration, velocity: song.simple ? 0.75 : 0.9 });
        if (song.doubleMelody && section.name !== 'A') events.push({ instrument: song.doubleMelody, midi: midi + 12, start: note.start, duration: note.duration, velocity: 0.45 });
      });
    });

    const samples = render(song, events);
    const mp3 = encodeMp3(samples);
    fs.writeFileSync(path.join(OUT_DIR, track.file), mp3);
    const check = analyzeMusic(samples, RATE);
    report.push({ id: track.id, seconds: (samples.length / RATE).toFixed(1), kb: Math.round(mp3.length / 1024), notes: events.length, verdict: check.verdict, bpmDetected: check.bpm, bpm: track.bpm, periodicity: check.periodicity, clarity: check.clarity, pauses: check.pauseRatio, ms: Date.now() - started });
  }

  report.forEach((row) => console.log(JSON.stringify(row)));
  const failed = report.filter((row) => row.verdict !== 'ok');
  console.log(failed.length ? `AVISO: ${failed.length} canciones no pasan el filtro de música` : 'BANDA SONORA OK');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
