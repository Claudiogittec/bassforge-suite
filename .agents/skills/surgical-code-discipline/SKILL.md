---
name: surgical-code-discipline
description: Disciplina de código cirúrgica (escopo mínimo, zero boilerplate/abstrações especulativas e loop determinístico contra build + Guardian + QA ao vivo).
---

# Surgical Code Discipline

Inspirado nas práticas de engenharia de software para agentes (Boris Cherny / Anthropic, Peter Steinberger / OpenClaw, e disciplina cirúrgica de contexto).

## 1. Think Before Coding
- Explicite premissas e limites reais do código antes de editar.
- Se uma premissa estiver errada (ex.: formato bloqueado por paywall, limite de tamanho de módulo `107,520 B`, ou conflito com contrato do `guardian.test.js`), pare e reporte em vez de improvisar.

## 2. Simplicity First & Surgical Changes
- Escreva o **mínimo de código necessário** para resolver o problema real.
- **Zero abstrações especulativas:** não crie wrappers, flags ou camadas extras sem uso concreto.
- **Mudanças cirúrgicas:** toque apenas nos arquivos e linhas ligados à tarefa; não reformate nem adicione comentários óbvios que apenas repetem o código.
- Limpe variáveis ou imports que a sua própria edição tornou mortos, preservando código legado não relacionado.

## 3. Loop Determinístico & Ablation
- Toda entrega só termina após passar no placar objetivo:
  1. `node scripts/build.js` e `node scripts/build.js --check` (`MATCH`); `--mirror` é opcional (best-effort quando `../bassforge-pro-x/` existir)
  2. `node tests/guardian.test.js` (`42 passed, 0 failed` + `BFRD-01`)
  3. `node tests/cad-matrix.test.js` (`0` fatais quando houver mudança de CAD/física)
  4. QA ao vivo no navegador quando houver mudança de UI/DOM.
- **Ablation periódica:** mantenha instruções e regras enxutas; remova qualquer regra que não produza melhoria verificável.
