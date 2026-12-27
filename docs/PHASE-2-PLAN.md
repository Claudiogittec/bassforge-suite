# BassForge — Plano de Execução da Fase 2 (Governança Científica)

**Status:** proposto em 2026-12-16 — **nenhuma alteração de física foi aplicada** por este documento. **Atualização 2026-12-27:** F2.0–F2.2 e WP-13/WP-14 concluídos; o gate atual tem **39/39 etapas PASS** (Guardian 43/43) — as menções a "19/19", "18/18" e "17/17" abaixo são o total histórico da época de cada WP.
**Deriva de:** [`SCIENCE-TRACEABILITY.md`](./SCIENCE-TRACEABILITY.md) §6 (o que ainda não pode ser provado) e §7 (fila de correções candidatas).
**Base congelada:** Fase 1 em `a0d7e29` (v1.4.0) + correções de dados/UI de 2026-12-16 (`f890eee`, `0099a1f`, `c46c5a3`, `3ae53d5`).
**Ferramenta de apoio:** `npm run audit:phase2` — inventário somente leitura das divergências (ver Anexo A).

---

## 0. Como este plano é executado

1. **Unidade de trabalho = WP** (work package). Cada WP entra por **um único PR**, com **um único tema físico**. Não se mistura "rotular heurística" com "trocar equação".
2. **Definition of Done (DoD) de todo WP:**
   - [ ] Mudança aplicada apenas em `src/`, `tools/` ou `docs/` (nunca nos HTMLs gerados).
   - [ ] `node scripts/build.js` + `npm test` → **gate completo PASS** (39/39 etapas em 2026-12-27; "19/19" era o total na redação do plano). `--mirror` é opcional (best-effort).
   - [ ] **Teste nomeado** que falharia antes da mudança e passa depois (Red ➔ Green), ou, para WP puramente documental, `audit:phase2` antes/depois.
   - [ ] Linha correspondente atualizada em `docs/SCIENCE-TRACEABILITY.md` **e** em `docs/REFERENCIAS.md` (status `R-xx`).
   - [ ] `CHANGELOG.md` com entrada semântica; `version.json`/`package.json` bumpados quando o comportamento numérico muda.
   - [ ] Commit assinado, mensagem `tipo(escopo): ...`.
3. **Regra da fonte:** nenhuma equação promovida a Classe A/B sem `R-xx` com status `✅ local` e página conferida. Sem fonte, o item permanece C/D e a UI **não pode afirmar** o que ele não prova.
4. **IP hygiene (AGENTS.md §3.5):** nenhum WP pode citar softwares concorrentes em UI, código, comentários, testes ou docs. Validação cruzada usa literatura pública + dados medidos.
5. **Nenhum número de física muda sem um teste que prove o antes e o depois.** Se a mudança desloca um KPI, o deslocamento entra no PR com justificativa e re-baseline explícito do Golden Master.

---

## 1. Limites de escopo da Fase 2

**Entra:** ancorar/rotular o que já existe, eliminar divergências internas, quantificar incerteza de parâmetros empíricos, corrigir Bugs de Classe E, transformar heurísticas em parâmetros declarados.

**Não entra:** equações novas fora da matriz; topologias novas (BP6 Série continua descontinuada); medições físicas (isso é Fase 3); remoção de avisos de segurança (apenas **reescrita honesta**, WP-01); mudanças de CAD/UI sem relação com rastreabilidade.

---

## 2. Backlog priorizado

### F2A — Segurança e honestidade de rótulo (não depende de fonte externa)

#### WP-01 · P0 · Esforço S — Remover promessas de segurança sem fonte
**Problema (medido):** 3 textos afirmam segurança não ancorada:
- `src/sim/08-electrical-dsp.js:182` — "Ampacidade excedida (**risco de incêndio**): … > **limite seguro** (~X A)".
- `src/sim/08-electrical-dsp.js:113` — "Estável p/ Classe AB 4 Ω (**SOA seguro**)".
- `src/sim/01-presets-analysis.js:352` — "… abaixo do **limiar seguro**".

