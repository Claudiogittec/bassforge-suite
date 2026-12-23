# BF-ENGINEERING-WORKFLOW-01 — Protocolo Oficial do Fluxo de Engenharia

- **Documento:** `BF-ENGINEERING-WORKFLOW-01`
- **Estado:** `Draft 0.1 — Auditoria do fluxo real em e019de5 e especificação contratual da Etapa 1`
- **Autoridade superior:** `BF-MASTER v1.0` ([docs/BF-MASTER.md](./BF-MASTER.md), homologado no commit `70d189a`)
- **Commit base de código auditado:** `e019de5` (`main`, BassForge SUITE `v1.4.0`; sem alterações em `src/`, `tests/` ou `scripts/` até `70d189a`)
- **Gate oficial:** `39 etapas` ([scripts/gate.js](../scripts/gate.js))

---

## 1. Objetivo, Escopo e Regra de Desempate

Este protocolo formaliza o fluxo ponta a ponta de projeto eletroacústico e estrutural no **BassForge SUITE**, cobrindo da seleção/validação do transdutor até o portão final de exportação (`Dossiê A4`, `.json`, `.dxf`, `.obj`, `.FCMacro`).

1. **Não duplicação:** este documento governa sequência operacional, contratos de transição, invariantes de estado e barreiras de bloqueio. Equações físicas pertencem exclusivamente ao `Physics Core` e a [docs/SCIENCE-TRACEABILITY.md](./SCIENCE-TRACEABILITY.md).
2. **Acoustic First, Protection Second:** toda simulação começa na resposta natural driver + caixa em referência `2π / 1 W / 1 m` sem DSP (`G4_RawAcoustic`). Proteção (HPF, limiter, potência) e ambiente (`sala` / `cabine`) são camadas posteriores e nunca sobrescrevem a referência pura.
3. **Barreiras Não Compensáveis:** violações de `Xmax`, velocidade crítica no duto (`> 7% Mach`), sobrecarga térmica/elétrica (`Pe`, NBR 5410, `Z_min` do amplificador) ou falhas geométricas CAD (`G01–G12` / colisões 3D) não podem ser compensadas por pontuação agregada.
4. **Separação de linhas:** cada estágio distingue explicitamente:
   - **Comportamento real `v1.4` (`e019de5`)**: o que o código executa hoje, com arquivo, função e intervalo de linhas.
   - **Lacunas reais `v1.4`**: desvios ou omissões encontrados na auditoria forense.
   - **Contrato alvo `v1.5`**: evolução contratual compatível sem alterar baselines congeladas (`GM-BFRD-01-v1` e Módulos 1–4; revisões matemáticas estruturais ficam reservadas para `v2.0` conforme `BF-MASTER §12`).

---

## 2. Pipeline de Estados e Barreiras (Estágios 1 → 7)

```text
[1. Driver Selection]
   ├─ valida faixas T/S e variantes (02-drivers-bridge.js, src/db/app.js, 08b-zma-metrology.js)
   ▼
[2. Reference Simulation (2π / 1 W / 1 m, sem DSP)]
   ├─ gera spl_1w ('thevenin_re_1w' implícito), G4_RawAcoustic e G6_SPLThermic em Pe
   ▼
[3. Acoustic Alignment]
   ├─ sintetiza Vb/Fb/Fc/Vr e dutos (03a-auto-design-ports.js, 09-shell-wizard.js)
   ▼
[4. Operational Limits]
   ├─ avalia Xpk vs Xmax, G9 (5%/7% Mach, Strouhal, fPipe1), G1/G6_SPLMaxReal, EPDR, NBR 5410
   ▼
[5. Protection Optimization (HPF Mínimo + Proteção Integral)]
   ├─ busca menor HPF admissível; alvo v1.5: hpfFeasible / INFEASIBLE + checagem conjunta Pe/duto/amp
   ▼
[6. Installation Environment]
   ├─ projeta Sala (G14/G15) ou Cabine (G5/G7) preservando G4_RawAcoustic e spl_1w imutáveis
   ▼
[7. Final Validation & Export Gate]
   └─ valida CAD PGS (G01–G12) + colisões + física + elétrica antes de Dossiê A4 / JSON / DXF / OBJ / FreeCAD
```

---

## 3. Especificação Auditada por Estágio

### Estágio 1 — Driver Selection & Loading

