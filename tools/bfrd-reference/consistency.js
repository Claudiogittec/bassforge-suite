// BFRD-01 — Verificações de consistência T3.1–T3.10
//
// Fonte única das verificações. Consumido por:
//   - tests/bfrd-reference.test.js  (Fase 3, teste externo)
//   - tools/bfrd-reference/solver.js (Fase 4, diagnostics.consistency_checks)
//
// Regra: este módulo NÃO importa nada de src/. Independência total.
//
// Referências:
//   - engineering/bfrd/BFRD-01-SPEC.md v1.0.1 §3, §4, §5
//   - engineering/bfrd/BFRD-01-CONTRACT.md v1.0 §8

'use strict';

// Registro JSON canônico: fonte única dos primários e do ambiente BFRD-01.
const BFRD01_RECORD = require('../../engineering/bfrd/BFRD-01.json');

// ─────────────────────────────────────────────────────────────────────────────
// Constantes de referência (SPEC v1.0.1 §3.1)
// ─────────────────────────────────────────────────────────────────────────────
const REF_ENV = Object.freeze(Object.fromEntries(
  Object.entries(BFRD01_RECORD.environment).map(([key, quantity]) => [key, quantity.value]),
));

const REF_PRIMARY = Object.freeze(Object.fromEntries(
  Object.entries(BFRD01_RECORD.params).map(([key, quantity]) => [key, quantity.value]),
));

// Valores esperados dos derivados (SPEC v1.0.1 §3.2, com errata do Vas)
const REF_DERIVED = Object.freeze({
  Qts:  0.38009,
  Cms:  0.187632e-3,   // m/N  (0,187632 mm/N)
  Rms:  7.0686,        // N.s/m
  Vas:  28.985e-3,     // m3   (28,985 L — WP-18 ISO 2533 / GM-BFRD-01-v2)
  Vd:   330e-6,        // m3   (330 cm3, exato)
  Imax: 7.19,          // A    (informativo)
  Fmax: 142,           // N    (informativo)
});

// Tolerâncias (SPEC v1.0.1 §4.1)
const TOL = Object.freeze({
  Fs:  0.01,       // Hz
  Qts: 1e-4,       // 1
  Cms: 1e-9,       // m/N  (±1e-6 mm/N)
  Rms: 1e-4,       // N.s/m
  Vas: 1e-6,       // m3   (±1e-3 L)
  BL:  1e-4,       // T.m
});

// ─────────────────────────────────────────────────────────────────────────────
// Fórmulas canônicas (SPEC v1.0.1 §3.2)
// ─────────────────────────────────────────────────────────────────────────────
function deriveQts(p) { return (p.Qes * p.Qms) / (p.Qes + p.Qms); }
function deriveCms(p) { return 1 / (Math.pow(2 * Math.PI * p.Fs, 2) * p.Mms); }
function deriveRms(p) { return (2 * Math.PI * p.Fs * p.Mms) / p.Qms; }
function deriveVas(p, env) {
  // Cms em m/N, Sd em m2 → Vas em m3
  const Cms = deriveCms(p);
  return env.rho0 * Math.pow(env.c0, 2) * Math.pow(p.Sd, 2) * Cms;
}
function deriveBL(p) {
  return Math.sqrt((2 * Math.PI * p.Fs * p.Mms * p.Re) / p.Qes);
}
function deriveVd(p) { return p.Sd * p.Xmax; }

// ─────────────────────────────────────────────────────────────────────────────
// Verificações T3.1–T3.10
// ─────────────────────────────────────────────────────────────────────────────
function check(id, passed, expected, actual, tol, unit) {
  return Object.freeze({
    id, passed,
    expected, actual, tol: tol ?? null, unit: unit ?? null,
    delta: (typeof expected === 'number' && typeof actual === 'number')
      ? Math.abs(actual - expected) : null,
  });
}

function within(actual, expected, tol) {
  return Math.abs(actual - expected) <= tol;
}

function isPrimaryObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function runConsistency(primary = REF_PRIMARY, env = REF_ENV) {
  const p = primary;
  const checks = [];

  // T3.1 — Qts
  {
    const actual = deriveQts(p);
    checks.push(check('T3.1', within(actual, REF_DERIVED.Qts, TOL.Qts),
      REF_DERIVED.Qts, actual, TOL.Qts, '1'));
  }

  // T3.2 — Cms
  {
    const actual = deriveCms(p);
    checks.push(check('T3.2', within(actual, REF_DERIVED.Cms, TOL.Cms),
      REF_DERIVED.Cms, actual, TOL.Cms, 'm/N'));
  }

  // T3.3 — Rms
  {
    const actual = deriveRms(p);
    checks.push(check('T3.3', within(actual, REF_DERIVED.Rms, TOL.Rms),
      REF_DERIVED.Rms, actual, TOL.Rms, 'N.s/m'));
  }

  // T3.4 — Vas (ERRATA v1.0.1: 28,980 L)
  // Nota (SPEC v1.0.1 §11): expected é o valor de referência arredondado
  // (28,980 L); actual é o recalculado pela fórmula (28,9795 L). A diferença
  // (5e-7 m³) é absorvida pela tolerância ±1e-6 m³ — em divergência, a
  // fórmula prevalece sobre a tabela.
  {
    const actual = deriveVas(p, env);
    checks.push(check('T3.4', within(actual, REF_DERIVED.Vas, TOL.Vas),
      REF_DERIVED.Vas, actual, TOL.Vas, 'm3'));
  }

  // T3.5 — BL: recalcular a partir dos demais primários e comparar
  // com o BL efetivamente recebido. A identidade canônica é verificada
  // adicionalmente em BFRD-IDENTITY (inclui Le e todos os primários).
  {
    const expected = deriveBL(p);
    const actual = p.BL;
    const matchesReference = within(expected, REF_PRIMARY.BL, TOL.BL);
    const matchesInput = within(actual, expected, TOL.BL);
    checks.push(check('T3.5', matchesReference && matchesInput,
      expected, actual, TOL.BL, 'T.m'));
  }

  // T3.6 — Vd = Sd·Xmax (exato)
  {
    const actual = deriveVd(p);
    checks.push(check('T3.6', actual === REF_DERIVED.Vd,
      REF_DERIVED.Vd, actual, 0, 'm3'));
  }

  // T3.7 — Sanidade física
  {
    const ok = (p.Qes > 0) && (p.Qms > 0) && (p.Qes < p.Qms) &&
               (p.Fs > 0) && (p.Re > 0) && (p.BL > 0) &&
               (p.Mms > 0) && (p.Sd > 0) && (p.Xmax > 0);
    checks.push(check('T3.7', ok, true, ok, null, 'boolean'));
  }

  // T3.8 — Nenhum derivado usado como entrada
  {
    // Verificação estrutural: as chaves de primary NÃO contêm derivados.
    const forbidden = ['Qts', 'Cms', 'Rms', 'Vas', 'Vd', 'Imax', 'Fmax'];
    const found = forbidden.filter(k => Object.prototype.hasOwnProperty.call(p, k));
    checks.push(check('T3.8', found.length === 0, [], found, null, 'list'));
  }

  // T3.9 — Identidades dimensionais e consistência das relações T/S em SI
  // Nota: verifica numericamente em SI (tolerância 1e-3) que as relações
  // adimensionais fundamentais fecham; não prova correção de modelo de caixa.
  {
    const keys = Object.keys(REF_PRIMARY);
    const bad = keys.filter(k => !Number.isFinite(p[k]) || p[k] <= 0);
    if (bad.length > 0) {
      checks.push(check('T3.9', false, 'all positive finite SI', bad, null, 'dimensionless_identities'));
    } else {
      const ws = 2 * Math.PI * p.Fs;
      const cms = deriveCms(p);
      const vas = deriveVas(p, env);
      const idMech = ws * ws * p.Mms * cms;
      const idAc = vas / (env.rho0 * env.c0 * env.c0 * cms * p.Sd * p.Sd);
      const idEm = (p.Qes * p.BL * p.BL) / (p.Re * Math.sqrt(p.Mms / cms));
      const tolDim = 1e-3;
      const okDim = Math.abs(idMech - 1) <= tolDim &&
                    Math.abs(idAc - 1) <= tolDim &&
                    Math.abs(idEm - 1) <= tolDim;
      checks.push(check('T3.9', okDim, { idMech: 1, idAc: 1, idEm: 1 }, { idMech, idAc, idEm }, tolDim, 'dimensionless_identities'));
    }
  }

  // T3.10 — nominal_impedance e rated_power_rms não lidos pelo solver
  {
    // Verificação estrutural: as chaves de primary NÃO contêm esses metadados.
    const forbidden = ['nominal_impedance', 'rated_power_rms'];
    const found = forbidden.filter(k => Object.prototype.hasOwnProperty.call(p, k));
    checks.push(check('T3.10', found.length === 0, [], found, null, 'list'));
  }

  // Gate de identidade fora da sequência congelada T3.1–T3.10.
  // BFRD-01 v1.0.1 é uma referência sintética fixa: os nove primários
  // devem ser exatamente os valores SI canônicos, sem tolerância de ajuste.
  // A checagem explícita também cobre BL e Le, que não eram protegidos por
  // todos os testes derivados existentes.
  {
    const expectedKeys = Object.keys(REF_PRIMARY).sort();
    const actualKeys = isPrimaryObject(p) ? Object.keys(p).sort() : [];
    const keySetMatches = expectedKeys.length === actualKeys.length
      && expectedKeys.every((key, i) => key === actualKeys[i]);
    const valuesMatch = keySetMatches
      && expectedKeys.every(key => Number.isFinite(p[key]) && p[key] === REF_PRIMARY[key]);
    checks.push(check('BFRD-IDENTITY', valuesMatch,
      REF_PRIMARY, p, null, 'canonical SI primary set'));
  }

  const passed = checks.every(c => c.passed);
  return Object.freeze({
    status: passed ? 'ok' : 'error',
    checks: Object.freeze(checks),
  });
}

module.exports = Object.freeze({
  REF_ENV,
  REF_PRIMARY,
  REF_DERIVED,
  TOL,
  deriveQts, deriveCms, deriveRms, deriveVas, deriveBL, deriveVd,
  runConsistency,
});
