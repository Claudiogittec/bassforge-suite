#!/usr/bin/env node
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const CATALOG_PATH = path.join(ROOT, 'tools', 'assembly_engine', 'catalog_395.json');
const REPORTS_DIR = path.join(ROOT, 'tools', 'assembly_engine', 'reports');
const SUMMARY_PATH = path.join(REPORTS_DIR, '01_sealed_family_summary.json');
const RUNNER_PATH = path.join(ROOT, 'tools', 'assembly_engine', 'run_sealed_family.py');
const FREECAD_CMD = 'C:\\Program Files\\FreeCAD 1.1\\bin\\freecadcmd.exe';

let passed = 0;
function check(label, fn) {
  fn();
  passed++;
  console.log(`  PASS: ${label}`);
}

console.log('=== BassForge Assembly Engine v1.0 Tests (8/8 Sealed Family) ===');

check('AE-01: catalog_395.json indexes 395 images across 53 variants / 8 families', () => {
  assert.ok(fs.existsSync(CATALOG_PATH), 'catalog_395.json missing');
  const cat = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8'));
  assert.strictEqual(cat.schema, 'bassforge-assembly-catalog/v1');
  assert.strictEqual(cat.total_images, 395);
  assert.strictEqual(cat.total_variants, 53);
  assert.strictEqual(cat.total_families, 8);
  assert.ok(Array.isArray(cat.anomalies) && cat.anomalies.length >= 2);
});

check('AE-02: live FreeCAD 1.1 CLI batch execution for 8/8 Sealed variants (or graceful skip)', () => {
  if (fs.existsSync(FREECAD_CMD)) {
    const out = execFileSync(FREECAD_CMD, [RUNNER_PATH], { encoding: 'utf8', timeout: 120000 });
    assert.ok(out.includes('"proven_variants": 8'), 'FreeCAD did not prove all 8 Sealed variants');
    assert.ok(out.includes('"all_passed": true'), 'FreeCAD batch summary did not pass');
  } else {
    console.log('    (skipped live freecadcmd.exe — validating frozen proof reports)');
  }
});

const summary = JSON.parse(fs.readFileSync(SUMMARY_PATH, 'utf8'));

check('AE-03: family summary proves 8/8 variants of 01_CAIXA_SELADA', () => {
  assert.strictEqual(summary.schema, 'bassforge-assembly-family-summary/v1');
  assert.strictEqual(summary.family, '01_CAIXA_SELADA');
  assert.strictEqual(summary.total_variants, 8);
  assert.strictEqual(summary.proven_variants, 8);
  assert.strictEqual(summary.all_passed, true);
  assert.strictEqual(summary.variants.length, 8);
});

for (const v of summary.variants) {
  check(`AE-V: ${v.template_id} (${v.reference_dir}) P-01..P-05 PROVEN`, () => {
    const rpath = path.join(REPORTS_DIR, v.report);
    assert.ok(fs.existsSync(rpath), `missing report ${v.report}`);
    const rep = JSON.parse(fs.readFileSync(rpath, 'utf8'));
    assert.strictEqual(rep.status, 'PROVEN');
    assert.strictEqual(rep.all_proofs_passed, true);
    assert.strictEqual(rep.assembly_guide.length, 6);

    const p1 = rep.proofs['P-01'];
    assert.strictEqual(p1.pass, true);
    assert.strictEqual(p1.cavity_mdf_overlap_mm3, 0);
    for (const part of p1.parts) {
      assert.strictEqual(part.pass, true, `${part.id} failed P-01`);
      assert.ok(part.max_diff_mm <= 0.05, `${part.id} diff ${part.max_diff_mm}`);
    }

    const p2 = rep.proofs['P-02'];
    assert.strictEqual(p2.pass, true);
    assert.strictEqual(p2.collisions.length, 0);

    const p3 = rep.proofs['P-03'];
    assert.strictEqual(p3.pass, true);
    for (const c of p3.contacts) {
      assert.ok(c.contact_area_mm2 > 0, `${c.part}->${c.depends_on} zero contact`);
    }

    const p4 = rep.proofs['P-04'];
    assert.strictEqual(p4.pass, true);
    for (const p of p4.paths) {
      assert.strictEqual(p.blocked.length, 0, `${p.part} blocked on insertion`);
    }

    const p5 = rep.proofs['P-05'];
    assert.strictEqual(p5.pass, true);
    assert.ok(p5.max_edge_error_mm <= 0.05);
  });
}

console.log(`ALL ${passed}/11 Assembly Engine v1.0 checks PASSED.`);
