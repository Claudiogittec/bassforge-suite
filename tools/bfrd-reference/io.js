// BFRD-01 — Validação de entrada/saída conforme CONTRACT v1.0
//
// Funções puras. Sem dependência de src/.
// Referência: engineering/bfrd/BFRD-01-CONTRACT.md v1.0 §3–§10

'use strict';

const CONTRACT_VERSION = '1.0';

// ─────────────────────────────────────────────────────────────────────────────
// Utilitários de validação
// ─────────────────────────────────────────────────────────────────────────────
function fail(code, message, path) {
  const err = new Error(message);
  err.code = code;
  err.path = path || null;
  return err;
}

function isObj(x) {
  return x !== null && typeof x === 'object' && !Array.isArray(x);
}

function num(v, path) {
  if (!isObj(v) || typeof v.value !== 'number' || !Number.isFinite(v.value)) {
    throw fail('IO_INVALID_NUMBER', `valor numérico inválido em ${path}`, path);
  }
  if (typeof v.unit !== 'string') {
    throw fail('IO_MISSING_UNIT', `unidade ausente em ${path}`, path);
  }
  return v.value;
}

// ─────────────────────────────────────────────────────────────────────────────
// §3 driver
// ─────────────────────────────────────────────────────────────────────────────
const DRIVER_PRIMARY_KEYS = Object.freeze([
  'Fs', 'Re', 'Qes', 'Qms', 'Mms', 'Sd', 'Xmax', 'Le', 'BL',
]);

function validateDriver(driver) {
  if (!isObj(driver)) throw fail('IO_DRIVER_MISSING', 'bloco driver ausente');
  if (driver.id !== 'BFRD-01') {
    throw fail('IO_DRIVER_ID', `driver.id deve ser "BFRD-01", recebido "${driver.id}"`);
  }
  if (typeof driver.spec_version !== 'string') {
    throw fail('IO_SPEC_VERSION', 'driver.spec_version ausente');
  }
  if (typeof driver.spec_hash !== 'string' || driver.spec_hash.length === 0) {
    throw fail('IO_SPEC_HASH', 'driver.spec_hash ausente');
  }
  if (!isObj(driver.params)) {
    throw fail('IO_PARAMS_MISSING', 'driver.params ausente');
  }
  // Somente primários: nenhum derivado, nenhum metadado.
  const keys = Object.keys(driver.params);
  for (const k of keys) {
    if (!DRIVER_PRIMARY_KEYS.includes(k)) {
      throw fail('IO_DRIVER_NON_PRIMARY',
        `driver.params contém chave não-primária "${k}"`, `driver.params.${k}`);
    }
  }
  for (const k of DRIVER_PRIMARY_KEYS) {
    if (!(k in driver.params)) {
      throw fail('IO_DRIVER_MISSING_KEY',
        `driver.params falta primário "${k}"`, `driver.params.${k}`);
    }
    num(driver.params[k], `driver.params.${k}`);
  }
  return true;
}

// ─────────────────────────────────────────────────────────────────────────────
// §4 environment
// ─────────────────────────────────────────────────────────────────────────────
const ENV_KEYS = Object.freeze(['P0', 'rho0', 'c0', 'T']);

function validateEnvironment(env) {
  if (env === undefined || env === null) return true; // opcional, defaults aplicados
  if (!isObj(env)) throw fail('IO_ENV_INVALID', 'bloco environment inválido');
  for (const k of ENV_KEYS) {
    if (!(k in env)) {
      throw fail('IO_ENV_MISSING_KEY', `environment falta "${k}"`, `environment.${k}`);
    }
    num(env[k], `environment.${k}`);
  }
  return true;
}

// ─────────────────────────────────────────────────────────────────────────────
// §5 architecture
// ─────────────────────────────────────────────────────────────────────────────
const ARCH_TYPES = Object.freeze([
  'free_air', 'sealed', 'vented', 'bp4', 'bp6_parallel', 'planar_horn',
]);

function validateArchitecture(arch) {
  if (!isObj(arch)) throw fail('IO_ARCH_MISSING', 'bloco architecture ausente');
  if (!ARCH_TYPES.includes(arch.type)) {
    throw fail('IO_ARCH_TYPE', `architecture.type inválido: "${arch.type}"`);
  }
  if (arch.schema_version !== '1.0') {
    throw fail('IO_ARCH_SCHEMA',
      `architecture.schema_version deve ser "1.0", recebido "${arch.schema_version}"`);
  }
  if (!isObj(arch.geometry)) {
    throw fail('IO_ARCH_GEOMETRY', 'architecture.geometry ausente');
  }
  return true;
}

// ─────────────────────────────────────────────────────────────────────────────
// §6 test_case
// ─────────────────────────────────────────────────────────────────────────────
const EXCITATION_UNIT_BY_TYPE = Object.freeze({
  voltage: 'V',
  current: 'A',
  power: 'W',
});

