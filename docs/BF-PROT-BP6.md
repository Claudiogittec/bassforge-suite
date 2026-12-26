# BF-PROT-BP6 — Protocolo Oficial de Caixas Passa-Banda (6ª Ordem Paralela)

- **Documento:** `BF-PROT-BP6`
- **Estado:** `Homologado — Etapa 5 (BP6 Paralela) concluída em 2026-12-26 (Draft 0.2 aprovado e congelado sobre commit 775d031)`
- **Autoridades superiores:**
  - `BF-MASTER v1.0` ([docs/BF-MASTER.md](./BF-MASTER.md), homologado no commit `70d189a`)
  - `BF-ENGINEERING-WORKFLOW-01` ([docs/BF-ENGINEERING-WORKFLOW-01.md](./BF-ENGINEERING-WORKFLOW-01.md), homologado no commit `bb120c8`)
  - `BF-PROT-DRIVER v1.0` ([docs/BF-PROT-DRIVER.md](./BF-PROT-DRIVER.md), homologado no commit `7527ac1`)
  - `BF-PROT-SEALED v1.0` ([docs/BF-PROT-SEALED.md](./BF-PROT-SEALED.md), homologado no commit `3f8c9cb`, referência irmã de contrato)
  - `BF-PROT-BASSREFLEX v1.0` ([docs/BF-PROT-BASSREFLEX.md](./BF-PROT-BASSREFLEX.md), homologado no commit `07e2d43`, referência irmã de contrato)
  - `BF-PROT-BP4 v1.0` ([docs/BF-PROT-BP4.md](./BF-PROT-BP4.md), homologado no commit `404f1c2`, referência irmã de contrato)
- **Commit base de código auditado:** `c31221f` (`main`, BassForge SUITE `v1.4.0`; `landing-v2.html` untracked)
- **Evidência fresca do gate em `c31221f`:** `39/39 PASS` (`node scripts/gate.js`, duração `1m40s`, incluindo `build --check`, `bfrd-golden-master`, `bfrd-module4-bandpass-planar`, `bfrd-reference-solver`, `guardian` e `cad-matrix`)

---

## 1. Objetivo, Escopo, Bloqueio de `BP6 Série` e Premissas Físicas

Este protocolo governa os contratos de entrada/saída, invariantes, aerodinâmica de ambos os dutos, proteção, limites operacionais, revisões, persistência, CAD e critérios de validação da topologia **Passa-Banda de 6ª Ordem Paralela (`bp6` / `bp6_parallel`)** — composta por **câmara traseira dutada (`Vr`, sintonia `FbVr`)** e **câmara frontal dutada (`Vf`, sintonia `Fb`)**, ambas irradiando diretamente para o exterior (`U_out = U_pf + U_pr`, face traseira em oposição de fase `rPr = -Zr·Ypr`) — no **BassForge SUITE**.

1. **Delimitação estrita de escopo (`BF-MASTER §14.2`):** aplica-se exclusivamente à topologia `bp6_parallel`. As topologias `planar` (`square`/`triangle`/`round`, `vented`/`sealed`) e `free-air` são os protocolos irmãos restantes da **Etapa 5**.
2. **Bloqueio formal e contínuo de `BP6 Série`:**
   - A topologia `BP6 Série` **permanece bloqueada** em toda a linha `v1.x`.
   - **Bloqueada atualmente em:** UI/DOM (`#bp6Mode` ausente de `template.html` e `PROJECT_FIELD_IDS`), solver principal (`03b:135–167`, exclusivamente BP6 Paralela), satélite BFRD (`tools/bfrd-reference/io.js:84–90`, rejeita `'bp6_series'` com `IO_ARCH_TYPE`) e Golden Master (`BP6-P-001.json`, apenas `bp6_parallel`).
   - **Lacunas residuais registradas para `v1.5`:** `applyProjectData` (`01:787–815`) não rejeita JSON legado com `fields.boxType === 'bp6_series'`; e permanece código morto `P_PORT_SERIES` em 5 arquivos (`06-cad-pgs-3d.js:199, 1413`, `06c-cad-webgl-3d.js:451`, `06d-cad-collider.js:8, 149`, `07b-export-dxf-obj.js:635, 1084` e `07c-export-freecad.js:431`).
3. **Não duplicação e preservação de baselines:** equações físicas pertencem ao `Physics Core` e a [docs/SCIENCE-TRACEABILITY.md](./SCIENCE-TRACEABILITY.md). As baselines congeladas `GM-BFRD-01-v1` (`BP6-P-001.json`, `sha256: 6e453f55...`) e o Módulo 4 BFRD (`tests/bfrd-module4-bandpass-planar.test.js`) permanecem intactos na linha `v1.x`; revisões matemáticas estruturais ficam reservadas para `v2.0` (`BF-MASTER §12`).
4. **Premissas físicas explícitas da linha `v1.x`:**
   - **Domínio linear de pequenos sinais:** sem não-linearidades de grandes sinais (`BL(x)`, `Cms(x)`, `Le(x, i)` — `IEC 62458:2010` pendente) nem compressão aerodinâmica não-linear nos dutos.
   - **Gabinetes rígidos sem absorvente (`Q_A = ∞`):** apenas perda concentrada de vazamento **`Q_L`** é modelada em ambas as câmaras (default `7` conforme `BF-MASTER §6.4`), ancorada em `ωb = 2π·Fb` (frontal) e `ωbr = 2π·FbVr` (traseira).
   - **Perdas nos dutos entre `03b` e `bp6.js`:** em `buildBandPassAcousticModel()` (`03b:33, 60, 65`), o motor principal aplica `Rapf = ωbf·Mapf/Qp` e `Rapr = ωbr·Mapr/Qp` com **`Qp = Math.max(10.0, p.Qp || 60.0)`** — a função de baixo nível aceita sobrescrita via `p.Qp` (piso `10`), mas no fluxo atual da aplicação (`recalculate` / `analyzeTransferAlignment` não passam `p.Qp`) o **default efetivo é `Qp = 60`** (Classe C sem fonte primária), sem `Rap_rad(ω)` nem `Rap_visc(√ω)`. O satélite `bp6.js` não usa `Qp`: aplica **`Rap_rad(ω)`** (radiação) + **`Rap_visc(√ω)`** opt-in (`port.viscous_losses === true`, default `false`).
   - **Inclusão de `Z_Le(jω)` na corrente motriz:** o motor acoplado `03b` (`evalBandPassFrequency:80–213`) **já inclui `Z_Le(jω)` na corrente motriz**, inclusive com expoente de semi-indutância fracionária `leExp` em `[0,40; 1,0]` (`03b:10, 37`). O satélite `bp6.js:132–134` usa indutância pura `jωLe` (`n = 1,0`).
   - **Cancelamento degenerado (`H(s) ≡ 0`):** em `03b`, **`Fb === FbVr` sempre produz `H(s) ≡ 0` mesmo se `Vr ≠ Vf`** (pois `rPf(s)` e `rPr(s)` dependem apenas de `ωb/ωbr`, `QL`, `Qp`). Em `bp6.js`, como `Rap_rad`/`Rap_visc` dependem da geometria de cada duto, o cancelamento exato exige câmaras e dutos idênticos, emitindo `BP6_DEGENERATE_CANCELLATION`.
   - **`usePathDelay` ativo apenas em `bp6` (`03c:1079–1098, 1576–1582`); `Linkwitz Transform` bloqueada:** `usePathDelay` introduz o termo não-racional `e^{-s·pathDelayVrM/c}` no duto traseiro.
   - **Regime térmico manual `ΔT` e escala `nDrivers`:** `thermalFactor = k = 1 + 0,00393·ΔT` multiplica `Re` e `Qes` mantendo `Bl` invariante; `G11` e `G3` representam sempre a impedância de **`1` driver** (nunca escaladas por `ampZScale`).
