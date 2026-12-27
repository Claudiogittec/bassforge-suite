#!/usr/bin/env node
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const CATALOG_PATH = path.join(ROOT, 'tools', 'assembly_engine', 'catalog_395.json');
const REPORTS_DIR = path.join(ROOT, 'tools', 'assembly_engine', 'reports');

const SUMMARIES = [
  { file: '01_sealed_family_summary.json', expected: 8 },
  { file: '02_vented_family_summary.json', expected: 20 },
  { file: '03_04_bandpass_family_summary.json', expected: 12 },
  { file: '06_08_planar_freeair_summary.json', expected: 10 },
];

let passed = 0;
function check(label, fn) {
  fn();
  passed++;
  console.log(`  PASS: ${label}`);
}

console.log('=== BassForge Assembly Engine v1.0 Tests (50/50 All Reference Enclosures) ===');

check('AE-01: catalog_395.json indexes 395 images across 53 variants / 8 families', () => {
  assert.ok(fs.existsSync(CATALOG_PATH), 'catalog_395.json missing');
  const cat = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8'));
  assert.strictEqual(cat.schema, 'bassforge-assembly-catalog/v1');
  assert.strictEqual(cat.total_images, 395);
  assert.strictEqual(cat.total_variants, 53);
  assert.strictEqual(cat.total_families, 8);
});

let totalProven = 0;
for (const sMeta of SUMMARIES) {
  const sPath = path.join(REPORTS_DIR, sMeta.file);
  check(`AE-F: ${sMeta.file} proves ${sMeta.expected}/${sMeta.expected} variants`, () => {
    assert.ok(fs.existsSync(sPath), `missing summary ${sMeta.file}`);
    const summary = JSON.parse(fs.readFileSync(sPath, 'utf8'));
    assert.strictEqual(summary.schema, 'bassforge-assembly-family-summary/v1');
    assert.strictEqual(summary.total_variants, sMeta.expected);
    assert.strictEqual(summary.proven_variants, sMeta.expected);
    assert.strictEqual(summary.all_passed, true);

    for (const v of summary.variants) {
      const rPath = path.join(REPORTS_DIR, v.report);
      assert.ok(fs.existsSync(rPath), `missing report ${v.report}`);
      const rep = JSON.parse(fs.readFileSync(rPath, 'utf8'));
      assert.strictEqual(rep.status, 'PROVEN', `${v.template_id} not PROVEN`);
      assert.strictEqual(rep.all_proofs_passed, true, `${v.template_id} failed proofs`);
      assert.ok(rep.assembly_guide.length >= 2, `${v.template_id} empty guide`);
      assert.strictEqual(rep.proofs['P-01'].pass, true, `${v.template_id} P-01`);
      assert.strictEqual(rep.proofs['P-02'].pass, true, `${v.template_id} P-02`);
      assert.strictEqual(rep.proofs['P-02'].collisions.length, 0, `${v.template_id} collisions`);
      assert.strictEqual(rep.proofs['P-03'].pass, true, `${v.template_id} P-03`);
      assert.strictEqual(rep.proofs['P-04'].pass, true, `${v.template_id} P-04`);
      assert.strictEqual(rep.proofs['P-05'].pass, true, `${v.template_id} P-05`);
      assert.ok(rep.proofs['P-05'].max_edge_error_mm <= 0.05, `${v.template_id} envelope`);
      totalProven++;
    }
  });
}

check('AE-50: total proven reference enclosure molds == 50/50', () => {
  assert.strictEqual(totalProven, 50);
});

console.log(`ALL ${passed}/6 Assembly Engine v1.0 checks PASSED (${totalProven}/50 PROVEN molds).`);
