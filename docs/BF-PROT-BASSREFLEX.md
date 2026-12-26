# BF-PROT-BASSREFLEX — Protocolo Oficial de Caixas Dutadas (4ª Ordem)

- **Documento:** `BF-PROT-BASSREFLEX`
- **Estado:** `Draft 0.2 — Em auditoria documental (Etapa 4 de BF-MASTER §14.2; revisado conforme BF-BR-RV-001..005)`
- **Autoridades superiores:**
  - `BF-MASTER v1.0` ([docs/BF-MASTER.md](./BF-MASTER.md), homologado no commit `70d189a`)
  - `BF-ENGINEERING-WORKFLOW-01` ([docs/BF-ENGINEERING-WORKFLOW-01.md](./BF-ENGINEERING-WORKFLOW-01.md), homologado no commit `bb120c8`)
  - `BF-PROT-DRIVER v1.0` ([docs/BF-PROT-DRIVER.md](./BF-PROT-DRIVER.md), homologado no commit `7527ac1`)
  - `BF-PROT-SEALED v1.0` ([docs/BF-PROT-SEALED.md](./BF-PROT-SEALED.md), homologado no commit `3f8c9cb`, referência irmã de contrato)
- **Commit base de código auditado:** `e019de5` (`main`, BassForge SUITE `v1.4.0`; sem alterações em lógica JS de `src/`, `tools/`, `tests/` ou `scripts/` desde `6083d1c`)
- **Evidência histórica do gate:** `39/39 PASS` validado no commit `6083d1c` ([scripts/gate.js](../scripts/gate.js))

---

## 1. Objetivo, Escopo, Fronteiras e Premissas Físicas

Este protocolo governa os contratos de entrada/saída, invariantes, aerodinâmica de dutos, proteção, limites operacionais, revisões, persistência e critérios de validação da topologia **Caixa Dutada / Bass-Reflex (`bass-reflex`, 4ª ordem ventilada)** no **BassForge SUITE**.

1. **Delimitação estrita de escopo (`BF-MASTER §14.2`):** aplica-se exclusivamente à topologia `bass-reflex`. As topologias `bp4`, `bp6` (Paralela; `BP6 Série` bloqueada), `planar` (`square`/`triangle`/`round`, `vented`/`sealed`) e `free-air` pertencem formalmente à **Etapa 5**.
2. **Não duplicação e preservação de baselines:** equações físicas pertencem ao `Physics Core` e a [docs/SCIENCE-TRACEABILITY.md](./SCIENCE-TRACEABILITY.md). As baselines congeladas `GM-BFRD-01-v1` (`BR-001.json`) e o Módulo 3 BFRD (`tests/bfrd-module3-vented.test.js`) permanecem intactos na linha `v1.x`; revisões matemáticas estruturais ficam reservadas para `v2.0` (`BF-MASTER §12`).
3. **Premissas físicas explícitas da linha `v1.x`:**
   - **Domínio linear de pequenos sinais:** sem modelagem de não-linearidades de grandes sinais (`BL(x)`, `Cms(x)`, `Le(x, i)` — `IEC 62458:2010` pendente) nem compressão aerodinâmica não-linear no duto.
   - **Gabinete rígido sem absorvente (`Q_A = ∞`):** apenas perda concentrada de vazamento **`Q_L`** é modelada no motor principal `03c` (default `7` conforme `BF-MASTER §6.4`). O motor principal não possui `Q_P` nem `Q_A`; o satélite `vented.js` adiciona `Rap_rad(ω)` e `Rap_visc(√ω)` opcional em vez de `Q_P` constante.
   - **Duto como massa acústica concentrada:** válido abaixo da primeira ressonância longitudinal de tubo de órgão `f_pipe = c/(2·L_eff)` (`kL << 1`, `EQ-PRT-01`/`EQ-PRT-09`), sem compressibilidade interna nem perda concentrada de cotovelo em dutos dobrados (`R-15` pendente).
   - **Regime térmico manual `ΔT` em `03c:493-496, 622-624`:** `thermalFactor = k = 1 + 0,00393·ΔT` multiplica `Re` e `Qes` mantendo `Bl` invariante. Sem `applyAmpLimits`, `Pe` permanece fixo sobre `Re(T)` aquecido (`V_rms = √(Pe·Re(T))` cresce com `√k`), modelando **potência nominal DC constante referenciada a `Re(T)`** (`-10·log10(k)`), e **não** potência ativa constante em frequência (`BF-MASTER §4.2`). Somente em `G6_SPLMaxReal` com `applyAmpLimits` travando a tensão (`vLimVolt`, `03c:1767-1799`) ocorre compressão a **tensão constante** (`-20·log10(k)`).
   - **Escala `nDrivers` em câmara comum (`03c:499-502`):** `Vas = N·Vas_1`, `Sd = N·Sd_1`, `Pe = N·Pe_1`, `Vsub = N·Vsub_1`. `G11` (`03c:1475-1481`) e `G3` (`03c:1453-1465`) representam sempre a impedância de **`1` driver** (nunca escaladas por `ampZScale`; `ampZScale` atua apenas em `evalCableTransfer` `03c:1069, 1292-1305` e em `G6_SPLMaxReal` `03c:1767-1799`; `08-electrical-dsp.js:97` escala `EPDR` separadamente por `zScaleAssoc`). `x_ref_peak_mm` é invariante em `N`; `U_p` escala com `N`; `spl_1w` ganha `+3 dB/duplicação` e `spl_rated` ganha `+6 dB/duplicação` em regime coerente (`ka << 1`).
   - **Linkwitz Transform (`LT`) bloqueada em `bass-reflex`:** a seção `ltSec` é ocultada em `03c:374-375`, `ltEnabledNow` é restringido a `boxType === 'sealed'` em `03c:1099` e `ltActive` em `03c:1308`.
4. **Ressalva formal sobre `BF-MASTER §15 M-05` (sem reabrir Etapa 0):** `BF-MASTER.md:230` (`M-05`, congelado em `70d189a`) classifica `bass-reflex` como `Validada (analítica)` citando `03c:1467-1534` e que `guardian` S4/S5/S6 verificam "2 picos de `Ze`". Esta auditoria registra formalmente três divergências factuais: (a) o ramo real `if (isBrLike)` em `e019de5` é **`03c:1467-1560`** (o corte em `1534` omite parte de `G8`, além de `G1`, `G9` e `G12`); (b) `guardian` S4/S5/S6 **não** verificam 2 picos de `G11_InBoxZ` em `bass-reflex` (essa asserção existe apenas para `BP4` em S22, `guardian.test.js:1120-1125`); e (c) `bfrd-module3-vented.test.js` valida analiticamente o satélite `vented.js` (Small 1973 B4), **não** o motor principal `03c` diretamente (nem testa paridade `03c` vs `vented.js` nem `k·D` vs `k·√SpEach`). Na matriz deste protocolo (§7), a maturidade é restrita ao escopo efetivamente comprovado.

---

## 2. Modelo Físico Real (`v1.4`), Satélite BFRD e Sonda de Paridade

### 2.1 Solver Principal (`src/sim/03c-physics-solver.js`, `src/sim/03a-auto-design-ports.js`, `00-constants.js`)
- **Grade e atmosfera:** `N = 900` pontos log-espaçados de `5 Hz` a `20000 Hz` (`03c:1249-1256`). `BF_ATMO_REF` (`00-constants.js:18-93`): `20 °C`, `c = 343,370064 m/s`, `ρ = 1,205585 kg/m³`, `1013,25 hPa`, ar seco; `K_SPL = ρc/(2π·4×10⁻¹⁰)`.
- **Gate `FIS-02` (`03c:510-536`):** rejeita valores `<= 0` ou não finitos em `Vb`, `Fs`, `Qes_nom`, `Qms`, `Re_nom`, `Vas_single`, `Pe_single`, `Sd_single_m2`, `Xmax_mm`, `QL` (`522`), `cabinM`, além de `Vsub_single < 0`, `tempC <= -273,15 °C`, `rawLe < 0` e `(isVented && !isAutoTune && Number.isFinite(fbRawGate) && fbRawGate <= 0)` (`527`). **Lacuna:** `#fbInput` vazio ou `NaN` em modo Manual contorna `FIS-02` e cai silenciosamente em `optimalFb = Fs·α^0,31` (`670`).
- **Parâmetros normalizados (`03c:626, 1337-1356`):** `α = Vas/Vb`, `h = Fb/Fs`, `s_h = √h`, `ω₀ = 2π√(Fs·Fb)`. Polinômio de 4ª ordem (Small 1973 Eq. 19):
  - `a1 = s_h/Qts + 1/(s_h·QL)`
  - `a2 = (1 + α + h²)/h + 1/(Qts·QL)`
  - `a3 = 1/(s_h·Qts) + s_h/QL`
  - Coeficientes mecânicos puros `a1_m, a2_m, a3_m` substituem `Qts` por `Qms`. `qb_disp = QL_s` (`1348`; o comentário em `1530` ainda cita `QB = 7.0` de forma obsoleta).
