import { getSpecies } from './game-data.js';

// Trucos de la Cuerda Rítmica. Se enseñan en casa dibujando un gesto con el ratón o el dedo,
// y cada uno corresponde a un tipo de nota especial de las canciones.
export const TRICKS = [
  {
    id: 'spin',
    name: 'Giro doble',
    gesture: 'circle',
    gestureText: 'Dibuja un círculo',
    note: 'double',
    noteText: 'Notas dobles (amarillas): dos saltos muy rápidos seguidos.',
    icon: '⟳',
  },
  {
    id: 'crouch',
    name: 'Agachada',
    gesture: 'down',
    gestureText: 'Desliza hacia abajo',
    note: 'hold',
    noteText: 'Notas largas (azules): mantén pulsado hasta que termine la barra.',
    icon: '⇣',
  },
  {
    id: 'dodge',
    name: 'Finta',
    gesture: 'zigzag',
    gestureText: 'Haz un zigzag de 4 trazos',
    note: 'fake',
    noteText: 'Notas falsas (rojas): la cuerda no baja; si saltas, fallas.',
    icon: '≷',
  },
];

// Repeticiones para dominar un truco y repeticiones que cuentan al día por truco.
export const TRICK_MASTERY = 5;
export const DAILY_TRICK_PRACTICE = 3;

export function getTrick(id) {
  return TRICKS.find((trick) => trick.id === id) ?? null;
}

export function getTrickForNote(note) {
  return TRICKS.find((trick) => trick.note === note) ?? null;
}

// La familia Marrón aprende despacio: necesita más repeticiones.
export function getTrickMastery(glob) {
  return getSpecies(glob.speciesId).trainingStyle === 'repetition' ? 7 : TRICK_MASTERY;
}

export function getTrickLevel(glob, id) {
  return Math.max(0, Number(glob?.tricks?.[id] ?? 0));
}

export function isTrickMastered(glob, id) {
  return getTrickLevel(glob, id) >= getTrickMastery(glob);
}

// Registra una repetición correcta del gesto. Devuelve el progreso del truco.
export function practiceTrick(glob, id, today = new Date().toISOString().slice(0, 10)) {
  const trick = getTrick(id);
  if (!trick) return { ok: false, reason: 'unknown' };
  glob.tricks = { spin: 0, crouch: 0, dodge: 0, ...(glob.tricks ?? {}) };
  if (glob.trickDay?.date !== today) glob.trickDay = { date: today };
  const mastery = getTrickMastery(glob);
  const before = glob.tricks[id];
  if (before >= mastery) return { ok: true, level: before, mastery, mastered: true, justMastered: false, capped: false };
  const doneToday = glob.trickDay[id] ?? 0;
  if (doneToday >= DAILY_TRICK_PRACTICE) return { ok: false, reason: 'capped', level: before, mastery, mastered: false, capped: true };
  glob.tricks[id] = before + 1;
  glob.trickDay[id] = doneToday + 1;
  const mastered = glob.tricks[id] >= mastery;
  return { ok: true, level: glob.tricks[id], mastery, mastered, justMastered: mastered, capped: false };
}

