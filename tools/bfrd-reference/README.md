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
  oposição). Validação analítica, caso degenerado e limites (`bp6_series`
  removida do BassForge por decisão de produto).
- **Fase 5.5 (planar_horn completo):** CONCLUÍDA — guia de onda 1D ABCD com
  perdas visco-térmicas Kirchhoff-Benade, radiação de boca 2π (Beranek) e
  câmara traseira selada ou ventilada (`square` vs `triangle`/Euclides, sem
  confundir com W-Horn). Todas as 6 topologias fechadas (zero `MODEL_INCOMPLETE`).
- **Fase 5.2.1 (comparação numérica bp6_parallel vs `index.html`):** CONCLUÍDA —
  auditoria nos 3 eixos separados (`|Ze|` global + `Fb_r`/`Fb_f`, `SPL` na banda +
  `band_edges_3db`, velocidade `port_rear` e `port_front`). Todos os eixos
  ficaram abaixo da tolerância declarada (`±10% |Ze|`, `±1,0 dB SPL`, `±15%` vel);
  **Fase 5.3 (`Qp` calibrável) dispensada** sem relaxar tolerâncias.
- **Módulos 1–4 (harmonização completa):** CONCLUÍDOS — todos os motores
  usam `excitation.js`, `quantities.js` (velocidade RMS, deslocamento
  RMS/pico, SPL absoluto e potência acústica compactos 2π a 1 m) e diagnósticos
  deduplicados. Módulo 1: contrato de excitação/grandezas; Módulo 2:
  `free-air`/`sealed`; Módulo 3: `vented` (+ viscosa opt-in); Módulo 4:
  `bp4`/`bp6_parallel`/`planar-horn` (+ viscosa opt-in nos dutos e
  `air_velocity_m_s = null` + `OUTPUT_UNSUPPORTED` no planar selado).
  Ver CONTRACT §13–§16 e `tests/bfrd-module1..4-*.test.js`.
- **Pré-Fase 9 (Consolidação Canônica & Relatório):** CONCLUÍDA — 7 projetos de
  referência em `engineering/bfrd/reference-projects/` (`SEALED-001`, `SEALED-002`,
  `BR-001`, `BP4-001`, `BP6-P-001`, `PLANAR-SQ-001`, `PLANAR-TRI-001`), gerador
  Node puro `generate-report.js` e relatório consolidado
  `engineering/bfrd/reference-projects/validation/comparison-report.json`.

### Convenções de `excursion_m` (Fase 5.0.1)

| Valor de `excursion_kind` | Topologias | Significado |
|---|---|---|
| `rms_displacement` | `vented`, `bp4`, `bp6_parallel` | deslocamento físico RMS, \|v\|/ω |
| `velocity_amplitude_under_I` | — (legado; ex-`free_air`/`sealed` nas Fases 4) | amplitude de VELOCIDADE sob I ≈ V/Re — aposentada pelo Módulo 2 |

Os dois campos **não são diretamente comparáveis** (histórico da Fase 5.0.1).
O **Módulo 2** unificou `free_air`/`sealed` em deslocamento RMS físico
(`excursion_kind = rms_displacement` com `velocity_m_s`, `excursion_m` e
`excursion_peak_m`), encerrando a divergência.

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
| `planar_horn` | **fechada (Fase 5.5)** — guia 1D ABCD + câmara traseira selada/ventilada (`square` vs `triangle`/Euclides ≠ W-Horn) | não |

