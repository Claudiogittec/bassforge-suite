# Roadmap Estrutural BassForge SUITE `v2.0`

**Status:** Decisões arquiteturais aprovadas (`WP-18` Padrão Científico Global; `landing-v2.html` e resíduos `bp6_series` removidos — baselines `v1.x` permanecem congeladas em `main`)
**Data:** 2026-12-27
**Base:** `v1.5.0` (commit `03f0718`, gate `46/46 PASS`, `GM-BFRD-01-v1` congelado)

> Este documento consolida os itens estruturais reservados para `v2.0` nos 11 protocolos congelados (`docs/BF-MASTER.md` a `docs/BF-PROT-GRAPHS.md`) e na auditoria [`docs/A3-ENVIRONMENT-AUDIT.md`](./A3-ENVIRONMENT-AUDIT.md). Nenhuma baseline `v1.x` (`GM-BFRD-01-v1`, Módulos 1–4, `BFRD-01.json`) é alterada aqui.

---

## 1. Matriz Executiva de Itens `v2.0`

| ID | Origem | Arquivos Impactados | Escopo Técnico | Desvio / Evidência Medida (`v1.5.0`) | Impacto em Baseline |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`PAR-FOR-001`** | `BF-MASTER §12`, `BF-PROT-BASSREFLEX`, `BF-PROT-FREEAIR` | `src/sim/03c-physics-solver.js`, `src/sim/03b-physics-bp-planar.js` | Incluir $Z_{Le}(j\omega)$ na corrente motriz de `free-air`, `sealed` e `bass-reflex` no motor principal (exigirá particionar `03c`, hoje com `107437 B / 107520 B`). | Com `Le = 0,8 mH` @ `1000 Hz`: `-2,1039 dB` / `-21,512% X` (BR) e `-2,1040 dB` / `-21,513% X` (Free-Air). | Quebra paridade `GM-BFRD-01-v1` → exige **`GM-BFRD-01-v2`** |
| **`PAR-FOR-002`** | `BF-MASTER §12`, `BF-PROT-BASSREFLEX`, `BF-PROT-BP4` | `tools/bfrd-reference/physics/vented.js`, `bp4.js`, `src/sim/03a-auto-design-ports.js` | Unificar correção de extremidade entre `k·D` (app `03a`) e `k·√Sp_each` (`0,8862·k·D` nos satélites). | Em `BR-001` (`D=100 mm`): `ΔL = 0,833 cm`, `ΔFb = +1,139%` (`+0,34 Hz`). Em `BP4-001` (`D=80 mm`): `ΔL = 0,666 cm`, `ΔFb = +1,637%` (`+0,98 Hz`). | Exige **`GM-BFRD-01-v2`** |
| **`PAR-FOR-004`** | `BF-MASTER §12`, `BF-PROT-PLANAR` | `tools/bfrd-reference/physics/planar-horn.js`, `src/sim/03b-physics-bp-planar.js` | Segmentação ABCD para `flare_type` (`conical`/`exponential`), harmonização de `Z_mouth` (avaliar promover Bessel/Struve de `WP-13` a default) e `f_qw`. | Boca planar exata vs Beranek já medida em `docs/PLANAR-RADIATION.md`: `-1,29 dB` @ `200 Hz`, `-1,89 dB` @ `300 Hz`. | Exige **`GM-BFRD-01-v2`** |
| **`PAR-FOR-005`** | `BF-MASTER §12`, `BF-PROT-SEALED` | `src/sim/03c-physics-solver.js` | Adicionar ramo paralelo de perda `QL` na caixa selada no motor principal (hoje `QL = 7` é ignorado em `sealed`). | Diferença em torno de `Fc` para drivers de alto `Qts` / caixas compactas com `QL` finito. | Exige **`GM-BFRD-01-v2`** |
| **`PAR-FOR-006`** | `BF-MASTER §12`, `BF-PROT-SEALED` | `tools/bfrd-reference/physics/sealed.js` | Migrar a perda `QL` em `sealed.js` de resistência série ancorada em `Fs` para admitância paralela ancorada em `Fc`. | Harmoniza convenção `AMORTECIMENTO_CONVENTION` com `vented.js` e `bp4.js`. | Exige **`GM-BFRD-01-v2`** |
| **`FA-CRIT-01`** | `BF-PROT-FREEAIR §3` | `src/sim/03c-physics-solver.js` | Caso específico de `PAR-FOR-001` para o ramo `free-air` (`G4`, `G6`, `G8`, `G1`). | `-2,1040 dB` / `-21,513% X` @ `1000 Hz` com `Le = 0,8 mH`. | Agrupado com `PAR-FOR-001` |
| **`FA-CRIT-02`** | `BF-PROT-FREEAIR §3`, `BF-PROT-BP4` | `tools/bfrd-reference/physics/free-air.js`, `bp4.js` | Remover acoplamento de `spl_rel_db` em `fRef = 1000 Hz` (usar referência na banda passante ou `fRef` explícito por topologia). | Em `BP4-001` (`Fb = 60 Hz`), `fRef = 1000 Hz` gera `+53,83 dB` (`Le=0`) / `+55,95 dB` (`Le=0,8 mH`). | Exige **`GM-BFRD-01-v2`** |
| **`WP-18`** | `docs/A3-ENVIRONMENT-AUDIT.md`, `PHASE-2-PLAN.md` | `src/sim/00-constants.js`, `engineering/bfrd/BFRD-01.json`, `tests/bfrd-golden-master.test.js` | Unificar os três ambientes a `20 °C` (`BF_ATMO_REF`: `1,205585 / 343,370064`; `GM REF_ENV`: `1,204 / 343,37`; `BFRD-01.json`: `1,2041 / 343,2`). | `ρc²`: `−0,132%` (GM) e `−0,222%` (`BFRD-01`); `SPL_1W/1m`: `−0,0057 dB` e `−0,0075 dB`. | Exige **`GM-BFRD-01-v2`** + novos `sha256` |

