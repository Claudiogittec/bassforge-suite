# BassForge — Registro Canônico de Referências Científicas (`R-xx`)

**Status:** vivo (documento normativo de rastreabilidade)
**Criado em:** 2026-12-15
**Substitui como fonte de verdade:** o índice histórico `BassForge_Research/00_Project_Inventory/03_Indice_Fontes_Cientificas_e_Lacunas.md` (mantido como *snapshot* datado, não como registro).
**Vinculação:** toda equação `EQ-*` auditada em `BassForge_Research/03_Formula_Audit/01_Matriz_Rastreabilidade_Cientifica_Equacoes.md` deve apontar para pelo menos um `R-xx` deste registro.

---

## 1. Contrato de uso

1. **`R-xx` é imutável.** Um identificador nunca é reutilizado nem renumerado. Se uma referência for descartada, marque `Status: ⛔ descartada` e mantenha a linha.
2. **Faixas reservadas:**
   - `R-01` … `R-99` → acervo **incorporado** (verificado localmente ou já citado em documento do projeto).
   - `R-101` … `R-199` → **fila de investigação** (lacuna conhecida, referência ainda não obtida/lida).
   - `R-201+` → reservado para expansão futura (novos domínios).
3. **Status obrigatório:**
   - `✅ local` — arquivo presente no disco e conferido (PDF/livro/planilha).
   - `🟡 2ª mão` — equação transcrita a partir de dissertação/artigo do acervo; **o paper original não foi verificado**.
   - `🔴 pendente` — referência identificada, ainda não obtida.
   - `⚪ histórico` — obra clássica de domínio público, não é necessário adquirir (a fórmula já está deduzida e validada).
   - `⛔ descartada` — não usar.
4. **Localizador:** preencher revista/volume/ano. **Números de página só entram quando conferidos na fonte.** Se não houver certeza, escrever `a confirmar` — nunca preencher por inferência.
5. **DOI/ISBN:** preencher no momento em que o arquivo for obtido (coluna da §3). Registro sem DOI é aceitável; DOI inventado não é.
6. **Primária vs. secundária:** a equação deve ser atribuída ao **autor original**. Citar uma dissertação que reproduz Small é aceitável como *evidência de transcrição*, mas não substitui `R-02`.
7. **IP hygiene (AGENTS.md §3.5):** é proibido nomear softwares comerciais de simulação concorrentes neste registro. Validação cruzada usa **literatura pública + dados medidos**, nunca saída de software proprietário.

---

## 2. Acervo incorporado (`R-01` … `R-49`)

### 2.1 Alinhamentos, parâmetros e caixas (eixo clássico)

| ID | Referência | Localizador | Tipo | Status | EQs vinculadas | Nota |
|---|---|---|---|---|---|---|
| **R-01** | THIELE, A. N. — *Loudspeakers in Vented Boxes, Parts I & II* | Proc. IRE Australia (1961); JAES 19(5) e 19(6), 1971 | primária | 🟡 2ª mão | TS-01, TS-07, TS-11, VB-01, VB-03 | Tabela 1 (28 alinhamentos) transcrita em `R-24` e `R-23` |
| **R-02** | SMALL, R. H. — *Direct-Radiator Loudspeaker System Analysis* | JAES 20(5), 1972 | primária | 🟡 2ª mão | TS-01…TS-11, MOT-01…MOT-05, SYS-13 | Base de quase todo o domínio T/S |
| **R-03** | SMALL, R. H. — *Closed-Box Loudspeaker Systems, Part I: Analysis* | JAES 20(10), 1972 | primária | 🟡 2ª mão | CB-01, CB-03, CB-04, CB-05 | |
| **R-04** | SMALL, R. H. — *Closed-Box Loudspeaker Systems, Part II: Synthesis* | JAES 21(1), 1973 | primária | 🟡 2ª mão | CB-02a, CB-06 | Fonte da forma correta de `F3` (`EQ-CB-02a`) |
| **R-05** | SMALL, R. H. — *Vented-Box Loudspeaker Systems, Parts I–IV* | JAES 21(5), 21(6), 21(7), 21(8), 1973 | primária | 🟡 2ª mão | VB-01, VB-02a, VB-05…VB-08, PRT-06…PRT-08 | Parte I, p. 363 é a referência do polinômio de 4ª ordem |
| **R-06** | SMALL, R. H. — *Passive-Radiator Loudspeaker Systems, Parts I & II* | JAES 22(8) e 22(9), 1974 | primária | 🟡 2ª mão | SYS-01 | Zero de transmissão em $\omega_p$ |
| **R-07** | KEELE, D. B. — *A New Set of Sixth-Order Vented-Box Loudspeaker System Alignments* | JAES, 1974 (vol./págs. a confirmar) | primária | 🟡 2ª mão | VB-03, BP6 | Também origem das aproximações de bolso |
| **R-08** | KEELE, D. B. — *Low-Frequency Loudspeaker Assessment by Nearfield Sound-Pressure Measurement* | JAES, 1974–75 (a confirmar) | primária | 🟡 2ª mão | medição nearfield | Relevante para fusão nearfield/farfield |
| **R-09** | KEELE, D. B. — *Low-Frequency Horn Design Using Thiele/Small Driver Parameters* | AES Preprint, 1977 | primária | 🟡 2ª mão | planar/horn | Âncora do módulo planar |
| **R-10** | BENSON, J. E. — *Theory and Design of Loudspeaker Enclosures* | AWA / Synergetic Audio Concepts, 1968–72 (reed. 1993) | primária | 🟡 2ª mão | VB, CB, PR | Tratamento unificado em Laplace |

