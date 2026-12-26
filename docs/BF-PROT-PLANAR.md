# BF-PROT-PLANAR — Protocolo Oficial de Caixas Planar Horn / Euclides

- **Documento:** `BF-PROT-PLANAR`
- **Estado:** `Homologado — Etapa 5 (Planar Horn / Euclides) concluída em 2026-12-26 (Draft 0.3 aprovado por GPT + DeepSeek e congelado sobre commit f5c5ce6)`
- **Autoridades superiores:**
  - `BF-MASTER v1.0` ([docs/BF-MASTER.md](./BF-MASTER.md), homologado no commit `70d189a`)
  - `BF-ENGINEERING-WORKFLOW-01` ([docs/BF-ENGINEERING-WORKFLOW-01.md](./BF-ENGINEERING-WORKFLOW-01.md), homologado no commit `bb120c8`)
  - `BF-PROT-DRIVER v1.0` ([docs/BF-PROT-DRIVER.md](./BF-PROT-DRIVER.md), homologado no commit `7527ac1`)
  - `BF-PROT-SEALED v1.0` ([docs/BF-PROT-SEALED.md](./BF-PROT-SEALED.md), homologado no commit `3f8c9cb`, referência irmã de contrato)
  - `BF-PROT-BASSREFLEX v1.0` ([docs/BF-PROT-BASSREFLEX.md](./BF-PROT-BASSREFLEX.md), homologado no commit `07e2d43`, referência irmã de contrato)
  - `BF-PROT-BP4 v1.0` ([docs/BF-PROT-BP4.md](./BF-PROT-BP4.md), homologado no commit `404f1c2`, referência irmã de contrato)
  - `BF-PROT-BP6 v1.0` ([docs/BF-PROT-BP6.md](./BF-PROT-BP6.md), homologado no commit `e458087`, referência irmã de contrato)
- **Commit base de código auditado:** `c31221f` (`main`, BassForge SUITE `v1.4.0`; `landing-v2.html` untracked)
- **Evidência do gate em `c31221f`:** `39/39 PASS` (`node scripts/gate.js`), incluindo `planar-sensitivity`, `planar-radiation`, `bfrd-module4-bandpass-planar`, `forensic-bfrd-parity`, `guardian` e `cad-matrix`

---

## 1. Objetivo, Escopo, Bloqueio de Promoção e Premissas Físicas

Este protocolo governa os contratos de entrada/saída, invariantes, variantes de acoplamento, radiação de boca, proteção, limites operacionais, persistência, CAD e critérios de validação da topologia **Planar Horn / Caixa Euclides (`planar`)** — guia de onda frontal 1D modelado por matriz de transferência **TMM/ABCD** acoplado a uma câmara traseira ventilada ou selada — no **BassForge SUITE**.

1. **Delimitação estrita de escopo e 6 variantes explícitas (`BF-MASTER §14.2`):** aplica-se exclusivamente às 6 combinações de `planarStyle` em `{'square', 'triangle', 'round'}` × `planarRearMode` em `{'vented', 'sealed'}`, com **contratos de acoplamento distintos** (nunca generalizar `'vented'` como único modelo):
   - **`sealed` (`square`, `triangle` ou `round`):** `zLoad = zR + zTh`, `rMouthCone = tu`, `rMouthPort = 0`, `rPortRaw = 0`, sem duto traseiro (`Fb`, `portArea`, `portLen` = `null`).
   - **`square vented`:** duto traseiro em paralelo no **plano da boca**: `zLoad = zR + zTh`, `rPortRaw = zR·yCb - 1`, `rOut = tu + (zR·yCb - 1)`.
   - **`triangle vented` e `round vented`:** duto traseiro acoplado na **garganta (`z = 0`)** por determinante de 2 nós: `dCoup = 1 + (zR·yCb)·(yP·zTh)`, `rU1 = (zR·yCb)/dCoup`, `zLoad = zR + (zR·yCb)·(rU1·zTh)`, `rPortRaw = rU1 - 1`, `rOut = tu·rU1`.
2. **Cláusula de bloqueio de promoção (`R-112` Munjal + Etapa D):** o módulo Planar TMM é formalmente classificado como **2ª mão / não promovível a Classe A nem a validação física** enquanto a fonte primária canônica **`R-112` (Munjal)** estiver bloqueada e a **Etapa D de medição experimental em bancada** não for executada. Nenhuma seção deste protocolo afirma "conformidade com Munjal" ou "validação experimental".
3. **Constantes semi-empíricas sem fonte primária (declaradas como tal):**
   - **`QtWaveguide = 20` (`square`/`round`) / `24` (`triangle`) (`03b:482`):** amortecedor empírico de guia (**Classe D sem fonte**), que **domina a atenuação em `17,6×–72,2×`** sobre a perda visco-térmica de parede (`PLANAR-SENSITIVITY.md`). Proibido rotular como "perda física de Kirchhoff".
   - **Default efetivo `Qp = 60` (`03b:439, 462`, `BF-PLN-DS-002`):** `Qp = Math.max(10.0, p.Qp || 60.0)` — a função de baixo nível permite sobrescrita via `p.Qp` (piso `10`), mas no fluxo principal da aplicação (`recalculate` / `analyzeTransferAlignment` não passam `p.Qp`) o valor **`60` atua na prática como *hard-default* não sobrescrevível pelo usuário em `v1.x`** (**Classe C sem fonte**). Qualquer exposição/calibração de `Qp` ao usuário fica reservada para revisão futura (`v2.0`). O satélite `planar-horn.js` **não usa `Qp`**: aplica `rearVentRadiationR` + `rearVentViscousR` opt-in.
4. **Radiação de boca (`beranek` default vs `exact` opt-in):**
   - **`beranek` (default, Classe C aproximada):** `R/Z0 = ka²/(2+ka²)`, `X/Z0 = (8/(3π))·ka/(1+0,48·ka²)`. Nunca descrever como "radiação exata".
   - **`exact` (opt-in, Classe B):** pistão circular em baffle infinito `2π` (`R/Z0 = 1 - 2J1(2ka)/(2ka)`, `X/Z0 = 2H1(2ka)/(2ka)`). Conforme `PLANAR-RADIATION.md`, `beranek` subestima a resistência de radiação acima de `ka ~ 0,9`, divergindo **`-1,29 dB @ 200 Hz`**, **`-1,89 dB @ 300 Hz`**, **`-2,14 dB @ 241 Hz`** no caso de referência e até **`-3,30 dB @ 334 Hz`** em `triangle + sealed`.
