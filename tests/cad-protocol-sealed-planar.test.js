#!/usr/bin/env node
/**
 * BassForge CAD Assembly Protocol Audit — Sealed, Planar Horn & Free-Air
 * (BF-CAD-PROT-SEALED & BF-CAD-PROT-PLANAR)
 * Tests 58 variants (24 Sealed + 32 Planar + 2 Free-Air) against I-01, I-02, and I-04.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const ROOT = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>\s*<\/body>/i);
assert(scriptMatch, 'Inline <script> not found in index.html');

function mk(id = '') {
  return {
    tagName: 'DIV', id, value: '', textContent: '', innerHTML: '', checked: false, disabled: false, style: {},
    classList: { add() { }, remove() { }, toggle() { }, contains() { return false; } },
    setAttribute() { }, getAttribute() { return null; }, addEventListener() { }, removeEventListener() { },
    querySelector() { return null; }, querySelectorAll() { return []; },
    getBoundingClientRect() { return { width: 800, height: 600, top: 0, left: 0 }; },
    getContext() {
      return new Proxy({}, {
        get: (_, k) => k === 'measureText' ? (() => ({ width: 10 })) : k === 'createLinearGradient' ? (() => ({ addColorStop() { } })) : () => { },
      });
    },
    width: 800, height: 600, clientWidth: 800, clientHeight: 600, options: [],
  };
}

const cache = new Map();
const doc = {
  getElementById(id) { if (!cache.has(id)) cache.set(id, mk(id)); return cache.get(id); },
  querySelector() { return null; }, querySelectorAll() { return []; },
  createElement(tag) { return mk(tag); }, addEventListener() { },
  body: mk('body'), documentElement: mk('html'),
};

const sb = {
  console, Math, Number, String, Boolean, Array, Object, JSON, Set, Map, RegExp, Date, Error,
  parseFloat, parseInt, isFinite, isNaN,
  addEventListener() { }, removeEventListener() { },
  setTimeout: () => 0, clearTimeout: () => { }, requestAnimationFrame: () => 0,
  document: doc, localStorage: { getItem: () => null, setItem() { }, removeItem() { } },
  navigator: { userAgent: 'node' }, performance: { now: () => 0 },
  matchMedia: () => ({ matches: false, addEventListener() { } }),
  ResizeObserver: class { observe() { } disconnect() { } },
};
sb.window = sb; sb.globalThis = sb;
vm.createContext(sb);
vm.runInContext(scriptMatch[1], sb);

function expandSolids(pgs, env) {
  const t = pgs.material.thickness;
  const F = env.F;
  const out = [];
  for (const p of (pgs.parts || [])) {
    if (!Array.isArray(p.origin) || !Array.isArray(p.size)) continue;
    if (p.id === 'P_PLANAR_CHAMFER') continue; // 45 deg corner prisms
    if (p.id === 'P_SIDES') {
      out.push({ id: 'P_SIDE_L', origin: [...p.origin], size: [...p.size] });
      out.push({ id: 'P_SIDE_R', origin: [F - t, p.origin[1], p.origin[2]], size: [...p.size] });
    } else if (p.id === 'P_FRONT_BAFFLE' && p.frontSplit) {
      out.push({ id: 'P_FRONT_L', origin: [p.frontSplit.xLeft, p.origin[1], p.origin[2]], size: [...p.size] });
      out.push({ id: 'P_FRONT_R', origin: [p.frontSplit.xRight, p.origin[1], p.origin[2]], size: [...p.size] });
    } else if (p.splitByCenterDiv) {
      out.push({ id: `${p.id}_L`, origin: [p.splitByCenterDiv.xLeft, p.origin[1], p.origin[2]], size: [...p.size] });
      out.push({ id: `${p.id}_R`, origin: [p.splitByCenterDiv.xRight, p.origin[1], p.origin[2]], size: [...p.size] });
    } else {
      out.push({ id: p.id, origin: [...p.origin], size: [...p.size] });
    }
  }
  return out;
}

const isAllowedHalfLap = (idA, idB) => {
  const pair = [idA.replace(/_[LR]$/, ''), idB.replace(/_[LR]$/, '')].sort().join('|');
  return pair === 'P_BRACE_CROSS|P_BRACE_LR' || pair === 'P_BRACE_CROSS|P_BRACE_REAR';
};

console.log('===============================================================');
console.log('  CAD PROTOCOL AUDIT — SEALED, PLANAR & FREE-AIR (I-01..I-04)');
console.log('===============================================================');

const braceIds = ['wlBraceFF', 'wlBraceTB', 'wlBraceLR', 'wlBraceCross', 'wlBraceBaffle', 'wlBraceRear'];
let passed = 0;
let failed = 0;

function auditOne(tag, topo, useBraces, overrides) {
  try {
    for (const bid of braceIds) doc.getElementById(bid).checked = useBraces;
    const base = {
      boxType: '', qlInput: '7', tempInput: '20', cabinLen: '3.4', hpfType: 'LR24', hpfCutoff: '25', thermalDeltaT: '0',
      wlThickness: '18', wlMountMode: 'normal', wlTrapAngle: '15', wlWidthA: '0', wlHeightB: '0', wlBraces: '0', wlMdfPrice: '260', wlExtraDisp: '0',
      wlPortRouting: 'straight', wlPortOffset: '0', wlPlanarStyle: 'square', wlPlanarRearMode: 'vented', wlPlanarSlotPos: 'bottom', wlPlanarC4: '0',
      tsFs: '34', tsQes: '0.52', tsQms: '9.5', tsVas: '60', tsSd: '520', tsXmax: '10.5', tsPe: '500', tsRe: '3.7', tsLe: '1.25', tsDia: '12', tsVsub: '3', tsZnom: '4',
      ...overrides,
    };
    for (const [k, v] of Object.entries(base)) doc.getElementById(k).value = v;
    vm.runInContext(`lastActiveTopology = ''; isAutoTune = true; selectTopology('${topo}');`, sb);
    const bp = vm.runInContext('lastBuildPack', sb);
    const pgs = vm.runInContext('buildPgsGeometryModel(lastBuildPack)', sb);
    const mesh = vm.runInContext('bfBuildWebglMeshData(lastBuildPack, buildPgsGeometryModel(lastBuildPack), 0)', sb);
    const env = pgs.envelope;
    const t = pgs.material.thickness;
    const isTrap = (overrides.wlShape === 'trapezoidal' && topo !== 'free-air');

    // I-01: WebGL vertex envelope (skip ground shadow y < -0.5)
    const angRad = ((env.angle || 15) * Math.PI) / 180;
    const tRearZ = isTrap ? (t / Math.max(0.5, Math.cos(angRad))) : t;
    for (let i = 0; i < mesh.triPos.length; i += 3) {
      const vx = mesh.triPos[i], vy = mesh.triPos[i + 1], vz = mesh.triPos[i + 2];
      if (vy < -0.5) continue;
      assert(vx >= -0.8 && vx <= env.F + 0.8, `${tag} I-01: x=${vx.toFixed(1)} outside [0..${env.F}]`);
      assert(vy >= -0.8 && vy <= env.E + 0.8, `${tag} I-01: y=${vy.toFixed(1)} outside [0..${env.E}]`);
      assert(vz <= env.D_ext + 0.8, `${tag} I-01: z=${vz.toFixed(1)} > D_ext=${env.D_ext}`);
      if (topo !== 'free-air') {
        const rearPart = pgs.parts.find(p => p.id === 'P_REAR');
        const fullR = rearPart && rearPart.size[1] >= env.E - 0.5;
        const frac = fullR ? ((vy - t) / Math.max(1, env.B)) : Math.max(0, Math.min(1, (vy - t) / Math.max(1, env.B)));
        const zBackOuter = (!fullR && vy < t - 0.5) ? 0 : ((isTrap ? (t + (env.D - env.C) * frac) : t) - tRearZ);
        assert(vz >= zBackOuter - 1.2, `${tag} I-01: z=${vz.toFixed(1)} < zBackOuter=${zBackOuter.toFixed(1)} at y=${vy.toFixed(1)}`);
      }
    }

    // I-02: Zero solid overlap (> 0.6 mm), allowing only orthogonal half-lap CROSS x LR/REAR
    const solids = expandSolids(pgs, env);
    for (let i = 0; i < solids.length; i++) {
      for (let j = i + 1; j < solids.length; j++) {
        const a = solids[i], b = solids[j];
        if (isTrap && (a.id === 'P_REAR' || b.id === 'P_REAR')) continue;
        if (isAllowedHalfLap(a.id, b.id)) continue;
        const ox = Math.min(a.origin[0] + a.size[0], b.origin[0] + b.size[0]) - Math.max(a.origin[0], b.origin[0]);
        const oy = Math.min(a.origin[1] + a.size[1], b.origin[1] + b.size[1]) - Math.max(a.origin[1], b.origin[1]);
        const oz = Math.min(a.origin[2] + a.size[2], b.origin[2] + b.size[2]) - Math.max(a.origin[2], b.origin[2]);
        assert(!(ox > 0.6 && oy > 0.6 && oz > 0.6), `${tag} I-02: overlap ${a.id}x${b.id} (${ox.toFixed(1)}x${oy.toFixed(1)}x${oz.toFixed(1)} mm)`);
      }
    }

    // I-04: BOM piece count matches PGS part count
    assert.strictEqual((bp.pieces || []).length, (pgs.parts || []).length, `${tag} I-04: BOM pieces (${(bp.pieces || []).length}) != PGS parts (${(pgs.parts || []).length})`);
    passed++;
  } catch (err) {
    failed++;
    console.error(`  [FAIL] ${tag}: ${err.message}`);
  }
}

for (const shape of ['rectangular', 'trapezoidal']) {
  for (const n of [1, 2, 4]) {
    for (const mount of ['normal', 'inverted']) {
      for (const br of [false, true]) {
        auditOne(`SEALED/${shape}/${n}x/${mount}/br=${br ? 'ALL6' : '0'}`, 'sealed', br, { simNumDrivers: String(n), wlShape: shape, wlMountMode: mount });
      }
    }
  }
}
for (const style of ['square', 'triangle']) {
  for (const mode of ['vented', 'sealed']) {
    for (const shape of ['rectangular', 'trapezoidal']) {
      for (const n of [1, 2]) {
        for (const br of [false, true]) {
          auditOne(`PLANAR/${style}/${mode}/${shape}/${n}x/br=${br ? 'ALL6' : '0'}`, 'planar', br, { simNumDrivers: String(n), wlShape: shape, wlPlanarStyle: style, wlPlanarRearMode: mode });
        }
      }
    }
  }
}
for (const n of [1, 2]) {
  auditOne(`FREE_AIR/${n}x`, 'free-air', false, { simNumDrivers: String(n), wlShape: 'rectangular' });
}

console.log(`  [SUMMARY] ${passed} passed, ${failed} failed (total ${passed + failed}/58)`);
console.log('---------------------------------------------------------------');
process.exit(failed > 0 ? 1 : 0);
