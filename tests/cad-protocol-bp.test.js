#!/usr/bin/env node
/**
 * BassForge CAD Assembly Protocol Audit — BP4 & BP6 (BF-CAD-PROT-BP4 / BP6)
 * Tests 32 variants (bp4/bp6 x slot_wall/round x rect/trap x 1x/2x x braces=0/ALL6)
 * against invariants I-01 (WebGL envelope), I-02 (zero solid overlap),
 * I-03 (zero joint gaps), and I-04 (BOM <-> PGS parity).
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
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    setAttribute() {}, getAttribute() { return null; }, addEventListener() {}, removeEventListener() {},
    querySelector() { return null; }, querySelectorAll() { return []; },
    getBoundingClientRect() { return { width: 800, height: 600, top: 0, left: 0 }; },
    getContext() {
      return new Proxy({}, {
        get: (_, k) => k === 'measureText' ? (() => ({ width: 10 })) : k === 'createLinearGradient' ? (() => ({ addColorStop() {} })) : () => {},
      });
    },
    width: 800, height: 600, clientWidth: 800, clientHeight: 600, options: [],
  };
}

const cache = new Map();
const doc = {
  getElementById(id) { if (!cache.has(id)) cache.set(id, mk(id)); return cache.get(id); },
  querySelector() { return null; }, querySelectorAll() { return []; },
  createElement(tag) { return mk(tag); }, addEventListener() {},
  body: mk('body'), documentElement: mk('html'),
};

const sb = {
  console, Math, Number, String, Boolean, Array, Object, JSON, Set, Map, RegExp, Date, Error,
  parseFloat, parseInt, isFinite, isNaN,
  addEventListener() {}, removeEventListener() {},
  setTimeout: () => 0, clearTimeout: () => {}, requestAnimationFrame: () => 0,
  document: doc, localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
  navigator: { userAgent: 'node' }, performance: { now: () => 0 },
  matchMedia: () => ({ matches: false, addEventListener() {} }),
  ResizeObserver: class { observe() {} disconnect() {} },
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
    if (p.bpTopRound) continue;
    if (p.id === 'P_SIDES') {
      const dyL = p.leftTopExtend ? p.size[1] + t : p.size[1];
      const dyR = p.rightTopExtend ? p.size[1] + t : p.size[1];
      out.push({ id: 'P_SIDE_L', origin: [...p.origin], size: [p.size[0], dyL, p.size[2]], p });
      out.push({ id: 'P_SIDE_R', origin: [F - t, p.origin[1], p.origin[2]], size: [p.size[0], dyR, p.size[2]], p });
    } else if (p.id === 'P_TOP' && p.topSplit) {
      out.push({ id: 'P_TOP_L', origin: [p.topSplit.xLeft, p.origin[1], p.origin[2]], size: [...p.size], p });
      out.push({ id: 'P_TOP_R', origin: [p.topSplit.xRight, p.origin[1], p.origin[2]], size: [...p.size], p });
    } else if (p.sharedCenterSlot) {
      out.push({ id: `${p.id}_L`, origin: [p.sharedCenterSlot.xLeft, p.origin[1], p.origin[2]], size: [...p.size], p });
      out.push({ id: `${p.id}_R`, origin: [p.sharedCenterSlot.xRight, p.origin[1], p.origin[2]], size: [...p.size], p });
    } else {
      out.push({ id: p.id, origin: [...p.origin], size: [...p.size], p });
    }
  }
  return out;
}

console.log('===============================================================');
console.log('  CAD ASSEMBLY PROTOCOL AUDIT — BP4 & BP6 (I-01..I-04)');
console.log('===============================================================');

const braceIds = ['wlBraceFF', 'wlBraceTB', 'wlBraceLR', 'wlBraceCross', 'wlBraceBaffle', 'wlBraceRear'];
let passed = 0;
let failed = 0;

for (const topo of ['bp4', 'bp6']) {
  for (const portType of ['slot_wall', 'round']) {
    for (const shape of ['rectangular', 'trapezoidal']) {
      for (const n of [1, 2]) {
        for (const useBraces of [false, true]) {
          const tag = `${topo.toUpperCase()}/${portType}/${shape}/${n}x/br=${useBraces ? 'ALL6' : '0'}`;
          try {
            for (const bid of braceIds) doc.getElementById(bid).checked = useBraces;
            const base = {
              boxType: '', simNumDrivers: String(n), portType, wlShape: shape, wlBraces: '0',
              vbInput: '45', vrInput: '65', fbInput: '62', fbVrInput: '34', slotW: '35', slotH: '3.5',
              qlInput: '7', tempInput: '20', cabinLen: '3.4', hpfType: 'LR24', hpfCutoff: '25', thermalDeltaT: '0',
              wlThickness: '18', wlMountMode: 'normal', wlTrapAngle: '15', wlWidthA: '0', wlHeightB: '0', wlMdfPrice: '260', wlExtraDisp: '0',
              wlPortRouting: 'straight', wlPortOffset: '0', wlSlotOrient: 'vertical', wlPortLayout: 'standard',
              tsFs: '38', tsQes: '0.35', tsQms: '7.5', tsVas: '60', tsSd: '520', tsXmax: '11', tsPe: '1000', tsRe: '3.4', tsLe: '1.25', tsDia: '12', tsVsub: '3', tsZnom: '4',
            };
            for (const [k, v] of Object.entries(base)) doc.getElementById(k).value = v;
            vm.runInContext(`lastActiveTopology = ''; isAutoTune = false; selectTopology('${topo}');`, sb);
            const bp = vm.runInContext('lastBuildPack', sb);
            const pgs = vm.runInContext('buildPgsGeometryModel(lastBuildPack)', sb);
            const mesh = vm.runInContext('bfBuildWebglMeshData(lastBuildPack, buildPgsGeometryModel(lastBuildPack), 0)', sb);
            const env = pgs.envelope;
            const t = pgs.material.thickness;
            const isTrap = shape === 'trapezoidal';

            // I-01: WebGL vertex envelope (skip ground shadow y < -0.5)
            const angRad = ((env.angle || 15) * Math.PI) / 180;
            const tRearZ = isTrap ? (t / Math.max(0.5, Math.cos(angRad))) : t;
            for (let i = 0; i < mesh.triPos.length; i += 3) {
              const vx = mesh.triPos[i], vy = mesh.triPos[i + 1], vz = mesh.triPos[i + 2];
              if (vy < -0.5) continue;
              assert(vx >= -0.8 && vx <= env.F + 0.8, `${tag} I-01: x=${vx.toFixed(1)} outside [0..${env.F}]`);
              assert(vy >= -0.8 && vy <= env.E + 0.8, `${tag} I-01: y=${vy.toFixed(1)} outside [0..${env.E}]`);
              assert(vz <= env.D_ext + 0.8, `${tag} I-01: z=${vz.toFixed(1)} > D_ext=${env.D_ext}`);
              const rearPart = pgs.parts.find(p => p.id === 'P_REAR');
              const fullR = rearPart && rearPart.size[1] >= env.E - 0.5;
              const frac = fullR ? ((vy - t) / Math.max(1, env.B)) : Math.max(0, Math.min(1, (vy - t) / Math.max(1, env.B)));
              const zBackOuter = (!fullR && vy < t - 0.5) ? 0 : ((isTrap ? (t + (env.D - env.C) * frac) : t) - tRearZ);
              assert(vz >= zBackOuter - 1.2, `${tag} I-01: z=${vz.toFixed(1)} < zBackOuter=${zBackOuter.toFixed(1)} at y=${vy.toFixed(1)}`);
            }

            // I-02: Zero solid overlap (> 0.6 mm)
            const solids = expandSolids(pgs, env);
            for (let i = 0; i < solids.length; i++) {
              for (let j = i + 1; j < solids.length; j++) {
                const a = solids[i], b = solids[j];
                if (isTrap && (a.id === 'P_REAR' || b.id === 'P_REAR')) continue;
                const ox = Math.min(a.origin[0] + a.size[0], b.origin[0] + b.size[0]) - Math.max(a.origin[0], b.origin[0]);
                const oy = Math.min(a.origin[1] + a.size[1], b.origin[1] + b.size[1]) - Math.max(a.origin[1], b.origin[1]);
                const oz = Math.min(a.origin[2] + a.size[2], b.origin[2] + b.size[2]) - Math.max(a.origin[2], b.origin[2]);
                assert(!(ox > 0.6 && oy > 0.6 && oz > 0.6), `${tag} I-02: overlap ${a.id}x${b.id} (${ox.toFixed(1)}x${oy.toFixed(1)}x${oz.toFixed(1)} mm)`);
              }
            }

            // I-03: Zero joint gaps for slot_wall top openings & front baffle (rectangular only; trapezoidal converts slot_wall -> round)
            const effPortType = doc.getElementById('portType').value;
            if (portType === 'slot_wall' && isTrap) {
              assert.strictEqual(effPortType, 'round', `${tag} I-03: trapezoidal BP must convert slot_wall -> round (got ${effPortType})`);
            }
            const front = solids.find(s => s.id === 'P_FRONT_BAFFLE');
            const tops = solids.filter(s => s.id.startsWith('P_TOP'));
            if (effPortType === 'slot_wall') {
              assert(front && Math.abs((front.origin[1] + front.size[1]) - env.E) <= 0.6, `${tag} I-03: P_FRONT_BAFFLE top must reach E=${env.E}`);
              for (const tp of tops) {
                assert(Math.abs((tp.origin[2] + tp.size[2]) - (env.D_ext - t)) <= 0.6, `${tag} I-03: ${tp.id} zMax must sit flush at D_ext-t=${env.D_ext - t}`);
              }
              const ports = solids.filter(s => s.p && s.p.bpTopSlot);
              for (const pt of ports) {
                const pxL = pt.origin[0], pxR = pt.origin[0] + pt.size[0];
                const aligned = tops.some(tp => {
                  const txL = tp.origin[0], txR = tp.origin[0] + tp.size[0];
                  return Math.abs(pxL - txL) <= 0.6 || Math.abs(pxR - txR) <= 0.6 || Math.abs(pxL - txR) <= 0.6 || Math.abs(pxR - txL) <= 0.6;
                });
                assert(aligned, `${tag} I-03: ${pt.id} x=[${pxL.toFixed(1)}..${pxR.toFixed(1)}] not flush with P_TOP`);
              }
              // Sync check: slotW must match C_top/10 within 0.5 cm
              const swCm = parseFloat(doc.getElementById('slotW').value) || 0;
              assert(Math.abs(swCm - (env.C / 10.0)) <= 0.5, `${tag} I-03: slotW=${swCm} cm != C_top/10=${(env.C / 10.0).toFixed(1)} cm`);
            }
            // I-05 (RMS velocity parity): meta.airVel must match G9_PortVel RMS peak (not sqrt2 inflated)
            const curvesCheck = vm.runInContext('currentCurves', sb);
            const g9Peak = Math.max(...((curvesCheck && curvesCheck.G9_PortVel) || [0]));
            const metaAirVel = (curvesCheck && curvesCheck.meta && curvesCheck.meta.airVel) || 0;
            if (g9Peak > 0.5 && metaAirVel > 0.5) {
              assert(Math.abs(metaAirVel - g9Peak) <= Math.max(0.8, g9Peak * 0.04), `${tag} I-05: meta.airVel=${metaAirVel.toFixed(2)} != G9_PortVel RMS peak=${g9Peak.toFixed(2)}`);
            }

            // I-04: BOM piece count matches PGS part count
            assert.strictEqual((bp.pieces || []).length, (pgs.parts || []).length, `${tag} I-04: BOM pieces (${(bp.pieces || []).length}) != PGS parts (${(pgs.parts || []).length})`);

            passed++;
          } catch (err) {
            failed++;
            console.error(`  [FAIL] ${tag}: ${err.message}`);
          }
        }
      }
    }
  }
}

console.log(`  [SUMMARY] ${passed} passed, ${failed} failed (total ${passed + failed}/32)`);
console.log('---------------------------------------------------------------');
process.exit(failed > 0 ? 1 : 0);
