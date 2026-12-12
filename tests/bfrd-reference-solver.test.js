// BFRD-01 — Harness do solver de referência (Fase 4 + Fase 5 vented)
//
// Smoke tests que exercitam solver.solve() para todas as 7 topologias.
// Verifica:
//   - status ok/error conforme esperado
//   - consistency_checks preenchidos (10 checks)
//   - results_hash determinístico
//   - topologias com MODEL_INCOMPLETE emitem o aviso (não silenciam)
//   - topologias free_air, sealed e vented fecham (sem MODEL_INCOMPLETE)
//   - Fase 5.0 (vented completo, msg34 A/B): Fb analítico, notch de excursão
//     em Fb, duplo pico de |Ze| com vale ~Fb, SPL(Fb) não-nulo, GD finito,
//     limites Sp→0⇒sealed e Vb→∞⇒free_air, e comparação numérica contra o
//     index.html (valores embutidos, extração Playwright 2026-12-12 c/
//     preset bfrd01 via dropdown, HPF bypass, QL=7, 2,83 V) em
//     reference_points [10,20,30,32.606,40,60,80,100,200] Hz.
//
// Uso: node tests/bfrd-reference-solver.test.js

'use strict';

const path = require('path');
const solver = require(path.join(__dirname, '..', 'tools', 'bfrd-reference', 'solver.js'));
const ventedMod = require(path.join(__dirname, '..', 'tools', 'bfrd-reference', 'physics', 'vented.js'));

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

// TC da Fase 5: faixa msg34 (5–500 Hz log, 300 pts) + refs p/ notch/limites.
function tc5(id) {
  const t = tc(id);
  t.frequency_grid = { type: 'log', start: { value: 5, unit: 'Hz' },
                       stop: { value: 500, unit: 'Hz' }, points: 300 };
  t.reference_frequencies = [10, 20, 27, 30, 32.606, 38, 40, 60, 80, 100, 200, 1000]
    .map(f => ({ value: f, unit: 'Hz' }));
  return t;
}

// Valores extraídos do index.html compilado (Playwright, 2026-12-12):
// preset bfrd01 pelo dropdown (geometria exata Vb70/Fb32.606/1×3,937"/QL7),
// HPF bypass (hpfCutoff=0), QL=7. G4 = resposta normalizada (dB, passband~0),
// G8 = excursão mm de PICO em Pe=300 W, G11 = |Ze| em caixa (Ω),
// G9 = velocidade no duto m/s RMS em Pe, GD(Fb) index = 35,762 ms.
const INDEX_POINTS = {
  '10':     { G4: -40.4963, G8mm: 30.8748, G11: 8.3546,  G9: 6.3546 },
  '20':     { G4: -16.6977, G8mm: 20.7519, G11: 28.5295, G9: 12.3008 },
  '30':     { G4:   0.4374, G8mm:  9.4561, G11: 12.0600, G9: 26.2071 },
  '32.606': { G4:   3.1371, G8mm:  6.5469, G11: 10.5251, G9: 27.8528 },
  '40':     { G4:   2.1600, G8mm:  9.6484, G11: 28.9036, G9: 13.4837 },
  '60':     { G4:  -0.3136, G8mm:  6.4394, G11: 13.4199, G9:  3.0048 },
  '80':     { G4:  -0.5032, G8mm:  4.1788, G11:  8.9602, G9:  1.2403 },
  '100':    { G4:  -0.43599, G8mm: 2.8854, G11:  7.5230, G9:  0.63994 },
  '200':    { G4:  -0.15401, G8mm: 0.81076, G11: 5.9911, G9:  0.08263 },
};
const INDEX_GD_FB_MS = 35.762;
// Escalações p/ 2,83 V RMS: app excursão/velocidade são em Pe=300 W
// (V_Pe_rms = sqrt(Pe·Re)); excursão do solver é amplitude RMS (fasor),
// a do app é PICO (×sqrt(2) p/ comparar). Tolerâncias declaradas:
// SPL alinhado@200Hz ±1,0 dB; |Ze| ±3%; excursão ±8%; vel. duto ±10% (≤100Hz).
const V283_OVER_VPE = 2.83 / Math.sqrt(300 * 5.8);

function zMag(r) { return Math.hypot(r.impedance.re, r.impedance.im); }