- **Séries publicadas no ramo `if (isBrLike)` (`03c:1467-1560`):**
  - `G11` (`1475-1481`): Small (1973) Eq. 11 `Re·D(s_n)/D_m(s_n) + Z_Le(jω)` [+ Zobel opcional em `recordBoxImpedance`, `1411-1435`]. `EPDR` (`computeEpdrAes`, `1384-1391`, `EQ-SYS-12`, fonte `B`) varrido de `5..20000 Hz`. `FIS-07` (`1748-1756`) verifica `minZRawRe >= -1e-9` e `G11_noZobel[i] >= 0,999·Re`.
  - Transferência de cabo (`1483-1486`): `evalCableTransfer(zTotBr.re, zTotBr.im)` compõe `tot_lin = hpf_lin·cblC.mag`, `tot_db`, `tot_phi`.
  - `G4` e `G4_raw` (`1488-1507`): Small (1973) Eq. 19 com termo `-(s_h/QL)·s_n³` (quando `pathDelayM === 0`) ou soma complexa cone + duto atrasado (quando `pathDelayM > 0`); `G4_raw = G4 - tot_db`. **Nota (`PAR-FOR-001`):** `Z_Le(jω)` não entra na corrente motriz de `G4`, `G2`, `G10`, `G8` ou `G9`.
  - `G6 = spl_rated + G4`, `G7 = G4 + t_cabin_db`, `G5 = G6 + t_cabin_db` (`1509-1514`); `G6_SPLMaxReal` (`1767-1799`).
  - `G2_VentSPL` (`1516-1521`): `|-h·s_n²/D(s_n)|²`, clamp `1e-12` (`-120 dB`), `+ tot_db`; `G2_rear = 0`.
  - `G10_ConeSPL` (`1523-1528`): `|s_n²·(s_n² + (s_h/QL)·s_n + h)/D(s_n)|`, clamp **`1e-9` (`-90 dB`)** (divergente de `-120 dB` em `G4`/`G2`), `+ tot_db`.
  - `G8_ConeExcursion` (`1530-1538`): Small (1973) Eq. 24 em **pico (`mm`)**, `x_ref_peak_mm · |s_n² + (s_h/QL)·s_n + h| / (h·|D(s_n)|) · tot_lin`.
  - `G1_MaxPower` (`1540-1542`): `exc_mm > 1e-6 ? min(Pe, Pe·(Xmax/exc_mm)²) : Pe`.
  - `G9_PortAirVel` (`1544-1555`): **RMS (`m/s`)**, `((ω·Sd·x_ref_rms)/(SpFront·|D(s_n)|))·tot_lin`, com fallback mágico `12.5963` se `SpFront <= 0` (`1548`).
  - `computePortStrouhal` (`03c:244-249, 1551-1554`): `St = 2π·f·a / (v_rms·√2)`. **Bug:** `portRadM = sqrt(portGeom.Sp / π)` (`03c:1041, 1309`) usa a área **total** `Sp` em vez do raio individual de um duto.
  - `G12` (`1557-1560`): `wrapPi(rawSumPhi + tot_phi)·180/π` (graus). `G13` (`1730-1746`): diferença finita central sobre fase desenrolada.
- **Dimensionamento de dutos (`03a:905-1000`):**
  - `portEndCorrection(portType)`: `round`/`slot` = `0,732` (Classe B), `flared` = `0,850` (Classe C), `slot_wall`/`triangle` = `1,343` (Classe C).
  - `computePortGeometry`: `ΔL = kEnd·dEndM` (`03a:968`, onde `dEndM = D` individual em `round`/`flared`, `DeqM = 2√(Sp/π)` em `slot`/`slot_wall`, `2√(A_one/π)` em `triangle`). `f_pipe1 = c/(2·L_eff)` (`971`). `velWarn = c·0,05`, `velLimit = flared ? max(24,0, c·0,07) : c·0,07` (`926-927`).

### 2.2 Solver Satélite BFRD (`tools/bfrd-reference/physics/vented.js`, `io.js`)
- `vented.js:35-94`: `Sp = SpEach·count`, **`Lp_eff = Lp + k·√SpEach`** (`0,8862·k·D`, divergindo de `03a:968` — `PAR-FOR-002`), `Cab_ac = Vb/(ρ₀c₀²)`, `Map = ρ₀·Lp_eff/Sp`, `Fb = 1/(2π√(Map·Cab_ac))`, `Ql = geometry.Ql?.value ?? 7,0`, `Rleak_ac = Ql/(ω_b·Cab_ac)` paralelo.
- Resistências do duto (`vented.js:56-70`): `Rap_rad = min(ρ₀ω²/(2πc₀), ρ₀c₀/Sp)` e `Rap_visc = √(2ρ₀μω)·(Lp+2a)/(Sp·a)` (ativada somente quando `viscous_losses === true`; em `BR-001.json` é omitida, default `false`).
- Impedância e resposta (`vented.js:115-205`): `Ze = Re + jωLe + BL²/Zm`, corrente motriz com `Z_Le(jω)` e `Rg` via `excitation.js`. `spl_rel_db` normalizado em `fRef = 1000 Hz` (`vented.js:272`), sofrendo contaminação indutiva de `-2,104 dB` com `Le = 0,8 mH`.
- **Três ambientes `20 °C` divergentes:** `BF_ATMO_REF` (`1,205585 / 343,370064`), `BR-001.json` / `REF_ENV` (`1,204 / 343,37`) e `BFRD-01.json:35-38` (`1,2041 / 343,2`).

### 2.3 Sonda Analítica Derivada da Geometria de `BR-001` (Não é execução direta do fixture congelado)
> **Condições explícitas da sonda (substituições sobre `BR-001.json`):** `Vb = 70 L`, `Fb = 30 Hz`, `QL = 7`, `1×100 mm`, `k = 0,732`, `Lp` recalculado para `Fb = 30,000 Hz` sob `k·√Sp` (`30,708 cm`), excitação alterada de `2,83 V` para **`1 W` Thévenin** ($V_{\mathrm{rms}} = \sqrt{1 \cdot 5{,}8} = 2{,}4083\ \mathrm{V}$), ambiente `BFRD-01.json` (`ρ₀ = 1,2041, c₀ = 343,2`), confrontando `vented.js` contra as equações exatas de `03c:1337-1555`:

