# Versionamento & Rastreabilidade — BassForge SUITE

## Fontes da verdade

| Dimensão | Fonte única | Validação |
|---|---|---|
| Versão do app/PWA | `version.json` (`version`, `channel`, `released`, `notes`) | `node scripts/version-info.js verify` |
| Versão npm/scripts | `package.json` (`version`) | deve ser idêntica a `version.json` |
| Notas de release | `CHANGELOG.md` (`## [X.Y.Z]`) | seção obrigatória para a versão atual |
| Contrato BFRD-01 | `engineering/bfrd/VERSIONS.json` | `base` == `CONTRACT_VERSION` em `io.js`; `stage` == `v<latest_adendo>`; adendos citados em `BFRD-01-CONTRACT.md`; testes dos módulos existem |
| Artefatos offline | `index.html`, `drivers-db.html`, `sw.js`, `landing.html` | `node scripts/build.js --check` (paridade byte-a-byte com `src/`) |

## Identidade de build

`version.json` sincroniza `sw.js` (cache PWA), `landing.html` e o cabeçalho dos HTMLs.
Além dela, `scripts/build.js` injeta em `index.html` e `drivers-db.html`:

- `BF_BUILD_ID` / `<meta name="bf-build-id">`: hash SHA-256 determinístico (12 hex) de todos os insumos de build (`version.json`, `manifest.webmanifest`, `VERSIONS.json`, `BFRD-01.json`, `scripts/build.js`, `src/sim/*` na ordem de `SIM_MODULES`, `src/db/*`, `src/data/drivers-catalog.json`). Muda exatamente quando um insumo muda e é reproduzível — permite `build --check` exato sem auto-referência de commit.
- `BF_CONTRACT_STAGE` / `<meta name="bf-contract-stage">`: estágio atual do contrato BFRD (ex.: `v1.4`).
- `lastBuildPack` (JSON de obra) inclui `buildId` e `contractStage`.

O SHA do commit não é gravado nos HTMLs versionados porque o arquivo gerado é commitado no mesmo repositório (o SHA do commit que o contém só existe depois do commit, quebrando `--check`). O SHA é exposto por `node scripts/version-info.js show` e usado como metadado de release/tag no CI.

## Fluxo de release

1. Atualize `CHANGELOG.md` com a seção `## [X.Y.Z] — AAAA-MM-DD`.
2. Atualize `version.json` (`version`, `released`, `notes` citando `vX.Y.Z`) e `package.json` (`version`).
3. Regenere os artefatos: `node scripts/build.js` (ou `npm run build`).
4. Rode o gate completo: `npm test` (equivalente a `node scripts/gate.js`).
5. Commit assinado + push em `main`.
6. Crie a tag assinada `vX.Y.Z` e faça push da tag. O workflow `.github/workflows/release.yml` valida `tag == v<version.json>`, roda o gate completo, extrai as notas via `scripts/release-notes.js` e publica o GitHub Release.

## Comandos

```bash
npm run build            # gera index.html, drivers-db.html e sincroniza versão
npm run check            # parity check byte-a-byte
npm run version:show     # versão, build id, estágio BFRD, git sha
npm run version:verify   # valida version.json/package.json/CHANGELOG/VERSIONS.json/build
npm run test:bfrd        # suítes BFRD + versionamento
npm run test:guardian    # Guardian completo
npm run test:cad         # matriz CAD combinatória
npm test                 # gate completo (build + versão + BFRD + Guardian + CAD)
npm run release:notes -- --tag vX.Y.Z --out release-notes.md
```
