# BF-PROT-ALIGNMENT — Protocolo Oficial de Síntese, Alinhamento e Proteção HPF

- **Documento:** `BF-PROT-ALIGNMENT`
- **Estado:** `Homologado — Etapa 6 (BF-PROT-ALIGNMENT) concluída em 2026-12-26 (Draft 0.4 aprovado por GPT + DeepSeek e congelado como v1.0; base auditada c31221f)`
- **Autoridades superiores:**
  - `BF-MASTER v1.0` ([docs/BF-MASTER.md](./BF-MASTER.md), homologado no commit `70d189a`)
  - `BF-ENGINEERING-WORKFLOW-01` ([docs/BF-ENGINEERING-WORKFLOW-01.md](./BF-ENGINEERING-WORKFLOW-01.md), homologado no commit `bb120c8`)
  - `BF-PROT-DRIVER v1.0` ([docs/BF-PROT-DRIVER.md](./BF-PROT-DRIVER.md), homologado no commit `7527ac1`)
  - `BF-PROT-SEALED v1.0` ([docs/BF-PROT-SEALED.md](./BF-PROT-SEALED.md), homologado no commit `3f8c9cb`)
  - `BF-PROT-BASSREFLEX v1.0` ([docs/BF-PROT-BASSREFLEX.md](./BF-PROT-BASSREFLEX.md), homologado no commit `07e2d43`)
  - `BF-PROT-BP4 v1.0` ([docs/BF-PROT-BP4.md](./BF-PROT-BP4.md), homologado no commit `404f1c2`)
  - `BF-PROT-BP6 v1.0` ([docs/BF-PROT-BP6.md](./BF-PROT-BP6.md), homologado no commit `e458087`)
  - `BF-PROT-PLANAR v1.0` ([docs/BF-PROT-PLANAR.md](./BF-PROT-PLANAR.md), homologado no commit `ecf8afb`)
  - `BF-PROT-FREEAIR v1.0` ([docs/BF-PROT-FREEAIR.md](./BF-PROT-FREEAIR.md), homologado no commit `a284b3e`)
- **Commit base de código auditado:** `c31221f` (`main`, BassForge SUITE `v1.4.0`; `landing-v2.html` untracked)
- **Evidência do gate em `c31221f`:** `39/39 PASS` (`node scripts/gate.js`), incluindo `forensic-auto-design`, `forensic-wizard-f6`, `guardian` (S24) e `cad-matrix`

---

## 1. Objetivo, Escopo e Cobertura de Topologias (6 Topologias)

Este protocolo governa os contratos de **Adequação do Driver**, **Síntese de Alinhamento (Estágio 3)**, **Fronteira de Pareto**, **Dimensionamento Preliminar de Dutos**, **Otimização do HPF Mínimo e Proteção Integral (Estágio 5)**, **Paridade entre Auto-Design (`03a`), Assistente F6 (`09`) e Helpers BP/Planar (`03b`)**, e **Classificação de Alinhamentos (`03c`)** no **BassForge SUITE**. Trata-se da **Etapa 6 (`BF-MASTER §14.2`)**, aberta após a homologação de todos os solvers de topologia (Etapas 2–5).

1. **Separação estrita entre Heurística de Adequação e Síntese Formal:**
   - Rótulos baseados em `EBP = Fs/Qes`, `Qts` e diâmetro nominal (`dia`) pertencem à **Classe C (orientação auxiliar)**; nunca funcionam como eliminadores duros no Passo A nem impedem simulação explícita do usuário (`BF-MASTER §6`, `BF-MST-007`).
2. **Cobertura completa das 6 topologias e variantes (`BF-ENGINEERING-WORKFLOW-01 §3`, `BF-WF-013`):**
   - `sealed`: topologia sem duto. `Fb_Hz = null`, `portVelocityMargin_ref_pct = null`.
   - `bass-reflex`: 1 canal/duto (ou feixe equivalente), com `portVelocityMargin_ref_pct`.
   - `bp4`: 1 duto frontal (`Fb_Hz`), câmara traseira selada (`Vr_L`, `fcR`). Margem de velocidade sobre o duto frontal.
   - `bp6`: **exclusivamente `BP6 Paralela`** (2 dutos independentes: frontal `Fb_Hz` e traseiro `FbVr_Hz`; margem de velocidade pelo pior caso entre ambos). **`BP6 Série` permanece bloqueada.**
   - `planar` (`square` | `triangle` | `round`, submodo traseiro `sealed` | `vented`): o modelo TMM/ABCD 1D atual (`03b:221–818`) **não possui representação racional coprima nem cotas analíticas `L_y` / `L_τ`**. Por isso, sob `BF-ENGINEERING-WORKFLOW-01 §3`, candidatos `planar` **não podem receber `FEASIBLE`**, **não podem entrar em uma fronteira de Pareto aprovada** e permanecem **`UNVERIFIED`** (`EXTREMUM_UNVERIFIED`) sem autorização automática de fabricação. É proibido substituir extremos contínuos por máximos amostrados.
   - `free-air`: **não participa** da síntese de alinhamento nem de Pareto no Estágio 3. Opera em modo `'free_air_passthrough'` (`Vb_L = null`, `Fb_Hz = null`, `portVelocityMargin_ref_pct = null`); limites `Xpk <= Xmax` e `Pe` são avaliados nos Estágios 4–5.
3. **Separação das três dimensões ortogonais (`BF-WF-001`):**
   - **Viabilidade Física / Operacional:** `'FEASIBLE' | 'INFEASIBLE' | 'UNVERIFIED'`. Nenhum override pode promover `'INFEASIBLE'` ou `'UNVERIFIED'` a `'FEASIBLE'`.
   - **Aprovação de Fabricação / Operação:** `'APPROVED_FOR_BUILD' | 'REJECTED_FOR_BUILD'`.
   - **Autorização de Exportação:** `'BLOCKED' | 'EXPORTED_APPROVED' | 'DIAGNOSTIC_EXCEPTION_NOT_FOR_BUILD'`.

---

## 2. Inventário Forense do Motor `v1.4` (`c31221f`)

