// ============================================================================
// MOTOR FÍSICO ACOPLADO BAND-PASS (BP4 & BP6 PARALELA)
// Malha eletromecânico-acústica exata (impedância acústica / velocidade de volume)
// + Parâmetros clássicos de projeto e síntese: Q't (Qbp), S, DF, Pa
// ============================================================================
function _evalZLe(f, leMh, leExp) {
  if (typeof evalVoiceCoilInductanceZ === 'function') return evalVoiceCoilInductanceZ(f, leMh, leExp);
  const leH = Math.max(0, Number(leMh) || 0) / 1000.0;
  if (!(leH > 0) || !Number.isFinite(f) || f <= 0) return { re: 0.0, im: 0.0 };
  const n = (Number.isFinite(Number(leExp)) && Number(leExp) > 0) ? Math.min(1.0, Math.max(0.40, Number(leExp))) : 1.0;
  const wRef = 2.0 * Math.PI * 1000.0;
  const w = 2.0 * Math.PI * f;
  const zMag = wRef * leH * Math.pow(w / wRef, n);
  const phi = 0.5 * Math.PI * n;
  return { re: zMag * Math.cos(phi), im: zMag * Math.sin(phi) };
}

function buildBandPassAcousticModel(p) {
  const Fs = Math.max(1.0, p.Fs || 40.0);
  const Qms = Math.max(0.2, p.Qms || 7.0);
  const Qts_in = Math.max(0.05, Math.min(Qms * 0.95, p.Qts || 0.40));
  const Qes = Math.max(0.05, p.Qes || ((Qts_in * Qms) / Math.max(0.05, Qms - Qts_in)));
  const Qts = (Qms * Qes) / (Qms + Qes);
  const Re = Math.max(0.2, p.Re || 4.0);
  const Vas = Math.max(0.1, p.Vas || 50.0);
  const Sd_m2 = Math.max(1e-4, p.Sd_m2 || 0.05);
  const Pe = Math.max(1.0, p.Pe || 100.0);
  const Vr = Math.max(0.5, p.Vr || (p.Vb ? p.Vb * 0.75 : 30.0));
  const Vf = Math.max(0.5, p.Vb || 30.0);
  const Fb = Math.max(10.0, p.Fb || 60.0);
  const FbVr = Math.max(10.0, p.FbVr || 35.0);
  const QL = Math.max(1.0, p.QL || 7.0);
  const Qp = Math.max(10.0, p.Qp || 60.0);
  const rho = Math.max(0.5, p.rho || airDensity(20));
  const c = Math.max(200.0, p.c || speedOfSound(20));
  const Le_mH = Math.max(0, Number(p.Le_mH) || 0);
  const leExp = (Number.isFinite(Number(p.leExp)) && Number(p.leExp) > 0) ? Number(p.leExp) : 1.0;
  const boxType = p.boxType || 'bp4';

  const ws = 2.0 * Math.PI * Fs;
  const rhoC2 = rho * c * c;
  const Cas = (Vas / 1000.0) / rhoC2;
  const Mas = 1.0 / (ws * ws * Cas);
  const Ram = (ws * Mas) / Qms;
  const Rae = (ws * Mas) / Qes;
  const Rat = Ram + Rae;
  const bl2OverSd2 = Rae * Re; // (Bl / Sd)^2 = Rae * Re
  const Pg_pk = Math.sqrt(2.0 * Pe * Rae); // Pressão acústica de pico em Pe

  const Car = (Vr / 1000.0) / rhoC2;
  const Caf = (Vf / 1000.0) / rhoC2;

  const alphaR = Vas / Vr;
  const alphaF = Vas / Vf;
  const fcR = Fs * Math.sqrt(1.0 + alphaR);
  const qtcR = Qts * Math.sqrt(1.0 + alphaR);

  const wbf = 2.0 * Math.PI * Fb;
  const Mapf = 1.0 / (wbf * wbf * Caf);
  const Rapf = (wbf * Mapf) / Qp;
  const Gaf = (wbf * Caf) / QL;

  const wbr = 2.0 * Math.PI * FbVr;
  const Mapr = 1.0 / (wbr * wbr * Car);
  const Rapr = (wbr * Mapr) / Qp;
  const wRefR = (boxType === 'bp4') ? (2.0 * Math.PI * fcR) : wbr;
  const Gar = (wRefR * Car) / QL;

  return {
    boxType, Fs, Qms, Qes, Qts, Re, Le_mH, leExp, Vas, Sd_m2, Pe,
    Vr, Vf, Fb, FbVr, QL, Qp, rho, c,
    Cas, Mas, Ram, Rae, Rat, bl2OverSd2, Pg_pk,
    Car, Caf, alphaR, alphaF, fcR, qtcR,
    Mapf, Rapf, Gaf, Mapr, Rapr, Gar,
    SpFront: Math.max(1e-5, p.SpFront || 0.01),
    SpRear: Math.max(1e-5, p.SpRear || 0.01)
  };
}

