// BFRD-01 — Planar Horn / Euclides — modelo TMM / ABCD 1D completo (Fase 5.5)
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
//        (radiação pura do duto, sem Qp artificial — mesma convenção 5.0/5.1/5.2).
//        • `square`: cone alimenta guia ABCD; duto traseiro irradia no plano da boca.
//        • `triangle` (Euclides): duto traseiro acopla na garganta do guia (z = 0).
//   C) Acoplamento eletromecânico em s = jω com jωLe; excursion_m RMS (|v|/ω).
//
// Referência: CONTRACT v1.0 §5.7. Independência: não importa src/.

'use strict';

const C = require('../consistency.js');
const { RMS_DISPLACEMENT } = require('../conventions.js');
const vented = require('./vented.js');

// Resolve inércia acústica do rear_vent aceitando sub-schema `port` cilíndrico
// ou `{ area, length, k_factor }` (duto retangular / triangular).
function resolveRearVent(vent, rho0, c0, Vr) {
  if (!vent || typeof vent !== 'object' || Object.keys(vent).length === 0) {
    return null;
  }
  if (vent.diameter && typeof vent.diameter.value === 'number') {
    const pm = vented.portMap(vent, rho0);
    const Fb = vented.calcFb(vent, Vr, rho0, c0);
    return { Sp: pm.Sp, Map: pm.Map, Fb, a_eq: Math.sqrt(pm.Sp / Math.PI) };
  }
  if (vent.area && typeof vent.area.value === 'number') {
    const Sp = vent.area.value;
    const L = (vent.length && typeof vent.length.value === 'number') ? vent.length.value : 0.05;
    const k = (typeof vent.k_factor === 'number') ? vent.k_factor : 0.732;
    const LpEff = L + k * Math.sqrt(Sp);
    const Map = (rho0 * LpEff) / Sp;
    const Cab = Vr / (rho0 * c0 * c0);
    const Fb = 1 / (2 * Math.PI * Math.sqrt(Map * Cab));
    return { Sp, Map, Fb, a_eq: Math.sqrt(Sp / Math.PI) };
  }
  return null;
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
  const style = (geometry.planar_style === 'triangle') ? 'triangle' : 'square';

  const vent = resolveRearVent(geometry.rear_vent, env.rho0, env.c0, Vr);
  const rearMode = (geometry.rear_mode === 'sealed' || !vent) ? 'sealed' : 'vented';

  const Ql = (geometry.Ql && typeof geometry.Ql.value === 'number')
    ? geometry.Ql.value : 7.0; // CONTRACT §5.7 (default)

  const Cab_ac = Vr / (env.rho0 * env.c0 * env.c0);
  const omegaCR = 2 * Math.PI * p.Fs * Math.sqrt(1 + derived.Vas / Vr);
  const Fb_rear = (rearMode === 'vented' && vent) ? vent.Fb : 0;
  const Rleak_ac = (rearMode === 'vented' && Fb_rear > 0)
    ? Ql / (2 * Math.PI * Fb_rear * Cab_ac)
    : Ql / (omegaCR * Cab_ac);

  const a_mouth = Math.sqrt(mouth / Math.PI);
  const rh = (geometry.hydraulic_radius && typeof geometry.hydraulic_radius.value === 'number')
    ? geometry.hydraulic_radius.value
    : Math.sqrt(St / Math.PI);
  const Z0 = (env.rho0 * env.c0) / St;
  const d_end = (8 / (3 * Math.PI)) * a_mouth;
  const L_eff = Lt + d_end;
  const f_qw = env.c0 / (4 * L_eff);
  const f_hw = env.c0 / (2 * L_eff);

  const nuAir = 1.516e-5;
  const thermoFactor = 1.4747; // 1 + (gamma - 1) / sqrt(Pr)
  const alpha_wall = (thermoFactor * Math.sqrt(nuAir / 2)) / (rh * env.c0);
  const Qt = (style === 'triangle') ? 24.0 : 20.0;

  return {
    Vr, St, throat, mouth, Lt, style, rearMode, vent,
    Ql, Cab_ac, Fb_rear, Rleak_ac,
    a_mouth, rh, Z0, d_end, L_eff, f_qw, f_hw,
    alpha_wall, Qt,
  };
}

// Resistência de radiação pura de duto circular/equivalente em 2π (ω²ρ/(2πc))
function rearVentRadiationR(f, vent, rho0, c0) {
  if (!vent) return 0;
  const w = 2 * Math.PI * f;
  return (rho0 * w * w) / (2 * Math.PI * c0);
}

