export function createMapAdapter(containerEl, options = {}) {
  let map = null;
  let markersLayer = null;
  let tempMarker = null;
  let pickCallback = null;
  let tileErrors = 0;

  const fallbackEl = options.fallbackEl || null;
  const fallbackMsgEl = options.fallbackMsgEl || null;
  const coordsEl = options.coordsEl || null;
  const gmapsLinkEl = options.gmapsLinkEl || null;

  function updateFallbackCoords(lat, lng, message) {
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    const text = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
    if (coordsEl) coordsEl.textContent = text;
    if (gmapsLinkEl) {
      gmapsLinkEl.href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${lat.toFixed(5)},${lng.toFixed(5)}`)}`;
    }
    if (fallbackMsgEl && message) fallbackMsgEl.textContent = message;
  }

  function showFallback(show) {
    if (fallbackEl) fallbackEl.hidden = !show;
  }

  function buildPopupNode(item) {
    const wrap = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = String(item.name || 'Sector');
    const meta = document.createElement('div');
    meta.textContent = item.regime === 'estuary' ? 'Estuario (con marea)' : 'Río interior (sin marea)';
    const coords = document.createElement('div');
    coords.textContent = `${Number(item.lat).toFixed(4)}, ${Number(item.lng).toFixed(4)}`;
    wrap.appendChild(title);
    wrap.appendChild(meta);
    wrap.appendChild(coords);
    return wrap;
  }

  function placeTemporaryMarker(lat, lng) {
    const lib = globalThis.L;
    if (!lib || !markersLayer) return;
    if (tempMarker && typeof markersLayer.removeLayer === 'function') {
      markersLayer.removeLayer(tempMarker);
    }
    tempMarker = lib.circleMarker([lat, lng], {
      radius: 9,
      color: '#b91c1c',
      weight: 3,
      fillColor: '#f59e0b',
      fillOpacity: 0.9
    });
    if (typeof tempMarker.bindPopup === 'function') {
      tempMarker.bindPopup(buildPopupNode({ name: 'Punto seleccionado', regime: 'inland', lat, lng }));
    }
    markersLayer.addLayer(tempMarker);
  }

  function init(config = {}) {
    const center = Array.isArray(config.center) ? config.center : [-36.95, -72.8];
    const zoom = Number.isFinite(config.zoom) ? config.zoom : 9;
    updateFallbackCoords(center[0], center[1], 'Sin conexión para mosaicos: puedes copiar las coordenadas o abrir Google Maps.');

    const lib = globalThis.L;
    if (!lib || !containerEl) {
      showFallback(true);
      return false;
    }

    if (!map) {
      map = lib.map(containerEl, { zoomControl: true }).setView(center, zoom);
      markersLayer = lib.layerGroup().addTo(map);
      const tiles = lib.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 18,
        attribution: 'Datos cartográficos © OpenStreetMap'
      });
      if (tiles && typeof tiles.on === 'function') {
        tiles.on('tileerror', () => {
          tileErrors += 1;
          if (tileErrors >= 3) showFallback(true);
        });
        tiles.on('tileload', () => {
          tileErrors = 0;
          showFallback(false);
        });
      }
      if (tiles && typeof tiles.addTo === 'function') tiles.addTo(map);
      if (typeof map.on === 'function') {
        map.on('click', (event) => {
          const lat = event?.latlng?.lat;
          const lng = event?.latlng?.lng;
          if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
          placeTemporaryMarker(lat, lng);
          updateFallbackCoords(lat, lng, 'Punto fijado en el mapa.');
          if (pickCallback) pickCallback({ lat, lng });
        });
      }
    }
    showFallback(typeof navigator !== 'undefined' && navigator.onLine === false);
    return true;
  }

  function setMarkers(items = [], activeId = '') {
    const lib = globalThis.L;
    if (!lib || !markersLayer) return;
    markersLayer.clearLayers();
    tempMarker = null;

    for (const item of items) {
      const isActive = item.id === activeId;
      const marker = lib.circleMarker([item.lat, item.lng], {
        radius: isActive ? 10 : 7,
        color: isActive ? '#0b2230' : '#0b6e87',
        weight: isActive ? 3 : 2,
        fillColor: item.regime === 'estuary' ? '#0b6e87' : '#0f766e',
        fillOpacity: 0.9
      });
      if (typeof marker.bindPopup === 'function') {
        marker.bindPopup(buildPopupNode(item));
      }
      if (typeof marker.on === 'function' && options.onMarkerSelect) {
        marker.on('click', () => options.onMarkerSelect(item));
      }
      markersLayer.addLayer(marker);
    }
  }

  function focusPoint(lat, lng, focusOpts = {}) {
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    updateFallbackCoords(lat, lng, focusOpts.message || 'Coordenadas del sector activo.');
    if (focusOpts.temporary) placeTemporaryMarker(lat, lng);
    if (map && typeof map.setView === 'function') {
      map.setView([lat, lng], focusOpts.zoom || 12);
    }
  }

  function onPickLocation(cb) {
    pickCallback = typeof cb === 'function' ? cb : null;
  }

  return { init, setMarkers, focusPoint, onPickLocation };
}