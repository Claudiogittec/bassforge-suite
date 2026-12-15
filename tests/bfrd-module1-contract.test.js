#!/usr/bin/env node
/**
 * BFRD-01 — Módulo 1: Testes Independentes do Contrato de Excitação & Grandezas Físicas
 *
 * Sem dependência de src/. Valida io.js, excitation.js, quantities.js e consistency.js (T3.9).
 * Uso: node tests/bfrd-module1-contract.test.js
 */

'use strict';

const assert = require('assert');
const path = require('path');

const REF_DIR = path.resolve(__dirname, '..', 'tools', 'bfrd-reference');
const io = require(path.join(REF_DIR, 'io.js'));
const consistency = require(path.join(REF_DIR, 'consistency.js'));
const excitation = require(path.join(REF_DIR, 'excitation.js'));
const quantities = require(path.join(REF_DIR, 'quantities.js'));
const driver = require(path.join(__dirname, '..', 'engineering', 'bfrd', 'BFRD-01.json'));

let passed = 0;
let failed = 0;

function runTest(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  [PASS] ${name}`);
  } catch (err) {
    failed++;
    console.error(`  [FAIL] ${name}: ${err.message}`);
  }
}

function makeBaseInput(excOverride) {
  return {
    driver: {
      id: driver.id,
      spec_version: driver.spec_version || '1.0',
      spec_hash: driver.spec_hash || 'bfrd01-test-spec-hash',
      params: driver.params,
    },
    environment: driver.environment,
    architecture: {
      type: 'sealed',
      schema_version: '1.0',
      geometry: { Vb: { value: 0.030, unit: 'm3' } },
    },
    test_case: {
      id: 'TC-MOD1-001',
      excitation: excOverride || {
        type: 'voltage',
        value: { value: 2.83, unit: 'V' },
        source_impedance: { value: 0, unit: 'ohm' },
      },
      frequency_grid: {
        type: 'log',
        start: { value: 10, unit: 'Hz' },
        stop: { value: 500, unit: 'Hz' },
        points: 100,
      },
      reference_frequencies: [{ value: 100, unit: 'Hz' }],
      outputs_requested: ['spl_rel', 'spl_abs', 'excursion', 'excursion_peak', 'velocity', 'impedance', 'power_elec', 'power_acoustic'],
    },
  };
}

console.log('\n===============================================================');
console.log('  BFRD-01 MÓDULO 1 — CONTRATO DE EXCITAÇÃO & GRANDEZAS FÍSICAS');
console.log('===============================================================');

runTest('1.1 Rejeita incompatibilidade entre excitation.type e value.unit', () => {
  const badPairs = [
    ['voltage', 'A'], ['voltage', 'W'],
    ['current', 'V'], ['current', 'W'],
    ['power',   'V'], ['power',   'A'],
  ];
  for (const [type, unit] of badPairs) {
    const inp = makeBaseInput({ type, value: { value: 2.0, unit }, source_impedance: { value: 0, unit: 'ohm' } });
    assert.throws(() => io.validateInput(inp), err => err && err.code === 'IO_EXCITATION_UNIT_MISMATCH',
      `Deveria rejeitar ${type} com unidade ${unit} com IO_EXCITATION_UNIT_MISMATCH`);
  }
});

runTest('1.2 Rejeita excitation.value inválido e source_impedance inválido', () => {
  assert.throws(() => io.validateInput(makeBaseInput({
    type: 'power', value: { value: 0, unit: 'W' },
  })), err => err && err.code === 'IO_EXCITATION_VALUE_INVALID');
  assert.throws(() => io.validateInput(makeBaseInput({
    type: 'voltage', value: { value: -1, unit: 'V' },
  })), err => err && err.code === 'IO_EXCITATION_VALUE_INVALID');
  assert.throws(() => io.validateInput(makeBaseInput({
    type: 'voltage', value: { value: 2.83, unit: 'V' }, source_impedance: { value: -0.5, unit: 'ohm' },
  })), err => err && err.code === 'IO_SOURCE_IMPEDANCE_INVALID');
  assert.throws(() => io.validateInput(makeBaseInput({
    type: 'voltage', value: { value: 2.83, unit: 'V' }, source_impedance: { value: 4, unit: 'V' },
  })), err => err && err.code === 'IO_SOURCE_IMPEDANCE_INVALID');
});

runTest('1.3 Aceita voltage/V, current/A e power/W com source_impedance omitido ou >= 0', () => {
  assert.strictEqual(io.validateInput(makeBaseInput({ type: 'voltage', value: { value: 2.83, unit: 'V' } })), true);
  assert.strictEqual(io.validateInput(makeBaseInput({ type: 'current', value: { value: 0.5, unit: 'A' }, source_impedance: { value: 10, unit: 'ohm' } })), true);
  assert.strictEqual(io.validateInput(makeBaseInput({ type: 'power', value: { value: 1.0, unit: 'W' }, source_impedance: { value: 0, unit: 'ohm' } })), true);
});

runTest('2.1 Voltage: Rg=0 vs Rg=10 ohm produzem corrente, V_term e P_elec distintos', () => {
  const Ze = { re: 8.5, im: 3.2 };
  const Re = 5.8;
  const e0 = excitation.normalizeExcitation({ type: 'voltage', value: { value: 10, unit: 'V' }, source_impedance: { value: 0, unit: 'ohm' } });
  const e10 = excitation.normalizeExcitation({ type: 'voltage', value: { value: 10, unit: 'V' }, source_impedance: { value: 10, unit: 'ohm' } });
  const r0 = excitation.resolveExcitationAtFreq(e0, Ze, Re);
  const r10 = excitation.resolveExcitationAtFreq(e10, Ze, Re);

  assert(r0.I.mag > r10.I.mag, 'Rg=10 ohm deve reduzir corrente em modo tensão');
  assert(r0.V_term.mag > r10.V_term.mag, 'Rg=10 ohm deve reduzir tensão nos terminais');
  assert(r0.P_elec_w > r10.P_elec_w, 'Rg=10 ohm deve reduzir potência ativa entregue');
  assert(Math.abs(r0.V_term.mag - 10) < 1e-9, 'Rg=0 implica V_term == V_source');
  assert.strictEqual(r0.diagnostics.length, 0);
});

runTest('2.2 Power (1A): V_source=sqrt(P*Re) como Thévenin, P_elec varia com Ze(f)', () => {
  const Re = 5.8;
  const P = 10;
  const Veq = Math.sqrt(P * Re);
  const ZeLow = { re: 6.0, im: 0.5 };
  const ZeRes = { re: 45.0, im: 0.0 };
  const ePow = excitation.normalizeExcitation({ type: 'power', value: { value: P, unit: 'W' }, source_impedance: { value: 2, unit: 'ohm' } });
  const eVolt = excitation.normalizeExcitation({ type: 'voltage', value: { value: Veq, unit: 'V' }, source_impedance: { value: 2, unit: 'ohm' } });

  const rpLow = excitation.resolveExcitationAtFreq(ePow, ZeLow, Re);
  const rvLow = excitation.resolveExcitationAtFreq(eVolt, ZeLow, Re);
  const rpRes = excitation.resolveExcitationAtFreq(ePow, ZeRes, Re);

  assert(Math.abs(rpLow.V_source_rms - Veq) < 1e-12);
  assert(Math.abs(rpLow.I.mag - rvLow.I.mag) < 1e-12, 'Power (1A) deve coincidir com voltage equivalente');
  assert(Math.abs(rpLow.P_elec_w - rpRes.P_elec_w) > 1.0, 'P_elec(f) deve variar com Ze(f), não ser constante');
});

runTest('2.3 Current: corrente invariante a Rg, distingue V_term vs V_compliance e emite diagnóstico se Rg>0', () => {
  const Ze = { re: 6.2, im: 2.0 };
  const Re = 5.8;
  const c0 = excitation.normalizeExcitation({ type: 'current', value: { value: 1.5, unit: 'A' }, source_impedance: { value: 0, unit: 'ohm' } });
  const c10 = excitation.normalizeExcitation({ type: 'current', value: { value: 1.5, unit: 'A' }, source_impedance: { value: 10, unit: 'ohm' } });
  const r0 = excitation.resolveExcitationAtFreq(c0, Ze, Re);
  const r10 = excitation.resolveExcitationAtFreq(c10, Ze, Re);

  assert(Math.abs(r0.I.mag - 1.5) < 1e-12 && Math.abs(r10.I.mag - 1.5) < 1e-12, 'Corrente ideal não varia com Rg');
  assert(Math.abs(r0.V_term.mag - r10.V_term.mag) < 1e-12, 'V_term depende apenas de I e Ze');
  assert(r10.V_compliance_rms > r10.V_term.mag, 'V_compliance = I*|Ze+Rg| deve superar V_term quando Rg>0');
  assert(r10.diagnostics.some(d => d.code === 'CURRENT_SOURCE_RG_IGNORED' && d.level === 'warning'),
    'Rg > 0 em modo current deve emitir diagnóstico CURRENT_SOURCE_RG_IGNORED');
});

runTest('3.1 Grandezas SI: deslocamento RMS != velocidade, peak = sqrt(2)*rms, Xmax usa peak', () => {
  const vRms = 0.25; // m/s
  const f = 40; // Hz
  const xRms = quantities.displacementRmsFromVelocity(vRms, f);
  const xPeak = quantities.displacementPeakFromRms(xRms);
  assert(Math.abs(xRms - vRms / (2 * Math.PI * f)) < 1e-12);
  assert(Math.abs(xRms - vRms) > 0.2, 'Deslocamento nunca pode igualar velocidade em 40 Hz');
  assert(Math.abs(xPeak - Math.SQRT2 * xRms) < 1e-12);
  assert(Math.abs(quantities.xmaxUtilization(xPeak, 0.010) - xPeak / 0.010) < 1e-12);
});

runTest('3.2 Modelo compacto 2pi (1 m): SPL_abs, SPL_rel e passividade P_ac <= P_elec', () => {
  const env = consistency.REF_ENV;
  const p = consistency.REF_PRIMARY;
  const Cms = consistency.deriveCms(p);
  const Rms = consistency.deriveRms(p);
  const BL = consistency.deriveBL(p);
  const V = 2.83;

  const spls = [];
  for (const f of [30, 50, 100, 200]) {
    const w = 2 * Math.PI * f;
    const Zm_re = Rms, Zm_im = w * p.Mms - 1 / (w * Cms);
    const Zm2 = Zm_re * Zm_re + Zm_im * Zm_im;
    const Zmot_re = (BL * BL * Zm_re) / Zm2, Zmot_im = -(BL * BL * Zm_im) / Zm2;
    const Ze = { re: p.Re + Zmot_re, im: w * p.Le + Zmot_im };
    const exc = excitation.resolveExcitationAtFreq(
      excitation.normalizeExcitation({ type: 'voltage', value: { value: V, unit: 'V' } }),
      Ze,
      p.Re,
    );
    // v_rms = BL * I / Zm
    const numRe = BL * exc.I.re, numIm = BL * exc.I.im;
    const vRe = (numRe * Zm_re + numIm * Zm_im) / Zm2;
    const vIm = (numIm * Zm_re - numRe * Zm_im) / Zm2;
    const vMag = Math.hypot(vRe, vIm);
    const U_rms = p.Sd * vMag;
    const P_ac = quantities.acousticPowerCompact2Pi(U_rms, f, env);
    const spl = quantities.splAbsCompact2Pi(U_rms, f, env, 1.0);
    spls.push(spl);
    assert(Number.isFinite(spl) && spl > 60 && spl < 120, `SPL_abs plausível em ${f} Hz: ${spl}`);
    assert.strictEqual(quantities.verifyPassivity(P_ac, exc.P_elec_w), true,
      `Passividade violada em ${f} Hz: P_ac=${P_ac} > P_elec=${exc.P_elec_w}`);
  }
  assert(Math.abs(quantities.splRelFromAbs(spls[0], spls[2]) - (spls[0] - spls[2])) < 1e-12);
});

runTest('3.3 Campos não suportados retornam null com diagnóstico explícito (nunca 0)', () => {
  const u = quantities.unsupportedOutput('power_acoustic_w', 'não calculado na topologia');
  assert.strictEqual(u.value, null);
  assert.strictEqual(u.diagnostic.code, 'OUTPUT_UNSUPPORTED');
  assert.strictEqual(u.diagnostic.level, 'warning');
  const res = io.buildResults({
    freq_hz: [20, 40],
    arrays: { spl_rel_db: [-3, 0], spl_abs_db: null, power_acoustic_w: null },
    resonances: [],
    reference_points: {},
    excursion_kind: 'rms_displacement',
  });
  assert.strictEqual(res.spl_abs_db, null);
  assert.strictEqual(res.power_acoustic_w, null);
});

runTest('4.1 T3.9 verifica identidades dimensionais T/S em SI e rejeita inconsistência', () => {
  const ok = consistency.runConsistency(consistency.REF_PRIMARY, consistency.REF_ENV);
  const t39ok = ok.checks.find(c => c.id === 'T3.9');
  assert(t39ok && t39ok.passed === true, `T3.9 deveria passar para REF_PRIMARY: ${JSON.stringify(t39ok)}`);

  const broken = Object.assign({}, consistency.REF_PRIMARY, { BL: 12.0 });
  const bad = consistency.runConsistency(broken, consistency.REF_ENV);
  const t39bad = bad.checks.find(c => c.id === 'T3.9');
  assert(t39bad && t39bad.passed === false, 'T3.9 deveria reprovar BL dimensionalmente inconsistente');
});

console.log('---------------------------------------------------------------');
console.log(`  RESULTADO: ${passed} passed, ${failed} failed`);
console.log('---------------------------------------------------------------\n');
process.exit(failed > 0 ? 1 : 0);
