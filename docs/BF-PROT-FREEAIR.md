# BF-PROT-FREEAIR — Protocolo Oficial de Operação Free-Air (Baffle Infinito `2π`)

- **Documento:** `BF-PROT-FREEAIR`
- **Estado:** `Homologado — Etapa 5 (Free-Air / Baffle Infinito 2π) concluída em 2026-12-26 (Draft 0.2 aprovado por GPT + DeepSeek e congelado sobre commit a4a3e4b)`
- **Autoridades superiores:**
  - `BF-MASTER v1.0` ([docs/BF-MASTER.md](./BF-MASTER.md), homologado no commit `70d189a`)
  - `BF-ENGINEERING-WORKFLOW-01` ([docs/BF-ENGINEERING-WORKFLOW-01.md](./BF-ENGINEERING-WORKFLOW-01.md), homologado no commit `bb120c8`)
  - `BF-PROT-DRIVER v1.0` ([docs/BF-PROT-DRIVER.md](./BF-PROT-DRIVER.md), homologado no commit `7527ac1`)
  - `BF-PROT-SEALED v1.0` ([docs/BF-PROT-SEALED.md](./BF-PROT-SEALED.md), homologado no commit `3f8c9cb`, referência irmã de contrato)
  - `BF-PROT-BASSREFLEX v1.0` ([docs/BF-PROT-BASSREFLEX.md](./BF-PROT-BASSREFLEX.md), homologado no commit `07e2d43`, referência irmã de contrato)
  - `BF-PROT-BP4 v1.0` ([docs/BF-PROT-BP4.md](./BF-PROT-BP4.md), homologado no commit `404f1c2`, referência irmã de contrato)
  - `BF-PROT-BP6 v1.0` ([docs/BF-PROT-BP6.md](./BF-PROT-BP6.md), homologado no commit `e458087`, referência irmã de contrato)
  - `BF-PROT-PLANAR v1.0` ([docs/BF-PROT-PLANAR.md](./BF-PROT-PLANAR.md), homologado no commit `ecf8afb`, referência irmã de contrato)
- **Commit base de código auditado:** `c31221f` (`main`, BassForge SUITE `v1.4.0`; `landing-v2.html` untracked)
- **Evidência do gate em `c31221f`:** `39/39 PASS` (`node scripts/gate.js`), incluindo `bfrd-module2-freeair-sealed`, `bfrd-golden-master`, `forensic-bfrd-parity`, `guardian` e `cad-matrix`

---

## 1. Objetivo, Escopo, Fronteiras e Premissas Físicas

Este protocolo governa os contratos de entrada/saída, invariantes, limites de excursão e potência, proteção, persistência, CAD de painel baffle e critérios de validação da topologia **Free-Air / Baffle Infinito (`free-air`)** no **BassForge SUITE**. Trata-se do último protocolo da **Etapa 5 (`BF-MASTER §14.2`)**.

1. **Separação estrita entre `2π` (Baffle Infinito), `4π` (Monopolo) e Dipolo Aberto (`BF-FA-RV-001`, `BF-FA-RV-002`, `BF-FA-RV-006`):**
   - **Reference Model (modelo ideal):** o modo `free-air` no BassForge (`03c:931–955, 1677–1727` e `free-air.js`) modela **estritamente um Baffle Infinito ideal (`α = 0`, `Fc = Fs`, `Qtc = Qts`) irradiando em semi-espaço `2π` (`r = 1 m`)**. Trata-se de três condições físicas distintas que **nunca** devem ser confundidas: (a) **baffle infinito `2π`**, (b) **fonte monopolar em espaço livre `4π`** e (c) **dipolo aberto (*open-baffle dipole*)**, cujas faces frontal e traseira irradiam em oposição de fase com cancelamento dependente de geometria, distância entre faces, frequência e posição. Qualquer resposta dipolar está **fora do domínio** do solver atual — **não** se atribui atenuação fixa universal a comparações dipolares. Qualquer comparação quantitativa futura de resposta dipolar exige declarar explicitamente: geometria do painel, distância entre as faces, frequência, posição de observação e referência de potência/velocidade de volume.
   - **Physical Implementation (painel CAD finito `A×B`):** no CAD (`05b:896–900`, `05c:630+`), a implementação física é um **painel finito `A×B`**, que **não** equivale automaticamente a um baffle infinito ideal (difração nas bordas e caminho de propagação entre faces introduzem desvios dependentes de frequência e dimensões). A flag `FREE_AIR_ISOLATION` indica separação física entre as faces, **não** certificação acústica de equivalência integral ao baffle infinito.
