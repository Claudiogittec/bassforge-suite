# Auditoria Física do Módulo Planar — TMM/ABCD 1D (`03b-physics-bp-planar.js`)

**Status:** auditoria de leitura + sonda numérica; **sem alteração de comportamento**
**Data:** 2026-12-15
**Alvo:** `src/sim/03b-physics-bp-planar.js` (linhas 221–535) e espelho `tools/bfrd-reference/physics/planar-horn.js`
**Referências:** `R-112` (Munjal) **bloqueada** (`🔴 pendente` — ver §5); `R-111` (Webster 1919) **`✅ local`** (`docs/referencias/R-111_Webster_1919_PNAS-5-7-275.pdf`); `R-125` (Munjal 1990, *Sadhana*, revisão complementar **`✅ local`**); `KB-05-EQ-003`/`KB-05-EQ-005`; `R-27`/`R-26` (2ª mão); `engineering/PLANAR-VALIDATION-REPORT-V1.md`.
**Veredito:** a álgebra do TMM/ABCD implementada é internamente consistente e dimensionalmente coerente (verificação numérica ≤ 3×10⁻¹⁵), mas **não pode ser promovida a Classe A** enquanto a fonte canônica de matriz de transferência 1D com descontinuidade de área (`R-112`) não for obtida e a Etapa D de medição não for executada. O módulo permanece **🟡 2ª mão** — e três parcelas são **semi-empíricas sem fonte suficiente** (§3).

---

## 1. Escopo e o que foi verificado

1. Leitura integral de `03b-physics-bp-planar.js`, `planar-horn.js`, `PLANAR-VALIDATION-REPORT-V1.md` e `KB-05` (§2–§3).
2. Derivação independente, em folha, da cadeia: guia uniforme com perdas → impedância de boca → impedância de entrada do guia → acoplamento com câmara traseira (selada / dutada) → ponte eletromecânica → `H`, `Zin`, `Uc`.
3. Sonda numérica (`Temp/opencode/planar_audit_probe.js`): oráculo em aritmética complexa independente da implementação em reais separados, reproduzindo `evalPlanarFrequency` para `square`/`triangle` × `sealed`/`vented` em 10–1000 Hz. Resultado: erro relativo máximo **≤ 2,6×10⁻¹⁵** em `H`, `Zin` e `Uc`. *Ressalva metodológica:* o oráculo usa as mesmas fórmulas do módulo; isso prova consistência algébrica/codificação, **não** validade física independente.
4. Sondas de desvio físico das aproximações: radiação de boca vs. pistão exato (Bessel/Struve), atenuação de parede vs. `QtWaveguide`, resistência de duto `Qp=60` vs. radiação pura (`Temp/opencode/planar_metrics.js`, `rad_impact.js`).

---

## 2. Cadeia física implementada (conforme com a derivação)

### 2.1 Guia de onda 1D com perdas (linhas 407–442)

Com $k=\omega/c$, $\gamma=\alpha+j\beta$, $\alpha=\alpha_{\text{parede}}+\dfrac{k}{2Q_t}$ e $Z_0=\rho c/S_t$ (real):

$$
\begin{bmatrix}P_1\\ U_1\end{bmatrix}
=
\begin{bmatrix}
\cosh(\gamma L_t) & Z_0\sinh(\gamma L_t)\\
Z_0^{-1}\sinh(\gamma L_t) & \cosh(\gamma L_t)
\end{bmatrix}
\begin{bmatrix}P_2\\ U_2\end{bmatrix}.
$$

A implementação em reais separados (`chA=cosh(aL)`, `cosB=cos(bL)`, etc. nas linhas 408–423) é exatamente a expansão de $\cosh(a+jb)$ e $\sinh(a+jb)$: **conforme** com `KB-05-EQ-003` e com a matriz canônica de duto uniforme.

Impedância de entrada na garganta, com radiação de boca $Z_r$:

$$
Z_{\text{th}}=\frac{A Z_r+B}{C Z_r+D},\qquad \frac{U_{\text{boca}}}{U_{\text{garganta}}}=\frac{1}{C Z_r+D}=t_u
$$

(linhas 433–442). **Conforme.**

