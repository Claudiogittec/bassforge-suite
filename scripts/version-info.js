#!/usr/bin/env node
/**
 * BassForge SUITE — validação e inspeção de versionamento.
 *
 * Uso:
 *   node scripts/version-info.js show
 *   node scripts/version-info.js verify [--tag v1.4.0]
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const build = require('./build.js');

const DEFAULT_ROOT = path.resolve(__dirname, '..');
const SEMVER_RE = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function readLF(filePath) {
  return fs.readFileSync(filePath, 'utf8').replace(/\r\n/g, '\n');
}

function requireThat(cond, message) {
  if (!cond) throw new Error(message);
}

function gitInfo(root = DEFAULT_ROOT) {
  try {
    const sha = execFileSync('git', ['rev-parse', '--short=12', 'HEAD'], {
      cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    let dirty = false;
    try {
      const status = execFileSync('git', ['status', '--porcelain'], {
        cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
      }).trim();
      dirty = status.length > 0;
    } catch (_) { /* status opcional */ }
    return { gitSha: sha || 'unknown', gitDirty: dirty };
  } catch (_) {
    const envSha = String(process.env.GITHUB_SHA || '').slice(0, 12);
    return { gitSha: envSha || 'unknown', gitDirty: false };
  }
}

function changelogHasVersion(root, version) {
  const txt = readLF(path.join(root, 'CHANGELOG.md'));
  const escaped = String(version).replace(/\./g, '\\.');
  return new RegExp(`^## \\[${escaped}\\]`, 'm').test(txt);
}

function validateVersioning(root = DEFAULT_ROOT, options = {}) {
  const tag = options.tag || null;
  const checks = [];
  const errors = [];
  const state = {};

  function check(name, fn) {
    try {
      const detail = fn();
      checks.push({ name, ok: true, detail: detail || '' });
    } catch (err) {
      checks.push({ name, ok: false, detail: err.message });
      errors.push(`${name}: ${err.message}`);
    }
  }

  check('version.json', () => {
    const rec = JSON.parse(readLF(path.join(root, 'version.json')));
    state.versionRecord = rec;
    requireThat(rec && typeof rec.name === 'string' && rec.name.trim(), 'name ausente');
    requireThat(typeof rec.version === 'string' && SEMVER_RE.test(rec.version), `version semver inválida (${rec.version})`);
    requireThat(rec.channel === 'stable' || rec.channel === 'beta' || rec.channel === 'dev', `channel inválido (${rec.channel})`);
    requireThat(typeof rec.released === 'string' && DATE_RE.test(rec.released), `released inválido (${rec.released})`);
    requireThat(String(rec.notes || '').includes(`v${rec.version}`), `notes não cita v${rec.version}`);
    return `v${rec.version} (${rec.channel}, ${rec.released})`;
  });

  check('package.json', () => {
    const pkgPath = path.join(root, 'package.json');
    requireThat(fs.existsSync(pkgPath), 'package.json ausente');
    const pkg = JSON.parse(readLF(pkgPath));
    state.packageRecord = pkg;
    const ver = state.versionRecord.version;
    requireThat(pkg.version === ver, `package.json version=${pkg.version} != version.json=${ver}`);
    requireThat(pkg.private === true, 'package.json deve ser private');
    requireThat(pkg.scripts && pkg.scripts.test && pkg.scripts.gate, 'scripts test/gate ausentes');
    return `version=${pkg.version}`;
  });

  check('CHANGELOG.md', () => {
    const ver = state.versionRecord.version;
    requireThat(changelogHasVersion(root, ver), `seção ## [${ver}] ausente`);
    return `entrada [${ver}] presente`;
  });

  check('BFRD VERSIONS.json', () => {
    const manifest = build.loadContractManifest(root);
    state.contractManifest = manifest;
    const c = manifest.contract;
    const ioJs = readLF(path.join(root, 'tools', 'bfrd-reference', 'io.js'));
    const ioMatch = ioJs.match(/const\s+CONTRACT_VERSION\s*=\s*'([^']+)'/);
    requireThat(ioMatch, 'CONTRACT_VERSION não encontrado em io.js');
    requireThat(ioMatch[1] === c.base, `io.js CONTRACT_VERSION=${ioMatch[1]} != manifest base=${c.base}`);
    const contractMd = readLF(path.join(root, 'engineering', 'bfrd', 'BFRD-01-CONTRACT.md'));
    requireThat(contractMd.includes(`Adendo v${c.latest_adendo}`), `CONTRACT.md não contém Adendo v${c.latest_adendo}`);
    requireThat(c.stage === `v${c.latest_adendo}`, `stage=${c.stage} != v${c.latest_adendo}`);
    requireThat(Array.isArray(manifest.modules) && manifest.modules.length > 0, 'modules vazio');
    for (const m of manifest.modules) {
      requireThat(contractMd.includes(`Adendo v${m.adendo}`), `CONTRACT.md sem Adendo v${m.adendo}`);
      for (const rel of m.tests || []) {
        requireThat(fs.existsSync(path.join(root, rel)), `teste ausente: ${rel}`);
      }
    }
    return `base=${c.base}, adendo=v${c.latest_adendo}, ${manifest.modules.length} módulos`;
  });

  check('build artifacts', () => {
    const ver = state.versionRecord.version;
    const stage = state.contractManifest.contract.stage;
    const buildId = build.computeBuildId(root);
    state.buildId = buildId;
    const indexHtml = readLF(path.join(root, 'index.html'));
    const dbHtml = readLF(path.join(root, 'drivers-db.html'));
    requireThat(indexHtml.includes(`const BF_APP_VERSION = ${JSON.stringify(ver)};`), 'index.html sem BF_APP_VERSION atual');
    requireThat(indexHtml.includes(`const BF_BUILD_ID = ${JSON.stringify(buildId)};`), 'index.html sem BF_BUILD_ID atual');
    requireThat(indexHtml.includes(`const BF_CONTRACT_STAGE = ${JSON.stringify(stage)};`), 'index.html sem BF_CONTRACT_STAGE atual');
    for (const [label, html] of [['index.html', indexHtml], ['drivers-db.html', dbHtml]]) {
      requireThat(html.includes(`<meta name="bf-app-version" content="${ver}">`), `${label} sem meta bf-app-version`);
      requireThat(html.includes(`<meta name="bf-build-id" content="${buildId}">`), `${label} sem meta bf-build-id`);
      requireThat(html.includes(`<meta name="bf-contract-stage" content="${stage}">`), `${label} sem meta bf-contract-stage`);
    }
    const parity = build.verifyBuild(root);
    requireThat(parity.ok, 'build --check falhou (artefatos dessincronizados de src/)');
    return `build=${buildId}, contract=${stage}, parity=MATCH`;
  });

  if (tag !== null) {
    check('release tag', () => {
      const expected = `v${state.versionRecord.version}`;
      requireThat(String(tag) === expected, `tag ${tag} != ${expected}`);
      return `tag=${tag} confere com version.json`;
    });
  }

  return {
    ok: errors.length === 0,
    errors,
    checks,
    version: state.versionRecord && state.versionRecord.version,
    buildId: state.buildId,
    contractStage: state.contractManifest && state.contractManifest.contract.stage,
  };
}

