function analyzeTransferAlignment(p) {
  const lerpLog = (a, b, t) => Math.exp(Math.log(a) + t * (Math.log(b) - Math.log(a)));
  const N = 320;
  const logMin = Math.log10(10);
  const logMax = Math.log10(2000);
  const freqs = new Array(N);
  const dbs = new Array(N);
  let peakDb = -999;
  let fPeak = p.Fs || 40;
  let peakIdx = 0;

  if (p.boxType === 'bass-reflex') {
    const Fs_s = Math.max(1e-3, p.Fs || 0);
    const Fb_s = Math.max(1e-3, p.Fb || 0);
    const Qts_s = Math.max(1e-3, p.Qts || 0);
    const QL_s = Math.max(0.1, p.QL || 7.0);
    const alpha_s = Math.max(0, p.alpha || 0);
    const h = Math.max(1e-6, Fb_s / Fs_s);
    const sh = Math.sqrt(h);
    const w0 = 2.0 * Math.PI * Math.sqrt(Fs_s * Fb_s);
    const a1 = (sh / Qts_s) + (1.0 / (sh * QL_s));
    const a2 = ((1.0 + alpha_s + (h * h)) / h) + (1.0 / (Qts_s * QL_s));
    const a3 = (1.0 / (sh * Qts_s)) + (sh / QL_s);
    const rho_s = p.rho || 1.205585;
    const c_s = p.c || speedOfSound(20);
    const Qes_s = Math.max(1e-3, p.Qes || Qts_s);
    const hasAcoustic = (p.Vas > 0 && p.Sd_m2 > 0 && p.Pe > 0);
    const ws_s = 2.0 * Math.PI * Fs_s;
    const Cms_s = hasAcoustic ? ((p.Vas / 1000.0) / (rho_s * c_s * c_s * p.Sd_m2 * p.Sd_m2)) : 0;
    const xRefRms = hasAcoustic ? Math.sqrt((p.Pe * Cms_s) / (ws_s * Qes_s)) : 0;
    const hpfOn = Number.isFinite(p.hpfHz) && p.hpfHz > 0;
    const hpfType = p.hpfType || 'LR24';
    const lpfOn = Number.isFinite(p.lpfHz) && p.lpfHz > 0;
    const lpfType = p.lpfType || 'LR24';
    let maxUp = 0;
    for (let i = 0; i < N; i++) {
      const f = Math.pow(10, logMin + (i / (N - 1)) * (logMax - logMin));
      freqs[i] = f;
      const rw = (2.0 * Math.PI * f) / w0;
      const rw2 = rw * rw;
      const dRe = rw2 * rw2 - a2 * rw2 + 1.0;
      const dIm = -a3 * rw2 * rw + a1 * rw;
      const dMag2 = dRe * dRe + dIm * dIm;
      const db = 10.0 * Math.log10(Math.max(1e-12, Math.pow(rw, 8) / dMag2));
      dbs[i] = db;
      if (db > peakDb) { peakDb = db; fPeak = f; peakIdx = i; }
      if (hasAcoustic) {
        const hpfMag = hpfOn ? evalFilterComplex(f, p.hpfHz, 'hpf', hpfType).mag : 1.0;
        const lpfMag = lpfOn ? evalFilterComplex(f, p.lpfHz, 'lpf', lpfType).mag : 1.0;
        const up = (2.0 * Math.PI * f * p.Sd_m2 * xRefRms / Math.sqrt(Math.max(1e-18, dMag2))) * hpfMag * lpfMag;
        if (up > maxUp) maxUp = up;
      }
    }
    let f3Exact = 0;
    for (let i = 1; i < N; i++) {
      if (dbs[i - 1] < -3.0 && dbs[i] >= -3.0) {
        const frac = (-3.0 - dbs[i - 1]) / Math.max(1e-9, dbs[i] - dbs[i - 1]);
        f3Exact = lerpLog(freqs[i - 1], freqs[i], frac);
        break;
      }
    }
    return { f3Exact, peakDb, fPeak, maxUp };
  }

  if (p.boxType === 'bp4' || p.boxType === 'bp6') {
    const bpModel = buildBandPassAcousticModel(p);
    const hpfOn = Number.isFinite(p.hpfHz) && p.hpfHz > 0;
  const hpfType = p.hpfType || 'LR24';
  const lpfOn = Number.isFinite(p.lpfHz) && p.lpfHz > 0;
  const lpfType = p.lpfType || 'LR24';
  const wrapPi = rad => {
    let r = ((rad + Math.PI) % (2.0 * Math.PI) + 2.0 * Math.PI) % (2.0 * Math.PI) - Math.PI;
    return r;
  };
    let maxUpf = 0;
    let maxUpr = 0;

    for (let i = 0; i < N; i++) {
      const f = Math.pow(10, logMin + (i / (N - 1)) * (logMax - logMin));
      freqs[i] = f;
      const ev = evalBandPassFrequency(bpModel, f);
      const hpfMag = hpfOn ? evalFilterComplex(f, p.hpfHz, 'hpf', hpfType).mag : 1.0;
      const lpfMag = lpfOn ? evalFilterComplex(f, p.lpfHz, 'lpf', lpfType).mag : 1.0;
      const hpfLin = hpfMag * lpfMag;
      const db = 20.0 * Math.log10(Math.max(1e-6, Math.hypot(ev.H_re, ev.H_im)));
      dbs[i] = db;
      if (db > peakDb) { peakDb = db; fPeak = f; peakIdx = i; }
      const upfEff = ev.Upf_mag * hpfLin;
      const uprEff = ev.Upr_mag * hpfLin;
      if (upfEff > maxUpf) maxUpf = upfEff;
      if (uprEff > maxUpr) maxUpr = uprEff;
    }

    const thresh = peakDb - 3.0;
    let fL = freqs[0], fH = freqs[N - 1];
    // Busca bordas externas -3 dB em relação ao pico da banda passante (robusto para 2 picos Chebyshev/BP6)
    for (let i = 1; i < N; i++) {
      if (dbs[i - 1] < thresh && dbs[i] >= thresh) {
        const frac = (thresh - dbs[i - 1]) / Math.max(1e-9, dbs[i] - dbs[i - 1]);
        fL = lerpLog(freqs[i - 1], freqs[i], frac);
        break;
      }
    }
    for (let i = N - 1; i >= 1; i--) {
      if (dbs[i - 1] >= thresh && dbs[i] < thresh) {
        const frac = (dbs[i - 1] - thresh) / Math.max(1e-9, dbs[i - 1] - dbs[i]);
        fH = lerpLog(freqs[i - 1], freqs[i], frac);
        break;
      }
    }
    if (fH <= fL) {
      fL = Math.max(10, fPeak * 0.7);
      fH = Math.min(2000, fPeak * 1.4);
    }

    const f0 = Math.sqrt(fL * fH);
    const bw = Math.max(1.0, fH - fL);
    const octaves = Math.log2(Math.max(1.01, fH / Math.max(1.0, fL)));
    const ev0 = evalBandPassFrequency(bpModel, f0);
    const paCenterDb = 20.0 * Math.log10(Math.max(1e-6, Math.hypot(ev0.H_re, ev0.H_im)));
    const rippleDb = Math.max(0.0, peakDb - paCenterDb);

    // Parâmetros clássicos Band-Pass: Q't (Qbp), DF, S, Pa
    let qtPrime, df, sFactor, paTheoDb, symRatio;
    if (p.boxType === 'bp4') {
      // Protótipo passa-baixas equivalente: Q't = Qts * sqrt(Vas/Vf), S = 1/(2*Q't), DF = 1/Q't = 2*S
      qtPrime = bpModel.Qts * Math.sqrt(bpModel.alphaF);
      df = 1.0 / Math.max(1e-4, qtPrime);
      sFactor = 0.5 * df;
      paTheoDb = 20.0 * Math.log10(Math.max(1e-4, (1.0 + bpModel.alphaR) / Math.max(1e-4, bpModel.alphaF)));
      symRatio = bpModel.Fb / Math.max(1.0, bpModel.fcR);
    } else {
      // BP6: Q't efetivo da banda passante (F0 / BW), DF = 1/Q't, S = DF/2
      qtPrime = f0 / bw;
      df = 1.0 / Math.max(1e-4, qtPrime);
      sFactor = 0.5 * df;
      paTheoDb = paCenterDb;
      symRatio = bpModel.Fb / Math.max(1.0, bpModel.FbVr);
    }

    return {
      fL, fH, f0, bw, octaves, peakDb, paCenterDb, rippleDb, fPeak,
      qtPrime, df, sFactor, paTheoDb, symRatio,
      qtcR: bpModel.qtcR, fcR: bpModel.fcR,
      maxUpf, maxUpr
    };
  }

  if (p.boxType === 'planar') {
    // Planar Horn / Euclides: Solver TMM / ABCD 1D acoplado exato (Câmara Dutada + Túnel λ/4)
    const planarModel = buildPlanarAcousticModel(p);
    const hpfOn = Number.isFinite(p.hpfHz) && p.hpfHz > 0;
  const hpfType = p.hpfType || 'LR24';
  const lpfOn = Number.isFinite(p.lpfHz) && p.lpfHz > 0;
  const lpfType = p.lpfType || 'LR24';
  const wrapPi = rad => {
    let r = ((rad + Math.PI) % (2.0 * Math.PI) + 2.0 * Math.PI) % (2.0 * Math.PI) - Math.PI;
    return r;
  };
    let maxUp = 0;
    const peakLo = (planarModel.planarRearMode === 'sealed')
      ? Math.max(planarModel.Fs * 1.25, 55.0)
      : Math.max(planarModel.Fb * 1.35, 55.0);
    const peakHi = Math.min(1800.0, Math.max(planarModel.fQuarterWave * 3.0, 600.0));
    for (let i = 0; i < N; i++) {
      const f = Math.pow(10, logMin + (i / (N - 1)) * (logMax - logMin));
      freqs[i] = f;
      const ev = evalPlanarFrequency(planarModel, f);
      const mag = Math.max(1e-6, Math.hypot(ev.H_re, ev.H_im));
      const db = 20.0 * Math.log10(mag);
      dbs[i] = db;
      if (f >= peakLo && f <= peakHi && db > peakDb) {
        peakDb = db;
        fPeak = f;
        peakIdx = i;
      }
      const hpfMag = hpfOn ? evalFilterComplex(f, p.hpfHz, 'hpf', hpfType).mag : 1.0;
      const lpfMag = lpfOn ? evalFilterComplex(f, p.lpfHz, 'lpf', lpfType).mag : 1.0;
      const hpfLin = hpfMag * lpfMag;
      const upVal = ev.Up_mag * hpfLin;
      if (upVal > maxUp) maxUp = upVal;
    }
    if (peakDb < -900) { peakDb = 0; fPeak = planarModel.fQuarterWave; }
    else if (peakIdx > 0 && peakIdx < N - 1) {
      const fRefLo = Math.max(peakLo, freqs[peakIdx - 1]);
      const fRefHi = Math.min(peakHi, freqs[peakIdx + 1]);
      for (let f = fRefLo; f <= fRefHi; f += 0.25) {
        const evR = evalPlanarFrequency(planarModel, f);
        const dbR = 20.0 * Math.log10(Math.max(1e-6, Math.hypot(evR.H_re, evR.H_im)));
        if (dbR > peakDb) {
          peakDb = dbR;
          fPeak = f;
        }
      }
    }
    // Vale real λ/2 acoplado (mínimo local de |H(jw)| acima do pico λ/4 considerando dispersão de Beranek xr(ka))
    let dipDb = 999;
    let fDip = Math.min(2000.0, fPeak * 2.0);
    const dipLo = fPeak * 1.15;
    const dipHi = Math.min(2000.0, fPeak * 3.8);
    for (let i = 0; i < N; i++) {
      const f = freqs[i];
      if (f >= dipLo && f <= dipHi && dbs[i] < dipDb) {
        dipDb = dbs[i];
        fDip = f;
      }
    }
    let f3Planar = planarModel.Fb;
    for (let i = 1; i < N; i++) {
      if (dbs[i - 1] < -3.0 && dbs[i] >= -3.0) {
        const frac = (-3.0 - dbs[i - 1]) / Math.max(1e-9, dbs[i] - dbs[i - 1]);
        f3Planar = lerpLog(freqs[i - 1], freqs[i], frac);
        break;
      }
    }
    return {
      f3Exact: f3Planar,
      peakDb,
      fPeak,
      dipDb: dipDb < 900 ? dipDb : 0,
      fDip,
      fQuarterWave: fPeak,
      fHalfWave: fDip,
      fQuarterWaveGeo: planarModel.fQuarterWave,
      maxUp
    };
  }

  // ALN-CRIT-04: ramo sealed com interpolação log-linear em ln(f)
  if (p.boxType === 'sealed') {
    const Fs_s = Math.max(1e-3, p.Fs || 0);
    const Qts_s = Math.max(1e-3, p.Qts || 0);
    const alpha_s = Math.max(0, p.alpha || 0);
    const fc = Fs_s * Math.sqrt(1.0 + alpha_s);
    const qtc = Qts_s * Math.sqrt(1.0 + alpha_s);
    for (let i = 0; i < N; i++) {
      const f = Math.pow(10, logMin + (i / (N - 1)) * (logMax - logMin));
      freqs[i] = f;
      const r = f / fc;
      const r2 = r * r;
      const den2 = Math.pow(1.0 - r2, 2) + Math.pow(r / qtc, 2);
      const db = 10.0 * Math.log10(Math.max(1e-12, (r2 * r2) / Math.max(1e-18, den2)));
      dbs[i] = db;
      if (db > peakDb) { peakDb = db; fPeak = f; peakIdx = i; }
    }
    let f3Exact = 0;
    for (let i = 1; i < N; i++) {
      if (dbs[i - 1] < -3.0 && dbs[i] >= -3.0) {
        const frac = (-3.0 - dbs[i - 1]) / Math.max(1e-9, dbs[i] - dbs[i - 1]);
        f3Exact = lerpLog(freqs[i - 1], freqs[i], frac);
        break;
      }
    }
    return { f3Exact, peakDb, fPeak, fc, qtc };
  }

  return { f3Exact: 0, peakDb: 0, fPeak: p.Fs || 40 };
}

// Limite perceptual de atraso de grupo (curva exponencial inversa derivada de ensaios psicoacústicos; retorna ms ou null se f >= ~11.4 kHz)
function evalFuttrupGroupDelayLimitMs(f) {
  if (!Number.isFinite(f) || f <= 0) return null;
  const den = 5.6413 * Math.pow(f, 0.81511) - f;
  return den > 1e-6 ? (1160.6 / den) : null;
}

// Número de Strouhal para escoamento oscilatório no duto: St = (2*pi*f*a) / u_pico
// St < 1.0 é um INDICADOR HEURÍSTICO de risco de escoamento oscilatório (não uma
// lei física universal). A formação real de vórtices depende do raio de curvatura
// da extremidade do duto (Roozen et al., R-17): extremidade reta (R_curv ≈ 0)
// favorece vórtices; boca flareada (R_curv > 0) os atenua. Nenhum limiar é imposto
// como norma — apenas sinalização de investigação (classe C).
function computePortStrouhal(f, vRms, portRadiusM) {
  if (!Number.isFinite(f) || !Number.isFinite(vRms) || !Number.isFinite(portRadiusM)) return Infinity;
  if (f <= 0 || vRms <= 1e-6 || portRadiusM <= 0) return Infinity;
  const uPeak = vRms * Math.SQRT2;
  return (2.0 * Math.PI * f * portRadiusM) / uPeak;
}

// Raio de curvatura heurístico da extremidade do duto (R_curv), em metros.
// Fonte: Roozen et al. 1998 (R-17) — ruído de vórtice depende do raio de curvatura
// da boca, não apenas do raio hidráulico. Valores são convenções de projeto, não
// medições:
//   - 'flared': boca com transição suave; R_curv ≈ raio do duto
//   - 'round'/'slot'/'slot_wall'/'triangle': aresta viva; R_curv ≈ 0
function portEndCurvatureRadius(portType, portRadiusM) {
  const r = Number.isFinite(portRadiusM) && portRadiusM > 0 ? portRadiusM : 0;
  if (portType === 'flared') return r;
  return 0;
}

// Função de transferência analógica complexa da Transformada de Linkwitz:
// H(s) = (s^2 + (w0/Q0)s + w0^2) / (s^2 + (wp/Qp)s + wp^2)
function evalLinkwitzTransformComplex(f, f0, q0, fp, qp) {
  if (!Number.isFinite(f) || f <= 0 || !Number.isFinite(f0) || f0 <= 0 || !Number.isFinite(q0) || q0 <= 0 || !Number.isFinite(fp) || fp <= 0 || !Number.isFinite(qp) || qp <= 0) {
    return { re: 1.0, im: 0.0, mag: 1.0, db: 0.0, phaseRad: 0.0 };
  }
  const w = 2.0 * Math.PI * f;
  const w0 = 2.0 * Math.PI * f0;
  const wp = 2.0 * Math.PI * fp;
  const w2 = w * w;
  const nRe = (w0 * w0) - w2;
  const nIm = (w * w0) / q0;
  const dRe = (wp * wp) - w2;
  const dIm = (w * wp) / qp;
  const dMag2 = Math.max(1e-30, dRe * dRe + dIm * dIm);
  const re = (nRe * dRe + nIm * dIm) / dMag2;
  const im = (nIm * dRe - nRe * dIm) / dMag2;
  const mag = Math.max(1e-9, Math.hypot(re, im));
  return { re, im, mag, db: 20.0 * Math.log10(mag), phaseRad: Math.atan2(im, re) };
}

