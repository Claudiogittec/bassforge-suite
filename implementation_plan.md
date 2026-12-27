# Plano — Suíte 41: `acousticChannels` Planar Rear Vent (PGS + DXF)

## Problema confirmado (validado no código, não só no relatório do GPT)
- `06-cad-pgs-3d.js:840`: `ducts` do PGS nascem apenas de peças `kind:'port'`/`orient DUTO`.
- `05c:694`: a ventilação Planar entra no pack só como `portBom kind:'planar_vent'` (qty/Lv/Sp), **sem** peça em `pieces` → `model.ducts` vazio na Planar ventilada.
- `06:423` (G09): lista vazia cai no rótulo ambíguo `Sem duto (selada/planar)` mesmo com `Lv_vent>0`; DXF `07b` materializa só peças → canal invisível na fabricação.

## Contrato novo (`model.acousticChannels`, entidade derivada — nunca sólido)
Por canal (corner4: 4/baia, triângulo `Z_leg`; bottomSlot: 1/baia, retângulo `bayA × (B−C4−t)`):
`id, kind:'planar_rear_vent', topology, source:'panel_defined', isCutPart:false, bayIndex,
Lv_mm, Sp_mm2, Dh_mm, V_air_mm3, section:[{x,y}…] (coords externas F×E), z0_mm, z1_mm, boundaryPartIds[]`.
- `boundaryPartIds`: corner4 → `P_PLANAR_CHAMFER,P_SIDES,P_BASE/P_TOP(,P_CENTER_DIV)`; bottomSlot → `P_FRONT_BAFFLE,P_BASE,P_SIDES(,P_CENTER_DIV)` — filtrado por existência em `partById`.
- Percurso em Z: `z1 = D_ext − t` (face traseira), `z0 = z1 − Lv_vent` (comprimento físico do canal, mesma convenção dos dutos frontais).
- Não entra em `parts`, `cutList`, `sheetLayout`, `assemblySequence`, volumes de material → G12 e nesting intactos por construção.

## Validações
- **G09**: Planar selada → sem canal (pass). Planar ventilada → topologia compatível com `style`, `Lv_mm>t`, `ΣSp ≈ Svent_cm2` do `planarGeom` (±0,5 cm²), quantidade = `4×nBays`/`1×nBays`, boundaries existentes/não-vazios, `Lv_mm == Lv_vent_mm`. Demais topologias → regra atual de `ducts`.
- **G08**: obstrução = interseção estrita (>2 mm nos 3 eixos) do AABB do canal com travamentos (`kind:'batten'`) ou caixa do driver, excluindo `boundaryPartIds`.
- **DXF 2D/3D**: layer `BF_PLANAR_VENT_REF`; contorno tracejado da seção (frente), faixa do percurso (lateral), wireframe 3D; texto de identificação (topologia/Lv/Sp). Nenhuma entidade em layer de corte.
- **Relatório HTML (`07a` §9)**: 3 níveis independentes — matemática (`COMPUTATIONAL_VERIFIED`), geometria/fabricação (`GEOMETRY_VERIFIED`, G01–G12), experimental (`EXPERIMENTALLY_VALIDATED: PENDENTE até ensaio físico documentado`).

## Testes (Guardian 41.x)
41.1 corner4 (4 canais, 56,18 cm² cada, Σ=224,7), 41.2 bottomSlot (410 cm²), 41.3 selada (0 canais), 41.4 boundaries rastreáveis, 41.5 não-contaminação (parts/cutList iguais selada×ventilada, canal ∉ parts), 41.6 negativo (Lv≤t, Sp corrompido, topologia×estilo), 41.7 G08 obstrução sintética, 41.8 DXF REF (2D+3D, selada sem entidades), 41.9 BOM sem peça fictícia, 41.10 BR convencional inalterado (`G2/G09` por `P_PORT`).
Congelado: `evalPlanarFrequency()` e contrato da Suíte 40 intactos.


---

# Plano — Versionamento Robusto (v1.4.0, 2026-12-15)
- Fonte da verdade: `version.json` (app/PWA) espelhado em `package.json`; seção obrigatória no `CHANGELOG.md`.
- Contrato BFRD: `engineering/bfrd/VERSIONS.json` como manifesto (base/adendos/spec/testes), cruzado com `CONTRACT.md` e `CONTRACT_VERSION` de `io.js`.
- Rastreabilidade de build: `BF_BUILD_ID` = SHA-256 determinístico (12 hex) de todos os insumos de build (sem auto-referência de commit, mantendo `build --check` byte-a-byte); `BF_CONTRACT_STAGE` vindo do manifesto; metadados `<meta name="bf-*">` e campos no BuildPack JSON.
- Automação: `scripts/gate.js`, `scripts/version-info.js`, `scripts/release-notes.js`, `tests/versioning.test.js`; CI Guardian valida versão/BFRD; workflow Release em tags `v*` valida tag==versão, roda gate e publica release com notas do CHANGELOG.
- Política e fluxo de bump/release documentados em `docs/VERSIONING.md`.

---

# Plano — Fase 2 Governança Científica (2026-12-16)
- **Documento normativo**: `docs/PHASE-2-PLAN.md` (work packages WP-01…WP-16, DoD e sequenciamento F2.0→F2.4), derivado de `docs/SCIENCE-TRACEABILITY.md` §6/§7.
- **Primeiro ciclo (F2.0, sem fonte externa)**: rotular promessas de segurança (`08-electrical-dsp.js:113,182`; `01-presets-analysis.js:352`), declarar térmico como entrada manual (WP-03) e cabine/sala como heurística (WP-04). Nenhum número de física muda.
- **Segundo ciclo (F2.1)**: `src/sim/00-constants.js` como fonte única de `c(T)`, `rho(T)` e `K_SPL`; unificar as 19 ocorrências de `c(T)` e a divergência de 0,238 dB do `SPL_1W/1m`.
- **Ferramenta de evidência**: `npm run audit:phase2` (`scripts/phase2-audit.js`) — inventário somente leitura, usado como *antes/depois* em cada PR da fase.
- **Contrato**: cada WP entra sozinho, com gate completo (39/39 etapas em 2026-12-27; 19/19 na abertura da fase), teste nomeado, atualização de `SCIENCE-TRACEABILITY`/`REFERENCIAS` e `CHANGELOG`.
