import { createClient } from '@supabase/supabase-js';

// Proyecto compartido con Glob Defenders y Super Glob Maker. Esta clave es publishable:
// los permisos reales los aplican Supabase Auth y las políticas RLS de player_progress.
const SUPABASE_URL = 'https://ptrbixfozzumtzraxtsm.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_457I4GFOpe68eulNbWTR2Q_rGE3f-uF';
const ACCOUNT_EMAIL_DOMAIN = '@accounts.glob-defenders.invalid';
const CLOUD_NAMESPACE = 'take_a_glob_care';

const client = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
  },
});

export const MAX_MULTIPLAYER_PLAYERS = 4;

export function createMultiplayerRoom(roomCode, player, handlers = {}) {
  const code = String(roomCode ?? '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
  if (!code) throw new Error('El código de sala no es válido.');
  const channel = client.channel(`tagc-room:${code}`, {
    config: { presence: { key: player.userId } },
  });
  channel
    .on('presence', { event: 'sync' }, () => {
      const players = Object.values(channel.presenceState()).flat().slice(0, MAX_MULTIPLAYER_PLAYERS);
      handlers.onPresence?.(players);
    })
    .on('presence', { event: 'join' }, ({ newPresences }) => handlers.onJoin?.(newPresences))
    .on('presence', { event: 'leave' }, ({ leftPresences }) => handlers.onLeave?.(leftPresences))
    .on('broadcast', { event: 'chat' }, ({ payload }) => handlers.onChat?.(payload))
    .on('broadcast', { event: 'gift' }, ({ payload }) => handlers.onGift?.(payload))
    .on('broadcast', { event: 'walk' }, ({ payload }) => handlers.onWalk?.(payload))
    .on('broadcast', { event: 'competition' }, ({ payload }) => handlers.onCompetition?.(payload))
    .on('broadcast', { event: 'seed' }, ({ payload }) => handlers.onSeed?.(payload));

  return {
    code,
    channel,
    async connect() {
      await channel.subscribe(async (status) => {
        if (status !== 'SUBSCRIBED') return;
        await channel.track({
          userId: player.userId,
          username: player.username,
          globId: player.globId,
          globName: player.globName,
          joinedAt: Date.now(),
        });
      });
    },
    send(event, payload) {
      return channel.send({ type: 'broadcast', event, payload });
    },
    disconnect() {
      return channel.unsubscribe();
    },
  };
}

let saveTimer = null;
let pendingSave = null;
let saveQueue = Promise.resolve();

const emitStatus = (status, message = '') => {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('tagc:cloud-status', { detail: { status, message } }));
};

export function normalizeAccountUsername(username) {
  const normalized = String(username ?? '').trim().toLowerCase();
  if (!/^[a-z0-9_.-]{3,24}$/.test(normalized)) {
    throw new Error('El usuario debe tener entre 3 y 24 caracteres y usar solo letras, números, puntos, guiones o guiones bajos.');
  }
  return normalized;
}

export function getAccountEmail(username) {
  return `${normalizeAccountUsername(username)}${ACCOUNT_EMAIL_DOMAIN}`;
}

export function getAccountUsername(user) {
  return user?.user_metadata?.player_name || String(user?.email ?? '').split('@')[0] || 'Cuenta Glob';
}

const AUTH_STORAGE_KEY = 'sb-ptrbixfozzumtzraxtsm-auth-token';

function readCachedSession() {
  try {
    const parsed = JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY) ?? 'null');
    const session = parsed?.currentSession ?? parsed;
    return session?.user && session?.access_token ? session : null;
  } catch {
    return null;
  }
}

export async function getExistingSession() {
  const cached = readCachedSession();
  let data;
  try {
    const result = await client.auth.getSession();
    if (result.error) throw result.error;
    data = result.data;
  } catch (error) {
    if (cached) return { ...cached, cloudUnverified: true };
    throw error;
  }
  if (!data.session) return null;
  // Confirma la identidad con el servidor en vez de confiar solo en el almacenamiento local.
  const { data: verified, error: userError } = await client.auth.getUser();
  if (userError) {
    const invalidSession = [401, 403].includes(Number(userError.status))
      || /invalid.*(token|jwt)|session.*(missing|expired)|refresh_token_not_found/i.test(userError.message ?? '');
    if (invalidSession) {
      await client.auth.signOut({ scope: 'local' });
      return null;
    }
    // Sin red se conserva la sesión cacheada y se abre la copia local con la nube pausada.
    return { ...data.session, cloudUnverified: true };
  }
  if (!verified.user) return null;
  return { ...data.session, user: verified.user };
}

