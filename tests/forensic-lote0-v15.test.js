#!/usr/bin/env node
/**
 * BassForge v1.5 — Lote 0 Forensic & Contract Tests
 *
 * Cobre os 3 pilares do Lote 0 (Red -> Green):
 *   A. Validação fail-closed em tools/bfrd-reference/io.js (FA-CRIT-03, SEAL-CRIT-03, PLN-CRIT-11, BR-CRIT-09)
 *   B. Validação fail-closed FIS-02 em src/sim/03c-physics-solver.js (Vr, Fb, FbVr, deltaT, Le, QL)
 *   C. Identidade canônica driverKey, proveniência DRV-A..DRV-E, driverSpecValidity e .ZMA sem tautologia
 *   D. projectStateRev (7 sub-revisões) e matriz de invalidação (BF-ENGINEERING-WORKFLOW-01 §2.1)
 *
 * Uso: node tests/forensic-lote0-v15.test.js
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const ROOT = path.resolve(__dirname, '..');
const REF_DIR = path.join(ROOT, 'tools', 'bfrd-reference');
const io = require(path.join(REF_DIR, 'io.js'));
const solver = require(path.join(REF_DIR, 'solver.js'));
const sealedPhys = require(path.join(REF_DIR, 'physics', 'sealed.js'));
const bfrdDriver = require(path.join(ROOT, 'engineering', 'bfrd', 'BFRD-01.json'));

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  [PASS] ${name}`);
  } catch (err) {
    failed++;
    console.error(`  [FAIL] ${name}: ${err.message}`);
  }
}

function makeBfrdInput(archType, geometry) {
  return {
    driver: {
      id: bfrdDriver.id,
      spec_version: bfrdDriver.spec_version || '1.0.1',
      spec_hash: bfrdDriver.spec_hash || 'test-hash',
      params: bfrdDriver.params,
    },
    environment: bfrdDriver.environment,
    architecture: {
      type: archType,
      schema_version: '1.0',
      geometry,
    },
    test_case: {
      id: 'TC-L0-TEST',
      excitation: {
        type: 'voltage',
        value: { value: 2.83, unit: 'V' },
        source_impedance: { value: 0, unit: 'ohm' },
      },
      frequency_grid: {
        type: 'log',
        start: { value: 10, unit: 'Hz' },
        stop: { value: 500, unit: 'Hz' },
        points: 100,
      },
      reference_frequencies: [{ value: 100, unit: 'Hz' }],
      outputs_requested: ['spl_rel', 'spl_abs', 'excursion', 'impedance'],
    },
  };
}

function makeMockCtx() {
  return {
    save() {}, restore() {}, scale() {}, translate() {}, rotate() {},
    beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, arc() {}, rect() {},
    stroke() {}, fill() {}, fillRect() {}, strokeRect() {}, clearRect() {},
    setLineDash() {}, fillText() {}, strokeText() {}, clip() {},
    measureText: () => ({ width: 20 }),
    createLinearGradient: () => ({ addColorStop() {} }),
  };
}

function makeMockEl(tag = 'div', id = '') {
  return {
    tagName: tag.toUpperCase(), id, value: '', textContent: '', innerHTML: '',
    disabled: false, checked: false, open: false, options: [], selectedIndex: -1,
    min: '', max: '', step: '', width: 600, height: 300,
    style: {},
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    addEventListener() {}, removeEventListener() {},
    appendChild(c) { if (tag === 'select') this.options.push(c); return c; },
    querySelector() { return null; }, querySelectorAll() { return []; },
    getBoundingClientRect() { return { width: 800, height: 600 }; },
    getContext() { return makeMockCtx(); },
    getAttribute() { return null; }, setAttribute() {},
  };
}

function runHtmlScript(htmlPath, extra = {}) {
  const html = fs.readFileSync(htmlPath, 'utf8');
  const m = html.match(/<script>([\s\S]*?)<\/script>\s*<\/body>/i);
  assert(m, `Inline script missing in ${htmlPath}`);
  const els = new Map();
  const storage = new Map();
  const sb = {
    console, Math, Number, String, Boolean, Array, Object, JSON, Set, Map, WeakMap, RegExp, Error, Date, Uint8Array, Uint32Array, Int32Array, DataView, ArrayBuffer,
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
    history: { replaceState() {} },
    document: {
      getElementById(id) {
        if (!els.has(id)) els.set(id, makeMockEl(id.startsWith('el') ? 'select' : 'div', id));
        return els.get(id);
      },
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

console.log('\n===============================================================');
console.log('  FORENSIC LOTE 0 (v1.5) — IO, FIS-02, DRIVER IDENTITY & REV');
console.log('===============================================================');

// ─────────────────────────────────────────────────────────────────────────────
// A. tools/bfrd-reference/io.js
// ─────────────────────────────────────────────────────────────────────────────
test('L0-IO-01 (FA-CRIT-03): free_air rejeita campos espúrios/negativos em geometry com IO_INVALID', () => {
  assert.strictEqual(io.validateInput(makeBfrdInput('free_air', {})), true);
  for (const badGeom of [{ Vb: { value: -10, unit: 'm3' } }, { Vb: -10 }, { Fb: { value: 30, unit: 'Hz' } }]) {
    assert.throws(
      () => io.validateInput(makeBfrdInput('free_air', badGeom)),
      err => err && err.code === 'IO_INVALID',
      `free_air deve rejeitar ${JSON.stringify(badGeom)} com IO_INVALID`
    );
    const out = solver.solve(makeBfrdInput('free_air', badGeom));
    assert.strictEqual(out.diagnostics.status, 'error');
    assert.strictEqual(out.diagnostics.messages[0].code, 'IO_INVALID');
  }
});

test('L0-IO-02 (SEAL-CRIT-03): sealed rejeita Vb<=0, Ql<=0, NaN, -Infinity, ql_mode inválido e suporta lossless', () => {
  const badSealed = [
    { Vb: { value: -0.02, unit: 'm3' } },
    { Vb: { value: 0, unit: 'm3' } },
    { Vb: { value: NaN, unit: 'm3' } },
    { Vb: { value: Infinity, unit: 'm3' } },
    { Vb: { value: 0.02, unit: 'L' } },
    { Vb: { value: 0.02, unit: 'm3' }, Ql: { value: -7, unit: '1' } },
    { Vb: { value: 0.02, unit: 'm3' }, Ql: { value: -2, unit: '1' } },
    { Vb: { value: 0.02, unit: 'm3' }, Ql: { value: 0, unit: '1' } },
    { Vb: { value: 0.02, unit: 'm3' }, Ql: { value: NaN, unit: '1' } },
    { Vb: { value: 0.02, unit: 'm3' }, Ql: { value: -Infinity, unit: '1' } },
    { Vb: { value: 0.02, unit: 'm3' }, ql_mode: 'finite', ql_value: 0 },
    { Vb: { value: 0.02, unit: 'm3' }, ql_mode: 'finite', ql_value: -2 },
    { Vb: { value: 0.02, unit: 'm3' }, ql_mode: 'finite', ql_value: NaN },
    { Vb: { value: 0.02, unit: 'm3' }, ql_mode: 'finite', ql_value: Infinity },
    { Vb: { value: 0.02, unit: 'm3' }, ql_mode: 'finite', ql_value: null },
    { Vb: { value: 0.02, unit: 'm3' }, ql_mode: 'lossless', ql_value: 7 },
    { Vb: { value: 0.02, unit: 'm3' }, ql_mode: 'invalid_mode', ql_value: null },
    { Vb: { value: 0.02, unit: 'm3' }, port: { diameter: { value: 0.1, unit: 'm' }, length: { value: 0.2, unit: 'm' } } },
  ];
  for (const g of badSealed) {
    assert.throws(
      () => io.validateInput(makeBfrdInput('sealed', g)),
      err => err && err.code === 'IO_INVALID',
      `sealed deve rejeitar ${JSON.stringify(g)} com IO_INVALID`
    );
  }
  // Valid lossless JSON-safe
  const losslessInp = makeBfrdInput('sealed', { Vb: { value: 0.02, unit: 'm3' }, ql_mode: 'lossless', ql_value: null });
  assert.strictEqual(io.validateInput(losslessInp), true);
  const outLossless = solver.solve(losslessInp);
  assert.strictEqual(outLossless.diagnostics.status, 'ok');
  // Verify sealed.js effectiveParams actually sets Rloss = 0 (not fallback Ql=7)
  const p = { Fs: bfrdDriver.params.Fs.value, Mms: bfrdDriver.params.Mms.value, Sd: bfrdDriver.params.Sd.value, Re: bfrdDriver.params.Re.value };
  const derived = { Cms: 1 / ((2 * Math.PI * p.Fs) ** 2 * p.Mms), Rms: (2 * Math.PI * p.Fs * p.Mms) / bfrdDriver.params.Qms.value, BL: bfrdDriver.params.BL.value };
  const effLossless = sealedPhys.effectiveParams(p, derived, { Vb: { value: 0.02, unit: 'm3' }, ql_mode: 'lossless', ql_value: null }, { rho0: 1.2041, c0: 343.2 });
  assert.strictEqual(effLossless.Rms, derived.Rms, 'sealed ql_mode=lossless deve resultar em Rloss=0 sem fallback para Ql=7');
});

test('L0-IO-03 (PLN-CRIT-11): planar_horn rejeita dimensões/Ql/ql_mode/enums inválidos com IO_INVALID', () => {
  const validPlanarVented = {
    V_rear: { value: 0.04, unit: 'm3' },
    throat_area: { value: 0.08, unit: 'm2' },
    mouth_area: { value: 0.2, unit: 'm2' },
    length: { value: 0.3, unit: 'm' },
    planar_style: 'square',
    rear_mode: 'vented',
    ql_mode: 'finite',
    ql_value: 7,
    rear_vent: { area: { value: 0.008, unit: 'm2' }, length: { value: 0.23, unit: 'm' }, k_factor: 0.732 },
  };
  assert.strictEqual(io.validateInput(makeBfrdInput('planar_horn', validPlanarVented)), true);
  const validPlanarSealed = Object.assign({}, validPlanarVented, { rear_mode: 'sealed', rear_vent: {}, ql_mode: 'lossless', ql_value: null });
  assert.strictEqual(io.validateInput(makeBfrdInput('planar_horn', validPlanarSealed)), true);

  const badPlanar = [
    Object.assign({}, validPlanarVented, { V_rear: { value: -0.04, unit: 'm3' } }),
    Object.assign({}, validPlanarVented, { length: { value: 0, unit: 'm' } }),
    Object.assign({}, validPlanarVented, { throat_area: { value: NaN, unit: 'm2' } }),
    Object.assign({}, validPlanarVented, { mouth_area: { value: Infinity, unit: 'm2' } }),
    Object.assign({}, validPlanarVented, { rear_vent: { area: { value: 0.008, unit: 'm2' }, length: { value: -0.1, unit: 'm' }, k_factor: 0.732 } }),
    Object.assign({}, validPlanarVented, { rear_vent: { area: { value: 0.008, unit: 'm2' }, length: { value: 0.2, unit: 'm' }, k_factor: -0.1 } }),
    Object.assign({}, validPlanarVented, { planar_style: 'hexagonal' }),
    Object.assign({}, validPlanarVented, { rear_mode: 'open' }),
    Object.assign({}, validPlanarVented, { radiation_model: 'unknown' }),
    Object.assign({}, validPlanarVented, { ql_mode: 'finite', ql_value: 0 }),
    Object.assign({}, validPlanarVented, { ql_mode: 'finite', ql_value: -2 }),
    Object.assign({}, validPlanarVented, { ql_mode: 'finite', ql_value: NaN }),
    Object.assign({}, validPlanarVented, { ql_mode: 'finite', ql_value: Infinity }),
    Object.assign({}, validPlanarVented, { ql_mode: 'finite', ql_value: -Infinity }),
    Object.assign({}, validPlanarVented, { ql_mode: 'finite', ql_value: null }),
    Object.assign({}, validPlanarVented, { ql_mode: 'lossless', ql_value: 7 }),
    Object.assign({}, validPlanarVented, { Ql: { value: Infinity, unit: '1' } }),
    Object.assign({}, validPlanarVented, { Ql: { value: 0, unit: '1' } }),
  ];
  for (const g of badPlanar) {
    assert.throws(
      () => io.validateInput(makeBfrdInput('planar_horn', g)),
      err => err && err.code === 'IO_INVALID',
      `planar_horn deve rejeitar ${JSON.stringify(g)} com IO_INVALID`
    );
  }
});

test('L0-IO-04: vented, bp4 e bp6_parallel rejeitam volumes/dutos/Ql inválidos com IO_INVALID', () => {
  const goodPort = { diameter: { value: 0.1, unit: 'm' }, length: { value: 0.25, unit: 'm' }, count: 1, k_factor: 0.732 };
  const badCases = [
    ['vented', { Vb: { value: 0, unit: 'm3' }, port: goodPort }],
    ['vented', { Vb: { value: 0.05, unit: 'm3' }, Ql: { value: -5, unit: '1' }, port: goodPort }],
    ['vented', { Vb: { value: 0.05, unit: 'm3' }, port: Object.assign({}, goodPort, { count: 0 }) }],
    ['vented', { Vb: { value: 0.05, unit: 'm3' }, port: Object.assign({}, goodPort, { count: 1.5 }) }],
    ['vented', { Vb: { value: 0.05, unit: 'm3' }, port: Object.assign({}, goodPort, { k_factor: -1 }) }],
    ['vented', { Vb: { value: 0.05, unit: 'm3' }, port: Object.assign({}, goodPort, { diameter: { value: -0.1, unit: 'm' } }) }],
    ['bp4', { V_rear: { value: -0.02, unit: 'm3' }, V_front: { value: 0.02, unit: 'm3' }, port: goodPort }],
    ['bp6_parallel', { V_rear: { value: 0.03, unit: 'm3' }, V_front: { value: 0.03, unit: 'm3' }, port_rear: goodPort, port_front: Object.assign({}, goodPort, { length: { value: 0, unit: 'm' } }) }],
  ];
  for (const [arch, geom] of badCases) {
    assert.throws(
      () => io.validateInput(makeBfrdInput(arch, geom)),
      err => err && err.code === 'IO_INVALID',
      `${arch} deve rejeitar ${JSON.stringify(geom)} com IO_INVALID`
    );
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// B, C, D — Simulator & DB VM Runtime Tests
// ─────────────────────────────────────────────────────────────────────────────
const simEnv = runHtmlScript(path.join(ROOT, 'index.html'));
const dbEnv = runHtmlScript(path.join(ROOT, 'drivers-db.html'));

function seedSimValid(env, boxType = 'bass-reflex', autoTune = false) {
  const set = (id, v) => { env.sb.document.getElementById(id).value = String(v); };
  set('boxType', boxType);
  set('tsFs', 38); set('tsQes', 0.42); set('tsQms', 6.5); set('tsRe', 5.8);
  set('tsVas', 29); set('tsPe', 300); set('tsSd', 530); set('tsXmax', 10);
  set('tsVsub', 3.5); set('tsLe', 0.8); set('tsLeExp', 1.0); set('tsZnom', 8);
  set('vbInput', 45); set('fbInput', 36); set('vrInput', 40); set('fbVrInput', 32);
  set('qlInput', 7); set('tempInput', 20); set('cabinLen', 3.4);
  set('thermalDeltaT', 0);
  vm.runInContext(`isAutoTune = ${autoTune ? 'true' : 'false'};`, env.ctx);
}

test('L0-FIS-01: FIS-02 rejeita fbInput vazio/NaN/Infinity em modo Manual (sem fallback silencioso)', () => {
  seedSimValid(simEnv, 'bass-reflex', false);
  simEnv.sb.recalculate();
  assert.strictEqual(vm.runInContext('lastInputValidationError', simEnv.ctx), null);

  for (const bad of ['', 'NaN', 'Infinity', '-20', '0']) {
    simEnv.sb.document.getElementById('fbInput').value = bad;
    simEnv.sb.recalculate();
    const err = vm.runInContext('lastInputValidationError', simEnv.ctx);
    assert(err !== null, `bass-reflex manual com fbInput="${bad}" deve disparar FIS-02`);
  }
});

test('L0-FIS-02: FIS-02 rejeita vrInput vazio/NaN/<=0 em BP4/BP6 e fbVrInput vazio/NaN em BP6 Manual', () => {
  seedSimValid(simEnv, 'bp4', false);
  simEnv.sb.recalculate();
  assert.strictEqual(vm.runInContext('lastInputValidationError', simEnv.ctx), null);
  for (const bad of ['', 'NaN', 'Infinity', '0', '-15']) {
    simEnv.sb.document.getElementById('vrInput').value = bad;
    simEnv.sb.recalculate();
    assert(vm.runInContext('lastInputValidationError', simEnv.ctx) !== null, `bp4 com vrInput="${bad}" deve disparar FIS-02`);
  }

  seedSimValid(simEnv, 'bp6', false);
  simEnv.sb.recalculate();
  assert.strictEqual(vm.runInContext('lastInputValidationError', simEnv.ctx), null);
  for (const bad of ['', 'NaN', 'Infinity', '0', '-30']) {
    simEnv.sb.document.getElementById('fbVrInput').value = bad;
    simEnv.sb.recalculate();
    assert(vm.runInContext('lastInputValidationError', simEnv.ctx) !== null, `bp6 manual com fbVrInput="${bad}" deve disparar FIS-02`);
  }
});

test('L0-FIS-03: FIS-02 rejeita deltaT<0 e tsLe não-finito; preserva Le=0, Vsub=0 e sealed sem QL', () => {
  seedSimValid(simEnv, 'sealed', false);
  simEnv.sb.document.getElementById('tsLe').value = '0';
  simEnv.sb.document.getElementById('tsVsub').value = '0';
  simEnv.sb.document.getElementById('qlInput').value = '';
  simEnv.sb.recalculate();
  assert.strictEqual(vm.runInContext('lastInputValidationError', simEnv.ctx), null, 'sealed com Le=0, Vsub=0 e qlInput vazio deve ser aceito');

  simEnv.sb.document.getElementById('thermalDeltaT').value = '-5';
  simEnv.sb.recalculate();
  assert(vm.runInContext('lastInputValidationError', simEnv.ctx) !== null, 'thermalDeltaT=-5 deve disparar FIS-02');

  simEnv.sb.document.getElementById('thermalDeltaT').value = '0';
  simEnv.sb.document.getElementById('tsLe').value = 'abc';
  simEnv.sb.recalculate();
  assert(vm.runInContext('lastInputValidationError', simEnv.ctx) !== null, 'tsLe="abc" deve disparar FIS-02');
});

test('L0-DRV-01: driverKey canônico idêntico entre DB e Simulador (BF-DRV-006)', () => {
  const dbAgent = vm.runInContext('CLAudioDatabaseAgent', dbEnv.ctx);
  const simKeyFn = vm.runInContext('bfComputeDriverKey', simEnv.ctx);
  assert.strictEqual(typeof simKeyFn, 'function', 'bfComputeDriverKey deve existir no simulador');

  const kDb1 = dbAgent.driverKey('B&C Speakers', '12PLB100', 8, '');
  const kSim1 = simKeyFn({ brand: 'B&C Speakers', model: '12PLB100', znom: 8 });
  assert.strictEqual(kDb1, 'b_and_c_speakers/12plb100/z:80');
  assert.strictEqual(kSim1, kDb1);

  const kDbRef = dbAgent.driverKey('BassForge', 'Reference Driver 01', 8, 'BFRD-01');
  const kSimRef = simKeyFn({ brand: 'BassForge', model: 'Reference Driver 01', znom: 8, reference_id: 'BFRD-01' });
  assert.strictEqual(kDbRef, 'bassforge/reference_driver_01/ref:bfrd_01');
  assert.strictEqual(kSimRef, kDbRef);

  // Round-half-away-from-zero in z_tenths
  assert.strictEqual(simKeyFn({ brand: 'A', model: 'B', znom: '8.0' }), 'a/b/z:80');
  assert.strictEqual(simKeyFn({ brand: 'A', model: 'B', znom: 2.45 }), 'a/b/z:25');
  assert.strictEqual(simKeyFn({ brand: 'A', model: 'B' }), 'a/b/z:unknown');
});

test('L0-DRV-02: colisão determinística ~<hash8> independente da ordem e idempotente (BF-DRV-011)', () => {
  const sA = runHtmlScript(path.join(ROOT, 'index.html'));
  const sB = runHtmlScript(path.join(ROOT, 'index.html'));
  const d1 = { brand: 'Test', model: 'Sub-12', fs: 35, vas: 50, qes: 0.4, qms: 5, re: 4, sd: 500, pe: 300, xmax: 10 };
  const d2 = { brand: 'Test', model: 'Sub 12', fs: 36, vas: 52, qes: 0.4, qms: 5, re: 4, sd: 500, pe: 300, xmax: 10 };

  const keysAB = sA.sb.upsertDbDrivers([d1, d2]);
  const keysBA = sB.sb.upsertDbDrivers([d2, d1]);
  assert.strictEqual(keysAB.length, 2);
  assert.strictEqual(keysBA.length, 2);
  assert.notStrictEqual(keysAB[0], keysAB[1]);
  // Order-independent: set of keys must be identical (normalize across VM realms)
  assert.deepStrictEqual(Array.from(keysAB).sort(), Array.from(keysBA).sort(), 'Colisão ~<hash8> deve ser independente da ordem de inserção');
  assert(keysAB[0].includes('~') && keysAB[1].includes('~'), 'Ambos os registros em colisão devem receber sufixo ~<hash8>');

  // Idempotent re-upsert: no _2/_3 duplicates!
  sA.sb.upsertDbDrivers([d2]);
  const mapAfter = vm.runInContext('DB_DRIVERS_MAP', sA.ctx);
  assert.strictEqual(Object.keys(mapAfter).length, 2, 'Re-upsert de d2 não pode criar duplicatas _2/_3');
});

test('L0-DRV-03: findByBrandModel proíbe fallback silencioso entre variantes de impedância', () => {
  const dbAgent = vm.runInContext('CLAudioDatabaseAgent', dbEnv.ctx);
  const table = [{ brand: 'B&C Speakers', model: '12PLB100', znom: 8, reference_id: '' }];
  assert.strictEqual(dbAgent.findByBrandModel(table, 'B&C Speakers', '12PLB100', 4, ''), null,
    'findByBrandModel não pode retornar variante 8 ohm quando 4 ohm foi solicitada');
  assert(dbAgent.findByBrandModel(table, 'B&C Speakers', '12PLB100', 8, '') !== null);
});

test('L0-DRV-04: proveniência DRV-A..DRV-E, worstCase, isMixedProvenance e synthetic_reference', () => {
  const evalProv = vm.runInContext('bfEvaluateDriverProvenance', simEnv.ctx);
  assert.strictEqual(typeof evalProv, 'function', 'bfEvaluateDriverProvenance deve existir');

  const pSheet = evalProv({ origin: 'datasheet', fs: 38, vas: 29, qes: 0.42, qms: 6.5, re: 5.8, sd: 530, xmax: 10, pe: 300 });
  assert.strictEqual(pSheet.origin, 'datasheet');
  assert.strictEqual(pSheet.driverProvenanceClass, 'DRV-A');
  assert.strictEqual(pSheet.isMixedProvenance, false);
  assert.strictEqual(pSheet.hasMissingParameterProvenance, false);

  const pMixed = evalProv({
    origin: 'mixed',
    fs: 38, vas: 29, qes: 0.42, qms: 6.5, re: 5.8, sd: 530, xmax: 10, pe: 300,
    parameterProvenance: { Fs: 'DRV-B', Vas: 'DRV-B', Qes: 'DRV-B', Qms: 'DRV-B', Re: 'DRV-B', Sd: 'DRV-A', Xmax: 'DRV-A', Pe: 'DRV-A' }
  });
  assert.strictEqual(pMixed.origin, 'hybrid', 'mixed legado deve normalizar para hybrid');
  assert.strictEqual(pMixed.driverProvenanceClass, 'DRV-B', 'worstCase entre DRV-A e DRV-B é DRV-B');
  assert.strictEqual(pMixed.isMixedProvenance, true);
  assert.strictEqual(pMixed.hasMissingParameterProvenance, false);

  const pMissing = evalProv({
    origin: 'hybrid',
    fs: 38, vas: 29, qes: 0.42, qms: 6.5, re: 5.8, sd: 530, xmax: 10, pe: 300,
    parameterProvenance: { Fs: 'DRV-A', Vas: 'DRV-A' }
  });
  assert.strictEqual(pMissing.driverProvenanceClass, 'DRV-E', 'Parâmetro nuclear sem classe atribuída cai conservadoramente em DRV-E');
  assert.strictEqual(pMissing.hasMissingParameterProvenance, true);

  const pSynth = evalProv({ origin: 'synthetic_reference', fs: 38, vas: 29, qes: 0.42, qms: 6.5, re: 5.8, sd: 530, xmax: 10, pe: 300 });
  assert.strictEqual(pSynth.origin, 'synthetic_reference');
  assert.notStrictEqual(pSynth.driverProvenanceClass, 'DRV-D', 'synthetic_reference não deve ser rebaixado para DRV-D');
});

test('L0-DRV-05: driverSpecValidity (VALID/INCOMPLETE_TS/INVALID), Qts derivado DRV-C e completeness', () => {
  const evalSpec = vm.runInContext('bfEvaluateDriverSpecValidity', simEnv.ctx);
  assert.strictEqual(typeof evalSpec, 'function', 'bfEvaluateDriverSpecValidity deve existir');

  // Complete & valid, Qts omitted -> derived as DRV-C
  const vOk = evalSpec({ fs: 38, vas: 29, qes: 0.42, qms: 6.5, re: 5.8, sd: 530, pe: 300, xmax: 10, le: 0, znom: 8 });
  assert.strictEqual(vOk.driverSpecValidity, 'VALID');
  assert.strictEqual(vOk.driverDataCompleteness, 'COMPLETE');
  assert.strictEqual(vOk.operationalLimitsVerification, 'VERIFIABLE');
  assert.strictEqual(vOk.qtsProvenance, 'DRV-C');
  assert.strictEqual(vOk.le, 0, 'Le=0 preservado sem coerção');

  // Missing Pe/Xmax -> still VALID T/S, PARTIAL completeness, UNVERIFIED operational limits
  const vPartial = evalSpec({ fs: 38, vas: 29, qes: 0.42, qms: 6.5, re: 5.8, sd: 530 });
  assert.strictEqual(vPartial.driverSpecValidity, 'VALID');
  assert.strictEqual(vPartial.driverDataCompleteness, 'PARTIAL');
  assert.strictEqual(vPartial.operationalLimitsVerification, 'UNVERIFIED');

  // Missing core T/S -> INCOMPLETE_TS
  const vInc = evalSpec({ fs: 38, vas: 29, qes: 0.42, re: 5.8, sd: 530 });
  assert.strictEqual(vInc.driverSpecValidity, 'INCOMPLETE_TS');

  // Inconsistent Qts (> 1%) -> INVALID
  const vBadQts = evalSpec({ fs: 38, vas: 29, qes: 0.42, qms: 6.5, qts: 0.55, re: 5.8, sd: 530 });
  assert.strictEqual(vBadQts.driverSpecValidity, 'INVALID');

  // Negative Le -> INVALID
  const vBadLe = evalSpec({ fs: 38, vas: 29, qes: 0.42, qms: 6.5, re: 5.8, sd: 530, le: -0.5 });
  assert.strictEqual(vBadLe.driverSpecValidity, 'INVALID');
});

test('L0-DRV-06: saveExtractedTsToDb grava origin=measured, metrologyRecord e não cria auditoria tautológica', () => {
  const sZma = runHtmlScript(path.join(ROOT, 'index.html'));
  vm.runInContext(`
    lastZmaExtracted = {
      name: 'LabSub 12M',
      sdCm2: 530,
      peW: 300,
      xmaxMm: 10,
      method: 'test_box',
      sourceFileName: 'labsub.zma',
      freeAir: { valid: true, Fs: 38, Qes: 0.42, Qms: 6.5, Qts: 0.3945, Re: 5.8, zNom: 8, Le_mH: 0.8, leExpN: 0.72, asymmetryPct: 0.8, narrowSweepReWarning: false },
      vasRes: { valid: true, Vas_L: 29.0, Bl: 15.2, Mms_g: 95.0, Cms_mm_N: 0.185 }
    };
    recomputeZmaLabTS = () => {};
    applyExtractedTsToSim = () => true;
  `, sZma.ctx);
  const ok = sZma.sb.saveExtractedTsToDb();
  assert.strictEqual(ok, true);
  const saved = Object.values(vm.runInContext('DB_DRIVERS_MAP', sZma.ctx))[0];
  assert(saved, 'Driver extraído deve estar em DB_DRIVERS_MAP');
  assert.strictEqual(saved.origin, 'measured');
  assert.strictEqual(saved.bl_cat, undefined, 'bl_cat não pode receber valor derivado tautologicamente');
  assert.strictEqual(saved.mms_cat, undefined, 'mms_cat não pode receber valor derivado tautologicamente');
  assert.strictEqual(saved.bl, undefined, 'bl não pode ser gravado na raiz para evitar promoção a bl_cat');
  assert.strictEqual(saved.mms, undefined, 'mms não pode ser gravado na raiz para evitar promoção a mms_cat');
  assert(saved.metrologyRecord && saved.metrologyRecord.derived, 'metrologyRecord.derived deve preservar Bl/Mms derivados');
  assert.strictEqual(saved.metrologyRecord.extractionMethod, 'test_box');
  assert.strictEqual(saved.metrologyRecord.leExpN, 0.72);
});

test('L0-DRV-07: applyDbDriver propaga driverKey e proveniência para currentCurves.meta e buildProjectPayload', () => {
  const sProp = runHtmlScript(path.join(ROOT, 'index.html'));
  seedSimValid(sProp, 'bass-reflex', false);
  const drv = {
    brand: 'B&C Speakers', model: '12PLB100', znom: 8, origin: 'datasheet',
    diameter_in: 12, fs: 45, vas: 62, qes: 0.33, qms: 6.2, re: 5.4, sd: 522, pe: 400, xmax: 6.5, le: 1.2,
  };
  sProp.sb.applyDbDriver(drv);
  const meta = vm.runInContext('currentCurves && currentCurves.meta', sProp.ctx);
  assert(meta, 'currentCurves.meta deve existir após applyDbDriver');
  assert.strictEqual(meta.driverKey, 'b_and_c_speakers/12plb100/z:80');
  assert.strictEqual(meta.driverProvenanceClass, 'DRV-A');
  assert.strictEqual(meta.driverSpecValidity, 'VALID');
  const payload = sProp.sb.buildProjectPayload();
  assert.strictEqual(payload.driverMeta.driverKey, 'b_and_c_speakers/12plb100/z:80');
  assert.strictEqual(payload.driverMeta.driverProvenanceClass, 'DRV-A');
});

// ─────────────────────────────────────────────────────────────────────────────
// D. projectStateRev & Invalidation Matrix (BF-ENGINEERING-WORKFLOW-01 §2.1)
// ─────────────────────────────────────────────────────────────────────────────
test('L0-REV-01: projectStateRev possui exatamente as 7 sub-revisões oficiais', () => {
  const rev = vm.runInContext('projectStateRev', simEnv.ctx);
  assert(rev && typeof rev === 'object', 'projectStateRev deve existir');
  const expected = ['driverRev', 'simRefRev', 'alignmentRev', 'limitsRev', 'protectionRev', 'envRev', 'cadRev'];
  for (const k of expected) {
    assert(Number.isInteger(rev[k]) && rev[k] >= 0, `projectStateRev.${k} deve ser inteiro >= 0`);
  }
});

test('L0-REV-02: matriz de invalidação completa para os 8 eventos de BF-ENGINEERING-WORKFLOW-01 §2.1', () => {
  const sRev = runHtmlScript(path.join(ROOT, 'index.html'));
  const resetFresh = () => vm.runInContext(`
    ['driver','simRef','alignment','limits','protection','env','electrical','cad','export'].forEach(st => markProjectStageFresh(st));
  `, sRev.ctx);
  const staleOf = () => vm.runInContext('getProjectStaleArtifacts()', sRev.ctx);
  const revOf = () => Object.assign({}, vm.runInContext('projectStateRev', sRev.ctx));

  // 1. driver -> bumps driverRev; invalidates stages 2..7
  resetFresh();
  let r0 = revOf();
  sRev.sb.bumpProjectStateRev('driver');
  assert.strictEqual(revOf().driverRev, r0.driverRev + 1);
  let st = staleOf();
  ['simRef', 'alignment', 'limits', 'protection', 'env', 'electrical', 'cad', 'export'].forEach(k => assert(st.includes(k), `driver deve invalidar ${k}`));
  assert(!st.includes('driver'));

  // 2. simRef -> bumps simRefRev; driver stays valid
  resetFresh(); r0 = revOf();
  sRev.sb.bumpProjectStateRev('simRef');
  assert.strictEqual(revOf().simRefRev, r0.simRefRev + 1);
  st = staleOf();
  ['simRef', 'alignment', 'limits', 'protection', 'env', 'export'].forEach(k => assert(st.includes(k), `simRef deve invalidar ${k}`));
  assert(!st.includes('driver'));

  // 3. alignment -> bumps alignmentRev; driver & simRef stay valid
  resetFresh(); r0 = revOf();
  sRev.sb.bumpProjectStateRev('alignment');
  assert.strictEqual(revOf().alignmentRev, r0.alignmentRev + 1);
  st = staleOf();
  ['limits', 'protection', 'env', 'cad', 'export'].forEach(k => assert(st.includes(k), `alignment deve invalidar ${k}`));
  assert(!st.includes('driver') && !st.includes('simRef'));

  // 4. limits -> bumps limitsRev; stages 1,2,3 stay valid
  resetFresh(); r0 = revOf();
  sRev.sb.bumpProjectStateRev('limits');
  assert.strictEqual(revOf().limitsRev, r0.limitsRev + 1);
  st = staleOf();
  ['limits', 'electrical', 'protection', 'env', 'export'].forEach(k => assert(st.includes(k), `limits deve invalidar ${k}`));
  assert(!st.includes('driver') && !st.includes('simRef') && !st.includes('alignment'));

  // 5. protection -> bumps protectionRev; stages 1,2,3 stay valid
  resetFresh(); r0 = revOf();
  sRev.sb.bumpProjectStateRev('protection');
  assert.strictEqual(revOf().protectionRev, r0.protectionRev + 1);
  st = staleOf();
  ['protection', 'limits', 'env', 'export'].forEach(k => assert(st.includes(k), `protection deve invalidar ${k}`));
  assert(!st.includes('driver') && !st.includes('simRef') && !st.includes('alignment'));

  // 6. env -> bumps envRev; stages 1..5 stay valid
  resetFresh(); r0 = revOf();
  sRev.sb.bumpProjectStateRev('env');
  assert.strictEqual(revOf().envRev, r0.envRev + 1);
  st = staleOf();
  ['env', 'export'].forEach(k => assert(st.includes(k), `env deve invalidar ${k}`));
  assert(!st.includes('driver') && !st.includes('simRef') && !st.includes('alignment') && !st.includes('limits') && !st.includes('protection'));

  // 7. cad_constructive -> bumps cadRev only; stages 1..6 stay valid
  resetFresh(); r0 = revOf();
  sRev.sb.bumpProjectStateRev('cad_constructive');
  assert.strictEqual(revOf().cadRev, r0.cadRev + 1);
  assert.strictEqual(revOf().alignmentRev, r0.alignmentRev);
  st = staleOf();
  ['cad', 'export'].forEach(k => assert(st.includes(k), `cad_constructive deve invalidar ${k}`));
  assert(!st.includes('alignment') && !st.includes('limits') && !st.includes('protection') && !st.includes('env'));

  // 8. cad_acoustic -> bumps cadRev AND alignmentRev; invalidates stages 3..7
  resetFresh(); r0 = revOf();
  sRev.sb.bumpProjectStateRev('cad_acoustic');
  assert.strictEqual(revOf().cadRev, r0.cadRev + 1);
  assert.strictEqual(revOf().alignmentRev, r0.alignmentRev + 1);
  st = staleOf();
  ['alignment', 'limits', 'protection', 'env', 'cad', 'export'].forEach(k => assert(st.includes(k), `cad_acoustic deve invalidar ${k}`));
  assert(!st.includes('driver') && !st.includes('simRef'));
});

test('L0-REV-03: recalculate e buildProjectPayload publicam projectStateRev atualizado', () => {
  const sRev = runHtmlScript(path.join(ROOT, 'index.html'));
  seedSimValid(sRev, 'bass-reflex', false);
  sRev.sb.recalculate();
  const metaRev = vm.runInContext('currentCurves && currentCurves.meta && currentCurves.meta.projectStateRev', sRev.ctx);
  assert(metaRev && Number.isInteger(metaRev.driverRev), 'currentCurves.meta deve publicar projectStateRev');
  const payload = sRev.sb.buildProjectPayload();
  assert(payload.projectStateRev && Number.isInteger(payload.projectStateRev.cadRev), 'buildProjectPayload deve incluir projectStateRev');
});

test('L0-IO-05: frequency_grid explicit valida finitude e positividade fail-closed', () => {
  const mkExp = (pts) => {
    const inp = makeBfrdInput('free_air', {});
    inp.test_case.frequency_grid = { type: 'explicit', points: pts };
    return inp;
  };
  assert.throws(() => io.validateInput(mkExp([])), err => err && err.code === 'IO_INVALID');
  assert.throws(() => io.validateInput(mkExp('bad')), err => err && err.code === 'IO_INVALID');
  assert.throws(() => io.validateInput(mkExp([{ value: NaN, unit: 'Hz' }])), err => err && (err.code === 'IO_INVALID' || err.code === 'IO_INVALID_NUMBER'));
  assert.throws(() => io.validateInput(mkExp([{ value: -10, unit: 'Hz' }])), err => err && err.code === 'IO_INVALID');
  assert.strictEqual(io.validateInput(mkExp([{ value: 20, unit: 'Hz' }, { value: 100, unit: 'Hz' }])), true);
});

test('L0-IO-06: ql_mode lossless/finite e radiation_model=exact propagam para vented/bp4/bp6/planar', () => {
  const v7 = solver.solve(makeBfrdInput('vented', {
    Vb: { value: 0.07, unit: 'm3' },
    port: { diameter: { value: 0.1, unit: 'm' }, length: { value: 0.3, unit: 'm' }, count: 1, k_factor: 0.732 },
    ql_mode: 'finite', ql_value: 7
  }));
  const vLossless = solver.solve(makeBfrdInput('vented', {
    Vb: { value: 0.07, unit: 'm3' },
    port: { diameter: { value: 0.1, unit: 'm' }, length: { value: 0.3, unit: 'm' }, count: 1, k_factor: 0.732 },
    ql_mode: 'lossless', ql_value: null
  }));
  assert(Math.abs(v7.results.spl_rel_db[20] - vLossless.results.spl_rel_db[20]) > 1e-3, 'vented ql_mode=lossless deve divergir de Ql=7');

  const gPl = {
    V_rear: { value: 0.04, unit: 'm3' },
    throat_area: { value: 0.12, unit: 'm2' },
    mouth_area: { value: 0.12, unit: 'm2' },
    length: { value: 0.25, unit: 'm' },
    planar_style: 'square',
    rear_mode: 'sealed',
    rear_vent: {}
  };
  const pBer = solver.solve(makeBfrdInput('planar_horn', Object.assign({}, gPl, { radiation_model: 'beranek' })));
  const pEx = solver.solve(makeBfrdInput('planar_horn', Object.assign({}, gPl, { radiation_model: 'exact' })));
  assert(Math.abs(pBer.results.spl_rel_db[80] - pEx.results.spl_rel_db[80]) > 1e-3, 'planar_horn radiation_model=exact deve divergir de beranek');
});

test('L0-FIS-04: free-air aceita vbInput vazio e FIS-02 rejeita strings malformadas (30abc)', () => {
  const s = runHtmlScript(path.join(ROOT, 'index.html'));
  seedSimValid(s, 'free-air', false);
  s.sb.document.getElementById('vbInput').value = '';
  s.sb.recalculate();
  assert.strictEqual(vm.runInContext('lastInputValidationError', s.ctx), null, 'free-air deve aceitar vbInput vazio');

  seedSimValid(s, 'sealed', false);
  s.sb.document.getElementById('tsFs').value = '30abc';
  s.sb.recalculate();
  assert(vm.runInContext('lastInputValidationError', s.ctx), 'FIS-02 deve rejeitar tsFs="30abc"');
});

test('L0-DRV-08: bfRoundHalfAwayTenths(1e21) nao falha e conflito sob mesmo reference_id gera DRIVER_KEY_COLLISION', () => {
  const s = runHtmlScript(path.join(ROOT, 'index.html'));
  assert.strictEqual(s.sb.bfRoundHalfAwayTenths(1e21), null, 'znom > 1e14 deve retornar null sem TypeError');
  vm.runInContext('DB_DRIVERS_MAP = {};', s.ctx);
  s.sb.upsertDbDrivers([{
    brand: 'BassForge', model: 'BFRD-01', reference_id: 'BFRD-01', znom: 8,
    fs: 30, vas: 28.98, qes: 0.40, qms: 7.60, re: 5.8, sd: 530, pe: 300, xmax: 10
  }]);
  assert.throws(() => {
    s.sb.upsertDbDrivers([{
      brand: 'BassForge', model: 'BFRD-01', reference_id: 'BFRD-01', znom: 8,
      fs: 55, vas: 50, qes: 0.50, qms: 5.0, re: 4.0, sd: 530, pe: 300, xmax: 10
    }]);
  }, err => err && err.code === 'DRIVER_KEY_COLLISION', 'conflito físico sob mesmo reference_id deve lançar DRIVER_KEY_COLLISION');
});

test('L0-REV-04: alignment invalida electrical e selectTopology/setHpf/Lpf/Lt incrementam revisões', () => {
  const s = runHtmlScript(path.join(ROOT, 'index.html'));
  seedSimValid(s, 'bass-reflex', false);
  s.sb.markProjectStageFresh('electrical');
  s.sb.bumpProjectStateRev('alignment');
  assert.strictEqual(s.sb.isProjectStageStale('electrical'), true, 'alignment deve marcar electrical como stale (EPDR)');

  const before = s.sb.getProjectStateSnapshot();
  s.sb.selectTopology('sealed');
  const afterTopo = s.sb.getProjectStateSnapshot();
  assert(afterTopo.alignmentRev > before.alignmentRev, 'selectTopology deve incrementar alignmentRev');

  s.sb.setHpfEnabled(true, false);
  s.sb.setLpfEnabled(true, false);
  s.sb.setLinkwitzEnabled(false, false);
  const afterProt = s.sb.getProjectStateSnapshot();
  assert.strictEqual(afterProt.protectionRev, afterTopo.protectionRev + 3, 'setHpf/Lpf/Lt devem incrementar protectionRev');
});

console.log('---------------------------------------------------------------');
console.log(`  RESULTADO: ${passed} passed, ${failed} failed`);
console.log('---------------------------------------------------------------');
process.exit(failed > 0 ? 1 : 0);
