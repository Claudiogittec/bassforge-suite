# BassForge — Rastreabilidade Científica e Matriz de Equações (Fase 1)

**Status:** entregável da Fase 1 (governança científica) — **documento vivo**
**Data:** 2026-12-15
**Escopo:** inventário completo das equações e modelos físicos do BassForge (Workstation + solver de referência BFRD), com origem, implementação, hipóteses, domínio de validade e o que ainda **não** pode ser provado.
**Regra desta fase:** **nenhuma linha de código de física foi alterada**. Este documento apenas audita, classifica e abre a fila de correções para aprovação posterior.
**Documentos irmãos:** [`docs/REFERENCIAS.md`](./REFERENCIAS.md) (registro canônico `R-xx`, dúvidas `D-1…D-10`), [`docs/AUDITORIA-PLANAR-TMM.md`](./AUDITORIA-PLANAR-TMM.md) (achados `A-1…A-7`).

> **Nota de notação:** `sim:` = `src/sim/`; `bfrd:` = `tools/bfrd-reference/physics/`; `L###` = linha verificada no checkout `a190f77` (v1.4.0). Números de página/equação de fonte só são preenchidos quando conferidos no arquivo local; nos demais casos escreve-se **"a confirmar"** — nunca por inferência.

---

## 1. Regras de Governança

### 1.1 Estratégia em 4 fases

| Fase | Nome | Conteúdo | Saída | Estado |
|---|---|---|---|---|
| **1** | Inventário, rastreabilidade e reprodução independente | Este documento: todas as equações, fontes, implementação, hipóteses e lacunas. Nenhuma mudança de física. | `docs/SCIENCE-TRACEABILITY.md` | **Concluída (este documento)** |
| **2** | Correções autorizadas do Núcleo Físico | Somente após revisão da Fase 1: corrigir Classe E, substituir/rotular heurísticas sem fonte, remover simplificações indevidas. | PRs atômicos com teste vermelho → verde | Bloqueada até aprovação |
| **3** | Validação independente | Medições próprias (impedância, nearfield, porta, planar), Method of Manufactured Solutions (`R-122`), V&V (`R-121`), incerteza GUM (`R-120`). | Relatórios de validação + datasets versionados | Pendente |
| **4** | Promoção e release | Promover `EQ-*` de B→A somente com fonte primária verificada e teste independente; atualizar `CHANGELOG` e tag. | Release | Pendente |

### 1.2 Classes A–E (com gate estrito)

| Classe | Definição operacional | Gate obrigatório |
|---|---|---|
| **A** | Dedução de primeiros princípios + fonte primária **verificada** (PDF local conferido ou obra histórica de domínio público com dedução reproduzida). | **Gate da Fase 1:** sem fonte primária verificável, **não pode ser A**. Fonte apenas `🟡 2ª mão` rebaixa a **B** (alvo A). |
| **B** | Fonte acadêmica/normativa identificada, porém ainda não verificada na fonte primária (transcrição `🟡 2ª mão`), ou norma/artigo com derivação específica sem dedução própria completa. | Pode ser usada; a promoção a A exige obtenção do `R-xx`. |
| **C** | Aproximação empírica/semi-empírica com origem e domínio de validade identificados. Proibida de fornecer **limiar numérico universal** sem referência e prova de aplicabilidade. | Deve declarar o domínio e a faixa em que foi ajustada. |
| **D** | Heurística sem origem científica comprovada. **Proibida no núcleo científico** até substituição ou ancoragem. | Uso apenas se rotulada explicitamente como heurística de produto. |
| **E** | Inconsistência matemática/física ou bug de implementação. | Correção obrigatória na Fase 2 (bugfix por causa raiz). |

> **Convenção de status neste documento:** `A` = classe efetiva sob o gate; `B (alvo A)` = a matriz histórica atribuía A, mas a fonte primária ainda é `🟡 2ª mão`; `⚠` = pendente de decisão; `🟢` = verificada localmente; `🟡` = 2ª mão; `🔴` = lacuna/bloqueio; `⚪` = histórico/domínio público.

### 1.3 Contrato obrigatório de registro (campos por equação)

Todo registro nesta matriz carrega os 11 campos abaixo. Qualquer equação nova só entra no núcleo físico após preenchê-los:

1. **ID científico** (`EQ-*` ou `EQ-GOV-*` para itens descobertos na Fase 1).
2. **Equação e variáveis com unidades SI**.
3. **Derivação** (origem algébrica/física, ainda que resumida).
4. **Fonte primária** (`R-xx` + status `🟢/🟡/🔴/⚪`).
5. **Página / número de equação** — somente se conferido; caso contrário `a confirmar`.
6. **Hipóteses físicas** (linearidade, paredes rígidas, ar ideal seco, etc.).
7. **Domínio de validade** (faixa de frequência/geometria/sinal).
8. **Implementação** (arquivo + função + linha).
9. **Teste independente** (o que existe e o que falta; Golden Master **não** conta como prova independente).
10. **Incerteza** (quando quantificável — ex.: tolerância numérica, sensibilidade a constantes; caso contrário `n/q`).
11. **Classe A–E** e **status de auditoria**.

### 1.4 Fontes: o que significa cada status

- `🟢 local`: PDF presente em `docs/referencias/` e conferido.
- `🟡 2ª mão`: equação transcrita de dissertação/artigo do acervo; **paper original não verificado**.
- `🔴 pendente`: referência identificada, ainda não obtida.
- `⚪ histórico`: obra clássica de domínio público, fórmula deduzida/validada.

**Acervo verificado hoje:** `R-14`, `R-22`, `R-23`, `R-24`, `R-25`, `R-105`, `R-111`, `R-124`, `R-125` (`🟢 local`); `R-112` está **bloqueada** (`🔴 pendente`). Todo o restante do eixo clássico (Small, Thiele, Beranek, Morse & Ingard, etc.) é `🟡 2ª mão`.

### 1.5 O que Golden Master e BFRD **não** são

- `engineering/bfrd/GOLDEN_MASTER.md` (`GM-BFRD-01-v1`) e o catálogo `BFRD-01` são **referências de regressão**: garantem que o app e o solver de referência concordam numericamente e que contratos de energia/estabilidade não quebram.
- Eles **não** são prova científica independente: o Golden Master sintético compartilha premissas com a implementação (dúvida `D-8`; princípio de `R-122`). Além disso, `tools/bfrd-reference/physics/*` **espelha** as mesmas fórmulas do app — a concordância entre ambos é consistência de codificação, não validação física.

---

## 2. Correções Técnicas Vinculantes (decisões da auditoria)

Estas decisões foram incorporadas como **normas** deste documento e devem orientar a Fase 2. Nenhuma delas altera código agora.

### 2.1 Modelos de guia de onda: cilíndrico, cônico (Webster) e expansão de área

- **Devem ser distinguidos explicitamente** por: variáveis de estado adotadas (ex.: `(P, U)` pressão-velocidade de volume), condições de contorno nas terminações (garganta/boca/câmara) e preservação da **impedância de junção** em descontinuidades de área.
- **Duto cilíndrico/uniforme:** seção constante `S`; matriz TMM/ABCD clássica com `γ` complexo e `Z_0 = ρc/S`; a hipótese de baixa perda em `Z_0` (achado `A-2`) deve ser declarada.
- **Guia cônico (Webster):** a equação de Webster (R-111, `🟢 local`, Eqs. 30-31) descreve área variável `S(z)` com variável de estado transformada (pressão e velocidade de volume no domínio da superfície esférica); **não é** o mesmo que substituir a seção por uma área média equivalente.
- **Estado atual:** o "Planar Horn" do app (`sim:03b-physics-bp-planar.js` L305–370) modela **duto uniforme de área constante** — coerente com o CAD prismático de paredes paralelas (`D-10`). No solver de referência (`bfrd:planar-horn.js` L55–57) a expansão declarada (ex.: 2,5:1) é **colapsada** em `S_t = sqrt(S_throat · S_mouth)` sem matriz cônica de Webster (`A-5`). Qualquer evolução para guia cônico/expansão exige: (i) escolher matriz cônica de Webster com `R-111`; (ii) definir a impedância de junção na descontinuidade de área com `R-112` (bloqueada); (iii) teste independente contra medição. **Não fazer isso na Fase 1.**

### 2.2 Limite `Sh > 120` (larga escala em duto largo) — **REJEITADO**

- A hipótese de que a aproximação de duto largo (largura de onda ≫ diâmetro) valeria para `Sh > 120` **não está fundamentada**. O trabalho de Tijdeman (1975) mostra que o regime depende do **número de cisalhamento** e do parâmetro de frequência (espessura da camada limite relativa ao raio), não de um limiar simples de número de Shear.
- **Decisão:** **não adotar** `Sh > 120` como critério ou constante no núcleo físico. Se algum critério de duto largo for necessário, derivar de `δ/r` (razão camada limite / raio) com referência primária obtida e domínio provado.

### 2.3 Indicador de Strouhal — investigação apenas

- O indicador físico correto para vórtices/ruído de porta usa o **raio de curvatura da extremidade do duto** (Roozen et al., `R-17`, `🟡 2ª mão`), e **não** o raio hidráulico.
- **Estado atual (WP-11, 2026-12-17):** `sim:03c-physics-solver.js` `computePortStrouhal` usa `St = 2π f a / u_pico` com o raio efetivo do duto (`portRadiusM`, proveniente da geometria). O indicador é exposto como **heurístico** (classe C): `strouhal` na telemetria e no aviso `G9` (`01-presets-analysis.js`) não afirma mais "vórtice/compressão" como fato físico. `portEndCurvatureRadius(portType, r)` expõe `rCurvM`/`rCurvVrM` no `meta` (`flared` → raio; aresta viva/slot/triangle → 0) e a mensagem do aviso cita o tipo de duto e o `R_curv`. Fórmula e limiar numérico inalterados.
- **Decisão:** `St < 1` **não é limite universal de ruído**; o indicador permanece como **investigação/sinalização heurística** (classe C, não normativa). O uso do raio de curvatura da extremidade (`R-17`) foi avaliado como **metadado de rastreabilidade** (não altera o cálculo de `St`); correlacionar com medição de ruído de porta continua pendente. Nenhuma mudança de limiar.

### 2.4 IEC 62458:2010 — domínio linear declarado

- A norma `IEC 62458:2010` (`R-102`, `🔴 pendente`) define medição de **parâmetros de grande sinal** (`Bl(x)`, `Cms(x)`, `Le(x)`) de transdutores. Confirma que o modelo atual (T/S lineares, `Xmax` e `Pe` constantes) representa apenas o **domínio linear de pequenos sinais**.
- **Decisão:** documentar explicitamente o domínio de validade linear em todos os `EQ-TS`, `EQ-MOT`, `EQ-CB`, `EQ-VB`; **nenhum modelo não-linear** (excursão-dependente, térmico dinâmico, compressão dependente de tempo) pode ser promovido a Classe A/B sem dados caracterizados e referência obtida (`R-101`, `R-102`, `R-103`, `R-123`).

---

## 3. Sumário Executivo

**Escopo ampliado (Fase 1):** às 64 equações da matriz histórica somam-se variantes de bug histórico (`04a/04b`, `02a/b/c`) e itens de domínios antes fora da matriz (planar detalhado, elétrico/DSP, térmico, metrologia ZMA, sala/cabine, mecânico/CAD), totalizando **100 linhas** em 12 domínios. A contagem por classe usa a **classe efetiva sob o gate estrito** (quando há classe composta, conta-se a primeira indicada):

| Domínio | Itens nesta matriz | A | B | C | D | E | Observação |
|---|---:|---:|---:|---:|---:|---:|---|
| 1. Psicrometria/Termodinâmica (`EQ-ATM`) | 5 | 0 | 5 | 0 | 0 | 0 | 3 não implementadas; 2 simplificadas (ar seco) |
| 2. Thiele-Small/Extração (`EQ-TS`) | 15 | 0 | 14 | 0 | 0 | 1 | Inclui 04a/04b; `TS-13` não implementado |
| 3. Motor/Eficiência (`EQ-MOT`) | 6 | 0 | 5 | 1 | 0 | 0 | `EBP` = C; `112,4` vs `112,16` (gap) |
| 4. Caixa Selada (`EQ-CB`) | 7 | 0 | 6 | 0 | 0 | 1 | Inclui `CB-02a/02b`; `CB-06` não implementado |
| 5. Bass-Reflex (`EQ-VB`) | 10 | 0 | 8 | 1 | 0 | 1 | Inclui `VB-02a/02b`; `Fb/F3` empíricos = C |
| 6. Dutos (`EQ-PRT`) | 13 | 0 | 9 | 3 | 0 | 1 | Inclui `02a/b/c` e `PRT-11` (Strouhal) |
| 7. Sistêmicos: PR/BP/Baffle/Cabine/DSP/EPDR (`EQ-SYS`) | 13 | 0 | 10 | 2 | 1 | 0 | Cabine = D (`D-6`); sala e Futtrup = C/D |
| 8. Planar/TMM (`EQ-PLN`) | 7 | 0 | 4 | 2 | 1 | 0 | `R-112` bloqueada; `QtWaveguide` = D |
| 9. Elétrico/DSP/Amplificador (`EQ-ELE`) | 8 | 1 | 4 | 0 | 3 | 0 | Ampacidade, SOA e limiter = D |
| 10. Metrologia ZMA (`EQ-MET`) | 6 | 0 | 4 | 0 | 2 | 0 | `Re` e detecção de picos = D |
| 11. Térmico (`EQ-THM`) | 3 | 0 | 1 | 1 | 1 | 0 | Sem modelo dinâmico (`R-103`/`R-123`) |
| 12. Mecânico/CAD (`EQ-MEC`) | 7 | 1 | 2 | 3 | 1 | 0 | Kirchhoff-Love = B; travamentos = D |
| **Total geral** | **100** | **2** | **72** | **13** | **9** | **4** | |

