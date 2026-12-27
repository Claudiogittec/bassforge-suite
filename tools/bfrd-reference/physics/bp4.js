// BFRD-01 — Bandpass 4ª ordem (BP4) — modelo completo (Módulo 4)
//
// Escopo espelhado na Fase 5.0 vented (msg34 A/B), harmonizado no Módulo 4
// com as convenções dos Módulos 2/3 (CONTRACT §13–§16):
//   A) Matriz/circuito concentrado em s = jω sobre o sistema acoplado
//      cone–câmara traseira selada–câmara frontal dutada, sem copiar o
//      motor do index.html — a comparação numérica contra o app é o teste.
//   B) Perdas: radiação do duto Rap_rad(ω) + viscosa opt-in Rap_visc(ω)
//      (`port.viscous_losses = true`, padrão `false`) + vazamento Ql das
//      câmaras. DIVERGÊNCIA SISTEMÁTICA REGISTRADA vs index.html: o motor
//      BP do app usa Rapf = ωb·Map/Qp com Qp=60 fixo (≈314 Pa·s/m³ @Fb na
//      geometria Ø80 de referência), enquanto aqui Rap(ω) é a resistência
//      de radiação pura (≈82 Pa·s/m³ @Fb). O Δ resultante concentra-se perto
//      de Fb (altura do pico de banda / velocidade no duto) e é quantificado
//      nos testes com tolerâncias declaradas — não absorvido em silêncio.
//
// Equações (analogia mecânica; v = velocidade do cone, frente positiva):
//   Traseira selada:  Yr = 1/Rleak_r + jω·Cab_r,  Zr = 1/Yr
//     Cab_r  = V_rear/(rho0·c0²)              [acústica, m³/Pa]
//     Rleak_r = Ql/(ωcR·Cab_r), ωcR = 2π·Fs·√(1+Vas/V_rear)  (ressonância
//     do sistema selado traseiro — mesma convenção Gar do motor BP do app;
//     Ql default 7, CONTRACT §5.5)
//   Frontal dutada:  Yf = 1/Rleak_f + jω·Cab_f + 1/Zap_f,  Zf = 1/Yf
//     Cab_f  = V_front/(rho0·c0²)
//     Zap_f  = Rap(ω) + jω·Map_f   (Map_f/Rap de physics/vented.js)
//     Rleak_f = Ql/(ωb·Cab_f), ωb = 2π·Fb calculado (Helmholtz Map_f·Cab_f)
//   Carga mecânica:  Zm = Rms + j(ω·Mms − 1/(ω·Cms)) + Sd²·(Zr + Zf)
//   Ze = Re + jω·Le + BL²/Zm
//   Excitação unificada via excitation.js (voltage, power, current + Rg)
//   v = BL·I/Zm; x_rms = |v|/ω; x_peak = √2·x_rms
//   p_f = Sd·v·Zf (pressão da câmara frontal); U_port = p_f/Zap_f
//   ÚNICA radiação externa é o duto frontal (a traseira é selada):
//     SPL_abs e P_ac pelo modelo compacto hemisférico 2π a r = 1 m (quantities.js)
//   SPL_rel = SPL_abs(f) − SPL_abs(1000 Hz)
//
// Fb calculado (Map_f·Cab_f) prevalece sobre geometry.Fb nominal
// (precedente msg34/errata v1.0.1 §11: a fórmula prevalece).
//
// Limites analíticos (testados em tests/bfrd-reference-solver.test.js):
//   V_rear → ∞ ⇒ Zr → 0 ⇒ vented com Vb = V_front (mesmo |Ze|/excursão/vel. duto;
//                 o SPL difere porque o vented soma a radiação do cone)
//   Sp → 0     ⇒ frontal selada ⇒ sealed com Veq = Vr·Vf/(Vr+Vf)
//                 (compliâncias traseira+frontal em série p/ o cone)
//
// Referência: CONTRACT v1.0 §5.5; v1.1 §13; v1.2 §14; v1.3 §15; v1.4 §16.
// SPEC v1.0.1 §3.2. Independência: não importa src/.

'use strict';

const C = require('../consistency.js');
const { RMS_DISPLACEMENT } = require('../conventions.js');
const excitation = require('../excitation.js');
const quantities = require('../quantities.js');
const vented = require('./vented.js');
const freeAir = require('./free-air.js');

const portMap = vented.portMap;
const calcFb = vented.calcFb;
const portRadiationResistance = vented.portRadiationResistance;
const portViscousResistance = vented.portViscousResistance;
const asExcNorm = vented.asExcNorm;