### 2.2 Dutos, dutos dobrados e aeroacústica

| ID | Referência | Localizador | Tipo | Status | EQs vinculadas | Nota |
|---|---|---|---|---|---|---|
| **R-11** | HELMHOLTZ, H. / RAYLEIGH, J. W. S. — *On the Sensations of Tone* / *Theory of Sound* | 1860 / 1896 | primária | ⚪ histórico | PRT-01, PRT-03 | Origem de $k_{fl}=4/3\pi$ |
| **R-12** | LEVINE, H.; SCHWINGER, J. — *On the Radiation of Sound from an Unflanged Circular Pipe* | Phys. Rev. 73(4), 1948 | primária | 🟡 2ª mão | PRT-03 | $\delta_{unfl} = 0{,}6133\,a$ (valor exato) |
| **R-13** | INGARD, U. — *On the Theory and Design of Acoustic Resonators* | JASA 25(6), 1953 | primária | 🟡 2ª mão | PRT-04 | Correção de duto retangular/slot; `Deq = 2√(S/π)` reproduzido em R-14 §1.11; cópia local pendente |
| **R-14** | SETTE SILVA, H. — *Dutos: Como Calcular* | 2003 (PDF local, 31 p.) | primária (autor) | ✅ local | PRT-01…PRT-10 | Eq. 1.14–1.23: `Lc = 0,465√π·√S` → `0,7304·D` (1 flangeada + 1 livre); Eq. 1.86: ajuste empírico `b = 1,34312` (D = 10 cm, Vb = 250 L, par com `a = 38993`); Eq. 1.58–1.70: dutos múltiplos **desprezando** o acoplamento mútuo (WP-12) |
| **R-15** | IDELCHIK, I. E. — *Handbook of Hydraulic Resistance* | 3ª/4ª ed., 1986/1994 | primária | 🔴 pendente | perda singular em cotovelos | Necessário apenas para `K_bend` em duto dobrado; não cobre `kEnd` (WP-12) |
| **R-16** | SALVATTI, A.; BUTTON, D.; DEVANTIER, A. — *Maximizing Performance from Loudspeaker Ports* | JAES, 2002 | primária | 🔴 pendente | PRT-07 | Limiar de chuffing por Strouhal, não por Mach |
| **R-17** | ROOZEN, N. B. et al. — *Vortex Sound in Bass-Reflex Ports* | JAES, 1998 | primária | 🔴 pendente | PRT-07/11 | Ruído de vórtice; conceito de `R_curv` usado em WP-11 apenas por 2ª mão — pendente de cópia |
| **R-18** | GANDER, M. R. — *Dynamic Linearity and Power Compression in Moving-Coil Loudspeakers* | JAES 34(9), 1986 | primária | 🟡 2ª mão | SYS-13 | Citado apenas via `R-14`, ref. [4] |
| **R-19** | STEELE, B. — *PORTED.XLS v1.8* / `portcal` | diysubwoofers.org (planilha ausente) | terciária (planilha) | 🔴 pendente | VB-04, PRT-02b, PRT-08 | Recuperar via Wayback Machine; equações já demonstradas analiticamente |

### 2.3 Motor, semi-indutância e acervo local de referência

