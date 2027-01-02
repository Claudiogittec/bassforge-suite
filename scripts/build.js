#!/usr/bin/env node
/**
 * BassForge Zero-Dependency Modular Assembler
 * Compiles src/ modules into standalone 100% offline index.html & drivers-db.html.
 *
 * Usage:
 *   node scripts/build.js           # Build index.html & drivers-db.html in repo root
 *   node scripts/build.js --mirror  # Build + optional best-effort mirror to ../bassforge-pro-x
 *   node scripts/build.js --check   # Verify src/ matches built HTML byte-for-byte (LF-normalized)
 */

'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DEFAULT_ROOT = path.resolve(__dirname, '..');

const SIM_MODULES = [
  '00-constants.js',
  '01-presets-analysis.js',
  '02-drivers-bridge.js',
  'topologies/registry.js',
  'topologies/free-air.js',
  'topologies/sealed.js',
  'topologies/bass-reflex.js',
  'topologies/bp4.js',
  'topologies/bp6.js',
  'topologies/planar.js',
  '03a-auto-design-ports.js',
  '03b-physics-bp-planar.js',
  '03c-physics-solver.js',
  '03d-physics-curves.js',
  '03e-enclosure-optimizer.js',
  '04-charts-canvas.js',
  '05a-cad-floors-autofix.js',
  '05b-cad-validator.js',
  '05c-cad-routing-bom.js',
  '05d-port-solver.js',
  '06-cad-pgs-3d.js',
  '06e-cad-views-2d-3d.js',
  '06b-cad-planar-channel.js',
  '06d-cad-collider.js',
  '06c-cad-webgl-3d.js',
  '07a-export-dossier-json.js',
  '07b-export-dxf-obj.js',
  '07c-export-freecad.js',
  '08-electrical-dsp.js',
  '08b-zma-metrology.js',
  '09-shell-wizard.js'
];

function normLF(str) {
  return String(str).replace(/\r\n/g, '\n');
}

function sha256(str) {
  return crypto.createHash('sha256').update(str, 'utf8').digest('hex');
}

function readUtf8LF(filePath) {
  return normLF(fs.readFileSync(filePath, 'utf8'));
}

function loadVersionRecord(root = DEFAULT_ROOT) {
  const file = path.join(root, 'version.json');
  const record = JSON.parse(readUtf8LF(file));
  if (!record || typeof record.version !== 'string' || !record.version.trim()) {
    throw new Error('version.json must define a non-empty version string');
  }
  return record;
}

function loadAppVersion(root = DEFAULT_ROOT) {
  return loadVersionRecord(root).version.trim();
}

function loadContractManifest(root = DEFAULT_ROOT) {
  const file = path.join(root, 'engineering', 'bfrd', 'VERSIONS.json');
  if (!fs.existsSync(file)) throw new Error('engineering/bfrd/VERSIONS.json not found');
  const record = JSON.parse(readUtf8LF(file));
  if (!record || record.schema !== 'bassforge-bfrd-versions/v1') {
    throw new Error('Invalid BFRD versions manifest schema');
  }
  const contract = record.contract || {};
  if (!contract.stage || !contract.base || !contract.latest_adendo) {
    throw new Error('BFRD versions manifest missing contract.stage/base/latest_adendo');
  }
  return record;
}

function buildIdInputs() {
  return [
    'version.json',
    'manifest.webmanifest',
    'engineering/bfrd/VERSIONS.json',
    'engineering/bfrd/BFRD-01.json',
    'scripts/build.js',
    'src/data/drivers-catalog.json',
    'src/sim/template.html',
    'src/sim/styles.css',
    ...SIM_MODULES.map(name => path.join('src', 'sim', name).split(path.sep).join('/')),
    'src/db/template.html',
    'src/db/styles.css',
    'src/db/app.js',
  ];
}

function computeBuildId(root = DEFAULT_ROOT) {
  const hash = crypto.createHash('sha256');
  for (const rel of buildIdInputs()) {
    const file = path.join(root, rel);
    hash.update(rel);
    hash.update('\0');
    hash.update(readUtf8LF(file));
    hash.update('\0');
  }
  return hash.digest('hex').slice(0, 12);
}

