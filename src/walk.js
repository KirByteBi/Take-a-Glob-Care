import { ASSETS, ITEM_CATALOG, getSpecies } from './game-data.js';
import {
  addExperience,
  addStamina,
  addSwimSkill,
  canPerform,
  changeNeeds,
  getStaminaCap,
  hasSeenCaretaker,
  markCaretakerSeen,
  meetsUnlock,
} from './game-state.js';
import {
  ACCESSORIES,
  getBotDialogue,
  getBotGlob,
  getBotGlobReaction,
  getCaretakerObservations,
  getCaretakerTitle,
  getGlobCompatibility,
  pickRandomBot,
} from './world-data.js';
import {
  clamp,
  drawGlobSprite,
  escapeHtml,
  getGlobArt,
  openOverlay,
  rand,
  renderGlobFigure,
  setupCanvas,
  showScreen,
  startLoop,
  wait,
} from './ui-kit.js';
import { playMusic } from './music.js';

const WALK_SPEED = 14;
const ROUTE_STEP = 1.6;
const EVENT_RADIUS = 5.5;
const WALK_COOLDOWN_MS = 30 * 60 * 1000;

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

/* ------------------------------------------------------------------ */
/* Conversación con cuidadores                                         */
/* ------------------------------------------------------------------ */

export async function openBotConversation(env, bot) {
  if (!hasSeenCaretaker(env.state, bot.id)) {
    env.toast?.('Primero tienes que conocer a este cuidador durante un paseo.', '?');
    return;
  }
  const ui = openOverlay({ title: `${getCaretakerTitle(bot)}: ${bot.name}`, eyebrow: 'Cuidadores', onClosed: env.onClosed });
  const glob = env.getGlob();
  const botGlob = getBotGlob(bot, env.state);
  const species = getSpecies(botGlob.speciesId);
  for (;;) {
    if (ui.closed) return;
    const dialogue = getBotDialogue(bot, glob);
    const observations = getCaretakerObservations(glob, bot);
    const choice = await showScreen(ui, `
      <div class="bot-talk">
        <div class="bot-glob" style="--species-color:${species.color}">${renderGlobFigure(botGlob)}<small>${escapeHtml(botGlob.name)} · ${escapeHtml(species.name)} · forma ${botGlob.evolution + 1}</small></div>
        <div class="bot-lines">
          <p class="bot-line"><strong>${escapeHtml(bot.name)}:</strong> ${escapeHtml(dialogue.greeting)}</p>
          <p class="bot-line"><strong>Sobre ${escapeHtml(glob.name)}:</strong> ${observations.map(escapeHtml).join(' ')}</p>
          <p class="bot-line is-tip"><strong>Consejo:</strong> ${escapeHtml(dialogue.tip)}</p>
          <p class="bot-line is-glob">${escapeHtml(botGlob.name)} ${escapeHtml(getBotGlobReaction(botGlob))}.</p>
        </div>
      </div>`,
    [{ id: 'again', label: 'Otro consejo' }, { id: 'back', label: 'Despedirse', primary: false }]);
    if (choice !== 'again') break;
  }
  ui.close();
}

/* ------------------------------------------------------------------ */
/* Mapa                                                                */
/* ------------------------------------------------------------------ */

function isPoolOpen(dayNumber) {
  // Las piscinas aparecen unos días y desaparecen otros tantos antes de volver.
  return dayNumber % 7 < 4;
}

function buildMap() {
  const dayNumber = Math.floor(Date.now() / 86_400_000);
  const home = { x: 50, y: 88 };
  const parkSpots = [{ x: 16, y: 20 }, { x: 84, y: 22 }, { x: 50, y: 10 }];
  const poolOpen = isPoolOpen(dayNumber);
  const poolIndex = dayNumber % parkSpots.length;
  const places = parkSpots.map((spot, index) => ({
    ...spot,
    type: poolOpen && index === poolIndex ? 'pool' : 'park',
    done: false,
  }));

  const shopCandidates = [{ x: 90, y: 62 }, { x: 10, y: 60 }, { x: 72, y: 38 }, { x: 28, y: 40 }, { x: 50, y: 36 }, { x: 90, y: 84 }, { x: 9, y: 86 }]
    .sort(() => Math.random() - 0.5);
  const shopCount = Math.random() < 0.5 ? 2 : 3;
  shopCandidates.slice(0, shopCount).forEach((spot) => places.push({ ...spot, type: 'shop', done: false }));

  const reserved = [home, ...places];
  const buildings = [];
  let attempts = 0;
  while (buildings.length < 13 && attempts < 400) {
    attempts += 1;
    const candidate = { x: rand(6, 90), y: rand(8, 78), w: rand(7, 12), h: rand(7, 12) };
    const center = { x: candidate.x + candidate.w / 2, y: candidate.y + candidate.h / 2 };
    if (reserved.some((spot) => dist(spot, center) < 13)) continue;
    if (buildings.some((other) => Math.abs(other.x - candidate.x) < 12 && Math.abs(other.y - candidate.y) < 12)) continue;
    buildings.push(candidate);
  }

  const fountains = [];
  attempts = 0;
  while (fountains.length < 3 && attempts < 200) {
    attempts += 1;
    const candidate = { x: rand(12, 88), y: rand(18, 74) };
    if ([...reserved, ...fountains].some((spot) => dist(spot, candidate) < 14)) continue;
    if (buildings.some((building) => candidate.x > building.x - 3 && candidate.x < building.x + building.w + 3 && candidate.y > building.y - 3 && candidate.y < building.y + building.h + 3)) continue;
    fountains.push(candidate);
  }

  // Los bloques de interrogación se sitúan entre edificios.
  const mysteries = [];
  const shuffled = [...buildings].sort(() => Math.random() - 0.5);
  shuffled.some((building, index) => {
    const neighbour = shuffled[index + 1];
    if (!neighbour) return false;
    const spot = { x: (building.x + building.w / 2 + neighbour.x + neighbour.w / 2) / 2, y: (building.y + building.h / 2 + neighbour.y + neighbour.h / 2) / 2, type: 'mystery', done: false };
    if (dist(spot, home) < 14 || [...places, ...mysteries].some((other) => dist(other, spot) < 12)) return false;
    mysteries.push(spot);
    return mysteries.length >= 5;
  });
  places.push(...mysteries);
  return { home, places, buildings, fountains, poolOpen };
}

