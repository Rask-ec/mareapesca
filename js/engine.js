const MS_PER_HOUR = 3600000;
const MS_PER_SLOT = 900000;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function getChileDayKey(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Santiago',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(date);
}

export function getChileOffsetHours(dayKey) {
  const [y, m, d] = dayKey.split('-').map(Number);
  const probe = new Date(Date.UTC(y, m - 1, d, 16, 0, 0));
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Santiago',
    timeZoneName: 'shortOffset'
  }).formatToParts(probe);
  const tzPart = parts.find((p) => p.type === 'timeZoneName')?.value || 'GMT-3';
  const match = tzPart.match(/GMT([+-]\d+)(?::(\d+))?/);
  if (!match) return -3;
  const sign = match[1].startsWith('-') ? -1 : 1;
  const hrs = Math.abs(Number(match[1]));
  const mins = Number(match[2] || 0);
  return sign * (hrs + mins / 60);
}

export function shiftDayKey(dayKey, deltaDays) {
  const [y, m, d] = dayKey.split('-').map(Number);
  const next = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const yy = next.getUTCFullYear();
  const mm = String(next.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(next.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function formatSlotLabel(slotIndex) {
  const safe = clamp(Math.floor(slotIndex), 0, 95);
  const hh = String(Math.floor(safe / 4)).padStart(2, '0');
  const mm = String((safe % 4) * 15).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function estimateTideAt(dateUtcMs, phaseOffsetMin = 0) {
  const tHours = (dateUtcMs + phaseOffsetMin * 60000) / MS_PER_HOUR;
  const wM2 = (2 * Math.PI) / 12.4206;
  const wS2 = (2 * Math.PI) / 12.0;
  const wK1 = (2 * Math.PI) / 23.9345;

  const h = 0.62 * Math.cos(wM2 * tHours - 0.8)
    + 0.22 * Math.cos(wS2 * tHours - 1.1)
    + 0.16 * Math.cos(wK1 * tHours - 0.4);
  const dh = -0.62 * wM2 * Math.sin(wM2 * tHours - 0.8)
    - 0.22 * wS2 * Math.sin(wS2 * tHours - 1.1)
    - 0.16 * wK1 * Math.sin(wK1 * tHours - 0.4);

  const normalized = clamp((h + 1.0) / 2.0, 0, 1);
  let phase = 'subiendo';
  if (Math.abs(dh) < 0.08) {
    phase = normalized >= 0.5 ? 'pleamar' : 'bajamar';
  } else {
    phase = dh > 0 ? 'subiendo' : 'bajando';
  }

  return {
    heightM: Math.round((0.9 + h * 0.75) * 100) / 100,
    normalized: Math.round(normalized * 1000) / 1000,
    phase,
    rateMPerH: Math.round(dh * 0.75 * 100) / 100
  };
}

export function getRiverState(rain24h = 0, rain72h = 0, turbidity = 'clara') {
  const safe24 = Math.max(0, Number(rain24h) || 0);
  const safe72 = Math.max(safe24, Number(rain72h) || 0);
  const warnings = [];

  let status = 'estable';
  if (safe24 >= 25 || safe72 >= 55) {
    status = 'crecida';
    warnings.push('Riesgo de crecida y corriente fuerte: extrema precaución en la ribera.');
  } else if (safe24 >= 10 || safe72 >= 25) {
    status = 'alerta-caudal';
    warnings.push('Aumento de caudal probable por lluvia acumulada reciente.');
  }

  if (turbidity === 'turbia') {
    warnings.push('Agua muy turbia: reduce visibilidad y dificulta pesca con señuelo visual.');
  } else if (turbidity === 'levemente-turbia' && status === 'estable') {
    warnings.push('Turbidez leve: suelen rendir mejor señuelos con contraste o vibración.');
  }

  return { status, rain24h: safe24, rain72h: safe72, turbidity, warnings };
}

function scoreTidePhase(phase) {
  switch (phase) {
    case 'subiendo': return 92;
    case 'pleamar': return 78;
    case 'bajando': return 70;
    case 'bajamar': return 42;
    default: return 65;
  }
}

function scorePressure(pressureHpa, trendHpa) {
  let base = 70;
  if (pressureHpa >= 1012 && pressureHpa <= 1022) base = 88;
  else if (pressureHpa >= 1006 && pressureHpa <= 1028) base = 72;
  else base = 48;

  if (trendHpa <= -1 && trendHpa >= -4) base += 10;
  else if (trendHpa < -5) base -= 22;
  else if (trendHpa > 4) base -= 10;

  return clamp(Math.round(base), 0, 100);
}

function scoreWind(windKmh) {
  const w = Math.max(0, Number(windKmh) || 0);
  if (w <= 10) return 90;
  if (w <= 18) return 78;
  if (w <= 28) return 58;
  if (w <= 38) return 38;
  return 20;
}

function scoreLightAndHour(localHour, cloudCoverPct) {
  const c = clamp(Number(cloudCoverPct) || 0, 0, 100);
  const dawnPeak = Math.exp(-Math.pow((localHour - 6.75) / 2.2, 2));
  const duskPeak = Math.exp(-Math.pow((localHour - 20.0) / 2.2, 2));
  const hourScore = 46 + Math.max(dawnPeak, duskPeak) * 48;
  const cloudBonus = c >= 25 && c <= 75 ? 10 : c > 75 ? 4 : -4;
  return clamp(Math.round(hourScore + cloudBonus), 0, 100);
}

function scoreTempAndComfort(tempC, localHour) {
  const t = Number.isFinite(Number(tempC)) ? Number(tempC) : 16;
  let tempScore = 70;
  if (t >= 11 && t <= 22) tempScore = 88;
  else if (t >= 6 && t <= 27) tempScore = 72;
  else tempScore = 45;
  const twilight = (localHour >= 5.5 && localHour <= 9.5) || (localHour >= 18 && localHour <= 22) ? 10 : 0;
  return clamp(Math.round(tempScore + twilight), 0, 100);
}

function scoreFlowAndTurbidity(riverState) {
  let score = 88;
  if (riverState.status === 'alerta-caudal') score -= 22;
  if (riverState.status === 'crecida') score -= 48;
  if (riverState.turbidity === 'levemente-turbia') score -= 8;
  if (riverState.turbidity === 'turbia') score -= 34;
  return clamp(Math.round(score), 0, 100);
}

export function getScoreLabel(score) {
  if (score >= 68) return 'Óptima';
  if (score >= 40) return 'Media';
  return 'Baja';
}

export function computeActivityScore(params = {}) {
  const regime = params.regime === 'estuary' ? 'estuary' : 'inland';
  const dateUtcMs = Number.isFinite(params.dateUtcMs) ? params.dateUtcMs : Date.now();
  const tzOffsetHours = Number.isFinite(params.tzOffsetHours) ? params.tzOffsetHours : -3;
  const localHour = (((dateUtcMs / MS_PER_HOUR) + tzOffsetHours) % 24 + 24) % 24;

  const windKmh = Number.isFinite(params.windKmh) ? params.windKmh : 10;
  const pressureHpa = Number.isFinite(params.pressureHpa) ? params.pressureHpa : 1016;
  const pressureTrendHpa = Number.isFinite(params.pressureTrendHpa) ? params.pressureTrendHpa : 0;
  const cloudCoverPct = Number.isFinite(params.cloudCoverPct) ? params.cloudCoverPct : 35;
  const tempC = Number.isFinite(params.tempC) ? params.tempC : 18;
  const riverState = getRiverState(params.rain24h, params.rain72h, params.turbidity || 'clara');

  const warnings = [...riverState.warnings];
  if (windKmh >= 35) warnings.push('Viento fuerte: dificulta lances largos y manejo de línea.');
  if (pressureTrendHpa < -5) warnings.push('Caída brusca de presión: posible frente de mal tiempo.');

  const fPressure = scorePressure(pressureHpa, pressureTrendHpa);
  const fWind = scoreWind(windKmh);
  const fLight = scoreLightAndHour(localHour, cloudCoverPct);
  const fFlow = scoreFlowAndTurbidity(riverState);
  const fTemp = scoreTempAndComfort(tempC, localHour);

  let tide = null;
  let factors = [];
  let rawScore = 0;

  if (regime === 'estuary') {
    const baseTide = estimateTideAt(dateUtcMs, params.phaseOffsetMin || 0);
    const validOverride = ['subiendo', 'bajando', 'pleamar', 'bajamar'].includes(params.tideOverride)
      ? params.tideOverride
      : 'auto';
    const effectivePhase = validOverride === 'auto' ? baseTide.phase : validOverride;
    tide = { ...baseTide, phase: effectivePhase, overridden: validOverride !== 'auto' };
    const fTide = scoreTidePhase(effectivePhase);

    factors = [
      { id: 'tide', label: 'Marea (ref.)', score: fTide, weight: 0.30, detail: `${effectivePhase} · ${baseTide.heightM} m` },
      { id: 'pressure', label: 'Presión (msl)', score: fPressure, weight: 0.22, detail: `${Math.round(pressureHpa)} hPa` },
      { id: 'wind', label: 'Viento', score: fWind, weight: 0.18, detail: `${Math.round(windKmh)} km/h` },
      { id: 'light', label: 'Luz y nubosidad', score: fLight, weight: 0.16, detail: `${Math.round(cloudCoverPct)}% nubes` },
      { id: 'flow', label: 'Lluvia y turbidez', score: fFlow, weight: 0.14, detail: `${riverState.rain24h}/${riverState.rain72h} mm · ${riverState.turbidity}` }
    ];
  } else {
    factors = [
      { id: 'pressure', label: 'Presión (msl)', score: fPressure, weight: 0.26, detail: `${Math.round(pressureHpa)} hPa` },
      { id: 'flow', label: 'Caudal, lluvia y turbidez', score: fFlow, weight: 0.26, detail: `${riverState.rain24h}/${riverState.rain72h} mm · ${riverState.turbidity}` },
      { id: 'light', label: 'Luz y nubosidad', score: fLight, weight: 0.22, detail: `${Math.round(cloudCoverPct)}% nubes` },
      { id: 'wind', label: 'Viento', score: fWind, weight: 0.14, detail: `${Math.round(windKmh)} km/h` },
      { id: 'temp', label: 'Temperatura y hora', score: fTemp, weight: 0.12, detail: `${tempC.toFixed(1)} °C` }
    ];
  }

  rawScore = factors.reduce((acc, f) => acc + f.score * f.weight, 0);
  const score = clamp(Math.round(rawScore), 0, 100);

  return {
    score,
    label: getScoreLabel(score),
    regime,
    factors,
    tide,
    riverState,
    warnings
  };
}

function findHourlyConditions(hourlyRows, targetUtcMs, manualFallback) {
  if (!Array.isArray(hourlyRows) || hourlyRows.length === 0) {
    return {
      windKmh: manualFallback.windKmh,
      pressureHpa: manualFallback.pressureHpa,
      pressureTrendHpa: 0,
      cloudCoverPct: manualFallback.cloudCoverPct,
      tempC: manualFallback.tempC,
      rain24h: manualFallback.rain24h,
      rain72h: Math.max(manualFallback.rain72h, manualFallback.rain24h),
      turbidity: manualFallback.turbidity
    };
  }

  let best = hourlyRows[0];
  let bestDiff = Math.abs(best.timeMs - targetUtcMs);
  for (let i = 1; i < hourlyRows.length; i += 1) {
    const diff = Math.abs(hourlyRows[i].timeMs - targetUtcMs);
    if (diff < bestDiff) {
      best = hourlyRows[i];
      bestDiff = diff;
    }
  }

  let rain24h = 0;
  let rain72h = 0;
  let prevPressure = best.pressureHpa;
  let prevDiff = Infinity;
  for (let i = 0; i < hourlyRows.length; i += 1) {
    const row = hourlyRows[i];
    const delta = targetUtcMs - row.timeMs;
    if (delta >= 0 && delta < 72 * MS_PER_HOUR) {
      const precip = Math.max(0, Number(row.precipitation) || 0);
      rain72h += precip;
      if (delta < 24 * MS_PER_HOUR) rain24h += precip;
    }
    const pDiff = Math.abs((targetUtcMs - 3 * MS_PER_HOUR) - row.timeMs);
    if (pDiff < prevDiff) {
      prevDiff = pDiff;
      prevPressure = row.pressureHpa;
    }
  }

  const r24 = Math.round(rain24h * 10) / 10;
  const r72 = Math.max(r24, Math.round(rain72h * 10) / 10);
  const derivedTurbidity = manualFallback.turbidityOverride
    ? manualFallback.turbidity
    : (r24 >= 20 || r72 >= 45 ? 'turbia' : r24 >= 6 || r72 >= 16 ? 'levemente-turbia' : 'clara');

  return {
    windKmh: best.windKmh,
    pressureHpa: best.pressureHpa,
    pressureTrendHpa: Math.round((best.pressureHpa - prevPressure) * 10) / 10,
    cloudCoverPct: best.cloudCoverPct,
    tempC: best.tempC,
    rain24h: r24,
    rain72h: r72,
    turbidity: derivedTurbidity
  };
}

export function extractOptimalWindows(slots, threshold = 68) {
  const windows = [];
  let start = -1;
  let peak = 0;
  for (let i = 0; i < slots.length; i += 1) {
    if (slots[i].score >= threshold) {
      if (start === -1) {
        start = i;
        peak = slots[i].score;
      } else if (slots[i].score > peak) {
        peak = slots[i].score;
      }
    } else if (start !== -1) {
      windows.push({
        startSlot: start,
        endSlot: i - 1,
        startLabel: formatSlotLabel(start),
        endLabel: formatSlotLabel(Math.min(i, 95)),
        peakScore: peak
      });
      start = -1;
      peak = 0;
    }
  }
  if (start !== -1) {
    windows.push({
      startSlot: start,
      endSlot: slots.length - 1,
      startLabel: formatSlotLabel(start),
      endLabel: '24:00',
      peakScore: peak
    });
  }
  return windows;
}

export function buildDaySeries(dayKey, tzOffsetHours, location, hourlyRows, manualFallback, tideOverride = 'auto') {
  const [y, m, d] = dayKey.split('-').map(Number);
  const dayStartUtcMs = Date.UTC(y, m - 1, d, 0, 0, 0) - tzOffsetHours * MS_PER_HOUR;
  const slots = [];

  for (let i = 0; i < 96; i += 1) {
    const slotUtcMs = dayStartUtcMs + i * MS_PER_SLOT;
    const cond = findHourlyConditions(hourlyRows, slotUtcMs, manualFallback);
    const result = computeActivityScore({
      regime: location.regime,
      dateUtcMs: slotUtcMs,
      tzOffsetHours,
      phaseOffsetMin: location.tidalPhaseOffsetMin || 0,
      tideOverride,
      ...cond
    });
    slots.push({
      slotIndex: i,
      timeLabel: formatSlotLabel(i),
      utcMs: slotUtcMs,
      conditions: cond,
      ...result
    });
  }

  return {
    dayKey,
    slots,
    optimalWindows: extractOptimalWindows(slots, 68)
  };
}

export function buildFiveDayForecast(startDayKey, tzOffsetHours, location, hourlyRows, manualFallback, tideOverride = 'auto') {
  const days = [];
  for (let offset = 0; offset < 5; offset += 1) {
    const dayKey = shiftDayKey(startDayKey, offset);
    const day = buildDaySeries(dayKey, tzOffsetHours, location, hourlyRows, manualFallback, tideOverride);
    let peak = 0;
    let sum = 0;
    let maxWind = 0;
    let maxRain24 = 0;
    for (const s of day.slots) {
      if (s.score > peak) peak = s.score;
      sum += s.score;
      if (s.conditions.windKmh > maxWind) maxWind = s.conditions.windKmh;
      if (s.conditions.rain24h > maxRain24) maxRain24 = s.conditions.rain24h;
    }
    const avg = Math.round(sum / day.slots.length);
    days.push({
      dayKey,
      peakScore: peak,
      avgScore: avg,
      label: getScoreLabel(peak),
      bestWindow: day.optimalWindows[0] || null,
      rain24h: maxRain24,
      maxWindKmh: Math.round(maxWind)
    });
  }
  return days;
}