5. **Lacuna de modelo cônico (`PAR-FOR-004`):** o app constrói túnel prismático de seção constante (`S_throat = S_mouth = St`). Os fixtures `PLANAR-SQ-001`, `PLANAR-TRI-001` e `PLANAR-SEALED-001` declaram `flare_type: "conical"` (`2:1` / `2,5:1`), mas `planar-horn.js:169` **ignora `flare_type`** e colapsa `St = sqrt(throat·mouth)`. Trata-se de **lacuna de modelo declarada**, nunca "equivalência" entre guia prismático e cônico.
6. **Ausência de cotas analíticas de Lipschitz (`L_y` e `L_τ`) para TMM e consequência Pareto (`BF-ENGINEERING-WORKFLOW-01 §3`, `BF-PLN-RV-001`):** o modelo TMM/ABCD matricial contém funções hiperbólicas (`cosh(γL)`/`sinh(γL)`), atenuação proporcional a `√ω` e funções de Bessel/Struve (`J1`/`H1`). Por **não ser racional em `s`** e não possuir cotas analíticas fechadas de Lipschitz **`L_y`** (`BF-WF-020-R3`, excursão/velocidade) e **`L_τ`** (`BF-WF-016-R6`, atraso de grupo), **não existe exceção `s^m`** para `planar`: a certificação automática de extremos e de atraso de grupo retorna obrigatoriamente **`UNVERIFIED` (`EXTREMUM_UNVERIFIED`)**. **Consequência obrigatória para o alinhamento:** enquanto `L_y` e `L_τ` não estiverem disponíveis, candidatos Planar **não podem receber `FEASIBLE`**, **não podem integrar uma fronteira Pareto aprovada** e permanecem **`UNVERIFIED`** (sem autorização automática de construção e sem substituição silenciosa por máximos amostrados). (Nota terminológica: `L_y` e `L_τ` são cotas de Lipschitz, **não** o comprimento físico `Lt_m` do túnel.)
7. **Outras premissas `v1.x` e validade de onda plana 1D por geometria (`BF-PLN-DS-001` / `BF-PLN-RV-003`):** pequenos sinais lineares; `Q_A = ∞`; `QL` concentrado (default `7`, ancorado em `ωcR` se `sealed` ou `ωb` se `vented`); `nuAir = 1,516e-5` e `thermoFactor = 1,4747` congelados a `20 °C` (`03b:479–481`); `03b` já inclui `Z_Le(jω)` na corrente motriz (`leExp` em `[0,40; 1,0]`), enquanto `planar-horn.js` usa `jωLe` puro (`n = 1,0`); `Linkwitz Transform` bloqueada em `planar sealed`; `usePathDelay` inativo em `03c:1623–1675`. **Domínio de modo fundamental plano 1D (dependente da seção real — nunca universalizar o limite circular):**
   - **`round` (circular):** válido enquanto `ka < 1,841` (`f_c,1 = 1,841·c/(2π·a)`), onde `a` é o raio real da seção circular.
   - **`square` (retangular/quadrada com lados `W`, `H`):** válido abaixo do primeiro modo transversal de parede rígida `f_c,1 = c / (2·max(W, H))` (autovalor `π / max(W, H)`).
   - **`triangle` (seção efetiva chanfrada/octogonal):** enquanto o primeiro autovalor transversal da seção efetiva não estiver disponível ou a geometria não puder ser caracterizada, o limite modal retorna **`UNVERIFIED`** (proibido aplicar automaticamente `ka < 1,841` circular).
   - Acima de `f_c,1` conhecido, sinalizar **`DOMAIN_EXCEEDED`** em modo diagnóstico (sem promover aproximação 1D a modelo certificado).
8. **Ressalva formal sobre `BF-MASTER §15 M-07` (sem reabrir Etapa 0):** `BF-MASTER.md:232` (`M-07`) cita `03b:427-917`, incorreto em `c31221f`: a seção Planar real em `03b` é **`03b:221–818`** (`03b:822–917` pertence a Band-Pass: `onBpAlignPresetChange`/`applyBandPassSynthesis`).

---

## 2. Modelo Físico Real (`v1.4`), Satélite BFRD e Sondas de Paridade

### 2.1 Solver Principal (`src/sim/03b-physics-bp-planar.js`, `03c-physics-solver.js`, `03a-auto-design-ports.js`)
- **`resolvePlanarTunnelGeometry` (`03b:221–303`):** `recuoG` auto = `clamp(0,42·B, 120, 280)` mm (manual `[80, 600]`); `nBays = (nDrv >= 2) ? 2 : 1`; seção retangular (`square`/`round`/`sealed`), octogonal (`triangle vented`, `a·b - 2z²`).
- **`planarRadiationImpedance` (`03b:403–424`) + Bessel/Struve (`03b:320–400`):** `beranek` (default) e `exact` (opt-in, Taylor para `ka < 0,01`, `J1`/`H1` para `ka >= 0,01`).
- **`buildPlanarAcousticModel` (`03b:426–492`):** `Qp = Math.max(10.0, p.Qp || 60.0)` (`L439`), `Rap = wb·Map/Qp` (`L462`), `Gab = wRefGab·Cab/QL` (`L464–465`), `dEnd_m = (8/(3π))·aMouth_m` (`L473`), `nuAir = 1,516e-5`, `thermoFactor = 1,4747` (`L479–481`), `QtWaveguide = (triangle ? 24 : 20)` (`L482`).
- **`evalPlanarFrequency` (`03b:494–656`):** inclui `Z_Le(jω)` na corrente motriz (`L500–514, 626–632`); ABCD 1D com `Z0` real e `γ` complexo (`L530–564`); acoplamento distinto para `sealed` (`L574–583`), `triangle`/`round vented` (`L584–605`) e `square vented` (`L606–619`); `Zin` (`L648–655`) omite `Z_Le`, somado externamente em `03c:1627–1628`.
- **Séries em `03c:1623–1675`:** `G11`, `G4_NormAmp`, `G4_RawAcoustic`, `G2`/`G10`, `G8` (pico), `G1`, `G9_PortAirVel` (**RMS**, `L1663`). **Defeito (`PLN-CRIT-01`):** `recalculate` (`03c:180, 850–851`) e `meta.airVel` (`03c:1964`) usam `maxUp` (**pico, `+41,4%`**). `usePathDelay` (`03c:1079–1097`) é ignorado em `L1623–1675`.

