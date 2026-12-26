# BF-PROT-GRAPHS — Protocolo Oficial de Gráficos, Séries e Proveniência Visual

- **Documento:** `BF-PROT-GRAPHS`
- **Estado:** `Draft 0.1 — Em revisão cruzada (Etapa 7)`
- **Autoridades superiores:**
  - `BF-MASTER v1.0` ([docs/BF-MASTER.md](./BF-MASTER.md), homologado no commit `70d189a`)
  - `BF-ENGINEERING-WORKFLOW-01` ([docs/BF-ENGINEERING-WORKFLOW-01.md](./BF-ENGINEERING-WORKFLOW-01.md), homologado no commit `bb120c8`)
  - `BF-PROT-DRIVER v1.0` (`7527ac1`), `BF-PROT-SEALED v1.0` (`3f8c9cb`), `BF-PROT-BASSREFLEX v1.0` (`07e2d43`), `BF-PROT-BP4 v1.0` (`404f1c2`), `BF-PROT-BP6 v1.0` (`e458087`), `BF-PROT-PLANAR v1.0` (`ecf8afb`), `BF-PROT-FREEAIR v1.0` (`a284b3e`)
  - `BF-PROT-ALIGNMENT v1.0` ([docs/BF-PROT-ALIGNMENT.md](./BF-PROT-ALIGNMENT.md), homologado no commit `a42a6d4`)
- **Commit base de código auditado:** `c31221f` (`main`, BassForge SUITE `v1.4.0`; `landing-v2.html` untracked)
- **Evidência do gate em `c31221f`:** `39/39 PASS` (`node scripts/gate.js`), incluindo `forensic-charts-canvas` (`CHT-FOR-001..009`), `forensic-lote4-physics-charts`, `guardian` e `cad-matrix`

---

## 1. Objetivo, Escopo e Princípio de Somente Leitura

Este protocolo governa a **camada de apresentação de curvas** do BassForge SUITE: catálogo de séries, rótulos, escalas, overlays, interação, comparação A/B, exportação (PNG, Dossiê A4, `.frd`, `.zma`) e proveniência visual. É a **Etapa 7 (`BF-MASTER §14.2`)**, último protocolo da série.

1. **Camada estritamente somente leitura:** alternar ambiente (`architectural` | `automotive`), banda (`fMin`/`fMax`), `Log Y`, `showAmpPhase`, overlays ou Snapshot A/B **nunca** altera o Physics Core, `currentCurves.G4_RawAcoustic` nem `spl_1w` (`BF-ENGINEERING-WORKFLOW-01 §2`, `BF-MASTER M-10`).
2. **Distinção obrigatória entre grandezas:** `G4_RawAcoustic` é amplitude **normalizada** (`0 dB` de referência), nunca SPL absoluto `1 W / 1 m` (`spl_1w`). `G6_SPLThermic` (teto térmico `Pe`) e `G6_SPLMaxReal` (mínimo entre `Pe` e `Xmax`) são séries distintas.
3. **Heurísticas não são medições:** curvas `modeled` (`G5`, `G7`, `G14`, `G15`) são Classe C/D (`SCIENCE-TRACEABILITY.md §4.7`, `EQ-SYS-06`) e devem ser rotuladas como tais.

### 1.1 Catálogo Canônico de Séries (`c31221f`)

`CHARTS_INFO` (`01:106–126`) define `G1..G13`; `G14` e `G15` existem somente como slots de sala (`SLOT_ROOM_GAIN`, `SLOT_SPL_ROOM`, `01:128+`) e chaves de `currentCurves` (`03c:1941–1942`).