function evalBandPassFrequency(m, f) {
  const w = 2.0 * Math.PI * Math.max(1e-3, f);

  // Impedância acústica do transdutor (mecânica pura e total com Re + Z_Le(jw) na malha elétrica)
  const zLe = _evalZLe(f, m.Le_mH, m.leExp);
  const zEbRe = m.Re + zLe.re;
  const zEbIm = zLe.im;
  const zEbMag2 = Math.max(1e-30, zEbRe * zEbRe + zEbIm * zEbIm);
  const zAeRe = (m.bl2OverSd2 * zEbRe) / zEbMag2;
  const zAeIm = -(m.bl2OverSd2 * zEbIm) / zEbMag2;
  const zAdmRe = m.Ram;
  const zAdmIm = (w * m.Mas) - (1.0 / (w * m.Cas));
  const zAdRe = m.Ram + zAeRe;
  const zAdIm = zAdmIm + zAeIm;

  // Duto frontal Zpf = Rapf + j*w*Mapf e sua admitância Ypf = 1/Zpf
  const zPfRe = m.Rapf;
  const zPfIm = w * m.Mapf;
  const zPfMag2 = Math.max(1e-30, zPfRe * zPfRe + zPfIm * zPfIm);
  const yPfRe = zPfRe / zPfMag2;
  const yPfIm = -zPfIm / zPfMag2;

  // Admitância capacitiva + perdas das câmaras
  const yCrRe = m.Gar;
  const yCrIm = w * m.Car;
  const yCfRe = m.Gaf;
  const yCfIm = w * m.Caf;

  let zLoadRe = 0, zLoadIm = 0;
  // Razões complexas U_pf / U_c, U_pr / U_c e U_out / U_c
  let rPfRe = 0, rPfIm = 0;
  let rPrRe = 0, rPrIm = 0;
  let rOutRe = 0, rOutIm = 0;

  if (m.boxType === 'bp4') {
    // Câmara traseira selada: Zr = 1 / Ycr
    const yCrMag2 = Math.max(1e-30, yCrRe * yCrRe + yCrIm * yCrIm);
    const zRRe = yCrRe / yCrMag2;
    const zRIm = -yCrIm / yCrMag2;

    // Câmara frontal dutada: Yf = Ycf + Ypf, Zf = 1 / Yf
    const yFRe = yCfRe + yPfRe;
    const yFIm = yCfIm + yPfIm;
    const yFMag2 = Math.max(1e-30, yFRe * yFRe + yFIm * yFIm);
    const zFRe = yFRe / yFMag2;
    const zFIm = -yFIm / yFMag2;

    zLoadRe = zRRe + zFRe;
    zLoadIm = zRIm + zFIm;

    // Upf / Uc = Zf * Ypf
    rPfRe = zFRe * yPfRe - zFIm * yPfIm;
    rPfIm = zFRe * yPfIm + zFIm * yPfRe;
    rOutRe = rPfRe;
    rOutIm = rPfIm;
  } else {
    // Duto traseiro Zpr = Rapr + j*w*Mapr e sua admitância Ypr = 1/Zpr
    const zPrRe = m.Rapr;
    const zPrIm = w * m.Mapr;
    const zPrMag2 = Math.max(1e-30, zPrRe * zPrRe + zPrIm * zPrIm);
    const yPrRe = zPrRe / zPrMag2;
    const yPrIm = -zPrIm / zPrMag2;

    // BP6 Paralela: ambas câmaras dutadas ao exterior (radiação Uout = Upf + Upr)
    const yRRe = yCrRe + yPrRe;
    const yRIm = yCrIm + yPrIm;
    const yRMag2 = Math.max(1e-30, yRRe * yRRe + yRIm * yRIm);
    const zRRe = yRRe / yRMag2;
    const zRIm = -yRIm / yRMag2;

    const yFRe = yCfRe + yPfRe;
    const yFIm = yCfIm + yPfIm;
    const yFMag2 = Math.max(1e-30, yFRe * yFRe + yFIm * yFIm);
    const zFRe = yFRe / yFMag2;
    const zFIm = -yFIm / yFMag2;

    zLoadRe = zRRe + zFRe;
    zLoadIm = zRIm + zFIm;

    // Upf / Uc = +Zf * Ypf ; Upr / Uc = -Zr * Ypr (face traseira em oposição de fase)
    rPfRe = zFRe * yPfRe - zFIm * yPfIm;
    rPfIm = zFRe * yPfIm + zFIm * yPfRe;
    rPrRe = -(zRRe * yPrRe - zRIm * yPrIm);
    rPrIm = -(zRRe * yPrIm + zRIm * yPrRe);

    rOutRe = rPfRe + rPrRe;
    rOutIm = rPfIm + rPrIm;
  }

  // Uc / Pg = (Re / (Re + Z_Le)) / (Zad + Zload) — inclui jωLe na corrente motriz I = V / Ze
  const zTotRe = zAdRe + zLoadRe;
  const zTotIm = zAdIm + zLoadIm;
  const zTotMag2 = Math.max(1e-30, zTotRe * zTotRe + zTotIm * zTotIm);
  const scRe = (m.Re * zEbRe) / zEbMag2;
  const scIm = -(m.Re * zEbIm) / zEbMag2;
  const ucRe = (scRe * zTotRe + scIm * zTotIm) / zTotMag2;
  const ucIm = (scIm * zTotRe - scRe * zTotIm) / zTotMag2;

  // Uout / Pg = (Uc / Pg) * (Uout / Uc)
  const uOutRe = ucRe * rOutRe - ucIm * rOutIm;
  const uOutIm = ucRe * rOutIm + ucIm * rOutRe;

  // Função de transferência acústica normalizada H(jw) = j*w*Mas * (Uout / Pg)
  const wMas = w * m.Mas;
  const H_re = -wMas * uOutIm;
  const H_im = wMas * uOutRe;
  const uPfRe = ucRe * rPfRe - ucIm * rPfIm;
  const uPfIm = ucRe * rPfIm + ucIm * rPfRe;
  const Hf_re = -wMas * uPfIm;
  const Hf_im = wMas * uPfRe;
  const uPrRe = ucRe * rPrRe - ucIm * rPrIm;
  const uPrIm = ucRe * rPrIm + ucIm * rPrRe;
  const Hr_re = -wMas * uPrIm;
  const Hr_im = wMas * uPrRe;

  // Magnitudes de velocidade de volume de pico em Pe (m³/s) e transferência individual de cada duto
  const ucNormMag = Math.hypot(ucRe, ucIm);
  const Uc_mag = m.Pg_pk * ucNormMag;
  const rPfMag = Math.hypot(rPfRe, rPfIm);
  const rPrMag = Math.hypot(rPrRe, rPrIm);
  const Upf_mag = Uc_mag * rPfMag;
  const Upr_mag = Uc_mag * rPrMag;
  const Hf_mag = wMas * ucNormMag * rPfMag;
  const Hr_mag = wMas * ucNormMag * rPrMag;

  // Impedância elétrica de entrada complexa real: Zin = Re + (Bl/Sd)^2 / (Zadm + Zload)
  const zMechRe = zAdmRe + zLoadRe;
  const zMechIm = zAdmIm + zLoadIm;
  const zMechMag2 = Math.max(1e-30, zMechRe * zMechRe + zMechIm * zMechIm);
  const Zin_re = m.Re + (m.bl2OverSd2 * zMechRe) / zMechMag2;
  const Zin_im = -(m.bl2OverSd2 * zMechIm) / zMechMag2;

  return { H_re, H_im, Hf_re, Hf_im, Hr_re, Hr_im, Hf_mag, Hr_mag, Uc_mag, Upf_mag, Upr_mag, Zin_re, Zin_im };
}

