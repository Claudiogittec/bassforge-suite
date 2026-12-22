#!/usr/bin/env node
/**
 * BassForge Forensic Audit — Factory Defaults, Preferências (F7), Reset & Atalhos (CFG-001..009)
 *
 * Uso: node tests/forensic-factory-defaults.test.js
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const ROOT = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const dbHtml = fs.readFileSync(path.join(ROOT, 'drivers-db.html'), 'utf8');
const simTemplate = fs.readFileSync(path.join(ROOT, 'src', 'sim', 'template.html'), 'utf8');

const noopCtx2d = new Proxy({
  measureText: () => ({ width: 10 }),
  createLinearGradient: () => ({ addColorStop() {} }),
  createRadialGradient: () => ({ addColorStop() {} }),
}, { get(t, k) { return k in t ? t[k] : () => {}; } });

function makeMockEl(tag = 'div', id = '') {
  const classes = new Set();
  return {
    tagName: tag.toUpperCase(),
    id,
    value: '',
    textContent: '',
    innerHTML: '',
    disabled: false,
    checked: false,
    open: false,
    options: id === 'driverPreset'
      ? [{ text: 'BFRD-01 Referência BassForge', value: 'bfrd01' }, { text: 'Oversound 18', value: 'oversound' }]
      : (id === 'elZCoil' || id === 'tsZnom' ? [{ text: '4', value: '4' }, { text: '8', value: '8' }] : []),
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
    appendChild(c) { this.children.push(c); if (tag === 'select' || tag === 'optgroup') this.options.push(c); return c; },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    getBoundingClientRect() { return { width: 800, height: 600, left: 0, top: 0 }; },
    getContext() { return noopCtx2d; },
    scrollIntoView() {},
    focus() {},
  };
}

function runSimScript(initialStorage = {}, initialHash = '') {
  const m = indexHtml.match(/<script>([\s\S]*?)<\/script>\s*<\/body>/i);
  assert(m, 'Inline script missing in index.html');
  const els = new Map();
  const storage = new Map(Object.entries(initialStorage));
  const docListeners = {};
  const sb = {
    console, Math, Number, String, Boolean, Array, Object, JSON, Set, Map, WeakMap, RegExp, Error, Date,
    URLSearchParams, isNaN, isFinite, parseFloat, parseInt, TextDecoder, TextEncoder,
    atob: s => Buffer.from(s, 'base64').toString('binary'),
    btoa: s => Buffer.from(s, 'binary').toString('base64'),
    setTimeout: () => 0, clearTimeout() {}, requestAnimationFrame: () => 0,
    addEventListener() {}, removeEventListener() {},
    confirm: () => true, alert: () => {},
    history: { replaceState() {} },
    localStorage: {
      getItem: k => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: k => storage.delete(k),
    },
    navigator: { userAgent: 'node-vm' },
    location: { protocol: 'file:', hostname: '', pathname: '/index.html', search: '', hash: initialHash, href: 'file:///index.html' + initialHash },
    document: {
      getElementById(id) {
        if (!els.has(id)) {
          const selects = new Set([
            'driverPreset', 'boxType', 'portType', 'hpfType', 'lpfType',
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
      addEventListener(ev, cb) { (docListeners[ev] = docListeners[ev] || []).push(cb); },
      body: makeMockEl('body'),
      head: makeMockEl('head'),
      documentElement: { style: {}, scrollWidth: 1280, clientWidth: 1280 },
    },
  };
  sb.window = sb;
  const ctx = vm.createContext(sb);
  vm.runInContext(m[1], ctx);
  sb.document.getElementById('cabinLen').value = '3.4';
  sb.document.getElementById('driverPreset').value = 'bfrd01';
  return { sb, ctx, els, storage, docListeners };
}

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed += 1; console.log(`  [PASS] ${name}`); }
  catch (e) { failed += 1; console.error(`  [FAIL] ${name}: ${e.stack || e.message}`); }
}

console.log('BassForge Forensic Factory Defaults & Config — CFG-001..009');

test('CFG-001: resetCurrentProject restaura estado de fabrica completo sem residuos', () => {
  const { sb, ctx } = runSimScript();
  const d = sb.document;
  sb.initUI();
  // Suja estado em múltiplas camadas
  d.getElementById('driverPreset').value = 'oversound';
  d.getElementById('simNumDrivers').value = '2';
  d.getElementById('elNumSpk').value = '2';
  d.getElementById('thermalDeltaT').value = '60';
  d.getElementById('wlShape').value = 'trapezoidal';
  d.getElementById('wlMatrixCols').value = '2';
  d.getElementById('wlWheelArch').checked = true;
  d.getElementById('wlBraceFF').checked = true;
  d.getElementById('simApplyZobel').checked = true;
  sb.setLpfEnabled(true, false);
  sb.setLinkwitzEnabled(true, false);
  vm.runInContext('pinnedCrosshairFreq = 55; referenceSnapshot = { label: "Ref" };', ctx);

  sb.resetCurrentProject();

  assert.strictEqual(d.getElementById('driverPreset').value, 'bfrd01', 'driverPreset deve voltar para bfrd01');
  assert.strictEqual(d.getElementById('simNumDrivers').value, '1');
  assert.strictEqual(d.getElementById('elNumSpk').value, '1');
  assert.strictEqual(d.getElementById('thermalDeltaT').value, '0');
  assert.strictEqual(d.getElementById('wlShape').value, 'rectangular');
  assert.strictEqual(d.getElementById('wlMatrixCols').value, '1');
  assert.strictEqual(d.getElementById('wlWheelArch').checked, false);
  assert.strictEqual(d.getElementById('wlBraceFF').checked, false);
  assert.strictEqual(d.getElementById('simApplyZobel').checked, false);
  assert.strictEqual(vm.runInContext('isLpfEnabled', ctx), false);
  assert.strictEqual(vm.runInContext('isLtEnabled', ctx), false);
  assert.strictEqual(vm.runInContext('pinnedCrosshairFreq', ctx), null);
  assert.strictEqual(vm.runInContext('referenceSnapshot', ctx), null);
});

test('CFG-002: BF_FACTORY_DEFAULTS congelado, persistencia BASSFORGE_PREFS_V1 e resetUserPrefsToFactory', () => {
  const { sb, ctx, storage } = runSimScript();
  const fDef = vm.runInContext('BF_FACTORY_DEFAULTS', ctx);
  assert.strictEqual(Object.isFrozen(fDef), true, 'BF_FACTORY_DEFAULTS deve ser Object.freeze');
  assert.strictEqual(fDef.preset, 'bfrd01');
  assert.strictEqual(fDef.ql, 7.0);

  sb.initUI();
  sb.setAnalysisEnvironment('architectural', { skipRender: false });
  sb.setFreqRange(5, 2000);
  sb.toggleChartOpt('showMarkers');

  const rawSaved = storage.get('BASSFORGE_PREFS_V1');
  assert(rawSaved, 'Preferências devem ser gravadas em BASSFORGE_PREFS_V1');
  const parsed = JSON.parse(rawSaved);
  assert.strictEqual(parsed.analysisEnv, 'architectural');
  assert.strictEqual(parsed.chartOpts.fMax, 2000);
  assert.strictEqual(parsed.chartOpts.showMarkers, true);

  // Simula novo boot com o mesmo localStorage
  const boot2 = runSimScript({ BASSFORGE_PREFS_V1: rawSaved });
  boot2.sb.initUI();
  assert.strictEqual(vm.runInContext('analysisEnv', boot2.ctx), 'architectural');
  assert.strictEqual(vm.runInContext('chartOpts.fMax', boot2.ctx), 2000);
  assert.strictEqual(vm.runInContext('chartOpts.showMarkers', boot2.ctx), true);

  // Restaura padrões de fábrica
  boot2.sb.resetUserPrefsToFactory();
  assert.strictEqual(boot2.storage.has('BASSFORGE_PREFS_V1'), false, 'resetUserPrefsToFactory deve remover BASSFORGE_PREFS_V1');
  assert.strictEqual(vm.runInContext('analysisEnv', boot2.ctx), 'automotive');
  assert.strictEqual(vm.runInContext('chartOpts.fMax', boot2.ctx), 1000);
  assert.strictEqual(vm.runInContext('chartOpts.showMarkers', boot2.ctx), false);
});

test('CFG-003: Ctrl+P intercepta keydown e aciona printBuildPackA4()', () => {
  const { sb, docListeners } = runSimScript();
  let calledPrint = 0;
  let prevented = false;
  sb.printBuildPackA4 = () => { calledPrint += 1; return true; };
  const handlers = docListeners.keydown || [];
  assert(handlers.length > 0, 'Deve haver listener keydown no document');
  handlers.forEach(fn => fn({
    ctrlKey: true,
    key: 'p',
    target: { tagName: 'BODY' },
    preventDefault() { prevented = true; }
  }));
  assert.strictEqual(prevented, true, 'Ctrl+P deve chamar preventDefault()');
  assert.strictEqual(calledPrint, 1, 'Ctrl+P deve chamar printBuildPackA4()');
});

test('CFG-004: openConfigModal(modalEnv) (F4) abre grpBoxData e grpDspThermal', () => {
  const { sb } = runSimScript();
  const d = sb.document;
  d.getElementById('grpBoxData').open = false;
  d.getElementById('grpDspThermal').open = false;
  sb.openConfigModal('modalEnv');
  assert.strictEqual(d.getElementById('grpBoxData').open, true, 'F4 deve abrir grpBoxData (Cabine/Sala)');
  assert.strictEqual(d.getElementById('grpDspThermal').open, true, 'F4 deve abrir grpDspThermal (DSP/Térmica)');
});

test('CFG-005: Inputs estaticos iniciais de src/sim/template.html espelham BFRD-01', () => {
  assert(/id="tsFs"[^>]*value="30"/.test(simTemplate), 'tsFs inicial deve ser 30');
  assert(/id="tsQes"[^>]*value="0\.42"/.test(simTemplate), 'tsQes inicial deve ser 0.42');
  assert(/id="tsPe"[^>]*value="300"/.test(simTemplate), 'tsPe inicial deve ser 300');
  assert(/id="tsSd"[^>]*value="330"/.test(simTemplate), 'tsSd inicial deve ser 330');
  assert(/id="tsDia"[^>]*value="10"/.test(simTemplate), 'tsDia inicial deve ser 10');
  assert(/id="tsZnom"[^>]*value="8"/.test(simTemplate), 'tsZnom inicial deve ser 8');
});

test('CFG-006: loadPreset limpa thermalDeltaT, LPF, Linkwitz e sincroniza elNumSpk', () => {
  const { sb, ctx } = runSimScript();
  const d = sb.document;
  d.getElementById('simNumDrivers').value = '2';
  d.getElementById('elNumSpk').value = '4';
  d.getElementById('thermalDeltaT').value = '45';
  sb.setLpfEnabled(true, false);
  sb.setLinkwitzEnabled(true, false);
  d.getElementById('driverPreset').value = 'bfrd01';
  sb.loadPreset({ autoDesign: false });
  assert.strictEqual(d.getElementById('thermalDeltaT').value, '0');
  assert.strictEqual(vm.runInContext('isLpfEnabled', ctx), false);
  assert.strictEqual(vm.runInContext('isLtEnabled', ctx), false);
  assert.strictEqual(d.getElementById('elNumSpk').value, '2');
});

test('CFG-007: Modal F1 documenta Ctrl+N, Ctrl+P, 1 a 5 e Home/End', () => {
  const mF1 = simTemplate.match(/id="modalShortcuts"[\s\S]*?<\/div>\s*<\/div>\s*<\/div>/);
  assert(mF1, 'modalShortcuts ausente');
  const txt = mF1[0];
  assert(txt.includes('Ctrl + N'), 'F1 deve documentar Ctrl + N');
  assert(txt.includes('Ctrl + P'), 'F1 deve documentar Ctrl + P');
  assert(txt.includes('1 a 5'), 'F1 deve documentar 1 a 5');
  assert(txt.includes('Home / End'), 'F1 deve documentar Home / End');
});

test('CFG-008: restaurarCatalogoFabrica em drivers-db.html limpa filtros, pagina e BASSFORGE_ACTIVE_DRIVER_V1', () => {
  const m = dbHtml.match(/<script>([\s\S]*?)<\/script>\s*<\/body>/i);
  assert(m, 'Inline script missing in drivers-db.html');
  const els = new Map();
  const storage = new Map([['BASSFORGE_ACTIVE_DRIVER_V1', '{"name":"Old"}']]);
  const sb = {
    console, Math, Number, String, Boolean, Array, Object, JSON, Set, Map, RegExp, Error, Date,
    isNaN, isFinite, parseFloat, parseInt, confirm: () => true, alert: () => {},
    addEventListener() {}, removeEventListener() {}, setTimeout: () => 0, clearTimeout() {},
    localStorage: {
      getItem: k => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: k => storage.delete(k),
    },
    navigator: { userAgent: 'node-vm' },
    location: { protocol: 'file:', hostname: '', pathname: '/drivers-db.html', search: '', hash: '' },
    document: {
      getElementById(id) {
        if (!els.has(id)) els.set(id, makeMockEl('div', id));
        return els.get(id);
      },
      createElement(t) { return makeMockEl(t); },
      querySelector() { return null; },
      querySelectorAll() { return []; },
      addEventListener() {},
      body: makeMockEl('body'), head: makeMockEl('head'), documentElement: { style: {} },
    },
  };
  sb.window = sb;
  const ctx = vm.createContext(sb);
  vm.runInContext(m[1], ctx);
  sb.document.getElementById('db-search').value = 'Dayton';
  vm.runInContext('dbCurrentPage = 4;', ctx);
  sb.restaurarCatalogoFabrica();
  assert.strictEqual(sb.document.getElementById('db-search').value, '', 'restaurarCatalogoFabrica deve limpar db-search');
  assert.strictEqual(vm.runInContext('dbCurrentPage', ctx), 1, 'restaurarCatalogoFabrica deve voltar para página 1');
  assert.strictEqual(storage.has('BASSFORGE_ACTIVE_DRIVER_V1'), false, 'restaurarCatalogoFabrica deve limpar BASSFORGE_ACTIVE_DRIVER_V1');
});

test('CFG-009: checkIncomingDriverLink via #driver= limpa BASSFORGE_ACTIVE_DRIVER_V1 orfao', () => {
  const drv = {
    brand: 'Test', model: 'Sub15', diameter_in: 15,
    fs: 35, qms: 6, qes: 0.4, re: 3.4, sd: 800, vas: 100, xmax: 10, pe: 800
  };
  const b64 = Buffer.from(JSON.stringify(drv), 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const { sb, storage } = runSimScript({ BASSFORGE_ACTIVE_DRIVER_V1: JSON.stringify(drv) }, `#driver=${b64}`);
  sb.initUI();
  assert.strictEqual(storage.has('BASSFORGE_ACTIVE_DRIVER_V1'), false, 'Consumo de #driver= deve remover BASSFORGE_ACTIVE_DRIVER_V1');
});

console.log(`\nResultado CFG-001..009: ${passed} PASS, ${failed} FAIL`);
process.exit(failed > 0 ? 1 : 0);
