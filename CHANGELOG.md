# Changelog — BassForge SUITE

Todas as mudanças relevantes do projeto. Formato inspirado em *Keep a Changelog*;
versionamento semântico. Artefatos são HTML autocontidos, sem dependências de build externas.

---

## [Não lançado]

### Adicionado
- **Otimizador Físico Multi-Variável (`src/sim/03e-enclosure-optimizer.js`)**: síntese acoplada para BP6 (4D: `VR`, `VF`, `FbR`, `FbF`), BP4 (3D: `VR`, `VF`, `Fb`), Bass-Reflex (2D) e Selada (1D) com barreira rígida de `Xmax`, piso geométrico 3D de divisória, metas opcionais (`FL`, `FH`, `F3`, `Vol. Máx`) e preservação do tipo de duto escolhido (`slot_wall`, `round`, `flared`, etc.).
- **Smart Port Solver (`src/sim/05d-port-solver.js`)**: resolução automática de problemas aerodinâmicos e geométricos de dutos priorizando diâmetros comerciais em dutos circulares, além de suporte a duto régua e triângulo de canto.
- **BP6 com altura independente no duto traseiro (`slotHVr`)**: suporte completo em física (`03a`/`03b`), CAD 2D/3D (`05c`/`06`/`06c`) e exportador FreeCAD (`07c`), com agrupamento visual dedicado para câmaras `VF` e `VR` nas abas `Caixa` e `Duto`.
- **Faixa útil `-3 dB` em Band-Pass (`#1 Normalized Amplitude`)**: destaque sombreado da banda passante com marcações `FL`/`FH` alinhadas no topo exclusivamente para `BP4`/`BP6`.
- **Curadoria de 10 exemplos calibrados do catálogo**: 1 driver real por variante de gabinete no seletor de presets.
- **Suporte completo SVC/DVC (`N+N`) e acoplamento multi-driver**: entrada direta `2+2`, `4+4`, `8+8` no Banco de Drivers, migração automática de metadados DVC, exibição no relatório PDF A4 e sincronização de impedância/EPDR/`f_couple` no Simulador.
- **Assembly Engine v1.0 & paridade CAD 50/50**: 50 moldes de gabinete provados em FreeCAD 1.1.4, protocolos `BF-CAD-PROT` (Selada, Dutada, BP4/BP6, Planar/Free-Air), Planar Euclides com recuo de duto acoplado ao TMM e slider em tempo real de `Pico λ/4 (Hz)`.
- **Regressão PWA (`PWA-UPD-01..05`)**: detecção de deploy de mesma versão via `ETag`/`Last-Modified` em `index.html`, manifesto *network-first* e ação de verificação centralizada no menu `Ajuda`.

### Alterado / Refatorado
- **Modularização CAD abaixo do teto de 105 KB (`Suite 32`)**: extração de `src/sim/06e-cad-views-2d-3d.js` (~54 KB) a partir de `src/sim/06-cad-pgs-3d.js` (~51 KB) e normalização da indentação de `src/sim/template.html` (`107.392 B → 100.385 B`, ~7 KB de folga).
- **Reorganização da interface desktop**: menu superior unificado, modal consolidado de Preferências, botão de recolher painel lateral ao lado de `Transdutor / T/S (F2)`, bloqueio de drivers `INCONSISTENTE (> 10%)` na ponte DB→Simulador e acabamento padrão MDF / PU Preto com Raio-X desligado por padrão.
- **Alinhamento documental**: sincronização de `AGENTS.md`, `README.md`, `engineering/ARCHITECTURE.md` e `engineering/bfrd/GOLDEN_MASTER.md` com o estado real (`31` módulos JS em `src/sim/`, `1.071` drivers, `50` etapas no `gate.js` e baseline `GM-BFRD-01-v2`).

---

## [2.0.0] — 2026-12-27 (major — paridade física v2.0 e baseline `GM-BFRD-01-v2`)

### Alterado (Lotes A–C em `release/v2.0`)
- **Lote A — Arquitetura, Atmosfera Global e Selada (`6e770c8`, `4bcfb80`, `2dd276c`)**:
  - Split de `src/sim/03c-physics-solver.js` em `03c` + `03d-physics-curves.js` (folga confortável abaixo do teto de 105 KB).
  - **`WP-18`**: atmosfera unificada no Padrão Científico Global (ISO 2533 / IEC / NIST ar seco @ `20 °C`, `101325 Pa`, `ρ0 = 1,204085 kg/m³`, `c0 = 343,236761 m/s`, `BFRD-01 Vas = 28,985382 L`) e correção de sinal em `f3SecondOrder` (`SEALED-002`: `35,78 → 57,98 Hz`, erro `0,00e+0%`).
  - **`PAR-FOR-005` & `PAR-FOR-006`**: perda paralela `QL` ancorada em `Fc` em caixas seladas (`03d-physics-curves.js`, `sealed.js`, `free-air.js`), paridade App × Satélite `5,38e-14%` em `QL = 7`.
- **Lote B — Paridade Física (`a0cd36c`)**:
  - **`PAR-FOR-001` / `FA-CRIT-01`**: `Z_Le(jω)` na corrente motriz de `bass-reflex`, `sealed` e `free-air` (`03d-physics-curves.js`, `03c-physics-solver.js`, `09-shell-wizard.js` com `hpf` alinhado à barreira `Xmax`). Paridade @ `1 kHz` (`Le = 0,8 mH`): `ΔG4 = -0,0000 dB`, `ΔXpk = 0,0050%`.
  - **`PAR-FOR-002`**: correção de extremidade de dutos circulares unificada para `k · D` em `vented.js`/`bp4.js`/`bp6.js`, `bfrd-golden-master.test.js` e fixtures `BR-001`, `BP4-001`, `BP6-P-001` (`expected_hash` preservados, erro `0,00e+0%`).
  - **`FA-CRIT-02`**: `spl_rel_db` desacoplado de `1000 Hz` via `splRefPassband2Pi` em `quantities.js` nos 5 solvers satélites (`BP4-001 @ 60 Hz = +4,9814 dB`).
- **Lote C — Planar Flare & Baseline `GM-BFRD-01-v2`**:
  - **`PAR-FOR-004`**: segmentação ABCD (`M = 16`) para `flare_type` (`conical` / `exponential`) e impedância de radiação de boca escalada por `Z0_mouth = ρ0·c0 / S_mouth` em `tools/bfrd-reference/physics/planar-horn.js` (mantendo `'beranek'` default e `'exact'` Bessel/Struve opt-in).
  - Baseline `GM-BFRD-01-v2` publicada (`BFRD-01-CONTRACT.md` Adendo v2.0, `VERSIONS.json` estágio `v2.0`, 9 fixtures promovidas).

---

## [1.5.0] — 2026-12-27 (minor — endurecimento e conformidade v1.5, Lotes 0–5)

