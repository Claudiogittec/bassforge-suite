#!/usr/bin/env node
/**
 * BassForge Forensic Audit — Trilha 4: Metrologia & ZMA/FRD (MET-FOR-001..013)
 *
 * Uso: node tests/forensic-zma-metrology.test.js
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
            'wlPlanarRearMode', 'simNumDrivers', 'wlShape', 'wlMountMode', 'elZCoil', 'tsZnom', 'wl3dMat', 'zmaMethod'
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
  const getState = () => vm.runInContext('({ importedRoomGainProfile, currentCurves })', ctx);
  if (typeof sb.initUI === 'function') sb.initUI();
  const defaults = { qlInput: '7', tempInput: '20', cabinLen: '3.4', wlThickness: '18', wlShape: 'rectangular', boxType: 'bass-reflex', portType: 'round', numDucts: '1', ductDia: '4', ductLen: '20', driverPreset: 'bfrd01' };
  Object.entries(defaults).forEach(([k, v]) => { sb.document.getElementById(k).value = v; });
  if (typeof sb.loadPreset === 'function') sb.loadPreset();
  return { sb, els, storage, ctx, getState };
}

function makeSyntheticFreeAirPts({ fs = 35, re = 3.6, qms = 6, qes = 0.4, leMh = 1.2, leExp = 0.7, freqs = null } = {}) {
  const fArr = freqs || [10, 14, 20, 25, 30, 33, 35, 37, 40, 48, 60, 100, 300, 1000, 3000, 7000, 14000];
  const r0 = 1 + qms / qes;
  const rMot = re * (r0 - 1);
  return fArr.map(f => {
    const x = f / fs - fs / f;
    const denR = 1 + (qms * x) * (qms * x);
    const zMotRe = rMot / denR;
    const zMotIm = -(rMot * qms * x) / denR;
    const wRef = 2 * Math.PI * 1000;
    const w = 2 * Math.PI * f;
    const zLeMag = wRef * (leMh / 1000) * Math.pow(w / wRef, leExp);
    const zLeRe = zLeMag * Math.cos(0.5 * Math.PI * leExp);
    const zLeIm = zLeMag * Math.sin(0.5 * Math.PI * leExp);
    const zRe = re + zMotRe + zLeRe;
    const zIm = zMotIm + zLeIm;
    return { freq: f, mag: Math.hypot(zRe, zIm), phaseDeg: Math.atan2(zIm, zRe) * 180 / Math.PI };
  });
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

const { sb, storage, ctx, getState } = runSimScript();

test('MET-FOR-001: Comentário com "kHz" não escala curva em Hz para kHz', () => {
  const txt = '* Sweep 20 Hz to 20 kHz, Re=3.6 Ohm\n20 4.2 5\n35 45.0 0\n100 4.5 10\n';
  const pts = sb.parseZmaText(txt);
  assert.strictEqual(pts[0].freq, 20);
  assert.strictEqual(pts[1].freq, 35);
});

test('MET-FOR-002: Round-trip Leach n=0.65 recupera Le_mH sem viés sin(n*pi/2) e ignora HF parcial', () => {
  const pts = makeSyntheticFreeAirPts({ leMh: 2.0, leExp: 0.65 });
  const res = sb.extractFreeAirTSFromZma(pts, { reOverride: 3.6 });
  assert(res.valid);
  assert(Math.abs(res.leExpN - 0.65) < 0.03, `leExpN esperado ~0.65, obtido ${res.leExpN}`);
  assert(Math.abs(res.Le_mH - 2.0) < 0.15, `Le_mH esperado ~2.0, obtido ${res.Le_mH}`);
});

test('MET-FOR-003: Fase capacitiva negativa não gera Leach/Wright espúrio', () => {
  const pts = makeSyntheticFreeAirPts({ leMh: 0, leExp: 1.0 }).map(p => (p.freq >= 1000 ? { ...p, phaseDeg: -45, mag: 8 } : p));
  const res = sb.extractFreeAirTSFromZma(pts, { reOverride: 3.6 });
  assert(res.valid);
  assert.strictEqual(res.Le_mH, 0);
  assert.strictEqual(res.wright, null);
});

test('MET-FOR-004: applyProjectData ordena, deduplica e rejeita null/"" em importedRoomGainProfile', () => {
  const ok = sb.applyProjectData({
    fields: { tsFs: '35', vbInput: '40', fbInput: '38' },
    importedRoomGainProfile: [
      { freq: 200, db: 0 },
      { freq: 40, db: null },
      { freq: 20, db: 12 },
      { freq: 40, db: 6 },
    ],
  }, { skipSave: true });
  assert(ok);
  const prof = getState().importedRoomGainProfile;
  assert.strictEqual(prof.length, 3);
  assert.strictEqual(prof[0].freq, 20);
  assert.strictEqual(prof[1].freq, 40);
  assert.strictEqual(prof[1].db, 6);
  assert.strictEqual(prof[2].freq, 200);
});

test('MET-FOR-005 & MET-FOR-012: computeVasFromMethod respeita c/rho e rejeita Sd <= 0', () => {
  const fa = sb.extractFreeAirTSFromZma(makeSyntheticFreeAirPts());
  const v20 = sb.computeVasFromMethod(fa, 'spl_1w', { sdCm2: 500, spl1w: 90, c: sb.speedOfSound(20), rho: sb.airDensity(20) });
  const v0 = sb.computeVasFromMethod(fa, 'spl_1w', { sdCm2: 500, spl1w: 90, c: sb.speedOfSound(0), rho: sb.airDensity(0) });
  assert(v20.valid && v0.valid && v0.Vas_L < v20.Vas_L * 0.92, 'Vas(0°C) deve refletir c/rho de 0°C');
  const vBad = sb.computeVasFromMethod(fa, 'spl_1w', { sdCm2: 0, spl1w: 90 });
  assert.strictEqual(vBad.valid, false);
});

test('MET-FOR-006: saveExtractedTsToDb preserva factoryCount e usa ID numérico', () => {
  storage.set('BASSFORGE_DRIVER_DB_V1', JSON.stringify({ schema: 'bassforge-driver-db/v1', factoryCount: 50, drivers: [] }));
  const pts = makeSyntheticFreeAirPts();
  vm.runInContext('zmaLabFreePts = ' + JSON.stringify(pts), ctx);
  sb.document.getElementById('zmaMethod').value = 'spl_1w';
  sb.document.getElementById('zmaSdCm2').value = '500';
  sb.document.getElementById('zmaSpl1w').value = '91';
  sb.document.getElementById('zmaDriverName').value = 'Marca ModeloZMA';
  const saved = sb.saveExtractedTsToDb();
  assert.strictEqual(saved, true);
  const raw = JSON.parse(storage.get('BASSFORGE_DRIVER_DB_V1'));
  assert.strictEqual(raw.factoryCount, 50);
  const added = raw.drivers.find(d => d.model === 'ModeloZMA');
  assert(added && typeof added.id === 'number', 'Driver salvo deve possuir id numérico');
});

test('MET-FOR-007: estimateReFromZma resiste a ponto ruidoso isolado e sinaliza varredura estreita', () => {
  const pts = makeSyntheticFreeAirPts({ re: 3.6, leMh: 0.1, freqs: [8, 10, 12, 13, 20, 25, 30, 33, 35, 37, 40, 48, 60, 100, 300, 1000] });
  pts[1] = { freq: 10, mag: 3.6, phaseDeg: 82 }; // outlier de fase
  const re = sb.estimateReFromZma(pts, 35);
  assert(re > 3.2 && re < 4.0, `estimateReFromZma não deve cair com outlier único (re=${re})`);
  const narrow = pts.filter(p => p.freq >= 22 && p.freq <= 55);
  const diag = {};
  sb.estimateReFromZma(narrow, 35, diag);
  assert.strictEqual(diag.narrowSweepReWarning, true);
});

test('MET-FOR-009: parseNumericRowCols não confunde milhar US com decimal e aceita ;/* inline e .5', () => {
  assert.strictEqual(sb.parseNumericRowCols('10,000\t45.2\t62.1')[0], 10000);
  assert.deepStrictEqual(Array.from(sb.parseNumericRowCols('20.0 8.5 0.0 ; comment')), [20, 8.5, 0]);
  assert.deepStrictEqual(Array.from(sb.parseNumericRowCols('.5 3.5 0')), [0.5, 3.5, 0]);
});

test('MET-FOR-010 & MET-FOR-011: asymmetryPct, pico >2500Hz e multiPeak em auditEnclosureFromZma', () => {
  const resAsym = sb.extractFreeAirTSFromZma(makeSyntheticFreeAirPts({ fs: 150, leMh: 20.0, leExp: 1.0, freqs: [20, 40, 70, 95, 120, 140, 150, 165, 190, 240, 350, 600, 1000] }));
  assert(Number.isFinite(resAsym.asymmetryPct) && Math.abs(resAsym.asymmetryPct) > 2);

  const twPts = makeSyntheticFreeAirPts({ fs: 3000, leMh: 0.05, freqs: [100, 300, 800, 1500, 2200, 2600, 2900, 3000, 3100, 3500, 5000, 10000, 15000] });
  const pkIdx = sb.findResonancePeakIdx(twPts, 2500);
  assert(Math.abs(twPts[pkIdx].freq - 3000) < 100, `Tweeter Fs=3000Hz deve ser encontrado (achado ${twPts[pkIdx].freq})`);

  const bp6Pts = [
    [10, 5], [14, 7], [20, 20], [22, 32], [24, 21], [30, 8], [35, 5],
    [42, 18], [45, 25], [48, 19], [58, 5], [70, 7], [84, 20], [88, 30], [92, 22], [110, 8], [150, 5]
  ].map(([freq, mag]) => ({ freq, mag, phaseDeg: 0 }));
  const aud = sb.auditEnclosureFromZma(bp6Pts, { reOverride: 4.0 });
  assert(aud.valid && aud.multiPeak === true && aud.peakCount === 3, `aud=${JSON.stringify(aud)}`);
});

test('MET-FOR-012 & MET-FOR-013: buildZmaString omite NaN/0 e meta.tempC é preenchido', () => {
  const txt = sb.buildZmaString({
    frequencies: [20, 30],
    G11_InBoxZ: [NaN, 8.5],
    G11_PhaseDeg: [0, 15],
    meta: { boxType: 'bass-reflex', Re: 4 },
  });
  assert(!txt.includes('20.0000\t0.0000'), 'buildZmaString não deve emitir 0.0000 Ohm');
  assert(txt.includes('30.0000\t8.5000'), 'buildZmaString deve emitir pontos finitos');
  assert(Number.isFinite(getState().currentCurves.meta.tempC), 'currentCurves.meta.tempC deve ser finito');
});

console.log(`\nResumo forensic-zma-metrology: ${passed} testes aprovados.`);
if (process.exitCode && process.exitCode !== 0) process.exit(process.exitCode);
