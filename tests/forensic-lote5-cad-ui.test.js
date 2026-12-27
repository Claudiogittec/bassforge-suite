#!/usr/bin/env node
/**
 * BassForge Forensic Audit — Lote 5: CAD/Exports & UI/Responsive/PWA (BF-FOR-F2-07..21 + BF-FOR-F5-01..06)
 *
 * Uso: node tests/forensic-lote5-cad-ui.test.js
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const ROOT = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const dbHtml = fs.readFileSync(path.join(ROOT, 'drivers-db.html'), 'utf8');
const landingHtml = fs.readFileSync(path.join(ROOT, 'landing.html'), 'utf8');

const m = indexHtml.match(/<script>([\s\S]*?)<\/script>\s*<\/body>/i);
assert(m, 'Inline script missing in index.html');

const els = new Map();
function makeMockEl(tag = 'div', id = '') {
  return {
    tagName: tag.toUpperCase(), id, value: '', textContent: '', innerHTML: '', title: '',
    disabled: false, checked: false, open: false, options: [],
    style: {},
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    addEventListener() {}, removeEventListener() {}, setAttribute() {}, getAttribute() { return null; },
    appendChild() {}, querySelector() { return null; }, querySelectorAll() { return []; },
    getBoundingClientRect() { return { width: 800, height: 600 }; },
    getContext() { return null; },
  };
}

const sb = {
  console, Math, Number, String, Boolean, Array, Object, JSON, Set, Map, WeakMap, RegExp, Error,
  isNaN, isFinite, parseFloat, parseInt, TextDecoder, TextEncoder,
  setTimeout: () => 0, clearTimeout() {}, requestAnimationFrame: () => 0,
  addEventListener() {}, removeEventListener() {},
  localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
  navigator: { userAgent: 'node-vm' },
  location: { protocol: 'file:', hostname: '', href: 'file:///index.html', hash: '' },
  document: {
    getElementById(id) { if (!els.has(id)) els.set(id, makeMockEl('div', id)); return els.get(id); },
    createElement(t) { return makeMockEl(t); },
    querySelectorAll() { return []; },
    querySelector() { return null; },
    addEventListener() {},
    body: makeMockEl('body'),
    documentElement: makeMockEl('html'),
  },
  window: null,
  performance: { now: () => 0 },
};
sb.window = sb;
vm.createContext(sb);
vm.runInContext(m[1], sb, { filename: 'index.html' });

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  PASS: ${name}`);
  } catch (err) {
    console.error(`  FAIL: ${name}\n    ${err.stack || err.message}`);
    process.exitCode = 1;
  }
}

console.log('Running Forensic Lote 5 CAD & UI Tests...');

test('Module Size Cap: src/sim/06-cad-pgs-3d.js <= 107,520 B', () => {
  const sz = fs.statSync(path.join(ROOT, 'src/sim/06-cad-pgs-3d.js')).size;
  assert(sz <= 107520, `06-cad-pgs-3d.js size ${sz} exceeds 107,520 B`);
});

test('BF-FOR-F2-07: BP divider driver cylinder collision helper registered and active', () => {
  const drvCyls = [];
  const parts = [{ id: 'P_BP_DIVIDER', origin: [300, 18, 18], size: [18, 400, 350] }];
  const cutouts = [{ id: 'DRV1', kind: 'driver', partId: 'P_BP_DIVIDER', dia: 280, xInt: 175, yInt: 200 }];
  sb.bfAppendBpDividerDriverCyls(drvCyls, parts, cutouts, 18, 350);
  assert.strictEqual(drvCyls.length, 2, 'Generates basket + magnet cylinders for BP divider');
  assert.strictEqual(drvCyls[0].axis, '-X');
  assert(drvCyls[0].x1 === 300 && drvCyls[0].x0 < 300);
});

test('BF-FOR-F2-08 & F2-09: WebGL perforated trapezoid dividers + Planar Triangle exploded cutouts', () => {
  const src06c = fs.readFileSync(path.join(ROOT, 'src/sim/06c-cad-webgl-3d.js'), 'utf8');
  assert(!src06c.includes('ac.planarGeom.Z_leg && !fpOffZ'), 'F2-09: !fpOffZ removed from Planar Triangle cutouts');
  assert(src06c.includes('sideHsTrap'), 'F2-08: trapezoidal side_firing perforated slab support');
  assert(src06c.includes("p.id.startsWith('P_BP_DIVIDER')"), 'F2-08: trapezoidal BP divider perforated slab support');
});

test('BF-FOR-F2-10: Matrix & WheelArch volumes accounted in 05c and 06', () => {
  const src05c = fs.readFileSync(path.join(ROOT, 'src/sim/05c-cad-routing-bom.js'), 'utf8');
  const src06 = fs.readFileSync(path.join(ROOT, 'src/sim/06-cad-pgs-3d.js'), 'utf8');
  assert(src05c.includes('VmatrixExact') && src05c.includes('wheelArchVolL'), '05c accounts for matrix & wheelArch');
  assert(src06.includes('ac.Vmatrix') && src06.includes('ac.VwheelArch'), '06 accounts for Vmatrix & VwheelArch');
});

test('BF-FOR-F2-11 & F2-14: FreeCAD consumes PGS brace coords and handles P_PLANAR_DIV_R1 split', () => {
  const src07c = fs.readFileSync(path.join(ROOT, 'src/sim/07c-export-freecad.js'), 'utf8');
  assert(src07c.includes('pid == "P_PLANAR_DIV_R1"'), 'FreeCAD handles P_PLANAR_DIV_R1 splitByCenterDiv');
  assert(src07c.includes('make_box(ox, oy, oz, dx, dy, dz)'), 'FreeCAD consumes PGS brace origin/size');
});

test('BF-FOR-F2-12, F2-13, F2-14, F2-16: DXF 2D/3D & OBJ parity fixes', () => {
  const src05b = fs.readFileSync(path.join(ROOT, 'src/sim/05b-cad-validator.js'), 'utf8');
  const src07b = fs.readFileSync(path.join(ROOT, 'src/sim/07b-export-dxf-obj.js'), 'utf8');
  assert(src05b.includes('C_min / 2'), 'BP topo slot yInt uses C_min / 2');
  assert(src07b.includes('ac.bpChambers.dualDiv'), 'DXF 2D renders dual BP dividers');
  assert(src07b.includes('c.x0') && src07b.includes('c.x1'), 'DXF 3D triangle holes use c.x0/c.x1');
  assert(src07b.includes('dualPlanarTri'), 'DXF 3D & OBJ handle dualPlanarTri');
  assert(src07b.includes("p.id === 'P_BRACE_CROSS'"), 'DXF 3D & OBJ handle trapezoidal P_BRACE_CROSS');
});

test('BF-FOR-F2-15: 2-sub Planar Triangle clamps Z_leg for both auto and manual modes', () => {
  const src03b = fs.readFileSync(path.join(ROOT, 'src/sim/03b-physics-bp-planar.js'), 'utf8');
  assert(src03b.includes('if (nBays === 2) Z_leg = Math.round(zlBay);'), 'Z_leg clamped for nBays === 2');
});

test('BF-FOR-F2-17: hasCenterDiv parity in 05a-cad-floors-autofix.js', () => {
  const src05a = fs.readFileSync(path.join(ROOT, 'src/sim/05a-cad-floors-autofix.js'), 'utf8');
  assert(!src05a.includes('!isSharedCenterPort && !isDualVertSlot'), '05a hasCenterDiv matches 05b/05c');
});

test('BF-FOR-F2-18: computePortGeometry uses opts.t for triangle port vDuto', () => {
  const g15 = sb.computePortGeometry({ portType: 'triangle', triCount: 4, triA: 12, triB: 12, Fb: 38, Vb: 80, c: 343.2, t: 15 });
  const g25 = sb.computePortGeometry({ portType: 'triangle', triCount: 4, triA: 12, triB: 12, Fb: 38, Vb: 80, c: 343.2, t: 25 });
  assert(g25.vDuto > g15.vDuto, `Expected vDuto(t=25)=${g25.vDuto} > vDuto(t=15)=${g15.vDuto}`);
});

test('BF-FOR-F2-19: P_BRACE_REAR Z offset uses yRear + 50 in trapezoidal boxes', () => {
  const src06b = fs.readFileSync(path.join(ROOT, 'src/sim/06b-cad-planar-channel.js'), 'utf8');
  assert(src06b.includes('yRear + 50 - t'), 'P_BRACE_REAR uses yRear + 50 slope');
});

test('BF-FOR-F2-20 & F2-21: Export headers include buildId/contractStage + nesting sheet indicator', () => {
  const src07a = fs.readFileSync(path.join(ROOT, 'src/sim/07a-export-dossier-json.js'), 'utf8');
  const src07b = fs.readFileSync(path.join(ROOT, 'src/sim/07b-export-dxf-obj.js'), 'utf8');
  const src06b = fs.readFileSync(path.join(ROOT, 'src/sim/06b-cad-planar-channel.js'), 'utf8');
  assert(src07a.includes('BF_BUILD_ID') && src07a.includes('BF_CONTRACT_STAGE'), 'HTML dossier footer includes buildId/contractStage');
  assert(src07b.includes('buildIdDxf') && src07b.includes('buildIdDxf3d') && src07b.includes('buildIdObj'), 'DXF/OBJ headers include buildId');
  assert(src06b.includes('exibindo chapa 1/'), 'Nesting canvas indicates multi-sheet count');
});

test('BF-FOR-F5-01..06: Responsive CSS, ARIA tabs, statusbar & conditional manifest across all 3 HTML pages', () => {
  assert(landingHtml.includes('#btnFullscreen { display: none; }'), 'F5-01: mobile landing nav wraps/hides fullscreen');
  assert(indexHtml.includes('.tabs-bar { flex-wrap: nowrap; overflow-x: auto;'), 'F5-02: mobile tabs-bar scrolls locally');
  assert(indexHtml.includes('.insights-bar { flex-wrap: wrap; height: auto;'), 'F5-03: mobile insights-bar wraps');
  assert(indexHtml.includes('aria-selected="true" aria-controls="tabGrid"'), 'F5-04: tabs have aria-selected & aria-controls');
  assert(indexHtml.includes('max-width: 1440px'), 'F5-05: 4x2 KPI breakpoint <= 1440px');
  for (const [name, html] of [['index.html', indexHtml], ['drivers-db.html', dbHtml], ['landing.html', landingHtml]]) {
    assert(!/<link\s+rel="manifest"/i.test(html), `F5-06: static <link rel="manifest"> must be absent in ${name}`);
    assert(html.includes("location.protocol === 'https:'"), `F5-06: dynamic manifest check present in ${name}`);
  }
});

console.log(`\nLote 5 Forensic Tests: ${passed} passed, ${process.exitCode ? 'FAILED' : '0 failed'}`);