### Adicionado e Corrigido (Lotes 0–5 sobre os 11 protocolos `BF-*` congelados em `5ad6679`)
- **Lote 0 (`2be348c`)**: validação *fail-closed* em `tools/bfrd-reference/io.js` e módulos físicos (`FA-CRIT-03`, `SEAL-CRIT-03`, `PLN-CRIT-11`, `frequency_grid.type === 'explicit'`, `ql_mode`/`ql_value`, `radiation_model`), parsing estrito `FIS-02` em `03c-physics-solver.js`, `driverKey`/proveniência `DRV-A..E`, persistência metrológica `saveExtractedTsToDb` e `projectStateRev` (7 sub-revisões + `BF_INVALIDATION_MATRIX`).
- **Lote 1 (`f1dba93`)**: barreira não compensável `Xpk <= Xmax` (`ALN-CRIT-02`), `computeOptimalHpfHz` tri-state (`FEASIBLE` | `INFEASIBLE` | `UNVERIFIED`) com tupla de 14 campos (`ALN-CRIT-05`), `Stage 7 Gate` (`G01–G12` + `lastElectricalAudit` + `BF_DIAGNOSTIC_EXCEPTION_STAMP`) e listeners delegados `change` para `bumpProjectStateRev`.
- **Lote 2 (`a7ce9a3`)**: fronteira de Pareto estrita + `bfQuantizeIndex` + `selectAlignmentCandidate`, interpolação log-frequência (`lerpLog`) para `f3`/`fL`/`fH`/`F3_sys`, raio individual de boca `dEndM * 0.5` (`BR-CRIT-03`), velocidade `v_rms` em `autoSizeBandPassPorts` (`ALN-CRIT-06`), limpeza de HPF/LPF obsoletos em `selectTopology` e `qScaleBp6`.
- **Lote 3 (`b8969b7`)**: bloqueio de `bp6_series` em `applyProjectData`, remoção de `P_PORT_SERIES` morto, validação de `airVelVr` em `05b-cad-validator.js`, metadados `referencePowerMode`/`radiationSpace`/`radiationModel`/`FREE_AIR_ISOLATION` e banner diagnóstico no dossiê A4 (`07a`).
- **Lote 4 (`6c9469f`)**: governança de gráficos `BF-PROT-GRAPHS` (`GRF-T01..T16`) — `buildCurveDescriptor`, `evaluateRefACompatibility`, `compareSeriesOnCommonGrid`, `formatPinnedTag`, `buildExportSidecarManifest` (`.frd`/`.zma`), unidade `dB-SPL` em `G2`/`G5`/`G6`/`G10`, `G6_SPLMaxReal` em overlays `spl_box`/`spl_car`, `hasDspFilter` via `dspApplied.filters`, persistência de `expandedLogY` e `dpr = 1` em exportação PNG.
- **Lote 5 (`e7106e8`)**: suíte formal das exceções `s^m` (`SEAL-EXC-001`, `BR-EXC-001`, `BP4-EXC-001`, `BP6-EXC-001`, `FA-EXC-001`) em `tests/forensic-lote5-v15.test.js` e reconciliação documental de `EQ-ELE-03` em `docs/SCIENCE-TRACEABILITY.md` (**ABNT NBR 5410 Tabela 36 / IEC 60364-5-52** via `computeNormativeAmpacityA`).
- **Evidência**: `node scripts/build.js` + `npm test` → gate **45/45 PASS**; todos os 6 commits da série (`2be348c`..`e7106e8`) assinados (ED25519) e verdes em `Guardian`, `CodeQL` e `Pages`.

### Adicionado (decisões A3/A5 e higiene de CI — 2026-12-27, pós-v1.4.1)
- **A3 — auditoria dos ambientes 20 °C**: novo `docs/A3-ENVIRONMENT-AUDIT.md` mede os três ambientes divergentes (`BF_ATMO_REF` 1,205585/343,370064; `GM-BFRD-01-v1 REF_ENV` 1,204/343,37; `BFRD-01.json` 1,2041/343,2) e o impacto em `ρc²` (−0,132 % / −0,222 %) e em `K_SPL` (−0,0057 / −0,0075 dB). **Decisão: manter `GM-BFRD-01-v1` e `BFRD-01.json` congelados**; qualquer unificação futura exige nova baseline identificada (`GM-BFRD-01-v2`). Novo `WP-18` em `docs/PHASE-2-PLAN.md` (P1, pós-v1.5).
- **A5 — deduplicação de `04-charts`**: novo `WP-17` (`WP-CHARTS-CONSOLIDATION`, P2) em `docs/PHASE-2-PLAN.md` — inventariar Small 1973, `_evalZLe` e Helmholtz duplicados em `04-charts-canvas.js`, definir implementação autoritativa no Physics Core, testes de equivalência numérica e preservação dos contratos visuais. **Não implementado no patch v1.4.1.**
- **Landing experimental**: `origin/landing/solution-first-refresh` já existe como branch independente (4 commits, topo `731163f`); a `main` mantém `landing-v2.html` local ignorado (`.gitignore`) como prévia, sem promoção. Resíduos na pasta pai (`bassforge-lote1.patch`, `lp2-*.png`) foram preservados sem alteração (fora do repositório; patch é diff de HTML gerado da v1.4.0).
- **CI / Dependabot**: PRs #7, #8 e #10 validados individualmente com CI verde e mergeados em sequência — `actions/checkout@v7`, `actions/setup-node@v7`, `github/codeql-action@v4` (`85154af`, `ad6be2b`, `1b8158e`).
- **Release v1.4.1**: `faa106c` + tag anotada `v1.4.1`; workflow **BassForge Release** concluído com sucesso e GitHub Release `v1.4.1` publicado em 2026-12-27 (`https://github.com/Claudiogittec/bassforge-suite/releases/tag/v1.4.1`).

---

## [1.4.1] — 2026-12-27 (patch — correções de consistência física e governança)

### Alterado (varredura sincronizada da equipe — 2026-12-27)
- **A1 (autofix CAD alinhado à atmosfera do projeto — WP-12)**: `src/sim/05a-cad-floors-autofix.js` deixa de usar `c = 339,8 m/s` e `kEnd` hardcoded (0,732/0,850/1,343/1,343). `bfSlotHelmholtzCoefs` usa `getProjectAtmosphere().c` (m/s) por padrão; `bfSlotAreaForLv`/`bfSlotLvCm` aceitam `c` opcional; todo `kEnd` delega a `portEndCorrection(portType)` (`03a`); `bfResolvePlanarAutoC4` passa `cVal` explícito. Em 20 °C, `Δc = −1,04%` → `Δárea ≈ −2,1%` a mesmo `Lv` (antes 339,8 m/s em vez de 343,37 m/s).
- **WP-07 (fechamento)**: `K_SPL = ρc/(2π·4e-10)` inline em `02-drivers-bridge.js` e `08b-zma-metrology.js` (2 sítios) passa a usar `splConstantFromRhoC(ρ, c)` de `00-constants.js`; nenhum valor numérico muda.
- **Regressão**: `tests/port-end-correction.test.js` §8 (paridade 05a × 03a no `Lv` a 20 °C, dependência de `c(T)`, ausência do literal 339.8 e uso de `portEndCorrection()`).
- **Governança ressincronizada**: `AGENTS.md` (§1: 27 módulos JS = 20 em `src/sim/` + 7 em `topologies/`; §3.2: sliders restritos a `vbRange`/`vrRange`/`fbVrRange`/`fbRange`, contrato da Suíte 3 do Guardian), `README.md` (43 suítes + 4 sub-suítes BFRD-01), `docs/PHASE-2-PLAN.md` (nota de status 2026-12-27 e §6 de fechamento do A1), `implementation_plan.md` e `task.md` (bloco 2026-12-27; estado real: gate 39/39, Guardian 43/43, HEAD `5ad6679`).
- **Evidência**: `node scripts/build.js` + `npm test` → gate **39/39 PASS**; `node tests/guardian.test.js` → **43/43** + 4 sub-suítes BFRD-01.

