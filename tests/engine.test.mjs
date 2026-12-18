import test from 'node:test';
import assert from 'node:assert/strict';
import { computeActivityScore, buildDaySeries, buildFiveDayForecast, getRiverState } from '../js/engine.js';
import { RIVERS } from '../js/rivers-data.js';

const BASE_TS = Date.UTC(2026, 11, 18, 12, 0, 0);

test('estuario responde a tideOverride y mantiene puntaje en 0..100', () => {
  const rising = computeActivityScore({ regime: 'estuary', dateUtcMs: BASE_TS, windKmh: 8, pressureHpa: 1016, rain24h: 0, rain72h: 0, tideOverride: 'subiendo' });
  const low = computeActivityScore({ regime: 'estuary', dateUtcMs: BASE_TS, windKmh: 8, pressureHpa: 1016, rain24h: 0, rain72h: 0, tideOverride: 'bajamar' });
  assert.ok(rising.score >= 0 && rising.score <= 100);
  assert.ok(low.score >= 0 && low.score <= 100);
  assert.ok(rising.score > low.score);
});

test('rio interior ignora tideOverride por completo', () => {
  const a = computeActivityScore({ regime: 'inland', dateUtcMs: BASE_TS, windKmh: 10, pressureHpa: 1016, tideOverride: 'subiendo' });
  const b = computeActivityScore({ regime: 'inland', dateUtcMs: BASE_TS, windKmh: 10, pressureHpa: 1016, tideOverride: 'bajamar' });
  assert.equal(a.score, b.score);
  assert.equal(a.tide, null);
  assert.deepEqual(a.factors, b.factors);
});

test('buildDaySeries genera 96 tramos de 15 min y detecta ventanas optimas', () => {
  const loc = RIVERS.find((r) => r.id === 'biobio-gomero');
  const day = buildDaySeries('2026-12-18', -3, loc, [], { windKmh: 6, pressureHpa: 1016, cloudCoverPct: 40, tempC: 18, rain24h: 0, rain72h: 0, turbidity: 'clara' });
  assert.equal(day.slots.length, 96);
  assert.equal(day.slots[0].timeLabel, '00:00');
  assert.equal(day.slots[95].timeLabel, '23:45');
  assert.ok(day.optimalWindows.length > 0);
});

test('getRiverState detecta crecida y asegura rain72h >= rain24h', () => {
  const state = getRiverState(30, 10, 'turbia');
  assert.equal(state.status, 'crecida');
  assert.equal(state.rain72h, 30);
  assert.ok(state.warnings.length >= 2);
});

test('buildFiveDayForecast entrega 5 dias validos', () => {
  const loc = RIVERS.find((r) => r.id === 'biobio-desembocadura');
  const forecast = buildFiveDayForecast('2026-12-18', -3, loc, [], { windKmh: 10, pressureHpa: 1015, cloudCoverPct: 35, tempC: 17, rain24h: 0, rain72h: 0, turbidity: 'clara' });
  assert.equal(forecast.length, 5);
  for (const d of forecast) {
    assert.ok(d.peakScore >= d.avgScore);
    assert.ok(d.peakScore >= 0 && d.peakScore <= 100);
  }
});