function loadBfrd01Record(root = DEFAULT_ROOT) {
  const file = path.join(root, 'engineering', 'bfrd', 'BFRD-01.json');
  const record = JSON.parse(readUtf8LF(file));
  if (record.id !== 'BFRD-01' || record.schema !== 'bassforge-bfrd-reference/v1') throw new Error('Invalid canonical BFRD-01 record');
  const requiredUnits = { Fs: 'Hz', Re: 'ohm', Qes: '1', Qms: '1', Mms: 'kg', Sd: 'm2', Xmax: 'm', Le: 'H', BL: 'T.m' };
  for (const [key, unit] of Object.entries(requiredUnits)) {
    const quantity = record.params && record.params[key];
    if (!quantity || !Number.isFinite(quantity.value) || quantity.unit !== unit) {
      throw new Error(`Canonical BFRD-01 parameter ${key} must be finite and expressed in ${unit}`);
    }
  }
  for (const [key, unit] of Object.entries({ P0: 'Pa', rho0: 'kg/m3', c0: 'm/s', T: 'degC' })) {
    const quantity = record.environment && record.environment[key];
    if (!quantity || !Number.isFinite(quantity.value) || quantity.unit !== unit) {
      throw new Error(`Canonical BFRD-01 environment ${key} must be finite and expressed in ${unit}`);
    }
  }
  return record;
}
function deriveBfrdVasL(record) {
  const p = record.params, e = record.environment;
  const omega = 2 * Math.PI * p.Fs.value;
  const cms = 1 / (omega * omega * p.Mms.value);
  return e.rho0.value * e.c0.value ** 2 * p.Sd.value ** 2 * cms * 1000;
}
function buildBfrdCatalogEntry(record, id) {
  const p = record.params, nominal = record.metadata;
  return {
    id, brand: record.brand, model: record.model, series: 'Engineering Reference',
    year: Number(record.freeze_date.slice(0, 4)), diameter_in: nominal.nominal_diameter.value,
    znom: nominal.nominal_impedance.value, pe: nominal.rated_power_rms.value,
    sd: p.Sd.value * 10000, fs: p.Fs.value, vas: deriveBfrdVasL(record),
    qes: p.Qes.value, qms: p.Qms.value, xmax: p.Xmax.value * 1000,
    re: p.Re.value, le: p.Le.value * 1000, hvc: 0, hgap: 0,
    mms_cat: p.Mms.value * 1000, bl_cat: p.BL.value, origin: 'synthetic_reference',
    reference_id: record.id, spec_version: record.spec_version, spec_class: record.spec_class,
    validated_domains: record.validated_domains, pending_domains: record.pending_domains,
    qts: (p.Qes.value * p.Qms.value) / (p.Qes.value + p.Qms.value)
  };
}
function buildFactoryCatalog(root = DEFAULT_ROOT) {
  const catalogPath = path.join(root, 'src', 'data', 'drivers-catalog.json');
  const catalog = JSON.parse(readUtf8LF(catalogPath));
  if (!Array.isArray(catalog)) throw new Error('src/data/drivers-catalog.json must be an array');
  const record = loadBfrd01Record(root);
  const duplicate = catalog.filter(d =>
    String(d.reference_id || '').toUpperCase() === record.id
    || (String(d.brand || '').trim().toLowerCase() === record.brand.toLowerCase()
      && String(d.model || '').trim().toLowerCase() === record.model.toLowerCase())
  );
  if (duplicate.length) throw new Error('BFRD-01 already exists in factory catalog; refusing duplicate insertion');
  const nextId = catalog.reduce((max, d) => Math.max(max, Number(d.id) || 0), 0) + 1;
  catalog.push(buildBfrdCatalogEntry(record, nextId));
  catalog.sort((a, b) => {
    const br = String(a.brand || '').localeCompare(String(b.brand || ''), 'pt-BR', { numeric: true, sensitivity: 'base' });
    if (br !== 0) return br;
    return String(a.model || '').localeCompare(String(b.model || ''), 'pt-BR', { numeric: true, sensitivity: 'base' });
  });
  return catalog;
}
function buildBfrdPreset(record) {
  const p = record.params, b = record.simulator_box, n = record.metadata;
  const preset = {
    name: record.name + ' (BFRD-01)', dia: n.nominal_diameter.value,
    Fs: p.Fs.value, Qms: p.Qms.value, Qes: p.Qes.value, Re: p.Re.value,
    Sd: p.Sd.value * 10000, Vas: deriveBfrdVasL(record), Xmax: p.Xmax.value * 1000,
    Pe: n.rated_power_rms.value, Vsub: b.Vsub.value, type: b.type,
    Vb: b.Vb.value, Fb: b.Fb.value, numDucts: b.numDucts,
    ductDia: b.ductDiameter.value, ductThick: b.ductWall.value, hpf: b.hpf.value,
    Le: p.Le.value * 1000, Znom: n.nominal_impedance.value, ql: b.Ql.value,
    mms_cat: p.Mms.value * 1000, bl_cat: p.BL.value, manualTune: b.manualTune
  };
  if (b.portType) preset.portType = b.portType;
  if (b.slotW && b.slotW.value != null) preset.slotW = b.slotW.value;
  if (b.slotH && b.slotH.value != null) preset.slotH = b.slotH.value;
  if (b.slotOrient) preset.slotOrient = b.slotOrient;
  if (b.portRouting) preset.portRouting = b.portRouting;
  if (b.wlWidthA && b.wlWidthA.value != null) preset.wlWidthA = b.wlWidthA.value;
  if (b.wlHeightB && b.wlHeightB.value != null) preset.wlHeightB = b.wlHeightB.value;
  if (b.wlThickness && b.wlThickness.value != null) preset.wlThickness = b.wlThickness.value;
  if (b.hpfType) preset.hpfType = b.hpfType;
  if (typeof b.hpfEnabled === 'boolean') preset.hpfEnabled = b.hpfEnabled;
  return preset;
}

