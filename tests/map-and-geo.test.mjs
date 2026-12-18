import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseLocationInput, haversineKm, findNearestLocation } from '../js/services.js';
import { createMapAdapter } from '../js/map-adapter.js';
import { RIVERS } from '../js/rivers-data.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('parseLocationInput prioriza pin !3d!4d sobre @lat,lng', () => {
  const url = 'https://www.google.com/maps/place/Gomero/@-37.01,-72.90,14z/data=!4m6!3m5!1s0x0:0x0!8m2!3d-37.0439!4d-72.9278';
  const res = parseLocationInput(url);
  assert.equal(res.ok, true);
  assert.equal(res.source, 'pin');
  assert.equal(res.lat, -37.0439);
  assert.equal(res.lng, -72.9278);
});

test('parseLocationInput acepta query, q, /search/, /place/ y coords directas', () => {
  assert.equal(parseLocationInput('https://www.google.com/maps/search/?api=1&query=-36.8147,-73.1758').ok, true);
  assert.equal(parseLocationInput('https://maps.google.com/?q=-36.5547,-71.5511').ok, true);
  assert.equal(parseLocationInput('https://www.google.com/maps/search/-37.8906,-71.6131').ok, true);
  assert.equal(parseLocationInput('-37.0439, -72.9278').ok, true);
});

test('parseLocationInput rechaza enlaces cortos sin intentar fetch', () => {
  assert.equal(parseLocationInput('https://maps.app.goo.gl/abc123').kind, 'short-url');
  assert.equal(parseLocationInput('https://goo.gl/maps/xyz789').kind, 'short-url');
});

test('haversineKm y findNearestLocation encuentran Gomero cerca de Hualqui', () => {
  const d = haversineKm(-36.976, -72.938, -37.0439, -72.9278);
  assert.ok(d > 5 && d < 12);
  assert.equal(findNearestLocation(-37.04, -72.93, RIVERS).location.id, 'biobio-gomero');
});

test('solo map-adapter.js referencia Leaflet y expone los 4 metodos del contrato', () => {
  const jsDir = path.join(ROOT, 'js');
  for (const f of fs.readdirSync(jsDir).filter((n) => n.endsWith('.js') && n !== 'map-adapter.js')) {
    assert.doesNotMatch(fs.readFileSync(path.join(jsDir, f), 'utf8'), /\bL\./, `Referencia a L. en ${f}`);
  }
  assert.deepEqual(Object.keys(createMapAdapter(null)).sort(), ['focusPoint', 'init', 'onPickLocation', 'setMarkers']);
});
