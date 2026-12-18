import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { RIVERS, getSpeciesForLocation } from '../js/rivers-data.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('ningun modulo js/ usa innerHTML, outerHTML ni document.write', () => {
  const jsDir = path.join(ROOT, 'js');
  for (const f of fs.readdirSync(jsDir).filter((n) => n.endsWith('.js'))) {
    const src = fs.readFileSync(path.join(jsDir, f), 'utf8');
    assert.doesNotMatch(src, /\.innerHTML\s*=/, `innerHTML en ${f}`);
    assert.doesNotMatch(src, /\.outerHTML\s*=/, `outerHTML en ${f}`);
    assert.doesNotMatch(src, /document\.write\s*\(/, `document.write en ${f}`);
  }
});

test('map-adapter usa circleMarker y guarda el marcador temporal en markersLayer', () => {
  const src = fs.readFileSync(path.join(ROOT, 'js', 'map-adapter.js'), 'utf8');
  assert.match(src, /circleMarker/);
  assert.match(src, /markersLayer\.addLayer\(tempMarker\)/);
  assert.match(src, /markersLayer\.removeLayer\(tempMarker\)/);
});

test('app.js no pide GPS al iniciar y sincroniza customRegime', () => {
  const src = fs.readFileSync(path.join(ROOT, 'js', 'app.js'), 'utf8');
  const initIdx = src.indexOf('function init()');
  assert.ok(initIdx > -1);
  assert.doesNotMatch(src.slice(initIdx), /getCurrentPosition/);
  assert.match(src, /btnGps\.addEventListener\('click',\s*handleGpsClick\)/);
  assert.match(src, /customRegime/);
});

test('rivers-data cubre Biobio y Nuble con speciesIds y fallback por regimen', () => {
  const regions = new Set(RIVERS.map((r) => r.region));
  assert.ok(regions.has('Biobío'));
  assert.ok(regions.has('Ñuble'));
  for (const r of RIVERS) assert.ok(Array.isArray(r.speciesIds) && r.speciesIds.length > 0);
  assert.ok(getSpeciesForLocation({ regime: 'inland' }).length > 0);
  assert.ok(getSpeciesForLocation({ regime: 'estuary' }).length > 0);
});