function validateTestCase(tc) {
  if (!isObj(tc)) throw fail('IO_TC_MISSING', 'bloco test_case ausente');
  if (typeof tc.id !== 'string' || tc.id.length === 0) {
    throw fail('IO_TC_ID', 'test_case.id ausente');
  }
  if (!isObj(tc.excitation)) {
    throw fail('IO_TC_EXCITATION', 'test_case.excitation ausente');
  }
  if (!['voltage', 'current', 'power'].includes(tc.excitation.type)) {
    throw fail('IO_TC_EXCITATION_TYPE',
      `excitation.type inválido: "${tc.excitation.type}"`);
  }
  const excVal = num(tc.excitation.value, 'test_case.excitation.value');
  const expectedUnit = EXCITATION_UNIT_BY_TYPE[tc.excitation.type];
  if (tc.excitation.value.unit !== expectedUnit) {
    throw fail('IO_EXCITATION_UNIT_MISMATCH',
      `excitation.value.unit "${tc.excitation.value.unit}" incompatível com type "${tc.excitation.type}" (esperado "${expectedUnit}")`,
      'test_case.excitation.value.unit');
  }
  if (tc.excitation.type === 'power' ? excVal <= 0 : excVal < 0) {
    throw fail('IO_EXCITATION_VALUE_INVALID',
      `excitation.value.value inválido (${excVal}) para type "${tc.excitation.type}"`,
      'test_case.excitation.value.value');
  }
  if (tc.excitation.source_impedance !== undefined && tc.excitation.source_impedance !== null) {
    const siVal = num(tc.excitation.source_impedance, 'test_case.excitation.source_impedance');
    if (tc.excitation.source_impedance.unit !== 'ohm' || siVal < 0) {
      throw fail('IO_SOURCE_IMPEDANCE_INVALID',
        'test_case.excitation.source_impedance deve ter unidade "ohm" e valor >= 0',
        'test_case.excitation.source_impedance');
    }
  }
  if (!isObj(tc.frequency_grid)) {
    throw fail('IO_TC_GRID', 'test_case.frequency_grid ausente');
  }
  if (!['log', 'linear', 'explicit'].includes(tc.frequency_grid.type)) {
    throw fail('IO_TC_GRID_TYPE',
      `frequency_grid.type inválido: "${tc.frequency_grid.type}"`);
  }
  if (tc.frequency_grid.type !== 'explicit') {
    num(tc.frequency_grid.start, 'test_case.frequency_grid.start');
    num(tc.frequency_grid.stop,  'test_case.frequency_grid.stop');
    if (typeof tc.frequency_grid.points !== 'number' ||
        tc.frequency_grid.points < 100) {
      throw fail('IO_TC_GRID_POINTS',
        'frequency_grid.points deve ser >= 100');
    }
  }
  if (!Array.isArray(tc.reference_frequencies) ||
      tc.reference_frequencies.length === 0) {
    throw fail('IO_TC_REF_FREQS',
      'test_case.reference_frequencies ausente ou vazio');
  }
  for (const rf of tc.reference_frequencies) {
    num(rf, 'test_case.reference_frequencies[]');
  }
  if (!Array.isArray(tc.outputs_requested) || tc.outputs_requested.length === 0) {
    throw fail('IO_TC_OUTPUTS',
      'test_case.outputs_requested ausente ou vazio');
  }
  return true;
}

// ─────────────────────────────────────────────────────────────────────────────
// Validação global (entrypoint)
// ─────────────────────────────────────────────────────────────────────────────
function validateInput(input) {
  if (!isObj(input)) throw fail('IO_INPUT', 'entrada deve ser objeto');
  validateDriver(input.driver);
  validateEnvironment(input.environment);
  validateArchitecture(input.architecture);
  validateTestCase(input.test_case);
  return true;
}

// ─────────────────────────────────────────────────────────────────────────────
// §7 results — helpers de construção
// ─────────────────────────────────────────────────────────────────────────────
const OUTPUT_MAP = Object.freeze({
  spl_rel:        'spl_rel_db',
  spl_abs:        'spl_abs_db',
  excursion:      'excursion_m',
  excursion_peak: 'excursion_peak_m',
  velocity:       'velocity_m_s',
  impedance:      'impedance',
  air_velocity:   'air_velocity_m_s',
  group_delay:    'group_delay_ms',
  power_elec:     'power_elec_w',
  power_acoustic: 'power_acoustic_w',
});

function buildResults({ freq_hz, arrays, resonances, reference_points, excursion_kind }) {
  const out = { freq_hz: Array.from(freq_hz) };
  // Fase 5.0.1: metadado de convenção (ver conventions.js). Omitido quando a
  // topologia não declara — esboços MODEL_INCOMPLETE não têm convenção.
  if (typeof excursion_kind === 'string') out.excursion_kind = excursion_kind;
  for (const [k, v] of Object.entries(arrays || {})) {
    if (Array.isArray(v)) out[k] = Array.from(v);
    else if (v === null) out[k] = null;
  }
  out.resonances_hz = Array.isArray(resonances) ? resonances.slice() : [];
  out.reference_points = reference_points || {};
  return out;
}

function buildDiagnostics({ status, messages, consistency }) {
  return {
    status: status || 'ok',
    messages: Array.isArray(messages) ? messages.slice() : [],
    consistency_checks: (consistency && consistency.checks)
      ? consistency.checks.map(c => Object.freeze({
          id: c.id, passed: c.passed,
          expected: c.expected, actual: c.actual,
        }))
      : [],
  };
}

function buildMetadata({ spec_hash, contract_hash, solver_version, solver_commit, results_hash }) {
  return {
    spec_version: '1.0.1',
    spec_hash,
    contract_version: CONTRACT_VERSION,
    contract_hash,
    solver_version,
    solver_commit,
    timestamp_utc: new Date().toISOString(),
    deterministic: true,
    results_hash,
  };
}

module.exports = Object.freeze({
  CONTRACT_VERSION,
  DRIVER_PRIMARY_KEYS,
  ARCH_TYPES,
  OUTPUT_MAP,
  validateDriver, validateEnvironment, validateArchitecture,
  validateTestCase, validateInput,
  buildResults, buildDiagnostics, buildMetadata,
});
