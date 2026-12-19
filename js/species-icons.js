const SVG_NS = 'http://www.w3.org/2000/svg';

export const SPECIES_ART = {
  'trucha-arcoiris': {
    dorsal: '#2f5d62',
    bellyColor: '#e8eef2',
    finColor: '#4c7579',
    fins: [
      'M32 14 L42 7 L46 15 Z',
      'M53 16 L58 12 L59 18 Z',
      'M26 30 L34 37 L38 30 Z',
      'M48 30 L55 36 L58 29 Z'
    ],
    body: 'M8 24 C18 11 43 11 59 19 L73 11 L69 24 L73 37 L59 29 C43 37 18 37 8 24 Z',
    belly: 'M10 25 C22 23 44 23 59 25 C44 35 20 35 10 25 Z',
    gill: 'M21 17 C24 21 24 27 21 31',
    marks: [
      { type: 'path', d: 'M18 24 Q38 22 58 24', stroke: '#b84757', width: '3.2', cls: 'fish-mark-accent' },
      { type: 'circle', cx: 30, cy: 18, r: 1.2, fill: '#1d2c36', cls: 'fish-mark-dark' },
      { type: 'circle', cx: 37, cy: 17, r: 1.2, fill: '#1d2c36', cls: 'fish-mark-dark' },
      { type: 'circle', cx: 45, cy: 18, r: 1.2, fill: '#1d2c36', cls: 'fish-mark-dark' },
      { type: 'circle', cx: 52, cy: 20, r: 1.1, fill: '#1d2c36', cls: 'fish-mark-dark' },
      { type: 'circle', cx: 65, cy: 20, r: 1.1, fill: '#1d2c36', cls: 'fish-mark-dark' },
      { type: 'circle', cx: 66, cy: 28, r: 1.1, fill: '#1d2c36', cls: 'fish-mark-dark' }
    ],
    eyes: [[16, 22]]
  },
  'trucha-cafe': {
    dorsal: '#5b562e',
    bellyColor: '#c4a259',
    finColor: '#766b3c',
    fins: [
      'M32 14 L42 7 L46 15 Z',
      'M53 16 L58 12 L59 18 Z',
      'M26 30 L34 37 L38 30 Z',
      'M48 30 L55 36 L58 29 Z'
    ],
    body: 'M8 24 C18 12 43 12 59 19 L73 13 L70 24 L73 35 L59 29 C43 36 18 36 8 24 Z',
    belly: 'M10 25 C23 22 44 22 59 25 C44 34 20 34 10 25 Z',
    gill: 'M21 17 C24 21 24 27 21 31',
    marks: [
      { type: 'circle', cx: 29, cy: 19, r: 1.5, fill: '#1d2c36', cls: 'fish-mark-dark' },
      { type: 'circle', cx: 36, cy: 18, r: 1.5, fill: '#1d2c36', cls: 'fish-mark-dark' },
      { type: 'circle', cx: 43, cy: 20, r: 1.5, fill: '#1d2c36', cls: 'fish-mark-dark' },
      { type: 'circle', cx: 50, cy: 19, r: 1.4, fill: '#1d2c36', cls: 'fish-mark-dark' },
      { type: 'circle', cx: 33, cy: 24, r: 1.5, fill: '#9e3418', cls: 'fish-mark-accent' },
      { type: 'circle', cx: 41, cy: 25, r: 1.5, fill: '#9e3418', cls: 'fish-mark-accent' },
      { type: 'circle', cx: 49, cy: 25, r: 1.4, fill: '#9e3418', cls: 'fish-mark-accent' }
    ],
    eyes: [[16, 22]]
  },
  pejerrey: {
    dorsal: '#46687a',
    bellyColor: '#f4f7f9',
    finColor: '#8ba3b0',
    fins: [
      'M36 16 L42 11 L45 16 Z',
      'M49 17 L55 12 L57 18 Z',
      'M32 29 L38 34 L41 29 Z',
      'M49 29 L56 34 L58 28 Z'
    ],
    body: 'M6 24 C19 15 46 15 61 20 L74 13 L69 24 L74 35 L61 28 C46 33 19 33 6 24 Z',
    belly: 'M8 24 C21 22 46 22 61 24 C46 31 20 31 8 24 Z',
    gill: 'M20 19 C22 22 22 26 20 29',
    marks: [
      { type: 'path', d: 'M18 23.5 L61 23.5', stroke: '#6f91a6', width: '2.8', cls: 'fish-mark-accent' }
    ],
    eyes: [[14, 22]]
  },
  carpa: {
    dorsal: '#6c532e',
    bellyColor: '#bc8f48',
    finColor: '#9c4a2b',
    fins: [
      'M28 13 Q42 6 55 17 L55 19 L28 16 Z',
      'M26 32 L34 40 L39 33 Z',
      'M49 32 L56 39 L59 30 Z'
    ],
    body: 'M8 26 C18 9 43 8 60 20 L74 12 L69 25 L74 38 L60 29 C44 39 19 39 8 26 Z',
    belly: 'M10 26 C24 22 45 22 60 25 C44 37 21 37 10 26 Z',
    gill: 'M21 17 C25 22 25 29 21 33',
    marks: [
      { type: 'path', d: 'M9 28 L5 32 M12 29 L9 34', stroke: '#1d2c36', width: '1.6', cls: 'fish-mark-dark' },
      { type: 'path', d: 'M60 20 L74 12 L69 25 L74 38 L60 29 Z', fill: '#9c4a2b', stroke: '#1d2c36', width: '1.5', cls: 'fish-mark-accent' }
    ],
    eyes: [[16, 22]]
  },
  bagre: {
    dorsal: '#464b4a',
    bellyColor: '#c8c3b3',
    finColor: '#5c6260',
    fins: [
      'M34 17 L41 11 L45 18 Z',
      'M25 29 L33 35 L36 29 Z',
      'M48 29 L56 34 L59 28 Z'
    ],
    body: 'M11 24 C21 16 44 16 61 20 L73 16 L71 24 L73 32 L61 28 C44 32 21 32 11 24 Z',
    belly: 'M13 25 C25 24 46 24 61 26 C45 31 23 31 13 25 Z',
    gill: 'M23 19 C25 22 25 26 23 29',
    marks: [
      { type: 'path', d: 'M12 22 C7 18 4 14 3 12 M11 25 C6 27 4 31 3 34 M13 27 C9 30 7 34 7 37', stroke: '#1d2c36', width: '1.6', cls: 'fish-mark-dark' }
    ],
    eyes: [[17, 22]]
  },
  robalo: {
    dorsal: '#35536b',
    bellyColor: '#edf2f5',
    finColor: '#7a8f9c',
    fins: [
      'M28 14 L38 7 L43 15 Z',
      'M45 15 L54 10 L57 18 Z',
      'M26 30 L34 37 L38 30 Z',
      'M48 30 L56 36 L58 29 Z'
    ],
    body: 'M7 24 C19 12 45 12 60 19 L74 11 L69 24 L74 37 L60 29 C45 36 19 36 7 24 Z',
    belly: 'M9 24 C22 22 45 22 60 24 C45 34 20 34 9 24 Z',
    gill: 'M21 17 C24 21 24 27 21 31',
    marks: [
      { type: 'path', d: 'M22 22 Q41 20 60 23', stroke: '#1d2c36', width: '1.5', cls: 'fish-mark-dark' }
    ],
    eyes: [[15, 22]]
  },
  corvina: {
    dorsal: '#4b5d69',
    bellyColor: '#ddd8c8',
    finColor: '#75828a',
    fins: [
      'M25 14 Q41 6 57 17 L57 19 L25 16 Z',
      'M26 31 L34 38 L39 31 Z',
      'M49 30 L56 36 L59 29 Z'
    ],
    body: 'M7 26 C18 10 44 10 60 19 L74 12 L70 24 L74 36 L60 28 C44 37 19 37 7 26 Z',
    belly: 'M9 26 C23 22 45 22 60 24 C44 35 20 35 9 26 Z',
    gill: 'M21 17 C24 22 24 28 21 32',
    marks: [
      { type: 'path', d: 'M22 22 Q41 18 60 23', stroke: '#7d6b52', width: '1.8', cls: 'fish-mark-accent' }
    ],
    eyes: [[15, 22]]
  },
  lenguado: {
    dorsal: '#8f7657',
    bellyColor: '#d5c5ab',
    finColor: '#b39d7d',
    fins: [
      'M16 14 Q40 4 62 18 L62 30 Q40 44 16 34 Z'
    ],
    body: 'M10 24 C21 9 48 9 62 19 L74 14 L71 24 L74 34 L62 29 C48 39 21 39 10 24 Z',
    belly: 'M14 24 C23 13 46 13 59 20 C46 16 24 16 14 24 Z',
    marks: [
      { type: 'circle', cx: 31, cy: 19, r: 2.1, fill: '#463726', cls: 'fish-mark-dark' },
      { type: 'circle', cx: 40, cy: 26, r: 2.3, fill: '#463726', cls: 'fish-mark-dark' },
      { type: 'circle', cx: 49, cy: 20, r: 1.9, fill: '#463726', cls: 'fish-mark-dark' },
      { type: 'circle', cx: 35, cy: 29, r: 1.7, fill: '#463726', cls: 'fish-mark-dark' },
      { type: 'circle', cx: 53, cy: 27, r: 1.8, fill: '#463726', cls: 'fish-mark-dark' }
    ],
    eyes: [[18, 20], [18, 26]]
  }
};

