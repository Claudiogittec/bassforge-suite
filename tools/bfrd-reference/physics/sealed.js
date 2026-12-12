// BFRD-01 — Caixa selada
//
// Modelo: driver em caixa selada, sem duto.
// A rigidez acústica da caixa soma-se à Cms do driver:
//   Cms_box = Cms · Vb / (Vb + Vas)     [aproximação]
//   mais precisamente: Cab = Vb / (rho0·c0²·Sd²)  →  Cms_total = Cms·Cab/(Cms+Cab)
// Perdas Ql opcionais somadas ao Rms efetivo.
//
// Referência: CONTRACT v1.0 §5.3; SPEC v1.0.1 §3.2

'use strict';

const C = require('../consistency.js');
const { VELOCITY_AMPLITUDE_UNDER_I } = require('../conventions.js');

function boxCompliance(Vb_m3, rho0, c0, Sd_m2) {
  // Cab = Vb / (rho0 · c0² · Sd²)   [m/N]
  return Vb_m3 / (rho0 * c0 * c0 * Sd_m2 * Sd_m2);
}

function effectiveParams(p, derived, geometry, env) {
  const Vb = geometry.Vb.value;
  const Cab = boxCompliance(Vb, env.rho0, env.c0, p.Sd);
  // Cms_total em série: 1/Cms_tot = 1/Cms + 1/Cab
  const Cms_tot = (derived.Cms * Cab) / (derived.Cms + Cab);
  // Ql: perdas da caixa → Rms_box
  const Ql = (geometry.Ql && typeof geometry.Ql.value === 'number')
    ? geometry.Ql.value : 7.0;
  // Rloss = 1/(ω·Cab·Ql) na frequência de referência Fs (convenção)
  //
  // ⚠ NÃO UNIFORMIZAR com physics/vented.js e physics/bp4.js.
  // Aqui o vazamento entra em SÉRIE como Rms adicional (perda mecânica da
  // caixa somada à do driver), porque a câmara selada age sobre o cone como
  // rigidez + amortecimento mecânicos. Em vented/bp4 a câmara é ACOSTICA e o
  // vazamento é uma admitância PARALELA à compliância acústica:
  //   Rleak = Ql/(ωb·Cab_ac)
  // Pôr o leak em série lá curto-circuita a compliância, mata o segundo pólo
  // e faz o duplo pico de |Ze| desaparecer (o bug foi pego pela sonda
  // numérica na Fase 5.0, antes de virar teste).
  // Consequência registrada: o limite Sp→0 da bp4 NÃO converge exatamente
  // para esta sealed.js — a diferença é de convenção de amortecimento, não de
  // física (diagnóstico AMORTECIMENTO_CONVENTION no README).
  const wFs = 2 * Math.PI * p.Fs;
  const Rloss = 1 / (wFs * Cab * Ql);
  const Rms_eff = derived.Rms + Rloss;
  // Fs' e Qts' do sistema
  const Fs_sys = p.Fs * Math.sqrt(derived.Cms / Cms_tot);
  const Qms_sys = (2 * Math.PI * Fs_sys * p.Mms) / Rms_eff;
  const Qes_sys = Qms_sys * (derived.BL * derived.BL) / (p.Re * Rms_eff)
                / (p.Mms / (p.Re) ) // simplificado abaixo
  // Forma limpa: Qes_sys = (2π·Fs_sys·Mms·Re)/(BL²)
  const Qes_sys2 = (2 * Math.PI * Fs_sys * p.Mms * p.Re) / (derived.BL * derived.BL);
  const Qts_sys = (Qes_sys2 * Qms_sys) / (Qes_sys2 + Qms_sys);
  return {
    Cms: Cms_tot,
    Rms: Rms_eff,
    Cab,
    Ql,
    Fs_sys,
    Qms_sys,
    Qes_sys: Qes_sys2,
    Qts_sys,
  };
}

