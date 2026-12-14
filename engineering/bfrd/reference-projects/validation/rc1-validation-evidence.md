# BassForge `v1.0.0-rc1` — Evidências de Validação Pré-Divulgação (P0)

Data: `2026-12-13`
Repositório: `Claudiogittec/bassforge-suite` (`origin/main`)

---

## 1. Validação Externa de Exportadores CAD (`FreeCAD 1.1.4` + DXF/OBJ)

Ferramenta externa executada: `C:\Program Files\FreeCAD 1.1\bin\freecadcmd.exe` (`FreeCAD 1.1.4, Libs: 1.1.4R20260928`) + parser estrutural DXF R12 / DXF 3D / Wavefront OBJ.

Todos os 7 modos exportados diretamente de `index.html` executaram sem exceções, com `0` sólidos inválidos (`Shape.isValid() == True`), `Volume > 0` e `0` valores `NaN`/`Infinity`:

| Modo / Topologia | `.FCMacro` Sólidos | Inválidos | Volume Sólido Total (`cm³`) | Bounding Box (`mm`) | DXF 2D (entidades) | DXF 3D (entidades) | OBJ (`v` / `f`) |
|---|---|---|---|---|---|---|---|
| `sealed` | 7 | 0 | `41187.33` | `477.0 × 614.9 × 320.0` | `60` (`ok`) | `180` (`ok`) | `192` / `360` (`ok`) |
| `vented` | 9 | 0 | `41383.89` | `481.0 × 615.3 × 320.0` | `67` (`ok`) | `236` (`ok`) | `448` / `872` (`ok`) |
| `bp4` | 11 | 0 | `72517.58` | `1032.0 × 515.6 × 320.0` | `85` (`ok`) | `146` (`ok`) | `168` / `308` (`ok`) |
| `bp6_parallel` | 12 | 0 | `71163.25` | `551.0 × 515.4 × 606.0` | `86` (`ok`) | `166` (`ok`) | `280` / `532` (`ok`) |
| `planar_sq` | 9 | 0 | `61352.67` | `378.0 × 905.6 × 448.0` | `199` (`ok`) | `210` (`ok`) | `200` / `372` (`ok`) |
| `planar_tri` | 9 | 0 | `61352.67` | `378.0 × 905.6 × 448.0` | `199` (`ok`) | `210` (`ok`) | `200` / `372` (`ok`) |
| `free_air` | 2 | 0 | `2164.56` | `320.0 × 18.0 × 320.0` | `26` (`ok`) | `90` (`ok`) | `152` / `300` (`ok`) |

### 1.1 Auditoria B-Rep Pós-Lote 3 (`FreeCAD 1.1.4` — `common().Volume > 1.0 mm³`, `3baaa5b` / `v1.0.0-rc3`)

Auditoria geométrica executada após as correções CAD (Lotes 1, 2 e 3: auto-C4/duto régua analítico em `05a`/`05b`/`05c`, paridade F2 em `05c`/`06`/`07b` e gabaritos/3D) sobre todas as **7/7 topologias** em sólidos `Part::Feature` individuais (excluindo grupos `Part::Compound`):

| Modo / Topologia | Sólidos `Part::Feature` | Inválidos | Avisos `_bf_warn` | Colisões B-Rep (`> 1 mm³`) | Volume Sólido (`cm³`) | Bounding Box (`mm`) |
|---|---|---|---|---|---|---|
| `sealed` | 6 | 0 | 0 | **0** | `24165.93` | `524.0 × 497.1 × 524.0` |
| `vented` | 8 | 0 | 0 | **0** | `34246.21` | `722.0 × 571.7 × 524.0` |
| `bp4` | 8 | 0 | 0 | **0** | `39759.65` | `719.0 × 593.9 × 524.0` |
| `bp6_parallel` | 9 | 0 | 0 | **0** | `52360.80` | `1058.0 × 593.7 × 524.0` |
| `planar_sq` (`#wlPlanarStyle='square'`) | 7 | 0 | 0 | **0** | `47557.59` | `524.0 × 908.8 × 664.0` |
| `planar_tri` (`#wlPlanarStyle='triangle'`) | 10 | 0 | 0 | **0** | `42724.78` | `524.0 × 963.6 × 524.0` |
| `free_air` | 1 | 0 | 0 | **0** | `2424.76` | `524.0 × 18.0 × 524.0` |

