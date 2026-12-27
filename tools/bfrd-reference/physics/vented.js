// BFRD-01 — Bass-reflex (dutada) — modelo completo de ordem 4 (Módulo 3)
//
// Circuito eletromecânico-acústico acoplado cone–caixa–duto em s = jω:
//   Zap   = Rap(ω) + jω·Map
//           Rap(ω) = Rap_rad(ω) + Rap_visc(ω)
//           Map = rho0·Lp_eff/Sp_total,  Lp_eff = Lp + k·sqrt(Sp_um)
//           Rap_rad = min(rho0·w² / (2π·c0), rho0·c0 / Sp_total), w = 2π·f
//           Rap_visc = sqrt(2·rho0·mu·ω)·(Lp + 2a) / (Sp_total·a)
//   Ybox  = 1/Rleak + jω·Cab_ac + 1/Zap        [admitância acústica, (m³/s)/Pa]
//           Cab_ac = Vb/(rho0·c0²)            [m³/Pa]
//           Rleak  = Ql/(ω_b·Cab_ac),  ω_b = 2π·Fb calculado (CONTRACT §5.4)
//   Zm    = Rms + j(ω·Mms − 1/(ω·Cms)) + Sd²/Ybox   [impedância mecânica total]
//   Ze    = Re + jω·Le + BL²/Zm
//   I(ω)  resolvido via excitation.js (voltage, power, current + Rg)
//   v     = BL·I/Zm ; x_rms = |v|/ω ; x_peak = sqrt(2)·x_rms
//   p_b   = −Sd·v/Ybox ; U_port = p_b/Zap ; U_cone = Sd·v ; U_tot = U_cone + U_port
//   SPL_abs e P_ac pelo modelo compacto hemisférico 2π a r = 1 m (quantities.js).
//
// Referência: CONTRACT v1.0 §5.4, v1.1 §13, v1.3 §15; SPEC v1.0.1 §3.2.
// Independência: não importa src/.

'use strict';

const C = require('../consistency.js');
const { RMS_DISPLACEMENT } = require('../conventions.js');
const excitation = require('../excitation.js');
const quantities = require('../quantities.js');
const freeAir = require('./free-air.js');

const MU_AIR_20C = 1.82e-5; // Pa·s (viscosidade dinâmica do ar a 20 °C)

// ─────────────────────────────────────────────────────────────────────────────
// Geometria do duto: área total, inertância acústica e raio por duto
// ─────────────────────────────────────────────────────────────────────────────
function portMap(port, rho0) {
  const count = (port && Number.isInteger(port.count) && port.count > 0)
    ? port.count : 1;
  const dEach = port.diameter.value;
  const SpEach = Math.PI * Math.pow(dEach / 2, 2); // m² por duto
  const Sp = SpEach * count; // m² total (dutos idênticos em paralelo)
  const Lp = port.length.value;
  const k = port.k_factor;
  const Lp_eff = Lp + k * Math.sqrt(SpEach);
  const Map = (rho0 * Lp_eff) / Sp; // kg/m⁴
  const viscous_losses = Boolean(port && port.viscous_losses === true);
  return { Sp, SpEach, count, Lp, Lp_eff, Map, a_each: dEach / 2, viscous_losses };
}

function calcFb(port, Vb_m3, rho0, c0 /* , Sd_m2 — não usado: Helmholtz é acústico */) {
  const { Map } = portMap(port, rho0);
  const Cab_ac = Vb_m3 / (rho0 * c0 * c0);
  return 1 / (2 * Math.PI * Math.sqrt(Map * Cab_ac));
}

// Resistência de radiação acústica do conjunto de dutos em 2π (teto rho0·c0/Sp_total):
//   Rap_rad = min(rho0·w² / (2π·c0), rho0·c0 / Sp_total)
function portRadiationResistance(f_Hz, port, rho0, c0) {
  const w = 2 * Math.PI * f_Hz;
  return Math.min((rho0 * w * w) / (2 * Math.PI * c0), (rho0 * c0) / Math.max(1e-9, port.Sp));
}

