# BF-PROT-DRIVER — Protocolo Oficial de Transdutores, Metrologia e Catálogo

- **Documento:** `BF-PROT-DRIVER`
- **Estado:** `Draft 0.4 — Algoritmo reproduzível de Z_min, serialização canônica de znom e resolução de colisão residual de hash (BF-DRV-010, BF-DRV-011); pronto para homologação da Etapa 2`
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

## 2. Identidade Canônica (`driverKey`), Variantes e Ordenação (`BF-DRV-006`)

### 2.1 Comportamento real e defeitos auditados (`v1.4`, `e019de5`)
1. **Geradores de chave incompatíveis entre DB e Simulador:**
   - `CLAudioDatabaseAgent.driverKey(brand, model, znom, referenceId)` ([src/db/app.js:14-21](../src/db/app.js#L14-L21)): gera `<brand>_<model>` preservando pontuação/acentos e substituindo `\s+` por `_`, com sufixo `__ref_${ref}` ou `__z${Math.round(z*10)}`.
   - `dbDriverId(drv)` ([src/sim/02-drivers-bridge.js:19-39](../src/sim/02-drivers-bridge.js#L19-L39)): usa prefixo `db_`, remove pontuação (`[^a-z0-9]+`) e desambigua colisões em memória com sufixos `_2`, `_3` contra `DB_DRIVERS_MAP`.
   - *Exemplo de divergência:* `"B&C Speakers" + "12PLB100" + 8 Ω` produz `b&c_speakers_12plb100__z80` no DB e `db_b_c_speakers_12plb100__z80` no simulador. O formato canônico `manufacturer / model / variant` (`BF-MASTER §5`) ainda não existe em `src/`.
2. **Bug não idempotente em `dbDriverId()` (`02-drivers-bridge.js:25-37`):** compara `rawName` apenas com `DB_DRIVERS_MAP[key]` (o primeiro driver) e busca o próximo slot livre `_2`, `_3`... Ao re-inserir via `upsertDbDrivers()` um driver alocado em `key_2`, ele continua diferindo de `DB_DRIVERS_MAP[key]` e cria duplicatas infinitas (`key_3`, `key_4`, ...) em vez de atualizar `key_2`.
3. **Fallback inseguro em `findByBrandModel()` (`src/db/app.js:34-39`):** após falhar a busca exata por `(brand, model, znom, referenceId)`, faz fallback para `driverKey(brand, model)` sem variante, podendo retornar variante de impedância incorreta.
4. **Catálogo de fábrica e variantes reais:**
   - [src/data/drivers-catalog.json](../src/data/drivers-catalog.json) possui `1063` registros estáticos; `buildFactoryCatalog()` ([scripts/build.js:148-181](../scripts/build.js#L148-L181)) injeta [engineering/bfrd/BFRD-01.json](../engineering/bfrd/BFRD-01.json) como `id: 1064`, totalizando `1064` registros em `drivers-db.html` (`0` colisões de `driverKey` ou `dbDriverId` no catálogo atual).
   - Existem `3` pares multi-variante (`Eighteen Sound 18W1300` ids `5`/`445`, `B&C Speakers 12PLB100` ids `62`/`135`, `B&C Speakers 12NDL88` ids `73`/`131`), todos apresentando `Re > Znom` na variante `4 Ω`.
5. **Divergência de ordenação e `factoryCount`:** `sortDriversByBrandModel()` (`app.js:650-656`) e `build.js:175-179` ordenam por `brand -> model` sem desempate determinístico por `znom`/`reference_id`/`id`, enquanto `refreshCustomDriversDropdown()` (`02:109-116`) desempata por `znom`. Em `importDriversJsonFile()` (`02:281-311`) e `saveExtractedTsToDb()` (`08b:844-856`), `factoryCount` não é gravado se `drivers-db.html` nunca foi aberto anteriormente.

### 2.2 Contrato alvo `v1.5` — Normalização Determinística de `driverKey` (`BF-DRV-006`)
1. **Função canônica `slugSegment(raw)`:**
   - Aplicar normalização Unicode `NFKD` e remover marcas diacríticas (`[\u0300-\u036f]`); converter `&` para `_and_`.
   - Converter para minúsculas ASCII, substituir qualquer sequência de caracteres fora de `[a-z0-9]` (incluindo espaços, pontuação e `/`) por um único `_`, e remover `_` das extremidades. O caractere `/` é reservado exclusivamente como separador entre os três segmentos da chave.
2. **Formato canônico único:**
   - `driverKey = slugSegment(manufacturer) + '/' + slugSegment(model) + '/' + variantToken`.
   - `variantToken`: `ref:` + `slugSegment(reference_id)` quando `reference_id` estiver presente; senão `z:` + `Math.round(znom * 10)` (décimos inteiros de `Ω`, ex.: `8 Ω` ➔ `z:80`, `2,4 Ω` ➔ `z:24`) quando `znom > 0` finito; senão `z:unknown`.
3. **Regra de identidade equivalente e resolução determinística de colisões (`BF-DRV-011`):**
   - Antes de aplicar qualquer hash, define-se a **tupla de identidade bruta normalizada** `I_raw = (m_norm, mod_norm, z_canon, ref_norm)`, onde: `m_norm` e `mod_norm` passam por Unicode `NFC`, `trim()`, colapso de espaços internos para `' '` único e `toLowerCase()` (preservando pontuação e acentos); `z_canon` é `"z_tenths:" + String(z_tenths)` com `z_tenths = Math.floor(znom * 10 + 0,5 + 1e-12)` (`Number.isSafeInteger(z_tenths)` para `znom > 0`, onde `1e-12` é tolerância de classificação de fronteira sem usar `.toString()` de ponto flutuante; `'null'` se ausente); e `ref_norm` é `NFC(reference_id).trim()` (`'null'` se ausente).
   - **Identidade equivalente (mesmo registro):** duas entradas possuem a mesma identidade se e somente se `I_raw` for idêntica campo a campo. Nesse caso, o upsert atualiza o registro existente se os parâmetros T/S forem compatíveis (sem criar `_2`, `_3`), ou rejeita com `DRIVER_KEY_COLLISION` se houver conflito físico sob o mesmo `reference_id`.
   - **Colisão de normalização (identidades distintas):** se duas entradas com `I_raw` distintas colidirem no mesmo `slugSegment()`, anexa-se ao `variantToken` o sufixo determinístico `~<hash8>` (8 primeiros caracteres hexadecimais minúsculos de `SHA-256` em UTF-8 sobre `m_norm + "\x1F" + mod_norm + "\x1F" + z_canon + "\x1F" + ref_norm`, usando separador ASCII `\x1F`). Caso ocorra colisão residual de duas `I_raw` distintas no mesmo `~<hash8>`, estende-se deterministicamente para o digest completo de 64 caracteres `~<hash64>` (e se ainda houver colisão criptográfica em 256 bits, rejeita-se com `DRIVER_KEY_HASH_COLLISION`).
4. **Proibição de fallback cruzado e ordenação total:** `findByBrandModel()` é proibido de fazer fallback silencioso para outra impedância (`znom`) ou `reference_id`. A ordenação oficial segue `brand -> model -> znom (asc, null por último) -> reference_id (ASCII) -> id (asc)`, preservando `factoryCount = FACTORY_CATALOG.length` em toda gravação de `BASSFORGE_DRIVER_DB_V1` e `exportJSON()`.

---

## 3. Proveniência (`origin` vs `DRV-A..DRV-E`) e Registro Metrológico

### 3.1 Comportamento real e falhas auditadas (`v1.4`, `e019de5`)
1. **Distribuição real de `origin` no catálogo (`1063 + 1`):** `1025` `'datasheet'`, `36` `'placeholder_unverified'` (`id: 42..77`), `1` `'measured'` (`id: 10`), `1` `'mixed'` (`id: 8`, `Referência LAB-12R`) e `1` `'synthetic_reference'` (`id: 1064`, `BFRD-01`).
2. **Inconsistência `'mixed'` vs `'hybrid'` e badges:** `<select id="inp-origin">` ([src/db/template.html:103-109](../src/db/template.html#L103-L109)) e `renderTable()` (`app.js:711-715`) reconhecem apenas `'hybrid'`, exibindo `id: 8` (`'mixed'`) e os 36 `'placeholder_unverified'` com o mesmo selo `'D'` de `'datasheet'`.
3. **Perda de proveniência + auditoria tautológica em `saveExtractedTsToDb()` (`08b-zma-metrology.js:822-840`):**
   - Não grava `origin: 'measured'`, `extractionMethod`, `leExpN`, `wright`, `asymmetryPct`, `narrowSweepReWarning`, condições atmosféricas nem `reference_id`. Ao abrir no DB, `sanitize()` faz fallback para `'datasheet'`.
   - Grava `bl: Number(vr.Bl.toFixed(2))` e `mms: Number(vr.Mms_g.toFixed(1))` **derivados** da própria extração; `normalizeBridgeDriver()` (`02:82-83`) e `sanitize()` (`app.js:74-75`) promovem esses campos a `bl_cat` e `mms_cat`, induzindo `CLAudioCrossValidation.audit()` a reportar falsamente *"Auditoria independente (Mms/Bl) · Consistente (≤ 5%)"* (~0,0% de desvio tautológico).
4. **Proveniência não hidratada no simulador:** `applyDbDriver()` (`02:175-263`) não propaga `origin`, `driverKey`, `reference_id`, `spec_version`, `spec_class`, `validated_domains` nem `pending_domains` para `currentCurves.meta`, `lastBuildPack.driver` ou `buildProjectPayload()`.

### 3.2 Contrato alvo `v1.5` (Proveniência e Registro Metrológico)
1. **Separação estrita entre `origin`, `driverProvenanceClass` e `A..E` científicos:**
   - Normalizar `'mixed'` ➔ `'hybrid'` no esquema de entrada (aceitando `'mixed'` como alias legado na leitura) e distinguir visualmente `'placeholder_unverified'` na tabela do DB.
   - Adotar `parameterProvenance` (mapa por parâmetro T/S nuclear: `Fs`, `Vas`, `Qes`, `Qms`, `Re`, `Sd`, `Xmax`, `Pe`) com as classes `DRV-A..DRV-E` de `BF-MASTER §5` e a convenção conservadora de `BF-ENGINEERING-WORKFLOW-01 §3`: `driverProvenanceClass = worstCase(parameterProvenance)` (`DRV-E < DRV-D < DRV-C < DRV-B < DRV-A`), acompanhado de `isMixedProvenance: boolean` e `hasMissingParameterProvenance: boolean` (parâmetro nuclear sem classe atribuída ➔ tratado conservadoramente como `DRV-E`).
   - Preservar `origin: 'synthetic_reference'` (`BFRD-01`) sem rebaixar automaticamente para `DRV-D`, mantendo `DRV-A..DRV-E` separados de `spec_class` e das classes científicas `A..E`.
2. **Proibição de tautologia em extração `.ZMA` (`saveExtractedTsToDb()`):**
   - **Proibido** gravar `bl` e `mms` derivados de `(Fs, Vas, Qes, Re)` nos campos independentes `bl_cat` / `mms_cat`. Valores derivados residem apenas em `derived` / `metrologyRecord.derived`, reservando `bl_cat` / `mms_cat` exclusivamente para medições ou especificações independentes.
3. **Preservação integral de `metrologyRecord`:** persistir e propagar quando oriundo de `.ZMA`: `origin: 'measured'`, `extractionMethod` (`test_box` | `added_mass` | `spl_1w` | `mmd`), `reference_id`, `leExpN`, `wright`, `asymmetryPct`, `narrowSweepReWarning`, `atmosphereSnapshot` (`T`, `c`, `rho`), `calibrationInfo` / incerteza disponível e `sourceFileName`.

---

## 4. Validação T/S, Impedância Nominal e Auditoria Cruzada (`BF-DRV-001`..`005`)

### 4.1 Comportamento real e achados auditados (`v1.4`, `e019de5`)
1. **Heurística `inferNominalImpedanceIEC(reOhm)` (`08b-zma-metrology.js:80-90`) e `SPL @ 2,83 V` (`BF-DRV-001`, `BF-DRV-002`):**
   - A função cita erroneamente `IEC 60268-3` (norma de amplificadores). Para alto-falantes, a referência histórica é a `IEC 60268-5` (observação: a edição `IEC 60268-5:2003` e sua consolidada constam como retiradas em `17/04/2026` sem edição substituta indicada nas fontes consultadas; deve ser tratada como referência histórica, não como norma vigente sem nova verificação). Na cláusula 16.1 da `IEC 60268-5`, a regra é que $|Z(f)|_{\min} \ge 0{,}8\,Z_{\mathrm{nom}}$ na faixa nominal de frequência — o que **não** implica `Re < Znom` como lei física universal (resistência DC `Re`, impedância complexa $|Z(f)|$ e classificação nominal `Znom` são grandezas distintas).
   - Ainda assim, os limiares deslocados de `inferNominalImpedanceIEC()` (`re < 6.4 -> 4`, `re < 12.8 -> 8`) atribuem `4 Ω` a drivers típicos de `8 Ω` com $R_e \in (4{,}0;\ 6{,}4)\ \Omega$ — inclusive o próprio `BFRD-01` (`Re = 5,8 Ω` ➔ `4 Ω`).
   - Como `computeVasFromMethod()` (`08b:358`) calcula `spl283v = spl1w + 10·log10(8,0 / zNom)` enquanto `app.js:239` e `02:338` calculam `10·log10(8,0 / Re)`: para `BFRD-01` (`Re = 5,8 Ω`), `10·log10(8/5,8) = +1,40 dB` (correto sob `BF-MASTER §4.2`) vs `10·log10(8/4) = +3,01 dB`, gerando **erro relativo de `+1,61 dB`** em `SPL @ 2,83 V`.
   - No catálogo real (`1063`), existem **`181` drivers** com `Re > Znom` (`176` com `znom=4`, `4` com `znom=8`, `1` com `znom=2`; `Re ∈ [2,2; 10,5] Ω`) e **`1` driver** com `Re === Znom` (`id: 15`) — **`182` registros** com `Re >= Znom`.
2. **Três validadores divergentes e ausência de controle de `Qts` / `Qes` / `Qms` (`BF-DRV-003`):**
   - `CLAudioDatabaseAgent.validate()` (`app.js:80-114`), `validateImportedDriver()` (`02:41-66`) e `FIS-02` (`03c:506-528`) divergem em campos obrigatórios e limites.
   - Nota física (`BF-DRV-003`): a identidade $Q_{ts} = \frac{Q_{es}Q_{ms}}{Q_{es}+Q_{ms}}$ exige apenas $Q_{es} > 0$, $Q_{ms} > 0$ e **$0 < Q_{ts} < \min(Q_{es}, Q_{ms})$**. `Qes < Qms` **não** é identidade universal e não deve ser imposto como bloqueio físico.
3. **Divergência de defaults de `Le`, coerção de `0` e acoplamento de `Vsub` (`BF-DRV-004`):**
   - Default de `Le` varia entre `1,0 mH` (`app.js:68`), `1,5 mH` (`02:194`) e `0 mH` (`03c:482`). `loadPreset()` (`02:491, 559`) e `applyProjectData()` (`01:809, 811`) usam `|| 1.5` e `|| 3.5`, coergindo `Le = 0` e `Vsub = 0`; `sanitize()` (`app.js:76`) substitui `vsub = 0` explícito por `estimateVsub(dia)`.
   - `Pe`, `Xmax` (podem estar ausentes em fichas técnicas) e `Vsub` (propriedade da caixa/projeto, não do driver) hoje são exigidos de forma misturada.
4. **Estado residual entre trocas de driver:** `applyDbDriver()` (`02:175-263`) e `loadPreset()` (`02:480-588`) não resetam `#tsLeExp`; `applyExtractedTsToSim()` (`08b:802`) mantém `tsLe` anterior se `Le_mH === 0` e não limpa `tsCoils`, `tsMmsCat`, `tsBlCat`, `#dbDriverBadge` nem sincroniza `elLeMh`/`elZCoil`/`elAmpPower`.
5. **Auditoria cruzada e diagnóstico completo do catálogo (`1063` registros):**
   - `CLAudioCrossValidation.audit()` (`app.js:201-297`) usa `BF_ATMO_REF` fixo (`c = 343,370064 m/s`, `ρ = 1,205585 kg/m³`, 20 °C ar seco); duplica `fs_2 = fs_1` (`app.js:255`, CSV exportando `FS01_Hz`/`FS02_Hz` idênticos enquanto PDF rotula `fs_3` como `FS-02`).
   - Diagnóstico real dos `1063` drivers: `886 VERIFIED` (`<= 5%`), `71 TOLERATED` (`5–10%`), **`31 INCONSISTENT` (`> 10%`, pior caso `48,8%`)**, `75 derivedOnly`; `0` com `Qes >= Qms`; `0` com `|qts - Qts_calc| > 0,005`.
6. **Diferença atmosférica `BFRD-01` vs `BF_ATMO_REF` e `SCIENCE-TRACEABILITY.md`:** [BFRD-01.json:38-45](../engineering/bfrd/BFRD-01.json#L38-L45) usa `c0 = 343,2 m/s`, `ρ0 = 1,2041 kg/m³` (`Δ(ρc²) = +0,2226%` frente a `BF_ATMO_REF`, congelado em `v1.x`). `EQ-TS-01..14` e `EQ-MOT-01..05` seguem em classe `B`; `EQ-MOT-06` em `C`; `EQ-MET-01`/`EQ-MET-05` em `D`; `EQ-TS-13` não implementado; `EQ-MET-04` (Wright) não integrado ao solver; `Le @10kHz` não suportado no DB.

### 4.2 Contrato alvo `v1.5` (Validação Desacoplada, Impedância e Vereditos Separados)
1. **Parâmetros T/S obrigatórios, regra de `Qts` e validação em três saídas (`BF-DRV-004`, `BF-DRV-009`):**
   - **Conjunto T/S fundamental obrigatório:** `Fs`, `Vas`, `Qes`, `Qms`, `Re`, `Sd` (todos estritamente finitos e `> 0`) mais `Qts`.
   - **Regra explícita de `Qts` (informado vs derivado):** calcula-se sempre $Q_{ts,\mathrm{calc}} = \frac{Q_{es}Q_{ms}}{Q_{es}+Q_{ms}}$ (quando `Qes, Qms > 0`). Se `Qts` for fornecido, verifica-se $|Q_{ts} - Q_{ts,\mathrm{calc}}| / Q_{ts,\mathrm{calc}} \le 0{,}01$ (`±1%`); se `Qts` for omitido (`null`/`undefined`), deriva-se `Qts = Qts_calc` registrando `parameterProvenance.Qts = 'DRV-C'` (distinguindo **ausente**, **inválido** e **derivado**).
   - **`driverSpecValidity` (`VALID` | `INCOMPLETE_TS` | `INVALID`):**
     - `VALID`: todos os 6 parâmetros fundamentais (`Fs, Vas, Qes, Qms, Re, Sd`) presentes, finitos e `> 0`, `Le >= 0` quando presente (sem coerção de `0`), `Qts` consistente dentro de `±1%` e `0 < Qts < min(Qes, Qms)`.
     - `INCOMPLETE_TS`: ausência (`null`/`undefined`) de qualquer dos 6 parâmetros fundamentais (nunca retorna `VALID`).
     - `INVALID`: qualquer parâmetro presente fora de faixa física (`<= 0`, não finito, `Le < 0`, ou inconsistência `Qts > 1%`).
   - **Bloqueio de avanço no Estágio 1 (`BF-ENGINEERING-WORKFLOW-01 §2.2`):** o fluxo **não pode avançar** para o Estágio 2 (`BLOCKED`) sempre que `driverSpecValidity !== 'VALID'`. `Vsub` é excluído desta validação por pertencer ao projeto/CAD.
   - **`driverDataCompleteness` (`COMPLETE` | `PARTIAL`):** sinaliza ausência (`null`) de campos complementares/operacionais (`Pe`, `Xmax`, `Le`, `Znom`, `hvc/hgap`, `mms_cat`, `bl_cat`) sem jamais substituí-los silenciosamente por `0`, `1,5` ou `3,5`.
   - **`operationalLimitsVerification` (`VERIFIABLE` | `UNVERIFIED`):** se `Pe` ou `Xmax` estiver ausente, limita apenas a verificação térmica/mecânica com estado explícito **`UNVERIFIED`** nos Estágios 4–5 (sem invalidar os parâmetros T/S do driver).
2. **Impedância nominal, contrato reproduzível de `ZMIN_BELOW_08_ZNOM` e `SPL @ 2,83 V` (`BF-DRV-001`, `BF-DRV-002`, `BF-DRV-010`):**
   - Priorizar `Znom` informado pelo fabricante ou avaliado sobre curva $|Z(f)|$ (referência histórica `IEC 60268-5` cl. 16.1: $|Z(f)|_{\min} \ge 0{,}8\,Z_{\mathrm{nom}}$; renomear a heurística por `Re` para `estimateNominalImpedanceFromRe()`, rotulada como estimativa, não classificação IEC, corrigindo o erro que atribuía `4 Ω` a `Re = 5,8 Ω`).
   - **Contrato reproduzível para `ZMIN_BELOW_08_ZNOM` (`BF-DRV-010`):** requer simultaneamente: (i) `Znom > 0` declarado; (ii) faixa nominal válida `0 < f_nom_min < f_nom_max` (padrão `[max(Fs, 20 Hz), 2000 Hz]` quando não informada pelo fabricante; se `f_nom_min >= f_nom_max`, ex. `Fs >= 2000 Hz` sem faixa declarada, retorna **`'UNVERIFIED'`** com motivo `NOMINAL_BAND_EMPTY`); (iii) curva $|Z(f)|$ finita e positiva com proveniência (`curveSource`: `'measured_zma'` | `'manufacturer_curve'` | `'model_estimate'`, corrente/excitação e temperatura), ordenada por frequência crescente, com duplicatas de frequência colapsadas pela média aritmética de `|Z|` (ou rejeitadas como `UNVERIFIED` se dispersão relativa `> 2%`), cobrindo integralmente `[f_nom_min, f_nom_max]` sem extrapolação e com densidade `>= 24 pts/década`.
   - **Algoritmo determinístico de `Z_min` e faixa de incerteza:** avaliam-se os extremos `|Z(f_nom_min)|` e `|Z(f_nom_max)|` por **interpolação log-linear em `(ln f, |Z|)`** quando não coincidirem com amostras, e toma-se `Z_min = min` entre as amostras discretas em `(f_nom_min, f_nom_max)` e os dois extremos avaliados (declarado explicitamente como mínimo amostrado sobre a curva `>= 24 pts/década`). Havendo incerteza declarada `u_Z`, se `|Z_min - 0,8·Znom| <= u_Z · Z_min`, retorna **`'UNVERIFIED'`** (`NEAR_THRESHOLD_UNCERTAIN`). Caso contrário, `Z_min < 0,8·Znom` emite `'ZMIN_BELOW_08_ZNOM'` como **indicador heurístico de engenharia** (nunca certificação normativa formal), e `Z_min >= 0,8·Znom` emite `'CONSISTENT'`. Na ausência de curva ou faixa válida, retorna obrigatoriamente **`'UNVERIFIED'`**.
   - Unificar `SPL @ 2,83 V` em `spl283v = spl1w + 10·log10(8,0 / Re)` (`BF-MASTER §4.2`), eliminando a divergência `8 / zNom` em `08b:358`.
3. **Vereditos independentes em quarentena/aviso (`BF-DRV-005`):**
   - **`impedanceRatingVerdict` (`CONSISTENT` | `RE_GE_ZNOM_WARNING` | `ZMIN_BELOW_08_ZNOM` | `UNVERIFIED`):** `Re >= Znom` (presente em `182` registros legados: `181` `>` e `1` `===`) gera aviso específico e exige revisão/confirmação da especificação nominal, **nunca** bloqueio físico automático nem alteração de `tsAuditVerdict` ou `provenance`.
   - **`tsAuditVerdict` (`VERIFIED` | `TOLERATED` | `INCONSISTENT` | `DERIVED_ONLY`):** avalia independentemente a consistência T/S (`31` registros legados `> 10%`), exigindo confirmação explícita no Estágio 1 conforme `BF-ENGINEERING-WORKFLOW-01 §2.2`.
   - Se `Qes >= Qms` for monitorado, atua apenas como aviso empírico configurável (`LOW_MECHANICAL_DAMPING_RATIO`), nunca bloqueio físico.
4. **Higiene de troca de driver e eliminação de `fs_2`:** reset atômico de `#tsLeExp`, `tsCoils`, `tsMmsCat`, `tsBlCat`, `#dbDriverBadge` e sincronia elétrica em todas as rotas; expor distintamente `fs_1` e `fs_3` removendo `fs_2 = fs_1`.

---

## 5. Matriz de Persistência, Importação e Exportação (`BF-DRV-007`)

| Canal | Schema / Arquivo (`e019de5`) | Obrigatórios | Opcionais / Alvo `v1.5` | N/A | Regra `null` e `0` | Round-Trip Exigido (`v1.5`) | Defeitos `v1.4` |
|---|---|---|---|---|---|---|---|
| `localStorage` Catálogo | `BASSFORGE_DRIVER_DB_V1` (`bassforge-driver-db/v1`) | `id`, `driverKey`, `brand`, `model`, `Fs`, `Vas`, `Qes`, `Qms`, `Re`, `Sd`, `Qts` (ou derivado `DRV-C`), `origin`, `factoryCount` | `znom`, `Le`, `leExp`, `Pe`, `Xmax`, `parameterProvenance`, `metrologyRecord`, `hvc`/`hgap`, `mms_cat`/`bl_cat`, `BFRD*` | — | `null` preservado (ausente); `Le=0` preservado sem coerção | **Sim (lossless JSON)** | `saveExtractedTsToDb()` perde `origin`/`metrologyRecord`, grava `bl`/`mms` tautológicos; `factoryCount` pode faltar |
| `localStorage` Ativo & `#driver=` | `BASSFORGE_ACTIVE_DRIVER_V1`, URL Base64URL | Mesmos obrigatórios do catálogo | Mesmos opcionais + `driverProvenanceClass` + `impedanceRatingVerdict` + `tsAuditVerdict` | — | `null` != `0`; `Le=0` preservado | **Sim (lossless JSON)** | Metadados não chegam em `currentCurves.meta` nem `lastBuildPack.driver` |
| Import `.json` (Sim) | `02-drivers-bridge.js:265-322` | `Fs`, `Vas`, `Qes`, `Qms`, `Re`, `Sd` (`Qts` informado ou derivado `DRV-C`) | `driverKey`, `origin`, `parameterProvenance`, `metrologyRecord`, `Pe`, `Xmax`, `Le`, `leExp`, `znom` | — | `null` preservado; `Le=0` preservado | **Sim (importação estruturada, com limite de tamanho)** | Sem limite de tamanho (vs `2 MB` em `01:879`) |
| Import/Export `.json` (DB) | `app.js:1009-1122, 1165-1174` | `drivers[]` (com 6 T/S + `Qts`), `factoryCount` | Todos os metadados `v1.5` e `BFRD*` | — | `null` preservado; `0` numérico preservado | **Sim (lossless JSON)** | `exportJSON()` omite `factoryCount` |
| Import/Export `.tsv` (DB) | `22col.tsv` (`app.js`) | 22 colunas T/S base | Colunas estendidas opcionais (ou aviso de formato legado) | Metadados complexos aninhados (se 22-col estrito) | Célula vazia ➔ `null`; `"0"` ➔ `0` | **Parcial (tabular 22-col)** | `parseTsvRows()` e export TSV ignoram `reference_id`/`spec_*`/`*_domains` |
| Export `.csv` (DB) | `completo.csv` (`app.js:1124-1163`) | Campos T/S + vereditos `tsAuditVerdict`, `impedanceRatingVerdict` | `driverProvenanceClass`, `fs_1`, `fs_3` | Objetos aninhados brutos | **Guarda `!== null` obrigatória antes de `.toFixed()`** | **Não (exportação tabular/análise)** | `app.js:1159` lança `TypeError` em `SPL1W`/`SPL2_83`/`SPL_max_term` nulos; exporta `FS01==FS02` |
| Extração `.ZMA` | `08b-zma-metrology.js` | `Fs`, `Vas`, `Qes`, `Qms`, `Re`, `Sd`, `metrologyRecord` | `Le`, `leExpN`, `wright`, `znom` (informado/estimado), `Pe`, `Xmax` | `bl_cat`/`mms_cat` (proibidos se derivados) | `Le=0` não deve manter `tsLe` anterior | **Sim (emissão completa de `metrologyRecord`)** | `inferNominalImpedanceIEC` retorna `Znom < Re`; mantém `tsLe` residual; grava `bl`/`mms` tautológicos |
| Projeto `.json` | `bassforge-project/v1` (`01:700-874`) | Snapshot completo do driver ativo + `Vsub` (do projeto) + `sim` | `metrologyRecord`, `parameterProvenance`, vereditos | — | `Le=0` e `Vsub=0` preservados (sem `\|\| 1.5` / `\|\| 3.5`) | **Sim (lossless JSON)** | Não salva `origin`/`driverKey`/`reference_id`/`wright`; `PRJ-002` coage `0` |
| `BuildPack` & Dossiê A4 | `bassforge-buildpack/v1` (`05c`), PDF (`07a`, `app.js:1326-1425`) | `driverKey`, primários T/S, `Le`, `leExp`, `Znom`, `driverProvenanceClass`, vereditos | `metrologyRecord` resumido, `BFRD*`, `hvc`/`hgap` | Payloads binários | Exibir `"N/D"` para `null` (nunca `"0"`) | **Sim para `BuildPack` JSON; Não (relatório) para PDF** | Omite `Le`, `leExp`, `Znom`, `origin`, `driverKey`, `reference_id` e vereditos; PDF rotula `fs_3` como `FS-02` |

---

## 6. Matriz de Rastreabilidade e Cobertura de Testes (`e019de5` / Gate `6083d1c`) (`BF-DRV-008`)

> Estados de maturidade seguem estritamente `BF-MASTER §6`. Gate `39/39 PASS` validado no commit `6083d1c` (`e019de5` alterou apenas UI/estilos, sem alterações em `src/`, `tests/` ou `scripts/`).

| ID | Requisito | Implementação (`e019de5`) | Teste real (`scripts/gate.js`, validado em `6083d1c`) | Evidência / Escopo verificado | Estado de maturidade | Observações / Lacunas | Versão-alvo |
|---|---|---|---|---|---|---|---|
| `DRV-01` | Catálogo de fábrica (`1063 + BFRD-01`), ordenação e `factoryCount` | `drivers-catalog.json`, `scripts/build.js:148-181`, `src/db/app.js:173-187,650-656` | `bfrd-catalog`, `forensic-lote2-drivers-db`, `guardian` S3/S32 | `1064` registros em `FACTORY_CATALOG`, ordenação `brand -> model`, migração `factoryCount` | `Testada` | Falta desempate determinístico por `znom`/`reference_id`/`id`; `exportJSON()` omite `factoryCount` | `v1.4` / `v1.5` |
| `DRV-02` | Identidade única `driverKey` e variantes sem colisão | `src/db/app.js:14-39`, `src/sim/02-drivers-bridge.js:19-39` | `forensic-sim-driver-load` (`SIM-DRV-001`), `forensic-lote2-drivers-db` | Separação de variantes por `znom`/`reference_id`; `0` colisões no catálogo estático | `Testada` | `driverKey` vs `dbDriverId` incompatíveis; bug não idempotente `_2/_3` em `02:25-37`; fallback sem variante em `app.js:34-39` | `v1.5` |
| `DRV-03` | Proveniência (`origin`, `DRV-A..DRV-E`, `parameterProvenance`, BFRD) | `src/db/app.js:48-55`, `02-drivers-bridge.js:240-243` | `bfrd-catalog`, `forensic-lote2-drivers-db` (`BF-FOR-F4-01..02`), `guardian` S28 (`PRO-03`) | Preserva `reference_id`/`spec_*` no DB para `BFRD-01`; aviso `placeholder_unverified` no badge | `Testada` | `id: 8` (`'mixed'`) incompatível com UI; `DRV-A..DRV-E` e `parameterProvenance` ausentes; não propaga para `meta`/`BuildPack` | `v1.5` |
| `DRV-04` | Validação desacoplada (`SpecValidity`/`Completeness`/`Limits`), defaults e reset | `app.js:68-114`, `02:41-66,175-263,480-588`, `03c:506-528` | `bfrd-module1-contract`, `forensic-db-cadastro`, `forensic-sim-driver-load`, `guardian` S28 (`FIS-15`) | Rejeita fora de faixa e não finitos; limpa `#driver=` e `thermalDeltaT` | `Testada` | 3 validadores divergentes; mistura `Pe`/`Xmax`/`Vsub` com T/S; `\|\|` coage `Le=0` e `Vsub=0`; `#tsLeExp` residual | `v1.5` |
| `DRV-05` | Identidades físicas T/S e auditoria cruzada (`Mms_cat`/`Bl_cat`) | `src/db/app.js:201-297`, `02-drivers-bridge.js:324-386`, `tools/bfrd-reference/consistency.js` | `bfrd-reference` (`T3.1–T3.10`), `forensic-db-cadastro`, `forensic-sim-driver-load` (`SIM-DRV-006`) | `consistency.js` verifica `BFRD-01`; `audit()` diagnostica `886/71/31/75` no catálogo | `Testada` | `consistency.js` restrito a `BFRD-01` (equações classe `B` em `SCIENCE-TRACEABILITY.md`, não valida todo o catálogo); `fs_2 = fs_1` duplicado; separar `tsAuditVerdict` e `impedanceRatingVerdict` | `v1.4` / `v1.5` |
| `DRV-06` | Metrologia `.ZMA`, Leach `n`, Wright, estimativa `Znom` e `SPL @ 2,83 V` | `08b-zma-metrology.js:1-868` | `forensic-lote3-metrology-pwa`, `forensic-zma-metrology` (`MET-FOR-001..013`), `guardian` S35/S36 | 4 métodos `Vas`, Leach `n=0,65`, rejeição fase capacitiva, mediana `Re`, `±2%` assimetria | `Testada` | Bug `inferNominalImpedanceIEC` (cita `IEC 60268-3`, infere `4 Ω` para `BFRD-01` `Re=5,8 Ω` gerando erro relativo `+1,61 dB` em `SPL283V`); `saveExtractedTsToDb()` cria auditoria tautológica e perde `origin`/`metrologyRecord` | `v1.5` |
| `DRV-07` | Matriz de persistência e exportação por canal (`9` formatos) | `app.js:953-1425`, `02:265-322,388-473`, `01:700-874`, `05c:1051-1064` | `forensic-sim-driver-load`, `forensic-project-json` (`PRJ-001..006`), `guardian` S3/S24/S42 | Round-trip básico de primários T/S e proteção `manualTune` (`BFRD-01`) | `Testada` | `exportCSV()` sem guarda `!== null`; `importDriversJsonFile()` sem limite de tamanho; falta round-trip completo nos canais estruturados | `v1.5` |