**Ação:** manter o alerta crítico (a condição geométrica/elétrica continua válida), trocar a **pretensão de segurança** por linguagem de engenharia: "estimativa não normativa — confirme a ampacidade na tabela do fabricante do cabo / datasheet do amplificador". Nenhum limiar numérico muda.
**Critério de aceite:** `npm run audit:phase2 --strict` → exit 0 (zero promessas de segurança) e o relatório antes/depois no PR. Gate 18/18.
**Estado (2026-12-16): concluído.** As três ocorrências foram reescritas (`08-electrical-dsp.js` L112-114/182; `01-presets-analysis.js` L352); `audit:phase2 --strict` passou a exit 0 e virou etapa permanente do gate (`labels-governance`). Nenhum limiar numérico mudou.
**Risco se não fizer:** o app sugere conformidade elétrica que não pode provar.

#### WP-02 · P0 · Esforço M — EQ-ELE-03: ampacidade ancorada em norma
**Problema:** `maxAmp = 14,5·gauge^0,62` (`08-electrical-dsp.js:176`), `iMax = P/(V_bat·0,82)` (L169) e os limiares 5 % / 10,5 V (L185) **não têm fonte** (Classe D).
**Ação:**
1. Introduzir `ampacity(gauge_mm2, install)` com tabela explícita (ar livre / feixe / duto) e temperatura de isolamento, consultável no código.
2. Substituir a fórmula empírica pela tabela; manter a fórmula antiga apenas como *fallback* declarado, se necessário para bitolas fora da tabela.
3. Documentar `0,82` (eficiência de conversão DC-DC) e os limiares 5 %/10,5 V como **convenções de projeto**, não como norma.
**Fonte necessária:** tabela de ampacidade de condutor de cobre (NBR 5410 tabela 36/37, ISO 6722-1 ou ABYC E-11). **Bloqueado** até obter o documento — por isso o WP-01 vem antes.
**Critério de aceite:** `tests/electrical-ampacity.test.js` com ≥6 casos de fronteira (16 mm², 21 mm², 35 mm², 50 mm², 1 m/5 m/8 m) e caso negativo; linha do EQ-ELE-03 atualizada para B (com `R-xx` local) ou mantida D com rótulo.
**Risco:** otimismo de ampacidade é risco de incêndio — o WP-01 já remove a promessa enquanto a tabela não chega.

#### WP-03 · P0 · Esforço S — EQ-THM-02/03: térmico é entrada manual, não previsão
**Problema:** `deltaT` vem do campo `thermalDeltaT` (6 sítios) e a temperatura de bobina é `25 + 135·(P/Pe)` (`08-electrical-dsp.js:270`) — modelo de 1 ponto sem `R_th`/`C_th`.
**Ação:** rotular na UI ("ΔT informado manualmente; não é previsão térmica") e no dossiê; manter o cálculo como indicador. Não alterar números.
**Critério de aceite:** textos alterados + nota em `SCIENCE-TRACEABILITY` (§6 item 7 continua verdadeiro, agora declarado na UI). Snapshot do dossiê atualizado no teste de export.
**Estado (2026-12-16): concluído.** `template.html` (rótulo + nota + tooltip), `03c` (badge), `01-presets-analysis.js` (mensagens de `G6` e `modelNote`) e `07a` (dossiê) marcam o ΔT como informado. Nenhum número mudou.

#### WP-04 · P0 · Esforço S — EQ-SYS-06: cabine/sala declarada heurística
**Problema:** `T_cabin(f) = 20·log10(1 + (√2−1)·(F100/f)²)` (`03c-physics-solver.js:1396`) é shelf heurístico (Classe D, `D-6`); o modelo de sala tem parâmetros internos.
**Ação:** `modelNote` de G5/G7 (gráficos de cabine) e do dossiê passam a dizer "ganho de cabine heurístico (não físico) — use perfil medido importado quando disponível". Nenhum número muda.
**Critério de aceite:** `01-presets-analysis.js` L135/L138 + dossiê com o texto novo; gate 18/18.
**Estado (2026-12-16): concluído.** Notas de `G5`/`G7`, subtítulo do KPI `F100`, tooltip de `Cabine (m)` e dossiê declaram o modelo heurístico; o perfil medido importado continua sendo a alternativa indicada. Nenhum número mudou.

