# Sensibilidade do guia planar — `Qp` e `Qt` (Fase 2 / WP-08 trilha A)

<!-- planar-sensitivity:fingerprint cases=16;qp10=1.167;qpPeak=0.019;qt=0.124;sealedQp=0.000000000;ratio=17.63-72.22x;monotone=true -->

Este documento quantifica a incerteza das **duas perdas empíricas** do guia
planar, sem alterar nenhuma fórmula do simulador:

| Parâmetro | Onde vive | Valor nativo | Estado científico |
|---|---|---|---|
| `Q_t` (guia) | `src/sim/03b-physics-bp-planar.js` L360/L408; `tools/bfrd-reference/physics/planar-horn.js` L96/L150 | 20 (quadrado) / 24 (triângulo) | **Empírico, sem fonte primária** (EQ-PLN-03, Classe D) |
| `Q_p` (câmara traseira) | `03b` L33/L318/L340; `planar-horn.js` L62–L70 | 60 | **Empírico, sem fonte primária** (EQ-PLN-06, Classe C) |

A trilha B (matriz TMM cônica com descontinuidade de área) continua bloqueada
por `R-112`; este é o limite honesto que se pode publicar hoje: **a banda de
resposta que a escolha desses dois parâmetros produz**.

Gerado por `node tools/planar-sensitivity.js --write`. O teste
`tests/planar-sensitivity.test.js` recalcula a varredura e falha se a
impressão digital acima divergir.

## 1. Método

- Caminho de código real: `buildPlanarAcousticModel()` + `evalPlanarFrequency()`
  de `src/sim/03b-physics-bp-planar.js` (o mesmo do bundle).
- Grade: 200 pontos logarítmicos entre 20 e 500 Hz.
- `shapeDev`: máxima diferença entre as curvas **normalizadas pelo próprio
  pico**, em dB. Mede o que muda na forma da resposta.
- `Δpico`: variação do pico absoluto em dB (atenuação de passagem).
- Referência: `Qp = 60` e `Qt` nativo do estilo.
- Matriz: 2 drivers reais × 2 estilos × 2 comprimentos de túnel
  (200/120 mm) × 2 modos de câmara traseira (ventilada/selada) = **16 casos**.
- `Vb = 60 L`, `Fb = Fs`, `QL = 7`, `St = 1,45·Sd`, `ρ = 1,205585 kg/m³`,
  `c = 343,370 m/s` (referência de 20 °C de `00-constants.js`).

## 2. Peso de `Qt` na atenuação total

A atenuação do guia é `α = α_parede·√ω + k/(2·Qt)` (EQ-PLN-03). A tabela
traz a fração e a **razão** entre a parcela empírica e a visco-térmica:

| Caso (G = 200 mm) | 50 Hz (%) | 50 Hz (×) | 100 Hz (%) | 100 Hz (×) | 200 Hz (%) | 200 Hz (×) | 400 Hz (%) | 400 Hz (×) |
|---|---|---|---|---|---|---|---|---|
| JBL 15SWT2200 · square · vented | 95,5% | 21,2× | 96,8% | 29,9× | 97,7% | 42,3× | 98,4% | 59,8× |
| JBL 15SWT2200 · square · sealed | 95,5% | 21,2× | 96,8% | 29,9× | 97,7% | 42,3× | 98,4% | 59,8× |
| JBL 15SWT2200 · triangle · vented | 94,6% | 17,6× | 96,1% | 24,9× | 97,2% | 35,3× | 98,0% | 49,9× |
| JBL 15SWT2200 · triangle · sealed | 94,6% | 17,6× | 96,1% | 24,9× | 97,2% | 35,3× | 98,0% | 49,9× |
| 18 Sound 18W1300 · square · vented | 96,2% | 25,5× | 97,3% | 36,1× | 98,1% | 51,1× | 98,6% | 72,2× |
| 18 Sound 18W1300 · square · sealed | 96,2% | 25,5× | 97,3% | 36,1× | 98,1% | 51,1× | 98,6% | 72,2× |
| 18 Sound 18W1300 · triangle · vented | 95,5% | 21,3× | 96,8% | 30,1× | 97,7% | 42,6× | 98,4% | 60,2× |
| 18 Sound 18W1300 · triangle · sealed | 95,5% | 21,3× | 96,8% | 30,1× | 97,7% | 42,6× | 98,4% | 60,2× |

