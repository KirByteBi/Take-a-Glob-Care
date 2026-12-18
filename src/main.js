import './styles.css';
import {
  ASSETS,
  FACE_INTERACTIONS,
  ITEM_CATALOG,
  ITEM_CATEGORIES,
  NEEDS,
  PERSONALITY_REACTIONS,
  SPECIES,
  getSpecies,
} from './game-data.js';
import {
  addExperience,
  adoptGlob,
  applyTimeDecay,
  canPerform,
  changeNeeds,
  evolveGlob,
  getActiveGlob,
  getCareAverage,
  getEvolutionBonuses,
  getEvolutionPrice,
  getEvolutionStatus,
  getMood,
  keepCurrentForm,
  loadState,
  purchaseEvolution,
  resetSave,
  respondsToCue,
  saveState,
  setActiveGlob,
} from './game-state.js';

const app = document.querySelector('#app');
const toastRegion = document.querySelector('#toast-region');
let state = loadState();
let view = state.hasAdopted ? 'home' : 'adoption';
let adoptionSelection = 'green';
let adoptionName = '';
let selectedItemCategory = 'food';
let actionLocked = false;
let modal = null;
let lastPetRewardAt = 0;
let lastFaceRewardAt = 0;
let faceReactionTimeout = null;
const lastFaceReactionByGlob = new Map();

const escapeHtml = (value) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');

const formatNumber = (value) => new Intl.NumberFormat('es-ES').format(Math.floor(value));
const rounded = (value) => Math.round(Math.max(0, Math.min(100, value)));

function render() {
  applyTimeDecay(state);
  if (!state.hasAdopted) {
    renderFirstAdoption();
    return;
  }

  const activeGlob = getActiveGlob(state);
  app.innerHTML = `
    <div class="app-shell">
      ${renderHeader(activeGlob)}
      <main class="main-content" id="main-content">
        ${view === 'home' ? renderHome(activeGlob) : ''}
        ${view === 'adoption' ? renderAdoptionCenter() : ''}
        ${view === 'profile' ? renderProfile(activeGlob) : ''}
      </main>
      ${renderNavigation()}
      ${modal ? renderModal() : ''}
    </div>
  `;

  if (view === 'home') setupPetting();
}

function renderHeader(glob) {
  return `
    <header class="topbar">
      <button class="brand" data-action="go-home" aria-label="Volver a la habitación">
        <span class="brand-mark" aria-hidden="true">G</span>
        <span><strong>Take a Glob Care</strong><small>${escapeHtml(glob.name)} está ${getMood(glob).label.toLowerCase()}</small></span>
      </button>
      <div class="wallet" aria-label="Monedas">
        ${renderCurrency('pycoins', 'PyCoins', true)}
        ${renderCurrency('globets', 'Globets', false)}
      </div>
    </header>
  `;
}

function renderCurrency(id, label, active) {
  return `
    <div class="currency-pill ${active ? '' : 'currency-pill--muted'}" title="${label}">
      <img src="${ASSETS.currencies[id]}" alt="" />
      <span>${formatNumber(state.currencies[id])}</span>
      <small>${label}</small>
    </div>
  `;
}

function renderNavigation() {
  const navItems = [
    ['home', '⌂', 'Hogar'],
    ['adoption', '♡', 'Adoptar'],
    ['contests', '♕', 'Concursos'],
    ['profile', '●', 'Mi Glob'],
  ];

  return `
    <nav class="bottom-nav" aria-label="Navegación principal">
      ${navItems
        .map(
          ([id, icon, label]) => `
            <button class="nav-button ${view === id ? 'is-active' : ''}" data-view="${id}">
              <span aria-hidden="true">${icon}</span><small>${label}</small>
            </button>
          `,
        )
        .join('')}
    </nav>
  `;
}

