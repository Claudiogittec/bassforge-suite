#!/usr/bin/env node
/**
 * BFRD-01 Módulo 4 — Harmonização BP4 / BP6 Paralela / Planar Horn
 *
 * Suíte independente (analítica + adversarial) para as três topologias
 * restantes, espelhando as convenções dos Módulos 2/3:
 *   1. Identidades de velocidade/excursão RMS/pico e SPL absoluto real
 *   2. Modos de excitação (voltage, power, current) e source_impedance Rg
 *   3. Passividade 0 <= P_ac <= P_elec e campos não suportados (null + diag)
 *   4. Perdas viscosas opt-in (port.viscous_losses) em bp4/bp6/planar
 *   5. Paridade de limite com vented no duto viscoso (bp4 e bp6)
 *   6. Caso degenerado bp6 preservado com piso finito + aviso
 *
 * Uso: node tests/bfrd-module4-bandpass-planar.test.js
 */

'use strict';

const assert = require('assert');
const path = require('path');

const solver = require(path.join(__dirname, '..', 'tools', 'bfrd-reference', 'solver.js'));
const consistency = require(path.join(__dirname, '..', 'tools', 'bfrd-reference', 'consistency.js'));
const bp4 = require(path.join(__dirname, '..', 'tools', 'bfrd-reference', 'physics', 'bp4.js'));
const bp6 = require(path.join(__dirname, '..', 'tools', 'bfrd-reference', 'physics', 'bp6.js'));
const planar = require(path.join(__dirname, '..', 'tools', 'bfrd-reference', 'physics', 'planar-horn.js'));
const { RMS_DISPLACEMENT } = require(path.join(__dirname, '..', 'tools', 'bfrd-reference', 'conventions.js'));
const { SQRT2 } = require(path.join(__dirname, '..', 'tools', 'bfrd-reference', 'quantities.js'));

const ENV = consistency.REF_ENV;