### 2.2 Solver Satélite BFRD (`tools/bfrd-reference/physics/planar-horn.js`, `io.js`, 3 fixtures)
- `planar-horn.js:1–541`: `resolveRearVent` (`L35–58`), `effectiveParams` (`L165–208`) ignora `flare_type` (`St = sqrt(throat·mouth)`, `L169`), `d_end` sobre `mouth` (`L192`, divergindo do `expected.f_qw_hz` das 3 fixtures que usam `S_throat`), `Z0 = ρ0·c0/St` (`L191`), `Qt = 24/20` (`L200`), `rearVentRadiationR` + `rearVentViscousR` opt-in (`L211–222`, sem `Qp`), `Le` puro `n = 1,0` (`L339`), `spl_rel_db` normalizado em `fRef = 1000 Hz` (`L448, 467`).
- `io.js:94–109`: aceita `'planar_horn'`, mas **não valida** campos internos de `architecture.geometry`.

### 2.3 Sondas Node Reproduzidas em `c31221f`

#### Sonda 1 — Validação de `io.js` + `solver.js` (`planar_horn`, `square vented`, `1 W`, `10..1000 Hz`)
- `valid_sq_vented`: `status='ok'`, `minReZ=5,8049 Ω`, `minP=0,1065 W`, `splRel100=5,25 dB`.
- `Ql` em `{-2, 0, Infinity}`: `status='ok'`, `minP=0,0957 W`, `splRel100=5,32 dB` (escapam silenciosamente!).
- `V_rear = -0,04` (`1,38 dB`), `V_rear = 0` (`-10,73 dB`), `length = 0` (`3,47 dB`), `length = -0,2` (`4,16 dB`), `rear_vent.length = -0,1` (`-2,71 dB`), `rear_vent.k_factor = -5` (`1,94 dB`): **todos escapam de `io.js` e retornam `status='ok'`**.
- `throat_area = -0,1` e `rear_vent.area = -0,008`: escapam de `io.js` até `SIM_ERROR`.

#### Sonda 2 — Paridade Derivada `03b` vs `planar-horn.js` (`throat = mouth = 0,12 m²`, `L = 0,25 m`, `V_rear = 40 L`, `1 W` Thévenin, `Le = 0,8 mH`, `beranek`)
> **Atribuições físicas separadas:** em `vented`, **sem viscosidade** = default efetivo `Qp = 60` (`03b`) vs `rearVentRadiationR` pura (`planar-horn.js`); **com viscosidade** = default efetivo `Qp = 60` (`03b`) vs `rearVentRadiationR + rearVentViscousR` (`planar-horn.js`).

| Variante / Regime (`planar-horn.js` vs `03b`) | `30 Hz` | `45 Hz` | `80 Hz` | `200 Hz` | `300 Hz` | `1000 Hz` |
|---|---|---|---|---|---|---|
| **`square+sealed` (`beranek`)** | **`+0,0000 dB` / `0,000% X` / `0,000% Z`** | **`+0,0000 dB` / `0,000% X` / `0,000% Z`** | **`+0,0000 dB` / `0,000% X` / `0,000% Z`** | **`+0,0000 dB` / `0,000% X` / `0,000% Z`** | **`+0,0000 dB` / `0,000% X` / `0,000% Z`** | **`+0,0000 dB` / `0,000% X` / `0,000% Z`** |
| **`square+vented` (`visc=false`, `Fb=48,35 Hz`)** | `+0,0930 dB` / `+0,571% X` / `+0,323% Z` | **`+0,2960 dB` / `-1,611% X` / `-2,498% Z`** | `+0,0039 dB` / `+0,020% X` / `-0,005% Z` | `-0,0017 dB` / `-0,001% X` / `0,000% Z` | `-0,0023 dB` / `0,000% X` / `0,000% Z` | `+0,0017 dB` / `0,000% X` / `0,000% Z` |
| **`square+vented` (`visc=true`, `Fb=48,35 Hz`)** | `+0,0575 dB` / `+0,355% X` / `+0,202% Z` | **`+0,1363 dB` / `-0,750% X` / `-1,158% Z`** | `-0,0040 dB` / `-0,020% X` / `+0,004% Z` | `-0,0021 dB` / `-0,001% X` / `+0,001% Z` | `-0,0025 dB` / `0,000% X` / `0,000% Z` | `+0,0018 dB` / `0,000% X` / `0,000% Z` |
| **`triangle+vented` (`visc=false`, `Fb=48,35 Hz`)** | `+0,1041 dB` / `+0,588% X` / `+0,365% Z` | **`+0,3404 dB` / `-3,222% X` / `-2,697% Z`** | `+0,0025 dB` / `+0,007% X` / `-0,001% Z` | `-0,0167 dB` / `+0,014% X` / `+0,002% Z` | `-0,0192 dB` / `-0,012% X` / `0,000% Z` | `-0,0127 dB` / `-0,001% X` / `0,000% Z` |

- **Anexo de sensibilidade e radiação (`PLANAR-SENSITIVITY.md` / `PLANAR-RADIATION.md`):** `Qp` em `[10, 60]` desloca forma `<= 1,167 dB` (pico `<= 0,019 dB`); `Qt` `20 ↔ 24` desloca `<= 0,124 dB`; `Beranek` vs `exact` diverge `-1,29 dB @ 200 Hz`, `-1,89 dB @ 300 Hz`, `-2,14 dB @ 241 Hz` (ref.) e até **`-3,30 dB @ 334 Hz`** (`triangle + sealed`).