| ID | Referência | Localizador | Tipo | Status | EQs vinculadas | Nota |
|---|---|---|---|---|---|---|
| **R-20** | WRIGHT, J. R. — *An Empirical Model for Loudspeaker Motor Impedance* | JAES, 1990 | primária | 🟡 2ª mão | $K_{rm}, E_{rm}, K_{xm}, E_{xm}$ | Modelo semi-indutivo |
| **R-21** | LEACH, W. M. — *Loudspeaker Voice-Coil Inductance Losses* | JAES 50(6), 2002 | primária | 🟡 2ª mão | $Z_{Le}(s)$ | |
| **R-22** | SILVA, C. C.; SETTE SILVA, H. — *Alto-Falantes e Caixas Acústicas* | Selenium S.A., ~1998 (PDF local) | primária | ✅ local | TS-12, TS-14, MOT-02…MOT-04 | Também diretividade e cornetas |
| **R-23** | SETTE SILVA, H. — *Alto-Falantes & Caixas Acústicas pelo Método de Thiele-Small* | 1996 (PDF local, 83,7 MB) | primária | ✅ local | transversal | Tratado fundamental em pt-BR |
| **R-24** | NEGRI, C. V. — *Engenharia de Caixas Acústicas* (dissertação, POSMEC/UFSC) | 2008 (PDF local, 169 p.) | secundária | ✅ local | CB-02a, VB-03, SYS-02/03, SYS-09/10, PRT-02b | **Fonte secundária**: reproduz Small/Keele com paginação útil |
| **R-25** | DICKASON, V. — *The Loudspeaker Design Cookbook*, 7ª ed. | Audio Amateur Press, 2005 (PDF local) | secundária | ✅ local | transversal | Prática de projeto; não é fonte primária de fórmula |
| **R-26** | KINSLER, L. E. et al. - *Fundamentals of Acoustics*, 4ª ed. | 1999 | primária | 🟡 2ª mão | ATM, radiação (pistão exato 2π, `EQ-PLN-04` opção `exact` — `KB-05-EQ-005`) | |
| **R-27** | BERANEK, L. L. - *Acoustics* | McGraw-Hill, 1954 | primária | 🟡 2ª mão | ATM-04, TS-02, TS-08…TS-10, MOT-01, PRT-09, SYS-04, `EQ-PLN-04` (aproximação empírica, default) | **Não há PDF local** - verificar antes de citar página. **WP-13 (2026-12-17):** a aproximação de Beranek segue como default do solver planar; o pistão exato Bessel/Struve (`KB-05-EQ-005`) entra como opção `exact`; desvio medido em `docs/PLANAR-RADIATION.md` |
| **R-28** | BERANEK, L. L.; MELLOW, T. — *Acoustics: Sound Fields and Transducers* | Academic Press, 2012 | primária | 🟡 2ª mão | T-network de gabinete, radiação | |
| **R-29** | OLSON, H. F. — *Acoustical Engineering* / *Elements of Acoustical Engineering* | 1940 / 1957 | primária | 🟡 2ª mão | SYS-05, difração | |
| **R-30** | MORSE, P. M.; INGARD, K. U. — *Theoretical Acoustics* | 1968 | primária | 🟡 2ª mão | TS-04a, ATM-04 | Massa de radiação em ar livre vs. $2\pi$ |

### 2.4 Ambiente, filtros e interação carga-amplificador

| ID | Referência | Localizador | Tipo | Status | EQs vinculadas | Nota |
|---|---|---|---|---|---|---|
| **R-31** | ALLISON, R. F. — *The Influence of Room Boundaries on Loudspeaker Power Output* | JAES, 1974–75 (a confirmar) | primária | 🟡 2ª mão | SYS-04 | Efeito de fronteira (*Allison effect*) |
| **R-32** | GEDDES, E. R. — artigo sobre alinhamentos band-pass | JAES, 1989 (título/págs. **a confirmar**) | primária | 🟡 2ª mão | SYS-02, SYS-03 | ⚠️ Atribuição a verificar antes de promover a Classe A |
| **R-33** | LINKWITZ, S. H. — *Active Crossover Networks for Noncoincident Drivers* | JAES 24(1), 1976 | primária | 🟡 2ª mão | SYS-08 | Origem do LR2/LR4 |
| **R-34** | LINKWITZ, S. H. — atribuído a *baffle step* | 1978 | primária | 🟡 2ª mão | SYS-05 | ⚠️ **Atribuição suspeita**: a literatura canônica de baffle step é Olson/Vanderkooy. Verificar ou substituir por `R-114` |
| **R-35** | BUTTERWORTH, S. — *On the Theory of Filter Amplifiers* | 1930 | primária | ⚪ histórico | SYS-07 | |
| **R-36** | PAPOULIS, A. — *The Fourier Integral and Its Applications* | 1962 | primária | 🟡 2ª mão | SYS-11 | Atraso de grupo |
| **R-37** | BENJAMIN, E. — *Audio Power Amplifiers for Loudspeaker Loads* | JAES 42, 1994 | primária | 🟡 2ª mão | SYS-12 | Base do EPDR |
| **R-38** | SETTE SILVA, H.; BORTONI, R.; NOCETI FILHO, S. — EPDR e indicadores tri-domínio | AES / UFSC (ResearchGate) | primária | 🟡 2ª mão | SYS-12 | Complementa `R-37` com $f_z, f_m, f_\phi$ |
| **R-39** | BULLOCK, R. M. — dependência $Q_L(V_b)$ | ~1980 (título **a confirmar**) | primária | 🟡 2ª mão | VB-08 | ⚠️ Confirmar referência completa ou remover |