*(As 4 linhas de Classe E — `EQ-TS-04b`, `EQ-CB-02b`, `EQ-VB-02b`, `EQ-PRT-02c` — não foram encontradas ativas no motor principal `03c`; **ressalva `SEAL-CRIT-01`/`SEAL-CRIT-02`:** `EQ-CB-02b` permanece congelada nas fixtures `SEALED-001/002.json` de `GM-BFRD-01-v1` [`tests/bfrd-golden-master.test.js:124-129`] até regeneração `v2.0`. Qualquer regressão deve reabrir o item.)*

**Conclusão da Fase 1:** o núcleo é estruturalmente sólido em álgebra e coerente em unidades, mas **quase nenhuma equação atinge Classe A sob o gate estrito** (apenas 2 de 100: leis algébricas de circuitos e balanço geométrico de volume) porque as fontes primárias ainda são `🟡 2ª mão` e várias equações são convenções/derivações próprias. As lacunas materiais estão em: planar TMM (`R-112`), perdas de guia (`QtWaveguide`, `Qp`), ganho de cabine/sala (`EQ-SYS-06`, `D-6`), ampacidade/segurança elétrica (`EQ-ELE-03`–`05`), limites de porta (Strouhal/Mach), térmico dinâmico (`R-103`/`R-123`), não-linearidades (`R-101`/`R-102`), e parâmetros semi-empíricos de presets (`α^0.31`, `α^0.44`, QB3 `15·Qts^2.87`).

---

## 4. Inventário Domínio a Domínio

### 4.1 Domínio 1 — Psicrometria e Termodinâmica do Ar (`EQ-ATM`)

**Estado de implementação:** o app usa **ar seco ideal** com temperatura: `c = 20.0547605·√(273.15 + T_C)` (`sim:03c-physics-solver.js` L567) e `ρ = 1.205585·293.15/(273.15 + T_C)` (L568). Não há altitude, umidade relativa nem pressão barométrica no núcleo. `sim:03a-auto-design-ports.js` L227 e L584 usam `c = 331.45·√(1 + T_C/273.15)`, e `sim:03c` L1172 usa `331.3·√(1 + T_C/273.15)` — **inconsistência de constante (~0,05 %)** registrada como gap.

| ID | Equação / variáveis (SI) | Derivação | Fonte primária (status) | Pág./eq. | Hipóteses | Validade | Implementação | Teste independente | Incerteza | Classe | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|
| **EQ-ATM-01** | `P_a = P_0·(1 − L·h/T_0)^(gM/(R*L))`; `P_a` Pa, `h` m | Atmosfera padrão ISA (troposfera) | ISO 2533:1975, R-40 (🟡) | a confirmar | Troposfera, ar seco | 0–11 km | **Não implementada** no núcleo atual | Falta | — | B (alvo A) | Referência de governança; não usada |
| **EQ-ATM-02** | `P_sat = 610,78·exp(17,27·T_C/(T_C+237,3))`; Pa, °C | Ajuste empírico de tensão de saturação | Tetens 1930 / Murray 1967, R-41 (🟡) | a confirmar | Água pura, sobre superfície plana | −10…+50 °C (erro <0,1 % na matriz) | **Não implementada** | Falta | n/q | B | Referência; não usada |
| **EQ-ATM-03** | `ρ = (P_a − φP_sat)/(R_d T_K) + φP_sat/(R_v T_K)`; kg/m³ | Soma das densidades parciais (ar seco + vapor) | Picard et al. 2008 (CIPM-2007), R-42 (🟡) | a confirmar | Gás ideal úmido | 0–50 °C, 1 atm | **Não implementada**; app usa `ρ` de ar seco linear em `T` (`03c` L568) | Falta comparação com CIPM-2007 | Sensibilidade a `φ`: até ~0,6 % (20 °C, 100 % UR) — estimativa a validar | B | Gap: documentar ar seco |
| **EQ-ATM-04** | `c_0 = √(γ·P_a/ρ_0)` ↔ `c(T) = 20,0547605·√(T_K)`; m/s | Termodinâmica do som em gás ideal | Beranek 1954 / Morse & Ingard 1968, R-26/R-27 (🟡) | a confirmar | Gás ideal, processo adiabático, ar seco | 0–50 °C | **Fonte única desde F2.1/WP-06:** `sim:00-constants.js` (`speedOfSound`, `airDensity`); consumida por `03a`, `03b`, `03c`, `04`, `05a`, `05c`, `08b`, `09` e `db:app.js` (referência fixa de 20 °C) | `tests/constants.test.js` (331,450 / 343,370 / 360,512 m/s; tolerância 1e-6) | Desvio entre fórmulas foi eliminado (era ≈0,05 %) | B (alvo A) | **Consistência fechada em F2.1** — resta ancorar `R-27` com PDF local para promoção a A |
| **EQ-ATM-05** | `B_0 = ρ_0·c_0² = γ·P_a`; Pa | Compressibilidade adiabática | Termodinâmica clássica (Laplace), R-26 (🟡) | a confirmar | Gás ideal | idem | Implícita: `rhoC2` em `sim:03b` L326 (`Cas = Vb/(ρc²)`), modelos acústicos | Falta teste direto | n/q | B (alvo A) | OK como identidade implícita |

### 4.2 Domínio 2 — Parâmetros Thiele-Small e Extração Experimental (`EQ-TS`)

**Estado de implementação:** derivações em `sim:02-drivers-bridge.js` (`updateSimAdvancedTelemetry` L240–255), `sim:03c-physics-solver.js` (`recalculate` L566–570, `generateSimulationData` L1304+) e `sim:08b-zma-metrology.js` (`extractFreeAirTSFromZma` L123, `computeVasFromMethod` L248). O extrator `.ZMA` implementa 4 métodos: `test_box`, `added_mass`, `spl_1w`, `mmd`.
**Hipóteses comuns a todo o domínio:** modelo linear de pequenos sinais, parâmetros concentrados, indutância da bobina incluída apenas na impedância elétrica (não no laço mecânico), suspensão e motor lineares; **válido apenas no domínio linear** (ver §2.4, `R-101`/`R-102`). Fora disso: `Bl(x)`, `Cms(x)`, `Le(x)`, `Re(T)` dinâmico não são modelados.

| ID | Equação / variáveis (SI) | Derivação | Fonte primária (status) | Pág./eq. | Hipóteses | Validade | Implementação | Teste independente | Incerteza | Classe | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|
| **EQ-TS-01** | `F_s = 1/(2π√(M_ms·C_ms))`; Hz, kg, m/N | Oscilador harmônico massa-mola | Thiele 1971 Eq.1; Small 1972 Eq.6, R-01/R-02 (🟡) | a confirmar | Sistema 1 g.d.l. linear | Pequenos sinais | `sim:03c` L566 (`Qts`), derivações em `02` L242–245 | Identidade algébrica reversa `Mms=1/((2πFs)²Cms)` em `02` L245 | Sensível a `Cms`/`Mms` medidos | B (alvo A) | OK; fonte 2ª mão |
| **EQ-TS-02** | `V_as = ρ_0·c_0²·C_ms·S_d²`; m³ | Analogiavolume-complacência | Small 1972 Eq.9; Beranek 1954, R-02/R-27 (🟡) | a confirmar | Pistão rígido, radiação em meia-esfera | Pequenos sinais | `sim:02` L243 (inversa: `Cms = Vas/(ρc²Sd²)`); `sim:08b` L278/289/310 | Mesma identidade em `computeVasFromMethod` (4 métodos) | n/q | B (alvo A) | OK |
| **EQ-TS-03** | `M_ms = 1/((2πF_s)²·C_ms)`; kg | idem TS-01 | Small 1972 Eq.6, R-02 (🟡) | a confirmar | 1 g.d.l. | Pequenos sinais | `sim:02` L245 | idem | n/q | B (alvo A) | OK |
| **EQ-TS-04a** | `M_mr,livre = (8/3)·ρ_0·a³` (2 faces); kg | Massa de radiação de pistão circular em ar livre (sem baffle) | Morse & Ingard 1968; Beranek 1954; Futtrup 2020, R-30/R-27/R-45 (🟡) | a confirmar | Pistão circular, 2 faces, sem baffle | ka ≪ 1 | `sim:02` L247 (`Mma_free`); `sim:08b` L306–308 (método `mmd`) | Comparação com valor tabelado 8/3 ρa³ | n/q | B (alvo A) | OK |
| **EQ-TS-04b** | `M_md = M_ms − 2·(8/3)·ρa³` | Subtração duplicada da massa de radiação | Conflito de convenção (baffle infinito vs. ar livre); **bug histórico** | — | — | — | **Não encontrada ativa**: `sim:02` L247–248 usa `Mma_free` uma vez (`Mms − Mma_free`) | Teste de regressão deve travar `1×` | — | E (histórico) | Sanado no código atual; manter teste |
| **EQ-TS-05** | `Q_ms = 2πF_s·M_ms/R_ms`; adimensional | Fator de qualidade mecânico | Small 1972 Eq.6, R-02 (🟡) | a confirmar | Amortecimento viscoso linear | Pequenos sinais | `sim:02` L250 (`Rms = ω₀Mms/Qms`); `sim:08b` L178 | idem | n/q | B (alvo A) | OK |
| **EQ-TS-06** | `Q_es = 2πF_s·M_ms·R_e/(Bl)² = R_e√(M_ms/C_ms)/(Bl)²`; 1 | Fator de qualidade elétrico | Small 1972 Eq.7, R-02 (🟡) | a confirmar | `R_e` constante; motor linear | Pequenos sinais | `sim:03c` L476 (com `Re(T)`); `sim:08b` L179; `02` L249 | Identidade `Bl=√(ω₀MmsRe/Qes)` em `08b` L315 | Sensível a `Re(T)` | B (alvo A) | OK; acoplamento térmico ver THM |
| **EQ-TS-07** | `Q_ts = Q_ms·Q_es/(Q_ms+Q_es)`; 1 | Associação de amortecimentos em paralelo | Thiele 1971; Small 1972 Eq.5, R-01/R-02 (🟡) | a confirmar | Linear | Pequenos sinais | `sim:03c` L566; `sim:08b` L180 | idem | n/q | B (alvo A) | OK |
| **EQ-TS-08** | `C_as = C_ms·S_d² = V_as/(ρ_0c_0²)`; m⁵/N | Conversão mecânico-acústica | Beranek 1954; Small 1972 Eq.8, R-27/R-02 (🟡) | a confirmar | Pistão rígido | Pequenos sinais | `sim:03b` L327 (`Cas`); `sim:02` L243 | idem | n/q | B (alvo A) | OK |
| **EQ-TS-09** | `M_as = M_ms/S_d² = 1/((2πF_s)²C_as)`; kg/m⁴ | idem | Beranek 1954; Small 1972, R-27/R-02 (🟡) | a confirmar | idem | Pequenos sinais | `sim:03b` L328 | idem | n/q | B (alvo A) | OK |
| **EQ-TS-10** | `R_as = R_ms/S_d² = 1/(2πF_sQ_msC_as)`; N·s/m⁵ | idem | Beranek 1954; Small 1972, R-27/R-02 (🟡) | a confirmar | idem | Pequenos sinais | `sim:03b` L329 (`Ram`); `sim:03c` modelo elétrico | idem | n/q | B (alvo A) | OK |
| **EQ-TS-11** | `C_mes = M_ms/(Bl)²` (F?; ver nota), `L_ces = (Bl)²C_ms` (H), `R_es = (Bl)²/R_ms` (Ω) | Equivalência motricional | Thiele 1971; Small 1972, R-01/R-02 (🟡) | a confirmar | Motor linear | Pequenos sinais | Não usado como circuito separado no app; `sim:03c` usa laço mecânico-acústico equivalente (`Rat`, `bl2OverSd2` L332 em `03b`) | Falta teste explícito | n/q | B (alvo A) | Nota dimensional: na analogia clássica `C_mes = M_ms/(Bl)²` tem unidade s²·m/… conforme sistema; verificar nomenclatura na Fase 2 (não alterar física agora) |
| **EQ-TS-12** | `M_ms = ΔM/((F_s/F_sM)² − 1)`; kg | Massa adicionada clássica (frequência de ressonância desloca) | Small 1972; Dickason Cap.1, R-02/R-25 (🟡/🟢 fonte secundária) | a confirmar | Ressonância isolada, `ΔM` rígido acoplado | Quanto maior `ΔM`, menor erro relativo | `sim:08b` L280–289 (`added_mass`) | Caso sintético poderia ser verificado manualmente | Incerteza cresce quando `F_s/F_sM → 1` | B (alvo A) | OK |
| **EQ-TS-13** | `M_ms = ΔM/((f_a/f_am)²·ψ − 1)`; kg | Massa adicionada com correção de indutância (2 pontos) | Futtrup & Bagby 2021 (Speakerbench), R-45 (🟡) | a confirmar | Igual + perda indutiva `ψ` | idem | **Não implementado** no extrator atual (`08b` usa só massa adicionada clássica) | — | — | B | Lacuna: método citado em `docs/REFERENCIAS.md`; código usa forma clássica |
| **EQ-TS-14** | `V_as = V_t·[(f_ct·Q_ect)/(F_s·Q_es) − 1]`; L | Caixa de teste selada (volume conhecido desloca `f_c`, `Q_ec`) | Small 1972; Silva 2002 Eq.29, R-02/R-22 (🟡) | a confirmar | Caixa selada estanque, rigidez de ar | `f_ct > F_s` | `sim:08b` L264–279 (`test_box`), com fallback `(fct/Fs)²−1` | idem | n/q | B (alvo A) | OK |

