# BF-ENGINEERING-WORKFLOW-01 — Protocolo Oficial do Fluxo de Engenharia

- **Documento:** `BF-ENGINEERING-WORKFLOW-01`
- **Estado:** `Draft 1.5 — Forma racional coprima reduzida e multiplicidades algébricas explícitas em L_y (BF-WF-020-R3); pronto para homologação da Etapa 1`
- **Autoridade superior:** `BF-MASTER v1.0` ([docs/BF-MASTER.md](./BF-MASTER.md), homologado no commit `70d189a`)
- **Commit base de código auditado:** `e019de5` (`main`, BassForge SUITE `v1.4.0`; sem alterações em `src/`, `tests/` ou `scripts/` entre `6083d1c` e `70d189a`)
- **Evidência do gate:** `39/39 PASS` validado no commit `6083d1c` ([scripts/gate.js](../scripts/gate.js)); `e019de5` alterou apenas UI/estilos (sem execução `push` separada registrada em `e019de5`)

---

## 1. Objetivo, Escopo e Princípios de Barreira (`BF-WF-001`)

Este protocolo formaliza o fluxo ponta a ponta de projeto eletroacústico e estrutural no **BassForge SUITE**, cobrindo da seleção/validação do transdutor até o portão final de emissão (`Dossiê A4`, `.json`, `.dxf`, `.obj`, `.FCMacro`).

1. **Não duplicação:** este documento governa sequência operacional, contratos de transição, invariantes de estado e barreiras de bloqueio. Equações físicas pertencem exclusivamente ao `Physics Core` e a [docs/SCIENCE-TRACEABILITY.md](./SCIENCE-TRACEABILITY.md).
2. **Acoustic First, Protection Second:** toda simulação começa na resposta natural driver + caixa em semi-espaço `2π / 1 m` sem DSP (`G4_RawAcoustic` normalizada e `spl_1w` absoluta). Proteção (HPF, limiter, potência) e ambiente (`sala` / `cabine`) são camadas posteriores e nunca sobrescrevem a referência pura.
3. **Separação de Dimensões de Decisão (`BF-WF-001`):** para eliminar contradições entre barreiras duras e exportações diagnósticas, o fluxo separa estritamente três conceitos ortogonais:
   - **Viabilidade Física / Operacional (`FEASIBLE` | `INFEASIBLE` | `UNVERIFIED`):** verifica se o projeto satisfaz todas as barreiras não compensáveis (`Xpk <= Xmax`, velocidade do duto dentro do limite configurado, `Pe` térmico, limites do amplificador/NBR 5410, CAD PGS `G01–G12` sem erro crítico). **Nenhum override pode transformar um projeto `INFEASIBLE` em `FEASIBLE` ou `protegido`.**
   - **Aprovação de Fabricação / Operação (`APPROVED_FOR_BUILD` | `REJECTED_FOR_BUILD`):** somente projetos `FEASIBLE` em todas as barreiras duras recebem `APPROVED_FOR_BUILD`.
   - **Autorização de Exportação (`BLOCKED` | `EXPORTED_APPROVED` | `DIAGNOSTIC_EXCEPTION_NOT_FOR_BUILD`):** a emissão para fabricação exige `APPROVED_FOR_BUILD`. Se uma ferramenta permitir exportação excepcional apenas para diagnóstico técnico (ex.: inspeção de bancada ou estudo de duto), o artefato deve receber obrigatoriamente o estado `DIAGNOSTIC_EXCEPTION_NOT_FOR_BUILD`, com carimbo explícito e sem liberar fabricação nem operação.
4. **Separação de linhas:** cada estágio distingue **Comportamento real `v1.4` (`e019de5`)**, **Lacunas reais `v1.4`** e **Contrato alvo `v1.5`** (baselines `GM-BFRD-01-v1` e Módulos 1–4 permanecem congelados em `v1.x`; revisões estruturais de `v2.0` seguem `BF-MASTER §12`).

---

## 2. Pipeline de Estados e Contratos de Transição (`BF-WF-004`)

```text
[1. Driver Selection] ──(driverRev)──▶ [2. Reference Simulation] ──(simRefRev)──▶ [3. Acoustic Alignment]
                                                                                          │ (alignmentRev)
[7. Final Validation & Export Gate] ◀──(envRev)── [6. Installation Environment] ◀──(protRev)── [5. Protection] ◀──(limitsRev)── [4. Operational Limits]
```

### 2.1 Identidade de Revisão e Matriz de Invalidação (`BF-WF-011`)
Todo estado de projeto deve carregar `projectStateRev` composto por 7 sub-revisões por estágio (`driverRev`, `simRefRev`, `alignmentRev`, `limitsRev`, `protectionRev`, `envRev`, `cadRev`).

**Regra obrigatória de invalidação:** qualquer alteração de entrada incrementa sua sub-revisão e marca imediatamente como `STALE` / `UNVERIFIED` todos os artefatos dependentes até que sejam recalculados sob a nova revisão, conforme a matriz explícita abaixo:

| Evento / Alteração de Entrada | Revisão Incrementada | Artefatos Marcados `STALE` | Estágios a Recalcular | Resultados Anteriores que Permanecem Válidos |
|---|---|---|---|---|
| Troca ou edição T/S do **Driver** | `driverRev` | Curvas de referência, alinhamento, limites, HPF/proteção, curvas ambientais, auditoria elétrica, PGS/Dossiê | Estágios 2, 3, 4, 5, 6 e 7 | Nenhum (exceto preferências visuais de UI) |
| Alteração de **Atmosfera (`T`)** ou **Excitação de Referência** | `simRefRev` | `G4_raw`, `spl_1w`, `G6`, alinhamento dependente, limites, proteção, ambiente e exportações | Estágios 2, 3 (se auto), 4, 5, 6 e 7 | `driverRev` (Estágio 1) |
| Alteração de **Topologia / `Vb` / `Fb` / `Fc` / `Vr` / Duto** | `alignmentRev` | Limites (`G8`, `G9`, `EPDR`), proteção HPF, curvas ambientais, CAD PGS `G01–G12` e Dossiê | Estágios 4, 5, 6 e 7 | Estágio 1 (`driverRev`) e `spl_1w` livre do driver |
| Alteração de **Potência `P_amp` / `Z_min_amp` / Cabos / Limiares de Limite** | `limitsRev` | Auditoria elétrica (`NBR 5410`, queda DC, `Z_min`, `EPDR`), `G6_SPLMaxReal`, proteção HPF e Gate Final | Estágios 4, 5 e 7 (e Estágio 6 se afetar `G6`) | Estágios 1, 2 (`spl_1w`, `G4_raw`) e 3 (`alignmentRev`) |
| Alteração de **DSP / Filtro (`HPF`/`LPF`/Ordem/Excitação aplicada)** | `protectionRev` | `hpfStatus`, curvas pós-DSP (`G4`, `G6`, `G8`, `G9`), `G5`/`G15` e Gate Final | Estágios 5, 4 (pós-DSP), 6 e 7 | Estágios 1, 2 (`G4_raw`, `spl_1w` fria) e 3 (`alignmentRev`) |
| Alteração de **Ambiente (`room` / `cabin` / perfil `.frd` importado)** | `envRev` | Séries `G14`/`G15` ou `G5`/`G7` e seção ambiental do Dossiê A4 | Estágio 6 e metadados ambientais do Estágio 7 | Estágios 1, 2 (`G4_raw` e `spl_1w` imutáveis), 3, 4 e 5 |
| Alteração de **Geometria CAD puramente construtiva** (sem alterar `Vb`/`Vr` líquido nem `Fb`/`Lv`/`Sp`) | `cadRev` | `G01–G12`, colisões 3D (`06d`), plano de corte, DXF/OBJ/FreeCAD e seção CAD do Dossiê A4 | Estágio 7 | Estágios 1, 2, 3, 4, 5 e 6 |
| Alteração de **Geometria CAD que altera `Vb`/`Vr` líquido ou dimensões acústicas do duto** | `cadRev` **+** `alignmentRev` | Alinhamento dependente, limites (`G8`, `G9`, `EPDR`), proteção HPF, ambiente, `G01–G12` e Dossiê A4 | Estágios 3 (se auto), 4, 5, 6 e 7 | Estágio 1 (`driverRev`) e `spl_1w` livre do driver |

