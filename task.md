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
- [x] Reportar o resultado para revisão externa — canal DeepSeek (`ffee8217-9240-4b1c-b79b-e0040fce8396`). Revisão recebida (msgs 20/22/24): G08 aprovado com 3 ajustes de rastreabilidade; ordem Fase 3 → Fase 4; 5 arquivos BFRD-01 mantidos como propostos.

Fora de escopo: `evalPlanarFrequency()`/TMM congelado intacto; OBJ/FreeCAD sem canal (sem layers — não contaminar geometria).

# Tarefa: rodada BFRD-01 — ajustes G08 + congelamento SPEC/CONTRACT v1.0 (Fase 3 placeholder)

Origem: revisão DeepSeek msgs 20/22/24 da conversa `ffee8217` ("se você recebeu, confirme"; canal depois atingiu rate-limit de modelo gratuito — msg 24 autoriza aplicar autonomamente).

- [x] G08 Ajuste 1 (`06b`): constante nomeada `CHANNEL_OBSTRUCTION_MIN_AREA_MM2 = 25` (~Ø5,6 mm; limiar de obstrução significativa, não de contato) substituindo o literal `25`.
- [x] G08 Ajuste 2 (`06b`): comentário de que `dia/2` é envelope conservador v1 do conjunto (cesto + ímã + bobina); roadmap v2 com dois cilindros apenas se houver evidência de falso positivo/negativo nos 1.063 drivers do catálogo.
- [x] G08 Ajuste 3 (`06b`+`07a`): clamp do ímã `[80, 220]` mm diagnosticável — fora da faixa emite `{level:'warning', code:'MAGNET_DEPTH_CLAMPED', original_mm, clamped_mm}` em `model.channelDiagnostics.magnetDepthWarnings`; relatório HTML §9 reflete o aviso nos 3 níveis declarando que a validação geométrica (G08) usou o envelope clampado. Origem documentada no código: estimativa heurística v1 de envelope (não norma/catálogo). Warning NÃO reprova o G08.
- [x] Guardian Suíte 41: asserções 41.11 (constante nomeada, warning sintético dia=500 → original 275 → clampado 220, relatório contém `MAGNET_DEPTH_CLAMPED`); contagem permanece 41/41.
- [x] Criar os 5 arquivos aprovados exatamente como propostos: `engineering/bfrd/BFRD-01-SPEC.md`, `engineering/bfrd/BFRD-01-CONTRACT.md`, `engineering/bfrd/BFRD-01-CHANGELOG.md`, `tools/bfrd-reference/README.md`, `tests/bfrd-reference.test.js` (placeholder com cabeçalho explícito: Fase 3 precede Fase 4; T3.1–T3.10 vivem neste arquivo, consumidos pela Fase 4 via `diagnostics.consistency_checks`).
- [x] Guardian chama `tests/bfrd-reference.test.js` como sub-suíte externa com linha própria, sem alterar o contador 41/41 (falha incrementa `failed`).
- [x] Revalidar: `node scripts/build.js --mirror`, `node scripts/build.js --check` → MATCH, `node tests/guardian.test.js` → 41/41 (+ linha BFRD-01 PASS), `node tests/bfrd-reference.test.js` → placeholder sem falhar (exit 0). Commit suite + espelho (só `index.html` no pro-x; WIP Python dele intocado) e reporte ao DeepSeek com saídas + diff resumido do G08 + achado Vas.

> **Achado pré-Fase 3 (não corrigir silenciosamente — SPEC v1.0 congelada):** conferência aritmética dos derivados: Qts 0,38009 ✓, Cms 0,187632 mm/N ✓, Rms 7,0686 ✓, BL 19,7599 ✓ (todos dentro de §4.1); porém `Vas` recalcula **28,9795 L** vs **28,985 L** da tabela §3.2 — divergência 5,5×10⁻³ L > tolerância ±1×10⁻³ L (§4.1). Decidir na Fase 3: corrigendum v1.0.1 (28,985 → 28,980) ou revisão de tolerância — nunca relaxar tolerância após o fato sem nova versão (regra da própria SPEC §4). Reportado ao DeepSeek nesta rodada. **Decisão DeepSeek (msg 26): corrigendum v1.0.1, tolerância intacta.**

# Tarefa: BFRD-01 Fase 3 — errata v1.0.1 + T3.1–T3.10 (msg 26 DeepSeek)