2. **Interação matemática com `Room Gain` / `Cabin Gain` (`BF-FA-DS-001`):** `G5`/`G7` (automotivo) e `G14`/`G15` (sala) compõem o ganho ambiental por **soma em dB** sobre a resposta `2π` do baffle infinito (`G7 = G4 + T_cabin_dB`, `G5 = G6 + T_cabin_dB`, e forma análoga para `RoomGain`). Sob montagem dipolar aberta (sem vedação), essa soma superestima o reforço de graves e é declarada **fora de domínio** (`FREE_AIR_ISOLATION`).
3. **Modo `'free_air_passthrough'` no Estágio 3 (`BF-ENGINEERING-WORKFLOW-01 §3`, `BF-FA-RV-004`):** `free-air` **não participa** da síntese de alinhamento nem de fronteira Pareto no Estágio 3 (campos de caixa e duto = `null`). Os limites **`Xpk <= Xmax`** em **`B_exc,op = [f_exc_min, f_exc_max]`** (sendo `[5 Hz, 200 Hz]` apenas o intervalo padrão quando o usuário não declarar outra faixa; se a malha não cobrir integralmente o domínio exigido, retornar **`UNVERIFIED`** sem extrapolação silenciosa) e **`Pe`** são **Barreiras Não Compensáveis (`BF-MASTER §1`)**, avaliadas nos Estágios 4–5 com proteção HPF/limiter.
4. **Vínculo explícito com `PAR-FOR-001` (`BF-MASTER §12`):** no motor principal `03c:1677–1727`, `Z_Le(jω)` é somada apenas à impedância terminal (`G11`), ausente na corrente motriz de `G4`, `G6`, `G8` e `G1`. O satélite `free-air.js` inclui `jωLe` na corrente motriz. A harmonização (`PAR-FOR-001`) permanece reservada para `v2.0`.
5. **Ressalva formal sobre `BF-MASTER §15 M-08` (sem reabrir Etapa 0):** `BF-MASTER.md:233` (`M-08`) cita `03c:1657-1704`; em `c31221f`, o ramo real `free-air` está em **`03c:927–956`** e **`03c:1677–1727`**.
6. **Semântica formal de `Vb` e outras premissas `v1.x` (`BF-FA-RV-003`, `BF-FA-DS-002`):**
   - **Semântica de `Vb`:** **`α = 0`** é o invariante físico de ausência de rigidez acústica de câmara traseira fechada (limite teórico `Vb → ∞`); **`Vb` não é aplicável** como volume físico de caixa em `free-air`; **`null`** é a representação contratual obrigatória de campo `N/A`; o valor **`0`** no solver legado `v1.4` é exclusivamente um *sentinel* interno de compatibilidade, **nunca** um volume físico nulo.
   - **Domínio de `splAbsCompact2Pi`:** o satélite utiliza aproximação compacta de fonte pontual em `2π` (`r = 1 m`), válida estritamente para **`ka << 1`**; acima desse domínio, diretividade e efeitos de pistão plano finito não são capturados.
   - Pequenos sinais lineares; `Fc = Fs`, `Qtc = Qts`; `G2_VentSPL = 0` e `G9_PortAirVel = 0` (`null` no satélite); `Linkwitz Transform` bloqueada em `v1.x` (`03c:1099, 1308`); regime térmico manual `ΔT` (`thermalFactor = 1 + 0,00393·ΔT` multiplica `Re` e `Qes`); `G11`/`G3` representam sempre `1` driver.

---

## 2. Modelo Físico Real (`v1.4`), Satélite BFRD e Sondas de Paridade

### 2.1 Solver Principal (`src/sim/03c-physics-solver.js`, `03a-auto-design-ports.js`)
- **Ramo `recalculate` (`03c:927–956`):** `alpha = 0`, `qtc = Qts`, `fc = Fs`, `F3 = fc·√(t1 + √(t1² + 1))` com `t1 = 1/(2·Qtc²) - 1`, `ripple` e `fgmax`/`fxmax` quando `Qtc > 0,7071`, `Vtot = 0,0`.
- **Ramo `generateSimulationData` (`03c:1677–1727`):** `c_tot = Cms`, `r_tot = ωs·Mms/Qms`, `Zin = Re + Bl²/(Rms + j(ωMms - 1/(ωCms))) + Z_Le(jω)` (somado apenas na impedância terminal), `H(s) = s² / (s² + (ωs/Qts)s + ωs²)`, `G2 = 0`, `G9 = 0`, `G10 = G6`, `G8` (pico em mm), `G1 = min(Pe, Pe·(Xmax/exc_mm)²)`, `G12`/`G13`.
- **`03a-auto-design-ports.js` (`L79–80, 372–373, 416`):** retorna `Vb: Math.max(10, Vas), Fb: Fs` sintéticos no `synthesizeOptimalEnclosure`; `computeOptimalHpfHz` usa `Fs`/`fc` com clamp `hLin > 1e-4` e sem `hpfStatus` tri-state.

