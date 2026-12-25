# BF-PROT-SEALED — Protocolo Oficial de Caixas Seladas

- **Documento:** `BF-PROT-SEALED`
- **Estado:** `Draft 0.1 — Auditoria forense e científica de caixas seladas em e019de5 e especificação contratual da Etapa 3`
- **Autoridades superiores:**
  - `BF-MASTER v1.0` ([docs/BF-MASTER.md](./BF-MASTER.md), homologado no commit `70d189a`)
  - `BF-ENGINEERING-WORKFLOW-01` ([docs/BF-ENGINEERING-WORKFLOW-01.md](./BF-ENGINEERING-WORKFLOW-01.md), homologado no commit `bb120c8`)
  - `BF-PROT-DRIVER v1.0` ([docs/BF-PROT-DRIVER.md](./BF-PROT-DRIVER.md), homologado no commit `7527ac1`)
- **Commit base de código auditado:** `e019de5` (`main`, BassForge SUITE `v1.4.0`; sem alterações em `src/`, `tests/` ou `scripts/` entre `6083d1c` e `7527ac1`)
- **Evidência histórica do gate:** `39/39 PASS` validado no commit `6083d1c` ([scripts/gate.js](../scripts/gate.js))

---

## 1. Objetivo, Escopo, Fronteiras e Premissas Físicas

Este protocolo governa os contratos de entrada/saída, invariantes, proteção, limites operacionais, metadados e critérios de validação da topologia **Caixa Selada (`sealed`, 2ª ordem fechada)** no **BassForge SUITE**.

1. **Delimitação estrita de escopo (`BF-MASTER §14`):** aplica-se exclusivamente à topologia `sealed`. As topologias `planar (rear_mode = 'sealed')` (guia de onda 1D TMM/ABCD em `03b`) e `free-air` (`α = 0`, compartilhando o ramo `else` de `03c:1677-1727`) pertencem formalmente à **Etapa 5**, mantendo-se aqui apenas referências cruzadas explícitas.
2. **Não duplicação e preservação de baselines:** equações físicas pertencem ao `Physics Core` e a [docs/SCIENCE-TRACEABILITY.md](./SCIENCE-TRACEABILITY.md). As baselines congeladas `GM-BFRD-01-v1` (`SEALED-001/002`) e os Módulos BFRD 1–4 permanecem intactos em `v1.x`; revisões matemáticas estruturais ficam reservadas para `v2.0` (`BF-MASTER §12`).
3. **Premissas físicas explícitas da linha `v1.x`:**
   - **Domínio linear de pequenos sinais:** sem modelagem de não-linearidades de grandes sinais (`BL(x)`, `Cms(x)`, `Le(x, i)` — `IEC 62458:2010` pendente).
   - **Gabinete rígido estanque sem preenchimento:** `Qa = ∞`, `V_eff = Vb` (nenhuma ocorrência de `Qa`, `Qb`, `V_eff` ou `κ_fill` em `src/` ou `tools/`; `EQ-CB-06` não implementado).
   - **Regime térmico manual `ΔT` em `03c:492-496, 622-624`:** `thermalFactor = k = 1 + 0,00393·ΔT` multiplica `Re` e `Qes` mantendo `Bl` invariante. Sem `applyAmpLimits`, `Pe` permanece fixo em `Re(T)` aquecido (`V_rms = √(Pe·Re(T))` cresce com `√k`), modelando **potência elétrica constante** (perda assintótica `-10·log10(k)`, `-1,440 dB` em `ΔT = +100 °C`). Somente em `G6_SPLMaxReal` com `applyAmpLimits` travando a tensão (`vLimVolt`, `03c:1772-1783`) ocorre compressão a **tensão constante** (`-20·log10(k)`, `-2,879 dB` assintótico; `-2,814 dB` medido em `300 Hz`).
   - **Escala `nDrivers` (`03c:498-502`):** `Vas = N·Vas_1`, `Sd = N·Sd_1`, `Pe = N·Pe_1`, `Vsub = N·Vsub_1`. Algebricamente `Bl²/Z_m` é invariante em `N`: `G11` e `G3` representam a impedância de `1` driver (escalada por `ampZScale` apenas sob `applyAmpLimits`), `x_ref_peak_mm` é invariante em `N`, `spl_1w` ganha `+3 dB/duplicação` e `spl_rated` ganha `+6 dB/duplicação` em regime coerente (`ka << 1`).
4. **Ressalva formal sobre `BF-MASTER §15 M-04` (sem reabrir Etapa 0):** `BF-MASTER §15 M-04` (congelado em `70d189a`) classifica `sealed` como `Validada (analítica)` citando `03c:1657-1704`, `bfrd-golden-master (SEALED-001/002)` e `guardian S6/S7`. Esta auditoria registra formalmente que: (a) os intervalos de linha atuais em `7527ac1` são `03c:1677-1727`; (b) `guardian S7` não testa `sealed`; (c) `SEALED-001/002` carregam o defeito `EQ-CB-02b` (`SEAL-CRIT-01`); e (d) `bfrd-module2-freeair-sealed` valida apenas o satélite `sealed.js` em `Qtc = 1/√2` (`Le = 0, QL = 1e9`), não o solver principal `03c`. Na matriz deste protocolo (§7), a maturidade é restrita ao escopo efetivamente comprovado.

