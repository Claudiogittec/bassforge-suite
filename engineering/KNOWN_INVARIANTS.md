# BassForge SUITE — Catálogo Canônico de Invariantes (KNOWN_INVARIANTS)

Este documento consolida as **leis físicas, geométricas, de marcenaria CAD e de exportação** aprendidas e travadas no BassForge SUITE. Todo agente ou desenvolvedor deve consultar este catálogo antes de alterar código em `src/sim/`.

---

## 1. Física Acústica & Contrato BFRD-01

1. **Identidade Thiele-Small**:
   - $Q_{es} = \frac{R_e \sqrt{M_{ms}/C_{ms}}}{(B \cdot l)^2}$ e $V_{as} = \rho_0 c^2 C_{ms} S_d^2$.
   - Os 9 parâmetros primários do `BFRD-01` são protegidos antes da simulação (`CONS-01`).
2. **Golden Master Primário (`BFRD-01`, `GM-BFRD-01-v2`) & Fixture Secundário (`Oversound 18 SUB 800 XT`, `Vb = 130 L`, `QL = 15`, `2×6" round`)**:
   - `BFRD-01` cobre analiticamente todas as 6 topologias suportadas (`engineering/bfrd/GOLDEN_MASTER.md`).
   - `Oversound 18 SUB 800 XT` (regressão de driver grande): `Fb = Fs · α^0.31 = 44.62 Hz (± 0.02 Hz)`, `Vtot = 150.81 L (± 0.08 L, ISO 20°C c = 343.37 m/s, correção por duto)`, `F3 = 42.90 Hz (± 0.20 Hz)`.
3. **Conservação de Energia & Estabilidade**:
   - `G2_VentSPL` inclui o fator $h^2$; `G10_ConeSPL` aplica atenuação do filtro subsônico (`+ hpf_db`).
   - Todas as 5 topologias fechadas + `free-air` devem produzir **13 curvas finitas** (`0 NaN`, `0 Infinity`).
   - `hpfCutoff <= 0` opera em bypass limpo (`hpf_lin = 1.0`, `hpf_db = 0.0`).

---

## 2. Geometria, Marcenaria CAD & BOM

1. **Trapézio (`wlShape = 'trapezoidal'`)**:
   - Blanks de corte (`LADO ESQ/DIR`, `CENTER_DIV`, `DIVISÓRIA*`) usam `D_bot = Math.max(C_top, D_bot)` para `h` / `cutSize`, preservando `area` pela profundidade média e registrando `C_top`/`D_bot` nas notas.
   - No 3D (`P_REAR`), todas as 6 faces fecham com espessura inclinada `t / cos(angle)`.
   - `resolveCutPieceHoleLocal` desloca furos em divisórias trapezoidais por `D_bot - C_top`.
2. **Band-Pass (`bp4` e `bp6`)**:
   - `portType = 'triangle'` e `'slot'` (régua livre) são **bloqueados** em `bp4` e `bp6`; em gabinete **Trapezoidal**, `slot_wall` também é bloqueado e convertido para `'round'` (lei de seção constante em todo o duto).
   - `airVel` e `airVelVr` são calculados em **RMS** (`maxUp / √2`), garantindo paridade exata entre KPI `VEL. DUTO`, `CAD-06` e o gráfico `#5 Port Air Velocity`.
   - Em `bp4`/`bp6` Retangular com `slot_wall`, `slotW` sincroniza com `C_top / 10` preservando a área `Sp`; em `bp4` 1SUB e `bp6` 1SUB/2SUB, `LADO ESQ/DIR` usa altura estendida `BM = B + t`.
   - `P_PORT_1` e `P_PORT_REAR` de topo iniciam abaixo de `E_ext - t` e nunca invadem `P_TOP`.
   - Em `bp6` `2SUB`, `numDuctsVr` é forçado par (`>= 2`) e o número de furos `topo` (VF e VR) deve ser idêntico ao `qty` da BOM.
   - Furos `round` e `slot` no tampo `topo` não podem colidir com as faixas X das divisórias internas `P_BP_DIVIDER*`.
   - **Multi-Driver & DVC (`G11_SystemZ`)**: `G11_InBoxZ` e `meta.minEpdrVal` permanecem estritamente por-driver (zero dupla contagem em `08-electrical-dsp.js` e `G6_SPLMaxReal`); a impedância associada vive exclusivamente em `G11_SystemZ` e `meta.assocEpdrMin`.
3. **Full Trap (`bass-reflex` + `portType = 'triangle'`)**:
   - Padrão inicial de `triCount = 4` cantos **por câmara** (`4` em `1SUB`, `8` distribuídos em 2 câmaras em `2SUB` com `CENTER_DIV`).
   - Física (`computePortGeometry`), furos (`baffleHoles`), BOM (`pieces`), 3D (`triMeta.items`), Blueprint 2D, Cut-Plan 2D, DXF, OBJ e FreeCAD devem refletir exatamente a mesma contagem e coordenadas `[x0, x1]` por câmara.
4. **Divisória Central (`2SUB` `CENTER_DIV`)**:
   - Presente na BOM e no 3D (`P_CENTER_DIV`) em todos os projetos `2SUB` **exceto** `free-air`, `bp4`/`bp6` e `center_shared` (`round` ou `slot_wall` compartilhado).
   - Em `2SUB` Dutada Horizontal com `P_CENTER_DIV` no 3D, a profundidade estende até `D_ext - t`.
   - Em `2SUB` Planar ventilada, `CENTER_DIV` na BOM inclui `recuoG + t`.
5. **Duto Régua Dobrado em "L" (`l_bend`)**:
   - A área da seção transversal deve permanecer **constante** ao longo da dobra (`clearBackMm === slotHmm`).
   - Quando `l2Mm >= 10 mm`, a BOM gera `DUTO` (Trecho 1) + `DUTO_L2` (Trecho 2): `qty = 1` em `1SUB`, `qty = 2` em `2SUB` horizontal.
6. **Planar Horn (`planar`) & Free-Air (`free-air`)**:
   - **Planar Selada (`wlPlanarRearMode = 'sealed'`)**: `0` peças de duto, `0` canais acústicos, `0` furos de duto, `Z_leg = 0`, baffle completo `A×B`.
   - **Free-Air**: `0` peças de duto, `0` divisórias, `0` furos de duto; dimensões internas `C`/`D` omitidas do resumo de cotas.
7. **Travamento 6-Eixos (`P_BRACE_*`) & Nomenclatura PGS**:
   - `P_BRACE_CROSS` na Planar é limitado à profundidade `D` (não invade boca `G`); no Trapézio carrega metadado `trapezoid`.
   - `P_BRACE_BAFFLE` é vertical (`size[1] === B`).
   - `P_BRACE_REAR` no Trapézio acompanha o deslocamento Z da face traseira.
   - `isShellPartId` reconhece `P_BASE` e `P_REAR` (nunca `P_BOTTOM`/`P_BACK`).

---

## 3. Exportadores, Modularidade & IP Hygiene

1. **Exportação Limpa**: `buildPgsDxfString`, `buildPgs3dDxfString`, `buildPgsObjString`, `buildFreeCadMacroString` e `buildPackHtmlString` não podem lançar exceção nem emitir tokens `NaN` ou `undefined`.
2. **Teto Modular**: todo módulo em `src/sim/*.js` deve permanecer estritamente abaixo de `107.520 B` (Suite 32 do Guardian).
3. **IP Hygiene (Estrito)**: zero menções a marcas comerciais de softwares simuladores concorrentes em UI, logs, comentários ou documentação.
