import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('manifest.json es JSON valido (sin BOM) con metadata PWA', () => {
  const raw = fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8');
  assert.equal(raw.charCodeAt(0) === 0xFEFF, false);
  const manifest = JSON.parse(raw);
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.lang, 'es-CL');
  assert.ok(manifest.icons.some((i) => i.src.includes('icon-192.png')));
});

test('sw.js precachea Leaflet local y omite APIs externas y sw.js', () => {
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  assert.match(sw, /mareapesca-shell-v2\.1\.5/);
  assert.match(sw, /\.\/vendor\/leaflet\/leaflet\.js/);
  assert.match(sw, /\.\/vendor\/leaflet\/leaflet\.css/);
  for (const k of ['rapala.jpg','palomar.jpg','clinch.jpg','uni-doble.jpg']) { assert.match(sw, new RegExp('assets/knots/' + k.replace('.', '\\.'))); }
  for (const m of ['species-icons.js','knots-data.js','logbook.js','species-ranker.js','resilience.js']) { assert.match(sw, new RegExp(m.replace('.', '\\.'))); }
  assert.match(sw, /api\.open-meteo\.com/);
  assert.match(sw, /tile\.openstreetmap\.org/);
  assert.match(sw, /endsWith\('\/sw\.js'\)/);
});

test('sw.js soporta actualizacion controlada con SKIP_WAITING', () => {
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  assert.match(sw, /SKIP_WAITING/);
  assert.match(sw, /self\.skipWaiting\(\)/);
});

test('no quedan referencias a CDN de Leaflet en el codigo', () => {
  const targets = ['index.html', 'styles.css', 'sw.js', ...fs.readdirSync(path.join(ROOT, 'js')).filter((f) => f.endsWith('.js')).map((f) => path.join('js', f))];
  for (const rel of targets) {
    assert.doesNotMatch(fs.readFileSync(path.join(ROOT, rel), 'utf8'), /unpkg\.com/i, `unpkg.com en ${rel}`);
  }
});