---

## 3. Catálogo de Defeitos Críticos Auditados (`PLN-CRIT-01..11`, base `c31221f`)

| ID | Localização exata (`c31221f`) | Natureza e evidência medida | Linha de correção |
|---|---|---|---|
| **`PLN-CRIT-01`** | `03b:454, 643`; `03c:180, 850–851, 922, 1663, 1964`; `09:185` | **Divergência Pico vs RMS:** `airVel = maxUp / Sp` grava **PICO** (`+41,4%`) no KPI, barra de status e `meta.airVel`, enquanto `G9_PortAirVel` (`03c:1663`) usa RMS. | `v1.5` |
| **`PLN-CRIT-02`** | `05b:51, 912`; `01:359` | **`CAD-06` e `fPipe1` cegos para Planar:** `05b:51` exclui `'planar'` de `isVented` (logo `CAD-06` nunca roda); `01:359` exclui `'planar'` de `isVentedPipe` (`fPipe1 < 400 Hz` nunca dispara). | `v1.5` |
| **`PLN-CRIT-03`** | `03c:1079–1099, 1308, 1623–1675, 1988–1989` | **`usePathDelay` morto e `LT` bloqueada:** `pathDelayM` é publicado em `meta` mas ignorado em `1623–1675`; `Linkwitz Transform` restrita a `boxType === 'sealed'` (bloqueada em `planar sealed`). | `v1.5` |
| **`PLN-CRIT-04`** | `03a:194, 520, 546–551, 590`; `09:376, 383, 405–481, 556–572` | **Auto-Design e F6 usam `bass-reflex`:** otimizam `(Vb, Fb)` sem TMM, só dimensionam duto em `round` e F6 grava em controles genéricos sem preencher `#wlPlanarStyle`/`C4`/`ZLeg`/`RecuoG`. | `v1.5` |
| **`PLN-CRIT-05`** | `05c:288–304`; `05a:29`; `03c:645–649`; `03b:277, 786–789` | **Dessincronia de `C4` automático (Física vs CAD):** `05c` usa `bfResolvePlanarAutoC4`, enquanto `03b`/`03c` usam heurístico fixo `03b:277`. | `v1.5` |
| **`PLN-CRIT-06`** | `06b:36, 202`; `05b:880–887` | **Clamping silencioso de canal e aviso não bloqueante:** `06b:36` trunca `z0 = Math.max(t, z1 - lvMm)`; `planarG09State` checa `Lv_mm` nominal; `PLANAR_REAR_VENT_EXCESS` é apenas `warn`. | `v1.5` |
| **`PLN-CRIT-07`** | `06b:226–228`; `05c:653`; `06:450` | **Sobreposição de `t` mm em `P_PLANAR_DIV` vs BOM:** 3D usa `divLen = G + t` (invade baffle); BOM corta `h = G`; `G12` ignora `kind === 'divider'`. | `v1.5` |
| **`PLN-CRIT-08`** | `05b:889`; `03a:1077–1089`; `07a:35, 353`; `05c:1190–1192`; `07b:220` | **`planar round` 2-subs e strings erradas:** `05b:889` isenta `round` de paridade de dutos em 2 câmaras (`03a` usa `Vb` total); `07a`/`05c`/`07b` imprimem `"Chanfros 4×45° Z_leg = 0 mm"` para `round`. | `v1.5` |
| **`PLN-CRIT-09`** | `07b:152–158, 212` | **DXF 2D `triangle` 2-subs e `portOffsetMm`:** omite subdivisão `hasCenterDiv` nos chanfros; `zBaf` ignora `portOffsetMm`. | `v1.5` |
| **`PLN-CRIT-10`** | `03b:754–802`; `01:249, 664–665, 1257`; `03a:370` | **`applyPlanarTargetPeak` sem `Le`/`leExp` e vazamento de `Fb`/HPF em `sealed`:** `Ref A`, `.frd`, `ELE_NO_HPF_XMAX_RISK` e `computeOptimalHpfHz` tratam `planar sealed` como ventilada. | `v1.5` |
| **`PLN-CRIT-11`** | `planar-horn.js:169, 188, 191, 192, 448, 467`; `io.js:97–109`; `03b:479–482, 439, 462` | **Lacunas BFRD, `io.js` e constantes `20 °C`:** ignora `flare_type` (`St = sqrt(throat·mouth)`), `d_end` sobre `mouth`, `Z0` por `St`, `fRef = 1000 Hz`, `io.js` sem validação interna, `nuAir`/`thermoFactor` congelados a `20 °C`, `Qt=20/24` (D) e `Qp=60` (C) sem fonte. | `v1.5` / `v2.0` |

---

## 4. Contrato Alvo `v1.5` para Caixas Planar Horn / Euclides

### 4.1 Entradas, Validação Numérica Completa, `ql_mode` e Revisões
1. **Desacoplamento `BF-PROT-DRIVER §4.2`:** exige `driverSpecValidity === 'VALID'` no Estágio 2; sob `PARTIAL`, Estágios 4–5 retornam `UNVERIFIED`. Propagar proveniência completa e `tsAuditVerdict`.
2. **Contrato JSON-seguro de `ql_mode` / `ql_value` e `IO_INVALID` em `io.js` (requisito `v1.5` — ainda aberto em `PLN-CRIT-11`, `BF-PLN-DS-003`):**
   - *Rastreabilidade imediata (`c31221f`):* `tools/bfrd-reference/io.js:97–109` **ainda não rejeita** `V_rear <= 0`, `length <= 0`, `rear_vent.length <= 0`, `k_factor < 0` nem `Ql <= 0 / Infinity` (conforme reproduzido na Sonda 1, esses inputs escapam com `status: 'ok'`). O contrato abaixo é requisito obrigatório de correção em **`v1.5`**, não garantia do código atual.
   - `ql_mode === 'finite'` **exige** `Number.isFinite(ql_value) && ql_value > 0`; `ql_mode === 'lossless'` **exige** `ql_value === null`. Qualquer outra combinação retorna `IO_INVALID` (testes negativos: `('finite', 0)`, `('finite', -2)`, `('finite', NaN)`, `('finite', +Infinity)`, `('finite', -Infinity)`, `('finite', null)`, `('lossless', 7)`).
   - **Regra geral de finitude:** **todo** campo numérico obrigatório deve satisfazer `Number.isFinite(value)` (rejeitar explicitamente `+Infinity`, `-Infinity`, `NaN`).
   - `V_rear`, `throat_area`, `mouth_area`, `length`: finitos e `> 0`. Quando `rear_mode === 'vented'`, `rear_vent.area > 0`, `rear_vent.length > 0`, `rear_vent.k_factor >= 0` (finitos). Enums obrigatórios: `planar_style` em `{'square', 'triangle', 'round'}`, `rear_mode` em `{'vented', 'sealed'}`, `radiation_model` em `{'beranek', 'exact'}`.
