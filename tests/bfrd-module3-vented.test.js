#!/usr/bin/env node
/**
 * BFRD-01 Módulo 3 — Bass-Reflex (vented.js)
 *
 * Suíte independente analítica e adversarial:
 *   1. Alinhamento B4 de Small (1973) (Qts = 0.3827, Fs = Fb, alpha = sqrt(2), Le=0, Rg=0, Ql=1e9, viscous_losses=false)
 *   2. Perdas viscosas (Rap_visc ~ sqrt(f)) e de radiação (Rap_rad ~ f^2) no duto
 *   3. Identidades de excursão/velocidade (BF-AUD-001)
 *   4. Modos de excitação (voltage, power, current) e Rg (BF-AUD-003)
 *   5. Passividade coerente 0 <= P_ac <= P_elec, cancelamento sub-Fb e SPL absoluto real (BF-AUD-004)
 *   6. Limites assintóticos (Sp -> 0 => sealed, Vb -> inf => free_air)
 *
 * Uso: node tests/bfrd-module3-vented.test.js
 */

'use strict';

const assert = require('assert');
const path = require('path');

const solver = require(path.join(__dirname, '..', 'tools', 'bfrd-reference', 'solver.js'));
const consistency = require(path.join(__dirname, '..', 'tools', 'bfrd-reference', 'consistency.js'));
const vented = require(path.join(__dirname, '..', 'tools', 'bfrd-reference', 'physics', 'vented.js'));
const { RMS_DISPLACEMENT } = require(path.join(__dirname, '..', 'tools', 'bfrd-reference', 'conventions.js'));
const { SQRT2 } = require(path.join(__dirname, '..', 'tools', 'bfrd-reference', 'quantities.js'));

const ENV = consistency.REF_ENV;

const BFRD_DRIVER = {
  id: 'BFRD-01',
  spec_version: '1.0.1',
  spec_hash: 'test-hash',
  params: {
    Fs:   { value: 30,      unit: 'Hz'  },
    Re:   { value: 5.8,     unit: 'ohm' },
    Qes:  { value: 0.42,    unit: '1'   },
    Qms:  { value: 4.0,     unit: '1'   },
    Mms:  { value: 0.15,    unit: 'kg'  },
    Sd:   { value: 0.033,   unit: 'm2'  },
    Xmax: { value: 0.01,    unit: 'm'   },
    Le:   { value: 0.0008,  unit: 'H'   },
    BL:   { value: 19.7599, unit: 'T.m' },
  },
};

function makeIdealDriver({ Fs = 30, Re = 6.0, Qes = 0.42, Qms = 4.3, Mms = 0.12, Sd = 0.035, Xmax = 0.012, Le = 0 }) {
  const BL = Math.sqrt((2 * Math.PI * Fs * Mms * Re) / Qes);
  return {
    id: 'IDEAL-VENTED',
    spec_version: '1.0.1',
    spec_hash: 'ideal-vented',
    params: {
      Fs:   { value: Fs,   unit: 'Hz'  },
      Re:   { value: Re,   unit: 'ohm' },
      Qes:  { value: Qes,  unit: '1'   },
      Qms:  { value: Qms,  unit: '1'   },
      Mms:  { value: Mms,  unit: 'kg'  },
      Sd:   { value: Sd,   unit: 'm2'  },
      Xmax: { value: Xmax, unit: 'm'   },
      Le:   { value: Le,   unit: 'H'   },
      BL:   { value: BL,   unit: 'T.m' },
    },
  };
}

function makePortForFb(Vb, targetFb, diameter = 0.10, kFactor = 0.732, viscousLosses = true) {
  const Sp = Math.PI * Math.pow(diameter / 2, 2);
  const CabAc = Vb / (ENV.rho0 * ENV.c0 * ENV.c0);
  const Map = 1 / (Math.pow(2 * Math.PI * targetFb, 2) * CabAc);
  const LpEff = (Map * Sp) / ENV.rho0;
  const Lp = LpEff - kFactor * Math.sqrt(Sp);
  assert(Lp > 0, `Lp calculado deve ser positivo (${Lp})`);
  return {
    shape: 'cylindrical',
    count: 1,
    diameter: { value: diameter, unit: 'm' },
    length: { value: Lp, unit: 'm' },
    k_factor: kFactor,
    routing: 'straight',
    wall_proximity: 'free',
    viscous_losses: viscousLosses,
  };
}

