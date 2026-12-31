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
import blue1 from '../Recursos/BlueRewamp_SKIN/SoapRewamp (SK-EVO1).png';
import blue2 from '../Recursos/BlueRewamp_SKIN/CottonRewamp (SK-EVO2).png';
import blue3 from '../Recursos/BlueRewamp_SKIN/ElectroCleanRewamp (SK-EVO3).png';
import white1 from '../Recursos/Blanco/WhiteRewampEVO1.png';
import white2 from '../Recursos/Blanco/WhiteRewampEVO2.png';
import white3 from '../Recursos/Blanco/WhiteRewampEVO3.png';
import gray1 from '../Recursos/Gray Rewamp/RewampedGray1.png';
import gray2 from '../Recursos/Gray Rewamp/RewampedGray2.png';
import gray3 from '../Recursos/Gray Rewamp/RewampedGray3.png';
import pink1 from '../Recursos/Rosa/PinkRewampEVO1.png';
import pink2 from '../Recursos/Rosa/PinkRewampEVO2.png';
import pink3 from '../Recursos/Rosa/PinkRewampEVO3.png';
import orange1 from '../Recursos/Familia Naranja/Worker Glob (EVO1).png';
import orange2 from '../Recursos/Familia Naranja/Police Glob (EVO2).png';
import orange3 from '../Recursos/Familia Naranja/Planked Glob (EVO3).png';
import orange4 from '../Recursos/Familia Naranja/DJ Glob (EVO4).png';
import explosive1 from '../Recursos/Instantanea Explosiva/Bomb Glob (EVO1).png';
import explosive2 from '../Recursos/Instantanea Explosiva/TNT Glob (EVO2).png';
import explosive3 from '../Recursos/Instantanea Explosiva/Nuclear Glob (EVO3).png';
import brown1 from '../Recursos/Familia Marron/Sprout_Glob (EVO1).png';
import brown2 from '../Recursos/Familia Marron/Garden_Glob (EVO2).png';
import brown3 from '../Recursos/Familia Marron/Flower_Glob (EVO3).png';
import marine1 from '../Recursos/F. Marina/Crew Glob (EVO1).png';
import marine2 from '../Recursos/F. Marina/PMate Glob (EVO2).png';
import marine3 from '../Recursos/F. Marina/Beard-King Glob (EVO3).png';
import marine4 from '../Recursos/F. Marina/Haunted Pirate Glob (EVO4).png';
import electric1 from '../Recursos/Instantanea Stuneadora/ElectricGlob_EVO1.png';
import electric2 from '../Recursos/Instantanea Stuneadora/Thundervolt_EVO2.png';
import electric3 from '../Recursos/Instantanea Stuneadora/Corecharger_EVO3.png';
import garnet1 from '../Recursos/Familia Granate/Obsidian Glob (EVO1).png';
import garnet2 from '../Recursos/Familia Granate/Lava Glob (EVO2).png';
import garnet3 from '../Recursos/Familia Granate/Volcano Glob (EVO3).png';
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
import globCoffee from './assets/items/glob-coffee.svg';
import warmMilk from './assets/items/warm-milk.svg';
import { PRODUCT_CATEGORIES, createProductCatalog } from './product-catalog.js';
import { createWorldItems } from './world-data.js';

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
    neglectDays: 16,
    trait: 'Equilibrado',
    tagline: 'Tranquilo, sociable y adaptable.',
    description: 'La familia original y la referencia general de los Globs. Se adapta bien a distintas actividades sin especializarse en una sola.',
    secondaryTraits: ['curioso', 'cariñoso', 'juguetón', 'soñador'],
    behavior: { needDecay: { food: 1, water: 1, clean: 1, fun: 1 }, learningRate: 1, friendshipRate: 1, responseBase: 0.94, friendshipResponse: 0.0006 },
    evolutionGrowth: { learning: 0.1, response: 0.015, friendship: 0.05, efficiency: 0.035, trait: 'Adaptabilidad' },
  },
  red: {
    neglectDays: 14,
    trait: 'Enérgico',
    tagline: 'Impulsivo, competitivo y lleno de energía.',
    description: 'Relacionado con el fuego y la energía. Le gusta mantenerse activo y convertir los juegos en retos donde pueda gastar fuerzas.',
    secondaryTraits: ['atrevido', 'impaciente', 'leal', 'travieso'],
    behavior: { needDecay: { food: 1.08, water: 1.12, clean: 1, fun: 1.28 }, learningRate: 1.2, friendshipRate: 1, responseBase: 0.9, friendshipResponse: 0.001 },
    evolutionGrowth: { learning: 0.17, response: 0.01, friendship: 0.04, efficiency: 0.01, trait: 'Energía competitiva' },
  },
  blue: {
    neglectDays: 21,
    trait: 'Relajado',
    tagline: 'Calmado, despreocupado y poco exigente.',
    description: 'Basado en productos de limpieza como el jabón y el algodón. Prefiere actividades tranquilas y no necesita tanta actividad.',
    secondaryTraits: ['sereno', 'perezoso', 'amable', 'distraído'],
    behavior: { needDecay: { food: 0.95, water: 0.95, clean: 0.85, fun: 0.72 }, learningRate: 0.92, friendshipRate: 1, responseBase: 0.94, friendshipResponse: 0.0005 },
    evolutionGrowth: { learning: 0.08, response: 0.02, friendship: 0.06, efficiency: 0.06, trait: 'Calma limpia' },
  },
  yellow: {
    neglectDays: 15,
    trait: 'Despreocupado',
    tagline: 'Tranquilo, relajado y con identidad propia.',
    description: 'Basado en patos y en el dinero. Comparte la calma de la familia Verde, pero expresa su personalidad mediante sus peculiares temas.',
    secondaryTraits: ['alegre', 'afortunado', 'sociable', 'despistado'],
    behavior: { needDecay: { food: 0.96, water: 0.96, clean: 1, fun: 0.8 }, learningRate: 0.96, friendshipRate: 1, responseBase: 0.95, friendshipResponse: 0.0004 },
    evolutionGrowth: { learning: 0.1, response: 0.02, friendship: 0.06, efficiency: 0.05, trait: 'Calma despreocupada' },
  },
  gray: {
    neglectDays: 21,
    trait: 'Serio',
    tagline: 'Reservado, distante y competitivo.',
    description: 'Representa el pasado, el presente y el futuro. Mantiene cierta distancia y afronta las actividades con una actitud más seria.',
    secondaryTraits: ['observador', 'disciplinado', 'cauteloso', 'orgulloso'],
    behavior: { needDecay: { food: 1, water: 1, clean: 0.95, fun: 0.95 }, learningRate: 1.05, friendshipRate: 0.9, responseBase: 0.78, friendshipResponse: 0.0018 },
    evolutionGrowth: { learning: 0.14, response: 0.03, friendship: 0.03, efficiency: 0.03, trait: 'Disciplina' },
  },
  black: {
    neglectDays: 21,
    trait: 'Inestable',
    tagline: 'Impredecible, complicado y difícil de entrenar.',
    description: 'No siempre responde como se espera. Necesita más paciencia y una relación sólida para aprovechar lo que aprende.',
    secondaryTraits: ['cambiante', 'caótico', 'cauteloso', 'excéntrico'],
    behavior: { needDecay: { food: 1.05, water: 1.05, clean: 1.08, fun: 1.05 }, learningRate: 0.72, friendshipRate: 0.82, responseBase: 0.55, friendshipResponse: 0.0035 },
    evolutionGrowth: { learning: 0.2, response: 0.035, friendship: 0.03, efficiency: 0.015, trait: 'Inestabilidad desarrollada' },
  },
  white: {
    neglectDays: 14,
    trait: 'Aventurero',
    tagline: 'Activo, inquieto y atraído por el aire.',
    description: 'Basado en globos, helicópteros, cohetes y otras formas de desplazamiento aéreo. Busca constantemente algo que hacer.',
    secondaryTraits: ['audaz', 'inquieto', 'explorador', 'entusiasta'],
    behavior: { needDecay: { food: 1.08, water: 1.08, clean: 1, fun: 1.3 }, learningRate: 1.08, friendshipRate: 1, responseBase: 0.9, friendshipResponse: 0.001 },
    evolutionGrowth: { learning: 0.13, response: 0.015, friendship: 0.04, efficiency: 0.02, trait: 'Espíritu explorador' },
  },
  pink: {
    neglectDays: 15,
    trait: 'Gamer',
    tagline: 'Activo, dinámico y muy entusiasta.',
    description: 'Relacionado con los videojuegos y el mundo gamer. Se implica especialmente en actividades conectadas con su temática.',
    secondaryTraits: ['competitivo', 'estratégico', 'entusiasta', 'persistente'],
    behavior: { needDecay: { food: 1.05, water: 1.05, clean: 1, fun: 1.25 }, learningRate: 1.1, friendshipRate: 1, responseBase: 0.91, friendshipResponse: 0.0009 },
    evolutionGrowth: { learning: 0.15, response: 0.02, friendship: 0.04, efficiency: 0.015, trait: 'Concentración gamer' },
  },
  orange: {
    neglectDays: 15,
    designer: 'Credible',
    trait: 'Trabajador',
    tagline: 'Incansable, responsable y siempre rinde de más.',
    description: 'Diseñados por Credible. Son trabajadores y siempre rinden de más: al final, es lo que determina que tengan oficios.',
    secondaryTraits: ['responsable', 'puntual', 'esforzado', 'servicial'],
    behavior: { needDecay: { food: 1.08, water: 1.08, clean: 1.1, fun: 0.95 }, learningRate: 1.05, friendshipRate: 1, responseBase: 0.95, friendshipResponse: 0.0006 },
    evolutionGrowth: { learning: 0.12, response: 0.02, friendship: 0.04, efficiency: 0.03, trait: 'Ética de trabajo' },
  },
  explosive: {
    neglectDays: 15,
    designer: 'JustAUser',
    trait: 'Explosivo',
    tagline: 'Lento, pesado y devastador en combate.',
    description: 'Instantánea Explosiva, diseñados por JustAUser. Son bastante lentos, pero destacan en combate con técnicas destructivas y muy dañinas. Nuclear Glob es tan pesado que apenas puede moverse y no puede saltar la cuerda.',
    secondaryTraits: ['impulsivo', 'ruidoso', 'testarudo', 'temerario'],
    behavior: { needDecay: { food: 1.1, water: 1, clean: 1.15, fun: 0.9 }, learningRate: 0.95, friendshipRate: 0.95, responseBase: 0.88, friendshipResponse: 0.0012 },
    evolutionGrowth: { learning: 0.12, response: 0.02, friendship: 0.03, efficiency: 0.01, trait: 'Potencia destructiva' },
  },
  brown: {
    neglectDays: 16,
    trait: 'Constante',
    tagline: 'Lento para aprender, pero no olvida nada.',
    description: 'Les cuesta entender las cosas, pero cuando aprenden algo no lo sueltan. Confían más en lo que más repites: lo que ya dominan lo entrenan mejor.',
    secondaryTraits: ['paciente', 'tranquilo', 'cabezota', 'fiel'],
    behavior: { needDecay: { food: 0.95, water: 1.05, clean: 0.95, fun: 0.9 }, learningRate: 0.72, friendshipRate: 1.05, responseBase: 0.93, friendshipResponse: 0.0006 },
    evolutionGrowth: { learning: 0.1, response: 0.025, friendship: 0.05, efficiency: 0.04, trait: 'Constancia' },
    trainingStyle: 'repetition',
  },
  marine: {
    neglectDays: 15,
    trait: 'Pirata',
    tagline: 'Codicioso, competitivo y tramposo.',
    description: 'Globs piratas que adoran la codicia y los retos. Pueden no hacerte caso o forzarse para ganar, lo que les hace más rápidos pero les cuesta más energía… y a ti más comida. Haunted Pirate Glob vuela y atraviesa las vallas: el juego detecta las trampas y puede descalificarte.',
    secondaryTraits: ['codicioso', 'astuto', 'bravucón', 'aventurero'],
    behavior: { needDecay: { food: 1.15, water: 1.15, clean: 1.05, fun: 1.1 }, learningRate: 1.05, friendshipRate: 0.9, responseBase: 0.8, friendshipResponse: 0.0016 },
    evolutionGrowth: { learning: 0.13, response: 0.02, friendship: 0.03, efficiency: 0.01, trait: 'Codicia pirata' },
    cheater: true,
  },
  electric: {
    neglectDays: 14,
    designer: 'Credible',
    trait: 'Hiperactivo',
    tagline: 'Rapidísimo, pero se cansa enseguida.',
    description: 'Instantánea Stuneadora, diseñados por Credible. Adoran las actividades y van más rápido en los paseos y las competiciones, pero se cansan mucho antes. Hay que enseñarles a aguantar.',
    secondaryTraits: ['nervioso', 'eléctrico', 'impaciente', 'chispeante'],
    behavior: { needDecay: { food: 1.15, water: 1.2, clean: 1, fun: 1.4 }, learningRate: 1.08, friendshipRate: 1, responseBase: 0.9, friendshipResponse: 0.001 },
    evolutionGrowth: { learning: 0.13, response: 0.02, friendship: 0.04, efficiency: 0.005, trait: 'Hiperactividad' },
    tiresFast: true,
  },
  garnet: {
    neglectDays: 16,
    trait: 'Resistente',
    tagline: 'Fuertes, duros y casi no se cansan.',
    description: 'Muy resistentes en combate y fuertes, aunque sin llegar a la potencia de Instantánea Explosiva. Su gran virtud es el aguante: casi no se cansan, a cambio de ser algo más lentos.',
    secondaryTraits: ['firme', 'tenaz', 'tranquilo', 'protector'],
    behavior: { needDecay: { food: 1.05, water: 0.95, clean: 1, fun: 0.95 }, learningRate: 0.98, friendshipRate: 1, responseBase: 0.92, friendshipResponse: 0.0008 },
    evolutionGrowth: { learning: 0.11, response: 0.02, friendship: 0.04, efficiency: 0.05, trait: 'Aguante volcánico' },
  },
};

