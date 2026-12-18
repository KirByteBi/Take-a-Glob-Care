import bombot from '../Recursos/Bombot/WorkBombot_REWAMP.png';
import pycoin from '../Recursos/Currencies/PyCoin.png';
import globet from '../Recursos/Currencies/Globet.png';
import pycket from '../Recursos/Currencies/Pycket.png';
import duckpass from '../Recursos/Currencies/DuckPass.png';
import green1 from '../Recursos/Green/Rewmped_Green_SK-EVO1.png';
import green2 from '../Recursos/Green/Rewmped_Green_SK-EVO2.png';
import green3 from '../Recursos/Green/Rewmped_Green_SK-EVO3.png';
import green4 from '../Recursos/Green/Rewmped_Green_SK-EVO4.png';
import red1 from '../Recursos/Red/Rewmped_Red_SK-EVO1.png';
import red2 from '../Recursos/Red/Rewmped_Red_SK-EVO2.png';
import red3 from '../Recursos/Red/Rewmped_Red_SK-EVO3.png';
import ducky1 from '../Recursos/DuckyRewamp-SKIN/Ducky-Rewamp1.png';
import ducky2 from '../Recursos/DuckyRewamp-SKIN/Ducky-Rewamp2.png';
import ducky3 from '../Recursos/DuckyRewamp-SKIN/Ducky-Rewamp3.png';
import black1 from '../Recursos/BlackRewamp (SKIN)/BlackRewamp1.png';
import black2 from '../Recursos/BlackRewamp (SKIN)/BlackRewamp2.png';
import black3 from '../Recursos/BlackRewamp (SKIN)/BlackRewamp3.png';
import black4 from '../Recursos/BlackRewamp (SKIN)/BlackRewamp4.png';

export const ASSETS = {
  bombot,
  currencies: {
    pycoins: pycoin,
    globets: globet,
    pyckets: pycket,
    duckpass,
  },
};

export const FAMILY_PROFILES = {
  green: {
    trait: 'Equilibrado',
    tagline: 'Tranquilo, sociable y adaptable.',
    description: 'La familia original y la referencia general de los Globs. Se adapta bien a distintas actividades sin especializarse en una sola.',
    secondaryTraits: ['curioso', 'cariñoso', 'juguetón', 'soñador'],
    behavior: { needDecay: { food: 1, water: 1, clean: 1, fun: 1 }, learningRate: 1, friendshipRate: 1, responseBase: 0.94, friendshipResponse: 0.0006 },
  },
  red: {
    trait: 'Enérgico',
    tagline: 'Impulsivo, competitivo y lleno de energía.',
    description: 'Relacionado con el fuego y la energía. Le gusta mantenerse activo y convertir los juegos en retos donde pueda gastar fuerzas.',
    secondaryTraits: ['atrevido', 'impaciente', 'leal', 'travieso'],
    behavior: { needDecay: { food: 1.08, water: 1.12, clean: 1, fun: 1.28 }, learningRate: 1.2, friendshipRate: 1, responseBase: 0.9, friendshipResponse: 0.001 },
  },
  blue: {
    trait: 'Relajado',
    tagline: 'Calmado, despreocupado y poco exigente.',
    description: 'Basado en productos de limpieza como el jabón y el algodón. Prefiere actividades tranquilas y no necesita tanta actividad.',
    secondaryTraits: ['sereno', 'perezoso', 'amable', 'distraído'],
    behavior: { needDecay: { food: 0.95, water: 0.95, clean: 0.85, fun: 0.72 }, learningRate: 0.92, friendshipRate: 1, responseBase: 0.94, friendshipResponse: 0.0005 },
  },
  yellow: {
    trait: 'Despreocupado',
    tagline: 'Tranquilo, relajado y con identidad propia.',
    description: 'Basado en patos y en el dinero. Comparte la calma de la familia Verde, pero expresa su personalidad mediante sus peculiares temas.',
    secondaryTraits: ['alegre', 'afortunado', 'sociable', 'despistado'],
    behavior: { needDecay: { food: 0.96, water: 0.96, clean: 1, fun: 0.8 }, learningRate: 0.96, friendshipRate: 1, responseBase: 0.95, friendshipResponse: 0.0004 },
  },
  gray: {
    trait: 'Serio',
    tagline: 'Reservado, distante y competitivo.',
    description: 'Representa el pasado, el presente y el futuro. Mantiene cierta distancia y afronta las actividades con una actitud más seria.',
    secondaryTraits: ['observador', 'disciplinado', 'cauteloso', 'orgulloso'],
    behavior: { needDecay: { food: 1, water: 1, clean: 0.95, fun: 0.95 }, learningRate: 1.05, friendshipRate: 0.9, responseBase: 0.78, friendshipResponse: 0.0018 },
  },
  black: {
    trait: 'Inestable',
    tagline: 'Impredecible, complicado y difícil de entrenar.',
    description: 'No siempre responde como se espera. Necesita más paciencia y una relación sólida para aprovechar lo que aprende.',
    secondaryTraits: ['cambiante', 'caótico', 'cauteloso', 'excéntrico'],
    behavior: { needDecay: { food: 1.05, water: 1.05, clean: 1.08, fun: 1.05 }, learningRate: 0.72, friendshipRate: 0.82, responseBase: 0.55, friendshipResponse: 0.0035 },
  },
  white: {
    trait: 'Aventurero',
    tagline: 'Activo, inquieto y atraído por el aire.',
    description: 'Basado en globos, helicópteros, cohetes y otras formas de desplazamiento aéreo. Busca constantemente algo que hacer.',
    secondaryTraits: ['audaz', 'inquieto', 'explorador', 'entusiasta'],
    behavior: { needDecay: { food: 1.08, water: 1.08, clean: 1, fun: 1.3 }, learningRate: 1.08, friendshipRate: 1, responseBase: 0.9, friendshipResponse: 0.001 },
  },
  pink: {
    trait: 'Gamer',
    tagline: 'Activo, dinámico y muy entusiasta.',
    description: 'Relacionado con los videojuegos y el mundo gamer. Se implica especialmente en actividades conectadas con su temática.',
    secondaryTraits: ['competitivo', 'estratégico', 'entusiasta', 'persistente'],
    behavior: { needDecay: { food: 1.05, water: 1.05, clean: 1, fun: 1.25 }, learningRate: 1.1, friendshipRate: 1, responseBase: 0.91, friendshipResponse: 0.0009 },
  },
};

