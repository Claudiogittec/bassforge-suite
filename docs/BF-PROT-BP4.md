# BF-PROT-BP4 — Protocolo Oficial de Caixas Passa-Banda (4ª Ordem)

- **Documento:** `BF-PROT-BP4`
- **Estado:** `Homologado — Etapa 5 (BP4) concluída em 2026-12-26 (Draft 0.2 aprovado e congelado sobre commit 9754f2e)`
- **Autoridades superiores:**
  - `BF-MASTER v1.0` ([docs/BF-MASTER.md](./BF-MASTER.md), homologado no commit `70d189a`)
  - `BF-ENGINEERING-WORKFLOW-01` ([docs/BF-ENGINEERING-WORKFLOW-01.md](./BF-ENGINEERING-WORKFLOW-01.md), homologado no commit `bb120c8`)
  - `BF-PROT-DRIVER v1.0` ([docs/BF-PROT-DRIVER.md](./BF-PROT-DRIVER.md), homologado no commit `7527ac1`)
  - `BF-PROT-SEALED v1.0` ([docs/BF-PROT-SEALED.md](./BF-PROT-SEALED.md), homologado no commit `3f8c9cb`, referência irmã de contrato)
  - `BF-PROT-BASSREFLEX v1.0` ([docs/BF-PROT-BASSREFLEX.md](./BF-PROT-BASSREFLEX.md), homologado no commit `07e2d43`, referência irmã de contrato)
- **Commit base de código auditado:** `e019de5` (`main`, BassForge SUITE `v1.4.0`; sem alterações em lógica JS de `src/`, `tools/`, `tests/` ou `scripts/` desde `6083d1c`)
- **Evidência histórica do gate:** `39/39 PASS` validado no commit `6083d1c` ([scripts/gate.js](../scripts/gate.js))

---

## 1. Objetivo, Escopo, Fronteiras e Premissas Físicas

Este protocolo governa os contratos de entrada/saída, invariantes, aerodinâmica de duto frontal, proteção, limites operacionais, revisões, persistência, CAD e critérios de validação da topologia **Passa-Banda de 4ª Ordem (`bp4`)** — composta por **câmara traseira selada (`Vr`)** e **câmara frontal dutada (`Vf`, sintonia `Fb`)** — no **BassForge SUITE**.

1. **Delimitação estrita de escopo (`BF-MASTER §14.2`):** aplica-se exclusivamente à topologia `bp4`. As topologias `bp6` (Paralela; `BP6 Série` permanece bloqueada), `planar` (`square`/`triangle`/`round`, `vented`/`sealed`) e `free-air` são protocolos irmãos da **Etapa 5**.
2. **Não duplicação e preservação de baselines:** equações físicas pertencem ao `Physics Core` e a [docs/SCIENCE-TRACEABILITY.md](./SCIENCE-TRACEABILITY.md). As baselines congeladas `GM-BFRD-01-v1` (`BP4-001.json`) e o Módulo 4 BFRD (`tests/bfrd-module4-bandpass-planar.test.js`) permanecem intactos na linha `v1.x`; revisões matemáticas estruturais ficam reservadas para `v2.0` (`BF-MASTER §12`).
3. **Premissas físicas explícitas da linha `v1.x`:**
   - **Domínio linear de pequenos sinais:** sem modelagem de não-linearidades de grandes sinais (`BL(x)`, `Cms(x)`, `Le(x, i)` — `IEC 62458:2010` pendente) nem compressão aerodinâmica não-linear no duto frontal.
   - **Gabinetes rígidos sem absorvente (`Q_A = ∞`):** apenas perda concentrada de vazamento **`Q_L`** é modelada em ambas as câmaras (default `7` conforme `BF-MASTER §6.4`), ancorada em `ωcR = 2π·Fs·√(1 + Vas/Vr)` na câmara traseira selada e em `ωb = 2π·Fb` na câmara frontal dutada.
   - **Divergência de perda no duto entre `03b` e `bp4.js`:** em `buildBandPassAcousticModel()` (`03b:32, 50`), o motor principal aplica `Rapf = ωbf·Mapf/Qp` com **`Qp = Math.max(10.0, p.Qp || 60.0)`** — ou seja, a função de baixo nível permite sobrescrita via `p.Qp` (piso `10`), mas no fluxo atual da aplicação (`recalculate` / `analyzeTransferAlignment` não passam `Qp`) o **default efetivo é `Qp = 60`** (Classe C sem fonte primária), sem `Rap_rad(ω)` nem `Rap_visc(√ω)`. O satélite `bp4.js` não usa `Qp`: aplica **`Rap_rad(ω)`** (radiação) + **`Rap_visc(√ω)`** opt-in (`port.viscous_losses === true`, default `false`).
   - **Inclusão de `Z_Le(jω)` na corrente motriz:** ao contrário do ramo `bass-reflex` em `03c` (`PAR-FOR-001`), o motor acoplado `03b` (`evalBandPassFrequency:83-88, 162-167`) **já inclui `Z_Le(jω)` na corrente motriz**, inclusive com expoente de semi-indutância fracionária `leExp` em `[0,40; 1,0]`. O satélite `bp4.js` usa indutância pura `jωLe` (`n = 1,0`).
   - **Radiação externa exclusiva do duto frontal:** a câmara traseira é estritamente selada (`rPr = 0`, `rOut = rPf = +Zf·Ypf`). No motor principal, `G10_ConeSPL` é um marcador heurístico `G2_VentSPL - 24 dB`.
   - **`usePathDelay` e `Linkwitz Transform` inativos em `bp4`:** ambos permanecem bloqueados/ignorados para `boxType === 'bp4'` (`03c:1079-1099, 1549-1555`).
   - **Regime térmico manual `ΔT`:** `thermalFactor = k = 1 + 0,00393·ΔT` multiplica `Re` e `Qes` mantendo `Bl` invariante. Sem `applyAmpLimits`, `Pe` permanece fixo sobre `Re(T)` aquecido (`-10·log10(k)`); sob teto de tensão em `G6_SPLMaxReal`, ocorre compressão `-20·log10(k)`.
   - **Escala `nDrivers`:** `G11` e `G3` representam sempre a impedância de **`1` driver** (nunca escaladas por `ampZScale`).
4. **Ressalva formal sobre `BF-MASTER §15 M-06` (sem reabrir Etapa 0):** `BF-MASTER.md` (`M-06`, congelado em `70d189a`) referencia `BF-PROT-BP4` (criado neste documento), classifica `BP4` como `Testada` e cita intervalos de linha imprecisos para `e019de5`: (a) `03b:18-420` invade o código de `Planar TMM` (as funções reais de Band-Pass em `03b` estão em **`03b:18-184`** e **`03b:818-917`**); (b) `03c:1536-1595` omite o fim do ramo `bp4` e funções de síntese/análise (o escopo real de `bp4` em `03c` é **`03c:60-137, 679-727, 847-853, 1536-1620`**). Na matriz deste protocolo (§7), a maturidade permanece restrita ao escopo efetivamente comprovado.

---

## 2. Modelo Físico Real (`v1.4`), Satélite BFRD e Sonda de Paridade

### 2.1 Solver Principal (`src/sim/03b-physics-bp-planar.js`, `03c-physics-solver.js`, `03a-auto-design-ports.js`)
- **Grade e atmosfera:** `N = 900` pontos log-espaçados de `5 Hz` a `20000 Hz` (`03c:1249-1256`). `BF_ATMO_REF` (`00-constants.js:18-93`): `20 °C`, `c = 343,370064 m/s`, `ρ = 1,205585 kg/m³`, `1013,25 hPa`, ar seco; `K_SPL = ρc/(2π·4×10⁻¹⁰)`.
- **Gate `FIS-02` (`03c:509-532`):** exige `Vb > 0`, `QL > 0`, `tempC > -273,15 °C`, `rawLe >= 0`, `(isBP && Number.isFinite(VrRaw) && VrRaw <= 0)` e `(isVented && !isAutoTune && Number.isFinite(fbRawGate) && fbRawGate <= 0)`. **Lacuna:** `#vrInput` vazio ou `NaN` contorna o gate e cai silenciosamente em `Vr = max(0,5, Vb·0,75)` (`03c:532`).
- **Malha acústica acoplada (`03b:18-184`):**
  - Transdutor: `Cas = Vas/(ρc²)`, `Mas = 1/(ωs²·Cas)`, `Ram = ωs·Mas/Qms`, `Rae = ωs·Mas/Qes`, `(Bl/Sd)² = Rae·Re`, `Pg_pk = √(2·Pe·Rae)`.
  - Câmaras: `Car = Vr/(ρc²)`, `Caf = Vf/(ρc²)`, `αR = Vas/Vr`, `αF = Vas/Vf`, `fcR = Fs·√(1 + αR)`, `qtcR = Qts·√(1 + αR)`.
  - Duto frontal e perdas: `ωbf = 2π·Fb`, `Mapf = 1/(ωbf²·Caf)`, `Rapf = ωbf·Mapf/Qp` (default efetivo `Qp = 60`; `p.Qp` configurável com piso `10` em `03b:32`), `Gaf = ωbf·Caf/QL`, `Gar = ωcR·Car/QL`.
  - Carga e fluxo: `Zr = 1/(Gar + jωCar)`, `Ypf = 1/(Rapf + jωMapf)`, `Zf = 1/(Gaf + jωCaf + Ypf)`, `Zload = Zr + Zf`, `rPf = Upf/Uc = +Zf·Ypf`, `rOut = rPf`.
  - Corrente motriz com `Z_Le`: `Uc/Pg = (Re/(Re + Z_Le)) / (Zad + Zload)` (`03b:162-167`), `H(jω) = jωMas·(Uout/Pg)`.
  - **`Uc_mag` e `Upf_mag` são valores de PICO** (multiplicados por `Pg_pk`).
  - **Retorno de `Zin` (`03b:177-182`):** omite `Z_Le` internamente; `03c:1539-1540` soma `zLe` externamente.
