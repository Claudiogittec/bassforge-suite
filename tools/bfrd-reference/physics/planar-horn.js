// BFRD-01 — Planar Horn / Euclides — modelo TMM / ABCD 1D completo (Módulo 4)
//
// Distinção estrita (CONTRACT §5.7): Planar Horn / Euclides (guia de onda
// planar 1D com câmara traseira selada ou ventilada) NÃO é W-Horn (corneta
// dobrada com múltiplas dobras/câmaras). Quadrado (`square`) e Triângulo /
// Euclides (`triangle`) são modelados separadamente.
//
//   A) Guia de onda 1D ABCD com atenuação visco-térmica Kirchhoff-Benade +
//      perdas Qt (20 quadrado / 24 triângulo) e radiação de boca 2π (Beranek).
//   B) Câmara traseira:
//      - `sealed`: leak paralelo Rleak = Ql/(ω_cR·Cab), ω_cR = 2π·Fs·√(1+Vas/Vr).
//      - `vented`: leak paralelo Rleak = Ql/(ω_b·Cab) + Z_ap = Rap(ω) + jωMap
//        (radiação pura + viscosa opt-in `viscous_losses = true`, mesma
//        convenção do Módulo 3).
//        • `square`: cone alimenta guia ABCD; duto traseiro irradia no plano da boca.
//        • `triangle` (Euclides): duto traseiro acopla na garganta do guia (z = 0).
//   C) Acoplamento eletromecânico em s = jω com jωLe; excitação unificada via
//      excitation.js (voltage, power, current + Rg); velocidade RMS, deslocamento
//      RMS/pico e radiação compacta 2π a r = 1 m via quantities.js.
//
// Referência: CONTRACT v1.0 §5.7; v1.1 §13; v1.2 §14; v1.3 §15; v1.4 §16.
// Independência: não importa src/.

'use strict';

const C = require('../consistency.js');
const { RMS_DISPLACEMENT } = require('../conventions.js');
const excitation = require('../excitation.js');
const quantities = require('../quantities.js');
const vented = require('./vented.js');
const freeAir = require('./free-air.js');

// Resolve inércia acústica do rear_vent aceitando sub-schema `port` cilíndrico
// ou `{ area, length, k_factor }` (duto retangular / triangular).
function resolveRearVent(vent, rho0, c0, Vr) {
  if (!vent || typeof vent !== 'object' || Object.keys(vent).length === 0) {
    return null;
  }
  if (vent.diameter && typeof vent.diameter.value === 'number') {
    const pm = vented.portMap(vent, rho0);
    const Fb = vented.calcFb(vent, Vr, rho0, c0);
    return { Sp: pm.Sp, Map: pm.Map, Fb, a_eq: Math.sqrt(pm.Sp / Math.PI), portLike: pm };
  }
  if (vent.area && typeof vent.area.value === 'number') {
    const Sp = vent.area.value;
    const L = (vent.length && typeof vent.length.value === 'number') ? vent.length.value : 0.05;
    const k = (typeof vent.k_factor === 'number') ? vent.k_factor : 0.732;
    const LpEff = L + k * Math.sqrt(Sp);
    const Map = (rho0 * LpEff) / Sp;
    const Cab = Vr / (rho0 * c0 * c0);
    const Fb = 1 / (2 * Math.PI * Math.sqrt(Map * Cab));
    const a_eq = Math.sqrt(Sp / Math.PI);
    const portLike = { Sp, a_each: a_eq, Lp: L, viscous_losses: vent.viscous_losses === true };
    return { Sp, Map, Fb, a_eq, portLike };
  }
  return null;
}

