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

# Tarefa: BFRD-01 preset na lista de referência + Fase 5 vented (msg 34 DeepSeek lida)

Origem: pedido do usuário (2026-12-12, sessão cortada 21:17) — "adicione o BFRD-01 na lista de drivers de referência e continue a msg 34 e aplicar a Fase 5 (vented completo, com comparação numérica contra o index.html em reference_points)". Msg 34 (6.121 chars, FINISHED) é **proposta** de escopo, não entrega de código: pede confirmação de A (matriz de estado em s=jω), B (perdas só radiação+Ql na 5.0, viscosa em 5.1), geometria (Vb=70 L, Ø100 mm, Lp=0,25 m, k=0,732 → Fb=32,606 Hz) e faixa (5–500 Hz log 300 pts; reference_points [10, 20, 30, 32.606, 40, 60, 80, 100, 200]). Auditoria prévia do `index.html`: bass-reflex atual = polinômio normalizado Small 1973 com perdas via `QL` (`03c-physics-solver.js`, a1/a2/a3), **sem** Rap viscoso separado no duto (Rap só nos circuitos BP/Planar via `Qp`, `03b`); logo a separação B proposta é a correta p/ isolar o efeito na comparação.

- [x] Preset BFRD-01 em `src/sim/01-presets-analysis.js` (Fs 30, Qms 4.0, Qes 0.42, Re 5.8, Sd 330 cm², Vas 28,98 L, Xmax 10, Pe 300, Le 0,8 mH, Znom 8 — SPEC v1.0.1 §2/§3; `type: bass-reflex`, Vb 70, Fb 32,606, `1×Ø100 mm` (3,937"), QL 7) + `<option value="bfrd01">` no optgroup "Drivers de Referência" (`template.html`). `manualTune` como no `jbl_opt_c` p/ não re-sintetizar a geometria de referência no load exato. **Correção OpenCode (extração Playwright):** o onchange do dropdown ia ao desvio `applyDbDriver({autoDesign:true})` de `loadPreset` e descartava type/Vb/Fb/dutos/QL do preset (BFRD-01 carregava sealed/11,8 L; jbl_opt_c idem) — guarda `&& !p.manualTune` em `02-drivers-bridge.js` fecha o caminho; demais presets inalterados.
- [x] Enviar confirmação msg35 + reporte ao DeepSeek (ffee8217): A sim; B sim — radiação+Ql na 5.0 (Ql default 7,0 CONTRACT §5.4; leak paralelo `Rleak=Ql/(ω_b·Cab)` — `1/(ω_b·Cab·Ql)` é o equivalente SÉRIE, forma do sealed.js), viscosa só 5.1 se a comparação exigir (não exigiu: Δmáx SPL 0,44 dB); geometria/faixa como propostas; Fb calculado prevalece. **Enviada 2026-12-12 via Playwright** (composer limpo, texto conferido na conversa); implementação 5.0 autônoma sob a msg34, revisão externa aguardada (próxima: bp4 se aprovada).
- [x] Comparação numérica no `index.html` (Playwright local via HTTP temporário, preset pelo dropdown, QL=7, HPF bypass): meta Fb=32,606 bass-reflex, inputs exatos (70/32,606/3,937/1×QL7) após a correção manualTune. Vs solver de referência em [10,20,30,32.606,40,60,80,100,200]: SPL alinhado@200 Δmáx **0,44 dB**, |Ze| Δmáx **0,63%** (picos index 22,91/42,91 Hz), excursão pico@2,83V Δmáx **4,6%**, vel. duto Δmáx **4,0%** (≤100 Hz), GD(Fb) index **35,762 ms** (ours 34,80).
- [x] `physics/vented.js` completo ordem 4 (autônomo sob msg34 A/B; sem entrega de código do DeepSeek até aqui — revisão externa pendente): matriz concentrada s=jω cone–caixa–duto, Rap(ω) radiação + Ql, Fb=32,6059 Hz analítico, x(Fb) mínimo local (0,317<0,664@27/0,451@38 mm RMS), duplo pico |Ze| 22,85/43,05 Hz c/ vale 10,59 Ω @Fb, SPL(Fb)≠nulo (+2,93 dB vs 200 Hz), GD(Fb)=34,8 ms finito, limites Sp→0→sealed (ΔSPL≤0,19 dB, Δ|Ze|≤8,9%) e Vb→∞→free_air (Δ≤0,04%/0,02 dB). Correções de derivação na implementação documentadas no cabeçalho do módulo: Rleak paralelo (não série) e sinal de p_b/U_port (antifase fora de Fb).
- [x] `tests/bfrd-reference-solver.test.js` estendido (analíticos + limites + tabela index.html embutida c/ tolerâncias declaradas SPL±1,0dB/|Ze|±3%/exc±8%/vel±10%/GD±15%) e README (vented fechada + convenção excursion RMS física vs legado). Guardian sub-suíte solver passa a esperar vented completo via `main()`.
- [x] Revalidado/commitado/reportado: `build --mirror/--check` MATCH, Guardian **41/41** + sub-suítes Fase 3/Fase 4 solver PASS, bfrd-reference 10/10, solver verde (vented completo). Commits com push: suite **`2aad10c`**, espelho pro-x **`4f7b20b`** (só `index.html`; WIP Python intocado). Reporte = msg35 acima.

# Tarefa: BFRD-01 Fase 5.1 — bp4 completo (autônoma; revisão DeepSeek da 5.0 pendente)

Origem: "continue" (2026-12-12) → LIVE_CONTEXT: ler resposta DeepSeek à msg35. **Leitura ao vivo via Playwright (conversa `ffee8217`): última mensagem = nossa msg35; sem resposta do DeepSeek até aqui.** Segue o precedente da 5.0 (autônoma sob proposta, revisão externa depois): bp4 com escopo espelhado na 5.0-B (radiação+Ql), geometria do CONTRACT §5.5/harness (`V_rear=40 L, V_front=20 L, Ø80×150 mm, k=0,732 → Fb≈60 Hz`), divergência sistemática vs app registrada (app BP usa `Rapf=ωb·Map/Qp`, `Qp=60` fixo ⇒ `Rap≈314 Pa·s/m³` @Fb vs radiação ≈79). Msg36 ao DeepSeek (nudge revisão 5.0 + aviso do escopo 5.1) enviada antes da implementação.

- [x] Extrair do `index.html` (Playwright, branch bp4 manual: driver BFRD-01 por campos, `isAutoTune=false` p/ fixar Fb=60, Vr40/Vf20/QL7/HPF=0/1×3,15") os valores BP4: SPL (G4), |Ze| (G11), excursão (G8), vel. duto frontal (G9), GD (G13) em [10,20,30,40,50,60,70,80,100,150,200] Hz (pico de banda do app: +5,051 dB @63,8 Hz; GD@60=13,748 ms).
- [x] `physics/bp4.js` completo ordem 4 acoplada em s=jω (cone–traseira selada–frontal dutada): `Zm=Rms+j(ωMms−1/ωCms)+Sd²(Zr+Zf)`; `Yr=1/Rleak_r+jωCab_r` (`Rleak_r=Ql/(ωcR·Cab_r)`, `ωcR=2π·Fs·√(1+Vas/Vr)` — convenção sealed do app); `Yf=1/Rleak_f+jωCab_f+1/Zap_f` (`Rleak_f=Ql/(ωb·Cab_f)`); exterior só pelo duto frontal (`Uout=p_f/Zap_f`, reutiliza `portMap`/`calcFb`/`portRadiationResistance` do vented.js); `excursion_m` RMS físico (convenção vented). Fb calc = 60,9427 Hz (prevalece sobre nominal 60).
- [x] Testes em `tests/bfrd-reference-solver.test.js` (sonda numérica prévia → tolerâncias medidas): Fb analítico, excursão mínimo @Fb, duplo pico |Ze| (32,28/74,81) c/ vale @Fb, SPL passa-faixa, limites `Vr→∞⇒vented(Vf)` (|Ze| Δ0,059%, exc Δ0,007%) e `Sp→0⇒sealed(Veq)` (pico 53,58 vs 53,44 Hz; |Ze| fora do pico Δ≤3,5%), tabela `index.html` (tol. declaradas: SPL±1,0 dB medido 0,50 / |Ze|±10% medido 7,3 / exc±12% medido 7,5 / vel±18% medido 10,9 / GD±15% medido 1,3); harness espera `bp4` completo. Divergência `Qp=60` do app registrada no módulo/README/teste (efeito pequeno: `Rap` série ≪ `jωMap`).
- [x] Revalidar: `build --mirror/--check` MATCH (sem tocar `src/` — bundle inalterado, espelho sem commit), Guardian **41/41** + sub-suítes Fase 3/Fase 4 solver + `bfrd-reference` 10/10 PASS; commit suite **`1758784`** com push (espelho pro-x sem commit — só `index.html` inalterado; WIP Python intocado) + reporte msg37 ao DeepSeek. Fora de escopo: bp6/planar seguem `MODEL_INCOMPLETE`; viscosa (`Qp`) só se revisão exigir.

# Tarefa: revisão DeepSeek msg38 (5.0 + 5.1 aprovadas) + Fase 5.0.1 `excursion_kind`

Origem: usuário pediu "recapitular e continuar"; leitura ao vivo da conversa `ffee8217` via Playwright revelou **duas respostas inéditas** (msg de revisão 5.0 com 7.175 chars e a revisão conjunta 5.0+5.1 com 7.698 chars). Veredito: **5.0 APROVADA**, **5.1 viscosa ARQUIVADA**, **5.1 bp4 APROVADA**, **5.0.1 `excursion_kind` PENDENTE (aplicar antes da bp6)**, **bp6_parallel primeiro**, e uma pergunta bloqueante: *o `index.html` na bp6_parallel irradia só pelo port frontal ou pelos dois?*

- [x] Auditoria do `03b-physics-bp-planar` para responder a pergunta: **BP6 Paralela irradia pelos DOIS ports** (`Uout = Upf + Upr`), com o port traseiro em **oposição de fase** (`Upr/Uc = −Zr·Ypr`, linhas 159–182). **BP6 Série irradia só pelo port frontal** (linha 155–157).
- [x] `tools/bfrd-reference/conventions.js` (novo): fonte única de `rms_displacement` / `velocity_amplitude_under_I` + `ALL`/`isKnown`, com o racional da não-comparabilidade documentado.
- [x] `io.buildResults` aceita `excursion_kind` opcional; `solver.solve` propaga `sim.results.excursion_kind`.
- [x] `physics/free-air.js` e `physics/sealed.js` → `velocity_amplitude_under_I`; `physics/vented.js` e `physics/bp4.js` → `rms_displacement`; campo repetido em **cada** `reference_points[*]`. Esboços (`bp6`, `planar_horn`) **não** declaram (omitir é correto).
- [x] Comentário cruzado obrigatório (pedido da revisão): `sealed.js` (leak SÉRIE como Rms adicional) ↔ `vented.js` (leak PARALELO `Rleak = Ql/(ωb·Cab_ac)`), com aviso explícito "NÃO UNIFORMIZAR" e o sintoma do bug (duplo pico de |Ze| desaparece).
- [x] README: seção 5.0.1 (tabela de convenções), diagnóstico **`AMORTECIMENTO_CONVENTION`** (limite Sp→0 da bp4 ≠ sealed.js é convenção, não física) e registro de que **bp4 é a menor folga do projeto em |Ze|** (7,3% vs tol 10%, folga 1,4× → Qp calibrável deixa de ser opcional se aproximar de 10%).
- [x] Suíte **42** no Guardian (pedido da revisão): `loadPreset({autoDesign:true})` produz geometria completa para os presets `manualTune` (bfrd01: bass-reflex/70 L/32,606 Hz/1×3,937"/QL7; jbl_opt_c: 85/48/3×3,937"/QL7) **e** presets sem `manualTune` (dayton/jbl/oversound) continuam no caminho Auto-Design com pack válido — regressão inversa da guarda.
- [x] Teste `excursion_kind` no harness do solver: 4 topologias fechadas declaram (results + reference_points, valor verificado por `isKnown`), esboço omite.
- [x] Revalidar: `bfrd-reference-solver` **failed=0**; `bfrd-reference` 10/10; Guardian **42/42** + sub-suítes PASS.
- [x] Responder ao DeepSeek (msg38) a pergunta da irradiação + aviso de escopo autônomo da 5.2.

# Tarefa: BFRD-01 Fase 5.2 — bp6_parallel (ordem do DeepSeek: paralela antes de série)

Origem: revisão msg38 — "Pode seguir com a 5.2 bp6_parallel". Escopo sugerido pela revisão: `Yr`/`Yf` ambos vented (paralelo com Cab + Zap), `Fb_rear`/`Fb_front` calculados prevalecem, radiação pelos **dois** ports (soma complexa com o traseiro em oposição), testes analíticos análogos + limites `Vr→∞⇒vented(Vf)`, `Vf→∞⇒vented(Vr)`, `Sp_r→0⇒bp4`, `Sp_f→0⇒bp4`, `reference_points [10,20,Fb_r,Fb_f,60,80,100,150,200,300,1000]`.

- [x] `physics/bp6.js` reescrito: `simulateBp6Parallel` completo (ordem 6 em s=jω, duas câmaras `Yx = 1/Rleak_x + jωCab_x + 1/Zap_x`, `Rleak_x = Ql/(ωb_x·Cab_x)`, `Zm = Rms + j(ωMms−1/ωCms) + Sd²(Zr+Zf)`, `U_out = U_pf + U_pr` com o traseiro em oposição, `x = |v|/ω` RMS, `air_velocity_rear_m_s` exposto, `resonances` com `port_fb_rear`/`port_fb_front`). `simulateBp6Series` continua esboço `MODEL_INCOMPLETE`.
- [x] Caso degenerado descoberto por sonda: câmaras+dutos idênticos ⇒ `U_pr = −U_pf` exatos ⇒ saída nula. Tratado com aviso `BP6_DEGENERATE_CANCELLATION` + piso de SPL (−600 dB) em vez de `-Inf`, preservando o contrato de curvas finitas. Testado.
- [x] Harness `tests/bfrd-reference-solver.test.js`: geometria bp6 assimétrica (Fb_r≈44,94 / Fb_f≈89,87 Hz), smoke `bp6_parallel` fechada, `excursion_kind` nas 5 topologias fechadas, Fb analítico independente, finitude, notch de excursão @Fb_r, multi-pico de |Ze|, passa-faixa, GD, picos de velocidade por duto, degenerado e limites.
- [x] Limites medidos: `Vr→∞` Δ|Ze|=0,16% Δx=0,06%; `Vf→∞` Δ|Ze|=0,22% Δx=0,06%; `Sp_r→0⇒bp4` **exato** (0,000%) com Ql=1e12; com Ql=7 só SPL (0,59 dB) e excursão (7,0%) são comparáveis — |Ze| diverge por `AMORTECIMENTO_CONVENTION` (âncora `ωb_r→0` vs `ωcR`), documentado no README.
- [x] README: seção 5.2 (modelo, radiação dupla, degenerado, limites, divergência de Qp a reavaliar na 5.2.1) e correção da nota do limite bp4 (SPL não converge ao vented porque o vented soma `U_cone`).
- [x] Revisão externa msg 39: **5.0.1 APROVADA**, **5.2 APROVADA**; pediu (a) `floor_db`/`reason` explícitos no aviso de degenerado + nota de leitura no README e (b) predicado exato "câmaras iguais E dutos iguais". Aplicado: aviso com `floor_db:-600` e `reason`, `samePort()` no módulo, README com "piso de representação, não valor físico", testes do degenerado e do caso Vr=Vf com dutos diferentes (não é degenerado).
- [x] Gate: `build --check` MATCH, `bfrd-reference` 10/10, Guardian **42/42**, `bfrd-reference-solver` failed=0. Commit `21f9740` pushado (+ ajustes da msg39).

# Tarefa: BFRD-01 Fase 5.2.1 — comparação numérica bp6_parallel vs index.html

Origem: revisão msg 39 (critérios definidos pelo DeepSeek). Medir TRÊS eixos separadamente, não a média:

- [x] Δ|Ze| global **e** separado perto de `Fb_r` e `Fb_f` (global **7,07%**, perto de `Fb_r` **7,07%** @22,85 Hz, perto de `Fb_f` **1,23%** — `Qp=60` afeta mais o lado traseiro/`Fb_r`).
- [x] ΔSPL na banda passante **e** nas duas bordas (`band_edges_3db`): banda `44–100 Hz` **0,271 dB** (alinhado @60 Hz); `band_edges_3db` Ref `[77,90, 101,77] Hz` vs App `[78,95, 101,55] Hz` (`ΔfL = -1,04 Hz`, `ΔfH = +0,22 Hz`).
- [x] Δvelocidade do duto **separadamente** para `port_rear` (**4,89%**) e `port_front` (**4,83%**), além de excursão (**5,11%**) e `GD(Fb_r)` (`20,42` vs `19,77 ms`, **3,28%**).
- [x] Critério de decisão da 5.3 (`Qp` calibrável): todos os 3 eixos ficaram abaixo das tolerâncias (`±10% |Ze|`, `±1,0 dB SPL`, `±15%` vel/duto) ⇒ registrado no `README.md` que `Qp=60` tem efeito abaixo da tolerância e **Fase 5.3 dispensada** sem relaxar tolerâncias.
- [x] `tests/bfrd-reference-solver.test.js` atualizado com constantes extraídas ao vivo do `index.html` + 9 checks da Fase 5.2.1.
- [x] **Decisão de produto (2026-12-13)**: `bp6_series` (`BP6-S-001`) removida completamente do BassForge (UI, motor físico, CAD/PGS, Guardian e solver BFRD-01).
- [x] **Fase 5.5 (`planar_horn`) CONCLUÍDA**: TMM/ABCD 1D completo em `tools/bfrd-reference/physics/planar-horn.js` (`square` vs `triangle`/Euclides, câmara traseira selada e ventilada, passividade, `Lt→0`, e comparação vs `index.html`: ΔSPL ≤ 0,43 dB, Δ|Ze| ≤ 2,83%, Δexc ≤ 4,49%, Δvel ≤ 4,29%). Todas as 6 topologias fechadas (zero `MODEL_INCOMPLETE`).
- [x] **Auditoria de Simulador (Lotes 0–3) CONCLUÍDA**: Preservação de `Pe` e cadeia `jωLe` em `Uc`, `Gab` em Planar Sealed, `passivityOk` (`Re(Z) >= 0`), preservação de GD negativo (`G13`) e folga de profundidade de dutos em Bandpass (`guardian.test.js` 42/42 + BFRD-01 PASS).
- [x] **Pré-Fase 9 (Consolidação BFRD-01) CONCLUÍDA**: 7 projetos canônicos em `engineering/bfrd/reference-projects/` (`SEALED-001`, `SEALED-002`, `BR-001`, `BP4-001`, `BP6-P-001`, `PLANAR-SQ-001`, `PLANAR-TRI-001`), gerador `tools/bfrd-reference/generate-report.js` e `comparison-report.json` validados no harness `bfrd-reference-solver.test.js`.
- Nota de longo prazo (msg 39): fase de harmonização de convenções antes da Fase 9 (sealed/bp4/bp6 com uma única convenção de amortecimento justificada); não corrigir retroativamente a bp4 validada.


# Tarefa: CONS-01 — consistência dos parâmetros recebidos pelo solver

Origem: auditoria forense do BFRD-01 (2026-12-12). Implementação em
`fix/cons-01-runtime-primary-validation`, PR #2.

- [x] `solver.solve()` extrai os nove primários de `input.driver.params`
  após `io.validateInput()` e os passa explicitamente a
  `consistency.runConsistency()` antes de `deriveAll()` e da simulação.
- [x] Adicionado o diagnóstico `BFRD-IDENTITY`: os nove valores SI devem
  corresponder exatamente ao BFRD-01 canônico v1.0.1. Inclui `Le` e `BL`,
  evitando que alterações nesses campos passem despercebidas.
- [x] T3.5 compara o `BL` recebido com o recalculado e mantém a comparação
  do valor calculado contra o BL canônico. T3.1–T3.10 mantêm sua sequência;
  a identidade é um gate adicional.
- [x] Testes negativos para alteração individual de cada um dos nove
  primários; o solver deve retornar `status=error`, `results=null` e não
  executar a topologia.
- [x] README e changelog atualizados. SPEC v1.0.1, CONTRACT v1.0,
  `physics/*`, `src/*` e Physics Core v3.0 preservados.
- [x] GitHub Actions Guardian: **42/42**, sub-suíte BFRD-01 Fase 3 PASS,
  sub-suíte Fase 4 solver PASS; `build --check` MATCH.
  Run: https://github.com/Claudiogittec/bassforge-suite/actions/runs/49038525439
- [ ] Revisão independente do PR #2 antes do merge.


## BFRD-01-CATALOG — integração do registro canônico (2026-12-13)

- [x] Definir registro único em `engineering/bfrd/BFRD-01.json` com primários SI, ambiente, metadados, proveniência e geometria do preset.
- [x] Consumir o registro no solver de referência, catálogo de fábrica e preset do simulador via build.
- [x] Preservar classificação `synthetic_reference` e metadados de domínio validado/pendente.
- [x] Preparar testes de contrato para conversões, unicidade, bundles e migração do localStorage.
- [x] Guardian remoto aprovado: build parity MATCH e 42 suítes + sub-suíte BFRD-01 sem falhas (run 49042778666).
- [ ] Revisão independente do módulo de integração pendente.

- [x] PR duplicado #3 (base main) encerrado; PR #4 mantém dependência explícita do CONS-01.


## Lote 3 — CAD Planar / Bass-Reflex / Tampo Superior F2 (2026-12-13)

- [x] **Planar Quadrada (`planar_sq`)**: `computeWoodlockFloors` garante `C4 >= flangeOD + 2*edgeMargin` (elimina `BAFFLE_BORDER_OVERFLOW` + `PLANAR_C4_FLANGE_TIGHT`) e `bfResolvePlanarAutoC4` resolve o C4 automático pela inversa de Helmholtz, mantendo `Lv_vent <= min(0,35*C_câmara, 300 mm)`. C4 manual nunca é tocado; física de `03b`/`03c` congelada.
- [x] **Bass-Reflex com duto régua**: substituído o loop de redução/reversão de `slotH` por resolução analítica em uma passada (`bfSlotHelmholtzCoefs` / `bfSlotAreaForLv` / `bfSlotLvCm`), com `Lv > 0` garantido ou aviso limpo quando inviável.
- [x] **Fallback Planar Selada endurecido**: agora só troca `vented → sealed` com fenda fisicamente impossível (`Lv_vent > C_chamber` **e** `V_disp > Vb`). A condição anterior (`Lv > C-40` **ou** `Lv > 2C`) alcançava geometria legal e zerava `G9` da Planar dutada (Guardian 25.4).
- [x] **Item 3 — paridade do Tampo Superior Reduzido [F2] (BP4)**: fonte única `acoustics.bpChambers.topPanel` (`qty`, `w`, `h`, `panels[{x,w}]`, `reduced`, `label`) calculada em `05c` e consumida por `06` (origem/largura do `P_TOP` + `topSplit`) e `07b` (gabarito DXF com largura/offset reais de cada painel e rótulo `TAMPO SUPERIOR REDUZIDO [F2=…]`). Antes o gabarito desenhava um retângulo de largura `F_ext` inteira.
- [x] **Guardian 20.3b** novo: trava BOM × PGS/3D × gabarito DXF no mesmo `F2`, com `F2 = F - slotW - t` e offset X idêntico.
- [x] Gate: `build --check` MATCH (mirror parity), Guardian **42/42**, `bfrd-reference` **11/11**, `bfrd-reference-solver` `failed=0`.


## Versionamento Robusto & Rastreabilidade (2026-12-15, v1.4.0)
- [x] **package.json + scripts/gate.js**: gate unificado (`npm test`) cobrindo build --check, version-info, suítes BFRD (Módulos 1–4), Guardian e CAD; `npm run test:bfrd` para recorte BFRD.
- [x] **scripts/version-info.js**: `verify` cruza version.json ↔ package.json ↔ CHANGELOG ↔ engineering/bfrd/VERSIONS.json ↔ artefatos e valida `--tag vX.Y.Z`; `show` expõe versão, build id, estágio BFRD e git SHA.
- [x] **scripts/build.js**: injeta `BF_BUILD_ID` determinístico e `BF_CONTRACT_STAGE` (v1.4) em index/drivers-db + metadados `<meta name="bf-*">`; BuildPack JSON registra `buildId`/`contractStage`.
- [x] **engineering/bfrd/VERSIONS.json**: manifesto base 1.0, adendos v1.1–v1.4, SPEC 1.0.1 e suítes dos módulos, validado contra CONTRACT.md e io.js.
- [x] **CI**: guardian.yml roda version-info + suítes BFRD; novo release.yml em tags v* valida tag==versão, roda gate completo, extrai notas do CHANGELOG e publica GitHub Release.
- [x] **tests/versioning.test.js** (9/9) e **docs/VERSIONING.md**; AGENTS.md/README atualizados; release v1.4.0 com CHANGELOG e HTMLs regenerados.
- [x] Gate completo: 13/13 PASS (build --check, version-info, 8 suítes BFRD/versioning, Guardian 42/42, CAD matrix 172/172).


## Fase 2 — Governança científica (plano em `docs/PHASE-2-PLAN.md`, 2026-12-16)

- [x] **Plano de execução**: `docs/PHASE-2-PLAN.md` com 16 work packages (WP-01…WP-16), DoD, critérios de aceite, sequenciamento por sprint (F2.0…F2.4) e matriz EQ → WP → teste → documento.
- [x] **Inventário medido**: `scripts/phase2-audit.js` + `npm run audit:phase2` (somente leitura; 26 módulos, 108 ocorrências, 3 promessas de segurança localizadas por arquivo:linha).
- [x] **F2.0/WP-01** promessas de segurança sem fonte removidas (`08-electrical-dsp.js` ampacidade/SOA; `01-presets-analysis.js` EPDR); `audit:phase2 --strict` exit 0 e etapa `labels-governance` incorporada ao gate (14/14).
- [x] **F2.0/WP-04** cabine/sala declarada heurística (`G5`/`G7`, KPI `F100`, tooltip `Cabine (m)`, dossiê). F2.0 concluída.
- [x] **F2.1** WP-06 unificar `c(T)` em `src/sim/00-constants.js` (19 sítios migrados) e WP-07 unificar `SPL_1W/1m` (forma exata, +0,233 dB documentado); gate `constants` novo, 15/15 PASS.
- [x] **F2.2/WP-11** Strouhal como indicador heurístico + `R_curv`: `03c` `portEndCurvatureRadius`/`rCurvM`/`rCurvVrM`, `01-presets-analysis` G9 sem afirmação física, telemetria/gráfico rotulados, `tests/strouhal.test.js` + etapa `strouhal` no gate (17/17 PASS). `R-17` segue pendente (2ª mão).
- [x] **F2.2/WP-12** `kEnd`/acoplamento de dutos: origem conferida em R-14 (`DUTOS.pdf`) — 0,732 = B (eq. 1.14–1.23), 0,850 = 8/(3π) (hipótese C), 1,343 = b empírico 1,34312 (eq. 1.86, C); `portEndCorrection` em `03a`; `dEndM`/`deltaLM` expostos (d individual no circular, `Deq` de área no slot, `Deq` de 1 triângulo); acoplamento mútuo desprezado por R-14 (eq. 1.58–1.70) e declarado; `tests/port-end-correction.test.js` + etapa `port-end-correction` no gate (18/18 PASS). Valores inalterados.
- [x] **F2.2/WP-08 trilha A** perdas `Qp`/`QtWaveguide` quantificadas: `tools/planar-sensitivity.js` (16 casos) + `docs/PLANAR-SENSITIVITY.md` + `tests/planar-sensitivity.test.js`; UI rotula "perda empírica". Gate `planar-sensitivity` novo, 16/16 PASS. Trilha B segue bloqueada por `R-112`.
- [x] **F2.4/WP-13** boca planar exata opt-in (`KB-05-EQ-005`): `planarRadiationImpedance` em `03b` (J1/Struve, série + assintótica) e espelho `planar-horn.js` (`geometry.planar_radiation`); UI `wlPlanarRadiation`; `beranek` permanece default. Desvio medido em `docs/PLANAR-RADIATION.md` (`tools/planar-radiation-deviation.js`, 8 casos: ref −1,29 dB @200 Hz, −1,89 dB @300 Hz; R −21,2% @ka=1, −35,5% @ka=2); `tests/planar-radiation.test.js` + etapa `planar-radiation` no gate (19/19 PASS). `R-27` segue 2ª mão; trocar o default exige decisão explícita.
- [x] **F2.3/WP-02 (ampacidade normativa `EQ-ELE-03`)**: reconciliado em `docs/SCIENCE-TRACEABILITY.md` no Lote 5 (`e7106e8`) com `computeNormativeAmpacityA` ancorado em **ABNT NBR 5410 Tabela 36 / IEC 60364-5-52** (verificado em `tests/forensic-lote5-v15.test.js`).
- [ ] **F2.3** WP-10 SOA/limiter (norma/datasheet), WP-09 `R-115`/`R-116`.
- [ ] **F2.4** WP-14 heurísticas `EQ-MET-05`/`EQ-MEC-05`, WP-15 fontes primárias `R-01…R-45`.
- [ ] **Bloqueios externos**: `R-112` (Munjal), `R-115`, `R-116`, `R-103`/`R-123` e tabela normativa de ampacidade - alternativas registradas no Anexo B do plano.

## Auditoria de Render 2D/3D & Execução (2026-12-20)

- [x] **Aba Verificação (`populateAuditTable`)**: substituída tabela estática hardcoded por `computeAuditRows()` ao vivo (casos-base Oversound BR e Alumapro Selada via `analyzeTransferAlignment`/`computePortGeometry`), com diferença real e status Conforme/Divergente por tolerância. Valores atualizados: F3 42,90 Hz, Lv 30,94 cm, Vduto 11,82 L, Vtotal 150,82 L, ar 15,40 m/s, Fc 46,51 Hz, FGMax 63,62 Hz, FXMax 34,01 Hz.
- [x] **WebGL (`06c`)**: listeners `webglcontextlost`/`webglcontextrestored` em `bfBindWebglContextEvents`, fallback 2D automático na perda, cache de falha (`_bfWebglFailed`) sem retry por frame, logs de diagnóstico em falha de shader/link e `deleteShader`/`deleteProgram` sem vazamento.
- [x] **Canvas (`06`)**: `initWoodlockCanvas` valida contexto 2D e arredonda bitmap HiDPI.
- [x] **Guardian Suíte 43** (43/43 PASS, README atualizado) + gate completo 19/19 PASS; commit `bfcba17` sincronizado com `origin/main`. _(histórico de época: em 2026-12-27 o gate tem 39/39 etapas e o HEAD é `5ad6679` — ver bloco abaixo.)_

## Varredura Sincronizada da Equipe + Correções A1/WP-07 (2026-12-27)

> Estado verificado no HEAD `5ad6679` (`main == origin/main`), v1.4.0: antes das correções abaixo o buildId era `6e5ced215287`; pós-correções `09c19a4ac73f`. `node scripts/build.js --check` MATCH, `node scripts/version-info.js verify` OK, `node scripts/gate.js` **39/39 PASS**, `node tests/guardian.test.js` **43/43 PASS** + 4 sub-suítes BFRD-01.

- [x] **Varredura read-only de 6 membros** (explore, fast-lite, ops-flash, vision-flash, pro-architect, general) consolidada; achados arbitrados: gate real 39/39 (não 40), Guardian 43/43, `document.write` de `07a:471` é HTML interno do build-pack (BAIXA), `fast-lite-report.md` acidental movido para `%TEMP%\opencode`.
- [x] **A1 — autofix CAD alinhado à atmosfera (WP-12)**: `05a-cad-floors-autofix.js` removeu `c = 339,8` e `kEnd` hardcoded; `bfSlotHelmholtzCoefs` usa `getProjectAtmosphere().c` (m/s), `bfSlotAreaForLv`/`bfSlotLvCm` aceitam `c` opcional, todo `kEnd` vem de `portEndCorrection()`; `bfResolvePlanarAutoC4` passa `cVal`. Regressão nova em `tests/port-end-correction.test.js` §8 (paridade 05a × 03a, `c(T)`, literais banidos).
- [x] **WP-07 (fechamento)**: `K_SPL` inline substituído por `splConstantFromRhoC()` em `02-drivers-bridge.js` e `08b-zma-metrology.js` (2 sítios).
- [x] **Contrato de sliders (AGENTS.md §3.2)**: harmonizado com a Suíte 3 do Guardian — sliders apenas em `vbRange`, `vrRange`, `fbVrRange`, `fbRange` (BP6 VR/FbVR são contrato testado; não remover).
- [x] **Governança ressincronizada**: `AGENTS.md` (27 módulos = 20 + 7 topologias), `README.md` (4 sub-suítes BFRD-01), `docs/PHASE-2-PLAN.md` (status 2026-12-27 + §6 fechamento A1), `implementation_plan.md`, `CHANGELOG.md` (bloco `[Não lançado]` com Etapas 0–7 BF-PROT + correções de hoje). Homologações `BF-PROT-*` v1.0: Etapa 0 `BF-MASTER`, Etapa 1 `WORKFLOW-01`, Etapa 2 DRIVER, Etapa 3 SEALED, Etapa 4 BASSREFLEX, Etapa 5 BP4/BP6/PLANAR/FREEAIR, Etapa 6 ALIGNMENT, Etapa 7 GRAPHS (commits `bb120c8`…`5ad6679`).
- [x] **Gate pós-correções**: `node scripts/build.js` + `npm test` → **39/39 PASS**; `git status` limpo exceto `landing-v2.html` (untracked).
- [ ] **Pendências mantidas (atualizado em 2026-12-27 após a cascata)**: WP-02/09/10/15 (F2.3/F2.4), `R-17`/`R-27` (2ª mão), `R-112/115/116/103/123` (bloqueios externos), contrato-alvo v1.5 não implementado, `WP-17` (A5 — dedupe `04-charts`) e `WP-18` (A3 — unificação ambiental com nova baseline) abertos como WPs.

## Cascata de Resolução Pós-Varredura (2026-12-27)

> Estado final verificado: `main == origin/main` em `1b8158e` (+ commit documental desta cascata), v1.4.1, build `e6fcea1754ec`, gate **39/39 PASS**, Guardian **43/43**.

- [x] **v1.4.1 (patch)**: `CHANGELOG.md` promovido (`[1.4.1] — 2026-12-27`), `version.json`/`package.json` → `1.4.1`, build regenerado (`e6fcea1754ec`), gate 39/39, commit `faa106c`, tag anotada `v1.4.1`; workflow **BassForge Release** concluído com sucesso e GitHub Release `v1.4.1` publicado (2026-12-27).
- [x] **A3 (ambientes 20 °C)**: auditado em `docs/A3-ENVIRONMENT-AUDIT.md` sem tocar `BFRD-01.json`, fixtures ou `GM-BFRD-01-v1`; decisão de congelar GM v1; `WP-18` criado em `docs/PHASE-2-PLAN.md` para unificação futura com nova baseline (`GM-BFRD-01-v2`).
- [x] **A5 (deduplicação `04-charts`)**: `WP-17` (`WP-CHARTS-CONSOLIDATION`, P2) criado em `docs/PHASE-2-PLAN.md` com inventário, implementação autoritativa e testes de equivalência; não implementado no patch.
- [x] **landing-v2.html**: `origin/landing/solution-first-refresh` já existia como branch independente (4 commits, topo `731163f`, `landing.html` de 152 KB); `main` mantém `landing-v2.html` (89 KB) local e ignorado, sem promoção. `bassforge-lote1.patch` e `lp2-*.png` na pasta pai preservados sem alteração (patch é diff de HTML gerado v1.4.0).
- [x] **Dependabot (merge individual após CI verde)**: PR #7 `actions/checkout@4→7` (`85154af`), PR #8 `actions/setup-node@4→7` (`ad6be2b`), PR #10 `github/codeql-action@3→4` (`1b8158e`) — todos com Guardian/CodeQL/cad-matrix/Analyze concluídos `success` antes do squash merge; `main` local fast-forward para `1b8158e`.
- [ ] **Próximo foco (atualizado em 2026-12-27 após `v1.5.0`)**: encerramento formal da release `v1.5.0` (tag assinada + docs), QA visual/mobile ao vivo (`BF-SLP-010`), `WP-17` (A5) e roadmap `v2.0` (`docs/V2-ROADMAP.md`).

## Fechamento do Ciclo v1.5.0 (2026-12-27)

> Estado: `main == origin/main` em `d5c6f38`, `v1.5.0`, build `de81d66f09e0`, BFRD `v1.4`, gate **`45/45 PASS`**, Guardian **`43/43 PASS`**, CI **`success`**.

- [x] **11 protocolos de governança congelados** (`docs/BF-MASTER.md` a `docs/BF-PROT-GRAPHS.md`, até `5ad6679`).
- [x] **Lote 0 (`2be348c`)**: validação fail-closed (`FIS-02`), `driverKey`/proveniência `DRV-A..E`, `saveExtractedTsToDb`, `projectStateRev`, `forensic-lote0-v15` (`22/22 PASS`).
- [x] **Lote 1 (`f1dba93`)**: barreira dura `Xpk <= Xmax`, `computeOptimalHpfHz` tri-state, Gate do Estágio 7 (`G01–G12`), listeners `change` para `bumpProjectStateRev`, `forensic-lote1-v15` (`9/9 PASS`).
- [x] **Lote 2 (`a7ce9a3`)**: fronteira de Pareto estrita, `lerpLog` (`ln f`), raio individual `dEndM * 0.5` (`BR-CRIT-03`), `v_rms` em `autoSizeBandPassPorts`, limpeza de HPF/LPF em `selectTopology`, `qScaleBp6`, `forensic-lote2-v15` (`7/7 PASS`).
- [x] **Lote 3 (`b8969b7`)**: `bp6_series` bloqueado em `applyProjectData`, remoção de `P_PORT_SERIES`, validação `airVelVr` em `05b`, metadados `referencePowerMode`/`radiationSpace`/`radiationModel`/`FREE_AIR_ISOLATION`, `forensic-lote3-v15` (`5/5 PASS`).
- [x] **Lote 4 (`6c9469f`)**: `BF-PROT-GRAPHS` (`GRF-T01..T16`), `expandedLogY: false`, `CHART_REGISTRY` `dB-SPL` + `referenceKind`, `buildExportSidecarManifest`, `buildCurveDescriptor`, `evaluateRefACompatibility`, `compareSeriesOnCommonGrid`, `dpr = 1` no PNG, `forensic-lote4-v15` (`16/16 PASS`).
- [x] **Lote 5 (`e7106e8`)**: `EQ-ELE-03` (ABNT NBR 5410 Tabela 36 / IEC 60364-5-52) reconciliado em `docs/SCIENCE-TRACEABILITY.md`, `forensic-lote5-v15` (`6/6 PASS`).
- [x] **Bump `v1.5.0` (`d5c6f38`)**: `version.json`, `package.json`, `CHANGELOG.md`, `sw.js` (`bassforge-pwa-v1.5.0`), `index.html`, `drivers-db.html`, `landing.html`; correção da linha 1 de `tests/forensic-lote5-v15.test.js`.
- [x] **Higiene de documentação (`README.md` / `task.md`)**: contadores sincronizados (`45/45` etapas no gate, `WP-02` concluído).
- [x] **Tag & GitHub Release `v1.5.0`**: tag anotada assinada em `a2ff309`, workflow `BassForge Release` (`52120742651`) + `Guardian` + `CodeQL` + `Pages` todos `success`, release publicado com `index.html`, `drivers-db.html` e `landing.html`.
- [x] **QA visual & mobile ao vivo (`BF-SLP-010` + Simulador + Banco)**: 9/9 cenários (`1440×900`, `768×1024`, `390×844`) **PASS**, zero erros de console, Fase G1 / F6 / CAD / busca / navegação por setas validados; corrigidos overflows horizontais no `<header>` de `landing.html` (tablet `+4px`, mobile `+32px`) e `index.html` (mobile `+64px`) (`03f0718`).
- [x] **`WP-17` (A5 — `WP-CHARTS-CONSOLIDATION`)**: literal `0.732` em `src/sim/04-charts-canvas.js` substituído por `portEndCorrection('round')`; confirmado que `_evalZLe` e polinômio Small (1973) já estavam delegados ao Physics Core (`03c` intacto em `107437 B`); novo teste `tests/wp17-charts-consolidation.test.js` (`6/6 PASS`) integrado ao `scripts/gate.js` (**46 etapas**).
- [x] **Roadmap `v2.0`**: criado [`docs/V2-ROADMAP.md`](./docs/V2-ROADMAP.md) consolidando `PAR-FOR-001/002/004/005/006`, `FA-CRIT-01/02`, `WP-18` e protocolo `GM-BFRD-01-v2`.
- [x] **Decisões de abertura `v2.0` & higienização final (`main`)**:
  - `landing-v2.html` apagado e removido do `.gitignore`; `landing.html` confirmada como oficial.
  - Resíduos mortos de `bp6_series`/`bp6Mode`/`P_PORT_SERIES` removidos de `tools/export_tree_01_08.js`, `tools/export_buildpacks_json.js`, `tools/freecad_live_build.py`, `tools/freecad_live_build.FCMacro` e `tools/pgs_to_freecad.py` (mantidos os bloqueios defensivos fail-closed em `01-presets-analysis.js`, `tools/bfrd-reference/io.js` e testes, agora cobrindo também `tools/` FreeCAD em `L3-BP6-02`).
  - Ambiente canônico `WP-18` aprovado como **Padrão Científico Global** (ISO 2533 / IEC / NIST ar seco a `20 °C`, `101 325 Pa`, `RH = 0%`, `ρ0 = 1,2041 kg/m³`, `c0 = √(γ·R_d·T_K) = 343,237 m/s` + extensão opcional `CIPM-2007`/Cramer) para execução no Lote A da branch `release/v2.0` (`GM-BFRD-01-v2`), mantendo `GM-BFRD-01-v1` congelado em `v1.5.x`.
  - Termo `"Environment PRO"` higienizado em `src/sim/00-constants.js` e `docs/A3-ENVIRONMENT-AUDIT.md`.

## Branch `release/v2.0` — Lote A (2026-12-27)

> `main` permanece congelada na linha `v1.5.0` (`8d0a5d3`). Na branch `release/v2.0`:

- [x] **A1 — Split `03c-physics-solver.js` (`6e770c8`)**: extraído `generateSimulationData` para `src/sim/03d-physics-curves.js` (`03c = 69.959 B`, `03d = 37.476 B`), gate `46/46 PASS`.
- [x] **A2 — `WP-18` Padrão Científico Global ISO 2533 @ 20 °C (`4bcfb80`)**: unificados `rho0 = 1,204085 kg/m³` e `c0 = 343,236761 m/s` (`BFRD-01 Vas = 28,985382 L`) em `00-constants.js`, `src/db/app.js`, `BFRD-01.json`, `consistency.js` e 9 fixtures `reference-projects/`; corrigido bug matemático real em `f3SecondOrder` (`-b → +b`, `SEALED-002`: `35,78 → 57,98 Hz`, erro `0,00e+0%`), gate `46/46 PASS`.
- [x] **A3 — `PAR-FOR-005` & `PAR-FOR-006` (perda paralela `QL` em selada)**: admitância paralela ancorada em `Fc` em `sealed.js` / `free-air.js` e `03d-physics-curves.js` (paridade App × Satélite `5,38e-14%` em `QL = 7`); `comparison-report.json` regenerado (`7 projetos, passivity_ok`), provas analíticas sem perdas (`computeAuditRows` e Guardian S36) explicitadas com `QL: 1e9`, gate `46/46 PASS`.
- [x] **B1 — `PAR-FOR-001` / `FA-CRIT-01` ($Z_{Le}(j\omega)$ na corrente motriz)**: aplicado `evalInductanceTransfer` em `src/sim/03d-physics-curves.js` (`bass-reflex`, `sealed`, `free-air`) e `Z_Le` em `analyzeTransferAlignment` (`03c-physics-solver.js`) + preview Wizard F6 (`09-shell-wizard.js`, `hpf` alinhado à barreira `Xmax`). Paridade App × Satélite @ `1 kHz` c/ `Le = 0,8 mH`: `free-air` / `sealed` / `vented` **`ΔG4 = -0,0000 dB`**, **`ΔXpk = 0,0050%`**.
- [x] **B2 — `PAR-FOR-002` (correção de extremidade `k·D` unificada)**: `vented.js` (`portMap`, usado por `bp4`/`bp6`/planar cilíndrico), `bfrd-golden-master.test.js` (`helmholtzCircular`), `bfrd-reference-solver.test.js` e fixtures `BR-001`, `BP4-001`, `BP6-P-001` atualizados (`expected_hash` preservados, erro máx `0,00e+0%`).
- [x] **B3 — `FA-CRIT-02` (`spl_rel_db` desacoplado de `1000 Hz`)**: criado `splRefPassband2Pi` em `tools/bfrd-reference/quantities.js` e aplicado nos 5 solvers satélites (`free-air`, `vented`, `bp4`, `bp6`, `planar-horn`); `BP4-001 @ 60 Hz = +4,9814 dB` (sem o artefato `+55,9 dB`), `@ 1000 Hz = -50,9701 dB`; `comparison-report.json` regenerado (`7 projetos, all_passivity_ok=true`), gate **`46/46 PASS`**.
- [x] **C1 — `PAR-FOR-004` (Planar Horn flare ABCD + `Z0_mouth`)**: segmentação ABCD (`M = 16`) para `conical`/`exponential` e `Z0_mouth = ρ0·c0 / mouth` em `tools/bfrd-reference/physics/planar-horn.js`; mantido `'beranek'` default (`'exact'` opt-in). Teste `7.1` em `tests/bfrd-module4-bandpass-planar.test.js` (`9/9 PASS`).
- [x] **C2 — `GM-BFRD-01-v2` + bump `v2.0.0`**: `BFRD-01-CONTRACT.md` (Adendo v2.0), `VERSIONS.json` (`v2.0`, módulo 5), 9 fixtures promovidas para `GM-BFRD-01-v2`, `version.json`/`package.json`/`sw.js`/`CHANGELOG.md` em `2.0.0`, `version-info verify --tag v2.0.0` OK e gate **`46/46 PASS`**.
- [x] **Pós-teste prático**: merge `release/v2.0 → main` e tag assinada `v2.0.0` concluídos.

## Evolução Pós-v2.0.0 (2026-12-28 a 2027-01-02)

- [x] **Catálogo & Datasheets**: +7 drivers oficiais (`1.070` comerciais + `BFRD-01` = `1.071`), DVC `N+N` (`2+2`, `4+4`, `8+8`) no cadastro, tabela, PDF A4 e acoplamento multi-driver (`Z`/`EPDR`/`f_couple`), bloqueio de drivers `INCONSISTENTE (> 10%)`.
- [x] **Assembly Engine & CAD 50/50**: 50 moldes provados em FreeCAD 1.1.4, protocolos `BF-CAD-PROT`, Planar Euclides acoplado ao TMM + slider `Pico λ/4 (Hz)`, `slotHVr` independente em BP6, acabamento MDF/PU Preto com Raio-X desligado por padrão.
- [x] **Otimização & UX**: `05d-port-solver.js` (*Smart Port Solver* priorizando diâmetros comerciais), `03e-enclosure-optimizer.js` (otimizador físico multi-variável com metas opcionais `FL`/`FH`/`F3`/`Vol. Máx` e preservação de duto), 10 exemplos curados do catálogo, destaque `-3 dB` em `#1 Normalized Amplitude` para `BP4`/`BP6`, PWA ETag/offline (`PWA-UPD-01..05`).
- [x] **Higiene Modular & Documental (2027-01-02)**: extração de `src/sim/06e-cad-views-2d-3d.js` (`53,9 KB`) a partir de `src/sim/06-cad-pgs-3d.js` (`50,7 KB`), normalização de indentação em `src/sim/template.html` (`100,4 KB`, `7 KB` abaixo do teto `105 KB`) e alinhamento de `AGENTS.md`, `README.md`, `engineering/ARCHITECTURE.md`, `engineering/bfrd/GOLDEN_MASTER.md` e `CHANGELOG.md`.
- [ ] **Próximas frentes (aguardando direção do usuário)**: investigação de faixa útil em topologias não-Band-Pass, calibração futura de `MAGNET_DEPTH_MAX_MM` (`21"`), medições experimentais REW e `09_TRAVAMENTOS_ESTRUTURAIS_BRACING` (explicitamente adiado pelo usuário).
