# BassForge — Plano de Remediação da Auditoria Forense

**Documento:** FORENSIC-REMEDIATION-PLAN  
**Data da revalidação documental:** 2026-12-12  
**Base auditada:** `main` — `3e7ba64b9d0ff9d9396880a168efe546849a6692`  
**Tipo:** plano de engenharia e critérios de aceite; não é autorização para alterar código  
**Escopo desta atualização:** documentação apenas. Nenhum módulo físico, solver, contrato congelado ou artefato compilado foi modificado.

---

## 1. Objetivo

Converter os achados da auditoria estática em trabalho rastreável, com prioridade, contratos esperados, testes negativos e critérios objetivos de encerramento.

Este documento não substitui a especificação matemática BFRD-01, o contrato BFRD-01-CONTRACT v1.0, o Guardian ou a validação experimental. Ele organiza correções futuras e evita que uma aprovação de CI seja interpretada como prova de validade física.

## 2. Estado do repositório considerado

A leitura remota confirmou:

- Branch de referência: `main`.
- HEAD: `3e7ba64b9d0ff9d9396880a168efe546849a6692`.
- Último commit observado: `docs(bfrd): msg39 - floor_db/reason no degenerado + predicado samePort + critérios 5.2.1`.
- `task.md` registra Guardian **42/42**, BFRD-01 Fase 3 e Fase 4 concluídas, Fase 5.0 (vented), 5.1 (BP4) e 5.2 (BP6 paralela) concluídas.
- A tarefa BFRD-01 Fase 5.2.1 permanece aberta: comparação numérica de BP6 paralela contra `index.html`.
- `bp6_series` e `planar_horn` continuam explicitamente como esboços `MODEL_INCOMPLETE`.
- A documentação geral ainda contém referências antigas a 32 suítes; a contagem observada no estado atual é 42.

**Limite da verificação:** os arquivos foram lidos pelo conector GitHub. Não foi possível executar localmente Node, Guardian, navegador real ou FreeCAD neste ambiente. O status verde do CI é evidência de execução remota, não uma reprodução independente nesta auditoria.

## 3. Achados prioritários confirmados no estado lido

### P1 — CONS-01: consistência T3 não valida os parâmetros recebidos

**Evidência atual:**

- `tools/bfrd-reference/solver.js` chama `consistency.runConsistency()` sem argumentos.
- `tools/bfrd-reference/consistency.js` define `runConsistency(primary = REF_PRIMARY, env = REF_ENV)`.
- `tools/bfrd-reference/io.js` permite valores primários numéricos arbitrários, desde que estruturalmente válidos.
- `solver.js` deriva e simula usando `input.driver`, mas os T3 são executados com os valores padrão de referência.

**Risco:** uma entrada modificada pode receber `diagnostics.status = "ok"` com T3 aprovados para o driver fixo, enquanto a simulação usa parâmetros diferentes. Isso rompe o contrato de rastreabilidade e a finalidade da validação independente.

**Correção requerida (não implementar neste documento):**

1. Definir o contrato de parâmetros em unidades SI primitivas esperado por `runConsistency`.
2. Extrair os valores recebidos de `input.driver.params` sem conversões implícitas.
3. Executar T3 com os valores efetivamente usados na simulação e com o ambiente efetivo.
4. Manter a referência canônica BFRD-01 como baseline de comparação; não substituir a referência por dados de entrada arbitrários.
5. Definir explicitamente se entradas diferentes do BFRD-01 são rejeitadas como identidade incompatível ou aceitas como variantes que exigem outro baseline/versionamento. Não misturar os dois comportamentos.

**Testes obrigatórios:**

- Entrada canônica BFRD-01: T3.1–T3.10 passam.
- Alterar isoladamente Fs, Mms, Sd, BL ou Qes: a validação deve detectar a divergência ou rejeitar a identidade/versionamento antes da simulação.
- Alterar um primário e recalcular deliberadamente os derivados: comprovar que a política de identidade continua impedindo que outro driver se apresente como BFRD-01.
- Espionar/validar os argumentos recebidos por `runConsistency`: devem corresponder exatamente aos valores usados em `deriveAll`.
- Regressão: hash, determinismo e casos de erro permanecem estáveis.

**Aceite:** nenhum resultado com status `ok` pode ser produzido quando os parâmetros simulados não foram validados contra a referência e a política de identidade/versionamento aprovada.

### P1 — IO-01: validação de entrada não aplica integralmente o contrato de unidades e domínio

**Evidência atual em `tools/bfrd-reference/io.js`:**

