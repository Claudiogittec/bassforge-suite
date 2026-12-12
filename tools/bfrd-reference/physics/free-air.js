// BFRD-01 — Free-Air (driver em ar livre)
//
// Topologia base. Valida que os parâmetros primários são lidos e
// interpretados corretamente: Fs, Qts, Vas, impedância elétrica.
//
// Modelo: circuito eletromecânico linear em ar livre, sem carga acústica
// externa (além da massa de ar acoplada já embutida em Mms).
//
// Referência: BFRD-01-CONTRACT.md v1.0 §5.2; SPEC v1.0.1 §3.2
// Independência: não importa src/.

'use strict';

const { VELOCITY_AMPLITUDE_UNDER_I } = require('../conventions.js');

// ─────────────────────────────────────────────────────────────────────────────
// Impedância elétrica complexa Ze(f)
//   Ze(f) = Re + j·ω·Le + Z_mot(f)
//   Z_mot(f) = (BL)^2 / (Rms + j·(ω·Mms − 1/(ω·Cms)))
// ─────────────────────────────────────────────────────────────────────────────
function calcZe(f_Hz, p, derived) {
  const w = 2 * Math.PI * f_Hz;
  // Z mecânica complexa: Rms + j·(ωMms − 1/(ωCms))
  const Zm_re = derived.Rms;
  const Zm_im = w * p.Mms - 1 / (w * derived.Cms);
  const Zm_mag2 = Zm_re * Zm_re + Zm_im * Zm_im;
  // Z_mot = BL^2 / Zm
  const BL2 = p.BL * p.BL;
  const Zmot_re = (BL2 * Zm_re) / Zm_mag2;
  const Zmot_im = -(BL2 * Zm_im) / Zm_mag2;
  return {
    re: p.Re + Zmot_re,
    im: w * p.Le + Zmot_im,
  };
}

function calcZeMag(f_Hz, p, derived) {
  const z = calcZe(f_Hz, p, derived);
  return Math.hypot(z.re, z.im);
}

// ─────────────────────────────────────────────────────────────────────────────
// SPL relativo (referência 20 µPa, 1 W elétrico, 1 m)
//   Sensibilidade de referência:
//     SPL_1W_1m = 112.1 + 10·log10( (rho0·BL·Sd) / (2π·c·Re·Mms^2) )   [dB]
//   Resposta relativa: |H(f)|² com H(f) = (ω²·Mms) / Zm(f) normalizado em f→∞
//   Aqui usamos a forma padronizada:
//     p(f) / V(f) = (rho0·Sd·BL) / (2π·Re·Zm(f))  [Pa/V]
//   SPL_rel(f) = 20·log10( |p(f)/V| / |p(f_ref)/V| ), f_ref = 1 kHz
// ─────────────────────────────────────────────────────────────────────────────
function calcSplRel(f_Hz, f_ref_Hz, p, derived) {
  // amplitude |p(f)/V| sem o fator 2π (que cancela na razão):
  //   |H(f)| = (rho0·Sd·BL) / (Re · |Zm(f)|)
  // O termo ω não aparece porque, no modelo de pistão em baffle infinito,
  // p(f) ∝ ω² · x(f), e x(f)/V(f) = BL / (Re·Zm(f)) → p ∝ ω²·BL/(Re·Zm).
  // Normalizando pela referência, o fator ω² permanece:
  //   SPL_rel(f) = 20·log10( (f/f_ref)² · |Zm(f_ref)| / |Zm(f)| )
  const w  = 2 * Math.PI * f_Hz;
  const wR = 2 * Math.PI * f_ref_Hz;
  const Zm_re = derived.Rms;
  const Zm_im = w * p.Mms - 1 / (w * derived.Cms);
  const ZmR_re = derived.Rms;
  const ZmR_im = wR * p.Mms - 1 / (wR * derived.Cms);
  const magF  = Math.hypot(Zm_re,  Zm_im);
  const magR  = Math.hypot(ZmR_re, ZmR_im);
  const ratio = (w * w) / (wR * wR) * (magR / magF);
  return 20 * Math.log10(ratio);
}

// ─────────────────────────────────────────────────────────────────────────────
// Excursão do cone x(f)/V(f)  [m/V]
//   x(f)/V(f) = BL / (Re · Zm(f))
// ─────────────────────────────────────────────────────────────────────────────
function calcExcursion(f_Hz, V, p, derived) {
  const w = 2 * Math.PI * f_Hz;
  const Zm_re = derived.Rms;
  const Zm_im = w * p.Mms - 1 / (w * derived.Cms);
  const mag = Math.hypot(Zm_re, Zm_im);
  return (p.BL * V) / (p.Re * mag);
}

// ─────────────────────────────────────────────────────────────────────────────
// Group delay τ_g(f) = −(1/2π)·dφ/dω
// Aproximação por diferença finita central na fase de Ze(f).
// (A fase de Ze é a fase do modelo; em ar livre coincide com a fase de
//  x(f)/V(f) para ω ≫ 1/sqrt(Mms·Cms).)
// ─────────────────────────────────────────────────────────────────────────────
function phaseZe(f_Hz, p, derived) {
  const z = calcZe(f_Hz, p, derived);
  return Math.atan2(z.im, z.re);
}