### 2.2 Solver Satélite BFRD (`tools/bfrd-reference/physics/free-air.js`, `io.js`, `FREE-AIR-001.json`)
- `free-air.js:1–270`: `solvePoint` (`L40–84`), `Ze = Re + jωLe + BL²/Zm` (**com `jωLe` na corrente motriz**), `excursion_m` RMS (`excursion_peak_m = √2·x_rms`), `splAbsCompact2Pi`, `air_velocity_m_s: null` + diagnóstico explícito, `spl_rel_db` normalizado em `fRef = 1000 Hz` (`L146`).
- `FREE-AIR-001.json`: `architecture: { type: "free_air", schema_version: "1.0", geometry: {} }`, `expected: { vas_m3, qts: 0.3800904977, fc_hz: 30 }`, `sha256: f61d5e60...`.

### 2.3 Sondas Node Reproduzidas em `c31221f`

#### Sonda 1 — Validação de `io.js` (`free_air`)
- `geometry: {}`: `status='ok'`, `minReZ=5,8031 Ω`.
- `geometry: { Vb: { value: -10, unit: 'm3' } }`: `status='ok'`, `minReZ=5,8031 Ω` (campos espúrios/negativos ignorados silenciosamente).
- `geometry: null`: `status='error'`, `err='IO_ARCH_GEOMETRY'`.

#### Sonda 2 — Paridade `free-air.js` vs `03c` (`1 W` Thévenin, `Rg = 0`, `Fs = 30 Hz`, `Qts = 0,3801`)

| Regime (`free-air.js` vs `03c`) | `10 Hz` | `20 Hz` | `30 Hz (Fs)` | `50 Hz` | `100 Hz` | `300 Hz` | `1000 Hz` |
|---|---|---|---|---|---|---|---|
| **`Le = 0`** | **`0,0000 dB` / `0,000% X` / `0,000% Z`** | **`0,0000 dB` / `0,000% X` / `0,000% Z`** | **`0,0000 dB` / `0,000% X` / `0,000% Z`** | **`0,0000 dB` / `0,000% X` / `0,000% Z`** | **`0,0000 dB` / `0,000% X` / `0,000% Z`** | **`0,0000 dB` / `0,000% X` / `0,000% Z`** | **`0,0000 dB` / `0,000% X` / `0,000% Z`** |
| **`Le = 0,8 mH` (`PAR-FOR-001`)** | `-0,0341 dB` / `-0,392% X` / `0,000% Z` | `-0,0392 dB` / `-0,450% X` / `0,000% Z` | `0,0000 dB` / `0,000% X` / `0,000% Z` | `+0,1190 dB` / `+1,380% X` / `0,000% Z` | `+0,3307 dB` / `+3,881% X` / `0,000% Z` | `+0,2394 dB` / `+2,794% X` / `0,000% Z` | **`-2,1040 dB` / `-21,513% X` / `0,000% Z`** |

---

## 3. Catálogo de Defeitos Críticos Auditados (`FA-CRIT-01..07`, base `c31221f`)

