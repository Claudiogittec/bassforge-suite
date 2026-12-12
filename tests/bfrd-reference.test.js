// BFRD-01 — Harness de testes de referência (Fase 3)
//
// Executa T3.1–T3.10 via tools/bfrd-reference/consistency.js.
// Sub-suíte externa do Guardian; NÃO conta no total 41/41 do guardian.test.js.
//
// Regra de independência: estes testes comparam o BassForge contra o
// solver de referência — nunca o contrário.
//
// Uso: node tests/bfrd-reference.test.js

'use strict';

const path = require('path');
const c = require(path.join(__dirname, '..', 'tools', 'bfrd-reference', 'consistency.js'));

function fmt(v) {
  if (Array.isArray(v)) return JSON.stringify(v);
  if (typeof v === 'number') return Number.isInteger(v) ? String(v) : v.toPrecision(6);
  return String(v);
}

function main() {
  const result = c.runConsistency();
  let failed = 0;

  console.log('BFRD-01 — Fase 3 (T3.1–T3.10)');
  console.log('─'.repeat(64));

  for (const chk of result.checks) {
    const tag = chk.passed ? 'PASS' : 'FAIL';
    if (!chk.passed) failed += 1;
    const detail = chk.passed
      ? `expected=${fmt(chk.expected)} actual=${fmt(chk.actual)}`
      : `expected=${fmt(chk.expected)} actual=${fmt(chk.actual)}`
        + (chk.tol != null ? ` tol=${fmt(chk.tol)}` : '')
        + (chk.delta != null ? ` delta=${fmt(chk.delta)}` : '');
    console.log(`[${tag}] ${chk.id}  ${detail}`);
  }

  console.log('─'.repeat(64));
  console.log(`status=${result.status}  passed=${result.checks.length - failed}  failed=${failed}`);

  if (failed > 0) {
    process.exitCode = 1;
  }
}

if (require.main === module) {
  main();
}

module.exports = { main };
