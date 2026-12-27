#!/usr/bin/env node
/**
 * BassForge Forensic Audit — Lote 4 (v1.5): Governança de Gráficos (BF-PROT-GRAPHS)
 * Cobre GRF-T01..T16: descritores determinísticos, NOT_APPLICABLE, proveniência,
 * compatibilidade Ref A, grade comum (log f + fase wrapped), unidade dB-SPL,
 * rótulo Caixa Pura normalizada, G6_SPLMaxReal em overlays, dspApplied.filters,
 * persistência expandedLogY, formatPinnedTag, exportW DPR=1 e sidecar FRD/ZMA.
 *
 * Uso: node tests/forensic-lote4-v15.test.js
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const ROOT = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const src04 = fs.readFileSync(path.join(ROOT, 'src/sim/04-charts-canvas.js'), 'utf8');
const src03c = fs.readFileSync(path.join(ROOT, 'src/sim/03c-physics-solver.js'), 'utf8')
  + '\n' + fs.readFileSync(path.join(ROOT, 'src/sim/03d-physics-curves.js'), 'utf8');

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
    toDataURL() { return 'data:image/png;base64,'; },
    click() {},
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
    devicePixelRatio: 2,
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
          const tag = /^(driverPreset|boxType|portType|hpfType|lpfType|autoDesignProfile|wlSlotOrient|wlPortLayout|wlPlanarRearMode|wlPlanarStyle|simNumDrivers|bpAlignPreset|expandedOverlay|expandedSelect)$/.test(id)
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
  return { sb, ctx, els, storage };
}

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed += 1; console.log(`  [PASS] ${name}`); }
  catch (e) { failed += 1; console.error(`  [FAIL] ${name}: ${e.message}`); }
}

console.log('');
console.log('===============================================================');
console.log('  FORENSIC LOTE 4 (v1.5) — BF-PROT-GRAPHS (GRF-T01..T16)');
console.log('===============================================================');

const { ctx, els, storage } = runSimScript();

test('GRF-T01: buildCurveDescriptor rejects invalid seriesId', () => {
  const r = vm.runInContext(`buildCurveDescriptor('G99')`, ctx);
  assert.strictEqual(r.valid, false);
  assert.strictEqual(r.code, 'INVALID_SERIES');
});

test('GRF-T02: buildCurveDescriptor deterministic curveId with sourceId/dataRevision/isRefA', () => {
  const a = vm.runInContext(`buildCurveDescriptor('G4', { sourceId: 'drv1', dataRevision: 3, isRefA: true })`, ctx);
  const b = vm.runInContext(`buildCurveDescriptor('G4', { sourceId: 'drv1', dataRevision: 3, isRefA: false })`, ctx);
  assert.strictEqual(a.valid, true);
  assert.strictEqual(a.curveId, 'G4:drv1:r3:A');
  assert.strictEqual(b.curveId, 'G4:drv1:r3:B');
});

test('GRF-T03: G2 and G9 marked NOT_APPLICABLE on sealed and free-air', () => {
  const g2s = vm.runInContext(`buildCurveDescriptor('G2', { meta: { boxType: 'sealed' } })`, ctx);
  const g9f = vm.runInContext(`buildCurveDescriptor('G9', { meta: { boxType: 'free-air' } })`, ctx);
  const g9b = vm.runInContext(`buildCurveDescriptor('G9', { meta: { boxType: 'bass-reflex' } })`, ctx);
  assert.strictEqual(g2s.availability, 'NOT_APPLICABLE');
  assert.strictEqual(g9f.status, 'NOT_APPLICABLE');
  assert.strictEqual(g9b.status, 'OK');
});

test('GRF-T04: measured_verified without evidenceRef downgrades to measured_unverified', () => {
  const noEv = vm.runInContext(`buildCurveDescriptor('G4', { provenanceClass: 'measured_verified' })`, ctx);
  const withEv = vm.runInContext(`buildCurveDescriptor('G4', { provenanceClass: 'measured_verified', evidenceRef: 'rew:2026-01' })`, ctx);
  assert.strictEqual(noEv.provenanceClass, 'measured_unverified');
  assert.strictEqual(withEv.provenanceClass, 'measured_verified');
});

test('GRF-T05: CHART_REGISTRY standardizes dB-SPL for G2, G5, G6, G10 and has referenceKind', () => {
  const units = vm.runInContext(`({
    G2: CHART_REGISTRY.G2.unit,
    G5: CHART_REGISTRY.G5.unit,
    G6: CHART_REGISTRY.G6.unit,
    G10: CHART_REGISTRY.G10.unit,
    rk4: CHART_REGISTRY.G4.referenceKind,
    rk11: CHART_REGISTRY.G11.referenceKind
  })`, ctx);
  assert.strictEqual(units.G2, 'dB-SPL');
  assert.strictEqual(units.G5, 'dB-SPL');
  assert.strictEqual(units.G6, 'dB-SPL');
  assert.strictEqual(units.G10, 'dB-SPL');
  assert.strictEqual(units.rk4, 'relative_normalized');
  assert.strictEqual(units.rk11, 'magnitude_ohm');
});

test('GRF-T06: evaluateRefACompatibility detects blocking mismatch vs warn vs compatible', () => {
  const ok = vm.runInContext(`evaluateRefACompatibility({ unit: 'dB-SPL', radiationModel: '2pi_ground_plane', ambientTempC: 20, coilDeltaT_C: 0, dspApplied: { filters: [] } }, { unit: 'dB-SPL', radiationModel: '2pi_ground_plane', ambientTempC: 20, coilDeltaT_C: 0, dspApplied: { filters: [] } })`, ctx);
  const warn = vm.runInContext(`evaluateRefACompatibility({ unit: 'dB-SPL', ambientTempC: 20, coilDeltaT_C: 0, dspApplied: { filters: [] } }, { unit: 'dB-SPL', ambientTempC: 25, coilDeltaT_C: 50, dspApplied: { filters: [{ kind: 'hpf', fc: 30 }] } })`, ctx);
  const block = vm.runInContext(`evaluateRefACompatibility({ unit: 'dB-SPL', radiationModel: '2pi_ground_plane' }, { unit: 'dB-SPL', radiationModel: '2pi_infinite_baffle' })`, ctx);
  assert.strictEqual(ok.status, 'COMPATIBLE');
  assert.strictEqual(ok.compatible, true);
  assert.strictEqual(warn.status, 'WARN');
  assert.strictEqual(warn.compatible, true);
  assert(warn.reasons.includes('AMBIENT_TEMP_DIFF'));
  assert(warn.reasons.includes('COIL_DELTA_T_DIFF'));
  assert(warn.reasons.includes('DSP_FILTER_DIFF'));
  assert.strictEqual(block.status, 'INCOMPATIBLE');
  assert.strictEqual(block.compatible, false);
});

test('GRF-T07: compareSeriesOnCommonGrid interpolates linearly/log-f and wraps phase delta', () => {
  const r = vm.runInContext(`compareSeriesOnCommonGrid([10, 100], [0, 10], [10, 31.6227766, 100], [0, 5, 10], 'linear')`, ctx);
  assert.strictEqual(r.frequencies.length, 3);
  assert(Math.abs(r.delta[1]) < 0.05, 'expected ~0 delta at 31.6 Hz, got ' + r.delta[1]);
  const ph = vm.runInContext(`compareSeriesOnCommonGrid([20, 40], [179, 179], [20, 40], [-179, -179], 'phase')`, ctx);
  assert(Math.abs(ph.delta[0] - 2) < 0.01, 'expected wrapped +2 deg delta, got ' + ph.delta[0]);
});

test('GRF-T08: Caixa Pura label updated to normalizada (not 1W)', () => {
  assert(src04.includes('Caixa Pura (sem DSP, normalizada)'), 'Missing normalized label');
  assert(!src04.includes('Caixa Pura (sem DSP, 1W)'), 'Old 1W label still present');
});

test('GRF-T09: spl_box and spl_car overlays prefer G6_SPLMaxReal', () => {
  vm.runInContext(`
    currentCurves = {
      frequencies: [20, 40, 80],
      G2_VentSPL: [90, 110, 100],
      G5_SPLinCar: [110, 120, 115],
      G6_SPLThermic: [105, 118, 112],
      G6_SPLMaxReal: [98, 114, 112],
      G10_ConeSPL: [95, 108, 111],
      meta: { boxType: 'bass-reflex', tempC: 20, deltaT: 0, radiationModel: '2pi_ground_plane', dspApplied: { filters: [] } }
    };
    document.getElementById('expandedOverlay').value = 'spl_box';
  `, ctx);
  const box = vm.runInContext(`getExpandedOverlayConfig(CHART_REGISTRY.G6)`, ctx);
  assert.strictEqual(box.series[0].values[0], 98);
  vm.runInContext(`document.getElementById('expandedOverlay').value = 'spl_car';`, ctx);
  const car = vm.runInContext(`getExpandedOverlayConfig(CHART_REGISTRY.G5)`, ctx);
  assert.strictEqual(car.series[1].values[0], 98);
  vm.runInContext(`document.getElementById('expandedOverlay').value = 'none';`, ctx);
});

test('GRF-T10: hasDspFilter driven by dspFilters only (not ampRgOhm)', () => {
  assert(src03c.includes('const dspFilters = [];'), 'Missing dspFilters array in 03c');
  assert(src03c.includes('const hasDspFilter = dspFilters.length > 0;'), 'hasDspFilter must use dspFilters.length');
  assert(src03c.includes('dspApplied: { filters: dspFilters }'), 'meta must publish dspApplied.filters');
});

test('GRF-T11: expandedLogY defaults in BF_FACTORY_DEFAULTS and persists via toggleExpandedLogY', () => {
  const def = vm.runInContext(`BF_FACTORY_DEFAULTS.chartOpts.expandedLogY`, ctx);
  assert.strictEqual(def, false);
  vm.runInContext(`currentCurves = null; expandedLogY = false; toggleExpandedLogY();`, ctx);
  assert.strictEqual(vm.runInContext(`chartOpts.expandedLogY`, ctx), true);
  const saved = JSON.parse(storage.get('BASSFORGE_PREFS_V1'));
  assert.strictEqual(saved.chartOpts.expandedLogY, true);
  vm.runInContext(`resetUserPrefsToFactory();`, ctx);
  assert.strictEqual(vm.runInContext(`expandedLogY`, ctx), false);
});

test('GRF-T12: formatPinnedTag handles pinned inside and outside band', () => {
  assert.strictEqual(vm.runInContext(`formatPinnedTag(50, false, 10, 200)`, ctx), '');
  assert.strictEqual(vm.runInContext(`formatPinnedTag(50, true, 10, 200)`, ctx), '[FIXO] ');
  assert.strictEqual(vm.runInContext(`formatPinnedTag(300, true, 10, 200)`, ctx), '[FIXO · fora da banda] ');
});

test('GRF-T13: drawLogChart forces dpr = 1 when exportW/exportH are set', () => {
  assert(src04.includes('const dpr = (options.exportW > 0 && options.exportH > 0) ? 1 : (window.devicePixelRatio || 1);'), 'Missing export dpr=1 guard');
  const cv = makeMockEl('canvas', 'expTest');
  ctx.__expCv = cv;
  vm.runInContext(`drawLogChart(__expCv, [20, 40, 80], [0, 1, 0], CHART_REGISTRY.G4, { exportW: 1280, exportH: 720, isExpanded: true })`, ctx);
  assert.strictEqual(cv.width, 1280);
  assert.strictEqual(cv.height, 720);
});

test('GRF-T14: exportExpandedPNG enriches exportSubtitle with meta fields', () => {
  assert(src04.includes('Pe='), 'Missing Pe in exportSubtitle');
  assert(src04.includes('ΔT='), 'Missing ΔT in exportSubtitle');
  assert(src04.includes('Tamb='), 'Missing Tamb in exportSubtitle');
  assert(src04.includes('Env='), 'Missing Env in exportSubtitle');
  assert(src04.includes('Rad='), 'Missing Rad in exportSubtitle');
});

test('GRF-T15: buildExportSidecarManifest validates format and emits metadata', () => {
  const bad = vm.runInContext(`buildExportSidecarManifest('csv', {})`, ctx);
  assert.strictEqual(bad.valid, false);
  assert.strictEqual(bad.code, 'INVALID_EXPORT_FORMAT');
  const frd = vm.runInContext(`buildExportSidecarManifest('frd', { driverKey: 'jbl15', boxType: 'bass-reflex', tempC: 25, deltaT: 40, dspApplied: { filters: [{ kind: 'hpf', fc: 35 }] } })`, ctx);
  const zma = vm.runInContext(`buildExportSidecarManifest('.zma', { driverKey: 'jbl15', boxType: 'sealed' })`, ctx);
  assert.strictEqual(frd.valid, true);
  assert.strictEqual(frd.seriesUnit, 'dB-SPL');
  assert.strictEqual(frd.dspApplied.filters.length, 1);
  assert.strictEqual(zma.valid, true);
  assert.strictEqual(zma.seriesUnit, 'Ω');
});

test('GRF-T16: captureSnapshotA enriches referenceSnapshot.meta and overlay returns refAStatus', () => {
  vm.runInContext(`
    const _base = {
      frequencies: [20, 40, 80],
      G6_SPLMaxReal: [98, 114, 112],
      meta: { boxType: 'bass-reflex', Vb: 30, Fb: 32, tempC: 22, deltaT: 10, driverKey: 'ref1', radiationModel: '2pi_ground_plane', dspApplied: { filters: [] }, projectStateRev: { simRefRev: 2 } }
    };
    Object.values(CHART_REGISTRY).forEach(c => { if (c && c.key) _base[c.key] = [1, 2, 3]; });
    _base.G4_NormAmp = [-3, 0, -1];
    _base.G6_SPLThermic = [105, 118, 112];
    currentCurves = _base;
    document.getElementById('expandedSelect').value = 'G4';
    document.getElementById('expandedOverlay').value = 'none';
    captureSnapshotA();
  `, ctx);
  const snapMeta = vm.runInContext(`referenceSnapshot.meta`, ctx);
  assert.strictEqual(snapMeta.sourceId, 'ref1');
  assert.strictEqual(snapMeta.dataRevision, 2);
  assert.strictEqual(snapMeta.ambientTempC, 22);
  assert.strictEqual(snapMeta.coilDeltaT_C, 10);
  const ov = vm.runInContext(`getExpandedOverlayConfig(CHART_REGISTRY.G4)`, ctx);
  assert(ov.refAStatus && ov.refAStatus.status === 'COMPATIBLE', 'Missing COMPATIBLE refAStatus');
});

console.log('');
console.log(`Resumo Lote 4 (v1.5): ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