5. **Ressalva formal sobre `BF-MASTER §15 M-06` (sem reabrir Etapa 0):** `BF-MASTER.md` (`M-06`, congelado em `70d189a`) cita `03b:18-420` (que invade Planar TMM) e `03c:1536-1595` (que corta antes do fim do ramo `bp6`). Os intervalos reais em `c31221f` são **`03b:18-78, 80-213`** (ramo `else` BP6 em **`135-167`**), **`842-917`** (ramo BP6 em **`877-897`**) e **`03c:64-145, 505-577, 761-920, 1041-1098, 1561-1623, 1875-2016`**.

---

## 2. Modelo Físico Real (`v1.4`), Satélite BFRD e Sonda de Paridade

### 2.1 Solver Principal (`src/sim/03b-physics-bp-planar.js`, `03c-physics-solver.js`, `03a-auto-design-ports.js`)
- **Malha acústica acoplada (`03b:18–213`, ramo `else` BP6 em `135–167`):**
  - Transdutor: `Cas = Vas/(ρc²)`, `Mas = 1/(ωs²·Cas)`, `Ram = ωs·Mas/Qms`, `Rae = ωs·Mas/Qes`, `(Bl/Sd)² = Rae·Re`, `Pg_pk = √(2·Pe·Rae)`.
  - Câmaras dutadas: `Car = Vr/(ρc²)`, `Caf = Vf/(ρc²)`, `Gaf = ωbf·Caf/QL`, `Gar = ωbr·Car/QL`; dutos `Rapf = ωbf·Mapf/Qp`, `Rapr = ωbr·Mapr/Qp` (default efetivo `Qp = 60`, `p.Qp` c/ piso `10` em `03b:33`).
  - Carga e fluxo: `Ypr = 1/(Rapr + jωMapr)`, `Zr = 1/(Gar + jωCar + Ypr)`, `Ypf = 1/(Rapf + jωMapf)`, `Zf = 1/(Gaf + jωCaf + Ypf)`, `Zload = Zr + Zf`, `rPf = +Zf·Ypf`, `rPr = -Zr·Ypr`, `rOut = rPf + rPr`.
  - Corrente motriz com `Z_Le`: `Uc/Pg = (Re/(Re + Z_Le)) / (Zad + Zload)`, `H(jω) = jωMas·(Uout/Pg)`. **`Zin` (`03b:209–212`) omite `Z_Le`**, somado externamente em `03c:1565–1566`.
- **Séries publicadas no ramo `bp6` (`03c:1561–1623`):**
  - `G11`: `ev.Zin + zLe` [+ Zobel opcional], `EPDR` (`EQ-SYS-12`, fonte `B`).
  - `G4_NormAmp` e `G4_RawAcoustic`: `usePathDelay` (`03c:1576–1582`) contamina `G4_RawAcoustic` (`03c:1587`).
  - `G2_VentSPL`, `G2_VentSPL_VF`, `G2_VentSPL_VR` (série dupla).
  - `G8_ConeExcursion` (**pico, mm**); `G1_MaxPower`; `G6_SPLMaxReal`.
  - `G9_PortAirVel = max(vFront, vRear)` em **RMS (`m/s`)** (`03c:1605–1607`). **Defeito crítico (`BP6-CRIT-01`):** `03c:848–849` calcula `airVel = bpEval.maxUpf / Sp` (**pico, `+41,4%`, apenas frontal**), publica em `meta.airVel` (`03c:1964`), repassa via **`05c-cad-routing-bom.js:1032`** e sobrepõe `velConstraint` em **`05b-cad-validator.js:927–940`** — tornando `CAD-06` inflado em `+41,4%` e **100% cego ao chuffing do duto traseiro `VR`**.
  - `portRadiusM`/`portRadiusVrM` (`03c:1041–1042, 1309–1310`) usam área **total** `Sp`, inflando `Strouhal` por `√N` nos dois dutos.

### 2.2 Solver Satélite BFRD (`tools/bfrd-reference/physics/bp6.js`, `io.js`, `BP6-P-001.json`)
- `bp6.js:1–391`: `Rap(ω) = Rap_rad(ω) + Rap_visc(√ω)` opt-in (default `false`), `Lp_eff = Lp + k·√SpEach` (`PAR-FOR-002`), `Ze = Re + jωLe + BL²/Zm` (**`n = 1,0` puro**), `excursion_m` e `air_velocity_m_s` em RMS, `SPL_abs` e `P_ac` compactos `2π` @ `1 m`.
- **`spl_rel_db` (`bp6.js:272`):** normaliza em **`fRef = 1000 Hz`**, gerando `+49,77 / +57,71 dB` em `45 / 90 Hz`.
- **Conversão silenciosa em `bp6.js:108`:** `Ql <= 0`, `NaN` ou `Infinity` são silenciosamente convertidos em `lossless` (`+6,82 dB` @ `90 Hz` sem aviso).
- **`io.js:82–98`:** rejeita `bp6_series` (`IO_ARCH_TYPE`), mas **não valida `geometry`** de `bp6_parallel`.

### 2.3 Sondas Node Reproduzidas em `c31221f`

#### Sonda 1 — Validação de `io.js` + `solver.js` (`BP6-P-001` + `BFRD-01`, `2,83 V`, `Rg = 0`, `5..500 Hz`)
- `baseline`: `io=null`, `status='ok'`, `minReZ=5,8128 Ω`, `minP=0,1530 W`, `spl_rel @ 45/90 Hz = +49,77 / +57,71 dB`.
- `bp6_series`: `io=IO_ARCH_TYPE`, `status='error'` (**bloqueio ativo**).
- `Ql` em `{-2, 0, Infinity, NaN}`: `io=null` (escapa), `status='ok'`, `minReZ=5,8127 Ω`, `minP=0,1318 W`, `spl_rel = +53,84 / +64,53 dB` (**silenciosamente `lossless`, `+6,82 dB` @ `90 Hz`**).
- `V_rear = 0` (`-10,30 / +15,09 dB`), `V_rear = -0,01 m³` (`Cab_r < 0`, `+28,53 / +49,70 dB`), `V_front = 0` (`+6,33 / +3,96 dB`), `port_front.diameter = -0,08`, `port_front.length = 0`, `port_rear.length = -0,1`, `port_front.k_factor = -5` (`Map < 0`, `+54,59 / +44,40 dB`), `port_rear.count = 0` (fallback `1`): **todos escapam de `io.js` e retornam `status='ok'`**.
- `symmetric_degen` (`Vr = Vf`, dutos idênticos): `status='ok'`, `spl_rel = -600,00 / -600,00 dB`, aviso `BP6_DEGENERATE_CANCELLATION`.