### Documentado (homologação BF-PROT — Etapas 0–7, 2026-12-23 a 2026-12-27)
- `docs/BF-MASTER.md` (Etapa 0), `docs/BF-ENGINEERING-WORKFLOW-01.md` (Etapa 1), `BF-PROT-DRIVER` (Etapa 2), `BF-PROT-SEALED` (Etapa 3), `BF-PROT-BASSREFLEX` (Etapa 4), `BF-PROT-BP4`/`BP6`/`PLANAR`/`FREEAIR` (Etapa 5), `BF-PROT-ALIGNMENT` (Etapa 6) e `BF-PROT-GRAPHS` (Etapa 7) homologados e congelados como v1.0 sobre os commits `bb120c8`…`5ad6679`. Os contratos-alvo v1.5 descritos nesses documentos **não** estão implementados no código v1.4.
- Auditoria de render 2D/3D de 2026-12-20 (Suíte 43 / WebGL context-loss / aba Verificação ao vivo) registrada em `task.md`.

### Alterado (limpeza visual dos gráficos de duto e atraso de grupo)
- **Removidas as curvas pontilhadas de referência** dos gráficos `#9 Port Air Velocity` (`St=1.0 (heur.)`) e `#13 Group Delay` (`1 ciclo` e `Futtrup`) em `src/sim/04-charts-canvas.js`. Os limites horizontais (`5%/10% Mach`, `20 ms`) e os avisos/leituras numéricas permanecem inalterados; nenhuma fórmula, limiar ou curva principal mudou.

### Adicionado (radiação de boca planar exata opt-in - WP-13)
- **Novo modelo de radiação `exact` (`KB-05-EQ-005`)** em `src/sim/03b-physics-bp-planar.js` (`planarRadiationImpedance`): pistão circular em baffle infinito 2π com `R/Z0 = 1 − 2J1(2ka)/(2ka)` e `X/Z0 = 2H1(2ka)/(2ka)` (Struve de ordem 1), J1/Struve por série para `2ka ≤ 20` e expansão assintótica acima. Selecionável por `planarRadiation` (`'beranek'` default | `'exact'`), sem alterar nenhuma curva padrão.
- **Espelho BFRD-01** (`tools/bfrd-reference/physics/planar-horn.js`) ganha as mesmas funções e aceita `geometry.planar_radiation` opcional (default `beranek`); **UI** ganha o seletor `wlPlanarRadiation` (padrão Beranek), persistido no projeto.
- **Desvio medido** em `docs/PLANAR-RADIATION.md` (`tools/planar-radiation-deviation.js`, 8 casos): no caso de referência a aproximação de Beranek superestima o SPL em **1,29 dB @200 Hz**, **1,89 dB @300 Hz** (pior −2,14 dB @241 Hz) e <0,05 dB até 100 Hz; erro em `R` **−21,2%** (`ka=1`) e **−35,5%** (`ka=2`), em `X` −11,3% (`ka=1`) e +8,7% (`ka=2`). Na matriz o pior é −3,30 dB @334 Hz (triângulo + selada).
- **Novo `tests/planar-radiation.test.js`** (oráculos `scipy.special` para J1/Struve, limites `ka→0`, opção/fallback, paridade com o espelho, envelope A-3 e fingerprint do documento), incorporado ao gate como etapa `planar-radiation` (agora **19/19**). `beranek` continua padrão; `R-27` segue 2ª mão.

### Alterado (rastreabilidade de `kEnd` + acoplamento de dutos - WP-12)
- **Origem dos coeficientes de extremidade conferida na cópia local de `R-14` (`DUTOS.pdf`)**: `round`/`slot` `0,732` = `0,465·(π/2) = 0,7304` (1 boca flangeada + 1 livre, eq. 1.14–1.23) → Classe B; `flared` `0,850` ≈ `8/(3π) = 0,8488` (2 bocas flangeadas — hipótese de projeto) e `slot_wall`/`triangle` `1,343` = coeficiente empírico `b = 1,34312` da eq. (1.86) (D = 10 cm, Vb = 250 L, em par com `a = 38993`) → **Classe C** (sem derivação geométrica para a geometria aplicada). Nenhum valor numérico mudou.
- **Nova `portEndCorrection(portType)`** em `03a` centraliza a tabela de `kEnd`; `computePortGeometry` passa a expor `dEndM` e `deltaLM` no retorno, documentando `d`: diâmetro individual (circular), `Deq = 2√(Sp/π)` de área (slot — não `Dh`) e `Deq` de um triângulo (triangle).
- **Acoplamento mútuo avaliado**: `R-14` (eq. 1.58–1.70) despreza explicitamente a alteração de `L_c` entre dutos múltiplos; o código mantém o regime desacoplado (cada boca com seu `dEndM`) e o declara como limitação — sem termo empírico novo.
- **Novo `tests/port-end-correction.test.js`** (tabela `kEnd`, identidades numéricas, `d`, `ΔL`, `L_eff = L_v + ΔL` e origem documentada), incorporado ao gate como etapa `port-end-correction` (agora **18/18**).

### Alterado (Strouhal heurístico + `R_curv` — WP-11)
- **`St < 1` reclassificado como indicador heurístico** (classe C, não fronteira física) no solver (`03c`), no aviso `G9` (`01-presets-analysis`) e na telemetria do duto; a UI deixa de afirmar "vórtex/compressão" e "escoamento oscilatório crítico" como fato. Fórmula e limiar numérico inalterados.
- **Novo `portEndCurvatureRadius(portType, portRadiusM)`** em `03c`: expõe `meta.rCurvM`/`meta.rCurvVrM` (`flared` → raio do duto; aresta viva/slot/triangle → 0) e o aviso `G9` cita o tipo de duto e o `R_curv` aproximado; o rótulo da curva de referência em `G9` passa a "St=1.0 (heur.)".
- **Novo `tests/strouhal.test.js`** (fórmula de Strouhal, `R_curv`, linguagem heurística e exposição no `meta`), incorporado ao gate como etapa `strouhal` (agora **17/17**). `R-17` permanece pendente (conceito usado apenas por 2ª mão).

