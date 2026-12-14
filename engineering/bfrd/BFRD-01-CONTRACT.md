# BFRD-01 — Contrato Formal de Entradas e Saídas

**Documento:** BFRD-01-CONTRACT
**Versão:** 1.0
**Status:** CONGELADO
**Data de congelamento:** 2026-12-12
**Depende de:** BFRD-01-SPEC v1.0 (congelada)
**Módulo:** BFRD-01 (satélite, fora de `src/`)

---

## 1. Escopo

Define exatamente o que entra e o que sai do solver de referência do
BFRD-01, em formato estável, versionável e consumível pelos testes do
BassForge Engineering Guardian. Não define a implementação interna.

### 1.1 Princípios

1. Independência: o solver de referência não importa nada de `src/`.
2. Determinismo: mesmas entradas → mesmas saídas.
3. Reprodutibilidade: toda saída carrega hashes de spec e contrato.
4. Sem estado global: função pura `f(entrada) → saída`.
5. Unidades SI explícitas.

---

## 2. Estrutura geral

```
{ driver, environment, architecture, test_case }
  →  { metadata, results, diagnostics }
```

---

## 3. Bloco `driver`

```json
{
  "driver": {
    "id": "BFRD-01",
    "spec_version": "1.0",
    "spec_hash": "<sha256 do BFRD-01-SPEC v1.0>",
    "params": {
      "Fs":  { "value": 30,       "unit": "Hz"  },
      "Re":  { "value": 5.8,      "unit": "ohm" },
      "Qes": { "value": 0.42,     "unit": "1"   },
      "Qms": { "value": 4.00,     "unit": "1"   },
      "Mms": { "value": 0.150,    "unit": "kg"  },
      "Sd":  { "value": 0.0330,   "unit": "m2"  },
      "Xmax": { "value": 0.010,    "unit": "m"   },
      "Le":  { "value": 0.0008,   "unit": "H"   },
      "BL":  { "value": 19.7599,  "unit": "T.m" }
    }
  }
}
```

Regras:
- Somente parâmetros primários.
- Unidades SI canônicas.
- `spec_hash` obrigatório.
- `nominal_impedance` e `rated_power_rms` não aparecem aqui.

---

## 4. Bloco `environment`

```json
{
  "environment": {
    "P0":   { "value": 101325, "unit": "Pa"    },
    "rho0": { "value": 1.2041, "unit": "kg/m3" },
    "c0":   { "value": 343.2,  "unit": "m/s"   },
    "T":    { "value": 20,     "unit": "degC"  }
  }
}
```

Regras:
- Se omitido, o solver usa exatamente estes valores.
- `T` é informativo (modelo v1.0 isotérmico).
- Aviso se `rho0`/`c0`/`T` inconsistentes com ar padrão a 20 °C.

---

## 5. Bloco `architecture`

Cabeçalho comum:

```json
{
  "architecture": {
    "type": "sealed | vented | bp4 | bp6_parallel | planar_horn | free_air",
    "schema_version": "1.0",
    "geometry": { }
  }
}
```

### 5.2 `free_air`

```json
{ "type": "free_air", "geometry": {} }
```

### 5.3 `sealed`

```json
{
  "type": "sealed",
  "geometry": {
    "Vb": { "value": 0.050, "unit": "m3" },
    "Ql": { "value": 7.0,   "unit": "1", "optional": true }
  }
}
```

### 5.4 `vented`

```json
{
  "type": "vented",
  "geometry": {
    "Vb": { "value": 0.070, "unit": "m3" },
    "Fb": { "value": 30,    "unit": "Hz" },
    "port": {
      "shape": "cylindrical | flared | slot | corner_triangle",
      "count": 1,
      "diameter": { "value": 0.10, "unit": "m" },
      "length":   { "value": 0.25, "unit": "m" },
      "k_factor": 0.732,
      "routing": "straight | L90 | side_firing",
      "wall_proximity": "free | wall | corner_1 | corner_2 | corner_3 | corner_4"
    },
    "Ql": { "value": 7.0, "unit": "1", "optional": true }
  }
}
```

`k_factor` é obrigatório e explícito. O solver não infere `k`.

### 5.5 `bp4`

```json
{
  "type": "bp4",
  "geometry": {
    "V_rear":  { "value": 0.040, "unit": "m3" },
    "V_front": { "value": 0.020, "unit": "m3" },
    "Fb":      { "value": 60,    "unit": "Hz" },
    "port":    { },
    "Ql":      { "value": 7.0,   "unit": "1", "optional": true }
  }
}
```

### 5.6 `bp6_parallel`

> A variante **BP6 Série** foi descontinuada na v1.1.0 e removida deste contrato.
> Não deve reaparecer em UI, solver, física, CAD, presets, dados de referência ou testes
> sem uma decisão de arquitetura documentada e aprovada. O `type` série é erro explícito.

```json
{
  "type": "bp6_parallel",
  "geometry": {
    "V_rear":  { "value": 0.030, "unit": "m3" },
    "V_front": { "value": 0.030, "unit": "m3" },
    "Fb_rear":  { "value": 45, "unit": "Hz" },
    "Fb_front": { "value": 90, "unit": "Hz" },
    "port_rear":  { },
    "port_front": { },
    "Ql": { "value": 7.0,   "unit": "1", "optional": true }
  }
}
```

### 5.7 `planar_horn`