function makeTestCase({
  id = 'TC-M3',
  type = 'voltage',
  val = 2.83,
  unit = 'V',
  rg = 0,
  fStart = 5,
  fStop = 1000,
  points = 120,
  refFreqs = [15, 30, 32.606, 50, 100, 1000],
} = {}) {
  const tc = {
    id,
    excitation: {
      type,
      value: { value: val, unit },
    },
    frequency_grid: {
      type: 'log',
      start: { value: fStart, unit: 'Hz' },
      stop: { value: fStop, unit: 'Hz' },
      points,
    },
    reference_frequencies: refFreqs.map(f => ({ value: f, unit: 'Hz' })),
    outputs_requested: ['spl_rel', 'spl_abs', 'excursion', 'excursion_peak', 'velocity', 'impedance', 'air_velocity', 'group_delay', 'power_elec', 'power_acoustic'],
  };
  if (rg !== undefined && rg !== null) {
    tc.excitation.source_impedance = { value: rg, unit: 'ohm' };
  }
  return tc;
}

function archVentedBFRD(viscousLosses = true) {
  return {
    type: 'vented',
    schema_version: '1.0',
    geometry: {
      Vb: { value: 0.07, unit: 'm3' },
      Fb: { value: 30, unit: 'Hz' },
      Ql: { value: 7, unit: '1' },
      port: {
        shape: 'cylindrical',
        count: 1,
        diameter: { value: 0.10, unit: 'm' },
        length: { value: 0.25, unit: 'm' },
        k_factor: 0.732,
        routing: 'straight',
        wall_proximity: 'free',
        viscous_losses: viscousLosses,
      },
    },
  };
}

function approx(actual, expected, tol, label) {
  const diff = Math.abs(actual - expected);
  assert(diff <= tol, `${label}: esperado ${expected}, obtido ${actual} (diff=${diff}, tol=${tol})`);
}

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`  [PASS] ${name}`);
  } catch (err) {
    failed += 1;
    console.error(`  [FAIL] ${name}: ${err.message}`);
  }
}

console.log('');
console.log('===============================================================');
console.log('  BFRD-01 MÓDULO 3 — BASS-REFLEX (4a ORDEM ACOPLADA)');
console.log('===============================================================');

test('1.1 Small (1973) B4 Butterworth 4a ordem: -3.01 dB @Fb, +24.08 dB/oct, notch e sqrt(fL*fH)=Fb', () => {
  // B4 de Small (1973): h = 1 (Fb = Fs), alpha = sqrt(2), Qts = 0.38268 (0.383)
  const targetQts = 0.38268343;
  const Qms = 1e6; // sem perdas mecânicas para testar forma fechada B4 pura
  const Qes = (targetQts * Qms) / (Qms - targetQts);
  const Fs = 30;
  const driver = makeIdealDriver({ Fs, Re: 6.0, Qes, Qms, Mms: 0.12, Sd: 0.035, Le: 0 });
  const derived = solver.deriveAll(driver, ENV);
  const Vb = derived.Vas / Math.SQRT2;
  const port = makePortForFb(Vb, Fs, 0.12, 0.732, false);

  const tc = makeTestCase({
    fStart: 1,
    fStop: 100 * Fs,
    points: 200,
    refFreqs: [Fs / 10, Fs / 5, 0.7 * Fs, Fs, 1.4 * Fs, 100 * Fs],
  });
  tc._geometry = { Vb: { value: Vb, unit: 'm3' }, Ql: { value: 1e9, unit: '1' }, port };

  const sim = vented.simulateVented({ driver, environment: ENV, test_case: tc, derived });
  const rp = sim.results.reference_points;

  const hFbDb = rp[String(Fs)].spl_abs_db - rp[String(100 * Fs)].spl_abs_db;
  approx(hFbDb, -3.0103, 0.05, 'B4 |H(Fb)| vs plateau');

  const slopeDbOct = rp[String(Fs / 5)].spl_abs_db - rp[String(Fs / 10)].spl_abs_db;
  approx(slopeDbOct, 24.0824, 0.15, 'B4 slope +24.08 dB/oct');

  assert(rp[String(Fs)].excursion_m < rp[String(0.7 * Fs)].excursion_m * 0.25, 'Notch @Fb vs 0.7*Fb');
  assert(rp[String(Fs)].excursion_m < rp[String(1.4 * Fs)].excursion_m * 0.25, 'Notch @Fb vs 1.4*Fb');

  const peaks = sim.results.resonances_hz.filter(r => r.type === 'impedance_peak');
  assert.strictEqual(peaks.length, 2, 'B4 deve ter 2 picos de impedância');
  const fGeom = Math.sqrt(peaks[0].freq * peaks[1].freq);
  approx(fGeom, Fs, Fs * 0.015, 'sqrt(fL * fH) == Fb');
});