---

## 2. Modelo Físico Real (`v1.4`), Satélite BFRD e Matriz de Paridade

### 2.1 Solver Principal (`src/sim/03c-physics-solver.js`, `00-constants.js`)
- **Grade:** `N = 900` pontos log-espaçados de `5 Hz` a `20000 Hz` (`03c:1251-1256`).
- **Atmosfera (`00-constants.js:18-93`, `03c:591-592`):** `BF_ATMO_REF` (`20 °C`, `c = 343,370064 m/s`, `ρ = 1,205585 kg/m³`, `1013,25 hPa`, ar seco); `c(T) = 20,0547605·√(273,15+T)`, `ρ(T) = 1,205585·293,15/(273,15+T)`, `K_SPL = ρc/(2π·4×10⁻¹⁰)`.
- **Gate `FIS-02` (`03c:513-535`):** rejeita `Vb <= 0`, `Fs/Qes_nom/Qms/Re_nom/Vas_single/Pe_single/Sd_single_m2/Xmax_mm <= 0`, `Vsub_single < 0`, `Le < 0`, `T <= -273,15 °C`, `cabinM <= 0` e **`QL <= 0`** (`L525`, embora `#rowQlInput` fique oculto em `sealed` em `L373, 382`).
- **Parâmetros (`03c:626, 931-950`):** `α = Vas/Vb`, `Fc = Fs·√(α+1)`, `Qtc = Qts·√(α+1)` e `F3` via **`EQ-CB-02a`** exata para todo `Qtc > 0`: $F_3 = F_c\sqrt{t_1 + \sqrt{t_1^2 + 1}}$ com $t_1 = \frac{1}{2Q_{tc}^2} - 1$.
- **Impedância `G11`, Passividade `FIS-07` e `EPDR` (`03c:314-340, 1384-1399, 1678-1686, 1746-1755`):** $c_{\text{tot}} = C_{ms}/(1+\alpha)$, $r_{\text{tot}} = \omega_s M_{ms}/Q_{ms}$ (**`QL = ∞`**, `PAR-FOR-005`), $Z_{\text{in}} = R_e + Bl^2/Z_m + Z_{Le}(j\omega)$ (Leach `n ∈ [0,40; 1,0]` @ `1 kHz` + Zobel opcional). `EPDR` (`EQ-SYS-12`, fonte `B`) varrido de **`5 Hz` a `20000 Hz`** sobre `Z_tot` pós-Zobel (em `BFRD-01` sem Zobel, `minEpdrVal = 2,90 Ω @ 1221,8 Hz` por `jωLe` fora da banda útil de subwoofer).
- **Transferência `G4`/`G4_RawAcoustic`, `G6`, `G8`, `G1`, `G12`, `G13` (`03c:1677-1744`):**
  - `u = f/Fc`, `den² = (1 - u²)² + (u/Qtc)²`.
  - `G4 = 10·log10(u⁴/den²) + tot_db` (sem `Z_Le` motriz, `PAR-FOR-001`); `G4_raw = G4 - tot_db` (forma pura sem DSP/LT/cabo, porém afetada por `ΔT > 0`).
  - `G6 = spl_rated + G4`, `G10 = G6`, `G2 = 0`, `G9 = 0`, `G7 = G4 + T_cabin`, `G5 = G6 + T_cabin`.
  - `x_ref_peak_mm = √(2·Pe·Cms/(ω_s·Qes))·1000` (Small 1972 Eq. 27); `G8 = (x_ref_peak_mm / ((1+α)·√den²))·tot_lin` (pico senoidal em `mm`); `G1 = min(Pe, Pe·(Xmax/G8)²)`.
  - `G12`: `wrapPi(atan2(u³/Qtc, u⁴ - u²) + tot_phi)`.
  - `G13`: diferença finita central sobre fase desenrolada na grade log de `900` pontos (viés numérico medido `<= 0,00026 ms` no interior e `<= 0,00032 ms` em `5 Hz` em `SEALED-001`).