- **Séries publicadas no ramo `bp4` (`03c:1536-1620`):**
  - `G11`: `ev.Zin + zLe` [+ Zobel opcional], `EPDR` (`EQ-SYS-12`, fonte `B`), passividade (`Re >= 0`, `|Z| >= 0,999·Re(T)`).
  - `G4_NormAmp = 20·log10|H| + tot_db`; `G4_RawAcoustic = G4 - tot_db`.
  - `G6_SPLThermic = spl_rated + G4`; `G5`/`G7` somam `t_cabin_db`; `G2_VentSPL = spl_th`; `G10_ConeSPL = spl_th - 24,0 dB` (heurístico fixo).
  - `G8_ConeExcursion` (**pico, mm**): `(Uc_mag/(ω·Sd))·1000·tot_lin`.
  - `G1_MaxPower`: `min(Pe, Pe·(Xmax/exc_mm)²)`.
  - `G9_PortAirVel` (**RMS, m/s**): `((ev.Upf_mag/√2)/SpFront)·tot_lin`. **Defeito crítico (`BP4-CRIT-01`):** `recalculate` (`03c:77, 847-853`) e `autoSizeBandPassPorts` (`03a:620+`) **não dividem `maxUpf` por `√2`**, inflando o KPI `#kpiVelVal`, `meta.airVel` e o gate `CAD-06` em **+41,4%**.
  - `computePortStrouhal` (`03c:244-249, 1587-1590`): usa `vFront` RMS, mas `portRadM = sqrt(portGeom.Sp/π)` (`03c:1041, 1309`) usa área total `Sp` em vez do raio individual `a_each`.
  - `G12` (graus, `wrapPi`) e `G13` (`ms`, diferença finita central sobre fase desenrolada).
- **Síntese e dimensionamento (`03b:818-917`, `03a:92-112, 369-435, 604-750`):**
  - Presets `bpAlignPreset`: `butterworth` (`S=0,707, Pa=0`), `bessel` (`0,866, -1,5`), `extended` (`0,707, -2,0`), `chebyshev_mild` (`0,600, +1,5`), `chebyshev_spl` (`0,500, +3,0`).
  - Síntese: `Vf = (2·S·Qts)²·Vas`, `B = 10^(-Pa/40)`, `qtcTarget = max(1,12·Qts, 1/(2·S·B))`, `Vr = Vas / max(0,15, (qtcTarget/Qts)² - 1)`, `Fb = Fs·√(1 + Vas/Vr)`. `QL` não entra na síntese.

### 2.2 Solver Satélite BFRD (`tools/bfrd-reference/physics/bp4.js`, `io.js`, `BP4-001.json`)
- `bp4.js:61-80`: `Cab_r = V_rear/(ρ0·c0²)`, `Cab_f = V_front/(ρ0·c0²)`, `Lp_eff = Lp + k·√SpEach` (`PAR-FOR-002`), `Fb = calcFb(port, V_front)` prevalece sobre `geometry.Fb`, `Ql` default `7,0`, `Rleak_r = Ql/(2π·fcR·Cab_r)`, `Rleak_f = Ql/(2π·Fb·Cab_f)`. Sem `Qp` nem `Qa`.
- `bp4.js:85-176`: `Rap(ω) = Rap_rad(ω) + Rap_visc(√ω)` (opt-in, default `false`), `Ze = Re + jωLe + BL²/Zm` (**`n = 1,0` puro**), `excursion_m` RMS (`excursion_peak_m = √2·x_rms`), `air_velocity_m_s` RMS, `SPL_abs` e `P_ac` compactos `2π` @ `1 m`.
- **`spl_rel_db` (`bp4.js:235`):** normaliza em **`fRef = 1000 Hz`** (região fora da banda passante de BP4), produzindo **`+53,83 dB`** (`Le = 0`) e **`+55,95 dB`** (`Le = 0,8 mH`) em `Fb = 60 Hz`!
- **`io.js:82-98`:** `validateArchitecture()` verifica apenas `type`, `schema_version === '1.0'` e `isObj(geometry)`, **sem validar `V_rear`, `V_front`, `Fb`, `Ql` nem `port.*`**.

### 2.3 Sonda Analítica Derivada da Geometria de `BP4-001` (Não é execução direta do fixture congelado)
> **Condições explícitas da sonda (derivada de `BP4-001.json`):** `V_rear = 40 L`, `V_front = 20 L`, `Fb = 60,000 Hz`, `fcR = 39,403 Hz`, `QL = 7`, `1×Ø80 mm × 15,6601 cm`, `k = 0,732`, excitação alterada de `2,83 V` para **`1 W` Thévenin** (`Rg = 0`), ambiente `BP4-001.json` (`ρ0 = 1,204 kg/m³`, `c0 = 343,37 m/s`), confrontando `bp4.js` (`Rap_rad(ω)` sem viscosidade; `Rap_rad(ω) + Rap_visc(√ω)` com viscosidade) contra `03b` (default efetivo `Qp = 60`):

| Regime (`bp4.js` vs `03b`) | `20 Hz` | `35 Hz` | `50 Hz` | `60 Hz (Fb)` | `75 Hz` | `100 Hz` | `150 Hz` | `300 Hz` | `1000 Hz` |
|---|---|---|---|---|---|---|---|---|---|
| **`Le = 0, viscous = false`** | `+0,0613 dB` / `+0,413% X` / `-0,024% Z` / `+0,708% v` | `+0,1139 dB` / `+0,814% X` / `+1,971% Z` / `+1,320% v` | `+0,1977 dB` / `+0,412% X` / `-1,696% Z` / `+2,302% v` | **`+0,2644 dB` / `-4,967% X` / `-2,205% Z` / `+3,091% v`** | `+0,0889 dB` / `+0,563% X` / `+1,878% Z` / `+1,029% v` | `+0,0050 dB` / `+0,030% X` / `-0,008% Z` / `+0,058% v` | `-0,0011 dB` / `-0,003% X` / `+0,002% Z` / `-0,013% v` | `-0,0023 dB` / `-0,001% X` / `+0,000% Z` / `-0,026% v` | `-0,0215 dB` / `0,000% X` / `0,000% Z` / `-0,248% v` |
| **`Le = 0,8 mH, viscous = false`** | `+0,0610 dB` / `+0,409% X` / `-0,020% Z` / `+0,704% v` | `+0,1148 dB` / `+0,825% X` / `+1,960% Z` / `+1,331% v` | `+0,2021 dB` / `+0,463% X` / `-1,746% Z` / `+2,354% v` | **`+0,2621 dB` / `-4,992% X` / `-2,178% Z` / `+3,063% v`** | `+0,0878 dB` / `+0,550% X` / `+1,891% Z` / `+1,016% v` | `+0,0052 dB` / `+0,032% X` / `-0,009% Z` / `+0,060% v` | `-0,0012 dB` / `-0,004% X` / `+0,002% Z` / `-0,013% v` | `-0,0023 dB` / `-0,001% X` / `+0,000% Z` / `-0,026% v` | `-0,0215 dB` / **`0,000% X` / `0,000% Z`** / `-0,248% v` |
| **`Le = 0,8 mH, viscous = true`** | `+0,0435 dB` / `+0,292% X` / `-0,013% Z` / `+0,502% v` | `+0,0685 dB` / `+0,489% X` / `+1,160% Z` / `+0,792% v` | `+0,0937 dB` / `+0,203% X` / `-0,812% Z` / `+1,085% v` | **`+0,0921 dB` / `-1,739% X` / `-0,769% Z` / `+1,066% v`** | `+0,0097 dB` / `+0,059% X` / `+0,201% Z` / `+0,112% v` | `-0,0059 dB` / `-0,035% X` / `+0,009% Z` / `-0,068% v` | `-0,0030 dB` / `-0,008% X` / `+0,005% Z` / `-0,034% v` | `-0,0031 dB` / `-0,001% X` / `+0,000% Z` / `-0,036% v` | `-0,0228 dB` / **`0,000% X` / `0,000% Z`** / `-0,262% v` |