### Alterado (honestidade de rótulo — WP-01)
- **Promessas de segurança sem fonte removidas da UI elétrica**: a mensagem de ampacidade (`src/sim/08-electrical-dsp.js`) deixa de dizer "risco de incêndio / limite seguro" e passa a declarar "ampacidade estimada excedida … estimativa empírica — confirme na tabela do fabricante"; as faixas de EPDR/SOA (`08-electrical-dsp.js`, `01-presets-analysis.js`) passam a citar "limiar de referência" e a remeter ao datasheet do amplificador. Nenhum limiar numérico mudou.
- **Nova etapa do gate `labels-governance`** (`scripts/phase2-audit.js --strict`): o gate passa a falhar se qualquer texto de `src/` voltar a prometer "limite seguro", "SOA seguro" ou "risco de incêndio" sem fonte ancorada.
- **Plano da Fase 2** em `docs/PHASE-2-PLAN.md` (WP-01…WP-16) e inventário `npm run audit:phase2`.

### Alterado (térmico declarado como entrada manual — WP-03)
- O seletor **Bobina ΔT** passa a se chamar "Bobina ΔT (informado)", com nota fixa "ΔT é entrada manual (não é previsão térmica)" e tooltip explicando a ausência de modelo `R_th`/`C_th`; o badge do solver, as mensagens de compressão (`G6`) e o dossiê de obra repetem a mesma marcação. Nenhum número mudou.

### Alterado (perdas do guia planar quantificadas — WP-08 trilha A)
- **Novo `tools/planar-sensitivity.js`**: roda o solver planar real (`03b`) em 16 casos (2 drivers × 2 estilos × 2 túneis × 2 modos de câmara) e gera `docs/PLANAR-SENSITIVITY.md` com a banda de incerteza de `Qp`/`Qt`. Nenhuma fórmula mudou.
- **Medido**: `Qp ∈ [10,60]` desloca a forma ≤ **1,167 dB** e o pico ≤ 0,019 dB; `Qt` 20↔24 desloca ≤ **0,124 dB**; câmara selada ignora `Qp` (0 dB); a razão `Qt`/parede é **17,6×–72,2×** — coerente com `A-1` (15×–74×).
- **Correção de unidade na governança**: `PHASE-2-PLAN.md` e `SCIENCE-TRACEABILITY.md` citavam "15 %–74 %"; é **razão (×)**, não porcentagem. Linhas corrigidas.
- **UI**: o painel de telemetria planar e o tooltip do sintetizador de pico passam a declarar "perda empírica de calibração (`Qt` 20/24, `Qp` 60) — sem fonte primária", com ponteiro para o documento de sensibilidade.
- **Gate** ganha a etapa `planar-sensitivity` (agora 16/16), que falha se o envelope ou a impressão digital do documento divergirem do solver.

### Alterado (constantes unificadas — WP-06/WP-07)
- **Novo módulo `src/sim/00-constants.js`** (abre o bundle em `scripts/build.js`): fonte única de `speedOfSound(T)` (`EQ-ATM-04`), `airDensity(T)` (`EQ-ATM-03`) e `splConstantFromRhoC(ρ, c)` (`EQ-MOT-03`), com clamp de domínio e `BF_ATMO_REF` de 20 °C.
- **19 sítios migrados**: 5 canônicos, 2 equivalentes, 1 legado `331,3` (`03c`), 2 fixos `343,21` (`src/db/app.js`) e os fallbacks `343,37`/`1,205585`. A DB passa a declarar `BF_ATMO_REF` (`c = 343,370 m/s`, `ρ = 1,205585 kg/m³`); Mms/Bl derivados deslocam ≈0,1 % (dentro da tolerância da auditoria).
- **`SPL_1W/1m` do solver unificado** na forma exata `10·log10(k_spl·η0)` = 112,167 dB de base, substituindo `112,4 + 10·log10(η0)`: **+0,233 dB** em todos os SPL absolutos, documentado e coberto por `tests/constants.test.js`.
- **Gate** ganha a etapa `constants` (agora 15/15), que também bloqueia o retorno de `331,3`, `343,21` e `112,4 +`.

### Alterado (cabine declarada heurística — WP-04)
- `G5`/`G7` (`modelNote`), o subtítulo do KPI `F100`, o tooltip do campo `Cabine (m)` e o dossiê passam a declarar o ganho de cabine como **heurístico** (`F100 = c/L`, shelf de pressurização, sem geometria 3D), recomendando o perfil medido importado. Nenhum número mudou.

---

## [1.4.0] — 2026-12-15

### Adicionado (Versionamento Robusto & Rastreabilidade de Build)
- **Gate unificado (`package.json`, `scripts/gate.js`)**: `npm test` / `node scripts/gate.js` executa build parity, validação de versão, todas as suítes BFRD, Guardian e matriz CAD; `npm run test:bfrd` restringe às suítes BFRD/versionamento.
- **Validador de versão (`scripts/version-info.js`)**: `verify` cruza `version.json` ↔ `package.json` ↔ `CHANGELOG.md` ↔ `engineering/bfrd/VERSIONS.json` ↔ artefatos; `--tag vX.Y.Z` valida releases; `show` expõe versão, build id, estágio do contrato e SHA do git.
- **Identidade de build embutida**: `scripts/build.js` injeta `BF_BUILD_ID` (hash determinístico dos insumos de build) e `BF_CONTRACT_STAGE` (`v1.4`) no `index.html`/`drivers-db.html` e em metadados `<meta name="bf-*">`; o BuildPack JSON de obra passa a registrar `buildId` e `contractStage`.
- **Manifesto do contrato (`engineering/bfrd/VERSIONS.json`)**: mapeia BFRD-01 base `1.0`, adendos `v1.1–v1.4`, SPEC `1.0.1` e as suítes de cada módulo, validado contra `CONTRACT.md` e `io.js`.
- **CI de release (`.github/workflows/release.yml`)**: tags `v*` validam `tag == v<version.json>`, rodam o gate completo, extraem as notas via `scripts/release-notes.js` e publicam o GitHub Release; `guardian.yml` passou a rodar também `version-info.js verify` e as suítes BFRD.
- **Suíte `tests/versioning.test.js`** e documentação em `docs/VERSIONING.md`.

### Adicionado (BFRD-01 — Harmonização dos Módulos 1–4)
- **Módulos 1–4 concluídos** em `tools/bfrd-reference/` (CONTRACT §13–§16, adendo v1.4): excitação unificada (`voltage`/`power`/`current` + `Rg`), velocidade RMS, deslocamento RMS/pico, SPL absoluto e potência acústica compactos 2π a 1 m, perdas viscosas opt-in nos dutos, diagnósticos deduplicados e paridade de limites com `vented` em todas as 6 topologias.
- **Módulo 4**: `bp4.js`, `bp6.js` e `planar-horn.js` harmonizados; BP6 mantém piso finito `-600 dB` + `BP6_DEGENERATE_CANCELLATION`; Planar selado declara `air_velocity_m_s = null` + `OUTPUT_UNSUPPORTED`. Suíte nova `tests/bfrd-module4-bandpass-planar.test.js` (8/8).
- Relatório consolidado `engineering/bfrd/reference-projects/validation/comparison-report.json` regenerado com o solver harmonizado (7 projetos, passividade OK).