// ─────────────────────────────────────────────────────────────────────────────
// Parâmetros efetivos do sistema bp4
// ─────────────────────────────────────────────────────────────────────────────
function effectiveParams(p, derived, geometry, env) {
  const Vr = geometry.V_rear.value;
  const Vf = geometry.V_front.value;
  const Cab_r_ac = Vr / (env.rho0 * env.c0 * env.c0); // m³/Pa
  const Cab_f_ac = Vf / (env.rho0 * env.c0 * env.c0); // m³/Pa
  const port = portMap(geometry.port, env.rho0);
  const Fb = calcFb(geometry.port, Vf, env.rho0, env.c0);
  const Ql = (geometry.ql_mode === 'lossless' && geometry.ql_value === null)
    ? Infinity
    : (geometry.ql_mode === 'finite' && Number.isFinite(geometry.ql_value) && geometry.ql_value > 0)
      ? geometry.ql_value
      : ((geometry.Ql && typeof geometry.Ql.value === 'number' && Number.isFinite(geometry.Ql.value) && geometry.Ql.value > 0)
        ? geometry.Ql.value : 7.0); // CONTRACT §5.5 (default)
  const fcR = p.Fs * Math.sqrt(1 + derived.Vas / Vr); // ressonância traseira selada
  const Rleak_r_ac = Number.isFinite(Ql) ? (Ql / (2 * Math.PI * fcR * Cab_r_ac)) : Infinity; // paralelo, em ωcR
  const Rleak_f_ac = Number.isFinite(Ql) ? (Ql / (2 * Math.PI * Fb * Cab_f_ac)) : Infinity;  // paralelo, em ωb
  return {
    Vr, Vf,
    Cab_r_ac, Cab_f_ac,
    port,
    Fb, fcR,
    Ql,
    Rleak_r_ac, Rleak_f_ac,
    alphaR: derived.Vas / Vr,
    alphaF: derived.Vas / Vf,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Solução complexa em s = jω para uma frequência
// ─────────────────────────────────────────────────────────────────────────────
function solveAt(f_Hz, excOrV, p, eff, env) {
  const excNorm = asExcNorm(excOrV);
  const w = 2 * Math.PI * f_Hz;
  const Rap_rad = portRadiationResistance(f_Hz, eff.port, env.rho0, env.c0);
  const Rap_visc = portViscousResistance(f_Hz, eff.port, env.rho0);
  const Rap = Rap_rad + Rap_visc;
  // Zap_f = Rap + jω·Map ; 1/Zap:
  const zapRe = Rap, zapIm = w * eff.port.Map;
  const zapMag2 = zapRe * zapRe + zapIm * zapIm;
  const yPortRe = zapRe / zapMag2, yPortIm = -zapIm / zapMag2;
  // Yf = 1/Rleak_f + jω·Cab_f + 1/Zap ; Zf = 1/Yf
  const yfRe = 1 / eff.Rleak_f_ac + yPortRe;
  const yfIm = w * eff.Cab_f_ac + yPortIm;
  const yfMag2 = yfRe * yfRe + yfIm * yfIm;
  const zfRe = yfRe / yfMag2, zfIm = -yfIm / yfMag2;
  // Yr = 1/Rleak_r + jω·Cab_r ; Zr = 1/Yr
  const yrRe = 1 / eff.Rleak_r_ac;
  const yrIm = w * eff.Cab_r_ac;
  const yrMag2 = yrRe * yrRe + yrIm * yrIm;
  const zrRe = yrRe / yrMag2, zrIm = -yrIm / yrMag2;
  // Carga mecânica Sd²·(Zr + Zf):
  const Sd2 = p.Sd * p.Sd;
  const loadRe = Sd2 * (zrRe + zfRe);
  const loadIm = Sd2 * (zrIm + zfIm);
  // Zm total:
  const zmRe = p.Rms + loadRe;
  const zmIm = (w * p.Mms - 1 / (w * p.Cms)) + loadIm;
  const zmMag2 = zmRe * zmRe + zmIm * zmIm;
  const BL2 = p.BL * p.BL;
  // Ze = Re + jωLe + BL²/Zm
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

  // Uc = Sd·v (p/ dentro da câmara frontal); p_f = Uc·Zf; U_port = p_f/Zap
  const ucRe = p.Sd * vRe, ucIm = p.Sd * vIm;
  const pfRe = ucRe * zfRe - ucIm * zfIm;
  const pfIm = ucRe * zfIm + ucIm * zfRe;
  const upRe = (pfRe * zapRe + pfIm * zapIm) / zapMag2;
  const upIm = (pfIm * zapRe - pfRe * zapIm) / zapMag2;
  const uOutMag = Math.hypot(upRe, upIm);

  // Pressão em campo distante hemisférico 2π (r = 1 m): p = j·(rho0·ω/(2πr))·U_port
  const k_p = (env.rho0 * w) / (2 * Math.PI * 1.0);
  const p_phasor = { re: -k_p * upIm, im: k_p * upRe };
  const spl_abs_db = quantities.splAbsCompact2Pi(uOutMag, f_Hz, env, 1.0);
  const power_acoustic_w = quantities.acousticPowerCompact2Pi(uOutMag, f_Hz, env);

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
    U_cone: { re: ucRe, im: ucIm },
    U_port: { re: upRe, im: upIm },
    U_tot: { re: upRe, im: upIm },
    H: p_phasor,
    p_phasor,
    Rap,
    Rap_rad,
    Rap_visc,
    air_velocity_m_s: uOutMag / eff.port.Sp,
    spl_abs_db,
    power_elec_w: exc.P_elec_w,
    power_acoustic_w,
    diagnostics: exc.diagnostics,
  };
}

function calcZe(f_Hz, excOrV, p, eff, env) {
  return solveAt(f_Hz, excOrV, p, eff, env).Ze;
}

function calcSplRel(f_Hz, f_ref_Hz, excOrV, p, eff, env) {
  const sF = solveAt(f_Hz, excOrV, p, eff, env);
  const sRef = solveAt(f_ref_Hz, excOrV, p, eff, env);
  return quantities.splRelFromAbs(sF.spl_abs_db, sRef.spl_abs_db);
}

function calcExcursion(f_Hz, excOrV, p, eff, env) {
  return solveAt(f_Hz, excOrV, p, eff, env).excursion_m;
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

// Picos locais de |Ze| em varredura log (bp4: dois picos, vale na banda).
function findImpedancePeaks(excOrV, p, eff, env) {
  const peaks = [];
  const N = 400, a = Math.log10(5), b = Math.log10(500);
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
// Simulação bp4 completa (Módulo 4)
// ─────────────────────────────────────────────────────────────────────────────
function simulateBp4({ driver, environment, test_case, derived }) {
  const p = {
    ...freeAir.extractDriverParams(driver),
    Cms: derived.Cms,
    Rms: derived.Rms,
  };
  const env = environment || C.REF_ENV;
  const eff = effectiveParams(p, derived, test_case._geometry, env);
  const excNorm = excitation.normalizeExcitation(test_case.excitation);
  const grid = freeAir.buildGrid(test_case.frequency_grid);

  const fRef = 1000;
  const splAbsRef = solveAt(fRef, excNorm, p, eff, env).spl_abs_db;

  const spl_rel_db = new Array(grid.length);
  const spl_abs_db = new Array(grid.length);
  const excursion_m = new Array(grid.length);
  const excursion_peak_m = new Array(grid.length);
  const velocity_m_s = new Array(grid.length);
  const impedance = new Array(grid.length);
  const air_velocity_m_s = new Array(grid.length);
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
    air_velocity_m_s[i] = s.air_velocity_m_s;
    power_elec_w[i] = s.power_elec_w;
    power_acoustic_w[i] = s.power_acoustic_w;
    group_delay_ms[i] = calcGroupDelayMs(f, excNorm, p, eff, env);
    diags.push(s.diagnostics);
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
      air_velocity_m_s: s.air_velocity_m_s,
      power_elec_w: s.power_elec_w,
      power_acoustic_w: s.power_acoustic_w,
    };
    diags.push(s.diagnostics);
  }

  const resonances = [
    { freq: eff.Fb, type: 'port_fb' },
    ...findImpedancePeaks(excNorm, p, eff, env),
  ].sort((x, y) => x.freq - y.freq);

  return {
    results: {
      freq_hz: grid,
      spl_rel_db,
      spl_abs_db,
      excursion_m,
      excursion_peak_m,
      velocity_m_s,
      impedance,
      air_velocity_m_s,
      group_delay_ms,
      power_elec_w,
      power_acoustic_w,
      excursion_kind: RMS_DISPLACEMENT,
      resonances_hz: resonances,
      reference_points,
    },
    messages: diags.messages,
  };
}

module.exports = Object.freeze({
  portMap, calcFb, portRadiationResistance, portViscousResistance, effectiveParams,
  solveAt, calcZe, calcSplRel, calcExcursion, calcGroupDelayMs,
  findImpedancePeaks, simulateBp4,
});