3. **Referência fria `2π / 1 W / 1 m`, `projectStateRev` e 3 dimensões ortogonais:** `G4_RawAcoustic` e `SPL_Ref1W_2Pi` permanecem frias (`ΔT = 0`, `Rg = 0`, sem DSP). `alignmentRev` inclui `Vb`, `Fb`, `planarStyle`, `planarRearMode`, `planarRadiation`, `recuoG`, `C4`, `Z_leg`, `ql_mode`/`ql_value`, `portGeom`. Mapear barreiras nas 3 dimensões ortogonais (`FEASIBLE | INFEASIBLE | UNVERIFIED`, `APPROVED_FOR_BUILD | REJECTED_FOR_BUILD`, `BLOCKED | EXPORTED_APPROVED | DIAGNOSTIC_EXCEPTION_NOT_FOR_BUILD`).

### 4.2 Alinhamento Pareto por Submodo (`BF-ENGINEERING-WORKFLOW-01 §3`) e Estatuto `UNVERIFIED` para TMM
- **`planar (sealed)`:** vetor `(F3_Hz [min], passbandRipple_dB [min], groupDelayPeak_ms [min], Vb_L [min], usableSensitivity_dB [max])`; campos de duto = `null`.
- **`planar (vented)`:** vetor `(F3_Hz [min], passbandRipple_dB [min], groupDelayPeak_ms [min], Vb_L [min], portVelocityMargin_ref_pct [max], usableSensitivity_dB [max])` com barreira estritamente em **`v_rms`** sobre `B_ref,p = [min(F3_Hz, max(10 Hz, 0,5·Fb)), max(4·Fb, f_upper_passband)]`.
- **Chave canônica física verbatim (`BF-ENGINEERING-WORKFLOW-01 §3`):**
  `('planar', planarShape, rearMode, Vb_L [min], Fb_Hz_or_null [min], throatArea_cm2 [max], mouthArea_cm2 [max], hornLen_cm [min], portArea_cm2_or_null [max], portLen_cm_or_null [min])`.
- **Heurísticas Classe C** (`Strouhal < 1,0`, `f_pipe1 < 400 Hz`, `AR > 8:1`, `PLANAR_REAR_VENT_EXCESS` diagnóstico): exclusivamente **`warn`**.
- **Sem exceção `s^m` — consequência obrigatória no Pareto (`BF-PLN-RV-001`):** por não ser racional em `s` e não possuir cotas analíticas de Lipschitz `L_y`/`L_τ`, a certificação automática de extremos (`BF-WF-020-R3`) e atraso de grupo (`BF-WF-016-R6`) retorna obrigatoriamente **`UNVERIFIED` (`EXTREMUM_UNVERIFIED`)**. Conforme `BF-ENGINEERING-WORKFLOW-01 §3`, candidatos com barreiras obrigatórias `UNVERIFIED` **não podem receber `FEASIBLE`**, **não podem integrar uma fronteira Pareto aprovada** e **não geram autorização de construção**. A inclusão futura na fronteira Pareto exige certificação compatível com o Workflow — é estritamente proibido substituir `L_y`/`L_τ` silenciosamente por máximos amostrados.

### 4.3 Planos Elétricos, Aerodinâmica, HPF Tri-State, `F3_Hz` / `F3_sys` Determinísticos e `EPDR`
1. **Planos elétricos (5 planos explícitos):** Entrada do DSP, Saída do DSP (`H_HPF·H_LPF`; `LT` bloqueada em `v1.x`), Terminais do amplificador, Terminais do alto-falante (pós-cabo + Zobel), Bobina do driver (`Pe` sobre `Re(T)`).
2. **Aerodinâmica (`planar vented`):** barreira estritamente em **`v_rms`**; corrigir `PLN-CRIT-01` dividindo `maxUp` por `√2`; habilitar `CAD-06` e `fPipe1 < 400 Hz` (`PLN-CRIT-02`); rotular `v_peak = √2·v_rms`; `a_each = sqrt(Sp_each/π)` em `computePortStrouhal`.
3. **Proteção HPF tri-state (tupla completa de 14 campos):** em `planar sealed`, ancorar em `fcR` (nunca `Fb`); em `planar vented`, em `Fb`; adotar `hpfStatus` tri-state e tupla completa:
   `(excitationMode, sourceVoltageRmsV, nominalRefPowerW, sourceImpedanceOhm, activePowerAtPeakW, filterType, hpfCandidate, hpfStatus, hpfSelected, F3_sistema, xMaxPredictedMm, xMaxFreqHz, xMaxMarginPct, infeasibilityReason)`.
