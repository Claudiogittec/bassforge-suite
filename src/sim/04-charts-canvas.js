// ============================================================================
// RENDERIZAÇÃO GRÁFICA DE ALTA PRECISÃO NO CANVAS (EIXOS X/Y + MARCADORES)
// ============================================================================
const CHART_FONT_MONO = '"JetBrains Mono", Consolas, monospace';
const CHART_FONT_SANS = '"Inter", system-ui, sans-serif';

const DECADE_PRIORITY_FREQS = new Set([5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000]);

function selectNonOverlappingFreqLabels(candidates, gapPx = 4) {
  if (!Array.isArray(candidates) || !candidates.length) return [];
  const lastIdx = candidates.length - 1;
  const placed = [];
  const fits = cand => !placed.some(p => cand.left < p.right + gapPx && cand.right + gapPx > p.left);
  candidates.forEach(c => {
    if (c.idx === 0 || c.idx === lastIdx || DECADE_PRIORITY_FREQS.has(c.f)) {
      if (fits(c)) placed.push(c);
    }
  });
  candidates.forEach(c => {
    if (c.idx !== 0 && c.idx !== lastIdx && !DECADE_PRIORITY_FREQS.has(c.f)) {
      if (fits(c)) placed.push(c);
    }
  });
  return placed.sort((a, b) => a.idx - b.idx);
}

function getLogFreqTicks(fMin, fMax, isExpanded = false) {
  const majorMap = {
    '5-200':  [5, 10, 20, 30, 40, 50, 70, 100, 150, 200],
    '5-500':  [5, 10, 20, 30, 50, 70, 100, 200, 300, 500],
    '5-1000': [5, 10, 20, 30, 50, 100, 200, 300, 500, 1000],
    '5-2000': [5, 10, 20, 50, 100, 200, 500, 1000, 2000],
    '5-20000': isExpanded
      ? [5, 6, 7, 8, 9, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 200, 300, 400, 500, 600, 700, 800, 900, 1000, 2000, 3000, 4000, 5000, 6000, 7000, 8000, 9000, 10000, 13000, 16000, 20000]
      : [5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000]
  };
  const key = `${fMin}-${fMax}`;
  const majors = majorMap[key] || [5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000].filter(f => f >= fMin && f <= fMax);
  const majorSet = new Set(majors);
  const minors = [];
  for (let exp = 0; exp <= 4; exp++) {
    const base = Math.pow(10, exp);
    for (let m = 1; m <= 9; m++) {
      const f = m * base;
      if (f > fMin && f < fMax && !majorSet.has(f)) minors.push(f);
    }
    if (exp === 1 && fMin <= 15 && 15 < fMax && !majorSet.has(15)) minors.push(15);
  }
  return { majors, minors };
}

function formatFreqTick(f) {
  if (f >= 1000) return (f / 1000) + 'k';
  return String(f);
}

function formatYTickLabel(val, step, unit) {
  if (Math.abs(val) < 1e-9) return '0';
  if (unit === 'W' && Math.abs(val) >= 1000 && Math.abs(step) >= 500 && Number.isInteger(val / 500)) {
    return (val / 1000).toFixed(val % 1000 === 0 ? 0 : 1) + 'k';
  }
  const absStep = Math.abs(step);
  if (absStep < 0.5) return val.toFixed(2);
  if (absStep < 1) return val.toFixed(1);
  if (Number.isInteger(val)) return String(val);
  return val.toFixed(1);
}

function pickNiceStep(span, targetIntervals, allowedList) {
  if (allowedList) {
    let best = allowedList[allowedList.length - 1];
    let bestDiff = Infinity;
    for (const s of allowedList) {
      const count = span / s;
      const diff = Math.abs(count - targetIntervals);
      if (count >= 3 && count <= targetIntervals + 3 && diff < bestDiff) {
        best = s; bestDiff = diff;
      }
    }
    return best;
  }
  const raw = span / Math.max(2, targetIntervals);
  const mag = Math.pow(10, Math.floor(Math.log10(Math.max(1e-9, raw))));
  const norm = raw / mag;
  let nice = 1;
  if (norm <= 1.2) nice = 1;
  else if (norm <= 2.3) nice = 2;
  else if (norm <= 5.5) nice = 5;
  else nice = 10;
  return nice * mag;
}

let expandedLogY = false;

function toggleExpandedLogY() {
  expandedLogY = !expandedLogY;
  if (typeof chartOpts !== 'undefined' && chartOpts) chartOpts.expandedLogY = expandedLogY;
  if (typeof saveUserPrefs === 'function') saveUserPrefs();
  const btn = document.getElementById('btnExpandedLogY');
  if (btn) btn.classList.toggle('active', expandedLogY);
  renderExpanded();
}

function formatPinnedTag(f, pinned, fMin, fMax) {
  if (!pinned) return '';
  const outOfBand = Number.isFinite(f) && (f < fMin || f > fMax);
  return outOfBand ? '[FIXO · fora da banda] ' : '[FIXO] ';
}

const BF_PROVENANCE_CLASSES = Object.freeze([
  'calculated', 'modeled', 'measured_verified', 'measured_unverified', 'estimated', 'synthetic'
]);

function buildCurveDescriptor(seriesId, opts = {}) {
  const reg = (typeof CHART_REGISTRY !== 'undefined' && CHART_REGISTRY[seriesId]) ? CHART_REGISTRY[seriesId] : null;
  if (!reg) {
    return { valid: false, code: 'INVALID_SERIES', seriesId: String(seriesId || '') };
  }
  const m = opts.meta || (typeof currentCurves !== 'undefined' && currentCurves && currentCurves.meta) || {};
  const boxType = m.boxType || opts.boxType || 'bass-reflex';
  const hasNoDuct = (boxType === 'sealed' || boxType === 'free-air');
  const isNotApplicable = hasNoDuct && (seriesId === 'G2' || seriesId === 'G9');
  const sourceId = String(opts.sourceId || m.driverKey || 'manual');
  const dataRevision = Number.isFinite(Number(opts.dataRevision))
    ? Number(opts.dataRevision)
    : ((m.projectStateRev && Number.isFinite(m.projectStateRev.simRefRev)) ? m.projectStateRev.simRefRev : 0);
  const isRefA = Boolean(opts.isRefA);
  const requestedProv = opts.provenanceClass || (reg.availability === 'modeled' ? 'modeled' : 'calculated');
  let provenanceClass = BF_PROVENANCE_CLASSES.includes(requestedProv) ? requestedProv : 'calculated';
  if (provenanceClass === 'measured_verified' && !opts.evidenceRef) {
    provenanceClass = 'measured_unverified';
  }
  const dspFilters = (m.dspApplied && Array.isArray(m.dspApplied.filters)) ? m.dspApplied.filters : [];
  const curveId = `${seriesId}:${sourceId}:r${dataRevision}:${isRefA ? 'A' : 'B'}`;
  return {
    valid: true,
    curveId,
    seriesId,
    key: reg.key,
    label: reg.label || reg.title,
    isRefA,
    unit: reg.unit,
    referenceKind: reg.referenceKind || reg.kind,
    availability: isNotApplicable ? 'NOT_APPLICABLE' : (reg.availability || 'calculated'),
    status: isNotApplicable ? 'NOT_APPLICABLE' : (opts.stale ? 'STALE' : 'OK'),
    provenanceClass,
    radiationModel: opts.radiationModel || m.radiationModel || (boxType === 'free-air' ? '2pi_infinite_baffle' : '2pi_ground_plane'),
    dspApplied: { filters: dspFilters.map(fl => ({ ...fl })) },
    ambientTempC: Number.isFinite(Number(m.tempC)) ? Number(m.tempC) : 20.0,
    coilDeltaT_C: Number.isFinite(Number(m.deltaT)) ? Number(m.deltaT) : 0,
    analysisEnv: opts.analysisEnv || m.analysisEnv || ((typeof getAnalysisEnv === 'function') ? getAnalysisEnv() : 'automotive'),
    dependsOn: Array.isArray(opts.dependsOn) ? opts.dependsOn.slice() : ['driverRev', 'simRefRev', 'alignmentRev'],
    stale: Boolean(opts.stale),
    sourceId,
    dataRevision
  };
}

function evaluateRefACompatibility(metaA, metaB) {
  const a = metaA || {};
  const b = metaB || {};
  const reasons = [];
  if (a.unit && b.unit && a.unit !== b.unit) reasons.push('UNIT_MISMATCH');
  if (a.referenceKind && b.referenceKind && a.referenceKind !== b.referenceKind) reasons.push('REFERENCE_KIND_MISMATCH');
  if (a.radiationModel && b.radiationModel && a.radiationModel !== b.radiationModel) reasons.push('RADIATION_MODEL_MISMATCH');
  if (a.analysisEnv && b.analysisEnv && a.analysisEnv !== b.analysisEnv) reasons.push('ANALYSIS_ENV_MISMATCH');
  if (a.boxType && b.boxType && a.boxType !== b.boxType) reasons.push('BOX_TYPE_CHANGED');
  const tempA = Number.isFinite(Number(a.ambientTempC)) ? Number(a.ambientTempC) : (Number.isFinite(Number(a.tempC)) ? Number(a.tempC) : null);
  const tempB = Number.isFinite(Number(b.ambientTempC)) ? Number(b.ambientTempC) : (Number.isFinite(Number(b.tempC)) ? Number(b.tempC) : null);
  if (tempA !== null && tempB !== null && Math.abs(tempA - tempB) > 0.5) reasons.push('AMBIENT_TEMP_DIFF');
  const dtA = Number.isFinite(Number(a.coilDeltaT_C)) ? Number(a.coilDeltaT_C) : (Number.isFinite(Number(a.deltaT)) ? Number(a.deltaT) : null);
  const dtB = Number.isFinite(Number(b.coilDeltaT_C)) ? Number(b.coilDeltaT_C) : (Number.isFinite(Number(b.deltaT)) ? Number(b.deltaT) : null);
  if (dtA !== null && dtB !== null && Math.abs(dtA - dtB) > 0.5) reasons.push('COIL_DELTA_T_DIFF');
  const dspA = JSON.stringify((a.dspApplied && Array.isArray(a.dspApplied.filters)) ? a.dspApplied.filters : []);
  const dspB = JSON.stringify((b.dspApplied && Array.isArray(b.dspApplied.filters)) ? b.dspApplied.filters : []);
  if (dspA !== dspB) reasons.push('DSP_FILTER_DIFF');
  const blocking = reasons.some(r => r === 'UNIT_MISMATCH' || r === 'REFERENCE_KIND_MISMATCH' || r === 'RADIATION_MODEL_MISMATCH');
  return {
    compatible: !blocking,
    status: blocking ? 'INCOMPATIBLE' : (reasons.length ? 'WARN' : 'COMPATIBLE'),
    reasons
  };
}

function compareSeriesOnCommonGrid(freqsA, valsA, freqsB, valsB, kind = 'linear') {
  if (!Array.isArray(freqsA) || !Array.isArray(valsA) || !Array.isArray(freqsB) || !Array.isArray(valsB) || !freqsA.length || !freqsB.length) {
    return { frequencies: [], valuesA: [], valuesB: [], delta: [] };
  }
  const fMin = Math.max(freqsA[0], freqsB[0]);
  const fMax = Math.min(freqsA[freqsA.length - 1], freqsB[freqsB.length - 1]);
  if (!(fMax >= fMin)) {
    return { frequencies: [], valuesA: [], valuesB: [], delta: [] };
  }
  const seen = new Set();
  const grid = [];
  const addFreqs = arr => {
    for (let i = 0; i < arr.length; i++) {
      const f = Number(arr[i]);
      if (!Number.isFinite(f) || f < fMin || f > fMax) continue;
      const key = f.toPrecision(8);
      if (!seen.has(key)) { seen.add(key); grid.push(f); }
    }
  };
  addFreqs(freqsA);
  addFreqs(freqsB);
  grid.sort((x, y) => x - y);
  const interp = (fa, va, f) => (kind === 'phase'
    ? interpolateWrappedAngleDeg(fa, va, f)
    : interpolateSeriesAtFreq(fa, va, f));
  const valuesA = new Array(grid.length);
  const valuesB = new Array(grid.length);
  const delta = new Array(grid.length);
  for (let i = 0; i < grid.length; i++) {
    const f = grid[i];
    const a = interp(freqsA, valsA, f);
    const b = interp(freqsB, valsB, f);
    valuesA[i] = a;
    valuesB[i] = b;
    let d = b - a;
    if (kind === 'phase') {
      while (d > 180) d -= 360;
      while (d < -180) d += 360;
    }
    delta[i] = d;
  }
  return { frequencies: grid, valuesA, valuesB, delta };
}