### 2.2 Solver Satélite BFRD (`tools/bfrd-reference/physics/sealed.js`, `free-air.js`, `io.js`)
- `sealed.js:16-80`: `Cab = Vb/(ρ₀c₀²Sd²)`, `Cms_tot = Cms·Cab/(Cms+Cab)`, `Ql = geometry.Ql?.value ?? 7,0`, `Rloss = 1/(2π·Fs·Cab·Ql)` (**série ancorada em `Fs`**, `PAR-FOR-006`, reduzindo `Q_B,eff = Ql / √(1+α)` = **`3,763`** em `SEALED-001`), `Rms_eff = Rms + Rloss`. Delega a varredura a `free-air.js:43-241` + `excitation.js` (`voltage`/`power`/`current` + `Rg`) + `quantities.js` (`x_rms`, `x_peak = √2·x_rms`, `spl_abs_db` em `2π / 1 m`, `power_acoustic_w`, `air_velocity_m_s = null` + `OUTPUT_UNSUPPORTED`).
- **Contaminação de `spl_rel_db` (`free-air.js:133-136`):** normaliza em `fRef = 1000 Hz`, onde `ωLe = 5,027 Ω` atenua `BFRD-01` em `-2,43 dB` — elevando `peak_spl_rel_db` para `+2,3057 dB` em `comparison-report.json:38` e deslocando `f3_hz` para `65,519 Hz` (`SEALED-001`) e `63,660 Hz` (`SEALED-002`) pela soma de `Ql = 7` implícito + `computeBandEdges3dB` (`peak - 3,0 dB`).
- **Três ambientes `20 °C` divergentes:** `BF_ATMO_REF` (`1,205585 / 343,370064`, `ρc² = 142142,1 Pa`), `BFRD-01.json:38-45` / `consistency.js` (`1,2041 / 343,2`, `141826,5 Pa`, `-0,222%`) e `GM-BFRD-01-v1 REF_ENV` (`SEALED-001/002.json:12-16`: `1,204 / 343,37`, `141955,2 Pa`, `-0,131%`).

### 2.3 Paridade Numérica Medida (`SEALED-001`, `1 W` Thévenin @ `BFRD-01 REF_ENV`: `ρ₀ = 1,2041`, `c₀ = 343,2`)

| Regime vs `03c` (`Fc = 55,80 Hz`, `Qtc = 0,7070`) | `1 Hz` | `10 Hz` | `40 Hz` | `55,80 Hz (Fc)` | `200 Hz` | `1000 Hz` |
|---|---|---|---|---|---|---|
| **`Le = 0, QL = ∞`** (`sealed.js` vs `03c`)¹ | `-1,6e-5 dB` / `-1,8e-4% X` | `-1,4e-5 dB` | `+7,6e-6 dB` | `+1,3e-5 dB` | `-1,2e-5 dB` | `-1,6e-5 dB` (`ΔZ <= 1e-9%`) |
| **`Le = 0,8 mH, QL = ∞`** (`PAR-FOR-001` puro) | `0,000 dB` | `-0,017 dB` / `-0,20% X` | `-0,106 dB` / `-1,21% X` | `0,000 dB` / `0,00% X` | `+0,400 dB` / `+4,72% X` | **`-2,103 dB` / `-21,51% X`** |
| **`Le = 0,8 mH, QL = 7` série @ `Fs`** (`sealed.js` default) | `-0,001 dB` | `-0,095 dB` / `-1,09% X` | `-0,991 dB` / `-10,79% X` | **`-1,089 dB` / `-11,79% X` / `-52,88% Z`** | `+0,194 dB` / `+2,26% X` | `-2,109 dB` / `-21,55% X` |
| **`Le = 0, QL = 7` paralelo @ `Fc`** (`03b`/`bp4` vs lossless) | **`+9,887 dB` / `+212,14% X`** | `+0,770 dB` / `+9,27% X` | `-0,838 dB` / `-9,20% X` | `-0,591 dB` / `-6,58% X` / `-38,62% Z` | `-0,008 dB` | `0,000 dB` |

*¹ O resíduo constante `-1,6e-5 dB` (`-1,84e-4%`) decorre do arredondamento de `BL = 19,7599` em `BFRD-01.json` frente ao valor derivado $\sqrt{\omega_s M_{ms} R_e / Q_{es}} = 19,75993645$ em `03c`.*

---

## 3. Catálogo de Defeitos Críticos Auditados (`SEAL-CRIT-01..09`, base `7527ac1` / `e019de5`)