| Regime (`vented.js` vs `03c` exato) | `10 Hz` | `20 Hz` | `30 Hz (Fb)` | `45 Hz` | `100 Hz` | `1000 Hz` |
|---|---|---|---|---|---|---|
| **`Le = 0, viscous = false`** (só `Rap_rad`) | `-0,0005 dB` / `-0,002% X` / `+0,001% Z` / `-0,006% v` | `-0,0065 dB` / `-0,038% X` / `-0,159% Z` / `-0,075% v` | `-0,0532 dB` / `+0,673% X` / `+0,512% Z` / `-0,611% v` | `-0,0066 dB` / `-0,038% X` / `-0,159% Z` / `-0,076% v` | `-0,0004 dB` / `-0,002% X` / `+0,001% Z` / `-0,007% v` | `0,0000 dB` / `0,000% X` / `0,000% Z` / `-0,189% v` |
| **`Le = 0,8 mH, viscous = false`** (`PAR-FOR-001`) | `-0,0345 dB` / `-0,392% X` / `+0,001% Z` / `-0,396% v` | `-0,0233 dB` / `-0,231% X` / `-0,159% Z` / `-0,268% v` | `-0,0542 dB` / `+0,662% X` / `+0,511% Z` / `-0,622% v` | `+0,0312 dB` / `+0,397% X` / `-0,159% Z` / `+0,359% v` | `+0,3323 dB` / `+3,903% X` / `+0,001% Z` / `+3,898% v` | **`-2,1039 dB` / `-21,512% X` / `0,000% Z` / `-21,660% v`** |
| **`Le = 0,8 mH, viscous = true`** (`Rap_visc`) | `-0,0463 dB` / `-0,449% X` / `+0,036% Z` / `-0,544% v` | `-0,0797 dB` / `-0,561% X` / `-1,522% Z` / `-0,920% v` | **`-0,3026 dB` / `+3,749% X` / `+2,927% Z` / `-3,430% v`** | `+0,0136 dB` / `+0,299% X` / `-0,572% Z` / `+0,151% v` | `+0,3319 dB` / `+3,902% X` / `+0,002% Z` / `+3,889% v` | **`-2,1039 dB` / `-21,512% X` / `0,000% Z` / `-21,668% v`** |

- **Desvio `PAR-FOR-002` medido em `BR-001` (`D = 100 mm, k = 0,732`):** `Lp(k·√Sp) = 30,708 cm` vs `Lp(k·D) = 29,875 cm` (`ΔL = 0,833 cm`). Alimentar `Lp(k·D)` em `vented.js` desloca `Fb` de `30,000 Hz` para **`30,3416 Hz`** (`+0,3416 Hz`, `+1,139%`). No sentido inverso, alimentar `L = 30,745 cm` de `BR-001.json` em `03a` desloca `Fb` para **`29,67 Hz`** (`-1,10%`).

---

## 3. Catálogo de Defeitos Críticos Auditados (`BR-CRIT-01..12`, base `3f8c9cb` / `e019de5`)

| ID | Localização exata (`3f8c9cb` / `e019de5`) | Natureza e evidência medida | Linha de correção |
|---|---|---|---|
| **`BR-CRIT-01`** | `03c:1475-1555` (`PAR-FOR-001`) | `Z_Le(jω)` é somada apenas à impedância elétrica terminal (`G11`), ausente na corrente motriz de `G4`, `G2`, `G10`, `G8` e `G9`. Em `BR-001` (`Le = 0,8 mH`), diverge `-0,33 dB` / `-3,90%` @ `100 Hz` e `-2,10 dB` / `-21,51% X` @ `1 kHz`. | `v2.0` (`PAR-FOR-001`) |
| **`BR-CRIT-02`** | `03a:968`; `vented.js:43` (`PAR-FOR-002`) | Divergência de correção de extremidade: `03a` usa `kEnd·D` enquanto `vented.js` e `BR-001.json` usam `k·√SpEach = 0,8862·k·D`. Em `BR-001`, `ΔL = 8,33 mm`, deslocando `Fb` em `~1,1%` (`30,34 Hz` ou `29,67 Hz`). | `v2.0` (`PAR-FOR-002`) |
| **`BR-CRIT-03`** | `tools/bfrd-reference/io.js:97-110` | **Falha crítica de validação em `io.js` para `vented`:** `Ql = -2` retorna `status: 'ok'` com **`minReZ = -62,1172 Ω` e `minP = -0,4460 W`** (violação ativa de passividade!); `Ql = -7`, `port.diameter = -0,1 m` e `port.length = 0` retornam `status: 'ok'`; `Vb = -0,05`, `Ql = 0`, `port.length = -0,2` e `port.k_factor = -10` escapam até `SIM_ERROR`. | `v1.5` |
| **`BR-CRIT-04`** | `scripts/build.js:180-191`; `engineering/bfrd/BFRD-01.json:107-149` | **Deriva do preset `BFRD-01` + erro de unidade:** `buildBfrdPreset()` descarta 10 campos de `BFRD-01.json` (`portType: "slot_wall"`, `slotW`, `slotH`, `slotOrient`, `portRouting`, `wlWidthA`, `wlHeightB`, `wlThickness`, `hpfType`, `hpfEnabled`), iniciando `bfrd01` silenciosamente como duto redondo reto `1×3,937"` com `LR24` e HPF desligado. Além disso, `BFRD-01.json:140` rotula `"ductWall": { "value": 1.5, "unit": "in" }`, consumido como **mm** por `build.js:186` e `03a:991`. | `v1.5` |
| **`BR-CRIT-05`** | `src/sim/03c-physics-solver.js:43` | `analyzeTransferAlignment()` omite o termo `-(s_h/QL)·s_n³` do numerador de Small Eq. 19 presente em `G4` (`03c:1500-1503`), ignora `pathDelayM`/`ampRgOhm` e começa em `10 Hz` (deriva `+0,21 Hz` em `F3` @ `QL=7`, `+1,27 Hz` @ `QL=3`, `+36,6 Hz` @ `QL=0,5` e `+0,72..+15,6 dB` @ `15 Hz`). | `v1.5` |
| **`BR-CRIT-06`** | `src/sim/03c-physics-solver.js:1041, 1309, 1551-1554, 257-261` | **Bug multi-duto em Strouhal e `R_curv`:** `portRadM = sqrt(portGeom.Sp / π)` usa a área **total** `Sp` em vez do raio individual `a_each = sqrt(Sp_each / π)`, inflando `St` e `flared R_curv` por `√N` (`1,414×` p/ 2 dutos, `2,0×` p/ 4 triângulos, `2,83×` p/ 8), mascarando alertas `St < 1,0`. | `v1.5` |
| **`BR-CRIT-07`** | `src/sim/03a-auto-design-ports.js:369-435` | `computeOptimalHpfHz()` desfiltra apenas `curHpf` (ignora `lpf`/`ampRgOhm`) com clamp `hLin > 1e-4` (devolve `g8[i]` atenuado sob `LR48`, subestimando excursão subsônica), fabrica `xSubPeak: subCeiling` quando `fHiSearch` falha (sem `hpfFeasible`/`INFEASIBLE`), e não verifica `Pe` nem velocidade do duto. | `v1.5` |
| **`BR-CRIT-08`** | `docs/SCIENCE-TRACEABILITY.md` (`EQ-VB-01`, `EQ-VB-05`, `EQ-VB-08`, `EQ-PRT-07`); `docs/BF-MASTER.md:230` | Não conformidade documental: `SCIENCE-TRACEABILITY.md` citava `Q_P`/`Q_A` em `EQ-VB-01`, `X(s) = s⁴/...` em `EQ-VB-05`, `default 15` em `EQ-VB-08` e `17/24 m/s` em `EQ-PRT-07` (**reconciliados neste `Draft 0.1`**). Imprecisões de `BF-MASTER §15 M-05` formalmente ressalvadas em §1.4. | `Draft 0.1` (`SCIENCE-TRACEABILITY.md`); ressalva em §1.4 |
| **`BR-CRIT-09`** | `03c:522, 527, 670`; `01:765-780`; `03a:64, 446` | `FIS-02` ignora `#fbInput` vazio/`NaN` em modo Manual (cai em `optimalFb`). `applyProjectData()` não valida `fbInput`, `slotW`, `slotH`, `numDucts`, `ductDia`, `triA`, `tempInput` e apaga `autoDesignExactFb`/`VbRef`, alterando projetos AUTO recarregados. Pisos conflitantes de `QL` (`>0`, `>=0,1`, `>=3,0`, sem teto). | `v1.5` |
| **`BR-CRIT-10`** | `01:239-241, 290-299, 321-329`; `03a:510, 805` | `evaluatePhysicalConstraints()` varre `G1` e `G13` somente em `[Fb, fHi]`, ignorando limitações de potência e atraso de grupo abaixo de `Fb`. Stage 2.5 (`03a:510`) limita `tryFb <= min(95, Fs·1,08)` (pode puxar `plan.Fb` para baixo). `selectTopology()` (`03a:805`) não limpa `isHpfEnabled`/`isLpfEnabled` obsoletos ao trocar de topologia com `isAutoTune`. | `v1.5` |
| **`BR-CRIT-11`** | `03a:227, 302-366, 885`; `09:391, 429`; `topologies/bass-reflex.js:7` | `autoSizeBassReflexPort()` usa `17,0 m/s` fixo em vez de `c·0,05`, omite `0,8·Fb·Sd·Xmax` (usado em F6 `09:391`) e `slotWallThick`, usa 4 mínimos distintos de `Lv` (`5,0 / 2,8 / 2,5 / t cm`), falta fallback para `triangle` sobrecarregado; F6 (`09:429`) usa `'vertical'` como padrão vs `'horizontal'` no resto do app; `topologies/bass-reflex.js:7` omite `'slot'` de `allowedPortTypes`. | `v1.5` |
| **`BR-CRIT-12`** | `03a:927, 993`; `03c:795, 1527, 1530, 1548`; `05c:322` | 3 definições de ar `20 °C`; `flared velLimit = max(24,0, c·0,07)` não dá margem acima de `round` em `<= 20 °C` mas é rotulado `7% Mach`; clamp `G10` em `-90 dB` vs `-120 dB` em `G4`/`G2`; constantes mágicas `12.5963` (`03c:1548`) e `+0,08 L` (`03a:993`); comentário obsoleto `QB = 7.0` (`03c:1530`); `triCount` só dobra para `nDrivers === 2`. | `v1.5` / `v2.0` |

