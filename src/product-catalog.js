const PALETTE = ['#2fc67c', '#4fb7ed', '#ff7fab', '#ffd447', '#272a32'];

export const PRODUCT_CATEGORIES = [
  { id: 'food', label: 'Comida', icon: '●' },
  { id: 'drink', label: 'Bebidas', icon: '◆' },
  { id: 'clean', label: 'Limpieza', icon: '✦' },
  { id: 'ball', label: 'Pelotas', icon: '●' },
  { id: 'frisbee', label: 'Frisbees', icon: '◒' },
  { id: 'rope', label: 'Cuerdas', icon: '∩' },
  { id: 'bone', label: 'Huesos', icon: '⊐' },
];

const PRODUCT_NAMES = {
  food: [
    ['glob-kibble', 'Croquetas Glob'], ['glob-cookies', 'Galletas Glob'], ['apple-bites', 'Manzana cortada'],
    ['special-stew', 'Guiso especial'], ['carrot-bites', 'Bocaditos de zanahoria'], ['soft-rice', 'Arroz suave'],
    ['garden-soup', 'Sopa del jardín'], ['energy-bowl', 'Cuenco energético'], ['duck-crackers', 'Crackers Ducky'],
    ['star-pasta', 'Pasta estelar'], ['park-picnic', 'Picnic del parque'], ['champion-stew', 'Guiso campeón'],
    ['rainbow-bites', 'Bocaditos arcoíris'], ['glob-banquet', 'Banquete Glob'], ['legend-cake', 'Pastel de leyenda'],
  ],
  drink: [
    ['fresh-water', 'Agua fresca'], ['ice-water', 'Agua con hielo'], ['berry-shake', 'Batido de frutas'],
    ['apple-juice', 'Zumo de manzana'], ['mint-water', 'Agua de menta'], ['garden-smoothie', 'Batido del jardín'],
    ['energy-drink', 'Bebida energética', {
      description: 'Da un respiro de 13 puntos para seguir entrenando hoy.',
      trainingRest: 13,
      reaction: 'recupera un pequeño respiro para entrenar',
    }],
    ['duck-lemonade', 'Limonada Ducky'], ['cloud-water', 'Agua de nube'],
    ['star-shake', 'Batido estelar'], ['park-punch', 'Ponche del parque'],
    ['champion-juice', 'Zumo campeón', {
      description: 'Da un respiro de 13 puntos para seguir entrenando hoy.',
      trainingRest: 13,
      reaction: 'recupera un pequeño respiro para entrenar',
    }],
    ['rainbow-smoothie', 'Batido arcoíris'], ['glob-tonic', 'Tónico Glob', {
      description: 'Da un respiro de 13 puntos para seguir entrenando hoy.',
      trainingRest: 13,
      reaction: 'recupera un pequeño respiro para entrenar',
    }],
    ['legend-elixir', 'Elixir de leyenda'],
    ['glob-coffee', 'Café Glob', {
      description: 'Mantiene el sueño durante 3 horas. Da energía, pero no recupera el descanso ya perdido.',
      cost: 8, currency: 'pycoins', unlock: { type: 'starter' }, tier: 2, xpGrant: 0, changes: { water: 5 }, restProtectionHours: 3,
      reaction: 'se queda bien despierto durante unas horas',
    }],
    ['warm-milk', 'Leche templada', {
      description: 'Recupera 35 puntos de sueño y ayuda al Glob a relajarse.',
      cost: 7, currency: 'pycoins', unlock: { type: 'starter' }, tier: 2, xpGrant: 0, changes: { water: 10, friendship: 0.4 }, restBoost: 35,
      reaction: 'se relaja y recupera sueño',
    }],
  ],
  clean: [
    ['bubble-shampoo', 'Champú de burbujas'], ['soft-sponge', 'Esponja suave'], ['care-brush', 'Cepillo de cuidado'],
    ['fresh-soap', 'Jabón fresco'], ['cotton-towel', 'Toalla de algodón'], ['mint-shampoo', 'Champú de menta'],
    ['massage-brush', 'Cepillo de masaje'], ['duck-soap', 'Jabón Ducky'], ['cloud-sponge', 'Esponja nube'],
    ['star-shampoo', 'Champú estelar'], ['silk-towel', 'Toalla de seda'], ['contest-comb', 'Peine de concurso'],
    ['rainbow-soap', 'Jabón arcoíris'], ['glob-care-kit', 'Kit de cuidado Glob'], ['legend-shampoo', 'Champú de leyenda'],
  ],
  ball: [
    ['green-ball', 'Pelota verde'], ['star-ball', 'Pelota estelar'], ['soft-ball', 'Pelota blanda'],
    ['blue-bounce-ball', 'Pelota rebote azul'], ['pink-fast-ball', 'Pelota veloz rosa'], ['yellow-spring-ball', 'Pelota resorte amarilla'],
    ['heavy-ball', 'Pelota pesada'], ['duck-ball', 'Pelota Ducky'], ['curve-ball', 'Pelota curva'],
    ['night-ball', 'Pelota nocturna'], ['park-ball', 'Pelota de parque'], ['contest-ball', 'Pelota de concurso'],
    ['rainbow-ball', 'Pelota arcoíris'], ['glob-pro-ball', 'Pelota Glob Pro'], ['legend-ball', 'Pelota de leyenda'],
  ],
  frisbee: [
    ['sky-frisbee', 'Frisbee celeste'], ['green-frisbee', 'Frisbee verde'], ['soft-frisbee', 'Frisbee blando'],
    ['pink-frisbee', 'Frisbee rosa'], ['yellow-frisbee', 'Frisbee solar'], ['swift-frisbee', 'Frisbee veloz'],
    ['stable-frisbee', 'Frisbee estable'], ['duck-frisbee', 'Frisbee Ducky'], ['curve-frisbee', 'Frisbee curvo'],
    ['night-frisbee', 'Frisbee nocturno'], ['park-frisbee', 'Frisbee de parque'], ['contest-frisbee', 'Frisbee de concurso'],
    ['rainbow-frisbee', 'Frisbee arcoíris'], ['glob-pro-frisbee', 'Frisbee Glob Pro'], ['legend-frisbee', 'Frisbee de leyenda'],
  ],
  rope: [
    ['jump-rope', 'Cuerda de salto'], ['green-rope', 'Cuerda verde'], ['soft-rope', 'Cuerda suave'],
    ['blue-rhythm-rope', 'Cuerda ritmo azul'], ['pink-speed-rope', 'Cuerda veloz rosa'], ['yellow-beat-rope', 'Cuerda compás amarillo'],
    ['long-rope', 'Cuerda larga'], ['duck-rope', 'Cuerda Ducky'], ['double-rope', 'Cuerda doble'],
    ['night-rope', 'Cuerda nocturna'], ['park-rope', 'Cuerda de parque'], ['contest-rope', 'Cuerda de concurso'],
    ['rainbow-rope', 'Cuerda arcoíris'], ['glob-pro-rope', 'Cuerda Glob Pro'], ['legend-rope', 'Cuerda de leyenda'],
  ],
  // Huesos de juguete: entrenan el aguante (cansarse menos). Solo afectan a las competiciones.
  bone: [
    ['chew-bone', 'Hueso para morder'], ['soft-bone', 'Hueso blando'], ['green-bone', 'Hueso verde'],
    ['blue-bone', 'Hueso azul'], ['pink-bone', 'Hueso rosa'], ['yellow-bone', 'Hueso amarillo'],
    ['heavy-bone', 'Hueso pesado'], ['duck-bone', 'Hueso Ducky'], ['long-bone', 'Hueso largo'],
    ['night-bone', 'Hueso nocturno'], ['park-bone', 'Hueso de parque'], ['contest-bone', 'Hueso de concurso'],
    ['rainbow-bone', 'Hueso arcoíris'], ['glob-pro-bone', 'Hueso Glob Pro'], ['legend-bone', 'Hueso de leyenda'],
  ],
};