### 4.3 Domínio 3 — Motor, Eficiência e Sensibilidade (`EQ-MOT`)

**Implementação:** `sim:03c-physics-solver.js` L569–570 (`EBP`, `Vd`), L598–600 (`η₀`, `SPL`), `sim:02-drivers-bridge.js` L249–255 (`Bl`, `Rms`, `k_spl`, `spl2v`), `sim:08b-zma-metrology.js` L315–319.

| ID | Equação / variáveis (SI) | Derivação | Fonte primária (status) | Pág./eq. | Hipóteses | Validade | Implementação | Teste independente | Incerteza | Classe | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|
| **EQ-MOT-01** | `η₀ = (ρ₀/(2πc₀))·(Bl)²·S_d²/(M_ms²·R_e)`; 1 | Eficiência de referência na forma mecânica | Small 1972 Eq.23; Beranek 1954, R-02/R-27 (🟡) | a confirmar | Pistão rígido em `2π`, pequenos sinais | Domínio linear | Não isolada no app; equivalente acústico em `03c` L598 | Identidade com `EQ-MOT-02` (álgebra) | n/q | B (alvo A) | OK |
| **EQ-MOT-02** | `η₀ = 4π²·F_s³·V_as/(c₀³·Q_es)`; 1 | Forma T/S da eficiência | Small 1972 Eq.24; Silva & Sette 2002 Eq.13, R-02/R-22 (🟡) | a confirmar | idem | Domínio linear | `sim:03c` L598 (`no_frac`, `Vas` em L→m³) | Reversão para Vas (08b L316) | n/q | B (alvo A) | OK |
| **EQ-MOT-03** | `SPL_1W/1m = 10·log10(k_spl·η₀)` dB, `k_spl = ρc/(2π·4×10⁻¹⁰)` (forma exata; `112,4 + 10log10` fica apenas como referência histórica) | Pressão RMS a 1 W / 1 m em meia-esfera | Small 1972 Eq.25; Negri 2008 Eq.2.16, R-02/R-24 (🟡) | a confirmar | Pistão rígido, campo livre `2π`, ar de referência | Domínio linear | **Única forma desde F2.1/WP-07:** `sim:03c` L599 usa `10·log10(splConstantFromRhoC(ρ,c)·η₀)`; `02` e `08b` já usavam a forma exata | `tests/constants.test.js` fixa `10log10(K_SPL) = 112,167 dB`; paridade DB×solver | A forma arredondada valia 112,400 dB (+0,233 dB de erro), agora removida | B | **Consistência fechada em F2.1** — `R-24` segue 🟡 até PDF local |
| **EQ-MOT-04** | `SPL_2,83V = SPL_1W + 10·log10(8/Z_nom)` dB | Sensibilidade em tensão constante (2,83 Vrms em 8 Ω ⇒ 1 W) | IEC 60268-5 / AES2-2012, R-43/R-44 (🟡) | a confirmar | Carga resistiva nominal | Domínio linear | `sim:02` L255 (`spl2v`); `sim:08b` L319 (`zNom` IEC) | idem | Depende de `Z_nom` (inferido por IEC 60268-3 em `08b` L41) | B | OK; norma 2ª mão |
| **EQ-MOT-05** | `V_d = S_d·X_max`; m³ (exibido em cm³) | Volume máximo deslocado | Small 1972; Sette Silva 2003, R-02/R-14 (🟡) | a confirmar | `X_max` linear e constante | **Só domínio linear** (§2.4); não representa limite não-linear real | `sim:03c` L570 | — | `X_max` de catálogo tem definição variável (R-101) | B (alvo A) | OK com ressalva de domínio |
| **EQ-MOT-06** | `EBP = F_s/Q_es`; adimensional | Indicador heurístico de aptidão selada/reflex | Small 1973; Dickason Cap.4, R-05/R-25 (🟡/🟢 secundária) | a confirmar | Regra de bolso | Sem fronteira física universal; usado só para rótulo de UI | Uso em `sim:03c` L569 e `computeTopologySuitability` (L574) | Sem teste físico; é indicador de decisão | n/q | C | Rótulo heurístico; não é lei |

### 4.4 Domínio 4 — Caixa Selada (`EQ-CB`)

**Implementação:** `sim:03c-physics-solver.js` L907–918 (`Qtc`, `Fc`, `F3`, ripple B2), L1620–1669 (rede RLC selada/free-air em `generateSimulationData`); espelho `bfrd:sealed.js` (`effectiveParams` L21–42, `boxCompliance` L16, `solvePoint` L60).

| ID | Equação / variáveis (SI) | Derivação | Fonte primária (status) | Pág./eq. | Hipóteses | Validade | Implementação | Teste independente | Incerteza | Classe | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|
| **EQ-CB-01** | `F_c = F_s·√(1 + V_as/V_b)`, `Q_tc = Q_ts·√(1 + V_as/V_b)`; Hz, 1 | Complacência de ar em série com `C_ms` | Small 1972 *Closed-Box* Part I, R-03 (🟡) | a confirmar | Caixa rígida, estanque, ar ideal, absorvente desprezado | Domínio linear; `V_b` grande o bastante para desprezar `ρc²` interno | `sim:03c` L907–908; `bfrd:sealed.js` L21–42 (com `Cms` em série e paredes reais) | Golden Master (regressão, não prova); falta medição | Sensível a `V_b` efetivo (absorvente) e vazamentos | B (alvo A) | OK |
| **EQ-CB-02a** | `F_3 = F_c·√[t₁ + √(t₁² + 1)]`, `t₁ = 1/(2Q_tc²) − 1`; Hz | Solução analítica de `∣H(jω)∣² = 1/2` (B2) | Small 1972 Part I Eq.15; Dickason Cap.3; Negri 2008 Eq.3.5, R-03/R-25/R-24 (🟡/🟢 secundária) | a confirmar | B2, `Q_tc` real | `Q_tc > 0` (pico/ripple válido para `Q_tc > 1/√2`) | `sim:03c` L910–918 (`03c:939-941`) | Verificação numérica direta `∣H(j2πF3)∣=−3,0103 dB`; falta teste automatizado dedicado | n/q | B (alvo A) | OK (`Q_tc > 0` corrigido; `SEAL-CRIT-02`) |
| **EQ-CB-02b** | Inversão de sinal na fórmula de `F_3` (recíproca passa-baixas `F_c²/f₃`) | Erro algébrico histórico | — | — | — | — | **Sanada no motor principal** (`03c:939-941`); **ativa em `GM-BFRD-01-v1`** (`SEALED-001/002.json`, `-38,25%` em `SEALED-002`) | Teste de regressão em `v2.0` (`SEAL-CRIT-01`) | — | E (ativo em `GM-BFRD-01-v1`) | **Não conformidade aberta em `GM-BFRD-01-v1` até `v2.0`** (`SEAL-CRIT-01`/`02`) |
| **EQ-CB-03** | `H(s) = s²/(s² + (ω_c/Q_tc)s + ω_c²)`; 1 | Função de transferência passa-altas 2ª ordem | Small 1972 Eq.11, R-03 (🟡) | a confirmar | Linear, 2ª ordem | Domínio linear | `sim:03c` rede elétrica-mecânica RLC (L1620–1669) | Golden Master + testes BFRD (regressão) | n/q | B (alvo A) | OK (numerador `s²` corrigido; `SEAL-CRIT-02`) |
| **EQ-CB-04** | `X(s)/X_dc,free = (1/(1+α))·ω_c²/(s² + (ω_c/Q_tc)s + ω_c²)` (ou `X(s)/X_dc,box = ω_c²/(...)`) | Excursão do cone na caixa selada (`α = V_as/V_b`) | Small 1972 Eq.20, R-03 (🟡) | a confirmar | Linear, pistão | Domínio linear | `sim:03c` G8 (rede RLC) | idem | n/q | B (alvo A) | OK (fator `1/(1+α)` explicitado; `SEAL-CRIT-02`) |
| **EQ-CB-05** | `Z_in(jω) = R_e + Z_Le(jω) + (Bl)² / (Z_mec(jω) + Z_box(jω))` | Impedância elétrica da caixa selada (com `Z_Le` Leach e `Z_box`) | Small 1972 Eq.5; Leach 2002, R-03/R-21 (🟡) | a confirmar | Linear, `R_e(T)` constante por passo | Domínio linear | `sim:03c` G11/L314/L1507+ (`Zin` complexa); `bfrd:sealed.js` `calcZe` L56 | idem | n/q | B (alvo A) | OK (`Z_box` e `Z_Le` explicitados; `SEAL-CRIT-02`) |
| **EQ-CB-06** | Modelo estendido com massa acústica da caixa (`B_c`) e perdas de absorção (`Q_uc`) | Rede de 2 g.d.l. | Small 1972; Futtrup & Bagby 2020, R-03/R-45 (🟡) | a confirmar | Caixa com `C_ab`, `M_ab`, `R_ab` | idem | **Não implementado** (modelo atual só complacência) | — | — | B | Lacuna declarada |

### 4.5 Domínio 5 — Caixa Bass-Reflex (`EQ-VB`)

**Implementação:** `sim:03c-physics-solver.js` `analyzeTransferAlignment` L1 (polinômio Small, L1–110), `recalculate` L606–607 (`Fb`, `F3` empíricos), `generateSimulationData` L1421–1498 (Zin, SPL, deslocamento, velocidade); espelho `bfrd:vented.js` (`portMap` L35, `calcFb` L49, `effectiveParams` L74, `solveAt` L115, `findImpedancePeaks` L235); desenho automático `sim:03a-auto-design-ports.js` (`synthesizeOptimalEnclosure` L60, QB3 L155–156).
**Hipóteses comuns:** 4ª ordem de Small com perdas concentradas `Q_L`, `Q_A`, `Q_P`; duto como massa concentrada com correção de extremidade; parede rígida; domínio linear.

