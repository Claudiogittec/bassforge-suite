# BassForge SUITE — Governança de Engenharia (AGENTS.md)

Este arquivo define os **contratos obrigatórios** para qualquer humano ou agente de IA (Antigravity, OpenCode, Copilot, ChatGPT, etc.) operando neste repositório.

---

## 1. Arquitetura Modular + Build Offline

- **Fonte da verdade (`src/`)**: os módulos ficam organizados em `src/` por responsabilidade única (todos `< 105 KB` em código), compilados sem dependências externas pelo script `scripts/build.js`:
  - `src/sim/` (`template.html`, `styles.css`, `00-constants.js`, `01-presets-analysis.js` .. `09-shell-wizard.js`, `topologies/`, total 31 módulos JS — 24 em `src/sim/` + 7 em `topologies/`) ➔ gera `index.html` (**Simulador Eletroacústico**)
  - `src/db/` (`template.html`, `styles.css`, `app.js`) + `src/data/drivers-catalog.json` (1.070 comerciais + `BFRD-01` = 1.071 drivers) ➔ gera `drivers-db.html` (**Banco de Drivers**)
- **Nunca editar os HTMLs gerados diretamente**: altere sempre os arquivos em `src/` e execute `node scripts/build.js` para regerar `index.html` e `drivers-db.html`. Opcionalmente, `node scripts/build.js --mirror` também sincroniza os artefatos com o espelho local `../bassforge-pro-x/` quando esse diretório existir (best-effort: se ausente, emite aviso e o build conclui sem espelhar).
- **Compatibilidade `file://` obrigatória**: ambos os HTMLs compilados continuam 100% standalone zero-dependência e devem abrir diretamente no navegador sem servidor HTTP.
- **Preservação**: nunca deletar ou sobrescrever arquivos em diretórios de arquivo histórico (`_arquivo*`).

---

## 2. Contratos Físicos e Matemáticos (Inegociáveis)

1. **Golden Master Analítico Primário (`BFRD-01`, contrato `GM-BFRD-01-v2`)**:
   - Referência sintética 100% fechada matematicamente nas 6 topologias suportadas (`engineering/bfrd/GOLDEN_MASTER.md` e `tests/bfrd-golden-master.test.js`).
2. **Fixture Secundário de Regressão (`Oversound 18 SUB 800 XT`, `Vb = 130 L`, `QL = 15`, `2×6" round`)**:
   - Sintonia automática: `Fb = Fs · α^0.31 = 44.62 Hz` (`± 0.02 Hz`)
   - Volume bruto total: `Vtot = 150.81 L` (`± 0.08 L`, ISO 20°C `c = 343.37 m/s`, correção de extremidade por duto)
   - Polinômio Small (1973, Eq. 19): `F3 real (-3 dB em G4) = 42.90 Hz` (`± 0.20 Hz`), pico `+1.46 dB` (`± 0.10 dB`) próximo de `70 Hz`.
2. **Conservação de Energia em Bass-Reflex (`G2` e `G10`)**:
   - `G2_VentSPL` deve incluir o fator `h²` (`|H_vent|² = h² · ω_n⁴ / |D(s_n)|²`).
   - `G10_ConeSPL` deve aplicar a atenuação do filtro subsônico (`+ hpf_db`) de forma consistente com `G2`, `G4` e `G6`.
3. **Topologias documentadas e suportadas**: Bass-Reflex, Selada, BP4, BP6 Paralela, Planar Horn (Square/Triangle-Euclides) e Free-Air, conforme o contrato de produto do `README.md`. **BP6 Série está descontinuada e removida**; não deve reaparecer em UI, solver, física, CAD, presets ou testes sem uma decisão de arquitetura documentada e aprovada.
4. **Integridade numérica**: os contratos de saída e os testes do Guardian devem impedir curvas/KPIs inválidos (`NaN` ou `Infinity`). Entradas vazias, zeradas ou fora do domínio devem ser tratadas explicitamente, sem contaminar os resultados.

---

## 3. Contratos de Interface e Integração

1. **Ordem de Navegação**: `[Banco de Drivers]` **sempre antes** de `[Simulador]` em ambos os arquivos.
2. **Disciplina de Controles**: manter sliders (`<input type="range">`) **apenas** em `Vb` (`vbRange`), `VR` (`vrRange`), `FbVR` (`fbVrRange`) e `Fb` (`fbRange`) — contrato travado pela Suíte 3 do Guardian; usar campos numéricos compactos para os demais parâmetros.
3. **Zero IDs HTML Duplicados**: todos os atributos `id="..."` em `index.html` e `drivers-db.html` devem ser estritamente únicos.
4. **Chaves de Ponte (`localStorage` + Hash)**:
   - `BASSFORGE_DRIVER_DB_V1`
   - `BASSFORGE_ACTIVE_DRIVER_V1`
   - `#driver=<base64url>`
5. **IP Hygiene (Estrito)**:
   - É **estritamente proibido** mencionar nomes comerciais de softwares simuladores concorrentes em UI, tooltips, comentários, logs ou documentação.
   - Marcas comerciais de **hardware físico** (alto-falantes reais de mercado) são dados técnicos públicos e devem ser preservadas.

---

## 4. BassForge Engineering Guardian — Gate Obrigatório

Antes de **qualquer commit ou push**, execute obrigatoriamente:

```bash
node scripts/build.js
npm test          # gate unificado: build --check + version-info + suítes BFRD + Guardian + CAD
```

> `--mirror` é **opcional** (best-effort): use `node scripts/build.js --mirror` apenas se o espelho local `../bassforge-pro-x/` existir; ausente, o comando avisa e conclui sem espelhar.

Equivalente explícito (sem npm):

```bash
node scripts/build.js --check
node scripts/version-info.js verify
node scripts/gate.js
```

Em Pull Requests para `main`, o workflow **BassForge Engineering Guardian** deve executar `node scripts/version-info.js verify`, `node scripts/build.js --check`, `node scripts/gate.js --bfrd`, `node tests/guardian.test.js` e `node tests/cad-matrix.test.js`. Tags `v*` disparam `.github/workflows/release.yml`, que exige `tag == v<version.json>` e publica o GitHub Release com as notas extraídas do `CHANGELOG.md`. O fluxo de bump/release está em `docs/VERSIONING.md`.

Consulte [engineering/ARCHITECTURE.md](engineering/ARCHITECTURE.md) para o mapa completo de módulos e [engineering/KNOWN_INVARIANTS.md](engineering/KNOWN_INVARIANTS.md) para o catálogo canônico de invariantes físicas e CAD.
