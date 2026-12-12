// BFRD-01 — Bandpass 6ª ordem (paralela e série)
//
// Modelo: duas câmaras ventiladas em série/paralelo acústico.
// Estrutura entregue; física de ordem 6 na Fase 5.
//
// Referência: CONTRACT v1.0 §5.6

'use strict';

function simulateBp6(mode) {
  return function simulateBp6Impl({ driver, environment, test_case, derived }) {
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
        excursion_m: zeros(), impedance: new Array(n).fill({ re: 0, im: 0 }),
        air_velocity_m_s: zeros(), group_delay_ms: zeros(),
        power_elec_w: zeros(), power_acoustic_w: zeros(),
        resonances_hz: [
          { freq: p.Fs, type: 'driver_fs' },
          { freq: test_case._geometry.Fb_rear.value, type: 'port_fb_rear' },
          { freq: test_case._geometry.Fb_front.value, type: 'port_fb_front' },
        ],
        reference_points: {},
      },
      messages: [{ level: 'warning', code: 'MODEL_INCOMPLETE',
        text: `${mode}: estrutura esboçada; física de ordem 6 na Fase 5.` }],
    };
  };
}

module.exports = Object.freeze({
  simulateBp6Parallel: simulateBp6('bp6_parallel'),
  simulateBp6Series:   simulateBp6('bp6_series'),
});
