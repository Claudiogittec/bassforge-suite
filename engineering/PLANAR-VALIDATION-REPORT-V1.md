# Relatório de Validação Física Planar v1

Base de código: `4ae253e` (solver `03b-physics-bp-planar.js` congelado) + ajustes de contrato/apresentação (Guardian 39/39).
Caso de referência: JBL 15SWT2200 (Fs 41 Hz, Qes 0,45, Qms 16,32, Vas 76,3 L, Re 3,4 Ω, Pe 1100 W, Sd 814 cm², Xmax 10,6 mm), Vb = 75 L, Fb = 41 Hz, A = 500 mm, B = 480 mm, t = 18 mm, G = 292 mm, Z_leg = 106 mm.

> **Nota de proveniência dos parâmetros (2026-12-16).** O caso de referência usa a ficha do **15SWT2200** (JBL Selenium): Sd 814 cm², Xmax 10,6 mm, Re 3,39 Ω, Bl 18,99 T·m, Mms 185,8 g.
> A ficha anterior do mesmo chassi Tornado, **15SW3A rev. 27-11-2006** (`selenium_15sw3a.pdf`), traz Sd 840 cm², Xmax 7,75 mm, Re 3,04 Ω, Bl 17,8 T·m e Mms 182,7 g, e não deve alimentar este caso.
> O valor “Xmax 9,5 mm” que constava nesta linha era órfão das duas fichas e foi corrigido para 10,6 mm. Nenhum resultado numérico das Etapas A–C é calculado em função de Xmax; a correção é de descrição do caso.

## 0. Duas aprovações distintas

| Aprovação | Escopo | Estado |
|---|---|---|
| **Software (Guardian 39/39)** | Regressão, contratos, passividade numérica, convergência, separação de volumes | Aprovada (ver commit) |
| **Validação física** | Etapas A–C (auditoria numérica independente) | Aprovada preliminarmente pelo parecer externo |
| **Validação física, Etapa D** | Protótipo + medição de impedância/resposta (REW) | **Pendente** |

Guardian passando NÃO substitui a Etapa D.

## 1. Etapa A — Fechamento dimensional (SI)

- St = 0,217528 m² (2175,28 cm²); a_Mouth = 263,14 mm; d_End = (8/3π)·a_Mouth = 223,36 mm; L_eff = 515,36 mm; V_guia = 63,52 L (frontal, externo a Vb).
- Quatro dutos de canto são triângulos retângulos 11×11 cm: S_1 = 60,5 cm², S_vent = 242,0 cm², D_h = 6,444 cm, Lv = 455 mm.
- Volumes (nomenclatura do contrato):
  - `V_air_vent` = 11,02 L (ar interno, acústico)
  - `V_wood_vent` = 5,10 L (paredes diagonais, reduz volume útil)
  - `V_displacement_vent` = 16,12 L (soma; `Vduto_vent_L` mantido como alias)
- Partição com triângulos de cateto Z_leg = 106 mm: 224,72 + 2175,28 = 2400,00 cm² = A·B. A igualdade é condição necessária; a consistência CAD/PGS das posições segue coberta pelas suítes 15–19/38.
- Escoamento: Re ≈ 49 390 (D_h = 6,444 cm, 11,62 m/s) → turbulento oscilatório; St = 0,69 @ 41 Hz. O limiar 17 m/s (24 m/s flared) é critério empírico de sopro/chuffing, **não** fronteira laminar/turbulenta. A UI foi corrigida.

## 2. Etapa B — Decomposição do pico (G = 292 mm)

| Experimento | f_pico (Hz) | Pico (dB) | BW −3 dB (Hz) | Q_loaded |
|---|---|---|---|---|
| Geométrico c/(4·L_eff) | 166,57 | — | — | — |
| B5 garganta rígida, x_r não dispersivo | 170,75 | +12,68 | 46,18 | 3,70 |
| B4d garganta rígida, x_r dispersivo (Beranek) | 184,25 | +11,11 | 72,10 | 2,56 |
| B4c selada, M_ms 50× | 184,25 | +11,12 | 72,17 | 2,55 |
| B4b selada, M_ms 2× | 188,25 | +10,76 | 75,36 | 2,50 |
| B1 selada nominal | 192,25 | +9,61 | 81,50 | 2,36 |
| B4a selada, M_ms 0,5× | 197,00 | +6,57 | 97,62 | 2,02 |
| B2 selada, Vb = 75 000 L | 192,25 | +9,34 | 80,70 | 2,38 |
| B0 ventilada (referência) | 200,25 | +9,55 | 83,10 | 2,41 |
| B6a selada, sem perdas internas | 193,50 | +10,32 | 75,47 | 2,56 |
| B6b selada, Qt = 5 | 186,50 | +7,41 | 102,58 | 1,82 |

