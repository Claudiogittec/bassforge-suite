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

- **Fase 3 (consistência):** CONCLUÍDA — `consistency.js` + `tests/bfrd-reference.test.js`.
- **Fase 4 (solver):** CONCLUÍDA — `solver.js`, `io.js`, `physics/*`,
  `tests/bfrd-reference-solver.test.js`. Todas as 7 topologias plugadas.

### Física por topologia (estado real)

| Topologia | Física | `MODEL_INCOMPLETE` |
|---|---|---|
| `free_air` | fechada | não |
| `sealed`   | fechada (linear) | não |
| `vented`   | esboço + `Fb` correto | sim |
| `bp4`      | esboço | sim |
| `bp6_*`    | esboço | sim |
| `planar_horn` | esboço | sim |

`MODEL_INCOMPLETE` é **intencional**: a Fase 4 entrega a estrutura completa
do solver; a Fase 5 fecha a física de `vented`, `bp4`, `bp6` e `planar_horn`
com validação numérica contra o `index.html`, uma topologia por vez.

## Independência

- Não importa nada de `src/`.
- Não depende de `scripts/build.js`.
- Não é empacotado no bundle offline.
- Usa apenas Node core (`crypto`, `path`, `fs` se necessário).