// Síntese biquad IIR bilinear (padrão 48 kHz) da Transformada de Linkwitz com ganho DC exato (f0/fp)^2
function computeLinkwitzTransformCircuit(f0, q0, fp, qp, fsDsp = 48000) {
  const f0s = Math.max(1.0, Number(f0) || 40.0);
  const q0s = Math.max(0.1, Number(q0) || 0.707);
  const fps = Math.max(1.0, Number(fp) || 28.0);
  const qps = Math.max(0.1, Number(qp) || 0.707);
  const fs = Math.max(8000, Number(fsDsp) || 48000);
  const w0 = 2.0 * Math.PI * f0s;
  const wp = 2.0 * Math.PI * fps;
  const k = 2.0 * fs;
  const k2 = k * k;
  const w02 = w0 * w0;
  const wp2 = wp * wp;
  const bw0 = (w0 * k) / q0s;
  const bwp = (wp * k) / qps;

  const a0Raw = k2 + bwp + wp2;
  const b0 = (k2 + bw0 + w02) / a0Raw;
  const b1 = (2.0 * (w02 - k2)) / a0Raw;
  const b2 = (k2 - bw0 + w02) / a0Raw;
  const a1 = (2.0 * (wp2 - k2)) / a0Raw;
  const a2 = (k2 - bwp + wp2) / a0Raw;
  const dcGainLin = Math.pow(f0s / fps, 2);
  return {
    b0, b1, b2, a0: 1.0, a1, a2,
    fs,
    dcGainLin,
    dcGainDb: 20.0 * Math.log10(Math.max(1e-9, dcGainLin))
  };
}

// Volume de ar frontal do cone (mm -> L)
function computeConeFrontVolumeL(dims = {}) {
  const d1 = Math.max(0, Number(dims.d1) || 0);
  const d2 = Math.max(0, Number(dims.d2) || 0);
  const d3 = Math.max(0, dims.d3 !== undefined ? (Number(dims.d3) || 0) : d2);
  const h1 = Math.max(0, Number(dims.h1) || 0);
  const h2 = Math.max(0, Number(dims.h2) || 0);
  const h3 = Number(dims.h3) || 0;
  const vLipMm3 = (Math.PI / 4.0) * d1 * d1 * h1;
  const vConeMm3 = (Math.PI / 12.0) * h2 * (d1 * d1 + d1 * d2 + d2 * d2);
  const r3 = d3 * 0.5;
  const absH3 = Math.abs(h3);
  const vCapMagMm3 = absH3 > 0 ? ((Math.PI / 6.0) * absH3 * (3.0 * r3 * r3 + absH3 * absH3)) : 0;
  const vCapSignedMm3 = h3 >= 0 ? vCapMagMm3 : -vCapMagMm3;
  return Math.max(0, (vLipMm3 + vConeMm3 - vCapSignedMm3) / 1e6);
}

// Semi-indutância Leach: Z_L = K*(jw)^n (ref 1 kHz)
function evalVoiceCoilInductanceZ(f, leMh, leExp = 1.0) {
  const leH = Math.max(0, Number(leMh) || 0) / 1000.0;
  if (!(leH > 0) || !Number.isFinite(f) || f <= 0) return { re: 0.0, im: 0.0 };
  const w = 2.0 * Math.PI * f;
  const n = Math.max(0.40, Math.min(1.0, Number.isFinite(Number(leExp)) ? Number(leExp) : 1.0));
  if (Math.abs(n - 1.0) < 1e-6) return { re: 0.0, im: w * leH };
  const wRef = 2.0 * Math.PI * 1000.0;
  const zMag = leH * Math.pow(wRef, 1.0 - n) * Math.pow(w, n);
  const ang = 0.5 * Math.PI * n;
  return { re: zMag * Math.cos(ang), im: zMag * Math.sin(ang) };
}

// Zobel paralelo em Z_drv(jw)
function applyZobelParallel(zRe, zIm, f, rZobel, cZobelUf) {
  const rZ = Number(rZobel) || 0;
  const cF = (Number(cZobelUf) || 0) * 1e-6;
  if (!(rZ > 0) || !(cF > 0) || !Number.isFinite(f) || f <= 0) return { re: zRe, im: zIm };
  const w = 2.0 * Math.PI * f;
  const z2Re = rZ;
  const z2Im = -1.0 / (w * cF);
  const nRe = zRe * z2Re - zIm * z2Im;
  const nIm = zRe * z2Im + zIm * z2Re;
  const dRe = zRe + z2Re;
  const dIm = zIm + z2Im;
  const d2 = Math.max(1e-18, dRe * dRe + dIm * dIm);
  return {
    re: (nRe * dRe + nIm * dIm) / d2,
    im: (nIm * dRe - nRe * dIm) / d2
  };
}

let lastInputValidationError = null;

