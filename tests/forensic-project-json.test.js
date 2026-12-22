#!/usr/bin/env node
/**
 * BassForge Forensic Audit — Salvar / Abrir Projeto (.json) (PRJ-001..006)
 *
 * Uso: node tests/forensic-project-json.test.js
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
  const baseOpts = id === 'driverPreset'
    ? [{ tagName: 'OPTION', text: 'BFRD-01 Referência BassForge', value: 'bfrd01' }]
    : (id === 'elZCoil' || id === 'tsZnom' ? [{ tagName: 'OPTION', text: '4', value: '4' }, { tagName: 'OPTION', text: '8', value: '8' }] : []);
  const el = {
    tagName: tag.toUpperCase(),
    id,
    type: (id.startsWith('wlBrace') || id === 'wlWheelArch' || id === 'wlProtectBar' || id.startsWith('simApply') || id === 'simUsePathDelay' || id === 'elDerate70') ? 'checkbox' : '',
    value: '',
    textContent: '',
    set innerHTML(v) { this._innerHTML = v; if (v === '') this.children = []; },
    get innerHTML() { return this._innerHTML || ''; },
    _innerHTML: '',
    disabled: false,
    checked: false,
    open: false,
    get options() {
      if (this.tagName !== 'SELECT') return baseOpts;
      const out = [...baseOpts];
      this.children.forEach(c => {
        if (c && c.tagName === 'OPTION') out.push(c);
        else if (c && c.tagName === 'OPTGROUP') (c.children || []).forEach(o => { if (o && o.tagName === 'OPTION') out.push(o); });
      });
      return out;
    },
    selectedIndex: 0,
    children: [],
    style: {},
    width: 800,
    height: 400,
    clientWidth: 800,
    clientHeight: 400,
    classList: {
      add(c) { classes.add(c); },
      remove(c) { classes.delete(c); },
      toggle(c, f) { if (f === undefined) { if (classes.has(c)) classes.delete(c); else classes.add(c); } else if (f) classes.add(c); else classes.delete(c); },
      contains(c) { return classes.has(c); },
    },
    setAttribute() {},
    addEventListener() {},
    removeEventListener() {},
    appendChild(c) {
      this.children.push(c);
      return c;
    },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    getBoundingClientRect() { return { width: 800, height: 600, left: 0, top: 0 }; },
    getContext() { return noopCtx2d; },
  };
  return el;
}

function runSimScript(initialStorage = {}) {
  const m = indexHtml.match(/<script>([\s\S]*?)<\/script>\s*<\/body>/i);
  assert(m, 'Inline script missing in index.html');
  const els = new Map();
  const storage = new Map(Object.entries(initialStorage));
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
          const selects = new Set([
            'driverPreset', 'boxType', 'portType', 'hpfType', 'lpfType', 'bpAlignPreset',
            'wlSlotOrient', 'wlPortLayout', 'wlPortRouting', 'wlPlanarStyle',
            'wlPlanarRearMode', 'simNumDrivers', 'wlShape', 'wlMountMode', 'elZCoil', 'tsZnom', 'wl3dMat'
          ]);
          els.set(id, makeMockEl(selects.has(id) ? 'select' : 'div', id));
        }
        return els.get(id);
      },
      createElement(t) { return makeMockEl(t); },
      querySelector() { return null; },
      querySelectorAll() { return []; },
      addEventListener() {},
      body: makeMockEl('body'), head: makeMockEl('head'), documentElement: { style: {}, scrollWidth: 1280, clientWidth: 1280 },
    },
  };
  sb.window = sb;
  const ctx = vm.createContext(sb);
  vm.runInContext(m[1], ctx);
  sb.document.getElementById('cabinLen').value = '3.4';
  const drvSelEl = sb.document.getElementById('driverPreset');
  drvSelEl.value = 'bfrd01';
  const grpEl = makeMockEl('optgroup', 'customDriversGroup');
  els.set('customDriversGroup', grpEl);
  drvSelEl.appendChild(grpEl);
  return { sb, ctx, els, storage };
}

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed += 1; console.log(`  [PASS] ${name}`); }
  catch (e) { failed += 1; console.error(`  [FAIL] ${name}: ${e.stack || e.message}`); }
}

console.log('BassForge Forensic Project JSON — PRJ-001..006');

test('PRJ-001: applyProjectData limpa estado residual antes de carregar projeto parcial', () => {
  const { sb, ctx } = runSimScript();
  const d = sb.document;
  sb.initUI();
  d.getElementById('wlBraceFF').checked = true;
  d.getElementById('wlWheelArch').checked = true;
  d.getElementById('simApplyZobel').checked = true;
  sb.setLpfEnabled(true, false);
  sb.setLinkwitzEnabled(true, false);
  vm.runInContext('pinnedCrosshairFreq = 42; referenceSnapshot = { label: "Old" };', ctx);

  const ok = sb.applyProjectData({
    schema: 'bassforge-project/v1',
    fields: {
      driverPreset: 'bfrd01', boxType: 'sealed', vbInput: '45', qlInput: '7', tempInput: '20', cabinLen: '3.4',
      tsFs: '30', tsQes: '0.42', tsQms: '4.0', tsVas: '28.98', tsRe: '5.8', tsPe: '300', tsSd: '330', tsXmax: '10', tsVsub: '2.5'
    }
  });
  assert.strictEqual(ok, true);
  assert.strictEqual(d.getElementById('wlBraceFF').checked, false, 'wlBraceFF residual deve ser limpo');
  assert.strictEqual(d.getElementById('wlWheelArch').checked, false, 'wlWheelArch residual deve ser limpo');
  assert.strictEqual(d.getElementById('simApplyZobel').checked, false, 'simApplyZobel residual deve ser limpo');
  assert.strictEqual(vm.runInContext('isLpfEnabled', ctx), false, 'isLpfEnabled residual deve ser desativado');
  assert.strictEqual(vm.runInContext('isLtEnabled', ctx), false, 'isLtEnabled residual deve ser desativado');
  assert.strictEqual(vm.runInContext('referenceSnapshot', ctx), null, 'Curva A residual deve ser limpa');
  assert.strictEqual(vm.runInContext('pinnedCrosshairFreq', ctx), null, 'Mira residual deve ser limpa');
  assert.strictEqual(vm.runInContext('lastActiveTopology', ctx), 'sealed', 'lastActiveTopology deve sincronizar com boxType');
});

test('PRJ-002: hidrata driver db_* ausente preservando nome e Vb/Fb do projeto', () => {
  const { sb } = runSimScript();
  const d = sb.document;
  sb.initUI();
  const ok = sb.applyProjectData({
    schema: 'bassforge-project/v1',
    name: 'Selenium Tornadinho 15 (15")',
    isAutoTune: false,
    fields: {
      driverPreset: 'db_selenium_tornadinho_15__z40',
      boxType: 'bass-reflex', vbInput: '88.5', fbInput: '43.2', qlInput: '7', tempInput: '20', cabinLen: '3.4',
      portType: 'round', numDucts: '2', ductDia: '4', ductThick: '1.5',
      tsFs: '42', tsQes: '0.45', tsQms: '9.1', tsVas: '95', tsRe: '3.2', tsPe: '1100', tsSd: '800', tsXmax: '10', tsDia: '15', tsZnom: '4', tsLe: '1.8', tsVsub: '6.5'
    }
  });
  assert.strictEqual(ok, true);
  assert.strictEqual(d.getElementById('vbInput').value, '88.5', 'Vb exato do projeto deve ser preservado');
  assert.strictEqual(d.getElementById('fbInput').value, '43.2', 'Fb exato do projeto deve ser preservado');
  const drvSel = d.getElementById('driverPreset');
  assert(drvSel.value.startsWith('db_'), `driverPreset hidratado esperado db_*, obtido ${drvSel.value}`);
  assert(drvSel.options.some(o => o.value === drvSel.value), 'Opção hidratada deve existir no select');
});

test('PRJ-003: round-trip preserva bpAlignPreset, bpTargetS/Pa, wl3dMat e chartOpts completos', () => {
  const { sb, ctx } = runSimScript();
  const d = sb.document;
  sb.initUI();
  d.getElementById('boxType').value = 'bp4';
  d.getElementById('bpAlignPreset').value = 'chebyshev_spl';
  d.getElementById('bpTargetS').value = '0.50';
  d.getElementById('bpTargetPa').value = '3.0';
  d.getElementById('wl3dMat').value = 'dark';
  sb.toggleChartOpt('autoScaleY');
  sb.toggleChartOpt('showMarkers');
  sb.toggleChartOpt('showLimits');

  const payload = sb.buildProjectPayload();
  assert.strictEqual(payload.fields.bpAlignPreset, 'chebyshev_spl');
  assert.strictEqual(payload.fields.bpTargetS, '0.50');
  assert.strictEqual(payload.fields.wl3dMat, 'dark');

  const s2 = runSimScript();
  s2.sb.initUI();
  s2.sb.applyProjectData(payload);
  assert.strictEqual(s2.sb.document.getElementById('bpAlignPreset').value, 'chebyshev_spl');
  assert.strictEqual(s2.sb.document.getElementById('bpTargetS').value, '0.50');
  assert.strictEqual(s2.sb.document.getElementById('bpTargetPa').value, '3.0');
  assert.strictEqual(s2.sb.document.getElementById('wl3dMat').value, 'dark');
  assert.strictEqual(vm.runInContext('wl3dMaterial', s2.ctx), 'dark');
  assert.strictEqual(vm.runInContext('chartOpts.autoScaleY', s2.ctx), false);
  assert.strictEqual(vm.runInContext('chartOpts.showMarkers', s2.ctx), true);
  assert.strictEqual(vm.runInContext('chartOpts.showLimits', s2.ctx), false);
});

test('PRJ-004: abrir projeto nao sobrescreve BASSFORGE_PREFS_V1 do usuario', () => {
  const userPrefs = JSON.stringify({ analysisEnv: 'automotive', chartOpts: { fMin: 5, fMax: 1000, autoScaleY: true, showMarkers: false, showLimits: true } });
  const { sb, storage } = runSimScript({ BASSFORGE_PREFS_V1: userPrefs });
  sb.initUI();
  sb.applyProjectData({
    schema: 'bassforge-project/v1',
    analysisEnv: 'architectural',
    fields: { driverPreset: 'bfrd01', boxType: 'sealed', vbInput: '40', qlInput: '7', tsFs: '30' }
  });
  const after = JSON.parse(storage.get('BASSFORGE_PREFS_V1'));
  assert.strictEqual(after.analysisEnv, 'automotive', 'Abrir projeto alheio não deve alterar BASSFORGE_PREFS_V1');
});

test('PRJ-005: resetCurrentProject desmarca wlBraceLR corretamente', () => {
  const { sb } = runSimScript();
  const d = sb.document;
  sb.initUI();
  d.getElementById('wlBraceLR').checked = true;
  sb.resetCurrentProject();
  assert.strictEqual(d.getElementById('wlBraceLR').checked, false, 'wlBraceLR deve ser desmarcado em resetCurrentProject');
});

test('PRJ-006: buildProjectPayload inclui versao/buildId e applyProjectData rejeita Fs/QL/Vb invalidos', () => {
  const { sb } = runSimScript();
  sb.initUI();
  const p = sb.buildProjectPayload();
  assert(typeof p.appVersion === 'string' && p.appVersion.length > 0, 'Payload deve conter appVersion');
  assert(typeof p.buildId === 'string' && p.buildId.length > 0, 'Payload deve conter buildId');
  assert.strictEqual(sb.applyProjectData({ schema: 'bassforge-project/v1', fields: { tsFs: '0', qlInput: '7', vbInput: '30' } }), false, 'Fs=0 deve ser rejeitado');
  assert.strictEqual(sb.applyProjectData({ schema: 'bassforge-project/v1', fields: { tsFs: '30', qlInput: '-5', vbInput: '30' } }), false, 'QL<=0 deve ser rejeitado');
});

console.log(`\nResultado PRJ-001..006: ${passed} PASS, ${failed} FAIL`);
process.exit(failed > 0 ? 1 : 0);