| ID | Localização exata (`7527ac1`) | Natureza e evidência medida | Linha de correção |
|---|---|---|---|
| **`SEAL-CRIT-01`** | `tests/bfrd-golden-master.test.js:124-129`; `SEALED-001/002.json:36,50` | **`EQ-CB-02b` invertida (recíproca passa-baixas $F_c^2 / f_{3,\text{exact}}$) congelada em `GM-BFRD-01-v1`:** `SEALED-002` (`Bessel`, `Qtc = 0,5771`, `Fc = 45,5536 Hz`) grava `35,7953 Hz` (`-7,198 dB`, erro **`-22,1768 Hz` / `-38,2543%`** vs exato **`57,9721 Hz`** a `-3,0103 dB`) e nota `L42` erra o sinal `"+0.034%"` (real `-0,0347%`); `SEALED-001` grava `55,8302 Hz` vs exato `55,8109 Hz` (`+0,0193 Hz`). O motor principal `03c:939-941` usa `EQ-CB-02a` corretamente. | `v2.0` (`GM-BFRD-01-v2`) |
| **`SEAL-CRIT-02`** | `docs/SCIENCE-TRACEABILITY.md:148, 212-216, 273` | **Erros de transcrição científica:** declara `EQ-CB-02b` inativo (`L148`); transcreve `EQ-CB-03` (`L214`) como passa-baixas ($\omega_c^2$ no numerador) em vez de passa-altas ($s^2$); restringe `EQ-CB-02a` (`L212`) a `Qtc >= 0,5` (é exata para todo `Qtc > 0`); grafa `EQ-CB-05` (`L216`) sem explicitar impedância acústica nem `Z_Le` Leach; `EQ-SYS-12` (`L273`) afirma `θ = 0 ⇒ EPDR = |Z|/2` (exato e implementado em `03c:1388-1389` é `|Z|`). | `v1.5` (doc) |
| **`SEAL-CRIT-03`** | `03c:1677-1727`; `sealed.js:21-45`; `03b:54-66,461-465`; `io.js:97-110` | **Contradição tripla de `QL` + falha crítica em `io.js` + ausência de `EQ-CB-06`:** `03c` usa `QL = ∞`; `sealed.js` aplica `Rloss` série @ `Fs` (`Q_B,eff = Ql/√(1+α) = 3,763` em `SEALED-001`); `03b`/`bp4`/`planar-horn` usam admitância paralela @ `Fc`. Além disso, `io.js:97-110` **retorna `diagnostics.status = 'ok'` para `Vb = -0,02 m³` (`Cab < 0`) e `Ql = -7` (`Rloss < 0`, resistência negativa ativa!)**, e falha tardiamente com `SIM_ERROR` para `Vb = 0` ou `Ql = 0`. Absorvente poroso (`EQ-CB-06`) ausente (`0` ocorrências). | `io.js`: `v1.5`; `QL`: `v2.0` (`PAR-FOR-005/006`); `EQ-CB-06`: `v2.0+` |
| **`SEAL-CRIT-04`** | `03c:1100-1114, 1689-1719, 1767-1800`; `03a:754-836`; `08-electrical-dsp.js` | **Falhas acopladas da Linkwitz Transform (LT):** (a) `G1` (`03c:1718`) não divide por `|H_LT(f)|²` (`ltBoost = +11,07 dB` @ `25,13 Hz` deixa `G1 = 300 W` e `G6_SPLMaxReal = 106,56 dB` vs `95,50 dB` térmico); (b) `pEqAmp` (`03c:1778-1797`) com `applyAmpLimits = true` e `elAmpPower = 300 W` também ignora `|H_LT|²` (`106,50 dB`, `+11,0 dB` acima do rail); (c) sob `ΔT = +100 °C`, `03c:1106, 1689` passa `qtc` aquecido (`0,949`) como `Q0` da LT, re-sintonizando silenciosamente o biquad fixo; (d) `03a:754-836` não desativa `isLtEnabled` ao sair de `sealed`; (e) `08-electrical-dsp.js` ignora completamente o boost de LT em `vRmsTarget`, `gainDb`, `iMax`, `estCoilC` e `ELE_AMP_OVERPOWER`. | `v1.5` (contrato + decisão numérica explícita) |
| **`SEAL-CRIT-05`** | `src/sim/09-shell-wizard.js:342-352`; `03c:1-225` | **Assistente F6 reporta `F3 = Fc` em `sealed` + piso `>= 10 L`:** `analyzeTransferAlignment()` não tem ramo `'sealed'` (`f3Exact = 0`), disparando fallback `f3Est = fc` (`lowbass`: exibe `48,98 Hz` vs real `56,74 Hz`, `-7,76 Hz`); `L343` impõe `Math.max(10, minVbByDia * 0,55)`, elevando `spl` de `6,6 L` (`Qtc = 0,88`) para `10,0 L` (`Qtc = 0,750`, `+3,22 Hz` de erro em `F3`). | `v1.5` |
| **`SEAL-CRIT-06`** | `03a:369-435, 562`; `09:580` | **HPF forçadamente desativado em `sealed`:** `runAutoDesignForCurrentState()` e `applyWizardRecommendation()` aplicam `&& boxType !== 'sealed'` mesmo com `hpfPlan.needed === true` (`Xmax = 5 mm, Pe = 600 W` ⇒ `isHpfEnabled = false` com `maxX = 19,92 mm`, `398%` de `Xmax`), enquanto ativam em `planar (sealed)` e contradizem `PRESETS.ref_sealed` (`01:59-65`). `computeOptimalHpfHz()` também ignora `5..10 Hz`, limita `fHiSearch` a `0,88·Fc` e zera reconstrução `rawG8` quando `hLin <= 1e-4` (`03a:388`). | `v1.5` |
| **`SEAL-CRIT-07`** | `03c:943-947, 980, 989-991`; `04:1338-1342` | **Singularidade `NaN` para `Qtc ∈ (0,7071; 1/√2]`:** compara contra literal truncado `0.7071` em vez de `Math.SQRT1_2`, gerando `fgmax = NaN`, `fxmax = NaN` (ex.: `Qtc = 0,707105`; `fxmax` também é variável morta em `03c:947`). `03c:980` trunca `vbB2Raw` com `0.7071`, e `03c:989-991` exibe `'0 dB Ripple'` até `Qtc = 0,78` (ripple real `+0,134 dB`). | `v1.5` |
| **`SEAL-CRIT-08`** | `src/sim/01-presets-analysis.js:238-240, 294, 322` | **Ponto cego estrutural abaixo de `Fc` em `evaluatePhysicalConstraints()`:** analiticamente, em toda `sealed` (`Qtc > 0`), tanto o pico de excursão ($f_{x,\max} < F_c$ ou $f \to 0$) quanto o pico de GD ($u_{\text{peak}} = \sqrt{\sqrt{4 - 1/Q_{tc}^2} - 1} < 1$ ou $f \to 0$ para $Q_{tc} \le 1/\sqrt{3}$) ocorrem **estritamente abaixo de `Fc`**. Com `fUsefulLo = Fc`, `G1` e `G13` ignoram `f < Fc` (com LT `18 Hz/0,9`: reporta `103,7 W @ 45,8 Hz` vs real `2,3 W @ 11,2 Hz` — **45× de erro** — e `1,94 ms` vs `17,53 ms` — **9× de erro**). | `v1.5` |
| **`SEAL-CRIT-09`** | `src/sim/03c-physics-solver.js:1875-1909` | **`F3_sys` inconsistente:** `F3` sem DSP mede `-3,0103 dB` re `0 dB`; `F3_sys` com HPF puro mede `-3,0 dB` re `0 dB`; `F3_sys` com LT/LPF/cabo (`> 0,35 dB`) mede `-3,0 dB` re **pico `[15, 250] Hz`** (LT Chebyshev `25 Hz/1,2`: `21,06 Hz` vs exato `18,40 Hz`, `+2,66 Hz`). | `v1.5` |