4. **Determinação de `F3_Hz`, `f_upper_passband` e `F3_sys` (interpolação log-linear em `ln f`, `BF-PLN-RV-002`):** sobre `G4_RawAcoustic` (`0 dB` ref.) e `G4_NormAmp` (`F3_sys`), cruzamentos em **`-3,0000 dB`** (Pareto / sistema) ou **`-3,0103 dB`** (`F3_raw`) por interpolação log-linear em `ln f`, desempate de platôs pela menor frequência. Reproduzindo literalmente `BF-ENGINEERING-WORKFLOW-01 §3`: definir **`f_upper_passband = 200 Hz`** se não houver corte superior `-3 dB` abaixo de `200 Hz`, ou **`f_upper_passband = min(200 Hz, F3_high_Hz)`** caso contrário; utilizar `f_upper_passband` como referência única em `B_usable = [F3_Hz, f_upper_passband]` e em `B_ref,p = [min(F3_Hz, max(10 Hz, 0,5·Fb)), max(4·Fb, f_upper_passband)]`. Se `F3_Hz >= f_upper_passband` ou a referência for inválida, retornar **`UNVERIFIED` / `INVALID_PASSBAND`**.
5. **`EPDR`:** `Re(Z) < 0` ➔ `FIS_PASSIVITY_VIOLATION` (`EPDR: null`); `Re(Z) === 0` ➔ `EPDR: null` + `'UNBOUNDED_REACTIVE_BOUNDARY'` / `'UNVERIFIED'`; publicar `minEpdrGlobal`, `minEpdrInBand` e `epdrUncertaintyStatus`.

---

## 5. Matriz de Persistência, CAD/PGS e Exportadores (`planar`, 10 canais)

| Canal (`c31221f`) | Obrigatórios (`v1.5`) | Opcionais `v1.5` | `N/A` (`planar`) | Regra `null` vs `0` | Round-Trip (`v1.5`) | Defeitos / Vazamentos `v1.4` |
|---|---|---|---|---|---|---|
| `currentCurves.meta` (`03c:1944–2014`) | `driverKey`, `planarStyle`, `planarRearMode`, `planarRadiation`, `Vb`, `Fb_or_null`, `fQuarterWave`, `fQuarterWaveGeo`, `fHalfWave`, `planarTunnelMm`, `ql_mode`, `ql_value`, `airVelRms_or_null`, `referencePowerMode`, `extremaStatus: 'UNVERIFIED'` | `minEpdr*`, `epdrUncertaintyStatus`, `hpfTuple`, `minStrouhal`, `planarMetrics` | `Vr`, `FbVr`, `lt*` | `null` p/ `sealed` e `lossless`; sem `Infinity` | **N/A (runtime)** | `airVel` é pico (`+41,4%`); `usePathDelay`/`pathDelayM` sem efeito na curva |
| `bassforge-project/v1` (`01:735–915`) | `wlPlanarStyle`, `wlPlanarRearMode`, `wlPlanarRadiation`, `wlPlanarRecuoG`, `wlPlanarC4`, `wlPlanarZLeg`, `planarTargetPeakHz`, `vbInput`, `fbInput`, `ql_mode`, `ql_value` | `hpf/lpf/zobel`, `amp*` | `vrInput`, `fbVrInput`, `isLtEnabled` | `Le=0`, `Vsub=0`, `ql_value=null` | **Sim (lossless)** | Completo via `PROJECT_FIELD_IDS` |
| `BFRD JSON` (`io.js:94`, fixtures) | `architecture: 'planar_horn'`, `V_rear > 0`, `throat_area > 0`, `mouth_area > 0`, `length > 0`, `planar_style`, `rear_mode`, `ql_mode`, `ql_value`, `rear_vent` (se `vented`) | `flare_type`, `radiation_model`, `viscous_losses`, `expected` (`GM-v2`) | `Fb_rear` (se `sealed`) | `lossless <=> null` | **Sim (lossless)** | `io.js:97–109` sem validação interna; sem exportador no app |
| `bassforge-buildpack/v1` (`05c:468–1105`) | `planarGeom`, `acousticChannels`, `planar_vent`, `ql_mode`, `ql_value`, `validation`, `exportAuthorization` | `hpfTuple`, `minEpdr*`, `airVelRms`, `minStrouhal` | `Vr`, `FbVr`, `lt*` | `"N/D"` p/ `null` | **Sim (lossless)** | `CAD-06` nunca roda em `planar` (`05b:51`) |
| Dossiê A4 (`07a:30–48, 291, 353, 373`) | Variante real (`square`/`triangle`/`round` × `vented`/`sealed`), `planarRadiation`, `Qt` empírico rotulado, `f_qw`/`f_hw` | `hpfTuple`, `EPDR` duplo | `lt*` | `"N/D"` p/ `null` | **Não (relatório)** | `round` imprime `"Chanfros 4×45° Z_leg = 0 mm"` (`07a:35, 353`) |
| Export `.frd` (`01:1251–1267`) | Freq., `SPL`, `Fase`, `planarStyle`, `planarRearMode`, `planarRadiation`, `Vb`, `Fb_or_null`, `QL`, `tempC` | `hpf/lpf`, `ΔT`, `nDrivers` | `Fb` se `sealed` | `"N/D"` p/ `null` | **Parcial (tabular)** | `01:1257` imprime `Fb` mesmo em `planar sealed` |
| Export `.zma` (`01:1269–1285`) | Freq., `|Z|`, `Fase`, `planarStyle`, `planarRearMode`, `Vb`, `ql_mode`, `ql_value`, `ΔT`, `Zobel`, `Le`, `leExp` | `curveSource` | `lt*` | `"N/D"` p/ `null` | **Parcial (tabular)** | Falta cabeçalho `planarStyle`/`rearMode`/`QL`/`Zobel` |
| CAD PGS, DXF 2D/3D, OBJ, `.FCMacro` (`05b`, `05c`, `06`, `06b`, `06c`, `07b`, `07c`) | `P_PLANAR_DIV`/`PLANAR_TRI`/tubo `round`, `C4` sincronizado com Física, `exportAuthorization` | `planarRadiation` | `acousticChannels` em `sealed`/`round` | `Vduto >= 0` | **Parcial (geométrico)** | `C4` dessincronizado (`PLN-CRIT-05`); clamping `06b:36`; `P_PLANAR_DIV` `G+t` (`PLN-CRIT-07`); DXF 2D `triangle` 2-subs e `portOffsetMm` (`PLN-CRIT-09`) |
| Snapshot A (`01:655–694`) | `CHART_REGISTRY` + `G4_RawAcoustic`, `G6_SPLMaxReal`, `meta` (`planarStyle`, `planarRearMode`, `Fb_or_null`) | `G3_Re/Im/PhaseDeg` | `Fb` se `sealed` | `null` preservado | **N/A (runtime)** | `01:664–665` rotula `Fb` mesmo em `planar sealed` |
| `localStorage` / Auditor `.ZMA` (`01:581–637`, `08b:767–779`) | `localStorage`: apenas prefs UI; Auditor `.ZMA`: `fbRef`/`fcRef` conforme `rearMode`, `uncertaintyStatus` | `qLMeasured` | Dados acústicos em `localStorage` | Sem `uncertaintyStatus` = `UNVERIFIED` | **N/A** | `08b:767–779` separa `isPlanarSealed`, mas falta `uncertaintyStatus` explícito |

