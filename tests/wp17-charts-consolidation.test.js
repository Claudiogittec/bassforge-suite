#!/usr/bin/env node
/**
 * WP-17 (A5) — Consolidação de gráficos / ausência de duplicação física em 04-charts-canvas.js.
 * Verifica que:
 *  1. 04-charts-canvas.js não reimplementa _evalZLe, polinômio Small (1973) nem literal 0.732.
 *  2. 04-charts-canvas.js delega às fontes autoritativas (analyzeTransferAlignment, computePortGeometry, portEndCorrection).
 *  3. computePortGeometry e portEndCorrection('round') batem com a inversa de Helmholtz fechada (tol <= 1e-12).
 *  4. 03c-physics-solver.js permanece abaixo do teto de módulo (107520 B / Guardian S32).
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const ROOT = path.resolve(__dirname, '..');
const SIM_DIR = path.join(ROOT, 'src', 'sim');

const chartsSrc = fs.readFileSync(path.join(SIM_DIR, '04-charts-canvas.js'), 'utf8');
const solverStats = fs.statSync(path.join(SIM_DIR, '03c-physics-solver.js'));
const curvesStats = fs.statSync(path.join(SIM_DIR, '03d-physics-curves.js'));

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log(`[PASS] ${name}`);
}

// 1. Sem reimplementação local de _evalZLe / Small (1973) / literal 0.732
check('WP17-01: 04-charts-canvas.js sem _evalZLe local', () => {
  assert.strictEqual(/function\s+_?evalZLe\s*\(/.test(chartsSrc), false, '_evalZLe não deve ser redefinida em 04-charts-canvas.js');
});

check('WP17-02: 04-charts-canvas.js sem polinômio Small (1973) local', () => {
  assert.strictEqual(/\bconst\s+a2\s*=/.test(chartsSrc), false, 'Polinômio Small (a1/a2/a3) não deve ser reimplementado em 04-charts-canvas.js');
  assert.strictEqual(/\bconst\s+a3\s*=/.test(chartsSrc), false, 'Polinômio Small (a1/a2/a3) não deve ser reimplementado em 04-charts-canvas.js');
});

check('WP17-03: 04-charts-canvas.js sem literal kEnd 0.732', () => {
  assert.strictEqual(/\b0\.732\b/.test(chartsSrc), false, 'Usar portEndCorrection(\'round\') em vez de 0.732 literal');
});

// 2. Delegação às fontes autoritativas
check('WP17-04: delega para analyzeTransferAlignment, computePortGeometry e portEndCorrection', () => {
  assert(/analyzeTransferAlignment\s*\(/.test(chartsSrc), 'Deve consumir analyzeTransferAlignment');
  assert(/computePortGeometry\s*\(/.test(chartsSrc), 'Deve consumir computePortGeometry');
  assert(/portEndCorrection\s*\(\s*['"]round['"]\s*\)/.test(chartsSrc), 'Deve consumir portEndCorrection(\'round\')');
});

// 3. Equivalência numérica (<= 1e-12) da inversa de Helmholtz e kEnd
check('WP17-05: equivalência numérica computePortGeometry vs Helmholtz fechado (<= 1e-12)', () => {
  const ctx = vm.createContext({ Math, Number, Object, Array, JSON, console });
  const constantsSrc = fs.readFileSync(path.join(SIM_DIR, '00-constants.js'), 'utf8');
  const portsSrc = fs.readFileSync(path.join(SIM_DIR, '03a-auto-design-ports.js'), 'utf8');
  vm.runInContext(constantsSrc, ctx, { filename: '00-constants.js' });
  vm.runInContext(portsSrc, ctx, { filename: '03a-auto-design-ports.js' });

  const kRound = ctx.portEndCorrection('round');
  assert(Math.abs(kRound - 0.732) <= 1e-12, `kRound esperado 0.732, obtido ${kRound}`);

  const c = ctx.speedOfSound(20.0);
  const cases = [
    { portType: 'round', numDucts: 2, ductDia: 4.0, ductThick: 1.5, Fb: 38.0, Vb: 90.0, k: 0.732 },
    { portType: 'flared', numDucts: 1, ductDia: 3.937, ductThick: 1.5, Fb: 32.606, Vb: 70.0, k: 0.850 },
  ];
  for (const tc of cases) {
    const pg = ctx.computePortGeometry({ ...tc, c });
    const dM = tc.ductDia * 0.0254;
    const spRef = tc.numDucts * Math.PI * Math.pow(dM / 2.0, 2);
    const omegaB = 2.0 * Math.PI * tc.Fb;
    const lEffRef = (c * c * spRef) / (omegaB * omegaB * (tc.Vb / 1000.0));
    const lvCmRef = (lEffRef - tc.k * dM) * 100.0;
    assert(Math.abs(pg.Sp - spRef) <= 1e-12, `Sp divergente em ${tc.portType}: ${pg.Sp} vs ${spRef}`);
    assert(Math.abs(pg.LvCm - lvCmRef) <= 1e-12, `LvCm divergente em ${tc.portType}: ${pg.LvCm} vs ${lvCmRef}`);
  }
});

// 4. Teto de tamanho de 03c-physics-solver.js e 03d-physics-curves.js (Guardian S32)
check('WP17-06: 03c-physics-solver.js e 03d-physics-curves.js dentro do teto < 107520 B', () => {
  assert(solverStats.size < 107520, `03c-physics-solver.js excedeu 105 KB: ${solverStats.size} B`);
  assert(curvesStats.size < 107520, `03d-physics-curves.js excedeu 105 KB: ${curvesStats.size} B`);
});

console.log(`wp17-charts-consolidation: ${passed}/6 PASS (03c=${solverStats.size} B, 03d=${curvesStats.size} B)`);