| ID | Equação / variáveis (SI) | Derivação | Fonte primária (status) | Pág./eq. | Hipóteses | Validade | Implementação | Teste independente | Incerteza | Classe | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|
| **EQ-VB-01** | Polinômio de 4ª ordem em `s` com `Q_L` concentrado (`Q_A = ∞`; `Q_P` ausente em `03c`; `vented.js` usa `Rap_rad(ω)` + `Rap_visc(√ω)` opcional em vez de `Q_P` constante) | Rede acústica de 2 g.d.l. + acoplamento eletromecânico | Thiele 1971; Small 1973 Part I, R-01/R-05 (🟡) | a confirmar | Linear; duto massa pura; perda de vazamento linear em `1/Q_L` | Banda útil do reflex; `ka` pequeno no duto | `sim:03c` `analyzeTransferAlignment` (L1–62) e `generateSimulationData` (`03c:1337-1560`); `bfrd:vented.js` `solveAt` L115 | Golden Master (`GM-BFRD-01-v1`) + BFRD Module 3 (regressão); falta prova externa | `QL` é entrada do usuário (não medida) | B (alvo A) | OK (`Q_A = ∞` e `Q_P` ausente em `03c` explicitados) |
| **EQ-VB-02a** | Polinômio sem perdas de caixa (`Q_L → ∞`) | Limite ideal do anterior | Small 1973 Eq.13 com `Q_B→∞`, R-05 (🟡) | a confirmar | Sem vazamento | Idealizado | Usado nos presets de alinhamento (`03c` L700+) e no modo sem perdas | idem | n/q | B (alvo A) | OK |
| **EQ-VB-02b** | Omissão de `Q_L` na separação cone+duto | Simplificação ideal histórica | — | — | — | — | No código atual os ramos de SPL usam o denominador completo com perdas (`03c` L1459/1466 após correções v1.3+) | Testes de conservação de energia `G2`/`G10` em `guardian.test.js` | — | E (histórico) | Sanado; invariante protegido por teste |
| **EQ-VB-03** | Tabelas de alinhamento B4, C4, QB3, SBB4, BB4, IB4 etc. (`h`, `α`, `f₃` tabelados) | Soluções normalizadas de `D(s)` | Thiele 1971 Tabela 1; Dickason Cap.4; Negri 2008, R-01/R-25/R-24 (🟡/🟢 secundária) | a confirmar | `Q_L=15`? — ver nota | Presets de partida | `sim:03c` L720–760 (`alignName` e tabelas); `sim:03a` L60–180 | Comparação com a tabela citada; falta conferir valores na fonte primária | Constantes de preset com precisão finita | B | OK; conferir tabela do R-01 |
| **EQ-VB-04** | `F_b = F_s·α^0,31`, `F_3 = F_s·α^0,44` (`α = V_as/V_b`) | Ajuste empírico de presets | Keele 1975; Small 1973; Steele `PORTED.XLS`, R-07/R-05/R-19 (🟡/🔴) | a confirmar | Só para `α` nos domínios de ajuste (~1–10; ver `09_Empirical_Parameters`) | **Uso restrito a presets/autotune**; `F3` reportado deve vir da curva quando disponível | `sim:03c` L606–607; `sim:03a` L155–156 (QB3 `Vb=15·Qts^2.87·Vas`) | Fixture secundário do Guardian (`Fb=44,62 Hz` ±0,02) é regressão; **não** prova | Erro típico cresce fora do domínio | C | Uso como preset apenas; `F3` exibido é substituído pela curva real (`03c` L1801+) |
| **EQ-VB-05** | `X(s)/X_ref = (s_n² + (s_h/Q_L)s_n + h) / (h·D(s_n))` (função de deslocamento do cone, Small 1973 Eq. 24) | Derivação da malha | Small 1973 Eq. 24, R-05 (🟡) | a confirmar | Linear | Domínio linear | `sim:03c` L1530–1538 (G8) | Golden Master / BFRD Module 3 | n/q | B (alvo A) | OK (Small 1973 Eq. 24 corrigida; `BR-CRIT-08`) |
| **EQ-VB-06** | `U_P = ...`, `U_D = ...` (velocidade de volume no duto e no cone) | Continuação e saída da malha acústica | Small 1973 Eqs.7–11; Futtrup, R-05 (🟡) | a confirmar | Linear | idem | `sim:03c` L1459/1466 (G2/G10) e L1488–1492 (G9); `bfrd:vented.js` L160–200 | Testes de energia `G2/G10` no Guardian | n/q | B (alvo A) | OK |
| **EQ-VB-07** | `Z_in(jω)` com dois picos; impedância do duplo pico | Impedância elétrica do sistema reflex | Small 1973 Eq.11; Silva `DUTOS.pdf` Fig.1.2, R-05/R-14 (🟡/🟢) | a confirmar | Linear | idem | `sim:03c` L1507–1569 (G11); `bfrd:vented.js` `findImpedancePeaks` L235 | Golden Master; falta medição | n/q | B (alvo A) | OK |
| **EQ-VB-08** | `Q_L(V_b)` dependente do volume | Perda de vazamento estimada | Small 1973 Part I p.365; Bullock 1980; Futtrup 2020, R-05/R-39/R-45 (🟡) | a confirmar | Caixas reais típicas | Estimativa | `Q_L` é **entrada do usuário** (`sim:03c` L1327, `00-constants.js`, default `7` conforme `BF-MASTER §6.4`); sem modelo automático | Sem teste | `R-39` com título incompleto (`D-3`) | B | OK (`default 7` corrigido; `BR-CRIT-08`); confirmar `R-39` |
| **EQ-VB-09** | Interpolação logarítmica para achar `−3,01 dB` na curva | Método numérico | Métodos numéricos padrão | — | Curva suave em log-f | — | `sim:03c` L1801+ (`F3_sys` a partir da curva) | Comparação com valor analítico quando disponível | Erro de interpolação ~ bin spacing | B | OK |

### 4.6 Domínio 6 — Física e Aerodinâmica de Dutos (`EQ-PRT`)

**Implementação:** `sim:03a-auto-design-ports.js` (`autoSizeBassReflexPort`, `portEndCorrection`, `computePortGeometry`), `sim:05a-cad-floors-autofix.js` (`bfSlotHelmholtzCoefs` L9, autofix de slot), `sim:03c-physics-solver.js` L235–242 (`computePortStrouhal`), L1487–1498 (G9), `sim:01-presets-analysis.js` L360–395 (avisos G9). O CAD reutiliza as mesmas equações de Helmholtz para dimensionar slot (`05a`).

| ID | Equação / variáveis (SI) | Derivação | Fonte primária (status) | Pág./eq. | Hipóteses | Validade | Implementação | Teste independente | Incerteza | Classe | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|
| **EQ-PRT-01** | `ω_b = c₀·√(S_p/(V_b·L_eff))`; rad/s | Ressonador de Helmholtz (1 g.d.l.) | Helmholtz 1860; Rayleigh 1896; Sette Silva 2003 Eq.1.24, R-11/R-14 (🟡/🟢) | a confirmar | Duto curto rígido, `kL ≪ 1`, parede rígida, sem fluxo médio | Banda do bass-reflex; abaixo de `λ/2` do duto | `sim:03a` L221–310 (inversão para `Lv`); `sim:05a` L9–27 | Caso analítico `Lv`→`Fb` em teste; Falta oráculo independente | n/q | B (alvo A) | OK |
| **EQ-PRT-02a** | `L_eff = L_v + k_end·d`; m — `d = dEndM`: diâmetro interno individual (circular), `2√(Sp/π)` (slot, área) ou `2√(A_tri/π)` (triangle, 1 boca) | Correção de extremidade | Small 1973; Dickason Cap.4; Sette Silva `DUTOS.pdf` Eq.1.14–1.23, R-05/R-25/R-14 (🟡/🟢) | Eq.1.14–1.23 (R-14) | Duto maciço; extremidade plana; sem flange quando `k` unflanged | `d ≪ λ` | `sim:03a` `computePortGeometry` (`portEndCorrection` → `kEnd`; `dEndM`; `deltaLM = kEnd·dEndM`; expõe `dEndM`/`deltaLM`) | `tests/port-end-correction.test.js` (prova `kEnd`, `d`, `ΔL` e `L_eff = L_v + ΔL`); falta medição | n/q | B (alvo A) para `d`; ver EQ-PRT-03 | **WP-12 (2026-12-17):** `d` documentado por geometria e exposto no retorno; `dEndM` ≠ `DeqM` do feixe (circular) e ≠ `Dh` (slot) |
| **EQ-PRT-02b** | Formulação prática em cm/L (Steele/Negri Eq.3.34) | Reescrita unitária | Steele `PORTED.XLS` v1.8; Negri 2008 Eq.3.34, R-19/R-24 (🔴/🟢) | a confirmar | Mesmas de PRT-01 | Prática em cm/L | Não usada explicitamente; `03a` opera em SI | — | — | B | Referência secundária; não implementada |
| **EQ-PRT-02c** | Bug raio vs. diâmetro em `analyzeBentPort` | Erro de implementação histórico | — | — | — | — | **Não encontrada ativa** (`computePortGeometry` usa `dEndM` em metros a partir do diâmetro em `03a` L899–900) | Regressão recomendada para duto dobrado | — | E (histórico) | Sanado; `R-15` (Idelchik) continua pendente para perda de cotovelo |
| **EQ-PRT-03** | `k_fl = 4/(3π) ≈ 0,4244` (flanged), `k_unfl = 0,3066` (unflanged) em `L_eff = L + k·D` | Solução clássica de radiação | Rayleigh 1896; Levine & Schwinger 1948; Sette Silva `DUTOS.pdf` Eq.1.14–1.23, p.7, R-11/R-12/R-14 (🟡/🟢) | Eq.1.14–1.23 (R-14) | Extremidade circular, `ka ≪ 1` | Baixas frequências | `sim:03a` `portEndCorrection(portType)` sobre `d = dEndM`: `round`/`slot` 0,732 = 0,465·(π/2) = 0,7304 (1 flangeada + 1 livre, R-14 eq.1.14–1.23) \| `flared` 0,850 ≈ 8/(3π) = 0,8488 (2 flangeadas — hipótese) \| `slot_wall`/`triangle` 1,343 = b empírico 1,34312 (R-14 eq.1.86: D = 10 cm, Vb = 250 L, em par com a = 38993) | `tests/port-end-correction.test.js` (tabela `kEnd`, identidades numéricas, `ΔL`) | n/q | B (0,732) / C (0,850 e 1,343) | **WP-12 (2026-12-17):** origem conferida em R-14; 0,732 = B; 0,850 e 1,343 são **heurísticas de projeto sem derivação para a geometria aplicada** (R-13 2ª mão; R-15 pendente cobre perda em cotovelo); valores mantidos |
| **EQ-PRT-04** | Correção de duto retangular/slot via diâmetro equivalente de área; `D_h = 4A/P` só para Reynolds | `Deq = 2√(S/π)` (Ingard/Sette) e `D_h` hidráulico | Sette Silva `DUTOS.pdf` Seção 1.11, citando Ingard 1953, R-14/R-13 (🟢/🟡) | a confirmar | Duto retangular, `ka` pequeno | Slots | `sim:03a` `computePortGeometry` (`Sp`, `DeqM = 2√(Sp/π)`, `DhCm = 4Sp/P`, `aspectRatio`); `DeqM` = `dEndM` do slot; CAD `05a` usa `bCoef` para slot | `tests/port-end-correction.test.js` prova `DeqM` (área) ≠ `Dh` | n/q | B | **WP-12 (2026-12-17):** confirmado que `DeqM` é equivalente de área (não `D_h`); `D_h` fica para Reynolds/diagnóstico |
| **EQ-PRT-05** | Acoplamento mútuo de múltiplos dutos (`N_p > 1`) | Interação de bocas | Sette Silva `DUTOS.pdf` Seção "Dutos Múltiplos" eq.1.58–1.61 e 1.62–1.70, R-14 (🟢) | p.14–15 (eq.1.58–1.70) | Dutos próximos, mesma fase | Vários dutos | `sim:03a` `computePortGeometry`: `dEndM` = diâmetro individual (não `DeqM = dDia·√N`), cada boca com `kEnd·d` — **regime desacoplado**; R-14 despreza explicitamente a alteração de `L_c` pela proximidade (texto após eq.1.61 e 1.70) | `tests/port-end-correction.test.js` (d individual vs `DeqM` do feixe) | n/q | C (acoplamento) | **WP-12 (2026-12-17):** avaliado; R-14 não fornece fórmula geral de acoplamento (eq.1.79–1.96 são ajuste empírico e procedimento de BP, não acoplamento mútuo); mantido o modelo desacoplado de R-14, declarado como limitação — validar por medição |
| **EQ-PRT-06** | `v_port = U_p/S_p` (pico/RMS) | Continuidade | Small 1973 Part II; Sette Silva `DUTOS.pdf` Seção 1.15.1, R-05/R-14 (🟡/🟢) | a confirmar | Incompressível no duto | Linear; sem compressibilidade do ar no duto | `sim:03c` L1489–1492 (G9); `sim:03a` (vDuto/vAir) | Golden Master / BFRD vented | Sensível a `Sp` e `Lv` | B | OK |
| **EQ-PRT-07** | `Ma = v_port/c₀`; limites de ruído (`5% Mach` aviso = `c·0,05` / `7% Mach` crítico = `c·0,07`; `flared: max(24,0, c·0,07)`; `machPct`) | Número de Mach e limiares de chuffing | Small 1973; Vanderkooy 1998; Salvatti et al. 2002; Sette Silva `DUTOS.pdf` p.17, R-05/R-16/R-14 (🟡/🟢) | a confirmar | Escoamento oscilatório; limiar depende de geometria e raio de curvatura | **Heurístico**: limiares usuais de projeto | `sim:03a` L70 (`velTarget`), L926–927 (`velWarn = c·0,05`, `velLimit = c·0,07` / `flared: max(24,0, c·0,07)`); `sim:03c` G9 | Sem medição; a matriz não possui fonte primária local para limiares fixos | Limiares ± ? — n/q | C (limiares) / B (`Ma`) | Rotular como critério de projeto heurístico (`5%/7% Mach`); Strouhal em §2.3 (`computePortStrouhal` L244–249 é **investigação**) |
| **EQ-PRT-08** | Diâmetro mínimo contra turbulência (`v_max ≈ 2πF_b·V_d/(N_p·S_1)`) | Critério de projeto | Small 1973 Part II; Dickason; Steele; Sette Silva Eq.1.130, R-05/R-25/R-19/R-14 (🟡/🟢) | Eq.1.130 (R-14) | idem | Prática de projeto | Regra embutida em `autoSizeBassReflexPort` (alvo de velocidade) | — | n/q | C | Semi-empírico; declarar domínio |
| **EQ-PRT-09** | `f_pipe = c₀/(2·L_eff)`; Hz | Primeira ressonância longitudinal `λ/2` | Beranek 1954; Sette Silva `DUTOS.pdf` Seção 1.14, R-27/R-14 (🟡/🟢) | a confirmar | Duto com ambas as pontas abertas | Aviso se `f_pipe < 400 Hz` | `sim:03a` L901 (`fPipe1`); aviso em `01-presets-analysis.js` L359–365 | Falta comparar com medição de duto real | n/q | B | OK |
| **EQ-PRT-10** | `Re = v·D_h/ν`; 1 | Número de Reynolds | Mecânica dos fluidos clássica; Sette Silva Seção 1.15, R-14 (🟡/🟢) | a confirmar | Escoamento em duto | Diagnóstico | **Não implementado** como curva no app | — | ν a 20 °C | B | Referência; se implementado futuramente |
| **EQ-PRT-11** (novo) | Strouhal `St = 2π·f·a/u_pico` com `a` = raio do duto | Indicador de deslocamento/vórtice | Roozen et al. 1998, R-17 (🟡); origem da fórmula de raio: `R-16` | a confirmar | Escoamento oscilatório; **indicador**, não lei | Investigação (§2.3) | `sim:03c` `computePortStrouhal` (`portRadiusM`); `portEndCurvatureRadius` → `meta.rCurvM`/`rCurvVrM`; aviso `01-presets-analysis.js` G9 (heurístico, cita `R_curv`) | `tests/strouhal.test.js` (fórmula, `R_curv`, linguagem heurística) | Falta correlacionar com medição de ruído/porta | n/q | C | **Não é limite universal**; WP-11 (2026-12-17): leitura heurística + `R_curv` exposto como metadado; limiar inalterado |

