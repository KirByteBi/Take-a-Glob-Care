import { escapeHtml } from './ui-kit.js';

// Memoria breve entre intentos: repetir una prueba no reinicia inmediatamente las mismas frases.
const recentTemplates = [];
const MAX_RECENT_TEMPLATES = 10;
const FINAL_EVENT_TYPES = new Set(['race.finish', 'obstacle.finish', 'obstacle.disqualified', 'battle.ko', 'competition.finish']);

const QUICK_CHAT = [
  { id: 'i-ex', prefix: 'IEx.', text: '{name} está aquí para entretenerse.', unlock: () => true },
  { id: 'i-st', prefix: 'ISt.', text: '¿Alguien ha visto el estilo de {name}?', unlock: () => true },
  { id: 'cheer', text: '¡Vamos, {name}! Hazlo por {family}.', unlock: () => true },
  { id: 'trainer', text: '{trainer}, esta prueba te está mirando.', unlock: () => true },
  { id: 'color', text: 'El {color} siempre llega con estilo.', unlock: (context) => context.state.progression.completedContests.length >= 1 },
  { id: 'win', text: 'Una victoria más y Bombot tendrá que cambiar de discurso.', unlock: (context) => context.state.progression.completedContests.length >= 2 },
  { id: 'mic', text: 'Bombot, ¿ese micrófono tiene volumen bajo o eres tú?', unlock: (context) => context.state.progression.completedContests.length >= 3 },
  { id: 'warmup', text: 'Esto parece el calentamiento de {name}.', unlock: (context) => context.state.progression.completedContests.length >= 4 },
  { id: 'not-nervous', text: 'No estoy nervioso. Bombot sí.', unlock: (context) => context.state.progression.completedContests.length >= 5 },
  { id: 'family', text: 'La familia {family} manda un saludo.', unlock: (context) => context.state.progression.completedContests.length >= 6 },
  { id: 'globs', text: 'Tengo suficientes Globs para llenar el podio.', unlock: (context) => context.state.globs.length + context.state.residence.length >= 4 },
  { id: 'globets', text: 'Los Globets me miran desde el bolsillo.', unlock: (context) => context.state.currencies.globets >= 5 },
  { id: 'pycoins', text: 'Hasta mis PyCoins están animando.', unlock: (context) => context.state.currencies.pycoins >= 100 },
  { id: 'sleep', text: 'Bombot, ¿has dormido o solo has retransmitido?', unlock: (context) => context.state.progression.completedContests.length >= 8 },
  { id: 'noelia', text: 'NOelia, NO. Pero gracias por estar aquí.', unlock: (context) => context.state.progression.completedContests.some((key) => key.includes('campeonato')) },
  { id: 'prize', text: 'El premio está al lado del micrófono, ¿verdad?', unlock: (context) => context.state.progression.completedContests.length >= 10 },
  { id: 'pose', text: '{name} ya ensayó esa pose en casa.', unlock: (context) => context.state.globs.length >= 2 },
  { id: 'house', text: 'Mi casa tiene mejor público que este pabellón.', unlock: (context) => context.state.home?.placed?.length >= 3 },
  { id: 'residence', text: 'Bombot cuida a mis Globs. Yo cuido el espectáculo.', unlock: (context) => context.state.residence.length >= 1 },
  { id: 'trainer-xp', text: 'Mi XP de entrenador tiene más voz que el comentarista.', unlock: (context) => context.state.progression.globalXp >= 60 },
  { id: 'fast', text: 'Eso ha sido rápido... demasiado rápido.', unlock: (context) => context.state.progression.completedContests.length >= 12 },
  { id: 'style', text: 'El estilo de {family} no entra en el reglamento.', unlock: (context) => context.state.progression.completedContests.length >= 14 },
  { id: 'camera', text: '¿Hay cámara para {name} o seguimos con Bombot?', unlock: (context) => context.state.progression.completedContests.length >= 16 },
  { id: 'coach', text: '{trainer} aprueba este minuto de caos.', unlock: (context) => context.state.progression.globalXp >= 140 },
  { id: 'crowd', text: 'El público está a punto de aprender una palabra nueva.', unlock: (context) => context.state.progression.completedContests.length >= 18 },
  { id: 'champion', text: 'Campeón, esta vez no te libras de nosotros.', unlock: (context) => context.state.progression.completedContests.some((key) => key.includes('campeonato')) },
  { id: 'final', text: 'Esto merece un final con fuegos artificiales.', unlock: (context) => context.state.progression.completedContests.length >= 20 },
  { id: 'respect', text: 'Bombot, respeto al escenario. Y al Glob.', unlock: (context) => context.state.progression.completedContests.length >= 22 },
  { id: 'legend', text: '¿Leyenda? Yo solo estoy probando el micrófono.', unlock: (context) => context.state.progression.completedContests.length >= 25 },
  { id: 'bombot', text: '¡Bombot, devuelves el micrófono o ponemos NOelia!', unlock: (context) => context.state.progression.completedContests.length >= 30 },
];