```json
{
  "type": "planar_horn",
  "geometry": {
    "V_rear":      { "value": 0.020, "unit": "m3" },
    "throat_area": { "value": 0.005, "unit": "m2" },
    "mouth_area":  { "value": 0.050, "unit": "m2" },
    "length":      { "value": 0.30,  "unit": "m"  },
    "flare_type":  "conical | exponential | tractrix",
    "rear_vent":   { },
    "Ql":          { "value": 7.0,   "unit": "1", "optional": true }
  }
}
```

Regras gerais:
- Campos obrigatórios não podem faltar.
- `schema_version` obrigatório.
- `port` é sub-schema reutilizável.
- Geometrias não suportadas na v1.0 → erro explícito.

---

## 6. Bloco `test_case`

```json
{
  "test_case": {
    "id": "TC-SEALED-001",
    "excitation": {
      "type": "voltage | current | power",
      "value": { "value": 2.83, "unit": "V" },
      "source_impedance": { "value": 0.0, "unit": "ohm" }
    },
    "frequency_grid": {
      "type": "log | linear | explicit",
      "start": { "value": 1,    "unit": "Hz" },
      "stop":  { "value": 1000, "unit": "Hz" },
      "points": 900
    },
    "reference_frequencies": [
      { "value": 20,  "unit": "Hz" },
      { "value": 30,  "unit": "Hz" },
      { "value": 40,  "unit": "Hz" },
      { "value": 80,  "unit": "Hz" },
      { "value": 200, "unit": "Hz" }
    ],
    "outputs_requested": [
      "spl_rel", "spl_abs", "excursion", "impedance",
      "air_velocity", "group_delay", "power_elec", "power_acoustic"
    ]
  }
}
```

---

## 7. Bloco `results`

```json
{
  "results": {
    "freq_hz": [ ],
    "spl_rel_db": [ ],
    "spl_abs_db": [ ],
    "excursion_m": [ ],
    "impedance": [ { "re": 0.0, "im": 0.0 } ],
    "air_velocity_m_s": [ ],
    "group_delay_ms": [ ],
    "power_elec_w": [ ],
    "power_acoustic_w": [ ],
    "resonances_hz": [ { "freq": 0.0, "type": "impedance_peak" } ],
    "reference_points": {
      "20":  { "spl_rel_db": 0.0, "excursion_m": 0.0 },
      "30":  { "spl_rel_db": 0.0, "excursion_m": 0.0 },
      "40":  { "spl_rel_db": 0.0, "excursion_m": 0.0 },
      "80":  { "spl_rel_db": 0.0, "excursion_m": 0.0 },
      "200": { "spl_rel_db": 0.0, "excursion_m": 0.0 }
    }
  }
}
```

---

## 8. Bloco `diagnostics`

```json
{
  "diagnostics": {
    "status": "ok | warning | error",
    "messages": [
      { "level": "warning", "code": "ENV_T_MISMATCH", "text": "..." }
    ],
    "consistency_checks": [
      { "id": "T3.1", "passed": true, "expected": 0.38009, "actual": 0.38009 }
    ]
  }
}
```

Status `error` ⇒ resultados ausentes ou parciais.
O solver executa T3.1–T3.10 internamente antes de simular.

---

## 9. Bloco `metadata`

```json
{
  "metadata": {
    "spec_version": "1.0",
    "spec_hash": "<sha256>",
    "contract_version": "1.0",
    "contract_hash": "<sha256>",
    "solver_version": "1.0.0",
    "solver_commit": "<git sha>",
    "timestamp_utc": "2026-12-12T00:00:00Z",
    "deterministic": true,
    "results_hash": "<sha256 do JSON canônico de results>"
  }
}
```

---

## 10. Formato de serialização

- JSON canônico: chaves em ordem alfabética, sem espaços supérfluos,
  UTF-8, terminador `\n`.
- Números: 12 dígitos significativos, notação científica quando
  `|x| < 1e-3` ou `|x| ≥ 1e6`.
- Hash do JSON canônico (sha256) registrado em `metadata.results_hash`.

---

## 11. Compatibilidade com o BassForge atual

| Recurso BassForge | Coberto? | Como |
|---|---|---|
| Selada | Sim | `architecture.type = "sealed"` |
| Dutada | Sim | `architecture.type = "vented"` |
| BP4 | Sim | `architecture.type = "bp4"` |
| BP6 Paralela | Sim | `architecture.type = "bp6_parallel"` |
| Planar Horn | Sim | `architecture.type = "planar_horn"` |
| Free-Air | Sim | `architecture.type = "free_air"` |
| Múltiplos drivers (1x–16x) | v1.1 | Fora do escopo v1.0 |
| `k_factor` de duto | Sim | Explícito, não inferido |
| `j·ω·Le` na impedância | Sim | Incluído em `impedance` complexa |
| Room Gain / Cabin Gain | Não | Fora do escopo |
| Filtros HPF/LPF | Não | Fora do escopo |
| Compressão térmica `ΔT` | Não | Fora do escopo |
| EPDR / SOA / cabos | Não | Fora do escopo |
| WoodLock CAD | Não | Fora do escopo |

---

## 12. Critério de congelamento da v1.0

- [x] Schema de `driver` confirmado;
- [x] Schema de `environment` confirmado;
- [x] Schemas de `architecture` (7 topologias na v1.0; 6 a partir da v1.1.0) confirmados;
- [x] Schema de `test_case` confirmado;
- [x] Formato de `results` confirmado;
- [x] Formato de `diagnostics` confirmado;
- [x] Bloco `metadata` confirmado;
- [x] Regras de serialização aceitas;
- [x] Tabela de compatibilidade aceita.

Congelado em 2026-12-12. Alterações exigem nova versão.
