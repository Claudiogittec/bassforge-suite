#!/usr/bin/env node
/**
 * BassForge Combinatorial CAD Matrix Fuzzer (Fase 1)
 * Sweeps valid combinations of:
 *   driver × topology × nDrivers × shape × portType × slotOrient × routing × bracing × planar
 * and checks 10 universal invariant groups (INV-01 .. INV-10).
 *
 * Usage: node tests/cad-matrix.test.js
 */

'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const INDEX_PATH = path.join(ROOT, 'index.html');
const indexHtml = fs.readFileSync(INDEX_PATH, 'utf8');

function extractInlineScripts(html) {
  return [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]);
}

function createAppContext() {
  const elements = new Map();
  function makeEl(id, tag = 'div', initVal = '') {
    const classes = new Set();
    const attrs = {};
    const options = [];
    return {
      id, tagName: tag.toUpperCase(), value: initVal, checked: false,
      textContent: '', innerHTML: '', title: '', min: '0', max: '100',
      style: {}, width: 600, height: 360, options, selectedIndex: 0, dataset: {},
      classList: {
        add: (...c) => c.forEach(x => classes.add(x)),
        remove: (...c) => c.forEach(x => classes.delete(x)),
        toggle: (x, force) => (force === undefined ? (classes.has(x) ? classes.delete(x) : classes.add(x)) : (force ? classes.add(x) : classes.delete(x))),
        contains: x => classes.has(x)
      },
      getAttribute: k => attrs[k] ?? null,
      setAttribute: (k, v) => { attrs[k] = String(v); },
      appendChild: child => { if (child && elTag(tag) === 'SELECT') options.push(child); return child; },
      querySelector: () => null, querySelectorAll: () => [],
      addEventListener: () => {}, scrollIntoView: () => {}, focus: () => {},
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 600, height: 360 }),
      getContext: () => ({
        save() {}, restore() {}, beginPath() {}, closePath() {}, moveTo() {}, lineTo() {},
        stroke() {}, fill() {}, fillRect() {}, clearRect() {}, strokeRect() {}, rect() {},
        arc() {}, setLineDash() {}, fillText() {}, strokeText() {}, translate() {}, rotate() {},
        scale() {}, clip() {},
        measureText: t => ({ width: String(t || '').length * 6.5 }),
        createLinearGradient: () => ({ addColorStop() {} })
      })
    };
  }
  function elTag(t) { return String(t || '').toUpperCase(); }

  const tagRe = /<(input|select|textarea|button|canvas|div|span|p|table|tbody|ul|li|svg|optgroup|h[1-6])\b([^>]*)>/gi;
  let m;
  while ((m = tagRe.exec(indexHtml)) !== null) {
    const tag = m[1], attrStr = m[2];
    const idM = attrStr.match(/\bid="([^"]+)"/);
    if (!idM) continue;
    const id = idM[1];
    const valM = attrStr.match(/\bvalue="([^"]*)"/);
    const el = makeEl(id, tag, valM ? valM[1] : '');
    const minM = attrStr.match(/\bmin="([^"]*)"/);
    const maxM = attrStr.match(/\bmax="([^"]*)"/);
    if (minM) el.min = minM[1];
    if (maxM) el.max = maxM[1];
    if (/\bchecked\b/.test(attrStr)) el.checked = true;
    elements.set(id, el);
  }

  const selRe = /<select\b[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/select>/gi;
  while ((m = selRe.exec(indexHtml)) !== null) {
    const el = elements.get(m[1]);
    if (!el) continue;
    const optRe = /<option\b([^>]*)>([\s\S]*?)<\/option>/gi;
    let om, firstVal = null, selectedVal = null;
    while ((om = optRe.exec(m[2])) !== null) {
      const oAttr = om[1], oText = om[2].trim();
      const oValM = oAttr.match(/\bvalue="([^"]*)"/);
      const oVal = oValM ? oValM[1] : oText;
      if (firstVal === null) firstVal = oVal;
      if (/\bselected\b/.test(oAttr)) selectedVal = oVal;
      el.options.push({ value: oVal, text: oText, textContent: oText });
    }
    el.value = selectedVal !== null ? selectedVal : (firstVal !== null ? firstVal : '');
  }

  const storage = new Map();
  const sandbox = {
    console, Math, Number, Date, JSON, Array, Object, String, Boolean, RegExp, Map, Set, Error,
    parseFloat, parseInt, isNaN, isFinite, Uint8Array, TextDecoder,
    atob: s => Buffer.from(s, 'base64').toString('binary'),
    btoa: s => Buffer.from(s, 'binary').toString('base64'),
    setTimeout: fn => { fn(); return 0; },
    clearTimeout: () => {},
    requestAnimationFrame: () => 0,
    addEventListener: () => {},
    removeEventListener: () => {},
    navigator: { hardwareConcurrency: 4 },
    location: { hash: '' },
    localStorage: {
      getItem: k => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => { storage.set(k, String(v)); },
      removeItem: k => { storage.delete(k); }
    },
    document: {
      getElementById: id => {
        if (!elements.has(id)) elements.set(id, makeEl(id));
        return elements.get(id);
      },
      createElement: tag => makeEl('dyn_' + tag, tag),
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener: () => {},
      body: makeEl('body', 'body')
    },
    window: null
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;

  const ctx = vm.createContext(sandbox);
  for (const script of extractInlineScripts(indexHtml)) {
    vm.runInContext(script, ctx);
  }
  return { ctx, elements };
}

