# BF-CAD-PROT-SEALED — Protocolo de Montagem Caixa Selada

**Referência `IMAGENS/`:** `01_CAIXA_SELADA`  
**Base comum:** [BF-CAD-PROT-MASTER.md](BF-CAD-PROT-MASTER.md)

## 1. Taxonomia de Variações
- Formatos: `Retangulo` (`90°`) e `Trapezio` (`angle > 0°`).
- Quantidade de falantes: `1SUB`, `2SUBS` (com `P_CENTER_DIV`), `4SUBS`.
- Montagem: `NORMAL` (ímã interno) e `INVERTIDA` (`Vsub = 0`, ímã externo).
- Travamentos 6 eixos: `br = 0` e `br = ALL6`.

## 2. Contrato de Peças e Juntas
- `BASE` (`P_BASE`): `F × D_ext` em `y = 0..t`.
- `CIMA` (`P_TOP`): `F × C_ext` em `y = E - t .. E`.
- `FRENTE` (`P_FRONT_BAFFLE`): embutida entre `CIMA` e `BASE` (`y = t .. E - t`, `z = D_ext - t .. D_ext`).
- `LATERAIS` (`P_SIDES`) e `DIVISÓRIA` (`P_CENTER_DIV` em `2SUBS`): profundidade `D_ext - 2·t` (`isFlushFrontSide = false`), sem falso positivo trapezoidal.
- Em `2SUBS` com travamentos 6 eixos, `LR` e `REAR` são bipartidos (`splitByCenterDiv`) e `CROSS` fica na câmara esquerda sem colidir com `P_CENTER_DIV` nem `TB`.

## 3. Verificação Automática
- Coberta por `tests/cad-protocol-sealed-planar.test.js` (etapa `cad-protocol-sealed-planar` no `scripts/gate.js`).
- **24/24 combinações** validadas contra `I-01`, `I-02` e `I-04`.