### F2B — Consistência numérica interna (não depende de fonte externa)

#### WP-06 · P1 · Esforço M — EQ-ATM-04: uma única função `c(T)`
**Problema (medido, Anexo A):** 5 sítios na forma canônica `20,0547605·√T_K`, 2 na forma equivalente `331,45·√(1+T/273,15)` (numericamente idêntica), **1 na variante legada `331,3·√(1+T/273,15)`** (`03c-physics-solver.js:1172`, −0,045 %), **2 fixos em 343,21 m/s sem T** (`src/db/app.js:165,873`) e **9 fallbacks `343,37`**.
**Ação:** criar `src/sim/00-constants.js` (primeiro módulo do bundle) com:
```js
speedOfSound(tempC)        // 20.0547605 * sqrt(273.15 + tempC), clamp de domínio
airDensity(tempC, pAtm)    // gás ideal com ar seco
K_SPL                      // rho*c/(2*pi*4e-10) aplicado a eta0
```
Substituir as 19 ocorrências; o módulo passa a ser a única fonte das constantes.
**Critério de aceite:** `tests/constants.test.js` verificando 0 °C → 331,450 m/s, 20 °C → 343,370 m/s, 50 °C → 360,512 m/s (tol. 1e-6); `audit:phase2` sem `331.3`/`343.21`; diff numérico do Golden Master ≤0,05 % documentado.
**Risco:** a auditoria da DB (`app.js`) passa de 343,21 fixo para o valor dependente de T — deslocamento pequeno, mas **precisa** de nota no CHANGELOG.
**Estado (2026-12-16): concluído.** `src/sim/00-constants.js` (primeiro módulo do bundle) expõe `BF_ATMO_REF`, `speedOfSound`, `airDensity` e `splConstantFromRhoC`; os 19 sítios foram migrados e a DB declara `BF_ATMO_REF` de 20 °C. `audit:phase2`: `331.3` = 0, `343.21` = 0, canônica = 1 (módulo único). Efeito na DB: Mms derivado 185,6 → 186,0 g e Bl 18,98 → 19,00 Tm (Δ ≈ 0,1 %, dentro da tolerância da auditoria).

#### WP-07 · P1 · Esforço S — EQ-MOT-03: uma única forma de `SPL_1W/1m`
**Problema (medido):** forma exata `10·log10(k_spl·η0)` = 112,162 dB em 8 sítios (`app.js`, `02-drivers-bridge.js`, `08b-zma-metrology.js`); forma arredondada `112,4 + 10·log10(η0)` em **1 sítio** (`03c-physics-solver.js:599`) → **+0,238 dB**.
**Ação:** adotar a forma exata (`K_SPL` do WP-06) e citar R-24/R-02; o `112,4` clássico fica apenas como constante documentada de referência.
**Critério de aceite:** teste que compara `drivers-db` e solver para o mesmo driver com |Δ| ≤ 0,001 dB; re-baseline do Golden Master justificado (SPL absoluto desloca 0,24 dB; `SPL_max` acompanha).
**Dependência:** WP-06 (mesmo módulo de constantes).
**Estado (2026-12-16): concluído.** `03c` passou a usar `10·log10(splConstantFromRhoC(ρ,c)·η0)`; `tests/constants.test.js` fixa `10log10(K_SPL) = 112,167 dB`. Deslocamento aplicado: **+0,233 dB** (não 0,238 — dependia de ρ = 1,2041) em todos os SPL absolutos do simulador. O teste `bfrd-reference-solver` (paridade index.html × solver de referência em 200 Hz) continua PASS com tolerância de 1,0 dB, agora com alinhamento melhor.

### F2C — Ancoragem em fonte externa (bloqueios conhecidos)