- **Entradas:** registro do catálogo (`drivers-catalog.json`), entrada manual/URL (`#driver=`), `localStorage` (`BASSFORGE_DRIVER_DB_V1`, `BASSFORGE_ACTIVE_DRIVER_V1`), arquivo `.json` ou extração metrológica `.ZMA` (`08b-zma-metrology.js`).
- **Implementação real `v1.4` (`e019de5`):**
  - `src/sim/02-drivers-bridge.js`: `dbDriverId()` (`L19–39`), `validateImportedDriver()` (`L41–66`), `normalizeBridgeDriver()` (`L68–85`), `applyDbDriver()` (`L175–263`), `importDriversJsonFile()` (`L265–322`), `updateSimAdvancedTelemetry()` (`L324–386`), `loadPreset()` (`L480–588`).
  - `src/db/app.js`: `CLAudioDatabaseAgent.driverKey()` (`L14–21`), `sanitize()` (`L41–81`), `validate()` (`L82–113`), `CLAudioCrossValidation.audit()` (`L201–297`), `buildSimulatorPayload()` (`L953–975`).
  - `src/sim/08b-zma-metrology.js`: `applyExtractedTsToSim()` (`L790–808`), `saveExtractedTsToDb()` (`L810–868`).
- **Invariantes verificadas:**
  - Valida faixas numéricas finitas de `Fs`, `Vas`, `Qes`, `Qms`, `Re`, `Sd`, `Pe`, `Xmax` e finitude de `Fs/Qes` e `Qts` em todos os pontos de entrada.
  - Preserva `factoryCount` e atribui `id` numérico único em `importDriversJsonFile()` e `saveExtractedTsToDb()`.
  - `CLAudioCrossValidation.audit()` confronta `Fs` com `Mms_cat` e `Bl_cat` sem tautologia.
- **Lacunas reais `v1.4`:**
  1. **Identidade `driverKey` divergente:** `dbDriverId()` (`02:19`) gera `db_<brand>_<model>...` com regex `[^a-z0-9]+`, enquanto `CLAudioDatabaseAgent.driverKey()` (`src/db/app.js:14`) não usa prefixo `db_` e substitui apenas `\s+`. Falta chave canônica unificada `manufacturer / model / variant`.
  2. **Classes `DRV-A..DRV-E` ausentes no código:** o sistema usa `origin` (`datasheet`, `measured`, `hybrid`, `synthetic_reference`, `placeholder_unverified`), sem mapear as classes `DRV-A..DRV-E` definidas em `BF-MASTER §5`.
  3. **Perda de proveniência em `saveExtractedTsToDb()` (`08b:822–840`):** não grava `origin: 'measured'`, método de extração (`test_box`/`added_mass`/`spl_1w`/`mmd`), `leExpN`, `wright`, `asymmetryPct` nem `reference_id`. Ao reabrir no DB, `sanitize()` faz fallback para `origin: 'datasheet'`.
  4. **Proveniência não hidratada no simulador:** `applyDbDriver()` (`02:175–263`) não propaga `origin`, `reference_id`, `spec_class`, `validated_domains` nem `tsLeExp` para `currentCurves.meta` ou `lastBuildPack.driver`.
  5. **Inconsistência T/S não bloqueante:** desvios `> 10%` em `CLAudioCrossValidation.audit()` exibem apenas selo visual (`INCONSISTENT`) sem bloquear carregamento ou exigir confirmação explícita.
- **Contrato alvo `v1.5`:** publicar `driverKey` único e `driverProvenanceClass` (`DRV-A..DRV-E`) do catálogo/ZMA até `currentCurves.meta` e Dossiê A4; exigir confirmação explícita ao carregar driver `INCONSISTENT` ou `DRV-E` (`placeholder_unverified`).

---

### Estágio 2 — Reference Simulation (`2π / 1 W / 1 m`, sem DSP)

- **Entradas:** parâmetros T/S hidratados, atmosfera de `getProjectAtmosphere()` (`#tempInput`), topologia e volume/sintonia correntes, potência nominal `#tsPe` (não existe `#powerInput` em `v1.4`).
- **Implementação real `v1.4` (`e019de5`):**
  - `src/sim/00-constants.js`: `BF_ATMO_REF` (`L18–26`), `speedOfSound()` (`L33–37`), `airDensity()` (`L44–48`), `splConstantFromRhoC()` (`L67–71`), `getProjectAtmosphere()` (`L79–93`), `BF_FACTORY_DEFAULTS` (`L96–121`).
  - `src/sim/03c-physics-solver.js`: `recalculate()` (`L354–1212`, gate `FIS-02` em `L506–528`, `spl_1w` e `spl_rated` em `L622–624`), `generateSimulationData()` (`L1249–2016`, gravação de `G4_raw` nos 4 ramos em `L1491–1508`, `1584–1587`, `1636–1639`, `1697–1700`, `G4_RawAcoustic` em `L1923`, `G6_SPLThermic` em `L1510, 1588, 1641, 1702`).
  - `src/sim/03b-physics-bp-planar.js`: `buildBandPassAcousticModel()` (`L18–71`), `evalBandPassFrequency()` (`L73–184`), `buildPlanarAcousticModel()` (`L427–489`), `evalPlanarFrequency()` (`L491–647`).