function renderHome(glob) {
  const species = getSpecies(glob.speciesId);
  const mood = getMood(glob);
  const art = species.forms[Math.min(glob.evolution, species.forms.length - 1)] ?? species.art;
  const reactionKey = mood.id === 'good' ? 'happy' : mood.id;
  const reaction = PERSONALITY_REACTIONS[species.id][reactionKey] ?? PERSONALITY_REACTIONS[species.id].neutral;

  return `
    <section class="home-layout">
      <aside class="needs-card card">
        <div class="section-heading">
          <div><span class="eyebrow">Estado de hoy</span><h2>Cuidados</h2></div>
          <span class="mood-chip">${mood.icon} ${mood.label}</span>
        </div>
        <div class="needs-list">
          ${NEEDS.map((need) => renderNeed(glob, need)).join('')}
        </div>
        <p class="care-note"><strong>${escapeHtml(glob.name)}</strong> ${reaction}.</p>
      </aside>

      <section class="room-card" aria-label="Habitación de ${escapeHtml(glob.name)}">
        <div class="room-sun" aria-hidden="true"></div>
        <div class="room-window" aria-hidden="true"><span></span><span></span><span></span></div>
        <div class="room-shelf" aria-hidden="true"><i></i><i></i><i></i></div>
        <div class="room-rug" aria-hidden="true"></div>
        <div id="effect-layer" class="effect-layer" aria-hidden="true"></div>
        <div id="face-reaction" class="face-reaction face-reaction--${species.id}" aria-live="polite" hidden>
          <strong class="face-expression"></strong>
          <span class="face-message"></span>
        </div>
        <div
          id="glob-interaction"
          class="glob-stage mood-${mood.id}"
          data-action="pet-quick"
          role="button"
          tabindex="0"
          aria-label="Acariciar a ${escapeHtml(glob.name)}"
          style="--glob-color: ${species.color}"
        >
          <span class="glob-shadow"></span>
          <img src="${art}" alt="${species.name}, ${escapeHtml(glob.name)}" style="filter:${species.artFilter || 'none'}" draggable="false" />
          <button
            class="face-hotspot face-hotspot--${species.id}"
            data-action="face-touch"
            aria-label="${species.faceLabel}"
            style="--face-left:${species.faceZone.left};--face-top:${species.faceZone.top};--face-width:${species.faceZone.width};--face-height:${species.faceZone.height}"
          ><span aria-hidden="true">${species.id === 'black' ? '✦' : '☝'}</span></button>
          <span class="pet-hint">Desliza para acariciar · toca su cara</span>
        </div>
        <div class="glob-nameplate">
          <span>${mood.icon}</span>
          <div><strong>${escapeHtml(glob.name)}</strong><small>${species.name} · Nv. ${glob.level}</small></div>
        </div>
      </section>

      <aside class="actions-card card">
        <div class="section-heading">
          <div><span class="eyebrow">Tiempo juntos</span><h2>¿Qué hacemos?</h2></div>
        </div>
        <div class="item-category-tabs" role="tablist" aria-label="Tipos de objetos">
          ${ITEM_CATEGORIES.map((category) => `
            <button
              class="item-category ${selectedItemCategory === category.id ? 'is-active' : ''}"
              data-item-category="${category.id}"
              role="tab"
              aria-selected="${selectedItemCategory === category.id}"
            ><span>${category.icon}</span>${category.label}</button>
          `).join('')}
        </div>
        <div class="item-shelf" role="tabpanel">
          ${ITEM_CATALOG.filter((item) => item.category === selectedItemCategory).map(renderItemCard).join('')}
        </div>
        <button class="care-action care-action--pet" data-care="pet">
          <span class="action-icon">♥</span>
          <span><strong>Mimos</strong><small>Sube la amistad</small></span>
        </button>
        <div class="xp-summary">
          <div><span>Experiencia</span><strong>${glob.xp.total} XP</strong></div>
          <div class="mini-progress"><span style="width:${(glob.xp.total % 60) / 0.6}%"></span></div>
          <small>${60 - (glob.xp.total % 60)} XP para el siguiente nivel</small>
        </div>
      </aside>
    </section>
  `;
}

function renderNeed(glob, need) {
  const value = rounded(glob.needs[need.id]);
  const status = value >= 70 ? 'Bien' : value >= 40 ? 'Atención' : 'Bajo';
  return `
    <div class="need-row">
      <span class="need-icon" style="--need-color:${need.color}">${need.icon}</span>
      <div class="need-content">
        <div><span>${need.label}</span><small>${status}</small></div>
        <div class="need-track" role="progressbar" aria-label="${need.label}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${value}">
          <span style="width:${value}%;--need-color:${need.color}"></span>
        </div>
      </div>
      <strong>${value}</strong>
    </div>
  `;
}

function renderItemCard(item) {
  return `
    <button class="item-card" data-item-id="${item.id}" title="${escapeHtml(item.description)}">
      <span class="item-art"><img src="${item.art}" alt="" /></span>
      <span class="item-copy"><strong>${escapeHtml(item.name)}</strong><small>${escapeHtml(item.description)}</small></span>
      <span class="item-cost ${item.cost === 0 ? 'is-free' : ''}">
        ${item.cost === 0 ? 'Gratis' : `<img src="${ASSETS.currencies.pycoins}" alt="" />${item.cost}`}
      </span>
    </button>
  `;
}

