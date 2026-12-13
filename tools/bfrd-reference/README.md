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
  - Gate CONS-01: o solver passa os nove primários efetivamente recebidos
    para `runConsistency()`. A checagem adicional `BFRD-IDENTITY` exige
    correspondência exata com o conjunto SI canônico BFRD-01 v1.0.1,
    incluindo `Le` e `BL`; T3.5 também compara o `BL` recebido com o
    recalculado. O contrato congelado T3.1–T3.10 não foi reescrito.
- **Fase 4 (solver):** CONCLUÍDA — `solver.js`, `io.js`, `physics/*`,
  `tests/bfrd-reference-solver.test.js`. Todas as 7 topologias plugadas.
- **Fase 5.0 (vented completo):** CONCLUÍDA localmente (escopo msg34 A/B) —
  ordem 4 em s=jω, perdas só radiação+Ql (viscosa = 5.1 se exigida),
  comparação numérica vs `index.html` em `reference_points`.
  **Revisão externa DeepSeek APROVADA (msg 38).**
- **Fase 5.1 (bp4 completo):** CONCLUÍDA localmente (escopo espelhado na
  5.0-B, aviso msg36) — ordem 4 acoplada em s=jω, traseira selada + frontal
  dutada, perdas só radiação+Ql, comparação vs `index.html` em
  `reference_points`. **Revisão externa DeepSeek APROVADA (msg 38).**
- **Fase 5.0.1 (`excursion_kind`):** CONCLUÍDA — metadado de convenção em
  `conventions.js`, declarado em `results.excursion_kind` e em cada
  `reference_points[*].excursion_kind`. Não altera física nem valores.
- **Fase 5.2 (bp6_parallel completo):** CONCLUÍDA — ordem 6 em s=jω com as
  duas câmaras dutadas e radiação pelos **dois** dutos (traseiro em
  oposição). Validação analítica, caso degenerado e limites; bp6_series e
  planar_horn seguem esboços.

### Convenções de `excursion_m` (Fase 5.0.1)

| Valor de `excursion_kind` | Topologias | Significado |
|---|---|---|
| `rms_displacement` | `vented`, `bp4`, `bp6_parallel` | deslocamento físico RMS, \|v\|/ω |
| `velocity_amplitude_under_I` | `free_air`, `sealed` | amplitude de VELOCIDADE sob I ≈ V/Re |

Os dois campos **não são diretamente comparáveis**. A unificação real
(converter as três para RMS displacement) fica para a fase de harmonização
de convenções antes da auditoria final — decisão da revisão externa (msg 38).
Esboços `MODEL_INCOMPLETE` **não** declaram `excursion_kind` de propósito:
omitir é correto, declarar convenção errada não seria.

### Vazamento Ql: série (sealed) vs paralelo (vented/bp4)

Comentário cruzado obrigatório em `physics/sealed.js` e `physics/vented.js`:
a mesma perda entra em **série** como `Rms` adicional no sealed (a câmara é
vista mecanicamente) e em **paralelo** com a compliância acústica no
vented/bp4 (`Rleak = Ql/(ωb·Cab_ac)`). Pôr o leak em série no vented
curto-circuita a compliância e elimina o duplo pico de \|Ze\|.

**Diagnóstico `AMORTECIMENTO_CONVENTION`:** o limite `Sp→0` da bp4 **não**
converge exatamente para a `sealed.js` (pico 53,58 vs 53,44 Hz; \|Ze\| fora
do pico Δ≤3,5%). A divergência é de convenção de amortecimento, **não de
física** — não "corrigir" sem a fase de harmonização.

**Margem mais estreita do projeto:** a bp4 tem a menor folga contra o
`index.html` em \|Ze\| (7,3% medido contra tolerância de 10%, folga 1,4×).
Se uma geometria futura (V_rear muito pequeno, dutos múltiplos) aproximar a
divergência de 10%, a Fase 5.2 com `Qp` calibrável deixa de ser opcional.

### Física por topologia (estado real)

| Topologia | Física | `MODEL_INCOMPLETE` |
|---|---|---|
| `free_air` | fechada | não |
| `sealed`   | fechada (linear) | não |
| `vented`   | **fechada (Fase 5.0)** — circuito cone–caixa–duto, `Fb=32,606 Hz` na geometria de referência | não |
| `bp4`      | **fechada (Fase 5.1)** — circuito cone–traseira selada–frontal dutada, `Fb=60,94 Hz` na geometria CONTRACT §5.5 | não |
| `bp6_parallel` | **fechada (Fase 5.2)** — cone entre duas câmaras dutadas; **os dois dutos irradiam** (`U_out = U_pf + U_pr`, traseiro em oposição) | não |
| `bp6_series` | esboço | sim |
| `planar_horn` | esboço | sim |