### 4.7 Domínio 7 — Sistêmicos: PR, BP4, BP6, Baffle, Cabine, DSP, EPDR (`EQ-SYS`)

**Implementação:** `sim:03b-physics-bp-planar.js` (`buildBandPassAcousticModel` L18, `evalBandPassFrequency` L80, `resolvePlanarTunnelGeometry` L221, `buildPlanarAcousticModel` L305, `evalPlanarFrequency` L372), `bfrd:bp4.js`, `bfrd:bp6.js` (`chamberAdmittance` L100), `sim:03c-physics-solver.js` (`evalLinkwitzTransformComplex` L246, `computeLinkwitzTransformCircuit` L266, `evalVoiceCoilInductanceZ` L314, `applyZobelParallel` L327, `computeEpdrAes` L1330, `T_cabin` L1394–1396, group delay L1673, room model L1728–1791, `evalFuttrupGroupDelayLimitMs` L229), `sim:01-presets-analysis.js` (`FILTER_ALIGNMENTS` L792–806, `evalFilterComplex` L808), `sim:08-electrical-dsp.js` (`shelfQtoSlope` L325).

| ID | Equação / variáveis (SI) | Derivação | Fonte primária (status) | Pág./eq. | Hipóteses | Validade | Implementação | Teste independente | Incerteza | Classe | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|
| **EQ-SYS-01** | Passa-faixas 4ª ordem com zero de transmissão em `ω_p` (radiador passivo) | 2 g.d.l. com massa de radiador | Small 1974 Part I, R-06 (🟡) | a confirmar | Linear, PR sem perda | Domínio linear | **Não implementado** como topologia (PR não suportado; BP6 série removida) | — | — | B | Referência para eventual PR futuro |
| **EQ-SYS-02** | Band-pass 4ª ordem (câmara única sintonizada): `H(s) = .../(s²+ω_b/Q_L·s+ω_b²)...` | Acoplamento de câmara selada + duto | Geddes 1989; Dickason Cap.6; Negri 2008, R-32/R-25/R-24 (🟡/🟢) | a confirmar | Linear, `Q_L`, `Q_P` concentrados | Banda passante | `sim:03b` L18–215 (`buildBandPassAcousticModel`, `evalBandPassFrequency`); `bfrd:bp4.js` | Golden Master + BFRD Module 4 (regressão) | `R-32` com título incompleto (`D-3`) | B | OK; confirmar `R-32` |
| **EQ-SYS-03** | Band-pass 6ª ordem paralela (duas câmaras `V_b,F_b` e `V_r,F_bVr`, dutos acoplados à mesma face) | Rede de 3 g.d.l. (câmara frontal, câmara traseira, dutos) | Geddes 1989; Dickason Cap.6; Negri 2008, R-32/R-25/R-24 (🟡/🟢) | a confirmar | Linear; `Q_L`, `Q_P` | Banda passante | `sim:03b` L18–215 (ramo `bp6`); `bfrd:bp6.js` L100 (`chamberAdmittance`) | Golden Master + BFRD Module 4 | `R-32` incompleto | B | OK; confirmar `R-32` |
| **EQ-SYS-04** | Ganho de ângulo sólido: `Ω_rad = 4π` (esfera), `2π` (meia-esfera/infinite baffle), `π`, `π/2` (canto) | Potência radiada em espaço livre/fronteiras | Beranek 1954; Allison 1974, R-27/R-31 (🟡) | a confirmar | Radiação em campo livre; fonte pontual | Baixas frequências | Modelos usam `2π` (`k_p = ρω/(2π)` em `bfrd:free-air.js` L68; `vented.js` L177); Waterhouse embutido no modelo de sala (ver SYS-06) | Consistência de nível com `SPL 1W/1m` | n/q | B | OK; fatores de canto não explícitos fora de sala |
| **EQ-SYS-05** | `H_bs(f) = √[(1 + (f/f0)²)/(1 + (f/f1)²)]` (baffle step, transição `4π→2π`) | Difração de baffle (2 pontos de singularidade) | Olson 1951; Linkwitz 1978 (atribuição suspeita, R-29/R-34; substituir por R-114) (🟡) | a confirmar | Baffle retangular, campo livre | Faixa de transição | **Não implementado** como curva no simulador atual | — | — | C | `D-4`: atribuição `R-34` incorreta; não usar sem `R-114` |
| **EQ-SYS-06** | Ganho de cabine `T_cabin(f) = 20·log10(1 + (√2 − 1)·(F100/f)²)` com `F100 = c/L_cabin` | Modelo de ganho de pressão em cavidade fechada (shelf de 2ª ordem, +12 dB/oit abaixo de `F100`) | Matriz histórica: Classe C **sem fonte**; cabine fechada `L<λ/2`; candidatos R-115/R-116 (🔴) | — | Cavidade fechada, paredes rígidas, volume pequeno | Interior veicular típico | `sim:03c` L1084–1125 (perfil externo), L1394–1396 (`G4`/`G6` com `T_cabin`) | Comparação qualitativa; **sem medição** | Forma de shelf escolhida de forma heurística; não provada | **D** | `D-6`: heurística de produto sem fonte. *Modelo de sala arquitetural* em `03c` L1728–1791 (Waterhouse + modos + Schroeder) é outro modelo, também sem fonte primária local — classificar como C/D e ancorar em `R-115`/`R-116` na Fase 2. **F2.0/WP-04 (2026-12-16):** `modelNote` de `G5`/`G7`, subtítulo do KPI `F100`, tooltip do campo `Cabine (m)` e dossiê passam a declarar "heurístico (F100 = c/L) — não é geometria 3D". |
| **EQ-SYS-07** | Família Butterworth (`Q` dos polos), Bessel (`Q/s`), Chebyshev; 2ª–8ª ordem | Polinômios normalizados de filtro | Butterworth 1930; coeficientes Bessel tabelados; R-35 (🟡) | a confirmar | Filtros lineares contínuos; discretização em `s=jω` | Faixa de áudio | `sim:01-presets-analysis.js` L792–806 (`FILTER_ALIGNMENTS`: BW6…BW48, BS**, LR**), `evalFilterComplex` L808 | Falta conferir coeficientes contra tabela primária; teste numérico `∣H(fc)∣` seria direto | Arredondamento a 8 algarismos | B | OK; documentar coeficientes Bessel (BS**) |
| **EQ-SYS-08** | Linkwitz-Riley 2ª/4ª ordem (cascata de Butterworth; `Q=0,5` para LR2; dois BW2 para LR4) | Cruzamento em fase (`−6 dB` em `fc`) | Linkwitz 1976, R-33 (🟡) | a confirmar | Filtros lineares | Crossover ativo/DSP | `sim:01-presets-analysis.js` L792–806, `evalFilterComplex` L808; **Transformada de Linkwitz** em `03c` L246/L266 (`H(s)=(s²+(ω0/Q0)s+ω0²)/(s²+(ωp/Qp)s+ωp²)`) e síntese biquad L265+ | Filtro LR: falta teste de soma em fase; LT: identidade algébrica verificável | n/q | B | OK |
| **EQ-SYS-09** | Zobel: `R_z = 1,25·R_e`, `C_z = L_e/R_z²`; rede em paralelo com o driver | Cancela parte indutiva da impedância | Dickason Cap.7; Negri 2008 p.85, R-25/R-24 (🟢 secundária) | p.85 (R-24 citado) | `L_e` puro; `R_e` constante | Compensação aproximada | `sim:03c` L314 (`evalVoiceCoilInductanceZ`), L327 (`applyZobelParallel`); `08-electrical-dsp.js` | Teste numérico de impedância compensada é direto | `1,25` é fator empírico | C (fator 1,25) / B (rede) | Aceitável como aproximação; declarar fator |
| **EQ-SYS-10** | Filtro notch RLC paralelo sintonizado em `F_s` | Rede ressonante série/paralela | Dickason Cap.7; Negri 2008 p.86, R-25/R-24 | p.86 (citado) | Linear | Compensação de pico | **Não implementado** no núcleo (apenas documentação/UI?) | — | — | B | Lacuna declarada |
| **EQ-SYS-11** | `τ_g(f) = −dφ/dω` (diferença finita `−Δφ/(2π·2·df)`) | Teoria linear de sistemas | Papoulis 1962; Futtrup `time_theory.rst`, R-36 (🟡) | a confirmar | Fase desdobrada (`unwrap`), sistema mínimo de fase | Banda simulada | `sim:03c` L1673; `bfrd:free-air.js` L95; `vented.js` L222 | Golden Master/regressão; falta verificação por fase analítica | Erro de diferença finita ∝ `df²` | B | OK. *Curva perceptual de Futtrup* (`03c` L229) e limiar `20 ms` (`01` L195) = **C/D heurística** sem fonte local |
| **EQ-SYS-12** | `EPDR = 0,25·∣Z∣/den(θ_Z)` (forma AES de Benjamin/Howard) | Resistência equivalente de pico dissipada em amplificador classe AB | Benjamin 1994; Sette Silva, Bortoni & Noceti; Howard 2007, R-37/R-38 (🟡) | a confirmar | Carga reativa linear, amplificador push-pull classe B/AB | Áudio; diagnóstico de carga (`Re(Z) > 0`) | `sim:03c` L1330–1336 (`computeEpdrAes`, `03c:1388-1389`), aplicado em L1374 e L1507+ | Teste numérico: `θ=0 ⇒ EPDR = ∣Z∣` (corrigido; `SEAL-CRIT-02`) | n/q | B | OK (`θ=0 ⇒ EPDR = ∣Z∣`); limiares SOA em `ELE` |
| **EQ-SYS-13** | `P_max,mec(f) = min(P_e, P_e·(X_max/X(f))²)`; `P_e` térmica constante | Limitação simultânea por excursão e potência nominal | Small 1972/1973; Dickason, R-02/R-05/R-25 (🟡) | a confirmar | Linear; `X_max` e `Pe` constantes | Só domínio linear (§2.4) | `sim:03c` L1483–1485 (`G1`), L1711–1725; alertas `01-presets-analysis.js` L242+ e `ANALYSIS_THRESHOLDS` L191 | Golden Master; falta teste de `P_max(f)` analítico | `Pe` nominal não é limite térmico dinâmico | B | OK com ressalva térmica (§4.11) |

### 4.8 Domínio 8 — Planar / TMM-ABCD 1D (`EQ-PLN`)

**Implementação:** `sim:03b-physics-bp-planar.js` L221–535 (`resolvePlanarTunnelGeometry` L221, `buildPlanarAcousticModel` L305, `evalPlanarFrequency` L372); espelho `bfrd:planar-horn.js` (`resolveRearVent` L35, `effectiveParams` L62, `d_end` L88, `alpha_wall` L95, `Qt` 20/24 L96); CAD prismático `sim:06b-cad-planar-channel.js`. **Auditoria completa:** [`docs/AUDITORIA-PLANAR-TMM.md`](./AUDITORIA-PLANAR-TMM.md).
**Hipóteses comuns:** guia 1D uniforme (área constante), parede rígida com perda visco-térmica de camada limite, radiação de boca aproximada, câmara traseira de 1 nó. **Status de classe:** o módulo **não pode ser promovido a A** enquanto `R-112` (Munjal) estiver bloqueada e a Etapa D de medição não for executada.

