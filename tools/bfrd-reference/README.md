# BFRD-01 — Solver de Referência (independente)

Este diretório abrigará a implementação do solver de referência do BFRD-01.

## Regra de independência

- Não importa nada de `src/`.
- Não depende de `scripts/build.js`.
- Não é incluído em `index.html` nem em `drivers-db.html`.
- Não é empacotado no bundle offline.

## Entradas e saídas

Conforme `engineering/bfrd/BFRD-01-CONTRACT.md` v1.0.

## Status

- Fase 3 (testes de consistência T3.1–T3.10): implementada em `consistency.js`
  (módulo puro, fonte única) + harness `tests/bfrd-reference.test.js`.
- Fase 4 (implementação do solver): pendente — consumirá `runConsistency()`
  em `diagnostics.consistency_checks` (CONTRACT v1.0 §8).
