# BF-PROT-GRAPHS — Protocolo Oficial de Gráficos, Séries e Proveniência Visual

- **Documento:** `BF-PROT-GRAPHS`
- **Estado:** `Homologado — Etapa 7 (BF-PROT-GRAPHS) concluída em 2026-12-27 (Draft 0.6 aprovado por GPT + DeepSeek e congelado como v1.0 sobre commit 9258aa1)`
- **Autoridades superiores:**
  - `BF-MASTER v1.0` ([docs/BF-MASTER.md](./BF-MASTER.md), homologado no commit `70d189a`)
  - `BF-ENGINEERING-WORKFLOW-01` ([docs/BF-ENGINEERING-WORKFLOW-01.md](./BF-ENGINEERING-WORKFLOW-01.md), homologado no commit `bb120c8`)
  - `BF-PROT-DRIVER v1.0` (`7527ac1`), `BF-PROT-SEALED v1.0` (`3f8c9cb`), `BF-PROT-BASSREFLEX v1.0` (`07e2d43`), `BF-PROT-BP4 v1.0` (`404f1c2`), `BF-PROT-BP6 v1.0` (`e458087`), `BF-PROT-PLANAR v1.0` (`ecf8afb`), `BF-PROT-FREEAIR v1.0` (`a284b3e`)
  - `BF-PROT-ALIGNMENT v1.0` ([docs/BF-PROT-ALIGNMENT.md](./BF-PROT-ALIGNMENT.md), homologado no commit `a42a6d4`)
- **Commit base de código auditado:** `c31221f` (`main`, BassForge SUITE `v1.4.0`; `landing-v2.html` untracked)
- **Evidência do gate em `c31221f`:** `39/39 PASS` (`node scripts/gate.js`), incluindo `forensic-charts-canvas` (`CHT-FOR-001..009`), `forensic-lote4-physics-charts`, `guardian` e `cad-matrix`. Essa evidência pertence à base de código `c31221f`; commits exclusivamente documentais não a reexecutam.

---

## 1. Objetivo, Escopo e Autoridade

Este protocolo governa a **camada de apresentação de curvas** do BassForge SUITE: catálogo de séries, rótulos, escalas, overlays, interação, comparação A/B, exportação (PNG, Dossiê A4, `.frd`, `.zma`) e proveniência visual. É a **Etapa 7 (`BF-MASTER §14.2`)**, último protocolo da série.

1. **Camada de apresentação, não autoridade física:** o renderer transforma e exibe dados; **nunca** recalcula respostas acústicas, corrige silenciosamente curvas nem substitui proveniência ausente por valores presumidos. Alternar ambiente, banda, `Log Y`, `showAmpPhase`, overlays ou Snapshot A/B não altera o Physics Core, `G4_RawAcoustic` nem `spl_1w` (`BF-MASTER M-10`).
2. **O renderer sinaliza, o Gate decide (`BF-GRF-RV-009`):** a autorização de exportação pertence exclusivamente ao Estágio 7 (`BF-ENGINEERING-WORKFLOW-01 §3`: `APPROVED_FOR_BUILD` | `DIAGNOSTIC_EXCEPTION_NOT_FOR_BUILD` | `BLOCKED`). O renderer identifica e comunica `STALE`, fornece metadados e impede que uma curva desatualizada seja apresentada como atual; **não cria mecanismo próprio de autorização**. Exportações consomem o resultado do Gate oficial.
3. **Heurísticas não são medições:** curvas heurísticas (`G5`, `G7`, `G14`, `G15` modeladas) são Classe C/D (`SCIENCE-TRACEABILITY.md §4.7`, `EQ-SYS-06`).