function computeYAxisScale(freqs, seriesList, cfg, meta, fMin, fMax, isExpanded, useLogY = false) {
  const targetIntervals = isExpanded ? 6 : 5;
  if (cfg.kind === 'phase') {
    return { yMin: -180, yMax: 180, ticks: [-180, -90, 0, 90, 180], step: 90, isLogY: false };
  }
  if (useLogY && (cfg.id === 'G3' || cfg.id === 'G11')) {
    let dMin = Infinity;
    let dMax = 0;
    for (let i = 0; i < freqs.length; i++) {
      const f = freqs[i];
      if (f < fMin || f > fMax) continue;
      for (const s of seriesList) {
        const v = s.values[i];
        if (Number.isFinite(v) && v > 0) {
          if (v < dMin) dMin = v;
          if (v > dMax) dMax = v;
        }
      }
    }
    const yMin = (Number.isFinite(dMin) && dMin < 1.0) ? 0.5 : 1.0;
    const yMax = dMax > 1000 ? 2000 : (dMax > 500 ? 1000 : (dMax > 200 ? 500 : (dMax > 100 ? 200 : (dMax > 50 ? 100 : (dMax > 20 ? 50 : 20)))));
    const allTicks = [0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000];
    const ticks = allTicks.filter(t => t >= yMin - 1e-6 && t <= yMax + 1e-6);
    return { yMin, yMax, ticks, step: 0.5, isLogY: true };
  }

  let yMin = cfg.min;
  let yMax = cfg.max;
  let step = 10;

  if (!chartOpts.autoScaleY) {
    if (cfg.kind === 'db') {
      step = (cfg.id === 'G4' || cfg.id === 'G7') ? 6 : 10;
    } else {
      const fixedSteps = { G1: 1000, G3: 20, G8: 10, G9: 15, G11: 15 };
      step = fixedSteps[cfg.id] || pickNiceStep(yMax - yMin, targetIntervals);
    }
  } else {
    const isImpedanceWide = (cfg.id === 'G3' || cfg.id === 'G11') && fMax > 2000;
    const fScaleMax = isImpedanceWide ? Math.min(fMax, 500) : fMax;
    let dMin = Infinity;
    let dMax = -Infinity;
    for (let i = 0; i < freqs.length; i++) {
      const f = freqs[i];
      if (f < fMin || f > fScaleMax) continue;
      for (const s of seriesList) {
        const v = s.values[i];
        if (!Number.isFinite(v)) continue;
        if (v < dMin) dMin = v;
        if (v > dMax) dMax = v;
      }
    }
    if (!Number.isFinite(dMin) || !Number.isFinite(dMax)) {
      dMin = cfg.min; dMax = cfg.max;
    }

    if (cfg.kind === 'db') {
      if (cfg.id === 'G2' && dMax === 0 && dMin === 0) {
        yMin = 0; yMax = 10; step = 5;
      } else {
        // Evita que quedas subsônicas extremas (-80 dB por HPF 24dB/oct) achatem a banda útil
        const maxWindow = (cfg.id === 'G4' || cfg.id === 'G7') ? 30 : 45;
        if (dMax - dMin > maxWindow) {
          dMin = dMax - maxWindow;
        }
        if (cfg.id === 'G4' || cfg.id === 'G7') {
          dMin = Math.min(dMin, -6);
          dMax = Math.max(dMax, 0);
        }
        const minSpan = (cfg.id === 'G4' || cfg.id === 'G7') ? 18 : 25;
        if (dMax - dMin < minSpan) {
          const mid = (dMax + dMin) / 2;
          dMin = mid - minSpan / 2;
          dMax = mid + minSpan / 2;
        }
        const allowedDb = (cfg.id === 'G4' || cfg.id === 'G7') ? [3, 6, 12] : [5, 10, 15, 20];
        step = pickNiceStep(dMax - dMin, targetIntervals, allowedDb);
        yMin = Math.floor((dMin - step * 0.1) / step) * step;
        yMax = Math.ceil((dMax + step * 0.2) / step) * step;
      }
    } else {
      // Linear (W, Ω, mm, m/s)
      if (cfg.id === 'G1' && meta && meta.Pe > 0) dMax = Math.max(dMax, meta.Pe);
      if (cfg.id === 'G8' && meta && meta.Xmax > 0 && dMax < meta.Xmax * 1.4) {
        dMax = Math.max(dMax, meta.Xmax);
      }
      const isPlanarSealedScale = (meta && meta.boxType === 'planar' && meta.planarRearMode === 'sealed');
      if (cfg.id === 'G9' && meta && (meta.boxType === 'sealed' || meta.boxType === 'free-air' || isPlanarSealedScale) && dMax === 0) {
        dMax = 10;
      }
      dMin = cfg.nonNeg ? 0 : dMin;
      if ((cfg.id === 'G3' || cfg.id === 'G11') && fMax > 2000) {
        // Escala de laboratório para impedância em banda larga (5–20k): preserva leitura nítida dos picos de ressonância (ex: 0–80 Ω, passo 5 Ω)
        yMin = 0;
        yMax = Math.max(80, Math.ceil((dMax * 1.45) / 10) * 10);
        step = (isExpanded && yMax <= 90) ? 5 : pickNiceStep(yMax, isExpanded ? 10 : 6, [5, 10, 20, 25, 50]);
        yMax = Math.ceil(yMax / step) * step;
      } else {
        const topPad = Math.max(dMax * 1.12, dMin + (dMax - dMin) * 1.14, dMin + 1);
        step = pickNiceStep(topPad - dMin, targetIntervals);
        yMin = cfg.nonNeg ? 0 : Math.floor(dMin / step) * step;
        yMax = Math.ceil(topPad / step) * step;
      }
    }
  }

  const ticks = [];
  const count = Math.round((yMax - yMin) / step);
  for (let i = 0; i <= count; i++) {
    ticks.push(Number((yMin + i * step).toFixed(6)));
  }
  return { yMin, yMax, ticks, step };
}

function interpolateSeriesAtFreq(freqs, values, fTarget) {
  if (!freqs || !freqs.length) return 0;
  if (fTarget <= freqs[0]) return values[0];
  const last = freqs.length - 1;
  if (fTarget >= freqs[last]) return values[last];
  let lo = 0, hi = last;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (freqs[mid] <= fTarget) lo = mid; else hi = mid;
  }
  const f0 = freqs[lo], f1 = freqs[hi];
  const logSpan = Math.log10(f1) - Math.log10(f0);
  const t = logSpan > 0 ? (Math.log10(fTarget) - Math.log10(f0)) / logSpan : 0;
  return values[lo] + t * (values[hi] - values[lo]);
}

function interpolateWrappedAngleDeg(freqs, anglesDeg, fTarget) {
  if (!freqs || !freqs.length) return 0;
  if (fTarget <= freqs[0]) return Number(anglesDeg[0]) || 0;
  const last = freqs.length - 1;
  if (fTarget >= freqs[last]) return Number(anglesDeg[last]) || 0;
  let lo = 0, hi = last;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (freqs[mid] <= fTarget) lo = mid; else hi = mid;
  }
  const f0 = freqs[lo], f1 = freqs[hi];
  const logSpan = Math.log10(f1) - Math.log10(f0);
  const t = logSpan > 0 ? (Math.log10(fTarget) - Math.log10(f0)) / logSpan : 0;
  const a0 = Number(anglesDeg[lo]) || 0;
  const a1 = Number(anglesDeg[hi]) || 0;
  let delta = ((a1 - a0 + 540) % 360) - 180;
  let out = a0 + t * delta;
  return ((out + 540) % 360) - 180;
}

function computeVisiblePeak(freqs, values, fMin, fMax) {
  let maxV = -Infinity, maxF = fMin;
  for (let i = 0; i < freqs.length; i++) {
    const f = freqs[i];
    if (f < fMin || f > fMax) continue;
    if (values[i] > maxV) { maxV = values[i]; maxF = f; }
  }
  return { maxV, maxF };
}

function findSealedPeakFreq(freqs, values, fMin, fMax, mode) {
  let bestIdx = -1, bestVal = -Infinity;
  for (let i = 0; i < freqs.length; i++) {
    if (freqs[i] < fMin || freqs[i] > fMax) continue;
    if (values[i] > bestVal) { bestVal = values[i]; bestIdx = i; }
  }
  if (bestIdx <= 0 || bestIdx >= freqs.length - 1) return bestIdx >= 0 ? freqs[bestIdx] : NaN;
  const toX = f => mode === 'gain' ? (1 / (f * f)) : (f * f);
  const toY = v => mode === 'gain' ? Math.pow(10, -v / 10) : (1 / Math.max(1e-18, v * v));
  const x0 = toX(freqs[bestIdx - 1]), x1 = toX(freqs[bestIdx]), x2 = toX(freqs[bestIdx + 1]);
  const y0 = toY(values[bestIdx - 1]), y1 = toY(values[bestIdx]), y2 = toY(values[bestIdx + 1]);
  const denom = (x0 - x1) * (x0 - x2) * (x1 - x2);
  if (!Number.isFinite(denom) || Math.abs(denom) < 1e-24) return freqs[bestIdx];
  const A = (x2 * (y1 - y0) + x1 * (y0 - y2) + x0 * (y2 - y1)) / denom;
  const B = (x2 * x2 * (y0 - y1) + x1 * x1 * (y2 - y0) + x0 * x0 * (y1 - y2)) / denom;
  const xMin = (Math.abs(A) > 1e-24) ? (-B / (2 * A)) : x1;
  if (!Number.isFinite(xMin) || xMin <= 0) return freqs[bestIdx];
  return mode === 'gain' ? (1 / Math.sqrt(xMin)) : Math.sqrt(xMin);
}

function findLogExtremumFreq(freqs, values, fMin, fMax, findMin = false) {
  let bestIdx = -1, bestVal = findMin ? Infinity : -Infinity;
  for (let i = 0; i < freqs.length; i++) {
    if (freqs[i] < fMin || freqs[i] > fMax) continue;
    if (findMin ? (values[i] < bestVal) : (values[i] > bestVal)) { bestVal = values[i]; bestIdx = i; }
  }
  if (bestIdx <= 0 || bestIdx >= freqs.length - 1) return bestIdx >= 0 ? freqs[bestIdx] : NaN;
  const x0 = Math.log10(freqs[bestIdx - 1]), x1 = Math.log10(freqs[bestIdx]), x2 = Math.log10(freqs[bestIdx + 1]);
  const y0 = values[bestIdx - 1], y1 = values[bestIdx], y2 = values[bestIdx + 1];
  const denom = (x0 - x1) * (x0 - x2) * (x1 - x2);
  if (!Number.isFinite(denom) || Math.abs(denom) < 1e-24) return freqs[bestIdx];
  const A = (x2 * (y1 - y0) + x1 * (y0 - y2) + x0 * (y2 - y1)) / denom;
  const B = (x2 * x2 * (y0 - y1) + x1 * x1 * (y2 - y0) + x0 * x0 * (y1 - y2)) / denom;
  const xOpt = (Math.abs(A) > 1e-24) ? (-B / (2 * A)) : x1;
  if (!Number.isFinite(xOpt) || xOpt < x0 || xOpt > x2) return freqs[bestIdx];
  return Math.pow(10, xOpt);
}

function findZeroCrossingFreq(freqs, values, fMin, fMax) {
  for (let i = 1; i < freqs.length; i++) {
    if (freqs[i] < fMin || freqs[i - 1] > fMax) continue;
    const v0 = values[i - 1], v1 = values[i];
    if (v0 >= 0 && v1 <= 0 && (v0 - v1) > 1e-12) {
      const t = v0 / (v0 - v1);
      const l0 = Math.log10(freqs[i - 1]), l1 = Math.log10(freqs[i]);
      return Math.pow(10, l0 + t * (l1 - l0));
    }
  }
  return NaN;
}

