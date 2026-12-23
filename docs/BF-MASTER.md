# BF-MASTER v1.0 — Contrato Mestre de Governança de Engenharia

- **Documento:** `BF-MASTER v1.0`
- **Estado:** `Homologado — Etapa 0 concluída em 2026-12-23 (Draft 0.7 aprovado sobre commit b11a402)`
- **Commit base de código:** `e019de5` (`main`, BassForge SUITE `v1.4.0`; gate `39/39 PASS` validado no commit `6083d1c`)
- **Gate oficial:** `39 etapas` ([scripts/gate.js](../scripts/gate.js))

---

## 1. Objetivo, Escopo e Princípios de Engenharia

O `BF-MASTER` é a especificação de autoridade superior do **BassForge SUITE**. Ele governa contratos de dados, hierarquia de módulos, convenções físicas, fluxo oficial de projeto, testes e versionamento sobre o código real existente, sem duplicar equações do núcleo físico e sem criar um segundo solver paralelo.

**Princípios inegociáveis:**
1. **Rigor Físico e Rastreabilidade:** toda grandeza exibida ou exportada deve ter unidade, origem, convenção e referência rastreáveis ([docs/SCIENCE-TRACEABILITY.md](./SCIENCE-TRACEABILITY.md)).
2. **Acoustic First, Protection Second (`BF-ENGINEERING-WORKFLOW-01`):** toda análise começa na resposta natural driver + caixa em referência `1 W / 1 m / 2π` sem DSP; proteção (HPF, limiter, potência) e ambiente (sala/cabine) vêm depois e nunca apagam nem sobrescrevem a referência pura.
3. **Separação de Autoridades:** UI e renderizadores de gráficos nunca calculam física; protocolos nunca redefinem equações cuja autoridade pertence ao Physics Core.
4. **Barreiras Não Compensáveis:** violações de `Xmax`, velocidade crítica no duto, sobrecarga térmica/elétrica ou colisão CAD nunca são compensadas por pontuação agregada.
5. **Preservação de Baselines:** `GM-BFRD-01-v1` e Módulos BFRD 1–4 permanecem congelados na linha `v1.x`. Mudanças puramente documentais ou de metadados não podem alterar silenciosamente resultados numéricos.

---

## 2. Hierarquia de Autoridade Técnica (`BF-MST-001`)

```text
1. BF-MASTER v1.0            (Governança, contratos comuns, versionamento e resolução de conflitos organizacionais)
2. Physics Core / Autoridades Físicas & Ambientais (Equações, convenções físicas, modelos matemáticos, Autoridade Ambiental)
3. Solvers de Topologia      (Implementação dos modelos sob a autoridade física correspondente)
4. Protocolos (BF-PROT-*)    (Procedimentos, entradas, saídas, critérios e validações)
5. UI e Renderizadores       (Apresentação visual e interação, sem autoridade para redefinir física)
```

**Regra de desempate:** o `BF-MASTER` é a autoridade máxima de governança organizacional e contratual, mas nunca substitui nem redefine equações da autoridade científica (`Physics Core` / `SCIENCE-TRACEABILITY.md`). Em conflito científico ou físico, prevalece a autoridade física rastreável; em conflito de formato, contrato ou escopo entre módulos, prevalece o `BF-MASTER`.

---

## 3. Arquitetura e Responsabilidades dos Módulos (Mapa Real em `e019de5`)

| Domínio | Arquivos Reais | Responsabilidade Autoritativa |
|---|---|---|
| Constantes & Atmosfera | `src/sim/00-constants.js` | `BF_ATMO_REF`, `speedOfSound`, `airDensity`, `splConstantFromRhoC`, `getProjectAtmosphere()`, `BF_FACTORY_DEFAULTS` |
| Presets, Projetos & Sala | `src/sim/01-presets-analysis.js` | `ENV_PROFILES`, `captureSnapshotA()`, `buildProjectPayload()`, `applyProjectData()`, `parseRoomGainProfile()`, `.frd`/`.zma` export |
| Banco de Drivers & Ponte | `src/sim/02-drivers-bridge.js`, `src/db/app.js` | Catálogo `drivers-catalog.json`, `BASSFORGE_DRIVER_DB_V1`, normalização e consistência T/S |
| Síntese & Auto-Design | `src/sim/03a-auto-design-ports.js` | `synthesizeOptimalEnclosure()`, `autoSizeBassReflexPort()`, `computeOptimalHpfHz()` |
| Motor Acoplado BP & Planar | `src/sim/03b-physics-bp-planar.js` | `buildBandPassAcousticModel()` (`BP4`, `BP6 Paralela`), `buildPlanarAcousticModel()` (TMM/ABCD 1D, radiação `beranek`/`exact`) |
| Solver Principal & Sala/Cabine | `src/sim/03c-physics-solver.js` | `recalculate()`, `generateSimulationData()` (`G1..G15`, `G4_RawAcoustic`, `EPDR`, `T_cabin`, `G14_RoomGain`, `G15_SPLinRoom`) |
| Renderizador de Gráficos | `src/sim/04-charts-canvas.js` | `CHART_REGISTRY`, `drawLogChart()`, `drawAllCharts()`, `renderExpanded()`, `exportExpandedPNG()` |
| CAD PGS, Dutos & Exportadores | `src/sim/05c-*`, `06-*`, `06b-*`, `06c-*`, `07a/b/c-*` | `PGS bassforge-pgs/v1` (`G01–G12`), canal acústico Planar, WebGL, Dossiê A4, DXF R12 2D/3D, OBJ, FreeCAD `.FCMacro` |
| Elétrica & DSP | `src/sim/08-electrical-dsp.js` | Associação série/paralelo/DVC, NBR 5410 Tab. 36 B1, queda DC 2L, ganho True-RMS, limiter, Zobel, `shelfQtoSlope()` |
| Metrologia ZMA/FRD | `src/sim/08b-zma-metrology.js` | `parseZmaText()`, `extractFreeAirTSFromZma()` (Leach `n` / Wright), `computeVasFromMethod()`, `auditEnclosureFromZma()` |
| Shell & Assistente F6 | `src/sim/09-shell-wizard.js` | Menu, modais, atalhos, Assistente de Projeto (F6) |
| Referência Independente BFRD | `tools/bfrd-reference/` | `solver.js`, `io.js`, `consistency.js`, `excitation.js`, `quantities.js`, `physics/{free-air,sealed,vented,bp4,bp6,planar-horn}.js` |