- **Invariantes verificadas:**
  - `FIS-02` aborta a simulação antes de `generateSimulationData()` quando qualquer entrada física é não finita ou inválida, gravando `lastInputValidationError`.
  - `spl_1w` usa $2\pi$ sr (`splConstantFromRhoC`) com convenção implícita `'thevenin_re_1w'`.
  - `G4_RawAcoustic` (`G4_raw`) subtrai `tot_db` (HPF + LPF + cabo + Linkwitz Transform) em todos os ramos do solver.
- **Lacunas reais `v1.4`:**
  1. **Metadados de referência ausentes em `currentCurves.meta`:** `'thevenin_re_1w'`, `referenceVoltageV`, `referencePowerW: 1`, `sourceImpedanceOhm: 0`, `referenceDistanceM: 1` e `radiationSpace: '2pi_ground_plane'` não são publicados explicitamente.
  2. **Rótulo ambíguo de `G4_RawAcoustic`:** `G4_raw` é amplitude normalizada (`0 dB`), não SPL absoluto `1 W / 1 m`, embora `04-charts-canvas.js:853` exiba `'Caixa Pura (sem DSP, 1W)'`.
  3. **Vazamento de `thermalDeltaT` e `usePathDelay` na referência:** quando `#thermalDeltaT > 0`, `Re` e `Qes` alteram `spl_1w` e `G4_raw` (`03c:493–496`); `usePathDelay` permanece em `G4_raw`.
  4. **Paridade `Z_Le(jω)` reservada para `v2.0` (`PAR-FOR-001`):** `03b` inclui `Z_Le(jω)` na corrente motriz (`BP4`/`BP6`/`Planar`), enquanto `03c` não o inclui em `free-air`, `sealed` e `bass-reflex` (mantido congelado em `v1.x`).
- **Contrato alvo `v1.5`:** publicar os 6 campos contratuais de referência (`BF-MASTER §4.2`) em `currentCurves.meta`; distinguir explicitamente curva normalizada pura (`0 dB`) de referência absoluta `1 W / 1 m / 2π`; garantir que referência pura fria (`ΔT = 0`, sem `pathDelay`) permaneça disponível para comparação.

---

### Estágio 3 — Acoustic Alignment

- **Entradas:** driver validado, topologia selecionada (`sealed`, `bass-reflex`, `bp4`, `bp6` paralela, `planar`), perfil (`'musical'`, `'subgrave'`, `'spl'`, nota: não existe valor `'Plano'` — `'musical'` gera sufixo `'Plano'` em `alignTag`), `QL` (default `7.0` em `BF_FACTORY_DEFAULTS.ql`).
- **Implementação real `v1.4` (`e019de5`):**
  - `src/sim/03a-auto-design-ports.js`: `computeTopologySuitability()` (`L4–40`), `chooseBestTopologyForDriver()` (`L48–57`), `synthesizeOptimalEnclosure()` (`L59–216`), `autoSizeBassReflexPort()` (`L218–367`), `runAutoDesignForCurrentState()` (`L437–598`), `autoSizeBandPassPorts()` (`L604–750`).
  - `src/sim/09-shell-wizard.js`: `selectWizardGoal()` (`L269–274`), `computeWizardPlan()` (`L276–490`), `applyWizardRecommendation()` (`L533–597`).
- **Invariantes verificadas:**
  - `QL` padrão é `7.0` no Auto-Design e no banco de fábrica (`00-constants.js:110`, `03a:63`).
  - `BP6 Série` permanece bloqueada em toda a cadeia.
  - `runAutoDesignForCurrentState()` aplica upgrade automático de duto (`round -> flared -> slot_wall`) quando `> 7% Mach`, executa `autofixWoodlockGeometry()` e, para `source === 'db'` com `PORT_DEPTH_COLLISION`, faz fallback de topologia.