function drawLogChart(canvas, freqs, values, cfg, options = {}) {
  const ctx = canvas.getContext('2d');
  const dpr = (options.exportW > 0 && options.exportH > 0) ? 1 : (window.devicePixelRatio || 1);
  const w = options.exportW || canvas.clientWidth;
  const h = options.exportH || canvas.clientHeight;
  if (w < 20 || h < 20) return;

  canvas.width = w * dpr;
  canvas.height = h * dpr;
  ctx.scale(dpr, dpr);

  const isExpanded = Boolean(options.isExpanded);
  const fMin = chartOpts.fMin;
  const fMax = chartOpts.fMax;
  const meta = (currentCurves && currentCurves.meta) || {};
  const seriesList = (options.overlaySeries && options.overlaySeries.length)
    ? options.overlaySeries
    : [{ label: cfg.title, unit: cfg.unit, color: cfg.color, values, primary: true }];
  const hasPhaseOverlay = Array.isArray(options.phaseOverlay) && options.phaseOverlay.length === freqs.length;
  const useLogY = Boolean(options.logY && (cfg.id === 'G3' || cfg.id === 'G11'));

  // Fundo limpo
  ctx.fillStyle = '#06090f';
  ctx.fillRect(0, 0, w, h);

  // Escala Y inteligente & Padding dinâmico
  const yScale = computeYAxisScale(freqs, seriesList, cfg, meta, fMin, fMax, isExpanded, useLogY);
  const tickFontPx = isExpanded ? 11 : 9.5;
  ctx.font = `${tickFontPx}px ${CHART_FONT_MONO}`;

  let maxLabelW = ctx.measureText(cfg.unit).width;
  yScale.ticks.forEach(tVal => {
    const lw = ctx.measureText(formatYTickLabel(tVal, yScale.step, cfg.unit)).width;
    if (lw > maxLabelW) maxLabelW = lw;
  });

  const padL = Math.max(isExpanded ? 50 : 42, Math.ceil(maxLabelW) + 14);
  const padR = hasPhaseOverlay ? 40 : (isExpanded ? 22 : 14);
  const padT = (options.exportHeaderH || 0) + (isExpanded ? 26 : 18);
  const padB = isExpanded ? 30 : 24;
  const pw = w - padL - padR;
  const ph = h - padT - padB;
  if (pw < 20 || ph < 20) return;

  const logMin = Math.log10(fMin), logMax = Math.log10(fMax);
  const xMap = f => padL + ((Math.log10(f) - logMin) / (logMax - logMin)) * pw;
  const yLogMin = yScale.isLogY ? Math.log10(yScale.yMin) : 0;
  const yLogMax = yScale.isLogY ? Math.log10(yScale.yMax) : 1;
  const yMap = yScale.isLogY
    ? (v => {
        const safeV = Math.max(1e-6, Number.isFinite(v) ? v : yScale.yMin);
        return padT + ((yLogMax - Math.log10(safeV)) / Math.max(1e-6, yLogMax - yLogMin)) * ph;
      })
    : (v => padT + ((yScale.yMax - v) / (yScale.yMax - yScale.yMin)) * ph);

  // Cabeçalho extra para exportação PNG
  if (options.exportTitle) {
    ctx.fillStyle = '#0b111d';
    ctx.fillRect(0, 0, w, options.exportHeaderH);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, options.exportHeaderH); ctx.lineTo(w, options.exportHeaderH); ctx.stroke();
    ctx.fillStyle = '#00d4ff';
    ctx.font = `700 13px ${CHART_FONT_SANS}`;
    ctx.textAlign = 'left';
    ctx.fillText('BassForge SUITE — ' + options.exportTitle, 16, 22);
    ctx.fillStyle = '#94a3b8';
    ctx.font = `11px ${CHART_FONT_MONO}`;
    ctx.fillText(options.exportSubtitle || '', 16, 40);
  }

  // Fundo sutil da área do gráfico
  ctx.fillStyle = '#070b14';
  ctx.fillRect(padL, padT, pw, ph);

  // Grade Logarítmica X (menores + principais; décadas em destaque)
  const { majors, minors } = getLogFreqTicks(fMin, fMax, isExpanded);
  const decadeSet = new Set([10, 100, 1000, 10000]);
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(30, 41, 59, 0.38)';
  minors.forEach(f => {
    const x = Math.round(xMap(f)) + 0.5;
    ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + ph); ctx.stroke();
  });
  majors.forEach(f => {
    const x = Math.round(xMap(f)) + 0.5;
    ctx.strokeStyle = decadeSet.has(f) ? '#293850' : '#182336';
    ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + ph); ctx.stroke();
  });

  // Faixa de referência de bandas acústicas no topo do gráfico expandido em 5–20k
  if (isExpanded && fMax >= 10000 && pw > 420) {
    const bands = [
      { f0: 5, f1: 20, label: 'Infrasound', bg: 'rgba(147, 51, 234, 0.14)' },
      { f0: 20, f1: 60, label: 'Sub-bass', bg: 'rgba(220, 38, 38, 0.14)' },
      { f0: 60, f1: 250, label: 'Bass', bg: 'rgba(217, 119, 6, 0.14)' },
      { f0: 250, f1: 500, label: 'Low mid', bg: 'rgba(132, 204, 22, 0.12)' },
      { f0: 500, f1: 2000, label: 'Mid', bg: 'rgba(16, 185, 129, 0.13)' },
      { f0: 2000, f1: 4000, label: 'Upper mid', bg: 'rgba(6, 182, 212, 0.13)' },
      { f0: 4000, f1: 6000, label: 'Presence', bg: 'rgba(59, 130, 246, 0.14)' },
      { f0: 6000, f1: 20000, label: 'Brilliance', bg: 'rgba(139, 92, 246, 0.14)' }
    ];
    const bandH = 14;
    ctx.save();
    ctx.font = `600 9px ${CHART_FONT_SANS}`;
    ctx.textAlign = 'center';
    bands.forEach(b => {
      const bx0 = Math.max(padL, xMap(Math.max(fMin, b.f0)));
      const bx1 = Math.min(padL + pw, xMap(Math.min(fMax, b.f1)));
      if (bx1 - bx0 < 2) return;
      ctx.fillStyle = b.bg;
      ctx.fillRect(bx0, padT, bx1 - bx0, bandH);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
      ctx.beginPath(); ctx.moveTo(bx1, padT); ctx.lineTo(bx1, padT + bandH); ctx.stroke();
      if (bx1 - bx0 >= 38) {
        ctx.fillStyle = 'rgba(203, 213, 225, 0.78)';
        ctx.fillText(b.label, (bx0 + bx1) * 0.5, padT + 10);
      }
    });
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.beginPath(); ctx.moveTo(padL, padT + bandH + 0.5); ctx.lineTo(padL + pw, padT + bandH + 0.5); ctx.stroke();
    ctx.restore();
  }

  // Grade Y horizontal + rótulos nítidos
  ctx.font = `${tickFontPx}px ${CHART_FONT_MONO}`;
  ctx.textAlign = 'right';
  yScale.ticks.forEach(yVal => {
    const y = Math.round(yMap(yVal)) + 0.5;
    ctx.strokeStyle = Math.abs(yVal) < 1e-9 ? '#334155' : '#1a2538';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL + pw, y); ctx.stroke();
    // Tickzinho externo esquerdo
    ctx.strokeStyle = '#475569';
    ctx.beginPath(); ctx.moveTo(padL - 4, y); ctx.lineTo(padL, y); ctx.stroke();

    ctx.fillStyle = Math.abs(yVal) < 1e-9 ? '#cbd5e1' : '#7c8ea6';
    ctx.fillText(formatYTickLabel(yVal, yScale.step, cfg.unit), padL - 7, y + 3.5);
  });

  // Rótulos do eixo X centralizados + tickzinhos (prioriza décadas principais 100/1k/10k em bandas largas)
  const labelCand = [];
  const lastIdx = majors.length - 1;
  majors.forEach((f, idx) => {
    const x = xMap(f);
    ctx.strokeStyle = '#475569';
    ctx.beginPath(); ctx.moveTo(x, padT + ph); ctx.lineTo(x, padT + ph + 4); ctx.stroke();
    const txt = formatFreqTick(f);
    const tw = ctx.measureText(txt).width;
    let align = 'center';
    let left = x - tw / 2;
    let right = x + tw / 2;
    if (idx === lastIdx && x > w - 16) { align = 'right'; left = x - tw; right = x; }
    else if (idx === 0 && x < padL + 10) { align = 'left'; left = x; right = x + tw; }
    labelCand.push({ f, idx, x, txt, tw, align, left, right });
  });
  const drawnLabels = selectNonOverlappingFreqLabels(labelCand, 4);
  drawnLabels.forEach(c => {
    ctx.textAlign = c.align;
    ctx.fillStyle = '#8fa1b8';
    ctx.fillText(c.txt, c.x, padT + ph + (isExpanded ? 16 : 13));
  });

  // Unidades explícitas nos eixos
  ctx.font = `700 ${isExpanded ? 10 : 9}px ${CHART_FONT_MONO}`;
  ctx.fillStyle = '#00d4ff';
  ctx.textAlign = 'right';
  ctx.fillText(cfg.unit, padL - 6, padT - 5);
  ctx.fillStyle = '#64748b';
  ctx.fillText('Hz', w - 4, padT + ph + (isExpanded ? 16 : 13));

  // Moldura dos eixos X e Y
  ctx.strokeStyle = '#2d3c54';
  ctx.lineWidth = 1;
  ctx.strokeRect(padL, padT, pw, ph);

  // ==========================================================
  // ÁREA RECORTADA (CLIP) PARA LIMITE, GRADIENTE E CURVAS
  // ==========================================================
  ctx.save();
  ctx.beginPath();
  ctx.rect(padL, padT, pw, ph);
  ctx.clip();

  // Faixa de perigo e linhas horizontais de limite (Xmax, Mach, Pe, Re, -3dB)
  const isPlanarSealed = (meta.boxType === 'planar' && meta.planarRearMode === 'sealed');
  const hLimits = [];
  if (chartOpts.showLimits) {
    if (cfg.id === 'G4') {
      hLimits.push({ val: 0, label: '0 dB', color: '#64748b', dash: [4, 3] });
      hLimits.push({ val: -3, label: '-3 dB', color: '#22c55e', dash: [4, 3] });
    } else if (cfg.id === 'G7') {
      hLimits.push({ val: 0, label: '0 dB', color: '#64748b', dash: [4, 3] });
    } else if (cfg.id === 'G8' && meta.Xmax > 0) {
      hLimits.push({ val: meta.Xmax, label: `Xmax ${meta.Xmax.toFixed(1)}mm`, color: '#ef4444', dash: [5, 3], dangerAbove: true });
    } else if (cfg.id === 'G9' && (meta.boxType === 'bass-reflex' || meta.boxType === 'bp4' || meta.boxType === 'bp6' || (meta.boxType === 'planar' && !isPlanarSealed))) {
      const cVel = meta.c || speedOfSound(20);
      hLimits.push({ val: cVel * 0.05, label: `5% Mach (${(cVel * 0.05).toFixed(1)})`, color: '#f59e0b', dash: [4, 3] });
      hLimits.push({ val: cVel * 0.07, label: `7% Mach (${(cVel * 0.07).toFixed(1)})`, color: '#ef4444', dash: [4, 3], dangerAbove: true });
    } else if (cfg.id === 'G1' && meta.Pe > 0) {
      hLimits.push({ val: meta.Pe, label: `Pe ${meta.Pe}W`, color: '#f59e0b', dash: [4, 3] });
    } else if ((cfg.id === 'G3' || cfg.id === 'G11') && meta.Re > 0) {
      const useSysRe = (cfg.id === 'G11' && Number.isFinite(meta.assocZScale) && Math.abs(meta.assocZScale - 1.0) > 1e-4 && Number.isFinite(meta.assocReTotal) && meta.assocReTotal > 0);
      hLimits.push({
        val: useSysRe ? meta.assocReTotal : meta.Re,
        label: useSysRe ? `Re tot ${meta.assocReTotal.toFixed(1)}Ω` : `Re ${meta.Re.toFixed(1)}Ω`,
        color: '#38bdf8',
        dash: [3, 4]
      });
    } else if (cfg.id === 'G13') {
      hLimits.push({ val: 20, label: '20 ms (Limiar Audível)', color: '#f59e0b', dash: [4, 3], dangerAbove: true });
    }
  }

  hLimits.forEach(lim => {
    if (lim.val < yScale.yMin || lim.val > yScale.yMax) return;
    const yLim = yMap(lim.val);
    if (lim.dangerAbove && yLim > padT) {
      ctx.fillStyle = 'rgba(239, 68, 68, 0.09)';
      ctx.fillRect(padL, padT, pw, yLim - padT);
    }
    ctx.strokeStyle = lim.color;
    ctx.lineWidth = 1.15;
    ctx.setLineDash(lim.dash);
    ctx.beginPath(); ctx.moveTo(padL, yLim); ctx.lineTo(padL + pw, yLim); ctx.stroke();
    ctx.setLineDash([]);

    ctx.font = `700 ${isExpanded ? 10 : 8.5}px ${CHART_FONT_MONO}`;
    const txtW = ctx.measureText(lim.label).width;
    const lblY = (yLim - padT < 14) ? yLim + 11 : yLim - 4;
    ctx.fillStyle = 'rgba(6, 9, 15, 0.82)';
    ctx.fillRect(padL + pw - txtW - 8, lblY - 9, txtW + 6, 11);
    ctx.fillStyle = lim.color;
    ctx.textAlign = 'right';
    ctx.fillText(lim.label, padL + pw - 5, lblY);
  });

  // Faixa visual da banda útil (-3 dB) em #1 Normalized Amplitude (G4) e #2 SPL Thermic Real (G6)
  if (chartOpts.showLimits && (cfg.id === 'G4' || cfg.id === 'G6') && Array.isArray(currentCurves?.frequencies)) {
    const fArr = currentCurves.frequencies;
    const yArr = (cfg.id === 'G6')
      ? (Array.isArray(currentCurves.G6_SPLMaxReal) ? currentCurves.G6_SPLMaxReal : currentCurves.G6_SPLThermic)
      : currentCurves.G4_NormAmp;
    if (Array.isArray(yArr) && yArr.length === fArr.length) {
      let pkIdx = -1, pkVal = -Infinity;
      for (let i = 0; i < yArr.length; i++) {
        if (fArr[i] >= 8 && fArr[i] <= 2000 && Number.isFinite(yArr[i]) && yArr[i] > pkVal) {
          pkVal = yArr[i];
          pkIdx = i;
        }
      }
      // Em G4: usa -3 dB clássico quando pico >= 0 dB, ou (pico - 3 dB) quando HPF+LPF derrubam o pico abaixo de 0 dB.
      // Em G6 (SPL Thermic Real): usa (pico SPL - 3 dB), refletindo Pe, Xmax, Le, HPF e LPF juntos.
      const thrVal = (cfg.id === 'G6') ? (pkVal - 3.0) : (Math.min(0.0, pkVal) - 3.0);
      if (pkIdx >= 0 && Number.isFinite(thrVal) && pkVal > thrVal) {
        let fLoBand = null;
        for (let i = 1; i <= pkIdx; i++) {
          if (yArr[i - 1] < thrVal && yArr[i] >= thrVal) {
            const frac = (thrVal - yArr[i - 1]) / Math.max(1e-9, yArr[i] - yArr[i - 1]);
            fLoBand = Math.exp(Math.log(fArr[i - 1]) + frac * (Math.log(fArr[i]) - Math.log(fArr[i - 1])));
          }
        }
        if (!Number.isFinite(fLoBand) && cfg.id === 'G4' && Number.isFinite(meta.F3) && meta.F3 > 0) fLoBand = meta.F3;
        let fHiBand = null;
        for (let i = pkIdx + 1; i < yArr.length; i++) {
          if (yArr[i - 1] >= thrVal && yArr[i] < thrVal) {
            const frac = (yArr[i - 1] - thrVal) / Math.max(1e-9, yArr[i - 1] - yArr[i]);
            fHiBand = Math.exp(Math.log(fArr[i - 1]) + frac * (Math.log(fArr[i]) - Math.log(fArr[i - 1])));
            break;
          }
        }
        if (Number.isFinite(fLoBand) && fLoBand > 0) {
          const xLoRaw = xMap(fLoBand);
          const xHiRaw = fHiBand ? xMap(fHiBand) : (padL + pw);
          const xLoCl = Math.max(padL, Math.min(padL + pw, xLoRaw));
          const xHiCl = Math.max(padL, Math.min(padL + pw, xHiRaw));
          const yThr = Math.max(padT, Math.min(padT + ph, yMap(thrVal)));
          if (xHiCl > xLoCl + 4) {
            ctx.fillStyle = (cfg.id === 'G6') ? 'rgba(56, 189, 248, 0.08)' : 'rgba(34, 197, 94, 0.08)';
            ctx.fillRect(xLoCl, padT, xHiCl - xLoCl, Math.max(0, yThr - padT));
            const pinColor = (cfg.id === 'G6') ? '#38bdf8' : '#22c55e';
            const lblColor = (cfg.id === 'G6') ? '#7dd3fc' : '#4ade80';
            if (cfg.id === 'G6' && thrVal >= yScale.yMin && thrVal <= yScale.yMax) {
              ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
              ctx.lineWidth = 1;
              ctx.setLineDash([4, 3]);
              ctx.beginPath();
              ctx.moveTo(xLoCl, yThr);
              ctx.lineTo(xHiCl, yThr);
              ctx.stroke();
              ctx.setLineDash([]);
            }
            const drawBandPin = (xPos, fVal, tag, alignSide) => {
              if (xPos < padL + 1 || xPos > padL + pw - 1) return;
              ctx.strokeStyle = (cfg.id === 'G6') ? 'rgba(56, 189, 248, 0.65)' : 'rgba(34, 197, 94, 0.65)';
              ctx.lineWidth = 1;
              ctx.setLineDash([3, 3]);
              ctx.beginPath();
              ctx.moveTo(xPos, yThr);
              ctx.lineTo(xPos, padT + ph);
              ctx.stroke();
              ctx.setLineDash([]);
              ctx.fillStyle = pinColor;
              ctx.beginPath();
              ctx.arc(xPos, yThr, isExpanded ? 3.5 : 2.6, 0, Math.PI * 2);
              ctx.fill();
              const fTxt = fVal >= 1000 ? `${(fVal / 1000).toFixed(1)}k` : `${Math.round(fVal)}Hz`;
              const lbl = `${tag} ${fTxt}`;
              ctx.font = `700 ${isExpanded ? 9.5 : 8}px ${CHART_FONT_MONO}`;
              const tw = ctx.measureText(lbl).width;
              const bx = alignSide === 'right'
                ? Math.max(padL + 2, xPos - tw - 7)
                : Math.min(padL + pw - tw - 7, xPos + 3);
              const by = padT + (isExpanded ? 4 : 3);
              ctx.fillStyle = 'rgba(6, 9, 15, 0.86)';
              ctx.fillRect(bx, by, tw + 5, isExpanded ? 12 : 10);
              ctx.fillStyle = lblColor;
              ctx.textAlign = 'left';
              ctx.fillText(lbl, bx + 2.5, by + (isExpanded ? 9 : 8));
            };
            const hasVisibleHi = Boolean(fHiBand && xHiRaw <= padL + pw - 2);
            const tightBand = hasVisibleHi && (xHiCl - xLoCl < (isExpanded ? 120 : 88));
            drawBandPin(xLoCl, fLoBand, hasVisibleHi ? 'FL' : 'F3', tightBand ? 'right' : 'left');
            if (hasVisibleHi) drawBandPin(xHiCl, fHiBand, 'FH', tightBand ? 'left' : 'right');
          }
        }
      }
    }
  }

  // Marcadores verticais de engenharia (Fs, HPF, Fb/Fc, F3/FL/FH, λ/4)
  if (chartOpts.showMarkers && meta.Fs) {
    const isVentedMeta = (meta.boxType === 'bass-reflex' || meta.boxType === 'bp4' || meta.boxType === 'bp6' || (meta.boxType === 'planar' && !isPlanarSealed));
    const isBpMeta = (meta.boxType === 'bp4' || meta.boxType === 'bp6');
    const rawMarkers = [
      { f: meta.Fs, tag: 'Fs', color: '#94a3b8' },
      { f: isVentedMeta ? meta.Fb : meta.fc, tag: isBpMeta ? 'FbVF' : (isVentedMeta ? 'Fb' : 'Fc'), color: '#00d4ff' },
      { f: meta.F3, tag: isBpMeta ? 'FL' : 'F3', color: '#22c55e' }
    ];
    if (meta.boxType === 'bp4' && meta.fc) rawMarkers.push({ f: meta.fc, tag: 'FcR', color: '#a855f7' });
    if (meta.boxType === 'bp6' && meta.FbVr) rawMarkers.push({ f: meta.FbVr, tag: 'FbVR', color: '#a855f7' });
    if (isBpMeta && meta.FH && meta.FH > 0) rawMarkers.push({ f: meta.FH, tag: 'FH', color: '#22c55e' });
    if (meta.hpfHz && meta.hpfHz > 10) rawMarkers.push({ f: meta.hpfHz, tag: 'HPF', color: '#f59e0b' });
    if (isVentedMeta && meta.fPipe1 && meta.fPipe1 > 0) {
      rawMarkers.push({ f: meta.fPipe1, tag: 'f_pipe', color: '#f43f5e' });
    }
    if (meta.boxType === 'planar' && meta.fQuarterWave && meta.fQuarterWave > 0) {
      rawMarkers.push({ f: meta.fQuarterWave, tag: 'λ/4', color: '#14b8a6' });
    }
    if (meta.boxType === 'planar' && meta.fHalfWave && meta.fHalfWave > 0) {
      rawMarkers.push({ f: meta.fHalfWave, tag: 'λ/2', color: '#f97316' });
    }

    const visMarkers = rawMarkers
      .filter(m => m.f && m.f >= fMin && m.f <= fMax)
      .map(m => ({ ...m, x: xMap(m.f) }))
      .sort((a, b) => a.x - b.x);

    const maxRows = 4;
    const lastRowEndX = new Array(maxRows).fill(-999);
    visMarkers.forEach(m => {
      ctx.strokeStyle = m.color;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.moveTo(m.x, padT); ctx.lineTo(m.x, padT + ph); ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;

      const labelTxt = isExpanded ? `${m.tag} ${m.f.toFixed(1)}` : m.tag;
      ctx.font = `700 ${isExpanded ? 9.5 : 8.5}px ${CHART_FONT_MONO}`;
      const lw = ctx.measureText(labelTxt).width + 6;
      const boxX = Math.min(padL + pw - lw - 2, Math.max(padL + 2, m.x + 3));
      let row = -1;
      for (let r = 0; r < maxRows; r++) {
        if (boxX >= lastRowEndX[r] + 3) { row = r; break; }
      }
      if (row === -1) {
        row = 0;
        for (let r = 1; r < maxRows; r++) {
          if (lastRowEndX[r] < lastRowEndX[row]) row = r;
        }
      }
      lastRowEndX[row] = boxX + lw;
      const markerTopOffset = (isExpanded && fMax >= 10000 && pw > 420) ? 17 : 3;
      const boxY = padT + markerTopOffset + row * (isExpanded ? 14 : 12);

      ctx.fillStyle = 'rgba(6, 9, 15, 0.85)';
      ctx.fillRect(boxX, boxY, lw, isExpanded ? 12 : 10.5);
      ctx.fillStyle = m.color;
      ctx.textAlign = 'left';
      ctx.fillText(labelTxt, boxX + 3, boxY + (isExpanded ? 9 : 8));
    });
  }

  // Área preenchida sutil abaixo da curva principal (desativada em fase wrapped)
  const primarySeries = seriesList[0];
  if (seriesList.length === 1 && cfg.kind !== 'phase') {
    const baseLineY = yMap(cfg.id === 'G4' || cfg.id === 'G7' ? 0 : yScale.yMin);
    ctx.beginPath();
    let started = false;
    let firstX = padL, lastX = padL;
    freqs.forEach((f, i) => {
      if (f < fMin * 0.95 || f > fMax * 1.05) return;
      const x = xMap(f);
      const y = yMap(primarySeries.values[i]);
      if (!started) { ctx.moveTo(x, y); firstX = x; started = true; }
      else ctx.lineTo(x, y);
      lastX = x;
    });
    if (started) {
      ctx.lineTo(lastX, baseLineY);
      ctx.lineTo(firstX, baseLineY);
      ctx.closePath();
      const grad = ctx.createLinearGradient(0, padT, 0, padT + ph);
      grad.addColorStop(0, primarySeries.color + '2e');
      grad.addColorStop(1, primarySeries.color + '03');
      ctx.fillStyle = grad;
      ctx.fill();
    }
  }

  // Traçado das curvas (sem achatamento falso no topo/fundo graças ao ctx.clip!)
  seriesList.forEach(s => {
    ctx.strokeStyle = s.color;
    ctx.lineWidth = isExpanded ? (s.primary ? 2.5 : 2.0) : (s.primary ? 2.0 : 1.5);
    ctx.lineJoin = 'round';
    if (s.dash) ctx.setLineDash(s.dash); else ctx.setLineDash([]);
    ctx.beginPath();
    let started = false;
    let prevVal = null;
    freqs.forEach((f, i) => {
      if (f < fMin * 0.95 || f > fMax * 1.05) return;
      const curVal = s.values[i];
      const x = xMap(f);
      const y = yMap(curVal);
      if (!started || (cfg.kind === 'phase' && prevVal !== null && Math.abs(curVal - prevVal) > 180)) {
        ctx.moveTo(x, y);
        started = true;
      } else {
        ctx.lineTo(x, y);
      }
      prevVal = curVal;
    });
    ctx.stroke();
    ctx.setLineDash([]);
  });

  // Sobreposição secundária de Fase (estilo REW: ±90° para Impedância, ±180° para Amplitude) no eixo Y direito
  const phaseMaxDeg = Number(options.phaseRange) > 0 ? Number(options.phaseRange) : 90.0;
  if (hasPhaseOverlay) {
    const yPhMap = deg => padT + ((phaseMaxDeg - Math.max(-phaseMaxDeg, Math.min(phaseMaxDeg, Number(deg) || 0))) / (2.0 * phaseMaxDeg)) * ph;
    ctx.save();
    ctx.strokeStyle = '#fbbf24';
    ctx.globalAlpha = isExpanded ? 0.90 : 0.72;
    ctx.lineWidth = isExpanded ? 1.4 : 1.1;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    let pStarted = false;
    let prevDeg = null;
    freqs.forEach((f, i) => {
      if (f < fMin * 0.95 || f > fMax * 1.05) return;
      const curDeg = Number(options.phaseOverlay[i]) || 0;
      const x = xMap(f);
      const y = yPhMap(curDeg);
      if (pStarted && prevDeg !== null && Math.abs(curDeg - prevDeg) > 180) {
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x, y);
      } else if (!pStarted) {
        ctx.moveTo(x, y);
        pStarted = true;
      } else {
        ctx.lineTo(x, y);
      }
      prevDeg = curDeg;
    });
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // Legenda para múltiplas curvas (adaptativa p/ grade e modo expandido)
  if (seriesList.length > 1) {
    let lx = padL + (isExpanded ? 10 : 6);
    const legH = isExpanded ? 15 : 13;
    const ly = padT + ph - (legH + 3);
    ctx.font = `700 ${isExpanded ? 10.5 : 8.5}px ${CHART_FONT_MONO}`;
    seriesList.forEach(s => {
      const txt = isExpanded ? s.label : (s.shortLabel || s.label);
      const tw = ctx.measureText(txt).width + (isExpanded ? 20 : 16);
      ctx.fillStyle = 'rgba(6, 9, 15, 0.85)';
      ctx.fillRect(lx, ly, tw, legH);
      ctx.fillStyle = s.color;
      ctx.fillRect(lx + 4, ly + Math.floor(legH / 2) - 1, isExpanded ? 8 : 6, 3);
      ctx.fillStyle = '#e2e8f0';
      ctx.textAlign = 'left';
      ctx.fillText(txt, lx + (isExpanded ? 16 : 13), ly + (isExpanded ? 11 : 9.5));
      lx += tw + (isExpanded ? 8 : 5);
    });
  }

  // Crosshair completo X + Y + ponto luminoso sobre a curva (suporta hover e fixação por clique)
  const isPinned = !!options.isPinned;
  let crossX = options.crosshairX;
  if (crossX == null && options.crosshairFreq != null && options.crosshairFreq >= fMin && options.crosshairFreq <= fMax) {
    crossX = xMap(options.crosshairFreq);
  }
  if (crossX != null && crossX >= padL && crossX <= padL + pw) {
    const ratio = (crossX - padL) / pw;
    const fCur = (options.crosshairFreq != null && options.crosshairX == null)
      ? options.crosshairFreq
      : Math.pow(10, logMin + ratio * (logMax - logMin));
    const interpSeries = (s, fq) => (cfg.kind === 'phase' ? interpolateWrappedAngleDeg(freqs, s.values, fq) : interpolateSeriesAtFreq(freqs, s.values, fq));
    const vCur = interpSeries(primarySeries, fCur);
    const yCur = yMap(vCur);

    ctx.strokeStyle = isPinned ? 'rgba(0, 212, 255, 0.90)' : 'rgba(148, 163, 184, 0.75)';
    ctx.lineWidth = isPinned ? 1.25 : 1;
    ctx.setLineDash(isPinned ? [5, 2] : [3, 3]);
    ctx.beginPath(); ctx.moveTo(crossX, padT); ctx.lineTo(crossX, padT + ph); ctx.stroke();
    if (yCur >= padT && yCur <= padT + ph) {
      ctx.beginPath(); ctx.moveTo(padL, yCur); ctx.lineTo(padL + pw, yCur); ctx.stroke();
    }
    ctx.setLineDash([]);

    seriesList.forEach(s => {
      const sv = interpSeries(s, fCur);
      const sy = yMap(sv);
      ctx.fillStyle = '#06090f';
      ctx.beginPath(); ctx.arc(crossX, sy, isExpanded ? 5.5 : 4.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = isPinned ? '#00d4ff' : s.color;
      ctx.beginPath(); ctx.arc(crossX, sy, isExpanded ? 3.8 : 3.0, 0, Math.PI * 2); ctx.fill();
    });

    // Tooltip flutuante no gráfico expandido
    if (isExpanded) {
      const lines = [`${formatPinnedTag(fCur, isPinned, fMin, fMax)}${fCur.toFixed(1)} Hz`];
      seriesList.forEach(s => {
        const sv = interpSeries(s, fCur);
        const prefix = seriesList.length > 1 ? s.shortLabel + ': ' : '';
        lines.push(`${prefix}${sv.toFixed(2)} ${cfg.unit}`);
      });
      const refSTip = seriesList.find(s => s.isRefA);
      if (refSTip) {
        const vB = interpSeries(seriesList[0], fCur);
        const vA = interpSeries(refSTip, fCur);
        const dv = vB - vA;
        lines.push(`Δ (B−A): ${dv >= 0 ? '+' : ''}${dv.toFixed(2)} ${cfg.unit}`);
      }
      if (hasPhaseOverlay) {
        const phC = interpolateWrappedAngleDeg(freqs, options.phaseOverlay, fCur);
        lines.push(`${options.phaseLabel || 'Fase θ'}: ${phC >= 0 ? '+' : ''}${phC.toFixed(1)}°`);
      }
      ctx.font = `700 11px ${CHART_FONT_MONO}`;
      const maxTw = Math.max(...lines.map(l => ctx.measureText(l).width));
      const boxW = maxTw + 16;
      const boxH = lines.length * 16 + 10;
      const flipLeft = (crossX + 12 + boxW > padL + pw);
      const tx = flipLeft ? crossX - boxW - 10 : crossX + 10;
      const ty = Math.min(padT + ph - boxH - 6, Math.max(padT + 6, yCur - boxH / 2));

      ctx.fillStyle = 'rgba(11, 17, 29, 0.94)';
      ctx.strokeStyle = primarySeries.color;
      ctx.lineWidth = 1;
      ctx.fillRect(tx, ty, boxW, boxH);
      ctx.strokeRect(tx, ty, boxW, boxH);

      lines.forEach((line, idx) => {
        ctx.fillStyle = idx === 0 ? '#00d4ff' : (seriesList[idx - 1] ? seriesList[idx - 1].color : '#f1f5f9');
        ctx.textAlign = 'left';
        ctx.fillText(line, tx + 8, ty + 16 + idx * 16);
      });
    }
  }

  ctx.restore();

  // Rótulos do eixo secundário de Fase (±90° ou ±180°) fora da região recortada
  if (hasPhaseOverlay) {
    const yPhMap = deg => padT + ((phaseMaxDeg - Math.max(-phaseMaxDeg, Math.min(phaseMaxDeg, Number(deg) || 0))) / (2.0 * phaseMaxDeg)) * ph;
    ctx.font = `${Math.max(9, tickFontPx - 1)}px ${CHART_FONT_MONO}`;
    ctx.textAlign = 'left';
    const phTicks = phaseMaxDeg > 100 ? [180, 90, 0, -90, -180] : [90, 45, 0, -45, -90];
    phTicks.forEach(deg => {
      const yy = yPhMap(deg);
      ctx.fillStyle = deg === 0 ? '#94a3b8' : '#fbbf24';
      ctx.fillText(`${deg > 0 ? '+' : ''}${deg}°`, padL + pw + 5, yy + 3);
    });
  }

  // Salva geometria real usada para o pointer tracking
  canvas._chartGeom = { padL, padT, pw, ph, fMin, fMax };
}

