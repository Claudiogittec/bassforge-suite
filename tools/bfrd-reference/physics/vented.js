// BFRD-01 — Bass-reflex (dutada)
//
// Modelo: caixa com duto. A porta adiciona um ressonador Helmholtz
// acoplado à massa de ar. Simplificação linear de ordem 4:
//   - câmara traseira (Vb) + duto (área Sp, comprimento Lp, k)
//   - impedância acústica da porta: Zap = j·ω·Map + Rap
//   - Map = rho0 · Lp_eff / Sp,  Lp_eff = Lp + k·sqrt(Sp)
//   - Rap ≈ (rho0·c0·k_rad)/Sp (perda de radiação, aproximada)
// Fb = 1 / (2π·sqrt(Map·Cab))
//
// Referência: CONTRACT v1.0 §5.4

'use strict';

const C = require('../consistency.js');

function portMap(port, rho0) {
  const Sp = Math.PI * Math.pow(port.diameter.value / 2, 2); // m²
  const Lp = port.length.value;
  const k  = port.k_factor;
  const Lp_eff = Lp + k * Math.sqrt(Sp);
  const Map = (rho0 * Lp_eff) / Sp; // kg/m^4
  return { Sp, Lp, Lp_eff, Map };
}

function calcFb(port, Vb_m3, rho0, c0, Sd_m2) {
  const { Map } = portMap(port, rho0);
  // Correção OpenCode sobre a Mensagem B (msg 32): Helmholtz combina a
  // inertância ACÚSTICA Map [kg/m⁴] com a compliance ACÚSTICA da caixa
  // Cab = Vb/(rho0·c0²) [m³/Pa]. A versão entregue dividia também por Sd²
  // (compliance MECÂNICA, válida na selada) — Fb sairia ~30× menor (~1 Hz).
  const Cab = Vb_m3 / (rho0 * c0 * c0);
  return 1 / (2 * Math.PI * Math.sqrt(Map * Cab));
}

function effectiveParams(p, derived, geometry, env) {
  const Vb = geometry.Vb.value;
  const Cab = geometry.Vb.value / (env.rho0 * env.c0 * env.c0 * p.Sd * p.Sd);
  const port = portMap(geometry.port, env.rho0);
  const Fb = calcFb(geometry.port, Vb, env.rho0, env.c0, p.Sd);
  return { Cab, port, Fb };
}

function simulateVented({ driver, environment, test_case, derived }) {
  // Placeholder de Mensagem B: base física esboçada, mas o modelo completo de
  // ordem 4 com acoplamento porta-câmara fica para a Fase 5 (comparação
  // numérica com o index.html). Por ora, entrego a estrutura e o Fb correto.
  const p = {
    Fs: driver.params.Fs.value, Re: driver.params.Re.value,
    Qes: driver.params.Qes.value, Qms: driver.params.Qms.value,
    Mms: driver.params.Mms.value, Sd: driver.params.Sd.value,
    Xmax: driver.params.Xmax.value, Le: driver.params.Le.value,
    BL: driver.params.BL.value,
  };
  const env = environment || C.REF_ENV;
  const eff = effectiveParams(p, derived, test_case._geometry, env);
  const n = (test_case.frequency_grid.type === 'explicit')
    ? test_case.frequency_grid.points.length
    : test_case.frequency_grid.points;
  const zeros = () => new Array(n).fill(0);
  return {
    results: {
      freq_hz: zeros(),
      spl_rel_db: zeros(),
      spl_abs_db: zeros(),
      excursion_m: zeros(),
      impedance: new Array(n).fill({ re: 0, im: 0 }),
      air_velocity_m_s: zeros(),
      group_delay_ms: zeros(),
      power_elec_w: zeros(),
      power_acoustic_w: zeros(),
      resonances_hz: [
        { freq: p.Fs, type: 'driver_fs' },
        { freq: eff.Fb, type: 'port_fb' },
      ],
      reference_points: {},
    },
    messages: [
      { level: 'warning', code: 'MODEL_INCOMPLETE',
        text: 'vented: física linear esboçada; modelo completo na Fase 5.' },
    ],
  };
}

module.exports = Object.freeze({
  portMap, calcFb, effectiveParams,
  simulateVented,
});