### 2.5 Atmosfera, metrologia e normas

| ID | Referência | Localizador | Tipo | Status | EQs vinculadas | Nota |
|---|---|---|---|---|---|---|
| **R-40** | ISO 2533:1975 — *Standard Atmosphere* | norma | normativa | 🟡 2ª mão | ATM-01 | |
| **R-41** | TETENS (1930) / MURRAY (1967, *J. Appl. Meteorol.* 6) | 1930 / 1967 | primária | 🟡 2ª mão | ATM-02 | Pressão de saturação |
| **R-42** | PICARD, A. et al. — fórmula CIPM-2007 | *Metrologia* 45, 2008 | primária | 🟡 2ª mão | ATM-03 | Densidade do ar úmido |
| **R-43** | IEC 60268-5 — *Sound system equipment: Loudspeakers* | norma | normativa | 🟡 2ª mão | MOT-04, SYS-13 | Definições de sensibilidade e impedância |
| **R-44** | AES2-2012 — *Methods of measuring and specifying the performance of loudspeakers* | norma | normativa | 🟡 2ª mão | MOT-04, SYS-13 | Base do rating de potência |
| **R-45** | CANDY, J.; FUTTRUP, C. — alinhamentos modernos (LR4/IB4/CD4/CA/Quasi), T-network e método *dual added-mass* | documentação técnica pública, 2017–2025 | secundária | 🟡 2ª mão | TS-04a, TS-13, CB-06, VB-08, SYS-11 | ⚠️ **Autoria inconsistente nos documentos do projeto**: ora "Candy & Futtrup", ora "Futtrup & Bagby". Resolver antes de citar |

---

## 3. Fila de investigação (`R-101` … `R-125`)

Cada linha fecha uma lacuna concreta. **Não implementar nada desta lista antes de obter e ler a fonte** (regra: física antes de código).

### P0 — afeta resultado numérico declarado ao usuário