function renderFirstAdoption() {
  const selected = getSpecies(adoptionSelection);
  app.innerHTML = `
    <main class="onboarding">
      <section class="welcome-panel">
        <div class="welcome-copy">
          <span class="logo-lockup"><b>G</b> Take a Glob Care</span>
          <span class="eyebrow">Centro de adopción de Bombot</span>
          <h1>Tu nueva amistad<br />empieza aquí.</h1>
          <p>Conoce a los Globs, elige a tu primer compañero y aprended a cuidaros el uno al otro.</p>
          <div class="bombot-dialogue">
            <img src="${ASSETS.bombot}" alt="Bombot" />
            <div><strong>¡Hola! Soy Bombot.</strong><p>Tu primera adopción es gratis. Elige con calma: cada Glob tiene su propio carácter.</p></div>
          </div>
        </div>
        <div class="welcome-art" style="--species-color:${selected.color}">
          <div class="art-orbit"><span></span><span></span><span></span></div>
          <img src="${selected.art}" alt="${selected.name}" style="filter:${selected.artFilter || 'none'}" />
          <div class="selected-badge"><small>Has elegido</small><strong>${selected.name}</strong><span>${selected.trait}</span></div>
        </div>
      </section>

      <section class="adoption-setup">
        <div class="setup-heading"><div><span class="step-number">01</span><h2>Elige a tu Glob</h2></div><p>El primero se unirá a ti gratis.</p></div>
        <div class="species-picker">
          ${SPECIES.map((species) => renderSpeciesChoice(species, species.id === adoptionSelection)).join('')}
        </div>
        <div class="name-step">
          <label for="glob-name"><span class="step-number">02</span><span><strong>¿Cómo se llamará?</strong><small>Puedes usar hasta 18 caracteres.</small></span></label>
          <div class="name-input-wrap">
            <input id="glob-name" maxlength="18" autocomplete="off" placeholder="Escribe un nombre…" value="${escapeHtml(adoptionName)}" />
            <button class="primary-button" data-action="first-adopt">Adoptar gratis <span>→</span></button>
          </div>
        </div>
      </section>
    </main>
  `;

  document.querySelector('#glob-name')?.focus({ preventScroll: true });
}

function renderSpeciesChoice(species, selected) {
  return `
    <button class="species-choice ${selected ? 'is-selected' : ''}" data-species="${species.id}" style="--species-color:${species.color};--species-ink:${species.ink}">
      <span class="choice-art"><img src="${species.art}" alt="" style="filter:${species.artFilter || 'none'}" /></span>
      <span class="choice-copy"><strong>${species.name}</strong><small>${species.trait}</small></span>
      <span class="choice-check">✓</span>
    </button>
  `;
}

function renderAdoptionCenter() {
  const active = getActiveGlob(state);
  const evolutionOffers = state.purchasableEvolutions
    .map((key) => {
      const [speciesId, evolutionIndex] = key.split(':');
      return { speciesId, evolutionIndex: Number(evolutionIndex) };
    })
    .filter(({ speciesId, evolutionIndex }) => getSpecies(speciesId).forms[evolutionIndex]);
  return `
    <section class="page-stack adoption-page">
      <div class="page-hero adoption-hero">
        <div>
          <span class="eyebrow">Centro de adopción</span>
          <h1>La familia puede crecer.</h1>
          <p>Bombot cuida de estos Globs mientras esperan un hogar. Las nuevas adopciones se realizan con PyCoins.</p>
        </div>
        <div class="hero-bombot">
          <img src="${ASSETS.bombot}" alt="Bombot" />
          <p>“Elegir bien importa más que elegir rápido.”</p>
        </div>
      </div>
      <div class="family-strip card">
        <div><span class="eyebrow">Tu familia</span><strong>${state.globs.length} ${state.globs.length === 1 ? 'Glob' : 'Globs'}</strong></div>
        <div class="family-members">
          ${state.globs
            .map((glob) => {
              const species = getSpecies(glob.speciesId);
              const formArt = species.forms[glob.evolution] ?? species.art;
              return `<button class="family-avatar ${glob.id === active.id ? 'is-active' : ''}" data-switch-glob="${glob.id}" title="Jugar con ${escapeHtml(glob.name)}"><img src="${formArt}" alt="" style="filter:${species.artFilter || 'none'}" /><span>${escapeHtml(glob.name)}</span></button>`;
            })
            .join('')}
        </div>
      </div>
      <div class="adoption-grid">
        ${SPECIES.map((species) => renderAdoptionCard(species)).join('')}
      </div>
      ${evolutionOffers.length ? `
        <section class="evolution-market">
          <div class="section-heading"><div><span class="eyebrow">Evoluciones desbloqueadas</span><h2>Formas disponibles por separado</h2></div></div>
          <p class="evolution-market-intro">Estas formas se desbloquearon al conservar la forma de otro Glob. Cada una cuesta un 15 % más que la etapa anterior.</p>
          <div class="adoption-grid evolution-offer-grid">
            ${evolutionOffers.map(({ speciesId, evolutionIndex }) => renderEvolutionOffer(speciesId, evolutionIndex)).join('')}
          </div>
        </section>
      ` : ''}
      <p class="currency-note"><img src="${ASSETS.currencies.globets}" alt="" /> Los Globets se reservarán para contenido especial futuro. No son necesarios para adoptar.</p>
    </section>
  `;
}