---

## 6. Revisões Matemáticas Reservadas para `v2.0` (`GM-BFRD-01-v2`)

1. **`PAR-FOR-004`:** segmentação ABCD para `flare_type` (`conical`/`exponential`), `Z_mouth` referenciada a `S_mouth` e harmonização de `f_qw` entre `S_throat` e `S_mouth` (`PLN-CRIT-11`).
2. **Obtenção de `R-112` (Munjal) + Etapa D experimental:** validar ou recalibrar `QtWaveguide` (`20/24`, Classe D), default efetivo `Qp = 60` (Classe C) e decisão de default `beranek` vs `exact` (`PLANAR-RADIATION.md`).
3. **Unificação de perdas de duto traseiro (`Qp = 60` vs `rearVentRadiationR` / `rearVentViscousR`).**
4. **Dependência térmica de `nuAir`/`thermoFactor` com `AtmosphereState` (`03b:479–481`).**
5. **Semi-indutância `leExp` e normalização de `spl_rel_db` (`fRef = 1000 Hz`) em `planar-horn.js`.**

---

## 7. Matriz de Rastreabilidade e Cobertura no Gate (`c31221f`, `39/39 PASS`)

| ID | Requisito | Implementação (`c31221f`) | Teste real (`scripts/gate.js`) | Evidência / Escopo verificado | Estado de maturidade | Observações / Lacunas | Versão-alvo |
|---|---|---|---|---|---|---|---|
| `PLN-01` | TMM/ABCD 1D (`03b`) para 6 variantes + `Z_Le` motriz | `03b:221–818`, `03c:1623–1675` | `guardian` S16/S26/S38–42, `forensic-bfrd-parity` | Consistência interna (`square+sealed` `0,0000 dB`); passividade | `Testada` | `R-112` bloqueada; `Qt=20/24` (D), `Qp=60` (C); ressalva §1.8 | `v1.4` / `v2.0` |
| `PLN-02` | Radiação de boca (`beranek` default vs `exact` J1/H1) | `03b:320–424` | `planar-radiation` | Bessel/Struve vs oráculos `scipy.special`, envelope `-3,30 dB` | `Validada (analítica)` | `exact` é opt-in; `beranek` segue default Classe C | `v1.4` / `v2.0` |
| `PLN-03` | Sensibilidade `Qt=20/24` e `Qp` em `[10, 60]` | `03b:439, 462, 482` | `planar-sensitivity` | `Qp Δ<=1,167 dB`, `Qt Δ<=0,124 dB`, razão `17,6–72,2×` | `Testada` | Constantes semi-empíricas sem fonte primária | `v1.4` / `v2.0` |
| `PLN-04` | Satélite `planar-horn.js` (Módulo 4) e `io.js` | `planar-horn.js:1–541`, `io.js:94–109` | `bfrd-module4-bandpass-planar` | Identidades RMS/pico, passividade, `viscous_losses` | `Testada` | `io.js` sem validação interna; `flare_type` ignorado; `fRef=1000 Hz` | `v1.5` / `v2.0` |
| `PLN-05` | Fixtures `PLANAR-SQ-001`, `PLANAR-TRI-001`, `PLANAR-SEALED-001` | `engineering/bfrd/reference-projects/planar*` | `bfrd-golden-master` | `sha256` preservados | `Testada` | Declaram `conical`, mas app/satélite são prismáticos (`PAR-FOR-004`) | `v1.4` / `v2.0` |
| `PLN-06` | Velocidade (`v_rms` vs `v_peak`), `CAD-06` e `fPipe1` | `03c:180, 850–851, 1663, 1964`; `05b:51`; `01:359` | `strouhal`, `guardian` S23 | `G9` RMS | `Implementada` | `PLN-CRIT-01` (`+41,4%`), `PLN-CRIT-02` (`CAD-06`/`fPipe1` cegos) | `v1.5` |
| `PLN-07` | Auto-Design (`03a`), F6 (`09`) e `applyPlanarTargetPeak` | `03a:194, 520, 546`; `09:376–572`; `03b:754–802` | `forensic-auto-design`, `forensic-wizard-f6` | Fluxos funcionais | `Implementada` | `PLN-CRIT-04` (usa `bass-reflex`), `PLN-CRIT-10` (sem `Le`/`leExp`) | `v1.5` |
| `PLN-08` | CAD PGS (`06b`, `topologies/planar.js`), DXF/OBJ/FreeCAD | `05a`, `05b`, `05c`, `06`, `06b`, `06c`, `07b`, `07c` | `cad-matrix` (172 cenários), `forensic-cad-exporters` | Zero colisões PGS/CAD | `Validada (geométrica)` | `PLN-CRIT-05..09` (`C4`, clamping `06b:36`, `G+t`, `round`, DXF 2D) | `v1.5` |
| `PLN-09` | Rastreabilidade científica (`EQ-PLN-01..07`, `§4.8`) | `docs/SCIENCE-TRACEABILITY.md:246–259` | — | Linhas pós-WP-13 reconciliadas neste `Draft 0.1` | `Implementada` | `R-112` pendente; `Qt` Classe D, `Qp` Classe C | `v1.4` / `v2.0+` |
| `PLN-10` | Certificação de extremos `L_y`/`L_τ` no TMM | §1.6 e §4.2 deste protocolo | — | Sem cota analítica de Lipschitz derivada | `UNVERIFIED` | Retorna `UNVERIFIED` (`EXTREMUM_UNVERIFIED`) por contrato | `v1.5` / `v2.0` |

