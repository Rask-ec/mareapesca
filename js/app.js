import { RIVERS, SPECIES, getSpeciesForLocation } from './rivers-data.js';
import { getChileDayKey, getChileOffsetHours, shiftDayKey, buildDaySeries, buildFiveDayForecast } from './engine.js';
import { createActivityChart } from './chart.js';
import {
  normalizeManualConditions, loadWeatherCache, fetchWeatherWithFallback,
  parseLocationInput, findNearestLocation, loadFavorites, saveFavorite, removeFavorite
} from './services.js';
import { createMapAdapter } from './map-adapter.js';
import { createSpeciesSvg } from './species-icons.js';
import { KNOTS } from './knots-data.js';
import { loadLogEntries, addLogEntry, removeLogEntry, exportLogCsv, exportLogJson, importLogJson } from './logbook.js';
import { computeSunTimes, computePressureTrend, rankSpeciesForSlot } from './species-ranker.js';
import {
  createFetchCoordinator, loadSessionState, saveSessionState,
  prefetchSectors, formatFreshness, createTwoStepConfirm
} from './resilience.js';

const CONTRAST_KEY = 'mareapesca_contrast_v2';
const $ = (id) => document.getElementById(id);

function el(tag, cls = '', text = '') {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== '') n.textContent = String(text);
  return n;
}

const btnMenu = $('btn-menu');
const btnCloseSidebar = $('btn-close-sidebar');
const sidebar = $('sidebar');
const sidebarBackdrop = $('sidebar-backdrop');
const btnContrast = $('btn-contrast');
const updateBanner = $('update-banner');
const btnSwUpdate = $('btn-sw-update');
const statusBanner = $('status-banner');
const statusText = $('status-text');
const btnPrefetch = $('btn-prefetch');
const locationSelect = $('location-select');
const btnGps = $('btn-gps');
const btnMapToggle = $('btn-map-toggle');
const btnFavToggle = $('btn-fav-toggle');
const customRegimeWrap = $('custom-regime-wrap');
const customRegime = $('custom-regime');
const sectorMeta = $('sector-meta');
const quickGmapsLink = $('quick-gmaps-link');
const mapPanel = $('map-panel');
const mapContainer = $('map-container');
const mapFallback = $('map-fallback');
const mapFallbackMsg = $('map-fallback-msg');
const mapCoords = $('map-coords');
const btnCopyCoords = $('btn-copy-coords');
const mapGmapsLink = $('map-gmaps-link');
const btnDayPrev = $('btn-day-prev');
const btnDayNext = $('btn-day-next');
const btnDayToday = $('btn-day-today');
const dayLabel = $('day-label');
const scoreValue = $('score-value');
const scoreBadge = $('score-badge');
const slotTimeLabel = $('slot-time-label');
const slotSummary = $('slot-summary');
const sunPressureChips = $('sun-pressure-chips');
const warningsList = $('warnings-list');
const activityChart = $('activity-chart');
const timeSlider = $('time-slider');
const windowsList = $('windows-list');
const tideOverrideWrap = $('tide-override-wrap');
const tideOverride = $('tide-override');
const factorsList = $('factors-list');
const speciesContextChips = $('species-context-chips');
const speciesFloodNote = $('species-flood-note');
const speciesListEl = $('species-list');
const forecastGrid = $('forecast-grid');
const mTemp = $('m-temp');
const mWind = $('m-wind');
const mPressure = $('m-pressure');
const mClouds = $('m-clouds');
const mRain24 = $('m-rain24');
const mRain72 = $('m-rain72');
const mTurbidity = $('m-turbidity');
const btnManualApply = $('btn-manual-apply');
const btnManualClear = $('btn-manual-clear');
const importInput = $('import-input');
const btnImport = $('btn-import');
const importMsg = $('import-msg');
const favoritesList = $('favorites-list');
const knotTabs = $('knot-tabs');
const knotDetail = $('knot-detail');
const logForm = $('log-form');
const logDate = $('log-date');
const logTime = $('log-time');
const logPlace = $('log-place');
const logSpecies = $('log-species');
const logCount = $('log-count');
const logLure = $('log-lure');
const logTurbidity = $('log-turbidity');
const logScore = $('log-score');
const logNotes = $('log-notes');
const logFeedback = $('log-feedback');
const btnLogCsv = $('btn-log-csv');
const btnLogJson = $('btn-log-json');
const btnLogImport = $('btn-log-import');
const logImportFile = $('log-import-file');
const logList = $('log-list');
const speciesDatalist = $('species-datalist');

const todayKey = getChileDayKey(new Date());
const fetchCoord = createFetchCoordinator();
const confirmDelete = createTwoStepConfirm(3000);

const state = {
  location: RIVERS.find((r) => r.id === 'biobio-gomero') || RIVERS[1] || RIVERS[0],
  favorites: loadFavorites(),
  dayKey: todayKey,
  tzOffset: getChileOffsetHours(todayKey),
  slotIndex: 0,
  hourlyRows: [],
  weatherSource: 'manual',
  fetchedAt: null,
  manual: normalizeManualConditions(),
  manualActive: false,
  tideOverride: 'auto',
  daySeries: null,
  fiveDay: [],
  sunTimes: null,
  activeTab: 'fishing',
  activeKnotId: 'rapala',
  activeKnotStep: 0,
  showAllKnotSteps: false,
  mapOpen: false,
  waitingWorker: null
};