---

## [1.3.4] — 2026-12-15

### Melhorado (Aproveitamento Total de Tela na Grade 12)
- **Grade 4×3 Responsiva em Altura Total (`src/sim/styles.css`)**: `main` passa a atuar como container CSS (`container-type: inline-size; container-name: sim-main`), fazendo `.charts-grid-12` expandir via `flex: 1 0 auto` e `grid-auto-rows: minmax(186px, 1fr)` em 4 colunas (1060px+), 3 colunas (`<= 1059px`), 2 colunas (`<= 760px`) e 1 coluna (`<= 500px`).
- **Altura Dinâmica dos Canvases (`.chart-canvas`)**: Substituído o `clamp(...)` fixo por `flex: 1 1 0; height: 0; min-height: 138px`, eliminando a faixa vazia inferior em tela cheia (1920×1080) e evitando loop de crescimento vertical no redesenho.

---

## [1.3.3] — 2026-12-15

### Refatorado (Fase Estilo REW & Grade Simétrica 12 Gráficos)
- **Overlays de Fase Estilo REW (`src/sim/04-charts-canvas.js`)**: Fase elétrica ($\angle Z$, `±90°`) exibida diretamente sobre `In Box Impedance` (`G11`) e `Free Air Impedance` (`G3`), e fase acústica (`±180°` com quebra limpa em `±180°`) sobreposta em `Normalized Amplitude` (`G4`), tanto na grade quanto no modo Expandido e exportação PNG.
- **Grade Simétrica 4×3 (`src/sim/01-presets-analysis.js`, `src/sim/template.html`)**: `Architectural` e `Automotive` fecham em **12 cards (`Grade (12)`)**, mantendo `G12` (`Acoustic Phase`) acessível no seletor do modo Expandido.

---

## [1.3.2] — 2026-12-15

### Refatorado (Ordenação da Grade de Gráficos & Catálogo de Drivers)
- **Perfis Architectural e Automotive (`src/sim/01-presets-analysis.js`)**: Reordenada a grade 1..13 conforme prioridade solicitada (`Normalized Amplitude`, `SPL Thermic`, `Max Power`, `Cone Excursion`, `Port Air Velocity`, `In Box Impedance`, `Acoustic Phase`, `Group Delay`, `SPL in Room / SPL in Car`, `Cone SPL`, `Vent SPL`, `Room Gain / Cabin Gain`, `Free Air Impedance`).
- **Catálogo Alfanumérico (`scripts/build.js`, `src/db/app.js`)**: Catálogo de fábrica (1.064 drivers) e renderização em `drivers-db.html` (incluindo `localStorage` legado) ordenados alfanumericamente por `brand` → `model` com preservação integral dos IDs (`BFRD-01` = `1064`).

---

## [1.3.1] — 2026-12-14

### Corrigido
- **Triangulação Multi-Furo no Baffle WebGL 3D (`src/sim/06c-cad-webgl-3d.js`)**: Substituída a ponte heurística de furos pelo algoritmo horizontal *ray-bridge* de Eberly (com detecção de vértices reflexos e limpeza de colinearidades no *ear-clipping*), eliminando perda de área em baffles com 1× driver grande + 2–3× dutos cilíndricos empilhados.
- **Regressão Automática (`tests/guardian.test.js` `42.17`)**: Adicionada verificação de conservação de área frontal no cenário `18" + 3× Ø6"`.

---

## [1.3.0] — 2026-12-14

### Adicionado (Motor WebGL 3D Nativo Zero-Dependência)
- **Novo Módulo `src/sim/06c-cad-webgl-3d.js`**: Renderizador WebGL 1 (GLSL ES 1.00) 100% offline com Z-buffer por pixel, projeção perspectiva (`34°`), iluminação de estúdio 3 pontos, sombra de contato no chão e arestas CAD nítidas (`GL_LINES`), com fallback automático para Canvas 2D quando WebGL não estiver disponível (e mantendo `Raio-X` no Canvas 2D).
- **Recortes com Espessura Real de 18 mm**: Triangulação com *hole-bridging* e *ear-clipping* para painéis perfurados (`P_FRONT_BAFFLE`, `P_TOP`, `P_BP_DIVIDER`, `P_SIDES`), exibindo as paredes internas de corte nos furos de falante, dutos cilíndricos, réguas e triângulos.
- **3 Acabamentos Procedurais em GLSL (`#wl3dMat` em `src/sim/template.html`)**: Seletor integrado na barra do 3D para alternar entre **MDF**, **Naval** (compensado laminado) e **PU Preto** texturizado.
- **Contrato Automático (`tests/guardian.test.js` `42.17`)**: Valida geração de malhas WebGL finitas e fallback headless seguro em `bfrd01`, `ref_planar` e `ref_bp4`.

---

## [1.2.12] — 2026-12-14

### Corrigido & Polido (Matriz CAD 172/172, F3_sys & A11y)
- **Zero Violações na Matriz CAD (`05b-cad-validator.js`, `06-cad-pgs-3d.js`)**: Reposicionado furo cilíndrico `side_firing` próximo à parede traseira (evitando colisão 3D com o conjunto magnético em 7 cenários) e ajustados os travamentos `brace6` em Planar ventilada (`bottomSlot`/`corner4`) para não obstruir o canal traseiro em caixas trapezoidais (`172/172` cenários limpos em `tests/cad-matrix.test.js`).
- **Generalização de `F3_sys` (`03c-physics-solver.js`, `tests/guardian.test.js`)**: Cálculo do corte inferior `-3 dB` pós-DSP (`F3_sys`) agora referencia o pico real da banda útil quando há LPF, shelving ou Transformada de Linkwitz ativos (mantendo `0 dB` quando há apenas HPF).
- **Paridade A11y (`src/sim/styles.css`, `src/db/styles.css`)**: Uniformizado anel `:focus-visible` (`2px solid var(--accent)`, `outline-offset: 2px`, halo suave) em paridade com `landing.html`.

---

## [1.2.11] — 2026-12-14

### Refatorado (Higiene de Front-End & Vocabulário Único de CTAs)
- **Vocabulário Unificado (`landing.html`, `src/db/template.html`)**: Padronizados os botões de navegação e transferência para **`Abrir Simulador`**, **`Abrir Banco de Drivers`**, **`Abrir no Simulador`** (ação única contextual/transferência, substituindo `Carregar driver no Simulador` e `Enviar ao Simulador`) e **`Editar no Formulário`** (no lugar do ambíguo `Carregar` em `#btn-load-driver`), mantendo todos os IDs e contratos intactos.
- **Limpeza da Barra de Menus (`src/sim/template.html`)**: Renomeados os atalhos rápidos de `.menubar-right` para `Abrir Projeto` / `Salvar Projeto` e removido o botão redundante `Driver (F2)` (já acessível via `T/S (F2) ▸` no painel lateral e `Projeto`).
- **Contrato Automático (`tests/guardian.test.js`)**: Adicionada verificação `33.6` impedindo regressão para os rótulos fragmentados antigos.

