import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SPECIES_ART, resolveSpeciesArt, createSpeciesSvg } from '../js/species-icons.js';
import { KNOTS } from '../js/knots-data.js';
import { addLogEntry, loadLogEntries, removeLogEntry, exportLogCsv, exportLogJson, importLogJson } from '../js/logbook.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function createMemoryStorage() {
  const map = new Map();
  return { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => map.set(k, String(v)), removeItem: (k) => map.delete(k) };
}

function createMockDoc() {
  return {
    createElementNS(_ns, tag) {
      return { tag, attrs: {}, children: [], setAttribute(k, v) { this.attrs[k] = v; }, appendChild(c) { this.children.push(c); } };
    }
  };
}

test('species-icons define las 8 especies a color y construye SVG con contorno y vientre', () => {
  const expected = ['trucha-arcoiris', 'trucha-cafe', 'pejerrey', 'carpa', 'bagre', 'robalo', 'corvina', 'lenguado'];
  const doc = createMockDoc();
  for (const id of expected) {
    assert.ok(SPECIES_ART[id], `Falta arte para ${id}`);
    const svg = createSpeciesSvg(id, doc);
    assert.equal(svg.attrs.viewBox, '0 0 80 48');
    assert.ok(svg.children.some((c) => c.attrs.class === 'fish-dorsal'));
    assert.ok(svg.children.some((c) => c.attrs.class === 'fish-belly'));
  }
  assert.equal(resolveSpeciesArt('pejerrey-chileno'), SPECIES_ART.pejerrey);
});

test('catalogo de nudos incluye Rapala, Palomar, Clinica y Uni doble con laminas locales', () => {
  const ids = KNOTS.map((k) => k.id);
  for (const id of ['rapala', 'palomar', 'clinch', 'uni-doble']) assert.ok(ids.includes(id));
  for (const k of KNOTS) {
    assert.equal(k.steps.length, 4);
    assert.ok(k.legend?.main && k.legend?.accent);
    const imgPath = path.join(ROOT, k.image.replace(/^\.\//, ''));
    assert.ok(fs.existsSync(imgPath), `Falta lamina local: ${imgPath}`);
  }
});

test('bitacora guarda, elimina, exporta CSV seguro y restaura respaldo JSON sin duplicar', () => {
  const store = createMemoryStorage();
  assert.throws(() => addLogEntry({ place: '   ' }, store));
  const { entry } = addLogEntry({
    date: '2026-12-18', time: '19:15', place: 'Río Biobío - Gomero',
    species: 'Trucha arcoíris', count: 2, lure: 'Cucharilla plateada',
    score: 90, notes: '=SUM(A1:A2), picada en pozón'
  }, store);
  assert.equal(loadLogEntries(store).length, 1);
  assert.match(exportLogCsv(loadLogEntries(store)), /"'=SUM\(A1:A2\), picada en pozón"/);

  const backup = exportLogJson(loadLogEntries(store));
  const store2 = createMemoryStorage();
  assert.equal(importLogJson(backup, store2).added, 1);
  assert.equal(importLogJson(backup, store2).added, 0);
  assert.throws(() => importLogJson('{malformado', store2));

  removeLogEntry(entry.id, store);
  assert.equal(loadLogEntries(store).length, 0);
});