let chart = null;
let mapAdapter = null;
let speciesTimer = null;

function getAllLocations() {
  const byId = new Map();
  for (const r of RIVERS) byId.set(r.id, r);
  for (const f of state.favorites) byId.set(f.id, f);
  return [...byId.values()];
}

function isFavorite(id) {
  return state.favorites.some((f) => f.id === id);
}

function isCustomLocation(loc) {
  return Boolean(loc && String(loc.id || '').startsWith('custom-'));
}

function setStatus(kind, text) {
  statusBanner.dataset.state = kind;
  statusText.textContent = text;
}

function setContrast(isHigh) {
  document.documentElement.dataset.contrast = isHigh ? 'high' : 'normal';
  btnContrast.setAttribute('aria-pressed', String(isHigh));
  try { localStorage.setItem(CONTRAST_KEY, isHigh ? 'high' : 'normal'); } catch { /* noop */ }
  if (chart && state.daySeries) chart.renderCurve(state.daySeries, state.slotIndex);
}

function openSidebar(open) {
  sidebar.classList.toggle('is-open', open);
  sidebarBackdrop.hidden = !open;
  btnMenu.setAttribute('aria-expanded', String(open));
}

function switchTab(tabId) {
  const valid = ['fishing', 'knots', 'logbook'].includes(tabId) ? tabId : 'fishing';
  state.activeTab = valid;
  for (const id of ['fishing', 'knots', 'logbook']) {
    const panel = $(`tab-${id}`);
    if (panel) panel.hidden = id !== valid;
  }
  for (const btn of document.querySelectorAll('.nav-btn')) {
    if (btn.dataset.tab === valid) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
  }
  saveSessionState({ activeTab: valid });
  openSidebar(false);
  if (valid === 'knots') renderKnots();
  if (valid === 'logbook') { prefillLogbook(); renderLogbook(); }
}

function syncLocationSelect() {
  locationSelect.replaceChildren();
  const groups = [
    { label: 'Sectores Biobío y Ñuble', items: RIVERS },
    ...(state.favorites.length > 0 ? [{ label: 'Favoritos guardados', items: state.favorites }] : [])
  ];
  for (const g of groups) {
    const og = document.createElement('optgroup');
    og.label = g.label;
    for (const item of g.items) {
      const opt = document.createElement('option');
      opt.value = item.id;
      opt.textContent = `${item.name} (${item.region || 'Personalizado'})`;
      og.appendChild(opt);
    }
    locationSelect.appendChild(og);
  }
  if (isCustomLocation(state.location) && !isFavorite(state.location.id)) {
    const opt = document.createElement('option');
    opt.value = state.location.id;
    opt.textContent = `${state.location.name} (Personalizado)`;
    locationSelect.appendChild(opt);
  }
  locationSelect.value = state.location.id;
}

function syncFavButton() {
  const saved = isFavorite(state.location.id);
  btnFavToggle.textContent = saved ? 'Guardado' : 'Favorito';
  btnFavToggle.classList.toggle('btn-accent', saved);
}

function syncMapQuickLinks(loc) {
  const q = `${Number(loc.lat).toFixed(5)},${Number(loc.lng).toFixed(5)}`;
  const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
  quickGmapsLink.href = url;
  mapGmapsLink.href = url;
  mapCoords.textContent = `${Number(loc.lat).toFixed(5)}, ${Number(loc.lng).toFixed(5)}`;
  const regimeLabel = loc.regime === 'estuary' ? 'Estuario (con marea)' : 'Río interior';
  sectorMeta.textContent = `${regimeLabel} · ${loc.commune || loc.region || 'Biobío / Ñuble'}`;
}

function toggleMap(forceOpen) {
  const next = typeof forceOpen === 'boolean' ? forceOpen : !state.mapOpen;
  state.mapOpen = next;
  mapPanel.hidden = !next;
  btnMapToggle.setAttribute('aria-expanded', String(next));
  btnMapToggle.textContent = next ? 'Ocultar mapa' : 'Ver mapa';
  if (next && mapAdapter) {
    const loc = state.location;
    mapAdapter.init({ center: [loc.lat, loc.lng], zoom: 12 });
    mapAdapter.setMarkers(getAllLocations(), loc.id);
    mapAdapter.focusPoint(loc.lat, loc.lng, { zoom: 12, invalidate: true, temporary: isCustomLocation(loc) });
  }
}

function getCurrentChileSlot(dayKey, tzOffset) {
  if (dayKey !== getChileDayKey(new Date())) return 28;
  const now = new Date();
  const localMs = now.getTime() + tzOffset * 3600000;
  const d = new Date(localMs);
  return Math.max(0, Math.min(95, d.getUTCHours() * 4 + Math.floor(d.getUTCMinutes() / 15)));
}