#### WP-08 · P0 · Esforço L — EQ-PLN-03/06: `QtWaveguide` 20/24 e `Qp = 60`
**Problema:** `QtWaveguide = 20/24` (`03b-physics-bp-planar.js:360`) e `Qp = 60` (L33/L318) são **sem fonte** (`D-9`) e **dominam** a atenuação do guia (**15×–74×** a perda visco-térmica, achado `A-1`; a leitura anterior "15 %–74 %" era unidade errada — é razão, corrigida em F2.2).
**Ação em duas trilhas:**
- **Trilha A (destravável hoje):** varredura de sensibilidade documentada — `Qp ∈ [10, 60]`, `Qt ∈ {20, 24}` — gerando `docs/PLANAR-SENSITIVITY.md` com a banda de SPL/atenuação resultante; UI passa a rotular "perda empírica".
- **Trilha B (bloqueada):** `R-112` (Munjal) para a matriz TMM com descontinuidade de área. `R-125` confirma a derivação mas não transcreve a matriz.
**Critério de aceite:** documento de sensibilidade + teste que trava o intervalo aceito; `R-112` atualizado em `REFERENCIAS.md` (ou mantido `🟡 pendente` com o bloqueio explícito).
**Estado (2026-12-16): trilha A concluída; trilha B segue bloqueada.** `tools/planar-sensitivity.js` roda o solver real em 16 casos (2 drivers × 2 estilos × 2 túneis × 2 modos de câmara) e gera `docs/PLANAR-SENSITIVITY.md`. Medido: `Qp ∈ [10,60]` desloca a forma ≤ **1,167 dB** e o pico ≤ 0,019 dB; `Qt` 20↔24 desloca ≤ **0,124 dB**; câmara selada ignora `Qp` (desvio 0); a razão `Qt`/parede fica em **17,6×–72,2×** (coerente com `A-1`). UI passou a escrever "perda empírica de calibração" no painel de telemetria planar e no tooltip do sintetizador de pico. `tests/planar-sensitivity.test.js` trava o envelope e a sincronia do documento. `R-112` permanece `🟡 pendente`.

#### WP-09 · P1 · Esforço M — `R-115`/`R-116` (Waterhouse; Toole)
Destrava cabine e sala. Enquanto não houver cópia: cabine segue Classe C documentada (WP-04) e sala Classe C/D.

#### WP-10 · P1 · Esforço M — EQ-ELE-04/05 (SOA/limiter) com norma ou datasheet
Limiares 3,2/1,8/1,2/0,9 Ω e fatores 16/8/6·T precisam de âncora (datasheet de amplificador ou nota de aplicação de fabricante de semicondutor). Até lá: orientação de produto (WP-01).

#### WP-11 · P2 · Esforço M — `R-17`: Strouhal com raio de curvatura
Trocar a leitura "St < 1 gera vórtices" por indicador heurístico e avaliar `R_curv` na extremidade do duto.
**Estado (2026-12-17): concluído.** `St < 1` passou a ser classificado em `03c`/`01-presets-analysis` como **indicador heurístico** (classe C, não fronteira física), sem mudar fórmula nem limiar numérico; a telemetria e o rótulo de `G9` deixam de afirmar "vórtice/compressão" como fato. Novo `portEndCurvatureRadius(portType, r)` expõe `rCurvM`/`rCurvVrM` no `meta` (`flared` = raio; aresta viva/slot/triangle = 0) e o aviso `G9` cita o tipo de duto e o `R_curv`. `tests/strouhal.test.js` trava fórmula, `R_curv`, linguagem heurística e exposição no meta; gate ganha a etapa `strouhal` (17/17). `R-17` permanece `🔴 pendente` (conceito usado apenas por 2ª mão).

