// Datos del mundo de Glob Care: cuidadores bot, competiciones, movimientos,
// accesorios, objetos especiales de los paseos y canciones de la Cuerda Rítmica.

const svgUri = (body, viewBox = '0 0 100 100') => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">${body}</svg>`)}`;
const INK = '#1f2128';

/* ------------------------------------------------------------------ */
/* Competiciones                                                       */
/* ------------------------------------------------------------------ */

export const COMPETITION_LEVELS = [
  { id: 'novato', label: 'Novato', rewards: { pycoins: 40, globets: 1 }, battleLevel: 1 },
  { id: 'aprendiz', label: 'Aprendiz', rewards: { pycoins: 70, globets: 2 }, battleLevel: 4 },
  { id: 'veterano', label: 'Veterano', rewards: { pycoins: 110, globets: 3 }, battleLevel: 8 },
  { id: 'maestro', label: 'Maestro', rewards: { pycoins: 160, globets: 5 }, battleLevel: 12 },
  { id: 'campeonato', label: 'Campeonato', rewards: { pycoins: 240, globets: 8 }, battleLevel: 16 },
];

export const COMPETITIONS = [
  {
    id: 'frisbee', name: 'Lanzamiento de frisbee', icon: '◒', activity: 'ball', unlocks: ['frisbee'],
    description: 'Lanza el frisbee deslizando el dedo o el ratón. Cuanto más lejos lo atrape tu Glob, más puntos.',
  },
  {
    id: 'ball', name: 'Lanzamiento de pelota', icon: '●', activity: 'ball', unlocks: ['ball'],
    description: 'Como el frisbee, pero la pelota solo puede botar dos veces. Si toca el suelo por tercera vez, es un fallo.',
  },
  {
    id: 'race', name: 'Carrera limpia', icon: '➜', activity: 'race', unlocks: ['food', 'drink', 'bone'],
    description: 'Gana quien llegue antes a la meta. En los tramos de ánimo, acaricia a tu Glob para que esprinte.',
  },
  {
    id: 'obstacle', name: 'Carrera de obstáculos', icon: '⌇', activity: 'race', unlocks: ['rope'],
    description: 'Salta vallas, agáchate en los túneles y cruza el agua. Desde Veterano hay tramos de agua: tu Glob necesita saber nadar.',
  },
  {
    id: 'aquatic', name: 'Carrera acuática', icon: '≈', activity: 'swim', unlocks: [], requiresSwim: 40,
    description: 'Modalidad en pruebas. Una carrera en la piscina para Globs que ya han aprendido a nadar en los paseos.',
  },
  {
    id: 'battle', name: 'Combate de Globs', icon: '✦', activity: 'battle', unlocks: ['clean'],
    description: 'Combate por turnos sin tipos: todos los Globs son gelatina. Equipa hasta cuatro movimientos.',
  },
];

export function getCompetition(id) {
  return COMPETITIONS.find((competition) => competition.id === id) ?? COMPETITIONS[0];
}

export function getLevelIndex(levelId) {
  return Math.max(0, COMPETITION_LEVELS.findIndex((level) => level.id === levelId));
}

// Con glob: el nivel se abre según el progreso de ese Glob (cada uno empieza desde Novato).
// Sin glob: según el progreso de la cuenta.
export function isLevelOpen(state, competitionId, levelIndex, glob = null) {
  if (levelIndex <= 0) return true;
  const previous = COMPETITION_LEVELS[levelIndex - 1];
  const key = `${competitionId}:${previous.id}`;
  if (glob) return (glob.contests?.completed ?? []).includes(key);
  return state.progression.completedContests.includes(key);
}

// Nivel más alto ganado por un Glob (−1 si ninguno) y cuántas pruebas ha ganado.
export function getGlobContestRank(glob) {
  const completed = (glob?.contests?.completed ?? []).filter((key) => COMPETITIONS.some((competition) => competition.id === key.split(':')[0]));
  const highest = completed.reduce((best, key) => Math.max(best, COMPETITION_LEVELS.findIndex((level) => level.id === key.split(':')[1])), -1);
  return { highest, highestLabel: highest >= 0 ? COMPETITION_LEVELS[highest].label : 'Sin victorias', wins: completed.length };
}

export function describeContestRequirement(requirement) {
  const competition = COMPETITIONS.find((candidate) => candidate.unlocks.includes(requirement.contest));
  const level = COMPETITION_LEVELS.find((candidate) => candidate.id === requirement.difficulty);
  return `Gana ${competition?.name ?? requirement.contest} · ${level?.label ?? requirement.difficulty}`;
}

/* ------------------------------------------------------------------ */
/* Rendimiento general de un Glob en una actividad                     */
/* ------------------------------------------------------------------ */

const FAMILY_ACTIVITY_BONUS = {
  red: { race: 0.06, ball: 0.04, battle: 0.04 },
  green: { ball: 0.02, race: 0.02, battle: 0.02, swim: 0.02 },
  yellow: { swim: 0.08, walk: 0.03 },
  black: { battle: 0.05, race: -0.02 },
  blue: { swim: 0.07, race: -0.03 },
  white: { walk: 0.08, ball: 0.04, race: 0.02 },
  gray: { battle: 0.06, race: 0.02 },
  pink: { ball: 0.03, battle: 0.03, race: 0.03 },
  // Trabajadores: siempre rinden de más.
  orange: { ball: 0.05, race: 0.05, battle: 0.05, swim: 0.05, walk: 0.05 },
  // Lentos y pesados, pero devastadores en combate.
  explosive: { battle: 0.12, race: -0.12, ball: -0.06, swim: -0.08 },
  marine: { race: 0.04, battle: 0.04, swim: 0.08 },
  // Hiperactivos: más rápidos, pero se cansan (ver getFatigue).
  electric: { race: 0.08, ball: 0.06, walk: 0.1 },
  // Muy resistentes en combate, algo más lentos.
  garnet: { battle: 0.08, race: -0.02 },
};

// Cansancio a lo largo de una carrera (0 = no se cansa). Lo compensa el aguante.
export function getFatigue(glob) {
  const endurance = Math.max(0, Math.min(1, (glob.training?.endurance ?? 0) / 100));
  const base = { electric: 0.4, explosive: 0.15, garnet: 0.02 }[glob.speciesId] ?? 0.12;
  return base * (1 - endurance * 0.8);
}

// Nuclear Glob (forma 3 de Instantánea Explosiva) pesa tanto que no puede saltar la cuerda.
export function canJumpRope(glob) {
  return !(glob.speciesId === 'explosive' && (glob.evolution ?? 0) >= 2);
}

/* ------------------------------------------------------------------ */
/* Entrenamiento                                                       */
/* ------------------------------------------------------------------ */

// Cada juguete entrena una cualidad (0–100):
// - catch (recogida): el frisbee. Lo fácil que le resulta atrapar un objeto.
// - speed (velocidad): la pelota. Lo rápido que corre.
// - focus (concentración): la cuerda. Lo rápido que reacciona y lo poco que se distrae.
export const TRAINING_STATS = [
  { id: 'catch', label: 'Recogida', toy: 'frisbee', description: 'Se entrena con frisbees. Atrapa los objetos con más facilidad.' },
  { id: 'speed', label: 'Velocidad', toy: 'ball', description: 'Se entrena con pelotas. Corre más rápido.' },
  { id: 'focus', label: 'Concentración', toy: 'rope', description: 'Se entrena con cuerdas. Reacciona antes y se distrae menos.' },
  { id: 'endurance', label: 'Aguante', toy: 'bone', description: 'Se entrena con huesos. Se cansa menos en las competiciones.' },
];

