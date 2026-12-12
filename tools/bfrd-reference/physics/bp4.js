// BFRD-01 — Bandpass 4ª ordem
//
// Modelo: câmara traseira selada + câmara dianteira ventilada.
// Herda a física de sealed (traseira) e vented (dianteira).
//
// Referência: CONTRACT v1.0 §5.5
// Fase 5 completa o modelo de ordem 4 acoplado.

'use strict';

const C = require('../consistency.js');

function simulateBp4({ driver, environment, test_case, derived }) {
  const p = {
    Fs: driver.params.Fs.value, Re: driver.params.Re.value,
    Qes: driver.params.Qes.value, Qms: driver.params.Qms.value,
    Mms: driver.params.Mms.value, Sd: driver.params.Sd.value,
    Xmax: driver.params.Xmax.value, Le: driver.params.Le.value,
    BL: driver.params.BL.value,
  };
  const n = (test_case.frequency_grid.type === 'explicit')
    ? test_case.frequency_grid.points.length
    : test_case.frequency_grid.points;
  const zeros = () => new Array(n).fill(0);
  return {
    results: {
      freq_hz: zeros(), spl_rel_db: zeros(), spl_abs_db: zeros(),
      excursion_m: zeros(),
      impedance: new Array(n).fill({ re: 0, im: 0 }),
      air_velocity_m_s: zeros(), group_delay_ms: zeros(),
      power_elec_w: zeros(), power_acoustic_w: zeros(),
      resonances_hz: [
        { freq: p.Fs, type: 'driver_fs' },
        { freq: test_case._geometry.Fb.value, type: 'port_fb' },
      ],
      reference_points: {},
    },
    messages: [{ level: 'warning', code: 'MODEL_INCOMPLETE',
      text: 'bp4: estrutura esboçada; física de ordem 4 na Fase 5.' }],
  };
}

module.exports = Object.freeze({ simulateBp4 });
