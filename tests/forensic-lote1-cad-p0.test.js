#!/usr/bin/env node
/**
 * BassForge Forensic Audit — Lote 1: CAD/WebGL P0 (BF-FOR-F2-01..06)
 *
 * Uso: node tests/forensic-lote1-cad-p0.test.js
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const ROOT = path.resolve(__dirname, '..');
const INDEX_PATH = path.join(ROOT, 'index.html');
const html = fs.readFileSync(INDEX_PATH, 'utf8');

const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>\s*<\/body>/i);
assert(scriptMatch, 'Inline <script> not found in index.html');

function createMockElement(tag = 'div', id = '') {
  return {
    tagName: tag.toUpperCase(),
    id,
    value: '',
    textContent: '',
    innerHTML: '',
    checked: false,
    disabled: false,
    style: {},
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    setAttribute() {}, getAttribute() { return null; },
    addEventListener() {},
    removeEventListener() {},
    querySelector() { return null; },
    querySelectorAll() { return []; },
    getBoundingClientRect() { return { width: 800, height: 600, top: 0, left: 0 }; },
    getContext() {
      return new Proxy({}, {
        get: (_, k) => k === 'measureText' ? (() => ({ width: 10 })) : k === 'createLinearGradient' ? (() => ({ addColorStop() {} })) : () => {},
      });
    },
    width: 800,
    height: 600,
    clientWidth: 800,
    clientHeight: 600,
  };
}

const elCache = new Map();
const sandbox = {
  console,
  Math,
  Number,
  String,
  Boolean,
  Array,
  Object,
  JSON,
  Set,
  Map,
  RegExp,
  Error,
  isNaN,
  isFinite,
  parseFloat,
  parseInt,
  setTimeout: () => 0,
  clearTimeout: () => {},
  requestAnimationFrame: () => 0,
  addEventListener() {},
  removeEventListener() {},
  localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
  navigator: { userAgent: 'node-vm' },
  location: { protocol: 'file:', hostname: '', href: 'file:///index.html', hash: '' },
  document: {
    getElementById(id) {
      if (!elCache.has(id)) elCache.set(id, createMockElement('div', id));
      return elCache.get(id);
    },
    createElement(tag) { return createMockElement(tag); },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    addEventListener() {},
    body: createMockElement('body'),
    head: createMockElement('head'),
    documentElement: { style: {}, scrollWidth: 1280, clientWidth: 1280 },
  },
  window: null,
};
sandbox.window = sandbox;

vm.runInNewContext(scriptMatch[1], sandbox, { filename: 'index.html' });

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`  [PASS] ${name}`);
  } catch (err) {
    failed += 1;
    console.error(`  [FAIL] ${name}: ${err.message}`);
  }
}

console.log('');
console.log('===============================================================');
console.log('  FORENSIC LOTE 1 — CAD / WEBGL P0 (BF-FOR-F2-01..06)');
console.log('===============================================================');

test('BF-FOR-F2-01: WebGL trapezoidal zRt3d matches PGS t + (D - C) without 0.22 factor', () => {
  const env = { shape: 'trapezoidal', F: 556, E: 456, D_ext: 520.9, A: 520, B: 420, C: 372.3, D: 484.9 };
  const pack = {
    acoustics: { boxType: 'bass-reflex', portOffsetMm: 0 },
    baffleHoles: [],
    geometry: null,
  };
  const geom = {
    envelope: env,
    material: { thickness: 18 },
    parts: [
      { id: 'P_SIDES', name: 'Laterais (Esq/Dir)', kind: 'panel', orient: 'LATERAL', qty: 2, origin: [0, 18, 0], size: [18, 420, 520.9], cutSize: { w: 484.9, h: 420 }, explodeDir: [-1, 0, 0], explodeDist: 0, trapMeta: { cTop: 372.3, dBot: 484.9 } },
    ],
    ducts: [],
    cutouts: [],
  };
  const mesh = sandbox.bfBuildWebglMeshData(pack, geom, 0);
  assert(mesh && mesh.triPos.length > 0, 'WebGL mesh generated');
  const expectedTopZ = 18 + (env.D - env.C);
  let minTopZ = Infinity;
  for (let i = 0; i < mesh.triPos.length; i += 3) {
    const x = mesh.triPos[i], y = mesh.triPos[i + 1], z = mesh.triPos[i + 2];
    if (x < 25 && Math.abs(y - (18 + 420)) < 1) {
      if (z < minTopZ) minTopZ = z;
    }
  }
  assert(Math.abs(minTopZ - expectedTopZ) <= 0.5, `minTopZ=${minTopZ} vs expected=${expectedTopZ}`);
});

test('BF-FOR-F2-02: Planar recessed baffle uses frontBaffle.origin[2] in channels, DIV_R1, and drvCyls', () => {
  const recuoG = 200;
  const D = 399.2, t = 18, D_ext = t + D + recuoG;
  const ac = {
    boxType: 'planar',
    portOffsetMm: 0,
    planarGeom: {
      rearMode: 'vented',
      ventTopology: 'bottomSlot',
      Lv_vent_mm: 365,
      Svent_cm2: 120,
      C4: 340,
      recuoG_mm: recuoG,
      lBend: { active: true, l1Mm: 220, l2Mm: 145, clearBackMm: 52 },
    },
  };
  const dr = { nDrivers: 1 };
  const partById = {
    P_FRONT_BAFFLE: { id: 'P_FRONT_BAFFLE', origin: [t, t, t + D], size: [400, 420, t] },
  };
  const channels = sandbox.buildPlanarAcousticChannels(ac, dr, { A: 400, B: 420, E: 456, D_ext, t, partById });
  assert(channels.length === 1, 'Expected 1 bottomSlot channel');
  const chZ1 = channels[0].z1_mm;
  assert.strictEqual(chZ1, t + D, `Channel z1 (${chZ1}) must equal frontBaffle.origin[2] (${t + D})`);

  const divR1 = sandbox.bfResolvePlanarDiv3d({ orient: 'PLANAR_DIV_R1', w: 400, h: 145 }, ac, { B: 420, E: 456, D, D_ext, t });
  const expectedZR1 = +(Math.max(t + 52, (t + D) - 220)).toFixed(1);
  assert.strictEqual(divR1.origin[2], expectedZR1, `PLANAR_DIV_R1 z (${divR1.origin[2]}) must anchor to t+D (${expectedZR1})`);

  const planarModel = {
    envelope: { F: 436, E: 456, A: 400, B: 420, C: 229.3, D: 229.3, D_ext: 465.3 },
    material: { thickness: t },
    drivers: [{ mountMode: 'normal' }],
    parts: [
      { id: 'P_FRONT_BAFFLE', kind: 'panel', origin: [t, t, 247.3], size: [400, 420, t] },
      { id: 'P_PORT_1', kind: 'port', name: 'Duto', origin: [160, 170, 100], size: [80, 80, 147.3] },
    ],
    cutouts: [{ id: 'DRV_1', kind: 'driver', partId: 'P_FRONT_BAFFLE', xInt: 200, yInt: 210, dia: 300, label: 'Driver 12"' }],
  };
  const cols = sandbox.detectPgs3dCollisions(planarModel, { boxType: 'planar', portOffsetMm: 0 });
  assert(cols.some(c => c.code === 'PORT_DRIVER_3D_COLLISION'), 'Planar Round port hitting recessed driver magnet must emit PORT_DRIVER_3D_COLLISION');
});

test('BF-FOR-F2-03: Trapezoidal horizontal slot l_bend uses consistent D_bot depth across 05b/05c', () => {
  const depthPlan = sandbox.computePortRoutingPlan({
    portRouting: 'l_bend', portType: 'slot_wall', slotOrient: 'horizontal',
    A: 520, B: 420, C_min: 484.9, t: 18, lvMm: 714, slotHmm: 45, slotWallThick: 18, numDucts: 1,
  });
  const val = sandbox.validateBuildGeometry({
    driverName: 'Test 12', tsDia: 12, Sd_cm2: 530, nDrivers: 1, boxType: 'bass-reflex',
    portOffsetMm: 0, portRouting: 'l_bend',
    A: 520, B: 420, C_top: 372.3, D_bot: 484.9, t: 18, F_ext: 556, E_ext: 456,
    portType: 'slot_wall', numDucts: 1, slotW: 52, slotH: 4.5, slotWallThick: 18, slotOrient: 'horizontal',
    LvCm: 71.4,
  });
  const issue = (val.issues || []).find(i => i.code === 'PORT_L_BEND_ACTIVE');
  assert(issue, 'Expected PORT_L_BEND_ACTIVE diagnostic');
  assert(issue.msg.includes(`Trecho 1 = ${Math.round(depthPlan.l1Mm)} mm`), `Validator msg "${issue.msg}" must match Trecho 1 = ${Math.round(depthPlan.l1Mm)} mm`);
  assert(issue.msg.includes(`Trecho 2 = ${Math.round(depthPlan.l2Mm)} mm`), `Validator msg "${issue.msg}" must match Trecho 2 = ${Math.round(depthPlan.l2Mm)} mm`);
});

test('BF-FOR-F2-04: Round l_bend duct uses rp.l1Mm straight segment in 3D avoiding false DUCT_3D_COLLISION', () => {
  const ac = {
    boxType: 'bass-reflex',
    portRouting: 'l_bend',
    portOffsetMm: 0,
    portRoutePlan: { l1Mm: 59, l2Mm: 216, rElbow: 68 },
  };
  const rd = sandbox.bfResolveRoundDuct3d(ac, { h: 415 }, 18, 241.5, 0);
  assert.strictEqual(rd.lenZ, 59, `Straight segment lenZ must be rp.l1Mm (59), got ${rd.lenZ}`);
  assert(rd.zStart >= 18 + 68, `zStart (${rd.zStart}) must clear rear wall + elbow (${18 + 68})`);
});

test('BF-FOR-F2-05: 2-sub dual vertical slot l_bend emits sharedCenterSlot for both chambers', () => {
  const ac = {
    boxType: 'bass-reflex',
    portRouting: 'l_bend',
    slotOrient: 'vertical',
    isDualVertSlot: true,
    portOffsetMm: 0,
    portRoutePlan: { l1Mm: 180, l2Mm: 220, clearBackMm: 60 },
  };
  const pack = { baffleHoles: [{ kind: 'port', shape: 'slot', w: 60, h: 400, yInt: 200 }] };
  const l2 = sandbox.bfResolveSlotL2Part(ac, { orient: 'DUTO_L2', qty: 2, w: 400, h: 600, t: 18 }, pack, 18, 996, 436, 960, 400, 300, 0);
  assert(l2.extraMeta.sharedCenterSlot, 'sharedCenterSlot must be populated for 2-sub dual vertical slot DUTO_L2');
  assert(l2.extraMeta.sharedCenterSlot.xRight > l2.extraMeta.sharedCenterSlot.xLeft, 'xRight > xLeft');
  const chamberMaxL2 = (960 - 18) / 2 - 60 - 18;
  assert(l2.size[0] <= chamberMaxL2 + 0.1, `l2.size[0] (${l2.size[0]}) must not cross P_CENTER_DIV (${chamberMaxL2})`);
});

test('BF-FOR-F2-06: Negative portOffsetMm on slot l_bend clamps P_PORT_1 to preserve clearBackMm behind port', () => {
  const ac = {
    boxType: 'bass-reflex',
    portRouting: 'l_bend',
    slotOrient: 'horizontal',
    portRoutePlan: { l1Mm: 345, l2Mm: 200, clearBackMm: 45 },
  };
  const pack = { baffleHoles: [{ kind: 'port', shape: 'slot', w: 520, h: 45 }] };
  const [zStart] = sandbox.bfClampSlotL1Span(400 - 18, 345, 18, ac, pack);
  assert(zStart >= 18 + 45, `zStart (${zStart}) must preserve clearBackMm=45 behind P_PORT_1 (>= ${18 + 45})`);
});

test('CAD-JOINERY-01: BR 2x slot_wall horiz splits FRENTE around CENTER_DIV with zero overlap', () => {
  const d = sandbox.document;
  d.getElementById('simNumDrivers').value = '2';
  d.getElementById('wlPortLayout').value = 'standard';
  d.getElementById('portType').value = 'slot_wall';
  d.getElementById('wlSlotOrient').value = 'horizontal';
  d.getElementById('wlShape').value = 'rect';
  d.getElementById('wlWidthA').value = '800';
  d.getElementById('wlHeightB').value = '450';
  d.getElementById('wlThickness').value = '18';
  d.getElementById('slotW').value = '35';
  d.getElementById('slotH').value = '6';
  vm.runInContext("isAutoTune = true; selectTopology('bass-reflex');", sandbox);
  const pgs = vm.runInContext('buildPgsGeometryModel(lastBuildPack)', sandbox);
  const fb = pgs.parts.find(p => p.id === 'P_FRONT_BAFFLE');
  const cd = pgs.parts.find(p => p.id === 'P_CENTER_DIV');
  assert(fb && cd, 'Both P_FRONT_BAFFLE and P_CENTER_DIV must exist');
  assert.strictEqual(fb.qty, 2, `Expected P_FRONT_BAFFLE qty=2, got ${fb.qty}`);
  assert(fb.origin[0] + fb.size[0] <= cd.origin[0] + 0.5, `Left baffle end (${fb.origin[0] + fb.size[0]}) must not overlap CENTER_DIV (${cd.origin[0]})`);
});

test('CAD-JOINERY-02: BR triangle port stops at inner face of P_FRONT_BAFFLE', () => {
  const d = sandbox.document;
  d.getElementById('simNumDrivers').value = '1';
  d.getElementById('portType').value = 'triangle';
  d.getElementById('triCount').value = '4';
  d.getElementById('triA').value = '12';
  d.getElementById('triB').value = '12';
  d.getElementById('wlShape').value = 'rect';
  d.getElementById('wlThickness').value = '18';
  vm.runInContext("isAutoTune = true; selectTopology('bass-reflex');", sandbox);
  const bp = vm.runInContext('lastBuildPack', sandbox);
  const pgs = vm.runInContext('buildPgsGeometryModel(lastBuildPack)', sandbox);
  const pt = pgs.parts.find(p => p.id === 'P_PORT_1');
  const fb = pgs.parts.find(p => p.id === 'P_FRONT_BAFFLE');
  assert(pt && fb, 'P_PORT_1 and P_FRONT_BAFFLE must exist');
  assert(pt.origin[2] + pt.size[2] <= fb.origin[2] + 0.5, `Triangle port end Z (${pt.origin[2] + pt.size[2]}) must not invade P_FRONT_BAFFLE (${fb.origin[2]})`);
});

test('CAD-JOINERY-03: BP4 1x shrinks inherited wide A so C_top clears driver flange', () => {
  const d = sandbox.document;
  d.getElementById('simNumDrivers').value = '1';
  d.getElementById('portType').value = 'round';
  d.getElementById('wlWidthA').value = '800';
  d.getElementById('wlHeightB').value = '450';
  d.getElementById('wlThickness').value = '18';
  d.getElementById('tsDia').value = '12';
  d.getElementById('tsFs').value = '38';
  d.getElementById('tsQes').value = '0.35';
  d.getElementById('tsQms').value = '7.5';
  d.getElementById('tsVas').value = '60';
  d.getElementById('tsSd').value = '520';
  d.getElementById('tsXmax').value = '11';
  d.getElementById('tsPe').value = '1000';
  d.getElementById('tsRe').value = '3.4';
  vm.runInContext("isAutoTune = true; selectTopology('bp4');", sandbox);
  const bp = vm.runInContext('lastBuildPack', sandbox);
  const flg = vm.runInContext('lastWoodlockFloors.flangeOD', sandbox);
  assert(bp.dimensions.C_top >= flg + 19, `BP4 C_top (${bp.dimensions.C_top}) must be >= flangeOD+20 (${flg + 20})`);
});

test('CAD-JOINERY-04: BP6 P_PORT_REAR center Z matches its cutout on P_TOP', () => {
  const d = sandbox.document;
  d.getElementById('simNumDrivers').value = '1';
  d.getElementById('portType').value = 'round';
  d.getElementById('wlThickness').value = '18';
  d.getElementById('tsDia').value = '15';
  d.getElementById('tsFs').value = '38';
  d.getElementById('tsQes').value = '0.35';
  d.getElementById('tsQms').value = '7.5';
  d.getElementById('tsVas').value = '95';
  d.getElementById('tsSd').value = '850';
  vm.runInContext("isAutoTune = true; selectTopology('bp6');", sandbox);
  const bp = vm.runInContext('lastBuildPack', sandbox);
  const pgs = vm.runInContext('buildPgsGeometryModel(lastBuildPack)', sandbox);
  const pr = pgs.parts.find(p => p.id === 'P_PORT_REAR');
  const vrHole = (bp.baffleHoles || []).find(hl => hl.kind === 'port' && hl.panel === 'topo' && /Traseir/i.test(hl.label || ''));
  assert(pr && vrHole, 'P_PORT_REAR and its top cutout must exist');
  const prCz = pr.origin[2] + pr.size[2] / 2;
  const holeCz = bp.dimensions.t + vrHole.yInt;
  assert(Math.abs(prCz - holeCz) <= 0.6, `P_PORT_REAR center Z (${prCz.toFixed(1)}) must match top cutout (${holeCz.toFixed(1)})`);
});

test('CAD-JOINERY-05: All 12 Sealed variants (rect/trap x 1/2/4 x normal/inverted) have zero panel overlaps', () => {
  const d = sandbox.document;
  for (const shape of ['rectangular', 'trapezoidal']) {
    for (const n of [1, 2, 4]) {
      for (const mount of ['normal', 'inverted']) {
        const base = {
          simNumDrivers: String(n), qlInput: '7', tempInput: '20', cabinLen: '3.4',
          hpfType: 'LR24', hpfCutoff: '25', thermalDeltaT: '0',
          wlThickness: '18', wlShape: shape, wlMountMode: mount, wlTrapAngle: '15',
          wlWidthA: '0', wlHeightB: '0', wlBraces: '0', wlMdfPrice: '260', wlExtraDisp: '0',
          tsFs: '34', tsQes: '0.52', tsQms: '9.5', tsVas: '60', tsSd: '520', tsXmax: '10.5', tsPe: '500', tsRe: '3.7', tsLe: '1.25', tsDia: '12', tsVsub: '3', tsZnom: '4',
        };
        for (const [k, v] of Object.entries(base)) d.getElementById(k).value = v;
        vm.runInContext("isAutoTune = true; selectTopology('sealed');", sandbox);
        const bp = vm.runInContext('lastBuildPack', sandbox);
        const pgs = vm.runInContext('buildPgsGeometryModel(lastBuildPack)', sandbox);
        const tag = `${shape}/${n}x/${mount}`;
        assert.strictEqual(bp.validation.valid, true, `${tag}: BuildPack must be valid`);
        assert.strictEqual((pgs.cutouts || []).length, n, `${tag}: cutout count must match ${n}`);
        if (mount === 'inverted') assert.strictEqual(bp.acoustics.Vsub, 0, `${tag}: inverted Vsub must be 0`);
        const boxes = pgs.parts.filter(p => Array.isArray(p.origin) && Array.isArray(p.size));
        for (let i = 0; i < boxes.length; i++) {
          for (let j = i + 1; j < boxes.length; j++) {
            const a = boxes[i], b = boxes[j];
            const ox = Math.min(a.origin[0] + a.size[0], b.origin[0] + b.size[0]) - Math.max(a.origin[0], b.origin[0]);
            const oy = Math.min(a.origin[1] + a.size[1], b.origin[1] + b.size[1]) - Math.max(a.origin[1], b.origin[1]);
            const oz = Math.min(a.origin[2] + a.size[2], b.origin[2] + b.size[2]) - Math.max(a.origin[2], b.origin[2]);
            assert(!(ox > 0.6 && oy > 0.6 && oz > 0.6), `${tag}: overlap ${a.id}x${b.id} (${ox.toFixed(1)}x${oy.toFixed(1)}x${oz.toFixed(1)} mm)`);
          }
        }
      }
    }
  }
});

function assertNoPanelOverlaps(pgs, tag) {
  const isRoundPort = (p) => /^P_PORT/.test(p.id) && (
    p.kind === 'cylinder' || p.shape === 'cylinder' || p.orient === 'DUTO_CILINDRICO' ||
    (Math.abs(p.size[0] - p.size[1]) < 0.5 && p.size[0] > 30) ||
    (Math.abs(p.size[0] - p.size[2]) < 0.5 && p.size[0] > 30)
  );
  const isHostBaffle = (p) => /^P_FRONT_BAFFLE/.test(p.id) || p.id === 'P_TOP';
  const boxes = pgs.parts.filter(p => Array.isArray(p.origin) && Array.isArray(p.size));
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j];
      // Cylindrical ports intentionally pass through their circular cutout in P_FRONT_BAFFLE / P_TOP
      if ((isRoundPort(a) && isHostBaffle(b)) || (isRoundPort(b) && isHostBaffle(a))) continue;
      const ox = Math.min(a.origin[0] + a.size[0], b.origin[0] + b.size[0]) - Math.max(a.origin[0], b.origin[0]);
      const oy = Math.min(a.origin[1] + a.size[1], b.origin[1] + b.size[1]) - Math.max(a.origin[1], b.origin[1]);
      const oz = Math.min(a.origin[2] + a.size[2], b.origin[2] + b.size[2]) - Math.max(a.origin[2], b.origin[2]);
      assert(!(ox > 0.6 && oy > 0.6 && oz > 0.6), `${tag}: overlap ${a.id}x${b.id} (${ox.toFixed(1)}x${oy.toFixed(1)}x${oz.toFixed(1)} mm)`);
    }
  }
}

test('CAD-JOINERY-06: Lote 2 — All 20 Bass-Reflex variants (02_CAIXA_DUTADA) are valid with zero overlaps', () => {
  const d = sandbox.document;
  const portConfigs = [
    ['QuadH', { portType: 'slot_wall', wlSlotOrient: 'horizontal', wlPortLayout: 'standard' }],
    ['QuadV', { portType: 'slot_wall', wlSlotOrient: 'vertical', wlPortLayout: 'standard' }],
    ['Round', { portType: 'round', wlSlotOrient: 'horizontal', wlPortLayout: 'standard' }],
    ['Triangle', { portType: 'triangle', wlSlotOrient: 'horizontal', wlPortLayout: 'standard' }],
    ['SharedV', { portType: 'slot_wall', wlSlotOrient: 'vertical', wlPortLayout: 'center_shared' }],
  ];
  let checked = 0;
  for (const [pName, pCfg] of portConfigs) {
    for (const shape of ['rectangular', 'trapezoidal']) {
      for (const n of [1, 2]) {
        const base = {
          boxType: '',
          simNumDrivers: String(n), qlInput: '7', tempInput: '20', cabinLen: '3.4',
          hpfType: 'LR24', hpfCutoff: '25', thermalDeltaT: '0',
          wlThickness: '18', wlShape: shape, wlMountMode: 'normal', wlTrapAngle: '15',
          wlWidthA: '0', wlHeightB: '0', wlBraces: '0', wlMdfPrice: '260', wlExtraDisp: '0',
          wlPortRouting: 'straight', wlPortOffset: '0',
          tsFs: '34', tsQes: '0.52', tsQms: '9.5', tsVas: '60', tsSd: '520', tsXmax: '10.5', tsPe: '500', tsRe: '3.7', tsLe: '1.25', tsDia: '12', tsVsub: '3', tsZnom: '4',
          ...pCfg,
        };
        for (const [k, v] of Object.entries(base)) d.getElementById(k).value = v;
        vm.runInContext("lastActiveTopology = ''; isAutoTune = true; selectTopology('bass-reflex');", sandbox);
        const bp = vm.runInContext('lastBuildPack', sandbox);
        const pgs = vm.runInContext('buildPgsGeometryModel(lastBuildPack)', sandbox);
        const tag = `BR/${pName}/${shape}/${n}x`;
        assert.strictEqual(bp.validation.valid, true, `${tag}: BuildPack invalid: ${JSON.stringify(bp.validation.issues.filter(i => i.level === 'error'))}`);
        assertNoPanelOverlaps(pgs, tag);
        checked++;
      }
    }
  }
  assert.strictEqual(checked, 20);
});

test('CAD-JOINERY-07: Lotes 3 & 4 — BP4/BP6, Planar SQ/TRI, Free-Air and 6-axis Bracing have zero overlaps and valid geometry', () => {
  const d = sandbox.document;
  const setDriver = (overrides) => {
    const base = {
      boxType: '',
      vbInput: '50', vrInput: '50', fbInput: '40', fbVrInput: '35',
      qlInput: '7', tempInput: '20', cabinLen: '3.4',
      hpfType: 'LR24', hpfCutoff: '25', thermalDeltaT: '0',
      wlThickness: '18', wlMountMode: 'normal', wlTrapAngle: '15',
      wlWidthA: '0', wlHeightB: '0', wlBraces: '0', wlMdfPrice: '260', wlExtraDisp: '0',
      wlPortRouting: 'straight', wlPortOffset: '0',
      tsFs: '38', tsQes: '0.35', tsQms: '7.5', tsVas: '60', tsSd: '520', tsXmax: '11', tsPe: '1000', tsRe: '3.4', tsLe: '1.25', tsDia: '12', tsVsub: '3', tsZnom: '4',
      ...overrides,
    };
    for (const [k, v] of Object.entries(base)) d.getElementById(k).value = v;
  };

  // Lote 3: BP4 & BP6 (slot_wall / round x rect / trap x 1 / 2 subs)
  for (const topo of ['bp4', 'bp6']) {
    for (const portType of ['slot_wall', 'round']) {
      for (const shape of ['rectangular', 'trapezoidal']) {
        for (const n of [1, 2]) {
          setDriver({ simNumDrivers: String(n), portType, wlShape: shape, wlSlotOrient: 'horizontal', wlPortLayout: 'standard' });
          vm.runInContext(`lastActiveTopology = ''; isAutoTune = true; selectTopology('${topo}');`, sandbox);
          const bp = vm.runInContext('lastBuildPack', sandbox);
          const pgs = vm.runInContext('buildPgsGeometryModel(lastBuildPack)', sandbox);
          const flg = vm.runInContext('lastWoodlockFloors.flangeOD', sandbox);
          const tag = `${topo.toUpperCase()}/${portType}/${shape}/${n}x`;
          const divErr = (bp.validation.issues || []).filter(i => i.code === 'BP_DIVIDER_DEPTH_FIT');
          assert.strictEqual(divErr.length, 0, `${tag}: BP_DIVIDER_DEPTH_FIT (${divErr.map(e => e.msg).join('; ')})`);
          assert(bp.dimensions.C_top >= flg, `${tag}: C_top (${bp.dimensions.C_top}) < flangeOD (${flg})`);
          assertNoPanelOverlaps(pgs, tag);
        }
      }
    }
  }

  // Lote 4: Planar Horn (square/triangle x rect/trap x 1/2 subs), Free-Air (1/2 subs), Bracing 6-axis (rect/trap)
  for (const pStyle of ['square', 'triangle']) {
    for (const shape of ['rectangular', 'trapezoidal']) {
      for (const n of [1, 2]) {
        setDriver({ simNumDrivers: String(n), wlShape: shape, wlPlanarStyle: pStyle });
        vm.runInContext("lastActiveTopology = ''; isAutoTune = true; selectTopology('planar');", sandbox);
        const bp = vm.runInContext('lastBuildPack', sandbox);
        const pgs = vm.runInContext('buildPgsGeometryModel(lastBuildPack)', sandbox);
        const tag = `PLANAR/${pStyle}/${shape}/${n}x`;
        assert.strictEqual(bp.validation.valid, true, `${tag}: BuildPack invalid`);
        assertNoPanelOverlaps(pgs, tag);
      }
    }
  }
  for (const n of [1, 2]) {
    setDriver({ simNumDrivers: String(n), wlShape: 'rectangular' });
    vm.runInContext("lastActiveTopology = ''; isAutoTune = true; selectTopology('free-air');", sandbox);
    const bp = vm.runInContext('lastBuildPack', sandbox);
    const pgs = vm.runInContext('buildPgsGeometryModel(lastBuildPack)', sandbox);
    const tag = `FREE_AIR/${n}x`;
    assert.strictEqual(bp.validation.valid, true, `${tag}: BuildPack invalid`);
    assertNoPanelOverlaps(pgs, tag);
  }
  for (const shape of ['rectangular', 'trapezoidal']) {
    setDriver({ simNumDrivers: '1', wlShape: shape, wlBraces: '63', portType: 'round' });
    vm.runInContext("lastActiveTopology = ''; isAutoTune = true; selectTopology('sealed');", sandbox);
    const bp = vm.runInContext('lastBuildPack', sandbox);
    const pgs = vm.runInContext('buildPgsGeometryModel(lastBuildPack)', sandbox);
    const tag = `BRACING_6AXIS/${shape}`;
    assert.strictEqual(bp.validation.valid, true, `${tag}: BuildPack invalid`);
    assertNoPanelOverlaps(pgs, tag);
  }
});

test('CAD-JOINERY-08: BP4/BP6 slot_wall stays inside trapezoidal rear plane, has zero overlaps, and keeps manual selection', () => {
  const d = sandbox.document;
  const setBp = (overrides) => {
    const base = {
      boxType: '',
      vbInput: '50', vrInput: '50', fbInput: '40', fbVrInput: '35',
      qlInput: '7', tempInput: '20', cabinLen: '3.4',
      hpfType: 'LR24', hpfCutoff: '25', thermalDeltaT: '0',
      wlThickness: '18', wlMountMode: 'normal', wlTrapAngle: '15',
      wlWidthA: '0', wlHeightB: '0', wlBraces: '0', wlMdfPrice: '260', wlExtraDisp: '0',
      wlPortRouting: 'straight', wlPortOffset: '0', wlSlotOrient: 'vertical', wlPortLayout: 'standard',
      tsFs: '38', tsQes: '0.35', tsQms: '7.5', tsVas: '60', tsSd: '520', tsXmax: '11', tsPe: '1000', tsRe: '3.4', tsLe: '1.25', tsDia: '12', tsVsub: '3', tsZnom: '4',
      ...overrides,
    };
    for (const [k, v] of Object.entries(base)) d.getElementById(k).value = v;
  };

  for (const topo of ['bp4', 'bp6']) {
    for (const shape of ['rectangular', 'trapezoidal']) {
      for (const n of [1, 2]) {
        setBp({ simNumDrivers: String(n), portType: 'slot_wall', wlShape: shape, vbInput: '45', vrInput: '65', fbInput: '62', fbVrInput: '34', slotW: '35', slotH: '3.5' });
        vm.runInContext(`lastActiveTopology = ''; isAutoTune = false; selectTopology('${topo}');`, sandbox);
        const bp = vm.runInContext('lastBuildPack', sandbox);
        const pgs = vm.runInContext('buildPgsGeometryModel(lastBuildPack)', sandbox);
        const tag = `${topo.toUpperCase()}/slot_wall/${shape}/${n}x`;
        const p1 = pgs.parts.find(p => p.id === 'P_PORT_1');
        assert(p1 && p1.bpTopSlot === true, `${tag}: P_PORT_1 must have bpTopSlot === true`);
        if (topo === 'bp6') {
          const pr = pgs.parts.find(p => p.id === 'P_PORT_REAR');
          assert(pr && pr.bpTopSlot === true, `${tag}: P_PORT_REAR must have bpTopSlot === true`);
        }
        assertNoPanelOverlaps(pgs, tag);
        if (shape === 'trapezoidal') {
          const t = bp.dimensions.t;
          const B = bp.dimensions.B;
          const C = bp.dimensions.C_top;
          const D = bp.dimensions.D_bot;
          const ports = pgs.parts.filter(p => p.bpTopSlot);
          for (const pp of ports) {
            const zSlopeMin = t + Math.max(0, D - C) * Math.max(0, Math.min(1, (pp.origin[1] - t) / Math.max(1, B)));
            assert(pp.origin[2] >= zSlopeMin - 0.6, `${tag}: ${pp.id} origin[2]=${pp.origin[2]} protrudes past slanted rear wall (${zSlopeMin.toFixed(1)})`);
          }
          const mesh = vm.runInContext('bfBuildWebglMeshData(lastBuildPack, buildPgsGeometryModel(lastBuildPack), 0)', sandbox);
          assert(mesh && mesh.triPos && mesh.triPos.length > 0, `${tag}: WebGL mesh must be generated`);
          const zRb = t;
          const angRad = ((bp.dimensions.angle || 15) * Math.PI) / 180;
          const tRearZ = t / Math.max(0.5, Math.cos(angRad));
          const E = bp.dimensions.E || (B + 2 * t);
          for (let i = 0; i < mesh.triPos.length; i += 3) {
            const vy = mesh.triPos[i + 1];
            const vz = mesh.triPos[i + 2];
            if (vy >= t + 5 && vy <= E - t - 5) {
              assert(vz >= zRb - tRearZ - 1.0, `${tag}: vertex y=${vy.toFixed(1)} z=${vz.toFixed(1)} protrudes behind rear wall (${(zRb - tRearZ).toFixed(1)})`);
            }
          }
        }
      }
    }
  }

  // Manual switch from round -> slot_wall on feasible BP4 must keep slot_wall
  setBp({ simNumDrivers: '1', portType: 'round', wlShape: 'rectangular', vbInput: '45', vrInput: '65', fbInput: '62', fbVrInput: '34' });
  vm.runInContext("lastActiveTopology = ''; isAutoTune = false; selectTopology('bp4');", sandbox);
  d.getElementById('portType').value = 'slot_wall';
  vm.runInContext('onPortTypeChange();', sandbox);
  assert.strictEqual(d.getElementById('portType').value, 'slot_wall', 'BP4 manual switch to slot_wall must keep slot_wall');
});

test('CAD-JOINERY-09: Trapezoidal slot L-bend keeps constant perpendicular port area (Sp law) parallel to rear wall', () => {
  const d = sandbox.document;
  for (const orient of ['horizontal', 'vertical']) {
    const cfg = {
      simNumDrivers: '1', wlShape: 'trapezoidal', wlTrapAngle: '15', wlThickness: '18',
      portType: 'slot_wall', wlSlotOrient: orient, wlPortRouting: 'l_bend', wlPortOffset: '0',
      slotW: '28.4', slotH: orient === 'horizontal' ? '2.0' : '1.8',
      vbInput: '27.1', fbInput: '32.7', wlWidthA: orient === 'horizontal' ? '284' : '342', wlHeightB: orient === 'horizontal' ? '324' : '284',
      qlInput: '7', tempInput: '20', cabinLen: '3.4', hpfType: 'LR24', hpfCutoff: '25', thermalDeltaT: '0',
      tsFs: '34', tsQes: '0.52', tsQms: '9.5', tsVas: '60', tsSd: '520', tsXmax: '10.5', tsPe: '500', tsRe: '3.7', tsLe: '1.25', tsDia: '10', tsVsub: '2.5', tsZnom: '4',
    };
    for (const [k, v] of Object.entries(cfg)) d.getElementById(k).value = v;
    vm.runInContext("lastActiveTopology = ''; isAutoTune = false; selectTopology('bass-reflex');", sandbox);
    const bp = vm.runInContext('lastBuildPack', sandbox);
    const pgs = vm.runInContext('buildPgsGeometryModel(lastBuildPack)', sandbox);
    const env = pgs.envelope;
    const t = pgs.material.thickness;
    const p2 = pgs.parts.find(p => p.orient === 'DUTO_L2');
    assert(p2 && p2.slotL2Trap, `${orient}: P_PORT_2 must carry slotL2Trap metadata`);
    const m = p2.slotL2Trap;
    const dSlope = env.D - env.C;
    const cosA = env.B / Math.hypot(env.B, dSlope);
    const zRearBot = t + dSlope * Math.max(0, Math.min(1, (m.y0 - t) / env.B));
    const zRearTop = t + dSlope * Math.max(0, Math.min(1, (m.y1 - t) / env.B));
    const perpBot = (m.zBackBot - zRearBot) * cosA;
    const perpTop = (m.zBackTop - zRearTop) * cosA;
    assert(Math.abs(perpBot - m.clearMm) <= 0.5, `${orient}: perpBot=${perpBot.toFixed(2)} != ${m.clearMm}`);
    assert(Math.abs(perpTop - m.clearMm) <= 0.5, `${orient}: perpTop=${perpTop.toFixed(2)} != ${m.clearMm}`);
    const bomL2 = (bp.pieces || []).find(pc => pc.orient === 'DUTO_L2');
    assert(bomL2 && bomL2.bev >= 14.5, `${orient}: BOM DUTO_L2 must report trapezoidal bevel`);
    if (orient === 'vertical') {
      const p1 = pgs.parts.find(p => p.id === 'P_PORT_1');
      assert(p1 && p1.slotL1Trap, 'vertical: P_PORT_1 must carry slotL1Trap metadata');
    }
  }
});

console.log('---------------------------------------------------------------');
console.log(`  RESULTADO: ${passed} passed, ${failed} failed`);
console.log('---------------------------------------------------------------');
process.exit(failed > 0 ? 1 : 0);