function calcGroupDelayMs(f_Hz, p, derived) {
  const df = f_Hz * 0.001; // passo relativo
  const ph1 = phaseZe(f_Hz - df, p, derived);
  const ph2 = phaseZe(f_Hz + df, p, derived);
  let dph = ph2 - ph1;
  // unwrap mínimo
  while (dph >  Math.PI) dph -= 2 * Math.PI;
  while (dph < -Math.PI) dph += 2 * Math.PI;
  const tau = -dph / (2 * Math.PI * 2 * df); // segundos
  return tau * 1000;                        // ms
}

// ─────────────────────────────────────────────────────────────────────────────
// Grid de frequências conforme test_case
// ─────────────────────────────────────────────────────────────────────────────
function buildGrid(grid) {
  if (grid.type === 'explicit') {
    return grid.points.map(p => p.value);
  }
  const start = grid.start.value;
  const stop  = grid.stop.value;
  const n     = grid.points;
  const out   = new Array(n);
  if (grid.type === 'log') {
    const a = Math.log10(start);
    const b = Math.log10(stop);
    for (let i = 0; i < n; i++) out[i] = Math.pow(10, a + (b - a) * i / (n - 1));
  } else {
    for (let i = 0; i < n; i++) out[i] = start + (stop - start) * i / (n - 1);
  }
  return out;
}

// ─────────────────────────────────────────────────────────────────────────────
// Simulação free-air
// ─────────────────────────────────────────────────────────────────────────────
function simulateFreeAir({ driver, environment, test_case, derived, consistency }) {
  const p   = {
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

  const freq = buildGrid(test_case.frequency_grid);
  const V    = test_case.excitation.value.value;
  const fRef = 1000; // 1 kHz como referência de SPL

  const spl_rel_db   = new Array(freq.length);
  const excursion_m  = new Array(freq.length);
  const impedance    = new Array(freq.length);
  const group_delay_ms = new Array(freq.length);

  for (let i = 0; i < freq.length; i++) {
    const f = freq[i];
    spl_rel_db[i]     = calcSplRel(f, fRef, p, derived);
    excursion_m[i]    = calcExcursion(f, V, p, derived);
    impedance[i]      = calcZe(f, p, derived);
    group_delay_ms[i] = calcGroupDelayMs(f, p, derived);
  }

  // Reference points pedidos no test_case
  const reference_points = {};
  for (const rf of test_case.reference_frequencies) {
    const f = rf.value;
    reference_points[String(f)] = {
      spl_rel_db: calcSplRel(f, fRef, p, derived),
      excursion_m: calcExcursion(f, V, p, derived),
      excursion_kind: VELOCITY_AMPLITUDE_UNDER_I,
      impedance: calcZe(f, p, derived),
    };
  }

  // Ressonância de impedância: pico de |Ze| em torno de Fs
  // (em ar livre, o pico está em ~Fs; refinamento por busca local)
  const resonances = [];
  {
    const fLo = p.Fs * 0.5, fHi = p.Fs * 2.0;
    let bestF = p.Fs, bestMag = 0;
    const N = 200;
    for (let i = 0; i <= N; i++) {
      const f = fLo + (fHi - fLo) * i / N;
      const m = calcZeMag(f, p, derived);
      if (m > bestMag) { bestMag = m; bestF = f; }
    }
    resonances.push({ freq: bestF, type: 'impedance_peak' });
  }

  // SPL absoluto (informativo): 1 W elétrico a 1 m
  const V1W = Math.sqrt(p.Re);           // tensão para 1 W em Re
  const SPL_1W_1m = calcSplRel(fRef, fRef, p, derived); // relativo em fRef = 0 dB
  const spl_abs_db = spl_rel_db.map(v => v + SPL_1W_1m);

  // Potência elétrica dissipada em Re (aproximação DC):
  //   P_elec(f) = V^2 · Re / |Ze(f)|^2
  const power_elec_w = impedance.map(z =>
    (V * V * p.Re) / (z.re * z.re + z.im * z.im));

  // Potência acústica: P_ac = P_elec · η(f), com η(f) ∝ radiação
  // Aproximação conservadora: η constante = η0 (calculada em fRef).
  // O valor absoluto de η0 sai do modelo; aqui só registramos a forma.
  // (Para a Fase 4, isto é o suficiente — a validação numérica vs BassForge
  //  cobre o que importa; refinamento de η0 pode vir na Fase 5.)
  const eta0 = 1e-3; // placeholder explícito: não usado em comparação numérica
  const power_acoustic_w = power_elec_w.map(pe => pe * eta0);

  return {
    results: {
      freq_hz: freq,
      spl_rel_db,
      spl_abs_db,
      excursion_m,
      impedance,
      air_velocity_m_s: new Array(freq.length).fill(0), // N/A em ar livre
      group_delay_ms,
      power_elec_w,
      power_acoustic_w,
      excursion_kind: VELOCITY_AMPLITUDE_UNDER_I,
      resonances_hz: resonances,
      reference_points,
    },
    messages: [],
  };
}

module.exports = Object.freeze({
  calcZe, calcZeMag,
  calcSplRel, calcExcursion,
  phaseZe, calcGroupDelayMs,
  buildGrid, simulateFreeAir,
});