| ID | Chave em `currentCurves` | Grandeza (unidade) | Escala | Origem |
|---|---|---|---|---|
| `G1` | `G1_MaxPower` | Potência máxima (W) | linear | `calculated` |
| `G2` | `G2_VentSPL` (`_VF`/`_VR` em `bp6`) | SPL do duto (dB-SPL) | dB | `calculated` |
| `G3` | `G3_FreeAirZ` (+ `G3_PhaseDeg`) | Impedância ar livre (Ω) | linear / `Log Y` opcional | `calculated` |
| `G4` | `G4_NormAmp` (+ `G4_RawAcoustic`) | Amplitude normalizada (dB) | dB; fase `G12_Phase` opcional | `calculated` |
| `G5` | `G5_SPLinCar` | SPL em cabine (dB-SPL) | dB | `modeled` (heurística `F100 = c/L`) |
| `G6` | `G6_SPLThermic` / `G6_SPLMaxReal` | SPL térmico / máximo real (dB-SPL) | dB | `calculated` |
| `G7` | `G7_CabinGain` | `G4 + T_cabin` (dB) | dB | `modeled` |
| `G8` | `G8_ConeExcursion` | Excursão de pico (mm) | linear | `calculated` |
| `G9` | `G9_PortAirVel` (`_VF`/`_VR` em `bp6`) | Velocidade do ar no duto (m/s) | linear | `calculated` |
| `G10` | `G10_ConeSPL` | SPL do cone (dB-SPL) | dB | `calculated` |
| `G11` | `G11_InBoxZ` (+ `G11_PhaseDeg`) | Impedância em caixa (Ω) | linear / `Log Y` opcional | `calculated` |
| `G12` | `G12_Phase` | Fase acústica (graus) | fase `±180°` | `calculated` |
| `G13` | `G13_GroupDelay` | Atraso de grupo (ms) | linear | `calculated` |
| `G14` | `G14_RoomGain` | Ganho de sala (dB) | dB | `modeled` ou `imported` |
| `G15` | `G15_SPLinRoom` | SPL em sala (dB-SPL) | dB | `modeled` ou `imported` |

A numeração da grade (`#1..#12`, `ENV_PROFILES.order`, `01:167+`) é **posição de slot**, distinta do ID canônico `G1..G15`.

---

## 2. Inventário Forense do Motor `v1.4` (`c31221f`)

- **`src/sim/00-constants.js:107`:** `chartOpts: { fMin: 5, fMax: 1000, autoScaleY: true, showMarkers: false, showLimits: true, showAmpPhase: false }`.
- **`src/sim/01-presets-analysis.js`:** `CHARTS_INFO` (`L106`), `CHART_REGISTRY` (`L128`), `ENV_PROFILES` (`L167`), `setAnalysisEnvironment` (`L517`), `captureSnapshotA` (`L655`), `clearSnapshotA` (`L696`), slot único `importedRoomGainProfile` (`L996`), exportação `.frd`/`.zma` (`L1137+`, cabeçalho `.frd` em `L1255`).
- **`src/sim/04-charts-canvas.js`:** `computeYAxisScale` (`L102`), `drawLogChart` (`L313`, cabeçalho de exportação `L351, L371`), `bindInteractiveChart` (`L811`), `getBp6DualPortVelSeries` (rótulo `L853`), `getExpandedOverlayConfig` (`L879`), `getDefaultPhaseOverlay` (`L977`), `drawAllCharts` (`L991`), `renderExpanded` (`L1106`), `exportExpandedPNG` (`L1187`, `exportHeaderH: 52` em `L1219`), `computeAuditRows` (`L1236`).
- **`src/sim/07a-export-dossier-json.js:408–410`:** Dossiê A4 usa `getDefaultPhaseOverlay` e `exportHeaderH: 52`.
- **`src/sim/03c-physics-solver.js`:** `G6_SPLMaxReal` (`L1767`, retorno `L1926`), `G4_RawAcoustic` (`L1923`), `G14_RoomGain`/`G15_SPLinRoom` (`L1830–1863`, `L1941–1942`).
- **Testes:** `forensic-charts-canvas` (`CHT-FOR-001..009`: Ref A/Δ em `G4+DSP` e `G6`, `exportHeaderH: 52`, wrap `±180°`, `Log Y > 200 Ω`, PNG com `logY`, Mach oculto em Planar selada, toggle `showAmpPhase` desligado por padrão sem afetar `G11`/`G3`).

### 2.1 Catálogo de Defeitos (`GRF-CRIT-01..09`, base `c31221f`)