function renderAdoptionCard(species) {
  const owned = state.globs.some((glob) => glob.speciesId === species.id);
  const affordable = state.currencies.pycoins >= species.adoptionCost;
  return `
    <article class="adoption-card ${owned ? 'is-owned' : ''}" style="--species-color:${species.color};--species-ink:${species.ink}">
      <div class="adoption-art"><span>${owned ? 'En tu familia' : species.trait}</span><img src="${species.art}" alt="${species.name}" style="filter:${species.artFilter || 'none'}" /></div>
      <div class="adoption-card-copy">
        <div><h2>${species.name}</h2>${species.provisional ? '<small class="prototype-tag">Diseño provisional</small>' : ''}</div>
        <p>${species.description}</p>
        <div class="trait-list"><span>${species.trait}</span><span>Personalidad única</span></div>
        ${
          owned
            ? '<button class="secondary-button" disabled>Ya adoptado</button>'
            : `<button class="primary-button ${affordable ? '' : 'is-muted'}" data-open-adoption="${species.id}"><img src="${ASSETS.currencies.pycoins}" alt="" /> ${species.adoptionCost} PyCoins</button>`
        }
      </div>
    </article>
  `;
}

function renderProfile(glob) {
  const species = getSpecies(glob.speciesId);
  const mood = getMood(glob);
  const care = rounded(getCareAverage(glob));
  const adoptedDate = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'long', year: 'numeric' }).format(glob.adoptedAt);
  const evolutionStatus = getEvolutionStatus(glob);
  const evolutionBonuses = getEvolutionBonuses(glob);
  const currentFormArt = species.forms[evolutionStatus.currentIndex] ?? species.art;
  const nextFormArt = evolutionStatus.hasNext ? species.forms[evolutionStatus.nextIndex] : null;

  return `
    <section class="page-stack profile-page">
      <div class="profile-hero" style="--species-color:${species.color}">
        <div class="profile-art"><span class="profile-orbit"></span><img src="${currentFormArt}" alt="${species.name}" style="filter:${species.artFilter || 'none'}" /></div>
        <div class="profile-intro">
          <span class="eyebrow">Ficha de compañero</span>
          <h1>${escapeHtml(glob.name)}</h1>
          <p>${species.name} · Nivel ${glob.level}</p>
          <div class="profile-tags"><span>${mood.icon} ${mood.label}</span><span>◆ ${species.trait}</span><span>◇ ${escapeHtml(glob.secondaryTrait)}</span></div>
        </div>
      </div>
      <div class="profile-grid">
        <article class="card detail-card">
          <span class="eyebrow">Personalidad</span><h2>${species.tagline}</h2><p>${species.description}</p>
          <dl><div><dt>Rasgo de especie</dt><dd>${species.trait}</dd></div><div><dt>Rasgo individual</dt><dd>${escapeHtml(glob.secondaryTrait)}</dd></div><div><dt>Adoptado</dt><dd>${adoptedDate}</dd></div></dl>
        </article>
        <article class="card detail-card">
          <span class="eyebrow">Desarrollo</span><h2>Experiencia y aprendizaje</h2>
          <div class="big-stat"><strong>${glob.xp.total}</strong><span>XP total</span></div>
          <div class="skill-row"><span>Pelota y frisbee</span><strong>${glob.xp.ball} XP</strong></div>
          <div class="skill-row"><span>Salto</span><strong>${glob.xp.jump} XP</strong></div>
          <div class="skill-row is-locked"><span>Paseos</span><strong>Próximamente</strong></div>
          <div class="skill-row evolution-bonus-row"><span>${evolutionBonuses.trait}</span><strong>Etapa ${evolutionBonuses.stage + 1}</strong></div>
          <div class="skill-row evolution-bonus-row"><span>Capacidad de aprendizaje</span><strong>${evolutionBonuses.learningPercent ? `+${evolutionBonuses.learningPercent}%` : 'Base'}</strong></div>
          <div class="skill-row evolution-bonus-row"><span>Respuesta a indicaciones</span><strong>${evolutionBonuses.responsePercent ? `+${evolutionBonuses.responsePercent}%` : 'Base'}</strong></div>
        </article>
        <article class="card detail-card evolution-card ${evolutionStatus.unlocked && !evolutionStatus.declined ? 'is-ready' : ''}">
          <span class="eyebrow">Evolución opcional</span>
          <h2>${evolutionStatus.isMax ? 'Evolución completa' : 'Tu decisión, a su tiempo'}</h2>
          <p>${evolutionStatus.isMax
            ? `${escapeHtml(glob.name)} ha alcanzado su última forma disponible.`
            : `La experiencia desbloquea la siguiente forma, pero tú decides si ${escapeHtml(glob.name)} evoluciona o se queda como está.`}</p>
          <div class="form-counter">Forma ${evolutionStatus.currentIndex + 1} de ${species.forms.length}</div>
          ${evolutionStatus.hasNext ? `
            <div class="evolution-preview" aria-label="Comparación entre la forma actual y la siguiente">
              <div><img src="${currentFormArt}" alt="Forma actual" /><small>Actual</small></div>
              <span aria-hidden="true">→</span>
              <div class="next-form ${evolutionStatus.unlocked ? '' : 'is-locked'}"><img src="${nextFormArt}" alt="Siguiente forma" /><small>${evolutionStatus.declined ? 'En adopciones' : evolutionStatus.unlocked ? 'Desbloqueada' : 'Siguiente'}</small></div>
            </div>
            <div class="evolution-progress">
              <div><span>Progreso de desbloqueo</span><strong>${Math.round(evolutionStatus.progress)}%</strong></div>
              <div><span style="width:${evolutionStatus.progress}%"></span></div>
              <small>${glob.xp.total} / ${evolutionStatus.requiredXp} XP · La amistad no determina la evolución</small>
            </div>
            ${evolutionStatus.unlocked ? `
              <div class="evolution-ready ${evolutionStatus.declined ? 'is-declined' : ''}">
                <strong>${evolutionStatus.declined ? 'Has conservado esta forma' : `${escapeHtml(glob.name)} está a punto de evolucionar`}</strong>
                <p>${evolutionStatus.declined
                  ? `Esta decisión queda aplicada a ${escapeHtml(glob.name)}. La forma siguiente puede adoptarse por separado por ${getEvolutionPrice(glob.speciesId, evolutionStatus.nextIndex)} PyCoins.`
                  : 'Puedes dejar que evolucione gratuitamente o conservar su forma. Si la conservas, la evolución aparecerá como una adopción independiente con un precio un 15 % superior.'}</p>
                <div class="evolution-actions">
                  ${evolutionStatus.declined
                    ? '<button class="primary-button" data-action="open-evolution-center">Ver evolución disponible</button>'
                    : '<button class="primary-button" data-action="evolve-glob">Dejar evolucionar</button><button class="secondary-button" data-action="keep-current-form">Conservar forma</button>'}
                </div>
              </div>
            ` : ''}
          ` : '<div class="evolution-complete"><span>★</span><strong>Última forma alcanzada</strong></div>'}
        </article>
        <article class="card detail-card stats-card">
          <span class="eyebrow">Bienestar</span><h2>${care}% de cuidados</h2><p>La experiencia indica lo que sabe hacer. Los cuidados y la amistad influyen en sus ganas de colaborar.</p>
          <div class="wellbeing-ring" style="--progress:${care * 3.6}deg"><span>${care}<small>/100</small></span></div>
        </article>
      </div>
      <button class="text-button danger-link" data-action="confirm-reset">Reiniciar partida guardada</button>
    </section>
  `;
}