- **Observação chave sobre `Z_Le` e atribuição das perdas do duto (`BF-BP4-RV-003`):** em `1000 Hz`, `ΔX = 0,000%` e `Δ|Z| = 0,000%`, confirmando que `03b` já inclui `Z_Le(jω)` na corrente motriz (diferente de `03c` em `bass-reflex`, que divergia `-21,5% X` em `1000 Hz`). As diferenças residuais em torno de `Fb` devem ser atribuídas separadamente:
  - **Sem viscosidade (`viscous = false`, 1ª e 2ª linhas):** default efetivo `Qp = 60` (`03b`) vs **`Rap_rad(ω)` pura** (`bp4.js`).
  - **Com viscosidade (`viscous = true`, 3ª linha):** default efetivo `Qp = 60` (`03b`) vs **`Rap_rad(ω) + Rap_visc(√ω)`** (`bp4.js`).
- **Desvio `PAR-FOR-002` medido em `BP4-001` (`D = 80 mm`, `Vf = 20 L`, `Fb = 60 Hz`, `k = 0,732`):** `Lp(k·√Sp) = 15,6601 cm` vs `Lp(k·D) = 14,9938 cm` (`ΔL = 0,6663 cm`). Alimentar `Lp(k·D)` em `bp4.js` desloca `Fb` para **`60,9823 Hz`** (`+0,9823 Hz`, **`+1,637%`**). No sentido inverso, alimentar `BP4-001.json` (`15,6601 cm`) em `03a` desloca `Fb` para **`59,0637 Hz`** (`-0,9363 Hz`, **`-1,560%`**).

---

## 3. Catálogo de Defeitos Críticos Auditados (`BP4-CRIT-01..12`, base `e019de5`)

| ID | Localização exata (`e019de5`) | Natureza e evidência medida | Linha de correção |
|---|---|---|---|
| **`BP4-CRIT-01`** | `03c:77, 847-853`; `03a:620, 650, 667, 687, 742`; `05b:929-937` | **Inconsistência `v_peak` vs `v_rms` no duto frontal BP4:** `03b` calcula `Upf_mag` em **pico** (`Pg_pk`). `G9_PortAirVel` (`03c:1604`) divide por `√2` (RMS), mas `recalculate` (`airVel`, `#kpiVelVal`, `meta.airVel`, `CAD-06`) e `autoSizeBandPassPorts` **não dividem por `√2`**, superestimando a velocidade em **`+41,4%`**. | `v1.5` |
| **`BP4-CRIT-02`** | `tools/bfrd-reference/io.js:82-98`; `bp4.js:61-80` | **Falha crítica de validação em `io.js` para `bp4`:** `Ql = -2` retorna **`status: 'ok'`, `minReZ = -55,1200 Ω`, `minP = -0,2192 W`**; `Ql = -7` retorna **`status: 'ok'`, `minReZ = -25,8241 Ω`, `minP = -0,3339 W`**; `port.diameter = -0,08` e `port.length = 0` retornam `status: 'ok'`; `Ql = 0`, `V_rear <= 0`, `V_front <= 0`, `port.length = -0,1` e `k_factor = -5` escapam até `SIM_ERROR`. | `v1.5` |
| **`BP4-CRIT-03`** | `03b:32, 50, 60`; `bp4.js:11-18, 86-88` | **Divergência sistemática de perda no duto:** `03b` aplica `Rapf = ωbf·Mapf/Qp` com default efetivo `Qp = 60` (`Math.max(10.0, p.Qp || 60.0)`, Classe C sem fonte primária), enquanto `bp4.js` usa `Rap_rad(ω)` quando `viscous = false` (`-4,97% X`, `-2,21% |Z|`, `+3,09% v` @ `Fb = 60 Hz` em `BP4-001`) e `Rap_rad(ω) + Rap_visc(√ω)` quando `viscous = true` (`-1,74% X`, `-0,77% |Z|`, `+1,07% v` @ `Fb = 60 Hz`). | `v2.0` |
| **`BP4-CRIT-04`** | `03a:968`; `bp4.js:60` (`PAR-FOR-002`) | **Divergência de correção de extremidade:** `03a` usa `kEnd·D`, enquanto `bp4.js` e `BP4-001.json` usam `k·√SpEach = 0,8862·k·D`. Em `BP4-001`, `ΔL = 6,663 mm`, deslocando `Fb` em `~1,6%` (`60,98 Hz` ou `59,06 Hz`). | `v2.0` |
| **`BP4-CRIT-05`** | `tools/bfrd-reference/physics/bp4.js:235` | **`spl_rel_db` normalizado em `fRef = 1000 Hz`:** para uma passa-banda subgrave (`BP4-001`, `Fb = 60 Hz`), `1000 Hz` está em queda profunda, produzindo **`+53,83 dB`** (`Le = 0`) e **`+55,95 dB`** (`Le = 0,8 mH`) em `Fb`. | `v2.0` |
| **`BP4-CRIT-06`** | `03a:369-435`; `09:365, 582` | **HPF automático ancorado em `Fb` em vez de `fcR`/`fL`:** `computeOptimalHpfHz` usa `fRef = Fb` (`03a:371`), gerando `fallback = 0,74·Fb` e `fSubHi = 0,96·Fb` dentro da banda passante. O Wizard `F6` calcula `0,68·fcR` (`09:365`), mas `applyWizardRecommendation` (`09:582`) sobrescreve via `computeOptimalHpfHz`. Mantém clamp `hLin > 1e-4` e falta `hpfStatus` tri-state. | `v1.5` |
| **`BP4-CRIT-07`** | `03c:440-448`; `topologies/bp4.js:7`; `05b:244-258, 572-575`; `05c:587-600, 833`; `06:729` | **Descasamento de duto `slot`/`slot_wall` e área acústica × CAD:** (1) `03c:440-448` só bloqueia `'triangle'`, deixando `'slot'` selecionável apesar de `topologies/bp4.js:7` permitir apenas `['round', 'flared', 'slot_wall']`; (2) `05b:255`/`05c:833` usam `C_min`/`C_med` sem sincronizar `slotW`; (3) `05b:572` não checa colisão de slot no topo contra divisória; (4) `06:729` aplica clamp silencioso `wallH = min(B - 40, p.h)`; (5) em `isBpDualSlot`, baffle/traseira ficam `t` abaixo da face superior `E`. | `v1.5` |
| **`BP4-CRIT-08`** | `03b:12, 35, 179`; `03c:1539-1540`; `bp4.js:119-121` | **Semi-indutância fracionária `leExp < 1,0` e retorno `Zin`:** `03b` suporta `leExp` em `[0,40; 1,0]`, mas `bp4.js` usa `jωLe` puro (`n = 1,0`). Quando `Le_mH > 0` e `leExp < 1,0`, `H(s)` deixa de ser racional (incompatível com polos LHP racionais de `BF-WF-016-R6`/`BF-WF-020-R3`). Além disso, `03b:179` retorna `Zin` sem `Z_Le` (somado apenas em `03c:1539`). | `v1.5` / `v2.0` |
| **`BP4-CRIT-09`** | `03c:74, 525, 1041, 1309, 1880-1910`; `01:785-787` | **Lacunas de validação, bordas DSP e `Strouhal` multi-duto:** `FIS-02` (`03c:525`) e `applyProjectData` (`01:785`) deixam passar `vrInput` vazio/`NaN` (`applyProjectData` aceita até `vrInput <= 0`); `analyzeTransferAlignment` (`03c:74`) ignora `hpfMag·lpfMag` em `fL`/`fH`/`peakDb`/`rippleDb`; `F3_sys` omite `FH_sys`; `portRadM = sqrt(Sp_total/π)` (`03c:1041, 1309`) infla `Strouhal` por `√N`. | `v1.5` |
| **`BP4-CRIT-10`** | `01:239-241, 290-299, 321-329`; `03c:120` | **Janela truncada de alertas e campo morto:** `evaluatePhysicalConstraints` limita `G1` e `G13` a `[Fb, fHi]`, ignorando `[fL, Fb]` e abaixo de `fL`; `paTheoDb` (`03c:120`) é calculado e nunca exibido. | `v1.5` |
| **`BP4-CRIT-11`** | `01:658, 1249`; `04:1198`; `05c:1043-1112`; `07a:8-454` | **Omissão de `Vr` e metadados em exportações:** `Ref A` (`01:658`), `PNG` (`04:1198`) e cabeçalho `.frd` (`01:1249`) exibem apenas `Vb`/`VF` e `Fb`, omitindo `Vr`; `BuildPack` e `Dossiê A4` omitem parte dos metadados de duto, `QL` e `hpfTuple`. | `v1.5` |
| **`BP4-CRIT-12`** | `docs/SCIENCE-TRACEABILITY.md:227, 232`; `docs/BF-MASTER.md` (`M-06`) | **Não conformidade documental:** `SCIENCE-TRACEABILITY.md §4.7` não possuía bloco `Hipóteses comuns`, apontava `evalBandPassFrequency` na L80 (real L73) e não registrava o default efetivo `Qp = 60` (Classe C) vs `Rap_rad(ω)` / `Rap_visc(√ω)` de `bp4.js` (**reconciliada no `Draft 0.2`**). Imprecisões de `BF-MASTER §15 M-06` ressalvadas em §1.4. | `Draft 0.1/0.2` (`SCIENCE-TRACEABILITY.md`); ressalva em §1.4 |

