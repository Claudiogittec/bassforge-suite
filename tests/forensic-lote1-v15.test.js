#!/usr/bin/env node
/**
 * BassForge Forensic Audit — Lote 1 (v1.5): Barreiras P0 (ALN-CRIT-02, ALN-CRIT-05),
 * Gate Final Estágio 7 (3 dimensões ortogonais, G01–G12, lastElectricalAudit) e Listeners DOM de Revisão.
 *
 * Uso: node tests/forensic-lote1-v15.test.js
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
    id,
    value: '',
    textContent: '',
    innerHTML: '',
    disabled: false,
    checked: false,
    open: false,
    options: id === 'driverPreset' ? [{ text: 'Driver', value: '0' }] : [],
    selectedIndex: id === 'driverPreset' ? 0 : -1,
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
    getAttribute() { return null; },
    addEventListener() {},
    removeEventListener() {},
    appendChild(c) { this.children.push(c); if (tag === 'select' || tag === 'optgroup') this.options.push(c); return c; },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    getBoundingClientRect() { return { width: 800, height: 600, left: 0, top: 0 }; },
    getContext() { return noopCtx2d; },
  };
}

function runSimScript() {
  const m = indexHtml.match(/<script>([\s\S]*?)<\/script>\s*<\/body>/i);
  assert(m, 'Inline script missing in index.html');
  const els = new Map();
  const storage = new Map();
  const docListeners = new Map();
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
          const tag = /^(driverPreset|boxType|portType|hpfType|lpfType|autoDesignProfile|wlSlotOrient|wlPortLayout|wlPlanarRearMode|wlPlanarStyle|simNumDrivers|wizBoxOverride|wizPortPref)$/.test(id)
            ? 'select' : 'div';
          els.set(id, makeMockEl(tag, id));
        }
        return els.get(id);
      },
      createElement(t) { return makeMockEl(t); },
      querySelector() { return null; },
      querySelectorAll() { return []; },
      addEventListener(ev, fn) {
        if (!docListeners.has(ev)) docListeners.set(ev, []);
        docListeners.get(ev).push(fn);
      },
      dispatch(ev, payload) {
        (docListeners.get(ev) || []).forEach(fn => fn(payload));
      },
      body: makeMockEl('body'),
      head: makeMockEl('head'),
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
console.log('  FORENSIC LOTE 1 (v1.5) — HPF TRI-STATE, XMAX, GATE & REV DOM');
console.log('===============================================================');

const REQUIRED_HPF_TUPLE_KEYS = [
  'excitationMode', 'sourceVoltageRmsV', 'nominalRefPowerW', 'sourceImpedanceOhm',
  'activePowerAtPeakW', 'filterType', 'hpfCandidate', 'hpfStatus', 'hpfSelected',
  'F3_sistema', 'xMaxPredictedMm', 'xMaxFreqHz', 'xMaxMarginPct', 'infeasibilityReason'
];

test('L1-HPF-01: computeOptimalHpfHz retorna UNVERIFIED com hpfSelected=null sem curvas ou Xmax inválido', () => {
  const { sb, ctx } = runSimScript();
  vm.runInContext('currentCurves = null;', ctx);
  const r = sb.computeOptimalHpfHz('bass-reflex', 40, 0, 40, 10);
  assert.strictEqual(r.hpfStatus, 'UNVERIFIED');
  assert.strictEqual(r.hpfSelected, null);
  assert.strictEqual(r.hpfCandidate, null);
  assert.strictEqual(r.infeasibilityReason, 'MISSING_CURVES_OR_XMAX');
  REQUIRED_HPF_TUPLE_KEYS.forEach(k => assert(k in r.hpfTuple, `Missing hpfTuple key: ${k}`));
  assert.strictEqual(Object.keys(r.hpfTuple).length, 14);
});

test('L1-HPF-02: computeOptimalHpfHz retorna INFEASIBLE com hpfSelected=null quando domínio não contém solução', () => {
  const { sb, ctx } = runSimScript();
  vm.runInContext(`
    currentCurves = {
      frequencies: [10, 15, 20, 25, 30, 35, 40, 50, 80, 120],
      G8_ConeExcursion: [500, 400, 300, 250, 200, 150, 100, 8, 5, 2],
      meta: { hpfHz: 0, hpfType: 'LR24', Pe: 1000, Re: 4, F3: 38 }
    };
  `, ctx);
  const r = sb.computeOptimalHpfHz('bass-reflex', 40, 0, 40, 2.0);
  assert.strictEqual(r.hpfStatus, 'INFEASIBLE');
  assert.strictEqual(r.hpfSelected, null);
  assert(Number.isFinite(r.hpfCandidate) && r.hpfCandidate > 0);
  assert.strictEqual(r.infeasibilityReason, 'NO_FEASIBLE_HPF_IN_DOMAIN');
  assert(r.hpfTuple.xMaxPredictedMm > 2.0, 'Must report actual predicted excursion, not fake subCeiling');
});

test('L1-HPF-03: computeOptimalHpfHz ancora bp4 em fcR (não em Fb)', () => {
  const { sb, ctx } = runSimScript();
  vm.runInContext(`
    currentCurves = {
      frequencies: [10, 20, 30, 40, 50, 60, 80, 100],
      G8_ConeExcursion: [2, 2, 2, 2, 2, 2, 2, 2],
      meta: { hpfHz: 0, hpfType: 'LR24', Pe: 300, Re: 4, bpMetrics: { fcR: 50 } }
    };
  `, ctx);
  const r = sb.computeOptimalHpfHz('bp4', 80, 0, 80, 12, { fcR: 50 });
  assert.strictEqual(r.hpfStatus, 'FEASIBLE');
  assert.strictEqual(r.hpfSelected, Math.round(50 * 0.74), `BP4 HPF must anchor on fcR=50, got ${r.hpfSelected}`);
});

test('L1-HPF-04: src/sim/03a-auto-design-ports.js não contém clamp hLin > 1e-4 nem over * 45.0', () => {
  const src03a = fs.readFileSync(path.join(ROOT, 'src', 'sim', '03a-auto-design-ports.js'), 'utf8');
  assert(!src03a.includes('hLin > 1e-4'), 'Clamp hLin > 1e-4 must be removed');
  assert(!src03a.includes('over * 45.0'), 'Compensable penalty over * 45.0 must be removed');
  assert(src03a.includes("hpfPlan.hpfStatus === 'FEASIBLE'"), 'HPF enabling must not unconditionally exclude sealed');
});

test('L1-ALN-01: planar em runAutoDesignForCurrentState recebe UNVERIFIED e REJECTED_FOR_BUILD', () => {
  const { sb } = runSimScript();
  const d = sb.document;
  d.getElementById('boxType').value = 'planar';
  d.getElementById('wlPlanarRearMode').value = 'vented';
  d.getElementById('simNumDrivers').value = '1';
  d.getElementById('tsFs').value = '40';
  d.getElementById('tsQes').value = '0.30';
  d.getElementById('tsQms').value = '6.5';
  d.getElementById('tsVas').value = '90';
  d.getElementById('tsRe').value = '4';
  d.getElementById('tsSd').value = '800';
  d.getElementById('tsPe').value = '800';
  d.getElementById('tsXmax').value = '12';
  d.getElementById('tsDia').value = '15';
  d.getElementById('qlInput').value = '7';
  d.getElementById('tempInput').value = '20';
  const plan = sb.runAutoDesignForCurrentState('manual', { enableHpfIfNeeded: true });
  assert.strictEqual(plan.feasibilityStatus, 'UNVERIFIED');
  assert.strictEqual(plan.buildApproval, 'REJECTED_FOR_BUILD');
  assert.strictEqual(plan.exportAuthorization, 'BLOCKED');
  assert.strictEqual(plan.infeasibilityReason, 'EXTREMUM_UNVERIFIED');
});

test('L1-GATE-01: checkCadExportGate retorna 3 dimensões ortogonais e carimbo em exceção diagnóstica', () => {
  const { sb, ctx } = runSimScript();
  vm.runInContext('lastInputValidationError = null; lastElectricalAudit = null; currentCurves = { meta: { boxType: "bass-reflex", passivityOk: true, dspIssues: [] }, G8_ConeExcursion: [3] };', ctx);
  const packOk = { validation: { valid: true, issues: [] } };
  const gOk = sb.checkCadExportGate(packOk, { noPrompt: true });
  assert.strictEqual(gOk.feasibilityStatus, 'FEASIBLE');
  assert.strictEqual(gOk.buildApproval, 'APPROVED_FOR_BUILD');
  assert.strictEqual(gOk.exportAuthorization, 'EXPORTED_APPROVED');
  assert.strictEqual(gOk.diagnosticStamp, null);

  const packAero = { validation: { valid: true, issues: [{ level: 'warn', code: 'PORT_AIR_VELOCITY_CRITICAL', msg: 'Ar > 7% Mach' }] } };
  const gDiag = sb.checkCadExportGate(packAero, { confirmAeroOverride: true });
  assert.strictEqual(gDiag.ok, true);
  assert.strictEqual(gDiag.feasibilityStatus, 'INFEASIBLE');
  assert.strictEqual(gDiag.buildApproval, 'REJECTED_FOR_BUILD');
  assert.strictEqual(gDiag.exportAuthorization, 'DIAGNOSTIC_EXCEPTION_NOT_FOR_BUILD');
  assert(gDiag.diagnosticStamp && gDiag.diagnosticStamp.includes('EXCEÇÃO DIAGNÓSTICA'));
});

test('L1-GATE-02: checkCadExportGate bloqueia lastElectricalAudit crítico e violação de passividade', () => {
  const { sb, ctx } = runSimScript();
  const packOk = { validation: { valid: true, issues: [] } };

  vm.runInContext('lastInputValidationError = null; currentCurves = { meta: { boxType: "bass-reflex", passivityOk: true, dspIssues: [] } }; lastElectricalAudit = { valid: false, issues: [{ severity: "critical", code: "ELE_CABLE_AMPACITY", msg: "Cabo subdimensionado" }] };', ctx);
  const gEle = sb.checkCadExportGate(packOk, { noPrompt: true });
  assert.strictEqual(gEle.ok, false);
  assert.strictEqual(gEle.reason, 'ELE_CABLE_AMPACITY');
  assert.strictEqual(gEle.buildApproval, 'REJECTED_FOR_BUILD');
  assert.strictEqual(gEle.exportAuthorization, 'BLOCKED');

  vm.runInContext('lastElectricalAudit = null; currentCurves = { meta: { boxType: "bass-reflex", passivityOk: false, dspIssues: [] } };', ctx);
  const gPas = sb.checkCadExportGate(packOk, { noPrompt: true });
  assert.strictEqual(gPas.ok, false);
  assert.strictEqual(gPas.reason, 'FIS_PASSIVITY_VIOLATION');
  assert.strictEqual(gPas.exportAuthorization, 'BLOCKED');
});

test('L1-GATE-03: 05c-cad-routing-bom.js propaga todos os checks críticos PGS (além de G04/G08/G09)', () => {
  const src05c = fs.readFileSync(path.join(ROOT, 'src', 'sim', '05c-cad-routing-bom.js'), 'utf8');
  assert(src05c.includes('PGS_${ch.code}_CRITICAL'), 'Must propagate all critical PGS checks G01–G12');
});

test('L1-REV-01: listener DOM delegado incrementa projectStateRev corretamente por campo', () => {
  const { sb, ctx } = runSimScript();
  const snap = () => vm.runInContext('Object.assign({}, projectStateRev)', ctx);
  const r0 = snap();
  sb.document.dispatch('change', { target: { id: 'vbInput' } });
  const r1 = snap();
  assert.strictEqual(r1.alignmentRev, r0.alignmentRev + 1, 'vbInput must bump alignmentRev');
  sb.document.dispatch('change', { target: { id: 'elAmpPower' } });
  const r2 = snap();
  assert.strictEqual(r2.limitsRev, r1.limitsRev + 1, 'elAmpPower must bump limitsRev');
  sb.document.dispatch('change', { target: { id: 'hpfCutoff' } });
  const r3 = snap();
  assert.strictEqual(r3.protectionRev, r2.protectionRev + 1, 'hpfCutoff must bump protectionRev');
  sb.document.dispatch('change', { target: { id: 'wlWidthA' } });
  const r4 = snap();
  assert.strictEqual(r4.cadRev, r3.cadRev + 1, 'wlWidthA must bump cadRev');
  sb.document.dispatch('change', { target: { id: 'tempInput' } });
  const r5 = snap();
  assert.strictEqual(r5.simRefRev, r4.simRefRev + 1, 'tempInput must bump simRefRev');
});

console.log('');
console.log(`RESULTADO: ${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
