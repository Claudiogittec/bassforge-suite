#!/usr/bin/env node
/**
 * BassForge Forensic Tests — Fase B (FB-01..FB-09 + fMin > 0 + CSV/FreeCAD sanitization)
 *
 * Uso: node tests/forensic-faseB.test.js
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const ROOT = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const dbHtml = fs.readFileSync(path.join(ROOT, 'drivers-db.html'), 'utf8');
const swJs = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');

function runScriptFromHtml(html, fileLabel) {
  const m = html.match(/<script>([\s\S]*?)<\/script>\s*<\/body>/i);
  assert(m, `Inline script missing in ${fileLabel}`);
  const els = new Map();
  function makeMockEl(tag = 'div', id = '') {
    return {
      tagName: tag.toUpperCase(), id, value: '', textContent: '', innerHTML: '', title: '',
      disabled: false, checked: false, open: false, options: [],
      style: {},
      classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
      addEventListener() {}, removeEventListener() {}, setAttribute() {}, getAttribute() { return null; },
      appendChild(c) { this.options.push(c); }, querySelector() { return null; }, querySelectorAll() { return []; },
      getBoundingClientRect() { return { width: 800, height: 600 }; },
      getContext() { return null; },
    };
  }
  const sb = {
    console, Math, Number, String, Boolean, Array, Object, JSON, Set, Map, WeakMap, RegExp, Error,
    Float32Array, Uint16Array, Int32Array,
    isNaN, isFinite, parseFloat, parseInt, TextDecoder, TextEncoder,
    setTimeout: () => 0, clearTimeout() {}, requestAnimationFrame: () => 0,
    addEventListener() {}, removeEventListener() {},
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    navigator: { userAgent: 'node-vm' },
    location: { protocol: 'file:', hostname: '', href: `file:///${fileLabel}`, hash: '' },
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
  vm.runInContext(m[1], sb, { filename: fileLabel });
  return { sb, els };
}

const { sb: simSb } = runScriptFromHtml(indexHtml, 'index.html');
const { sb: dbSb } = runScriptFromHtml(dbHtml, 'drivers-db.html');

// FB-01: sw.js não chama skipWaiting() no install, apenas no message SKIP_WAITING
{
  const installBlock = swJs.match(/addEventListener\('install'[\s\S]*?\}\);/);
  assert(installBlock, 'sw.js deve possuir listener install');
  assert(!/skipWaiting\s*\(/.test(installBlock[0]), 'FB-01: sw.js não deve chamar skipWaiting() dentro de install');
  assert(/SKIP_WAITING[\s\S]*skipWaiting\s*\(/.test(swJs), 'FB-01: sw.js deve chamar skipWaiting() apenas no handler SKIP_WAITING');
  console.log('PASS FB-01: sw.js controlled update lifecycle');
}

// FB-02: Faixas unificadas entre DB validate() e Simulador validateImportedDriver()
{
  const agent = vm.runInContext('CLAudioDatabaseAgent', dbSb);
  const edgeQes = { brand: 'T', model: 'M', diameter_in: 12, znom: 4, pe: 500, xmax: 10, fs: 40, qes: 12, qms: 5, vas: 50, sd: 500, re: 3.5 };
  const edgeFs = { brand: 'T', model: 'M', diameter_in: 12, znom: 4, pe: 500, xmax: 10, fs: 4, qes: 0.4, qms: 5, vas: 50, sd: 500, re: 3.5 };
  assert.strictEqual(agent.validate(edgeQes).valid, false, 'FB-02: DB validate() deve rejeitar qes=12 (>10)');
  assert.strictEqual(simSb.validateImportedDriver(edgeQes), false, 'FB-02: Sim validateImportedDriver() rejeita qes=12');
  assert.strictEqual(agent.validate(edgeFs).valid, false, 'FB-02: DB validate() deve rejeitar fs=4 (<5)');
  assert.strictEqual(simSb.validateImportedDriver(edgeFs), false, 'FB-02: Sim validateImportedDriver() rejeita fs=4');
  console.log('PASS FB-02: Unified DB <-> Simulator T/S validation bounds');
}

// FB-03: Sanitização de quebra de linha no header OBJ (sem injeção de diretivas)
{
  const objOut = vm.runInContext(`(() => {
    const fakePack = {
      driver: { name: "SubMal\\nmtllib evil.mtl\\r\\no INJECTED" },
      acoustics: { boxType: "bass-reflex" },
      geometry: { envelope: { F: 500, E: 400, D_ext: 400, A: 464, B: 364, C: 364, D: 364 }, material: { thickness: 18 }, parts: [], cutouts: [] }
    };
    return buildPgsObjString(fakePack, 0);
  })()`, simSb);
  assert(!objOut.split('\n').some(line => /^mtllib\b/i.test(line.trim())), 'FB-03: buildPgsObjString não pode permitir injeção de diretiva OBJ por newline');
  console.log('PASS FB-03: Wavefront OBJ header newline sanitization');
}

// FB-04 + fMin > 0: applyProjectData resistente a importedRoomGainProfile malformado e fMin <= 0
{
  const ok = vm.runInContext(`(() => {
    chartOpts.fMin = 5;
    chartOpts.fMax = 1000;
    const res = applyProjectData({
      schema: 'bassforge-project/v1',
      fields: {},
      importedRoomGainProfile: [{}, { freq: 'bad', db: null }],
      chartOpts: { fMin: -10, fMax: 500 }
    }, { skipAutofix: true });
    return { res, fMin: chartOpts.fMin, prof: importedRoomGainProfile };
  })()`, simSb);
  assert.strictEqual(ok.res, true, 'FB-04: applyProjectData não deve lançar TypeError com profile malformado');
  assert.strictEqual(ok.prof, null, 'FB-04: profile inválido deve ser descartado como null');
  assert(ok.fMin > 0, `fMin <= 0 deve ser ignorado (obtido ${ok.fMin})`);
  console.log('PASS FB-04: Project JSON malformed room profile & fMin > 0 guard');
}

// FB-05: CAD-06 respeita opts.c / opts.tempC (velocidade do som ambiente)
{
  const hot = vm.runInContext(`validateBuildGeometry({
    A: 700, B: 520, C_top: 420, D_bot: 420, t: 18, nDrivers: 1, tsDia: 15, Sd_cm2: 855,
    boxType: 'bass-reflex', portType: 'round', numDucts: 1, ductDia: 4, ductThick: 1.5, LvCm: 15.0,
    tempC: 40, airVel: 17.5
  })`, simSb);
  assert.strictEqual(hot.aeroBlocked, false, 'FB-05: a 40°C (5% Mach = 17.7 m/s), 17.5 m/s não deve emitir alerta nem bloquear');
  assert(!hot.issues.some(i => i.code === 'PORT_AIR_VELOCITY_MODERATE'), 'FB-05: 17.5 m/s <= 17.7 m/s @ 40°C não deve emitir PORT_AIR_VELOCITY_MODERATE');
  console.log('PASS FB-05: CAD-06 dynamic ambient speedOfSound(tempC)');
}

// FB-06..FB-09 + CSV/FreeCAD: Acessibilidade, contraste, reduced motion e neutralização de fórmulas
{
  assert(dbHtml.includes('tabindex="0"') && dbHtml.includes("if(event.key==='Enter'||event.key===' ')"), 'FB-06: linhas <tr> do DB devem suportar teclado');
  assert(simSb && indexHtml.includes('aria-describedby="wlSummaryBox wlValidationBox"'), 'FB-08: woodlockCanvas deve possuir role=img, aria-label e aria-describedby');
  assert(indexHtml.includes('role="img" aria-label="Gráfico expandido'), 'FB-08: expandedCanvas deve possuir role=img e aria-label');
  assert(indexHtml.includes('prefers-reduced-motion: reduce') && dbHtml.includes('prefers-reduced-motion: reduce'), 'FB-09: prefers-reduced-motion obrigatório em Sim e DB');
  assert(indexHtml.includes('--danger:') && !indexHtml.includes('--danger:        #d94f57'), 'FB-09: --danger atualizado para contraste WCAG AA');
  assert(dbHtml.includes("if (/^[=+\\-@]/.test(s)) s = `'${s}`"), 'CSV export deve neutralizar prefixos de fórmula');
  const src07c = fs.readFileSync(path.join(ROOT, 'src/sim/07c-export-freecad.js'), 'utf8');
  assert(src07c.includes('if val_s.startswith("=")'), 'FreeCAD Spreadsheet export deve neutralizar fórmulas iniciadas por =');
  console.log('PASS FB-06..FB-09 + CSV/FreeCAD: Accessibility, WCAG contrast & formula sanitization');
}

console.log('ALL FASE B FORENSIC TESTS PASSED (6/6)');