export function getQuickChatOptions(context) {
  const available = QUICK_CHAT.filter((entry) => entry.unlock(context));
  const start = Math.abs(String(context.glob?.id ?? '').split('').reduce((sum, char) => sum + char.charCodeAt(0), 0)) % Math.max(1, available.length);
  return [...available.slice(start), ...available.slice(0, start)].slice(0, 4);
}

function fillQuickChat(text, context) {
  const species = context.species ?? {};
  return text
    .replaceAll('{name}', context.glob?.name ?? 'Mi Glob')
    .replaceAll('{trainer}', context.trainerName ?? 'Entrenador')
    .replaceAll('{family}', species.name ?? 'Glob')
    .replaceAll('{color}', species.tagline ?? 'Glob');
}

const random = (list) => list[Math.floor(Math.random() * list.length)];
const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, key) => String(values[key] ?? ''));

function makePicker(localHistory) {
  return (key, variants, values = {}) => {
    const options = variants.map((text, index) => ({ id: `${key}:${index}`, text }));
    const fresh = options.filter((option) => !localHistory.includes(option.id) && !recentTemplates.includes(option.id));
    const choice = random(fresh.length ? fresh : options);
    localHistory.push(choice.id);
    if (localHistory.length > 7) localHistory.shift();
    recentTemplates.push(choice.id);
    if (recentTemplates.length > MAX_RECENT_TEMPLATES) recentTemplates.shift();
    return { id: choice.id, text: fill(choice.text, values) };
  };
}

const bombotLine = (picked, priority = 1) => ({ speaker: 'Bombot', kind: 'bombot', priority, ...picked });

function eventKind(event) {
  if (event.success === true || ['catch', 'boost', 'clean', 'lead', 'critical', 'heal', 'win'].includes(event.type?.split('.').at(-1))) return 'success';
  if (event.success === false || ['miss', 'trip', 'ignored', 'distracted', 'ko', 'disqualified'].includes(event.type?.split('.').at(-1))) return 'failure';
  return 'neutral';
}