- **Lacunas reais `v1.4`:**
  1. **Função de custo escalar única (sem Pareto):** `synthesizeOptimalEnclosure()` (`03a:190–200`) e Etapa 2.5 (`03a:509–515`) colapsam `F3`, ripple, `Vb` e excursão em soma ponderada com pesos fixos, retornando apenas um ponto sem fronteira de Pareto não-dominada.
  2. **Penalidades compensáveis no lugar de barreiras duras:** `Xpk > Xmax` é apenas penalizada (`over * 45`) na Etapa 2.5 de `bass-reflex` e não é checada em `synthesizeOptimalEnclosure()` (`sealed`/`bp4`/`bp6`) nem no Assistente F6 (`computeWizardPlan()`); limites de `7% Mach`, `Strouhal`, `fPipe1`, `Pe`, `EPDR` e `G01–G12` não eliminam candidatos inviáveis durante a síntese.
  3. **`QL` ignorado em selada (`PAR-FOR-005`):** ramo `sealed` de `03c:1657–1727` não consome `#qlInput` (reservado para `v2.0`).
  4. **Planar dutada otimizada como `bass-reflex`:** `synthesizeOptimalEnclosure()` não consulta o modelo TMM/ABCD (`evalPlanarFrequency`) ao escolher `Vb`/`Fb` de `planar` dutada.
  5. **Lógica duplicada no F6:** `computeWizardPlan()` (`09:395–486`) duplica dimensionamento de dutos fora de `03a`.
- **Contrato alvo `v1.5`:** estruturar seleção multiobjetivo por fronteira de Pareto sujeita a barreiras duras não compensáveis (`Xpk <= Xmax`, velocidade `<= limite`, `Pe`, `Z_min` do amplificador, CAD `G01–G12`), com retorno explícito das soluções dominantes e dos motivos de descarte.

---

### Estágio 4 — Operational Limits

- **Entradas:** curvas do solver (`G1`, `G6`, `G8`, `G9`, `Ze`, `phase`), parâmetros elétricos/cabos/amplificador (`08-electrical-dsp.js`).
- **Implementação real `v1.4` (`e019de5`):**
  - `src/sim/03c-physics-solver.js`: `computeEpdrAes()` (`L1364–1371`), passividade (`L1748–1756`), `G6_SPLMaxReal` (`L1767–1804`), Strouhal até `2000 Hz` (`L394–399, 1552, 1610, 1663`).
  - `src/sim/01-presets-analysis.js`: `evaluatePhysicalConstraints()` (`L180–427`) gerando `EXCURSION_NEAR_XMAX`/`OVER_XMAX`, `PORT_VELOCITY_NEAR_LIMIT`/`OVER_LIMIT`, `PORT_ORGAN_PIPE_RESONANCE`, `PORT_SLOT_AR_HIGH`, `PORT_STROUHAL_VORTEX`, `POWER_MECH_LIMITED`, `ELE_EPDR_SOA_STRESS`, `FIS_PASSIVITY_VIOLATION`, `DSP_HPF_GE_LPF`.
  - `src/sim/08-electrical-dsp.js`: `computeNormativeAmpacityA()` (`L4–17`, ABNT NBR 5410 Tab. 36 B1), `updateElectrical()` (`L25–359`, grava `lastElectricalAudit` em `L318–321`).
- **Invariantes verificadas:**
  - `G6_SPLMaxReal` não faz dupla contagem de `Z(f)` no pico quando `#simApplyAmpLimits` está ativo.
  - `5% Mach` (aviso amarelo) e `7% Mach` (crítico vermelho) aplicados uniformemente em `G9`; `PORT_AIR_VELOCITY_CRITICAL` exige confirmação explícita em `checkCadExportGate()`.
- **Lacunas reais `v1.4`:**
  1. **`lastElectricalAudit` desconectado do fluxo e dos exportadores:** alertas elétricos críticos (`ELE_IMPEDANCE_TOO_LOW`, `ELE_CABLE_AMPACITY`, `ELE_VOLTAGE_DROP_CRITICAL`, `ELE_AMP_OVERPOWER`, `ELE_COIL_OVERTEMP`) não bloqueiam nem exigem confirmação em nenhum estágio ou exportação.
  2. **Impedância mínima do amplificador fixa (`0,5 Ω`):** `08:101` fixa `zTotal < 0.5 Ω` sem campo configurável para a impedância mínima declarada do amplificador (`1 Ω`, `2 Ω`, `4 Ω bridge`, etc.) nem verificação automática de `EPDR_min` contra esse limite.
  3. **Modelo térmico desconectado:** `#thermalDeltaT` (`03c:493`) é estritamente manual; `estCoilC` (`08:292`) só é calculado se `#elMeasV > 0` e não realimenta `#thermalDeltaT`.
  4. **Violações físicas críticas apenas visuais:** `EXCURSION_OVER_XMAX` (`critical`), `DSP_HPF_GE_LPF` (`critical`) e `FIS_PASSIVITY_VIOLATION` (`critical`) apenas geram badges nos gráficos (`04:1103`) e texto na Seção 8 do Dossiê A4, sem bloquear relatório/exportação nem exigir override documentado.
  5. **Premissa senoidal implícita:** $x_{\mathrm{peak}} = \sqrt{2}\,x_{\mathrm{rms}}$ não declara domínio senoidal permanente em `meta`.