#### Sonda 2 — Paridade Derivada de `BP6-P-001` (`bp6.js` vs `03b`, `1 W` Thévenin, `Rg = 0`, `Le = 0,8 mH`)
> **Condições explícitas:** `BFRD-01` exige `Le > 0` em `solver.solve()`; os regimes oficiais abaixo confrontam `bp6.js` contra `03b` (default efetivo `Qp = 60`). As atribuições físicas são separadas explicitamente: **sem viscosidade** = default efetivo `Qp = 60` (`03b`) vs **`Rap_rad(ω)` pura** (`bp6.js`); **com viscosidade** = default efetivo `Qp = 60` (`03b`) vs **`Rap_rad(ω) + Rap_visc(√ω)`** (`bp6.js`).

| Regime (`bp6.js` vs `03b`) | `20 Hz` | `45 Hz (Fb_r)` | `90 Hz (Fb_f)` | `1000 Hz` |
|---|---|---|---|---|
| **`Le = 0,8 mH, viscous = false`** (`Qp=60` vs `Rap_rad`) | `+0,0790 dB` / `+0,797% X` / `+2,221% Z` / `+1,047% vF` / `+1,160% vR` | **`+0,3441 dB` / `-5,318% X` / `-2,592% Z` / `-5,043% vF` / `+3,803% vR`** | **`-0,1559 dB` / `+1,060% X` / `+0,279% Z` / `-1,814% vF` / `+1,074% vR`** | `-0,2522 dB` / **`0,000% X` / `0,000% Z`** / `-2,739% vF` / `-0,176% vR` |
| **`Le = 0,8 mH, viscous = true`** (`Qp=60` vs `Rap_rad+Rap_visc`) | `+0,0436 dB` / `+0,521% X` / `+1,448% Z` / `+0,706% vF` / `+0,747% vR` | **`+0,1217 dB` / `-1,804% X` / `-0,894% Z` / `-1,668% vF` / `+1,311% vR`** | **`-0,4404 dB` / `+2,850% X` / `+0,733% Z` / `-4,957% vF` / `+2,832% vR`** | `-0,2582 dB` / **`0,000% X` / `0,000% Z`** / `-2,796% vF` / `-0,188% vR` |

- **Inversão de sinal confirmada:** em `45 Hz`, `Rap_rad < Rap(Qp=60)` (`+0,3441 dB`); em `90 Hz`, `Rap_rad > Rap(Qp=60)`, onde `viscous = true` amplia o desvio para **`-0,4404 dB`** e **`-4,957% vF`**. Em `1000 Hz`, `ΔX = 0,000%` e `Δ|Z| = 0,000%`, comprovando `Z_Le` na corrente motriz de `03b`.

#### Sonda 3 — `PAR-FOR-002` nos Dois Dutos (`D = 80 mm`, `k = 0,732`, `V = 30 L`, `ΔL = 0,6663 cm`)
- **Traseiro (`45 Hz`):** `Lp_bfrd = 19,5212 cm` vs `Lp_03a = 18,8549 cm` ➔ `03a → bp6.js = 45,6192 Hz (+1,376%)`; `bp6.js → 03a = 44,4054 Hz (-1,321%)`.
- **Frontal (`90 Hz`, duto ultracurto):** `Lp_bfrd = 0,9880 cm` vs `Lp_03a = 0,3217 cm` ➔ **`03a → bp6.js = 95,2847 Hz (+5,872%)`**; **`bp6.js → 03a = 85,5071 Hz (-4,992%)`**.

---

## 3. Catálogo de Defeitos Críticos Auditados (`BP6-CRIT-01..14`, base `c31221f`)

| ID | Localização exata (`c31221f`) | Natureza e evidência medida | Linha de correção |
|---|---|---|---|
| **`BP6-CRIT-01`** | `03c:74–90, 836–856, 1605–1607, 1964`; `03a:644–764`; `05c:1032`; `05b:927–940` | **`v_peak` vs `v_rms` + cegueira de `CAD-06` para `VR`:** `airVel = bpEval.maxUpf / Sp` (pico, `+41,4%`, apenas frontal) via `meta.airVel` e `05c:1032` sobrepõe `velConstraint` em `05b:927–940`, deixando `CAD-06` inflado e 100% cego ao duto traseiro `VR`. | `v1.5` |
| **`BP6-CRIT-02`** | `tools/bfrd-reference/io.js:82–98`; `bp6.js:108` | **Falha crítica de validação em `io.js` para `bp6_parallel`:** `Ql` em `{-2, 0, Infinity, NaN}` vira silenciosamente `lossless` (`+6,82 dB` @ `90 Hz`); `V_rear <= 0`, `V_front <= 0`, `diameter < 0`, `length <= 0`, `k_factor = -5` e `count = 0` escapam e retornam `status: 'ok'`. | `v1.5` |
| **`BP6-CRIT-03`** | `03b:33, 60, 65`; `bp6.js:13–17, 100–110` | **Divergência cumulativa de perdas nos 2 dutos:** default efetivo `Qp = 60` (`Math.max(10.0, p.Qp || 60.0)`, Classe C) vs `Rap_rad(ω)` (`viscous = false`) e `Rap_rad(ω) + Rap_visc(√ω)` (`viscous = true`), com inversão de sinal entre `45 Hz` e `90 Hz` (`-0,44 dB / -4,96% vF`). | `v2.0` |
| **`BP6-CRIT-04`** | `03a:968`; `bp6.js:70–73` (`PAR-FOR-002`) | **`PAR-FOR-002` ampliado no duto frontal curto:** `+1,376% / -1,321%` em `45 Hz` e **`+5,872% / -4,992%`** em `90 Hz`. | `v2.0` |
| **`BP6-CRIT-05`** | `tools/bfrd-reference/physics/bp6.js:272` | **`spl_rel_db` normalizado em `fRef = 1000 Hz`:** gera `+49,77 / +57,71 dB` em `45 / 90 Hz`. | `v2.0` |
| **`BP6-CRIT-06`** | `03c:1079–1098, 1576–1587, 1988–1989` | **`usePathDelay` / `pathDelayVrM`:** contamina `G4_RawAcoustic` (`1587`); `1093–1096` usa `hPorts[0]` vs `hPorts[1]` sem distinguir `VF`/`VR` (ou fallback `0,35 m`); `pathDelayVrM` é omitido de `currentCurves.meta`. | `v1.5` |
| **`BP6-CRIT-07`** | `03a:369–435`; `09:367, 581` | **`computeOptimalHpfHz`:** ancora em `FbVr`, mas mantém clamp `hLin > 1e-4`, ignora `Pe`, `v_rms` de `VF`/`VR`, `Z_min_amp`, `NBR 5410` e omite `hpfStatus` tri-state e tupla de 14 campos. | `v1.5` |
| **`BP6-CRIT-08`** | `03c:423–428, 831–834`; `topologies/bp6.js:7`; `03a:674`; `06:708–709`; `05b:579–585`; 5 arq. `P_PORT_SERIES` | **CAD `bp6`:** `03c` deixa `'slot'` selecionável contra `topologies/bp6.js:7`; `03c`/`03a` forçam mesmos `slotW×slotH` para `VF` e `VR`; `06:708–709` aplica clamp `wallH = Math.min(B - 40, p.h)` em `VF` e **`DUTO_BP_TOP_VR`**; `05b:579–585` não valida colisão de slot no topo contra divisória; código morto `P_PORT_SERIES` em 5 arquivos. | `v1.5` |
| **`BP6-CRIT-09`** | `03b:10, 37, 209–212`; `03c:1565–1566`; `bp6.js:132–134` | **Semi-indutância `leExp` e retorno `Zin`:** `leExp` em `[0,40; 1,0]` em `03b` vs `jωLe` puro em `bp6.js`; `03b:209–212` omite `Z_Le` no retorno `Zin`. | `v1.5` / `v2.0` |
| **`BP6-CRIT-10`** | `03c:64–145, 529–539, 1041–1042, 1309–1310`; `01:787–815` | **Validação, bordas DSP e `Strouhal`:** `FIS-02` aceita `vrInput`/`fbVrInput` vazios/`NaN`; `applyProjectData` não valida `vrInput`/`fbVrInput` nem rejeita `boxType: 'bp6_series'`; `analyzeTransferAlignment` ignora `hpf*lpf`; falta `FH_sys`; `portRadiusM`/`portRadiusVrM` usam `Sp` total (`√N`). | `v1.5` |
| **`BP6-CRIT-11`** | `01:238–240, 294, 322` | **Janela truncada de alertas:** `evaluatePhysicalConstraints` ancora `fUsefulLo` em `m.Fb` (câmara frontal, frequência mais alta), ignorando `[fL, Fb]` (inclusive `[FbVr, Fb]`) em `G1` e `G13`. | `v1.5` |
| **`BP6-CRIT-12`** | `03c:1943–2014`; `01:660–661, 1256, 1274`; `04:1196–1197`; `05c:1064–1102`; `07a:49–52, 286, 293, 396, 400`; `08b:769` | **Omissões nos 10 canais:** `meta` omite `Vr`, `airVelVr`, `pathDelayVrM` e serializa `minStrouhal/minStrouhalVr: Infinity`; `Ref A` omite `Vr`/`FbVr`; `PNG` omite `Vr`; `.frd`/`.zma` omitem `Vr`/`FbVr`; `BuildPack` omite `FbVr`, `portGeomVr`, `SpRearCm2`, `QL` e `exportAuthorization`; Dossiê A4 omite `FbVr`/`FH` no resumo/PNG e `lvRearMm`/`SpRear`; Auditor `.ZMA` (`08b:769`) ignora `FbVr` e `uncertaintyStatus`. | `v1.5` |
| **`BP6-CRIT-13`** | `03b:878–896`; `03a:121–152`; `03c:765–767` | **Síntese heurística desconectada de `QL`/Pareto:** presets `bp6_ext`/`bp6_spl`/`bp6_flat` são Classe C sem fonte. | `v1.5` |
| **`BP6-CRIT-14`** | `docs/SCIENCE-TRACEABILITY.md:227, 234` | **Rastreabilidade `EQ-SYS-03`:** ajustar `L18–215` → **`L18–213`** (`else` `L135–167`), registrar `U_out = U_pf + U_pr` (`rPr = -Zr·Ypr`), cancelamento degenerado (`H ≡ 0`), default efetivo `Qp = 60` (`03b:33`, Classe C) vs `Rap_rad(ω)`/`Rap_visc(√ω)` em `bp6.js` e bloqueio de `BP6 Série` (**reconciliado neste `Draft 0.1`**). | `Draft 0.1` |