// Frase principal de Bombot para un suceso real de la prueba.
export function getCompetitionCommentary(event, context, localHistory = []) {
  const pick = makePicker(localHistory);
  const values = { name: context.glob.name, competition: context.competition.name, move: event.move ?? '', rival: event.rival ?? '' };
  const type = event.type;

  if (type === 'competition.start') return bombotLine(pick('start', [
    '¡Ojos en la pista! {name} ya está en posición.',
    '¡Empieza la prueba! {name} no aparta la vista del objetivo.',
    '¡Todo listo! Vamos a ver de qué es capaz {name}.',
  ], values), 2);

  if (type === 'throw.launch') return bombotLine(pick('throw-launch', [
    '¡Allá va! Buena salida del lanzamiento.',
    '¡En el aire! {name} ya está leyendo la trayectoria.',
    '¡Lanzado! Ahora todo depende de la reacción de {name}.',
  ], values));
  if (type === 'throw.catch') return bombotLine(pick('throw-catch', [
    '¡La tiene! {name} ha seguido el vuelo hasta el final.',
    '¡Qué atrapada! Ni un segundo de duda.',
    '¡Directo a sus manos! {name} lo vio clarísimo.',
    '¡Eso sí que es entenderse con un lanzamiento!',
  ], values), 2);
  if (type === 'throw.refuse') return bombotLine(pick('throw-refuse', [
    'La ha atrapado… y ahora no quiere soltarla. ¡Eso no estaba en el plan!',
    '¡Eh, {name}! También hay que devolver el juguete.',
    'Parece que {name} ha decidido que el premio es quedarse con el objeto.',
  ], values), 2);
  if (type === 'throw.distracted') return bombotLine(pick('throw-distracted', [
    '¡Se ha quedado mirando al público! El objeto sigue por otro lado.',
    '{name} ha perdido de vista el lanzamiento por un momento.',
    '¡Atención, {name}! Esa distracción ha costado el intento.',
  ], values), 2);
  if (type === 'throw.miss') return bombotLine(pick('throw-miss', [
    '¡Se le fue entre las manos! Estuvo muy cerca.',
    '{name} llegó, pero el objeto encontró un hueco para escapar.',
    '¡Por muy poco! La próxima puede ser suya.',
    'No salió esta vez, pero {name} ya está preparado para el siguiente.',
  ], values), 2);

  if (type === 'race.start') return bombotLine(pick('race-start', [
    '¡Ya! Salen todos a la vez.',
    '¡Arranca la carrera! Nadie quiere ceder un paso.',
    '¡Salida limpia! {name} busca su ritmo.',
  ], values), 2);
  if (type === 'race.boost') return bombotLine(pick('race-boost', [
    '¡Ahí está la conexión! Un mimo y {name} sale disparado.',
    '¡Qué cambio de ritmo! {name} ha entendido la señal.',
    '¡Esprint perfecto! Eso se llama trabajar en equipo.',
  ], values), 2);
  if (type === 'race.missBoost') return bombotLine(pick('race-wait', [
    'Todavía no era el momento… hay que guardar ese ánimo.',
    '{name} agradece el gesto, pero el tramo rápido viene después.',
  ], values));
  if (type === 'race.distracted') return bombotLine(pick('race-distracted', [
    '¡Se ha quedado mirando a un lado! Los demás no esperan.',
    '{name} ha perdido el hilo un instante. Tiene que volver a la carrera.',
    'Una distracción en plena recta… ¡vamos, {name}!',
  ], values), 2);
  if (type === 'race.lead') return bombotLine(pick('race-lead', [
    '¡{name} se pone delante! Ahora toca defender la posición.',
    '¡Cambio de líder! {name} manda en la pista.',
    '¡Qué remontada! {name} acaba de tomar la cabeza.',
  ], values), 2);
  if (type === 'race.finish') return bombotLine(pick(event.won ? 'race-win' : 'race-finish', event.won ? [
    '¡Cruza primero! Qué final de {name}.',
    '¡Victoria en la meta! {name} no dejó nada guardado.',
  ] : [
    '¡Meta! {name} lo ha dado todo hasta el último paso.',
    'Cruza la línea sin rendirse. Ha sido una carrera durísima.',
  ], values), 4);

  if (type === 'obstacle.start') return bombotLine(pick('obstacle-start', [
    '¡En marcha! Aquí cada obstáculo exige una decisión distinta.',
    '¡Comienza el recorrido! {name} tendrá que escuchar muy bien.',
  ], values), 2);
  if (type === 'obstacle.ignored') return bombotLine(pick('obstacle-ignored', [
    '¡No ha reaccionado a la orden! Hay que recuperar su atención.',
    '{name} ha seguido a lo suyo. Esa indicación no le llegó.',
    '¡Uy! {name} oyó la orden, pero decidió otra cosa.',
  ], values), 2);
  if (type === 'obstacle.clean') return bombotLine(pick('obstacle-clean', [
    '¡Limpio! {name} supera el obstáculo sin rozarlo.',
    '¡Qué coordinación! Orden y movimiento al mismo tiempo.',
    '¡Perfecto! Así se pasa un obstáculo.',
  ], values), 2);
  if (type === 'obstacle.trip') return bombotLine(pick('obstacle-trip', [
    '¡Tropiezo! {name} se recompone y sigue.',
    'Ese obstáculo se cruzó más de la cuenta. ¡Arriba, {name}!',
    '¡Golpe inesperado! Todavía queda carrera.',
  ], values), 2);
  if (type === 'obstacle.cheat') return bombotLine(pick('obstacle-cheat', [
    'Un momento… eso no parecía una forma legal de pasar.',
    '¡He visto eso! El detector de trampas también, seguramente.',
    '{name} se ha saltado algo más que el obstáculo…',
  ], values), 3);
  if (type === 'obstacle.water') return bombotLine(pick('obstacle-water', event.success ? [
    '¡Al agua y fuera! {name} no pierde el ritmo.',
    '¡Buen cruce! La natación ha marcado la diferencia.',
  ] : [
    'El agua le corta el ritmo. Este tramo se está haciendo largo.',
    '{name} lucha contra el agua, pero no se detiene.',
  ], values), 2);
  if (type === 'obstacle.finish') return bombotLine(pick(event.won ? 'obstacle-win' : 'obstacle-finish', event.won ? [
    '¡Recorrido completo y primera posición! {name} ha enlazado cada obstáculo.',
    '¡Meta! {name} se lleva una carrera llena de decisiones.',
  ] : [
    '¡Meta! {name} termina un recorrido muy exigente.',
    'Cruza el final sin rendirse. Cada obstáculo ha enseñado algo.',
  ], values), 4);
  if (type === 'obstacle.disqualified') return bombotLine(pick('obstacle-disqualified', [
    '¡Descalificación! El detector no ha dejado pasar esas trampas.',
    'Se acabó: el sistema ha detectado la trampa.',
  ], values), 4);

  if (type === 'battle.start') return bombotLine(pick('battle-start', [
    '¡Empieza el combate! Los dos esperan el primer movimiento.',
    '¡Cara a cara! Aquí cada decisión puede cambiar el turno.',
  ], values), 2);
  if (type === 'battle.miss') return bombotLine(pick('battle-miss', [
    '¡El ataque pasa de largo! {rival} respira.',
    '¡Falló por muy poco! El combate sigue abierto.',
  ], values), 2);
  if (type === 'battle.critical') return bombotLine(pick('battle-critical', [
    '¡Golpe crítico! Eso se ha sentido hasta en la cabina.',
    '¡Qué impacto! El combate acaba de cambiar por completo.',
    '¡Directo al punto débil! Increíble.',
  ], values), 4);
  if (type === 'battle.hit') return bombotLine(pick('battle-hit', [
    '¡Buen golpe! {move} encuentra su objetivo.',
    '¡Impacta! Nadie puede relajarse aquí.',
    '{move} entra limpio. El rival tendrá que responder.',
  ], values), 2);
  if (type === 'battle.heal') return bombotLine(pick('battle-heal', [
    '¡Recupera fuerzas! Justo cuando más las necesitaba.',
    'Se toma un respiro y vuelve al combate con otra cara.',
  ], values), 2);
  if (type === 'battle.buff') return bombotLine(pick('battle-buff', [
    'Está preparando algo. El siguiente intercambio será distinto.',
    '¡Cambio de estrategia! Ya no pelea igual que hace un turno.',
  ], values));
  if (type === 'battle.ko') return bombotLine(pick('battle-ko', event.won ? [
    '¡Fuera de combate! {name} se lleva el duelo.',
    '¡Final del combate! {name} ha resistido hasta vencer.',
  ] : [
    '¡Fuera de combate! {name} ha luchado hasta el final.',
    'Se acabó el duelo. Toca descansar y volver más fuerte.',
  ], values), 4);

  if (type === 'competition.finish') return bombotLine(pick(event.won ? 'finish-win' : 'finish-loss', event.won ? [
    '¡Qué actuación! {name} cierra la prueba por todo lo alto.',
    '¡Victoria! Hoy {name} ha dejado huella.',
  ] : [
    'Termina la prueba. No fue la victoria, pero sí un paso adelante.',
    '{name} llega al final. Habrá otra oportunidad.',
  ], values), 4);
  return null;
}