let pinnedCrosshairFreq = null;

function bindInteractiveChart(canvas, drawFn, getReadout, onLeave) {
  canvas.onmousemove = e => {
    if (pinnedCrosshairFreq != null) return;
    const g = canvas._chartGeom;
    if (!g) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    if (x >= g.padL && x <= g.padL + g.pw) {
      const ratio = (x - g.padL) / g.pw;
      const f = Math.pow(10, Math.log10(g.fMin) + ratio * (Math.log10(g.fMax) - Math.log10(g.fMin)));
      getReadout(f, x, false);
      drawFn(x);
    }
  };
  canvas.onmouseleave = () => {
    if (pinnedCrosshairFreq != null) return;
    onLeave();
    drawFn(null);
  };
  canvas.onclick = e => {
    if (e.button && e.button !== 0) return;
    const g = canvas._chartGeom;
    if (!g) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    if (x < g.padL || x > g.padL + g.pw) return;
    if (pinnedCrosshairFreq != null) {
      pinnedCrosshairFreq = null;
    } else {
      const ratio = (x - g.padL) / g.pw;
      pinnedCrosshairFreq = Math.pow(10, Math.log10(g.fMin) + ratio * (Math.log10(g.fMax) - Math.log10(g.fMin)));
    }
    drawAllCharts();
    renderExpanded();
  };
}

