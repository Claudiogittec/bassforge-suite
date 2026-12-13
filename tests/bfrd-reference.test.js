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

  // CONS-01: cada primário recebido deve corresponder ao BFRD-01 canônico.
  // O contrato congelado continua com T3.1–T3.10; a identidade é um gate adicional.
  const identityFailures = [];
  for (const key of Object.keys(c.REF_PRIMARY)) {
    const altered = Object.assign({}, c.REF_PRIMARY);
    altered[key] = altered[key] * 1.01;
    const check = c.runConsistency(altered);
    const identity = check.checks.find(x => x.id === 'BFRD-IDENTITY');
    if (check.status !== 'error' || !identity || identity.passed !== false) {
      identityFailures.push(key);
    }
  }
  const blAltered = Object.assign({}, c.REF_PRIMARY, {
    BL: c.REF_PRIMARY.BL * 1.01,
  });
  const blCheck = c.runConsistency(blAltered);
  const blT35 = blCheck.checks.find(x => x.id === 'T3.5');
  const identityOk = identityFailures.length === 0
    && !!blT35 && blT35.passed === false;
  if (!identityOk) failed += 1;
  console.log(`[${identityOk ? 'PASS' : 'FAIL'}] CONS-01 identity  9 primários protegidos; BL comparado à entrada`
    + (identityOk ? '' : ` → divergências: ${identityFailures.join(',') || 'T3.5'}`));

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