export const SPECIES = [
  {
    ...FAMILY_PROFILES.green,
    id: 'green',
    name: 'Glob Verde',
    shortName: 'Verde',
    color: '#31d878',
    ink: '#0b603d',
    art: green1,
    forms: [green1, green2, green3, green4],
    artFilter: '',
    adoptionCost: 260,
  },
  {
    ...FAMILY_PROFILES.red,
    id: 'red',
    name: 'Glob Rojo',
    shortName: 'Rojo',
    color: '#ff6575',
    ink: '#7c2131',
    art: red1,
    forms: [red1, red2, red3],
    artFilter: '',
    adoptionCost: 300,
  },
  {
    ...FAMILY_PROFILES.yellow,
    id: 'yellow',
    name: 'Ducky Glob',
    shortName: 'Ducky',
    color: '#ffd64a',
    ink: '#705400',
    art: ducky1,
    forms: [ducky1, ducky2, ducky3],
    artFilter: '',
    adoptionCost: 280,
  },
  {
    ...FAMILY_PROFILES.black,
    id: 'black',
    name: 'Glob Negro',
    shortName: 'Negro',
    color: '#55515f',
    ink: '#17151b',
    art: black1,
    forms: [black1, black2, black3, black4],
    artFilter: '',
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
    happy: 'descansa a tu lado, cómodo en casi cualquier situación',
    neutral: 'observa el entorno con su calma habitual',
    low: 'se acerca de forma sociable buscando atención',
  },
  red: {
    happy: 'rebota con energía, deseando otro reto',
    neutral: 'espera impaciente la próxima actividad',
    low: 'protesta porque necesita gastar energía',
  },
  yellow: {
    happy: 'se relaja sin ninguna preocupación',
    neutral: 'se entretiene tranquilamente a su manera',
    low: 'busca un rincón cómodo donde descansar',
  },
  black: {
    happy: 'cambia de humor y se acerca inesperadamente',
    neutral: 'reacciona de forma difícil de predecir',
    low: 'está inquieto y necesita atención paciente',
  },
};

export function getSpecies(id) {
  return SPECIES.find((species) => species.id === id) ?? SPECIES[0];
}