function buildSimHtml(root = DEFAULT_ROOT) {
  const simDir = path.join(root, 'src', 'sim');
  const tpl = readUtf8LF(path.join(simDir, 'template.html'));
  const css = readUtf8LF(path.join(simDir, 'styles.css'));
  const appVersion = loadAppVersion(root);
  const contract = loadContractManifest(root).contract;
  const buildId = computeBuildId(root);
  const record = loadBfrd01Record(root);
  const preset = buildBfrdPreset(record);
  const js = SIM_MODULES.map(name => readUtf8LF(path.join(simDir, name))).join('\n');
  const prelude = `const BF_APP_VERSION = ${JSON.stringify(appVersion)};
const BF_BUILD_ID = ${JSON.stringify(buildId)};
const BF_CONTRACT_STAGE = ${JSON.stringify(contract.stage)};
const BFRD01_RECORD = Object.freeze(${JSON.stringify(record)});
const BFRD01_PRESET = Object.freeze(${JSON.stringify(preset)});
`;
  const jsWithPrelude = js.replace(/^"use strict";/, () => `"use strict";\n${prelude}`);
  if (jsWithPrelude === js) throw new Error('SIM_MODULES first module must start with "use strict";');

  if (!tpl.includes('{{INLINE_CSS}}')) {
    throw new Error('src/sim/template.html missing {{INLINE_CSS}} placeholder');
  }
  if (!tpl.includes('{{INLINE_JS}}')) {
    throw new Error('src/sim/template.html missing {{INLINE_JS}} placeholder');
  }

  return normLF(
    tpl
      .replace('{{INLINE_CSS}}', () => css)
      .replace('{{INLINE_JS}}', () => jsWithPrelude)
      .split('{{APP_VERSION}}').join(appVersion)
      .split('{{BUILD_ID}}').join(buildId)
      .split('{{CONTRACT_STAGE}}').join(contract.stage)
  );
}