- **Contrato alvo `v1.5`:** conectar `lastElectricalAudit` e `evaluatePhysicalConstraints` ao gate de validação (Seção 5); expor `ampMinImpedanceOhm` configurável; declarar `waveformDomain: 'steady_state_sinusoidal'` quando usado $\sqrt{2}$.

---

### Estágio 5 — Protection Optimization (HPF Mínimo e Proteção Integral)

- **Entradas:** `currentCurves.G8_ConeExcursion`, `boxType`, `Fb`/`FbVr`/`Fc`, `Xmax_mm`, filtro ativo (`activeHpfType`, padrão `LR24`).
- **Implementação real `v1.4` (`e019de5`):**
  - `src/sim/03a-auto-design-ports.js`: `computeOptimalHpfHz()` (`L369–435`), Etapa 2.5 (`L485–534`), aplicação em `runAutoDesignForCurrentState()` (`L558–576`).
  - `src/sim/09-shell-wizard.js`: `applyWizardRecommendation()` (`L578–587`).
  - `src/sim/03c-physics-solver.js`: aplicação de HPF/LPF/LT/cabo em `tot_lin`/`tot_db`/`tot_phi` (`L1398–1736`) e teto estático `G6_SPLMaxReal` (`L1769–1803`).
  - `src/sim/08-electrical-dsp.js`: `elLimProfile` calcula apenas tempos sugestivos `Attack`/`Release` em ms (`L297–301`), sem efeito nas curvas.
- **Comportamento exato atual (`computeOptimalHpfHz`, `03a:369–435`):**
  1. Se `currentCurves` ou `G8_ConeExcursion` faltar (ou `Xmax_mm <= 0`), retorna `{ hpfHz: fallback, needed: false, xSubPeak: 0, xNotch: 0, xPassPeak: 0 }` sem sinalizar ausência de verificação (`UNVERIFIED`).
  2. Remove o HPF ativo para obter `rawG8`; define `subCeiling = min(0.92·Xmax, max(0.55·Xmax, 0.88·xPassPeak))` em ventiladas e `0.92·Xmax` em selada/`free-air`.
  3. Busca discreta `1 Hz` de `fTry = 16 Hz` até `fHiSearch` (`min(85, ...)` convencional ou `min(120, ...)` em `free-air`), avaliando pico em `[10 Hz, fSubHi]`.
  4. **Falha silenciosa (`03a:434`):** se nenhum `fTry <= fHiSearch` satisfizer `peak <= subCeiling`, retorna `{ hpfHz: fHiSearch, needed: true, xSubPeak: subCeiling, ... }`, declarando falsamente `xSubPeak: subCeiling` mesmo com violação residual.
  5. **Exclusão de `sealed`:** `03a:561` e `09:582` nunca ativam o HPF em `boxType === 'sealed'` mesmo quando `hpfPlan.needed === true`.
  6. **Desconexão de `Pe`, duto e amplificador:** `peLimitMech` (`03a:565–576`) é apenas texto informativo; a busca de HPF não verifica `G9` (`7% Mach`), `Pe`, `Z_min` nem `EPDR`.
- **Contrato alvo `v1.5` (obrigatório conforme `BF-MASTER §8.5`):**
  - **Definição de "menor HPF":** menor frequência nominal `hpfSelected` para um **tipo e ordem de filtro fixos**, dentro de `[fMinSearch, fMaxSearch]` sob condições declaradas de excitação/potência (`inputPowerMode`, `referenceVoltageV` ou `appliedPowerW`).
  - **Campos e estados obrigatórios:** separar `hpfCandidate`, `hpfFeasible` (`boolean`) e `hpfSelected`. Quando não houver solução válida no domínio ou faltarem curvas válidas, retornar estado explícito **`INFEASIBLE`** ou **`UNVERIFIED`** com `infeasibilityReason` (proibido retornar `fHiSearch` como proteção válida).
  - **Tupla de compromisso operacional:** `(inputPowerMode, appliedPowerW, filterType, hpfSelected, hpfFeasible, F3_sistema, xMaxPredictedMm, xMaxFreqHz, xMaxMarginPct, infeasibilityReason)`.
  - **Regra de proteção integral:** o estágio nunca pode declarar o sistema `"protegido"` apenas por atender `Xmax`; a declaração exige aprovação conjunta de `Pe` térmico, limites do amplificador (`P_amp`, `Z_min`, `EPDR`) e velocidade no duto (`5%/7% Mach`).

---

### Estágio 6 — Installation Environment