---

## 4. Contratos Comuns, Unidades e Convenção Elétrica de `1 W`

### 4.1 Unidades
- **Núcleo físico & BFRD:** SI puro (`m`, `m²`, `m³`, `kg`, `s`, `Pa`, `Hz`, `Ω`, `H`, `T·m`, `W`, `V`, `A`, `K` / `°C`).
- **Interface & CAD:** `L` (volume), `cm²` (`Sd`, `Sp`), `mm` (excursão `Xmax`, peças CAD, `Lv`), `m/s` (velocidade do ar), `ms` (group delay). Toda conversão deve ocorrer exclusivamente nas fronteiras de entrada/saída.

### 4.2 Convenção Elétrica de `1 W` (`referencePowerMode`)
Para eliminar qualquer ambiguidade entre potência ativa constante e tensão constante de referência:
- **`referencePowerMode` padrão oficial:** `'thevenin_re_1w'` — fonte ideal de tensão constante (`sourceImpedanceOhm: 0` na curva de referência) com amplitude RMS fixa calculada sobre a resistência DC da bobina:
  $$V_{\mathrm{ref}} = \sqrt{1{,}0\ \mathrm{W} \cdot R_e}$$
- **Restrição semântica obrigatória:** `referencePowerW: 1` identifica exclusivamente a base nominal da tensão `referenceVoltageV`. Como a impedância complexa $|Z(f)|$ varia com a frequência, **a potência ativa efetivamente dissipada $P_{\mathrm{elec}}(f) = |I(f)|^2 \operatorname{Re}(Z(f))$ varia com a frequência** e não é constante em `1 W`.
- **Alternativas declaradas (não padrão para referência `1 W`):**
  - `'thevenin_znom_2v83'`: tensão fixa de `2,83 V` RMS (`sourceImpedanceOhm: 0`), equivalente a `1 W` apenas quando $R_e = 8\ \Omega$.
  - `'constant_active_power'`: potência ativa $P_0$ mantida constante por frequência sobre carga complexa $Z(f)$ com $\operatorname{Re}(Z) > 0$. Como $P_{\mathrm{active}}(f) = \frac{|V(f)|^2\,\operatorname{Re}(Z(f))}{|Z(f)|^2}$, exige ajustar a tensão por:
    $$|V(f)| = \sqrt{P_0 \frac{|Z(f)|^2}{\operatorname{Re}(Z(f))}}$$
    (não é proporcional apenas a $|Z(f)|$; não usada em amplificadores convencionais de tensão).
- **Campos contratuais alvo (`v1.5`):** `referencePowerMode`, `referenceVoltageV`, `referencePowerW`, `sourceImpedanceOhm`, `referenceDistanceM: 1`, `radiationSpace: '2pi_ground_plane'`.

---

## 5. Governança de Drivers e Proveniência

- **Identidade única:** `driverKey = manufacturer / model / variant` (separa variante física de nomenclatura comercial e evita colisões no banco).
- **Classes de proveniência de dados de driver (`DRV-A`..`DRV-E` — namespace independente da classificação científica `A..E` de `SCIENCE-TRACEABILITY.md`):**
  - `DRV-A — Fabricante (Documentado)`
  - `DRV-B — Experimental (Medido via .ZMA / bancada)`
  - `DRV-C — Derivado (Calculado por identidades T/S)`
  - `DRV-D — Secundário (Terceiros / não primário)`
  - `DRV-E — Estimado (Provisório, ex.: Sd por diâmetro nominal)`
- **Consistência T/S obrigatória:** $Q_{ts} = \frac{Q_{es}Q_{ms}}{Q_{es}+Q_{ms}}$, $Q_{es} = \frac{2\pi F_s M_{ms} R_e}{(BL)^2}$, $Q_{ms} = \frac{2\pi F_s M_{ms}}{R_{ms}}$, $F_s = \frac{1}{2\pi\sqrt{M_{ms}C_{ms}}}$, $V_{as} = \rho_0 c^2 S_d^2 C_{ms}$.
- **Persistência:** registros extraídos via `.ZMA` em `saveExtractedTsToDb()` preservam `factoryCount` e recebem `id` numérico único (`08b-zma-metrology.js`).