### 2.1 Pontos de entrada auditados
- **`src/sim/03a-auto-design-ports.js`:**
  - `computeTopologySuitability()` (`L4–40`): rótulos `'ideal' | 'ok' | 'avoid'` via limiares fixos de `EBP`, `Qts` e `dia`.
  - `chooseBestTopologyForDriver()` (`L49–58`): árvore condicional fixa (`sealed` / `planar` / `bp6` / `bp4` / `bass-reflex`).
  - `synthesizeOptimalEnclosure()` (`L60–224`): sementes fechadas por topologia (`free-air` `L79–81`, `sealed`/`planar sealed` `L83–94`, `bp4` `L96–117`, `bp6` `L119–152`, `bass-reflex`/`planar vented` Keele/Bullock `QB3` `15·Qts^2.87·Vas` + blend `B4` + varredura `i = 0..16` de `Fb` `L154–223`).
  - `autoSizeBassReflexPort()` (`L226–368`): seleção de duto (`round`/`flared`, `slot`/`slot_wall`, `triangle`) com upgrade automático `round -> flared -> slot_wall`.
  - `computeOptimalHpfHz()` (`L370–436`): busca linear de `1 Hz` até `fHiSearch` com alvo `subCeiling` (`0,92·Xmax` ou `0,88·xPassPeak`), clamp `hLin > 1e-4`.
  - `runAutoDesignForCurrentState()` (`L438–599`): pipeline `synthesizeOptimalEnclosure` → Etapa 2.5 (`vScales = [1.0, 0.92, 0.84]`, `fScales = [1.0, 1.06, 1.12, 1.18, 1.24]`) → `autoSizeBassReflexPort`/`autoSizeBandPassPorts` → `computeOptimalHpfHz` → telemetria `peLimitMech` → `autofixWoodlockGeometry` → `db_sealed_fallback`.
  - `autoSizeBandPassPorts()` (`L605–751`): dimensionamento de dutos BP4/BP6 usando `bpMetrics.maxUpf`/`maxUpr`.
  - `selectTopology()` (`L753–833`): troca de topologia, `sanitizeTopologyState(topo)`, síntese automática quando `isAutoTune === true`.
  - `onPortTypeChange()` (`L870–886`) e `computePortGeometry()` (`L904–975`): `velWarn = c·0,05`, `velLimit = flared ? max(24.0, c·0,07) : c·0,07`.
- **`src/sim/09-shell-wizard.js`:**
  - `computeWizardPlan()` (`L276–524`): 6 objetivos (`optimum`, `lowbass`, `attack`, `trio`, `subext`, `spl`), override de topologia, chamada a `synthesizeOptimalEnclosure`, dimensionamento de dutos com `calcPortVel` e estimativa própria de `hpf`.
  - `applyWizardRecommendation()` (`L560–628`): aplica valores ao DOM, limpa `autoDesignExactFb`/`autoDesignVbRef`, chama `setTuningMode(false)` (ou `recalculate()`), recalcula `computeOptimalHpfHz` e executa `autofixWoodlockGeometry`.
- **`src/sim/03b-physics-bp-planar.js`:**
  - `solvePlanarTargetPeakG()` (`L657–741`) e `applyPlanarTargetPeak()` (`L743–803`): busca de `recuoG` em `[80, 600] mm` minimizando `|fPeak - targetHz|`.
  - `onPlanarGeomChange()` (`L805–814`): redimensionamento de duto `round` em Planar usando `17.0` literal.
  - `onBpAlignPresetChange()` (`L818–834`) e `applyBandPassSynthesis()` (`L836–917`): presets `bp4Presets` (`butterworth`, `bessel`, `extended`, `chebyshev_mild`, `chebyshev_spl`) e `bp6` (`bp6_ext`, `bp6_spl`, `bp6_flat`).
- **`src/sim/03c-physics-solver.js`:**
  - `analyzeTransferAlignment()` (`L1–226`): varredura `N = 320` em `[10, 2000] Hz` para `bass-reflex`, `bp4`/`bp6` e `planar`. Sem ramo `sealed` ou `free-air`.
  - `recalculate()` (`L366–1216`): fórmulas empíricas `optimalFb = Fs·α^0,31` (`L630`) e `optimalF3 = Fs·α^0,44` (`L631`); classificação textual `alignName` (`L691–714` BR/Planar, `L745–757` BP4, `L790` BP6, `L954` Free-Air, `L974` Planar selada, `L983–998` Selada). Não existem tabelas numéricas normalizadas de Thiele/Dickason em `03c`.

### 2.2 Catálogo de Defeitos Reais (`ALN-CRIT-01..09`, base `c31221f`)