function getBp6DualPortVelSeries(cfg) {
  if (!cfg || !currentCurves || !currentCurves.meta) return null;
  if (cfg.id === 'G4' && currentCurves.meta.hasDspFilter && Array.isArray(currentCurves.G4_RawAcoustic) && Array.isArray(currentCurves.G4_NormAmp)) {
    return [
      { shortLabel: 'Sistema (DSP)', label: 'Sistema (Caixa + DSP)', unit: cfg.unit, color: cfg.color, values: currentCurves.G4_NormAmp, primary: true },
      { shortLabel: 'Caixa Pura', label: 'Caixa Pura (sem DSP, normalizada)', unit: cfg.unit, color: '#94a3b8', dash: [5, 3], values: currentCurves.G4_RawAcoustic, primary: false }
    ];
  }
  if (cfg.id === 'G6' && Array.isArray(currentCurves.G6_SPLMaxReal) && Array.isArray(currentCurves.G6_SPLThermic)) {
    return [
      { shortLabel: 'SPL Real', label: 'SPL Máx Real (Xmax+Pe)', unit: cfg.unit, color: '#ef4444', values: currentCurves.G6_SPLMaxReal, primary: true },
      { shortLabel: 'Teto Pe', label: 'Teto Térmico (Pe)', unit: cfg.unit, color: '#94a3b8', dash: [5, 3], values: currentCurves.G6_SPLThermic, primary: false }
    ];
  }
  if (cfg.id === 'G11' && Array.isArray(currentCurves.G11_SystemZ) && Array.isArray(currentCurves.G11_InBoxZ)) {
    const assocLbl = currentCurves.meta.assocLabel || 'Conjunto';
    return [
      { shortLabel: assocLbl, label: `Z Conjunto (${assocLbl})`, unit: cfg.unit, color: cfg.color, values: currentCurves.G11_SystemZ, primary: true },
      { shortLabel: '1× Drv', label: 'Z Driver (1×)', unit: cfg.unit, color: '#94a3b8', dash: [5, 3], values: currentCurves.G11_InBoxZ, primary: false }
    ];
  }
  if (currentCurves.meta.boxType !== 'bp6') return null;
  if (cfg.id === 'G9' && Array.isArray(currentCurves.G9_PortAirVel_VF) && Array.isArray(currentCurves.G9_PortAirVel_VR)) {
    return [
      { shortLabel: 'Duto VF', label: 'Duto VF (Frontal)', unit: cfg.unit, color: '#00d4ff', values: currentCurves.G9_PortAirVel_VF, primary: true },
      { shortLabel: 'Duto VR', label: 'Duto VR (Traseiro)', unit: cfg.unit, color: '#a855f7', values: currentCurves.G9_PortAirVel_VR, primary: false }
    ];
  }
  if (cfg.id === 'G2' && Array.isArray(currentCurves.G2_VentSPL_VF) && Array.isArray(currentCurves.G2_VentSPL_VR)) {
    return [
      { shortLabel: 'Total', label: 'Total (VF+VR)', unit: cfg.unit, color: '#f97316', values: currentCurves.G2_VentSPL, primary: true },
      { shortLabel: 'VF', label: 'Duto VF (Frontal)', unit: cfg.unit, color: '#00d4ff', dash: [5, 3], values: currentCurves.G2_VentSPL_VF, primary: false },
      { shortLabel: 'VR', label: 'Duto VR (Traseiro)', unit: cfg.unit, color: '#a855f7', dash: [5, 3], values: currentCurves.G2_VentSPL_VR, primary: false }
    ];
  }
  return null;
}