---

## 4. Contrato Alvo `v1.5` para Caixas BP6 Paralela

### 4.1 Entradas, Validação Numérica Completa, `ql_mode` e Revisões
1. **Desacoplamento `BF-PROT-DRIVER §4.2`:** exige `driverSpecValidity === 'VALID'` para o Estágio 2; sob `PARTIAL` (`Pe === null` ou `Xmax === null`), Estágios 4–5 retornam `UNVERIFIED`. Propagar `driverKey`, `parameterProvenance`, `driverProvenanceClass`, `isMixedProvenance`, `hasMissingParameterProvenance`, `tsAuditVerdict` e `impedanceRatingVerdict`.
2. **Semântica JSON-segura de `ql_mode` e validação `IO_INVALID` completa em `io.js` (antes do solver):**
   - **Contrato JSON-seguro de `ql_mode` / `ql_value` (`BF-BP6-RV-001`):** aceitam-se **exclusivamente** duas combinações válidas; qualquer outra deve ser rejeitada com **`IO_INVALID`** antes da execução do solver (proibido `Infinity` e **proibida conversão silenciosa de `Ql <= 0 / NaN / Infinity` para `lossless`**):
     - `ql_mode === 'finite'` **exige** `Number.isFinite(ql_value) && ql_value > 0` (`ql_value === 0`, negativos, `NaN`, `+Infinity`, `-Infinity`, `null` ou string são rejeitados).
     - `ql_mode === 'lossless'` **exige** `ql_value === null` (qualquer valor numérico, `NaN`, `Infinity` ou string é rejeitado).
     - *Testes negativos obrigatórios (`v1.5`):* `('finite', 0)`, `('finite', -2)`, `('finite', NaN)`, `('finite', +Infinity)`, `('finite', -Infinity)`, `('finite', null)`, `('finite', '7')`, `('lossless', 7)`, `('lossless', 0)`, `('invalid', 7)`.
   - **Regra geral de finitude:** **todo** campo numérico obrigatório deve satisfazer `Number.isFinite(value)` — rejeitar explicitamente **`+Infinity`**, **`-Infinity`**, **`NaN`** e tipos inválidos com `IO_INVALID`.
   - `V_rear`, `V_front`, `port_front.diameter`, `port_front.length`, `port_rear.diameter`, `port_rear.length`: finitos e `> 0`.
   - `port_front.count`, `port_rear.count`: finitos, inteiros e `>= 1`.
   - `port_front.k_factor`, `port_rear.k_factor`: finitos e `>= 0`.
   - `architecture.type === 'bp6_series'`: rejeitar com `IO_ARCH_TYPE`.
   - Em `03c` / `applyProjectData`: rejeitar `vrInput`/`fbVrInput`/`fbInput` vazios/`NaN`/`<= 0` e `boxType: 'bp6_series'`.
3. **Referência fria `2π / 1 W / 1 m`, `projectStateRev` e 3 dimensões ortogonais:** `G4_RawAcoustic` e `SPL_Ref1W_2Pi` permanecem frias (`ΔT = 0`, `Rg = 0`, sem DSP e **sem `usePathDelay`**); `alignmentRev` invalida Estágios 2–7 para alterações em `Vr`, `Vf`, `Fb`, `FbVr`, `ql_mode`/`ql_value`, `portF` ou `portR`. Mapear barreiras duras nas 3 dimensões ortogonais (`FEASIBLE | INFEASIBLE | UNVERIFIED`, `APPROVED_FOR_BUILD | REJECTED_FOR_BUILD`, `BLOCKED | EXPORTED_APPROVED | DIAGNOSTIC_EXCEPTION_NOT_FOR_BUILD`).

