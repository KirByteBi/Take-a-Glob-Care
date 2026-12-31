// Banda sonora de Take a Glob Care.
// Los archivos MP3 se generan con `npm run soundtracks` (scripts/generate-soundtracks.cjs)
// y se guardan en Recursos/Soundtracks. Si se sustituye un archivo por otra versión,
// hay que mantener el nombre, el tempo (bpm) y el compás para que la Cuerda Rítmica siga el ritmo.
//
// meter: pulsos por compás. bars: número de compases. El primer pulso suena en el segundo 0.
// loop: la canción está preparada para repetirse sin cortes como música de fondo.

export const SOUNDTRACK_GROUP = { name: 'Banda sonora', nameEn: 'Soundtrack' };

export const SOUNDTRACK = [
  {
    id: 'gelatina-pop',
    file: 'gelatina-pop.mp3',
    name: 'Gelatina Pop',
    nameEn: 'Jelly Pop',
    bpm: 96,
    meter: 3,
    bars: 32,
    loop: false,
    description: 'Vals de piano alegre y ligero. Ideal para empezar.',
  },
  {
    id: 'paseo-pegajoso',
    file: 'paseo-pegajoso.mp3',
    name: 'Paseo Pegajoso',
    nameEn: 'Sticky Walk',
    bpm: 112,
    meter: 4,
    bars: 32,
    loop: true,
    description: 'Pizzicato y flauta, como un paseo tranquilo. Suena en los paseos.',
  },
  {
    id: 'pasitos-competitivos',
    file: 'pasitos-competitivos.mp3',
    name: 'Pasitos Competitivos',
    nameEn: 'Competitive Steps',
    bpm: 104,
    meter: 4,
    bars: 32,
    loop: true,
    description: 'Marcha suave de cuerdas. Competiciones Novato y Aprendiz.',
  },
  {
    id: 'competicion-cometaria',
    file: 'competicion-cometaria.mp3',
    name: 'Competición Cometaria',
    nameEn: 'Cometary Competition',
    bpm: 124,
    meter: 4,
    bars: 32,
    loop: true,
    description: 'Cuerdas rápidas y timbales. Competiciones Veterano y Maestro.',
  },
  {
    id: 'podio-astrales',
    file: 'podio-astrales.mp3',
    name: 'El podio de los astrales',
    nameEn: 'Astrals Podium',
    bpm: 132,
    meter: 4,
    bars: 40,
    loop: true,
    description: 'Orquestal y épica. Suena en el Campeonato.',
  },
  {
    id: 'hora-glob-juego',
    file: 'hora-glob-juego.mp3',
    name: 'Hora de Glob-juego',
    nameEn: 'Playtime with Glogang',
    bpm: 108,
    meter: 4,
    bars: 32,
    loop: true,
    description: 'Arpa y flauta juguetonas. Suena al jugar en los parques.',
  },
  {
    id: 'imperio-glob',
    file: 'imperio-glob.mp3',
    name: 'Imperio Glob',
    nameEn: 'Glob Empire',
    bpm: 88,
    meter: 4,
    bars: 32,
    loop: true,
    description: 'Tema de casa completo, solemne y cálido. Suena si tus Globs están bien cuidados.',
  },
  {
    id: 'glob-humilde',
    file: 'glob-humilde.mp3',
    name: 'Glob Humilde',
    nameEn: 'Humble Glob',
    bpm: 88,
    meter: 4,
    bars: 32,
    loop: true,
    description: 'Versión sencilla de Imperio Glob, solo con piano. Suena en casa al empezar o si está neutral.',
  },
];

// Desbloqueo de cada canción en la Cuerda Rítmica (de fondo suenan siempre en su sitio).
// «Ganar» cuenta cualquier competición, de cualquier tipo.
export const TRACK_UNLOCKS = {
  'gelatina-pop': { type: 'free' },
  'paseo-pegajoso': { type: 'free' },
  'glob-humilde': { type: 'free' },
  'pasitos-competitivos': { type: 'wins', level: 'novato', amount: 1, text: 'Gana una competición en Novato' },
  'competicion-cometaria': { type: 'wins', level: 'veterano', amount: 1, text: 'Gana una competición en Veterano' },
  'podio-astrales': { type: 'wins', amount: 3, text: 'Gana 3 competiciones' },
  'hora-glob-juego': { type: 'walk', text: 'Sal de paseo una vez' },
  'imperio-glob': { type: 'evolution', text: 'Evoluciona un Glob al máximo (a la forma 3 en las familias de 4 formas)' },
};

// counts: { wins(level?) , walks, reachedForm(speciesId, form) } calculados desde la partida.
export function isTrackUnlocked(trackId, counts) {
  const rule = TRACK_UNLOCKS[trackId] ?? { type: 'free' };
  if (rule.type === 'free') return true;
  if (rule.type === 'wins') return counts.wins(rule.level) >= rule.amount;
  if (rule.type === 'walk') return counts.walks >= 1;
  if (rule.type === 'evolution') return counts.maxEvolutionReached;
  return false;
}

export function getSoundtrack(id) {
  return SOUNDTRACK.find((track) => track.id === id) ?? null;
}

export function getTrackDuration(track) {
  return (track.bars * track.meter * 60) / track.bpm;
}