export async function signInAccount(username, password) {
  const normalized = normalizeAccountUsername(username);
  const { data, error } = await client.auth.signInWithPassword({
    email: getAccountEmail(normalized),
    password,
  });
  if (error) throw error;
  if (!data.session || !data.user) throw new Error('El inicio de sesión no se completó.');
  return data.session;
}

export async function createAccount(username, password) {
  const normalized = normalizeAccountUsername(username);
  if (String(password ?? '').length < 6) throw new Error('La contraseña debe tener al menos 6 caracteres.');
  const { data, error } = await client.auth.signUp({
    email: getAccountEmail(normalized),
    password,
    options: { data: { player_name: String(username).trim() } },
  });
  if (error) throw error;
  if (!data.session || !data.user) {
    throw new Error('La cuenta se creó, pero Supabase exige confirmar un correo. Desactiva “Confirm email” para estas cuentas de usuario.');
  }
  return data.session;
}

export async function signOutAccount() {
  let saveError = null;
  let signOutError = null;
  try {
    await flushCloudSave();
  } catch (error) {
    saveError = error;
  }
  try {
    const { error } = await client.auth.signOut({ scope: 'local' });
    if (error) signOutError = error;
  } catch (error) {
    signOutError = error;
  } finally {
    // Supabase puede borrar primero la sesión y fallar después al revocar por falta de red.
    // Garantizamos que la interfaz local también cierre la cuenta.
    try { localStorage.removeItem(AUTH_STORAGE_KEY); } catch { /* almacenamiento no disponible */ }
  }
  return { saveError, signOutError };
}

export function getNamespacedState(progress) {
  const entry = progress?.[CLOUD_NAMESPACE];
  if (!entry || typeof entry !== 'object') return null;
  return entry.state && typeof entry.state === 'object' ? entry.state : null;
}

export async function loadCloudState(userId) {
  const { data, error } = await client
    .from('player_progress')
    .select('progress')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return getNamespacedState(data?.progress);
}

export function getGlobDefendersBadgeRewards(progress) {
  const badges = progress?.badges;
  if (!badges || typeof badges !== 'object' || Array.isArray(badges)) return [];
  return Object.entries(badges).filter(([, value]) => value === true).map(([id]) => id);
}

export async function loadGlobDefendersProgress(userId) {
  const { data, error } = await client
    .from('player_progress')
    .select('progress')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return data?.progress ?? null;
}

export function mergeCloudProgress(currentProgress, state, savedAt = new Date().toISOString()) {
  const current = currentProgress && typeof currentProgress === 'object' && !Array.isArray(currentProgress)
    ? currentProgress
    : {};
  return {
    ...current,
    [CLOUD_NAMESPACE]: {
      schema: 1,
      savedAt,
      state: JSON.parse(JSON.stringify(state)),
    },
  };
}

async function saveCloudStateNowInternal(userId, state) {
  if (!userId) throw new Error('Authentication required');
  // La función SQL usa auth.uid() y jsonb_set en una sola operación atómica.
  const { error } = await client.rpc('tagc_save_progress', { p_state: JSON.parse(JSON.stringify(state)) });
  if (error) throw error;
}

export async function saveCloudStateNow(userId, state) {
  emitStatus('saving');
  try {
    await saveCloudStateNowInternal(userId, state);
    emitStatus('saved');
  } catch (error) {
    emitStatus('error', 'No se pudo guardar en la nube. La copia local sigue intacta.');
    throw error;
  }
}

export function scheduleCloudSave(userId, state) {
  if (!userId || !state) return;
  pendingSave = { userId, state: JSON.parse(JSON.stringify(state)) };
  clearTimeout(saveTimer);
  emitStatus('saving');
  saveTimer = setTimeout(() => {
    saveTimer = null;
    const pending = pendingSave;
    pendingSave = null;
    if (!pending) return;
    saveQueue = saveQueue
      .catch(() => {})
      .then(() => saveCloudStateNowInternal(pending.userId, pending.state))
      .then(() => emitStatus('saved'))
      .catch((error) => {
        console.error('No se pudo guardar TaGC en Supabase:', error);
        emitStatus('error', 'No se pudo guardar en la nube. La copia local sigue intacta.');
      });
  }, 900);
}

export async function flushCloudSave() {
  if (saveTimer !== null) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  if (pendingSave) {
    const pending = pendingSave;
    pendingSave = null;
    saveQueue = saveQueue.catch(() => {}).then(() => saveCloudStateNowInternal(pending.userId, pending.state));
  }
  await saveQueue;
}