// Nombre de cada forma (de la primera a la última). Están en inglés, como los diseñó el autor.
export const FORM_NAMES = {
  green: ['Glob', 'Poop Glob', 'Emerald Glob', 'Greenbow Glob'],
  red: ['Red Glob', 'Molten Glob', 'Cybrog Glob'],
  blue: ['Soap Glob', 'Cotton Glob', 'ElectroClean Glob'],
  yellow: ['Ducky Glob', 'Golden Ducky Glob', 'Rich Ducky Glob'],
  black: ['Comet Glob', 'Dark Glob', 'DemGlob', 'Void Glob'],
  gray: ['Old Glob', 'Pyce Glob', 'SpyGlob'],
  white: ['Balloon Glob', 'Helicopter Glob', 'Alien Glob'],
  pink: ['Gamer Glob', 'Streamer Glob', 'Youtuber Glob'],
  orange: ['Worker Glob', 'Police Glob', 'Planked Glob', 'DJ Glob'],
  explosive: ['Bomb Glob', 'TNT Glob', 'Nuclear Glob'],
  brown: ['Sprout Glob', 'Garden Glob', 'Flower Glob'],
  marine: ['Crewmate Glob', 'PMate Glob', 'Beard-King Glob', 'Haunted Pirate Glob'],
  electric: ['Electric Glob', 'Thundervolt Glob', 'Corecharger Glob'],
  garnet: ['Obsidian Glob', 'Lava Glob', 'Volcano Glob'],
};

