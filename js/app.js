import { RIVERS, getSpeciesForLocation } from './rivers-data.js';
import {
  getChileDayKey,
  getChileOffsetHours,
  shiftDayKey,
  buildDaySeries,
  buildFiveDayForecast
} from './engine.js';
import { createActivityChart } from './chart.js';
import {
  normalizeManualConditions,
  fetchWeatherWithFallback,
  parseLocationInput,
  findNearestLocation,
  loadFavorites,
  saveFavorite,
  removeFavorite
} from './services.js';
import { createMapAdapter } from './map-adapter.js';

const CONTRAST_KEY = 'mareapesca_contrast_v2';

const state = {
  todayKey: getChileDayKey(),
  dayOffset: 0,
  slotIndex: 28,
  activeLocation: RIVERS[1],
  customLocation: null,
  favorites: loadFavorites(),
  hourlyRows: [],
  meteoSource: 'loading',
  tideOverride: 'auto',
  useManualOnly: false,
  manual: normalizeManualConditions({}),
  daySeries: null,
  waitingWorker: null
};

const dom = {
  btnContrast: document.getElementById('btn-contrast'),
  updateBanner: document.getElementById('update-banner'),
  btnUpdateSw: document.getElementById('btn-update-sw'),
  btnDismissSw: document.getElementById('btn-dismiss-sw'),
  statusBanner: document.getElementById('status-banner'),
  locationSelect: document.getElementById('location-select'),
  btnFavToggle: document.getElementById('btn-fav-toggle'),
  btnGps: document.getElementById('btn-gps'),
  btnRefreshMeteo: document.getElementById('btn-refresh-meteo'),
  customRegimeWrap: document.getElementById('custom-regime-wrap'),
  customRegimeSelect: document.getElementById('custom-regime-select'),
  locationMeta: document.getElementById('location-meta'),
  meteoSourceLabel: document.getElementById('meteo-source-label'),
  importForm: document.getElementById('import-form'),
  importInput: document.getElementById('import-input'),
  importMsg: document.getElementById('import-msg'),
  favList: document.getElementById('fav-list'),
  btnPrevDay: document.getElementById('btn-prev-day'),
  btnNextDay: document.getElementById('btn-next-day'),
  btnToday: document.getElementById('btn-today'),
  dayLabel: document.getElementById('day-label'),
  scoreValue: document.getElementById('score-value'),
  scoreBadge: document.getElementById('score-badge'),
  slotTime: document.getElementById('slot-time'),
  tideStatus: document.getElementById('tide-status'),
  riverStatus: document.getElementById('river-status'),
  tideOverrideWrap: document.getElementById('tide-override-wrap'),
  tideOverrideSelect: document.getElementById('tide-override-select'),
  shoaNote: document.getElementById('shoa-note'),
  warningsList: document.getElementById('warnings-list'),
  chartSvg: document.getElementById('activity-chart'),
  slotSlider: document.getElementById('slot-slider'),
  windowsList: document.getElementById('windows-list'),
  factorsList: document.getElementById('factors-list'),
  mapContainer: document.getElementById('map-container'),
  mapFallback: document.getElementById('map-fallback'),
  mapCoords: document.getElementById('map-coords'),
  btnCopyCoords: document.getElementById('btn-copy-coords'),
  mapGmapsLink: document.getElementById('map-gmaps-link'),
  manualForm: document.getElementById('manual-form'),
  manualWind: document.getElementById('manual-wind'),
  manualPressure: document.getElementById('manual-pressure'),
  manualCloud: document.getElementById('manual-cloud'),
  manualTemp: document.getElementById('manual-temp'),
  manualRain24: document.getElementById('manual-rain24'),
  manualRain72: document.getElementById('manual-rain72'),
  manualTurbidity: document.getElementById('manual-turbidity'),
  btnManualClear: document.getElementById('btn-manual-clear'),
  manualNote: document.getElementById('manual-note'),
  forecastList: document.getElementById('forecast-list'),
  speciesList: document.getElementById('species-list')
};

const factorNodes = [];