| ID | Referência | Fecha a lacuna | Módulo / EQ | Ação |
|---|---|---|---|---|
| **R-101** | KLIPPEL, W. — *Tutorial: Loudspeaker Nonlinearities — Causes, Parameters, Symptoms* (JAES, 2006) | `Xmax` e SPL máximo hoje são puramente lineares | `EQ-MOT-05`, curvas de excursão | Obter → definir `Xmax` por distorção vs. geométrico |
| **R-102** | IEC 62458:2010 — *Measurement of large signal parameters* | Não há norma para grande sinal | `EQ-TS`, `EQ-MOT` | Obter → alinhar nomenclatura de `Bl(x)`, `Cms(x)`, `Le(x)` |
| **R-103** | BUTTON, D. — *Heat Dissipation and Power Compression in Loudspeakers* (JAES, 1992) | `Pe` sem regime térmico | `EQ-SYS-13`, `EQ-MOT` | Obter → curva de compressão dB × tempo |
| **R-104** | DELANY, M. E.; BAZLEY, E. N. — *Acoustical properties of fibrous absorbent materials* (Applied Acoustics 3(2), 1970) | `κ_fill` é escalar tabelado | `EQ-CB-01`, `EQ-VB` | **Status: 🟡 2ª mão** — artigo original fechado (DOI `10.1016/0003-682X(70)90031-9`); constantes SI conferidas na citação direta de `R-105` (Eqs. 25-26) e na Tabela 1 de `R-124`. Implementado como `PorousAbsorbent(model='delany_bazley')` no motor de pesquisa (`13_Clean_Implementation/bassforge_scientific_engine.py`) |
| **R-105** | MIKI, Y. — *Acoustical properties of porous materials — modifications of Delany-Bazley models* (JASJ(E) 11(1), 19-24, 1990) | Correção do modelo acima em baixa frequência | idem | **Status: ✅ local** — `docs/referencias/R-105_Miki_1990_JASJ-11-1-19.pdf` (DOI `10.1250/ast.11.19`). Eqs. SI (30)-(34) adotadas como forma autoritativa; ressalva de rótulos `p`/`q` em (23)/(28) registrada na auditoria. Implementado como `PorousAbsorbent(model='miki')` + `PorousClosedBoxSimulation` |
| **R-124** | KOMATSU, T. — *Improvement of the Delany-Bazley and Miki models for fibrous sound-absorbing materials* (Acoust. Sci. & Tech. 29(2), 121-129, 2008) | Fonte secundária peer-review para constantes SI de DB/Miki e limites de validade | `EQ-CB-01`, `EQ-VB` | **Status: ✅ local** — `docs/referencias/R-124_Komatsu_2008_AST-29-2-121.pdf` (DOI `10.1250/ast.29.121`). Tabelas 1-2 conferem com `R-105`; nota: Miki em `R-124` usa `a=0.0699`, enquanto `R-105` Eq. (30) arredonda para `0.070` (diferença <0,15% em R) |
| **R-106** | JOHNSON, D. L.; KOPLIK, J.; DASHEN, R. — *Theory of dynamic permeability and tortuosity in fluid-saturated porous media* (JFM 176, 1987) | Modelo físico (não empírico) de absorvente | idem | Obter → base do modelo JCA |
| **R-107** | CHAMPOUX, Y.; ALLARD, J.-F. — *Dynamic tortuosity and bulk modulus in air-saturated porous media* (JAP 70, 1991) | Complemento do JCA | idem | Obter |
| **R-108** | INGARD, U.; ISING, H. — *Acoustic Nonlinearity of an Orifice* (JASA 42, 1967) | Limite de duto hoje é heurística de Mach | `EQ-PRT-06`, `EQ-PRT-07` | Obter → resistência não-linear de orifício |
| **R-109** | ISO 9613-1:1993 — *Attenuation of sound during propagation outdoors — atmospheric absorption* | `EQ-ATM` ignora absorção por frequência | `EQ-ATM-01…05` | Obter → rolloff de HF por umidade/temperatura |
| **R-110** | ANSI/ASA S1.26 — *Calculation of the absorption of sound by the atmosphere* | Equivalente US de `R-109` | idem | Cross-check |
| **R-123** | KLIPPEL, W. — modelagem térmica e proteção de transdutores (corpo de trabalho; título a confirmar) | Sem modelo térmico dinâmico | `EQ-SYS-13` | Obter → acoplar a `R-103` |

### P1 — topologias já suportadas que extrapolam o corpus clássico

