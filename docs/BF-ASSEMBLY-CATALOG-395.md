# BassForge Assembly Engine v1.0 — Catálogo das 395 Imagens de Referência

> **Fonte:** `C:\Users\Dinalli\Desktop\BassForge\IMAGENS`
> **Artefato JSON:** [`tools/assembly_engine/catalog_395.json`](../tools/assembly_engine/catalog_395.json)
> **Gerador:** [`tools/assembly_engine/catalog_images.py`](../tools/assembly_engine/catalog_images.py)

## 1. Resumo Consolidado

| Métrica | Valor |
|---|---|
| Famílias de pastas presentes | **8** (`01_`, `02_`, `03_`, `04_`, `06_`, `07_`, `08_`, `09_`) |
| Pastas / variantes folha | **53** |
| Total de imagens em alta resolução | **395** (`0` miniaturas `*_small.*`) |
| Anomalias detectadas | **2** |

## 2. Distribuição por Família

| Família | Variantes (pastas) | Imagens |
|---|---|---|
| `01_CAIXA_SELADA` | 8 | 40 |
| `02_CAIXA_DUTADA` | 21 | 115 |
| `03_BANDPASS_4_ORDEM` | 6 | 32 |
| `04_BANDPASS_6_ORDEM_PARALELO` | 6 | 36 |
| `06_BAFFLE_PLANAR_HORN_QUADRADO` | 4 | 24 |
| `07_BAFFLE_PLANAR_HORN_TRIANGULO` | 4 | 20 |
| `08_BAFFLE_INFINITO_FREE_AIR` | 2 | 10 |
| `09_TRAVAMENTOS_ESTRUTURAIS_BRACING` | 2 | 118 |
| **Total** | **53** | **395** |

## 3. Padrão Visual Canônico — `01_CAIXA_SELADA/Retangulo/1SUB/NORMAL`

As 5 imagens dessa variante definem o molde exato do primeiro módulo do Assembly Engine v1.0:

| Arquivo | Função na sequência | Peças / cotas visíveis |
|---|---|---|
| `1.png` | Moldes de corte (gabarito 2D) | `2×` Laterais (`C × B`), `2×` Base/Topo (`F × C`), `1×` Traseira (`F × E`), `1×` Frente (`F × E` com recorte circular deslocado à esquerda) |
| `2.png` | Vista explodida | `P_BASE` (`F × C`), `P_REAR` (`F × E`), `P_SIDE_L` / `P_SIDE_R` (`C × B`), `P_TOP` (`F × C`), `P_FRONT` (`F × E` com furo) |
| `3.png` | Casco aberto (sem baffle frontal) | Cotas internas `A`, `B`, `C` e externas `F`, `E` |
| `4.png` | Caixa fechada (com furo e parafusos) | `P_FRONT` (`F × E`) fechando a frente inteira por cima das bordas de `BASE`, `TOPO` e `LATERAIS` |
| `5.png` | Caixa completa com subwoofer | Subwoofer montado pela face frontal (`z = C + 2t`) entrando pelo recorte circular |

## 4. Anomalias Identificadas na Estrutura de Referência

1. **Duplicação por acentuação (`case_or_accent_duplicate`):**
   - `02_CAIXA_DUTADA/Duto_Unico/Duto_unico_Redondo/Retangulo/NORMAL` (5 imagens)
   - `02_CAIXA_DUTADA/Duto_Unico/Duto_unico_Redondo/Retângulo/NORMAL` (5 imagens)
   - Recomendação: verificar antes de consolidar se as duas pastas têm o mesmo conteúdo ou variantes distintas; não apagar sem confirmação do usuário.
2. **Lacuna de numeração (`family_number_gap`):**
   - `05_*` ausente entre `04_BANDPASS_6_ORDEM_PARALELO` e `06_BAFFLE_PLANAR_HORN_QUADRADO` (coerente com a remoção prévia da BP6 em série).