// Lo que más pesa en cada competición.
const TRAINING_WEIGHTS = {
  frisbee: { catch: 0.55, focus: 0.25, speed: 0.2 },
  ball: { catch: 0.4, speed: 0.4, focus: 0.2 },
  race: { speed: 0.7, focus: 0.3 },
  obstacle: { speed: 0.45, focus: 0.55 },
  swim: { speed: 0.6, focus: 0.4 },
  battle: { focus: 0.6, speed: 0.4 },
};

const ACTIVITY_XP = { frisbee: 'ball', ball: 'ball', race: 'race', obstacle: 'race', swim: 'swim', battle: 'battle' };
const ACTIVITY_FAMILY = { frisbee: 'ball', ball: 'ball', race: 'race', obstacle: 'race', swim: 'swim', battle: 'battle' };

export function getTraining(glob) {
  const training = glob.training ?? {};
  return {
    catch: Math.max(0, Math.min(1, (training.catch ?? 0) / 100)),
    speed: Math.max(0, Math.min(1, (training.speed ?? 0) / 100)),
    focus: Math.max(0, Math.min(1, (training.focus ?? 0) / 100)),
  };
}

// Rendimiento de 0 a 1 en una competición. Sin entrenar ronda 0,15–0,2: insuficiente incluso
// para Novato (rivales ~0,3). El entrenamiento es lo que más pesa.
export function getPerformance(glob, activity) {
  const weights = TRAINING_WEIGHTS[activity] ?? TRAINING_WEIGHTS.race;
  const training = getTraining(glob);
  const trained = Object.entries(weights).reduce((sum, [stat, weight]) => sum + training[stat] * weight, 0);
  const xp = glob.xp?.[ACTIVITY_XP[activity] ?? activity] ?? 0;
  const xpPart = Math.min(1, xp / 400);
  const friendship = (glob.needs?.friendship ?? 0) / 100;
  const care = ['food', 'water', 'clean', 'fun'].reduce((sum, key) => sum + (glob.needs?.[key] ?? 0), 0) / 400;
  const evolution = Math.min(1, (glob.evolution ?? 0) / 3);
  const familyBonus = FAMILY_ACTIVITY_BONUS[glob.speciesId]?.[ACTIVITY_FAMILY[activity] ?? activity] ?? 0;
  // Sueño: descansado (60 o más) rinde entero; agotado, al 75 %.
  const rest = glob.rest ?? 100;
  const restFactor = rest >= 60 ? 1 : 0.75 + 0.25 * (rest / 60);
  return Math.max(0.05, Math.min(1, (0.04 + trained * 0.62 + xpPart * 0.08 + friendship * 0.1 + care * 0.08 + evolution * 0.08 + familyBonus) * restFactor));
}

// Entrenamiento recomendado (media de las cualidades que pesan) para cada nivel de competición.
export const RECOMMENDED_TRAINING = [20, 38, 55, 72, 88];

export function getTrainingFor(glob, activity) {
  const weights = TRAINING_WEIGHTS[activity] ?? TRAINING_WEIGHTS.race;
  const training = getTraining(glob);
  return Math.round(Object.entries(weights).reduce((sum, [stat, weight]) => sum + training[stat] * weight, 0) * 100);
}

/* ------------------------------------------------------------------ */
/* Cuidadores controlados por el juego                                 */
/* ------------------------------------------------------------------ */

// Cuidadores del barrio. El nombre «Glob de …» es provisional.
// gender: 'f' | 'm' (para «cuidadora» / «cuidador»).
// names: nombre en otros idiomas, para una futura traducción.
export const BOTS = [
  { id: 'mash', name: 'Mash', gender: 'm', speciesId: 'green', baseEvolution: 1, style: 'amable' },
  { id: 'brik', name: 'Brik', gender: 'm', speciesId: 'pink', baseEvolution: 1, style: 'competitivo' },
  { id: 'pyce', name: 'Pyce', gender: 'm', speciesId: 'blue', baseEvolution: 1, style: 'despreocupado' },
  // Inspirada en NOeye. El «NO» va siempre en mayúsculas: es su proverbio.
  // Su familia está pendiente de confirmar.
  { id: 'noelia', name: 'NOelia', gender: 'f', names: { en: 'NOelle', fr: 'NOëlle' }, speciesId: 'gray', baseEvolution: 2, style: 'cruel' },
  // Referencias a usuarios de Discord y Roblox.
  { id: 'mika', name: 'Mika', gender: 'f', speciesId: 'yellow', baseEvolution: 1, style: 'neutral' },
  { id: 'moonlight', name: 'Moonlight', gender: 'f', speciesId: 'white', baseEvolution: 1, style: 'neutral' },
  { id: 'cred', name: 'Cred', gender: 'm', speciesId: 'black', baseEvolution: 1, style: 'neutral' },
  { id: 'juser', name: 'Juser', gender: 'm', speciesId: 'explosive', fixedEvolution: 0, baseEvolution: 0, style: 'neutral', globName: 'Bomb Glob' },
  { id: 'vicapel', name: 'Vicapel', gender: 'm', speciesId: 'marine', fixedEvolution: 0, baseEvolution: 0, style: 'neutral', globName: 'Crewmate Glob' },
  // Tilo cuida de Sprout Glob y disfruta enseñando con paciencia.
  { id: 'tilo', name: 'Tilo', gender: 'm', speciesId: 'brown', fixedEvolution: 0, baseEvolution: 0, style: 'amable', globName: 'Sprout Glob' },
].map((bot) => ({ ...bot, globName: bot.globName ?? `Glob de ${bot.name}` }));

// Bombot tiene tres Globs propios y se presenta con uno de ellos cada vez.
const BOMBOT_SPECIES = ['electric', 'orange', 'garnet'];
export const BOMBOT = {
  id: 'bombot', name: 'Bombot', gender: 'm', speciesId: 'electric', speciesOptions: BOMBOT_SPECIES,
  fixedEvolution: 0, baseEvolution: 0, style: 'bombot', globName: 'Electric Glob',
  globNames: { electric: 'Electric Glob', orange: 'Worker Glob', garnet: 'Obsidian Glob' }, isBombot: true,
};
export const CARETAKERS = [...BOTS, BOMBOT];

export function getCaretakerTitle(bot) {
  return bot.gender === 'f' ? 'Cuidadora' : 'Cuidador';
}

// Ha llegado a un Campeonato: tiene abierto (o ganado) el nivel Campeonato de alguna competición.
export function hasReachedChampionship(state) {
  return (state?.progression?.completedContests ?? []).some((key) => key.endsWith(':maestro') || key.endsWith(':campeonato'));
}

// Destaca en algo: mucha experiencia en una actividad o natación casi completa.
export function isExceptionalGlob(glob) {
  const xp = glob?.xp ?? {};
  return ['ball', 'jump', 'walk', 'race', 'battle', 'swim'].some((activity) => (xp[activity] ?? 0) >= 300)
    || (glob?.skills?.swim ?? 0) >= 80;
}

export function canMeetBombot(state, glob) {
  return hasReachedChampionship(state) || isExceptionalGlob(glob);
}

const BOT_TIPS = [
  'En las piscinas puedes enseñar a nadar a tu Glob. Lo necesitará en las carreras de obstáculos más difíciles.',
  'Las tiendas de gangas suelen estar lejos de casa, pero tienen objetos que no encontrarás en el supermercado.',
  'Si trazas el paseo por los bloques verdes con interrogación, puede pasar algo inesperado.',
  'En el lanzamiento de pelota, tu Glob debe atraparla antes de que bote por tercera vez.',
  'En la carrera limpia, acaricia a tu Glob en los tramos de ánimo para que esprinte unos segundos.',
  'Los movimientos de combate se desbloquean con amistad y experiencia. Solo puedes equipar cuatro.',
  'Cada evolución permite a un Glob aguantar paseos más largos.',
  'Con más amistad, tu Glob detecta antes los regalos del suelo y se fía menos de la basura.',
  'La basura que encuentres se puede vender en la tienda de segunda mano.',
  'Las piscinas no siempre están abiertas. Cuando desaparecen, tardan unos días en volver.',
];

