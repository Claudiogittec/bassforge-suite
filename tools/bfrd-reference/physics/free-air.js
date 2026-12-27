// BFRD-01 — Free-Air (driver em ar livre) — Circuito Eletromecânico Completo
//
// Módulo 2: modelo eletromecânico completo com excitação unificada (voltage,
// current, power + source_impedance Rg), deslocamento RMS/pico em SI e
// radiação hemisférica compacta 2π a r = 1 m (CONTRACT v1.1/v1.2).
//
// Referência: BFRD-01-CONTRACT.md §5.2, §13, §14; SPEC v1.0.1 §3.2
// Independência: não importa src/.

'use strict';

const C = require('../consistency.js');
const { RMS_DISPLACEMENT } = require('../conventions.js');
const excitation = require('../excitation.js');
const quantities = require('../quantities.js');

// ─────────────────────────────────────────────────────────────────────────────
// Impedância elétrica complexa Ze(f)
//   Ze(f) = Re + j·ω·Le + Z_mot(f)
//   Z_mot(f) = (BL)^2 / (Rms + j·(ω·Mms − 1/(ω·Cms)))
// ─────────────────────────────────────────────────────────────────────────────
function calcZe(f_Hz, p, mech) {
  const w = 2 * Math.PI * f_Hz;
  const zBox = (typeof mech.boxImpedance === 'function') ? mech.boxImpedance(w) : { re: 0, im: 0 };
  const Zm_re = mech.Rms + zBox.re;
  const Zm_im = w * p.Mms - 1 / (w * mech.Cms) + zBox.im;
  const Zm_mag2 = Zm_re * Zm_re + Zm_im * Zm_im;
  const BL2 = p.BL * p.BL;
  return {
    re: p.Re + (BL2 * Zm_re) / Zm_mag2,
    im: w * p.Le - (BL2 * Zm_im) / Zm_mag2,
  };
}

function calcZeMag(f_Hz, p, mech) {
  const z = calcZe(f_Hz, p, mech);
  return Math.hypot(z.re, z.im);
}

