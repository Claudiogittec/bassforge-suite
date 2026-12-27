#!/usr/bin/env node
/**
 * BassForge Forensic Audit — Cadastro do Transdutor (DB-CAD-001..005 + Sd/Xmax/Le@1kHz)
 *
 * Uso: node tests/forensic-db-cadastro.test.js
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const ROOT = path.resolve(__dirname, '..');
const dbHtml = fs.readFileSync(path.join(ROOT, 'drivers-db.html'), 'utf8');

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
    style: {},
    classList: {
      add(c) { classes.add(c); },
      remove(c) { classes.delete(c); },
      toggle(c, force) {
        if (force === undefined) {
          if (classes.has(c)) classes.delete(c); else classes.add(c);
        } else if (force) classes.add(c); else classes.delete(c);
      },
      contains(c) { return classes.has(c); },
    },
    setAttribute() {},
    addEventListener() {},
    removeEventListener() {},
    appendChild(c) { if (tag === 'select') this.options.push(c); return c; },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    getBoundingClientRect() { return { width: 800, height: 600 }; },
    getContext() { return null; },
  };
}

function runDbScript() {
  const m = dbHtml.match(/<script>([\s\S]*?)<\/script>\s*<\/body>/i);
  assert(m, 'Inline script missing in drivers-db.html');
  const els = new Map();
  const storage = new Map();
  const sb = {
    console, Math, Number, String, Boolean, Array, Object, JSON, Set, Map, WeakMap, RegExp, Error, Date,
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
    location: { protocol: 'file:', hostname: '', href: 'file:///drivers-db.html', hash: '' },
    document: {
      getElementById(id) { if (!els.has(id)) els.set(id, makeMockEl(id.startsWith('inp-origin') ? 'select' : 'div', id)); return els.get(id); },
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
  sb.loadCatalogStorage();
  return { sb, ctx, els, storage };
}

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed += 1; console.log(`  [PASS] ${name}`); }
  catch (e) { failed += 1; console.error(`  [FAIL] ${name}: ${e.message}`); }
}

console.log('');
console.log('===============================================================');
console.log('  FORENSIC DB CADASTRO — TRANSUTOR & AUDITORIA CRUZADA');
console.log('===============================================================');

test('DB-CAD-001: Editing BFRD-01 preserves reference_id/spec_class and updates in-place without duplicating', () => {
  const { sb, ctx, els } = runDbScript();
  const catalogBefore = vm.runInContext('DRIVER_CATALOG', ctx);
  const countBefore = catalogBefore.length;
  const bfrd = catalogBefore.find(d => d.reference_id === 'BFRD-01');
  assert(bfrd, 'BFRD-01 must exist in catalog');
  sb.carregarNoFormulario(bfrd);
  assert.strictEqual(els.get('form-mode-badge').textContent, `Editando #${bfrd.id}`);
  els.get('inp-model').value = `${bfrd.model} (Rev)`;
  sb.adicionarTabela();
  const catalogAfter = vm.runInContext('DRIVER_CATALOG', ctx);
  assert.strictEqual(catalogAfter.length, countBefore, 'Saving edited driver must not duplicate record');
  const updated = catalogAfter.find(d => d.id === bfrd.id);
  assert(updated, 'Updated driver must keep same id');
  assert.strictEqual(updated.reference_id, 'BFRD-01', 'reference_id must be preserved');
  assert.strictEqual(updated.spec_class, bfrd.spec_class, 'spec_class must be preserved');
  assert(dbHtml.includes('value="placeholder_unverified"'), 'inp-origin must include placeholder_unverified');
});

test('DB-CAD-002: carregarNoFormulario does not fabricate fake values for zero/empty fields and keeps le=0', () => {
  const { sb, els } = runDbScript();
  sb.carregarNoFormulario({
    id: 999, brand: 'Test', model: 'ZeroLe', year: 0, diameter_in: 0, znom: 0,
    pe: 0, sd: 0, fs: 0, vas: 0, qes: 0, qms: 0, xmax: 0, re: 0, le: 0,
  });
  assert.strictEqual(els.get('inp-dia').value, '', 'diameter_in=0 must remain empty, not 15');
  assert.strictEqual(els.get('inp-fs').value, '', 'fs=0 must remain empty, not 40');
  assert.strictEqual(els.get('inp-le').value, 0, 'le=0 must remain 0');
});

test('DB-CAD-003: All 12 mandatory fields have *, LE @1kHz label exists, invalid Hvc/Hgap is rejected', () => {
  for (const lbl of [
    'FABRICANTE / MARCA *', 'MODELO *', 'DIÂMETRO (″) *', 'ZNOM (Ω) *',
    'PE (W RMS) *', 'SD (cm²) *', 'FS (Hz) *', 'VAS (L) *',
    'QES *', 'QMS *', 'XMAX (mm) *', 'RE (Ω) *', 'LE @1kHz (mH)'
  ]) {
    assert(dbHtml.includes(lbl), `Missing label "${lbl}" in drivers-db.html`);
  }
  const { sb, ctx, els } = runDbScript();
  sb.resetForm();
  els.get('inp-brand').value = 'A';
  els.get('inp-model').value = 'B';
  els.get('inp-dia').value = '12';
  els.get('inp-znom').value = '4';
  els.get('inp-pe').value = '500';
  els.get('inp-sd').value = '500';
  els.get('inp-fs').value = '35';
  els.get('inp-vas').value = '50';
  els.get('inp-qes').value = '0.4';
  els.get('inp-qms').value = '5';
  els.get('inp-xmax').value = '10';
  els.get('inp-re').value = '3.5';
  els.get('inp-coils').value = 'abc';
  const d = sb.getFormValues();
  const agent = vm.runInContext('CLAudioDatabaseAgent', ctx);
  const val = agent.validate(d);
  assert.strictEqual(val.valid, false, 'Malformed Hvc/Hgap must fail validation');
  assert(val.invalidIds.includes('inp-coils'), 'invalidIds must include inp-coils');
});

test('DB-CAD-004: resetForm() yields INCOMPLETE verdict, zero Mms/Mmd, null SPL1W, no 40Hz fallback', () => {
  const { sb, ctx, els } = runDbScript();
  sb.resetForm();
  assert.strictEqual(els.get('form-mode-badge').textContent, 'Novo');
  const calc = vm.runInContext('currentCalculation', ctx);
  assert.strictEqual(calc.veredito, 'INCOMPLETE', 'Empty form must have INCOMPLETE verdict');
  assert.strictEqual(calc.Mms, 0, 'Mms must be 0 when form is empty');
  assert.strictEqual(calc.Mmd_g, 0, 'Mmd must be 0 when form is empty (no 1.0g floor)');
  assert.strictEqual(calc.SPL1W, null, 'SPL1W must be null when form is empty');
  assert.strictEqual(els.get('drv-spl1w').textContent, '—');
  assert.strictEqual(els.get('drv-mmd').textContent, '—');
  assert(els.get('aud-fs-1').textContent.includes('informe Mms cat.'), 'Audit FS-01 must not fake tautological match');
});

test('DB-CAD-005: Atmospheric labels match BF_ATMO_REF dry air (no ISO 9613-1)', () => {
  assert(!dbHtml.includes('ISO 9613-1'), 'drivers-db.html must not claim ISO 9613-1');
  assert(dbHtml.includes('c = 343.37 m/s · ρ = 1.2056 kg/m³'), 'Static atmospheric label must match BF_ATMO_REF');
});

test('Assisted Sd (0.855xD) and Xmax estimators + underhung detection', () => {
  const { sb, ctx, els } = runDbScript();
  sb.resetForm();
  els.get('inp-dia').value = '15';
  sb.estimarSdPorDiametro();
  const sd = Number(els.get('inp-sd').value);
  assert(sd >= 820 && sd <= 845, `Expected 15" estimated Sd near ~833 cm2, got ${sd}`);

  els.get('inp-coils').value = '29 / 12';
  sb.estimarXmaxPorBobina();
  assert.strictEqual(els.get('inp-xmax').value, '8.50');

  els.get('inp-coils').value = '10 / 16';
  sb.estimarXmaxPorBobina();
  assert.strictEqual(els.get('inp-xmax').value, '3.00');
  const calc = vm.runInContext('currentCalculation', ctx);
  assert.strictEqual(calc.isUnderhung, true, 'Hvc < Hgap must flag isUnderhung');
  assert(els.get('drv-xgeom').textContent.includes('underhung'));
});

test('Motional equivalent circuit (Ces, Les, Res) and deviation pills (#dev-mms, #dev-bl, #dev-xmax)', () => {
  const { sb, ctx, els } = runDbScript();
  const catalog = vm.runInContext('DRIVER_CATALOG', ctx);
  const bfrd = catalog.find(d => d.reference_id === 'BFRD-01');
  assert(bfrd, 'BFRD-01 must exist');
  sb.carregarNoFormulario(bfrd);
  const calc = vm.runInContext('currentCalculation', ctx);
  assert(Math.abs(calc.R0 - (bfrd.re + calc.Res)) < 1e-6, 'R0 must equal Re + Res');
  const fsFromLC = 1 / (2 * Math.PI * Math.sqrt((calc.Les_mH * 1e-3) * (calc.Ces_uF * 1e-6)));
  assert(Math.abs(fsFromLC - bfrd.fs) / bfrd.fs < 0.001, `1/(2pi*sqrt(Les*Ces))=${fsFromLC} must match Fs=${bfrd.fs}`);
  assert(els.get('drv-ces').textContent.endsWith('µF'), 'drv-ces must render µF');
  assert(els.get('drv-les').textContent.endsWith('mH'), 'drv-les must render mH');
  assert(els.get('drv-res').textContent.endsWith('Ω'), 'drv-res must render Ω');

  // Deviation pills on optional Mms/Bl and Hvc/Hgap vs Xmax
  els.get('inp-coils').value = '29 / 12';
  els.get('inp-xmax').value = '10.6';
  els.get('inp-mms').value = String((calc.Mms_g * 1.15).toFixed(1)); // +15% -> bad
  els.get('inp-bl').value = String((calc.Bl * 1.07).toFixed(2));    // +7% -> warn
  sb.onParamInput();
  assert(els.get('dev-xmax').className.includes('bad'), 'dev-xmax +24.7% must be bad');
  assert(els.get('dev-mms').className.includes('bad'), 'dev-mms +15% must be bad');
  assert(els.get('dev-bl').className.includes('warn'), 'dev-bl +7% must be warn');
});

test('Keyboard arrow navigation (ArrowDown, ArrowUp, End, Home, Enter, cross-page)', () => {
  const { sb, ctx, els } = runDbScript();
  sb.renderTable();
  const pageIds = vm.runInContext('dbLastPageIds.slice()', ctx);
  assert(pageIds.length >= 4, 'Catalog must have at least 4 rows on page 1');

  const mkEv = (key) => ({ key, prevented: false, preventDefault() { this.prevented = true; } });
  sb.handleDbRowKeydown(mkEv('ArrowDown'), pageIds[0]);
  assert.strictEqual(vm.runInContext('selectedDBId', ctx), pageIds[1], 'ArrowDown must advance to row 1');
  sb.handleDbRowKeydown(mkEv('ArrowDown'), pageIds[1]);
  assert.strictEqual(vm.runInContext('selectedDBId', ctx), pageIds[2], 'ArrowDown must advance to row 2');
  sb.handleDbRowKeydown(mkEv('ArrowUp'), pageIds[2]);
  assert.strictEqual(vm.runInContext('selectedDBId', ctx), pageIds[1], 'ArrowUp must move back to row 1');
  sb.handleDbRowKeydown(mkEv('End'), pageIds[1]);
  assert.strictEqual(vm.runInContext('selectedDBId', ctx), pageIds[pageIds.length - 1], 'End must jump to last row');

  // Cross-page ArrowDown from last row on page 1 -> first row of page 2
  const totalPages = vm.runInContext('dbLastPageCount', ctx);
  if (totalPages > 1) {
    sb.handleDbRowKeydown(mkEv('ArrowDown'), pageIds[pageIds.length - 1]);
    assert.strictEqual(vm.runInContext('dbCurrentPage', ctx), 2, 'ArrowDown at end of page 1 must advance to page 2');
    const p2Ids = vm.runInContext('dbLastPageIds.slice()', ctx);
    assert.strictEqual(vm.runInContext('selectedDBId', ctx), p2Ids[0], 'Cross-page ArrowDown must select first row of page 2');
    sb.handleDbRowKeydown(mkEv('ArrowUp'), p2Ids[0]);
    assert.strictEqual(vm.runInContext('dbCurrentPage', ctx), 1, 'ArrowUp at top of page 2 must return to page 1');
  }

  sb.handleDbRowKeydown(mkEv('Home'), pageIds[1]);
  assert.strictEqual(vm.runInContext('selectedDBId', ctx), pageIds[0], 'Home must jump to first row');
  sb.handleDbRowKeydown(mkEv('Enter'), pageIds[0]);
  const loaded = vm.runInContext('DRIVER_CATALOG.find(d => d.id === ' + pageIds[0] + ')', ctx);
  assert.strictEqual(els.get('inp-model').value, loaded.model, 'Enter must load selected row into form');
});

test('CAD-COILS-COMMA: inp-coils parses and formats pt-BR comma decimals', () => {
  const { sb, ctx } = runDbScript();
  const coilsEl = sb.document.getElementById('inp-coils');
  const xmaxEl = sb.document.getElementById('inp-xmax');
  coilsEl.value = '26,5 / 12';
  const vals = sb.getFormValues();
  assert.strictEqual(vals.hvc, 26.5, `Expected hvc=26.5, got ${vals.hvc}`);
  assert.strictEqual(vals.hgap, 12, `Expected hgap=12, got ${vals.hgap}`);
  assert.strictEqual(Boolean(vals._coilsInvalid), false, '26,5 / 12 must be valid');
  sb.estimarXmaxPorBobina();
  assert.strictEqual(xmaxEl.value, '7.25', `Expected Xmax 7.25, got ${xmaxEl.value}`);
  vm.runInContext("DRIVER_CATALOG.push({ id: 9999, brand: 'Test', model: 'CoilComma', diameter_in: 12, pe: 500, sd: 500, fs: 35, vas: 50, qes: 0.4, qms: 6, xmax: 5, re: 4, le: 1, hvc: 14.5, hgap: 8, origin: 'datasheet' }); selectedDBId = 9999; carregarLinhaSelecionada();", ctx);
  assert.strictEqual(coilsEl.value, '14,5 / 8', `Expected '14,5 / 8', got '${coilsEl.value}'`);
});

console.log('');
console.log(`RESULTADO: ${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