function buildScenarios() {
  const scenarios = [];
  const drivers = ['bfrd01', 'oversound'];

  for (const driver of drivers) {
    for (const nDrivers of [1, 2]) {
      // 1. Free-Air
      scenarios.push({ driver, topo: 'free-air', nDrivers, shape: 'rectangular', bracing: false });

      // 2. Sealed
      for (const shape of ['rectangular', 'trapezoidal']) {
        for (const bracing of [false, true]) {
          scenarios.push({ driver, topo: 'sealed', nDrivers, shape, bracing });
        }
      }

      // 3. Bass-Reflex
      for (const shape of ['rectangular', 'trapezoidal']) {
        for (const routing of ['straight', 'side_firing']) {
          scenarios.push({ driver, topo: 'bass-reflex', nDrivers, shape, portType: 'round', routing, bracing: false });
        }
        scenarios.push({ driver, topo: 'bass-reflex', nDrivers, shape, portType: 'flared', routing: 'straight', bracing: false });
        for (const slotOrient of ['horizontal', 'vertical']) {
          for (const routing of ['straight', 'l_bend']) {
            scenarios.push({ driver, topo: 'bass-reflex', nDrivers, shape, portType: 'slot_wall', slotOrient, routing, bracing: false });
          }
        }
        scenarios.push({ driver, topo: 'bass-reflex', nDrivers, shape, portType: 'triangle', routing: 'straight', triCount: 4, bracing: false });
      }

      // 4. BP4 & BP6
      for (const topo of ['bp4', 'bp6']) {
        for (const shape of ['rectangular', 'trapezoidal']) {
          for (const portType of ['round', 'flared', 'slot_wall']) {
            scenarios.push({ driver, topo, nDrivers, shape, portType, slotOrient: 'horizontal', routing: 'straight', bracing: false });
          }
        }
      }

      // 5. Planar Horn (Quadrada Base/Topo, Triângulo, Redondo & Selada)
      for (const shape of ['rectangular', 'trapezoidal']) {
        for (const planarStyle of ['square', 'triangle', 'round']) {
          for (const planarRearMode of ['vented', 'sealed']) {
            if (planarRearMode === 'sealed' && planarStyle !== 'square') continue;
            scenarios.push({ driver, topo: 'planar', nDrivers, shape, planarStyle, planarRearMode, planarSlotPos: 'bottom', bracing: planarRearMode === 'vented' && shape === 'trapezoidal' && planarStyle !== 'round' });
          }
        }
        scenarios.push({ driver, topo: 'planar', nDrivers, shape, planarStyle: 'square', planarRearMode: 'vented', planarSlotPos: 'top', bracing: false });
      }
    }
  }
  return scenarios;
}

