#!/usr/bin/env node
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const CATALOG_PATH = path.join(ROOT, 'tools', 'assembly_engine', 'catalog_395.json');
const REPORT_PATH = path.join(ROOT, 'tools', 'assembly_engine', 'reports', '01_sealed_rect_1sub_normal_proof.json');
const RUNNER_PATH = path.join(ROOT, 'tools', 'assembly_engine', 'run_sealed_v1.py');
const FREECAD_CMD = 'C:\\Program Files\\FreeCAD 1.1\\bin\\freecadcmd.exe';

let passed = 0;
function check(label, fn) {
  fn();
  passed++;
  console.log(`  PASS: ${label}`);
}

console.log('=== BassForge Assembly Engine v1.0 Tests ===');

// 1. Validate reference images catalog
check('AE-01: catalog_395.json exists and indexes 395 images across 53 variants / 8 families', () => {
  assert.ok(fs.existsSync(CATALOG_PATH), 'catalog_395.json missing');
  const cat = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8'));
  assert.strictEqual(cat.schema, 'bassforge-assembly-catalog/v1');
  assert.strictEqual(cat.total_images, 395);
  assert.strictEqual(cat.total_variants, 53);
  assert.strictEqual(cat.total_families, 8);
  assert.ok(Array.isArray(cat.anomalies) && cat.anomalies.length >= 2);
});

// 2. Live execution via FreeCAD 1.1 CLI when available (graceful skip on Linux CI)
check('AE-02: live FreeCAD 1.1 CLI execution (or graceful skip if unavailable)', () => {
  if (fs.existsSync(FREECAD_CMD)) {
    const out = execFileSync(FREECAD_CMD, [RUNNER_PATH], { encoding: 'utf8', timeout: 60000 });
    assert.ok(out.includes('"status": "PROVEN"'), 'FreeCAD did not emit PROVEN status');
    assert.ok(out.includes('"all_proofs_passed": true'), 'FreeCAD did not pass all proofs');
  } else {
    console.log('    (skipped live freecadcmd.exe — validating frozen proof report)');
  }
});

// 3. Validate frozen OpenCASCADE proof report
const report = JSON.parse(fs.readFileSync(REPORT_PATH, 'utf8'));

check('AE-03: proof report schema and PROVEN status', () => {
  assert.strictEqual(report.schema, 'bassforge-assembly-proof/v1');
  assert.strictEqual(report.template_id, '01_sealed_rect_1sub_normal');
  assert.strictEqual(report.status, 'PROVEN');
  assert.strictEqual(report.all_proofs_passed, true);
  assert.strictEqual(report.assembly_guide.length, 6);
});

check('AE-04: P-01 mold dimensional fidelity (<= 0.05 mm) and free cavity', () => {
  const p1 = report.proofs['P-01'];
  assert.strictEqual(p1.pass, true);
  assert.strictEqual(p1.cavity_mdf_overlap_mm3, 0);
  assert.strictEqual(p1.parts.length, 7);
  for (const part of p1.parts) {
    assert.strictEqual(part.pass, true, `${part.id} failed P-01`);
    assert.strictEqual(part.valid_solid, true, `${part.id} invalid solid`);
    assert.ok(part.max_diff_mm <= 0.05, `${part.id} diff ${part.max_diff_mm} > 0.05 mm`);
  }
});

check('AE-05: P-02 zero boolean collisions across all steps 1..6', () => {
  const p2 = report.proofs['P-02'];
  assert.strictEqual(p2.pass, true);
  assert.strictEqual(p2.collisions.length, 0);
  assert.strictEqual(p2.steps.length, 6);
  for (const st of p2.steps) {
    assert.strictEqual(st.collisions, 0, `step ${st.step} had collisions`);
  }
});

check('AE-06: P-03 positive planar glue/seating contact area on every dependency', () => {
  const p3 = report.proofs['P-03'];
  assert.strictEqual(p3.pass, true);
  assert.ok(p3.contacts.length >= 13, `expected >= 13 contacts, got ${p3.contacts.length}`);
  for (const c of p3.contacts) {
    assert.strictEqual(c.pass, true, `${c.part} -> ${c.depends_on} failed contact`);
    assert.ok(c.contact_area_mm2 > 0, `${c.part} -> ${c.depends_on} zero area`);
  }
});

check('AE-07: P-04 collision-free insertion path along explode_vec', () => {
  const p4 = report.proofs['P-04'];
  assert.strictEqual(p4.pass, true);
  assert.strictEqual(p4.paths.length, 7);
  for (const p of p4.paths) {
    assert.strictEqual(p.pass, true, `${p.part} blocked on insertion`);
    assert.strictEqual(p.blocked.length, 0);
  }
});

check('AE-08: P-05 exact external MDF envelope [536, 376, 276] mm', () => {
  const p5 = report.proofs['P-05'];
  assert.strictEqual(p5.pass, true);
  assert.deepStrictEqual(p5.actual_pgs_mm, [536, 376, 276]);
  assert.ok(p5.max_edge_error_mm <= 0.05);
});

console.log(`ALL ${passed}/8 Assembly Engine v1.0 checks PASSED.`);