### 1.1 Identidades: `seriesId`, `slotId`, `presentationOrder` (`BF-GRF-RV-012`)
Três identificadores independentes: `seriesId` (`G1..G15`, canônico e imutável), `slotId` (posição na grade, `#1..#12`) e `presentationOrder` (ordem por perfil). Mudar o perfil visual altera apenas `slotId`/`presentationOrder`, nunca `seriesId`. Nenhuma série (inclusive `G12`) pode ser ocultada ou deslocada por efeito colateral da ordenação de slots; séries fora da grade permanecem acessíveis no modo expandido. A ordem oficial dos gráficos principais (Amplitude Normalizada, SPL Térmico, Excursão, Impedância em Caixa, Velocidade no Duto, Group Delay) é preservada.

### 1.2 Catálogo Canônico de Séries (`c31221f`)
`CHARTS_INFO` (`01:106–126`) define `G1..G13`; `G14`/`G15` existem como slots de sala (`SLOT_ROOM_GAIN`, `SLOT_SPL_ROOM`) e chaves (`03c:1941–1942`).

| ID | Chave | Grandeza | `unit` | `referenceKind` | Origem |
|---|---|---|---|---|---|
| `G1` | `G1_MaxPower` | Potência máxima | `W` | `absolute` | `calculated` |
| `G2` | `G2_VentSPL` (`_VF`/`_VR`) | SPL do duto | `dB-SPL` | `absolute_1m` | `calculated` |
| `G3` | `G3_FreeAirZ` (+ `G3_PhaseDeg`) | Impedância ar livre | `ohm` | `absolute` | `calculated` |
| `G4` | `G4_NormAmp` / `G4_RawAcoustic` | Amplitude normalizada | `dB` | `normalized_0dB` | `calculated` |
| `G5` | `G5_SPLinCar` | SPL em cabine | `dB-SPL` | `absolute_1m` + ganho heurístico | `modeled_heuristic` |
| `G6` | `G6_SPLThermic` / `G6_SPLMaxReal` | SPL térmico / máximo real | `dB-SPL` | `absolute_1m` | `calculated` |
| `G7` | `G7_CabinGain` | `G4 + T_cabin` | `dB` | `relative_coupled` | `modeled_heuristic` |
| `G8` | `G8_ConeExcursion` | Excursão de pico | `mm` | `absolute` | `calculated` |
| `G9` | `G9_PortAirVel` (`_VF`/`_VR`) | Velocidade no duto | `m/s` | `absolute` | `calculated` |
| `G10` | `G10_ConeSPL` | SPL do cone | `dB-SPL` | `absolute_1m` | `calculated` |
| `G11` | `G11_InBoxZ` (+ `G11_PhaseDeg`) | Impedância em caixa | `ohm` | `absolute` | `calculated` |
| `G12` | `G12_Phase` | Fase acústica | `deg` | `phase` | `calculated` |
| `G13` | `G13_GroupDelay` | Atraso de grupo | `ms` | `absolute` | `calculated` |
| `G14` | `G14_RoomGain` | Ganho de sala | `dB` | `relative_gain` | `modeled_*` ou `imported_*` |
| `G15` | `G15_SPLinRoom` | SPL em sala | `dB-SPL` | `absolute_1m` + ganho | `modeled_*` ou `imported_*` |

---

## 2. Inventário Forense do Motor `v1.4` (`c31221f`)

- **`00:107`:** `chartOpts: { fMin: 5, fMax: 1000, autoScaleY: true, showMarkers: false, showLimits: true, showAmpPhase: false }`.
- **`01-presets-analysis.js`:** `CHARTS_INFO` (`L106`), `CHART_REGISTRY` (`L128`), `ENV_PROFILES` (`L167`), `setAnalysisEnvironment` (`L517`), `captureSnapshotA` (`L655`), `clearSnapshotA` (`L696`), `importedRoomGainProfile` (`L996`), `.frd`/`.zma` (`L1137+`, `L1255`).
- **`04-charts-canvas.js`:** `computeYAxisScale` (`L102`), `drawLogChart` (`L313`), `bindInteractiveChart` (`L811`), rótulo `G4_RawAcoustic` (`L853`), `getExpandedOverlayConfig` (`L879`), `getDefaultPhaseOverlay` (`L977`), `drawAllCharts` (`L991`), `renderExpanded` (`L1106`), `exportExpandedPNG` (`L1187`, `exportHeaderH: 52` em `L1219`), `computeAuditRows` (`L1236`).
- **`07a:408–410`:** Dossiê A4 com `getDefaultPhaseOverlay` e `exportHeaderH: 52`.
- **`03c`:** `G6_SPLMaxReal` (`L1767`, `L1926`), `G4_RawAcoustic` (`L1923`), `G14`/`G15` (`L1830–1863`, `L1941–1942`).
- **Testes:** `CHT-FOR-001..009` (Ref A e Δ em `G4+DSP`/`G6`, `exportHeaderH: 52`, wrap `±180°`, `Log Y > 200 ohm`, PNG com `logY`, Mach oculto em Planar selada, `showAmpPhase` desligado por padrão).