---

## 4. Contrato Alvo `v1.5` para Caixas BP4

### 4.1 Entradas, Validação Desacoplada, Semântica `ql_mode` e Revisões
1. **Desacoplamento `BF-PROT-DRIVER §4.2`:** exige `driverSpecValidity === 'VALID'` para executar o Estágio 2 (`Vr`, `Vf`, `Fb`, `fcR`, `F3_low_raw`, `F3_high_raw`, `G4_RawAcoustic`, `spl_1w`, `G11`, `G12`, `G13`). Sob `driverDataCompleteness === 'PARTIAL'` (`Pe === null` ou `Xmax === null`), `FIS-02` não bloqueia o Estágio 2, e os Estágios 4–5 retornam **`UNVERIFIED`** sem defaults silenciosos. `Le === null` é preservado (`EPDR`/Zobel/HF = `UNVERIFIED`). Propagar `driverKey`, `parameterProvenance`, `driverProvenanceClass`, `isMixedProvenance`, `hasMissingParameterProvenance`, `tsAuditVerdict` e `impedanceRatingVerdict`.
2. **Semântica JSON-segura de `ql_mode` e endurecimento de `io.js`:**
   - Campos canônicos RFC 8259: `geometry.ql_mode: 'lossless' | 'finite'` e `geometry.ql_value: null | number` (exclusão mútua: `'lossless'` equivale a `ql_value === null`; `'finite'` equivale a `Number.isFinite(ql_value) && ql_value > 0`), aplicados a ambas as câmaras (`Vr`, `Vf`). Proibido serializar `Infinity`.
   - **Rejeição obrigatória `IO_INVALID` em `io.js` antes da execução do solver (proibido `status: 'ok'`, `BF-BP4-RV-002`):**
     - **Regra geral de finitude:** **todo** campo numérico obrigatório deve satisfazer `Number.isFinite(value)` — rejeitar explicitamente **`+Infinity`**, **`-Infinity`**, **`NaN`**, strings numéricas não convertidas e tipos inválidos.
     - Volumes (`V_rear`, `V_front`), `port.diameter` e `port.length`: finitos e **estritamente positivos** (`Number.isFinite(x) && x > 0`).
     - `port.count`: finito, **inteiro** e `>= 1` (`Number.isInteger(x) && x >= 1`).
     - `port.k_factor`: finito e **não negativo** (`Number.isFinite(x) && x >= 0`).
     - `ql_mode` e `ql_value`: devem obedecer integralmente ao contrato JSON-seguro acima (`'lossless'` <=> `null`; `'finite'` <=> `Number.isFinite(x) && x > 0`); unidade inválida também retorna `IO_INVALID`.
   - Em `03c` (e `applyProjectData`), `#vrInput` vazio/`NaN`/`<= 0` e `#fbInput` vazio/`NaN`/`<= 0` (em modo Manual) devem disparar `FIS-02`, sem fallback silencioso para `0,75·Vb` ou sintonia simétrica.
3. **Preservação de `0`/`null`, Referência fria `2π / 1 W / 1 m` e `projectStateRev`:**
   - `Le = 0` e `Vsub = 0` preservados; `FbVr`, `portR*`, `lt*`, `planar*` = `null`.
   - `G4_RawAcoustic` e `SPL_Ref1W_2Pi` (`spl_1w`) permanecem **estritamente frias (`ΔT = 0`, `Rg = 0`, sem DSP)** e imutáveis perante `installationEnv`/`presentationProfile`. Publicar `referencePowerMode: 'thevenin_re_1w'`, `referenceVoltageV`, `referencePowerW: 1`, `sourceImpedanceOhm: 0`, `referenceDistanceM: 1`, `radiationSpace: '2pi_ground_plane'`, `presentationProfile`, `installationEnv` e `envDescriptors[]`.
   - **Matriz `projectStateRev` (`bp4`) e 3 dimensões ortogonais (`BF-ENGINEERING-WORKFLOW-01 §1.3, §2.1`):** `driverRev` / `alignmentRev` (`Vr`, `Vf`, `Fb`, `ql_mode`/`ql_value`, `portGeom`) invalidam Estágios 2–7; `simRefRev` invalida 2–7; `limitsRev` (`P_amp`, `Z_min_amp`, cabos, `ΔT`) invalida 4, 5, 7 (e `G6` no 6); `protectionRev` (`HPF`, `LPF`, `Zobel`, excitação) invalida 5, 4 pós-DSP, 6, 7; `envRev` invalida 6 e resumo do 7; `cadRev` invalida 7 (e `alignmentRev` se alterar `Vr`/`Vf` líquidos ou geometria do duto).
   - Mapear barreiras duras nas 3 dimensões ortogonais: **Viabilidade (`FEASIBLE | INFEASIBLE | UNVERIFIED`)**, **Aprovação (`APPROVED_FOR_BUILD | REJECTED_FOR_BUILD`)** e **Exportação (`BLOCKED | EXPORTED_APPROVED | DIAGNOSTIC_EXCEPTION_NOT_FOR_BUILD`)**.

### 4.2 Alinhamento Pareto Completo e Exceção Formal `BF-EXC-BP4-001` (`s^m`)
1. **Pipeline Pareto (`bp4`, sem pontuação única — `BF-ENGINEERING-WORKFLOW-01 §3`):**
   - **Passo A (barreiras intrínsecas e validade numérica):** `Xpk_sinusoidal_sweep <= Xmax` em `B_exc,ref` (teto `min(max(200 Hz, 2·F3_high_Hz), f_exc_max)`), `portVelocityMargin_ref_pct >= 0%` avaliado estritamente sobre **`v_rms_ref,p(f)`** em `B_ref,p = [min(F3_low_Hz, max(10 Hz, 0,5·Fb)), max(2·F3_high_Hz, 4·Fb)]` contra `v_limit_cfg` (padrão `0,07·c(T)`), `passbandRipple_dB <= maxAllowedRippleDb` (padrão `6,0 dB`, malha fixa `N = 64` em `B_usable = [F3_low_Hz, F3_high_Hz]`), passividade e validade numérica (`INVALID_PASSBAND`, `INVALID_GROUP_DELAY`, `INVALID_METRIC`). `UNVERIFIED` elimina o candidato da aprovação automática. **Heurísticas Classe C** (`Strouhal < 1,0`, `f_pipe1 < 400 Hz`, `aspectRatio > 8:1`, `BP_DIVIDER_MAGNET_PROXIMITY`) têm efeito exclusivo de aviso (**`warn`**) e **nunca** eliminam candidatos no Passo A.
   - **Passo B (dominância estrita sem `ε`):** `(F3_low_Hz [min], bandwidth_Hz [max], passbandRipple_dB [min], groupDelayPeak_ms [min], Vtotal_L [min], portVelocityMargin_ref_pct [max], usableSensitivity_dB [max])`.
   - **Passo C (quantização + desempate):** índices `idx_k` em `K('bp4') = {Vf_L, Vr_L, Fb_Hz, portF_Area_cm2, portF_Len_cm}` (`Δ_Vf = Δ_Vr = 0,01 L`, `Δ_Fb = 0,01 Hz`, `Δ_portF_Area = 0,1 cm²`, `Δ_portF_Len = 0,1 cm`), `d_cell`, `s_k` (`10^4`, ordenação) e `d_exact = 0` IEEE-754 não arredondada (`-0 -> +0`). Desempates por perfil (`ε_F3 = 0,2 Hz`, `ε_ripple = 0,1 dB`, `ε_gd = 0,5 ms`, `ε_sens = 0,1 dB`, `ε_Vb = 0,1 L`, `ε_vel = 0,5%`): `musical` (`passbandRipple_dB [min] -> groupDelayPeak_ms [min] -> F3_low_Hz [min] -> chave canônica`); `subgrave` (`F3_low_Hz [min] -> passbandRipple_dB [min] -> usableSensitivity_dB [max] -> chave canônica`); `spl` (`usableSensitivity_dB [max] -> Vtotal_L [min] -> portVelocityMargin_ref_pct [max] -> chave canônica`). Chave canônica física completa verbatim conforme `BF-ENGINEERING-WORKFLOW-01 §3`: `('bp4', Vtotal_L [min], Fb_Hz [min], Vf_L [min], Vr_L [min], portF_Area_cm2 [max], portF_Len_cm [min])`.