// Tres tonos: genéricos (amables), Bombot (consuela, nunca critica) y NOelia (la demonia).
const BOT_STYLE_LINES = {
  amable: ['¡Hola! Qué alegría veros por aquí.', 'Salimos a pasear cada día. ¿Os apuntáis otro rato?'],
  competitivo: ['¿Vienes a entrenar? Mi Glob no pierde una carrera.', 'Te veo en la próxima competición.'],
  despreocupado: ['Hoy hace un día perfecto para no hacer nada.', 'Mi Glob ha encontrado otra moneda brillante.'],
  neutral: ['¡Hola! Buen día para pasear.', '¿Qué tal va todo? Nosotros dando una vuelta.', 'Me alegra encontraros por aquí.'],
  cruel: ['¿Qué quieres?', 'NO. Hoy no tengo ganas de charlar... Bueno, vale. Rápido.', 'Ah, eres tú. A ver cómo tienes a tu Glob.'],
  bombot: ['¡Qué alegría encontraros! He oído hablar muy bien de vosotros.', 'Pocos Globs llegan tan lejos. Estoy orgulloso de veros aquí.', 'Hoy no vengo como presentador: vengo a saludar a unos campeones.'],
};

// NOelia no se corta: si cuidas mal a tu Glob, te lo dice sin rodeos.
const CRUEL_OBSERVATIONS = {
  food: (name) => `NO. ¿Cuándo comió ${name} por última vez? Así no se cuida a un Glob.`,
  water: (name) => `NO. ${name} se muere de sed y nadie le da de beber.`,
  clean: (name) => `NO. Mira cómo está ${name}. Un baño, ya.`,
  fun: (name) => `NO. ${name} se aburre muchísimo. ¿Para qué tienes juguetes?`,
  friendship: (name) => `NO. ${name} ni siquiera se fía de ti todavía.`,
  good: (name) => `Hmm. ${name} está bien cuidado. Que no se te suba a la cabeza.`,
  fine: () => 'Pasable. Solo pasable.',
};

// Bombot nunca dice nada malo: si algo falla, consuela y anima.
const CONSOLING_OBSERVATIONS = {
  food: (name) => `${name} tiene un poco de hambre, pero no pasa nada: a todos se nos olvida a veces. En casa seguro que le das algo rico.`,
  water: (name) => `${name} tiene algo de sed. Tranquilidad, en cuanto volváis lo arregláis.`,
  clean: (name) => `${name} se ha manchado un poco. Eso es que os lo habéis pasado bien; un baño y como nuevo.`,
  fun: (name) => `${name} quiere jugar un poco más. Buena señal: tiene muchas ganas de estar contigo.`,
  friendship: () => 'Todavía os estáis conociendo. Las mejores amistades empiezan justo así.',
  good: (name) => `${name} está estupendo. Lo estás haciendo genial.`,
  fine: (name) => `${name} está bien. Vais por muy buen camino.`,
};

export function getBotGlob(bot, state, forcedEvolution = null) {
  // Bombot elige al azar cuál de sus Globs le acompaña.
  const speciesId = bot.speciesOptions?.length
    ? bot.speciesOptions[Math.floor(Math.random() * bot.speciesOptions.length)]
    : bot.speciesId;
  // Índice de la última forma de cada familia (blue, white, gray y pink tienen tres formas).
  const maxForm = { green: 3, red: 2, yellow: 2, black: 3, orange: 3, marine: 3 }[speciesId] ?? 2;
  const growth = Math.floor((state?.progression?.globalXp ?? 0) / 350);
  const evolution = Math.max(0, Math.min(maxForm, bot.fixedEvolution ?? forcedEvolution ?? bot.baseEvolution + growth));
  const level = Math.min(20, 4 + evolution * 4 + Math.floor(growth * 1.5));
  // Los bots siempre mantienen a sus Globs bien cuidados.
  return {
    id: `bot-${bot.id}`,
    speciesId,
    name: bot.globNames?.[speciesId] ?? bot.globName,
    evolution,
    level,
    needs: { food: 94, water: 95, clean: 96, fun: 92, friendship: 96 },
    xp: { total: 200 + evolution * 300, ball: 120 + evolution * 90, jump: 100, walk: 140, race: 120 + evolution * 90, swim: 100, battle: 120 + evolution * 90 },
    skills: { swim: 60 + evolution * 12 },
    accessories: {},
    isBot: true,
  };
}

const EVOLUTION_REACTIONS = [
  'salta nervioso a tu alrededor, como un Glob muy joven',
  'te saluda con un rebote seguro',
  'te observa con la calma de un Glob experimentado',
  'irradia la confianza de alguien que ha llegado a su última forma',
];

export function getBotGlobReaction(botGlob) {
  return EVOLUTION_REACTIONS[Math.min(EVOLUTION_REACTIONS.length - 1, botGlob.evolution)];
}

// bot (opcional): adapta el tono al cuidador que habla.
export function getCaretakerObservations(glob, bot = null) {
  const needs = glob.needs;
  const name = glob.name;
  const problems = [];
  if (needs.food < 45) problems.push('food');
  if (needs.water < 45) problems.push('water');
  if (needs.clean < 45) problems.push('clean');
  if (needs.fun < 40) problems.push('fun');
  if (needs.friendship < 30) problems.push('friendship');
  const careAverage = (needs.food + needs.water + needs.clean + needs.fun) / 4;

  const toneLines = bot?.style === 'cruel' ? CRUEL_OBSERVATIONS : bot?.style === 'bombot' ? CONSOLING_OBSERVATIONS : null;
  if (toneLines) {
    if (problems.length) return problems.map((problem) => toneLines[problem](name));
    return [careAverage >= 70 ? toneLines.good(name) : toneLines.fine(name)];
  }

  const kind = {
    food: `${name} parece tener hambre. Un poco de comida le sentará bien.`,
    water: `${name} tiene sed. No olvides darle de beber.`,
    clean: `${name} está algo sucio. Un baño le vendría genial.`,
    fun: `${name} se aburre. Jugad un rato con una pelota o un frisbee.`,
    friendship: 'Todavía os estáis conociendo. Las caricias y los paseos refuerzan la amistad.',
  };
  if (problems.length) return problems.map((problem) => kind[problem]);
  if (careAverage >= 70) return [`¡Qué bien cuidado está ${name}! Se nota que le dedicas tiempo.`];
  return [`${name} está bien, aunque siempre se puede mimar un poco más.`];
}

export function getBotDialogue(bot, playerGlob) {
  const intro = BOT_STYLE_LINES[bot.style] ?? BOT_STYLE_LINES.neutral;
  const observation = getCaretakerObservations(playerGlob, bot)[0];
  const tip = BOT_TIPS[Math.floor(Math.random() * BOT_TIPS.length)];
  return {
    greeting: intro[Math.floor(Math.random() * intro.length)],
    observation,
    tip,
  };
}

// En los paseos, Bombot aparece de vez en cuando, solo si se cumplen sus condiciones.
export function pickRandomBot(exclude = [], { state = null, glob = null } = {}) {
  if (state && glob && canMeetBombot(state, glob) && Math.random() < 0.2) return BOMBOT;
  const options = BOTS.filter((bot) => !exclude.includes(bot.id));
  return options[Math.floor(Math.random() * options.length)] ?? BOTS[0];
}