function recalculate(opts = {}) {
  const boxType = document.getElementById('boxType').value;
  const planarRearMode = (document.getElementById('wlPlanarRearMode')?.value === 'sealed') ? 'sealed' : 'vented';
  const isPlanarVented = (boxType === 'planar' && planarRearMode !== 'sealed');
  const isVented = (boxType === 'bass-reflex' || boxType === 'bp4' || boxType === 'bp6' || isPlanarVented);
  const isBP = (boxType === 'bp4' || boxType === 'bp6');
  const isFreeAir = (boxType === 'free-air');
  const isSealedOrFree = (boxType === 'sealed' || isFreeAir || (boxType === 'planar' && planarRearMode === 'sealed'));
  document.getElementById('portControls').style.display = ((isVented || boxType === 'planar') ? 'block' : 'none');
  const ltSec = document.getElementById('linkwitzSection');
  if (ltSec) ltSec.style.display = (boxType === 'sealed') ? 'flex' : 'none';

  const rowQl = document.getElementById('rowQlInput');
  const rowVb = document.getElementById('rowVbInput');
  const rngVb = document.getElementById('vbRange');
  const autoWrap = document.getElementById('autoDesignWrap');
  if (rowQl) rowQl.style.display = isSealedOrFree ? 'none' : '';
  if (rowVb) rowVb.style.display = isFreeAir ? 'none' : '';
  if (rngVb) rngVb.style.display = isFreeAir ? 'none' : '';
  if (autoWrap) autoWrap.style.display = isFreeAir ? 'none' : '';

  const bpCtrl = document.getElementById('bpControls');
  const bp6Extra = document.getElementById('bp6ExtraRow');
  const bp4Synth = document.getElementById('bp4SynthParams');
  const bp6Synth = document.getElementById('bp6SynthBtnRow');
  const bpPresetSel = document.getElementById('bpAlignPreset');
  const vbLbl = document.getElementById('vbInputLabel');
  const portVfHdr = document.getElementById('portVfHeader');
  const portVrSec = document.getElementById('portVrSection');
  const portVrHdr = document.getElementById('portVrHeader');
  const portVrRound = document.getElementById('portVrRoundFields');
  if (bpCtrl) bpCtrl.style.display = isBP ? 'flex' : 'none';
  if (bp6Extra) bp6Extra.style.display = (boxType === 'bp6') ? 'flex' : 'none';
  if (bp4Synth) bp4Synth.style.display = (boxType === 'bp4') ? 'flex' : 'none';
  if (bp6Synth) bp6Synth.style.display = (boxType === 'bp6') ? 'flex' : 'none';
  if (bpPresetSel && isBP) {
    const opts = bpPresetSel.options ? Array.from(bpPresetSel.options) : [];
    opts.forEach(opt => {
      const optIsBp6 = String(opt.value || '').startsWith('bp6_');
      const hide = (boxType === 'bp6') ? !optIsBp6 : optIsBp6;
      opt.hidden = hide;
      opt.disabled = hide;
    });
    const isBp6Val = String(bpPresetSel.value || '').startsWith('bp6_');
    if (boxType === 'bp6' && !isBp6Val) bpPresetSel.value = 'bp6_flat';
    else if (boxType === 'bp4' && isBp6Val) {
      bpPresetSel.value = 'butterworth';
      onBpAlignPresetChange();
    }
  }
  if (vbLbl) vbLbl.textContent = isBP ? 'Câm. Front. VF (L):' : 'Vol. Vb (L):';
  if (portVfHdr) portVfHdr.style.display = isBP ? 'block' : 'none';
  if (portVrSec) portVrSec.style.display = (boxType === 'bp6') ? 'flex' : 'none';

  const portTypeEl = document.getElementById('portType');
  if (portTypeEl && portTypeEl.options) {
    Array.from(portTypeEl.options).forEach(opt => {
      if (opt && opt.value === 'triangle') {
        opt.disabled = isBP;
        opt.hidden = isBP;
      }
    });
    if (isBP && portTypeEl.value === 'triangle') portTypeEl.value = 'round';
  }
  const portType = portTypeEl?.value || 'round';
  const isSlot = (portType === 'slot' || portType === 'slot_wall');
  const isTri = (portType === 'triangle');
  const isPlanarBox = (boxType === 'planar');
  const pStyleVis = document.getElementById('wlPlanarStyle')?.value || 'square';
  const pSlotPosVis = (document.getElementById('wlPlanarSlotPos')?.value === 'top') ? 'top' : 'bottom';
  if (portVrHdr) portVrHdr.textContent = 'Câmara Traseira (VR — Paralela)';
  if (portVrRound) portVrRound.style.display = (boxType === 'bp6' && !isSlot) ? 'flex' : 'none';
  const portTypeRow = document.getElementById('portTypeRow');
  const planarVentHdr = document.getElementById('planarVentHeader');
  const roundFields = document.getElementById('portRoundFields');
  const slotFields = document.getElementById('portSlotFields');
  const triFields = document.getElementById('portTriFields');
  if (portTypeRow) portTypeRow.style.display = isPlanarBox ? 'none' : 'flex';
  const planarSideFields = document.getElementById('planarSideFields');
  if (planarSideFields) planarSideFields.style.display = isPlanarBox ? 'flex' : 'none';
  const portSum = document.querySelector('#portControls > summary');
  if (portSum) portSum.textContent = isPlanarBox ? 'Planar (Duto & Canhão G)' : 'Duto (Aerodinâmica)';
  if (planarVentHdr) {
    planarVentHdr.style.display = isPlanarVented ? 'block' : 'none';
    if (isPlanarVented) {
      planarVentHdr.textContent = (pStyleVis === 'triangle')
        ? 'Ventilação Traseira Planar (4× Cantos 45°)'
        : (pStyleVis === 'round'
          ? 'Ventilação Traseira Planar (Duto Redondo / Aeroport)'
          : (pSlotPosVis === 'top'
            ? 'Ventilação Traseira Planar (Régua Superior)'
            : 'Ventilação Traseira Planar (Fenda Inferior)'));
    }
  }
  const showRound = (!isPlanarBox && !isSlot && !isTri) || (isPlanarVented && pStyleVis === 'round');
  if (roundFields) roundFields.style.display = showRound ? 'flex' : 'none';
  if (slotFields) slotFields.style.display = (!isPlanarBox && isSlot) ? 'flex' : 'none';
  if (triFields) triFields.style.display = (!isPlanarBox && isTri) ? 'flex' : 'none';
  if (isPlanarBox) {
    const grpStyle = document.getElementById('wlPlanarStyle')?.parentElement;
    const grpSlotPos = document.getElementById('wlPlanarSlotPos')?.parentElement;
    const grpC4 = document.getElementById('wlPlanarC4')?.parentElement;
    const grpZLeg = document.getElementById('wlPlanarZLeg')?.parentElement;
    if (grpStyle) grpStyle.style.display = isPlanarVented ? '' : 'none';
    if (grpSlotPos) grpSlotPos.style.display = (isPlanarVented && pStyleVis === 'square') ? '' : 'none';
    if (grpC4) grpC4.style.display = (isPlanarVented && pStyleVis === 'square') ? '' : 'none';
    if (grpZLeg) grpZLeg.style.display = (isPlanarVented && pStyleVis === 'triangle') ? '' : 'none';
  }

  const nDrivers = Math.max(1, parseInt(document.getElementById('simNumDrivers')?.value) || 1);
  const rawDeltaTStr = document.getElementById('thermalDeltaT')?.value;
  const hasDeltaTInput = rawDeltaTStr !== undefined && rawDeltaTStr !== null && String(rawDeltaTStr).trim() !== '';
  const deltaTRaw = hasDeltaTInput ? Number(rawDeltaTStr) : 0;
  const deltaT = (Number.isFinite(deltaTRaw) && deltaTRaw >= 0) ? deltaTRaw : 0;

  const strictNum = (raw) => {
    if (raw === undefined || raw === null) return NaN;
    const s = String(raw).trim();
    return s === '' ? NaN : Number(s);
  };
  const Fs = strictNum(document.getElementById('tsFs').value);
  const Qes_nom = strictNum(document.getElementById('tsQes').value);
  const Qms = strictNum(document.getElementById('tsQms').value);
  const Re_nom = strictNum(document.getElementById('tsRe').value);
  const rawLeStr = document.getElementById('tsLe')?.value;
  const hasLeInput = rawLeStr !== undefined && rawLeStr !== null && String(rawLeStr).trim() !== '';
  const rawLe = hasLeInput ? Number(rawLeStr) : 0;
  const Le_mH = (Number.isFinite(rawLe) && rawLe >= 0) ? rawLe : 0;
  const rawLeExp = parseFloat(document.getElementById('tsLeExp')?.value);
  const leExpVal = Number.isFinite(rawLeExp) ? Math.max(0.40, Math.min(1.0, rawLeExp)) : 1.0;
  const Vas_single = strictNum(document.getElementById('tsVas').value);
  const Pe_single = strictNum(document.getElementById('tsPe').value);
  const Sd_single_m2 = strictNum(document.getElementById('tsSd').value) / 10000.0;
  const Xmax_mm = strictNum(document.getElementById('tsXmax').value);
  const Vsub_single = strictNum(document.getElementById('tsVsub').value);
  const diaNom = parseFloat(document.getElementById('tsDia')?.value) || 15;

  // Compressão térmica da bobina (Re(T) = Re * (1 + alpha_cu * deltaT))
  const thermalFactor = 1.0 + 0.00393 * deltaT;
  const Re = Re_nom * thermalFactor;
  const Qes = Qes_nom * thermalFactor;
  const powerCompDb = deltaT > 0 ? (-10.0 * Math.log10(thermalFactor)) : 0.0;

  // Acoplamento acústico de N drivers idênticos em câmara comum
  const Vas = Vas_single * nDrivers;
  const Sd_m2 = Sd_single_m2 * nDrivers;
  const Pe = Pe_single * nDrivers;
  const Vsub = Vsub_single * nDrivers;

  const rawVbStr = document.getElementById('vbInput')?.value;
  const hasVbInput = rawVbStr !== undefined && rawVbStr !== null && String(rawVbStr).trim() !== '';
  const VbRaw = hasVbInput ? Number(rawVbStr) : NaN;
  const Vb = (isFreeAir && !hasVbInput) ? 0 : VbRaw;
  const rawVrStr = document.getElementById('vrInput')?.value;
  const VrRaw = (rawVrStr === undefined || rawVrStr === null || String(rawVrStr).trim() === '') ? NaN : Number(rawVrStr);
  const rawFbStr = document.getElementById('fbInput')?.value;
  const fbRawGate = (rawFbStr === undefined || rawFbStr === null || String(rawFbStr).trim() === '') ? NaN : Number(rawFbStr);
  const rawFbVrStr = document.getElementById('fbVrInput')?.value;
  const fbVrRawGate = (rawFbVrStr === undefined || rawFbVrStr === null || String(rawFbVrStr).trim() === '') ? NaN : Number(rawFbVrStr);
  const rawQlStr = document.getElementById('qlInput')?.value;
  const hasQlInput = rawQlStr !== undefined && rawQlStr !== null && String(rawQlStr).trim() !== '';
  const qlParsed = hasQlInput ? Number(rawQlStr) : NaN;
  const QL = (!hasQlInput && isSealedOrFree) ? 7.0 : qlParsed;
  const rawTempVal = document.getElementById('tempInput')?.value;
  const tempC = (rawTempVal === undefined || rawTempVal === null || String(rawTempVal).trim() === '') ? NaN : Number(rawTempVal);
  const cabinM = strictNum(document.getElementById('cabinLen').value);
  const isPosFin = v => Number.isFinite(v) && v > 0;
  const vbInvalid = isFreeAir ? (hasVbInput && (!Number.isFinite(VbRaw) || VbRaw < 0)) : !isPosFin(VbRaw);
  const qlInvalid = isSealedOrFree ? (hasQlInput && !isPosFin(qlParsed)) : !isPosFin(qlParsed);
  const leInvalid = hasLeInput && (!Number.isFinite(rawLe) || rawLe < 0);
  const deltaTInvalid = hasDeltaTInput && (!Number.isFinite(deltaTRaw) || deltaTRaw < 0);
  const vrInvalid = isBP && !isPosFin(VrRaw);
  const fbInvalid = isVented && !isAutoTune && !isPosFin(fbRawGate);
  const fbVrInvalid = (boxType === 'bp6') && !isAutoTune && !isPosFin(fbVrRawGate);
  if (
    vbInvalid ||
    !isPosFin(Fs) ||
    !isPosFin(Qes_nom) ||
    !isPosFin(Qms) ||
    !isPosFin(Re_nom) ||
    !isPosFin(Vas_single) ||
    !isPosFin(Pe_single) ||
    !isPosFin(Sd_single_m2) ||
    !isPosFin(Xmax_mm) ||
    !Number.isFinite(Vsub_single) || Vsub_single < 0 ||
    qlInvalid ||
    !isPosFin(cabinM) ||
    !Number.isFinite(tempC) || tempC <= -273.15 ||
    leInvalid ||
    deltaTInvalid ||
    vrInvalid ||
    fbInvalid ||
    fbVrInvalid
  ) {
    lastInputValidationError = 'Parâmetros físicos inválidos (valores ≤ 0, NaN/Infinity, Le < 0, ΔT < 0, Fb/Vr/FbVr inválidos ou T ≤ -273.15 °C).';
    return;
  }
  lastInputValidationError = null;
  const Vr = Math.max(0.5, Number.isFinite(VrRaw) && VrRaw > 0 ? VrRaw : (Vb * 0.75));
  const fbVrRaw = parseFloat(document.getElementById('fbVrInput')?.value);
  let FbVr = Math.max(15.0, (Number.isFinite(fbVrRaw) && fbVrRaw > 0) ? fbVrRaw : 35.0);
  const hpfRaw = parseFloat(document.getElementById('hpfCutoff').value);
  const hpfHz = isHpfEnabled ? (Number.isFinite(hpfRaw) && hpfRaw > 0 && hpfRaw < 20000 ? hpfRaw : 0) : 0;
  const hpfType = document.getElementById('hpfType')?.value || 'LR24';
  const lpfRaw = parseFloat(document.getElementById('lpfCutoff')?.value);
  const lpfHz = isLpfEnabled ? (Number.isFinite(lpfRaw) && lpfRaw > 0 && lpfRaw < 20000 ? lpfRaw : 0) : 0;
  const lpfType = document.getElementById('lpfType')?.value || 'LR24';

  const dspIssues = [];
  if (isHpfEnabled && (!Number.isFinite(hpfRaw) || hpfRaw <= 0 || hpfRaw >= 20000)) {
    dspIssues.push({
      id: 'G4', code: 'DSP_HPF_INVALID', severity: 'critical',
      badge: 'HPF inválido', value: hpfRaw, limit: 20000, freq: null,
      message: `Frequência HPF inválida (${Number.isFinite(hpfRaw) ? hpfRaw : 'NaN'} Hz): exige 0 < fc < 20000 Hz.`
    });
  }
  if (isLpfEnabled && (!Number.isFinite(lpfRaw) || lpfRaw <= 0 || lpfRaw >= 20000)) {
    dspIssues.push({
      id: 'G4', code: 'DSP_LPF_INVALID', severity: 'critical',
      badge: 'LPF inválido', value: lpfRaw, limit: 20000, freq: null,
      message: `Frequência LPF inválida (${Number.isFinite(lpfRaw) ? lpfRaw : 'NaN'} Hz): exige 0 < fc < 20000 Hz.`
    });
  }
  if (isHpfEnabled && isLpfEnabled && hpfHz > 0 && lpfHz > 0 && hpfHz >= lpfHz) {
    dspIssues.push({
      id: 'G4', code: 'DSP_HPF_GE_LPF', severity: 'critical',
      badge: `HPF ≥ LPF`, value: hpfHz, limit: lpfHz, freq: hpfHz,
      message: `Sobreposição proibida de crossover: HPF (${hpfHz.toFixed(0)} Hz) ≥ LPF (${lpfHz.toFixed(0)} Hz) — cancelamento total da banda útil.`
    });
  }

  const portLayoutSim = document.getElementById('wlPortLayout')?.value || 'independent';
  const isSharedCenterRoundSim = (boxType === 'bass-reflex' && nDrivers === 2 && portLayoutSim === 'center_shared' && portType === 'round');
  const numD = isSharedCenterRoundSim ? 1 : (parseInt(document.getElementById('numDucts').value) || 1);
  const dDia = parseFloat(document.getElementById('ductDia').value) || 4.0;
  const dThick = parseFloat(document.getElementById('ductThick').value) || 1.5;
  const numDVrRaw = Math.max(1, parseInt(document.getElementById('numDuctsVr')?.value) || 1);
  const numDVr = (boxType === 'bp6' && nDrivers === 2) ? Math.max(2, numDVrRaw % 2 === 0 ? numDVrRaw : numDVrRaw + 1) : numDVrRaw;
  const dDiaVr = Math.max(1.0, parseFloat(document.getElementById('ductDiaVr')?.value) || 4.0);
  const dThickVr = Math.max(0.5, parseFloat(document.getElementById('ductThickVr')?.value) || 1.5);
  const slotW = parseFloat(document.getElementById('slotW')?.value) || 35.0;
  const slotH = parseFloat(document.getElementById('slotH')?.value) || 6.0;
  const slotWallThick = parseFloat(document.getElementById('slotWallThick')?.value) || 18.0;
  const triCount = parseInt(document.getElementById('triCount')?.value) || 4;
  const triA = parseFloat(document.getElementById('triA')?.value) || 14.0;
  const triB = triA;
  const triBEl = document.getElementById('triB');
  if (triBEl) triBEl.value = String(triA);
  const triHypEl = document.getElementById('triHypOut');
  if (triHypEl) triHypEl.value = (triA * Math.SQRT2).toFixed(2);

  const Qts = (Qms * Qes) / (Qms + Qes);
  const c = speedOfSound(tempC);
  const rho = airDensity(tempC);
  const EBP = Fs / Qes;
  const Vd = Sd_m2 * (Xmax_mm / 1000.0) * 1000.0;
  const F100 = c / cabinM;

  // Atualiza pílulas de aptidão de topologia para o driver atual
  const suit = computeTopologySuitability({ EBP: Fs / Qes_nom, Qts: (Qms * Qes_nom) / (Qms + Qes_nom), dia: diaNom });
  document.querySelectorAll('#topoSuitPills .topo-pill').forEach(btn => {
    const t = btn.getAttribute('data-topo');
    const info = suit[t];
    btn.classList.remove('active', 'suit-ideal', 'suit-ok', 'suit-avoid');
    if (t === boxType) btn.classList.add('active');
    if (info) {
      btn.classList.add('suit-' + info.level);
      btn.title = info.reason;
      const dot = btn.querySelector('.topo-dot');
      if (dot) dot.style.color = info.level === 'ideal' ? '#10b981' : (info.level === 'ok' ? '#f59e0b' : '#ef4444');
    }
  });

  const thBadge = document.getElementById('thermalCompBadge');
  if (thBadge) {
    if (deltaT > 0) {
      thBadge.style.display = 'block';
      thBadge.innerHTML = `🔥 Bobina +${deltaT}°C (informado): Re=${Re.toFixed(2)}Ω | Qts=${Qts.toFixed(3)} | <b>Perda: ${powerCompDb.toFixed(2)} dB</b>`;
    } else {
      thBadge.style.display = 'none';
    }
  }

  const no_frac = (4.0 * (Math.PI**2) / (c**3)) * ((Fs**3) * (Vas / 1000.0) / Qes);
  const spl_1w = 10.0 * Math.log10(Math.max(1e-30, splConstantFromRhoC(rho, c) * no_frac));
  const spl_rated = spl_1w + 10.0 * Math.log10(Pe);

  let alpha = isFreeAir ? 0.0 : (Vas / Vb);
  let Fb, F3, FH = 0, Vtot, LvCm = 0, DeqIn = 0, airVel = 0, airVelVr = 0, machPct = 0, qtc, fc, fgmax, fxmax, ripple = 0, alignName = '', alignSub = '', alignLabel = 'Alinhamento 4ª Ordem', alignColor = '#38bdf8', kpi2SubTxt = '';
  let fPipe1 = 0, velWarn = +(c * 0.05).toFixed(1), velLimit = +(c * 0.07).toFixed(1), portGeom = null, portGeomVr = null, vrPortType = null, bpEval = null, planarEval = null, brEvalRef = null;

  const optimalFb = Fs * Math.pow(alpha, 0.31);
  const optimalF3 = Fs * Math.pow(alpha, 0.44);
  updateFbLockButtonUI(boxType);
  const vbBadgeGlobal = document.getElementById('vbValBadge');
  if (vbBadgeGlobal) vbBadgeGlobal.textContent = Vb.toFixed(1) + ' L';

  const wlAMm = parseFloat(document.getElementById('wlWidthA')?.value) || 550;
  const wlBMm = parseFloat(document.getElementById('wlHeightB')?.value) || 480;
  const wlTMm = parseFloat(document.getElementById('wlThickness')?.value) || 18;
  const planarStyle = document.getElementById('wlPlanarStyle')?.value || 'square';
  const planarRadiation = (document.getElementById('wlPlanarRadiation')?.value === 'exact') ? 'exact' : 'beranek';
  const planarSlotPos = (document.getElementById('wlPlanarSlotPos')?.value === 'top') ? 'top' : 'bottom';
  const planarRecuoInput = document.getElementById('wlPlanarRecuoG')?.value;
  const planarC4Input = document.getElementById('wlPlanarC4')?.value;
  const planarZLegInput = document.getElementById('wlPlanarZLeg')?.value;
  const planarTunnelGeom = resolvePlanarTunnelGeometry({
    A: wlAMm, B: wlBMm, t: wlTMm, nDrivers, planarStyle, planarSlotPos,
    recuoGInput: planarRecuoInput, c4Input: planarC4Input, zLegInput: planarZLegInput,
    planarRearMode
  });
  const planarTunnelMm = planarTunnelGeom.recuoG;
  const fQuarterWaveGeo = c / (4.0 * planarTunnelGeom.Leff_m);
  let fQuarterWave = fQuarterWaveGeo;
  let fHalfWave = 2.0 * fQuarterWaveGeo;

  if (isVented) {
    const fbGroup = document.getElementById('fbControlGroup');
    if (fbGroup) fbGroup.style.display = 'block';

    if (boxType === 'bass-reflex' || boxType === 'planar') {
      alignLabel = (boxType === 'planar') ? 'Planar TMM (Dutada + λ/4)' : 'Alinhamento 4ª Ordem';
      if (isAutoTune) {
        const useExactAuto = (autoDesignExactFb !== null && autoDesignVbRef !== null && Math.abs(Vb - autoDesignVbRef) < 0.15);
        Fb = useExactAuto ? autoDesignExactFb : optimalFb;
        document.getElementById('fbInput').value = Fb.toFixed(2);
        syncSliderRange('fbRange', parseFloat(Fb.toFixed(2)), 10);
      } else {
        autoDesignExactFb = null;
        autoDesignVbRef = null;
        const fbRawManual = parseFloat(document.getElementById('fbInput').value);
        Fb = (Number.isFinite(fbRawManual) && fbRawManual > 0) ? fbRawManual : optimalFb;
      }
      const h_ratio = Fb / Fs;
      const brEval = analyzeTransferAlignment({
        boxType, Fs, Qes, Qms, Qts, Re, Le_mH, leExp: leExpVal, Vas, Sd_m2, Pe, Vb, alpha, Fb, QL, rho, c, hpfHz, hpfType, lpfHz, lpfType,
        planarStyle, planarRearMode, planarRadiation, planarTunnelMm,
        planarSt_m2: planarTunnelGeom.St_m2,
        planarRh_m: planarTunnelGeom.rh_m,
        planarAMouth_m: planarTunnelGeom.aMouth_m
      });
      if (boxType === 'planar') {
        planarEval = brEval;
        if (brEval.fQuarterWave > 0) fQuarterWave = brEval.fQuarterWave;
        if (brEval.fHalfWave > 0) fHalfWave = brEval.fHalfWave;
      }
      if (boxType === 'bass-reflex') brEvalRef = brEval;
      ripple = Math.max(0, brEval.peakDb);
      F3 = (brEval.f3Exact > 0)
        ? brEval.f3Exact
        : (isAutoTune ? optimalF3 : optimalF3 * Math.sqrt(Fb / optimalFb));

      if (boxType === 'planar') {
        const styleTag = (planarStyle === 'triangle') ? 'Triângulo' : (planarStyle === 'round' ? 'Redondo' : 'Quadrada');
        alignName = `Planar ${styleTag}`;
        alignColor = '#14b8a6';
        alignSub = `Fb ${Fb.toFixed(1)}Hz · λ/4 ${fQuarterWave.toFixed(0)}Hz · λ/2 ${fHalfWave.toFixed(0)}Hz (G=${planarTunnelMm}mm)`;
        kpi2SubTxt = `F3/Fs = ${(F3 / Fs).toFixed(3)}`;
      } else if (brEval.peakDb > 2.5) {
        alignName = 'C4 Pico Alto';
        alignColor = '#f59e0b';
      } else if (brEval.peakDb > 0.65) {
        alignName = 'C4 Chebyshev';
        alignColor = '#38bdf8';
      } else if (isAutoTune) {
        if (h_ratio < 0.94) alignName = 'SC4 / EBS';
        else if (Qts < 0.38 && Math.abs(h_ratio - 1.0) <= 0.08) alignName = 'SBB4';
        else if (Qts < 0.38) alignName = 'QB3';
        else alignName = 'SC4 / QB3';
      } else {
        if (Math.abs(h_ratio - 1.0) < 0.06 && Qts >= 0.36 && Qts <= 0.43) alignName = 'B4 / QB3';
        else if (h_ratio < 0.94) alignName = 'SC4 / EBS';
        else if (Qts < 0.38 && Math.abs(h_ratio - 1.0) <= 0.08) alignName = 'SBB4';
        else alignName = 'Manual h=' + h_ratio.toFixed(2);
      }

      if (boxType !== 'planar') {
        alignSub = isAutoTune
          ? (brEval.peakDb > 0.65 ? `Pico +${brEval.peakDb.toFixed(1)} dB` : 'Fb = Fs · α^0.31')
          : `h = ${h_ratio.toFixed(3)}` + (brEval.peakDb >= 0.4 ? ` · +${brEval.peakDb.toFixed(1)}dB` : ' · Plano');
        kpi2SubTxt = `F3/Fs = ${(F3 / Fs).toFixed(3)}`;
      }
    } else if (boxType === 'bp4') {
      alignLabel = 'Alinhamento BP4 (4ª)';
      const alphaR = Vas / Vr;
      fc = Fs * Math.sqrt(1.0 + alphaR);
      qtc = Qts * Math.sqrt(1.0 + alphaR);
      // Sintonia simétrica exata BP4 (Geddes / Dickason): Fb = Fc = Fs * sqrt(1 + Vas/Vr)
      const fbOptBp4 = fc;
      const fbRawBp4 = parseFloat(document.getElementById('fbInput').value);
      Fb = isAutoTune ? fbOptBp4 : ((Number.isFinite(fbRawBp4) && fbRawBp4 > 0) ? fbRawBp4 : fbOptBp4);
      if (isAutoTune) {
        document.getElementById('fbInput').value = Fb.toFixed(2);
        syncSliderRange('fbRange', parseFloat(Fb.toFixed(2)), 15);
      }
      if (isBP) syncSliderRange('vrRange', Vr, 5);
      bpEval = analyzeTransferAlignment({
        boxType, Fs, Qes, Qms, Qts, Re, Le_mH, leExp: leExpVal, Vas, Sd_m2, Pe, Vr, Vb, Fb, QL, rho, c, hpfHz, hpfType, lpfHz, lpfType
      });
      F3 = bpEval.fL;
      FH = bpEval.fH;
      const paDb = bpEval.paCenterDb;
      const bw = bpEval.bw;
      const sVal = bpEval.sFactor;
      const qtP = bpEval.qtPrime;
      const dfVal = bpEval.df;
      if (bpEval.rippleDb > 2.0 || sVal < 0.48) {
        alignName = `BP4 Chebyshev SPL (S=${sVal.toFixed(2)})`;
        alignColor = '#f59e0b';
      } else if (sVal < 0.65) {
        alignName = `BP4 Chebyshev (S=${sVal.toFixed(2)}, +${bpEval.rippleDb.toFixed(1)}dB)`;
        alignColor = '#38bdf8';
      } else if (sVal <= 0.78) {
        alignName = `BP4 Butterworth (S=${sVal.toFixed(2)})`;
        alignColor = '#4ade80';
      } else {
        alignName = `BP4 Bessel / Suave (S=${sVal.toFixed(2)})`;
        alignColor = '#38bdf8';
      }
      alignSub = `Q't=${qtP.toFixed(2)} · DF=${dfVal.toFixed(2)} · Qtc=${qtc.toFixed(2)}`;
      kpi2SubTxt = `BW ${bw.toFixed(0)} Hz (${bpEval.octaves.toFixed(2)} oit) · Pa ${paDb >= 0 ? '+' : ''}${paDb.toFixed(1)} dB`;
    } else {
      // BP6 Paralela
      alignLabel = 'Alinhamento BP6 (6ª)';
      const alphaR = Vas / Vr;
      const alphaF = Vas / Vb;
      const fbVrOpt = Math.max(18.0, Fs * Math.pow(Math.max(0.2, alphaR), 0.31) * 0.88);
      const baseRatio = 1.80;
      const fbOptBp6 = Math.max(fbVrOpt * baseRatio, fbVrOpt * (baseRatio - 0.12 + 0.18 * Math.pow(Math.max(0.25, alphaF), 0.31)));
      if (isAutoTune) {
        FbVr = fbVrOpt;
        Fb = fbOptBp6;
        const fbVrEl = document.getElementById('fbVrInput');
        if (fbVrEl) fbVrEl.value = FbVr.toFixed(1);
        syncSliderRange('fbVrRange', parseFloat(FbVr.toFixed(1)), 15);
        document.getElementById('fbInput').value = Fb.toFixed(2);
        syncSliderRange('fbRange', parseFloat(Fb.toFixed(2)), 15);
      } else {
        const fbRawBp6 = parseFloat(document.getElementById('fbInput').value);
        Fb = (Number.isFinite(fbRawBp6) && fbRawBp6 > 0) ? fbRawBp6 : fbOptBp6;
        syncSliderRange('fbVrRange', parseFloat(FbVr.toFixed(1)), 15);
      }
      if (isBP) syncSliderRange('vrRange', Vr, 5);
      bpEval = analyzeTransferAlignment({
        boxType, Fs, Qes, Qms, Qts, Re, Le_mH, leExp: leExpVal, Vas, Sd_m2, Pe, Vr, Vb, FbVr, Fb, QL, rho, c, hpfHz, hpfType, lpfHz, lpfType
      });
      F3 = bpEval.fL;
      FH = bpEval.fH;
      const bw = bpEval.bw;
      const ratio6 = Fb / Math.max(1.0, FbVr);
      const paDb = bpEval.paCenterDb;
      alignName = `BP6 Paralela (${FbVr.toFixed(0)}/${Fb.toFixed(0)} Hz)`;
      alignSub = `Q't=${bpEval.qtPrime.toFixed(2)} · DF=${bpEval.df.toFixed(2)} · Razão ${ratio6.toFixed(2)}×`;
      kpi2SubTxt = `BW ${bw.toFixed(0)} Hz (${bpEval.octaves.toFixed(2)} oit) · Pa ${paDb >= 0 ? '+' : ''}${paDb.toFixed(1)} dB`;
    }

    const bpTelBox = document.getElementById('bpTelemetryBox');
    if (bpTelBox && isBP && bpEval) {
      const paSign = bpEval.paCenterDb >= 0 ? '+' : '';
      const row2 = (boxType === 'bp4')
        ? `<div><b>Qtc:</b> ${bpEval.qtcR.toFixed(2)} | <b>Fc:</b> ${bpEval.fcR.toFixed(1)} Hz | <b>Fb/Fc:</b> ${bpEval.symRatio.toFixed(2)}</div>`
        : `<div><b>FbR/FbF:</b> ${FbVr.toFixed(0)}/${Fb.toFixed(0)} Hz (${bpEval.symRatio.toFixed(2)}×) | <b>VR/VF:</b> ${(Vr / Math.max(0.5, Vb)).toFixed(2)}</div>`;
      const warnLines = [];
      if (bpSynthClampNote) warnLines.push(`<div style="color:var(--warning); margin-top:2px;">${bpSynthClampNote}</div>`);
      if (boxType === 'bp4' && Math.abs(bpEval.symRatio - 1.0) > 0.08) {
        warnLines.push(`<div style="color:var(--warning);">⚠ Sintonia assimétrica (Fb/Fc=${bpEval.symRatio.toFixed(2)})</div>`);
      }
      bpTelBox.innerHTML =
        `<div><b>Q't:</b> <span style="color:var(--accent);font-weight:700;">${bpEval.qtPrime.toFixed(3)}</span> | <b>DF:</b> <span style="color:var(--success);font-weight:700;">${bpEval.df.toFixed(3)}</span> | <b>S:</b> <span style="color:var(--warning);font-weight:700;">${bpEval.sFactor.toFixed(3)}</span></div>` +
        `<div><b>Pa:</b> ${paSign}${bpEval.paCenterDb.toFixed(1)} dB | <b>Pico:</b> ${bpEval.peakDb >= 0 ? '+' : ''}${bpEval.peakDb.toFixed(1)} dB | <b>Rip:</b> ${bpEval.rippleDb.toFixed(1)} dB</div>` +
        `<div><b>F₀:</b> ${bpEval.f0.toFixed(1)} Hz | <b>BW:</b> ${bpEval.bw.toFixed(0)} Hz (${bpEval.octaves.toFixed(2)} oit)</div>` +
        row2 + warnLines.join('');
    }

    const vbBadge = document.getElementById('vbValBadge');
    if (vbBadge) vbBadge.textContent = Vb.toFixed(1) + ' L';
    const fbBadge = document.getElementById('fbValBadge');
    if (fbBadge) fbBadge.textContent = Fb.toFixed(2) + ' Hz';

    portGeom = (boxType === 'planar' && typeof computePlanarRearVentGeometry === 'function')
      ? computePlanarRearVentGeometry({
          planarTunnelGeom, A: wlAMm, B: wlBMm, t: wlTMm, nDrivers, Fb, Vb, c
        })
      : computePortGeometry({
          portType, numDucts: numD, ductDia: dDia, ductThick: dThick,
          slotW, slotH, slotWallThick,
          triCount: (boxType === 'bass-reflex' && portType === 'triangle' && nDrivers === 2) ? (triCount * 2) : triCount,
          triA, triB, Fb, Vb, c
        });
    airVelVr = 0;
    if (boxType === 'bp6') {
      vrPortType = isSlot ? portType : (portType === 'flared' ? 'flared' : 'round');
      portGeomVr = computePortGeometry({
        portType: vrPortType, numDucts: numDVr, ductDia: dDiaVr, ductThick: dThickVr,
        slotW, slotH, slotWallThick, triCount, triA, triB, Fb: FbVr, Vb: Vr, c
      });
      const kVelRef = Math.sqrt(c / (2.0 * Math.PI * rho));
      airVelVr = (bpEval && Number.isFinite(bpEval.maxUpr))
        ? (bpEval.maxUpr / Math.max(1e-6, portGeomVr.Sp))
        : (kVelRef * Math.sqrt(no_frac * Pe) / (Math.max(1e-6, portGeomVr.Sp) * Math.max(1.0, FbVr)));
    }
    DeqIn = portGeom.DeqIn;
    LvCm = portGeom.LvCm;
    fPipe1 = portGeom.fPipe1;
    velWarn = Number.isFinite(portGeom.velWarn) ? portGeom.velWarn : +(c * 0.05).toFixed(1);
    velLimit = portGeom.velLimit;
    Vtot = Vb + (isBP ? Vr : 0) + Vsub + portGeom.vDuto + (portGeomVr ? portGeomVr.vDuto : 0);

    const kVelMain = Math.sqrt(c / (2.0 * Math.PI * rho));
    airVel = (isBP && bpEval && Number.isFinite(bpEval.maxUpf))
      ? (bpEval.maxUpf / Math.max(1e-6, portGeom.Sp))
      : ((boxType === 'planar' && planarEval && Number.isFinite(planarEval.maxUp))
        ? (planarEval.maxUp / Math.max(1e-6, portGeom.Sp))
        : ((boxType === 'bass-reflex' && brEvalRef && Number.isFinite(brEvalRef.maxUp) && brEvalRef.maxUp > 0)
          ? (brEvalRef.maxUp / Math.max(1e-6, portGeom.Sp))
          : (kVelMain * Math.sqrt(no_frac * Pe) / (Math.max(1e-6, portGeom.Sp) * Math.max(1.0, Fb)))));
    machPct = (airVel / c) * 100.0;

    const ptBox = document.getElementById('portTelemetryBox');
    if (ptBox) {
      const spCm2 = portGeom.Sp * 10000.0;
      const warns = [];
      if (LvCm < 1.0) warns.push('<span style="color:var(--danger);">⚠ Lv curto/negativo (aumente área ou baixe Fb)</span>');
      if (portGeom.isSlot && portGeom.aspectRatio > 8.0) warns.push(`<span style="color:var(--warning);">⚠ Razão ${portGeom.aspectRatio.toFixed(1)}:1 (&gt;8:1 atrito alto)</span>`);
      if (fPipe1 > 0 && fPipe1 < 400) warns.push(`<span style="color:var(--warning);">⚠ Tubo órgão baixo (${fPipe1.toFixed(0)} Hz)</span>`);
      if (airVel > velLimit) warns.push(`<span style="color:var(--danger);">⚠ Sopro/Chuffing (&gt;7% Mach · ${velLimit} m/s)</span>`);
      else if (airVel > velWarn) warns.push(`<span style="color:var(--warning);">⚠ Moderado 5–7% Mach (${airVel.toFixed(1)} m/s · aceitável s/ HPF)</span>`);
      const dimExtra = portGeom.isTri
        ? ` | <b>Hip:</b> ${portGeom.hypCm.toFixed(1)}cm`
        : (portGeom.isSlot ? ` | <b>AR:</b> ${portGeom.aspectRatio.toFixed(1)}:1` : ` | <b>Deq:</b> ${DeqIn.toFixed(2)}"`);
      ptBox.innerHTML =
        `<div><b>Sp:</b> ${spCm2.toFixed(1)} cm² | <b>Lv:</b> <span style="color:var(--accent);font-weight:700;">${LvCm.toFixed(2)} cm</span> (k=${portGeom.kEnd})</div>` +
        `<div><b>Tubo Órgão f₁:</b> <span style="color:var(--accent);">${fPipe1.toFixed(0)} Hz</span>${dimExtra}</div>` +
        (warns.length ? `<div style="margin-top:2px;">${warns.join('<br>')}</div>` : `<div style="color:var(--success);">✓ Escoamento limpo (≤${velWarn} m/s · 5% Mach)</div>`);
    }

    const ptBoxVr = document.getElementById('portTelemetryBoxVr');
    if (ptBoxVr && portGeomVr) {
      const spVrCm2 = portGeomVr.Sp * 10000.0;
      const lvVrCm = portGeomVr.LvCm;
      const fPipeVr = portGeomVr.fPipe1;
      const velWarnVr = Number.isFinite(portGeomVr.velWarn) ? portGeomVr.velWarn : +(c * 0.05).toFixed(1);
      const warnsVr = [];
      if (lvVrCm < 1.0) warnsVr.push('<span style="color:var(--danger);">⚠ Lv VR curto/negativo (ajuste Ø VR ou Fb VR)</span>');
      if (fPipeVr > 0 && fPipeVr < 400) warnsVr.push(`<span style="color:var(--warning);">⚠ Tubo órgão VR baixo (${fPipeVr.toFixed(0)} Hz)</span>`);
      if (airVelVr > portGeomVr.velLimit) warnsVr.push(`<span style="color:var(--danger);">⚠ Sopro VR (&gt;7% Mach · ${airVelVr.toFixed(1)} &gt; ${portGeomVr.velLimit} m/s)</span>`);
      else if (airVelVr > velWarnVr) warnsVr.push(`<span style="color:var(--warning);">⚠ VR 5–7% Mach (${airVelVr.toFixed(1)} m/s · aceitável s/ HPF)</span>`);
      ptBoxVr.innerHTML =
        `<div><b>Sp VR:</b> ${spVrCm2.toFixed(1)} cm² | <b>Lv VR:</b> <span style="color:var(--lab);font-weight:700;">${lvVrCm.toFixed(2)} cm</span></div>` +
        `<div><b>Ar VR:</b> <span style="color:var(--accent);">${airVelVr.toFixed(1)} m/s</span> | <b>f₁:</b> ${fPipeVr.toFixed(0)} Hz</div>` +
        (warnsVr.length ? `<div style="margin-top:2px;">${warnsVr.join('<br>')}</div>` : `<div style="color:var(--success);">✓ Escoamento VR limpo (≤${velWarnVr} m/s · 5% Mach)</div>`);
    }

    document.getElementById('kpi1Label').textContent = isBP ? 'Sintonia VF (Fb)' : 'Sintonia Fb';
    document.getElementById('kpi1Val').textContent = Fb.toFixed(2) + ' Hz';
    document.getElementById('kpi1Sub').textContent = isBP ? (boxType === 'bp6' ? `VR @ ${FbVr.toFixed(1)} Hz` : `VR = ${Vr.toFixed(0)} L · Fc ${fc.toFixed(0)}Hz`) : ('h = ' + (Fb/Fs).toFixed(3) + (nDrivers > 1 ? ` · ${nDrivers}x` : ''));
    document.getElementById('kpi2Label').textContent = isBP ? 'Banda FL – FH' : 'Corte F3 (-3dB)';
    document.getElementById('kpi2Val').textContent = isBP ? `${F3.toFixed(0)}–${FH.toFixed(0)} Hz` : (F3.toFixed(2) + ' Hz');
    const kpi2SubEl = document.getElementById('kpi2Sub');
    if (kpi2SubEl) kpi2SubEl.textContent = kpi2SubTxt;

    const kpiAlign = document.getElementById('kpiAlignCard');
    if (kpiAlign) {
      kpiAlign.style.display = 'flex';
      const lblEl = document.getElementById('kpiAlignLabel');
      if (lblEl) lblEl.textContent = alignLabel;
      const valEl = document.getElementById('kpiAlignVal');
      if (valEl) { valEl.textContent = alignName; valEl.style.color = alignColor; }
      document.getElementById('kpiAlignSub').textContent = alignSub;
    }

    const portCard = document.getElementById('kpiPortCard');
    if (portCard) {
      portCard.style.display = 'flex';
      const worstVel = portGeomVr ? Math.max(airVel, airVelVr) : airVel;
      const worstVelWarn = portGeomVr ? Math.min(velWarn, portGeomVr.velWarn || velWarn) : velWarn;
      const worstVelLimit = portGeomVr ? Math.min(velLimit, portGeomVr.velLimit || velLimit) : velLimit;
      portCard.classList.remove('good', 'warn', 'danger');
      portCard.classList.add(worstVel <= worstVelWarn ? 'good' : (worstVel <= worstVelLimit ? 'warn' : 'danger'));
      if (portGeomVr) {
        document.getElementById('kpiVelVal').textContent = `VF ${airVel.toFixed(1)} · VR ${airVelVr.toFixed(1)}`;
        document.getElementById('kpiVelSub').textContent = `m/s · Lv ${LvCm.toFixed(1)}/${portGeomVr.LvCm.toFixed(1)} cm`;
      } else {
        document.getElementById('kpiVelVal').textContent = airVel.toFixed(1) + ' m/s';
        document.getElementById('kpiVelSub').textContent = `Lv ${LvCm.toFixed(1)} cm · ${machPct.toFixed(0)}%`;
      }
    }
  } else {
    // Caixa Selada, Planar Horn (câmara traseira selada) ou Baffle Infinito (Free-Air, Vb → ∞)
    const fbGroup = document.getElementById('fbControlGroup');
    if (fbGroup) fbGroup.style.display = 'none';

    if (boxType === 'free-air') {
      alpha = 0.0;
      qtc = Qts;
      fc = Fs;
    } else {
      qtc = Qts * Math.sqrt(alpha + 1.0);
      fc = Fs * Math.sqrt(alpha + 1.0);
    }
    const term1 = (1.0 / (2.0 * (qtc ** 2))) - 1.0;
    const term2 = Math.sqrt((term1 ** 2) + 1.0);
    F3 = fc * Math.sqrt(term1 + term2);

    if (qtc > 0.7071) {
      const h_max = qtc / Math.sqrt(1.0 - (1.0 / (4.0 * (qtc ** 2))));
      ripple = 20.0 * Math.log10(h_max);
      fgmax = fc / Math.sqrt(1.0 - (1.0 / (2.0 * (qtc ** 2))));
      fxmax = fc * Math.sqrt(1.0 - (1.0 / (2.0 * (qtc ** 2))));
    } else {
      ripple = 0; fgmax = null; fxmax = null;
    }

    if (boxType === 'free-air') {
      alignLabel = 'Baffle Infinito';
      alignName = 'Free-Air (Vb → ∞)';
      alignSub = `Qtc = Qts = ${qtc.toFixed(2)} · Fc = Fs = ${fc.toFixed(1)} Hz`;
      if (qtc < 0.40) alignColor = '#f59e0b';
      kpi2SubTxt = `F3/Fs = ${(F3 / Fs).toFixed(3)} · Isolamento Frente/Trás`;
    } else if (boxType === 'planar') {
      Fb = Fs;
      const plEval = analyzeTransferAlignment({
        boxType, Fs, Qes, Qms, Qts, Re, Le_mH, leExp: leExpVal, Vas, Sd_m2, Pe, Vb, alpha, Fb, QL, rho, c, hpfHz, hpfType, lpfHz, lpfType,
        planarStyle, planarRearMode: 'sealed', planarRadiation, planarTunnelMm,
        planarSt_m2: planarTunnelGeom.St_m2,
        planarRh_m: planarTunnelGeom.rh_m,
        planarAMouth_m: planarTunnelGeom.aMouth_m
      });
      planarEval = plEval;
      if (plEval.fQuarterWave > 0) fQuarterWave = plEval.fQuarterWave;
      if (plEval.fHalfWave > 0) fHalfWave = plEval.fHalfWave;
      if (plEval.f3Exact > 0) F3 = plEval.f3Exact;
      ripple = Math.max(0, plEval.peakDb);
      const styleTag = (planarStyle === 'triangle') ? 'Triângulo' : (planarStyle === 'round' ? 'Redondo' : 'Quadrada');
      alignLabel = 'Planar TMM (Selada + λ/4)';
      alignName = `Planar ${styleTag} (Selada)`;
      alignColor = '#14b8a6';
      alignSub = `Qtc=${qtc.toFixed(2)} · Pico ${fQuarterWave.toFixed(0)}Hz (λ/4 geo ${fQuarterWaveGeo.toFixed(0)}Hz · G=${planarTunnelMm}mm)`;
      kpi2SubTxt = `F3/Fs = ${(F3 / Fs).toFixed(3)} · Guia λ/4`;
    } else {
      alignLabel = 'Alinhamento 2ª Ordem';
      const vbB2Raw = (Qts < 0.7071 && Qts > 0.05) ? (Vas / (Math.pow(0.7071 / Qts, 2) - 1.0)) : null;
      const vbB2 = (vbB2Raw && Number.isFinite(vbB2Raw) && vbB2Raw <= Vas * 10) ? vbB2Raw : null;
      const b2Hint = (vbB2 && Math.abs(qtc - 0.7071) > 0.06) ? ` · B2=${vbB2.toFixed(0)}L` : '';
      if (qtc < 0.55) {
        alignName = 'Super-Amortecida';
        alignSub = `Qtc=${qtc.toFixed(2)} · Transiente Máx.${b2Hint}`;
      } else if (qtc <= 0.63) {
        alignName = 'Bessel (Fase Plana)';
        alignSub = `Qtc=${qtc.toFixed(2)} (alvo 0.577)${b2Hint}`;
      } else if (qtc <= 0.78) {
        alignName = 'Butterworth B2 (Plana)';
        alignSub = `Qtc=${qtc.toFixed(2)} · 0 dB Ripple`;
      } else if (qtc <= 0.95) {
        alignName = 'Chebyshev Compacta';
        alignSub = `Ripple +${ripple.toFixed(2)}dB @ ${fgmax ? fgmax.toFixed(0) : fc.toFixed(0)}Hz${b2Hint}`;
      } else {
        alignName = 'Chebyshev Pico Alto';
        alignSub = `Pico +${ripple.toFixed(1)}dB @ ${fgmax ? fgmax.toFixed(0) : fc.toFixed(0)}Hz`;
        alignColor = '#f59e0b';
      }
      kpi2SubTxt = `F3/Fs = ${(F3 / Fs).toFixed(3)}` + (ripple > 0.15 ? ` · +${ripple.toFixed(1)}dB` : ' · Plana');
    }

    const kpiAlign = document.getElementById('kpiAlignCard');
    if (kpiAlign) {
      kpiAlign.style.display = 'flex';
      const lblEl = document.getElementById('kpiAlignLabel');
      if (lblEl) lblEl.textContent = alignLabel;
      const valEl = document.getElementById('kpiAlignVal');
      if (valEl) { valEl.textContent = alignName; valEl.style.color = alignColor; }
      document.getElementById('kpiAlignSub').textContent = alignSub;
    }

    Vtot = (boxType === 'free-air') ? 0.0 : (Vb + Vsub);

    document.getElementById('kpi1Label').textContent = boxType === 'free-air' ? 'Free-Air Qts' : 'Fator Q (Qtc)';
    document.getElementById('kpi1Val').textContent = qtc.toFixed(3);
    document.getElementById('kpi1Sub').textContent = 'Fc ' + fc.toFixed(1) + ' Hz' + (nDrivers > 1 ? ` · ${nDrivers}x` : '');
    document.getElementById('kpi2Label').textContent = 'Corte F3 (-3dB)';
    document.getElementById('kpi2Val').textContent = F3.toFixed(2) + ' Hz';
    const kpi2SubEl = document.getElementById('kpi2Sub');
    if (kpi2SubEl) kpi2SubEl.textContent = kpi2SubTxt;
    document.getElementById('kpiPortCard').style.display = 'none';
  }

  document.getElementById('kpiAlfaVal').textContent = alpha.toFixed(2);
  document.getElementById('kpiAlfaSub').textContent = boxType === 'free-air'
    ? 'Vb → ∞'
    : ('Vb ' + Vb.toFixed(1) + ' L' + (nDrivers > 1 ? ` (${(Vb/nDrivers).toFixed(1)}/un)` : ''));
  document.getElementById('kpiVtotVal').textContent = Vtot.toFixed(2) + ' L';
  const kpiVtotSubEl = document.getElementById('kpiVtotSub');
  if (kpiVtotSubEl) {
    kpiVtotSubEl.textContent = boxType === 'free-air'
      ? 'Baffle Infinito'
      : ((boxType === 'sealed' || (boxType === 'planar' && planarRearMode === 'sealed')) ? 'Vb + Vsub' : 'Vb+Vsub+Vduto');
  }
  updateEnvKpiCard({ F100, c, cabinM, tempC });

  // Síntese dos 13+ Gráficos (suporta Selada, Dutada, BP4, BP6, Planar TMM e Free-Air)
  const zNomMeta = Math.max(0.5, parseFloat(document.getElementById('tsZnom')?.value) || 4.0);
  const slotARMeta = (portGeom && portGeom.isSlot && Number.isFinite(portGeom.aspectRatio)) ? portGeom.aspectRatio : 0;
  // BR-CRIT-03: raio individual de cada boca (a_each = dEndM/2) para Strouhal multi-duto
  const portRadiusM = (portGeom && portGeom.dEndM > 0) ? (portGeom.dEndM * 0.5) : ((portGeom && portGeom.Sp > 0) ? Math.sqrt(portGeom.Sp / Math.PI) : 0);
  const portRadiusVrM = (portGeomVr && portGeomVr.dEndM > 0) ? (portGeomVr.dEndM * 0.5) : ((portGeomVr && portGeomVr.Sp > 0) ? Math.sqrt(portGeomVr.Sp / Math.PI) : 0);

  const applyAmpLimits = !!document.getElementById('simApplyAmpLimits')?.checked;
  const spkLenOpt = Math.max(0.1, parseFloat(document.getElementById('elSpkLen')?.value) || 3.0);
  const spkGaugeOpt = Math.max(0.5, parseFloat(document.getElementById('elSpkGauge')?.value) || 4.0);
  const ampRgOhm = applyAmpLimits ? (0.04 + (0.017241 * 2.0 * spkLenOpt) / spkGaugeOpt) : 0.0;
  const rawAmpPowerW = applyAmpLimits ? Math.max(1.0, parseFloat(document.getElementById('elAmpPower')?.value) || Pe) : Pe;
  const ampDerate70 = !!(applyAmpLimits && document.getElementById('elDerate70')?.checked);
  const ampPowerW = rawAmpPowerW * (ampDerate70 ? 0.70 : 1.0);
  const elNSpkAmp = Math.max(1, parseInt(document.getElementById('elNumSpk')?.value) || nDrivers || 1);
  const elCoilsAmp = parseInt(document.getElementById('elCoils')?.value) === 2 ? 2 : 1;
  const elZCoilAmp = Math.max(0.25, parseFloat(document.getElementById('elZCoil')?.value) || zNomMeta);
  const elCoilModeAmp = document.getElementById('elCoilMode')?.value || 'parallel';
  const elSpkModeElAmp = document.getElementById('elSpkMode');
  const elSpkModeAmp = (elNSpkAmp > 1 && elSpkModeElAmp) ? elSpkModeElAmp.value : 'parallel';
  const zPerSpkAmp = (elCoilsAmp === 1) ? elZCoilAmp : (elCoilModeAmp === 'series' ? elZCoilAmp * 2.0 : elZCoilAmp / 2.0);
  const rePerSpkAmp = (elCoilsAmp === 1) ? Re : (elCoilModeAmp === 'series' ? Re * 2.0 : Re / 2.0);
  let ampZTotal = zPerSpkAmp / elNSpkAmp;
  let ampReTotal = rePerSpkAmp / elNSpkAmp;
  if (elSpkModeAmp === 'series') {
    ampZTotal = zPerSpkAmp * elNSpkAmp;
    ampReTotal = rePerSpkAmp * elNSpkAmp;
  } else if (elSpkModeAmp === 'series-parallel' && elNSpkAmp >= 4) {
    let bS = 0, bP = 0, bD = Infinity;
    for (let s = 2; s * s <= elNSpkAmp; s++) {
      if (elNSpkAmp % s === 0) {
        const q = elNSpkAmp / s;
        if (Math.abs(q - s) < bD) { bD = Math.abs(q - s); bS = q; bP = s; }
      }
    }
    if (bS >= 2 && bP >= 2) {
      ampZTotal = zPerSpkAmp * (bS / bP);
      ampReTotal = rePerSpkAmp * (bS / bP);
    }
  }
  const ampZScale = applyAmpLimits ? (ampReTotal / Math.max(0.1, Re)) : 1.0;

  const usePathDelay = !!document.getElementById('simUsePathDelay')?.checked;
  let pathDelayM = 0.0;
  let pathDelayVrM = 0.0;
  if (usePathDelay) {
    const bpHoles = (typeof lastBuildPack !== 'undefined' && lastBuildPack?.validation && Array.isArray(lastBuildPack.validation.holes))
      ? lastBuildPack.validation.holes
      : [];
    const hDrv = bpHoles.find(h => h.kind === 'driver');
    const hPorts = bpHoles.filter(h => h.kind === 'port');
    if (hDrv && hPorts[0]) {
      pathDelayM = Math.hypot((hPorts[0].xExt || 0) - (hDrv.xExt || 0), (hPorts[0].yExt || 0) - (hDrv.yExt || 0)) / 1000.0;
    } else {
      pathDelayM = Math.max(0.15, diaNom * 0.0254);
    }
    if (hPorts.length >= 2) {
      pathDelayVrM = Math.hypot((hPorts[1].xExt || 0) - (hPorts[0].xExt || 0), (hPorts[1].yExt || 0) - (hPorts[0].yExt || 0)) / 1000.0;
    } else {
      pathDelayVrM = 0.35;
    }
  }

  const ltEnabledNow = (boxType === 'sealed') && (typeof isLtEnabled !== 'undefined' ? !!isLtEnabled : false);
  const ltFpVal = Math.max(10.0, Math.min(200.0, parseFloat(document.getElementById('ltFp')?.value) || 28.0));
  const ltQpVal = Math.max(0.30, Math.min(2.00, parseFloat(document.getElementById('ltQp')?.value) || 0.707));
  const ltTelBox = document.getElementById('ltTelemetryBox');
  if (ltTelBox) {
    if (boxType === 'sealed') {
      const ltCirc = computeLinkwitzTransformCircuit(fc, qtc, ltFpVal, ltQpVal);
      const gainSign = ltCirc.dcGainDb >= 0 ? '+' : '';
      ltTelBox.innerHTML =
        `<div><b>f₀/Q₀:</b> ${fc.toFixed(1)}Hz/${qtc.toFixed(2)} ➔ <b>fp/Qp:</b> ${ltFpVal.toFixed(1)}Hz/${ltQpVal.toFixed(2)} (${gainSign}${ltCirc.dcGainDb.toFixed(1)} dB DC)</div>` +
        `<div><b>Biquad 48kHz:</b> b=[${ltCirc.b0.toFixed(5)}, ${ltCirc.b1.toFixed(5)}, ${ltCirc.b2.toFixed(5)}] | a=[1, ${ltCirc.a1.toFixed(5)}, ${ltCirc.a2.toFixed(5)}]</div>`;
    } else {
      ltTelBox.textContent = '';
    }
  }

  const extRgProf = (typeof importedRoomGainProfile !== 'undefined' && Array.isArray(importedRoomGainProfile) && importedRoomGainProfile.length >= 2)
    ? importedRoomGainProfile
    : null;

  const applyZobelNow = !!document.getElementById('simApplyZobel')?.checked;
  const zobRow = document.getElementById('zobelSimRow');
  if (zobRow) zobRow.style.display = applyZobelNow ? 'flex' : 'none';
  const rawZobR = parseFloat(document.getElementById('simZobelR')?.value);
  const rawZobC = parseFloat(document.getElementById('simZobelC')?.value);
  const zobR = (Number.isFinite(rawZobR) && rawZobR > 0) ? rawZobR : (1.25 * Re);
  const zobCUf = (Number.isFinite(rawZobC) && rawZobC > 0) ? rawZobC : (((Le_mH / 1000.0) / Math.max(1e-6, zobR * zobR)) * 1e6);
  const zobHint = document.getElementById('zobelSimHint');
  if (zobHint) {
    zobHint.textContent = applyZobelNow ? `Ativa: Rz = ${zobR.toFixed(2)} Ω | Cz = ${zobCUf.toFixed(1)} µF` : '';
  }

  generateSimulationData({
    boxType, Fs, Qes, Qms, Re, Le_mH, leExp: leExpVal, Sd_m2, Vas, Xmax_mm, Pe, Qts, zNom: zNomMeta, slotAR: slotARMeta,
    Vb, Vr, FbVr, QL, tempC, cabinM, hpfHz, hpfType, lpfHz, lpfType, dspIssues, c, rho, F100, spl_rated, alpha, Fb, F3, FH, qtc, fc, airVel,
    fPipe1, velWarn, velLimit, nDrivers, deltaT, powerCompDb, fQuarterWave, fQuarterWaveGeo, fHalfWave, planarTunnelMm, planarStyle, planarRearMode, planarRadiation,
    planarSt_m2: planarTunnelGeom.St_m2,
    planarRh_m: planarTunnelGeom.rh_m,
    planarAMouth_m: planarTunnelGeom.aMouth_m,
    SpFront: portGeom ? portGeom.Sp : 0.01,
    SpRear: portGeomVr ? portGeomVr.Sp : 0.01,
    portRadiusM,
    portRadiusVrM,
    portType,
    portTypeVr: vrPortType,
    applyAmpLimits,
    ampRgOhm,
    ampPowerW,
    ampZTotal,
    ampZScale,
    applyZobel: applyZobelNow,
    zobelR: zobR,
    zobelCUf: zobCUf,
    usePathDelay,
    pathDelayM,
    pathDelayVrM,
    ltEnabled: ltEnabledNow,
    ltFp: ltFpVal,
    ltQp: ltQpVal,
    importedRoomGainProfile: extRgProf,
    bpMetrics: bpEval,
    planarMetrics: planarEval
  });

  if (currentCurves?.meta?.hasDspFilter && Number.isFinite(currentCurves.meta.F3_sys) && Math.abs(currentCurves.meta.F3_sys - currentCurves.meta.F3) >= 0.5) {
    const kpi2SubEl = document.getElementById('kpi2Sub');
    if (kpi2SubEl) {
      kpi2SubEl.textContent = `F3 sist. ${currentCurves.meta.F3_sys.toFixed(1)} Hz · ` + (kpi2SubEl.textContent || '');
    }
  }

  if (isVented && currentCurves?.meta) {
    const ptBoxSt = document.getElementById('portTelemetryBox');
    if (ptBoxSt && Number.isFinite(currentCurves.meta.minStrouhal) && currentCurves.meta.minStrouhal < 1e6) {
      const stVal = currentCurves.meta.minStrouhal;
      const stFreq = currentCurves.meta.minStrouhalFreq || Fb;
      const stCol = stVal < 1.5 ? 'var(--warning)' : 'var(--success)';
      const stNote = stVal < 1.0 ? ' (indicador heurístico — avaliar)' : '';
      ptBoxSt.innerHTML = (ptBoxSt.innerHTML || '') + `<div style="margin-top:2px;"><b>Strouhal mín.:</b> <span style="color:${stCol};font-weight:700;">St = ${stVal.toFixed(2)}</span> @ ${stFreq.toFixed(0)} Hz${stNote}</div>`;
    }
    const ptBoxVrSt = document.getElementById('portTelemetryBoxVr');
    if (ptBoxVrSt && boxType === 'bp6' && Number.isFinite(currentCurves.meta.minStrouhalVr) && currentCurves.meta.minStrouhalVr < 1e6) {
      const stVr = currentCurves.meta.minStrouhalVr;
      const stVrF = currentCurves.meta.minStrouhalVrFreq || FbVr;
      const stVrCol = stVr < 1.5 ? 'var(--warning)' : 'var(--success)';
      ptBoxVrSt.innerHTML = (ptBoxVrSt.innerHTML || '') + `<div style="margin-top:2px;"><b>Strouhal VR:</b> <span style="color:${stVrCol};font-weight:700;">St = ${stVr.toFixed(2)}</span> @ ${stVrF.toFixed(0)} Hz</div>`;
    }
  }

  drawAllCharts();
  renderExpanded();
  updateWoodlock();
  if (usePathDelay && !opts._skipPathDelaySync && typeof lastBuildPack !== 'undefined' && lastBuildPack?.validation && Array.isArray(lastBuildPack.validation.holes)) {
    const bpHolesAfter = lastBuildPack.validation.holes;
    const hDrvA = bpHolesAfter.find(h => h.kind === 'driver');
    const hPortsA = bpHolesAfter.filter(h => h.kind === 'port');
    const newDelayM = (hDrvA && hPortsA[0])
      ? Math.hypot((hPortsA[0].xExt || 0) - (hDrvA.xExt || 0), (hPortsA[0].yExt || 0) - (hDrvA.yExt || 0)) / 1000.0
      : Math.max(0.15, diaNom * 0.0254);
    const newDelayVrM = (hPortsA.length >= 2)
      ? Math.hypot((hPortsA[1].xExt || 0) - (hPortsA[0].xExt || 0), (hPortsA[1].yExt || 0) - (hPortsA[0].yExt || 0)) / 1000.0
      : 0.35;
    if (Math.abs(newDelayM - pathDelayM) > 0.005 || Math.abs(newDelayVrM - pathDelayVrM) > 0.005) {
      recalculate({ ...opts, _skipPathDelaySync: true });
      return;
    }
  }
  updateElectrical();
  if (typeof markProjectStageFresh === 'function') {
    markProjectStageFresh('simRef');
    markProjectStageFresh('alignment');
    markProjectStageFresh('limits');
    markProjectStageFresh('protection');
    markProjectStageFresh('env');
    markProjectStageFresh('electrical');
  }
  updateSimAdvancedTelemetry({ Fs, Qes: Qes_nom, Qms, Qts: (Qms * Qes_nom) / (Qms + Qes_nom), Vas: Vas_single, Re: Re_nom, Pe: Pe_single, Sd_m2: Sd_single_m2, Xmax_mm, c, rho, spl_1w, spl_rated, Vd, EBP: Fs / Qes_nom, no_frac });
  updateDesktopStatusBar({ boxType, nDrivers, Vb, Vr, Fb, FbVr, fc, F3, FH, LvCm, LvVrCm: portGeomVr ? portGeomVr.LvCm : 0, airVel, airVelVr: portGeomVr ? airVelVr : 0, fPipe1, fQuarterWave, fHalfWave, planarTunnelMm, planarStyle, deltaT, powerCompDb, EBP, alpha, Vtot, Qts, Xmax_mm, Pe });
  syncKpiAndInsightTooltips();
}