export function getFormName(glob) {
  const names = FORM_NAMES[glob.speciesId] ?? [];
  return names[Math.min(glob.evolution ?? 0, names.length - 1)] ?? getSpecies(glob.speciesId).name;
}

// Familias que se pueden elegir gratis en la primera adopción.
export const STARTER_SPECIES = ['green', 'red', 'blue', 'yellow'];

// Requisitos para poder adoptarlas en el Criadero (después se pagan con PyCoins).
// contest: hay que haber ganado esa competición en ese nivel (con cualquier Glob).
// veteranWins: número de competiciones distintas ganadas en Veterano.
export const ADOPTION_UNLOCKS = {
  white: { type: 'veteranWins', amount: 1 },
  pink: { type: 'veteranWins', amount: 2 },
  orange: { type: 'contest', contest: 'obstacle', level: 'veterano' },
  explosive: { type: 'contest', contest: 'battle', level: 'veterano' },
  brown: { type: 'contest', contest: 'race', level: 'veterano' },
  // Pendientes de confirmar: el documento no dice cómo se consiguen.
  marine: { type: 'contest', contest: 'aquatic', level: 'veterano', provisional: true },
  electric: { type: 'contest', contest: 'ball', level: 'veterano', provisional: true },
  garnet: { type: 'contest', contest: 'battle', level: 'veterano' },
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
  {
    ...FAMILY_PROFILES.blue,
    id: 'blue',
    name: 'Glob Azul',
    shortName: 'Azul',
    color: '#00f5d4',
    ink: '#0b5f59',
    art: blue1,
    forms: [blue1, blue2, blue3],
    artFilter: '',
    faceZone: { left: '17%', top: '46%', width: '33%', height: '33%' },
    faceLabel: 'Tocar la carita del Glob Azul',
    adoptionCost: 270,
  },
  {
    ...FAMILY_PROFILES.white,
    id: 'white',
    name: 'Glob Blanco',
    shortName: 'Blanco',
    color: '#b8ecfc',
    ink: '#2b5f76',
    art: white1,
    forms: [white1, white2, white3],
    artFilter: '',
    faceZone: { left: '26%', top: '58%', width: '28%', height: '26%' },
    faceLabel: 'Tocar la carita del Glob Blanco',
    adoptionCost: 310,
  },
  {
    ...FAMILY_PROFILES.gray,
    id: 'gray',
    name: 'Glob Gris',
    shortName: 'Gris',
    color: '#8b8d93',
    ink: '#2a2b30',
    art: gray1,
    forms: [gray1, gray2, gray3],
    artFilter: '',
    faceZone: { left: '12%', top: '51%', width: '47%', height: '28%' },
    faceLabel: 'Tocar la carita del Glob Gris',
    adoptionCost: 320,
  },
  {
    ...FAMILY_PROFILES.pink,
    id: 'pink',
    name: 'Glob Rosa',
    shortName: 'Rosa',
    color: '#ff8fd6',
    ink: '#7a1f63',
    art: pink1,
    forms: [pink1, pink2, pink3],
    artFilter: '',
    faceZone: { left: '18%', top: '47%', width: '36%', height: '31%' },
    faceLabel: 'Tocar la carita del Glob Rosa',
    adoptionCost: 300,
  },
  {
    ...FAMILY_PROFILES.orange,
    id: 'orange',
    name: 'Familia Naranja',
    shortName: 'Naranja',
    color: '#ffb000',
    ink: '#7a4a00',
    art: orange1,
    forms: [orange1, orange2, orange3, orange4],
    artFilter: '',
    faceZone: { left: '35%', top: '40%', width: '32%', height: '30%' },
    faceLabel: 'Tocar la carita del Worker Glob',
    adoptionCost: 380,
  },
  {
    ...FAMILY_PROFILES.explosive,
    id: 'explosive',
    name: 'Instantánea Explosiva',
    shortName: 'IEx.',
    color: '#d9534f',
    ink: '#5c1a17',
    art: explosive1,
    forms: [explosive1, explosive2, explosive3],
    artFilter: '',
    faceZone: { left: '30%', top: '40%', width: '38%', height: '30%' },
    faceLabel: 'Tocar la carita del Bomb Glob',
    adoptionCost: 420,
  },
  {
    ...FAMILY_PROFILES.brown,
    id: 'brown',
    name: 'Familia Marrón',
    shortName: 'Marrón',
    color: '#c98a2e',
    ink: '#5a3a10',
    art: brown1,
    forms: [brown1, brown2, brown3],
    artFilter: '',
    faceZone: { left: '30%', top: '62%', width: '36%', height: '24%' },
    faceLabel: 'Tocar la carita del Sprout Glob',
    adoptionCost: 180,
  },
  {
    ...FAMILY_PROFILES.marine,
    id: 'marine',
    name: 'Familia Marina',
    shortName: 'Marina',
    color: '#2f8fc9',
    ink: '#0f3d5c',
    art: marine1,
    forms: [marine1, marine2, marine3, marine4],
    artFilter: '',
    faceZone: { left: '25%', top: '52%', width: '40%', height: '28%' },
    faceLabel: 'Tocar la carita del Crewmate Glob',
    adoptionCost: 400,
  },
  {
    ...FAMILY_PROFILES.electric,
    id: 'electric',
    name: 'Instantánea Stuneadora',
    shortName: 'ISt.',
    color: '#ffe14d',
    ink: '#6b5a00',
    art: electric1,
    forms: [electric1, electric2, electric3],
    artFilter: '',
    faceZone: { left: '28%', top: '45%', width: '40%', height: '30%' },
    faceLabel: 'Tocar la carita del Electric Glob',
    adoptionCost: 380,
  },
  {
    ...FAMILY_PROFILES.garnet,
    id: 'garnet',
    name: 'Familia Granate',
    shortName: 'Granate',
    color: '#8c2330',
    ink: '#3d0c13',
    art: garnet1,
    forms: [garnet1, garnet2, garnet3],
    artFilter: '',
    faceZone: { left: '29%', top: '56%', width: '40%', height: '25%' },
    faceLabel: 'Tocar la carita del Obsidian Glob',
    adoptionCost: 420,
  },
];

