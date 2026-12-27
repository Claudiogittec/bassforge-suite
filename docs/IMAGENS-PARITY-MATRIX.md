# Matriz de Paridade CAD — `IMAGENS/` × BassForge SUITE

**Data:** 2026-12-27
**Base:** `v2.0.0` (commit `d324612` + Lote 1)

## Decisão Arquitetural de Carcaça (Aprovada)
- **Manter `CIMA` e `BASE` com profundidade total `F × D_ext`** e `FRENTE` embutida entre `CIMA` e `BASE` (diferente da montagem de referência `F × E` externo).
- **Motivo prático:** permite deslocar o painel frontal para dentro (instalação de tela/grade de proteção) ou aplicar baffle duplo sem alterar as dimensões externas `CIMA`/`BASE`.

---

## Matriz das 8 Famílias de Referência (`IMAGENS/`)

| Pasta `IMAGENS/` | Subvariantes | Lote | Estado | Observações / Achados |
| :--- | :--- | :---: | :---: | :--- |
| `01_CAIXA_SELADA` | `Retangulo`/`Trapezio` × `1`/`2`/`4 SUBS` × `NORMAL`/`INVERTIDA` | **Lote 1** | **✅ Validado** | Corrigido falso positivo `isFlushFrontSide` em trapézio (`p.h > Math.max(C, D) + 0.5`) em `06-cad-pgs-3d.js` — eliminou overlap `18 mm` de `P_SIDES`/`P_CENTER_DIV` × `P_FRONT_BAFFLE` nas 6 variantes trapezoidais (`CAD-JOINERY-05`, **12/12 PASS**). |
| `02_CAIXA_DUTADA` | `Duto_Quadrado` (H/V), `Duto_Redondo`, `Duto_Triangulo`, `Duto_Unico` (`Retangulo`/`Trapezio` × `1`/`2 SUB`) | **Lote 2** | **Pendente** | Já corrigidos `BR` 2× `slot_wall` H (`CAD-JOINERY-01`) e `BR` triângulo (`CAD-JOINERY-02`) em `d324612`. Próximo: auditar todas as subvariantes de `02_CAIXA_DUTADA` (incluindo `Duto_Unico_Vertical`, `Duto_Unico_Redondo` e `Trapezio`). |
| `03_BANDPASS_4_ORDEM` | `DutoQuadrado`, `DutoRedondo` (`Retangulo`/`Trapezio` × `1`/`2 SUB`) | **Lote 3** | **Pendente** | Já corrigido `C_top >= flangeOD + 20 mm` em `05a` (`CAD-JOINERY-03`). Próximo: validar `F2` / `BM` / `RF` / divisórias contra imagens. |
| `04_BANDPASS_6_ORDEM_PARALELO` | `DutoQuadrado`, `DutoRedondo` (`Retangulo`/`Trapezio` × `1`/`2 SUB`) | **Lote 3** | **Pendente** | Já corrigido alinhamento `P_PORT_REAR` × furo em `P_TOP` (`CAD-JOINERY-04`). Próximo: validar `P_PORT_1`/`P_PORT_REAR` e duto quadrado (`1_R1`/`1_R1F`). |
| `06_BAFFLE_PLANAR_HORN_QUADRADO` | `Retangulo`/`Trapezio` × `1`/`2 SUB` | **Lote 4** | **Pendente** | Validar `C4`, `A4×R`, `CG`/`DG` e `slotPos` (`bottom`/`top`) contra imagens. |
| `07_BAFFLE_PLANAR_HORN_TRIANGULO` | `Retangulo`/`Trapezio` × `1`/`2 SUB` | **Lote 4** | **Pendente** | Validar chanfros 45° (`Z_leg`, `S`, `V×Z`, `4×`/`8×`) contra imagens. |
| `08_BAFFLE_INFINITO_FREE_AIR` | `1SUB`, `2SUB` | **Lote 4** | **Pendente** | Painel único `F × E` — validar furação e proporções. |
| `09_TRAVAMENTOS_ESTRUTURAIS_BRACING` | `Retangulo`, `Trapezio` (matriz 6 bits) | **Lote 4** | **Pendente** | Validar os 6 eixos de travamento sem colisão com falante/duto. |

---

## Sequência de Execução
1. **Lote 1 (concluído):** Matriz + `01_CAIXA_SELADA` (**12/12 PASS**, correção trapezoidal em `06-cad-pgs-3d.js`).
2. **Lote 2:** `02_CAIXA_DUTADA` completa (Quadrado H/V, Redondo, Triângulo, Único V/Redondo).
3. **Lote 3:** `03_BANDPASS_4_ORDEM` + `04_BANDPASS_6_ORDEM_PARALELO`.
4. **Lote 4:** `06_PLANAR_QUADRADO` + `07_PLANAR_TRIANGULO` + `08_FREE_AIR` + `09_TRAVAMENTOS`.