function updateEnvKpiCard(metaOverride) {
  const lblEl = document.getElementById('kpiEnvLabel');
  const valEl = document.getElementById('kpiF100Val');
  const subEl = document.getElementById('kpiEnvSub');
  if (!valEl) return;
  const env = (typeof getAnalysisEnv === 'function') ? getAnalysisEnv() : 'automotive';
  const m = metaOverride || (typeof currentCurves !== 'undefined' && currentCurves && currentCurves.meta) || {};
  const atmo = getProjectAtmosphere();
  const tempC = Number.isFinite(m.tempC) ? m.tempC : atmo.tempC;
  const cSound = Number.isFinite(m.c) ? m.c : atmo.c;
  if (env === 'architectural') {
    const rL = Math.max(1.0, parseFloat(document.getElementById('roomLen')?.value) || 5.0);
    const rW = Math.max(1.0, parseFloat(document.getElementById('roomWid')?.value) || 4.0);
    const rH = Math.max(1.0, parseFloat(document.getElementById('roomHgt')?.value) || 2.7);
    const rt60 = Math.max(0.1, parseFloat(document.getElementById('roomRt60')?.value) || 0.45);
    const fRoom1 = cSound / (2.0 * rL);
    if (lblEl) lblEl.textContent = 'Modo Sala (f₁)';
    valEl.textContent = fRoom1.toFixed(1) + ' Hz';
    if (subEl) subEl.textContent = `${rL.toFixed(1)}×${rW.toFixed(1)}×${rH.toFixed(1)} m`;
  } else {
    const cabinM = Number.isFinite(m.cabinM) ? m.cabinM : Math.max(0.5, parseFloat(document.getElementById('cabinLen')?.value) || 3.4);
    const f100 = Number.isFinite(m.F100) ? m.F100 : (cSound / cabinM);
    if (lblEl) lblEl.textContent = 'Cabine (F100)';
    valEl.textContent = f100.toFixed(2) + ' Hz';
    if (subEl) subEl.textContent = `L ${cabinM.toFixed(1)} m @ ${tempC}°C (heurístico)`;
  }
}

