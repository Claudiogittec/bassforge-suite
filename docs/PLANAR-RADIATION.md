# Radiação de boca planar — Beranek vs. pistão exato (Fase 2 / WP-13)

<!-- planar-radiation:fingerprint cases=8;refLow=0.044;ref200=1.29;ref300=1.89;ref500=0.23;refWorst=2.14@241Hz;matWorst=3.30@334Hz;peak=1.28;rKa1=-21.2%;rKa2=-35.5%;xKa1=-11.3%;xKa2=8.7%;kaMax=10 -->

Este documento mede o desvio entre a radiação de boca **empírica de Beranek**
(`EQ-PLN-04`, padrão atual) e a radiação **exata de pistão circular em baffle
infinito 2π** (`KB-05-EQ-005`, Bessel/Struve), sem trocar o padrão:

| Modelo | Fórmulas (`R/Z0`, `X/Z0`) | Onde vive | Estado |
|---|---|---|---|
| Beranek (padrão) | $R = \frac{ka^2}{2+ka^2}$ · $X = \frac{(8/3\pi)ka}{1+0,48ka^2}$ | `03b` e `planar-horn.js` | Empírico (`R-27`, 2ª mão) |
| Pistão exato (opt-in) | $R = 1-\frac{2J_1(2ka)}{2ka}$ · $X = \frac{2\mathbf H_1(2ka)}{2ka}$ | `planarRadiation = 'exact'` | `KB-05-EQ-005` (literatura clássica de radiação) |

A opção `exact` é **opt-in** em `03b-physics-bp-planar.js`, no espelho
`tools/bfrd-reference/physics/planar-horn.js` (`geometry.planar_radiation`) e
na UI (`wlPlanarRadiation`, padrão `beranek`). Nenhuma curva padrão muda.

Gerado por `node tools/planar-radiation-deviation.js --write`. O teste
`tests/planar-radiation.test.js` recalcula e falha se a impressão digital acima
divergir.

## 1. Método

- Caminho de código real: `buildPlanarAcousticModel()` + `evalPlanarFrequency()`
  de `src/sim/03b-physics-bp-planar.js`, com `planarRadiation` trocado entre
  `beranek` e `exact` mantendo todo o resto idêntico.
- `ΔSPL = SPL_exato − SPL_Beranek` (dB): valor **negativo** significa que o
  modelo de Beranek superestima o SPL em relação ao pistão exato.
- Grade de SPL: 200 pontos logarítmicos entre 20 e 500 Hz.
- Matriz: 2 drivers × 2 estilos × 2 modos de câmara traseira =
  **8 casos**; `Vb`, `Fb`, `A/B/t` e `G` de cada driver conforme
  a tabela abaixo. Referência principal: JBL 15SWT2200, Vb = 75 L, Fb = 41 Hz,
  A = 500 mm, B = 480 mm, t = 18 mm, G = 292 mm.
- `ka = k·a_boca`, `a_boca = √(S_t/π)`, `ρ = 1,205585 kg/m³`,
  `c = 343,370 m/s` (`00-constants.js`, 20 °C).

## 2. Erro da aproximação de Beranek na impedância de radiação

`Erro = Beranek / Exato − 1`:

| ka | R exato | R Beranek | erro R | X exato | X Beranek | erro X |
|---|---|---|---|---|---|---|
| 0,10 | 0,0050 | 0,0050 | -0,3% | 0,0847 | 0,0845 | -0,2% |
| 0,20 | 0,0199 | 0,0196 | -1,3% | 0,1680 | 0,1666 | -0,8% |
| 0,50 | 0,1199 | 0,1111 | -7,3% | 0,3969 | 0,3789 | -4,5% |
| 0,90 | 0,3539 | 0,2883 | -18,5% | 0,6134 | 0,5501 | -10,3% |
| 1,00 | 0,4233 | 0,3333 | -21,2% | 0,6468 | 0,5735 | -11,3% |
| 1,44 | 0,7344 | 0,5090 | -30,7% | 0,6872 | 0,6126 | -10,9% |
| 2,00 | 1,0330 | 0,6667 | -35,5% | 0,5349 | 0,5814 | +8,7% |
| 3,00 | 1,0922 | 0,8182 | -25,1% | 0,1594 | 0,4787 | +200,3% |
| 5,00 | 0,9913 | 0,9259 | -6,6% | 0,1784 | 0,3265 | +83,0% |
| 10,00 | 0,9933 | 0,9804 | -1,3% | 0,0473 | 0,1732 | +266,5% |