| ID | Localização exata (`c31221f`) | Natureza e evidência medida | Linha de correção |
|---|---|---|---|
| **`FA-CRIT-01`** | `03c:1677–1727` (`PAR-FOR-001`) | `Z_Le(jω)` ausente na corrente motriz de `G4`, `G6`, `G8` e `G1` (`-2,1040 dB` / `-21,513% X` @ `1000 Hz` com `Le = 0,8 mH`). | `v2.0` |
| **`FA-CRIT-02`** | `free-air.js:146` | `spl_rel_db` normalizado em `fRef = 1000 Hz` (acoplado à queda indutiva de `Le`). | `v2.0` |
| **`FA-CRIT-03`** | `tools/bfrd-reference/io.js:82–98` | Aceita campos espúrios ou negativos em `architecture.geometry` para `free_air` (`{ Vb: -10 }` ➔ `status: 'ok'`). | `v1.5` |
| **`FA-CRIT-04`** | `03a:79–80, 372–373, 416` | `synthesizeOptimalEnclosure` retorna `Vb: Math.max(10, Vas)` e `Fb: Fs` sintéticos; `computeOptimalHpfHz` mantém clamp `hLin > 1e-4` e omite `hpfStatus` tri-state e tupla de 14 campos. | `v1.5` |
| **`FA-CRIT-05`** | `03c:1099, 1308` | `Linkwitz Transform` bloqueada em `free-air` apesar de ter a mesma função passa-altas de 2ª ordem de `sealed`. | `v1.5` |
| **`FA-CRIT-06`** | `03c:1944–2014`; `01:1251–1285`; `05c:1043–1112` | `meta`, `.frd`, `.zma` e `BuildPack` omitem `radiationModel: '2pi_infinite_baffle'`, `referencePowerMode` e flag contratual `FREE_AIR_ISOLATION`. | `v1.5` |
| **`FA-CRIT-07`** | `docs/BF-MASTER.md:233` (`M-08`) | Cita `03c:1657-1704`; em `c31221f` o ramo real é `03c:927–956, 1677–1727` (ressalvado em §1.5). | `Draft 0.1` |

---

## 4. Contrato Alvo `v1.5` para Free-Air (Baffle Infinito `2π`)

### 4.1 Entradas, Validação Numérica Completa e Revisões
1. **Desacoplamento `BF-PROT-DRIVER §4.2`:** exige `driverSpecValidity === 'VALID'` no Estágio 2 (`Fc = Fs`, `Qtc = Qts`, `F3_raw`, `G4_RawAcoustic`, `spl_1w`, `G11`, `G12`, `G13`). Sob `PARTIAL`, Estágios 4–5 retornam `UNVERIFIED`.
2. **Validação em `io.js` (`FA-CRIT-03`, requisito `v1.5`, `BF-FA-DS-003`):** exigir `architecture.geometry` objeto plano vazio `{}` (rejeitar chaves de caixa/duto com `IO_INVALID`). Separar explicitamente: (a) **campos numéricos obrigatórios** (driver, excitação, grade de frequência), que devem satisfazer `Number.isFinite(value)` (rejeitando `+Infinity`, `-Infinity`, `NaN`, `null` e tipos inválidos com `IO_INVALID`); e (b) **campos opcionais / `N/A`** (ex.: `air_velocity_m_s`, `Vb`, `Fb`, `portGeom*`), que **aceitam `null`** com marcação explícita de não aplicabilidade.
3. **Referência fria `2π / 1 W / 1 m`, `projectStateRev` e 3 dimensões ortogonais (`BF-FA-RV-002`):** publicar `radiationModel: '2pi_infinite_baffle'`, `radiationSpace: '2pi_ground_plane'`, `referencePowerMode: 'thevenin_re_1w'`, `FREE_AIR_ISOLATION: true` (separação física — não certificação de equivalência acústica ao baffle infinito para painel finito `A×B`). `alignmentRev` é constante (`null` para `Vb`/`Fb`/`portGeom`); `cadRev` cobre apenas o painel baffle `A×B`.

### 4.2 Modo `'free_air_passthrough'` e Exceção Formal `BF-EXC-FA-001` (`s^m`)
1. **Sem Pareto no Estágio 3 (`BF-ENGINEERING-WORKFLOW-01 §3`):** opera exclusivamente em `'free_air_passthrough'` (sem `Vb`, `Fb`, `portVelocityMargin_ref_pct` nem chave canônica de caixa). A viabilidade operacional depende das barreiras dos Estágios 4–5 (`Xpk <= Xmax`, `Pe`, `EPDR`, `NBR 5410`).
2. **Exceção Formal `BF-EXC-FA-001` (`BF-MASTER §14.1`) — Fatoração de $s^m$ em `BF-WF-016-R6`:**
   - **Justificativa matemática e definição formal de `k_HPF` (`BF-FA-RV-005`):** para `leExp === 1,0` e `Rg === 0` (modelo racional `H_fa(s) = s²/(s² + (ωs/Qts)s + ωs²)`), após redução algébrica coprima da função de transferência completa `H(s)` (incluindo o filtro HPF ativo), define-se **`k_HPF`** como a **multiplicidade efetiva dos zeros na origem** introduzidos pelo filtro HPF na forma reduzida (não simplesmente a ordem nominal do filtro), resultando em fator $s^m$ com **`m = 2 + k_HPF`**. A fatoração só se aplica quando os pressupostos de racionalidade e cancelamento coprimo forem comprovados. Em $B_{\text{gd}}$ contido em `(0, ∞)`, `arg((jω)^m)` é constante e tem contribuição nula a `M_φ` e `L_τ`.
   - **Contrato futuro `FA-EXC-001` (`UNVERIFIED` nesta Etapa 5 documental):**
     - *Casos positivos racionais:* `Qts` em `{0,38, 0,55, 0,707, 1,0}`, sem HPF e com HPF `LR24`/`BW2`, verificando `(i-a)` `Re(p_k) <= -1e-4 rad/s`, `(i-b)` `|Re(s_r)| >= 1e-4 rad/s`, `(ii)` `|Δτ_g| <= 1e-6 s`, `(iii)` erro relativo `L_y <= 1e-4%`.
     - *Casos negativos não-racionais obrigatórios (sem fallback racional):* (1) `ampRgOhm > 0` com `Le_mH > 0` e `leExp < 1,0` (`0,65`, `0,80`); e (2) termo exponencial de atraso `e^{-sτ}` (`τ > 0`). Ambos devem retornar **`UNVERIFIED` / `EXTREMUM_UNVERIFIED`**.
   - **Status atual:** **CONDICIONADA AO GATE FUTURO `v1.5` (`UNVERIFIED` nesta Etapa 5 documental).**