---

## [1.2.10] — 2026-12-14

### Adicionado
- **Skill Dedicada de Interface (`.agents/skills/cad-instrument-ui/SKILL.md`)**: Regras específicas para interface de instrumento técnico/CAD, ergonomia contextual por topologia, responsividade sem overflow, gráficos 2D/3D, A11y e QA visual no navegador.
- **Ablation & Coerência (`anti-ai-slop-product-design` & `Suite 33.4`)**: Removida duplicação visual de `anti-ai-slop-product-design` (focada em copy técnica/evidência) e incluída `cad-instrument-ui` na validação automática da Suite 33.4 em `tests/guardian.test.js`.

---

## [1.2.9] — 2026-12-14

### Adicionado & Higienizado (Skills Anti-AI-Slop & Contratos Suite 33)
- **3 Skills Locais Enxutas (`.agents/skills/`)**:
  - `anti-ai-slop-product-design` (estética técnica CAD/laboratório + copy ancorada em unidades/limites)
  - `surgical-code-discipline` (escopo mínimo, zero boilerplate e loop determinístico + *ablation*)
  - `adversarial-review-loop` (revisão crítica independente por `git diff`, contratos e severidade)
- **Limpeza de Copy Técnica & Coerência (`landing.html`, `README.md`, `version.json`)**: Removidos termos sem evidência (`fluxo laminar`, `prontas para CNC`, `Auto-Design PhD`, `Assistente Inteligente`, `resposta transitória limpa`, `7 Projetos Calibrados`), unificado badge âmbar de margem reduzida (`91.8%`) no card `BFRD-01` e atualizado `notes` em `version.json`.
- **Expansão da Suite 33 (`tests/guardian.test.js`)**: Novos gates automáticos `33.2` (copy anti-slop em `landing.html`/`README.md`), `33.3` (paridade dos 7 presets entre `landing.html` e `PRESETS`), `33.4` (presença e frontmatter das 3 skills locais) e `33.5` (coerência entre `version` e `notes` em `version.json`).

---

## [1.2.8] — 2026-12-14

### Adicionado (Vitrine dos 7 Presets Calibrados na Landing + Deep-Link)
- **Suporte a `?preset=<key>` (`02-drivers-bridge.js`)**: `initUI()` agora lê `?preset=` da URL (com `try/catch` seguro) e carrega diretamente o preset correspondente no simulador.
- **Vitrine dos 7 Projetos Calibrados (`landing.html`)**: Nova seção `#presets` exibindo os 7 presets auditados (`bfrd01`, `ref_sealed`, `ref_freeair`, `ref_br`, `ref_planar`, `ref_bp4`, `ref_bp6`) com `F3 Caixa (sem DSP)`, `F3 Sistema (com DSP)`, `Xpk (%)`, `Vel. Ar (m/s)`, badges de folga aerodinâmica/PGS `12/12`, notas técnicas transparentes e botões `Abrir no Simulador` (`index.html?preset=...`).

---

## [1.2.7] — 2026-12-14

### Adicionado & Calibrado (Auditoria da Equipe + Curva Fantasma "Caixa Pura" em G4)
- **Curva Fantasma "Caixa Pura (sem DSP, 1W)" em `G4_NormAmp` (`03c-physics-solver.js` & `04-charts-canvas.js`)**: Sempre que HPF, LPF, Linkwitz ou Shelving estiverem ativos, o gráfico `#4 Normalized Amplitude` exibe simultaneamente a curva sólida **Sistema (Caixa + DSP)** e a curva tracejada **Caixa Pura (sem DSP, 1W)**, preservando a referência acústica linear original.
- **Dupla Leitura `F3` Natural vs. `F3 sist.` (`03c-physics-solver.js`)**: `currentCurves.meta.F3_sys` calcula o corte `-3 dB` real pós-DSP e exibe `F3 sist. XX.X Hz` em `#kpi2Sub` quando o filtro desloca o corte em `>= 0.5 Hz`.
- **Calibração Final dos 3 Presets Auditados (`01-presets-analysis.js`)**:
  - `ref_br` (*FaitalPRO 18XL1600*): `2× Ø6" flared`, `HPF 33 Hz` (`Ar 15.0 m/s`, `Xpk 88.6% Xmax`).
  - `ref_bp4` (*JBL W15GTi-MkII*): `slot_wall 42×11 cm` (`Ar 16.8 m/s < 17 m/s`, `Xpk 55.3% Xmax`).
  - `ref_bp6` (*B&C Speakers 18SW115*): `3× Ø5.5"` frontal / `3× Ø6"` traseiro `flared` (`Ar 22.9 m/s < 24 m/s`, `Xpk 88.2% Xmax`).

---

## [1.2.6] — 2026-12-14

### Corrigido (QA Ao Vivo no Navegador)
- **Reset de Estado em `loadPreset()` (`02-drivers-bridge.js`)**: Campos opcionais de presets como `bfrd01` / `jbl_opt_c` (`qlInput = 7`, `tempInput = 25`, `wlSlotOrient = vertical`, `wlPortRouting = L_port`, `wlThickness`, `hpfType = BW24`) agora são restaurados para os padrões (`QL = 15`, `T = 20°C`, `horizontal`, `straight`, `18 mm`, `LR24`) ao trocar para qualquer outro preset que não os declare explicitamente, eliminando vazamento de estado que inflava `Xpk` no navegador ao vivo.
- **Teto de Varredura HPF em `free-air` (`03a-auto-design-ports.js`)**: `computeOptimalHpfHz()` agora permite buscar cortes até `min(120, max(fallback + 20, round(2.5 * fRef)))` quando `boxType === 'free-air'`, permitindo ao Auto-Design encontrar proteção subsônica `<= 92% Xmax` em potência nominal (`Pe`).

---

## [1.2.5] — 2026-12-14