function labelOf(s) {
  const parts = [s.driver, s.topo, `${s.nDrivers}SUB`, s.shape === 'trapezoidal' ? 'trap15' : 'rect'];
  if (s.portType) parts.push(s.portType);
  if (s.slotOrient) parts.push(s.slotOrient);
  if (s.routing && s.routing !== 'straight') parts.push(s.routing);
  if (s.planarStyle) parts.push(`${s.planarStyle}:${s.planarRearMode}${s.planarSlotPos === 'top' ? ':top' : ''}`);
  if (s.bracing) parts.push('brace6');
  return parts.join(' | ');
}

function runScenario({ ctx, elements }, s) {
  elements.get('driverPreset').value = s.driver;
  vm.runInContext('loadPreset({ autoDesign: true });', ctx);

  elements.get('simNumDrivers').value = String(s.nDrivers);
  vm.runInContext('if (typeof onSimNumDriversChange === "function") onSimNumDriversChange();', ctx);
  elements.get('wlShape').value = s.shape;
  elements.get('wlAngle').value = s.shape === 'trapezoidal' ? '15' : '0';

  const braceOn = !!s.bracing;
  ['wlBraceFF', 'wlBraceTB', 'wlBraceLR', 'wlBraceCross', 'wlBraceBaffle', 'wlBraceRear'].forEach(id => {
    const el = elements.get(id);
    if (el) el.checked = braceOn;
  });

  if (s.planarStyle) elements.get('wlPlanarStyle').value = s.planarStyle;
  if (s.planarRearMode) elements.get('wlPlanarRearMode').value = s.planarRearMode;
  if (elements.get('wlPlanarSlotPos')) elements.get('wlPlanarSlotPos').value = s.planarSlotPos || 'bottom';

  vm.runInContext(`selectTopology('${s.topo}');`, ctx);

  if (s.portType) elements.get('portType').value = s.portType;
  if (s.slotOrient) elements.get('wlSlotOrient').value = s.slotOrient;
  if (s.routing) elements.get('wlPortRouting').value = s.routing;
  if (s.triCount) elements.get('triCount').value = String(s.triCount);
  const offEl = elements.get('wlPortOffset');
  if (offEl) offEl.value = '0';

  if (s.portType) {
    vm.runInContext('if (typeof onPortTypeChange === "function") onPortTypeChange();', ctx);
  } else if (s.topo === 'planar' && s.planarStyle === 'round') {
    vm.runInContext('if (typeof onPlanarGeomChange === "function") onPlanarGeomChange();', ctx);
  }

  vm.runInContext(`
    recalculate();
    if (typeof autofixWoodlockGeometry === 'function') autofixWoodlockGeometry('matrix');
    updateWoodlock();
  `, ctx);

  return vm.runInContext(`(() => {
    const p = lastBuildPack;
    const c = currentCurves;
    const exp = { dxf2d: '', dxf3d: '', obj: '', fc: '', html: '', err: null };
    try {
      exp.dxf2d = buildPgsDxfString(p);
      exp.dxf3d = buildPgs3dDxfString(p, 0);
      exp.obj = buildPgsObjString(p, 0);
      exp.fc = buildFreeCadMacroString(p, 0);
      exp.html = buildPackHtmlString(p);
    } catch (e) {
      exp.err = String(e && e.message ? e.message : e);
    }
    return {
      pack: p,
      curvesOk: !!(c && Object.values(c).filter(Array.isArray).length >= 10 && Object.values(c).filter(Array.isArray).every(arr => arr.every(Number.isFinite))),
      exp,
      layout: document.getElementById('wlDriverLayout')?.value || '',
      effPortType: document.getElementById('portType')?.value || '',
      topoAudit: (typeof auditTopologyPack === 'function') ? auditTopologyPack(p) : []
    };
  })()`, ctx);
}