### 4.3 Planos Elétricos, Barreiras Não Compensáveis, HPF Tri-State, `F3` e `EPDR`
1. **Planos elétricos (5 planos explícitos):** Entrada do DSP, Saída do DSP (`H_HPF·H_LPF`; `LT` bloqueada em `v1.x`), Terminais do amplificador, Terminais do alto-falante (pós-cabo + Zobel), Bobina do driver (`Pe` sobre `Re(T)`).
2. **Barreiras Não Compensáveis (`BF-MASTER §1`, `BF-FA-RV-004`, `BF-FA-DS-004`):** `Xpk_sinusoidal_sweep <= Xmax` sobre **`B_exc,op = [f_exc_min, f_exc_max]`** (`[5 Hz, 200 Hz]` padrão quando não declarado; **`UNVERIFIED`** se a malha não cobrir integralmente o domínio exigido, sem extrapolação silenciosa) e `Pe` térmico; nunca mascaradas por pontuação agregada. A busca do pico `Xpk_sinusoidal_sweep` segue o método certificado **`L_y` / branch-and-bound** de `BF-ENGINEERING-WORKFLOW-01 §3` (`BF-WF-020-R3`, tolerância `max(1e-3·y_best, 1e-3 mm)`, orçamento `4096` subdivisões; esgotamento retorna `UNVERIFIED` / `EXTREMUM_UNVERIFIED`).
3. **Proteção HPF tri-state (tupla de 14 campos):** ancorada em `Fs`, removendo clamp `hLin > 1e-4`, com `hpfStatus` tri-state e tupla completa:
   `(excitationMode, sourceVoltageRmsV, nominalRefPowerW, sourceImpedanceOhm, activePowerAtPeakW, filterType, hpfCandidate, hpfStatus, hpfSelected, F3_sistema, xMaxPredictedMm, xMaxFreqHz, xMaxMarginPct, infeasibilityReason)`.
4. **`F3_raw` e `F3_sys` (interpolação log-linear em `ln f`):** `F3_raw` em **`-3,0103 dB`**; `F3_sys` em **`-3,0000 dB`** sobre `G4_NormAmp` com `f_upper_passband = 200 Hz` (sem corte superior `< 200 Hz`) ou `min(200 Hz, F3_high_Hz)` caso contrário; desempate de platôs pela menor frequência; retorno `UNVERIFIED` / `INVALID_PASSBAND` se inválido.
5. **`EPDR`:** `Re(Z) < 0` ➔ `FIS_PASSIVITY_VIOLATION` (`EPDR: null`); `Re(Z) === 0` ➔ `EPDR: null` + `'UNBOUNDED_REACTIVE_BOUNDARY'` / `'UNVERIFIED'`; publicar `minEpdrGlobal`, `minEpdrInBand` e `epdrUncertaintyStatus`.

---

## 5. Matriz de Persistência, CAD (Painel Baffle `A×B`) e Exportadores (`free-air`, 10 canais)