2. **Exceção Formal `BF-EXC-BP4-001` (`BF-MASTER §14.1`) — Fatoração de $s^m$ em `BF-WF-016-R6`:**
   - **Regra superior excepcionada:** `BF-ENGINEERING-WORKFLOW-01 §3` (`BF-WF-016-R6`: guarda `|Re(s_r)| >= σ_min` em todas as raízes reduzidas).
   - **Justificativa matemática e domínio:** para `leExp === 1,0` (modelo racional), `H_bp4(s)` (com HPF) possui fator $s^m$ na origem com multiplicidade $m = 2 + k_{\text{HPF}}$ (pois `H(s) = jωMas·(Upf/Pg)` contém $s^2$ no numerador pela derivada da pressão de radiação + derivada do fluxo na câmara traseira selada). Em $B_{\text{gd}}$ contido em $(0, \infty)$ (`g_min >= 5 Hz`), `arg((jω)^m) = m·π/2` é constante, com contribuição identicamente nula a `M_φ` e `L_τ`.
   - **Regra operacional:** após redução coprima, fatora-se $H(s) = s^m \cdot H_{\text{rem}}(s)$; aplica-se a verificação separada de estabilidade LHP e guarda do eixo imaginário às raízes de $H_{\text{rem}}(s)$ para `M_φ` e `L_τ`, mantendo $N(s)$ integral em `L_y` (`BF-WF-020-R3`).
   - **Restrições não-racionais:** quando `Le_mH > 0` e `leExp < 1,0` (semi-indutância fracionária de Leach, $s^n$), ou qualquer termo exponencial de atraso, a função deixa de ser racional em `s` e a certificação retorna **`UNVERIFIED`** (`EXTREMUM_UNVERIFIED`), sendo avaliada apenas em modo diagnóstico/malha.
   - **Contrato de verificação (`BP4-EXC-001`) e critérios objetivos:**
     - **Identificador do teste futuro:** `BP4-EXC-001` (gate `v1.5` em `tests/guardian.test.js` / `tests/bp4-contract.test.js`).
     - **Casos e tolerâncias numéricas (positivos e negativos obrigatórios, `BF-BP4-RV-004`):**
       - *Casos positivos racionais:* avaliar alinhamentos Butterworth (`S = 0,707, Pa = 0`), Bessel (`S = 0,866, Pa = -1,5`) e Chebyshev (`S = 0,50..0,60, Pa = +1,5..+3,0`), com `QL` em `{5, 7, 15, lossless}`, `Le` em `{0, 0,8 mH}` com `leExp = 1,0`, sem HPF e com HPF `LR24` / `BW2`, em malha log de 200 pontos (`5..20000 Hz`):
         - `(i-a)` **estabilidade estrita LHP dos polos:** todos os polos remanescentes $p_k$ de $H_{\text{rem}}(s)$ devem satisfazer `Re(p_k) <= -1e-4 rad/s`;
         - `(i-b)` **guarda do eixo imaginário:** todas as raízes remanescentes $s_r$ (polos e zeros) de $H_{\text{rem}}(s)$ devem satisfazer `|Re(s_r)| >= 1e-4 rad/s`;
         - `(ii)` o resíduo de atraso de grupo entre a derivada analítica integral de $H(s)$ e a obtida via $H_{\text{rem}}(s)$ deve satisfazer `|Δτ_g| <= 1e-6 s` (`1e-3 ms`);
         - `(iii)` o erro relativo em `L_y` (com $N(s)$ integral) deve ser `<= 1e-4%`.
       - *Casos negativos não-racionais obrigatórios:* (1) `Le_mH > 0` (ex.: `0,8 mH`) com `leExp < 1,0` (ex.: `0,65` e `0,80`); e (2) termo exponencial de atraso ativo (`e^{-sτ}`, `τ > 0`). Em **ambos** os casos, verificar que a rotina retorna explicitamente **`UNVERIFIED` / `EXTREMUM_UNVERIFIED`** e que **nenhum** caminho de fallback promove certificação racional.
     - **Status atual e condição de aprovação:** **CONDICIONADA À IMPLEMENTAÇÃO E APROVAÇÃO DO GATE FUTURO `v1.5` (`BP4-EXC-001` ainda não implementado nem executado nesta Etapa 5 documental; permanece `UNVERIFIED` até evidência `PASS` no CI).**
     - **Comportamento em caso de falha:** se `BP4-EXC-001` não estiver aprovado no gate `v1.5`, falhar em qualquer caso positivo ou negativo, detectar polo remanescente com `Re(p_k) > -1e-4 rad/s`, detectar raiz remanescente com `|Re(s_r)| < 1e-4 rad/s`, ou certificar caso não-racional por fallback, a certificação sob `BF-WF-016-R6` é **rejeitada** (`FAIL` / `EXTREMUM_UNVERIFIED`), bloqueando aprovação automática do candidato.

### 4.3 Planos Elétricos, Aerodinâmica de Dutos, HPF Tri-State, `F3_sys` e `EPDR`
1. **Planos de referência elétrica/DSP (5 planos explícitos):** (1) Entrada do DSP (`0 dBFS` referência), (2) Saída do DSP (`H_HPF·H_LPF`; `LT` bloqueada em `bp4`), (3) Terminais do amplificador (pré-cabo), (4) Terminais do alto-falante (pós-cabo + Zobel opcional), (5) Bobina do driver (teto térmico `Pe` sobre `Re(T)`).
2. **Aerodinâmica do duto frontal:**
   - **Grandeza normativa da barreira:** `portVelocityMargin_ref_pct` e `portVelocityMargin_op_pct` utilizam **estritamente `v_rms`** (`v_rms_ref,p(f)` contra `v_limit_cfg`, padrão `0,07·c(T)`). Correção obrigatória de **`BP4-CRIT-01`**: dividir `bpEval.maxUpf` por `√2` em `recalculate` (`03c:77, 847-853`) e `autoSizeBandPassPorts` (`03a:620+`), unificando com `G9_PortAirVel`. Para regime senoidal, `v_peak = √2 · v_rms` deve ser rotulado explicitamente em gráficos/exportadores.
   - Limiares configuráveis sobre `v_rms`: `5% Mach` (`c·0,05`, amarelo) e `7% Mach` (`c·0,07`, vermelho); em `flared`, rotular explicitamente quando o piso `24,0 m/s` prevalecer sobre `7% Mach`.
   - `computePortStrouhal` deve receber o raio individual **`a_each = sqrt(Sp_each/π)`** (`BP4-CRIT-09`). `St < 1,0`, `f_pipe1 < 400 Hz`, `AR > 8:1` e `BP_DIVIDER_MAGNET_PROXIMITY` são **avisos Classe C (`warn`)**.
3. **Proteção HPF tri-state e limites operacionais:**
   - Corrigir `computeOptimalHpfHz()` (`BP4-CRIT-06`) para ancorar a banda subsônica em **`fcR` / `F3_low_Hz`** (em vez de `Fb`), alinhando com o Assistente F6 (`09:365`), remover o clamp `hLin > 1e-4` devolvendo valor atenuado, verificar `Xmax`, `Pe`, `v_rms` do duto, `Z_min_amp` e `NBR 5410`, adotar `hpfStatus` tri-state (`'FEASIBLE' | 'INFEASIBLE' | 'UNVERIFIED'`, `hpfSelected: null` quando não `'FEASIBLE'`) e expor a **tupla operacional completa de 14 campos** conforme `BF-ENGINEERING-WORKFLOW-01 §3`:
     `(excitationMode, sourceVoltageRmsV, nominalRefPowerW, sourceImpedanceOhm, activePowerAtPeakW, filterType, hpfCandidate, hpfStatus, hpfSelected, F3_sistema, xMaxPredictedMm, xMaxFreqHz, xMaxMarginPct, infeasibilityReason)`.
   - Estender `evaluatePhysicalConstraints()` (`BP4-CRIT-10`) para cobrir `f < Fb` em `G1` e `G13`.
