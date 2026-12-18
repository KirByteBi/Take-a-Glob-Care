const asset = (path) => new URL(path, import.meta.url).href;

export const ASSETS = {
  bombot: asset('../Recursos/Bombot/WorkBombot_REWAMP.png'),
  currencies: {
    pycoins: asset('../Recursos/Currencies/PyCoin.png'),
    globets: asset('../Recursos/Currencies/Globet.png'),
    pyckets: asset('../Recursos/Currencies/Pycket.png'),
    duckpass: asset('../Recursos/Currencies/DuckPass.png'),
  },
};

export const SPECIES = [
  {
    id: 'green',
    name: 'Glob Verde',
    shortName: 'Verde',
    color: '#31d878',
    ink: '#0b603d',
    art: asset('../Recursos/Green/Rewmped_Green_SK-EVO1.png'),
    forms: [
      asset('../Recursos/Green/Rewmped_Green_SK-EVO1.png'),
      asset('../Recursos/Green/Rewmped_Green_SK-EVO2.png'),
      asset('../Recursos/Green/Rewmped_Green_SK-EVO3.png'),
      asset('../Recursos/Green/Rewmped_Green_SK-EVO4.png'),
    ],
    artFilter: '',
    trait: 'Bondadoso',
    tagline: 'Paciente, noble y muy cariñoso.',
    description: 'Un compañero equilibrado que disfruta de los mimos y aprende a tu ritmo.',
    secondaryTraits: ['curioso', 'tranquilo', 'juguetón', 'soñador'],
    adoptionCost: 260,
  },
  {
    id: 'red',
    name: 'Glob Rojo',
    shortName: 'Rojo',
    color: '#ff6575',
    ink: '#7c2131',
    art: asset('../Recursos/Red/Rewmped_Red_SK-EVO1.png'),
    forms: [
      asset('../Recursos/Red/Rewmped_Red_SK-EVO1.png'),
      asset('../Recursos/Red/Rewmped_Red_SK-EVO2.png'),
      asset('../Recursos/Red/Rewmped_Red_SK-EVO3.png'),
    ],
    artFilter: '',
    trait: 'Competitivo',
    tagline: 'Enérgico, valiente y siempre listo.',
    description: 'Convierte cada juego en un reto y celebra cada pequeña victoria contigo.',
    secondaryTraits: ['atrevido', 'impaciente', 'leal', 'travieso'],
    adoptionCost: 300,
  },
  {
    id: 'yellow',
    name: 'Glob Amarillo',
    shortName: 'Amarillo',
    color: '#ffd64a',
    ink: '#705400',
    art: asset('../Recursos/Green/Rewmped_Green_SK-EVO1.png'),
    forms: [asset('../Recursos/Green/Rewmped_Green_SK-EVO1.png')],
    artFilter: 'hue-rotate(280deg) saturate(1.45) brightness(1.08)',
    trait: 'Entusiasta',
    tagline: 'Luminoso, curioso y muy expresivo.',
    description: 'Siempre encuentra algo interesante y contagia sus ganas de descubrir el mundo.',
    secondaryTraits: ['alegre', 'inquieto', 'sociable', 'despistado'],
    adoptionCost: 280,
    provisional: true,
  },
  {
    id: 'black',
    name: 'Glob Negro',
    shortName: 'Negro',
    color: '#55515f',
    ink: '#17151b',
    art: asset('../Recursos/BlackRewamp (SKIN)/BlackRewamp1.png'),
    forms: [
      asset('../Recursos/BlackRewamp (SKIN)/BlackRewamp1.png'),
      asset('../Recursos/BlackRewamp (SKIN)/BlackRewamp2.png'),
      asset('../Recursos/BlackRewamp (SKIN)/BlackRewamp3.png'),
      asset('../Recursos/BlackRewamp (SKIN)/BlackRewamp4.png'),
    ],
    artFilter: '',
    trait: 'Reservado',
    tagline: 'Observador, independiente y fiel.',
    description: 'Necesita tiempo para abrirse, pero crea lazos profundos con quien se gana su confianza.',
    secondaryTraits: ['observador', 'sereno', 'misterioso', 'cauteloso'],
    adoptionCost: 340,
  },
];

export const NEEDS = [
  { id: 'food', label: 'Comida', icon: '🍎', color: '#ff9d5c' },
  { id: 'water', label: 'Agua', icon: '💧', color: '#52b9e9' },
  { id: 'clean', label: 'Limpieza', icon: '✨', color: '#9a87ed' },
  { id: 'fun', label: 'Diversión', icon: '⚽', color: '#f3c64e' },
  { id: 'friendship', label: 'Amistad', icon: '♥', color: '#f06f91' },
];

export const CARE_ACTIONS = [
  {
    id: 'feed',
    label: 'Dar de comer',
    shortLabel: 'Comida',
    icon: '🍎',
    cost: 4,
    changes: { food: 26, friendship: 1 },
    reaction: '¡Qué rico! Justo lo que necesitaba.',
  },
  {
    id: 'water',
    label: 'Poner agua fresca',
    shortLabel: 'Agua',
    icon: '💧',
    cost: 0,
    changes: { water: 30 },
    reaction: '¡Glup, glup! Mucho mejor.',
  },
  {
    id: 'bath',
    label: 'Dar un baño',
    shortLabel: 'Baño',
    icon: '🫧',
    cost: 6,
    changes: { clean: 34, fun: 3, friendship: 1 },
    reaction: '¡Burbujas! Ha quedado reluciente.',
  },
];

export const PERSONALITY_REACTIONS = {
  green: {
    happy: 'se acurruca feliz a tu lado',
    neutral: 'te mira con mucha atención',
    low: 'se acerca buscando un poco de cuidado',
  },
  red: {
    happy: 'da un salto orgulloso',
    neutral: 'espera impaciente el próximo juego',
    low: 'protesta bajito para llamar tu atención',
  },
  yellow: {
    happy: 'rebota de alegría',
    neutral: 'mira todo con curiosidad',
    low: 'pierde un poco de su brillo habitual',
  },
  black: {
    happy: 'se queda cerca de ti en silencio',
    neutral: 'te observa desde su rincón favorito',
    low: 'se aparta para descansar a solas',
  },
};

export function getSpecies(id) {
  return SPECIES.find((species) => species.id === id) ?? SPECIES[0];
}
