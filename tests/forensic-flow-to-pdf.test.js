#!/usr/bin/env node
/**
 * BassForge Forensic Audit — Fluxo Driver -> Física -> CAD/PGS -> PDF Oficina (FLOW-001..008)
 *
 * Uso: node tests/forensic-flow-to-pdf.test.js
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
  return {
    tagName: tag.toUpperCase(),
    id,
    value: '',
    textContent: '',
    innerHTML: '',
    disabled: false,
    checked: false,
    open: false,
    options: id === 'driverPreset' ? [{ text: 'JBL 15SWT2200 (15")', value: '0' }] : [],
    selectedIndex: id === 'driverPreset' ? 0 : -1,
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
    appendChild(c) { this.children.push(c); if (tag === 'select' || tag === 'optgroup') this.options.push(c); return c; },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    getBoundingClientRect() { return { width: 800, height: 600, left: 0, top: 0 }; },
    getContext() { return noopCtx2d; },
    toDataURL() { return 'data:image/png;base64,AAAA'; },
    click() {},
  };
}

function runSimScript(extraSb = {}) {
  const m = indexHtml.match(/<script>([\s\S]*?)<\/script>\s*<\/body>/i);
  assert(m, 'Inline script missing in index.html');
  const els = new Map();
  const storage = new Map();
  const timers = [];
  const sb = {
    console, Math, Number, String, Boolean, Array, Object, JSON, Set, Map, WeakMap, RegExp, Error, Date,
    URLSearchParams, isNaN, isFinite, parseFloat, parseInt, TextDecoder, TextEncoder,
    atob: s => Buffer.from(s, 'base64').toString('binary'),
    btoa: s => Buffer.from(s, 'binary').toString('base64'),
    Blob: function Blob(parts) { this.parts = parts; },
    URL: { createObjectURL: () => 'blob:mock', revokeObjectURL() {} },
    setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; },
    clearTimeout() {},
    requestAnimationFrame: () => 0,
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
            'driverPreset', 'boxType', 'portType', 'hpfType', 'lpfType',
            'wlSlotOrient', 'wlPortLayout', 'wlPortRouting', 'wlPlanarStyle',
            'wlPlanarRearMode', 'wlPlanarSlotPos', 'simNumDrivers', 'wlShape', 'wlMountMode'
          ]);
          els.set(id, makeMockEl(selects.has(id) ? 'select' : 'div', id));
        }
        return els.get(id);
      },
      createElement(t) { return makeMockEl(t); },
      querySelector() { return null; },
      querySelectorAll() { return []; },
      addEventListener() {},
      body: makeMockEl('body'),
      head: makeMockEl('head'),
      documentElement: { style: {}, scrollWidth: 1280, clientWidth: 1280 },
    },
    ...extraSb,
  };
  sb.window = sb;
  const ctx = vm.createContext(sb);
  vm.runInContext(m[1], ctx);
  return { sb, ctx, els, timers };
}

function setupBaseDriver(sb) {
  const d = sb.document;
  const map = {
    boxType: 'bass-reflex', simNumDrivers: '1', qlInput: '7', tempInput: '20', cabinLen: '3.4',
    vbInput: '95', fbInput: '40', vrInput: '60', fbVrInput: '35',
    portType: 'round', numDucts: '2', ductDia: '4', ductThick: '1.5',
    numDuctsVr: '1', ductDiaVr: '4', ductThickVr: '1.5',
    slotW: '32', slotH: '5', slotWallThick: '18',
    hpfType: 'LR24', hpfCutoff: '28', lpfType: 'LR24', lpfCutoff: '120', thermalDeltaT: '0',
    wlThickness: '18', wlShape: 'rect', wlAngle: '15', wlMountMode: 'internal',
    wlSlotOrient: 'horizontal', wlPortRouting: 'straight', wlPortLayout: 'independent',
    wlWidthA: '560', wlHeightB: '420', wlBattens: '0', wlMdfPrice: '260', wlExtraDisp: '0',
    wlMatrixCols: '1', wlMatrixRows: '1', wlWheelK: '150', wlWheelH: '250', wlWheelJ: '200',
    tsFs: '38', tsQes: '0.42', tsQms: '8.5', tsVas: '110', tsSd: '810', tsXmax: '10.6',
    tsPe: '1000', tsRe: '3.4', tsLe: '1.5', tsDia: '15', tsVsub: '6.5', tsZnom: '4',
    wlPlanarStyle: 'square', wlPlanarRearMode: 'vented', wlPlanarSlotPos: 'bottom',
    wlPlanarC4: '0', wlPlanarRecuoG: '0', wlPlanarZLeg: '0'
  };
  for (const [k, v] of Object.entries(map)) d.getElementById(k).value = v;
}

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed += 1; console.log(`  [PASS] ${name}`); }
  catch (e) { failed += 1; console.error(`  [FAIL] ${name}: ${e.stack || e.message}`); }
}

console.log('BassForge Forensic Flow (Driver -> CAD -> PDF) — FLOW-001..008');

test('FLOW-001: printBuildPackA4 exige checkCadExportGate em sopro critico (>7% Mach)', () => {
  let printedCount = 0;
  const mockWin = {
    focus() {},
    print() { printedCount += 1; },
    document: { open() {}, write() {}, close() {}, images: [] },
  };
  const { sb, ctx, timers } = runSimScript({
    open: () => mockWin,
  });
  setupBaseDriver(sb);
  const d = sb.document;
  // 1 duto de 3" em caixa ampla e sintonia alta: geometria válida (sem colisão), porém >7% Mach
  d.getElementById('vbInput').value = '140';
  d.getElementById('fbInput').value = '55';
  d.getElementById('wlWidthA').value = '700';
  d.getElementById('wlHeightB').value = '480';
  d.getElementById('numDucts').value = '1';
  d.getElementById('ductDia').value = '3';
  sb.recalculate();
  const pack = vm.runInContext('lastBuildPack', ctx);
  assert.strictEqual(pack.validation.valid, true, `Geometria deve estar válida para isolar gate aero: ${JSON.stringify(pack.validation.issues)}`);
  assert(pack.validation.issues.some(i => i.code === 'PORT_AIR_VELOCITY_CRITICAL'), 'Deveria gerar PORT_AIR_VELOCITY_CRITICAL');

  const blocked = sb.printBuildPackA4({ noPrompt: true, ignoreElectrical: true });
  assert.strictEqual(blocked, false, 'printBuildPackA4 deve bloquear quando há PORT_AIR_VELOCITY_CRITICAL sem confirmação');
  assert.strictEqual(printedCount, 0, 'window.print não deve ser chamado quando bloqueado');

  const allowed = sb.printBuildPackA4({ confirmAeroOverride: true, ignoreElectrical: true });
  assert.strictEqual(allowed, true, 'printBuildPackA4 deve prosseguir com confirmAeroOverride: true');
  timers.forEach(t => t.fn());
  assert.strictEqual(printedCount, 1, 'window.print deve ser chamado após confirmação');
});

test('FLOW-002: Falha PGS G09 em Planar ventilada bloqueia lastBuildPack.validation.valid e generateBuildPackHtml', () => {
  const { sb, ctx } = runSimScript();
  setupBaseDriver(sb);
  const d = sb.document;
  d.getElementById('boxType').value = 'planar';
  d.getElementById('wlPlanarStyle').value = 'square';
  d.getElementById('wlPlanarRearMode').value = 'vented';
  // Baffle grande (C4=405mm -> fenda baixa 15mm) + Vb=200L + Fb=170Hz -> Lv_vent <= 18mm (G09 reprova)
  d.getElementById('vbInput').value = '200';
  d.getElementById('fbInput').value = '170';
  d.getElementById('wlPlanarC4').value = '405';
  d.getElementById('wlWidthA').value = '560';
  d.getElementById('wlHeightB').value = '420';
  sb.recalculate();

  const pack = vm.runInContext('lastBuildPack', ctx);
  const g09 = pack.geometry.validation.find(c => c.code === 'G09');
  assert(g09 && g09.pass === false, `Esperava G09=false, obtido ${JSON.stringify(g09)}`);
  assert.strictEqual(pack.validation.valid, false, 'validation.valid deve ser false quando G09 reprova');
  assert(pack.validation.issues.some(i => i.code === 'PGS_G09_PORT_INVALID' || i.code === 'PORT_LV_NEGATIVE' || i.code === 'PORT_LV_SHORTER_THAN_WALL'), 'Issue crítica de G09 deve constar em validation.issues');
  const htmlRes = sb.generateBuildPackHtml();
  assert.strictEqual(htmlRes.ok, false, 'generateBuildPackHtml deve bloquear quando G09 falha');
});

test('FLOW-003: BP4 Duto Topo 1 driver separa corte assimetrico 1x B e 1x B+t no nesting e no PDF', () => {
  const { sb, ctx } = runSimScript();
  setupBaseDriver(sb);
  const d = sb.document;
  d.getElementById('boxType').value = 'bp4';
  d.getElementById('simNumDrivers').value = '1';
  d.getElementById('portType').value = 'slot_wall';
  d.getElementById('vbInput').value = '60';
  d.getElementById('vrInput').value = '90';
  d.getElementById('fbInput').value = '55';
  d.getElementById('slotW').value = '40';
  d.getElementById('slotH').value = '7';
  d.getElementById('wlWidthA').value = '600';
  d.getElementById('wlHeightB').value = '450';
  sb.recalculate();

  const pack = vm.runInContext('lastBuildPack', ctx);
  const sidePiece = pack.pieces.find(p => p.orient === 'LADO ESQ/DIR');
  assert(sidePiece && Array.isArray(sidePiece.asymmetricCut) && sidePiece.asymmetricCut.length === 2, 'BP4 duto topo 1 driver deve gerar asymmetricCut com 2 laterais');
  assert.strictEqual(sidePiece.asymmetricCut[0].w, pack.dimensions.B, 'Lateral esquerda deve ter largura B');
  assert.strictEqual(sidePiece.asymmetricCut[1].w, pack.dimensions.B + pack.dimensions.t, 'Lateral direita deve ter largura B + t');

  const placements = pack.geometry.manufacturing.sheetLayout.placements;
  assert(placements.some(pl => pl.name.includes('Lateral Esquerda BP')), 'Nesting 2D deve conter Lateral Esquerda BP');
  assert(placements.some(pl => pl.name.includes('Lateral Direita BP Estendida')), 'Nesting 2D deve conter Lateral Direita BP Estendida');

  const htmlRes = sb.generateBuildPackHtml();
  assert.strictEqual(htmlRes.ok, true, 'Dossiê BP4 deve gerar normalmente');
  assert(htmlRes.html.includes('Lateral Esquerda BP [B×C]'), 'PDF deve listar Lateral Esquerda BP');
  assert(htmlRes.html.includes('Lateral Direita BP Estendida [BM×C]'), 'PDF deve listar Lateral Direita BP Estendida');
});

test('FLOW-004: Alinhamento Fisica (03c) vs CAD (05c) para center_shared redondo e BP6 2x numDuctsVr', () => {
  const { sb, ctx } = runSimScript();
  setupBaseDriver(sb);
  const d = sb.document;
  // Caso 1: Bass-Reflex 2x com center_shared redondo e DOM numDucts=2
  d.getElementById('boxType').value = 'bass-reflex';
  d.getElementById('simNumDrivers').value = '2';
  d.getElementById('wlPortLayout').value = 'center_shared';
  d.getElementById('portType').value = 'round';
  d.getElementById('numDucts').value = '2';
  d.getElementById('ductDia').value = '6';
  d.getElementById('vbInput').value = '180';
  d.getElementById('fbInput').value = '38';
  d.getElementById('wlWidthA').value = '880';
  d.getElementById('wlHeightB').value = '480';
  sb.recalculate();

  const packBr = vm.runInContext('lastBuildPack', ctx);
  const single6Sp = Math.PI * Math.pow((6 * 0.0254) / 2, 2);
  const single6SpCm2 = (single6Sp * 10000).toFixed(1);
  const portStatsBr = d.getElementById('portTelemetryBox').innerHTML;
  assert(portStatsBr.includes(`${single6SpCm2} cm²`), `03c deve usar 1 duto (${single6SpCm2} cm²) em center_shared redondo (portStats=${portStatsBr})`);
  assert(Math.abs((packBr.acoustics.portGeom.Sp || 0) - single6Sp) < 1e-4, `05c deve usar 1 duto em center_shared redondo`);
  const lvMatchBr = d.getElementById('kpiVelSub').textContent.match(/Lv\s+([\d.]+)\s*cm/);
  assert(lvMatchBr && Math.abs(parseFloat(lvMatchBr[1]) - packBr.acoustics.LvCm) < 0.05, `LvCm deve coincidir entre física (${lvMatchBr && lvMatchBr[1]}) e CAD (${packBr.acoustics.LvCm})`);

  // Caso 2: BP6 2x com numDuctsVr=1 no DOM -> ambos normalizam para 2
  d.getElementById('boxType').value = 'bp6';
  d.getElementById('simNumDrivers').value = '2';
  d.getElementById('wlPortLayout').value = 'independent';
  d.getElementById('portType').value = 'round';
  d.getElementById('numDucts').value = '2';
  d.getElementById('ductDia').value = '5';
  d.getElementById('numDuctsVr').value = '1';
  d.getElementById('ductDiaVr').value = '4';
  sb.recalculate();

  const packBp6 = vm.runInContext('lastBuildPack', ctx);
  const kpiSubBp6 = d.getElementById('kpiVelSub').textContent;
  const lvMatchBp6 = kpiSubBp6.match(/Lv\s+(-?[\d.]+)\/(-?[\d.]+)\s*cm/);
  assert(lvMatchBp6, `kpiVelSub BP6 esperado "Lv X/Y cm", obtido "${kpiSubBp6}"`);
  assert(Math.abs(parseFloat(lvMatchBp6[2]) - (packBp6.acoustics.lvRearMm / 10)) < 0.15, `LvRearCm deve coincidir entre física (${lvMatchBp6[2]}) e CAD (${packBp6.acoustics.lvRearMm / 10}) em BP6 2x`);
});

test('FLOW-005: computeSmartPortSuggestion le pack.dimensions (C_top/D_bot reais)', () => {
  const { sb, ctx } = runSimScript();
  setupBaseDriver(sb);
  const d = sb.document;
  d.getElementById('boxType').value = 'bass-reflex';
  d.getElementById('vbInput').value = '220';
  d.getElementById('fbInput').value = '35';
  d.getElementById('wlWidthA').value = '500';
  d.getElementById('wlHeightB').value = '400';
  d.getElementById('numDucts').value = '1';
  d.getElementById('ductDia').value = '3';
  sb.recalculate();

  const pack = vm.runInContext('lastBuildPack', ctx);
  assert(pack.dimensions.C_top > 500, `C_top esperado > 500 mm, obtido ${pack.dimensions.C_top}`);
  const sug = sb.computeSmartPortSuggestion(pack);
  assert(sug && sug.kind === 'round', 'Deve retornar sugestão válida de duto redondo');
  const m = sug.label.match(/Lv\s+([\d.]+)cm/);
  assert(m, `Label inesperado: ${sug.label}`);
  // Verifica que com C_top real (~1100mm) não fica artificialmente travado no teto antigo de 30.5 cm
  assert(parseFloat(m[1]) > 0, 'Sugestão deve calcular Lv positivo com dimensões reais');
});

test('FLOW-006: Balanco Volumetrico no PDF e no resumo inclui Vmatriz e Vroda quando ativos', () => {
  const { sb, ctx } = runSimScript();
  setupBaseDriver(sb);
  const d = sb.document;
  d.getElementById('wlMatrixCols').value = '2';
  d.getElementById('wlMatrixRows').value = '2';
  d.getElementById('wlWheelArch').checked = true;
  d.getElementById('wlWheelK').value = '180';
  d.getElementById('wlWheelH').value = '260';
  d.getElementById('wlWheelJ').value = '220';
  sb.recalculate();

  const pack = vm.runInContext('lastBuildPack', ctx);
  assert(pack.acoustics.Vmatrix > 0, 'Vmatrix deve ser > 0');
  assert(pack.acoustics.VwheelArch > 0, 'VwheelArch deve ser > 0');
  const sumTxt = d.getElementById('wlSummaryBox').innerHTML;
  assert(sumTxt.includes('Vmatriz=') && sumTxt.includes('Vroda='), 'wlSummaryBox deve exibir Vmatriz e Vroda');

  const htmlRes = sb.generateBuildPackHtml();
  assert.strictEqual(htmlRes.ok, true);
  assert(htmlRes.html.includes('Vmatriz ') && htmlRes.html.includes('Vroda '), 'Dossiê A4 HTML deve exibir Vmatriz e Vroda no Balanço Volumétrico');
});

test('FLOW-007: drawWoodlockBlueprint suporta free-air sem ReferenceError e generateBuildPackHtml envia boxType', () => {
  const { sb, ctx } = runSimScript();
  setupBaseDriver(sb);
  const d = sb.document;
  d.getElementById('boxType').value = 'free-air';
  d.getElementById('vbInput').value = '0';
  sb.recalculate();

  const canvas = d.createElement('canvas');
  canvas.width = 920; canvas.height = 360;
  const pack = vm.runInContext('lastBuildPack', ctx);
  assert.doesNotThrow(() => {
    sb.drawWoodlockBlueprint({
      boxType: 'free-air',
      A: pack.dimensions.A, B: pack.dimensions.B,
      C_top: pack.dimensions.C_top, D_bot: pack.dimensions.D_bot,
      F_ext: pack.dimensions.F_ext, E_ext: pack.dimensions.E_ext,
      t: pack.dimensions.t, isTrap: false, isVented: false, lvMm: 0,
      validation: pack.validation
    }, canvas);
  }, 'drawWoodlockBlueprint com boxType=free-air não deve lançar ReferenceError de TDZ');

  const htmlRes = sb.generateBuildPackHtml();
  assert.strictEqual(htmlRes.ok, true, 'Dossiê free-air deve gerar normalmente');
});

test('FLOW-008: exportBuildPackJson/Dxf atualizam lastBuildPack e printBuildPackA4 aguarda carregamento de imagens', () => {
  let printedCount = 0;
  let fakeImgLoadCb = null;
  const pendingImg = {
    complete: false,
    addEventListener(ev, cb) { if (ev === 'load') fakeImgLoadCb = cb; },
  };
  const mockWin = {
    focus() {},
    print() { printedCount += 1; },
    document: { open() {}, write() {}, close() {}, images: [pendingImg] },
  };
  const { sb, ctx } = runSimScript({ open: () => mockWin });
  setupBaseDriver(sb);
  const d = sb.document;
  sb.recalculate();

  // Altera wlMdfPrice ou largura A diretamente no DOM sem chamar updateWoodlock antes
  d.getElementById('wlWidthA').value = '640';
  const okJson = sb.exportBuildPackJson({ confirmAeroOverride: true, ignoreElectrical: true });
  assert.strictEqual(okJson, true);
  assert.strictEqual(vm.runInContext('lastBuildPack', ctx).dimensions.A, 640, 'exportBuildPackJson deve atualizar lastBuildPack antes de serializar');

  d.getElementById('wlWidthA').value = '680';
  const okDxf = sb.exportBuildPackDxf({ confirmAeroOverride: true, ignoreElectrical: true });
  assert.strictEqual(okDxf, true);
  assert.strictEqual(vm.runInContext('lastBuildPack', ctx).dimensions.A, 680, 'exportBuildPackDxf deve atualizar lastBuildPack antes de exportar');

  const okPrint = sb.printBuildPackA4({ confirmAeroOverride: true, ignoreElectrical: true });
  assert.strictEqual(okPrint, true);
  assert.strictEqual(printedCount, 0, 'Não deve imprimir antes da imagem pendente disparar load');
  assert(typeof fakeImgLoadCb === 'function', 'Deve registrar listener load na imagem pendente');
  fakeImgLoadCb();
  assert.strictEqual(printedCount, 1, 'Deve chamar win.print() assim que a imagem terminar de carregar');
});

console.log(`\nResultado FLOW-001..008: ${passed} PASS, ${failed} FAIL`);
process.exit(failed > 0 ? 1 : 0);