const chart = createActivityChart(dom.chartSvg, (idx) => {
  state.slotIndex = idx;
  dom.slotSlider.value = String(idx);
  updateActiveSlotUI();
});

const mapAdapter = createMapAdapter(dom.mapContainer, {
  fallbackEl: dom.mapFallback,
  coordsEl: dom.mapCoords,
  gmapsLinkEl: dom.mapGmapsLink,
  onMarkerSelect: (item) => {
    selectLocation(item);
  }
});

function currentDayKey() {
  return shiftDayKey(state.todayKey, state.dayOffset);
}

function getAllSelectableLocations() {
  const list = [...RIVERS, ...state.favorites];
  if (state.customLocation) list.push(state.customLocation);
  return list;
}

function buildFactorPool() {
  dom.factorsList.replaceChildren();
  factorNodes.length = 0;
  for (let i = 0; i < 5; i += 1) {
    const row = document.createElement('div');
    row.className = 'factor-row';
    const head = document.createElement('div');
    head.className = 'factor-head';
    const title = document.createElement('span');
    const detail = document.createElement('strong');
    head.append(title, detail);
    const track = document.createElement('div');
    track.className = 'factor-track';
    const fill = document.createElement('div');
    fill.className = 'factor-fill';
    track.appendChild(fill);
    row.append(head, track);
    dom.factorsList.appendChild(row);
    factorNodes.push({ title, detail, fill });
  }
}

function rebuildLocationSelect() {
  const groups = [];
  const biobio = document.createElement('optgroup');
  biobio.label = 'Región del Biobío';
  const nuble = document.createElement('optgroup');
  nuble.label = 'Región de Ñuble';

  for (const r of RIVERS) {
    const opt = document.createElement('option');
    opt.value = r.id;
    opt.textContent = r.name;
    if (r.region === 'Ñuble') nuble.appendChild(opt);
    else biobio.appendChild(opt);
  }
  groups.push(biobio, nuble);

  if (state.favorites.length > 0) {
    const favGroup = document.createElement('optgroup');
    favGroup.label = 'Favoritos';
    for (const f of state.favorites) {
      const opt = document.createElement('option');
      opt.value = f.id;
      opt.textContent = f.name;
      favGroup.appendChild(opt);
    }
    groups.push(favGroup);
  }

  if (state.customLocation) {
    const customGroup = document.createElement('optgroup');
    customGroup.label = 'Punto actual';
    const opt = document.createElement('option');
    opt.value = state.customLocation.id;
    opt.textContent = state.customLocation.name;
    customGroup.appendChild(opt);
    groups.push(customGroup);
  }

  dom.locationSelect.replaceChildren(...groups);
  dom.locationSelect.value = state.activeLocation.id;
}

function renderFavoritesList() {
  dom.favList.replaceChildren();
  if (state.favorites.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'meta-text';
    empty.textContent = 'Aún no has guardado favoritos.';
    dom.favList.appendChild(empty);
    return;
  }
  for (const fav of state.favorites) {
    const li = document.createElement('li');
    li.className = 'fav-item';
    const btnLoad = document.createElement('button');
    btnLoad.type = 'button';
    btnLoad.className = 'fav-item-name';
    btnLoad.textContent = `${fav.name} (${fav.regime === 'estuary' ? 'Estuario' : 'Interior'})`;
    btnLoad.addEventListener('click', () => selectLocation(fav));

    const btnDel = document.createElement('button');
    btnDel.type = 'button';
    btnDel.className = 'btn btn-outline';
    btnDel.textContent = 'Quitar';
    btnDel.addEventListener('click', () => {
      state.favorites = removeFavorite(fav.id);
      if (state.activeLocation.id === fav.id) state.activeLocation = RIVERS[1];
      rebuildLocationSelect();
      renderFavoritesList();
      updateFavButton();
      mapAdapter.setMarkers(getAllSelectableLocations(), state.activeLocation.id);
    });

    li.append(btnLoad, btnDel);
    dom.favList.appendChild(li);
  }
}

