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

---

## 13. Adendo v1.1 — Módulo 1: Contrato de Excitação e Grandezas Físicas

**Status:** EM VALIDAÇÃO (Módulo 1 — satélite `tools/bfrd-reference/`)
**Escopo:** Define a semântica matemática e dimensional de excitação, impedância de fonte e grandezas físicas de saída em unidades SI. Não altera `src/` nem reescreve topologias nesta etapa.

### 13.1 Excitação (`test_case.excitation`) e Impedância da Fonte ($R_g$)

1. **Coerência tipo × unidade (obrigatória em `io.js`):**
   - `voltage` $\rightarrow$ `value.unit === "V"` ($V_{\text{source,rms}} \ge 0$)
   - `current` $\rightarrow$ `value.unit === "A"` ($I_{\text{rms}} \ge 0$)
   - `power` $\rightarrow$ `value.unit === "W"` ($P_{\text{ref}} > 0$)
   - `source_impedance` (opcional, padrão `0 ohm`): quando presente, exige `unit === "ohm"` e valor finito $R_g \ge 0$.
2. **Modo `voltage` ($V_{\text{source,rms}}$):**
   $$I(f) = \frac{V_{\text{source,rms}}}{Z_e(f) + R_g}, \qquad V_{\text{term}}(f) = I(f)\,Z_e(f), \qquad P_{\text{elec}}(f) = |I(f)|^2 \operatorname{Re}\{Z_e(f)\}$$
3. **Modo `power` (1A — Potência nominal de referência sobre $R_e$):**
   $$V_{\text{source,rms}} = \sqrt{P_{\text{ref}}\,R_e}, \qquad I(f) = \frac{V_{\text{source,rms}}}{Z_e(f) + R_g}, \qquad P_{\text{elec}}(f) = |I(f)|^2 \operatorname{Re}\{Z_e(f)\}$$
   - `power` define a tensão RMS de Thévenin da fonte equivalente sobre $R_e$, **não** potência ativa constante em todas as frequências.
4. **Modo `current` (Fonte ideal de corrente $I_{\text{rms}}$):**
   $$I(f) = I_{\text{rms}}, \qquad V_{\text{term}}(f) = I_{\text{rms}}\,Z_e(f), \qquad V_{\text{compliance}}(f) = I_{\text{rms}}\,(Z_e(f) + R_g)$$
   - `source_impedance` **não altera** a corrente ideal imposta. Quando $R_g > 0$, o solver deve emitir diagnóstico `CURRENT_SOURCE_RG_IGNORED` explicando que $R_g$ não foi incorporado ao modelo de corrente e distinguindo a tensão nos terminais do driver ($V_{\text{term}}$) da tensão de conformidade requerida da fonte ($V_{\text{compliance}}$).

### 13.2 Grandezas Físicas Unificadas (2A — SI)

- `velocity_m_s`: amplitude RMS de velocidade $|v_{\text{rms}}(f)|$ ($\text{m/s}$).
- `excursion_m`: deslocamento RMS físico $x_{\text{rms}}(f) = \frac{|v_{\text{rms}}(f)|}{2\pi f}$ ($\text{m}$). **Proibido** publicar velocidade em `excursion_m`.
- `excursion_peak_m`: deslocamento de pico $x_{\text{peak}}(f) = \sqrt{2}\,x_{\text{rms}}(f)$ ($\text{m}$). **Toda comparação mecânica com $X_{\max}$ deve usar `excursion_peak_m`.**
- `spl_abs_db` e `power_acoustic_w` (**modelo de fonte compacta em campo distante, hemisférico $2\pi$, a $r = 1\,\text{m}$**, $p_{\text{ref}} = 20\,\mu\text{Pa}$):
  $$p_{\text{rms}}(f) = \frac{\rho_0\,\omega\,|U_{\text{total}}(f)|}{2\pi r}, \qquad \text{SPL}_{\text{abs}}(f) = 20\log_{10}\!\left(\frac{p_{\text{rms}}(f)}{20\times 10^{-6}}\right), \qquad P_{\text{ac}}(f) = \frac{\rho_0\,\omega^2\,|U_{\text{total}}(f)|^2}{2\pi c_0}$$
  - **Hipóteses explícitas de validade:** dimensões da fonte pequenas frente ao comprimento de onda ($ka \ll 1$) e coerência de fase na soma $U_{\text{total}} = U_{\text{cone}} + U_{\text{port}}$. Não constitui solução universal para qualquer geometria ou alta frequência.
  - **Passividade no domínio aplicável:** $0 \le P_{\text{ac}}(f) \le P_{\text{elec}}(f)$.