export const NEEDS = [
  { id: 'food', label: 'Comida', icon: '🍎', color: '#ffd447' },
  { id: 'water', label: 'Agua', icon: '💧', color: '#4fb7ed' },
  { id: 'clean', label: 'Limpieza', icon: '✨', color: '#2fc67c' },
  { id: 'fun', label: 'Diversión', icon: '⚽', color: '#272a32' },
  { id: 'friendship', label: 'Amistad', icon: '♥', color: '#ff7fab' },
];

export const ITEM_CATEGORIES = PRODUCT_CATEGORIES;
// La mochila incluye además la categoría «Etc.» para la basura encontrada en los paseos.
export const BACKPACK_CATEGORIES = [...PRODUCT_CATEGORIES, { id: 'etc', label: 'Etc.', icon: '…' }];

export const ITEM_CATALOG = [...createProductCatalog({
  'glob-kibble': globKibble,
  'glob-cookies': globCookies,
  'apple-bites': appleBites,
  'special-stew': specialStew,
  'fresh-water': freshWater,
  'ice-water': iceWater,
  'berry-shake': berryShake,
  'bubble-shampoo': bubbleShampoo,
  'soft-sponge': softSponge,
  'care-brush': careBrush,
  'green-ball': greenBall,
  'star-ball': starBall,
  'sky-frisbee': skyFrisbee,
  'jump-rope': jumpRope,
  'glob-coffee': globCoffee,
  'warm-milk': warmMilk,
}), ...createWorldItems()];