function renderModal() {
  if (modal.type === 'adopt') {
    const species = getSpecies(modal.speciesId);
    return `
      <div class="modal-backdrop" data-action="close-modal">
        <section class="modal-card" role="dialog" aria-modal="true" aria-labelledby="modal-title" data-modal-body>
          <button class="modal-close" data-action="close-modal" aria-label="Cerrar">×</button>
          <div class="modal-art" style="--species-color:${species.color}"><img src="${species.art}" alt="${species.name}" style="filter:${species.artFilter || 'none'}" /></div>
          <span class="eyebrow">Nueva adopción</span><h2 id="modal-title">¿Cómo se llamará?</h2><p>${species.name} se unirá a tu familia por ${species.adoptionCost} PyCoins.</p>
          <input id="modal-glob-name" maxlength="18" autocomplete="off" placeholder="Nombre de tu Glob" value="" />
          <button class="primary-button full-button" data-action="confirm-adoption" data-species-id="${species.id}"><img src="${ASSETS.currencies.pycoins}" alt="" /> Confirmar por ${species.adoptionCost}</button>
        </section>
      </div>
    `;
  }

  return `
    <div class="modal-backdrop" data-action="close-modal">
      <section class="modal-card compact-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" data-modal-body>
        <span class="modal-warning">!</span><h2 id="modal-title">¿Reiniciar la partida?</h2><p>Se borrarán tus Globs, monedas y progreso guardado en este navegador.</p>
        <div class="modal-actions"><button class="secondary-button" data-action="close-modal">Cancelar</button><button class="danger-button" data-action="reset-save">Sí, reiniciar</button></div>
      </section>
    </div>
  `;
}

function showToast(message, icon = '✓') {
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.innerHTML = `<span>${icon}</span><p>${escapeHtml(message)}</p>`;
  toastRegion.append(toast);
  requestAnimationFrame(() => toast.classList.add('is-visible'));
  setTimeout(() => {
    toast.classList.remove('is-visible');
    setTimeout(() => toast.remove(), 250);
  }, 2800);
}