| ID | Localização exata (`c31221f`) | Defeito comprovado | Severidade | Alvo |
|---|---|---|---|---|
| **`ALN-CRIT-01`** | `03a:190–200`, `03a:509–515` | **Função de custo escalar única com pesos fixos** em `synthesizeOptimalEnclosure` (`overPeak²·40 + |pk-0.30|·1.2 + (f3/Fs)·1.8`, etc.) e Etapa 2.5 (`over·45 + ripplePen + f3Pen + devPen`), sem fronteira de Pareto. | P1 | `v1.5` |
| **`ALN-CRIT-02`** | `03a:513`, `03a:60–152`, `09:276–490` | **`Xpk > Xmax` compensável:** na Etapa 2.5 de `bass-reflex`/`planar vented`, excesso de excursão é tratado como penalidade ponderada (`over * 45.0`), podendo ser compensado por ganho de `F3`/ripple. Em `sealed`, `bp4`, `bp6` e Wizard F6 (`computeWizardPlan`), não há barreira eliminatória de `Xpk <= Xmax`. | P0 | `v1.5` |
| **`ALN-CRIT-03`** | `03a:191`, `03a:510` | **`planar (vented)` otimizada como `bass-reflex`:** `synthesizeOptimalEnclosure` e Etapa 2.5 chamam `analyzeTransferAlignment({ boxType: 'bass-reflex', ... })` para `planar` dutada em vez do modelo TMM (`03b`), sem marcar `UNVERIFIED`. | P1 | `v1.5` |
| **`ALN-CRIT-04`** | `03c:1–226`, `09:341–344` | **`analyzeTransferAlignment` incompleto e linear:** (a) não possui ramo `'sealed'` (retorna `f3Exact: 0`, fazendo `09:341–344` cair para `f3Est = fc`); (b) usa interpolação **linear** em frequência para `f3Exact`, `fL` e `fH` em vez de log-linear (`ln f`); (c) varre apenas `N = 320` pontos sem cota de erro. | P1 | `v1.5` |
| **`ALN-CRIT-05`** | `03a:370–436`, `03a:561`, `09:582–583` | **`computeOptimalHpfHz` sem tri-state nem proteção integral:** (a) retorna `needed: false` silenciosamente quando faltam curvas/`Xmax <= 0` (em vez de `UNVERIFIED`); (b) quando nenhum `fTry <= fHiSearch` atende `subCeiling`, retorna `fHiSearch` com `xSubPeak: subCeiling` fictício; (c) omite tupla operacional de 14 campos; (d) ancora `bp4` em `Fb` em vez de `fcR` (sobrescrevendo `0.68·fcR` do F6 em `09:583`); (e) ignora `sealed` (`03a:561`, `09:582`); (f) ignora `Pe`, `Z_min_amp`, `EPDR` e `G9`. | P0 | `v1.5` |
| **`ALN-CRIT-06`** | `03a:625–627`, `03b:197`, `03a:878`, `03b:811`, `03a:910` | **Inconsistências de velocidade e unidades no dimensionamento de dutos:** (a) `autoSizeBandPassPorts` usa `bpMetrics.maxUpf`/`maxUpr` (derivados de `Pg_pk` em `03b:197`, pico `+41,4%` acima de `v_rms`) contra limiares `v_rms` (`0,05·c`/`0,07·c`); (b) literais `17.0` m/s em `onPortTypeChange` (`03a:878`) e `onPlanarGeomChange` (`03b:811`) ignoram `c(T)`; (c) `computePortGeometry` (`03a:910`) impõe `Math.max(24.0, 0.07·c)` para `flared` independentemente da configuração do usuário. | P1 | `v1.5` |
| **`ALN-CRIT-07`** | `03a:4–58`, `09:306–312`, `03b:840–917` | **4 pontos de entrada divergentes:** `computeTopologySuitability`, `chooseBestTopologyForDriver`, `computeWizardPlan` (`bp6`/`planar` usam limiares `EBP`/`Qts` diferentes de `03a`) e `applyBandPassSynthesis` (`bp6` não escala `Vr`/`Vf` por `Qts`, ao contrário de `03a:123–124`) não compartilham núcleo único. | P2 | `v1.5` |
| **`ALN-CRIT-08`** | `03a:753–833`, `09:578–587` | **Estado obsoleto ao trocar topologia / divergência F6:** `selectTopology` não limpa HPF/LPF obsoletos ao mudar de topologia (`enableHpfIfNeeded: false` em `03a:801`). `applyWizardRecommendation` sobrescreve `p.hpf` da prévia sem paridade com `bp4` (`fcR`) ou `sealed` (e `WIZ-002` tolera até `3,0 m/s` entre prévia e simulação). | P1 | `v1.5` |
| **`ALN-CRIT-09`** | `03a`, `09`, `03b` | **Sem `projectStateRev` nem rastreabilidade de decisão:** não incrementa `alignmentRev`/`protectionRev`, não separa as 3 dimensões ortogonais (`FEASIBLE`/`APPROVED_FOR_BUILD`/`exportAuthorization`) e não persiste o motivo de eliminação de candidatos nem o plano de alinhamento auditável. | P1 | `v1.5` |

---

## 3. Contrato Alvo `v1.5` — Síntese, Pareto e Proteção HPF

O contrato abaixo reproduz e operacionaliza integralmente `BF-ENGINEERING-WORKFLOW-01 §3` para o motor de alinhamento (`Estágio 3`) e proteção HPF (`Estágio 5`), sem alterar equações físicas congeladas.

### 3.1 Validação de Entradas por Autoridade, Etapa e Aplicabilidade (`BF-ALN-RV-001`)
As entradas numéricas são validadas em **três categorias distintas** (sem misturar validade do registro T/S, síntese acústica e proteção operacional):
1. **Validade intrínseca do registro do driver (`driverSpec`, `BF-PROT-DRIVER §4.2`):** `Fs`, `Qes`, `Qms`, `Qts`, `Vas`, `Re`, `Sd` e `nDrivers` devem satisfazer `Number.isFinite(value)` (rejeitando `+Infinity`, `-Infinity`, `NaN`, `null` e tipos inválidos com `INVALID_METRIC` / `UNVERIFIED`). A ausência de `Xmax` ou `Pe` **não invalida** automaticamente o registro T/S intrínseco.
2. **Entradas necessárias para a síntese e avaliação de referência (Estágio 3):** `tempC` e os parâmetros de caixa/duto aplicáveis à topologia.
   - **Aplicabilidade de `QL` por topologia:** `QL` (`Number.isFinite`, `> 0`) é aplicável apenas em topologias com câmara acústica fechada/dutada (`sealed` quando modelada com perda, `bass-reflex`, `bp4`, `bp6` paralela e `planar`). Em `free-air`, `QL` **não se aplica** (`null`).
   - **Separação de `Xmax` entre Estágio 3 e Estágios 4–5 (`BF-ALN-RV-006`):** `Xmax` é exigido em **duas verificações distintas**, sem invalidar o registro T/S intrínseco quando ausente:
     - *Estágio 3 (excursão de referência):* certifica `Xpk_sinusoidal_sweep <= Xmax` sob a condição nominal de referência em `B_exc,ref`. Sem `Xmax` finito e positivo, o candidato **não pode ser certificado** no Estágio 3 e retorna **`UNVERIFIED`** (`EXCURSION_LIMIT_UNVERIFIED`).
     - *Estágios 4–5 (proteção operacional):* certifica `Xpk <= Xmax` pós-filtro sob a condição real de operação em `B_exc,op` (com HPF/LPF/LT ativos). Sem `Xmax` finito e positivo, a proteção retorna **`UNVERIFIED`**.
   - Campos não aplicáveis (`N/A`) devem ser explicitamente `null` (ex.: `Fb_Hz`, `portArea_cm2`, `portLen_cm`, `portVelocityMargin_ref_pct` em `sealed`, `planar (sealed)` e `free-air`; `Vr_L`, `FbVr_Hz` fora de `bp4`/`bp6`; `QL` em `free-air`). Nunca substituir `null` por sentinel numérico (`0` ou `Fs`).