- `spl_rel_db`: $\text{SPL}_{\text{abs}}(f) - \text{SPL}_{\text{abs}}(f_{\text{ref}})$.
- **Campos não suportados / não calculados:** devem retornar `null` acompanhado de mensagem diagnóstica explícita (`OUTPUT_UNSUPPORTED`), nunca `0` fictício nem cópia de `spl_rel_db` em `spl_abs_db`.

### 13.3 Identidades Dimensionais T3.9 (`consistency.js`)

`T3.9` verifica numericamente em SI (com tolerância `TOL.DIMENSIONAL = 1e-3`) três identidades adimensionais das relações Thiele-Small:
$$\omega_s^2 M_{ms} C_{ms} = 1, \qquad \frac{V_{as}}{\rho_0 c_0^2 C_{ms} S_d^2} = 1, \qquad \frac{Q_{es}\,BL^2}{R_e\sqrt{M_{ms}/C_{ms}}} = 1$$
Este check confirma consistência dimensional e algébrica dos parâmetros T/S em SI; não substitui a validação física independente de cada topologia de caixa.

---

## 14. Adendo v1.2 — Módulo 2: Free-Air e Sealed no Circuito Eletromecânico Completo

**Status:** IMPLEMENTADO (Módulo 2 — satélite `tools/bfrd-reference/`)
**Escopo:** Atualiza `physics/free-air.js`, `physics/sealed.js` e `solver.js` para resolver o circuito eletromecânico completo conforme o Adendo v1.1 (§13), corrigindo `BF-AUD-001` a `BF-AUD-004` nessas duas topologias. Não altera `src/` nem as demais topologias (`vented.js`, `bp4.js`, `bp6.js`, `planar-horn.js`).

### 14.1 Formulação Eletromecânica Unificada

Para o ramo mecânico efetivo $(M_{ms}, C_{ms,\text{eff}}, R_{ms,\text{eff}})$ (em `free_air`: $C_{ms,\text{eff}}=C_{ms}$, $R_{ms,\text{eff}}=R_{ms}$; em `sealed`: $C_{ms,\text{eff}}=C_{ms}C_{ab}/(C_{ms}+C_{ab})$ e $R_{ms,\text{eff}}=R_{ms}+1/(\omega_{F_s}C_{ab}Q_L)$):
$$Z_m(\omega) = R_{ms,\text{eff}} + j\left(\omega M_{ms} - \frac{1}{\omega C_{ms,\text{eff}}}\right), \qquad Z_e(\omega) = R_e + j\omega L_e + \frac{BL^2}{Z_m(\omega)}$$
A excitação (`voltage`, `current` ou `power` + $R_g$) é resolvida por `excitation.resolveExcitationAtFreq(excNorm, Ze, Re)`, fornecendo o fasor de corrente $I(\omega)$ e $P_{\text{elec}}(\omega) = |I(\omega)|^2 \operatorname{Re}\{Z_e(\omega)\}$.

A partir de $I(\omega)$:
- **Velocidade complexa RMS:** $v(\omega) = \dfrac{BL\,I(\omega)}{Z_m(\omega)}$, publicada em `velocity_m_s` como $|v(\omega)|$.
- **Deslocamento RMS e de pico (`excursion_kind = "rms_displacement"`):**
  $$x_{\text{rms}}(\omega) = \frac{|v(\omega)|}{\omega}, \qquad x_{\text{peak}}(\omega) = \sqrt{2}\,x_{\text{rms}}(\omega)$$
  publicados em `excursion_m` e `excursion_peak_m` (tanto em `results` quanto em `reference_points`).
