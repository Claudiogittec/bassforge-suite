# Tarefa: Suíte 41 — Canal Acústico Planar Rear Vent no PGS/DXF (aprovada pelo GPT)

Origem: conversa ChatGPT "Cálculo do túnel horne" (`6b16af56-8164-83ed-8e2d-8c956b1fb50a`), 2 rodadas via OpenCode/Playwright.
Veredito do GPT: Suíte 40 fecha o bug de contrato no solver/CAD; falta o canal chegar à geometria de fabricação/exportação.

- [x] `06b-cad-planar-channel.js` (novo, extraído de `06` p/ respeitar o teto de 105 KB): sintetizar `model.acousticChannels` a partir de `ac.planarGeom` (sem entrar em `parts`/cutList/nesting/BOM/assembly/G12), com `boundaryPartIds` reais e geometria de seção/percurso por canal. Chamada em `06` via `buildPlanarAcousticChannels(...)`.
- [x] `06b-cad-planar-channel.js`: G09 em 3 estados (Planar selada / Planar ventilada validando canal / dutos convencionais) — topologia×estilo, `Lv>t`, soma `Sp` × `Svent_cm2` do BuildPack, quantidade por baia, painéis delimitadores existentes.
- [x] `06b-cad-planar-channel.js`: G08 obstrução do canal com geometria real — interseção seção×retângulo (travamentos, Sutherland–Hodgman) e seção×círculo do driver atrás do baffle, excluindo `boundaryPartIds`. (Correção sobre o rascunho anterior: AABB superestimava triângulo corner4 e furo circular como quadrados → falso `CHANNEL_OBSTRUCTION` nas Suítes 26/41.4.)
- [x] `07b-export-dxf-obj.js`: layer `BF_PLANAR_VENT_REF` não-cortável — DXF 2D (frente+lateral, tracejado) e DXF 3D (wireframe do canal), sem peça fantasma.
- [x] `07a-export-dossier-json.js`: bloco dos 3 níveis de validação no pacote HTML (`COMPUTATIONAL_VERIFIED` / `GEOMETRY_VERIFIED` / `EXPERIMENTALLY_VALIDATED: PENDENTE`).
- [x] `tests/guardian.test.js`: Suíte 41 (41.1 corner4 · 41.2 bottomSlot · 41.3 selada · 41.4 rastreabilidade · 41.5 não-contaminação · 41.6 negativo G09 · 41.7 G08 obstrução · 41.8 DXF REF · 41.9 BOM sem peça fictícia · 41.10 regressão BR).
- [x] Build `--mirror`, `--check` MATCH, Guardian 41/41, commit + push (bassforge-suite + espelho bassforge-pro-x).
- [ ] Reportar o resultado para revisão externa — canal DeepSeek indicado pelo usuário (`ffee8217-9240-4b1c-b79b-e0040fce8396`), em substituição à conversa do GPT.

Fora de escopo: `evalPlanarFrequency()`/TMM congelado intacto; OBJ/FreeCAD sem canal (sem layers — não contaminar geometria).
