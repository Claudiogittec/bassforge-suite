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
- **Fase 5.1 (bp4 completo):** CONCLUÍDA localmente (escopo espelhado na
  5.0-B, aviso msg36) — ordem 4 acoplada em s=jω, traseira selada + frontal
  dutada, perdas só radiação+Ql, comparação vs `index.html` em
  `reference_points`. Revisão externa DeepSeek pendente.

### Física por topologia (estado real)

| Topologia | Física | `MODEL_INCOMPLETE` |
|---|---|---|
| `free_air` | fechada | não |
| `sealed`   | fechada (linear) | não |
| `vented`   | **fechada (Fase 5.0)** — circuito cone–caixa–duto, `Fb=32,606 Hz` na geometria de referência | não |
| `bp4`      | **fechada (Fase 5.1)** — circuito cone–traseira selada–frontal dutada, `Fb=60,94 Hz` na geometria CONTRACT §5.5 | não |
| `bp6_*`    | esboço | sim |
| `planar_horn` | esboço | sim |

`MODEL_INCOMPLETE` (bp6/planar) é **intencional**: a Fase 5 fecha uma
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

### Bp4 Fase 5.1 — convenções e validação

- Modelo: `Zm = Rms + j(ωMms−1/ωCms) + Sd²(Zr+Zf)`, `Yr = 1/Rleak_r + jωCab_r`
  (`Rleak_r = Ql/(ωcR·Cab_r)`, `ωcR = 2π·Fs·√(1+Vas/Vr)`), `Yf = 1/Rleak_f +
  jωCab_f + 1/Zap_f` (`Rleak_f = Ql/(ωb·Cab_f)`); só o duto frontal irradia;
  `excursion_m` RMS físico (mesma convenção do vented).
- Limites: `Vr→∞ ⇒ vented(Vf)` (|Ze| Δ≤0,06%, excursão Δ≤0,01% — mesmo
  `Zm`; SPL difere só na referência de normalização), `Sp→0 ⇒ sealed(Veq =
  Vr·Vf/(Vr+Vf))` (pico 53,58 vs 53,44 Hz analítico; |Ze| fora do pico
  Δ≤3,5% — altura do pico difere pela convenção de amortecimento).
- Vs `index.html` (branch bp4, Vr40/Vf20/Fb60/QL7/HPF=0, 1×Ø80 mm,
  extração Playwright 2026-12-12): SPL alinhado@60 Δmáx **0,50 dB**
  (tol 1,0), |Ze| Δmáx 7,3% (tol 10%), excursão pico Δmáx 7,5% (tol 12%),
  vel. duto Δmáx 10,9% (tol 18%, ≤100 Hz), GD(60) 13,57 vs 13,75 ms
  (tol 15%). Divergência registrada: o app usa `Rapf=ωb·Map/Qp` (Qp=60
  fixo, ≈314 Pa·s/m³ @Fb) vs radiação pura aqui (≈82) — efeito pequeno
  porque `Rap` é série menor que a reatância `jωMap`.

## Independência

- Não importa nada de `src/`.
- Não depende de `scripts/build.js`.
- Não é empacotado no bundle offline.
- Usa apenas Node core (`crypto`, `path`, `fs` se necessário).