4. **Convenções determinísticas de banda passa-banda e `refPassbandLevel_dB` (`BF-BP4-RV-001`):**
   - **Algoritmo determinístico para `refPassbandLevel_dB` (resposta pura `G4_RawAcoustic`, sem DSP, `2π`, malha fixa `N = 320` log-espaçada em `[5, 2000] Hz`):**
     1. Calcular `peakDb = max_i G4_raw(f_i)` e `fPeak = f_i` correspondente (em empate exato, menor `f_i`). Se `peakDb` não for finito ou `<= -80 dB` (sem resposta válida), retornar **`UNVERIFIED`** (`INVALID_PASSBAND`).
     2. **Caso unimodal** (único máximo local dentro de `3,0 dB` abaixo de `peakDb`): `refPassbandLevel_dB = peakDb` (alinhamentos Butterworth/Bessel/estendida).
     3. **Caso multimodal / Chebyshev com ondulação:** identificar todos os máximos locais dentro de `6,0 dB` abaixo de `peakDb` em ordem crescente de frequência (`f_p1 < ... < f_pk`). Se houver ao menos 2 máximos locais, definir `fCenter = sqrt(f_p1 · f_pk)` e avaliar `G4_raw(fCenter)`; se existir mínimo local único (vale central) entre `f_p1` e `f_pk`, `refPassbandLevel_dB = G4_raw(f_vale)` (alinhando com o nível de ganho central `Pa` de síntese BP4); caso contrário, `refPassbandLevel_dB = 0,5 · (peakDb + min_{f em [f_p1, f_pk]} G4_raw(f))`.
   - **`F3_low_raw` / `F3_high_raw` (sem DSP, diagnóstico de transferência):** cruzamentos log-lineares em **`peakDb - 3,0103 dB`** sobre `G4_RawAcoustic`.
   - **`F3_low_Hz` / `F3_high_Hz` (Pareto `BF-ENGINEERING-WORKFLOW-01 §3`):** cruzamentos log-lineares em **`refPassbandLevel_dB - 3,0000 dB`** sobre `G4_RawAcoustic`.
   - **`F3_sys_low` / `F3_sys_high` (pós-DSP, sobre `G4_NormAmp`):** aplicar exatamente o mesmo algoritmo determinístico acima sobre `G4_NormAmp` para obter **`refPassbandLevel_sys_dB`**, buscando os cruzamentos log-lineares em **`refPassbandLevel_sys_dB - 3,0000 dB`**. `FH_sys` (`F3_sys_high`) é obrigatório em `v1.5` (`BP4-CRIT-09`).
   - **Tratamento determinístico de cruzamentos múltiplos, bandas descontínuas e falhas:**
     - Em múltiplos cruzamentos acima de `limiar = ref - 3,0 dB`, selecionar o **intervalo contínuo que contém `fPeak`** (banda principal); `F3_low` é o primeiro cruzamento ascendente à esquerda de `fPeak` e `F3_high` é o primeiro cruzamento descendente à direita de `fPeak`. Bandas secundárias desconectadas são registradas em flag `DISCONNECTED_PASSBAND_DETECTED` (não fundidas).
     - Ausência de cruzamento inferior (`G4[0] >= limiar`) ➔ `F3_low: null` + `F3_LOW_BELOW_GRID_MIN`; ausência de cruzamento superior (`G4[N-1] >= limiar`) ➔ `F3_high: null` + `F3_HIGH_ABOVE_GRID_MAX`.
     - Se `G4` nunca atingir `refPassbandLevel` finito, ou se `F3_low >= F3_high`, retornar **`F3_low: null`, `F3_high: null`, `UNVERIFIED` / `INVALID_PASSBAND`**.
5. **`EPDR` — Passividade, fronteira `Re(Z) = 0` e incerteza própria:** `Re(Z) < 0` ➔ `FIS_PASSIVITY_VIOLATION` (`EPDR: null`); `Re(Z) === 0` (`|θ| = π/2`) ➔ `EPDR: null` + `'UNBOUNDED_REACTIVE_BOUNDARY'` / `'UNVERIFIED'`; publicar `minEpdrGlobal`, `minEpdrInBand` e `epdrUncertaintyStatus` (`ZERO_UNCERTAINTY | UNCERTAINTY_DECLARED | UNCERTAINTY_UNKNOWN`).

---

## 5. Matriz de Persistência, CAD/PGS e Exportadores (`bp4`, 10 canais)

| Canal (`e019de5`) | Obrigatórios (`v1.5`) | Opcionais `v1.5` | `N/A` (`bp4`) | Regra `null` vs `0` | Round-Trip Exigido (`v1.5`) | Defeitos / Vazamentos `v1.4` |
|---|---|---|---|---|---|---|
| `currentCurves.meta` (`03c:1943-2015`) | `driverKey`, `parameterProvenance`, `driverProvenanceClass`, `tsAuditVerdict`, `Vr`, `Vb` (`Vf`), `Fb`, `fcR`, `qtcR`, `alphaR`, `alphaF`, `F3_low`, `F3_high`, `F3_sys_low`, `F3_sys_high`, `ql_mode`, `ql_value`, `portGeom`, `referencePowerMode`, `referenceVoltageV`, `referencePowerW`, `sourceImpedanceOhm`, `referenceDistanceM`, `radiationSpace`, `presentationProfile`, `installationEnv`, `envDescriptors[]` | `minEpdrGlobal/InBand`, `epdrUncertaintyStatus`, `hpfTuple`, `minStrouhal`, `rCurvM`, `paTheoDb` | `FbVr`, `portR*`, `lt*`, `planar*`, `pathDelayM` | `null` para N/A e `ql_mode='lossless'`; **proibido `Infinity`** | **N/A (runtime)** | `meta.airVel` usa `maxUpf` pico (`+41,4%`); `portRadM` inflado por `√N`; falta `FH_sys`, `referencePowerMode` e proveniência |
| `bassforge-project/v1` (`01:711-950`) | Snapshot driver, `vrInput`, `vbInput`, `fbInput`, `ql_mode`, `ql_value`, `bpAlignPreset`, `bpTargetS`, `bpTargetPa`, `Vsub`, `portType`, dimensões do duto frontal, `wlSlotOrient`/`wlPortOffset`, `thermalDeltaT`, `projectStateRev` | `hpf/lpf/zobel`, `amp*` | `fbVrInput`, `portR*`, `isLtEnabled` | `Le=0`, `Vsub=0`, `ql_value=null` preservados | **Sim (lossless JSON)** | `applyProjectData` (`01:785-787`) não valida `vrInput` vazio/`NaN`/`<= 0` |
| `BFRD JSON` (`io.js`, `BP4-001.json`) | `driver`, `environment`, `architecture: 'bp4'`, `geometry.V_rear > 0`, `geometry.V_front > 0`, `ql_mode`, `ql_value`, `port` (`count`, `diameter > 0`, `length > 0`, `k_factor >= 0`), `excitation` | `viscous_losses`, `results`, `diagnostics`, `expected` (`GM-v2`) | `Fb_rear`, `port_rear`, `planar*`, `lt*` | `ql_mode='lossless' <=> ql_value: null` | **Sim (lossless JSON)** | `io.js:82-98` não valida geometria (`Ql=-2` retorna `minReZ=-55,12 Ω`, `status:'ok'`); `BP4-001` só cobre 1 duto cilíndrico |
| `bassforge-buildpack/v1` (`05c:1043-1112`) | `driverKey`, `Vr`, `Vf`, `Fb`, `fcR`, `bpChambers`, `ql_mode`, `ql_value`, `portGeom`, `lvMm`, `SpCm2`, `Vduto`, `VtotSim`, `validation`, `exportAuthorization` | `hpfTuple`, `minEpdr*`, `airVelRms`, `airVelPeak`, `machPct`, `minStrouhal`, `rCurvM`, `F3_sys_low/high`, `tempC/c/rho` | `FbVr`, `portR*`, `lt*` | `"N/D"` para `null` | **Sim (lossless JSON)** | Omite `QL`, `tempC/c/rho`, `minStrouhal`, `rCurvM`, `F3_sys_low/high` e `exportAuthorization` |
| Dossiê A4 (`07a:1-540`) | `Vr`, `Vf`, `Fb`, `fcR`, `F3_low`, `F3_high`, `ql_mode`, `portGeom`, `airVelRms`/`airVelPeak`/`velWarn`/`velLimit`, `DIVISÓRIA`, `Tampo Superior`, `VtotSim`, status barreiras | `hpfTuple`, `EPDR` duplo | `FbVr`, `portR*`, `lt*` | `"N/D"` para `null` | **Não (relatório)** | Omite `QL`, `kEnd`, `deltaLM`, `fPipe1`, `AR`, `minStrouhal`, `rCurvM` |
| Export `.frd` (`01:1245-1275`) | Freq., `SPL`, `Fase`, `Vr`, `Vf`, `Fb`, `QL`, `portType`, `Lv`, `Sp`, `kEnd`, `tempC`, `referencePowerMode` | `hpf/lpf`, `ΔT`, `nDrivers` | `FbVr`, `lt*` | `"N/D"` para `null` | **Parcial (tabular)** | Cabeçalho `.frd` (`01:1249`) **omite `Vr`**, `QL`, `portType`, `Lv`, `Sp`, `kEnd`, `tempC` |
| Export `.zma` (`01:1276-1307`) | Freq., `|Z|`, `Fase`, `Vr`, `Vf`, `Fb`, `ql_mode`, `ql_value`, `ΔT`, `Zobel`, `Le`, `leExp`, `nDrivers` | `curveSource` | `FbVr`, `lt*` | `"N/D"` para `null` | **Parcial (tabular)** | Omite `Vr`, `Vf`, `Fb`, `QL`, `Zobel`, `tempC`, `Le/leExp`, `nDrivers` |
| CAD PGS, DXF 2D/3D, OBJ, `.FCMacro` (`05b`, `05c`, `06`, `06c`, `07b`, `07c`) | Cotas PGS `G01–G12`, `P_BP_DIVIDER*`, `P_TOP` (`[F2]` em slot), duto `-Y`, `exportAuthorization` | Metadados `Vr`/`Vf`/`Fb`/`QL` | `FbVr`, `portR*`, `lt*` | `Vduto >= 0` | **Parcial (geométrico)** | `slot` vs `slot_wall` descasado (`BP4-CRIT-07`); `05b:572` não checa colisão de slot no topo com divisória; `06:729` clamp `B-40`; `isBpDualSlot` baixa baffle/traseira em `t` |
| Snapshot A (`01:649-699`) | `CHART_REGISTRY` completo + `G4_RawAcoustic`, `G6_SPLMaxReal`, `G11_PhaseDeg/NoZobel`, `meta` (`Vr`, `Vf`, `Fb`) | `G3_Re/Im/PhaseDeg` | `G2/G9` traseiros, `lt*` | `null` preservado | **N/A (runtime)** | Rótulo `Ref A` (`01:658`) **omite `Vr`** |
| `localStorage` / Auditor `.ZMA` (`01:583-637`; `08b`) | `localStorage`: apenas prefs UI (`BASSFORGE_PREFS_V1`); Auditor `.ZMA`: `fbMeasured`, `fcRMeasured`, `uncertaintyStatus` | `qLMeasured` | Dados acústicos em `localStorage` | Sem `uncertaintyStatus`, veredito = `UNVERIFIED` | **N/A** | Auditor `.ZMA` sem `uncertaintyStatus` explícito |