- `num()` verifica número finito e presença de uma string `unit`, mas não valida a unidade específica do campo.
- `excitation.type` aceita `voltage`, `current` e `power`, enquanto os módulos lidos consomem `excitation.value.value` como tensão.
- `source_impedance` consta do contrato, mas não há integração demonstrada no cálculo da excitação.
- Grades `log` e `linear` verificam parcialmente quantidade de pontos, mas não garantem positividade, ordem crescente e limites válidos.
- A grade `explicit` precisa validar a estrutura, quantidade mínima, finitude, positividade e monotonicidade dos pontos.
- `outputs_requested` verifica apenas se é array não vazio; não controla a produção das saídas.
- A validação da geometria atualmente confirma a estrutura externa, sem validar todos os campos específicos por topologia.

**Correção requerida:**

1. Criar validadores de quantidade por campo, com unidade SI canônica exata.
2. Enquanto não houver implementação real para corrente e potência, rejeitar esses tipos com erro explícito; alternativamente, implementar a conversão com contrato completo e testes. Não interpretar silenciosamente corrente/potência como tensão.
3. Definir e implementar o efeito de `source_impedance` ou removê-lo somente por nova versão formal do contrato.
4. Validar todas as variantes de grade antes de gerar frequências.
5. Validar geometria por topologia, incluindo valores positivos, limites físicos, contagem de dutos e dimensões coerentes.
6. Definir o comportamento de `outputs_requested`: calcular apenas o solicitado ou declarar formalmente que a versão atual sempre retorna o conjunto completo e rejeita/ignora campos desconhecidos de forma documentada.
7. Rejeitar campos desconhecidos quando sua presença puder indicar erro de contrato.

**Testes negativos obrigatórios:**

- Unidade errada mas sintaticamente válida (por exemplo, Fs em metros).
- Excitação `current` e `power` antes de haver suporte real.
- `source_impedance` ausente, negativo e positivo.
- Grade logarítmica com start zero/negativo, stop menor que start, pontos insuficientes.
- Grade explícita vazia, não numérica, não positiva, repetida ou fora de ordem.
- Geometria incompleta, área/volume/comprimento zero ou negativo, diâmetro ausente, contagem inválida.
- `outputs_requested` desconhecido, duplicado, vazio e subconjunto válido.

**Aceite:** nenhuma entrada estruturalmente inválida ou semanticamente incompatível pode chegar a um módulo físico; o erro deve indicar código estável e caminho do campo.

### P1 — PHYS-01: semântica de saídas físicas não é uniforme entre topologias

**Achados da auditoria estática anterior, a confirmar por leitura dirigida e testes antes da correção:**

- `spl_abs_db` não representa SPL absoluto calibrado em todas as topologias; em alguns caminhos é normalizado ou replica SPL relativo.
- `power_acoustic_w` contém placeholder/zero em topologias sem modelo acústico completo de potência radiada.
- `excursion_m` não possui semântica dimensional única em todas as topologias. O campo `excursion_kind` foi introduzido na Fase 5.0.1 e já documenta diferenças, mas consumidores precisam respeitar essa convenção.
- `group_delay_ms` precisa representar atraso de grupo da função de transferência acústica de saída, não fase de impedância elétrica, salvo se o campo for renomeado e declarado como outra grandeza.
- `power_elec_w` deve distinguir potência dissipada em Re de potência elétrica total entregue pela fonte.

**Correção requerida:**

1. Fazer inventário por topologia e por campo, com fórmula, unidade, convenção RMS/pico, referência e estado (validado, aproximado, não implementado).
2. Separar SPL relativo de SPL absoluto. Se não houver sensibilidade/calibração absoluta de referência, não emitir um valor com nome de absoluto.
3. Diferenciar potência de entrada, perdas ôhmicas e potência acústica radiada.
4. Padronizar deslocamento físico em metros com convenção explícita (pico ou RMS) ou manter discriminador obrigatório por resultado; nunca comparar convenções incompatíveis.
5. Calcular group delay da resposta acústica complexa correspondente ao SPL; se não houver essa resposta, retornar indisponível/diagnóstico, não um proxy silencioso.
6. Não substituir placeholders por zeros que possam ser interpretados como resultados físicos.

**Testes obrigatórios:** teste dimensional, teste de convenção RMS/pico, comparação com solução analítica simples, limites de energia/passividade, e teste de ausência explícita para grandezas não implementadas.

**Aceite:** cada campo publicado tem definição física, unidade, convenção, domínio de validade e teste correspondente. Resultados não suportados são omitidos ou marcados como indisponíveis, nunca apresentados como zeros físicos.

### P1 — MODEL-01: modelos incompletos não podem retornar status global `ok`

**Evidência atual:**

- `bp6_series` e `planar_horn` permanecem esboços `MODEL_INCOMPLETE`.
- `solver.js` monta `diagnostics.status = "ok"` após a simulação sem derivar o status global da severidade das mensagens retornadas pelo modelo.