### 2.1 Catálogo de Defeitos (`GRF-CRIT-01..15`)

| ID | Localização | Defeito | Sev. | Tratado em |
|---|---|---|---|---|
| `GRF-CRIT-01` | `04:853` | `G4_RawAcoustic` rotulado `'Caixa Pura (sem DSP, 1W)'` (normalizada, não SPL `1 W`). | P1 | `§3.2` |
| `GRF-CRIT-02` | `04`, `01`, `03c:1944+` | Sem Graph Data Contract nem proveniência por curva. | P1 | `§3.1` |
| `GRF-CRIT-03` | `01:167+`, `01:996` | `ENV_PROFILES` mistura apresentação e ambiente; slot único `importedRoomGainProfile` serve sala e cabine. | P1 | `§3.7` |
| `GRF-CRIT-04` | `04:879+` | Overlays `spl_box`/`spl_car` usam `G6_SPLThermic` e ignoram `G6_SPLMaxReal`. | P2 | `§3.2` |
| `GRF-CRIT-05` | `01:655–696` | Snapshot A/B sem contexto nem revisões. | P1 | `§3.5` |
| `GRF-CRIT-06` | `04:1187+`, `07a:408+` | PNG/Dossiê sem contexto obrigatório. | P1 | `§3.8` |
| `GRF-CRIT-07` | `04:1236+` | `computeAuditRows` com literais históricos e troca temporária de `currentCurves`. | P2 | `§3.8` |
| `GRF-CRIT-08` | `01:128+` | Nomenclatura `SLOT_*` vs `G14/G15`; `#N` vs `G*`. | P2 | `§1.1` |
| `GRF-CRIT-09` | `01:1137–1285` | `.frd`/`.zma` sem proveniência. | P1 | `§3.8` |
| `GRF-CRIT-10` | `G2/G5/G6/G10` vs `SLOT_SPL_ROOM` | Unidade `dB` vs `dB-SPL` inconsistente. | P1 | `§3.1` |
| `GRF-CRIT-11` | `ENV_PROFILES.order` | `G12` ausente da grade em ambos os perfis. | P2 | `§1.1` |
| `GRF-CRIT-12` | `04:879–990`, `04:drawLogChart` | Ref A descartada em overlays não-`none`; plotada por índice sem reinterpolar na grade de A. | P1 | `§3.5` |
| `GRF-CRIT-13` | `03c:1923` | `hasDspFilter` acionado por resistência de cabo sem filtros. | P1 | `§3.1` |
| `GRF-CRIT-14` | `04:93`, `04:1130` | `expandedLogY` não persistido; cursor fixado fora da banda diverge entre grade (`[FIXO · fora da banda]`) e expandido (`[FIXO]`). | P2 | `§3.6` |
| `GRF-CRIT-15` | `04:313+`, `04:1187+` | PNG com dimensões multiplicadas por `devicePixelRatio`. | P2 | `§3.8` |

---

## 3. Contrato Alvo `v1.5`