const FAMILY_AFFINITY = {
  'green:green': 0.25, 'green:red': 0.1, 'green:yellow': 0.18, 'green:black': 0.05,
  'red:red': 0.12, 'red:yellow': 0.02, 'red:black': -0.12,
  'yellow:yellow': 0.22, 'yellow:black': 0.04,
  'black:black': 0.1,
  'blue:blue': 0.22, 'blue:green': 0.18, 'blue:yellow': 0.2, 'blue:red': -0.05, 'blue:white': 0.05, 'blue:gray': 0.08, 'blue:pink': 0.02,
  'white:white': 0.15, 'white:red': 0.14, 'white:pink': 0.12, 'white:green': 0.1, 'white:gray': -0.08,
  'gray:gray': 0.12, 'gray:black': 0.1, 'gray:red': 0.04, 'gray:pink': -0.06, 'gray:green': 0.03,
  'pink:pink': 0.18, 'pink:red': 0.12, 'pink:green': 0.08, 'pink:yellow': 0.06, 'pink:black': 0.02,
};

export function getGlobCompatibility(playerGlob, otherGlob) {
  const direct = `${playerGlob.speciesId}:${otherGlob.speciesId}`;
  const reversed = `${otherGlob.speciesId}:${playerGlob.speciesId}`;
  const affinity = FAMILY_AFFINITY[direct] ?? FAMILY_AFFINITY[reversed] ?? 0.05;
  const score = 0.3 + affinity + playerGlob.needs.friendship / 250 + (Math.random() * 0.3 - 0.15);
  if (score >= 0.6) return { id: 'great', score, label: 'Se llevan genial', description: 'Juegan juntos, se persiguen y comparten un rato de rebotes.' };
  if (score >= 0.38) return { id: 'ok', score, label: 'Se toleran', description: 'Se olfatean con curiosidad y siguen cada uno a lo suyo.' };
  return { id: 'bad', score, label: 'No se llevan bien', description: 'Se miran con desconfianza y prefieren mantener las distancias.' };
}

/* ------------------------------------------------------------------ */
/* Movimientos de combate                                              */
/* ------------------------------------------------------------------ */

// effect: damage | heal | buff | debuff | drain | chaos
const GENERIC_MOVES = [
  { id: 'placaje', name: 'Placaje gelatinoso', power: 40, accuracy: 95, effect: 'damage', unlock: { level: 1, friendship: 0, evolution: 0 }, description: 'Un golpe blando pero fiable.' },
  { id: 'endurecer', name: 'Endurecer', power: 0, accuracy: 100, effect: 'buff', stat: 'def', stages: 1, unlock: { level: 2, friendship: 10, evolution: 0 }, description: 'Solidifica su gelatina y sube su defensa.' },
  { id: 'rebote', name: 'Rebote', power: 55, accuracy: 90, effect: 'damage', unlock: { level: 3, friendship: 20, evolution: 0 }, description: 'Rebota contra el rival con fuerza.' },
];

