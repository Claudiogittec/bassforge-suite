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

console.log('');
console.log(`RESULTADO: ${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
