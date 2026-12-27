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

/** Referência atmosférica de 20 °C (convenção calibrada legada @ 101,325 kPa). */
const BF_ATMO_REF = Object.freeze({
  tempC: 20.0,
  c: 343.370064,
  rho: 1.205585,
  gamma: 1.400,
  p_atm_hpa: 1013.25,
  rd_dry: 287.058,
  convention: 'calibrated_legacy_20C'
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
 * Massa específica de ar seco ideal (R_d = 287,058 J/(kg·K), +0,124% vs legado 1,205585 @ 20 °C)
 * para uso em cálculos ambientais explícitos (padrão científico global ISO 2533 / gás ideal).
 */
function airDensityDryIdeal(tempC, pAtmHpa = BF_ATMO_REF.p_atm_hpa) {
  const t = Number.isFinite(Number(tempC)) ? Number(tempC) : BF_ATMO_REF.tempC;
  const p = Number.isFinite(Number(pAtmHpa)) && Number(pAtmHpa) > 0 ? Number(pAtmHpa) : BF_ATMO_REF.p_atm_hpa;
  const tK = Math.max(1.0, 273.15 + t);
  return (p * 100.0) / (BF_ATMO_REF.rd_dry * tK);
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

/**
 * Fonte única de verdade para o estado atmosférico do projeto.
 * Preserva 0 °C (não usa fallback `|| 20`) e valida limites físicos (> -273,15 °C).
 * @param {number|string} [tempOverride]
 * @returns {{ tempC: number, c: number, rho: number, pAtmHpa: number, convention: string }}
 */
function getProjectAtmosphere(tempOverride) {
  let raw = tempOverride;
  if (raw === undefined || raw === null || raw === '') {
    raw = (typeof document !== 'undefined') ? document.getElementById('tempInput')?.value : undefined;
  }
  const parsed = (raw === undefined || raw === null || String(raw).trim() === '') ? NaN : Number(raw);
  const tempC = (Number.isFinite(parsed) && parsed > -273.15) ? parsed : BF_ATMO_REF.tempC;
  return Object.freeze({
    tempC,
    c: speedOfSound(tempC),
    rho: airDensity(tempC),
    pAtmHpa: BF_ATMO_REF.p_atm_hpa,
    convention: BF_ATMO_REF.convention
  });
}

const BF_PREFS_STORAGE_KEY = 'BASSFORGE_PREFS_V1';
const BF_FACTORY_DEFAULTS = Object.freeze({
  preset: 'bfrd01',
  ql: 7.0,
  tempC: 20.0,
  cabinLen: 3.4,
  room: Object.freeze({ len: 5.0, wid: 4.0, hgt: 2.7, placement: 'quarter', rt60: 0.45 }),
  analysisEnv: 'automotive',
  chartOpts: Object.freeze({ fMin: 5, fMax: 1000, autoScaleY: true, showMarkers: false, showLimits: true, showAmpPhase: false, expandedLogY: false }),
  cad: Object.freeze({
    shape: 'rectangular', thickness: 18, mountMode: 'normal', angle: 15,
    portLayout: 'independent', portRouting: 'straight', portOffset: 0,
    slotOrient: 'horizontal', slotWallThick: 18, triCount: 4, triA: 14,
    battens: 0, sheetPrice: 260, wheelCut: 0,
    matrixCols: 1, matrixRows: 1, wheelArch: false, protectBar: false,
    viewMode: 'exploded', explodeRatio: 0.0, camXray: true, material3d: 'mdf'
  }),
  dsp: Object.freeze({
    lpfEnabled: false, lpfCutoff: 80.0, lpfType: 'LR24',
    ltEnabled: false, ltFp: 28.0, ltQp: 0.707,
    thermalDeltaT: 0, applyAmpLimits: false, usePathDelay: false, applyZobel: false
  })
});

// ============================================================================
// IDENTIDADE DE REVISÃO DO PROJETO E MATRIZ DE INVALIDAÇÃO (BF-WF-011, v1.5)
// Referência: docs/BF-ENGINEERING-WORKFLOW-01.md §2.1
// ============================================================================
const BF_PROJECT_STATE_REV_KEYS = Object.freeze([
  'driverRev', 'simRefRev', 'alignmentRev', 'limitsRev', 'protectionRev', 'envRev', 'cadRev'
]);

const BF_INVALIDATION_MATRIX = Object.freeze({
  driver: Object.freeze({
    revs: Object.freeze(['driverRev']),
    stale: Object.freeze(['simRef', 'alignment', 'limits', 'protection', 'env', 'electrical', 'cad', 'export'])
  }),
  simRef: Object.freeze({
    revs: Object.freeze(['simRefRev']),
    stale: Object.freeze(['simRef', 'alignment', 'limits', 'protection', 'env', 'export'])
  }),
  alignment: Object.freeze({
    revs: Object.freeze(['alignmentRev']),
    stale: Object.freeze(['limits', 'electrical', 'protection', 'env', 'cad', 'export'])
  }),
  limits: Object.freeze({
    revs: Object.freeze(['limitsRev']),
    stale: Object.freeze(['limits', 'electrical', 'protection', 'env', 'export'])
  }),
  protection: Object.freeze({
    revs: Object.freeze(['protectionRev']),
    stale: Object.freeze(['protection', 'limits', 'env', 'export'])
  }),
  env: Object.freeze({
    revs: Object.freeze(['envRev']),
    stale: Object.freeze(['env', 'export'])
  }),
  cad_constructive: Object.freeze({
    revs: Object.freeze(['cadRev']),
    stale: Object.freeze(['cad', 'export'])
  }),
  cad_acoustic: Object.freeze({
    revs: Object.freeze(['cadRev', 'alignmentRev']),
    stale: Object.freeze(['alignment', 'limits', 'electrical', 'protection', 'env', 'cad', 'export'])
  })
});

const projectStateRev = {
  driverRev: 0,
  simRefRev: 0,
  alignmentRev: 0,
  limitsRev: 0,
  protectionRev: 0,
  envRev: 0,
  cadRev: 0
};

const _projectStaleArtifacts = new Set([
  'simRef', 'alignment', 'limits', 'protection', 'env', 'electrical', 'cad', 'export'
]);

function bumpProjectStateRev(eventType) {
  const rule = BF_INVALIDATION_MATRIX[eventType];
  if (!rule) return getProjectStateSnapshot();
  for (let i = 0; i < rule.revs.length; i++) {
    const rk = rule.revs[i];
    projectStateRev[rk] = (Number.isInteger(projectStateRev[rk]) ? projectStateRev[rk] : 0) + 1;
  }
  for (let i = 0; i < rule.stale.length; i++) {
    _projectStaleArtifacts.add(rule.stale[i]);
  }
  return getProjectStateSnapshot();
}

function markProjectStageFresh(stage) {
  if (typeof stage === 'string') _projectStaleArtifacts.delete(stage);
}

function isProjectStageStale(stage) {
  return _projectStaleArtifacts.has(stage);
}

function getProjectStaleArtifacts() {
  return Array.from(_projectStaleArtifacts);
}

function getProjectStateSnapshot() {
  return {
    driverRev: projectStateRev.driverRev,
    simRefRev: projectStateRev.simRefRev,
    alignmentRev: projectStateRev.alignmentRev,
    limitsRev: projectStateRev.limitsRev,
    protectionRev: projectStateRev.protectionRev,
    envRev: projectStateRev.envRev,
    cadRev: projectStateRev.cadRev,
    staleArtifacts: Array.from(_projectStaleArtifacts)
  };
}