test('2.1 Perdas viscosas (~sqrt(f)) e de radiação (~f^2) no duto e efeito físico em Fb', () => {
  const port = vented.portMap(archVentedBFRD(true).geometry.port, ENV.rho0);
  const rv30 = vented.portViscousResistance(30, port, ENV.rho0);
  const rv120 = vented.portViscousResistance(120, port, ENV.rho0);
  assert(rv30 > 0 && rv120 > 0, 'Rap_visc > 0');
  approx(rv120 / rv30, 2.0, 1e-6, 'Rap_visc escala com sqrt(f)');

  const rr30 = vented.portRadiationResistance(30, port, ENV.rho0, ENV.c0);
  const rr120 = vented.portRadiationResistance(120, port, ENV.rho0, ENV.c0);
  assert(rr30 > 0 && rr120 > 0, 'Rap_rad > 0');
  approx(rr120 / rr30, 16.0, 1e-6, 'Rap_rad escala com f^2');

  const outNoVisc = solver.solve({ driver: BFRD_DRIVER, architecture: archVentedBFRD(false), test_case: makeTestCase() });
  const outWithVisc = solver.solve({ driver: BFRD_DRIVER, architecture: archVentedBFRD(true), test_case: makeTestCase() });
  const vNo = outNoVisc.results.reference_points['32.606'].air_velocity_m_s;
  const vYes = outWithVisc.results.reference_points['32.606'].air_velocity_m_s;
  assert(vYes < vNo, `Perda viscosa deve reduzir velocidade no duto em Fb (${vYes} < ${vNo})`);
  const xNo = outNoVisc.results.reference_points['32.606'].excursion_m;
  const xYes = outWithVisc.results.reference_points['32.606'].excursion_m;
  assert(xYes > xNo, `Perda viscosa deve elevar ligeiramente o vale de excursão em Fb (${xYes} > ${xNo})`);
});

test('3.1 Identidades de excursão/velocidade (BF-AUD-001)', () => {
  const out = solver.solve({ driver: BFRD_DRIVER, architecture: archVentedBFRD(true), test_case: makeTestCase() });
  assert.strictEqual(out.diagnostics.status, 'ok');
  assert.strictEqual(out.results.excursion_kind, RMS_DISPLACEMENT);
  for (let i = 0; i < out.results.freq_hz.length; i++) {
    const f = out.results.freq_hz[i];
    const v = out.results.velocity_m_s[i];
    const x = out.results.excursion_m[i];
    const xp = out.results.excursion_peak_m[i];
    approx(x, v / (2 * Math.PI * f), 1e-12, `vented x[${i}] = v/(2*pi*f)`);
    approx(xp, SQRT2 * x, 1e-12, `vented x_peak[${i}] = sqrt(2)*x`);
  }
  for (const [k, pt] of Object.entries(out.results.reference_points)) {
    const f = Number(k);
    assert.strictEqual(pt.excursion_kind, RMS_DISPLACEMENT);
    approx(pt.excursion_m, pt.velocity_m_s / (2 * Math.PI * f), 1e-12, `rp[${k}] x = v/(2*pi*f)`);
    approx(pt.excursion_peak_m, SQRT2 * pt.excursion_m, 1e-12, `rp[${k}] x_peak`);
  }
});