function updateFavButton() {
  const isFav = state.favorites.some((f) => f.id === state.activeLocation.id);
  dom.btnFavToggle.setAttribute('aria-pressed', String(isFav));
  dom.btnFavToggle.textContent = isFav ? 'Guardado' : 'Guardar';
}
function renderSpecies() {
  dom.speciesList.replaceChildren();
  const list = getSpeciesForLocation(state.activeLocation);
  for (const s of list) {
    const li = document.createElement('li');
    li.className = 'species-item';
    const title = document.createElement('strong');
    title.textContent = s.name;
    const sci = document.createElement('div');
    sci.className = 'species-sci';
    sci.textContent = s.scientificName;
    const tip = document.createElement('p');
    tip.className = 'meta-text';
    tip.textContent = s.tip;
    li.append(title, sci, tip);
    dom.speciesList.appendChild(li);
  }
}

function updateStatusBanner() {
  if (state.useManualOnly) {
    dom.statusBanner.textContent = 'Modo respaldo manual activo: usando tus parámetros ingresados.';
  } else if (state.meteoSource === 'api') {
    dom.statusBanner.textContent = 'Pronóstico Open-Meteo actualizado y guardado para uso offline.';
  } else if (state.meteoSource === 'cache') {
    dom.statusBanner.textContent = 'Sin señal o API no disponible: mostrando último pronóstico guardado.';
  } else {
    dom.statusBanner.textContent = 'Sin datos de API ni caché: activa y ajusta el Modo respaldo manual.';
  }
  dom.meteoSourceLabel.textContent = `Fuente climática: ${state.useManualOnly ? 'manual' : state.meteoSource}`;
}

function updateActiveSlotUI() {
  const slot = state.daySeries?.slots?.[state.slotIndex];
  if (!slot) return;

  dom.scoreValue.textContent = String(slot.score);
  dom.scoreBadge.textContent = slot.label;
  dom.scoreBadge.className = `badge ${slot.score >= 68 ? 'badge-optima' : slot.score >= 40 ? 'badge-media' : 'badge-baja'}`;
  dom.slotTime.textContent = slot.timeLabel;

  if (slot.regime === 'estuary' && slot.tide) {
    dom.tideStatus.textContent = `Marea: ${slot.tide.phase} (${slot.tide.heightM} m${slot.tide.overridden ? ', manual' : ', ref.'})`;
  } else {
    dom.tideStatus.textContent = 'Río interior sin marea (regulado por caudal, luz y presión).';
  }
  dom.riverStatus.textContent = `Estado fluvial: ${slot.riverState.status} · Lluvia 24/72 h: ${slot.riverState.rain24h}/${slot.riverState.rain72h} mm · ${slot.riverState.turbidity}`;

  dom.warningsList.replaceChildren();
  for (const w of slot.warnings) {
    const li = document.createElement('li');
    li.textContent = w;
    dom.warningsList.appendChild(li);
  }

  for (let i = 0; i < factorNodes.length; i += 1) {
    const f = slot.factors[i];
    if (!f) continue;
    factorNodes[i].title.textContent = f.label;
    factorNodes[i].detail.textContent = `${f.score}% · ${f.detail}`;
    factorNodes[i].fill.style.width = `${f.score}%`;
  }

  chart.setActiveSlot(state.slotIndex);
}

function renderWindows() {
  dom.windowsList.replaceChildren();
  const wins = state.daySeries?.optimalWindows || [];
  if (wins.length === 0) {
    const span = document.createElement('span');
    span.className = 'meta-text';
    span.textContent = 'Sin tramos ≥ 68% para este día.';
    dom.windowsList.appendChild(span);
    return;
  }
  for (const w of wins) {
    const pill = document.createElement('span');
    pill.className = 'pill';
    pill.textContent = `${w.startLabel}–${w.endLabel} (máx. ${w.peakScore}%)`;
    dom.windowsList.appendChild(pill);
  }
}

function formatDayDisplay(dayKey) {
  const [y, m, d] = dayKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  const label = new Intl.DateTimeFormat('es-CL', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'America/Santiago'
  }).format(dt);
  return dayKey === state.todayKey ? `Hoy · ${label}` : label;
}