`MODEL_INCOMPLETE` (bp6_series/planar) é **intencional**: a Fase 5 fecha uma
topologia por vez com validação numérica. Ordem da revisão externa (msg 38):
paralela antes de série; planar por último.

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
  `Zm`), `Sp→0 ⇒ sealed(Veq = Vr·Vf/(Vr+Vf))` (pico 53,58 vs 53,44 Hz
  analítico; |Ze| fora do pico Δ≤3,5% — altura do pico difere pela convenção
  de amortecimento). O SPL **não** é comparado no limite com o vented: o `H`
  do vented soma a radiação direta do cone (`U_cone`, equação em
  `physics/vented.js`), que a bp4 não tem porque o cone fica entre as câmaras.
- Vs `index.html` (branch bp4, Vr40/Vf20/Fb60/QL7/HPF=0, 1×Ø80 mm,
  extração Playwright 2026-12-12): SPL alinhado@60 Δmáx **0,50 dB**
  (tol 1,0), |Ze| Δmáx 7,3% (tol 10%), excursão pico Δmáx 7,5% (tol 12%),
  vel. duto Δmáx 10,9% (tol 18%, ≤100 Hz), GD(60) 13,57 vs 13,75 ms
  (tol 15%). Divergência registrada: o app usa `Rapf=ωb·Map/Qp` (Qp=60
  fixo, ≈314 Pa·s/m³ @Fb) vs radiação pura aqui (≈82) — efeito pequeno
  porque `Rap` é série menor que a reatância `jωMap`.

### Bp6 paralela Fase 5.2 — convenções e validação

- Modelo: `Zm = Rms + j(ωMms−1/ωCms) + Sd²(Zr+Zf)` com **duas** câmaras
  dutadas, `Yx = 1/Rleak_x + jωCab_x + 1/Zap_x` e `Rleak_x =
  Ql/(ωb_x·Cab_x)` (`ωb_x = 2π·Fb_x` calculado por `Map·Cab`, prevalece
  sobre o nominal). `Fb_rear`/`Fb_front` calculados aparecem em
  `resonances_hz` (`port_fb_rear`/`port_fb_front`).
- **Radiação: os dois dutos irradiam** — `U_out = U_pf + U_pr`, com o duto
  traseiro em oposição de fase (`U_pr = −Zr·Ypr·Uc`). O cone não irradia
  para fora (fica entre as câmaras). Auditoria do motor do app
  (`src/sim/03b-physics-bp-planar.js`) confirmou a mesma convenção; a
  bp6 *série* irradia só pelo duto frontal.
- **Caso degenerado:** câmaras + dutos idênticos ⇒ `U_pr = −U_pf` exatos ⇒
  saída nula. Não é bug: o solver emite o aviso
  `BP6_DEGENERATE_CANCELLATION` (com `floor_db: -600` e `reason` explícito) e
  aplica piso numérico de SPL em vez de `-Inf`, mantendo o contrato de curvas
  finitas. **−600 dB é piso de representação, não valor físico**: o sistema é
  exatamente nulo em toda a faixa. O predicado exato da causa é
  `V_rear === V_front && dutos equivalentes`; Vr = Vf com dutos diferentes
  **não** é degenerado (a saída existe).
- Limites: `Vr→∞ ⇒ vented(Vf)` e `Vf→∞ ⇒ vented(Vr)`: |Ze| Δ≤0,22%,
  excursão Δ≤0,06% (SPL fora da comparação pelo motivo da bp4);
  `Sp_r→0 ⇒ bp4` é **exato** quando as perdas são desprezíveis
  (Δ|Ze|=Δx=ΔSPL=0,000% com Ql=1e12). Com Ql=7 o |Ze| diverge (~35% no
  pico traseiro) porque a bp6 ancora `Rleak_r` em `ωb_r → 0` quando o duto
  estrangula, enquanto a bp4 ancora em `ωcR` — segunda instância de
  `AMORTECIMENTO_CONVENTION`; por isso, em Ql=7, o teste compara apenas SPL
  (Δ≤0,6 dB) e excursão (Δ≤7,0%).
- Análise de rede: |Ze| apresenta ≥2 picos (22,9/55,7/96,7 Hz na geometria
  de teste) com vale em `Fb_rear`; excursão mínima em `Fb_rear`; pico de
  velocidade no duto frontal em `Fb_front` e no traseiro em `Fb_rear`;
  SPL passa-faixa (Δ≈59 dB de `Fb_front` a 10 Hz).
- Vs `index.html`: comparação numérica fica para a Fase 5.2.1 — o app usa
  `Rapf = ωb·Map/Qp` (Qp=60) e a bp6 tem **dois** ports, então a divergência
  de `Qp` pode ser cumulativa. A revisão msg 38 autoriza reavaliar `Qp`
  calibrável se o Δ medido exceder a tolerância; não relaxar a tolerância.

## Independência

- Não importa nada de `src/`.
- Não depende de `scripts/build.js`.
- Não é empacotado no bundle offline.
- Usa apenas Node core (`crypto`, `path`, `fs` se necessário).