function getAmbientComment(context, history) {
  const pick = makePicker(history);
  const values = { name: context.glob.name, competition: context.competition.name };
  return bombotLine(pick('ambient', [
    '¿Habéis visto cómo mira {name} la pista? Está metidísimo en la prueba.',
    '{name} busca un instante a su cuidador con la mirada. Esa confianza también cuenta.',
    'El público está pendiente de cada movimiento de {name}.',
    '¿Estará nervioso {name}? Desde aquí no lo parece.',
    'Nadie quiere perderse lo que pase ahora.',
    'Hay silencio en la grada… todos esperan el siguiente momento.',
  ], values));
}

function getRivalComment(event, context, history) {
  const available = context.rivals.filter((rival) => !rival.bot.isBombot && rival.bot.style !== 'cruel');
  if (!available.length || Math.random() > 0.2) return null;
  const rival = random(available);
  const pick = makePicker(history);
  const values = { name: context.glob.name, bot: rival.bot.name, rival: rival.glob.name };
  const success = eventKind(event) === 'success';
  const byStyle = {
    amable: success
      ? ['¡Muy buena, {name}!', 'Eso ha sido genial. ¡Seguid así!']
      : ['¡Ánimo, {name}! Todavía queda prueba.', 'Ha sido por poco. ¡No os rindáis!'],
    competitivo: success
      ? ['Bien hecho… pero {rival} todavía no ha terminado.', 'Nada mal, {name}. Ahora nos toca responder.']
      : ['Ahí tenemos nuestra oportunidad.', '{rival}, ¡ahora es cuando adelantamos!'],
    despreocupado: ['Yo no habría corrido tanto, la verdad.', 'Mi Glob y yo veníamos a pasarlo bien… creo.'],
    neutral: success
      ? ['¡Buen movimiento, {name}!', 'Eso cambia bastante la prueba.']
      : ['Uf, ha faltado muy poco.', 'Todavía puede darle la vuelta.'],
  };
  const picked = pick(`rival-${rival.bot.style}-${success}`, byStyle[rival.bot.style] ?? byStyle.neutral, values);
  return { speaker: rival.bot.name, kind: 'rival', priority: 1, ...picked };
}

