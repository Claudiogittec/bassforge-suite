# BFRD-01 — Especificação Matemática do Driver de Referência Sintético

**Documento:** BFRD-01-SPEC
**Versão:** 1.0.1
**Status:** CONGELADO (v1.0; errata §11 em 2026-12-12)
**Data de congelamento:** 2026-12-12
**Módulo:** BFRD-01 (satélite do Physics Core v3.0 — não altera o núcleo)
**Categoria:** Synthetic Reference Driver (Categoria A)

---

## 1. Escopo e não escopo

### 1.1 Escopo

Este documento especifica o transdutor de referência sintético BFRD-01,
suas propriedades matemáticas, o schema de parâmetros, os critérios de
consistência interna e as tolerâncias de validação. Ele serve como padrão
de referência para validar os solvers do BassForge nos domínios:

- eletromecânico linear;
- acústico linear (caixa selada, bass-reflex, BP4, BP6, horn, planar horn).

### 1.2 Não escopo

Ficam explicitamente fora do escopo desta versão:

- comportamento térmico (dependente de modelo térmico ainda não definido);
- comportamento não linear (Xmax como limite de linearidade, não de falha);
- limites mecânicos de excursão (`Xmax_mech`);
- potência de pico;
- validação contra medições físicas (Categoria B);
- qualquer alteração no Physics Core v3.0.

### 1.3 Princípio fundamental

> Os resultados de referência do BFRD-01 serão produzidos por uma
> implementação matemática independente do solver principal. O BassForge
> não pode usar seu próprio resultado para declarar-se correto.

---

## 2. Metadados do driver

```
id:               BFRD-01
name:             BassForge Reference Driver 01
category:         synthetic_reference
spec_class:       provisional
version:          1.0
freeze_date:      2026-12-12
nominal_impedance: 8 ohm          # metadado, NÃO entrada do solver
rated_power_rms:  300 W           # hipótese de projeto, NÃO entrada do solver
validated_domains: [electromechanical_linear, acoustic_linear]
pending_domains:   [thermal, nonlinear, mechanical_limit]
```

**Regra dura:** `nominal_impedance` e `rated_power_rms` são metadados de
especificação. O solver elétrico usa exclusivamente `Re` e `Le`. O solver
térmico — quando existir — usará um modelo próprio, não o valor de 300 W.

---

## 3. Schema de parâmetros

### 3.1 Parâmetros primários (entradas canônicas)

Estes são os únicos valores aceitos como entrada pelo solver de referência.
Tudo o mais é derivado e verificado.

| Símbolo | Valor | Unidade | Descrição |
|---|---|---|---|
| `Fs` | 30 | Hz | Frequência de ressonância em ar livre |
| `Re` | 5,8 | Ω | Resistência elétrica da bobina (DC) |
| `Qes` | 0,42 | — | Fator de qualidade elétrico |
| `Qms` | 4,00 | — | Fator de qualidade mecânico |
| `Mms` | 150 | g | Massa móvel total (inclui ar acoplado) |
| `Sd` | 330 | cm² | Área efetiva do diafragma |
| `Xmax` | 10 | mm | Excursão linear máxima (pico) |
| `Le` | 0,8 | mH | Indutância da bobina |
| `BL` | 19,7599 | T·m | Fator de força |
| `P0` | 101325 | Pa | Pressão atmosférica de referência |
| `rho0` | 1,2041 | kg/m³ | Densidade do ar a 20 °C, 101325 Pa |
| `c0` | 343,2 | m/s | Velocidade do som a 20 °C |

> Nota: `rho0` e `c0` são condições de referência do modelo, não do driver.
> Ficam registrados aqui para garantir reprodutibilidade dos resultados
> acústicos. Se o BassForge adotar outras condições padrão, o BFRD-01 deve
> ser reemitido com os valores correspondentes — nunca misturados.

### 3.2 Parâmetros derivados (verificáveis, nunca entradas)

Estes valores são calculados a partir dos primários e usados como teste de
consistência. O solver deve recalculá-los e comparar com tolerância.

| Símbolo | Fórmula | Valor esperado | Unidade |
|---|---|---|---|
| `Qts` | `Qes·Qms / (Qes + Qms)` | 0,38009 | — |
| `Cms` | `1 / ((2π·Fs)² · Mms)` | 0,187632 | mm/N |
| `Rms` | `2π·Fs·Mms / Qms` | 7,0686 | N·s/m |
| `Vas` | `rho0·c0²·Sd²·Cms` | 28,980 | L |
| `Vd` | `Sd·Xmax` | 330 | cm³ |
| `I_max_linear` | `sqrt(Pe_ref / Re)` (informativo) | ≈ 7,19 | A |
| `F_max_linear` | `BL·I_max_linear` (informativo) | ≈ 142 | N |

> `I_max_linear` e `F_max_linear` são informativos, derivados da hipótese
> provisória de 300 W. Não entram em nenhum solver nesta versão.

### 3.3 Regra de ouro

> O solver nunca aceita um parâmetro derivado como entrada. Ele recalcula e
> compara. Divergência acima da tolerância = falha de consistência, não
> "ajuste".

---

## 4. Tolerâncias de validação

Definidas antes de rodar qualquer teste. Não podem ser relaxadas após o
fato sem nova versão do documento.

### 4.1 Consistência de parâmetros (Fase 3)