---

## 6. Governança de Topologias e Alinhamentos

1. **Topologias suportadas:** `sealed`, `bass-reflex`, `bp4`, `bp6` (**exclusivamente `BP6 Paralela`** — `BP6 Série` permanece explicitamente bloqueada na UI, validadores, solver e importação/exportação `.json`), `planar` (`square` / `triangle` / `round`, com submodo traseiro `vented` ou `sealed`), e `free-air`.
2. **Distinção obrigatória:** Topologia ≠ Alinhamento (`B4`, `QB3`, `C4`, `SBB4`, `SC4`, `Qtc`, etc.) ≠ Projeto físico (geometria + duto + travamento + proteção).
3. **Seleção por Pareto (sem pontuação única):** compara soluções não-dominadas sujeitas a barreiras configuráveis de engenharia (`Xpk <= Xmax`, velocidade do duto dentro dos critérios configurados, potência dentro de `Pe`, impedância segura perante o limite declarado do amplificador, geometria CAD válida `G01–G12`).
4. **Limiares e critérios configuráveis de engenharia (`BF-MST-007`):** `EBP = Fs / Qes` é indicador auxiliar (nunca decisão automática); ripple máximo intencional de referência `<= 6 dB`; $F_3$ de referência até `52 Hz` (subwoofers) e até `70 Hz` (woofers); `QL = 7` como padrão de referência configurável para dutadas. Nenhum desses valores é lei física universal.
5. **Níveis de maturidade (`BF-MST-012`):** nenhuma topologia ou requisito é declarado homologado apenas por estar implementado ou testado. A promoção segue estritamente:
   - `Implementada`: existe código executável no repositório.
   - `Testada`: existem testes automatizados executados no gate (`scripts/gate.js`).
   - `Validada`: resultado confrontado com referência independente, devendo declarar explicitamente o tipo de evidência: `Validada (analítica)` (derivação matemática fechada independente), `Validada (geométrica)` (consistência B-Rep/PGS) ou `Validada (experimental)` (medição independente em bancada — não confundir verificação analítica com validação experimental).
   - `Homologada`: contrato, implementação, evidência declarada e rastreabilidade formalmente aprovados.

---

## 7. Ambiente de Referência e Cenários de Instalação

### 7.1 Autoridade Ambiental e Condições Atmosféricas (`BF-MST-009`)
- **Autoridade Ambiental (`Environment`):** responsável conceitual pelas condições atmosféricas completas (temperatura, pressão barométrica, umidade relativa e altitude).
- **Implementação atual no simulador (`getProjectAtmosphere()` em `src/sim/00-constants.js`):** adaptador que lê `#tempInput`, preserva `0 °C`, faz fallback para `20 °C` quando inválido ou `<= -273,15 °C`, e calcula `c(T)` e `ρ(T)` segundo o modelo legado simplificado (`1013,25 hPa`, ar seco sem umidade/altitude variáveis). É gravado em `.json` e no Dossiê A4.
- **Lacuna de integração registrada:** a integração completa de umidade e altitude (`CIPM-2007` / pressão variável) permanece como evolução futura documentada (`BF-ATMO-REF`), não devendo o adaptador atual ser confundido com o modelo ambiental completo.

### 7.2 Referência `2π Ground Plane` e Metadados Ambientais por Curva (`v1.5`)
- **Definição física de `2pi_ground_plane`:** condição de referência em campo hemisférico semi-infinito (caixa apoiada sobre plano rígido refletor infinito, radiação em ângulo sólido $2\pi$ sr, $d = 1\ \mathrm{m}$ no eixo, $K_{\mathrm{SPL}} = \frac{\rho c}{2\pi p_{\mathrm{ref}}^2}$ em `splConstantFromRhoC`, dimensões da fonte pequenas frente ao comprimento de onda). Não pode ser tratada como acréscimo universal indiscriminado de `+6 dB`.
- **Separação estrita entre apresentação e física:**
  - `presentationProfile`: `'automotive' | 'architectural'` (organização visual e seleção de gráficos na UI; nunca altera equações do solver).
  - `installationEnv`: `'open_field' | 'room' | 'cabin'`.
  - `radiationSpace`: `'2pi_ground_plane'` (referência) ou espaço declarado do cenário.
- **Proveniência por curva (obrigatória em `v1.5`):** uma mesma simulação combina curvas analíticas, heurísticas e importadas. Cada série/curva publicada deve carregar seu próprio descritor:
  - `environmentModelId` (ex.: `'bf_2pi_ref'`, `'bf_cabin_1d_heuristic'`, `'bf_room_waterhouse_modal'`, `'imported_profile'`)
  - `environmentModelVersion`
  - `environmentDataSource`: `'analytical' | 'heuristic' | 'imported_measured' | 'imported_unverified'` (a extensão `.frd`/`.txt` por si só classifica como `imported_unverified` até que o usuário declare proveniência de medição)
  - `environmentProfileId` (identificador do perfil importado, quando aplicável).
