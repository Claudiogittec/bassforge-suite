#!/usr/bin/env node
/**
 * BassForge Forensic Audit — Carregamento de Driver no Simulador (SIM-DRV-001..007)
 *
 * Uso: node tests/forensic-sim-driver-load.test.js
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const ROOT = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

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
    options: [],
    children: [],
    style: {},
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
    getBoundingClientRect() { return { width: 800, height: 600 }; },
    getContext() { return null; },
  };
}

function runSimScript(opts = {}) {
  const m = indexHtml.match(/<script>([\s\S]*?)<\/script>\s*<\/body>/i);
  assert(m, 'Inline script missing in index.html');
  const els = new Map();
  const storage = new Map();
  if (opts.storageInit) {
    for (const [k, v] of Object.entries(opts.storageInit)) storage.set(k, v);
  }
  const historyCalls = [];
  const loc = {
    protocol: 'file:',
    hostname: '',
    pathname: '/index.html',
    search: opts.search || '',
    hash: opts.hash || '',
    href: 'file:///index.html' + (opts.search || '') + (opts.hash || ''),
  };
  const sb = {
    console, Math, Number, String, Boolean, Array, Object, JSON, Set, Map, WeakMap, RegExp, Error, Date,
    URLSearchParams,
    isNaN, isFinite, parseFloat, parseInt, TextDecoder, TextEncoder,
    atob: s => Buffer.from(s, 'base64').toString('binary'),
    btoa: s => Buffer.from(s, 'binary').toString('base64'),
    setTimeout: () => 0, clearTimeout() {}, requestAnimationFrame: () => 0,
    addEventListener() {}, removeEventListener() {},
    confirm: () => true, alert: () => {},
    history: {
      replaceState(_s, _t, u) {
        historyCalls.push(u);
        const hashIdx = String(u).indexOf('#');
        loc.hash = hashIdx >= 0 ? String(u).slice(hashIdx) : '';
      },
    },
    localStorage: {
      getItem: k => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: k => storage.delete(k),
    },
    navigator: { userAgent: 'node-vm' },
    location: loc,
    document: {
      getElementById(id) {
        if (!els.has(id)) {
          const tag = (id === 'driverPreset' || id === 'elZCoil' || id === 'boxType' || id === 'portType' || id === 'hpfType')
            ? 'select'
            : (id === 'customDriversGroup' ? 'optgroup' : 'div');
          els.set(id, makeMockEl(tag, id));
        }
        return els.get(id);
      },
      createElement(t) { return makeMockEl(t); },
      querySelector() { return null; },
      querySelectorAll() { return []; },
      addEventListener() {},
      body: makeMockEl('body'),
      head: makeMockEl('head'),
      documentElement: { style: {}, scrollWidth: 1280, clientWidth: 1280 },
    },
  };
  sb.window = sb;
  const ctx = vm.createContext(sb);
  vm.runInContext(m[1], ctx);
  return { sb, ctx, els, storage, loc, historyCalls };
}

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed += 1; console.log(`  [PASS] ${name}`); }
  catch (e) { failed += 1; console.error(`  [FAIL] ${name}: ${e.message}`); }
}

console.log('');
console.log('===============================================================');
console.log('  FORENSIC SIM DRIVER LOAD — SIM-DRV-001..007');
console.log('===============================================================');

test('SIM-DRV-001: dbDriverId distinguishes znom variants (4 ohm vs 8 ohm) and reference_id', () => {
  const { sb, ctx } = runSimScript();
  const d4 = { brand: 'JBL', model: 'Tornado 15SWT', znom: 4, diameter_in: 15, fs: 41, vas: 76, qes: 0.45, qms: 16, re: 3.4, sd: 841, pe: 1100, xmax: 10.6 };
  const d8 = { brand: 'JBL', model: 'Tornado 15SWT', znom: 8, diameter_in: 15, fs: 42, vas: 75, qes: 0.44, qms: 15, re: 6.2, sd: 841, pe: 1100, xmax: 10.6 };
  const keys = sb.upsertDbDrivers([d4, d8]);
  assert.strictEqual(keys.length, 2, 'Two znom variants must produce two distinct keys');
  assert.notStrictEqual(keys[0], keys[1], '4 ohm and 8 ohm keys must differ');
  const map = vm.runInContext('DB_DRIVERS_MAP', ctx);
  assert.strictEqual(Object.keys(map).length, 2, 'Both variants must remain in DB_DRIVERS_MAP');
});

test('SIM-DRV-002: applyDbDriver resets residual thermal/LPF/Linkwitz, updates electrical, and checkIncomingDriverLink clears hash', () => {
  const pa460 = {
    brand: 'Dayton Audio', model: 'PA460-8', diameter_in: 18, znom: 8, pe: 500,
    sd: 1241.1, fs: 28.3, vas: 402, qes: 0.34, qms: 11.2, xmax: 6, re: 5.6, le: 3.9,
  };
  const b64 = Buffer.from(JSON.stringify(pa460), 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const { sb, els, loc, historyCalls } = runSimScript({ hash: '#driver=' + b64 });

  // Simulate dirty prior project state
  sb.document.getElementById('thermalDeltaT').value = '45';
  let elecUpdated = 0;
  sb.updateElectrical = () => { elecUpdated++; };
  let lpfReset = null, ltReset = null;
  sb.setLpfEnabled = (on) => { lpfReset = on; };
  sb.setLinkwitzEnabled = (on) => { ltReset = on; };

  const ok = sb.checkIncomingDriverLink();
  assert.strictEqual(ok, true, 'checkIncomingDriverLink must accept valid PA460-8 hash');
  assert.strictEqual(String(els.get('thermalDeltaT').value), '0', 'thermalDeltaT must reset to 0');
  assert.strictEqual(lpfReset, false, 'LPF must reset off on new DB driver');
  assert.strictEqual(ltReset, false, 'Linkwitz Transform must reset off on new DB driver');
  assert(elecUpdated >= 1, 'updateElectrical must be called after applyDbDriver');
  assert.strictEqual(loc.hash, '', 'URL #driver= hash must be cleared via history.replaceState');
  assert(historyCalls.length >= 1, 'history.replaceState must be invoked');
});

test('SIM-DRV-003: validateBridgeDriver matches validateImportedDriver bounds and writes errors to #driverInsightsBar', () => {
  const { sb, els } = runSimScript();
  assert.strictEqual(sb.validateBridgeDriver({ fs: 4, qes: 0.4, qms: 5, re: 4, vas: 50, pe: 300, sd: 500, xmax: 10 }), false, 'fs=4 must be rejected');
  assert.strictEqual(sb.validateBridgeDriver({ fs: 35, qes: 12, qms: 5, re: 4, vas: 50, pe: 300, sd: 500, xmax: 10 }), false, 'qes=12 must be rejected');
  const res = sb.applyDbDriver({ fs: 4, qes: 0.4, qms: 5, re: 4, vas: 50, pe: 300, sd: 500, xmax: 10 });
  assert.strictEqual(res, false, 'applyDbDriver must return false for invalid driver');
  assert(els.get('driverInsightsBar').textContent.includes('rejeitado'), 'Rejection must surface in #driverInsightsBar');
});

test('SIM-DRV-004: refreshCustomDriversDropdown sorts drivers alphanumerically by brand/model', () => {
  const { sb, els } = runSimScript();
  sb.upsertDbDrivers([
    { brand: 'Oversound', model: 'Sub 800', znom: 8, diameter_in: 18, fs: 40, vas: 185, qes: 0.42, qms: 7.2, re: 5.1, sd: 1210, pe: 800, xmax: 10 },
    { brand: 'Beyma', model: '18LEX1000Fe', znom: 8, diameter_in: 18, fs: 34, vas: 180, qes: 0.34, qms: 6.6, re: 5.4, sd: 1255, pe: 1000, xmax: 11 },
    { brand: 'Dayton Audio', model: 'PA460-8', znom: 8, diameter_in: 18, fs: 28.3, vas: 402, qes: 0.34, qms: 11.2, re: 5.6, sd: 1241, pe: 500, xmax: 6 },
  ]);
  const grp = els.get('customDriversGroup');
  const labels = grp.options.map(o => o.textContent);
  assert(labels[0].startsWith('Beyma'), `First option must be Beyma, got: ${labels[0]}`);
  assert(labels[1].startsWith('Dayton Audio'), `Second option must be Dayton Audio, got: ${labels[1]}`);
  assert(labels[2].startsWith('Oversound'), `Third option must be Oversound, got: ${labels[2]}`);
});

test('SIM-DRV-005: initUI consumes BASSFORGE_ACTIVE_DRIVER_V1 when no URL hash/preset is present', () => {
  const activeDrv = {
    brand: 'Dayton Audio', model: 'PA460-8', diameter_in: 18, znom: 8, pe: 500,
    sd: 1241.1, fs: 28.3, vas: 402, qes: 0.34, qms: 11.2, xmax: 6, re: 5.6, le: 3.9,
  };
  const { sb, els, storage } = runSimScript({
    storageInit: { BASSFORGE_ACTIVE_DRIVER_V1: JSON.stringify(activeDrv) },
  });
  sb.initUI();
  assert.strictEqual(String(els.get('tsFs').value), '28.3', 'initUI must apply active driver from BASSFORGE_ACTIVE_DRIVER_V1');
  assert.strictEqual(storage.get('BASSFORGE_ACTIVE_DRIVER_V1'), undefined, 'BASSFORGE_ACTIVE_DRIVER_V1 must be cleared once consumed');
});

test('SIM-DRV-006: updateSimAdvancedTelemetry avoids artificial 1g/eta0 floors when Fs=0 or Cms=0', () => {
  const { sb, els } = runSimScript();
  sb.updateSimAdvancedTelemetry({
    Fs: 0, Vas: 0, Sd_m2: 0, rho: 1.2056, c: 343.37,
    Qes: 0, Qms: 0, Qts: 0, EBP: 0, Re: 0, Xmax_mm: 0, Vd: 0, no_frac: 0,
  });
  assert.strictEqual(els.get('sim-mmd').textContent, '—');
  assert.strictEqual(els.get('sim-spl1w').textContent, '—');
});

test('SIM-DRV-007: importDriversJsonFile assigns unique positive numeric IDs in localStorage', () => {
  const { sb, storage } = runSimScript();
  const payload = [
    { brand: 'Alpha', model: 'D1', znom: 8, diameter_in: 12, fs: 35, vas: 60, qes: 0.4, qms: 6, re: 5.5, sd: 530, pe: 400, xmax: 8 },
    { brand: 'Beta', model: 'D2', znom: 4, diameter_in: 15, fs: 32, vas: 110, qes: 0.38, qms: 7, re: 3.2, sd: 840, pe: 700, xmax: 10 },
  ];
  let capturedReader = null;
  sb.FileReader = function () { capturedReader = this; this.readAsText = () => {}; };
  sb.importDriversJsonFile({ files: [{ name: 'drivers.json' }], value: 'x' });
  assert(capturedReader && capturedReader.onload, 'FileReader onload must be wired');
  capturedReader.onload({ target: { result: JSON.stringify(payload) } });
  const saved = JSON.parse(storage.get('BASSFORGE_DRIVER_DB_V1'));
  assert.strictEqual(saved.drivers.length, 2);
  assert(saved.drivers.every(d => Number.isInteger(d.id) && d.id > 0), 'Every persisted driver must have positive integer id');
  assert.notStrictEqual(saved.drivers[0].id, saved.drivers[1].id, 'Persisted IDs must be unique');
});

console.log('');
console.log(`RESULTADO: ${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