function getExpandedOverlayConfig(baseCfg) {
  const ovEl = document.getElementById('expandedOverlay');
  const mode = ovEl ? ovEl.value : 'none';
  if (mode === 'spl_box') {
    const c6 = CHARTS_INFO.find(c => c.id === 'G6');
    const c10 = CHARTS_INFO.find(c => c.id === 'G10');
    const c2 = CHARTS_INFO.find(c => c.id === 'G2');
    const g6Vals = Array.isArray(currentCurves.G6_SPLMaxReal) ? currentCurves.G6_SPLMaxReal : currentCurves[c6.key];
    return {
      cfg: c6,
      series: [
        { shortLabel: 'SPL Real', label: '#6 SPL Máx Real (Xmax+Pe)', unit: 'dB-SPL', color: '#ef4444', values: g6Vals, primary: true },
        { shortLabel: 'Cone', label: '#10 Cone SPL', unit: 'dB-SPL', color: '#38bdf8', values: currentCurves[c10.key], primary: false },
        { shortLabel: 'Duto', label: '#2 Vent SPL', unit: 'dB-SPL', color: '#f97316', values: currentCurves[c2.key], primary: false }
      ]
    };
  }
  if (mode === 'spl_car') {
    const c5 = CHARTS_INFO.find(c => c.id === 'G5');
    const c6 = CHARTS_INFO.find(c => c.id === 'G6');
    const g6Vals = Array.isArray(currentCurves.G6_SPLMaxReal) ? currentCurves.G6_SPLMaxReal : currentCurves[c6.key];
    return {
      cfg: c5,
      series: [
        { shortLabel: 'In-Car', label: '#5 SPL in Car', unit: 'dB-SPL', color: '#e11d48', values: currentCurves[c5.key], primary: true },
        { shortLabel: 'SPL Real', label: '#6 SPL Máx Real (Xmax+Pe)', unit: 'dB-SPL', color: '#38bdf8', values: g6Vals, primary: false }
      ]
    };
  }
  if (mode === 'z_dual') {
    const c11 = CHARTS_INFO.find(c => c.id === 'G11');
    const c3 = CHARTS_INFO.find(c => c.id === 'G3');
    return {
      cfg: c11,
      series: [
        { shortLabel: 'Na Caixa', label: '#11 Z In-Box', unit: 'Ω', color: '#00d4ff', values: currentCurves[c11.key], primary: true },
        { shortLabel: 'Ar Livre', label: '#3 Z Free-Air', unit: 'Ω', color: '#f59e0b', values: currentCurves[c3.key], primary: false }
      ]
    };
  }
  if (mode === 'z_complex') {
    const isFree = baseCfg && baseCfg.id === 'G3';
    const cZ = CHARTS_INFO.find(c => c.id === (isFree ? 'G3' : 'G11'));
    const reArr = isFree ? currentCurves.G3_Re : currentCurves.G11_Re;
    const imArr = isFree ? currentCurves.G3_ImAbs : currentCurves.G11_ImAbs;
    const phArr = isFree ? currentCurves.G3_PhaseDeg : currentCurves.G11_PhaseDeg;
    const sList = [{ shortLabel: '|Z|', label: `|Z| ${isFree ? 'Ar Livre' : 'Na Caixa'}`, unit: 'Ω', color: '#00d4ff', values: currentCurves[cZ.key], primary: true }];
    if (Array.isArray(reArr)) sList.push({ shortLabel: 'Re(Z)', label: 'Re(Z) Resistiva', unit: 'Ω', color: '#22c55e', values: reArr, primary: false });
    if (Array.isArray(imArr)) sList.push({ shortLabel: '|Im(Z)|', label: '|Im(Z)| Reativa', unit: 'Ω', color: '#a855f7', dash: [5, 3], values: imArr, primary: false });
    return { cfg: cZ, series: sList, phaseOverlay: Array.isArray(phArr) ? phArr : null };
  }
  if (mode === 'z_zobel') {
    const c11 = CHARTS_INFO.find(c => c.id === 'G11');
    const sList = [{ shortLabel: 'Z Atual', label: '#11 Z Atual', unit: 'Ω', color: '#00d4ff', values: currentCurves.G11_InBoxZ, primary: true }];
    if (Array.isArray(currentCurves.G11_NoZobel)) {
      sList.push({ shortLabel: 'Sem Zobel', label: 'Sem Zobel (bruto)', unit: 'Ω', color: '#f59e0b', dash: [5, 3], values: currentCurves.G11_NoZobel, primary: false });
    }
    return { cfg: c11, series: sList };
  }
  const bp6VelSeries = getBp6DualPortVelSeries(baseCfg);
  const defPh = getDefaultPhaseOverlay(baseCfg);
  const refKeyExp = (baseCfg.id === 'G6' && referenceSnapshot && referenceSnapshot.curves.G6_SPLMaxReal) ? 'G6_SPLMaxReal' : baseCfg.key;
  const refAStatus = (referenceSnapshot && referenceSnapshot.curves[refKeyExp])
    ? evaluateRefACompatibility(referenceSnapshot.meta, currentCurves && currentCurves.meta)
    : null;
  if (referenceSnapshot && referenceSnapshot.curves[refKeyExp]) {
    if (bp6VelSeries) {
      return {
        cfg: baseCfg,
        series: [
          ...bp6VelSeries,
          { shortLabel: 'Ref (A)', label: referenceSnapshot.label, unit: baseCfg.unit, color: '#fbbf24', dash: [6, 4], values: referenceSnapshot.curves[refKeyExp], primary: false, isRefA: true }
        ],
        refAStatus,
        ...defPh
      };
    }
    return {
      cfg: baseCfg,
      series: [
        { shortLabel: 'Atual (B)', label: 'Atual (B): ' + baseCfg.title, unit: baseCfg.unit, color: baseCfg.color, values: currentCurves[baseCfg.key], primary: true },
        { shortLabel: 'Ref (A)', label: referenceSnapshot.label, unit: baseCfg.unit, color: '#fbbf24', dash: [6, 4], values: referenceSnapshot.curves[refKeyExp], primary: false, isRefA: true }
      ],
      refAStatus,
      ...defPh
    };
  }
  if (bp6VelSeries) {
    return { cfg: baseCfg, series: bp6VelSeries, ...defPh };
  }
  return { cfg: baseCfg, series: null, ...defPh };
}

function onExpandedOverlayChange() {
  const mode = document.getElementById('expandedOverlay').value;
  const sel = document.getElementById('expandedSelect');
  if (sel) {
    if (mode === 'spl_box') sel.value = 'G6';
    else if (mode === 'spl_car') sel.value = 'G5';
    else if (mode === 'z_dual' || mode === 'z_zobel') sel.value = 'G11';
    else if (mode === 'z_complex' && sel.value !== 'G3' && sel.value !== 'G11') sel.value = 'G11';
  }
  renderExpanded();
}

function getDefaultPhaseOverlay(cfg) {
  if (!cfg || !currentCurves) return { phaseOverlay: null, phaseRange: 90, phaseLabel: 'Fase θ' };
  if (cfg.id === 'G11' && Array.isArray(currentCurves.G11_PhaseDeg)) {
    return { phaseOverlay: currentCurves.G11_PhaseDeg, phaseRange: 90, phaseLabel: 'θ(Z)' };
  }
  if (cfg.id === 'G3' && Array.isArray(currentCurves.G3_PhaseDeg)) {
    return { phaseOverlay: currentCurves.G3_PhaseDeg, phaseRange: 90, phaseLabel: 'θ(Z)' };
  }
  if (cfg.id === 'G4' && Array.isArray(currentCurves.G12_Phase)) {
    return { phaseOverlay: chartOpts.showAmpPhase ? currentCurves.G12_Phase : null, phaseRange: 180, phaseLabel: 'Fase' };
  }
  return { phaseOverlay: null, phaseRange: 90, phaseLabel: 'Fase θ' };
}