function showBombot(message) {
  const toast = document.createElement('div');
  toast.className = 'bombot-toast';
  toast.innerHTML = `<img src="${ASSETS.bombot}" alt="" /><div><strong>Bombot</strong><p>${escapeHtml(message)}</p></div>`;
  toastRegion.append(toast);
  requestAnimationFrame(() => toast.classList.add('is-visible'));
  setTimeout(() => {
    toast.classList.remove('is-visible');
    setTimeout(() => toast.remove(), 250);
  }, 4200);
}

function createEffects(kind) {
  const layer = document.querySelector('#effect-layer');
  if (!layer) return;
  const content = {
    feed: ['🍎', '✦', '✦'],
    water: ['💧', '💧', '✦'],
    bath: ['○', '◌', '○', '✧', '◌'],
    pet: ['♥', '♥', '♡'],
    ball: ['⚽', '✦'],
  }[kind] ?? ['✦'];

  content.forEach((symbol, index) => {
    const particle = document.createElement('span');
    particle.className = `effect-particle effect-${kind}`;
    particle.textContent = symbol;
    particle.style.setProperty('--x', `${34 + Math.random() * 34}%`);
    particle.style.setProperty('--delay', `${index * 90}ms`);
    layer.append(particle);
    setTimeout(() => particle.remove(), 1400);
  });
}

function reactToFace() {
  const glob = getActiveGlob(state);
  const species = getSpecies(glob.speciesId);
  const reactions = FACE_INTERACTIONS[species.id] ?? FACE_INTERACTIONS.green;
  const previousIndex = lastFaceReactionByGlob.get(glob.id) ?? -1;
  let reactionIndex = Math.floor(Math.random() * reactions.length);
  if (reactions.length > 1 && reactionIndex === previousIndex) {
    reactionIndex = (reactionIndex + 1) % reactions.length;
  }
  lastFaceReactionByGlob.set(glob.id, reactionIndex);
  const reaction = reactions[reactionIndex];
  const bubble = document.querySelector('#face-reaction');
  const stage = document.querySelector('#glob-interaction');
  const layer = document.querySelector('#effect-layer');
  if (!bubble || !stage) return;

  clearTimeout(faceReactionTimeout);
  stage.classList.remove(
    'face-motion-soft',
    'face-motion-nuzzle',
    'face-motion-tilt',
    'face-motion-excited',
    'face-motion-charge',
    'face-motion-sway',
    'face-motion-glitch',
    'face-motion-startled',
    'face-motion-wobble',
  );
  stage.classList.add(`face-motion-${reaction.motion}`);
  bubble.querySelector('.face-expression').textContent = reaction.expression;
  bubble.querySelector('.face-message').textContent = reaction.message;
  bubble.hidden = false;
  requestAnimationFrame(() => bubble.classList.add('is-visible'));

  if (layer) {
    Array.from({ length: species.id === 'black' ? 5 : 3 }, (_, index) => {
      const particle = document.createElement('span');
      particle.className = `effect-particle face-symbol face-symbol--${species.id}`;
      particle.textContent = reaction.symbol;
      particle.style.setProperty('--x', `${36 + Math.random() * 30}%`);
      particle.style.setProperty('--delay', `${index * 75}ms`);
      layer.append(particle);
      setTimeout(() => particle.remove(), 1400);
      return particle;
    });
  }

  const now = Date.now();
  if (now - lastFaceRewardAt >= 8_000) {
    lastFaceRewardAt = now;
    changeNeeds(glob, { friendship: 0.8, fun: 0.5 });
    saveState(state);
  }

  faceReactionTimeout = setTimeout(() => {
    bubble.classList.remove('is-visible');
    stage.classList.remove(`face-motion-${reaction.motion}`);
    setTimeout(() => {
      bubble.hidden = true;
    }, 180);
  }, 2700);
}

function useCareItem(item) {
  if (actionLocked || !item || item.category === 'play') return;
  const glob = getActiveGlob(state);

  if (state.currencies.pycoins < item.cost) {
    showBombot('Te faltan PyCoins. Utiliza un juguete gratuito para conseguir más.');
    return;
  }

  state.currencies.pycoins -= item.cost;
  changeNeeds(glob, item.changes);
  state.stats.totalCareActions += 1;
  saveState(state);
  createEffects(item.effect);
  document.querySelector('#glob-interaction')?.classList.add('is-reacting');
  actionLocked = true;
  showToast(`${item.name}: ${item.reaction}`, '✦');
  setTimeout(() => {
    actionLocked = false;
    render();
  }, 850);
}

function rewardPetting() {
  const now = Date.now();
  if (now - lastPetRewardAt < 900) return;
  lastPetRewardAt = now;
  const glob = getActiveGlob(state);
  changeNeeds(glob, { friendship: 3, fun: 1 });
  state.stats.totalCareActions += 1;
  saveState(state);
  createEffects('pet');
  showToast(`${glob.name} disfruta de tus mimos.`, '♥');
  setTimeout(render, 700);
}