| ID | Referência | Fecha a lacuna | Módulo / EQ | Ação |
|---|---|---|---|---|
| **R-111** | WEBSTER, A. G. — *Acoustical Impedance, and the Theory of Horns and of the Phonograph* (PNAS 5(7), 275–282, 1919) | Planar horn ancorado só em "Beranek semi-espaço" | `03b-physics-bp-planar.js`, `planar-horn.js` | **Status: ✅ local** — `docs/referencias/R-111_Webster_1919_PNAS-5-7-275.pdf` (DOI `10.1073/pnas.5.7.275`, domínio público via JSTOR Early Journal Content / Archive.org `jstor-84052`). Conferidas Eqs. (24)–(25) (matriz 2-portas geral `a,b,c,d`) e Eqs. (29)–(32) (matriz cônica exata $\sigma=\sigma_0 x^2$). |
| **R-112** | MUNJAL, M. L. — *Acoustics of Ducts and Mufflers* (1987; 2ª ed. 2014) | Falta referência canônica de matriz de transferência 1D com descontinuidade de área | planar, BP6, dutos | **Status: 🔴 pendente (bloqueada — reconfirmada em 2026-12-15)** — obra comercial Wiley sem cópia aberta; Archive.org 0 resultados, Google Books API HTTP 429, Semantic Scholar API HTTP 429, OpenLibrary/OpenAlex só metadados, nenhuma cópia local; `R-125` (review do próprio autor) confirma a derivação em `Munjal (1987a)` p. 60 sem transcrever a matriz 2×2. Ver `docs/AUDITORIA-PLANAR-TMM.md` §5. Sem fonte, não se promove o planar a Classe A. |
| **R-125** | MUNJAL, M. L. — *Advances in the acoustics of flow ducts and mufflers* (*Sadhana* 15(2), 57–72, 1990) | Revisão aberta do próprio autor que mapeia o escopo de `R-112` | planar, dutos (complementar) | **Status: ✅ local** — `docs/referencias/R-125_Munjal_1990_Sadhana-15-2-57.pdf` (Indian Academy of Sciences, open access). Confirma a derivação de `Munjal (1987a)` para descontinuidades de área (p. 60), mas não reproduz os elementos matriciais — **não substitui `R-112`**. |
| **R-113** | AUGSPURGER, G. L. — *Loudspeakers on Damped Pipes* (JAES 48(5), 2000) | Sem base para quarter-wave / TL | futuro TL, câmara traseira planar | Obter |
| **R-114** | VANDERKOOY, J.; LIPSHITZ, S. — trabalhos sobre *baffle step* / difração de gabinete (título exato a confirmar) | `EQ-SYS-05` está em Classe B com fonte duvidosa (`R-34`) | `EQ-SYS-05` | Obter → substituir `R-34` |
| **R-115** | WATERHOUSE, R. V. — ganho de pressão em campo difuso (JASA, anos 1950; título a confirmar) | Ganho de cabine é Classe C sem fonte | `EQ-SYS-06` | Obter → promover ou manter Classe C documentada |
| **R-116** | TOOLE, F. E. — *Sound Reproduction: The Acoustics and Psychoacoustics of Loudspeakers and Rooms* (2015) | Fronteiras, diretividade e percepção sem âncora | `EQ-SYS-04`, `EQ-SYS-06` | Obter |

### P2 — metrologia de extração e DSP

| ID | Referência | Fecha a lacuna | Módulo / EQ | Ação |
|---|---|---|---|---|
| **R-117** | D'APPOLITO, J. — *Testing Loudspeakers* (1998) | Método de massa adicionada sem fonte primária | `08b-zma-metrology.js`, `EQ-TS-12/13/14` | Obter |
| **R-118** | BRISTOW-JOHNSON, R. — *Cookbook formulae for audio EQ biquad filter coefficients* | Biquads sem referência canônica | `08-electrical-dsp.js` | Obter (domínio público) |
| **R-119** | ORFANIDIS, S. J. — *Digital Parametric Equalizer Design with Prescribed Nyquist-Frequency Gain* (JAES, 1997) | Estabilidade de biquad perto de Nyquist | `EQ-SYS-07/08` | Obter |

### P3 — metodologia de validação (responde ao `AUDIT_ROADMAP` §3)

| ID | Referência | Fecha a lacuna | Aplicação | Ação |
|---|---|---|---|---|
| **R-120** | JCGM 100:2008 — *Guide to the Expression of Uncertainty in Measurement* (GUM) | Tolerâncias de ±0,02 Hz sem base de incerteza | KPIs `F3`, `Fb`, `Vb` | Obter → bandas de incerteza reais |
| **R-121** | ASME V&V 20-2009 — *Standard for Verification and Validation in CFD and Heat Transfer* | Falta protocolo de V&V | solver numérico | Obter → adaptar o método |
| **R-122** | SALARI, K.; KNUPP, P. — *Code Verification by the Method of Manufactured Solutions* (SAND2000-1444) | Golden Master sintético compartilha premissas com a implementação | solver, testes | Obter → solução fabricada independente |

---

## 4. Mapa `EQ-*` → `R-xx`

Consolidação por domínio. Exceções e equações sem fonte estão explicitadas.