// Resistência viscosa de camada-limite em duto cilíndrico (Rayleigh/Beranek/Keefe):
//   Rap_visc = sqrt(2·rho0·mu·ω)·(Lp + 2a) / (Sp_total·a)
function portViscousResistance(f_Hz, port, rho0) {
  if (!port.viscous_losses) return 0;
  const w = 2 * Math.PI * f_Hz;
  return (Math.sqrt(2 * rho0 * MU_AIR_20C * w) * (port.Lp + 2 * port.a_each)) / (port.Sp * port.a_each);
}

// ─────────────────────────────────────────────────────────────────────────────
// Parâmetros efetivos do sistema vented
// ─────────────────────────────────────────────────────────────────────────────
function effectiveParams(p, derived, geometry, env) {
  const Vb = geometry.Vb.value;
  const Cab_ac = Vb / (env.rho0 * env.c0 * env.c0); // m³/Pa (acústica)
  const Cab_mech = Cab_ac * p.Sd * p.Sd; // m/N (vista pelo cone; p/ relatório)
  const port = portMap(geometry.port, env.rho0);
  const Fb = calcFb(geometry.port, Vb, env.rho0, env.c0);
  const Ql = (geometry.ql_mode === 'lossless' && geometry.ql_value === null)
    ? Infinity
    : (geometry.ql_mode === 'finite' && Number.isFinite(geometry.ql_value) && geometry.ql_value > 0)
      ? geometry.ql_value
      : ((geometry.Ql && typeof geometry.Ql.value === 'number' && Number.isFinite(geometry.Ql.value) && geometry.Ql.value > 0)
        ? geometry.Ql.value : 7.0); // CONTRACT §5.4 (default)
  const Rleak_ac = Number.isFinite(Ql) ? (Ql / (2 * Math.PI * Fb * Cab_ac)) : Infinity; // Pa·s/m³ (paralelo)
  return {
    Cab_ac,
    Cab_mech,
    Cab: Cab_mech,
    Vb,
    port,
    Fb,
    Ql,
    Rleak_ac,
    alpha: derived.Vas / Vb,
  };
}

