---
name: adversarial-review-loop
description: Loop de revisão crítica independente (baseada em git diff, contratos e saída real dos testes, ranqueada por severidade e sem bajulação).
---

# Adversarial Review Loop

Use esta skill após implementar mudanças relevantes e antes de declarar uma release pronta (ou ao acionar revisão cruzada com outro agente/modelo).

## 1. Separação entre Geração e Revisão
- A revisão deve partir de **evidências objetivas**, nunca da intenção de quem escreveu:
  1. `git diff` real das alterações;
  2. Contratos e invariantes afetados (`tests/guardian.test.js`, limites físicos/CAD);
  3. Saída exata dos comandos de build/teste e métricas observadas no navegador.

## 2. Classificação Obrigatória por Severidade
Reporte achados apenas com evidência direta, ordenados por impacto:
- **Bloqueador:** quebra build, falha no `guardian.test.js`, erro JS em runtime, violação física/CAD fatal ou regressão silenciosa.
- **Crítico:** vazamento de estado, discrepância entre UI ao vivo e solver, ou claim técnico falso.
- **Importante:** inconsistência de margem/alerta, duplicação de dados com risco de drift, ou falta de teste para o caminho alterado.
- **Sugestão:** simplificação cirúrgica opcional.

## 3. Zero Bajulação
- Se um critério falhou ou faltou evidência (ex.: `Xpk` não medido, versão desatualizada em `notes`), aponte diretamente **NO-GO** ou **AJUSTAR** com o valor/arquivo exato a corrigir.

## 4. Modo Diagnóstico (Somente-Leitura)
- Ao revisar prosa, documentação ou texto autoral do usuário, listar primeiro `arquivo:linha`, trecho problemático e motivo **sem reescrever automaticamente** até aprovação explícita.
