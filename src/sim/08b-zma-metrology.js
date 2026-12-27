// ============================================================================
// METROLOGIA .ZMA: EXTRATOR THIELE-SMALL (4 MÉTODOS) & AUDITORIA DE CAIXA REAL
// ============================================================================
let zmaLabFreePts = null;
let zmaLabFreeName = '';
let zmaLabSecondPts = null;
let zmaLabBoxPts = null;
let zmaLabBoxName = '';
let lastZmaExtracted = null;

function parseNumericRowCols(rawLine) {
  const noComment = rawLine.replace(/\s+(?:#|\/\/|;|\*).*$/, '').trim();
  if (!noComment || !/^[+-]?(?:\d|\.\d)/.test(noComment)) return null;
  const isCommaCsv = noComment.includes(',') && !noComment.includes(';') && (
    /,\s+/.test(noComment) ||
    (!/\s/.test(noComment) && ((noComment.match(/,/g) || []).length >= 2 || /\d\.\d/.test(noComment))) ||
    ((noComment.match(/,/g) || []).length >= 2 && /\d\.\d/.test(noComment))
  );
  const hasDotDecimal = /\d\.\d/.test(noComment);
  const tokens = isCommaCsv
    ? noComment.split(/\s*,\s*/).map(tok => tok.trim())
    : noComment.split(/[\s;]+/).map(tok => {
      if (/^[+-]?\d{1,3}(?:,\d{3})+$/.test(tok)) return hasDotDecimal ? tok.replace(/,/g, '') : tok;
      if (hasDotDecimal) return tok;
      return tok.replace(/(\d),(\d)/g, '$1.$2');
    });
  if (tokens.length < 2) return null;
  const cols = [];
  for (let i = 0; i < tokens.length; i++) {
    if (!tokens[i]) continue;
    if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(tokens[i])) return null;
    const val = Number(tokens[i]);
    if (!Number.isFinite(val)) return null;
    cols.push(val);
  }
  return cols.length >= 2 ? cols : null;
}

function parseZmaText(text) {
  if (typeof text !== 'string' || !text.trim()) return [];
  const pts = [];
  const lines = text.split(/\r?\n/);
  let freqScale = 1.0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    if (!/^[+-]?(?:\d|\.\d)/.test(line)) {
      const hdr = line.replace(/^[#*;/]+\s*/, '');
      const col1 = hdr.split(/\t|,|\s{2,}/)[0] || '';
      if (/\bkhz\b/i.test(col1) && !/\bhz\b/i.test(col1) && /(?:freq|\(khz\)|\[khz\]|^khz\b)/i.test(col1)) {
        freqScale = 1000.0;
      }
      continue;
    }
    const cols = parseNumericRowCols(line);
    if (cols) {
      const freq = cols[0] * freqScale;
      const mag = cols[1];
      const phaseDeg = (cols.length >= 3 && Number.isFinite(cols[2])) ? cols[2] : 0.0;
      if (freq > 0 && freq <= 200000 && mag > 0 && mag < 1e6) {
        pts.push({ freq, mag, phaseDeg });
      }
    }
  }
  pts.sort((a, b) => a.freq - b.freq);
  const dedup = [];
  for (let i = 0; i < pts.length; i++) {
    if (dedup.length > 0 && Math.abs(pts[i].freq - dedup[dedup.length - 1].freq) < 1e-6) {
      dedup[dedup.length - 1] = pts[i];
    } else {
      dedup.push(pts[i]);
    }
  }
  return dedup;
}

// Regra IEC 60268-3 (Re >= 0.8 * Znom mínima): mapeia Re medida para impedância nominal padronizada
function inferNominalImpedanceIEC(reOhm) {
  const re = Number(reOhm);
  if (!Number.isFinite(re) || re <= 0) return 4;
  if (re < 1.6) return 1;
  if (re < 3.2) return 2;
  if (re < 6.4) return 4;
  if (re < 12.8) return 8;
  if (re < 25.6) return 16;
  if (re < 51.2) return 32;
  return 64;
}

function interpZmaPoint(pts, fTarget) {
  if (!Array.isArray(pts) || !pts.length || !(fTarget > 0)) return null;
  if (fTarget <= pts[0].freq) return { ...pts[0] };
  const last = pts[pts.length - 1];
  if (fTarget >= last.freq) return { ...last };
  let lo = 0;
  let hi = pts.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (pts[mid].freq <= fTarget) lo = mid;
    else hi = mid;
  }
  const l0 = Math.log10(pts[lo].freq);
  const l1 = Math.log10(pts[hi].freq);
  const t = (l1 > l0) ? ((Math.log10(fTarget) - l0) / (l1 - l0)) : 0.0;
  return {
    freq: fTarget,
    mag: pts[lo].mag + t * (pts[hi].mag - pts[lo].mag),
    phaseDeg: pts[lo].phaseDeg + t * (pts[hi].phaseDeg - pts[lo].phaseDeg)
  };
}

function refineExtremumLogQuad(pts, idx, isMin = false) {
  if (!pts || idx <= 0 || idx >= pts.length - 1) {
    return { freq: pts[idx].freq, val: pts[idx].mag };
  }
  const x0 = Math.log10(pts[idx - 1].freq), y0 = pts[idx - 1].mag;
  const x1 = Math.log10(pts[idx].freq),     y1 = pts[idx].mag;
  const x2 = Math.log10(pts[idx + 1].freq), y2 = pts[idx + 1].mag;
  const denom = (x0 - x1) * (x0 - x2) * (x1 - x2);
  if (Math.abs(denom) < 1e-18) return { freq: pts[idx].freq, val: y1 };
  const a = (x2 * (y1 - y0) + x1 * (y0 - y2) + x0 * (y2 - y1)) / denom;
  const b = (x2 * x2 * (y0 - y1) + x1 * x1 * (y2 - y0) + x0 * x0 * (y1 - y2)) / denom;
  if ((isMin && a <= 1e-9) || (!isMin && a >= -1e-9)) {
    return { freq: pts[idx].freq, val: y1 };
  }
  const xv = -b / (2.0 * a);
  if (xv < x0 || xv > x2) return { freq: pts[idx].freq, val: y1 };
  const c = (x1 * x2 * (x1 - x2) * y0 + x2 * x0 * (x2 - x0) * y1 + x0 * x1 * (x0 - x1) * y2) / denom;
  return { freq: Math.pow(10, xv), val: a * xv * xv + b * xv + c };
}

function findResonancePeakIdx(pts, maxFreqHz = 2500) {
  let pkIdx = -1;
  let pkMag = -1;
  // Prefere máximo local interior em [8, maxFreqHz] para não travar na subida HF de Le
  for (let i = 1; i < pts.length - 1; i++) {
    const f = pts[i].freq;
    if (f < 8 || f > maxFreqHz) continue;
    if (pts[i].mag > pts[i - 1].mag && pts[i].mag >= pts[i + 1].mag && pts[i].mag > pkMag) {
      pkMag = pts[i].mag;
      pkIdx = i;
    }
  }
  if (pkIdx >= 0) return pkIdx;
  for (let i = 1; i < pts.length - 1; i++) {
    if (pts[i].freq > maxFreqHz && pts[i].mag > pts[i - 1].mag && pts[i].mag >= pts[i + 1].mag && pts[i].mag > pkMag) {
      pkMag = pts[i].mag;
      pkIdx = i;
    }
  }
  if (pkIdx >= 0) return pkIdx;
  for (let i = 0; i < pts.length; i++) {
    if (pts[i].freq >= 8 && pts[i].freq <= maxFreqHz && pts[i].mag > pkMag) {
      pkMag = pts[i].mag;
      pkIdx = i;
    }
  }
  if (pkIdx >= 0) return pkIdx;
  for (let i = 0; i < pts.length; i++) {
    if (pts[i].mag > pkMag) { pkMag = pts[i].mag; pkIdx = i; }
  }
  return pkIdx;
}

function estimateReFromZma(pts, fPeakHint = null, diagOut = null) {
  if (!Array.isArray(pts) || !pts.length) return 4.0;
  let fPk = fPeakHint;
  if (!(fPk > 0)) {
    const idx = findResonancePeakIdx(pts, 1500);
    fPk = (idx >= 0) ? pts[idx].freq : pts[0].freq;
  }
  const hasPhase = pts.some(pt => Math.abs(pt.phaseDeg) > 0.5);
  const effR = pt => (hasPhase ? Math.max(0.05, pt.mag * Math.cos((pt.phaseDeg * Math.PI) / 180.0)) : pt.mag);
  const preVals = [];
  const postVals = [];
  for (let i = 0; i < pts.length; i++) {
    const f = pts[i].freq;
    if (hasPhase && Math.abs(pts[i].phaseDeg) > 70.0) continue;
    const rv = effR(pts[i]);
    if (f <= fPk * 0.40) preVals.push(rv);
    if (f >= fPk * 1.6 && f <= Math.max(fPk * 8.0, 500.0)) postVals.push(rv);
  }
  const smoothMin = arr => {
    if (!arr.length) return Infinity;
    if (arr.length < 3) return Math.min(...arr);
    let m = Infinity;
    for (let i = 1; i < arr.length - 1; i++) {
      const med = [arr[i - 1], arr[i], arr[i + 1]].sort((a, b) => a - b)[1];
      if (med < m) m = med;
    }
    return m;
  };
  const best = Math.min(smoothMin(preVals), smoothMin(postVals));
  if (Number.isFinite(best)) return Math.max(0.1, best);
  if (diagOut) diagOut.narrowSweepReWarning = true;
  return Math.max(0.1, effR(pts[0]));
}

function extractFreeAirTSFromZma(pts, opts = {}) {
  if (!Array.isArray(pts) || pts.length < 7) {
    return { valid: false, error: 'Curva .ZMA precisa de ao menos 7 pontos.' };
  }
  const pkIdx = findResonancePeakIdx(pts, 2500);
  const pkMag = pkIdx >= 0 ? pts[pkIdx].mag : -1;
  const refPk = refineExtremumLogQuad(pts, pkIdx, false);
  const fs = refPk.freq;
  const zMax = Math.max(pkMag, refPk.val);
  const reDiag = { narrowSweepReWarning: false };
  const re = (Number.isFinite(Number(opts.reOverride)) && Number(opts.reOverride) > 0)
    ? Number(opts.reOverride)
    : estimateReFromZma(pts, fs, reDiag);

  if (!(zMax > re * 1.05)) {
    return { valid: false, error: `Pico Zmax (${zMax.toFixed(2)} Ω) próximo de Re (${re.toFixed(2)} Ω): sem ressonância clara.` };
  }

  const r0 = zMax / re;
  const zMid = Math.sqrt(re * zMax);

  let f1 = null;
  for (let i = pkIdx; i >= 1; i--) {
    const a = pts[i - 1], b = pts[i];
    if ((a.mag <= zMid && b.mag >= zMid) || (a.mag >= zMid && b.mag <= zMid)) {
      const dm = b.mag - a.mag;
      const t = Math.abs(dm) > 1e-12 ? (zMid - a.mag) / dm : 0.5;
      f1 = Math.pow(10, Math.log10(a.freq) + t * (Math.log10(b.freq) - Math.log10(a.freq)));
      break;
    }
  }
  let f2 = null;
  for (let i = pkIdx; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    if ((a.mag >= zMid && b.mag <= zMid) || (a.mag <= zMid && b.mag >= zMid)) {
      const dm = b.mag - a.mag;
      const t = Math.abs(dm) > 1e-12 ? (zMid - a.mag) / dm : 0.5;
      f2 = Math.pow(10, Math.log10(a.freq) + t * (Math.log10(b.freq) - Math.log10(a.freq)));
      break;
    }
  }
  if (!(f1 > 0 && f2 > f1)) {
    return { valid: false, error: 'Não foi possível localizar f1 e f2 ao nível Z_mid = √(Re·Zmax).' };
  }

  const qms = (fs * Math.sqrt(r0)) / Math.max(1e-6, f2 - f1);
  const qes = qms / Math.max(1e-6, r0 - 1.0);
  const qts = (qms * qes) / (qms + qes);
  const zNom = inferNominalImpedanceIEC(re);
  const asymmetryPct = ((Math.sqrt(f1 * f2) / fs) - 1.0) * 100.0;

  // Indutância em 1 kHz + constantes de semi-indutância (Leach / Wright corrigido em 7k e 14k Hz)
  let leMh = 0;
  let leExpN = 1.0;
  let wright = null;
  const minF = pts[0].freq;
  const maxF = pts[pts.length - 1].freq;
  const fHi2 = maxF >= 14000 ? 14000 : (maxF >= 4000 ? maxF * 0.9 : 0);
  const fHi1 = fHi2 > 0 ? fHi2 * 0.5 : 0;
  if (fHi1 >= 1500 && fHi2 > fHi1 && minF <= fHi1) {
    const pA = interpZmaPoint(pts, fHi1);
    const pB = interpZmaPoint(pts, fHi2);
    if (pA && pB) {
      const w1 = 2.0 * Math.PI * fHi1;
      const w2 = 2.0 * Math.PI * fHi2;
      const hasPh = Math.abs(pA.phaseDeg) > 0.5 || Math.abs(pB.phaseDeg) > 0.5;
      const inductiveOk = !hasPh || (pA.phaseDeg > 0 && pA.phaseDeg < 90 && pB.phaseDeg > 0 && pB.phaseDeg < 90);
      if (inductiveOk) {
        const im1 = hasPh ? (pA.mag * Math.sin(pA.phaseDeg * Math.PI / 180)) : Math.sqrt(Math.max(0, pA.mag * pA.mag - re * re));
        const im2 = hasPh ? (pB.mag * Math.sin(pB.phaseDeg * Math.PI / 180)) : Math.sqrt(Math.max(0, pB.mag * pB.mag - re * re));
        if (im1 > 0.05 && im2 > im1) {
          const slope = Math.log(im2 / im1) / Math.log(w2 / w1);
          leExpN = Math.max(0.40, Math.min(1.0, slope));
        }
        if (hasPh) {
          const dRe1 = Math.max(1e-4, pA.mag * Math.cos(pA.phaseDeg * Math.PI / 180) - re);
          const dRe2 = Math.max(1e-4, pB.mag * Math.cos(pB.phaseDeg * Math.PI / 180) - re);
          if (dRe1 > 0.02 && dRe2 > dRe1 && im1 > 0.05 && im2 > im1) {
            const Xr = Math.log(dRe2 / dRe1) / Math.log(w2 / w1);
            const Kr = dRe1 / Math.pow(w1, Xr);
            const lem1 = im1 / w1;
            const lem2 = im2 / w2;
            const Xi = Math.log(lem2 / lem1) / Math.log(w2 / w1);
            const Ki = lem1 / Math.pow(w1, Xi);
            wright = { f1Hz: fHi1, f2Hz: fHi2, Kr, Xr, Ki, Xi };
          }
        }
      }
    }
  }
  if (minF <= 1000 && maxF >= 1000) {
    const p1k = interpZmaPoint(pts, 1000);
    if (p1k) {
      const hasPh1k = Math.abs(p1k.phaseDeg) > 1e-3;
      if (!hasPh1k || (p1k.phaseDeg > 0 && p1k.phaseDeg < 90)) {
        const rad = (p1k.phaseDeg * Math.PI) / 180.0;
        const xIm = hasPh1k ? (p1k.mag * Math.sin(rad)) : Math.sqrt(Math.max(0, p1k.mag * p1k.mag - re * re));
        const sinN = Math.max(0.2, Math.sin(0.5 * Math.PI * leExpN));
        leMh = Math.max(0, (xIm / (2.0 * Math.PI * 1000.0 * sinN)) * 1000.0);
      }
    }
  }

  return {
    valid: true,
    Re: re,
    Zmax: zMax,
    r0,
    f1,
    f2,
    Fs: fs,
    Qms: qms,
    Qes: qes,
    Qts: qts,
    zNom,
    Le_mH: leMh,
    leExpN,
    asymmetryPct,
    narrowSweepReWarning: reDiag.narrowSweepReWarning,
    wright
  };
}

// Calcula Vas, Cms, Mms, Bl e eta0 a partir de (Fs, Qes, Qms, Re) pelos 4 métodos clássicos
function computeVasFromMethod(freeAir, method, params = {}) {
  if (!freeAir || !freeAir.valid) return { valid: false, error: 'Parâmetros em ar livre inválidos.' };
  const cNum = Number(params.c);
  const rhoNum = Number(params.rho);
  const c = (Number.isFinite(cNum) && cNum > 0) ? cNum : speedOfSound(20);
  const rho = (Number.isFinite(rhoNum) && rhoNum > 0) ? rhoNum : airDensity(20);
  const sdCm2 = Number(params.sdCm2);
  if (!Number.isFinite(sdCm2) || !(sdCm2 > 0)) {
    return { valid: false, error: 'Sd (área efetiva do cone) deve ser > 0 cm².' };
  }
  const Sd_m2 = sdCm2 / 10000.0;
  const Fs = freeAir.Fs;
  const Qes = freeAir.Qes;
  const Re = freeAir.Re;
  const ws = 2.0 * Math.PI * Fs;
  const zNom = freeAir.zNom || inferNominalImpedanceIEC(Re);

  let Vas_L = 0;
  let Cms = 0;
  let Mms = 0;

  if (method === 'test_box') {
    const vtL = Number(params.vtL);
    const fct = Number(params.fct);
    const qect = Number(params.qect);
    if (!Number.isFinite(vtL) || !(vtL > 0) || !Number.isFinite(fct) || !(fct > Fs)) {
      return { valid: false, error: 'Método Caixa de Teste exige Vt > 0 e Fct > Fs finitos.' };
    }
    if (params.qect !== undefined && params.qect !== '' && !Number.isFinite(qect)) {
      return { valid: false, error: 'Qect inválido (não finito).' };
    }
    const alphaRatio = (Number.isFinite(qect) && qect > 0)
      ? ((fct * qect) / (Fs * Qes)) - 1.0
      : ((fct / Fs) * (fct / Fs)) - 1.0;
    if (!Number.isFinite(alphaRatio) || !(alphaRatio > 0)) {
      return { valid: false, error: 'Relação caixa/driver resultou em Vas ≤ 0.' };
    }
    Vas_L = vtL * alphaRatio;
    Cms = (Vas_L / 1000.0) / (rho * c * c * Sd_m2 * Sd_m2);
    Mms = 1.0 / (ws * ws * Cms);
  } else if (method === 'added_mass') {
    const maG = Number(params.maG);
    const fsa = Number(params.fsa);
    if (!Number.isFinite(maG) || !(maG > 0) || !Number.isFinite(fsa) || !(fsa > 0 && fsa < Fs)) {
      return { valid: false, error: 'Método Massa Adicionada exige Ma > 0 g e 0 < Fsa < Fs finitos.' };
    }
    const denom = Math.pow(Fs / fsa, 2) - 1.0;
    Mms = (maG / 1000.0) / denom;
    Cms = 1.0 / (ws * ws * Mms);
    Vas_L = rho * c * c * Cms * Sd_m2 * Sd_m2 * 1000.0;
  } else if (method === 'spl_1w') {
    const spl1w = Number(params.spl1w);
    if (!Number.isFinite(spl1w) || spl1w < 60 || spl1w > 120) {
      return { valid: false, error: 'Método SPL 1W/1m exige sensibilidade entre 60 e 120 dB.' };
    }
    const kSpl = splConstantFromRhoC(rho, c);
    const eta0In = Math.pow(10.0, spl1w / 10.0) / kSpl;
    const vasM3 = (eta0In * Math.pow(c, 3) * Qes) / (4.0 * Math.PI * Math.PI * Math.pow(Fs, 3));
    Vas_L = vasM3 * 1000.0;
    Cms = vasM3 / (rho * c * c * Sd_m2 * Sd_m2);
    Mms = 1.0 / (ws * ws * Cms);
  } else if (method === 'mmd') {
    const mmdG = Number(params.mmdG);
    if (!Number.isFinite(mmdG) || !(mmdG > 0)) {
      return { valid: false, error: 'Método Mmd exige massa móvel do diafragma > 0 g finito.' };
    }
    const a_m = Math.sqrt(Sd_m2 / Math.PI);
    const mmaAir = (8.0 / 3.0) * rho * Math.pow(a_m, 3);
    Mms = (mmdG / 1000.0) + mmaAir;
    Cms = 1.0 / (ws * ws * Mms);
    Vas_L = rho * c * c * Cms * Sd_m2 * Sd_m2 * 1000.0;
  } else {
    return { valid: false, error: `Método desconhecido: ${method}` };
  }

  const Bl = Math.sqrt((ws * Mms * Re) / Qes);
  const eta0 = (4.0 * Math.PI * Math.PI / Math.pow(c, 3)) * ((Math.pow(Fs, 3) * (Vas_L / 1000.0)) / Qes);
  const kSpl = splConstantFromRhoC(rho, c);
  const spl1w = 10.0 * Math.log10(Math.max(1e-12, eta0) * kSpl);
  const spl283v = spl1w + 10.0 * Math.log10(8.0 / Math.max(0.5, zNom));
  if (![Vas_L, Cms, Mms, Bl, eta0, spl1w, spl283v].every(Number.isFinite)) {
    return { valid: false, error: 'Parâmetros resultaram em valores não finitos.' };
  }
  return {
    valid: true,
    Vas_L,
    Cms,
    Mms_g: Mms * 1000.0,
    Bl,
    eta0_pct: eta0 * 100.0,
    spl1w,
    spl283v
  };
}

// Auditoria de caixa física montada (1 pico -> Selada Fc/Qtc | 2 picos -> Dutada Fb no vale)
function auditEnclosureFromZma(pts, opts = {}) {
  if (!Array.isArray(pts) || pts.length < 11) {
    return { valid: false, error: 'Curva .ZMA da caixa precisa de ao menos 11 pontos.' };
  }
  const lf = [];
  for (let i = 0; i < pts.length; i++) {
    if (pts[i].freq >= 10 && pts[i].freq <= 500) lf.push(pts[i]);
  }
  const band = lf.length >= 9 ? lf : pts;
  const re = (Number.isFinite(Number(opts.reOverride)) && Number(opts.reOverride) > 0)
    ? Number(opts.reOverride)
    : estimateReFromZma(band);

  // Pré-suavização por mediana de 3 pontos para classificar picos sem confundir ruído (EQ-MET-05)
  const smoothBand = band.map((pt, idx) => {
    if (idx === 0 || idx === band.length - 1) return pt;
    const trio = [band[idx - 1].mag, pt.mag, band[idx + 1].mag].sort((a, b) => a - b);
    return { freq: pt.freq, mag: trio[1], phaseDeg: pt.phaseDeg };
  });

  // Detecta picos locais relevantes (> Re * 1.12 — limiar heurístico EQ-MET-05)
  const rawPeaks = [];
  for (let i = 1; i < smoothBand.length - 1; i++) {
    if (smoothBand[i].mag > smoothBand[i - 1].mag && smoothBand[i].mag >= smoothBand[i + 1].mag && smoothBand[i].mag > re * 1.12) {
      const ref = refineExtremumLogQuad(band, i, false);
      rawPeaks.push({ idx: i, freq: ref.freq, mag: Math.max(smoothBand[i].mag, ref.val) });
    }
  }

  // Filtra picos com vale significativo entre eles (< 0,92 × menor pico e separação > 1,18× — EQ-MET-05 heurístico)
  const peaks = [];
  for (let i = 0; i < rawPeaks.length; i++) {
    const p = rawPeaks[i];
    if (!peaks.length) { peaks.push(p); continue; }
    const prev = peaks[peaks.length - 1];
    let minBetween = Infinity;
    for (let k = prev.idx; k <= p.idx; k++) {
      if (smoothBand[k].mag < minBetween) minBetween = smoothBand[k].mag;
    }
    const minPk = Math.min(prev.mag, p.mag);
    if (minBetween < minPk * 0.92 && (p.freq / prev.freq) > 1.18) {
      peaks.push(p);
    } else if (p.mag > prev.mag) {
      peaks[peaks.length - 1] = p;
    }
  }
  const heuristicMeta = {
    id: 'EQ-MET-05',
    thresholds: { peakMinRatioRe: 1.12, valleyMaxRatioPeak: 0.92, minFreqSeparationRatio: 1.18 },
    note: 'Classificação por limiares heurísticos (1,12·Re / vale 0,92 / separação 1,18×) — sem fonte normativa.'
  };

  if (peaks.length >= 2) {
    // Escolhe o par dominante (dois maiores picos adjacentes em baixa frequência)
    let pLow = peaks[0], pHigh = peaks[1];
    let multiPeak = false;
    if (peaks.length > 2) {
      multiPeak = true;
      const sorted = [...peaks].sort((a, b) => b.mag - a.mag).slice(0, 2).sort((a, b) => a.freq - b.freq);
      pLow = sorted[0]; pHigh = sorted[1];
    }
    let minIdx = pLow.idx;
    let minVal = Infinity;
    for (let k = pLow.idx; k <= pHigh.idx; k++) {
      if (band[k].mag < minVal) { minVal = band[k].mag; minIdx = k; }
    }
    const refVal = refineExtremumLogQuad(band, minIdx, true);
    const fbMeas = refVal.freq;
    const zValley = Math.max(re, Math.min(minVal, refVal.val));
    return {
      valid: true,
      kind: 'vented',
      Re: re,
      fPeakLow: pLow.freq,
      zPeakLow: pLow.mag,
      fPeakHigh: pHigh.freq,
      zPeakHigh: pHigh.mag,
      fbMeasured: fbMeas,
      zValley,
      multiPeak,
      peakCount: peaks.length,
      heuristic: heuristicMeta
    };
  }

  const closedRes = extractFreeAirTSFromZma(band, { reOverride: re });
  if (!closedRes.valid) return closedRes;
  return {
    valid: true,
    kind: 'sealed',
    Re: closedRes.Re,
    fcMeasured: closedRes.Fs,
    zMax: closedRes.Zmax,
    qmcMeasured: closedRes.Qms,
    qecMeasured: closedRes.Qes,
    qtcMeasured: closedRes.Qts,
    heuristic: heuristicMeta
  };
}

function openZmaLabModal(tab = 'ts') {
  const modal = document.getElementById('modalZmaLab');
  if (!modal) return;
  if (typeof closeConfigModals === 'function') closeConfigModals();
  const sdInp = document.getElementById('zmaSdCm2');
  const peInp = document.getElementById('zmaPeW');
  const xmInp = document.getElementById('zmaXmaxMm');
  if (sdInp && !sdInp.value) {
    const curSd = parseFloat(document.getElementById('tsSd')?.value);
    if (Number.isFinite(curSd) && curSd > 0) sdInp.value = curSd;
  }
  if (peInp) {
    const curPe = parseFloat(document.getElementById('tsPe')?.value);
    if (Number.isFinite(curPe) && curPe > 0) peInp.value = curPe;
  }
  if (xmInp) {
    const curXm = parseFloat(document.getElementById('tsXmax')?.value);
    if (Number.isFinite(curXm) && curXm > 0) xmInp.value = curXm;
  }
  modal.classList.add('open');
  switchZmaLabTab(tab);
  onZmaMethodChange();
}

function switchZmaLabTab(tab) {
  const modal = document.getElementById('modalZmaLab');
  if (!modal) return;
  modal.querySelectorAll('[data-zmatab]').forEach(b => b.classList.toggle('active', b.getAttribute('data-zmatab') === tab));
  modal.querySelectorAll('[data-zmapane]').forEach(p => {
    p.style.display = (p.getAttribute('data-zmapane') === tab) ? 'block' : 'none';
  });
}

function onZmaMethodChange() {
  const m = document.getElementById('zmaMethod')?.value || 'test_box';
  ['test_box', 'added_mass', 'spl_1w', 'mmd'].forEach(key => {
    const el = document.getElementById('zmaMethodPane_' + key);
    if (el) el.style.display = (key === m) ? 'grid' : 'none';
  });
  recomputeZmaLabTS();
}

function loadSimulatedZmaToLab(target) {
  if (!currentCurves || !Array.isArray(currentCurves.frequencies)) return;
  const freqs = currentCurves.frequencies;
  if (target === 'free') {
    zmaLabFreePts = freqs.map((f, i) => ({
      freq: f,
      mag: currentCurves.G3_FreeAirZ[i],
      phaseDeg: currentCurves.G3_PhaseDeg ? currentCurves.G3_PhaseDeg[i] : 0
    }));
    zmaLabFreeName = 'G3_ArLivre_Simulado.zma';
    const st = document.getElementById('zmaFreeStatus');
    if (st) st.textContent = `Carregado: ${zmaLabFreeName} (${zmaLabFreePts.length} pts)`;
    recomputeZmaLabTS();
  } else {
    zmaLabBoxPts = freqs.map((f, i) => ({
      freq: f,
      mag: currentCurves.G11_InBoxZ[i],
      phaseDeg: currentCurves.G11_PhaseDeg ? currentCurves.G11_PhaseDeg[i] : 0
    }));
    zmaLabBoxName = 'G11_Caixa_Simulada.zma';
    const st = document.getElementById('zmaBoxStatus');
    if (st) st.textContent = `Carregado: ${zmaLabBoxName} (${zmaLabBoxPts.length} pts)`;
    recomputeZmaLabBoxAudit();
  }
}

function onZmaFreeAirFile(input) {
  const file = input?.files?.[0];
  if (!file) return;
  const st = document.getElementById('zmaFreeStatus');
  if (file.size > 5 * 1024 * 1024) {
    if (st) st.textContent = 'Arquivo excede o limite de 5 MB.';
    return;
  }
  const reader = new FileReader();
  reader.onerror = () => { if (st) st.textContent = 'Erro ao ler arquivo .ZMA.'; };
  reader.onload = () => {
    const pts = parseZmaText(String(reader.result || ''));
    if (pts.length < 7) {
      if (st) st.textContent = 'Arquivo inválido (< 7 pontos).';
      return;
    }
    zmaLabFreePts = pts;
    zmaLabFreeName = file.name;
    if (st) st.textContent = `Carregado: ${file.name} (${pts.length} pts)`;
    recomputeZmaLabTS();
  };
  reader.readAsText(file);
}

function onZmaSecondFile(input) {
  const file = input?.files?.[0];
  if (!file) return;
  const out = document.getElementById('zmaTsOutput');
  if (file.size > 5 * 1024 * 1024) {
    if (out) out.innerHTML = '<span style="color:var(--danger);">2ª curva excede o limite de 5 MB.</span>';
    return;
  }
  const reader = new FileReader();
  reader.onerror = () => { if (out) out.innerHTML = '<span style="color:var(--danger);">Erro ao ler 2ª curva .ZMA.</span>'; };
  reader.onload = () => {
    const pts = parseZmaText(String(reader.result || ''));
    if (pts.length < 7) {
      if (out) out.innerHTML = `<span style="color:var(--danger);">2ª curva .ZMA inválida (${escapeHtmlStr(file.name)}: &lt; 7 pontos).</span>`;
      return;
    }
    zmaLabSecondPts = pts;
    const reOv = parseFloat(document.getElementById('zmaReOverride')?.value);
    const res2 = extractFreeAirTSFromZma(pts, { reOverride: Number.isFinite(reOv) && reOv > 0 ? reOv : undefined });
    if (!res2.valid) {
      if (out) out.innerHTML = `<span style="color:var(--danger);">2ª curva .ZMA sem ressonância clara (${escapeHtmlStr(res2.error)}).</span>`;
      return;
    }
    const method = document.getElementById('zmaMethod')?.value || 'test_box';
    if (method === 'added_mass') {
      const fsaEl = document.getElementById('zmaFsaHz');
      if (fsaEl) fsaEl.value = res2.Fs.toFixed(2);
    } else {
      const fctEl = document.getElementById('zmaFctHz');
      const qectEl = document.getElementById('zmaQect');
      if (fctEl) fctEl.value = res2.Fs.toFixed(2);
      if (qectEl) qectEl.value = res2.Qes.toFixed(3);
    }
    recomputeZmaLabTS();
  };
  reader.readAsText(file);
}

function onZmaBoxAuditFile(input) {
  const file = input?.files?.[0];
  if (!file) return;
  const st = document.getElementById('zmaBoxStatus');
  if (file.size > 5 * 1024 * 1024) {
    if (st) st.textContent = 'Arquivo excede o limite de 5 MB.';
    return;
  }
  const reader = new FileReader();
  reader.onerror = () => { if (st) st.textContent = 'Erro ao ler arquivo .ZMA da caixa.'; };
  reader.onload = () => {
    const pts = parseZmaText(String(reader.result || ''));
    if (pts.length < 11) {
      if (st) st.textContent = 'Arquivo inválido (< 11 pontos).';
      return;
    }
    zmaLabBoxPts = pts;
    zmaLabBoxName = file.name;
    if (st) st.textContent = `Carregado: ${file.name} (${pts.length} pts)`;
    recomputeZmaLabBoxAudit();
  };
  reader.readAsText(file);
}

function recomputeZmaLabTS() {
  const out = document.getElementById('zmaTsOutput');
  if (!out) return;
  if (!Array.isArray(zmaLabFreePts) || zmaLabFreePts.length < 7) {
    lastZmaExtracted = null;
    out.textContent = 'Importe uma medição .ZMA em ar livre ou clique em "Carregar G3 Simulado".';
    return;
  }
  const reOv = parseFloat(document.getElementById('zmaReOverride')?.value);
  const reOpt = (Number.isFinite(reOv) && reOv > 0) ? reOv : undefined;
  const method = document.getElementById('zmaMethod')?.value || 'test_box';
  if (Array.isArray(zmaLabSecondPts) && zmaLabSecondPts.length >= 7) {
    const res2 = extractFreeAirTSFromZma(zmaLabSecondPts, { reOverride: reOpt });
    if (res2.valid) {
      if (method === 'added_mass') {
        const fsaEl = document.getElementById('zmaFsaHz');
        if (fsaEl) fsaEl.value = res2.Fs.toFixed(2);
      } else if (method === 'test_box') {
        const fctEl = document.getElementById('zmaFctHz');
        const qectEl = document.getElementById('zmaQect');
        if (fctEl) fctEl.value = res2.Fs.toFixed(2);
        if (qectEl) qectEl.value = res2.Qes.toFixed(3);
      }
    }
  }
  const freeAir = extractFreeAirTSFromZma(zmaLabFreePts, { reOverride: reOpt });
  if (!freeAir.valid) {
    lastZmaExtracted = null;
    out.innerHTML = `<span style="color:var(--danger);">${escapeHtmlStr(freeAir.error)}</span>`;
    return;
  }
  const atmo = (typeof getProjectAtmosphere === 'function') ? getProjectAtmosphere() : { c: speedOfSound(20), rho: airDensity(20) };
  const sdRaw = parseFloat(document.getElementById('zmaSdCm2')?.value);
  const sdCm2 = (Number.isFinite(sdRaw) && sdRaw > 0) ? sdRaw : NaN;
  const vasRes = computeVasFromMethod(freeAir, method, {
    c: atmo.c,
    rho: atmo.rho,
    sdCm2,
    vtL: parseFloat(document.getElementById('zmaVtL')?.value),
    fct: parseFloat(document.getElementById('zmaFctHz')?.value),
    qect: parseFloat(document.getElementById('zmaQect')?.value),
    maG: parseFloat(document.getElementById('zmaMaG')?.value),
    fsa: parseFloat(document.getElementById('zmaFsaHz')?.value),
    spl1w: parseFloat(document.getElementById('zmaSpl1w')?.value),
    mmdG: parseFloat(document.getElementById('zmaMmdG')?.value)
  });

  const peRaw = parseFloat(document.getElementById('zmaPeW')?.value);
  const xmRaw = parseFloat(document.getElementById('zmaXmaxMm')?.value);
  lastZmaExtracted = {
    freeAir,
    vasRes,
    sdCm2,
    peW: (Number.isFinite(peRaw) && peRaw > 0) ? Math.max(10, peRaw) : 500,
    xmaxMm: (Number.isFinite(xmRaw) && xmRaw > 0) ? Math.max(0.5, xmRaw) : 9.0,
    name: (document.getElementById('zmaDriverName')?.value || 'Driver Extraído').trim()
  };

  const asymWarn = (Number.isFinite(freeAir.asymmetryPct) && Math.abs(freeAir.asymmetryPct) > 2.0)
    ? `<div style="color:var(--warning);font-size:10.5px;">⚠ Assimetria √(f₁·f₂)/Fs = ${freeAir.asymmetryPct >= 0 ? '+' : ''}${freeAir.asymmetryPct.toFixed(2)}% (&gt;2% — possível efeito de Le/caixa).</div>`
    : '';
  const narrowWarn = freeAir.narrowSweepReWarning
    ? '<div style="color:var(--warning);font-size:10.5px;">⚠ Varredura estreita sem pontos fora de [0.4·Fs, 1.6·Fs]: informe Re manualmente.</div>'
    : '';
  const wr = freeAir.wright
    ? `<div><b>Modelo HF (Wright):</b> Kr=${freeAir.wright.Kr.toExponential(2)} | Xr=${freeAir.wright.Xr.toFixed(3)} | Ki=${freeAir.wright.Ki.toExponential(2)} | Xi=${freeAir.wright.Xi.toFixed(3)}</div>`
    : '';
  const vasHtml = vasRes.valid
    ? `<div style="margin-top:4px;padding-top:4px;border-top:1px dashed var(--border);"><b>Vas:</b> <span style="color:var(--success);font-weight:700;">${vasRes.Vas_L.toFixed(2)} L</span> | <b>Mms:</b> ${vasRes.Mms_g.toFixed(1)} g | <b>Bl:</b> ${vasRes.Bl.toFixed(2)} T·m | <b>η₀:</b> ${vasRes.eta0_pct.toFixed(2)}% (SPL ${vasRes.spl1w.toFixed(1)} dB)</div>`
    : `<div style="margin-top:4px;color:var(--warning);">Vas pendente: ${escapeHtmlStr(vasRes.error)}</div>`;

  out.innerHTML =
    `<div><b>Fs:</b> <span style="color:var(--accent);font-weight:700;">${freeAir.Fs.toFixed(2)} Hz</span> | <b>Re:</b> ${freeAir.Re.toFixed(2)} Ω (Znom IEC: ${freeAir.zNom} Ω) | <b>Zmax:</b> ${freeAir.Zmax.toFixed(1)} Ω</div>` +
    `<div><b>Qts:</b> ${freeAir.Qts.toFixed(3)} | <b>Qes:</b> ${freeAir.Qes.toFixed(3)} | <b>Qms:</b> ${freeAir.Qms.toFixed(2)} (f₁=${freeAir.f1.toFixed(1)}, f₂=${freeAir.f2.toFixed(1)} Hz)</div>` +
    `<div><b>Le (1 kHz):</b> ${freeAir.Le_mH.toFixed(2)} mH | <b>Semi-indutância Leach n:</b> ${freeAir.leExpN.toFixed(3)}</div>` +
    asymWarn + narrowWarn + wr + vasHtml;
}

function recomputeZmaLabBoxAudit() {
  const out = document.getElementById('zmaBoxOutput');
  if (!out) return;
  if (!Array.isArray(zmaLabBoxPts) || zmaLabBoxPts.length < 11) {
    out.textContent = 'Importe uma curva .ZMA medida na caixa real ou clique em "Carregar G11 Simulado".';
    return;
  }
  const reOv = parseFloat(document.getElementById('zmaBoxReOverride')?.value);
  const aud = auditEnclosureFromZma(zmaLabBoxPts, {
    reOverride: (Number.isFinite(reOv) && reOv > 0) ? reOv : undefined
  });
  if (!aud.valid) {
    out.innerHTML = `<span style="color:var(--danger);">${escapeHtmlStr(aud.error)}</span>`;
    return;
  }
  const m = currentCurves?.meta || {};
  const isPlanarSealed = (m.boxType === 'planar' && m.planarRearMode === 'sealed');
  if (aud.kind === 'vented') {
    const fbRef = (m.boxType === 'bass-reflex' || (m.boxType === 'planar' && !isPlanarSealed) || m.boxType === 'bp4' || m.boxType === 'bp6') ? m.Fb : null;
    const dFb = fbRef ? ` (Δ vs simulação: ${(aud.fbMeasured - fbRef) >= 0 ? '+' : ''}${(aud.fbMeasured - fbRef).toFixed(2)} Hz)` : '';
    const multiNote = aud.multiPeak ? `<div style="color:var(--warning);font-size:10.5px;">⚠ Detectados ${aud.peakCount} picos (ex.: BP6): exibindo par dominante.</div>` : '';
    out.innerHTML =
      `<div><b>Topologia Detectada:</b> <span style="color:var(--accent);font-weight:700;">Caixa Dutada (2 Picos)</span> | <b>Re:</b> ${aud.Re.toFixed(2)} Ω</div>` +
      `<div><b>Sintonia Real Medida (Vale Fb):</b> <span style="color:var(--success);font-weight:700;">${aud.fbMeasured.toFixed(2)} Hz</span>${dFb} | <b>Z_vale:</b> ${aud.zValley.toFixed(2)} Ω</div>` +
      `<div><b>Picos:</b> f_L = ${aud.fPeakLow.toFixed(1)} Hz (${aud.zPeakLow.toFixed(1)} Ω) | f_H = ${aud.fPeakHigh.toFixed(1)} Hz (${aud.zPeakHigh.toFixed(1)} Ω)</div>` +
      multiNote +
      `<div style="font-size:10.5px;color:var(--text-dim);margin-top:3px;">${escapeHtmlStr(aud.heuristic.note)}</div>`;
  } else {
    const fcRef = (m.boxType === 'sealed' || isPlanarSealed) ? m.fc : null;
    const dFc = fcRef ? ` (Δ vs simulação: ${(aud.fcMeasured - fcRef) >= 0 ? '+' : ''}${(aud.fcMeasured - fcRef).toFixed(2)} Hz)` : '';
    out.innerHTML =
      `<div><b>Topologia Detectada:</b> <span style="color:var(--accent);font-weight:700;">Caixa Selada (1 Pico)</span> | <b>Re:</b> ${aud.Re.toFixed(2)} Ω</div>` +
      `<div><b>Ressonância Medida (Fsc):</b> <span style="color:var(--success);font-weight:700;">${aud.fcMeasured.toFixed(2)} Hz</span>${dFc} | <b>Zmax:</b> ${aud.zMax.toFixed(1)} Ω</div>` +
      `<div><b>Qtc Medido:</b> <span style="color:var(--accent);font-weight:700;">${aud.qtcMeasured.toFixed(3)}</span> | <b>Qec:</b> ${aud.qecMeasured.toFixed(3)} | <b>Qmc:</b> ${aud.qmcMeasured.toFixed(2)}</div>` +
      `<div style="font-size:10.5px;color:var(--text-dim);margin-top:3px;">${escapeHtmlStr(aud.heuristic.note)}</div>`;
  }
}

function applyExtractedTsToSim() {
  recomputeZmaLabTS();
  if (!lastZmaExtracted || !lastZmaExtracted.freeAir?.valid || !lastZmaExtracted.vasRes?.valid) return false;
  const fa = lastZmaExtracted.freeAir;
  const vr = lastZmaExtracted.vasRes;
  const setV = (id, val) => { const e = document.getElementById(id); if (e && val !== undefined) e.value = val; };
  setV('tsFs', fa.Fs.toFixed(2));
  setV('tsQes', fa.Qes.toFixed(3));
  setV('tsQms', fa.Qms.toFixed(2));
  setV('tsRe', fa.Re.toFixed(2));
  setV('tsZnom', fa.zNom);
  setV('tsVas', vr.Vas_L.toFixed(2));
  setV('tsSd', lastZmaExtracted.sdCm2.toFixed(1));
  setV('tsPe', lastZmaExtracted.peW.toFixed(0));
  setV('tsXmax', lastZmaExtracted.xmaxMm.toFixed(1));
  if (fa.Le_mH > 0) setV('tsLe', fa.Le_mH.toFixed(2));
  setV('tsLeExp', fa.leExpN.toFixed(2));
  recalculate();
  if (typeof closeConfigModals === 'function') closeConfigModals();
  return true;
}

function saveExtractedTsToDb() {
  recomputeZmaLabTS();
  if (!lastZmaExtracted || !lastZmaExtracted.freeAir?.valid || !lastZmaExtracted.vasRes?.valid) return false;
  const fa = lastZmaExtracted.freeAir;
  const vr = lastZmaExtracted.vasRes;
  const name = lastZmaExtracted.name || 'Driver Medido (.ZMA)';
  const parts = name.split(/\s+/);
  const existingList = Object.values(DB_DRIVERS_MAP);
  const maxNumId = existingList.reduce((mx, d) => {
    const n = Number(d && d.id);
    return (Number.isFinite(n) && n > mx) ? n : mx;
  }, 0);
  const atmoSnap = (typeof getProjectAtmosphere === 'function') ? getProjectAtmosphere() : { tempC: 20, c: 343.370064, rho: 1.205585 };
  const drvObj = {
    id: maxNumId + 1,
    origin: 'measured',
    brand: parts[0] || 'Medido',
    model: parts.slice(1).join(' ') || name,
    diameter_in: Math.max(4, Math.round(2.0 * Math.sqrt(lastZmaExtracted.sdCm2 / Math.PI) / 2.54)),
    znom: fa.zNom,
    pe: lastZmaExtracted.peW,
    sd: lastZmaExtracted.sdCm2,
    fs: Number(fa.Fs.toFixed(2)),
    vas: Number(vr.Vas_L.toFixed(2)),
    qes: Number(fa.Qes.toFixed(3)),
    qms: Number(fa.Qms.toFixed(2)),
    qts: Number(fa.Qts.toFixed(3)),
    xmax: lastZmaExtracted.xmaxMm,
    re: Number(fa.Re.toFixed(2)),
    le: Number(fa.Le_mH.toFixed(2)),
    leExp: Number((Number.isFinite(fa.leExpN) ? fa.leExpN : 1.0).toFixed(3)),
    metrologyRecord: {
      extractionMethod: lastZmaExtracted.method || 'test_box',
      reference_id: String(lastZmaExtracted.reference_id || ''),
      leExpN: Number.isFinite(fa.leExpN) ? Number(fa.leExpN.toFixed(3)) : 1.0,
      wright: fa.wright || null,
      asymmetryPct: Number.isFinite(fa.asymmetryPct) ? Number(fa.asymmetryPct.toFixed(3)) : null,
      narrowSweepReWarning: Boolean(fa.narrowSweepReWarning),
      atmosphereSnapshot: { T: atmoSnap.tempC, c: atmoSnap.c, rho: atmoSnap.rho },
      sourceFileName: String(lastZmaExtracted.sourceFileName || ''),
      derived: {
        bl: Number(vr.Bl.toFixed(3)),
        mms: Number(vr.Mms_g.toFixed(2))
      }
    }
  };
  if (typeof upsertDbDrivers === 'function') {
    const keys = upsertDbDrivers([drvObj]);
    try {
      let prevFactoryCount = null;
      const prevRaw = localStorage.getItem(DB_STORAGE_KEY);
      if (prevRaw) {
        const prevParsed = JSON.parse(prevRaw);
        if (prevParsed && Number.isFinite(Number(prevParsed.factoryCount))) prevFactoryCount = Number(prevParsed.factoryCount);
      }
      const payload = {
        schema: 'bassforge-driver-db/v1',
        updatedAt: new Date().toISOString(),
        ...(prevFactoryCount !== null ? { factoryCount: prevFactoryCount } : {}),
        drivers: Object.values(DB_DRIVERS_MAP)
      };
      localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(payload));
    } catch (err) {
      console.warn('[BassForge] Falha ao salvar driver extraído no DB:', err);
    }
    if (keys.length) {
      const sel = document.getElementById('driverPreset');
      if (sel) sel.value = keys[0];
    }
  }
  applyExtractedTsToSim();
  return true;
}
