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
import globKibble from './assets/items/glob-kibble.svg';
import globCookies from './assets/items/glob-cookies.svg';
import appleBites from './assets/items/apple-bites.svg';
import specialStew from './assets/items/special-stew.svg';
import freshWater from './assets/items/fresh-water.svg';
import iceWater from './assets/items/ice-water.svg';
import berryShake from './assets/items/berry-shake.svg';
import bubbleShampoo from './assets/items/bubble-shampoo.svg';
import softSponge from './assets/items/soft-sponge.svg';
import careBrush from './assets/items/care-brush.svg';
import greenBall from './assets/items/green-ball.svg';
import starBall from './assets/items/star-ball.svg';
import skyFrisbee from './assets/items/sky-frisbee.svg';
import jumpRope from './assets/items/jump-rope.svg';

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
    evolutionGrowth: { learning: 0.1, response: 0.015, friendship: 0.05, efficiency: 0.035, trait: 'Adaptabilidad' },
  },
  red: {
    trait: 'Enérgico',
    tagline: 'Impulsivo, competitivo y lleno de energía.',
    description: 'Relacionado con el fuego y la energía. Le gusta mantenerse activo y convertir los juegos en retos donde pueda gastar fuerzas.',
    secondaryTraits: ['atrevido', 'impaciente', 'leal', 'travieso'],
    behavior: { needDecay: { food: 1.08, water: 1.12, clean: 1, fun: 1.28 }, learningRate: 1.2, friendshipRate: 1, responseBase: 0.9, friendshipResponse: 0.001 },
    evolutionGrowth: { learning: 0.17, response: 0.01, friendship: 0.04, efficiency: 0.01, trait: 'Energía competitiva' },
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
    evolutionGrowth: { learning: 0.1, response: 0.02, friendship: 0.06, efficiency: 0.05, trait: 'Calma despreocupada' },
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
    evolutionGrowth: { learning: 0.2, response: 0.035, friendship: 0.03, efficiency: 0.015, trait: 'Inestabilidad desarrollada' },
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
    faceZone: { left: '29%', top: '56%', width: '40%', height: '25%' },
    faceLabel: 'Tocar la carita del Glob Verde',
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
    faceZone: { left: '27%', top: '55%', width: '42%', height: '27%' },
    faceLabel: 'Tocar la carita del Glob Rojo',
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
    faceZone: { left: '27%', top: '55%', width: '42%', height: '28%' },
    faceLabel: 'Tocar la carita de Ducky Glob',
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
    faceZone: { left: '20%', top: '48%', width: '60%', height: '37%' },
    faceLabel: 'Tocar las estrellas del Glob Negro',
    adoptionCost: 340,
  },
];

export const NEEDS = [
  { id: 'food', label: 'Comida', icon: '🍎', color: '#f4cf4f' },
  { id: 'water', label: 'Agua', icon: '💧', color: '#61b8e8' },
  { id: 'clean', label: 'Limpieza', icon: '✨', color: '#45bf7f' },
  { id: 'fun', label: 'Diversión', icon: '⚽', color: '#1f2128' },
  { id: 'friendship', label: 'Amistad', icon: '♥', color: '#f18db3' },
];

export const ITEM_CATEGORIES = [
  { id: 'food', label: 'Comida', icon: '●' },
  { id: 'drink', label: 'Bebida', icon: '◆' },
  { id: 'clean', label: 'Limpieza', icon: '✦' },
  { id: 'play', label: 'Jugar', icon: '★' },
];