- **Determinismo SHA-256**: DXF 2D R12 (`$MEASUREMENT = 1`), DXF 3D e OBJ idênticos byte-a-byte entre execuções repetidas de `sealed`.
- **Diferenciação `planar_tri`**: confirmado com `#wlPlanarStyle='triangle'` (10 sólidos, inclui `P_PLANAR_CHAMFER_1..4`, `42724.78 cm³`).

---

## 2. Smoke Test de UI/UX no Navegador (`index.html` + `drivers-db.html`)

- **Boot inicial (`index.html`)**: driver padrão carregado = `bfrd01` (`BFRD-01 Referência BassForge (300W)`).
- **Menu curado `#driverPreset`**: `bfrd01` + os 6 drivers de referência do catálogo (1 por topologia), com troca ida e volta validada.
- **Troca entre todas as 6 topologias** (`bass-reflex`, `sealed`, `bp4`, `bp6`, `planar`, `free-air`): KPIs recalculados sem `NaN` nem `Infinity`.
- **Entrada inválida/vazia (`#vb = ''`)**: tratada sem `NaN`/`Infinity` e sem exceções.
- **Responsividade**:
  - Desktop `1440×900`: `scrollWidth = 1440` (`ok`).
  - Mobile `390×844`: `scrollWidth = 384` (`ok`).
- **Banco de Drivers (`drivers-db.html`)**: carregamento limpo (`100` linhas paginadas renderizadas, `0` `NaN`).
- **Console de erros**: `0` erros em `index.html` e `0` erros em `drivers-db.html`.

---

## 3. Higiene da Vitrine GitHub

- Adicionado [`LICENSE`](../../../../LICENSE) (**MIT**).
- Atualizado [`README.md`](../../../../README.md) (6 topologias reais sem a variante BP6 Série, driver padrão `BFRD-01` + 6 drivers curados, contagem real `42 suítes + 3 sub-suítes BFRD-01`, link GitHub Pages e instruções de reprodutibilidade).
- Arquivado `BRIEF_AGENTE_PACOTE_CONSTRUCAO.md` em `docs/historico/BRIEF_AGENTE_PACOTE_CONSTRUCAO_ROOT.md`.
- Resolvidos e encerrados os 2 PRs abertos (`#1` e `#2`), ambos já incorporados/superados em `main` (`0` PRs abertos restantes).

---

## 4. Checksums SHA-256 dos Artefatos de Referência BFRD-01

| Arquivo (`engineering/bfrd/reference-projects/`) | SHA-256 |
|---|---|
| `sealed/SEALED-001.json` | `08b94d39cde4ac2e5aea482b1a562edc98b2362bf3289f37adcf2ebc040e8969` |
| `sealed/SEALED-002.json` | `da380b74ce56e83dcea5530161b40dca3d99610f4354096bdb87c4390b50b764` |
| `bass-reflex/BR-001.json` | `5b05445eaa650353e2f285db669cd7b3c03c4cfc3f717d081c753a4f3e1f17f7` |
| `bp4/BP4-001.json` | `2ca857b889bddd5cfca050ecbbbedea630745defae62b8050ee12f2587629216` |
| `bp6/BP6-P-001.json` | `bdcc9bfe86337a4a06a38fd8f68888d85ec58443f566f7802d1c819a54473266` |
| `planar-euclides/PLANAR-SQ-001.json` | `943a28f9ac27b395e2cb010b07649984b2936350b37cda0eb43beafca97f90d8` |
| `planar-euclides/PLANAR-TRI-001.json` | `50eb79a9b64d390c0d8c6eb334679ab6101e2ce2acd98f9e41600935625f3125` |
| `validation/comparison-report.json` | `9badc7c520dc7e73037593b656c2e623bc396e81485ec2ad54b92f531bcc18ef` |