### 3.1 Graph Data Contract (`BF-GRF-RV-001`, `-002`, `-005`, `-010`, `-011`, `BF-GRF-DS-002`)
**Dados (condições de validade antes de renderizar, interpolar ou comparar):**
- `frequenciesHz` e `values` são vetores de mesmo comprimento `sampleCount >= 2`; todas as amostras satisfazem `Number.isFinite`; `frequenciesHz` é estritamente crescente, positivo e sem duplicatas. Violação rejeita a curva (`INVALID_SERIES`), sem correção silenciosa.
- `gridId` identifica a grade efetiva (`xDomainHz` informa apenas extremos). Curvas parcialmente fora do domínio exibido são recortadas sem extrapolação.
- O método de interpolação é declarado: `ln f` para magnitude em dB/linear, ângulo mais curto para fase (`interpolateWrappedAngleDeg`).

**Identidade por instância (`BF-GRF-RV-016`):** `seriesId` identifica a família semântica canônica (ex.: `G2`); `curveId` identifica **uma instância de curva** e é único e estável dentro do projeto. Uma mesma `seriesId` pode gerar várias instâncias (`_VF`/`_VR` em `bp6`, Ref A e atual B, curva calculada e importada da mesma grandeza, condições distintas). `curveId` é derivado de forma determinística de `seriesId`, variante (`_VF`/`_VR`/nenhuma), papel (`current` | `refA`), origem (`calculated` | `imported` | outra), `dependsOn` e, para dados importados ou capturados, de um identificador estável da origem dos dados (`sourceId`, ex.: identificador da origem do arquivo combinado ao hash do conteúdo, de modo que dois arquivos distintos com conteúdo idêntico não colidam quando essa distinção for relevante) e `dataRevision`; **nunca** de posição na interface ou índice de array. Duas curvas importadas distintas, portanto, não colidem, e `curveId` nunca é reutilizado para dados diferentes. `isRefA` é um atributo da instância (`curveId`), não da série.

**Identidade e unidade:** cada série declara `seriesId`, `quantity`, `unit` (`'dB'` relativo, `'dB-SPL'` absoluto, `'ohm'`, `'deg'`, `'ms'`, `'mm'`, `'m/s'`, `'W'` como valores distintos, nunca inferidos do nome) e `referenceKind` (`§1.2`). O rótulo do eixo Y deriva desses metadados.

**Proveniência:** `provenanceClass` em `{ 'calculated', 'modeled_physical', 'modeled_heuristic', 'imported_unverified', 'measured_verified' }`. `measured_verified` exige evidência associada: identificação da medição original, instrumento/calibração, método de processamento e aceitação explícita pelo usuário; carregar um arquivo com sucesso nunca promove a classe. Campos de origem: `modelId`, `modelVersion`, `dataSource`, `processingMethod`.

**Condições operacionais (campos distintos):**
- `dspApplied`: coleção `filters` com os filtros efetivamente aplicados, conforme a estrutura normativa abaixo (`filters: []` quando nenhum filtro foi aplicado; `UNKNOWN` quando o estado do DSP não puder ser determinado). **Resistência de cabo, impedância da instalação e limites de amplificador não constituem DSP** e são registrados em campos próprios (`installation`, `ampLimits`); `hasDspFilter` deriva somente de filtros efetivamente aplicados (`GRF-CRIT-13`).
- `ambientTempC` (atmosfera, `getProjectAtmosphere`) e `coilDeltaT_C` (elevação térmica manual) são campos separados.
- `referencePowerMode` (`'thevenin_re_1w'`) e demais campos de referência são **condicionais**: presentes quando aplicáveis; `NOT_APPLICABLE` quando o campo existe no contrato mas a grandeza não se aplica à curva; `UNKNOWN` quando aplicáveis e não informados; a propriedade é **omitida** do objeto somente se o campo não existir estruturalmente no contrato da curva (`BF-GRF-RV-020`). Nunca inferidos.
- `radiationModel` declara o modelo realmente usado por série, em `{ '2pi_ground_plane', '2pi_infinite_baffle', 'finite_panel', 'monopole_4pi', 'open_baffle_dipole', 'room_model', 'cabin_model', 'imported', 'not_applicable' }`; nunca é inferido da topologia ou do perfil visual.