function checkInvariants(s, res) {
  const v = [];
  const p = res.pack;
  const sc = labelOf(s);
  const add = (code, detail) => v.push({ code, scenario: sc, detail });

  if (!p || !p.dimensions || !p.geometry) {
    add('INV-01', 'lastBuildPack ausente ou incompleto');
    return v;
  }

  const dm = p.dimensions;
  const ac = p.acoustics || {};
  const isFreeAir = s.topo === 'free-air';
  const isBp = s.topo === 'bp4' || s.topo === 'bp6';

  // INV-01: Finite envelope & curves
  if (!res.curvesOk) add('INV-01', 'Curvas contêm NaN/Infinity');
  const reqDims = isFreeAir ? ['A', 'B', 'F_ext', 'E_ext', 't'] : ['A', 'B', 'C_top', 'D_bot', 'F_ext', 'E_ext', 'V_ext', 't'];
  for (const k of reqDims) {
    if (!Number.isFinite(dm[k]) || dm[k] <= 0) {
      add('INV-01', `Dimensão inválida ${k}=${dm[k]}`);
    }
  }

  // INV-02: PGS 12/12 (allowlist explícita de avisos físicos documentados; qualquer outro G08 é fatal)
  const ALLOWED_PHYS_WARNINGS = new Map([
    ['bfrd01 | bass-reflex | 1SUB | rect | round | side_firing', 'G08:PORT_DRIVER_3D_COLLISION'],
    ['bfrd01 | bass-reflex | 1SUB | trap15 | round | side_firing', 'G08:PORT_DRIVER_3D_COLLISION'],
    ['bfrd01 | planar | 1SUB | trap15 | square:vented | brace6', 'G08:CHANNEL_OBSTRUCTION'],
    ['bfrd01 | planar | 1SUB | trap15 | triangle:vented | brace6', 'G08:CHANNEL_OBSTRUCTION'],
    ['bfrd01 | bass-reflex | 2SUB | rect | round | side_firing', 'G08:PORT_DRIVER_3D_COLLISION'],
    ['bfrd01 | bass-reflex | 2SUB | trap15 | round | side_firing', 'G08:PORT_DRIVER_3D_COLLISION'],
    ['bfrd01 | planar | 2SUB | trap15 | square:vented | brace6', 'G08:CHANNEL_OBSTRUCTION'],
    ['bfrd01 | planar | 2SUB | trap15 | triangle:vented | brace6', 'G08:CHANNEL_OBSTRUCTION'],
    ['oversound | bass-reflex | 1SUB | rect | round | side_firing', 'G08:PORT_DRIVER_3D_COLLISION, PORT_DRIVER_3D_COLLISION'],
    ['oversound | bass-reflex | 1SUB | trap15 | round | side_firing', 'G08:PORT_DRIVER_3D_COLLISION, PORT_DRIVER_3D_COLLISION'],
    ['oversound | planar | 1SUB | trap15 | square:vented | brace6', 'G08:CHANNEL_OBSTRUCTION'],
    ['oversound | planar | 1SUB | trap15 | triangle:vented | brace6', 'G08:CHANNEL_OBSTRUCTION'],
    ['oversound | bass-reflex | 2SUB | rect | round | side_firing', 'G08:PORT_DRIVER_3D_COLLISION, PORT_DRIVER_3D_COLLISION'],
    ['oversound | planar | 2SUB | trap15 | square:vented | brace6', 'G08:CHANNEL_OBSTRUCTION']
  ]);
  const pgFails = (p.geometry.validation || []).filter(c => !c.pass);
  if (pgFails.length > 0) {
    const detail = pgFails.map(f => `${f.code}:${f.detail || f.label || ''}`).join(' ; ');
    const isPhysWarn = ALLOWED_PHYS_WARNINGS.get(sc) === detail;
    add(isPhysWarn ? 'INV-02-PHYS' : 'INV-02', detail);
  }

  // INV-03: BOM valid dimensions & trapezoid D_bot blank
  for (const pc of (p.pieces || [])) {
    const isRoundTubeZeroLv = pc.kind === 'port' && pc.orient && pc.orient.startsWith('DUTO') && pc.h === 0 && (ac.lvMm || 0) === 0;
    if (!(pc.qty >= 1) || !(pc.w > 0) || (!(pc.h > 0) && !isRoundTubeZeroLv)) {
      add('INV-03', `Peça BOM inválida ${pc.orient}: qty=${pc.qty} w=${pc.w} h=${pc.h}`);
    }
  }
  if (s.shape === 'trapezoidal' && dm.D_bot > dm.C_top + 1) {
    const isFlushSide = (s.topo === 'planar') || (s.topo === 'bass-reflex' && (res.effPortType === 'slot_wall' || res.effPortType === 'triangle'));
    for (const pc of (p.pieces || [])) {
      if (pc.orient === 'LADO ESQ/DIR') {
        const expSideH = (s.topo === 'planar' && ac.planarGeom)
          ? (Math.max(ac.planarGeom.CG, ac.planarGeom.DG) + dm.t)
          : (isFlushSide ? (dm.D_bot + dm.t) : dm.D_bot);
        if (Math.abs(pc.h - expSideH) > 0.8) {
          add('INV-03', `Trapézio LADO ESQ/DIR h=${pc.h} != ${expSideH}`);
        }
      } else if (pc.orient === 'CENTER_DIV') {
        if (s.topo === 'planar') {
          if (ac.planarGeom && pc.h < ac.planarGeom.CG + dm.t - 0.5) {
            add('INV-03', `Trapézio Planar CENTER_DIV h=${pc.h} < CG+t=${ac.planarGeom.CG + dm.t}`);
          }
        } else {
          const expDivH = (s.topo === 'bass-reflex' && ((res.effPortType === 'slot_wall' && s.slotOrient === 'horizontal') || res.effPortType === 'triangle')) ? (dm.D_bot + dm.t) : dm.D_bot;
          if (Math.abs(pc.h - expDivH) > 0.8) {
            add('INV-03', `Trapézio CENTER_DIV h=${pc.h} != ${expDivH}`);
          }
        }
      } else if (/^DIVISÓRIA/.test(pc.orient || '')) {
        if (Math.abs(pc.h - dm.D_bot) > 0.8) {
          add('INV-03', `Trapézio ${pc.orient} h=${pc.h} != D_bot=${dm.D_bot}`);
        }
      }
    }
  }

  // INV-04: Free-Air, Sealed & Planar Sealed have 0 ports
  const isPlanarSealed = (s.topo === 'planar' && s.planarRearMode === 'sealed');
  if (isFreeAir || s.topo === 'sealed' || isPlanarSealed) {
    const portPcs = (p.pieces || []).filter(x => x.kind === 'port');
    const portHoles = (p.baffleHoles || []).filter(h => h.kind === 'port');
    const chs = p.geometry.acousticChannels || [];
    if (portPcs.length > 0) add('INV-04', `${s.topo} gerou ${portPcs.length} peça(s) de duto`);
    if (portHoles.length > 0) add('INV-04', `${s.topo} gerou ${portHoles.length} furo(s) de duto`);
    if (chs.length > 0) add('INV-04', `${s.topo} gerou ${chs.length} canal(is) acústico(s)`);
    if (isPlanarSealed && ac.planarGeom && (ac.planarGeom.Z_leg || 0) !== 0) {
      add('INV-04', `Planar selada com Z_leg=${ac.planarGeom.Z_leg} != 0`);
    }
  }

  // INV-05: BP rules
  if (isBp) {
    const vfHoles = (p.baffleHoles || []).filter(h => h.panel === 'topo' && /VF/i.test(h.label)).length;
    const vrHoles = (p.baffleHoles || []).filter(h => h.panel === 'topo' && /VR/i.test(h.label)).length;
    const vfBom = ((p.pieces || []).find(x => x.orient === 'DUTO' || x.orient === 'DUTO_BP_TOP') || {}).qty || 0;
    const vrBom = ((p.pieces || []).find(x => x.orient === 'DUTO VR' || x.orient === 'DUTO_BP_TOP_VR') || {}).qty || 0;
    const isBpSlot = (res.effPortType === 'slot_wall');
    const isDualDiv = !!(ac.bpChambers && ac.bpChambers.dualDiv);
    const expVfHoles = (isBpSlot && isDualDiv) ? 1 : vfBom;
    if (vfHoles !== expVfHoles) add('INV-05', `BP VF furos (${vfHoles}) != esperado (${expVfHoles})`);
    if (s.topo === 'bp6') {
      if (vrHoles !== vrBom) add('INV-05', `BP6 VR furos (${vrHoles}) != BOM (${vrBom})`);
      if (s.nDrivers === 2 && (vrBom < 2 || vrBom % 2 !== 0)) add('INV-05', `BP6 2SUB VR qty=${vrBom} não é par >= 2`);
    }
    for (const pid of ['P_PORT_1', 'P_PORT_REAR']) {
      const pp = (p.geometry.parts || []).find(x => x.id === pid);
      if (pp && pp.axis === '-Y' && !pp.bpTopRound && pp.origin[1] + pp.size[1] > dm.E_ext - dm.t + 0.6) {
        add('INV-05', `${pid} invade P_TOP (${(pp.origin[1] + pp.size[1]).toFixed(1)} > ${(dm.E_ext - dm.t).toFixed(1)})`);
      }
    }
    if (isBpSlot && ((s.topo === 'bp4' && s.nDrivers === 1) || (s.topo === 'bp6' && !isDualDiv))) {
      const sides = (p.pieces || []).find(x => x.orient === 'LADO ESQ/DIR');
      if (sides && Math.abs(sides.w - (dm.B + dm.t)) > 0.5) {
        add('INV-05', `BP slot_wall LADO w=${sides.w} != B+t=${dm.B + dm.t}`);
      }
    }
  }

  // INV-06: Full Trap (bass-reflex + triangle)
  if (s.topo === 'bass-reflex' && s.portType === 'triangle') {
    const chExpected = s.nDrivers === 2 ? 2 : 1;
    const qtyExp = 4 * chExpected;
    const holes = (p.baffleHoles || []).filter(h => h.shape === 'triangle');
    const bom = (p.pieces || []).find(x => x.orient === 'DUTO');
    const port3d = (p.geometry.parts || []).find(x => x.triMeta);
    const chSet = new Set(holes.map(h => `${h.x0}:${h.x1}`));
    if (holes.length !== qtyExp) add('INV-06', `Full Trap furos=${holes.length} != ${qtyExp}`);
    if (!bom || bom.qty !== qtyExp) add('INV-06', `Full Trap BOM qty=${bom ? bom.qty : 0} != ${qtyExp}`);
    if (!port3d || !port3d.triMeta || (port3d.triMeta.items || []).length !== qtyExp) {
      add('INV-06', `Full Trap 3D triMeta.items=${port3d?.triMeta?.items?.length} != ${qtyExp}`);
    }
    if (chSet.size !== chExpected) add('INV-06', `Full Trap câmaras=${chSet.size} != ${chExpected}`);
  }

  // INV-07: 2SUB CENTER_DIV
  if (s.nDrivers === 2 && !isFreeAir && !isBp && res.layout !== 'center_shared') {
    const hasBomDiv = (p.pieces || []).some(x => x.orient === 'CENTER_DIV');
    const has3dDiv = (p.geometry.parts || []).some(x => x.id === 'P_CENTER_DIV');
    if (!hasBomDiv) add('INV-07', '2SUB sem CENTER_DIV na BOM');
    if (!has3dDiv) add('INV-07', '2SUB sem P_CENTER_DIV no 3D');
  }

  // INV-08: L-bend constant area & DUTO_L2
  if (s.topo === 'bass-reflex' && s.routing === 'l_bend' && ac.portRoutePlan && ac.portRoutePlan.l2Mm >= 10) {
    const slotHmm = (ac.portGeom && ac.portGeom.slotH ? ac.portGeom.slotH : 0) || (ac.portRoutePlan.clearBackMm || 0);
    if (Math.abs((ac.portRoutePlan.clearBackMm || 0) - slotHmm) > 0.5) {
      add('INV-08', `clearBackMm=${ac.portRoutePlan.clearBackMm} != slotHmm=${slotHmm}`);
    }
    const l2Bom = (p.pieces || []).find(x => x.orient === 'DUTO_L2');
    const expQty = (s.nDrivers === 2 && (s.slotOrient === 'horizontal' || s.slotOrient === 'vertical')) ? 2 : 1;
    if (!l2Bom || l2Bom.qty !== expQty) {
      add('INV-08', `DUTO_L2 qty=${l2Bom ? l2Bom.qty : 0} != ${expQty}`);
    }
  }

  // INV-09: Exporters clean (no throw, no NaN/undefined)
  if (res.exp.err) {
    add('INV-09', `Erro ao exportar: ${res.exp.err}`);
  } else {
    for (const [k, str] of Object.entries(res.exp)) {
      if (k === 'err') continue;
      if (/\bNaN\b|\bundefined\b/.test(String(str || ''))) {
        add('INV-09', `Exportador ${k} contém NaN/undefined`);
      }
    }
  }

  // INV-10: Critical CAD validation issues
  const crits = ((p.validation && p.validation.issues) || []).filter(i => i.severity === 'critical');
  for (const c of crits) {
    add('INV-10', `[${c.code}] ${c.msg}`);
  }

  // INV-11: Topology module contract audit (Fase 2)
  if (typeof res.topoAudit === 'object' && Array.isArray(res.topoAudit) && res.topoAudit.length > 0) {
    add('INV-11', res.topoAudit.join(' ; '));
  }

  return v;
}

