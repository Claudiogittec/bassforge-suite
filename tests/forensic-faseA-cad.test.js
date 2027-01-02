#!/usr/bin/env node
/**
 * BassForge Forensic Audit — Fase A & CAD User Bugs (BF-FOR-001, 004, 007, 008, 009, 011 + CAD-BUG-01, 02)
 *
 * Uso: node tests/forensic-faseA-cad.test.js
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const ROOT = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const dbHtml = fs.readFileSync(path.join(ROOT, 'drivers-db.html'), 'utf8');

function runScriptFromHtml(html, fileLabel) {
  const m = html.match(/<script>([\s\S]*?)<\/script>\s*<\/body>/i);
  assert(m, `Inline script missing in ${fileLabel}`);
  const els = new Map();
  function makeMockEl(tag = 'div', id = '') {
    return {
      tagName: tag.toUpperCase(), id, value: '', textContent: '', innerHTML: '', title: '',
      disabled: false, checked: false, open: false, options: [],
      style: {},
      classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
      addEventListener() {}, removeEventListener() {}, setAttribute() {}, getAttribute() { return null; },
      appendChild(c) { this.options.push(c); }, querySelector() { return null; }, querySelectorAll() { return []; },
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
    location: { protocol: 'file:', hostname: '', href: `file:///${fileLabel}`, hash: '' },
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
  vm.runInContext(m[1], sb, { filename: fileLabel });
  return { sb, els };
}

const { sb: simSb, els: simEls } = runScriptFromHtml(indexHtml, 'index.html');
const { sb: dbSb } = runScriptFromHtml(dbHtml, 'drivers-db.html');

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

console.log('Running Forensic Fase A & CAD User-Bug Tests...');

test('Module Size Cap: src/sim/06-cad-pgs-3d.js & 06e-cad-views-2d-3d.js <= 107,520 B', () => {
  const sz = fs.statSync(path.join(ROOT, 'src/sim/06-cad-pgs-3d.js')).size;
  const szE = fs.statSync(path.join(ROOT, 'src/sim/06e-cad-views-2d-3d.js')).size;
  assert(sz <= 107520, `06-cad-pgs-3d.js size ${sz} exceeds 107,520 B`);
  assert(szE <= 107520, `06e-cad-views-2d-3d.js size ${szE} exceeds 107,520 B`);
});

test('BF-FOR-001: Normative ampacity NBR 5410 Tab. 36 B1 / IEC 60364-5-52', () => {
  assert.strictEqual(simSb.computeNormativeAmpacityA(1.5), 17.5);
  assert.strictEqual(simSb.computeNormativeAmpacityA(10), 57);
  assert.strictEqual(simSb.computeNormativeAmpacityA(21), 91);
  assert.strictEqual(simSb.computeNormativeAmpacityA(50), 151);
  const src08 = fs.readFileSync(path.join(ROOT, 'src/sim/08-electrical-dsp.js'), 'utf8');
  assert(!src08.includes('14.5 * Math.pow'), 'Empirical 14.5*S^0.62 heuristic removed');
  assert(src08.includes('NBR 5410'), 'Normative reference cited');
});

test('BF-FOR-008: Driver variant key distinguishes 4-ohm vs 8-ohm / reference_id', () => {
  const agent = vm.runInContext('CLAudioDatabaseAgent', dbSb);
  const k4 = agent.driverKey('Oversound', '18 SUB 800', 4, '');
  const k8 = agent.driverKey('Oversound', '18 SUB 800', 8, '');
  assert.notStrictEqual(k4, k8, '4-ohm and 8-ohm variants must produce distinct keys');
  const kRefA = agent.driverKey('BassForge', 'Ref', 8, 'BFRD-01');
  const kRefB = agent.driverKey('BassForge', 'Ref', 8, 'BFRD-02');
  assert.notStrictEqual(kRefA, kRefB, 'Different reference_id variants must produce distinct keys');
});

test('BF-FOR-007: Unified physical bounds in db/app.js validate() and sim applyDbDriver()', () => {
  const agent = vm.runInContext('CLAudioDatabaseAgent', dbSb);
  const bad = agent.validate({ brand: 'X', model: 'Y', diameter_in: 99, znom: 4, pe: 500, xmax: 10, fs: 40, qes: 0.4, qms: 5, vas: 100, sd: 500, re: 3.5 });
  assert.strictEqual(bad.valid, false, 'Oversized diameter_in=99 must be rejected');
  assert.strictEqual(simSb.applyDbDriver({ fs: -10, qes: 0.4, qms: 5, re: 3.5, vas: 100, pe: 500, sd: 500, xmax: 10 }), false, 'Negative Fs rejected by bridge');
});

test('BF-FOR-009: ZMA CSV parser handles comma-delimited rows with spaces', () => {
  const pts = simSb.parseZmaText('20.0, 12.5, 45.0\n40.0, 18.2, -15.5\n');
  assert.strictEqual(pts.length, 2, 'Parsed 2 CSV rows with spaces');
  assert.strictEqual(pts[0].freq, 20.0);
  assert.strictEqual(pts[0].mag, 12.5);
  assert.strictEqual(pts[0].phaseDeg, 45.0);
  const ptsPt = simSb.parseZmaText('20,0; 12,5; 45,0\n');
  assert.strictEqual(ptsPt.length, 1);
  assert.strictEqual(ptsPt[0].mag, 12.5);
});

test('BF-FOR-004: Atmospheric convention documented + airDensityDryIdeal helper', () => {
  const ref = vm.runInContext('BF_ATMO_REF', simSb);
  assert.strictEqual(ref.convention, 'iso2533_dry_ideal_20C');
  assert.strictEqual(ref.rho, 1.204085);
  const rhoDry = simSb.airDensityDryIdeal(20, 1013.25);
  assert(Math.abs(rhoDry - 1.204085) < 1e-5, `Expected dry ideal air ~1.204085, got ${rhoDry}`);
});

test('BF-FOR-011: Forensic suites integrated into scripts/gate.js FULL_STEPS', () => {
  const gate = require(path.join(ROOT, 'scripts/gate.js'));
  const labels = gate.FULL_STEPS.map(s => s.label);
  for (const req of ['forensic-lote1-cad-p0', 'forensic-lote2-drivers-db', 'forensic-lote3-metrology-pwa', 'forensic-lote4-physics-charts', 'forensic-lote5-cad-ui', 'forensic-faseA-cad']) {
    assert(labels.includes(req), `gate.js missing ${req}`);
  }
});

test('CAD-BUG-01: Raio-X getFaceCutoutLoops renders front slot cutout & matches WebGL 34-deg perspective camera', () => {
  const src06e = fs.readFileSync(path.join(ROOT, 'src/sim/06e-cad-views-2d-3d.js'), 'utf8');
  assert(src06e.includes("c.partId === 'P_FRONT_BAFFLE' && c.shape === 'slot'"), 'Raio-X front face projects slot cutouts');
  assert(src06e.includes('camDist - rz') && src06e.includes('h * 0.47'), 'Raio-X uses WebGL-matched 34-deg perspective camera');
});

test('CAD-BUG-02: 2x drivers independent chambers reject odd round port count & auto-design skips odd counts', () => {
  const setV = (id, v) => { simSb.document.getElementById(id).value = String(v); };
  setV('driverPreset', 'bfrd01');
  vm.runInContext('loadPreset({ autoDesign: true });', simSb);
  setV('simNumDrivers', '2');
  setV('wlPortLayout', 'independent');
  setV('portType', 'round');
  setV('numDucts', '1');
  setV('ductDia', '3');
  vm.runInContext('recalculate(); updateWoodlock();', simSb);
  const packOdd = vm.runInContext('lastBuildPack', simSb);
  assert.strictEqual(packOdd.validation.valid, false, 'Odd round port count in independent 2-sub chambers must fail validation');
  assert(packOdd.validation.issues.some(i => i.code === 'INDEPENDENT_CHAMBER_UNBALANCED_PORTS'), 'INDEPENDENT_CHAMBER_UNBALANCED_PORTS emitted');

  setV('numDucts', '4');
  vm.runInContext('recalculate(); updateWoodlock();', simSb);
  const holes4 = vm.runInContext('lastBuildPack.baffleHoles.filter(h => h.kind === "port")', simSb);
  assert.strictEqual(holes4.length, 4);
  assert.notStrictEqual(holes4[0].yInt, holes4[2].yInt, 'Multiple round ports per chamber distributed in Y');

  vm.runInContext('autoSizeBassReflexPort(17.0, false);', simSb);
  const autoN = parseInt(simSb.document.getElementById('numDucts').value, 10);
  assert.strictEqual(autoN % 2, 0, `autoSizeBassReflexPort must choose even port count for independent 2-sub, got ${autoN}`);
});

console.log(`\nFase A & CAD User-Bug Tests: ${passed} passed, ${process.exitCode ? 'FAILED' : '0 failed'}`);