- Em `ka = 1`: erro em `R` de **-21,2%** e em `X` de
  **-11,3%**.
- Em `ka = 2`: erro em `R` de **-35,5%** e em `X` de
  **+8,7%**.
- A aproximação subestima a resistência de radiação na região `0,9 ≲ ka ≲ 2`
  (daí o pico de desvio de SPL na banda de 200–350 Hz) e satura em `R → 1`
  sem reproduzir o pico de `R > 1` do pistão exato perto de `ka = 2`.
- Limites `ka → 0`: ambos coincidem em `R ≈ ka²/2` e
  `X ≈ (8/(3π))·ka` (coberto pelo teste).

## 3. Desvio de SPL no solver planar

`ΔSPL = SPL_exato − SPL_Beranek` em dB:

| Caso | ka@200Hz | 100 Hz | 200 Hz | 300 Hz | 500 Hz | pior |ΔSPL| | @ Hz | Δpico | Δf_pico |
|---|---|---|---|---|---|---|---|---|---|
| JBL 15SWT2200 · square · vented · G=292 mm | 0,90 | +0,05 | -1,29 | -1,89 | -0,23 | -2,14 | 241 | -0,78 | -4,7% |
| JBL 15SWT2200 · square · sealed · G=292 mm | 1,01 | +0,08 | -1,81 | -2,07 | +0,03 | -2,40 | 238 | -0,87 | -6,3% |
| JBL 15SWT2200 · triangle · vented · G=292 mm | 0,96 | +0,04 | -1,25 | -2,09 | -0,08 | -2,39 | 245 | -0,90 | -4,7% |
| JBL 15SWT2200 · triangle · sealed · G=292 mm | 1,01 | +0,08 | -1,84 | -2,08 | +0,05 | -2,42 | 234 | -0,88 | -6,3% |
| 18 Sound 18W1300 · square · vented · G=200 mm | 0,94 | +0,00 | +0,01 | -2,63 | -1,67 | -3,08 | 350 | -1,21 | -10,7% |
| 18 Sound 18W1300 · square · sealed · G=200 mm | 1,06 | +0,02 | -0,13 | -3,06 | -1,28 | -3,28 | 334 | -1,26 | -12,1% |
| 18 Sound 18W1300 · triangle · vented · G=200 mm | 1,01 | -0,01 | -0,02 | -2,89 | -1,47 | -3,25 | 339 | -1,28 | -12,1% |
| 18 Sound 18W1300 · triangle · sealed · G=200 mm | 1,06 | +0,02 | -0,12 | -3,08 | -1,27 | -3,30 | 334 | -1,28 | -12,1% |

Desvio $Delta$SPL por frequência nos dois casos do primeiro driver
(quadrado e triângulo, câmara ventilada):

| f (Hz) | JBL 15SWT2200 · square (dB) | JBL 15SWT2200 · triangle (dB) |
|---|---|---|
| 20 | -0,00 | +0,00 |
| 40 | -0,00 | +0,00 |
| 50 | +0,00 | +0,01 |
| 80 | +0,02 | +0,03 |
| 100 | +0,05 | +0,08 |
| 120 | +0,11 | +0,17 |
| 150 | +0,22 | +0,23 |
| 166 | +0,15 | -0,05 |
| 200 | -1,29 | -1,81 |
| 250 | -2,13 | -2,37 |
| 300 | -1,89 | -2,07 |
| 400 | -1,18 | -1,11 |
| 500 | -0,23 | +0,03 |

Caso de referência (JBL 15SWT2200, square, ventilada, G = 292 mm — o mesmo da
auditoria `A-3`):

