#!/usr/bin/env node
/**
 * BassForge Forensic Audit — Atmosfera única + Exportadores CAD/CAM (CAD-EXP-001..010)
 *
 * Uso: node tests/forensic-cad-exporters.test.js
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
            'wlPlanarRearMode', 'simNumDrivers', 'wlShape', 'wlMountMode', 'elZCoil', 'tsZnom', 'wl3dMat'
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
  vm.runInNewContext(m[1], sb, { filename: 'index.html' });
  return { sb, els };
}

function makeBasePack(overrides = {}) {
  const base = {
    appVersion: '1.4.0',
    buildId: 'test',
    contractStage: 'v1.4',
    generatedAt: '2026-12-23T00:00:00.000Z',
    driver: { name: 'Driver Teste', nDrivers: 1, dia_in: 12, Fs: 35, Qes: 0.4, Qms: 6, Vas: 80, Sd: 530, Xmax: 10, Pe: 400, Re: 4 },
    dimensions: { t: 18, A: 400, B: 300, C_top: 280, D_bot: 280, F_ext: 436, E_ext: 336, C_ext_top: 316, D_ext_bot: 316, totalAreaM2: 0.9, sheetsEst: 0.3, weightKg: 12 },
    acoustics: {
      boxType: 'bass-reflex', Vb: 40, Vbruto: 45, Vsub: 3, Vduto: 2, Vbracing: 0, Fb: 38,
      SpCm2: 80, lvMm: 180, portOffsetMm: 0, portRouting: 'straight', portRoutePlan: null,
      mountMode: 'normal', bpChambers: null, planarGeom: null, constraints: [],
    },
    baffleHoles: [],
    pieces: [],
    validation: { valid: true, criticalCount: 0, warnCount: 0, issues: [] },
    geometry: {
      material: { name: 'MDF', thickness: 18 },
      envelope: { A: 400, B: 300, C: 280, D: 280, F: 436, E: 336, C_ext: 316, D_ext: 316 },
      parts: [],
      cutouts: [],
      acousticChannels: [],
      manufacturing: {
        sheetLayout: { sheetW: 2750, sheetH: 1830, kerfMm: 3, sheetsCount: 1, utilizationPct: 25, placements: [] },
        cutList: [],
        assemblySequence: [],
      },
      validation: [{ code: 'G01', pass: true }],
    },
  };
  return Object.assign(base, overrides);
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

const { sb } = runSimScript();

test('ATMO-01: getProjectAtmosphere(0) preserva 0 °C sem cair no fallback 20 °C', () => {
  const a0 = sb.getProjectAtmosphere(0);
  assert.strictEqual(a0.tempC, 0);
  assert(Math.abs(a0.c - 331.45) < 0.05, `c(0°C) inesperado: ${a0.c}`);
  assert(Math.abs(a0.rho - 1.294) < 0.01, `rho(0°C) inesperado: ${a0.rho}`);

  sb.document.getElementById('tempInput').value = '0';
  const aDom = sb.getProjectAtmosphere();
  assert.strictEqual(aDom.tempC, 0);

  const aBad = sb.getProjectAtmosphere(-300);
  assert.strictEqual(aBad.tempC, 20);
});

test('ATMO-02: buildProjectPayload e buildPackHtmlString registram T, c e rho', () => {
  sb.document.getElementById('tempInput').value = '0';
  const payload = sb.buildProjectPayload();
  assert(payload.atmosphere && payload.atmosphere.tempC === 0, 'payload.atmosphere deve registrar tempC=0');
  const html = sb.buildPackHtmlString(makeBasePack(), [], '', '', '');
  assert(html.includes('T = 0.0 °C') && html.includes('331.45 m/s') && html.includes('1.294 kg/m³'), 'Dossiê A4 deve exibir T, c e rho');
  sb.document.getElementById('tempInput').value = '20';
});

test('CAD-EXP-001: P_SIDES leftTopExtend reflete em cutList, DXF 3D e OBJ', () => {
  const part = {
    id: 'P_SIDES', name: 'Lateral', kind: 'mdf', qty: 2, thickness: 18,
    origin: [0, 18, 18], size: [18, 300, 298], cutSize: { w: 318, h: 298, bevelDeg: 0 },
    explodeDir: [-1, 0, 0], explodeDist: 0, leftTopExtend: true,
    asymmetricCut: [
      { name: 'Lateral Esquerda', qty: 1, w: 318, h: 298, t: 18, cutSize: { w: 318, h: 298, bevelDeg: 0 } },
      { name: 'Lateral Direita', qty: 1, w: 300, h: 298, t: 18, cutSize: { w: 300, h: 298, bevelDeg: 0 } },
    ],
  };
  const exp = sb.bfExpandPartCuts(part);
  assert.strictEqual(exp.length, 2);
  assert.strictEqual(exp[0].cutSize.w, 318);
  assert.strictEqual(exp[1].cutSize.w, 300);

  const pack = makeBasePack();
  pack.geometry.parts = [part];
  const dxf3d = sb.buildPgs3dDxfString(pack, 0);
  const obj = sb.buildPgsObjString(pack, 0);
  assert(dxf3d.includes('336.00'), 'DXF 3D P_SIDES esquerdo deve alcançar y=18+300+18=336');
  assert(obj.includes('v 0.00 336.00'), 'OBJ P_SIDE_LEFT deve alcançar y=336.00');
});

test('CAD-EXP-002: buildFreeCadMacroString escapa barras invertidas e triple-quotes na docstring', () => {
  const pack = makeBasePack({ driver: { name: 'C:\\Temp\\Box """test"""', nDrivers: 1, dia_in: 12 } });
  const macro = sb.buildFreeCadMacroString(pack, 0);
  assert(macro.includes('C:\\\\Temp\\\\Box'), 'Backslash deve ser escapado na docstring Python');
  const docParts = macro.split('"""');
  assert.strictEqual(docParts.length, 3, 'Docstring Python deve abrir e fechar exatamente uma vez');
});

test('CAD-EXP-003: Planar Horn round ancora duto no baffle recuado e desenha na vista lateral 2D', () => {
  const pack = makeBasePack({
    dimensions: { t: 18, A: 400, B: 300, C_top: 320, D_bot: 320, F_ext: 436, E_ext: 336, C_ext_top: 356, D_ext_bot: 356, totalAreaM2: 1, sheetsEst: 0.4, weightKg: 14 },
    acoustics: {
      boxType: 'planar', Vb: 40, Vbruto: 45, Vsub: 3, Vduto: 1, Vbracing: 0, Fb: 45,
      SpCm2: 50, lvMm: 120, portOffsetMm: 0, portRouting: 'straight', portRoutePlan: null,
      mountMode: 'normal', bpChambers: null,
      planarGeom: { style: 'square', rearMode: 'vented', ventTopology: 'round', C_chamber: 180, recuoG: 140, CG: 320, C4: 80, Z_leg: 0 },
      constraints: [],
    },
  });
  pack.geometry.envelope = { A: 400, B: 300, C: 320, D: 180, F: 436, E: 336, C_ext: 356, D_ext: 356 };
  pack.geometry.cutouts = [{ kind: 'port', shape: 'round', partId: 'P_FRONT_BAFFLE', xInt: 80, yInt: 60, dia: 75, lvMm: 120 }];
  pack.geometry.parts = [{ id: 'P_PORT', name: 'Duto', kind: 'port', area: 0, qty: 1, thickness: 2, origin: [50, 50, 96], size: [75, 75, 120], cutSize: { w: 75, h: 120, bevelDeg: 0 }, explodeDir: [0, 0, 1], explodeDist: 0 }];

  const dxf2d = sb.buildPgsDxfString(pack);
  const dxf3d = sb.buildPgs3dDxfString(pack, 0);
  const obj = sb.buildPgsObjString(pack, 0);
  const fc = sb.buildFreeCadMacroString(pack, 0);

  assert(dxf2d.includes('DUTO PLANAR Lv=120 mm'), 'DXF 2D deve desenhar duto Planar round na vista lateral');
  assert(dxf3d.includes('\n96.00\r\n') && dxf3d.includes('\n216.00\r\n'), 'DXF 3D deve ancorar duto Planar em z=96..216 (t+D+t)');
  assert(obj.includes(' 96.00\n') || obj.includes(' 96.00\r\n') || obj.includes(' 96.00 '), 'OBJ deve ancorar duto Planar em z=96');
  assert(fc.includes('z_port_face = (t + D + t)'), 'FreeCAD deve usar z_port_face = t + D + t para Planar round');
});

test('CAD-EXP-004: P_PLANAR_CHAMFER extruda até D_ext + ez em DXF 3D e OBJ', () => {
  const pack = makeBasePack({
    acoustics: {
      boxType: 'planar', Vb: 40, Vbruto: 45, Vsub: 3, Vduto: 1, Vbracing: 0, Fb: 45,
      SpCm2: 50, lvMm: 0, portOffsetMm: 0, portRouting: 'straight', portRoutePlan: null,
      mountMode: 'normal', bpChambers: null,
      planarGeom: { style: 'triangle', rearMode: 'vented', ventTopology: 'corner4', C_chamber: 180, recuoG: 140, CG: 320, C4: 0, Z_leg: 70 },
      constraints: [],
    },
  });
  pack.geometry.envelope = { A: 400, B: 300, C: 320, D: 180, F: 436, E: 336, C_ext: 356, D_ext: 356 };
  pack.geometry.parts = [{ id: 'P_PLANAR_CHAMFER', name: 'Chanfro', kind: 'divider', qty: 4, thickness: 18, origin: [18, 18, 216], size: [70, 70, 122], cutSize: { w: 99, h: 140, bevelDeg: 45 }, explodeDir: [0, 0, 1], explodeDist: 0 }];
  const dxf3d = sb.buildPgs3dDxfString(pack, 0);
  const obj = sb.buildPgsObjString(pack, 0);
  assert(dxf3d.includes('356.00'), 'DXF 3D P_PLANAR_CHAMFER deve alcançar D_ext=356');
  assert(obj.includes('356.00'), 'OBJ P_PLANAR_CHAMFER deve alcançar D_ext=356');
});

test('CAD-EXP-005: P_WHEEL_ARCH emite caixas esquerda e direita em DXF 3D e OBJ', () => {
  const pack = makeBasePack();
  pack.geometry.parts = [{ id: 'P_WHEEL_ARCH', name: 'Caixa Roda', kind: 'mdf', qty: 2, thickness: 18, origin: [18, 18, 18], size: [80, 110, 280], cutSize: { w: 80, h: 280, bevelDeg: 0 }, explodeDir: [0, 0, 0], explodeDist: 0 }];
  const dxf3d = sb.buildPgs3dDxfString(pack, 0);
  const obj = sb.buildPgsObjString(pack, 0);
  assert(obj.includes('o P_WHEEL_ARCH_L') && obj.includes('o P_WHEEL_ARCH_R'), 'OBJ deve emitir P_WHEEL_ARCH_L e P_WHEEL_ARCH_R');
  assert(dxf3d.includes('338.00') && dxf3d.includes('418.00'), 'DXF 3D deve emitir P_WHEEL_ARCH direito em x=338..418');
});

test('CAD-EXP-006: FreeCAD usa A*0.22 no recorte TB e oz+dz no travamento CROSS', () => {
  const fc = sb.buildFreeCadMacroString(makeBasePack(), 0);
  assert(fc.includes('A * 0.22') && !fc.includes('A * 0.14'), 'FreeCAD deve usar A * 0.22 em tbx0');
  assert(fc.includes('make_window_brace(ox, oy, z_rb, z_rt, oz + dz'), 'FreeCAD P_BRACE_CROSS deve usar oz + dz');
});

test('CAD-EXP-007: Trapezoidal alinha Z por zRt em bpTopRound, P_PORT_SERIES e side_firing', () => {
  const pack = makeBasePack({
    dimensions: { t: 18, A: 400, B: 300, C_top: 200, D_bot: 300, F_ext: 436, E_ext: 336, C_ext_top: 236, D_ext_bot: 336, totalAreaM2: 1, sheetsEst: 0.4, weightKg: 14 },
    acoustics: {
      boxType: 'bass-reflex', Vb: 40, Vbruto: 45, Vsub: 3, Vduto: 1, Vbracing: 0, Fb: 38,
      SpCm2: 50, lvMm: 100, portOffsetMm: 0, portRouting: 'side_firing', portRoutePlan: null,
      mountMode: 'normal', bpChambers: null, planarGeom: null, constraints: [],
    },
  });
  pack.geometry.envelope = { A: 400, B: 300, C: 200, D: 300, F: 436, E: 336, C_ext: 236, D_ext: 336 };
  // zRt = 336 - 236 + 18 = 118. Com xInt = 40, z centro = 118 + 40 = 158 (não 18 + 40 = 58!)
  pack.geometry.cutouts = [{ kind: 'port', shape: 'round', partId: 'P_SIDES', panel: 'lateral_dir', xInt: 40, yInt: 60, dia: 75, lvMm: 100 }];
  pack.geometry.parts = [{ id: 'P_PORT', name: 'Duto', kind: 'port', area: 0, sideFiring: true, qty: 1, thickness: 2, origin: [318, 50, 120], size: [100, 75, 75], cutSize: { w: 75, h: 100, bevelDeg: 0 }, explodeDir: [1, 0, 0], explodeDist: 0 }];
  const obj = sb.buildPgsObjString(pack, 0);
  const dxf3d = sb.buildPgs3dDxfString(pack, 0);
  assert(obj.includes(' 158.00') || dxf3d.includes(' 158.00'), 'Trapezoidal side_firing deve usar zRt+xInt=158');
});

test('CAD-EXP-008: BP dualDiv separa divisórias no DXF 2D e emite furações internas em DXF 3D e OBJ', () => {
  const pack = makeBasePack({
    acoustics: {
      boxType: 'bp6', Vb: 40, Vbruto: 50, Vsub: 4, Vduto: 2, Vbracing: 0, Fb: 60,
      SpCm2: 80, lvMm: 120, portOffsetMm: 0, portRouting: 'straight', portRoutePlan: null,
      mountMode: 'normal',
      bpChambers: { isBp: true, dualDiv: true, A_rear_side: 120, A_front: 124, topPanel: { panels: [{ x: 0, w: 436 }], reduced: false, w: 436 } },
      planarGeom: null, constraints: [],
    },
    baffleHoles: [
      { kind: 'driver', shape: 'round', panel: 'divisoria_1', xExt: 150, yExt: 168, dia: 230, flangeDia: 260, label: 'Driver 1' },
      { kind: 'driver', shape: 'round', panel: 'divisoria_2', xExt: 150, yExt: 168, dia: 230, flangeDia: 260, label: 'Driver 2' },
      { kind: 'port', shape: 'round', panel: 'topo', xExt: 218, yExt: 140, dia: 100, lvMm: 120, label: 'Duto Topo' },
    ],
  });
  pack.geometry.parts = [
    { id: 'P_BP_DIVIDER_1', name: 'Div 1', kind: 'divider', qty: 1, thickness: 18, origin: [138, 18, 18], size: [18, 300, 280], cutSize: { w: 300, h: 280, bevelDeg: 0 }, explodeDir: [0, 0, 0], explodeDist: 0 },
    { id: 'P_BP_DIVIDER_2', name: 'Div 2', kind: 'divider', qty: 1, thickness: 18, origin: [280, 18, 18], size: [18, 300, 280], cutSize: { w: 300, h: 280, bevelDeg: 0 }, explodeDir: [0, 0, 0], explodeDist: 0 },
    { id: 'P_TOP', name: 'Tampo', kind: 'mdf', qty: 1, thickness: 18, origin: [0, 318, 0], size: [436, 18, 316], cutSize: { w: 436, h: 316, bevelDeg: 0 }, explodeDir: [0, 1, 0], explodeDist: 0 },
  ];
  pack.geometry.cutouts = [
    { kind: 'driver', shape: 'round', partId: 'P_BP_DIVIDER_1', xInt: 140, yInt: 150, dia: 230, flangeDia: 260 },
    { kind: 'driver', shape: 'round', partId: 'P_BP_DIVIDER_2', xInt: 140, yInt: 150, dia: 230, flangeDia: 260 },
    { kind: 'port', shape: 'round', partId: 'P_TOP', xInt: 200, yInt: 122, dia: 100 },
  ];
  const dxf2d = sb.buildPgsDxfString(pack);
  const dxf3d = sb.buildPgs3dDxfString(pack, 0);
  const obj = sb.buildPgsObjString(pack, 0);
  assert(dxf2d.includes('DIVISORIA 1 BP') && dxf2d.includes('DIVISORIA 2 BP'), 'DXF 2D deve separar DIVISORIA 1 e 2');
  assert(dxf3d.includes('FURACAO_3D'), 'DXF 3D deve emitir FURACAO_3D para divisória/tampo');
  assert(obj.includes('o RING_DIV_P_BP_DIVIDER_1_1') && obj.includes('o RING_TOP_PORT_1'), 'OBJ deve emitir aros internos e do tampo');
});

test('CAD-EXP-009: bfResolveSlotL2Part horizontal com 2 drivers e hasCenterDiv emite splitByCenterDiv', () => {
  const res = sb.bfResolveSlotL2Part(
    { slotOrient: 'horizontal', hasCenterDiv: true, portRoutePlan: { l1Mm: 160, l2Mm: 60 } },
    { qty: 2, w: 191, h: 60, t: 18 },
    { baffleHoles: [{ kind: 'port', shape: 'slot', h: 45, xInt: 100 }] },
    18, 436, 336, 400, 300, 316, 0
  );
  assert(res.extraMeta && res.extraMeta.splitByCenterDiv, 'splitByCenterDiv deve ser definido para 2× drivers com hasCenterDiv');
  assert.strictEqual(res.extraMeta.splitByCenterDiv.xLeft, 18);
  assert.strictEqual(res.extraMeta.splitByCenterDiv.xRight, 227);
});

test('CAD-EXP-010: DXF R12 remove travessão UTF-8 em 999 e tolera campos NaN sem crash', () => {
  const pack = makeBasePack();
  pack.geometry.manufacturing.sheetLayout.placements = [{ sheetIdx: 0, x: 10, y: 10, w: NaN, h: 100, name: 'Peça', rotated: false }];
  pack.baffleHoles = [{ kind: 'port', shape: 'round', panel: 'frontal', xExt: 100, yExt: 100, dia: NaN, label: 'Duto' }];
  const dxf2d = sb.buildPgsDxfString(pack);
  const dxf3d = sb.buildPgs3dDxfString(pack, 0);
  const line999_2d = dxf2d.split(/\r?\n/)[1] || '';
  const line999_3d = dxf3d.split(/\r?\n/)[1] || '';
  assert(!line999_2d.includes('—') && !line999_3d.includes('—'), 'Comentários 999 DXF devem ser ASCII puro');
  assert(dxf2d.includes('0x100mm'), 'NaN deve ser formatado com segurança como 0');
});

console.log(`\nResumo forensic-cad-exporters: ${passed} testes aprovados.`);
if (process.exitCode && process.exitCode !== 0) process.exit(process.exitCode);
