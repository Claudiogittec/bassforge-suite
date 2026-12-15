#!/usr/bin/env node
/**
 * Extrai as notas de release do CHANGELOG.md para a versão atual (ou informada).
 *
 * Uso:
 *   node scripts/release-notes.js
 *   node scripts/release-notes.js --tag v1.4.0
 *   node scripts/release-notes.js --version 1.4.0 --out release-notes.md
 */
'use strict';

const fs = require('fs');
const path = require('path');

const DEFAULT_ROOT = path.resolve(__dirname, '..');

function readLF(filePath) {
  return fs.readFileSync(filePath, 'utf8').replace(/\r\n/g, '\n');
}

function extractReleaseNotes(root, version) {
  const txt = readLF(path.join(root, 'CHANGELOG.md'));
  const escaped = String(version).replace(/\./g, '\\.');
  const startRe = new RegExp(`^## \\[${escaped}\\]`, 'm');
  const startMatch = startRe.exec(txt);
  if (!startMatch) throw new Error(`CHANGELOG.md sem seção ## [${version}]`);
  const rest = txt.slice(startMatch.index);
  const nextIdx = rest.slice(3).search(/^## \[/m);
  const section = nextIdx >= 0 ? rest.slice(0, nextIdx + 3) : rest;
  return section.replace(/\s+$/, '') + '\n';
}

function parseArgs(argv) {
  const args = { version: null, tag: null, out: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--version') args.version = argv[++i] || '';
    else if (a === '--tag') args.tag = argv[++i] || '';
    else if (a === '--out') args.out = argv[++i] || '';
  }
  return args;
}

if (require.main === module) {
  try {
    const root = DEFAULT_ROOT;
    const args = parseArgs(process.argv.slice(2));
    let version = args.version;
    if (!version && args.tag) version = String(args.tag).replace(/^v/, '');
    if (!version) {
      const rec = JSON.parse(readLF(path.join(root, 'version.json')));
      version = rec.version;
    }
    if (args.tag) {
      const expected = `v${version}`;
      if (args.tag !== expected) throw new Error(`tag ${args.tag} != ${expected}`);
    }
    const notes = extractReleaseNotes(root, version);
    if (args.out) {
      fs.writeFileSync(path.resolve(process.cwd(), args.out), notes, 'utf8');
      console.log(`Notas de release v${version} gravadas em ${args.out}`);
    } else {
      process.stdout.write(notes);
    }
    process.exit(0);
  } catch (err) {
    console.error(`release-notes: ${err.message}`);
    process.exit(1);
  }
}

module.exports = { DEFAULT_ROOT, extractReleaseNotes };
