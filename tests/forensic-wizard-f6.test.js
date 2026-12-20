#!/usr/bin/env node
/**
 * BassForge Forensic Audit — Assistente de Projeto (F6) (WIZ-001..006)
 *
 * Uso: node tests/forensic-wizard-f6.test.js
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
    options: id === 'driverPreset' ? [{ text: 'JBL 15SWT2200 (15")', value: '0' }] : [],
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
          const tag = (id === 'driverPreset' || id === 'boxType' || id === 'portType' || id === 'hpfType' || id === 'wizBoxOverride' || id === 'wizPortPref' || id === 'wlSlotOrient' || id === 'wlPortLayout' || id === 'wlPlanarRearMode' || id === 'simNumDrivers')
            ? 'select' : 'div';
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
  return { sb, ctx, els };
}

function loadJbl15(sb) {
  const d = sb.document;
  const map = {
    boxType: 'bass-reflex', simNumDrivers: '1', qlInput: '15', tempInput: '20', cabinLen: '3.4',
    portType: 'round', numDucts: '3', ductDia: '4', ductThick: '1.5',
    hpfType: 'LR24', hpfCutoff: '25', thermalDeltaT: '0',
    wlThickness: '18', wlShape: 'rect', wlMount: 'internal', wlSlotOrient: 'vertical', wlPortRoute: 'auto', wlPortLayout: 'standard',
    wlWidthA: '0', wlHeightB: '0', wlBraces: '0', wlMdfPrice: '260', wlExtraDisp: '0',
    tsFs: '41', tsQes: '0.45', tsQms: '16.32', tsVas: '76.3', tsSd: '814', tsXmax: '10.6', tsPe: '1100', tsRe: '3.39', tsLe: '2.79', tsDia: '15', tsVsub: '6.5', tsZnom: '4',
    wizBoxOverride: 'auto', wizPortPref: 'round', wlPlanarRearMode: 'vented'
  };
  for (const [k, v] of Object.entries(map)) d.getElementById(k).value = v;
}

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed += 1; console.log(`  [PASS] ${name}`); }
  catch (e) { failed += 1; console.error(`  [FAIL] ${name}: ${e.message}`); }
}

console.log('');
console.log('===============================================================');
console.log('  FORENSIC WIZARD F6 AUDIT — WIZ-001..006');
console.log('===============================================================');

test('WIZ-001: Planar Horn (trio) on 15" driver uses vented synthesis (>=65L), not sealed 20L', () => {
  const { sb, ctx } = runSimScript();
  loadJbl15(sb);
  vm.runInContext("activeWizardGoal = 'trio'; updateWizardPreview();", ctx);
  const plan = vm.runInContext('activeWizardPlan', ctx);
  assert.strictEqual(plan.boxType, 'planar', `Expected planar, got ${plan.boxType}`);
  assert(plan.Vb >= 65, `Planar 15" Vb=${plan.Vb}L must be >= 65L (not sealed ~20L)`);
  assert(plan.Fb >= 35 && plan.Fb <= 60, `Planar Fb=${plan.Fb}Hz must be valid vented tuning`);
});

test('WIZ-002: 09-shell-wizard.js removes hardcoded 5.36 and uses airDensity(tempC) / kVel', () => {
  const src09 = fs.readFileSync(path.join(ROOT, 'src', 'sim', '09-shell-wizard.js'), 'utf8');
  assert(!src09.includes('5.36'), '09-shell-wizard.js must not hardcode 5.36');
  assert(src09.includes('airDensity(tempC)'), '09-shell-wizard.js must use airDensity(tempC)');

  const { sb, ctx } = runSimScript();
  loadJbl15(sb);
  vm.runInContext("activeWizardGoal = 'optimum'; updateWizardPreview(); applyWizardRecommendation();", ctx);
  const plan = vm.runInContext('activeWizardPlan', ctx);
  const simVel = vm.runInContext('currentCurves.meta.airVel', ctx);
  assert(Math.abs(plan.airVel - simVel) <= 3.0, `Preview airVel=${plan.airVel.toFixed(2)} must closely match sim airVel=${simVel.toFixed(2)}`);
});

test('WIZ-003: applyWizardRecommendation activates HPF when needed, syncs topology & runs CAD autofix', () => {
  const { sb, ctx } = runSimScript();
  loadJbl15(sb);
  vm.runInContext("setHpfEnabled(false, false); activeWizardGoal = 'lowbass'; updateWizardPreview(); applyWizardRecommendation();", ctx);
  const hpfOn = vm.runInContext('isHpfEnabled', ctx);
  const maxXpk = vm.runInContext('Math.max(...currentCurves.G8_ConeExcursion)', ctx);
  const lastTopo = vm.runInContext('lastActiveTopology', ctx);
  const bpValid = vm.runInContext('lastBuildPack && lastBuildPack.validation.valid', ctx);
  assert.strictEqual(hpfOn, true, 'HPF must be enabled when subsonic excursion would exceed Xmax');
  assert(maxXpk <= 15.0, `Xpk=${maxXpk.toFixed(1)}mm must be controlled by HPF (not 38mm!)`);
  assert.strictEqual(lastTopo, 'bass-reflex');
  assert.strictEqual(bpValid, true, 'WoodLock CAD autofix must produce valid build pack');
});

test('WIZ-004: applyWizardRecommendation clears stale autoDesignExactFb and preserves exact preview Fb', () => {
  const { sb, ctx } = runSimScript();
  loadJbl15(sb);
  vm.runInContext("autoDesignExactFb = 27.5; autoDesignVbRef = 145; activeWizardGoal = 'optimum'; updateWizardPreview();", ctx);
  const prevFb = vm.runInContext('activeWizardPlan.Fb', ctx);
  vm.runInContext('applyWizardRecommendation();', ctx);
  const appliedFb = parseFloat(sb.document.getElementById('fbInput').value);
  const staleExact = vm.runInContext('autoDesignExactFb', ctx);
  assert.strictEqual(staleExact, null, 'Must clear stale autoDesignExactFb');
  assert(Math.abs(appliedFb - prevFb) < 0.05, `Applied Fb=${appliedFb} must match preview Fb=${prevFb}`);
});

test('WIZ-005: round port sizing keeps Lv <= 48cm across goals and even count for 2x indep chambers', () => {
  const { sb, ctx } = runSimScript();
  for (const goal of ['optimum', 'lowbass', 'attack', 'subext', 'spl']) {
    loadJbl15(sb);
    vm.runInContext(`activeWizardGoal = '${goal}'; updateWizardPreview();`, ctx);
    const p = vm.runInContext('activeWizardPlan', ctx);
    assert(p.LvCm >= 2.0 && p.LvCm <= 48.0, `Goal ${goal}: LvCm=${p.LvCm.toFixed(1)}cm out of [2, 48]cm`);
  }
  loadJbl15(sb);
  sb.document.getElementById('simNumDrivers').value = '2';
  sb.document.getElementById('wlPortLayout').value = 'independent';
  vm.runInContext("activeWizardGoal = 'optimum'; updateWizardPreview();", ctx);
  const p2 = vm.runInContext('activeWizardPlan', ctx);
  assert.strictEqual(p2.numDucts % 2, 0, `2x independent chambers must use even numDucts, got ${p2.numDucts}`);
});

test('WIZ-006: updateWizardPreview shows F3, % Mach, and escapes XSS in driver name', () => {
  const { sb, ctx } = runSimScript();
  loadJbl15(sb);
  const sel = sb.document.getElementById('driverPreset');
  sel.options = [{ text: 'Bad <img src=x onerror=alert(1)>', value: '0' }];
  sel.selectedIndex = 0;
  vm.runInContext("activeWizardGoal = 'optimum'; updateWizardPreview();", ctx);
  const drvHtml = sb.document.getElementById('wizDriverSummary').innerHTML;
  const prevHtml = sb.document.getElementById('wizPreviewBox').innerHTML;
  assert(!drvHtml.includes('<img '), 'Must escape HTML in wizDriverSummary');
  assert(prevHtml.includes('F3:'), 'Preview must display F3');
  assert(prevHtml.includes('% Mach'), 'Preview must display % Mach');
});

console.log('');
console.log(`RESULTADO: ${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
