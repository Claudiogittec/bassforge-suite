#!/usr/bin/env node
/**
 * BFRD-01 Módulo 2 — Free-Air e Sealed (Circuito Eletromecânico Completo)
 *
 * Suíte independente analítica e adversarial para BF-AUD-001..004:
 *   1. Butterworth 2ª ordem fechada (Qtc = 1/sqrt(2), Le = 0, Rg = 0, Ql = 1e9)
 *   2. Free-Air analítico (Le = 0, Rg = 0): |H(Fs)| = Qts, |Ze(Fs)|, eta0 de Small, SPL 1W/1m
 *   3. Identidades de excursão/velocidade (BF-AUD-001) + limite DC de Hooke
 *   4. Modos de excitação (voltage, power, current) e Rg (BF-AUD-003)
 *   5. Passividade P_ac <= P_elec, SPL absoluto real e air_velocity_m_s === null (BF-AUD-004)
 *   6. Limite assintótico sealed (Vb = 100 m³) -> free_air
 *
 * Uso: node tests/bfrd-module2-freeair-sealed.test.js
 */

'use strict';

const assert = require('assert');
const path = require('path');

const solver = require(path.join(__dirname, '..', 'tools', 'bfrd-reference', 'solver.js'));
const consistency = require(path.join(__dirname, '..', 'tools', 'bfrd-reference', 'consistency.js'));
const freeAir = require(path.join(__dirname, '..', 'tools', 'bfrd-reference', 'physics', 'free-air.js'));
const sealed = require(path.join(__dirname, '..', 'tools', 'bfrd-reference', 'physics', 'sealed.js'));
const { RMS_DISPLACEMENT } = require(path.join(__dirname, '..', 'tools', 'bfrd-reference', 'conventions.js'));
const { P_REF_PA, SQRT2 } = require(path.join(__dirname, '..', 'tools', 'bfrd-reference', 'quantities.js'));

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