| ID | Localização | Defeito | Sev. | Alvo |
|---|---|---|---|---|
| `GRF-CRIT-01` | `04:853` | `G4_RawAcoustic` rotulado `'Caixa Pura (sem DSP, 1W)'`, misturando amplitude normalizada com referência `1 W` (`spl_1w`). | P1 | `v1.5` |
| `GRF-CRIT-02` | `04`, `01`, `03c:1944+` | Sem Graph Data Contract nem descritor de proveniência por curva (unidade, `referencePowerMode`, `radiationSpace`, DSP aplicado, `ΔT`, fonte ambiental, `projectStateRev`). | P1 | `v1.5` |
| `GRF-CRIT-03` | `01:167+`, `01:996` | `ENV_PROFILES` mistura perfil de apresentação com ambiente de instalação; slot único `importedRoomGainProfile` serve sala e cabine sem segregação nem registro no Dossiê A4. | P1 | `v1.5` |
| `GRF-CRIT-04` | `04:879+` | Overlays `spl_box`/`spl_car` usam `G6_SPLThermic`; o título da série (`#6 SPL Thermic`) diverge da série primária real `G6_SPLMaxReal` exibida na grade. | P2 | `v1.5` |
| `GRF-CRIT-05` | `01:655–696` | Snapshot A/B não registra nem compara contexto (`boxType`, HPF/LPF, `ΔT`, ambiente, referência de potência, revisão do projeto); `Δ(B-A)` pode comparar condições distintas sem aviso. | P2 | `v1.5` |
| `GRF-CRIT-06` | `04:1187–1230`, `07a:408+` | PNG e Dossiê omitem contexto obrigatório (`Pe`, `ΔT`, HPF/LPF, `tempC`, modelo de radiação, fonte ambiental, aviso `FREE_AIR_ISOLATION`, estado de exportação). | P1 | `v1.5` |
| `GRF-CRIT-07` | `04:1236+` | `computeAuditRows` mantém literais históricos (`42,90 Hz`, `1,46 dB`) e substitui `currentCurves` temporariamente (`try/finally`), fora da baseline `BFRD-01`. | P2 | `v1.5` |
| `GRF-CRIT-08` | `01:128+` | Nomenclatura heterogênea: IDs `G1..G13` e chaves de slot `SLOT_*` para `G14`/`G15`; títulos `#N` da grade divergem do ID canônico. | P2 | `v1.5` |
| `GRF-CRIT-09` | `01:1137–1285` | `.frd` e `.zma` omitem proveniência (`referencePowerMode`, modelo de radiação, `tempC`, `Le`/`leExp`, Zobel, DSP aplicado, fonte da curva). | P1 | `v1.5` |

---

## 3. Contrato Alvo `v1.5`

### 3.1 Graph Data Contract (por curva)
- **Campos obrigatórios** (`Number.isFinite` para numéricos; rejeitar `+Infinity`, `-Infinity`, `NaN`): `curveId`, `seriesKey`, `quantity`, `unit`, `sampleCount`, `xDomainHz` (`[fMin, fMax]`), `provenanceClass` em `{ 'calculated', 'modeled_heuristic', 'imported_unverified', 'measured_verified' }`, `dspApplied` (boolean), `projectStateRev`, `stale` (boolean).
- **Campos condicionais / `N/A` (`null` quando não aplicáveis):** `referencePowerMode` (`'thevenin_re_1w'`), `radiationSpace` (`'2pi_ground_plane'`), `thermalDeltaT_C`, `environmentModelId`, `environmentDataSource`, `hpfTuple` (`BF-PROT-ALIGNMENT §3.6`). `null` nunca é substituído por `0`.
- **Não-aplicabilidade por topologia:** séries de duto (`G2`, `G9`) são `null` em `sealed`, `planar (sealed)` e `free-air`; `bp6` publica `_VF` e `_VR`.

### 3.2 Rotulagem e Separação de Grandezas
1. `G4_RawAcoustic`: rótulo `Caixa pura (sem DSP, normalizada)`; nunca `1 W`. SPL absoluto `1 W / 1 m, 2π` pertence a `spl_1w`.
2. `G6_SPLMaxReal`: `SPL máx. real (limitado por Xmax e Pe)`; `G6_SPLThermic`: `Teto térmico (Pe)`. Overlays de `G6` devem mostrar a série real como primária e o teto térmico como referência.
3. Séries `modeled` exibem selo `heurístico`; séries importadas exibem `imported_unverified` por padrão (`BF-MASTER §7.2`).