Todas as **6 topologias** do BassForge estão fechadas no solver de referência (zero `MODEL_INCOMPLETE`).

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
- Vs `index.html` (Fase 5.2.1, extração Playwright ao vivo 2026-12-13,
  preset `bfrd01`, `boxType='bp6'`, `bp6Mode='parallel'`, `isAutoTune=false`,
  `Vr=30 L`, `Vb=30 L`, `FbVr=44,942409 Hz`, `Fb=89,868054 Hz`, `QL=7`,
  `1×Ø80 mm`, `HPF=0`, `Zobel=off`, `pathDelay=off`, 2,83 V):
  - **Eixo 1 (`|Ze|`):** global `10–300 Hz` Δmáx **7,07%** (tol 10%);
    perto de `Fb_r` (`20–60 Hz`, 1º pico em 22,85 Hz) **7,07%**; perto de
    `Fb_f` (`80–100 Hz`) **1,23%**. **`Qp=60` afeta mais o lado traseiro
    (`Fb_r` / 1º pico)** do que o frontal (`Fb_f`), porque em frequência mais
    baixa `ωb_r·Map_r/Qp` pesa relativamente mais no pico inferior.
  - **Eixo 2 (`SPL`):** na banda (`44–100 Hz`, alinhado @ 60 Hz) Δmáx
    **0,271 dB** (tol 1,0 dB); `band_edges_3db` Ref `[77,90, 101,77] Hz` vs
    App `[78,95, 101,55] Hz` (`ΔfL = -1,04 Hz`, `ΔfH = +0,22 Hz`).
  - **Eixo 3 (velocidade por duto, `10–300 Hz`):** `port_rear` Δmáx **4,89%**,
    `port_front` Δmáx **4,83%** (ambos ≪ tol 15%).
  - **Complementares:** excursão pico Δmáx **5,11%** (tol 12%); `GD(Fb_r)`
    **20,42 ms** vs **19,77 ms** (**3,28%**, tol 15%). `1000 Hz` excluído da
    comparação porque o app omite `jωLe` no denominador de `Uc`.
  - **Decisão Fase 5.3:** `Qp=60` do `index.html` tem efeito abaixo da
    tolerância nos 3 eixos — **Fase 5.3 (`Qp` calibrável) dispensada**;
    `bp6_series` removida do BassForge por decisão de produto — segue direto
    para **Fase 5.5 (`planar_horn`)**.

### Planar Horn Fase 5.5 — convenções e validação

- Modelo: guia de onda planar 1D (`ABCD`, `St = √(throat·mouth)`, `Z0 = ρc/St`)
  com perdas visco-térmicas Kirchhoff-Benade + `Qt` (`20` quadrado / `24`
  triângulo) e radiação de boca $2\pi$ (Beranek). Câmara traseira selada ou
  ventilada com radiação pura `Rap(ω)` (sem `Qp` artificial).
- Distinção estrita: **Planar Quadrado** (`square`, duto traseiro irradia no
  plano da boca) vs **Triângulo / Euclides** (`triangle`, duto traseiro acopla
  na garganta `z = 0`). Não representa W-Horn.
- Passividade & limites: `Re(Ze) ≥ Re` e `power_acoustic_w ≤ power_elec_w` em
  toda a grade; `f_qw = c/(4·(Lt + 8/(3π)·a_mouth))` em `resonances_hz`;
  `Lt → 0` (selada) converge para `sealed(V_rear)`.
- Vs `index.html` (extração Playwright 2026-12-13, `bfrd01`, `Vr=40 L`,
  `St=0,12 m²`, `Lt=0,25 m`, `Fb=45 Hz`, `QL=7`, `2,83 V`):
  - `square_vented`: ΔSPL **0,365 dB**, Δ|Ze| **2,83%**, Δexc **4,49%**, Δvel **4,29%**.
  - `triangle_vented`: ΔSPL **0,348 dB**, Δ|Ze| **2,07%**, Δexc **4,49%**, Δvel **3,85%**.
  - `square_sealed`: ΔSPL **0,431 dB**, Δ|Ze| **1,22%**, Δexc **4,49%**.

## Independência

- Não importa nada de `src/`.
- Não depende de `scripts/build.js`.
- Não é empacotado no bundle offline.
- Usa apenas Node core (`crypto`, `path`, `fs` se necessário).