export function isConsumableItem(item) {
  return item.ownership === 'consumable';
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
  blue: {
    happy: 'suelta burbujas de pura tranquilidad',
    neutral: 'descansa sin prisa, como si nada le molestara',
    low: 'se queda quieto y apenas hace espuma',
  },
  white: {
    happy: 'flota de un lado a otro buscando la próxima aventura',
    neutral: 'mira por la ventana pensando adónde ir',
    low: 'está inquieto porque lleva mucho tiempo sin salir',
  },
  gray: {
    happy: 'te concede un gesto de aprobación, algo poco habitual en él',
    neutral: 'observa la habitación con seriedad',
    low: 'se mantiene distante y algo molesto',
  },
  orange: {
    happy: 'se pone el casco, listo para la siguiente tarea',
    neutral: 'repasa su caja de herramientas sin parar',
    low: 'trabaja menos de lo normal y eso le preocupa',
  },
  explosive: {
    happy: 'echa chispas de pura alegría (con cuidado)',
    neutral: 'se queda quieto, pesado como siempre',
    low: 'tiene la mecha corta y está a punto de explotar',
  },
  brown: {
    happy: 'echa una hojita nueva de lo contento que está',
    neutral: 'toma el sol tranquilamente',
    low: 'se marchita un poco y pide atención',
  },
  marine: {
    happy: 'cuenta su botín imaginario con una sonrisa',
    neutral: 'otea el horizonte buscando un tesoro',
    low: 'refunfuña y amenaza con amotinarse',
  },
  electric: {
    happy: 'da vueltas a toda velocidad soltando chispas',
    neutral: 'no para quieto ni un segundo',
    low: 'está sin batería y apenas se mueve',
  },
  garnet: {
    happy: 'brilla como lava recién salida del volcán',
    neutral: 'descansa firme como una roca',
    low: 'se enfría poco a poco y pide calor',
  },
  pink: {
    happy: 'celebra como si acabara de pasarse un nivel',
    neutral: 'espera la siguiente partida con los cascos puestos',
    low: 'protesta porque nadie juega con él',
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
  blue: [
    { expression: '˘ᴗ˘', message: 'Suelta una burbuja de jabón muy satisfecho.', motion: 'soft', symbol: '○' },
    { expression: '•ᴗ•', message: 'Se deja frotar como si fuera una esponja.', motion: 'nuzzle', symbol: '◌' },
    { expression: '-‿-', message: 'Está tan relajado que casi se queda dormido.', motion: 'sway', symbol: 'z' },
  ],
  white: [
    { expression: '•̀ᴗ•́', message: '¡Rebota hacia arriba como si fuera a despegar!', motion: 'excited', symbol: '↑' },
    { expression: '◕‿◕', message: 'Señala hacia la puerta: quiere salir a explorar.', motion: 'tilt', symbol: '!' },
    { expression: '˘◡˘', message: 'Flota un momento y vuelve a posarse.', motion: 'sway', symbol: '☁' },
  ],
  gray: [
    { expression: '¬_¬', message: 'Te mira serio, pero no se aparta.', motion: 'tilt', symbol: '…' },
    { expression: '•_•', message: 'Acepta el mimo con una dignidad absoluta.', motion: 'soft', symbol: '·' },
    { expression: '•‿•', message: 'Por un instante, casi sonríe.', motion: 'nuzzle', symbol: '♥' },
  ],
  pink: [
    { expression: '>ᴗ<', message: '¡Combo de mimos desbloqueado!', motion: 'excited', symbol: '★' },
    { expression: '•̀ᴗ•́', message: 'Se coloca los cascos, listo para la siguiente partida.', motion: 'charge', symbol: '♪' },
    { expression: '◕ᴗ◕', message: 'Pulsa botones imaginarios de pura emoción.', motion: 'wobble', symbol: '✦' },
  ],
  orange: [
    { expression: '•̀ᴗ•́', message: 'Saluda llevándose la mano al casco.', motion: 'charge', symbol: '✓' },
    { expression: '◕‿◕', message: 'Agradece el descanso, aunque enseguida quiere volver al trabajo.', motion: 'soft', symbol: '♥' },
    { expression: '•ᴗ•', message: 'Te enseña con orgullo su herramienta favorita.', motion: 'tilt', symbol: '⚒' },
  ],
  explosive: [
    { expression: '>ᴗ<', message: '¡La mecha chisporrotea de emoción!', motion: 'excited', symbol: '✸' },
    { expression: '•_•', message: 'Se queda muy quieto: mejor no agitarlo.', motion: 'soft', symbol: '!' },
    { expression: '◕‿◕', message: 'Por una vez, nada explota. Está contento.', motion: 'nuzzle', symbol: '♥' },
  ],
  brown: [
    { expression: '˘ᴗ˘', message: 'Mueve su brote despacito, muy a gusto.', motion: 'sway', symbol: '❀' },
    { expression: '•ᴗ•', message: 'Tarda un poco en reaccionar… y luego sonríe.', motion: 'soft', symbol: '♥' },
    { expression: '◕‿◕', message: 'Se acuerda de ti: no olvida un mimo.', motion: 'nuzzle', symbol: '✿' },
  ],
  marine: [
    { expression: '¬‿¬', message: 'Te mira como si buscara tu cartera.', motion: 'tilt', symbol: '$' },
    { expression: '>ᴗ<', message: '¡Arrr! Le encanta la atención.', motion: 'excited', symbol: '⚓' },
    { expression: '•̀ᴗ•́', message: 'Se cuadra como un capitán.', motion: 'charge', symbol: '☠' },
  ],
  electric: [
    { expression: '>ᴗ<', message: '¡Bzzz! Suelta una chispa de alegría.', motion: 'excited', symbol: '⚡' },
    { expression: '◕ᴗ◕', message: 'Vibra tanto que casi no se le ve.', motion: 'glitch', symbol: '⚡' },
    { expression: '˘◡˘', message: 'Se recarga un momento con tu mimo.', motion: 'soft', symbol: '♥' },
  ],
  garnet: [
    { expression: '•‿•', message: 'Brilla un poco más, como brasa avivada.', motion: 'soft', symbol: '✦' },
    { expression: '˘ᴗ˘', message: 'Está calentito y muy tranquilo.', motion: 'nuzzle', symbol: '♥' },
    { expression: '•̀ᴗ•́', message: 'Se planta firme, orgulloso de su roca.', motion: 'charge', symbol: '▲' },
  ],
};

export function getSpecies(id) {
  return SPECIES.find((species) => species.id === id) ?? SPECIES[0];
}