function renderForecast() {
  dom.forecastList.replaceChildren();
  const rows = state.useManualOnly ? [] : state.hourlyRows;
  const tzOffset = getChileOffsetHours(state.todayKey);
  const forecast = buildFiveDayForecast(state.todayKey, tzOffset, state.activeLocation, rows, state.manual, state.tideOverride);
  forecast.forEach((d, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'forecast-card';
    if (idx === state.dayOffset) btn.setAttribute('aria-current', 'date');
    const title = document.createElement('div');
    title.textContent = formatDayDisplay(d.dayKey);
    const score = document.createElement('div');
    score.className = 'forecast-score';
    score.textContent = `${d.peakScore}%`;
    const meta = document.createElement('div');
    meta.className = 'meta-text';
    meta.textContent = d.bestWindow ? `Mejor: ${d.bestWindow.startLabel}` : `Prom. ${d.avgScore}%`;
    btn.append(title, score, meta);
    btn.addEventListener('click', () => {
      state.dayOffset = idx;
      recomputeDay();
    });
    dom.forecastList.appendChild(btn);
  });
}

function recomputeDay() {
  const dayKey = currentDayKey();
  const tzOffset = getChileOffsetHours(dayKey);
  const rows = state.useManualOnly ? [] : state.hourlyRows;
  const isEstuary = state.activeLocation.regime === 'estuary';

  dom.dayLabel.textContent = formatDayDisplay(dayKey);
  dom.btnPrevDay.disabled = state.dayOffset <= 0;
  dom.btnNextDay.disabled = state.dayOffset >= 13;
  dom.tideOverrideWrap.hidden = !isEstuary;
  dom.shoaNote.hidden = !isEstuary;

  const isCustom = Boolean(state.customLocation && state.activeLocation.id === state.customLocation.id);
  dom.customRegimeWrap.hidden = !isCustom;
  if (isCustom) dom.customRegimeSelect.value = state.customLocation.regime;

  dom.locationMeta.textContent = `${state.activeLocation.region} · ${isEstuary ? 'Estuario (con marea)' : 'Río interior (sin marea)'} · ${state.activeLocation.lat.toFixed(4)}, ${state.activeLocation.lng.toFixed(4)}`;

  state.daySeries = buildDaySeries(dayKey, tzOffset, state.activeLocation, rows, state.manual, state.tideOverride);
  chart.renderCurve(state.daySeries, state.slotIndex);
  renderWindows();
  updateActiveSlotUI();
  renderForecast();
  updateStatusBanner();
}

async function refreshMeteo() {
  state.meteoSource = 'loading';
  dom.statusBanner.textContent = 'Actualizando pronóstico desde Open-Meteo…';
  const result = await fetchWeatherWithFallback(state.activeLocation);
  state.hourlyRows = result.hourlyRows;
  state.meteoSource = result.source;
  recomputeDay();
}

async function selectLocation(loc) {
  state.activeLocation = loc;
  const isRiverOrFav = RIVERS.some((r) => r.id === loc.id) || state.favorites.some((f) => f.id === loc.id);
  if (isRiverOrFav) state.customLocation = null;
  rebuildLocationSelect();
  updateFavButton();
  renderSpecies();
  mapAdapter.setMarkers(getAllSelectableLocations(), loc.id);
  mapAdapter.focusPoint(loc.lat, loc.lng, { zoom: 12, temporary: !isRiverOrFav });
  await refreshMeteo();
}

function setCustomPoint(lat, lng, label) {
  const nearest = findNearestLocation(lat, lng, RIVERS);
  const customRegime = dom.customRegimeSelect.value === 'estuary' ? 'estuary' : (nearest?.location?.regime || 'inland');
  const loc = {
    id: `custom-${lat.toFixed(4)}-${lng.toFixed(4)}`,
    name: label || `Punto (${lat.toFixed(3)}, ${lng.toFixed(3)})`,
    region: nearest?.location?.region || 'Personalizado',
    regime: customRegime,
    lat,
    lng,
    tidalPhaseOffsetMin: nearest?.location?.tidalPhaseOffsetMin || 0,
    speciesIds: []
  };
  state.customLocation = loc;
  dom.customRegimeSelect.value = customRegime;
  state.activeLocation = loc;
  rebuildLocationSelect();
  updateFavButton();
  renderSpecies();
  mapAdapter.focusPoint(lat, lng, { zoom: 12, temporary: true, message: nearest ? `Cercano a ${nearest.location.name} (${nearest.distanceKm} km).` : 'Punto personalizado.' });
  refreshMeteo();
  return nearest;
}