- **Entradas:** seletor de ambiente (`#roomControls` / `#rowCabinLen`), comprimento da cabine (`#cabinLenInput`), dimensões `L×W×H` e `RT60` da sala, ou perfil importado (`.frd`/`.txt`/`.csv`).
- **Implementação real `v1.4` (`e019de5`):**
  - `src/sim/01-presets-analysis.js`: `ENV_PROFILES` (`L167–178`), `getAnalysisEnv()` / `getAnalysisProfile()` (`L202–208`), `setAnalysisEnvironment()` (`L515–534`), `parseRoomGainProfile()` (`L1113–1144`), `interpolateRoomGainDb()` (`L1146–1163`), `importRoomGainFile()` (`L1184–1206`).
  - `src/sim/03c-physics-solver.js`: `t_cabin_db` (`L1407–1409`), `G5_SPLinCar` / `G7_CabinGain` (`L1458–1462, 1600–1604, 1649–1653, 1693–1697`), `G14_RoomGain` / `G15_SPLinRoom` (`L1805–1868`), `hasImportedRoomGain` (`L1977`).
  - `src/sim/04-charts-canvas.js`: `drawAllCharts()` (`L1007–1111`).
- **Invariantes verificadas:**
  - `setAnalysisEnvironment()` alterna `analysisEnv` (`'automotive' | 'architectural'`), reconstrói a grade e redesenha gráficos **sem chamar `recalculate()`** e **sem alterar `G1..G4`, `G6`, `G8..G13` nem `spl_1w` em `2π`**.
  - `parseRoomGainProfile()` valida unidade (`Hz`/`kHz`), filtra faixa válida, ordena e deduplica frequências.
- **Lacunas reais `v1.4`:**
  1. **Nomenclatura real vs `BF-MASTER §7.2`:** o código usa `analysisEnv` (não existe `presentationProfile` em `src/`), misturando seleção visual de grade com cenário físico (`room` vs `cabin`).
  2. **Proveniência insuficiente no perfil importado:** armazena apenas `importedRoomGainProfile` (`[{freq, db}]`), `importedRoomGainName` (truncado em 28 caracteres) e `hasImportedRoomGain: boolean`. Faltam `environmentModelId`, `environmentModelVersion`, `environmentDataSource` (`analytical` | `heuristic` | `imported_measured` | `imported_unverified`), checksum e condições da medição.
  3. **Slot único compartilhado:** `importedRoomGainProfile` sobrescreve simultaneamente `t_cabin_db` (automotivo) e `G14_RoomGain` (sala).
  4. **Omissão no Dossiê A4:** `buildPackHtmlString()` (`07a:18–20`) exibe `envNote` fixo do modelo paramétrico mesmo quando `hasImportedRoomGain === true`.
- **Contrato alvo `v1.5`:** separar `presentationProfile` (UI) de `installationEnv` (`'open_field' | 'room' | 'cabin'`); anexar descritor de proveniência por curva (`BF-MASTER §7.2`, classificando arquivo importado como `'imported_unverified'` até declaração explícita); segregar perfil importado por ambiente e registrá-lo no Dossiê A4.

---

### Estágio 7 — Final Validation & Export Gate

- **Entradas:** `lastBuildPack` (PGS `G01–G12`, `05b-cad-validator.js`, `06d-cad-collider.js`), `currentCurves` (`evaluatePhysicalConstraints`), `lastElectricalAudit` (`08-electrical-dsp.js`).
- **Implementação real `v1.4` (`e019de5`):**
  - `src/sim/05b-cad-validator.js`: `validateBuildGeometry()` (`L35–969`, `CAD-06` em `L926–958`).
  - `src/sim/05c-cad-routing-bom.js`: `updateWoodlock()` (`L224–1336`), propagação PGS (`L1188–1242`), desabilitação de botões (`L1277–1335`).
  - `src/sim/06-cad-pgs-3d.js`: `validatePgsGeometry()` (`L367–454`, checks `G01–G12`), `detectPgs3dCollisions()` (`L97–365`).
  - `src/sim/06d-cad-collider.js`: `bfDetectSmart3dCollisions()` (`L31–263`).
  - `src/sim/07a-export-dossier-json.js`: `buildPackHtmlString()` (`L7–405`), `printBuildPackA4()` (`L456–495`), `checkCadExportGate()` (`L498–517`), `exportBuildPackHtml()` (`L519–539`), `exportBuildPackJson()` (`L541–555`).
  - `src/sim/07b-export-dxf-obj.js`: `exportBuildPackDxf()`, `exportBuildPackDxf3d()`, `exportBuildPackObj()`.
  - `src/sim/07c-export-freecad.js`: `exportBuildPackFreeCadMacro()`.