- **Imutabilidade da referência:** alternar entre campo aberto, sala e cabine nunca altera `Reference Response` (`G4_RawAcoustic` e `G6_SPLThermic` em `2π`).

---

## 8. Fluxo Oficial de Engenharia (`BF-ENGINEERING-WORKFLOW-01`)

1. **Driver Selection:** seleção e validação de proveniência e consistência T/S.
2. **Reference Simulation (`2π`, `1 W` via `'thevenin_re_1w'`, `1 m`, sem DSP/HPF):** inspeção da curva natural driver + caixa preservada em `G4_RawAcoustic`.
3. **Acoustic Alignment:** ajuste de `Vb`, `Fb` (ou `Fc`/`Vr`) buscando curva musical sem pico excessivo antes de aplicar filtros ou potência elevada.
4. **Operational Limits:** avaliação em potência alvo de `Xpk` vs `Xmax` (`G8`), velocidade do duto vs `5% / 7% Mach` (`G9`), EPDR vs amplificador (`G11`) e compressão/teto térmico (`G1`, `G6_SPLMaxReal`).
5. **Protection Optimization — Critério de HPF Mínimo:**
   - **Comportamento real atual (`v1.4`, `computeOptimalHpfHz()` em `src/sim/03a-auto-design-ports.js:369-435`):**
     - Executa busca discreta em passos de `1 Hz` de `fTry = 16 Hz` até `fHiSearch` (`min(85, ...)` em caixas convencionais ou `min(120, ...)` em `free-air`).
     - Avalia o pico subsônico bruto `rawG8` em `[12 Hz, fSubHi]` e o pico pós-HPF em `[10 Hz, fSubHi]`, onde `fSubHi = fRef * 0.96` em ventiladas ou `200 Hz` em selada/free-air, usando o tipo/ordem ativo (`activeHpfType`, padrão `LR24`).
     - Teto de excursão: $X_{\mathrm{ceil}} = 0{,}92\,X_{\max}$ em selada/free-air, e $X_{\mathrm{ceil}} = \min\big(0{,}92\,X_{\max},\ \max(0{,}55\,X_{\max},\ 0{,}88\,X_{\mathrm{passPeak}})\big)$ em ventiladas.
     - **Limitações atuais documentadas:** (a) se `currentCurves` ou `G8_ConeExcursion` estiverem ausentes, retorna `{ hpfHz: fallback, needed: false }` sem provar proteção; (b) se nenhum `fTry <= fHiSearch` satisfizer `subCeiling`, retorna `fHiSearch` silenciosamente sem sinalizar inviabilidade.
   - **Contrato alvo (`v1.5`):**
     - Definição comparável de "menor HPF": menor frequência nominal de corte `hpfSelected` para um **tipo e ordem de filtro fixos**, dentro do domínio de busca declarado `[fMinSearch, fMaxSearch]` sob condições explícitas de fonte/potência (`inputPowerMode`, `referenceVoltageV` ou `appliedPowerW`).
     - Separar explicitamente `hpfCandidate`, `hpfFeasible` (`boolean`) e `hpfSelected`. Quando `hpfFeasible === false` (ou sem curva válida), retornar estado **`INFEASIBLE`** / **`UNVERIFIED`** com `infeasibilityReason` (proibido retornar `fHiSearch` como proteção válida).
     - Expor o compromisso operacional completo: `(inputPowerMode, appliedPowerW, filterType, hpfSelected, hpfFeasible, F3_sistema, xMaxPredictedMm, xMaxFreqHz, xMaxMarginPct, infeasibilityReason)`.
     - **Regra de proteção integral:** o algoritmo de HPF nunca pode declarar o sistema protegido apenas por atender `Xmax`; a validação operacional exige verificação conjunta de limite térmico (`Pe`), potência do amplificador e velocidade do duto (`5%/7% Mach`).
6. **Installation Environment:** projeção em sala (`G14_RoomGain`, `G15_SPLinRoom`) ou cabine automotiva (`G5_SPLinCar`, `G7_CabinGain`), com proveniência por curva.
7. **Final Validation:** execução conjunta das barreiras físicas, elétricas (NBR 5410 / queda DC / Z_total) e CAD PGS (`G01–G12`) antes da emissão do Dossiê A4, DXF/OBJ/FreeCAD.

---

## 9. Governança de Gráficos e Relatórios (`BF-PROT-GRAPHS`)

- **Regra absoluta:** `04-charts-canvas.js` apenas consome `currentCurves` e `referenceSnapshot` via contrato; não calcula acústica nem altera física.
- **Catálogo implementado (`G1..G15`):** `G4` (`Normalized Amplitude` + `G4_RawAcoustic` + Fase), `G6` (`SPL Thermic` + `G6_SPLMaxReal`), `G1` (`Max Power`), `G8` (`Cone Excursion`), `G9` (`Port Air Velocity` + `VF`/`VR`), `G11` (`In Box Impedance` + Fase + EPDR), `G12` (`Fase Acústica`), `G13` (`Group Delay`), `G5`/`G15` (`SPL in Car` / `SPL in Room`), `G10` (`Cone SPL`), `G2` (`Vent SPL`), `G7`/`G14` (`Cabin Gain` / `Room Gain`), `G3` (`Free Air Impedance` + Fase).
- **Invariantes:** violação de `Xmax` sempre visível; wrap `±180°` sem riscos espúrios; escala `Log Y` sem achatamento falso; comparação `Ref A` identificada por `isRefA` em todos os gráficos; cada curva carrega sua própria proveniência.