// El color del dibujo sale del nombre: un «Frisbee azul» tiene que ser azul.
const NAME_COLORS = [
  [/café/i, '#8b5a2b'],
  [/leche/i, '#f3e6c8'],
  [/arcoíris/i, 'rainbow'],
  [/verde/i, '#2fc67c'],
  [/azul|celeste|nube/i, '#4fb7ed'],
  [/rosa/i, '#ff7fab'],
  [/amarill|solar|ducky|dorad/i, '#ffd447'],
  [/nocturn/i, '#2b2d52'],
  [/roj|campeón/i, '#ff6575'],
  [/estelar|leyenda/i, '#f4cf4f'],
];

function colorFromName(name) {
  const match = NAME_COLORS.find(([pattern]) => pattern.test(name));
  return match ? match[1] : null;
}

const XP_REQUIREMENTS = [60, 140, 240, 380, 560, 780];
// Cinco niveles de competición; los dos últimos premios se consiguen en el Campeonato.
const CONTEST_DIFFICULTIES = ['novato', 'aprendiz', 'veterano', 'maestro', 'campeonato', 'campeonato'];

function unlockFor(category, index) {
  if (index < 3) return { type: 'starter' };
  if (index < 9) return { type: 'xp', amount: XP_REQUIREMENTS[index - 3] };
  return { type: 'contest', contest: category, difficulty: CONTEST_DIFFICULTIES[index - 9] };
}