---

## 4. Contrato Alvo `v1.5` para Caixas Seladas

### 4.1 Entradas, Validação e Fronteiras (`io.js` + `03c` + `BF-PROT-DRIVER`)
1. **Pré-condição do driver:** exige `driverSpecValidity === 'VALID'` conforme `BF-PROT-DRIVER §4.2`. `Vsub >= 0` é propriedade de projeto/CAD (nunca da validação intrínseca do driver).
2. **Parâmetros da caixa:** `Vb > 0` finito (em `m³` no núcleo/BFRD, `L` na UI/CAD); `QL` no satélite/modelo com perdas exige `QL > 0` finito ou `Infinity` (em `io.js`, qualquer `Vb <= 0`, `Ql <= 0` ou não finito deve ser rejeitado imediatamente como **`IO_INVALID`**, proibindo `status: 'ok'`).
3. **Semântica de `0` e `null`:** `Le = 0` e `Vsub = 0` são preservados exatamente (sem coerção via `||`). Em `sealed`, `Fb`, `Lv`, `Sp`, `pathDelayM` e `air_velocity_m_s` são explicitamente **`null`** (nunca `0` fictício ou valor residual de `#fbInput`).

### 4.2 Alinhamento Pareto e Garantias Numéricas (`BF-ENGINEERING-WORKFLOW-01 §3`)
1. **Vetor Pareto e chave canônica (`sealed`, sem duto):**
   - Vetor de objetivos: `(F3_Hz [min], passbandRipple_dB [min], groupDelayPeak_ms [min], Vb_L [min], usableSensitivity_dB [max])`.
   - Chave canônica final: `('sealed', Vb_L [min], Fc_Hz [min])` (com `portVelocityMargin_ref_pct = null` e `Fb_Hz = null`).
   - Desempate `musical`: usa `|Qtc - Math.SQRT1_2|` (`ε_Qtc = 0,005`), substituindo o literal truncado `0.7071` em `03c:943, 980` e `04:1338`. Remover o clamp `Qts <= 1,2` em `synthesizeOptimalEnclosure()` (`03a:61`) e o piso arbitrário `>= 10 L` no Assistente F6 (`09:343`), além de adicionar ramo `'sealed'` exato (`EQ-CB-02a`) em `analyzeTransferAlignment()`.
2. **Certificação numérica racional:** como a resposta de 2ª ordem fechada (composta com filtros racionais `HPF`/`LPF`/`LT`) é estritamente uma função racional coprima reduzida $Y(s) = K\,N(s)/D(s)$ com polos no semiplano esquerdo aberto (`Re(p_k) < -σ_min`), aplicam-se diretamente as cotas fechadas `M_φ`, `L_τ` e `L_y` (sem divisão por zeros) definidas em `BF-ENGINEERING-WORKFLOW-01 §3` (`BF-WF-016-R6`, `BF-WF-020-R3`).