// =========================================================================
// MOTOR TMM / ABCD 1D ACOPLADO — PLANAR HORN / CAIXA EUCLIDES
// Combina circuito eletromecânico Thiele-Small, câmara traseira dutada (Vb, Fb, QL),
// guia de onda frontal 1D com atenuação visco-térmica e impedância de radiação
// de Beranek em semi-espaço 2pi, diferenciando Planar Quadrado vs Triângulo/Euclides.
// =========================================================================
function resolvePlanarTunnelGeometry({ A, B, t, nDrivers, planarStyle, planarSlotPos, recuoGInput, c4Input, zLegInput, planarRearMode, portOffsetMm = 0 }) {
  const A_mm = Math.max(150, parseFloat(A) || 550);
  const B_mm = Math.max(150, parseFloat(B) || 480);
  const t_mm = Math.max(6, parseFloat(t) || 18);
  const nDrv = Math.max(1, parseInt(nDrivers, 10) || 1);
  const style = (planarStyle === 'triangle' || planarStyle === 'round') ? planarStyle : 'square';
  const slotPos = (planarSlotPos === 'top') ? 'top' : 'bottom';
  const rearMode = (planarRearMode === 'sealed') ? 'sealed' : 'vented';
  const rawG = parseFloat(recuoGInput);
  const isAutoG = !Number.isFinite(rawG) || rawG <= 0;
  const recuoG = isAutoG
    ? Math.round(Math.max(120, Math.min(280, B_mm * 0.42)))
    : Math.round(Math.max(80, Math.min(600, rawG)));

  const nBays = (nDrv >= 2) ? 2 : 1;
  const bayA_mm = (nBays === 2) ? Math.max(120, (A_mm - t_mm) / 2.0) : A_mm;

  const inShiftMm = (rearMode !== 'sealed' && Number.isFinite(Number(portOffsetMm)) && Number(portOffsetMm) < 0)
    ? Math.min(recuoG, -Number(portOffsetMm)) : 0;
  const mouthFrac = recuoG > 0 ? Math.max(0, 1.0 - inShiftMm / recuoG) : 1.0;

  let C4 = null, Z_leg = null, S_side = null, Z_hyp = null;
  let isAutoC4 = true, isAutoZLeg = true;
  let St_bay_m2, Pt_bay_m;

  if (rearMode === 'sealed' || style === 'round') {
    if (style === 'triangle') {
      Z_leg = 0;
      S_side = Math.round(B_mm);
      Z_hyp = 0;
    } else if (style === 'round') {
      C4 = Math.round(B_mm);
      Z_leg = 0;
    } else {
      C4 = Math.round(B_mm);
    }
    const a_m = bayA_mm / 1000.0;
    const b_m = B_mm / 1000.0;
    St_bay_m2 = Math.max(0.01, a_m * b_m);
    Pt_bay_m = Math.max(0.2, 2.0 * (a_m + b_m));
  } else if (style === 'triangle') {
    const rawZ = parseFloat(zLegInput);
    isAutoZLeg = !Number.isFinite(rawZ) || rawZ <= 0;
    const maxZLeg = Math.max(25, Math.floor(0.45 * Math.min(bayA_mm, B_mm)));
    Z_leg = isAutoZLeg
      ? Math.round(Math.min(A_mm, B_mm) * 0.22)
      : Math.round(Math.max(20, Math.min(maxZLeg, rawZ)));
    // Seção octogonal do túnel por baia: A_bay*B - 4*(0.5*zl^2) = A_bay*B - 2*zl^2 (ponderada por mouthFrac no modo Euclides)
    const zlBay = (nBays === 2)
      ? Math.min(Z_leg, isAutoZLeg ? bayA_mm * 0.28 : Math.floor(bayA_mm * 0.45))
      : Z_leg;
    if (nBays === 2) Z_leg = Math.round(zlBay);
    S_side = Math.round(Math.max(40, B_mm - 2 * Z_leg));
    Z_hyp = Math.round(Z_leg * Math.SQRT2);
    const a_m = bayA_mm / 1000.0;
    const b_m = B_mm / 1000.0;
    const z_m = zlBay / 1000.0;
    const ptOct = Math.max(0.2, 2.0 * (a_m - 2.0 * z_m) + 2.0 * (b_m - 2.0 * z_m) + 4.0 * Math.SQRT2 * z_m);
    const ptRect = Math.max(0.2, 2.0 * (a_m + b_m));
    St_bay_m2 = Math.max(0.01, a_m * b_m - mouthFrac * 2.0 * z_m * z_m);
    Pt_bay_m = mouthFrac * ptOct + (1.0 - mouthFrac) * ptRect;
  } else {
    const rawC4 = parseFloat(c4Input);
    isAutoC4 = !Number.isFinite(rawC4) || rawC4 <= 0;
    const maxC4 = Math.max(50, Math.round(B_mm - t_mm - 20));
    C4 = isAutoC4
      ? Math.max(50.0, Math.round(B_mm - Math.min(110, B_mm * 0.18) - t_mm))
      : Math.round(Math.max(50, Math.min(maxC4, rawC4)));
    // Seção retangular do túnel frontal acima da divisória: bayA x C4 (abre para bayA x B no modo Euclides)
    const a_m = bayA_mm / 1000.0;
    const b_m = B_mm / 1000.0;
    const c4_m = C4 / 1000.0;
    St_bay_m2 = Math.max(0.01, mouthFrac * (a_m * c4_m) + (1.0 - mouthFrac) * (a_m * b_m));
    Pt_bay_m = Math.max(0.2, mouthFrac * 2.0 * (a_m + c4_m) + (1.0 - mouthFrac) * 2.0 * (a_m + b_m));
  }

  const St_total_m2 = St_bay_m2 * nBays;
  const rh_m = (2.0 * St_bay_m2) / Pt_bay_m;
  const aMouth_m = Math.sqrt(St_total_m2 / Math.PI);
  const dEnd_m = (8.0 / (3.0 * Math.PI)) * aMouth_m;
  const Lt_m = recuoG / 1000.0;
  const Leff_m = Lt_m + dEnd_m;
  const Vguia_L = +(St_total_m2 * Lt_m * 1000.0).toFixed(2);
  const ventTopology = (rearMode === 'sealed') ? 'none' : (style === 'triangle' ? 'corner4' : (style === 'round' ? 'round' : 'bottomSlot'));

  return {
    style, slotPos, rearMode, ventTopology, recuoG, isAutoG, C4, isAutoC4, Z_leg, isAutoZLeg, S_side, Z_hyp,
    nBays, St_m2: St_total_m2, Pt_m: Pt_bay_m * nBays, rh_m, aMouth_m, dEnd_m, Lt_m, Leff_m, Vguia_L
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// KB-05-EQ-005 (WP-13) — radiação de pistão circular em baffle infinito 2π
//
// Exata (Struve/Bessel):
//   R/Z0 = 1 - 2·J1(2ka)/(2ka)
//   X/Z0 = 2·H1(2ka)/(2ka)   (H1 = função de Struve de ordem 1)
// Aproximação empírica de Beranek (R-27, 2ª mão — padrão, EQ-PLN-04):
//   R/Z0 = ka²/(2+ka²)
//   X/Z0 = (8/(3π))·ka/(1 + 0,48·ka²)
// Limites ka→0 idênticos: R/Z0 → ka²/2; X/Z0 → (8/(3π))·ka.
// `planarRadiation` é opt-in: 'beranek' (default, curvas atuais preservadas)
// ou 'exact' (Bessel/Struve). Desvio medido em docs/PLANAR-RADIATION.md.
// ─────────────────────────────────────────────────────────────────────────────

// Coeficientes assintóticos P/Q de DLMF 10.17.3 (μ = 4ν²) para x > 20.
function planarBesselPQ(x, mu) {
  const inv = 1.0 / (8.0 * x);
  const inv2 = inv * inv;
  let pTerm = 1.0, P = 1.0;
  for (let m = 0; m < 14; m++) {
    const a = mu - Math.pow(4 * m + 1, 2);
    const b = mu - Math.pow(4 * m + 3, 2);
    const next = pTerm * (-inv2 * a * b) / ((2 * m + 1) * (2 * m + 2));
    if (m > 2 && Math.abs(next) > Math.abs(pTerm)) break;
    pTerm = next;
    P += pTerm;
    if (Math.abs(pTerm) <= 1e-17 * Math.abs(P)) break;
  }
  let qTerm = inv * (mu - 1.0), Q = qTerm;
  for (let m = 0; m < 14; m++) {
    const a = mu - Math.pow(4 * m + 3, 2);
    const b = mu - Math.pow(4 * m + 5, 2);
    const next = qTerm * (-inv2 * a * b) / ((2 * m + 2) * (2 * m + 3));
    if (m > 2 && Math.abs(next) > Math.abs(qTerm)) break;
    qTerm = next;
    Q += qTerm;
    if (Math.abs(qTerm) <= 1e-17 * Math.abs(Q)) break;
  }
  return { P, Q };
}

// J1(x): série de potências até x = 20; assintótica de Hankel acima (erro ≲ 1e-9).
function besselJ1(x) {
  const ax = Math.abs(x);
  if (ax === 0) return 0.0;
  if (ax <= 20.0) {
    const h = 0.25 * ax * ax;
    let term = 0.5 * ax, sum = term, maxAbs = Math.abs(term);
    for (let m = 1; m < 200; m++) {
      term = -term * h / (m * (m + 1));
      sum += term;
      if (Math.abs(term) > maxAbs) maxAbs = Math.abs(term);
      if (Math.abs(term) <= 1e-17 * maxAbs) break;
    }
    return x < 0 ? -sum : sum;
  }
  const { P, Q } = planarBesselPQ(ax, 4.0);
  const chi = ax - 0.75 * Math.PI;
  const amp = Math.sqrt(2.0 / (Math.PI * ax));
  const v = amp * (Math.cos(chi) * P - Math.sin(chi) * Q);
  return x < 0 ? -v : v;
}

// Y1(x) assintótica (apenas x > 20, usado por H1 assintótica).
function besselY1Asym(x) {
  const { P, Q } = planarBesselPQ(x, 4.0);
  const chi = x - 0.75 * Math.PI;
  const amp = Math.sqrt(2.0 / (Math.PI * x));
  return amp * (Math.sin(chi) * P + Math.cos(chi) * Q);
}

// H1(x): série de potências até x = 20; assintótica H1 = Y1 + (2/π)·Σ acima.
function struveH1(x) {
  if (x <= 0) return 0.0;
  if (x <= 20.0) {
    const t0 = (2.0 * x * x) / (3.0 * Math.PI);
    let term = t0, sum = t0, maxAbs = Math.abs(t0);
    for (let m = 0; m < 300; m++) {
      term *= -(0.25 * x * x) / ((m + 1.5) * (m + 2.5));
      sum += term;
      if (Math.abs(term) > maxAbs) maxAbs = Math.abs(term);
      if (Math.abs(term) <= 1e-17 * maxAbs) break;
    }
    return sum;
  }
  let s = 1.0, term = 1.0;
  for (let k = 0; k < 40; k++) {
    const ratio = ((k + 0.5) * (0.5 - k) * 4.0) / (x * x);
    const next = term * ratio;
    if (k > 0 && Math.abs(next) > Math.abs(term)) break;
    term = next;
    s += term;
    if (Math.abs(term) <= 1e-17 * Math.abs(s)) break;
  }
  return besselY1Asym(x) + (2.0 / Math.PI) * s;
}

// Impedância de radiação de boca normalizada por Z0 = ρc/St.
function planarRadiationImpedance(ka, radiationModel) {
  const k = Math.max(0.0, Number(ka) || 0.0);
  const ka2 = k * k;
  if (radiationModel === 'exact') {
    // Série estável em ka < 0,01 (evita cancelamento em 1 - 2J1(x)/x)
    if (k < 0.01) {
      const rr = ka2 * (0.5 - ka2 * (1.0 / 12.0 - ka2 / 144.0));
      const xr = ((8.0 / (3.0 * Math.PI)) * k) * (1.0 - (4.0 / 15.0) * ka2 + (16.0 / 525.0) * ka2 * ka2);
      return { model: 'exact', rr, xr };
    }
    const x = 2.0 * k;
    const j1 = besselJ1(x);
    const h1 = struveH1(x);
    return { model: 'exact', rr: 1.0 - (2.0 * j1) / x, xr: (2.0 * h1) / x };
  }
  if (k === 0) return { model: 'beranek', rr: 0.0, xr: 0.0 };
  return {
    model: 'beranek',
    rr: ka2 / (2.0 + ka2),
    xr: ((8.0 / (3.0 * Math.PI)) * k) / (1.0 + 0.48 * ka2)
  };
}

function buildPlanarAcousticModel(p) {
  const Fs = Math.max(1.0, p.Fs || 40.0);
  const Qms = Math.max(0.2, p.Qms || 7.0);
  const Qts_in = Math.max(0.05, Math.min(Qms * 0.95, p.Qts || 0.40));
  const Qes = Math.max(0.05, p.Qes || ((Qts_in * Qms) / Math.max(0.05, Qms - Qts_in)));
  const Qts = (Qms * Qes) / (Qms + Qes);
  const Re = Math.max(0.2, p.Re || 4.0);
  const Vas = Math.max(0.1, p.Vas || 50.0);
  const Sd_m2 = Math.max(1e-4, p.Sd_m2 || 0.05);
  const Pe = Math.max(1.0, p.Pe || 100.0);
  const Vb = Math.max(0.5, p.Vb || 50.0);
  const Fb = Math.max(10.0, p.Fb || Fs);
  const QL = Math.max(1.0, p.QL || 7.0);
  const Qp = Math.max(10.0, p.Qp || 60.0);
  const rho = Math.max(0.5, p.rho || airDensity(20));
  const c = Math.max(200.0, p.c || speedOfSound(20));
  const Le_mH = Math.max(0, Number(p.Le_mH) || 0);
  const leExp = (Number.isFinite(Number(p.leExp)) && Number(p.leExp) > 0) ? Number(p.leExp) : 1.0;
  const Sp = Math.max(1e-5, p.SpFront || p.Sp || 0.01);

  const ws = 2.0 * Math.PI * Fs;
  const rhoC2 = rho * c * c;
  const Cas = (Vas / 1000.0) / rhoC2;
  const Mas = 1.0 / (ws * ws * Cas);
  const Ram = (ws * Mas) / Qms;
  const Rae = (ws * Mas) / Qes;
  const Rat = Ram + Rae;
  const bl2OverSd2 = Rae * Re;
  const Pg_pk = Math.sqrt(2.0 * Pe * Rae);

  const planarStyle = (p.planarStyle === 'triangle' || p.planarStyle === 'round') ? p.planarStyle : 'square';
  const planarRearMode = (p.planarRearMode === 'sealed') ? 'sealed' : 'vented';
  const planarRadiation = (p.planarRadiation === 'exact') ? 'exact' : 'beranek';
  const Cab = (Vb / 1000.0) / rhoC2;
  const wb = 2.0 * Math.PI * Fb;
  const Map = 1.0 / (wb * wb * Cab);
  const Rap = (wb * Map) / Qp;
  const fcR = Fs * Math.sqrt(1.0 + (Vas / Vb));
  const wRefGab = (planarRearMode === 'sealed') ? (2.0 * Math.PI * fcR) : wb;
  const Gab = (wRefGab * Cab) / QL;
  const Lt_m = Math.max(0.05, (p.planarTunnelMm || 200) / 1000.0);
  const St_m2 = Math.max(0.01, p.planarSt_m2 || Math.max(Sd_m2 * 1.45, 0.16));
  const rh_m = Math.max(0.02, p.planarRh_m || Math.sqrt(St_m2 / Math.PI));
  const aMouth_m = Math.max(0.05, p.planarAMouth_m || Math.sqrt(St_m2 / Math.PI));
  const Z0 = (rho * c) / St_m2;

  // Correção de extremidade de Beranek em semi-espaço 2pi: dEnd = (8 / 3pi) * aMouth
  const dEnd_m = (8.0 / (3.0 * Math.PI)) * aMouth_m;
  const Leff_m = Lt_m + dEnd_m;
  const fQuarterWave = c / (4.0 * Leff_m);
  const fHalfWave = c / (2.0 * Leff_m);

  // Atenuação visco-térmica de Kirchhoff-Benade nas paredes do túnel (ar a 20°C)
  const nuAir = 1.516e-5;
  const thermoFactor = 1.4747; // 1 + (gamma - 1) / sqrt(Pr)
  const alphaWallCoef = (thermoFactor * Math.sqrt(nuAir / 2.0)) / (rh_m * c);
  const QtWaveguide = (planarStyle === 'triangle') ? 24.0 : 20.0;

  return {
    boxType: 'planar', planarStyle, planarRearMode, planarRadiation,
    Fs, Qms, Qes, Qts, Re, Le_mH, leExp, Vas, Sd_m2, Pe, Vb, Fb, QL, Qp, rho, c, Sp,
    Cas, Mas, Ram, Rae, Rat, bl2OverSd2, Pg_pk,
    Cab, Map, Rap, Gab,
    Lt_m, St_m2, rh_m, aMouth_m, Z0, dEnd_m, Leff_m,
    fQuarterWave, fHalfWave, alphaWallCoef, QtWaveguide
  };
}

function evalPlanarFrequency(m, f) {
  const w = 2.0 * Math.PI * Math.max(1e-3, f);
  const k = w / m.c;
  const isSealedRear = (m.planarRearMode === 'sealed');

  // 1. Impedância acústica do transdutor (inclui Re + Z_Le(jw) na malha elétrica)
  const zLe = _evalZLe(f, m.Le_mH, m.leExp);
  const zEbRe = m.Re + zLe.re;
  const zEbIm = zLe.im;
  const zEbMag2 = Math.max(1e-30, zEbRe * zEbRe + zEbIm * zEbIm);
  const zAeRe = (m.bl2OverSd2 * zEbRe) / zEbMag2;
  const zAeIm = -(m.bl2OverSd2 * zEbIm) / zEbMag2;
  const zAdmRe = m.Ram;
  const zAdmIm = (w * m.Mas) - (1.0 / (w * m.Cas));
  const zAdRe = m.Ram + zAeRe;
  const zAdIm = zAdmIm + zAeIm;

  // 2. Câmara traseira (Vb, QL) — dutada (Fb) ou selada (yP = 0)
  const yCbRe = m.Gab;
  const yCbIm = w * m.Cab;
  let yPRe = 0.0, yPIm = 0.0;
  if (!isSealedRear) {
    const zPRe = m.Rap;
    const zPIm = w * m.Map;
    const zPMag2 = Math.max(1e-30, zPRe * zPRe + zPIm * zPIm);
    yPRe = zPRe / zPMag2;
    yPIm = -zPIm / zPMag2;
  }

  const yRRe = yCbRe + yPRe;
  const yRIm = yCbIm + yPIm;
  const yRMag2 = Math.max(1e-30, yRRe * yRRe + yRIm * yRIm);
  const zRRe = yRRe / yRMag2;
  const zRIm = -yRIm / yRMag2;

  // 3. Matriz de Transferência Acústica 1D (ABCD) do Túnel Frontal
  const alphaAtten = m.alphaWallCoef * Math.sqrt(w) + (k / (2.0 * m.QtWaveguide));
  const aL = Math.min(20.0, alphaAtten * m.Lt_m);
  const bL = k * m.Lt_m;
  const chA = Math.cosh(aL);
  const shA = Math.sinh(aL);
  const cosB = Math.cos(bL);
  const sinB = Math.sin(bL);

  const aRe = chA * cosB;
  const aIm = shA * sinB;
  const sRe = shA * cosB;
  const sIm = chA * sinB;
  const bRe = m.Z0 * sRe;
  const bIm = m.Z0 * sIm;
  const cRe = sRe / m.Z0;
  const cIm = sIm / m.Z0;

  // 4. Impedância de radiação de boca em semi-espaço 2pi
  //    Beranek (default, EQ-PLN-04) ou pistão exato Bessel/Struve (KB-05-EQ-005, opt-in)
  const ka = k * m.aMouth_m;
  const rad = planarRadiationImpedance(ka, m.planarRadiation);
  const zRadRe = m.Z0 * rad.rr;
  const zRadIm = m.Z0 * rad.xr;

  const numTRe = (aRe * zRadRe - aIm * zRadIm) + bRe;
  const numTIm = (aRe * zRadIm + aIm * zRadRe) + bIm;
  const denTRe = (cRe * zRadRe - cIm * zRadIm) + aRe;
  const denTIm = (cRe * zRadIm + cIm * zRadRe) + aIm;
  const denTMag2 = Math.max(1e-30, denTRe * denTRe + denTIm * denTIm);

  const zThRe = (numTRe * denTRe + numTIm * denTIm) / denTMag2;
  const zThIm = (numTIm * denTRe - numTRe * denTIm) / denTMag2;
  const tuRe = denTRe / denTMag2;
  const tuIm = -denTIm / denTMag2;

  // 5. Solução da rede acoplada (Planar Quadrado vs Triângulo / Euclides; selada ou ventilada)
  let zLoadRe, zLoadIm;
  let rMouthConeRe, rMouthConeIm;
  let rMouthPortRe, rMouthPortIm;
  let rPortRawRe, rPortRawIm;

  const zrCbRe = zRRe * yCbRe - zRIm * yCbIm;
  const zrCbIm = zRRe * yCbIm + zRIm * yCbRe;

  if (isSealedRear) {
    // Câmara traseira selada: todo fluxo frontal entra no guia ABCD até a boca 2pi
    zLoadRe = zRRe + zThRe;
    zLoadIm = zRIm + zThIm;
    rPortRawRe = 0.0;
    rPortRawIm = 0.0;
    rMouthConeRe = tuRe;
    rMouthConeIm = tuIm;
    rMouthPortRe = 0.0;
    rMouthPortIm = 0.0;
  } else if (m.planarStyle === 'triangle' || m.planarStyle === 'round') {
    // Triângulo / Euclides / Redondo: duto acoplado na garganta do túnel (z = 0)
    const yPZthRe = yPRe * zThRe - yPIm * zThIm;
    const yPZthIm = yPRe * zThIm + yPIm * zThRe;
    const dCoupRe = 1.0 + (zrCbRe * yPZthRe - zrCbIm * yPZthIm);
    const dCoupIm = (zrCbRe * yPZthIm + zrCbIm * yPZthRe);
    const dCoupMag2 = Math.max(1e-30, dCoupRe * dCoupRe + dCoupIm * dCoupIm);

    const rU1Re = (zrCbRe * dCoupRe + zrCbIm * dCoupIm) / dCoupMag2;
    const rU1Im = (zrCbIm * dCoupRe - zrCbRe * dCoupIm) / dCoupMag2;

    const z1Re = rU1Re * zThRe - rU1Im * zThIm;
    const z1Im = rU1Re * zThIm + rU1Im * zThRe;
    zLoadRe = zRRe + (zrCbRe * z1Re - zrCbIm * z1Im);
    zLoadIm = zRIm + (zrCbRe * z1Im + zrCbIm * z1Re);

    rPortRawRe = rU1Re - 1.0;
    rPortRawIm = rU1Im;

    rMouthConeRe = tuRe;
    rMouthConeIm = tuIm;
    rMouthPortRe = tuRe * rPortRawRe - tuIm * rPortRawIm;
    rMouthPortIm = tuRe * rPortRawIm + tuIm * rPortRawRe;
  } else {
    // Quadrado: cone alimenta o túnel frontal (A×C4); duto sai paralelo no plano da boca
    zLoadRe = zRRe + zThRe;
    zLoadIm = zRIm + zThIm;

    rPortRawRe = zrCbRe - 1.0;
    rPortRawIm = zrCbIm;

    rMouthConeRe = tuRe;
    rMouthConeIm = tuIm;
    rMouthPortRe = rPortRawRe;
    rMouthPortIm = rPortRawIm;
  }

  // Soma vetorial complexa das velocidades de volume na boca (túnel + duto)
  const rOutRe = rMouthConeRe + rMouthPortRe;
  const rOutIm = rMouthConeIm + rMouthPortIm;

  // 6. Velocidade de volume do cone Uc / Pg = (Re / (Re + Z_Le)) / (Zad + Zload)
  const zTotRe = zAdRe + zLoadRe;
  const zTotIm = zAdIm + zLoadIm;
  const zTotMag2 = Math.max(1e-30, zTotRe * zTotRe + zTotIm * zTotIm);
  const scRe = (m.Re * zEbRe) / zEbMag2;
  const scIm = -(m.Re * zEbIm) / zEbMag2;
  const ucRe = (scRe * zTotRe + scIm * zTotIm) / zTotMag2;
  const ucIm = (scIm * zTotRe - scRe * zTotIm) / zTotMag2;

  const uOutRe = ucRe * rOutRe - ucIm * rOutIm;
  const uOutIm = ucRe * rOutIm + ucIm * rOutRe;

  // Transferência normalizada em semi-espaço 2pi: H(jw) = j*w*Mas * (Uout / Pg)
  const wMas = w * m.Mas;
  const H_re = -wMas * uOutIm;
  const H_im = wMas * uOutRe;

  const ucNormMag = Math.hypot(ucRe, ucIm);
  const Uc_mag = m.Pg_pk * ucNormMag;
  const Up_mag = Uc_mag * Math.hypot(rPortRawRe, rPortRawIm);
  const Hcone_mag = wMas * ucNormMag * Math.hypot(rMouthConeRe, rMouthConeIm);
  const Hvent_mag = wMas * ucNormMag * Math.hypot(rMouthPortRe, rMouthPortIm);

  // Impedância elétrica real acoplada: Zin = Re + (Bl/Sd)^2 / (Zadm + Zload)
  const zMechRe = zAdmRe + zLoadRe;
  const zMechIm = zAdmIm + zLoadIm;
  const zMechMag2 = Math.max(1e-30, zMechRe * zMechRe + zMechIm * zMechIm);
  const Zin_re = m.Re + (m.bl2OverSd2 * zMechRe) / zMechMag2;
  const Zin_im = -(m.bl2OverSd2 * zMechIm) / zMechMag2;

  return { H_re, H_im, Hcone_mag, Hvent_mag, Uc_mag, Up_mag, Zin_re, Zin_im };
}

function solvePlanarTargetPeakG(opts) {
  const targetHz = Math.max(80, Math.min(450, parseFloat(opts.targetHz) || 200));
  const rearMode = (opts.planarRearMode === 'sealed') ? 'sealed' : 'vented';
  const gMin = 80;
  const gMax = 600;

  const evalPeakForG = (gMm, stepHz) => {
    const tg = resolvePlanarTunnelGeometry({
      A: opts.A,
      B: opts.B,
      t: opts.t,
      nDrivers: opts.nDrivers,
      planarStyle: opts.planarStyle,
      recuoGInput: gMm,
      c4Input: opts.c4Input,
      zLegInput: opts.zLegInput,
      planarRearMode: rearMode
    });
    const m = buildPlanarAcousticModel({
      ...opts,
      planarRearMode: rearMode,
      planarTunnelMm: tg.recuoG,
      planarSt_m2: tg.St_m2,
      planarRh_m: tg.rh_m,
      planarAMouth_m: tg.aMouth_m
    });
    const fLo = Math.max(60, rearMode === 'sealed' ? m.Fs * 1.25 : m.Fb * 1.35);
    const fHi = 550;
    let peakDb = -999;
    let fPeak = m.fQuarterWave;
    for (let f = fLo; f <= fHi; f += stepHz) {
      const ev = evalPlanarFrequency(m, f);
      const db = 20.0 * Math.log10(Math.max(1e-6, Math.hypot(ev.H_re, ev.H_im)));
      if (db > peakDb) {
        peakDb = db;
        fPeak = f;
      }
    }
    for (let f = Math.max(fLo, fPeak - stepHz); f <= Math.min(fHi, fPeak + stepHz); f += 0.2) {
      const ev = evalPlanarFrequency(m, f);
      const db = 20.0 * Math.log10(Math.max(1e-6, Math.hypot(ev.H_re, ev.H_im)));
      if (db > peakDb) {
        peakDb = db;
        fPeak = f;
      }
    }
    return {
      gMm: tg.recuoG,
      fPeak: +fPeak.toFixed(2),
      peakDb: +peakDb.toFixed(2),
      fQuarterWaveGeo: +m.fQuarterWave.toFixed(2),
      Leff_mm: +(m.Leff_m * 1000.0).toFixed(1),
      dEnd_mm: +(m.dEnd_m * 1000.0).toFixed(1),
      St_m2: +tg.St_m2.toFixed(4),
      C4: tg.C4,
      Z_leg: tg.Z_leg
    };
  };

  let bestCoarse = null;
  let bestErr = Infinity;
  for (let g = gMin; g <= gMax; g += 5) {
    const r = evalPeakForG(g, 2.0);
    const err = Math.abs(r.fPeak - targetHz);
    if (err < bestErr) {
      bestErr = err;
      bestCoarse = r;
    }
  }
  const cG = bestCoarse ? bestCoarse.gMm : 200;
  let best = bestCoarse;
  bestErr = Infinity;
  for (let g = Math.max(gMin, cG - 6); g <= Math.min(gMax, cG + 6); g += 1) {
    const r = evalPeakForG(g, 1.0);
    const err = Math.abs(r.fPeak - targetHz);
    if (err < bestErr) {
      bestErr = err;
      best = r;
    }
  }
  return {
    bestG: best.gMm,
    targetHz,
    fPeak: best.fPeak,
    peakDb: best.peakDb,
    fQuarterWaveGeo: best.fQuarterWaveGeo,
    Leff_mm: best.Leff_mm,
    dEnd_mm: best.dEnd_mm,
    St_m2: best.St_m2,
    C4: best.C4,
    Z_leg: best.Z_leg,
    errorHz: +(best.fPeak - targetHz).toFixed(2),
    clamped: (best.gMm <= gMin || best.gMm >= gMax)
  };
}

function applyPlanarTargetPeak() {
  const nDrivers = Math.max(1, parseInt(document.getElementById('simNumDrivers')?.value) || 1);
  const deltaT = Math.max(0, parseFloat(document.getElementById('thermalDeltaT')?.value) || 0);
  const thermalFactor = 1.0 + 0.00393 * deltaT;
  const Fs = parseFloat(document.getElementById('tsFs')?.value) || 40;
  const Qes = (parseFloat(document.getElementById('tsQes')?.value) || 0.44) * thermalFactor;
  const Qms = parseFloat(document.getElementById('tsQms')?.value) || 7.2;
  const Qts = (Qms * Qes) / (Qms + Qes);
  const Re = (parseFloat(document.getElementById('tsRe')?.value) || 4.0) * thermalFactor;
  const Vas = (parseFloat(document.getElementById('tsVas')?.value) || 100) * nDrivers;
  const Sd_m2 = ((parseFloat(document.getElementById('tsSd')?.value) || 800) / 10000.0) * nDrivers;
  const Pe = (parseFloat(document.getElementById('tsPe')?.value) || 800) * nDrivers;
  const Vb = parseFloat(document.getElementById('vbInput')?.value) || 80;
  const Fb = parseFloat(document.getElementById('fbInput')?.value) || Fs;
  const QL = parseFloat(document.getElementById('qlInput')?.value) || 7;
  const atmo = getProjectAtmosphere();
  const c = atmo.c;
  const rho = atmo.rho;

  const A = parseFloat(document.getElementById('wlWidthA')?.value) || 550;
  const B = parseFloat(document.getElementById('wlHeightB')?.value) || 480;
  const t = parseFloat(document.getElementById('wlThickness')?.value) || 18;
  const planarStyle = document.getElementById('wlPlanarStyle')?.value || 'square';
  const planarSlotPos = (document.getElementById('wlPlanarSlotPos')?.value === 'top') ? 'top' : 'bottom';
  const planarRearMode = (document.getElementById('wlPlanarRearMode')?.value === 'sealed') ? 'sealed' : 'vented';
  const planarRadiation = (document.getElementById('wlPlanarRadiation')?.value === 'exact') ? 'exact' : 'beranek';
  const c4Input = document.getElementById('wlPlanarC4')?.value;
  const zLegInput = document.getElementById('wlPlanarZLeg')?.value;
  const targetHz = parseFloat(document.getElementById('planarTargetPeakHz')?.value) || 200;

  let SpFront = 0.01;
  if (planarRearMode !== 'sealed' && typeof computePlanarRearVentGeometry === 'function') {
    const tg = resolvePlanarTunnelGeometry({
      A, B, t, nDrivers, planarStyle, planarSlotPos,
      recuoGInput: 0, c4Input, zLegInput, planarRearMode
    });
    const pg = computePlanarRearVentGeometry({ planarTunnelGeom: tg, A, B, t, nDrivers, Fb, Vb, c });
    if (pg && pg.Sp > 0) SpFront = pg.Sp;
  }

  const res = solvePlanarTargetPeakG({
    targetHz, A, B, t, nDrivers, planarStyle, planarRearMode, planarRadiation, c4Input, zLegInput,
    Fs, Qes, Qms, Qts, Re, Vas, Sd_m2, Pe, Vb, Fb, QL, rho, c, SpFront
  });

  const recuoEl = document.getElementById('wlPlanarRecuoG');
  if (recuoEl) recuoEl.value = String(res.bestG);
  const peakRangeEl = document.getElementById('planarTargetPeakRange');
  if (peakRangeEl) peakRangeEl.value = String(Math.max(80, Math.min(450, Math.round(targetHz))));
  recalculate();
  return res;
}

let _planarPeakRangeRaf = 0;
function onPlanarPeakRangeChange(val) {
  const hz = Math.max(80, Math.min(450, Math.round(parseFloat(val) || 200)));
  const inp = document.getElementById('planarTargetPeakHz');
  if (inp) inp.value = String(hz);
  if (typeof requestAnimationFrame === 'function') {
    if (_planarPeakRangeRaf) cancelAnimationFrame(_planarPeakRangeRaf);
    _planarPeakRangeRaf = requestAnimationFrame(() => {
      _planarPeakRangeRaf = 0;
      applyPlanarTargetPeak();
    });
  } else {
    applyPlanarTargetPeak();
  }
}

function onPlanarPeakInputChange(val) {
  const v = parseFloat(val);
  const rng = document.getElementById('planarTargetPeakRange');
  if (rng && Number.isFinite(v)) {
    rng.value = String(Math.max(80, Math.min(450, Math.round(v))));
  }
}

function onPortOffsetChange() {
  if (document.getElementById('boxType')?.value === 'planar') {
    recalculate();
  } else {
    updateWoodlock();
  }
}

function onPlanarGeomChange() {
  if (document.getElementById('boxType')?.value === 'planar') {
    const pStyle = document.getElementById('wlPlanarStyle')?.value || 'square';
    const pRear = document.getElementById('wlPlanarRearMode')?.value || 'vented';
    if (pStyle === 'round' && pRear !== 'sealed' && typeof autoSizeBassReflexPort === 'function') {
      const ptEl = document.getElementById('portType');
      const prevPt = ptEl ? ptEl.value : 'round';
      if (ptEl) ptEl.value = 'round';
      autoSizeBassReflexPort(getProjectAtmosphere().c * 0.05, false);
      if (ptEl) ptEl.value = prevPt;
    }
    recalculate();
    if (pRear !== 'sealed' && typeof autofixWoodlockGeometry === 'function') {
      autofixWoodlockGeometry(`planar ${pStyle}`, { resetToMin: pStyle === 'triangle' });
    }
  } else updateWoodlock();
}

let bpSynthClampNote = '';

function onBpAlignPresetChange() {
  bpSynthClampNote = '';
  const sel = document.getElementById('bpAlignPreset');
  if (!sel) return;
  const key = sel.value;
  const bp4Presets = {
    butterworth:    { S: 0.707, Pa: 0.0 },
    bessel:         { S: 0.866, Pa: -1.5 },
    extended:       { S: 0.707, Pa: -2.0 },
    chebyshev_mild: { S: 0.600, Pa: 1.5 },
    chebyshev_spl:  { S: 0.500, Pa: 3.0 }
  };
  if (bp4Presets[key]) {
    const sEl = document.getElementById('bpTargetS');
    const paEl = document.getElementById('bpTargetPa');
    if (sEl) sEl.value = bp4Presets[key].S.toFixed(3);
    if (paEl) paEl.value = bp4Presets[key].Pa.toFixed(1);
  }
}

function applyBandPassSynthesis() {
  const boxType = document.getElementById('boxType')?.value || 'bp4';
  if (boxType !== 'bp4' && boxType !== 'bp6') return;

  const nDrivers = Math.max(1, parseInt(document.getElementById('simNumDrivers')?.value) || 1);
  const Fs = Math.max(10, parseFloat(document.getElementById('tsFs')?.value) || 40);
  const Qes_nom = Math.max(0.05, parseFloat(document.getElementById('tsQes')?.value) || 0.44);
  const Qms = Math.max(0.5, parseFloat(document.getElementById('tsQms')?.value) || 9.0);
  const deltaT = Math.max(0, parseFloat(document.getElementById('thermalDeltaT')?.value) || 0);
  const Qes = Qes_nom * (1.0 + 0.00393 * deltaT);
  const Qts = (Qms * Qes) / (Qms + Qes);
  const Vas = Math.max(1.0, (parseFloat(document.getElementById('tsVas')?.value) || 100) * nDrivers);

  bpSynthClampNote = '';
  let Vr, Vf, Fb, FbVr = null;
  if (boxType === 'bp4') {
    const S = Math.max(0.35, Math.min(1.20, parseFloat(document.getElementById('bpTargetS')?.value) || 0.707));
    const Pa = Math.max(-6.0, Math.min(6.0, parseFloat(document.getElementById('bpTargetPa')?.value) || 0.0));
    // Síntese canônica BP4 (Geddes 1989 / Dickason):
    // Vf = (2 * S * Qts)^2 * Vas ; B = 10^(-Pa/40) ; Qtc = 1 / (2 * S * B) ; Vr = Vas / ((Qtc/Qts)^2 - 1) ; Fb = Fc = Fs * (Qtc/Qts)
    const vfRaw = Math.pow(2.0 * S * Qts, 2) * Vas;
    Vf = Math.max(2.0, vfRaw);
    const B = Math.pow(10.0, -Pa / 40.0);
    const qtcRaw = 1.0 / (2.0 * S * B);
    const qtcMin = Qts * 1.12;
    const qtcTarget = Math.max(qtcMin, qtcRaw);
    const ratio2 = Math.pow(qtcTarget / Qts, 2);
    const vrRaw = Vas / Math.max(0.15, ratio2 - 1.0);
    Vr = Math.max(2.0, vrRaw);
    Fb = Fs * Math.sqrt(1.0 + Vas / Vr);
    if (qtcRaw < qtcMin - 1e-3) {
      bpSynthClampNote = `⚠ Limitado por Qts=${Qts.toFixed(2)} (Qtc mín ${qtcMin.toFixed(2)} vs alvo ${qtcRaw.toFixed(2)})`;
    } else if (vfRaw < 2.0 || vrRaw < 2.0) {
      bpSynthClampNote = `⚠ Volume mínimo de 2.0 L atingido (S/Pa ajustados)`;
    }
  } else {
    const preset = document.getElementById('bpAlignPreset')?.value || 'bp6_flat';
    const profMap = preset === 'bp6_ext' ? 'subgrave' : (preset === 'bp6_spl' ? 'spl' : 'musical');
    const optBp6 = (typeof runPhysicsEnclosureOptimizer === 'function') ? runPhysicsEnclosureOptimizer({
      boxType: 'bp6',
      profile: profMap,
      Fs, Qms, Qes, Qts, Vas,
      Re: Math.max(0.2, (parseFloat(document.getElementById('tsRe')?.value) || 4.0) * (1.0 + 0.00393 * deltaT)),
      Le_mH: Math.max(0, parseFloat(document.getElementById('tsLe')?.value) || 0),
      leExp: Math.max(0.1, parseFloat(document.getElementById('tsLeExp')?.value) || 1.0),
      Sd_m2: Math.max(1e-4, ((parseFloat(document.getElementById('tsSd')?.value) || 500) * nDrivers) / 10000.0),
      Pe: Math.max(10, (parseFloat(document.getElementById('tsPe')?.value) || 500) * nDrivers),
      Xmax_mm: Math.max(1.0, parseFloat(document.getElementById('tsXmax')?.value) || 10),
      QL: Math.max(3.0, parseFloat(document.getElementById('qlInput')?.value) || 7.0),
      nDrivers,
      dia: Math.max(4, parseFloat(document.getElementById('tsDia')?.value) || 12),
      portType: document.getElementById('portType')?.value || 'round'
    }) : null;
    if (optBp6) {
      Vr = optBp6.Vr;
      Vf = optBp6.Vb;
      FbVr = optBp6.FbVr;
      Fb = optBp6.Fb;
    } else {
      const qScaleBp6 = Math.max(0.60, Math.min(1.35, Math.pow(Qts / 0.36, 1.35)));
      const vasScaledBp6 = Vas * qScaleBp6;
      if (preset === 'bp6_ext') {
        Vr = Math.max(5.0, vasScaledBp6 * 1.15);
        Vf = Math.max(3.0, vasScaledBp6 * 0.52);
        FbVr = Math.max(18.0, Fs * 0.76);
        Fb = FbVr * 1.95;
      } else if (preset === 'bp6_spl') {
        Vr = Math.max(5.0, vasScaledBp6 * 0.65);
        Vf = Math.max(3.0, vasScaledBp6 * 0.34);
        FbVr = Math.max(20.0, Fs * 1.02);
        Fb = FbVr * 1.75;
      } else {
        Vr = Math.max(5.0, vasScaledBp6 * 0.88);
        Vf = Math.max(3.0, vasScaledBp6 * 0.44);
        FbVr = Math.max(18.0, Fs * 0.86);
        Fb = FbVr * 1.85;
      }
    }
  }

  const vrEl = document.getElementById('vrInput');
  const vbEl = document.getElementById('vbInput');
  const fbEl = document.getElementById('fbInput');
  const fbVrEl = document.getElementById('fbVrInput');
  if (vrEl) vrEl.value = (Math.round(Vr * 10) / 10).toFixed(1);
  if (vbEl) vbEl.value = (Math.round(Vf * 10) / 10).toFixed(1);
  if (fbEl) fbEl.value = (Math.round(Fb * 100) / 100).toFixed(2);
  syncSliderRange('vrRange', Vr, 5);
  syncSliderRange('vbRange', Vf, 5);
  syncSliderRange('fbRange', Fb, 15);
  if (FbVr !== null && fbVrEl) {
    fbVrEl.value = (Math.round(FbVr * 10) / 10).toFixed(1);
    syncSliderRange('fbVrRange', FbVr, 15);
  }
  isAutoTune = (boxType === 'bp4');
  recalculate();
  const ptSynth = document.getElementById('portType')?.value || 'round';
  const keepSlotSynth = (ptSynth === 'slot' || ptSynth === 'slot_wall');
  autoSizeBandPassPorts(boxType, true, !keepSlotSynth, keepSlotSynth);
  autofixWoodlockGeometry('síntese Band-Pass', { resetToMin: true });
  if (ptSynth === 'slot_wall' && typeof syncSlotWidthToBoxSpan === 'function' && syncSlotWidthToBoxSpan()) {
    recalculate();
    updateWoodlock();
  }
}