| ID | Equação / variáveis (SI) | Derivação | Fonte primária (status) | Pág./eq. | Hipóteses | Validade | Implementação | Teste independente | Incerteza | Classe | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|
| **EQ-PLN-01** | TMM/ABCD de duto uniforme com perdas: `[P1;U1] = M·[P2;U2]`, `M = [[cosh γL, Z0 sinh γL],[Z0⁻¹ sinh γL, cosh γL]]`, `γ=α+jβ`, `Z0=ρc/S_t` | Solução 1D da equação de onda com perda distribuída | Webster 1919 (R-111 🟢, para guia cônico); **matriz uniforme canônica via R-112 bloqueada** | R-111 Eqs.30-31 (citado em D-10, a confirmar na fonte local) | `Z0` real com `γ` complexo (baixa perda, `A-2`); área constante | `ka` pequeno no modo plano; `δ/r_h < 0,25 %` no caso de referência | `sim:03b` L407–442 (expansão em reais de `cosh/sinh`); `bfrd:planar-horn.js` L88–100 | Oráculo complexo independente reproduz `H`, `Zin`, `Uc` com erro relativo ≤ 3×10⁻⁵ (Auditoria §1) — **prova consistência algébrica, não validade física** | Erro de `Z0` real é de 2ª ordem em `δ/r` | B | `R-112` bloqueada; **não promover a A** |
| **EQ-PLN-02** | `α_parede = (1 + (γ−1)/√Pr)/(r_h·c)·√(ν·ω/2)`, `thermoFactor=1,4747`, `ν_ar=1,516×10⁻⁵` | Atenuação visco-térmica de camada limite (Kirchhoff-Benade) | Kirchhoff/Benade (2ª mão; sem PDF no acervo; ver Auditoria §2.1) | a confirmar | Camada limite fina (`δ ≪ r_h`), parede isotérmica/rígida | `δ/r_h < 0,25 %` no caso de referência (20–500 Hz) | `sim:03b` L356–359; `bfrd:planar-horn.js` L95 (`alpha_wall`) | Comparação de ordem de grandeza OK; `A-7`: constantes fixas em 20 °C, não seguem `AtmosphereState` | n/q | B | OK com ressalva `A-7` |
| **EQ-PLN-03** | `α_Q = k/(2Q_t)`, `Q_t = 20` (quadrado) / `24` (triângulo) | Perda empírica somada à atenuação de parede | **Sem fonte** (`D-9`, `A-1`) | — | Guia com perdas de contorno não modeladas | Só calibração empírica | `sim:03b` L360, L408; `bfrd:planar-horn.js` L96 | **Domina a atenuação do guia: 17,6×–72,2× a perda visco-térmica** (`A-1`: 15×–74×) — sem validação | Desconhecida; é dominante | **D** | Proibida como afirmação física; **F2.2/WP-08 trilha A** quantificou a banda (`docs/PLANAR-SENSITIVITY.md`, `tests/planar-sensitivity.test.js`) e a UI rotula "perda empírica"; falta ancorar em `R-112`/medição |
| **EQ-PLN-04** | Radiação de boca: **padrão Beranek** `R/Z0 = ka²/(2+ka²)`, `X/Z0 = (8/(3π))·ka/(1+0,48·ka²)`; **opção `exact` (`KB-05-EQ-005`)** `R/Z0 = 1 − 2J1(2ka)/(2ka)`, `X/Z0 = 2H1(2ka)/(2ka)` (Struve de ordem 1), `a_mouth = √(S_t/π)` | Padrão = aproximação empírica de pistão em baffle infinito `2π`; opção = pistão circular exato | Beranek 1954 (R-27, 🟡); pistão exato `KB-05-EQ-005` | a confirmar | Pistão circular equivalente à seção real (`A-6`) | Beranek diverge do exato em `ka ≳ 0,9`: caso de referência −1,29 dB @200 Hz, −1,89 dB @300 Hz, pior −2,14 dB @241 Hz; `R` −21,2% (`ka=1`) e −35,5% (`ka=2`) | `sim:03b` `planarRadiationImpedance`; `bfrd:planar-horn.js` `planarRadiationImpedance`; UI `wlPlanarRadiation` | `tests/planar-radiation.test.js` — oráculos `scipy.special` (J1/H1) + limites `ka→0` + envelope de desvio (`docs/PLANAR-RADIATION.md`, `A-3`) | Desvio até ~2,1 dB em 300 Hz (referência); até ~3,3 dB em triângulo+selada | C (Beranek padrão) / B (opção exata) | **WP-13 (2026-12-17):** `exact` implementado como opt-in (série p/ `2ka≤20` + assintótica); `beranek` permanece default (nenhuma curva padrão muda); trocar o default exige decisão explícita de física/limiar + re-baseline do Golden Master |
| **EQ-PLN-05** | Acoplamento de topologia: selada `Z_carga = Z_R + Z_th`; quadrado ventilado `r_out = t_u + (Z_R·Y_Cb − 1)`; triângulo ventilado acopla duto traseiro na garganta (sistema 2 nós por determinante) | Rede nodal de 1 grau de liberdade + guia | Decisão de modelagem documentada `PLANAR-VALIDATION-REPORT-V1.md`; **sem fonte canônica** (`R-112`) | — | Câmara traseira de 1 nó; duto traseiro irradia no plano da boca | Guias curtos | `sim:03b` L444–502; `bfrd:planar-horn.js` L35–70 (`resolveRearVent`, `effectiveParams`) | Oráculo numérico confirma equivalência algébrica (≤3×10⁻⁵) | n/q | B | Modelagem documentada; sujeita a `R-112` |
| **EQ-PLN-06** | Câmara traseira: `C_ab = V_b/(ρc²)`, `M_ap = 1/(ω_b²C_ab)`, `R_ap = ω_b·M_ap/Q_p` com `Q_p = 60`; `G_ab = ω_ref·C_ab/Q_L` | Rede de 1 nó com perdas | `Q_p=60` **sem fonte** (`A-4`, `D-9`); perda de vazamento `Q_L` = convenção do módulo vented | — | Linear, perda concentrada | `Q_p=60` difere da radiação pura em 3,3× em 41 Hz (`A-4`) | `sim:03b` L332–343; `bfrd:planar-horn.js` L62–70 | `Qp ∈ [10,60]` desloca a forma ≤ 1,167 dB e o pico ≤ 0,019 dB; câmara selada ignora `Qp` (desvio 0) | Desconhecida | C (Qp=60) / B (rede) | **F2.2/WP-08 trilha A**: banda em `docs/PLANAR-SENSITIVITY.md` + teste; `Q_p` ainda empírico até `R-112`/medição |
| **EQ-PLN-07** | Diagnósticos geométricos: `f_λ/4 = c/(4L_t)`, `f_λ/2 = c/(2L_t)` (pré-visualização do guia); duto traseiro `d_end = 8/(3π)·a`? (ver nota) | Ressonâncias de tubo aberto/fechado | Beranek 1954 (R-27 🟡); geometria | a confirmar | Tubo 1D sem perdas | Diagnóstico de sintonia | `sim:03b` L221–303 (`resolvePlanarTunnelGeometry`), `03c` L931–948; `bfrd:planar-horn.js` L88 | Consistência geométrica com CAD prismático (`06b-cad-planar-channel.js`) | n/q | B | OK; conferir fator `d_end` do solver de referência contra `EQ-PRT-03` |

### 4.9 Domínio 9 — Elétrico, Cabeamento, DSP e Amplificador (`EQ-ELE`)

**Implementação:** `sim:08-electrical-dsp.js` `updateElectrical` L6–340 (associação de impedâncias L45–70, cabos L163–210, crossover/Zobel L287–292, limiter L282–286, shelf L325), `sim:03c-physics-solver.js` (Zobel L327, semi-indutância L314, LT L246/266, EPDR L1330), `sim:01-presets-analysis.js` L344–355 (SOA).

| ID | Equação / variáveis (SI) | Derivação | Fonte primária (status) | Pág./eq. | Hipóteses | Validade | Implementação | Teste independente | Incerteza | Classe | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|
| **EQ-ELE-01** | Associação de impedâncias: série `Z = ΣZ_i`; paralelo `Z = (Σ1/Z_i)⁻¹`; DVC série/paralelo; arranjo série-paralelo `N_s×N_p`; impedância final `<0,5 Ω` = crítico | Leis de Ohm/Kirchhoff para carga resistiva nominal | Primeiros princípios (álgebra de circuitos) | — | Carga nominal resistiva `Z_nom`; ignora reatância | Rede de drivers | `sim:08-electrical-dsp.js` L45–85 | Reversão numérica simples (4×4 Ω paralelo = 1 Ω) | n/q | **A** | OK |
| **EQ-ELE-02** | Cabo: `ρ₂₅ = 0,017241·(1+0,00393·5)` Ω·mm²/m; `R_loop = ρ·2L/A`; `V_drop = I·R`; perda áudio `20log10(Re/(Re+R_loop))`; `DF_eff = Re/(8/200 + R_loop)` | Lei de Ohm + seção circular | Resistividade do cobre (referência padrão, não registrada em `R-xx`); fator `8/200` = impedância de saída fixa assumida | — | Condutor DC homogêneo; `DF` fixo do amplificador | Instalação automotiva/áudio | `sim:08-electrical-dsp.js` L167–207 | Cálculo reverso direto; falta fonte para o `DF=200` fixo | n/q | B (resistência) / C (DF fixo) | `DF_eff` é heurística: não usar como especificação de amplificador |
| **EQ-ELE-03** | `I_max = P/(V_bat·0,82)`; `maxAmp = 14,5·gauge^0,62` (A, gauge em mm²); aviso de queda > 5 % ou `V_amp < 10,5 V` | Estimativa de corrente DC + capacidade térmica empírica do cabo | **Sem fonte** para `14,5·gauge^0,62` e para 0,82/5 %/10,5 V | — | Cabo de cobre em ar livre; regime contínuo | **Segurança elétrica** | `sim:08-electrical-dsp.js` L170–194 | **Falta** ancorar em tabela/norma (ex.: NBR/ISO/ABNT de seção × corrente) | Desconhecida; potencialmente perigosa se otimista | **D** | **P0 Fase 2:** ancorar ampacidade em norma. **F2.0/WP-01 (2026-12-16):** promessa de segurança removida da UI — o alerta agora diz "ampacidade estimada excedida … estimativa empírica — confirme na tabela do fabricante". Nenhum limiar numérico mudou. |
| **EQ-ELE-04** | Limiares de SOA/EPDR: alerta `EPDR < max(1 Ω, 0,5·Z_nom)`; classe AB: ≥3,2 Ω / ≥1,8 Ω / <1,8 Ω; classe D: `Z_mag ≥ 1,8 Ω & EPDR ≥ 1,2 Ω` | Recomendações heurísticas de compatibilidade amplificador-carga | **Sem fonte** para os limiares (derivados do EPDR de `R-37/R-38`, mas números não constam de norma citada) | — | Carga reativa típica; amplificadores classe AB/D | Diagnóstico | `sim:01-presets-analysis.js` L344–355; `sim:08-electrical-dsp.js` L93–117 | Sem teste; classificar como orientação de produto | n/q | **D** | **F2.0/WP-01 (2026-12-16):** os três limiares deixam de ser vendidos como "seguro"; a UI exibe faixas de EPDR e manda conferir SOA/proteção no datasheet do amplificador. Ainda P1 (WP-10) para ancoragem normativa. |
| **EQ-ELE-05** | Limiter DSP: `attack = attFactor·T` (períodos), `release = relFactor·T`, perfis `sq_slow` (16×), `fast_trio` (6×), default (8×) | Dimensionamento empírico em períodos de `fc` | **Sem fonte** | — | Proteção de excursão | Heurística de produto | `sim:08-electrical-dsp.js` L276–286 | Sem teste | n/q | **D** | Rotular como heurística; não é prescrição de proteção |
| **EQ-ELE-06** | Crossover passivo 2ª ordem (12 dB/8ª): `L = √2·Z/(2π·f_c)`, `C = 1/(√2·2π·f_c·Z)`; rede Zobel `R_z = 1,25·Re`, `C_z = L_e/R_z²` | Protótipo Butterworth 2ª ordem com carga resistiva | Butterworth 1930 (R-35 🟡); Dickason (R-25 🟢 secundária) | a confirmar / p.85 | Carga resistiva nominal; indutância pura | Filtro passivo simples | `sim:08-electrical-dsp.js` L287–292; Zobel em `03c` L327 | Falta teste com carga real reativa | Fator 1,25 empírico | B (filtro) / C (Zobel) | OK como ponto de partida |
| **EQ-ELE-07** | Semi-indutância da bobina (Leach): `Z_Le(jω) = L_e·ω_ref^(1−n)·ω^n · e^(j·π·n/2)`, referência em 1 kHz, `n ∈ [0,40; 1,0]` (n=1 → `jωL_e`) | Modelo de indutância de Lei de potência (Leach/Wright) | Leach 2002; Wright 1990, R-20/R-21 (🟡) | a confirmar | Bobina com perdas dinâmicas; `n` constante na banda | 20 Hz–20 kHz (domínio linear) | `sim:03c` L313–324 (`evalVoiceCoilInductanceZ`); expoente extraído em `08b` L198–212 | Consistência em 1 kHz; falta comparação com impedância medida | `n` ajustado só com fase; incerteza alta sem fase | B | OK; expoente agora vem do `.ZMA` |
| **EQ-ELE-08** | Biquad de shelf 2ª ordem: `S(Q,G)` do Audio EQ Cookbook; Transformada de Linkwitz em biquad bilinear 48 kHz (`b0,b1,b2,a1,a2`), ganho DC `(f0/fp)²` | Transformação bilinear + projeto de filtro | Audio EQ Cookbook (R-118 🟡); Papoulis; síntese digital padrão | — | Transformação bilinear **sem prewarping** (`k = 2·fs` em `03c:285-313`; desvio vs `s` declarado em `BF-PROT-SEALED §4.3`); estabilidade em `f ≪ fs` | Faixa de áudio (`f/f_s` baixo) | `sim:08-electrical-dsp.js` L324–332 (`shelfQtoSlope`); `sim:03c` L266–294 | Verificação do ganho DC exato já comentada; falta teste de resposta em frequência digital | Arredondamento; warping perto de Nyquist | B | OK (corrigida nota de prewarping; `SEAL-CRIT-02`); `R-118`/`R-119` a obter |