---

## 4. Contrato Alvo `v1.5` para Caixas Bass-Reflex

### 4.1 Entradas, Validação Desacoplada, Semântica `ql_mode` e Revisões
1. **Desacoplamento `BF-PROT-DRIVER §4.2`:** exige `driverSpecValidity === 'VALID'` para executar o Estágio 2 (`α`, `h`, `F3_raw`, `G4_RawAcoustic`, `spl_1w`, `G11`, `G12`, `G13`). Sob `driverDataCompleteness === 'PARTIAL'` (`Pe === null` ou `Xmax === null`), `FIS-02` não bloqueia o Estágio 2, e os Estágios 4–5 retornam **`UNVERIFIED`** sem defaults silenciosos. `Le === null` é preservado (`EPDR`/Zobel/HF = `UNVERIFIED`). `Vsub >= 0` pertence ao projeto/CAD. Propagar `driverKey`, `parameterProvenance`, `driverProvenanceClass`, `isMixedProvenance`, `hasMissingParameterProvenance`, `tsAuditVerdict` e `impedanceRatingVerdict`.
2. **Semântica JSON-segura de `ql_mode` e endurecimento de `io.js`:**
   - Campos canônicos RFC 8259: `geometry.ql_mode: 'lossless' | 'finite'` e `geometry.ql_value: null | number` (exclusão mútua: `'lossless'` equivale a `ql_value === null`; `'finite'` equivale a `Number.isFinite(ql_value) && ql_value > 0`). Proibido serializar `Infinity`.
   - Conversão legada `geometry.Ql.value`: se `ql_mode` ausente, `Ql` ausente ➔ `'finite'` (`ql_value = 7,0`); `Ql.value === Infinity` ➔ `'lossless'` (`ql_value = null`); `Number.isFinite(Ql.value) && Ql.value > 0` (`unit === '1'`) ➔ `'finite'`.
   - **Rejeição obrigatória `IO_INVALID` em `io.js` (proibido `status: 'ok'`):** `Vb <= 0`, `!Number.isFinite(Vb)`, `Ql <= 0`, `NaN`, `-Infinity`, `port.diameter <= 0`, `port.length <= 0`, `port.count < 1` ou não inteiro, `port.k_factor < 0`, ou unidade inválida.
   - Em `03c` (Manual), `#fbInput` vazio/`NaN` ou `<= 0` deve disparar `FIS-02` (proibido fallback silencioso para `optimalFb`). Unificar piso de `QL` (`> 0` físico com aviso heurístico se `< 3` ou `> 50`).
3. **Preservação de `0`/`null`, Referência fria `2π / 1 W / 1 m` e `projectStateRev`:**
   - `Le = 0` e `Vsub = 0` preservados; `Vr`, `FbVr`, `lt*`, `planar*` = `null`.
   - `G4_RawAcoustic` e `SPL_Ref1W_2Pi` (`spl_1w`) permanecem **estritamente frias (`ΔT = 0`, `Rg = 0`, sem DSP/pathDelay)** e imutáveis perante `installationEnv`/`presentationProfile`. Publicar `referencePowerMode: 'thevenin_re_1w'`, `referenceVoltageV`, `referencePowerW: 1`, `sourceImpedanceOhm: 0`, `referenceDistanceM: 1`, `radiationSpace: '2pi_ground_plane'`, `presentationProfile`, `installationEnv` e `envDescriptors[]`.
   - **Matriz `projectStateRev` (`bass-reflex`) e 3 dimensões ortogonais (`BF-ENGINEERING-WORKFLOW-01 §1.3, §2.1`):** `driverRev` / `alignmentRev` (`Vb`, `Fb`, `ql_mode`/`ql_value`, `portGeom`) invalidam Estágios 2–7; `simRefRev` invalida 2–7; `limitsRev` (`P_amp`, `Z_min_amp`, cabos, `ΔT`) invalida 4, 5, 7 (e `G6` no 6); `protectionRev` (`HPF`, `LPF`, `Zobel`, excitação) invalida 5, 4 pós-DSP, 6, 7; `envRev` invalida 6 e resumo do 7; `cadRev` invalida 7 (e `alignmentRev` se alterar `Vb` líquido ou geometria do duto).
   - Mapear barreiras duras (`Xpk > Xmax`, `v_rms_ref,p > v_limit_cfg`, sobrecarga térmica/rail, `FIS_PASSIVITY_VIOLATION`, `PORT_DEPTH_COLLISION`, `INFEASIBLE`/`UNVERIFIED`) nas 3 dimensões ortogonais: **Viabilidade (`FEASIBLE | INFEASIBLE | UNVERIFIED`)**, **Aprovação (`APPROVED_FOR_BUILD | REJECTED_FOR_BUILD`)** e **Exportação (`BLOCKED | EXPORTED_APPROVED | DIAGNOSTIC_EXCEPTION_NOT_FOR_BUILD`)**.

### 4.2 Alinhamento Pareto Completo e Exceção Formal `BF-EXC-BR-001` (`s^m`)
1. **Pipeline Pareto (`bass-reflex`, sem pontuação única — `BF-ENGINEERING-WORKFLOW-01 §3`):**
   - **Passo A (barreiras intrínsecas e validade numérica):** `Xpk_sinusoidal_sweep <= Xmax` em `B_exc,ref`, `portVelocityMargin_ref_pct >= 0%` avaliado estritamente sobre **`v_rms_ref,p(f)`** contra `v_limit_cfg` (padrão `0,07·c(T)`, ver §4.3 item 2), `passbandRipple_dB <= maxAllowedRippleDb` (padrão `6,0 dB`, malha fixa `N = 64`), passividade e validade numérica (`INVALID_PASSBAND`, `INVALID_GROUP_DELAY`, `INVALID_METRIC`). `UNVERIFIED` elimina o candidato da aprovação automática. **Nota (`BF-BR-RV-002`):** conforme `BF-ENGINEERING-WORKFLOW-01 §3`, `Strouhal < 1,0`, `f_pipe1 < 400 Hz` e `aspectRatio > 8:1` são **heurísticas de Classe C com efeito exclusivo de aviso (`warn`)** e **nunca** eliminam candidatos no Passo A (uma eventual promoção futura a barreira exige revisão formal da autoridade superior).
   - **Passo B (dominância estrita sem `ε`):** `(F3_Hz [min], passbandRipple_dB [min], groupDelayPeak_ms [min], Vb_L [min], portVelocityMargin_ref_pct [max], usableSensitivity_dB [max])`.
   - **Passo C (quantização + desempate):** índices `idx_k` em `K('bass-reflex') = {Vb_L, Fb_Hz, portArea_cm2, portLen_cm}` (`Δ_Vb = 0,01 L`, `Δ_Fb = 0,01 Hz`, `Δ_portArea = 0,1 cm²`, `Δ_portLen = 0,1 cm`), `d_cell`, `s_k` (`10^4`, ordenação) e `d_exact = 0` IEEE-754 não arredondada (`-0 -> +0`). Desempates por perfil (`ε_F3 = 0,2 Hz`, `ε_ripple = 0,1 dB`, `ε_gd = 0,5 ms`, `ε_sens = 0,1 dB`, `ε_Vb = 0,1 L`, `ε_vel = 0,5%`): `musical` (`passbandRipple_dB [min] -> groupDelayPeak_ms [min] -> F3_Hz [min] -> chave canônica`); `subgrave` (`F3_Hz [min] -> passbandRipple_dB [min] -> usableSensitivity_dB [max] -> chave canônica`); `spl` (`usableSensitivity_dB [max] -> Vb_L [min] -> portVelocityMargin_ref_pct [max] -> chave canônica`). Chave canônica física completa conforme `BF-ENGINEERING-WORKFLOW-01 §3`: `('bass-reflex', Vb_L [min], Fb_Hz [min], portCount [min], portArea_cm2 [max], portLen_cm [min])`.
   - Corrigir `analyzeTransferAlignment()` para incluir `-(s_h/QL)·s_n³` (paridade exata com `G4`) e `f_min = 5 Hz` (`BR-CRIT-05`).
