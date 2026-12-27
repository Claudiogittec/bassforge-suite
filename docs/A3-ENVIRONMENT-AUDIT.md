# A3 — Auditoria de Ambientes de Referência a 20 °C

**Data:** 2026-12-27
**Escopo:** auditoria documental (sem alteração de código, de `BFRD-01.json` ou do Golden Master).
**Decisão:** manter `GM-BFRD-01-v1` e `engineering/bfrd/BFRD-01.json` **congelados**; nenhuma unificação
atmosférica é feita no patch `v1.4.1`. Qualquer convergência futura exige uma nova baseline
identificada (novo id + novos hashes + registro no CHANGELOG), nunca uma edição silenciosa da
referência histórica.

---

## 1. Os três ambientes divergentes

Todos declaram `T = 20 °C` e `P0 = 101 325 Pa`, mas diferem em `c0` e `ρ0`:

| Ambiente | Onde vive | `ρ0` (kg/m³) | `c0` (m/s) | `ρ0·c0²` (Pa) | `Δ(ρc²)` vs `BF_ATMO_REF` | `K_SPL` (adimensional) | `10·log10(K_SPL)` (dB) | Δ SPL vs `BF_ATMO_REF` |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| **`BF_ATMO_REF`** | `src/sim/00-constants.js` (motor do app) | 1,205585 | 343,370064 | 142 142,1 | 0,000 % | 1,6471017e11 | 112,1672 | 0,0000 dB |
| **`GM-BFRD-01-v1` `REF_ENV`** | `tests/bfrd-golden-master.test.js` e fixtures `engineering/bfrd/reference-projects/*.json` | 1,204 | 343,37 | 141 955,2 | −0,132 % | 1,6449359e11 | 112,1615 | −0,0057 dB |
| **`BFRD-01.json.environment`** | `engineering/bfrd/BFRD-01.json` (consumido por `tools/bfrd-reference/*`) | 1,2041 | 343,2 | 141 826,4 | −0,222 % | 1,6442580e11 | 112,1597 | −0,0075 dB |

Convenções de origem:

- `BF_ATMO_REF`: convenção `calibrated_legacy_20C`, `p_atm_hpa = 1013,25`, `rd_dry = 287,058`.
  `speedOfSound(20)` = `20,0547605·√(293,15)` = `343,370064 m/s`; `airDensity(20)` = `1,205585 kg/m³`
  (`00-constants.js`). O modelo de ar seco ideal a `101 325 Pa` daria `ρ ≈ 1,2041 kg/m³`.
- `GM REF_ENV`: valores congelados nos 9 fixtures de `reference-projects/` (`BR-001`, `BP4-001`,
  `BP6-P-001`, `FREE-AIR-001`, `PLANAR-SEALED-001`, `PLANAR-SQ-001`, `PLANAR-TRI-001`,
  `SEALED-001`, `SEALED-002`), validados por `tests/bfrd-golden-master.test.js`. O teste usa esses
  valores para derivar `expected` e a sintonia dos dutos; mudá-los invalida todos os `expected_hash`.
- `BFRD-01.json`: ambiente do registro canônico do driver sintético (`P0 = 101 325 Pa`,
  `rho0 = 1,2041 kg/m³`, `c0 = 343,2 m/s`). `tools/bfrd-reference/consistency.js` deriva seu
  `REF_ENV` deste registro; `deriveBfrdVasL()` em `scripts/build.js` também usa `rho0·c0²`.

## 2. Onde cada ambiente é consumido hoje