### 4.3 Linkwitz Transform (LT), Proteção HPF, Limites Operacionais e `EPDR`
1. **Contrato da Linkwitz Transform (`SEAL-CRIT-04`):**
   - Fixar os parâmetros do biquad (`f0_nom`, `Q0_nom`) a partir da condição **nominal fria (`ΔT = 0`)**; jamais re-sintonizar `Q0` automaticamente com `Qtc(ΔT)` quando o usuário altera `ΔT` (o aquecimento real deve aparecer como deriva sobre o filtro fixo).
   - Declarar explicitamente a potência pré-DSP admissível considerando o boost de LT: `G1_LT(f) = min(Pe / |H_LT(f)|², Pe·(Xmax / G8(f))²)` e `pEqAmp_LT(f) = pEqAmp / |H_LT(f)|²` (impedindo `G6_SPLMaxReal` de exceder `Pe` ou o rail do amplificador). *(Nota de governança: essa correção não altera `GM-BFRD-01-v1`, mas altera curvas numéricas existentes com LT ativa; deve entrar acompanhada de testes de regressão próprios e registro explícito de mudança.)*
   - Desativar `isLtEnabled` ao sair de `sealed` (`03a:754-836`) e incluir o boost de LT na auditoria de headroom/corrente/temperatura de `08-electrical-dsp.js` (além de usar `Re(T)` e `leExp` no Zobel de `08:305-306`).
2. **Proteção HPF tri-state e eliminação do ponto cego `< Fc` (`SEAL-CRIT-06`, `SEAL-CRIT-08`):**
   - Remover o bloqueio `&& boxType !== 'sealed'` em `03a:562` e `09:580`, aplicando o contrato tri-state **`hpfStatus: 'FEASIBLE' | 'INFEASIBLE' | 'UNVERIFIED'`** (`hpfSelected: null` quando não `FEASIBLE`), avaliando toda a banda operacional `B_exc,op` desde `5 Hz` sem teto artificial `0,88·Fc` e sem retorno silencioso de `fHiSearch`.
   - Em `evaluatePhysicalConstraints()` (`01:238-240, 294, 322`), alterar `fUsefulLo` em `sealed` para cobrir integralmente `B_exc,op` (abaixo de `Fc` até `5 Hz` ou `f_exc_min`), eliminando o ponto cego estrutural de `G1_MaxPower` e `G13_GroupDelay`.
   - No limiter de `08-electrical-dsp.js:268, 297-301`, quando HPF = OFF em `sealed`, ancorar o tempo de Attack/Release em `F3`/`Fc` em vez do fallback arbitrário `20 Hz`.
3. **Unificação de `F3` vs `F3_sys` (`SEAL-CRIT-09`) e reporte duplo de `EPDR`:**
   - Separar explicitamente **`F3_raw`** (`-3,0103 dB` re assíntota `0 dB`, `EQ-CB-02a` sem DSP) de **`F3_sys`** (com referência declarada explicitamente em `meta`: `f3SysRefMode: 'asymptote_0db' | 'passband_peak'`, nunca alternando silenciosamente).
   - Reportar `EPDR` (`EQ-SYS-12`, fonte `B` pendente de conferência primária) em dois campos distintos: `minEpdrGlobal` (`5..20000 Hz`) e `minEpdrInBand` (banda útil operacional `[f_exc_min, LPF_ou_200Hz]`), evitando falsos alarmes de `jωLe` fora da banda de subwoofer sem ocultar o mínimo global.

---

## 5. Matriz de Persistência, CAD/PGS e Exportadores (`sealed`)

| Canal / Módulo | Real `v1.4` (`e019de5`) | Defeitos / Vazamentos auditados (`v1.4`) | Contrato alvo `v1.5` |
|---|---|---|---|
| `currentCurves.meta` (`03c:1938-2015`) | `fc`, `f3`, `f3Sys`, `hasDspFilter`, `spl_1w`, `spl_rated` | Omite `qtc`, `alpha`, `ripple`, `fgmax`, `fxmax`, `QL`, `referencePowerMode`, `referenceVoltageV`; vaza `pathDelayM` não-nulo com `usePathDelay` | Publicar todos os campos selados + `f3SysRefMode`, `ltEnabled/fp/Qp/f0Cold/q0Cold`, `pathDelayM: null` |
| `bassforge-project/v1` (`01:700-874`) | Salva `vbInput`, `isLtEnabled`, `ltFp`, `ltQp`, `thermalDeltaT` | `PRJ-002` coage `Le=0 -> 1,5` e `Vsub=0 -> 3,5`; não persiste `f0Cold`/`q0Cold` | Preservar `0` e `null` estritamente; salvar `ltF0Cold`/`ltQ0Cold` e `QL_mode` |
| `bassforge-buildpack/v1` (`05c:1051-1110`) | `topologies/sealed.js` (`hasPorts: false`), `CENTER_DIV` `2×`, `VtotSim` | **`Vtot` contraditório em `inverted`** (`03c:1013` mostra `22,50 L` vs `05c:254,1098` grava `20,00 L`); `Fb` vaza `30,5` de `#fbInput` (`05c:1066`); omite `qtc`, `alpha`, `QL`, `LT` | Unificar `Vtot` (`Vsub = 0` efetivo quando `mountMode === 'inverted'`); `Fb: null`; incluir `qtc`, `alpha`, `QL`, `LT` |
| Dossiê A4 (`07a:48-55,353,381,394`) | Exibe `Fc / F3`, pula `G9`, checklist de vedação hermética | Omite `Qtc`, `alpha`, `QL` e toda parametrização da Linkwitz Transform (`fp`, `Qp`, ganho DC, biquad) | Exibir `Qtc`, `alpha`, `ripple`, `f3_raw`/`f3_sys`, `QL` declarado e bloco completo de LT quando ativa |
| Export `.frd` (`01:1230`) | Cabeçalho de texto com `Vb` e `Pe` | Escreve `Fb: 0.00 Hz` em caixa selada | Escrever `Fb: N/A (sealed)` (ou omitir) e incluir `Fc`, `Qtc`, `referencePowerMode` |
| Auditor `.ZMA` (`08b:418-518,779-785`) | Classifica `< 2` picos acima de `1,12·Re` como `sealed`; compara `ΔFc` | Corta em `10..500 Hz`; não exibe `ΔQtc` por falta de `meta.qtc` | Incluir `ΔQtc` via `meta.qtc` e sinalizar faixa `[10, 500 Hz]` |
| `updateReverseVolume()` (`08:358-378`) | Calcula volume interno reverso | Ignora `nDrivers`, `mountMode === 'inverted'` e `Vbracing` | Descontar `N·Vsub` (ou `0` em `inverted`) + `Vbracing` |
| CAD PGS (`06:433-436`, `05c`) | `Vduto = 0`, `G09` `pass: true` (`'Sem duto (selada)'`), `6` sólidos FreeCAD | Paridade visual/B-Rep válida (`0` colisões `> 1 mm³`) | Manter baseline geométrica `v1` aprovada + corrigir `Vtot` em `inverted` |