Soma corrigida dos deslocamentos (sequência, não independência):

`166,57 + 4,18 (B5) + 13,50 (dispersão) + 8,00 (massa finita) + 8,00 (ventilação) = 200,25 Hz`

Ressalvas registradas:
1. Deslocamentos medidos em sequência não são necessariamente aditivos; combinações cruzadas (dispersão × massa × ventilação) ficam como teste pendente.
2. Vb 75 L vs 75 000 L não alterou o pico (192,25 Hz) **neste ponto de operação**; não implica irrelevância de Vb em toda a banda.
3. Q_loaded ≈ 2,4–2,56 persiste sem perdas internas; atribuí-lo exclusivamente à resistência de radiação exige decomposição energética (pendente). `QtWaveguide = 24` modela só a perda parasita do túnel.

## 3. Etapa C — Normalização, impedância, EPDR

- `G4 = 20·log10|H|`, H(jω) = jω·M_as·U_out/P_g (referência de pistão controlado por massa em semi-espaço 2π). Resistência de radiação normalizada R_rad/Z_0 = ka²/(2+ka²) (0,317 em ka = 0,963); X_rad/Z_0 = (8/3π)·ka/(1+0,48·ka²).
- Impedância elétrica (Le = 0): Z_in = 4,29∠+11,3° (41 Hz), 5,37∠−46,5° (100 Hz), 4,12∠−22,4° (200 Hz), 3,62∠−17,8° (300 Hz). Im(Z_th) cruza zero entre 175 e 200 Hz.
- EPDR é estimativa sob **tensão constante**: V_rms = √(P·Z_nom), V_pico = √2·V_rms, I_pico = V_pico/|Z(f_min)|. Referência: 1100 W @ 4 Ω → 66,33 V / 93,81 V. Com Le = 1,8 mH: EPDR_min 1,71 Ω @ 382 Hz; com Le = 0: 1,767 Ω @ 13,2 Hz (mínimo dentro da faixa 5–20 000 Hz). O card não emite mais veredito fechado de compatibilidade Classe D.

## 4. Matriz de aprovação do Planar v1

| Área | Critério | Estado |
|---|---|---|
| Unidades | SI interno, conversões explícitas | OK |
| Geometria | Áreas/volumes fechados | OK (Etapa A) |
| Ventilação | Ar separado de material | OK (`V_air/V_wood/V_displacement`) |
| Guia frontal | G, C4, Z_leg independentes | OK |
| Solver | Pico convergente por refinamento | OK (Suite 39.2) |
| Acústica | Frequência geométrica ≠ pico TMM | OK |
| Impedância | Módulo, fase e componentes | OK (Etapa C) |
| Energia | Passividade verificada | Parcial: Re(Z_in) ≥ Re e monotonia de perdas (Suite 39.3); balanço de potência completo pendente |
| Escoamento | Re, St, critério documentado | OK |
| EPDR | Faixa, tensão e hipótese explícitas | OK |
| CAD | PGS/DXF/OBJ/BOM consistentes | OK (suítes 15–19, 38) |
| Regressão | Guardian ≥ 38/38 | 39/39 |

## 5. Pendências para congelar como "validado para fabricação"

1. Combinações cruzadas de dispersão × massa × ventilação (aditividade).
2. Balanço energético completo (potência elétrica = mecânica + acústica + dissipada).
3. Decomposição energética de Q_loaded.
4. **Etapa D**: protótipo com geometria conhecida; medir impedância elétrica (REW), resposta próxima à boca e ao cone; comparar modelo analítico × BassForge × medição.
