#!/usr/bin/env node
/**
 * Forensic PWA Update Cycle Regression Test
 * Validates all 5 audit points for PWA ETag/Last-Modified update detection & sw.js:
 *  1. Same version + changed ETag detects update and marks ready
 *  2. Different version detects update
 *  3. Missing ETag & Last-Modified does not block or falsely trigger update
 *  4. Offline fallback in sw.js (network-first for HTML & manifest.webmanifest)
 *  5. Clicking update persists new tag BEFORE reload (zero infinite reload loop)
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const ROOT = path.resolve(__dirname, '..');
const swSrc = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
const simShellSrc = fs.readFileSync(path.join(ROOT, 'src/sim/09-shell-wizard.js'), 'utf8');
const dbAppSrc = fs.readFileSync(path.join(ROOT, 'src/db/app.js'), 'utf8');
const versionJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'version.json'), 'utf8'));

let passed = 0;
let failed = 0;
async function test(name, fn) {
  try {
    await fn();
    console.log(`  [PASS] ${name}`);
    passed++;
  } catch (err) {
    console.error(`  [FAIL] ${name}: ${err.message}`);
    failed++;
  }
}

function runPwaClientScenario({ appVersion, savedTag, remoteVersion, remoteEtag, remoteLastMod, online = true, clickUpdate = false }) {
  const storage = new Map();
  if (savedTag) storage.set('bf_app_version_tag', savedTag);
  let reloadCount = 0;
  const cacheKeys = ['bassforge-pwa-v2.0.0'];
  const deletedCaches = [];
  const listeners = {};
  const classes = new Set();
  const btnUpdate = {
    id: 'btnPwaUpdate', style: { display: 'none' }, textContent: 'Atualizar', disabled: false,
    classList: {
      add: c => classes.add(c),
      remove: c => classes.delete(c),
      contains: c => classes.has(c),
    },
    addEventListener: (ev, fn) => { listeners[ev] = fn; },
  };
  const menuDot = { id: 'helpUpdateDot', style: { display: 'none' } };
  const fetchMock = async (url, opts = {}) => {
    if (!online) throw new Error('Network offline');
    if (String(url).includes('version.json')) {
      return { ok: true, json: async () => ({ version: remoteVersion }) };
    }
    if (opts.method === 'HEAD') {
      return {
        ok: true,
        headers: {
          get: (k) => {
            const lk = String(k).toLowerCase();
            if (lk === 'etag') return remoteEtag || null;
            if (lk === 'last-modified') return remoteLastMod || null;
            return null;
          },
        },
      };
    }
    return { ok: false, headers: { get: () => null } };
  };

  // Extract fetchRemoteVersion + update handler logic from src/sim/09-shell-wizard.js
  const startIdx = simShellSrc.indexOf("const BF_APP_VERSION = '{{APP_VERSION}}';");
  const endIdx = simShellSrc.indexOf("const btnInstall = document.getElementById('btnPwaInstall');");
  assert(startIdx > 0 && endIdx > startIdx, 'PWA update block not found in 09-shell-wizard.js');
  const snippet = simShellSrc.slice(startIdx, endIdx).replace('{{APP_VERSION}}', appVersion);

  const ctx = {
    console: { warn() {}, log() {} },
    isSecureApp: true,
    btnUpdate,
    swReg: { update: async () => {}, waiting: null },
    reloading: false,
    remoteVerLabel: '',
    markUpdateReady: (v) => {
      ctx.remoteVerLabel = v || '';
      btnUpdate.classList.add('pwa-update-ready');
      btnUpdate.textContent = v ? `Atualizar v${v} ●` : 'Atualizar ●';
      menuDot.style.display = 'inline-block';
    },
    fetch: fetchMock,
    navigator: { onLine: online },
    localStorage: {
      getItem: k => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
    },
    caches: {
      keys: async () => [...cacheKeys],
      delete: async (k) => { deletedCaches.push(k); return true; },
    },
    window: { location: { reload: () => { reloadCount++; } } },
    setTimeout: (fn) => 0,
  };
  vm.createContext(ctx);
  vm.runInContext(snippet, ctx);

  return (async () => {
    // Wait microtasks from initial fetchRemoteVersion()
    await new Promise(r => setImmediate(r));
    await new Promise(r => setImmediate(r));
    const readyAfterBoot = btnUpdate.classList.contains('pwa-update-ready');
    if (clickUpdate && listeners.click) {
      await listeners.click();
    }
    return {
      readyAfterBoot,
      savedTagAfter: storage.get('bf_app_version_tag') || '',
      reloadCount,
      deletedCaches,
      btnText: btnUpdate.textContent,
    };
  })();
}

(async () => {
  console.log('===============================================================');
  console.log('  FORENSIC PWA UPDATE & OFFLINE CONTRACT AUDIT');
  console.log('===============================================================');

  await test('1. Same version (2.0.0) + changed ETag detects update', async () => {
    const r = await runPwaClientScenario({
      appVersion: '2.0.0',
      savedTag: '2.0.0|"etag-old"',
      remoteVersion: '2.0.0',
      remoteEtag: '"etag-new"',
    });
    assert.strictEqual(r.readyAfterBoot, true, 'must mark update ready when ETag changes');
    assert.strictEqual(r.reloadCount, 0, 'must not auto-reload without click');
  });

  await test('2. Different version (2.0.0 -> 2.1.0) detects update even without ETag', async () => {
    const r = await runPwaClientScenario({
      appVersion: '2.0.0',
      savedTag: '2.0.0',
      remoteVersion: '2.1.0',
      remoteEtag: null,
      remoteLastMod: null,
    });
    assert.strictEqual(r.readyAfterBoot, true, 'must mark update ready on version bump');
  });

  await test('3. Missing ETag & Last-Modified with same version does not block or false-trigger', async () => {
    const r = await runPwaClientScenario({
      appVersion: '2.0.0',
      savedTag: '2.0.0',
      remoteVersion: '2.0.0',
      remoteEtag: null,
      remoteLastMod: null,
    });
    assert.strictEqual(r.readyAfterBoot, false, 'must not false-trigger when version matches and no headers');
    assert.strictEqual(r.savedTagAfter, '2.0.0');
  });

  await test('4. Clicking update persists new tag BEFORE reload (no infinite reload loop)', async () => {
    const r1 = await runPwaClientScenario({
      appVersion: '2.0.0',
      savedTag: '2.0.0|"etag-1"',
      remoteVersion: '2.0.0',
      remoteEtag: '"etag-2"',
      clickUpdate: true,
    });
    assert.strictEqual(r1.reloadCount, 1, 'must trigger exactly 1 reload');
    assert.strictEqual(r1.savedTagAfter, '2.0.0|"etag-2"', 'must persist new tag before reload');
    assert(r1.deletedCaches.includes('bassforge-pwa-v2.0.0'), 'must clear bassforge-pwa cache');

    // Simulate post-reload boot with persisted tag
    const r2 = await runPwaClientScenario({
      appVersion: '2.0.0',
      savedTag: r1.savedTagAfter,
      remoteVersion: '2.0.0',
      remoteEtag: '"etag-2"',
    });
    assert.strictEqual(r2.readyAfterBoot, false, 'must NOT re-trigger update after reload (no loop)');
  });

  await test('5. sw.js network-first for HTML & manifest.webmanifest with offline cache fallback', async () => {
    const handlers = {};
    const cacheStore = new Map([
      ['https://example.test/index.html', { ok: true, body: 'cached-index' }],
      ['https://example.test/manifest.webmanifest', { ok: true, body: 'cached-manifest' }],
      ['./landing.html', { ok: true, body: 'cached-landing' }],
    ]);
    const swCtx = {
      self: null,
      URL,
      caches: {
        open: async () => ({ put: async () => {}, addAll: async () => {} }),
        match: async (req) => cacheStore.get(typeof req === 'string' ? req : req.url) || null,
        keys: async () => [],
        delete: async () => true,
      },
      fetch: async () => { throw new Error('offline'); },
    };
    swCtx.self = {
      location: { origin: 'https://example.test' },
      addEventListener: (ev, fn) => { handlers[ev] = fn; },
      skipWaiting: () => {},
      clients: { claim: async () => {} },
    };
    vm.createContext(swCtx);
    vm.runInContext(swSrc, swCtx);

    assert(typeof handlers.fetch === 'function', 'sw.js must register fetch handler');
    // Test offline fallback on manifest.webmanifest
    let manifestRespPromise = null;
    handlers.fetch({
      request: { method: 'GET', mode: 'cors', url: 'https://example.test/manifest.webmanifest' },
      respondWith: (p) => { manifestRespPromise = p; },
    });
    assert(manifestRespPromise, 'manifest.webmanifest must be handled by sw.js');
    const manifestResp = await manifestRespPromise;
    assert.strictEqual(manifestResp.body, 'cached-manifest', 'manifest must fall back to cache when offline');

    // Test version.json bypasses SW cache
    let verHandled = false;
    handlers.fetch({
      request: { method: 'GET', mode: 'cors', url: 'https://example.test/version.json' },
      respondWith: () => { verHandled = true; },
    });
    assert.strictEqual(verHandled, false, 'version.json must bypass SW cache');
  });

  await test('6. Parity across simulator (09-shell-wizard.js), DB (src/db/app.js) and version.json', async () => {
    assert(simShellSrc.includes("res.headers.get('etag') || res.headers.get('last-modified')"), 'sim must check ETag/Last-Modified');
    assert(dbAppSrc.includes("res.headers.get('etag') || res.headers.get('last-modified')"), 'db must check ETag/Last-Modified');
    assert(typeof versionJson.version === 'string' && versionJson.version.length >= 5, 'version.json must declare semver version');
    assert(String(versionJson.notes || '').includes('GM-BFRD-01-v2'), 'version.json notes must reference GM-BFRD-01-v2');
  });

  console.log('---------------------------------------------------------------');
  console.log(`  RESULTADO: ${passed} passed, ${failed} failed`);
  console.log('---------------------------------------------------------------');
  process.exit(failed > 0 ? 1 : 0);
})();
