# BFRD-01 — Changelog

## CONS-01 — 2026-12-13 — validação dos primários recebidos (implementação)

- `solver.solve()` agora extrai os nove valores SI de `input.driver.params`
  e os passa explicitamente a `consistency.runConsistency()`; a validação
  ocorre antes de `deriveAll()` e da simulação.
- Adicionado o gate diagnóstico `BFRD-IDENTITY`, fora da sequência congelada
  T3.1–T3.10, que exige igualdade exata dos nove primários com o BFRD-01
  canônico v1.0.1. Isso também protege `Le`, que não participa dos derivados
  T3 existentes.
- T3.5 agora compara o `BL` recebido com o `BL` recalculado e mantém a
  verificação do valor derivado contra a referência canônica.
- Nenhuma fórmula acústica, topologia, SPEC v1.0.1, CONTRACT v1.0 ou
  Physics Core v3.0 foi alterado. O gate identifica BFRD-01 como referência
  fixa; não habilita drivers arbitrários nesta versão.
- Testes negativos adicionados para cada um dos nove primários e para a
  rejeição pelo solver antes da simulação.


## v1.0.1 — 2026-12-12 — ERRATA (SPEC)

- `BFRD-01-SPEC.md` §3.2: `Vas` 28,985 L → 28,980 L (erro de arredondamento
  da tabela v1.0; recalculado 28,9795 L). Tolerância §4.1 mantida intacta —
  corrigendum, não relaxamento.
- Nova regra (SPEC §11): derivados de §3.2 são arredondamentos de 4
  algarismos significativos; em divergência, a fórmula prevalece.
- `BFRD-01-CONTRACT.md` v1.0 inalterado (não referencia o valor de `Vas`).

## v1.0 — 2026-12-12 — CONGELADO

- BFRD-01-SPEC v1.0 congelada.
- BFRD-01-CONTRACT v1.0 congelada.
- Parâmetros primários definidos (Fs, Re, Qes, Qms, Mms, Sd, Xmax, Le, BL).
- 8 Ω e 300 W RMS registrados como metadados provisórios, fora do solver.
- Tolerâncias de consistência e de validação definidas.
- Testes T3.1–T3.10 especificados.
- 7 topologias cobertas no contrato: free_air, sealed, vented, bp4,
  bp6_parallel, a variante BP6 Série (então prevista; descontinuada e
  removida na v1.1.0) e planar_horn.
- Fora do escopo v1.0: térmico, não linear, Xmax_mech, potência de pico,
  múltiplos drivers, Room/Cabin Gain, filtros, EPDR/SOA, WoodLock.


## 2026-12-13 — Registro canônico integrado (BFRD-01-CATALOG)

- Criado `engineering/bfrd/BFRD-01.json` como fonte única dos nove primários SI, ambiente, metadados, proveniência e geometria do preset de referência.
- `tools/bfrd-reference/consistency.js` agora lê primários e ambiente diretamente do registro canônico.
- `scripts/build.js` projeta o registro para o catálogo de fábrica (ID 1064) e gera o preset do simulador por conversões SI explícitas.
- O catálogo distingue a origem `synthetic_reference` de datasheets e medições; a migração de localStorage incorpora o novo registro sem apagar drivers do usuário.
- Testes de contrato cobrem identidade, conversões, Vas derivado, unicidade, bundles e migração do catálogo.
- SPEC v1.0.1, CONTRACT v1.0 e Physics Core v3.0 permanecem inalterados.
