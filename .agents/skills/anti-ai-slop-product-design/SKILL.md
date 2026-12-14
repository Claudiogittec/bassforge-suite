---
name: anti-ai-slop-product-design
description: Disciplina de copy técnica baseada em evidência, escopo computacional e coerência documental para BassForge SUITE (landing.html, UI, README e exportações). Para regras visuais/layout, veja cad-instrument-ui.
---

# Anti-AI-Slop Product Design (Copy Técnica & Evidência)

Use esta skill ao escrever ou revisar textos em `landing.html`, `src/sim/`, `src/db/`, `README.md`, `CHANGELOG.md` e relatórios exportados. Para estética visual, layout e canvas, siga `cad-instrument-ui`.

## 1. Copy Técnica Ancorada em Evidência
- **Proibido prometer mais do que a simulação mede.** Nunca usar: `fluxo laminar` (sem cálculo de Reynolds), `prontas para CNC` (sem revisão de ferramenta/escala), `Auto-Design PhD`, `Assistente Inteligente`, `revolucionário`, `sem esforço`, ou `calibrado` para presets com `manualTune: true` sem ensaio físico.
- **Todo claim exige unidade, condição e escopo:** separar explicitamente `F3 Caixa (sem DSP)` vs. `F3 Sistema (com DSP)`, informar `Xpk / Xmax (%)`, `Vel. Ar (m/s)` vs. teto adotado, e distinguir validação geométrica/computacional (`PGS 12/12`) de certificação experimental ou térmica.

## 2. Coerência Documental & Fonte Única
- Manter `version.json` (`version` e `notes`), `landing.html`, `README.md` e `01-presets-analysis.js` (`PRESETS`) sincronizados, respeitando os gates automáticos da Suite 33 do `guardian.test.js`.

## 3. Higiene de Prosa & Docs (Zero Tiques de IA)
- **Zero tiques de texto de IA:** evitar clichês binários repetitivos ("Não é X, é Y"), aberturas de chat vazadas ("Certamente", "Aqui está"), empilhamento de ressalvas, vocabulário inflado e excesso de travessões (`—`) em prosa de interface ou documentação.
- **Documentação objetiva:** frases curtas, diretas e verificáveis em `README.md`, `CHANGELOG.md` e `landing.html`, sem placeholders (`href="#"`, `Lorem ipsum`).