### 3.3 Regras Determinísticas de Renderização e Interação
1. **Wrap de fase:** em `G12` e no overlay de `G4` (`±180°`), e em `G11`/`G3` (`±90°`), segmentos com salto angular maior que `180°` iniciam novo traço (`moveTo`), sem área preenchida; interpolação de cursor por ângulo (`interpolateWrappedAngleDeg`).
2. **Fase em `G4`:** `showAmpPhase = false` por padrão (`00:107`); estado sincronizado entre grade, expandido (`aria-pressed`), PNG e Dossiê; não afeta `G11`/`G3`. É preferência visual e nunca entra no estado físico.
3. **`Log Y` em impedância:** `G3` e `G11` suportam `Log Y` sem achatar picos acima de `200 Ω` (`computeYAxisScale`), propagado ao PNG.
4. **Limites por topologia:** linhas de Mach (`5%`/`7%` de `c(T)`, `BF-MASTER §10`) e Strouhal somente com duto ativo; ocultas em `sealed`, `free-air` e `planar (sealed)`; `bp6` exibe VF e VR separados.
5. **Cursor e interpolação:** interpolação em `ln f` na banda; cursor fixado fora da banda exibe `[FIXO · fora da banda]`.
6. **Snapshot A/B:** `Δ(B-A)` só é apresentado sem aviso quando o contexto de A e B coincide em `boxType`, HPF/LPF, `ΔT`, ambiente e `referencePowerMode`; caso contrário exibe selo `contexto divergente` listando os campos diferentes. O snapshot carrega `projectStateRev`.
7. **Ambiente:** `presentationProfile` (ordem e rótulos de slots) é separado de `installationEnv` (`'open_field' | 'room' | 'cabin'`). Alternar perfil visual não recalcula nem altera `currentCurves`. Perfil importado é segregado por ambiente (sala e cabine não compartilham slot) e registrado no Dossiê A4.
8. **Estado `STALE`:** série cujo `projectStateRev` difere do ativo é marcada `STALE` e bloqueia exportação para fabricação até recálculo (`BF-ENGINEERING-WORKFLOW-01 §2.1`).

### 3.4 Exportação (PNG, Dossiê A4, `.frd`, `.zma`)
- **Cabeçalho obrigatório:** driver, topologia e parâmetros de alinhamento, `tempC`, `Pe`, `ΔT`, HPF/LPF/LT ativos, `referencePowerMode`, `radiationSpace`, ambiente e fonte (`environmentDataSource`), `projectStateRev`, versão do aplicativo.
- **Aviso `FREE_AIR_ISOLATION`** em `free-air` (`BF-PROT-FREEAIR`).
- **Carimbo `DIAGNOSTIC_EXCEPTION_NOT_FOR_BUILD`** quando a autorização de exportação for diagnóstica (`BF-ENGINEERING-WORKFLOW-01 §3, Estágio 7`).
- **`.frd`/`.zma`:** campos opcionais ausentes aparecem como `N/D`, nunca `0`; `.zma` registra `Le`, `leExp`, Zobel, `tempC` e `nDrivers`.
- **Auditoria `computeAuditRows`:** deve ancorar em fixtures `BFRD-01` e não alterar `currentCurves` nem usar literais históricos como referência.

---

## 4. Matriz de Rastreabilidade (`c31221f`, Gate `39/39 PASS`)

| ID | Requisito | Implementação (`c31221f`) | Teste | Estado | Lacuna | Alvo |
|---|---|---|---|---|---|---|
| `GRF-01` | Catálogo `G1..G15` e registro | `01:106–166`, `03c:1923–1942` | `forensic-lote4-physics-charts`, `guardian` S12 | `Testada` | Nomenclatura `SLOT_*` vs `G14/G15` (`GRF-CRIT-08`) | `v1.5` |
| `GRF-02` | Rótulo de `G4_RawAcoustic` e `G6` | `04:853`, `04:879+` | `CHT-FOR-001`, `CHT-FOR-005` | `Testada` | Rótulo `1W` e overlays `G6` (`GRF-CRIT-01/04`) | `v1.5` |
| `GRF-03` | Wrap de fase, `Log Y`, PNG | `04:102, 313, 1187` | `CHT-FOR-003/004/006` | `Testada` | — | `v1.4` |
| `GRF-04` | Fase em `G4` desligada por padrão | `00:107`, `04:977`, `07a:408` | `CHT-FOR-009` | `Testada` | — | `v1.4` |
| `GRF-05` | Limites Mach por topologia | `04:313+` | `CHT-FOR-007/008` | `Testada` | Strouhal é heurístico (Classe C) | `v1.4` |
| `GRF-06` | Snapshot A/B | `01:655–696`, `04:879+` | `CHT-FOR-001/005` | `Testada` | Sem contexto/rev (`GRF-CRIT-05`) | `v1.5` |
| `GRF-07` | Ambiente `presentationProfile` vs `installationEnv` | `01:167, 517, 996` | `guardian` S12/S34, `MET-FOR-004` | `Testada` | `GRF-CRIT-03` | `v1.5` |
| `GRF-08` | Proveniência em PNG/Dossiê/`.frd`/`.zma` | `04:1187+`, `07a:408+`, `01:1137+` | `CHT-FOR-002`, `forensic-flow-to-pdf` | `Implementada` | `GRF-CRIT-02/06/09` | `v1.5` |
| `GRF-09` | Auditoria `computeAuditRows` | `04:1236+` | `guardian` S27 | `Implementada` | `GRF-CRIT-07` | `v1.5` |