test('4.1 Modos de excitação (voltage, power, current) e Rg (BF-AUD-003)', () => {
  const arch = archVentedBFRD(true);
  const outV0 = solver.solve({ driver: BFRD_DRIVER, architecture: arch, test_case: makeTestCase({ type: 'voltage', val: 2.83, unit: 'V', rg: 0 }) });
  const outV10 = solver.solve({ driver: BFRD_DRIVER, architecture: arch, test_case: makeTestCase({ type: 'voltage', val: 2.83, unit: 'V', rg: 10 }) });
  assert(outV0.results.reference_points['1000'].spl_abs_db - outV10.results.reference_points['1000'].spl_abs_db > 5.0);
  assert(outV0.results.reference_points['50'].excursion_m > outV10.results.reference_points['50'].excursion_m);
  assert(outV0.results.reference_points['32.606'].air_velocity_m_s > outV10.results.reference_points['32.606'].air_velocity_m_s);
  assert(outV0.results.reference_points['50'].power_elec_w > outV10.results.reference_points['50'].power_elec_w);

  const v1W = Math.sqrt(BFRD_DRIVER.params.Re.value);
  const outP1 = solver.solve({ driver: BFRD_DRIVER, architecture: arch, test_case: makeTestCase({ type: 'power', val: 1.0, unit: 'W', rg: 0 }) });
  const outV1 = solver.solve({ driver: BFRD_DRIVER, architecture: arch, test_case: makeTestCase({ type: 'voltage', val: v1W, unit: 'V', rg: 0 }) });
  approx(outP1.results.reference_points['32.606'].spl_abs_db, outV1.results.reference_points['32.606'].spl_abs_db, 1e-12, 'power 1W == voltage sqrt(Re)');
  approx(outP1.results.reference_points['32.606'].air_velocity_m_s, outV1.results.reference_points['32.606'].air_velocity_m_s, 1e-12, 'power 1W vel == voltage sqrt(Re)');

  const outI0 = solver.solve({ driver: BFRD_DRIVER, architecture: arch, test_case: makeTestCase({ type: 'current', val: 1.0, unit: 'A', rg: 0 }) });
  const outI10 = solver.solve({ driver: BFRD_DRIVER, architecture: arch, test_case: makeTestCase({ type: 'current', val: 1.0, unit: 'A', rg: 10 }) });
  approx(outI0.results.reference_points['32.606'].spl_abs_db, outI10.results.reference_points['32.606'].spl_abs_db, 1e-12, 'current invariante a Rg (SPL)');
  approx(outI0.results.reference_points['32.606'].air_velocity_m_s, outI10.results.reference_points['32.606'].air_velocity_m_s, 1e-12, 'current invariante a Rg (vel)');
  const rgDiags = outI10.diagnostics.messages.filter(m => m.code === 'CURRENT_SOURCE_RG_IGNORED');
  assert.strictEqual(rgDiags.length, 1, 'CURRENT_SOURCE_RG_IGNORED deve aparecer exatamente 1 vez');
});