### Calibrado & Adicionado (Super Teste dos 6 Drivers de Referência)
- **Proteção Mecânica Free-Air (`03a-auto-design-ports.js` & `03c-physics-solver.js`)**: Habilitado HPF automático, cálculo de `peLimitMech` e telemetria `Xpk`/`HPF` no Auto-Design para `free-air`, unificando o teto de alvo subsônico selado/free-air em `92% Xmax`, e permitido `Vb = 0` no solver apenas quando `isFreeAir` (`alpha = 0`).
- **Ponte Completa de Presets (`02-drivers-bridge.js`)**: `loadPreset()` agora aplica `Vr`, `FbVr`, `numDuctsVr`, `ductDiaVr`, `wlPlanarStyle`, `wlPlanarRearMode`, `wlPlanarC4` e `wlPlanarRecuoG` quando declarados no preset.
- **6 Presets de Referência Calibrados (`01-presets-analysis.js`)**:
  - `ref_freeair` (*Dayton Audio PCS12-4*): `free-air`, `HPF 50 Hz`, `hpfEnabled: true`, `manualTune: true`.
  - `ref_sealed` (*Dayton Audio RSS315HF-4*): `sealed`, `Vb 78 L`, `HPF 25 Hz`, `hpfEnabled: true`, `manualTune: true`.
  - `ref_br` (*FaitalPRO 18XL1600*): `bass-reflex`, `Vb 135 L`, `Fb 39 Hz`, `2× Ø5.5" flared`, `HPF 30 Hz`, `hpfEnabled: true`, `manualTune: true`.
  - `ref_bp4` (*JBL W15GTi-MkII*): `bp4`, `Vb 60 L / Vr 105 L`, `Fb 37.5 Hz`, `slot_wall 38×7 cm`, `HPF 25 Hz`, `hpfEnabled: true`, `manualTune: true`.
  - `ref_bp6` (*B&C Speakers 18SW115*): `bp6`, `Vb 82 L / Vr 160 L`, `Fb 56 Hz / FbVr 30.5 Hz`, `2× Ø6" flared` por câmara, `HPF 25 Hz`, `hpfEnabled: true`, `manualTune: true`.
  - `ref_planar` (*Eighteen Sound 18iD*): `planar`, `Vb 90 L`, `Fb 44 Hz`, `square / vented`, `HPF 33 Hz`, `hpfEnabled: true`, `manualTune: true`.

---

## [1.2.4] — 2026-12-14

### Corrigido

- **Dimensionamento Automático (`03a-auto-design-ports.js`)**:
  - **Planar Selada**: passa a usar a síntese fechada de Small (1972, `Qtc = 0.62 / 0.707 / 0.88`) com rótulo `Planar Selada + λ/4` em vez de cair na síntese Bass-Reflex; **Planar Redondo** passa a dimensionar o duto automaticamente.
  - **Bass-Reflex (`Qts = 0.38`)**: removida a descontinuidade entre `15·Qts^2.87·Vas` e `0.707·Vas` em `0.38 < Qts ≤ 0.42`, unificando Keele/Bullock continuamente até `B4`.
  - **BP4 SPL**: piso traseiro `minVrBp` diferenciado em `0.85×minVfBp` para `spl`, evitando colar com `musical` em drivers de 10".

---

## [1.2.0] — 2026-12-14

### Adicionado

- **Planar Horn em 2 blocos (`template.html`, `03c-physics-solver.js`, `topologies/planar.js`)**: separação clara entre **1. Câmara Traseira** (`Dutada` / `Selada`), **2. Duto da Câmara** (`Régua`, `4× Triângulo 45°`, `Redondo / Aeroport`) e **3. Canhão Frontal (`G`)**, ocultando controles de duto no modo selado.
- **Posição da Régua Base / Topo (`wlPlanarSlotPos`)**: escolha entre `Base (Inferior)` e `Topo (Superior)` na Planar Quadrada com paridade em física, canal acústico, BOM e 3D.
- **Dobra em "L" (`R + R1`) na Planar Quadrada (`05c-cad-routing-bom.js`, `06b-cad-planar-channel.js`, `06-cad-pgs-3d.js`)**: gera `PLANAR_DIV_R1` (`A4 × R1`) com área constante quando `Lv_vent` excede a profundidade `C` da câmara traseira, evitando colapso para selada.
- **Planar Dutada com Duto Redondo / Aeroport (`03b-physics-bp-planar.js`, `03a-auto-design-ports.js`, `05b-cad-validator.js`)**: modelo TMM acoplado na garganta (`z = 0`), dimensionamento, furação no baffle recuado, BOM, 3D e exportadores.
- **Regressão**: Suíte `42.15` no Guardian e novos cenários (`square:vented:top` e `round:vented`) em `tests/cad-matrix.test.js`.

---

## [1.1.2] — 2026-12-14

### Alterado

- **`landing.html`**: Sandbox Acústico, curva de referência e card do Guardian migrados integralmente do fixture secundário Oversound 18" para o Golden Master primário **`BFRD-01`** (`BR-001`: `30 L @ 30.00 Hz`, `GM-BFRD-01-v1`).
- **Carimbo de versão nos exportadores**: `scripts/build.js` injeta `BF_APP_VERSION` no simulador e todos os artefatos exportados (`BassForge_Obra_*.html`, `BassForge_BuildPack_*.json`, `BassForge_CAD_2D_*.dxf`, `BassForge_CAD_3D_*.dxf`, `BassForge_3D_*.obj` e `BassForge_*.FCMacro`) passam a registrar explicitamente `BassForge SUITE v1.1.2`, validado na Suíte `42.14` do Guardian.

---

## [1.1.1] — 2026-12-14

### Corrigido

- **`CHANGELOG.md`**: reconciliada a entrada da `v1.1.0` com o estado real publicado (`1c5f872`), refletindo a matriz CAD bloqueante no CI com `0` violações fatais.
- **`landing.html`**: removida a menção residual a `BP6 Série`, explicitado `BP6 Paralela`, suavizada a cópia de longevidade (*"Projetado para durar."*) e alinhada a contagem do catálogo para `1.064` (`1.063` comerciais + `BFRD-01`) em `landing.html`, `README.md` e `AGENTS.md`.

---

## [1.1.0] — 2026-12-14

Pacote de release unificado: **Golden Master analítico `BFRD-01`** nas 6 topologias, **Matriz CAD 0-fatal em CI** e **Single Source of Truth de versão**. A âncora numérica principal deixa de ser um driver comercial de 18" e passa a ser o `BFRD-01`, sintético e autoral.

### Adicionado

- **Contrato `GM-BFRD-01-v1`** — `engineering/bfrd/GOLDEN_MASTER.md`: 9 casos de referência
  cobrindo as **6 topologias** suportadas (`free_air`, `sealed`, `vented`, `bp4`, `bp6_parallel`,
  `planar_horn`), todos ancorados em forma fechada (Small 1972/1973, Helmholtz, quarto de onda).
- **`free-air/FREE-AIR-001.json`** — topologia Free-Air, que não possuía caso de referência.
- **`planar/PLANAR-SEALED-001.json`** — segundo submodo do Planar Horn (`rear_mode: "sealed"`).
- **`tests/bfrd-golden-master.test.js`** — 24 verificações independentes do app e do solver:
  schema mínimo, `REF_ENV`, `spec_hash`, `expected_hash`, reprodução da fórmula fechada dentro da
  tolerância, auto-consistência da sintonia, cobertura das 6 topologias, submodos do Planar,
  ausência da topologia descontinuada e higiene de IP.
- Blocos `driver`, `environment`, `test_case`, `derivation`, `expected`, `tolerance` e
  `expected_hash` em **todos** os casos de `engineering/bfrd/reference-projects/`.

### Alterado

- **Âncora numérica movida** do fixture comercial de 18" para o `BFRD-01` (sintético, `SPEC v1.0.1`).
  O driver comercial permanece no repositório apenas como fixture secundário de regressão de
  UI/Build-Pack e de geometria grande.
