import woodFence from '../Recursos/Muebles de Familia Naranja (Trampas)/Wood Fence (TR1).png';
import glimmyFence from '../Recursos/Muebles de Familia Naranja (Trampas)/Glimmy Fence (TR2).png';
import plankedFence from '../Recursos/Muebles de Familia Naranja (Trampas)/Planked Fence (TR3).png';
import discoFence from '../Recursos/Muebles de Familia Naranja (Trampas)/Disco Fence (TR4).png';

// Tienda de interiorismo: muebles que se colocan en la habitación, y paredes y suelos
// (mucho más caros, sobre todo en Globets).

const svg = (body, viewBox = '0 0 120 120') => `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" fill="none" stroke="#1f2128" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">${body}</svg>`)}`;

const ART = {
  cushion: svg('<ellipse cx="60" cy="86" rx="50" ry="22" fill="#f18db3"/><ellipse cx="60" cy="80" rx="34" ry="12" fill="#f7b8cf"/>'),
  plant: svg('<path d="M60 70 C40 50 30 30 42 18 C56 30 60 50 60 70Z" fill="#45bf7f"/><path d="M60 70 C80 48 92 34 82 20 C66 32 62 50 60 70Z" fill="#45bf7f"/><path d="M38 70 H82 L76 110 H44 Z" fill="#c96f45"/>'),
  lamp: svg('<path d="M36 14 H84 L96 46 H24 Z" fill="#f4cf4f"/><path d="M60 46 V104"/><path d="M38 108 H82" stroke-width="8"/>'),
  shelf: svg('<rect x="16" y="12" width="88" height="98" rx="6" fill="#b07a4f"/><path d="M16 44 H104 M16 78 H104"/><rect x="28" y="22" width="12" height="20" fill="#61b8e8"/><rect x="44" y="26" width="12" height="16" fill="#f18db3"/><rect x="70" y="54" width="22" height="22" rx="11" fill="#f4cf4f"/><rect x="30" y="88" width="30" height="18" fill="#45bf7f"/>'),
  table: svg('<ellipse cx="60" cy="48" rx="46" ry="14" fill="#e9c08a"/><path d="M36 58 L30 108 M84 58 L90 108 M60 62 V110"/>'),
  frame: svg('<rect x="14" y="14" width="92" height="76" rx="6" fill="#fffefa"/><rect x="24" y="24" width="72" height="56" fill="#ccecf5"/><circle cx="46" cy="46" r="9" fill="#f4cf4f"/><path d="M24 80 L52 56 L68 70 L80 60 L96 80 Z" fill="#45bf7f"/>', '0 0 120 104'),
  ballPit: svg('<path d="M10 60 H110 L100 110 H20 Z" fill="#61b8e8"/><circle cx="34" cy="56" r="11" fill="#f18db3"/><circle cx="56" cy="50" r="11" fill="#f4cf4f"/><circle cx="78" cy="56" r="11" fill="#45bf7f"/><circle cx="96" cy="52" r="9" fill="#fffefa"/>'),
  speaker: svg('<rect x="28" y="12" width="64" height="98" rx="10" fill="#2b2d42"/><circle cx="60" cy="40" r="14" fill="#5b3e8c"/><circle cx="60" cy="80" r="20" fill="#5b3e8c"/><circle cx="60" cy="80" r="7" fill="#f4cf4f"/>'),
};

// size: ancho en % de la habitación. place: 'floor' (de pie en el suelo) o 'wall' (colgado).
export const FURNITURE = [
  { id: 'cojin-cama', name: 'Cojín cama', description: 'Un cojín blandito para las siestas.', art: ART.cushion, size: 26, cost: 60, currency: 'pycoins', place: 'floor' },
  { id: 'planta', name: 'Planta en maceta', description: 'Un toque verde para la habitación.', art: ART.plant, size: 14, cost: 45, currency: 'pycoins', place: 'floor' },
  { id: 'lampara', name: 'Lámpara de pie', description: 'Luz cálida para las tardes.', art: ART.lamp, size: 14, cost: 70, currency: 'pycoins', place: 'floor' },
  { id: 'mesita', name: 'Mesita redonda', description: 'Para dejar los juguetes encima.', art: ART.table, size: 20, cost: 55, currency: 'pycoins', place: 'floor' },
  { id: 'estanteria', name: 'Estantería', description: 'Libros, juguetes y recuerdos.', art: ART.shelf, size: 20, cost: 90, currency: 'pycoins', place: 'floor' },
  { id: 'cuadro', name: 'Cuadro de paisaje', description: 'Se cuelga en la pared.', art: ART.frame, size: 18, cost: 80, currency: 'pycoins', place: 'wall' },
  { id: 'piscina-bolas', name: 'Piscina de bolas', description: 'El sitio favorito para jugar.', art: ART.ballPit, size: 29, cost: 6, currency: 'globets', place: 'floor' },
  { id: 'altavoz', name: 'Altavoz Glob', description: 'Para las fiestas del DJ Glob.', art: ART.speaker, size: 13, cost: 8, currency: 'globets', place: 'floor' },
  { id: 'valla-madera', name: 'Valla de madera', description: 'Mueble de la Familia Naranja.', art: woodFence, size: 23, cost: 40, currency: 'pycoins', place: 'floor', family: 'orange' },
  { id: 'valla-glimmy', name: 'Valla Glimmy', description: 'Mueble de la Familia Naranja.', art: glimmyFence, size: 23, cost: 5, currency: 'globets', place: 'floor', family: 'orange' },
  { id: 'valla-tablones', name: 'Valla de tablones', description: 'Mueble de la Familia Naranja.', art: plankedFence, size: 23, cost: 9, currency: 'globets', place: 'floor', family: 'orange' },
  { id: 'valla-disco', name: 'Valla disco', description: 'Mueble de la Familia Naranja.', art: discoFence, size: 23, cost: 14, currency: 'globets', place: 'floor', family: 'orange' },
  { id: 'crystal-furniture', name: 'Mueble cristalado', description: 'Cristales azul, amarillo y rosa pastel.', art: svg('<g><path d="M20 82L60 18L100 82Z" fill="#61b8e8"/><circle cx="60" cy="52" r="18" fill="#f4cf4f"/><circle cx="42" cy="72" r="14" fill="#ffbfd2"/><path d="M60 18L78 54L60 90L42 54Z" fill="#61b8e8" fill-opacity=".55"/></g>'), size: 24, cost: 0, currency: 'pycoins', place: 'floor', exclusiveReward: true },
  { id: 'lilac-orb', name: 'Orbe cristalino', description: 'Orbe lila con una estrella cian de cuatro puntas y otra azul.', art: svg('<g><circle cx="60" cy="60" r="40" fill="#b99cff" stroke="#272a32" stroke-width="6"/><path d="M60 22L68 52L98 60L68 68L60 98L52 68L22 60L52 52Z" fill="#61b8e8"/><path d="M60 34L66 54L86 60L66 66L60 86L54 66L34 60L54 54Z" fill="#4fb7ed"/></g>'), size: 20, cost: 0, currency: 'pycoins', place: 'floor', exclusiveReward: true },
  { id: 'clock-furniture', name: 'Reloj de engranajes', description: 'Un reloj con engranajes verdes.', art: svg('<g><circle cx="60" cy="60" r="42" fill="#45bf7f"/><circle cx="60" cy="60" r="30" fill="#fffefa"/><path d="M60 60V38M60 60L76 72" stroke="#272a32" stroke-width="6"/><g fill="#45bf7f"><circle cx="28" cy="28" r="11"/><circle cx="92" cy="28" r="11"/><circle cx="92" cy="92" r="11"/><circle cx="28" cy="92" r="11"/></g></g>'), size: 22, cost: 0, currency: 'pycoins', place: 'floor', exclusiveReward: true },
];

// Paredes y suelos: un cambio de estilo cuesta mucho más que un mueble.
export const WALLS = [
  { id: 'cielo', name: 'Cielo claro', background: '#ccecf5', cost: 0, currency: 'pycoins' },
  { id: 'menta', name: 'Menta', background: '#cdeedc', cost: 420, currency: 'pycoins' },
  { id: 'melocoton', name: 'Melocotón', background: '#fbdcc8', cost: 420, currency: 'pycoins' },
  { id: 'lavanda', name: 'Lavanda a rayas', background: 'repeating-linear-gradient(90deg, #ddd3f5 0 28px, #cfc2ef 28px 56px)', cost: 10, currency: 'globets' },
  { id: 'ladrillo', name: 'Ladrillo', background: 'repeating-linear-gradient(0deg, transparent 0 26px, rgba(120,52,30,.35) 26px 29px), repeating-linear-gradient(90deg, #d98d6b 0 58px, #c97c5b 58px 61px)', cost: 14, currency: 'globets' },
  { id: 'noche', name: 'Noche estrellada', background: 'radial-gradient(circle at 20% 30%, #fff 0 2px, transparent 3px), radial-gradient(circle at 70% 20%, #fff 0 2px, transparent 3px), radial-gradient(circle at 45% 60%, #fff 0 1.5px, transparent 2.5px), radial-gradient(circle at 85% 55%, #fff 0 2px, transparent 3px), linear-gradient(#2b2d42, #5b3e8c)', cost: 18, currency: 'globets' },
];

export const FLOORS = [
  { id: 'arena', name: 'Arena', background: '#f8df7f', cost: 0, currency: 'pycoins' },
  { id: 'moqueta', name: 'Moqueta rosa', background: '#f3b9cf', cost: 360, currency: 'pycoins' },
  { id: 'madera', name: 'Parqué', background: 'repeating-linear-gradient(90deg, #c98f5b 0 70px, #b97f4d 70px 73px)', cost: 480, currency: 'pycoins' },
  { id: 'baldosas', name: 'Baldosas', background: 'repeating-conic-gradient(#fffefa 0 25%, #d9dde3 0 50%) 0 0 / 56px 56px', cost: 11, currency: 'globets' },
  { id: 'cesped', name: 'Césped', background: 'repeating-linear-gradient(100deg, #7ccf7f 0 6px, #6cc06f 6px 12px)', cost: 13, currency: 'globets' },
];

export const MAX_PLACED_FURNITURE = 12;

export function getFurniture(id) {
  return FURNITURE.find((item) => item.id === id) ?? null;
}

export function getWall(id) {
  return WALLS.find((wall) => wall.id === id) ?? WALLS[0];
}

export function getFloor(id) {
  return FLOORS.find((floor) => floor.id === id) ?? FLOORS[0];
}

export function createHome() {
  return { wall: 'cielo', floor: 'arena', walls: ['cielo'], floors: ['arena'], furniture: {}, placed: [], nextUid: 1 };
}

// Repara una casa guardada (partidas antiguas o datos incompletos).
export function normalizeHome(home) {
  const base = createHome();
  if (!home || typeof home !== 'object') return base;
  const walls = Array.isArray(home.walls) ? home.walls.filter((id) => WALLS.some((wall) => wall.id === id)) : [];
  const floors = Array.isArray(home.floors) ? home.floors.filter((id) => FLOORS.some((floor) => floor.id === id)) : [];
  const furniture = {};
  Object.entries(home.furniture ?? {}).forEach(([id, count]) => {
    if (getFurniture(id) && Number(count) > 0) furniture[id] = Math.floor(Number(count));
  });
  const placed = (Array.isArray(home.placed) ? home.placed : [])
    .filter((entry) => entry && getFurniture(entry.id))
    .map((entry) => ({ uid: Number(entry.uid) || 0, id: entry.id, x: clampPosition(entry.x, 4, 96), y: clampPosition(entry.y, 8, 98), flip: Boolean(entry.flip) }));
  const result = {
    wall: walls.includes(home.wall) ? home.wall : 'cielo',
    floor: floors.includes(home.floor) ? home.floor : 'arena',
    walls: [...new Set(['cielo', ...walls])],
    floors: [...new Set(['arena', ...floors])],
    furniture,
    placed: [],
    nextUid: Math.max(1, Number(home.nextUid) || 1),
  };
  // Nunca hay más muebles colocados que comprados.
  placed.forEach((entry) => {
    const used = result.placed.filter((other) => other.id === entry.id).length;
    if (used < (furniture[entry.id] ?? 0) && result.placed.length < MAX_PLACED_FURNITURE) {
      if (!entry.uid || result.placed.some((other) => other.uid === entry.uid)) entry.uid = result.nextUid++;
      result.nextUid = Math.max(result.nextUid, entry.uid + 1);
      result.placed.push(entry);
    }
  });
  return result;
}

function clampPosition(value, min, max) {
  const number = Number(value);
  if (!Number.isFinite(number)) return (min + max) / 2;
  return Math.max(min, Math.min(max, number));
}

function findDecor(kind, id) {
  if (kind === 'furniture') return getFurniture(id);
  if (kind === 'wall') return WALLS.find((wall) => wall.id === id) ?? null;
  if (kind === 'floor') return FLOORS.find((floor) => floor.id === id) ?? null;
  return null;
}

export function isDecorOwned(state, kind, id) {
  if (kind === 'wall') return state.home.walls.includes(id);
  if (kind === 'floor') return state.home.floors.includes(id);
  return (state.home.furniture[id] ?? 0) > 0;
}

// Compra un mueble (se puede tener varios), una pared o un suelo (una sola vez).
export function buyDecor(state, kind, id) {
  const item = findDecor(kind, id);
  if (!item) return { ok: false, reason: 'unknown' };
  if (kind !== 'furniture' && isDecorOwned(state, kind, id)) return { ok: false, reason: 'owned' };
  const currency = item.currency ?? 'pycoins';
  if ((state.currencies[currency] ?? 0) < item.cost) return { ok: false, reason: 'money', currency };
  state.currencies[currency] -= item.cost;
  if (kind === 'wall') state.home.walls.push(id);
  else if (kind === 'floor') state.home.floors.push(id);
  else state.home.furniture[id] = (state.home.furniture[id] ?? 0) + 1;
  return { ok: true, item };
}

export function applyDecor(state, kind, id) {
  if (!isDecorOwned(state, kind, id)) return false;
  if (kind === 'wall') state.home.wall = id;
  else if (kind === 'floor') state.home.floor = id;
  else return false;
  return true;
}

// Muebles comprados que aún no están en la habitación.
export function getStoredFurniture(state) {
  return Object.entries(state.home.furniture)
    .map(([id, count]) => ({ item: getFurniture(id), count: count - state.home.placed.filter((entry) => entry.id === id).length }))
    .filter((entry) => entry.item && entry.count > 0);
}

export function placeFurniture(state, id, x = 50, y = null) {
  const item = getFurniture(id);
  if (!item) return { ok: false, reason: 'unknown' };
  if (state.home.placed.length >= MAX_PLACED_FURNITURE) return { ok: false, reason: 'full' };
  const stored = getStoredFurniture(state).find((entry) => entry.item.id === id);
  if (!stored) return { ok: false, reason: 'none' };
  const entry = { uid: state.home.nextUid++, id, x: clampPosition(x, 4, 96), y: clampPosition(y ?? (item.place === 'wall' ? 40 : 90), 8, 98), flip: false };
  state.home.placed.push(entry);
  return { ok: true, entry };
}

export function moveFurniture(state, uid, x, y) {
  const entry = state.home.placed.find((candidate) => candidate.uid === uid);
  if (!entry) return false;
  entry.x = clampPosition(x, 4, 96);
  entry.y = clampPosition(y, 8, 98);
  return true;
}

export function flipFurniture(state, uid) {
  const entry = state.home.placed.find((candidate) => candidate.uid === uid);
  if (!entry) return false;
  entry.flip = !entry.flip;
  return true;
}

export function storeFurniture(state, uid) {
  const before = state.home.placed.length;
  state.home.placed = state.home.placed.filter((entry) => entry.uid !== uid);
  return state.home.placed.length < before;
}
