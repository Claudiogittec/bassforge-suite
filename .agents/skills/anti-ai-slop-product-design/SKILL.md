---
name: anti-ai-slop-product-design
description: Regras de estética técnica de instrumento CAD/laboratório e copy técnica baseada em evidência para BassForge SUITE (UI, landing.html, README e exportações).
---

# Anti-AI-Slop Product Design (UI + Copy Técnica)

Use esta skill sempre que editar `landing.html`, `src/sim/template.html`, `src/sim/styles.css`, `src/db/`, `README.md` ou textos de relatório/exportação.

## 1. Estética de Instrumento Técnico (Zero Clichês SaaS/IA)
- **Identidade visual:** tratar a interface como instrumento de engenharia acústica e CAD (alto contraste, hierarquia numérica clara, tipografia técnica consistente com fallbacks offline reais).
- **Banido:** gradientes roxos/índigo decorativos, glassmorphism sem função, emojis decorativos na UI (`✅`, `⚠️`, `⚡`, etc.), e cards genéricos idênticos sem densidade informacional.
- **Badges de status em 3 níveis consistentes:**
  - Verde (`< 90%` do limite): folga operacional.
  - Âmbar (`90%–100%` do limite): margem reduzida / atenção explícita (ex.: `Ar no limite`).
  - Vermelho (`> 100%` do limite): violação física ou geométrica.

## 2. Copy Técnica Ancorada em Evidência
- **Proibido prometer mais do que a simulação mede.** Nunca usar: `fluxo laminar` (sem cálculo de Reynolds), `prontas para CNC` (sem revisão de ferramenta/escala), `Auto-Design PhD`, `Assistente Inteligente`, `revolucionário`, `sem esforço`, ou `calibrado` para presets com `manualTune: true` sem ensaio físico.
- **Todo claim exige unidade, condição e escopo:** separar explicitamente `F3 Caixa (sem DSP)` vs. `F3 Sistema (com DSP)`, informar `Xpk / Xmax (%)`, `Vel. Ar (m/s)` vs. teto adotado, e distinguir validação computacional/geométrica (`PGS 12/12`) de certificação experimental.
- **Zero duplicação silenciosa:** manter `version.json`, `landing.html`, `README.md` e `PRESETS` coerentes (validado pela Suite 33 do `guardian.test.js`).