### 4.10 Domínio 10 — Metrologia `.ZMA` (`EQ-MET`)

**Implementação:** `sim:08b-zma-metrology.js` (`parseZmaText` L11, `estimateReFromZma` L95, `extractFreeAirTSFromZma` L123, `computeVasFromMethod` L248, `auditEnclosureFromZma` L333, `inferNominalImpedanceIEC` L41).

| ID | Equação / variáveis (SI) | Derivação | Fonte primária (status) | Pág./eq. | Hipóteses | Validade | Implementação | Teste independente | Incerteza | Classe | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|
| **EQ-MET-01** | `Re ≈ min(Re(Z))` fora da região do pico (janelas `f ≤ 0,40·F_s` e `1,6·F_s…max(8F_s,500)`), usando `Re(Z)=∣Z∣·cosφ` se houver fase | Estimativa prática de resistência DC por impedância | Prática de medição (D'Appolito, R-117 🔴) — **sem fonte formal** | — | Banda fora da ressonância; `Re` ≈ parte real mínima | Woofer típico; falha se ressonância não isolada | `sim:08b` L95–121 | Sem teste sintético dedicado | Erro tipicamente de 1–5 % (estimativa) | **D** | Melhorar com medição DC ou ajuste de circuito; declarar heurística |
| **EQ-MET-02** | `Z_mid = √(Re·Z_max)`, `f1/f2` em `Z_mid`, `Q_ms = F_s√(r0)/(f2−f1)`, `Q_es = Q_ms/(r0−1)`, `r0 = Z_max/Re` | Método clássico do pico de impedância (círculo de ressonância) | Small 1972; Dickason; D'Appolito, R-02/R-25/R-117 (🟡/🟢/🔴) | a confirmar | Ressonância isolada; `L_e` desprezível na região do pico; `R_e` medido | Woofers com pico claro (`Z_max > 1,05·Re`) | `sim:08b` L123–181 | Caso sintético verificável (reproduzir pico analiticamente) | Depende de `Re` (MET-01) e da interpolação log-quadrática (`refineExtremumLogQuad` L75) | B | OK; `R-117` pendente |
| **EQ-MET-03** | `L_e(1 kHz) = X_im(1 kHz)/(2π·1000)`; `n = Δln(X_im)/Δln(ω)` (limitado a `[0,40; 1,0]`) | Extração de indutância e expoente semi-indutivo | Wright 1990; Leach 2002, R-20/R-21 (🟡) | a confirmar | `Z = Re + jX`; fase disponível ou `X=√(Z²−Re²)` | Banda acima de ~1 kHz | `sim:08b` L183–212 | idem | Sensível a `Re` e a ruído de fase | B | OK |
| **EQ-MET-04** | Ajuste de Wright: `Kr = ΔRe1/ω1^Xr`, `Xr = Δln(ΔRe)/Δln(ω)`, `Ki`, `Xi` (2 pontos: `fHi2/2` e `fHi2`) | Modelo de impedância do motor com perdas indutivas | Wright 1990 (R-20 🟡) | a confirmar | Dois pontos representam a perda resistiva indutiva | Acima de ~1,5 kHz | `sim:08b` L213–226 (`wright`) | Sem validação contra curva completa | Sensível a ruído de fase | B | OK; falta validação |
| **EQ-MET-05** | Auditoria de caixa: pico `> 1,12·Re`, vale `< 0,92·min(picos)`, separação `> 1,18×`; 2 picos → `F_b` no vale; 1 pico → `F_c/Q_tc` | Regras heurísticas de detecção de topologia | **Sem fonte** (limiares empíricos internos) | — | Curva com ruído moderado | Caixas selada/refletor com picos bem definidos | `sim:08b` L333–413 | Sem teste com curvas ruidosas | Pode classificar errado caixas muito amortecidas | **D** | Rotular limiares; criar caso de teste na Fase 2 |
| **EQ-MET-06** | Reversão por sensibilidade: `η0 = 10^(SPL/10)/k_spl`, `V_as = η0·c³·Q_es/(4π²F_s³)`, `C_ms = V_as/(ρc²S_d²)`, `M_ms = 1/(ω_s²C_ms)` | Inversão de MOT-02/MOT-03 | Small 1972; R-02 (🟡) | a confirmar | Pistão em `2π`, domínio linear | Woofers de radiador direto | `sim:08b` L290–300 (`spl_1w`) | Verificação reversa direta | Depende da coerência `SPL(112,4)` vs `112,16` | B | OK |

### 4.11 Domínio 11 — Térmico (`EQ-THM`)

**Implementação:** `sim:03c-physics-solver.js` L457, L473–477 (`thermalFactor`, `Re`, `Qes`, `powerCompDb`), L588–596 (badge); `sim:03a-auto-design-ports.js` L403–404 (Qes); `sim:01-presets-analysis.js` `thermalWarnDb: -1.0` L196.

| ID | Equação / variáveis (SI) | Derivação | Fonte primária (status) | Pág./eq. | Hipóteses | Validade | Implementação | Teste independente | Incerteza | Classe | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|
| **EQ-THM-01** | `R_e(T) = R_e,0·(1 + α_Cu·ΔT)`, `α_Cu = 0,00393 /°C`; `Q_es(T) = Q_es,0·(1+α_CuΔT)` | Coeficiente térmico linear do cobre | Física de materiais (coeficiente do cobre ≈0,0039/°C; valor não registrado em `R-xx`) | — | Bobina homogênea; `ΔT` uniforme; linearidade do cobre | ΔT moderado (≤ ~100–150 °C) | `sim:03c` L474–476; `sim:03a` L404 | Teste direto de identidade; falta confirmar coeficiente | Variação do cobre com pureza; não-linearidade em ΔT alto | B | OK; `ΔT` é **entrada manual** do usuário |
| **EQ-THM-02** | `PowerComp = −10·log10(1 + α_Cu·ΔT)` (dB) para `ΔT>0` | Perda de sensibilidade pela variação de `R_e` a potência/pressão | Derivação própria a partir de THM-01 | — | `ΔT` estático imposto; sem troca de calor | Estimativa em regime | `sim:03c` L477 | idem | `ΔT` desconhecido sem modelo térmico | C | **Entrada manual**, não previsão. **F2.0/WP-03 (2026-12-16):** UI (`template.html`), badge, gráfico G6 e dossiê passam a dizer "ΔT informado" e "não é previsão térmica". Nenhum número mudou. |
| **EQ-THM-03** | Limite/alerta térmico: `thermalWarnDb = −1,0 dB`; `Pe` nominal como teto | Limiares de UI | **Sem fonte** (constantes internas) | — | `Pe` de catálogo | Diagnóstico | `sim:01-presets-analysis.js` L196; `sim:03c` L1711–1725 | Sem teste | — | **D** | **Sem modelo dinâmico** `R_th`/`C_th`/curva dB×tempo — `R-103` e `R-123` pendentes. **F2.0/WP-03 (2026-12-16):** as mensagens de compressão passam a marcar o ΔT como informado. |

### 4.12 Domínio 12 — Mecânico, Gabinete e CAD (`EQ-MEC`)

**Implementação:** `sim:03c-physics-solver.js` L297–311 (`computeConeFrontVolumeL`), `sim:05c-cad-routing-bom.js` L406–428 (balanço volumétrico), L534–546 (rigidez de painel), L954–960 (BOM/peso/chapas), `sim:05a-cad-floors-autofix.js` (Helmholtz de slot L9–27, autofix), `sim:05b-cad-validator.js` (regras CAD), `sim:06b-cad-planar-channel.js` (túnel planar prismático). **Testes existentes:** `tests/cad-matrix.test.js`.

| ID | Equação / variáveis (SI) | Derivação | Fonte primária (status) | Pág./eq. | Hipóteses | Validade | Implementação | Teste independente | Incerteza | Classe | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|
| **EQ-MEC-01** | Excursão: `X(f) ≤ X_max` (crítico em `ratio ≥ 1`; alerta em `≥ 0,90`); `P_max,mec` ver SYS-13 | Limite mecânico declarado pelo fabricante | Small 1972; Dickason, R-02/R-25 (🟡/🟢); definição de `X_max` varia (`R-101` 🔴) | a confirmar | Deslocamento linear do cone | Só domínio linear | `sim:01-presets-analysis.js` L242–270; `sim:03c` L1483–1485 | Golden Master/regressão; falta ensaio | `X_max` de catálogo ≠ limite real de não-linearidade | C (limiar 0,90/1,0) / B (relação) | Declarar que `X_max` é convenção de catálogo |
| **EQ-MEC-02** | Balanço volumétrico: `V_net = V_bruto − V_sub − V_parede_porta − V_travamentos`; `V_bruto = V_b + V_sub + V_bracing`; `V_ext` por tronco prismático/trapezoidal | Geometria elementar | Geometria (primeiros princípios) — validada por `tests/cad-matrix.test.js` | — | Peças rígidas de espessura constante; MDF `t=18 mm` default | Qualquer gabinete suportado | `sim:05c` L406–428, L526–532; `sim:03a` `computePortGeometry` L920–930 (vDuto/vAir/vWall); `sim:03c` L984 | Fechamento volumétrico G07 testado no Guardian/CAD | n/q | **A** | OK |
| **EQ-MEC-03** | Volume frontal do cone: `V_lip + V_tronco − V_calota` (cilindro + tronco de cone + calota esférica) | Geometria dos sólidos | Geometria elementar | — | Simetria axial; `d1,d2,d3,h` medidos | Subwoofers de perfil cônico | `sim:03c` L297–311 | Falta teste unitário dedicado | Erro de medição geométrica | B | OK; adicionar teste |
| **EQ-MEC-04** | Placa de Kirchhoff-Love: `D = E·h³/(12(1−ν²))`, `f₁₁ = (π/2)·√(D/(ρ·h))·(1/a² + 1/b²)`; constantes `E=3,5 GPa`, `ρ=750 kg/m³`, `ν=0,25` | Frequência fundamental de placa retangular simplesmente apoiada | Teoria de placas (textbook, não registrada em `R-xx`); constantes típicas de MDF **sem fonte** | — | Placa isotrópica simplesmente apoiada; sem amortecimento; MDF homogêneo | Estimativa indicativa acima da banda do subwoofer | `sim:05c` L534–540 | Sem medição; cálculo analítico reproduzível | Constantes de material variam ±30 % entre MDFs | B (equação) / C (constantes) | Documentar que é ordem de grandeza; obtenção de fonte para MDF na Fase 2 |
| **EQ-MEC-05** | Travamento: `a_eff = a/(1 + floor(N_trav/2))`, `f₁₁,travado` substitui `a→a_eff` | Regra heurística de subdivisão do vão | **Sem fonte** (não modela rigidez do sarrafo) | — | Travamento rígido divide o painel em partes iguais | Estimativa | `sim:05c` L541–544 | Sem teste | Pode superestimar ganho de rigidez | **D** | Rotular como heurística; não prometer frequência real |
| **EQ-MEC-06** | BOM: `peso_madeira = área·(t/1000)·750 kg`; chapa MDF `2,75×1,83 m`; número de chapas; `V_bracing` | Geometria + densidade | Constantes de fabricação **sem fonte local** (chapa padrão 2750×1830 assumida) | — | MDF homogêneo `750 kg/m³`; chapa padrão | Orçamento/BOM | `sim:05c` L954–960, L406–428 | `tests/cad-matrix.test.js` | Densidade/medidas reais variam | C | OK como estimativa de BOM |
| **EQ-MEC-07** | Regras CAD: `f_pipe`/`Q` do slot via Helmholtz (`bfSlotHelmholtzCoefs` L9), razão de aspecto slot `> 8:1`, `C_4`/posição de duto, diâmetro de haste, limites de chapa; validações `05b` | Geometria + EQ-PRT-01 | Sette Silva `DUTOS.pdf` (R-14 🟢) para o duto; limiares CAD **sem fonte** | — | Regras de manufatura | Gabinetes suportados | `sim:05a` L9–27, L230–290; `sim:05b`; `sim:01-presets-analysis.js` L366–374 (`slotAR > 8`) | CAD matrix tests | Limiares heurísticos | C | OK; rotular AR>8 como recomendação |

---

## 5. Cruzamento com Dúvidas (`D-*`) e Achados Planar (`A-*`)

| ID | Origem | Itens afetados | Estado após Fase 1 | Ação Fase 2/3 |
|---|---|---|---|---|
| **D-1** | `BassForge_Research` cita softwares comerciais | docs de pesquisa (fora do git) | Registrado; não é código | Reescrever em termos de literatura pública (IP hygiene) |
| **D-2** | Autoria do dual added-mass | `EQ-TS-13` | Código não implementa o método dual | Resolver com `R-45`; unificar nomenclatura |
| **D-3** | `R-32` (Geddes) e `R-39` (Bullock) incompletos | `EQ-SYS-02/03`, `EQ-VB-08` | Mantidos em B | Obter referência completa ou rebaixar para C |
| **D-4** | Atribuição `R-34` (Linkwitz, baffle step) suspeita | `EQ-SYS-05` | Não implementado no app; mantido C | Substituir por `R-114` (Vanderkooy/Lipshitz) |
| **D-5** | Citação Leach | `EQ-ELE-07` | Esclarecida (Leach 1989/2003) | Manter `🟡 2ª mão` até PDF local |
| **D-6** | `EQ-SYS-06` sem fonte | `EQ-SYS-06` (cabine) e modelo de sala | Reclassificado **D**; sala em C/D | Ancorar em `R-115`/`R-116` ou rotular heurística |
| **D-7** | `BassForge_Research` fora do git | matriz 64 EQ | Citado como snapshot; não movido na Fase 1 | Decidir versionamento em fase futura |
| **D-8** | Golden Master compartilha premissas | todos os testes | Registrado como regressão, **não prova** | Adicionar dataset medido externo (`R-121`/`R-122`) |
| **D-9** | `QtWaveguide=20/24`, `Qp=60` sem fonte | `EQ-PLN-03`, `EQ-PLN-06` | Reclassificados C/D, dominam atenuação | Calibrar contra medição (Etapa D) |
| **D-10** | Planar app = duto uniforme; solver BFRD colapsa expansão | `EQ-PLN-01/07` | Confirmada a distinção (§2.1) | Documentar app como guia prismático; com `R-111` aplicar matriz cônica em `planar-horn.js`; obter `R-112` |
| **A-1…A-7** | Auditoria planar TMM | `EQ-PLN-01…07` | Integrados nas linhas do domínio 8 | Ver [`AUDITORIA-PLANAR-TMM.md`](./AUDITORIA-PLANAR-TMM.md) §4 |

---

## 6. O Que Ainda **Não** Pode Ser Provado Nesta Fase

| # | Afirmação não provável | Motivo | O que falta |
|---|---|---|---|
| 1 | Validade experimental de qualquer curva SPL/impedância do app | Nenhuma medição física confrontada; Golden Master é sintético e espelha o código | Medições (Etapa D), dataset externo, `R-121`/`R-122` |
| 2 | Promoção a Classe A dos 72 itens em B (e dos 13 em C) | Fontes primárias são `🟡 2ª mão`; não há PDF dos papers originais (Small, Thiele, Beranek, Geddes, etc.) | Obter PDFs em `docs/referencias/` e conferir eq./página |
| 3 | Planar TMM conforme literatura | `R-112` (Munjal) bloqueada; matriz de área variável não usada; `QtWaveguide`/`Qp` sem fonte | `R-112`, `R-111` matriz cônica, medição de guia |
| 4 | `Sh > 120` como critério de duto largo | Tijdeman (1975) depende de shear number e parâmetro de frequência; limiar não se sustenta | **Não adotado** (§2.2); derivar `δ/r` com fonte primária |
| 5 | `St < 1` como limite universal de ruído | Indicador de deslocamento; ruído de vórtice depende de raio de curvatura da extremidade (Roozen) | Estudo `R-16`/`R-17` + medição de ruído de porta |
| 6 | Ganho de cabine automotiva (`EQ-SYS-06`) e modelo de sala | Fórmula de shelf heurística sem fonte; modelo de sala com parâmetros internos | Ancorar `R-115`/`R-116` ou medição em cabine/sala |
| 7 | Previsão térmica dinâmica / compressão de potência | `ΔT` é entrada manual; sem `R_th`/`C_th`; `R-103`/`R-123` pendentes | Modelo térmico com dados + medição de compressão dB×tempo |
| 8 | Comportamento não-linear (`Bl(x)`, `Cms(x)`, `Le(x)`, `Xmax` real) | `IEC 62458:2010` (`R-102`) pendente; modelo é linear por construção | Caracterização de grande sinal e dados; não modelar sem eles (§2.4) |
| 9 | Ampacidade e limiares de SOA/limiter | Constantes `14,5·gauge^0,62`, `3,2/1,8/1,2 Ω`, `16×/6×/8×` sem fonte | Normas de cabo/amplificador ou remover a pretensão de "seguro" |
| 10 | Empíricos de porte: `F_b=Fs·α^0,31`, `F3=Fs·α^0,44`, QB3 `15·Qts^2,87`, `velLimit=17/24 m/s`, `slot AR>8` | Aproximações sem domínio formal local; `R-19`/`R-07` 2ª mão | Restringir uso a presets; citar domínio de ajuste; obter fontes |
| 11 | `SPL_1W/1m` com constante 112,4 dB vs 112,16 dB | Duas formas coexistem no código (~0,24 dB) | Unificar e citar `R-24`/`R-02` |
| 12 | Rigidez de painel e efeito de travamentos | Constantes de MDF sem fonte; `a_eff` heurístico | Obter propriedades de MDF + medição modal/rigidez de sarrafo |
| 13 | Coeficientes de extremidade `kEnd = 0,850/1,343` e acoplamento mútuo de dutos | **Documentado (WP-12, 2026-12-17):** 0,732 = B (R-14 eq.1.14-1.23); 0,850 = 8/(3π) (2 flangeadas, hipótese C); 1,343 = b empírico 1,34312 (R-14 eq.1.86, C); `d` definido por geometria; R-14 despreza acoplamento mútuo (eq.1.58-1.70) | Valores mantidos; validar `kEnd` de `flared`/`slot_wall`/`triangle` e acoplamento por medição (Fase 3) |
| 14 | Radiação de boca planar Beranek vs. pistão exato (`EQ-PLN-04`) | **Documentado (WP-13, 2026-12-17):** `exact` (`KB-05-EQ-005`) é opt-in; `beranek` permanece padrão; desvio medido em `docs/PLANAR-RADIATION.md` (referência: ≤100 Hz <0,05 dB, −1,3 dB @200 Hz, −1,9 dB @300 Hz; `R` −21% @ka=1, −35% @ka=2) | Decidir se/como trocar o padrão na Fase 3 com medição; `R-27` segue 2ª mão |

---

## 7. Fila de Correções Candidatas (Fase 2 — sujeita a aprovação)

> **Plano de execução:** esta fila foi desdobrada em work packages (WP-01…WP-16) com critério de aceite, teste e ordem em [`PHASE-2-PLAN.md`](./PHASE-2-PLAN.md) (2026-12-16). Inventário medido das divergências: `npm run audit:phase2`.

Ordem sugerida, sem qualquer alteração nesta fase:

| Prioridade | Item | Tipo | Ação proposta | Risco se não fizer |
|---|---|---|---|---|
| P0 | `EQ-ELE-03` ampacidade de cabo | D / segurança | Ancorar em norma/tabela de seção×corrente; remover "limite seguro" até lá | Superestimar capacidade → risco de incêndio |
| P0 | `EQ-PLN-03` `QtWaveguide` 20/24 e `EQ-PLN-06` `Qp=60` | D | Obter `R-112`; calibrar/medir; rotular como empírico na UI enquanto isso | Atenuação planar dominada por parâmetro sem fonte |
| P1 | `EQ-SYS-06` cabine + modelo de sala | D/C | Ancorar `R-115`/`R-116` ou rotular explicitamente heurística de produto | Usuário toma ganho de cabine como físico |
| P1 | `EQ-ELE-04/05` SOA e limiter | D | Rotular como orientação de produto; buscar norma/datasheet; não usar como limite de segurança | Falsa garantia de compatibilidade |
| P1 | `EQ-THM-02/03` térmico | C/D | Manter entrada manual, deixar claro que não é previsão; planejar modelo com `R-103`/`R-123` | Expectativa de previsão térmica inexistente |
| P1 | `EQ-ATM-04` / `EQ-MOT-03` consistência de constantes | B (gap) | Unificar `c(T)` e `SPL_1W/1m` em uma única função/constante documentada | Discrepância numérica entre módulos |
| P2 | `EQ-PRT-11` Strouhal | C | **Feito (WP-11, 2026-12-17):** leitura heurística + `R_curv` exposto no `meta`; falta correlacionar som medição de ruído (`R-17` 2ª mão) | Interpretação de `St<1` como lei |
| P2 | `EQ-PRT-03` `kEnd` e `EQ-PRT-05` múltiplos dutos | B/C | **Feito (WP-12, 2026-12-17):** origem conferida em R-14; `d` documentado e exposto (`dEndM`/`deltaLM`); 0,850 e 1,343 reclassificados como C (heurísticas); acoplamento mútuo: R-14 despreza (eq.1.58–1.70), modelo desacoplado mantido e declarado; `tests/port-end-correction.test.js` | Erro sistemático em `L_v` e sintonia |
| P2 | `EQ-PLN-04` radiação de boca | C | **Feito (WP-13, 2026-12-17):** pistão exato Bessel/Struve (`KB-05-EQ-005`) entra como opção `planarRadiation='exact'` (app, espelho BFRD-01 e UI); `beranek` permanece default; desvio quantificado em `docs/PLANAR-RADIATION.md` (até −2,1 dB @300 Hz na referência) e travado por `tests/planar-radiation.test.js` | Erro em `ka ≳ 0,9` só se `exact` for ativado; trocar o padrão exige decisão explícita + Golden Master |
| P2 | `EQ-MEC-05` travamentos; `EQ-MET-01/05`; `EQ-MET-05` limiares | D | Rotular heurísticas; criar testes sintéticos; buscar fonte | Estimativas apresentadas como exatas |
| P3 | Obtenção de fontes primárias (`R-01…R-45`) | Governança | Baixar/conferir PDFs; atualizar `docs/REFERENCIAS.md` e promover classes | Núcleo permanece em B indefinidamente |
| P3 | Validação independente | Fase 3 | Medições + `R-121`/`R-122` + incerteza `R-120` | Sem prova experimental |

---

## 8. Manutenção

- **Revisão obrigatória** ao adicionar equação nova, corrigir bug de Classe E, ou obter um PDF (`🟡→🟢`): atualizar a linha na matriz e o `docs/REFERENCIAS.md`.
- **Regra de ouro:** nenhuma equação nova no núcleo sem preencher os 11 campos do §1.3.
- **Fase 1 congelada:** este documento não altera `src/`, `tools/` nem HTMLs gerados. Qualquer correção de física só entra após revisão e aprovação explícita da Fase 2.
- **Histórico:** 2026-12-15 — versão inicial da Fase 1 (checkout `a190f77`, v1.4.0), 100 registros em 12 domínios (A=2, B=72, C=13, D=9, E=4 históricos). 2026-12-17 — WP-11 (Strouhal heurístico + `R_curv`): §2.3, `EQ-PRT-11` e fila §7 atualizados; nenhuma fórmula/limiar alterado. 2026-12-17 - WP-12 (correção de extremidade + dutos múltiplos): `EQ-PRT-02a/03/04/05`, §6 item 13 e fila §7 atualizados; `d` definido por geometria; origem de `kEnd` conferida em R-14; nenhuma fórmula/valor alterado. 2026-12-17 - WP-13 (radiação de boca planar): `EQ-PLN-04`, §6 item 14 e fila §7 atualizados; pistão exato `KB-05-EQ-005` disponível como opção `planarRadiation='exact'` (app, espelho e UI); `beranek` permanece default; desvio medido em `docs/PLANAR-RADIATION.md`.

---

### Apêndice A — Arquivos-fonte verificados na Fase 1

- `src/sim/03c-physics-solver.js` — solver elétrico-acústico (free-air, sealed, vented, BP, planar bridge), EPDR, cabine, sala, filtros/LT, Zobel, Strouhal.
- `src/sim/03b-physics-bp-planar.js` — BP4, BP6 paralela, planar TMM.
- `src/sim/03a-auto-design-ports.js` — síntese de alinhamento, dutos, QB3, limites de velocidade.
- `src/sim/01-presets-analysis.js` — filtros DSP (BW/Bessel/LR), restrições físicas, avisos, perfil de sala importado.
- `src/sim/02-drivers-bridge.js` — ponte de parâmetros T/S, sensibilidade, massa de radiação.
- `src/sim/08-electrical-dsp.js` — impedâncias, cabos, SOA, crossover/Zobel, limiter, shelf.
- `src/sim/08b-zma-metrology.js` — extração `.ZMA` (4 métodos) e auditoria de caixa.
- `src/sim/05a-cad-floors-autofix.js`, `05b-cad-validator.js`, `05c-cad-routing-bom.js`, `06b-cad-planar-channel.js` — CAD, Helmholtz de slot, volume, rigidez de painel, BOM, túnel planar.
- `tools/bfrd-reference/physics/` — solver de referência (`free-air.js`, `sealed.js`, `vented.js`, `bp4.js`, `bp6.js`, `planar-horn.js`, `solver.js`, `quantities.js`, `excitation.js`) — regressão, não prova independente.
- `src/sim/topologies/*.js` — apenas especificações de UI/registro; sem equações novas.

### Apêndice B — Documentos de auditoria externos (fonte de insumo, não conclusão)

- `BassForge_Research/03_Formula_Audit/01_Matriz_Rastreabilidade_Cientifica_Equacoes.md` (64 `EQ-*`; fora do git — `D-7`).
- `BassForge_Research/00_Project_Inventory/04_Catalogo_Preliminar_de_Formulas.md`.
- `BassForge_Research/09_Empirical_Parameters/01_Auditoria_Parametros_Semi_Empiricos.md`.
- `BassForge_Research/15_Final_Audit/*`, `11_Mathematical_Specification/*`.