const FAMILY_MOVES = {
  green: [
    { id: 'remolino-hojas', name: 'Remolino de hojas', power: 60, accuracy: 95, effect: 'damage', unlock: { level: 4, friendship: 30, evolution: 0 }, description: 'Un remolino verde que envuelve al rival.' },
    { id: 'raices', name: 'Raíces tranquilas', power: 0, accuracy: 100, effect: 'heal', amount: 0.3, unlock: { level: 6, friendship: 42, evolution: 0 }, description: 'Recupera un 30 % de su vitalidad.' },
    { id: 'brote-curioso', name: 'Brote curioso', power: 0, accuracy: 95, effect: 'debuff', stat: 'acc', stages: 1, unlock: { level: 8, friendship: 52, evolution: 0 }, description: 'Distrae al rival y baja su precisión.' },
    { id: 'equilibrio', name: 'Equilibrio', power: 0, accuracy: 100, effect: 'buff', stat: 'atk+def', stages: 1, unlock: { level: 10, friendship: 62, evolution: 1 }, description: 'Sube ataque y defensa. Exclusivo desde la segunda forma.' },
    { id: 'gran-arbol', name: 'Gran árbol gelatina', power: 95, accuracy: 85, effect: 'damage', unlock: { level: 12, friendship: 72, evolution: 2 }, description: 'Un golpe enorme. Exclusivo desde la tercera forma.' },
  ],
  red: [
    { id: 'chispa', name: 'Chispa', power: 55, accuracy: 100, effect: 'damage', unlock: { level: 3, friendship: 25, evolution: 0 }, description: 'Una descarga rápida y certera.' },
    { id: 'carga-ignea', name: 'Carga ígnea', power: 80, accuracy: 88, effect: 'damage', recoil: 0.15, unlock: { level: 6, friendship: 40, evolution: 0 }, description: 'Embiste con mucha fuerza, pero se resiente un poco.' },
    { id: 'grito-reto', name: 'Grito de reto', power: 0, accuracy: 95, effect: 'debuff', stat: 'def', stages: 1, unlock: { level: 8, friendship: 50, evolution: 0 }, description: 'Intimida al rival y baja su defensa.' },
    { id: 'furia', name: 'Furia', power: 0, accuracy: 100, effect: 'buff', stat: 'atk', stages: 2, unlock: { level: 10, friendship: 60, evolution: 1 }, description: 'Sube mucho su ataque. Exclusivo desde la segunda forma.' },
    { id: 'erupcion', name: 'Erupción de jalea', power: 110, accuracy: 80, effect: 'damage', unlock: { level: 13, friendship: 72, evolution: 2 }, description: 'Una explosión ardiente. Exclusivo de la última forma.' },
  ],
  yellow: [
    { id: 'cuac-sonoro', name: 'Cuac sonoro', power: 0, accuracy: 100, effect: 'debuff', stat: 'atk', stages: 1, unlock: { level: 3, friendship: 25, evolution: 0 }, description: 'Un cuac tan fuerte que baja el ataque rival.' },
    { id: 'lluvia-monedas', name: 'Lluvia de monedas', power: 60, accuracy: 95, effect: 'damage', unlock: { level: 5, friendship: 35, evolution: 0 }, description: 'Monedas por todas partes.' },
    { id: 'chapoteo', name: 'Chapoteo', power: 50, accuracy: 100, effect: 'drain', drain: 0.5, unlock: { level: 7, friendship: 45, evolution: 0 }, description: 'Salpica al rival y recupera parte del daño.' },
    { id: 'golpe-suerte', name: 'Golpe de suerte', power: 70, accuracy: 90, effect: 'damage', critBonus: 0.25, unlock: { level: 9, friendship: 58, evolution: 1 }, description: 'Suele dar golpes críticos. Exclusivo desde la segunda forma.' },
    { id: 'pato-dorado', name: 'Pato dorado', power: 100, accuracy: 85, effect: 'damage', unlock: { level: 12, friendship: 72, evolution: 2 }, description: 'El golpe más brillante. Exclusivo de la última forma.' },
  ],
  black: [
    { id: 'estrella-fugaz', name: 'Estrella fugaz', power: 60, accuracy: 90, effect: 'damage', unlock: { level: 3, friendship: 25, evolution: 0 }, description: 'Cae del cielo sin avisar.' },
    { id: 'caos', name: 'Caos', power: 0, accuracy: 100, effect: 'chaos', unlock: { level: 5, friendship: 35, evolution: 0 }, description: 'Su potencia es imposible de predecir.' },
    { id: 'eclipse', name: 'Eclipse', power: 0, accuracy: 95, effect: 'debuff', stat: 'acc', stages: 2, unlock: { level: 7, friendship: 45, evolution: 0 }, description: 'Oscurece el campo y baja mucho la precisión rival.' },
    { id: 'agujero-negro', name: 'Agujero negro', power: 90, accuracy: 78, effect: 'damage', unlock: { level: 10, friendship: 60, evolution: 1 }, description: 'Atrae al rival hacia su centro. Exclusivo desde la segunda forma.' },
    { id: 'supernova', name: 'Supernova', power: 130, accuracy: 70, effect: 'damage', recoil: 0.25, unlock: { level: 13, friendship: 72, evolution: 2 }, description: 'Devastador pero agotador. Exclusivo desde la tercera forma.' },
  ],
  // Familia Azul: limpieza y calma. Aguanta y desgasta.
  blue: [
    { id: 'burbujas', name: 'Burbujas', power: 50, accuracy: 100, effect: 'damage', unlock: { level: 3, friendship: 25, evolution: 0 }, description: 'Una ráfaga de burbujas que nunca falla.' },
    { id: 'espuma-resbaladiza', name: 'Espuma resbaladiza', power: 0, accuracy: 95, effect: 'debuff', stat: 'acc', stages: 1, unlock: { level: 5, friendship: 35, evolution: 0 }, description: 'Llena el suelo de espuma y baja la precisión rival.' },
    { id: 'aclarado', name: 'Aclarado', power: 0, accuracy: 100, effect: 'heal', amount: 0.35, unlock: { level: 7, friendship: 45, evolution: 0 }, description: 'Se limpia y recupera un 35 % de su vitalidad.' },
    { id: 'algodon', name: 'Escudo de algodón', power: 0, accuracy: 100, effect: 'buff', stat: 'def', stages: 2, unlock: { level: 10, friendship: 60, evolution: 1 }, description: 'Se envuelve en algodón y sube mucho su defensa. Exclusivo desde la segunda forma.' },
    { id: 'limpieza-electrica', name: 'Limpieza eléctrica', power: 100, accuracy: 85, effect: 'damage', unlock: { level: 13, friendship: 72, evolution: 2 }, description: 'Una descarga de limpieza a fondo. Exclusivo de la última forma.' },
  ],
  // Familia Blanca: aire y desplazamiento. Rápida y arriesgada.
  white: [
    { id: 'rafaga', name: 'Ráfaga', power: 55, accuracy: 100, effect: 'damage', unlock: { level: 3, friendship: 25, evolution: 0 }, description: 'Un golpe de viento rápido.' },
    { id: 'globo-aerostatico', name: 'Globo aerostático', power: 0, accuracy: 100, effect: 'buff', stat: 'acc', stages: 2, unlock: { level: 5, friendship: 35, evolution: 0 }, description: 'Se eleva para ver mejor el campo y sube mucho su precisión.' },
    { id: 'picado', name: 'Vuelo en picado', power: 75, accuracy: 88, effect: 'damage', unlock: { level: 7, friendship: 45, evolution: 0 }, description: 'Cae desde lo alto sobre el rival.' },
    { id: 'helice', name: 'Hélice', power: 65, accuracy: 95, effect: 'drain', drain: 0.4, unlock: { level: 10, friendship: 60, evolution: 1 }, description: 'Gira como un helicóptero y recupera parte del daño. Exclusivo desde la segunda forma.' },
    { id: 'cohete', name: 'Despegue cohete', power: 120, accuracy: 78, effect: 'damage', recoil: 0.2, unlock: { level: 13, friendship: 72, evolution: 2 }, description: 'Sale disparado como un cohete. Muy fuerte, pero agota. Exclusivo de la última forma.' },
  ],
  // Familia Gris: pasado, presente y futuro. Seria y estratégica.
  gray: [
    { id: 'recuerdo', name: 'Recuerdo', power: 55, accuracy: 95, effect: 'damage', unlock: { level: 3, friendship: 25, evolution: 0 }, description: 'Golpea con el peso de un recuerdo antiguo.' },
    { id: 'mirada-seria', name: 'Mirada seria', power: 0, accuracy: 100, effect: 'debuff', stat: 'atk', stages: 1, unlock: { level: 5, friendship: 35, evolution: 0 }, description: 'Una mirada tan seria que baja el ataque rival.' },
    { id: 'rebobinar', name: 'Rebobinar', power: 0, accuracy: 100, effect: 'heal', amount: 0.3, unlock: { level: 7, friendship: 45, evolution: 0 }, description: 'Rebobina la cinta y recupera un 30 % de su vitalidad.' },
    { id: 'presente', name: 'Presente absoluto', power: 0, accuracy: 100, effect: 'buff', stat: 'atk+def', stages: 1, unlock: { level: 10, friendship: 60, evolution: 1 }, description: 'Se concentra en el ahora: sube ataque y defensa. Exclusivo desde la segunda forma.' },
    { id: 'futuro', name: 'Golpe del futuro', power: 105, accuracy: 85, effect: 'damage', unlock: { level: 13, friendship: 72, evolution: 2 }, description: 'Un ataque que llega desde el futuro. Exclusivo de la última forma.' },
  ],
  // Familia Naranja: oficios. Golpes de herramienta y trabajo en equipo.
  orange: [
    { id: 'martillazo', name: 'Martillazo', power: 55, accuracy: 100, effect: 'damage', unlock: { level: 3, friendship: 25, evolution: 0 }, description: 'Un golpe certero con el martillo.' },
    { id: 'horas-extra', name: 'Horas extra', power: 0, accuracy: 100, effect: 'buff', stat: 'atk', stages: 1, unlock: { level: 5, friendship: 35, evolution: 0 }, description: 'Trabaja de más y sube su ataque.' },
    { id: 'alto-ahi', name: '¡Alto ahí!', power: 0, accuracy: 95, effect: 'debuff', stat: 'atk', stages: 1, unlock: { level: 7, friendship: 45, evolution: 0 }, description: 'Detiene al rival y baja su ataque.' },
    { id: 'tablon', name: 'Tablonazo', power: 80, accuracy: 90, effect: 'damage', unlock: { level: 10, friendship: 60, evolution: 1 }, description: 'Un tablón directo al rival. Exclusivo desde la segunda forma.' },
    { id: 'drop', name: 'Bajo potente', power: 105, accuracy: 85, effect: 'damage', unlock: { level: 13, friendship: 72, evolution: 3 }, description: 'El bajo retumba en todo el campo. Exclusivo del DJ Glob.' },
  ],
  // Instantánea Explosiva: muy dañinos, pero se resienten.
  explosive: [
    { id: 'mecha', name: 'Mecha corta', power: 65, accuracy: 90, effect: 'damage', unlock: { level: 3, friendship: 25, evolution: 0 }, description: 'Explota antes de lo previsto.' },
    { id: 'polvora', name: 'Pólvora', power: 0, accuracy: 100, effect: 'buff', stat: 'atk', stages: 2, unlock: { level: 5, friendship: 35, evolution: 0 }, description: 'Se carga de pólvora y sube mucho su ataque.' },
    { id: 'onda-expansiva', name: 'Onda expansiva', power: 90, accuracy: 85, effect: 'damage', recoil: 0.15, unlock: { level: 7, friendship: 45, evolution: 0 }, description: 'Una explosión que también le afecta un poco.' },
    { id: 'dinamita', name: 'Dinamita', power: 115, accuracy: 80, effect: 'damage', recoil: 0.2, unlock: { level: 10, friendship: 60, evolution: 1 }, description: 'Una carga de TNT. Exclusivo desde la segunda forma.' },
    { id: 'fision', name: 'Fisión', power: 150, accuracy: 70, effect: 'damage', recoil: 0.3, unlock: { level: 13, friendship: 72, evolution: 2 }, description: 'Devastador. Exclusivo del Nuclear Glob.' },
  ],
  // Familia Marrón: constancia. Se curan y se refuerzan.
  brown: [
    { id: 'semilla', name: 'Lanzasemillas', power: 50, accuracy: 100, effect: 'damage', unlock: { level: 3, friendship: 25, evolution: 0 }, description: 'Una ráfaga de semillas.' },
    { id: 'raices-hondas', name: 'Raíces hondas', power: 0, accuracy: 100, effect: 'buff', stat: 'def', stages: 2, unlock: { level: 5, friendship: 35, evolution: 0 }, description: 'Echa raíces y sube mucho su defensa.' },
    { id: 'fotosintesis', name: 'Fotosíntesis', power: 0, accuracy: 100, effect: 'heal', amount: 0.35, unlock: { level: 7, friendship: 45, evolution: 0 }, description: 'Recupera un 35 % de su vitalidad al sol.' },
    { id: 'abono', name: 'Abono', power: 60, accuracy: 100, effect: 'drain', drain: 0.5, unlock: { level: 10, friendship: 60, evolution: 1 }, description: 'Absorbe fuerzas del rival. Exclusivo desde la segunda forma.' },
    { id: 'floracion', name: 'Floración', power: 95, accuracy: 90, effect: 'damage', unlock: { level: 13, friendship: 72, evolution: 2 }, description: 'Una explosión de pétalos. Exclusivo del Flower Glob.' },
  ],
  // Familia Marina: piratas tramposos.
  marine: [
    { id: 'sable', name: 'Sablazo', power: 60, accuracy: 95, effect: 'damage', unlock: { level: 3, friendship: 25, evolution: 0 }, description: 'Un corte rápido de sable.' },
    { id: 'jugarreta', name: 'Jugarreta', power: 0, accuracy: 90, effect: 'debuff', stat: 'def', stages: 2, unlock: { level: 5, friendship: 35, evolution: 0 }, description: 'Una trampa sucia que baja mucho la defensa rival.' },
    { id: 'abordaje', name: 'Abordaje', power: 85, accuracy: 85, effect: 'damage', recoil: 0.1, unlock: { level: 7, friendship: 45, evolution: 0 }, description: 'Se lanza sin pensarlo y se resiente un poco.' },
    { id: 'botin', name: 'Botín', power: 60, accuracy: 100, effect: 'drain', drain: 0.6, unlock: { level: 10, friendship: 60, evolution: 1 }, description: 'Le roba fuerzas al rival. Exclusivo desde la segunda forma.' },
    { id: 'maldicion', name: 'Maldición pirata', power: 110, accuracy: 80, effect: 'damage', unlock: { level: 13, friendship: 72, evolution: 3 }, description: 'Una maldición de ultratumba. Exclusivo del Haunted Pirate Glob.' },
  ],
  // Instantánea Stuneadora: rápidos y eléctricos.
  electric: [
    { id: 'chispazo', name: 'Chispazo', power: 55, accuracy: 100, effect: 'damage', unlock: { level: 3, friendship: 25, evolution: 0 }, description: 'Una descarga muy rápida.' },
    { id: 'aturdir', name: 'Aturdir', power: 0, accuracy: 90, effect: 'debuff', stat: 'acc', stages: 2, unlock: { level: 5, friendship: 35, evolution: 0 }, description: 'Aturde al rival y baja mucho su precisión.' },
    { id: 'sobrecarga', name: 'Sobrecarga', power: 0, accuracy: 100, effect: 'buff', stat: 'atk', stages: 2, unlock: { level: 7, friendship: 45, evolution: 0 }, description: 'Se sobrecarga y sube mucho su ataque.' },
    { id: 'rayo', name: 'Rayo', power: 85, accuracy: 90, effect: 'damage', unlock: { level: 10, friendship: 60, evolution: 1 }, description: 'Un rayo directo. Exclusivo desde la segunda forma.' },
    { id: 'nucleo', name: 'Núcleo cargado', power: 115, accuracy: 80, effect: 'damage', recoil: 0.2, unlock: { level: 13, friendship: 72, evolution: 2 }, description: 'Descarga todo su núcleo. Exclusivo del Corecharger Glob.' },
  ],
  // Familia Granate: resistencia volcánica.
  garnet: [
    { id: 'roca', name: 'Pedrada', power: 55, accuracy: 95, effect: 'damage', unlock: { level: 3, friendship: 25, evolution: 0 }, description: 'Un fragmento de roca volcánica.' },
    { id: 'coraza', name: 'Coraza de obsidiana', power: 0, accuracy: 100, effect: 'buff', stat: 'def', stages: 2, unlock: { level: 5, friendship: 35, evolution: 0 }, description: 'Se endurece y sube mucho su defensa.' },
    { id: 'magma', name: 'Magma', power: 70, accuracy: 95, effect: 'damage', unlock: { level: 7, friendship: 45, evolution: 0 }, description: 'Una ola de magma.' },
    { id: 'aguante', name: 'Aguante', power: 0, accuracy: 100, effect: 'heal', amount: 0.4, unlock: { level: 10, friendship: 60, evolution: 1 }, description: 'Recupera un 40 % de su vitalidad. Exclusivo desde la segunda forma.' },
    { id: 'erupcion-volcanica', name: 'Erupción volcánica', power: 105, accuracy: 85, effect: 'damage', unlock: { level: 13, friendship: 72, evolution: 2 }, description: 'El volcán despierta. Exclusivo del Volcano Glob.' },
  ],
  // Familia Rosa: videojuegos. Combos y golpes críticos.
  pink: [
    { id: 'pixelazo', name: 'Pixelazo', power: 55, accuracy: 95, effect: 'damage', unlock: { level: 3, friendship: 25, evolution: 0 }, description: 'Un golpe cuadrado de 8 bits.' },
    { id: 'power-up', name: 'Power-up', power: 0, accuracy: 100, effect: 'buff', stat: 'atk', stages: 1, unlock: { level: 5, friendship: 35, evolution: 0 }, description: 'Recoge una mejora y sube su ataque.' },
    { id: 'combo', name: 'Combo', power: 65, accuracy: 90, effect: 'damage', critBonus: 0.2, unlock: { level: 7, friendship: 45, evolution: 0 }, description: 'Encadena golpes y suele hacer críticos.' },
    { id: 'lag', name: 'Lag', power: 0, accuracy: 90, effect: 'debuff', stat: 'acc', stages: 2, unlock: { level: 10, friendship: 60, evolution: 1 }, description: 'Provoca lag al rival y baja mucho su precisión. Exclusivo desde la segunda forma.' },
    { id: 'jefe-final', name: 'Jefe final', power: 110, accuracy: 82, effect: 'damage', unlock: { level: 13, friendship: 72, evolution: 2 }, description: 'El ataque del último nivel. Exclusivo de la última forma.' },
  ],
};