Faixa observada em toda a matriz: **17,6× a 72,2×**
a perda visco-térmica de parede (94,6 % a
98,6 % da atenuação total). O achado `A-1`
registra **15× a 74×**; a diferença para o limite superior vem do `r_h` maior
do caso de referência da auditoria. Observação de governança: `PHASE-2-PLAN.md`
e `SCIENCE-TRACEABILITY.md` transcreveram esse intervalo como "15 %–74 %" —
é uma **razão**, não uma porcentagem, e a linha foi corrigida nesta rodada.

## 3. Varredura de `Qp` (câmara traseira ventilada)

Desvio de forma (`shapeDev`, dB) em relação a `Qp = 60`:

| Caso | f_λ/4 (Hz) | Qp=10 | Qp=15 | Qp=20 | Qp=30 | Qp=45 |
|---|---|---|---|---|---|---|
| JBL 15SWT2200 · square · G=200 mm · vented | 235.5 | 1,091 | 0,685 | 0,467 | 0,239 | 0,081 |
| JBL 15SWT2200 · square · G=200 mm · sealed | 235.5 | 0,000 | 0,000 | 0,000 | 0,000 | 0,000 |
| JBL 15SWT2200 · square · G=120 mm · vented | 301.7 | 1,104 | 0,692 | 0,472 | 0,241 | 0,082 |
| JBL 15SWT2200 · square · G=120 mm · sealed | 301.7 | 0,000 | 0,000 | 0,000 | 0,000 | 0,000 |
| JBL 15SWT2200 · triangle · G=200 mm · vented | 235.5 | 1,166 | 0,732 | 0,500 | 0,256 | 0,087 |
| JBL 15SWT2200 · triangle · G=200 mm · sealed | 235.5 | 0,000 | 0,000 | 0,000 | 0,000 | 0,000 |
| JBL 15SWT2200 · triangle · G=120 mm · vented | 301.7 | 1,167 | 0,733 | 0,500 | 0,256 | 0,087 |
| JBL 15SWT2200 · triangle · G=120 mm · sealed | 301.7 | 0,000 | 0,000 | 0,000 | 0,000 | 0,000 |
| 18 Sound 18W1300 · square · G=200 mm · vented | 215.4 | 0,913 | 0,578 | 0,396 | 0,203 | 0,069 |
| 18 Sound 18W1300 · square · G=200 mm · sealed | 215.4 | 0,000 | 0,000 | 0,000 | 0,000 | 0,000 |
| 18 Sound 18W1300 · square · G=120 mm · vented | 269.4 | 0,930 | 0,588 | 0,402 | 0,206 | 0,070 |
| 18 Sound 18W1300 · square · G=120 mm · sealed | 269.4 | 0,000 | 0,000 | 0,000 | 0,000 | 0,000 |
| 18 Sound 18W1300 · triangle · G=200 mm · vented | 215.4 | 0,971 | 0,613 | 0,419 | 0,215 | 0,073 |
| 18 Sound 18W1300 · triangle · G=200 mm · sealed | 215.4 | 0,000 | 0,000 | 0,000 | 0,000 | 0,000 |
| 18 Sound 18W1300 · triangle · G=120 mm · vented | 269.4 | 0,975 | 0,616 | 0,421 | 0,215 | 0,073 |
| 18 Sound 18W1300 · triangle · G=120 mm · sealed | 269.4 | 0,000 | 0,000 | 0,000 | 0,000 | 0,000 |

Pior desvio absoluto de pico por `Qp`:

| Qp | Δpico máx (dB) |
|---|---|
| 10 | 0,019 |
| 15 | 0,012 |
| 20 | 0,008 |
| 30 | 0,004 |
| 45 | 0,001 |

- Pior caso: **1,167 dB** de desvio de forma
  (JBL 15SWT2200 · triangle · G=120 mm · vented).
- Maior `|Δpico|`: **0,019 dB** — o `Qp` muda
  sobretudo os vales/cancelamentos, não o nível de passagem.
- Sem efeito quando a câmara é **selada**: desvio máximo
  **0 dB** (o `Qp` não participa
  da rede selada; invariante coberta pelo teste).
- Monotônico: reduzir `Qp` só aumenta o desvio (`monotone = true`).

