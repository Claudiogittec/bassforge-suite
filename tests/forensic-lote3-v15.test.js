#!/usr/bin/env node
/**
 * BassForge Forensic Audit — Lote 3 (v1.5): CAD, Persistência, Bloqueio BP6 Série,
 * Limpeza P_PORT_SERIES, Metadados (FA-CRIT-06) e Banner Diagnóstico no Dossiê A4.
 *
 * Uso: node tests/forensic-lote3-v15.test.js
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
    id, value: '', textContent: '', innerHTML: '',
    disabled: false, checked: false, open: false,
    options: id === 'driverPreset' ? [{ text: 'Driver', value: '0' }] : [],
    selectedIndex: id === 'driverPreset' ? 0 : -1,
    children: [], style: {}, width: 800, height: 400, clientWidth: 800, clientHeight: 400,
    classList: {
      add(c) { classes.add(c); },
      remove(c) { classes.delete(c); },
      toggle(c, f) { if (f === undefined) { if (classes.has(c)) classes.delete(c); else classes.add(c); } else if (f) classes.add(c); else classes.delete(c); },
      contains(c) { return classes.has(c); },
    },
    setAttribute() {}, getAttribute() { return null; },
    addEventListener() {}, removeEventListener() {},
    appendChild(c) { this.children.push(c); if (tag === 'select' || tag === 'optgroup') this.options.push(c); return c; },
    querySelector() { return null; }, querySelectorAll() { return []; },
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
          const tag = /^(driverPreset|boxType|portType|hpfType|lpfType|autoDesignProfile|wlSlotOrient|wlPortLayout|wlPlanarRearMode|wlPlanarStyle|simNumDrivers|bpAlignPreset)$/.test(id)
            ? 'select' : 'div';
          els.set(id, makeMockEl(tag, id));
        }
        return els.get(id);
      },
      createElement(t) { return makeMockEl(t); },
      querySelector() { return null; }, querySelectorAll() { return []; },
      addEventListener() {},
      body: makeMockEl('body'), head: makeMockEl('head'),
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
console.log('  FORENSIC LOTE 3 (v1.5) — BP6_SERIES, P_PORT_SERIES & META');
console.log('===============================================================');

test('L3-BP6-01 (BP6-04): applyProjectData rejeita bp6_series, bp6-series e bp6Mode=series', () => {
  const { sb } = runSimScript();
  assert.strictEqual(sb.applyProjectData({ fields: { boxType: 'bp6_series', tsFs: 35 } }), false);
  assert.strictEqual(sb.applyProjectData({ fields: { boxType: 'bp6-series', tsFs: 35 } }), false);
  assert.strictEqual(sb.applyProjectData({ fields: { boxType: 'bp6', bp6Mode: 'series', tsFs: 35 } }), false);
});

test('L3-BP6-02 (BP6-CRIT-02): zero referências mortas a P_PORT_SERIES em src/sim/ e tools/ FreeCAD', () => {
  const simDir = path.join(ROOT, 'src', 'sim');
  const files = fs.readdirSync(simDir).filter(f => f.endsWith('.js'));
  for (const f of files) {
    const content = fs.readFileSync(path.join(simDir, f), 'utf8');
    assert(!content.includes('P_PORT_SERIES'), `Dead P_PORT_SERIES found in src/sim/${f}`);
  }
  for (const tf of ['freecad_live_build.py', 'freecad_live_build.FCMacro', 'pgs_to_freecad.py']) {
    const content = fs.readFileSync(path.join(ROOT, 'tools', tf), 'utf8');
    assert(!content.includes('P_PORT_SERIES'), `Dead P_PORT_SERIES found in tools/${tf}`);
  }
});

test('L3-META-01 (FA-CRIT-06): currentCurves.meta e lastBuildPack publicam referencePowerMode, radiationModel e FREE_AIR_ISOLATION', () => {
  const { sb, ctx } = runSimScript();
  const d = sb.document;
  d.getElementById('boxType').value = 'free-air';
  d.getElementById('tsFs').value = '30';
  d.getElementById('tsQes').value = '0.70';
  d.getElementById('tsQms').value = '6.0';
  d.getElementById('tsVas').value = '90';
  d.getElementById('tsRe').value = '3.5';
  d.getElementById('tsSd').value = '500';
  d.getElementById('tsPe').value = '300';
  d.getElementById('tsXmax').value = '8';
  d.getElementById('tsLe').value = '0';
  d.getElementById('tsVsub').value = '2';
  d.getElementById('thermalDeltaT').value = '0';
  d.getElementById('tempInput').value = '20';
  d.getElementById('qlInput').value = '7';
  d.getElementById('cabinLen').value = '3.4';
  d.getElementById('simNumDrivers').value = '1';
  d.getElementById('vbInput').value = '';
  sb.recalculate();
  const meta = vm.runInContext('currentCurves.meta', ctx);
  assert.strictEqual(meta.referencePowerMode, 'thevenin_re_1w');
  assert.strictEqual(meta.radiationSpace, '2pi_ground_plane');
  assert.strictEqual(meta.radiationModel, '2pi_infinite_baffle');
  assert.strictEqual(meta.FREE_AIR_ISOLATION, true);
  const pack = vm.runInContext('lastBuildPack', ctx);
  assert.strictEqual(pack.referencePowerMode, 'thevenin_re_1w');
  assert.strictEqual(pack.radiationModel, '2pi_infinite_baffle');
  assert.strictEqual(pack.FREE_AIR_ISOLATION, true);
});

test('L3-DOSS-01: buildPackHtmlString exibe carimbo DIAGNOSTIC_EXCEPTION_NOT_FOR_BUILD e nota FREE_AIR_ISOLATION', () => {
  const src07a = fs.readFileSync(path.join(ROOT, 'src', 'sim', '07a-export-dossier-json.js'), 'utf8');
  assert(src07a.includes('pack.diagnosticStamp'), '07a must render pack.diagnosticStamp banner');
  assert(src07a.includes('pack.FREE_AIR_ISOLATION'), '07a must render FREE_AIR_ISOLATION notice');
});

test('L3-CAD-01: validateBuildGeometry verifica airVelVr em bp6 (PORT_AIR_VELOCITY_CRITICAL)', () => {
  const { sb } = runSimScript();
  const val = sb.validateBuildGeometry({
    A: 700, B: 520, C_top: 420, D_bot: 420, t: 18, nDrivers: 1, tsDia: 12, Sd_cm2: 500,
    boxType: 'bp6', portType: 'round', numDucts: 1, ductDia: 4, ductThick: 1.5, LvCm: 15.0,
    numDuctsVr: 1, ductDiaVr: 4, ductThickVr: 1.5, LvVrCm: 15.0,
    airVel: 10.0, airVelVr: 30.0
  });
  assert(val.issues.some(i => i.code === 'PORT_AIR_VELOCITY_CRITICAL'), 'BP6 rear port airVelVr > velLimit must trigger PORT_AIR_VELOCITY_CRITICAL');
});

console.log('');
console.log(`RESULTADO: ${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