**Risco:** arrays de zeros ou resultados parciais podem ser consumidos como solução válida.

**Correção requerida:**

- Definir agregação de status: `error` para falha impeditiva; `warning` para aproximação ou modelo incompleto explicitamente não utilizável como resultado físico; `ok` apenas para topologia fechada e entradas válidas.
- Para modelo incompleto, preferir resultados ausentes/indisponíveis. Se o contrato exigir arrays, incluir máscara/estado inequívoco e impedir gráficos/KPIs de tratar zeros como medições.
- Atualizar a matriz de compatibilidade do contrato por nova versão, sem editar silenciosamente o contrato congelado v1.0.

**Testes obrigatórios:** BP6 série e Planar Horn não podem emitir status `ok`; nenhum consumidor pode plotar arrays placeholder como curvas físicas; topologias fechadas continuam `ok`.

**Aceite:** status global reflete o estado real da topologia, sem falsos positivos.

### P1 — GM-01: Golden Master de volume total divergente

**Evidência documental:**

- `AGENTS.md`: `Vtot = 148.73 L ± 0.05 L`.
- `tests/guardian.test.js`, Suite 4: referência reportada anteriormente como `150.81 L ± 0.08 L`.

**Correção requerida:**

1. Reconstituir o cálculo a partir das dimensões, espessuras, volumes de driver, dutos, reforços e convenções de volume bruto/líquido.
2. Produzir cálculo independente reproduzível, com unidades e decomposição de cada parcela.
3. Identificar se o desvio vem de geometria, convenção ou erro de transcrição.
4. Só então emitir um único valor canônico e alinhar teste e documentação mediante decisão registrada.

**Proibido:** escolher um dos valores por conveniência, aumentar tolerância para acomodar a divergência ou alterar simultaneamente fórmula e golden master sem rastreabilidade.

**Aceite:** um relatório reproduzível explica a diferença e um único golden master é aprovado com tolerância definida antes da execução.

---

## 4. Pendências BFRD-01 que devem continuar rastreadas

### P2 — BP6-521: comparação numérica da BP6 paralela

A tarefa está aberta em `task.md`. Concluir os três eixos separadamente:

1. `Δ|Ze|` global e em regiões próximas de `Fb_rear` e `Fb_front`.
2. `ΔSPL` na banda passante e nas duas bordas de −3 dB.
3. Velocidade do ar em `port_rear` e `port_front`, separadamente.

Aplicar os critérios já registrados em `task.md`: ±10% de |Ze| perto das sintonias, ±1 dB de SPL na banda e ±15% de velocidade por duto, verificando se o desvio é sistemático. Se exceder, abrir fase própria para convenção `Qp` calibrável. Se não exceder, registrar a conclusão e não adicionar parâmetro sem necessidade.

### P2 — PLANAR-EXP: validação experimental do Planar Horn

A aprovação computacional/geométrica não equivale à validação física. Manter separadas as etapas:

- computacional;
- geométrica/CAD;
- experimental (protótipo, medição de impedância e resposta com REW).

A etapa experimental permanece pendente até haver protótipo, procedimento de medição, arquivos brutos e comparação documentada.

### P2 — BROWSER-CAD: cobertura de execução real

Guardian/VM/DOM simulado não substitui navegador real nem FreeCAD. Planejar uma etapa separada de testes Playwright/Chromium para:

- abertura por `file://` e por HTTP local;
- navegação e interação dos fluxos críticos;
- importação/exportação e downloads;
- impressão/PDF e layout em resoluções suportadas;
- geração e abertura do arquivo FreeCAD em versão declarada.

Não marcar esses testes como executados até que existam logs e artefatos verificáveis.

### P2 — MIRROR-01: paridade do espelho

A verificação de paridade pode ser ignorada quando o diretório irmão não está presente no checkout de CI. Tornar o comportamento explícito:

- CI deve obter o espelho em checkout separado quando a paridade for gate obrigatório; ou
- o job deve falhar/ficar claramente marcado como não executado, nunca apresentar skip como prova de paridade.

Preservar o WIP não relacionado no repositório espelho; sincronizar apenas os artefatos definidos pelo build.

### P2 — DOC-01: divergências documentais

Reconciliar, sem reescrever especificações congeladas:

- contagem de suítes (README/ARCHITECTURE versus Guardian atual);
- tabela de status de fases em `BFRD-01-SPEC.md` versus `task.md` e README do solver;
- matriz de compatibilidade do CONTRACT v1.0 versus modelos efetivamente completos;
- status experimental Planar Horn.

Para contratos congelados, registrar a divergência em changelog e emitir versão/errata formal se a mudança alterar semântica. Não editar v1.0 como se fosse documento vivo.