---

## 6. Revisões Matemáticas Reservadas para `v2.0` (`GM-BFRD-01-v2`)

1. **Unificação de perdas de duto (default efetivo `Qp = 60` vs `Rap_rad(ω)` / `Rap_visc(√ω)`):** decidir se `03b` substitui o default efetivo `Qp = 60` (Classe C) por `Rap_rad(ω)` + `Rap_visc(√ω)` opt-in alinhando com `bp4.js` (`BP4-CRIT-03`).
2. **`PAR-FOR-002`:** unificar correção de extremidade entre `03a:968` (`kEnd·D`) e `bp4.js:60` (`k·√SpEach`) com regeneração de `BP4-001.json` e `GM-BFRD-01-v2`.
3. **Normalização de `spl_rel_db` em `bp4.js:235`:** substituir `fRef = 1000 Hz` (`+55,95 dB` em `Fb = 60 Hz`) pelo platô da banda passante ou pico de referência (`BP4-CRIT-05`).
4. **Semi-indutância `leExp` no satélite `bp4.js`:** avaliar suporte a `leExp` (Leach) em `bp4.js` ou declarar explicitamente o escopo racional `n = 1,0` (`BP4-CRIT-08`).
5. **Unificação atmosférica `20 °C`:** reconciliar `BF_ATMO_REF` (`1,205585 / 343,370064`), `BP4-001.json` / `REF_ENV` (`1,204 / 343,37`) e `BFRD-01.json` (`1,2041 / 343,2`).
6. **Validação experimental de bancada:** medição independente de resposta passa-banda, 2 picos de `Z(f)`, excursão e ruído de duto frontal (`EQ-SYS-02`).

---

## 7. Matriz de Rastreabilidade e Cobertura no Gate (`e019de5` / Gate `6083d1c`)

> Estados de maturidade seguem estritamente `BF-MASTER §6`. Gate `39/39 PASS` validado em `6083d1c`.

| ID | Requisito | Implementação (`e019de5`) | Teste real (`scripts/gate.js`, validado em `6083d1c`) | Evidência / Escopo verificado | Estado de maturidade | Observações / Lacunas | Versão-alvo |
|---|---|---|---|---|---|---|---|
| `BP4-01` | Malha acoplada `03b` (`Zr`, `Zf`, `Zload`, `rPf`, `Z_Le` motriz) e séries `03c` | `03b:18-184`, `03c:1536-1620` | `guardian` S6/S7/S23, `bfrd-reference-solver` | 2 picos `|Ze|`, `Uc`, `Upf`, paridade com tolerância alargada (`SPL ±1 dB`, `Z ±10%`, `X ±12%`, `v ±18%`) | `Testada` | `BP4-CRIT-01` (`airVel` pico), `BP4-CRIT-03` (`Qp=60`), `BP4-CRIT-08` (`leExp`); ressalva §1.4 | `v1.4` / `v1.5` / `v2.0` |
| `BP4-02` | Satélite `bp4.js` (Módulo 4) e `io.js` | `bp4.js:1-319`, `io.js:82-98` | `bfrd-module4-bandpass-planar`, `bfrd-reference-solver` | Identidades RMS/pico, passividade, `viscous_losses`, limites `Vr→∞ ⇒ vented` e `Sp→0 ⇒ sealed(Veq)` | `Testada` | `BP4-CRIT-02`: `io.js` aceita `Ql=-2` (`minReZ=-55,12 Ω`, `status:'ok'`); `spl_rel_db` em `1000 Hz` | `v1.5` / `v2.0` |
| `BP4-03` | Golden Master `BP4-001.json` (`GM-BFRD-01-v1`) | `engineering/bfrd/reference-projects/bp4/BP4-001.json` | `bfrd-golden-master` | `sha256`, `alpha_rear`, `alpha_front`, `fc_rear_hz`, `fb_front_hz` preservados | `Testada` | Só 1 duto cilíndrico reto; `PAR-FOR-002` aberto | `v1.4` / `v2.0` |
| `BP4-04` | Velocidade do duto frontal (`v_rms` vs `v_peak`) e `Strouhal` | `03c:77, 847-853, 1041, 1309, 1587-1604`, `03a:620+` | `strouhal`, `guardian` S23 | Fórmula unitária de Strouhal e `G9` RMS | `Implementada` | `BP4-CRIT-01` (`+41,4%` em `airVel`/CAD-06/`03a`), `BP4-CRIT-09` (`portRadM` multi-duto) | `v1.5` |
| `BP4-05` | Síntese (`S`, `Pa`), Assistente F6 e proteção HPF | `03b:818-917`, `03a:92-112, 369-435, 604-750`, `09:361-367, 582` | `forensic-auto-design`, `forensic-wizard-f6`, `guardian` S24 | Fluxos funcionais de síntese e F6 | `Testada` | `BP4-CRIT-06` (`computeOptimalHpfHz` em `Fb` sobrescreve `0,68·fcR`), falta `hpfStatus` tri-state | `v1.5` |
| `BP4-06` | `analyzeTransferAlignment()`, bordas `fL`/`fH`/`F3_sys`/`FH_sys` e alertas | `03c:60-137, 1880-1910`, `01:228-420` | `guardian` S6/S23 | Métricas nominais de banda e ripple | `Testada` | `BP4-CRIT-09` (`hpf*lpf` ausente em `fL`/`fH`, falta `FH_sys`), `BP4-CRIT-10` (`G1`/`G13` sem `f < Fb`) | `v1.5` |
| `BP4-07` | Rastreabilidade científica (`EQ-SYS-02`, `§4.7`) | `docs/SCIENCE-TRACEABILITY.md` | — | Reconciliação documental neste `Draft 0.1` | `Implementada` | `Qp=60` marcado como Classe C; `bp4.js` distinguido; fonte `R-32` segue `🟡 2ª mão` | `v1.4` / `v2.0+` |
| `BP4-08` | CAD PGS (`P_BP_DIVIDER*`, `P_TOP`, duto `-Y`), DXF/OBJ/FreeCAD | `topologies/bp4.js`, `05b`, `05c`, `06`, `06c`, `06d`, `07a/b/c` | `cad-matrix` (172 cenários), `forensic-cad-exporters`, `forensic-flow-to-pdf` | Zero colisões na matriz PGS/CAD | `Validada (geométrica)` | `BP4-CRIT-07` (`slot` vs `slot_wall`, `C_min`, `05b:572`, `06:729`, `isBpDualSlot`) | `v1.5` |
| `BP4-09` | Persistência e exportadores (10 canais, preservação de `Vr`) | `01:583-950, 1245-1307`, `04:1198`, `05c:1043`, `07a` | `forensic-project-json`, `forensic-factory-defaults` | Round-trip de `vrInput`/`bpAlignPreset`/`bpTargetS/Pa` | `Testada` | `BP4-CRIT-09` (`applyProjectData` sem validar `vrInput`), `BP4-CRIT-11` (`Vr` omitido em Ref A/PNG/FRD/ZMA) | `v1.5` |
| `BP4-10` | Exceção `BF-EXC-BP4-001` (`s^m` em `BF-WF-016-R6`) | §4.2 deste protocolo | `BP4-EXC-001` (futuro gate `v1.5`) | Não implementado nem executado nesta Etapa 5 documental | `UNVERIFIED` | Condicionada à aprovação de `BP4-EXC-001` no gate `v1.5` | `v1.5` |

