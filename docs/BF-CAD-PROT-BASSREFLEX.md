# BF-CAD-PROT-BASSREFLEX — Protocolo de Montagem Caixa Dutada (Bass-Reflex)

**Referência `IMAGENS/`:** `02_CAIXA_DUTADA`  
**Base comum:** [BF-CAD-PROT-MASTER.md](BF-CAD-PROT-MASTER.md)

## 1. Taxonomia de Variações (Espelhando `IMAGENS/02_CAIXA_DUTADA`)
| Subpasta `IMAGENS/` | Configuração BassForge | Formatos | Quantidades |
| :--- | :--- | :--- | :--- |
| `Duto_Quadrado/Horizontal` | `slot_wall`, `wlSlotOrient='horizontal'`, `wlPortLayout='standard'` | `Retangulo` / `Trapezio` | `1SUB` / `2SUB` |
| `Duto_Quadrado/Vertical` | `slot_wall`, `wlSlotOrient='vertical'`, `wlPortLayout='standard'` | `Retangulo` / `Trapezio` | `1SUB` / `2SUB` |
| `Duto_Redondo` | `round` (`straight` / `l_bend` / `side_firing`) | `Retangulo` / `Trapezio` | `1SUB` / `2SUB` |
| `Duto_Triangulo` | `triangle` (4 cantos 45°) | `Retangulo` / `Trapezio` | `1SUB` / `2SUB` |
| `Duto_Unico/Duto_Unico_Vertical` | `slot_wall`, `wlSlotOrient='vertical'`, `wlPortLayout='center_shared'` | `Retangulo` / `Trapezio` | `2SUB` |
| `Duto_Unico/Duto_unico_Redondo` | `round`, `wlPortLayout='center_shared'` | `Retangulo` / `Trapezio` | `2SUB` |

## 2. Contrato de Encaixes e Travamentos
- **`Duto_Quadrado/Horizontal` (`2SUB`)**: `FRENTE` bipartida por `P_CENTER_DIV` (`splitByCenterDiv`).
- **`Duto_Unico_Vertical` (`2SUB`)**: `FRENTE` bipartida em `2× A2 × B` com duto central `A3` (`sharedCenterSlot`), sem `P_CENTER_DIV`.
- **`Duto_Triangulo`**: prismas em 45° nos cantos, parando na face interna de `P_FRONT_BAFFLE`.
- **Travamentos 6 eixos (`br=ALL6`)**:
  - Em `2SUB` com `P_CENTER_DIV`, `LR` e `REAR` são bipartidos (`splitByCenterDiv`) dentro de cada câmara e `CROSS` posiciona-se na câmara esquerda sem colidir com `P_CENTER_DIV` nem `TB`.
  - `FF` termina em `D_ext - 2·t` (sem sobrepor `P_BRACE_BAFFLE`) e mantém folga lateral de `TB`.
  - Em trapézio, `LR` desvia de `TB` se `|zLr - zTb| < t + 2`.

## 3. Verificação Automática
- Coberta por `tests/cad-protocol-bassreflex.test.js` (etapa `cad-protocol-bassreflex` no `scripts/gate.js`).
- **40/40 variações** auditadas contra `I-01` (envoltória WebGL), `I-02` (zero colisão sólida, permitindo apenas encaixe ortogonal meia-madeira `CROSS × LR` e `CROSS × REAR`) e `I-04` (paridade BOM ↔ PGS).
