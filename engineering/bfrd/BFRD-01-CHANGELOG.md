# BFRD-01 — Changelog

## v1.0.1 — 2026-12-12 — ERRATA (SPEC)

- `BFRD-01-SPEC.md` §3.2: `Vas` 28,985 L → 28,980 L (erro de arredondamento
  da tabela v1.0; recalculado 28,9795 L). Tolerância §4.1 mantida intacta —
  corrigendum, não relaxamento.
- Nova regra (SPEC §11): derivados de §3.2 são arredondamentos de 4
  algarismos significativos; em divergência, a fórmula prevalece.
- `BFRD-01-CONTRACT.md` v1.0 inalterado (não referencia o valor de `Vas`).

## v1.0 — 2026-12-12 — CONGELADO

- BFRD-01-SPEC v1.0 congelada.
- BFRD-01-CONTRACT v1.0 congelada.
- Parâmetros primários definidos (Fs, Re, Qes, Qms, Mms, Sd, Xmax, Le, BL).
- 8 Ω e 300 W RMS registrados como metadados provisórios, fora do solver.
- Tolerâncias de consistência e de validação definidas.
- Testes T3.1–T3.10 especificados.
- 7 topologias cobertas no contrato: free_air, sealed, vented, bp4,
  bp6_parallel, bp6_series, planar_horn.
- Fora do escopo v1.0: térmico, não linear, Xmax_mech, potência de pico,
  múltiplos drivers, Room/Cabin Gain, filtros, EPDR/SOA, WoodLock.