#### WP-12 · P2 · Esforço M — `kEnd` 0,850/1,343 e acoplamento mútuo de dutos
Conferir origem dos coeficientes empacotados (`03a` L288/882/891) contra `R-14`/`R-13`/`R-15`; documentar a definição de `d`; avaliar acoplamento mútuo (hoje dutos isolados).
**Estado (2026-12-17): concluído.** Origem conferida na cópia local de `R-14` (`DUTOS.pdf`): `0,732` = `0,465·(π/2) = 0,7304` (1 boca flangeada + 1 livre, eq. 1.14–1.23) → **Classe B**; `0,850` ≈ `8/(3π) = 0,8488` (2 bocas flangeadas — hipótese de projeto para boca flareada) e `1,343` = coeficiente empírico `b = 1,34312` da eq. (1.86) (ajuste de 2 medições, D = 10 cm, Vb = 250 L, em par com `a = 38993`) → **Classe C** (sem derivação geométrica para `slot_wall`/`triangle`; `R-13` segue 2ª mão e `R-15` pendente cobre perda em cotovelo). `d` documentado por geometria e exposto no retorno (`dEndM`/`deltaLM`): diâmetro individual (circular), `Deq = 2√(Sp/π)` (slot, não `Dh`) e `Deq` de um triângulo (triangle). Acoplamento mútuo avaliado: a própria `R-14` (eq. 1.58–1.70) **despreza** a alteração de `L_c` entre dutos múltiplos; o código mantém o regime desacoplado (duto individual) e o declara como limitação — nenhuma fórmula ou valor numérico alterado. Tabela única `portEndCorrection(portType)` em `03a`; `tests/port-end-correction.test.js` trava `kEnd`, `d`, `ΔL` e a origem documentada; gate ganha a etapa `port-end-correction` (18/18).

#### WP-13 · P2 · Esforço M — Boca planar: Beranek → pistão exato (Bessel/Struve)
`EQ-PLN-04` desvia até −2,1 dB em 300 Hz contra o pistão exato (`A-3`). Implementar `KB-05-EQ-005` como opção e medir o desvio antes de trocar o padrão.
**Estado (2026-12-17): concluído sem trocar o padrão.** `KB-05-EQ-005` (`R/Z0 = 1 − 2J1(2ka)/(2ka)`, `X/Z0 = 2H1(2ka)/(2ka)`, `H1` = Struve de ordem 1) implementado como `planarRadiation = 'exact'` em `03b` (`planarRadiationImpedance`, J1/Struve por série até `2ka ≤ 20` e assintótica acima, validados contra `scipy.special`); `beranek` continua default e nenhuma curva padrão mudou. Espelho BFRD-01 aceita `geometry.planar_radiation` opcional (default `beranek`); UI ganha `wlPlanarRadiation` (padrão Beranek). Medição em `docs/PLANAR-RADIATION.md` (`tools/planar-radiation-deviation.js`, 8 casos): caso de referência ≤100 Hz **< 0,05 dB** (0,044 dB), **−1,29 dB em 200 Hz**, **−1,89 dB em 300 Hz**, −0,23 dB em 500 Hz; pior na grade −2,14 dB @ 241 Hz; erro de Beranek em `R` **−21,2%** (`ka=1`) e **−35,5%** (`ka=2`). `tests/planar-radiation.test.js` trava oráculos, limites `ka→0`, opção, espelho e fingerprint; gate ganha a etapa `planar-radiation` (19/19). `R-27` segue 2ª mão; trocar o default exige decisão explícita de física/limiar.

#### WP-14 · P2 · Esforço S — Heurísticas rotuladas (`EQ-MET-05`, `EQ-MEC-05`)
Limiares 1,12/0,92/1,18 (`08b-zma-metrology.js:349,366`) e `a_eff` de travamentos: rótulo + caso de teste sintético com curva ruidosa.
**Estado (2026-12-20): concluído.** `auditEnclosureFromZma` (`08b`) passou a usar pré-suavização por mediana de 3 pontos na classificação de picos (`EQ-MET-05`) e expor `heuristic` + nota na UI; `wlSummaryBox` (`05c`) rotula `f11_braced` como estimativa heurística `a_eff` (`EQ-MEC-05`). Coberto por `tests/forensic-lote3-metrology-pwa.test.js` (curvas `.ZMA` selada e dutada com ruído ±5%/±10%).

#### WP-15 · P3 · Esforço L — Fontes primárias `R-01…R-45`
Baixar/conferir PDFs, preencher páginas e promover classes B→A em lote. Destrava o item 2 do §6.