| Domínio | EQs | Referências |
|---|---|---|
| Atmosfera | ATM-01…05 | R-40, R-41, R-42, R-27, R-30 |
| Thiele-Small | TS-01…TS-11 | R-01, R-02, R-27, R-30, R-24 |
| Radiação | TS-04a | R-30, R-27, R-45 |
| Extração | TS-12 / TS-13 / TS-14 | R-02 + R-25 / R-45 / R-22 + R-02 |
| Motor | MOT-01…06 | R-02, R-27, R-22, R-43, R-44, R-25 |
| Caixa selada | CB-01…06 | R-03, R-04, R-24, R-45 |
| Bass-reflex | VB-01, VB-02a, VB-05…VB-07 | R-01, R-05, R-45 |
| Presets / empíricas | VB-03 / VB-04 | R-01, R-24, R-25 / R-07, R-19, R-05 |
| Perdas de caixa | VB-08 | R-05, R-39 (⚠️), R-45 |
| Extração numérica de $F_3$ | VB-09 | método numérico — **sem referência bibliográfica necessária** |
| Dutos | PRT-01…PRT-10 | R-11, R-12, R-13, R-14, R-05, R-16, R-25, R-19, R-27 |
| Radiador passivo | SYS-01 | R-06 |
| Band-pass | SYS-02, SYS-03 | R-32 (⚠️), R-25, R-24 |
| Ambiente | SYS-04, SYS-05, SYS-06 | R-27, R-31 / R-29, R-34 (⚠️) / **sem fonte** → R-115 |
| Filtros | SYS-07, SYS-08 | R-35 / R-33 |
| Redes passivas | SYS-09, SYS-10 | R-25, R-24 |
| Tempo / grupo | SYS-11 | R-36, R-45 |
| EPDR | SYS-12 | R-37, R-38 |
| Potência | SYS-13 | R-02, R-05, R-25, R-44 |
| **Bugs (Classe E)** | TS-04b, CB-02b, VB-02b, PRT-02c | **sem referência por definição** — documentar apenas o erro e a correção |

---

## 5. Dívidas conhecidas da base de conhecimento

Registradas aqui para não se perderem. **Nenhuma delas foi silenciosamente corrigida** neste commit.

| # | Dívida | Evidência | Ação recomendada |
|---|---|---|---|
| D-1 | Índice `N4-01` nomeia softwares comerciais de simulação | `00_Project_Inventory/03_Indice_Fontes_Cientificas_e_Lacunas.md` §Nível 4 | Reescrever o Nível 4 em termos de literatura pública + dados medidos (AGENTS.md §3.5) |
| D-2 | Autoria inconsistente do método dual added-mass | `EQ-TS-13` diz "Futtrup & Bagby"; o índice diz "Candy & Futtrup" | Resolver com `R-45` e unificar |
| D-3 | `R-32` (Geddes, bandpass) e `R-39` (Bullock, $Q_L$) têm título/data incompletos | `EQ-SYS-02/03`, `EQ-VB-08` | Completar ou rebaixar a Classe |
| D-4 | `R-34` (Linkwitz, baffle step) é atribuição provavelmente incorreta | `EQ-SYS-05` | Substituir por `R-114` |
| D-5 | ~~Citação "Leach (2003)" para preenchimento denso~~ **(✅ esclarecida em 2026-12-15)** | `09_Empirical_Parameters/01_Auditoria_Parametros_Semi_Empiricos.md` §2 | Confirmada existência: W. M. Leach Jr., *Introduction to Electroacoustics and Audio Amplifier Design*, 3ª ed., Kendall/Hunt, **2003** (ISBN `0-7575-0375-6`), consolidando o paper primário *JAES* 37(7/8), pp. 586–592 (**1989**), *"Electroacoustic-Analogous Circuit Models for Filled Enclosures"*. Citação corrigida no documento de auditoria (permanece `🟡 2ª mão` sem PDF local). |
| D-6 | `EQ-SYS-06` (ganho de cabine) é Classe C **sem nenhuma fonte** | matriz §2.7 | Ancorar em `R-115`/`R-116` ou declarar explicitamente como heurística de produto |
| D-7 | Base de pesquisa fora de controle de versão | `BassForge_Research/` está fora do `.git` | Versionar (repo próprio ou mover para `docs/research/`) |
| D-8 | Golden Master sintético compartilha premissas com a implementação | `engineering/AUDIT_ROADMAP.md` §3 | Incorporar `R-121`/`R-122` e ao menos um dataset medido externo |
| D-9 | `QtWaveguide` (20 quadrado / 24 triângulo) e `Qp=60` são perdas semi-empíricas **sem fonte**, e dominam a atenuação do guia planar (15× a 74× a perda visco-térmica de parede entre 20 e 500 Hz; medido em F2.2: 17,6×–72,2×) | `src/sim/03b-physics-bp-planar.js` L340, L360, L408; `docs/AUDITORIA-PLANAR-TMM.md` §3 (A-1, A-4); `docs/PLANAR-SENSITIVITY.md` | Ancorar em `R-112` e calibrar contra medição (Etapa D); banda de incerteza já publicada e travada por `tests/planar-sensitivity.test.js` |
| D-10 | "Planar Horn" no **app** (`03b-physics-bp-planar.js`) modela duto uniforme de área constante — **fiel ao CAD prismático** de paredes paralelas ($S_{\text{throat}}=S_{\text{mouth}}=S_t$); porém no **contrato/solver BFRD-01** (`PLANAR-SQ-001` 2,5:1, `PLANAR-TRI-001` 2:1 e `planar-horn.js`), a expansão cônica declarada é colapsada em $S_t=\sqrt{S_{\text{throat}}S_{\text{mouth}}}$ sem usar a matriz cônica de Webster (`R-111` ✅ local); radiação de boca usa aproximação de Beranek (desvio até −2,1 dB em 300 Hz contra pistão exato) | `docs/AUDITORIA-PLANAR-TMM.md` §3 (A-3, A-5); `src/sim/03b-physics-bp-planar.js` L221–303; `tools/bfrd-reference/physics/planar-horn.js` L55–57 | Documentar o túnel frontal do app como guia prismático de área constante; com `R-111` local, aplicar matriz cônica de Webster (`R-111` Eqs. 30–31) em `planar-horn.js` quando $S_{\text{mouth}} \neq S_{\text{throat}}$ e avaliar troca da radiação de boca para Bessel/Struve (`KB-05-EQ-005`) após aprovação do plano. |