| Canal (`c31221f`) | Obrigatórios (`v1.5`) | Opcionais `v1.5` | `N/A` (`free-air`) | Regra `null` vs `0` | Round-Trip (`v1.5`) | Defeitos / Vazamentos `v1.4` |
|---|---|---|---|---|---|---|
| `currentCurves.meta` (`03c:1944–2014`) | `driverKey`, `Fs`, `Qts`, `Fc (=Fs)`, `Qtc (=Qts)`, `F3`, `F3_sys`, `radiationModel: '2pi_infinite_baffle'`, `referencePowerMode`, `FREE_AIR_ISOLATION` | `minEpdr*`, `epdrUncertaintyStatus`, `hpfTuple` | `Vb`, `Fb`, `Vr`, `FbVr`, `portGeom*`, `airVel` | `null` p/ N/A | **N/A (runtime)** | Omite `radiationModel`, `referencePowerMode` e `FREE_AIR_ISOLATION` |
| `bassforge-project/v1` (`01:711–950`) | Snapshot driver, `boxType: 'free-air'`, `thermalDeltaT`, `projectStateRev` | `hpf/lpf/zobel`, `amp*`, painel `A×B` | `vbInput`, `fbInput`, `vrInput`, `fbVrInput`, dutos | `Le=0` preservado | **Sim (lossless)** | Preserva campos espúrios se vierem de outra topologia |
| `BFRD JSON` (`io.js`, `FREE-AIR-001.json`) | `architecture: 'free_air'`, `geometry: {}`, `driver`, `environment`, `excitation` | `results`, `diagnostics`, `expected` | `Vb`, `Fb`, `port*` | `geometry: {}` vazio | **Sim (lossless)** | `io.js:82–98` aceita `{ Vb: -10 }` (`FA-CRIT-03`) |
| `bassforge-buildpack/v1` (`05c:1043–1112`) | `driverKey`, `boxType`, `radiationModel`, `FREE_AIR_ISOLATION`, painel `A×B`, `validation`, `exportAuthorization` | `hpfTuple`, `minEpdr*` | `Vb`, `Fb`, `port*`, `Vduto` | `"N/D"` p/ `null` | **Sim (lossless)** | Omite `radiationModel` e `FREE_AIR_ISOLATION` |
| Dossiê A4 (`07a`) | `Fs`, `Qts`, `F3`, aviso `FREE_AIR_ISOLATION`, painel `A×B`, status barreiras | `hpfTuple`, `EPDR` duplo | `Vb`, `Fb`, `port*` | `"N/D"` p/ `null` | **Não (relatório)** | Bom suporte base; adicionar `radiationModel` |
| Export `.frd` (`01:1251–1267`) | Freq., `SPL`, `Fase`, `radiationModel`, `Fs`, `Qts`, `tempC`, `referencePowerMode` | `hpf/lpf`, `ΔT`, `nDrivers` | `Vb`, `Fb`, `port*` | `"N/D"` p/ `null` | **Parcial (tabular)** | Omite `radiationModel` e `referencePowerMode` |
| Export `.zma` (`01:1269–1285`) | Freq., `|Z|`, `Fase`, `ΔT`, `Zobel`, `Le`, `leExp`, `nDrivers` | `curveSource` | `Vb`, `Fb`, `port*` | `"N/D"` p/ `null` | **Parcial (tabular)** | Omite `Zobel`, `tempC`, `Le/leExp` |
| CAD / DXF / OBJ / FreeCAD (`05b`, `05c`, `06`, `07b`, `07c`) | Painel frontal `A×B` com furo do driver e aviso `FREE_AIR_ISOLATION` | `exportAuthorization` | Paredes laterais, fundo, travas, dutos | `Vtot = 0` | **Parcial (geométrico)** | Suportado como painel único `A×B` |
| Snapshot A (`01:666–667`) | `CHART_REGISTRY` + `G4_RawAcoustic`, `G6_SPLMaxReal`, `meta` | `G3_Re/Im/PhaseDeg` | `G2`, `G9`, `Fb` | `null` preservado | **N/A (runtime)** | Rótulo `Free-Air Fs=...Hz` adequado |
| `localStorage` / Auditor `.ZMA` (`01:581–637`, `08b`) | `localStorage`: apenas prefs UI; Auditor `.ZMA`: `fsMeasured`, `qtsMeasured`, `uncertaintyStatus` | — | `Vb`/`Fb` em `localStorage` | Sem `uncertaintyStatus` = `UNVERIFIED` | **N/A** | Falta `uncertaintyStatus` explícito |

---

## 6. Revisões Matemáticas Reservadas para `v2.0` (`GM-BFRD-01-v2`)

1. **`PAR-FOR-001`:** incluir `Z_Le(jω)` na corrente motriz de `free-air` em `03c:1677–1727` (`FA-CRIT-01`).
2. **Normalização de `spl_rel_db` em `free-air.js:146`:** remover acoplamento a `fRef = 1000 Hz` (`FA-CRIT-02`).
3. **Eventual modo dipolar `4π` explícito:** separado de `free-air` (`2π` baffle infinito), nunca misturado silenciosamente.
4. **Unificação atmosférica `20 °C` e validação experimental em bancada.**

