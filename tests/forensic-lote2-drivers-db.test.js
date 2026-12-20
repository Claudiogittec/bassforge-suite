#!/usr/bin/env node
/**
 * BassForge Forensic Audit — Lote 2: Drivers DB & Bridge (BF-FOR-F4-01,03..08 + BF-FOR-006)
 *
 * Uso: node tests/forensic-lote2-drivers-db.test.js
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const ROOT = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const dbHtml = fs.readFileSync(path.join(ROOT, 'drivers-db.html'), 'utf8');
const catalogJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'data', 'drivers-catalog.json'), 'utf8'));

function makeMockEl(tag = 'div', id = '') {
  return {
    tagName: tag.toUpperCase(), id, value: '', textContent: '', innerHTML: '',
    disabled: false, checked: false, open: false, options: [],
    style: {},
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    addEventListener() {}, removeEventListener() {},
    appendChild(c) { if (tag === 'select') this.options.push(c); return c; },
    querySelector() { return null; }, querySelectorAll() { return []; },
    getBoundingClientRect() { return { width: 800, height: 600 }; },
    getContext() { return null; },
  };
}

function runHtmlScript(html, extra = {}) {
  const m = html.match(/<script>([\s\S]*?)<\/script>\s*<\/body>/i);
  assert(m, 'Inline script missing');
  const els = new Map();
  const storage = new Map();
  const sb = {
    console, Math, Number, String, Boolean, Array, Object, JSON, Set, Map, WeakMap, RegExp, Error,
    isNaN, isFinite, parseFloat, parseInt, TextDecoder, TextEncoder,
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
    location: { protocol: 'file:', hostname: '', href: 'file:///app.html', hash: '' },
    document: {
      getElementById(id) { if (!els.has(id)) els.set(id, makeMockEl(id.startsWith('el') ? 'select' : 'div', id)); return els.get(id); },
      createElement(t) { return makeMockEl(t); },
      querySelector() { return null; }, querySelectorAll() { return []; },
      addEventListener() {},
      body: makeMockEl('body'), head: makeMockEl('head'),
      documentElement: { style: {}, scrollWidth: 1280, clientWidth: 1280 },
    },
    ...extra,
  };
  sb.window = sb;
  const ctx = vm.createContext(sb);
  vm.runInContext(m[1], ctx);
  return { sb, ctx, els, storage };
}

const dbEnv = runHtmlScript(dbHtml);
const simEnv = runHtmlScript(indexHtml);

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed += 1; console.log(`  [PASS] ${name}`); }
  catch (e) { failed += 1; console.error(`  [FAIL] ${name}: ${e.message}`); }
}

console.log('');
console.log('===============================================================');
console.log('  FORENSIC LOTE 2 — DRIVERS DB & BRIDGE');
console.log('===============================================================');

test('BF-FOR-F4-01: 36 placeholder drivers (id=42..77) tagged origin=placeholder_unverified and warn in bridge', () => {
  const ph = catalogJson.filter(d => d.id >= 42 && d.id <= 77);
  assert.strictEqual(ph.length, 36);
  assert(ph.every(d => d.origin === 'placeholder_unverified'), 'All 36 placeholders must carry placeholder_unverified');
  simEnv.sb.applyDbDriver(Object.assign({}, ph[0], { mms_cat: 0 }));
  const badgeHtml = simEnv.els.get('dbDriverBadge').innerHTML;
  assert(badgeHtml.includes('placeholder'), 'applyDbDriver badge must warn on placeholder_unverified');
});

test('BF-FOR-F4-03: Fragmented brand spellings canonicalized in catalog', () => {
  const bad = ['18 Sound', 'B&C Speaker', 'DaytonAudio', 'KIKER', 'PHL audio', 'SEAS'];
  const found = catalogJson.filter(d => bad.includes(d.brand));
  assert.strictEqual(found.length, 0, `Unexpected legacy brand aliases: ${found.map(x => x.brand).join(', ')}`);
});

test('BF-FOR-F4-04: CLAudioDatabaseAgent.sanitize + validate rejects missing/zero T/S inputs', () => {
  const agent = vm.runInContext('CLAudioDatabaseAgent', dbEnv.ctx);
  const s1 = agent.sanitize({ brand: 'Broken', model: 'NoTS' });
  const v1 = agent.validate(s1);
  assert.strictEqual(v1.valid, false, 'Missing T/S must fail validation');
  const s2 = agent.sanitize({ brand: 'A', model: 'B', diameter_in: 0, dia: 12, fs: 35, vas: 50, qes: 0.4, qms: 5, re: 4, sd: 500, pe: 300, xmax: 10, znom: 4 });
  assert.strictEqual(s2.diameter_in, 0, 'diameter_in=0 must not fall back to dia=12');
  assert.strictEqual(agent.validate(s2).valid, false, 'diameter_in=0 must fail validation');
});

test('BF-FOR-F4-05: loadCatalogStorage assigns unique non-colliding IDs for zma_ entries', () => {
  const payload = {
    schema: 'bassforge-driver-db/v1',
    factoryCount: 2000,
    drivers: [
      { id: 1, brand: 'A', model: 'M1', diameter_in: 12, znom: 4, pe: 500, sd: 500, fs: 35, vas: 50, qes: 0.4, qms: 5, xmax: 10, re: 3.5, le: 1 },
      { id: 3, brand: 'A', model: 'M3', diameter_in: 12, znom: 4, pe: 500, sd: 500, fs: 35, vas: 50, qes: 0.4, qms: 5, xmax: 10, re: 3.5, le: 1 },
      { id: 'zma_1700000', brand: 'ZMA', model: 'Extracted', diameter_in: 12, znom: 4, pe: 500, sd: 500, fs: 35, vas: 50, qes: 0.4, qms: 5, xmax: 10, re: 3.5, le: 1 },
    ],
  };
  dbEnv.storage.set('BASSFORGE_DRIVER_DB_V1', JSON.stringify(payload));
  dbEnv.sb.loadCatalogStorage();
  const ids = vm.runInContext('DRIVER_CATALOG.map(d => d.id)', dbEnv.ctx);
  assert.strictEqual(new Set(ids).size, ids.length, `Duplicate IDs after loadCatalogStorage: ${ids}`);
});

test('BF-FOR-F4-06 & BF-FOR-006: Bridge normalizes mms/bl/le=0, disambiguates slugs, rejects extreme EBP=Infinity', () => {
  assert.strictEqual(simEnv.sb.validateImportedDriver({ fs: 1e308, qes: 1e-308, qms: 5, vas: 50, re: 4, sd: 500, pe: 300, xmax: 10 }), false);
  const keys = simEnv.sb.upsertDbDrivers([
    { brand: 'Test', model: 'Sub-12', fs: 35, vas: 50, qes: 0.4, qms: 5, re: 4, sd: 500, pe: 300, xmax: 10 },
    { brand: 'Test', model: 'Sub 12', fs: 36, vas: 52, qes: 0.4, qms: 5, re: 4, sd: 500, pe: 300, xmax: 10 },
  ]);
  assert.strictEqual(keys.length, 2);
  assert.notStrictEqual(keys[0], keys[1], 'Distinct models Sub-12 and Sub 12 must not collide');
  simEnv.sb.applyDbDriver({ brand: 'ZMA', model: 'Test', fs: 35, vas: 50, qes: 0.4, qms: 5, re: 4, sd: 500, pe: 300, xmax: 10, le: 0, mms: 120, bl: 18.5 });
  assert.strictEqual(simEnv.els.get('tsMmsCat').value, 120);
  assert.strictEqual(simEnv.els.get('tsBlCat').value, 18.5);
  assert.strictEqual(simEnv.els.get('elLeMh').value, 0);
});

test('BF-FOR-F4-07 & F4-08: parseTsvRows 10-col header mode, le=0 in form, button disable on restore', () => {
  const rows = dbEnv.sb.parseTsvRows('Brand\tModel\tFs\tVas\tQes\tQms\tRe\tSd\tPe\tXmax\nMyBrand\tMyModel\t35\t80\t0.42\t5.5\t3.6\t520\t500\t10');
  assert.strictEqual(rows.length, 1);
  assert.strictEqual(rows[0].origin, 'datasheet');
  assert.strictEqual(rows[0].series, '');
  assert.strictEqual(rows[0].year, 2024);

  dbEnv.sb.carregarNoFormulario({ brand: 'X', model: 'Y', diameter_in: 12, znom: 4, pe: 500, sd: 500, fs: 35, vas: 50, qes: 0.4, qms: 5, xmax: 10, re: 3.5, le: 0 });
  assert.strictEqual(dbEnv.els.get('inp-le').value, 0, 'le=0 must not become 2.0');

  dbEnv.sb.selectRow(1);
  dbEnv.sb.restaurarCatalogoFabrica();
  assert.strictEqual(dbEnv.els.get('btn-del-driver').disabled, true, 'btn-del-driver must be disabled after restore');
});

console.log('---------------------------------------------------------------');
console.log(`  RESULTADO: ${passed} passed, ${failed} failed`);
console.log('---------------------------------------------------------------');
process.exit(failed > 0 ? 1 : 0);