---

## 10. Validação Física, Elétrica, Térmica e Mecânica (`BF-MST-007`, `BF-MST-008`)

- **Mecânica:** comparação de `Xmax` contra deslocamento de **pico**. A relação $x_{\mathrm{peak}} = \sqrt{2}\,x_{\mathrm{rms}}$ é válida **exclusivamente para excitação senoidal em regime permanente**; para sinais musicais ou formas de onda compostas, o pico deve ser obtido da forma de onda temporal ou de modelo dinâmico adequado.
- **Aerodinâmica:** velocidade no duto avaliada em toda a banda útil (`5% Mach` = aviso amarelo, `7% Mach` = crítico vermelho) + `Strouhal` + frequência de tubo de órgão. Esses limiares são **critérios de projeto configuráveis da plataforma** (com domínio de aplicação declarado), não garantia física universal de ausência de ruído.
- **Elétrica & Térmica:** `EPDR` segundo formulação atribuída a Benjamin (AES 1994, `EQ-SYS-12`, fonte `B` em `SCIENCE-TRACEABILITY.md` — pendente conferência primária e verificação analítica independente no gate); verificação da impedância mínima resultante perante o **limite declarado do amplificador** (com alerta padrão configurável em `0,5 Ω` para proteção automotiva); ampacidade NBR 5410 Tab. 36 B1; queda DC `2×L`; fator térmico $\Delta T$ em $R_e$ e $Q_{es}$.
- **CAD PGS:** validações independentes `G01–G12` + `cad-matrix` (172 cenários) + paridade entre visualizador WebGL, Dossiê A4, DXF 2D/3D, OBJ e FreeCAD.

---

## 11. Testes, Guardian, CI e Golden Master (`BF-MST-003`)

O gate unificado ([scripts/gate.js](../scripts/gate.js)) executa **39 etapas** (`FULL_STEPS`, validadas `39/39 PASS` no commit `6083d1c`) em três níveis distintos:
1. **Etapas do gate (39):**
   - `Build`: **1** (`build --check`)
   - `Governança / Versionamento`: **3** (`version-info verify`, `labels-governance`, `versioning`)
   - `Testes físicos e BFRD`: **13** (`constants`, `planar-sensitivity`, `planar-radiation`, `strouhal`, `port-end-correction`, `bfrd-catalog`, `bfrd-reference`, `bfrd-golden-master`, `bfrd-module1..4`, `bfrd-reference-solver`)
   - `Suítes forenses (forensic-*)`: **20** (`forensic-lote1..5`, `forensic-faseA`, `forensic-smart-collider`, `forensic-faseB`, `forensic-db-cadastro`, `forensic-sim-driver-load`, `forensic-auto-design`, `forensic-wizard-f6`, `forensic-flow-to-pdf`, `forensic-factory-defaults`, `forensic-project-json`, `forensic-cad-exporters`, `forensic-electrical-dsp`, `forensic-zma-metrology`, `forensic-charts-canvas`, `forensic-bfrd-parity`)
   - `Guardian`: **1** (`guardian.test.js`)
   - `CAD Matrix`: **1** (`cad-matrix.test.js`)
2. **Suítes internas:** `guardian.test.js` executa 43 suítes numeradas (`1..43` + sub-suítes BFRD).
3. **Casos individuais:** centenas de asserções unitárias, round-trips e 172 cenários combinatórios do `cad-matrix`.

**Distinção científica:** um teste de regressão que compara saída contra snapshot congelado protege estabilidade, mas apenas testes confrontados com derivação analítica ou medição independente constituem validação científica.

---

## 12. Versionamento, Compatibilidade e Preservação de Baselines

**Regra de Preservação de Baselines (BF-MASTER):**
- `GM-BFRD-01-v1` e Módulos BFRD 1–4 permanecem **congelados** em `v1.x`.
- **`v1.4` (estado atual `e019de5`):** implementação física, CAD, elétrica, metrologia e 39 etapas de gate estáveis.
- **`v1.5` (evolução compatível de metadados/contratos):** exposição de `referencePowerMode`/`sourceImpedanceOhm`, proveniência por curva, separação `presentationProfile` vs `installationEnv`, contrato completo de `hpfFeasible`/`INFEASIBLE` e formalização dos protocolos `BF-PROT-*`, sem alterar resultados numéricos congelados.
- **`v2.0` (revisão matemática controlada com nova baseline e novos hashes):** reserva os **5 itens estruturais congelados da Trilha 6**:
  1. `PAR-FOR-001`: inclusão de $Z_{Le}(j\omega)$ na corrente motriz de `free-air`, `sealed` e `bass-reflex` no motor principal (`03c-physics-solver.js`).
  2. `PAR-FOR-002`: unificação da correção de extremidade `k·D` vs `k·√Sp` no solver satélite (`vented.js`).
  3. `PAR-FOR-004`: segmentação ABCD para `flare_type` (`conical`/`exponential`), `Z_mouth` e harmonização de `f_qw` em `planar-horn.js`.
  4. `PAR-FOR-005`: ramo paralelo de perda `QL` em caixa selada no motor principal (`03c-physics-solver.js`).
  5. `PAR-FOR-006`: migração da perda `QL` em `sealed.js` de resistência série em `Fs` para admitância paralela ancorada em `Fc`.