export function getAllMoves(speciesId) {
  return [...GENERIC_MOVES, ...(FAMILY_MOVES[speciesId] ?? FAMILY_MOVES.green)];
}

export function getMove(speciesId, moveId) {
  return getAllMoves(speciesId).find((move) => move.id === moveId) ?? GENERIC_MOVES[0];
}

export function isMoveUnlocked(glob, move) {
  return (glob.level ?? 1) >= move.unlock.level
    && (glob.needs?.friendship ?? 0) >= move.unlock.friendship
    && (glob.evolution ?? 0) >= move.unlock.evolution;
}

export function getUnlockedMoves(glob) {
  return getAllMoves(glob.speciesId).filter((move) => isMoveUnlocked(glob, move));
}

export function getEquippedMoves(glob) {
  const unlocked = getUnlockedMoves(glob);
  const unlockedIds = new Set(unlocked.map((move) => move.id));
  const equipped = (glob.equippedMoves ?? []).filter((id) => unlockedIds.has(id)).slice(0, 4);
  if (!equipped.length) {
    return unlocked.slice(-4).map((move) => move.id);
  }
  return equipped;
}

export function describeMoveUnlock(move) {
  const parts = [`Nv. ${move.unlock.level}`];
  if (move.unlock.friendship) parts.push(`${move.unlock.friendship} de amistad`);
  if (move.unlock.evolution) parts.push(`forma ${move.unlock.evolution + 1}`);
  return parts.join(' · ');
}

/* ------------------------------------------------------------------ */
/* Accesorios                                                          */
/* ------------------------------------------------------------------ */