function setupPetting() {
  const target = document.querySelector('#glob-interaction');
  if (!target) return;
  let active = false;
  let travelled = 0;
  let previous = null;

  target.addEventListener('keydown', (event) => {
    if (event.target !== target || !['Enter', ' '].includes(event.key)) return;
    event.preventDefault();
    rewardPetting();
  });

  target.addEventListener('pointerdown', (event) => {
    if (event.target.closest('.face-hotspot')) return;
    active = true;
    travelled = 0;
    previous = { x: event.clientX, y: event.clientY };
    target.setPointerCapture?.(event.pointerId);
    target.classList.add('is-petting');
  });

  target.addEventListener('pointermove', (event) => {
    if (!active || !previous) return;
    const distance = Math.hypot(event.clientX - previous.x, event.clientY - previous.y);
    travelled += distance;
    previous = { x: event.clientX, y: event.clientY };
    if (travelled > 45) {
      createEffects('pet');
      travelled = -30;
    }
  });

  const finish = () => {
    if (!active) return;
    active = false;
    target.classList.remove('is-petting');
    if (travelled > 12 || travelled < 0) rewardPetting();
  };
  target.addEventListener('pointerup', finish);
  target.addEventListener('pointercancel', finish);
}

function playWithItem(item) {
  if (actionLocked || !item || item.category !== 'play') return;
  const glob = getActiveGlob(state);
  if (!canPerform(glob)) {
    showBombot(`${glob.name} necesita comer, beber o descansar antes de jugar.`);
    return;
  }

  if (state.currencies.pycoins < item.cost) {
    showBombot(`Necesitas ${item.cost - state.currencies.pycoins} PyCoins más para usar ${item.name}.`);
    return;
  }

  if (!respondsToCue(glob)) {
    const species = getSpecies(glob.speciesId);
    changeNeeds(glob, { friendship: 0.5 });
    saveState(state);
    createEffects('pet');
    const explanation = species.id === 'black'
      ? `${glob.name} ha cambiado de idea de forma impredecible. Ten paciencia: la amistad mejorará su disposición a responder.`
      : `${glob.name} se ha distraído. Una amistad mayor facilitará que responda a tus indicaciones.`;
    showBombot(explanation);
    return;
  }

  const room = document.querySelector('.room-card');
  const stage = document.querySelector('#glob-interaction');
  if (!room || !stage) return;
  state.currencies.pycoins -= item.cost;
  actionLocked = true;

  const playObject = document.createElement('img');
  playObject.src = item.art;
  playObject.alt = '';
  playObject.className = `play-object play-object--${item.activity}`;
  room.append(playObject);

  if (item.activity === 'jump') {
    requestAnimationFrame(() => playObject.classList.add('is-active'));
    setTimeout(() => stage.classList.add('is-jumping'), 250);
  } else {
    playObject.style.setProperty('--object-x', `${15 + Math.random() * 65}%`);
    requestAnimationFrame(() => playObject.classList.add('is-thrown'));
    setTimeout(() => stage.classList.add('is-fetching'), 420);
  }

  setTimeout(() => {
    changeNeeds(glob, item.changes);
    const evolutionBefore = getEvolutionStatus(glob);
    const learnedXp = addExperience(glob, item.activity, item.xp);
    const evolutionAfter = getEvolutionStatus(glob);
    const evolutionUnlockedNow = evolutionAfter.unlocked
      && !evolutionBefore.unlocked
      && evolutionAfter.nextIndex === evolutionBefore.nextIndex;
    state.currencies.pycoins += item.reward;
    if (item.activity === 'ball') state.stats.ballsFetched += 1;
    state.stats.totalCareActions += 1;
    saveState(state);
    playObject.remove();
    actionLocked = false;
    showToast(`${glob.name} ${item.reaction}: +${learnedXp} XP · +${item.reward} PyCoins`, '★');
    render();
    if (evolutionUnlockedNow) {
      setTimeout(() => showBombot(`${glob.name} ha desbloqueado una evolución. Ve a su ficha para decidir si quieres aplicarla o conservar su forma actual.`), 350);
    }
  }, 2600);
}

function navigate(nextView) {
  if (nextView === 'contests') {
    showBombot('Estoy preparando los concursos. Entrena con la pelota y pronto valoraré vuestro progreso.');
    return;
  }
  view = nextView;
  modal = null;
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

app.addEventListener('input', (event) => {
  if (event.target.id === 'glob-name') adoptionName = event.target.value;
});

app.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && event.target.id === 'glob-name') {
    document.querySelector('[data-action="first-adopt"]')?.click();
  }
  if (event.key === 'Enter' && event.target.id === 'modal-glob-name') {
    document.querySelector('[data-action="confirm-adoption"]')?.click();
  }
  if (event.key === 'Escape' && modal) {
    modal = null;
    render();
  }
});