- **Planar com flare real**: `PLANAR-SQ-001` e `PLANAR-TRI-001` tinham `throat_area == mouth_area`
  (expansão nula — um duto reto). Agora **2.5:1** (0.08 → 0.20 m², 300 mm) e **2:1**
  (0.09 → 0.18 m², 280 mm), com sintonia traseira distinta (45 Hz / 43 Hz) para que a variante
  triangular não seja clone acústico da quadrada.
- **Sintonia fechada por construção**: o comprimento de duto de `BR-001`, `BP4-001` e `BP6-P-001`
  passou a ser resolvido pela **inversa de Helmholtz**, de modo que `Fb` declarada = `Fb` física.
  Em `BR-001` isso elimina a divergência histórica de 30 Hz declarados contra 32.6 Hz físicos
  (duto: 250 mm → 307.446 mm).

### Removido

- **Variante BP6 Série** do contrato BFRD-01: união de tipos, §5.6, tabela de compatibilidade,
  changelog e evidências de validação. A topologia não pode reaparecer em UI, solver, física, CAD,
  presets, dados de referência ou testes sem decisão de arquitetura documentada e aprovada.
- **Menções a ferramenta externa** nos dados de referência, para conformidade com a higiene de IP.

### Infraestrutura (pós-`v1.0.15`)

- Governança e CI endurecidos: `CODEOWNERS`, `dependabot.yml`, `SECURITY.md`, workflow do Guardian com permissões mínimas (`persist-credentials: false`, `timeout-minutes: 10`) e job bloqueante `cad-matrix` (`.github/workflows/guardian.yml`).
- **`tests/cad-matrix.test.js`**: **150/164** cenários 100% limpos, **0** violações fatais (`INV-02`) após correção das 8 colisões `2SUB BFRD-01`, e **14** avisos físicos documentados em `ALLOWED_PHYS_WARNINGS` explícita (`PORT_DRIVER_3D_COLLISION` em `side_firing` round e `CHANNEL_OBSTRUCTION` em `planar + brace6`).
- **Single Source of Truth de versão**: `version.json` sincroniza automaticamente `sw.js`, `landing.html`, `index.html` e `drivers-db.html` via `scripts/build.js` e guarda na Suíte `42.14` do Guardian.
- `AGENTS.md`, `engineering/KNOWN_INVARIANTS.md` e `engineering/ARCHITECTURE.md` atualizados: 6 topologias suportadas e volume bruto do fixture secundário Oversound reconciliado para `150.81 L ± 0.08 L` (ISO 20 °C, `c = 343.37 m/s`).

### Aberto / conhecido

- O registro canônico `BFRD-01.json` ainda declara o ambiente v1.0 (`rho0 = 1.2041`,
  `c0 = 343.2`); o `GM-BFRD-01-v1` fixa `1.204 / 343.37` (delta de +0.091% em `rho0·c0²`).
  A convergência exige rebuild controlado do app e fica planejada para versão futura.

---

## [1.0.15] — 2026-12-14

### Adicionado

- Suporte completo a mobile/tablet: órbita 3D por toque de um dedo, zoom por pinça de dois dedos,
  toque duplo para reset.
- Grades responsivas (2 colunas e 1 coluna abaixo de 640 px) e prevenção de zoom automático no iOS.

## [1.0.14] — 2026-12-14

### Corrigido

- Eliminação do *popping* de faces em ângulos rasantes; camadas e *culling* aplicados às faces
  de prisma.

## [1.0.13] — 2026-12-14

### Corrigido

- Faces internas da carcaça renderizadas na camada 0, tornando baffle do Planar e divisórias
  internas visíveis a 0% de montagem.

## [1.0.12] — 2026-12-14

### Adicionado

- Oclusão ambiente (AO) suave nas faces internas na vista 3D de MDF.

## [1.0.11] — 2026-12-14

### Adicionado

- Render 3D de MDF opaco: iluminação de estúdio em dois pontos + hemisférica, *backface culling*,
  contraste de arestas de chapa de 18 mm e sombra de solo.

## [1.0.10] — 2026-12-13

### Corrigido

- Limites de colisão *per-chamber* do Full Trap (Fase 3) e matriz CAD com **82/82** cenários sem
  falha fatal.

## [1.0.9] — 2026-12-13

### Adicionado

- Fase 2 da arquitetura: **6 módulos de topologia** em `src/sim/topologies/`.
- Auto-promoção de `slot_wall` no BP4 e limite de pernas do Full Trap para 2 alto-falantes.

## [1.0.8] — 2026-12-13

### Adicionado

- Fase 1 do *CAD Matrix Fuzzer* e catálogo `engineering/KNOWN_INVARIANTS.md`.

### Corrigido

- L-bend vertical em 2 alto-falantes e auto-dimensionamento de duto no bass-reflex.

## [1.0.7] — 2026-12-13

### Corrigido

- Full Trap com 4 triângulos por câmara (4 em 1 alto-falante, 8 em 2 alto-falantes com divisória).

## [1.0.6] — 2026-12-13

### Corrigido

- Auditoria CAD das 8 famílias (lotes CAD-A/B/C): trapézio `D_bot` e 3D, colisões e *baffle*
  mount de BP, divisória central e L-bend em 2 alto-falantes, travamento em 6 eixos, Free-Air e
  plano de corte 2D.

## [1.0.5] — 2026-12-13

### Corrigido

- Duto triangular bloqueado em BP4/BP6; nomenclatura do Full Trap; baffle `A x B` sem duto no
  Planar selado.

## [1.0.4] — 2026-12-13

### Corrigido

- Duto régua (L-bend) em área constante, sincronização das notas esquerda/direita, sincronização
  do preset de amplificador, `slotW = 28.4` e nomes completos de arquivo.

## [1.0.3] — 2026-12-13

### Adicionado

- Preset de boot `BFRD-01` pronto para fabricação (30 L @ 30.5 Hz, slot vertical em L, HPF 26 Hz).

## [1.0.2] — 2026-12-13

### Corrigido

- Coordenadas locais dos furos das peças de corte no plano 2D e no dossiê HTML, via origem PGS.

## [1.0.1] — 2026-12-13

### Corrigido

- Hotfix do duto régua: `W <= A_interno`, gabarito local, selo crítico elétrico/físico e higiene
  do artefato.

## [1.0.0] — 2026-12-13

Primeira versão estável.

- Auditoria B-Rep **7/7** topologias com 0 colisões volumétricas, exportadores `.FCMacro`,
  DXF 2D/3D e OBJ validados.
- Guardian **42/42**, `bfrd-reference` **11/11**, `bfrd-reference-solver` sem falhas.
- Licença MIT e vitrine GitHub publicada.

### Pré-releases

- **`v1.0.0-rc1`** — gate de release P0 validado.
- **`v1.0.0-rc2`** — PWA em tela cheia, botão Atualizar, CAD Lotes 1–2 e auditoria B-Rep.
- **`v1.0.0-rc3`** — Lote 3 de CAD e auditoria B-Rep das 7 topologias com 0 colisões.
