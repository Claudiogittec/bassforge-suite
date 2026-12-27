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