### 2.2 Matriz de Contratos de Transição (Pré-condições, Saídas e Pós-condições)

| Estágio | Pré-condições para executar | Saída obrigatória (`v1.5`) | Pós-condição para avançar | Estados possíveis |
|---|---|---|---|---|
| **1. Driver** | Parâmetros T/S finitos e positivos; registro com `driverKey` | `driverSpec` + registro metrológico + `driverProvenanceClass` (`DRV-A..E`) + `driverRev` | Validação T/S sem erro fatal (`INCONSISTENT` exige confirmação explícita) | `APPROVED`, `WARNING`, `BLOCKED` |
| **2. Referência** | `driverRev` válido; `getProjectAtmosphere()` válido (`FIS-02`) | `G4_RawAcoustic` (normalizada), `spl_1w` (`'thevenin_re_1w'`), `G6_SPLThermic` (`Pe`), `simRefRev` | `FIS-02` aprovado; referência pura fria disponível sem DSP | `APPROVED`, `BLOCKED` (`FIS-02`) |
| **3. Alinhamento** | `simRefRev` válido; topologia permitida (`BP6 Série` bloqueada) | Candidatos filtrados por restrições intrínsecas + fronteira de Pareto + geometria preliminar + `alignmentRev` | Solução selecionada pertence ao conjunto admissível (ou marcada `INFEASIBLE`) | `APPROVED`, `INFEASIBLE`, `BLOCKED` |
| **4. Limites** | `alignmentRev` válido; parâmetros elétricos/amplificador presentes | `limitsReport` classificado por origem (`G8`, `G9`, `G1`, `EPDR`, `NBR 5410`, `Z_min`) + `limitsRev` | Todas as barreiras classificadas avaliadas | `APPROVED`, `WARNING`, `INFEASIBLE`, `UNVERIFIED` |
| **5. Proteção** | `limitsRev` válido; `G8_ConeExcursion` e `Xmax > 0` disponíveis | Tupla operacional completa + `hpfStatus` (`FEASIBLE` \| `INFEASIBLE` \| `UNVERIFIED`) + `protectionRev` | Proteção integral confirmada conjuntamente (`Xmax`, `Pe`, amplificador e duto) | `FEASIBLE`, `INFEASIBLE`, `UNVERIFIED` |
| **6. Ambiente** | `simRefRev` e `protectionRev` válidos | Séries `G14`/`G15` ou `G5`/`G7` com descritor de proveniência por curva + `envRev` | `G4_RawAcoustic` e `spl_1w` preservados idênticos ao Estágio 2 | `APPROVED`, `WARNING` (`imported_unverified`) |
| **7. Gate Final** | Todas as revisões sincronizadas (`!STALE`); PGS `G01–G12` + colisor `06d` | `exportAuthorization` (`APPROVED_FOR_BUILD` \| `DIAGNOSTIC_EXCEPTION_NOT_FOR_BUILD` \| `BLOCKED`) | `APPROVED_FOR_BUILD` para fabricação; exceção explícita apenas para diagnóstico | `APPROVED_FOR_BUILD`, `DIAGNOSTIC_EXCEPTION_NOT_FOR_BUILD`, `BLOCKED` |

---

## 3. Especificação Auditada por Estágio

### Estágio 1 — Driver Selection & Loading (`BF-WF-006`)

- **Implementação real `v1.4` (`e019de5`):**
  - `src/sim/02-drivers-bridge.js`: `dbDriverId()` (`L19–39`), `validateImportedDriver()` (`L41–66`), `normalizeBridgeDriver()` (`L68–85`), `applyDbDriver()` (`L175–263`), `importDriversJsonFile()` (`L265–322`), `updateSimAdvancedTelemetry()` (`L324–386`), `loadPreset()` (`L480–588`).
  - `src/db/app.js`: `CLAudioDatabaseAgent.driverKey()` (`L14–21`), `sanitize()` (`L41–81`), `validate()` (`L82–113`), `CLAudioCrossValidation.audit()` (`L201–297`), `buildSimulatorPayload()` (`L953–975`).
  - `src/sim/08b-zma-metrology.js`: `applyExtractedTsToSim()` (`L790–808`), `saveExtractedTsToDb()` (`L810–868`).
- **Invariantes verificadas:** validação de faixas numéricas T/S em todos os pontos de entrada; preservação de `factoryCount` e `id` único; auditoria não tautológica contra `Mms_cat` e `Bl_cat`.
- **Lacunas reais `v1.4`:**
  1. `dbDriverId()` (`02:19`) e `CLAudioDatabaseAgent.driverKey()` (`src/db/app.js:14`) geram chaves incompatíveis.
  2. `saveExtractedTsToDb()` (`08b:822–840`) não grava `origin: 'measured'`, método de extração, `leExpN`, `wright`, `asymmetryPct` nem `reference_id`, sofrendo fallback para `'datasheet'` ao reabrir no DB.
  3. `applyDbDriver()` (`02:175–263`) não hidrata metadados de proveniência para `currentCurves.meta` ou `lastBuildPack.driver`.
  4. Desvios `> 10%` em `CLAudioCrossValidation.audit()` geram apenas selo visual (`INCONSISTENT`).
- **Contrato alvo `v1.5` (`BF-WF-006`):**
  - Unificar `driverKey = manufacturer / model / variant`.
  - Preservar integralmente o **registro metrológico** quando disponível: `extractionMethod` (`test_box` | `added_mass` | `spl_1w` | `mmd`), `reference_id`, `leExpN`, `wright`, `asymmetryPct`, identificação e condições da medição, incertezas/calibração disponíveis e proveniência original dos parâmetros.
  - Formalizar **separação estrita** entre `origin` (etiqueta de registro do catálogo: `'datasheet' | 'measured' | 'hybrid' | 'synthetic_reference' | 'placeholder_unverified'`) e `driverProvenanceClass` (`DRV-A..DRV-E` conforme `BF-MASTER §5`), sem conversão automática que misture categorias distintas:
    - `parameterProvenance` é a autoridade individual por parâmetro; para o campo agregado do registro (`driverProvenanceClass`), aplica-se a **convenção conservadora de agregação do Workflow** (não uma escala científica universal entre métodos distintos) sobre os parâmetros T/S nucleares (`Fs`, `Vas`, `Qes`, `Qms`, `Re`, `Sd`, `Xmax`, `Pe`): `driverProvenanceClass = worstCase(parameterProvenance)` na ordem `DRV-E < DRV-D < DRV-C < DRV-B < DRV-A`, acompanhado de `isMixedProvenance: boolean` (`true` sempre que coexistirem duas ou mais classes). Qualquer parâmetro nuclear sem classe atribuída (`null`/`undefined`) é tratado conservadoramente como `DRV-E` no `worstCase` e sinalizado por `hasMissingParameterProvenance: true`, sem nunca desaparecer silenciosamente nem sobrescrever a proveniência individual.
    - Registros `origin: 'hybrid'` carregam mapa explícito por parâmetro (não são rotulados automaticamente como `DRV-C`).
    - Registros `origin: 'synthetic_reference'` (como `BFRD-01`) mantêm sua natureza explícita de referência sintética e evidência por parâmetro, sem serem convertidos automaticamente em fonte secundária (`DRV-D`).
    - `driverProvenanceClass` permanece separada de `spec_class` e das classes científicas `A..E` de `SCIENCE-TRACEABILITY.md`.

