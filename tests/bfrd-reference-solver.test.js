// BFRD-01 — Harness do solver de referência (Fase 4)
//
// Smoke tests que exercitam solver.solve() para todas as 7 topologias.
// Verifica:
//   - status ok/error conforme esperado
//   - consistency_checks preenchidos (10 checks)
//   - results_hash determinístico
//   - topologias com MODEL_INCOMPLETE emitem o aviso (não silenciam)
//   - topologias free_air e sealed fecham (sem MODEL_INCOMPLETE)
//
// Uso: node tests/bfrd-reference-solver.test.js

'use strict';

const path = require('path');
const solver = require(path.join(__dirname, '..', 'tools', 'bfrd-reference', 'solver.js'));

const DRIVER = {
  id: 'BFRD-01', spec_version: '1.0.1', spec_hash: 'test-hash',
  params: {
    Fs:  { value: 30,      unit: 'Hz'  },
    Re:  { value: 5.8,     unit: 'ohm' },
    Qes: { value: 0.42,    unit: '1'   },
    Qms: { value: 4.0,     unit: '1'   },
    Mms: { value: 0.15,    unit: 'kg'  },
    Sd:  { value: 0.033,   unit: 'm2'  },
    Xmax:{ value: 0.01,    unit: 'm'   },
    Le:  { value: 0.0008,  unit: 'H'   },
    BL:  { value: 19.7599, unit: 'T.m' },
  },
};

function tc(id) {
  return {
    id,
    excitation: { type: 'voltage', value: { value: 2.83, unit: 'V' },
                  source_impedance: { value: 0, unit: 'ohm' } },
    frequency_grid: { type: 'log', start: { value: 5, unit: 'Hz' },
                      stop: { value: 1000, unit: 'Hz' }, points: 200 },
    reference_frequencies: [
      { value: 20, unit: 'Hz' }, { value: 30, unit: 'Hz' },
      { value: 40, unit: 'Hz' },
    ],
    outputs_requested: ['spl_rel', 'excursion', 'impedance', 'group_delay'],
  };
}

function archFree() {
  return { type: 'free_air', schema_version: '1.0', geometry: {} };
}

function archSealed() {
  return { type: 'sealed', schema_version: '1.0',
    geometry: { Vb: { value: 0.05, unit: 'm3' } } };
}

function archVented() {
  return { type: 'vented', schema_version: '1.0', geometry: {
    Vb: { value: 0.07, unit: 'm3' }, Fb: { value: 30, unit: 'Hz' },
    port: { shape: 'cylindrical', count: 1,
            diameter: { value: 0.10, unit: 'm' },
            length: { value: 0.25, unit: 'm' },
            k_factor: 0.732, routing: 'straight', wall_proximity: 'free' },
  }};
}

function archBp4() {
  return { type: 'bp4', schema_version: '1.0', geometry: {
    V_rear: { value: 0.04, unit: 'm3' }, V_front: { value: 0.02, unit: 'm3' },
    Fb: { value: 60, unit: 'Hz' },
    port: { shape: 'cylindrical', count: 1,
            diameter: { value: 0.08, unit: 'm' },
            length: { value: 0.15, unit: 'm' },
            k_factor: 0.732, routing: 'straight', wall_proximity: 'free' },
  }};
}

function archBp6(mode) {
  const port = { shape: 'cylindrical', count: 1,
                 diameter: { value: 0.08, unit: 'm' },
                 length: { value: 0.15, unit: 'm' },
                 k_factor: 0.732, routing: 'straight', wall_proximity: 'free' };
  return { type: mode, schema_version: '1.0', geometry: {
    V_rear: { value: 0.03, unit: 'm3' }, V_front: { value: 0.03, unit: 'm3' },
    Fb_rear: { value: 45, unit: 'Hz' }, Fb_front: { value: 90, unit: 'Hz' },
    port_rear: port, port_front: port,
  }};
}

function archPlanar() {
  return { type: 'planar_horn', schema_version: '1.0', geometry: {
    V_rear: { value: 0.02, unit: 'm3' },
    throat_area: { value: 0.005, unit: 'm2' },
    mouth_area: { value: 0.05, unit: 'm2' },
    length: { value: 0.30, unit: 'm' },
    flare_type: 'conical',
  }};
}

function runCase(name, arch, expectStatus, expectComplete) {
  const out = solver.solve({
    driver: DRIVER, architecture: arch, test_case: tc(`TC-${name}`),
  });
  const msgs = (out.diagnostics && out.diagnostics.messages) || [];
  const hasIncomplete = msgs.some(m => m.code === 'MODEL_INCOMPLETE');
  const checks = out.diagnostics.consistency_checks || [];
  const ok = out.diagnostics.status === expectStatus
    && checks.length === 10
    && (expectComplete ? !hasIncomplete : hasIncomplete);
  return { name, ok, status: out.diagnostics.status,
           checks: checks.length, incomplete: hasIncomplete };
}

function main() {
  console.log('BFRD-01 — Fase 4 (solver smoke)');
  console.log('─'.repeat(64));
  let failed = 0;
  const cases = [
    ['free_air',      archFree(),       'ok', true],
    ['sealed',        archSealed(),     'ok', true],
    ['vented',        archVented(),     'ok', false],
    ['bp4',           archBp4(),        'ok', false],
    ['bp6_parallel',  archBp6('bp6_parallel'), 'ok', false],
    ['bp6_series',    archBp6('bp6_series'),   'ok', false],
    ['planar_horn',   archPlanar(),     'ok', false],
  ];
  for (const [name, arch, st, complete] of cases) {
    const r = runCase(name, arch, st, complete);
    const tag = r.ok ? 'PASS' : 'FAIL';
    if (!r.ok) failed += 1;
    console.log(`[${tag}] ${name.padEnd(14)} status=${r.status} checks=${r.checks} incomplete=${r.incomplete}`);
  }

  // determinismo: rodar 2x, comparar hash
  const a = solver.solve({ driver: DRIVER, architecture: archFree(), test_case: tc('TC-DET') });
  const b = solver.solve({ driver: DRIVER, architecture: archFree(), test_case: tc('TC-DET') });
  const detOk = a.metadata.results_hash === b.metadata.results_hash
             && a.metadata.results_hash.length === 64;
  if (!detOk) failed += 1;
  console.log(`[${detOk ? 'PASS' : 'FAIL'}] determinism    hash=${a.metadata.results_hash.slice(0,8)}…`);

  // sealed com Vb grande ≈ free_air (verificação de sanidade física)
  const big = solver.solve({ driver: DRIVER,
    architecture: { type: 'sealed', schema_version: '1.0',
                    geometry: { Vb: { value: 100.0, unit: 'm3' } } },
    test_case: tc('TC-BIG') });
  const free = solver.solve({ driver: DRIVER, architecture: archFree(), test_case: tc('TC-BIG') });
  const f20 = big.results.reference_points['20'].spl_rel_db;
  const g20 = free.results.reference_points['20'].spl_rel_db;
  const sanityOk = Math.abs(f20 - g20) < 0.5;
  if (!sanityOk) failed += 1;
  console.log(`[${sanityOk ? 'PASS' : 'FAIL'}] sealed→∞≈free  Δ@20Hz=${(f20 - g20).toFixed(3)} dB`);

  console.log('─'.repeat(64));
  console.log(`failed=${failed}`);
  if (failed > 0) process.exitCode = 1;
}

if (require.main === module) main();
module.exports = { main };
