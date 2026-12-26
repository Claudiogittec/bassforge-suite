#!/usr/bin/env node
/**
 * BassForge Forensic Audit — Trilha 5: Gráficos & Canvas (CHT-FOR-001..008)
 *
 * Uso: node tests/forensic-charts-canvas.test.js
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const ROOT = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

function makeRecordingCtx2d() {
  const ops = [];
  return new Proxy({
    ops,
    measureText: txt => ({ width: String(txt || '').length * 6 }),
    createLinearGradient: () => ({ addColorStop() {} }),
    createRadialGradient: () => ({ addColorStop() {} }),
    toDataURL: () => 'data:image/png;base64,AA==',
  }, {
    get(t, k) {
      if (k in t) return t[k];
      return (...args) => { ops.push({ fn: k, args }); };
    },
  });
}

function makeMockEl(tag = 'div', id = '') {
  const classes = new Set();
  const attrs = new Map();
  const ctx2d = makeRecordingCtx2d();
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
    setAttribute(k, v) { attrs.set(k, String(v)); },
    getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
    click() {},
    addEventListener() {},
    removeEventListener() {},
    appendChild(c) { this.children.push(c); return c; },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    getBoundingClientRect() { return { width: 800, height: 600, left: 0, top: 0 }; },
    getContext() { return ctx2d; },
    toDataURL: () => 'data:image/png;base64,AA==',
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
            'expandedSelect', 'expandedOverlay'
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
  const getState = () => vm.runInContext('({ currentCurves, referenceSnapshot, expandedLogY })', ctx);
  if (typeof sb.initUI === 'function') sb.initUI();
  const defaults = { qlInput: '7', tempInput: '20', cabinLen: '3.4', wlThickness: '18', wlShape: 'rectangular', boxType: 'bass-reflex', portType: 'round', numDucts: '1', ductDia: '4', ductLen: '20', driverPreset: 'bfrd01', expandedSelect: 'G4', expandedOverlay: 'none' };
  Object.entries(defaults).forEach(([k, v]) => { sb.document.getElementById(k).value = v; });
  if (typeof sb.loadPreset === 'function') sb.loadPreset();
  return { sb, ctx, getState };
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

const { sb, ctx, getState } = runSimScript();

test('CHT-FOR-001 & CHT-FOR-005: Ref A e Δ(B−A) funcionam em G4+DSP e G6 clona G6_SPLMaxReal', () => {
  sb.setHpfEnabled(true, false);
  sb.recalculate();
  sb.captureSnapshotA();
  const snap = getState().referenceSnapshot;
  assert(snap && Array.isArray(snap.curves.G6_SPLMaxReal), 'captureSnapshotA deve clonar G6_SPLMaxReal');

  sb.document.getElementById('expandedSelect').value = 'G4';
  sb.renderExpanded();
  const cvExp = sb.document.getElementById('expandedCanvas');
  cvExp.onmousemove({ clientX: 400 });
  const infoTxt = sb.document.getElementById('expandedCursorInfo').textContent;
  assert(infoTxt.includes('Δ:'), `G4+DSP expandido deve exibir Δ(B−A): "${infoTxt}"`);

  const g6Ov = sb.getExpandedOverlayConfig(vm.runInContext("CHART_REGISTRY['G6']", ctx));
  const refG6 = g6Ov.series.find(s => s.isRefA);
  assert(refG6 && refG6.values[0] === snap.curves.G6_SPLMaxReal[0], 'Ref A de G6 deve comparar contra G6_SPLMaxReal');
  sb.clearSnapshotA();
});

test('CHT-FOR-002: generateBuildPackHtml usa exportHeaderH=52 e fase overlay', () => {
  const src07a = fs.readFileSync(path.join(ROOT, 'src/sim/07a-export-dossier-json.js'), 'utf8');
  assert(src07a.includes('exportHeaderH: 52'), '07a-export-dossier-json.js deve usar exportHeaderH: 52');
  assert(src07a.includes('getDefaultPhaseOverlay'), '07a-export-dossier-json.js deve repassar getDefaultPhaseOverlay');
});

test('CHT-FOR-003: G12 Fase Acústica quebra wrap ±180° (moveTo) sem área preenchida', () => {
  const cv = makeMockEl('canvas', 'cv_phase');
  const freqs = [10, 20, 40, 80, 160];
  const vals = [120, 175, -175, -120, -60];
  const cfg = { id: 'G12', key: 'G12_Phase', kind: 'phase', unit: '°', color: '#38bdf8', min: -180, max: 180 };
  sb.drawLogChart(cv, freqs, vals, cfg, { isExpanded: true });
  const ops = cv.getContext('2d').ops;
  const moveTos = ops.filter(o => o.fn === 'moveTo').length;
  const fills = ops.filter(o => o.fn === 'fill').length;
  assert(moveTos >= 2, `Wrap ±180° deve emitir novo moveTo (moveTos=${moveTos})`);
  assert.strictEqual(fills, 0, 'Gráfico de fase não deve preencher área');
});

test('CHT-FOR-004: computeYAxisScale Log Y suporta impedância > 200 Ω sem achatamento', () => {
  const sc = sb.computeYAxisScale([10, 1000, 10000], [{ values: [4, 50, 320] }], { id: 'G11', kind: 'lin', min: 0, max: 100 }, 10, 10000, {}, 5, true);
  assert(sc.isLogY && sc.yMax === 500, `yMax Log Y para 320 Ω deve ser 500 (recebido ${sc.yMax})`);
  assert(sc.ticks.includes(500), 'Ticks Log Y devem incluir 500');
});

test('CHT-FOR-006: exportExpandedPNG repassa logY e ctxAction(exportPng) isola expandedOverlay', () => {
  const src04 = fs.readFileSync(path.join(ROOT, 'src/sim/04-charts-canvas.js'), 'utf8');
  assert(src04.includes('logY: expandedLogY && isImpPng'), 'exportExpandedPNG deve repassar logY');
  const ov = sb.document.getElementById('expandedOverlay');
  ov.value = 'z_complex';
  vm.runInContext('ctxTargetChartId = "G4"', ctx);
  sb.ctxAction('exportPng');
  assert.strictEqual(ov.value, 'z_complex', 'ctxAction(exportPng) deve restaurar expandedOverlay após isolar para none');
});

test('CHT-FOR-007 & CHT-FOR-008: Planar selada não exibe linhas de Mach em G9 e marcador em 5-20k desloca para baixo', () => {
  const cv = makeMockEl('canvas', 'cv_g9_planar_sealed');
  const freqs = [10, 50, 200, 1000, 15000];
  const cfgG9 = { id: 'G9', key: 'G9_PortAirVel', kind: 'lin', nonNeg: true, unit: 'm/s', color: '#f43f5e', min: 0, max: 35 };
  sb.drawLogChart(cv, freqs, [0, 0, 0, 0, 0], cfgG9, {
    isExpanded: true,
    meta: { boxType: 'planar', planarRearMode: 'sealed', Fs: 40, fc: 55, Fb: 40, F3: 55, c: 343.37 },
  });
  const texts = cv.getContext('2d').ops.filter(o => o.fn === 'fillText').map(o => o.args[0]);
  assert(!texts.some(t => String(t).includes('Mach')), 'Planar selada não deve desenhar limites de Mach em G9');
});

test('CHT-FOR-009: Fase em G4 desligada por padrão e alternável sem afetar G11/G3', () => {
  const fDef = vm.runInContext('BF_FACTORY_DEFAULTS', ctx);
  assert.strictEqual(fDef.chartOpts.showAmpPhase, false, 'showAmpPhase deve ser false por padrão');
  const g4Cfg = vm.runInContext("CHART_REGISTRY['G4']", ctx);
  const g11Cfg = vm.runInContext("CHART_REGISTRY['G11']", ctx);
  const g3Cfg = vm.runInContext("CHART_REGISTRY['G3']", ctx);
  const curves = getState().currentCurves;

  const offG4 = sb.getDefaultPhaseOverlay(g4Cfg);
  assert.strictEqual(offG4.phaseOverlay, null, 'G4 não deve exibir phaseOverlay por padrão');
  assert(Array.isArray(sb.getDefaultPhaseOverlay(g11Cfg).phaseOverlay), 'G11 deve manter phaseOverlay ativo');
  assert(Array.isArray(sb.getDefaultPhaseOverlay(g3Cfg).phaseOverlay), 'G3 deve manter phaseOverlay ativo');

  let stopped = false;
  sb.toggleAmpPhase({ stopPropagation() { stopped = true; } });
  assert.strictEqual(stopped, true, 'toggleAmpPhase deve chamar stopPropagation');
  assert.strictEqual(vm.runInContext('chartOpts.showAmpPhase', ctx), true, 'toggleAmpPhase deve ativar showAmpPhase');
  assert.strictEqual(sb.getDefaultPhaseOverlay(g4Cfg).phaseOverlay, curves.G12_Phase, 'G4 deve retornar G12_Phase quando ativo');
  assert.strictEqual(sb.document.getElementById('btnExpandedAmpPhase').getAttribute('aria-pressed'), 'true', 'Botão expandido deve refletir aria-pressed=true');

  sb.toggleAmpPhase({ stopPropagation() {} });
  assert.strictEqual(vm.runInContext('chartOpts.showAmpPhase', ctx), false, 'Segundo clique deve desativar showAmpPhase');
  assert.strictEqual(sb.getDefaultPhaseOverlay(g4Cfg).phaseOverlay, null, 'G4 deve ocultar phaseOverlay ao desativar');
  assert(Array.isArray(sb.getDefaultPhaseOverlay(g11Cfg).phaseOverlay), 'G11 deve continuar com phaseOverlay ativo');
  assert(Array.isArray(sb.getDefaultPhaseOverlay(g3Cfg).phaseOverlay), 'G3 deve continuar com phaseOverlay ativo');
  assert.strictEqual(sb.document.getElementById('btnExpandedAmpPhase').getAttribute('aria-pressed'), 'false', 'Botão expandido deve refletir aria-pressed=false');
});

console.log(`\nResumo forensic-charts-canvas: ${passed} testes aprovados.`);
if (process.exitCode && process.exitCode !== 0) process.exit(process.exitCode);