function main() {
  const app = createAppContext();
  const scenarios = buildScenarios();
  const allViolations = [];
  let cleanCount = 0;

  for (const s of scenarios) {
    const res = runScenario(app, s);
    const v = checkInvariants(s, res);
    if (v.length === 0) cleanCount++;
    else allViolations.push(...v);
  }

  const grouped = new Map();
  for (const item of allViolations) {
    if (!grouped.has(item.code)) grouped.set(item.code, []);
    grouped.get(item.code).push(item);
  }

  console.log('\n===============================================================');
  console.log('  BASSFORGE CAD MATRIX FUZZER — FASE 1 DIAGNOSTIC X-RAY');
  console.log('===============================================================');
  console.log(`  Cenários testados : ${scenarios.length}`);
  console.log(`  100% limpos       : ${cleanCount}`);
  console.log(`  Violações totais  : ${allViolations.length} (em ${scenarios.length - cleanCount} cenários)`);
  console.log('---------------------------------------------------------------');

  for (const code of [...grouped.keys()].sort()) {
    const list = grouped.get(code);
    console.log(`\n  [${code}] (${list.length} ocorrência(s))`);
    for (const ex of list.slice(0, 5)) {
      console.log(`    - ${ex.scenario} -> ${ex.detail}`);
    }
    if (list.length > 5) console.log(`    ... +${list.length - 5} ocorrência(s)`);
  }

  const fatalCount = allViolations.filter(x => x.code !== 'INV-02-PHYS').length;
  console.log('\n===============================================================\n');
  process.exit(fatalCount > 0 ? 1 : 0);
}

main();
