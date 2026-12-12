// BFRD-01 — Planar Horn
//
// Modelo: corneta planar com câmara traseira e possivelmente rear vent.
// Alinhado ao modelo físico do index.html (V_air/V_wood/V_displacement split,
// rear vent contract isolado — Suíte 41).
//
// Referência: CONTRACT v1.0 §5.7

'use strict';

function simulatePlanarHorn({ driver, environment, test_case, derived }) {
  const n = (test_case.frequency_grid.type === 'explicit')
    ? test_case.frequency_grid.points.length
    : test_case.frequency_grid.points;
  const zeros = () => new Array(n).fill(0);
  return {
    results: {
      freq_hz: zeros(), spl_rel_db: zeros(), spl_abs_db: zeros(),
      excursion_m: zeros(), impedance: new Array(n).fill({ re: 0, im: 0 }),
      air_velocity_m_s: zeros(), group_delay_ms: zeros(),
      power_elec_w: zeros(), power_acoustic_w: zeros(),
      resonances_hz: [],
      reference_points: {},
    },
    messages: [{ level: 'warning', code: 'MODEL_INCOMPLETE',
      text: 'planar_horn: estrutura esboçada; TMM completa na Fase 5.' }],
  };
}

module.exports = Object.freeze({ simulatePlanarHorn });
