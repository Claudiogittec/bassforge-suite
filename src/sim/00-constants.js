"use strict";
/**
 * BassForge — Constantes atmosféricas e de referência (módulo 00)
 *
 * Fonte única de verdade para as grandezas que estavam duplicadas em 19
 * pontos do bundle (`docs/PHASE-2-PLAN.md`, WP-06). Nenhuma fórmula nova:
 * as expressões abaixo reproduzem exatamente os valores que o restante do
 * simulador já usava, apenas centralizadas.
 *
 * Rastreabilidade (docs/SCIENCE-TRACEABILITY.md):
 *   EQ-ATM-04 — c(T) = 20,0547605·√(T_K)   [R-27 Beranek, 🟡 2ª mão]
 *   EQ-ATM-03 — ρ(T) ≈ ρ20·(293,15/T_K)    [gás ideal a pressão constante;
 *               R-42 CIPM-2007 fica como refinamento futuro documentado]
 *   EQ-MOT-03 — K_SPL = ρc/(2π·4×10⁻¹⁰)    [p_ref = 20 µPa, R-02/R-27]
 *
 * Contrato: funções puras, sem DOM. `tempC` inválido cai no padrão de 20 °C.
 */

/** Referência atmosférica de 20 °C (ar seco, 101,325 kPa). */
const BF_ATMO_REF = Object.freeze({
  tempC: 20.0,
  c: 343.370064,
  rho: 1.205585,
  gamma: 1.400,
  p_atm_hpa: 1013.25
});

/**
 * Velocidade do som no ar seco em função da temperatura (EQ-ATM-04).
 * @param {number} tempC temperatura em °C
 * @returns {number} velocidade em m/s (331,450 @ 0 °C | 343,370 @ 20 °C)
 */
function speedOfSound(tempC) {
  const t = Number.isFinite(Number(tempC)) ? Number(tempC) : BF_ATMO_REF.tempC;
  const tK = Math.max(1.0, 273.15 + t);
  return 20.0547605 * Math.sqrt(tK);
}

/**
 * Massa específica do ar seco por gás ideal a pressão constante (EQ-ATM-03).
 * Reproduz o modelo já usado no solver: ρ = 1,205585·(293,15/T_K).
 * @param {number} tempC temperatura em °C
 * @returns {number} densidade em kg/m³ (1,205585 @ 20 °C)
 */
function airDensity(tempC) {
  const t = Number.isFinite(Number(tempC)) ? Number(tempC) : BF_ATMO_REF.tempC;
  const tK = Math.max(1.0, 273.15 + t);
  return 1.205585 * (293.15 / tK);
}

/**
 * Constante de sensibilidade K_SPL = ρc/(2π·p_ref²) com p_ref = 20 µPa
 * (EQ-MOT-03). `SPL_1W/1m = 10·log10(K_SPL·η0)`.
 * @param {number} rho densidade em kg/m³
 * @param {number} c velocidade do som em m/s
 * @returns {number} K_SPL (adimensional, η0 em fração)
 */
function splConstantFromRhoC(rho, c) {
  const r = Number.isFinite(Number(rho)) && Number(rho) > 0 ? Number(rho) : BF_ATMO_REF.rho;
  const v = Number.isFinite(Number(c)) && Number(c) > 0 ? Number(c) : BF_ATMO_REF.c;
  return (r * v) / (2.0 * Math.PI * 4e-10);
}