function polylineInfo(points) {
  const cumulative = [0];
  for (let i = 1; i < points.length; i += 1) cumulative.push(cumulative[i - 1] + dist(points[i - 1], points[i]));
  return { cumulative, length: cumulative[cumulative.length - 1] };
}

function segmentHitsCircle(a, b, center, radius) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSquared = dx * dx + dy * dy;
  const t = lengthSquared === 0
    ? 0
    : clamp(((center.x - a.x) * dx + (center.y - a.y) * dy) / lengthSquared);
  return dist({ x: a.x + dx * t, y: a.y + dy * t }, center) <= radius;
}

function segmentHitsRect(a, b, rect, padding = 0) {
  const left = rect.x - padding;
  const right = rect.x + rect.w + padding;
  const top = rect.y - padding;
  const bottom = rect.y + rect.h + padding;
  const inside = (point) => point.x >= left && point.x <= right && point.y >= top && point.y <= bottom;
  if (inside(a) || inside(b)) return true;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const segments = [
    [{ x: left, y: top }, { x: right, y: top }],
    [{ x: right, y: top }, { x: right, y: bottom }],
    [{ x: right, y: bottom }, { x: left, y: bottom }],
    [{ x: left, y: bottom }, { x: left, y: top }],
  ];
  return segments.some(([c, d]) => {
    const rx = c.x - d.x;
    const ry = c.y - d.y;
    const sx = a.x - b.x;
    const sy = a.y - b.y;
    const denominator = rx * sy - ry * sx;
    if (Math.abs(denominator) < 0.0001) return false;
    const t = ((a.x - c.x) * sy - (a.y - c.y) * sx) / denominator;
    const u = ((a.x - c.x) * ry - (a.y - c.y) * rx) / denominator;
    return t >= 0 && t <= 1 && u >= 0 && u <= 1;
  });
}

function segmentBlocked(map, a, b) {
  if (map.buildings.some((building) => segmentHitsRect(a, b, building, 1.2))) return true;
  if (map.fountains.some((fountain) => segmentHitsCircle(a, b, fountain, 4))) return true;
  return map.places.some((place) => ['park', 'pool'].includes(place.type)
    && segmentHitsCircle(a, b, place, place.type === 'park' ? 8 : 6));
}

function routeToHome(map, from) {
  const direct = [{ ...from }, { ...map.home }];
  if (!segmentBlocked(map, direct[0], direct[1])) return direct;
  const step = 2;
  const key = (x, y) => `${x},${y}`;
  const start = { x: Math.round(from.x / step), y: Math.round(from.y / step) };
  const goal = { x: Math.round(map.home.x / step), y: Math.round(map.home.y / step) };
  const blocked = (x, y) => {
    const point = { x: x * step, y: y * step };
    if (point.x < 1 || point.x > 99 || point.y < 1 || point.y > 99) return true;
    return map.buildings.some((building) => point.x >= building.x - 1.2 && point.x <= building.x + building.w + 1.2
      && point.y >= building.y - 1.2 && point.y <= building.y + building.h + 1.2)
      || map.fountains.some((fountain) => dist(point, fountain) <= 4)
      || map.places.some((place) => ['park', 'pool'].includes(place.type)
        && dist(point, place) <= (place.type === 'park' ? 8 : 6));
  };
  const open = [{ ...start, g: 0, f: dist(start, goal) }];
  const cameFrom = new Map();
  const costs = new Map([[key(start.x, start.y), 0]]);
  const directions = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  while (open.length) {
    open.sort((a, b) => a.f - b.f);
    const current = open.shift();
    const currentKey = key(current.x, current.y);
    if (current.x === goal.x && current.y === goal.y) {
      const path = [{ ...map.home }];
      let cursor = currentKey;
      while (cameFrom.has(cursor)) {
        const [x, y] = cursor.split(',').map(Number);
        path.unshift({ x: x * step, y: y * step });
        cursor = cameFrom.get(cursor);
      }
      path.unshift({ ...from });
      return path;
    }
    directions.forEach(([dx, dy]) => {
      const x = current.x + dx;
      const y = current.y + dy;
      if (blocked(x, y)) return;
      const nextKey = key(x, y);
      const moveCost = dx && dy ? Math.SQRT2 : 1;
      const nextCost = current.g + moveCost;
      if (nextCost >= (costs.get(nextKey) ?? Infinity)) return;
      costs.set(nextKey, nextCost);
      cameFrom.set(nextKey, currentKey);
      open.push({ x, y, g: nextCost, f: nextCost + dist({ x, y }, goal) });
    });
  }
  return direct;
}

function pointAt(points, cumulative, s) {
  if (s <= 0) return { ...points[0], angle: 0 };
  for (let i = 1; i < points.length; i += 1) {
    if (s <= cumulative[i]) {
      const t = (s - cumulative[i - 1]) / Math.max(0.0001, cumulative[i] - cumulative[i - 1]);
      return {
        x: points[i - 1].x + (points[i].x - points[i - 1].x) * t,
        y: points[i - 1].y + (points[i].y - points[i - 1].y) * t,
        dx: points[i].x - points[i - 1].x,
        dy: points[i].y - points[i - 1].y,
      };
    }
  }
  const last = points[points.length - 1];
  return { ...last, dx: 0, dy: 0 };
}