---

## 7. Matriz de Rastreabilidade e Cobertura no Gate (`c31221f`, `39/39 PASS`)

| ID | Requisito | Implementação (`c31221f`) | Teste real (`scripts/gate.js`) | Evidência / Escopo verificado | Estado de maturidade | Observações / Lacunas | Versão-alvo |
|---|---|---|---|---|---|---|---|
| `FA-01` | Equações base `03c` (`α=0`, `Fc=Fs`, `Qtc=Qts`, `G4`, `G8`, `G1`, `G11`) | `03c:927–956, 1677–1727` | `guardian` S6, `forensic-bfrd-parity` | Paridade `0,0000 dB / 0,000%` com `Le=0` | `Testada` | `PAR-FOR-001` (`-2,10 dB` @ `1 kHz` com `Le=0,8 mH`); ressalva §1.5 | `v1.4` / `v2.0` |
| `FA-02` | Satélite `free-air.js` (Módulo 2) e `io.js` | `free-air.js:1–270`, `io.js:82–98` | `bfrd-module2-freeair-sealed` | Identidades RMS/pico, `2π`, passividade | `Testada` | `FA-CRIT-03` (`io.js` aceita `{ Vb: -10 }`); `fRef=1000 Hz` | `v1.5` / `v2.0` |
| `FA-03` | Golden Master `FREE-AIR-001.json` (`GM-BFRD-01-v1`) | `engineering/bfrd/reference-projects/free-air/FREE-AIR-001.json` | `bfrd-golden-master` | `sha256: f61d5e60...` preservado | `Testada` | Apenas `2π` baffle infinito | `v1.4` |
| `FA-04` | Aviso `FREE_AIR_ISOLATION` e CAD painel baffle `A×B` | `05b:896–900`, `05c:630+` | `cad-matrix` | Painel único sem volume nem duto | `Validada (geométrica)` | `radiationModel` ausente em `meta`/`.frd`/`BuildPack` | `v1.5` |
| `FA-05` | Auto-Design (`free_air_passthrough`) e HPF | `03a:79–80, 372–373, 416` | `forensic-auto-design` | Sem síntese de caixa | `Implementada` | `FA-CRIT-04` (`Vb/Fb` sintéticos, clamp `1e-4`, tupla 14 campos) | `v1.5` |
| `FA-06` | `Linkwitz Transform` em `free-air` | `03c:1099, 1308` | — | Bloqueada em `v1.x` | `Implementada` | Avaliar habilitação em `v1.5` (`FA-CRIT-05`) | `v1.5` |
| `FA-07` | Persistência e exportadores (10 canais) | `01`, `05c`, `07a/b/c`, `08b` | `forensic-project-json`, `forensic-cad-exporters` | Round-trip base | `Testada` | `FA-CRIT-06` (`radiationModel`, `FREE_AIR_ISOLATION`) | `v1.5` |
| `FA-08` | Exceção `BF-EXC-FA-001` (`s^m` em `BF-WF-016-R6`) | §4.2 deste protocolo | `FA-EXC-001` (futuro gate `v1.5`) | Não implementado nesta Etapa 5 documental | `UNVERIFIED` | Condicionada à aprovação de `FA-EXC-001` no gate `v1.5` | `v1.5` |

---

## 8. Rastreamento Integral dos Achados da Auditoria Adversarial (`BF-FA-001`..`BF-FA-012`)