---

## 6. Revisões Matemáticas Reservadas para `v2.0` (`GM-BFRD-01-v2`)

Nenhuma destas alterações deve ocorrer silenciosamente na linha `v1.x`:
1. **`PAR-FOR-001`:** incluir `Z_Le(jω)` (Leach) na corrente motriz de `sealed` em `03c-physics-solver.js`.
2. **`PAR-FOR-005` + `PAR-FOR-006`:** unificar perda `QL` em caixa selada como **admitância acústica paralela ancorada em `Fc`** ($G_{\text{leak}} = \omega_c C_{ab}/Q_L$, alinhada a `bp4` e `planar-sealed`) tanto em `03c` quanto em `sealed.js`, oferecendo `QL = ∞` opt-in para selada estanque ideal e controle explícito na UI.
3. **Regeneração de `GM-BFRD-01-v2`:** corrigir `f3SecondOrder` (`EQ-CB-02b` ➔ `EQ-CB-02a`) em `tests/bfrd-golden-master.test.js:124-129`, corrigir sinal em `SEALED-002.json:42`, regenerar `SEALED-001/002` e hashes SHA-256.
4. **Unificação atmosférica `20 °C`:** reconciliar os três pares `(ρ₀, c₀)` (`BF_ATMO_REF`, `BFRD-01.json`, `REF_ENV`).
5. **Desacoplamento de `spl_rel_db` (`free-air.js:133-136`):** deixar de normalizar em `1000 Hz` (onde `ωLe` atenua `-2,43 dB`) e definir explicitamente o cálculo de `F3` sem mistura de `QL = 7` implícito.
6. **Decisão térmica `ΔT`:** decidir formalmente entre manter potência constante (`-10·log10(k)`) ou migrar para tensão constante (`-20·log10(k)`) sem `applyAmpLimits`.
7. **`EQ-CB-06` (absorvente poroso `Qa`/`Qb`/`V_eff`) e validação experimental em bancada (`v2.0+`):** condicionados à conferência primária de `R-03`/`R-04`/`R-105`/`R-124` (atualmente `🟡 2ª mão` / pesquisa externa).

---

## 7. Matriz de Rastreabilidade e Cobertura no Gate (`e019de5` / Gate `6083d1c`)

> Estados de maturidade seguem estritamente `BF-MASTER §6`. Gate `39/39 PASS` validado no commit `6083d1c` (`e019de5` alterou apenas UI/estilos, sem alterações em `src/`, `tests/` ou `scripts/`).