function svgArt(category, index, name = '') {
  const named = colorFromName(name);
  // Arcoíris: rosa, amarillo y azul. Color del nombre: el dibujo es de ese color con detalles claros.
  const primary = named === 'rainbow' ? '#f18db3' : named ?? PALETTE[index % PALETTE.length];
  const secondary = named === 'rainbow' ? '#f4cf4f' : named ? '#fffefa' : PALETTE[(index + 2) % PALETTE.length];
  const accent = named === 'rainbow' ? '#61b8e8' : PALETTE[(index + 3) % PALETTE.length];
  const stroke = '#1f2128';
  const shine = '<circle cx="91" cy="75" r="12" fill="#fff" opacity=".55"/>';
  let shape = '';

  if (category === 'food') {
    shape = `<path d="M43 111h170l-20 92c-3 15-17 26-33 26H96c-16 0-30-11-33-26z" fill="${primary}" stroke="${stroke}" stroke-width="10"/><ellipse cx="128" cy="111" rx="85" ry="31" fill="#fffefa" stroke="${stroke}" stroke-width="10"/><g fill="${secondary}" stroke="${stroke}" stroke-width="6"><circle cx="87" cy="106" r="14"/><circle cx="124" cy="118" r="16"/><circle cx="162" cy="104" r="14"/></g>`;
  } else if (category === 'drink') {
    shape = `<path d="M94 34h68v38l17 25v109c0 15-12 27-27 27h-48c-15 0-27-12-27-27V97l17-25z" fill="#fffefa" stroke="${stroke}" stroke-width="10"/><path d="M78 126h100v79c0 16-13 28-29 28h-42c-16 0-29-12-29-28z" fill="${primary}"/><path d="M98 34h60" stroke="${stroke}" stroke-width="11" stroke-linecap="round"/>${shine}`;
  } else if (category === 'clean') {
    shape = `<rect x="57" y="68" width="142" height="164" rx="34" fill="${primary}" stroke="${stroke}" stroke-width="10"/><path d="M101 34h54v35h-54z" fill="${accent}" stroke="${stroke}" stroke-width="9"/><path d="M128 113c22 25 30 39 30 55a30 30 0 1 1-60 0c0-16 8-30 30-55z" fill="#fff" stroke="${stroke}" stroke-width="8"/><circle cx="194" cy="55" r="15" fill="${secondary}" stroke="${stroke}" stroke-width="6"/>`;
  } else if (category === 'ball') {
    shape = `<circle cx="128" cy="128" r="94" fill="${primary}" stroke="${stroke}" stroke-width="11"/><path d="M72 53c31 31 28 67-8 97M184 53c-31 31-28 67 8 97M49 166c51-19 107-19 158 0" fill="none" stroke="${secondary}" stroke-width="10"/>${shine}`;
  } else if (category === 'frisbee') {
    shape = `<path d="M28 126c0-42 45-78 100-78s100 36 100 78v34c0 31-45 55-100 55S28 191 28 160z" fill="${primary}" stroke="${stroke}" stroke-width="11"/><ellipse cx="128" cy="126" rx="100" ry="78" fill="${primary}" stroke="${stroke}" stroke-width="11"/><ellipse cx="128" cy="126" rx="58" ry="36" fill="${secondary}" stroke="${stroke}" stroke-width="9"/><ellipse cx="128" cy="121" rx="27" ry="14" fill="${accent}"/>`;
  } else if (category === 'bone') {
    shape = `<g fill="${primary}" stroke="${stroke}" stroke-width="10"><circle cx="64" cy="98" r="27"/><circle cx="64" cy="158" r="27"/><circle cx="192" cy="98" r="27"/><circle cx="192" cy="158" r="27"/></g><rect x="62" y="102" width="132" height="52" rx="12" fill="${primary}"/><path d="M78 102h100M78 154h100" stroke="${stroke}" stroke-width="10" stroke-linecap="round"/><path d="M96 120h48" stroke="${secondary}" stroke-width="8" stroke-linecap="round" opacity=".8"/>`;
  } else {
    shape = `<path d="M62 64c-18 28-25 64-16 98 10 39 41 66 82 66s72-27 82-66c9-34 2-70-16-98" fill="none" stroke="${primary}" stroke-width="14" stroke-linecap="round"/><path d="M60 84L36 44c-6-10-2-23 8-29s23-2 29 8l24 40zM196 84l24-40c6-10 2-23-8-29s-23-2-29 8l-24 40z" fill="${secondary}" stroke="${stroke}" stroke-width="9"/>`;
  }

  const pattern = index >= 12 ? `<path d="M128 40l13 27 30 4-22 21 6 30-27-14-27 14 6-30-22-21 30-4z" fill="${accent}" stroke="${stroke}" stroke-width="5"/>` : '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><ellipse cx="128" cy="229" rx="82" ry="13" fill="${stroke}" opacity=".13"/>${shape}${pattern}</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

function productDescription(category, index) {
  const tier = index < 3 ? 'Un producto básico y fiable.' : index < 9 ? 'Se desbloquea al ganar experiencia de cuidador.' : 'Recompensa especial de concurso o de otras actividades.';
  const purpose = {
    food: 'Alimenta y reconforta al Glob.', drink: 'Hidrata y refresca al Glob.', clean: 'Ayuda a mantenerlo limpio.',
    ball: 'Entrena la velocidad: corre más rápido.', frisbee: 'Entrena la recogida: atrapa con más facilidad.', rope: 'Entrena la concentración: reacciona antes y se distrae menos.',
    bone: 'Entrena el aguante: se cansa menos en las competiciones.',
  }[category];
  const experienceNote = ['food', 'drink', 'clean'].includes(category) && index >= 9 ? ' También aporta experiencia.' : '';
  return `${purpose} ${tier}${experienceNote}`;
}

function makeProduct(category, entry, index, artOverrides) {
  const [id, name, overrides = {}] = entry;
  const isCare = ['food', 'drink', 'clean'].includes(category);
  const isCleaningTool = category === 'clean' && /(sponge|brush|towel|comb|kit)/.test(id);
  const ownership = isCare && !isCleaningTool ? 'consumable' : 'durable';
  const activity = category === 'rope' ? 'jump' : ['ball', 'frisbee'].includes(category) ? 'ball' : category === 'bone' ? 'race' : null;
  const interactionType = category === 'food' || category === 'drink' ? 'drop-on-glob'
    : category === 'clean' ? (isCleaningTool ? 'scrub' : 'drop-on-glob')
      : category === 'rope' ? 'place-in-room' : 'throw';
  const priceBase = { food: 3, drink: 2, clean: 5, ball: 16, frisbee: 20, rope: 22, bone: 18 }[category];
  const changes = category === 'food' ? { food: 17 + index * 2, friendship: 0.5 + index * 0.08 }
    : category === 'drink' ? { water: 22 + index * 1.7, fun: index > 5 ? 2 : 0 }
      : category === 'clean' ? { clean: 20 + index * 1.8, friendship: isCleaningTool ? 1.5 : 0.5 }
        : { fun: 15 + index * 0.7, friendship: 1.5, food: -2, water: -3 };

  const currency = index >= 9 ? 'globets' : 'pycoins';
  const cost = currency === 'globets' ? 3 + (index - 9) * 2 : priceBase + index * (isCare ? 2 : 6);
  const xpGrant = isCare && index >= 9 ? 5 + (index - 9) * 3 : 0;

  const product = {
    id, category, name,
    description: productDescription(category, index),
    art: artOverrides[id] ?? svgArt(category, index, name),
    cost,
    currency,
    xpGrant,
    ownership,
    interaction: { type: interactionType, target: category === 'rope' ? 'room' : 'glob', minDistance: interactionType === 'scrub' ? 75 : 0 },
    changes,
    effect: category === 'food' ? 'feed' : category === 'drink' ? 'water' : category === 'clean' ? (isCleaningTool ? 'pet' : 'bath') : 'ball',
    activity,
    xp: activity ? 8 + index : 0,
    reward: activity ? 3 + Math.floor(index / 4) : 0,
    reaction: activity ? `ha completado el entrenamiento con ${name.toLowerCase()}` : `disfruta de ${name.toLowerCase()}`,
    unlock: unlockFor(category, index),
    tier: index + 1,
  };
  return {
    ...product,
    ...overrides,
    changes: { ...product.changes, ...(overrides.changes ?? {}) },
    interaction: { ...product.interaction, ...(overrides.interaction ?? {}) },
  };
}

export function createProductCatalog(artOverrides = {}) {
  return PRODUCT_CATEGORIES.flatMap((category) => PRODUCT_NAMES[category.id].map((entry, index) => makeProduct(category.id, entry, index, artOverrides)));
}