### 4.2 Alinhamento Pareto Completo e Exceção Formal `BF-EXC-BP6-001` (`s^m`)
1. **Pipeline Pareto (`bp6` paralela — `BF-ENGINEERING-WORKFLOW-01 §3`):**
   - **Passo A (barreiras intrínsecas):** `Xpk_sinusoidal_sweep <= Xmax` em `B_exc,ref`, **`portVelocityMargin_ref_pct = min(margin_front, margin_rear) >= 0%`** sobre **`v_rms`** de ambos os dutos em `B_ref,p = [min(F3_low_Hz, max(10 Hz, 0,5·Fb_p)), max(2·F3_high_Hz, 4·Fb_p)]` contra `v_limit_cfg` (padrão `0,07·c(T)`), `passbandRipple_dB <= maxAllowedRippleDb` (padrão `6,0 dB`, malha fixa `N = 64` em `B_usable = [F3_low_Hz, F3_high_Hz]`), rejeição de cancelamento degenerado (`BP6_DEGENERATE_CANCELLATION` / `INVALID_PASSBAND`), bloqueio duro de `BP6 Série`, passividade e validade numérica. **Heurísticas Classe C** (`Strouhal < 1,0`, `f_pipe1 < 400 Hz`, `AR > 8:1`, `BP_DIVIDER_MAGNET_PROXIMITY`) têm efeito exclusivo de aviso (**`warn`**).
   - **Passo B (dominância estrita sem `ε`):** `(F3_low_Hz [min], bandwidth_Hz [max], passbandRipple_dB [min], groupDelayPeak_ms [min], Vtotal_L [min], portVelocityMargin_ref_pct [max], usableSensitivity_dB [max])`.
   - **Passo C:** `K('bp6') = {Vf_L, Vr_L, Fb_Hz, FbVr_Hz, portF_Area_cm2, portF_Len_cm, portR_Area_cm2, portR_Len_cm}`, `d_cell`, `s_k` (`10^4`), `d_exact = 0`, desempate por perfil (`musical`, `subgrave`, `spl`) e chave canônica física verbatim (`BF-ENGINEERING-WORKFLOW-01 §3`):
     `('bp6', Vtotal_L [min], Fb_Hz [min], FbVr_Hz [min], Vf_L [min], Vr_L [min], portF_Area_cm2 [max], portF_Len_cm [min], portR_Area_cm2 [max], portR_Len_cm [min])`.
2. **Exceção Formal `BF-EXC-BP6-001` (`BF-MASTER §14.1`) — Fatoração de $s^m$ em `BF-WF-016-R6`:**
   - **Justificativa matemática e multiplicidade exata:** `rPf(s) + rPr(s)` tem cancelamento exato do termo constante `1 + 1/(QL·Qp)`, resultando em numerador `s·(1/QL + 1/Qp)·(1/ωbr - 1/ωbf) + s²·(1/ωbr² - 1/ωbf²)`. Logo, para `leExp === 1,0`, `pathDelayVrM === 0`, `viscous_losses === false` e `Fb ≠ FbVr`:
     - **Regime com perdas finitas (`QL < ∞` ou `Qp < ∞`):** **`m = 3 + k_HPF`**.
     - **Limite ideal sem perdas (`QL = ∞` e `Qp = ∞`):** **`m = 4 + k_HPF`**.
   - **Regra operacional:** fatorar $H(s) = s^m \cdot H_{\text{rem}}(s)$ após redução coprima, aplicando estabilidade LHP e guarda do eixo imaginário a $H_{\text{rem}}(s)$ e mantendo $N(s)$ integral em `L_y`.
   - **Contrato futuro `BP6-EXC-001` (positivos e negativos obrigatórios):**
     - *Casos positivos racionais:* presets `bp6_ext`/`bp6_spl`/`bp6_flat`, `QL` em `{5, 7, 15, lossless}`, `Le` em `{0, 0,8 mH}` (`leExp = 1,0`), sem HPF e com HPF `LR24`/`BW2`, verificando `(i-a)` `Re(p_k) <= -1e-4 rad/s`, `(i-b)` `|Re(s_r)| >= 1e-4 rad/s`, `(ii)` `|Δτ_g| <= 1e-6 s`, `(iii)` erro relativo `L_y <= 1e-4%`.
     - *Casos negativos obrigatórios (sem fallback racional):* (1) `Le_mH > 0` com `leExp < 1,0` (`0,65`, `0,80`); (2) `usePathDelay === true` com `pathDelayVrM > 0` (`e^{-s·pathDelayVrM/c}`); (3) `viscous_losses === true` em `bp6.js` (`s^(1/2)`); e (4) degenerado simétrico (`Fb === FbVr` / `BP6_DEGENERATE_CANCELLATION`). Todos devem retornar **`UNVERIFIED` / `EXTREMUM_UNVERIFIED` / `INVALID_PASSBAND`**.
   - **Status atual:** **CONDICIONADA AO GATE FUTURO `v1.5` (`UNVERIFIED` nesta Etapa 5 documental).**

### 4.3 Planos Elétricos, Aerodinâmica dos 2 Dutos, HPF Tri-State, `F3_low`/`F3_high` Determinísticos e `EPDR`
1. **Planos elétricos (5 planos explícitos):** Entrada do DSP, Saída do DSP (`H_HPF·H_LPF`; `LT` bloqueada), Terminais do amplificador (pré-cabo), Terminais do alto-falante (pós-cabo + Zobel), Bobina do driver (teto térmico `Pe` sobre `Re(T)`).
2. **Aerodinâmica dos 2 dutos (`VF` e `VR`):** barreira estritamente em **`v_rms`** (`max(v_rms_VF, v_rms_VR)` contra `v_limit_cfg`, padrão `0,07·c(T)`); corrigir `BP6-CRIT-01` dividindo `maxUpf`/`maxUpr` por `√2` e cobrindo `VR` no `CAD-06`; rotular `v_peak = √2·v_rms` explicitamente; passar raio individual `a_each = sqrt(Sp_each/π)` para `computePortStrouhal` em ambos os dutos; desacoplar dimensões `slotW×slotH` entre `VF` e `VR` (`BP6-CRIT-08`).
3. **Proteção HPF tri-state (tupla de 14 campos):** ancorada em `min(Fb, FbVr)` / `F3_low_Hz`, removendo clamp `hLin > 1e-4`, verificando `Xmax`, `Pe`, `v_rms` de `VF` e `VR`, `Z_min_amp` e `NBR 5410`, com `hpfStatus` tri-state e tupla completa:
   `(excitationMode, sourceVoltageRmsV, nominalRefPowerW, sourceImpedanceOhm, activePowerAtPeakW, filterType, hpfCandidate, hpfStatus, hpfSelected, F3_sistema, xMaxPredictedMm, xMaxFreqHz, xMaxMarginPct, infeasibilityReason)`.
   Estender `evaluatePhysicalConstraints()` para cobrir `f < Fb` em `G1` e `G13` (`BP6-CRIT-11`).