function buildDbHtml(root = DEFAULT_ROOT) {
  const dbDir = path.join(root, 'src', 'db');
  const catalogPath = path.join(root, 'src', 'data', 'drivers-catalog.json');
  const tpl = readUtf8LF(path.join(dbDir, 'template.html'));
  const css = readUtf8LF(path.join(dbDir, 'styles.css'));
  const catalogRaw = JSON.stringify(buildFactoryCatalog(root), null, 2);
  const appJs = readUtf8LF(path.join(dbDir, 'app.js'));

  const parsedCatalog = JSON.parse(catalogRaw);
  if (!Array.isArray(parsedCatalog) || parsedCatalog.length === 0) {
    throw new Error('src/data/drivers-catalog.json must be a non-empty JSON array');
  }

  if (!tpl.includes('{{INLINE_CSS}}')) {
    throw new Error('src/db/template.html missing {{INLINE_CSS}} placeholder');
  }
  if (!tpl.includes('{{CATALOG_JSON}}')) {
    throw new Error('src/db/template.html missing {{CATALOG_JSON}} placeholder');
  }
  if (!tpl.includes('{{INLINE_JS}}')) {
    throw new Error('src/db/template.html missing {{INLINE_JS}} placeholder');
  }

  const appVersion = loadAppVersion(root);
  const contract = loadContractManifest(root).contract;
  const buildId = computeBuildId(root);
  return normLF(
    tpl
      .replace('{{INLINE_CSS}}', () => css)
      .replace('{{CATALOG_JSON}}', () => catalogRaw)
      .replace('{{INLINE_JS}}', () => appJs)
      .split('{{APP_VERSION}}').join(appVersion)
      .split('{{BUILD_ID}}').join(buildId)
      .split('{{CONTRACT_STAGE}}').join(contract.stage)
  );
}

function syncVersionFiles(root = DEFAULT_ROOT) {
  const appVersion = loadAppVersion(root);
  const swPath = path.join(root, 'sw.js');
  const landingPath = path.join(root, 'landing.html');

  const swEol = detectEol(swPath);
  const swRaw = readUtf8LF(swPath);
  const swRe = /const CACHE_NAME = 'bassforge-pwa-v[^']+';/;
  if (!swRe.test(swRaw)) throw new Error('sw.js missing CACHE_NAME = \'bassforge-pwa-v...\'');
  const swNext = swRaw.replace(swRe, () => `const CACHE_NAME = 'bassforge-pwa-v${appVersion}';`);
  if (swNext !== swRaw) fs.writeFileSync(swPath, applyEol(swNext, swEol), 'utf8');

  const landingEol = detectEol(landingPath);
  const landingRaw = readUtf8LF(landingPath);
  const badgeRe = /<span class="app-ver"[^>]*>v[^<]+<\/span>/;
  const constRe = /const BF_APP_VERSION = '[^']+';/;
  if (!badgeRe.test(landingRaw)) throw new Error('landing.html missing <span class="app-ver">v...</span>');
  if (!constRe.test(landingRaw)) throw new Error('landing.html missing const BF_APP_VERSION = \'...\'');
  const landingNext = landingRaw
    .replace(badgeRe, () => `<span class="app-ver" title="Versão instalada">v${appVersion}</span>`)
    .replace(constRe, () => `const BF_APP_VERSION = '${appVersion}';`);
  if (landingNext !== landingRaw) fs.writeFileSync(landingPath, applyEol(landingNext, landingEol), 'utf8');

  return appVersion;
}

function verifyBuild(root = DEFAULT_ROOT) {
  const appVersion = loadAppVersion(root);
  const buildId = computeBuildId(root);
  const contractStage = loadContractManifest(root).contract.stage;
  const builtIndex = buildSimHtml(root);
  const builtDb = buildDbHtml(root);
  const diskIndex = readUtf8LF(path.join(root, 'index.html'));
  const diskDb = readUtf8LF(path.join(root, 'drivers-db.html'));
  const diskSw = readUtf8LF(path.join(root, 'sw.js'));
  const diskLanding = readUtf8LF(path.join(root, 'landing.html'));

  const indexBuiltHash = sha256(builtIndex);
  const indexDiskHash = sha256(diskIndex);
  const dbBuiltHash = sha256(builtDb);
  const dbDiskHash = sha256(diskDb);

  const indexMatch = indexBuiltHash === indexDiskHash;
  const dbMatch = dbBuiltHash === dbDiskHash;
  const swMatch = diskSw.includes(`const CACHE_NAME = 'bassforge-pwa-v${appVersion}';`);
  const landingMatch = diskLanding.includes(`>v${appVersion}</span>`)
    && diskLanding.includes(`const BF_APP_VERSION = '${appVersion}';`);

  return {
    ok: indexMatch && dbMatch && swMatch && landingMatch,
    appVersion,
    buildId,
    contractStage,
    indexMatch,
    dbMatch,
    swMatch,
    landingMatch,
    indexHash: indexBuiltHash,
    indexDiskHash,
    dbHash: dbBuiltHash,
    dbDiskHash
  };
}