function syncKpiAndInsightTooltips() {
  const ids = ['kpi1Val', 'kpi1Sub', 'kpi2Val', 'kpi2Sub', 'kpiAlignVal', 'kpiAlignSub', 'kpiVelVal', 'kpiVelSub', 'kpiAlfaVal', 'kpiAlfaSub', 'kpiVtotVal', 'kpiVtotSub', 'kpiF100Val', 'kpiEnvSub', 'kpiEpdrVal', 'kpiEpdrSub', 'driverInsightsBar'];
  for (const id of ids) {
    const el = document.getElementById(id);
    if (el && el.textContent) el.title = el.textContent.trim();
  }
}

function generateSimulationData(p) {
  const freqs = [];
  const logMin = Math.log10(5);
  const logMax = Math.log10(20000);
  const N = 900;
  for(let i=0; i<N; i++) {
    freqs.push(Math.pow(10, logMin + (i/(N-1))*(logMax-logMin)));
  }

  const G1 = [], G2 = [], G2_front = [], G2_rear = [], G3 = [], G4 = [], G4_raw = [], G5 = [], G6 = [];
  const G3_re = [], G3_im = [], G3_imAbs = [], G3_phaseDeg = [];
  const G7 = [], G8 = [], G9 = [], G9_front = [], G9_rear = [], G10 = [];
  const G11 = [], G11_phaseDeg = [], G11_re = [], G11_im = [], G11_imAbs = [], G11_noZobel = [];
  const G12 = [], G13 = [];
  const phaseRadRaw = [];

  const leExpVal = Number.isFinite(Number(p.leExp)) ? Math.max(0.40, Math.min(1.0, Number(p.leExp))) : 1.0;
  const applyZobelFlag = !!p.applyZobel;
  const zobRVal = applyZobelFlag ? (Number(p.zobelR) || (1.25 * (p.Re || 4.0))) : 0;
  const zobCUfVal = applyZobelFlag ? (Number(p.zobelCUf) || ((((p.Le_mH || 0) / 1000.0) / Math.max(1e-6, zobRVal * zobRVal)) * 1e6)) : 0;

  const extRgProfile = (Array.isArray(p.importedRoomGainProfile) && p.importedRoomGainProfile.length >= 2)
    ? p.importedRoomGainProfile
    : ((typeof importedRoomGainProfile !== 'undefined' && Array.isArray(importedRoomGainProfile) && importedRoomGainProfile.length >= 2) ? importedRoomGainProfile : null);
  const evalExtRoomGain = f => {
    if (typeof interpolateRoomGainDb === 'function') return interpolateRoomGainDb(extRgProfile, f);
    if (!extRgProfile || !extRgProfile.length) return 0;
    if (f <= extRgProfile[0].freq) return extRgProfile[0].db;
    const last = extRgProfile[extRgProfile.length - 1];
    if (f >= last.freq) return last.db;
    const lf = Math.log10(f);
    for (let k = 1; k < extRgProfile.length; k++) {
      if (f <= extRgProfile[k].freq) {
        const l0 = Math.log10(Math.max(1e-6, extRgProfile[k - 1].freq));
        const l1 = Math.log10(Math.max(1e-6, extRgProfile[k].freq));
        const t = (l1 > l0) ? ((lf - l0) / (l1 - l0)) : 0;
        return extRgProfile[k - 1].db + t * (extRgProfile[k].db - extRgProfile[k - 1].db);
      }
    }
    return last.db;
  };
  const applyAmpLimits = !!p.applyAmpLimits;
  const ampRgOhm = applyAmpLimits ? Math.max(0, Number(p.ampRgOhm) || 0) : 0;
  const ampZScale = (applyAmpLimits && Number.isFinite(p.ampZScale) && p.ampZScale > 0) ? p.ampZScale : 1.0;
  const evalCableTransfer = (zRe, zIm) => {
    if (!(ampRgOhm > 0)) return { mag: 1.0, db: 0.0, phaseRad: 0.0 };
    const zReS = zRe * ampZScale;
    const zImS = zIm * ampZScale;
    const dRe = zReS + ampRgOhm;
    const dIm = zImS;
    const d2 = Math.max(1e-18, dRe * dRe + dIm * dIm);
    const hRe = (zReS * dRe + zImS * dIm) / d2;
    const hIm = (zImS * dRe - zReS * dIm) / d2;
    const mag = Math.max(1e-9, Math.hypot(hRe, hIm));
    return { mag, db: 20.0 * Math.log10(mag), phaseRad: Math.atan2(hIm, hRe) };
  };
  const usePathDelay = !!p.usePathDelay;
  const pathDelayM = usePathDelay ? Math.max(0, Number(p.pathDelayM) || 0) : 0;
  const pathDelayVrM = usePathDelay ? Math.max(0, Number(p.pathDelayVrM) || 0) : 0;
  const ltActive = (p.boxType === 'sealed') && !!p.ltEnabled && Number.isFinite(p.ltFp) && p.ltFp > 0 && Number.isFinite(p.ltQp) && p.ltQp > 0;
  const portRadM = Math.max(0, Number(p.portRadiusM) || (p.SpFront > 0 ? Math.sqrt(p.SpFront / Math.PI) : 0));
  const portRadVrM = Math.max(0, Number(p.portRadiusVrM) || (p.SpRear > 0 ? Math.sqrt(p.SpRear / Math.PI) : 0));
  const portTypeF = p.portType || 'round';
  const portTypeVrF = p.portTypeVr || 'round';
  const rCurvM = portEndCurvatureRadius(portTypeF, portRadM);
  const rCurvVrM = portEndCurvatureRadius(portTypeVrF, portRadVrM);
  let minStrouhal = Infinity;
  let minStrouhalFreq = p.Fb || 40.0;
  let minStrouhalVr = Infinity;
  let minStrouhalVrFreq = p.FbVr || 40.0;

  const Fs_s = Math.max(1e-3, p.Fs || 0);
  const Fb_s = Math.max(1e-3, p.Fb || 0);
  const fc_s = Math.max(1e-3, p.fc || Fs_s);
  const Qts_s = Math.max(1e-3, p.Qts || 0.4);
  const Qms_s = Math.max(1e-3, p.Qms || 5.0);
  const Qes_s = Math.max(1e-3, p.Qes || 0.45);
  const QL_s = Math.max(0.1, p.QL || 7.0);
  const alpha_s = Math.max(0, p.alpha || 0);
  const hpfOn = Number.isFinite(p.hpfHz) && p.hpfHz > 0;
  const hpfType = p.hpfType || 'LR24';
  const lpfOn = Number.isFinite(p.lpfHz) && p.lpfHz > 0;
  const lpfType = p.lpfType || 'LR24';
  const wrapPi = rad => {
    let r = ((rad + Math.PI) % (2.0 * Math.PI) + 2.0 * Math.PI) % (2.0 * Math.PI) - Math.PI;
    return r;
  };

  const isBrLike = (p.boxType === 'bass-reflex');
  const h = (isBrLike ? Math.max(1e-6, Fb_s / Fs_s) : 1.0);
  const sh = Math.sqrt(h);
  const w0 = 2.0 * Math.PI * Math.sqrt(Fs_s * (isBrLike ? Fb_s : fc_s));

  // Coeficientes exatos do polinômio de 4ª ordem (Small 1973 Eq. 19)
  const a1 = (sh / Qts_s) + (1.0 / (sh * QL_s));
  const a2 = ((1.0 + alpha_s + (h * h)) / h) + (1.0 / (Qts_s * QL_s));
  const a3 = (1.0 / (sh * Qts_s)) + (sh / QL_s);

  // Coeficientes com QL real configurado para excursão do cone #8 (Small 1973 Eq. 24)
  const qb_disp = QL_s;
  const a1_disp = a1;
  const a2_disp = a2;
  const a3_disp = a3;

  // Coeficientes mecânicos puros (Qms) para impedância acoplada #11 (Small 1973 Eq. 11)
  const a1_m = (sh / Qms_s) + (1.0 / (sh * QL_s));
  const a2_m = ((1.0 + alpha_s + (h * h)) / h) + (1.0 / (Qms_s * QL_s));
  const a3_m = (1.0 / (sh * Qms_s)) + (sh / QL_s);

  // Parâmetros mecânicos e acústicos analíticos para G11, EPDR e G8
  const rho_val = (Number.isFinite(Number(p.rho)) && Number(p.rho) > 0) ? Number(p.rho) : airDensity(Number.isFinite(Number(p.tempC)) ? Number(p.tempC) : 20.0);
  const c_val = p.c || speedOfSound(20);
  const Cms = (p.Vas / 1000.0) / (rho_val * Math.pow(c_val, 2) * Math.pow(p.Sd_m2, 2));
  const ws = 2.0 * Math.PI * Fs_s;
  const Mms = 1.0 / (Math.pow(ws, 2) * Cms);
  const Bl = Math.sqrt((ws * Mms * p.Re) / Qes_s);

  // Deslocamento de pico de referência em malha aberta na potência Pe (Small 1972 Eq. 27: X_dc,pk = sqrt(2*Pe*Cms/(ws*Qes)))
  const x_ref_peak_mm = Math.sqrt((2.0 * p.Pe * Cms) / (ws * Qes_s)) * 1000.0;
  const x_ref_box_mm = x_ref_peak_mm / (1.0 + alpha_s);

  // Normalizador da função de transferência de velocidade |sn / D(sn)| (sem HPF, para que HPF atenue G9)
  let max_hv = 1e-9;
  if (isBrLike) {
    freqs.forEach(f => {
      const rw = (2.0 * Math.PI * f) / w0;
      const d_re = Math.pow(rw, 4) - a2*Math.pow(rw, 2) + 1.0;
      const d_im = -a3*Math.pow(rw, 3) + a1*rw;
      const d_mag = Math.sqrt(d_re*d_re + d_im*d_im);
      const hv_val = rw / d_mag;
      if (hv_val > max_hv) max_hv = hv_val;
    });
  }

  // EPDR exato segundo AES (Eric Benjamin, JAES 1994 / Keith Howard 2007)
  const computeEpdrAes = (zMag, phaseRad) => {
    if (!Number.isFinite(zMag) || zMag <= 0) return NaN;
    const phi = Number.isFinite(phaseRad) ? phaseRad : 0;
    const absPhi = Math.min(Math.PI / 2 - 1e-4, Math.abs(phi));
    const den = (1.0 - Math.sin((5.0 * Math.PI) / 6.0 + (2.0 * absPhi) / 3.0)) * Math.sin((5.0 * Math.PI) / 6.0 - absPhi / 3.0);
    const epdr = (den > 1e-9) ? (0.25 * zMag) / den : zMag;
    return Math.min(zMag, Math.max(0, epdr));
  };

  // Modelo físico acoplado Band-Pass (pré-computado uma vez por varredura)
  const bpModel = (p.boxType === 'bp4' || p.boxType === 'bp6')
    ? buildBandPassAcousticModel(p)
    : null;

  // Modelo físico TMM / ABCD 1D acoplado Planar Horn / Euclides
  const planarModel = (p.boxType === 'planar')
    ? buildPlanarAcousticModel(p)
    : null;
  const fQW = (p.fQuarterWave && p.fQuarterWave > 0) ? p.fQuarterWave : (planarModel ? planarModel.fQuarterWave : 0);
  const fHW = (p.fHalfWave && p.fHalfWave > 0) ? p.fHalfWave : (planarModel ? planarModel.fHalfWave : 0);

  let minEpdrVal = 1e9;
  let minEpdrFreq = 40.0;
  let minEpdrZMag = 0.0;
  let minEpdrPhaseDeg = 0.0;

  let minZRawRe = Infinity;
  const recordBoxImpedance = (zRawRe, zRawIm, f) => {
    const zRawMag = Math.hypot(zRawRe, zRawIm);
    if (Number.isFinite(zRawRe)) {
      if (zRawRe < minZRawRe) minZRawRe = zRawRe;
    } else {
      minZRawRe = NaN;
    }
    G11_noZobel.push(zRawMag);
    const zTot = applyZobelFlag ? applyZobelParallel(zRawRe, zRawIm, f, zobRVal, zobCUfVal) : { re: zRawRe, im: zRawIm };
    const zBoxVal = Math.hypot(zTot.re, zTot.im);
    const thetaZ = Math.atan2(zTot.im, zTot.re);
    const phaseDeg = thetaZ * 180.0 / Math.PI;
    G11.push(zBoxVal);
    G11_phaseDeg.push(phaseDeg);
    G11_re.push(zTot.re);
    G11_im.push(zTot.im);
    G11_imAbs.push(Math.abs(zTot.im));
    const epdr_f = computeEpdrAes(zBoxVal, thetaZ);
    if (epdr_f < minEpdrVal) {
      minEpdrVal = epdr_f;
      minEpdrFreq = f;
      minEpdrZMag = zBoxVal;
      minEpdrPhaseDeg = phaseDeg;
    }
    return zTot;
  };

  freqs.forEach(f => {
    const w = 2.0 * Math.PI * f;
    // Filtros ativos HPF + LPF no domínio complexo H(jw) = H_HPF(jw) * H_LPF(jw) (magnitude, fase e group delay reais)
    const hpfC = hpfOn ? evalFilterComplex(f, p.hpfHz, 'hpf', hpfType) : { mag: 1.0, db: 0.0, phaseRad: 0.0 };
    const lpfC = lpfOn ? evalFilterComplex(f, p.lpfHz, 'lpf', lpfType) : { mag: 1.0, db: 0.0, phaseRad: 0.0 };
    const hpf_lin = hpfC.mag * lpfC.mag;
    const hpf_db = hpfC.db + lpfC.db;
    const flt_phi = hpfC.phaseRad + lpfC.phaseRad;

    // Ganho de cabine heurístico T_cabin(f) (shelf +12 dB/oitava abaixo de F100) ou perfil medido importado
    const t_cabin_db = extRgProfile
      ? evalExtRoomGain(f)
      : ((f > 0.0) ? 20.0 * Math.log10(1.0 + (Math.SQRT2 - 1.0) * Math.pow(p.F100 / f, 2)) : 0.0);

    // Free Air Impedance #3 (Small 1972 RLC motional impedance + semi-indutância Leach Z_L(jw)^n)
    const zLe = evalVoiceCoilInductanceZ(f, p.Le_mH, leExpVal);
    const rel_fs = f / Fs_s;
    const inv_qes_eff = (1.0 / Qts_s) - (1.0 / Qms_s);
    const d_free_re = 1.0 - Math.pow(rel_fs, 2);
    const d_free_im = rel_fs / Qms_s;
    const d_free_mag2 = d_free_re*d_free_re + d_free_im*d_free_im;
    const z_free_re = p.Re * (1.0 + inv_qes_eff * (rel_fs * d_free_im) / d_free_mag2) + zLe.re;
    const z_free_im = p.Re * (inv_qes_eff * (rel_fs * d_free_re) / d_free_mag2) + zLe.im;
    G3.push(Math.hypot(z_free_re, z_free_im));
    G3_re.push(z_free_re);
    G3_im.push(z_free_im);
    G3_imAbs.push(Math.abs(z_free_im));
    G3_phaseDeg.push(Math.atan2(z_free_im, z_free_re) * 180.0 / Math.PI);

    if (isBrLike) {
      const rel_w = w / w0;
      const rw2 = rel_w * rel_w;
      const rw4 = rw2 * rw2;
      const den_re = rw4 - a2 * rw2 + 1.0;
      const den_im = -a3 * rw2 * rel_w + a1 * rel_w;
      const den_mag2 = den_re * den_re + den_im * den_im;

      // G11: In Box Impedance #11 (Ohms) — Small (1973) Eq. 11 + Z_Le(jw) [+ Zobel]
      const dm_re = rw4 - a2_m * rw2 + 1.0;
      const dm_im = -a3_m * rw2 * rel_w + a1_m * rel_w;
      const dm_mag2 = dm_re * dm_re + dm_im * dm_im;
      const z_in_re = p.Re * ((den_re * dm_re + den_im * dm_im) / dm_mag2) + zLe.re;
      const z_in_im = p.Re * ((den_im * dm_re - den_re * dm_im) / dm_mag2) + zLe.im;
      const zTotBr = recordBoxImpedance(z_in_re, z_in_im, f);

      const cblC = evalCableTransfer(zTotBr.re, zTotBr.im);
      const tot_lin = hpf_lin * cblC.mag;
      const tot_db = hpf_db + cblC.db;
      const tot_phi = flt_phi + cblC.phaseRad;

      // G4: Normalized Amplitude Response (Small 1973 Eq. 19 + filtros + atraso acústico opcional cone<->duto)
      let g_mag_db;
      let rawSumPhi;
      if (pathDelayM > 0) {
        const delta = (w * pathDelayM) / c_val;
        const nSumRe = (rw4 - h * rw2) + (h * rw2) * Math.cos(delta);
        const nSumIm = -(sh / QL_s) * rw2 * rel_w - (h * rw2) * Math.sin(delta);
        const hRe = (nSumRe * den_re + nSumIm * den_im) / den_mag2;
        const hIm = (nSumIm * den_re - nSumRe * den_im) / den_mag2;
        g_mag_db = 10.0 * Math.log10(Math.max(1e-12, hRe * hRe + hIm * hIm)) + tot_db;
        rawSumPhi = Math.atan2(hIm, hRe);
      } else {
        const n0Im = -(sh / QL_s) * rw2 * rel_w;
        const hRe = (rw4 * den_re + n0Im * den_im) / den_mag2;
        const hIm = (n0Im * den_re - rw4 * den_im) / den_mag2;
        g_mag_db = 10.0 * Math.log10(Math.max(1e-12, hRe * hRe + hIm * hIm)) + tot_db;
        rawSumPhi = Math.atan2(hIm, hRe);
      }
      G4.push(g_mag_db);
      G4_raw.push(g_mag_db - tot_db);

      // G6: SPL Thermic & G7: Cabin Gain (G4 + T_cabin) & G5: SPL in Car (G6 + T_cabin)
      const spl_th = p.spl_rated + g_mag_db;
      const c_gain = g_mag_db + t_cabin_db;
      G6.push(spl_th);
      G7.push(c_gain);
      G5.push(spl_th + t_cabin_db);

      // G2: Vent SPL (Small 1973: |-h * sn^2 / D(sn)| * |H_HPF|, iguala G6 em Fb)
      const vent_mag_db = 10.0 * Math.log10(Math.max(1e-12, (h * h * rw4) / den_mag2)) + tot_db;
      const ventSplBr = p.spl_rated + vent_mag_db;
      G2.push(ventSplBr);
      G2_front.push(ventSplBr);
      G2_rear.push(0);

      // G10: Cone SPL (Small 1973: |sn^2 * (sn^2 + (sh/QL)*sn + h) / D(sn)| * |H_HPF|, notch finito em Fb)
      const c_num_re = h - rw2;
      const c_num_im = (sh / QL_s) * rel_w;
      const c_num_mag2 = rw4 * (c_num_re * c_num_re + c_num_im * c_num_im);
      const cone_mag_db = 10.0 * Math.log10(Math.max(1e-9, c_num_mag2 / den_mag2)) + tot_db;
      G10.push(p.spl_rated + cone_mag_db);

      // G8: Cone Displacement #8 (mm) (Small 1972/1973 Eq. 24 com QB = 7.0)
      const dd_re = rw4 - a2_disp * rw2 + 1.0;
      const dd_im = -a3_disp * rw2 * rel_w + a1_disp * rel_w;
      const dd_mag2 = dd_re * dd_re + dd_im * dd_im;
      const nd_re = h - rw2;
      const nd_im = (sh / qb_disp) * rel_w;
      const nd_mag2 = nd_re * nd_re + nd_im * nd_im;
      const exc_mm = x_ref_peak_mm * (Math.sqrt(nd_mag2 / dd_mag2) / h) * tot_lin;
      G8.push(exc_mm);

      // G1: Max Power #1 (Watts RMS) — Limitada por Pe e Xmax (Small 1973)
      const p_max_f = (exc_mm > 1e-6) ? Math.min(p.Pe, p.Pe * Math.pow(p.Xmax_mm / exc_mm, 2)) : p.Pe;
      G1.push(p_max_f);

      // G9: Port Air Velocity #9 (m/s RMS) — Equação analítica exata de Small (1973)
      const xRefRmsM = Math.sqrt((p.Pe * Cms) / (ws * Qes_s));
      const vBr = (p.SpFront > 0 && xRefRmsM > 0)
        ? ((w * p.Sd_m2 * xRefRmsM) / (p.SpFront * Math.sqrt(Math.max(1e-18, den_mag2)))) * tot_lin
        : ((p.airVel || 12.5963) * ((rel_w / Math.sqrt(den_mag2)) * tot_lin / max_hv));
      G9.push(vBr);
      G9_front.push(vBr);
      G9_rear.push(0);
      if (portRadM > 0 && vBr >= 0.05 && f <= 2000) {
        const stBr = computePortStrouhal(f, vBr, portRadM);
        if (stBr < minStrouhal) { minStrouhal = stBr; minStrouhalFreq = f; }
      }

      // G12: Fase Acústica do Gabinete + Filtros HPF/LPF (Graus)
      const phiRad = rawSumPhi + tot_phi;
      phaseRadRaw.push(phiRad);
      G12.push(wrapPi(phiRad) * 180.0 / Math.PI);
    } else if (p.boxType === 'bp4' || p.boxType === 'bp6') {
      // Modelo físico eletromecânico-acústico acoplado exato (BP4 & BP6 Paralela)
      const ev = evalBandPassFrequency(bpModel, f);
      // Impedância complexa real Zin(jw) + Z_Le(jw) [+ Zobel] e EPDR real
      const zBpRe = ev.Zin_re + zLe.re;
      const zBpIm = ev.Zin_im + zLe.im;
      const zTotBp = recordBoxImpedance(zBpRe, zBpIm, f);

      const cblC = evalCableTransfer(zTotBp.re, zTotBp.im);
      const tot_lin = hpf_lin * cblC.mag;
      const tot_db = hpf_db + cblC.db;
      const tot_phi = flt_phi + cblC.phaseRad;

      let hReTot = ev.H_re;
      let hImTot = ev.H_im;
      if (p.boxType === 'bp6' && pathDelayVrM > 0 && Number.isFinite(ev.Hf_re) && Number.isFinite(ev.Hr_re)) {
        const deltaVr = (w * pathDelayVrM) / c_val;
        const cD = Math.cos(deltaVr);
        const sD = Math.sin(deltaVr);
        hReTot = ev.Hf_re + (ev.Hr_re * cD + ev.Hr_im * sD);
        hImTot = ev.Hf_im + (ev.Hr_im * cD - ev.Hr_re * sD);
      }

      const bpMag = Math.max(1e-6, Math.hypot(hReTot, hImTot));
      const g_mag_db = 20.0 * Math.log10(bpMag) + tot_db;
      G4.push(g_mag_db);
      G4_raw.push(g_mag_db - tot_db);
      const spl_th = p.spl_rated + g_mag_db;
      G6.push(spl_th);
      G7.push(g_mag_db + t_cabin_db);
      G5.push(spl_th + t_cabin_db);
      G2.push(spl_th); // Em Band-Pass toda a radiação externa sai pelos dutos
      const splVf = p.spl_rated + 20.0 * Math.log10(Math.max(1e-6, ev.Hf_mag || bpMag)) + tot_db;
      const splVr = (p.boxType === 'bp6') ? (p.spl_rated + 20.0 * Math.log10(Math.max(1e-6, ev.Hr_mag || 1e-6)) + tot_db) : 0;
      G2_front.push(splVf);
      G2_rear.push(splVr);
      G10.push(spl_th - 24.0); // Cone confinado nas câmaras internas

      // Excursão real de pico do cone Xpk(f) = |Uc_pk| / (w * Sd) * |H_HPF| [mm]
      const exc_mm = Math.max(0.0, (ev.Uc_mag / Math.max(1e-12, w * bpModel.Sd_m2)) * 1000.0 * tot_lin);
      G8.push(exc_mm);
      G1.push(exc_mm > 1e-6 ? Math.min(p.Pe, p.Pe * Math.pow(p.Xmax_mm / exc_mm, 2)) : p.Pe);

      // Velocidade RMS real do ar nos dutos (|Up_pk| / sqrt(2)) / Sp * |H_HPF| [m/s]
      const vFront = ((ev.Upf_mag / Math.SQRT2) / bpModel.SpFront) * tot_lin;
      const vRear = (p.boxType === 'bp6') ? (((ev.Upr_mag / Math.SQRT2) / bpModel.SpRear) * tot_lin) : 0.0;
      G9.push(Math.max(vFront, vRear));
      G9_front.push(vFront);
      G9_rear.push(vRear);
      if (portRadM > 0 && vFront >= 0.05 && f <= 2000) {
        const stF = computePortStrouhal(f, vFront, portRadM);
        if (stF < minStrouhal) { minStrouhal = stF; minStrouhalFreq = f; }
      }
      if (p.boxType === 'bp6' && portRadVrM > 0 && vRear >= 0.05 && f <= 2000) {
        const stR = computePortStrouhal(f, vRear, portRadVrM);
        if (stR < minStrouhalVr) { minStrouhalVr = stR; minStrouhalVrFreq = f; }
      }

      // Fase acústica real do gabinete + filtros HPF/LPF (unwrapped em G13 para atraso de grupo real)
      const phiRad = Math.atan2(hImTot, hReTot) + tot_phi;
      phaseRadRaw.push(phiRad);
      G12.push(wrapPi(phiRad) * 180.0 / Math.PI);
    } else if (p.boxType === 'planar') {
      // Planar Horn / Euclides: Solver TMM / ABCD 1D acoplado exato
      const ev = evalPlanarFrequency(planarModel, f);
      // G11: Impedância elétrica complexa real Zin(jw) carregada pelo túnel + Z_Le(jw) [+ Zobel] + EPDR
      const zPlRe = ev.Zin_re + zLe.re;
      const zPlIm = ev.Zin_im + zLe.im;
      const zTotPl = recordBoxImpedance(zPlRe, zPlIm, f);

      const cblC = evalCableTransfer(zTotPl.re, zTotPl.im);
      const tot_lin = hpf_lin * cblC.mag;
      const tot_db = hpf_db + cblC.db;
      const tot_phi = flt_phi + cblC.phaseRad;

      const plMag = Math.max(1e-6, Math.hypot(ev.H_re, ev.H_im));
      const g_mag_db = 20.0 * Math.log10(plMag) + tot_db;
      G4.push(g_mag_db);
      G4_raw.push(g_mag_db - tot_db);

      const spl_th = p.spl_rated + g_mag_db;
      G6.push(spl_th);
      G7.push(g_mag_db + t_cabin_db);
      G5.push(spl_th + t_cabin_db);

      // G2: Vent SPL (radiação do duto; 0 quando câmara traseira selada) & G10: Cone/Tunnel SPL
      const isSealedRearPl = (planarModel.planarRearMode === 'sealed');
      const ventSplPl = isSealedRearPl ? 0 : (p.spl_rated + 20.0 * Math.log10(Math.max(1e-6, ev.Hvent_mag)) + tot_db);
      const coneSplPl = p.spl_rated + 20.0 * Math.log10(Math.max(1e-6, ev.Hcone_mag)) + tot_db;
      G2.push(ventSplPl);
      G2_front.push(ventSplPl);
      G2_rear.push(0);
      G10.push(coneSplPl);

      // G8: Excursão real de pico do cone carregado pela impedância de garganta Z_throat [mm]
      const exc_mm = Math.max(0.0, (ev.Uc_mag / Math.max(1e-12, w * planarModel.Sd_m2)) * 1000.0 * tot_lin);
      G8.push(exc_mm);

      // G1: Potência máxima limitada por Pe térmico e Xmax mecânico real
      G1.push(exc_mm > 1e-6 ? Math.min(p.Pe, p.Pe * Math.pow(p.Xmax_mm / exc_mm, 2)) : p.Pe);

      // G9: Velocidade RMS real do ar no duto (|Up_pk| / sqrt(2)) / Sp * |H_HPF| [m/s] (0 se selada)
      const vPort = isSealedRearPl ? 0.0 : (((ev.Up_mag / Math.SQRT2) / planarModel.Sp) * tot_lin);
      G9.push(vPort);
      G9_front.push(vPort);
      G9_rear.push(0);
      if (!isSealedRearPl && portRadM > 0 && vPort >= 0.05 && f <= 2000) {
        const stPl = computePortStrouhal(f, vPort, portRadM);
        if (stPl < minStrouhal) { minStrouhal = stPl; minStrouhalFreq = f; }
      }

      // G12: Fase acústica real + filtros HPF/LPF (unwrapped em G13 para atraso de grupo real)
      const phiRad = Math.atan2(ev.H_im, ev.H_re) + tot_phi;
      phaseRadRaw.push(phiRad);
      G12.push(wrapPi(phiRad) * 180.0 / Math.PI);
    } else {
      // Sealed (Small 1972) ou Free-Air (Baffle Infinito)
      const c_tot = Cms / (1.0 + p.alpha);
      // Small (1972): impedância mecânica pura Rms = ws * Mms / Qms (sem amortecimento elétrico Re)
      const r_tot = (ws * Mms) / Qms_s;
      const z_m_re = r_tot;
      const z_m_im = (w * Mms) - (1.0 / (w * c_tot));
      const z_m_mag2 = z_m_re*z_m_re + z_m_im*z_m_im;
      const z_in_re = p.Re + (Bl*Bl * z_m_re) / z_m_mag2 + zLe.re;
      const z_in_im = -(Bl*Bl * z_m_im) / z_m_mag2 + zLe.im;
      const zTotSealed = recordBoxImpedance(z_in_re, z_in_im, f);

      const cblC = evalCableTransfer(zTotSealed.re, zTotSealed.im);
      const ltC = ltActive ? evalLinkwitzTransformComplex(f, p.fc, p.qtc, p.ltFp, p.ltQp) : { mag: 1.0, db: 0.0, phaseRad: 0.0 };
      const tot_lin = hpf_lin * cblC.mag * ltC.mag;
      const tot_db = hpf_db + cblC.db + ltC.db;
      const tot_phi = flt_phi + cblC.phaseRad + ltC.phaseRad;

      const rel_fc = f / p.fc;
      const den_re_s = 1.0 - Math.pow(rel_fc, 2);
      const den_im_s = rel_fc / p.qtc;
      const den_mag2 = den_re_s*den_re_s + den_im_s*den_im_s;
      const g_mag_db = 10.0 * Math.log10(Math.pow(rel_fc, 4) / den_mag2) + tot_db;
      G4.push(g_mag_db);
      G4_raw.push(g_mag_db - tot_db);

      const spl_th = p.spl_rated + g_mag_db;
      const c_gain = g_mag_db + t_cabin_db;
      G6.push(spl_th);
      G7.push(c_gain);
      G5.push(spl_th + t_cabin_db);
      G2.push(0);
      G2_front.push(0);
      G2_rear.push(0);
      G10.push(spl_th);
      G9.push(0);
      G9_front.push(0);
      G9_rear.push(0);

      const exc_mm = (x_ref_box_mm / Math.sqrt(den_mag2)) * tot_lin;
      G8.push(exc_mm);

      const p_max_f = (exc_mm > 1e-6) ? Math.min(p.Pe, p.Pe * Math.pow(p.Xmax_mm / exc_mm, 2)) : p.Pe;
      G1.push(p_max_f);

      // Fase Acústica de 2ª Ordem + filtros HPF/LPF + Transformada de Linkwitz
      const h_re = (Math.pow(rel_fc, 4) - Math.pow(rel_fc, 2)) / den_mag2;
      const h_im = (Math.pow(rel_fc, 3) / p.qtc) / den_mag2;
      const phiRad = Math.atan2(h_im, h_re) + tot_phi;
      phaseRadRaw.push(phiRad);
      G12.push(wrapPi(phiRad) * 180.0 / Math.PI);
    }
  });

  // G13: Group Delay (ms) = -d(phi_unwrapped)/d(omega) * 1000
  const unwrapped = new Array(N);
  unwrapped[0] = phaseRadRaw[0];
  for (let i = 1; i < N; i++) {
    let diff = phaseRadRaw[i] - phaseRadRaw[i - 1];
    while (diff > Math.PI) diff -= 2.0 * Math.PI;
    while (diff < -Math.PI) diff += 2.0 * Math.PI;
    unwrapped[i] = unwrapped[i - 1] + diff;
  }
  for (let i = 0; i < N; i++) {
    const i0 = Math.max(0, i - 1);
    const i1 = Math.min(N - 1, i + 1);
    const dPhi = unwrapped[i1] - unwrapped[i0];
    const dW = 2.0 * Math.PI * (freqs[i1] - freqs[i0]);
    const gdMs = dW > 0 ? ((-dPhi / dW) * 1000.0) : 0;
    G13.push(gdMs);
  }

  // FIS-07: Passividade elétrica real: Re(Z_drv(jω)) >= 0 e |Z_drv(f)| >= Re(T)
  let minZMag = Infinity;
  let passivityOk = Number.isFinite(minZRawRe) && minZRawRe >= -1e-9;
  const reMinPass = (Number.isFinite(p.Re) && p.Re > 0) ? p.Re * 0.999 : 0;
  for (let i = 0; i < G11_noZobel.length; i++) {
    const zv = G11_noZobel[i];
    if (!Number.isFinite(zv) || zv < reMinPass) passivityOk = false;
    if (Number.isFinite(zv) && zv < minZMag) minZMag = zv;
  }

  const epdrValid = Number.isFinite(minEpdrVal) && minEpdrVal > 0 && minEpdrVal < 1e8;
  const safeMinEpdr = epdrValid ? minEpdrVal : (Number.isFinite(p.Re) && p.Re > 0 ? p.Re : 0);
  const epdrEl = document.getElementById('kpiEpdrVal');
  const epdrSub = document.getElementById('kpiEpdrSub');
  if (epdrEl && epdrSub) {
    epdrEl.textContent = safeMinEpdr > 0 ? (safeMinEpdr.toFixed(2) + ' Ω') : '—';
    epdrSub.textContent = safeMinEpdr > 0 ? ('@ ' + minEpdrFreq.toFixed(0) + ' Hz') : '—';
  }

  // G6_SPLMaxReal: SPL máximo acústico real limitado por min(Pe térmico, Xmax mecânico [, Amplificador V/I/W])
  const peSafeG6 = Math.max(1e-6, p.Pe || 1.0);
  const ampPSafe = (applyAmpLimits && Number.isFinite(p.ampPowerW) && p.ampPowerW > 0) ? p.ampPowerW : peSafeG6;
  const zRefAmp = (applyAmpLimits && Number.isFinite(p.ampZTotal) && p.ampZTotal > 0) ? p.ampZTotal : Math.max(0.5, Number(p.zNom) || Number(p.Re) || 4.0);
  const reTotG6 = Math.max(0.1, (Number(p.Re) || 4.0) * ampZScale);
  const vLimVolt = Math.sqrt(Math.max(1e-6, ampPSafe * zRefAmp));
  const iAmpMax = Math.sqrt(Math.max(1e-6, ampPSafe / zRefAmp));
  const G6_maxReal = G6.map((splTh, i) => {
    const pMech = G1[i] != null ? G1[i] : peSafeG6;
    let pLimit = Math.min(peSafeG6, pMech);
    let splBase = splTh;
    if (applyAmpLimits) {
      const zI = Math.max(0.2, (G11[i] != null ? G11[i] * ampZScale : zRefAmp));
      const vLimCurr = iAmpMax * zI;
      const vLimPwr = Math.sqrt(Math.max(1e-6, ampPSafe * zI));
      const vLim = Math.min(vLimVolt, vLimCurr, vLimPwr);
      const pEqAmp = (vLim * vLim) / reTotG6;
      if (pEqAmp < pLimit) {
        pLimit = pEqAmp;
        // Compensa a atenuação de cabo apenas quando o limitador ativo é estritamente corrente (I_max)
        if (vLimCurr < vLimVolt && vLimCurr < vLimPwr) {
          const cblDb = evalCableTransfer(
            G11_re[i] != null ? G11_re[i] : zRefAmp,
            G11_im[i] != null ? G11_im[i] : 0
          ).db;
          if (Number.isFinite(cblDb) && cblDb !== 0) {
            splBase = splTh - cblDb;
          }
        }
      }
    }
    const pMax = Math.max(1e-6, pLimit);
    return splBase + 10.0 * Math.log10(pMax / peSafeG6);
  });

  // Modelo físico de sala (Architectural): Boundary Loading (Waterhouse) + Zona de Pressão + Modos L×W×H (RT60)
  const roomL = Math.max(2.0, Math.min(25.0, parseFloat(document.getElementById('roomLen')?.value) || 5.0));
  const roomW = Math.max(2.0, Math.min(25.0, parseFloat(document.getElementById('roomWid')?.value) || 4.0));
  const roomH = Math.max(2.0, Math.min(10.0, parseFloat(document.getElementById('roomHgt')?.value) || 2.7));
  const roomPlace = document.getElementById('roomPlacement')?.value || 'quarter';
  const roomRt60 = Math.max(0.15, Math.min(1.50, parseFloat(document.getElementById('roomRt60')?.value) || 0.45));
  const roomVol = roomL * roomW * roomH;
  const fSchroeder = 2000.0 * Math.sqrt(roomRt60 / Math.max(1.0, roomVol));
  const fRoomMin = c_val / (2.0 * Math.max(roomL, roomW, roomH));
  const nBounds = roomPlace === 'corner' ? 3 : (roomPlace === 'quarter' ? 2 : (roomPlace === 'half' ? 1 : 0));
  const fBoundTrans = c_val / (2.0 * Math.PI * 0.45);
  const fLeakRoom = 12.0;
  const roomModes = [];
  const dfMode = 2.2 / roomRt60;
  for (let nx = 0; nx <= 3; nx++) {
    for (let ny = 0; ny <= 3; ny++) {
      for (let nz = 0; nz <= 3; nz++) {
        const nzCnt = (nx > 0 ? 1 : 0) + (ny > 0 ? 1 : 0) + (nz > 0 ? 1 : 0);
        if (nzCnt === 0 || nzCnt === 3) continue; // apenas axiais (1) e tangenciais (2)
        const fm = (c_val / 2.0) * Math.sqrt((nx / roomL) ** 2 + (ny / roomW) ** 2 + (nz / roomH) ** 2);
        if (fm > fSchroeder * 1.45) continue;
        const qm = Math.min(9.5, Math.max(1.8, fm / dfMode));
        const wMode = (nzCnt === 1 ? 1.0 : 0.35) / Math.pow(nx + ny + nz, 0.45);
        roomModes.push({ fm, qm, wMode });
      }
    }
  }
  const pzRefAtFmin = 10.0 * Math.log10(1.0 + 0.65 / (1.0 + (fLeakRoom / fRoomMin) ** 2));
  const G14_roomGain = new Array(freqs.length);
  const G15_splRoom = new Array(freqs.length);
  for (let i = 0; i < freqs.length; i++) {
    const f = freqs[i];
    if (extRgProfile) {
      const rgExt = evalExtRoomGain(f);
      G14_roomGain[i] = rgExt;
      G15_splRoom[i] = G6[i] + rgExt;
      continue;
    }
    // 1. Waterhouse boundary loading (ganho médio por plano rígido: 0 / +3 / +6 / +9 dB)
    const gBound = nBounds > 0
      ? 10.0 * Math.log10(1.0 + (Math.pow(2, nBounds) - 1.0) / (1.0 + Math.pow(f / fBoundTrans, 2)))
      : 0.0;
    // 2. Pressurização suave abaixo do 1º modo axial (máx. ~+3 a +4.5 dB em 10-20 Hz, com vazamento estrutural em 12 Hz)
    const gPz = f < fRoomMin * 2.0
      ? Math.max(0.0, 10.0 * Math.log10(1.0 + 0.65 / (Math.pow(f / fRoomMin, 2) + Math.pow(fLeakRoom / fRoomMin, 2))) - pzRefAtFmin)
      : 0.0;
    // 3. Modos estacionários (L×W×H) centrados em 0 dB (zero-mean) abaixo da frequência de Schroeder
    let mPeak = 0.0;
    const modalRoll = Math.exp(-Math.pow(f / Math.max(45.0, fSchroeder * 1.15), 2));
    if (modalRoll > 0.01 && roomModes.length > 0) {
      for (let m = 0; m < roomModes.length; m++) {
        const md = roomModes[m];
        const r = f / md.fm;
        const resp = 1.0 / Math.sqrt(Math.pow(1.0 - r * r, 2) + Math.pow(r / md.qm, 2));
        mPeak += md.wMode * Math.min(4.5, resp);
      }
    }
    // Normaliza pela densidade modal média esperada para oscilar entre -3 dB (antimodos) e +4.5 dB (modos axiais)
    const expectedMean = Math.max(1.2, 0.38 * roomModes.length * Math.min(1.0, f / Math.max(20.0, fRoomMin)));
    const gModal = modalRoll * Math.max(-4.5, Math.min(5.0, 6.0 * Math.log10((0.45 + mPeak) / (0.45 + expectedMean))));
    const rg = gBound + gPz + gModal;
    G14_roomGain[i] = rg;
    G15_splRoom[i] = G6[i] + rg;
  }

  let maxDspDeltaDb = 0;
  let maxHiDeltaDb = 0;
  for (let i = 0; i < G4.length; i++) {
    const d = Math.abs(G4[i] - G4_raw[i]);
    if (d > maxDspDeltaDb) maxDspDeltaDb = d;
    if (freqs[i] >= 120 && freqs[i] <= 250 && d > maxHiDeltaDb) maxHiDeltaDb = d;
  }
  const hasDspFilter = maxDspDeltaDb > 0.05;
  let F3_sys = p.F3;
  if (hasDspFilter && G4.length === freqs.length) {
    const isBpSys = (p.boxType === 'bp4' || p.boxType === 'bp6');
    const needsPassbandRef = isBpSys || lpfOn || ltActive || maxHiDeltaDb > 0.35;
    let refDb = 0.0;
    let peakIdx = freqs.length - 1;
    const fPassHi = Math.min(1000, Math.max(250, (p.hpfHz || 0) * 2.5, (p.Fb || 0) * 1.5));
    if (needsPassbandRef) {
      refDb = -1e9;
      for (let i = 0; i < freqs.length; i++) {
        if (freqs[i] >= 15 && freqs[i] <= fPassHi && G4[i] > refDb) {
          refDb = G4[i];
          peakIdx = i;
        }
      }
      if (!Number.isFinite(refDb) || refDb < -100) refDb = 0.0;
    } else {
      for (let i = 0; i < freqs.length; i++) {
        if (freqs[i] <= fPassHi) peakIdx = i;
      }
    }
    const targetDb = refDb - 3.0;
    if (G4[0] >= targetDb) {
      F3_sys = freqs[0];
    } else {
      for (let i = 1; i <= peakIdx; i++) {
        if (G4[i - 1] < targetDb && G4[i] >= targetDb) {
          const span = G4[i] - G4[i - 1];
          const frac = span > 1e-9 ? (targetDb - G4[i - 1]) / span : 0;
          F3_sys = Math.exp(Math.log(freqs[i - 1]) + frac * (Math.log(freqs[i]) - Math.log(freqs[i - 1])));
          break;
        }
      }
    }
  }

  currentCurves = {
    frequencies: freqs,
    G1_MaxPower: G1,
    G2_VentSPL: G2,
    G2_VentSPL_VF: G2_front,
    G2_VentSPL_VR: G2_rear,
    G3_FreeAirZ: G3,
    G3_Re: G3_re,
    G3_Im: G3_im,
    G3_ImAbs: G3_imAbs,
    G3_PhaseDeg: G3_phaseDeg,
    G4_NormAmp: G4,
    G4_RawAcoustic: G4_raw,
    G5_SPLinCar: G5,
    G6_SPLThermic: G6,
    G6_SPLMaxReal: G6_maxReal,
    G7_CabinGain: G7,
    G8_ConeExcursion: G8,
    G9_PortAirVel: G9,
    G9_PortAirVel_VF: G9_front,
    G9_PortAirVel_VR: G9_rear,
    G10_ConeSPL: G10,
    G11_InBoxZ: G11,
    G11_PhaseDeg: G11_phaseDeg,
    G11_Re: G11_re,
    G11_Im: G11_im,
    G11_ImAbs: G11_imAbs,
    G11_NoZobel: G11_noZobel,
    G12_Phase: G12,
    G13_GroupDelay: G13,
    G14_RoomGain: G14_roomGain,
    G15_SPLinRoom: G15_splRoom,
    meta: {
      room: { L: roomL, W: roomW, H: roomH, V: roomVol, fSchroeder, fMin: fRoomMin, placement: roomPlace, rt60: roomRt60 },
      boxType: p.boxType,
      Fs: p.Fs,
      Fb: p.Fb,
      FbVr: p.FbVr,
      fc: p.fc,
      F3: p.F3,
      F3_sys: F3_sys,
      hasDspFilter: hasDspFilter,
      FH: p.FH,
      hpfHz: p.hpfHz,
      hpfType: hpfType,
      lpfHz: p.lpfHz,
      lpfType: lpfType,
      F100: p.F100,
      Xmax: p.Xmax_mm,
      Pe: p.Pe,
      Re: p.Re,
      c: c_val,
      tempC: Number.isFinite(Number(p.tempC)) ? Number(p.tempC) : 20.0,
      airVel: p.airVel,
      fPipe1: p.fPipe1,
      fQuarterWave: fQW,
      fQuarterWaveGeo: Number.isFinite(p.fQuarterWaveGeo) ? p.fQuarterWaveGeo : (planarModel ? planarModel.fQuarterWave : 0),
      fHalfWave: fHW,
      planarTunnelMm: p.planarTunnelMm || 0,
      planarStyle: p.planarStyle || 'square',
      planarRearMode: p.planarRearMode || 'vented',
      planarRadiation: p.planarRadiation === 'exact' ? 'exact' : 'beranek',
      velWarn: p.velWarn,
      velLimit: p.velLimit,
      portRadiusM: portRadM,
      portRadiusVrM: portRadVrM,
      portType: portTypeF,
      portTypeVr: portTypeVrF,
      rCurvM: Number.isFinite(rCurvM) ? rCurvM : 0,
      rCurvVrM: Number.isFinite(rCurvVrM) ? rCurvVrM : 0,
      minStrouhal: Number.isFinite(minStrouhal) ? minStrouhal : Infinity,
      minStrouhalFreq: minStrouhalFreq,
      minStrouhalVr: Number.isFinite(minStrouhalVr) ? minStrouhalVr : Infinity,
      minStrouhalVrFreq: minStrouhalVrFreq,
      applyAmpLimits: applyAmpLimits,
      ampRgOhm: ampRgOhm,
      ampPowerW: applyAmpLimits ? ampPSafe : null,
      usePathDelay: usePathDelay,
      pathDelayM: pathDelayM,
      ltEnabled: ltActive,
      ltFp: ltActive ? p.ltFp : null,
      ltQp: ltActive ? p.ltQp : null,
      hasImportedRoomGain: !!extRgProfile,
      nDrivers: p.nDrivers, deltaT: p.deltaT, powerCompDb: p.powerCompDb,
      referencePowerMode: 'thevenin_re_1w', radiationSpace: '2pi_ground_plane',
      radiationModel: p.boxType === 'free-air' ? '2pi_infinite_baffle' : '2pi_ground_plane',
      FREE_AIR_ISOLATION: p.boxType === 'free-air',
      minEpdrVal: safeMinEpdr,
      minEpdrFreq: minEpdrFreq,
      minEpdrZMag: epdrValid ? minEpdrZMag : safeMinEpdr,
      minEpdrPhaseDeg: epdrValid ? minEpdrPhaseDeg : 0,
      passivityOk: passivityOk,
      minZRe: Number.isFinite(minZRawRe) ? minZRawRe : 0,
      minZMag: Number.isFinite(minZMag) ? minZMag : 0,
      dspIssues: Array.isArray(p.dspIssues) ? p.dspIssues : [],
      zNom: Number.isFinite(p.zNom) ? p.zNom : null,
      slotAR: Number.isFinite(p.slotAR) ? p.slotAR : 0,
      Vb: p.Vb,
      leExp: leExpVal,
      applyZobel: applyZobelFlag,
      zobelR: applyZobelFlag ? zobRVal : null,
      zobelCUf: applyZobelFlag ? zobCUfVal : null,
      bpMetrics: p.bpMetrics || null,
      planarMetrics: p.planarMetrics || null,
      driverKey: (typeof activeDriverMeta !== 'undefined' && activeDriverMeta) ? activeDriverMeta.driverKey : null,
      driverOrigin: (typeof activeDriverMeta !== 'undefined' && activeDriverMeta) ? activeDriverMeta.origin : 'datasheet',
      driverProvenanceClass: (typeof activeDriverMeta !== 'undefined' && activeDriverMeta) ? activeDriverMeta.driverProvenanceClass : 'DRV-A',
      parameterProvenance: (typeof activeDriverMeta !== 'undefined' && activeDriverMeta && activeDriverMeta.parameterProvenance) ? Object.assign({}, activeDriverMeta.parameterProvenance) : null,
      isMixedProvenance: (typeof activeDriverMeta !== 'undefined' && activeDriverMeta) ? Boolean(activeDriverMeta.isMixedProvenance) : false,
      hasMissingParameterProvenance: (typeof activeDriverMeta !== 'undefined' && activeDriverMeta) ? Boolean(activeDriverMeta.hasMissingParameterProvenance) : false,
      driverSpecValidity: (typeof activeDriverMeta !== 'undefined' && activeDriverMeta) ? activeDriverMeta.driverSpecValidity : 'VALID',
      driverDataCompleteness: (typeof activeDriverMeta !== 'undefined' && activeDriverMeta) ? activeDriverMeta.driverDataCompleteness : 'COMPLETE',
      operationalLimitsVerification: (typeof activeDriverMeta !== 'undefined' && activeDriverMeta) ? activeDriverMeta.operationalLimitsVerification : 'VERIFIABLE',
      impedanceRatingVerdict: (typeof activeDriverMeta !== 'undefined' && activeDriverMeta) ? activeDriverMeta.impedanceRatingVerdict : 'UNVERIFIED',
      reference_id: (typeof activeDriverMeta !== 'undefined' && activeDriverMeta) ? activeDriverMeta.reference_id : '',
      projectStateRev: (typeof getProjectStateSnapshot === 'function') ? getProjectStateSnapshot() : null
    }
  };
}
