const LOGBOOK_KEY = 'mareapesca_logbook_v2';
const MAX_ENTRIES = 200;

function getStorage(injected) {
  if (injected) return injected;
  try { return globalThis.localStorage || null; } catch { return null; }
}

function cleanText(val, maxLen = 120) {
  return String(val ?? '').replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

function normalizeEntry(raw = {}) {
  const place = cleanText(raw.place, 70);
  if (!place) throw new Error('Ingresa el lugar o sector de la salida.');

  const countNum = Math.max(0, Math.min(999, Math.floor(Number(raw.count) || 0)));
  const rawScore = raw.score === '' || raw.score === null || raw.score === undefined ? NaN : Number(raw.score);
  const scoreNum = Number.isFinite(rawScore) ? Math.max(0, Math.min(100, Math.round(rawScore))) : null;

  return {
    id: cleanText(raw.id, 60) || `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    date: cleanText(raw.date, 20) || new Date().toISOString().slice(0, 10),
    time: cleanText(raw.time, 10) || '07:00',
    place,
    species: cleanText(raw.species, 50) || 'Sin captura',
    count: countNum,
    lure: cleanText(raw.lure, 60),
    turbidity: cleanText(raw.turbidity, 24),
    score: scoreNum,
    notes: cleanText(raw.notes, 280)
  };
}

export function loadLogEntries(storageArg) {
  const storage = getStorage(storageArg);
  if (!storage) return [];
  try {
    const parsed = JSON.parse(storage.getItem(LOGBOOK_KEY) || '[]');
    return Array.isArray(parsed) ? parsed.filter((e) => e && typeof e.id === 'string') : [];
  } catch {
    return [];
  }
}

export function addLogEntry(raw = {}, storageArg) {
  const storage = getStorage(storageArg);
  const entry = normalizeEntry(raw);
  const next = [entry, ...loadLogEntries(storage)].slice(0, MAX_ENTRIES);
  try { if (storage) storage.setItem(LOGBOOK_KEY, JSON.stringify(next)); } catch { /* noop */ }
  return { entry, entries: next };
}

export function removeLogEntry(id, storageArg) {
  const storage = getStorage(storageArg);
  const next = loadLogEntries(storage).filter((e) => e.id !== id);
  try { if (storage) storage.setItem(LOGBOOK_KEY, JSON.stringify(next)); } catch { /* noop */ }
  return next;
}

function escapeCsvCell(value) {
  let str = String(value ?? '');
  if (/^[=+@]|^-(?!\d+(\.\d+)?$)/.test(str)) str = `'${str}`;
  if (/[",\r\n]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
  return str;
}

export function exportLogCsv(entries = []) {
  const header = ['Fecha', 'Hora', 'Lugar', 'Especie', 'Capturas', 'Señuelo', 'Turbidez', 'Puntaje', 'Notas'];
  const lines = [header.join(',')];
  for (const e of entries) {
    lines.push([
      e.date, e.time, e.place, e.species, e.count, e.lure, e.turbidity, e.score ?? '', e.notes
    ].map(escapeCsvCell).join(','));
  }
  return lines.join('\n');
}

export function exportLogJson(entries = []) {
  return JSON.stringify({
    app: 'MareaPesca',
    version: '2.1.0',
    exportedAt: new Date().toISOString(),
    entries
  }, null, 2);
}

export function importLogJson(jsonText, storageArg) {
  const storage = getStorage(storageArg);
  let parsed;
  try {
    parsed = JSON.parse(String(jsonText || ''));
  } catch {
    throw new Error('Archivo JSON inválido.');
  }
  const incoming = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.entries) ? parsed.entries : null;
  if (!incoming) throw new Error('El respaldo no contiene una lista de registros.');

  const current = loadLogEntries(storage);
  const seen = new Set(current.map((e) => e.id));
  const merged = [...current];
  let added = 0;

  for (const item of incoming) {
    if (!item || typeof item !== 'object') continue;
    let clean;
    try { clean = normalizeEntry(item); } catch { continue; }
    if (seen.has(clean.id)) continue;
    seen.add(clean.id);
    merged.push(clean);
    added += 1;
  }

  merged.sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`));
  const trimmed = merged.slice(0, MAX_ENTRIES);
  try { if (storage) storage.setItem(LOGBOOK_KEY, JSON.stringify(trimmed)); } catch { /* noop */ }
  return { added, total: trimmed.length, entries: trimmed };
}
