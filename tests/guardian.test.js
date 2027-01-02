#!/usr/bin/env node
/**
 * BassForge Engineering Guardian — Regression & Contract Gate
 * Zero-dependency Node.js test suite protecting electroacoustic math,
 * Golden Master calibration, 5 topologies, UI contracts, IP Hygiene & mirror parity.
 *
 * Usage: node tests/guardian.test.js
 */

'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const vm = require('vm');
const assert = require('assert');

const ROOT = path.resolve(__dirname, '..');
const INDEX_PATH = path.join(ROOT, 'index.html');
const DB_PATH = path.join(ROOT, 'drivers-db.html');
const MIRROR_DIR = path.resolve(ROOT, '..', 'bassforge-pro-x');

let passed = 0;
let failed = 0;

function runSuite(name, fn) {
  try {
    fn();
    console.log(`  [PASS] ${name}`);
    passed++;
  } catch (err) {
    console.error(`  [FAIL] ${name}`);
    console.error(`         ${err.message}`);
    failed++;
  }
}

function approx(actual, expected, tol, label) {
  assert(
    Number.isFinite(actual) && Math.abs(actual - expected) <= tol,
    `${label}: expected ${expected} ± ${tol}, got ${actual}`
  );
}

const indexHtml = fs.readFileSync(INDEX_PATH, 'utf8');
const dbHtml = fs.readFileSync(DB_PATH, 'utf8');

function extractInlineScripts(html) {
  return [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]);
}

function buildMockDom(html) {
  const elements = new Map();

  function makeEl(id, tag = 'div', initVal = '') {
    const classes = new Set();
    const attrs = {};
    const options = [];
    const el = {
      id,
      tagName: tag.toUpperCase(),
      value: initVal,
      checked: false,
      textContent: '',
      innerHTML: '',
      title: '',
      min: '0',
      max: '100',
      style: {},
      width: 600,
      height: 360,
      options,
      selectedIndex: 0,
      dataset: {},
      classList: {
        add: (...c) => c.forEach(x => classes.add(x)),
        remove: (...c) => c.forEach(x => classes.delete(x)),
        toggle: (x, force) => (force === undefined ? (classes.has(x) ? classes.delete(x) : classes.add(x)) : (force ? classes.add(x) : classes.delete(x))),
        contains: x => classes.has(x)
      },
      getAttribute: k => attrs[k] ?? null,
      setAttribute: (k, v) => { attrs[k] = String(v); },
      appendChild: child => { if (child && el.tagName === 'SELECT') options.push(child); return child; },
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener: () => {},
      scrollIntoView: () => {},
      focus: () => {},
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
    return el;
  }

  // Parse all elements with id + default values/select options from real HTML
  const tagRe = /<(input|select|textarea|button|canvas|div|span|p|table|tbody|ul|li|svg|optgroup|h[1-6])\b([^>]*)>/gi;
  let m;
  while ((m = tagRe.exec(html)) !== null) {
    const tag = m[1];
    const attrStr = m[2];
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

  // Populate select default selected options
  const selRe = /<select\b[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/select>/gi;
  while ((m = selRe.exec(html)) !== null) {
    const el = elements.get(m[1]);
    if (!el) continue;
    const optRe = /<option\b([^>]*)>([\s\S]*?)<\/option>/gi;
    let om;
    let firstVal = null;
    let selectedVal = null;
    while ((om = optRe.exec(m[2])) !== null) {
      const oAttr = om[1];
      const oText = om[2].trim();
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
    console,
    Math,
    Number,
    Date,
    JSON,
    Array,
    Object,
    String,
    Boolean,
    RegExp,
    Map,
    Set,
    Error,
    parseFloat,
    parseInt,
    isNaN,
    isFinite,
    Uint8Array,
    TextDecoder,
    atob: s => Buffer.from(s, 'base64').toString('binary'),
    btoa: s => Buffer.from(s, 'binary').toString('base64'),
    setTimeout: fn => { fn(); return 0; },
    clearTimeout: () => {},
    requestAnimationFrame: () => 0,
    alert: () => {},
    confirm: () => true,
    localStorage: {
      getItem: k => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: k => storage.delete(k)
    },
    window: null,
    document: {
      getElementById: id => {
        if (!elements.has(id)) elements.set(id, makeEl(id));
        return elements.get(id);
      },
      createElement: tag => makeEl('', tag),
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener: () => {},
      body: makeEl('body', 'body')
    },
    location: { hash: '', href: 'file:///index.html' },
    navigator: { clipboard: { writeText: async () => {} } }
  };
  sandbox.window = sandbox;
  sandbox.window.location = sandbox.location;
  sandbox.window.innerWidth = 1440;
  sandbox.window.innerHeight = 900;
  sandbox.window.addEventListener = () => {};
  sandbox.window.matchMedia = () => ({ matches: false });

  const ctx = vm.createContext(sandbox);
  const code = extractInlineScripts(html).join('\n');
  vm.runInContext(code, ctx, { filename: 'index.html' });
  return { ctx, elements };
}

console.log('\n===============================================================');
console.log('  BASSFORGE ENGINEERING GUARDIAN — REGRESSION & CONTRACT GATE');
console.log('===============================================================\n');

// SUITE 1: Structural integrity & JS syntax
runSuite('1. Structural Integrity (JS syntax + 0 duplicate HTML IDs)', () => {
  for (const [label, html] of [['index.html', indexHtml], ['drivers-db.html', dbHtml]]) {
    const scripts = extractInlineScripts(html);
    assert(scripts.length >= 1, `${label}: expected at least 1 inline <script>`);
    scripts.forEach((s, i) => {
      try {
        new Function(s);
      } catch (e) {
        throw new Error(`${label} script #${i + 1} syntax error: ${e.message}`);
      }
    });
    const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
    const seen = new Set();
    const dups = [];
    for (const id of ids) {
      if (seen.has(id)) dups.push(id);
      seen.add(id);
    }
    assert.strictEqual(dups.length, 0, `${label}: duplicate HTML IDs found: ${dups.join(', ')}`);
  }
});

// SUITE 2: Strict IP Hygiene
runSuite('2. Strict IP Hygiene (0 third-party simulator trademarks)', () => {
  const forbidden = /\b(bassbox|bb6|elisa|winisd|ht audio|hornresp|vituixcad|boxsim|unibox|akabak)\b/gi;
  const targets = [
    ['index.html', indexHtml],
    ['drivers-db.html', dbHtml],
    ['README.md', fs.existsSync(path.join(ROOT, 'README.md')) ? fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8') : ''],
    ['AGENTS.md', fs.existsSync(path.join(ROOT, 'AGENTS.md')) ? fs.readFileSync(path.join(ROOT, 'AGENTS.md'), 'utf8') : '']
  ];
  for (const [name, content] of targets) {
    const hits = content.match(forbidden) || [];
    assert.strictEqual(hits.length, 0, `${name} contains forbidden trademark(s): ${[...new Set(hits)].join(', ')}`);
  }
});

// SUITE 3: UI & Integration Contracts
runSuite('3. UI & Integration Contracts (nav order, sliders, storage keys)', () => {
  for (const [name, html] of [['index.html', indexHtml], ['drivers-db.html', dbHtml]]) {
    const posDb = html.indexOf('Banco de Drivers');
    const posSim = html.indexOf('>Simulador</a>');
    assert(posDb > 0 && posSim > 0 && posDb < posSim, `${name}: [Banco de Drivers] must precede [Simulador]`);
    assert(html.includes('BASSFORGE_DRIVER_DB_V1'), `${name}: missing BASSFORGE_DRIVER_DB_V1`);
    assert(html.includes('BASSFORGE_ACTIVE_DRIVER_V1'), `${name}: missing BASSFORGE_ACTIVE_DRIVER_V1`);
  }
  const ranges = [...indexHtml.matchAll(/<input\b[^>]*type="range"[^>]*>/gi)].map(m => {
    const idM = m[0].match(/\bid="([^"]+)"/);
    return idM ? idM[1] : '(no-id)';
  });
  assert.deepStrictEqual(ranges.sort(), ['fbRange', 'fbVrRange', 'planarTargetPeakRange', 'vbRange', 'vrRange'], `Sliders must exist ONLY on vbRange, vrRange, fbRange, fbVrRange, planarTargetPeakRange, got: ${ranges.join(', ')}`);
  assert(indexHtml.includes('id="numDuctsVr"') && indexHtml.includes('id="ductDiaVr"') && indexHtml.includes('id="portTelemetryBoxVr"'), 'index.html: missing BP6 VR per-chamber duct controls');
});

// Initialize VM once for mathematical & behavioral suites
const { ctx, elements } = buildMockDom(indexHtml);

// SUITE 4: Golden Master & Exact Small (1973) Eq. 19
runSuite('4. Golden Master (Oversound 18 SUB 800 XT) + Small (1973) Eq. 19', () => {
  elements.get('driverPreset').value = 'oversound';
  vm.runInContext('loadPreset(); recalculate();', ctx);
  const fb = parseFloat(elements.get('kpi1Val').textContent);
  const vtot = parseFloat(elements.get('kpiVtotVal').textContent);
  approx(fb, 44.62, 0.02, 'Golden Master Fb');
  approx(vtot, 150.81, 0.08, 'Golden Master Vtot (ISO 20°C c=343.37 m/s, per-duct end correction)');

  const brEval = vm.runInContext(
    "analyzeTransferAlignment({ boxType: 'bass-reflex', Fs: 40, Qts: 0.420, alpha: 185/130, Fb: 40 * Math.pow(185/130, 0.31), QL: 15 })",
    ctx
  );
  approx(brEval.f3Exact, 42.90, 0.20, 'Small 1973 exact F3 (QL=15)');
  approx(brEval.peakDb, 1.46, 0.10, 'Small 1973 exact peak dB');
  approx(brEval.fPeak, 69.8, 2.0, 'Small 1973 peak frequency');
});

// SUITE 5: Energy Conservation in G2_VentSPL & HPF Parity in G10_ConeSPL
runSuite('5. Energy Conservation G2_VentSPL (h^2) & G10_ConeSPL (+HPF)', () => {
  elements.get('boxType').value = 'bass-reflex';
  elements.get('tsFs').value = '40';
  elements.get('vbInput').value = '130';
  elements.get('fbInput').value = '20';
  elements.get('hpfCutoff').value = '1';
  vm.runInContext('setTuningMode(false)', ctx);
  let curves = vm.runInContext('currentCurves', ctx);
  let idxFb = curves.frequencies.reduce((best, f, i) => (Math.abs(f - 20) < Math.abs(curves.frequencies[best] - 20) ? i : best), 0);
  const deltaG2G6 = Math.abs(curves.G2_VentSPL[idxFb] - curves.G6_SPLThermic[idxFb]);
  assert(deltaG2G6 < 0.25, `G2_VentSPL vs G6_SPLThermic at Fb (h=0.5) diverged by ${deltaG2G6.toFixed(2)} dB`);

  // Default HPF must be OFF
  assert.strictEqual(vm.runInContext('isHpfEnabled', ctx), false, 'HPF must default to OFF');

  // Check G10 HPF attenuation at 12 Hz with HPF ON at 38 Hz
  elements.get('fbInput').value = '44.62';
  elements.get('hpfCutoff').value = '38';
  vm.runInContext('setHpfEnabled(true)', ctx);
  curves = vm.runInContext('currentCurves', ctx);
  const idx12 = curves.frequencies.reduce((best, f, i) => (Math.abs(f - 12) < Math.abs(curves.frequencies[best] - 12) ? i : best), 0);
  const diffG10G2 = Math.abs(curves.G10_ConeSPL[idx12] - curves.G2_VentSPL[idx12]);
  assert(diffG10G2 < 3.0, `G10_ConeSPL omitted HPF at 12 Hz: G10=${curves.G10_ConeSPL[idx12].toFixed(1)}, G2=${curves.G2_VentSPL[idx12].toFixed(1)}`);

  // Restore Golden Master state (HPF OFF)
  elements.get('hpfCutoff').value = '36';
  vm.runInContext('setHpfEnabled(false, false); setTuningMode(true);', ctx);
});

// SUITE 6: All 5 Topologies (0 NaN / Infinity across all 13 curves)
runSuite('6. All 5 Topologies (Sealed, BR, BP4, BP6 Parallel, Planar)', () => {
  const curveKeys = [
    'G1_MaxPower', 'G2_VentSPL', 'G3_FreeAirZ', 'G4_NormAmp', 'G5_SPLinCar',
    'G6_SPLThermic', 'G7_CabinGain', 'G8_ConeExcursion', 'G9_PortAirVel', 'G10_ConeSPL',
    'G11_InBoxZ', 'G12_Phase', 'G13_GroupDelay'
  ];
  const configs = [
    { topo: 'bass-reflex' },
    { topo: 'sealed' },
    { topo: 'bp4' },
    { topo: 'bp6' },
    { topo: 'planar' }
  ];
  for (const cfg of configs) {
    vm.runInContext(`selectTopology('${cfg.topo}')`, ctx);
    const curves = vm.runInContext('currentCurves', ctx);
    assert(curves.frequencies[0] <= 5.01 && curves.frequencies[curves.frequencies.length - 1] >= 19999, `${cfg.topo}: frequencies must span 5..20000 Hz`);
    for (const k of curveKeys) {
      const arr = curves[k];
      assert(Array.isArray(arr) && arr.length === 900, `${cfg.topo}: ${k} length invalid`);
      const bad = arr.filter(v => !Number.isFinite(v)).length;
      assert.strictEqual(bad, 0, `${cfg.topo}: ${k} has ${bad} NaN/Infinity values`);
    }
  }
  vm.runInContext("selectTopology('bass-reflex')", ctx);
});

// SUITE 7: Anti-NaN Edge-Case Guards & Small Driver BP4 Preservation
runSuite('7. Anti-NaN Edge Guards (hpf=0, empty Vb, zero params) & Small-Driver BP4', () => {
  elements.get('hpfCutoff').value = '0';
  vm.runInContext('recalculate()', ctx);
  let curves = vm.runInContext('currentCurves', ctx);
  assert(curves.G4_NormAmp.every(Number.isFinite), 'hpfCutoff=0 produced non-finite G4');

  const prevKpi1 = elements.get('kpi1Val').textContent;
  elements.get('vbInput').value = '';
  vm.runInContext('recalculate()', ctx);
  assert.strictEqual(elements.get('kpi1Val').textContent, prevKpi1, 'Empty vbInput corrupted KPI');
  elements.get('vbInput').value = '130';
  elements.get('hpfCutoff').value = '36';

  const edgeEval = vm.runInContext(
    "analyzeTransferAlignment({ boxType: 'bass-reflex', Fs: 0, Qts: 0, alpha: 0, Fb: 0, QL: 0 })",
    ctx
  );
  assert(Number.isFinite(edgeEval.peakDb) && Number.isFinite(edgeEval.f3Exact), 'Zero-param analyzeTransferAlignment returned non-finite');

  // Small driver BP4 Vr preservation
  elements.get('tsVas').value = '4';
  elements.get('tsFs').value = '95';
  elements.get('vbInput').value = '3';
  elements.get('vrInput').value = '2';
  vm.runInContext("selectTopology('bp4')", ctx);
  assert.strictEqual(parseFloat(elements.get('vrInput').value), 2, 'Small-driver BP4 overwrote Vr=2L');

  // Restore Golden Master
  elements.get('tsVas').value = '185';
  elements.get('tsFs').value = '40';
  elements.get('vbInput').value = '130';
  vm.runInContext("selectTopology('bass-reflex')", ctx);
});

// SUITE 8: Port Geometries & Wizard BP6 Parity
runSuite('8. Port Geometries (Round, Slot Wall, Triangle) & Wizard BP6 Parity', () => {
  const tri = vm.runInContext(
    "computePortGeometry({ portType: 'triangle', triCount: 2, triA: 14, triB: 14, Fb: 44.62, Vb: 130, c: 343.37 })",
    ctx
  );
  approx(tri.Sp * 10000, 196.0, 0.1, 'Triangle port Sp (cm²)');
  approx(tri.hypCm, 19.799, 0.05, 'Triangle port hypotenuse (cm)');
  assert.strictEqual(tri.kEnd, 1.343, 'Triangle port kEnd must be 1.343');

  elements.get('wizBoxOverride').value = 'bp6';
  vm.runInContext("activeWizardGoal = 'optimum'; updateWizardPreview();", ctx);
  const previewFb = vm.runInContext('activeWizardPlan.Fb', ctx);
  vm.runInContext('applyWizardRecommendation()', ctx);
  const appliedFb = parseFloat(elements.get('fbInput').value);
  approx(appliedFb, previewFb, 0.25, 'Wizard BP6 preview vs applied Fb');
});

// SUITE 9: Mirror SHA-256 Parity (local workspace only)
runSuite('9. Mirror SHA-256 Parity (BassForge_Kit_Oficial <-> bassforge-pro-x)', () => {
  const mirrorIndex = path.join(MIRROR_DIR, 'index.html');
  const mirrorDb = path.join(MIRROR_DIR, 'drivers-db.html');
  if (!fs.existsSync(mirrorIndex) || !fs.existsSync(mirrorDb)) {
    console.log('         (Mirror directory not present in CI environment — skipped)');
    return;
  }
  const sha = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
  assert.strictEqual(sha(INDEX_PATH), sha(mirrorIndex), 'index.html SHA-256 mismatch with bassforge-pro-x');
  assert.strictEqual(sha(DB_PATH), sha(mirrorDb), 'drivers-db.html SHA-256 mismatch with bassforge-pro-x');
});

// SUITE 10: Build Pack P0 Geometric Validator & HTML Export (Oversound 18" Regression Fixture)
runSuite('10. Build Pack P0 Validator & HTML Export (Oversound 18" Fixture)', () => {
  const fixturePath = path.join(ROOT, 'tests', 'fixtures', 'oversound_18_invalid.json');
  assert(fs.existsSync(fixturePath), 'Missing regression fixture oversound_18_invalid.json');
  const fixture = JSON.parse(fs.readFileSync(fixturePath, 'utf8'));

  // Apply invalid Oversound 18" fixture with skipAutofix to verify P0 raw blocker
  ctx.__fixture = fixture;
  vm.runInContext('applyProjectData(__fixture, { skipAutofix: true }); updateWoodlock();', ctx);
  const badRes = vm.runInContext('generateBuildPackHtml()', ctx);
  assert.strictEqual(badRes.ok, false, 'Invalid Oversound 18" fixture MUST block Build Pack export');
  const badCodes = badRes.validation.issues.filter(i => i.level === 'critical').map(i => i.code);
  assert(badCodes.includes('DIA_SD_MISMATCH'), `Expected DIA_SD_MISMATCH, got: ${badCodes.join(', ')}`);
  assert(badCodes.includes('DRIVER_HEIGHT_FIT'), `Expected DRIVER_HEIGHT_FIT, got: ${badCodes.join(', ')}`);

  // Fix tsDia=18 and viable baffle dimensions (A=760, B=520) -> MUST pass & generate complete HTML
  elements.get('tsDia').value = '18';
  elements.get('wlWidthA').value = '760';
  elements.get('wlHeightB').value = '520';
  vm.runInContext('updateWoodlock()', ctx);
  const okRes = vm.runInContext('generateBuildPackHtml()', ctx);
  assert.strictEqual(okRes.ok, true, `Expected valid build pack after fixing tsDia/A/B, got issues: ${JSON.stringify(okRes.validation.issues)}`);
  assert.strictEqual(okRes.validation.criticalCount, 0, 'Expected 0 critical issues');
  assert(okRes.pack.pieces.some(p => p.kind === 'batten'), 'Cut-sheet missing battens BOM');
  assert(okRes.pack.pieces.some(p => p.kind === 'port'), 'Cut-sheet missing port Lv BOM');
  assert.strictEqual(okRes.pack.baffleHoles.length, 3, 'Expected 1 driver + 2 round port holes');
  assert(okRes.html.includes('Pacote de Construção') && okRes.html.includes('Gabarito de Furação'), 'Exported HTML missing required build sections');
  assert(okRes.html.includes('Balanço Volumétrico:'), 'Exported HTML missing Balanço Volumétrico');
  assert(okRes.html.includes('Limites Físicos da Simulação'), 'Exported HTML missing physical constraint checks');
  // Paridade Lv canônico (Seção 2 == Plano de Corte == Gabarito)
  const lvMm = okRes.pack.acoustics.lvMm;
  const portPiece = okRes.pack.pieces.find(p => p.kind === 'port');
  const portHole = okRes.pack.baffleHoles.find(h => h.kind === 'port');
  assert.strictEqual(portPiece.h, lvMm, `Cut-sheet Lv (${portPiece.h}) != acoustics.lvMm (${lvMm})`);
  assert.strictEqual(Math.round(portHole.lvMm), lvMm, `Baffle hole Lv (${portHole.lvMm}) != acoustics.lvMm (${lvMm})`);
  assert(okRes.html.includes(`(${lvMm} mm)`), `Section 2 meta must show canonical Lv (${lvMm} mm)`);
  assert(!okRes.html.includes('Lei de Ohm'), 'Exported HTML must stay out of electrical scope');
});

// SUITE 11: Autofix Geométrico na Carga & Piso Mínimo Dinâmico na Edição
runSuite('11. Geometric Autofix on Load & Dynamic Minimum Floor Guard', () => {
  const fixturePath = path.join(ROOT, 'tests', 'fixtures', 'oversound_18_invalid.json');
  const fixture = JSON.parse(fs.readFileSync(fixturePath, 'utf8'));
  ctx.__fixture = fixture;

  // 1. Load invalid Oversound 18" (tsDia=15, B=450) WITH autofix -> auto-sanitizes without changing Vb/Fb
  vm.runInContext('applyProjectData(__fixture);', ctx);
  const packAfter = vm.runInContext('lastBuildPack', ctx);
  assert.strictEqual(packAfter.validation.valid, true, `Autofix should make Oversound 18" valid, got: ${JSON.stringify(packAfter.validation.issues)}`);
  assert(parseFloat(elements.get('wlHeightB').value) >= 488, `Expected B >= 488 after autofix, got ${elements.get('wlHeightB').value}`);
  assert.strictEqual(parseFloat(elements.get('tsDia').value), 18, 'Autofix should correct tsDia 15 -> 18');
  approx(parseFloat(elements.get('vbInput').value), 130, 0.01, 'Autofix must preserve Vb');
  approx(parseFloat(elements.get('fbInput').value), 44.62, 0.05, 'Autofix must preserve Fb');

  // 2. User tries to lower B below floor -> bounces back to minB
  elements.get('wlHeightB').value = '380';
  vm.runInContext("onWoodlockDimChange('B')", ctx);
  const bouncedB = parseFloat(elements.get('wlHeightB').value);
  assert(bouncedB >= 488, `Floor guard failed: B stayed at ${bouncedB} instead of rebounding >= 488`);
  assert(elements.get('wlAutofixBanner').innerHTML.includes('Piso mínimo'), 'Floor guard should explain minimum in banner');

  // 3. Switch presets (12" dayton & 15" jbl) -> always re-sanitizes to valid geometry
  for (const preset of ['dayton', 'jbl', 'oversound']) {
    elements.get('driverPreset').value = preset;
    vm.runInContext('loadPreset()', ctx);
    const pk = vm.runInContext('lastBuildPack', ctx);
    assert.strictEqual(pk.validation.valid, true, `Preset ${preset} failed autofix validity: ${JSON.stringify(pk.validation.issues)}`);
  }
});

// SUITE 12: Analysis Engine — Perfis de Ambiente, Slots NÃO Implementados & Invariância Física
runSuite('12. Analysis Engine (Architectural/Automotive, slots N/D, invariância física)', () => {
  // --- 12.1 Perfis: 12 slots cada (4x3), com Fase sobreposta em G4/G11/G3 e G12 no Expandido ---
  const orders = vm.runInContext('({ arch: ENV_PROFILES.architectural.order.join(","), auto: ENV_PROFILES.automotive.order.join(",") })', ctx);
  assert.strictEqual(
    orders.arch,
    'G4,G6,G1,G8,G9,G11,G13,SLOT_SPL_ROOM,G10,G2,SLOT_ROOM_GAIN,G3',
    `Architectural order diverged: ${orders.arch}`
  );
  assert.strictEqual(
    orders.auto,
    'G4,G6,G1,G8,G9,G11,G13,G5,G10,G2,G7,G3',
    `Automotive order diverged: ${orders.auto}`
  );
  const counts = vm.runInContext('({ arch: ENV_PROFILES.architectural.order.length, auto: ENV_PROFILES.automotive.order.length, uniqA: new Set(ENV_PROFILES.architectural.order).size, uniqB: new Set(ENV_PROFILES.automotive.order).size })', ctx);
  assert.strictEqual(counts.arch, 12, 'Architectural must have 12 slots');
  assert.strictEqual(counts.auto, 12, 'Automotive must have 12 slots');
  assert.strictEqual(counts.uniqA, 12, 'Architectural slots must be unique');
  assert.strictEqual(counts.uniqB, 12, 'Automotive slots must be unique');

  // Numeração visual dinâmica 1..12 por perfil (prefixo interno de CHARTS_INFO preservado) + G12 no Expandido
  const displayCheck = vm.runInContext(`({
    arch1: formatChartDisplayTitle(CHART_REGISTRY[ENV_PROFILES.architectural.order[0]], 0),
    arch8: formatChartDisplayTitle(CHART_REGISTRY[ENV_PROFILES.architectural.order[7]], 7),
    arch11: formatChartDisplayTitle(CHART_REGISTRY[ENV_PROFILES.architectural.order[10]], 10),
    arch12: formatChartDisplayTitle(CHART_REGISTRY[ENV_PROFILES.architectural.order[11]], 11),
    auto8: formatChartDisplayTitle(CHART_REGISTRY[ENV_PROFILES.automotive.order[7]], 7),
    auto11: formatChartDisplayTitle(CHART_REGISTRY[ENV_PROFILES.automotive.order[10]], 10),
    auto12: formatChartDisplayTitle(CHART_REGISTRY[ENV_PROFILES.automotive.order[11]], 11),
    internalG4: CHARTS_INFO.find(c => c.id === 'G4').title,
    hasG12Exp: Array.from(document.getElementById('expandedSelect').options).some(o => o.value === 'G12')
  })`, ctx);
  assert.strictEqual(displayCheck.arch1, '#1 Normalized Amplitude (dB)', `Arch #1 title: ${displayCheck.arch1}`);
  assert.strictEqual(displayCheck.arch8, '#8 SPL in Room (dB-SPL)', `Arch #8 title: ${displayCheck.arch8}`);
  assert.strictEqual(displayCheck.arch11, '#11 Room Gain (dB)', `Arch #11 title: ${displayCheck.arch11}`);
  assert.strictEqual(displayCheck.arch12, '#12 Free Air Impedance (Ohms)', `Arch #12 title: ${displayCheck.arch12}`);
  assert.strictEqual(displayCheck.auto8, '#8 SPL in Car (dB-SPL)', `Auto #8 title: ${displayCheck.auto8}`);
  assert.strictEqual(displayCheck.auto11, '#11 Cabin Gain Acoplado (dB)', `Auto #11 title: ${displayCheck.auto11}`);
  assert.strictEqual(displayCheck.auto12, '#12 Free Air Impedance (Ohms)', `Auto #12 title: ${displayCheck.auto12}`);
  assert.strictEqual(displayCheck.internalG4, '#4 Normalized Amplitude (dB)', 'Prefixo interno de CHARTS_INFO deve ser preservado');
  assert.strictEqual(displayCheck.hasG12Exp, true, 'G12 Acoustic Phase deve permanecer acessível no seletor Expandido');

  // --- 12.2 Registro: todo slot calculado/modelado aponta para uma série real de 900 pontos ---
  const registry = vm.runInContext('Object.keys(CHART_REGISTRY).map(id => ({ id, key: CHART_REGISTRY[id].key, av: CHART_REGISTRY[id].availability }))', ctx);
  const curves = vm.runInContext('currentCurves', ctx);
  const calculated = registry.filter(r => r.av !== 'unimplemented');
  assert.strictEqual(calculated.length, 15, `Expected 15 calculated/modeled charts (G1..G13 + RoomGain + SPLinRoom), got ${calculated.length}`);
  for (const r of calculated) {
    const arr = curves[r.key];
    assert(Array.isArray(arr) && arr.length === 900, `${r.id}: série ${r.key} ausente ou com tamanho inválido`);
    assert(arr.every(v => Number.isFinite(v)), `${r.id}: série ${r.key} contém NaN/Infinity`);
  }

  // --- 12.3 Modelo Físico de Sala (L×W×H + Waterhouse Boundary Loading) independente de Cabin Gain ---
  const rgEntry = vm.runInContext('CHART_REGISTRY.SLOT_ROOM_GAIN', ctx);
  const srEntry = vm.runInContext('CHART_REGISTRY.SLOT_SPL_ROOM', ctx);
  assert.strictEqual(rgEntry.availability, 'modeled', 'SLOT_ROOM_GAIN deve ser modeled');
  assert.strictEqual(srEntry.availability, 'modeled', 'SLOT_SPL_ROOM deve ser modeled');
  assert.strictEqual(rgEntry.key, 'G14_RoomGain', 'SLOT_ROOM_GAIN deve usar série dedicada G14_RoomGain');
  assert.strictEqual(srEntry.key, 'G15_SPLinRoom', 'SLOT_SPL_ROOM deve usar série dedicada G15_SPLinRoom');
  assert.notStrictEqual(rgEntry.key, 'G7_CabinGain', 'Room Gain jamais pode reutilizar G7_CabinGain');
  assert.notStrictEqual(srEntry.key, 'G5_SPLinCar', 'SPL in Room jamais pode reutilizar G5_SPLinCar');
  // Verifica monotonicidade física de Boundary Loading: corner > quarter > half > free em ~30 Hz
  const rg30 = vm.runInContext(`(() => {
    const out = {};
    const el = document.getElementById('roomPlacement');
    const orig = el.value;
    for (const pl of ['free', 'half', 'quarter', 'corner']) {
      el.value = pl;
      recalculate();
      const idx = currentCurves.frequencies.findIndex(f => f >= 30);
      out[pl] = currentCurves.G14_RoomGain[idx];
    }
    el.value = orig;
    recalculate();
    return out;
  })()`, ctx);
  assert(rg30.corner > rg30.quarter && rg30.quarter > rg30.half && rg30.half > rg30.free,
    `Boundary Loading fora de ordem física em 30Hz: ${JSON.stringify(rg30)}`);

  // --- 12.4 Invariância: alternar ambiente NÃO recalcula física nem toca inputs ---
  const fieldIds = ['vbInput', 'fbInput', 'tsFs', 'tsQes', 'tsQms', 'tsVas', 'tsXmax', 'boxType'];
  const fieldsBefore = fieldIds.map(id => elements.get(id).value).join('|');
  const tuneBefore = vm.runInContext('isAutoTune', ctx);
  const hpfBefore = vm.runInContext('isHpfEnabled', ctx);
  const curvesRefBefore = vm.runInContext('currentCurves', ctx);
  const snapshotBefore = JSON.stringify(curvesRefBefore);

  vm.runInContext("setAnalysisEnvironment('architectural')", ctx);
  const curvesRefArch = vm.runInContext('currentCurves', ctx);
  assert.strictEqual(curvesRefArch, curvesRefBefore, 'Alternar ambiente recalculou currentCurves (novo objeto) — Physics Core violado');
  assert.strictEqual(JSON.stringify(curvesRefArch), snapshotBefore, 'Alternar para Architectural alterou valores das séries');

  vm.runInContext("setAnalysisEnvironment('automotive')", ctx);
  assert.strictEqual(JSON.stringify(vm.runInContext('currentCurves', ctx)), snapshotBefore, 'Retorno para Automotive alterou valores das séries');
  assert.strictEqual(fieldIds.map(id => elements.get(id).value).join('|'), fieldsBefore, 'Alternar ambiente alterou inputs do projeto');
  assert.strictEqual(vm.runInContext('isAutoTune', ctx), tuneBefore, 'Alternar ambiente alterou isAutoTune');
  assert.strictEqual(vm.runInContext('isHpfEnabled', ctx), hpfBefore, 'Alternar ambiente alterou isHpfEnabled');

  // --- 12.5 Restrições físicas: detecção de violação e de estado seguro ---
  const critical = vm.runInContext(`evaluatePhysicalConstraints({
    frequencies: [20, 30, 40],
    meta: { Xmax: 5, velLimit: 17, Pe: 800, deltaT: 0, Fb: 35, boxType: 'bass-reflex' },
    G1_MaxPower: [800, 800, 800], G8_ConeExcursion: [9, 2, 1], G9_PortAirVel: [25, 5, 3], G13_GroupDelay: [5, 5, 5]
  }, 15, 200)`, ctx);
  assert(critical.some(c => c.id === 'G8' && c.code === 'EXCURSION_OVER_XMAX' && c.severity === 'critical'),
    `Esperado alerta crítico de excursão, obtido: ${JSON.stringify(critical)}`);
  assert(critical.some(c => c.id === 'G9' && c.code === 'PORT_VELOCITY_OVER_LIMIT' && c.severity === 'critical'),
    `Esperado alerta crítico de velocidade de duto, obtido: ${JSON.stringify(critical)}`);
  assert(critical.every(c => c.id !== 'SLOT_SPL_ROOM' && c.id !== 'SLOT_ROOM_GAIN'),
    'Restrições nunca podem ser atribuídas a slots não implementados');

  const safe = vm.runInContext(`evaluatePhysicalConstraints({
    frequencies: [20, 30, 40],
    meta: { Xmax: 10, velLimit: 17, Pe: 800, deltaT: 0, Fb: 35, boxType: 'bass-reflex' },
    G1_MaxPower: [800, 800, 800], G8_ConeExcursion: [2, 1, 1], G9_PortAirVel: [1, 1, 1], G13_GroupDelay: [3, 3, 3]
  }, 15, 200)`, ctx);
  assert.strictEqual(safe.length, 0, `Projeto seguro não deveria gerar alertas, obtido: ${JSON.stringify(safe)}`);

  // Restrições valem para os DOIS ambientes (mesma função pura, séries idênticas)
  const criticalInArch = vm.runInContext(`evaluatePhysicalConstraints({
    frequencies: [20, 30, 40],
    meta: { Xmax: 5, velLimit: 17, Pe: 800, deltaT: 0, Fb: 35, boxType: 'bass-reflex' },
    G1_MaxPower: [800, 800, 800], G8_ConeExcursion: [9, 2, 1], G9_PortAirVel: [25, 5, 3], G13_GroupDelay: [5, 5, 5]
  }, 15, 200).filter(c => c.severity === 'critical').map(c => c.id).sort().join(',')`, ctx);
  assert.strictEqual(criticalInArch, 'G8,G9', `Alertas críticos devem ser idênticos nos dois perfis, obtido: ${criticalInArch}`);

  // --- 12.6 G7: rótulo corrigido, física preservada ---
  const g7 = vm.runInContext('CHART_REGISTRY.G7', ctx);
  assert(/Acoplado/.test(g7.title), `G7 deve explicitar "Acoplado" no título, obtido: ${g7.title}`);
  assert.strictEqual(g7.availability, 'modeled', 'G7 é estimado por modelo físico (T_cabin)');
  assert.strictEqual(g7.key, 'G7_CabinGain', 'G7 deve manter a chave física congelada G7_CabinGain');

  // --- 12.7 Persistência do ambiente no Projeto (.json) ---
  vm.runInContext("setAnalysisEnvironment('architectural')", ctx);
  const payload = vm.runInContext('buildProjectPayload()', ctx);
  assert.strictEqual(payload.analysisEnv, 'architectural', 'buildProjectPayload deve salvar analysisEnv');
  vm.runInContext("setAnalysisEnvironment('automotive')", ctx);
  ctx.__analysisProject = payload;
  vm.runInContext('applyProjectData(__analysisProject)', ctx);
  assert.strictEqual(vm.runInContext('analysisEnv', ctx), 'architectural', 'applyProjectData deve restaurar analysisEnv');
  vm.runInContext("setAnalysisEnvironment('automotive')", ctx);
});

// SUITE 13: Fase A WoodLock CAD — Montagem Invertida, Duto Régua H/V Real & 2 Câmaras BP4/BP6
runSuite('13. WoodLock CAD Fase A (Normal/Invertida, Régua A×C4, BP4/BP6 2 Câmaras)', () => {
  // --- 13.1 Montagem Invertida: Vsub=0 no Vbruto, currentCurves bit-a-bit idêntico ---
  elements.get('driverPreset').value = 'oversound';
  vm.runInContext('loadPreset()', ctx);
  elements.get('wlMountMode').value = 'normal';
  vm.runInContext('updateWoodlock()', ctx);
  const packNorm = vm.runInContext('lastBuildPack', ctx);
  const curvesBefore = JSON.stringify(vm.runInContext('currentCurves', ctx));

  elements.get('wlMountMode').value = 'inverted';
  vm.runInContext('updateWoodlock()', ctx);
  const packInv = vm.runInContext('lastBuildPack', ctx);
  const curvesAfter = JSON.stringify(vm.runInContext('currentCurves', ctx));
  assert.strictEqual(curvesAfter, curvesBefore, 'Montagem invertida não pode alterar currentCurves');
  assert.strictEqual(packInv.acoustics.Vsub, 0, 'Montagem invertida deve zerar Vsub efetivo');
  assert(packInv.acoustics.Vbruto < packNorm.acoustics.Vbruto - 8.5,
    `Vbruto invertido (${packInv.acoustics.Vbruto}) deve descontar Vsub (~9 L) em relação ao normal (${packNorm.acoustics.Vbruto})`);
  elements.get('wlMountMode').value = 'normal';

  // --- 13.2 Duto Régua Horizontal: Baffle reduzido A×C4 + Divisória A4×R ---
  elements.get('portType').value = 'slot_wall';
  elements.get('wlSlotOrient').value = 'horizontal';
  elements.get('slotW').value = '40';
  elements.get('slotH').value = '6';
  elements.get('slotWallThick').value = '18';
  vm.runInContext('recalculate(); autofixWoodlockGeometry("teste slot"); updateWoodlock();', ctx);
  const packSlot = vm.runInContext('lastBuildPack', ctx);
  const frontPiece = packSlot.pieces.find(p => p.orient === 'FRENTE');
  const portDiv = packSlot.pieces.find(p => p.kind === 'port');
  const expectedC4 = packSlot.dimensions.B - 60 - 18;
  assert.strictEqual(frontPiece.w, packSlot.dimensions.A, `Baffle régua horizontal deve ter largura A (${packSlot.dimensions.A}), obtido ${frontPiece.w}`);
  assert.strictEqual(frontPiece.h, expectedC4, `Baffle régua horizontal deve ter altura C4 (${expectedC4}), obtido ${frontPiece.h}`);
  assert.strictEqual(portDiv.h, packSlot.acoustics.lvMm, `Divisória A4×R deve ter R === lvMm (${packSlot.acoustics.lvMm}), obtido ${portDiv.h}`);

  // --- 13.3 BP4: 2 câmaras reais (A_rear + t + A_front === A) + Divisória Interna do Falante ---
  elements.get('portType').value = 'round';
  elements.get('boxType').value = 'bp4';
  vm.runInContext('selectTopology("bp4"); updateWoodlock();', ctx);
  const packBp4 = vm.runInContext('lastBuildPack', ctx);
  assert(packBp4.acoustics.bpChambers && packBp4.acoustics.bpChambers.isBp, 'BP4 deve gerar bpChambers');
  approx(packBp4.acoustics.bpChambers.A_rear + packBp4.dimensions.t + packBp4.acoustics.bpChambers.A_front, packBp4.dimensions.A, 0.3, 'BP4 A_rear + t + A_front === A');
  assert(packBp4.pieces.some(p => p.kind === 'divider'), 'BP4 deve incluir Divisória Interna no Plano de Corte');
  assert(packBp4.baffleHoles.some(h => h.kind === 'driver' && h.panel === 'divisoria'), 'Driver em BP4 deve estar marcado na divisória interna');

  // --- 13.4 BP6 Paralelo: 2 conjuntos de dutos independentes (frontal + traseiro) ---
  vm.runInContext('selectTopology("bp6"); updateWoodlock();', ctx);
  const packBp6 = vm.runInContext('lastBuildPack', ctx);
  const portPiecesBp6 = packBp6.pieces.filter(p => p.kind === 'port');
  assert(portPiecesBp6.length >= 2, `BP6 Paralelo deve gerar 2 peças de duto (VF + VR), obtido ${portPiecesBp6.length}`);
  assert(packBp6.acoustics.lvRearMm > 0, 'BP6 Paralelo deve calcular lvRearMm > 0');

  // Restaura Oversound padrão
  elements.get('driverPreset').value = 'oversound';
  vm.runInContext('loadPreset()', ctx);
});

// SUITE 14: Fase B WoodLock CAD — Vista Explodida 3D Isométrica & Planificação 2D Procedural
runSuite('14. WoodLock CAD Fase B (Vista Explodida 3D, Planificação 2D & HTML Export)', () => {
  elements.get('driverPreset').value = 'oversound';
  vm.runInContext('loadPreset()', ctx);

  // Alterna entre os 3 modos de visualização CAD sem erro
  vm.runInContext("setWoodlockViewMode('exploded')", ctx);
  assert.strictEqual(vm.runInContext('wlViewMode', ctx), 'exploded', 'wlViewMode deve mudar para exploded');
  vm.runInContext("setWoodlockViewMode('cutplan')", ctx);
  assert.strictEqual(vm.runInContext('wlViewMode', ctx), 'cutplan', 'wlViewMode deve mudar para cutplan');
  vm.runInContext("setWoodlockViewMode('blueprint')", ctx);
  assert.strictEqual(vm.runInContext('wlViewMode', ctx), 'blueprint', 'wlViewMode deve retornar para blueprint');

  // Renderização direta em BP4 e Dutada Régua sem exceções
  for (const [box, port] of [['bass-reflex', 'slot_wall'], ['bp4', 'round'], ['bp6', 'round'], ['sealed', 'round']]) {
    elements.get('portType').value = port;
    vm.runInContext(`selectTopology('${box}'); updateWoodlock(); drawWoodlockExploded3D(lastBuildPack); drawWoodlockCutPlan2D(lastBuildPack);`, ctx);
  }

  // Restaura Oversound e verifica Vista Explodida 3D no HTML gerado
  elements.get('driverPreset').value = 'oversound';
  vm.runInContext('loadPreset()', ctx);
  const res = vm.runInContext('generateBuildPackHtml()', ctx);
  assert.strictEqual(res.ok, true, 'generateBuildPackHtml deve passar no Oversound');
  const htmlWithImgs = vm.runInContext("buildPackHtmlString(lastBuildPack, [], 'data:image/png;base64,BP', 'data:image/png;base64,EXP')", ctx);
  assert(htmlWithImgs.includes('Vista Explodida 3D Isométrica'), 'Pacote HTML deve incluir título da Vista Explodida 3D');
  assert(htmlWithImgs.includes('data:image/png;base64,EXP'), 'Pacote HTML deve embutir imagem da Vista Explodida 3D');
});

// SUITE 15: PGS Geometry & Manufacturing Engine (Módulo 1 — G01..G12, Nesting 2D, 3D Fonte Única)
runSuite('15. PGS Geometry Core (G01-G12, Nesting 2D 2750x1830, 3D Explosão 0%-100%)', () => {
  const cases = [
    { name: 'Oversound Bass-Reflex Redondo', box: 'bass-reflex', port: 'round', ductDia: '6.0', numDucts: '2' },
    { name: 'Oversound Bass-Reflex Régua Horiz.', box: 'bass-reflex', port: 'slot_wall', ductDia: '6.0', numDucts: '2' },
    { name: 'Oversound Selada', box: 'sealed', port: 'round', ductDia: '6.0', numDucts: '2' },
    { name: 'Oversound BP4', box: 'bp4', port: 'round', ductDia: '4.0', numDucts: '2' },
    { name: 'Oversound BP6 Paralelo', box: 'bp6', port: 'round', ductDia: '4.0', numDucts: '2' }
  ];

  for (const tc of cases) {
    elements.get('driverPreset').value = 'oversound';
    vm.runInContext('loadPreset()', ctx);
    vm.runInContext(`selectTopology('${tc.box}');`, ctx);
    elements.get('portType').value = tc.port;
    elements.get('ductDia').value = tc.ductDia;
    elements.get('numDucts').value = tc.numDucts;
    if (tc.box === 'bp4' || tc.box === 'bp6') {
      vm.runInContext('setTuningMode(false);', ctx);
      elements.get('vbInput').value = '60';
      elements.get('vrInput').value = '80';
      elements.get('fbInput').value = '55.0';
    }
    vm.runInContext("recalculate(); autofixWoodlockGeometry('pgs test'); updateWoodlock();", ctx);
    const geom = vm.runInContext('lastBuildPack.geometry', ctx);
    assert(geom && geom.schema === 'bassforge-pgs/v1', `${tc.name}: geometry schema ausente`);
    assert.strictEqual(geom.validation.length, 12, `${tc.name}: esperado 12 checks G01..G12`);
    const failedChecks = geom.validation.filter(v => !v.pass);
    assert.strictEqual(failedChecks.length, 0, `${tc.name}: falhas PGS: ${JSON.stringify(failedChecks)}`);

    // Nesting 2D: nenhuma peça fora da chapa 2750x1830 e zero sobreposição na chapa 0
    const nest = geom.manufacturing.sheetLayout;
    assert(nest.sheetsCount >= 1 && nest.utilizationPct > 0, `${tc.name}: nesting inválido`);
    const s0 = nest.placements.filter(pl => pl.sheetIdx === 0);
    for (let i = 0; i < s0.length; i++) {
      assert(s0[i].x + s0[i].w <= nest.sheetW + 0.1 && s0[i].y + s0[i].h <= nest.sheetH + 0.1,
        `${tc.name}: peça ${s0[i].partId} excede limites da chapa`);
      for (let j = i + 1; j < s0.length; j++) {
        const a = s0[i], b = s0[j];
        const overlap = !(a.x + a.w <= b.x + 0.1 || b.x + b.w <= a.x + 0.1 || a.y + a.h <= b.y + 0.1 || b.y + b.h <= a.y + 0.1);
        assert.strictEqual(overlap, false, `${tc.name}: sobreposição no nesting entre ${a.partId} e ${b.partId}`);
      }
    }
  }

  // Controle de explosão 0% -> 50% -> 100% e visualização Nesting 2D sem erro
  vm.runInContext("setWoodlockViewMode('exploded'); setWoodlockExplode(0); setWoodlockExplode(0.5); setWoodlockExplode(1); setWoodlockViewMode('nesting'); setWoodlockViewMode('blueprint');", ctx);
  const html = vm.runInContext('generateBuildPackHtml().html', ctx);
  assert(html.includes('Sequência de Montagem') && html.includes('G01–G12'), 'Pacote HTML deve incluir Sequência de Montagem e Auditoria PGS');

  // Restaura Oversound padrão
  elements.get('driverPreset').value = 'oversound';
  vm.runInContext('loadPreset()', ctx);
});

// SUITE 16: Módulos 5 & 6 — Planar Horn (Quadrado & Triângulo), Travamentos 6-Eixos e Baffle Infinito (Free-Air)
runSuite('16. Planar Horn (Quadrado/Triângulo), Bracing 6-Eixos & Free-Air (PGS G01-G12)', () => {
  // 16A. Baffle Infinito (Free-Air): alpha=0, Fc=Fs, Qtc=Qts, 1 painel único, aviso FREE_AIR_ISOLATION, PGS 12/12
  elements.get('driverPreset').value = 'oversound';
  vm.runInContext('loadPreset()', ctx);
  vm.runInContext("selectTopology('free-air'); updateWoodlock();", ctx);
  const faPack = vm.runInContext('lastBuildPack', ctx);
  const faCurves = vm.runInContext('currentCurves', ctx);
  assert.strictEqual(faPack.acoustics.boxType, 'free-air', 'boxType deve ser free-air');
  assert.strictEqual(elements.get('kpiAlfaVal').textContent, '0.00', `Free-Air alpha deve ser 0.00 (obtido ${elements.get('kpiAlfaVal').textContent})`);
  assert(Math.abs(faCurves.meta.fc - faPack.driver.Fs) < 0.05, `Free-Air Fc deve igualar Fs (${faCurves.meta.fc} vs ${faPack.driver.Fs})`);
  const qtsExp = (faPack.driver.Qms * faPack.driver.Qes) / (faPack.driver.Qms + faPack.driver.Qes);
  assert(Math.abs(parseFloat(elements.get('kpi1Val').textContent) - qtsExp) < 0.005, `Free-Air Qtc deve igualar Qts (${elements.get('kpi1Val').textContent} vs ${qtsExp.toFixed(3)})`);
  assert.strictEqual(faPack.pieces.length, 1, `Free-Air deve gerar exatamente 1 painel (obtido ${faPack.pieces.length})`);
  assert(faPack.validation.issues.some(i => i.code === 'FREE_AIR_ISOLATION'), 'Free-Air deve emitir aviso FREE_AIR_ISOLATION');
  const faFail = faPack.geometry.validation.filter(v => !v.pass);
  assert.strictEqual(faFail.length, 0, `Free-Air PGS falhou: ${JSON.stringify(faFail)}`);

  // 16B. Planar Horn Quadrado: CG > C, Baffle A×C4 e Divisória Boca Planar A4×R, PGS 12/12
  elements.get('wlPlanarStyle').value = 'square';
  vm.runInContext("selectTopology('planar'); updateWoodlock();", ctx);
  const sqPack = vm.runInContext('lastBuildPack', ctx);
  assert(sqPack.acoustics.planarGeom && sqPack.acoustics.planarGeom.style === 'square', 'planarGeom.style deve ser square');
  assert(sqPack.dimensions.CG > sqPack.dimensions.C_top, `Planar Quadrado deve ter CG (${sqPack.dimensions.CG}) > C (${sqPack.dimensions.C_top})`);
  assert(sqPack.pieces.some(p => /Baffle Planar Recuado/.test(p.name)), 'Planar Quadrado deve ter Baffle Recuado A×C4');
  assert(sqPack.pieces.some(p => /Divisória Boca Planar/.test(p.name)), 'Planar Quadrado deve ter Divisória A4×R');
  const sqFail = sqPack.geometry.validation.filter(v => !v.pass);
  assert.strictEqual(sqFail.length, 0, `Planar Quadrado PGS falhou: ${JSON.stringify(sqFail)}`);

  // 16C. Planar Horn Triângulo: Baffle Octogonal 4×45° + 4× Parede Triangular Chanfrada V×Z, PGS 12/12
  elements.get('wlPlanarStyle').value = 'triangle';
  vm.runInContext('updateWoodlock();', ctx);
  const triPack = vm.runInContext('lastBuildPack', ctx);
  assert(triPack.acoustics.planarGeom && triPack.acoustics.planarGeom.style === 'triangle', 'planarGeom.style deve ser triangle');
  assert(triPack.pieces.some(p => /Baffle Octogonal Planar/.test(p.name) && p.bev === 45), 'Planar Triângulo deve ter Baffle Octogonal 45°');
  const triWall = triPack.pieces.find(p => /Parede Triangular Chanfrada/.test(p.name));
  assert(triWall && triWall.qty === 4 && triWall.bev === 45, 'Planar Triângulo deve ter 4× Parede Triangular Chanfrada 45°');
  const triFail = triPack.geometry.validation.filter(v => !v.pass);
  assert.strictEqual(triFail.length, 0, `Planar Triângulo PGS falhou: ${JSON.stringify(triFail)}`);

  // 16D. Travamentos Estruturais 6-Eixos: ativa FF, TB e LR, verifica peças individuais e fechamento G07
  vm.runInContext("selectTopology('bass-reflex');", ctx);
  elements.get('wlBraceFF').checked = true;
  elements.get('wlBraceTB').checked = true;
  elements.get('wlBraceLR').checked = true;
  vm.runInContext('onWoodlockBracingChange();', ctx);
  const brPack = vm.runInContext('lastBuildPack', ctx);
  assert.strictEqual(elements.get('wlBattens').value, '3', 'wlBattens deve sincronizar para 3 com 3 eixos marcados');
  const battenPieces = brPack.pieces.filter(p => p.kind === 'batten');
  assert.strictEqual(battenPieces.length, 3, 'Devem existir 3 peças individuais de sarrafo por eixo');
  assert(battenPieces.some(p => p.orient === 'TRAVA_FF') && battenPieces.some(p => p.orient === 'TRAVA_LR'), 'Eixos FF e LR devem estar no BOM');
  const brFail = brPack.geometry.validation.filter(v => !v.pass);
  assert.strictEqual(brFail.length, 0, `Bracing 6-eixos PGS falhou: ${JSON.stringify(brFail)}`);

  // Limpa checkboxes e restaura Oversound padrão
  elements.get('wlBraceFF').checked = false;
  elements.get('wlBraceTB').checked = false;
  elements.get('wlBraceLR').checked = false;
  elements.get('wlPlanarStyle').value = 'square';
  elements.get('driverPreset').value = 'oversound';
  vm.runInContext('loadPreset()', ctx);
});

// SUITE 17: Exportador CAD DXF R12 (1:1 em mm) — Todas as Topologias
runSuite('17. Exportador CAD DXF R12 1:1 (Camadas, Nesting, Baffle & Corte Lateral)', () => {
  const cases = [
    ['bass-reflex', 'square'],
    ['sealed', 'square'],
    ['planar', 'square'],
    ['planar', 'triangle'],
    ['free-air', 'square']
  ];
  for (const [topo, pStyle] of cases) {
    elements.get('driverPreset').value = 'oversound';
    vm.runInContext('loadPreset()', ctx);
    elements.get('wlPlanarStyle').value = pStyle;
    vm.runInContext(`selectTopology('${topo}'); updateWoodlock();`, ctx);
    const dxf = vm.runInContext('buildPgsDxfString(lastBuildPack)', ctx);
    assert(dxf.includes('AC1009') && dxf.trim().endsWith('EOF'), `${topo}/${pStyle}: DXF deve ter header AC1009 e EOF`);
    assert(!dxf.includes('NaN'), `${topo}/${pStyle}: DXF não pode conter NaN`);
    for (const lyr of ['CHAPA_MDF', 'PECAS_CORTE', 'BAFFLE_FURACAO', 'VISTA_LATERAL', 'TEXTO_COTAS', 'COTAS_DIM']) {
      assert(dxf.includes(lyr), `${topo}/${pStyle}: camada ${lyr} ausente no DXF`);
    }
    assert(dxf.includes('\r\nCIRCLE\r\n'), `${topo}/${pStyle}: DXF deve conter CIRCLE de furação do driver`);
    assert(dxf.includes('\r\nDIMENSION\r\n'), `${topo}/${pStyle}: DXF deve conter cotas lineares DIMENSION nativas`);
    const dxf3d = vm.runInContext('buildPgs3dDxfString(lastBuildPack, 0.5)', ctx);
    assert(dxf3d.includes('\r\n3DFACE\r\n') && dxf3d.includes('PAINEIS_3D') && !dxf3d.includes('NaN'), `${topo}/${pStyle}: DXF 3D deve gerar 3DFACE válido sem NaN`);
    const obj3d = vm.runInContext('buildPgsObjString(lastBuildPack, 0.0)', ctx);
    assert(obj3d.includes('o P_FRONT_BAFFLE') && obj3d.includes('\nv ') && obj3d.includes('\nf ') && !obj3d.includes('NaN'), `${topo}/${pStyle}: OBJ 3D sólido deve gerar vértices e faces válidos sem NaN`);
  }
  elements.get('wlPlanarStyle').value = 'square';
  elements.get('driverPreset').value = 'oversound';
  vm.runInContext('loadPreset()', ctx);
});

// SUITE 18: Alinhamento PGS Duto Régua + Exportador de Macro FreeCAD (.FCMacro)
runSuite('18. Alinhamento PGS Duto Régua & Exportador Macro FreeCAD (.FCMacro)', () => {
  elements.get('driverPreset').value = 'oversound';
  vm.runInContext('loadPreset()', ctx);
  elements.get('portType').value = 'slot_wall';
  vm.runInContext("selectTopology('bass-reflex'); recalculate(); autofixWoodlockGeometry('s18'); updateWoodlock();", ctx);
  const slotPack = vm.runInContext('lastBuildPack', ctx);
  const t = slotPack.dimensions.t;
  const slotHole = slotPack.baffleHoles.find(h => h.kind === 'port' && h.shape === 'slot');
  const portPart = slotPack.geometry.parts.find(p => p.kind === 'port');
  const frontPart = slotPack.geometry.parts.find(p => p.id === 'P_FRONT_BAFFLE');
  assert(slotHole && portPart && frontPart, 'Dutada régua deve possuir recorte slot, peça port e baffle frontal');
  approx(portPart.origin[1], t + slotHole.h, 0.2, 'Divisória régua horizontal deve iniciar exatamente em y = t + slotH');
  approx(portPart.origin[1] + portPart.size[1], frontPart.origin[1], 0.2, 'Topo da divisória régua deve encostar exatamente na base do baffle reduzido');

  const macro0 = vm.runInContext('buildFreeCadMacroString(lastBuildPack, 0.0)', ctx);
  const macro1 = vm.runInContext('buildFreeCadMacroString(lastBuildPack, 1.0)', ctx);
  assert(macro0.includes('PACK_JSON = r\'\'\'') && macro0.includes('EXPLODE_RATIO = 0.00') && macro0.includes('make_planar_chamfers'), 'Macro FreeCAD 0% deve ser válida e autocontida');
  assert(macro1.includes('EXPLODE_RATIO = 1.00') && !macro1.includes('NaN'), 'Macro FreeCAD 100% explodida deve ser válida sem NaN');

  elements.get('portType').value = 'round';
  elements.get('driverPreset').value = 'oversound';
  vm.runInContext('loadPreset()', ctx);
});

// SUITE 19: Expansão CAD 3D P1 — Trapézio, BP6 Paralela, Duto Triângulo & Duto Régua Vertical
runSuite('19. Expansão CAD 3D P1 (Trapézio, BP6 Paralela, Duto Triângulo & Régua Vertical)', () => {
  // 19.1 Trapézio 15°
  elements.get('driverPreset').value = 'oversound';
  vm.runInContext('loadPreset()', ctx);
  elements.get('wlShape').value = 'trapezoidal';
  elements.get('wlAngle').value = '15';
  vm.runInContext("selectTopology('sealed'); recalculate(); autofixWoodlockGeometry('s19_trap'); updateWoodlock();", ctx);
  const trapPack = vm.runInContext('lastBuildPack', ctx);
  assert.strictEqual(trapPack.geometry.envelope.shape, 'trapezoidal', 'Envelope PGS deve marcar trapezoidal');
  assert(trapPack.dimensions.C_top < trapPack.dimensions.D_bot - 50, 'Trapézio deve ter C_top < D_bot');
  const pTop = trapPack.geometry.parts.find(p => p.id === 'P_TOP');
  const pSides = trapPack.geometry.parts.find(p => p.id === 'P_SIDES');
  const pRear = trapPack.geometry.parts.find(p => p.id === 'P_REAR');
  const pFrontCap = trapPack.geometry.parts.find(p => p.id === 'P_FRONT_BAFFLE');
  const expectedTopFront = (pFrontCap && pFrontCap.size[1] >= trapPack.geometry.envelope.E - 0.5)
    ? (trapPack.geometry.envelope.D_ext - trapPack.geometry.material.thickness)
    : trapPack.geometry.envelope.D_ext;
  approx(pTop.origin[2] + pTop.size[2], expectedTopFront, 0.3, 'P_TOP trapezoidal deve alinhar atrás da tampa frontal (D_ext-t) ou à frente D_ext');
  assert(pSides.trapezoid && pRear.trapezoid, 'P_SIDES e P_REAR devem carregar metadados trapezoidais');
  elements.get('wlShape').value = 'rectangular';

  // 19.2 Duto Régua Vertical
  elements.get('portType').value = 'slot_wall';
  elements.get('wlSlotOrient').value = 'vertical';
  elements.get('slotW').value = '58';
  elements.get('slotH').value = '7';
  vm.runInContext("selectTopology('bass-reflex'); recalculate(); autofixWoodlockGeometry('s19_sv'); updateWoodlock();", ctx);
  const svPack = vm.runInContext('lastBuildPack', ctx);
  const svFront = svPack.geometry.parts.find(p => p.id === 'P_FRONT_BAFFLE');
  const svPort = svPack.geometry.parts.find(p => p.kind === 'port');
  approx(svFront.origin[0] + svFront.size[0], svPack.geometry.envelope.F - svPack.dimensions.t, 0.2, 'Baffle régua vertical deve encostar na lateral direita x = F - t');
  approx(svPort.origin[0] + svPort.size[0], svFront.origin[0], 0.2, 'Divisória régua vertical à esquerda deve encostar na borda esquerda do baffle');
  elements.get('wlSlotOrient').value = 'horizontal';

  // 19.3 Duto Triângulo Bass-Reflex
  elements.get('portType').value = 'triangle';
  elements.get('triCount').value = '4';
  elements.get('triA').value = '14';
  elements.get('triB').value = '14';
  vm.runInContext("selectTopology('bass-reflex'); recalculate(); autofixWoodlockGeometry('s19_tri'); updateWoodlock();", ctx);
  const triPack = vm.runInContext('lastBuildPack', ctx);
  const triPort = triPack.geometry.parts.find(p => p.kind === 'port');
  const triCuts = triPack.geometry.cutouts.filter(c => c.shape === 'triangle');
  assert(triPort && triPort.triMeta && triPort.triMeta.count === 4, 'Duto triângulo deve exportar triMeta com 4 cantos');
  assert.strictEqual(triCuts.length, 4, 'Baffle deve possuir 4 cutouts triangulares');

  // 19.4 BP6 Paralela (2 câmaras dutadas no tampo)
  elements.get('portType').value = 'round';
  vm.runInContext("selectTopology('bp6'); setTuningMode(false);", ctx);
  elements.get('vbInput').value = '60';
  elements.get('vrInput').value = '80';
  elements.get('fbInput').value = '55.0';
  elements.get('ductDia').value = '4.0';
  elements.get('numDucts').value = '2';
  elements.get('fbVrInput').value = '35.0';
  vm.runInContext("recalculate(); autofixWoodlockGeometry('s19_bp6p'); updateWoodlock();", ctx);
  const bp6pPack = vm.runInContext('lastBuildPack', ctx);
  const rearPort = bp6pPack.geometry.parts.find(p => p.id === 'P_PORT_REAR');
  assert(rearPort && rearPort.bpTopRound, 'BP6 Paralela deve gerar P_PORT_REAR no tampo superior');
  assert.strictEqual(bp6pPack.validation.valid, true, 'BP6 Paralela após autofix deve ser 100% válida');

  elements.get('driverPreset').value = 'oversound';
  vm.runInContext('loadPreset()', ctx);
});

// SUITE 20: Cobertura Completa Árvore 01..08 (2 Subs + P_CENTER_DIV, Duto Único V/R, BP4/BP6 Duto Quadrado, Planar/BP6 Trapézio)
runSuite('20. Árvore Completa 01..08 (2 Subs, Duto Único, BP Duto Quadrado, Trapézio Universal)', () => {
  // 20.1 Selada 2 Subs com P_CENTER_DIV
  elements.get('driverPreset').value = 'oversound';
  vm.runInContext('loadPreset()', ctx);
  elements.get('simNumDrivers').value = '2';
  elements.get('wlPortLayout').value = 'standard';
  elements.get('wlShape').value = 'rectangular';
  elements.get('vbInput').value = '260';
  vm.runInContext("selectTopology('sealed'); recalculate(); autofixWoodlockGeometry('s20_2s'); updateWoodlock();", ctx);
  const s2Pack = vm.runInContext('lastBuildPack', ctx);
  assert.strictEqual(s2Pack.validation.valid, true, 'Selada 2 Subs deve ser válida');
  assert(s2Pack.geometry.parts.some(p => p.id === 'P_CENTER_DIV'), 'Selada 2 Subs deve gerar P_CENTER_DIV');
  assert.strictEqual(s2Pack.geometry.cutouts.filter(c => c.kind === 'driver').length, 2, 'Selada 2 Subs deve ter 2 furos de driver');

  // 20.2 Duto Único Vertical Central (2 Subs)
  elements.get('portType').value = 'slot_wall';
  elements.get('wlSlotOrient').value = 'vertical';
  elements.get('wlPortLayout').value = 'center_shared';
  elements.get('vbInput').value = '280';
  elements.get('slotW').value = '50';
  elements.get('slotH').value = '12';
  vm.runInContext("selectTopology('bass-reflex'); setTuningMode(false);", ctx);
  elements.get('fbInput').value = '36.0';
  vm.runInContext("recalculate(); autofixWoodlockGeometry('s20_uv'); updateWoodlock();", ctx);
  const uvPack = vm.runInContext('lastBuildPack', ctx);
  const uvFront = uvPack.geometry.parts.find(p => p.id === 'P_FRONT_BAFFLE');
  const uvPort = uvPack.geometry.parts.find(p => p.kind === 'port');
  assert.strictEqual(uvPack.validation.valid, true, 'Duto Único Vertical deve ser válido');
  assert(uvFront && uvFront.frontSplit, 'Duto Único Vertical deve dividir P_FRONT_BAFFLE em 2 painéis');
  assert(uvPort && uvPort.sharedCenterSlot, 'Duto Único Vertical deve exportar sharedCenterSlot (2 paredes paralelas)');
  elements.get('wlPortLayout').value = 'standard';
  elements.get('wlSlotOrient').value = 'horizontal';

  // 20.3 BP6 Paralelo Duto Quadrado de Topo
  elements.get('simNumDrivers').value = '1';
  elements.get('portType').value = 'slot_wall';
  elements.get('slotW').value = '40';
  elements.get('slotH').value = '6';
  vm.runInContext("selectTopology('bp6'); setTuningMode(false);", ctx);
  elements.get('vbInput').value = '70';
  elements.get('vrInput').value = '90';
  elements.get('fbInput').value = '58.0';
  elements.get('fbVrInput').value = '42.0';
  vm.runInContext("recalculate(); autofixWoodlockGeometry('s20_bp6q'); updateWoodlock();", ctx);
  const bp6qPack = vm.runInContext('lastBuildPack', ctx);
  const bp6qSides = bp6qPack.geometry.parts.find(p => p.id === 'P_SIDES');
  const bp6qTop = bp6qPack.geometry.parts.find(p => p.id === 'P_TOP');
  assert.strictEqual(bp6qPack.validation.valid, true, 'BP6 Paralelo Duto Quadrado deve ser válido');
  assert(bp6qSides && bp6qSides.leftTopExtend && bp6qSides.rightTopExtend, 'BP6 Paralelo Duto Quadrado deve estender ambas as laterais (BM = B + t)');
  assert(bp6qTop && bp6qTop.size[0] < bp6qPack.geometry.envelope.F - 100, 'BP6 Paralelo Duto Quadrado deve reduzir tampo superior F2');

  // 20.3b BP4 Duto Quadrado de Topo - paridade do Tampo Superior Reduzido [F2] entre BOM (05c), PGS/3D (06) e DXF (07b)
  elements.get('simNumDrivers').value = '1';
  elements.get('portType').value = 'slot_wall';
  elements.get('slotW').value = '40';
  elements.get('slotH').value = '6';
  vm.runInContext("selectTopology('bp4'); setTuningMode(false);", ctx);
  elements.get('vbInput').value = '70';
  elements.get('fbInput').value = '58.0';
  vm.runInContext("recalculate(); autofixWoodlockGeometry('s20_bp4q'); updateWoodlock();", ctx);
  const bp4qPack = vm.runInContext('lastBuildPack', ctx);
  const bp4qTop = bp4qPack.geometry.parts.find(p => p.id === 'P_TOP');
  const bp4qMeta = bp4qPack.acoustics.bpChambers && bp4qPack.acoustics.bpChambers.topPanel;
  const bp4qPiece = (bp4qPack.pieces || []).find(p => p.orient === 'CIMA');
  assert(bp4qMeta && Array.isArray(bp4qMeta.panels) && bp4qMeta.panels.length === 1, 'BP4 Duto Quadrado deve exportar topPanel com 1 painel F2');
  const bp4qF2 = bp4qPack.dimensions.F_ext - bp4qPack.acoustics.bpChambers.slotWidthMm - bp4qPack.dimensions.t;
  approx(bp4qMeta.w, Math.max(100, bp4qF2), 0.6, 'F2 deve ser F - slotW - t');
  assert(bp4qPiece && Math.abs(bp4qPiece.w - bp4qMeta.w) < 0.2, `BOM deve usar o mesmo F2 do topPanel (${bp4qPiece && bp4qPiece.w} vs ${bp4qMeta.w})`);
  assert(bp4qTop && Math.abs(bp4qTop.size[0] - bp4qMeta.w) < 0.2, `PGS/3D deve usar o mesmo F2 do BOM (${bp4qTop && bp4qTop.size[0]} vs ${bp4qMeta.w})`);
  assert(bp4qTop && Math.abs(bp4qTop.origin[0] - bp4qMeta.panels[0].x) < 0.2, 'PGS/3D deve usar o mesmo offset X do topPanel');
  const bp4qGauge = vm.runInContext('getBpTopGaugePanels(lastBuildPack)', ctx);
  assert(bp4qGauge && bp4qGauge.panels.length === 1
    && Math.abs(bp4qGauge.panels[0].w - bp4qMeta.w) < 0.2
    && Math.abs(bp4qGauge.panels[0].x - bp4qMeta.panels[0].x) < 0.2,
    'Gabarito DXF deve usar o mesmo painel F2 (largura e offset) do BOM');
  const bp4qDxf = vm.runInContext('buildPgsDxfString(lastBuildPack)', ctx);
  assert(bp4qDxf.includes(`F2=${Math.round(bp4qMeta.w)}`), 'Gabarito DXF deve rotular o tampo reduzido com o F2 real');

  // 20.4 Planar Quadrado Trapezoidal
  elements.get('wlShape').value = 'trapezoidal';
  elements.get('wlAngle').value = '12';
  elements.get('wlPlanarStyle').value = 'square';
  elements.get('vbInput').value = '140';
  vm.runInContext("setTuningMode(true); selectTopology('planar'); recalculate(); autofixWoodlockGeometry('s20_pt'); updateWoodlock();", ctx);
  const ptPack = vm.runInContext('lastBuildPack', ctx);
  assert.strictEqual(ptPack.validation.valid, true, 'Planar Quadrado Trapezoidal deve ser válido');
  assert.strictEqual(ptPack.geometry.envelope.shape, 'trapezoidal', 'Planar Trapezoidal deve preservar envelope trapezoidal');
  assert(ptPack.dimensions.C_top < ptPack.dimensions.D_bot - 40, 'Planar Trapezoidal deve ter C_top < D_bot');

  // Restaura estado padrão
  elements.get('wlShape').value = 'rectangular';
  elements.get('simNumDrivers').value = '1';
  elements.get('portType').value = 'round';
  elements.get('driverPreset').value = 'oversound';
  vm.runInContext('loadPreset()', ctx);
});

// SUITE 21: Módulos 09 (Bracing 6-Eixos + Window Brace) e 10 (Alojamento Veicular DIV/CXRODAS/BARRA)
runSuite('21. Módulos 09 & 10 (Bracing 6-Eixos + Window Brace, Matriz DIV Meia-Madeira, CXRODAS & BARRA)', () => {
  const bIds = ['wlBraceFF', 'wlBraceTB', 'wlBraceLR', 'wlBraceCross', 'wlBraceBaffle', 'wlBraceRear'];
  // 21.1 Bracing 6-eixos completo (1_1_1_1_1_1) em Trapézio + Window Brace 5 furos
  elements.get('driverPreset').value = 'oversound';
  vm.runInContext('loadPreset()', ctx);
  elements.get('wlShape').value = 'trapezoidal';
  elements.get('wlAngle').value = '12';
  bIds.forEach(id => { elements.get(id).checked = true; });
  elements.get('wlBattens').value = '6';
  vm.runInContext("selectTopology('sealed'); recalculate(); autofixWoodlockGeometry('s21_br'); updateWoodlock();", ctx);
  const brPack = vm.runInContext('lastBuildPack', ctx);
  assert.strictEqual(brPack.validation.valid, true, 'Bracing 6-eixos trapezoidal deve ser válido');
  const winPart = brPack.geometry.parts.find(p => p.id === 'P_BRACE_CROSS');
  assert(winPart && winPart.braceMeta && winPart.braceMeta.isWindow && winPart.braceMeta.holesCount === 5,
    'Window Brace trapezoidal deve exportar braceMeta.isWindow com 5 furos');
  const braceParts = brPack.geometry.parts.filter(p => p.kind === 'batten');
  assert.strictEqual(braceParts.length, 6, 'Devem existir 6 peças individuais P_BRACE_*');
  bIds.forEach(id => { elements.get(id).checked = false; });
  elements.get('wlBattens').value = '0';

  // 21.2 Alojamento Veicular Completo (Matriz 3x4 + CXRODAS + BARRA)
  elements.get('wlShape').value = 'rectangular';
  elements.get('wlMatrixCols').value = '3';
  elements.get('wlMatrixRows').value = '4';
  elements.get('wlWheelArch').checked = true;
  elements.get('wlProtectBar').checked = true;
  elements.get('wlWidthA').value = '1050';
  elements.get('wlHeightB').value = '720';
  elements.get('vbInput').value = '300';
  vm.runInContext("recalculate(); autofixWoodlockGeometry('s21_aloj'); updateWoodlock();", ctx);
  const alPack = vm.runInContext('lastBuildPack', ctx);
  assert.strictEqual(alPack.validation.valid, true, 'Alojamento completo deve ser válido');
  assert(alPack.geometry.parts.some(p => p.id === 'P_MATRIX_V' && p.qty === 2), 'Matriz 3x4 deve gerar 2 divisórias verticais');
  assert(alPack.geometry.parts.some(p => p.id === 'P_MATRIX_H' && p.qty === 3), 'Matriz 3x4 deve gerar 3 divisórias horizontais');
  assert(alPack.geometry.parts.some(p => p.id === 'P_WHEEL_ARCH'), 'CXRODAS deve gerar P_WHEEL_ARCH');
  assert(alPack.geometry.parts.some(p => p.id === 'P_PROTECT_BAR'), 'BARRA deve gerar P_PROTECT_BAR');

  // Restaura estado padrão
  elements.get('wlMatrixCols').value = '1';
  elements.get('wlMatrixRows').value = '1';
  elements.get('wlWheelArch').checked = false;
  elements.get('wlProtectBar').checked = false;
  elements.get('driverPreset').value = 'oversound';
  vm.runInContext('loadPreset()', ctx);
});

// SUITE 22: Motor Físico Acoplado Band-Pass (BP4, BP6 Paralela) & Parâmetros Clássicos (Q't, DF, S, Pa)
runSuite('22. Band-Pass Coupled Physics (BP4, BP6 Parallel) & Q\'t / DF / S / Pa Synthesis', () => {
  const nearestIdx = (freqs, target) => freqs.reduce((best, f, i) => (Math.abs(f - target) < Math.abs(freqs[best] - target) ? i : best), 0);

  // 22.1 BP4 Butterworth B4 (S=0.707, Pa=0dB) no Oversound 18" (Le=0 para protótipo clássico Small; jωLe verificado em seguida)
  elements.get('driverPreset').value = 'oversound';
  vm.runInContext('loadPreset()', ctx);
  elements.get('tsLe').value = '0';
  vm.runInContext("selectTopology('bp4')", ctx);
  elements.get('bpAlignPreset').value = 'butterworth';
  vm.runInContext('onBpAlignPresetChange(); applyBandPassSynthesis();', ctx);

  const cB4 = vm.runInContext('currentCurves', ctx);
  const mB4 = cB4.meta.bpMetrics;
  assert(mB4, 'BP4 deve preencher currentCurves.meta.bpMetrics');
  approx(mB4.sFactor, 0.707, 0.015, 'BP4 Butterworth S');
  approx(mB4.qtPrime, 0.707, 0.015, 'BP4 Butterworth Q\'t');
  approx(mB4.df, 1.414, 0.03, 'BP4 Butterworth DF');
  approx(mB4.symRatio, 1.00, 0.02, 'BP4 Butterworth simetria Fb/Fc');
  assert(mB4.paCenterDb > -2.1 && mB4.paCenterDb < 0.6, `BP4 Butterworth Pa central esperado ~0 dB (com perdas QL=7), obtido ${mB4.paCenterDb.toFixed(2)} dB`);
  assert(mB4.rippleDb < 0.6, `BP4 Butterworth ripple deve ser <0.6 dB, obtido ${mB4.rippleDb.toFixed(2)} dB`);

  // Inclinações assintóticas BP4: +12 dB/oit (HP) e -12 dB/oit (LP)
  const i10 = nearestIdx(cB4.frequencies, 10), i20 = nearestIdx(cB4.frequencies, 20);
  const i500 = nearestIdx(cB4.frequencies, 500), i1000 = nearestIdx(cB4.frequencies, 1000);
  const slopeLow4 = cB4.G4_NormAmp[i20] - cB4.G4_NormAmp[i10];
  const slopeHi4 = cB4.G4_NormAmp[i1000] - cB4.G4_NormAmp[i500];
  assert(slopeLow4 > 11.0 && slopeLow4 < 15.5, `BP4 roll-off grave esperado ~+12 dB/oit, obtido ${slopeLow4.toFixed(2)}`);
  assert(slopeHi4 < -11.0 && slopeHi4 > -13.5, `BP4 roll-off agudo esperado ~-12 dB/oit, obtido ${slopeHi4.toFixed(2)}`);

  // Impedância complexa real BP4: vale em Fb próximo a Re, flanqueado por 2 picos reais > 2*Re
  const iFb4 = nearestIdx(cB4.frequencies, cB4.meta.Fb);
  const zAtFb4 = cB4.G11_InBoxZ[iFb4];
  const zPeakLow = Math.max(...cB4.G11_InBoxZ.slice(0, iFb4));
  const zPeakHigh = Math.max(...cB4.G11_InBoxZ.slice(iFb4 + 1));
  assert(zAtFb4 < cB4.meta.Re * 1.35, `BP4 vale de impedância em Fb (${zAtFb4.toFixed(2)}Ω) deve aproximar Re (${cB4.meta.Re}Ω)`);
  assert(zPeakLow > cB4.meta.Re * 2.0 && zPeakHigh > cB4.meta.Re * 2.0, `BP4 deve exibir 2 picos reais de impedância (${zPeakLow.toFixed(1)}Ω / ${zPeakHigh.toFixed(1)}Ω)`);
  assert(cB4.meta.minEpdrVal > 0 && cB4.meta.minEpdrVal <= cB4.meta.Re * 1.05, `BP4 EPDR mínimo inválido: ${cB4.meta.minEpdrVal}`);

  // Proteção sub-grave real da câmara traseira selada (excursão finita e estabilizada em 10 Hz)
  assert(cB4.G8_ConeExcursion[0] > 0 && cB4.G8_ConeExcursion[0] < 100, `BP4 excursão em 10 Hz deve estabilizar, obtido ${cB4.G8_ConeExcursion[0]}`);
  assert(Math.max(...cB4.G9_PortAirVel) > 0.5, 'BP4 velocidade real de duto deve ser positiva');
  assert(elements.get('bpTelemetryBox').innerHTML.includes("Q't:") && elements.get('bpTelemetryBox').innerHTML.includes('DF:'), 'UI bpTelemetryBox deve exibir Q\'t e DF');

  // 22.2 BP4 Chebyshev SPL (S=0.50, Pa=+3dB): maior ganho e banda mais estreita que Butterworth
  elements.get('bpAlignPreset').value = 'chebyshev_spl';
  vm.runInContext('onBpAlignPresetChange(); applyBandPassSynthesis();', ctx);
  const mCheb = vm.runInContext('currentCurves.meta.bpMetrics', ctx);
  approx(mCheb.sFactor, 0.500, 0.015, 'BP4 Chebyshev S');
  approx(mCheb.qtPrime, 1.000, 0.03, 'BP4 Chebyshev Q\'t');
  approx(mCheb.df, 1.000, 0.03, 'BP4 Chebyshev DF');
  assert(mCheb.peakDb > mB4.peakDb + 2.0, `BP4 Chebyshev pico (${mCheb.peakDb.toFixed(2)}) deve superar Butterworth (${mB4.peakDb.toFixed(2)}) em >2 dB`);
  assert(mCheb.octaves < mB4.octaves, `BP4 Chebyshev banda (${mCheb.octaves.toFixed(2)} oit) deve ser mais estreita que Butterworth (${mB4.octaves.toFixed(2)} oit)`);

  // 22.3 BP6 Paralela: inclinações +24 dB/oit (HP) e -12 dB/oit (LP) + síntese Quasi-Plana vs SPL
  vm.runInContext("selectTopology('bp6')", ctx);
  elements.get('bpAlignPreset').value = 'bp6_flat';
  vm.runInContext('applyBandPassSynthesis();', ctx);
  const c6p = vm.runInContext('currentCurves', ctx);
  const m6p = c6p.meta.bpMetrics;
  const slopeLow6p = c6p.G4_NormAmp[nearestIdx(c6p.frequencies, 20)] - c6p.G4_NormAmp[nearestIdx(c6p.frequencies, 10)];
  const slopeHi6p = c6p.G4_NormAmp[i1000] - c6p.G4_NormAmp[i500];
  assert(slopeLow6p > 21.0 && slopeLow6p < 29.0, `BP6 Paralela roll-off grave esperado ~+24 dB/oit, obtido ${slopeLow6p.toFixed(2)}`);
  assert(slopeHi6p < -11.0 && slopeHi6p > -18.5, `BP6 Paralela roll-off agudo (c/ jωLe) esperado -12..-18 dB/oit, obtido ${slopeHi6p.toFixed(2)}`);
  assert(m6p && m6p.qtPrime > 0 && m6p.df > 0, 'BP6 Paralela deve expor Q\'t e DF válidos');

  // 22.4 BP6 Paralela SPL deve superar ganho de pico do bp6_flat
  elements.get('bpAlignPreset').value = 'bp6_spl';
  vm.runInContext('applyBandPassSynthesis();', ctx);
  const m6pSpl = vm.runInContext('currentCurves.meta.bpMetrics', ctx);
  assert(m6pSpl.peakDb > m6p.peakDb + 0.5, `BP6 SPL (${m6pSpl.peakDb.toFixed(2)} dB) deve superar bp6_flat (${m6p.peakDb.toFixed(2)} dB)`);

  // 22.5 Alerta explícito de limitação física em BP4 quando Qts > alvo (Qts=0.75, Bessel Pa=-1.5dB)
  vm.runInContext("selectTopology('bp4')", ctx);
  elements.get('tsQes').value = '0.85';
  elements.get('tsQms').value = '6.5';
  elements.get('bpAlignPreset').value = 'bessel';
  vm.runInContext('onBpAlignPresetChange(); applyBandPassSynthesis();', ctx);
  assert(elements.get('bpTelemetryBox').innerHTML.includes('Limitado por Qts='),
    'BP4 síntese limitada por Qts alto deve exibir alerta explícito em bpTelemetryBox');

  // Restaura estado padrão
  elements.get('driverPreset').value = 'oversound';
  vm.runInContext('loadPreset()', ctx);
});

// ============================================================================
// SUITE 23: BP6 Dual-Port G9/G2 Curves, Dropdown Switch & Smart Port Sizing
// ============================================================================
runSuite('23. BP6 Dual-Port G9/G2 Curves, Dropdown Topology Switch & Synthesis Port Sizing', () => {
  elements.get('driverPreset').value = 'oversound';
  vm.runInContext('loadPreset()', ctx);

  // 23.1 Simula troca via dropdown (#boxType já alterado antes de selectTopology)
  vm.runInContext("selectTopology('bass-reflex')", ctx);
  elements.get('boxType').value = 'bp6';
  vm.runInContext("selectTopology('bp6')", ctx);
  const bpDrop = vm.runInContext('lastBuildPack', ctx);
  const cDrop = vm.runInContext('currentCurves', ctx);
  assert(bpDrop.acoustics.Vr > bpDrop.acoustics.Vb, `BP6 via dropdown deve configurar VR (${bpDrop.acoustics.Vr}L) > VF (${bpDrop.acoustics.Vb}L)`);
  assert(bpDrop.acoustics.LvCm > 0, `BP6 via dropdown deve ter Lv VF positivo, obtido ${bpDrop.acoustics.LvCm}`);
  assert((bpDrop.acoustics.lvRearMm || 0) > 0, `BP6 via dropdown deve ter Lv VR positivo, obtido ${bpDrop.acoustics.lvRearMm}`);
  assert(bpDrop.validation.valid === true, `BP6 via dropdown deve ser válido: ${JSON.stringify(bpDrop.validation.issues)}`);

  // 23.2 Curvas individuais G9_PortAirVel_VF & G9_PortAirVel_VR + G2_VentSPL_VF & G2_VentSPL_VR
  assert(Array.isArray(cDrop.G9_PortAirVel_VF) && cDrop.G9_PortAirVel_VF.length === cDrop.frequencies.length, 'G9_PortAirVel_VF deve existir');
  assert(Array.isArray(cDrop.G9_PortAirVel_VR) && cDrop.G9_PortAirVel_VR.length === cDrop.frequencies.length, 'G9_PortAirVel_VR deve existir');
  assert(Array.isArray(cDrop.G2_VentSPL_VF) && cDrop.G2_VentSPL_VF.length === cDrop.frequencies.length, 'G2_VentSPL_VF deve existir');
  assert(Array.isArray(cDrop.G2_VentSPL_VR) && cDrop.G2_VentSPL_VR.length === cDrop.frequencies.length, 'G2_VentSPL_VR deve existir');
  const maxVf = Math.max(...cDrop.G9_PortAirVel_VF);
  const maxVr = Math.max(...cDrop.G9_PortAirVel_VR);
  assert(maxVf > 1.0 && maxVr > 1.0, `BP6 deve ter velocidades reais em VF (${maxVf.toFixed(1)}) e VR (${maxVr.toFixed(1)})`);
  assert(maxVr < 34.3, `BP6 padrão não deve estourar 10% Mach em VR (obtido ${maxVr.toFixed(1)} m/s)`);
  const fPeakVf = cDrop.frequencies[cDrop.G9_PortAirVel_VF.indexOf(maxVf)];
  const fPeakVr = cDrop.frequencies[cDrop.G9_PortAirVel_VR.indexOf(maxVr)];
  assert(fPeakVf > fPeakVr, `Pico de velocidade VF (${fPeakVf.toFixed(1)}Hz) deve estar acima de VR (${fPeakVr.toFixed(1)}Hz)`);

  const sG9 = vm.runInContext("getBp6DualPortVelSeries(CHARTS_INFO.find(c => c.id === 'G9'))", ctx);
  const sG2 = vm.runInContext("getBp6DualPortVelSeries(CHARTS_INFO.find(c => c.id === 'G2'))", ctx);
  assert(Array.isArray(sG9) && sG9.length === 2, 'G9 em BP6 deve plotar 2 séries (Duto VF e Duto VR)');
  assert(Array.isArray(sG2) && sG2.length === 3, 'G2 em BP6 deve plotar 3 séries (Total, VF e VR)');

  // 23.3 Síntese BP4 & BP6 deve auto-dimensionar dutos sem Lv negativo ou inválido
  for (const [bt, preset] of [['bp4', 'butterworth'], ['bp6', 'bp6_flat'], ['bp6', 'bp6_ext'], ['bp6', 'bp6_spl']]) {
    vm.runInContext(`selectTopology('${bt}')`, ctx);
    elements.get('bpAlignPreset').value = preset;
    vm.runInContext('onBpAlignPresetChange(); applyBandPassSynthesis();', ctx);
    const bp = vm.runInContext('lastBuildPack', ctx);
    assert(bp.acoustics.LvCm > 0, `Síntese ${bt}/${preset} deve gerar Lv VF > 0 (obtido ${bp.acoustics.LvCm})`);
    if (bt === 'bp6') {
      assert((bp.acoustics.lvRearMm || 0) > 0, `Síntese ${bt}/${preset} deve gerar Lv VR > 0 (obtido ${bp.acoustics.lvRearMm})`);
    }
    assert(bp.validation.valid === true, `Síntese ${bt}/${preset} deve ser válida: ${JSON.stringify(bp.validation.issues)}`);
  }
  // Restaura estado padrão
  elements.get('driverPreset').value = 'oversound';
  vm.runInContext('loadPreset()', ctx);
});

// ============================================================================
// SUITE 24: Motor Auto-Design PhD Universal (Qualquer Driver + Perfis + Topologias)
// ============================================================================
runSuite('24. PhD Universal Auto-Design Engine (QB3/B4/Sealed/BP4/BP6, Laminar Port & Xmax HPF)', () => {
  // 24.1 Classificação automática nas 5 topologias (BP6, Planar, BP4, Bass-Reflex, Selada)
  vm.runInContext(`applyDbDriver({ name: 'Test 18 BP6', fs: 36, qes: 0.26, qms: 8.5, vas: 240, re: 5.2, pe: 1000, sd: 1210, xmax: 11, diameter_in: 18 })`, ctx);
  let bp = vm.runInContext('lastBuildPack', ctx);
  let c = vm.runInContext('currentCurves', ctx);
  assert.strictEqual(bp.acoustics.boxType, 'bass-reflex', 'Driver 18" EBP=138 deve abrir em bass-reflex por padrão (BP6 opt-in)');
  vm.runInContext(`selectTopology('bp6');`, ctx);
  bp = vm.runInContext('lastBuildPack', ctx);
  assert.strictEqual(bp.acoustics.boxType, 'bp6', 'Driver 18" EBP=138 em BP6 opt-in deve aplicar bp6');
  assert(bp.acoustics.LvCm > 0 && (bp.acoustics.lvRearMm || 0) > 0, 'Driver BP6 deve ter Lv VF e VR positivos');
  assert(bp.validation.valid === true, `Driver BP6 deve gerar caixa válida: ${JSON.stringify(bp.validation.issues)}`);

  vm.runInContext(`applyDbDriver({ name: 'Test 12 Planar', fs: 55, qes: 0.32, qms: 7.5, vas: 60, re: 5.5, pe: 1200, sd: 530, xmax: 8, diameter_in: 12 })`, ctx);
  bp = vm.runInContext('lastBuildPack', ctx);
  assert.strictEqual(bp.acoustics.boxType, 'bass-reflex', 'Driver 12" PA EBP=172 deve abrir em bass-reflex por padrão (Planar opt-in)');
  vm.runInContext(`selectTopology('planar');`, ctx);
  bp = vm.runInContext('lastBuildPack', ctx);
  assert.strictEqual(bp.acoustics.boxType, 'planar', 'Driver 12" PA em Planar opt-in deve aplicar planar');
  assert(bp.validation.valid === true, `Driver Planar deve gerar caixa válida: ${JSON.stringify(bp.validation.issues)}`);

  vm.runInContext(`applyDbDriver({ name: 'Test 12 BP4', fs: 30, qes: 0.52, qms: 7.0, vas: 75, re: 3.6, pe: 400, sd: 510, xmax: 11, diameter_in: 12 })`, ctx);
  bp = vm.runInContext('lastBuildPack', ctx);
  assert.strictEqual(bp.acoustics.boxType, 'bass-reflex', 'Driver 12" EBP=58 Qts=0.48 deve abrir em bass-reflex por padrão (BP4 opt-in)');
  vm.runInContext(`selectTopology('bp4');`, ctx);
  bp = vm.runInContext('lastBuildPack', ctx);
  assert.strictEqual(bp.acoustics.boxType, 'bp4', 'Driver 12" EBP=58 em BP4 opt-in deve aplicar bp4');
  assert(bp.acoustics.LvCm > 0, 'Driver BP4 deve ter Lv > 0');
  assert(bp.validation.valid === true, `Driver BP4 deve gerar caixa válida: ${JSON.stringify(bp.validation.issues)}`);

  // 24.2 Driver B: Sub 12" equilibrado B4 (Qts ~ 0.39, Vas 65L, 500W)
  vm.runInContext(`applyDbDriver({ name: 'Test 12 B4', fs: 32, qes: 0.41, qms: 6.8, vas: 65, re: 3.4, pe: 500, sd: 510, xmax: 12, diameter_in: 12 })`, ctx);
  bp = vm.runInContext('lastBuildPack', ctx);
  c = vm.runInContext('currentCurves', ctx);
  assert.strictEqual(bp.acoustics.boxType, 'bass-reflex', 'Driver B4 (EBP=78) deve escolher bass-reflex');
  assert(bp.acoustics.LvCm > 0, 'Driver B4 deve ter Lv > 0');
  assert(Math.max(...c.G4_NormAmp) <= 1.35, `Perfil musical B4 deve manter ripple <= 1.35 dB, obtido ${Math.max(...c.G4_NormAmp).toFixed(2)} dB`);
  assert(Math.max(...c.G9_PortAirVel) < 34.3, `Driver B4 500W compacto deve ficar abaixo de 10% Mach (34.3 m/s), obtido ${Math.max(...c.G9_PortAirVel).toFixed(1)} m/s`);
  assert(bp.validation.valid === true, `Driver B4 deve gerar caixa válida: ${JSON.stringify(bp.validation.issues)}`);

  // 24.3 Perfis rápidos: subgrave (Fb menor, Vb maior) vs spl (pico maior)
  elements.get('autoDesignProfile').value = 'subgrave';
  vm.runInContext('onAutoDesignProfileChange()', ctx);
  const subState = { Vb: vm.runInContext('lastBuildPack.acoustics.Vb', ctx), Fb: vm.runInContext('lastBuildPack.acoustics.Fb', ctx) };
  elements.get('autoDesignProfile').value = 'spl';
  vm.runInContext('onAutoDesignProfileChange()', ctx);
  const splState = { Vb: vm.runInContext('lastBuildPack.acoustics.Vb', ctx), Fb: vm.runInContext('lastBuildPack.acoustics.Fb', ctx), peak: Math.max(...vm.runInContext('currentCurves.G4_NormAmp', ctx)) };
  assert(subState.Vb > splState.Vb, `Subgrave Vb (${subState.Vb}L) deve ser maior que SPL Vb (${splState.Vb}L)`);
  assert(subState.Fb < splState.Fb, `Subgrave Fb (${subState.Fb}Hz) deve ser menor que SPL Fb (${splState.Fb}Hz)`);
  assert(splState.peak > 1.2, `Perfil SPL deve produzir reforço > 1.2 dB, obtido ${splState.peak.toFixed(2)} dB`);
  elements.get('autoDesignProfile').value = 'musical';

  // 24.4 Driver C: Sub 10" Qts alto / EBP baixo -> deve escolher Selada automaticamente
  vm.runInContext(`applyDbDriver({ name: 'Test 10 Sealed', fs: 30, qes: 0.68, qms: 5.5, vas: 42, re: 3.6, pe: 300, sd: 340, xmax: 10, diameter_in: 10 })`, ctx);
  bp = vm.runInContext('lastBuildPack', ctx);
  assert.strictEqual(bp.acoustics.boxType, 'sealed', 'Driver EBP=44 e Qts=0.60 deve escolher caixa selada');
  assert(bp.validation.valid === true, `Driver Selada deve gerar caixa válida: ${JSON.stringify(bp.validation.issues)}`);

  // 24.5 Troca de topologia com ⚡ ligado em driver 8" recalcula volume ideal em todas as topologias
  vm.runInContext(`applyDbDriver({ name: 'Test 8 Compact', fs: 48, qes: 0.38, qms: 6.0, vas: 22, re: 3.8, pe: 180, sd: 210, xmax: 6, diameter_in: 8 })`, ctx);
  for (const topo of ['sealed', 'bp4', 'bp6', 'planar', 'bass-reflex']) {
    vm.runInContext(`selectTopology('${topo}')`, ctx);
    const tPack = vm.runInContext('lastBuildPack', ctx);
    assert(tPack.validation.valid === true, `Troca automática para ${topo} (8") deve ser válida: ${JSON.stringify(tPack.validation.issues)}`);
    if (topo === 'bass-reflex' || topo === 'bp4' || topo === 'bp6') {
      assert(tPack.acoustics.LvCm > 0, `Troca automática para ${topo} (8") deve ter Lv > 0`);
    }
  }

  // Restaura estado padrão (Golden Master)
  elements.get('autoDesignProfile').value = 'musical';
  elements.get('driverPreset').value = 'oversound';
  vm.runInContext('setHpfEnabled(false, false); loadPreset();', ctx);
});

// ============================================================================
// SUITE 25: SPL Máximo Real (Limite Térmico Pe vs Limite Mecânico Xmax)
// ============================================================================
runSuite('25. Max Acoustic SPL Real (Thermal Pe vs Mechanical Xmax Limit)', () => {
  elements.get('driverPreset').value = 'oversound';
  vm.runInContext('setHpfEnabled(false, false); loadPreset();', ctx);
  const c = vm.runInContext('currentCurves', ctx);
  assert(Array.isArray(c.G6_SPLMaxReal) && c.G6_SPLMaxReal.length === c.frequencies.length, 'G6_SPLMaxReal deve existir com 600 pontos');
  assert(c.G6_SPLMaxReal.every(Number.isFinite), 'G6_SPLMaxReal não pode conter NaN/Infinity');

  // Sempre SPL Real <= SPL Térmico em toda a banda
  for (let i = 0; i < c.frequencies.length; i++) {
    assert(c.G6_SPLMaxReal[i] <= c.G6_SPLThermic[i] + 1e-6, `Em ${c.frequencies[i].toFixed(1)}Hz SPL Real (${c.G6_SPLMaxReal[i]}) > Térmico (${c.G6_SPLThermic[i]})`);
  }
  // Em 15 Hz sem HPF, cone excede Xmax -> SPL Real deve cair claramente abaixo do teto térmico
  const i15 = c.frequencies.reduce((b, f, i) => (Math.abs(f - 15) < Math.abs(c.frequencies[b] - 15) ? i : b), 0);
  const i200 = c.frequencies.reduce((b, f, i) => (Math.abs(f - 200) < Math.abs(c.frequencies[b] - 200) ? i : b), 0);
  assert(c.G6_SPLMaxReal[i15] < c.G6_SPLThermic[i15] - 3.0, `Em 15Hz sem HPF SPL Real deve refletir queda por Xmax (diff=${(c.G6_SPLMaxReal[i15] - c.G6_SPLThermic[i15]).toFixed(1)} dB)`);
  // Em 200 Hz (regime térmico puro), SPL Real == SPL Térmico
  approx(c.G6_SPLMaxReal[i200], c.G6_SPLThermic[i200], 0.05, 'Em 200Hz (térmico puro) SPL Real deve igualar SPL Térmico');

  const sG6 = vm.runInContext("getBp6DualPortVelSeries(CHARTS_INFO.find(c => c.id === 'G6'))", ctx);
  assert(Array.isArray(sG6) && sG6.length === 2, 'G6 deve retornar 2 séries (SPL Real + Teto Térmico Pe)');

  // 25.2 Etapa 4 do Auto-Design (Lote 0 P0): driver com Xmax curto (LAB-12R 200W, Xmax 3.5mm)
  // NÃO deve mutar #tsPe nominal (preserva 200W), mas deve calcular telemetria peLimitMech < 200W
  vm.runInContext(`applyDbDriver({ name: 'LAB-12R Test', fs: 39, qes: 0.44, qms: 7.5, vas: 52, re: 7.0, pe: 200, sd: 510, xmax: 3.5, diameter_in: 12 })`, ctx);
  const peAfter = parseFloat(elements.get('tsPe').value);
  const planLab = vm.runInContext('lastAutoDesignPlan', ctx);
  assert.strictEqual(peAfter, 200, `Auto-Design não pode mutar #tsPe nominal (esperado 200W, obtido ${peAfter}W)`);
  assert(planLab && planLab.peLimitMech !== null && planLab.peLimitMech < 200 && planLab.peLimitMech >= 60,
    `Auto-Design deve calcular peLimitMech < 200W como telemetria, obtido ${planLab ? planLab.peLimitMech : null}`);
  assert(elements.get('autoDesignStatus').innerHTML.includes(`P_lim Xmax: ${planLab.peLimitMech}W`),
    'Status do Auto-Design deve exibir telemetria P_lim Xmax');

  // 25.3 Guardrails físicos de Posição Axial do Duto (#wlPortOffset)
  elements.get('driverPreset').value = 'oversound';
  vm.runInContext('setHpfEnabled(false, false); loadPreset();', ctx);
  elements.get('wlPortOffset').value = '-30';
  vm.runInContext('updateWoodlock()', ctx);
  assert.strictEqual(vm.runInContext('lastBuildPack.acoustics.portOffsetMm', ctx), 0, 'Duto redondo não pode aceitar deslocamento negativo (<0)');
  elements.get('wlPortOffset').value = '999';
  vm.runInContext('updateWoodlock()', ctx);
  const clampedOut = vm.runInContext('lastBuildPack.acoustics.portOffsetMm', ctx);
  const lvRound = vm.runInContext('lastBuildPack.acoustics.lvMm', ctx);
  assert(clampedOut <= lvRound - 18 && clampedOut > 0, `Duto redondo para fora deve manter engaste mínimo t=18mm (obtido ${clampedOut} vs Lv=${lvRound})`);
  elements.get('portType').value = 'slot_wall';
  elements.get('wlPortOffset').value = '40';
  vm.runInContext('updateWoodlock()', ctx);
  assert.strictEqual(vm.runInContext('lastBuildPack.acoustics.portOffsetMm', ctx), 0, 'Duto régua MDF não pode sair para fora da caixa (>0)');

  // 25.4 Planar Horn = Câmara Traseira Dutada (Fb) + Túnel Frontal λ/4 + Posição Duto habilitada [-t, 0]
  vm.runInContext("selectTopology('planar')", ctx);
  const cPlan = vm.runInContext('currentCurves', ctx);
  const maxVelPlan = Math.max(...cPlan.G9_PortAirVel);
  assert(maxVelPlan > 0.5, `Planar dutada deve ter velocidade de ar no duto G9 > 0 (obtido ${maxVelPlan.toFixed(2)} m/s)`);
  assert(cPlan.meta.fQuarterWave >= 60 && cPlan.meta.fQuarterWave <= 350, `Planar deve calcular ressonância de túnel λ/4 válida (obtido ${cPlan.meta.fQuarterWave})`);
  assert.strictEqual(elements.get('wlPortOffset').disabled, false, 'Planar deve habilitar #wlPortOffset (duto + túnel λ/4)');
  elements.get('wlPortOffset').value = '-18';
  vm.runInContext('updateWoodlock()', ctx);
  assert.strictEqual(vm.runInContext('lastBuildPack.acoustics.portOffsetMm', ctx), -18, 'Planar deve aceitar recuo até -t (-18mm)');
  elements.get('wlPortOffset').value = '25';
  vm.runInContext('updateWoodlock()', ctx);
  assert.strictEqual(vm.runInContext('lastBuildPack.acoustics.portOffsetMm', ctx), 0, 'Planar não deve permitir deslocamento positivo (>0mm)');

  elements.get('portType').value = 'round';
  elements.get('wlPortOffset').value = '0';
  vm.runInContext('loadPreset()', ctx);
});

// =========================================================================
// SUITE 26: Planar Horn TMM / ABCD 1D Acoplado, Recuo G Editável & Quadrado vs Triângulo
// =========================================================================
runSuite('26. Planar Horn TMM / ABCD 1D Coupled Physics, Recuo G & Square vs Triangle', () => {
  elements.get('driverPreset').value = 'oversound';
  vm.runInContext('setHpfEnabled(false, false); loadPreset();', ctx);

  // Referência Bass-Reflex no mesmo Vb/Fb para comparar carregamento acústico real do túnel
  const cBR = vm.runInContext('currentCurves', ctx);
  const idxClosest = (freqs, target) => {
    let bi = 0, bd = Infinity;
    for (let i = 0; i < freqs.length; i++) {
      const d = Math.abs(freqs[i] - target);
      if (d < bd) { bd = d; bi = i; }
    }
    return bi;
  };

  // 26.1 Planar Quadrado (Recuo G = 0 Auto): TMM gera pico real λ/4, vale real λ/2 e 0 NaN em G1..G13
  elements.get('wlPlanarStyle').value = 'square';
  elements.get('wlPlanarRecuoG').value = '0';
  vm.runInContext("selectTopology('planar');", ctx);
  const cSqAuto = vm.runInContext('currentCurves', ctx);
  const packSqAuto = vm.runInContext('lastBuildPack', ctx);
  assert(cSqAuto.meta.fQuarterWave > 70 && cSqAuto.meta.fQuarterWave < 400, `fQuarterWave fora da faixa: ${cSqAuto.meta.fQuarterWave}`);
  assert(cSqAuto.meta.fHalfWave > cSqAuto.meta.fQuarterWave * 1.7 && cSqAuto.meta.fHalfWave < 1800, `fHalfWave dispersivo de Beranek deve ficar acima de 1.7*fQuarterWave (${cSqAuto.meta.fHalfWave} vs ${cSqAuto.meta.fQuarterWave})`);

  const curveKeys = ['G1_MaxPower', 'G2_VentSPL', 'G3_FreeAirZ', 'G4_NormAmp', 'G5_SPLinCar', 'G6_SPLThermic', 'G6_SPLMaxReal', 'G7_CabinGain', 'G8_ConeExcursion', 'G9_PortAirVel', 'G10_ConeSPL', 'G11_InBoxZ', 'G12_Phase', 'G13_GroupDelay'];
  curveKeys.forEach(k => {
    const arr = cSqAuto[k];
    assert(Array.isArray(arr) && arr.length === 900, `Curva ${k} deve ter 900 pontos`);
    assert(arr.every(v => Number.isFinite(v)), `Curva ${k} contém NaN/Infinity em Planar TMM`);
  });

  // G6_SPLMaxReal <= G6_SPLThermic em toda a faixa
  for (let i = 0; i < cSqAuto.G6_SPLThermic.length; i++) {
    assert(cSqAuto.G6_SPLMaxReal[i] <= cSqAuto.G6_SPLThermic[i] + 1e-6, `G6_SPLMaxReal > G6_SPLThermic no índice ${i}`);
  }

  // Ganho real λ/4 (> +2.0 dB), vale real λ/2 (< pico λ/4 por > 4 dB) e alinhamento exato dos marcadores com o pico/vale TMM
  const iQW = idxClosest(cSqAuto.frequencies, cSqAuto.meta.fQuarterWave);
  const iHW = idxClosest(cSqAuto.frequencies, cSqAuto.meta.fHalfWave);
  const gainQW = cSqAuto.G4_NormAmp[iQW];
  const gainHW = cSqAuto.G4_NormAmp[iHW];
  let bandMaxDb = -999;
  for (let i = 0; i < cSqAuto.frequencies.length; i++) {
    if (cSqAuto.frequencies[i] >= 60 && cSqAuto.frequencies[i] <= 600) {
      bandMaxDb = Math.max(bandMaxDb, cSqAuto.G4_NormAmp[i]);
    }
  }
  assert(Math.abs(gainQW - bandMaxDb) < 0.35, `Marcador λ/4 deve coincidir com o pico real TMM (${gainQW.toFixed(2)} vs max ${bandMaxDb.toFixed(2)} dB)`);
  assert(gainQW > 2.0, `Planar TMM deve produzir ganho real λ/4 > +2.0 dB (obtido ${gainQW.toFixed(2)} dB @ ${cSqAuto.meta.fQuarterWave.toFixed(0)} Hz)`);
  assert(gainQW - gainHW > 4.0, `Planar TMM deve produzir vale real λ/2 abaixo do pico λ/4 (λ/4=${gainQW.toFixed(2)} dB vs λ/2=${gainHW.toFixed(2)} dB)`);
  assert(gainHW < 0.0, `Marcador λ/2 deve coincidir com o vale real negativo TMM (obtido ${gainHW.toFixed(2)} dB @ ${cSqAuto.meta.fHalfWave.toFixed(0)} Hz)`);

  // Carregamento acústico real Z_throat altera G8 (excursão) em λ/4 e G11 (impedância) na banda 40–250 Hz vs Bass-Reflex puro
  const excDiff = Math.abs(cSqAuto.G8_ConeExcursion[iQW] - cBR.G8_ConeExcursion[iQW]);
  let maxZDiffBand = 0;
  for (let i = 0; i < cSqAuto.frequencies.length; i++) {
    const f = cSqAuto.frequencies[i];
    if (f >= 40 && f <= 250) {
      maxZDiffBand = Math.max(maxZDiffBand, Math.abs(cSqAuto.G11_InBoxZ[i] - cBR.G11_InBoxZ[i]));
    }
  }
  assert(excDiff > 0.05, `Z_throat deve alterar excursão G8 em λ/4 vs BR puro (diff=${excDiff.toFixed(3)} mm)`);
  assert(maxZDiffBand > 0.5, `Z_throat deve alterar impedância elétrica G11 na banda 40–250 Hz vs BR puro (maxDiff=${maxZDiffBand.toFixed(3)} Ω)`);

  // 26.2 Recuo G editável (#wlPlanarRecuoG) sincronizado em tempo real com TMM + PGS 3D + DXF + FreeCAD
  elements.get('wlPlanarRecuoG').value = '160';
  vm.runInContext('onPlanarGeomChange();', ctx);
  const cG160 = vm.runInContext('currentCurves', ctx);
  const fQW160 = cG160.meta.fQuarterWave;
  const fHW160 = cG160.meta.fHalfWave;
  assert.strictEqual(vm.runInContext('lastBuildPack.acoustics.planarGeom.recuoG', ctx), 160, 'Recuo G=160mm deve refletir no BuildPack');

  elements.get('wlPlanarRecuoG').value = '360';
  vm.runInContext('onPlanarGeomChange();', ctx);
  const cG360 = vm.runInContext('currentCurves', ctx);
  const packG360 = vm.runInContext('lastBuildPack', ctx);
  assert.strictEqual(packG360.acoustics.planarGeom.recuoG, 360, 'Recuo G=360mm deve refletir no BuildPack');
  assert(Math.abs(packG360.acoustics.planarGeom.CG - (packG360.dimensions.C_top + 360)) < 0.2, 'CG deve igualar C_top + 360mm');
  assert(cG360.meta.fQuarterWave < fQW160 - 20, `Aumentar recuo G (160->360mm) deve reduzir fQuarterWave (${fQW160.toFixed(1)} -> ${cG360.meta.fQuarterWave.toFixed(1)} Hz)`);
  assert(cG360.meta.fHalfWave < fHW160 - 40, `Aumentar recuo G (160->360mm) deve reduzir fHalfWave (${fHW160.toFixed(1)} -> ${cG360.meta.fHalfWave.toFixed(1)} Hz)`);
  const g360PgsFail = packG360.geometry.validation.filter(c => !c.pass);
  assert.strictEqual(g360PgsFail.length, 0, `Planar com Recuo G=360mm deve passar PGS 12/12: ${JSON.stringify(g360PgsFail)}`);
  const dxfG360 = vm.runInContext('buildPgsDxfString(lastBuildPack)', ctx);
  assert(dxfG360.includes('G=360 mm'), 'Exportador DXF deve conter cota customizada G=360 mm');

  // Guardrails de clamp de Recuo G [80, 600] mm
  elements.get('wlPlanarRecuoG').value = '20';
  vm.runInContext('onPlanarGeomChange();', ctx);
  assert.strictEqual(vm.runInContext('lastBuildPack.acoustics.planarGeom.recuoG', ctx), 80, 'Recuo G abaixo de 80mm deve sofrer clamp p/ 80mm');
  elements.get('wlPlanarRecuoG').value = '999';
  vm.runInContext('onPlanarGeomChange();', ctx);
  assert.strictEqual(vm.runInContext('lastBuildPack.acoustics.planarGeom.recuoG', ctx), 600, 'Recuo G acima de 600mm deve sofrer clamp p/ 600mm');

  // 26.3 Diferenciação física real entre Planar Quadrado (square) vs Planar Triângulo / Euclides (triangle)
  elements.get('wlPlanarRecuoG').value = '240';
  elements.get('wlPlanarStyle').value = 'square';
  vm.runInContext('onPlanarGeomChange();', ctx);
  const cSq240 = vm.runInContext('currentCurves', ctx);
  const stSq = vm.runInContext('lastBuildPack.acoustics.planarGeom.St_m2', ctx);

  elements.get('wlPlanarStyle').value = 'triangle';
  vm.runInContext('onPlanarGeomChange();', ctx);
  const cTri240 = vm.runInContext('currentCurves', ctx);
  const packTri240 = vm.runInContext('lastBuildPack', ctx);
  const stTri = packTri240.acoustics.planarGeom.St_m2;
  assert(Math.abs(stSq - stTri) > 0.005, `Seção St_m2 deve diferir fisicamente entre Quadrado (${stSq}) e Triângulo/Euclides (${stTri})`);

  let maxAmpDiff = 0, maxZDiff = 0;
  for (let i = 0; i < cSq240.frequencies.length; i++) {
    maxAmpDiff = Math.max(maxAmpDiff, Math.abs(cSq240.G4_NormAmp[i] - cTri240.G4_NormAmp[i]));
    maxZDiff = Math.max(maxZDiff, Math.abs(cSq240.G11_InBoxZ[i] - cTri240.G11_InBoxZ[i]));
  }
  assert(maxAmpDiff > 0.5, `Resposta G4 deve diferir fisicamente entre Planar Quadrado e Triângulo/Euclides (maxDiff=${maxAmpDiff.toFixed(2)} dB)`);
  assert(maxZDiff > 1.0, `Impedância G11 deve diferir fisicamente entre Planar Quadrado e Triângulo/Euclides (maxDiff=${maxZDiff.toFixed(2)} Ω)`);
  const tri240Fail = packTri240.geometry.validation.filter(c => !c.pass);
  assert.strictEqual(tri240Fail.length, 0, `Planar Triângulo Recuo G=240mm deve passar PGS 12/12: ${JSON.stringify(tri240Fail)}`);

  // 26.4 Caso extremo: 2× Drivers Planar Triângulo Trapezoidal 25° com Recuo G=600mm (PGS + FreeCAD clamp de chanfro)
  elements.get('simNumDrivers').value = '2';
  elements.get('wlShape').value = 'trapezoidal';
  elements.get('wlAngle').value = '25';
  elements.get('wlPlanarStyle').value = 'triangle';
  elements.get('wlPlanarRecuoG').value = '600';
  vm.runInContext("recalculate(); autofixWoodlockGeometry('teste dual planar');", ctx);
  const packDualTri = vm.runInContext('lastBuildPack', ctx);
  const dualTriFail = packDualTri.geometry.validation.filter(c => !c.pass);
  assert.strictEqual(dualTriFail.length, 0, `Dual Planar Triângulo Trap 25° G=600mm deve passar PGS 12/12: ${JSON.stringify(dualTriFail)}`);
  const fcDualTri = vm.runInContext('buildFreeCadMacroString(lastBuildPack)', ctx);
  assert(fcDualTri.includes('min(float(pg["Z_leg"]), dx * 0.28)'), 'FreeCAD macro deve aplicar clamp de chanfro Z_leg no baffle duplo Planar Triângulo');

  // Restaura estado padrão
  elements.get('simNumDrivers').value = '1';
  elements.get('wlShape').value = 'rectangular';
  elements.get('wlAngle').value = '15';
  elements.get('wlPlanarStyle').value = 'square';
  elements.get('wlPlanarRecuoG').value = '0';
  vm.runInContext('loadPreset()', ctx);
});

// SUITE 27: Motor Completo de Filtros Complexos HPF / LPF (BW / LR / Bessel 6..48 dB/oit, Fase & Group Delay)
runSuite('27. Complex HPF / LPF Crossover Engine (BW/LR/Bessel 6-48 dB/oct, Phase & Group Delay)', () => {
  // 27.1 Atenuação exata em f = fc para todos os 12 alinhamentos (HPF e LPF)
  const bwAndBessel = ['BW6', 'BW12', 'BS12', 'BW18', 'BW24', 'BS24', 'BW36', 'BW48'];
  const lrTypes = ['LR12', 'LR24', 'LR36', 'LR48'];
  for (const kind of ['hpf', 'lpf']) {
    for (const code of bwAndBessel) {
      const r = vm.runInContext(`evalFilterComplex(80, 80, '${kind}', '${code}')`, ctx);
      approx(r.db, -3.0103, 0.08, `${kind.toUpperCase()} ${code} @ fc deve ser -3.01 dB`);
    }
    for (const code of lrTypes) {
      const r = vm.runInContext(`evalFilterComplex(80, 80, '${kind}', '${code}')`, ctx);
      approx(r.db, -6.0206, 0.08, `${kind.toUpperCase()} ${code} @ fc deve ser -6.02 dB`);
    }
  }

  // 27.2 Inclinação na banda de rejeição (LR24 ~ -24 dB/oit, LR48 ~ -48 dB/oit)
  const lr24Stop = vm.runInContext("evalFilterComplex(20, 80, 'hpf', 'LR24').db", ctx);
  const lr48Stop = vm.runInContext("evalFilterComplex(20, 80, 'hpf', 'LR48').db", ctx);
  assert(lr24Stop < -46 && lr24Stop > -50, `LR24 2 oitavas abaixo deve ficar em ~-48 dB, obtido ${lr24Stop.toFixed(2)}`);
  assert(lr48Stop < -92 && lr48Stop > -100, `LR48 2 oitavas abaixo deve ficar em ~-96 dB, obtido ${lr48Stop.toFixed(2)}`);

  // 27.3 Integração no simulador: LPF 80 Hz LR24 atenua G4/G6/G8/G15 em 200 Hz, aumenta G13 (Group Delay) e NÃO altera G11 (Impedância)
  vm.runInContext("loadPreset(); setHpfEnabled(false, false); setLpfEnabled(false, true);", ctx);
  const base = vm.runInContext(`(() => {
    const i200 = currentCurves.frequencies.findIndex(f => f >= 200);
    const i80 = currentCurves.frequencies.findIndex(f => f >= 80);
    return { g4: currentCurves.G4_NormAmp[i200], g11: currentCurves.G11_InBoxZ[i200], gd80: currentCurves.G13_GroupDelay[i80] };
  })()`, ctx);

  vm.runInContext(`
    document.getElementById('lpfCutoff').value = '80';
    document.getElementById('lpfType').value = 'LR24';
    setLpfEnabled(true, true);
  `, ctx);
  const withLpf = vm.runInContext(`(() => {
    const i200 = currentCurves.frequencies.findIndex(f => f >= 200);
    const i80 = currentCurves.frequencies.findIndex(f => f >= 80);
    return { g4: currentCurves.G4_NormAmp[i200], g11: currentCurves.G11_InBoxZ[i200], gd80: currentCurves.G13_GroupDelay[i80] };
  })()`, ctx);
  assert(withLpf.g4 < base.g4 - 30.0, `LPF 80Hz LR24 deve atenuar >30 dB em 200 Hz (Δ=${(withLpf.g4 - base.g4).toFixed(1)} dB)`);
  approx(withLpf.g11, base.g11, 0.01, 'LPF ativo não pode alterar impedância elétrica passiva da caixa (G11)');
  assert(withLpf.gd80 > base.gd80 + 3.0, `LPF 80Hz LR24 deve somar Group Delay real em 80 Hz (${base.gd80.toFixed(2)} -> ${withLpf.gd80.toFixed(2)} ms)`);

  // 27.4 Bessel 24 dB/oit (BS24) deve apresentar menor pico de Group Delay que Butterworth 24 (BW24)
  vm.runInContext("document.getElementById('lpfType').value = 'BW24'; recalculate();", ctx);
  const gdBw24 = vm.runInContext('Math.max(...currentCurves.G13_GroupDelay.slice(200))', ctx);
  vm.runInContext("document.getElementById('lpfType').value = 'BS24'; recalculate();", ctx);
  const gdBs24 = vm.runInContext('Math.max(...currentCurves.G13_GroupDelay.slice(200))', ctx);
  assert(gdBs24 < gdBw24, `BS24 deve ter menor pico de Group Delay que BW24 (${gdBs24.toFixed(2)} vs ${gdBw24.toFixed(2)} ms)`);

  // Restaura estado padrão (HPF OFF, LPF OFF)
  vm.runInContext("document.getElementById('hpfType').value = 'LR24'; document.getElementById('lpfType').value = 'LR24'; setHpfEnabled(false, false); setLpfEnabled(false, false); loadPreset();", ctx);
});

// ============================================================================
// SUITE 28: Blacklist Gate P0 (FIS / CAD / ELE / PRO Invariants)
// ============================================================================
runSuite('28. Blacklist Gate P0 (FIS/CAD/ELE/PRO Invariants & Anti-XSS)', () => {
  // --- 28.1 FIS-01/02/03/06/08: Bloqueio de entradas <=0 / NaN / T<=-273.15 / Le<0 / EPDR sentinela ---
  vm.runInContext('loadPreset(); recalculate();', ctx);
  const baseKpi1 = elements.get('kpi1Val').textContent;
  const badCases = [
    ['tsFs', '0'], ['tsFs', '-35'], ['tsVas', '-10'], ['tsQes', '0'],
    ['tsQms', '-2'], ['tsRe', '0'], ['tsSd', '0'], ['tsXmax', '-5'],
    ['tsPe', '0'], ['qlInput', '0'], ['cabinLen', '-1'], ['tempInput', '-273.15'],
    ['tsLe', '-1.5']
  ];
  for (const [id, badVal] of badCases) {
    const orig = elements.get(id).value;
    elements.get(id).value = badVal;
    vm.runInContext('recalculate()', ctx);
    assert.strictEqual(elements.get('kpi1Val').textContent, baseKpi1, `FIS-02: ${id}=${badVal} não pode corromper KPIs`);
    assert(vm.runInContext('lastInputValidationError !== null', ctx), `FIS-02: ${id}=${badVal} deve registrar lastInputValidationError`);
    elements.get(id).value = orig;
  }
  vm.runInContext('recalculate()', ctx);
  const epdrMeta = vm.runInContext('currentCurves.meta.minEpdrVal', ctx);
  assert(Number.isFinite(epdrMeta) && epdrMeta > 0 && epdrMeta < 1e8, `FIS-08: minEpdrVal inválido (${epdrMeta})`);

  // --- 28.2 ELE-01/02: HPF >= LPF e fc <= 0 ou >= 20 kHz ---
  const invFlt = vm.runInContext("evalFilterComplex(50, 0, 'hpf', 'LR24')", ctx);
  const invFltHi = vm.runInContext("evalFilterComplex(50, 25000, 'lpf', 'LR24')", ctx);
  assert.strictEqual(invFlt.invalid, true, 'ELE-02: fc=0 deve sinalizar invalid=true');
  assert.strictEqual(invFltHi.invalid, true, 'ELE-02: fc>=20kHz deve sinalizar invalid=true');

  elements.get('hpfCutoff').value = '100';
  elements.get('lpfCutoff').value = '80';
  vm.runInContext('setHpfEnabled(true, false); setLpfEnabled(true, true);', ctx);
  const dspOverlap = vm.runInContext('evaluatePhysicalConstraints(currentCurves, 10, 1000).some(c => c.code === "DSP_HPF_GE_LPF")', ctx);
  assert.strictEqual(dspOverlap, true, 'ELE-01: HPF >= LPF com ambos ativos deve emitir DSP_HPF_GE_LPF');

  elements.get('hpfCutoff').value = '-5';
  vm.runInContext('recalculate()', ctx);
  const dspHpfBad = vm.runInContext('evaluatePhysicalConstraints(currentCurves, 10, 1000).some(c => c.code === "DSP_HPF_INVALID")', ctx);
  assert.strictEqual(dspHpfBad, true, 'ELE-02: HPF <= 0 ativo deve emitir DSP_HPF_INVALID');
  elements.get('hpfCutoff').value = '36';
  elements.get('lpfCutoff').value = '80';
  vm.runInContext('setHpfEnabled(false, false); setLpfEnabled(false, true);', ctx);

  // --- 28.3 ELE-04/06/07/08/10: Segurança Elétrica & Térmica ---
  // DVC paralelo não pode dividir Re duas vezes (ELE-10)
  elements.get('elNumSpk').value = '1';
  elements.get('elCoils').value = '2';
  elements.get('elZCoil').value = '4';
  elements.get('tsRe').value = '3.6';
  elements.get('elCoilMode').value = 'parallel';
  elements.get('elSpkMode').value = 'parallel';
  vm.runInContext('updateElectrical(false)', ctx);
  const dvcRe = vm.runInContext('lastElectricalAudit.reTotal', ctx);
  approx(dvcRe, 1.8, 0.01, 'ELE-10: DVC paralelo deve resultar Re/2 (1.8 Ω), nunca Re/4 (0.9 Ω)');

  // Z < 0.5 Ω (ELE-04) + Série-Paralelo em ímpar + Amp > 2x Pe (ELE-06) + Cabo 10mm² em 20kW (ELE-08) + Bobina > 250°C (ELE-07)
  elements.get('elNumSpk').value = '4';
  elements.get('elCoils').value = '2';
  elements.get('elZCoil').value = '2';
  elements.get('elCoilMode').value = 'parallel';
  elements.get('elSpkMode').value = 'parallel'; // Z_total = 0.25 Ω
  elements.get('tsPe').value = '500'; // Pe_total = 2000 W
  elements.get('elAmpPower').value = '20000'; // > 2x Pe_total + 1900 A
  elements.get('elPwrGauge').value = '10';
  elements.get('elMeasV').value = '60'; // 60^2 / 0.25 = 14400 W -> >> 250 °C
  elements.get('elLeMh').value = '-5';
  vm.runInContext('updateElectrical(false)', ctx);
  const elCodes = vm.runInContext('lastElectricalAudit.issues.map(i => i.code)', ctx);
  assert(elCodes.includes('ELE_IMPEDANCE_TOO_LOW'), 'ELE-04: Z < 0.5 Ω deve gerar ELE_IMPEDANCE_TOO_LOW');
  assert(elCodes.includes('ELE_AMP_OVERPOWER'), 'ELE-06: Amp > 2x Pe_total deve gerar ELE_AMP_OVERPOWER');
  assert(elCodes.includes('ELE_COIL_OVERTEMP'), 'ELE-07: Bobina > 250 °C deve gerar ELE_COIL_OVERTEMP');
  assert(elCodes.includes('ELE_CABLE_AMPACITY'), 'ELE-08: Cabo 10 mm² sobrecarregado deve gerar ELE_CABLE_AMPACITY');
  assert(elCodes.includes('ELE_VOLTAGE_DROP_CRITICAL'), 'ELE-08: Queda > 5% / V_amp < 10.5 V deve gerar ELE_VOLTAGE_DROP_CRITICAL');
  assert(!elements.get('elDspResult').innerHTML.includes('C_z = <b>-'), 'FIS-06: Zobel nunca pode exibir capacitância negativa');

  elements.get('elNumSpk').value = '3';
  elements.get('elSpkMode').value = 'series-parallel';
  vm.runInContext('updateElectrical(false)', ctx);
  assert(vm.runInContext('lastElectricalAudit.issues.some(i => i.code === "ELE_INVALID_SERIES_PARALLEL")', ctx), 'ELE-04: Série-Paralelo em 3 drivers deve gerar ELE_INVALID_SERIES_PARALLEL');

  // --- 28.4 CAD-01/02/05/08/09/10: Folga proporcional, Lv<=t, L-Port c/ divisória, colisões, MDF<15mm ---
  const cad01Round = vm.runInContext(`validateBuildGeometry({
    A: 700, B: 520, C_top: 355, D_bot: 355, t: 18, nDrivers: 1, tsDia: 15, Sd_cm2: 855,
    boxType: 'bass-reflex', portType: 'round', numDucts: 1, ductDia: 6, ductThick: 1.5, LvCm: 30.0
  })`, ctx); // folga = 55 mm (>40 antigo, mas < 0.50*152.4 = 76.2 mm)
  assert(cad01Round.issues.some(i => i.code === 'PORT_DEPTH_COLLISION'), 'CAD-01: 6" cilíndrico com 55 mm (< 0.50×D = 76.2 mm) deve bloquear');

  const cad01Slot = vm.runInContext(`validateBuildGeometry({
    A: 700, B: 520, C_top: 350, D_bot: 350, t: 18, nDrivers: 1, tsDia: 15, Sd_cm2: 855,
    boxType: 'bass-reflex', portType: 'slot_wall', slotW: 40, slotH: 8, slotWallThick: 18, LvCm: 30.0
  })`, ctx); // folga = 50 mm (< 0.75*80 = 60 mm)
  assert(cad01Slot.issues.some(i => i.code === 'PORT_DEPTH_COLLISION'), 'CAD-01: Slot H=80mm com 50 mm (< 0.75×H = 60 mm) deve bloquear');

  const cad02Lv = vm.runInContext(`validateBuildGeometry({
    A: 700, B: 520, C_top: 400, D_bot: 400, t: 18, nDrivers: 1, tsDia: 15, Sd_cm2: 855,
    boxType: 'bass-reflex', portType: 'round', numDucts: 1, ductDia: 4, ductThick: 1.5, LvCm: 1.5
  })`, ctx);
  assert(cad02Lv.issues.some(i => i.code === 'PORT_LV_SHORTER_THAN_WALL'), 'CAD-02: 0 < Lv <= t (15 mm <= 18 mm) deve bloquear');

  const cad05Div = vm.runInContext(`computePortRoutingPlan({
    portRouting: 'l_bend', portType: 'round', A: 800, B: 450, C_min: 300, t: 18,
    lvMm: 580, odMm: 104.6, numDucts: 2, hasCenterDiv: true
  })`, ctx);
  assert.strictEqual(cad05Div.fits, false, 'CAD-05: L-Port com divisória central (câmara 391 mm) não pode caber para Lv=580mm');

  const cad08Tri = vm.runInContext(`validateBuildGeometry({
    A: 420, B: 420, C_top: 400, D_bot: 400, t: 18, nDrivers: 1, tsDia: 15, Sd_cm2: 855,
    boxType: 'bass-reflex', portType: 'triangle', triCount: 2, triA: 20, triB: 20, LvCm: 18.0
  })`, ctx);
  assert(cad08Tri.issues.some(i => i.code === 'BAFFLE_HOLE_COLLISION'), 'CAD-08: Colisão triângulo × driver deve gerar BAFFLE_HOLE_COLLISION');

  const cad10Thin = vm.runInContext(`validateBuildGeometry({
    A: 700, B: 520, C_top: 450, D_bot: 450, t: 12, nDrivers: 1, tsDia: 15, Sd_cm2: 855,
    boxType: 'bass-reflex', portType: 'slot_wall', slotW: 40, slotH: 6, slotWallThick: 10, LvCm: 20.0
  })`, ctx);
  assert(cad10Thin.issues.some(i => i.code === 'MDF_THICKNESS_TOO_THIN'), 'CAD-10: MDF 12 mm (< 15 mm) deve gerar MDF_THICKNESS_TOO_THIN');
  assert(cad10Thin.issues.some(i => i.code === 'PORT_WALL_TOO_THIN'), 'CAD-10: Parede de duto 10 mm (< 15 mm) deve gerar PORT_WALL_TOO_THIN');

  // --- 28.5 CAD-11 & PRO-10: Nesting oversized + #btnPrintDossierA4 travado ---
  const nestBad = vm.runInContext(`computeSheetNesting2D([
    { id: 'P_HUGE', name: 'Painel Gigante', kind: 'mdf', qty: 1, cutSize: { w: 3000, h: 2000 } },
    { id: 'P_ZERO', name: 'Painel Nulo', kind: 'mdf', qty: 1, cutSize: { w: 0, h: 500 } }
  ])`, ctx);
  assert.strictEqual(nestBad.oversizedParts.length, 1, 'CAD-11: Peça > 2750×1830 mm deve aparecer em oversizedParts');
  assert.strictEqual(nestBad.invalidParts.length, 1, 'CAD-11: Peça <= 0 mm deve aparecer em invalidParts');

  elements.get('wlThickness').value = '12';
  vm.runInContext('updateWoodlock()', ctx);
  assert.strictEqual(elements.get('btnPrintDossierA4').disabled, true, 'PRO-10: #btnPrintDossierA4 deve ficar disabled quando há erro crítico P0');
  assert.strictEqual(elements.get('menuExportBuildPackHtml').disabled, true, 'PRO-10: #menuExportBuildPackHtml deve ficar disabled quando há erro crítico P0');
  assert.strictEqual(elements.get('menuPrintBuildPackA4').disabled, true, 'PRO-10: #menuPrintBuildPackA4 deve ficar disabled quando há erro crítico P0');
  elements.get('wlThickness').value = '18';
  vm.runInContext('loadPreset();', ctx);

  // --- 28.5b FIS-03 (BP6 Fb/FbVr <= 0), FIS-07 (Passividade), ELE-03 (HPF OFF + Xmax), FIS-15 (upsertDbDrivers), CAD-02 (G09) ---
  elements.get('boxType').value = 'bp6';
  vm.runInContext('setTuningMode(false); recalculate();', ctx);
  const bp6BaseKpi = elements.get('kpi1Val').textContent;
  elements.get('fbInput').value = '-45';
  vm.runInContext('recalculate()', ctx);
  assert.strictEqual(elements.get('kpi1Val').textContent, bp6BaseKpi, 'FIS-03: BP6 manual Fb=-45 deve ser bloqueado');
  assert(vm.runInContext('lastInputValidationError !== null', ctx), 'FIS-03: BP6 manual Fb=-45 deve registrar lastInputValidationError');
  elements.get('fbInput').value = '65';
  elements.get('fbVrInput').value = '-30';
  vm.runInContext('recalculate()', ctx);
  assert(vm.runInContext('lastInputValidationError !== null', ctx), 'FIS-03: BP6 manual FbVr=-30 deve registrar lastInputValidationError');
  elements.get('fbVrInput').value = '35';
  elements.get('boxType').value = 'bass-reflex';
  vm.runInContext('setTuningMode(true); loadPreset();', ctx);

  // FIS-07: Passividade pós-varredura
  const passMeta = vm.runInContext('({ ok: currentCurves.meta.passivityOk, minZ: currentCurves.meta.minZMag, re: currentCurves.meta.Re })', ctx);
  assert.strictEqual(passMeta.ok, true, 'FIS-07: Varredura normal deve ser passiva (passivityOk=true)');
  assert(passMeta.minZ >= passMeta.re * 0.999, `FIS-07: minZ (${passMeta.minZ}) deve ser >= Re (${passMeta.re})`);
  const fakePassViolation = vm.runInContext(`(() => {
    const fake = Object.assign({}, currentCurves, { meta: Object.assign({}, currentCurves.meta, { passivityOk: false, minZMag: 1.0 }) });
    return evaluatePhysicalConstraints(fake, 10, 1000).some(c => c.code === 'FIS_PASSIVITY_VIOLATION');
  })()`, ctx);
  assert.strictEqual(fakePassViolation, true, 'FIS-07: passivityOk=false deve emitir FIS_PASSIVITY_VIOLATION');

  // ELE-03: Caixa ventilada sem HPF com Xpk > Xmax
  vm.runInContext('setHpfEnabled(false, true);', ctx);
  const noHpfRisk = vm.runInContext('evaluatePhysicalConstraints(currentCurves, 10, 1000).some(c => c.subCode === "ELE_NO_HPF_XMAX_RISK" && c.noHpfProtection === true)', ctx);
  assert.strictEqual(noHpfRisk, true, 'ELE-03: Caixa ventilada em Pe com HPF OFF e Xpk > Xmax deve emitir ELE_NO_HPF_XMAX_RISK');

  // FIS-15: upsertDbDrivers rejeita drivers inválidos e aceita válidos
  const upsertRes = vm.runInContext(`upsertDbDrivers([
    { brand: 'Bad1', model: 'NegFs', fs: -35, vas: 50, qes: 0.4, qms: 5, re: 4, sd: 500, pe: 500, xmax: 10 },
    { brand: 'Bad2', model: 'NegLe', fs: 35, vas: 50, qes: 0.4, qms: 5, re: 4, sd: 500, pe: 500, xmax: 10, le: -1 },
    { brand: 'Bad3', model: 'ZeroPe', fs: 35, vas: 50, qes: 0.4, qms: 5, re: 4, sd: 500, pe: 0, xmax: 10 },
    { brand: 'Good', model: 'Valid12', fs: 35, vas: 50, qes: 0.4, qms: 5, re: 4, sd: 500, pe: 500, xmax: 10, le: 1.2, diameter_in: 12, znom: 4 }
  ])`, ctx);
  assert.strictEqual(upsertRes.length, 1, `FIS-15: upsertDbDrivers deve aceitar apenas 1 driver válido (aceitou ${upsertRes.length})`);

  // CAD-02: PGS G09 reprova lvMm <= t
  const g09Fail = vm.runInContext(`validatePgsGeometry({
    envelope: { A: 500, B: 400, C: 300, D: 300, F: 536, E: 436, C_ext: 336, D_ext: 336 },
    material: { thickness: 18 }, topology: 'bass-reflex',
    volumes: { VbTarget: 50, VrTarget: 0, VnetVerified: 50, deltaL: 0, Vsub: 2, Vduto: 1, Vbracing: 0 },
    parts: [], drivers: [{ mountMode: 'normal' }], ducts: [{ id: 'D1', lvMm: 15, axis: '-Z', origin: [0,0,100] }],
    cutouts: [], joints: [], manufacturing: { assemblySequence: [], cutList: [] }
  }, { issues: [] }).find(c => c.code === 'G09').pass`, ctx);
  assert.strictEqual(g09Fail, false, 'CAD-02: PGS G09 deve reprovar quando lvMm (15 mm) <= t (18 mm)');

  // --- 28.6 PRO-03 / PRO-04 / PRO-05 / PRO-12: Anti-XSS, Anti-NaN Dossiê & Sanitização FreeCAD ---
  vm.runInContext(`applyDbDriver({ name: '<img src=x onerror=alert(1)>', fs: 40, qes: 0.42, qms: 6.0, vas: 185, re: 5.1, pe: 800, sd: 1210, xmax: 10, diameter_in: 18 })`, ctx);
  const badgeHtml = elements.get('dbDriverBadge').innerHTML;
  assert(!badgeHtml.includes('<img') && badgeHtml.includes('&lt;img'), `PRO-03: applyDbDriver deve escapar HTML no badge (obtido: ${badgeHtml})`);

  const safeDossierHtml = vm.runInContext(`(() => {
    const p = JSON.parse(JSON.stringify(lastBuildPack));
    p.acoustics.Vb = NaN;
    p.acoustics.Fb = Infinity;
    p.acoustics.F3 = undefined;
    return buildPackHtmlString(p, [], '', '', '');
  })()`, ctx);
  assert(!safeDossierHtml.includes('NaN') && !safeDossierHtml.includes('Infinity'), 'PRO-04: buildPackHtmlString não pode emitir NaN/Infinity');

  const fcMacro = vm.runInContext(`(() => {
    const p = JSON.parse(JSON.stringify(lastBuildPack));
    p.driver.name = 'Sub """ ; import os';
    p.acoustics.Vb = NaN;
    return buildFreeCadMacroString(p, 0);
  })()`, ctx);
  const docLines = fcMacro.split('\n').slice(0, 4).join('\n');
  assert(!docLines.includes('Sub """'), 'PRO-05: buildFreeCadMacroString deve sanitizar """ na docstring Python');
  assert(!fcMacro.includes(':NaN') && !fcMacro.includes('Infinity'), 'PRO-12: Payload JSON da macro FreeCAD não pode conter NaN/Infinity');

  // --- 28.7 PRO-01 (docs auxiliares) & drivers-db.html VM Runtime Gate (PRO-02/03/04/09, FIS-02/06/15) ---
  const forbiddenAll = /\b(bassbox|bb6|elisa|winisd|ht audio|hornresp|vituixcad|boxsim|unibox|akabak)\b/gi;
  const mdFiles = fs.readdirSync(ROOT).filter(f => f.endsWith('.md'));
  for (const mf of mdFiles) {
    const txt = fs.readFileSync(path.join(ROOT, mf), 'utf8');
    const hits = txt.match(forbiddenAll) || [];
    assert.strictEqual(hits.length, 0, `PRO-01: ${mf} contém termo proibido: ${[...new Set(hits)].join(', ')}`);
  }
  assert(dbHtml.includes('URL.revokeObjectURL('), 'PRO-09: drivers-db.html deve revogar Blob URLs');

  // Execução real em VM do script de drivers-db.html
  const dbScriptMatch = dbHtml.match(/<script>([\s\S]*?)<\/script>/g);
  const dbMainJs = dbScriptMatch[dbScriptMatch.length - 1].replace(/^<script>|<\/script>$/g, '');
  const dbEls = new Map();
  const mkDbEl = id => {
    if (!dbEls.has(id)) {
      dbEls.set(id, {
        id, value: '', innerHTML: '', textContent: '', checked: false, disabled: false,
        style: {}, classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
        addEventListener() {}, appendChild() {}, removeChild() {}, click() {},
        querySelector() { return null; }, querySelectorAll() { return []; }
      });
    }
    return dbEls.get(id);
  };
  let dbAlerts = [];
  const dbCtx = vm.createContext({
    console, Math, Date, JSON, Number, String, Array, Object, Boolean, RegExp, parseFloat, parseInt, isNaN, isFinite,
    setTimeout: () => 0, clearTimeout: () => {},
    alert: msg => { dbAlerts.push(String(msg)); },
    confirm: () => true,
    localStorage: { _m: {}, getItem(k) { return this._m[k] || null; }, setItem(k, v) { this._m[k] = String(v); }, removeItem(k) { delete this._m[k]; } },
    URL: { createObjectURL: () => 'blob:mock', revokeObjectURL: () => {} },
    Blob: function(p, o) { this.parts = p; this.opts = o; },
    window: { location: { href: 'http://localhost/drivers-db.html', search: '', hash: '' }, addEventListener() {} },
    document: {
      getElementById: id => mkDbEl(id),
      querySelector: () => null,
      querySelectorAll: () => [],
      createElement: tag => mkDbEl('dyn_' + tag),
      addEventListener() {},
      body: { appendChild() {}, removeChild() {} }
    },
    html2pdf: () => ({ set() { return this; }, from() { return this; }, save() {} })
  });
  vm.runInContext(dbMainJs, dbCtx);

  // Testa CLAudioDatabaseAgent.validate() em runtime
  const dbValBad = vm.runInContext(`CLAudioDatabaseAgent.validate({ brand: 'Test', model: 'X', diameter_in: 12, znom: 4, pe: -100, xmax: 0, fs: 40, qes: 0.4, qms: 6, vas: 50, sd: 500, re: 3.5, le: -2 })`, dbCtx);
  assert.strictEqual(dbValBad.valid, false, 'FIS-02/06: drivers-db validate() deve reprovar Pe<=0, Xmax<=0 e Le<0');
  assert(dbValBad.errors.some(e => e.includes('Le')), 'FIS-06: validate() deve reportar erro de Le < 0');

  // Testa confirmTSVImport() rejeitando inválido e aceitando válido
  const beforeLen = vm.runInContext('DRIVER_CATALOG.length', dbCtx);
  vm.runInContext(`
    parsedTsvData = [
      { brand: 'BadTsv', model: 'NegLe', diameter_in: 12, znom: 4, pe: 500, xmax: 10, fs: 40, qes: 0.4, qms: 6, vas: 50, sd: 500, re: 3.5, le: -1 },
      { brand: '<img src=x onerror=alert(1)>', model: 'Safe12', year: '<b>2025</b>', diameter_in: 12, znom: 4, pe: 500, xmax: 10, fs: 40, qes: 0.4, qms: 6, vas: 50, sd: 500, re: 3.5, le: 1.2 }
    ];
    confirmTSVImport();
  `, dbCtx);
  const afterLen = vm.runInContext('DRIVER_CATALOG.length', dbCtx);
  assert.strictEqual(afterLen, beforeLen + 1, 'FIS-15: confirmTSVImport() deve importar apenas o driver válido e rejeitar o inválido');

  // Testa renderTable() anti-XSS em runtime
  const tblHtml = dbEls.get('db-table-body').innerHTML;
  assert(!tblHtml.includes('<img src=x') && tblHtml.includes('&lt;img src=x'), 'PRO-03: drivers-db renderTable() deve escapar payload XSS em brand');
  assert(!tblHtml.includes('<b>2025</b>') && tblHtml.includes('&lt;b&gt;2025&lt;/b&gt;'), 'PRO-03: drivers-db renderTable() deve escapar payload XSS em year');

  // Testa renderPrintableReport() anti-XSS e anti-NaN + downloadReportPDF() bloqueio P0
  mkDbEl('inp-brand').value = '<img src=x onerror=alert(1)>';
  mkDbEl('inp-model').value = 'BadModel';
  mkDbEl('inp-dia').value = '12';
  mkDbEl('inp-znom').value = '4';
  mkDbEl('inp-pe').value = '0';
  mkDbEl('inp-xmax').value = '-5';
  mkDbEl('inp-fs').value = '';
  mkDbEl('inp-vas').value = '50';
  mkDbEl('inp-qes').value = '0';
  mkDbEl('inp-qms').value = '6';
  mkDbEl('inp-sd').value = '500';
  mkDbEl('inp-re').value = '3.5';
  mkDbEl('inp-le').value = '-1';
  vm.runInContext('renderPrintableReport()', dbCtx);
  const repHtml = mkDbEl('report-printable').innerHTML;
  assert(!repHtml.includes('<img src=x') && repHtml.includes('&lt;img src=x'), 'PRO-03: renderPrintableReport() deve escapar HTML XSS');
  assert(!repHtml.includes('NaN') && !repHtml.includes('Infinity'), 'PRO-04: renderPrintableReport() não pode emitir NaN/Infinity');
  const pdfOk = vm.runInContext('downloadReportPDF()', dbCtx);
  assert.strictEqual(pdfOk, false, 'PRO-02: downloadReportPDF() deve retornar false e bloquear driver inválido');

  // Restaura Golden Master limpo
  elements.get('driverPreset').value = 'oversound';
  vm.runInContext('loadPreset();', ctx);
});

// ============================================================================
// SUITE 29: Lote P0-B — CAD 3D Collisions (CAD-03), Side-Firing (CAD-04),
//           Air Velocity Gate (CAD-06) & Full 3D Exporter Parity (CAD-14)
// ============================================================================
runSuite('29. Lote P0-B CAD 3D (CAD-03 Collisions, CAD-04 Side-Firing, CAD-06 Aero Gate, CAD-14 Parity)', () => {
  // --- 29.1 CAD-03: Colisão 3D duto × ímã/cesta do driver e duto × travamentos internos ---
  const colDrvNormal = vm.runInContext(`(() => {
    const mockModel = {
      envelope: { F: 636, E: 536, A: 600, B: 500, C: 280, D: 280, D_ext: 316 },
      material: { thickness: 18 },
      drivers: [{ mountMode: 'normal' }],
      parts: [
        { id: 'P_PORT_1', name: 'Tubo Lateral', kind: 'port', area: 0, sideFiring: true, origin: [100, 210, 100], size: [420, 104, 104] }
      ],
      cutouts: [
        { id: 'CUT_DRV_1', partId: 'P_FRONT_BAFFLE', kind: 'driver', shape: 'round', label: 'Driver 18"', xInt: 300, yInt: 250, dia: 420 },
        { id: 'CUT_PORT_1', partId: 'P_SIDES', panel: 'lateral_dir', kind: 'port', shape: 'round', label: 'Duto Lateral #1', xInt: 180, yInt: 250, dia: 104, lvMm: 420 }
      ]
    };
    return detectPgs3dCollisions(mockModel, { portRouting: 'side_firing', mountMode: 'normal' });
  })()`, ctx);
  assert(colDrvNormal.some(c => c.code === 'PORT_DRIVER_3D_COLLISION'), 'CAD-03: Duto side_firing atravessando ímã/cesta do driver deve gerar PORT_DRIVER_3D_COLLISION');

  const colDrvInv = vm.runInContext(`(() => {
    const mockModel = {
      envelope: { F: 636, E: 536, A: 600, B: 500, C: 280, D: 280, D_ext: 316 },
      material: { thickness: 18 },
      drivers: [{ mountMode: 'inverted' }],
      parts: [
        { id: 'P_PORT_1', name: 'Tubo Lateral', kind: 'port', area: 0, sideFiring: true, origin: [100, 210, 100], size: [420, 104, 104] }
      ],
      cutouts: [
        { id: 'CUT_DRV_1', partId: 'P_FRONT_BAFFLE', kind: 'driver', shape: 'round', label: 'Driver 18"', xInt: 300, yInt: 250, dia: 420 },
        { id: 'CUT_PORT_1', partId: 'P_SIDES', panel: 'lateral_dir', kind: 'port', shape: 'round', label: 'Duto Lateral #1', xInt: 180, yInt: 250, dia: 104, lvMm: 420 }
      ]
    };
    return detectPgs3dCollisions(mockModel, { portRouting: 'side_firing', mountMode: 'inverted' });
  })()`, ctx);
  assert.strictEqual(colDrvInv.some(c => c.code === 'PORT_DRIVER_3D_COLLISION'), false, 'CAD-03: Driver montado invertido (ímã p/ fora) não pode gerar colisão interna');

  const colLBendDrv = vm.runInContext(`(() => {
    const mockModel = {
      envelope: { F: 736, E: 536, A: 700, B: 500, C: 300, D: 300, D_ext: 336 },
      material: { thickness: 18 },
      drivers: [{ mountMode: 'normal' }],
      parts: [
        { id: 'P_PORT_1', name: 'Tubo L-Port', kind: 'port', area: 0, origin: [580, 200, 150], size: [104, 104, 180] }
      ],
      cutouts: [
        { id: 'CUT_DRV_1', partId: 'P_FRONT_BAFFLE', kind: 'driver', shape: 'round', label: 'Driver 15"', xInt: 250, yInt: 250, dia: 355 },
        { id: 'CUT_PORT_1', partId: 'P_FRONT_BAFFLE', kind: 'port', shape: 'round', label: 'Duto L #1', xInt: 610, yInt: 250, dia: 104, lvMm: 520 }
      ]
    };
    return detectPgs3dCollisions(mockModel, {
      portRouting: 'l_bend', mountMode: 'normal',
      portRoutePlan: { l1Mm: 110, l2Mm: 350, rElbow: 85 }
    });
  })()`, ctx);
  assert(colLBendDrv.some(c => c.code === 'PORT_DRIVER_3D_COLLISION'), 'CAD-03: Trecho 2 de L-Port atravessando ímã do driver deve gerar PORT_DRIVER_3D_COLLISION');

  const colBrace = vm.runInContext(`(() => {
    const mockModel = {
      envelope: { F: 736, E: 536, A: 700, B: 500, C: 400, D: 400, D_ext: 436 },
      material: { thickness: 18 },
      drivers: [{ mountMode: 'normal' }],
      parts: [
        { id: 'P_PORT_1', name: 'Tubo Frontal', kind: 'port', area: 0, origin: [580, 200, 150], size: [104, 104, 280] },
        { id: 'P_BRACE_LR', name: 'Trava LR', kind: 'batten', origin: [18, 225, 220], size: [700, 50, 18] },
        { id: 'P_MATRIX_V', name: 'Matriz V', kind: 'divider', matrixMeta: { axis: 'V', cols: 2, rows: 1 }, origin: [359, 18, 18], size: [18, 500, 400] }
      ],
      cutouts: [
        { id: 'CUT_PORT_1', partId: 'P_FRONT_BAFFLE', kind: 'port', shape: 'round', label: 'Duto #1', xInt: 610, yInt: 250, dia: 104, lvMm: 280 }
      ]
    };
    return detectPgs3dCollisions(mockModel, { portRouting: 'straight', mountMode: 'normal' });
  })()`, ctx);
  assert(colBrace.some(c => c.code === 'PORT_BRACE_3D_COLLISION' && c.targetId === 'P_BRACE_LR'), 'CAD-03: Duto interceptando P_BRACE_LR deve gerar PORT_BRACE_3D_COLLISION');

  // --- 29.2 CAD-04: Side-Firing fura lateral_dir (não frontal) e exporta eixo lateral em DXF 2D/3D, OBJ e FreeCAD ---
  elements.get('driverPreset').value = 'oversound';
  vm.runInContext('loadPreset(); selectTopology("bass-reflex");', ctx);
  elements.get('portType').value = 'round';
  elements.get('ductDia').value = '4.0';
  elements.get('numDucts').value = '2';
  elements.get('wlPortRouting').value = 'side_firing';
  elements.get('wlWidthA').value = '820';
  elements.get('wlHeightB').value = '560';
  vm.runInContext('recalculate(); updateWoodlock();', ctx);
  const sfPack = vm.runInContext('lastBuildPack', ctx);
  const sfSideHoles = sfPack.baffleHoles.filter(h => h.kind === 'port' && h.panel === 'lateral_dir');
  const sfFrontPorts = sfPack.baffleHoles.filter(h => h.kind === 'port' && h.panel === 'frontal');
  assert.strictEqual(sfSideHoles.length, 2, `CAD-04: side_firing com 2 dutos deve alocar 2 furos em lateral_dir (obtido ${sfSideHoles.length})`);
  assert.strictEqual(sfFrontPorts.length, 0, 'CAD-04: side_firing não pode alocar furos de duto no painel frontal');
  assert(sfPack.geometry.cutouts.filter(c => c.kind === 'port').every(c => c.partId === 'P_SIDES' && c.panel === 'lateral_dir'), 'CAD-04: cutouts PGS de side_firing devem apontar para P_SIDES / lateral_dir');
  assert.strictEqual(sfPack.geometry.ducts[0].axis, '-X', 'CAD-04: duto PGS side_firing deve ter axis === "-X"');

  const sfDxf2d = vm.runInContext('buildPgsDxfString(lastBuildPack)', ctx);
  assert(sfDxf2d.includes('SIDE-FIRING'), 'CAD-04: DXF 2D deve desenhar recorte SIDE-FIRING na vista lateral');
  const sfDxf3d = vm.runInContext('buildPgs3dDxfString(lastBuildPack, 0)', ctx);
  const sfDxf3dPortFaces = (sfDxf3d.match(/3DFACE\r\n8\r\nDUTOS_3D/g) || []).length;
  assert(sfDxf3dPortFaces >= 40, `CAD-04/CAD-14: DXF 3D side_firing (2 dutos) deve gerar >= 40 faces em DUTOS_3D (obtido ${sfDxf3dPortFaces})`);
  const sfObj = vm.runInContext('buildPgsObjString(lastBuildPack, 0)', ctx);
  assert(sfObj.includes('o P_PORT_1_SIDE_1') && sfObj.includes('o P_PORT_1_SIDE_2'), 'CAD-04/CAD-14: OBJ side_firing deve exportar 2 tubos laterais P_PORT_1_SIDE_1 e _2');
  assert(sfObj.includes('o RING_SIDE_PORT_1') && sfObj.includes('o RING_SIDE_PORT_2'), 'CAD-04: OBJ side_firing deve exportar aros laterais RING_SIDE_PORT_1 e _2');
  const sfFc = vm.runInContext('buildFreeCadMacroString(lastBuildPack, 0)', ctx);
  assert(sfFc.includes('c.get("panel") == "lateral_dir"') && sfFc.includes('{pid}_SIDE_') && sfFc.includes('"portRouting":"side_firing"'), 'CAD-04/CAD-14: FreeCAD macro deve cortar P_SIDE_RIGHT e extrudar dutos side_firing em +X');

  // --- 29.3 CAD-06: Velocidade do ar (5%–7% Mach amarelo liberado / > 7% Mach bloqueado com override explícito) ---
  const cad06Moderate = vm.runInContext(`validateBuildGeometry({
    A: 700, B: 520, C_top: 420, D_bot: 420, t: 18, nDrivers: 1, tsDia: 15, Sd_cm2: 855,
    boxType: 'bass-reflex', portType: 'round', numDucts: 1, ductDia: 4, ductThick: 1.5, LvCm: 15.0,
    airVel: 21.5
  })`, ctx);
  assert.strictEqual(cad06Moderate.aeroBlocked, false, 'CAD-06: 21.5 m/s (5%–7% Mach) não deve bloquear exportação CAD por padrão');
  assert(cad06Moderate.issues.some(i => i.code === 'PORT_AIR_VELOCITY_MODERATE' && i.requiresConfirm === false), 'CAD-06: faixa 5%–7% Mach deve emitir PORT_AIR_VELOCITY_MODERATE sem exigir confirmação');

  const cad06StraightOver = vm.runInContext(`validateBuildGeometry({
    A: 700, B: 520, C_top: 420, D_bot: 420, t: 18, nDrivers: 1, tsDia: 15, Sd_cm2: 855,
    boxType: 'bass-reflex', portType: 'round', numDucts: 1, ductDia: 4, ductThick: 1.5, LvCm: 15.0,
    airVel: 25.0
  })`, ctx);
  assert.strictEqual(cad06StraightOver.aeroBlocked, true, 'CAD-06: duto reto com 25.0 m/s (> 7% Mach) deve marcar aeroBlocked=true');
  assert(cad06StraightOver.issues.some(i => i.code === 'PORT_AIR_VELOCITY_CRITICAL' && i.requiresConfirm === true), 'CAD-06: deve emitir PORT_AIR_VELOCITY_CRITICAL com requiresConfirm=true');

  const cad06ExplicitOverride = vm.runInContext(`validateBuildGeometry({
    A: 700, B: 520, C_top: 420, D_bot: 420, t: 18, nDrivers: 1, tsDia: 15, Sd_cm2: 855,
    boxType: 'bass-reflex', portType: 'round', numDucts: 1, ductDia: 4, ductThick: 1.5, LvCm: 15.0,
    airVel: 21.5, velLimit: 17.0
  })`, ctx);
  assert.strictEqual(cad06ExplicitOverride.aeroBlocked, true, 'CAD-06: velLimit explícito 17.0 deve ser respeitado quando fornecido');

  const gateBlocked = vm.runInContext(`checkCadExportGate({ validation: validateBuildGeometry({
    A: 700, B: 520, C_top: 420, D_bot: 420, t: 18, nDrivers: 1, tsDia: 15, Sd_cm2: 855,
    boxType: 'bass-reflex', portType: 'round', numDucts: 1, ductDia: 4, ductThick: 1.5, LvCm: 15.0,
    airVel: 25.0
  }) }, { noPrompt: true })`, ctx);
  assert.strictEqual(gateBlocked.ok, false, 'CAD-06: checkCadExportGate sem confirmação deve bloquear exportação');
  assert.strictEqual(gateBlocked.reason, 'CAD_06_AIR_VELOCITY_BLOCKED', 'CAD-06: reason deve ser CAD_06_AIR_VELOCITY_BLOCKED');

  const gateConfirmed = vm.runInContext(`checkCadExportGate({ validation: validateBuildGeometry({
    A: 700, B: 520, C_top: 420, D_bot: 420, t: 18, nDrivers: 1, tsDia: 15, Sd_cm2: 855,
    boxType: 'bass-reflex', portType: 'round', numDucts: 1, ductDia: 4, ductThick: 1.5, LvCm: 15.0,
    airVel: 25.0
  }) }, { confirmAeroOverride: true, ignoreElectrical: true })`, ctx);
  assert.strictEqual(gateConfirmed.ok, true, 'CAD-06: checkCadExportGate com confirmAeroOverride=true deve liberar exportação');

  const cad06FlaredOk = vm.runInContext(`validateBuildGeometry({
    A: 700, B: 520, C_top: 420, D_bot: 420, t: 18, nDrivers: 1, tsDia: 15, Sd_cm2: 855,
    boxType: 'bass-reflex', portType: 'flared', numDucts: 1, ductDia: 4, ductThick: 1.5, LvCm: 15.0,
    airVel: 21.5
  })`, ctx);
  assert.strictEqual(cad06FlaredOk.aeroBlocked, false, 'CAD-06: duto flared com 21.5 m/s (<= 7% Mach) não pode bloquear');

  const cad06FlaredOver = vm.runInContext(`validateBuildGeometry({
    A: 700, B: 520, C_top: 420, D_bot: 420, t: 18, nDrivers: 1, tsDia: 15, Sd_cm2: 855,
    boxType: 'bass-reflex', portType: 'flared', numDucts: 1, ductDia: 4, ductThick: 1.5, LvCm: 15.0,
    airVel: 26.0
  })`, ctx);
  assert.strictEqual(cad06FlaredOver.aeroBlocked, true, 'CAD-06: duto flared com 26.0 m/s (> 7% Mach) deve marcar aeroBlocked=true');

  // --- 29.4 CAD-14: Paridade 3D completa (numDucts > 1, triMeta, l_bend) em OBJ, DXF 3D, DXF 2D e FreeCAD ---
  // 29.4A: numDucts = 3 (múltiplos dutos cilíndricos retos)
  elements.get('wlPortRouting').value = 'straight';
  elements.get('portType').value = 'round';
  elements.get('ductDia').value = '4.0';
  elements.get('numDucts').value = '3';
  elements.get('wlWidthA').value = '820';
  elements.get('wlHeightB').value = '560';
  vm.runInContext('recalculate(); updateWoodlock();', ctx);
  const obj3 = vm.runInContext('buildPgsObjString(lastBuildPack, 0)', ctx);
  assert(obj3.includes('o P_PORT_1_1') && obj3.includes('o P_PORT_1_2') && obj3.includes('o P_PORT_1_3'), 'CAD-14: OBJ com numDucts=3 deve exportar 3 tubos distintos P_PORT_1_1..3');
  const dxf3d3 = vm.runInContext('buildPgs3dDxfString(lastBuildPack, 0)', ctx);
  const faces3 = (dxf3d3.match(/3DFACE\r\n8\r\nDUTOS_3D/g) || []).length;
  assert.strictEqual(faces3, 60, `CAD-14: DXF 3D com numDucts=3 deve gerar 60 faces 3DFACE em DUTOS_3D (obtido ${faces3})`);

  // 29.4B: triMeta (4 dutos triangulares de canto)
  elements.get('portType').value = 'triangle';
  elements.get('triCount').value = '4';
  elements.get('triA').value = '14';
  elements.get('triB').value = '14';
  vm.runInContext('recalculate(); updateWoodlock();', ctx);
  const objTri = vm.runInContext('buildPgsObjString(lastBuildPack, 0)', ctx);
  assert(objTri.includes('o P_PORT_TRI_1') && objTri.includes('o P_PORT_TRI_4'), 'CAD-14: OBJ com triMeta (4 cantos) deve exportar P_PORT_TRI_1..4');
  const dxf3dTri = vm.runInContext('buildPgs3dDxfString(lastBuildPack, 0)', ctx);
  const facesTri = (dxf3dTri.match(/3DFACE\r\n8\r\nDUTOS_3D/g) || []).length;
  assert.strictEqual(facesTri, 24, `CAD-14: DXF 3D com triMeta (4 cantos × 6 faces) deve gerar 24 faces em DUTOS_3D (obtido ${facesTri})`);

  // 29.4C: l_bend (90° L-Port cilíndrico com 2 dutos — Trecho 1 + Joelho 90° + Trecho 2)
  elements.get('portType').value = 'round';
  elements.get('ductDia').value = '4.0';
  elements.get('numDucts').value = '2';
  elements.get('wlPortRouting').value = 'l_bend';
  vm.runInContext(`(() => {
    recalculate(); updateWoodlock();
    const p = JSON.parse(JSON.stringify(lastBuildPack));
    p.acoustics.portRouting = 'l_bend';
    p.acoustics.portRoutePlan = { routing: 'l_bend', fits: true, l1Mm: 140, l2Mm: 110, rElbow: 85, bendArcMm: 133, clearBackMm: 60 };
    globalThis.__lbPack = p;
  })()`, ctx);
  const objLb = vm.runInContext('buildPgsObjString(globalThis.__lbPack, 0)', ctx);
  assert(objLb.includes('o P_PORT_1_L1_1') && objLb.includes('o P_PORT_1_ELBOW_1') && objLb.includes('o P_PORT_1_L2_1'), 'CAD-14: OBJ l_bend deve exportar L1 + ELBOW + L2 para duto #1');
  assert(objLb.includes('o P_PORT_1_L1_2') && objLb.includes('o P_PORT_1_ELBOW_2') && objLb.includes('o P_PORT_1_L2_2'), 'CAD-14: OBJ l_bend deve exportar L1 + ELBOW + L2 para duto #2');
  const dxf3dLb = vm.runInContext('buildPgs3dDxfString(globalThis.__lbPack, 0)', ctx);
  const facesLb = (dxf3dLb.match(/3DFACE\r\n8\r\nDUTOS_3D/g) || []).length;
  assert(facesLb >= 200, `CAD-14: DXF 3D l_bend (2 dutos × [L1+Elbow+L2]) deve gerar >= 200 faces em DUTOS_3D (obtido ${facesLb})`);
  const dxf2dLb = vm.runInContext('buildPgsDxfString(globalThis.__lbPack)', ctx);
  assert(dxf2dLb.includes('L-PORT L1=140') && dxf2dLb.includes('L2=110'), 'CAD-14: DXF 2D l_bend deve cotar L1 e L2 na vista lateral');
  const fcLb = vm.runInContext('buildFreeCadMacroString(globalThis.__lbPack, 0)', ctx);
  assert(fcLb.includes('def make_elbow_90(') && fcLb.includes('_ELBOW_') && fcLb.includes('_L2_'), 'CAD-14: FreeCAD macro deve conter make_elbow_90 e gerar L1 + ELBOW + L2');

  // Restaura estado padrão limpo
  elements.get('wlPortRouting').value = 'straight';
  elements.get('driverPreset').value = 'oversound';
  vm.runInContext('delete globalThis.__lbPack; loadPreset();', ctx);
});

runSuite('30. Lote P1 Engenharia & Regra 5.6 (Zero Silent Catches, ELE-05/09/11/12, FIS-14, CAD-07, PRO-11)', () => {
  // --- 30.1 Regra 5.6: zero blocos catch vazios em index.html e drivers-db.html ---
  for (const [label, src] of [['index.html', indexHtml], ['drivers-db.html', dbHtml]]) {
    const catches = [...src.matchAll(/catch\s*(?:\([^)]*\))?\s*\{([\s\S]*?)\}/g)];
    const empty = catches.filter(m => m[1].replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, '').trim() === '');
    assert.strictEqual(empty.length, 0, `Regra 5.6: ${label} ainda possui ${empty.length} bloco(s) catch silencioso(s)`);
  }

  // --- 30.2 ELE-05 (EPDR SOA) & CAD-07 (Tubo de órgão + Slot AR > 8:1) ---
  const p1Warns = vm.runInContext(`evaluatePhysicalConstraints({
    frequencies: [20, 40, 80],
    meta: { minEpdrVal: 1.5, minEpdrFreq: 60, zNom: 4, fPipe1: 280, slotAR: 10.5, boxType: 'bass-reflex', Pe: 800, velLimit: 17, Xmax: 15 },
    G1_MaxPower: [800, 800, 800], G8_ConeExcursion: [1, 1, 1], G9_PortAirVel: [5, 5, 5], G13_GroupDelay: [3, 3, 3]
  }, 15, 200)`, ctx);
  assert(p1Warns.some(c => c.code === 'ELE_EPDR_SOA_STRESS' && c.severity === 'warn'), 'ELE-05: EPDR 1.5 Ω (< 0.5*Znom=2 Ω) deve emitir ELE_EPDR_SOA_STRESS');
  assert(p1Warns.some(c => c.code === 'PORT_ORGAN_PIPE_RESONANCE' && c.severity === 'warn'), 'CAD-07: fPipe1=280 Hz (< 400 Hz) deve emitir PORT_ORGAN_PIPE_RESONANCE');
  assert(p1Warns.some(c => c.code === 'PORT_SLOT_AR_HIGH' && c.severity === 'warn'), 'CAD-07: slotAR=10.5 (> 8:1) deve emitir PORT_SLOT_AR_HIGH');

  // --- 30.3 ELE-09 (Cabo áudio) & ELE-11 (Saturação ganho negativo / >40dB) ---
  elements.get('elNumSpk').value = '1';
  elements.get('elCoils').value = '1';
  elements.get('elZCoil').value = '4';
  elements.get('elSpkLen').value = '25';
  elements.get('elSpkGauge').value = '0.5';
  elements.get('elPreoutV').value = '10';
  elements.get('elAmpPower').value = '10';
  vm.runInContext('updateElectrical(false)', ctx);
  const elCodesLow = vm.runInContext('lastElectricalAudit.issues.map(i => i.code)', ctx);
  assert(elCodesLow.includes('ELE_AUDIO_CABLE_LOSS'), 'ELE-09: Cabo de áudio 25m / 0.5mm² deve gerar ELE_AUDIO_CABLE_LOSS');
  assert(elCodesLow.includes('ELE_GAIN_SATURATION'), 'ELE-11: Pre-out 10V > V_alvo deve gerar ELE_GAIN_SATURATION');

  elements.get('elSpkLen').value = '3';
  elements.get('elSpkGauge').value = '4';
  elements.get('elPreoutV').value = '0.05';
  elements.get('elAmpPower').value = '5000';
  vm.runInContext('updateElectrical(false)', ctx);
  const elCodesHi = vm.runInContext('lastElectricalAudit.issues.map(i => i.code)', ctx);
  assert(elCodesHi.includes('ELE_GAIN_EXCESSIVE'), 'ELE-11: Ganho > 40 dB deve gerar ELE_GAIN_EXCESSIVE');

  // --- 30.4 ELE-12: Solver BP4 e Planar respeitam hpfType (não mais BW4 hardcoded) ---
  const bp4Check = vm.runInContext(`(() => {
    const a = analyzeTransferAlignment({ boxType: 'bp4', Fs: 40, Qes: 0.4, Qms: 6, Qts: 0.375, Re: 3.5, Vas: 100, Sd_m2: 0.08, Pe: 800, Vr: 60, Vb: 40, Fb: 65, QL: 7, rho: 1.2041, c: 343.21, hpfHz: 45, hpfType: 'BW6' });
    const b = analyzeTransferAlignment({ boxType: 'bp4', Fs: 40, Qes: 0.4, Qms: 6, Qts: 0.375, Re: 3.5, Vas: 100, Sd_m2: 0.08, Pe: 800, Vr: 60, Vb: 40, Fb: 65, QL: 7, rho: 1.2041, c: 343.21, hpfHz: 45, hpfType: 'LR48' });
    return { a: a.maxUpf, b: b.maxUpf };
  })()`, ctx);
  assert(Math.abs(bp4Check.a - bp4Check.b) > 1e-6, `ELE-12: BP4 deve variar com hpfType (BW6=${bp4Check.a} vs LR48=${bp4Check.b})`);

  const planarCheck = vm.runInContext(`(() => {
    const a = analyzeTransferAlignment({ boxType: 'planar', Fs: 45, Qes: 0.38, Qms: 6, Qts: 0.357, Re: 3.5, Vas: 90, Sd_m2: 0.085, Pe: 800, Vb: 45, alpha: 2, Fb: 55, QL: 7, rho: 1.2041, c: 343.21, hpfHz: 50, hpfType: 'BW6', planarStyle: 'square', planarTunnelMm: 60, planarSt_m2: 0.05, planarRh_m: 0.05, planarAMouth_m: 0.12 });
    const b = analyzeTransferAlignment({ boxType: 'planar', Fs: 45, Qes: 0.38, Qms: 6, Qts: 0.357, Re: 3.5, Vas: 90, Sd_m2: 0.085, Pe: 800, Vb: 45, alpha: 2, Fb: 55, QL: 7, rho: 1.2041, c: 343.21, hpfHz: 50, hpfType: 'LR48', planarStyle: 'square', planarTunnelMm: 60, planarSt_m2: 0.05, planarRh_m: 0.05, planarAMouth_m: 0.12 });
    return { a: a.maxUp, b: b.maxUp };
  })()`, ctx);
  assert(Math.abs(planarCheck.a - planarCheck.b) > 1e-6, `ELE-12: Planar deve variar com hpfType (BW6=${planarCheck.a} vs LR48=${planarCheck.b})`);

  // --- 30.5 FIS-14: Sincronia elNumSpk -> simNumDrivers para N=5..16 ---
  elements.get('elNumSpk').value = '5';
  vm.runInContext('updateElectrical(true)', ctx);
  assert.strictEqual(String(elements.get('simNumDrivers').value), '5', 'FIS-14: elNumSpk=5 deve sincronizar simNumDrivers para 5');
  assert.strictEqual(vm.runInContext('currentCurves.meta.nDrivers', ctx), 5, 'FIS-14: simulação deve recalcular com nDrivers=5');

  // --- 30.6 PRO-11: Tooltips de KPI e insights preenchidos ---
  elements.get('elNumSpk').value = '1';
  elements.get('simNumDrivers').value = '1';
  elements.get('elSpkLen').value = '3';
  elements.get('elSpkGauge').value = '4';
  elements.get('elPreoutV').value = '2';
  elements.get('elAmpPower').value = '1600';
  elements.get('driverPreset').value = 'oversound';
  vm.runInContext('loadPreset();', ctx);
  const kpiTitle = elements.get('kpi1Val').title;
  const kpiTxt = elements.get('kpi1Val').textContent.trim();
  assert(kpiTitle && kpiTitle === kpiTxt, `PRO-11: kpi1Val.title ("${kpiTitle}") deve espelhar textContent ("${kpiTxt}")`);
});

runSuite('31. Live Browser QA Fixes (Slot L-Port 3D Bounds, ELE-08 Copy, 5-20k Decade Priority)', () => {
  // --- 31.1 Slot L-Port 3D Bounds (Horiz & Vert confinados na caixa, sem caixa gigante p/ fora) ---
  for (const orient of ['horizontal', 'vertical']) {
    elements.get('driverPreset').value = 'oversound';
    vm.runInContext('loadPreset(); selectTopology("bass-reflex"); setTuningMode(false);', ctx);
    elements.get('fbInput').value = '26';
    elements.get('portType').value = 'slot_wall';
    elements.get('slotW').value = '58';
    elements.get('slotH').value = '5.5';
    elements.get('slotWallThick').value = '18';
    elements.get('wlPortRouting').value = 'l_bend';
    elements.get('wlSlotOrient').value = orient;
    elements.get('wlWidthA').value = '660';
    elements.get('wlHeightB').value = '573';
    vm.runInContext('recalculate(); updateWoodlock();', ctx);
    const geomCheck = vm.runInContext(`(() => {
      const g = lastBuildPack.geometry;
      const env = g.envelope;
      const ports = g.parts.filter(p => p.kind === 'port');
      return { F: env.F, E: env.E, D_ext: env.D_ext, ports };
    })()`, ctx);
    assert(geomCheck.ports.length >= 1, `31.1 (${orient}): ao menos 1 peça de duto esperada`);
    for (const pt of geomCheck.ports) {
      assert(pt.origin[0] >= -0.5 && pt.origin[1] >= -0.5 && pt.origin[2] >= -0.5, `31.1 (${orient}) ${pt.id}: origin negativo ${JSON.stringify(pt.origin)}`);
      assert(pt.origin[0] + pt.size[0] <= geomCheck.F + 0.5, `31.1 (${orient}) ${pt.id}: X excede F (${pt.origin[0]}+${pt.size[0]} > ${geomCheck.F})`);
      assert(pt.origin[1] + pt.size[1] <= geomCheck.E + 0.5, `31.1 (${orient}) ${pt.id}: Y excede E (${pt.origin[1]}+${pt.size[1]} > ${geomCheck.E})`);
      assert(pt.origin[2] + pt.size[2] <= geomCheck.D_ext + 0.5, `31.1 (${orient}) ${pt.id}: Z excede D_ext (${pt.origin[2]}+${pt.size[2]} > ${geomCheck.D_ext})`);
      const minDim = Math.min(pt.size[0], pt.size[1], pt.size[2]);
      assert.strictEqual(minDim, 18, `31.1 (${orient}) ${pt.id}: espessura do MDF do duto régua deve ser 18 mm, obtido ${minDim} (${JSON.stringify(pt.size)})`);
    }
  }

  // --- 31.2 ELE-08 Copy Truthfulness: >5% sem V_amp < 10.5V não pode imprimir "< 10.5 V" ---
  elements.get('elAmpPower').value = '1000';
  elements.get('elVbat').value = '12.6';
  elements.get('elPwrLen').value = '4.5';
  elements.get('elPwrGauge').value = '21';
  vm.runInContext('updateElectrical(false)', ctx);
  const msgPctOnly = vm.runInContext('(lastElectricalAudit.issues.find(i => i.code === "ELE_VOLTAGE_DROP_CRITICAL") || {}).msg || ""', ctx);
  assert(msgPctOnly.includes('> 5%') && !msgPctOnly.includes('< 10.5 V'), `31.2: 11.87 V não pode dizer "< 10.5 V" (obtido: ${msgPctOnly})`);

  elements.get('elPwrGauge').value = '6';
  vm.runInContext('updateElectrical(false)', ctx);
  const msgUnder105 = vm.runInContext('(lastElectricalAudit.issues.find(i => i.code === "ELE_VOLTAGE_DROP_CRITICAL") || {}).msg || ""', ctx);
  assert(msgUnder105.includes('< 10.5 V'), `31.2: V_amp < 10.5 V deve incluir "< 10.5 V" (obtido: ${msgUnder105})`);

  // --- 31.3 5–20k Decade Priority: 100, 1k e 10k nunca são ocultados ---
  const placedFreqs = vm.runInContext(`(() => {
    const majors = getLogFreqTicks(5, 20000, true).majors;
    const padL = 55, pw = 860, tw = 26;
    const xMap = f => padL + ((Math.log10(f) - Math.log10(5)) / (Math.log10(20000) - Math.log10(5))) * pw;
    const cands = majors.map((f, idx) => {
      const x = xMap(f);
      return { f, idx, x, txt: String(f), tw, align: 'center', left: x - tw / 2, right: x + tw / 2 };
    });
    return selectNonOverlappingFreqLabels(cands, 4).map(c => c.f);
  })()`, ctx);
  for (const must of [5, 10, 50, 100, 500, 1000, 5000, 10000, 20000]) {
    assert(placedFreqs.includes(must), `31.3: década ${must} Hz foi ocultada (obtidos: ${placedFreqs.join(',')})`);
  }

  // Restaura estado padrão limpo
  elements.get('wlPortRouting').value = 'straight';
  elements.get('wlSlotOrient').value = 'horizontal';
  elements.get('elAmpPower').value = '1600';
  elements.get('elPwrGauge').value = '21';
  elements.get('driverPreset').value = 'oversound';
  vm.runInContext('setTuningMode(true); loadPreset();', ctx);
});

runSuite('32. Modular Architecture & Build Integrity (src/ -> index.html & drivers-db.html)', () => {
  const buildMod = require(path.join(ROOT, 'scripts', 'build.js'));
  const chk = buildMod.verifyBuild(ROOT);
  assert.strictEqual(chk.indexMatch, true, `Build drift em index.html: src=${chk.indexHash.slice(0,12)} vs disk=${chk.indexDiskHash.slice(0,12)}`);
  assert.strictEqual(chk.dbMatch, true, `Build drift em drivers-db.html: src=${chk.dbHash.slice(0,12)} vs disk=${chk.dbDiskHash.slice(0,12)}`);
  assert.strictEqual(chk.ok, true, 'scripts/build.js verifyBuild(ROOT) deve retornar ok=true');

  const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'data', 'drivers-catalog.json'), 'utf8'));
  assert(Array.isArray(catalog) && catalog.length >= 1063, `drivers-catalog.json deve conter >= 1063 drivers (obtido ${catalog.length})`);

  const forbiddenAll = /\b(bassbox|bb6|elisa|winisd|ht audio|hornresp|vituixcad|boxsim|unibox|akabak)\b/gi;
  const srcFiles = [];
  const walk = dir => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else srcFiles.push(full);
    }
  };
  walk(path.join(ROOT, 'src'));
  assert(srcFiles.length >= 20, `Esperados >= 20 arquivos em src/, obtidos ${srcFiles.length}`);
  for (const fp of srcFiles) {
    const st = fs.statSync(fp);
    const rel = path.relative(ROOT, fp);
    const cap = rel.endsWith('drivers-catalog.json') ? 350 * 1024 : 105 * 1024;
    assert(st.size < cap, `Arquivo modular excede ${Math.round(cap / 1024)} KB (${st.size} B): ${rel}`);
    const content = fs.readFileSync(fp, 'utf8');
    const hits = content.match(forbiddenAll) || [];
    assert.strictEqual(hits.length, 0, `IP Hygiene: ${rel} contém termo proibido: ${[...new Set(hits)].join(', ')}`);
  }
  const buildHits = fs.readFileSync(path.join(ROOT, 'scripts', 'build.js'), 'utf8').match(forbiddenAll) || [];
  assert.strictEqual(buildHits.length, 0, `IP Hygiene: scripts/build.js contém termo proibido`);

  for (const docDir of ['docs', 'engineering']) {
    const fullDir = path.join(ROOT, docDir);
    if (!fs.existsSync(fullDir)) continue;
    const walkDocs = dir => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, entry.name);
        if (entry.isDirectory()) walkDocs(p);
        else if (entry.name.endsWith('.md')) {
          const hits = fs.readFileSync(p, 'utf8').match(forbiddenAll) || [];
          assert.strictEqual(hits.length, 0, `IP Hygiene: ${path.relative(ROOT, p)} contém termo proibido: ${[...new Set(hits)].join(', ')}`);
        }
      }
    };
    walkDocs(fullDir);
  }
});

// ============================================================================
// SUITE 33: Anti-AI-Slop UI, Ergonomia Contextual & Acessibilidade (A11y)
// ============================================================================
runSuite('33. Anti-AI-Slop UI, Contextual Ergonomics & Accessibility (A11y)', () => {
  const emojiRe = /[\u2705\u26D4\u26A1]|(?:\u26A0|\u2139)\uFE0F|[\u{1F4CC}\u{1F5B1}\u{1F6E0}\u{1F3DB}\u{1F697}]\uFE0F?/gu;
  const leakCodeRe = /\((?:ELE-[01][0-9]|FIS-[01][0-9]|CAD-[01][0-9]|ENV-05)\)/g;

  for (const area of ['sim', 'db']) {
    const dir = path.join(ROOT, 'src', area);
    for (const file of fs.readdirSync(dir)) {
      const fullP = path.join(dir, file);
      if (!fs.statSync(fullP).isFile()) continue;
      const content = fs.readFileSync(fullP, 'utf8');
      const emojiHits = content.match(emojiRe) || [];
      assert.strictEqual(emojiHits.length, 0, `src/${area}/${file} ainda contém emoji decorativo: ${[...new Set(emojiHits)].join(' ')}`);
      const stripComments = file.endsWith('.js')
        ? content.replace(/\/\/[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '')
        : content;
      const leakHits = stripComments.match(leakCodeRe) || [];
      assert.strictEqual(leakHits.length, 0, `src/${area}/${file} vaza código interno para UI: ${[...new Set(leakHits)].join(', ')}`);
    }
  }
  assert.strictEqual((indexHtml.match(emojiRe) || []).length, 0, 'index.html compilado não deve conter emojis decorativos');
  assert.strictEqual((dbHtml.match(emojiRe) || []).length, 0, 'drivers-db.html compilado não deve conter emojis decorativos');

  // A11y: todo <label> em src/sim/template.html tem for="..." ou envolve controle; 5 campos do DB têm aria-label
  const simTpl = fs.readFileSync(path.join(ROOT, 'src', 'sim', 'template.html'), 'utf8');
  const labelRe = /<label\b([^>]*)>([\s\S]*?)<\/label>/gi;
  let lm;
  while ((lm = labelRe.exec(simTpl)) !== null) {
    const attrs = lm[1] || '';
    const inner = lm[2] || '';
    const hasFor = /\bfor="[^"]+"/i.test(attrs);
    const hasNestedControl = /<(input|select|textarea)\b/i.test(inner);
    assert(hasFor || hasNestedControl, `src/sim/template.html possui <label> órfão sem for="...": ${lm[0].slice(0, 80)}`);
  }

  const dbTpl = fs.readFileSync(path.join(ROOT, 'src', 'db', 'template.html'), 'utf8');
  for (const fieldId of ['db-search', 'flt-pe-min', 'flt-fs-max', 'flt-qts-max']) {
    const mField = dbTpl.match(new RegExp(`<input[^>]*id="${fieldId}"[^>]*>`, 'i'));
    assert(mField && /\baria-label="[^"]+"/i.test(mField[0]), `src/db/template.html: #${fieldId} deve possuir aria-label`);
  }

  // Design System: color-scheme: dark e zero backdrop-filter em ambos CSS
  for (const area of ['sim', 'db']) {
    const css = fs.readFileSync(path.join(ROOT, 'src', area, 'styles.css'), 'utf8');
    assert(/color-scheme:\s*dark/i.test(css), `src/${area}/styles.css deve declarar color-scheme: dark`);
    assert(!/backdrop-filter\s*:/i.test(css), `src/${area}/styles.css não deve usar backdrop-filter (glassmorphism slop)`);
  }

  // Ergonomia runtime Simulador: KPI Velocidade Duto e KPI Ambiente contextual
  elements.get('driverPreset').value = 'oversound';
  elements.get('boxType').value = 'bass-reflex';
  vm.runInContext('loadPreset(); setAnalysisEnvironment("automotive");', ctx);
  const velTxt = elements.get('kpiVelVal').textContent || '';
  assert(velTxt.includes('m/s') && !velTxt.includes('cm'), `KPI Velocidade Duto deve exibir m/s (obtido: ${velTxt})`);
  assert((elements.get('kpiEnvLabel').textContent || '').includes('Cabine'), 'KPI ambiente em automotive deve exibir Cabine');

  vm.runInContext('setAnalysisEnvironment("architectural");', ctx);
  const salaLbl = elements.get('kpiEnvLabel').textContent || '';
  assert(salaLbl.includes('Sala') && !salaLbl.includes('Cabine'), `KPI ambiente em Sala/Estúdio deve exibir Sala (obtido: ${salaLbl})`);
  vm.runInContext('setAnalysisEnvironment("automotive");', ctx);
  assert((elements.get('kpiEnvLabel').textContent || '').includes('Cabine'), 'Retorno para automotive deve restaurar Cabine');

  // Ergonomia runtime Banco de Drivers: empty state & desabilitação de ações fantasma
  const dbScriptMatch = dbHtml.match(/<script>([\s\S]*?)<\/script>/g);
  const dbMainJs = dbScriptMatch[dbScriptMatch.length - 1].replace(/^<script>|<\/script>$/g, '');
  const dbEls33 = new Map();
  const mkDbEl33 = id => {
    if (!dbEls33.has(id)) {
      dbEls33.set(id, {
        id, value: '', innerHTML: '', textContent: '', checked: false, disabled: false,
        style: {}, classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
        addEventListener() {}, appendChild() {}, removeChild() {}, click() {},
        querySelector() { return null; }, querySelectorAll() { return []; }
      });
    }
    return dbEls33.get(id);
  };
  const dbCtx33 = vm.createContext({
    console, Math, Date, JSON, Number, String, Array, Object, Boolean, RegExp, parseFloat, parseInt, isNaN, isFinite,
    setTimeout: () => 0, clearTimeout: () => {},
    alert: () => {}, confirm: () => true,
    localStorage: { _m: {}, getItem(k) { return this._m[k] || null; }, setItem(k, v) { this._m[k] = String(v); }, removeItem(k) { delete this._m[k]; } },
    URL: { createObjectURL: () => 'blob:mock', revokeObjectURL: () => {} },
    Blob: function(p, o) { this.parts = p; this.opts = o; },
    window: { location: { href: 'http://localhost/drivers-db.html', search: '', hash: '' }, addEventListener() {} },
    document: {
      getElementById: id => mkDbEl33(id),
      querySelector: () => null,
      querySelectorAll: () => [],
      createElement: tag => mkDbEl33('dyn_' + tag),
      addEventListener() {},
      body: { appendChild() {}, removeChild() {} }
    },
    html2pdf: () => ({ set() { return this; }, from() { return this; }, save() {} })
  });
  vm.runInContext(dbMainJs, dbCtx33);
  vm.runInContext(`
    DRIVER_CATALOG = (window.DRIVERS_CATALOG && window.DRIVERS_CATALOG.length)
      ? window.DRIVERS_CATALOG.slice(0, 120)
      : [{ id: 1, brand: 'JBL', model: '15SWT2200', diameter_in: 15, znom: 4, pe: 1100, sd: 841, fs: 41, vas: 76.3, qes: 0.45, qms: 16.32, xmax: 10.6, re: 3.39, le: 2.79 }];
    renderTable();
    selectRow(DRIVER_CATALOG[0].id);
  `, dbCtx33);
  assert.strictEqual(mkDbEl33('btn-load-driver').disabled, false, 'Pré-condição DB: selecionar linha habilita btn-load-driver');
  const firstBrand33 = vm.runInContext('String(DRIVER_CATALOG[0].brand)', dbCtx33);
  assert(mkDbEl33('db-table-body').innerHTML.includes('<tr') && mkDbEl33('db-table-body').innerHTML.includes(firstBrand33), 'Tabela DB deve renderizar linha na página 1');
  mkDbEl33('db-search').value = '__INEXISTENTE_XYZ__';
  vm.runInContext('renderTable();', dbCtx33);
  assert(mkDbEl33('db-table-body').innerHTML.includes('db-empty-state'), 'Busca sem resultados deve renderizar .db-empty-state');
  assert.strictEqual(mkDbEl33('btn-load-driver').disabled, true, 'Empty state deve desabilitar #btn-load-driver');
  assert.strictEqual(mkDbEl33('btn-send-sim').disabled, true, 'Empty state deve desabilitar #btn-send-sim');
  assert.strictEqual(mkDbEl33('btn-del-driver').disabled, true, 'Empty state deve desabilitar #btn-del-driver');

  // 33.2 Anti-Slop Technical Copy Gate (landing.html, README.md, templates & ARCHITECTURE.md)
  const landingHtml33 = fs.readFileSync(path.join(ROOT, 'landing.html'), 'utf8');
  const readme33 = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');
  const arch33 = fs.readFileSync(path.join(ROOT, 'engineering', 'ARCHITECTURE.md'), 'utf8');
  const simTpl33 = fs.readFileSync(path.join(ROOT, 'src', 'sim', 'template.html'), 'utf8');
  const dbTpl33 = fs.readFileSync(path.join(ROOT, 'src', 'db', 'template.html'), 'utf8');
  const bannedCopyRe33 = /fluxo laminar|prontas para CNC|Auto-Design PhD|Assistente Inteligente|revolucion[aá]rio/i;
  assert.strictEqual(bannedCopyRe33.test(landingHtml33), false, '33.2: landing.html contém termo técnico sem evidência / slop');
  assert.strictEqual(bannedCopyRe33.test(readme33), false, '33.2: README.md contém termo de marketing sem evidência / slop');
  assert.strictEqual(bannedCopyRe33.test(arch33), false, '33.2: engineering/ARCHITECTURE.md contém termo proibido / slop');
  const bannedBrandSlopRe33 = /Driver Database PRO|BassForge Workstation|Do cálculo ao corte|Calcule\. Dimensione\. Construa\.|Simulador 4ª Ordem/i;
  for (const [lbl, docTxt] of [['landing.html', landingHtml33], ['src/sim/template.html', simTpl33], ['src/db/template.html', dbTpl33]]) {
    assert.strictEqual(bannedBrandSlopRe33.test(docTxt), false, `33.2: ${lbl} contém slogan ou nomenclatura inflada`);
  }

  // 33.3 Paridade dos Presets na landing.html vs PRESETS (4 visíveis, 0 ocultos)
  const presetsSrc33 = fs.readFileSync(path.join(ROOT, 'src', 'sim', '01-presets-analysis.js'), 'utf8');
  const allCatalogPresetKeys33 = ['bfrd01', 'ref_sealed', 'ref_freeair', 'ref_br', 'ref_planar', 'ref_bp4', 'ref_bp6'];
  for (const k of allCatalogPresetKeys33) {
    assert(new RegExp(`\\b${k}\\s*:`).test(presetsSrc33), `33.3: preset ${k} ausente em 01-presets-analysis.js`);
  }
  const showcaseKeys33 = ['bfrd01', 'ref_sealed', 'ref_planar', 'ref_bp4'];
  for (const k of showcaseKeys33) {
    const cardHits = landingHtml33.match(new RegExp(`data-preset="${k}"`, 'g')) || [];
    const linkHits = landingHtml33.match(new RegExp(`index\\.html\\?preset=${k}`, 'g')) || [];
    assert.strictEqual(cardHits.length, 1, `33.3: landing.html deve ter exatamente 1 card data-preset="${k}"`);
    assert.strictEqual(linkHits.length, 1, `33.3: landing.html deve ter exatamente 1 link ?preset=${k}`);
  }
  const allLandingPresetCards33 = landingHtml33.match(/data-preset="[^"]+"/g) || [];
  assert.strictEqual(allLandingPresetCards33.length, 4, `33.3: landing.html deve ter exatamente 4 cards visíveis, sem cards ocultos (encontrados ${allLandingPresetCards33.length})`);

  // 33.4 Presença & Frontmatter das 4 Skills Locais Anti-AI-Slop (.agents/skills/)
  for (const sk of ['cad-instrument-ui', 'anti-ai-slop-product-design', 'surgical-code-discipline', 'adversarial-review-loop']) {
    const skPath = path.join(ROOT, '.agents', 'skills', sk, 'SKILL.md');
    assert(fs.existsSync(skPath), `33.4: skill local ausente: .agents/skills/${sk}/SKILL.md`);
    const skTxt = fs.readFileSync(skPath, 'utf8');
    assert(/^---\r?\n[\s\S]*?\bname:\s*\S+[\s\S]*?\bdescription:\s*\S+[\s\S]*?\r?\n---/.test(skTxt), `33.4: frontmatter inválido em ${sk}/SKILL.md`);
  }

  // 33.5 Coerência version.json (version vs notes)
  const verJson33 = JSON.parse(fs.readFileSync(path.join(ROOT, 'version.json'), 'utf8'));
  const noteVerMatch33 = String(verJson33.notes || '').match(/\bv(\d+\.\d+\.\d+)\b/);
  if (noteVerMatch33) {
    assert.strictEqual(noteVerMatch33[1], verJson33.version, `33.5: version.json notes cita v${noteVerMatch33[1]} mas version é ${verJson33.version}`);
  }

  // 33.6 Vocabulário Único de CTAs (landing.html & src/db/template.html)
  const bannedLandingCtas33 = /Explorar Banco de Drivers|Abrir Simulador Workstation|Carregar driver no Simulador/;
  assert.strictEqual(bannedLandingCtas33.test(landingHtml33), false, '33.6: landing.html mantém CTA fragmentado antigo');
  assert.strictEqual(/Enviar ao Simulador|>Carregar</.test(dbTpl33), false, '33.6: src/db/template.html mantém rótulo conflitante antigo');
  assert(/id="btn-send-sim"[^>]*>Abrir no Simulador</.test(dbTpl33), '33.6: #btn-send-sim deve usar rótulo único "Abrir no Simulador"');
  assert(/id="btn-load-driver"[^>]*>Editar no Formulário</.test(dbTpl33), '33.6: #btn-load-driver deve usar rótulo "Editar no Formulário"');

  // 33.7 Anti-Slop Code & Docs Gate (zero placeholder links, chat leaks ou stubs inacabados)
  const changelog33 = fs.readFileSync(path.join(ROOT, 'CHANGELOG.md'), 'utf8');
  assert.strictEqual(/href\s*=\s*["']#["']/.test(landingHtml33), false, '33.7: landing.html contém link morto href="#"');
  assert.strictEqual(/\]\(#\)/.test(readme33), false, '33.7: README.md contém link morto ](#)');
  const chatLeakRe33 = /\b(?:As an AI(?: language model)?|Certainly,?\s+here is|Lorem ipsum)\b/i;
  for (const [label, txt] of [['landing.html', landingHtml33], ['README.md', readme33], ['CHANGELOG.md', changelog33]]) {
    assert.strictEqual(chatLeakRe33.test(txt), false, `33.7: ${label} contém vazamento de chat/placeholder de IA`);
  }
  const simDir33 = path.join(ROOT, 'src', 'sim');
  const dbDir33 = path.join(ROOT, 'src', 'db');
  const codeFiles33 = [
    ...fs.readdirSync(simDir33).filter(f => f.endsWith('.js')).map(f => path.join(simDir33, f)),
    ...fs.readdirSync(dbDir33).filter(f => f.endsWith('.js')).map(f => path.join(dbDir33, f)),
  ];
  const codeSlopRe33 = /\/\/\s*(?:TODO:\s*implement|FIXME:\s*placeholder)|throw new Error\(['"]Not implemented['"]\)/i;
  for (const fp of codeFiles33) {
    const srcTxt = fs.readFileSync(fp, 'utf8');
    assert.strictEqual(chatLeakRe33.test(srcTxt), false, `33.7: ${path.basename(fp)} contém vazamento de chat/placeholder de IA`);
    assert.strictEqual(codeSlopRe33.test(srcTxt), false, `33.7: ${path.basename(fp)} contém stub/placeholder de código inacabado`);
  }

  // 33.8 Critérios Visuais e Estruturais Anti-Slop (landing.html)
  assert.strictEqual(/@keyframes\s+(pulse|rise)\b|\.reveal\b/.test(landingHtml33), false, '33.8: landing.html mantém animações decorativas pulse/rise/reveal');
  assert.strictEqual(/\.preset-card:nth-child\([^)]*\)\s*\{[^}]*display:\s*none/i.test(landingHtml33), false, '33.8: landing.html oculta cards via :nth-child');
  assert.strictEqual(/\.spec\s*\{\s*display:\s*none\s*;?\s*\}/i.test(landingHtml33), false, '33.8: landing.html mantém CSS morto .spec');
  assert.strictEqual(/\.nav-inner\b/.test(landingHtml33), false, '33.8: landing.html mantém typo .nav-inner (usar .nav-in)');
  const interactiveCount33 = (landingHtml33.match(/<(?:a|button)\b/gi) || []).length;
  assert(interactiveCount33 <= 28, `33.8: landing.html excede orçamento de controles interativos (${interactiveCount33} > 28)`);
});

// =========================================================================
// SUITE 34: Futtrup GD, Strouhal Duto, FRD/ZMA, Ganho Importado, Linkwitz,
//           Rg/Amp Limits, Path Delay Cone<->Duto, V_front & Shelving Q->S
// =========================================================================
runSuite('34. Metrologia Avançada: Futtrup, Strouhal, FRD/ZMA, RoomGain, Linkwitz, Rg/Delay, V_front e Shelving', () => {
  const { ctx: s34Ctx, elements: s34Els } = buildMockDom(indexHtml);
  const near = (a, b, tol, lbl) => assert(Math.abs(a - b) <= tol, `${lbl}: esperado ${b} ± ${tol}, obtido ${a}`);

  // 1. Limite Perceptual de Atraso de Grupo (Futtrup)
  const gd30 = vm.runInContext('evalFuttrupGroupDelayLimitMs(30)', s34Ctx);
  const gd100 = vm.runInContext('evalFuttrupGroupDelayLimitMs(100)', s34Ctx);
  const gd15k = vm.runInContext('evalFuttrupGroupDelayLimitMs(15000)', s34Ctx);
  assert(gd30 > 18.5 && gd30 < 20.5, `Futtrup @30Hz deve ser ~19.3 ms (obtido: ${gd30})`);
  assert(gd100 > 7.8 && gd100 < 8.8 && gd100 < gd30, `Futtrup @100Hz deve decair para ~8.2 ms (obtido: ${gd100})`);
  assert.strictEqual(gd15k, null, 'Futtrup acima de ~11.4 kHz deve retornar null');

  // 2. Número de Strouhal (St < 1.0 -> vórtice / PORT_STROUHAL_VORTEX)
  const stCrit = vm.runInContext('computePortStrouhal(40, 20, 0.05)', s34Ctx);
  const stSafe = vm.runInContext('computePortStrouhal(40, 5, 0.075)', s34Ctx);
  near(stCrit, 0.4443, 0.02, 'computePortStrouhal(40Hz, 20m/s RMS, r=5cm)');
  assert(stSafe > 2.0, `Strouhal seguro deve ser > 2.0 (obtido: ${stSafe})`);

  s34Els.get('driverPreset').value = 'oversound';
  s34Els.get('boxType').value = 'bass-reflex';
  vm.runInContext('loadPreset(); setHpfEnabled(true);', s34Ctx);
  s34Els.get('numDucts').value = '1';
  s34Els.get('ductDia').value = '3';
  vm.runInContext('recalculate();', s34Ctx);
  const stMetaCrit = vm.runInContext('currentCurves.meta.minStrouhal', s34Ctx);
  const issCrit = vm.runInContext('evaluatePhysicalConstraints(currentCurves, 10, 1000)', s34Ctx);
  assert(stMetaCrit < 1.0, `Duto subdimensionado 1x3" deve produzir minStrouhal < 1.0 (obtido: ${stMetaCrit})`);
  assert(issCrit.some(i => i.code === 'PORT_STROUHAL_VORTEX'), 'Duto subdimensionado deve emitir alerta PORT_STROUHAL_VORTEX');

  s34Els.get('numDucts').value = '2';
  s34Els.get('ductDia').value = '6';
  vm.runInContext('recalculate();', s34Ctx);
  const issClean = vm.runInContext('evaluatePhysicalConstraints(currentCurves, 10, 1000)', s34Ctx);
  assert(!issClean.some(i => i.code === 'PORT_STROUHAL_VORTEX'), 'Restaurar duto 2x6" com HPF ativo deve limpar PORT_STROUHAL_VORTEX');
  vm.runInContext('setHpfEnabled(false);', s34Ctx);

  // 3. Exportação .FRD / .ZMA e Fase Elétrica Real (G11_PhaseDeg)
  const zmaData = vm.runInContext(`({
    nFreq: currentCurves.frequencies.length,
    g11Ph: currentCurves.G11_PhaseDeg,
    g12Ph: currentCurves.G12_Phase,
    frd: buildFrdString(),
    zma: buildZmaString()
  })`, s34Ctx);
  assert.strictEqual(zmaData.g11Ph.length, zmaData.nFreq, 'G11_PhaseDeg deve acompanhar todos os pontos da varredura');
  assert(zmaData.g11Ph.every(ph => Number.isFinite(ph) && ph > -90 && ph < 90), 'Fase elétrica passiva Z(jw) deve estar estritamente em (-90, +90) deg');
  const maxPhaseDiff = zmaData.g11Ph.reduce((mx, ph, i) => Math.max(mx, Math.abs(ph - zmaData.g12Ph[i])), 0);
  assert(maxPhaseDiff > 20, 'G11_PhaseDeg elétrica deve diferir da fase acústica G12_Phase');
  const frdRows = zmaData.frd.trim().split(/\r?\n/).filter(l => !l.startsWith('*'));
  const zmaRows = zmaData.zma.trim().split(/\r?\n/).filter(l => !l.startsWith('*'));
  assert.strictEqual(frdRows.length, zmaData.nFreq, '.FRD deve exportar todas as frequências');
  assert.strictEqual(zmaRows.length, zmaData.nFreq, '.ZMA deve exportar todas as frequências');
  assert.strictEqual(frdRows[0].split('\t').length, 3, '.FRD deve possuir 3 colunas (Freq, SPL, Phase)');
  assert.strictEqual(zmaRows[0].split('\t').length, 3, '.ZMA deve possuir 3 colunas (Freq, Z, Phase)');
  const forbiddenNames = /\b(hornresp|bassbox|winisd|elisa|akabak|vituixcad)\b/i;
  assert(!forbiddenNames.test(zmaData.frd) && !forbiddenNames.test(zmaData.zma), 'Arquivos FRD/ZMA não devem conter marcas de terceiros');

  // 4. Importação & Limpeza de Ganho de Sala/Cabine
  const parsedPts = vm.runInContext(`parseRoomGainProfile("* Measured Cabin\\n# Freq dB\\n20 12.0\\n80 0.0\\n200 -2.0\\n")`, s34Ctx);
  assert.strictEqual(parsedPts.length, 3, 'parseRoomGainProfile deve ignorar comentários e ler 3 pontos');
  const midGain = vm.runInContext(`interpolateRoomGainDb(${JSON.stringify(parsedPts)}, 40)`, s34Ctx);
  near(midGain, 6.0, 0.05, 'Interpolação logarítmica @40Hz entre 20Hz (+12dB) e 80Hz (0dB)');
  vm.runInContext(`importedRoomGainProfile = ${JSON.stringify(parsedPts)}; importedRoomGainName = 'TesteSala'; updateImportedRoomGainUI(); recalculate();`, s34Ctx);
  assert.strictEqual(vm.runInContext('currentCurves.meta.hasImportedRoomGain', s34Ctx), true, 'Meta deve sinalizar ganho importado ativo');
  const rgAt20 = vm.runInContext('interpolateSeriesAtFreq(currentCurves.frequencies, currentCurves.G14_RoomGain, 20)', s34Ctx);
  near(rgAt20, 12.0, 0.2, 'G14_RoomGain @20Hz deve refletir perfil importado');
  vm.runInContext('clearImportedRoomGain();', s34Ctx);
  assert.strictEqual(vm.runInContext('currentCurves.meta.hasImportedRoomGain', s34Ctx), false, 'clearImportedRoomGain deve restaurar modelo paramétrico');

  // 5. Transformada de Linkwitz (Selada) + Coeficientes Bilineares 48kHz
  s34Els.get('driverPreset').value = 'alumapro';
  s34Els.get('boxType').value = 'sealed';
  s34Els.get('ltFp').value = '25';
  s34Els.get('ltQp').value = '0.707';
  vm.runInContext('loadPreset(); selectTopology("sealed");', s34Ctx);
  assert.strictEqual(s34Els.get('linkwitzSection').style.display, 'flex', '#linkwitzSection deve ficar visível em caixa selada');
  const ltRes = vm.runInContext(`(() => {
    const fc = currentCurves.meta.fc, q0 = (parseFloat(document.getElementById('tsQes').value)*parseFloat(document.getElementById('tsQms').value)/(parseFloat(document.getElementById('tsQes').value)+parseFloat(document.getElementById('tsQms').value))) * Math.sqrt(1 + parseFloat(document.getElementById('tsVas').value)/parseFloat(document.getElementById('vbInput').value));
    const c = computeLinkwitzTransformCircuit(fc, q0, 25, 0.707, 48000);
    const dcFromBiquad = (c.b0 + c.b1 + c.b2) / (1 + c.a1 + c.a2);
    const dcExpected = Math.pow(fc / 25, 2);
    const offG4 = interpolateSeriesAtFreq(currentCurves.frequencies, currentCurves.G4_NormAmp, 25);
    const offG8 = interpolateSeriesAtFreq(currentCurves.frequencies, currentCurves.G8_ConeExcursion, 25);
    setLinkwitzEnabled(true);
    const onG4 = interpolateSeriesAtFreq(currentCurves.frequencies, currentCurves.G4_NormAmp, 25);
    const onG8 = interpolateSeriesAtFreq(currentCurves.frequencies, currentCurves.G8_ConeExcursion, 25);
    setLinkwitzEnabled(false);
    const restoredG4 = interpolateSeriesAtFreq(currentCurves.frequencies, currentCurves.G4_NormAmp, 25);
    return { dcFromBiquad, dcExpected, offG4, onG4, offG8, onG8, restoredG4 };
  })()`, s34Ctx);
  near(ltRes.dcFromBiquad, ltRes.dcExpected, 1e-4, 'Ganho DC bilinear da Transformada de Linkwitz');
  assert(ltRes.onG4 > ltRes.offG4 + 2.0, `Linkwitz @25Hz deve estender resposta em subgraves (${ltRes.offG4.toFixed(1)} -> ${ltRes.onG4.toFixed(1)} dB)`);
  assert(ltRes.onG8 > ltRes.offG8 * 1.2, 'Linkwitz deve ampliar excursão prevista no cone em 25 Hz');
  near(ltRes.restoredG4, ltRes.offG4, 1e-6, 'Desativar Linkwitz deve restaurar curva original');

  // 6. Limite Opcional de Amplificador/Cabo (simApplyAmpLimits) e Atraso Geométrico (simUsePathDelay)
  s34Els.get('driverPreset').value = 'oversound';
  s34Els.get('boxType').value = 'bass-reflex';
  vm.runInContext('loadPreset(); selectTopology("bass-reflex");', s34Ctx);
  s34Els.get('elAmpPower').value = '200';
  const ampRes = vm.runInContext(`(() => {
    const baseSpl = interpolateSeriesAtFreq(currentCurves.frequencies, currentCurves.G6_SPLMaxReal, 80);
    document.getElementById('simApplyAmpLimits').checked = true;
    recalculate();
    const limSpl = interpolateSeriesAtFreq(currentCurves.frequencies, currentCurves.G6_SPLMaxReal, 80);
    document.getElementById('simApplyAmpLimits').checked = false;
    recalculate();
    const backSpl = interpolateSeriesAtFreq(currentCurves.frequencies, currentCurves.G6_SPLMaxReal, 80);
    return { baseSpl, limSpl, backSpl };
  })()`, s34Ctx);
  assert(ampRes.limSpl < ampRes.baseSpl - 4.0, `Amplificador de 200W vs 800W Pe deve limitar G6_SPLMaxReal (${ampRes.baseSpl.toFixed(1)} -> ${ampRes.limSpl.toFixed(1)} dB)`);
  near(ampRes.backSpl, ampRes.baseSpl, 1e-6, 'Desmarcar simApplyAmpLimits deve restaurar G6_SPLMaxReal');

  const delayRes = vm.runInContext(`(() => {
    const offG4 = interpolateSeriesAtFreq(currentCurves.frequencies, currentCurves.G4_NormAmp, 350);
    document.getElementById('simUsePathDelay').checked = true;
    recalculate();
    const onG4 = interpolateSeriesAtFreq(currentCurves.frequencies, currentCurves.G4_NormAmp, 350);
    const delayM = currentCurves.meta.pathDelayM;
    document.getElementById('simUsePathDelay').checked = false;
    recalculate();
    const restG4 = interpolateSeriesAtFreq(currentCurves.frequencies, currentCurves.G4_NormAmp, 350);
    return { offG4, onG4, delayM, restG4 };
  })()`, s34Ctx);
  assert(delayRes.delayM > 0, 'simUsePathDelay ativo deve registrar pathDelayM > 0');
  assert(Math.abs(delayRes.onG4 - delayRes.offG4) > 0.01, 'Atraso geométrico cone<->duto deve alterar soma de fase/amplitude acima da sintonia');
  near(delayRes.restG4, delayRes.offG4, 1e-6, 'Desmarcar simUsePathDelay deve restaurar curva original');

  // 7. Volume Frontal do Cone (V_front) & Shelving Q <-> S
  const cfvVol = vm.runInContext('computeConeFrontVolumeL({ d1: 340, d2: 130, d3: 130, h1: 12, h2: 75, h3: 20 })', s34Ctx);
  assert(cfvVol > 4.0 && cfvVol < 6.0, `V_front 15" estimado deve ficar entre 4 e 6 L (obtido: ${cfvVol})`);
  const vsubBefore = parseFloat(s34Els.get('tsVsub').value);
  vm.runInContext('applyConeFrontVolumeToVsub();', s34Ctx);
  const vsubAfter = parseFloat(s34Els.get('tsVsub').value);
  assert(vsubAfter > vsubBefore + 3.0, 'applyConeFrontVolumeToVsub deve somar V_front em tsVsub');
  const shelfS = vm.runInContext('shelfQtoSlope(Math.SQRT1_2, 6.0)', s34Ctx);
  near(shelfS, 1.0, 1e-3, 'shelfQtoSlope Butterworth Q=0.7071 -> S=1.0');
});

// =========================================================================
// SUITE 35: Semi-indutância (Leach), Rede Zobel Paralela, Z Complexa +
//           Escala Log-Y, Extração T/S (4 Métodos) & Auditoria .ZMA
// =========================================================================
runSuite('35. Metrologia Impedância: Leach n, Zobel G11, Camadas Complexas/Log-Y & Extrator/Auditor .ZMA', () => {
  const { ctx: s35Ctx, elements: s35Els } = buildMockDom(indexHtml);
  const near = (a, b, tol, lbl) => assert(Math.abs(a - b) <= tol, `${lbl}: esperado ${b} ± ${tol}, obtido ${a}`);

  // 1. Semi-indutância Leach (n = 1.0 vs n = 0.75)
  const zIdeal = vm.runInContext('evalVoiceCoilInductanceZ(10000, 1.5, 1.0)', s35Ctx);
  const zLeach = vm.runInContext('evalVoiceCoilInductanceZ(10000, 1.5, 0.75)', s35Ctx);
  near(zIdeal.re, 0, 1e-9, 'Leach n=1.0 deve ter Re(ZL)=0');
  near(zIdeal.im, 2 * Math.PI * 10000 * 0.0015, 1e-4, 'Leach n=1.0 deve igualar w*Le');
  assert(zLeach.re > 10 && zLeach.im > 20 && zLeach.im < zIdeal.im, `Leach n=0.75 @10kHz deve reduzir reatância e adicionar perda resistiva (re=${zLeach.re.toFixed(1)}, im=${zLeach.im.toFixed(1)})`);
  const phLeach = Math.atan2(zLeach.im, zLeach.re) * 180 / Math.PI;
  near(phLeach, 67.5, 0.05, 'Fase teórica da semi-indutância n=0.75 (0.75 * 90°)');

  s35Els.get('driverPreset').value = 'oversound';
  s35Els.get('boxType').value = 'bass-reflex';
  vm.runInContext('loadPreset();', s35Ctx);
  const z10kIdeal = vm.runInContext('interpolateSeriesAtFreq(currentCurves.frequencies, currentCurves.G11_InBoxZ, 10000)', s35Ctx);
  s35Els.get('tsLeExp').value = '0.75';
  vm.runInContext('recalculate();', s35Ctx);
  const z10kLeach = vm.runInContext('interpolateSeriesAtFreq(currentCurves.frequencies, currentCurves.G11_InBoxZ, 10000)', s35Ctx);
  assert(z10kLeach < z10kIdeal * 0.75, `Semi-indutância n=0.75 deve suavizar subida HF @10kHz (${z10kIdeal.toFixed(1)} -> ${z10kLeach.toFixed(1)} Ω)`);
  assert.strictEqual(vm.runInContext('currentCurves.meta.passivityOk', s35Ctx), true, 'Passividade elétrica deve permanecer true com Leach n=0.75');
  s35Els.get('tsLeExp').value = '1.00';
  vm.runInContext('recalculate();', s35Ctx);

  // 2. Rede Zobel Paralela em G11
  const zobRes = vm.runInContext(`(() => {
    const off10k = interpolateSeriesAtFreq(currentCurves.frequencies, currentCurves.G11_InBoxZ, 10000);
    const offEpdr = currentCurves.meta.minEpdrVal;
    document.getElementById('simApplyZobel').checked = true;
    recalculate();
    const on10k = interpolateSeriesAtFreq(currentCurves.frequencies, currentCurves.G11_InBoxZ, 10000);
    const noZob10k = interpolateSeriesAtFreq(currentCurves.frequencies, currentCurves.G11_NoZobel, 10000);
    const onEpdr = currentCurves.meta.minEpdrVal;
    document.getElementById('simApplyZobel').checked = false;
    recalculate();
    const rest10k = interpolateSeriesAtFreq(currentCurves.frequencies, currentCurves.G11_InBoxZ, 10000);
    return { off10k, on10k, noZob10k, offEpdr, onEpdr, rest10k };
  })()`, s35Ctx);
  assert(zobRes.on10k < zobRes.off10k * 0.25 && zobRes.on10k < 12.0, `Rede Zobel em G11 deve linearizar impedância @10kHz (${zobRes.off10k.toFixed(1)} -> ${zobRes.on10k.toFixed(1)} Ω)`);
  near(zobRes.noZob10k, zobRes.off10k, 1e-6, 'G11_NoZobel deve preservar impedância bruta original');
  near(zobRes.rest10k, zobRes.off10k, 1e-6, 'Desmarcar simApplyZobel deve restaurar G11 nominal');

  // 3. Arrays Complexos (Re, Im, |Im|) e Overlays Expandido + Log-Y
  const cmpCheck = vm.runInContext(`(() => {
    const n = currentCurves.frequencies.length;
    const i400 = Math.floor(n * 0.6);
    const hyp11 = Math.hypot(currentCurves.G11_Re[i400], currentCurves.G11_Im[i400]);
    const hyp3 = Math.hypot(currentCurves.G3_Re[i400], currentCurves.G3_Im[i400]);
    document.getElementById('expandedSelect').value = 'G11';
    document.getElementById('expandedOverlay').value = 'z_complex';
    onExpandedOverlayChange();
    const ovC = getExpandedOverlayConfig({ id: 'G11', key: 'G11_InBoxZ', title: 'Z', unit: 'Ω', color: '#00d4ff' });
    toggleExpandedLogY();
    const logYState = expandedLogY;
    toggleExpandedLogY();
    document.getElementById('expandedOverlay').value = 'none';
    return { hyp11, z11: currentCurves.G11_InBoxZ[i400], hyp3, z3: currentCurves.G3_FreeAirZ[i400], seriesLen: ovC.series.length, hasPhOv: Array.isArray(ovC.phaseOverlay), logYState };
  })()`, s35Ctx);
  near(cmpCheck.hyp11, cmpCheck.z11, 1e-6, 'hypot(G11_Re, G11_Im) === G11_InBoxZ');
  near(cmpCheck.hyp3, cmpCheck.z3, 1e-6, 'hypot(G3_Re, G3_Im) === G3_FreeAirZ');
  assert.strictEqual(cmpCheck.seriesLen, 3, 'Overlay z_complex deve fornecer 3 séries (|Z|, Re, |Im|)');
  assert.strictEqual(cmpCheck.hasPhOv, true, 'Overlay z_complex deve fornecer phaseOverlay');
  assert.strictEqual(cmpCheck.logYState, true, 'toggleExpandedLogY deve alternar escala Log-Y');

  // 4. Extrator T/S Free-Air .ZMA (round-trip Oversound G3 + 4 métodos de Vas)
  const faRound = vm.runInContext(`(() => {
    const rows = ['* Test ZMA Free Air', '* Freq Z Phase'];
    for (let i = 0; i < currentCurves.frequencies.length; i++) {
      rows.push(currentCurves.frequencies[i].toFixed(4) + '\\t' + currentCurves.G3_FreeAirZ[i].toFixed(4) + '\\t' + currentCurves.G3_PhaseDeg[i].toFixed(3));
    }
    const pts = parseZmaText(rows.join('\\n'));
    const fa = extractFreeAirTSFromZma(pts);
    // Testa 4 métodos para Vas contra parâmetros conhecidos do Oversound (Fs=40, Qes=0.446, Qms=7.2, Re=5.1, Vas=185, Sd=1186)
    const rho = 1.205585, c = 343.37, sdM2 = 1186 / 10000;
    const cmsTrue = (185 / 1000) / (rho * c * c * sdM2 * sdM2);
    const ws = 2 * Math.PI * fa.Fs;
    const mmsTrueG = (1 / (ws * ws * cmsTrue)) * 1000;
    const mmaFreeG = ((8 / 3) * rho * Math.pow(Math.sqrt(sdM2 / Math.PI), 3)) * 1000;
    const mTestBox = computeVasFromMethod(fa, 'test_box', { sdCm2: 1186, vtL: 130, fct: fa.Fs * Math.sqrt(1 + 185/130), qect: fa.Qes * Math.sqrt(1 + 185/130) });
    const fsaSim = fa.Fs / Math.sqrt(1 + 50 / mmsTrueG);
    const mMass = computeVasFromMethod(fa, 'added_mass', { sdCm2: 1186, maG: 50, fsa: fsaSim });
    const etaTrue = (4 * Math.PI * Math.PI / Math.pow(c, 3)) * (Math.pow(40, 3) * 0.185 / 0.446);
    const spl1wTrue = 10 * Math.log10(etaTrue * (rho * c) / (2 * Math.PI * 4e-10));
    const mSpl = computeVasFromMethod(fa, 'spl_1w', { sdCm2: 1186, spl1w: spl1wTrue });
    const mMmd = computeVasFromMethod(fa, 'mmd', { sdCm2: 1186, mmdG: mmsTrueG - mmaFreeG });
    return { fa, mTestBox, mMass, mSpl, mMmd };
  })()`, s35Ctx);
  assert.strictEqual(faRound.fa.valid, true, 'Extração T/S em ar livre a partir de G3 .ZMA deve ser válida');
  near(faRound.fa.Fs, 40.0, 0.3, 'Fs extraída de G3 Oversound');
  near(faRound.fa.Re, 5.1, 0.05, 'Re estimada de G3 Oversound');
  near(faRound.fa.Qts, 0.420, 0.025, 'Qts extraído de G3 Oversound');
  assert.strictEqual(faRound.fa.zNom, 4, 'inferNominalImpedanceIEC para Re=5.1 deve retornar 4 Ω (IEC <6.4)');
  near(faRound.fa.Le_mH, 1.5, 0.15, 'Le @1kHz extraído de G3 Oversound');
  near(faRound.mTestBox.Vas_L, 185, 12, 'Vas método Caixa de Teste');
  near(faRound.mMass.Vas_L, 185, 12, 'Vas método Massa Adicionada');
  near(faRound.mSpl.Vas_L, 185, 15, 'Vas método SPL 1W/1m');
  near(faRound.mMmd.Vas_L, 185, 12, 'Vas método Mmd');

  // 5. Auditoria de Caixa Real via .ZMA (Dutada 2 picos -> vale Fb | Selada 1 pico -> Fc/Qtc)
  const brAud = vm.runInContext(`(() => {
    const zma = buildZmaString();
    const pts = parseZmaText(zma);
    return { fbSim: currentCurves.meta.Fb, aud: auditEnclosureFromZma(pts) };
  })()`, s35Ctx);
  assert.strictEqual(brAud.aud.valid, true, 'Auditoria .ZMA de caixa dutada deve ser válida');
  assert.strictEqual(brAud.aud.kind, 'vented', 'Auditoria deve identificar caixa dutada (2 picos)');
  near(brAud.aud.fbMeasured, brAud.fbSim, 1.5, 'Vale Fb medido no .ZMA deve bater com Fb simulada');

  s35Els.get('driverPreset').value = 'alumapro';
  s35Els.get('boxType').value = 'sealed';
  vm.runInContext('loadPreset(); selectTopology("sealed");', s35Ctx);
  const slAud = vm.runInContext(`(() => {
    const pts = parseZmaText(buildZmaString());
    return { fcSim: currentCurves.meta.fc, aud: auditEnclosureFromZma(pts) };
  })()`, s35Ctx);
  assert.strictEqual(slAud.aud.valid, true, 'Auditoria .ZMA de caixa selada deve ser válida');
  assert.strictEqual(slAud.aud.kind, 'sealed', 'Auditoria deve identificar caixa selada (1 pico)');
  near(slAud.aud.fcMeasured, slAud.fcSim, 0.8, 'Fsc medida no .ZMA selada deve bater com Fc simulada');
});

// =========================================================================
// SUITE 36: Auditoria 100% — Regressões P0/P1/P2 (Small Eq.27, Matriz DIV,
//           CAD-11, BP6 Série, Anti-XSS, Offline 0 CDN, Elétrica & Vírgula ZMA)
// =========================================================================
runSuite('36. Auditoria 100% — Regressões P0/P1/P2 (Small Eq.27, PGS, XSS, Offline, DVC & .ZMA)', () => {
  const { ctx: s36Ctx, elements: s36Els } = buildMockDom(indexHtml);
  const near = (a, b, tol, lbl) => assert(Math.abs(a - b) <= tol, `${lbl}: esperado ${b} ± ${tol}, obtido ${a}`);

  // 1. Small 1972 Eq. 27 (Qes_s em x_ref_peak_mm — G8_ConeExcursion em Selada @ f -> 0)
  const eq27 = vm.runInContext(`(() => {
    // Caso A: Oversound em caixa selada (com HPF desligado) no limite DC
    document.getElementById('driverPreset').value = 'oversound';
    loadPreset();
    selectTopology('sealed');
    document.getElementById('vbInput').value = '130';
    document.getElementById('qlInput').value = '1e9';
    isHpfEnabled = false;
    recalculate();
    const rho = 1.205585 * (293.15 / 293.15);
    const c = 343.37;
    const sdM2 = 1186 / 10000;
    const cms = (185 / 1000) / (rho * c * c * sdM2 * sdM2);
    const ws = 2 * Math.PI * 40.0;
    const alpha = 185 / 130;
    const xDcExpected = (Math.sqrt((2 * 800 * cms) / (ws * 0.446)) * 1000) / (1 + alpha);
    const xOversound = currentCurves.G8_ConeExcursion[0]; // @ 10 Hz (~limite estático + leve ressonância)

    // Caso B: Driver com Qms baixo (2.0) e Qes=0.6 (diferença Qes vs Qts ~30%) em selada gigante (alpha->0)
    generateSimulationData({
      boxType: 'sealed', Vb: 50000, Fb: 30, QL: 7, Fs: 40, Qes: 0.6, Qms: 2.0, Qts: (0.6*2.0)/2.6,
      Vas: 100, Re: 4, Pe: 500, Sd_m2: 0.05, Xmax_mm: 20, alpha: 100/50000, h: 1, fc: 40, qtc: (0.6*2.0)/2.6,
      hpfHz: 0, hpfType: 'LR24', lpfHz: 0, lpfType: 'LR24', deltaT: 0, tempC: 20, rho: 1.205585, c: 343.37,
      nDrivers: 1, spl_rated: 90, isBrLike: false, hasPort: false, vDuto: 0, zNom: 4, Le_mH: 0, fPipe1: 0, portRadiusM: 0
    });
    const cmsB = 0.1 / (1.205585 * 343.37 * 343.37 * 0.05 * 0.05);
    const xDcExactB = Math.sqrt((2 * 500 * cmsB) / (2 * Math.PI * 40 * 0.6)) * 1000;
    const w0 = 2 * Math.PI * 40 * Math.sqrt(1 + 100/50000), wLow = 2 * Math.PI * currentCurves.frequencies[0];
    const rn = wLow / w0;
    const qtcB = ((0.6*2.0)/2.6) * Math.sqrt(1 + 100/50000);
    const hExc10 = 1 / Math.hypot(1 - rn*rn, rn / qtcB);
    return { xOversound, xDcExpected, xLow10: currentCurves.G8_ConeExcursion[0], xLowExact10: (xDcExactB / (1 + 100/50000)) * hExc10 };
  })()`, s36Ctx);
  near(eq27.xLow10, eq27.xLowExact10, 0.05, 'Small 1972 Eq.27: G8_ConeExcursion deve usar Qes (não Qts)');
  assert(eq27.xOversound > eq27.xDcExpected * 0.95 && eq27.xOversound < eq27.xDcExpected * 1.15, 'Oversound G8 consistente com Small Eq.27');

  // 2. Matriz DIV mantém furos de driver no Baffle + CAD-11 sheetLayout ativo
  const cadFixes = vm.runInContext(`(() => {
    document.getElementById('driverPreset').value = 'oversound';
    loadPreset();
    document.getElementById('wlMatrixCols').value = '3';
    document.getElementById('wlMatrixRows').value = '4';
    updateWoodlock();
    const drvHoles = (lastBuildPack.baffleHoles || []).filter(h => h.kind === 'driver').length;

    document.getElementById('wlMatrixCols').value = '1';
    document.getElementById('wlMatrixRows').value = '1';
    document.getElementById('wlWidthA').value = '2800';
    updateWoodlock();
    const hasOverflow = (lastBuildPack.validation.issues || []).some(i => i.code === 'SHEET_OVERFLOW_P0');
    document.getElementById('wlWidthA').value = '0';
    return { drvHoles, hasOverflow };
  })()`, s36Ctx);
  assert(cadFixes.drvHoles >= 1, `Matriz DIV 3x4 deve preservar furos de driver em baffleHoles (obtido ${cadFixes.drvHoles})`);
  assert.strictEqual(cadFixes.hasOverflow, true, 'CAD-11 deve detectar SHEET_OVERFLOW_P0 via sheetLayout para peça > 2750 mm');

  // Teste unitário de computeSheetNesting2D para peça MDF de duto com cota <= 0
  const nestInvalid = vm.runInContext(`computeSheetNesting2D([{ id: 'P_PORT_1', name: 'Parede Duto Régua', kind: 'port', area: 0, qty: 1, cutSize: { w: 488, h: 0 } }])`, s36Ctx);
  assert(nestInvalid.invalidParts.length === 1, 'Nesting 2D não pode descartar silenciosamente peça MDF de duto com cota <= 0');

  // 3. #bp6Mode removido do DOM & PROJECT_FIELD_IDS + P_PORT_1 alinhado em VF no PGS
  assert(!indexHtml.includes('id="bp6Mode"'), 'index.html não deve mais expor seletor #bp6Mode na UI (BP6 exclusivamente Paralela)');
  const bp6Chk = vm.runInContext(`(() => {
    const hasId = PROJECT_FIELD_IDS.includes('bp6Mode');
    document.getElementById('boxType').value = 'bp6';
    document.getElementById('portType').value = 'round';
    updateWoodlock();
    const p1 = (lastBuildPack.geometry.parts || []).find(p => p.id === 'P_PORT_1');
    const vfHole = (lastBuildPack.baffleHoles || []).find(h => h.kind === 'port' && h.panel === 'topo' && !/Traseir/i.test(h.label || ''));
    return { hasId, p1OriginX: p1 ? p1.origin[0] : -1, p1W: p1 ? p1.size[0] : 0, vfHoleXExt: vfHole ? vfHole.xExt : -1 };
  })()`, s36Ctx);
  assert.strictEqual(bp6Chk.hasId, false, 'PROJECT_FIELD_IDS não deve incluir bp6Mode');
  near(bp6Chk.p1OriginX + bp6Chk.p1W / 2, bp6Chk.vfHoleXExt, 1.0, 'P_PORT_1 em BP6 deve estar alinhado ao centro do furo VF (não F/2)');

  // 4. Anti-XSS: buildPackHtmlString, updateWizardPreview & previewTSV
  const xssBuild = vm.runInContext(`(() => {
    const packCopy = JSON.parse(JSON.stringify(lastBuildPack));
    packCopy.driver.dia_in = '18<img src=x onerror=alert(1)>';
    const html = buildPackHtmlString(packCopy, [{ title: 'T', dataUrl: 'javascript:alert(9)" onerror="alert(8)' }], 'javascript:alert(1)', '', '');
    return html;
  })()`, s36Ctx);
  assert(!xssBuild.includes('<img src=x') && xssBuild.includes('&lt;img src=x'), 'buildPackHtmlString deve escapar dia_in');
  assert(!xssBuild.includes('javascript:alert('), 'buildPackHtmlString deve bloquear URLs não data:image/* em <img>');

  const wizXss = vm.runInContext(`(() => {
    const sel = document.getElementById('driverPreset');
    const opt = document.createElement('option');
    opt.value = 'xss_drv';
    opt.text = '<svg onload=alert(1)>Sub';
    sel.appendChild(opt);
    sel.selectedIndex = sel.options.length - 1;
    updateWizardPreview();
    return document.getElementById('wizDriverSummary').innerHTML;
  })()`, s36Ctx);
  assert(!wizXss.includes('<svg onload='), 'updateWizardPreview deve escapar nome do driver antes de innerHTML');

  // 5. Offline 100%: 0 dependências CDN externas em index.html, drivers-db.html e landing.html
  const landingHtml = fs.existsSync(path.join(ROOT, 'landing.html')) ? fs.readFileSync(path.join(ROOT, 'landing.html'), 'utf8') : '';
  for (const [fname, content] of [['index.html', indexHtml], ['drivers-db.html', dbHtml], ['landing.html', landingHtml]]) {
    assert(!/<script[^>]+src=["']https?:\/\//i.test(content), `${fname}: não deve carregar <script src="https://..."> externo`);
    assert(!/fonts\.googleapis\.com|fonts\.gstatic\.com|cdnjs\.cloudflare\.com/i.test(content), `${fname}: não deve referenciar CDNs de fontes ou scripts externos`);
  }

  // Verifica previewTSV anti-XSS no contexto de drivers-db.html
  const dbMainJs36 = extractInlineScripts(dbHtml).find(s => s.includes('CLAudioDatabaseAgent'));
  const dbEls36 = new Map();
  const mkDbEl36 = id => {
    if (!dbEls36.has(id)) dbEls36.set(id, { id, value: '', innerHTML: '', textContent: '', disabled: false, checked: false, style: {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, appendChild() {}, querySelectorAll: () => [] });
    return dbEls36.get(id);
  };
  const dbCtx36 = vm.createContext({
    console, Math, JSON, Number, String, Array, Object, Boolean, Date, RegExp, Error, Set, Map,
    parseFloat, parseInt, isNaN, isFinite, encodeURIComponent, decodeURIComponent, btoa, atob,
    setTimeout: () => 0, clearTimeout: () => {}, alert: () => {}, confirm: () => true,
    localStorage: { _m: {}, getItem(k) { return this._m[k] || null; }, setItem(k, v) { this._m[k] = String(v); }, removeItem(k) { delete this._m[k]; } },
    URL: { createObjectURL: () => 'blob:mock', revokeObjectURL: () => {} },
    Blob: function(p, o) { this.parts = p; this.opts = o; },
    window: { location: { href: 'http://localhost/drivers-db.html', pathname: '/drivers-db.html', search: '', hash: '' }, addEventListener() {} },
    document: { getElementById: id => mkDbEl36(id), querySelector: () => null, querySelectorAll: () => [], createElement: t => mkDbEl36('dyn_' + t), addEventListener() {}, body: { appendChild() {}, removeChild() {} } }
  });
  vm.runInContext(dbMainJs36, dbCtx36);
  vm.runInContext(`previewTSV(JSON.stringify([{ brand: '<img src=x onerror=alert(1)>', model: 'M1', diameter_in: 12, pe: 500, sd: 500, fs: 40, vas: 50, qes: 0.4, qms: 6, xmax: 10, re: 3.5 }]), 'bad.json')`, dbCtx36);
  const prevHtml36 = mkDbEl36('tsv-preview-area').innerHTML;
  assert(!prevHtml36.includes('<img src=x') && prevHtml36.includes('&lt;img src=x'), 'previewTSV deve escapar HTML XSS antes de innerHTML');

  // 6. Elétrica: series-parallel 3x3 (9 drivers), Zobel DVC (reCoil) & Fusível ANL
  const elChecks = vm.runInContext(`(() => {
    document.getElementById('elCoils').value = '1';
    document.getElementById('elZCoil').value = '4';
    document.getElementById('tsRe').value = '3.5';
    document.getElementById('elNumSpk').value = '9';
    document.getElementById('elSpkMode').value = 'series-parallel';
    updateElectrical(false);
    const inv9 = lastElectricalAudit.issues.some(i => i.code === 'ELE_INVALID_SERIES_PARALLEL');
    const z9 = lastElectricalAudit.zTotal;

    document.getElementById('elNumSpk').value = '3';
    updateElectrical(false);
    const inv3 = lastElectricalAudit.issues.some(i => i.code === 'ELE_INVALID_SERIES_PARALLEL');

    // Zobel DVC: 1 driver DVC 4+4 em paralelo vs série (Le = 2 mH/bobina, Re = 3.2/bobina)
    document.getElementById('elNumSpk').value = '1';
    document.getElementById('elCoils').value = '2';
    document.getElementById('elZCoil').value = '4';
    document.getElementById('tsRe').value = '3.2';
    document.getElementById('elLeMh').value = '2.0';
    document.getElementById('elCoilMode').value = 'parallel';
    updateElectrical(false);
    const dspPar = document.getElementById('elDspResult').innerHTML;
    document.getElementById('elCoilMode').value = 'series';
    updateElectrical(false);
    const dspSer = document.getElementById('elDspResult').innerHTML;
    return { inv9, z9, inv3, dspPar, dspSer };
  })()`, s36Ctx);
  assert.strictEqual(elChecks.inv9, false, 'Série-Paralelo 3x3 (9 drivers) deve ser válido');
  near(elChecks.z9, 4.0, 1e-6, 'Série-Paralelo 3x3 de drivers 4Ω deve resultar em 4.0 Ω');
  assert.strictEqual(elChecks.inv3, true, 'Série-Paralelo para 3 drivers deve ser inválido');
  assert(elChecks.dspPar.includes('C_z = <b>250.0 µF') && elChecks.dspSer.includes('C_z = <b>62.5 µF'), `Zobel DVC deve escalar Le por reCoil (L/2 em paralelo=250.0 µF, 2L em série=62.5 µF)`);

  // 7. Vírgula decimal em parseZmaText
  const zmaComma = vm.runInContext(`parseZmaText("40,5 12,34 -15,2\\n80,0 5,67 10,1")`, s36Ctx);
  assert.strictEqual(zmaComma.length, 2, 'parseZmaText deve aceitar separador decimal por vírgula');
  near(zmaComma[0].freq, 40.5, 1e-6, 'parseZmaText vírgula freq');
  near(zmaComma[0].mag, 12.34, 1e-6, 'parseZmaText vírgula mag');
});

// =========================================================================
// SUITE 37: Regressões Finais P1 (Constante 5.36, Z_total AmpLimits,
//           DXF R12/3D/OBJ, Colisões 6-Eixos BP & Nesting Margem 10mm)
// =========================================================================
runSuite('37. Exportadores R12/3D/OBJ, AmpLimits Z_total, Colisões BP & Nesting Margem 10mm', () => {
  const { ctx: s37Ctx } = buildMockDom(indexHtml);
  const near = (a, b, tol, lbl) => assert(Math.abs(a - b) <= tol, `${lbl}: esperado ${b} ± ${tol}, obtido ${a}`);

  // 1. P1-5: Constante 5.36 impede Auto-Design de escolher 2x5" subdimensionado para Oversound 18"
  const autoPort = vm.runInContext(`(() => {
    document.getElementById('driverPreset').value = 'oversound';
    loadPreset({ autoDesign: true });
    return {
      n: parseInt(document.getElementById('numDucts').value),
      d: parseFloat(document.getElementById('ductDia').value),
      airVel: currentCurves.meta.airVel
    };
  })()`, s37Ctx);
  assert(autoPort.airVel <= 17.5, `P1-5: Auto-Design com constante 5.36 deve manter velocidade laminar <= 17.5 m/s (obtido ${autoPort.airVel.toFixed(2)} m/s com ${autoPort.n}x${autoPort.d}")`);

  // 2. P1-11: simApplyAmpLimits escala Z_total e perda de cabo entre paralelo (2 Ω) vs série (8 Ω)
  const ampZ = vm.runInContext(`(() => {
    document.getElementById('driverPreset').value = 'oversound';
    loadPreset();
    document.getElementById('simNumDrivers').value = '2';
    document.getElementById('elNumSpk').value = '2';
    document.getElementById('elCoils').value = '1';
    document.getElementById('elZCoil').value = '4';
    document.getElementById('elAmpPower').value = '1600';
    document.getElementById('elSpkLen').value = '10';
    document.getElementById('elSpkGauge').value = '1.5';
    document.getElementById('simApplyAmpLimits').checked = true;
    document.getElementById('elSpkMode').value = 'parallel';
    recalculate();
    const g4Par = interpolateSeriesAtFreq(currentCurves.frequencies, currentCurves.G4_NormAmp, 200);
    document.getElementById('elSpkMode').value = 'series';
    recalculate();
    const g4Ser = interpolateSeriesAtFreq(currentCurves.frequencies, currentCurves.G4_NormAmp, 200);
    document.getElementById('simApplyAmpLimits').checked = false;
    document.getElementById('elSpkLen').value = '3';
    document.getElementById('elSpkGauge').value = '4';
    document.getElementById('simNumDrivers').value = '1';
    document.getElementById('elNumSpk').value = '1';
    return { g4Par, g4Ser };
  })()`, s37Ctx);
  assert(ampZ.g4Par < ampZ.g4Ser - 0.3, `P1-11: paralelo (Z=2Ω) deve sofrer maior queda por resistência do cabo que série (Z=8Ω): par=${ampZ.g4Par.toFixed(2)} dB vs ser=${ampZ.g4Ser.toFixed(2)} dB`);

  // 3. P1-12 & P1-13: DXF 2D/3D sem $INSUNITS, BP4 com CIRCLE no DXF 2D, Matriz DIV 3x1 no OBJ & índices OBJ válidos
  const cadExp = vm.runInContext(`(() => {
    document.getElementById('driverPreset').value = 'oversound';
    loadPreset();
    selectTopology('bp4');
    document.getElementById('portType').value = 'round';
    updateWoodlock();
    const bp4Dxf2d = buildPgsDxfString(lastBuildPack);
    const bp4Dxf3d = buildPgs3dDxfString(lastBuildPack, 0);
    const bp4Obj = buildPgsObjString(lastBuildPack, 0);

    // Verifica Brace LR x BP Divider
    document.getElementById('wlBraceLR').checked = true;
    updateWoodlock();
    const bpBraceCol = (lastBuildPack.geometry.collisions3d || []).some(c => c.code === 'BRACE_DIVIDER_3D_COLLISION');
    document.getElementById('wlBraceLR').checked = false;

    // Matriz 3x1 + Trapézio no OBJ e DXF 3D
    selectTopology('sealed');
    document.getElementById('wlShape').value = 'trapezoidal';
    document.getElementById('wlAngle').value = '15';
    document.getElementById('wlMatrixCols').value = '3';
    updateWoodlock();
    const trapObj = buildPgsObjString(lastBuildPack, 0);
    const trapDxf3d = buildPgs3dDxfString(lastBuildPack, 0);
    document.getElementById('wlMatrixCols').value = '1';
    document.getElementById('wlShape').value = 'rectangular';

    // L-Bend OBJ fechamento
    selectTopology('bass-reflex');
    document.getElementById('wlPortRouting').value = 'l_bend';
    updateWoodlock();
    const lbObj = buildPgsObjString(lastBuildPack, 0);
    document.getElementById('wlPortRouting').value = 'straight';

    return { bp4Dxf2d, bp4Dxf3d, bp4Obj, bpBraceCol, trapObj, trapDxf3d, lbObj };
  })()`, s37Ctx);

  assert(!cadExp.bp4Dxf2d.includes('$INSUNITS'), 'P1-13: DXF 2D R12 (AC1009) não deve conter $INSUNITS');
  assert(!cadExp.bp4Dxf3d.includes('$INSUNITS'), 'P1-13: DXF 3D R12 (AC1009) não deve conter $INSUNITS');
  assert(/\r?\nCIRCLE\r?\n/.test(cadExp.bp4Dxf2d), 'P1-13: DXF 2D de BP4 deve exportar entidades CIRCLE para divisória/tampo');
  assert(cadExp.bpBraceCol === true, 'P1-14: detectPgs3dCollisions deve acusar colisão entre P_BRACE_LR e P_BP_DIVIDER');
  assert(cadExp.trapObj.includes('o P_MATRIX_V_1') && cadExp.trapObj.includes('o P_MATRIX_V_2'), 'P1-12: OBJ deve expandir todas as divisórias P_MATRIX_V_1..k');
  for (const [tag, objStr] of [['bp4Obj', cadExp.bp4Obj], ['trapObj', cadExp.trapObj], ['lbObj', cadExp.lbObj]]) {
    const objLines = objStr.split(/\r?\n/);
    const vCnt = objLines.filter(l => l.startsWith('v ')).length;
    const badFace = objLines.filter(l => l.startsWith('f ')).some(fl => fl.slice(2).trim().split(/\s+/).some(tok => {
      const idx = parseInt(tok, 10);
      return !(idx >= 1 && idx <= vCnt);
    }));
    assert(!badFace, `P1-12: ${tag} possui índices de face fora de 1..${vCnt}`);
    assert(!/NaN|Infinity|undefined/.test(objStr), `P1-12: ${tag} contém NaN/Infinity/undefined`);
  }

  // 4. P1-15: Nesting 2D com margem periférica padrão de 10 mm
  const nestM = vm.runInContext(`computeSheetNesting2D([
    { id: 'P_OK', name: 'Painel Normal', kind: 'mdf', qty: 1, cutSize: { w: 600, h: 400 } },
    { id: 'P_EDGE', name: 'Chapa Exata Sem Margem', kind: 'mdf', qty: 1, cutSize: { w: 2750, h: 1830 } }
  ])`, s37Ctx);
  assert.strictEqual(nestM.marginMm, 10, 'P1-15: margem padrão de refilo deve ser 10 mm');
  assert(nestM.placements.length === 1 && nestM.placements[0].x >= 10 && nestM.placements[0].y >= 10, 'P1-15: colocação deve iniciar após margem >= 10 mm');
  assert.strictEqual(nestM.oversizedParts.length, 1, 'P1-15: peça 2750x1830 sem margem de refilo deve ir para oversizedParts');
});

// =========================================================================
// SUITE 38: Arquitetura Planar Horn (2 Submodos BR/Selada, C4/Z_leg,
//           Busca Numérica 200 Hz JBL 15SWT2200) & EPDR Load Compatibility
// =========================================================================
runSuite('38. Planar Horn 2 Submodos (BR/Selada), C4/Z_leg, Busca 200Hz & EPDR Load Compat.', () => {
  const { ctx: s38Ctx } = buildMockDom(indexHtml);
  const near = (a, b, tol, lbl) => assert(Math.abs(a - b) <= tol, `${lbl}: esperado ${b} ± ${tol}, obtido ${a}`);

  // 38.1 Planar Bass-Reflex (vented) vs 38.2 Planar Selada + Guia λ/4 (sealed)
  const planarModes = vm.runInContext(`(() => {
    document.getElementById('driverPreset').value = 'oversound';
    loadPreset();
    document.getElementById('wlPlanarStyle').value = 'square';
    document.getElementById('wlPlanarRearMode').value = 'vented';
    document.getElementById('wlPlanarRecuoG').value = '0';
    selectTopology('planar');
    const cVented = currentCurves;
    const packVented = lastBuildPack;
    const maxVelVented = Math.max(...cVented.G9_PortAirVel);
    const maxVentSpl = Math.max(...cVented.G2_VentSPL);

    // 38.3 Separação estrita G vs Lv_vent: mudar G (160 -> 360 mm) NÃO muda Lv_vent nem Vduto_vent
    document.getElementById('wlPlanarRecuoG').value = '160';
    onPlanarGeomChange();
    const pg160 = JSON.parse(JSON.stringify(lastBuildPack.acoustics.planarGeom));
    document.getElementById('wlPlanarRecuoG').value = '360';
    onPlanarGeomChange();
    const pg360 = JSON.parse(JSON.stringify(lastBuildPack.acoustics.planarGeom));

    // Planar Selada + Guia λ/4
    document.getElementById('wlPlanarRearMode').value = 'sealed';
    document.getElementById('wlPlanarRecuoG').value = '220';
    onPlanarGeomChange();
    const cSealed = currentCurves;
    const packSealed = lastBuildPack;
    const portOffsetDisabled = document.getElementById('wlPortOffset').disabled;
    const maxVelSealed = Math.max(...cSealed.G9_PortAirVel);
    const maxVentSplSealed = Math.max(...cSealed.G2_VentSPL);

    // 38.4 Controles individuais manuais C4 e Z_leg + BuildPack HTML checklist sem Lv = 0 mm
    document.getElementById('wlPlanarRearMode').value = 'vented';
    document.getElementById('wlPlanarRecuoG').value = '200';
    document.getElementById('wlPlanarC4').value = '430';
    onPlanarGeomChange();
    const sqC4_430 = JSON.parse(JSON.stringify(lastBuildPack.acoustics.planarGeom));
    document.getElementById('wlPlanarC4').value = '360';
    onPlanarGeomChange();
    const sqC4_360 = JSON.parse(JSON.stringify(lastBuildPack.acoustics.planarGeom));
    document.getElementById('wlPlanarC4').value = '0';

    document.getElementById('wlPlanarStyle').value = 'triangle';
    document.getElementById('wlPlanarZLeg').value = '140';
    onPlanarGeomChange();
    const triZ140 = JSON.parse(JSON.stringify(lastBuildPack.acoustics.planarGeom));
    document.getElementById('wlPlanarZLeg').value = '80';
    onPlanarGeomChange();
    const triZ80 = JSON.parse(JSON.stringify(lastBuildPack.acoustics.planarGeom));
    const triHtml = generateBuildPackHtml();

    document.getElementById('wlPlanarZLeg').value = '0';
    document.getElementById('wlPlanarStyle').value = 'square';
    document.getElementById('wlPlanarRecuoG').value = '0';
    return {
      packVented, maxVelVented, maxVentSpl, pg160, pg360,
      packSealed, portOffsetDisabled, maxVelSealed, maxVentSplSealed,
      sqC4_430, sqC4_360, triZ140, triZ80, triHtml
    };
  })()`, s38Ctx);

  assert(planarModes.packVented.acoustics.planarGeom.rearMode === 'vented', '38.1: submodo padrão deve ser vented');
  assert(planarModes.packVented.acoustics.planarGeom.Lv_vent_mm > 0, '38.1: Planar BR deve ter Lv_vent_mm > 0');
  assert(planarModes.packVented.acoustics.planarGeom.Vduto_vent_L > 0, '38.1: Planar BR deve ter Vduto_vent_L > 0');
  assert(planarModes.maxVelVented > 0.5, '38.1: Planar BR deve ter velocidade de ar G9 > 0');
  assert(planarModes.packVented.geometry.validation.every(v => v.pass), '38.1: Planar BR deve passar PGS 12/12');

  assert(planarModes.packSealed.acoustics.planarGeom.rearMode === 'sealed', '38.2: submodo sealed deve refletir no planarGeom');
  assert.strictEqual(planarModes.packSealed.acoustics.planarGeom.Lv_vent_mm, 0, '38.2: Planar Selada deve ter Lv_vent_mm === 0');
  assert.strictEqual(planarModes.packSealed.acoustics.planarGeom.Vduto_vent_L, 0, '38.2: Planar Selada deve ter Vduto_vent_L === 0');
  assert.strictEqual(planarModes.portOffsetDisabled, true, '38.2: Planar Selada deve desabilitar #wlPortOffset');
  assert.strictEqual(planarModes.maxVelSealed, 0, '38.2: Planar Selada deve ter G9 === 0');
  assert.strictEqual(planarModes.maxVentSplSealed, 0, '38.2: Planar Selada deve ter G2_VentSPL === 0');
  assert(planarModes.packSealed.geometry.validation.every(v => v.pass), '38.2: Planar Selada deve passar PGS 12/12');

  assert.strictEqual(planarModes.pg160.Lv_vent_mm, planarModes.pg360.Lv_vent_mm, '38.3: alterar G não pode alterar Lv_vent_mm');
  assert.strictEqual(planarModes.pg160.Vduto_vent_L, planarModes.pg360.Vduto_vent_L, '38.3: alterar G não pode alterar Vduto_vent_L');
  assert(planarModes.pg360.Vguia_L > planarModes.pg160.Vguia_L, '38.3: aumentar G deve aumentar Vguia_L');

  assert(planarModes.sqC4_430.St_m2 > planarModes.sqC4_360.St_m2, '38.4: C4 manual maior deve aumentar St_m2');
  assert(planarModes.triZ80.St_m2 > planarModes.triZ140.St_m2, '38.4: Z_leg manual menor deve aumentar St_m2 octogonal');
  assert.strictEqual(planarModes.triHtml.ok, true, '38.4: BuildPack HTML Planar Triângulo deve gerar ok=true');
  assert(!planarModes.triHtml.html.includes('Lv = 0 mm'), '38.4: Checklist Planar no BuildPack HTML não pode exibir Lv = 0 mm');
  assert(planarModes.triHtml.html.includes('f_λ/4 geom') && planarModes.triHtml.html.includes('Pico acoplado TMM'), '38.4: BuildPack HTML Planar deve distinguir f_λ/4 geométrica e pico TMM acoplado');

  // 38.5 Busca Numérica de 200 Hz com JBL 15SWT2200 (Vb=75 L, Fb=41 Hz)
  const jblPeak = vm.runInContext(`(() => {
    applyDbDriver({ name: 'JBL 15SWT2200', fs: 41, qes: 0.45, qms: 16.32, vas: 76.3, re: 3.4, pe: 1100, sd: 814, xmax: 9.5, diameter_in: 15 });
    document.getElementById('boxType').value = 'planar';
    document.getElementById('wlPlanarStyle').value = 'triangle';
    document.getElementById('wlPlanarRearMode').value = 'vented';
    document.getElementById('wlWidthA').value = '500';
    document.getElementById('wlHeightB').value = '480';
    setTuningMode(false);
    document.getElementById('vbInput').value = '75';
    document.getElementById('fbInput').value = '41';
    document.getElementById('planarTargetPeakHz').value = '200';
    const res = applyPlanarTargetPeak();
    return {
      res,
      fPeakMeta: currentCurves.meta.fQuarterWave,
      fGeoMeta: currentCurves.meta.fQuarterWaveGeo,
      pg: lastBuildPack.acoustics.planarGeom
    };
  })()`, s38Ctx);
  near(jblPeak.fPeakMeta, 200, 3.0, '38.5: Busca numérica JBL 15SWT2200 deve cravar pico acoplado em ~200 Hz');
  assert(jblPeak.fGeoMeta > 0 && Math.abs(jblPeak.fGeoMeta - jblPeak.fPeakMeta) > 5, '38.5: f_λ/4 geométrica e pico TMM acoplado devem ser relatados distintamente');
  assert.strictEqual(jblPeak.pg.recuoG, jblPeak.res.bestG, '38.5: BuildPack deve receber o G ótimo da busca');

  // 38.6 EPDR Amplifier Load Compatibility (consistência f_min, |Z|, fase φ, I_pico e escala 2x paralelo)
  const epdrAudit = vm.runInContext(`(() => {
    document.getElementById('driverPreset').value = 'oversound';
    loadPreset();
    const m1 = currentCurves.meta;
    let bestI = 0, bestD = Infinity;
    for (let i = 0; i < currentCurves.frequencies.length; i++) {
      const d = Math.abs(currentCurves.frequencies[i] - m1.minEpdrFreq);
      if (d < bestD) { bestD = d; bestI = i; }
    }
    const zAtI = currentCurves.G11_InBoxZ[bestI];
    const phiAtI = currentCurves.G11_PhaseDeg[bestI];
    document.getElementById('elCoils').value = '1';
    document.getElementById('elZCoil').value = '4';
    document.getElementById('elAmpPower').value = '1600';
    document.getElementById('elNumSpk').value = '1';
    updateElectrical(false);
    const a1 = JSON.parse(JSON.stringify(lastElectricalAudit.epdrCompat));
    document.getElementById('elNumSpk').value = '2';
    document.getElementById('elSpkMode').value = 'parallel';
    updateElectrical(false);
    const a2 = JSON.parse(JSON.stringify(lastElectricalAudit.epdrCompat));
    const htmlWiring = document.getElementById('elWiringResult').innerHTML;
    return { m1, zAtI, phiAtI, a1, a2, htmlWiring };
  })()`, s38Ctx);

  near(epdrAudit.m1.minEpdrZMag, epdrAudit.zAtI, 0.05, '38.6: minEpdrZMag deve bater com G11_InBoxZ em minEpdrFreq');
  near(epdrAudit.m1.minEpdrPhaseDeg, epdrAudit.phiAtI, 0.5, '38.6: minEpdrPhaseDeg deve bater com G11_PhaseDeg em minEpdrFreq');
  near(epdrAudit.a2.epdrMinOhm, epdrAudit.a1.epdrMinOhm * 0.5, 0.02, '38.6: associação 2x paralelo deve dividir EPDR por 2');
  assert(epdrAudit.a2.iPeakA > epdrAudit.a1.iPeakA * 1.3, '38.6: associação 2x paralelo deve elevar significativamente I_pico');
  assert(epdrAudit.htmlWiring.includes('Classe AB:') && epdrAudit.htmlWiring.includes('Classe D:'), '38.6: #elWiringResult deve diferenciar Classe AB e Classe D');
});

// =========================================================================
// SUITE 39: Validação Física Planar v1 — Volumes ar/madeira, convergência do
//           pico, passividade TMM, EPDR (tensão explícita) & rótulo chuffing
// =========================================================================
runSuite('39. Planar v1: V_air/V_wood, Convergência 200Hz, Passividade TMM, EPDR V_ref & Chuffing', () => {
  const { ctx: s39Ctx } = buildMockDom(indexHtml);

  const r = vm.runInContext(`(() => {
    applyDbDriver({ name: 'JBL 15SWT2200', fs: 41, qes: 0.45, qms: 16.32, vas: 76.3, re: 3.4, pe: 1100, sd: 814, xmax: 9.5, diameter_in: 15 });
    document.getElementById('boxType').value = 'planar';
    document.getElementById('wlPlanarStyle').value = 'triangle';
    document.getElementById('wlPlanarRearMode').value = 'vented';
    document.getElementById('wlPlanarRecuoG').value = '292';
    document.getElementById('wlPlanarZLeg').value = '110';
    document.getElementById('wlWidthA').value = '500';
    document.getElementById('wlHeightB').value = '480';
    setTuningMode(false);
    document.getElementById('vbInput').value = '75';
    document.getElementById('fbInput').value = '41';
    document.getElementById('portType').value = 'triangle';
    document.getElementById('triCount').value = '4';
    document.getElementById('triA').value = '11';
    document.getElementById('triB').value = '11';
    recalculate();
    const pgV = JSON.parse(JSON.stringify(lastBuildPack.acoustics.planarGeom));

    document.getElementById('wlPlanarRearMode').value = 'sealed';
    recalculate();
    const pgS = JSON.parse(JSON.stringify(lastBuildPack.acoustics.planarGeom));
    document.getElementById('wlPlanarRearMode').value = 'vented';

    // Convergência numérica do solver de pico
    document.getElementById('planarTargetPeakHz').value = '200';
    const solve = applyPlanarTargetPeak();
    const tg = resolvePlanarTunnelGeometry({ A: 500, B: 480, t: 18, nDrivers: 1, planarStyle: 'triangle', recuoGInput: solve.bestG, planarRearMode: 'vented' });
    const c0 = 20.0547605 * Math.sqrt(293.15);
    const base = {
      Fs: 41, Qes: 0.45, Qms: 16.32, Qts: (16.32 * 0.45) / (16.32 + 0.45), Re: 3.4, Vas: 76.3, Sd_m2: 0.0814, Pe: 1100,
      Vb: 75, Fb: 41, QL: 15, rho: 1.205585, c: c0, SpFront: 0.0242, planarStyle: 'triangle', planarRearMode: 'vented',
      planarTunnelMm: tg.recuoG, planarSt_m2: tg.St_m2, planarRh_m: tg.rh_m, planarAMouth_m: tg.aMouth_m
    };
    const m = buildPlanarAcousticModel(base);
    const scan = (mod, lo, hi, step) => {
      let pk = -999, fp = lo;
      for (let f = lo; f <= hi; f += step) {
        const ev = evalPlanarFrequency(mod, f);
        const db = 20 * Math.log10(Math.max(1e-9, Math.hypot(ev.H_re, ev.H_im)));
        if (db > pk) { pk = db; fp = f; }
      }
      return { fp, pk };
    };
    const coarse = scan(m, Math.max(60, 41 * 1.35), 550, 1.0);
    const fine = scan(m, Math.max(60, 41 * 1.35), 550, 0.05);

    // Passividade e monotonia de perdas
    let minRatioRe = Infinity, nanCount = 0, negRth = 0;
    for (let i = 0; i < 200; i++) {
      const f = Math.pow(10, Math.log10(5) + (i / 199) * (Math.log10(20000) - Math.log10(5)));
      const ev = evalPlanarFrequency(m, f);
      if (![ev.H_re, ev.H_im, ev.Zin_re, ev.Zin_im].every(Number.isFinite)) nanCount++;
      minRatioRe = Math.min(minRatioRe, ev.Zin_re / m.Re);
    }
    const peakFor = qt => scan({ ...m, QtWaveguide: qt, alphaWallCoef: qt > 1e6 ? 0 : m.alphaWallCoef }, 100, 400, 0.5).pk;
    const pkInf = peakFor(1e9), pk24 = peakFor(24), pk5 = peakFor(5);

    // EPDR com tensão explícita
    document.getElementById('elCoils').value = '1';
    document.getElementById('elZCoil').value = '4';
    document.getElementById('elAmpPower').value = '1100';
    document.getElementById('elNumSpk').value = '1';
    recalculate();
    updateElectrical(false);
    const ep = JSON.parse(JSON.stringify(lastElectricalAudit.epdrCompat));
    const wiringHtml = document.getElementById('elWiringResult').innerHTML;
    const metaEpdr = { f: currentCurves.meta.minEpdrFreq, v: currentCurves.meta.minEpdrVal };
    const velMsg = JSON.stringify(evaluatePhysicalConstraints(currentCurves, 10, 1000).map(c => c.message || ''));
    return { pgV, pgS, solve, coarse, fine, minRatioRe, nanCount, pkInf, pk24, pk5, ep, wiringHtml, metaEpdr, velMsg, pieces: lastBuildPack.pieces.length };
  })()`, s39Ctx);

  // 39.1 Separação ar / madeira / deslocamento
  assert(r.pgV.V_air_vent_L > 0 && r.pgV.V_wood_vent_L > 0, '39.1: Planar BR deve ter V_air_vent_L e V_wood_vent_L > 0');
  assert(Math.abs(r.pgV.V_air_vent_L + r.pgV.V_wood_vent_L - r.pgV.V_displacement_vent_L) <= 0.03, `39.1: V_air + V_wood deve fechar V_displacement (${r.pgV.V_air_vent_L} + ${r.pgV.V_wood_vent_L} vs ${r.pgV.V_displacement_vent_L})`);
  assert.strictEqual(r.pgV.Vduto_vent_L, r.pgV.V_displacement_vent_L, '39.1: Vduto_vent_L deve permanecer igual a V_displacement_vent_L (retrocompatibilidade)');
  assert(Math.abs(r.pgV.V_air_vent_L - 11.02) < 0.1 && Math.abs(r.pgV.V_displacement_vent_L - 16.12) < 0.1, `39.1: 4 triângulos 11×11 cm devem dar ~11.02 L ar / ~16.12 L deslocamento (obtido ${r.pgV.V_air_vent_L}/${r.pgV.V_displacement_vent_L})`);
  assert(r.pgS.V_air_vent_L === 0 && r.pgS.V_wood_vent_L === 0 && r.pgS.V_displacement_vent_L === 0, '39.1: Planar Selada deve ter V_air/V_wood/V_displacement = 0');

  // 39.2 Convergência numérica
  assert(Math.abs(r.coarse.fp - r.fine.fp) <= 0.25, `39.2: Δf pico (passo 1 Hz vs 0.05 Hz) deve ser <= 0.25 Hz (${r.coarse.fp} vs ${r.fine.fp})`);
  assert(Math.abs(r.coarse.pk - r.fine.pk) <= 0.05, `39.2: ΔdB pico deve ser <= 0.05 dB (${r.coarse.pk} vs ${r.fine.pk})`);
  assert(Math.abs(r.fine.fp - 200) <= 1.0, `39.2: pico refinado deve permanecer próximo de 200 Hz (obtido ${r.fine.fp})`);

  // 39.3 Passividade e monotonia de perdas
  assert.strictEqual(r.nanCount, 0, '39.3: TMM Planar não pode gerar NaN/Infinity em 5 Hz–20 kHz');
  assert(r.minRatioRe >= 0.999, `39.3: Re(Z_in) deve ser >= Re em toda a banda (razão mín. ${r.minRatioRe})`);
  assert(r.pkInf >= r.pk24 - 1e-6 && r.pk24 >= r.pk5 - 1e-6, `39.3: pico deve decrescer com mais perdas (Qt ∞/24/5 = ${r.pkInf.toFixed(2)}/${r.pk24.toFixed(2)}/${r.pk5.toFixed(2)} dB)`);

  // 39.4 EPDR tensão explícita, Classe D sem veredito fechado e rótulo chuffing
  assert(Math.abs(r.ep.vRmsRef - Math.sqrt(1100 * 4)) < 0.05, `39.4: V_rms de referência deve ser √(P·Z) = 66.33 V (obtido ${r.ep.vRmsRef})`);
  assert(Math.abs(r.ep.vPeakRef - r.ep.vRmsRef * Math.SQRT2) < 0.05, '39.4: V_pico deve ser √2·V_rms');
  assert(Math.abs(r.ep.iPeakA - r.ep.vPeakRef / r.ep.zMagOhm) < 0.06, `39.4: I_pico deve ser V_pico/|Z| (${r.ep.iPeakA} vs ${(r.ep.vPeakRef / r.ep.zMagOhm).toFixed(2)})`);
  assert(r.wiringHtml.includes('sob tensão constante'), '39.4: #elWiringResult deve declarar hipótese de tensão constante');
  assert(!/Compatível Classe D/.test(r.wiringHtml), '39.4: #elWiringResult não pode emitir veredito fechado "Compatível Classe D"');
  assert(r.metaEpdr.f > 5 && r.metaEpdr.f < 20000, '39.4: f_min do EPDR deve estar dentro da faixa de varredura');
  assert(!/laminar/i.test(r.velMsg), '39.4: restrições físicas não podem usar rótulo "laminar"');
});

// =========================================================================
// SUITE 40: Isolamento de Contrato Planar Rear Vent vs Duto Aerodinâmico
// =========================================================================
runSuite('40. Isolamento Planar Rear Vent (corner4/bottomSlot) vs Duto Convencional & Auto-Design', () => {
  const { ctx: s40Ctx } = buildMockDom(indexHtml);

  const r = vm.runInContext(`(() => {
    applyDbDriver({ name: 'JBL 15SWT2200', fs: 41, qes: 0.45, qms: 16.32, vas: 76.3, re: 3.4, pe: 1100, sd: 814, xmax: 9.5, diameter_in: 15 });
    document.getElementById('boxType').value = 'planar';
    document.getElementById('wlPlanarStyle').value = 'triangle';
    document.getElementById('wlPlanarRearMode').value = 'vented';
    document.getElementById('wlPlanarRecuoG').value = '292';
    document.getElementById('wlPlanarZLeg').value = '106';
    document.getElementById('wlWidthA').value = '500';
    document.getElementById('wlHeightB').value = '480';
    setTuningMode(false);
    document.getElementById('vbInput').value = '75';
    document.getElementById('fbInput').value = '41';

    // Baseline com portType='triangle' global diferente (2x 20x20)
    document.getElementById('portType').value = 'triangle';
    document.getElementById('triCount').value = '2';
    document.getElementById('triA').value = '20';
    document.getElementById('triB').value = '20';
    recalculate();
    const triA_snap = JSON.parse(JSON.stringify(lastBuildPack.acoustics.planarGeom));
    const triA_bom = JSON.parse(JSON.stringify(lastBuildPack.portBom));
    const triA_g2 = currentCurves.G2_VentSPL.slice(0, 20);

    // Muda portType global para round 1x 3" — Planar NÃO pode mudar
    document.getElementById('portType').value = 'round';
    document.getElementById('numDucts').value = '1';
    document.getElementById('ductDia').value = '3';
    recalculate();
    const triB_snap = JSON.parse(JSON.stringify(lastBuildPack.acoustics.planarGeom));
    const triB_bom = JSON.parse(JSON.stringify(lastBuildPack.portBom));
    const triB_g2 = currentCurves.G2_VentSPL.slice(0, 20);

    const uiHiddenTri = {
      portTypeRow: document.getElementById('portTypeRow').style.display,
      roundFields: document.getElementById('portRoundFields').style.display,
      slotFields: document.getElementById('portSlotFields').style.display,
      triFields: document.getElementById('portTriFields').style.display,
      planarHdr: document.getElementById('planarVentHeader').style.display
    };

    // Planar Quadrada (bottomSlot) com portType='triangle' global — deve continuar bottomSlot
    document.getElementById('wlPlanarStyle').value = 'square';
    document.getElementById('wlPlanarC4').value = '380';
    document.getElementById('portType').value = 'triangle';
    recalculate();
    const sq_snap = JSON.parse(JSON.stringify(lastBuildPack.acoustics.planarGeom));
    const sq_bom = JSON.parse(JSON.stringify(lastBuildPack.portBom));

    // Auto-Design em Planar NÃO deve mutar controles de duto convencional
    document.getElementById('portType').value = 'round';
    document.getElementById('numDucts').value = '2';
    document.getElementById('ductDia').value = '6';
    runAutoDesignForCurrentState('optimum', 'manual');
    const afterAuto = {
      portType: document.getElementById('portType').value,
      numDucts: document.getElementById('numDucts').value,
      ductDia: document.getElementById('ductDia').value
    };

    return { triA_snap, triA_bom, triA_g2, triB_snap, triB_bom, triB_g2, uiHiddenTri, sq_snap, sq_bom, afterAuto };
  })()`, s40Ctx);

  // 40.1 Planar triangular governada por Z_leg (4x 10.6x10.6 = 224.7 cm2), imune a #portType/#triA/#numDucts
  assert.strictEqual(r.triA_snap.ventTopology, 'corner4', '40.1: Planar triangle deve ter ventTopology=corner4');
  assert(Math.abs(r.triA_snap.Svent_cm2 - 224.7) <= 0.2, `40.1: Svent_cm2 deve ser 224.7 cm² para Z_leg=106mm (obtido ${r.triA_snap.Svent_cm2})`);
  assert.strictEqual(r.triA_snap.Lv_vent_mm, r.triB_snap.Lv_vent_mm, '40.1: Alterar #portType para round não pode mudar Lv_vent_mm da Planar');
  assert.strictEqual(r.triA_snap.Svent_cm2, r.triB_snap.Svent_cm2, '40.1: Alterar #portType para round não pode mudar Svent_cm2 da Planar');
  assert.strictEqual(r.triB_bom[0].qty, 4, '40.1: portBom da Planar corner4 deve ter qty=4');
  assert.deepStrictEqual(r.triA_g2, r.triB_g2, '40.1: Curva G2_VentSPL da Planar não pode mudar ao alterar #portType global');

  // 40.2 Controles convencionais ocultos na UI em modo Planar
  assert.strictEqual(r.uiHiddenTri.portTypeRow, 'none', '40.2: #portTypeRow deve ficar oculto em Planar');
  assert.strictEqual(r.uiHiddenTri.roundFields, 'none', '40.2: #portRoundFields deve ficar oculto em Planar');
  assert.strictEqual(r.uiHiddenTri.slotFields, 'none', '40.2: #portSlotFields deve ficar oculto em Planar');
  assert.strictEqual(r.uiHiddenTri.triFields, 'none', '40.2: #portTriFields deve ficar oculto em Planar');
  assert.strictEqual(r.uiHiddenTri.planarHdr, 'block', '40.2: #planarVentHeader deve ficar visível em Planar ventilada');

  // 40.3 Planar quadrada sempre bottomSlot = A x (B - C4 - t) = 500 x (480 - 380 - 18) = 410.0 cm2
  assert.strictEqual(r.sq_snap.ventTopology, 'bottomSlot', '40.3: Planar square deve ter ventTopology=bottomSlot');
  assert(Math.abs(r.sq_snap.Svent_cm2 - 410.0) <= 0.2, `40.3: Svent_cm2 bottomSlot deve ser 410.0 cm² (obtido ${r.sq_snap.Svent_cm2})`);
  assert.strictEqual(r.sq_bom[0].qty, 1, '40.3: portBom da Planar bottomSlot deve ter qty=1');

  // 40.4 Auto-Design Planar não muta duto convencional
  assert.strictEqual(r.afterAuto.portType, 'round', '40.4: Auto-Design Planar não pode alterar #portType');
  assert.strictEqual(r.afterAuto.numDucts, '2', '40.4: Auto-Design Planar não pode alterar #numDucts');
  assert.strictEqual(r.afterAuto.ductDia, '6', '40.4: Auto-Design Planar não pode alterar #ductDia');
});

// =========================================================================
// SUITE 41: Canal Acústico Planar Rear Vent no PGS/DXF (acousticChannels, G09 3 estados, G08 obstrução)
// =========================================================================
runSuite('41. Canal Acústico Planar (acousticChannels) no PGS/DXF — sem peça fictícia + 3 níveis de validação', () => {
  const { ctx: s41Ctx } = buildMockDom(indexHtml);

  const r = vm.runInContext(`(() => {
    applyDbDriver({ name: 'JBL 15SWT2200', fs: 41, qes: 0.45, qms: 16.32, vas: 76.3, re: 3.4, pe: 1100, sd: 814, xmax: 9.5, diameter_in: 15 });
    document.getElementById('boxType').value = 'planar';
    document.getElementById('wlPlanarStyle').value = 'triangle';
    document.getElementById('wlPlanarRearMode').value = 'vented';
    document.getElementById('wlPlanarRecuoG').value = '292';
    document.getElementById('wlPlanarZLeg').value = '106';
    document.getElementById('wlWidthA').value = '500';
    document.getElementById('wlHeightB').value = '480';
    setTuningMode(false);
    document.getElementById('vbInput').value = '75';
    document.getElementById('fbInput').value = '41';
    recalculate();

    const triModel = JSON.parse(JSON.stringify(lastBuildPack.geometry));
    const triChannels = triModel.acousticChannels;
    const triG09 = triModel.validation.find(c => c.code === 'G09');
    const triG08 = triModel.validation.find(c => c.code === 'G08');
    const triParts = triModel.parts.length;
    const triCutList = triModel.manufacturing.cutList.length;
    const triBomKinds = lastBuildPack.portBom.map(b => b.kind);
    const triChannelParts = triModel.parts.filter(p => p.kind === 'planar_rear_vent' || String(p.id).startsWith('CH_PLANAR')).length;
    const triPieceNames = lastBuildPack.pieces.map(p => p.name);
    const dxf2dTri = buildPgsDxfString(lastBuildPack);
    const dxf3dTri = buildPgs3dDxfString(lastBuildPack, 0.0);
    const report = generateBuildPackHtml();
    const reportHtml = report && report.html ? report.html : '';

    // 41.11 (revisão ffee8217, Ajustes 1–3 do G08): constante nomeada + clamp diagnosticável
    const triMagnetWarnings = (triModel.channelDiagnostics && triModel.channelDiagnostics.magnetDepthWarnings) || [];
    const synthModel = {
      parts: [{ id: 'P_FRONT_BAFFLE', origin: [0, 0, 100] }],
      cutouts: [{ kind: 'driver', dia: 500, xInt: 100, yInt: 100 }],
      acousticChannels: [{ section: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 0, y: 10 }], z0_mm: 0, z1_mm: 50, boundaryPartIds: [] }]
    };
    planarChannelObstructed(synthModel, synthModel.parts, 18);
    const synthMagnetWarnings = (synthModel.channelDiagnostics && synthModel.channelDiagnostics.magnetDepthWarnings) || [];
    const clampPackClone = JSON.parse(JSON.stringify(lastBuildPack));
    clampPackClone.geometry.channelDiagnostics = { magnetDepthWarnings: [{ level: 'warning', code: 'MAGNET_DEPTH_CLAMPED', original_mm: 275, clamped_mm: 220 }] };
    const reportHtmlClamped = buildPackHtmlString(clampPackClone, [], '', '', '');

    // Testes negativos G09/G08 sobre clones do modelo triangular
    const negLv = JSON.parse(JSON.stringify(triModel));
    negLv.acousticChannels[0].Lv_mm = 10;
    const g09NegLv = validatePgsGeometry(negLv, { issues: [] }).find(c => c.code === 'G09').pass;
    const negSp = JSON.parse(JSON.stringify(triModel));
    negSp.acousticChannels[0].Sp_mm2 = 100;
    const g09NegSp = validatePgsGeometry(negSp, { issues: [] }).find(c => c.code === 'G09').pass;
    const negTopo = JSON.parse(JSON.stringify(triModel));
    negTopo.planarGeom.style = 'square';
    const g09NegTopo = validatePgsGeometry(negTopo, { issues: [] }).find(c => c.code === 'G09').pass;
    const negObs = JSON.parse(JSON.stringify(triModel));
    const ch0 = negObs.acousticChannels[0];
    negObs.parts.push({
      id: 'P_BRACE_FAKE', name: 'Travamento obstruindo canal', kind: 'batten', qty: 1, thickness: 18,
      origin: [ch0.section[0].x + 2, ch0.section[0].y + 2, ch0.z0_mm + 10], size: [30, 30, 25],
      cutSize: { w: 30, h: 30, bevelDeg: 0 }, area: 0.01, cutoutIds: [], jointIds: []
    });
    const g08NegObs = validatePgsGeometry(negObs, { issues: [] }).find(c => c.code === 'G08');

    // Planar Quadrada (bottomSlot)
    document.getElementById('wlPlanarStyle').value = 'square';
    document.getElementById('wlPlanarC4').value = '380';
    recalculate();
    const sqModel = JSON.parse(JSON.stringify(lastBuildPack.geometry));
    const sqChannels = sqModel.acousticChannels;
    const sqG09 = sqModel.validation.find(c => c.code === 'G09');

    // Planar Selada: zero canais, G09 aprovado, sem entidades REF no DXF
    document.getElementById('wlPlanarRearMode').value = 'sealed';
    recalculate();
    const sealedModel = JSON.parse(JSON.stringify(lastBuildPack.geometry));
    const sealedChannels = sealedModel.acousticChannels.length;
    const sealedG09 = sealedModel.validation.find(c => c.code === 'G09');
    const sealedParts = sealedModel.parts.length;
    const sealedCutList = sealedModel.manufacturing.cutList.length;
    const dxf2dSealed = buildPgsDxfString(lastBuildPack);
    const dxf3dSealed = buildPgs3dDxfString(lastBuildPack, 0.0);
    const sealedRefEntities2d = dxf2dSealed.split('ENTITIES')[1].includes('BF_PLANAR_VENT_REF');
    const sealedRefEntities3d = dxf3dSealed.split('ENTITIES')[1].includes('BF_PLANAR_VENT_REF');

    // Regressão BR convencional
    document.getElementById('driverPreset').value = 'oversound';
    loadPreset();
    recalculate();
    const brModel = JSON.parse(JSON.stringify(lastBuildPack.geometry));
    const brDucts = brModel.ducts.length;
    const brChannels = brModel.acousticChannels.length;
    const brG09 = brModel.validation.find(c => c.code === 'G09');

    return {
      triChannels, triG09, triG08, triParts, triCutList, triBomKinds, triPieceNames, triChannelParts,
      dxf2dHasRef: dxf2dTri.split('ENTITIES')[1].includes('BF_PLANAR_VENT_REF'),
      dxf3dHasRef: dxf3dTri.split('ENTITIES')[1].includes('BF_PLANAR_VENT_REF'),
      reportHtml, triMagnetWarnings, synthMagnetWarnings, reportHtmlClamped,
      obstructionMinAreaMm2: CHANNEL_OBSTRUCTION_MIN_AREA_MM2,
      magnetDepthRange: [MAGNET_DEPTH_MIN_MM, MAGNET_DEPTH_MAX_MM],
      g09NegLv, g09NegSp, g09NegTopo, g08NegObsPass: g08NegObs.pass, g08NegObsDetail: g08NegObs.detail,
      sqChannels, sqG09, sealedChannels, sealedG09, sealedParts, sealedCutList,
      sealedRefEntities2d, sealedRefEntities3d,
      brDucts, brChannels, brG09
    };
  })()`, s41Ctx);

  // 41.1 Planar triangular: 4 canais corner4 derivados, Sp e Lv coerentes
  assert.strictEqual(r.triChannels.length, 4, '41.1: Planar triangle vented deve gerar 4 canais corner4');
  assert(r.triChannels.every(c => c.kind === 'planar_rear_vent' && c.topology === 'corner4' && c.source === 'panel_defined' && c.isCutPart === false), '41.1: canais devem ser entidades derivadas (panel_defined, isCutPart=false)');
  assert(r.triChannels.every(c => Math.abs(c.Sp_mm2 - 5618) <= 1), `41.1: cada canal corner4 deve ter 5618 mm² (Z_leg=106)`);
  assert(Math.abs(r.triChannels.reduce((s, c) => s + c.Sp_mm2, 0) / 100 - 224.7) <= 0.2, '41.1: soma Sp dos canais = 224,7 cm²');
  assert(r.triChannels.every(c => c.Lv_mm > 18 && c.Dh_mm > 0 && c.V_air_mm3 > 0 && c.z1_mm > c.z0_mm), '41.1: Lv/Dh/V_air/percurso Z válidos');
  assert.strictEqual(r.triG09.pass, true, `41.1: G09 deve aprovar Planar corner4 (${r.triG09.detail})`);
  assert(r.triG09.detail.includes('corner4'), '41.1: G09 deve citar corner4 explicitamente');

  // 41.2 Planar quadrada: 1 canal bottomSlot 410 cm²
  assert.strictEqual(r.sqChannels.length, 1, '41.2: Planar square vented deve gerar 1 canal bottomSlot');
  assert.strictEqual(r.sqChannels[0].topology, 'bottomSlot', '41.2: topologia bottomSlot');
  assert(Math.abs(r.sqChannels[0].Sp_mm2 - 41000) <= 20, `41.2: fenda inferior 500×82mm = 41000 mm² (obtido ${r.sqChannels[0].Sp_mm2})`);
  assert.strictEqual(r.sqG09.pass, true, `41.2: G09 deve aprovar bottomSlot (${r.sqG09.detail})`);

  // 41.3 Planar selada: zero canais, G09 aprovado e sem REF no DXF
  assert.strictEqual(r.sealedChannels, 0, '41.3: Planar selada não pode ter canais ativos');
  assert.strictEqual(r.sealedG09.pass, true, '41.3: G09 selada deve aprovar sem exigir canal');
  assert(r.sealedG09.detail.includes('selada'), '41.3: G09 selada deve ter rótulo explícito');
  assert.strictEqual(r.sealedRefEntities2d, false, '41.3: DXF 2D selada sem entidades BF_PLANAR_VENT_REF');
  assert.strictEqual(r.sealedRefEntities3d, false, '41.3: DXF 3D selada sem entidades BF_PLANAR_VENT_REF');

  // 41.4 Rastreabilidade: boundaries existem no modelo e incluem os painéis físicos
  assert(r.triChannels.every(c => c.boundaryPartIds.length > 0), '41.4: canais devem referenciar painéis delimitadores');
  assert(r.triChannels.every(c => c.boundaryPartIds.includes('P_PLANAR_CHAMFER') && c.boundaryPartIds.includes('P_SIDES')), '41.4: corner4 delimitado por chanfro e laterais');
  assert(r.sqChannels[0].boundaryPartIds.includes('P_FRONT_BAFFLE') && r.sqChannels[0].boundaryPartIds.includes('P_BASE'), '41.4: bottomSlot delimitado por baffle recuado e piso');
  assert(r.triG08.pass === true, '41.4: fixture triangular sem obstrução (G08 aprovado)');

  // 41.5 Não-contaminação: canal não vira part; Planar Selada remove peças de boca ventilada (5 partes)
  assert.strictEqual(r.triParts, 6, '41.5: Planar ventilada deve ter 6 parts (sem sólido de canal)');
  assert.strictEqual(r.sealedParts, 5, '41.5: Planar selada deve ter 5 parts (sem divisória/chanfro de duto)');
  assert.strictEqual(r.sealedCutList, 5, '41.5: cutList da Planar selada deve ter 5 itens');
  assert.strictEqual(r.triChannelParts, 0, '41.5: canal nunca pode virar part (sólido de corte)');

  // 41.6 Teste negativo G09: Lv inválido, Sp corrompido e topologia×estilo devem reprovar
  assert.strictEqual(r.g09NegLv, false, '41.6: G09 deve reprovar Lv_mm <= t');
  assert.strictEqual(r.g09NegSp, false, '41.6: G09 deve reprovar Sp_total divergente do BuildPack');
  assert.strictEqual(r.g09NegTopo, false, '41.6: G09 deve reprovar topologia incompatível com estilo Planar');

  // 41.7 G08: obstrução do canal por travamento não-delimitador deve reprovar
  assert.strictEqual(r.g08NegObsPass, false, '41.7: G08 deve reprovar canal obstruído');
  assert(r.g08NegObsDetail.includes('CHANNEL_OBSTRUCTION'), `41.7: código CHANNEL_OBSTRUCTION (obtido ${r.g08NegObsDetail})`);

  // 41.8 DXF: entidades de referência na layer não-cortável (2D e 3D)
  assert.strictEqual(r.dxf2dHasRef, true, '41.8: DXF 2D Planar ventilada deve ter BF_PLANAR_VENT_REF nas entidades');
  assert.strictEqual(r.dxf3dHasRef, true, '41.8: DXF 3D Planar ventilada deve ter BF_PLANAR_VENT_REF nas entidades');

  // 41.9 BOM: ventilação Planar só como planar_vent, sem peça fictícia de corte
  assert(r.triBomKinds.every(k => k === 'planar_vent'), '41.9: portBom Planar só com kind planar_vent');
  assert(!r.triPieceNames.some(n => /Ventilação Traseira Planar/.test(n)), '41.9: nenhuma peça fictícia de duto em pieces');
  assert(r.reportHtml.includes('COMPUTATIONAL_VERIFIED') && r.reportHtml.includes('GEOMETRY_VERIFIED') && r.reportHtml.includes('EXPERIMENTALLY_VALIDATED'), '41.9: relatório deve declarar os 3 níveis de validação');
  assert(/EXPERIMENTALLY_VALIDATED:\s*PENDENTE/.test(r.reportHtml), '41.9: validação experimental deve constar PENDENTE');

  // 41.10 Regressão BR convencional: ducts físicos, zero canais, G09 por P_PORT
  assert(r.brDucts > 0, '41.10: BR convencional mantém ducts físicos');
  assert.strictEqual(r.brChannels, 0, '41.10: BR convencional não gera acousticChannels');
  assert.strictEqual(r.brG09.pass, true, '41.10: G09 BR aprovado');
  assert(r.brG09.detail.includes('P_PORT'), `41.10: G09 BR lista dutos P_PORT (${r.brG09.detail})`);

  // 41.11 Ajustes G08 (revisão ffee8217): constante nomeada, envelope dia/2 e clamp diagnosticável
  assert.strictEqual(r.obstructionMinAreaMm2, 25, '41.11: CHANNEL_OBSTRUCTION_MIN_AREA_MM2 deve ser a constante nomeada 25 mm²');
  assert.strictEqual(r.magnetDepthRange[0], 80, '41.11: piso do envelope do ímã deve ser 80 mm');
  assert.strictEqual(r.magnetDepthRange[1], 220, '41.11: teto do envelope do ímã deve ser 220 mm');
  assert(Array.isArray(r.triMagnetWarnings), '41.11: modelo triangular deve expor channelDiagnostics.magnetDepthWarnings (array)');
  assert.strictEqual(r.synthMagnetWarnings.length, 1, `41.11: driver dia=500 deve emitir exatamente 1 warning de clamp (obtido ${JSON.stringify(r.synthMagnetWarnings)})`);
  assert.strictEqual(r.synthMagnetWarnings[0].level, 'warning', '41.11: warning MAGNET_DEPTH_CLAMPED deve ter level warning');
  assert.strictEqual(r.synthMagnetWarnings[0].code, 'MAGNET_DEPTH_CLAMPED', '41.11: código deve ser MAGNET_DEPTH_CLAMPED');
  assert.strictEqual(r.synthMagnetWarnings[0].original_mm, 275, '41.11: original_mm = 1,1 × raio(250) = 275');
  assert.strictEqual(r.synthMagnetWarnings[0].clamped_mm, 220, '41.11: clamped_mm = teto 220');
  assert(r.reportHtmlClamped.includes('MAGNET_DEPTH_CLAMPED'), '41.11: relatório HTML deve refletir MAGNET_DEPTH_CLAMPED quando há clamp');
  assert(r.reportHtmlClamped.includes('envelope clampado'), '41.11: relatório deve declarar que a validação geométrica usou o envelope clampado');
  assert(!r.reportHtml.includes('MAGNET_DEPTH_CLAMPED'), '41.11: fixture triangular (15″) sem clamp não pode exibir o aviso');
});

// SUITE 42: Contrato de carga de presets — regressão do bug manualTune
// Origem: revisão externa DeepSeek (msg 38) sobre a Fase 5.0 — "adicionar um
// teste no Guardian que verifique que loadPreset produz a geometria completa
// esperada (type + Vb + Fb + dutos + QL)". O bug: o onchange do dropdown
// ({autoDesign:true}) desviava por applyDbDriver() e descartava a geometria
// declarada, carregando sealed/11,8 L no BFRD-01.
runSuite('42. Preset load contract (manualTune preserva type/Vb/Fb/dutos/QL)', () => {
  const { ctx: s42Ctx, elements: s42Els } = buildMockDom(indexHtml);
  const read = () => ({
    type: s42Els.get('boxType').value,
    vb: parseFloat(s42Els.get('vbInput').value),
    fb: parseFloat(s42Els.get('fbInput').value),
    ducts: parseFloat(s42Els.get('numDucts').value),
    dia: parseFloat(s42Els.get('ductDia').value),
    ql: parseFloat(s42Els.get('qlInput').value),
  });

  // 42.1 BFRD-01: geometria oficial pronta para fabricação (30 L @ 30.5 Hz, Slot Vertical 28.4×2.5 cm em L, HPF 26 Hz BW24, 460×284 mm)
  s42Els.get('driverPreset').value = 'bfrd01';
  vm.runInContext('loadPreset({ autoDesign: true })', s42Ctx);
  const b = read();
  assert.strictEqual(b.type, 'bass-reflex', `42.1: bfrd01 carregou type="${b.type}" (esperado bass-reflex)`);
  approx(b.vb, 30, 1e-9, '42.1: bfrd01 Vb (L)');
  approx(b.fb, 30.5, 1e-9, '42.1: bfrd01 Fb (Hz)');
  approx(b.ducts, 1, 1e-9, '42.1: bfrd01 nº de dutos');
  approx(b.ql, 7, 1e-9, '42.1: bfrd01 QL');
  assert.strictEqual(s42Els.get('portType').value, 'slot_wall', '42.1: bfrd01 portType deve ser slot_wall');
  approx(parseFloat(s42Els.get('slotW').value), 28.4, 1e-9, '42.1: bfrd01 slotW (cm)');
  approx(parseFloat(s42Els.get('slotH').value), 2.5, 1e-9, '42.1: bfrd01 slotH (cm)');
  assert.strictEqual(s42Els.get('wlSlotOrient').value, 'vertical', '42.1: bfrd01 slotOrient deve ser vertical');
  assert.strictEqual(s42Els.get('wlPortRouting').value, 'l_bend', '42.1: bfrd01 portRouting deve ser l_bend');
  approx(parseFloat(s42Els.get('hpfCutoff').value), 26, 1e-9, '42.1: bfrd01 HPF (Hz)');
  assert.strictEqual(vm.runInContext('lastBuildPack.acoustics.hpfEnabled', s42Ctx), true, '42.1: bfrd01 HPF deve iniciar ativo');
  approx(parseFloat(s42Els.get('wlWidthA').value), 460, 1e-9, '42.1: bfrd01 largura interna A (mm)');
  approx(parseFloat(s42Els.get('wlHeightB').value), 284, 1e-9, '42.1: bfrd01 altura interna B (mm)');
  const bfrdBootGate = vm.runInContext(`(() => ({
    valid: !!(lastBuildPack && lastBuildPack.validation && lastBuildPack.validation.valid),
    issues: ((lastBuildPack && lastBuildPack.validation && lastBuildPack.validation.issues) || []).filter(i => i.level !== 'ok'),
    pgsFails: ((lastBuildPack && lastBuildPack.geometry && lastBuildPack.geometry.validation) || []).filter(x => !x.pass),
    physCrits: evaluatePhysicalConstraints(currentCurves, 10, 1000).filter(x => x.severity === 'critical')
  }))()`, s42Ctx);
  assert.strictEqual(bfrdBootGate.valid, true, '42.1: bfrd01 no boot deve passar no portão CAD (valid=true)');
  assert.strictEqual(bfrdBootGate.issues.length, 0, `42.1: bfrd01 no boot deve ter 0 issues CAD (obtido ${JSON.stringify(bfrdBootGate.issues)})`);
  assert.strictEqual(bfrdBootGate.pgsFails.length, 0, `42.1: bfrd01 no boot deve ter 0 falhas PGS (obtido ${JSON.stringify(bfrdBootGate.pgsFails)})`);
  assert.strictEqual(bfrdBootGate.physCrits.length, 0, `42.1: bfrd01 no boot deve ter 0 críticos físicos (obtido ${JSON.stringify(bfrdBootGate.physCrits)})`);

  // 42.2 jbl_opt_c: mesmo caminho latente do bug (manualTune)
  s42Els.get('driverPreset').value = 'jbl_opt_c';
  vm.runInContext('loadPreset({ autoDesign: true })', s42Ctx);
  const j = read();
  assert.strictEqual(j.type, 'bass-reflex', `42.2: jbl_opt_c carregou type="${j.type}"`);
  approx(j.vb, 85, 1e-9, '42.2: jbl_opt_c Vb (L)');
  approx(j.fb, 48, 1e-9, '42.2: jbl_opt_c Fb (Hz)');
  approx(j.ducts, 3, 1e-9, '42.2: jbl_opt_c nº de dutos');
  approx(j.dia, 3.937, 1e-9, '42.2: jbl_opt_c Ø duto (in)');
  approx(j.ql, 7, 1e-9, '42.2: jbl_opt_c QL');

  // 42.3 Presets SEM manualTune mantêm o caminho Auto-Design (regressão inversa:
  // a guarda não pode desviar todos os presets). Devem carregar e gerar pack válido.
  for (const preset of ['dayton', 'jbl', 'oversound']) {
    s42Els.get('driverPreset').value = preset;
    vm.runInContext('loadPreset({ autoDesign: true })', s42Ctx);
    const pk = vm.runInContext('lastBuildPack', s42Ctx);
    assert(pk && pk.validation && pk.validation.valid === true,
      `42.3: preset ${preset} não produziu pack válido (${pk && pk.validation ? JSON.stringify(pk.validation.issues) : 'sem pack'})`);
  }

  // 42.4 Lote 0 (P0): nenhum preset de referência (BFRD-01 + 6 topologias) pode
  // sofrer mutação silenciosa de #tsPe pelo Auto-Design, troca de topologia ou recálculo.
  const refSuite = [
    ['bfrd01',      'bass-reflex', 300],
    ['ref_freeair',     'free-air',    200],
    ['ref_sealed',      'sealed',      400],
    ['ref_sealed_trap', 'sealed',      600],
    ['ref_br',          'bass-reflex', 1600],
    ['ref_br_slot',     'bass-reflex', 1100],
    ['ref_br_tri',      'bass-reflex', 1600],
    ['ref_bp4',         'bp4',         800],
    ['ref_bp6',         'bp6',         1700],
    ['ref_planar',      'planar',      1800],
    ['ref_planar_tri',  'planar',      1800],
  ];
  for (const [key, expectedTopo, expectedPe] of refSuite) {
    s42Els.get('driverPreset').value = key;
    vm.runInContext('loadPreset({ autoDesign: true })', s42Ctx);
    if (key !== 'bfrd01') {
      vm.runInContext("runAutoDesignForCurrentState('profile', { enableHpfIfNeeded: true })", s42Ctx);
    }
    const tsPeVal = Number(s42Els.get('tsPe').value);
    const metaPeVal = vm.runInContext('currentCurves.meta.Pe', s42Ctx);
    const boxTypeVal = vm.runInContext('currentCurves.meta.boxType', s42Ctx);
    const pk = vm.runInContext('lastBuildPack', s42Ctx);
    assert.strictEqual(boxTypeVal, expectedTopo, `42.4: ${key} deve abrir topologia "${expectedTopo}"`);
    assert.strictEqual(tsPeVal, expectedPe, `42.4: ${key} não pode mutar #tsPe (esperado ${expectedPe}W, obtido ${tsPeVal}W)`);
    assert.strictEqual(metaPeVal, expectedPe, `42.4: ${key} meta.Pe deve preservar ${expectedPe}W (obtido ${metaPeVal}W)`);
    assert(pk && pk.validation && pk.validation.valid === true,
      `42.4: ${key} deve gerar pack válido (${pk && pk.validation ? JSON.stringify(pk.validation.issues) : 'sem pack'})`);
  }

  // 42.5 Lote 1 & 2 (P0/P1): jωLe na corrente motriz Uc (03b), Planar Selada
  // invariante a fbInput oculto, e passivityOk validando Re(Z) >= 0.
  const leCheck = vm.runInContext(`(() => {
    const _dp = document.getElementById('driverPreset');
    const _le = document.getElementById('tsLe');
    const _prm = document.getElementById('wlPlanarRearMode');
    const _fb = document.getElementById('fbInput');
    _dp.value = 'bfrd01';
    loadPreset({ autoDesign: true });
    selectTopology('bp6');
    _le.value = '0';
    recalculate();
    const g8Le0 = interpolateSeriesAtFreq(currentCurves.frequencies, currentCurves.G8_ConeExcursion, 1000);
    _le.value = '2.0';
    recalculate();
    const g8Le2 = interpolateSeriesAtFreq(currentCurves.frequencies, currentCurves.G8_ConeExcursion, 1000);
    const minZRe = currentCurves.meta.minZRe;
    const passOk = currentCurves.meta.passivityOk;
    selectTopology('planar');
    _prm.value = 'sealed';
    _fb.value = '30';
    recalculate();
    const z30 = interpolateSeriesAtFreq(currentCurves.frequencies, currentCurves.G11_InBoxZ, 50);
    _fb.value = '90';
    recalculate();
    const z90 = interpolateSeriesAtFreq(currentCurves.frequencies, currentCurves.G11_InBoxZ, 50);
    return { g8Le0, g8Le2, minZRe, passOk, z30, z90 };
  })()`, s42Ctx);
  assert(leCheck.g8Le2 < leCheck.g8Le0 * 0.90, `42.5: jωLe deve atenuar Uc/excursão em 1 kHz (Le=0: ${leCheck.g8Le0.toFixed(4)}, Le=2mH: ${leCheck.g8Le2.toFixed(4)})`);
  assert(leCheck.passOk === true && leCheck.minZRe >= 0, `42.5: passivityOk deve validar minZRe >= 0 (minZRe=${leCheck.minZRe})`);
  approx(leCheck.z30, leCheck.z90, 1e-9, '42.5: Planar Selada deve ser invariante ao fbInput oculto');

  // 42.6 Hotfix v1.0.1 — Duto Régua W <= A_interno + Dossiê HTML (Gabarito Local, Painel Traseiro F×B, Sem Duplicação & Selo Crítico)
  s42Els.get('driverPreset').value = 'bfrd01';
  vm.runInContext("loadPreset(); selectTopology('bass-reflex');", s42Ctx);
  s42Els.get('portType').value = 'slot_wall';
  s42Els.get('wlSlotOrient').value = 'horizontal';
  s42Els.get('vbInput').value = '26';
  s42Els.get('fbInput').value = '31.03';
  s42Els.get('wlWidthA').value = '285';
  s42Els.get('wlHeightB').value = '332';
  s42Els.get('slotW').value = '36.8';
  s42Els.get('slotH').value = '1.5';
  vm.runInContext('recalculate(); updateWoodlock();', s42Ctx);
  const badWPack = vm.runInContext('lastBuildPack', s42Ctx);
  assert(
    badWPack.validation.issues.some(i => i.code === 'PORT_W_EXCEEDS_INTERNAL_WIDTH' && i.level === 'critical'),
    '42.6: slotW > A_interno deve emitir erro crítico bloqueante PORT_W_EXCEEDS_INTERNAL_WIDTH'
  );
  vm.runInContext("autofixWoodlockGeometry('s42_slot_w'); updateWoodlock();", s42Ctx);
  const fixedWPack = vm.runInContext('lastBuildPack', s42Ctx);
  assert(
    !fixedWPack.validation.issues.some(i => i.code === 'PORT_W_EXCEEDS_INTERNAL_WIDTH'),
    '42.6: autofixWoodlockGeometry deve sincronizar slotW ao vão interno real sem PORT_W_EXCEEDS_INTERNAL_WIDTH'
  );
  const fixedSlotWmm = parseFloat(s42Els.get('slotW').value) * 10.0;
  assert(fixedSlotWmm <= fixedWPack.dimensions.A + 0.5, `42.6: slotW (${fixedSlotWmm}) deve ser <= A (${fixedWPack.dimensions.A})`);
  const rearPiece = (fixedWPack.pieces || []).find(p => p.orient === 'TRÁS');
  assert(rearPiece && !String(rearPiece.note || '').includes('(F × E)'), '42.6: Painel Traseiro não deve afirmar (F × E) quando altura é B');
  s42Els.get('elWiringResult').innerHTML = '<div>Carga OK</div>';
  s42Els.get('elCableResult').innerHTML = '<div>✕ Ampacidade excedida (risco de incêndio): 155 A &gt; 96 A</div>';
  s42Els.get('elDspResult').innerHTML = '<div>✕ Sobrecarga elétrica: 1600 W &gt; 2× 300 W</div>';
  const htmlRes = vm.runInContext('generateBuildPackHtml()', s42Ctx);
  assert(htmlRes && htmlRes.ok && typeof htmlRes.html === 'string', '42.6: generateBuildPackHtml deve gerar HTML válido');
  assert(!htmlRes.html.includes('Perfil Automotivo (Automotivo)'), '42.6: Seção 6 não deve duplicar Perfil Automotivo (Automotivo)');
  assert(htmlRes.html.includes('Centro X Peça') && htmlRes.html.includes('Centro Y Peça'), '42.6: Seção 5 deve incluir colunas Centro X/Y Peça');
  assert(htmlRes.html.includes('[ATENÇÃO — ERROS CRÍTICOS ATIVOS NO PROJETO]'), '42.6: Seção 8 deve propagar erro crítico elétrico para banner .crit-box');

  // 42.7: Planificação 2D (Cut-Plan) e Seção 5 usam coordenadas locais da peça cortada via resolveCutPieceHoleLocal
  s42Els.get('boxType').value = 'bass-reflex';
  vm.runInContext('setTuningMode(false);', s42Ctx);
  s42Els.get('vbInput').value = '30';
  s42Els.get('fbInput').value = '30.5';
  s42Els.get('portType').value = 'slot_wall';
  s42Els.get('slotW').value = '28';
  s42Els.get('slotH').value = '2.5';
  s42Els.get('wlSlotOrient').value = 'horizontal';
  s42Els.get('wlPortRouting').value = 'l_bend';
  s42Els.get('wlWidthA').value = '284';
  s42Els.get('wlHeightB').value = '324';
  s42Els.get('wlThickness').value = '18';
  vm.runInContext('recalculate(); updateWoodlock();', s42Ctx);

  const cutHCheck = vm.runInContext(`(() => {
    const p = lastBuildPack;
    const fp = (p.pieces || []).find(x => x.orient === 'FRENTE');
    const drv = (p.baffleHoles || []).find(h => h.kind === 'driver');
    const prt = (p.baffleHoles || []).find(h => h.kind === 'port');
    const locDrv = resolveCutPieceHoleLocal(p, fp, drv);
    const locPrt = resolveCutPieceHoleLocal(p, fp, prt);
    const arcCalls = [];
    const slotRects = [];
    let inClip = false;
    const spyCtx = {
      clearRect(){}, fillRect(x,y,w,h){ if (inClip) slotRects.push([x,y,w,h]); },
      strokeRect(){}, beginPath(){}, rect(){}, clip(){ inClip = true; },
      save(){}, restore(){ inClip = false; },
      arc(cx,cy,r){ if (inClip) arcCalls.push({cx,cy,r}); }, fill(){}, stroke(){}, fillText(){}, setLineDash(){}
    };
    const spyCanvas = { width: 500, height: 290, clientWidth: 500, clientHeight: 290, style: {}, getContext: () => spyCtx };
    drawWoodlockCutPlan2D(p, spyCanvas);
    const htmlOut = buildPackHtmlString(p, [], '', '', '');
    return { fp, locDrv, locPrt, arcCalls, slotRects, htmlOut };
  })()`, s42Ctx);

  assert(cutHCheck.fp && Math.abs(cutHCheck.fp.w - 284) < 0.5 && Math.abs(cutHCheck.fp.h - 281) < 0.5, '42.7: Painel Frontal Reduzido deve medir 284×281 mm');
  assert(cutHCheck.locDrv.inPiece === true && Math.abs(cutHCheck.locDrv.x - 142.0) < 0.2 && Math.abs(cutHCheck.locDrv.y - 140.5) < 0.2,
    `42.7: Driver deve ficar centralizado no Painel Reduzido (142.0×140.5 mm), obtido (${cutHCheck.locDrv.x}, ${cutHCheck.locDrv.y})`);
  assert(cutHCheck.locPrt.inPiece === false && cutHCheck.locPrt.outside === true, '42.7: Slot horizontal externo ao Painel Reduzido deve marcar outside=true');
  assert.strictEqual(cutHCheck.arcCalls.length, 1, '42.7: Cut-Plan 2D deve desenhar exatamente 1 círculo (driver) no Painel Frontal Reduzido');
  assert.strictEqual(cutHCheck.slotRects.length, 0, '42.7: Cut-Plan 2D não deve desenhar retângulo de slot dentro do Painel Frontal Reduzido');
  assert(cutHCheck.htmlOut.includes('142.0 mm') && cutHCheck.htmlOut.includes('140.5 mm') && cutHCheck.htmlOut.includes('Abertura no gabinete'),
    '42.7: Seção 5 do dossiê HTML deve exibir 142.0 / 140.5 mm para driver e Abertura no gabinete para slot');

  // 42.7b: Slot vertical embutido (slotOrient='vertical')
  s42Els.get('wlSlotOrient').value = 'vertical';
  s42Els.get('wlWidthA').value = '460';
  s42Els.get('wlHeightB').value = '280';
  vm.runInContext('recalculate(); updateWoodlock();', s42Ctx);
  const cutVCheck = vm.runInContext(`(() => {
    const p = lastBuildPack;
    const fp = (p.pieces || []).find(x => x.orient === 'FRENTE');
    const drv = (p.baffleHoles || []).find(h => h.kind === 'driver');
    const prt = (p.baffleHoles || []).find(h => h.kind === 'port');
    return { fp, locDrv: resolveCutPieceHoleLocal(p, fp, drv), locPrt: resolveCutPieceHoleLocal(p, fp, prt) };
  })()`, s42Ctx);
  assert(cutVCheck.locDrv.inPiece === true && Math.abs(cutVCheck.locDrv.x - cutVCheck.fp.w / 2) < 0.5 && Math.abs(cutVCheck.locDrv.y - cutVCheck.fp.h / 2) < 0.5,
    '42.7b: Slot vertical deve centralizar furo do driver na peça reduzida C4×B');
  assert(cutVCheck.locPrt.inPiece === false, '42.7b: Slot vertical externo à peça reduzida deve ter inPiece=false');

  // 42.7c: Planar square (Baffle Planar Recuado)
  s42Els.get('wlPlanarStyle').value = 'square';
  vm.runInContext("selectTopology('planar'); setTuningMode(true); recalculate(); updateWoodlock();", s42Ctx);
  const cutPlanarCheck = vm.runInContext(`(() => {
    const p = lastBuildPack;
    const fp = (p.pieces || []).find(x => x.orient === 'FRENTE');
    const drv = (p.baffleHoles || []).find(h => h.kind === 'driver');
    return { fp, locDrv: resolveCutPieceHoleLocal(p, fp, drv) };
  })()`, s42Ctx);
  assert(cutPlanarCheck.locDrv.inPiece === true && Math.abs(cutPlanarCheck.locDrv.x - cutPlanarCheck.fp.w / 2) < 0.5 && Math.abs(cutPlanarCheck.locDrv.y - cutPlanarCheck.fp.h / 2) < 0.5,
    '42.7c: Baffle Planar Recuado deve centralizar furo do driver na peça A×C4');

  // 42.7d: Selada (baffle F×B apoiado entre base e tampo: x=xExt=w/2, y=yInt=h/2)
  vm.runInContext("selectTopology('sealed'); recalculate(); updateWoodlock();", s42Ctx);
  const cutSealedCheck = vm.runInContext(`(() => {
    const p = lastBuildPack;
    const fp = (p.pieces || []).find(x => x.orient === 'FRENTE');
    const drv = (p.baffleHoles || []).find(h => h.kind === 'driver');
    return { fp, drv, locDrv: resolveCutPieceHoleLocal(p, fp, drv) };
  })()`, s42Ctx);
  assert(cutSealedCheck.locDrv.inPiece === true && Math.abs(cutSealedCheck.locDrv.x - cutSealedCheck.fp.w / 2) < 0.1 && Math.abs(cutSealedCheck.locDrv.y - cutSealedCheck.fp.h / 2) < 0.1,
    '42.7d: Caixa Selada (baffle F×B) deve centralizar locDrv em w/2 × h/2 da peça cortada');

  // 42.8: Duto em L com área constante (canal traseiro === slotH), nota esquerda coerente e zero críticos elétricos no boot BFRD-01
  s42Els.get('driverPreset').value = 'bfrd01';
  s42Els.get('elPwrGauge').value = '21';
  vm.runInContext('loadPreset({ autoDesign: true })', s42Ctx);
  const v104Check = vm.runInContext(`(() => {
    const p = lastBuildPack;
    const rp = p.acoustics.portRoutePlan;
    const p1 = (p.geometry.parts || []).find(x => x.id === 'P_PORT_1');
    const p2 = (p.geometry.parts || []).find(x => x.id === 'P_PORT_2');
    const fp = (p.pieces || []).find(x => x.orient === 'FRENTE');
    const prt = (p.baffleHoles || []).find(h => h.kind === 'port');
    const htmlOut = buildPackHtmlString(p, [], '', '', '');
    return { rp, p1, p2, fpNote: fp ? fp.note : '', prtX: prt ? prt.xExt : 0, F: p.dimensions.F_ext, t: p.dimensions.t, htmlOut };
  })()`, s42Ctx);
  approx(v104Check.rp.clearBackMm, 25, 0.1, '42.8: canal traseiro do Duto em L deve igualar exatamente slotH = 25 mm');
  approx(v104Check.p2.origin[2] - v104Check.t, 25, 0.2, '42.8: P_PORT_2 em Z deve deixar exatamente 25 mm até a parede traseira');
  assert(Math.abs(v104Check.p1.origin[2] - v104Check.p2.origin[2]) < 0.5 && v104Check.p2.origin[0] >= v104Check.p1.origin[0] + v104Check.p1.size[0] - 0.1,
    `42.8: P_PORT_1 (Z=${v104Check.p1.origin[2]}) e P_PORT_2 (Z=${v104Check.p2.origin[2]}, X=${v104Check.p2.origin[0]}) devem alinhar na quina traseira sem sobreposição`);
  assert(v104Check.prtX < v104Check.F / 2 && v104Check.fpNote.includes('à esquerda') && !v104Check.fpNote.includes('à direita'),
    `42.8: Baffle reduzido vertical deve indicar boca à esquerda (nota: ${v104Check.fpNote})`);
  assert(!v104Check.htmlOut.includes('[ATENÇÃO — ERROS CRÍTICOS ATIVOS NO PROJETO]'),
    '42.8: Boot oficial BFRD-01 não deve gerar banner de erros críticos elétricos');

  // 42.9: Bloqueio de duto triângulo em BP4/BP6, nomenclatura Full Trap (4 triângulos em BR) e Planar Selada sem dutos/chanfros
  for (const bpTopo of ['bp4', 'bp6']) {
    vm.runInContext(`selectTopology('${bpTopo}');`, s42Ctx);
    s42Els.get('portType').value = 'triangle';
    vm.runInContext('recalculate();', s42Ctx);
    assert.strictEqual(s42Els.get('portType').value, 'round', `42.9: ${bpTopo} deve bloquear/reverter portType='triangle' para 'round'`);
    const triOpt = (s42Els.get('portType').options || []).find(o => o.value === 'triangle');
    if (triOpt) assert.strictEqual(triOpt.disabled, true, `42.9: ${bpTopo} deve desabilitar opção triangle`);
  }

  vm.runInContext("selectTopology('bass-reflex');", s42Ctx);
  s42Els.get('portType').value = 'triangle';
  s42Els.get('triCount').value = '4';
  s42Els.get('triA').value = '10';
  s42Els.get('triB').value = '10';
  vm.runInContext('recalculate(); updateWoodlock();', s42Ctx);
  const fullTrapCheck = vm.runInContext(`(() => {
    const p = lastBuildPack;
    return {
      isFullTrap: p.acoustics.isFullTrap,
      portName: ((p.pieces || []).find(x => x.kind === 'port') || {}).name || '',
      htmlOut: buildPackHtmlString(p, [], '', '', '')
    };
  })()`, s42Ctx);
  assert.strictEqual(fullTrapCheck.isFullTrap, true, '42.9: BR com 4 triângulos deve marcar isFullTrap=true');
  assert(fullTrapCheck.portName.includes('Full Trap'), `42.9: BOM deve nomear Full Trap (obtido: ${fullTrapCheck.portName})`);
  assert(fullTrapCheck.htmlOut.includes('FULL TRAP'), '42.9: Dossiê HTML deve exibir FULL TRAP');

  for (const plStyle of ['square', 'triangle']) {
    s42Els.get('wlPlanarStyle').value = plStyle;
    s42Els.get('wlPlanarRearMode').value = 'sealed';
    vm.runInContext("selectTopology('planar'); recalculate(); updateWoodlock();", s42Ctx);
    const plSealedCheck = vm.runInContext(`(() => {
      const p = lastBuildPack;
      const fp = (p.pieces || []).find(x => x.orient === 'FRENTE');
      return {
        portPieces: (p.pieces || []).filter(x => x.kind === 'port').length,
        divMouthPieces: (p.pieces || []).filter(x => x.orient === 'PLANAR_DIV' || x.orient === 'PLANAR_TRI').length,
        ducts: (p.geometry.ducts || []).length,
        channels: (p.geometry.acousticChannels || []).length,
        portHoles: (p.baffleHoles || []).filter(h => h.kind === 'port').length,
        fpH: fp ? fp.h : 0,
        B: p.dimensions.B,
        Z_leg: p.acoustics.planarGeom ? p.acoustics.planarGeom.Z_leg : -1,
        g08: (p.geometry.validation || []).find(c => c.code === 'G08')?.pass,
        g09: (p.geometry.validation || []).find(c => c.code === 'G09')?.pass
      };
    })()`, s42Ctx);
    assert.strictEqual(plSealedCheck.portPieces, 0, `42.9: Planar Selada (${plStyle}) não pode ter peças de duto`);
    assert.strictEqual(plSealedCheck.divMouthPieces, 0, `42.9: Planar Selada (${plStyle}) não pode ter divisórias de boca ventilada`);
    assert.strictEqual(plSealedCheck.ducts, 0, `42.9: Planar Selada (${plStyle}) não pode ter dutos 3D`);
    assert.strictEqual(plSealedCheck.channels, 0, `42.9: Planar Selada (${plStyle}) não pode ter canais acústicos`);
    assert.strictEqual(plSealedCheck.portHoles, 0, `42.9: Planar Selada (${plStyle}) não pode ter furos de duto`);
    assert(Math.abs(plSealedCheck.fpH - plSealedCheck.B) < 0.5, `42.9: Planar Selada (${plStyle}) deve ter baffle completo A×B (${plSealedCheck.fpH} vs ${plSealedCheck.B})`);
    if (plStyle === 'triangle') assert.strictEqual(plSealedCheck.Z_leg, 0, '42.9: Planar Selada (triangle) deve ter Z_leg=0 (sem chanfros)');
    assert.strictEqual(plSealedCheck.g08, true, `42.9: Planar Selada (${plStyle}) G08 deve passar`);
    assert.strictEqual(plSealedCheck.g09, true, `42.9: Planar Selada (${plStyle}) G09 deve passar`);
  }

  // 42.10: Lote CAD-A (P0) — Trapézio D_bot, BP BM=B+t & RF/R sem sobrepor F2, BP 2SUB paridade furos×BOM, 2SUB CENTER_DIV e isShellPartId
  // 1) Trapézio Selada: LADO ESQ/DIR e CENTER_DIV usam D_bot como blank de corte
  s42Els.get('driverPreset').value = 'oversound';
  vm.runInContext('loadPreset({ autoDesign: true });', s42Ctx);
  s42Els.get('wlShape').value = 'trapezoidal';
  s42Els.get('wlAngle').value = '15';
  s42Els.get('simNumDrivers').value = '2';
  vm.runInContext("selectTopology('sealed'); recalculate(); updateWoodlock();", s42Ctx);
  const trapP0 = vm.runInContext(`(() => {
    const p = lastBuildPack;
    const sides = (p.pieces || []).find(x => x.orient === 'LADO ESQ/DIR');
    const cdiv = (p.pieces || []).find(x => x.orient === 'CENTER_DIV');
    return { sidesH: sides.h, cdivH: cdiv.h, C: p.dimensions.C_top, D: p.dimensions.D_bot };
  })()`, s42Ctx);
  assert(trapP0.D > trapP0.C + 10, '42.10: Trapézio deve ter D_bot > C_top');
  assert(Math.abs(trapP0.sidesH - trapP0.D) < 0.5 && Math.abs(trapP0.cdivH - trapP0.D) < 0.5,
    `42.10: Trapézio blank deve usar D_bot (${trapP0.D}), obtido sides=${trapP0.sidesH}, cdiv=${trapP0.cdivH}`);

  // 2) BP4 1SUB & BP6 2SUB duto quadrado de topo: LADO ESQ/DIR w = B + t e P_PORT_1 não invade F2
  s42Els.get('wlShape').value = 'rectangular';
  s42Els.get('simNumDrivers').value = '1';
  s42Els.get('portType').value = 'slot_wall';
  s42Els.get('slotH').value = '5';
  vm.runInContext("selectTopology('bp4'); recalculate(); updateWoodlock();", s42Ctx);
  const bp4SlotP0 = vm.runInContext(`(() => {
    const p = lastBuildPack;
    const sides = (p.pieces || []).find(x => x.orient === 'LADO ESQ/DIR');
    const p1 = (p.geometry.parts || []).find(x => x.id === 'P_PORT_1');
    return { sidesW: sides.w, B: p.dimensions.B, t: p.dimensions.t, E: p.dimensions.E_ext, p1TopY: p1.origin[1] + p1.size[1] };
  })()`, s42Ctx);
  approx(bp4SlotP0.sidesW, bp4SlotP0.B + bp4SlotP0.t, 0.2, '42.10: BP4 1SUB duto quadrado deve cortar lateral estendida BM = B + t');
  assert(bp4SlotP0.p1TopY <= bp4SlotP0.E - bp4SlotP0.t + 0.2,
    `42.10: P_PORT_1 (${bp4SlotP0.p1TopY}) não deve invadir P_TOP (${bp4SlotP0.E - bp4SlotP0.t})`);

  // 3) BP6 2SUB duto redondo: furos VF === BOM qty e furos VR === BOM qty
  s42Els.get('simNumDrivers').value = '2';
  s42Els.get('portType').value = 'round';
  s42Els.get('numDucts').value = '2';
  s42Els.get('numDuctsVr').value = '1';
  vm.runInContext("selectTopology('bp6'); recalculate(); updateWoodlock();", s42Ctx);
  const bp6RoundP0 = vm.runInContext(`(() => {
    const p = lastBuildPack;
    const vfHoles = (p.baffleHoles || []).filter(h => h.panel === 'topo' && /VF/i.test(h.label)).length;
    const vrHoles = (p.baffleHoles || []).filter(h => h.panel === 'topo' && /VR/i.test(h.label)).length;
    const vfBom = ((p.pieces || []).find(x => x.orient === 'DUTO') || {}).qty || 0;
    const vrBom = ((p.pieces || []).find(x => x.orient === 'DUTO VR') || {}).qty || 0;
    return { vfHoles, vrHoles, vfBom, vrBom };
  })()`, s42Ctx);
  assert.strictEqual(bp6RoundP0.vfHoles, bp6RoundP0.vfBom, `42.10: BP6 2SUB VF furos (${bp6RoundP0.vfHoles}) === BOM (${bp6RoundP0.vfBom})`);
  assert.strictEqual(bp6RoundP0.vrHoles, bp6RoundP0.vrBom, `42.10: BP6 2SUB VR furos (${bp6RoundP0.vrHoles}) === BOM (${bp6RoundP0.vrBom})`);
  assert(bp6RoundP0.vrBom >= 2 && bp6RoundP0.vrBom % 2 === 0, '42.10: BP6 2SUB VR deve ter qty par >= 2');

  // 4) 2SUB Dutada Vertical tem CENTER_DIV, 2SUB Dutada Horizontal P_CENTER_DIV 3D = D_ext - t, Planar 2SUB CENTER_DIV BOM >= CG + t
  s42Els.get('portType').value = 'slot_wall';
  s42Els.get('wlSlotOrient').value = 'vertical';
  vm.runInContext("selectTopology('bass-reflex'); recalculate(); updateWoodlock();", s42Ctx);
  assert(vm.runInContext("(lastBuildPack.geometry.parts || []).some(x => x.id === 'P_CENTER_DIV')", s42Ctx),
    '42.10: Dutada 2SUB Vertical deve gerar P_CENTER_DIV');
  s42Els.get('wlSlotOrient').value = 'horizontal';
  vm.runInContext("recalculate(); updateWoodlock();", s42Ctx);
  const brHorizDiv = vm.runInContext("(() => { const p = lastBuildPack; const d = p.geometry.parts.find(x => x.id === 'P_CENTER_DIV'); return { dz: d.size[2], D_ext: p.dimensions.D_ext_bot, t: p.dimensions.t }; })()", s42Ctx);
  approx(brHorizDiv.dz, brHorizDiv.D_ext - brHorizDiv.t, 0.2, '42.10: Dutada 2SUB Horizontal P_CENTER_DIV 3D deve estender até D_ext - t');
  s42Els.get('wlPlanarRearMode').value = 'vented';
  vm.runInContext("selectTopology('planar'); recalculate(); updateWoodlock();", s42Ctx);
  const pl2Div = vm.runInContext("(() => { const p = lastBuildPack; const c = p.pieces.find(x => x.orient === 'CENTER_DIV'); return { h: c.h, CG: p.acoustics.planarGeom.CG, t: p.dimensions.t }; })()", s42Ctx);
  assert(pl2Div.h >= pl2Div.CG + pl2Div.t - 0.5, `42.10: Planar 2SUB CENTER_DIV BOM (${pl2Div.h}) deve incluir recuoG + t (>= ${pl2Div.CG + pl2Div.t})`);

  // 5) isShellPartId usa P_BASE e P_REAR (sem P_BOTTOM/P_BACK)
  const pgsSrc = fs.readFileSync(path.join(ROOT, 'src', 'sim', '06e-cad-views-2d-3d.js'), 'utf8');
  assert(pgsSrc.includes("pid === 'P_BASE' || pid === 'P_REAR'") && !pgsSrc.includes("'P_BOTTOM'") && !pgsSrc.includes("'P_BACK'"),
    '42.10: isShellPartId deve usar P_BASE e P_REAR');

  // 42.11: Lote CAD-B (P1) & CAD-C (P2) — Bracing 6-Eixos, Trapézio, L-Bend 2SUB, Free-Air & Cut-Plan
  s42Els.get('wlBraceCross').checked = true;
  s42Els.get('wlBraceBaffle').checked = true;
  s42Els.get('wlShape').value = 'trapezoidal';
  s42Els.get('wlAngle').value = '15';
  s42Els.get('simNumDrivers').value = '1';
  vm.runInContext("selectTopology('planar'); recalculate(); updateWoodlock();", s42Ctx);
  const bracePlanarTrap = vm.runInContext(`(() => {
    const p = lastBuildPack;
    const cross = p.geometry.parts.find(x => x.id === 'P_BRACE_CROSS');
    const baf = p.geometry.parts.find(x => x.id === 'P_BRACE_BAFFLE');
    return { crossDz: cross.size[2], crossTrap: !!cross.trapezoid, D: p.dimensions.D_bot, bafDy: baf.size[1], B: p.dimensions.B };
  })()`, s42Ctx);
  assert(bracePlanarTrap.crossDz <= bracePlanarTrap.D + 0.5,
    `42.11: P_BRACE_CROSS na Planar (${bracePlanarTrap.crossDz}) não pode invadir boca G além de D (${bracePlanarTrap.D})`);
  assert.strictEqual(bracePlanarTrap.crossTrap, true, '42.11: P_BRACE_CROSS em Trapézio deve carregar metadado trapezoid');
  approx(bracePlanarTrap.bafDy, bracePlanarTrap.B, 0.2, '42.11: P_BRACE_BAFFLE deve ser vertical (size[1] === B)');
  s42Els.get('wlBraceCross').checked = false;
  s42Els.get('wlBraceBaffle').checked = false;

  // 2SUB Dutada Horizontal com l_bend deve gerar DUTO_L2 qty=2 na BOM
  s42Els.get('wlShape').value = 'rectangular';
  s42Els.get('simNumDrivers').value = '2';
  vm.runInContext("selectTopology('bass-reflex'); isAutoTune = false;", s42Ctx);
  s42Els.get('vbInput').value = '180';
  s42Els.get('fbInput').value = '28';
  s42Els.get('portType').value = 'slot_wall';
  s42Els.get('wlSlotOrient').value = 'horizontal';
  s42Els.get('wlPortRouting').value = 'l_bend';
  s42Els.get('slotW').value = '48';
  s42Els.get('slotH').value = '8';
  vm.runInContext("recalculate(); updateWoodlock();", s42Ctx);
  const lBend2Sub = vm.runInContext(`(() => {
    const p = lastBuildPack;
    return p.pieces.find(x => x.orient === 'DUTO_L2') || null;
  })()`, s42Ctx);
  assert(lBend2Sub && lBend2Sub.qty === 2, `42.11: Dutada 2SUB Horizontal em L deve gerar DUTO_L2 qty=2 (obtido ${JSON.stringify(lBend2Sub)})`);

  // Divisória trapezoidal BP compensa D_bot - C_top em resolveCutPieceHoleLocal
  s42Els.get('wlShape').value = 'trapezoidal';
  s42Els.get('wlAngle').value = '15';
  s42Els.get('simNumDrivers').value = '1';
  s42Els.get('portType').value = 'round';
  vm.runInContext("selectTopology('bp4'); recalculate(); updateWoodlock();", s42Ctx);
  const trapDivHole = vm.runInContext(`(() => {
    const p = lastBuildPack;
    const div = p.pieces.find(x => x.orient === 'DIVISÓRIA');
    const drv = p.baffleHoles.find(h => h.kind === 'driver');
    return { loc: resolveCutPieceHoleLocal(p, div, drv), xInt: drv.xInt, shift: p.dimensions.D_bot - p.dimensions.C_top };
  })()`, s42Ctx);
  assert(trapDivHole.shift > 5, '42.11: Trapézio BP4 deve ter D_bot - C_top > 5 mm');
  approx(trapDivHole.loc.y, trapDivHole.xInt + trapDivHole.shift, 0.2, '42.11: resolveCutPieceHoleLocal deve deslocar furo da divisória trapezoidal por D_bot - C_top');

  // Tamanho modular de 06, 06e e 06b abaixo do teto de 107.520 B
  assert(fs.statSync(path.join(ROOT, 'src', 'sim', '06-cad-pgs-3d.js')).size < 107520, '42.11: 06-cad-pgs-3d.js < 107520 B');
  assert(fs.statSync(path.join(ROOT, 'src', 'sim', '06e-cad-views-2d-3d.js')).size < 107520, '42.11: 06e-cad-views-2d-3d.js < 107520 B');
  assert(fs.statSync(path.join(ROOT, 'src', 'sim', '06b-cad-planar-channel.js')).size < 107520, '42.11: 06b-cad-planar-channel.js < 107520 B');

  // 42.12: Full Trap inicia com triCount=4 por câmara (4 em 1SUB, 8 em 2SUB com CENTER_DIV)
  const tplSrc = fs.readFileSync(path.join(ROOT, 'src', 'sim', 'template.html'), 'utf8');
  assert(/id="triCount"[^>]*value="4"/.test(tplSrc), '42.12: template.html deve definir triCount default="4"');
  s42Els.get('wlShape').value = 'rectangular';
  s42Els.get('simNumDrivers').value = '1';
  s42Els.get('triCount').value = '4';
  vm.runInContext("selectTopology('bass-reflex');", s42Ctx);
  s42Els.get('portType').value = 'triangle';
  vm.runInContext("recalculate(); updateWoodlock();", s42Ctx);
  const ft1 = vm.runInContext(`(() => {
    const p = lastBuildPack;
    const holes = (p.baffleHoles || []).filter(h => h.shape === 'triangle');
    const bom = (p.pieces || []).find(x => x.orient === 'DUTO');
    return { holesLen: holes.length, qty: bom ? bom.qty : 0 };
  })()`, s42Ctx);
  assert.strictEqual(ft1.holesLen, 4, `42.12: 1SUB Full Trap deve gerar 4 furos triangulares (obtido ${ft1.holesLen})`);
  assert.strictEqual(ft1.qty, 4, `42.12: 1SUB Full Trap deve gerar qty=4 na BOM (obtido ${ft1.qty})`);
  s42Els.get('simNumDrivers').value = '2';
  vm.runInContext("recalculate(); updateWoodlock();", s42Ctx);
  const ft2 = vm.runInContext(`(() => {
    const p = lastBuildPack;
    const holes = (p.baffleHoles || []).filter(h => h.shape === 'triangle');
    const bom = (p.pieces || []).find(x => x.orient === 'DUTO');
    const port3d = (p.geometry.parts || []).find(x => x.triMeta);
    const chambers = new Set(holes.map(h => h.x0 + ':' + h.x1));
    return { holesLen: holes.length, qty: bom ? bom.qty : 0, itemsLen: port3d ? port3d.triMeta.items.length : 0, chCount: chambers.size };
  })()`, s42Ctx);
  assert.strictEqual(ft2.holesLen, 8, `42.12: 2SUB Full Trap deve gerar 8 furos triangulares (4/câm., obtido ${ft2.holesLen})`);
  assert.strictEqual(ft2.qty, 8, `42.12: 2SUB Full Trap deve gerar qty=8 na BOM (obtido ${ft2.qty})`);
  assert.strictEqual(ft2.itemsLen, 8, `42.12: 2SUB Full Trap triMeta.items deve ter 8 entradas (obtido ${ft2.itemsLen})`);
  assert.strictEqual(ft2.chCount, 2, `42.12: 2SUB Full Trap deve distribuir triângulos em 2 câmaras (obtido ${ft2.chCount})`);

  // 42.13: Fase 2 — Registro canônico de 6 topologias + auditTopologyPack
  const topoReg = vm.runInContext(`(() => {
    const specs = listTopologySpecs();
    return { count: specs.length, ids: specs.map(x => x.id), errs: auditTopologyPack(lastBuildPack) };
  })()`, s42Ctx);
  assert.strictEqual(topoReg.count, 6, `42.13: listTopologySpecs deve retornar 6 topologias (obtido ${topoReg.count})`);
  assert.strictEqual(JSON.stringify(topoReg.ids), JSON.stringify(['free-air', 'sealed', 'bass-reflex', 'bp4', 'bp6', 'planar']), '42.13: Ordem canônica das 6 topologias');
  assert.strictEqual(topoReg.errs.length, 0, `42.13: auditTopologyPack deve retornar 0 erros (obtido ${JSON.stringify(topoReg.errs)})`);

  // 42.14: Single Source of Truth de versão (version.json == sw.js == landing.html == index.html == drivers-db.html)
  const verObj = JSON.parse(fs.readFileSync(path.join(ROOT, 'version.json'), 'utf8'));
  const appVer = String(verObj.version || '').trim();
  assert(appVer.length > 0, '42.14: version.json deve definir version não-vazia');
  const swSrc = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const landingSrc = fs.readFileSync(path.join(ROOT, 'landing.html'), 'utf8');
  const dbHtmlSrc = fs.readFileSync(path.join(ROOT, 'drivers-db.html'), 'utf8');
  assert(swSrc.includes(`const CACHE_NAME = 'bassforge-pwa-v${appVer}';`), `42.14: sw.js CACHE_NAME deve bater com v${appVer}`);
  assert(landingSrc.includes(`>v${appVer}</span>`) && landingSrc.includes(`const BF_APP_VERSION = '${appVer}';`), `42.14: landing.html deve bater com v${appVer}`);
  assert(indexHtml.includes(`v${appVer}`), `42.14: index.html deve conter v${appVer}`);
  assert(dbHtmlSrc.includes(`v${appVer}`), `42.14: drivers-db.html deve conter v${appVer}`);
  const expVer = vm.runInContext(`(() => ({
    packVer: lastBuildPack && lastBuildPack.appVersion,
    html: buildPackHtmlString(lastBuildPack),
    dxf2d: buildPgsDxfString(lastBuildPack),
    dxf3d: buildPgs3dDxfString(lastBuildPack, 0),
    obj: buildPgsObjString(lastBuildPack, 0),
    fc: buildFreeCadMacroString(lastBuildPack, 0)
  }))()`, s42Ctx);
  const verTag = `BassForge SUITE v${appVer}`;
  assert.strictEqual(expVer.packVer, appVer, `42.14: BuildPack JSON appVersion=${expVer.packVer} != ${appVer}`);
  assert(expVer.html.includes(verTag), `42.14: Dossiê HTML deve conter "${verTag}"`);
  assert(expVer.dxf2d.includes(verTag), `42.14: DXF 2D deve conter "${verTag}"`);
  assert(expVer.dxf3d.includes(verTag), `42.14: DXF 3D deve conter "${verTag}"`);
  assert(expVer.obj.includes(verTag), `42.14: OBJ 3D deve conter "${verTag}"`);
  assert(expVer.fc.includes(verTag), `42.14: Macro FreeCAD deve conter "${verTag}"`);

  // 42.15: Planar Horn v1.2.0 — UI 2 blocos, Régua Base/Topo, Dobra L (R+R1) & Duto Redondo
  s42Els.get('driverPreset').value = 'bfrd01';
  vm.runInContext("loadPreset({ autoDesign: true });", s42Ctx);
  s42Els.get('wlShape').value = 'rectangular';
  s42Els.get('simNumDrivers').value = '1';
  s42Els.get('wlPlanarRearMode').value = 'vented';
  s42Els.get('wlPlanarStyle').value = 'square';
  s42Els.get('wlPlanarSlotPos').value = 'top';
  s42Els.get('wlPlanarC4').value = '0';
  vm.runInContext("selectTopology('planar'); recalculate(); updateWoodlock();", s42Ctx);
  const plTop = vm.runInContext(`(() => {
    const p = lastBuildPack;
    const ch = (p.geometry.acousticChannels || [])[0];
    const fb = p.geometry.parts.find(x => x.id === 'P_FRONT_BAFFLE');
    return { slotPos: p.acoustics.planarGeom.slotPos, chId: ch && ch.id, chY0: ch && ch.section[0].y, fbY: fb && fb.origin[1], t: p.dimensions.t };
  })()`, s42Ctx);
  assert.strictEqual(plTop.slotPos, 'top', '42.15: Planar Quadrada Topo deve registrar slotPos=top');
  assert(plTop.chId && plTop.chId.includes('topSlot'), `42.15: Canal acústico Topo esperado (obtido ${plTop.chId})`);
  assert(Math.abs(plTop.fbY - plTop.t) < 0.5, `42.15: Baffle em Topo deve iniciar em y=t (obtido ${plTop.fbY})`);

  // Dobra em L (R + R1) em Planar Quadrada quando Lv_vent excede profundidade C
  s42Els.get('wlPlanarSlotPos').value = 'bottom';
  s42Els.get('wlHeightB').value = '290';
  s42Els.get('wlPlanarC4').value = '252';
  s42Els.get('vbInput').value = '22';
  s42Els.get('fbInput').value = '40';
  vm.runInContext("setTuningMode(false); recalculate(); updateWoodlock();", s42Ctx);
  const plLBend = vm.runInContext(`(() => {
    const p = lastBuildPack;
    const r1Bom = (p.pieces || []).find(x => x.orient === 'PLANAR_DIV_R1');
    const r1Part = (p.geometry.parts || []).find(x => x.id === 'P_PLANAR_DIV_R1');
    return {
      rearMode: p.acoustics.planarGeom.rearMode,
      lBend: p.acoustics.planarGeom.lBend,
      hasR1Bom: !!r1Bom,
      hasR1Part: !!r1Part,
      dxfOk: buildPgsDxfString(p).length > 100 && !/\\bNaN\\b/.test(buildPgsDxfString(p)),
      objOk: buildPgsObjString(p, 0).length > 50 && !/\\bNaN\\b/.test(buildPgsObjString(p, 0))
    };
  })()`, s42Ctx);
  assert.strictEqual(plLBend.rearMode, 'vented', '42.15: Planar L-bend deve permanecer vented (sem colapsar para selada)');
  assert(plLBend.lBend && plLBend.lBend.active && plLBend.hasR1Bom && plLBend.hasR1Part, `42.15: Planar L-bend deve gerar PLANAR_DIV_R1 na BOM e 3D (${JSON.stringify(plLBend)})`);
  assert(plLBend.dxfOk && plLBend.objOk, '42.15: Planar L-bend deve exportar DXF e OBJ sem NaN');

  // Planar Dutada com Duto Redondo / Aeroport
  s42Els.get('wlPlanarStyle').value = 'round';
  s42Els.get('numDucts').value = '1';
  s42Els.get('ductDia').value = '3';
  s42Els.get('vbInput').value = '28';
  s42Els.get('fbInput').value = '36';
  vm.runInContext("setTuningMode(false); recalculate(); updateWoodlock();", s42Ctx);
  const plRound = vm.runInContext(`(() => {
    const p = lastBuildPack;
    const dutoBom = (p.pieces || []).find(x => x.orient === 'DUTO');
    const pHole = (p.baffleHoles || []).find(h => h.kind === 'port' && h.shape === 'round');
    const finiteCurves = Object.values(currentCurves).filter(Array.isArray).every(a => a.every(Number.isFinite));
    return {
      ventTopo: p.acoustics.planarGeom.ventTopology,
      hasDutoBom: !!dutoBom,
      hasRoundHole: !!pHole,
      finiteCurves,
      fcOk: buildFreeCadMacroString(p, 0).length > 200 && !/\\bNaN\\b/.test(buildFreeCadMacroString(p, 0))
    };
  })()`, s42Ctx);
  assert.strictEqual(plRound.ventTopo, 'round', '42.15: Planar Redondo deve registrar ventTopology=round');
  assert(plRound.hasDutoBom && plRound.hasRoundHole && plRound.finiteCurves && plRound.fcOk, `42.15: Planar Redondo completo (${JSON.stringify(plRound)})`);

  // Planar Selada oculta controles de duto
  s42Els.get('wlPlanarRearMode').value = 'sealed';
  vm.runInContext("recalculate(); updateWoodlock();", s42Ctx);
  assert.strictEqual(s42Els.get('wlPlanarStyle').parentElement?.style?.display ?? 'none', 'none', '42.15: Planar Selada deve ocultar seletor de duto');

  // 42.16: F3_sys generalizado com HPF + LPF ativo
  s42Els.get('driverPreset').value = 'bfrd01';
  vm.runInContext('loadPreset({ autoDesign: true });', s42Ctx);
  const f3HpfOnly = vm.runInContext('currentCurves.meta.F3_sys', s42Ctx);
  approx(f3HpfOnly, 30.98, 0.25, '42.16: bfrd01 com HPF puro deve manter F3_sys ≈ 30.98 Hz');
  const fbBeforeExtreme = s42Els.get('fbInput').value;
  s42Els.get('fbInput').value = '5000';
  vm.runInContext('setTuningMode(false); recalculate();', s42Ctx);
  const f3NoCross = vm.runInContext('({ sys: currentCurves.meta.F3_sys, f3: currentCurves.meta.F3 })', s42Ctx);
  assert(Number.isFinite(f3NoCross.sys), `42.16: sem cruzamento de -3 dB na banda, F3_sys não pode ser NaN (obtido ${f3NoCross.sys})`);
  assert.strictEqual(f3NoCross.sys, f3NoCross.f3, '42.16: fallback de F3_sys sem cruzamento deve ser meta.F3');
  s42Els.get('fbInput').value = fbBeforeExtreme;
  vm.runInContext('setTuningMode(false); recalculate();', s42Ctx);
  s42Els.get('lpfCutoff').value = '80';
  s42Els.get('lpfType').value = 'LR24';
  vm.runInContext('setLpfEnabled(true, true);', s42Ctx);
  const f3HpfLpf = vm.runInContext('currentCurves.meta.F3_sys', s42Ctx);
  assert(Number.isFinite(f3HpfLpf) && f3HpfLpf > 20 && f3HpfLpf < 80,
    `42.16: bfrd01 com HPF 26 Hz + LPF 80 Hz deve gerar F3_sys finito na banda útil (obtido ${f3HpfLpf})`);
  vm.runInContext('setLpfEnabled(false, false);', s42Ctx);

  // 42.17: Motor WebGL 3D (06c-cad-webgl-3d.js) — malha finita + fallback headless seguro
  assert.strictEqual(vm.runInContext("typeof bfBuildWebglMeshData === 'function' && typeof bfRenderWoodlockWebGL === 'function'", s42Ctx), true,
    '42.17: funções WebGL 3D devem existir no escopo');
  for (const wPreset of ['bfrd01', 'ref_br', 'ref_planar', 'ref_bp4']) {
    s42Els.get('driverPreset').value = wPreset;
    vm.runInContext('loadPreset({ autoDesign: true });', s42Ctx);
    const wStats = vm.runInContext(`(() => {
      const m = bfBuildWebglMeshData(lastBuildPack, lastBuildPack.geometry, 0);
      const finiteAll = m && m.triPos.every(Number.isFinite) && m.triNorm.every(Number.isFinite) && m.linePos.every(Number.isFinite);
      drawWoodlockExploded3D(lastBuildPack, null, 0);
      return { triCount: m ? m.triPos.length / 9 : 0, lineCount: m ? m.linePos.length / 6 : 0, finiteAll };
    })()`, s42Ctx);
    assert(wStats.finiteAll && wStats.triCount > 40 && wStats.lineCount > 20,
      `42.17: malha WebGL para ${wPreset} deve ser finita e não-vazia (${JSON.stringify(wStats)})`);
    if (wPreset === 'bfrd01') {
      assert(wStats.triCount >= 180, `42.17: bfrd01 deve incluir malha perfurada com parede 18mm (triCount=${wStats.triCount})`);
    }
  }
  // Multi-furo (1x 18" + 3x dutos Ø6" empilhados): conservação de área no baffle frontal
  s42Els.get('driverPreset').value = 'ref_br';
  vm.runInContext('loadPreset({ autoDesign: true });', s42Ctx);
  s42Els.get('numDucts').value = '3';
  s42Els.get('ductDia').value = '6';
  vm.runInContext('recalculate(); updateWoodlock();', s42Ctx);
  const multiHoleCheck = vm.runInContext(`(() => {
    const p = lastBuildPack, g = p.geometry;
    const m = bfBuildWebglMeshData(p, g, 0);
    const D = g.envelope.D_ext;
    const fp = g.parts.find(x => x.id === 'P_FRONT_BAFFLE');
    const y0 = fp.origin[1] + 0.1, y1 = fp.origin[1] + fp.size[1] - 0.1;
    let frontTriArea = 0;
    for (let i = 0; i < m.triPos.length; i += 9) {
      if (m.triMeta[i + 2] > 0.5) continue;
      const nz = m.triNorm[i + 2];
      const z0 = m.triPos[i + 2], z1 = m.triPos[i + 5], z2 = m.triPos[i + 8];
      const yc = (m.triPos[i + 1] + m.triPos[i + 4] + m.triPos[i + 7]) / 3;
      if (nz > 0.95 && yc >= y0 && yc <= y1 && Math.abs(z0 - D) < 0.2 && Math.abs(z1 - D) < 0.2 && Math.abs(z2 - D) < 0.2) {
        const ax = m.triPos[i + 3] - m.triPos[i], ay = m.triPos[i + 4] - m.triPos[i + 1];
        const bx = m.triPos[i + 6] - m.triPos[i], by = m.triPos[i + 7] - m.triPos[i + 1];
        frontTriArea += Math.abs(ax * by - ay * bx) * 0.5;
      }
    }
    const holesArea = (g.cutouts || []).filter(c => (!c.partId || c.partId === 'P_FRONT_BAFFLE') && c.dia).reduce((s, c) => s + Math.PI * (c.dia * 0.5) ** 2, 0);
    const expectedArea = fp.size[0] * fp.size[1] - holesArea;
    return { frontTriArea, expectedArea, ratio: frontTriArea / Math.max(1, expectedArea) };
  })()`, s42Ctx);
  assert(multiHoleCheck.ratio >= 0.96 && multiHoleCheck.ratio <= 1.04,
    `42.17: baffle 18" + 3x Ø6" deve conservar área frontal (obtido ${multiHoleCheck.frontTriArea.toFixed(0)} vs esperado ${multiHoleCheck.expectedArea.toFixed(0)}, razão=${multiHoleCheck.ratio.toFixed(3)})`);
});

// SUITE 43: Auditoria numérica ao vivo (populateAuditTable) e resiliência WebGL
runSuite('43. Auditoria Numérica ao Vivo & Resiliência WebGL (context loss/restore)', () => {
  const { ctx: s43Ctx, elements: s43Els } = buildMockDom(indexHtml);

  const rows = vm.runInContext('computeAuditRows()', s43Ctx);
  assert(Array.isArray(rows) && rows.length === 15, `43.1: computeAuditRows deve retornar 15 linhas (obtido ${rows && rows.length})`);
  assert(rows.every(r => r.ok === true), `43.1: todas as linhas devem convergir dentro da tolerância (falhas: ${rows.filter(r => !r.ok).map(r => r.name).join(', ')})`);
  const byName = n => rows.find(r => r.name === n) || {};
  assert.strictEqual(byName('Ponto de Corte F3 (-3 dB)').val, '42.90 Hz', '43.1: F3 deve ser o valor real do núcleo (42.90 Hz)');
  assert.strictEqual(byName('Comprimento Cortado Duto (Lv)').val, '30.91 cm', '43.1: Lv deve ser o comprimento real atual (30.91 cm)');
  assert.strictEqual(byName('Volume Total do Gabinete (Vtotal)').val, '150.80 L', '43.1: Vtotal deve ser o volume real atual (150.80 L)');
  assert.strictEqual(byName('Ressonância Selada Alumapro (Fc)').val, '46.51 Hz', '43.1: Fc selada deve usar Vas/Vb atuais (46.51 Hz)');
  assert.strictEqual(byName('Frequência Ganho Máx Selada (FGMax)').val, '63.62 Hz', '43.1: FGMax deve ser 63.62 Hz');
  assert.strictEqual(byName('Frequência Excursão Máx (FXMax)').val, '34.01 Hz', '43.1: FXMax deve ser 34.01 Hz');
  const stale = ['46.71 Hz', '25.44 cm', '9.73 L', '148.73 L', '35.45 Hz', '79.50 Hz', '15.81 Hz', '1256.7'];
  const allVals = rows.map(r => `${r.ref}|${r.val}|${r.diff}`).join(' ');
  for (const s of stale) {
    assert(!allVals.includes(s), `43.1: valor estático obsoleto "${s}" não pode reaparecer na auditoria`);
  }

  vm.runInContext('populateAuditTable()', s43Ctx);
  const tbodyHtml = s43Els.get('auditTableBody').innerHTML;
  assert(tbodyHtml.includes('42.90 Hz') && tbodyHtml.includes('Conforme'), '43.2: populateAuditTable deve injetar valores calculados e status Conforme');
  assert(!tbodyHtml.includes('Divergente'), '43.2: nenhuma linha deve estar Divergente nos casos-base');

  const ev = vm.runInContext(`(() => {
    const handlers = {};
    const fake = { addEventListener: (name, fn) => { handlers[name] = fn; } };
    const origWarn = console.warn;
    console.warn = () => {};
    try {
      _bfWebglBound = false; _bfWebglLost = false; _bfWebglFailed = false;
      bfBindWebglContextEvents(fake);
      let prevented = false;
      handlers['webglcontextlost']({ preventDefault: () => { prevented = true; } });
      const lost = _bfWebglLost;
      const blocksRender = bfRenderWoodlockWebGL(null, null, { ctx: { drawImage() {} } }, {});
      handlers['webglcontextrestored']();
      return { prevented, lost, blocksRender, restoredLost: _bfWebglLost, restoredFailed: _bfWebglFailed };
    } finally {
      console.warn = origWarn;
    }
  })()`, s43Ctx);
  assert.strictEqual(ev.prevented, true, '43.3: webglcontextlost deve chamar preventDefault()');
  assert.strictEqual(ev.lost, true, '43.3: webglcontextlost deve ativar fallback 2D');
  assert.strictEqual(ev.blocksRender, false, '43.3: render WebGL deve recusar desenhar enquanto o contexto estiver perdido');
  assert.strictEqual(ev.restoredLost, false, '43.3: webglcontextrestored deve limpar o estado de perda');
  assert.strictEqual(ev.restoredFailed, false, '43.3: webglcontextrestored deve permitir reconstruir o pipeline');
});

// SUITE 44: Acoplamento Multi-Driver (Z/EPDR Conjunto, Câmara Única vs Indep., f_couple) & DVC (SVC/DVC)
runSuite('44. Acoplamento Multi-Driver (Z/EPDR Conjunto, f_couple, Câmara Única/Indep.) & DVC', () => {
  const { ctx: s44Ctx, elements: s44Els } = buildMockDom(indexHtml);

  // 44.1 Zero regressão em 1× SVC
  vm.runInContext(`
    document.getElementById('boxType').value = 'bass-reflex';
    document.getElementById('simNumDrivers').value = '1';
    document.getElementById('elNumSpk').value = '1';
    document.getElementById('elCoils').value = '1';
    recalculate();
  `, s44Ctx);
  const c1 = vm.runInContext('currentCurves', s44Ctx);
  assert.strictEqual(c1.G11_SystemZ, null, '44.1: 1× SVC não deve gerar G11_SystemZ');
  approx(c1.meta.assocZScale, 1.0, 1e-6, '44.1: assocZScale em 1× SVC');
  approx(c1.meta.assocEpdrMin, c1.meta.minEpdrVal, 1e-6, '44.1: assocEpdrMin igual a minEpdrVal em 1× SVC');
  assert.strictEqual(c1.meta.coupling, null, '44.1: coupling deve ser null para 1× driver');

  // 44.2 2× Paralelo e 2× Série sem dupla contagem na aba Elétrica
  vm.runInContext(`
    document.getElementById('simNumDrivers').value = '2';
    document.getElementById('elNumSpk').value = '2';
    document.getElementById('elSpkMode').value = 'parallel';
    document.getElementById('wlPortLayout').value = 'standard';
    recalculate();
  `, s44Ctx);
  const c2p = vm.runInContext('currentCurves', s44Ctx);
  const el2p = vm.runInContext('lastElectricalAudit', s44Ctx);
  assert(Array.isArray(c2p.G11_SystemZ) && c2p.G11_SystemZ.length === c2p.G11_InBoxZ.length, '44.2: G11_SystemZ deve existir em 2× Paralelo');
  approx(c2p.meta.assocZScale, 0.5, 1e-6, '44.2: assocZScale 2× Paralelo');
  approx(c2p.G11_SystemZ[200], c2p.G11_InBoxZ[200] * 0.5, 1e-5, '44.2: G11_SystemZ = 0.5 * G11_InBoxZ');
  approx(c2p.meta.assocEpdrMin, c2p.meta.minEpdrVal * 0.5, 1e-5, '44.2: assocEpdrMin = 0.5 * minEpdrVal');
  if (el2p && el2p.epdrCompat) {
    approx(el2p.epdrCompat.epdrMinOhm, c2p.meta.assocEpdrMin, 0.01, '44.2: zero dupla contagem entre solver e 08-electrical-dsp');
  }
  assert(c2p.meta.coupling && c2p.meta.coupling.nDrivers === 2 && c2p.meta.coupling.chamberMode === 'independent', '44.2: coupling deve reportar independent em standard');
  assert(c2p.meta.coupling.dM > 0.1 && c2p.meta.coupling.fHalf > 100, '44.2: dM e fHalf válidos');
  approx(c2p.meta.coupling.fQuarter, c2p.meta.coupling.fHalf * 0.5, 1e-3, '44.2: fQuarter = fHalf / 2');

  // 44.3 2× Série + Câmara Única (center_shared) + sincronia de numDucts=1 em Round
  vm.runInContext(`
    document.getElementById('portType').value = 'round';
    document.getElementById('numDucts').value = '2';
    document.getElementById('wlPortLayout').value = 'center_shared';
    document.getElementById('elSpkMode').value = 'series';
    recalculate();
  `, s44Ctx);
  const c2s = vm.runInContext('currentCurves', s44Ctx);
  approx(c2s.meta.assocZScale, 2.0, 1e-6, '44.3: assocZScale 2× Série');
  approx(c2s.G11_SystemZ[200], c2s.G11_InBoxZ[200] * 2.0, 1e-5, '44.3: G11_SystemZ = 2.0 * G11_InBoxZ');
  approx(c2s.meta.assocEpdrMin, c2s.meta.minEpdrVal * 2.0, 1e-5, '44.3: assocEpdrMin = 2.0 * minEpdrVal');
  assert.strictEqual(c2s.meta.coupling.chamberMode, 'single', '44.3: chamberMode deve ser single em center_shared');
  assert.strictEqual(String(s44Els.get('numDucts').value), '1', '44.3: BR 2× Round Câmara Única deve sincronizar numDucts=1');

  // 44.4 DVC (Ultimax UM10-22 DVC: coils=2, dvc_meas='series', znom=4, Re=3.2) -> 4x exato entre Série (4Ω) e Paralelo (1Ω)
  vm.runInContext(`
    document.getElementById('simNumDrivers').value = '1';
    document.getElementById('elNumSpk').value = '1';
    applyDbDriver({
      brand: 'Dayton Audio', model: 'Ultimax UM10-22 DVC', diameter_in: 10,
      znom: 4, re: 3.2, fs: 28.9, vas: 35.4, qes: 0.59, qms: 4.5,
      pe: 500, sd: 314, xmax: 19, le: 2.8, coils: 2, dvc_meas: 'series', origin: 'datasheet'
    });
  `, s44Ctx);
  assert.strictEqual(String(s44Els.get('elCoils').value), '2', '44.4: DVC deve setar elCoils=2');
  approx(parseFloat(s44Els.get('elZCoil').value), 2.0, 0.05, '44.4: DVC 4Ω medido em série deve setar elZCoil=2Ω por bobina');
  assert.strictEqual(String(s44Els.get('elCoilMode').value), 'series', '44.4: DVC medido em série deve abrir em elCoilMode=series');
  const cDvcSer = vm.runInContext('currentCurves', s44Ctx);
  approx(cDvcSer.meta.assocZScale, 1.0, 1e-6, '44.4: DVC em série (igual medição) deve ter assocZScale=1.0');
  vm.runInContext(`
    document.getElementById('elCoilMode').value = 'parallel';
    updateElectrical(true);
  `, s44Ctx);
  const cDvcPar = vm.runInContext('currentCurves', s44Ctx);
  approx(cDvcPar.meta.assocZScale, 0.25, 1e-6, '44.4: DVC em paralelo (2+2 -> 1Ω) deve ter assocZScale=0.25 (fator 4×)');
  approx(cDvcPar.meta.assocReTotal, 0.8, 0.02, '44.4: DVC paralelo deve resultar em Re_tot=0.80Ω');
  approx(cDvcPar.meta.assocEpdrMin, cDvcPar.meta.minEpdrVal * 0.25, 1e-5, '44.4: EPDR DVC paralelo = 0.25 × EPDR série');
});

// BFRD-01 catálogo canônico (sub-suíte externa).
{
  const catalogTest = require('./bfrd-catalog.test.js');
  const origLog = console.log;
  let buf = '';
  console.log = (...a) => { buf += a.join(' ') + '\n'; };
  let threw = false;
  try { catalogTest.main(); } catch (e) { threw = true; buf += String(e); }
  finally { console.log = origLog; }
  const ok = !threw && buf.includes('status=ok');
  console.log(`  [${ok ? 'PASS' : 'FAIL'}] BFRD-01 canonical catalog + simulator + solver`);
  if (!ok) { failed++; console.error(buf); }
}

// BFRD-01 Fase 3 (sub-suíte externa — NÃO conta nas 41 suítes do Guardian):
// harness separado tests/bfrd-reference.test.js executado via main() com captura
// de console; sucesso imprime linha própria [PASS] sem incrementar `passed`
// (mantém 41/41 estável); falha imprime [FAIL] + buffer e incrementa `failed`.
{
  const bfrd = require('./bfrd-reference.test.js');
  const origLog = console.log;
  let buf = '';
  console.log = (...a) => { buf += a.join(' ') + '\n'; };
  let threw = false;
  try { bfrd.main(); } catch (e) { threw = true; buf += String(e); }
  finally { console.log = origLog; }

  const ok = !threw && !buf.includes('[FAIL]') && buf.includes('status=ok');
  console.log(`  [${ok ? 'PASS' : 'FAIL'}] BFRD-01 (sub-suíte externa) Fase 3`);
  if (!ok) { failed++; console.error(buf); }
}

// BFRD-01 Fase 4 (sub-suíte externa — NÃO conta nas 41 suítes do Guardian):
// harness do solver tests/bfrd-reference-solver.test.js via main() com captura;
// mesmo contrato da Fase 3 (linha própria, contador preservado, falha → failed).
{
  const bfrdSolver = require('./bfrd-reference-solver.test.js');
  const origLog = console.log;
  let buf = '';
  console.log = (...a) => { buf += a.join(' ') + '\n'; };
  let threw = false;
  try { bfrdSolver.main(); } catch (e) { threw = true; buf += String(e); }
  finally { console.log = origLog; }

  const ok = !threw && !buf.includes('[FAIL]') && buf.includes('failed=0');
  if (ok) process.exitCode = 0; // main() do harness só seta exitCode=1 em falha
  console.log(`  [${ok ? 'PASS' : 'FAIL'}] BFRD-01 (sub-suíte externa) Fase 4 solver`);
  if (!ok) { failed++; console.error(buf); }
}

// BFRD-01 Golden Master Analítico 6 topologias (GM-BFRD-01-v2, sub-suíte externa):
{
  const gm = require('./bfrd-golden-master.test.js');
  const origLog = console.log;
  let buf = '';
  console.log = (...a) => { buf += a.join(' ') + '\n'; };
  let threw = false;
  try { gm.main(); } catch (e) { threw = true; buf += String(e); }
  finally { console.log = origLog; }

  const ok = !threw && !buf.includes('[FAIL]') && buf.includes('status=ok') && buf.includes('failed=0');
  if (ok) process.exitCode = 0;
  console.log(`  [${ok ? 'PASS' : 'FAIL'}] BFRD-01 Golden Master Analítico (GM-BFRD-01-v2)`);
  if (!ok) { failed++; console.error(buf); }
}

console.log('\n---------------------------------------------------------------');
console.log(`  RESULTADO: ${passed} passed, ${failed} failed`);
console.log('---------------------------------------------------------------\n');

if (failed > 0) process.exit(1);
