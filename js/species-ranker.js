const RAD = Math.PI / 180;

function formatHourDecimal(h) {
  const norm = ((h % 24) + 24) % 24;
  let hh = Math.floor(norm);
  let mm = Math.round((norm - hh) * 60);
  if (mm === 60) { hh = (hh + 1) % 24; mm = 0; }
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function computeSunTimes(lat, lon, dateInput = new Date(), tzOffsetHours) {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  const start = new Date(Date.UTC(d.getUTCFullYear(), 0, 0));
  const cur = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const dayOfYear = Math.max(1, Math.min(366, Math.round((cur - start) / 86400000)));
  const tz = Number.isFinite(tzOffsetHours) ? tzOffsetHours : -(d.getTimezoneOffset() / 60);

  const b = (2 * Math.PI / 365) * (dayOfYear - 81);
  const decl = 23.44 * Math.sin(b) * RAD;
  const eotMin = 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b);
  const phi = lat * RAD;
  const cosW = Math.max(-1, Math.min(1,
    (Math.sin(-0.833 * RAD) - Math.sin(phi) * Math.sin(decl)) / (Math.cos(phi) * Math.cos(decl))
  ));
  const halfDayHours = (Math.acos(cosW) / RAD) / 15;
  const solarNoon = 12 + tz - (lon / 15) - (eotMin / 60);
  const sunriseHour = solarNoon - halfDayHours;
  const sunsetHour = solarNoon + halfDayHours;

  return {
    sunriseHour,
    sunsetHour,
    sunriseLabel: formatHourDecimal(sunriseHour),
    sunsetLabel: formatHourDecimal(sunsetHour)
  };
}

export function computePressureTrend(hourlyPressures, idx) {
  if (!Array.isArray(hourlyPressures) || idx < 3) {
    return { status: 'sin-dato', deltaHpa: 0, label: 'Sin tendencia 3 h', bonus: 0 };
  }
  const cur = Number(hourlyPressures[idx]);
  const prev = Number(hourlyPressures[idx - 3]);
  if (!Number.isFinite(cur) || !Number.isFinite(prev)) {
    return { status: 'sin-dato', deltaHpa: 0, label: 'Sin tendencia 3 h', bonus: 0 };
  }
  const deltaHpa = Math.round((cur - prev) * 10) / 10;
  if (deltaHpa <= -4.0) return { status: 'baja-brusca', deltaHpa, label: `Baja brusca (${deltaHpa} hPa/3 h)`, bonus: -4 };
  if (deltaHpa <= -1.2) return { status: 'bajando', deltaHpa, label: `Presión bajando (${deltaHpa} hPa/3 h)`, bonus: 8 };
  if (deltaHpa >= 2.5) return { status: 'subiendo-fuerte', deltaHpa, label: `Subida brusca (+${deltaHpa} hPa/3 h)`, bonus: -2 };
  if (deltaHpa >= 1.2) return { status: 'subiendo', deltaHpa, label: `Presión subiendo (+${deltaHpa} hPa/3 h)`, bonus: 2 };
  return { status: 'estable', deltaHpa, label: 'Presión estable (3 h)', bonus: 4 };
}

