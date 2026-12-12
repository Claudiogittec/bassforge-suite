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
- **Fase 5.0 (vented completo):** CONCLUÍDA localmente (escopo msg34 A/B) —
  ordem 4 em s=jω, perdas só radiação+Ql (viscosa = 5.1 se exigida),
  comparação numérica vs `index.html` em `reference_points`. Revisão
  externa DeepSeek pendente (msg35/reporte).

### Física por topologia (estado real)

| Topologia | Física | `MODEL_INCOMPLETE` |
|---|---|---|
| `free_air` | fechada | não |
| `sealed`   | fechada (linear) | não |
| `vented`   | **fechada (Fase 5.0)** — circuito cone–caixa–duto, `Fb=32,606 Hz` na geometria de referência | não |
| `bp4`      | esboço | sim |
| `bp6_*`    | esboço | sim |
| `planar_horn` | esboço | sim |

`MODEL_INCOMPLETE` (bp4/bp6/planar) é **intencional**: a Fase 5 fecha uma
topologia por vez com validação numérica contra o `index.html`.

### Vented Fase 5.0 — convenções e validação

- Modelo: `Zm = Rms + j(ωMms−1/ωCms) + Sd²/Ybox`,
  `Ybox = 1/Rleak + jωCab + 1/Zap`; `Rleak = Ql/(ω_b·Cab)` (Ql default 7,
  CONTRACT §5.4); `Rap(ω)` de radiação do duto; Fb calculado prevalece
  sobre `geometry.Fb` nominal.
- `excursion_m` do vented é **deslocamento físico RMS** |v|/ω (o legado
  free_air/sealed retorna amplitude de velocidade sob I≈V/Re — divergência
  documentada, não propagada à Fase 5).
- Limites: Sp→0 ⇒ sealed (ΔSPL ≤0,19 dB; Δ|Ze| ≤8,9% — convenção de leak
  ω_b vs ω_Fs do sealed.js), Vb→∞ ⇒ free_air (Δ|Ze| ≤0,04%, ΔSPL ≤0,02 dB).
- Vs `index.html` (preset bfrd01, QL7, HPF bypass, 2,83 V, extração
  Playwright 2026-12-12): SPL Δmáx 0,44 dB (tol 1,0), |Ze| Δmáx 0,63%
  (tol 3%), excursão pico Δmáx 4,6% (tol 8%), vel. duto Δmáx 4,0%
  (tol 10%), GD(Fb) 34,8 vs 35,8 ms (tol 15%). Ver harness.

## Independência

- Não importa nada de `src/`.
- Não depende de `scripts/build.js`.
- Não é empacotado no bundle offline.
- Usa apenas Node core (`crypto`, `path`, `fs` se necessário).