test('5.1 Passividade coerente (0 <= P_ac <= P_elec), cancelamento sub-Fb e SPL absoluto real (BF-AUD-004)', () => {
  const arch = archVentedBFRD(true);
  for (const exc of [
    { type: 'voltage', val: 2.83, unit: 'V' },
    { type: 'power', val: 50, unit: 'W' },
    { type: 'current', val: 1.5, unit: 'A' },
  ]) {
    const out = solver.solve({
      driver: BFRD_DRIVER,
      architecture: arch,
      test_case: makeTestCase({ type: exc.type, val: exc.val, unit: exc.unit }),
    });
    assert(Math.abs(out.results.reference_points['1000'].spl_abs_db - out.results.reference_points['1000'].spl_rel_db) > 60, 'spl_abs_db != spl_rel_db');
    for (let i = 0; i < out.results.freq_hz.length; i++) {
      const pac = out.results.power_acoustic_w[i];
      const pelec = out.results.power_elec_w[i];
      assert(pac >= -1e-12 && pac <= pelec + 1e-9, `vented ${exc.type} violou passividade em i=${i}: Pac=${pac}, Pelec=${pelec}`);
    }
  }

  // Cancelamento destrutivo abaixo de Fb: |U_cone + U_port| < |U_cone| + |U_port|
  const derived = solver.deriveAll(BFRD_DRIVER, ENV);
  const p = { ...BFRD_DRIVER.params };
  const pNum = Object.fromEntries(Object.entries(p).map(([k, v]) => [k, v.value]));
  pNum.Cms = derived.Cms; pNum.Rms = derived.Rms;
  const eff = vented.effectiveParams(pNum, derived, arch.geometry, ENV);
  const ptSub = vented.solveAt(15, 2.83, pNum, eff, ENV);
  const uSum = Math.hypot(ptSub.U_tot.re, ptSub.U_tot.im);
  const uIncoh = Math.hypot(ptSub.U_cone.re, ptSub.U_cone.im) + Math.hypot(ptSub.U_port.re, ptSub.U_port.im);
  assert(uSum < uIncoh * 0.5, `Abaixo de Fb (15 Hz) deve haver cancelamento acústico (${uSum} < ${uIncoh * 0.5})`);
});

test('6.1 Limites assintóticos Sp -> 0 => sealed e Vb -> inf => free_air (SPL abs, excursão, Ze)', () => {
  const tc = makeTestCase({ id: 'TC-VENT-LIM', points: 100 });
  const archTiny = archVentedBFRD(false);
  archTiny.geometry.port.diameter = { value: 0.001, unit: 'm' };
  const outTiny = solver.solve({ driver: BFRD_DRIVER, architecture: archTiny, test_case: tc });
  const outSealed = solver.solve({ driver: BFRD_DRIVER, architecture: { type: 'sealed', schema_version: '1.0', geometry: { Vb: { value: 0.07, unit: 'm3' }, Ql: { value: 7, unit: '1' } } }, test_case: tc });
  for (const f of [30, 50, 100, 1000]) {
    const a = outTiny.results.reference_points[String(f)];
    const b = outSealed.results.reference_points[String(f)];
    approx(a.spl_abs_db, b.spl_abs_db, 0.35, `Sp->0 spl_abs[${f}]`);
    assert(Math.abs(a.excursion_m - b.excursion_m) / b.excursion_m < 0.05, `Sp->0 exc[${f}]`);
  }

  const archBig = archVentedBFRD(true);
  archBig.geometry.Vb = { value: 100, unit: 'm3' };
  const outBig = solver.solve({ driver: BFRD_DRIVER, architecture: archBig, test_case: tc });
  const outFree = solver.solve({ driver: BFRD_DRIVER, architecture: { type: 'free_air', schema_version: '1.0', geometry: {} }, test_case: tc });
  for (const f of [30, 50, 100, 1000]) {
    const a = outBig.results.reference_points[String(f)];
    const b = outFree.results.reference_points[String(f)];
    approx(a.spl_abs_db, b.spl_abs_db, 0.15, `Vb->inf spl_abs[${f}]`);
    assert(Math.abs(a.excursion_m - b.excursion_m) / b.excursion_m < 0.02, `Vb->inf exc[${f}]`);
  }
});

console.log('---------------------------------------------------------------');
console.log(`  RESULTADO: ${passed} passed, ${failed} failed`);
console.log('---------------------------------------------------------------');
process.exit(failed > 0 ? 1 : 0);
