// BFRD-01 — Caixa selada — Circuito Eletromecânico Completo
//
// Módulo 2: driver em caixa selada, sem duto.
// A rigidez acústica da caixa soma-se em série à Cms do driver:
//   Cab = Vb / (rho0·c0²·Sd²)  →  Cms_total = Cms·Cab/(Cms+Cab)
// Perdas Ql opcionais somadas ao Rms efetivo (Rloss = 1/(ω_Fs·Cab·Ql)).
//
// Referência: CONTRACT v1.0 §5.3, v1.1 §13, v1.2 §14; SPEC v1.0.1 §3.2
// Independência: não importa src/.

'use strict';

const C = require('../consistency.js');
const freeAir = require('./free-air.js');

function boxCompliance(Vb_m3, rho0, c0, Sd_m2) {
  // Cab = Vb / (rho0 · c0² · Sd²)   [m/N]
  return Vb_m3 / (rho0 * c0 * c0 * Sd_m2 * Sd_m2);
}

function effectiveParams(p, derived, geometry, env) {
  const Vb = geometry.Vb.value;
  const Cab = boxCompliance(Vb, env.rho0, env.c0, p.Sd);
  // Cms_total em série: 1/Cms_tot = 1/Cms + 1/Cab
  const Cms_tot = (derived.Cms * Cab) / (derived.Cms + Cab);
  const isLossless = (geometry.ql_mode === 'lossless' && geometry.ql_value === null)
    || (geometry.Ql && geometry.Ql.value === Infinity);
  const Ql = isLossless
    ? Infinity
    : (geometry.ql_mode === 'finite' && Number.isFinite(geometry.ql_value) && geometry.ql_value > 0)
      ? geometry.ql_value
      : ((geometry.Ql && typeof geometry.Ql.value === 'number' && Number.isFinite(geometry.Ql.value) && geometry.Ql.value > 0)
        ? geometry.Ql.value : 7.0);
  // PAR-FOR-006 (v2.0): vazamento Ql como admitância acústica PARALELA ancorada em Fc,
  // harmonizada com physics/vented.js, physics/bp4.js e o motor principal (PAR-FOR-005).
  //   Cab_ac = Vb / (rho0 · c0²)
  //   Gleak  = (ωc · Cab_ac) / Ql   (0 se lossless)
  //   Zm_box(jω) = Sd² / (Gleak + jω · Cab_ac)
  const Cab_ac = Vb / (env.rho0 * env.c0 * env.c0);
  const Fs_sys = p.Fs * Math.sqrt(derived.Cms / Cms_tot);
  const wFc = 2 * Math.PI * Fs_sys;
  const Gleak = isLossless ? 0 : ((wFc * Cab_ac) / Ql);
  const Sd2 = p.Sd * p.Sd;
  const boxImpedance = (w) => {
    const yRe = Gleak;
    const yIm = w * Cab_ac;
    const yMag2 = yRe * yRe + yIm * yIm;
    return {
      re: (Sd2 * yRe) / yMag2,
      im: -(Sd2 * yIm) / yMag2,
    };
  };

  // Mantém Rms_eff/Qms_sys/Qts_sys informativos no limite lossless (convenção mecânica)
  const Rms_eff = derived.Rms;
  const Qms_sys = (2 * Math.PI * Fs_sys * p.Mms) / Rms_eff;
  const Qes_sys = (2 * Math.PI * Fs_sys * p.Mms * p.Re) / (derived.BL * derived.BL);
  const Qts_sys = (Qes_sys * Qms_sys) / (Qes_sys + Qms_sys);
  return {
    Cms: derived.Cms,
    Rms: Rms_eff,
    Cms_tot,
    Cab,
    Cab_ac,
    Ql,
    Gleak,
    boxImpedance,
    Fs_sys,
    Qms_sys,
    Qes_sys,
    Qts_sys,
  };
}

function calcZe(f_Hz, p, mech) {
  return freeAir.calcZe(f_Hz, p, mech);
}

function solvePoint(f_Hz, p, mech, env, excNorm) {
  return freeAir.solvePoint(f_Hz, p, mech, env, excNorm);
}

function calcGroupDelayMs(f_Hz, p, mech, env, excNorm) {
  return freeAir.calcGroupDelayMs(f_Hz, p, mech, env, excNorm);
}

function simulateSealed({ driver, environment, test_case, derived }) {
  const p = freeAir.extractDriverParams(driver);
  const env = environment || C.REF_ENV;
  const eff = effectiveParams(p, derived, test_case._geometry, env);

  return freeAir.simulateElectromechanical({
    driver,
    environment: env,
    test_case,
    mech: { Cms: eff.Cms, Rms: eff.Rms, boxImpedance: eff.boxImpedance },
    resonances: [{ freq: eff.Fs_sys, type: 'system_fs' }],
    unsupportedAirReason: 'topologia sealed não possui duto acústico',
  });
}

module.exports = Object.freeze({
  boxCompliance,
  effectiveParams,
  calcZe,
  solvePoint,
  calcGroupDelayMs,
  simulateSealed,
});