function asExcNorm(excOrV) {
  if (typeof excOrV === 'number') {
    return excitation.normalizeExcitation({
      type: 'voltage',
      value: { value: excOrV, unit: 'V' },
    });
  }
  if (!excOrV || typeof excOrV !== 'object' || !excOrV.type) {
    return excitation.normalizeExcitation(excOrV);
  }
  if (excOrV.value && typeof excOrV.value === 'object' && 'value' in excOrV.value) {
    return excitation.normalizeExcitation(excOrV);
  }
  return excOrV;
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

  // Zap = Rap + jω·Map ; 1/Zap:
  const zapRe = Rap;
  const zapIm = w * eff.port.Map;
  const zapMag2 = zapRe * zapRe + zapIm * zapIm;
  const yPortRe = zapRe / zapMag2;
  const yPortIm = -zapIm / zapMag2;

  // Ybox = 1/Rleak + jω·Cab_ac + 1/Zap
  const yRe = 1 / eff.Rleak_ac + yPortRe;
  const yIm = w * eff.Cab_ac + yPortIm;
  const yMag2 = yRe * yRe + yIm * yIm;

  // Carga mecânica Sd²/Ybox:
  const Sd2 = p.Sd * p.Sd;
  const loadRe = (Sd2 * yRe) / yMag2;
  const loadIm = -(Sd2 * yIm) / yMag2;

  // Zm total:
  const zmRe = p.Rms + loadRe;
  const zmIm = (w * p.Mms - 1 / (w * p.Cms)) + loadIm;
  const zmMag2 = zmRe * zmRe + zmIm * zmIm;
  const BL2 = p.BL * p.BL;

  // Ze = Re + jωLe + BL²/Zm
  const Ze = {
    re: p.Re + (BL2 * zmRe) / zmMag2,
    im: w * p.Le - (BL2 * zmIm) / zmMag2,
  };

  // Excitação unificada via excitation.js:
  const exc = excitation.resolveExcitationAtFreq(excNorm, Ze, p.Re);
  const I = exc.I;

  // v = BL·I/Zm
  const biRe = p.BL * I.re;
  const biIm = p.BL * I.im;
  const vRe = (biRe * zmRe + biIm * zmIm) / zmMag2;
  const vIm = (biIm * zmRe - biRe * zmIm) / zmMag2;
  const vMag = Math.hypot(vRe, vIm);

  const excursion_m = quantities.displacementRmsFromVelocity(vMag, f_Hz);
  const excursion_peak_m = quantities.displacementPeakFromRms(excursion_m);

  // p_b = −Sd·v/Ybox ; U_port = p_b/Zap ; U_cone = Sd·v ; U_tot = U_cone + U_port
  const svRe = p.Sd * vRe;
  const svIm = p.Sd * vIm;
  const pbRe = -(svRe * yRe + svIm * yIm) / yMag2;
  const pbIm = -(svIm * yRe - svRe * yIm) / yMag2;
  const upRe = (pbRe * zapRe + pbIm * zapIm) / zapMag2;
  const upIm = (pbIm * zapRe - pbRe * zapIm) / zapMag2;
  const utRe = svRe + upRe;
  const utIm = svIm + upIm;
  const uTotMag = Math.hypot(utRe, utIm);

  // Pressão acústica em campo distante hemisférico 2π (r = 1 m): p = j·(rho0·ω/(2π·r))·U_tot
  const k_p = (env.rho0 * w) / (2 * Math.PI * 1.0);
  const p_phasor = { re: -k_p * utIm, im: k_p * utRe };
  const spl_abs_db = quantities.splAbsCompact2Pi(uTotMag, f_Hz, env, 1.0);
  const power_acoustic_w = quantities.acousticPowerCompact2Pi(uTotMag, f_Hz, env);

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
    U_cone: { re: svRe, im: svIm },
    U_port: { re: upRe, im: upIm },
    U_tot: { re: utRe, im: utIm },
    H: p_phasor,
    p_phasor,
    Rap,
    Rap_rad,
    Rap_visc,
    air_velocity_m_s: Math.hypot(upRe, upIm) / eff.port.Sp,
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

// Picos locais de |Ze| em varredura log (em vented há dois, com vale ~Fb).
function findImpedancePeaks(excOrV, p, eff, env) {
  const peaks = [];
  const N = 400;
  const a = Math.log10(5);
  const b = Math.log10(500);
  let prevM = null, prevF = 0, prevPrevM = null;
  for (let i = 0; i <= N; i++) {
    const f = Math.pow(10, a + (b - a) * i / N);
    const z = solveAt(f, excOrV, p, eff, env).Ze;
    const m = Math.hypot(z.re, z.im);
    if (prevM !== null && prevPrevM !== null &&
        prevM > prevPrevM && prevM > m) {
      peaks.push({ freq: prevF, type: 'impedance_peak' });
    }
    prevPrevM = prevM;
    prevM = m;
    prevF = f;
  }
  return peaks;
}

// ─────────────────────────────────────────────────────────────────────────────
// Simulação vented completa (Módulo 3)
// ─────────────────────────────────────────────────────────────────────────────
function simulateVented({ driver, environment, test_case, derived }) {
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

  const seenDiagCodes = new Set();
  const messages = [];
  const pushUniqueDiags = (diags) => {
    for (const d of diags) {
      const key = `${d.code}:${d.field || ''}`;
      if (!seenDiagCodes.has(key)) {
        seenDiagCodes.add(key);
        messages.push(d);
      }
    }
  };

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
    pushUniqueDiags(s.diagnostics);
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
    pushUniqueDiags(s.diagnostics);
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
    messages,
  };
}

function collectDiagnostics() {
  const seen = new Set();
  const messages = [];
  return {
    push(diags) {
      for (const d of diags || []) {
        const key = `${d.code}:${d.field || ''}`;
        if (!seen.has(key)) {
          seen.add(key);
          messages.push(d);
        }
      }
    },
    messages,
  };
}

module.exports = Object.freeze({
  MU_AIR_20C,
  portMap,
  calcFb,
  portRadiationResistance,
  portViscousResistance,
  effectiveParams,
  asExcNorm,
  collectDiagnostics,
  solveAt,
  calcZe,
  calcSplRel,
  calcExcursion,
  calcGroupDelayMs,
  findImpedancePeaks,
  simulateVented,
});