---

## 8. Rastreamento Integral dos Achados da Auditoria Adversarial (`BF-BP4-001`..`BF-BP4-014`)

| ID | Síntese do Achado Preventivo (incorporado já no `Draft 0.1`) | Seção | Disposição |
|---|---|---|---|
| `BF-BP4-001` | Verificação exata de linhas e ressalva formal de `BF-MASTER §15 M-06` (`03b:18-184, 818-917`; `03c:60-137, 679-727, 847-853, 1536-1620`) | `§1.4`, `§2.1`, `§7` | Incorporado no `Draft 0.1` |
| `BF-BP4-002` | Sonda de paridade explicitamente rotulada como derivada (não execução direta do fixture congelado `BP4-001`) | `§2.3` | Incorporado no `Draft 0.1` |
| `BF-BP4-003` | Reprodução de violação ativa de passividade em `io.js` para `bp4` (`Ql=-2` ➔ `minReZ=-55,1200 Ω`, `minP=-0,2192 W`, `status:'ok'`) | `§3` (`BP4-CRIT-02`), `§4.1` | Incorporado no `Draft 0.1` |
| `BF-BP4-004` | Inconsistência `v_peak` vs `v_rms` (`+41,4%`) em `03c:77, 847-853` e `03a:620+`; barreira normativa mantida estritamente em `v_rms` | `§2.1`, `§3` (`BP4-CRIT-01`), `§4.2`, `§4.3` | Incorporado no `Draft 0.1` |
| `BF-BP4-005` | Divergência do default efetivo `Qp=60` (`03b`) vs `Rap_rad(ω)` / `Rap_visc(√ω)` (`bp4.js`) e `spl_rel_db` em `fRef=1000 Hz` (`+55,95 dB` @ `Fb`) | `§2.2`, `§2.3`, `§3` (`BP4-CRIT-03/05`), `§6` | Incorporado no `Draft 0.1/0.2` |
| `BF-BP4-006` | `PAR-FOR-002` medido em `BP4-001` (`ΔL = 6,663 mm`, `Fb = 60,9823 Hz` ou `59,0637 Hz`) | `§2.3`, `§3` (`BP4-CRIT-04`), `§6` | Incorporado no `Draft 0.1` |
| `BF-BP4-007` | Descasamento `slot`/`slot_wall`, `C_min`, `05b:572`, `06:729` e `isBpDualSlot` no CAD | `§3` (`BP4-CRIT-07`), `§5` | Incorporado no `Draft 0.1` |
| `BF-BP4-008` | Semi-indutância fracionária `leExp < 1,0` não-racional (`UNVERIFIED`) e `Zin` sem `Z_Le` em `03b:179` | `§2.1`, `§3` (`BP4-CRIT-08`), `§4.2` | Incorporado no `Draft 0.1` |
| `BF-BP4-009` | Exceção `BF-EXC-BP4-001` com `BP4-EXC-001`, estabilidade LHP (`Re(p_k) <= -1e-4`), guarda eixo imaginário (`|Re(s_r)| >= 1e-4`) e status `UNVERIFIED` | `§4.2`, `§7` (`BP4-10`) | Incorporado no `Draft 0.1` |
| `BF-BP4-010` | Pareto Passo A/B/C idêntico a `BF-ENGINEERING-WORKFLOW-01 §3` (`K('bp4')`, chave canônica `('bp4', Vtotal_L, Fb_Hz, Vf_L, Vr_L, portF_Area_cm2, portF_Len_cm)`) | `§4.2` | Incorporado no `Draft 0.1` |
| `BF-BP4-011` | Heurísticas Classe C (`Strouhal < 1,0`, `f_pipe1 < 400 Hz`, `AR > 8:1`, `BP_DIVIDER_MAGNET_PROXIMITY`) exclusivamente como `warn` | `§4.2`, `§4.3` | Incorporado no `Draft 0.1` |
| `BF-BP4-012` | HPF tri-state ancorado em `fcR`/`fL` com tupla operacional completa de 14 campos verbatim e `EPDR` `Re(Z) === 0` + `epdrUncertaintyStatus` | `§3` (`BP4-CRIT-06`), `§4.3` | Incorporado no `Draft 0.1` |
| `BF-BP4-013` | Matriz de 10 canais de persistência/exportação (com `Vr` obrigatório) e reconciliação de `docs/SCIENCE-TRACEABILITY.md §4.7` / `EQ-SYS-02` | `§3` (`BP4-CRIT-11/12`), `§5` | Incorporado no `Draft 0.1` |
| `BF-BP4-014` | Higiene de IP e compatibilidade de renderização na revisão externa (notação ASCII para pertinência) | Todo o documento | Incorporado no `Draft 0.1` |
| `BF-BP4-RV-001` | Algoritmos determinísticos para `refPassbandLevel_dB` (unimodal/multimodal), `refPassbandLevel_sys_dB`, múltiplos cruzamentos, banda descontínua e `UNVERIFIED` | `§4.3` item 4 | Corrigido no `Draft 0.2` |
| `BF-BP4-RV-002` | Exigir `Number.isFinite(value)` em todos os campos obrigatórios de `io.js` (rejeitando `+Infinity`, `-Infinity`, `NaN`) com `IO_INVALID` antes do solver | `§4.1` item 2 | Corrigido no `Draft 0.2` |
| `BF-BP4-RV-003` | Separar atribuição na sonda `§2.3` e `BP4-CRIT-03`: sem viscosidade = `Qp=60` vs `Rap_rad(ω)`; com viscosidade = `Qp=60` vs `Rap_rad(ω)+Rap_visc(√ω)` | `§2.3`, `§3` (`BP4-CRIT-03`) | Corrigido no `Draft 0.2` |
| `BF-BP4-RV-004` | Adicionar casos negativos obrigatórios em `BP4-EXC-001`: `Le > 0` com `leExp < 1,0` e atraso exponencial `e^{-sτ}` retornando `UNVERIFIED` sem fallback racional | `§4.2` | Corrigido no `Draft 0.2` |
| `BF-BP4-RV-005` | Corrigir "Qp=60 fixo" para "default efetivo `Qp = 60` (`Math.max(10.0, p.Qp || 60.0)` em `03b:32`)" em `BF-PROT-BP4.md` e `SCIENCE-TRACEABILITY.md §4.7` | `§1.3`, `§2.1`, `§2.3`, `§3`, `§6`, `SCIENCE-TRACEABILITY.md §4.7` | Corrigido no `Draft 0.2` |