export const ACCESSORY_SLOTS = [
  { id: 'hat', label: 'Sombrero' },
  { id: 'face', label: 'Gafas o collar' },
  { id: 'body', label: 'Traje' },
  { id: 'hand', label: 'De mano' },
];

export const ACCESSORIES = [
  { id: 'cristalbrero', slot: 'hat', name: 'Cristalbrero', tags: ['covers-head', 'tall'], art: svgUri(`<g stroke="${INK}" stroke-width="5" stroke-linejoin="round"><path d="M12 72L50 12L88 72Z" fill="#61b8e8"/><circle cx="50" cy="56" r="18" fill="#f4cf4f"/><circle cx="34" cy="68" r="14" fill="#ffbfd2"/><circle cx="66" cy="68" r="14" fill="#d7d0ff"/><path d="M50 12L68 48L50 84L32 48Z" fill="#61b8e8" fill-opacity=".45"/></g>`) },
  { id: 'gorra-azul', slot: 'hat', name: 'Gorra azul', tags: ['covers-head'], art: svgUri(`<path d="M18 70c0-26 14-44 34-44s32 16 32 40z" fill="#61b8e8" stroke="${INK}" stroke-width="6"/><path d="M70 64c12 0 22 4 26 10H50z" fill="#3f8fc0" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/><circle cx="51" cy="25" r="6" fill="#fffefa" stroke="${INK}" stroke-width="4"/>`) },
  { id: 'lazo-rosa', slot: 'hat', name: 'Lazo rosa', tags: ['small'], art: svgUri(`<path d="M50 58L14 36v44zM50 58l36-22v44z" fill="#f18db3" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/><circle cx="50" cy="58" r="11" fill="#ffb3cf" stroke="${INK}" stroke-width="6"/>`) },
  { id: 'sombrero-copa', slot: 'hat', name: 'Sombrero de copa', tags: ['covers-head', 'tall'], art: svgUri(`<rect x="28" y="10" width="44" height="62" rx="4" fill="#1f2128"/><rect x="28" y="54" width="44" height="10" fill="#f18db3"/><rect x="8" y="70" width="84" height="14" rx="7" fill="#1f2128"/>`) },
  { id: 'corona-carton', slot: 'hat', name: 'Corona de cartón', tags: ['covers-head'], art: svgUri(`<path d="M12 82V34l20 20 18-30 18 30 20-20v48z" fill="#f4cf4f" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/><circle cx="50" cy="66" r="7" fill="#ff6575" stroke="${INK}" stroke-width="4"/>`) },
  { id: 'flor-pelo', slot: 'hat', name: 'Flor', tags: ['small'], art: svgUri(`<g fill="#fffefa" stroke="${INK}" stroke-width="5"><circle cx="50" cy="34" r="14"/><circle cx="68" cy="50" r="14"/><circle cx="50" cy="66" r="14"/><circle cx="32" cy="50" r="14"/></g><circle cx="50" cy="50" r="11" fill="#f4cf4f" stroke="${INK}" stroke-width="5"/>`) },
  { id: 'gorro-lana', slot: 'hat', name: 'Gorro de lana', tags: ['covers-head'], art: svgUri(`<path d="M16 76c0-32 16-50 34-50s34 18 34 50z" fill="#ff6575" stroke="${INK}" stroke-width="6"/><rect x="12" y="68" width="76" height="16" rx="8" fill="#fffefa" stroke="${INK}" stroke-width="6"/><circle cx="50" cy="20" r="10" fill="#fffefa" stroke="${INK}" stroke-width="5"/>`) },
  { id: 'gafas-sol', slot: 'face', kind: 'glasses', name: 'Gafas de sol', tags: ['glasses'], art: svgUri(`<path d="M4 34h92" stroke="${INK}" stroke-width="7" stroke-linecap="round"/><rect x="8" y="30" width="36" height="26" rx="10" fill="#1f2128"/><rect x="56" y="30" width="36" height="26" rx="10" fill="#1f2128"/><path d="M15 37h12" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".6"/>`, '0 0 100 70') },
  { id: 'gafas-redondas', slot: 'face', kind: 'glasses', name: 'Gafas redondas', tags: ['glasses'], art: svgUri(`<circle cx="27" cy="38" r="20" fill="#cdeefc" fill-opacity=".45" stroke="${INK}" stroke-width="6"/><circle cx="73" cy="38" r="20" fill="#cdeefc" fill-opacity=".45" stroke="${INK}" stroke-width="6"/><path d="M47 36h6" stroke="${INK}" stroke-width="6"/>`, '0 0 100 70') },
  { id: 'collar-perlas', slot: 'face', kind: 'necklace', name: 'Collar de perlas', tags: ['necklace'], art: svgUri(`<path d="M6 12c14 22 74 22 88 0" fill="none" stroke="${INK}" stroke-width="3"/>${[10, 22, 35, 50, 65, 78, 90].map((x, i) => `<circle cx="${x}" cy="${i === 3 ? 30 : i === 0 || i === 6 ? 16 : i === 1 || i === 5 ? 23 : 28}" r="6" fill="#fffefa" stroke="${INK}" stroke-width="3"/>`).join('')}`, '0 0 100 40') },
  { id: 'pajarita', slot: 'face', kind: 'necklace', name: 'Pajarita roja', tags: ['necklace'], art: svgUri(`<path d="M50 20L10 4v32zM50 20l40-16v32z" fill="#ff6575" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><rect x="42" y="12" width="16" height="16" rx="4" fill="#c93a4b" stroke="${INK}" stroke-width="4"/>`, '0 0 100 40') },
  { id: 'traje-marinero', slot: 'body', name: 'Traje de marinero', tags: ['suit'], art: svgUri(`<path d="M8 20h84l-12 70H20z" fill="#fffefa" fill-opacity=".92" stroke="${INK}" stroke-width="5"/><path d="M8 20l42 34 42-34" fill="#3f8fc0" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><path d="M42 54l8 12 8-12" fill="#ff6575" stroke="${INK}" stroke-width="4"/>`) },
  { id: 'capa-heroe', slot: 'body', name: 'Capa de héroe', tags: ['suit', 'back'], layer: 'back', art: svgUri(`<path d="M18 10h64l16 84H2z" fill="#ff6575" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><path d="M18 10h64" stroke="#f4cf4f" stroke-width="8"/>`) },
  { id: 'chaleco-deportivo', slot: 'body', name: 'Chaleco deportivo', tags: ['suit'], art: svgUri(`<path d="M10 22h80l-8 68H18z" fill="#45bf7f" fill-opacity=".9" stroke="${INK}" stroke-width="5"/><text x="50" y="72" font-family="Arial" font-weight="900" font-size="34" text-anchor="middle" fill="#fffefa" stroke="${INK}" stroke-width="2">1</text>`) },
  { id: 'globo-mano', slot: 'hand', name: 'Globo de feria', tags: ['hand'], art: svgUri(`<ellipse cx="50" cy="30" rx="24" ry="28" fill="#61b8e8" stroke="${INK}" stroke-width="5"/><path d="M50 58c-6 12 6 20 0 38" fill="none" stroke="${INK}" stroke-width="3"/>`) },
  { id: 'varita-estrella', slot: 'hand', name: 'Varita estrella', tags: ['hand'], art: svgUri(`<path d="M50 40v56" stroke="${INK}" stroke-width="7" stroke-linecap="round"/><path d="M50 4l9 18 20 3-14 14 3 20-18-9-18 9 3-20-14-14 20-3z" fill="#f4cf4f" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>`) },
  { id: 'piruleta', slot: 'hand', name: 'Piruleta', tags: ['hand'], art: svgUri(`<path d="M50 52v44" stroke="${INK}" stroke-width="7" stroke-linecap="round"/><circle cx="50" cy="30" r="26" fill="#f18db3" stroke="${INK}" stroke-width="5"/><path d="M50 30m-14 0a14 14 0 1 1 28 0a8 8 0 1 1-16 0" fill="none" stroke="#fffefa" stroke-width="5"/>`) },
];