- **Comportamento exato do Gate atual (`v1.4`):**
  - **Bloqueio duro:** apenas `lastBuildPack.validation.valid === false` (erros geométricos `critical` + PGS `G04`, `G08`, `G09` + colisões críticas `06d`) desabilita os botões e aborta os 7 exportadores de pacote/CAD via `checkCadExportGate()`.
  - **Confirmação com override (`confirm`):** exclusivamente `PORT_AIR_VELOCITY_CRITICAL` (`> 7% Mach` / `CAD-06`).
  - **Sem bloqueio (exportam livremente):**
    1. Violações físicas `critical` (`EXCURSION_OVER_XMAX`, `DSP_HPF_GE_LPF`, `FIS_PASSIVITY_VIOLATION`): aparecem na Seção 8 do Dossiê A4, mas não bloqueiam A4, `.json`, `.dxf`, `.obj` nem `.FCMacro`.
    2. Violações elétricas `critical` (`lastElectricalAudit`: `Z < 0.5 Ω`, NBR 5410, queda DC `> 5%`, `P_amp > 2·Pe`, bobina `> 250 °C`): `07a` faz apenas scraping de DOM para a Seção 7/8 do A4; `.json`, `.dxf`, `.obj` e `.FCMacro` ignoram completamente `lastElectricalAudit`.
    3. **Checks PGS `G01–G03`, `G05–G07`, `G10–G12`:** em `05c:1207–1242`, apenas `G04`, `G08` e `G09` invalidam `lastBuildPack.validation.valid`. Falhas nos outros 9 checks PGS não bloqueiam `checkCadExportGate()`.
    4. Exportadores auxiliares (`exportProjectJson`, `exportFrdFile`, `exportZmaFile`, `exportExpandedPNG`) exportam sem marcação de violações ativas.
- **Contrato alvo `v1.5`:**
  - Propagar **todos** os checks críticos de `G01–G12` para `lastBuildPack.validation.valid`.
  - Unificar o `Final Validation Gate` com 3 níveis claros: (a) **Bloqueio duro** (`GEOMETRY_CRITICAL`, qualquer `G01–G12` crítico, `FIS-02`, `DSP_HPF_GE_LPF`, `FIS_PASSIVITY_VIOLATION`); (b) **Bloqueio com termo de risco explícito / override auditável** (`EXCURSION_OVER_XMAX`, `> 7% Mach`, `ELE_CABLE_AMPACITY`, `ELE_IMPEDANCE_TOO_LOW`, `ELE_AMP_OVERPOWER`, `ELE_COIL_OVERTEMP`); (c) **Aviso informativo** (`warn`).
  - Gravar o resumo de conformidade (`acoustics.constraints`, `electricalAudit`, `pgsChecks`, `importedEnvironment`) em todos os pacotes estruturados (`.json`, Dossiê A4, `.FCMacro`).

---

## 4. Matriz de Rastreabilidade e Lacunas do Fluxo (`e019de5`)

> Estados da coluna `Estado de maturidade` seguem estritamente `BF-MASTER §6`: `Implementada`, `Testada`, `Validada (analítica|geométrica|experimental)`, `Homologada`.

