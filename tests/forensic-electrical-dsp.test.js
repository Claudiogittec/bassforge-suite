#!/usr/bin/env node
/**
 * BassForge Forensic Audit — Trilha 3: Elétrica & DSP (ELE-FOR-001..006)
 *
 * Uso: node tests/forensic-electrical-dsp.test.js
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
  const baseOpts = id === 'driverPreset'
    ? [{ tagName: 'OPTION', text: 'BFRD-01 Referência BassForge', value: 'bfrd01' }]
    : (id === 'elZCoil' || id === 'tsZnom' ? [{ tagName: 'OPTION', text: '4', value: '4' }, { tagName: 'OPTION', text: '8', value: '8' }] : []);
  return {
    tagName: tag.toUpperCase(),
    id,
    type: (id.startsWith('wlBrace') || id === 'wlWheelArch' || id === 'wlProtectBar' || id.startsWith('simApply') || id === 'simUsePathDelay' || id === 'elDerate70') ? 'checkbox' : '',
    value: '',
    textContent: '',
    set innerHTML(v) { this._innerHTML = v; if (v === '') this.children = []; },
    get innerHTML() { return this._innerHTML || ''; },
    _innerHTML: '',
    disabled: false,
    checked: false,
    open: false,
    get options() {
      if (this.tagName !== 'SELECT') return baseOpts;
      const out = [...baseOpts];
      this.children.forEach(c => {
        if (c && c.tagName === 'OPTION') out.push(c);
        else if (c && c.tagName === 'OPTGROUP') (c.children || []).forEach(o => { if (o && o.tagName === 'OPTION') out.push(o); });
      });
      return out;
    },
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
    appendChild(c) { this.children.push(c); return c; },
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
          const selects = new Set([
            'driverPreset', 'boxType', 'portType', 'hpfType', 'lpfType', 'bpAlignPreset',
            'wlSlotOrient', 'wlPortLayout', 'wlPortRouting', 'wlPlanarStyle',
            'wlPlanarRearMode', 'simNumDrivers', 'wlShape', 'wlMountMode', 'elZCoil', 'tsZnom', 'wl3dMat',
            'elCoils', 'elCoilMode', 'elSpkMode', 'elPwrGauge', 'elSpkGauge', 'elLimProfile'
          ]);
          els.set(id, makeMockEl(selects.has(id) ? 'select' : 'div', id));
        }
        return els.get(id);
      },
      createElement(t) { return makeMockEl(t); },
      querySelector() { return null; },
      querySelectorAll() { return []; },
      addEventListener() {},
      removeEventListener() {},
      body: makeMockEl('body', 'body'),
    },
    window: null,
  };
  sb.window = sb;
  const ctx = vm.createContext(sb);
  vm.runInContext(m[1], ctx, { filename: 'index.html' });
  const getState = () => vm.runInContext('({ currentCurves, lastElectricalAudit })', ctx);
  if (typeof sb.initUI === 'function') sb.initUI();
  const defaults = { qlInput: '7', tempInput: '20', cabinLen: '3.4', wlThickness: '18', wlShape: 'rectangular', boxType: 'bass-reflex', portType: 'round', numDucts: '1', ductDia: '4', ductLen: '20', driverPreset: 'bfrd01' };
  Object.entries(defaults).forEach(([k, v]) => { sb.document.getElementById(k).value = v; });
  if (typeof sb.loadPreset === 'function') sb.loadPreset();
  return { sb, els, getState };
}

let passed = 0;
function test(name, fn) {
  try {
    fn();
    console.log(`[PASS] ${name}`);
    passed++;
  } catch (err) {
    console.error(`[FAIL] ${name}: ${err.stack || err.message}`);
    process.exitCode = 1;
  }
}

const { sb, getState } = runSimScript();

test('ELE-FOR-001: G6_SPLMaxReal com simApplyAmpLimits não faz dupla contagem no pico de impedância', () => {
  sb.document.getElementById('simApplyAmpLimits').checked = true;
  sb.document.getElementById('elAmpPower').value = '300';
  sb.document.getElementById('elZCoil').value = '4';
  sb.document.getElementById('elNumSpk').value = '1';
  sb.document.getElementById('simNumDrivers').value = '1';
  sb.document.getElementById('elSpkLen').value = '2';
  sb.document.getElementById('elSpkGauge').value = '4';
  sb.recalculate();
  const c = getState().currentCurves;
  const g6Th = c.G6_SPLThermic;
  const g6Real = c.G6_SPLMaxReal;
  const zArr = c.G11_InBoxZ;
  const peakIdx = zArr.indexOf(Math.max(...zArr));
  // Com Pe=300W e ampPowerW=300W sobre Z_ref=4 Ω, no pico de impedância (Z > Re) o teto de tensão do amp (>= √(300*4)) não deve criar vale de -6 a -12 dB
  assert(g6Real[peakIdx] >= g6Th[peakIdx] - 2.5, `Queda excessiva no pico de impedância: real=${g6Real[peakIdx].toFixed(2)} vs th=${g6Th[peakIdx].toFixed(2)}`);
  sb.document.getElementById('simApplyAmpLimits').checked = false;
});

test('ELE-FOR-002: 1 alto-falante ignora elSpkMode=series-parallel e não gera erro crítico falso', () => {
  sb.document.getElementById('elNumSpk').value = '1';
  sb.document.getElementById('elSpkMode').value = 'series-parallel';
  sb.document.getElementById('elCoils').value = '1';
  sb.document.getElementById('elZCoil').value = '4';
  sb.updateElectrical();
  const hasInv = getState().lastElectricalAudit.issues.some(i => i.code === 'ELE_INVALID_SERIES_PARALLEL');
  assert.strictEqual(hasInv, false, '1 driver não deve disparar ELE_INVALID_SERIES_PARALLEL');
  sb.document.getElementById('elSpkMode').value = 'parallel';
});

test('ELE-FOR-003: Dossiê A4 não faz duplo escape HTML (&lt; / &gt;) nos alertas elétricos', () => {
  sb.document.getElementById('elNumSpk').value = '1';
  sb.document.getElementById('elAmpPower').value = '5000';
  sb.document.getElementById('elVbat').value = '12.6';
  sb.document.getElementById('elPwrLen').value = '5';
  sb.document.getElementById('elPwrGauge').value = '10';
  sb.updateElectrical();
  const html = sb.buildPackHtmlString({
    appVersion: '1.4.0', buildId: 't', contractStage: 'v1.4', generatedAt: '2026-12-23T00:00:00Z',
    driver: { name: 'T', nDrivers: 1, dia_in: 12, Fs: 35, Qes: 0.4, Qms: 6, Vas: 80, Sd: 530, Xmax: 10, Pe: 400, Re: 4 },
    dimensions: { t: 18, A: 400, B: 300, C_top: 280, D_bot: 280, F_ext: 436, E_ext: 336, C_ext_top: 316, D_ext_bot: 316, totalAreaM2: 1, sheetsEst: 0.4, weightKg: 12 },
    acoustics: { boxType: 'bass-reflex', Vb: 40, Vbruto: 45, Vsub: 3, Vduto: 2, Vbracing: 0, Fb: 38, SpCm2: 80, lvMm: 180, constraints: [] },
    baffleHoles: [], pieces: [], validation: { valid: true, issues: [] },
  }, [], '', '', '');
  assert(!html.includes('&amp;gt;') && !html.includes('&amp;lt;'), 'Dossiê A4 não deve conter &amp;gt; ou &amp;lt;');
});

test('ELE-FOR-004: elDerate70 restringe ampPowerW no solver quando simApplyAmpLimits está ativo', () => {
  sb.document.getElementById('simApplyAmpLimits').checked = true;
  sb.document.getElementById('elAmpPower').value = '300';
  sb.document.getElementById('elDerate70').checked = false;
  sb.recalculate();
  const splFull = getState().currentCurves.G6_SPLMaxReal[120];
  sb.document.getElementById('elDerate70').checked = true;
  sb.updateElectrical(true);
  const splDerate = getState().currentCurves.G6_SPLMaxReal[120];
  assert(splDerate < splFull - 0.5, `Derating 70% deve reduzir SPLMaxReal (${splDerate.toFixed(2)} < ${splFull.toFixed(2)})`);
  sb.document.getElementById('elDerate70').checked = false;
  sb.document.getElementById('simApplyAmpLimits').checked = false;
});

test('ELE-FOR-006: Valores negativos em elVbat/tsVsub não geram resultados absurdos', () => {
  sb.document.getElementById('elVbat').value = '-12';
  sb.document.getElementById('elAmpPower').value = '1600';
  sb.document.getElementById('elPwrLen').value = '4.5';
  sb.document.getElementById('elPwrGauge').value = '21';
  sb.updateElectrical();
  assert(getState().lastElectricalAudit.iMax < 250, `elVbat=-12 deve usar fallback 12.6V (iMax=${getState().lastElectricalAudit.iMax})`);

  sb.document.getElementById('tsVsub').value = '-50';
  sb.updateReverseVolume();
  const txt = sb.document.getElementById('revVolResult').innerHTML;
  assert(txt.includes('−Vsub 0L'), 'tsVsub negativo deve ser clampeado para 0L em updateReverseVolume');
});

console.log(`\nResumo forensic-electrical-dsp: ${passed} testes aprovados.`);
if (process.exitCode && process.exitCode !== 0) process.exit(process.exitCode);
