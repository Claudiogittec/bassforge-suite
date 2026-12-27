# BF-CAD-PROT-BP6 — Protocolo de Montagem Band-Pass 6ª Ordem Paralela

**Referência `IMAGENS/`:** `04_BANDPASS_6_ORDEM_PARALELO`  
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
| `CIMA` (`P_TOP`) | `1× F2 × (C_ext - t)` em `x = t + slotW`, `z = topZ..D_ext - t` | `2× F2 × (C_ext - t)` em `[t + slotW ..]` e `[F/2 + slotW/2 ..]` |
| `LATERAIS` (`P_SIDES`) | Ambas estendidas `B + t` (`y = t..E`) | Ambas estendidas `B + t` (`y = t..E`) |
| `DIVISÓRIA` (`P_BP_DIVIDER*`) | `1×` separando `VR` e `VF` | `2×` (`VR_1 | VF | VR_2`) |
| `DUTO VF` (`P_PORT_1`) | `1×` à direita (`F - t - slotW - t`), acompanha `z_back(y)` | `2×` centrais (`F/2 ± slotW/2`), acompanha `z_back(y)` |
| `DUTO VR` (`P_PORT_REAR`) | `1×` à esquerda (`t + slotW`), acompanha `z_back(y)` | `2×` laterais (`t + slotW` e `F - t - slotW - t`), acompanha `z_back(y)` |

## 3. Verificação Automática
- Coberta por `tests/cad-protocol-bp.test.js` (etapa `cad-protocol-bp` no `scripts/gate.js`).
- Sintonias fisicamente impossíveis com régua única compartilhada (onde `VR` e `VF` não têm interseção de seção válida) promovem automaticamente para dutos independentes `flared` em `autoSizeBandPassPorts`.