| Grandeza | Tolerância |
|---|---|
| `Fs` | ±0,01 Hz |
| `Qts` | ±1×10⁻⁴ |
| `Cms` | ±1×10⁻⁶ mm/N |
| `Rms` | ±1×10⁻⁴ N·s/m |
| `Vas` | ±1×10⁻³ L |
| `BL` | ±1×10⁻⁴ T·m |

### 4.2 Validação de solvers (Fases 5–8)

| Grandeza | Tolerância |
|---|---|
| Frequência de ressonância do sistema | ±0,05 % |
| \|Z\| na ressonância | ±0,5 % |
| SPL relativo (1–200 Hz) | ±0,1 dB |
| Excursão do cone | ±1 % |
| Velocidade do ar no duto | ±2 % |
| Group delay | ±0,1 ms |

> Tolerâncias acústicas mais folgadas que as eletromecânicas refletem a
> maior sensibilidade numérica dos solvers acústicos. Ajustes exigem
> justificativa documentada e nova versão.

---

## 5. Testes de consistência da Fase 3

Executados antes de qualquer validação de caixa. Todos devem passar para o
BFRD-01 ser considerado "apto a validar".

| # | Teste | Critério de aprovação |
|---|---|---|
| T3.1 | Recalcular `Qts` a partir de `Qes`, `Qms` | dentro da tolerância 4.1 |
| T3.2 | Recalcular `Cms` a partir de `Fs`, `Mms` | idem |
| T3.3 | Recalcular `Rms` a partir de `Fs`, `Mms`, `Qms` | idem |
| T3.4 | Recalcular `Vas` a partir de `rho0`, `c0`, `Sd`, `Cms` | idem |
| T3.5 | Recalcular `BL` a partir de `Fs`, `Mms`, `Re`, `Qes` | idem |
| T3.6 | Verificar `Vd = Sd·Xmax` | exato |
| T3.7 | Sanidade física: `0 < Qes < Qms`, `Fs > 0`, `Re > 0`, `BL > 0` | booleano |
| T3.8 | Verificar que nenhum derivado é usado como entrada | inspeção do contrato |
| T3.9 | Verificar unidades (análise dimensional) | todas consistentes com SI |
| T3.10 | Verificar que `nominal_impedance` e `rated_power_rms` não são lidos pelo solver | inspeção do contrato |

---

## 6. Contrato de entradas e saídas

Ver `BFRD-01-CONTRACT.md` v1.0.

---

## 7. Declarações explícitas

1. 8 Ω é metadado. Não é entrada do solver elétrico.
2. 300 W RMS é hipótese de projeto. Não é limite térmico validado.
3. Potência de pico não existe no BFRD-01.
4. `Xmax` = 10 mm é limite de linearidade, não de falha mecânica.
5. Nenhum parâmetro derivado é entrada.
6. O BFRD-01 não altera o Physics Core v3.0.
7. Resultados de referência vêm de implementação independente.

---

## 8. Plano de fases

| Fase | Entrega | Status |
|---|---|---|
| 1 | Especificação matemática (este documento) | CONGELADO em 2026-12-12 |
| 2 | Contrato formal de I/O | CONGELADO em 2026-12-12 |
| 3 | Testes de consistência (T3.1–T3.10) | Pendente |
| 4 | Implementação do solver de referência independente | Pendente |
| 5 | Validação caixa selada | Pendente |
| 6 | Validação bass-reflex | Pendente |
| 7 | Expansão BP4 / BP6 | Pendente |
| 8 | Horn e Planar Horn | Pendente |
| 9 | Auditoria independente e documentação final | Pendente |

---

## 9. Critério de congelamento da v1.0

- [x] Parâmetros primários (§3.1) confirmados;
- [x] Tolerâncias (§4) aceitas sem alteração;
- [x] Testes T3.1–T3.10 (§5) considerados suficientes;
- [x] Declarações (§7) aceitas integralmente;
- [x] Data de congelamento registrada (2026-12-12).

Após o congelamento, qualquer alteração exige nova versão (v1.1, v2.0 etc.)
com registro de mudança e justificativa. O BFRD-01 v1.0 permanece imutável
como referência histórica.

---

## 11. Errata

### v1.0.1 — 2026-12-12

| Campo | Valor v1.0 | Valor v1.0.1 | Motivo |
|---|---|---|---|
| `Vas` (§3.2, tabela de derivados) | 28,985 L | 28,980 L | Erro de arredondamento na tabela v1.0: o valor recalculado a partir dos primários (T3.4) é 28,9795 L, que arredonda para 28,980 L (4 algarismos significativos). A divergência (5,5×10⁻³ L) excedia a tolerância de ±1×10⁻³ L da §4.1 — a tolerância está correta e foi mantida; quem estava errado era o valor exibido. |

Regra formalizada por esta errata:

> Valores derivados na tabela §3.2 são arredondamentos de 4 algarismos
> significativos das fórmulas; em caso de divergência, a fórmula prevalece
> e a tabela é corrigida por errata.

Âmbito da correção: apenas o valor exibido de `Vas` em §3.2 (sua única
ocorrência no documento). Os parâmetros primários (§3.1), as fórmulas e as
tolerâncias (§4.1) não mudaram — portanto `BFRD-01-CONTRACT.md` v1.0 não é
afetado. Os demais derivados conferem: `Qts`, `Cms`, `Rms`, `BL` dentro da
tolerância §4.1; `Vd = Sd·Xmax = 330 cm³` exato; `I_max_linear ≈ 7,19 A` e
`F_max_linear ≈ 142 N` informativos (√(300/5,8) ≈ 7,191 A; BL·I ≈ 142,1 N).