#### WP-16 · P3 · Esforço XL — Fase 3: medição
Dataset medido externo (`R-121`/`R-122`), incerteza (`R-120`), Etapa D do relatório planar. Fora do escopo desta fase; planejado aqui apenas para não se perder.

#### WP-17 · P2 · Esforço M — `WP-CHARTS-CONSOLIDATION` (A5): deduplicação de `04-charts-canvas.js`
**Problema (A5):** há três frentes de lógica acústica/visual duplicada ou reimplementada dentro de
`src/sim/04-charts-canvas.js` — o polinômio de Small (1973), `_evalZLe` e a inversa de Helmholtz —
em vez de consumirem uma única implementação autoritativa do Physics Core (`03c`/`03b`/`03a`).
É dívida técnica (não afeta o gate 39/39 nem os contratos numéricos congelados).
**Ação (não implementar no patch v1.4.1):**
1. Inventariar todas as implementações e chamadas duplicadas em `04-charts-canvas.js` e nos módulos
   vizinhos (`03a`, `03b`, `03c`, `01-presets-analysis.js`).
2. Comparar equações, convenções de sinal/unidade e domínio de cada cópia com a fonte do Physics Core.
3. Definir **uma implementação autoritativa por conceito** (Small 1973, `_evalZLe`, Helmholtz),
   mantendo `04-charts-canvas.js` como consumidor puro (contrato `BF-PROT-GRAPHS`: gráficos não
   calculam física nem alteram números).
4. Criar testes de equivalência numérica antes/depois (Red ➔ Green) que provem que nenhuma curva
   ou KPI mudou além de tolerância explicitada.
5. Preservar os contratos visuais existentes (`G1..G15`, `isRefA`, wrap ±180°, escalas).
**Critério de aceite:** zero definições físicas duplicadas no arquivo de gráficos; testes de
equivalência passando; gate 39/39 PASS; nenhum `expected_hash` do GM alterado.
**Risco se não fizer:** as cópias podem divergir silenciosamente entre gráfico e solver a cada
mudança futura.

#### WP-18 · P1 · Esforço M — A3: unificação dos ambientes de referência 20 °C
**Problema (A3):** três ambientes a 20 °C divergentes (`BF_ATMO_REF` 1,205585/343,370064;
`GM-BFRD-01-v1 REF_ENV` 1,204/343,37; `BFRD-01.json` 1,2041/343,2), medidos em
[`docs/A3-ENVIRONMENT-AUDIT.md`](./A3-ENVIRONMENT-AUDIT.md). Impacto em `ρc²`: −0,132 % (GM) e
−0,222 % (BFRD-01) frente ao motor do app.
**Decisão (2026-12-27):** manter `GM-BFRD-01-v1` e `BFRD-01.json` **congelados**; não re-baselinar
no patch `v1.4.1`.
**Ação futura (pós-v1.5, somente com decisão explícita):** escolher o ambiente canônico (ar seco
ideal + `CIPM-2007` para umidade/altitude, ou manter `BF_ATMO_REF` documentado), publicar nova
baseline identificada (`GM-BFRD-01-v2`) com novos `expected_hash`, atualizar `BFRD-01.json`,
`deriveBfrdVasL()` e a rastreabilidade, com teste de antes/depois dos KPIs afetados.
**Critério de aceite:** nenhum número muda sem nova baseline nomeada e hashes atualizados em PR
próprio; relatórios declaram o ambiente usado por curva.
**Risco se não fizer:** diferenças de 0,01 dB / 0,2 % em `Vas` entre app, referência e fixtures,
toleráveis hoje, mas que impedem uma rastreabilidade ambiental única.

---

## 3. Sequenciamento recomendado