---

### Estágio 2 — Reference Simulation (`2π / 1 W / 1 m`, sem DSP) (`BF-WF-002`)

- **Implementação real `v1.4` (`e019de5`):**
  - `src/sim/00-constants.js`: `BF_ATMO_REF` (`L18–26`), `speedOfSound()` (`L33–37`), `airDensity()` (`L44–48`), `splConstantFromRhoC()` (`L67–71`), `getProjectAtmosphere()` (`L79–93`), `BF_FACTORY_DEFAULTS` (`L96–121`).
  - `src/sim/03c-physics-solver.js`: `recalculate()` (`L354–1212`, gate `FIS-02` `L506–528`, `spl_1w` e `spl_rated` `L622–624`), `generateSimulationData()` (`L1249–2016`, `G4_raw` em `L1491–1508, 1584–1587, 1636–1639, 1697–1700`, `G4_RawAcoustic` `L1923`, `G6_SPLThermic` `L1510, 1588, 1641, 1702`).
  - `src/sim/03b-physics-bp-planar.js`: `buildBandPassAcousticModel()` (`L18–71`), `evalBandPassFrequency()` (`L73–184`), `buildPlanarAcousticModel()` (`L427–489`), `evalPlanarFrequency()` (`L491–647`).
- **Separação formal dos objetos de referência (`BF-WF-002`):**

| Objeto | Grandeza e Unidade | Sem DSP? | Significado Físico |
|---|---|---|---|
| `G4_RawAcoustic` (`G4_raw`) | Amplitude relativa normalizada (`dB`, ref. `0 dB`) | Sim (`tot_db` subtraído) | Forma de resposta pura da caixa, **nunca** SPL absoluto `1 W / 1 m` |
| `spl_1w` / `SPL_Ref1W_2Pi` | SPL absoluto (`dB-SPL` a `1 m`, semi-espaço `2π`) | Sim | Referência absoluta sob `'thevenin_re_1w'` (`V_ref = √(1,0 W · R_e)`, `Rg = 0`) |
| `G6_SPLThermic` | SPL absoluto (`dB-SPL` a `1 m`) | Pós-DSP | Curva na potência nominal/aplicada (`#tsPe`) e condição térmica $\Delta T$ ativa |

- **Lacunas reais `v1.4`:**
  1. `04-charts-canvas.js:853` rotula `G4_RawAcoustic` na UI como `'Caixa Pura (sem DSP, 1W)'`, misturando curva normalizada com referência `1 W`.
  2. Campos `referencePowerMode` (`'thevenin_re_1w'`), `referenceVoltageV`, `referencePowerW: 1` (base nominal da tensão RMS — **não** potência ativa constante em frequência), `sourceImpedanceOhm: 0`, `referenceDistanceM: 1` e `radiationSpace: '2pi_ground_plane'` são implícitos e ausentes em `currentCurves.meta`.
  3. `#thermalDeltaT > 0` (`03c:493–496`) e `usePathDelay` contaminam `spl_1w` e `G4_raw`.
  4. `Z_Le(jω)` na corrente motriz diverge entre `03b` e `03c` (reservado para `v2.0` como `PAR-FOR-001`).
- **Contrato alvo `v1.5`:** publicar todos os campos de referência em `currentCurves.meta`; corrigir rotulagem para separar `G4_RawAcoustic` (`0 dB` normalizado) de `spl_1w` (`dB-SPL @ 1 m, 2π`); manter referência fria (`ΔT = 0`, sem `pathDelay`) intacta.

---

### Estágio 3 — Acoustic Alignment (`BF-WF-007`)

- **Implementação real `v1.4` (`e019de5`):**
  - `src/sim/03a-auto-design-ports.js`: `synthesizeOptimalEnclosure()` (`L59–216`), `autoSizeBassReflexPort()` (`L218–367`), `runAutoDesignForCurrentState()` (`L437–598`), `autoSizeBandPassPorts()` (`L604–750`).
  - `src/sim/09-shell-wizard.js`: `computeWizardPlan()` (`L276–490`), `applyWizardRecommendation()` (`L533–597`).