| ID | Requisito | Implementação (`e019de5`) | Teste real (`scripts/gate.js`, validado em `6083d1c`) | Evidência / Escopo verificado | Estado de maturidade | Observações / Lacunas | Versão-alvo |
|---|---|---|---|---|---|---|---|
| `SEAL-01` | Equações base `03c` (`α`, `Fc`, `Qtc`, `EQ-CB-02a`, `G4`, `G8`, `G12`, `G13`) | `03c:626,931-950,1677-1744` | `guardian` S6/S36/S43 (nota: **S7 não testa `sealed`**) | Zero `NaN/Inf` em `G1..G13`; Small Eq. 27 DC (S36); `computeAuditRows` Alumapro (S43); `G13 <= 0,00032 ms` em sonda | `Testada` | Sem teste analítico independente do `03c` para `F3`/`Qtc <= 0,5`/`Bessel`/`Chebyshev`; bug `0.7071` (`SEAL-CRIT-07`); `BF-MASTER §15 M-04` com ressalva registrada na §1.4 | `v1.4` / `v1.5` |
| `SEAL-02` | Satélite `sealed.js` (`Cms_tot`, `Rms_eff`, `voltage`/`power`/`current`, `x_rms`/`x_peak`) | `tools/bfrd-reference/physics/sealed.js`, `free-air.js`, `io.js` | `bfrd-module2-freeair-sealed`, `bfrd-reference-solver` | 6 testes em `Qtc = 1/√2` (`Le=0, Ql=1e9`), passividade `P_ac <= P_elec`, `air_velocity_m_s === null`, limite `Vb=100 m³` | `Validada (analítica)` | Escopo restrito a `sealed.js` em `Qtc = 1/√2` sem perdas (fontes `B`); `io.js` aceita `Vb<0`/`Ql<0` (`status:'ok'`); `Rloss` série @ `Fs` (`PAR-FOR-006`); sem tabela snapshot vs `index.html` | `v1.4` / `v1.5` / `v2.0` |
| `SEAL-03` | Golden Master `SEALED-001/002` (`GM-BFRD-01-v1`) | `engineering/bfrd/reference-projects/sealed/*.json` | `bfrd-golden-master` | Integridade `sha256` e schema preservados | `Testada` | **Trava defeito `EQ-CB-02b`** (`-38,25%` em `f3_hz` de `SEALED-002`); regeneração reservada para `v2.0` | `v2.0` |
| `SEAL-04` | Linkwitz Transform (`LT`) e interação com `G1`/`G6_SPLMaxReal`/`ΔT` | `03c:246-294,1100-1114,1689-1719,1767-1800`, `08-electrical-dsp.js` | `guardian` S34, `forensic-factory-defaults` | Resposta bilinear DC `48 kHz`, boost `25 Hz` e restauração | `Testada` | `SEAL-CRIT-04`: `G1`/`pEqAmp` não dividem por `\|H_LT\|²` (`+11 dB` acima do rail), `Q0` segue `ΔT`, `isLtEnabled` residual, `08` cego à LT | `v1.5` |
| `SEAL-05` | Síntese, Assistente F6 e proteção HPF em `sealed` | `03a:59-93,369-435,562`, `09:309,342-352,580` | `guardian` S24/S33/S42 | Seleção `sealed` quando `EBP=44`; `PRESETS.ref_sealed` | `Testada` | `SEAL-CRIT-05` (`F3=Fc`, piso `10 L` no F6), `SEAL-CRIT-06` (HPF desligado em `sealed`, `fHiSearch` `0,88·Fc`), clamp `Qts <= 1,2` | `v1.5` |
| `SEAL-06` | Limites operacionais (`evaluatePhysicalConstraints`, `F3_sys`, `EPDR`) | `01:238-240,294,322`, `03c:1384-1399,1875-1909` | `guardian` S28 | Passividade `FIS-07` e alertas básicos | `Testada` | `SEAL-CRIT-08` (ponto cego `< Fc`, `45×` erro em `G1` e `9×` em `GD`), `SEAL-CRIT-09` (`F3_sys` inconsistente), `EPDR` varrido até `20 kHz` (fonte `B`) | `v1.5` |
| `SEAL-07` | Rastreabilidade científica (`EQ-CB-01..06`, `EQ-SYS-12`) | `docs/SCIENCE-TRACEABILITY.md:208-218,273` | — | Revisão forense documental | `Implementada` | `SEAL-CRIT-02`: erros em `EQ-CB-03`, `EQ-CB-02a`, `EQ-CB-05`, `EQ-SYS-12`; `R-03`/`R-04` em `🟡 2ª mão` (Classe `B`); `EQ-CB-06` ausente | `v1.5` / `v2.0+` |
| `SEAL-08` | Metrologia `.ZMA` (`Vas` caixa teste + auditor `sealed`) | `08b-zma-metrology.js:344-362,418-518,779-785` | `guardian` S35, `forensic-zma-metrology` | Extração `Vas` e auditoria 1 pico sintético Alumapro | `Testada` | `EQ-MET-05` classe `D` heurística; corta `10..500 Hz`; falta `ΔQtc` por ausência de `meta.qtc` | `v1.5` |
| `SEAL-09` | CAD PGS (`G01–G12`), `FreeCAD 1.1.4`, persistência e exportadores | `topologies/sealed.js`, `05c`, `06:433-436`, `07a/b/c`, `01:700-874,1230` | `cad-matrix` (`16/16` `sealed` em `6083d1c`), `guardian` S14-21/S37, `forensic-project-json` | `16/16` matriz sem colisão; `FreeCAD 1.1.4` (`6` sólidos, `0` colisões `> 1 mm³`); determinismo DXF/OBJ | `Validada (geométrica)` | Escopo restrito a CAD/PGS (`16` cenários + `FreeCAD 1.1.4`); `Vtot` diverge em `inverted`, `Fb` vaza em `05c`/`.frd`, Dossiê A4 omite `Qtc`/LT | `v1.4` / `v1.5` |
