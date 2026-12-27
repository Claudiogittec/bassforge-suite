# BF-CAD-PROT-BP4 — Protocolo de Montagem Band-Pass 4ª Ordem

**Referência `IMAGENS/`:** `03_BANDPASS_4_ORDEM`  
**Base comum:** [BF-CAD-PROT-MASTER.md](BF-CAD-PROT-MASTER.md)

## 1. Matriz de Variações Cobertas
- `DutoQuadrado` (`slot_wall`) × `Retangulo` / `Trapezio` × `1SUB` / `2SUB`
- `DutoRedondo` (`round` / `flared`) × `Retangulo` / `Trapezio` × `1SUB` / `2SUB`
- Travamentos 6 eixos (`wlBraces = 0` e `ALL6`)

## 2. Contrato de Peças e Juntas (`slot_wall`)
| Peça | `1SUB` | `2SUB` |
| :--- | :--- | :--- |
| `BASE` (`P_BASE`) | `F × D_ext` em `y = 0..t` | `F × D_ext` em `y = 0..t` |
| `FRENTE` (`P_FRONT_BAFFLE`) | `F × (B + t)` em `y = t..E`, `z = D_ext - t..D_ext` | `F × (B + t)` em `y = t..E`, `z = D_ext - t..D_ext` |
| `CIMA` (`P_TOP`) | `1× F2 × (C_ext - t)` em `x = 0..F2`, `z = topZ..D_ext - t` | `2× F2 × (C_ext - t)` em `[0..F2]` e `[F/2 + slotW/2 .. F]` |
| `LATERAIS` (`P_SIDES`) | Esq. `B`, Dir. estendida `B + t` (`y = t..E`) | Ambas `B` (`y = t..E - t`) |
| `DIVISÓRIA` (`P_BP_DIVIDER*`) | `1×` separando `VR` (selada) e `VF` (duto) | `2×` (`VR_1 | VF | VR_2`) |
| `DUTO` (`P_PORT_1`) | `1×` em `x = F - t - slotW - t`, recorte traseiro trapezoidal `z_back(y)` | `2×` simétricas (`F/2 ± slotW/2`), recorte traseiro trapezoidal |

## 3. Verificação Automática
- Coberta por `tests/cad-protocol-bp.test.js` (etapa `cad-protocol-bp` no `scripts/gate.js`).
- Invariantes verificados: `I-01`, `I-02`, `I-03`, `I-04`.