Atenuação visco-térmica de parede (linhas 356–359):
$\alpha_{\text{parede}} = \frac{1+\frac{\gamma-1}{\sqrt{Pr}}}{r_h c}\sqrt{\frac{\nu\omega}{2}}$, com `thermoFactor = 1.4747` $=1+(1.4-1)/\sqrt{0.71}$, `nuAir = 1.516e-5`. É a forma clássica de camada-limite de Kirchhoff–Benade para $\delta \ll r_h$ — **conforme** (2ª mão; sem PDF de Kirchhoff/Benade no acervo). Validade: $r_h\approx 0{,}215\text{–}0{,}254\ \text{m}$ no caso de referência; $\delta_v(20\ \text{Hz})=0{,}49\ \text{mm}$ e $\delta_v(500\ \text{Hz})=0{,}10\ \text{mm}$, logo $\delta/r_h<0{,}25\%$ em toda a banda — a hipótese de parede larga é folgada.

### 2.2 Câmara traseira (linhas 337–343 e 389–405)

$C_{ab}=V_b/(\rho c^2)$, $M_{ap}=1/(\omega_b^2 C_{ab})$, $R_{ap}=\omega_b M_{ap}/Q_p$; perda de vazamento $G_{ab}=\omega_{\text{ref}}C_{ab}/Q_L$ em paralelo com $j\omega C_{ab}$ e, se ventilada, $Y_p=1/(R_{ap}+j\omega M_{ap})$. $Z_R=1/(G_{ab}+j\omega C_{ab}+Y_p)$. **Conforme** como rede nodal de 1 grau de liberdade; $G_{ab}$ reproduz a convenção do módulo vented/BP4 (`Q_L` = vazamento da câmara).

### 2.3 Acoplamento cone–guia–duto (linhas 444–502)

- **Selada:** $Z_{\text{carga}}=Z_R+Z_{\text{th}}$, saída só pela boca ($U_{\text{out}}/U_c=t_u$). Correto: as pressões das faces frontal e traseira se somam na equação do cone.
- **Quadrado ventilado:** $Z_{\text{carga}}=Z_R+Z_{\text{th}}$; o duto traseiro irradia no plano da boca com sinal oposto ao do guia, resultando $r_{\text{out}}=t_u+(Z_R Y_{Cb}-1)$. É a solução da rede de 1 nó da câmara traseira.
- **Triângulo/Euclides ventilado:** o duto traseiro acopla na **garganta** ($z=0$); o sistema de 2 nós (garganta e câmara) é resolvido por determinante (`dCoup`, `rU1`, `z1`), com $Z_{\text{carga}}=Z_R+Z_R Y_{Cb}\,z_1$. Equivalência algébrica com o sistema nodal verificada pela sonda (≤10⁻¹⁵).

Sem fonte primária (`R-112`), a **topologia** de acoplamento é uma decisão de modelagem documentada em `PLANAR-VALIDATION-REPORT-V1.md` e no contrato BFRD-01; não há como afirmar conformidade com Munjal. Status: **🟡**.

### 2.4 Ponte eletromecânica e saídas (linhas 504–534)

Com $Z_e=R_e+j\omega L_e$ (incluindo semi-indutância via `_evalZLe`),
$Z_{ad}=R_{am}+j(\omega M_{as}-1/(\omega C_{as}))$ e
$Z_{ae}=(Bl/S_d)^2/Z_e$:

$$
\frac{U_c}{P_g}=\frac{R_e/Z_e}{Z_{ad}+Z_{ae}+Z_{\text{carga}}},\qquad
H=j\omega M_{as}\frac{U_{\text{out}}}{P_g},\qquad
Z_{\text{in}}=R_e+\frac{(Bl/S_d)^2}{Z_{ad}+Z_{\text{carga}}}.
$$

Note que $Z_{ad}+Z_{ae}+Z_{\text{carga}}=Z_{\text{mec}}+Z_{ae}$; **conforme** com a malha eletromecânica usada em `03b` (BP4/BP6) e com a identidade $Q_{es}=\frac{R_e\sqrt{M_{ms}/C_{ms}}}{(Bl)^2}\Leftrightarrow (Bl/S_d)^2=R_{ae}R_e$, `Pg_pk=sqrt(2 Pe Rae)`. Dimensões SI conferidas (Pa·s/m³ acústico; H adimensional).

### 2.5 Correção de extremidade não é contada duas vezes

`dEnd = (8/3π)·aMouth` entra **apenas** em `Leff_m`, usado no diagnóstico `fQuarterWave = c/(4 Leff)`. O TMM usa o comprimento físico `Lt_m`, e a reactância de radiação `X_rad` em `ka≪1` vale $\frac{8}{3\pi}ka$, ou seja, já contém a mesma massa adicional equivalente. **Conforme** (sem dupla contagem); a expressão $f_{qw}=c/(4L_{\text{eff}})$ é a forma fechada de área constante e não é usada como resposta do solver.

---

## 3. Divergências e parcelas semi-empíricas (achados)