export const SPECIES_PROFILES = {
  'trucha-arcoiris': {
    tempRange: [6, 19],
    turbidity: { clara: 16, 'levemente-turbia': 4, turbia: -22 },
    lowLightBonus: 14,
    brightPenalty: -8,
    lures: {
      clara: 'Cucharilla plateada n.° 1-2, minnow natural o vinilo chico en corriente',
      'levemente-turbia': 'Spinner dorado o cobre con vibración en bordes de corriente',
      turbia: 'Señuelo oscuro o con contraste fuerte lento en orillas calmas'
    }
  },
  'trucha-cafe': {
    tempRange: [5, 18],
    turbidity: { clara: 10, 'levemente-turbia': 8, turbia: -16 },
    lowLightBonus: 18,
    brightPenalty: -12,
    lures: {
      clara: 'Minnow natural o ninfa pegada a pozones y troncos sumergidos',
      'levemente-turbia': 'Spinner dorado/cobre o crankbait cerca de cobertura',
      turbia: 'Señuelo de silueta oscura trabajado muy lento en remansos'
    }
  },
  pejerrey: {
    tempRange: [11, 24],
    turbidity: { clara: 15, 'levemente-turbia': 2, turbia: -20 },
    lowLightBonus: 10,
    brightPenalty: -4,
    lures: {
      clara: 'Micro jig brillante, mosca seca o carnada chica con flotador fino',
      'levemente-turbia': 'Carnada natural chica o micro cucharilla destellante en remansos',
      turbia: 'Carnada olorosa a media agua en sectores protegidos del caudal'
    }
  },
  carpa: {
    tempRange: [16, 30],
    turbidity: { clara: 4, 'levemente-turbia': 12, turbia: 6 },
    lowLightBonus: 6,
    brightPenalty: 2,
    lures: {
      clara: 'Masa suave, maíz dulce o mosca lenta en pozones someros',
      'levemente-turbia': 'Carnada de fondo con masa o maíz en remansos lentos',
      turbia: 'Carnada de fondo con aroma en pozones sin correntada fuerte'
    }
  },
  bagre: {
    tempRange: [12, 26],
    turbidity: { clara: 0, 'levemente-turbia': 14, turbia: 12 },
    lowLightBonus: 14,
    brightPenalty: -8,
    lures: {
      clara: 'Lombriz o carnada natural en fondo sombreado',
      'levemente-turbia': 'Carnada natural a fondo junto a piedras y remansos',
      turbia: 'Carnada olorosa a fondo en orillas calmas fuera del canal central'
    }
  },
  robalo: {
    tempRange: [10, 22],
    turbidity: { clara: 10, 'levemente-turbia': 12, turbia: -10 },
    lowLightBonus: 14,
    brightPenalty: -6,
    tides: { subiendo: 14, pleamar: 10, bajando: 2, bajamar: -6 },
    lures: {
      clara: 'Minnow plateado, chispa liviana o vinilo natural en media agua',
      'levemente-turbia': 'Vinilo blanco/chartreuse o señuelo con sonajero en estuario',
      turbia: 'Carnada fresca de fondo o vinilo con vibración en bocas calmas'
    }
  },
  corvina: {
    tempRange: [11, 22],
    turbidity: { clara: 8, 'levemente-turbia': 12, turbia: -8 },
    lowLightBonus: 12,
    brightPenalty: -6,
    tides: { subiendo: 15, pleamar: 12, bajando: 0, bajamar: -8 },
    lures: {
      clara: 'Chispa metálica, minnow largo o carnada fresca en rompiente',
      'levemente-turbia': 'Carnada de macha/sardina o señuelo plateado-dorado con vibración',
      turbia: 'Carnada fresca de fondo con plomo firme en canalones'
    }
  },
  lenguado: {
    tempRange: [12, 23],
    turbidity: { clara: 14, 'levemente-turbia': 6, turbia: -18 },
    lowLightBonus: 8,
    brightPenalty: -2,
    tides: { subiendo: 10, pleamar: 6, bajando: 10, bajamar: 2 },
    lures: {
      clara: 'Vinilo o carnada arrastrada lento sobre bancos de arena',
      'levemente-turbia': 'Jig con vinilo contrastante a ras de fondo en pausas largas',
      turbia: 'Carnada natural pegada al fondo arenoso en sectores más claros'
    }
  }
};

const PROFILE_ALIASES = {
  'trucha-fario': 'trucha-cafe',
  'trucha-marron': 'trucha-cafe',
  'pejerrey-chileno': 'pejerrey',
  'pejerrey-argentino': 'pejerrey',
  'carpa-comun': 'carpa',
  'bagre-chico': 'bagre',
  'robalo-chileno': 'robalo',
  'lenguado-fino': 'lenguado'
};

function normTurbidity(raw) {
  const s = String(raw || 'clara').toLowerCase();
  if (s.includes('leve')) return 'levemente-turbia';
  if (s.includes('turb') || s.includes('choco') || s.includes('alta')) return 'turbia';
  return 'clara';
}