- **Lacunas reais `v1.4`:** função de custo escalar única (`03a:190–200, 509–515`) com pesos fixos; `Xpk > Xmax` tratado como penalidade compensável (`over * 45`) em `bass-reflex` e ausente em `sealed`/`bp4`/`bp6`/F6; `QL = 7` ignorado em `sealed` (`PAR-FOR-005`, `v2.0`); `planar` dutada otimizada via modelo `bass-reflex`.
- **Contrato alvo `v1.5` — Especificação Formal de Pareto, Cobertura de Topologias e Ordenação de Restrições (`BF-WF-007`, `BF-WF-012`..`BF-WF-017`):**
  1. **Cobertura completa de topologias e variantes (`BF-WF-013`):**
     - `free-air`: **não participa** da síntese de alinhamento nem de Pareto no Estágio 3 (não possui `Vb`, `Fb` nem duto; opera em modo `'free_air_passthrough'` com `Xpk <= Xmax` e limites avaliados nos Estágios 4–5).
     - `sealed` e `planar` com submodo traseiro `'sealed'` (`square` | `triangle` | `round`): topologias sem duto — não possuem `Fb` nem `portVelocityMargin_ref_pct` (campos de duto são `null`, nunca atribuídos artificialmente).
     - `bass-reflex` e `planar` com submodo traseiro `'vented'`: possuem 1 canal/duto com `portVelocityMargin_ref_pct`.
     - `bp4`: possui 1 duto frontal (câmara traseira selada) com `portVelocityMargin_ref_pct`.
     - `bp6` (**exclusivamente `BP6 Paralela`**; `BP6 Série` bloqueada): possui 2 dutos independentes (frontal `Fb` e traseiro `FbVr`), com `portVelocityMargin_ref_pct` pelo pior caso entre ambos.
  2. **Separação das restrições por disponibilidade no pipeline (`BF-WF-012-B`):**
     - **Restrições intrínsecas (avaliadas no Estágio 3):** somente restrições calculáveis com `simRefRev` e os parâmetros do candidato de alinhamento (`Xpk <= Xmax` sob excitação nominal declarada, `portVelocityMargin_ref_pct >= 0%` nos dutos aplicáveis sob excitação de referência declarada, banda útil válida `B_usable`, ripple `passbandRipple_dB <= maxAllowedRippleDb` [critério configurável de `BF-MASTER §6`, padrão `6,0 dB` — `BF-WF-017`], estabilidade/passividade e derivabilidade de fase/GD, viabilidade física básica do duto, e bloqueio de `BP6 Série`).
     - **Restrições operacionais e de proteção (avaliadas nos Estágios 4 e 5):** `Z_min_amp`, `EPDR`, `NBR 5410`, queda DC, `P_amp` vs `Pe`, velocidade operacional final pós-HPF (`portVelocityMargin_op_pct >= 0%`) e `hpfStatus`. Não são antecipadas como pré-requisito do Estágio 3; se falharem depois, marcam `INFEASIBLE` nos Estágios 4/5 e nunca são compensadas por pontuação.
     - **Restrições geométricas CAD completas (avaliadas no Estágio 7):** `G01–G12` e colisões 3D (`06d`), avaliadas após a síntese/edição da marcenaria CAD.
  3. **Passo A (Filtro eliminatório intrínseco e validade numérica — `BF-WF-019-R4`, `BF-WF-020-R3`):**
     - **Separação entre excursão senoidal e temporal composta + domínios (`BF-WF-019-R4`):**
       - **`Xpk_sinusoidal_sweep`** (`mm`, `waveformDomain: 'steady_state_sinusoidal'`): pico $\sqrt{2}\,x_{\mathrm{rms}}(f)$ em regime senoidal permanente sobre: *Estágio 3 (`B_exc,ref`)* = `[max(10 Hz, f_exc_min), min(f_upper_passband, f_exc_max)]` (`free-air`: `f_upper_passband = min(200 Hz, f_exc_max)`; `bp4`/`bp6`: teto `min(max(200 Hz, 2·F3_high_Hz), f_exc_max)`); *Estágios 4–5 (`B_exc,op`)* = `[f_exc_min, f_exc_max]` (padrão `[5 Hz, 200 Hz]`, ou `[5 Hz, max(200 Hz, 2·F3_high_Hz)]` em `bp4`/`bp6`) com HPF/LPF/LT ativos aplicados.
       - **`Xpk_time_domain`** (`mm`, `waveformDomain: 'composite_time_domain'`): pico temporal verdadeiro $\max_t |x(t)|$ exigido por `BF-MASTER §10` para sinais musicais/compostos (requer forma de onda $v(t)$ ou espectro amplitude+fase/modelo dinâmico declarado). A varredura senoidal **não** certifica sinais compostos: se o perfil operacional declarar `'composite_time_domain'` sem modelo/excitação temporal declarada, retorna **`UNVERIFIED`** (`COMPOSITE_TIME_DOMAIN_UNVERIFIED`); se houver energia declarada fora de `B_exc` sem atenuação verificada, retorna **`UNVERIFIED`** (`EXCURSION_DOMAIN_INCOMPLETE`).
     - **Busca global certificada e derivação verificável de `L_y` (`BF-WF-020-R3`):** aplica-se à função analítica direta para `Xpk_sinusoidal_sweep` e `max v_rms_ref,p(f)`:
       1. *Validade e guarda de singularidade na forma reduzida:* domínio `f_hi > f_lo > 0`, finitude total e representação racional coprima reduzida $Y(s) = K\,N(s)/D(s)$ (após cancelamento de fatores comuns, com raízes $z_j$ e $p_k$ listadas/contabilizadas com suas multiplicidades algébricas). A guarda de singularidade exige $\operatorname{Re}(p_k) < -\sigma_{\min}$ ($\sigma_{\min} = 10^{-4}\ \mathrm{rad/s}$) em todos os polos da representação reduzida; se essa representação reduzida não puder ser estabelecida ou houver polo violando a guarda, retorna-se **`UNVERIFIED`** / `INVALID_METRIC`.
       2. *Derivação fechada de `L_y([f_a, f_b])` sem divisão por zeros (`BF-WF-020-R3`, válida inclusive para zeros sobre o eixo imaginário como o notch em `Fb`):* sobre a forma racional coprima reduzida $Y(s) = K\,N(s)/D(s)$ com $N(s)=\prod_{j=1}^m(s-z_j)$ e $D(s)=\prod_{k=1}^n(s-p_k)$ (raízes repetidas conforme suas multiplicidades algébricas em `sealed`, `bass-reflex`, `bp4`, `bp6`, incluindo HPF/LPF/LT ativos), pela regra do produto/quociente tem-se $Y'(s) = K\,N'(s)/D(s) - Y(s)\sum_{k=1}^n (s - p_k)^{-1}$, onde $N'(s) = \sum_{j=1}^m \prod_{l\ne j}(s-z_l)$ **nunca divide por $(s-z_j)$**. Usando as cotas intervalares exatas sobre $[\omega_a, \omega_b]$ ($d_{\inf}(p_k) = \sqrt{\sigma_k^2 + d_{\min}(\omega_k, [\omega_a, \omega_b])^2} \ge \sigma_{\min}$ garantido apenas nos polos reduzidos, e $d_{\sup}(s_r) = \sqrt{\sigma_r^2 + \max(|\omega_a - \omega_r|, |\omega_b - \omega_r|)^2}$), obtêm-se $M_{N'}([f_a, f_b]) = \sum_{j=1}^m \prod_{l\ne j} d_{\sup}(z_l)$, $M_Y([f_a, f_b]) = |K|\,\prod_{j=1}^m d_{\sup}(z_j) / \prod_{k=1}^n d_{\inf}(p_k)$ e a cota finita garantida:
          $$L_y([f_a, f_b]) = 2\pi \left(\frac{|K|\,M_{N'}([f_a, f_b])}{\prod_{k=1}^n d_{\inf}(p_k)} + M_Y([f_a, f_b]) \sum_{k=1}^n \frac{1}{d_{\inf}(p_k)}\right)$$
       3. *Exclusão branch-and-bound + piso próximo de zero:* `U([f_a, f_b]) = max(y(f_a), y(f_b)) + 0,5 · L_y · (f_b - f_a)`. Exclui subintervalos com `U <= y_best + max(1e-3 · y_best, ε_abs_y)` (pisos absolutos: `ε_abs_x = 1e-3 mm`, `ε_abs_v = 1e-2 m/s`); subdivide os restantes por bisseção até `U - max(y(f_a), y(f_b)) <= max(1e-3 · y_best, ε_abs_y)` (ou isolamento unimodal certificado refinado por Seção Áurea até `Δf / f_mid <= 1e-4`), com orçamento máximo de `4096` subdivisões.
       4. *Encerramento estrito:* se a representação coprima reduzida não puder ser estabelecida, se `L_y` não estiver disponível (`planar` TMM sem cota analítica) ou não for finita, ou se o orçamento de `4096` subdivisões esgotar, encerra estritamente como **`UNVERIFIED`** (`EXTREMUM_UNVERIFIED`), nunca promovendo estimativa a resultado certificado.
     - Descartar **antes de qualquer comparação** todo candidato que viole as restrições intrínsecas do Estágio 3: `portVelocityMargin_ref_pct < 0%` (`PORT_VELOCITY_REF_EXCEEDED`), `passbandRipple_dB > maxAllowedRippleDb` (`RIPPLE_LIMIT_EXCEEDED` — barreira configurável conforme `BF-MASTER §6`, padrão `6,0 dB`, avaliada sobre o ripple amostrado na malha fixa de 64 pontos de `BF-WF-018-R1`, além de objetivo minimizado no Passo B/C), `INVALID_PASSBAND`, `INVALID_GROUP_DELAY`, `INVALID_METRIC`, ou **`UNVERIFIED`** em qualquer barreira obrigatória (`EXTREMUM_UNVERIFIED` / `EXCURSION_DOMAIN_INCOMPLETE` / `COMPOSITE_TIME_DOMAIN_UNVERIFIED`). Se o conjunto admissível for vazio, retornar `INFEASIBLE` (ou `UNVERIFIED` quando nenhuma solução puder ser certificada) com motivos por barreira.
  4. **Passo B (Fronteira de Pareto não-dominada com objetivos preliminares comparáveis — `BF-WF-012-A`, `BF-WF-014`, `BF-WF-016`):** comparar apenas candidatos admissíveis usando **dominância de Pareto estrita** (ordem parcial matemática sem arredondamento por `ε`: `A` domina `B` se e somente se `A` for melhor ou igual a `B` em todas as coordenadas e estritamente melhor em ao menos uma) sobre vetores explícitos por topologia:
     - **Definição de `F3_Hz`, `F3_low_Hz`, `F3_high_Hz` e `B_usable` por família:** sobre a resposta pura `2π` sem DSP (`refPassbandLevel_dB` = platô normalizado `0 dB` em `sealed`/`bass-reflex`/`planar`, ou platô da banda ativa em `bp4`/`bp6`), os cruzamentos em `refPassbandLevel_dB - 3,0 dB` são obtidos por **interpolação log-linear em frequência**; em múltiplos cruzamentos, `F3_Hz` / `F3_low_Hz` é o cruzamento ascendente de **menor frequência** da banda contínua acima de `-3 dB`, e `F3_high_Hz` é o primeiro cruzamento descendente acima dessa banda.
       - `sealed`, `bass-reflex`, `planar` (`sealed`/`vented`): `B_usable = [F3_Hz, f_upper_passband]`, onde `f_upper_passband = 200 Hz` se não houver corte superior `-3 dB` abaixo de `200 Hz`, ou `min(200 Hz, F3_high_Hz)` caso contrário (`F3_Hz >= f_upper_passband` invalida no Passo A).
       - `bp4`, `bp6`: `B_usable = [F3_low_Hz, F3_high_Hz]` (`F3_low_Hz < F3_high_Hz`).
     - **Definição determinística de `usableSensitivity_dB` (`BF-WF-018-R1`):** média aritmética `(1/N) Σ SPL_Ref1W_2Pi(f_i)` (`dB-SPL @ 1 m, 2π`) sob `'thevenin_re_1w'` (`V_ref = √(1,0 W · R_e)`, `Rg = 0`, `ΔT = 0`, sem DSP/compressão) avaliada **exclusivamente pela função analítica direta da topologia** (sem interpolação pós-cálculo de malha externa) sobre **malha única fixa de `N = 64` pontos** log-uniformes em `B_usable = [f_min, f_max]`: `f_i = f_min · (f_max / f_min)^(i / (N - 1))` (`i = 0..63`). Declarada explicitamente como métrica amostrada na malha fixa de 64 pontos.
     - **Definição numérica determinística de `passbandRipple_dB` (`BF-WF-018-R1`):** `passbandRipple_dB = max_{i=0..63}(G4_raw(f_i)) - min_{i=0..63}(G4_raw(f_i))` (`dB`, `>= 0`), avaliada **exclusivamente pela função analítica direta da topologia** na mesma malha fixa de `N = 64` pontos log-uniformes em `B_usable`. Trata-se de **ripple amostrado na malha fixa de 64 pontos** (não garante captura de ressonâncias estreitas sub-passo entre amostras adjacentes).
     - **Definição numérica determinística de `groupDelayPeak_ms` com cota analítica completa de fase e `L_τ` (`BF-WF-016-R6`):**
       - **Definição de `H_ref` e guarda de domínio/singularidade:** `|H_ref|` é a razão de transferência linear adimensional correspondente a `refPassbandLevel_dB` (`1,0` em `G4_RawAcoustic = 0 dB` para `sealed`/`bass-reflex`/`planar`, ou `10^(refPassbandLevel_dB / 20)` em `bp4`/`bp6`). Se `g_max <= g_min`, `g_min <= 0` (`B_gd = [max(10 Hz, 0,5·f_low), f_high] = [g_min, g_max]`), qualquer raiz (polo ou zero) tiver `|Re(s_r)| < σ_min` (`σ_min = 1e-4 rad/s`), houver polo com `Re(p_k) >= 0`, ou `|H(jω)| < 1e-4 · |H_ref|` (`-80 dB`), rejeitar imediatamente (`INVALID_GROUP_DELAY`).
       - **Cota analítica completa de fase `M_φ([f_a, f_b])` (todos os polos e zeros com multiplicidade `m_r`):** nos modelos racionais $H(s) = K \prod(s - z_j)^{m_j} / \prod(s - p_k)^{n_k}$ (`sealed`, `bass-reflex`, `bp4`, `bp6`), usando $|\sigma_r| = |\operatorname{Re}(s_r)|$ independentemente do semiplano, a contribuição de cada raiz real $-\sigma_r$ é limitada em $[\omega_a, \omega_b]$ por $m_r \frac{|\sigma_r|}{\sigma_r^2 + \omega_a^2}$, e a de cada par conjugado $-\sigma_r \pm j\omega_0$ ($\omega_0 > 0$) inclui **ambos os termos** limitada por $m_r \left(\frac{|\sigma_r|}{\sigma_r^2 + d_{\min}(\omega_0, [\omega_a, \omega_b])^2} + \frac{|\sigma_r|}{\sigma_r^2 + (\omega_a + \omega_0)^2}\right)$. Soma-se sobre todos os polos e zeros para obter $M_\phi([f_a, f_b]) = 2\pi \sum_r B_r([\omega_a, \omega_b])$, subdividindo por bisseção até garantir `(f_b - f_a) · M_φ([f_a, f_b]) < 0,5·π` (`< 90°` real antes do desenrolamento).
       - **Derivação conservadora de `L_τ([f_a, f_b])` e busca certificada do pico contínuo:** como cada termo lorentziano $\pm|\sigma_r| / (\sigma_r^2 + (\omega \mp \omega_0)^2)$ tem derivada em $\omega$ limitada globalmente por $\frac{3\sqrt{3}}{8\,\sigma_r^2}$, define-se a cota analítica fechada $L_\tau([f_a, f_b]) = 2\pi \sum_r m_r \cdot n_{\text{termos},r} \cdot \frac{3\sqrt{3}}{8\,\sigma_r^2}$ (`n_termos = 1` para raiz real, `2` para par conjugado). Aplica-se exclusão branch-and-bound (`U([f_a, f_b]) = max(τ_g(f_a), τ_g(f_b)) + 0,5 · L_τ · (f_b - f_a)`) até erro garantido `<= 0,05 ms` (orçamento máximo `4096` subdivisões). Em modelos sem cota analítica derivada (`planar` TMM) ou esgotamento de orçamento, o Group Delay é marcado **`UNVERIFIED`**.
     - **Definição do domínio de velocidade por topologia e por duto (`BF-WF-014-R1`):** para cada duto independente `p` com sintonia `Fb_p`, o domínio contém integralmente `B_usable` (`B_usable ⊆ B_ref,p`):
       - `bass-reflex` e `planar (vented)`: `B_ref,p = [min(F3_Hz, max(10 Hz, 0,5·Fb_p)), max(4·Fb_p, f_upper_passband)]`.
       - `bp4` e `bp6` paralela: cada duto independente `p` (1 em `bp4`; 2 em `bp6`: frontal `Fb` e traseiro `FbVr`) é avaliado em `B_ref,p = [min(F3_low_Hz, max(10 Hz, 0,5·Fb_p)), max(2·F3_high_Hz, 4·Fb_p)]`.
       - `portVelocityMargin_ref_pct = min_p (1 - max_{f ∈ B_ref,p}(v_rms_ref,p(f)) / v_limit_cfg) × 100%`, sob excitação nominal de referência (sem HPF/limiter) e limite configurável `v_limit_cfg` (`BF-MASTER §10`, padrão `0,07·c(T)`). A margem operacional pós-HPF (`portVelocityMargin_op_pct`) pertence aos Estágios 4–5.
     - **Vetores Pareto por topologia:**
       - `sealed` e `planar (sealed)`: `(F3_Hz [min], passbandRipple_dB [min], groupDelayPeak_ms [min], Vb_L [min], usableSensitivity_dB [max])`
       - `bass-reflex` e `planar (vented)`: `(F3_Hz [min], passbandRipple_dB [min], groupDelayPeak_ms [min], Vb_L [min], portVelocityMargin_ref_pct [max], usableSensitivity_dB [max])`
       - `bp4` e `bp6`: `(F3_low_Hz [min], bandwidth_Hz [max], passbandRipple_dB [min], groupDelayPeak_ms [min], Vtotal_L [min], portVelocityMargin_ref_pct [max], usableSensitivity_dB [max])`
  5. **Passo C (Quantização determinística e desempate lexicográfico — `BF-WF-015`):**
     - **Quantização determinística em índices inteiros seguros (classes de equivalência transitivas — `BF-WF-015-R3`):** antes do desempate, cada coordenada numérica aplicável do conjunto fixo `K(topologia, variante)` (campos `null` não aplicáveis são **estritamente excluídos**) é mapeada para um índice inteiro `idx_k = sign(x_k) · floor(|x_k| / Δ_k + 0,5 + 1e-12)` (onde `1e-12` é estritamente uma **tolerância de classificação de fronteira**, não garantia geral de ponto flutuante; `-0` é normalizado para `+0` e exige-se `Number.isSafeInteger(idx_k)`, rejeitando fora de faixa como `INVALID_METRIC`), com passos fixos (`Vb_L`, `Vr_L`, `Vf_L`: `Δ = 0,01 L`; `Fb_Hz`, `FbVr_Hz`, `Fc_Hz`: `Δ = 0,01 Hz`; `portArea_cm2`, `throatArea_cm2`, `mouthArea_cm2`: `Δ = 0,1 cm²`; `portLen_cm`, `hornLen_cm`: `Δ = 0,1 cm`). Havendo múltiplos candidatos na mesma célula, calcula-se `d_cell = sqrt( Σ_{k ∈ K(topologia, variante)} ((x_k - idx_k · Δ_k) / Δ_k)^2 )`, mantendo o de menor `d_cell`; em empate de `d_cell`, desempata-se pela **chave canônica física completa** abaixo.
     - **Serialização canônica para ordenação vs igualdade física exata (`BF-WF-015-R4`):** cada coordenada numérica aplicável `x_k` da chave canônica quantizada é convertida por `s_k = sign(x_k) · floor(|x_k| · 10^4 + 0,5 + 1e-12)` (exigindo `Number.isSafeInteger(s_k)` e `-0 -> +0`, formatado como inteiro decimal base-10; campos não aplicáveis = `null`). Essa chave serializada `s_k` é usada **exclusivamente para ordenação determinística** (nunca como prova de igualdade física exata). Na comparação lexicográfica, `null` precede estritamente qualquer número (`null < número`) e strings (`planarShape`, `rearMode`) seguem ordem ASCII. **Igualdade física exata (`d_exact = 0`):** dois candidatos são considerados duplicatas idênticas **se e somente se** suas **tuplas físicas originais não arredondadas** forem idênticas coordenada a coordenada (`null === null` e igualdade exata IEEE-754 `x_k === y_k` com `-0 -> +0`); se `s_k` coincidir entre valores físicos distintos (ex.: `1,00001` vs `1,00004`), nenhum é descartado como duplicata e o desempate ordena pela **ordem total explícita da tupla original não arredondada** (comparando coordenada a coordenada na ordem exata da chave canônica da topologia abaixo, com `null < número`, strings em ASCII, `[min]` em ordem crescente e `[max]` em ordem decrescente).
     - **Desempate por perfil:** as bandas `ε` (`ε_F3 = 0,2 Hz`, `ε_ripple = 0,1 dB`, `ε_gd = 0,5 ms`, `ε_sens = 0,1 dB`, `ε_Vb = 0,1 L`, `ε_vel = 0,5%`, `ε_Qtc = 0,005`) aplicam-se **exclusivamente neste passo**:
       - `musical`: `passbandRipple_dB [min]` ➔ `groupDelayPeak_ms [min]` ➔ `|Qtc - 0,7071| [min]` (em `sealed`, `ε_Qtc = 0,005`) ou `F3_Hz [min]` ➔ chave canônica final.
       - `subgrave`: `F3_Hz` / `F3_low_Hz [min]` ➔ `passbandRipple_dB [min]` ➔ `usableSensitivity_dB [max]` ➔ chave canônica final.
       - `spl`: `usableSensitivity_dB [max]` ➔ `Vb_L` / `Vtotal_L [min]` ➔ `portVelocityMargin_ref_pct [max]` (quando aplicável) ➔ chave canônica final.
     - **Chave canônica final completa por topologia e variante (ordem total exata sem `ε`, campos ausentes = `null`):**
       - `sealed`: `('sealed', Vb_L [min], Fc_Hz [min])`
       - `bass-reflex`: `('bass-reflex', Vb_L [min], Fb_Hz [min], portCount [min], portArea_cm2 [max], portLen_cm [min])`
       - `planar` (`square`|`triangle`|`round`, `sealed`|`vented`): `('planar', planarShape, rearMode, Vb_L [min], Fb_Hz_or_null [min], throatArea_cm2 [max], mouthArea_cm2 [max], hornLen_cm [min], portArea_cm2_or_null [max], portLen_cm_or_null [min])`
       - `bp4`: `('bp4', Vtotal_L [min], Fb_Hz [min], Vf_L [min], Vr_L [min], portF_Area_cm2 [max], portF_Len_cm [min])`
       - `bp6` (paralela): `('bp6', Vtotal_L [min], Fb_Hz [min], FbVr_Hz [min], Vf_L [min], Vr_L [min], portF_Area_cm2 [max], portF_Len_cm [min], portR_Area_cm2 [max], portR_Len_cm [min])`

---

### Estágio 4 — Operational Limits (`BF-WF-005`)

- **Implementação real `v1.4` (`e019de5`):** `03c:1364–1371, 1748–1804`, `01:180–427`, `08-electrical-dsp.js:4–359`.
- **Classificação rigorosa dos critérios implementados e alvo (`BF-WF-005`):**

| Critério / Limite | Origem e Classe | Domínio de Validade | Unidade / Condição | Configurável? | Efeito Real `v1.4` | Efeito Alvo `v1.5` |
|---|---|---|---|---|---|---|
| `Xpk <= Xmax` (`EXCURSION_OVER_XMAX`) | Mecânica física / fabricante | Senoidal permanente (`x_pk = √2·x_rms`) | `mm` (pico) | Fixo (por driver) | Badge + Seção 8 A4 (não bloqueia) | Bloqueia `APPROVED_FOR_BUILD` (`INFEASIBLE`) |
| `5%` / `7% Mach` (`PORT_AIR_VELOCITY_*`) | Critério de plataforma (`BF-MASTER §10`) | Dutos com escoamento `v_rms` | `m/s` (% `c(T)`) | Configurável (`5%` aviso / `7%` crítico) | `>7%` pede `confirm()` em `07a` | Bloqueia `APPROVED_FOR_BUILD`; diagnóstico exige exceção explícita |
| `Strouhal < 1,0` / `fPipe1 < 400 Hz` / `AR > 8:1` | Heurística aerodinâmica (`EQ-PRT-11`, `C`) | Geometria de duto | Adimensional / `Hz` / razão | Configurável | Apenas aviso (`warn`) | Apenas aviso (`warn`; nunca garantia de silêncio) |
| Ampacidade (`NBR 5410 Tab. 36 B1`) | Norma técnica ABNT | Cobre PVC 70 °C, 2 condutores | `A` vs bitola `mm²` | Fixo (norma) | `lastElectricalAudit` (não bloqueia) | Bloqueia `APPROVED_FOR_BUILD` (`ELE_CABLE_AMPACITY`) |
| `Z_total >= Z_min_amp` | Limite declarado do amplificador | Carga mínima em `Ω` | `Ω` (atual `0,5 Ω` hardcoded) | Configurável por amp (`v1.5`) | `lastElectricalAudit` (`0,5 Ω` fixo) | Bloqueia `APPROVED_FOR_BUILD` quando `< Z_min_amp` |
| `EPDR` (`ELE_EPDR_SOA_STRESS`) | Modelo analítico (`EQ-SYS-12`, fonte `B` pendente) | Carga reativa / SOA | `Ω` (`< max(1, 0,5·Z)`) | Configurável | Apenas `warn` | `warn` / diagnóstico SOA com ressalva de fonte `B` |
| `P_amp > 2·Pe` / Queda DC `> 5%` / `estCoilC > 250 °C` | Limiares legados / heurísticos (`#elMeasV` condicional) | Sistema automotivo / DC | `W`, `%`, `°C` | Configurável | `lastElectricalAudit` (não bloqueia) | Aviso explícito ou bloqueio configurável, rotulado como heurístico |
| `FIS_PASSIVITY_VIOLATION` / `DSP_HPF_GE_LPF` | Consistência matemática / DSP | Toda simulação | `Re(Z) >= 0` / `HPF < LPF` | Fixo | Badge + A4 (não bloqueia) | Bloqueio duro (`BLOCKED` — erro de modelo/entrada) |

---

### Estágio 5 — Protection Optimization (HPF Mínimo e Proteção Integral) (`BF-WF-003`)

- **Implementação real `v1.4` (`e019de5`):** `computeOptimalHpfHz()` (`03a:369–435`), Etapa 2.5 (`03a:485–534`), aplicação (`03a:558–576`, `09:578–587`, `03c:1398–1736`), `elLimProfile` apenas sugerindo `Attack`/`Release` (`08:297–301`).
- **Lacunas reais `v1.4`:**
  1. Sem `currentCurves.G8_ConeExcursion` ou `Xmax <= 0`, retorna `needed: false` sem sinalizar `UNVERIFIED`.
  2. Se nenhum `fTry <= fHiSearch` atender `subCeiling`, retorna `fHiSearch` silenciosamente com `xSubPeak: subCeiling`.
  3. Pula `boxType === 'sealed'` (`03a:561`, `09:582`) mesmo quando `needed === true`.
  4. Ignora `Pe`, `Z_min` do amplificador, `EPDR` e velocidade do duto (`G9`).
- **Contrato alvo `v1.5` (`BF-WF-003`):**
  - **Estado tri-state obrigatório (`hpfStatus`):**
    - `'FEASIBLE'`: solução encontrada e verificada dentro de `[fMinSearch, fMaxSearch]` para o filtro fixo (`filterType`).
    - `'INFEASIBLE'`: domínio integralmente testado sem nenhuma frequência admissível.
    - `'UNVERIFIED'`: ausência de curvas válidas ou de `Xmax > 0`.
  - **Regra de seleção:** `hpfSelected` só contém frequência (`Hz`) quando `hpfStatus === 'FEASIBLE'`; nos estados `'INFEASIBLE'` e `'UNVERIFIED'`, `hpfSelected` é obrigatoriamente `null` (o melhor ponto testado pode ser exposto apenas em `hpfCandidate`).
  - **Tupla operacional completa (sem confundir tensão com potência ativa constante):**
    `(excitationMode, sourceVoltageRmsV, nominalRefPowerW, sourceImpedanceOhm, activePowerAtPeakW, filterType, hpfCandidate, hpfStatus, hpfSelected, F3_sistema, xMaxPredictedMm, xMaxFreqHz, xMaxMarginPct, infeasibilityReason)`.
  - **Proteção integral:** o estágio só pode declarar o sistema protegido quando `hpfStatus === 'FEASIBLE'` **e** `Pe`, limites do amplificador (`Z_min`, `P_amp`) e velocidade no duto (`G9`) também estiverem dentro dos limites aprovados.

---

### Estágio 6 — Installation Environment

- **Implementação real `v1.4` (`e019de5`):** `ENV_PROFILES`, `setAnalysisEnvironment()` (`01:515–534`), `parseRoomGainProfile()` (`01:1113–1144`), `t_cabin_db` e `G14_RoomGain`/`G15_SPLinRoom` (`03c:1407–1409, 1805–1868`), `hasImportedRoomGain` (`03c:1977`).
- **Invariante verificada:** `setAnalysisEnvironment()` alterna `analysisEnv` (`'automotive' | 'architectural'`) e redesenha sem chamar `recalculate()` e sem modificar `G1..G4`, `G6`, `G8..G13` ou `spl_1w`.
- **Lacunas reais `v1.4`:** usa `analysisEnv` (não `presentationProfile`); único slot `importedRoomGainProfile` sobrescreve sala e cabine; faltam `environmentModelId`, `environmentModelVersion`, `environmentDataSource` (`imported_unverified` por padrão para arquivos externos) e registro no Dossiê A4 (`07a:18–20`).
- **Contrato alvo `v1.5`:** separar `presentationProfile` (UI) de `installationEnv` (`'open_field' | 'room' | 'cabin'`); anexar descritor de proveniência por curva (`BF-MASTER §7.2`); segregar perfil importado por ambiente e registrá-lo no Dossiê A4.

---

### Estágio 7 — Final Validation & Export Gate (`BF-WF-001`)

- **Implementação real `v1.4` (`e019de5`):** `05b-cad-validator.js`, `05c-cad-routing-bom.js` (`L1188–1335`), `06-cad-pgs-3d.js` (`G01–G12`), `06d-cad-collider.js`, `07a` (`checkCadExportGate` `L498–517`), `07b`, `07c`.
- **Comportamento real `v1.4`:** `checkCadExportGate()` bloqueia apenas `lastBuildPack.validation.valid === false` (onde apenas `G04`, `G08` e `G09` de `G01–G12` propagam de `06` para `05c`) e pede `confirm()` apenas em `PORT_AIR_VELOCITY_CRITICAL` (`CAD-06`). Violações físicas críticas (`EXCURSION_OVER_XMAX`, `DSP_HPF_GE_LPF`, `FIS_PASSIVITY_VIOLATION`), elétricas (`lastElectricalAudit`) e os outros 9 checks PGS (`G01–G03`, `G05–G07`, `G10–G12`) não bloqueiam exportação.
- **Contrato alvo `v1.5`:**
  1. Propagar **todos** os checks críticos de `G01–G12` para `lastBuildPack.validation.valid`.
  2. Emitir autorização em 3 níveis consistentes com a §1.3:
     - `BLOCKED`: `GEOMETRY_CRITICAL`, qualquer check `G01–G12` crítico, `FIS-02`, `DSP_HPF_GE_LPF`, `FIS_PASSIVITY_VIOLATION` ou estado `STALE`.
     - `APPROVED_FOR_BUILD`: zero violações de barreiras duras (`Xpk <= Xmax`, velocidade `<= limite`, `NBR 5410`, `Z_min_amp`, `Pe`, CAD `G01–G12`).
     - `DIAGNOSTIC_EXCEPTION_NOT_FOR_BUILD`: permitido apenas se houver recurso explícito de exportação diagnóstica, gravando carimbo obrigatório `"EXCEÇÃO DIAGNÓSTICA — NÃO APROVADO PARA FABRICAÇÃO/OPERAÇÃO"` e lista de barreiras violadas no payload (`.json`, Dossiê A4, `.FCMacro`), sem jamais aprovar o projeto.

---

## 4. Matriz de Rastreabilidade e Lacunas (`e019de5` / Gate `6083d1c`) (`BF-WF-008`, `BF-WF-009`)

> Estados de maturidade seguem estritamente `BF-MASTER §6`. Gate `39/39 PASS` validado no commit `6083d1c` (`e019de5` alterou apenas UI/estilos, sem alteração em lógica, testes ou scripts).

| ID | Requisito | Implementação (`e019de5`) | Teste real (`scripts/gate.js`, validado em `6083d1c`) | Evidência / Escopo verificado | Estado de maturidade | Observações / Lacunas | Versão-alvo |
|---|---|---|---|---|---|---|---|
| `WF-01` | E1: Validação T/S, variantes e proveniência de drivers | `02-drivers-bridge.js`, `src/db/app.js`, `08b-zma-metrology.js` | `bfrd-catalog`, `forensic-lote2-drivers-db`, `forensic-db-cadastro`, `forensic-sim-driver-load` | Regras T/S, `factoryCount`, separação por `znom`/`reference_id` | `Testada` | Falta `driverKey` único, mapeamento `DRV-A..DRV-E` e persistência metrológica em `saveExtractedTsToDb()` | `v1.5` |
| `WF-02` | E2: Referência `2π / 1 W / 1 m` e separação `G4_raw` vs `spl_1w` | `00-constants.js`, `03c:622-624,1923` | `constants`, `forensic-charts-canvas`, `guardian` S4/S27 | `K_SPL`, `c(T)` (`EQ-ATM-04`, fonte B), `G4_raw` sem DSP nos 4 ramos | `Testada` | Falta `meta` explícito (`thevenin_re_1w`); UI rotula `G4_raw` como `1W`; `ρ(T)` ar seco; `ΔT`/delay vazam | `v1.5` |
| `WF-03` | E3: Síntese de alinhamento e fronteira de Pareto | `03a-auto-design-ports.js`, `09-shell-wizard.js` | `forensic-auto-design`, `forensic-wizard-f6`, `guardian` S24 | `QL=7` default, `round->flared->slot`, `BP6 Série` bloqueada | `Testada` | Custo escalar único sem Pareto; sem barreiras duras; `QL` ausente em selada (`v2.0`) | `v1.5` (`v2.0` `QL`) |
| `WF-04` | E4: Limites físicos/aerodinâmicos (`Xmax`, `5%/7% Mach`, `G6_SPLMaxReal`) | `03c:1767-1804`, `01:180-427` | `forensic-electrical-dsp` (`ELE-FOR-001`), `forensic-smart-collider`, `guardian` S25/S28/S37 | `G6_SPLMaxReal` sem dupla contagem de `Z(f)`, `5%/7% Mach` | `Testada` | Violações físicas `critical` (exceto `CAD-06`) não bloqueiam; domínio senoidal implícito | `v1.4` / `v1.5` |
| `WF-05` | E4: Auditoria elétrica classificada (`NBR 5410`, `Z_min`, `EPDR`) | `08-electrical-dsp.js:4-359`, `03c:1364-1371` | `forensic-electrical-dsp` (`ELE-FOR-001..006`), `guardian` S28/S30/S34/S35 | NBR 5410 Tab. 36 B1, loop `2L`, consistência EPDR (`EQ-SYS-12`, fonte B pendente) | `Testada` | `lastElectricalAudit` desconectado do gate; `0,5 Ω` fixo; `estCoilC` condicional a `#elMeasV` | `v1.5` |
| `WF-06` | E5: HPF mínimo tri-state e proteção integral | `03a:369-435,485-534` | `forensic-auto-design` (`AUTO-004`), `forensic-lote4-physics-charts`, `forensic-wizard-f6` | Busca `1 Hz`, `subCeiling`, Stage 2.5 | `Testada` | Falta `hpfStatus` (`FEASIBLE`/`INFEASIBLE`/`UNVERIFIED`); pula `sealed`; ignora `Pe`/duto/amp | `v1.5` |
| `WF-07` | E6: Ambiente (`automotive`/`architectural`) e imutabilidade `2π` | `01:515-534`, `03c:1407-1409,1805-1868` | `guardian` S12/S34.4, `forensic-factory-defaults`, `forensic-zma-metrology` (`MET-FOR-004`), `forensic-faseB` | `setAnalysisEnvironment()` preserva `G1..G4`, `G6`, `G8..G13`; sanitização `.frd` | `Testada` | Falta `presentationProfile` vs `installationEnv`, proveniência por curva, segregação e nota no A4 | `v1.5` |
| `WF-08` | E7: Colisões CAD 3D e paridade WebGL/exportadores PGS (`6083d1c`) | `05b-cad-validator.js`, `05c`, `06-cad-pgs-3d.js`, `06d-cad-collider.js` | `cad-matrix` (`172/172` em `6083d1c`), `forensic-smart-collider`, `forensic-lote1-cad-p0`, `guardian` S13-21,S29 | `172/172` cenários de colisão 3D e geometria PGS + bloqueio `G04`/`G08`/`G09` | `Validada (geométrica)` | Escopo restrito a colisões/PGS testados em `cad-matrix`; `G01–G03`, `G05–G07`, `G10–G12` ainda não propagam bloqueio p/ `validation.valid` | `v1.4` / `v1.5` |
| `WF-09` | E7: Portão de exportação (`APPROVED_FOR_BUILD` vs exceção) | `07a-export-dossier-json.js`, `07b-export-dxf-obj.js`, `07c-export-freecad.js` | `forensic-flow-to-pdf`, `forensic-cad-exporters`, `guardian` S36/S37/S41/S42 | Bloqueio em `GEOMETRY_CRITICAL` e confirmação em `CAD-06` | `Testada` | Falta separar `DIAGNOSTIC_EXCEPTION_NOT_FOR_BUILD`, bloquear `lastElectricalAudit` e invalidar por `projectStateRev` | `v1.5` |

---

## 5. Ordem de Execução das Melhorias Contratuais (`v1.5`)

Após a homologação documental desta **Etapa 1 (`BF-ENGINEERING-WORKFLOW-01`)**, qualquer alteração de código será executada em etapas separadas sob `BF-MASTER v1.0`:
1. Fechar proveniência completa (`driverKey`, registro metrológico, `DRV-A..DRV-E`, `referencePowerMode`, separação `G4_raw` vs `spl_1w`, descritor ambiental por curva).
2. Implementar `projectStateRev` + invalidação automática de dependentes e corrigir Estágio 5 (`hpfStatus` tri-state, tupla completa e proteção integral).
3. Unificar o `Final Validation Gate` (`G01–G12` completos, `lastElectricalAudit`, barreiras físicas duras e estado `DIAGNOSTIC_EXCEPTION_NOT_FOR_BUILD`).
4. Evoluir o Estágio 3 para filtro de barreiras duras + fronteira de Pareto não-dominada.
