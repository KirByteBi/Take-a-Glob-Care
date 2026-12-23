// Análisis de audio para la Cuerda Rítmica.
// Decide si un audio es música con un ritmo que se pueda seguir, y estima su tempo.
// Trabaja con las muestras ya decodificadas (Float32Array), así que sirve tanto en el
// navegador como en Node (el generador de la banda sonora lo usa para comprobarse).
//
// Criterios:
// - silent: casi no hay sonido.
// - speech: muchas pausas y ningún pulso que destaque (voz hablada, pódcast…).
// - no-rhythm: hay sonido, pero ningún pulso destaca (ruido, ambiente…).
// - ok: hay un pulso regular que la cuerda puede seguir.

const FRAME_SECONDS = 0.01;
const MAX_SECONDS = 60;
const MIN_BPM = 60;
const MAX_BPM = 180;
// Umbrales calibrados con la banda sonora (claridad 0,17–0,72) y con voz, ruido y
// ambiente sintéticos (claridad 0,03–0,05).
// - La claridad es lo que mejor separa la música del ruido y de la voz.
// - Una regularidad muy alta salva a la música muy uniforme (todos los tiempos iguales),
//   que puede tener poca claridad aunque su pulso sea evidente.
export const MIN_CLARITY = 0.1;
export const STEADY_PERIODICITY = 0.5;
export const SPEECH_PAUSES = 0.2;
export const SPEECH_CLARITY = 0.12;
export const SPEECH_PERIODICITY = 0.45;

export const MUSIC_REJECTION_MESSAGES = {
  silent: 'El audio está vacío o casi no se oye. Elige una canción.',
  speech: 'Parece voz hablada, no música. La Cuerda Rítmica solo admite canciones con ritmo.',
  'no-rhythm': 'No se distingue un ritmo que seguir. Elige una canción con un pulso claro.',
  'too-short': 'El audio es demasiado corto. Elige una canción de al menos 15 segundos.',
};

function percentile(sorted, fraction) {
  if (!sorted.length) return 0;
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.floor(sorted.length * fraction)))];
}

// Energía (RMS) cada 10 ms de los primeros 60 segundos.
function frameEnergies(samples, sampleRate) {
  const hop = Math.max(1, Math.round(sampleRate * FRAME_SECONDS));
  const limit = Math.min(samples.length, Math.round(sampleRate * MAX_SECONDS));
  const energies = new Float32Array(Math.floor(limit / hop));
  for (let frame = 0; frame < energies.length; frame += 1) {
    let sum = 0;
    const start = frame * hop;
    for (let i = start; i < start + hop; i += 1) sum += samples[i] * samples[i];
    energies[frame] = Math.sqrt(sum / hop);
  }
  return energies;
}

// Fuerza de los ataques (onsets): subidas de energía en escala logarítmica,
// restando la media local para que cuenten los golpes y no el volumen general.
function onsetStrength(energies) {
  const logEnergy = Array.from(energies, (value) => Math.log1p(value * 1000));
  const flux = logEnergy.map((value, index) => Math.max(0, value - (logEnergy[index - 1] ?? value)));
  const window = 25;
  const result = new Float32Array(flux.length);
  let running = 0;
  for (let i = 0; i < flux.length; i += 1) {
    running += flux[i];
    if (i >= window) running -= flux[i - window];
    const mean = running / Math.min(i + 1, window);
    result[i] = Math.max(0, flux[i] - mean);
  }
  return result;
}

function autocorrelation(signal, lag) {
  let sum = 0;
  for (let i = lag; i < signal.length; i += 1) sum += signal[i] * signal[i - lag];
  return sum;
}