function makeIdealDriver({ Fs = 30, Re = 6.0, Qes = 0.45, Qms = 4.5, Mms = 0.12, Sd = 0.035, Xmax = 0.012, Le = 0 }) {
  const BL = Math.sqrt((2 * Math.PI * Fs * Mms * Re) / Qes);
  return {
    id: 'IDEAL-SYNTH',
    spec_version: '1.0.1',
    spec_hash: 'ideal-hash',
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

function makeTestCase({
  id = 'TC-M2',
  type = 'voltage',
  val = 2.83,
  unit = 'V',
  rg = 0,
  fStart = 5,
  fStop = 1000,
  points = 120,
  refFreqs = [20, 30, 50, 100, 1000],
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
    outputs_requested: ['spl_rel', 'spl_abs', 'excursion', 'excursion_peak', 'velocity', 'impedance', 'group_delay', 'power_elec', 'power_acoustic'],
  };
  if (rg !== undefined && rg !== null) {
    tc.excitation.source_impedance = { value: rg, unit: 'ohm' };
  }
  return tc;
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
console.log('  BFRD-01 MÓDULO 2 — FREE-AIR & SEALED ELETROMECÂNICO COMPLETO');
console.log('===============================================================');

test('1.1 Butterworth 2a ordem (Qtc = 1/sqrt(2), Le=0, Rg=0): -3.0103 dB @fc, +12.04 dB/oct e tau_g(fc)', () => {
  const driver = makeIdealDriver({ Fs: 30, Qes: 0.45, Qms: 4.5, Le: 0 });
  const derived = solver.deriveAll(driver, ENV);
  const Qts = derived.Qts;
  const targetQtc = Math.SQRT1_2;
  const alpha = (targetQtc / Qts) ** 2 - 1;
  const Vb = derived.Vas / alpha;
  const fc = driver.params.Fs.value * Math.sqrt(1 + alpha);

  const tc = makeTestCase({
    fStart: 1,
    fStop: 100 * fc,
    points: 200,
    refFreqs: [fc / 10, fc / 5, fc, 100 * fc],
  });
  tc._geometry = { Vb: { value: Vb, unit: 'm3' }, Ql: { value: 1e9, unit: '1' } };

  const sim = sealed.simulateSealed({ driver, environment: ENV, test_case: tc, derived });
  const rp = sim.results.reference_points;

  const hFcDb = rp[String(fc)].spl_abs_db - rp[String(100 * fc)].spl_abs_db;
  approx(hFcDb, -3.0103, 0.01, '|H(fc)| vs plateau');

  const slopeDbOct = rp[String(fc / 5)].spl_abs_db - rp[String(fc / 10)].spl_abs_db;
  approx(slopeDbOct, 12.0412, 0.05, 'Slope +12.04 dB/oct');

  // tau_g(fc) para Butterworth 2a ordem: sqrt(2) / (2 * pi * fc)
  const eff = sealed.effectiveParams(freeAir.extractDriverParams(driver), derived, tc._geometry, ENV);
  const excNorm = require('../tools/bfrd-reference/excitation.js').normalizeExcitation(tc.excitation);
  const gdFcMs = sealed.calcGroupDelayMs(fc, freeAir.extractDriverParams(driver), { Cms: eff.Cms, Rms: eff.Rms, boxImpedance: eff.boxImpedance }, ENV, excNorm);
  const expectedGdMs = (Math.SQRT2 / (2 * Math.PI * fc)) * 1000;
  approx(gdFcMs, expectedGdMs, expectedGdMs * 0.005, 'tau_g(fc) Butterworth 2a ordem');
});

test('2.1 Free-Air analítico (Le=0, Rg=0): |H(Fs)| = 20*log10(Qts), |Ze(Fs)|, eta0 Small (1972) e SPL 1W/1m', () => {
  const driver = makeIdealDriver({ Fs: 32, Re: 5.8, Qes: 0.42, Qms: 4.0, Le: 0 });
  const derived = solver.deriveAll(driver, ENV);
  const p = freeAir.extractDriverParams(driver);
  const fPass = 3200; // 100 * Fs

  const tc = makeTestCase({
    type: 'power',
    val: 1.0,
    unit: 'W',
    fStart: 5,
    fStop: 5000,
    points: 160,
    refFreqs: [p.Fs, fPass, 1000],
  });

  const sim = freeAir.simulateFreeAir({ driver, environment: ENV, test_case: tc, derived });
  const rp = sim.results.reference_points;

  const relAtFs = rp[String(p.Fs)].spl_abs_db - rp[String(fPass)].spl_abs_db;
  approx(relAtFs, 20 * Math.log10(derived.Qts), 0.01, '|H(Fs)| = 20*log10(Qts)');

  const zeFs = rp[String(p.Fs)].impedance;
  const expectedZeFs = p.Re * (1 + p.Qms / p.Qes);
  approx(Math.hypot(zeFs.re, zeFs.im), expectedZeFs, 1e-6, '|Ze(Fs)| = Re*(1 + Qms/Qes)');

  // Eficiência de referência de Small (1972): eta0 = (4*pi^2 / c0^3) * (Fs^3 * Vas / Qes)
  const eta0Small = (4 * Math.PI * Math.PI / Math.pow(ENV.c0, 3)) * (Math.pow(p.Fs, 3) * derived.Vas / p.Qes);
  const etaPass = rp[String(fPass)].power_acoustic_w / rp[String(fPass)].power_elec_w;
  approx(etaPass, eta0Small, eta0Small * 1e-3, 'Small (1972) eta0 no plateau');

  // SPL absoluto 1W/1m em campo hemisférico 2pi no plateau
  const expectedSpl1W = 10 * Math.log10((eta0Small * ENV.rho0 * ENV.c0) / (2 * Math.PI * P_REF_PA * P_REF_PA));
  approx(rp[String(fPass)].spl_abs_db, expectedSpl1W, 0.02, 'SPL absoluto 1W/1m (2pi) no plateau');
});

test('3.1 Identidades de excursão/velocidade (BF-AUD-001) + limite DC de Hooke (f=0.01 Hz)', () => {
  for (const arch of [
    { type: 'free_air', schema_version: '1.0', geometry: {} },
    { type: 'sealed', schema_version: '1.0', geometry: { Vb: { value: 0.05, unit: 'm3' }, Ql: { value: 7, unit: '1' } } },
  ]) {
    const out = solver.solve({
      driver: BFRD_DRIVER,
      architecture: arch,
      test_case: makeTestCase({ id: `TC-EXC-${arch.type}` }),
    });
    assert.strictEqual(out.diagnostics.status, 'ok');
    assert.strictEqual(out.results.excursion_kind, RMS_DISPLACEMENT);
    for (let i = 0; i < out.results.freq_hz.length; i++) {
      const f = out.results.freq_hz[i];
      const v = out.results.velocity_m_s[i];
      const x = out.results.excursion_m[i];
      const xp = out.results.excursion_peak_m[i];
      approx(x, v / (2 * Math.PI * f), 1e-12, `${arch.type} x = v/(2*pi*f)`);
      approx(xp, SQRT2 * x, 1e-12, `${arch.type} x_peak = sqrt(2)*x_rms`);
    }
    for (const [k, pt] of Object.entries(out.results.reference_points)) {
      const f = Number(k);
      assert.strictEqual(pt.excursion_kind, RMS_DISPLACEMENT);
      approx(pt.excursion_m, pt.velocity_m_s / (2 * Math.PI * f), 1e-12, `${arch.type} rp[${k}] x = v/(2*pi*f)`);
      approx(pt.excursion_peak_m, SQRT2 * pt.excursion_m, 1e-12, `${arch.type} rp[${k}] x_peak`);
    }
  }

  // Limite DC (Hooke): x_rms -> (BL * V * Cms_tot) / (Re + Rg)
  const driver = makeIdealDriver({ Fs: 30, Re: 6.0, Qes: 0.4, Qms: 4.0, Le: 0 });
  const derived = solver.deriveAll(driver, ENV);
  const p = freeAir.extractDriverParams(driver);
  const V = 10.0;
  const Rg = 2.0;
  const tcDc = makeTestCase({ val: V, rg: Rg, fStart: 0.01, fStop: 1000, points: 100, refFreqs: [0.01, 1000] });
  tcDc._geometry = { Vb: { value: 0.04, unit: 'm3' }, Ql: { value: 1e6, unit: '1' } };
  const eff = sealed.effectiveParams(p, derived, tcDc._geometry, ENV);
  const sim = sealed.simulateSealed({ driver, environment: ENV, test_case: tcDc, derived });
  const xDc = sim.results.reference_points['0.01'].excursion_m;
  const xHooke = (p.BL * V * eff.Cms_tot) / (p.Re + Rg);
  approx(xDc, xHooke, xHooke * 1e-3, 'Limite DC Hooke x = BL*V*Cms_tot/(Re+Rg)');
});

test('4.1 Modos de excitação (voltage, power, current) e source_impedance Rg (BF-AUD-003)', () => {
  const arch = { type: 'sealed', schema_version: '1.0', geometry: { Vb: { value: 0.05, unit: 'm3' }, Ql: { value: 7, unit: '1' } } };
  const outV0 = solver.solve({ driver: BFRD_DRIVER, architecture: arch, test_case: makeTestCase({ type: 'voltage', val: 2.83, unit: 'V', rg: 0 }) });
  const outV10 = solver.solve({ driver: BFRD_DRIVER, architecture: arch, test_case: makeTestCase({ type: 'voltage', val: 2.83, unit: 'V', rg: 10 }) });
  assert(outV0.results.reference_points['1000'].spl_abs_db - outV10.results.reference_points['1000'].spl_abs_db > 5.0);
  assert(outV0.results.reference_points['50'].spl_abs_db - outV10.results.reference_points['50'].spl_abs_db > 1.0);
  assert(outV0.results.reference_points['50'].excursion_m > outV10.results.reference_points['50'].excursion_m);
  assert(outV0.results.reference_points['50'].power_elec_w > outV10.results.reference_points['50'].power_elec_w);

  // Power 1W == Voltage sqrt(Re) V
  const v1W = Math.sqrt(BFRD_DRIVER.params.Re.value);
  const outP1 = solver.solve({ driver: BFRD_DRIVER, architecture: arch, test_case: makeTestCase({ type: 'power', val: 1.0, unit: 'W', rg: 0 }) });
  const outV1 = solver.solve({ driver: BFRD_DRIVER, architecture: arch, test_case: makeTestCase({ type: 'voltage', val: v1W, unit: 'V', rg: 0 }) });
  approx(outP1.results.reference_points['30'].spl_abs_db, outV1.results.reference_points['30'].spl_abs_db, 1e-12, 'power 1W == voltage sqrt(Re)');
  approx(outP1.results.reference_points['30'].excursion_m, outV1.results.reference_points['30'].excursion_m, 1e-12, 'power 1W exc == voltage sqrt(Re)');

  // Shift de Qes_eff = Qes * (1 + Rg/Re) em free_air ideal (Le=0)
  const ideal = makeIdealDriver({ Fs: 30, Re: 5.0, Qes: 0.4, Qms: 4.0, Le: 0 });
  const idealDerived = solver.deriveAll(ideal, ENV);
  const rgShift = 5.0;
  const qesEff = 0.4 * (1 + rgShift / 5.0);
  const qtsEff = (qesEff * 4.0) / (qesEff + 4.0);
  const tcShift = makeTestCase({ val: 2.83, rg: rgShift, fStart: 5, fStop: 5000, points: 120, refFreqs: [30, 3000] });
  const simShift = freeAir.simulateFreeAir({ driver: ideal, environment: ENV, test_case: tcShift, derived: idealDerived });
  const peakShiftDb = simShift.results.reference_points['30'].spl_abs_db - simShift.results.reference_points['3000'].spl_abs_db;
  approx(peakShiftDb, 20 * Math.log10(qtsEff), 0.01, 'Shift Qts_eff com Rg > 0');

  // Current 1A: invariante a Rg + diagnóstico único + pico controlado apenas por Qms
  const outI0 = solver.solve({ driver: BFRD_DRIVER, architecture: { type: 'free_air', schema_version: '1.0', geometry: {} }, test_case: makeTestCase({ type: 'current', val: 1.0, unit: 'A', rg: 0 }) });
  const outI10 = solver.solve({ driver: BFRD_DRIVER, architecture: { type: 'free_air', schema_version: '1.0', geometry: {} }, test_case: makeTestCase({ type: 'current', val: 1.0, unit: 'A', rg: 10 }) });
  approx(outI0.results.reference_points['30'].spl_abs_db, outI10.results.reference_points['30'].spl_abs_db, 1e-12, 'current invariante a Rg (SPL)');
  approx(outI0.results.reference_points['30'].excursion_m, outI10.results.reference_points['30'].excursion_m, 1e-12, 'current invariante a Rg (exc)');
  const rgDiags = outI10.diagnostics.messages.filter(m => m.code === 'CURRENT_SOURCE_RG_IGNORED');
  assert.strictEqual(rgDiags.length, 1, 'CURRENT_SOURCE_RG_IGNORED deve aparecer exatamente 1 vez');

  const tcCurrIdeal = makeTestCase({ type: 'current', val: 1.0, unit: 'A', rg: 0, fStart: 5, fStop: 5000, points: 120, refFreqs: [30, 3000] });
  const simCurrIdeal = freeAir.simulateFreeAir({ driver: ideal, environment: ENV, test_case: tcCurrIdeal, derived: idealDerived });
  const peakCurrDb = simCurrIdeal.results.reference_points['30'].spl_abs_db - simCurrIdeal.results.reference_points['3000'].spl_abs_db;
  approx(peakCurrDb, 20 * Math.log10(ideal.params.Qms.value), 0.01, 'Fonte de corrente: pico @Fs governado por Qms');
});

test('5.1 Passividade (0 <= P_ac <= P_elec), SPL absoluto real e air_velocity_m_s === null (BF-AUD-004)', () => {
  for (const arch of [
    { type: 'free_air', schema_version: '1.0', geometry: {} },
    { type: 'sealed', schema_version: '1.0', geometry: { Vb: { value: 0.05, unit: 'm3' }, Ql: { value: 7, unit: '1' } } },
  ]) {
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
      assert.strictEqual(out.results.air_velocity_m_s, null, `${arch.type} air_velocity_m_s deve ser null`);
      const unsupported = out.diagnostics.messages.filter(m => m.code === 'OUTPUT_UNSUPPORTED' && m.field === 'air_velocity_m_s');
      assert.strictEqual(unsupported.length, 1, `${arch.type} deve emitir 1 diagnóstico OUTPUT_UNSUPPORTED`);
      assert(Math.abs(out.results.reference_points['1000'].spl_abs_db - out.results.reference_points['1000'].spl_rel_db) > 60, 'spl_abs_db != spl_rel_db');

      for (let i = 0; i < out.results.freq_hz.length; i++) {
        const pac = out.results.power_acoustic_w[i];
        const pelec = out.results.power_elec_w[i];
        assert(pac >= -1e-12 && pac <= pelec + 1e-9, `${arch.type} ${exc.type} violou passividade em i=${i}: Pac=${pac}, Pelec=${pelec}`);
      }
    }
  }
});

test('6.1 Limite assintótico sealed (Vb = 100 m³) -> free_air em todas as curvas', () => {
  const tc = makeTestCase({ id: 'TC-ASYMP', points: 100 });
  const outFree = solver.solve({ driver: BFRD_DRIVER, architecture: { type: 'free_air', schema_version: '1.0', geometry: {} }, test_case: tc });
  const outBig = solver.solve({ driver: BFRD_DRIVER, architecture: { type: 'sealed', schema_version: '1.0', geometry: { Vb: { value: 100, unit: 'm3' }, Ql: { value: 7, unit: '1' } } }, test_case: tc });

  for (let i = 0; i < outFree.results.freq_hz.length; i++) {
    approx(outBig.results.spl_abs_db[i], outFree.results.spl_abs_db[i], 0.05, `spl_abs_db[${i}]`);
    approx(outBig.results.spl_rel_db[i], outFree.results.spl_rel_db[i], 0.05, `spl_rel_db[${i}]`);
    approx(outBig.results.group_delay_ms[i], outFree.results.group_delay_ms[i], 0.15, `group_delay_ms[${i}]`);
    const relExc = Math.abs(outBig.results.excursion_m[i] - outFree.results.excursion_m[i]) / Math.max(1e-12, outFree.results.excursion_m[i]);
    assert(relExc < 0.01, `excursion_m[${i}] relDiff=${relExc}`);
    const zF = Math.hypot(outFree.results.impedance[i].re, outFree.results.impedance[i].im);
    const zB = Math.hypot(outBig.results.impedance[i].re, outBig.results.impedance[i].im);
    assert(Math.abs(zB - zF) / zF < 0.01, `|Ze|[${i}]`);
  }
});

console.log('---------------------------------------------------------------');
console.log(`  RESULTADO: ${passed} passed, ${failed} failed`);
console.log('---------------------------------------------------------------');
process.exit(failed > 0 ? 1 : 0);