| # | Item | Código | Status | Evidência / impacto quantificado |
|---|---|---|---|---|
| A-1 | **`QtWaveguide` = 20 (quadrado) / 24 (triângulo)** adicionado como $\alpha_Q=k/(2Q_t)$ | L360, L408 | **Sem fonte** (semi-empírico) | Domina a atenuação do guia: no caso de referência (A=500, B=480, t=18, G=292 mm) a perda `Qt` é **15× a 74× maior** que a visco-térmica de parede entre 20 e 500 Hz (0,023→0,58 dB vs 0,0016→0,008 dB). Funciona como amortecedor empírico de Q; não é perda de Kirchhoff nem radiação. `PLANAR-VALIDATION-REPORT-V1.md` §2 já registra que `QtWaveguide=24` modela "perda parasita do túnel". **Não pode ir a Classe A.** |
| A-2 | **$Z_0$ real com $\gamma$ complexo** | L348, L420–423 | Aproximação de baixa perda | Duto com perdas tem $Z_c=\sqrt{z/y}$ complexo. Para $\delta/r_h<0{,}25\%$ o termo imaginário de $Z_c$ é de 2ª ordem; erro na impedância de entrada ≪1% na banda. Aceitável como aproximação documentada; substituir por $Z_c$ complexo se `R-112`/TMM exato for adotado. |
| A-3 | **Radiação de boca: Beranek empírico** $R/Z_0=\frac{ka^2}{2+ka^2}$, $X/Z_0=\frac{(8/3\pi)ka}{1+0.48ka^2}$ | `planarRadiationImpedance` (antes L425–431) | **Aproximação** (R-27 2ª mão) — **WP-13 (2026-12-17): pistão exato disponível como opção `planarRadiation='exact'` (`KB-05-EQ-005`), `beranek` segue default** | Contra o pistão exato em baffle infinito $2\pi$ (`KB-05-EQ-005`: $R=1-\frac{2J_1(2ka)}{2ka}$, $X=\frac{2\mathbf H_1(2ka)}{2ka}$): erro em $R$ −21% em $ka=1$ e −35% em $ka=2$; em $X$ −11% em $ka=1$ e +9% em $ka=2$. SPL do caso de referência: desvio **<0,05 dB até 100 Hz**, +0,14 dB em 166 Hz, **−1,2 dB em 200 Hz, −1,9/−2,1 dB em 300 Hz** (ka≈0,9–1,44), voltando a ~0,2 dB em 500 Hz. A medição reproduzida por `tools/planar-radiation-deviation.js` → `docs/PLANAR-RADIATION.md` dá, no caso de referência, 0,044 dB (≤100 Hz), **−1,29 dB @200 Hz**, **−1,89 dB @300 Hz**, −0,23 dB @500 Hz, pior −2,14 dB @241 Hz; na matriz de 8 casos o pior é −3,30 dB @334 Hz (triângulo + selada). Ou seja, a aproximação é adequada na região de sintonia (ka<1), mas **não** é exata no médio-graves. |
| A-4 | **`Rap = ω_b·Map/Qp` com `Qp=60` fixo** no duto traseiro | L340 | **Semi-empírico** | O solver de referência usa radiação pura $R_{rad}=\rho\omega^2/(2\pi c)$; no caso de referência o app usa 122,6 Pa·s/m³ constante, que é 3,3× a radiação em 41 Hz, 2,7× em 45 Hz e 0,56× em 100 Hz. O `README` do solver já registra a divergência no BP4. Impacto pequeno na resposta (Rap ≪ ωMap perto da sintonia), mas é uma **divergência app × referência** declarada. |
| A-5 | **"Planar Horn" sem matriz cônica no solver BFRD-01 vs. túnel prismático no app** | L221–370; `planar-horn.js` `effectiveParams` | Lacuna de modelo / documentação | **Distinção confirmada (2026-12-15):** no **app** (`resolvePlanarTunnelGeometry`), o CAD constrói um túnel frontal prismático de paredes paralelas ($S_{\text{throat}} = S_{\text{mouth}} = S_t$), logo o duto uniforme 1D é fisicamente fiel à geometria fabricada (o nome "Planar Horn" é topológico/comercial). Já no **solver de referência BFRD-01** (`planar-horn.js` L55–57), os casos `PLANAR-SQ-001` (2,5:1) e `PLANAR-TRI-001` (2:1) declaram `flare_type: "conical"`, mas o solver colapsa tudo em $S_t=\sqrt{S_{\text{garganta}}S_{\text{boca}}}$. Com `R-111` (Webster 1919, Eqs. 29–32) agora `✅ local`, a matriz cônica exata pode ser aplicada em `planar-horn.js` quando $S_{\text{mouth}} \neq S_{\text{throat}}$ (reduzindo-se identicamente ao duto uniforme quando $S_{\text{mouth}} = S_{\text{throat}}$). |
| A-6 | **Geometria da boca**: `aMouth = sqrt(St_total/π)` | L347 | Padronização | Substitui a seção real por um pistão circular de área equivalente; coerente com usar radiação de pistão circular 2π. Geometria real retangular/triangular fica aproximada. |
| A-7 | **Perdas de parede com `thermoFactor` e `nuAir` fixos** | L357–359 | Constantes fixas | $\nu_{ar}$ e $r_h$ fixos em 20 °C; `alphaWallCoef` não acompanha `AtmosphereState` do app se o usuário mudar temperatura/umidade (que alteram ρ, c e ν). Verificar se há `tempInput` no solver planar (linhas 648+ apenas leem temperatura para outra finalidade). |