function showInfo(root = DEFAULT_ROOT) {
  const rec = build.loadVersionRecord(root);
  const manifest = build.loadContractManifest(root);
  const git = gitInfo(root);
  return {
    name: rec.name,
    version: rec.version,
    channel: rec.channel,
    released: rec.released,
    buildId: build.computeBuildId(root),
    contractStage: manifest.contract.stage,
    contractBase: manifest.contract.base,
    contractModules: manifest.modules.map(m => m.module),
    gitSha: git.gitSha,
    gitDirty: git.gitDirty,
    node: process.version,
  };
}

function parseArgs(argv) {
  const args = { command: 'verify', tag: null, json: false };
  const positional = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--tag') { args.tag = argv[++i] || ''; }
    else if (a.startsWith('--tag=')) { args.tag = a.slice(6); }
    else if (a === '--json') { args.json = true; }
    else if (!a.startsWith('--')) { positional.push(a); }
  }
  if (positional.length) args.command = positional[0];
  return args;
}

if (require.main === module) {
  const args = parseArgs(process.argv.slice(2));
  if (args.command === 'show') {
    console.log(JSON.stringify(showInfo(DEFAULT_ROOT), null, 2));
    process.exit(0);
  }
  if (args.command !== 'verify') {
    console.error(`Comando desconhecido: ${args.command} (use: show | verify)`);
    process.exit(2);
  }
  const res = validateVersioning(DEFAULT_ROOT, { tag: args.tag });
  if (args.json) {
    console.log(JSON.stringify(res, null, 2));
  } else {
    for (const c of res.checks) {
      console.log(`${c.ok ? '[OK]' : '[FAIL]'} ${c.name}: ${c.detail}`);
    }
    console.log(res.ok
      ? `\nversion-info OK (v${res.version}, build ${res.buildId}, BFRD ${res.contractStage})`
      : `\nversion-info FALHOU (${res.errors.length} erro(s))`);
  }
  process.exit(res.ok ? 0 : 1);
}

module.exports = {
  DEFAULT_ROOT,
  SEMVER_RE,
  DATE_RE,
  gitInfo,
  changelogHasVersion,
  validateVersioning,
  showInfo,
};