- Desvio absoluto máximo: **2,14 dB** em
  **241 Hz**.
- Banda baixa (`f ≤ 100 Hz`): desvio máximo **0,044 dB**.
- Em 200 Hz: **1,29 dB**; em 300 Hz:
  **1,89 dB**; em 500 Hz: **0,23 dB**.

Matriz completa (8 casos, inclui triângulo e câmara selada):

- Pior `|ΔSPL|`: **3,30 dB** em
  **334 Hz** (contra o modelo de Beranek (exato menor); 18 Sound 18W1300 · triangle · sealed · G=200 mm).
- Banda baixa (`f ≤ 100 Hz`): pior **0,081 dB**.
- Em 200 Hz: pior **1,84 dB**; em 300 Hz:
  **3,08 dB**; em 500 Hz: **1,67 dB**.
- Pico de resposta: `|Δpico|` máximo **1,28 dB**;
  deslocamento de frequência de pico até **12,1%**
  (18 Sound 18W1300 · triangle · vented · G=200 mm).

Leitura: na região de sintonia e abaixo de 100 Hz os dois modelos são
equivalentes dentro de **< 0,1 dB** (no caso de referência, < 0,05 dB); entre
200 e 350 Hz (`ka ≈ 0,9–1,5`) a aproximação de Beranek superestima o SPL;
no caso de referência o desvio fica em **1,3–2,1 dB** (`A-3` registra
1,2 dB em 200 Hz e 1,9–2,1 dB em 300 Hz). Em certas geometrias de triângulo +
câmara selada o desvio chega a ~3,3 dB perto do pico. Por isso o padrão
permanece `beranek` (não regride curvas existentes) e o modelo exato fica
disponível como opção explícita para quem opera nessa banda.

## 4. Intervalo aceito (travado pelo teste)

Caso de referência:

| Critério | Limite adotado | Medido |
|---|---|---|
| `|ΔSPL|` para `f ≤ 100 Hz` | ≤ 0,05 dB | 0,044 dB |
| `|ΔSPL|` em 200 Hz | 1,0–1,6 dB | 1,29 dB |
| `|ΔSPL|` em 300 Hz | 1,6–2,2 dB | 1,89 dB |
| `|ΔSPL|` em 500 Hz | ≤ 0,5 dB | 0,23 dB |
| Pior `|ΔSPL|` na grade | ≤ 2,5 dB | 2,14 dB |
| Erro de `R` em `ka = 1` | −25% a −18% | -21,2% |
| Erro de `R` em `ka = 2` | −40% a −30% | -35,5% |
| Erro de `X` em `ka = 1` | −15% a −8% | -11,3% |
| Erro de `X` em `ka = 2` | +4% a +13% | +8,7% |

Matriz completa:

| Critério | Limite adotado | Medido |
|---|---|---|
| `|ΔSPL|` para `f ≤ 100 Hz` | ≤ 0,15 dB | 0,081 dB |
| Pior `|ΔSPL|` na grade | ≤ 4,0 dB | 3,30 dB |
| `|Δpico|` | ≤ 2,0 dB | 1,28 dB |

## 5. Governança e o que falta

- `beranek` continua **padrão** em `03b`, no espelho BFRD-01 e na UI; o
  contrato `BFRD-01` não muda (campo opcional `planar_radiation`, default
  `beranek`).
- `KB-05-EQ-005` é a forma clássica de radiação de pistão em baffle infinito
  2π (Bessel/Struve); a implementação numérica usa série de potências para
  `x = 2ka ≤ 20` e expansão assintótica de Hankel/Struve acima, validada contra
  valores independentes de `scipy.special` (ver `tests/planar-radiation.test.js`).
- Trocar o padrão para `exact` exige decisão explícita de física/limiar
  (AGENTS.md §2), com atualização de `EQ-PLN-04`, do golden master BFRD-01 e
  deste documento.
- `R-27` (radiação de boca) segue 🟡 2ª mão; o módulo planar não vai a Classe A
  enquanto `R-112` e a medição da Fase 3 não forem concluídas.