function noeliaReaction(event, context) {
  const name = context.glob.name;
  if (event.type === 'obstacle.cheat') return `NO. Eso ha sido trampa… aunque por una vez ha tenido gracia.`;
  if (event.type === 'obstacle.disqualified') return 'NO. Si haces trampas, por lo menos que no te pillen.';
  if (eventKind(event) === 'success') return `${name} no lo ha hecho mal… para ser de quien es.`;
  if (eventKind(event) === 'failure') return `NO. ¿Ese era el plan? Porque ha salido fatal.`;
  return `NO. ${name} tarda demasiado. Aparta, ya comento yo.`;
}

export function startCompetitionCommentary(ui, context) {
  const box = document.createElement('div');
  box.className = 'commentary';
  box.setAttribute('aria-live', 'polite');
  ui.body.prepend(box);

  const history = [];
  const queue = [];
  let timer = null;
  let hijackTimer = null;
  let stopped = false;
  let hijacked = false;
  let lastShownAt = 0;
  let lastEvent = { type: 'competition.start' };
  let quickChatCount = 0;
  let disqualified = false;
  const noeliaCompetes = context.rivals.some((rival) => rival.bot.style === 'cruel');
  const shouldHijack = noeliaCompetes || Math.random() < 0.2;

  const render = (line) => {
    lastShownAt = Date.now();
    box.className = `commentary commentary--${line.kind}`;
    box.innerHTML = `<strong>${escapeHtml(line.speaker)}</strong><span>${escapeHtml(line.text)}</span>`;
  };

  const schedule = (delay) => {
    clearTimeout(timer);
    timer = setTimeout(flush, delay);
  };

  const flush = () => {
    if (stopped) return;
    const line = queue.shift();
    if (line) {
      render(line);
      schedule(2600 + Math.random() * 900);
      return;
    }
    queue.push(getAmbientComment(context, history));
    schedule(6500 + Math.random() * 3500);
  };

  const enqueue = (line, front = false) => {
    if (!line || stopped) return;
    const wasEmpty = queue.length === 0;
    if (front) queue.unshift(line);
    else if (queue.length < 5 || line.priority >= 3) queue.push(line);
    if (wasEmpty && queue.length) schedule(Math.max(250, 2600 - (Date.now() - lastShownAt)));
  };

  const quickChatPanel = document.createElement('div');
  quickChatPanel.className = 'quick-chat';
  quickChatPanel.innerHTML = '<small>MI GLOB · Quick chat</small><div></div>';
  const quickChatButtons = quickChatPanel.querySelector('div');
  getQuickChatOptions(context).forEach((entry) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = `${entry.prefix ? `${entry.prefix} ` : ''}${fillQuickChat(entry.text, context)}`;
    button.addEventListener('click', () => {
      if (stopped || disqualified) return;
      quickChatCount += 1;
      enqueue({
        speaker: context.glob?.name ?? 'Mi Glob',
        kind: 'quick-chat',
        priority: 5,
        id: `quick-chat-${quickChatCount}`,
        text: fillQuickChat(entry.text, context),
      }, true);
      if (quickChatCount >= 63) {
        disqualified = true;
        enqueue({
          speaker: 'Bombot',
          kind: 'bombot-angry',
          priority: 5,
          id: 'quick-chat-disqualified',
          text: '¡63 interrupciones! Se acabó. Te descalifico por exceso de charla.',
        }, true);
        context.onQuickChatDisqualified?.();
        quickChatButtons.querySelectorAll('button').forEach((item) => { item.disabled = true; });
      }
    });
    quickChatButtons.append(button);
  });
  ui.body.append(quickChatPanel);

  const hijack = (event = lastEvent) => {
    if (!shouldHijack || hijacked || stopped) return;
    hijacked = true;
    const sequence = [
      { speaker: 'NOelia', kind: 'noelia', priority: 5, id: 'noelia-open', text: 'NO. Aparta. A partir de ahora retransmito yo.' },
      { speaker: 'NOelia', kind: 'noelia', priority: 5, id: 'noelia-react', text: noeliaReaction(event, context) },
      { speaker: 'Bombot', kind: 'bombot-angry', priority: 5, id: 'bombot-angry', text: '¡NOelia! ¡Devuélveme el micrófono ahora mismo!' },
      { speaker: 'NOelia', kind: 'noelia', priority: 5, id: 'noelia-no', text: 'NO.' },
      { speaker: 'Bombot', kind: 'bombot-angry', priority: 5, id: 'bombot-return', text: 'Disculpad la interrupción. Ejem… ¡seguimos con la prueba!' },
    ];
    queue.splice(0, 0, ...sequence);
    schedule(250);
  };

  const emit = (event) => {
    if (!event || stopped) return;
    lastEvent = event;
    if (shouldHijack && !hijacked && (noeliaCompetes || Math.random() < 0.28)) hijack(event);
    const main = getCompetitionCommentary(event, context, history);
    if (main && FINAL_EVENT_TYPES.has(event.type)) {
      queue.length = 0;
      clearTimeout(timer);
      timer = null;
      render(main);
      return;
    }
    enqueue(main, (main?.priority ?? 0) >= 4);
    enqueue(getRivalComment(event, context, history));
  };

  const opening = getCompetitionCommentary({ type: 'competition.start' }, context, history);
  render(opening);
  schedule(3200);
  if (shouldHijack) hijackTimer = setTimeout(() => hijack(lastEvent), noeliaCompetes ? 6500 : 11000);

  const stop = () => {
    if (stopped) return;
    stopped = true;
    clearTimeout(timer);
    clearTimeout(hijackTimer);
  };
  ui.onDispose(stop);
  return { emit, stop, quickChatCount: () => quickChatCount, disqualified: () => disqualified };
}