### P2 — PORT-01: portabilidade FreeCAD

Substituir caminhos absolutos dependentes de perfil Windows por resolução configurável (variáveis de ambiente, diretório do usuário ou caminhos relativos ao projeto), mantendo fallback documentado. Testar em instalação limpa e caminho com espaços/acentos.

### P2 — GOV-01: governança do repositório

- Decidir e publicar licença adequada ao conteúdo do repositório.
- Verificar branch protection/rulesets com permissão administrativa; a consulta anterior não permitiu confirmar proteção da `main`.
- Declarar permissões mínimas nos workflows e fixar Actions por SHA quando operacionalmente viável.
- Não afirmar que a branch está desprotegida sem resposta conclusiva da API.

---

## 5. Ordem de execução recomendada

Executar um único módulo por vez. A ordem abaixo reduz risco de corrigir sintomas antes de corrigir contratos:

| Ordem | ID | Entrega | Bloqueio para avançar |
|---:|---|---|---|
| 1 | CONS-01 | consistência usa parâmetros reais e política de identidade | testes T3 negativos aprovados |
| 2 | IO-01 | validação semântica completa de entrada | matriz negativa de I/O aprovada |
| 3 | MODEL-01 | status correto para modelos incompletos | nenhuma topologia incompleta retorna `ok` |
| 4 | PHYS-01 | semântica e convenções das saídas | matriz física por campo aprovada |
| 5 | GM-01 | Golden Master reconciliado | derivação independente aprovada |
| 6 | BP6-521 | comparação da BP6 paralela | decisão documentada sobre Qp |
| 7 | MIRROR-01 / BROWSER-CAD | gates de CI e navegador/CAD | logs reais e política de skip |
| 8 | PORT-01 / DOC-01 / GOV-01 | portabilidade, documentação e governança | auditoria final documental |

A ordem pode ser ajustada somente com justificativa de dependência. A tarefa experimental Planar Horn é uma trilha paralela e não deve ser declarada concluída por testes computacionais.

## 6. Contrato de trabalho para cada correção

Antes de alterar qualquer código, o agente responsável deve anexar à tarefa:

1. **Análise:** problema reproduzível, evidência no HEAD e impacto.
2. **Alternativas:** pelo menos duas abordagens tecnicamente viáveis, com custos e riscos.
3. **Decisão:** solução escolhida e justificativa.
4. **Contrato:** entradas, saídas, erros, unidades, invariantes e compatibilidade.
5. **Testes prévios:** casos positivos, negativos, limites e regressão.
6. **Implementação:** um módulo por PR; não misturar correções independentes.
7. **Validação:** comandos executados, versões, saídas completas e artefatos.
8. **Auditoria independente:** revisão por outro agente/pessoa, com achados e resolução.
9. **Git/CI:** branch, commit, Guardian, build parity e checks de workflow.
10. **Documentação:** changelog, limitações, riscos remanescentes e decisão de congelamento.

### Gate obrigatório

Manter os comandos definidos em `AGENTS.md`:

```bash
node scripts/build.js --mirror
node scripts/build.js --check
node tests/guardian.test.js
```

Para BFRD-01, executar também:

```bash
node tests/bfrd-reference.test.js
node tests/bfrd-reference-solver.test.js
```

Adicionar comandos de Playwright/FreeCAD somente quando esses testes forem implementados. Um comando não executado deve ser reportado como **não executado**, nunca como aprovado.

## 7. Preservação e não regressão

- Physics Core v3.0 permanece congelado.
- BFRD-01 SPEC v1.0.1 e CONTRACT v1.0 permanecem referências históricas congeladas.
- Não alterar fórmulas físicas para forçar concordância com `index.html`; primeiro identificar a diferença de convenção/modelagem.
- Não relaxar tolerâncias após observar resultados.
- Não transformar resultados placeholders em zeros silenciosos.
- Não alterar artefatos gerados diretamente; respeitar o fluxo `src/ → build → index.html`.
- Não sobrescrever histórico ou WIP do espelho.
- Toda mudança semântica de contrato exige versão nova e changelog.

## 8. Critério de encerramento da remediação

A auditoria só pode ser considerada encerrada quando:

- todos os P1 estiverem corrigidos e testados;
- divergência Golden Master estiver resolvida por derivação independente;
- pendências BP6 e Planar estiverem concluídas ou explicitamente mantidas como não validadas;
- browser/CAD e mirror tiverem status verificável;
- documentação refletir o estado real;
- CI estiver verde no commit final;
- revisão independente não tiver bloqueadores abertos.

**Conclusão atual:** este commit documental transforma os achados em plano executável. Ele não declara nenhum achado corrigido e não eleva o estado de validação científica do BassForge.