- [x] Errata: SPEC v1.0.1 — header `Versão: 1.0.1` (congelado 2026-12-12; errata §11 em 2026-12-12), `Vas` 28,985 → 28,980 L (ocorrência única confirmada por grep), nova §11 "Errata" com regra "em divergência, a fórmula prevalece"; `BFRD-01-CHANGELOG.md` entrada v1.0.1; CONTRACT v1.0 inalterado.
- [x] `tools/bfrd-reference/consistency.js`: módulo puro entregue (REF_*, TOL, derive*, runConsistency T3.1–T3.10), fonte única consumível pela Fase 4 via `diagnostics.consistency_checks`. Única correção de transcrição: literais inválidos `1e-6e-3`/`1e-3e-3` → `1e-9`/`1e-6` (valores idênticos, sintaxe válida).
- [x] `tests/bfrd-reference.test.js`: harness entregue (main + export, roda standalone c/ exit code; importado pelo Guardian sem executar).
- [x] Guardian: sub-suíte externa executa `main()` com captura de console — `[PASS] BFRD-01 (sub-suíte externa) Fase 3`, contador 41/41 preservado (falha → `failed++` + buffer).
- [x] `tools/bfrd-reference/README.md`: status Fase 3 implementada / Fase 4 pendente.
- [x] Revalidar: `node tests/bfrd-reference.test.js` → status=ok 10/10 exit 0; `node scripts/build.js --check` → MATCH; `node tests/guardian.test.js` → 41/41 + linha BFRD-01 PASS; commit suite + reporte ao DeepSeek (saídas brutas + errata + correção de sintaxe dos literais).

# Tarefa: BFRD-01 Fase 4 — solver de referência (msg 28 DeepSeek, lida 2026-12-12)

Origem: resposta DeepSeek msg 28 à msg 27 (Fase 3 verde). Auditoria de sincronização revalidada: suite limpa `c0f7cb2` 0/0 vs origin, paridade SHA-256 suite↔pro-x (`E98203…`/`E37894…`), `build --check` MATCH; WIP Python do pro-x (6 arquivos) intocado.

- [x] Nota 3 da msg 28: comentário §11 no T3.4 de `consistency.js` (expected arredondado vs actual pela fórmula; Δ=5e-7 m³ dentro de ±1e-6 m³; fórmula prevalece).
- [x] Confirmar caminho ao DeepSeek (Mensagem A: `io.js`+`solver.js`+`physics/free-air.js`; Mensagem B: demais topologias + `tests/bfrd-reference-solver.test.js`) e solicitar A seguida de B sem nova confirmação entre elas. (Enviado msg 29; resposta A = msg 30, 27.533 caracteres, FINISHED.)
- [x] Aplicar Mensagem A (`tools/bfrd-reference/io.js`, `solver.js`, `physics/free-air.js`): conferir sintaxe de literais antes de gravar (lição msg 26), `consistency.js` intocado exceto comentário T3.4. Correções OpenCode documentadas no código: (1) `deriveVas` em `deriveAll` recebia só `{Sd}` → NaN; corrigido para `{Fs, Mms, Sd}`. (2) `sha256Hex` entregue era FNV-1a de 64 bits rotulado sha256 → substituído por SHA-256 real via `crypto` (CONTRACT §10; Node core não fere independência de `src/`). Smoke: status ok, 10 checks, ressonância 30,075 Hz, |Ze|@30 Hz = 61,038 Ω (= Re + BL²/Rms = 5,8 + 55,24 — física confere; estimativa "30–40" da msg 30 estava errada), hash 64 hex determinístico, caminhos de erro `IO_DRIVER_ID`/`NOT_IMPLEMENTED` explícitos.
- [x] Aplicar Mensagem B (`physics/sealed.js`, `vented.js`, `bp4.js`, `bp6.js`, `planar-horn.js` + `tests/bfrd-reference-solver.test.js` + README "Fase 4 concluída"). Correção OpenCode documentada: `calcFb` do `vented` misturava inertância acústica com compliance mecânica (÷Sd²) → Fb=1,076 Hz; corrigido para Cab acústica Vb/(ρ0·c0²) → Fb=32,606 Hz (geometria de referência do harness). Estado real (msg 32): `free_air`+`sealed` fechadas; `vented`/`bp4`/`bp6`/`planar_horn` = esboços com `MODEL_INCOMPLETE` explícito — física completa é Fase 5, uma topologia por vez. Guardian ganhou sub-suíte externa "Fase 4 solver" (mesmo padrão da Fase 3, contador 41/41 preservado).
- [x] Revalidar: `node tests/bfrd-reference.test.js` 10/10, `node tests/bfrd-reference-solver.test.js` 9/9 (7 topologias + determinismo + sanidade sealed→∞ Δ@20Hz=-0,004 dB), `node scripts/build.js --check` MATCH (mirror sem diff de bundle), `node tests/guardian.test.js` 41/41 + sub-suítes BFRD-01 Fase 3 e Fase 4 solver PASS; commit suite (espelho sem commit — bundle inalterado, paridade SHA mantida; WIP Python do pro-x intocado) e reporte ao DeepSeek.