---

## 2. Pré-requisito Arquitetural (Teto de 105 KB)

- `src/sim/03c-physics-solver.js` está em **`107.437 B`** (folga de apenas **`83 B`** abaixo do teto `107.520 B` da Suíte 32 do Guardian).
- Antes de implementar `PAR-FOR-001` e `PAR-FOR-005`, fatiar `03c-physics-solver.js` em um módulo auxiliar (ex.: `03d-physics-sealed-br.js`) mantendo a ordem determinística de concatenação em `scripts/build.js` e atualizando a contagem de módulos em `AGENTS.md`.

---

## 3. Protocolo de Transição para `GM-BFRD-01-v2`

1. **Congelar a linha `v1.x`:** manter `engineering/bfrd/reference-projects/` e `GM-BFRD-01-v1` intactos na tag `v1.5.x` (não sobrescrever hashes históricos).
2. **Ambiente canônico aprovado (`WP-18` — Padrão Científico Global):** ar seco padrão internacional (ISO 2533 / IEC 60268-5 / AES2 / NIST) a `T0 = 20,0 °C` (`293,15 K`), `P0 = 101 325 Pa` (`1013,25 hPa`), `RH = 0%`, `R_d = 287,058 J/(kg·K)`, `γ = 1,400`:
   - `ρ0(T, P) = P / (R_d · T_K)` → **`1,2041 kg/m³`** (`1,204085 kg/m³`) @ `20 °C`, `101 325 Pa`.
   - `c0(T) = √(γ · R_d · T_K)` → **`343,237 m/s`** (`343,236761 m/s`; convenção `BFRD-01.json`: `343,2 m/s`, desvio `≈ 0,011%`).
   - Extensão opcional para umidade relativa (`RH`) e altitude/pressão (`P`): **CIPM-2007** (`ρ`) + **Cramer 1993** (`c`), colapsando para o ar seco padrão em `RH = 0%`.
   - *Congelamento:* `GM-BFRD-01-v1` (`1,204 / 343,37`) e `BF_ATMO_REF` (`1,205585 / 343,370064`) permanecem congelados em `main` (`v1.5.x`); a migração efetiva ocorre no Lote A da branch `release/v2.0` com publicação de `GM-BFRD-01-v2`.
3. **Executar em branch dedicada `release/v2.0`:**
   - Lote A: particionar `03c` + `WP-18` (ambiente único) + `PAR-FOR-005/006`.
   - Lote B: `PAR-FOR-001` (`FA-CRIT-01`) + `PAR-FOR-002` + `FA-CRIT-02`.
   - Lote C: `PAR-FOR-004` (planar flare / boca exata).
4. **Regenerar e auditar hashes:** publicar `GM-BFRD-01-v2` com manifesto `VERSIONS.json` bumped para `2.0`, tabela de deltas `v1 → v2` por fixture e validação independente via `tools/bfrd-reference/generate-report.js`.
5. **Pendências científicas paralelas (`docs/PHASE-2-PLAN.md`):** `WP-09` (`R-115`/`R-116`), `WP-10` (SOA/limiter com datasheet), `WP-14` (`EQ-MET-05`/`EQ-MEC-05`), `WP-15` (fontes primárias `R-01..R-45`), além dos bloqueios externos `R-112`, `R-103`, `R-123`.

---

## 4. Decisão Consolidada: Landing Page & Remoção de Resíduos `bp6_series`

- **Landing Page oficial (`landing.html`):** confirmada como página única oficial do BassForge SUITE (`62.361 B`, 100% PASS na Suíte 33 do Guardian e 3/3 viewports no QA responsivo `1440`/`768`/`390`). O arquivo experimental local **`landing-v2.html`** foi **apagado** e sua entrada removida de `.gitignore`. A branch remota `origin/landing/solution-first-refresh` (`731163f`) permanece apenas como histórico remoto fora de `main`.
- **Remoção final de resíduos `bp6_series`:** removidos os casos mortos `05_bp6s_*` e referências obsoletas a `bp6Mode` nos scripts auxiliares `tools/export_tree_01_08.js` e `tools/export_buildpacks_json.js`, bem como os blocos mortos `P_PORT_SERIES` em `tools/freecad_live_build.py`, `tools/freecad_live_build.FCMacro` e `tools/pgs_to_freecad.py`. Permanecem ativos **exclusivamente** os bloqueios defensivos fail-closed (`src/sim/01-presets-analysis.js`, `tools/bfrd-reference/io.js`, `tests/bfrd-golden-master.test.js`, `tests/forensic-lote3-v15.test.js` e `tests/guardian.test.js`) que rejeitam JSONs legados e impedem qualquer regressão.