function detectEol(filePath) {
  if (!fs.existsSync(filePath)) return '\n';
  const raw = fs.readFileSync(filePath, 'utf8');
  return raw.includes('\r\n') ? '\r\n' : '\n';
}

function applyEol(lfStr, eol) {
  return eol === '\r\n' ? lfStr.replace(/\n/g, '\r\n') : lfStr;
}

function runBuild(options = {}) {
  const root = options.root || DEFAULT_ROOT;
  const mirror = Boolean(options.mirror);

  syncVersionFiles(root);
  const builtIndexLF = buildSimHtml(root);
  const builtDbLF = buildDbHtml(root);

  const indexTarget = path.join(root, 'index.html');
  const dbTarget = path.join(root, 'drivers-db.html');

  const indexBytes = applyEol(builtIndexLF, detectEol(indexTarget));
  const dbBytes = applyEol(builtDbLF, detectEol(dbTarget));

  fs.writeFileSync(indexTarget, indexBytes, 'utf8');
  fs.writeFileSync(dbTarget, dbBytes, 'utf8');

  let mirroredTo = null;
  if (mirror) {
    const mirrorDir = path.resolve(root, '..', 'bassforge-pro-x');
    if (fs.existsSync(mirrorDir)) {
      fs.writeFileSync(path.join(mirrorDir, 'index.html'), indexBytes, 'utf8');
      fs.writeFileSync(path.join(mirrorDir, 'drivers-db.html'), dbBytes, 'utf8');
      for (const extra of ['landing.html', 'version.json', 'sw.js', 'manifest.webmanifest']) {
        const srcExtra = path.join(root, extra);
        if (fs.existsSync(srcExtra)) {
          fs.copyFileSync(srcExtra, path.join(mirrorDir, extra));
        }
      }
      mirroredTo = mirrorDir;
    } else {
      console.warn(`[build --mirror] Diretório espelho opcional não encontrado: ${mirrorDir} (build concluído sem espelhar)`);
    }
  }

  return {
    indexBytes: Buffer.byteLength(indexBytes, 'utf8'),
    dbBytes: Buffer.byteLength(dbBytes, 'utf8'),
    mirroredTo
  };
}

if (require.main === module) {
  const args = new Set(process.argv.slice(2));
  if (args.has('--check')) {
    const res = verifyBuild(DEFAULT_ROOT);
    console.log(`build --check (v${res.appVersion}, build ${res.buildId}, BFRD ${res.contractStage}): index.html=${res.indexMatch ? 'MATCH' : 'MISMATCH'} (${res.indexHash.slice(0, 12)}) | drivers-db.html=${res.dbMatch ? 'MATCH' : 'MISMATCH'} (${res.dbHash.slice(0, 12)}) | sw.js=${res.swMatch ? 'MATCH' : 'MISMATCH'} | landing.html=${res.landingMatch ? 'MATCH' : 'MISMATCH'}`);
    process.exit(res.ok ? 0 : 1);
  } else {
    const mirror = args.has('--mirror');
    const res = runBuild({ root: DEFAULT_ROOT, mirror });
    console.log(`Built index.html (${res.indexBytes} B) and drivers-db.html (${res.dbBytes} B)${res.mirroredTo ? ` + mirrored to ${res.mirroredTo}` : ''}`);
  }
}

module.exports = {
  SIM_MODULES,
  loadVersionRecord,
  loadAppVersion,
  loadContractManifest,
  computeBuildId,
  syncVersionFiles,
  loadBfrd01Record,
  deriveBfrdVasL,
  buildBfrdCatalogEntry,
  buildFactoryCatalog,
  buildBfrdPreset,
  buildSimHtml,
  buildDbHtml,
  verifyBuild,
  runBuild
};