**Revisões e `STALE` (`BF-GRF-RV-006`):** a curva carrega `dependsOn`, vetor das revisões efetivamente usadas (`driverRev`, `simRefRev`, `alignmentRev`, `limitsRev`, `protectionRev`, `envRev`, `cadRev`, conforme `BF-ENGINEERING-WORKFLOW-01 §2.1`). `STALE` é calculado comparando esse vetor com as revisões atuais; não se cria segunda autoridade de versionamento.

**Estados de valor ausente (`BF-GRF-RV-017`, normativo):**

| Estado | Representação em dados | Representação em exportação textual | Significado | Consequência |
|---|---|---|---|---|
| Valor presente | número/objeto válido | valor | dado informado e válido | usado normalmente |
| Propriedade omitida | propriedade ausente do objeto (JSON não usa `null` como estado normativo) | campo ausente | o campo não existe no contrato desta curva (ausência estrutural) | ignorado; nunca vira `0` |
| `NOT_APPLICABLE` | string `'NOT_APPLICABLE'` | `N/A` | o campo existe no contrato, mas a grandeza não se aplica à topologia/condição (ex.: `G9` em `sealed`) | exibido como `N/A`; não gera aviso |
| `UNKNOWN` | string `'UNKNOWN'` | `N/D` | aplicável, porém não informado | gera aviso de proveniência incompleta |
| `UNVERIFIED` | string `'UNVERIFIED'` | `N/V` | informado, mas não verificável ou fora do domínio certificado | curva não recebe classe `measured_verified`; gera aviso |

Os quatro estados nunca são colapsados entre si nem em `0` ou texto genérico.

**Estrutura de `dspApplied`:** coleção `filters` contendo **apenas** os filtros efetivamente aplicados, cada um com `{ kind: 'hpf' | 'lpf' | 'lt', type, order, frequencyHz }`. Ausência de filtros é `filters: []` (coleção vazia, DSP não aplicado), nunca propriedades `null` por filtro; `hasDspFilter` equivale a `filters.length > 0`. Se o estado do DSP não puder ser determinado, `dspApplied` recebe `UNKNOWN`.

**Não aplicabilidade por topologia:** `G2`/`G9` recebem `NOT_APPLICABLE` em `sealed`, `planar (sealed)` e `free-air`; `bp6` publica `_VF` e `_VR`. A propriedade omitida fica reservada à ausência estrutural do campo; `null` não é estado normativo de ausência.

### 3.2 Rotulagem e Separação de Grandezas
1. `G4_RawAcoustic`: `Caixa pura (sem DSP, normalizada)`; nunca `1 W`. SPL absoluto `1 W / 1 m, 2π` pertence a `spl_1w`.
2. `G6_SPLMaxReal` (`SPL máx. real, limitado por Xmax e Pe`) e `G6_SPLThermic` (`Teto térmico, Pe`) têm identidade e legenda próprias; overlays de `G6` exibem a série real como primária.
3. Séries heurísticas exibem selo `heurístico`; importadas, `imported_unverified` até critério de `§3.1`.

### 3.3 Renderização
1. **Wrap de fase:** saltos angulares maiores que `180°` iniciam novo traço (`moveTo`), sem área preenchida.
2. **Fase em `G4`:** `showAmpPhase = false` por padrão (`00:107`), sincronizado entre grade, expandido (`aria-pressed`), PNG e Dossiê; não afeta `G11`/`G3`.
3. **Limites por topologia:** linhas de Mach (`5%`/`7%` de `c(T)`) e Strouhal somente com duto ativo; `bp6` exibe VF e VR.
4. **Domínio do cursor (`BF-GRF-RV-014`):** a regra de cursor fixado fora da banda (`[FIXO · fora da banda]`) é única e reutilizada por grade e expandido.

