# BassForge Assembly Engine v1.0 — Especificação Arquitetural

> **Decisão Arquitetural:** FreeCAD 1.1 (`C:\Program Files\FreeCAD 1.1\bin\freecadcmd.exe`) é o **único motor geométrico** do BassForge Assembly Agent.
> **Regra de Ouro:** O agente só pode ensinar ou publicar uma sequência de montagem depois que o FreeCAD/OpenCASCADE comprovar matematicamente que ela é geometricamente executável.

## 1. Arquitetura

```
Template de Molde (ex.: sealed_rect_1sub_normal.py)
        │  emite AssemblySpec (cotas A, B, C, t, peças, dependências, vetor de inserção)
        ▼
engine.py (FreeCAD 1.1 / OpenCASCADE B-Rep)
        │  constrói sólidos reais Part.*
        │  executa provas P-01 .. P-05
        ├──► PASS: exporta .FCStd (montada + explodida 45%), .step, JSON de provas e guia passo a passo
        └──► FAIL: bloqueia sequência e vista explodida (emite apenas relatório de falhas)
```

- **Sem segundo motor CAD:** não duplica OpenCASCADE em JS/WebGL.
- **Sem duplicar acústica:** recebe dimensões físicas (`A, B, C, t, cutout_d, driver_outer_d, driver_depth`) prontas do projeto ou do caso canônico.
- **Conversão de coordenadas:**
  - PGS (entrada): `X = largura`, `Y = altura`, `Z = profundidade`
  - FreeCAD (B-Rep): `X_fc = X_pgs`, `Y_fc = Z_pgs`, `Z_fc = Y_pgs` (caixa apoiada em `Z_fc = 0`).

## 2. Contrato de Entrada (`AssemblySpec`)

```json
{
  "template_id": "01_sealed_rect_1sub_normal",
  "reference_dir": "01_CAIXA_SELADA/Retangulo/1SUB/NORMAL",
  "dimensions": { "A": 500, "B": 340, "C": 240, "t": 18 },
  "driver": {
    "cutout_d": 280,
    "driver_outer_d": 312,
    "driver_depth": 145,
    "cx_ratio": 0.38,
    "cy_ratio": 0.50,
    "mounting": "normal"
  },
  "steps": [
    {
      "step": 1,
      "id": "P_BASE",
      "label": "Base Inferior",
      "kind": "mdf",
      "expected_size_pgs": [536, 18, 240],
      "origin_pgs": [0, 0, 18],
      "explode_vec": [0, -1, 0],
      "explode_dist": 180,
      "depends_on": []
    }
  ]
}
```

## 3. As 5 Provas Obrigatórias no OpenCASCADE (`P-01..P-05`)

| Prova | Critério matemático | Tolerância |
|---|---|---|
| **P-01 — Fidelidade ao molde e volume interno** | `BoundBox` de cada sólido MDF bate com `expected_size_pgs` e o volume interno livre é `A × B × C` | `<= 0.05 mm` |
| **P-02 — Zero colisão booleana (todos os passos)** | Para cada par `(i, j)` presente até o passo `k`: `s_i.common(s_j).Volume` | `<= 0.1 mm³` |
| **P-03 — Contato real de colagem** | Para cada peça do passo `k` e cada `dep` em `depends_on`: área total de interseção de faces coplanares (distância `<= 0.05 mm`) | `> 0.0 mm²` |
| **P-04 — Caminho de inserção livre** | Ao transladar a peça do passo `k` ao longo de `explode_vec × explode_dist × α` para `α ∈ [1.0, 0.75, 0.5, 0.25, 0.05]`, `s_k(α).common(s_prev).Volume` | `<= 0.1 mm³` |
| **P-05 — Envelope externo da caixa MDF** | União dos `BoundBox` das peças `kind == "mdf"` igual a `[0..F] × [0..E] × [0..C+2t]` (PGS) | `<= 0.05 mm` |

## 4. Regra de Bloqueio

- `all_proofs_passed = (P-01 && P-02 && P-03 && P-04 && P-05)`
- Se `all_proofs_passed == False`:
  - `assembly_guide` retorna `[]` (vazio) e `status = "BLOCKED"`.
  - O arquivo explodido não é aprovado para ensino/publicação.
- Se `all_proofs_passed == True`:
  - `status = "PROVEN"` e o guia passo a passo + `.FCStd` (montada e explodida) + `.step` + JSON de provas são emitidos.

## 5. Status Congelado — Família `01_CAIXA_SELADA` (`8/8 PROVEN`)

