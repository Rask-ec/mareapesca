# MareaPesca v2 — Especificación y reglas para Gemini CLI

PWA estática (HTML5, CSS3, ES Modules nativos, sin frameworks ni bundler) para estimar actividad pesquera (0–100%) en ríos y desembocaduras de Biobío y Ñuble, Chile.

## Estructura objetivo
- Raíz: `index.html`, `styles.css`, `manifest.json`, `sw.js`, `icon.svg`
- `js/`: `rivers-data.js`, `engine.js`, `chart.js`, `services.js`, `map-adapter.js`, `app.js`
- `tests/`: pruebas con `node:test` y `node:assert/strict` (sin dependencias npm)
- `vendor/leaflet/`: ya descargado (`leaflet.js`, `leaflet.css`, `LICENSE`)

## Reglas obligatorias
- **Offline-first sin CDN para el SDK:** cargar Leaflet 1.9.4 desde `./vendor/leaflet/leaflet.css` y `./vendor/leaflet/leaflet.js`. Prohibido referenciar `unpkg.com`. Permitir cargar el SDK local incluso sin conexión para dibujar marcadores y mostrar aviso de mosaicos sin señal.
- **Mapa desacoplado (`MapAdapter`):** solo `js/map-adapter.js` puede referenciar `L.`. Exponer exactamente `init`, `setMarkers`, `focusPoint` y `onPickLocation`. Usar `L.circleMarker` (sin PNG externos) y popups construidos con DOM + `textContent`. Guardar el marcador temporal dentro de `markersLayer` para que no quede huérfano al cambiar de río. Degradar con coordenadas copiables y enlace a Google Maps si fallan los mosaicos.
- **Motor dual:**
  - *Estuarios* (`estuary`): incluyen marea armónica de referencia con aviso de que no reemplaza tablas oficiales de SHOA.
  - *Ríos interiores* (`inland`): sin marea (`tideOverride` no debe alterar el cálculo); mostrar estado fluvial según lluvia acumulada de 24 h y 72 h y turbidez.
  - Incluir sectores reales de Biobío y Ñuble (como Desembocadura Río Biobío, Río Biobío — Gomero, Alto Biobío — Sector Ralco, Desembocadura Río Lebu y sectores de Ñuble como San Fabián de Alico), cada uno con `speciesIds` propios (con fallback por régimen para puntos GPS/personalizados).
- **Open-Meteo y respaldo manual:** usar `pressure_msl` (no presión superficial por altitud), `past_days=3`, `forecast_days=14`, timeout con `AbortController` (8 s), orden cronológico antes de acumular lluvia 24/72 h (escala UTC lineal para tolerar DST) y caché en `localStorage` podada a los 12 sectores más recientes. Incluir formulario manual con viento, presión, nubosidad, temperatura, lluvia 24 h, lluvia 72 h (`>= rain24h`) y turbidez.
- **Gráfico SVG de 24 h:** 96 tramos de 15 min, separación entre `renderCurve()` y `setActiveSlot()`, bandas de ventana óptima (>= 68%), arrastre táctil/ratón y texto legible en móviles de 360 px.
- **Google Maps, favoritos y GPS:**
  - Importador de coordenadas y URLs largas de Google Maps (priorizar pin `!3d!4d`, parámetros `query`/`q`/`ll`/`destination`, `@lat,lng`, rutas `/search/` y `/place/`). Detectar enlaces cortos (`maps.app.goo.gl`, `goo.gl/maps`) y guiar sin intentar expandirlos.
  - Favoritos en `localStorage` renderizados siempre con `textContent` (prevención XSS).
  - GPS solo bajo demanda al pulsar botón (nunca al iniciar), validando contexto seguro (`https:` o `localhost`), calculando sector más cercano con Haversine y sincronizando `customRegime` si el usuario cambia el régimen de un punto temporal/GPS.
  - Nunca incluir API keys ni secretos en el proyecto.
- **Accesibilidad y móvil:** targets táctiles >= 44 px, modo alto contraste para sol directo, `optgroup` creados/removidos dinámicamente (compatibilidad Safari/iOS), recálculo al cruzar medianoche (`visibilitychange` / `focus`), reutilización de nodos DOM al mover el slider de hora.
- **PWA (`sw.js`):** precachear solo archivos locales + `./vendor/leaflet/` en `SHELL_CACHE = 'mareapesca-shell-v2.0.2'`, omitir `sw.js`, `api.open-meteo.com` y `tile.openstreetmap.org`, y actualizar mediante banner controlado (`SKIP_WAITING`).

## Comandos en Windows PowerShell
- Pruebas: `node --test (Get-ChildItem tests\*.test.mjs).FullName`
- Servidor local: `npx serve .`
