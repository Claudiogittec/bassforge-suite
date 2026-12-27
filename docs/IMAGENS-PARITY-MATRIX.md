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
| `02_CAIXA_DUTADA` | `Duto_Quadrado` (H/V), `Duto_Redondo`, `Duto_Triangulo`, `Duto_Unico` (`Retangulo`/`Trapezio` × `1`/`2 SUB`) | **Lote 2** | **✅ Validado** | Todas as 20 variantes auditadas e cobertas em `CAD-JOINERY-06` (`valid=true`, `0` overlaps). Inclui correções prévias `CAD-JOINERY-01` (`BR` 2× `slot_wall` H) e `CAD-JOINERY-02` (`BR` triângulo) de `d324612`. |
| `03_BANDPASS_4_ORDEM` | `DutoQuadrado`, `DutoRedondo` (`Retangulo`/`Trapezio` × `1`/`2 SUB`) | **Lote 3** | **✅ Validado** | Corrigido `autofixWoodlockGeometry` (`05a`) para inicializar `A`/`B` a partir de `lastBuildPack.dimensions` quando input é `'0'` e compensar delta trapezoidal em `cMedTarget` (passo `3.9`). Coberto em `CAD-JOINERY-07` (`0` `BP_DIVIDER_DEPTH_FIT`, `0` overlaps). |
| `04_BANDPASS_6_ORDEM_PARALELO` | `DutoQuadrado`, `DutoRedondo` (`Retangulo`/`Trapezio` × `1`/`2 SUB`) | **Lote 3** | **✅ Validado** | Mesma correção `05a` de `BP_DIVIDER_DEPTH_FIT` + alinhamento prévio `P_PORT_REAR` (`CAD-JOINERY-04`). Coberto em `CAD-JOINERY-07` (`0` `BP_DIVIDER_DEPTH_FIT`, `0` overlaps). |
| `06_BAFFLE_PLANAR_HORN_QUADRADO` | `Retangulo`/`Trapezio` × `1`/`2 SUB` | **Lote 4** | **✅ Validado** | Todas as 4 variantes `square` auditadas em `CAD-JOINERY-07` (`valid=true`, `0` overlaps). |
| `07_BAFFLE_PLANAR_HORN_TRIANGULO` | `Retangulo`/`Trapezio` × `1`/`2 SUB` | **Lote 4** | **✅ Validado** | Todas as 4 variantes `triangle` auditadas em `CAD-JOINERY-07` (`valid=true`, `0` overlaps). |
| `08_BAFFLE_INFINITO_FREE_AIR` | `1SUB`, `2SUB` | **Lote 4** | **✅ Validado** | Painel único `F × E` auditado em `CAD-JOINERY-07` (`valid=true`, `0` overlaps). |
| `09_TRAVAMENTOS_ESTRUTURAIS_BRACING` | `Retangulo`, `Trapezio` (matriz 6 bits) | **Lote 4** | **✅ Validado** | Matriz de 6 eixos (`wlBraces=63`) auditada em `CAD-JOINERY-07` (`valid=true`, `0` overlaps). |

---

## Sequência de Execução
1. **Lote 1 (concluído):** Matriz + `01_CAIXA_SELADA` (**12/12 PASS**, correção trapezoidal em `06-cad-pgs-3d.js`).
2. **Lote 2 (concluído):** `02_CAIXA_DUTADA` completa (**20/20 PASS**, `CAD-JOINERY-06`).
3. **Lote 3 (concluído):** `03_BANDPASS_4_ORDEM` + `04_BANDPASS_6_ORDEM_PARALELO` (correção `05a`, `CAD-JOINERY-07`).
4. **Lote 4 (concluído):** `06_PLANAR_QUADRADO` + `07_PLANAR_TRIANGULO` + `08_FREE_AIR` + `09_TRAVAMENTOS` (**12/12 PASS**, `CAD-JOINERY-07`).
