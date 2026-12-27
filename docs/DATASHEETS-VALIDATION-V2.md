# Validação Cruzada com Datasheets Oficiais — BassForge `v2.0.0`

**Data:** 2026-12-27
**Base:** `v2.0.0` (commit `f151881`, `GM-BFRD-01-v2`, atmosfera ISO 2533 @ `20 °C`: `ρ0 = 1.204085 kg/m³`, `c0 = 343.236761 m/s`)
**Fonte:** 10 PDFs oficiais em `DataSheets/` (`6PEV13`, `8CLA64`, `10NW76`, `12FG100`, `15TBW100`, `18PS100`, `21SW115`, `PA460-8`, `15SW3A`, `15SWT2200`).

---

## 1. Cadastro no Catálogo (`src/data/drivers-catalog.json`)

- **Total após atualização:** **`1.070`** drivers (`260.994 B`, teto Guardian `358.400 B`).
- **Enriquecido:** `id = 172` (`B&C Speakers 21SW115`) recebeu `hvc = 34 mm` e `hgap = 14 mm`.
- **Adicionados (`origin: "datasheet"`, `DRV-A`):**
  - `1064` — `B&C Speakers 6PEV13 (8 Ω)` (6,5")
  - `1065` — `B&C Speakers 8CLA64 (8 Ω)` (8")
  - `1066` — `B&C Speakers 10NW76 (4 Ω)` (10")
  - `1067` — `B&C Speakers 12FG100 (4 Ω)` (12")
  - `1068` — `B&C Speakers 15TBW100 (4 Ω)` (15") *(preservando `id=158` 8 Ω)*
  - `1069` — `B&C Speakers 18PS100 (4 Ω)` (18") *(preservando `id=163` 8 Ω)*
  - `1070` — `Selenium 15SW3A (4 Ω)` (15")

---

## 2. Auditoria de Consistência Thiele-Small (ISO 2533)

| Driver | `Qts` | `Mms` calc vs PDF (`Δ%`) | `BL` calc vs PDF (`Δ%`) | `η0` (%) | `SPL 1W/1m` | `Xmax` PDF vs `(Hvc-Hgap)/2+Hgap/4` |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| B&C `6PEV13` (8 Ω) | 0.360 | 6.6 vs 6.0 g (`+9.5%`) | 8.33 vs 8.20 (`+1.6%`) | 3.00% | 96.9 dB | 2.50 vs 2.00 mm |
| B&C `8CLA64` (8 Ω) | 0.242 | 27.6 vs 27.0 g (`+2.2%`) | 16.61 vs 16.40 (`+1.3%`) | 1.75% | 94.6 dB | 5.30 vs 5.25 mm |
| B&C `10NW76` (4 Ω) | 0.194 | 46.0 vs 45.4 g (`+1.4%`) | 17.05 vs 17.00 (`+0.3%`) | 2.61% | 96.3 dB | 6.50 vs 6.50 mm |
| B&C `12FG100` (4 Ω) | 0.320 | 159.8 vs 161.9 g (`-1.3%`) | 17.06 vs 17.24 (`-1.0%`) | 0.60% | 89.9 dB | 10.30 vs 10.25 mm |
| B&C `15TBW100` (4 Ω) | 0.285 | 196.2 vs 197.0 g (`-0.4%`) | 22.65 vs 22.56 (`+0.4%`) | 1.70% | 94.5 dB | 12.00 vs 11.75 mm |
| Selenium `15SW3A` (4 Ω) | 0.438 | 197.7 vs 182.7 g (`+8.2%`) | 18.55 vs 17.80 (`+4.2%`) | 1.14% | 92.7 dB | 7.75 vs 10.63 mm |
| JBL `15SWT2200` (4 Ω) | 0.438 | 185.6 vs 185.8 g (`-0.1%`) | 18.98 vs 18.99 (`-0.1%`) | 1.14% | 92.7 dB | 10.60 vs 10.63 mm |
| B&C `18PS100` (4 Ω) | 0.401 | 232.9 vs 239.0 g (`-2.6%`) | 19.93 vs 20.00 (`-0.4%`) | 1.58% | 94.1 dB | 7.00 vs 6.88 mm |
| Dayton `PA460-8` (8 Ω) | 0.330 | 171.9 vs 171.0 g (`+0.5%`) | 22.44 vs 22.30 (`+0.6%`) | 2.62% | 96.3 dB | 6.00 vs N/D |
| B&C `21SW115` (4 Ω) | 0.353 | 335.0 vs 335.0 g (`-0.0%`) | 26.00 vs 24.80 (`+4.8%`) | 2.64% | 96.4 dB | 14.00 vs 13.50 mm |

---

## 3. Validação do Motor `v2.0.0` (Caixas Recomendadas / `Z_Le` / Passividade)

Simulação via `index.html` (`v2.0.0`) em sandbox Node VM, `QL = 7`, sem HPF/LPF:

| Driver | Caixa (`Vb @ Fb`) | `F3` | `G4 @ 1 kHz` (`Z_Le`) | `Xpk_max` (`Pe`) | `EPDR_min` | Passividade |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| B&C `6PEV13` (8 Ω) | 5.1 L @ 132.5 Hz | 133.8 Hz | -0.23 dB | 13.7 mm | 2.61 Ω | `true` |
| B&C `8CLA64` (8 Ω) | 10.6 L @ 74.7 Hz | 199.6 Hz | -2.17 dB | 27.6 mm | 2.81 Ω | `true` |
| B&C `10NW76` (4 Ω) | 26.0 L @ 65.0 Hz | 294.4 Hz | -1.95 dB | 32.1 mm | 1.50 Ω | `true` |
| B&C `12FG100` (4 Ω) | 50.0 L @ 34.0 Hz | 35.3 Hz | -8.24 dB | 57.7 mm | 1.45 Ω | `true` |
| B&C `15TBW100` (4 Ω) | 95.0 L @ 40.0 Hz | 39.5 Hz | -10.19 dB | 54.7 mm | 1.61 Ω | `true` |
| Selenium `15SW3A` (4 Ω) | 100.0 L @ 46.5 Hz | 40.2 Hz | -15.17 dB | 37.2 mm | 1.53 Ω | `true` |
| JBL `15SWT2200` (4 Ω) | 85.0 L @ 48.0 Hz | 41.9 Hz | -14.23 dB | 38.4 mm | 1.70 Ω | `true` |
| B&C `18PS100` (4 Ω) | 250.0 L @ 29.0 Hz | 29.3 Hz | -7.51 dB | 44.7 mm | 1.90 Ω | `true` |
| Dayton `PA460-8` (8 Ω) | 341.7 L @ 29.8 Hz | 30.4 Hz | -12.86 dB | 50.7 mm | 2.81 Ω | `true` |
| B&C `21SW115` (4 Ω) | 250.0 L @ 32.0 Hz | 34.6 Hz | -9.65 dB | 53.0 mm | 1.80 Ω | `true` |

- **10/10** drivers mantêm passividade estrita (`passivityOk = true`).
- O roll-off indutivo `Z_Le(jω)` (`PAR-FOR-001`) atua de forma fisicamente coerente em toda a faixa (`-0.23 dB` no midrange 6,5" `Le=0.6 mH` até `-15.17 dB` no sub 15" `Le=2.79 mH`).

---

## 4. Auditoria do Envelope Mecânico CAD (`6,5"` → `21"`)

Comparação das cotas reais dos PDFs contra as heurísticas atuais do WoodLock CAD (`cutout = dia*25.4*0.92`, `flange = dia*25.4*1.06`, `06b` `magDepth = clamp(cutout/2 * 1.1, 80, 220)`):

| Driver (`dia`) | `cutout` real vs est. (`Δ`) | `overall` real vs est. | `prof_montagem` (`Depth - Flange`) vs `06b` | `Vsub` real |
| :--- | :---: | :---: | :---: | :---: |
| `6PEV13` (6,5") | 145 vs 152 mm (`-7 mm`) | 187 vs 175 mm | 67 mm vs 80 mm (conservador `+13`) | 0.8 L |
| `8CLA64` (8") | 185 vs 187 mm (`-2 mm`) | 209 vs 215 mm | 86 mm vs 102 mm (conservador `+16`) | 1.1 L |
| `10NW76` (10") | 233 vs 234 mm (`-1 mm`) | 261 vs 269 mm | 106 mm vs 128 mm (conservador `+22`) | 1.5 L |
| `12FG100` (12") | 282 vs 280 mm (`+2 mm`) | 320 vs 323 mm | 130 mm vs 155 mm (conservador `+25`) | 3.0 L |
| `15TBW100` (15") | 354 vs 351 mm (`+3 mm`) | 393 vs 404 mm | 177 mm vs 195 mm (conservador `+18`) | 6.0 L |
| `15SW3A` (15") | 351 vs 351 mm (`0 mm`) | 388 vs 404 mm | 181 mm vs 193 mm (conservador `+12`) | 6.1 L |
| `18PS100` (18") | 422 vs 421 mm (`+1 mm`) | 460 vs 485 mm | 181 mm vs 220 mm (conservador `+39`, raw `232`) | 9.5 L |
| **`21SW115` (21")** | **503 vs 491 mm (`+12 mm`)** | **547 vs 565 mm** | **`235 mm` vs `220 mm` (deficit `-15 mm`, raw `277`)** | **15.0 L** |

### Achado de Calibração CAD (`G08`)
- De **6,5" a 18"**, a heurística de profundidade do `06b` é **conservadora** (`+12` a `+39 mm` de folga sobre a profundidade real de montagem).
- Em **21" (`B&C 21SW115`)**, o clamp `MAGNET_DEPTH_MAX_MM = 220` **subestima em `15 mm`** a profundidade real de montagem (`235 mm`), porque o `raw` é `277 mm`.
- **Recomendação futura (fora deste commit para não alterar o contrato da Suíte 41.11 do Guardian):** aceitar `depth_mm` real por driver no modelo CAD ou elevar `MAGNET_DEPTH_MAX_MM` para `260 mm` em uma rodada dedicada de calibração `G08`.