// Reconoce el gesto dibujado: 'circle', 'down', 'zigzag' o null.
// points: [{ x, y }] en píxeles de pantalla (y crece hacia abajo).
export function recognizeGesture(points) {
  if (!Array.isArray(points) || points.length < 6) return null;
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  const width = Math.max(...xs) - Math.min(...xs);
  const height = Math.max(...ys) - Math.min(...ys);
  const size = Math.max(width, height);
  if (size < 40) return null;
  const first = points[0];
  const last = points[points.length - 1];

  // Círculo: el trazo da casi una vuelta completa alrededor de su centro y acaba cerca del inicio.
  const centerX = xs.reduce((sum, value) => sum + value, 0) / xs.length;
  const centerY = ys.reduce((sum, value) => sum + value, 0) / ys.length;
  let turned = 0;
  let previousAngle = Math.atan2(first.y - centerY, first.x - centerX);
  for (let index = 1; index < points.length; index += 1) {
    const angle = Math.atan2(points[index].y - centerY, points[index].x - centerX);
    let delta = angle - previousAngle;
    if (delta > Math.PI) delta -= Math.PI * 2;
    if (delta < -Math.PI) delta += Math.PI * 2;
    turned += delta;
    previousAngle = angle;
  }
  const closed = Math.hypot(last.x - first.x, last.y - first.y) <= size * 0.5;
  const round = width > 0 && height > 0 && Math.min(width, height) / size >= 0.45;
  if (Math.abs(turned) >= Math.PI * 1.6 && closed && round) return 'circle';

  // Zigzag: al menos tres cambios de dirección de izquierda a derecha, más ancho que alto.
  const threshold = Math.max(10, width * 0.18);
  let direction = 0;
  let anchor = first.x;
  let reversals = 0;
  points.forEach((point) => {
    const moved = point.x - anchor;
    if (direction >= 0 && moved <= -threshold) {
      if (direction > 0) reversals += 1;
      direction = -1;
      anchor = point.x;
    } else if (direction <= 0 && moved >= threshold) {
      if (direction < 0) reversals += 1;
      direction = 1;
      anchor = point.x;
    } else if ((direction > 0 && point.x > anchor) || (direction < 0 && point.x < anchor)) {
      anchor = point.x;
    }
  });
  if (reversals >= 3 && width >= height * 0.8) return 'zigzag';

  // Hacia abajo: casi todo el recorrido es vertical y termina más abajo de donde empezó.
  const dy = last.y - first.y;
  if (dy >= height * 0.8 && height >= 50 && width <= height * 0.5) return 'down';
  return null;
}

// Generador pseudoaleatorio reproducible: la misma canción tiene siempre las mismas notas.
function seededRandom(seedText) {
  let seed = 2166136261;
  for (const char of String(seedText)) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619) >>> 0;
  return () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let value = seed;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

// Cuantas más pulsaciones por minuto, más notas especiales.
export function getSpecialNoteRate(bpm) {
  if (bpm < 100) return 0.12;
  if (bpm < 125) return 0.18;
  return 0.24;
}

// Convierte los tiempos de pulso en notas: normales, dobles, largas o falsas.
// Las especiales empiezan después del pulso 8, nunca van seguidas y la última siempre es normal.
export function buildRhythmNotes(beatTimes, bpm, seedText = 'glob') {
  const random = seededRandom(`${seedText}:${bpm}`);
  const beatLength = 60 / bpm;
  const rate = getSpecialNoteRate(bpm);
  const types = ['double', 'hold', 'fake'];
  const notes = [];
  let previousSpecial = false;
  for (let index = 0; index < beatTimes.length; index += 1) {
    const time = beatTimes[index];
    let type = 'normal';
    const eligible = index >= 8 && index < beatTimes.length - 2 && !previousSpecial;
    if (eligible && random() < rate) type = types[Math.floor(random() * types.length)];
    previousSpecial = type !== 'normal';
    // La nota larga dura hasta el pulso siguiente, que queda dentro de ella.
    const holdEnd = type === 'hold' ? beatTimes[index + 1] ?? time + beatLength : null;
    notes.push({ time, type, judged: false, result: null, holdEnd });
    if (type === 'hold') index += 1;
    // La nota doble añade un segundo salto a medio pulso.
    if (type === 'double') notes.push({ time: time + beatLength / 2, type: 'double-tail', judged: false, result: null, holdEnd: null });
  }
  return notes;
}

// Sin dominar el truco, una nota especial nunca pasa de «Bien».
export function capJudgement(kind, glob, noteType) {
  const baseType = noteType === 'double-tail' ? 'double' : noteType;
  const trick = getTrickForNote(baseType);
  if (!trick || isTrickMastered(glob, trick.id)) return kind;
  return kind === 'perfect' ? 'good' : kind;
}