function formatDayHeading(dayKey) {
  const d = new Date(`${dayKey}T12:00:00Z`);
  const fmt = new Intl.DateTimeFormat('es-CL', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(d);
  const diff = Math.round((Date.parse(`${dayKey}T00:00:00Z`) - Date.parse(`${todayKey}T00:00:00Z`)) / 86400000);
  if (diff === 0) return `Hoy · ${fmt}`;
  if (diff === 1) return `Mañana · ${fmt}`;
  if (diff === -1) return `Ayer · ${fmt}`;
  return fmt;
}

function badgeClassForLabel(lbl) {
  if (lbl === 'Óptima') return 'badge badge-optima';
  if (lbl === 'Media') return 'badge badge-media';
  return 'badge badge-baja';
}

function findPressureTrend(utcMs) {
  if (state.manualActive || state.hourlyRows.length < 4) return computePressureTrend([], -1);
  let bestIdx = 0;
  let bestDiff = Infinity;
  for (let i = 0; i < state.hourlyRows.length; i += 1) {
    const diff = Math.abs(state.hourlyRows[i].timeMs - utcMs);
    if (diff < bestDiff) { bestDiff = diff; bestIdx = i; }
  }
  return computePressureTrend(state.hourlyRows.map((r) => r.pressureHpa), bestIdx);
}

function rebuildDay(keepSlot = false) {
  state.tzOffset = getChileOffsetHours(state.dayKey);
  const rows = state.manualActive ? [] : state.hourlyRows;
  const override = state.location.regime === 'estuary' ? state.tideOverride : 'auto';
  state.daySeries = buildDaySeries(state.dayKey, state.tzOffset, state.location, rows, state.manual, override);
  state.fiveDay = buildFiveDayForecast(todayKey, getChileOffsetHours(todayKey), state.location, rows, state.manual, override);
  state.sunTimes = computeSunTimes(state.location.lat, state.location.lng, new Date(`${state.dayKey}T12:00:00Z`), state.tzOffset);

  if (!keepSlot) state.slotIndex = getCurrentChileSlot(state.dayKey, state.tzOffset);
  timeSlider.value = String(state.slotIndex);

  const dayDiff = Math.round((Date.parse(`${state.dayKey}T00:00:00Z`) - Date.parse(`${todayKey}T00:00:00Z`)) / 86400000);
  btnDayPrev.disabled = dayDiff <= -2;
  btnDayNext.disabled = dayDiff >= 13;
  btnDayToday.hidden = dayDiff === 0;
  dayLabel.textContent = formatDayHeading(state.dayKey);

  tideOverrideWrap.hidden = state.location.regime !== 'estuary';
  if (chart) chart.renderCurve(state.daySeries, state.slotIndex);

  windowsList.replaceChildren();
  const wins = state.daySeries.optimalWindows || [];
  if (wins.length === 0) {
    windowsList.appendChild(el('span', 'meta-text', 'Sin ventanas ≥ 68% hoy.'));
  } else {
    for (const w of wins) {
      windowsList.appendChild(el('span', 'pill', `${w.startLabel}–${w.endLabel}`));
    }
  }

  renderForecast(state.fiveDay);
  renderSlot(state.slotIndex, true);
}

function renderSlot(slotIdx, immediateSpecies = false) {
  if (!state.daySeries || !state.daySeries.slots.length) return;
  const idx = Math.max(0, Math.min(state.daySeries.slots.length - 1, Math.round(slotIdx)));
  state.slotIndex = idx;
  const slot = state.daySeries.slots[idx];
  const trend = findPressureTrend(slot.utcMs);

  scoreValue.textContent = String(slot.score);
  scoreBadge.textContent = slot.label;
  scoreBadge.className = badgeClassForLabel(slot.label);
  slotTimeLabel.textContent = slot.timeLabel;

  const regTxt = slot.regime === 'estuary'
    ? `Estuario · marea ${slot.tide?.phase || 'ref.'} (${slot.tide?.heightM ?? '--'} m)`
    : 'Río interior';
  const r24 = slot.riverState?.rain24h ?? 0;
  const r72 = slot.riverState?.rain72h ?? 0;
  const turb = String(slot.riverState?.turbidity || 'clara').replace('-', ' ');
  slotSummary.textContent = `${regTxt} · Lluvia 24/72 h: ${r24}/${r72} mm · agua ${turb}`;

  sunPressureChips.replaceChildren(
    el('span', 'chip', `Alba ${state.sunTimes?.sunriseLabel || '--:--'}`),
    el('span', 'chip', `Ocaso ${state.sunTimes?.sunsetLabel || '--:--'}`),
    el('span', 'chip', `${Math.round(slot.conditions.tempC)} °C · ${Math.round(slot.conditions.windKmh)} km/h`),
    el('span', 'chip', trend.label)
  );

  const warns = [...(slot.warnings || []), ...(slot.riverState?.warnings || [])];
  warningsList.replaceChildren();
  warningsList.hidden = warns.length === 0;
  for (const w of [...new Set(warns)]) warningsList.appendChild(el('li', '', w));

  factorsList.replaceChildren();
  for (const f of slot.factors || []) {
    const row = el('div');
    const head = el('div', 'factor-head');
    head.appendChild(el('strong', '', f.label));
    head.appendChild(el('span', 'meta-text', `${f.detail} (${f.score}%)`));
    const track = el('div', 'factor-track');
    const fill = el('div', 'factor-fill');
    fill.style.width = `${Math.max(4, Math.min(100, f.score))}%`;
    track.appendChild(fill);
    row.appendChild(head);
    row.appendChild(track);
    factorsList.appendChild(row);
  }

  if (speciesTimer) clearTimeout(speciesTimer);
  if (immediateSpecies) renderSpecies(slot, trend);
  else speciesTimer = setTimeout(() => renderSpecies(slot, trend), 110);
}

function renderSpecies(slot, trend) {
  const baseSpecies = getSpeciesForLocation(state.location);
  const res = rankSpeciesForSlot(baseSpecies, {
    tempC: slot.conditions.tempC,
    turbidity: slot.riverState?.turbidity || slot.conditions.turbidity,
    riverStatus: slot.riverState?.status || 'normal',
    localHour: slot.slotIndex / 4,
    cloudCoverPct: slot.conditions.cloudCoverPct,
    sunriseHour: state.sunTimes?.sunriseHour,
    sunsetHour: state.sunTimes?.sunsetHour,
    regime: slot.regime,
    tidePhase: slot.tide?.phase || '',
    pressureTrend: trend
  });

  speciesContextChips.replaceChildren(
    el('span', 'chip', `${Math.round(slot.conditions.tempC)} °C aire`),
    el('span', 'chip', res.turbidityLabel),
    el('span', 'chip', slot.timeLabel),
    el('span', 'chip', slot.regime === 'estuary' ? 'Estuario' : 'Río interior')
  );

  speciesFloodNote.hidden = !res.isFlood;
  speciesFloodNote.textContent = res.floodWarning;
  speciesListEl.replaceChildren();

  for (const sp of res.items) {
    const li = el('li', `species-card affinity-${sp.affinityLevel}`);
    const top = el('div', 'species-top');
    const artBox = el('div', 'species-art-box');
    artBox.appendChild(createSpeciesSvg(sp.id));

    const info = el('div', 'species-info');
    const head = el('div', 'species-head-line');
    head.appendChild(el('span', 'species-name', sp.name));
    const bCls = sp.affinityLevel === 'high' ? 'badge badge-optima' : sp.affinityLevel === 'medium' ? 'badge badge-media' : 'badge badge-baja';
    head.appendChild(el('span', bCls, sp.affinityLabel));
    info.appendChild(head);
    if (sp.scientificName) info.appendChild(el('div', 'species-sci', sp.scientificName));
    top.appendChild(artBox);
    top.appendChild(info);

    const reason = el('p', 'meta-text', sp.reason);
    const lureBox = el('div', 'lure-box');
    lureBox.appendChild(el('span', 'lure-label', 'Señuelo sugerido:'));
    lureBox.appendChild(document.createTextNode(sp.lure));

    li.appendChild(top);
    li.appendChild(reason);
    li.appendChild(lureBox);
    speciesListEl.appendChild(li);
  }
}

function renderForecast(days) {
  forecastGrid.replaceChildren();
  for (const d of days || []) {
    const btn = el('button', 'forecast-card');
    btn.type = 'button';
    if (d.dayKey === state.dayKey) btn.setAttribute('aria-current', 'date');
    btn.appendChild(el('strong', '', formatDayHeading(d.dayKey)));
    btn.appendChild(el('span', 'forecast-score', `${d.peakScore}%`));
    const winTxt = d.bestWindow ? `${d.bestWindow.startLabel}–${d.bestWindow.endLabel}` : 'Sin pico alto';
    btn.appendChild(el('span', 'meta-text', winTxt));
    btn.appendChild(el('span', 'meta-text', `Lluvia ${d.rain24h} mm`));
    btn.addEventListener('click', () => {
      state.dayKey = d.dayKey;
      rebuildDay(false);
    });
    forecastGrid.appendChild(btn);
  }
}

function renderFavorites() {
  favoritesList.replaceChildren();
  if (state.favorites.length === 0) {
    favoritesList.appendChild(el('li', 'meta-text', 'Aún no tienes sectores guardados.'));
    return;
  }
  for (const fav of state.favorites) {
    const li = el('li', 'fav-item');
    const openBtn = el('button', 'fav-item-name', `${fav.name} (${fav.regime === 'estuary' ? 'Estuario' : 'Río'})`);
    openBtn.type = 'button';
    openBtn.addEventListener('click', () => selectLocation(fav));

    const delBtn = el('button', 'btn btn-outline', 'Quitar');
    delBtn.type = 'button';
    delBtn.addEventListener('click', () => {
      const key = `fav:${fav.id}`;
      if (!confirmDelete.tap(key)) {
        delBtn.textContent = '¿Confirmar?';
        delBtn.classList.add('btn-danger-confirm');
        setTimeout(() => {
          if (!confirmDelete.isArmed(key)) {
            delBtn.textContent = 'Quitar';
            delBtn.classList.remove('btn-danger-confirm');
          }
        }, 3100);
        return;
      }
      state.favorites = removeFavorite(fav.id);
      syncLocationSelect();
      syncFavButton();
      renderFavorites();
    });

    li.appendChild(openBtn);
    li.appendChild(delBtn);
    favoritesList.appendChild(li);
  }
}

function renderKnots() {
  knotTabs.replaceChildren();
  for (const k of KNOTS) {
    const btn = el('button', 'knot-pill', k.name.replace('Nudo ', '').replace('Unión ', ''));
    btn.type = 'button';
    btn.setAttribute('aria-pressed', String(k.id === state.activeKnotId));
    btn.addEventListener('click', () => {
      state.activeKnotId = k.id;
      state.activeKnotStep = 0;
      renderKnots();
    });
    knotTabs.appendChild(btn);
  }

  const active = KNOTS.find((k) => k.id === state.activeKnotId) || KNOTS[0];
  const stepIdx = Math.max(0, Math.min(active.steps.length - 1, state.activeKnotStep));
  state.activeKnotStep = stepIdx;
  const step = active.steps[stepIdx];

  knotDetail.replaceChildren();
  knotDetail.appendChild(el('h3', '', active.name));
  knotDetail.appendChild(el('p', 'meta-text', `${active.subtitle}. Ideal para: ${active.bestFor}`));

  const legend = el('div', 'knot-legend');
  const legMain = el('span', 'knot-legend-item');
  legMain.appendChild(el('span', 'knot-swatch knot-swatch-main'));
  legMain.appendChild(document.createTextNode(active.legend.main));
  const legAcc = el('span', 'knot-legend-item');
  legAcc.appendChild(el('span', 'knot-swatch knot-swatch-accent'));
  legAcc.appendChild(document.createTextNode(active.legend.accent));
  legend.appendChild(legMain);
  legend.appendChild(legAcc);
  knotDetail.appendChild(legend);

  const toolbar = el('div', 'knot-toolbar');
  toolbar.appendChild(el('span', 'knot-counter', state.showAllKnotSteps ? `Lámina completa (${active.steps.length} pasos)` : `Paso ${stepIdx + 1} de ${active.steps.length}`));
  const toggleBtn = el('button', 'link-btn', state.showAllKnotSteps ? 'Ver paso a paso' : 'Ver lámina completa');
  toggleBtn.type = 'button';
  toggleBtn.setAttribute('aria-pressed', String(state.showAllKnotSteps));
  toggleBtn.addEventListener('click', () => {
    state.showAllKnotSteps = !state.showAllKnotSteps;
    renderKnots();
  });
  toolbar.appendChild(toggleBtn);
  knotDetail.appendChild(toolbar);

  const stage = el('div', state.showAllKnotSteps ? 'knot-stage is-sheet' : 'knot-stage');
  stage.dataset.step = String(stepIdx);
  const img = document.createElement('img');
  img.src = active.image;
  img.alt = state.showAllKnotSteps ? `${active.name}: guía completa de 4 pasos` : `${active.name} - ${step.title}`;
  img.className = 'knot-img';
  img.width = 960;
  img.height = 720;
  img.addEventListener('error', () => {
    stage.replaceChildren(el('p', 'map-fallback', 'No se encontró la lámina local de este nudo.'));
  });
  stage.appendChild(img);
  knotDetail.appendChild(stage);

  if (state.showAllKnotSteps) {
    const ol = el('ol', 'knot-sheet-list');
    for (const st of active.steps) {
      const li = el('li');
      li.appendChild(el('strong', '', `${st.title.replace(/^\d+\.\s*/, '')}: `));
      li.appendChild(document.createTextNode(st.detail));
      ol.appendChild(li);
    }
    knotDetail.appendChild(ol);
  } else {
    const cap = el('div', 'knot-caption');
    cap.appendChild(el('strong', '', step.title));
    cap.appendChild(el('p', 'meta-text', step.detail));
    knotDetail.appendChild(cap);

    const nav = el('div', 'knot-nav');
    const prevBtn = el('button', 'btn btn-outline', '◀ Anterior');
    prevBtn.type = 'button';
    prevBtn.disabled = stepIdx === 0;
    prevBtn.addEventListener('click', () => { state.activeKnotStep = Math.max(0, stepIdx - 1); renderKnots(); });

    const nextBtn = el('button', 'btn btn-primary', stepIdx === active.steps.length - 1 ? 'Reiniciar ↺' : 'Siguiente ▶');
    nextBtn.type = 'button';
    nextBtn.addEventListener('click', () => { state.activeKnotStep = stepIdx === active.steps.length - 1 ? 0 : stepIdx + 1; renderKnots(); });

    nav.appendChild(prevBtn);
    nav.appendChild(nextBtn);
    knotDetail.appendChild(nav);
  }
}
function prefillLogbook() {
  const slot = state.daySeries?.slots?.[state.slotIndex];
  logDate.value = state.dayKey;
  logTime.value = slot?.timeLabel || '07:00';
  logPlace.value = state.location.name;
  logTurbidity.value = slot?.riverState?.turbidity || 'clara';
  logScore.value = slot ? String(slot.score) : '';
}

function renderLogbook() {
  const entries = loadLogEntries();
  logList.replaceChildren();
  if (entries.length === 0) {
    logList.appendChild(el('li', 'meta-text', 'Aún no hay salidas registradas en este dispositivo.'));
    return;
  }
  for (const item of entries) {
    const li = el('li', 'log-item');
    const head = el('div', 'log-item-head');
    const left = el('div');
    left.appendChild(el('strong', '', `${item.place}`));
    left.appendChild(el('div', 'meta-text', `${item.date} · ${item.time}${item.score !== null ? ` · ${item.score}%` : ''}`));

    const delBtn = el('button', 'btn btn-outline', 'Borrar');
    delBtn.type = 'button';
    delBtn.addEventListener('click', () => {
      const key = `log:${item.id}`;
      if (!confirmDelete.tap(key)) {
        delBtn.textContent = '¿Confirmar?';
        delBtn.classList.add('btn-danger-confirm');
        setTimeout(() => {
          if (!confirmDelete.isArmed(key)) {
            delBtn.textContent = 'Borrar';
            delBtn.classList.remove('btn-danger-confirm');
          }
        }, 3100);
        return;
      }
      removeLogEntry(item.id);
      renderLogbook();
    });

    head.appendChild(left);
    head.appendChild(delBtn);
    li.appendChild(head);
    const detail = `${item.species} (${item.count})${item.lure ? ` · ${item.lure}` : ''}${item.turbidity ? ` · agua ${item.turbidity}` : ''}`;
    li.appendChild(el('div', '', detail));
    if (item.notes) li.appendChild(el('p', 'meta-text', item.notes));
    logList.appendChild(li);
  }
}

function downloadFile(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function refreshWeather(loc) {
  if (state.manualActive) {
    setStatus('manual', formatFreshness(null, 'manual'));
    rebuildDay(true);
    return;
  }

  const cache = loadWeatherCache();
  const cached = cache[loc.id];
  if (cached && Array.isArray(cached.hourlyRows) && cached.hourlyRows.length > 0) {
    state.hourlyRows = cached.hourlyRows;
    state.weatherSource = 'cache';
    state.fetchedAt = cached.updatedAt;
    setStatus('cache', `${formatFreshness(cached.updatedAt, 'cache')} · actualizando...`);
    rebuildDay(true);
  } else {
    setStatus('api', 'Consultando pronóstico Open-Meteo...');
  }

  const req = fetchCoord.start(5000);
  try {
    const res = await fetchWeatherWithFallback(loc, { timeoutMs: 5000, signal: req.signal });
    if (!req.isCurrent()) return;
    state.hourlyRows = res.hourlyRows || [];
    state.weatherSource = res.source;
    state.fetchedAt = res.updatedAt;
    if (res.source === 'api') {
      setStatus('api', `${formatFreshness(res.updatedAt, 'api')} · Open-Meteo`);
    } else if (res.source === 'cache') {
      setStatus('offline', formatFreshness(res.updatedAt, 'cache'));
    } else {
      setStatus('manual', 'Sin señal ni caché para este sector · usando valores manuales');
    }
    rebuildDay(true);
  } finally {
    req.cleanup();
  }
}

async function handlePrefetch() {
  btnPrefetch.disabled = true;
  const targetsMap = new Map();
  targetsMap.set(state.location.id, state.location);
  for (const f of state.favorites) targetsMap.set(f.id, f);
  for (const r of RIVERS) {
    if (targetsMap.size >= 5) break;
    targetsMap.set(r.id, r);
  }
  const targets = [...targetsMap.values()];
  setStatus('api', `Descargando 0/${targets.length} sectores...`);

  const summary = await prefetchSectors(
    targets,
    async (loc) => {
      const res = await fetchWeatherWithFallback(loc, { timeoutMs: 6000 });
      if (res.source !== 'api') throw new Error('sin señal');
    },
    (p) => setStatus('api', `Descargando ${p.done}/${p.total}: ${p.currentName}`)
  );

  btnPrefetch.disabled = false;
  if (summary.ok === summary.total) {
    setStatus('api', `${summary.ok}/${summary.total} sectores listos sin señal`);
  } else if (summary.ok > 0) {
    setStatus('offline', `${summary.ok}/${summary.total} descargados (${summary.failed} sin señal)`);
  } else {
    setStatus('offline', 'Sin señal para descargar sectores ahora');
  }
}

function selectLocation(loc, opts = {}) {
  state.location = loc;
  const isCustom = isCustomLocation(loc);
  customRegimeWrap.hidden = !isCustom;
  customRegime.value = loc.regime === 'estuary' ? 'estuary' : 'inland';

  syncLocationSelect();
  syncFavButton();
  syncMapQuickLinks(loc);
  saveSessionState({ locationId: loc.id, customLocation: isCustom ? loc : null });

  if (state.mapOpen && mapAdapter) {
    mapAdapter.setMarkers(getAllLocations(), loc.id);
    mapAdapter.focusPoint(loc.lat, loc.lng, { zoom: 12, temporary: isCustom });
  }
  if (!opts.skipFetch) refreshWeather(loc);
  else rebuildDay(true);
}

function handleGpsClick() {
  if (!navigator.geolocation) {
    setStatus('offline', 'GPS no disponible en este navegador.');
    return;
  }
  setStatus('api', 'Buscando señal GPS satelital...');
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;
      const nearest = findNearestLocation(lat, lng, getAllLocations());
      if (nearest && nearest.distanceKm <= 15) {
        selectLocation(nearest.location);
        setStatus('api', `GPS cerca de ${nearest.location.name} (${nearest.distanceKm} km)`);
      } else {
        selectLocation({
          id: `custom-${lat.toFixed(4)}-${lng.toFixed(4)}`,
          name: `Punto GPS (${lat.toFixed(3)}, ${lng.toFixed(3)})`,
          region: 'GPS',
          commune: 'Ubicación actual',
          regime: customRegime.value === 'estuary' ? 'estuary' : 'inland',
          lat,
          lng,
          tidalPhaseOffsetMin: 0,
          speciesIds: []
        });
      }
    },
    () => setStatus('offline', 'No se pudo obtener GPS (revisa permisos o señal al aire libre).'),
    { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }
  );
}