async function handleGpsClick() {
  const isLocal = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  if (!window.isSecureContext && !isLocal) {
    dom.importMsg.textContent = 'GPS requiere HTTPS o localhost.';
    return;
  }
  if (!navigator.geolocation) {
    dom.importMsg.textContent = 'Geolocalización no disponible en este navegador.';
    return;
  }
  dom.importMsg.textContent = 'Solicitando ubicación GPS…';
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const { latitude, longitude } = pos.coords;
      const nearest = setCustomPoint(latitude, longitude, 'Mi ubicación GPS');
      dom.importMsg.textContent = nearest
        ? `GPS fijado. Sector más cercano: ${nearest.location.name} (${nearest.distanceKm} km).`
        : 'GPS fijado correctamente.';
    },
    () => {
      dom.importMsg.textContent = 'No se pudo obtener ubicación GPS (revisa permisos).';
    },
    { enableHighAccuracy: false, timeout: 8000 }
  );
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register('./sw.js').then((reg) => {
    if (reg.waiting) {
      state.waitingWorker = reg.waiting;
      dom.updateBanner.hidden = false;
    }
    reg.addEventListener('updatefound', () => {
      const installing = reg.installing;
      if (!installing) return;
      installing.addEventListener('statechange', () => {
        if (installing.state === 'installed' && navigator.serviceWorker.controller) {
          state.waitingWorker = installing;
          dom.updateBanner.hidden = false;
        }
      });
    });
  }).catch(() => {});

  let refreshing = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (refreshing) return;
    refreshing = true;
    location.reload();
  });
}

function applyContrast(high) {
  document.documentElement.dataset.contrast = high ? 'high' : 'normal';
  dom.btnContrast.setAttribute('aria-pressed', String(high));
  try { localStorage.setItem(CONTRAST_KEY, high ? 'high' : 'normal'); } catch { /* noop */ }
  if (state.daySeries) chart.renderCurve(state.daySeries, state.slotIndex);
}

function checkMidnightRollover() {
  const nowKey = getChileDayKey();
  if (nowKey !== state.todayKey) {
    state.todayKey = nowKey;
    recomputeDay();
  }
}

