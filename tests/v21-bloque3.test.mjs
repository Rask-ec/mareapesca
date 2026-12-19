import test from 'node:test';
import assert from 'node:assert/strict';
import { computeSunTimes, computePressureTrend, rankSpeciesForSlot } from '../js/species-ranker.js';
import { createFetchCoordinator, saveSessionState, loadSessionState, prefetchSectors, formatFreshness, createTwoStepConfirm } from '../js/resilience.js';

function createMemoryStorage() {
  const map = new Map();
  return { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => map.set(k, String(v)), removeItem: (k) => map.delete(k) };
}

test('computeSunTimes calcula alba y ocaso estacionales en Biobio offline', () => {
  const summer = computeSunTimes(-37.0439, -72.9278, new Date('2026-12-18T15:00:00Z'), -3);
  const winter = computeSunTimes(-37.0439, -72.9278, new Date('2026-06-21T16:00:00Z'), -4);
  assert.ok(summer.sunriseHour > 6.0 && summer.sunriseHour < 7.0);
  assert.ok(summer.sunsetHour > 20.7 && summer.sunsetHour < 21.6);
  assert.ok(winter.sunriseHour > 7.6 && winter.sunriseHour < 8.5);
  assert.ok(winter.sunsetHour > 17.3 && winter.sunsetHour < 18.2);
});

test('computePressureTrend detecta caida, estabilidad y subida barometrica 3 h', () => {
  assert.equal(computePressureTrend([1016, 1015, 1014.5, 1014], 3).status, 'bajando');
  assert.equal(computePressureTrend([1014, 1014.2, 1014.1, 1014.3], 3).status, 'estable');
  assert.equal(computePressureTrend([1012, 1013, 1014, 1015.2], 3).status, 'subiendo-fuerte');
});

test('rankSpeciesForSlot reordena segun turbidez, clima y crecida', () => {
  const sample = [
    { id: 'trucha-arcoiris', name: 'Trucha arcoíris' },
    { id: 'carpa', name: 'Carpa común' },
    { id: 'bagre', name: 'Bagre' }
  ];
  const clearAtDusk = rankSpeciesForSlot(sample, {
    tempC: 16, turbidity: 'clara', localHour: 20.5, sunsetHour: 21.1, cloudCoverPct: 30
  });
  assert.equal(clearAtDusk.items[0].id, 'trucha-arcoiris');
  assert.equal(clearAtDusk.items[0].affinityLabel, 'Muy probable');

  const muddyWarm = rankSpeciesForSlot(sample, {
    tempC: 23, turbidity: 'turbia', localHour: 19.5, sunsetHour: 20.5
  });
  assert.ok(['bagre', 'carpa'].includes(muddyWarm.items[0].id));
  assert.equal(muddyWarm.items[muddyWarm.items.length - 1].id, 'trucha-arcoiris');

  const flood = rankSpeciesForSlot(sample, { riverStatus: 'crecida', turbidity: 'turbia' });
  assert.equal(flood.isFlood, true);
  assert.ok(flood.items.every((i) => i.affinityLabel === 'Baja'));
});

test('resilience maneja AbortController, sesion, prefetch, frescura y doble toque', async () => {
  const coord = createFetchCoordinator();
  const r1 = coord.start(5000);
  const r2 = coord.start(5000);
  assert.equal(r1.isCurrent(), false);
  assert.equal(r1.signal.aborted, true);
  assert.equal(r2.isCurrent(), true);
  r2.cleanup();

  const store = createMemoryStorage();
  saveSessionState({ locationId: 'gomero', activeTab: 'logbook' }, store);
  assert.equal(loadSessionState(store).activeTab, 'logbook');

  const summary = await prefetchSectors([{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }], async (s) => {
    if (s.id === 'b') throw new Error('offline');
  });
  assert.equal(summary.ok, 1);
  assert.equal(summary.failed, 1);

  assert.equal(formatFreshness(Date.now() - 600000, 'api'), 'Actualizado hace 10 min');
  assert.equal(formatFreshness(null, 'manual'), 'Clima manual activo');

  const confirm = createTwoStepConfirm(3000);
  assert.equal(confirm.tap('x', 1000), false);
  assert.equal(confirm.tap('x', 2000), true);
  assert.equal(confirm.tap('x', 2500), false);
});