// SPL "físico" reconstruído de free_air/sealed: esses módulos legados
// retornam excursion_m = amplitude de VELOCIDADE sob I≈V/Re; corrigindo
// p/ I=V/Ze e p/ pressão ∝ f·v (convenção do vented), obtém-se a forma
// comparável nos limites Sp→0 e Vb→∞.
function physSplRel(results, f) {
  const r = results.reference_points[String(f)];
  const r0 = results.reference_points['1000'];
  const v = r.excursion_m * DRIVER.params.Re.value / zMag(r);
  const v0 = r0.excursion_m * DRIVER.params.Re.value / zMag(r0);
  return 20 * Math.log10((f * v) / (1000 * v0));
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
    ['vented',        archVented(),     'ok', true], // Fase 5.0: fechada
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

  // ── Fase 5.0: vented completo (analíticos + limites + vs index.html) ──
  const tag5 = (name, ok, detail) => {
    if (!ok) failed += 1;
    console.log(`[${ok ? 'PASS' : 'FAIL'}] ${name.padEnd(28)} ${detail || ''}`);
  };
  const outV = solver.solve({ driver: DRIVER, architecture: archVented(), test_case: tc5('TC-VENT5') });
  const rp = outV.results.reference_points;
  const fbCalc = ventedMod.calcFb(archVented().geometry.port, 0.07, 1.2041, 343.2);
  tag5('Fb analítico (Map·Cab)', Math.abs(fbCalc - 32.6059) < 0.01, `Fb=${fbCalc.toFixed(4)} Hz`);
  const finiteOk = ['spl_rel_db', 'excursion_m', 'air_velocity_m_s', 'group_delay_ms']
    .every(k => outV.results[k].every(Number.isFinite))
    && outV.results.impedance.every(z => Number.isFinite(z.re) && Number.isFinite(z.im));
  tag5('arrays finitos (sem NaN/Inf)', finiteOk, '');
  const notchOk = rp['32.606'].excursion_m < rp['27'].excursion_m
               && rp['32.606'].excursion_m < rp['38'].excursion_m;
  tag5('excursão mínimo local @Fb', notchOk,
    `x27=${(rp['27'].excursion_m*1000).toFixed(3)} xFb=${(rp['32.606'].excursion_m*1000).toFixed(3)} x38=${(rp['38'].excursion_m*1000).toFixed(3)} mm`);
  const peaks5 = outV.results.resonances_hz.filter(r => r.type === 'impedance_peak');
  const peaksOk = peaks5.length === 2
    && Math.abs(peaks5[0].freq - 22.91) < 1.5 && Math.abs(peaks5[1].freq - 42.91) < 1.5
    && zMag(rp['32.606']) < 0.6 * Math.min(zMag(rp['20']), zMag(rp['40']));
  tag5('duplo pico |Ze| + vale ~Fb', peaksOk,
    peaks5.map(p => p.freq.toFixed(2)).join('/') + ` Hz vale=${zMag(rp['32.606']).toFixed(2)}Ω`);
  const splFbOk = Number.isFinite(rp['32.606'].spl_rel_db)
    && (rp['32.606'].spl_rel_db - rp['200'].spl_rel_db) > 2.0;
  tag5('SPL(Fb) não-nulo', splFbOk,
    `ΔSPL(Fb−200)=${(rp['32.606'].spl_rel_db - rp['200'].spl_rel_db).toFixed(2)} dB`);
  let bi = 0, bd = 1e9;
  outV.results.freq_hz.forEach((f, i) => { const d = Math.abs(f - 32.606); if (d < bd) { bd = d; bi = i; } });
  const gdFb = outV.results.group_delay_ms[bi];
  tag5('group_delay(Fb) finito', Number.isFinite(gdFb) && gdFb > 20 && gdFb < 50,
    `gd=${gdFb.toFixed(2)} ms @${outV.results.freq_hz[bi].toFixed(2)} Hz`);

  // Limites: Sp→0 ⇒ sealed (mesmo Vb/Ql); Vb→∞ ⇒ free_air.
  const tinyPort = { shape: 'cylindrical', count: 1, diameter: { value: 0.001, unit: 'm' },
                     length: { value: 0.25, unit: 'm' }, k_factor: 0.732,
                     routing: 'straight', wall_proximity: 'free' };
  const archTiny = archVented(); archTiny.geometry.port = tinyPort;
  archTiny.geometry.Ql = { value: 7, unit: '1' };
  const archSealed70 = { type: 'sealed', schema_version: '1.0',
    geometry: { Vb: { value: 0.07, unit: 'm3' }, Ql: { value: 7, unit: '1' } } };
  const outTiny = solver.solve({ driver: DRIVER, architecture: archTiny, test_case: tc5('TC-TINY5') });
  const outSealed = solver.solve({ driver: DRIVER, architecture: archSealed70, test_case: tc5('TC-SEAL5') });
  let zeMaxTiny = 0, splMaxTiny = 0;
  for (const f of [20, 30, 40]) {
    const a = outTiny.results.reference_points[String(f)];
    const b = outSealed.results.reference_points[String(f)];
    zeMaxTiny = Math.max(zeMaxTiny, Math.abs(zMag(a) - zMag(b)) / zMag(b));
    splMaxTiny = Math.max(splMaxTiny, Math.abs(a.spl_rel_db - physSplRel(outSealed.results, f)));
  }
  tag5('limite Sp→0 ⇒ sealed |Ze|', zeMaxTiny <= 0.12, `Δmáx=${(zeMaxTiny*100).toFixed(1)}% (tol 12%)`);
  tag5('limite Sp→0 ⇒ sealed SPL', splMaxTiny <= 0.75, `Δmáx=${splMaxTiny.toFixed(2)} dB (tol 0,75)`);

  const archBig = archVented(); archBig.geometry.Vb = { value: 100, unit: 'm3' };
  const outBig = solver.solve({ driver: DRIVER, architecture: archBig, test_case: tc5('TC-BIG5') });
  const outFree = solver.solve({ driver: DRIVER, architecture: archFree(), test_case: tc5('TC-FREE5') });
  let zeMaxBig = 0, splMaxBig = 0;
  for (const f of [20, 30, 40]) {
    const a = outBig.results.reference_points[String(f)];
    const b = outFree.results.reference_points[String(f)];
    zeMaxBig = Math.max(zeMaxBig, Math.abs(zMag(a) - zMag(b)) / zMag(b));
    splMaxBig = Math.max(splMaxBig, Math.abs(a.spl_rel_db - physSplRel(outFree.results, f)));
  }
  tag5('limite Vb→∞ ⇒ free_air |Ze|', zeMaxBig <= 0.02, `Δmáx=${(zeMaxBig*100).toFixed(2)}% (tol 2%)`);
  tag5('limite Vb→∞ ⇒ free_air SPL', splMaxBig <= 0.5, `Δmáx=${splMaxBig.toFixed(2)} dB (tol 0,50)`);
  const fbBig = ventedMod.calcFb(archVented().geometry.port, 100, 1.2041, 343.2);
  tag5('Fb(Vb→∞) → 0', fbBig < 2, `Fb(100m³)=${fbBig.toFixed(3)} Hz`);

  // Comparação numérica vs index.html nos reference_points (msg34 item 4).
  let splMax = 0, zeMax = 0, excMax = 0, velMax = 0;
  for (const [k, idx] of Object.entries(INDEX_POINTS)) {
    const r = rp[k];
    splMax = Math.max(splMax, Math.abs(
      (r.spl_rel_db - rp['200'].spl_rel_db) - (idx.G4 - INDEX_POINTS['200'].G4)));
    zeMax = Math.max(zeMax, Math.abs(zMag(r) - idx.G11) / idx.G11);
    const xOursPeak = r.excursion_m * 1000 * Math.SQRT2;
    const xAppPeak = idx.G8mm * V283_OVER_VPE;
    excMax = Math.max(excMax, Math.abs(xOursPeak - xAppPeak) / xAppPeak);
    if (Number(k) <= 100) {
      const vApp = idx.G9 * V283_OVER_VPE;
      velMax = Math.max(velMax, Math.abs(r.air_velocity_m_s - vApp) / vApp);
    }
  }
  tag5('index.html SPL alinhado@200', splMax <= 1.0, `Δmáx=${splMax.toFixed(2)} dB (tol 1,0)`);
  tag5('index.html |Ze|', zeMax <= 0.03, `Δmáx=${(zeMax*100).toFixed(2)}% (tol 3%)`);
  tag5('index.html excursão pico', excMax <= 0.08, `Δmáx=${(excMax*100).toFixed(1)}% (tol 8%)`);
  tag5('index.html vel. duto', velMax <= 0.10, `Δmáx=${(velMax*100).toFixed(1)}% (tol 10%)`);
  tag5('index.html GD(Fb)', Math.abs(gdFb - INDEX_GD_FB_MS) / INDEX_GD_FB_MS <= 0.15,
    `ours=${gdFb.toFixed(2)} vs index=${INDEX_GD_FB_MS} ms (tol 15%)`);

  console.log('─'.repeat(64));
  console.log(`failed=${failed}`);
  if (failed > 0) process.exitCode = 1;
}

if (require.main === module) main();
module.exports = { main };