2. **Exceção Formal `BF-EXC-BR-001` (`BF-MASTER §14.1`) — Fatoração de $s^m$ em `BF-WF-016-R6`:**
   - **Regra superior excepcionada:** `BF-ENGINEERING-WORKFLOW-01 §3` (`BF-WF-016-R6`: guarda `|Re(s_r)| >= σ_min` em todas as raízes reduzidas).
   - **Justificativa matemática e domínio:** `H_br(s)` (com HPF) possui fator $s^m$ na origem com multiplicidade $m = 3 + k_{\text{HPF}}$ em `ql_mode = 'finite'` (pois o numerador contém o zero real LHP $s_n = -s_h/Q_L$) ou $m = 4 + k_{\text{HPF}}$ em `ql_mode = 'lossless'`. Em $B_{\text{gd}}$ contido em $(0, \infty)$ (`g_min >= 5 Hz`), `arg((jω)^m) = m·π/2` é constante, com contribuição identicamente nula a `M_φ` e `L_τ`.
   - **Regra operacional:** após redução coprima, fatora-se $H(s) = s^m \cdot H_{\text{rem}}(s)$; aplica-se a verificação separada de estabilidade LHP e guarda do eixo imaginário às raízes de $H_{\text{rem}}(s)$ para `M_φ` e `L_τ`, mantendo $N(s)$ integral em `L_y` (`BF-WF-020-R3`).
   - **Restrições não-racionais:** quando `pathDelayM > 0` (`e^{-sτ}`) ou `ampRgOhm > 0` com `leExp < 1,0` (Leach fracionário), a função deixa de ser racional em `s` e a certificação retorna **`UNVERIFIED`** (`EXTREMUM_UNVERIFIED`), sendo avaliada apenas em modo diagnóstico/malha.
   - **Contrato de verificação (`BR-EXC-001`) e critérios objetivos:**
     - **Identificador do teste futuro:** `BR-EXC-001` (gate `v1.5` em `tests/guardian.test.js` / `tests/bass-reflex-contract.test.js`).
     - **Casos e tolerâncias numéricas:** avaliar alinhamentos `B4`, `QB3`, `C4`, `EBS`, com `QL` em `{5, 7, 15, lossless}`, sem HPF e com HPF `LR24` / `BW2` `20 Hz`, em malha log de 200 pontos (`5..20000 Hz`):
       - `(i-a)` **estabilidade estrita LHP dos polos:** todos os polos remanescentes $p_k$ de $H_{\text{rem}}(s)$ devem satisfazer `Re(p_k) <= -1e-4 rad/s`;
       - `(i-b)` **guarda do eixo imaginário:** todas as raízes remanescentes $s_r$ (polos e zeros) de $H_{\text{rem}}(s)$ devem satisfazer `|Re(s_r)| >= 1e-4 rad/s`;
       - `(ii)` o resíduo de atraso de grupo entre a derivada analítica integral de $H(s)$ e a obtida via $H_{\text{rem}}(s)$ deve satisfazer `|Δτ_g| <= 1e-6 s` (`1e-3 ms`);
       - `(iii)` o erro relativo em `L_y` (com $N(s)$ integral) deve ser `<= 1e-4%`.
     - **Status atual e condição de aprovação:** **CONDICIONADA À IMPLEMENTAÇÃO E APROVAÇÃO DO GATE FUTURO `v1.5` (`BR-EXC-001` ainda não implementado nem executado nesta Etapa 4 documental; permanece `UNVERIFIED` até evidência `PASS` no CI).**
     - **Comportamento em caso de falha:** se `BR-EXC-001` não estiver aprovado no gate `v1.5`, falhar em qualquer ponto da malha, detectar qualquer polo remanescente com `Re(p_k) > -1e-4 rad/s`, ou detectar qualquer raiz remanescente com `|Re(s_r)| < 1e-4 rad/s`, a certificação sob `BF-WF-016-R6` é **rejeitada** (`FAIL` / `EXTREMUM_UNVERIFIED`), bloqueando aprovação automática do candidato.

### 4.3 Planos Elétricos, Aerodinâmica de Dutos, HPF Tri-State, `F3_sys` e `EPDR`
1. **Planos de referência elétrica/DSP (5 planos explícitos):**
   1. **Plano 1 — Entrada do DSP (`0 dBFS` referência):** `G1_eff(f) = min(Pe / max(1, |H_DSP(f)|²), Pe·(Xmax/G8(f))²)` e `pEqAmp_eff(f) = pEqAmp / max(1, |H_DSP(f)|²)`.
   2. **Plano 2 — Saída do DSP:** sinal após `H_HPF·H_LPF` (`LT` bloqueada em `bass-reflex`).
   3. **Plano 3 — Terminais do amplificador (pré-cabo):** atuação de `pEqAmp`.
   4. **Plano 4 — Terminais do alto-falante (pós-cabo):** após `evalCableTransfer` (`Rg`), com Zobel opcional.
   5. **Plano 5 — Bobina do driver:** atuação do teto térmico `Pe` sobre `Re(T)`.
2. **Aerodinâmica de dutos:**
   - **Grandeza normativa da barreira (`BF-BR-RV-003`):** a barreira e a margem de velocidade do duto (`portVelocityMargin_ref_pct` e `portVelocityMargin_op_pct`) utilizam **estritamente `v_rms`** (`v_rms_ref,p(f)` em relação a `v_limit_cfg`, padrão `0,07·c(T)`), preservando integralmente a convenção homologada de `BF-ENGINEERING-WORKFLOW-01 §3`. Para regime senoidal, a velocidade de pico é definida por `v_peak = √2 · v_rms`. Gráficos, relatórios e exportadores devem rotular explicitamente ambas as grandezas (`RMS` vs `pico senoidal`), sem alterar silenciosamente a barreira para pico sem revisão formal do `BF-MASTER`.
   - Limiares configuráveis sobre `v_rms`: `5% Mach` (aviso amarelo = `c·0,05`) e `7% Mach` (crítico vermelho = `c·0,07`). Em `flared`, remover a divergência de rótulo (`max(24,0, c·0,07)` deve declarar explicitamente quando for piso `24,0 m/s` vs `7% Mach`).
   - `computePortStrouhal` (`03c:244-249`) **deve** receber o raio individual **`a_each = sqrt(Sp_each / π)`** (`BR-CRIT-06`), preservando `St < 1,0`, `f_pipe1 < 400 Hz`, `aspectRatio > 8:1` e `R_curv` como **indicadores heurísticos Classe C com efeito exclusivo de aviso (`warn`)**.
   - Unificar `autoSizeBassReflexPort()` (`03a:227, 885`) para usar `c·0,05` (sem literal `17,0`), incluir `0,8·Fb·Sd·Xmax`, passar `slotWallThick`, unificar mínimo de `Lv`, alinhar `wlSlotOrient` default (`'horizontal'`) com F6 (`09:429`) e adicionar `'slot'` em `topologies/bass-reflex.js:7` (`BR-CRIT-11`).