---

## 13. Rastreabilidade Científica (`BF-MST-002`)

Toda equação segue o sistema de rastreabilidade de [docs/SCIENCE-TRACEABILITY.md](./SCIENCE-TRACEABILITY.md) e [docs/REFERENCIAS.md](./REFERENCIAS.md), distinguindo obrigatoriamente quatro níveis de evidência:
- **Consistência interna:** concordância entre o simulador principal e o solver satélite BFRD.
- **Verificação analítica:** comparação contra derivação matemática fechada e reproduzível.
- **Validação experimental:** comparação contra medição acústica/elétrica independente em bancada.
- **Fonte primária verificada:** obra original (Thiele 1971, Small 1972–1973, Beranek 1954, Leach 2002, Benjamin AES 1994, etc.) efetivamente consultada e conferida no acervo (classificação `A` em `SCIENCE-TRACEABILITY.md`; referências clássicas ainda classificadas como `B` — 2ª mão — permanecem marcadas como alvo `A` pendente de conferência primária).

---

## 14. Gestão de Conflitos, Exceções e Ordem de Homologação

1. Qualquer exceção técnica deve ser registrada com justificativa, escopo, versão-alvo e teste de regressão.
2. **Ordem oficial de homologação (Etapas 0..7):**
   - `Etapa 0`: **BF-MASTER v1.0**
   - `Etapa 1`: **BF-ENGINEERING-WORKFLOW-01**
   - `Etapa 2`: **BF-PROT-DRIVER**
   - `Etapa 3`: **BF-PROT-SEALED**
   - `Etapa 4`: **BF-PROT-BASSREFLEX**
   - `Etapa 5`: **Protocolos BP4 / BP6 Paralela / Planar Horn / Free-Air** (com verificação de domínio, limites de validade e bloqueio contínuo de `BP6 Série`)
   - `Etapa 6`: **BF-PROT-ALIGNMENT** (somente após homologar todos os solvers de topologia)
   - `Etapa 7`: **BF-PROT-GRAPHS**

---

## 15. Matriz de Autoridade e Rastreabilidade (Baseline `e019de5`)

