#!/usr/bin/env node
/**
 * BassForge Forensic Audit — Lote 4: Physics Solver, Reference Solver & Charts (BF-FOR-F1-02, 04..15 + BF-FOR-003)
 *
 * Uso: node tests/forensic-lote4-physics-charts.test.js
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const ROOT = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const src03a = fs.readFileSync(path.join(ROOT, 'src/sim/03a-auto-design-ports.js'), 'utf8');
const src03c = fs.readFileSync(path.join(ROOT, 'src/sim/03c-physics-solver.js'), 'utf8')
  + '\n' + fs.readFileSync(path.join(ROOT, 'src/sim/03d-physics-curves.js'), 'utf8');
const src04 = fs.readFileSync(path.join(ROOT, 'src/sim/04-charts-canvas.js'), 'utf8');
const src01 = fs.readFileSync(path.join(ROOT, 'src/sim/01-presets-analysis.js'), 'utf8');

const m = indexHtml.match(/<script>([\s\S]*?)<\/script>\s*<\/body>/i);
assert(m, 'Inline script missing in index.html');

const els = new Map();
function makeMockEl(tag = 'div', id = '') {
  return {
    tagName: tag.toUpperCase(), id, value: '', textContent: '', innerHTML: '',
    disabled: false, checked: false, open: false, options: [],
    style: {},
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    addEventListener() {}, removeEventListener() {},
    appendChild() {}, querySelector() { return null; }, querySelectorAll() { return []; },
    getBoundingClientRect() { return { width: 800, height: 600 }; },
    getContext() { return null; },
  };
}

const sb = {
  console, Math, Number, String, Boolean, Array, Object, JSON, Set, Map, WeakMap, RegExp, Error,
  isNaN, isFinite, parseFloat, parseInt, TextDecoder, TextEncoder,
  setTimeout: () => 0, clearTimeout() {}, requestAnimationFrame: () => 0,
  addEventListener() {}, removeEventListener() {},
  localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
  navigator: { userAgent: 'node-vm' },
  location: { protocol: 'file:', hostname: '', href: 'file:///index.html', hash: '' },
  document: {
    getElementById(id) { if (!els.has(id)) els.set(id, makeMockEl('div', id)); return els.get(id); },
    createElement(t) { return makeMockEl(t); },
    querySelectorAll() { return []; },
    querySelector() { return null; },
    addEventListener() {},
    body: makeMockEl('body'),
    documentElement: makeMockEl('html'),
  },
  window: null,
  performance: { now: () => 0 },
};
sb.window = sb;
vm.createContext(sb);
vm.runInContext(m[1], sb, { filename: 'index.html' });
sb.PRESETS = vm.runInContext('PRESETS', sb);

function runSim(overrides = {}) {
  const pBr = sb.PRESETS.oversound;
  const c = sb.speedOfSound(20);
  const rho = sb.airDensity(20);
  const params = {
    boxType: 'bass-reflex',
    Fs: pBr.Fs, Qes: pBr.Qes, Qms: pBr.Qms,
    Qts: (pBr.Qms * pBr.Qes) / (pBr.Qms + pBr.Qes),
    Re: pBr.Re, Le_mH: pBr.Le || 0, leExp: 1,
    Sd_m2: pBr.Sd / 10000, Vas: pBr.Vas,
    Xmax_mm: pBr.Xmax || 10, Pe: pBr.Pe,
    Vb: pBr.Vb, alpha: pBr.Vas / pBr.Vb, Fb: pBr.Fb, F3: 42.9,
    QL: 15, tempC: 20, cabinM: 3.4, c, rho, F100: c / 3.4,
    SpFront: 0.02, spl_rated: 95, ampZTotal: 4, ampZScale: 1,
    hpfHz: 0, hpfType: 'LR24', lpfHz: 0, lpfType: 'LR24',
    ...overrides
  };
  sb.generateSimulationData(params);
  return vm.runInContext('currentCurves', sb);
}

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  PASS: ${name}`);
  } catch (err) {
    console.error(`  FAIL: ${name}\n    ${err.stack || err.message}`);
    process.exitCode = 1;
  }
}

console.log('Running Forensic Lote 4 Physics & Charts Tests...');

test('BF-FOR-F1-02: Bass-reflex transfer numerator uses -(sh/QL_s)*rw2*rel_w (minimum phase)', () => {
  assert(
    src03c.includes('-(sh / QL_s) * rw2 * rel_w'),
    'Bass-reflex numerator must use -(sh / QL_s) * rw2 * rel_w'
  );
  const bfrd = sb.PRESETS.oversound;
  const sim = runSim({ QL: 4, usePathDelay: true, pathDelayM: 0.4 });
  const Fs = bfrd.Fs, Fb = bfrd.Fb;
  const Qts = (bfrd.Qms * bfrd.Qes) / (bfrd.Qms + bfrd.Qes);
  const h = Fb / Fs, sh = Math.sqrt(h), alpha = bfrd.Vas / bfrd.Vb, QL = 4;
  const f0 = Math.sqrt(Fs * Fb);
  const a1 = (sh / Qts) + (1 / (sh * QL));
  const a2 = ((1 + alpha + h * h) / h) + (1 / (Qts * QL));
  const a3 = (1 / (sh * Qts)) + (sh / QL);
  const idx = sim.frequencies.findIndex(f => f >= 20);
  const f = sim.frequencies[idx];
  const rw = f / f0, rw2 = rw * rw, rw4 = rw2 * rw2;
  const delta = (2 * Math.PI * f * 0.4) / sim.meta.c;
  const nRe = (rw4 - h * rw2) + (h * rw2) * Math.cos(delta);
  const nIm = -(sh / QL) * rw2 * rw - (h * rw2) * Math.sin(delta);
  const dRe = rw4 - a2 * rw2 + 1;
  const dIm = -a3 * rw2 * rw + a1 * rw;
  const d2 = dRe * dRe + dIm * dIm;
  const hRe = (nRe * dRe + nIm * dIm) / d2;
  const hIm = (nIm * dRe - nRe * dIm) / d2;
  const expDb = 10 * Math.log10(hRe * hRe + hIm * hIm);
  assert(Math.abs(sim.G4_NormAmp[idx] - expDb) < 1e-4, `Path-delay magnitude mismatch: ${sim.G4_NormAmp[idx]} vs ${expDb}`);
});

test('BF-FOR-F1-04: No hardcoded 5.36 aerodynamic constant in 03a or 03c', () => {
  assert(!/\b5\.36\b/.test(src03a), '03a must not hardcode 5.36');
  assert(!/\b5\.36\b/.test(src03c), '03c must not hardcode 5.36');
});

test('BF-FOR-F1-05: G6_SPLMaxReal cable compensation uses exact ampZScale and complex Z', () => {
  const bfrd = sb.PRESETS.oversound;
  const noRg = runSim({ applyAmpLimits: true, ampZTotal: 8, ampZScale: 0.5, ampRgOhm: 0, ampPowerW: 100 });
  const withRg = runSim({ applyAmpLimits: true, ampZTotal: 8, ampZScale: 0.5, ampRgOhm: 1.0, ampPowerW: 100 });
  const idxHi = noRg.frequencies.findIndex(f => f >= 200);
  assert(idxHi >= 0, '200 Hz sample present');
  assert(
    Math.abs(withRg.G6_SPLMaxReal[idxHi] - noRg.G6_SPLMaxReal[idxHi]) < 1e-6,
    `Current-limited G6_SPLMaxReal must not suffer extra cable attenuation (withRg=${withRg.G6_SPLMaxReal[idxHi]}, noRg=${noRg.G6_SPLMaxReal[idxHi]})`
  );
});

test('BF-FOR-F1-06: computeOptimalHpfHz respects activeHpfType', () => {
  assert(!/evalFilterComplex\([^)]*,\s*['"]LR24['"]\s*\)/.test(src03a), 'computeOptimalHpfHz must not hardcode LR24');
  assert(src03a.includes('activeHpfType'), 'computeOptimalHpfHz reads activeHpfType');
});

test('BF-FOR-F1-07: Negative or NaN Vsub_single is rejected in recalc()', () => {
  assert(src03c.includes('!Number.isFinite(Vsub_single) || Vsub_single < 0'), 'Vsub_single gate present');
  const setVal = (id, v) => { sb.document.getElementById(id).value = String(v); };
  const bfrd = sb.PRESETS.oversound;
  setVal('tsFs', bfrd.Fs); setVal('tsQes', bfrd.Qes); setVal('tsQms', bfrd.Qms);
  setVal('tsRe', bfrd.Re); setVal('tsVas', bfrd.Vas); setVal('tsSd', bfrd.Sd);
  setVal('tsPe', bfrd.Pe); setVal('tsXmax', bfrd.Xmax || 10);
  setVal('vbInput', bfrd.Vb); setVal('fbInput', bfrd.Fb); setVal('qlInput', 15);
  setVal('tempInput', 20); setVal('cabinLen', 3.4);
  setVal('tsVsub', -5);
  sb.recalculate();
  const errNeg = vm.runInContext('lastInputValidationError', sb);
  assert(errNeg && /inválidos/i.test(errNeg), `Expected validation error for Vsub=-5, got ${errNeg}`);
  setVal('tsVsub', 'abc');
  sb.recalculate();
  const errNan = vm.runInContext('lastInputValidationError', sb);
  assert(errNan && /inválidos/i.test(errNan), `Expected validation error for Vsub=NaN, got ${errNan}`);
});

test('BF-FOR-F1-08: F3_sys widens fPassHi for high hpfHz', () => {
  const sim = runSim({ hpfHz: 220, hpfType: 'LR24' });
  assert(sim.meta.F3_sys >= 150, `Expected F3_sys >= 150 Hz with hpfHz=220, got ${sim.meta.F3_sys}`);
});

test('BF-FOR-F1-09: Reference vented & planar-horn port radiation R bounded by rho0*c0/Sp', () => {
  const vented = require(path.join(ROOT, 'tools/bfrd-reference/physics/vented.js'));
  const planar = require(path.join(ROOT, 'tools/bfrd-reference/physics/planar-horn.js'));
  const rho0 = 1.205585, c0 = 343.2;
  const Sp = 0.01;
  const ceiling = (rho0 * c0) / Sp;
  const rVented = vented.portRadiationResistance(20000, { Sp, a_each: Math.sqrt(Sp / Math.PI) }, rho0, c0);
  assert(rVented > 0 && rVented <= ceiling, `vented R=${rVented} exceeds ceiling=${ceiling}`);
  const r100 = vented.portRadiationResistance(100, { Sp, a_each: Math.sqrt(Sp / Math.PI) }, rho0, c0);
  const r400 = vented.portRadiationResistance(400, { Sp, a_each: Math.sqrt(Sp / Math.PI) }, rho0, c0);
  assert(Math.abs((r400 / r100) - 16) < 1e-6, `Low-freq f^2 scaling broken: ${r400 / r100}`);
  assert(
    fs.readFileSync(path.join(ROOT, 'tools/bfrd-reference/physics/planar-horn.js'), 'utf8')
      .includes('(rho0 * c0) / area'),
    'planar-horn rearVentRadiationR must cap by (rho0 * c0) / area'
  );
  assert(typeof planar === 'object');
});

test('BF-FOR-F1-10: BP6 minStrouhalVr uses independent if branch', () => {
  const idx = src01.indexOf('minStrouhalVr');
  assert(idx >= 0, 'minStrouhalVr present in 01-presets-analysis.js');
  const snippet = src01.slice(Math.max(0, idx - 80), idx + 40);
  assert(!/else\s+if\s*\([^)]*minStrouhalVr/.test(snippet), 'minStrouhalVr must not be chained with else if');
});

test('BF-FOR-F1-11: exportExpandedPNG handles planar and free-air boxType', () => {
  assert(src04.includes("m.boxType === 'planar'"), 'exportExpandedPNG handles planar');
  assert(src04.includes("m.boxType === 'free-air'"), 'exportExpandedPNG handles free-air');
});

test('BF-FOR-F1-12: interpolateWrappedAngleDeg wraps cleanly across +/-180 deg', () => {
  const freqs = [10, 100];
  const angles = [179, -179];
  const mid = sb.interpolateWrappedAngleDeg(freqs, angles, Math.sqrt(10 * 100));
  assert(Math.abs(Math.abs(mid) - 180) < 1e-6, `Expected +/-180 deg at midpoint, got ${mid}`);
});

test('BF-FOR-F1-13: computeYAxisScale handles all-zero G2 for non-sealed topologies', () => {
  const scale = sb.computeYAxisScale([10, 20, 50, 100], [{ values: [0, 0, 0, 0] }], { id: 'G2', kind: 'db' }, { boxType: 'free-air' }, 10, 100, false, false);
  assert.strictEqual(scale.yMin, 0);
  assert.strictEqual(scale.yMax, 10);
  assert.strictEqual(scale.step, 5);
});

test('BF-FOR-F1-14: setReadout marks pinned frequency outside chart band', () => {
  assert(src04.includes('fora da banda'), '04-charts-canvas.js includes fora da banda readout');
});

test('BF-FOR-F1-15 / BF-FOR-003: computeAuditRows compares against generateSimulationData', () => {
  assert(!/addRow\([^)]*,\s*alphaBr\s*,\s*alphaBr\b/.test(src04), 'alphaBr must not compare to itself');
  assert(!/addRow\([^)]*,\s*c\s*\/\s*cabinM\s*,\s*c\s*\/\s*cabinM\b/.test(src04), 'F100 must not compare to itself');
  assert(!/addRow\([^)]*,\s*fcSe\s*,\s*fcSe\b/.test(src04), 'fcSe must not compare to itself');
  const rows = sb.computeAuditRows();
  assert(Array.isArray(rows) && rows.length >= 10, 'computeAuditRows returns audit rows');
  const failed = rows.filter(r => !r.ok);
  assert.strictEqual(failed.length, 0, `Audit rows failed: ${JSON.stringify(failed)}`);
});

console.log(`\nLote 4 Forensic Tests: ${passed} passed, ${process.exitCode ? 'FAILED' : '0 failed'}`);