3. **Entradas necessárias para barreiras operacionais adicionais (Estágios 4–5):** `Pe` (além de parâmetros de amplificador/cabo quando aplicáveis). A ausência de `Pe` **não bloqueia** a síntese acústica que não depende desse dado (deixando apenas o limite térmico/potência como **`UNVERIFIED`** nos Estágios 4–5).

### 3.2 Separação de Restrições por Disponibilidade no Pipeline
- **Intrínsecas (Estágio 3):** avaliadas apenas com `simRefRev` e parâmetros do candidato (`Xpk_sinusoidal_sweep <= Xmax` sob excitação nominal declarada, `portVelocityMargin_ref_pct >= 0%` nos dutos aplicáveis, `B_usable` válido, `passbandRipple_dB <= maxAllowedRippleDb` [padrão `6,0 dB`], estabilidade/passividade e derivabilidade de fase/GD, viabilidade física básica do duto, e bloqueio de `BP6 Série`).
- **Operacionais e de proteção (Estágios 4–5):** `Z_min_amp`, `EPDR`, `NBR 5410`, queda DC, `P_amp` vs `Pe`, velocidade operacional pós-HPF (`portVelocityMargin_op_pct >= 0%`) e `hpfStatus`. Não são antecipadas como pré-requisito do Estágio 3.
- **Geométricas CAD completas (Estágio 7):** `G01–G12` e colisões 3D (`06d`).
- **Heurísticas Classe C:** `EBP`, `Qts`, `dia`, `Strouhal < 1,0`, `f_pipe1 < 400 Hz` e `AR > 8:1` emitem apenas `warn`; **nunca** eliminam candidatos no Passo A.

### 3.3 Passo A — Filtro Eliminatório Intrínseco e Busca Global Certificada
1. **Excursão senoidal vs temporal composta + domínios (`BF-WF-019-R4`, `BF-ALN-RV-002`, `BF-ALN-DS-001`):**
   - `Xpk_sinusoidal_sweep` (`mm`, `waveformDomain: 'steady_state_sinusoidal'`): pico $\sqrt{2}\,x_{\mathrm{rms}}(f)$ sobre:
     - *Estágio 3 (`B_exc,ref`):* `[max(10 Hz, f_exc_min), min(f_upper_passband, f_exc_max)]` para topologias participantes do Estágio 3 (`bp4`/`bp6`: teto `min(max(200 Hz, 2·F3_high_Hz), f_exc_max)`). Para **`free-air`**, `B_exc,ref = null` sob a **Exceção Formal de Governança `BF-EXC-ALN-001` (`BF-MASTER §14, item 1 — Gestão de Conflitos, Exceções e Ordem de Homologação`, `BF-ALN-RV-007`, `BF-ALN-DS-003`):**
       - *Justificativa:* o `BF-ENGINEERING-WORKFLOW-01 §3` congelado contém uma tensão textual interna entre a exclusão de `free-air` do Estágio 3 (`'free_air_passthrough'`) e a menção a `free-air` no texto de `B_exc,ref`. Para não alterar silenciosamente uma autoridade superior congelada, registra-se formalmente esta exceção.
       - *Escopo:* exclusivamente `free-air` no Estágio 3 (`BF-PROT-ALIGNMENT` e `BF-PROT-FREEAIR §1.3 / §4.2`). Não afeta `sealed`, `bass-reflex`, `bp4`, `bp6` ou `planar`.
       - *Regra efetiva:* `free-air` permanece excluída do Estágio 3 (`B_exc,ref = null`); o teto `min(200 Hz, f_exc_max)` é aplicado em `B_exc,op` nos Estágios 4–5.
       - *Vigência normativa:* aprovada e vigente a partir da homologação de `BF-PROT-ALIGNMENT v1.0`.
       - *Versão-alvo de implementação e regressão:* `v1.5` (teste de regressão futuro deve confirmar que `free-air` não entra em Pareto no Estágio 3 e que sua excursão é certificada em `B_exc,op` nos Estágios 4–5).
       - *Condição de encerramento:* permanece registrada até eventual revisão formal consolidada do `BF-ENGINEERING-WORKFLOW-01`, sem alterar retroativamente as etapas congeladas.
     - *Estágios 4–5 (`B_exc,op`):* `[f_exc_min, f_exc_max]` (padrão `[5 Hz, 200 Hz]`, inclusive para `free-air`; ou `[5 Hz, max(200 Hz, 2·F3_high_Hz)]` em `bp4`/`bp6`) com HPF/LPF/LT ativos.
   - `Xpk_time_domain` (`mm`, `waveformDomain: 'composite_time_domain'`): exige forma de onda $v(t)$ ou modelo dinâmico declarado; varredura senoidal **não** certifica sinais compostos (sem modelo temporal declarado, retorna **`UNVERIFIED`** / `COMPOSITE_TIME_DOMAIN_UNVERIFIED`). Energia declarada fora de `B_exc` sem atenuação verificada retorna **`UNVERIFIED`** (`EXCURSION_DOMAIN_INCOMPLETE`).
