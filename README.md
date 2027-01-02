# BassForge SUITE — Simulador Eletroacústico, WoodLock CAD & Banco Oficial de Drivers

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Offline First](https://img.shields.io/badge/Offline-file%3A%2F%2F%20HTML5-green.svg)](#como-usar)

Suíte web autônoma (zero instalação / HTML5 + ES6 puro) para engenharia de gabinetes acústicos, extração e auditoria Thiele-Small, marcenaria CAD 3D (PGS v1), análise elétrica carga-amplificador e geração de manufatura.

## Demo Online (GitHub Pages)

- **Simulador Eletroacústico**: https://claudiogittec.github.io/bassforge-suite/
- **Banco Oficial de Drivers (1.071 transdutores: 1.070 comerciais + BFRD-01)**: https://claudiogittec.github.io/bassforge-suite/drivers-db.html

> Também funciona **100% offline** abrindo `index.html` ou `drivers-db.html` diretamente via `file://`.

---

## Arquitetura Modular + Distribuição Offline

O código-fonte vive em módulos focados (`< 105 KB` cada) sob [`src/`](./src) e é compilado pelo montador zero-dependência [`scripts/build.js`](./scripts/build.js) nos dois artefatos portáteis 100% offline (`file://`):

* **[`index.html`](./index.html) — Simulador Eletroacústico** (`src/sim/*`)
  * **Driver Inicial & Curadoria**: inicia com o driver canônico **`BFRD-01`** (`engineering/bfrd/BFRD-01.json`) e traz menu curado com **10 exemplos calibrados do catálogo** (1 por variante de gabinete) no seletor inicial.
  * **6 Topologias Fechadas (`Selada · Dutada · BP4 · BP6 Paralela · Planar Horn [Square / Triangle-Euclides] · Free-Air`)**: matriz de aptidão por driver via `EBP`, `Qts` e diâmetro, suporte a múltiplos alto-falantes (`1x` a `16x`), **Auto-Design** (`Musical`, `Subgrave`, `SPL`) e compressão térmica (`ΔT`). *(Nota de produto: `BP6 Série` foi descontinuada e removida.)*
  * **Assistente Guiado de Projeto (`F6`)** e **Filtros Complexos HPF/LPF** (Butterworth, Linkwitz-Riley, Bessel de 6 a 48 dB/oitava com fase e Group Delay exatos).
  * **Aerodinâmica avançada de dutos**: cilíndrico padrão (`k=0.732`), Flared/Aeroport (`k=0.850`), **régua livre**, **régua em parede** (`k=1.343`) e **triângulo de canto** (`1–4` cantos), com ressonância de tubo de órgão (`f₁`), `j·ω·Le` na impedância complexa e roteamento **Reto / Duto em L (90°) / Side-Firing**.
  * **15 Séries Logarítmicas (`5 Hz – 20 kHz` em 900 pontos)**: perfis **Sala / Estúdio** (incl. Room Gain Waterhouse e SPL in Room) e **Automotivo** (Cabin Gain acoplado), **Comparador A/B** (`Δ = B − A`), sobreposições e exportação PNG (`1280×720`).
  * **Marcenaria CAD (`WoodLock`) + PGS 3D (`G01–G12`)**: retangular e trapezoidal, travamentos 6-eixos + Window Brace + Matriz DIV, Nesting 2D em chapa `2750×1830 mm`, Blueprint 2D, Vista 3D Explodida (0%–100% + Raio-X), detector de colisões 3D (`CAD-03`), gate aerodinâmico (`CAD-06`) e **7 exportadores** (Pacote de Obra HTML, Dossiê A4 PDF, JSON, DXF 2D R12, DXF 3D, OBJ e macro FreeCAD `.FCMacro`).
  * **Engenharia Elétrica & DSP**: associação de bobinas/subs sincronizada (`1–16`), EPDR (AES), estresse SOA, bitola de cabos DC (loop `2×L`, ampacidade, fusível ANL), cabo de áudio (`DF_eff`), ganho RMS / Limiter / Crossover 12 dB / Zobel e temperatura estimada da bobina por multímetro.

* **[`drivers-db.html`](./drivers-db.html) — Banco de Drivers** (`src/db/*` + `src/data/drivers-catalog.json`)
  * Catálogo oficial embutido com **1.071 transdutores (1.070 comerciais + BFRD-01)**, auditoria cruzada ISO 2533 @ 20 °C, suporte SVC/DVC (`N+N`), filtros paramétricos combinados, importação/exportação `TSV / CSV / JSON`, relatório PDF A4 e ponte direta para o simulador (`localStorage` + `#driver=`).

* **[`tools/bfrd-reference/`](./tools/bfrd-reference) — Solver Independente BFRD-01 & Projetos Canônicos**
  * Solver físico independente em Node puro (zero imports de `src/`), validando as **6 topologias fechadas** contra modelos analíticos e passividade (`Re(Z) >= 0`).
  * **9 Projetos Canônicos** em [`engineering/bfrd/reference-projects/`](./engineering/bfrd/reference-projects) (`FREE-AIR-001`, `SEALED-001`, `SEALED-002`, `BR-001`, `BP4-001`, `BP6-P-001`, `PLANAR-SQ-001`, `PLANAR-TRI-001`, `PLANAR-SEALED-001`) e relatório consolidado [`comparison-report.json`](./engineering/bfrd/reference-projects/validation/comparison-report.json).

---

## Reprodutibilidade & Verificação (Clone Limpo)

```bash
# Gate completo (build --check + version-info + suítes BFRD + forenses + Guardian + CAD — 50 etapas)
npm test

# Ou equivalente explícito:
node scripts/build.js --check
node scripts/version-info.js verify
node scripts/gate.js

# Inspecionar versão, build id determinístico, estágio BFRD e SHA do git
node scripts/version-info.js show

# Validar contrato físico BFRD-01 e solver independente (6 topologias + 9 projetos canônicos)
node scripts/gate.js --bfrd
node tools/bfrd-reference/generate-report.js

# Rodar todas as 44 suítes do BassForge Engineering Guardian (+ 4 sub-suítes BFRD-01 e suítes forenses no gate)
node tests/guardian.test.js
```

Versionamento, identidade de build (`BF_BUILD_ID` / `BF_CONTRACT_STAGE`), bump e release por tag estão documentados em [`docs/VERSIONING.md`](./docs/VERSIONING.md).

Para recompilar os artefatos offline:

```bash
node scripts/build.js
```

Opcionalmente, `node scripts/build.js --mirror` também sincroniza `index.html`, `drivers-db.html` e arquivos extras com um espelho local `../bassforge-pro-x/`, se ele existir (best-effort: ausente, emite aviso e o build conclui sem espelhar).

---

## Como Usar

1. Acesse a demo online ou abra [`index.html`](./index.html) / [`drivers-db.html`](./drivers-db.html) diretamente no navegador (`file://` funciona 100% offline).
2. Para contribuir ou editar código, altere apenas os módulos em [`src/`](./src) e execute `node scripts/build.js` + `node tests/guardian.test.js` antes de commitar. Consulte [`AGENTS.md`](./AGENTS.md) e [`engineering/ARCHITECTURE.md`](./engineering/ARCHITECTURE.md).

## Licença

Distribuído sob a licença **MIT**. Veja [`LICENSE`](./LICENSE) para mais detalhes.