## 4. Varredura de `Qt` (20 ↔ 24)

`Δpico` e `shapeDev` em dB; a referência é o `Qt` nativo do estilo:

| Caso | Qt=20 Δpico | Qt=20 shapeDev | Qt=24 Δpico | Qt=24 shapeDev |
|---|---|---|---|---|
| JBL 15SWT2200 · square · G=200 mm · vented | 0,000 | 0,000 | 0,124 | 0,123 |
| JBL 15SWT2200 · square · G=200 mm · sealed | 0,000 | 0,000 | 0,124 | 0,124 |
| JBL 15SWT2200 · square · G=120 mm · vented | 0,000 | 0,000 | 0,077 | 0,077 |
| JBL 15SWT2200 · square · G=120 mm · sealed | 0,000 | 0,000 | 0,077 | 0,077 |
| JBL 15SWT2200 · triangle · G=200 mm · vented | -0,122 | 0,122 | 0,000 | 0,000 |
| JBL 15SWT2200 · triangle · G=200 mm · sealed | -0,124 | 0,124 | 0,000 | 0,000 |
| JBL 15SWT2200 · triangle · G=120 mm · vented | -0,078 | 0,078 | 0,000 | 0,000 |
| JBL 15SWT2200 · triangle · G=120 mm · sealed | -0,077 | 0,077 | 0,000 | 0,000 |
| 18 Sound 18W1300 · square · G=200 mm · vented | 0,000 | 0,000 | 0,097 | 0,097 |
| 18 Sound 18W1300 · square · G=200 mm · sealed | 0,000 | 0,000 | 0,097 | 0,097 |
| 18 Sound 18W1300 · square · G=120 mm · vented | 0,000 | 0,000 | 0,067 | 0,067 |
| 18 Sound 18W1300 · square · G=120 mm · sealed | 0,000 | 0,000 | 0,067 | 0,067 |
| 18 Sound 18W1300 · triangle · G=200 mm · vented | -0,097 | 0,097 | 0,000 | 0,000 |
| 18 Sound 18W1300 · triangle · G=200 mm · sealed | -0,097 | 0,097 | 0,000 | 0,000 |
| 18 Sound 18W1300 · triangle · G=120 mm · vented | -0,067 | 0,067 | 0,000 | 0,000 |
| 18 Sound 18W1300 · triangle · G=120 mm · sealed | -0,067 | 0,067 | 0,000 | 0,000 |

- Pior `|Δpico|` entre 20 e 24: **0,124 dB**
  (JBL 15SWT2200 · square · G=200 mm · sealed).
- Desvio de forma máximo: **0,124 dB** (Qt=20) e
  **0,124 dB** (Qt=24) contra a referência nativa.
- Consequência prática: trocar o `Qt` empírico desloca o nível do guia em
  menos de 0,2 dB, mas **não** resolve a ausência de fonte — por isso a UI
  declara "perda empírica" e este documento existe.

## 5. Intervalo aceito (travado pelo teste)

| Critério | Limite adotado | Medido |
|---|---|---|
| Forma da resposta com `Qp ∈ [10, 60]` | ≤ 1,5 dB | 1,167 dB |
| Nível de passagem com `Qp ∈ [10, 60]` | ≤ 1,0 dB | 0,019 dB |
| Troca `Qt` 20 ↔ 24 | ≤ 0,5 dB | 0,124 dB |
| Câmara selada ignora `Qp` | ≤ 1e-9 dB | 0 dB |
| Razão `Qt` / parede | 10× a 100× | 17,6×–72,2× |

Enquanto esses limites valerem, o modelo planar fica **declaradamente dentro
da banda de calibração empírica**. Um `Qp`/`Qt` fora da faixa, ou uma forma
que estoure 1,5 dB, obriga a recalibrar este documento antes de seguir.

## 6. O que falta (trilha B)

- `R-112` (Munjal): matriz TMM com descontinuidade de área — sem cópia local.
- `R-125` confirma a derivação, mas não transcreve a matriz.
- Medição de impedância/SPL em guia real (Fase 3) para calibrar `Qt`/`Qp`
  contra dado, substituindo a varredura por um valor ancorado.

Até lá: `EQ-PLN-03` e `EQ-PLN-06` permanecem **Classe C/D declaradas**, e a
UI mostra "perda empírica" no painel de telemetria planar.