4. **Algoritmo determinístico para `refPassbandLevel_dB`, `F3_low`, `F3_high`, `F3_sys_low` e `F3_sys_high` (`BF-BP6-RV-002`):**
   - Malha fixa `N = 320` log-espaçada em `[5, 2000] Hz` sobre `G4_RawAcoustic` (sem DSP e sem `usePathDelay`).
   - Se `peakDb = max_i G4_raw(f_i)` não for finito ou `<= -80 dB` (inclui `BP6_DEGENERATE_CANCELLATION`), retornar **`UNVERIFIED` / `INVALID_PASSBAND`**.
   - **Desempate de máximos locais e platôs:** em empate exato entre máximos locais de mesma amplitude (ou em platô plano consecutivo `G4_raw(f_i) === peakDb`), selecionar sempre a **menor frequência** `f_i` (`fPeak` determinístico).
   - **Caso unimodal** (único máximo local em `3,0 dB` abaixo de `peakDb`): `refPassbandLevel_dB = peakDb`.
   - **Caso multimodal / 2 picos:** listar máximos locais dentro de `6,0 dB` de `peakDb` (`f_p1 < ... < f_pk`); se existir mínimo local único (vale central) entre `f_p1` e `f_pk` (em empate/platô no vale, menor frequência), `refPassbandLevel_dB = G4_raw(f_vale)`; caso contrário, `0,5·(peakDb + min_{f em [f_p1, f_pk]} G4_raw(f))`.
   - **Interpolação normativa obrigatória (`BF-ENGINEERING-WORKFLOW-01 §3`):** **todos** os cruzamentos abaixo devem ser obtidos por **interpolação log-linear em frequência** (`ln f`):
     - **`F3_low_raw`/`F3_high_raw`:** cruzamentos em `peakDb - 3,0103 dB`.
     - **`F3_low_Hz`/`F3_high_Hz` (Pareto):** cruzamentos em `refPassbandLevel_dB - 3,0000 dB`.
     - **`F3_sys_low`/`F3_sys_high`:** mesmo algoritmo sobre `G4_NormAmp` (`refPassbandLevel_sys_dB - 3,0000 dB`).
   - **Múltiplos cruzamentos / bandas descontínuas / ausentes:** selecionar o intervalo contínuo contendo `fPeak` (bandas secundárias em `DISCONNECTED_PASSBAND_DETECTED`); ausentes ➔ `F3_LOW_BELOW_GRID_MIN` / `F3_HIGH_ABOVE_GRID_MAX` / `INVALID_PASSBAND`; sempre que não for possível determinar uma banda válida (`F3_low >= F3_high` ou referência não finita), retornar **`UNVERIFIED` / `INVALID_PASSBAND`**.
5. **`EPDR`:** `Re(Z) < 0` ➔ `FIS_PASSIVITY_VIOLATION` (`EPDR: null`); `Re(Z) === 0` ➔ `EPDR: null` + `'UNBOUNDED_REACTIVE_BOUNDARY'` / `'UNVERIFIED'`; publicar `minEpdrGlobal`, `minEpdrInBand` e `epdrUncertaintyStatus`.

---

## 5. Matriz de Persistência, CAD/PGS e Exportadores (`bp6`, 10 canais)

| Canal (`c31221f`) | Obrigatórios (`v1.5`) | Opcionais `v1.5` | `N/A` (`bp6`) | Regra `null` vs `0` | Round-Trip (`v1.5`) | Defeitos / Vazamentos `v1.4` |
|---|---|---|---|---|---|---|
| `currentCurves.meta` (`03c:1943–2014`) | `driverKey`, `parameterProvenance`, `driverProvenanceClass`, `tsAuditVerdict`, `Vr`, `Vb` (`Vf`), `Fb`, `FbVr`, `F3_low/high`, `F3_sys_low/high`, `ql_mode`, `ql_value`, `portGeom`, `portGeomVr`, `airVelRms`, `airVelVrRms`, `referencePowerMode`, `referenceVoltageV`, `referencePowerW`, `sourceImpedanceOhm`, `referenceDistanceM`, `radiationSpace`, `presentationProfile`, `installationEnv`, `envDescriptors[]` | `minEpdrGlobal/InBand`, `epdrUncertaintyStatus`, `hpfTuple`, `minStrouhal/Vr`, `rCurvM/VrM`, `pathDelayVrM` | `fcR`, `qtcR`, `lt*`, `planar*` | `null` p/ N/A e `lossless`; **proibido `Infinity`** | **N/A (runtime)** | Omite `Vr`, `airVelVr`, `pathDelayVrM`, `FH_sys`; `minStrouhal/Vr: Infinity`; `airVel` pico |
| `bassforge-project/v1` (`01:711–950`) | Snapshot driver, `vrInput`, `vbInput`, `fbInput`, `fbVrInput`, `ql_mode`, `ql_value`, `bpAlignPreset`, `portF`, `portR`, `Vsub`, `thermalDeltaT`, `projectStateRev` | `hpf/lpf/zobel`, `amp*`, `usePathDelay` | `isLtEnabled` | `Le=0`, `Vsub=0`, `ql_value=null` | **Sim (lossless)** | `applyProjectData` (`01:787–815`) não valida `vrInput`/`fbVrInput` nem rejeita `bp6_series` |
| `BFRD JSON` (`io.js`, `BP6-P-001.json`) | `driver`, `environment`, `architecture: 'bp6_parallel'`, `V_rear > 0`, `V_front > 0`, `ql_mode`, `ql_value`, `port_front`, `port_rear`, `excitation` | `viscous_losses`, `results`, `diagnostics`, `expected` (`GM-v2`) | `bp6_series`, `planar*`, `lt*` | `lossless <=> ql_value: null` | **Sim (lossless)** | `io.js:82–98` não valida geometria; `bp6.js:108` converte `Ql <= 0` para `lossless` |
| `bassforge-buildpack/v1` (`05c:1043–1112`) | `driverKey`, `Vr`, `Vf`, `Fb`, `FbVr`, `bpChambers`, `ql_mode`, `ql_value`, `portGeom`, `portGeomVr`, `lvMm`, `lvRearMm`, `SpCm2`, `SpRearCm2`, `Vduto`, `VtotSim`, `validation`, `exportAuthorization` | `hpfTuple`, `minEpdr*`, `airVelRms/VrRms`, `minStrouhal/Vr`, `F3_sys_low/high`, `tempC/c/rho` | `lt*`, `planar*` | `"N/D"` p/ `null` | **Sim (lossless)** | Omite `FbVr` no topo, `portGeomVr`, `SpRearCm2`, `QL` e `exportAuthorization`; `CAD-06` cego a `VR` |
| Dossiê A4 (`07a:49–52, 286, 290, 293, 396, 400, 412`) | `Vr`, `Vf`, `Fb`, `FbVr`, `F3_low/high`, `ql_mode`, `lvMm`/`lvRearMm`, `SpCm2`/`SpRearCm2`, `airVelRms/VrRms`, status barreiras | `hpfTuple`, `EPDR` duplo | `lt*`, `planar*` | `"N/D"` p/ `null` | **Não (relatório)** | Omite `FbVr`/`FH` no resumo/PNG e omite `lvRearMm`/`SpRear` na linha de duto |
| Export `.frd` (`01:1256`) | Freq., `SPL`, `Fase`, `Vr`, `Vf`, `Fb`, `FbVr`, `QL`, `portF/R`, `tempC`, `referencePowerMode` | `hpf/lpf`, `ΔT`, `nDrivers` | `lt*` | `"N/D"` p/ `null` | **Parcial (tabular)** | Omite `Vr`, `FbVr`, `QL`, `portF/R`, `tempC` |
| Export `.zma` (`01:1274`) | Freq., `|Z|`, `Fase`, `Vr`, `Vf`, `Fb`, `FbVr`, `ql_mode`, `ql_value`, `ΔT`, `Zobel`, `Le`, `leExp`, `nDrivers` | `curveSource` | `lt*` | `"N/D"` p/ `null` | **Parcial (tabular)** | Omite `Vr`, `FbVr`, `QL`, `Zobel`, `tempC`, `Le/leExp` |
| CAD PGS, DXF 2D/3D, OBJ, `.FCMacro` (`05b`, `05c`, `06`, `06c`, `06d`, `07b`, `07c`) | Cotas PGS `G01–G12`, `P_BP_DIVIDER*`, `P_TOP`, `DUTO_BP_TOP_VF/VR`, `exportAuthorization` | Metadados `Vr`/`Vf`/`Fb`/`FbVr`/`QL` | `P_PORT_SERIES`, `lt*` | `Vduto >= 0` | **Parcial (geométrico)** | Clamp `B - 40` em `VF` e `DUTO_BP_TOP_VR` (`06:708–709`); `05b:579–585` sem colisão de slot; `P_PORT_SERIES` morto em 5 arq. |
| Snapshot A (`01:649–699`) | `CHART_REGISTRY` + `G4_RawAcoustic`, `G6_SPLMaxReal`, `G2/G9` VF/VR, `G11_PhaseDeg/NoZobel`, `meta` (`Vr`, `Vf`, `Fb`, `FbVr`) | `G3_Re/Im/PhaseDeg` | `lt*` | `null` preservado | **N/A (runtime)** | Rótulo `Ref A` (`01:660–661`) omite `Vr`/`FbVr` |
| `localStorage` / Auditor `.ZMA` (`01:583–637`; `08b:769`) | `localStorage`: apenas prefs UI; Auditor `.ZMA`: `fbMeasured`, `fbVrMeasured`, `uncertaintyStatus` | `qLMeasured` | Dados acústicos em `localStorage` | Sem `uncertaintyStatus` = `UNVERIFIED` | **N/A** | `08b:769` lê apenas `m.Fb`, ignorando `m.FbVr` e `uncertaintyStatus` |

