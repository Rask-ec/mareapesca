const SESSION_KEY = 'mareapesca_session_v2';

function getStorage(injected) {
  if (injected) return injected;
  try { return globalThis.localStorage || null; } catch { return null; }
}

export function createFetchCoordinator() {
  let seq = 0;
  let active = null;
  return {
    start(timeoutMs = 5000) {
      seq += 1;
      const mySeq = seq;
      if (active) {
        try { active.abort(); } catch { /* noop */ }
      }
      const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
      active = ctrl;
      const timer = ctrl && timeoutMs > 0
        ? setTimeout(() => { try { ctrl.abort(); } catch { /* noop */ } }, timeoutMs)
        : null;
      return {
        signal: ctrl ? ctrl.signal : undefined,
        isCurrent: () => mySeq === seq,
        cleanup: () => {
          if (timer) clearTimeout(timer);
          if (active === ctrl) active = null;
        }
      };
    },
    cancelAll() {
      seq += 1;
      if (active) {
        try { active.abort(); } catch { /* noop */ }
        active = null;
      }
    }
  };
}

export function loadSessionState(storageArg) {
  const storage = getStorage(storageArg);
  if (!storage) return {};
  try {
    const raw = JSON.parse(storage.getItem(SESSION_KEY) || '{}');
    return raw && typeof raw === 'object' ? raw : {};
  } catch {
    return {};
  }
}

export function saveSessionState(patch = {}, storageArg) {
  const storage = getStorage(storageArg);
  const next = { ...loadSessionState(storage), ...patch, updatedAt: Date.now() };
  try { if (storage) storage.setItem(SESSION_KEY, JSON.stringify(next)); } catch { /* noop */ }
  return next;
}

export async function prefetchSectors(sectors = [], fetchOne, onProgress) {
  const list = sectors.slice(0, 8);
  let ok = 0;
  let failed = 0;
  const errors = [];

  for (let i = 0; i < list.length; i += 1) {
    const sector = list[i];
    try {
      await fetchOne(sector);
      ok += 1;
    } catch (err) {
      failed += 1;
      errors.push({ id: sector?.id || String(i), message: err?.message || 'Error de red' });
    }
    if (typeof onProgress === 'function') {
      onProgress({ done: i + 1, total: list.length, ok, failed, currentName: sector?.name || '' });
    }
  }
  return { total: list.length, ok, failed, errors };
}

export function formatFreshness(fetchedAtMs, source = 'api', nowMs = Date.now()) {
  if (source === 'manual') return 'Clima manual activo';
  const ts = Number(fetchedAtMs);
  if (!Number.isFinite(ts) || ts <= 0) return source === 'cache' ? 'Sin señal · respaldo local' : 'Sin datos guardados';

  const diffMin = Math.max(0, Math.round((nowMs - ts) / 60000));
  const d = new Date(ts);
  const hhmm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

  if (source === 'api') {
    if (diffMin < 2) return 'Actualizado recién';
    if (diffMin < 60) return `Actualizado hace ${diffMin} min`;
    return `Actualizado ${hhmm}`;
  }
  if (diffMin < 1440) return `Sin señal · guardado ${hhmm}`;
  const hours = Math.round(diffMin / 60);
  return `Sin señal · guardado hace ${hours} h`;
}

export function createTwoStepConfirm(windowMs = 3000) {
  const armed = new Map();
  return {
    tap(id, nowMs = Date.now()) {
      const exp = armed.get(id);
      if (exp && nowMs <= exp) {
        armed.delete(id);
        return true;
      }
      armed.set(id, nowMs + windowMs);
      return false;
    },
    isArmed(id, nowMs = Date.now()) {
      const exp = armed.get(id);
      return Boolean(exp && nowMs <= exp);
    },
    clear(id) { armed.delete(id); }
  };
}
