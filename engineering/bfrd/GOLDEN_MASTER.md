# GM-BFRD-01-v2 — Golden Master Analítico BassForge

**Contrato:** `GM-BFRD-01-v2`
**Driver de referência:** `BFRD-01` (`engineering/bfrd/BFRD-01.json`, SPEC v1.0.1 · CONTRACT v2.0)
**Validador:** `tests/bfrd-golden-master.test.js`
**Dados:** `engineering/bfrd/reference-projects/**/*.json`
**Status:** vigente na v2.0.0 (ISO 2533 · PAR-FOR-002)

---

## 1. Por que existe

O BassForge precisa de uma referência que seja **falsificável antes de rodar**: o valor esperado
tem de vir de uma equação fechada, não de "reproduzir o que o app já faz" nem de reproduzir um
catálogo de terceiro.

Antes da v1.1.0 a âncora numérica era o driver comercial `Oversound 18 SUB 800 XT` (Vb = 130 L,
QL = 15, 2×6"). Esse driver continua no repositório, mas **rebaixado a fixture secundário de
regressão de UI/Build-Pack e de geometria de 18"** — ele não é mais a âncora matemática. A âncora
passou a ser o `BFRD-01`, sintético e autoral, o mesmo driver que já é o preset padrão do app.

Mudar a âncora resolve três classes de problema de uma vez:

1. **Precisão de catálogo** deixa de contaminar o golden (o BFRD-01 é definido por parâmetros
   primários SI, não por um datasheet).
2. **Documentação divergente** deixa de existir: o valor canônico é o valor que o teste deriva.
3. **Cobertura**: o golden passa a cobrir as 6 topologias suportadas, não apenas um gabinete dutado.

---

## 2. Ambiente de referência (REF_ENV)

Todos os casos usam exatamente este ambiente, declarado em cada arquivo:

| Grandeza | Valor | Unidade |
|---|---|---|
| `P0` | 101325 | Pa |
| `rho0` | 1.204085 | kg/m³ (ISO 2533 ar seco 20 °C) |
| `c0` | 343.236761 | m/s (ISO 2533 ar seco 20 °C) |
| `T` | 20 | °C |

> **Nota de rastreabilidade (v2):** a partir do baseline `GM-BFRD-01-v2` (v2.0.0), `BFRD-01.json`,
> `src/sim/00-constants.js` e todos os 9 projetos de referência em `reference-projects/**/*.json`
> convergem para o mesmo ambiente ISO 2533 (`rho0 = 1.204085 kg/m³`, `c0 = 343.236761 m/s`,
> `Vas = 0.0289853875 m³`) e correção cilíndrica `L + k·D` (`PAR-FOR-002`).

---

## 3. Derivação comum

Dos nove primários do BFRD-01 (`Fs`, `Re`, `Qes`, `Qms`, `Mms`, `Sd`, `Xmax`, `Le`, `BL`):

```
Cms = 1 / ((2π·Fs)² · Mms)
Vas = ρ0 · c0² · Cms · Sd²
Qts = Qes · Qms / (Qes + Qms)
```

Valores congelados sob REF_ENV:

| Grandeza | Valor |
|---|---|
| `Qts` | `0.38009049773755654` |
| `Cms` | `1.876318216e-4 m/N` |
| `Vas` | `0.0289853875 m³` |

Duas convenções de duto coexistem no repositório e são **deliberadamente preservadas** aqui,
porque são as mesmas que o solver de referência usa:

- **Duto cilíndrico** (`geometry.port`): `Lp_eff = L + k·√(Sp_each)` — correção por *cada* duto.
- **Duto retangular/triangular** (`geometry.rear_vent` com `area`): `Lp_eff = L + k·√(Sp)` — correção
  sobre a área total.

Em ambos: `Map = ρ0·Lp_eff/Sp`, `Cab = V/(ρ0·c0²)`, `Fb = 1/(2π·√(Map·Cab))`.

---

## 4. Os 9 casos e as 6 topologias

| Arquivo | Topologia | Caso | Alinhamento fechado |
|---|---|---|---|
| `free-air/FREE-AIR-001.json` | `free_air` | Baffle infinito | `Fc = Fs` (limite `Vb → ∞`) |
| `sealed/SEALED-001.json` | `sealed` | Butterworth B2 | `Qtc = 1/√2`; `Fc = Fs·√(1+α)` |
| `sealed/SEALED-002.json` | `sealed` | Bessel B2 | `Qtc = 1/√3`; `f3 ≠ Fc` (caso discriminante) |
| `bass-reflex/BR-001.json` | `vented` | 70 L @ 30 Hz, `h = 1` | Helmholtz + `α = Vas/Vb` |
| `bp4/BP4-001.json` | `bp4` | 40 L selada / 20 L dutada 60 Hz | selada (2ª ordem) ∘ Helmholtz |
| `bp6/BP6-P-001.json` | `bp6_parallel` | 30 L / 30 L, 45 / 90 Hz | dois Helmholtz independentes |
| `planar-euclides/PLANAR-SQ-001.json` | `planar_horn` | Square, rear **vented** 45 Hz | `f_qw` + Helmholtz traseiro |
| `planar-euclides/PLANAR-TRI-001.json` | `planar_horn` | Triangle (Euclides), rear **vented** 43 Hz | `f_qw` + Helmholtz traseiro |
| `planar/PLANAR-SEALED-001.json` | `planar_horn` | Square, rear **sealed** | `f_qw` + caixa fechada |

Cobertura obrigatória: `free_air`, `sealed`, `vented`, `bp4`, `bp6_parallel`, `planar_horn`
(incluindo os dois `planar_style` e os dois `rear_mode`). A **BP6 Série está descontinuada** e não
possui caso de referência — o teste falha se o identificador da topologia série reaparecer em
`engineering/bfrd/**`.

### 4.1 Correções aplicadas nos casos existentes

- **Planar com flare nulo eliminado.** `PLANAR-SQ-001` e `PLANAR-TRI-001` tinham
  `throat_area == mouth_area == 0.12 m²`: zero expansão, ou seja, um duto reto que nunca exercitava
  o termo de expansão do guia. Agora são **2.5:1 (0.08 → 0.20 m², 300 mm)** e **2:1 (0.09 → 0.18 m²,
  280 mm)**, com sintonia traseira distinta (45 Hz vs 43 Hz) para que a variante triangular não seja
  um clone acústico da quadrada.
- **Fresta de sintonia fechada por construção.** `BR-001` declarava `Fb = 30 Hz` com 250 mm de duto,
  cujo Helmholtz real dava **32.6 Hz**. O comprimento passou a ser resolvido pela **inversa de
  Helmholtz** (`0.307446 m`) para `Fb` físico = `Fb` declarado. Mesma técnica já usada no
  `rear_vent` do Planar. `BP4-001` (`0.156601 m`) e `BP6-P-001` (`0.195212 m` / `0.009880 m`)
  seguiram o mesmo critério.
- **`notes` higienizados.** Menção a ferramenta externa removida de `BR-001`; nenhum nome comercial
  de software simulador aparece nos dados de referência.

---

## 5. Formato obrigatório do arquivo

```json
{
  "id": "SEALED-001",
  "name": "...",
  "category": "sealed",
  "topology": "sealed",
  "contract": "GM-BFRD-01-v2",
  "driver": { "id": "BFRD-01", "spec_version": "1.0.1", "spec_hash": "<sha256>" },
  "environment": { "P0": {...}, "rho0": {...}, "c0": {...}, "T": {...} },
  "test_case": {
    "id": "TC-...",
    "excitation": { "type": "voltage", "value": {...}, "source_impedance": {...} },
    "frequency_grid": { "f_min_hz": 5, "f_max_hz": 500, "points": 300, "scale": "log" },
    "reference_frequencies_hz": [ 20, 30, 40, 80, 200 ]
  },
  "architecture": { "type": "sealed", "schema_version": "1.0", "geometry": { } },
  "derivation": { "alignment": "...", "closed_form": "...", "references": [ ], "notes": "..." },
  "expected": { "<métrica>": 0.0 },
  "tolerance": { "<métrica>": { "rel_pct": 0.05 } },
  "expected_hash": "<sha256 do JSON canônico de expected>",
  "notes": "..."
}
```

Regras verificadas pelo validador:

1. **Chaves obrigatórias** presentes e com o tipo correto.
2. **`environment` idêntico ao REF_ENV** (valor e unidade, sem exceção).
3. **`driver.spec_hash`** = SHA-256 do JSON canônico do bloco `params` do registro `BFRD-01.json`.
4. **`expected_hash`** = SHA-256 do JSON canônico de `expected`.
5. **`tolerance` tem exatamente as mesmas chaves de `expected`** (nenhuma métrica sem tolerância).
6. **`expected` é reproduzível pela fórmula fechada** declarada em `derivation`, dentro da tolerância.
7. **`geometry` é auto-consistente**: a sintonia calculada a partir do duto armazenado é igual a `Fb`
   declarada e a `expected.fb_*`.
8. **Planar nunca com flare nulo**: `mouth_area > throat_area` estritamente.

**JSON canônico** = chaves ordenadas recursivamente, sem espaços, UTF-8. `expected_hash` protege
contra edição manual silenciosa de um valor esperado.

---

## 6. Limites declarados (não são relaxamentos)

- **`f_qw` do Planar** usa a forma fechada de **área constante sobre a garganta**
  (`c0/(4·(L + (8/3π)·√(S_throat/π)))`). A expansão real desloca a ressonância no TMM/ABCD 1D, por
  isso a tolerância declarada nesse caso é **2%** — é a tolerância da *aproximação do modelo*,
  distinta das tolerâncias de aritmética (0.01%–0.1%) usadas nas demais métricas.
- **`Qtc` das seladas** herda a geometria congelada da v1.0: sob REF_ENV resulta `0.707229`
  (+0.017% do alvo `1/√2`) e `0.577150` (+0.034% de `1/√3`). O desvio é registrado, não escondido.
- **Fora do escopo do GM v1**: curvas completas de SPL/fase, `F3` de 4ª/6ª ordem por polinômio de
  Small, TMM completo, não-linearidades, térmica, CAD e BOM. O GM ancora **sintonia e derivadas de
  alinhamento**; a paridade de curva continua sendo responsabilidade do solver de referência.

---

## 7. Como rodar

```bash
node tests/bfrd-golden-master.test.js
```

Saída esperada: `status=ok` e `failed=0`. Qualquer divergência de física, de hash ou de schema sai
com código de erro diferente de zero.

O teste é **independente de `src/` e de `tools/bfrd-reference/`**: ele reimplementa apenas as
fórmulas fechadas listadas em `derivation`, de modo que uma regressão simultânea no app e no solver
não consiga mascarar a divergência.

---

## 8. Histórico

| Versão | Data | Mudança |
|---|---|---|
| `GM-BFRD-01-v1` | 2026-12-14 | Criação. 9 casos, 6 topologias, âncora movida de fixture comercial para `BFRD-01`; variante BP6 Série removida do contrato; planar com flare real e submodo selado; hashes de spec e de expectativa verificados. |
| `GM-BFRD-01-v2` | 2026-12-27 | Convergência atmosférica ISO 2533 (`ρ0 = 1.204085 kg/m³`, `c0 = 343.236761 m/s`, `Vas = 0.0289853875 m³`), correção cilíndrica `L + k·D` (`PAR-FOR-002`) e paridade de flare ABCD no Planar (`PAR-FOR-004`). |