---

## 6. Revisões Matemáticas Reservadas para `v2.0` (`GM-BFRD-01-v2`)

1. **Unificação de perdas nos 2 dutos (default efetivo `Qp = 60` vs `Rap_rad(ω)` / `Rap_visc(√ω)`):** eliminar a inversão de sinal entre `45 Hz` e `90 Hz` (`BP6-CRIT-03`).
2. **`PAR-FOR-002` nos 2 dutos:** unificar `kEnd·D` (`03a:968`) vs `k·√SpEach` (`bp6.js:70–73`), crítico no duto frontal curto (`+5,87% / -4,99%`, `BP6-CRIT-04`).
3. **Normalização de `spl_rel_db` em `bp6.js:272`:** substituir `fRef = 1000 Hz` pelo nível de referência da banda passante (`BP6-CRIT-05`).
4. **Semi-indutância `leExp` em `bp6.js`:** harmonizar ou declarar escopo racional `n = 1,0` (`BP6-CRIT-09`).
5. **Unificação atmosférica `20 °C` e validação experimental de bancada (`EQ-SYS-03`).**

---

## 7. Matriz de Rastreabilidade e Cobertura no Gate (`c31221f`, `39/39 PASS`)

| ID | Requisito | Implementação (`c31221f`) | Teste real (`scripts/gate.js`) | Evidência / Escopo verificado | Estado de maturidade | Observações / Lacunas | Versão-alvo |
|---|---|---|---|---|---|---|---|
| `BP6-01` | Malha acoplada `03b` (`Zr`, `Zf`, `rPf`, `rPr`, `Z_Le` motriz) e séries `03c` | `03b:18–213` (`else` `135–167`), `03c:1561–1623` | `guardian` S22/S23, `bfrd-reference-solver` | Paridade com tolerância alargada, `U_pf + U_pr`, polaridade | `Testada` | `BP6-CRIT-01/03/06/09`; ressalva §1.5 | `v1.4` / `v1.5` / `v2.0` |
| `BP6-02` | Satélite `bp6.js` (Módulo 4) e `io.js` | `bp6.js:1–391`, `io.js:82–98` | `bfrd-module4-bandpass-planar`, `bfrd-reference-solver` | Identidades RMS/pico, passividade, `viscous_losses`, degenerado | `Testada` | `BP6-CRIT-02`: `io.js` sem validação geométrica; `Ql<=0` vira `lossless` | `v1.5` / `v2.0` |
| `BP6-03` | Golden Master `BP6-P-001.json` (`GM-BFRD-01-v1`) | `engineering/bfrd/reference-projects/bp6/BP6-P-001.json` | `bfrd-golden-master` | `sha256: 6e453f55...` preservado | `Testada` | Apenas `bp6_parallel`; `PAR-FOR-002` aberto | `v1.4` / `v2.0` |
| `BP6-04` | Bloqueio contínuo de `BP6 Série` | UI/DOM, `03b:135–167`, `io.js:84–90` | `guardian`, sonda `io.js` (`IO_ARCH_TYPE`) | Rejeita `bp6_series` em UI/solver/`io.js` | `Testada` | Resíduos `applyProjectData` e `P_PORT_SERIES` (5 arq.) | `v1.5` |
| `BP6-05` | Velocidade dos 2 dutos (`v_rms` vs `v_peak`), `CAD-06` e `Strouhal` | `03c:848–849, 1041–1042, 1605–1607, 1964`; `05c:1032`; `05b:927–940` | `strouhal`, `guardian` S23 | `G9` RMS duplo | `Implementada` | `BP6-CRIT-01` (`+41,4%` e cego a `VR`), `portRadiusM/VrM` inflados por `√N` | `v1.5` |
| `BP6-06` | Síntese, Assistente F6 e proteção HPF | `03b:877–897`, `03a:121–153, 369–435, 621–780`, `09:367, 581` | `forensic-auto-design`, `forensic-wizard-f6`, `guardian` S24 | Fluxos funcionais | `Testada` | `BP6-CRIT-07` (`hLin>1e-4`, tupla de 14 campos), `BP6-CRIT-13` | `v1.5` |
| `BP6-07` | `analyzeTransferAlignment()`, `F3_sys`/`FH_sys` e alertas | `03c:64–145`, `01:238–322` | `guardian` S23 | Métricas nominais | `Testada` | `BP6-CRIT-10/11` (`f < Fb` ignorado em `G1`/`G13`, falta `FH_sys`) | `v1.5` |
| `BP6-08` | Rastreabilidade científica (`EQ-SYS-03`, `§4.7`) | `docs/SCIENCE-TRACEABILITY.md:227–234` | — | Reconciliado neste `Draft 0.1` | `Implementada` | `L18–213`, `Qp=60` Classe C, `bp6.js` distinguido; `R-32` segue `🟡 2ª mão` | `v1.4` / `v2.0+` |
| `BP6-09` | CAD PGS (`DUTO_BP_TOP_VF/VR`, divisórias), DXF/OBJ/FreeCAD | `topologies/bp6.js`, `05b`, `05c`, `06`, `06c`, `06d`, `07b/c` | `cad-matrix` (172 cenários), `forensic-cad-exporters` | Zero colisões PGS/CAD | `Validada (geométrica)` | `BP6-CRIT-08` (`slot`, clamp `B-40` em `VF`/`VR`, `05b:579–585`) | `v1.5` |
| `BP6-10` | Persistência e exportadores (10 canais, `Vr` + `FbVr`) | `01`, `04`, `05c`, `07a`, `08b:769` | `forensic-project-json`, `forensic-factory-defaults` | Round-trip base | `Testada` | `BP6-CRIT-12` (omissões em `meta`, `Ref A`, `PNG`, `FRD/ZMA`, `BuildPack`, `A4`, `08b:769`) | `v1.5` |
| `BP6-11` | Exceção `BF-EXC-BP6-001` (`s^m` em `BF-WF-016-R6`) | §4.2 deste protocolo | `BP6-EXC-001` (futuro gate `v1.5`) | Não implementado nesta Etapa 5 documental | `UNVERIFIED` | Condicionada à aprovação de `BP6-EXC-001` no gate `v1.5` | `v1.5` |