export function rankSpeciesForSlot(speciesList = [], slot = {}) {
  const turb = normTurbidity(slot.turbidity || slot.riverState?.turbidity);
  const status = String(slot.riverStatus || slot.riverState?.status || 'normal').toLowerCase();
  const isFlood = status === 'crecida';
  const tempC = Number.isFinite(Number(slot.tempC)) ? Number(slot.tempC) : 16;
  const hour = Number.isFinite(Number(slot.localHour)) ? Number(slot.localHour) : 12;
  const clouds = Number.isFinite(Number(slot.cloudCoverPct)) ? Number(slot.cloudCoverPct) : 35;
  const sunrise = Number.isFinite(Number(slot.sunriseHour)) ? Number(slot.sunriseHour) : 7;
  const sunset = Number.isFinite(Number(slot.sunsetHour)) ? Number(slot.sunsetHour) : 20;
  const isLowLight = Math.abs(hour - sunrise) <= 1.75 || Math.abs(hour - sunset) <= 1.75 || clouds >= 70;
  const isMiddayBright = hour >= 11 && hour <= 16 && clouds < 35;
  const isEstuary = Boolean(slot.isEstuary || slot.regime === 'estuary');
  const tidePhase = String(slot.tidePhase || '').toLowerCase();
  const pressureBonus = Number.isFinite(Number(slot.pressureTrend?.bonus)) ? Number(slot.pressureTrend.bonus) : 0;

  const ranked = speciesList.map((sp) => {
    const key = PROFILE_ALIASES[sp.id] || sp.id;
    const prof = SPECIES_PROFILES[key] || SPECIES_PROFILES['trucha-arcoiris'];

    if (isFlood) {
      return {
        ...sp,
        affinityScore: 18,
        affinityLevel: 'low',
        affinityLabel: 'Baja',
        reason: 'Crecida estimada por lluvia acumulada: evita entrar al cauce y prioriza seguridad.',
        lure: 'Espera baja de caudal o revisa solo remansos protegidos desde orilla segura.'
      };
    }

    let score = 52;
    const reasons = [];

    const tMod = prof.turbidity[turb] ?? 0;
    score += tMod;
    if (tMod >= 10) reasons.push(`Agua ${turb.replace('-', ' ')} favorable`);
    else if (tMod <= -12) reasons.push(`Agua ${turb.replace('-', ' ')} reduce visibilidad`);

    const [tMin, tMax] = prof.tempRange;
    if (tempC >= tMin && tempC <= tMax) {
      score += 10;
    } else if (tempC < tMin - 4 || tempC > tMax + 4) {
      score -= 14;
      reasons.push(tempC < tMin ? 'Aire muy frío para su rango habitual' : 'Aire muy cálido para su actividad');
    } else {
      score -= 5;
    }

    if (isLowLight) {
      score += prof.lowLightBonus;
      reasons.push(clouds >= 70 ? 'cielo nublado suaviza la luz' : 'ventana de baja luz activa la búsqueda');
    } else if (isMiddayBright) {
      score += prof.brightPenalty;
      if (prof.brightPenalty <= -8) reasons.push('luz fuerte al mediodía la lleva a pozones profundos');
    }

    if (isEstuary && prof.tides && tidePhase && prof.tides[tidePhase] !== undefined) {
      const tideMod = prof.tides[tidePhase];
      score += tideMod;
      if (tideMod >= 10) reasons.push(`marea ${tidePhase} activa entrada de alimento`);
    }

    score += Math.round(pressureBonus * 0.5);
    score = Math.max(5, Math.min(98, Math.round(score)));

    let affinityLevel = 'low';
    let affinityLabel = 'Baja';
    if (score >= 72) { affinityLevel = 'high'; affinityLabel = 'Muy probable'; }
    else if (score >= 56) { affinityLevel = 'high'; affinityLabel = 'Probable'; }
    else if (score >= 40) { affinityLevel = 'medium'; affinityLabel = 'Media'; }

    const reasonText = reasons.length > 0
      ? `${reasons[0].charAt(0).toUpperCase()}${reasons[0].slice(1)}${reasons[1] ? ` y ${reasons[1]}` : ''}.`
      : 'Condiciones intermedias de aire y visibilidad para este sector.';

    let lure = prof.lures[turb] || prof.lures.clara;
    if (tempC <= 10) lure += ' (recogida más lenta)';

    return { ...sp, affinityScore: score, affinityLevel, affinityLabel, reason: reasonText, lure };
  });

  ranked.sort((a, b) => b.affinityScore - a.affinityScore);
  return {
    isFlood,
    floodWarning: isFlood ? 'Crecida estimada por lluvias recientes: prioriza orilla segura y evita vadear.' : '',
    turbidityLabel: turb === 'clara' ? 'Agua clara' : turb === 'levemente-turbia' ? 'Agua leve turbia' : 'Agua turbia',
    items: ranked
  };
}