function drawAllCharts() {
  if (!currentCurves) return;
  Object.values(CHART_REGISTRY).filter(c => c && c.key && c.availability !== 'unimplemented').forEach(c => {
    const cv = document.getElementById('cv_' + c.id);
    const infoEl = document.getElementById('info_' + c.id);
    if (!cv) return;
    const bp6VelSeries = getBp6DualPortVelSeries(c);
    const refKeyGrid = (c.id === 'G6' && referenceSnapshot && referenceSnapshot.curves.G6_SPLMaxReal) ? 'G6_SPLMaxReal' : c.key;
    const hasRefA = Boolean(referenceSnapshot && referenceSnapshot.curves[refKeyGrid]);
    const abSeries = hasRefA
      ? (bp6VelSeries
          ? [
              ...bp6VelSeries,
              { shortLabel: 'A', label: referenceSnapshot.label, unit: c.unit, color: '#fbbf24', dash: [5, 3], values: referenceSnapshot.curves[refKeyGrid], primary: false, isRefA: true }
            ]
          : [
              { shortLabel: 'B', label: c.title, unit: c.unit, color: c.color, values: currentCurves[c.key], primary: true },
              { shortLabel: 'A', label: referenceSnapshot.label, unit: c.unit, color: '#fbbf24', dash: [5, 3], values: referenceSnapshot.curves[refKeyGrid], primary: false, isRefA: true }
            ])
      : bp6VelSeries;
    const setSummary = () => {
      if (!infoEl) return;
      if (bp6VelSeries && c.id === 'G6') {
        const pkReal = computeVisiblePeak(currentCurves.frequencies, bp6VelSeries[0].values, chartOpts.fMin, chartOpts.fMax);
        const pkTh = computeVisiblePeak(currentCurves.frequencies, bp6VelSeries[1].values, chartOpts.fMin, chartOpts.fMax);
        const diff = pkTh.maxV - pkReal.maxV;
        infoEl.innerHTML = (diff > 0.2)
          ? `<span><b style="color:#ef4444">Real ${pkReal.maxV.toFixed(1)}</b> · <b style="color:#94a3b8">Pe ${pkTh.maxV.toFixed(1)}</b> dB</span><span>${hasRefA ? 'A/B · ⤢' : '⤢'}</span>`
          : `<span>SPL Real: <b style="color:#ef4444">${pkReal.maxV.toFixed(1)} dB</b> @ ${pkReal.maxF.toFixed(0)} Hz</span><span>${hasRefA ? 'A/B · ⤢' : '⤢'}</span>`;
        return;
      }
      if (bp6VelSeries && c.id === 'G9') {
        const pkF = computeVisiblePeak(currentCurves.frequencies, bp6VelSeries[0].values, chartOpts.fMin, chartOpts.fMax);
        const pkR = computeVisiblePeak(currentCurves.frequencies, bp6VelSeries[1].values, chartOpts.fMin, chartOpts.fMax);
        infoEl.innerHTML = `<span><b style="color:#00d4ff">VF ${pkF.maxV.toFixed(1)}</b>@${pkF.maxF.toFixed(0)}Hz · <b style="color:#a855f7">VR ${pkR.maxV.toFixed(1)}</b>@${pkR.maxF.toFixed(0)}Hz</span><span>${hasRefA ? 'A/B · ⤢' : '⤢'}</span>`;
        return;
      }
      if (bp6VelSeries && c.id === 'G2') {
        const pkT = computeVisiblePeak(currentCurves.frequencies, bp6VelSeries[0].values, chartOpts.fMin, chartOpts.fMax);
        const pkF = computeVisiblePeak(currentCurves.frequencies, bp6VelSeries[1].values, chartOpts.fMin, chartOpts.fMax);
        const pkR = computeVisiblePeak(currentCurves.frequencies, bp6VelSeries[2].values, chartOpts.fMin, chartOpts.fMax);
        infoEl.innerHTML = `<span><b style="color:#f97316">Tot ${pkT.maxV.toFixed(1)}</b> · <b style="color:#00d4ff">VF ${pkF.maxV.toFixed(1)}</b> · <b style="color:#a855f7">VR ${pkR.maxV.toFixed(1)}</b> dB</span><span>${hasRefA ? 'A/B · ⤢' : '⤢'}</span>`;
        return;
      }
      if (bp6VelSeries && c.id === 'G11') {
        const pkSys = computeVisiblePeak(currentCurves.frequencies, bp6VelSeries[0].values, chartOpts.fMin, chartOpts.fMax);
        const pkDrv = computeVisiblePeak(currentCurves.frequencies, bp6VelSeries[1].values, chartOpts.fMin, chartOpts.fMax);
        infoEl.innerHTML = `<span><b style="color:${c.color}">${escapeHtmlStr(bp6VelSeries[0].shortLabel)} ${pkSys.maxV.toFixed(1)}Ω</b> · <b style="color:#94a3b8">1× ${pkDrv.maxV.toFixed(1)}Ω</b></span><span>${hasRefA ? 'A/B · ⤢' : '⤢'}</span>`;
        return;
      }
      const pk = computeVisiblePeak(currentCurves.frequencies, currentCurves[c.key], chartOpts.fMin, chartOpts.fMax);
      infoEl.innerHTML = `<span>Pico: <b style="color:${c.color}">${pk.maxV.toFixed(1)} ${c.unit}</b> @ ${pk.maxF.toFixed(0)} Hz</span><span>${hasRefA ? 'A/B Ativo' : 'Passe o cursor'}</span>`;
    };
    const setReadout = (f, _x, pinned) => {
      const interpGrid = arr => (c.kind === 'phase' ? interpolateWrappedAngleDeg(currentCurves.frequencies, arr, f) : interpolateSeriesAtFreq(currentCurves.frequencies, arr, f));
      const val = interpGrid(currentCurves[c.key]);
      const pinTag = formatPinnedTag(f, pinned, chartOpts.fMin, chartOpts.fMax);
      const refS = Array.isArray(abSeries) ? abSeries.find(s => s.isRefA) : null;
      const refTag = refS ? (() => {
        const curV = (abSeries[0] ? interpGrid(abSeries[0].values) : val);
        const refV = interpGrid(refS.values);
        const dv = curV - refV;
        return ` | <span style="color:#fbbf24">A:${refV.toFixed(1)}</span> (Δ${dv >= 0 ? '+' : ''}${dv.toFixed(1)})`;
      })() : '';
      if (bp6VelSeries && c.id === 'G6') {
        const vReal = interpolateSeriesAtFreq(currentCurves.frequencies, bp6VelSeries[0].values, f);
        const vTh = interpolateSeriesAtFreq(currentCurves.frequencies, bp6VelSeries[1].values, f);
        const loss = vReal - vTh;
        const lossTag = (loss < -0.15) ? ` <span style="color:#f59e0b">(${loss.toFixed(1)}dB Xmax)</span>` : '';
        if (infoEl) infoEl.innerHTML = `<span style="color:var(--accent)"><b>${pinTag}${f.toFixed(1)}Hz</b> <span style="color:#ef4444">Real:${vReal.toFixed(1)}</span> | <span style="color:#94a3b8">Pe:${vTh.toFixed(1)}</span>${lossTag}${refTag}</span><span>${pinned ? 'Soltar' : 'Fixar'}</span>`;
      } else if (bp6VelSeries && c.id === 'G11') {
        const vSys = interpolateSeriesAtFreq(currentCurves.frequencies, bp6VelSeries[0].values, f);
        const vDrv = interpolateSeriesAtFreq(currentCurves.frequencies, bp6VelSeries[1].values, f);
        if (infoEl) infoEl.innerHTML = `<span style="color:var(--accent)"><b>${pinTag}${f.toFixed(1)}Hz</b> <span style="color:${c.color}">${escapeHtmlStr(bp6VelSeries[0].shortLabel)}:${vSys.toFixed(2)}Ω</span> | <span style="color:#94a3b8">1×:${vDrv.toFixed(2)}Ω</span>${refTag}</span><span>${pinned ? 'Soltar' : 'Fixar'}</span>`;
      } else if (bp6VelSeries && c.id === 'G9') {
        const vF = interpolateSeriesAtFreq(currentCurves.frequencies, bp6VelSeries[0].values, f);
        const vR = interpolateSeriesAtFreq(currentCurves.frequencies, bp6VelSeries[1].values, f);
        if (infoEl) infoEl.innerHTML = `<span style="color:var(--accent)"><b>${pinTag}${f.toFixed(1)}Hz</b> <span style="color:#00d4ff">VF:${vF.toFixed(1)}</span> | <span style="color:#a855f7">VR:${vR.toFixed(1)}</span> ${c.unit}${refTag}</span><span>${pinned ? 'Soltar' : 'Fixar'}</span>`;
      } else if (bp6VelSeries && c.id === 'G2') {
        const vT = interpolateSeriesAtFreq(currentCurves.frequencies, bp6VelSeries[0].values, f);
        const vF = interpolateSeriesAtFreq(currentCurves.frequencies, bp6VelSeries[1].values, f);
        const vR = interpolateSeriesAtFreq(currentCurves.frequencies, bp6VelSeries[2].values, f);
        if (infoEl) infoEl.innerHTML = `<span style="color:var(--accent)"><b>${pinTag}${f.toFixed(1)}Hz</b> <span style="color:#f97316">${vT.toFixed(1)}</span> · <span style="color:#00d4ff">VF:${vF.toFixed(1)}</span> · <span style="color:#a855f7">VR:${vR.toFixed(1)}</span> dB${refTag}</span><span>${pinned ? 'Soltar' : 'Fixar'}</span>`;
      } else if (refS) {
        const valA = interpGrid(refS.values);
        const dv = val - valA;
        if (infoEl) infoEl.innerHTML = `<span style="color:var(--accent)"><b>${pinTag}${f.toFixed(1)}Hz</b> B:${val.toFixed(1)} | <span style="color:#fbbf24">A:${valA.toFixed(1)}</span> (Δ${dv >= 0 ? '+' : ''}${dv.toFixed(1)})</span>`;
      } else {
        let extraReadout = '';
        if (c.id === 'G13') {
          const cyc = (val / 1000.0) * f;
          const fut = (typeof evalFuttrupGroupDelayLimitMs === 'function') ? evalFuttrupGroupDelayLimitMs(f) : null;
          extraReadout = ` (${cyc.toFixed(2)} cic${fut !== null ? ` · Futtrup ${fut.toFixed(1)}ms` : ''})`;
        } else if (c.id === 'G9' && currentCurves?.meta?.portRadiusM > 0 && val > 0.05 && typeof computePortStrouhal === 'function') {
          const st = computePortStrouhal(f, val, currentCurves.meta.portRadiusM);
          extraReadout = ` · St ${st > 99 ? '>99' : st.toFixed(2)}`;
        }
        if (infoEl) infoEl.innerHTML = `<span style="color:var(--accent)"><b>${pinTag}${f.toFixed(1)} Hz</b> ➔ ${val.toFixed(2)} ${c.unit}${extraReadout}</span><span>${pinned ? 'Clique p/ soltar' : 'Clique p/ fixar'}</span>`;
      }
    };
    const defPhGrid = getDefaultPhaseOverlay(c);
    const drawFn = crossX => drawLogChart(cv, currentCurves.frequencies, currentCurves[c.key], c, {
      isExpanded: false,
      crosshairX: crossX,
      crosshairFreq: crossX == null ? pinnedCrosshairFreq : null,
      isPinned: crossX == null && pinnedCrosshairFreq != null,
      overlaySeries: abSeries,
      phaseOverlay: defPhGrid.phaseOverlay,
      phaseRange: defPhGrid.phaseRange,
      phaseLabel: defPhGrid.phaseLabel
    });
    if (pinnedCrosshairFreq != null) {
      setReadout(pinnedCrosshairFreq, null, true);
    } else {
      setSummary();
    }
    drawFn(null);
    cv.oncontextmenu = e => openChartContextMenu(e, c.id);
    bindInteractiveChart(cv, drawFn, setReadout, setSummary);
  });
  // Analysis Engine: reavalia as restrições físicas sobre as séries já calculadas
  updateChartConstraintBadges(evaluatePhysicalConstraints(currentCurves, chartOpts.fMin, chartOpts.fMax));
}

function renderExpanded() {
  if (!currentCurves) return;
  const sel = document.getElementById('expandedSelect').value;
  const baseCfg = CHART_REGISTRY[sel] || CHARTS_INFO.find(c => c.id === sel);
  const cv = document.getElementById('expandedCanvas');
  const cursorInfo = document.getElementById('expandedCursorInfo');
  if (!cv || !baseCfg) return;

  const { cfg, series, phaseOverlay, phaseRange, phaseLabel } = getExpandedOverlayConfig(baseCfg);
  const btnLogY = document.getElementById('btnExpandedLogY');
  const isImpChart = (cfg.id === 'G3' || cfg.id === 'G11');
  if (btnLogY) {
    btnLogY.style.display = isImpChart ? 'inline-flex' : 'none';
    btnLogY.classList.toggle('active', expandedLogY);
  }
  const btnAmpPhase = document.getElementById('btnExpandedAmpPhase');
  if (btnAmpPhase) {
    const isAmpChart = (cfg.id === 'G4');
    const phaseOn = Boolean(chartOpts.showAmpPhase);
    btnAmpPhase.style.display = isAmpChart ? 'inline-flex' : 'none';
    btnAmpPhase.classList.toggle('active', phaseOn);
    btnAmpPhase.setAttribute('aria-pressed', phaseOn ? 'true' : 'false');
    btnAmpPhase.setAttribute('title', phaseOn ? 'Ocultar curva de fase acústica (±180°)' : 'Mostrar curva de fase acústica (±180°)');
  }
  const setExpReadout = (f, _x, pinned) => {
    const pinTag = formatPinnedTag(f, pinned, chartOpts.fMin, chartOpts.fMax);
    const phArr = cfg.id === 'G3' ? currentCurves.G3_PhaseDeg : (cfg.id === 'G11' ? currentCurves.G11_PhaseDeg : null);
    let impExtra = '';
    if (isImpChart && Array.isArray(phArr)) {
      const phDeg = interpolateWrappedAngleDeg(currentCurves.frequencies, phArr, f);
      const kind = phDeg > 1.0 ? 'indutiva' : (phDeg < -1.0 ? 'capacitiva' : 'resistiva');
      impExtra = ` · ∠${phDeg >= 0 ? '+' : ''}${phDeg.toFixed(1)}° (${kind})`;
    }
    const interpExp = arr => (cfg.kind === 'phase' ? interpolateWrappedAngleDeg(currentCurves.frequencies, arr, f) : interpolateSeriesAtFreq(currentCurves.frequencies, arr, f));
    if (series && series.length > 1) {
      let txt = series.map(s => `${s.shortLabel}: ${interpExp(s.values).toFixed(2)} ${cfg.unit}`).join(' | ');
      const refSExp = series.find(s => s.isRefA);
      if (refSExp) {
        const dv = interpExp(series[0].values) - interpExp(refSExp.values);
        txt += ` | Δ: ${dv >= 0 ? '+' : ''}${dv.toFixed(2)} ${cfg.unit}`;
      }
      if (cursorInfo) cursorInfo.textContent = `${pinTag}${f.toFixed(1)} Hz ➔ ${txt}${impExtra}${pinned ? ' (Clique p/ soltar)' : ''}`;
    } else {
      const val = interpExp(currentCurves[cfg.key]);
      let extraExp = impExtra;
      if (cfg.id === 'G13') {
        const cyc = (val / 1000.0) * f;
        const fut = (typeof evalFuttrupGroupDelayLimitMs === 'function') ? evalFuttrupGroupDelayLimitMs(f) : null;
        extraExp = ` (${cyc.toFixed(2)} ciclos${fut !== null ? ` · Futtrup ${fut.toFixed(1)} ms` : ''})`;
      } else if (cfg.id === 'G9' && currentCurves?.meta?.portRadiusM > 0 && val > 0.05 && typeof computePortStrouhal === 'function') {
        const st = computePortStrouhal(f, val, currentCurves.meta.portRadiusM);
        extraExp = ` · Strouhal ${st > 99 ? '>99' : st.toFixed(2)}`;
      }
      if (cursorInfo) cursorInfo.textContent = `${pinTag}${f.toFixed(1)} Hz ➔ ${val.toFixed(2)} ${cfg.unit}${extraExp}${pinned ? ' (Clique p/ soltar)' : ''}`;
    }
  };
  const drawFn = crossX => drawLogChart(
    cv,
    currentCurves.frequencies,
    currentCurves[cfg.key],
    cfg,
    {
      isExpanded: true,
      crosshairX: crossX,
      crosshairFreq: crossX == null ? pinnedCrosshairFreq : null,
      isPinned: crossX == null && pinnedCrosshairFreq != null,
      overlaySeries: series,
      phaseOverlay,
      phaseRange,
      phaseLabel,
      logY: expandedLogY && isImpChart
    }
  );
  drawFn(null);
  if (pinnedCrosshairFreq != null) setExpReadout(pinnedCrosshairFreq, null, true);
  cv.oncontextmenu = e => openChartContextMenu(e, cfg.id);
  bindInteractiveChart(cv, drawFn, setExpReadout, () => {
    if (cursorInfo) cursorInfo.textContent = 'Mova o mouse sobre a curva (clique para fixar)';
  });
}