| Sprint | WPs | Entrega | Bloqueio |
|---|---|---|---|
| **F2.0** (imediato) | WP-01, WP-03, WP-04 | Honestidade de rótulo; zero promessa sem fonte | nenhum |
| **F2.1** | WP-06, WP-07 | Constantes unificadas (`00-constants.js`) + Golden Master re-baselinado | nenhum |
| **F2.2** | WP-08 trilha A, WP-11, WP-12 | Incerteza quantificada dos empíricos de duto/guia | `R-17`/`R-14` (2ª mão) |
| **F2.3** | WP-02, WP-10, WP-09 | Ancoragem normativa (cabo, SOA, cabine) | normas/datasheets/`R-115` |
| **F2.4** | WP-13, WP-14, WP-15 | Fidelidade de modelo + acervo primário | `R-112`, PDFs |
| **Fase 3** | WP-16 | Prova experimental | medições |
| **Pós-v1.4.1 (P2)** | WP-17 | Deduplicação de `04-charts` (A5) | nenhum (dívida técnica) |
| **Pós-v1.5** | WP-18 | Unificação ambiental com nova baseline (A3) | decisão explícita + `GM-BFRD-01-v2` |

---

## 4. Matriz de rastreabilidade da própria Fase 2

| EQ | WP | Teste/evidência | Documento atualizado |
|---|---|---|---|
| EQ-ELE-03 | WP-01, WP-02 | `audit:phase2 --strict`; `tests/electrical-ampacity.test.js` | `REFERENCIAS.md` (R-novo), §6-9 |
| EQ-ELE-04/05 | WP-01, WP-10 | snapshot do dossiê; casos de EPDR | §4.9 |
| EQ-THM-02/03 | WP-03 | snapshot de dossiê | §4.11, §6-7 |
| EQ-SYS-06 | WP-04, WP-09 | `modelNote` do G4/G6 | §4.7, §6-6 |
| EQ-ATM-04 | WP-06 | `tests/constants.test.js` | §4.1 |
| EQ-MOT-03 | WP-07 | teste DB×solver ≤0,001 dB | §4.3 |
| EQ-PLN-03/06 | WP-08 | `docs/PLANAR-SENSITIVITY.md` | §4.8, `AUDITORIA-PLANAR-TMM.md` |
| EQ-PLN-04 | WP-13 | `tests/planar-radiation.test.js`; `docs/PLANAR-RADIATION.md` | §4.8, `AUDITORIA-PLANAR-TMM.md` |
| EQ-PRT-03/05/11 | WP-11, WP-12 | `tests/strouhal.test.js`; `tests/port-end-correction.test.js` | §2.3, §4.6 |
| EQ-MET-05 / MEC-05 | WP-14 | caso sintético ruidoso | §4.10, §4.12 |
| `BF-PROT-GRAPHS` (A5) | WP-17 | testes de equivalência numérica (a criar) | `04-charts-canvas.js`, `docs/BF-PROT-GRAPHS.md` |
| `EQ-ATM-03/04` (A3) | WP-18 | `docs/A3-ENVIRONMENT-AUDIT.md` + `constants` | `00-constants.js`, `BFRD-01.json`, novos hashes GM v2 |

---

## 5. Anexo A — Inventário medido em 2026-12-16

Saída de `npm run audit:phase2` (26 módulos em `src/`, 108 ocorrências catalogadas, 3 promessas de segurança) — **estado anterior à F2.0/F2.1**:

> **Depois de WP-01…WP-07 (2026-12-16):** 88 ocorrências, **0** promessas de segurança; `331.3` = 0, `343.21` = 0, `112.4 +` = 0; canônica = 1 (apenas `00-constants.js`) e referência `343,37` = 2 (`BF_ATMO_REF` em `00-constants.js` e `src/db/app.js`).