- **Pressão acústica e radiação hemisférica compacta $2\pi$ ($r = 1\,\text{m}$):**
  $$p(\omega) = j\,\frac{\rho_0\,\omega\,S_d}{2\pi r}\,v(\omega), \qquad \text{SPL}_{\text{abs}}(\omega) = 20\log_{10}\!\left(\frac{|p(\omega)|}{20\,\mu\text{Pa}}\right), \qquad \text{SPL}_{\text{rel}}(\omega) = \text{SPL}_{\text{abs}}(\omega) - \text{SPL}_{\text{abs}}(1000\,\text{Hz})$$
  $$P_{\text{ac}}(\omega) = \frac{\rho_0\,\omega^2\,(S_d\,|v(\omega)|)^2}{2\pi\,c_0}$$
- **Group delay acústico:** $\tau_g(\omega) = -\dfrac{d\angle p(\omega)}{d\omega}$ (diferença finita central com *unwrap* mínimo), substituindo a fase anterior de $Z_e(\omega)$.
- **Velocidade de duto (`air_velocity_m_s`):** retorna `null` com diagnóstico único `OUTPUT_UNSUPPORTED` em `free_air` e `sealed`.
- **Fonte de corrente com $R_g > 0$:** emite o diagnóstico `CURRENT_SOURCE_RG_IGNORED` uma única vez por execução.

---

## 15. Adendo v1.3 — Módulo 3: Bass-Reflex (4ª Ordem Acoplada)

**Status:** IMPLEMENTADO (Módulo 3 — satélite `tools/bfrd-reference/physics/vented.js`)
**Escopo:** Integra `excitation.js` (`voltage`, `current`, `power` + $R_g$), `quantities.js` (`excursion_m`, `excursion_peak_m`, `velocity_m_s`, `spl_abs_db`, `power_acoustic_w` em modelo compacto hemisférico $2\pi$ a $1\,\text{m}$) e perdas viscosas + radiação no duto. Não altera `src/` nem `bp4.js`/`bp6.js`/`planar-horn.js`.

### 15.1 Parâmetros Acústicos e Perdas do Duto

- **Massa acústica e correção de extremidade:** $L_{p,\text{eff}} = L_p + k\sqrt{S_{p,\text{each}}}$, $M_{ap} = \rho_0 L_{p,\text{eff}} / S_{p,\text{total}}$.
- **Resistência de radiação do duto:** $R_{ap,\text{rad}}(\omega) = \dfrac{\rho_0 c_0 (k a)^2}{2\,S_{p,\text{total}}}$, $k = \omega/c_0$, $a = d/2$.
- **Resistência viscosa de camada-limite ($\mu = 1.82\times 10^{-5}\,\text{Pa}\cdot\text{s}$):**
  $$R_{ap,\text{visc}}(\omega) = \frac{\sqrt{2\rho_0 \mu \omega}\,(L_p + 2a)}{S_{p,\text{total}}\,a}$$
  (opt-in via `port.viscous_losses = true`; padrão `false` para manter paridade de limite com `bp4.js`/`bp6.js` até o Módulo 4).
- **Vazamento paralelo da caixa:** $R_{\text{leak}} = Q_L / (\omega_b C_{ab,\text{ac}})$, com $C_{ab,\text{ac}} = V_b / (\rho_0 c_0^2)$ e $\omega_b = 1/\sqrt{M_{ap} C_{ab,\text{ac}}}$.

### 15.2 Radiação Coerente e Grandezas de Saída

- Acoplamento: $Z_{ap} = (R_{ap,\text{rad}} + R_{ap,\text{visc}}) + j\omega M_{ap}$, $Y_{\text{box}} = R_{\text{leak}}^{-1} + j\omega C_{ab,\text{ac}} + Z_{ap}^{-1}$, $Z_m = R_{ms} + j(\omega M_{ms} - (\omega C_{ms})^{-1}) + S_d^2 / Y_{\text{box}}$.
- Excitação resolvida por `excitation.resolveExcitationAtFreq(excNorm, Ze, Re)`.
- Soma coerente de vazões volumétricas ($ka \ll 1$): $U_{\text{tot}} = U_{\text{cone}} + U_{\text{port}}$, com $p(\omega) = j\frac{\rho_0\omega}{2\pi r}U_{\text{tot}}$ ($r = 1\,\text{m}$), $\text{SPL}_{\text{abs}}$, $\text{SPL}_{\text{rel}}$ (ref. $1000\,\text{Hz}$), $P_{\text{ac}}$, `air_velocity_m_s = |U_port| / Sp_total`, `excursion_m`, `excursion_peak_m` e `velocity_m_s`.