3. **Proteção HPF tri-state e limites operacionais:**
   - Corrigir `computeOptimalHpfHz()` (`BR-CRIT-07`) para desfiltrar sobre a curva bruta real (sem clamp `1e-4` devolvendo valor atenuado), avaliar banda desde `5 Hz`, usar `hpfStatus` tri-state (`'FEASIBLE' | 'INFEASIBLE' | 'UNVERIFIED'`, com `hpfSelected: null` quando não `'FEASIBLE'`), verificar proteção integral (`Xmax`, `Pe`, `v_rms` do duto, `Z_min_amp`, `NBR 5410`) e expor a **tupla operacional completa de 14 campos** conforme `BF-ENGINEERING-WORKFLOW-01 §3`:
     `(excitationMode, sourceVoltageRmsV, nominalRefPowerW, sourceImpedanceOhm, activePowerAtPeakW, filterType, hpfCandidate, hpfStatus, hpfSelected, F3_sistema, xMaxPredictedMm, xMaxFreqHz, xMaxMarginPct, infeasibilityReason)`.
   - Estender `fUsefulLo` em `evaluatePhysicalConstraints()` (`01:239-241, 290-299, 321-329`) para cobrir `f < Fb` em `G1` e `G13` (`BR-CRIT-10`).
4. **Convenções de `F3_raw`, `F3_Hz` (Pareto) e `F3_sys`:**
   - `F3_raw` (sem DSP, `analyzeTransferAlignment()` corrigido com `-(s_h/QL)·s_n³`): raiz de `|H| = 1/√2` (**`-3,0103 dB`** re `0 dB`).
   - `F3_Hz` (Pareto `BF-ENGINEERING-WORKFLOW-01 §3`): cruzamento log-linear em **`-3,0000 dB`** re `refPassbandLevel_dB = 0 dB`.
   - `F3_sys`: limiar **`-3,0000 dB`**, interpolação log-linear em `ln f`, janela adaptativa `W_passband = [min(15 Hz, 0,5·Fb), max(250 Hz, 4·Fb, 2,5·hpfHz)]`, `F3_sys: null` + `EMPTY_PASSBAND` se nunca cruzar, flag `F3_SYS_BELOW_GRID_MIN` se `G4[0] >= targetDb`, e `F3_sys_low` / `F3_sys_high` sob `LPF`.
5. **`EPDR` — Passividade, fronteira `Re(Z) = 0` e incerteza própria:**
   - `Re(Z) < 0` ➔ **`FIS_PASSIVITY_VIOLATION`** (`EPDR: null`); `Re(Z) === 0` (`|θ| = π/2`) ➔ **`EPDR: null` + `'UNBOUNDED_REACTIVE_BOUNDARY'` / `'UNVERIFIED'`** (proibido clamp `π/2 - 1e-4` em `03c:1387`).
   - Publicar `minEpdrGlobal` (`5..20000 Hz`) e `minEpdrInBand`, com **`epdrUncertaintyStatus`** (`ZERO_UNCERTAINTY | UNCERTAINTY_DECLARED | UNCERTAINTY_UNKNOWN`).
6. **Governança de mudanças `v1.5` fora de `GM-BFRD-01-v1` (`BF-MASTER §14.1`):** correções de `io.js`, `build.js`/`BFRD-01.json`, `analyzeTransferAlignment()`, `portRadM`, `computeOptimalHpfHz()`, `FIS-02` e `fUsefulLo` não alteram `GM-BFRD-01-v1` nem `bfrd-module3-vented.test.js`, exigindo testes de regressão dedicados em `v1.5`.

---

## 5. Matriz de Persistência, CAD/PGS e Exportadores (`bass-reflex`, 10 canais)

| Canal (`e019de5`) | Obrigatórios (`v1.5`) | Opcionais `v1.5` | `N/A` (`bass-reflex`) | Regra `null` vs `0` | Round-Trip Exigido (`v1.5`) | Defeitos / Vazamentos `v1.4` |
|---|---|---|---|---|---|---|
| `currentCurves.meta` (`03c:1943-2015`) | `driverKey`, `parameterProvenance`, `driverProvenanceClass`, `tsAuditVerdict`, `Vb`, `Fb`, `alpha`, `h`, `F3`, `F3_sys`, `f3SysRefMode`, `ql_mode`, `ql_value`, `portGeom`, `referencePowerMode`, `referenceVoltageV`, `referencePowerW`, `sourceImpedanceOhm`, `referenceDistanceM`, `radiationSpace`, `presentationProfile`, `installationEnv`, `envDescriptors[]` | `minEpdrGlobal/InBand`, `epdrUncertaintyStatus`, `hpfTuple`, `minStrouhal`, `rCurvM`, `pathDelayM` | `Vr`, `FbVr`, `lt*`, `planar*` | `null` para N/A e `ql_mode='lossless'`; **proibido `Infinity`** | **N/A (runtime)** | Omite proveniência/`referencePowerMode`; `portRadM` inflado por `√N`; `minStrouhal: Infinity` |
| `bassforge-project/v1` (`01:700-915`) | Snapshot driver, `vbInput`, `fbInput`, `ql_mode`, `ql_value`, `Vsub`, `portType`, `numDucts`/`ductDia`/`ductThick`/`slotW`/`slotH`/`slotWallThick`/`triCount`/`triA`/`triB`, `wlSlotOrient`/`wlPortLayout`/`wlPortOffset`/`wlPortRouting`, `thermalDeltaT`, `projectStateRev` | `hpf/lpf/zobel`, `amp*`, `pathDelay`, `autoDesignExactFb/VbRef` | `vrInput`, `fbVrInput`, `isLtEnabled` | `Le=0`, `Vsub=0`, `ql_value=null` preservados | **Sim (lossless JSON)** | `applyProjectData` (`01:765-780`) não valida `fbInput/slotW/slotH/numDucts/ductDia/triA/tempInput` e limpa `autoDesignExactFb/VbRef` (altera AUTO recarregado) |
| `BFRD JSON` (`io.js`, `BR-001.json`) | `driver`, `environment`, `architecture: 'vented'`, `geometry.Vb > 0`, `ql_mode`, `ql_value`, `port` (`count`, `diameter > 0`, `length > 0`, `k_factor >= 0`), `excitation` | `viscous_losses`, `results`, `diagnostics`, `expected` (`GM-v2`) | `V_rear`, `planar*`, `lt*` | `ql_mode='lossless' <=> ql_value: null` | **Sim (lossless JSON)** | `io.js:97-110` aceita `Ql=-2` (`minReZ=-62,12 Ω`), `Ql=-7`, `d<0`, `L=0` (`status:'ok'`); só cobre `cylindrical`, `count=1` |
| `bassforge-buildpack/v1` (`05c:1043-1112`) | `driverKey`, `Vb`, `Fb`, `ql_mode`, `ql_value`, `portGeom`, `portRouting`, `lvMm`, `SpCm2`, `Vduto`, `VtotSim`, `validation`, `exportAuthorization` | `hpfTuple`, `minEpdr*`, `airVel`, `machPct`, `minStrouhal`, `rCurvM`, `F3_sys`, `tempC/c/rho` | `Vr`, `FbVr`, `lt*` | `"N/D"` para `null` | **Sim (lossless JSON)** | Omite `QL`, `tempC/c/rho`, `hpfType/lpf*`, `airVel`, `machPct`, `minStrouhal/Freq`, `rCurvM`, `F3_sys`, `applyAmpLimits`/`Zobel`/`pathDelay`, `Le/leExp`, `passivityOk`/`minEpdrVal` |
| Dossiê A4 (`07a:8-454`) | `Vb`, `Fb`, `F3_raw`, `F3_sys`, `ql_mode`, `portGeom` (`kEnd`, `dEndM`, `ΔL`, `f_pipe1`, `AR`), `airVel`/`velWarn`/`velLimit`, `minStrouhal`, `rCurvM`, `VtotSim`, status barreiras | `hpfTuple`, `EPDR` duplo | `lt*`, `Vr`, `FbVr` | `"N/D"` para `null` | **Não (relatório)** | Omite `QL`, `kEnd`, `dEndM`, `deltaLM`, `fPipe1`, `aspectRatio`, `minStrouhal`, `rCurvM`, `airVel`, `velWarn/velLimit` |
| Export `.frd` (`01:1225-1240`) | Freq., `SPL`, `Fase`, `Vb`, `Fb`, `QL`, `portType`, `Lv`, `Sp`, `kEnd`, `tempC`, `referencePowerMode` | `hpf/lpf`, `ΔT`, `nDrivers` | `lt*` | `"N/D"` para `null` | **Parcial (tabular)** | Exporta `G6_SPLThermic` (não `G4_RawAcoustic`); omite `QL`, `portType`, `Lv`, `Sp`, `kEnd`, `tempC`, `hpf/lpf`, `ΔT`, `nDrivers` |
| Export `.zma` (`01:1242-1259`) | Freq., `|Z|`, `Fase`, `Vb`, `Fb`, `ql_mode`, `ql_value`, `ΔT`, `Zobel`, `Le`, `leExp`, `nDrivers` | `curveSource` | `lt*` | `"N/D"` para `null` | **Parcial (tabular)** | Omite `Vb`, `Fb`, `QL`, `Zobel`, `tempC`, `Le/leExp`, `nDrivers` |
| CAD PGS, DXF 2D/3D, OBJ, `.FCMacro` (`06`, `07b`, `07c`) | Cotas PGS `G01–G12`, peças de duto (`round`/`slot`/`slot_wall`/`triangle`/`l_bend`/`side_firing`/`sharedCenterSlot`), `exportAuthorization` | Geometria de boca `flared`, metadados `Vb`/`Fb`/`QL` | `lt*`, `Vr`, `FbVr` | `Vduto >= 0` | **Parcial (geométrico)** | `flared` modelado como cilindro reto (sem geometria de flare); sem carimbo `exportAuthorization` |
| Snapshot A (`01:630-671`) | `CHART_REGISTRY` completo + `G4_RawAcoustic`, `G6_SPLMaxReal`, `G11_PhaseDeg/NoZobel`, `meta` | `G2/G9` VF/VR, `G3_Re/Im/PhaseDeg` | `lt*` | `null` preservado | **N/A (runtime)** | Omite `G4_RawAcoustic`, `G11_PhaseDeg`, `G11_NoZobel`, `G11_Re/Im/ImAbs`, `G3_Re/Im/PhaseDeg` |
| `localStorage` / Auditor `.ZMA` (`01:557-609`; `08b`) | `localStorage`: apenas prefs UI (`BASSFORGE_PREFS_V1`); Auditor `.ZMA`: `fbMeasured`, `ΔFb`, `uncertaintyStatus` | `qLMeasured` | Dados acústicos em `localStorage` | Sem `uncertaintyStatus`, veredito = `UNVERIFIED` | **N/A** | Auditor `.ZMA` sem `uncertaintyStatus` explícito |