| ID | Requisito | Autoridade | Implementação (`e019de5`) | Teste (`gate.js`) | Asserção efetiva | Evidência / Referência independente | Estado de maturidade | Observações / Baseline | Versão-alvo |
|---|---|---|---|---|---|---|---|---|---|
| `M-01` | Atmosfera única (`T`, `c`, `ρ`, fallback `20 °C` em `getProjectAtmosphere()` e erro `FIS-02` em `recalculate()`) | `BF-MASTER §7.1` / `Autoridade Ambiental` | `getProjectAtmosphere()` (`00-constants.js`), validação `FIS-02` em `recalculate()` (`03c-physics-solver.js:506-530`), `03a/03b/05c/09/01/07a` | `constants`, `forensic-cad-exporters` (`ATMO-01/02`), `guardian` S28 | `getProjectAtmosphere(0)` dá `c≈331.45, ρ≈1.294` e `getProjectAtmosphere(-300)` retorna `20`; `recalculate()` com `#tempInput=-273.15` registra `lastInputValidationError` (`FIS-02`) | `c(T)` via `EQ-ATM-04` (fonte B, testada em `constants.test.js`); `ρ(T)` usa modelo simplificado de ar seco (`1.205585·293.15/T_K`, sem `EQ-ATM-03`/CIPM-2007) | `Testada` | Modelo simplificado de ar seco em `T`; derivação independente de `ρ(T)` e `EQ-ATM-01..03` (umidade/altitude) pendentes p/ `v1.5+` | `v1.4` / `v1.5` |
| `M-02` | Referência `2π / 1 W / 1 m` e convenção elétrica `'thevenin_re_1w'` | `BF-MASTER §4.2, §7.2` | `splConstantFromRhoC()` (`00-constants.js`), `excitation.js` | `constants`, `bfrd-module1-contract`, `guardian` S4 | `K_SPL = ρc/(2π·4e-10)`; `power` gera `V_rms = √(P·Re)` e `Rg` altera `I(f)` | Verificação analítica (`EQ-MOT-03` / Contrato v1.1 §13.1 1A, fonte B em `SCIENCE-TRACEABILITY.md`) | `Testada` | Contrato parcial: falta publicar `referencePowerMode` em `meta` | `v1.5` |
| `M-03` | Identidade e validação T/S de drivers | `BF-PROT-DRIVER` | `02-drivers-bridge.js`, `src/db/app.js`, `drivers-catalog.json` | `bfrd-catalog`, `bfrd-reference`, `forensic-lote2-drivers-db`, `forensic-db-cadastro`, `forensic-sim-driver-load` | Rejeita T/S inconsistentes, hidrata `db_*`, preserva catálogo e ordena por marca | Consistência interna + IEC 60268-5 | `Testada` | Contrato parcial: falta `driverKey` formal e classes `DRV-A..DRV-E` | `v1.5` |
| `M-04` | Caixa Selada (`sealed`: `Fc`, `Qtc`, `F3`, `Z`, `Xpk`) | `BF-PROT-SEALED` | `03c-physics-solver.js:1657-1704`; `sealed.js` | `bfrd-module2-freeair-sealed`, `bfrd-golden-master` (`SEALED-001/002`), `guardian` S6/S7 | Confere `Fc`, `Qtc`, `F3`, `Z(f)` e `x_peak` contra derivação analítica; preserva fixtures | Verificação analítica (`Small 1972`, fonte B em `SCIENCE-TRACEABILITY.md`) | `Validada (analítica)` | Baseline `v1` congelada; `PAR-FOR-005/006` (`QL` paralelo) p/ `v2.0` | `v1.4` (`v2.0` p/ `QL`) |
| `M-05` | Caixa Dutada (`bass-reflex`: `Fb`, 2 picos `Z`, `Xpk`, duto) | `BF-PROT-BASSREFLEX` | `03c-physics-solver.js:1467-1534`; `03a`; `vented.js` | `bfrd-module3-vented`, `port-end-correction`, `strouhal`, `bfrd-golden-master`, `guardian` S4/S5/S6 | Verifica Small Eq.19, `h²` em `G2_VentSPL`, `ΔL`, `Strouhal`, `Xpk` e 2 picos de `Ze` | Verificação analítica + consistência interna (`Small 1973`, fonte B) | `Validada (analítica)` | Baseline `v1` congelada; `PAR-FOR-001/002` p/ `v2.0` | `v1.4` (`v2.0` p/ paridade) |
| `M-06` | `BP4` e `BP6 Paralela` (com `BP6 Série` bloqueada) | `BF-PROT-BP4` / `BF-PROT-BP6` | `03b-physics-bp-planar.js:18-420`, `03c:1536-1595`; `bp4.js`, `bp6.js` | `bfrd-module4-bandpass-planar`, `bfrd-reference-solver`, `guardian` S22/S23 | Paridade `03b` vs `bp4.js`/`bp6.js` em `|Ze|`, `Xpk`, `U_pf+U_pr` e polaridade | Consistência interna (circuito acoplado 2 câmaras) | `Testada` | `BP6 Série` bloqueada; pendente validar domínio fora da banda e homologar | `v1.5` |
| `M-07` | Planar Horn / Euclides (`square`, `triangle`, `round`, `vented`/`sealed`) | `BF-PROT-PLANAR` | `03b:427-917`, `06b`, `planar-horn.js` | `planar-sensitivity`, `planar-radiation`, `bfrd-module4-bandpass-planar`, `forensic-bfrd-parity`, `guardian` S16/S26/S38-41 | Bessel/Struve `0.000e+0` erro, passividade TMM, `round` acoplado na garganta | Consistência interna + ABCD 1D / Beranek | `Testada` | `PAR-FOR-004` (flare/`Z_mouth`/`f_qw`) reservado p/ `v2.0` | `v1.4` (`v2.0` p/ flare) |
| `M-08` | Free-Air (referência sem caixa) | `BF-PROT-FREEAIR` | `03c:1657-1704`, `free-air.js` | `bfrd-module2-freeair-sealed`, `forensic-bfrd-parity`, `guardian` S6 | Paridade `0.00%` com `Le=0` entre app e satélite em `SPL`, `Xpk` e `GD` | Consistência interna (`Small 1972`, fonte B) | `Testada` | `PAR-FOR-001` (`Z_Le` motriz no app) reservado p/ `v2.0` | `v1.4` (`v2.0` p/ `Z_Le`) |
| `M-09` | Seleção de alinhamentos (`Driver Suitability` / Pareto) | `BF-PROT-ALIGNMENT` | `03a-auto-design-ports.js`, `09-shell-wizard.js` (F6) | `forensic-auto-design`, `forensic-wizard-f6`, `guardian` S24 | Dimensiona `Vb`/`Fb`/`Lv`, respeita `7% Mach`, limpa HPF obsoleto | Testes funcionais e de regressão | `Testada` | Sem contrato formal de fronteira de Pareto e barreiras | `v1.5` |
| `M-10` | Preservação da curva pura sem DSP (`G4_RawAcoustic`) | `BF-ENGINEERING-WORKFLOW-01` | `03c:1507,1587,1639,1700,1923`; `04-charts-canvas.js:836` | `forensic-charts-canvas`, `guardian` S27 | `G4_raw` subtrai `tot_db` em todos os 4 ramos do solver; `G4` preserva série pura | Verificado por leitura e execução com HPF/LPF/LT | `Testada` | Sem contrato explícito em `meta` no `BF-MASTER` | `v1.5` |
| `M-11` | Otimização do menor HPF possível (`computeOptimalHpfHz`) | `BF-ENGINEERING-WORKFLOW-01` | `03a-auto-design-ports.js:369-435` (`Stage 2.5`) | `forensic-auto-design` (`AUTO-004`), `forensic-wizard-f6` (`WIZ-003`) | Verifica ativação/limpeza de HPF no Auto-Design e F6 | Testes funcionais | `Testada` | Parcial: falta `hpfFeasible`/`INFEASIBLE`, tupla de compromisso e checagem `Pe`/duto | `v1.5` |
| `M-12` | Limites operacionais (`Xmax`, `5%/7% Mach`, `Pe`, `G6_SPLMaxReal`) | `BF-MASTER §10` | `03c:1748-1776`, `04-charts-canvas.js:490-512` | `forensic-electrical-dsp` (`ELE-FOR-001`), `guardian` S25/S28/S37 | `G6_SPLMaxReal` sem dupla contagem de `Z(f)` no pico; `Xpk` limitado por `Xmax` | Verificação analítica (`V_lim` nos terminais; `6083d1c` 39/39 PASS) | `Validada (analítica)` | Critérios de engenharia configuráveis | `v1.4` / `v1.5` |
| `M-13` | Ambiente de Sala (`G14_RoomGain` + `G15_SPLinRoom` + importado) | `BF-MASTER §7.2` | `03c:1830-1864`, `01:834-850,1126-1143` | `forensic-zma-metrology` (`MET-FOR-004`), `guardian` S12/S34 | Ordena, deduplica e rejeita `null`/`""` em perfil importado; calcula Waterhouse+modos | Testes funcionais e de sanitização | `Testada` | Sem contrato de proveniência por curva e `imported_unverified` vs `measured` | `v1.5` |
| `M-14` | Ambiente Automotivo (`G5_SPLinCar` + `G7_CabinGain` + UI) | `BF-MASTER §7.2` | `03c-physics-solver.js`, `01-presets-analysis.js` | `forensic-lote4-physics-charts`, `guardian` S12 | `F100 = c/L_cabine`, `T_cabin` e troca de `presentationProfile` | Testes funcionais | `Testada` | Sem contrato separando `presentationProfile` de `installationEnv` | `v1.5` |
| `M-15` | Elétrica, NBR 5410, EPDR, Zobel e DSP | `BF-MASTER §10` | `08-electrical-dsp.js`, `03c:1041-1095,1363` | `forensic-electrical-dsp` (`ELE-FOR-001..006`), `guardian` S27/S28/S30/S34/S35 | Verifica consistência de EPDR, derating 70% no solver, NBR 5410 Tab. 36 B1, `1 spk` sem erro falso | Testes no gate (`6083d1c`); `EQ-SYS-12` (Benjamin AES 1994, fonte B em `SCIENCE-TRACEABILITY.md`) | `Testada` | Pendente conferência primária de `EQ-SYS-12` e verificação analítica independente no gate | `v1.4` / `v1.5` |
| `M-16` | Metrologia `.ZMA`/`.FRD`, Leach `n` / Wright e Auditor de Caixa | `BF-PROT-DRIVER` / `Metrologia` | `08b-zma-metrology.js`, `01:1095-1235` | `forensic-lote3-metrology-pwa`, `forensic-zma-metrology` (`MET-FOR-001..013`), `guardian` S35 | Round-trip Leach `n=0.65`, rejeita fase capacitiva, mediana `Re`, `±2%` assimetria | Verificação analítica sintética (Leach 2002 / Dickason / Homero Sette, fonte B) | `Validada (analítica)` | Sem validação experimental de bancada | `v1.4` |
| `M-17` | Gráficos Canvas (`G1..G15`), A/B Compare, Wrap Fase e Dossiê PNG | `BF-PROT-GRAPHS` | `04-charts-canvas.js`, `07a:406-411` | `forensic-charts-canvas` (`CHT-FOR-001..008`), `forensic-lote4-physics-charts` | `isRefA` em `G4+DSP`/`G6`, quebra wrap `±180°`, `Log Y > 200 Ω`, `exportHeaderH: 52` | Testes de renderização e contrato visual | `Testada` | Sem `Graph Data Contract` formal com proveniência por curva | `v1.5` |
| `M-18` | CAD PGS (`G01–G12`), Nesting, WebGL e Exportadores DXF/OBJ/FreeCAD | `CAD / PGS` | `05c`, `06-cad-pgs-3d.js`, `06b`, `06c`, `07a/b/c` | `cad-matrix` (172 cenários), `forensic-cad-exporters`, `forensic-flow-to-pdf`, `guardian` S13-21,S29,S37 | Zero colisões na matriz 172 cenários; paridade `P_SIDES`, `wheelArch`, Planar `round`, FreeCAD | Verificação geométrica B-Rep / PGS v1 (`6083d1c` 172/172 PASS) | `Validada (geométrica)` | Baseline CAD v1 aprovada | `v1.4` |
| `M-19` | Baselines congeladas (`GM-BFRD-01-v1` + Módulos 1–4 + 5 itens Trilha 6) | `BF-MASTER §12` | `tools/bfrd-reference/*`, `engineering/bfrd/BFRD-01.json` | `bfrd-golden-master`, `bfrd-module1..4`, `bfrd-reference-solver` | `sha256` canônico preservado em `24/24` casos Golden Master e Módulos 1–4 | Integridade criptográfica (`sha256`) + regressão (`24/24` GM) + Contrato BFRD v1.0–v1.4 | `Testada` | Baseline `v1.x` congelada (`sha256` preservado); revisão controlada de 5 itens em `v2.0` | `v2.0` |
