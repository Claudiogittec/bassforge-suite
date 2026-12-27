# BF-CAD-PROT-MASTER — Protocolo Mestre de Montagem CAD

**Versão:** 1.0  
**Data:** 2026-12-27  
**Escopo:** Regras geométricas comuns a todas as topologias do BassForge SUITE (Selada, Dutada, BP4, BP6, Planar Horn, Free-Air) e travamentos estruturais de 6 eixos.

## 1. Sistema de Coordenadas Canônico (XYZ)
- **X** (`0 .. F`): largura externa (`F = A + 2·t`), origem na face externa esquerda.
- **Y** (`0 .. E`): altura externa (`E = B + 2·t`), origem na face externa inferior da `BASE`.
- **Z** (`0 .. D_ext`): profundidade externa, origem na face externa traseira (`z = 0`), frente em `+Z`.
- **Espessura de chapa:** `t` (padrão `18 mm`).

## 2. Regra Travada de Carcaça (Decisão Arquitetural)
- **`BASE` (`P_BASE`)**: `F × D_ext` na cota `y = 0..t`, `z = 0..D_ext`.
- **`CIMA` (`P_TOP`)**:
  - Caixas fechadas/dutadas frontais: `F × C_ext` em `y = E - t .. E`.
  - **BP4 / BP6 com duto régua no topo (`isBpSlot`)**: `F2 × (C_ext - t)` em `y = E - t .. E`, `z = topZ .. D_ext - t` (encostando na face interna da `FRENTE`, sem sobreposição).
- **`FRENTE` (`P_FRONT_BAFFLE`)**:
  - Caixas seladas/dutadas: embutida entre `CIMA` e `BASE` (`y = t .. E - t`), permitindo recuo frontal para grade ou baffle duplo.
  - **BP4 / BP6 com duto régua no topo (`isBpSlot`)**: estende até o topo (`h = B + t`, `y = t .. E`) para selar a boca frontal dos dutos de topo e quinas superiores.
- **Traseira Trapezoidal (`wlShape === 'trapezoidal'`)**:
  - Plano interno traseiro inclinado:
    $$z_{\text{back}}(y) = t + (D - C) \cdot \operatorname{clamp}\left(\frac{y - t}{B},\, 0,\, 1\right)$$
  - `tRearZ = t / cos(angle)`, portanto o limite externo traseiro é `z_back_outer(y) = z_back(y) - tRearZ` (ou `0` na região `y < t`).

## 3. Regras de Travamento Estrutural (6 Eixos)
| Eixo | Código | Orientação | Regra em Trapézio |
| :--- | :--- | :--- | :--- |
| Frente-Fundo | `FF` | `50 × t × L_z` | `zStart = z_back(yFf + t)`, comprimento até `D_ext - t` |
| Topo-Base | `TB` | `50 × B × t` | `zTb = t + (D - C) + margem`, sempre dentro da parede inclinada |
| Esq.-Dir. | `LR` | `A × 50 × t` | Desvia de ímã/duto em `Z` ou `Y` |
| Cruz/Janela | `CROSS` | `t × B × C_med` | Em BP4/BP6 desvia da divisória do falante (`P_BP_DIVIDER*`) |
| Baffle | `BAFFLE` | `50 × B × t` | `z = D_ext - 2·t` |
| Traseira | `REAR` | `A × 50 × t` | `z = z_back(yRear + 50) + t` |

> **Nota sobre encaixes meia-madeira:** cruzamentos ortogonais `CROSS × LR` e `CROSS × REAR` são juntas intencionais (rasgo meia-madeira). Sobreposições `P_CENTER_DIV × (CROSS/LR/REAR)` e `FF × (BAFFLE/TB)` são proibidas; em caixas de 2 câmaras (`hasCenterDiv`), `LR` e `REAR` usam `splitByCenterDiv`.

## 4. Os 6 Invariantes Obrigatórios de Aceite
- **I-01 — Envoltória WebGL:** nenhum vértice (exceto sombra do chão `y < -0.5`) pode sair de `[0..F] × [0..E] × [z_back_outer(y)..D_ext]` (tolerância `1,2 mm`).
- **I-02 — Zero Colisão Sólida:** interseção `ox, oy, oz > 0,6 mm` proibida entre quaisquer dois sólidos MDF expandidos (`P_SIDE_L/R`, `P_TOP_L/R`, `P_PORT_*_L/R`, `P_BP_DIVIDER*`, `P_FRONT_BAFFLE`, `P_BASE`, `P_BRACE_*`).
- **I-03 — Zero Frestas (Estanqueidade):** juntas estruturais adjacentes devem encostar com folga `≤ 0,6 mm`.
- **I-04 — Paridade BOM ↔ PGS ↔ WebGL ↔ DXF:** cada peça do BOM corresponde ao seu sólido PGS/WebGL e recortes (`cutouts`).
- **I-05 — Paridade Física ↔ CAD:** área real (`Sp`), comprimento (`Lv`) e volume líquido batem com o modelo geométrico.
- **I-06 — Paridade `IMAGENS/`:** conformidade construtiva com a pasta de referência.