---

## 6. Revisões Matemáticas Reservadas para `v2.0` (`GM-BFRD-01-v2`)

1. **`PAR-FOR-001`:** incluir `Z_Le(jω)` na corrente motriz de `bass-reflex` em `03c:1475-1555`.
2. **`PAR-FOR-002`:** unificar a correção de extremidade entre `03a:968` (`kEnd·D`) e `vented.js:43` (`k·√SpEach`) com regeneração de `BR-001.json` e `GM-BFRD-01-v2`.
3. **Perdas de duto (`Rap_rad`/`Rap_visc`):** decidir se `03c` incorpora `Rap_rad` e `Rap_visc` (alinhando com `vented.js`) ou mantém `Q_P = ∞` explícito.
4. **Unificação atmosférica `20 °C`:** reconciliar `BF_ATMO_REF` (`1,205585 / 343,370064`), `REF_ENV`/`BR-001.json` (`1,204 / 343,37`) e `BFRD-01.json` (`1,2041 / 343,2`).
5. **Desacoplamento de `spl_rel_db` (`vented.js:272`):** remover normalização em `1000 Hz` (`-2,104 dB` com `Le = 0,8 mH`).
6. **Acoplamento mútuo de dutos, cotovelo e aerodinâmica:** incorporar `R-15` (Idelchik, perda de cotovelo), avaliar acoplamento mútuo de múltiplos dutos (`EQ-PRT-05`) e correlação experimental de Strouhal (`R-17`).
7. **Decisão térmica `ΔT` e validação experimental:** decidir entre potência nominal DC constante em `Re(T)` ou tensão constante sem `applyAmpLimits`; executar validação independente em bancada (`EQ-VB-01`, `EQ-PRT-06..09`).

---

## 7. Matriz de Rastreabilidade e Cobertura no Gate (`e019de5` / Gate `6083d1c`)

> Estados de maturidade seguem estritamente `BF-MASTER §6`. Gate `39/39 PASS` validado em `6083d1c`.

| ID | Requisito | Implementação (`e019de5`) | Teste real (`scripts/gate.js`, validado em `6083d1c`) | Evidência / Escopo verificado | Estado de maturidade | Observações / Lacunas | Versão-alvo |
|---|---|---|---|---|---|---|---|
| `BR-01` | Equações base `03c` (`α`, `h`, `G4`, `G2`, `G10`, `G8`, `G1`, `G9`, `G11`, `G12`, `G13`) | `03c:1337-1560, 1730-1756` | `guardian` S4/S5/S6 (**não verificam 2 picos `Ze` em BR**) | `Fb=44,62±0,02`, `G2≈G6` @ `Fb` (`<0,25 dB`), `13` curvas finitas | `Testada` | Sem teste analítico direto de `03c` contra Small Eq. 11/19/24 nem `03c` vs `vented.js`; `PAR-FOR-001`; ressalva §1.4 | `v1.4` / `v1.5` / `v2.0` |
| `BR-02` | Satélite `vented.js` (Módulo 3) e `io.js` | `vented.js:1-389`, `io.js:97-110` | `bfrd-module3-vented`, `bfrd-reference-solver` | Small (1973) B4 (`Qts=0,38268, Le=0, Ql=1e9, noVisc`), `Rap_visc ~ √f`, `Rap_rad ~ f²`, passividade, limites `Sp→0`/`Vb→∞` | `Validada (analítica)` | Escopo restrito a **`vented.js`**. `io.js` aceita `Ql=-2` (`minReZ=-62,12 Ω`, `status:'ok'`, `BR-CRIT-03`); `spl_rel_db` em `1 kHz` | `v1.4` / `v1.5` / `v2.0` |
| `BR-03` | Golden Master `BR-001.json` (`GM-BFRD-01-v1`) | `engineering/bfrd/reference-projects/bass-reflex/BR-001.json` | `bfrd-golden-master` | `sha256` e `helmholtzCircular` (`k·√SpEach`) preservados | `Testada` | Só 1 duto cilíndrico reto; sem `slot`/`slot_wall`/`flared`/`triangle`; `PAR-FOR-002` aberto | `v1.4` / `v2.0` |
| `BR-04` | Preset `BFRD-01` e gerador `buildBfrdPreset()` | `scripts/build.js:180-191`, `engineering/bfrd/BFRD-01.json:107-149` | `bfrd-catalog` | Verifica hash/schema do catálogo | `Implementada` | `BR-CRIT-04`: `build.js` descarta 10 campos (`slot_wall`, `l_bend`, `BW24`, `hpfEnabled`); `ductWall: 1.5 "in"` | `v1.5` |
| `BR-05` | `analyzeTransferAlignment()` (`F3_raw` / `peakDb`) | `03c:11-62` | `guardian` S4 (`QL=15`) | `F3=42,90±0,20`, `pk=1,46±0,10` | `Testada` | `BR-CRIT-05`: omite `-(s_h/QL)·s_n³` (erro `+0,21..+36,6 Hz` em `QL` baixo); começa em `10 Hz` | `v1.5` |
| `BR-06` | Correção de extremidade e aerodinâmica (`kEnd`, `St`, `R_curv`, `5%/7% Mach`) | `03a:227-367, 905-1000`, `03c:244-261, 1041, 1309, 1551-1554` | `port-end-correction`, `strouhal`, `guardian` S8 | Tabela `kEnd`, `dEndM`, `computePortStrouhal` unitário, triângulo `1,343` | `Testada` | `BR-CRIT-06` (`portRadM` usa `Sp_total`!); `PAR-FOR-002` (`k·D` vs `k·√SpEach`); `flared` `24,0` vs `7% Mach` | `v1.5` / `v2.0` |
| `BR-07` | Síntese, Assistente F6 e proteção HPF | `03a:60-225, 369-620, 782-833`, `09:280-600` | `forensic-auto-design`, `forensic-wizard-f6`, `guardian` S24 | Dimensiona `Vb`/`Fb`/`Lv`, respeita `7% Mach` | `Testada` | `BR-CRIT-07` (`hLin>1e-4`, `xSubPeak: subCeiling`), `BR-CRIT-10` (Stage 2.5 teto `Fs·1,08`, `selectTopology` HPF), `BR-CRIT-11` (`17,0`, F6 `'vertical'`) | `v1.5` |
| `BR-08` | Limites operacionais (`evaluatePhysicalConstraints`, `F3_sys`, `EPDR`) | `01:232-415`, `03c:1384-1391, 1875-1910` | `guardian` S28/S38.6, `forensic-electrical-dsp` | `EPDR`, derating 70% e `G6_SPLMaxReal` | `Testada` | `BR-CRIT-10` (`G1`/`G13` ignoram `f < Fb`); `EPDR` fonte `B` | `v1.5` |
| `BR-09` | Rastreabilidade científica (`EQ-VB-*`, `EQ-PRT-*`) | `docs/SCIENCE-TRACEABILITY.md` | — | Reconciliação documental neste `Draft 0.1` | `Implementada` | `EQ-VB-01`, `05`, `08` e `EQ-PRT-07` reconciliados; fontes clássicas seguem `🟡 2ª mão` | `v1.4` / `v2.0+` |
| `BR-10` | CAD PGS (`G01–G12`), persistência e exportadores (10 canais) | `topologies/bass-reflex.js`, `05c`, `06`, `07a/b/c`, `01:557-915, 1225-1259` | `cad-matrix` (172 cenários), `forensic-cad-exporters`, `forensic-project-json` | Zero colisões PGS/CAD | `Validada (geométrica)` (CAD) / `Testada` (export) | `bass-reflex.js:7` omite `'slot'`; `flared` sem geometria de flare; `applyProjectData` sem validação BR; lacunas em A4/BuildPack/`.frd`/`.zma`/Snapshot A | `v1.5` |