### 3.4 Interação
Interpolação em `ln f` na banda; cursor fixado, teclado e `Escape` conforme `v1.4`, com a regra única de `§3.3` item 4.

### 3.5 Snapshot A/B e Comparação (`BF-GRF-RV-003`, `-004`, `-007`, `BF-GRF-DS-001`)
1. **`isRefA: boolean` é obrigatório em toda série de comparação**, inclusive em overlays; a identificação visual de Ref A é preservada em qualquer combinação de overlay (`BF-MASTER §9`).
2. **Estado de Ref A por overlay:** cada overlay declara `refAStatus` em `{ 'RENDERED', 'INCOMPATIBLE', 'DISCARDED_BY_RULE', 'UNAVAILABLE' }` com causa visível ao usuário. Ref A nunca desaparece silenciosamente.
3. **Grade comum determinística:** `Δ(B-A)` é calculado reinterpolando A e B na interseção dos domínios (`gridId` comum ou grade log-uniforme declarada), sem extrapolar; descontinuidades e pontos inválidos são excluídos e sinalizados. Comparação por índice (`A[i]` vs `B[i]`) é proibida.
4. **Contrato de compatibilidade:** o snapshot registra identidade e revisão do driver, topologia e variante, parâmetros de caixa/duto (inclusive quantidade e geometria), potência aplicada, referência e modelo de radiação, modelo ambiental e versão, `gridId`, estado de filtros e da instalação, e `dependsOn`. A comparação é classificada `COMPARABLE`, `COMPARABLE_WITH_WARNING` (lista os campos divergentes) ou `NOT_COMPARABLE` (topologias ou referências físicas distintas); em `NOT_COMPARABLE` não se exibe `Δ`.

### 3.6 Escala e Estado Visual (`BF-GRF-RV-013`)
`Log Y` em `G3`/`G11` suporta picos acima de `200 ohm` sem achatar (`computeYAxisScale`). `expandedLogY` é **preferência visual persistente** (junto a `chartOpts`), nunca estado físico; é registrada no estado exportável para que PNG e Dossiê reproduzam a escala exibida.

### 3.7 Ambiente
`presentationProfile` (ordem/rótulos) é separado de `installationEnv` (`'open_field' | 'room' | 'cabin'`). Alternar perfil visual não recalcula nem altera `currentCurves`. Perfis importados são segregados por ambiente (sala e cabine não compartilham slot), marcados `imported_unverified` por padrão e registrados no Dossiê A4.

### 3.8 Exportação (`BF-GRF-RV-008`, `-009`, `-015`)
- **Autoridade:** exportações consomem a decisão do Gate de Estágio 7; o renderer inclui `STALE`, `dependsOn` e metadados, mas não autoriza fabricação.
- **Cabeçalho obrigatório (PNG, Dossiê):** driver, topologia/alinhamento, `ambientTempC`, `coilDeltaT_C`, `Pe`, `dspApplied`, `installation`, `referencePowerMode`/`radiationModel` (quando aplicáveis), ambiente e fonte, `dependsOn`, `expandedLogY`, versão do aplicativo; aviso `FREE_AIR_ISOLATION` em `free-air`; carimbo `DIAGNOSTIC_EXCEPTION_NOT_FOR_BUILD` quando aplicável.
- **PNG determinístico:** a resolução final do arquivo é contratada (`1280 x 720` para PNG expandido) e independente de `devicePixelRatio`. DPR pode melhorar o desenho em tela, mas não altera silenciosamente as dimensões exportadas; dimensão lógica, física e escala de renderização são registradas.
- **`.frd`/`.zma` e interoperabilidade:** o conteúdo acústico/elétrico segue o formato nativo; metadados vão em comentários **somente** quando a compatibilidade for comprovada, caso contrário em **manifesto lateral de proveniência** (arquivo `.json` irmão). Aceitação exige teste de importação e exportação com ferramentas independentes. Estados ausentes seguem `§3.1`.
- **`computeAuditRows`:** ancora em fixtures `BFRD-01`, sem literais históricos e sem substituir `currentCurves`.