// ─────────────────────────────────────────────────────────────────────────────
// Radiação de boca 2π (KB-05-EQ-005) — opt-in `geometry.planar_radiation = 'exact'`
// Default 'beranek' preserva curvas do contrato congelado (EQ-PLN-04).
// ─────────────────────────────────────────────────────────────────────────────
function planarBesselPQ(x, mu) {
  const inv = 1 / (8 * x);
  const inv2 = inv * inv;
  let pTerm = 1, P = 1;
  for (let m = 0; m < 14; m++) {
    const a = mu - Math.pow(4 * m + 1, 2);
    const b = mu - Math.pow(4 * m + 3, 2);
    const next = pTerm * (-inv2 * a * b) / ((2 * m + 1) * (2 * m + 2));
    if (m > 2 && Math.abs(next) > Math.abs(pTerm)) break;
    pTerm = next;
    P += pTerm;
    if (Math.abs(pTerm) <= 1e-17 * Math.abs(P)) break;
  }
  let qTerm = inv * (mu - 1), Q = qTerm;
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

function besselJ1(x) {
  const ax = Math.abs(x);
  if (ax === 0) return 0;
  if (ax <= 20) {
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
  const { P, Q } = planarBesselPQ(ax, 4);
  const chi = ax - 0.75 * Math.PI;
  const amp = Math.sqrt(2 / (Math.PI * ax));
  const v = amp * (Math.cos(chi) * P - Math.sin(chi) * Q);
  return x < 0 ? -v : v;
}

function besselY1Asym(x) {
  const { P, Q } = planarBesselPQ(x, 4);
  const chi = x - 0.75 * Math.PI;
  const amp = Math.sqrt(2 / (Math.PI * x));
  return amp * (Math.sin(chi) * P + Math.cos(chi) * Q);
}

function struveH1(x) {
  if (x <= 0) return 0;
  if (x <= 20) {
    const t0 = (2 * x * x) / (3 * Math.PI);
    let term = t0, sum = t0, maxAbs = Math.abs(t0);
    for (let m = 0; m < 300; m++) {
      term *= -(0.25 * x * x) / ((m + 1.5) * (m + 2.5));
      sum += term;
      if (Math.abs(term) > maxAbs) maxAbs = Math.abs(term);
      if (Math.abs(term) <= 1e-17 * maxAbs) break;
    }
    return sum;
  }
  let s = 1, term = 1;
  for (let k = 0; k < 40; k++) {
    const ratio = ((k + 0.5) * (0.5 - k) * 4) / (x * x);
    const next = term * ratio;
    if (k > 0 && Math.abs(next) > Math.abs(term)) break;
    term = next;
    s += term;
    if (Math.abs(term) <= 1e-17 * Math.abs(s)) break;
  }
  return besselY1Asym(x) + (2 / Math.PI) * s;
}

function planarRadiationImpedance(ka, radiationModel) {
  const k = Math.max(0, Number(ka) || 0);
  const ka2 = k * k;
  if (radiationModel === 'exact') {
    if (k < 0.01) {
      const rr = ka2 * (0.5 - ka2 * (1 / 12 - ka2 / 144));
      const xr = ((8 / (3 * Math.PI)) * k) * (1 - (4 / 15) * ka2 + (16 / 525) * ka2 * ka2);
      return { model: 'exact', rr, xr };
    }
    const x = 2 * k;
    return { model: 'exact', rr: 1 - (2 * besselJ1(x)) / x, xr: (2 * struveH1(x)) / x };
  }
  if (k === 0) return { model: 'beranek', rr: 0, xr: 0 };
  return {
    model: 'beranek',
    rr: ka2 / (2 + ka2),
    xr: ((8 / (3 * Math.PI)) * k) / (1 + 0.48 * ka2),
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Parâmetros efetivos do sistema Planar Horn
// ─────────────────────────────────────────────────────────────────────────────
function effectiveParams(p, derived, geometry, env) {
  const Vr = geometry.V_rear.value;
  const throat = geometry.throat_area.value;
  const mouth = geometry.mouth_area.value;
  const St = Math.sqrt(throat * mouth);
  const Lt = geometry.length.value;
  const style = (geometry.planar_style === 'triangle' || geometry.planar_style === 'round') ? geometry.planar_style : 'square';
  const flareType = (geometry.flare_type === 'exponential' || geometry.flare_type === 'conical') ? geometry.flare_type : 'constant';
  const radRaw = geometry.radiation_model !== undefined ? geometry.radiation_model : geometry.planar_radiation;
  const radiation = (radRaw === 'exact') ? 'exact' : 'beranek';

  const vent = resolveRearVent(geometry.rear_vent, env.rho0, env.c0, Vr);
  const rearMode = (geometry.rear_mode === 'sealed' || !vent) ? 'sealed' : 'vented';

  const Ql = (geometry.ql_mode === 'lossless' && geometry.ql_value === null)
    ? Infinity
    : (geometry.ql_mode === 'finite' && Number.isFinite(geometry.ql_value) && geometry.ql_value > 0)
      ? geometry.ql_value
      : ((geometry.Ql && typeof geometry.Ql.value === 'number' && Number.isFinite(geometry.Ql.value) && geometry.Ql.value > 0)
        ? geometry.Ql.value : 7.0); // CONTRACT §5.7 (default)

  const Cab_ac = Vr / (env.rho0 * env.c0 * env.c0);
  const omegaCR = 2 * Math.PI * p.Fs * Math.sqrt(1 + derived.Vas / Vr);
  const Fb_rear = (rearMode === 'vented' && vent) ? vent.Fb : 0;
  const Rleak_ac = !Number.isFinite(Ql)
    ? Infinity
    : ((rearMode === 'vented' && Fb_rear > 0)
      ? Ql / (2 * Math.PI * Fb_rear * Cab_ac)
      : Ql / (omegaCR * Cab_ac));

  const a_mouth = Math.sqrt(mouth / Math.PI);
  const rh = (geometry.hydraulic_radius && typeof geometry.hydraulic_radius.value === 'number')
    ? geometry.hydraulic_radius.value
    : Math.sqrt(St / Math.PI);
  const Z0 = (env.rho0 * env.c0) / St;
  const Z0_mouth = (env.rho0 * env.c0) / mouth;
  const d_end = (8 / (3 * Math.PI)) * a_mouth;
  const L_eff = Lt + d_end;
  const f_qw = env.c0 / (4 * L_eff);
  const f_hw = env.c0 / (2 * L_eff);

  const nuAir = 1.516e-5;
  const thermoFactor = 1.4747; // 1 + (gamma - 1) / sqrt(Pr)
  const alpha_wall = (thermoFactor * Math.sqrt(nuAir / 2)) / (rh * env.c0);
  const Qt = (style === 'triangle') ? 24.0 : 20.0;

  return {
    Vr, St, throat, mouth, Lt, style, flareType, rearMode, vent, radiation,
    Ql, Cab_ac, Fb_rear, Rleak_ac,
    a_mouth, rh, Z0, Z0_mouth, d_end, L_eff, f_qw, f_hw,
    alpha_wall, Qt,
  };
}

// Resistência de radiação de duto em 2π limitada pelo teto físico ρ0·c0/Sp
function rearVentRadiationR(f, vent, rho0, c0) {
  if (!vent) return 0;
  const w = 2 * Math.PI * f;
  const area = Math.max(1e-9, vent.Sp || (vent.portLike && vent.portLike.Sp) || 0.01);
  return Math.min((rho0 * w * w) / (2 * Math.PI * c0), (rho0 * c0) / area);
}

// Resistência viscosa opt-in do duto traseiro (mesma fórmula do Módulo 3).
function rearVentViscousR(f, vent, rho0) {
  if (!vent || !vent.portLike) return 0;
  return vented.portViscousResistance(f, vent.portLike, rho0);
}

// ─────────────────────────────────────────────────────────────────────────────
// Solução complexa em s = jω para uma frequência
// ─────────────────────────────────────────────────────────────────────────────
function solveAt(f_Hz, excOrV, p, eff, env) {
  const excNorm = vented.asExcNorm(excOrV);
  const w = 2 * Math.PI * f_Hz;
  const k = w / env.c0;
  const isSealedRear = (eff.rearMode === 'sealed');

  // 1. Câmara traseira (Cab + leak paralelo + duto se ventilada)
  const yCbRe = (Number.isFinite(eff.Rleak_ac) && eff.Rleak_ac > 0) ? (1 / eff.Rleak_ac) : 0;
  const yCbIm = w * eff.Cab_ac;

  let yPRe = 0, yPIm = 0, rap = 0, rapRad = 0, rapVisc = 0;
  if (!isSealedRear && eff.vent) {
    rapRad = rearVentRadiationR(f_Hz, eff.vent, env.rho0, env.c0);
    rapVisc = rearVentViscousR(f_Hz, eff.vent, env.rho0);
    rap = rapRad + rapVisc;
    const zPIm = w * eff.vent.Map;
    const zPMag2 = rap * rap + zPIm * zPIm;
    yPRe = rap / zPMag2;
    yPIm = -zPIm / zPMag2;
  }

  const yRRe = yCbRe + yPRe;
  const yRIm = yCbIm + yPIm;
  const yRMag2 = yRRe * yRRe + yRIm * yRIm;
  const zRRe = yRRe / yRMag2;
  const zRIm = -yRIm / yRMag2;

  // 2. Guia de onda frontal 1D (ABCD com perdas visco-térmicas + Qt; PAR-FOR-004: segmentação flare conical/exponential)
  let aRe = 1, aIm = 0, bRe = 0, bIm = 0, cRe = 0, cIm = 0, dRe = 1, dIm = 0;
  const hasFlare = eff.Lt > 0
    && eff.flareType !== 'constant'
    && Math.abs(eff.mouth - eff.throat) > 1e-9 * Math.max(eff.throat, eff.mouth);
  if (!hasFlare) {
    const alphaAtten = eff.alpha_wall * Math.sqrt(w) + k / (2 * eff.Qt);
    const aL = Math.min(20, alphaAtten * eff.Lt);
    const bL = k * eff.Lt;
    const chA = Math.cosh(aL), shA = Math.sinh(aL);
    const cosB = Math.cos(bL), sinB = Math.sin(bL);
    aRe = chA * cosB; aIm = shA * sinB;
    const sRe = shA * cosB, sIm = chA * sinB;
    bRe = eff.Z0 * sRe; bIm = eff.Z0 * sIm;
    cRe = sRe / eff.Z0; cIm = sIm / eff.Z0;
    dRe = aRe; dIm = aIm;
  } else {
    const M = 16;
    const dL = eff.Lt / M;
    const sqrtT = Math.sqrt(eff.throat);
    const sqrtM = Math.sqrt(eff.mouth);
    const ratioMT = eff.mouth / eff.throat;
    for (let i = 0; i < M; i++) {
      const x = (i + 0.5) / M;
      const Si = (eff.flareType === 'exponential')
        ? (eff.throat * Math.pow(ratioMT, x))
        : Math.pow(sqrtT + x * (sqrtM - sqrtT), 2);
      const Z0i = (env.rho0 * env.c0) / Si;
      const alphaWallI = eff.alpha_wall * Math.sqrt(eff.St / Si);
      const alphaI = alphaWallI * Math.sqrt(w) + k / (2 * eff.Qt);
      const aL = Math.min(20, alphaI * dL);
      const bL = k * dL;
      const chA = Math.cosh(aL), shA = Math.sinh(aL);
      const cosB = Math.cos(bL), sinB = Math.sin(bL);
      const saRe = chA * cosB, saIm = shA * sinB;
      const sRe = shA * cosB, sIm = chA * sinB;
      const sbRe = Z0i * sRe, sbIm = Z0i * sIm;
      const scRe = sRe / Z0i, scIm = sIm / Z0i;
      // Multiplicação complexa 2x2: T_next = T * T_seg (com D_seg = A_seg)
      const nARe = (aRe * saRe - aIm * saIm) + (bRe * scRe - bIm * scIm);
      const nAIm = (aRe * saIm + aIm * saRe) + (bRe * scIm + bIm * scRe);
      const nBRe = (aRe * sbRe - aIm * sbIm) + (bRe * saRe - bIm * saIm);
      const nBIm = (aRe * sbIm + aIm * sbRe) + (bRe * saIm + bIm * saRe);
      const nCRe = (cRe * saRe - cIm * saIm) + (dRe * scRe - dIm * scIm);
      const nCIm = (cRe * saIm + cIm * saRe) + (dRe * scIm + dIm * scRe);
      const nDRe = (cRe * sbRe - cIm * sbIm) + (dRe * saRe - dIm * saIm);
      const nDIm = (cRe * sbIm + cIm * sbRe) + (dRe * saIm + dIm * saRe);
      aRe = nARe; aIm = nAIm;
      bRe = nBRe; bIm = nBIm;
      cRe = nCRe; cIm = nCIm;
      dRe = nDRe; dIm = nDIm;
    }
  }

  // 3. Impedância de radiação de boca em semi-espaço 2π (usa Z0_mouth — PAR-FOR-004)
  //    Beranek (default, EQ-PLN-04) ou pistão exato Bessel/Struve (KB-05-EQ-005, opt-in)
  const ka = k * eff.a_mouth;
  const rad = planarRadiationImpedance(ka, eff.radiation);
  const zRadRe = eff.Z0_mouth * rad.rr;
  const zRadIm = eff.Z0_mouth * rad.xr;

  const numTRe = (aRe * zRadRe - aIm * zRadIm) + bRe;
  const numTIm = (aRe * zRadIm + aIm * zRadRe) + bIm;
  const denTRe = (cRe * zRadRe - cIm * zRadIm) + dRe;
  const denTIm = (cRe * zRadIm + cIm * zRadRe) + dIm;
  const denTMag2 = denTRe * denTRe + denTIm * denTIm;

  const zThRe = (numTRe * denTRe + numTIm * denTIm) / denTMag2;
  const zThIm = (numTIm * denTRe - numTRe * denTIm) / denTMag2;
  const tuRe = denTRe / denTMag2;
  const tuIm = -denTIm / denTMag2;

  // 4. Acoplamento da rede (Quadrado vs Triângulo / Euclides; selada vs ventilada)
  let zLoadRe, zLoadIm;
  let rMouthRe, rMouthIm;
  let rPortRe, rPortIm;
  let rOutRe, rOutIm;

  const zrCbRe = zRRe * yCbRe - zRIm * yCbIm;
  const zrCbIm = zRRe * yCbIm + zRIm * yCbRe;

  if (isSealedRear) {
    zLoadRe = zRRe + zThRe;
    zLoadIm = zRIm + zThIm;
    rPortRe = 0; rPortIm = 0;
    rMouthRe = tuRe; rMouthIm = tuIm;
    rOutRe = tuRe; rOutIm = tuIm;
  } else if (eff.style === 'triangle' || eff.style === 'round') {
    const yPZthRe = yPRe * zThRe - yPIm * zThIm;
    const yPZthIm = yPRe * zThIm + yPIm * zThRe;
    const dCoupRe = 1 + (zrCbRe * yPZthRe - zrCbIm * yPZthIm);
    const dCoupIm = zrCbRe * yPZthIm + zrCbIm * yPZthRe;
    const dCoupMag2 = dCoupRe * dCoupRe + dCoupIm * dCoupIm;

    const rU1Re = (zrCbRe * dCoupRe + zrCbIm * dCoupIm) / dCoupMag2;
    const rU1Im = (zrCbIm * dCoupRe - zrCbRe * dCoupIm) / dCoupMag2;

    const z1Re = rU1Re * zThRe - rU1Im * zThIm;
    const z1Im = rU1Re * zThIm + rU1Im * zThRe;
    zLoadRe = zRRe + (zrCbRe * z1Re - zrCbIm * z1Im);
    zLoadIm = zRIm + (zrCbRe * z1Im + zrCbIm * z1Re);

    rPortRe = rU1Re - 1;
    rPortIm = rU1Im;

    rMouthRe = tuRe * rU1Re - tuIm * rU1Im;
    rMouthIm = tuRe * rU1Im + tuIm * rU1Re;
    rOutRe = rMouthRe;
    rOutIm = rMouthIm;
  } else {
    // square: duto traseiro paralelo no plano da boca
    zLoadRe = zRRe + zThRe;
    zLoadIm = zRIm + zThIm;
    rPortRe = zrCbRe - 1;
    rPortIm = zrCbIm;
    rMouthRe = tuRe;
    rMouthIm = tuIm;
    rOutRe = tuRe + rPortRe;
    rOutIm = tuIm + rPortIm;
  }

  // 5. Carga mecânica e impedância elétrica (com jωLe)
  const Sd2 = p.Sd * p.Sd;
  const zmRe = p.Rms + Sd2 * zLoadRe;
  const zmIm = (w * p.Mms - 1 / (w * p.Cms)) + Sd2 * zLoadIm;
  const zmMag2 = zmRe * zmRe + zmIm * zmIm;
  const BL2 = p.BL * p.BL;

  const zeRe = p.Re + (BL2 * zmRe) / zmMag2;
  const zeIm = w * p.Le - (BL2 * zmIm) / zmMag2;
  const Ze = { re: zeRe, im: zeIm };

  // Excitação unificada via excitation.js:
  const exc = excitation.resolveExcitationAtFreq(excNorm, Ze, p.Re);
  const I = exc.I;

  // v = BL·I/Zm
  const biRe = p.BL * I.re, biIm = p.BL * I.im;
  const vRe = (biRe * zmRe + biIm * zmIm) / zmMag2;
  const vIm = (biIm * zmRe - biRe * zmIm) / zmMag2;
  const vMag = Math.hypot(vRe, vIm);

  const excursion_m = quantities.displacementRmsFromVelocity(vMag, f_Hz);
  const excursion_peak_m = quantities.displacementPeakFromRms(excursion_m);

  // Uc = Sd·v; U_out = r_out·Uc; U_mouth = r_mouth·Uc; U_port = r_port·Uc
  const ucRe = p.Sd * vRe, ucIm = p.Sd * vIm;
  const uOutRe = ucRe * rOutRe - ucIm * rOutIm;
  const uOutIm = ucRe * rOutIm + ucIm * rOutRe;
  const uMouthRe = ucRe * rMouthRe - ucIm * rMouthIm;
  const uMouthIm = ucRe * rMouthIm + ucIm * rMouthRe;
  const uPortRe = ucRe * rPortRe - ucIm * rPortIm;
  const uPortIm = ucRe * rPortIm + ucIm * rPortRe;
  const uOutMag = Math.hypot(uOutRe, uOutIm);
  const uPortMag = Math.hypot(uPortRe, uPortIm);

  // Pressão em campo distante hemisférico 2π (r = 1 m): p = j·(rho0·ω/(2πr))·U_out
  const k_p = (env.rho0 * w) / (2 * Math.PI * 1.0);
  const p_phasor = { re: -k_p * uOutIm, im: k_p * uOutRe };
  const spl_abs_db = quantities.splAbsCompact2Pi(uOutMag, f_Hz, env, 1.0);
  const power_acoustic_w = quantities.acousticPowerCompact2Pi(uOutMag, f_Hz, env);

  const airVel = (!isSealedRear && eff.vent && eff.vent.Sp > 0)
    ? (uPortMag / eff.vent.Sp) : null;

  return {
    Ze,
    Zm: { re: zmRe, im: zmIm },
    I,
    V_term: exc.V_term,
    V_compliance_rms: exc.V_compliance_rms,
    velocity_m_s: vMag,
    excursion_m,
    excursion_peak_m,
    x_m: excursion_m,
    U_mouth: { re: uMouthRe, im: uMouthIm },
    U_port: { re: uPortRe, im: uPortIm },
    U_out: { re: uOutRe, im: uOutIm },
    U_tot: { re: uOutRe, im: uOutIm },
    H: p_phasor,
    p_phasor,
    Rap_rear: rap,
    Rap_rad: rapRad,
    Rap_visc: rapVisc,
    air_velocity_m_s: airVel,
    spl_abs_db,
    power_elec_w: exc.P_elec_w,
    power_acoustic_w,
    diagnostics: exc.diagnostics,
  };
}

function calcGroupDelayMs(f_Hz, excOrV, p, eff, env) {
  const df = f_Hz * 0.001;
  const ph = (f) => {
    const h = solveAt(f, excOrV, p, eff, env).p_phasor;
    return Math.atan2(h.im, h.re);
  };
  let dph = ph(f_Hz + df) - ph(f_Hz - df);
  while (dph > Math.PI) dph -= 2 * Math.PI;
  while (dph < -Math.PI) dph += 2 * Math.PI;
  return -dph / (2 * Math.PI * 2 * df) * 1000;
}

function findImpedancePeaks(excOrV, p, eff, env) {
  const peaks = [];
  const N = 600, a = Math.log10(5), b = Math.log10(1000);
  let prevM = null, prevF = 0, prevPrevM = null;
  for (let i = 0; i <= N; i++) {
    const f = Math.pow(10, a + (b - a) * i / N);
    const z = solveAt(f, excOrV, p, eff, env).Ze;
    const m = Math.hypot(z.re, z.im);
    if (prevM !== null && prevPrevM !== null &&
        prevM > prevPrevM && prevM > m) {
      peaks.push({ freq: prevF, type: 'impedance_peak' });
    }
    prevPrevM = prevM; prevM = m; prevF = f;
  }
  return peaks;
}

// ─────────────────────────────────────────────────────────────────────────────
// Simulação Planar Horn completa (Módulo 4)
// ─────────────────────────────────────────────────────────────────────────────
function simulatePlanarHorn({ driver, environment, test_case, derived }) {
  const p = {
    ...freeAir.extractDriverParams(driver),
    Cms: derived.Cms,
    Rms: derived.Rms,
  };
  const env = environment || C.REF_ENV;
  const eff = effectiveParams(p, derived, test_case._geometry, env);
  const excNorm = excitation.normalizeExcitation(test_case.excitation);
  const grid = freeAir.buildGrid(test_case.frequency_grid);
  const airVelSupported = eff.rearMode === 'vented' && !!eff.vent && eff.vent.Sp > 0;

  const splAbsRef = quantities.splRefPassband2Pi(p, env, excNorm, 1.0);

  const spl_rel_db = new Array(grid.length);
  const spl_abs_db = new Array(grid.length);
  const excursion_m = new Array(grid.length);
  const excursion_peak_m = new Array(grid.length);
  const velocity_m_s = new Array(grid.length);
  const impedance = new Array(grid.length);
  const air_velocity_m_s = airVelSupported ? new Array(grid.length) : null;
  const group_delay_ms = new Array(grid.length);
  const power_elec_w = new Array(grid.length);
  const power_acoustic_w = new Array(grid.length);

  const diags = vented.collectDiagnostics();

  for (let i = 0; i < grid.length; i++) {
    const f = grid[i];
    const s = solveAt(f, excNorm, p, eff, env);
    spl_abs_db[i] = s.spl_abs_db;
    spl_rel_db[i] = quantities.splRelFromAbs(s.spl_abs_db, splAbsRef);
    excursion_m[i] = s.excursion_m;
    excursion_peak_m[i] = s.excursion_peak_m;
    velocity_m_s[i] = s.velocity_m_s;
    impedance[i] = s.Ze;
    if (airVelSupported) air_velocity_m_s[i] = s.air_velocity_m_s;
    power_elec_w[i] = s.power_elec_w;
    power_acoustic_w[i] = s.power_acoustic_w;
    group_delay_ms[i] = calcGroupDelayMs(f, excNorm, p, eff, env);
    diags.push(s.diagnostics);
  }

  if (!airVelSupported) {
    const unsupported = quantities.unsupportedOutput(
      'air_velocity_m_s',
      'planar_horn com câmara traseira selada não possui duto traseiro',
    );
    diags.push([unsupported.diagnostic]);
  }

  const reference_points = {};
  for (const rf of test_case.reference_frequencies) {
    const f = rf.value;
    const s = solveAt(f, excNorm, p, eff, env);
    reference_points[String(f)] = {
      spl_rel_db: quantities.splRelFromAbs(s.spl_abs_db, splAbsRef),
      spl_abs_db: s.spl_abs_db,
      excursion_m: s.excursion_m,
      excursion_peak_m: s.excursion_peak_m,
      velocity_m_s: s.velocity_m_s,
      excursion_kind: RMS_DISPLACEMENT,
      impedance: s.Ze,
      air_velocity_m_s: airVelSupported ? s.air_velocity_m_s : null,
      power_elec_w: s.power_elec_w,
      power_acoustic_w: s.power_acoustic_w,
    };
    diags.push(s.diagnostics);
  }

  const resonances = [
    { freq: eff.f_qw, type: 'quarter_wave' },
    ...findImpedancePeaks(excNorm, p, eff, env),
  ];
  if (eff.rearMode === 'vented' && eff.Fb_rear > 0) {
    resonances.push({ freq: eff.Fb_rear, type: 'port_fb_rear' });
  }
  resonances.sort((x, y) => x.freq - y.freq);

  return {
    results: {
      freq_hz: grid,
      spl_rel_db,
      spl_abs_db,
      excursion_m,
      excursion_peak_m,
      velocity_m_s,
      excursion_kind: RMS_DISPLACEMENT,
      impedance,
      air_velocity_m_s,
      group_delay_ms,
      power_elec_w,
      power_acoustic_w,
      resonances_hz: resonances,
      reference_points,
    },
    messages: diags.messages,
  };
}

module.exports = Object.freeze({
  resolveRearVent, rearVentRadiationR, rearVentViscousR,
  besselJ1, struveH1, planarRadiationImpedance,
  effectiveParams, solveAt, calcGroupDelayMs, findImpedancePeaks,
  simulatePlanarHorn,
});