function registerSw() {
  if (!('serviceWorker' in navigator)) return;
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading) return;
    reloading = true;
    window.location.reload();
  });
  navigator.serviceWorker.register('./sw.js').then((reg) => {
    if (reg.waiting) {
      state.waitingWorker = reg.waiting;
      updateBanner.hidden = false;
    }
    reg.addEventListener('updatefound', () => {
      const nw = reg.installing;
      if (!nw) return;
      nw.addEventListener('statechange', () => {
        if (nw.state === 'installed' && navigator.serviceWorker.controller) {
          state.waitingWorker = nw;
          updateBanner.hidden = false;
        }
      });
    });
  }).catch(() => { /* noop */ });
}

function init() {
  if (navigator.storage && typeof navigator.storage.persist === 'function') {
    navigator.storage.persist().catch(() => {});
  }

  for (const sp of SPECIES) {
    const opt = document.createElement('option');
    opt.value = sp.name;
    speciesDatalist.appendChild(opt);
  }

  chart = createActivityChart(activityChart, (idx) => {
    timeSlider.value = String(idx);
    renderSlot(idx, false);
  });

  mapAdapter = createMapAdapter(mapContainer, {
    fallbackEl: mapFallback,
    fallbackMsgEl: mapFallbackMsg,
    coordsEl: mapCoords,
    gmapsLinkEl: mapGmapsLink,
    onMarkerSelect: (item) => selectLocation(item)
  });
  mapAdapter.onPickLocation(({ lat, lng }) => {
    selectLocation({
      id: `custom-${lat.toFixed(4)}-${lng.toFixed(4)}`,
      name: `Punto mapa (${lat.toFixed(3)}, ${lng.toFixed(3)})`,
      region: 'Mapa',
      commune: 'Punto elegido',
      regime: customRegime.value === 'estuary' ? 'estuary' : 'inland',
      lat,
      lng,
      tidalPhaseOffsetMin: 0,
      speciesIds: []
    });
  });

  btnMenu.addEventListener('click', () => openSidebar(!sidebar.classList.contains('is-open')));
  btnCloseSidebar.addEventListener('click', () => openSidebar(false));
  sidebarBackdrop.addEventListener('click', () => openSidebar(false));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') openSidebar(false); });
  for (const btn of document.querySelectorAll('.nav-btn')) {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  }

  btnContrast.addEventListener('click', () => setContrast(document.documentElement.dataset.contrast !== 'high'));
  btnSwUpdate.addEventListener('click', () => {
    if (state.waitingWorker) state.waitingWorker.postMessage({ type: 'SKIP_WAITING' });
  });
  btnPrefetch.addEventListener('click', handlePrefetch);
  btnGps.addEventListener('click', handleGpsClick);
  btnMapToggle.addEventListener('click', () => toggleMap());

  locationSelect.addEventListener('change', () => {
    const found = getAllLocations().find((l) => l.id === locationSelect.value);
    if (found) selectLocation(found);
  });

  customRegime.addEventListener('change', () => {
    state.location = { ...state.location, regime: customRegime.value === 'estuary' ? 'estuary' : 'inland' };
    saveSessionState({ customLocation: isCustomLocation(state.location) ? state.location : null });
    syncMapQuickLinks(state.location);
    rebuildDay(true);
  });

  btnFavToggle.addEventListener('click', () => {
    if (isFavorite(state.location.id)) {
      state.favorites = removeFavorite(state.location.id);
    } else {
      state.favorites = saveFavorite(state.location);
    }
    syncLocationSelect();
    syncFavButton();
    renderFavorites();
  });

  btnCopyCoords.addEventListener('click', async () => {
    const txt = mapCoords.textContent;
    try { await navigator.clipboard.writeText(txt); btnCopyCoords.textContent = 'Copiado'; }
    catch { btnCopyCoords.textContent = 'Listo'; }
    setTimeout(() => { btnCopyCoords.textContent = 'Copiar'; }, 1600);
  });

  btnDayPrev.addEventListener('click', () => { state.dayKey = shiftDayKey(state.dayKey, -1); rebuildDay(false); });
  btnDayNext.addEventListener('click', () => { state.dayKey = shiftDayKey(state.dayKey, 1); rebuildDay(false); });
  btnDayToday.addEventListener('click', () => { state.dayKey = todayKey; rebuildDay(false); });
  timeSlider.addEventListener('input', () => {
    const idx = Number(timeSlider.value);
    if (chart) chart.setActiveSlot(idx);
    renderSlot(idx, false);
  });
  tideOverride.addEventListener('change', () => {
    state.tideOverride = tideOverride.value;
    rebuildDay(true);
  });

  btnManualApply.addEventListener('click', () => {
    state.manual = normalizeManualConditions({
      tempC: mTemp.value, windKmh: mWind.value, pressureHpa: mPressure.value,
      cloudCoverPct: mClouds.value, rain24h: mRain24.value, rain72h: mRain72.value,
      turbidity: mTurbidity.value, turbidityOverride: true
    });
    state.manualActive = true;
    saveSessionState({ manual: state.manual, manualActive: true });
    setStatus('manual', formatFreshness(null, 'manual'));
    rebuildDay(true);
  });

  btnManualClear.addEventListener('click', () => {
    state.manualActive = false;
    saveSessionState({ manualActive: false });
    refreshWeather(state.location);
  });

  btnImport.addEventListener('click', () => {
    const parsed = parseLocationInput(importInput.value);
    if (!parsed.ok) { importMsg.textContent = parsed.message; return; }
    importMsg.textContent = `Coordenadas importadas (${parsed.lat.toFixed(4)}, ${parsed.lng.toFixed(4)}).`;
    importInput.value = '';
    selectLocation({
      id: `custom-${parsed.lat.toFixed(4)}-${parsed.lng.toFixed(4)}`,
      name: `Punto importado (${parsed.lat.toFixed(3)}, ${parsed.lng.toFixed(3)})`,
      region: 'Importado',
      commune: 'Enlace Google Maps',
      regime: customRegime.value === 'estuary' ? 'estuary' : 'inland',
      lat: parsed.lat,
      lng: parsed.lng,
      tidalPhaseOffsetMin: 0,
      speciesIds: []
    });
  });

  logForm.addEventListener('submit', (e) => {
    e.preventDefault();
    try {
      addLogEntry({
        date: logDate.value, time: logTime.value, place: logPlace.value,
        species: logSpecies.value, count: logCount.value, lure: logLure.value,
        turbidity: logTurbidity.value, score: logScore.value, notes: logNotes.value
      });
      logNotes.value = '';
      logFeedback.textContent = 'Registro guardado.';
      renderLogbook();
      setTimeout(() => { logFeedback.textContent = ''; }, 2400);
    } catch (err) {
      logFeedback.textContent = err.message;
    }
  });

  btnLogCsv.addEventListener('click', () => {
    downloadFile(`mareapesca-bitacora-${todayKey}.csv`, exportLogCsv(loadLogEntries()), 'text/csv;charset=utf-8');
  });
  btnLogJson.addEventListener('click', () => {
    downloadFile(`mareapesca-respaldo-${todayKey}.json`, exportLogJson(loadLogEntries()), 'application/json;charset=utf-8');
  });
  btnLogImport.addEventListener('click', () => logImportFile.click());
  logImportFile.addEventListener('change', async () => {
    const file = logImportFile.files?.[0];
    if (!file) return;
    try {
      const res = importLogJson(await file.text());
      logFeedback.textContent = `Importados ${res.added} registros (${res.total} total).`;
      renderLogbook();
    } catch (err) {
      logFeedback.textContent = err.message;
    }
    logImportFile.value = '';
  });

  window.addEventListener('online', () => {
    if (!state.manualActive && (!state.fetchedAt || Date.now() - state.fetchedAt > 1800000)) {
      refreshWeather(state.location);
    }
  });

  const savedContrast = (() => { try { return localStorage.getItem(CONTRAST_KEY); } catch { return 'normal'; } })();
  setContrast(savedContrast === 'high');

  const sess = loadSessionState();
  if (sess.manual) {
    state.manual = normalizeManualConditions(sess.manual);
    mTemp.value = state.manual.tempC;
    mWind.value = state.manual.windKmh;
    mPressure.value = state.manual.pressureHpa;
    mClouds.value = state.manual.cloudCoverPct;
    mRain24.value = state.manual.rain24h;
    mRain72.value = state.manual.rain72h;
    mTurbidity.value = state.manual.turbidity;
  }
  state.manualActive = Boolean(sess.manualActive);

  let initialLoc = state.location;
  if (sess.customLocation && Number.isFinite(sess.customLocation.lat)) {
    initialLoc = sess.customLocation;
  } else if (sess.locationId) {
    const found = getAllLocations().find((l) => l.id === sess.locationId);
    if (found) initialLoc = found;
  }

  renderFavorites();
  selectLocation(initialLoc);
  if (sess.activeTab && sess.activeTab !== 'fishing') switchTab(sess.activeTab);
  registerSw();
}

init();