---

## 8. Rastreamento Integral dos Achados da Auditoria Adversarial (`BF-BP6-001`..`BF-BP6-015`)

| ID | Síntese do Achado Preventivo (incorporado já no `Draft 0.1`) | Seção | Disposição |
|---|---|---|---|
| `BF-BP6-001` | Linhas reais verificadas em `c31221f` (`03b:18–213`, `else` `135–167`, `842–917`) e ressalva formal de `BF-MASTER §15 M-06` | `§1.5`, `§2.1`, `§7` | Incorporado no `Draft 0.1` |
| `BF-BP6-002` | Bloqueio formal de `BP6 Série` e registro dos resíduos `applyProjectData` + `P_PORT_SERIES` (5 arquivos) | `§1.2`, `§3` (`BP6-CRIT-08/10`), `§7` | Incorporado no `Draft 0.1` |
| `BF-BP6-003` | Cadeia causal completa `BP6-CRIT-01`: `03c:848–849 → 1964 → 05c:1032 → 05b:927–940` (`+41,4%` e cego a `VR`) | `§2.1`, `§3`, `§4.3` | Incorporado no `Draft 0.1` |
| `BF-BP6-004` | Sonda `io.js` com `Ql` em `{-2,0,Inf,NaN}` virando `lossless` (`bp6.js:108`) e regra geral `Number.isFinite(value)` rejeitando `+Infinity`/`-Infinity`/`NaN` | `§2.3`, `§3` (`BP6-CRIT-02`), `§4.1` | Incorporado no `Draft 0.1` |
| `BF-BP6-005` | Atribuição separada na sonda §2.3 (`Qp=60` vs `Rap_rad` sem viscosidade; `Qp=60` vs `Rap_rad+Rap_visc` com viscosidade) e inversão de sinal `45/90 Hz` | `§2.3`, `§3` (`BP6-CRIT-03`), `§6` | Incorporado no `Draft 0.1` |
| `BF-BP6-006` | `Qp = Math.max(10.0, p.Qp || 60.0)` (`03b:33`) descrito com precisão como **default efetivo** (nunca "constante fixa") | `§1.4`, `§2.1`, `§3`, `SCIENCE-TRACEABILITY.md §4.7` | Incorporado no `Draft 0.1` |
| `BF-BP6-007` | `PAR-FOR-002` nos 2 dutos (`+1,38%/-1,32%` em `45 Hz`; **`+5,87%/-4,99%`** em `90 Hz`) e `spl_rel_db` em `1000 Hz` | `§2.3`, `§3` (`BP6-CRIT-04/05`), `§6` | Incorporado no `Draft 0.1` |
| `BF-BP6-008` | `usePathDelay` / `pathDelayVrM` contaminando `G4_RawAcoustic`, `hPorts[0/1]` e ausência em `meta` | `§2.1`, `§3` (`BP6-CRIT-06`), `§4.1` | Incorporado no `Draft 0.1` |
| `BF-BP6-009` | Exceção `BF-EXC-BP6-001` (`m = 3 + k_HPF` com perdas / `m = 4 + k_HPF` lossless) com 4 casos negativos obrigatórios (`leExp<1`, `pathDelayVrM>0`, `viscous_losses=true`, degenerado) | `§4.2`, `§7` (`BP6-11`) | Incorporado no `Draft 0.1` |
| `BF-BP6-010` | Algoritmo determinístico completo para `refPassbandLevel_dB`, `F3_low/high`, `F3_sys_low/high`, múltiplos cruzamentos, bandas descontínuas e `UNVERIFIED` | `§4.3` item 4 | Incorporado no `Draft 0.1` |
| `BF-BP6-011` | Pareto Passo A/B/C idêntico a `BF-ENGINEERING-WORKFLOW-01 §3` (`K('bp6')`, chave canônica verbatim) e heurísticas Classe C apenas `warn` | `§4.2` | Incorporado no `Draft 0.1` |
| `BF-BP6-012` | HPF tri-state com tupla operacional de 14 campos verbatim e `EPDR` `Re(Z) === 0` + `epdrUncertaintyStatus` | `§4.3` itens 3 e 5 | Incorporado no `Draft 0.1` |
| `BF-BP6-013` | Defeitos CAD `bp6` (`slot` vs `slot_wall`, `slotW×slotH` acoplado, clamp `B-40` em `VF` e `DUTO_BP_TOP_VR`, `05b:579–585`) | `§3` (`BP6-CRIT-08`), `§5` | Incorporado no `Draft 0.1` |
| `BF-BP6-014` | Matriz completa de 10 canais incluindo Dossiê A4 (`07a`) e Auditor `.ZMA` (`08b:769`) + reconciliação `EQ-SYS-03` (`L18–213`) | `§3` (`BP6-CRIT-12/14`), `§5` | Incorporado no `Draft 0.1` |
| `BF-BP6-015` | Higiene de IP e compatibilidade de renderização na revisão externa (notação ASCII para pertinência) | Todo o documento | Incorporado no `Draft 0.1` |
| `BF-BP6-RV-001` | Formalizar as duas combinações válidas de `ql_mode`/`ql_value` (`'finite'` exige `> 0` finito; `'lossless'` exige `null`), rejeitar demais com `IO_INVALID` e listar testes negativos | `§4.1` item 2 | Corrigido no `Draft 0.2` |
| `BF-BP6-RV-002` | Exigir interpolação log-linear em `ln f` para todos os cruzamentos `F3`, desempate de máximos/platôs pela menor frequência, intervalo contínuo em `fPeak` e retorno `UNVERIFIED` | `§4.3` item 4 | Corrigido no `Draft 0.2` |
| `BF-BP6-RV-003` | Distinguir em `EQ-SYS-03` a degenerescência de `03b` (`Fb === FbVr` mesmo se `Vr ≠ Vf`) da de `bp6.js` (câmaras e dutos geometricamente idênticos) | `SCIENCE-TRACEABILITY.md §4.7` (`EQ-SYS-03`) | Corrigido no `Draft 0.2` |