export function analyzeMusic(samples, sampleRate) {
  const seconds = samples.length / sampleRate;
  const energies = frameEnergies(samples, sampleRate);
  const sortedEnergy = Array.from(energies).sort((a, b) => a - b);
  const loud = percentile(sortedEnergy, 0.9);
  const rms = Math.sqrt(energies.reduce((sum, value) => sum + value * value, 0) / Math.max(1, energies.length));

  // Pausas: tramos casi en silencio comparados con las partes fuertes del audio.
  const pauseThreshold = loud * 0.1;
  const pauseRatio = energies.reduce((count, value) => count + (value < pauseThreshold ? 1 : 0), 0) / Math.max(1, energies.length);

  // Regularidad del pulso: autocorrelación de los ataques entre 60 y 180 BPM.
  const onsets = onsetStrength(energies);
  const zeroLag = autocorrelation(onsets, 0) || 1;
  const framesPerMinute = 60 / FRAME_SECONDS;
  const minLag = Math.round(framesPerMinute / MAX_BPM);
  const maxLag = Math.round(framesPerMinute / MIN_BPM);
  const scores = [];
  let best = { lag: minLag, score: -Infinity };
  for (let lag = minLag; lag <= maxLag; lag += 1) {
    const score = autocorrelation(onsets, lag) / zeroLag;
    scores.push(score);
    if (score > best.score) best = { lag, score };
  }
  const sortedScores = [...scores].sort((a, b) => a - b);
  // periodicity: cuánto se parece el audio a sí mismo un pulso después (0 = nada, 1 = idéntico).
  // Es alta en cualquier música con un pulso estable, incluso si todos los tiempos suenan igual.
  // clarity: cuánto destaca ese pulso sobre los demás (solo informativo).
  const periodicity = best.score;
  const clarity = best.score - percentile(sortedScores, 0.5);

  let bpm = framesPerMinute / best.lag;
  while (bpm > 150) bpm /= 2;
  while (bpm < 70) bpm *= 2;
  bpm = Math.round(bpm);

  const peakOnset = Math.max(0, ...Array.from(onsets.slice(0, 600)));
  const firstOnset = Array.from(onsets).findIndex((value) => value > peakOnset * 0.5);
  const offset = Math.max(0, firstOnset) * FRAME_SECONDS;

  let verdict = 'ok';
  if (seconds < 15) verdict = 'too-short';
  else if (rms < 0.003 || loud < 0.01) verdict = 'silent';
  else if (pauseRatio > SPEECH_PAUSES && clarity < SPEECH_CLARITY && periodicity < SPEECH_PERIODICITY) verdict = 'speech';
  else if (clarity < MIN_CLARITY && periodicity < STEADY_PERIODICITY) verdict = 'no-rhythm';

  return {
    verdict,
    isMusic: verdict === 'ok',
    bpm,
    offset,
    periodicity: Number(periodicity.toFixed(3)),
    clarity: Number(clarity.toFixed(3)),
    pauseRatio: Number(pauseRatio.toFixed(3)),
    rms: Number(rms.toFixed(4)),
    seconds: Number(seconds.toFixed(1)),
  };
}

// Comprobaciones previas de una dirección URL, antes de descargar nada.
const PAGE_HOSTS = ['youtube.com', 'youtu.be', 'tiktok.com', 'spotify.com', 'instagram.com', 'twitch.tv', 'vimeo.com', 'soundcloud.com', 'facebook.com', 'x.com', 'twitter.com', 'dailymotion.com'];
export const AUDIO_EXTENSIONS = ['mp3', 'ogg', 'oga', 'wav', 'm4a', 'aac', 'flac', 'opus', 'weba'];
const VIDEO_EXTENSIONS = ['mp4', 'webm', 'mov', 'mkv', 'avi', 'wmv', 'flv', 'm4v', '3gp', 'mpg', 'mpeg', 'm3u8', 'ts'];

export function checkMusicUrl(rawUrl) {
  let url;
  try {
    url = new URL(rawUrl);
  } catch (error) {
    return { ok: false, message: 'La dirección no es válida.' };
  }
  if (!['http:', 'https:'].includes(url.protocol)) return { ok: false, message: 'La dirección debe empezar por http:// o https://.' };
  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  if (PAGE_HOSTS.some((page) => host === page || host.endsWith(`.${page}`))) {
    return { ok: false, message: 'Ese enlace es una página de vídeo o de música, no un archivo de audio. Usa el enlace directo a un archivo (por ejemplo, .mp3) o sube el MP3.' };
  }
  const extension = url.pathname.toLowerCase().split('.').pop();
  if (VIDEO_EXTENSIONS.includes(extension)) return { ok: false, message: 'Ese enlace es un vídeo. La Cuerda Rítmica solo admite archivos de música.' };
  return { ok: true };
}

export function checkMusicFile(file) {
  const extension = file.name.toLowerCase().split('.').pop();
  if (file.type.startsWith('video/') || VIDEO_EXTENSIONS.includes(extension)) {
    return { ok: false, message: 'Ese archivo es un vídeo. La Cuerda Rítmica solo admite archivos de música.' };
  }
  if (!file.type.startsWith('audio/') && !AUDIO_EXTENSIONS.includes(extension)) {
    return { ok: false, message: 'Ese archivo no es de audio. Elige un archivo de música como un .mp3.' };
  }
  return { ok: true };
}