---

## 8. Rastreamento Integral dos Achados da Auditoria Adversarial (`BF-PLN-001`..`BF-PLN-015`)

| ID | Síntese do Achado Preventivo (incorporado já no `Draft 0.1`) | Seção | Disposição |
|---|---|---|---|
| `BF-PLN-001` | Cláusula de bloqueio de promoção (`R-112` Munjal + Etapa D): proibido afirmar Classe A ou validação física | `§1.2`, `§7` | Incorporado no `Draft 0.1` |
| `BF-PLN-002` | Separação explícita das 6 variantes (`square`/`triangle`/`round` × `vented`/`sealed`) e contratos de acoplamento distintos | `§1.1`, `§4.2` | Incorporado no `Draft 0.1` |
| `BF-PLN-003` | `Qt = 20/24` (Classe D) e default efetivo `Qp = 60` (`Math.max(10.0, p.Qp || 60.0)`, Classe C) declarados como semi-empíricos | `§1.3`, `§2.1`, `§6`, `SCIENCE-TRACEABILITY.md §4.8` | Incorporado no `Draft 0.1` |
| `BF-PLN-004` | `beranek` (default Classe C) vs `exact` (opt-in Classe B, até `-3,30 dB @ 334 Hz`) | `§1.4`, `§2.3`, `§7` (`PLN-02`) | Incorporado no `Draft 0.1` |
| `BF-PLN-005` | Lacuna `flare_type: "conical"` vs guia prismático (`PAR-FOR-004`) e `d_end` sobre `mouth` vs `S_throat` | `§1.5`, `§2.2`, `§3` (`PLN-CRIT-11`), `§6` | Incorporado no `Draft 0.1` |
| `BF-PLN-006` | Distinção rigorosa de `L_y`/`L_τ` (cotas de Lipschitz) vs `Lt_m`: ausência no TMM implica `UNVERIFIED` (`EXTREMUM_UNVERIFIED`) sem exceção `s^m` | `§1.6`, `§4.2`, `§7` (`PLN-10`) | Incorporado no `Draft 0.1` |
| `BF-PLN-007` | Ressalva formal de `BF-MASTER §15 M-07` (`03b:221–818`, não `427–917`) | `§1.8`, `§7` | Incorporado no `Draft 0.1` |
| `BF-PLN-008` | Sonda `io.js` + regra geral `Number.isFinite(value)` e combinações exatas de `ql_mode`/`ql_value` | `§2.3`, `§4.1` item 2 | Incorporado no `Draft 0.1` |
| `BF-PLN-009` | Sonda de paridade `03b` vs `planar-horn.js` (`square+sealed` `0,0000 dB`, `vented` separado com/sem viscosidade) | `§2.3` | Incorporado no `Draft 0.1` |
| `BF-PLN-010` | `PLN-CRIT-01..04`: `airVel` pico, `CAD-06`/`fPipe1` cegos, `usePathDelay` morto, `LT` bloqueada, Auto-Design/F6 `bass-reflex` | `§3`, `§4.3` | Incorporado no `Draft 0.1` |
| `BF-PLN-011` | `PLN-CRIT-05..10`: `C4` dessincronizado, clamping `06b:36`, `P_PLANAR_DIV` `G+t`, `round` strings, DXF 2D 2-subs, `Fb` em `sealed` | `§3`, `§5` | Incorporado no `Draft 0.1` |
| `BF-PLN-012` | Pareto por submodo (`sealed` vs `vented`) e chave canônica verbatim de `BF-ENGINEERING-WORKFLOW-01 §3` | `§4.2` | Incorporado no `Draft 0.1` |
| `BF-PLN-013` | `F3_Hz`/`F3_sys` com interpolação log-linear em `ln f`, desempate pela menor frequência e tupla HPF de 14 campos | `§4.3` itens 3 e 4 | Incorporado no `Draft 0.1` |
| `BF-PLN-014` | Reconciliação de números de linha pós-WP-13 em `docs/SCIENCE-TRACEABILITY.md §4.8` (`EQ-PLN-01..07`) | `§3`, `§7` (`PLN-09`) | Incorporado no `Draft 0.1` |
| `BF-PLN-015` | Higiene de IP e compatibilidade de renderização na revisão externa (notação ASCII para pertinência) | Todo o documento | Incorporado no `Draft 0.1` |
| `BF-PLN-RV-001` | Explicitar que sem `L_y`/`L_τ` o alinhamento Planar não recebe `FEASIBLE`, não integra fronteira Pareto aprovada e permanece `UNVERIFIED` sem autorização de construção | `§1.6`, `§4.2`, `§7` (`PLN-10`) | Corrigido no `Draft 0.2` |
| `BF-PLN-RV-002` | Reproduzir literalmente `f_upper_passband` de `BF-ENGINEERING-WORKFLOW-01 §3` (`200 Hz` sem corte superior `< 200 Hz`, ou `min(200 Hz, F3_high_Hz)`) em `B_usable` e `B_ref,p` | `§4.3` item 4 | Corrigido no `Draft 0.2` |
| `BF-PLN-DS-001` | Incluir cláusula de domínio de validade de onda plana 1D por `planarStyle` (revisada em `BF-PLN-RV-003`) | `§1.7` | Incorporado no `Draft 0.2/0.3` |
| `BF-PLN-DS-002` | Explicitar que em `v1.x` `Qp = 60` é *hard-default* não sobrescrevível no fluxo principal (apenas via `p.Qp` baixo nível) | `§1.3` | Incorporado no `Draft 0.2` |
| `BF-PLN-DS-003` | Vincular explicitamente a validação de `io.js` ao achado aberto `PLN-CRIT-11` (`c31221f`, correção alvo `v1.5`) | `§4.1` item 2 | Incorporado no `Draft 0.2` |
| `BF-PLN-RV-003` | Restringir `ka < 1,841` a `round` (com raio `a` explícito), definir `f_c,1 = c/(2·max(W,H))` para `square`, e `UNVERIFIED` para `triangle` sem autovalor disponível | `§1.7` | Corrigido no `Draft 0.3` |