Todos os 8 moldes de referência de `C:\Users\Dinalli\Desktop\BassForge\IMAGENS\01_CAIXA_SELADA\` foram reproduzidos em FreeCAD 1.1.4 e aprovados em `P-01..P-05`:

| # | `template_id` | Pasta de Referência | Peso MDF | Provas | Status |
|---|---|---|---|---|---|
| 1 | `01_sealed_rect_1sub_normal` | `Retangulo/1SUB/NORMAL` | `10.29 kg` | `P-01..P-05` | `PROVEN` |
| 2 | `02_sealed_rect_1sub_inverted` | `Retangulo/1SUB/INVERTIDA` | `10.29 kg` | `P-01..P-05` | `PROVEN` |
| 3 | `03_sealed_rect_2sub_normal` | `Retangulo/2SUBS/NORMAL` | `15.88 kg` | `P-01..P-05` | `PROVEN` |
| 4 | `04_sealed_rect_2sub_inverted` | `Retangulo/2SUBS/INVERTIDA` | `15.88 kg` | `P-01..P-05` | `PROVEN` |
| 5 | `05_sealed_trap_1sub_normal` | `Trapezio/1SUB/NORMAL` | `10.40 kg` | `P-01..P-05` | `PROVEN` |
| 6 | `06_sealed_trap_1sub_inverted` | `Trapezio/1SUB/INVERTIDA` | `10.40 kg` | `P-01..P-05` | `PROVEN` |
| 7 | `07_sealed_trap_2sub_normal` | `Trapezio/2SUBS/NORMAL` | `16.06 kg` | `P-01..P-05` | `PROVEN` |
| 8 | `08_sealed_trap_2sub_inverted` | `Trapezio/2SUBS/INVERTIDA` | `16.06 kg` | `P-01..P-05` | `PROVEN` |

**Nota física validada pelo OpenCASCADE:** nas variantes trapezoidais, o `P_TOP` não pode descer estritamente na vertical `[0, 1, 0]` porque seu chanfro traseiro colide com a `P_REAR` inclinada (`12.769 mm³` em `α = 0.05`). O vetor de inserção aprovado pelo motor é `[0, cos(θ), sin(θ)]` (descida diagonal acompanhando o ângulo traseiro).

## 6. Matriz Congelada Completa — `50/50` Moldes de Referência (`PROVEN`)

Todas as 7 famílias de gabinetes de `C:\Users\Dinalli\Desktop\BassForge\IMAGENS\` foram reproduzidas e aprovadas em `P-01..P-05` no FreeCAD 1.1.4 OpenCASCADE:

| Família | Variantes Únicas | Resumo JSON | Status |
|---|---|---|---|
| `01_CAIXA_SELADA` | `8` (`Retangulo`/`Trapezio` × `1SUB`/`2SUBS` × `NORMAL`/`INVERTIDA`) | `01_sealed_family_summary.json` | **`8/8 PROVEN`** |
| `02_CAIXA_DUTADA` | `20` (`Redondo`, `Slot H`, `Slot V`, `Triangulo`, `Duto Único Redondo/Vert` — pasta `Retângulo` tem SHA-256 idêntico a `Retangulo`) | `02_vented_family_summary.json` | **`20/20 PROVEN`** |
| `03_BANDPASS_4_ORDEM` | `6` (`2` Slot Ret. + `4` Redondo Ret./Trap.) | `03_04_bandpass_family_summary.json` | **`6/6 PROVEN`** |
| `04_BANDPASS_6_ORDEM_PARALELO` | `6` (`2` Slot Ret. + `4` Redondo Ret./Trap.) | `03_04_bandpass_family_summary.json` | **`6/6 PROVEN`** |
| `06_BAFFLE_PLANAR_HORN_QUADRADO` | `4` (`Retangulo`/`Trapezio` × `1SUB`/`2SUB`) | `06_08_planar_freeair_summary.json` | **`4/4 PROVEN`** |
| `07_BAFFLE_PLANAR_HORN_TRIANGULO` | `4` (`Retangulo`/`Trapezio` × `1SUB`/`2SUB`) | `06_08_planar_freeair_summary.json` | **`4/4 PROVEN`** |
| `08_BAFFLE_INFINITO_FREE_AIR` | `2` (`1SUB`/`2SUB`) | `06_08_planar_freeair_summary.json` | **`2/2 PROVEN`** |
| **Total de Gabinetes** | **`50`** | **4 resumos / 50 relatórios** | **`50/50 PROVEN`** |

Artefatos CAD (`.FCStd` montada + explodida 45% e `.step`) gerados fora do Git em `C:\Users\Dinalli\Desktop\BassForge\BassForge_CAD_Biblioteca\09_Assembly_Engine_v1\`.