// ─────────────────────────────────────────────────────────────────────────────
// Solução complexa em s = jω para uma frequência
// ─────────────────────────────────────────────────────────────────────────────
function solveAt(f_Hz, V, p, eff, env) {
  const w = 2 * Math.PI * f_Hz;
  const k = w / env.c0;
  const isSealedRear = (eff.rearMode === 'sealed');

  // 1. Câmara traseira (Cab + leak paralelo + duto se ventilada)
  const yCbRe = (Number.isFinite(eff.Rleak_ac) && eff.Rleak_ac > 0) ? (1 / eff.Rleak_ac) : 0;
  const yCbIm = w * eff.Cab_ac;

  let yPRe = 0, yPIm = 0, rap = 0;
  if (!isSealedRear && eff.vent) {
    rap = rearVentRadiationR(f_Hz, eff.vent, env.rho0, env.c0);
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

  // 2. Guia de onda frontal 1D (ABCD com perdas visco-térmicas + Qt)
  const alphaAtten = eff.alpha_wall * Math.sqrt(w) + k / (2 * eff.Qt);
  const aL = Math.min(20, alphaAtten * eff.Lt);
  const bL = k * eff.Lt;
  const chA = Math.cosh(aL), shA = Math.sinh(aL);
  const cosB = Math.cos(bL), sinB = Math.sin(bL);

  const aRe = chA * cosB, aIm = shA * sinB;
  const sRe = shA * cosB, sIm = chA * sinB;
  const bRe = eff.Z0 * sRe, bIm = eff.Z0 * sIm;
  const cRe = sRe / eff.Z0, cIm = sIm / eff.Z0;

  // 3. Impedância de radiação de boca em semi-espaço 2π (Beranek)
  const ka = k * eff.a_mouth;
  const ka2 = ka * ka;
  const zRadRe = eff.Z0 * (ka2 / (2 + ka2));
  const zRadIm = eff.Z0 * (((8 / (3 * Math.PI)) * ka) / (1 + 0.48 * ka2));

  const numTRe = (aRe * zRadRe - aIm * zRadIm) + bRe;
  const numTIm = (aRe * zRadIm + aIm * zRadRe) + bIm;
  const denTRe = (cRe * zRadRe - cIm * zRadIm) + aRe;
  const denTIm = (cRe * zRadIm + cIm * zRadRe) + aIm;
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
  } else if (eff.style === 'triangle') {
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
  const zeMag2 = zeRe * zeRe + zeIm * zeIm;

  // I = V/Ze; v = BL·I/Zm; x = v/(jω)
  const iRe = (V * zeRe) / zeMag2, iIm = -(V * zeIm) / zeMag2;
  const biRe = p.BL * iRe, biIm = p.BL * iIm;
  const vRe = (biRe * zmRe + biIm * zmIm) / zmMag2;
  const vIm = (biIm * zmRe - biRe * zmIm) / zmMag2;
  const xRe = vIm / w, xIm = -vRe / w;

  // Uc = Sd·v; U_out = r_out·Uc; U_mouth = r_mouth·Uc; U_port = r_port·Uc
  const ucRe = p.Sd * vRe, ucIm = p.Sd * vIm;
  const uOutRe = ucRe * rOutRe - ucIm * rOutIm;
  const uOutIm = ucRe * rOutIm + ucIm * rOutRe;
  const uMouthRe = ucRe * rMouthRe - ucIm * rMouthIm;
  const uMouthIm = ucRe * rMouthIm + ucIm * rMouthRe;
  const uPortRe = ucRe * rPortRe - ucIm * rPortIm;
  const uPortIm = ucRe * rPortIm + ucIm * rPortRe;

  // H_spl ∝ jω·U_out/V
  const hRe = (-w * uOutIm) / V, hIm = (w * uOutRe) / V;

  const uPortMag = Math.hypot(uPortRe, uPortIm);
  const airVel = (!isSealedRear && eff.vent && eff.vent.Sp > 0)
    ? (uPortMag / eff.vent.Sp) : 0;

  const pAcMouth = 0.5 * zRadRe * (uMouthRe * uMouthRe + uMouthIm * uMouthIm);
  const pAcPort = (!isSealedRear && eff.style === 'square')
    ? (0.5 * rap * uPortMag * uPortMag) : 0;

  return {
    Ze: { re: zeRe, im: zeIm },
    Zm: { re: zmRe, im: zmIm },
    x_m: Math.hypot(xRe, xIm),
    U_out: { re: uOutRe, im: uOutIm },
    H: { re: hRe, im: hIm },
    air_velocity_m_s: airVel,
    power_elec_w: (V * V * zeRe) / zeMag2,
    power_acoustic_w: pAcMouth + pAcPort,
  };
}

function calcGroupDelayMs(f_Hz, V, p, eff, env) {
  const df = f_Hz * 0.001;
  const ph = (f) => {
    const h = solveAt(f, V, p, eff, env).H;
    return Math.atan2(h.im, h.re);
  };
  let dph = ph(f_Hz + df) - ph(f_Hz - df);
  while (dph > Math.PI) dph -= 2 * Math.PI;
  while (dph < -Math.PI) dph += 2 * Math.PI;
  return -dph / (2 * Math.PI * 2 * df) * 1000;
}

function findImpedancePeaks(V, p, eff, env) {
  const peaks = [];
  const N = 600, a = Math.log10(5), b = Math.log10(1000);
  let prevM = null, prevF = 0, prevPrevM = null;
  for (let i = 0; i <= N; i++) {
    const f = Math.pow(10, a + (b - a) * i / N);
    const z = solveAt(f, V, p, eff, env).Ze;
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
// Simulação Planar Horn completa (Fase 5.5)
// ─────────────────────────────────────────────────────────────────────────────
function simulatePlanarHorn({ driver, environment, test_case, derived }) {
  const p = {
    Fs: driver.params.Fs.value, Re: driver.params.Re.value,
    Qes: driver.params.Qes.value, Qms: driver.params.Qms.value,
    Mms: driver.params.Mms.value, Sd: driver.params.Sd.value,
    Xmax: driver.params.Xmax.value, Le: driver.params.Le.value,
    BL: driver.params.BL.value,
    Cms: derived.Cms, Rms: derived.Rms,
  };
  const env = environment || C.REF_ENV;
  const eff = effectiveParams(p, derived, test_case._geometry, env);

  const grid = (test_case.frequency_grid.type === 'explicit')
    ? test_case.frequency_grid.points.map(x => x.value)
    : (function () {
        const g = test_case.frequency_grid;
        const n = g.points, a = Math.log10(g.start.value), b = Math.log10(g.stop.value);
        const out = new Array(n);
        for (let i = 0; i < n; i++) out[i] = Math.pow(10, a + (b - a) * i / (n - 1));
        return out;
      })();

  const V = test_case.excitation.value.value;
  const sRef = solveAt(1000, V, p, eff, env);
  const hRef = Math.hypot(sRef.H.re, sRef.H.im);

  const spl_rel_db = new Array(grid.length);
  const excursion_m = new Array(grid.length);
  const impedance = new Array(grid.length);
  const air_velocity_m_s = new Array(grid.length);
  const group_delay_ms = new Array(grid.length);
  const power_elec_w = new Array(grid.length);
  const power_acoustic_w = new Array(grid.length);

  for (let i = 0; i < grid.length; i++) {
    const f = grid[i];
    const s = solveAt(f, V, p, eff, env);
    spl_rel_db[i] = 20 * Math.log10(Math.hypot(s.H.re, s.H.im) / hRef);
    excursion_m[i] = s.x_m;
    impedance[i] = s.Ze;
    air_velocity_m_s[i] = s.air_velocity_m_s;
    power_elec_w[i] = s.power_elec_w;
    power_acoustic_w[i] = s.power_acoustic_w;
    group_delay_ms[i] = calcGroupDelayMs(f, V, p, eff, env);
  }

  const reference_points = {};
  for (const rf of test_case.reference_frequencies) {
    const f = rf.value;
    const s = solveAt(f, V, p, eff, env);
    reference_points[String(f)] = {
      spl_rel_db: 20 * Math.log10(Math.hypot(s.H.re, s.H.im) / hRef),
      excursion_m: s.x_m,
      excursion_kind: RMS_DISPLACEMENT,
      impedance: s.Ze,
      air_velocity_m_s: s.air_velocity_m_s,
    };
  }

  const resonances = [
    { freq: eff.f_qw, type: 'quarter_wave' },
    ...findImpedancePeaks(V, p, eff, env),
  ];
  if (eff.rearMode === 'vented' && eff.Fb_rear > 0) {
    resonances.push({ freq: eff.Fb_rear, type: 'port_fb_rear' });
  }
  resonances.sort((x, y) => x.freq - y.freq);

  return {
    results: {
      freq_hz: grid,
      spl_rel_db,
      spl_abs_db: spl_rel_db.slice(),
      excursion_m,
      excursion_kind: RMS_DISPLACEMENT,
      impedance,
      air_velocity_m_s,
      group_delay_ms,
      power_elec_w,
      power_acoustic_w,
      resonances_hz: resonances,
      reference_points,
    },
    messages: [],
  };
}

module.exports = Object.freeze({
  effectiveParams, solveAt, calcGroupDelayMs, findImpedancePeaks,
  simulatePlanarHorn,
});