---

## 16. Adendo v1.4 — Módulo 4: BP4, BP6 Paralela e Planar Horn

**Status:** IMPLEMENTADO (Módulo 4 — satélite `tools/bfrd-reference/physics/bp4.js`, `bp6.js`, `planar-horn.js`)
**Escopo:** Harmoniza as três topologias restantes às convenções dos Módulos 2/3: `excitation.js` (`voltage`, `current`, `power` + $R_g$), `quantities.js` (velocidade RMS, deslocamento RMS/pico, SPL absoluto e potência acústica no modelo compacto hemisférico $2\pi$ a $r = 1\,\text{m}$), perdas viscosas opt-in nos dutos (`viscous_losses = true`) e diagnósticos deduplicados. Não altera `src/`.

### 16.1 BP4

- Câmaras: traseira selada $Z_r = [R_{\text{leak},r}^{-1} + j\omega C_{ab,r}]^{-1}$, com $C_{ab,r} = V_r/(\rho_0 c_0^2)$ e $R_{\text{leak},r} = Q_L / (\omega_{cR} C_{ab,r})$, $\omega_{cR} = 2\pi F_s\sqrt{1+V_{as}/V_r}$ (mesma convenção de amortecimento do motor BP do app); frontal dutada $Z_f = [R_{\text{leak},f}^{-1} + j\omega C_{ab,f} + Z_{ap,f}^{-1}]^{-1}$, $R_{\text{leak},f} = Q_L/(\omega_b C_{ab,f})$, $\omega_b$ calculado por $M_{ap}C_{ab,f}$ (prevalecendo sobre `geometry.Fb` nominal).
- Duto: $Z_{ap} = (R_{ap,\text{rad}} + R_{ap,\text{visc}}) + j\omega M_{ap}$; viscosa opt-in via `port.viscous_losses = true` (padrão `false`).
- Carga: $Z_m = R_{ms} + j(\omega M_{ms} - (\omega C_{ms})^{-1}) + S_d^2(Z_r + Z_f)$; $v = BL\,I/Z_m$; $x_{\text{rms}} = |v|/\omega$; $x_{\text{peak}} = \sqrt{2}\,x_{\text{rms}}$.
- Radiação externa apenas pelo duto frontal: $U_{\text{port}} = p_f/Z_{ap,f}$, $p_f = S_d v Z_f$; `spl_abs_db` e `power_acoustic_w` pelo modelo compacto $2\pi$; `spl_rel_db = spl_abs_db(f) − spl_abs_db(1000\,\text{Hz})`; `air_velocity_m_s = |U_port|/S_{p,\text{total}}`.

### 16.2 BP6 Paralela

- Duas câmaras dutadas em paralelo: $Z_x = [R_{\text{leak},x}^{-1} + j\omega C_{ab,x} + Z_{ap,x}^{-1}]^{-1}$, $x \in \{r, f\}$, $R_{\text{leak},x} = Q_L/(\omega_{b,x} C_{ab,x})$, $\omega_{b,x}$ calculados de $M_{ap,x}C_{ab,x}$; viscosa opt-in em cada duto.
- $U_{p,r} = p_r/Z_{ap,r}$ (com $p_r = -S_d v Z_r$), $U_{p,f} = p_f/Z_{ap,f}$ (com $p_f = +S_d v Z_f$); radiação externa coerente $U_{\text{out}} = U_{p,f} + U_{p,r}$; `air_velocity_m_s` (duto frontal) e `air_velocity_rear_m_s` (duto traseiro) expostos separadamente.
- Caso degenerado simétrico (câmaras e dutos idênticos ⇒ $U_{p,r} = -U_{p,f}$): `spl_rel_db` limitado ao piso de representação $10^{-30}$ ($-600\,\text{dB}$) e diagnóstico `BP6_DEGENERATE_CANCELLATION` com `floor_db = -600`; `spl_abs_db` e `power_acoustic_w` permanecem finitos (piso numérico).

### 16.3 Planar Horn / Euclides