function init() {
  buildFactorPool();
  const savedContrast = (() => { try { return localStorage.getItem(CONTRAST_KEY) === 'high'; } catch { return false; } })();
  if (savedContrast) applyContrast(true);

  const now = new Date();
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'America/Santiago',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).formatToParts(now);
  const hh = Number(parts.find((p) => p.type === 'hour')?.value || 7);
  const mm = Number(parts.find((p) => p.type === 'minute')?.value || 0);
  state.slotIndex = Math.min(95, hh * 4 + Math.floor(mm / 15));
  dom.slotSlider.value = String(state.slotIndex);

  dom.btnContrast.addEventListener('click', () => applyContrast(document.documentElement.dataset.contrast !== 'high'));
  dom.btnUpdateSw.addEventListener('click', () => {
    if (state.waitingWorker) state.waitingWorker.postMessage({ type: 'SKIP_WAITING' });
  });
  dom.btnDismissSw.addEventListener('click', () => { dom.updateBanner.hidden = true; });

  dom.locationSelect.addEventListener('change', () => {
    const found = getAllSelectableLocations().find((l) => l.id === dom.locationSelect.value);
    if (found) selectLocation(found);
  });
  dom.btnGps.addEventListener('click', handleGpsClick);
  dom.btnRefreshMeteo.addEventListener('click', () => {
    state.useManualOnly = false;
    refreshMeteo();
  });

  dom.customRegimeSelect.addEventListener('change', () => {
    const nextRegime = dom.customRegimeSelect.value === 'estuary' ? 'estuary' : 'inland';
    if (state.customLocation) {
      state.customLocation.regime = nextRegime;
      state.activeLocation = state.customLocation;
      renderSpecies();
      recomputeDay();
    }
  });

  dom.btnFavToggle.addEventListener('click', () => {
    const existing = state.favorites.some((f) => f.id === state.activeLocation.id);
    if (existing) {
      state.favorites = removeFavorite(state.activeLocation.id);
    } else {
      state.favorites = saveFavorite(state.activeLocation);
    }
    rebuildLocationSelect();
    renderFavoritesList();
    updateFavButton();
    mapAdapter.setMarkers(getAllSelectableLocations(), state.activeLocation.id);
  });

  dom.importForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const res = parseLocationInput(dom.importInput.value);
    if (!res.ok) {
      dom.importMsg.textContent = res.message;
      return;
    }
    const nearest = setCustomPoint(res.lat, res.lng);
    dom.importMsg.textContent = nearest
      ? `Punto fijado (${res.lat.toFixed(4)}, ${res.lng.toFixed(4)}). Más cercano: ${nearest.location.name} (${nearest.distanceKm} km).`
      : `Punto fijado (${res.lat.toFixed(4)}, ${res.lng.toFixed(4)}).`;
  });

  dom.btnPrevDay.addEventListener('click', () => {
    if (state.dayOffset > 0) { state.dayOffset -= 1; recomputeDay(); }
  });
  dom.btnNextDay.addEventListener('click', () => {
    if (state.dayOffset < 13) { state.dayOffset += 1; recomputeDay(); }
  });
  dom.btnToday.addEventListener('click', () => { state.dayOffset = 0; recomputeDay(); });

  dom.slotSlider.addEventListener('input', () => {
    state.slotIndex = Number(dom.slotSlider.value);
    updateActiveSlotUI();
  });
  dom.tideOverrideSelect.addEventListener('change', () => {
    state.tideOverride = dom.tideOverrideSelect.value;
    recomputeDay();
  });

  dom.manualForm.addEventListener('submit', (e) => {
    e.preventDefault();
    state.manual = normalizeManualConditions({
      windKmh: dom.manualWind.value,
      pressureHpa: dom.manualPressure.value,
      cloudCoverPct: dom.manualCloud.value,
      tempC: dom.manualTemp.value,
      rain24h: dom.manualRain24.value,
      rain72h: dom.manualRain72.value,
      turbidity: dom.manualTurbidity.value,
      turbidityOverride: true
    });
    dom.manualRain72.value = String(state.manual.rain72h);
    state.useManualOnly = true;
    dom.manualNote.textContent = `Aplicado (lluvia 24/72 h ajustada a ${state.manual.rain24h}/${state.manual.rain72h} mm).`;
    recomputeDay();
  });

  dom.btnManualClear.addEventListener('click', () => {
    state.useManualOnly = false;
    state.manual.turbidityOverride = false;
    dom.manualNote.textContent = 'Volviendo a datos de Open-Meteo / caché.';
    recomputeDay();
  });

  dom.btnCopyCoords.addEventListener('click', async () => {
    const txt = dom.mapCoords.textContent;
    try {
      await navigator.clipboard.writeText(txt);
      dom.btnCopyCoords.textContent = 'Copiado';
      setTimeout(() => { dom.btnCopyCoords.textContent = 'Copiar coords'; }, 1500);
    } catch {
      dom.btnCopyCoords.textContent = 'Selecciona y copia';
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') checkMidnightRollover();
  });
  window.addEventListener('focus', checkMidnightRollover);

  mapAdapter.onPickLocation(({ lat, lng }) => {
    setCustomPoint(lat, lng, `Mapa (${lat.toFixed(3)}, ${lng.toFixed(3)})`);
  });
  mapAdapter.init({ center: [state.activeLocation.lat, state.activeLocation.lng], zoom: 9 });
  mapAdapter.setMarkers(getAllSelectableLocations(), state.activeLocation.id);

  rebuildLocationSelect();
  renderFavoritesList();
  updateFavButton();
  renderSpecies();
  refreshMeteo();
  registerServiceWorker();
}

init();