app.addEventListener('click', (event) => {
  const speciesButton = event.target.closest('[data-species]');
  if (speciesButton) {
    adoptionName = document.querySelector('#glob-name')?.value ?? adoptionName;
    adoptionSelection = speciesButton.dataset.species;
    renderFirstAdoption();
    return;
  }

  const viewButton = event.target.closest('[data-view]');
  if (viewButton) {
    navigate(viewButton.dataset.view);
    return;
  }

  const categoryButton = event.target.closest('[data-item-category]');
  if (categoryButton) {
    selectedItemCategory = categoryButton.dataset.itemCategory;
    render();
    return;
  }

  const itemButton = event.target.closest('[data-item-id]');
  if (itemButton) {
    const item = ITEM_CATALOG.find((candidate) => candidate.id === itemButton.dataset.itemId);
    if (item?.category === 'play') playWithItem(item);
    else useCareItem(item);
    return;
  }

  const careButton = event.target.closest('[data-care]');
  if (careButton) {
    if (careButton.dataset.care === 'pet') rewardPetting();
    return;
  }

  const switchButton = event.target.closest('[data-switch-glob]');
  if (switchButton) {
    setActiveGlob(state, switchButton.dataset.switchGlob);
    view = 'home';
    showToast(`Ahora estás cuidando de ${getActiveGlob(state).name}.`, '♡');
    render();
    return;
  }

  const openAdoption = event.target.closest('[data-open-adoption]');
  if (openAdoption) {
    const species = getSpecies(openAdoption.dataset.openAdoption);
    if (state.currencies.pycoins < species.adoptionCost) {
      showBombot(`Necesitas ${species.adoptionCost - state.currencies.pycoins} PyCoins más. Juega y cuida a tu Glob para conseguirlos.`);
      return;
    }
    modal = { type: 'adopt', speciesId: species.id };
    render();
    setTimeout(() => document.querySelector('#modal-glob-name')?.focus(), 0);
    return;
  }

  const actionButton = event.target.closest('[data-action]');
  if (!actionButton) return;
  const action = actionButton.dataset.action;

  if (action === 'first-adopt') {
    const input = document.querySelector('#glob-name');
    adoptionName = input?.value.trim() ?? '';
    if (!adoptionName) {
      input?.classList.add('has-error');
      input?.focus();
      showToast('Escribe un nombre para tu Glob.', '!');
      return;
    }
    const result = adoptGlob(state, adoptionSelection, adoptionName);
    if (result.ok) {
      view = 'home';
      showBombot(`¡Adopción completada! Te regalo 80 PyCoins para empezar a cuidar de ${result.glob.name}.`);
      render();
    }
  }

  if (action === 'go-home') navigate('home');
  if (action === 'face-touch') reactToFace();
  if (action === 'pet-quick' && event.detail === 0) rewardPetting();
  if (action === 'evolve-glob') {
    const glob = getActiveGlob(state);
    if (evolveGlob(glob)) {
      saveState(state);
      render();
      showBombot(`${glob.name} ha evolucionado porque tú lo has decidido. Su forma anterior seguirá formando parte de su historia.`);
    }
  }
  if (action === 'defer-evolution') {
    const glob = getActiveGlob(state);
    if (deferEvolution(glob)) {
      saveState(state);
      render();
      showToast(`${glob.name} conservará su forma actual. Podrás evolucionarlo más adelante.`, '♡');
    }
  }
  if (action === 'confirm-reset') {
    modal = { type: 'reset' };
    render();
  }
  if (action === 'close-modal') {
    if (event.target.closest('[data-modal-body]') && !event.target.closest('.modal-close')) return;
    modal = null;
    render();
  }
  if (action === 'confirm-adoption') {
    const nameInput = document.querySelector('#modal-glob-name');
    const name = nameInput?.value.trim() ?? '';
    if (!name) {
      nameInput?.classList.add('has-error');
      nameInput?.focus();
      return;
    }
    const result = adoptGlob(state, actionButton.dataset.speciesId, name);
    if (result.ok) {
      modal = null;
      view = 'home';
      showBombot(`${result.glob.name} ya forma parte de tu familia. Cuidadlo bien.`);
      render();
    } else if (result.reason === 'pycoins') {
      showToast('No tienes suficientes PyCoins.', '!');
    }
  }
  if (action === 'reset-save') {
    resetSave();
    state = loadState();
    view = 'adoption';
    modal = null;
    adoptionName = '';
    adoptionSelection = 'green';
    render();
  }
});

const offlineHours = applyTimeDecay(state);
if (offlineHours > 0.25 && state.hasAdopted) {
  saveState(state);
  setTimeout(() => showBombot('Mientras no estabas, tus Globs han seguido descansando. Pasa a ver cómo se encuentran.'), 500);
}

setInterval(() => {
  if (!state.hasAdopted || actionLocked) return;
  const elapsed = applyTimeDecay(state);
  if (elapsed > 0) saveState(state);
}, 30_000);

render();
