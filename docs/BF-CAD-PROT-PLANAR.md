# BF-CAD-PROT-PLANAR — Protocolo de Montagem Planar Horn & Free-Air

**Referências `IMAGENS/`:**
- `06_BAFFLE_PLANAR_HORN_QUADRADO`
- `07_BAFFLE_PLANAR_HORN_TRIANGULO`
- `08_BAFFLE_INFINITO_FREE_AIR`
- `09_TRAVAMENTOS_ESTRUTURAIS_BRACING`

**Base comum:** [BF-CAD-PROT-MASTER.md](BF-CAD-PROT-MASTER.md)

## 1. Taxonomia de Variações
- **Planar Quadrado (`square`)**: `vented` / `sealed` × `Retangulo` / `Trapezio` × `1SUB` / `2SUB` × `br = 0` / `ALL6`.
- **Planar Triângulo (`triangle`)**: `vented` / `sealed` × `Retangulo` / `Trapezio` × `1SUB` / `2SUB` × `br = 0` / `ALL6`.
- **Free-Air (`free-air`)**: painel único `F × E` × `1SUB` / `2SUB`.

## 2. Contrato de Recuo e Travamentos 6 Eixos
- Plano interno do baffle recuado: `zFrontInner = t + D` (`< D_ext`).
- **`P_BRACE_FF`**: inicia em `z_back(yFf + t)` e termina em `zFrontInner - t`, nunca penetrando `P_FRONT_BAFFLE` nem `P_PLANAR_DIV`.
- **`P_BRACE_BAFFLE`**: posicionado em `z = zFrontInner - t`; quando há fenda inferior (`pgSlotH > 0`), sobe para `y = t + pgSlotH + t + 4` com altura reduzida para nunca sobrepor `P_PLANAR_DIV`.
- **`P_BRACE_CROSS` em trapézio**: WebGL usa `(zRb3d + ez, zRt3d + ez)` explícitos em `pushTrapSide`, mantendo a face traseira rente ao plano inclinado mesmo com `zFront = t + D < D_ext`.
- **2SUB com `corner4`**: `LR`/`REAR` usam `splitByCenterDiv` e `CROSS` respeita folga de `P_CENTER_DIV` e do chanfro `pgZl`.

## 3. Verificação Automática
- Coberta por `tests/cad-protocol-sealed-planar.test.js` (etapa `cad-protocol-sealed-planar` no `scripts/gate.js`).
- **34/34 combinações** (32 Planar + 2 Free-Air) validadas contra `I-01`, `I-02` e `I-04`.