// ─────────────────────────────────────────────────────────────────────────────
// Ponto eletromecânico completo em uma frequência f_Hz
// ─────────────────────────────────────────────────────────────────────────────
function solvePoint(f_Hz, p, mech, env, excNorm) {
  const w = 2 * Math.PI * f_Hz;
  const zBox = (typeof mech.boxImpedance === 'function') ? mech.boxImpedance(w) : { re: 0, im: 0 };
  const Zm_re = mech.Rms + zBox.re;
  const Zm_im = w * p.Mms - 1 / (w * mech.Cms) + zBox.im;
  const Zm_mag2 = Zm_re * Zm_re + Zm_im * Zm_im;
  const Zm_mag = Math.sqrt(Zm_mag2);
  const BL2 = p.BL * p.BL;

  const Ze = {
    re: p.Re + (BL2 * Zm_re) / Zm_mag2,
    im: w * p.Le - (BL2 * Zm_im) / Zm_mag2,
  };

  const exc = excitation.resolveExcitationAtFreq(excNorm, Ze, p.Re);
  const I = exc.I;

  // Velocidade complexa RMS: v = BL · I / Zm
  const v_re = (p.BL * (I.re * Zm_re + I.im * Zm_im)) / Zm_mag2;
  const v_im = (p.BL * (I.im * Zm_re - I.re * Zm_im)) / Zm_mag2;
  const v_mag = (p.BL * I.mag) / Zm_mag;

  const excursion_m = quantities.displacementRmsFromVelocity(v_mag, f_Hz);
  const excursion_peak_m = quantities.displacementPeakFromRms(excursion_m);

  // Pressão acústica complexa (campo distante hemisférico 2π, r = 1 m):
  //   p = j · (rho0 · ω · Sd / (2π · r)) · v
  const k_p = (env.rho0 * w * p.Sd) / (2 * Math.PI * 1.0);
  const p_re = -k_p * v_im;
  const p_im = k_p * v_re;
  const U_rms = p.Sd * v_mag;

  const spl_abs_db = quantities.splAbsCompact2Pi(U_rms, f_Hz, env, 1.0);
  const power_acoustic_w = quantities.acousticPowerCompact2Pi(U_rms, f_Hz, env);

  return {
    Ze,
    I,
    V_term: exc.V_term,
    V_compliance_rms: exc.V_compliance_rms,
    power_elec_w: exc.P_elec_w,
    velocity_m_s: v_mag,
    excursion_m,
    excursion_peak_m,
    spl_abs_db,
    power_acoustic_w,
    p_phasor: { re: p_re, im: p_im },
    diagnostics: exc.diagnostics,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Group delay acústico τ_g(f) = −(1/2π)·dφ_p/dω
// ─────────────────────────────────────────────────────────────────────────────
function calcGroupDelayMs(f_Hz, p, mech, env, excNorm) {
  const df = f_Hz * 0.001;
  const pt1 = solvePoint(f_Hz - df, p, mech, env, excNorm);
  const pt2 = solvePoint(f_Hz + df, p, mech, env, excNorm);
  const ph1 = Math.atan2(pt1.p_phasor.im, pt1.p_phasor.re);
  const ph2 = Math.atan2(pt2.p_phasor.im, pt2.p_phasor.re);
  let dph = ph2 - ph1;
  while (dph > Math.PI) dph -= 2 * Math.PI;
  while (dph < -Math.PI) dph += 2 * Math.PI;
  const tau = -dph / (2 * Math.PI * 2 * df);
  return tau * 1000;
}

// ─────────────────────────────────────────────────────────────────────────────
// Grid de frequências conforme test_case
// ─────────────────────────────────────────────────────────────────────────────
function buildGrid(grid) {
  if (grid.type === 'explicit') {
    return grid.points.map(pt => pt.value);
  }
  const start = grid.start.value;
  const stop = grid.stop.value;
  const n = grid.points;
  const out = new Array(n);
  if (grid.type === 'log') {
    const a = Math.log10(start);
    const b = Math.log10(stop);
    for (let i = 0; i < n; i++) out[i] = Math.pow(10, a + (b - a) * i / (n - 1));
  } else {
    for (let i = 0; i < n; i++) out[i] = start + (stop - start) * i / (n - 1);
  }
  return out;
}

function extractDriverParams(driver) {
  return {
    Fs: driver.params.Fs.value,
    Re: driver.params.Re.value,
    Qes: driver.params.Qes.value,
    Qms: driver.params.Qms.value,
    Mms: driver.params.Mms.value,
    Sd: driver.params.Sd.value,
    Xmax: driver.params.Xmax.value,
    Le: driver.params.Le.value,
    BL: driver.params.BL.value,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Núcleo compartilhado para Free-Air e Sealed
// ─────────────────────────────────────────────────────────────────────────────
function simulateElectromechanical({ driver, environment, test_case, mech, resonances, unsupportedAirReason }) {
  const p = extractDriverParams(driver);
  const env = environment || C.REF_ENV;
  const excNorm = excitation.normalizeExcitation(test_case.excitation);
  const freq = buildGrid(test_case.frequency_grid);
  const fRef = 1000;

  const refPt = solvePoint(fRef, p, mech, env, excNorm);
  const splAbsRef = refPt.spl_abs_db;

  const spl_rel_db = new Array(freq.length);
  const spl_abs_db = new Array(freq.length);
  const excursion_m = new Array(freq.length);
  const excursion_peak_m = new Array(freq.length);
  const velocity_m_s = new Array(freq.length);
  const impedance = new Array(freq.length);
  const group_delay_ms = new Array(freq.length);
  const power_elec_w = new Array(freq.length);
  const power_acoustic_w = new Array(freq.length);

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

  for (let i = 0; i < freq.length; i++) {
    const f = freq[i];
    const pt = solvePoint(f, p, mech, env, excNorm);
    spl_abs_db[i] = pt.spl_abs_db;
    spl_rel_db[i] = quantities.splRelFromAbs(pt.spl_abs_db, splAbsRef);
    excursion_m[i] = pt.excursion_m;
    excursion_peak_m[i] = pt.excursion_peak_m;
    velocity_m_s[i] = pt.velocity_m_s;
    impedance[i] = pt.Ze;
    power_elec_w[i] = pt.power_elec_w;
    power_acoustic_w[i] = pt.power_acoustic_w;
    group_delay_ms[i] = calcGroupDelayMs(f, p, mech, env, excNorm);
    pushUniqueDiags(pt.diagnostics);
  }

  const reference_points = {};
  for (const rf of test_case.reference_frequencies) {
    const f = rf.value;
    const pt = solvePoint(f, p, mech, env, excNorm);
    reference_points[String(f)] = {
      spl_rel_db: quantities.splRelFromAbs(pt.spl_abs_db, splAbsRef),
      spl_abs_db: pt.spl_abs_db,
      excursion_m: pt.excursion_m,
      excursion_peak_m: pt.excursion_peak_m,
      velocity_m_s: pt.velocity_m_s,
      excursion_kind: RMS_DISPLACEMENT,
      impedance: pt.Ze,
      power_elec_w: pt.power_elec_w,
      power_acoustic_w: pt.power_acoustic_w,
    };
    pushUniqueDiags(pt.diagnostics);
  }

  const airUnsupported = quantities.unsupportedOutput('air_velocity_m_s', unsupportedAirReason);
  messages.push(airUnsupported.diagnostic);

  return {
    results: {
      freq_hz: freq,
      spl_rel_db,
      spl_abs_db,
      excursion_m,
      excursion_peak_m,
      velocity_m_s,
      impedance,
      air_velocity_m_s: airUnsupported.value,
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

// ─────────────────────────────────────────────────────────────────────────────
// Simulação free-air
// ─────────────────────────────────────────────────────────────────────────────
function simulateFreeAir({ driver, environment, test_case, derived }) {
  const p = extractDriverParams(driver);
  const fLo = p.Fs * 0.5;
  const fHi = p.Fs * 2.0;
  let bestF = p.Fs;
  let bestMag = 0;
  const N = 200;
  for (let i = 0; i <= N; i++) {
    const f = fLo + (fHi - fLo) * i / N;
    const m = calcZeMag(f, p, derived);
    if (m > bestMag) { bestMag = m; bestF = f; }
  }

  return simulateElectromechanical({
    driver,
    environment,
    test_case,
    mech: { Cms: derived.Cms, Rms: derived.Rms },
    resonances: [{ freq: bestF, type: 'impedance_peak' }],
    unsupportedAirReason: 'topologia free_air não possui duto acústico',
  });
}

module.exports = Object.freeze({
  calcZe,
  calcZeMag,
  solvePoint,
  calcGroupDelayMs,
  buildGrid,
  extractDriverParams,
  simulateElectromechanical,
  simulateFreeAir,
});