- Guia de onda 1D ABCD com atenuação visco-térmica Kirchhoff-Benade + perdas $Q_t$ (20 quadrado / 24 triângulo) e radiação de boca $2\pi$ (Beranek); câmara traseira selada ($R_{\text{leak}} = Q_L/(\omega_{cR}C_{ab})$) ou ventilada ($R_{\text{leak}} = Q_L/(\omega_{b}C_{ab})$ + duto traseiro com radiação pura e viscosa opt-in `viscous_losses = true`).
- Acoplamento square (duto traseiro irradia no plano da boca) vs triangle/Euclides (duto traseiro acopla na garganta do guia); saída coerente $U_{\text{out}}$; `spl_abs_db`, `power_acoustic_w`, `spl_rel_db` (ref. $1000\,\text{Hz}$), `excursion_m`, `excursion_peak_m`, `velocity_m_s`.
- Em câmara traseira **selada** não existe duto traseiro: `air_velocity_m_s = null` em `results` e `reference_points`, com diagnóstico único `OUTPUT_UNSUPPORTED` (`field = "air_velocity_m_s"`).

### 16.4 Invariantes de Validação do Módulo 4

- Excitação `voltage`, `power` e `current` (+ $R_g$): em `current` com $R_g > 0$, diagnóstico único `CURRENT_SOURCE_RG_IGNORED` e invariância a $R_g$; `power` 1 W equivale a `voltage` $\sqrt{R_e}$.
- Passividade: $0 \le P_{\text{ac}}(f) \le P_{\text{elec}}(f)$ em toda a grade nas três topologias e nos três modos de excitação.
- Paridade de limite com `vented` mantida quando `viscous_losses = true` em ambos (BP4 com $V_r \to \infty$ ⇒ vented($V_f$); BP6 com $V_r \to \infty$ ⇒ vented($V_f$)).
- Testes: `tests/bfrd-module4-bandpass-planar.test.js`.

---

## 17. Adendo v2.0 — Baseline `GM-BFRD-01-v2` (2026-12-27)

Consolidação das seis atualizações físicas e contratuais da linha `v2.0` (branch `release/v2.0`, mantendo `base = "1.0"` e `solver_contract_version = "1.0"`):

1. **`WP-18` (Atmosfera Padrão Científica Global — ISO 2533 / IEC / NIST @ 20 °C):** `P0 = 101325 Pa`, `T = 20 °C`, `rho0 = 1.204085 kg/m³`, `c0 = 343.236761 m/s`, `BFRD-01 Vas = 28.985382 L`.
2. **`PAR-FOR-005` & `PAR-FOR-006` (Perda paralela `QL` em selada):** admitância paralela ancorada em `Fc` em `sealed.js` / `free-air.js` e `03d-physics-curves.js` (paridade App × Satélite `5.38e-14%` em `QL = 7`).
3. **`PAR-FOR-001` / `FA-CRIT-01` (Indutância `Z_Le(jω)` na corrente motriz):** `evalInductanceTransfer` em `03d-physics-curves.js` (`bass-reflex`, `sealed`, `free-air`) e `analyzeTransferAlignment` (`03c-physics-solver.js`) + Wizard F6 (`09-shell-wizard.js`). Paridade @ `1 kHz` (`Le = 0.8 mH`): `ΔG4 = -0.0000 dB`, `ΔXpk = 0.0050%`.
4. **`PAR-FOR-002` (Correção de extremidade de dutos circulares `k · D`):** unificada entre `03a-auto-design-ports.js`, `vented.js`, `bp4.js`, `bp6.js`, `tests/bfrd-golden-master.test.js` e fixtures `BR-001`, `BP4-001`, `BP6-P-001` (`expected_hash` preservados, erro `0.00e+0%`).
5. **`FA-CRIT-02` (`spl_rel_db` desacoplado de `1000 Hz`):** `splRefPassband2Pi` em `quantities.js` aplicado aos 5 solvers satélites (`BP4-001 @ 60 Hz = +4.9814 dB`, `@ 1 kHz = -50.9701 dB`).
6. **`PAR-FOR-004` (Planar Horn flare ABCD + `Z0_mouth`):** segmentação ABCD (`M = 16`) para `flare_type` (`conical` / `exponential`) e `Z0_mouth = ρ0·c0 / S_mouth` em `planar-horn.js`; radiação de boca mantém `'beranek'` como default e `'exact'` (Bessel/Struve, `WP-13`) como opt-in.