export const ITEM_CATALOG = [
  { id: 'glob-kibble', category: 'food', name: 'Croquetas Glob', description: 'Una comida completa para cada día.', art: globKibble, cost: 4, changes: { food: 26, friendship: 1 }, reaction: '¡Crujiente y delicioso!', effect: 'feed' },
  { id: 'glob-cookies', category: 'food', name: 'Galletas Glob', description: 'Un premio pequeño para compartir juntos.', art: globCookies, cost: 2, changes: { food: 8, fun: 2, friendship: 3 }, reaction: '¡Pide otra moviendo todo el cuerpo!', effect: 'feed' },
  { id: 'apple-bites', category: 'food', name: 'Manzana cortada', description: 'Un tentempié ligero y fresco.', art: appleBites, cost: 3, changes: { food: 16, water: 3, friendship: 0.5 }, reaction: 'Se come hasta el último trocito.', effect: 'feed' },
  { id: 'special-stew', category: 'food', name: 'Guiso especial', description: 'Reconfortante y muy abundante.', art: specialStew, cost: 8, changes: { food: 38, friendship: 2 }, reaction: '¡Esta comida merece una celebración!', effect: 'feed' },
  { id: 'fresh-water', category: 'drink', name: 'Agua fresca', description: 'La mejor opción para hidratarse.', art: freshWater, cost: 0, changes: { water: 30 }, reaction: '¡Glup, glup! Mucho mejor.', effect: 'water' },
  { id: 'ice-water', category: 'drink', name: 'Agua con hielo', description: 'Muy refrescante después de jugar.', art: iceWater, cost: 3, changes: { water: 38, fun: 1 }, reaction: '¡Qué fresquita!', effect: 'water' },
  { id: 'berry-shake', category: 'drink', name: 'Batido de frutas', description: 'Dulce, hidratante y divertido.', art: berryShake, cost: 5, changes: { water: 25, food: 7, fun: 4 }, reaction: 'Se queda saboreando el batido.', effect: 'water' },
  { id: 'bubble-shampoo', category: 'clean', name: 'Champú de burbujas', description: 'Limpieza profunda con muchas burbujas.', art: bubbleShampoo, cost: 6, changes: { clean: 36, fun: 3, friendship: 1 }, reaction: '¡Ha quedado reluciente!', effect: 'bath' },
  { id: 'soft-sponge', category: 'clean', name: 'Esponja suave', description: 'Una limpieza rápida y agradable.', art: softSponge, cost: 3, changes: { clean: 22, friendship: 0.5 }, reaction: 'La suciedad desaparece enseguida.', effect: 'bath' },
  { id: 'care-brush', category: 'clean', name: 'Cepillo de cuidado', description: 'Limpia con calma y fortalece el vínculo.', art: careBrush, cost: 2, changes: { clean: 15, friendship: 2 }, reaction: 'Se relaja mientras lo cepillas.', effect: 'pet' },
  { id: 'green-ball', category: 'play', name: 'Pelota verde', description: 'Fácil de seguir y perfecta para empezar.', art: greenBall, cost: 0, changes: { fun: 16, friendship: 2, food: -2, water: -3 }, activity: 'ball', xp: 10, reward: 8, reaction: 'ha traído la pelota' },
  { id: 'star-ball', category: 'play', name: 'Pelota estelar', description: 'Bota de forma impredecible y exige atención.', art: starBall, cost: 2, changes: { fun: 21, friendship: 2, food: -3, water: -3 }, activity: 'ball', xp: 14, reward: 10, reaction: 'ha atrapado la pelota estelar' },
  { id: 'sky-frisbee', category: 'play', name: 'Frisbee celeste', description: 'Un vuelo largo para practicar la recogida.', art: skyFrisbee, cost: 3, changes: { fun: 23, friendship: 2, food: -3, water: -4 }, activity: 'ball', xp: 16, reward: 11, reaction: 'ha devuelto el frisbee' },
  { id: 'jump-rope', category: 'play', name: 'Cuerda de salto', description: 'Entrena el ritmo, el salto y la coordinación.', art: jumpRope, cost: 3, changes: { fun: 20, friendship: 2, food: -3, water: -4 }, activity: 'jump', xp: 16, reward: 11, reaction: 'ha completado una ronda de saltos' },
];

export function isConsumableItem(item) {
  return item.category === 'food' || item.category === 'drink' || item.id === 'bubble-shampoo';
}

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

export const FACE_INTERACTIONS = {
  green: [
    { expression: '◕‿◕', message: 'Te devuelve una mirada tranquila.', motion: 'soft', symbol: '●' },
    { expression: '˘◡˘', message: 'Cierra los ojos y disfruta del mimo.', motion: 'nuzzle', symbol: '♥' },
    { expression: '•ᴗ•', message: 'Inclina la cabeza con curiosidad.', motion: 'tilt', symbol: '?' },
  ],
  red: [
    { expression: '>ᴗ<', message: '¡Se anima como si fuera un desafío!', motion: 'excited', symbol: '!' },
    { expression: '•̀ᴗ•́', message: 'Te mira preparado para entrar en acción.', motion: 'charge', symbol: '⚡' },
    { expression: '¬‿¬', message: 'Parece estar planeando una competición.', motion: 'tilt', symbol: '✦' },
  ],
  yellow: [
    { expression: '˘ᴗ˘', message: 'Ducky responde con un cuac relajado.', motion: 'sway', symbol: '♪' },
    { expression: '•ө•', message: 'Mira tu dedo como si fuera una moneda.', motion: 'tilt', symbol: '◆' },
    { expression: 'ᵕᴗᵕ', message: 'Nada parece preocuparle ahora mismo.', motion: 'soft', symbol: '☀' },
  ],
  black: [
    { expression: '✦_✦', message: 'Sus estrellas parpadean de repente.', motion: 'glitch', symbol: '✦' },
    { expression: '⊙﹏⊙', message: 'Se sobresalta... y después actúa como si nada.', motion: 'startled', symbol: '?!' },
    { expression: '×‿×', message: 'Su reacción es imposible de interpretar.', motion: 'wobble', symbol: '★' },
    { expression: '◉‿◉', message: 'Esta vez parece encantado con tu atención.', motion: 'glitch', symbol: '♥' },
  ],
};

export function getSpecies(id) {
  return SPECIES.find((species) => species.id === id) ?? SPECIES[0];
}