function calcZe(f_Hz, p, derived) {
  const w = 2 * Math.PI * f_Hz;
  const Zm_re = derived.Rms;
  const Zm_im = w * p.Mms - 1 / (w * derived.Cms);
  const BL2 = p.BL * p.BL;
  const mag2 = Zm_re * Zm_re + Zm_im * Zm_im;
  return {
    re: p.Re + (BL2 * Zm_re) / mag2,
    im: w * p.Le - (BL2 * Zm_im) / mag2,
  };
}

function calcSplRel(f_Hz, f_ref_Hz, p, derived) {
  const w  = 2 * Math.PI * f_Hz;
  const wR = 2 * Math.PI * f_ref_Hz;
  const magF = Math.hypot(derived.Rms, w  * p.Mms - 1 / (w  * derived.Cms));
  const magR = Math.hypot(derived.Rms, wR * p.Mms - 1 / (wR * derived.Cms));
  return 20 * Math.log10((w * w) / (wR * wR) * (magR / magF));
}

function calcExcursion(f_Hz, V, p, derived) {
  const w = 2 * Math.PI * f_Hz;
  const mag = Math.hypot(derived.Rms, w * p.Mms - 1 / (w * derived.Cms));
  return (p.BL * V) / (p.Re * mag);
}

function calcGroupDelayMs(f_Hz, p, derived) {
  const df = f_Hz * 0.001;
  const ph = (f) => {
    const z = calcZe(f, p, derived);
    return Math.atan2(z.im, z.re);
  };
  let dph = ph(f_Hz + df) - ph(f_Hz - df);
  while (dph >  Math.PI) dph -= 2 * Math.PI;
  while (dph < -Math.PI) dph += 2 * Math.PI;
  return -dph / (2 * Math.PI * 2 * df) * 1000;
}

function simulateSealed({ driver, environment, test_case, derived }) {
  const p = {
    Fs:  driver.params.Fs.value,
    Re:  driver.params.Re.value,
    Qes: driver.params.Qes.value,
    Qms: driver.params.Qms.value,
    Mms: driver.params.Mms.value,
    Sd:  driver.params.Sd.value,
    Xmax:driver.params.Xmax.value,
    Le:  driver.params.Le.value,
    BL:  driver.params.BL.value,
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
  const fRef = 1000;
  const spl_rel_db = new Array(grid.length);
  const excursion_m = new Array(grid.length);
  const impedance = new Array(grid.length);
  const group_delay_ms = new Array(grid.length);

  for (let i = 0; i < grid.length; i++) {
    const f = grid[i];
    spl_rel_db[i] = calcSplRel(f, fRef, p, eff);
    excursion_m[i] = calcExcursion(f, V, p, eff);
    impedance[i] = calcZe(f, p, eff);
    group_delay_ms[i] = calcGroupDelayMs(f, p, eff);
  }

  const reference_points = {};
  for (const rf of test_case.reference_frequencies) {
    const f = rf.value;
    reference_points[String(f)] = {
      spl_rel_db: calcSplRel(f, fRef, p, eff),
      excursion_m: calcExcursion(f, V, p, eff),
      excursion_kind: VELOCITY_AMPLITUDE_UNDER_I,
      impedance: calcZe(f, p, eff),
    };
  }

  const resonances = [{ freq: eff.Fs_sys, type: 'system_fs' }];

  return {
    results: {
      freq_hz: grid,
      spl_rel_db,
      spl_abs_db: spl_rel_db.slice(),
      excursion_m,
      impedance,
      air_velocity_m_s: new Array(grid.length).fill(0),
      group_delay_ms,
      power_elec_w: impedance.map(z => (V * V * p.Re) / (z.re * z.re + z.im * z.im)),
      power_acoustic_w: new Array(grid.length).fill(0),
      excursion_kind: VELOCITY_AMPLITUDE_UNDER_I,
      resonances_hz: resonances,
      reference_points,
    },
    messages: [],
  };
}

module.exports = Object.freeze({
  boxCompliance, effectiveParams,
  simulateSealed,
});
