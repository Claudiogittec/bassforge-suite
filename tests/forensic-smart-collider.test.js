https://github.com/moh4696/open-3d-skills#!/usr/bin/env node
/**
 * BassForge Forensic Tests — 5%–7% Mach Velocity & Smart 3D Collision Engine
 *
 * Uso: node tests/forensic-smart-collider.test.js
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const ROOT = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

function runScriptFromHtml(html, fileLabel) {
  const m = html.match(/<script>([\s\S]*?)<\/script>\s*<\/body>/i);
  assert(m, `Inline script missing in ${fileLabel}`);
  const els = new Map();
  function makeMockEl(tag = 'div', id = '') {
    return {
      tagName: tag.toUpperCase(), id, value: '', textContent: '', innerHTML: '', title: '',
      disabled: false, checked: false, open: false, options: [{ value: 'straight' }, { value: 'l_bend' }],
      style: {},
      classList: { add() { }, remove() { }, toggle() { }, contains() { return false; } },
      addEventListener() { }, removeEventListener() { }, setAttribute() { }, getAttribute() { return null; },
      appendChild(c) { this.options.push(c); }, querySelector() { return null; }, querySelectorAll() { return []; },
      getBoundingClientRect() { return { width: 800, height: 600 }; },
      getContext() { return null; },
    };
  }
  const sb = {
    console, Math, Number, String, Boolean, Array, Object, JSON, Set, Map, WeakMap, RegExp, Error,
    Float32Array, Uint16Array, Int32Array,
    isNaN, isFinite, parseFloat, parseInt, TextDecoder, TextEncoder,
    setTimeout: () => 0, clearTimeout() { }, requestAnimationFrame: () => 0,
    addEventListener() { }, removeEventListener() { },
    localStorage: { getItem: () => null, setItem() { }, removeItem() { } },
    navigator: { userAgent: 'node-vm' },
    location: { protocol: 'file:', hostname: '', href: `file:///${fileLabel}`, hash: '' },
    document: {
      getElementById(id) { if (!els.has(id)) els.set(id, makeMockEl('div', id)); return els.get(id); },
      createElement(t) { return makeMockEl(t); },
      querySelectorAll() { return []; },
      querySelector() { return null; },
      addEventListener() { },
      body: makeMockEl('body'),
      documentElement: makeMockEl('html'),
    },
    window: null,
    performance: { now: () => 0 },
  };
  sb.window = sb;
  vm.createContext(sb);
  vm.runInContext(m[1], sb, { filename: fileLabel });
  return { sb, els };
}

const { sb, els } = runScriptFromHtml(indexHtml, 'index.html');

// T1: 5%–7% Mach Velocity Thresholds
{
  const pg = vm.runInContext(`computePortGeometry({ portType: 'round', numDucts: 1, ductDia: 4, Fb: 35, Vb: 40, c: 343.2 })`, sb);
  assert(Math.abs(pg.velWarn - 17.2) < 0.2, `velWarn deve ser ~17.2 m/s (5% Mach), obtido ${pg.velWarn}`);
  assert(Math.abs(pg.velLimit - 24.0) < 0.2, `velLimit deve ser ~24.0 m/s (7% Mach), obtido ${pg.velLimit}`);

  const warnOnly = vm.runInContext(`evaluatePhysicalConstraints({
    frequencies: [20, 30, 40],
    meta: { Xmax: 15, velWarn: 17.2, velLimit: 24.0, Pe: 800, deltaT: 0, Fb: 35, boxType: 'bass-reflex' },
    G1_MaxPower: [800, 800, 800], G8_ConeExcursion: [2, 2, 2], G9_PortAirVel: [20.5, 8, 4], G13_GroupDelay: [5, 5, 5]
  }, 15, 200)`, sb);
  assert(warnOnly.some(c => c.id === 'G9' && c.code === 'PORT_VELOCITY_NEAR_LIMIT' && c.severity === 'warn'),
    `20.5 m/s (5–7% Mach) deve gerar warn PORT_VELOCITY_NEAR_LIMIT, obtido: ${JSON.stringify(warnOnly)}`);
  assert(!warnOnly.some(c => c.id === 'G9' && c.severity === 'critical'),
    '20.5 m/s (5–7% Mach) não deve gerar alerta critical');

  const critOver = vm.runInContext(`evaluatePhysicalConstraints({
    frequencies: [20, 30, 40],
    meta: { Xmax: 15, velWarn: 17.2, velLimit: 24.0, Pe: 800, deltaT: 0, Fb: 35, boxType: 'bass-reflex' },
    G1_MaxPower: [800, 800, 800], G8_ConeExcursion: [2, 2, 2], G9_PortAirVel: [25.1, 8, 4], G13_GroupDelay: [5, 5, 5]
  }, 15, 200)`, sb);
  assert(critOver.some(c => c.id === 'G9' && c.code === 'PORT_VELOCITY_OVER_LIMIT' && c.severity === 'critical'),
    `25.1 m/s (>7% Mach) deve gerar critical PORT_VELOCITY_OVER_LIMIT, obtido: ${JSON.stringify(critOver)}`);

  assert(indexHtml.includes('7% Mach'), 'Gráfico G9 deve exibir linha de referência 7% Mach');
  assert(!indexHtml.includes('10% Mach'), 'Gráfico G9 não deve mais exibir linha 10% Mach');
  console.log('PASS T1: 5%–7% Mach thresholds across ports, constraints, CAD-06 and G9 chart');
}

// T2: Triangular Prism Exact Collision (no AABB false positive + true penetration detection)
{
  const triClear = vm.runInContext(`(() => {
    const model = {
      envelope: { F: 536, E: 536, A: 500, B: 500, D_ext: 436, C: 400, D: 400 },
      material: { thickness: 18 },
      drivers: [{ mountMode: 'normal' }],
      cutouts: [{ id: 'D1', kind: 'driver', partId: 'P_FRONT_BAFFLE', xInt: 250, yInt: 250, dia: 280 }],
      parts: [
        { id: 'P_FRONT_BAFFLE', kind: 'mdf', origin: [0, 0, 418], size: [536, 536, 18] },
        { id: 'P_PORT_TRI', kind: 'port', name: 'Duto Triângulo', area: 0.01, origin: [18, 18, 220], size: [180, 180, 200],
          triMeta: { triA: 180, triB: 180, lvMm: 200, items: [{ ci: 0, x0: 0, x1: 500 }] } }
      ]
    };
    return bfDetectSmart3dCollisions(model, { portRouting: 'straight', mountMode: 'normal' });
  })()`, sb);
  // Corner (18,18) with legs 180x180 -> hypotenuse x+y = 216. Driver center (268,268), r=140.
  // AABB [18..198, 18..198] overlaps circle (dist to corner (198,198) = 99 < 140),
  // BUT exact triangle hypotenuse is at (268+268 - 216)/sqrt(2) = 226.3 mm > 140 mm -> ZERO collision!
  assert.strictEqual(triClear.length, 0, `Prisma triangular fora da hipotenusa não pode dar falso positivo AABB: ${JSON.stringify(triClear)}`);

  const triHit = vm.runInContext(`(() => {
    const model = {
      envelope: { F: 536, E: 536, A: 500, B: 500, D_ext: 436, C: 400, D: 400 },
      material: { thickness: 18 },
      drivers: [{ mountMode: 'normal' }],
      cutouts: [{ id: 'D1', kind: 'driver', partId: 'P_FRONT_BAFFLE', xInt: 250, yInt: 250, dia: 280 }],
      parts: [
        { id: 'P_FRONT_BAFFLE', kind: 'mdf', origin: [0, 0, 418], size: [536, 536, 18] },
        { id: 'P_PORT_TRI', kind: 'port', name: 'Duto Triângulo', area: 0.02, origin: [18, 18, 220], size: [340, 340, 200],
          triMeta: { triA: 340, triB: 340, lvMm: 200, items: [{ ci: 0, x0: 0, x1: 500 }] } }
      ]
    };
    return bfDetectSmart3dCollisions(model, { portRouting: 'straight', mountMode: 'normal' });
  })()`, sb);
  assert(triHit.length >= 1 && triHit[0].code === 'PORT_DRIVER_3D_COLLISION', 'Prisma triangular invadindo driver deve ser detectado');
  assert(Array.isArray(triHit[0].overlapBox) && triHit[0].overlapBox.length === 6, 'Colisão deve incluir overlapBox');
  assert(triHit[0].partIds.includes('P_PORT_TRI'), 'Colisão deve mapear partIds para P_PORT_TRI');
  console.log('PASS T2: Triangular prism exact collision (zero AABB false positives, true hit detected)');
}

// T3: BP6 divider driver magnet collision detection (-X) + smart VR Z-dodge
{
  const bp6Test = vm.runInContext(`(() => {
    const val = validateBuildGeometry({
      A: 720, B: 420, C_top: 380, D_bot: 380, t: 18, nDrivers: 1, tsDia: 12, Sd_cm2: 530,
      boxType: 'bp6', portType: 'round', numDucts: 1, ductDia: 4, ductThick: 1.5, LvCm: 14.0,
      portTypeVr: 'round', numDuctsVr: 1, ductDiaVr: 4, ductThickVr: 1.5, LvRearCm: 16.0,
      Vb: 32, Vr: 45,
      bpChambers: { isBp6Parallel: true, A_rear: 350, A_front: 352, lvRearMm: 220, dualDiv: false }
    });
    const vrHole = val.holes.find(h => h.kind === 'port' && /VR/.test(h.label || ''));
    return { val, vrHole };
  })()`, sb);
  assert(bp6Test.vrHole, 'BP6 deve gerar furo VR no tampo');
  assert(Math.abs(bp6Test.vrHole.yInt - 190) > 10, `BP6 VR deve desviar em Z do ímã central (C/2=190), obtido yInt=${bp6Test.vrHole.yInt}`);

  const bpDivHit = vm.runInContext(`(() => {
    const model = {
      envelope: { F: 756, E: 456, A: 720, B: 420, D_ext: 416, C: 380, D: 380 },
      material: { thickness: 18 },
      drivers: [{ mountMode: 'normal' }],
      cutouts: [
        { id: 'D1', kind: 'driver', partId: 'P_BP_DIVIDER', xInt: 190, yInt: 210, dia: 300 },
        { id: 'VR1', kind: 'port', shape: 'round', partId: 'P_TOP', label: 'Duto Câmara Traseira (VR)', xInt: 360, yInt: 190, dia: 100, lvMm: 220 }
      ],
      parts: [
        { id: 'P_TOP', kind: 'mdf', origin: [0, 438, 0], size: [756, 18, 416] },
        { id: 'P_BP_DIVIDER', kind: 'divider', origin: [410, 18, 18], size: [18, 420, 380] },
        { id: 'P_PORT_REAR', kind: 'port', name: 'Duto VR', area: 0, bpTopRound: true, origin: [328, 218, 158], size: [100, 220, 100] }
      ]
    };
    return bfDetectSmart3dCollisions(model, { portRouting: 'straight', mountMode: 'normal' });
  })()`, sb);
  assert(bpDivHit.some(c => c.code === 'BP_DIVIDER_MAGNET_PROXIMITY' && c.severity === 'warn' && c.partIds.includes('P_PORT_REAR') && c.partIds.includes('P_BP_DIVIDER')),
    `Proximidade VR x ímã da divisória BP deve ser detectada como warn: ${JSON.stringify(bpDivHit)}`);

  const div2Orient = vm.runInContext(`(() => {
    const drvCyls = [];
    bfAppendBpDividerDriverCyls(drvCyls,
      [{ id: 'P_BP_DIVIDER_2', origin: [600, 18, 18], size: [18, 400, 380] }],
      [{ id: 'D2', kind: 'driver', partId: 'P_BP_DIVIDER_2', xInt: 190, yInt: 200, dia: 300 }],
      18, 380
    );
    return drvCyls;
  })()`, sb);
  assert(div2Orient.length === 2 && div2Orient.every(d => d.x0 >= 618 && d.x1 > d.x0),
    `P_BP_DIVIDER_2 deve projetar ímã para +X (fora da câmara central VF): ${JSON.stringify(div2Orient)}`);
  console.log('PASS T3: BP6 divider magnet (-X/+X) advisory + smart VR Z-dodge');
}

// T4: WebGL visual red highlighting + overlapBox wireframe
{
  const meshCheck = vm.runInContext(`(() => {
    const geom = {
      envelope: { F: 536, E: 436, A: 500, B: 400, D_ext: 436, C: 400, D: 400, shape: 'rectangular' },
      material: { thickness: 18 },
      parts: [
        { id: 'P_BASE', kind: 'mdf', origin: [0, 0, 0], size: [536, 18, 436], explodeDir: [0, -1, 0], explodeDist: 50 },
        { id: 'P_BRACE_CROSS', kind: 'batten', origin: [18, 200, 200], size: [500, 24, 24], explodeDir: [0, 0, 0], explodeDist: 0 }
      ],
      cutouts: [],
      collisions3d: [{ code: 'PORT_BRACE_3D_COLLISION', partIds: ['P_BRACE_CROSS'], overlapBox: [200, 260, 200, 224, 200, 224] }]
    };
    const pack = { acoustics: { boxType: 'bass-reflex' }, geometry: geom };
    const mesh = bfBuildWebglMeshData(pack, geom, 0);
    let hasRedTri = false;
    for (let i = 0; i < mesh.triCol.length; i += 3) {
      if (mesh.triCol[i] > 0.85 && mesh.triCol[i + 1] < 0.35 && mesh.triCol[i + 2] < 0.35) { hasRedTri = true; break; }
    }
    let hasRedLine = false;
    for (let i = 0; i < mesh.lineCol.length; i += 3) {
      if (mesh.lineCol[i] > 0.95 && mesh.lineCol[i + 1] < 0.35 && mesh.lineCol[i + 2] < 0.35) { hasRedLine = true; break; }
    }
    return { hasRedTri, hasRedLine };
  })()`, sb);
  assert(meshCheck.hasRedTri, 'Peça em colisão deve receber destaque vermelho nos triângulos WebGL');
  assert(meshCheck.hasRedLine, 'Volume de colisão deve receber wireframe vermelho no WebGL');
  console.log('PASS T4: WebGL collision red highlighting & overlapBox wireframe');
}

// T5: bfSmartResolve3dCollisions auto-dodges PORT_BRACE_3D_COLLISION
{
  const resolveCheck = vm.runInContext(`(() => {
    const crossCb = document.getElementById('wlBraceCross');
    crossCb.checked = true;
    let fakePack = {
      geometry: {
        collisions: [{ code: 'PORT_BRACE_3D_COLLISION', ductId: 'P_PORT_1', targetId: 'P_BRACE_CROSS' }],
        validation: [{ code: 'G08', pass: false }]
      }
    };
    const res = bfSmartResolve3dCollisions({
      getLastPack: () => fakePack,
      recalculate() {},
      updateWoodlock() {
        if (!crossCb.checked) {
          fakePack = { geometry: { collisions: [], validation: [{ code: 'G08', pass: true }] } };
        }
      },
      elA: document.getElementById('wlWidthA'),
      elB: document.getElementById('wlHeightB')
    });
    return { crossChecked: crossCb.checked, res, g08Pass: fakePack.geometry.validation[0].pass };
  })()`, sb);
  assert.strictEqual(resolveCheck.crossChecked, false, 'bfSmartResolve3dCollisions deve desativar trava em colisão');
  assert.strictEqual(resolveCheck.g08Pass, true, 'G08 deve passar após auto-desvio');
  assert(resolveCheck.res.length >= 1, 'bfSmartResolve3dCollisions deve retornar descrição da correção');
  console.log('PASS T5: Smart collision auto-dodge resolves PORT_BRACE_3D_COLLISION');
}

console.log('ALL SMART COLLIDER & 5%-7% MACH TESTS PASSED (5/5)');