2. **Busca global certificada com `L_y` (`BF-WF-020-R3`, `BF-ALN-RV-004`):**
   - Aplicada à função analítica direta para `Xpk_sinusoidal_sweep` e `max v_rms_ref,p(f)` sobre forma racional coprima reduzida $Y(s) = K\,N(s)/D(s)$ com raízes listadas com multiplicidade algébrica.
   - Guarda de singularidade: todos os polos reduzidos devem satisfazer $\operatorname{Re}(p_k) < -\sigma_{\min}$ ($\sigma_{\min} = 10^{-4}\ \mathrm{rad/s}$); falha retorna **`UNVERIFIED`** / `INVALID_METRIC`.
   - Cota fechada sem divisão por zeros (`N'(s)` soma produtos excluindo o fator `j`):
     $$L_y([f_a, f_b]) = 2\pi \left(\frac{|K|\,M_{N'}([f_a, f_b])}{\prod_{k=1}^n d_{\inf}(p_k)} + M_Y([f_a, f_b]) \sum_{k=1}^n \frac{1}{d_{\inf}(p_k)}\right)$$
   - Exclusão branch-and-bound e **condição obrigatória de certificação**: `U([f_a, f_b]) = max(y(f_a), y(f_b)) + 0,5·L_y·(f_b - f_a)`. Exclui subintervalos com `U <= y_best + max(1e-3·y_best, ε_abs_y)` (pisos: `ε_abs_x = 1e-3 mm`, `ε_abs_v = 1e-2 m/s`) e subdivide os restantes por bisseção até satisfazer obrigatoriamente **`U - max(y(f_a), y(f_b)) <= max(1e-3·y_best, ε_abs_y)`**. O refinamento por Seção Áurea (`Δf/f_mid <= 1e-4`) é permitido **apenas** após isolamento unimodal certificado e **nunca** substitui a condição de erro acima. Orçamento máximo: **`4096` subdivisões**.
   - Se a representação coprima não puder ser estabelecida (`planar` TMM sem cota analítica), se `L_y` não for finita ou se o orçamento de `4096` subdivisões esgotar sem satisfazer a condição de certificação: encerra estritamente como **`UNVERIFIED`** (`EXTREMUM_UNVERIFIED`).
3. **Eliminação obrigatória antes de qualquer pontuação:** descarta candidatos com `Xpk > Xmax`, `portVelocityMargin_ref_pct < 0%` (`PORT_VELOCITY_REF_EXCEEDED`), `passbandRipple_dB > maxAllowedRippleDb` (`RIPPLE_LIMIT_EXCEEDED`, padrão `6,0 dB`), `INVALID_PASSBAND`, `INVALID_GROUP_DELAY`, `INVALID_METRIC`, ou **`UNVERIFIED`** em qualquer barreira obrigatória. Conjunto vazio retorna `'INFEASIBLE'` (ou `'UNVERIFIED'` quando nenhum candidato pôde ser certificado) com lista de motivos por barreira.

### 3.4 Passo B — Fronteira de Pareto Estrita (Sem `ε`)
Dominância de Pareto estrita: `A` domina `B` se e somente se `A` é melhor ou igual a `B` em todas as coordenadas e estritamente melhor em ao menos uma.

- **Frequências de corte `F3_Hz`, `F3_low_Hz`, `F3_high_Hz` e banda `B_usable` (`BF-ALN-RV-003`):** sobre a resposta pura `2π` sem DSP (`refPassbandLevel_dB` = platô `0 dB` em `sealed`/`bass-reflex`/`planar`, ou platô da banda ativa em `bp4`/`bp6`), os cruzamentos em `refPassbandLevel_dB - 3,0 dB` são obtidos por **interpolação log-linear em frequência (`ln f`)**:
  - `F3_Hz` / `F3_low_Hz`: cruzamento **ascendente de menor frequência** que inicia a banda contínua acima de `-3,0 dB` (em platôs ou múltiplos cruzamentos, desempate pela menor frequência).
  - `F3_high_Hz`: **primeiro cruzamento descendente** que encerra **essa mesma banda contínua** acima de `-3,0 dB` (cruzamentos tangenciais que não cruzam estritamente abaixo do limiar não encerram a banda).
  - Se não houver banda contínua identificável de forma inequívoca (ex.: banda descontínua, ausência de cruzamento ascendente ou ausência de cruzamento superior em `bp4`/`bp6`), retornar **`INVALID_PASSBAND`** (ou **`UNVERIFIED`** quando a malha/modelo impedir certificação).
  - `sealed`, `bass-reflex`, `planar` (`sealed`/`vented`): `B_usable = [F3_Hz, f_upper_passband]`, onde `f_upper_passband = 200 Hz` se não houver corte superior `-3 dB` abaixo de `200 Hz`, ou `min(200 Hz, F3_high_Hz)` caso contrário (`F3_Hz >= f_upper_passband` invalida no Passo A).
  - `bp4`, `bp6` (paralela): `B_usable = [F3_low_Hz, F3_high_Hz]` (`F3_low_Hz < F3_high_Hz`).
- **`usableSensitivity_dB` (`BF-WF-018-R1`):** média aritmética `(1/64) Σ SPL_Ref1W_2Pi(f_i)` sob `'thevenin_re_1w'` (`V_ref = √(1,0 W · R_e)`, `Rg = 0`, `ΔT = 0`, sem DSP), avaliada exclusivamente pela função analítica direta sobre malha fixa de **`N = 64`** pontos log-uniformes em `B_usable`: `f_i = f_min · (f_max / f_min)^(i / 63)` (`i = 0..63`).
- **`passbandRipple_dB` (`BF-WF-018-R1`):** `max_{i=0..63}(G4_raw(f_i)) - min_{i=0..63}(G4_raw(f_i))` (`dB`, `>= 0`) na mesma malha fixa de `N = 64` pontos (explicitado como **ripple amostrado**).
- **`groupDelayPeak_ms` (contrato normativo completo em `BF-ENGINEERING-WORKFLOW-01 §3`, `BF-WF-016-R6`):** sobre `B_gd = [max(10 Hz, 0,5·f_low), f_high]`. Guarda de domínio: `g_max > g_min > 0`, todas as raízes com `|Re(s_r)| >= σ_min` (`1e-4 rad/s`), todos os polos com `Re(p_k) < 0` e `|H(jω)| >= 1e-4·|H_ref|`. A cota analítica completa de fase `M_φ([f_a, f_b])` (definida integralmente em `BF-WF-016-R6`, incluindo todos os polos e zeros com multiplicidade e garantindo `(f_b - f_a)·M_φ < 0,5·π`) e a cota `L_τ = 2π Σ m_r · n_termos,r · (3√3 / (8·σ_r²))` com exclusão branch-and-bound até erro **`<= 0,05 ms`** (`4096` subdivisões) são obrigatórias. Modelos sem cota derivada (`planar` TMM) ou esgotamento marcam **`UNVERIFIED`**.
- **`portVelocityMargin_ref_pct` (`BF-WF-014-R1`):**
  - `bass-reflex` e `planar (vented)`: `B_ref,p = [min(F3_Hz, max(10 Hz, 0,5·Fb_p)), max(4·Fb_p, f_upper_passband)]`.
  - `bp4` e `bp6` paralela: cada duto independente `p` avaliado em `B_ref,p = [min(F3_low_Hz, max(10 Hz, 0,5·Fb_p)), max(2·F3_high_Hz, 4·Fb_p)]`.
  - `portVelocityMargin_ref_pct = min_p (1 - max_{f em B_ref,p}(v_rms_ref,p(f)) / v_limit_cfg) × 100%`, usando estritamente **`v_rms`** (nunca `Pg_pk` — corrige `ALN-CRIT-06`) e limite configurável `v_limit_cfg` (padrão `0,07·c(T)`).
- **Vetores Pareto por topologia:**
  - `sealed` (e `planar sealed` se futuramente certificado): `(F3_Hz [min], passbandRipple_dB [min], groupDelayPeak_ms [min], Vb_L [min], usableSensitivity_dB [max])`
  - `bass-reflex` (e `planar vented` se futuramente certificado): `(F3_Hz [min], passbandRipple_dB [min], groupDelayPeak_ms [min], Vb_L [min], portVelocityMargin_ref_pct [max], usableSensitivity_dB [max])`
  - `bp4` e `bp6` (paralela): `(F3_low_Hz [min], bandwidth_Hz [max], passbandRipple_dB [min], groupDelayPeak_ms [min], Vtotal_L [min], portVelocityMargin_ref_pct [max], usableSensitivity_dB [max])`

### 3.5 Passo C — Quantização Determinística e Desempate Lexicográfico
1. **Quantização transitiva (`BF-WF-015-R3`, `BF-ALN-RV-005`):** para cada coordenada aplicável em `K(topologia, variante)` (`null` excluído):
   `idx_k = sign(x_k) · floor(|x_k| / Δ_k + 0,5 + 1e-12)` (`-0 -> +0`, exige `Number.isSafeInteger(idx_k)`).
   **Composição explícita de `K(topologia, variante)` (ordem fixa das coordenadas de `d_cell`, `BF-ALN-RV-008`):**
   - `sealed`: `[Vb_L, Fc_Hz]`
   - `bass-reflex` (variante definida por `(boxType = 'bass-reflex', portCount)` — **quantidades distintas de dutos pertencem a variantes distintas e nunca compartilham célula de quantização nem comparação de `d_cell`**): `[Vb_L, Fb_Hz, portArea_cm2, portLen_cm]`
   - `planar (sealed)`: `[Vb_L, throatArea_cm2, mouthArea_cm2, hornLen_cm]`
   - `planar (vented)`: `[Vb_L, Fb_Hz, throatArea_cm2, mouthArea_cm2, hornLen_cm, portArea_cm2, portLen_cm]`
   - `bp4`: `[Vf_L, Vr_L, Fb_Hz, portF_Area_cm2, portF_Len_cm]`
   - `bp6` (paralela): `[Vf_L, Vr_L, Fb_Hz, FbVr_Hz, portF_Area_cm2, portF_Len_cm, portR_Area_cm2, portR_Len_cm]`
   Passos fixos: `Vb_L`/`Vr_L`/`Vf_L`: `Δ = 0,01 L`; `Fb_Hz`/`FbVr_Hz`/`Fc_Hz`: `Δ = 0,01 Hz`; `portArea_cm2`/`portF_Area_cm2`/`portR_Area_cm2`/`throatArea_cm2`/`mouthArea_cm2`: `Δ = 0,1 cm²`; `portLen_cm`/`portF_Len_cm`/`portR_Len_cm`/`hornLen_cm`: `Δ = 0,1 cm`.
   Em colisão na mesma célula, mantém o candidato de **menor `d_cell = sqrt( Σ_{k em K} ((x_k - idx_k·Δ_k) / Δ_k)² )`**; **em empate exato de `d_cell`**, desempata-se pela **menor chave canônica física completa** do item 4 abaixo (aplicando igualdade física exata exclusivamente pela tupla original não arredondada conforme `BF-WF-015-R4`).
2. **Serialização `s_k` vs igualdade física exata (`BF-WF-015-R4`):**
   `s_k = sign(x_k) · floor(|x_k| · 10^4 + 0,5 + 1e-12)` (`Number.isSafeInteger`, `-0 -> +0`, apenas para ordenação).
   **Igualdade física exata (`d_exact = 0`):** dois candidatos são duplicatas idênticas se e somente se suas tuplas físicas originais não arredondadas forem idênticas coordenada a coordenada (`null === null` e igualdade exata IEEE-754 `x_k === y_k` com `-0 -> +0`). Se `s_k` coincidir entre valores físicos distintos, nenhum é descartado e o desempate ordena pela tupla original não arredondada (`null < número`, strings em ordem ASCII, `[min]` crescente, `[max]` decrescente).
3. **Bandas `ε` exclusivas do Passo C por perfil:** `ε_F3 = 0,2 Hz`, `ε_ripple = 0,1 dB`, `ε_gd = 0,5 ms`, `ε_sens = 0,1 dB`, `ε_Vb = 0,1 L`, `ε_vel = 0,5%`, `ε_Qtc = 0,005`.
   - `musical`: `passbandRipple_dB [min]` ➔ `groupDelayPeak_ms [min]` ➔ `|Qtc - 0,7071| [min]` (em `sealed`, `ε_Qtc = 0,005`) ou `F3_Hz [min]` ➔ chave canônica final.
   - `subgrave`: `F3_Hz` / `F3_low_Hz [min]` ➔ `passbandRipple_dB [min]` ➔ `usableSensitivity_dB [max]` ➔ chave canônica final.
   - `spl`: `usableSensitivity_dB [max]` ➔ `Vb_L` / `Vtotal_L [min]` ➔ `portVelocityMargin_ref_pct [max]` (quando aplicável) ➔ chave canônica final.
4. **Chaves canônicas finais completas (verbatim `BF-ENGINEERING-WORKFLOW-01 §3`, campos ausentes = `null`):**
   - `sealed`: `('sealed', Vb_L [min], Fc_Hz [min])`
   - `bass-reflex`: `('bass-reflex', Vb_L [min], Fb_Hz [min], portCount [min], portArea_cm2 [max], portLen_cm [min])`
   - `planar` (`square`|`triangle`|`round`, `sealed`|`vented`): `('planar', planarShape, rearMode, Vb_L [min], Fb_Hz_or_null [min], throatArea_cm2 [max], mouthArea_cm2 [max], hornLen_cm [min], portArea_cm2_or_null [max], portLen_cm_or_null [min])`
   - `bp4`: `('bp4', Vtotal_L [min], Fb_Hz [min], Vf_L [min], Vr_L [min], portF_Area_cm2 [max], portF_Len_cm [min])`
   - `bp6` (paralela): `('bp6', Vtotal_L [min], Fb_Hz [min], FbVr_Hz [min], Vf_L [min], Vr_L [min], portF_Area_cm2 [max], portF_Len_cm [min], portR_Area_cm2 [max], portR_Len_cm [min])`

### 3.6 Estágio 5 — HPF Mínimo Tri-State e Tupla Operacional de 14 Campos
- **Ancoragem correta por topologia:** `sealed`/`free-air` em `fc` (`Fs` em `free-air`); `bass-reflex`/`planar vented` em `Fb`; `bp4` em **`fcR`** (câmara traseira selada, corrigindo `ALN-CRIT-05`/`08`); `bp6` em `FbVr`.
- **Estado tri-state obrigatório (`hpfStatus`):**
  - `'FEASIBLE'`: frequência mínima encontrada e verificada dentro de `[fMinSearch, fMaxSearch]` para `filterType` fixo (incluindo `sealed`, corrigindo `ALN-CRIT-05`).
  - `'INFEASIBLE'`: domínio integralmente testado sem nenhuma frequência admissível.
  - `'UNVERIFIED'`: ausência de curvas válidas, cobertura incompleta de `B_exc,op` ou `Xmax <= 0`.
- **Regra de seleção:** `hpfSelected` contém frequência (`Hz`) **somente** quando `hpfStatus === 'FEASIBLE'`; nos estados `'INFEASIBLE'` e `'UNVERIFIED'`, `hpfSelected` é obrigatoriamente `null` (melhor ponto testado apenas em `hpfCandidate`).
- **Tupla operacional obrigatória (14 campos):**
  `(excitationMode, sourceVoltageRmsV, nominalRefPowerW, sourceImpedanceOhm, activePowerAtPeakW, filterType, hpfCandidate, hpfStatus, hpfSelected, F3_sistema, xMaxPredictedMm, xMaxFreqHz, xMaxMarginPct, infeasibilityReason)`.
- **Proteção integral:** o sistema só é declarado protegido quando `hpfStatus === 'FEASIBLE'` **e** `Pe`, `Z_min_amp`, `P_amp` e velocidade operacional no duto (`G9`) estiverem aprovados conjuntamente.

### 3.7 Paridade Unificada (`03a` ≡ `09` ≡ `03b`) e Persistência
1. **Núcleo único de síntese:** `runAutoDesignForCurrentState` (`03a`), `computeWizardPlan`/`applyWizardRecommendation` (`09`) e `applyBandPassSynthesis` (`03b`) devem delegar ao mesmo motor de síntese/Pareto/HPF, eliminando `ALN-CRIT-07`.
2. **Mapeamento explícito dos 6 objetivos do Wizard F6 (`09:314–321`):**
   - `optimum` → perfil `musical` (padrão `v_limit_cfg = 0,07·c(T)`, aviso `0,05·c(T)`).
   - `lowbass` / `subext` → perfil `subgrave` (restrição/aviso de faixa dedicada).
   - `attack` → perfil `musical` com preferência de volume compacto / `groupDelayPeak_ms`.
   - `trio` / `spl` → perfil `spl` (aviso de pico estreito).
3. **Limpeza de estado em `selectTopology()` (`ALN-CRIT-08`):** ao trocar de topologia, invalidar `autoDesignExactFb`, `autoDesignVbRef`, `hpfStatus` e recalcular ou desativar HPF/LPF obsoletos de forma determinística (incrementando `alignmentRev` e `protectionRev`).
4. **Invalidação e persistência (`projectStateRev`):** qualquer alteração em `Vb`/`Vr`/`Fb`/`FbVr`/`Fc`/duto incrementa `alignmentRev` (invalidando Estágios 4–7); qualquer alteração em HPF/LPF/LT/excitação incrementa `protectionRev` (invalidando Estágios 4–6–7). O plano vencedor, `hpfStatus`, a tupla de 14 campos e as razões de rejeição devem ser expostos em `lastAutoDesignPlan` / `currentCurves.meta` e preservados no JSON do projeto.

---

## 4. Matriz de Rastreabilidade e Lacunas (`c31221f`, Gate `39/39 PASS`)

| ID | Requisito | Implementação (`c31221f`) | Teste real (`scripts/gate.js`) | Evidência / Escopo verificado | Estado de maturidade | Observações / Lacunas | Versão-alvo |
|---|---|---|---|---|---|---|---|
| `ALN-01` | Adequação heurística do driver (`EBP`/`Qts`/`dia`) | `03a:4–58`, `09:306–312` | — | Rótulos auxiliares na UI | `Implementada` | Classe C apenas; 2 implementações divergentes (`ALN-CRIT-07`) | `v1.5` |
| `ALN-02` | Síntese e sementes por topologia (`sealed`, `bass-reflex`, `bp4`, `bp6`, `planar`, `free-air`) | `03a:60–224`, `03b:818–917` | `forensic-auto-design` (`AUTO-001/005/007`), `guardian` S24 | `tempC`, escala `Qts` em BP6, JBL 15SWT2200 | `Testada` | Custo escalar único (`ALN-CRIT-01`), `Xpk` compensável (`ALN-CRIT-02`), `planar` via BR (`ALN-CRIT-03`), `bp6` de `03b` sem escala `Qts` | `v1.5` |
| `ALN-03` | Dimensionamento de dutos (`round`/`flared`/`slot_wall`/`triangle`/BP) | `03a:226–368, 605–751, 870–975`, `03b:805–814` | `forensic-auto-design` (`AUTO-002/003/006`), `forensic-wizard-f6` (`WIZ-005`) | Sem `18.0`/`27.0`/`19.5` em `03a`; `2x` indep | `Testada` | `maxUpf`/`maxUpr` de pico em BP (`+41,4%`), literais `17.0` em `03a:878`/`03b:811`, `max(24, 0.07·c)` em `flared` (`ALN-CRIT-06`) | `v1.5` |
| `ALN-04` | Análise de função de transferência e classificação `alignName` | `03c:1–226, 630–631, 691–714, 745–757, 790, 954, 974, 983–998` | `forensic-auto-design`, `guardian` S24 | Fórmulas empíricas `α^0.31`/`α^0.44` e rótulos | `Testada` | Sem ramo `sealed` em `analyzeTransferAlignment`; interpolação linear em vez de `ln f` (`ALN-CRIT-04`) | `v1.5` |
| `ALN-05` | Fronteira de Pareto estrita, `L_y`/`L_τ`, `N=64` e quantização `K`/`s_k`/`d_exact=0` | Não implementado em `v1.4` | — | Contrato formalizado em §3.3–§3.5 | `UNVERIFIED` | Requer implementação no Estágio 3 `v1.5` (`BF-MASTER M-09`) | `v1.5` |
| `ALN-06` | HPF mínimo tri-state e tupla operacional de 14 campos | `03a:370–436, 560–577`, `09:578–587` | `forensic-auto-design` (`AUTO-004`), `forensic-wizard-f6` (`WIZ-003`) | Limpa HPF residual em `Pe=50 W`; ativa em `lowbass` | `Testada` | Falta `hpfStatus` tri-state, tupla 14 campos, cobertura `sealed` e âncora `fcR` em `bp4` (`ALN-CRIT-05`) | `v1.5` |
| `ALN-07` | Paridade Assistente F6 (`09`) vs Auto-Design (`03a`) | `09:276–628` | `forensic-wizard-f6` (`WIZ-001..006`) | `trio` planar `>= 65 L`, anti-XSS, `autoDesignExactFb=null` | `Testada` | `WIZ-002` tolera `<= 3,0 m/s`; prévia diverge de `apply` em `bp4`/`sealed` (`ALN-CRIT-08`) | `v1.5` |
| `ALN-08` | `selectTopology` e `projectStateRev` (`alignmentRev`/`protectionRev`) | `03a:753–833` | — | Não limpa HPF/LPF obsoletos ao trocar topologia | `Implementada` | Falta invalidação formal e 3 dimensões ortogonais (`ALN-CRIT-08/09`) | `v1.5` |

---

## 5. Registro de Revisão Cruzada (`Draft 0.1` → `Draft 0.2`)

| ID | Origem | Achado | Disposição no `Draft 0.2` |
|---|---|---|---|
| `BF-ALN-DS-001` | DeepSeek | Contradição redacional: `free-air` aparecia em `B_exc,ref` do Estágio 3 | Corrigido em `§3.3` item 1 (`B_exc,ref = null` para `free-air`; `min(200 Hz, f_exc_max)` exclusivo de `B_exc,op`) |
| `BF-ALN-RV-001` | GPT (P1) | Campos obrigatórios misturavam etapas e autoridades (`Xmax`, `Pe`, `QL`) | Corrigido em `§3.1` (3 categorias: driver intrínseco, síntese acústica com `QL = null` em `free-air`, proteção operacional) |
| `BF-ALN-RV-002` | GPT (P1) | Fronteira `free-air` / Estágio 3 em `B_exc,ref` | Corrigido em `§3.3` item 1 com nota de reconciliação interpretativa sem reabrir o Workflow congelado |
| `BF-ALN-RV-003` | GPT (P1) | `F3_high_Hz` sem regra determinística completa para banda contínua/múltiplos cruzamentos | Corrigido em `§3.4` (`F3_low_Hz` ascendente menor frequência; `F3_high_Hz` primeiro descendente encerrando a mesma banda; `INVALID_PASSBAND`/`UNVERIFIED`) |
| `BF-ALN-RV-004` | GPT (P1) | Certificação branch-and-bound incompleta (Seção Áurea não substitui critério de erro `U - max <= tol`) | Corrigido em `§3.3` item 2 (condição obrigatória `U - max(y(f_a), y(f_b)) <= max(1e-3·y_best, ε_abs_y)` e restrição explícita da Seção Áurea) |
| `BF-ALN-RV-005` | GPT (P2) | Desempate em empate exato de `d_cell` e composição explícita de `K(topologia, variante)` | Corrigido em `§3.5` item 1 (lista explícita de `K` por topologia/variante + desempate pela chave canônica física completa e tupla original não arredondada) |
| `BF-ALN-RV-006` | GPT (P1) | Contradição na aplicabilidade de `Xmax` entre Estágio 3 e Estágios 4–5 | Corrigido no `Draft 0.3` (`§3.1` item 2: duas verificações distintas; sem `Xmax`, Estágio 3 retorna `UNVERIFIED` / `EXCURSION_LIMIT_UNVERIFIED` sem invalidar o registro T/S) |
| `BF-ALN-RV-007` | GPT (P1) | Interpretação subordinada de `free-air` em `B_exc,ref` sem exceção formal / vigência ambígua | Fechado no `Draft 0.4` (`§3.3` item 1: `BF-EXC-ALN-001` vigente a partir da homologação de `v1.0`; implementação e regressão em `v1.5`) |
| `BF-ALN-DS-002` | DeepSeek | Tensão interpretativa literal com `BF-ENGINEERING-WORKFLOW-01` congelado sobre `B_exc,ref` em `free-air` | Fechado no `Draft 0.4` pela mesma `BF-EXC-ALN-001` com vigência normativa explícita em `v1.0` |
| `BF-ALN-RV-008` | GPT (P2) | `portCount` ausente da identidade de variante de `bass-reflex` em `K` | Fechado no `Draft 0.3` (`§3.5` item 1: variante `bass-reflex` parametrizada por `portCount`, impedindo colisão de `d_cell` entre quantidades distintas de dutos) |
| `BF-ALN-DS-003` | DeepSeek | Abreviação `BF-MASTER §14.1` sem subseção numerada literal no documento congelado | Fechado na homologação `v1.0` (`§3.3` item 1: citação ajustada para `BF-MASTER §14, item 1 — Gestão de Conflitos, Exceções e Ordem de Homologação`) |
