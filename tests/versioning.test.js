#!/usr/bin/env node
/**
 * BassForge SUITE — suíte de versionamento e rastreabilidade.
 *
 * Valida:
 *   1. version.json == package.json e entrada no CHANGELOG
 *   2. manifesto BFRD (engineering/bfrd/VERSIONS.json) coerente com CONTRACT.md e io.js
 *   3. artefatos HTML embutem versão, build id determinístico e estágio do contrato
 *   4. scripts/version-info.js verify (tag correta passa; tag errada falha)
 *   5. scripts/release-notes.js extrai a seção correta do CHANGELOG
 *
 * Uso: node tests/versioning.test.js
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const build = require(path.join(ROOT, 'scripts', 'build.js'));
const versionInfo = require(path.join(ROOT, 'scripts', 'version-info.js'));
const releaseNotes = require(path.join(ROOT, 'scripts', 'release-notes.js'));

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`  [PASS] ${name}`);
  } catch (err) {
    failed += 1;
    console.error(`  [FAIL] ${name}: ${err.message}`);
  }
}

function readLF(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n');
}

console.log('');
console.log('===============================================================');
console.log('  BassForge SUITE — VERSIONING & TRACEABILITY');
console.log('===============================================================');

const versionRecord = JSON.parse(readLF('version.json'));
const packageRecord = JSON.parse(readLF('package.json'));
const manifest = JSON.parse(readLF('engineering/bfrd/VERSIONS.json'));
const version = versionRecord.version;

test('1.1 version.json e package.json sincronizados com semver e data ISO', () => {
  assert(versionInfo.SEMVER_RE.test(version), `semver inválida: ${version}`);
  assert.strictEqual(packageRecord.version, version, 'package.json != version.json');
  assert.strictEqual(packageRecord.private, true, 'package.json deve ser private');
  assert(versionInfo.DATE_RE.test(versionRecord.released), `released inválido: ${versionRecord.released}`);
  assert(String(versionRecord.notes || '').includes(`v${version}`), 'notes não cita a versão');
});

test('1.2 CHANGELOG contém a seção da versão atual', () => {
  assert(versionInfo.changelogHasVersion(ROOT, version), `CHANGELOG sem ## [${version}]`);
  const section = releaseNotes.extractReleaseNotes(ROOT, version);
  assert(section.startsWith(`## [${version}]`), 'notas extraídas começam na seção esperada');
  assert(section.length > 40, 'seção do CHANGELOG não pode ser vazia');
});

test('2.1 manifesto BFRD coerente com CONTRACT.md e io.js', () => {
  assert.strictEqual(manifest.schema, 'bassforge-bfrd-versions/v1');
  assert.strictEqual(manifest.contract.stage, `v${manifest.contract.latest_adendo}`);
  const ioJs = readLF('tools/bfrd-reference/io.js');
  const ioMatch = ioJs.match(/const\s+CONTRACT_VERSION\s*=\s*'([^']+)'/);
  assert(ioMatch && ioMatch[1] === manifest.contract.base, 'CONTRACT_VERSION de io.js diverge de manifest.contract.base');
  const contractMd = readLF('engineering/bfrd/BFRD-01-CONTRACT.md');
  for (const m of manifest.modules) {
    assert(contractMd.includes(`Adendo v${m.adendo}`), `CONTRACT.md sem Adendo v${m.adendo}`);
    assert(Array.isArray(m.tests) && m.tests.length > 0, `módulo ${m.module} sem testes`);
    for (const rel of m.tests) {
      assert(fs.existsSync(path.join(ROOT, rel)), `teste ausente: ${rel}`);
    }
  }
  const latest = manifest.modules[manifest.modules.length - 1];
  assert.strictEqual(latest.adendo, manifest.contract.latest_adendo, 'último módulo != latest_adendo');
});

test('3.1 HTMLs embutem BF_APP_VERSION, BF_BUILD_ID e BF_CONTRACT_STAGE', () => {
  const buildId = build.computeBuildId(ROOT);
  assert(/^[0-9a-f]{12}$/.test(buildId), `build id inválido: ${buildId}`);
  const indexHtml = readLF('index.html');
  const dbHtml = readLF('drivers-db.html');
  assert(indexHtml.includes(`const BF_APP_VERSION = ${JSON.stringify(version)};`), 'index sem BF_APP_VERSION');
  assert(indexHtml.includes(`const BF_BUILD_ID = ${JSON.stringify(buildId)};`), 'index sem BF_BUILD_ID atual');
  assert(indexHtml.includes(`const BF_CONTRACT_STAGE = ${JSON.stringify(manifest.contract.stage)};`), 'index sem BF_CONTRACT_STAGE');
  for (const [label, html] of [['index.html', indexHtml], ['drivers-db.html', dbHtml]]) {
    assert(html.includes(`<meta name="bf-app-version" content="${version}">`), `${label} sem meta bf-app-version`);
    assert(html.includes(`<meta name="bf-build-id" content="${buildId}">`), `${label} sem meta bf-build-id`);
    assert(html.includes(`<meta name="bf-contract-stage" content="${manifest.contract.stage}">`), `${label} sem meta bf-contract-stage`);
  }
});

test('3.2 build id é determinístico e build --check confirma paridade', () => {
  const id1 = build.computeBuildId(ROOT);
  const id2 = build.computeBuildId(ROOT);
  assert.strictEqual(id1, id2, 'build id não determinístico');
  const parity = build.verifyBuild(ROOT);
  assert.strictEqual(parity.ok, true, 'verifyBuild retornou mismatch');
  assert.strictEqual(parity.buildId, id1, 'verifyBuild.buildId divergente');
  assert.strictEqual(parity.contractStage, manifest.contract.stage, 'verifyBuild.contractStage divergente');
});

test('4.1 version-info verify aceita o estado atual e tag correspondente', () => {
  const res = versionInfo.validateVersioning(ROOT, { tag: `v${version}` });
  assert.strictEqual(res.ok, true, `verify falhou: ${res.errors.join('; ')}`);
  assert(res.checks.length >= 6, 'esperado ao menos 6 checagens');
});

test('4.2 version-info verify rejeita tag divergente', () => {
  const res = versionInfo.validateVersioning(ROOT, { tag: 'v0.0.0' });
  assert.strictEqual(res.ok, false, 'tag divergente deve falhar');
  assert(res.errors.some(e => /release tag/.test(e)), 'erro deve citar release tag');
});

test('5.1 release-notes extrai exatamente a seção da versão atual', () => {
  const notes = releaseNotes.extractReleaseNotes(ROOT, version);
  assert(notes.includes(`## [${version}]`), 'cabeçalho ausente');
  const nextHeading = notes.slice(3).search(/^## \[/m);
  assert.strictEqual(nextHeading, -1, 'notas vazaram para a seção seguinte');
});

test('5.2 version-info show reporta build id, contrato e git sha', () => {
  const info = versionInfo.showInfo(ROOT);
  assert.strictEqual(info.version, version);
  assert.strictEqual(info.buildId, build.computeBuildId(ROOT));
  assert.strictEqual(info.contractStage, manifest.contract.stage);
  assert(typeof info.gitSha === 'string' && info.gitSha.length > 0, 'gitSha ausente');
});

console.log('---------------------------------------------------------------');
console.log(`  RESULTADO: ${passed} passed, ${failed} failed`);
console.log('---------------------------------------------------------------');
process.exit(failed > 0 ? 1 : 0);
