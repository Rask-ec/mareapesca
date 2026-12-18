import test from 'node:test';
import assert from 'node:assert/strict';
import { buildOpenMeteoUrl, accumulateRainChronological, saveWeatherCache, loadWeatherCache, normalizeManualConditions, fetchWeatherWithFallback } from '../js/services.js';

function createMemoryStorage() {
  const map = new Map();
  return { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => map.set(k, String(v)), removeItem: (k) => map.delete(k) };
}

test('buildOpenMeteoUrl usa pressure_msl, past_days=3 y forecast_days=14', () => {
  const url = buildOpenMeteoUrl(-37.0439, -72.9278);
  assert.match(url, /pressure_msl/);
  assert.doesNotMatch(url, /surface_pressure/);
  assert.match(url, /past_days=3/);
  assert.match(url, /forecast_days=14/);
});

test('accumulateRainChronological ordena y acumula 24h/72h correctamente', () => {
  const target = Date.UTC(2026, 11, 18, 12, 0, 0);
  const rows = [
    { timeMs: target - 2 * 3600000, precipitation: 4.0 },
    { timeMs: target - 40 * 3600000, precipitation: 7.5 },
    { timeMs: target - 80 * 3600000, precipitation: 20.0 },
    { timeMs: target - 10 * 3600000, precipitation: 2.5 }
  ];
  const res = accumulateRainChronological(rows, target);
  assert.equal(res.rain24h, 6.5);
  assert.equal(res.rain72h, 14.0);
  assert.ok(res.sorted[0].timeMs < res.sorted[3].timeMs);
});

test('saveWeatherCache poda a los 12 sectores mas recientes', () => {
  const store = createMemoryStorage();
  for (let i = 1; i <= 15; i += 1) saveWeatherCache(`sector-${i}`, [{ timeMs: i }], store, i * 1000);
  const keys = Object.keys(loadWeatherCache(store));
  assert.equal(keys.length, 12);
  assert.ok(!keys.includes('sector-1'));
  assert.ok(keys.includes('sector-15'));
});

test('normalizeManualConditions asegura rain72h >= rain24h', () => {
  const cond = normalizeManualConditions({ rain24h: 18, rain72h: 5, windKmh: 200, turbidity: 'invalida' });
  assert.equal(cond.rain24h, 18);
  assert.equal(cond.rain72h, 18);
  assert.equal(cond.windKmh, 120);
  assert.equal(cond.turbidity, 'clara');
});

test('fetchWeatherWithFallback aborta por timeout y usa cache o manual', async () => {
  const store = createMemoryStorage();
  saveWeatherCache('biobio-gomero', [{ timeMs: Date.now(), windKmh: 9, pressureHpa: 1015, cloudCoverPct: 20, tempC: 17, precipitation: 0 }], store, Date.now());
  const slowFetch = (_url, opts) => new Promise((_resolve, reject) => { opts.signal.addEventListener('abort', () => reject(new Error('AbortError'))); });
  const res = await fetchWeatherWithFallback({ id: 'biobio-gomero', lat: -37.0439, lng: -72.9278 }, { fetchFn: slowFetch, storage: store, timeoutMs: 25 });
  assert.equal(res.source, 'cache');
  assert.equal(res.hourlyRows.length, 1);
});