| Consumidor | Ambiente efetivo | Observação |
|---|---|---|
| Simulador (`src/sim/*`, UI, solver, autofix CAD, metrologia) | `getProjectAtmosphere()` → `BF_ATMO_REF` em 20 °C | `A1`/`WP-12` passaram o autofix a usar `.c` do projeto; `WP-07` centralizou `K_SPL` em `splConstantFromRhoC(ρ, c)` |
| `src/db/app.js` (Banco de Drivers) | `BF_ATMO_REF` | fallback declarado de 20 °C |
| Solver de referência BFRD (`tools/bfrd-reference/*`) | `BFRD-01.json.environment` via `consistency.REF_ENV` | `solver.js` faz fallback para `REF_ENV` |
| Catálogo/preset `BFRD-01` (`scripts/build.js`) | `BFRD-01.json.environment` | `Vas` derivado com `ρ0·c0²` do registro |
| Golden Master `GM-BFRD-01-v1` (fixtures + `bfrd-golden-master.test.js`) | `REF_ENV` congelado (1,204 / 343,37) | protege hashes e fórmulas fechadas |

## 3. Impacto quantificado da divergência

- Em `ρc²` (grandeza que governa `Vas` e a sensibilidade acústica): `GM REF_ENV` é **−0,132 %** e
  `BFRD-01.json` é **−0,222 %** frente a `BF_ATMO_REF`.
- Em nível absoluto (`10·log10(K_SPL)`): **−0,0057 dB** (GM) e **−0,0075 dB** (BFRD-01) — abaixo
  de qualquer tolerância de engenharia, mas não nulo em `expected_hash`.
- Em `Vas` derivado do `BFRD-01` no catálogo: deslocamento proporcional a `ρc²` (**≈ −0,222 %**)
  frente ao mesmo cálculo com `BF_ATMO_REF`.

## 4. Decisão e critérios para uma futura unificação (WP-18)

1. **Agora (v1.4.1):** nenhuma alteração em `BFRD-01.json`, nos fixtures `reference-projects/`,
   em `REF_ENV` do Golden Master ou em `BF_ATMO_REF`. O Golden Master continua sendo a rede de
   segurança de regressão; ele não é re-baselinado para "fazer a diferença desaparecer".
2. **Decisão aprovada para `v2.0` (`WP-18`, 2026-12-27):** adotar o **Padrão Científico Global**
   (ISO 2533 / IEC 60268-5 / AES2 / NIST — ar seco padrão a `T0 = 20,0 °C = 293,15 K`,
   `P0 = 101 325 Pa`, `RH = 0%`, `R_d = 287,058 J/(kg·K)`, `γ = 1,400`, `ρ0 = 1,2041 kg/m³`,
   `c0 = √(γ·R_d·T_K) = 343,236 m/s`, alinhado à convenção `BFRD-01.json` `1,2041 / 343,2`, com
   extensão opcional `CIPM-2007` + Cramer 1993 para umidade/altitude). A migração ocorre na branch
   `release/v2.0` com publicação da nova baseline **`GM-BFRD-01-v2`** e novos `expected_hash` em
   todos os fixtures, atualização de `BFRD-01.json` (nova versão de registro), `deriveBfrdVasL()`
   e da documentação de rastreabilidade, com teste de antes/depois dos KPIs afetados.
3. **Regra:** um mesmo relatório nunca deve comparar números gerados com ambientes diferentes
   sem declarar qual `environmentModelId`/`environment` foi usado em cada curva.

## 5. Referências

- `docs/BF-MASTER.md` §7.1 (`BF-MST-009`) e §12 (preservação de baselines)
- `docs/SCIENCE-TRACEABILITY.md` (`EQ-ATM-03`, `EQ-ATM-04`, `EQ-MOT-03`)
- `docs/BF-PROT-SEALED.md` §2.2, `docs/BF-PROT-BASSREFLEX.md` §2.2, `docs/BF-PROT-BP4.md`,
  `docs/BF-PROT-DRIVER.md` (divergência atmosférica registrada)
- `src/sim/00-constants.js`, `engineering/bfrd/BFRD-01.json`, `tests/bfrd-golden-master.test.js`,
  `tools/bfrd-reference/consistency.js`, `scripts/build.js` (`deriveBfrdVasL`)