| ID | Estágio / Requisito | Implementação (`e019de5`) | Teste real (`scripts/gate.js`) | Evidência / Escopo verificado | Estado de maturidade | Observações / Lacunas | Versão-alvo |
|---|---|---|---|---|---|---|---|
| `WF-01` | E1: Validação T/S e preservação de variantes/catálogo | `02-drivers-bridge.js`, `src/db/app.js`, `08b-zma-metrology.js` | `bfrd-catalog`, `forensic-lote2-drivers-db`, `forensic-db-cadastro`, `forensic-sim-driver-load` | Regras T/S, preservação `factoryCount`, separação por `znom`/`reference_id` | `Testada` | Falta `driverKey` único, classes `DRV-A..DRV-E` e proveniência em `saveExtractedTsToDb()` | `v1.5` |
| `WF-02` | E2: Referência `2π / 1 W / 1 m` e preservação de `G4_RawAcoustic` | `00-constants.js`, `03c-physics-solver.js:622-624,1923` | `constants`, `forensic-charts-canvas`, `guardian` S4/S27 | `K_SPL`, `c(T)` (`EQ-ATM-04`, fonte B), `G4_raw` subtraindo `tot_db` nos 4 ramos | `Testada` | Falta `referencePowerMode`/`thevenin_re_1w` explícito em `meta`; `ρ(T)` ar seco simplificado; `thermalDeltaT`/`pathDelay` vazam | `v1.5` |
| `WF-03` | E3: Síntese de alinhamento e dimensionamento de dutos | `03a-auto-design-ports.js`, `09-shell-wizard.js` | `forensic-auto-design`, `forensic-wizard-f6`, `guardian` S24 | `QL=7` default, upgrade `round->flared->slot`, `BP6 Série` bloqueada | `Testada` | Custo escalar único sem Pareto; sem barreiras duras; `QL` ausente em selada (`v2.0`) | `v1.5` (`v2.0` `QL`) |
| `WF-04` | E4: Limites operacionais (`Xmax`, `5%/7% Mach`, `G6_SPLMaxReal`) | `03c:1767-1804`, `01:180-427` | `forensic-electrical-dsp` (`ELE-FOR-001`), `forensic-smart-collider`, `guardian` S25/S28/S37 | `G6_SPLMaxReal` sem dupla contagem de `Z(f)`, `5%/7% Mach` | `Testada` | Violações físicas `critical` (exceto `CAD-06`) não bloqueiam exportação; domínio senoidal implícito | `v1.4` / `v1.5` |
| `WF-05` | E4: Auditoria elétrica (`NBR 5410`, queda DC `2L`, `EPDR`, `Z_min`) | `08-electrical-dsp.js:4-359`, `03c:1364-1371` | `forensic-electrical-dsp` (`ELE-FOR-001..006`), `guardian` S28/S30/S34/S35 | NBR 5410 Tab. 36 B1, `2×L`, consistência EPDR (`EQ-SYS-12`, fonte B pendente) | `Testada` | `lastElectricalAudit` desconectado do gate; `0.5 Ω` hardcoded; `estCoilC` exige `#elMeasV` | `v1.5` |
| `WF-06` | E5: Otimização de HPF mínimo (`computeOptimalHpfHz`) | `03a-auto-design-ports.js:369-435,485-534` | `forensic-auto-design` (`AUTO-004`), `forensic-lote4-physics-charts`, `forensic-wizard-f6` | Busca `1 Hz`, `subCeiling`, Stage 2.5 | `Testada` | Retorna `fHiSearch` silenciosamente e `needed: false` sem curvas; pula `sealed`; ignora `Pe`/duto/amp | `v1.5` |
| `WF-07` | E6: Separação ambiente (`automotive`/`architectural`) e imutabilidade `2π` | `01:515-534`, `03c:1407-1409,1805-1868` | `guardian` S12/S34.4, `forensic-factory-defaults`, `forensic-zma-metrology` (`MET-FOR-004`), `forensic-faseB` | `setAnalysisEnvironment()` preserva `G1..G4`, `G6`, `G8..G13`; sanitização `.frd` | `Testada` | Falta `presentationProfile` vs `installationEnv`, proveniência por curva, segregação do perfil importado e nota no A4 | `v1.5` |
| `WF-08` | E7: Validação CAD PGS (`G01–G12`) e colisões 3D | `05b-cad-validator.js`, `05c`, `06-cad-pgs-3d.js`, `06d-cad-collider.js` | `cad-matrix` (172 cenários), `forensic-smart-collider`, `forensic-lote1-cad-p0`, `guardian` S13-21,S29 | `172/172` cenários sem colisão; `G04`/`G08`/`G09` bloqueiam exportação | `Validada (geométrica)` | `G01..G03`, `G05..G07`, `G10..G12` ainda não propagam bloqueio para `lastBuildPack.validation.valid` | `v1.4` / `v1.5` |
| `WF-09` | E7: Portão de exportação (`checkCadExportGate` e exportadores) | `07a-export-dossier-json.js`, `07b-export-dxf-obj.js`, `07c-export-freecad.js` | `forensic-flow-to-pdf`, `forensic-cad-exporters`, `guardian` S36/S37/S41/S42 | Bloqueio em `GEOMETRY_CRITICAL` e confirmação em `CAD-06` (`> 7% Mach`) | `Testada` | Não bloqueia por `EXCURSION_OVER_XMAX`, `DSP_HPF_GE_LPF`, `lastElectricalAudit` nem os demais 9 checks PGS | `v1.5` |

---

## 5. Ordem de Execução das Melhorias Contratuais (`v1.5`)

Após a homologação documental desta **Etapa 1 (`BF-ENGINEERING-WORKFLOW-01`)**, qualquer alteração de código será executada em etapas separadas sob `BF-MASTER`:
1. Fechar o contrato de proveniência (`driverKey`, `DRV-A..DRV-E`, `referencePowerMode` e descritor ambiental por curva).
2. Corrigir o Estágio 5 (`hpfFeasible`/`INFEASIBLE`/`UNVERIFIED`, tupla completa e checagem conjunta `Xmax` + `Pe` + amplificador + duto).
3. Unificar o `Final Validation Gate` (propagar todos os checks `G01–G12`, conectar `lastElectricalAudit` e violações físicas críticas).
4. Evoluir o Estágio 3 para seleção por fronteira de Pareto sem pontuação compensatória.
