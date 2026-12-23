# BF-PROT-DRIVER — Protocolo Oficial de Transdutores, Metrologia e Catálogo

- **Documento:** `BF-PROT-DRIVER`
- **Estado:** `Draft 0.1 — Auditoria forense do subsistema de drivers em e019de5 e especificação contratual da Etapa 2`
- **Autoridades superiores:**
  - `BF-MASTER v1.0` ([docs/BF-MASTER.md](./BF-MASTER.md), homologado no commit `70d189a`)
  - `BF-ENGINEERING-WORKFLOW-01` ([docs/BF-ENGINEERING-WORKFLOW-01.md](./BF-ENGINEERING-WORKFLOW-01.md), homologado no commit `bb120c8`)
- **Commit base de código auditado:** `e019de5` (`main`, BassForge SUITE `v1.4.0`; sem alterações em `src/`, `tests/` ou `scripts/` entre `6083d1c` e `bb120c8`)
- **Evidência histórica do gate:** `39/39 PASS` validado no commit `6083d1c` ([scripts/gate.js](../scripts/gate.js))

---

## 1. Objetivo, Escopo e Princípios de Autoridade

Este protocolo governa o **Estágio 1 (`Driver Selection & Loading`)** definido em `BF-ENGINEERING-WORKFLOW-01` e os contratos de identidade, proveniência, validação Thiele-Small, metrologia `.ZMA`, catálogo de fábrica e persistência do **BassForge SUITE**.

1. **Não duplicação:** equações físicas de pequenos sinais, eficiência e extração pertencem à autoridade científica ([docs/SCIENCE-TRACEABILITY.md](./SCIENCE-TRACEABILITY.md)); este protocolo governa contratos de entrada/saída, invariantes, prevenção de tautologias, higiene de catálogo e propagação de proveniência.
2. **Separação de linhas:** cada seção distingue **Comportamento real `v1.4` (`e019de5`)**, **Defeitos / Lacunas auditadas `v1.4`** e **Contrato alvo `v1.5`** (baselines congeladas `BFRD-01` e `GM-BFRD-01-v1` permanecem intactas em `v1.x`; paridade `Z_Le(jω)` no solver principal permanece reservada para `v2.0` como `PAR-FOR-001` conforme `BF-MASTER §12`).
3. **Domínio físico declarado:** toda modelagem T/S atual do protocolo opera no **domínio linear de pequenos sinais** (`IEC 62458:2010` para grandes sinais permanece pendente).

---

## 2. Identidade Canônica (`driverKey`), Variantes e Ordenação