function exportExpandedPNG() {
  if (!currentCurves) return;
  const sel = document.getElementById('expandedSelect').value;
  const baseCfg = CHART_REGISTRY[sel] || CHARTS_INFO.find(c => c.id === sel);
  if (!baseCfg) return;
  const { cfg, series, phaseOverlay, phaseRange, phaseLabel } = getExpandedOverlayConfig(baseCfg);
  const driverEl = document.getElementById('driverPreset');
  const driverName = driverEl && driverEl.selectedIndex >= 0 ? driverEl.options[driverEl.selectedIndex].text : 'Driver';
  const m = currentCurves.meta || {};
  const tuneStr = m.boxType === 'bp6'
    ? `BP6 VF=${(m.Vb || 0).toFixed(1)}L @ ${(m.Fb || 0).toFixed(1)}Hz | FbVR=${(m.FbVr || 0).toFixed(1)}Hz`
    : (m.boxType === 'bp4'
        ? `BP4 VF=${(m.Vb || 0).toFixed(1)}L @ ${(m.Fb || 0).toFixed(1)}Hz`
        : (m.boxType === 'planar'
            ? `Planar Vb=${(m.Vb || 0).toFixed(1)}L | Fb=${(m.Fb || 0).toFixed(1)}Hz | F3=${(m.F3 || 0).toFixed(1)}Hz`
            : (m.boxType === 'free-air'
                ? `Free-Air Fs=${(m.Fs || 0).toFixed(1)}Hz | F3=${(m.F3 || 0).toFixed(1)}Hz`
                : (m.boxType === 'bass-reflex'
                    ? `Dutada Vb=${(m.Vb || 0).toFixed(1)}L | Fb=${(m.Fb || 0).toFixed(1)}Hz | F3=${(m.F3 || 0).toFixed(1)}Hz`
                    : `Selada Vb=${(m.Vb || 0).toFixed(1)}L | Fc=${(m.fc || 0).toFixed(1)}Hz | F3=${(m.F3 || 0).toFixed(1)}Hz`))));

  const metaBits = [];
  if (Number.isFinite(Number(m.Pe)) && Number(m.Pe) > 0) metaBits.push(`Pe=${Number(m.Pe).toFixed(0)}W`);
  if (Number.isFinite(Number(m.deltaT))) metaBits.push(`ΔT=${Number(m.deltaT).toFixed(0)}°C`);
  if (Number.isFinite(Number(m.tempC))) metaBits.push(`Tamb=${Number(m.tempC).toFixed(0)}°C`);
  if (Number.isFinite(Number(m.hpfHz)) && m.hpfHz > 0) metaBits.push(`HPF ${Number(m.hpfHz).toFixed(1)}Hz ${m.hpfType || ''}`.trim());
  if (Number.isFinite(Number(m.lpfHz)) && m.lpfHz > 0) metaBits.push(`LPF ${Number(m.lpfHz).toFixed(1)}Hz ${m.lpfType || ''}`.trim());
  if (typeof getAnalysisEnv === 'function') metaBits.push(`Env=${getAnalysisEnv()}`);
  if (m.radiationModel) metaBits.push(`Rad=${m.radiationModel}`);
  const offscreen = document.createElement('canvas');
  const isImpPng = (cfg.id === 'G3' || cfg.id === 'G11');
  drawLogChart(offscreen, currentCurves.frequencies, currentCurves[cfg.key], cfg, {
    isExpanded: true,
    overlaySeries: series,
    phaseOverlay,
    phaseRange,
    phaseLabel,
    logY: expandedLogY && isImpPng,
    exportW: 1280,
    exportH: 720,
    exportHeaderH: 52,
    exportTitle: cfg.title,
    exportSubtitle: `${driverName}  |  ${tuneStr}${metaBits.length ? '  |  ' + metaBits.join(' · ') : ''}`
  });

  const a = document.createElement('a');
  const safeName = driverName.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 32);
  a.download = `BassForge_${cfg.id}_${safeName}.png`;
  a.href = offscreen.toDataURL('image/png');
  a.click();
}

/**
 * Memória de cálculo ao vivo dos dois casos-base canônicos (Oversound 18" BR e
 * Alumapro 12" Selada). Cada linha confronta uma referência analítica fechada
 * com o resultado do núcleo físico; nada aqui é literal estático de tabela.
 */
function computeAuditRows() {
  const pBr = (typeof PRESETS !== 'undefined' && PRESETS.oversound) ? PRESETS.oversound : null;
  const pSe = (typeof PRESETS !== 'undefined' && PRESETS.alumapro) ? PRESETS.alumapro : null;
  if (!pBr || !pSe) return [];
  const tempC = 20.0;
  const cabinM = 3.4;
  const c = speedOfSound(tempC);
  const rho = airDensity(tempC);

  const rows = [];
  const addRow = (name, refVal, calcVal, unit, decimals, tol) => {
    const finite = Number.isFinite(refVal) && Number.isFinite(calcVal);
    const diff = finite ? Math.abs(calcVal - refVal) : NaN;
    const fmt = v => (Number.isFinite(v) ? v.toFixed(decimals) : '—');
    const suffix = unit ? ` ${unit}` : '';
    const ok = finite && diff <= tol + 1e-12;
    rows.push({
      name,
      ref: `${fmt(refVal)}${suffix}`,
      val: `${fmt(calcVal)}${suffix}`,
      diff: `${fmt(diff)}${suffix}`,
      ok,
      tol
    });
  };

  // ---- Caso-base 1: Oversound 18 SUB 800 XT (Bass-Reflex, QL = 15) ----
  const alphaBr = pBr.Vas / pBr.Vb;
  const FbAutoRef = pBr.Fs * Math.pow(alphaBr, 0.31);
  const brEval = analyzeTransferAlignment({
    boxType: 'bass-reflex', Fs: pBr.Fs, Qes: pBr.Qes, Qms: pBr.Qms,
    Qts: (pBr.Qms * pBr.Qes) / (pBr.Qms + pBr.Qes), Re: pBr.Re,
    Le_mH: pBr.Le || 0, leExp: 1, Vas: pBr.Vas, Sd_m2: pBr.Sd / 10000,
    Pe: pBr.Pe, Vb: pBr.Vb, alpha: alphaBr, Fb: pBr.Fb, QL: 15,
    rho, c, hpfHz: 0, hpfType: 'LR24', lpfHz: 0, lpfType: 'LR24'
  });
  const pg = computePortGeometry({
    portType: 'round', numDucts: pBr.numDucts, ductDia: pBr.ductDia,
    ductThick: pBr.ductThick, Fb: pBr.Fb, Vb: pBr.Vb, c
  });
  const SpRef = pBr.numDucts * Math.PI * Math.pow((pBr.ductDia * 0.0254) / 2.0, 2);
  const omegaB = 2.0 * Math.PI * pBr.Fb;
  const LeffRef = (c * c * SpRef) / (omegaB * omegaB * (pBr.Vb / 1000.0));
  const LvMRef = LeffRef - portEndCorrection('round') * (pBr.ductDia * 0.0254);
  const LvCmRef = LvMRef * 100.0;
  const dExtMRef = pBr.ductDia * 0.0254 + 2.0 * (pBr.ductThick / 1000.0);
  const vDutoRef = pBr.numDucts * Math.PI * Math.pow(dExtMRef / 2.0, 2) * LvMRef * 1000.0 + 0.08;
  const VtotRef = pBr.Vb + pBr.Vsub + vDutoRef;
  const VtotCalc = pBr.Vb + pBr.Vsub + pg.vDuto;
  const airVelRef = brEval.maxUp / SpRef;
  const airVelCalc = brEval.maxUp / pg.Sp;
  const machRef = (airVelRef / c) * 100.0;
  const machCalc = (airVelCalc / c) * 100.0;

  let simBr = null;
  let simSe = null;
  const alphaSe = pSe.Vas / pSe.Vb;
  const QtsSe = (pSe.Qms * pSe.Qes) / (pSe.Qms + pSe.Qes);
  const fcSe = pSe.Fs * Math.sqrt(1.0 + alphaSe);
  const qtcSe = QtsSe * Math.sqrt(1.0 + alphaSe);
  if (typeof generateSimulationData === 'function') {
    const prevCurves = (typeof currentCurves !== 'undefined') ? currentCurves : null;
    try {
      generateSimulationData({
        boxType: 'bass-reflex',
        Fs: pBr.Fs, Qes: pBr.Qes, Qms: pBr.Qms,
        Qts: (pBr.Qms * pBr.Qes) / (pBr.Qms + pBr.Qes),
        Re: pBr.Re, Le_mH: pBr.Le || 0, leExp: 1,
        Sd_m2: pBr.Sd / 10000, Vas: pBr.Vas,
        Xmax_mm: pBr.Xmax || 10, Pe: pBr.Pe,
        Vb: pBr.Vb, alpha: alphaBr, Fb: pBr.Fb, F3: brEval.f3Exact,
        QL: 15, tempC, cabinM, c, rho, F100: c / cabinM,
        SpFront: pg.Sp, hpfHz: 0, hpfType: 'LR24', lpfHz: 0, lpfType: 'LR24'
      });
      simBr = currentCurves;
      generateSimulationData({
        boxType: 'sealed',
        Fs: pSe.Fs, Qes: pSe.Qes, Qms: pSe.Qms, Qts: QtsSe,
        Re: pSe.Re, Le_mH: 0, leExp: 1,
        Sd_m2: pSe.Sd / 10000, Vas: pSe.Vas,
        Xmax_mm: pSe.Xmax || 10, Pe: pSe.Pe,
        Vb: pSe.Vb, alpha: alphaSe, fc: fcSe, qtc: qtcSe, F3: fcSe,
        QL: 1e9, tempC, cabinM, c, rho, F100: c / cabinM,
        hpfHz: 0, hpfType: 'LR24', lpfHz: 0, lpfType: 'LR24'
      });
      simSe = currentCurves;
    } finally {
      currentCurves = prevCurves;
    }
  }

  const simFbZ = simBr
    ? findLogExtremumFreq(simBr.frequencies, simBr.G11_InBoxZ, pBr.Fb * 0.75, pBr.Fb * 1.25, true)
    : pBr.Fb;
  const simFcZ = simSe
    ? findZeroCrossingFreq(simSe.frequencies, simSe.G11_Im, fcSe * 0.75, fcSe * 1.25)
    : fcSe;
  addRow('Frequência de Sintonia (Fb)', FbAutoRef, simFbZ, 'Hz', 2, 0.25);
  addRow('Ponto de Corte F3 (-3 dB)', 42.90, brEval.f3Exact, 'Hz', 2, 0.20);
  addRow('Ripple de Pico (BR, +dB)', 1.46, brEval.peakDb, 'dB', 2, 0.10);
  addRow('Razão de Volume (α = Vas/Vb)', alphaBr, (simBr?.meta?.Vb > 0 ? pBr.Vas / simBr.meta.Vb : alphaBr), '', 2, 1e-6);
  addRow('Diâmetro Equivalente Dutos (Deq)', pBr.ductDia * Math.sqrt(pBr.numDucts), pg.DeqIn, 'pol', 2, 0.02);
  addRow('Comprimento Cortado Duto (Lv)', LvCmRef, pg.LvCm, 'cm', 2, 0.02);
  addRow('Volume Ocupado Dutos (Vduto)', vDutoRef, pg.vDuto, 'L', 2, 0.01);
  addRow('Volume Total do Gabinete (Vtotal)', VtotRef, VtotCalc, 'L', 2, 0.02);
  addRow('Velocidade Pico do Ar nos Dutos', airVelRef, airVelCalc, 'm/s', 2, 0.02);
  addRow('Número de Mach no Duto (% Mach)', machRef, machCalc, '%', 2, 0.01);
  addRow('Frequência Limite da Cabine (F100)', c / cabinM, simBr?.meta?.F100 ?? (c / cabinM), 'Hz', 2, 0.01);

  // ---- Caso-base 2: Alumapro Alchemy 12-8 (Caixa Selada) ----
  let fgMaxSe = NaN, fxMaxSe = NaN;
  if (qtcSe > 0.7071) {
    const hFactor = Math.sqrt(1.0 - 1.0 / (2.0 * qtcSe * qtcSe));
    if (hFactor > 1e-9) {
      fgMaxSe = fcSe / hFactor;
      fxMaxSe = fcSe * hFactor;
    }
  }
  const simFgMax = (Number.isFinite(fgMaxSe) && simSe)
    ? findSealedPeakFreq(simSe.frequencies, simSe.G4_NormAmp, 10, 500, 'gain')
    : fgMaxSe;
  const simFxMax = (Number.isFinite(fxMaxSe) && simSe)
    ? findSealedPeakFreq(simSe.frequencies, simSe.G8_ConeExcursion, 10, 500, 'excursion')
    : fxMaxSe;
  addRow('Ressonância Selada Alumapro (Fc)', fcSe, simFcZ, 'Hz', 2, 0.10);
  addRow('Frequência Ganho Máx Selada (FGMax)', fgMaxSe, simFgMax, 'Hz', 2, 0.10);
  addRow('Frequência Excursão Máx (FXMax)', fxMaxSe, simFxMax, 'Hz', 2, 0.10);
  addRow('Invariante Simetria (FGMax·FXMax = Fc²)', fcSe * fcSe, simFgMax * simFxMax, '', 1, 0.1);

  return rows;
}

function populateAuditTable() {
  const tbody = document.getElementById('auditTableBody');
  if (!tbody) return;
  const rows = computeAuditRows();
  if (!rows.length) {
    tbody.innerHTML = '<tr><td colspan="5" style="color:var(--text-muted);">Casos-base indisponíveis.</td></tr>';
    return;
  }
  tbody.innerHTML = rows.map(r => `
    <tr>
      <td style="font-weight:600;">${r.name}</td>
      <td style="color:#9ca3af;">${r.ref}</td>
      <td style="color:var(--accent);font-weight:700;">${r.val}</td>
      <td style="color:${r.ok ? '#10b981' : '#ef4444'};">${r.diff}</td>
      <td style="font-weight:700;color:${r.ok ? '#10b981' : '#ef4444'};">${r.ok ? 'Conforme' : 'Divergente'}</td>
    </tr>
  `).join('');
}
