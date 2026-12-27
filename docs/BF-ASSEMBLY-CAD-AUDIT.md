# BassForge Assembly Engine v1.0 — Auditoria da Integração CAD Atual

> **Escopo:** Somente leitura sobre [`tools/pgs_to_freecad.py`](../tools/pgs_to_freecad.py), [`src/sim/07c-export-freecad.js`](../src/sim/07c-export-freecad.js) e [`src/sim/05c-cad-routing-bom.js`](../src/sim/05c-cad-routing-bom.js).
> **Motor disponível:** FreeCAD 1.1 CLI em `C:\Program Files\FreeCAD 1.1\bin\freecadcmd.exe` (headless funcional via MCP `freecad`).

## 1. O que já funciona no FreeCAD 1.1

- Conversão de coordenadas PGS (`X = largura`, `Y = altura`, `Z = profundidade`) para FreeCAD (`X = largura`, `Y = profundidade`, `Z = altura`, caixa em pé em `Z_fc = 0`).
- Construção de sólidos B-Rep via OpenCASCADE (`Part.makeBox`, `Part.makeCylinder`, `Part.Face(Part.makePolygon(...)).extrude(...)`, `box.cut(cyl)`).
- Exportação de documentos `.FCStd`, geometria `.step` e auditoria booleana básica par-a-par (`s1.common(s2).Volume > 5.0 mm³`).
- Planilhas nativas `Parametros_Acusticos` e `Lista_de_Corte_BOM` dentro do `.FCStd`.

## 2. Divergência Crítica vs. Moldes de Referência (`IMAGENS`)

Comparação direta entre `01_CAIXA_SELADA/Retangulo/1SUB/NORMAL/1.png..4.png` e o blueprint atual em `05c-cad-routing-bom.js`:

| Peça | Molde de Referência (`IMAGENS/01_CAIXA_SELADA`) | Blueprint Atual (`05c-cad-routing-bom.js`) | Status |
|---|---|---|---|
| `BASE` | `F × C` (`z ∈ [t, t+C]`, entre frente e trás) | `F × D_ext` (`z ∈ [0, C+2t]`, cobre frente e trás) | Divergente |
| `CIMA` (`TOPO`) | `F × C` (`z ∈ [t, t+C]`, entre frente e trás) | `F × C_ext` (`z ∈ [0, C+2t]`, cobre frente e trás) | Divergente |
| `LATERAIS` | `2× (C × B)` (`x = 0` e `x = t+A`, `y ∈ [t, t+B]`, `z ∈ [t, t+C]`) | `2× (C × B)` embutidas | Alinhado |
| `TRASEIRA` | `F × E` (tampa externa inteiriça em `z ∈ [0, t]`) | `F × E` em `05c` / varia conforme topologia | Alinhado |
| `FRENTE` | `F × E` (tampa externa inteiriça em `z ∈ [t+C, C+2t]`) | `A × B` embutida entre base/topo/laterais na maioria das seladas | Divergente |
| Profundidade externa | `C + 2t` | `C + 2t` | Alinhado |

**Conclusão:** Como o usuário determinou replicar exatamente os mesmos moldes de `IMAGENS/`, o **Assembly Engine v1.0** adota explicitamente a geometria da referência (`BASE = TOPO = F × C`, `LATERAIS = C × B`, `TRÁS = FRENTE = F × E`), sem alterar ainda o código Web (`src/sim/`).

## 3. Lacunas de `pgs_to_freecad.py` para o Assembly Agent

| Capacidade necessária para o Assembly Agent | Situação em `pgs_to_freecad.py` |
|---|---|
| Auditoria booleana no estado final montado | Existe (`> 5.0 mm³`) |
| Auditoria booleana passo a passo (`step 1..N`) | Ausente |
| Limiar estrito de colisão (`<= 0.1 mm³`) | Ausente (usa `5.0 mm³`) |
| Prova de contato real de colagem (`contact_area_mm2 > 0`) | Ausente |
| Prova de caminho de inserção livre (`explode_vec`, `α ∈ [1.0..0.05]`) | Ausente |
| Validação dimensional peça a peça vs. molde de corte (`tol <= 0.05 mm`) | Ausente |
| Validação de envelope externo `[0..F] × [0..E] × [0..C+2t]` | Ausente |
| Bloqueio formal da sequência/guia quando qualquer prova falha | Ausente |
