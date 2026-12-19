const WEATHER_CACHE_KEY = 'mareapesca_weather_cache_v2';
const FAVORITES_KEY = 'mareapesca_favorites_v2';
const MAX_CACHED_SECTORS = 12;
const MS_PER_HOUR = 3600000;

function getStorage(injected) {
  if (injected) return injected;
  try { return globalThis.localStorage || null; } catch { return null; }
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export function normalizeManualConditions(raw = {}) {
  const windKmh = clamp(Number.isFinite(Number(raw.windKmh)) ? Number(raw.windKmh) : 10, 0, 120);
  const pressureHpa = clamp(Number.isFinite(Number(raw.pressureHpa)) ? Number(raw.pressureHpa) : 1016, 950, 1050);
  const cloudCoverPct = clamp(Number.isFinite(Number(raw.cloudCoverPct)) ? Number(raw.cloudCoverPct) : 35, 0, 100);
  const tempC = clamp(Number.isFinite(Number(raw.tempC)) ? Number(raw.tempC) : 18, -5, 45);
  const rain24h = clamp(Number.isFinite(Number(raw.rain24h)) ? Number(raw.rain24h) : 0, 0, 400);
  const rawRain72 = Number.isFinite(Number(raw.rain72h)) ? Number(raw.rain72h) : rain24h;
  const rain72h = clamp(Math.max(rawRain72, rain24h), 0, 800);
  const validTurb = ['clara', 'levemente-turbia', 'turbia'];
  const turbidity = validTurb.includes(raw.turbidity) ? raw.turbidity : 'clara';
  return { windKmh, pressureHpa, cloudCoverPct, tempC, rain24h, rain72h, turbidity, turbidityOverride: Boolean(raw.turbidityOverride) };
}

export function buildOpenMeteoUrl(lat, lng) {
  const params = new URLSearchParams({
    latitude: Number(lat).toFixed(4),
    longitude: Number(lng).toFixed(4),
    hourly: 'wind_speed_10m,pressure_msl,cloud_cover,temperature_2m,precipitation',
    past_days: '3',
    forecast_days: '14',
    timezone: 'UTC'
  });
  return `https://api.open-meteo.com/v1/forecast?${params.toString()}`;
}

export function parseHourlySeries(hourly) {
  if (!hourly || !Array.isArray(hourly.time)) return [];
  const rows = [];
  for (let i = 0; i < hourly.time.length; i += 1) {
    const rawTime = String(hourly.time[i] || '');
    const iso = /(?:Z|[+-]\d{2}:?\d{2})$/.test(rawTime) ? rawTime : `${rawTime}Z`;
    const timeMs = Date.parse(iso);
    if (!Number.isFinite(timeMs)) continue;
    rows.push({
      timeMs,
      windKmh: Number(hourly.wind_speed_10m?.[i] ?? 10),
      pressureHpa: Number(hourly.pressure_msl?.[i] ?? 1016),
      cloudCoverPct: Number(hourly.cloud_cover?.[i] ?? 35),
      tempC: Number(hourly.temperature_2m?.[i] ?? 18),
      precipitation: Math.max(0, Number(hourly.precipitation?.[i] ?? 0))
    });
  }
  rows.sort((a, b) => a.timeMs - b.timeMs);
  return rows;
}

export function accumulateRainChronological(rows, targetUtcMs) {
  const sorted = [...(Array.isArray(rows) ? rows : [])]
    .filter((r) => Number.isFinite(r?.timeMs))
    .sort((a, b) => a.timeMs - b.timeMs);

  let rain24h = 0;
  let rain72h = 0;
  for (const row of sorted) {
    const precip = Math.max(0, Number(row.precipitation) || 0);
    if (row.timeMs > targetUtcMs - 72 * MS_PER_HOUR && row.timeMs <= targetUtcMs) {
      rain72h += precip;
      if (row.timeMs > targetUtcMs - 24 * MS_PER_HOUR) {
        rain24h += precip;
      }
    }
  }
  const r24 = Math.round(rain24h * 10) / 10;
  const r72 = Math.max(r24, Math.round(rain72h * 10) / 10);
  return { rain24h: r24, rain72h: r72, sorted };
}

export function loadWeatherCache(storageArg) {
  const storage = getStorage(storageArg);
  if (!storage) return {};
  try {
    const parsed = JSON.parse(storage.getItem(WEATHER_CACHE_KEY) || '{}');
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveWeatherCache(sectorId, hourlyRows, storageArg, updatedAt = Date.now()) {
  const storage = getStorage(storageArg);
  if (!storage || !sectorId) return {};
  const cache = loadWeatherCache(storage);
  cache[sectorId] = { updatedAt, hourlyRows };

  const entries = Object.entries(cache)
    .sort((a, b) => (b[1]?.updatedAt || 0) - (a[1]?.updatedAt || 0))
    .slice(0, MAX_CACHED_SECTORS);
  const pruned = Object.fromEntries(entries);
  try {
    storage.setItem(WEATHER_CACHE_KEY, JSON.stringify(pruned));
  } catch {
    // Almacenamiento lleno o bloqueado.
  }
  return pruned;
}

export async function fetchWeatherWithFallback(location, options = {}) {
  const fetchFn = options.fetchFn || globalThis.fetch;
  const storage = getStorage(options.storage);
  const timeoutMs = Number.isFinite(options.timeoutMs) ? options.timeoutMs : 8000;
  const cache = loadWeatherCache(storage);
  const cached = cache[location.id];

  if (typeof fetchFn === 'function') {
    const controller = new AbortController();
    if (options.signal) { if (options.signal.aborted) controller.abort(); else options.signal.addEventListener('abort', () => controller.abort(), { once: true }); }
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetchFn(buildOpenMeteoUrl(location.lat, location.lng), { signal: controller.signal });
      if (!res || !res.ok) throw new Error(`HTTP ${res?.status || 'error'}`);
      const json = await res.json();
      const rows = parseHourlySeries(json.hourly);
      if (rows.length > 0) {
        const now = Date.now();
        saveWeatherCache(location.id, rows, storage, now);
        return { source: 'api', hourlyRows: rows, updatedAt: now };
      }
    } catch {
      // Cae a caché o respaldo manual.
    } finally {
      clearTimeout(timer);
    }
  }

  if (cached && Array.isArray(cached.hourlyRows) && cached.hourlyRows.length > 0) {
    return { source: 'cache', hourlyRows: cached.hourlyRows, updatedAt: cached.updatedAt };
  }
  return { source: 'manual', hourlyRows: [], updatedAt: null };
}

function validCoords(lat, lng) {
  return Number.isFinite(lat) && Number.isFinite(lng)
    && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
}

function safeDecode(text) {
  try { return decodeURIComponent(text); } catch { return text; }
}

export function parseLocationInput(rawInput) {
  const raw = String(rawInput || '').replace(/[\u0000-\u001F\u007F]/g, '').trim();
  if (!raw) {
    return { ok: false, kind: 'empty', message: 'Ingresa coordenadas o una URL larga de Google Maps.' };
  }
  if (/maps\.app\.goo\.gl|goo\.gl\/maps/i.test(raw)) {
    return {
      ok: false,
      kind: 'short-url',
      message: 'Enlace corto detectado: ábrelo en el navegador y pega la URL larga resultante o las coordenadas.'
    };
  }

  const decoded = safeDecode(raw);
  const pinMatch = decoded.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/i);
  if (pinMatch) {
    const lat = Number(pinMatch[1]);
    const lng = Number(pinMatch[2]);
    if (validCoords(lat, lng)) return { ok: true, lat, lng, source: 'pin' };
  }

  const qpMatch = raw.match(/[?&](?:query|q|ll|destination)=([^&#]+)/i);
  if (qpMatch) {
    const val = safeDecode(qpMatch[1]).replace(/\+/g, ' ');
    const coord = val.match(/(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/);
    if (coord) {
      const lat = Number(coord[1]);
      const lng = Number(coord[2]);
      if (validCoords(lat, lng)) return { ok: true, lat, lng, source: 'query-param' };
    }
  }

  const atMatch = decoded.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
  if (atMatch) {
    const lat = Number(atMatch[1]);
    const lng = Number(atMatch[2]);
    if (validCoords(lat, lng)) return { ok: true, lat, lng, source: 'at-coords' };
  }

  const pathMatch = decoded.match(/\/(?:search|place)\/(?:[^?#]*\/)?(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/i);
  if (pathMatch) {
    const lat = Number(pathMatch[1]);
    const lng = Number(pathMatch[2]);
    if (validCoords(lat, lng)) return { ok: true, lat, lng, source: 'path' };
  }

  const directMatch = decoded.match(/^\s*(-?\d+(?:\.\d+)?)\s*[,;\s]\s*(-?\d+(?:\.\d+)?)\s*$/);
  if (directMatch) {
    const lat = Number(directMatch[1]);
    const lng = Number(directMatch[2]);
    if (validCoords(lat, lng)) return { ok: true, lat, lng, source: 'direct' };
  }

  return { ok: false, kind: 'invalid', message: 'No se encontraron coordenadas válidas en el texto ingresado.' };
}

export function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function findNearestLocation(lat, lng, locations) {
  if (!Array.isArray(locations) || locations.length === 0) return null;
  let best = locations[0];
  let bestDist = haversineKm(lat, lng, best.lat, best.lng);
  for (let i = 1; i < locations.length; i += 1) {
    const d = haversineKm(lat, lng, locations[i].lat, locations[i].lng);
    if (d < bestDist) {
      best = locations[i];
      bestDist = d;
    }
  }
  return { location: best, distanceKm: Math.round(bestDist * 10) / 10 };
}

export function loadFavorites(storageArg) {
  const storage = getStorage(storageArg);
  if (!storage) return [];
  try {
    const arr = JSON.parse(storage.getItem(FAVORITES_KEY) || '[]');
    return Array.isArray(arr) ? arr.filter((item) => item && typeof item.id === 'string' && validCoords(item.lat, item.lng)) : [];
  } catch {
    return [];
  }
}

export function saveFavorite(fav, storageArg) {
  const storage = getStorage(storageArg);
  const current = loadFavorites(storage);
  const cleanName = String(fav.name || 'Punto guardado').replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 60) || 'Punto guardado';
  const entry = {
    id: String(fav.id),
    name: cleanName,
    region: String(fav.region || 'Personalizado').slice(0, 30),
    regime: fav.regime === 'estuary' ? 'estuary' : 'inland',
    lat: Number(fav.lat),
    lng: Number(fav.lng),
    tidalPhaseOffsetMin: Number(fav.tidalPhaseOffsetMin || 0),
    speciesIds: Array.isArray(fav.speciesIds) ? fav.speciesIds : []
  };
  const next = [...current.filter((item) => item.id !== entry.id), entry];
  try { if (storage) storage.setItem(FAVORITES_KEY, JSON.stringify(next)); } catch { /* noop */ }
  return next;
}

export function removeFavorite(id, storageArg) {
  const storage = getStorage(storageArg);
  const next = loadFavorites(storage).filter((item) => item.id !== id);
  try { if (storage) storage.setItem(FAVORITES_KEY, JSON.stringify(next)); } catch { /* noop */ }
  return next;
}