| ID | Síntese do Achado Preventivo (incorporado já no `Draft 0.1`) | Seção | Disposição |
|---|---|---|---|
| `BF-FA-001` | Eliminação explícita da ambiguidade `2π` (baffle infinito) vs `4π`/dipolo (`>= 6 dB`) e `FREE_AIR_ISOLATION` | `§1.1`, `§4.1` | Incorporado no `Draft 0.1` |
| `BF-FA-002` | Regra de composição com `Room Gain` / `Cabin Gain` (fora de domínio em dipolo aberto) | `§1.2` | Incorporado no `Draft 0.1` |
| `BF-FA-003` | Modo `'free_air_passthrough'` sem Pareto no Estágio 3; `Xpk`/`Pe` como Barreiras Não Compensáveis | `§1.3`, `§4.2`, `§4.3` | Incorporado no `Draft 0.1` |
| `BF-FA-004` | Vínculo explícito com `PAR-FOR-001` (`-2,1040 dB` / `-21,513% X` @ `1000 Hz` com `Le = 0,8 mH`) | `§1.4`, `§2.3`, `§3` (`FA-CRIT-01`), `§6` | Incorporado no `Draft 0.1` |
| `BF-FA-005` | Ressalva formal de `BF-MASTER §15 M-08` (`03c:927–956, 1677–1727`, não `1657–1704`) | `§1.5`, `§7` (`FA-01`) | Incorporado no `Draft 0.1` |
| `BF-FA-006` | Sonda `io.js` (`{ Vb: -10 }` escapando com `status: 'ok'`) e regra `Number.isFinite` + `geometry: {}` vazio | `§2.3`, `§3` (`FA-CRIT-03`), `§4.1` | Incorporado no `Draft 0.1` |
| `BF-FA-007` | Sonda de paridade `free-air.js` vs `03c` (`0,0000 dB` em `Le=0` e desvio exato em `Le=0,8 mH`) | `§2.3` | Incorporado no `Draft 0.1` |
| `BF-FA-008` | Exceção `BF-EXC-FA-001` (`m = 2 + k_HPF`) com casos positivos e 2 casos negativos não-racionais obrigatórios (`UNVERIFIED`) | `§4.2`, `§7` (`FA-08`) | Incorporado no `Draft 0.1` |
| `BF-FA-009` | HPF tri-state ancorado em `Fs` com tupla completa de 14 campos e `F3` log-linear em `ln f` + `f_upper_passband` | `§4.3` itens 3 e 4 | Incorporado no `Draft 0.1` |
| `BF-FA-010` | `FA-CRIT-04/05`: `Vb/Fb` sintéticos em `03a:79–80` e `LT` bloqueada em `03c:1099, 1308` | `§3`, `§7` (`FA-05/06`) | Incorporado no `Draft 0.1` |
| `BF-FA-011` | Matriz completa de 10 canais de persistência, CAD painel `A×B` e exportadores | `§5` | Incorporado no `Draft 0.1` |
| `BF-FA-012` | Higiene de IP e compatibilidade de renderização na revisão externa (notação ASCII para pertinência) | Todo o documento | Incorporado no `Draft 0.1` |
| `BF-FA-RV-001` | Separar explicitamente `4π` (monopolo) de *open-baffle dipole* e remover limite universal `>= 6 dB` | `§1.1` | Corrigido no `Draft 0.2` |
| `BF-FA-RV-002` | Separar *Reference Model* (baffle infinito `2π`) de *Physical Implementation* (painel finito `A×B`) | `§1.1`, `§4.1` item 3 | Corrigido no `Draft 0.2` |
| `BF-FA-RV-003` | Formalizar semântica de `Vb`: `α = 0` invariante físico, `null` contratual `N/A`, `0` apenas *sentinel* legado | `§1.6` | Corrigido no `Draft 0.2` |
| `BF-FA-RV-004` | Alinhar `B_exc,op = [f_exc_min, f_exc_max]` ao `BF-ENGINEERING-WORKFLOW-01 §3` (`[5 Hz, 200 Hz]` padrão; `UNVERIFIED` sem cobertura) | `§1.3`, `§4.3` item 2 | Corrigido no `Draft 0.2` |
| `BF-FA-RV-005` | Definir formalmente `k_HPF` como multiplicidade efetiva dos zeros na origem após redução coprima | `§4.2` item 2 | Corrigido no `Draft 0.2` |
| `BF-FA-RV-006` | Exigir condições de referência para futuras comparações quantitativas dipolares | `§1.1` | Corrigido no `Draft 0.2` |
| `BF-FA-DS-001` | Explicitar composição com `Room Gain` / `Cabin Gain` como soma em dB (`G7 = G4 + T_cabin_dB`, `G5 = G6 + T_cabin_dB`) | `§1.2` | Incorporado no `Draft 0.2` |
| `BF-FA-DS-002` | Declarar domínio `ka << 1` para `splAbsCompact2Pi` | `§1.6` | Incorporado no `Draft 0.2` |
| `BF-FA-DS-003` | Separar campos numéricos obrigatórios (`Number.isFinite`) de campos opcionais/`N/A` (que aceitam `null`) | `§4.1` item 2 | Incorporado no `Draft 0.2` |
| `BF-FA-DS-004` | Vincular busca de pico de `Xpk_sinusoidal_sweep` ao método certificado `L_y` / branch-and-bound (`BF-WF-020-R3`) | `§4.3` item 2 | Incorporado no `Draft 0.2` |
