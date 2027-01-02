#!/usr/bin/env node
/**
 * BassForge Forensic Audit — Auto-Design & Port Sizing (AUTO-001..006)
 *
 * Uso: node tests/forensic-auto-design.test.js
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
    URLSearchParams,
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
    location: { protocol: 'file:', hostname: '', pathname: '/index.html', search: '', hash: '', href: 'file:///index.html' },
    document: {
      getElementById(id) {
        if (!els.has(id)) {
          const tag = (id === 'driverPreset' || id === 'boxType' || id === 'portType' || id === 'hpfType' || id === 'autoDesignProfile' || id === 'wlSlotOrient' || id === 'wlPortLayout' || id === 'wlPlanarRearMode' || id === 'wlPlanarStyle' || id === 'simNumDrivers')
            ? 'select'
            : 'div';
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

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed += 1; console.log(`  [PASS] ${name}`); }
  catch (e) { failed += 1; console.error(`  [FAIL] ${name}: ${e.message}`); }
}

console.log('');
console.log('===============================================================');
console.log('  FORENSIC AUTO-DESIGN & PORT SIZING — AUTO-001..006');
console.log('===============================================================');

test('AUTO-001: synthesizeOptimalEnclosure & autoSizeBassReflexPort respect tempC (airDensity(tempC))', () => {
  const { sb, els } = runSimScript();
  const cold = sb.synthesizeOptimalEnclosure({ Fs: 35, Qts: 0.36, Vas: 100, QL: 15, nDrivers: 1, dia: 15, tempC: -5, boxType: 'bass-reflex', profile: 'musical' });
  const hot = sb.synthesizeOptimalEnclosure({ Fs: 35, Qts: 0.36, Vas: 100, QL: 15, nDrivers: 1, dia: 15, tempC: 45, boxType: 'bass-reflex', profile: 'musical' });
  assert(hot.velTarget > cold.velTarget, `Hot velTarget (${hot.velTarget}) must exceed cold (${cold.velTarget})`);

  const src03a = fs.readFileSync(path.join(ROOT, 'src', 'sim', '03a-auto-design-ports.js'), 'utf8');
  assert(!src03a.includes('airDensity(20)'), '03a-auto-design-ports.js must not hardcode airDensity(20)');
  assert(src03a.includes('airDensity(tempC)'), '03a-auto-design-ports.js must use airDensity(tempC)');
});

test('AUTO-002: triangle port sizing uses per-corner end correction matching computePortGeometry', () => {
  const { sb } = runSimScript();
  const doc = sb.document;
  doc.getElementById('boxType').value = 'bass-reflex';
  doc.getElementById('portType').value = 'triangle';
  doc.getElementById('triCount').value = '4';
  doc.getElementById('vbInput').value = '120';
  doc.getElementById('fbInput').value = '38';
  doc.getElementById('tempInput').value = '20';
  doc.getElementById('simNumDrivers').value = '1';
  doc.getElementById('tsFs').value = '34';
  doc.getElementById('tsQes').value = '0.35';
  doc.getElementById('tsVas').value = '160';
  doc.getElementById('tsPe').value = '800';
  doc.getElementById('tsDia').value = '15';
  doc.getElementById('wlWidthA').value = '560';
  doc.getElementById('wlHeightB').value = '440';
  doc.getElementById('wlThickness').value = '18';

  sb.autoSizeBassReflexPort(17.1, false);
  const leg = parseFloat(doc.getElementById('triA').value);
  assert(Number.isFinite(leg) && leg >= 1.5, 'Triangle leg must be valid');
  const pg = sb.computePortGeometry({ portType: 'triangle', triCount: 4, triA: leg, triB: leg, Fb: 38, Vb: 120, c: sb.speedOfSound(20) });
  assert(pg.LvCm >= 2.0 && pg.LvCm <= 48.0, `Triangle LvCm=${pg.LvCm.toFixed(1)} cm must stay physically valid`);
});

test('AUTO-003: slot_wall with 2x Drivers in independent chambers sizes slotW to single-chamber span', () => {
  const { sb } = runSimScript();
  const doc = sb.document;
  doc.getElementById('boxType').value = 'bass-reflex';
  doc.getElementById('portType').value = 'slot_wall';
  doc.getElementById('wlSlotOrient').value = 'horizontal';
  doc.getElementById('wlPortLayout').value = 'independent';
  doc.getElementById('simNumDrivers').value = '2';
  doc.getElementById('tsFs').value = '35';
  doc.getElementById('tsQes').value = '0.38';
  doc.getElementById('tsQms').value = '6.5';
  doc.getElementById('tsVas').value = '60';
  doc.getElementById('tsRe').value = '3.5';
  doc.getElementById('tsSd').value = '510';
  doc.getElementById('tsPe').value = '500';
  doc.getElementById('tsXmax').value = '12';
  doc.getElementById('tsDia').value = '12';
  doc.getElementById('qlInput').value = '7';
  doc.getElementById('tempInput').value = '20';
  doc.getElementById('wlWidthA').value = '700';
  doc.getElementById('wlHeightB').value = '400';
  doc.getElementById('wlThickness').value = '18';

  sb.runAutoDesignForCurrentState('manual', { enableHpfIfNeeded: true });
  const A = parseFloat(doc.getElementById('wlWidthA').value) || sb.lastBuildPack?.A || 700;
  const t = parseFloat(doc.getElementById('wlThickness').value) || 18;
  const swCm = parseFloat(doc.getElementById('slotW').value);
  const expectedCm = (A - t) / 20.0;
  assert(swCm < 45 && Math.abs(swCm - expectedCm) <= 16.0, `2x indep slotW=${swCm} cm must be single-chamber sized (expected ~${expectedCm.toFixed(1)} cm, not double width)`);
});

test('AUTO-004: runAutoDesignForCurrentState clears stale HPF before Stage 2.5 and keeps HPF off when not needed', () => {
  const { sb } = runSimScript();
  const doc = sb.document;
  doc.getElementById('boxType').value = 'bass-reflex';
  doc.getElementById('portType').value = 'round';
  doc.getElementById('simNumDrivers').value = '1';
  doc.getElementById('tsFs').value = '40';
  doc.getElementById('tsQes').value = '0.40';
  doc.getElementById('tsQms').value = '6.0';
  doc.getElementById('tsVas').value = '80';
  doc.getElementById('tsRe').value = '5.8';
  doc.getElementById('tsSd').value = '510';
  doc.getElementById('tsPe').value = '50'; // Low power -> HPF not needed
  doc.getElementById('tsXmax').value = '14';
  doc.getElementById('tsDia').value = '12';
  doc.getElementById('qlInput').value = '7';
  doc.getElementById('tempInput').value = '20';

  const hpfCalls = [];
  sb.setHpfEnabled = (on) => { hpfCalls.push(Boolean(on)); };
  sb.runAutoDesignForCurrentState('db', { enableHpfIfNeeded: true });
  assert.strictEqual(hpfCalls[0], false, 'Must clear residual HPF before Stage 2.5');
  assert.strictEqual(hpfCalls[hpfCalls.length - 1], false, 'Must leave HPF disabled when excursion is well below Xmax');
});

test('AUTO-005: BP6 synthesis scales chamber volumes with Qts (low Qts gets smaller boxes than high Qts)', () => {
  const { sb } = runSimScript();
  const lowQ = sb.synthesizeOptimalEnclosure({ Fs: 35, Qts: 0.25, Vas: 200, QL: 7, nDrivers: 1, dia: 18, tempC: 20, boxType: 'bp6', profile: 'musical' });
  const highQ = sb.synthesizeOptimalEnclosure({ Fs: 35, Qts: 0.45, Vas: 200, QL: 7, nDrivers: 1, dia: 18, tempC: 20, boxType: 'bp6', profile: 'musical' });
  assert(lowQ.Vr < highQ.Vr, `BP6 Vr for Qts=0.25 (${lowQ.Vr}L) must be smaller than Qts=0.45 (${highQ.Vr}L)`);
  assert(lowQ.Vb < highQ.Vb, `BP6 Vf for Qts=0.25 (${lowQ.Vb}L) must be smaller than Qts=0.45 (${highQ.Vb}L)`);
});

test('AUTO-006: no hardcoded 18.0/27.0/19.5 m/s thresholds in port upgrade logic', () => {
  const src03a = fs.readFileSync(path.join(ROOT, 'src', 'sim', '03a-auto-design-ports.js'), 'utf8');
  assert(!src03a.includes('vel > 18.0') && !src03a.includes('peakVel > 18.0'), 'Must use dynamic velWarn5*1.05 instead of 18.0');
  assert(!src03a.includes('> 27.0'), 'Must use dynamic velCrit7*1.12 instead of 27.0');
  assert(!src03a.includes('> 19.5'), 'Must use dynamic velWarn5*1.15 instead of 19.5');
});

test('AUTO-007: JBL 15SWT2200 musical auto-design keeps round port <=7% Mach and full Pe without derating', () => {
  const { sb, ctx } = runSimScript();
  const doc = sb.document;
  doc.getElementById('boxType').value = 'bass-reflex';
  doc.getElementById('simNumDrivers').value = '1';
  doc.getElementById('autoDesignProfile').value = 'musical';
  doc.getElementById('portType').value = 'round';
  doc.getElementById('qlInput').value = '15';
  doc.getElementById('tempInput').value = '20';
  doc.getElementById('cabinLen').value = '3.4';
  doc.getElementById('tsFs').value = '41';
  doc.getElementById('tsQes').value = '0.45';
  doc.getElementById('tsQms').value = '16.32';
  doc.getElementById('tsVas').value = '76.3';
  doc.getElementById('tsSd').value = '814';
  doc.getElementById('tsXmax').value = '10.6';
  doc.getElementById('tsPe').value = '1100';
  doc.getElementById('tsRe').value = '3.39';
  doc.getElementById('tsLe').value = '2.79';
  doc.getElementById('tsDia').value = '15';
  doc.getElementById('tsVsub').value = '6.5';
  doc.getElementById('tsZnom').value = '4';

  const plan = sb.runAutoDesignForCurrentState('manual', { enableHpfIfNeeded: true });
  const vb = parseFloat(doc.getElementById('vbInput').value);
  const fb = parseFloat(doc.getElementById('fbInput').value);
  const portType = doc.getElementById('portType').value;
  const cur = vm.runInContext('currentCurves', ctx);
  const airVel = cur.meta?.airVel || 0;
  const maxXpk = Math.max(...(cur.G8_ConeExcursion || [0]));
  const velLimit7 = sb.speedOfSound(20) * 0.07;

  assert(vb >= 90 && vb <= 120, `Vb=${vb}L should be in [90, 120]L`);
  assert(fb >= 36 && fb <= 45, `Fb=${fb}Hz should be in [36, 45]Hz`);
  assert.strictEqual(portType, 'round', `Expected round port, got ${portType}`);
  assert(airVel <= velLimit7, `airVel=${airVel.toFixed(1)} m/s must stay <= ${velLimit7.toFixed(1)} m/s`);
  assert(maxXpk <= 10.6 * 1.02, `maxXpk=${maxXpk.toFixed(2)} mm must not exceed Xmax (10.6 mm)`);
  assert.strictEqual(plan.peLimitMech, null, `Expected peLimitMech=null (full 1100W), got ${plan.peLimitMech}`);
});

test('AUTO-008: high-Qts open-baffle drivers (Qts >= 0.80, EBP < 50) auto-select free-air topology', () => {
  const { sb } = runSimScript();
  assert.strictEqual(sb.chooseBestTopologyForDriver({ Fs: 21.7, Qes: 0.99, Qms: 19.0, Qts: 0.94, EBP: 22 }), 'free-air');
  assert.strictEqual(sb.chooseBestTopologyForDriver({ Fs: 32.0, Qes: 1.88, Qms: 8.5, Qts: 1.54, EBP: 17 }), 'free-air');
  assert.strictEqual(sb.chooseBestTopologyForDriver({ Fs: 35.0, Qes: 0.72, Qms: 6.0, Qts: 0.64, EBP: 48 }), 'sealed');
  assert.strictEqual(sb.chooseBestTopologyForDriver({ Fs: 41.0, Qes: 0.45, Qms: 16.3, Qts: 0.44, EBP: 91 }), 'bass-reflex');
});

test('AUTO-009: Stage 2.8 aerodynamic Vb expansion eliminates critical port chuffing on high-power low-Qts 12" pro woofer', () => {
  const { sb, ctx } = runSimScript();
  const doc = sb.document;
  doc.getElementById('boxType').value = 'bass-reflex';
  doc.getElementById('simNumDrivers').value = '1';
  doc.getElementById('autoDesignProfile').value = 'musical';
  doc.getElementById('portType').value = 'round';
  doc.getElementById('qlInput').value = '7';
  doc.getElementById('tempInput').value = '20';
  doc.getElementById('cabinLen').value = '3.4';
  doc.getElementById('wlThickness').value = '18';
  // FaitalPRO 12RS1066-like high-power low-Qts 12"
  doc.getElementById('tsFs').value = '42';
  doc.getElementById('tsQes').value = '0.34';
  doc.getElementById('tsQms').value = '11.0';
  doc.getElementById('tsVas').value = '48';
  doc.getElementById('tsSd').value = '531';
  doc.getElementById('tsXmax').value = '12.45';
  doc.getElementById('tsPe').value = '1000';
  doc.getElementById('tsRe').value = '5.1';
  doc.getElementById('tsLe').value = '1.8';
  doc.getElementById('tsDia').value = '12';
  doc.getElementById('tsVsub').value = '3.5';
  doc.getElementById('tsZnom').value = '8';

  sb.runAutoDesignForCurrentState('db', { enableHpfIfNeeded: true });
  const cur = vm.runInContext('currentCurves', ctx);
  const airVel = cur.meta?.airVel || 0;
  const velLim = cur.meta?.velLimit || 24.0;
  const vb = parseFloat(doc.getElementById('vbInput').value);
  assert(vb > 30.5, `Expected aerodynamic Vb expansion above 30L floor, got ${vb}L`);
  assert(airVel <= velLim, `Expected airVel (${airVel.toFixed(1)} m/s) <= velLim (${velLim} m/s)`);
});

test('AUTO-010: applyDbDriver auto-sizes power cable gauge and syncs electrical audit before auto-design', () => {
  const { sb, ctx } = runSimScript();
  const doc = sb.document;
  doc.getElementById('autoDesignProfile').value = 'musical';
  doc.getElementById('simNumDrivers').value = '1';
  doc.getElementById('qlInput').value = '7';
  doc.getElementById('tempInput').value = '20';
  doc.getElementById('cabinLen').value = '3.4';
  doc.getElementById('wlThickness').value = '18';
  doc.getElementById('elVbat').value = '12.6';
  doc.getElementById('elPwrLen').value = '4.5';
  doc.getElementById('elZCoil').options = [{ value: '2' }, { value: '4' }, { value: '8' }];
  doc.getElementById('elZCoil').selectedIndex = 1;
  doc.getElementById('elZCoil').value = '4';

  sb.applyDbDriver({
    brand: 'JBL', model: '15SWT2200', diameter_in: 15, znom: 4, pe: 1100,
    fs: 41, qes: 0.45, qms: 16.32, vas: 76.3, sd: 814, xmax: 10.6, re: 3.39, le: 2.79, vsub: 6.5
  });
  const gauge = parseFloat(doc.getElementById('elPwrGauge').value);
  const plan = vm.runInContext('lastAutoDesignPlan', ctx);
  assert(gauge >= 50, `Expected power gauge >= 50 mm2 for 1375W amp, got ${gauge}`);
  assert(!plan.violatedBarriers.includes('ELECTRICAL_CRITICAL'), `Unexpected ELECTRICAL_CRITICAL: ${plan.violatedBarriers}`);
});

test('AUTO-011: Smart Port Solver detects chuffing and prioritizes commercial round diameters (2/3/4/6/8")', () => {
  const { sb, ctx } = runSimScript();
  const doc = sb.document;
  doc.getElementById('boxType').value = 'bass-reflex';
  doc.getElementById('portType').value = 'round';
  doc.getElementById('simNumDrivers').value = '1';
  doc.getElementById('qlInput').value = '7';
  doc.getElementById('tempInput').value = '20';
  doc.getElementById('cabinLen').value = '3.4';
  doc.getElementById('wlThickness').value = '18';
  doc.getElementById('wlWidthA').value = '560';
  doc.getElementById('wlHeightB').value = '400';
  doc.getElementById('tsFs').value = '38';
  doc.getElementById('tsQes').value = '0.38';
  doc.getElementById('tsQms').value = '7.0';
  doc.getElementById('tsVas').value = '70';
  doc.getElementById('tsSd').value = '510';
  doc.getElementById('tsXmax').value = '12';
  doc.getElementById('tsPe').value = '600';
  doc.getElementById('tsRe').value = '3.4';
  doc.getElementById('tsDia').value = '12';
  doc.getElementById('tsVsub').value = '3.5';
  doc.getElementById('vbInput').value = '65';
  doc.getElementById('fbInput').value = '40';
  // Deliberately undersized port -> severe chuffing
  doc.getElementById('numDucts').value = '1';
  doc.getElementById('ductDia').value = '2';
  doc.getElementById('ductThick').value = '1.5';
  sb.recalculate();
  const pack = vm.runInContext('lastBuildPack', ctx);
  const probs = sb.diagnosePortProblems(pack);
  assert(probs.some(p => p.code === 'AIR_VEL_CRITICAL'), `Expected AIR_VEL_CRITICAL, got ${JSON.stringify(probs)}`);
  const sols = sb.computeSmartPortSolutions(pack);
  assert(sols.length >= 1, 'Expected at least 1 smart port solution');
  const firstRound = sols.find(s => s.kind === 'round');
  assert(firstRound, 'Expected a round port solution');
  assert([2, 3, 4, 6, 8].includes(firstRound.ductDia), `Expected commercial diameter [2,3,4,6,8], got ${firstRound.ductDia}"`);
  assert.strictEqual(sb.applySmartPortSolution(firstRound.id), true);
  const curAfter = vm.runInContext('currentCurves', ctx);
  assert(curAfter.meta.airVel <= curAfter.meta.velLimit, `After applying fix, airVel=${curAfter.meta.airVel.toFixed(1)} must be <= ${curAfter.meta.velLimit}`);
});

test('AUTO-012: Smart Port Solver detects high slot aspect ratio (AR > 8:1) and suggests valid slot fix', () => {
  const { sb, ctx } = runSimScript();
  const doc = sb.document;
  doc.getElementById('boxType').value = 'bass-reflex';
  doc.getElementById('portType').value = 'slot_wall';
  doc.getElementById('wlSlotOrient').value = 'horizontal';
  doc.getElementById('simNumDrivers').value = '1';
  doc.getElementById('qlInput').value = '7';
  doc.getElementById('tempInput').value = '20';
  doc.getElementById('cabinLen').value = '3.4';
  doc.getElementById('wlThickness').value = '18';
  doc.getElementById('wlWidthA').value = '600';
  doc.getElementById('wlHeightB').value = '380';
  doc.getElementById('tsFs').value = '40';
  doc.getElementById('tsQes').value = '0.40';
  doc.getElementById('tsQms').value = '7.0';
  doc.getElementById('tsVas').value = '75';
  doc.getElementById('tsSd').value = '510';
  doc.getElementById('tsXmax').value = '12';
  doc.getElementById('tsPe').value = '500';
  doc.getElementById('tsRe').value = '3.4';
  doc.getElementById('tsDia').value = '12';
  doc.getElementById('tsVsub').value = '3.5';
  doc.getElementById('vbInput').value = '75';
  doc.getElementById('fbInput').value = '42';
  doc.getElementById('slotW').value = '60';
  doc.getElementById('slotH').value = '2.5'; // AR = 24:1
  sb.recalculate();
  const pack = vm.runInContext('lastBuildPack', ctx);
  const probs = sb.diagnosePortProblems(pack);
  assert(probs.some(p => p.code === 'ASPECT_RATIO_HIGH'), `Expected ASPECT_RATIO_HIGH, got ${JSON.stringify(probs)}`);
  const sols = sb.computeSmartPortSolutions(pack);
  assert(sols.some(s => s.kind === 'slot'), 'Expected slot orientation/height fix for high AR');
});

test('AUTO-013: Smart Port Solver handles BP6 VF/VR commercial ports and never proposes slot_wall in trapezoidal BP', () => {
  const { sb, ctx } = runSimScript();
  const doc = sb.document;
  doc.getElementById('boxType').value = 'bp6';
  doc.getElementById('wlShape').value = 'trapezoidal';
  doc.getElementById('portType').value = 'round';
  doc.getElementById('simNumDrivers').value = '1';
  doc.getElementById('qlInput').value = '7';
  doc.getElementById('tempInput').value = '20';
  doc.getElementById('cabinLen').value = '3.4';
  doc.getElementById('wlThickness').value = '18';
  doc.getElementById('wlWidthA').value = '680';
  doc.getElementById('wlHeightB').value = '420';
  doc.getElementById('tsFs').value = '37';
  doc.getElementById('tsQes').value = '0.34';
  doc.getElementById('tsQms').value = '4.8';
  doc.getElementById('tsVas').value = '110';
  doc.getElementById('tsSd').value = '855';
  doc.getElementById('tsXmax').value = '12.5';
  doc.getElementById('tsPe').value = '1500';
  doc.getElementById('tsRe').value = '5.4';
  doc.getElementById('tsDia').value = '15';
  doc.getElementById('tsVsub').value = '6.5';
  doc.getElementById('vrInput').value = '60';
  doc.getElementById('vbInput').value = '38';
  doc.getElementById('fbVrInput').value = '42';
  doc.getElementById('fbInput').value = '85';
  doc.getElementById('numDucts').value = '1';
  doc.getElementById('ductDia').value = '2'; // undersized -> chuffing
  doc.getElementById('numDuctsVr').value = '1';
  doc.getElementById('ductDiaVr').value = '2';
  sb.recalculate();
  const pack = vm.runInContext('lastBuildPack', ctx);
  const sols = sb.computeSmartPortSolutions(pack);
  assert(sols.length >= 1, 'Expected BP6 smart port solutions');
  assert(!sols.some(s => s.portType === 'slot_wall' || s.portType === 'slot'), 'Must never suggest slot in trapezoidal BP6');
  const vfSol = sols.find(s => s.kind === 'bp_round');
  if (vfSol) assert([2, 3, 4, 6, 8].includes(vfSol.ductDia), `Expected commercial BP6 VF diameter, got ${vfSol.ductDia}"`);
});

test('AUTO-014: BP6 rectangular slot_wall supports independent slotHVr (Oversound 18 SUB 800 XT -> 0 CAD errors)', () => {
  const { sb, ctx } = runSimScript();
  const doc = sb.document;
  doc.getElementById('simNumDrivers').value = '1';
  doc.getElementById('qlInput').value = '7';
  doc.getElementById('tempInput').value = '20';
  doc.getElementById('cabinLen').value = '3.4';
  doc.getElementById('hpfType').value = 'LR24';
  doc.getElementById('wlThickness').value = '18';
  doc.getElementById('boxType').value = 'bp6';
  doc.getElementById('wlShape').value = 'rectangular';
  doc.getElementById('portType').value = 'slot_wall';
  doc.getElementById('wlSlotOrient').value = 'horizontal';
  doc.getElementById('tsFs').value = '40';
  doc.getElementById('tsQms').value = '7.2';
  doc.getElementById('tsQes').value = '0.45';
  doc.getElementById('tsVas').value = '185';
  doc.getElementById('tsSd').value = '1240';
  doc.getElementById('tsXmax').value = '9.75';
  doc.getElementById('tsRe').value = '5.1';
  doc.getElementById('tsLe').value = '2.1';
  doc.getElementById('tsZnom').value = '8';
  doc.getElementById('tsPe').value = '800';
  doc.getElementById('tsDia').value = '18';
  doc.getElementById('tsVsub').value = '9.0';
  doc.getElementById('vrInput').value = '126.3';
  doc.getElementById('fbVrInput').value = '45.87';
  doc.getElementById('vbInput').value = '57.53';
  doc.getElementById('fbInput').value = '100.3';
  doc.getElementById('slotW').value = '50.0';
  doc.getElementById('slotH').value = '13.7';
  doc.getElementById('slotHVr').value = '7.3';
  doc.getElementById('hpfCutoff').value = '38';
  sb.setHpfEnabled(true, false);
  sb.setTuningMode(false);
  sb.autofixWoodlockGeometry('oversound bp6 independent slot', { resetToMin: true });
  const bp = vm.runInContext('lastBuildPack', ctx);
  assert.strictEqual(bp.validation.valid, true, `Expected valid BP6 slot_wall CAD, got ${JSON.stringify(bp.validation.issues)}`);
  assert(bp.acoustics.bpChambers.slotWidthMm > bp.acoustics.bpChambers.slotWidthVrMm + 30,
    `Expected independent VF/VR slot widths, got VF=${bp.acoustics.bpChambers.slotWidthMm} vs VR=${bp.acoustics.bpChambers.slotWidthVrMm}`);
  assert(bp.acoustics.lvRearMm > 80 && bp.acoustics.lvRearMm < 300,
    `Expected realistic VR slot length, got ${bp.acoustics.lvRearMm} mm`);
});

test('AUTO-015: BP6 multi-variable auto-optimizer delivers wide flat passband (>=1.4 oct) and valid CAD on Oversound 18 SUB 800 XT', () => {
  const { sb, ctx } = runSimScript();
  const doc = sb.document;
  doc.getElementById('boxType').value = 'bp6';
  doc.getElementById('portType').value = 'slot_wall';
  doc.getElementById('autoDesignProfile').value = 'musical';
  doc.getElementById('simNumDrivers').value = '1';
  doc.getElementById('tsFs').value = '40';
  doc.getElementById('tsQms').value = '7.2';
  doc.getElementById('tsQes').value = '0.45';
  doc.getElementById('tsVas').value = '185';
  doc.getElementById('tsSd').value = '1240';
  doc.getElementById('tsXmax').value = '9.75';
  doc.getElementById('tsRe').value = '5.1';
  doc.getElementById('tsLe').value = '2.1';
  doc.getElementById('tsZnom').value = '8';
  doc.getElementById('tsPe').value = '800';
  doc.getElementById('tsDia').value = '18';
  doc.getElementById('tsVsub').value = '9.0';
  doc.getElementById('qlInput').value = '7';
  doc.getElementById('tempInput').value = '20';
  doc.getElementById('cabinLen').value = '3.4';
  doc.getElementById('wlThickness').value = '18';
  doc.getElementById('wlShape').value = 'rectangular';
  doc.getElementById('wlSlotOrient').value = 'horizontal';
  doc.getElementById('hpfType').value = 'LR24';
  doc.getElementById('elAmpPower').value = '800';
  sb.updateElectrical();
  const plan = sb.runAutoDesignForCurrentState('manual', { enableHpfIfNeeded: true });
  const cc = vm.runInContext('currentCurves', ctx);
  const bp = vm.runInContext('lastBuildPack', ctx);
  const bm = cc.meta.bpMetrics;
  const oct = Math.log2(bm.fH / bm.fL);
  assert.strictEqual(plan.feasibilityStatus, 'FEASIBLE', `Expected FEASIBLE, got ${plan.feasibilityStatus} (${plan.violatedBarriers})`);
  assert.strictEqual(doc.getElementById('portType').value, 'slot_wall', 'Must preserve selected slot_wall port type');
  assert(oct >= 1.40, `Expected wide BP6 passband >= 1.40 oct, got ${oct.toFixed(2)} (${bm.fL.toFixed(1)}-${bm.fH.toFixed(1)}Hz)`);
  assert(bm.rippleDb <= 1.65, `Expected flat BP6 ripple <= 1.65 dB, got ${bm.rippleDb.toFixed(2)} dB`);
  assert.strictEqual(bp.validation.valid, true, `Expected valid CAD, got ${JSON.stringify(bp.validation.issues)}`);
});

test('AUTO-016: BP6 target-guided optimizer converges on 40-120 Hz within <=255 L preserving slot_wall', () => {
  const { sb, ctx } = runSimScript();
  const doc = sb.document;
  doc.getElementById('boxType').value = 'bp6';
  doc.getElementById('portType').value = 'slot_wall';
  doc.getElementById('autoDesignProfile').value = 'musical';
  doc.getElementById('simNumDrivers').value = '1';
  doc.getElementById('tsFs').value = '40';
  doc.getElementById('tsQms').value = '7.2';
  doc.getElementById('tsQes').value = '0.45';
  doc.getElementById('tsVas').value = '185';
  doc.getElementById('tsSd').value = '1240';
  doc.getElementById('tsXmax').value = '9.75';
  doc.getElementById('tsRe').value = '5.1';
  doc.getElementById('tsLe').value = '2.1';
  doc.getElementById('tsZnom').value = '8';
  doc.getElementById('tsPe').value = '800';
  doc.getElementById('tsDia').value = '18';
  doc.getElementById('tsVsub').value = '9.0';
  doc.getElementById('qlInput').value = '7';
  doc.getElementById('tempInput').value = '20';
  doc.getElementById('cabinLen').value = '3.4';
  doc.getElementById('wlThickness').value = '18';
  doc.getElementById('wlShape').value = 'rectangular';
  doc.getElementById('wlSlotOrient').value = 'horizontal';
  doc.getElementById('hpfType').value = 'LR24';
  doc.getElementById('elAmpPower').value = '800';
  doc.getElementById('optTargetFL').value = '40';
  doc.getElementById('optTargetFH').value = '120';
  doc.getElementById('optMaxVol').value = '255';
  sb.updateElectrical();
  const plan = sb.runAutoDesignForCurrentState('manual', { enableHpfIfNeeded: true });
  const cc = vm.runInContext('currentCurves', ctx);
  const bp = vm.runInContext('lastBuildPack', ctx);
  const bm = cc.meta.bpMetrics;
  const totVol = parseFloat(doc.getElementById('vrInput').value) + parseFloat(doc.getElementById('vbInput').value);
  assert.strictEqual(plan.feasibilityStatus, 'FEASIBLE', `Expected FEASIBLE, got ${plan.feasibilityStatus}`);
  assert.strictEqual(doc.getElementById('portType').value, 'slot_wall', 'Must preserve slot_wall');
  assert(Math.abs(bm.fL - 40) <= 3.0, `Expected FL near 40 Hz, got ${bm.fL.toFixed(1)} Hz`);
  assert(Math.abs(bm.fH - 120) <= 6.0, `Expected FH near 120 Hz, got ${bm.fH.toFixed(1)} Hz`);
  assert(totVol <= 255.5, `Expected VR+VF <= 255.5 L, got ${totVol.toFixed(1)} L`);
  assert.strictEqual(bp.validation.valid, true, 'Expected valid CAD');
});

test('AUTO-017: Bass-Reflex and Sealed target-guided optimizers respect maxVolL constraint', () => {
  const { sb } = runSimScript();
  const doc = sb.document;
  doc.getElementById('boxType').value = 'bass-reflex';
  doc.getElementById('portType').value = 'slot_wall';
  doc.getElementById('autoDesignProfile').value = 'musical';
  doc.getElementById('simNumDrivers').value = '1';
  doc.getElementById('tsFs').value = '40';
  doc.getElementById('tsQms').value = '7.2';
  doc.getElementById('tsQes').value = '0.45';
  doc.getElementById('tsVas').value = '185';
  doc.getElementById('tsSd').value = '1240';
  doc.getElementById('tsXmax').value = '9.75';
  doc.getElementById('tsRe').value = '5.1';
  doc.getElementById('tsPe').value = '800';
  doc.getElementById('tsDia').value = '18';
  doc.getElementById('optTargetFL').value = '38';
  doc.getElementById('optMaxVol').value = '180';
  sb.runAutoDesignForCurrentState('manual', { enableHpfIfNeeded: true });
  assert(parseFloat(doc.getElementById('vbInput').value) <= 180.5, 'BR Vb must respect maxVolL=180L');
  assert.strictEqual(doc.getElementById('portType').value, 'slot_wall', 'BR must preserve slot_wall');

  doc.getElementById('boxType').value = 'sealed';
  doc.getElementById('tsDia').value = '12';
  doc.getElementById('tsVas').value = '70';
  doc.getElementById('optTargetFL').value = '';
  doc.getElementById('optMaxVol').value = '42';
  sb.runAutoDesignForCurrentState('manual', { enableHpfIfNeeded: true });
  assert(parseFloat(doc.getElementById('vbInput').value) <= 42.5, 'Sealed Vb must respect maxVolL=42L');
});

console.log('');
console.log(`RESULTADO: ${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