const ALIASES = {
  'trucha-fario': 'trucha-cafe',
  'trucha-marron': 'trucha-cafe',
  'pejerrey-chileno': 'pejerrey',
  'pejerrey-argentino': 'pejerrey',
  'carpa-comun': 'carpa',
  'bagre-chico': 'bagre',
  'robalo-chileno': 'robalo',
  'lenguado-fino': 'lenguado'
};

export function resolveSpeciesArt(speciesId) {
  const key = ALIASES[speciesId] || speciesId;
  return SPECIES_ART[key] || SPECIES_ART['trucha-arcoiris'];
}

export function createSpeciesSvg(speciesId, doc = globalThis.document) {
  const art = resolveSpeciesArt(speciesId);
  const svg = doc.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 80 48');
  svg.setAttribute('class', 'species-svg');
  svg.setAttribute('aria-hidden', 'true');

  const add = (tag, attrs) => {
    const node = doc.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
    svg.appendChild(node);
  };

  for (const d of art.fins || []) {
    add('path', {
      d,
      fill: art.finColor,
      stroke: '#1d2c36',
      'stroke-width': '1.4',
      'stroke-linejoin': 'round',
      class: 'fish-fin fish-outline'
    });
  }

  add('path', { d: art.body, fill: art.dorsal, class: 'fish-dorsal' });
  if (art.belly) add('path', { d: art.belly, fill: art.bellyColor, class: 'fish-belly' });

  for (const m of art.marks || []) {
    if (m.type === 'path') {
      add('path', {
        d: m.d,
        fill: m.fill || 'none',
        stroke: m.stroke || '#1d2c36',
        'stroke-width': m.width || '1.8',
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
        class: m.cls || 'fish-mark'
      });
    } else if (m.type === 'circle') {
      add('circle', { cx: m.cx, cy: m.cy, r: m.r, fill: m.fill, class: m.cls || 'fish-mark' });
    }
  }

  add('path', {
    d: art.body,
    fill: 'none',
    stroke: '#1d2c36',
    'stroke-width': '1.6',
    'stroke-linejoin': 'round',
    class: 'fish-outline'
  });

  if (art.gill) {
    add('path', {
      d: art.gill,
      fill: 'none',
      stroke: '#1d2c36',
      'stroke-width': '1.3',
      'stroke-linecap': 'round',
      class: 'fish-outline'
    });
  }

  for (const [cx, cy] of art.eyes || []) {
    add('circle', { cx, cy, r: '2.4', fill: '#ffffff', stroke: '#1d2c36', 'stroke-width': '1', class: 'fish-eye-ring' });
    add('circle', { cx: cx - 0.3, cy, r: '1.1', fill: '#1d2c36', class: 'fish-eye-pupil' });
  }

  return svg;
}