### 2.1 Comportamento real e defeitos auditados (`v1.4`, `e019de5`)
1. **Geradores de chave incompatíveis entre DB e Simulador:**
   - `CLAudioDatabaseAgent.driverKey(brand, model, znom, referenceId)` ([src/db/app.js:14-21](../src/db/app.js#L14-L21)): gera `<brand>_<model>` preservando pontuação/acentos e substituindo `\s+` por `_`, com sufixo `__ref_${ref}` ou `__z${Math.round(z*10)}`.
   - `dbDriverId(drv)` ([src/sim/02-drivers-bridge.js:19-39](../src/sim/02-drivers-bridge.js#L19-L39)): usa prefixo `db_`, remove pontuação (`[^a-z0-9]+`) e desambigua colisões em memória com sufixos `_2`, `_3` contra `DB_DRIVERS_MAP`.
   - *Exemplo de divergência:* `"B&C Speakers" + "12PLB100" + 8 Ω` produz `b&c_speakers_12plb100__z80` no DB e `db_b_c_speakers_12plb100__z80` no simulador. O formato canônico `manufacturer / model / variant` (`BF-MASTER §5`) ainda não existe em `src/`.
2. **Bug não idempotente em `dbDriverId()` (`02-drivers-bridge.js:25-37`):** a verificação compara `rawName` apenas com `DB_DRIVERS_MAP[key]` (o primeiro driver) e busca o próximo slot livre `_2`, `_3`... Ao re-inserir via `upsertDbDrivers()` um driver alocado em `key_2`, ele continua diferindo de `DB_DRIVERS_MAP[key]` e cria duplicatas infinitas (`key_3`, `key_4`, ...) em vez de atualizar `key_2`.
3. **Fallback inseguro em `findByBrandModel()` (`src/db/app.js:34-39`):** após falhar a busca exata por `(brand, model, znom, referenceId)`, faz fallback para `driverKey(brand, model)` sem variante, podendo retornar variante de impedância incorreta.
4. **Catálogo de fábrica e variantes reais:**
   - [src/data/drivers-catalog.json](../src/data/drivers-catalog.json) possui `1063` registros estáticos; `buildFactoryCatalog()` ([scripts/build.js:148-181](../scripts/build.js#L148-L181)) injeta [engineering/bfrd/BFRD-01.json](../engineering/bfrd/BFRD-01.json) como `id: 1064`, totalizando `1064` registros em `drivers-db.html` (`0` colisões de `driverKey` ou `dbDriverId` no catálogo atual).
   - Existem `3` pares multi-variante (`Eighteen Sound 18W1300` ids `5`/`445`, `B&C Speakers 12PLB100` ids `62`/`135`, `B&C Speakers 12NDL88` ids `73`/`131`), todos afetados por `Re > Znom` na variante `4 Ω`.
5. **Divergência de ordenação e `factoryCount`:** `sortDriversByBrandModel()` (`app.js:650-656`) e `build.js:175-179` ordenam por `brand -> model` sem desempate determinístico por `znom`/`reference_id`/`id`, enquanto `refreshCustomDriversDropdown()` (`02:109-116`) desempata por `znom`. Em `importDriversJsonFile()` (`02:281-311`) e `saveExtractedTsToDb()` (`08b:844-856`), `factoryCount` não é gravado se `drivers-db.html` nunca foi aberto anteriormente.

### 2.2 Contrato alvo `v1.5` (Identidade e Ordenação)
1. **Chave canônica única e idempotente (`driverKey`):** unificar DB, bridge, projeto e buildpack sob `driverKey = slug(manufacturer) + '/' + slug(model) + '/' + variantToken`, onde `variantToken` é obrigatório e determinístico (`ref:<reference_id>` quando presente, ou `z:<Math.round(znom * 10)>`, ou `z:unknown` se ausente), sem prefixos divergentes nem sufixos numéricos dependentes de ordem de inserção.
2. **Idempotência de upsert:** re-inserir o mesmo `driverKey` atualiza o registro existente (nunca cria `_2`, `_3`); colisões genuínas com parâmetros físicos distintos sob o mesmo `driverKey` exigem desambiguação explícita de `variantToken` ou rejeição com diagnóstico `DRIVER_KEY_COLLISION`.
3. **Proibição de fallback cruzado de variante:** `findByBrandModel()` é proibido de fazer fallback silencioso para outra impedância (`znom`) ou outro `reference_id`.
4. **Ordenação determinística total:** `brand -> model -> znom (asc) -> reference_id (ASCII) -> id (asc)`, com preservação obrigatória de `factoryCount = FACTORY_CATALOG.length` em todas as rotas de gravação de `BASSFORGE_DRIVER_DB_V1` e `exportJSON()`.

---

## 3. Proveniência (`origin` vs `DRV-A..DRV-E`) e Registro Metrológico

### 3.1 Comportamento real e falhas auditadas (`v1.4`, `e019de5`)
1. **Distribuição real de `origin` no catálogo (`1063 + 1`):** `1025` `'datasheet'`, `36` `'placeholder_unverified'` (`id: 42..77`), `1` `'measured'` (`id: 10`), `1` `'mixed'` (`id: 8`, `Referência LAB-12R`) e `1` `'synthetic_reference'` (`id: 1064`, `BFRD-01`).
2. **Inconsistência `'mixed'` vs `'hybrid'` e badges:** `<select id="inp-origin">` ([src/db/template.html:103-109](../src/db/template.html#L103-L109)) e `renderTable()` (`app.js:711-715`) reconhecem apenas `'hybrid'`, exibindo `id: 8` (`'mixed'`) e os 36 `'placeholder_unverified'` com o mesmo selo `'D'` de `'datasheet'`.
3. **Perda de proveniência + auditoria tautológica em `saveExtractedTsToDb()` (`08b-zma-metrology.js:822-840`):**
   - Não grava `origin: 'measured'`, `extractionMethod`, `leExpN`, `wright`, `asymmetryPct`, `narrowSweepReWarning`, condições atmosféricas nem `reference_id`. Ao abrir no DB, `sanitize()` faz fallback para `origin: 'datasheet'`.
   - Grava `bl: Number(vr.Bl.toFixed(2))` e `mms: Number(vr.Mms_g.toFixed(1))` **derivados** da própria extração; `normalizeBridgeDriver()` (`02:82-83`) e `sanitize()` (`app.js:74-75`) promovem esses campos a `bl_cat` e `mms_cat`, induzindo `CLAudioCrossValidation.audit()` a reportar falsamente *"Auditoria independente (Mms/Bl) · Consistente (≤ 5%)"* (~0,0% de desvio tautológico).
4. **Proveniência não hidratada no simulador:** `applyDbDriver()` (`02:175-263`) não propaga `origin`, `driverKey`, `reference_id`, `spec_version`, `spec_class`, `validated_domains` nem `pending_domains` para `currentCurves.meta` (`03c:1945-2014`), `lastBuildPack.driver` (`05c:1051-1064`) ou `buildProjectPayload()` (`01:719-747`).

### 3.2 Contrato alvo `v1.5` (Proveniência e Registro Metrológico)
1. **Separação estrita entre `origin`, `driverProvenanceClass` e `A..E` científicos:**
   - Normalizar `'mixed'` ➔ `'hybrid'` no esquema de entrada (aceitando `'mixed'` como alias legado na leitura) e distinguir visualmente `'placeholder_unverified'` na tabela do DB.
   - Adotar `parameterProvenance` (mapa por parâmetro T/S nuclear: `Fs`, `Vas`, `Qes`, `Qms`, `Re`, `Sd`, `Xmax`, `Pe`) com as classes `DRV-A..DRV-E` de `BF-MASTER §5` e o resumo conservador de `BF-ENGINEERING-WORKFLOW-01 §3`: `driverProvenanceClass = worstCase(parameterProvenance)` (`DRV-E < DRV-D < DRV-C < DRV-B < DRV-A`), acompanhado de `isMixedProvenance: boolean` e `hasMissingParameterProvenance: boolean` (parâmetro nuclear sem classe atribuída ➔ tratado conservadoramente como `DRV-E`).
   - Preservar `origin: 'synthetic_reference'` (`BFRD-01`) sem rebaixar automaticamente para `DRV-D`, mantendo `DRV-A..DRV-E` separados de `spec_class` e das classes científicas `A..E`.
2. **Proibição de tautologia em extração `.ZMA` (`saveExtractedTsToDb()`):**
   - **Proibido** gravar `bl` e `mms` derivados de `(Fs, Vas, Qes, Re)` nos campos independentes `bl_cat` / `mms_cat`. Valores derivados devem residir apenas em `derived` / `metrologyRecord.derived`, reservando `bl_cat` / `mms_cat` exclusivamente para medições ou especificações independentes de fabricante.
3. **Preservação integral de `metrologyRecord` até `currentCurves.meta` e Dossiê A4:**
   - Persistir e propagar quando oriundo de `.ZMA`: `origin: 'measured'`, `extractionMethod` (`test_box` | `added_mass` | `spl_1w` | `mmd`), `reference_id`, `leExpN`, `wright`, `asymmetryPct`, `narrowSweepReWarning`, `atmosphereSnapshot` (`T`, `c`, `rho`), `calibrationInfo` / incerteza disponível e `sourceFileName`.

---

## 4. Validação T/S, Identidades Físicas e Auditoria Cruzada

### 4.1 Comportamento real e defeitos críticos auditados (`v1.4`, `e019de5`)
1. **Bug sistêmico `inferNominalImpedanceIEC(reOhm)` (`08b-zma-metrology.js:80-90`) + `181` drivers com `Re > Znom`:**
   - `inferNominalImpedanceIEC()` cita erroneamente `IEC 60268-3` (amplificadores; transdutores são regidos por `IEC 60268-5`) e aplica limiares deslocados (`re < 1.6 -> 1`, `re < 3.2 -> 2`, `re < 6.4 -> 4`, `re < 12.8 -> 8`). Isso produz **`Znom < Re`** (fisicamente impossível para carga passiva $|Z(f)| \ge R_e$) para qualquer driver de `8 Ω` com $R_e \in (4{,}0;\ 6{,}4)\ \Omega$ — inclusive o próprio **`BFRD-01`** (`Re = 5,8 Ω` ➔ `4 Ω`) — e de `4 Ω` com $R_e \in (2{,}0;\ 3{,}2)\ \Omega$.
   - Como `computeVasFromMethod()` (`08b:358`) usa `spl283v = spl1w + 10*log10(8.0 / zNom)`, drivers de `8 Ω` com $R_e < 6{,}4\ \Omega$ recebem erro de **+3,01 dB** em `SPL @ 2,83 V`. Além disso, `app.js:239` e `02:338` calculam `SPL2_83` com `8.0 / Re`, contradizendo `08b:358` (`8.0 / zNom`).
   - No catálogo real (`1063`), existem **`181` drivers (17,0%)** com **`Re > Znom`** (`176` com `znom=4`, `4` com `znom=8`, `1` com `znom=2`; `Re ∈ [2,2; 10,5] Ω`) e **`1` driver** com `Re === Znom` (`id: 15`, `Dayton Audio PCS10-4`, `re: 4, znom: 4`).
2. **Três validadores divergentes e ausência de invariantes físicas:**
   - `CLAudioDatabaseAgent.validate()` (`app.js:80-114`), `validateImportedDriver()` (`02:41-66`) e `FIS-02` (`03c:506-528`) divergem em campos obrigatórios e limites. Nenhum dos três verifica **`Qes < Qms`** (verificado apenas em BFRD `T3.7`, `consistency.js:141-147`) nem **`Re < Znom`**.
3. **Divergência de defaults de `Le` e coerção silenciosa de `0`:**
   - Default de `Le` varia entre `1,0 mH` (`app.js:68`), `1,5 mH` (`02:194`) e `0 mH` (`03c:482`).
   - `loadPreset()` (`02:491, 559`) e `applyProjectData()` (`01:809, 811`) usam `|| 1.5` e `|| 3.5`, **coergindo silenciosamente `Le = 0` para `1,5 mH` e `Vsub = 0` para `3,5 L`**; `sanitize()` (`app.js:76`) substitui `vsub = 0` explícito por `estimateVsub(dia)`.
4. **Estado residual entre trocas de driver:** `applyDbDriver()` (`02:175-263`) e `loadPreset()` (`02:480-588`) não resetam `#tsLeExp`; `applyExtractedTsToSim()` (`08b:802`) só grava `tsLe` se `Le_mH > 0` e não limpa `tsCoils`, `tsMmsCat`, `tsBlCat`, `#dbDriverBadge` nem sincroniza `elLeMh`/`elZCoil`/`elAmpPower`.
5. **Auditoria cruzada e diagnóstico completo do catálogo (`1063` registros):**
   - `CLAudioCrossValidation.audit()` (`app.js:201-297`) usa `BF_ATMO_REF` fixo (`c = 343,370064 m/s`, `ρ = 1,205585 kg/m³`, 20 °C ar seco, duplicado de `00-constants.js:18-26`); calcula `fs_1 = 1/(2π√(Mms_audit·Cms))` e `fs_3 = (Qes·Bl_audit²)/(2π·Mms_audit·Re)`, mas duplica `fs_2 = fs_1` (`app.js:255`, CSV exportando `FS01_Hz`/`FS02_Hz` idênticos enquanto o PDF rotula `fs_3` como `FS-02`).
   - Diagnóstico real dos `1063` drivers: `886 VERIFIED` (`<= 5%`), `71 TOLERATED` (`5–10%`), **`31 INCONSISTENT` (`> 10%`, pior caso `48,8%`)**, `75 derivedOnly`; `0` com `Qes >= Qms`; `0` com `|qts - Qts_calc| > 0,005`. Desvios `> 10%` geram apenas aviso visual sem exigir confirmação ao carregar no simulador.
6. **Diferença atmosférica `BFRD-01` vs `BF_ATMO_REF`:** [BFRD-01.json:38-45](../engineering/bfrd/BFRD-01.json#L38-L45) usa `c0 = 343,2 m/s`, `ρ0 = 1,2041 kg/m³` (`Vas = 28,979540 L`), enquanto `BF_ATMO_REF` resulta em `Δ(ρc²) = +0,2226%` (`fs_1 = 30,0334 Hz`, `dev_1 = 0,1112%`; `fs_3 = 29,9999 Hz`, `dev_3 = 0,0004%`). Em `v1.x`, `BFRD-01` permanece congelado com seu ambiente próprio (`BF-MASTER §12`).
7. **Rastreabilidade científica (`SCIENCE-TRACEABILITY.md`):** `EQ-TS-01..14` e `EQ-MOT-01..05` permanecem em classe `B` (alvo `A`, fontes 2ª mão); `EQ-MOT-06` (`EBP`) em `C`; `EQ-MET-01`/`EQ-MET-05` (estimadores de diâmetro/gap) em `D`; `EQ-TS-13` (dual added-mass) não implementado; `EQ-MET-04` (Wright) exibido no modal mas não integrado ao solver principal; `Le @10kHz` não suportado no DB (apenas `LE @1kHz` + Leach `n` no simulador, com `Z_Le(jω)` em `03c` reservado para `v2.0` como `PAR-FOR-001`).

### 4.2 Contrato alvo `v1.5` (Validação T/S, Metrologia e Higiene de Catálogo)
1. **Validador único unificado (`validateDriverSpec`):**
   - Exigir finitude e positividade de `Fs`, `Vas`, `Qes`, `Qms`, `Re`, `Sd`, `Pe`, `Xmax`; `Le >= 0` e `Vsub >= 0` **sem coerção silenciosa de `0`**; consistência `Qts = (Qes·Qms)/(Qes + Qms)` dentro de `±1%`; **`Qes < Qms`**; e **`Re < Znom`** (com política explícita de transição para catálogo legado abaixo).
   - Reset completo e atômico de todos os campos residuais (`#tsLeExp`, `tsCoils`, `tsMmsCat`, `tsBlCat`, `#dbDriverBadge`, sincronia elétrica) em `applyDbDriver()`, `loadPreset()` e `applyExtractedTsToSim()`.
2. **Correção normativa da impedância nominal (`IEC 60268-5`) e `SPL @ 2,83 V`:**
   - Corrigir referência normativa para **`IEC 60268-5`** e exigir na inferência que **`Znom > Re`** (nunca inferir `Znom <= Re`; ex.: `Re = 5,8 Ω` pertence à classe nominal `8 Ω`, não `4 Ω`).
   - Unificar `SPL @ 2,83 V` sobre a convenção explícita `spl283v = spl1w + 10·log10(8,0 / Re)` (`BF-MASTER §4.2`: `'thevenin_znom_2v83'` sobre `Re`, distinguindo claramente de `Znom`).
3. **Política contratual de catálogo legado (`v1.4` ➔ `v1.5`) e carregamento no Estágio 1:**
   - **Novos cadastros / edições manuais / importações externas:** `Re >= Znom` é **`BLOCKED`** (`DRIVER_RE_GE_ZNOM`); desvio T/S `> 10%` (`INCONSISTENT`) exige justificativa/confirmação explícita ou bloqueio configurável.
   - **Registros legados embutidos no catálogo (`181` com `Re > Znom`, `1` com `Re === Znom`, `31` `INCONSISTENT > 10%`):** para preservar compatibilidade de leitura na migração `v1.4 -> v1.5`, não são descartados silenciosamente na carga do catálogo, mas recebem estado explícito **`LEGACY_QUARANTINE / WARNING`** (`flagReGeZnom` / `tsAuditVerdict: 'INCONSISTENT'`), exigindo **confirmação explícita do usuário** no Estágio 1 (`BF-ENGINEERING-WORKFLOW-01 §2.2`) e registro de exceção em `currentCurves.meta` e no Dossiê A4, enquanto passam por curadoria de catálogo.
4. **Eliminação da duplicidade `fs_2`:** expor distintamente `fs_1` (`Mms_cat·Cms`) e `fs_3` (`Qes·Bl_cat²/(2π·Mms_cat·Re)`) em CSV, PDF e UI, removendo a duplicata `fs_2 = fs_1`.

---

## 5. Contratos de Persistência, Importação e Exportação (`e019de5`)

1. **Mapa real de canais (`v1.4`):** `BASSFORGE_DRIVER_DB_V1` (`localStorage`), `BASSFORGE_ACTIVE_DRIVER_V1` (`localStorage`), `#driver=` (URL base64url), `.json` no simulador (`02:265-322`), `.tsv`/`.json` no DB (`app.js:1009-1122`), exportadores TSV/CSV/JSON/PDF no DB (`app.js:1124-1185, 1326-1425`), extração `.ZMA` (`08b:790-868`), projeto `bassforge-project/v1` (`01:700-874`) e `bassforge-buildpack/v1` (`05c:1051-1064`).
2. **Defeitos de persistência e exportação verificados (`v1.4`):**
   - `exportCSV()` (`app.js:1159`) chama `.toFixed(1)` em `a.SPL1W`, `a.SPL2_83` e `a.SPL_max_term` sem guarda `!== null` (lança `TypeError` quando nulos).
   - `importDriversJsonFile()` (`02:265-322`) não impõe limite de tamanho (ao contrário do limite de `2 MB` em `importProjectJsonFile`, `01:879`).
   - `exportJSON()` (`app.js:1165-1174`) omite `factoryCount`; `parseTsvRows()`, TSV/CSV, `bassforge-project/v1` e `bassforge-buildpack/v1` descartam `origin`, `driverKey`, `reference_id`, `spec_*`, `*_domains`, `metrologyRecord`, `leExp` e veredito T/S.
3. **Contrato alvo `v1.5`:**
   - Todos os 9 canais devem preservar integralmente `driverKey`, `origin`, `driverProvenanceClass`, `parameterProvenance`, `isMixedProvenance`, `hasMissingParameterProvenance`, `metrologyRecord`, `Le`, `leExp`, `Znom`, `hvc`/`hgap`, `tsAuditVerdict` e campos `BFRD` (`reference_id`, `spec_version`, `spec_class`, `validated_domains`, `pending_domains`).
   - Aplicar guarda `!== null && Number.isFinite(...)` antes de `.toFixed()` em `exportCSV()`, limite explícito de tamanho em `importDriversJsonFile()`, e `factoryCount` em `exportJSON()`.

---

## 6. Matriz de Rastreabilidade e Cobertura de Testes (`e019de5` / Gate `6083d1c`)

> Estados de maturidade seguem estritamente `BF-MASTER §6`. Gate `39/39 PASS` validado no commit `6083d1c` (`e019de5` alterou apenas UI/estilos, sem alterações em `src/`, `tests/` ou `scripts/`).

| ID | Requisito | Implementação (`e019de5`) | Teste real (`scripts/gate.js`, validado em `6083d1c`) | Evidência / Escopo verificado | Estado de maturidade | Observações / Lacunas | Versão-alvo |
|---|---|---|---|---|---|---|---|
| `DRV-01` | Catálogo de fábrica (`1063 + BFRD-01`), ordenação e `factoryCount` | `drivers-catalog.json`, `scripts/build.js:148-181`, `src/db/app.js:173-187,650-656` | `bfrd-catalog`, `forensic-lote2-drivers-db`, `guardian` S3/S32 | `1064` registros em `FACTORY_CATALOG`, ordenação `brand -> model`, migração `factoryCount` | `Testada` | Falta desempate determinístico por `znom`/`reference_id`/`id`; `exportJSON()` omite `factoryCount` | `v1.4` / `v1.5` |
| `DRV-02` | Identidade única `driverKey` e variantes sem colisão | `src/db/app.js:14-39`, `src/sim/02-drivers-bridge.js:19-39` | `forensic-sim-driver-load` (`SIM-DRV-001`), `forensic-lote2-drivers-db` | Separação de variantes por `znom`/`reference_id`; `0` colisões no catálogo estático | `Testada` | `driverKey` vs `dbDriverId` incompatíveis; bug não idempotente `_2/_3` em `02:25-37`; fallback sem variante em `app.js:34-39` | `v1.5` |
| `DRV-03` | Proveniência (`origin`, `DRV-A..DRV-E`, `parameterProvenance`, BFRD) | `src/db/app.js:48-55`, `02-drivers-bridge.js:240-243` | `bfrd-catalog`, `forensic-lote2-drivers-db` (`BF-FOR-F4-01..02`), `guardian` S28 (`PRO-03`) | Preserva `reference_id`/`spec_*` no DB para `BFRD-01`; aviso `placeholder_unverified` no badge | `Testada` | `id: 8` (`'mixed'`) incompatível com UI; `DRV-A..DRV-E` e `parameterProvenance` ausentes; não propaga para `meta`/`BuildPack` | `v1.5` |
| `DRV-04` | Validação T/S de entrada, defaults (`Le`, `Vsub`) e reset de estado | `app.js:68-114`, `02:41-66,175-263,480-588`, `03c:506-528` | `bfrd-module1-contract`, `forensic-db-cadastro`, `forensic-sim-driver-load`, `guardian` S28 (`FIS-15`) | Rejeita fora de faixa e não finitos; limpa `#driver=` e `thermalDeltaT` | `Testada` | 3 validadores divergentes; não checa `Qes < Qms` nem `Re < Znom`; `||` coage `Le=0` e `Vsub=0`; `#tsLeExp` residual | `v1.5` |
| `DRV-05` | Identidades físicas T/S e auditoria cruzada (`Mms_cat`/`Bl_cat`) | `src/db/app.js:201-297`, `02-drivers-bridge.js:324-386`, `tools/bfrd-reference/consistency.js` | `bfrd-reference` (`T3.1–T3.10`), `forensic-db-cadastro`, `forensic-sim-driver-load` (`SIM-DRV-006`) | `BFRD-01` validado em `consistency.js`; `audit()` identifica `886/71/31/75` no catálogo | `Validada (analítica)` | `consistency.js` restrito a `BFRD-01` (fontes classe `B` em `SCIENCE-TRACEABILITY.md`); `fs_2 = fs_1` duplicado; `181` `Re > Znom` e `31` `INCONSISTENT` sem política de quarentena | `v1.4` / `v1.5` |
| `DRV-06` | Metrologia `.ZMA`, Leach `n`, Wright e `inferNominalImpedanceIEC` | `08b-zma-metrology.js:1-868` | `forensic-lote3-metrology-pwa`, `forensic-zma-metrology` (`MET-FOR-001..013`), `guardian` S35/S36 | 4 métodos `Vas`, Leach `n=0,65`, rejeição fase capacitiva, mediana `Re`, `±2%` assimetria | `Testada` | Bug `inferNominalImpedanceIEC` (`IEC 60268-3`, `Znom < Re` + `+3,01 dB` em `SPL283V`); `saveExtractedTsToDb()` gera auditoria tautológica e perde `origin`/`metrologyRecord` | `v1.5` |
| `DRV-07` | Persistência multi-canal e exportação (`localStorage`, `#driver=`, `.json`, `.csv`, `BuildPack`) | `app.js:953-1425`, `02:265-322,388-473`, `01:700-874`, `05c:1051-1064` | `forensic-sim-driver-load`, `forensic-project-json` (`PRJ-001..006`), `guardian` S3/S24/S42 | Round-trip básico de primários T/S e proteção `manualTune` (`BFRD-01`) | `Testada` | `exportCSV()` sem guarda `!== null`; `importDriversJsonFile()` sem limite de tamanho; `BuildPack`/`.json` perdem proveniência e `Le`/`leExp` | `v1.5` |