---

## 6. Manutenção

- **Revisão obrigatória** ao: adicionar equação nova, corrigir bug de Classe E, ou promover uma referência de `🔴` para `✅`.
- **Regra de ouro:** nenhuma linha de código de física nova entra sem o `R-xx` correspondente já em `✅ local` ou `🟡 2ª mão` com dedução própria verificada.
- Ao obter um PDF, atualizar **Status** e preencher **DOI/ISBN** — e só então promover o `EQ-*` de Classe B/C para A, se for o caso.
- PDFs obtidos de fontes abertas ficam em `docs/referencias/` com o prefixo `R-xx_`.

---

## 7. Auditoria do módulo planar — TMM/ABCD (`03b-physics-bp-planar.js`, 2026-12-15)

Auditoria de leitura + sonda numérica **sem alteração de comportamento**; documento completo em [`docs/AUDITORIA-PLANAR-TMM.md`](./AUDITORIA-PLANAR-TMM.md).

- **Provado:** a cadeia guia uniforme com perdas → impedância de boca → impedância de garganta → câmara traseira (selada/dutada) → ponte eletromecânica é algebricamente consistente e dimensionalmente coerente; o oráculo numérico independente reproduz `H`, `Zin`, `Uc` com erro relativo ≤ 3×10⁻¹⁵ em `square`/`triangle` × `sealed`/`vented` (10–1000 Hz). `dEnd` não é contado duas vezes (só entra em `Leff_m` diagnóstico).
- **Não provado:** conformidade com a fonte canônica de TMM com descontinuidade de área (`R-112`, bloqueada) nem validade experimental (Etapa D de `engineering/PLANAR-VALIDATION-REPORT-V1.md` pendente). A concordância app × solver de referência (`tools/bfrd-reference/physics/planar-horn.js`) **não** é validação independente — o solver espelha o app com as mesmas constantes.
- **Achados (detalhe em `AUDITORIA-PLANAR-TMM.md` §3):**
  - `A-1` `QtWaveguide=20/24` é perda empírica sem fonte e domina a atenuação (15–74× a perda visco-térmica) → D-9.
  - `A-2` $Z_0$ real com $\gamma$ complexo é aproximação de baixa perda (aceitável: $\delta/r_h < 0{,}25\%$).
  - `A-3` radiação de boca de Beranek diverge do pistão exato em $ka \gtrsim 0{,}9$ (SPL do caso de referência: −1,2 dB em 200 Hz, −1,9/−2,1 dB em 300 Hz); ok na região de sintonia.
  - `A-4` `Rap` com `Qp=60` fixo difere da radiação pura do solver de referência (3,3× em 41 Hz) → D-9.
  - `A-5` o guia é duto uniforme de área constante; a expansão 2,5:1 do caso `PLANAR-SQ-001` não entra em matriz cônica/descontinuidade → D-10.
  - `A-6` seção real (retangular/triangular) aproximada por pistão circular de área equivalente.
  - `A-7` `alphaWallCoef` usa $\nu_{ar}$ e `thermoFactor` fixos em 20 °C, sem acompanhar `AtmosphereState`.
- **Status de classe:** permanece **Classe B / 🟡 2ª mão**; `QtWaveguide` e `Qp` devem ser citados como semi-empíricos sem fonte em qualquer relatório.
