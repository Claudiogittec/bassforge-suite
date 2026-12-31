#!/usr/bin/env node
/**
 * BassForge Forensic Audit — Lote 3: Metrologia .ZMA/.FRD, WP-14 & PWA (BF-FOR-F3-01..07 + BF-FOR-005)
 *
 * Uso: node tests/forensic-lote3-metrology-pwa.test.js
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const ROOT = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const swJs = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');

const m = indexHtml.match(/<script>([\s\S]*?)<\/script>\s*<\/body>/i);
assert(m, 'Inline script missing in index.html');

const els = new Map();
function makeMockEl(tag = 'div', id = '') {
  return {
    tagName: tag.toUpperCase(), id, value: '', textContent: '', innerHTML: '',
    disabled: false, checked: false, open: false, options: [],
    style: {},
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    addEventListener() {}, removeEventListener() {},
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
    querySelector() { return null; }, querySelectorAll() { return []; },
    addEventListener() {},
    body: makeMockEl('body'), head: makeMockEl('head'),
    documentElement: { style: {}, scrollWidth: 1280, clientWidth: 1280 },
  },
};
sb.window = sb;
const ctx = vm.createContext(sb);
vm.runInContext(m[1], ctx);

let passed = 0, failed = 0;
const asyncQueue = [];
function test(name, fn) {
  try {
    const r = fn();
    if (r && typeof r.then === 'function') {
      asyncQueue.push(r.then(
        () => { passed += 1; console.log(`  [PASS] ${name}`); },
        (e) => { failed += 1; console.error(`  [FAIL] ${name}: ${e.message}`); }
      ));
      return;
    }
    passed += 1;
    console.log(`  [PASS] ${name}`);
  } catch (e) {
    failed += 1;
    console.error(`  [FAIL] ${name}: ${e.message}`);
  }
}

console.log('');
console.log('===============================================================');
console.log('  FORENSIC LOTE 3 — METROLOGIA .ZMA/.FRD, WP-14 & PWA');
console.log('===============================================================');

test('BF-FOR-F3-01 & F3-04: CSV, semicolon, decimal-comma-whitespace, trailing garbage & kHz headers', () => {
  const csvFloat = sb.parseZmaText('20.0,8.5,-10.2\n40.0,32.1,0.0\n80.0,6.2,12.5');
  assert.strictEqual(csvFloat.length, 3);
  assert.strictEqual(csvFloat[1].freq, 40.0);
  assert.strictEqual(csvFloat[1].mag, 32.1);

  const csvInt = sb.parseZmaText('20,8,-10\n40,32,0\n80,6,12');
  assert.strictEqual(csvInt.length, 3);
  assert.strictEqual(csvInt[2].freq, 80);

  const decSemi = sb.parseZmaText('20,0;8,5;-10,2\n40,0;32,1;0,0');
  assert.strictEqual(decSemi.length, 2);
  assert.strictEqual(decSemi[1].mag, 32.1);

  const frdCsv = sb.parseRoomGainProfile('20.0,12.0\n40.0,6.0\n80.0,0.0');
  assert.strictEqual(frdCsv.length, 3);
  assert.strictEqual(frdCsv[1].db, 6.0);

  const garbage = sb.parseZmaText('20 20000 Hz sweep\n30 10.0 5.0');
  assert.strictEqual(garbage.length, 1);
  assert.strictEqual(garbage[0].freq, 30);

  const khz = sb.parseZmaText('* Freq(kHz) Mag Phase\n0.020 8.5 0\n0.040 32.1 0');
  assert.strictEqual(khz.length, 2);
  assert.strictEqual(khz[0].freq, 20);
  assert.strictEqual(khz[1].freq, 40);
});

test('BF-FOR-F3-02: High-Le subwoofer (Z(2500Hz) > Z(Fs)) recovers Fs=35 Hz and Qes=0.55', () => {
  const Fs = 35, Re = 3.2, Qms = 5.0, Qes = 0.55, Le = 0.0035;
  const pts = [];
  for (let i = 0; i < 201; i++) {
    const f = 10 * Math.pow(1000, i / 200);
    const w = 2 * Math.PI * f;
    const x = f / Fs - Fs / f;
    const Rms = 1, BL2 = Re * (Qms / Qes);
    const zMotRe = BL2 / (1 + Math.pow(Qms * x, 2));
    const zMotIm = -(BL2 * Qms * x) / (1 + Math.pow(Qms * x, 2));
    const zRe = Re + zMotRe;
    const zIm = w * Le + zMotIm;
    pts.push({ freq: f, mag: Math.hypot(zRe, zIm), phaseDeg: Math.atan2(zIm, zRe) * 180 / Math.PI });
  }
  const res = sb.extractFreeAirTSFromZma(pts);
  assert.strictEqual(res.valid, true, res.error || 'must succeed');
  assert(Math.abs(res.Fs - 35) <= 0.6, `Fs=${res.Fs} expected ~35`);
  assert(Math.abs(res.Qes - 0.55) <= 0.06, `Qes=${res.Qes} expected ~0.55`);
});

test('BF-FOR-F3-03 (WP-14): Noisy sealed/vented .ZMA classifies accurately + exposes heuristic labels', () => {
  const Re = 4.0, Fc = 55, Qmc = 6.0, Qec = 0.8;
  const sealedPts = [];
  for (let i = 0; i < 121; i++) {
    const f = 15 * Math.pow(500 / 15, i / 120);
    const x = f / Fc - Fc / f;
    const zMag = Re + (Re * (Qmc / Qec)) / Math.sqrt(1 + Math.pow(Qmc * x, 2));
    const noise = (i % 3 === 0 ? 1.09 : (i % 3 === 1 ? 0.91 : 1.0));
    sealedPts.push({ freq: f, mag: zMag * noise, phaseDeg: 0 });
  }
  const audSealed = sb.auditEnclosureFromZma(sealedPts, { reOverride: Re });
  assert.strictEqual(audSealed.valid, true);
  assert.strictEqual(audSealed.kind, 'sealed', `Noisy sealed misclassified as ${audSealed.kind}`);
  assert(audSealed.heuristic && audSealed.heuristic.id === 'EQ-MET-05', 'Must expose EQ-MET-05 heuristic metadata');

  const ventedPts = [];
  for (let i = 0; i < 121; i++) {
    const f = 15 * Math.pow(500 / 15, i / 120);
    const pk1 = 28 / Math.sqrt(1 + Math.pow(6 * (f / 26 - 26 / f), 2));
    const pk2 = 24 / Math.sqrt(1 + Math.pow(6 * (f / 58 - 58 / f), 2));
    const noise = (i % 3 === 0 ? 1.04 : (i % 3 === 1 ? 0.96 : 1.0));
    ventedPts.push({ freq: f, mag: (Re + pk1 + pk2) * noise, phaseDeg: 0 });
  }
  const audVented = sb.auditEnclosureFromZma(ventedPts, { reOverride: Re });
  assert.strictEqual(audVented.valid, true);
  assert.strictEqual(audVented.kind, 'vented', `Noisy vented misclassified as ${audVented.kind}`);
  assert(indexHtml.includes('estimativa heurística a_eff'), 'EQ-MEC-05 heuristic disclosure must appear in wlSummaryBox');
});

test('BF-FOR-F3-05 & F3-06: Infinity rejected in computeVasFromMethod; vAmp clamped >= 0', () => {
  const free = { valid: true, Fs: 35, Qes: 0.4, Qms: 5, Re: 4, zNom: 4 };
  assert.strictEqual(sb.computeVasFromMethod(free, 'test_box', { sdCm2: 500, vtL: Infinity, fct: 60 }).valid, false);
  assert.strictEqual(sb.computeVasFromMethod(free, 'added_mass', { sdCm2: 500, maG: Infinity, fsa: 25 }).valid, false);
  assert.strictEqual(sb.computeVasFromMethod(free, 'mmd', { sdCm2: 500, mmdG: Infinity }).valid, false);

  sb.document.getElementById('elAmpPower').value = '20000';
  sb.document.getElementById('elVbat').value = '12.6';
  sb.document.getElementById('elPwrLen').value = '4.5';
  sb.document.getElementById('elPwrGauge').value = '10';
  sb.document.getElementById('elSpkLen').value = '2';
  sb.document.getElementById('elSpkGauge').value = '4';
  sb.document.getElementById('elZCoil').value = '4';
  sb.document.getElementById('elConfig').value = 'single';
  sb.updateElectrical();
  const audit = vm.runInContext('lastElectricalAudit', ctx);
  assert(audit.vAmp >= 0, `vAmp must be >= 0, got ${audit.vAmp}`);
  assert(audit.issues.some(i => i.code === 'ELE_VOLTAGE_DROP_CRITICAL'), 'ELE_VOLTAGE_DROP_CRITICAL must still fire');
  assert(indexHtml.includes('2ª curva .ZMA inválida'), 'BF-FOR-F3-07 error message present in onZmaSecondFile');
});

test('BF-FOR-005: sw.js restricts cache deletion to bassforge-pwa-* prefix', async () => {
  const deleted = [];
  const listeners = {};
  const swSb = {
    self: null,
    URL,
    caches: {
      keys: async () => ['bassforge-pwa-v1.3.4', 'bassforge-pwa-v1.4.0', 'unrelated-app-cache'],
      delete: async k => { deleted.push(k); return true; },
      open: async () => ({ addAll: async () => {}, put: async () => {}, match: async () => null }),
      match: async () => null,
    },
    clients: { claim: async () => {} },
    skipWaiting: async () => {},
  };
  swSb.self = {
    location: { origin: 'https://example.com' },
    clients: swSb.clients,
    skipWaiting: swSb.skipWaiting,
    addEventListener: (ev, fn) => { listeners[ev] = fn; },
  };
  vm.runInNewContext(swJs, swSb);
  let p = null;
  listeners.activate({ waitUntil: prom => { p = prom; } });
  await p;
  assert.deepStrictEqual(deleted, ['bassforge-pwa-v1.3.4', 'bassforge-pwa-v1.4.0'], `Unexpected deleted caches: ${deleted}`);
});

test('PWA-UPD-01..03: ETag change under same version, new version, missing headers & no reload loop', async () => {
  const src09 = fs.readFileSync(path.join(ROOT, 'src', 'sim', '09-shell-wizard.js'), 'utf8');
  const startIdx = src09.indexOf('const isSecureApp =');
  const endIdx = src09.indexOf("const btnInstall = document.getElementById('btnPwaInstall');");
  assert(startIdx > 0 && endIdx > startIdx, 'PWA update block not found in 09-shell-wizard.js');
  const pwaBlock = src09.slice(startIdx, endIdx);

  const runPwaHarness = async ({ savedTag, remoteVersion, etag, lastMod, headFails = false }) => {
    const store = {};
    if (savedTag) store.bf_app_version_tag = savedTag;
    const classes = new Set();
    let clickHandler = null;
    const btn = {
      style: { display: 'none' },
      disabled: false,
      textContent: 'Atualizar',
      classList: { add: c => classes.add(c), remove: c => classes.delete(c), contains: c => classes.has(c) },
      addEventListener: (ev, fn) => { if (ev === 'click') clickHandler = fn; }
    };
    const deletedCaches = [];
    let reloaded = false;
    const sandbox = {
      console: { warn() {}, log() {}, debug() {} },
      setTimeout: () => 0,
      location: { protocol: 'https:', hostname: 'claudiogittec.github.io', reload: () => { reloaded = true; } },
      navigator: { onLine: true },
      localStorage: {
        getItem: k => (k in store ? store[k] : null),
        setItem: (k, v) => { store[k] = String(v); }
      },
      document: { getElementById: id => (id === 'btnPwaUpdate' ? btn : null) },
      caches: {
        keys: async () => ['bassforge-pwa-v2.0.0', 'other-cache'],
        delete: async k => { deletedCaches.push(k); return true; }
      },
      fetch: async (url, opts = {}) => {
        if (String(url).includes('version.json')) {
          return { ok: true, json: async () => ({ version: remoteVersion }) };
        }
        if (opts.method === 'HEAD') {
          if (headFails) throw new Error('HEAD blocked');
          return {
            ok: true,
            headers: { get: h => (h === 'etag' ? (etag || '') : (h === 'last-modified' ? (lastMod || '') : '')) }
          };
        }
        return { ok: false };
      },
      window: null
    };
    sandbox.window = sandbox;
    const code = `(async () => {\n${pwaBlock.replace(/\{\{APP_VERSION\}\}/g, '2.0.0')}\n})();`;
    vm.runInNewContext(code, sandbox);
    await new Promise(r => setImmediate(r));
    await new Promise(r => setImmediate(r));
    const readyBeforeClick = classes.has('pwa-update-ready');
    if (clickHandler) await clickHandler();
    return { readyBeforeClick, reloaded, deletedCaches, btnText: btn.textContent, savedAfter: store.bf_app_version_tag };
  };

  // A: Same version (2.0.0), ETag changed -> detects update, clears cache, reloads
  const rSameVerNewEtag = await runPwaHarness({ savedTag: '2.0.0|"etag-old"', remoteVersion: '2.0.0', etag: '"etag-new"' });
  assert.strictEqual(rSameVerNewEtag.readyBeforeClick, true, 'Same version with changed ETag must mark update ready');
  assert.strictEqual(rSameVerNewEtag.reloaded, true, 'Clicking Atualizar on changed ETag must reload');
  assert.deepStrictEqual(rSameVerNewEtag.deletedCaches, ['bassforge-pwa-v2.0.0']);
  assert.strictEqual(rSameVerNewEtag.savedAfter, '2.0.0|"etag-new"');

  // D: Same version + same ETag -> NO reload loop
  const rNoLoop = await runPwaHarness({ savedTag: '2.0.0|"etag-new"', remoteVersion: '2.0.0', etag: '"etag-new"' });
  assert.strictEqual(rNoLoop.readyBeforeClick, false, 'Identical version+ETag must not flag update');
  assert.strictEqual(rNoLoop.reloaded, false, 'Identical version+ETag must not reload');
  assert.strictEqual(rNoLoop.btnText, 'v2.0.0 ✓');

  // B: Different version without ETag -> detects update
  const rDiffVer = await runPwaHarness({ savedTag: '2.0.0', remoteVersion: '2.1.0', etag: '' });
  assert.strictEqual(rDiffVer.readyBeforeClick, true, 'New semver must mark update ready');
  assert.strictEqual(rDiffVer.reloaded, true, 'Clicking Atualizar on new semver must reload');

  // B2: Missing ETag/Last-Modified and HEAD failure -> graceful fallback, no crash, no loop
  const rHeadFail = await runPwaHarness({ savedTag: '2.0.0', remoteVersion: '2.0.0', headFails: true });
  assert.strictEqual(rHeadFail.readyBeforeClick, false, 'HEAD failure with same version must not loop');
  assert.strictEqual(rHeadFail.reloaded, false, 'HEAD failure with same version must not reload');
  assert.strictEqual(rHeadFail.btnText, 'v2.0.0 ✓');
});

test('PWA-UPD-04: sw.js serves manifest.webmanifest network-first online and cached offline', async () => {
  const listeners = {};
  const cachedMap = new Map();
  const makeRes = (body, ok = true) => ({ ok, body, clone() { return makeRes(body, ok); } });
  let online = true;
  const swSb = {
    self: null,
    URL,
    fetch: async () => {
      if (!online) throw new Error('offline');
      return makeRes('fresh-manifest', true);
    },
    caches: {
      open: async () => ({
        put: async (req, res) => { cachedMap.set(req.url, res); }
      }),
      match: async (req) => cachedMap.get(req.url) || null
    },
    clients: { claim: async () => {} },
    skipWaiting: async () => {}
  };
  swSb.self = {
    location: { origin: 'https://example.com' },
    clients: swSb.clients,
    skipWaiting: swSb.skipWaiting,
    addEventListener: (ev, fn) => { listeners[ev] = fn; }
  };
  vm.runInNewContext(swJs, swSb);
  let respPromise = null;
  const req = { method: 'GET', mode: 'cors', url: 'https://example.com/manifest.webmanifest' };
  listeners.fetch({ request: req, respondWith: p => { respPromise = p; } });
  const onlineRes = await respPromise;
  assert.strictEqual(onlineRes.body, 'fresh-manifest', 'Online manifest fetch must return fresh network response');
  assert(cachedMap.has(req.url), 'Online manifest fetch must update cache');

  online = false;
  listeners.fetch({ request: req, respondWith: p => { respPromise = p; } });
  const offlineRes = await respPromise;
  assert.strictEqual(offlineRes.body, 'fresh-manifest', 'Offline manifest fetch must fall back to cached manifest');
});

test('PWA-UPD-05: index.html, drivers-db.html and landing.html share composite ETag update check', () => {
  const dbHtml = fs.readFileSync(path.join(ROOT, 'drivers-db.html'), 'utf8');
  const landHtml = fs.readFileSync(path.join(ROOT, 'landing.html'), 'utf8');
  const needle = 'const tag = [ver, headTag].filter(Boolean).join';
  assert(indexHtml.includes(needle), 'index.html missing composite ETag tag');
  assert(dbHtml.includes(needle), 'drivers-db.html missing composite ETag tag');
  assert(landHtml.includes(needle), 'landing.html missing composite ETag tag');
});

(async () => {
  await Promise.all(asyncQueue);
  console.log('---------------------------------------------------------------');
  console.log(`  RESULTADO: ${passed} passed, ${failed} failed`);
  console.log('---------------------------------------------------------------');
  process.exit(failed > 0 ? 1 : 0);
})();