function closestOnPath(points, cumulative, target) {
  let best = { distance: Infinity, s: 0 };
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i];
    const lengthSquared = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
    const t = lengthSquared === 0 ? 0 : clamp(((target.x - a.x) * (b.x - a.x) + (target.y - a.y) * (b.y - a.y)) / lengthSquared);
    const point = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    const distance = dist(point, target);
    if (distance < best.distance) best = { distance, s: cumulative[i - 1] + (cumulative[i] - cumulative[i - 1]) * t };
  }
  return best;
}

function drawMap(c, geometry, map, route, extras = {}) {
  const { ox, side } = geometry;
  const X = (x) => ox + (x / 100) * side;
  const Y = (y) => (y / 100) * side;
  const U = side / 100;
  c.fillStyle = '#cfe9b5';
  c.fillRect(ox, 0, side, side);
  c.strokeStyle = '#e8e2cf';
  c.lineWidth = 7 * U;
  c.lineCap = 'round';
  [[0, 50, 100, 50], [30, 0, 30, 100], [70, 0, 70, 100], [0, 24, 100, 24]].forEach(([x1, y1, x2, y2]) => {
    c.beginPath();
    c.moveTo(X(x1), Y(y1));
    c.lineTo(X(x2), Y(y2));
    c.stroke();
  });
  c.strokeStyle = '#1f2128';
  c.lineWidth = 2;
  c.strokeRect(ox, 0, side, side);

  map.buildings.forEach((building) => {
    c.fillStyle = '#b9bcc4';
    c.strokeStyle = '#1f2128';
    c.lineWidth = 2;
    c.fillRect(X(building.x), Y(building.y), building.w * U, building.h * U);
    c.strokeRect(X(building.x), Y(building.y), building.w * U, building.h * U);
    c.fillStyle = '#e8ebf0';
    for (let i = 0; i < 2; i += 1) c.fillRect(X(building.x) + (1.5 + i * 3.5) * U, Y(building.y) + 1.8 * U, 2.2 * U, 2.2 * U);
  });

  map.fountains.forEach((fountain) => {
    c.fillStyle = '#8fd3f0';
    c.strokeStyle = '#1f2128';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(X(fountain.x), Y(fountain.y), 3 * U, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.fillStyle = '#fffefa';
    c.beginPath();
    c.arc(X(fountain.x), Y(fountain.y), 1 * U, 0, Math.PI * 2);
    c.fill();
  });

  c.textAlign = 'center';
  c.font = `800 ${Math.max(9, 2.6 * U)}px DM Sans, sans-serif`;
  map.places.forEach((place) => {
    const x = X(place.x);
    const y = Y(place.y);
    c.strokeStyle = '#1f2128';
    c.lineWidth = 2;
    if (place.type === 'park') {
      c.fillStyle = '#6fcf7b';
      c.beginPath();
      c.arc(x, y, 7 * U, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.fillStyle = '#2f8f4a';
      [[-3, -1], [2.5, -2], [0, 2.5]].forEach(([dx, dy]) => {
        c.beginPath();
        c.arc(x + dx * U, y + dy * U, 1.8 * U, 0, Math.PI * 2);
        c.fill();
      });
      c.fillStyle = '#1f2128';
      c.fillText('Parque', x, y + 10.5 * U);
    } else if (place.type === 'pool') {
      c.fillStyle = '#4fb5e8';
      c.fillRect(x - 7 * U, y - 4.5 * U, 14 * U, 9 * U);
      c.strokeRect(x - 7 * U, y - 4.5 * U, 14 * U, 9 * U);
      c.strokeStyle = '#fffefa';
      c.beginPath();
      c.moveTo(x - 5 * U, y);
      c.quadraticCurveTo(x - 2.5 * U, y - 2 * U, x, y);
      c.quadraticCurveTo(x + 2.5 * U, y + 2 * U, x + 5 * U, y);
      c.stroke();
      c.fillStyle = '#1f2128';
      c.fillText('Piscina', x, y + 9 * U);
    } else if (place.type === 'shop') {
      c.fillStyle = '#fff1b8';
      c.fillRect(x - 5 * U, y - 4 * U, 10 * U, 8 * U);
      c.strokeRect(x - 5 * U, y - 4 * U, 10 * U, 8 * U);
      c.fillStyle = '#ff6575';
      c.fillRect(x - 6 * U, y - 5.5 * U, 12 * U, 3 * U);
      c.strokeRect(x - 6 * U, y - 5.5 * U, 12 * U, 3 * U);
      c.fillStyle = '#1f2128';
      c.fillText('Gangas', x, y + 8.5 * U);
    } else if (place.type === 'mystery') {
      c.fillStyle = place.done ? '#c4d9c0' : '#45bf7f';
      c.fillRect(x - 3 * U, y - 3 * U, 6 * U, 6 * U);
      c.strokeRect(x - 3 * U, y - 3 * U, 6 * U, 6 * U);
      c.fillStyle = place.done ? '#7c8a7a' : '#2b7fc9';
      c.font = `900 ${Math.max(10, 4.6 * U)}px Fredoka, sans-serif`;
      c.fillText('?', x, y + 1.7 * U);
      c.font = `800 ${Math.max(9, 2.6 * U)}px DM Sans, sans-serif`;
    }
  });

  // Casa.
  const hx = X(map.home.x);
  const hy = Y(map.home.y);
  c.fillStyle = '#fffefa';
  c.strokeStyle = '#1f2128';
  c.lineWidth = 2;
  c.fillRect(hx - 5 * U, hy - 3 * U, 10 * U, 7 * U);
  c.strokeRect(hx - 5 * U, hy - 3 * U, 10 * U, 7 * U);
  c.fillStyle = extras.roofColor ?? '#e04a5a';
  c.beginPath();
  c.moveTo(hx - 6.5 * U, hy - 3 * U);
  c.lineTo(hx, hy - 8.5 * U);
  c.lineTo(hx + 6.5 * U, hy - 3 * U);
  c.closePath();
  c.fill();
  c.stroke();
  c.fillStyle = '#1f2128';
  c.fillText('Casa', hx, hy + 8.5 * U);

  if (route && route.length > 1) {
    c.strokeStyle = '#ff6575';
    c.lineWidth = 4;
    c.setLineDash([2, 7]);
    c.beginPath();
    route.forEach((point, index) => (index ? c.lineTo(X(point.x), Y(point.y)) : c.moveTo(X(point.x), Y(point.y))));
    c.stroke();
    c.setLineDash([]);
  }
  if (extras.returnLeg) {
    c.strokeStyle = 'rgba(255,101,117,.5)';
    c.lineWidth = 3;
    c.setLineDash([3, 8]);
    c.beginPath();
    c.moveTo(X(extras.returnLeg.from.x), Y(extras.returnLeg.from.y));
    c.lineTo(X(map.home.x), Y(map.home.y));
    c.stroke();
    c.setLineDash([]);
  }
}

/* ------------------------------------------------------------------ */
/* Regalos y objetos                                                   */
/* ------------------------------------------------------------------ */

function addToInventory(env, itemId, amount = 1) {
  env.state.inventory[itemId] = (env.state.inventory[itemId] ?? 0) + amount;
}

function rollGift(env) {
  const { state } = env;
  const roll = Math.random();
  const trashItems = ITEM_CATALOG.filter((item) => item.isTrash);
  if (roll < 0.4) {
    const item = pick(trashItems);
    addToInventory(env, item.id);
    return { kind: 'trash', name: item.name, art: item.art, text: 'Es basura, pero se puede vender en Segunda mano.' };
  }
  if (roll < 0.75) {
    const useful = ITEM_CATALOG.filter((item) => ['food', 'drink', 'clean'].includes(item.category)
      && item.ownership === 'consumable' && !item.exclusive && !item.isTrash && meetsUnlock(state, item.unlock));
    const item = pick(useful);
    addToInventory(env, item.id);
    return { kind: 'item', name: item.name, art: item.art, text: 'Un objeto útil que ya está en tu mochila.' };
  }
  const missing = ACCESSORIES.filter((accessory) => !state.accessories.includes(accessory.id));
  if (!missing.length) {
    const item = pick(trashItems);
    addToInventory(env, item.id);
    return { kind: 'trash', name: item.name, art: item.art, text: 'Es basura, pero se puede vender en Segunda mano.' };
  }
  const accessory = pick(missing);
  state.accessories.push(accessory.id);
  return { kind: 'accessory', name: accessory.name, art: accessory.art, text: 'Un accesorio nuevo. Puedes equiparlo en la ficha de tu Glob.' };
}

/* ------------------------------------------------------------------ */
/* Paseo                                                               */
/* ------------------------------------------------------------------ */

export async function startWalk(env) {
  const { state } = env;
  if (!state.globs.length) return;
  const ui = openOverlay({ title: 'Pasear', eyebrow: 'Exploración', onClosed: env.onClosed, fullscreen: true });
  playMusic('paseo-pegajoso');

  const chosenId = await showScreen(ui, `
    ${`<div class="bombot-says"><img src="${ASSETS.bombot}" alt="" /><div><strong>Bombot</strong><p>¿Con quién quieres salir de paseo? El rendimiento de cada Glob decide hasta dónde puede llegar.</p></div></div>`}
    <div class="walk-glob-list">${state.globs.map((glob) => {
      const species = getSpecies(glob.speciesId);
      const cap = getStaminaCap(glob);
      return `<button type="button" class="walk-glob" data-game-action="${glob.id}" style="--species-color:${species.color}">
        <img src="${getGlobArt(glob)}" alt="" /><span><strong>${escapeHtml(glob.name)}</strong><small>${escapeHtml(species.name)} · Nv. ${glob.level}</small>
        <em class="mini-meter"><i style="width:${(glob.stamina / cap) * 100}%"></i></em><small>Rendimiento ${Math.round(glob.stamina)} / ${cap}</small></span></button>`;
    }).join('')}</div>`,
  [{ id: 'cancel', label: 'Salir', primary: false }]);
  // Los botones de Glob tienen data-game-action pero showScreen solo escucha los botones con ese atributo, incluidos estos.
  if (chosenId === 'cancel' || ui.closed) {
    if (!ui.closed) ui.close();
    return;
  }
  const glob = state.globs.find((candidate) => candidate.id === chosenId);
  if (!glob) {
    ui.close();
    return;
  }
  if (!canPerform(glob)) {
    env.bombot(`${glob.name} necesita comer, beber o descansar antes de salir de paseo.`);
    ui.close();
    return;
  }
  const elapsed = Date.now() - (glob.lastWalkCompletedAt ?? 0);
  const repeated = elapsed >= 0 && elapsed < WALK_COOLDOWN_MS;
  const fatigueFactor = repeated ? 0.25 + Math.random() * 0.25 : 1;
  if (repeated) {
    env.toast?.(`${glob.name} está cansado: repetirá el paseo con un 50–75% menos de rendimiento.`, '!');
  }
  await planAndWalk(env, ui, glob, fatigueFactor, repeated);
  if (!ui.closed) ui.close();
}

async function planAndWalk(env, ui, glob, fatigueFactor = 1, repeated = false) {
  const map = buildMap();
  const route = await planRoute(ui, glob, map);
  if (!route || ui.closed) return;
  await runWalk(env, ui, glob, map, route, fatigueFactor, repeated);
}

function planRoute(ui, glob, map) {
  return new Promise((resolve) => {
    ui.resetScreen();
    const maxLength = 20 + glob.stamina * 1.2;
    ui.body.innerHTML = `
      <div class="walk-info">
        <div><small>Rendimiento de ${escapeHtml(glob.name)}</small><strong>${Math.round(glob.stamina)} / ${getStaminaCap(glob)}</strong></div>
        <div class="walk-budget"><small data-budget-label>Ruta 0 / ${Math.round(maxLength)}</small><em class="mini-meter"><i data-budget-bar style="width:0%"></i></em></div>
      </div>
      <div class="game-canvas-wrap walk-canvas-wrap"><canvas aria-label="Mapa del paseo"></canvas></div>
      <p class="game-tip">Dibuja con el dedo o el ratón el recorrido que quieres hacer. Se añade el regreso a casa. Pasa por los bloques verdes con «?», las tiendas, las piscinas y los parques.</p>
      <div class="game-actions"><button type="button" class="secondary-button" data-clear>Borrar ruta</button><button type="button" class="secondary-button" data-cancel>Cancelar</button><button type="button" class="primary-button" data-start disabled>Empezar paseo</button></div>`;
    const canvas = ui.body.querySelector('canvas');
    const { context: c, size, dispose } = setupCanvas(canvas, 1, 280, 520);
    ui.onDispose(dispose);
    const geometry = () => {
      const side = Math.min(size.width, size.height);
      return { ox: (size.width - side) / 2, side };
    };
    const toMap = (event) => {
      const rect = canvas.getBoundingClientRect();
      const { ox, side } = geometry();
      return { x: clamp(((event.clientX - rect.left - ox) / side) * 100, 0, 100), y: clamp(((event.clientY - rect.top) / side) * 100, 0, 100) };
    };

    let points = [];
    let drawing = false;
    const routeLength = () => polylineInfo(points).length;
    const usedLength = () => (points.length
      ? routeLength() + polylineInfo(routeToHome(map, points[points.length - 1])).length
      : 0);
    const startButton = ui.body.querySelector('[data-start]');
    const label = ui.body.querySelector('[data-budget-label]');
    const bar = ui.body.querySelector('[data-budget-bar]');
    const updateBudget = () => {
      const used = usedLength();
      label.textContent = `Ruta con regreso ${Math.round(used)} / ${Math.round(maxLength)}`;
      bar.style.width = `${clamp(used / maxLength) * 100}%`;
      bar.style.background = used > maxLength * 0.9 ? '#ff6575' : '#45bf7f';
      startButton.disabled = routeLength() < 12;
    };

    canvas.style.touchAction = 'none';
    canvas.addEventListener('pointerdown', (event) => {
      canvas.setPointerCapture?.(event.pointerId);
      drawing = true;
      if (!points.length) points = [{ ...map.home }];
      const point = toMap(event);
      const last = points[points.length - 1];
      if (dist(point, last) < 14) return; // Hay que continuar desde el final de la ruta.
      drawing = false;
    });
    canvas.addEventListener('pointermove', (event) => {
      if (!drawing) return;
      const point = toMap(event);
      const last = points[points.length - 1];
      if (dist(point, last) < ROUTE_STEP) return;
      if (segmentBlocked(map, last, point)) return;
      const candidate = [...points, point];
      const used = polylineInfo(candidate).length + polylineInfo(routeToHome(map, point)).length;
      if (used > maxLength) return;
      points.push(point);
      updateBudget();
    });
    const endDrawing = () => { drawing = false; };
    canvas.addEventListener('pointerup', endDrawing);
    canvas.addEventListener('pointercancel', endDrawing);

    ui.body.querySelector('[data-clear]').addEventListener('click', () => { points = []; updateBudget(); });
    ui.body.querySelector('[data-cancel]').addEventListener('click', () => resolve(null));
    startButton.addEventListener('click', () => {
      const finalPoints = [...points];
      const last = finalPoints[finalPoints.length - 1];
      if (dist(last, map.home) > 1) {
        const returnRoute = routeToHome(map, last);
        finalPoints.push(...returnRoute.slice(1));
      }
      resolve(finalPoints);
    });

    const stop = startLoop(() => {
      c.clearRect(0, 0, size.width, size.height);
      c.fillStyle = '#f7f5ec';
      c.fillRect(0, 0, size.width, size.height);
      const geo = geometry();
      drawMap(c, geo, map, points, { returnLeg: points.length ? { from: points[points.length - 1] } : null });
      if (!points.length) {
        c.fillStyle = 'rgba(31,33,40,.8)';
        c.font = '800 14px DM Sans, sans-serif';
        c.textAlign = 'center';
        c.fillText('Toca cerca de tu casa y arrastra para trazar la ruta', size.width / 2, size.height * 0.62);
      }
    });
    ui.onDispose(stop);
    updateBudget();
    // Si cancelan, se cierra el panel.
    void wait;
  }).then((result) => {
    if (!result) ui.close();
    return result;
  });
}

function createDialog(ui) {
  return (html, actions, onMount = null) => new Promise((resolve) => {
    const dialog = document.createElement('div');
    dialog.className = 'walk-dialog';
    dialog.innerHTML = `<div class="walk-dialog-card">${html}<div class="game-actions">${actions.map((action) => `<button type="button" class="${action.primary === false ? 'secondary-button' : 'primary-button'}" data-dialog-action="${action.id}" ${action.disabled ? 'disabled' : ''}>${action.label}</button>`).join('')}</div></div>`;
    ui.body.append(dialog);
    if (onMount) onMount(dialog);
    dialog.querySelectorAll('[data-dialog-action]').forEach((button) => {
      button.addEventListener('click', () => {
        const id = button.dataset.dialogAction;
        if (!actions.find((action) => action.id === id)?.keepOpen) dialog.remove();
        resolve({ id, dialog });
      });
    });
  });
}

async function runWalk(env, ui, glob, map, route, fatigueFactor = 1, repeated = false) {
  const { state } = env;
  // Durante el paseo no se puede salir: hay que volver a casa.
  ui.setLocked(true, `Estás de paseo con ${glob.name}: no puedes salir hasta volver a casa.`);
  const species = getSpecies(glob.speciesId);
  ui.resetScreen();
  ui.body.classList.add('walk-body');
  ui.onDispose(() => ui.body.classList.remove('walk-body'));
  ui.body.innerHTML = `
    <div class="walk-info"><div><small>Paseando con</small><strong>${escapeHtml(glob.name)}</strong></div><div class="walk-budget"><small data-progress-label>Saliendo de casa…</small><em class="mini-meter"><i data-progress-bar style="width:0%"></i></em></div></div>
    <div class="game-canvas-wrap walk-canvas-wrap"><canvas aria-label="Paseo en curso"></canvas></div>
    <p class="game-tip" data-walk-tip>Disfruta del paseo. Tu Glob se detendrá en los lugares de su recorrido.</p>`;
  const canvas = ui.body.querySelector('canvas');
  const progressLabel = ui.body.querySelector('[data-progress-label]');
  const progressBar = ui.body.querySelector('[data-progress-bar]');
  const tip = ui.body.querySelector('[data-walk-tip]');
  const { context: c, size, dispose } = setupCanvas(canvas, 1, 280, 520);
  ui.onDispose(dispose);
  const dialog = createDialog(ui);
  const geometry = () => {
    const side = Math.min(size.width, size.height);
    return { ox: (size.width - side) / 2, side };
  };

  const { cumulative, length } = polylineInfo(route);
  const found = [];
  const log = [];
  const friendship = glob.needs.friendship;

  // Lugares que atraviesa la ruta.
  const triggers = map.places
    .map((place) => ({ place, ...closestOnPath(route, cumulative, place) }))
    .filter((entry) => entry.distance <= EVENT_RADIUS)
    .map((entry) => ({ kind: 'place', place: entry.place, s: entry.s }));

  // Acontecimientos en el suelo: más amistad, más regalos y menos confianza en la basura.
  const giftChance = clamp(0.25 + friendship * 0.003, 0.25, 0.6);
  for (let s = 14; s < length - 8; s += 13) {
    if (Math.random() > 0.55) continue;
    const base = pointAt(route, cumulative, s);
    const side = Math.random() < 0.5 ? -1 : 1;
    const norm = Math.hypot(base.dx ?? 1, base.dy ?? 1) || 1;
    const position = { x: base.x - ((base.dy ?? 0) / norm) * 2.6 * side, y: base.y + ((base.dx ?? 0) / norm) * 2.6 * side };
    triggers.push({ kind: Math.random() < giftChance ? 'ground-gift' : 'ground-trash', s, position, handled: false });
  }
  triggers.sort((a, b) => a.s - b.s);

  let resolveWalk = () => {};
  const walkDone = new Promise((resolve) => { resolveWalk = resolve; });
  let s = 0;
  let paused = false;
  let triggerIndex = 0;
  let flash = '';
  let flashTimer = 0;
  let facing = 1;
  let finished = false;
  let slowUntil = 0;
  let clock = 0;
  const setFlash = (text, seconds = 2) => { flash = text; flashTimer = seconds; };

  const rememberCaretaker = (bot) => {
    if (!markCaretakerSeen(state, bot.id)) return false;
    env.save();
    env.toast?.(`${bot.name} ya aparece entre tus contactos.`, '+');
    return true;
  };

  const handlePlace = async (place) => {
    if (place.type === 'mystery') {
      place.done = true;
      if (Math.random() < 0.6) {
        const gift = rollGift(env);
        found.push(gift.name);
        await dialog(`<span class="eyebrow">Regalo sorpresa</span><h3>¡Hay algo en el bloque!</h3>
          <div class="gift-box"><img src="${gift.art}" alt="" /><div><strong>${escapeHtml(gift.name)}</strong><p>${escapeHtml(gift.text)}</p></div></div>`,
        [{ id: 'ok', label: 'Guardar' }]);
      } else {
        const bot = pickRandomBot([], { state, glob });
        rememberCaretaker(bot);
        const botGlob = getBotGlob(bot, state);
        const compatibility = getGlobCompatibility(glob, botGlob);
        if (compatibility.id === 'great') changeNeeds(glob, { friendship: 1.2, fun: 6 });
        else if (compatibility.id === 'ok') changeNeeds(glob, { friendship: 0.4, fun: 2 });
        else changeNeeds(glob, { fun: -2 });
        log.push(`${botGlob.name} y ${glob.name}: ${compatibility.label.toLowerCase()}.`);
        await dialog(`<span class="eyebrow">Encuentro</span><h3>${escapeHtml(bot.name)} también está de paseo</h3>
          <div class="meeting"><div>${renderGlobFigure(glob)}</div><span class="meeting-badge ${compatibility.id}">${escapeHtml(compatibility.label)}</span><div>${renderGlobFigure(botGlob)}</div></div>
          <p>${escapeHtml(glob.name)} y ${escapeHtml(botGlob.name)}: ${escapeHtml(compatibility.description.charAt(0).toLowerCase() + compatibility.description.slice(1))}</p>`,
        [{ id: 'ok', label: 'Seguir paseando' }]);
      }
      return;
    }

    if (place.type === 'pool') {
      place.done = true;
      const { id } = await dialog(`<span class="eyebrow">Piscina</span><h3>¿Practicamos natación?</h3>
        <p>Nadar es fundamental en los niveles altos de la carrera de obstáculos. Natación actual: <strong>${Math.round(glob.skills.swim)}</strong> / 100.</p>`,
      [{ id: 'swim', label: 'Enseñar a nadar' }, { id: 'skip', label: 'Seguir', primary: false }]);
      if (id === 'swim') {
        const gained = addSwimSkill(glob, 6 + friendship * 0.06 + Math.random() * 2);
        const xp = addExperience(glob, 'swim', 10);
        changeNeeds(glob, { fun: 10, clean: 6, friendship: 1 });
        log.push(`Natación +${gained.toFixed(1)} · +${xp} XP de natación.`);
        setFlash('¡Chapoteo!');
        await wait(900);
      }
      return;
    }

    if (place.type === 'park') {
      place.done = true;
      const bot = pickRandomBot([], { state, glob });
      rememberCaretaker(bot);
      const botGlob = getBotGlob(bot, state);
      const dialogue = getBotDialogue(bot, glob);
      const hasFrisbee = ITEM_CATALOG.some((item) => item.category === 'frisbee' && (state.inventory[item.id] ?? 0) > 0);
      // En el parque suena la música de jugar; al seguir el paseo vuelve la del paseo.
      playMusic('hora-glob-juego');
      const { id } = await dialog(`<span class="eyebrow">Parque</span><h3>Te encuentras con ${escapeHtml(bot.name)}</h3>
        <div class="meeting"><div>${renderGlobFigure(glob)}</div><span class="meeting-badge ok">${escapeHtml(botGlob.name)}</span><div>${renderGlobFigure(botGlob)}</div></div>
        <p><strong>${escapeHtml(bot.name)}:</strong> ${escapeHtml(dialogue.greeting)}</p>
        <p>${escapeHtml(dialogue.observation)}</p>
        <p class="is-tip"><strong>Consejo:</strong> ${escapeHtml(dialogue.tip)}</p>`,
      [{ id: 'play', label: hasFrisbee ? 'Jugar con el frisbee' : 'Jugar un rato' }, { id: 'skip', label: 'Seguir', primary: false }]);
      if (id === 'play') {
        const xp = addExperience(glob, 'ball', hasFrisbee ? 12 : 6);
        changeNeeds(glob, { fun: hasFrisbee ? 22 : 12, friendship: 1.4, food: -3, water: -5 });
        log.push(`Juego en el parque: +${xp} XP.`);
        setFlash('¡A jugar!');
        await wait(900);
      }
      playMusic('paseo-pegajoso');
      return;
    }

    if (place.type === 'shop') {
      place.done = true;
      await openBargainShop(env, dialog);
    }
  };

  const handleTrigger = async (trigger) => {
    if (trigger.kind === 'place') {
      await handlePlace(trigger.place);
      return;
    }
    if (trigger.kind === 'ground-gift') {
      setFlash('¡Algo brilla en el suelo!', 1.6);
      await wait(Math.max(300, (1.6 - friendship * 0.012) * 1000));
      const gift = rollGift(env);
      found.push(gift.name);
      setFlash(`Encuentra: ${gift.name}`, 2.4);
      return;
    }
    // Basura: puede ralentizar al Glob si intenta comérsela.
    const eatChance = clamp(0.55 - friendship * 0.005, 0.1, 0.55);
    if (Math.random() < eatChance) {
      setFlash('¡Se ha comido algo raro!', 2.6);
      changeNeeds(glob, { clean: -3, fun: -2 });
      slowUntil = clock + 3;
      log.push('Se comió basura del suelo y se ralentizó.');
    } else if (Math.random() < 0.4) {
      const item = pick(ITEM_CATALOG.filter((candidate) => candidate.isTrash));
      addToInventory(env, item.id);
      found.push(item.name);
      setFlash(`No se fía: recoges ${item.name}`, 2.4);
    } else {
      setFlash('Ignora la basura.', 1.8);
    }
  };

  const draw = () => {
    c.clearRect(0, 0, size.width, size.height);
    c.fillStyle = '#f7f5ec';
    c.fillRect(0, 0, size.width, size.height);
    const geo = geometry();
    drawMap(c, geo, map, route);
    const U = geo.side / 100;
    triggers.filter((trigger) => trigger.position && !trigger.handled).forEach((trigger) => {
      const x = geo.ox + (trigger.position.x / 100) * geo.side;
      const y = (trigger.position.y / 100) * geo.side;
      c.fillStyle = trigger.kind === 'ground-gift' ? '#f4cf4f' : '#8d939c';
      c.strokeStyle = '#1f2128';
      c.lineWidth = 2;
      c.beginPath();
      c.arc(x, y, 1.6 * U, 0, Math.PI * 2);
      c.fill();
      c.stroke();
    });
    const position = pointAt(route, cumulative, s);
    const x = geo.ox + (position.x / 100) * geo.side;
    const y = (position.y / 100) * geo.side;
    drawGlobSprite(c, glob, x, y + 12, Math.max(46, 11 * U), { flip: facing > 0, squash: 1 + Math.abs(Math.sin(clock * 10)) * 0.04 });
    if (flashTimer > 0) {
      c.fillStyle = 'rgba(255,254,250,.92)';
      c.strokeStyle = '#1f2128';
      c.lineWidth = 2;
      c.font = '800 13px DM Sans, sans-serif';
      const width = c.measureText(flash).width + 24;
      c.fillRect(size.width / 2 - width / 2, 10, width, 30);
      c.strokeRect(size.width / 2 - width / 2, 10, width, 30);
      c.fillStyle = '#1f2128';
      c.textAlign = 'center';
      c.fillText(flash, size.width / 2, 30);
    }
  };

  const stop = startLoop((dt) => {
    clock += dt;
    if (flashTimer > 0) flashTimer -= dt;
    if (!paused && !finished) {
      // Los eléctricos pasean mucho más rápido; los explosivos, más despacio.
      const familySpeed = { electric: 1.35, explosive: 0.8 }[glob.speciesId] ?? 1;
      const speed = WALK_SPEED * familySpeed * fatigueFactor * (clock < slowUntil ? 0.35 : 1);
      s = Math.min(length, s + speed * dt);
      const position = pointAt(route, cumulative, s);
      if (Math.abs(position.dx ?? 0) > 0.001) facing = Math.sign(position.dx);
      progressBar.style.width = `${(s / length) * 100}%`;
      progressLabel.textContent = s >= length ? 'Llegando a casa' : `Recorrido ${Math.round(s)} / ${Math.round(length)}`;
      const trigger = triggers[triggerIndex];
      if (trigger && s >= trigger.s) {
        triggerIndex += 1;
        trigger.handled = true;
        paused = true;
        handleTrigger(trigger)
          .catch((error) => console.warn(error))
          .finally(() => { paused = false; });
      } else if (s >= length && triggerIndex >= triggers.length) {
        finished = true;
        stop();
        finishWalk();
      }
    }
    draw();
  });
  ui.onDispose(stop);

  async function finishWalk() {
    // Resultado del paseo.
    const exhaustion = length * 0.15;
    changeNeeds(glob, {
      food: -exhaustion * 0.8,
      water: -exhaustion * 1.2,
      clean: -exhaustion * 0.6,
      fun: 14 + length * 0.1,
      friendship: 2 + length * 0.03,
    });
    const staminaGain = (3 + length * 0.06) * fatigueFactor;
    const staminaApplied = addStamina(glob, staminaGain);
    const learned = env.grantXp(glob, 'walk', (6 + length * 0.18) * fatigueFactor, (4 + length * 0.05) * fatigueFactor);
    state.stats.walks = (state.stats.walks ?? 0) + 1;
    glob.lastWalkCompletedAt = Date.now();
    env.spendWalkRest?.(glob);
    env.save();
    if (ui.closed) return;
    ui.setLocked(false);
    tip.textContent = '';
    await showScreen(ui, `
      <div class="result-banner is-win"><span>⌂</span><div><h3>¡Paseo terminado!</h3><small>${escapeHtml(glob.name)} ha vuelto a casa tras ${Math.round(length)} unidades de recorrido.</small></div></div>
      <ul class="reward-list">
        <li>+${learned.learned} XP de paseo · +${learned.gained} XP de cuidador</li>
        <li>Rendimiento +${staminaApplied.toFixed(1)} (${Math.round(glob.stamina)} / ${getStaminaCap(glob)})</li>
        <li>${repeated ? 'Paseo repetido: el 50–75% menos de rendimiento se ha aplicado por cansancio.' : 'Estado: algo más cansado y sediento, pero más contento y con más amistad.'}</li>
        ${found.length ? `<li>Encontrado: ${found.map(escapeHtml).join(', ')}</li>` : '<li>No encontrasteis nada esta vez.</li>'}
        ${log.map((line) => `<li>${escapeHtml(line)}</li>`).join('')}
      </ul>
      ${learned.unlocked.length ? `<p class="game-tip">Productos desbloqueados: ${learned.unlocked.map((item) => escapeHtml(item.name)).join(', ')}</p>` : ''}`,
    [{ id: 'home', label: 'Volver a casa' }]);
    resolveWalk();
  }
  void species;
  await walkDone;
}

async function openBargainShop(env, dialog) {
  const { state } = env;
  const regular = ITEM_CATALOG.filter((item) => !item.isTrash && !item.exclusive && item.currency === 'pycoins'
    && meetsUnlock(state, item.unlock) && item.cost > 0 && (item.ownership === 'consumable' || (state.inventory[item.id] ?? 0) === 0));
  const exclusives = ITEM_CATALOG.filter((item) => item.exclusive);
  const offers = [
    ...[...regular].sort(() => Math.random() - 0.5).slice(0, 3).map((item) => ({ item, price: Math.max(1, Math.round(item.cost * 0.6)), tag: '-40%', stock: item.ownership === 'durable' ? 1 : 3 })),
    ...[...exclusives].sort(() => Math.random() - 0.5).slice(0, 2).map((item) => ({ item, price: item.cost, tag: 'Exclusivo', stock: 2 })),
  ];

  const renderOffers = () => `<span class="eyebrow">Tienda de gangas</span><h3>Ofertas del día</h3>
    <p class="shop-wallet">Tienes <strong>${state.currencies.pycoins}</strong> PyCoins</p>
    <div class="bargain-list">${offers.map((offer, index) => `
      <div class="bargain-item"><img src="${offer.item.art}" alt="" /><div><strong>${escapeHtml(offer.item.name)}</strong><small>${escapeHtml(offer.tag)} · ${offer.stock} disponibles</small></div>
      <button type="button" class="primary-button" data-buy="${index}" ${offer.stock <= 0 || state.currencies.pycoins < offer.price ? 'disabled' : ''}>${offer.price} PyCoins</button></div>`).join('')}</div>`;

  const refresh = (container) => {
    container.querySelector('.bargain-wrapper').innerHTML = renderOffers();
    bind(container);
  };
  const bind = (container) => {
    container.querySelectorAll('[data-buy]').forEach((button) => {
      button.addEventListener('click', () => {
        const offer = offers[Number(button.dataset.buy)];
        if (!offer || offer.stock <= 0 || state.currencies.pycoins < offer.price) return;
        state.currencies.pycoins -= offer.price;
        offer.stock -= 1;
        addToInventory(env, offer.item.id);
        env.save();
        env.toast(`Compras ${offer.item.name}.`, '▣');
        refresh(container);
      });
    });
  };

  await dialog('<div class="bargain-wrapper"></div>', [{ id: 'leave', label: 'Salir de la tienda', primary: false }], (container) => {
    container.querySelector('.bargain-wrapper').innerHTML = renderOffers();
    bind(container);
  });
}