---

## 8. Rastreamento Integral dos Achados da Auditoria Adversarial (`BF-BR-001`..`BF-BR-014`)

| ID | Síntese do Achado Preventivo (incorporado já no `Draft 0.1`) | Seção | Disposição |
|---|---|---|---|
| `BF-BR-001` | Verificação exata de linhas (`03c:1467-1560`) e ressalva formal de `BF-MASTER §15 M-05` | `§1.4`, `§2.1`, `§7` | Incorporado no `Draft 0.1` |
| `BF-BR-002` | Sonda de paridade explicitamente rotulada como derivada (não execução direta do fixture congelado) | `§2.3` | Incorporado no `Draft 0.1` |
| `BF-BR-003` | Reprodução de violação ativa de passividade em `io.js` (`Ql=-2` ➔ `minReZ=-62,1172 Ω`, `status:'ok'`) | `§3` (`BR-CRIT-03`), `§4.1` | Incorporado no `Draft 0.1` |
| `BF-BR-004` | Deriva de 10 campos no preset `BFRD-01` (`build.js:180-191`) e unidade `"in"` em `ductWall` (`BFRD-01.json:140`) | `§3` (`BR-CRIT-04`), `§7` (`BR-04`) | Incorporado no `Draft 0.1` |
| `BF-BR-005` | Omissão do termo `-(s_h/QL)·s_n³` em `analyzeTransferAlignment()` (`03c:43`) | `§3` (`BR-CRIT-05`), `§4.2` | Incorporado no `Draft 0.1` |
| `BF-BR-006` | Bug multi-duto `portRadM = sqrt(Sp_total / π)` em Strouhal e `R_curv` (`03c:1041, 1309`) | `§2.1`, `§3` (`BR-CRIT-06`), `§4.3` | Incorporado no `Draft 0.1` |
| `BF-BR-007` | Exceção `BF-EXC-BR-001` com `BR-EXC-001`, estabilidade LHP (`Re(p_k) <= -1e-4`), guarda eixo imaginário (`|Re(s_r)| >= 1e-4`), `pathDelayM > 0`/`leExp < 1` não-racionais e status `UNVERIFIED` condicionado ao gate `v1.5` | `§4.2` | Incorporado no `Draft 0.1` |
| `BF-BR-008` | Semântica JSON-segura de `ql_mode` (`lossless`/`finite`, sem `Infinity`) e `PAR-FOR-001/002` em `v2.0` | `§4.1`, `§6` | Incorporado no `Draft 0.1` |
| `BF-BR-009` | Desacoplamento `BF-PROT-DRIVER §4.2`, imutabilidade fria `2π / 1 W`, `projectStateRev` e 3 dimensões ortogonais | `§4.1` | Incorporado no `Draft 0.1` |
| `BF-BR-010` | Pareto Passo A/B/C sem `ε` com `K('bass-reflex') = {Vb_L, Fb_Hz, Sp_cm2}` | `§4.2` | Incorporado no `Draft 0.1` |
| `BF-BR-011` | 5 planos elétricos, HPF tri-state (14 campos), `F3_raw` (`-3,0103 dB`) vs `F3_Hz`/`F3_sys` (`-3,0000 dB`), `EPDR` `Re(Z) === 0` + `epdrUncertaintyStatus` | `§4.3` | Incorporado no `Draft 0.1` |
| `BF-BR-012` | Matriz completa de 10 canais de persistência/exportação com `null` vs `0` e round-trip | `§5` | Incorporado no `Draft 0.1` |
| `BF-BR-013` | Reconciliação de `EQ-VB-01`, `EQ-VB-05`, `EQ-VB-08` e `EQ-PRT-07` em `docs/SCIENCE-TRACEABILITY.md` no mesmo commit | `§3` (`BR-CRIT-08`), `§7` (`BR-09`) | Incorporado no `Draft 0.1` |
| `BF-BR-014` | Higiene de IP e compatibilidade de renderização na revisão externa (notação ASCII para pertinência) | Todo o documento | Incorporado no `Draft 0.1` |
| `BF-BR-RV-001` | Reconciliar vetor Pareto (`portVelocityMargin_ref_pct [max]`), `K('bass-reflex')` e chave canônica física completa com `BF-ENGINEERING-WORKFLOW-01 §3` | `§4.2` | Corrigido no `Draft 0.2` |
| `BF-BR-RV-002` | Rebaixar `f_pipe1 < 400 Hz` e `aspectRatio > 8:1` para avisos Classe C (`warn`), removendo-os das barreiras do Passo A | `§4.2`, `§4.3` | Corrigido no `Draft 0.2` |
| `BF-BR-RV-003` | Fixar `v_rms` (`v_rms_ref,p`) como grandeza da barreira e margem de velocidade; `v_peak = √2·v_rms` senoidal rotulado explicitamente | `§4.1`, `§4.2`, `§4.3` | Corrigido no `Draft 0.2` |
| `BF-BR-RV-004` | Corrigir "Hipóteses comuns" na introdução do Domínio 5 (`§4.5`) de `SCIENCE-TRACEABILITY.md` distinguindo `03c` vs `vented.js` | `SCIENCE-TRACEABILITY.md §4.5` | Corrigido no `Draft 0.2` |
| `BF-BR-RV-005` | Reproduzir integralmente os 14 campos da tupla HPF homologada em `BF-ENGINEERING-WORKFLOW-01 §3` | `§4.3` | Corrigido no `Draft 0.2` |
