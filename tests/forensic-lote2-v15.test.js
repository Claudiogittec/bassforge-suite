#!/usr/bin/env node
/**
 * BassForge Forensic Audit — Lote 2 (v1.5): Correções Acústicas e Alinhamento
 * (ALN-CRIT-01/03/04/06/07/08, BR-CRIT-03 portRadiusM multi-duto).
 *
 * Uso: node tests/forensic-lote2-v15.test.js
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const ROOT = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

const noopCtx2d = new Proxy({
  measureText: () => ({ width: 10 }),
  createLinearGradient: () => ({ addColorStop() {} }),
  createRadialGradient: () => ({ addColorStop() {} }),
}, { get(t, k) { return k in t ? t[k] : () => {}; } });

function makeMockEl(tag = 'div', id = '') {
  const classes = new Set();
  return {
    tagName: tag.toUpperCase(),
    id, value: '', textContent: '', innerHTML: '',
    disabled: false, checked: false, open: false,
    options: id === 'driverPreset' ? [{ text: 'Driver', value: '0' }] : [],
    selectedIndex: id === 'driverPreset' ? 0 : -1,
    children: [], style: {}, width: 800, height: 400, clientWidth: 800, clientHeight: 400,
    classList: {
      add(c) { classes.add(c); },
      remove(c) { classes.delete(c); },
      toggle(c, f) { if (f === undefined) { if (classes.has(c)) classes.delete(c); else classes.add(c); } else if (f) classes.add(c); else classes.delete(c); },
      contains(c) { return classes.has(c); },
    },
    setAttribute() {}, getAttribute() { return null; },
    addEventListener() {}, removeEventListener() {},
    appendChild(c) { this.children.push(c); if (tag === 'select' || tag === 'optgroup') this.options.push(c); return c; },
    querySelector() { return null; }, querySelectorAll() { return []; },
    getBoundingClientRect() { return { width: 800, height: 600, left: 0, top: 0 }; },
    getContext() { return noopCtx2d; },
  };
}

function runSimScript() {
  const m = indexHtml.match(/<script>([\s\S]*?)<\/script>\s*<\/body>/i);
  assert(m, 'Inline script missing in index.html');
  const els = new Map();
  const storage = new Map();
  const sb = {
    console, Math, Number, String, Boolean, Array, Object, JSON, Set, Map, WeakMap, RegExp, Error, Date,
    URLSearchParams, isNaN, isFinite, parseFloat, parseInt, TextDecoder, TextEncoder,
    atob: s => Buffer.from(s, 'base64').toString('binary'),
    btoa: s => Buffer.from(s, 'binary').toString('base64'),
    setTimeout: () => 0, clearTimeout() {}, requestAnimationFrame: () => 0,
    addEventListener() {}, removeEventListener() {},
    confirm: () => true, alert: () => {},
    localStorage: {
      getItem: k => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: k => storage.delete(k),
    },
    navigator: { userAgent: 'node-vm' },
    location: { protocol: 'file:', hostname: '', pathname: '/index.html', search: '', hash: '', href: 'file:///index.html' },
    document: {
      getElementById(id) {
        if (!els.has(id)) {
          const tag = /^(driverPreset|boxType|portType|hpfType|lpfType|autoDesignProfile|wlSlotOrient|wlPortLayout|wlPlanarRearMode|wlPlanarStyle|simNumDrivers|bpAlignPreset)$/.test(id)
            ? 'select' : 'div';
          els.set(id, makeMockEl(tag, id));
        }
        return els.get(id);
      },
      createElement(t) { return makeMockEl(t); },
      querySelector() { return null; }, querySelectorAll() { return []; },
      addEventListener() {},
      body: makeMockEl('body'), head: makeMockEl('head'),
      documentElement: { style: {}, scrollWidth: 1280, clientWidth: 1280 },
    },
  };
  sb.window = sb;
  const ctx = vm.createContext(sb);
  vm.runInContext(m[1], ctx);
  return { sb, ctx };
}

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed += 1; console.log(`  [PASS] ${name}`); }
  catch (e) { failed += 1; console.error(`  [FAIL] ${name}: ${e.message}`); }
}

console.log('');
console.log('===============================================================');
console.log('  FORENSIC LOTE 2 (v1.5) — PARETO, LN(F), V_RMS & TOPOLOGY');
console.log('===============================================================');

test('L2-TRF-01 (ALN-CRIT-04): analyzeTransferAlignment suporta sealed (B2 Qtc=0.7071 -> F3≈Fc)', () => {
  const { sb } = runSimScript();
  const r = sb.analyzeTransferAlignment({ boxType: 'sealed', Fs: 35, Qts: 0.5, alpha: 1.0 });
  const expectedFc = 35 * Math.SQRT2;
  assert(Math.abs(r.fc - expectedFc) < 1e-4, `fc mismatch: ${r.fc}`);
  assert(Math.abs(r.qtc - 0.5 * Math.SQRT2) < 1e-4, `qtc mismatch: ${r.qtc}`);
  assert(Math.abs(r.f3Exact - expectedFc) < 0.35, `B2 sealed F3 (${r.f3Exact}) must match Fc (${expectedFc})`);
});

test('L2-STR-01 (BR-CRIT-03): 03c usa raio individual dEndM/2 em portRadiusM/portRadiusVrM', () => {
  const src03c = fs.readFileSync(path.join(ROOT, 'src', 'sim', '03c-physics-solver.js'), 'utf8')
    + '\n' + fs.readFileSync(path.join(ROOT, 'src', 'sim', '03d-physics-curves.js'), 'utf8');
  assert(src03c.includes('portGeom.dEndM * 0.5'), 'portRadiusM must use individual mouth radius dEndM * 0.5');
  assert(src03c.includes('portGeomVr.dEndM * 0.5'), 'portRadiusVrM must use individual mouth radius dEndM * 0.5');
  assert(src03c.includes('Math.exp(Math.log(freqs[i - 1])'), '03c must use log-linear interpolation ln(f)');
});

test('L2-VEL-01 (ALN-CRIT-06): autoSizeBandPassPorts converte maxUpf/maxUpr para RMS e remove literais 17.0', () => {
  const src03a = fs.readFileSync(path.join(ROOT, 'src', 'sim', '03a-auto-design-ports.js'), 'utf8');
  const src03b = fs.readFileSync(path.join(ROOT, 'src', 'sim', '03b-physics-bp-planar.js'), 'utf8');
  assert(src03a.includes('bpM.maxUpf / Math.SQRT2'), 'BP4/BP6 port sizing must convert peak maxUpf to RMS');
  assert(src03a.includes('bpM.maxUpr / Math.SQRT2'), 'BP6 port sizing must convert peak maxUpr to RMS');
  assert(!src03a.includes('autoSizeBassReflexPort(17.0'), '03a must not hardcode 17.0 m/s');
  assert(!src03b.includes('autoSizeBassReflexPort(17.0'), '03b must not hardcode 17.0 m/s');
});

test('L2-PAR-01 (ALN-CRIT-01): computeParetoFrontier aplica dominância estrita sem epsilon', () => {
  const { sb } = runSimScript();
  const cands = [
    { id: 'A', f3: 35, ripple: 0.5 },
    { id: 'B', f3: 40, ripple: 0.8 }, // dominado por A
    { id: 'C', f3: 32, ripple: 1.5 }, // trade-off (não dominado)
    { id: 'D', f3: 35, ripple: 0.5 }, // empate com A (não dominado)
  ];
  const pf = sb.computeParetoFrontier(cands, [{ key: 'f3', dir: 'min' }, { key: 'ripple', dir: 'min' }]);
  const ids = pf.map(x => x.id);
  assert(ids.includes('A') && ids.includes('C') && ids.includes('D') && !ids.includes('B'), `Unexpected Pareto frontier: ${ids.join(',')}`);
});

test('L2-PAR-02 (ALN-CRIT-01): bfQuantizeIndex normaliza -0 e selectAlignmentCandidate separa portCount', () => {
  const { sb } = runSimScript();
  assert(Object.is(sb.bfQuantizeIndex(-1e-9, 0.01), 0), '-0 must normalize to +0');
  const win = sb.selectAlignmentCandidate([
    { Vb_L: 50.0, Fb_Hz: 35.0, portCount: 1, f3: 34, ripple: 0.5, peakDb: 0.5 },
    { Vb_L: 50.0, Fb_Hz: 35.0, portCount: 2, f3: 34, ripple: 0.5, peakDb: 0.5 },
  ], 'bass-reflex', 'musical');
  assert.strictEqual(win.portCount, 1, 'Canonical tie-break must prefer smaller portCount deterministically');
});

test('L2-PAR-03 (ALN-CRIT-03): synthesizeOptimalEnclosure marca planar como UNVERIFIED (EXTREMUM_UNVERIFIED)', () => {
  const { sb } = runSimScript();
  const r = sb.synthesizeOptimalEnclosure({ Fs: 40, Qts: 0.30, Vas: 80, QL: 7, nDrivers: 1, dia: 15, tempC: 20, boxType: 'planar', planarRearMode: 'vented', profile: 'musical' });
  assert.strictEqual(r.feasibilityStatus, 'UNVERIFIED');
  assert.strictEqual(r.infeasibilityReason, 'EXTREMUM_UNVERIFIED');
  assert.strictEqual(r.paretoCount, 0);
});

test('L2-TOP-01 (ALN-CRIT-07/08): selectTopology limpa HPF/LPF obsoletos ao trocar topologia e 03b escala BP6 por Qts', () => {
  const { sb, ctx } = runSimScript();
  vm.runInContext('isAutoTune = false; lastActiveTopology = "bass-reflex"; setHpfEnabled(true, false); setLpfEnabled(true, false);', ctx);
  sb.document.getElementById('boxType').value = 'bass-reflex';
  sb.document.getElementById('tsFs').value = '40';
  sb.document.getElementById('tsQes').value = '0.40';
  sb.document.getElementById('tsQms').value = '6.0';
  sb.document.getElementById('tsVas').value = '80';
  sb.document.getElementById('tsRe').value = '4';
  sb.document.getElementById('tsSd').value = '500';
  sb.document.getElementById('tsPe').value = '400';
  sb.document.getElementById('tsXmax').value = '10';
  sb.document.getElementById('vbInput').value = '60';
  sb.document.getElementById('fbInput').value = '38';
  sb.document.getElementById('qlInput').value = '7';
  sb.document.getElementById('tempInput').value = '20';
  sb.selectTopology('sealed');
  assert.strictEqual(vm.runInContext('isHpfEnabled', ctx), false, 'selectTopology must clear stale HPF on topology change');
  assert.strictEqual(vm.runInContext('isLpfEnabled', ctx), false, 'selectTopology must clear stale LPF on topology change');

  const src03b = fs.readFileSync(path.join(ROOT, 'src', 'sim', '03b-physics-bp-planar.js'), 'utf8');
  assert(src03b.includes('qScaleBp6 = Math.max(0.60, Math.min(1.35'), '03b applyBandPassSynthesis must scale BP6 volumes by Qts');
});

console.log('');
console.log(`RESULTADO: ${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);