const BFRD_DRIVER = {
  id: 'BFRD-01',
  spec_version: '1.0.1',
  spec_hash: 'test-hash-m4',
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

function makePort({ diameter = 0.08, length = 0.15, viscous = false } = {}) {
  return {
    shape: 'cylindrical', count: 1,
    diameter: { value: diameter, unit: 'm' },
    length: { value: length, unit: 'm' },
    k_factor: 0.732, routing: 'straight', wall_proximity: 'free',
    viscous_losses: viscous === true,
  };
}

function archBp4(viscous = false) {
  return {
    type: 'bp4', schema_version: '1.0',
    geometry: {
      V_rear: { value: 0.04, unit: 'm3' },
      V_front: { value: 0.02, unit: 'm3' },
      Fb: { value: 60, unit: 'Hz' },
      Ql: { value: 7, unit: '1' },
      port: makePort({ diameter: 0.08, length: 0.15, viscous }),
    },
  };
}

function archBp6(viscousRear = false, viscousFront = false) {
  return {
    type: 'bp6_parallel', schema_version: '1.0',
    geometry: {
      V_rear: { value: 0.03, unit: 'm3' },
      V_front: { value: 0.03, unit: 'm3' },
      Fb_rear: { value: 45, unit: 'Hz' },
      Fb_front: { value: 90, unit: 'Hz' },
      port_rear: makePort({ diameter: 0.08, length: 0.1956, viscous: viscousRear }),
      port_front: makePort({ diameter: 0.08, length: 0.010, viscous: viscousFront }),
    },
  };
}

function archPlanar(style, rearMode, { viscous = false } = {}) {
  return {
    type: 'planar_horn', schema_version: '1.0',
    geometry: {
      V_rear: { value: 0.04, unit: 'm3' },
      throat_area: { value: 0.12, unit: 'm2' },
      mouth_area: { value: 0.12, unit: 'm2' },
      length: { value: 0.25, unit: 'm' },
      flare_type: 'conical',
      planar_style: style,
      rear_mode: rearMode,
      Ql: { value: 7, unit: '1' },
      rear_vent: rearMode === 'sealed' ? {} : {
        area: { value: 0.008, unit: 'm2' },
        length: { value: 0.19, unit: 'm' },
        k_factor: 0.732,
        viscous_losses: viscous === true,
      },
    },
  };
}

function archVented(viscous = false) {
  return {
    type: 'vented', schema_version: '1.0',
    geometry: {
      Vb: { value: 0.02, unit: 'm3' },
      Fb: { value: 60, unit: 'Hz' },
      Ql: { value: 7, unit: '1' },
      port: makePort({ diameter: 0.08, length: 0.15, viscous }),
    },
  };
}

function archVentedFront(viscous = false) {
  return {
    type: 'vented', schema_version: '1.0',
    geometry: {
      Vb: { value: 0.03, unit: 'm3' },
      Fb: { value: 90, unit: 'Hz' },
      Ql: { value: 7, unit: '1' },
      port: makePort({ diameter: 0.08, length: 0.010, viscous }),
    },
  };
}

function makeTestCase({
  id = 'TC-M4',
  type = 'voltage',
  val = 2.83,
  unit = 'V',
  rg = 0,
  refFreqs = [20, 45, 60, 90, 100, 200, 1000],
} = {}) {
  return {
    id,
    excitation: {
      type,
      value: { value: val, unit },
      source_impedance: { value: rg, unit: 'ohm' },
    },
    frequency_grid: {
      type: 'log',
      start: { value: 5, unit: 'Hz' },
      stop: { value: 1000, unit: 'Hz' },
      points: 220,
    },
    reference_frequencies: refFreqs.map(f => ({ value: f, unit: 'Hz' })),
    outputs_requested: [
      'spl_rel', 'spl_abs', 'excursion', 'excursion_peak', 'velocity',
      'impedance', 'air_velocity', 'group_delay', 'power_elec', 'power_acoustic',
    ],
  };
}

function solve(arch, tcOpts = {}) {
  return solver.solve({
    driver: BFRD_DRIVER,
    architecture: arch,
    test_case: makeTestCase(tcOpts),
  });
}

function zMag(pt) {
  return Math.hypot(pt.impedance.re, pt.impedance.im);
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
console.log('  BFRD-01 MÓDULO 4 — BP4 / BP6 PARALELA / PLANAR HORN');
console.log('===============================================================');

const ALL_ARCHS = [
  ['bp4', archBp4()],
  ['bp6_parallel', archBp6()],
  ['planar_square_vented', archPlanar('square', 'vented')],
  ['planar_triangle_vented', archPlanar('triangle', 'vented')],
  ['planar_square_sealed', archPlanar('square', 'sealed')],
  ['planar_triangle_sealed', archPlanar('triangle', 'sealed')],
];

test('1.1 Identidades x_rms = v/omega, x_peak = sqrt2*x e excursion_kind nas 3 topologias', () => {
  for (const [name, arch] of ALL_ARCHS) {
    const out = solve(arch, { id: `TC-ID-${name}` });
    assert.strictEqual(out.diagnostics.status, 'ok', `${name} status`);
    assert.strictEqual(out.results.excursion_kind, RMS_DISPLACEMENT, `${name} excursion_kind`);
    const r = out.results;
    for (let i = 0; i < r.freq_hz.length; i++) {
      const f = r.freq_hz[i];
      approx(r.excursion_m[i], r.velocity_m_s[i] / (2 * Math.PI * f), 1e-12,
        `${name} x[${i}] = v/(2*pi*f)`);
      approx(r.excursion_peak_m[i], SQRT2 * r.excursion_m[i], 1e-12,
        `${name} x_peak[${i}]`);
    }
    for (const [k, pt] of Object.entries(r.reference_points)) {
      const f = Number(k);
      assert.strictEqual(pt.excursion_kind, RMS_DISPLACEMENT, `${name} rp[${k}] kind`);
      approx(pt.excursion_m, pt.velocity_m_s / (2 * Math.PI * f), 1e-12,
        `${name} rp[${k}] x = v/(2*pi*f)`);
      approx(pt.excursion_peak_m, SQRT2 * pt.excursion_m, 1e-12,
        `${name} rp[${k}] x_peak`);
    }
  }
});

test('1.2 SPL absoluto físico (compacto 2pi) e SPL_rel desacoplado de 1 kHz (FA-CRIT-02)', () => {
  const quantities = require('../tools/bfrd-reference/quantities.js');
  const excitation = require('../tools/bfrd-reference/excitation.js');
  const excNorm = excitation.normalizeExcitation({ type: 'voltage', value: { value: 2.83, unit: 'V' } });
  const pRef = Object.fromEntries(Object.entries(BFRD_DRIVER.params).map(([k, v]) => [k, v.value]));
  const splAbsRef = quantities.splRefPassband2Pi(pRef, ENV, excNorm, 1.0);

  for (const [name, arch] of ALL_ARCHS) {
    const out = solve(arch, { id: `TC-SPL-${name}` });
    const r = out.results;
    const rp = r.reference_points;
    const abs1k = rp['1000'].spl_abs_db;
    assert(Number.isFinite(abs1k) && abs1k > 20, `${name} SPL_abs(1kHz) físico (${abs1k})`);
    assert(Math.abs(abs1k - rp['1000'].spl_rel_db) > 20, `${name} spl_abs != spl_rel`);
    for (const [k, pt] of Object.entries(rp)) {
      approx(pt.spl_rel_db, pt.spl_abs_db - splAbsRef, 1e-9, `${name} rp[${k}] rel=abs-splRefPassband`);
    }
    if (name === 'bp4') {
      const rel60 = rp['60'].spl_rel_db;
      assert(rel60 >= 2 && rel60 <= 10, `bp4 spl_rel(60Hz) na banda passante esperada [2, 10] dB, obtido ${rel60}`);
      assert(rp['1000'].spl_rel_db < -30, `bp4 spl_rel(1kHz) deve refletir atenuação passa-baixa, obtido ${rp['1000'].spl_rel_db}`);
    }
    // SPL_abs da grade também não é cópia de spl_rel
    let diffMax = 0;
    for (let i = 0; i < r.freq_hz.length; i++) {
      diffMax = Math.max(diffMax, Math.abs(r.spl_abs_db[i] - r.spl_rel_db[i]));
    }
    assert(diffMax > 20, `${name} spl_abs_db distinto de spl_rel_db na grade`);
  }
});

test('2.1 Modos de excitação (voltage, power, current) e Rg nas 3 topologias', () => {
  const probes = [
    ['bp4', archBp4()],
    ['bp6_parallel', archBp6()],
    ['planar_square_vented', archPlanar('square', 'vented')],
    ['planar_square_sealed', archPlanar('square', 'sealed')],
  ];
  for (const [name, arch] of probes) {
    const outV0 = solve(arch, { type: 'voltage', val: 2.83, unit: 'V', rg: 0 });
    const outV10 = solve(arch, { type: 'voltage', val: 2.83, unit: 'V', rg: 10 });
    assert(outV0.results.reference_points['1000'].spl_abs_db >
           outV10.results.reference_points['1000'].spl_abs_db + 3.0,
      `${name}: Rg reduz SPL_abs`);
    assert(outV0.results.reference_points['60'].excursion_m >
           outV10.results.reference_points['60'].excursion_m,
      `${name}: Rg reduz excursão @60Hz`);
    assert(outV0.results.reference_points['60'].power_elec_w >
           outV10.results.reference_points['60'].power_elec_w,
      `${name}: Rg reduz P_elec @60Hz`);

    const v1W = Math.sqrt(BFRD_DRIVER.params.Re.value);
    const outP1 = solve(arch, { type: 'power', val: 1.0, unit: 'W', rg: 0 });
    const outV1 = solve(arch, { type: 'voltage', val: v1W, unit: 'V', rg: 0 });
    approx(outP1.results.reference_points['1000'].spl_abs_db,
      outV1.results.reference_points['1000'].spl_abs_db, 1e-12,
      `${name}: power 1W == voltage sqrt(Re) (SPL)`);
    approx(outP1.results.reference_points['60'].velocity_m_s,
      outV1.results.reference_points['60'].velocity_m_s, 1e-12,
      `${name}: power 1W == voltage sqrt(Re) (v)`);

    const outI0 = solve(arch, { type: 'current', val: 1.0, unit: 'A', rg: 0 });
    const outI10 = solve(arch, { type: 'current', val: 1.0, unit: 'A', rg: 10 });
    approx(outI0.results.reference_points['1000'].spl_abs_db,
      outI10.results.reference_points['1000'].spl_abs_db, 1e-12,
      `${name}: current invariante a Rg (SPL)`);
    approx(outI0.results.reference_points['60'].excursion_m,
      outI10.results.reference_points['60'].excursion_m, 1e-12,
      `${name}: current invariante a Rg (x)`);
    const rgDiags = outI10.diagnostics.messages.filter(m => m.code === 'CURRENT_SOURCE_RG_IGNORED');
    assert.strictEqual(rgDiags.length, 1,
      `${name}: CURRENT_SOURCE_RG_IGNORED deve aparecer exatamente 1 vez`);
  }
});

test('3.1 Passividade 0 <= P_ac <= P_elec e SPL absoluto real (voltage/power/current)', () => {
  for (const [name, arch] of ALL_ARCHS) {
    for (const exc of [
      { type: 'voltage', val: 2.83, unit: 'V' },
      { type: 'power', val: 300, unit: 'W' },
      { type: 'current', val: 3, unit: 'A' },
    ]) {
      const out = solve(arch, {
        id: `TC-PASS-${name}-${exc.type}`,
        type: exc.type, val: exc.val, unit: exc.unit,
      });
      assert.strictEqual(out.diagnostics.status, 'ok', `${name}/${exc.type} status`);
      const r = out.results;
      for (let i = 0; i < r.freq_hz.length; i++) {
        const pac = r.power_acoustic_w[i];
        const pelec = r.power_elec_w[i];
        assert(Number.isFinite(pac) && Number.isFinite(pelec),
          `${name}/${exc.type} potência finita i=${i}`);
        assert(pac >= -1e-12 && pac <= pelec + 1e-9,
          `${name}/${exc.type} violou passividade i=${i}: Pac=${pac}, Pelec=${pelec}`);
      }
      const rp1k = r.reference_points['1000'];
      assert(Math.abs(rp1k.spl_abs_db - rp1k.spl_rel_db) > 20,
        `${name}/${exc.type}: spl_abs != spl_rel @1kHz`);
    }
  }
});

test('3.2 Planar selado: air_velocity_m_s === null + OUTPUT_UNSUPPORTED único', () => {
  for (const style of ['square', 'triangle']) {
    const out = solve(archPlanar(style, 'sealed'), { id: `TC-UNSUP-${style}` });
    assert.strictEqual(out.results.air_velocity_m_s, null, `${style}: results.air_velocity_m_s null`);
    for (const pt of Object.values(out.results.reference_points)) {
      assert.strictEqual(pt.air_velocity_m_s, null, `${style}: rp.air_velocity_m_s null`);
    }
    const diags = out.diagnostics.messages.filter(m =>
      m.code === 'OUTPUT_UNSUPPORTED' && m.field === 'air_velocity_m_s');
    assert.strictEqual(diags.length, 1, `${style}: OUTPUT_UNSUPPORTED único`);
    const vented = solve(archPlanar(style, 'vented'), { id: `TC-SUP-${style}` });
    assert(Array.isArray(vented.results.air_velocity_m_s) &&
      vented.results.air_velocity_m_s.every(Number.isFinite),
      `${style}: planar ventilado mantém array de velocidade no duto`);
  }
});

test('4.1 Perdas viscosas opt-in reduzem velocidade no duto e alteram ressonância (bp4/bp6/planar)', () => {
  // bp4: duto frontal em Fb (~60 Hz)
  const bNo = solve(archBp4(false), { id: 'TC-VISC-BP4-N', refFreqs: [60, 1000] });
  const bYes = solve(archBp4(true), { id: 'TC-VISC-BP4-Y', refFreqs: [60, 1000] });
  const vBNo = bNo.results.reference_points['60'].air_velocity_m_s;
  const vBYes = bYes.results.reference_points['60'].air_velocity_m_s;
  assert(vBYes < vBNo, `bp4: viscosa deve reduzir v_duto@60Hz (${vBYes} < ${vBNo})`);
  assert(bYes.results.reference_points['60'].excursion_m >
         bNo.results.reference_points['60'].excursion_m,
    'bp4: viscosa deve elevar levemente a excursão perto de Fb');
  const p4 = bp4.effectiveParams(
    { ...BFRD_DRIVER.params, Cms: 1, Rms: 1 },
    { Vas: 0.03 }, archBp4(true).geometry, ENV,
  );
  assert(p4.port.viscous_losses === true, 'bp4: flag viscous_losses propagado ao portMap');

  // bp6: duto frontal em Fb_front (~90 Hz); traseiro em Fb_rear (~45 Hz)
  const sNo = solve(archBp6(false, false), { id: 'TC-VISC-BP6-N', refFreqs: [45, 90, 1000] });
  const sYes = solve(archBp6(true, true), { id: 'TC-VISC-BP6-Y', refFreqs: [45, 90, 1000] });
  assert(sYes.results.reference_points['90'].air_velocity_m_s <
         sNo.results.reference_points['90'].air_velocity_m_s,
    'bp6: viscosa deve reduzir v_duto_front@90Hz');
  assert(sYes.results.reference_points['45'].air_velocity_rear_m_s <
         sNo.results.reference_points['45'].air_velocity_rear_m_s,
    'bp6: viscosa deve reduzir v_duto_rear@45Hz');

  // planar: rear_vent (schema area) em Fb_rear=45 Hz
  const plNo = solve(archPlanar('square', 'vented', { viscous: false }), { id: 'TC-VISC-PL-N', refFreqs: [45, 1000] });
  const plYes = solve(archPlanar('square', 'vented', { viscous: true }), { id: 'TC-VISC-PL-Y', refFreqs: [45, 1000] });
  const vPlNo = plNo.results.reference_points['45'].air_velocity_m_s;
  const vPlYes = plYes.results.reference_points['45'].air_velocity_m_s;
  assert(vPlYes < vPlNo, `planar: viscosa deve reduzir v_duto_rear@45Hz (${vPlYes} < ${vPlNo})`);
  assert(planar.rearVentViscousR(45, { portLike: { Sp: 0.008, a_each: Math.sqrt(0.008 / Math.PI), Lp: 0.19, viscous_losses: true } }, ENV.rho0) > 0,
    'planar: rearVentViscousR > 0 com opt-in');
  assert.strictEqual(planar.rearVentViscousR(45, { portLike: { Sp: 0.008, a_each: Math.sqrt(0.008 / Math.PI), Lp: 0.19, viscous_losses: false } }, ENV.rho0), 0,
    'planar: rearVentViscousR === 0 sem opt-in');
});

test('5.1 Paridade de limite com vented no duto viscoso (bp4 e bp6)', () => {
  const tcOpts = { id: 'TC-LIM-VISC', refFreqs: [20, 30, 40, 60, 80, 100, 1000] };

  // bp4 com V_rear→∞ ⇒ vented(V_front), ambos com viscous_losses=true
  const archBp4Big = archBp4(true);
  archBp4Big.geometry.V_rear = { value: 100, unit: 'm3' };
  const outB = solve(archBp4Big, tcOpts);
  const outV = solve(archVented(true), tcOpts);
  let dz = 0, dx = 0, dv = 0;
  for (const f of [20, 30, 40, 60, 80, 100]) {
    const a = outB.results.reference_points[String(f)];
    const b = outV.results.reference_points[String(f)];
    dz = Math.max(dz, Math.abs(zMag(a) - zMag(b)) / zMag(b));
    dx = Math.max(dx, Math.abs(a.excursion_m - b.excursion_m) / b.excursion_m);
    dv = Math.max(dv, Math.abs(a.air_velocity_m_s - b.air_velocity_m_s) / b.air_velocity_m_s);
  }
  assert(dz <= 0.01 && dx <= 0.01 && dv <= 0.01,
    `bp4 viscous Vr→∞ vs vented: ΔZe=${(dz*100).toFixed(3)}% Δx=${(dx*100).toFixed(3)}% Δv=${(dv*100).toFixed(3)}%`);

  // bp6 com V_rear→∞ ⇒ vented(V_front), ambos com dutos viscosos
  const archBp6Big = archBp6(true, true);
  archBp6Big.geometry.V_rear = { value: 30, unit: 'm3' };
  const out6 = solve(archBp6Big, tcOpts);
  const outVf = solve(archVentedFront(true), tcOpts);
  let dz6 = 0, dx6 = 0, dv6 = 0;
  for (const f of [20, 30, 40, 60, 80, 100]) {
    const a = out6.results.reference_points[String(f)];
    const b = outVf.results.reference_points[String(f)];
    dz6 = Math.max(dz6, Math.abs(zMag(a) - zMag(b)) / zMag(b));
    dx6 = Math.max(dx6, Math.abs(a.excursion_m - b.excursion_m) / b.excursion_m);
    dv6 = Math.max(dv6, Math.abs(a.air_velocity_m_s - b.air_velocity_m_s) / b.air_velocity_m_s);
  }
  assert(dz6 <= 0.01 && dx6 <= 0.01 && dv6 <= 0.01,
    `bp6 viscous Vr→∞ vs vented: ΔZe=${(dz6*100).toFixed(3)}% Δx=${(dx6*100).toFixed(3)}% Δv=${(dv6*100).toFixed(3)}%`);
});

test('6.1 bp6 degenerado preserva piso relativo finito, aviso e spl_abs finito', () => {
  const port = makePort({ diameter: 0.08, length: 0.15, viscous: false });
  const archSym = {
    type: 'bp6_parallel', schema_version: '1.0',
    geometry: {
      V_rear: { value: 0.03, unit: 'm3' },
      V_front: { value: 0.03, unit: 'm3' },
      Fb_rear: { value: 45, unit: 'Hz' },
      Fb_front: { value: 45, unit: 'Hz' },
      port_rear: port, port_front: port,
    },
  };
  const out = solve(archSym, { id: 'TC-DEG-M4' });
  const diag = out.diagnostics.messages.find(m => m.code === 'BP6_DEGENERATE_CANCELLATION');
  assert(diag && diag.floor_db === -600, 'aviso BP6_DEGENERATE_CANCELLATION com floor_db=-600');
  assert(out.results.spl_rel_db.every(v => Number.isFinite(v) && v < -500), 'spl_rel finito no piso');
  assert(out.results.spl_abs_db.every(Number.isFinite), 'spl_abs finito (piso numérico)');
  assert(out.results.excursion_m.every(Number.isFinite), 'excursion_m finita');
  assert(out.results.power_acoustic_w.every(v => Number.isFinite(v) && v === 0), 'P_ac = 0 no cancelamento');
});

test('7.1 PAR-FOR-004: flare ABCD conical vs exponential distintos, passivos e limite constante', () => {
  const makeFlareArch = (flare_type, throat, mouth) => {
    const a = archPlanar('square', 'sealed');
    a.geometry.flare_type = flare_type;
    a.geometry.throat_area = { value: throat, unit: 'm2' };
    a.geometry.mouth_area = { value: mouth, unit: 'm2' };
    a.geometry.length = { value: 0.30, unit: 'm' };
    return a;
  };
  const outCon = solve(makeFlareArch('conical', 0.08, 0.20), { id: 'TC-FLARE-CON' });
  const outExp = solve(makeFlareArch('exponential', 0.08, 0.20), { id: 'TC-FLARE-EXP' });
  let maxDiffDb = 0;
  for (let i = 0; i < outCon.results.freq_hz.length; i++) {
    const d = Math.abs(outCon.results.spl_abs_db[i] - outExp.results.spl_abs_db[i]);
    if (d > maxDiffDb) maxDiffDb = d;
    assert(outCon.results.power_acoustic_w[i] >= -1e-12 && outCon.results.power_acoustic_w[i] <= outCon.results.power_elec_w[i] + 1e-9, `conical passividade i=${i}`);
    assert(outExp.results.power_acoustic_w[i] >= -1e-12 && outExp.results.power_acoustic_w[i] <= outExp.results.power_elec_w[i] + 1e-9, `exponential passividade i=${i}`);
    assert(outCon.results.impedance[i].re >= BFRD_DRIVER.params.Re.value - 1e-9, `conical Re(Z)>=Re i=${i}`);
    assert(outExp.results.impedance[i].re >= BFRD_DRIVER.params.Re.value - 1e-9, `exponential Re(Z)>=Re i=${i}`);
  }
  assert(maxDiffDb > 0.05, `conical e exponential devem diferir com flare 2.5:1 (maxDiffDb=${maxDiffDb.toFixed(4)})`);

  const outC0 = solve(makeFlareArch('constant', 0.12, 0.12), { id: 'TC-FLARE-C0' });
  const outCC = solve(makeFlareArch('conical', 0.12, 0.12), { id: 'TC-FLARE-CC' });
  const outCE = solve(makeFlareArch('exponential', 0.12, 0.12), { id: 'TC-FLARE-CE' });
  for (let i = 0; i < outC0.results.freq_hz.length; i++) {
    approx(outCC.results.spl_abs_db[i], outC0.results.spl_abs_db[i], 1e-12, `conical constant limit i=${i}`);
    approx(outCE.results.spl_abs_db[i], outC0.results.spl_abs_db[i], 1e-12, `exponential constant limit i=${i}`);
  }
});

console.log('---------------------------------------------------------------');
console.log(`  RESULTADO: ${passed} passed, ${failed} failed`);
console.log('---------------------------------------------------------------');
process.exit(failed > 0 ? 1 : 0);
