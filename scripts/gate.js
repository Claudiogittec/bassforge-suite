#!/usr/bin/env node
/**
 * Gate unificado BassForge SUITE.
 *
 * Uso:
 *   node scripts/gate.js          # gate completo (build, versão, BFRD, Guardian, CAD)
 *   node scripts/gate.js --bfrd   # somente manifesto/versão + suítes BFRD (sem Guardian/CAD)
 */
'use strict';

const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');

const BFRD_STEPS = [
  { label: 'version-info verify', script: 'scripts/version-info.js', args: ['verify'] },
  { label: 'labels-governance', script: 'scripts/phase2-audit.js', args: ['--strict'] },
  { label: 'constants', script: 'tests/constants.test.js' },
  { label: 'planar-sensitivity', script: 'tests/planar-sensitivity.test.js' },
  { label: 'planar-radiation', script: 'tests/planar-radiation.test.js' },
  { label: 'strouhal', script: 'tests/strouhal.test.js' },
  { label: 'port-end-correction', script: 'tests/port-end-correction.test.js' },
  { label: 'bfrd-catalog', script: 'tests/bfrd-catalog.test.js' },
  { label: 'bfrd-reference', script: 'tests/bfrd-reference.test.js' },
  { label: 'bfrd-golden-master', script: 'tests/bfrd-golden-master.test.js' },
  { label: 'bfrd-module1-contract', script: 'tests/bfrd-module1-contract.test.js' },
  { label: 'bfrd-module2-freeair-sealed', script: 'tests/bfrd-module2-freeair-sealed.test.js' },
  { label: 'bfrd-module3-vented', script: 'tests/bfrd-module3-vented.test.js' },
  { label: 'bfrd-module4-bandpass-planar', script: 'tests/bfrd-module4-bandpass-planar.test.js' },
  { label: 'bfrd-reference-solver', script: 'tests/bfrd-reference-solver.test.js' },
  { label: 'versioning', script: 'tests/versioning.test.js' },
];

const FULL_STEPS = [
  { label: 'build --check', script: 'scripts/build.js', args: ['--check'] },
  ...BFRD_STEPS,
  { label: 'forensic-lote0-v15', script: 'tests/forensic-lote0-v15.test.js' },
  { label: 'forensic-lote1-v15', script: 'tests/forensic-lote1-v15.test.js' },
  { label: 'forensic-lote2-v15', script: 'tests/forensic-lote2-v15.test.js' },
  { label: 'forensic-lote3-v15', script: 'tests/forensic-lote3-v15.test.js' },
  { label: 'forensic-lote4-v15', script: 'tests/forensic-lote4-v15.test.js' },
  { label: 'forensic-lote5-v15', script: 'tests/forensic-lote5-v15.test.js' },
  { label: 'forensic-lote1-cad-p0', script: 'tests/forensic-lote1-cad-p0.test.js' },
  { label: 'cad-protocol-bp', script: 'tests/cad-protocol-bp.test.js' },
  { label: 'cad-protocol-bassreflex', script: 'tests/cad-protocol-bassreflex.test.js' },
  { label: 'cad-protocol-sealed-planar', script: 'tests/cad-protocol-sealed-planar.test.js' },
  { label: 'forensic-lote2-drivers-db', script: 'tests/forensic-lote2-drivers-db.test.js' },
  { label: 'forensic-lote3-metrology-pwa', script: 'tests/forensic-lote3-metrology-pwa.test.js' },
  { label: 'forensic-pwa-update', script: 'tests/forensic-pwa-update.test.js' },
  { label: 'forensic-lote4-physics-charts', script: 'tests/forensic-lote4-physics-charts.test.js' },
  { label: 'forensic-lote5-cad-ui', script: 'tests/forensic-lote5-cad-ui.test.js' },
  { label: 'forensic-faseA-cad', script: 'tests/forensic-faseA-cad.test.js' },
  { label: 'forensic-smart-collider', script: 'tests/forensic-smart-collider.test.js' },
  { label: 'forensic-faseB', script: 'tests/forensic-faseB.test.js' },
  { label: 'forensic-db-cadastro', script: 'tests/forensic-db-cadastro.test.js' },
  { label: 'forensic-sim-driver-load', script: 'tests/forensic-sim-driver-load.test.js' },
  { label: 'forensic-auto-design', script: 'tests/forensic-auto-design.test.js' },
  { label: 'forensic-wizard-f6', script: 'tests/forensic-wizard-f6.test.js' },
  { label: 'forensic-flow-to-pdf', script: 'tests/forensic-flow-to-pdf.test.js' },
  { label: 'forensic-factory-defaults', script: 'tests/forensic-factory-defaults.test.js' },
  { label: 'forensic-project-json', script: 'tests/forensic-project-json.test.js' },
  { label: 'forensic-cad-exporters', script: 'tests/forensic-cad-exporters.test.js' },
  { label: 'forensic-electrical-dsp', script: 'tests/forensic-electrical-dsp.test.js' },
  { label: 'forensic-zma-metrology', script: 'tests/forensic-zma-metrology.test.js' },
  { label: 'forensic-charts-canvas', script: 'tests/forensic-charts-canvas.test.js' },
  { label: 'wp17-charts-consolidation', script: 'tests/wp17-charts-consolidation.test.js' },
  { label: 'forensic-bfrd-parity', script: 'tests/forensic-bfrd-parity.test.js' },
  { label: 'guardian', script: 'tests/guardian.test.js' },
  { label: 'cad-matrix', script: 'tests/cad-matrix.test.js' },
];

function runStep(step) {
  const started = Date.now();
  const scriptPath = path.join(ROOT, step.script);
  const res = spawnSync(process.execPath, [scriptPath, ...(step.args || [])], {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 128 * 1024 * 1024,
    env: process.env,
  });
  const ms = Date.now() - started;
  const ok = res.status === 0;
  return {
    label: step.label,
    ok,
    ms,
    status: res.status,
    stdout: res.stdout || '',
    stderr: res.stderr || '',
    error: res.error ? String(res.error.message || res.error) : null,
  };
}

function tail(text, lines = 30) {
  const arr = String(text || '').trimEnd().split(/\r?\n/);
  return arr.slice(Math.max(0, arr.length - lines)).join('\n');
}

function main() {
  const args = new Set(process.argv.slice(2));
  const steps = args.has('--bfrd') ? BFRD_STEPS : FULL_STEPS;
  console.log(`BassForge gate (${args.has('--bfrd') ? 'BFRD' : 'completo'}) — ${steps.length} etapas`);
  console.log('─'.repeat(64));
  const failures = [];
  for (const step of steps) {
    const r = runStep(step);
    if (r.ok) {
      console.log(`[PASS] ${r.label} (${r.ms} ms)`);
    } else {
      console.log(`[FAIL] ${r.label} (${r.ms} ms, exit=${r.status})`);
      if (r.error) console.log(`       ${r.error}`);
      const combined = [r.stdout, r.stderr].filter(Boolean).join('\n');
      if (combined.trim()) console.log(tail(combined, 25).split('\n').map(l => `       ${l}`).join('\n'));
      failures.push(r.label);
    }
  }
  console.log('─'.repeat(64));
  if (failures.length) {
    console.log(`RESULTADO: ${steps.length - failures.length}/${steps.length} PASS — falhas: ${failures.join(', ')}`);
    process.exit(1);
  }
  console.log(`RESULTADO: ${steps.length}/${steps.length} PASS`);
  process.exit(0);
}

if (require.main === module) main();

module.exports = { BFRD_STEPS, FULL_STEPS };