---

## 4. Conclusão da auditoria

- **O que está provado:** a implementação é fiel à cadeia TMM/ABCD de duto uniforme com perdas, à rede nodal da câmara traseira e à ponte eletromecânica; não há erro de sinal, dimensão ou fator perdido nas equações (sonda ≤ 3×10⁻¹⁵).
- **O que não está provado:** validade experimental (Etapa D pendente) e conformidade com a fonte canônica de TMM com descontinuidade/expansão (`R-112` bloqueada). A concordância app × solver de referência **não é validação independente** (o solver foi escrito espelhando o app, mesmas constantes).
- **Status de classe:** permanece **Classe B / 🟡 2ª mão**; `QtWaveguide` e `Qp` são semi-empíricos sem fonte e devem ser citados como tal em qualquer relatório. Nenhuma linha de código de física foi alterada nesta auditoria.

### Próximos passos propostos

1. Obter `R-112` (Munjal) para definir a matriz de transferência canônica com descontinuidade de área e decidir se A-5 vira matriz cônica de Webster (`R-111`) ou se o produto renomeia/documenta "guia de área constante".
2. **Feito (WP-13, 2026-12-17):** radiação exata de pistão (Bessel/Struve) implementada como opção `planarRadiation='exact'` em `03b`, espelho BFRD-01 (`geometry.planar_radiation`) e UI (`wlPlanarRadiation`); `beranek` permanece default; desvio medido em `docs/PLANAR-RADIATION.md` e travado por `tests/planar-radiation.test.js`. Trocar o default exige decisão explícita de física/limiar.
3. Registrar `QtWaveguide` e `Qp` como parâmetros de perda empíricos explícitos na UI/contrato (ou calibrá-los contra medição da Etapa D) e alinhar `Qp` do app com a resistência de radiação do solver de referência.
4. Propagar temperatura/umidade ao cálculo de `alphaWallCoef`.

---

## 5. Tentativas de obtenção de `R-112` (Munjal) e aquisição de `R-111` / `R-125`

- OpenLibrary API: metadados ISBN 0471847380 (1987) / 9781118859926 (2014) — **sem texto**.
- OpenAlex: obra indexada (W2955104080) — **sem cópia aberta**.
- Archive.org advancedsearch (`title:(acoustics of ducts and mufflers)`): **0 resultados**.
- Google Books API: HTTP 429 (limite do serviço), repetido em duas rodadas em 2026-12-15.
- Semantic Scholar Graph API: HTTP 429 (rate limit), confirmado em 2026-12-15; obra Wiley protegida por copyright sem PDF aberto.
- Artigo open-access do próprio M. L. Munjal obtido e lido (`R-125`, *Sadhana* 15(2), pp. 57–72, 1990, `ias.ac.in`): confirma na p. 60 que a matriz comum de descontinuidade de área foi derivada em `Munjal (1987a)`, mas **não transcreve os elementos da matriz 2×2** — não substitui `R-112`.
- Varredura recursiva de PDFs em `Desktop`/`Documents` por `munjal|muffl|duct`: **nenhum arquivo local**.
- **Aquisição complementar concluída (`R-111`):** A. G. Webster (1919), *PNAS* 5(7), pp. 275–282 (domínio público via JSTOR Early Journal Content / Archive.org `jstor-84052`, DOI `10.1073/pnas.5.7.275`) salvo em `docs/referencias/R-111_Webster_1919_PNAS-5-7-275.pdf` (`✅ local`).

Conclusão: `R-112` permanece `🔴 pendente (bloqueada)`; não se implementa nada dependente dela nem se promove o planar a Classe A. `R-111` foi desbloqueada (`✅ local`) para embasar a decisão de `D-10`.