| EQ | Variante | Ocorrências | Observação |
|---|---|---|---|
| EQ-ATM-04 | canônica `20,0547605·√T_K` | 5 | 343,370 m/s @20 °C |
| EQ-ATM-04 | equivalente `331,45·√(1+T/273,15)` | 2 | idêntica à canônica |
| EQ-ATM-04 | legada `331,3·√(1+T/273,15)` | 1 | 343,215 m/s @20 °C (−0,045 %) |
| EQ-ATM-04 | fixa `343,21` | 2 | sem dependência de T (`src/db/app.js`) |
| EQ-ATM-04 | fallback `343,37` | 9 | quando `c` não é propagado |
| EQ-MOT-03 | forma exata `k_spl·η0` | 8 | 112,162 dB de base |
| EQ-MOT-03 | forma `112,4 + 10log` | 1 | +0,238 dB |
| EQ-ELE-03 | ampacidade `14,5·g^0,62` | 1 | sem fonte |
| EQ-ELE-03 | `iMax`/limiares | 1 + 3 | convenções de projeto |
| EQ-ELE-04/05 | limiares SOA | 7 | sem fonte |
| EQ-ELE-04/05 | fatores do limiter | 4 | 0,50/0,25/0,15·T e 16/8/6·T |
| EQ-PLN-03 | `QtWaveguide` | 1 | 20/24 sem fonte |
| EQ-PLN-06 | `Qp = 60` | 2 | sem fonte |
| EQ-SYS-06 | `F100` + perfil de sala | 14 + 23 | cabine heurística (`D-6`) |
| EQ-THM-02/03 | `ΔT` manual; `Re(T)`; bobina | 6 + 5 + 8 | sem modelo dinâmico |
| EQ-MET-05 | limiares de picos | 2 | sem fonte |
| GOV-SAFETY | promessas de segurança | 3 | `08-electrical-dsp.js:113,182`; `01-presets-analysis.js:352` |

Números exatos das constantes (verificados por cálculo direto):
`20,0547605·√(273,15+T) = 331,450 @0 °C | 343,370 @20 °C | 360,098 @50 °C`.
`331,3·√(1+T/273,15) = 331,300 @0 °C | 343,215 @20 °C`.
`10·log10(ρc/(2π·4·10⁻¹⁰)) = 112,162 dB` com `ρ = 1,2041 kg/m³`, `c = 343,37 m/s`.

---

## 6. Anexo B — Bloqueios externos e como destravar

| Bloqueio | Item | Alternativa enquanto bloqueado |
|---|---|---|
| `R-112` (obra comercial, sem cópia) | planar TMM cônico, `Qt`/`Qp` | WP-08 trilha A (sensibilidade) + `R-111` local (matriz cônica) |
| `R-115`/`R-116` | cabine/sala | WP-04 (rótulo heurístico) |
| Tabela normativa de ampacidade | EQ-ELE-03 | WP-01 (remover promessa) + fallback documentado |
| `R-103`/`R-123` | térmico dinâmico | WP-03 (entrada manual declarada) |
| `R-01…R-45` (PDFs) | promoção a Classe A | manter B com `🟡 2ª mão` |

---

**Regra final:** este plano não autoriza mudança de física por si só. Cada WP precisa do seu PR com o DoD completo; o gate completo (39/39 etapas em 2026-12-27; 19/19 na redação do plano) e o `audit:phase2` antes/depois são a evidência mínima aceita.

---

## 6. Fechamento do WP-12 — A1 (autofix CAD alinhado à atmosfera do projeto, 2026-12-27)

**Problema (achado A1 da varredura sincronizada):** `src/sim/05a-cad-floors-autofix.js` reimplementava a inversa de Helmholtz do duto régua com `c = 339,8 m/s` e `kEnd` 0,732/0,850/1,343 hardcoded (`bfSlotHelmholtzCoefs`, `minAreaCm2For`, `kEnd0`, `kEndLv0`, `kEndR`), enquanto o solver usa `getProjectAtmosphere().c` (`speedOfSound(T)`) e `portEndCorrection(portType)` (`03a`). Δc = −1,04% → Δárea ≈ −2,1% a mesmo `Lv`, e a autofix ignorava a temperatura do projeto.

**Ação:** `bfSlotHelmholtzCoefs` passa a usar `getProjectAtmosphere().c` por padrão; `bfSlotAreaForLv`/`bfSlotLvCm` aceitam `cCmPerS` opcional (m/s); todos os `kEnd` da autofix delegam a `portEndCorrection()`; `bfResolvePlanarAutoC4` passa `cVal` explícito.

**Evidência:** `tests/port-end-correction.test.js` §8 trava paridade 05a × 03a (`Lv` idêntico a 20 °C), dependência de `c(T)`, ausência do literal 339.8 e uso de `portEndCorrection()`. Gate completo 39/39 PASS.