### 3.9 Testes de Aceitação Reservados para `v1.5`

| ID | Cenário | Resultado esperado |
|---|---|---|
| `GRF-T01` | `dB` vs `dB-SPL` | Nenhuma unidade inferida ou confundida |
| `GRF-T02` | Vetores X/Y incompatíveis | Curva rejeitada (`INVALID_SERIES`) |
| `GRF-T03` | Ref A incompatível | Motivo visível (`refAStatus`) |
| `GRF-T04` | Grades A/B diferentes | Comparação em grade comum interpolada |
| `GRF-T05` | Resistência de cabo sem DSP | `dspApplied` sem filtros; `hasDspFilter = false` |
| `GRF-T06` | Revisão dependente alterada | Curva `STALE` |
| `GRF-T07` | Snapshots de topologias diferentes | `NOT_COMPARABLE`, sem `Δ` |
| `GRF-T08` | Exportação `.frd`/`.zma` | Importa em ferramenta independente |
| `GRF-T09` | Estado `STALE` | Gate oficial controla a autorização |
| `GRF-T10` | Modelos de radiação distintos | Proveniência correta por curva |
| `GRF-T11` | Medição sem evidência | Não recebe `measured_verified` |
| `GRF-T12` | Mudança de perfil visual | `seriesId` e ordem canônica preservados; `G12` acessível |
| `GRF-T13` | `Log Y` expandido | Estado persistente e exportado |
| `GRF-T14` | Cursor fora da banda | Mesmo comportamento em grade e expandido |
| `GRF-T15` | PNG com DPR diferente | Dimensões finais idênticas |
| `GRF-T16` | Overlay não-`none` com Ref A | `isRefA` preservado ou `refAStatus` explícito |

---

## 4. Matriz de Rastreabilidade (`c31221f`)

| ID | Requisito | Implementação | Teste | Estado | Lacuna | Alvo |
|---|---|---|---|---|---|---|
| `GRF-01` | Catálogo e identidades | `01:106–166`, `03c:1923–1942` | `forensic-lote4-physics-charts`, `guardian` S12 | `Testada` | `GRF-CRIT-08/11` | `v1.5` |
| `GRF-02` | Rótulos `G4`/`G6` e unidades | `04:853`, `04:879+` | `CHT-FOR-001/005` | `Testada` | `GRF-CRIT-01/04/10` | `v1.5` |
| `GRF-03` | Wrap de fase, `Log Y`, PNG | `04:102, 313, 1187` | `CHT-FOR-003/004/006` | `Testada` | `GRF-CRIT-14/15` | `v1.5` |
| `GRF-04` | Fase em `G4` desligada | `00:107`, `04:977`, `07a:408` | `CHT-FOR-009` | `Testada` | — | `v1.4` |
| `GRF-05` | Limites Mach por topologia | `04:313+` | `CHT-FOR-007/008` | `Testada` | Strouhal heurístico | `v1.4` |
| `GRF-06` | Snapshot A/B | `01:655–696`, `04:879+` | `CHT-FOR-001/005` | `Testada` | `GRF-CRIT-05/12` | `v1.5` |
| `GRF-07` | Ambiente | `01:167, 517, 996` | `guardian` S12/S34, `MET-FOR-004` | `Testada` | `GRF-CRIT-03` | `v1.5` |
| `GRF-08` | Proveniência e exportação | `04:1187+`, `07a:408+`, `01:1137+` | `CHT-FOR-002`, `forensic-flow-to-pdf` | `Implementada` | `GRF-CRIT-02/06/09/13` | `v1.5` |
| `GRF-09` | Auditoria `computeAuditRows` | `04:1236+` | `guardian` S27 | `Implementada` | `GRF-CRIT-07` | `v1.5` |

---

## 5. Registro de Revisão Cruzada (`Draft 0.1` para `Draft 0.2`)