export function getAccessory(id) {
  return ACCESSORIES.find((accessory) => accessory.id === id) ?? null;
}

// Compatibilidad según el diseño base de cada Glob.
// handForms: formas (índice de evolución) cuyo diseño permite sujetar objetos.
// blockedTags: etiquetas de accesorios que chocan con elementos del diseño base.
const ACCESSORY_RULES = {
  red: { handForms: [0], blockedTags: {} },
  green: { handForms: [], blockedTags: {} },
  yellow: { handForms: [], blockedTags: { hat: ['covers-head'] }, reason: 'Ducky Glob ya lleva su propio sombrero en el diseño base.' },
  black: { handForms: [], blockedTags: {} },
  blue: { handForms: [], blockedTags: { hat: ['covers-head', 'tall'] }, reason: 'El Glob Azul ya lleva su pastilla de jabón en la cabeza.' },
  white: { handForms: [], blockedTags: { hat: ['covers-head', 'tall'] }, reason: 'Los globos del Glob Blanco ocupan la zona de la cabeza.' },
  // La primera forma del Gris es Old Glob, que ya ocupa la cabeza con su tira de película.
  gray: { handForms: [], blockedTags: { hat: ['covers-head', 'tall'] }, reason: 'Old Glob y sus evoluciones ya tienen elementos que ocupan la cabeza.' },
  orange: { handForms: [], blockedTags: { hat: ['covers-head', 'tall'] }, reason: 'Los Globs naranjas ya llevan el gorro o el casco de su oficio.' },
  explosive: { handForms: [], blockedTags: { hat: ['tall'] }, reason: 'La mecha no deja sitio para un sombrero alto (y mejor no acercar nada).' },
  brown: { handForms: [], blockedTags: { hat: ['covers-head'] }, reason: 'Ese sombrero aplastaría su brote.' },
  marine: { handForms: [], blockedTags: { hat: ['covers-head', 'tall'] }, reason: 'Los piratas ya llevan su propio sombrero o pañuelo.' },
  electric: { handForms: [], blockedTags: {} },
  garnet: { handForms: [], blockedTags: { hat: ['tall'] }, reason: 'Su roca volcánica no deja sitio para un sombrero alto.' },
  pink: { handForms: [], blockedTags: { hat: ['covers-head', 'tall'] }, reason: 'Los cascos del Glob Rosa no dejan sitio para ese sombrero.' },
};

export function canEquipAccessory(glob, accessory) {
  if (!accessory) return { ok: false, reason: 'Accesorio desconocido.' };
  const rules = ACCESSORY_RULES[glob.speciesId] ?? { handForms: [], blockedTags: {} };
  if (accessory.slot === 'hand' && !rules.handForms.includes(glob.evolution ?? 0)) {
    return { ok: false, reason: 'El diseño de esta forma no le permite sujetar objetos.' };
  }
  const blocked = rules.blockedTags[accessory.slot] ?? [];
  if (accessory.tags.some((tag) => blocked.includes(tag))) {
    return { ok: false, reason: rules.reason ?? 'No es compatible con el diseño de este Glob.' };
  }
  return { ok: true };
}

/* ------------------------------------------------------------------ */
/* Objetos de los paseos: basura y exclusivos de las tiendas de gangas */
/* ------------------------------------------------------------------ */

const TRASH = [
  ['lata-vieja', 'Lata vieja', 3, '#9aa3ad'],
  ['calcetin-perdido', 'Calcetín perdido', 2, '#f18db3'],
  ['tapon-brillante', 'Tapón brillante', 5, '#f4cf4f'],
  ['periodico-mojado', 'Periódico mojado', 1, '#d8d2c4'],
  ['juguete-roto', 'Juguete roto', 6, '#61b8e8'],
  ['reloj-parado', 'Reloj parado', 12, '#c9a24a'],
];

const EXCLUSIVES = [
  { id: 'gelatina-turbo', category: 'food', name: 'Gelatina turbo', price: 24, changes: { food: 30, fun: 4 }, staminaBoost: 6, color: '#ff6575', description: 'Exclusivo de gangas. Alimenta y aumenta un poco el rendimiento.' },
  { id: 'barrita-paseo', category: 'food', name: 'Barrita de paseo', price: 18, changes: { food: 24 }, staminaBoost: 4, color: '#c9a24a', description: 'Exclusivo de gangas. Pensada para Globs paseadores.' },
  { id: 'agua-de-fuente', category: 'drink', name: 'Agua de la fuente', price: 14, changes: { water: 42, fun: 5 }, color: '#61b8e8', description: 'Exclusivo de gangas. Agua fresquísima de la plaza.' },
  { id: 'tonico-nado', category: 'drink', name: 'Tónico de nado', price: 32, changes: { water: 26 }, swimBoost: 6, color: '#3f8fc0', description: 'Exclusivo de gangas. Mejora un poco su natación.' },
  { id: 'espuma-nube', category: 'clean', name: 'Espuma de nube', price: 20, changes: { clean: 48, friendship: 2 }, color: '#fffefa', description: 'Exclusivo de gangas. Una espuma suave como una nube.' },
];

function trashArt(color) {
  return svgUri(`<ellipse cx="50" cy="88" rx="30" ry="6" fill="${INK}" opacity=".15"/><path d="M26 30l48-8 6 56-56 6z" fill="${color}" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/><path d="M36 46l26-4M38 60l22-3" stroke="${INK}" stroke-width="4" stroke-linecap="round" opacity=".5"/>`);
}

function exclusiveArt(color) {
  return svgUri(`<ellipse cx="50" cy="90" rx="30" ry="6" fill="${INK}" opacity=".15"/><rect x="22" y="24" width="56" height="62" rx="16" fill="${color}" stroke="${INK}" stroke-width="6"/><path d="M50 36l6 12 13 2-9 9 2 13-12-6-12 6 2-13-9-9 13-2z" fill="#f4cf4f" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`);
}

export function createWorldItems() {
  const trash = TRASH.map(([id, name, sellValue, color], index) => ({
    id, category: 'etc', name,
    description: `Basura encontrada en un paseo. Puedes venderla por ${sellValue} PyCoins en Segunda mano.`,
    art: trashArt(color), cost: 0, sellValue, currency: 'pycoins', xpGrant: 0, ownership: 'consumable',
    interaction: { type: 'drop-on-glob', target: 'glob', minDistance: 0 }, changes: {}, effect: 'feed',
    activity: null, xp: 0, reward: 0, reaction: 'no quiere saber nada de esto', unlock: { type: 'walk' },
    tier: index + 1, shopHidden: true, isTrash: true,
  }));
  const exclusives = EXCLUSIVES.map((entry, index) => ({
    id: entry.id, category: entry.category, name: entry.name, description: entry.description,
    art: exclusiveArt(entry.color), cost: entry.price, currency: 'pycoins', xpGrant: 4, ownership: 'consumable',
    interaction: { type: 'drop-on-glob', target: 'glob', minDistance: 0 }, changes: entry.changes,
    effect: entry.category === 'food' ? 'feed' : entry.category === 'drink' ? 'water' : 'bath',
    activity: null, xp: 0, reward: 0, reaction: `disfruta de ${entry.name.toLowerCase()}`,
    unlock: { type: 'bargain' }, tier: 20 + index, shopHidden: true, exclusive: true,
    staminaBoost: entry.staminaBoost ?? 0, swimBoost: entry.swimBoost ?? 0,
  }));
  return [...trash, ...exclusives];
}

export const TRASH_IDS = TRASH.map(([id]) => id);
export const EXCLUSIVE_IDS = EXCLUSIVES.map((entry) => entry.id);

// Las canciones de la Cuerda Rítmica son la banda sonora: ver soundtrack-data.js.
