#!/usr/bin/env node
/**
 * BassForge Forensic Audit — Trilha 6: Paridade Motor Principal vs Solver Satélite BFRD
 * (PAR-FOR-003, PAR-FOR-007, PAR-FOR-008, PAR-FOR-009)
 *
 * Uso: node tests/forensic-bfrd-parity.test.js
 */
'use strict';

const fs = require('fs');
const path = require('path');
const assert = require('assert');

const ROOT = path.resolve(__dirname, '..');
const solver = require(path.join(ROOT, 'tools/bfrd-reference/solver.js'));
const planarSat = require(path.join(ROOT, 'tools/bfrd-reference/physics/planar-horn.js'));
const bfrdCat = JSON.parse(fs.readFileSync(path.join(ROOT, 'engineering/bfrd/BFRD-01.json'), 'utf8'));
const planarSqProj = JSON.parse(fs.readFileSync(path.join(ROOT, 'engineering/bfrd/reference-projects/planar-euclides/PLANAR-SQ-001.json'), 'utf8'));

let passed = 0;
function test(name, fn) {
  try {
    fn();
    console.log(`[PASS] ${name}`);
    passed++;
  } catch (err) {
    console.error(`[FAIL] ${name}: ${err.stack || err.message}`);
    process.exitCode = 1;
  }
}

const BFRD_DRIVER = {
  id: 'BFRD-01',
  spec_version: '1.0.1',
  spec_hash: planarSqProj.driver.spec_hash,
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

function makePlanarInput(style = 'round', envOverride = null) {
  const inp = {
    driver: BFRD_DRIVER,
    architecture: {
      type: 'planar_horn', schema_version: '1.0',
      geometry: {
        V_rear: { value: 0.04, unit: 'm3' },
        throat_area: { value: 0.12, unit: 'm2' },
        mouth_area: { value: 0.12, unit: 'm2' },
        length: { value: 0.25, unit: 'm' },
        flare_type: 'conical',
        planar_style: style,
        rear_mode: 'vented',
        Ql: { value: 7, unit: '1' },
        rear_vent: { area: { value: 0.008, unit: 'm2' }, length: { value: 0.19, unit: 'm' }, k_factor: 0.732, viscous_losses: false },
      },
    },
    test_case: {
      id: 'TC-PAR',
      excitation: { type: 'voltage', value: { value: 2.83, unit: 'V' }, source_impedance: { value: 0, unit: 'ohm' } },
      frequency_grid: { type: 'log', start: { value: 5, unit: 'Hz' }, stop: { value: 1000, unit: 'Hz' }, points: 220 },
      reference_frequencies: [20, 45, 60, 100, 200].map(f => ({ value: f, unit: 'Hz' })),
      outputs_requested: ['spl_rel', 'spl_abs', 'excursion', 'excursion_peak', 'velocity', 'impedance', 'air_velocity', 'group_delay', 'power_elec', 'power_acoustic'],
    },
  };
  if (envOverride) inp.environment = envOverride;
  return inp;
}

test('PAR-FOR-003: planar-horn.js distingue planar_style="round" de "square" (acoplamento na garganta)', () => {
  const resRound = solver.solve(makePlanarInput('round'));
  const resSquare = solver.solve(makePlanarInput('square'));
  assert.strictEqual(resRound.diagnostics.status, 'ok');
  assert.strictEqual(resSquare.diagnostics.status, 'ok');
  const vRound = resRound.results.air_velocity_m_s[80];
  const vSquare = resSquare.results.air_velocity_m_s[80];
  assert(Math.abs(vRound - vSquare) > 0.02, `round (${vRound.toFixed(4)}) não deve ser coagido para square (${vSquare.toFixed(4)})`);
});

test('PAR-FOR-007: solver.js emite aviso não-fatal ENV_T_MISMATCH quando ambiente difere de REF_ENV', () => {
  const inp = makePlanarInput('square', {
    P0: { value: 101325, unit: 'Pa' },
    T: { value: 35, unit: 'degC' },
    c0: { value: 352.0, unit: 'm/s' },
    rho0: { value: 1.145, unit: 'kg/m3' },
  });
  const res = solver.solve(inp);
  assert.strictEqual(res.diagnostics.status, 'ok');
  const hasWarn = (res.diagnostics.messages || []).some(m => m.code === 'ENV_T_MISMATCH' && m.level === 'warn');
  assert(hasWarn, 'Esperado diagnóstico ENV_T_MISMATCH quando environment != REF_ENV');
});

test('PAR-FOR-008: rearVentRadiationR lê vent.Sp sem campo morto area_m2', () => {
  const r = planarSat.rearVentRadiationR(50, { Sp: 0.01 }, 1.2041, 343.2);
  assert(Number.isFinite(r) && r > 0);
  const srcPlanar = fs.readFileSync(path.join(ROOT, 'tools/bfrd-reference/physics/planar-horn.js'), 'utf8');
  assert(!srcPlanar.includes('vent.area_m2'), 'Campo morto vent.area_m2 deve ter sido substituído por vent.Sp');
});

test('PAR-FOR-009: analyzeTransferAlignment aplica lpfMag e buildPlanarAcousticModel aceita Fs >= 1 Hz', () => {
  const src03c = fs.readFileSync(path.join(ROOT, 'src/sim/03c-physics-solver.js'), 'utf8');
  const src03b = fs.readFileSync(path.join(ROOT, 'src/sim/03b-physics-bp-planar.js'), 'utf8');
  assert(src03c.includes('* hpfMag * lpfMag'), 'analyzeTransferAlignment deve multiplicar lpfMag');
  assert(src03b.includes('const Fs = Math.max(1.0, p.Fs || 40.0);'), 'buildPlanarAcousticModel deve usar piso Fs >= 1.0');
});

console.log(`\nResumo forensic-bfrd-parity: ${passed} testes aprovados.`);
if (process.exitCode && process.exitCode !== 0) process.exit(process.exitCode);
