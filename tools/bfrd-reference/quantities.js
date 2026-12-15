
// BFRD-01 — Módulo 1: Grandezas Físicas Unificadas em SI
//
// Funções puras em SI. Sem dependência de src/.
// Escopo acústico: modelo de fonte compacta em campo distante, hemisférico (2π),
// a r = 1 m (p_ref = 20 µPa), sob hipótese de coerência de fase (ka << 1).
// Referência: BFRD-01-CONTRACT.md §13.2 (Adendo v1.1)

'use strict';

const P_REF_PA = 20e-6;
const SQRT2 = Math.SQRT2;

function displacementRmsFromVelocity(vRmsMs, fHz) {
  if (!Number.isFinite(vRmsMs) || !Number.isFinite(fHz) || fHz <= 0) {
    throw new Error(`Parâmetros inválidos para deslocamento RMS: v=${vRmsMs}, f=${fHz}`);
  }
  return Math.abs(vRmsMs) / (2 * Math.PI * fHz);
}

function displacementPeakFromRms(xRmsM) {
  if (!Number.isFinite(xRmsM) || xRmsM < 0) {
    throw new Error(`Deslocamento RMS inválido: ${xRmsM}`);
  }
  return SQRT2 * xRmsM;
}

function xmaxUtilization(xPeakM, xMaxM) {
  if (!Number.isFinite(xPeakM) || !Number.isFinite(xMaxM) || xMaxM <= 0) {
    throw new Error(`Parâmetros inválidos para comparação com Xmax: xPeak=${xPeakM}, Xmax=${xMaxM}`);
  }
  return xPeakM / xMaxM;
}

/**
 * Pressão RMS em campo distante hemisférico (2π) de fonte compacta (ka << 1):
 *   p_rms(f) = rho0 · ω · |U_total(f)| / (2π · r)
 */
function pressureRmsCompact2Pi(uRmsM3s, fHz, env, rM = 1.0) {
  const w = 2 * Math.PI * fHz;
  return (env.rho0 * w * Math.abs(uRmsM3s)) / (2 * Math.PI * rM);
}

/**
 * SPL absoluto (dB SPL, ref 20 µPa) em modelo compacto hemisférico 2π a r = 1 m.
 */
function splAbsCompact2Pi(uRmsM3s, fHz, env, rM = 1.0) {
  const pRms = pressureRmsCompact2Pi(uRmsM3s, fHz, env, rM);
  return 20 * Math.log10(Math.max(1e-30, pRms) / P_REF_PA);
}

function splRelFromAbs(splAbsDb, splRefDb) {
  return splAbsDb - splRefDb;
}

/**
 * Potência acústica radiada em campo hemisférico 2π por fonte compacta (ka << 1):
 *   P_ac(f) = (rho0 · ω² · |U_total(f)|²) / (2π · c0)
 */
function acousticPowerCompact2Pi(uRmsM3s, fHz, env) {
  const w = 2 * Math.PI * fHz;
  const u = Math.abs(uRmsM3s);
  return (env.rho0 * w * w * u * u) / (2 * Math.PI * env.c0);
}

function verifyPassivity(pAcousticW, pElecW, tol = 1e-9) {
  return Number.isFinite(pAcousticW) && Number.isFinite(pElecW) &&
    pAcousticW >= -tol && pAcousticW <= pElecW + tol;
}

function unsupportedOutput(fieldName, reason) {
  return {
    value: null,
    diagnostic: {
      level: 'warning',
      code: 'OUTPUT_UNSUPPORTED',
      field: fieldName,
      text: `Campo "${fieldName}" não suportado: ${reason}`,
    },
  };
}

module.exports = Object.freeze({
  P_REF_PA,
  SQRT2,
  displacementRmsFromVelocity,
  displacementPeakFromRms,
  xmaxUtilization,
  pressureRmsCompact2Pi,
  splAbsCompact2Pi,
  splRelFromAbs,
  acousticPowerCompact2Pi,
  verifyPassivity,
  unsupportedOutput,
});