| ID | Origem | Disposição no `Draft 0.2` |
|---|---|---|
| `BF-GRF-RV-001` | GPT (P1) | `§3.1` unidade e `referenceKind` por série |
| `BF-GRF-RV-002` | GPT (P1) | `§3.1` condições de validade dos vetores e `gridId` |
| `BF-GRF-RV-003` | GPT (P1) | `§3.5` item 2 (`refAStatus`) |
| `BF-GRF-RV-004` | GPT (P1) | `§3.5` item 3 (grade comum, sem comparação por índice) |
| `BF-GRF-RV-005` | GPT (P1) | `§3.1` `dspApplied` separado de instalação elétrica |
| `BF-GRF-RV-006` | GPT (P1) | `§3.1` `dependsOn` por revisões do Workflow |
| `BF-GRF-RV-007` | GPT (P1) | `§3.5` item 4 (`COMPARABLE` / `COMPARABLE_WITH_WARNING` / `NOT_COMPARABLE`) |
| `BF-GRF-RV-008` | GPT (P1) | `§3.8` manifesto lateral e testes de interoperabilidade |
| `BF-GRF-RV-009` | GPT (P1) | `§1` item 2 e `§3.8` (renderer sinaliza, Gate decide) |
| `BF-GRF-RV-010` | GPT (P1) | `§3.1` `radiationModel` por série |
| `BF-GRF-RV-011` | GPT (P1) | `§3.1` critérios de `measured_verified` |
| `BF-GRF-RV-012` | GPT (P2) | `§1.1` `seriesId`/`slotId`/`presentationOrder` |
| `BF-GRF-RV-013` | GPT (P2) | `§3.6` `expandedLogY` persistente e exportado |
| `BF-GRF-RV-014` | GPT (P2) | `§3.3` item 4 regra única de domínio do cursor |
| `BF-GRF-RV-015` | GPT (P2) | `§3.8` PNG determinístico independente de DPR |
| `BF-GRF-DS-001` | DeepSeek | `§3.5` item 1 (`isRefA` obrigatório em overlays) |
| `BF-GRF-DS-002` | DeepSeek | `§3.1` unidades, `§3.6` `expandedLogY`, `§3.8` DPR |
| `BF-GRF-RV-016` | GPT (P1) | `Draft 0.3`, `§3.1`: `curveId` por instância, distinto de `seriesId`; relação com `isRefA`, variante, origem e `dependsOn` |
| `BF-GRF-RV-017` | GPT (P2) | `Draft 0.3`, `§3.1`: tabela normativa de estados (propriedade omitida, `NOT_APPLICABLE`, `UNKNOWN`, `UNVERIFIED`) e `dspApplied.filters` como coleção |
| `BF-GRF-RV-018` | GPT (P1) | `Draft 0.4`, `§3.1`: `G2`/`G9` não aplicáveis usam `NOT_APPLICABLE` (e não `null`) |
| `BF-GRF-RV-019` | GPT (P1) | `Draft 0.4`, `§3.1`: definição única de `dspApplied.filters`; removida a definição antiga com `null` por filtro |
| `BF-GRF-RV-020` | GPT (P1) | `Draft 0.5`, `§3.1`: campos de referência condicionais seguem a tabela de estados (`NOT_APPLICABLE` / `UNKNOWN`; propriedade omitida só para ausência estrutural; `null` eliminado como estado normativo, `Draft 0.6`) |
| `BF-GRF-RV-021` | GPT (P2) | `Draft 0.5`, `§3.1`: `curveId` inclui `sourceId` e `dataRevision` para dados importados/capturados, sem depender de posição ou índice |
| `BF-GRF-DS-003` | DeepSeek | Recusado como falso positivo: `BF-MASTER` contém `## 9. Governança de Gráficos e Relatórios (BF-PROT-GRAPHS)` (linha 148); o invariante `isRefA` está na linha 152. Nenhuma alteração de citação necessária. |
