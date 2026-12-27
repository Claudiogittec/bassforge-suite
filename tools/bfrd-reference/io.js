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

function posQty(v, expectedUnit, path) {
  if (!isObj(v) || typeof v.value !== 'number' || !Number.isFinite(v.value) || v.value <= 0) {
    throw fail('IO_INVALID', `grandeza positiva finita inválida em ${path}`, path);
  }
  if (v.unit !== expectedUnit) {
    throw fail('IO_INVALID', `unidade inválida em ${path}: esperado "${expectedUnit}", recebido "${v.unit}"`, path);
  }
  return v.value;
}

function validateQlConfig(geom, pathPrefix, opts = {}) {
  const allowLosslessLegacyInfinity = Boolean(opts.allowLosslessLegacyInfinity);
  const hasMode = ('ql_mode' in geom) && geom.ql_mode !== undefined;
  const hasVal = ('ql_value' in geom) && geom.ql_value !== undefined;
  if (hasMode || hasVal) {
    if (geom.ql_mode === 'finite') {
      if (typeof geom.ql_value !== 'number' || !Number.isFinite(geom.ql_value) || geom.ql_value <= 0) {
        throw fail('IO_INVALID', `ql_mode="finite" exige ql_value finito > 0 em ${pathPrefix}`, `${pathPrefix}.ql_value`);
      }
    } else if (geom.ql_mode === 'lossless') {
      if (geom.ql_value !== null) {
        throw fail('IO_INVALID', `ql_mode="lossless" exige ql_value === null em ${pathPrefix}`, `${pathPrefix}.ql_value`);
      }
    } else {
      throw fail('IO_INVALID', `ql_mode inválido ("${geom.ql_mode}") em ${pathPrefix}`, `${pathPrefix}.ql_mode`);
    }
  }
  if ('Ql' in geom && geom.Ql !== undefined) {
    const q = geom.Ql;
    if (!isObj(q) || q.unit !== '1' || typeof q.value !== 'number') {
      throw fail('IO_INVALID', `Ql inválido em ${pathPrefix}.Ql`, `${pathPrefix}.Ql`);
    }
    if (q.value === Infinity) {
      if (!allowLosslessLegacyInfinity) {
        throw fail('IO_INVALID', `Ql=Infinity não permitido em ${pathPrefix}.Ql (use ql_mode="lossless", ql_value=null)`, `${pathPrefix}.Ql`);
      }
    } else if (!Number.isFinite(q.value) || q.value <= 0) {
      throw fail('IO_INVALID', `Ql deve ser finito > 0 em ${pathPrefix}.Ql`, `${pathPrefix}.Ql`);
    }
  }
}

function validatePortGeometry(port, path) {
  if (!isObj(port)) {
    throw fail('IO_INVALID', `duto ausente ou inválido em ${path}`, path);
  }
  const hasDia = ('diameter' in port) && port.diameter !== undefined;
  const hasArea = ('area' in port) && port.area !== undefined;
  if (!hasDia && !hasArea) {
    throw fail('IO_INVALID', `duto exige diameter ou area em ${path}`, path);
  }
  if (hasDia) posQty(port.diameter, 'm', `${path}.diameter`);
  if (hasArea) posQty(port.area, 'm2', `${path}.area`);
  posQty(port.length, 'm', `${path}.length`);
  if ('count' in port && port.count !== undefined) {
    if (typeof port.count !== 'number' || !Number.isInteger(port.count) || port.count < 1) {
      throw fail('IO_INVALID', `port.count deve ser inteiro >= 1 em ${path}.count`, `${path}.count`);
    }
  }
  if ('k_factor' in port && port.k_factor !== undefined) {
    if (typeof port.k_factor !== 'number' || !Number.isFinite(port.k_factor) || port.k_factor < 0) {
      throw fail('IO_INVALID', `port.k_factor deve ser finito >= 0 em ${path}.k_factor`, `${path}.k_factor`);
    }
  }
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
    const v = num(driver.params[k], `driver.params.${k}`);
    if (k === 'Le' ? v < 0 : v <= 0) {
      throw fail('IO_INVALID',
        `driver.params.${k} fora de faixa física (${v})`, `driver.params.${k}`);
    }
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
    const v = num(env[k], `environment.${k}`);
    if (k === 'T' ? v <= -273.15 : v <= 0) {
      throw fail('IO_INVALID', `environment.${k} fora de faixa física (${v})`, `environment.${k}`);
    }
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
  const g = arch.geometry;
  const gPath = 'architecture.geometry';
  if (arch.type === 'free_air') {
    if (Object.keys(g).length !== 0) {
      throw fail('IO_INVALID', 'free_air exige architecture.geometry vazio {}', gPath);
    }
  } else if (arch.type === 'sealed') {
    const allowedSealed = new Set(['Vb', 'Ql', 'ql_mode', 'ql_value', 'filling', 'fill']);
    for (const k of Object.keys(g)) {
      if (!allowedSealed.has(k)) {
        throw fail('IO_INVALID', `campo espúrio "${k}" em geometry de sealed`, `${gPath}.${k}`);
      }
    }
    posQty(g.Vb, 'm3', `${gPath}.Vb`);
    validateQlConfig(g, gPath, { allowLosslessLegacyInfinity: true });
  } else if (arch.type === 'vented') {
    posQty(g.Vb, 'm3', `${gPath}.Vb`);
    if (g.Fb !== undefined && g.Fb !== null) posQty(g.Fb, 'Hz', `${gPath}.Fb`);
    validatePortGeometry(g.port, `${gPath}.port`);
    validateQlConfig(g, gPath, { allowLosslessLegacyInfinity: false });
  } else if (arch.type === 'bp4') {
    posQty(g.V_rear, 'm3', `${gPath}.V_rear`);
    posQty(g.V_front, 'm3', `${gPath}.V_front`);
    if (g.Fb !== undefined && g.Fb !== null) posQty(g.Fb, 'Hz', `${gPath}.Fb`);
    validatePortGeometry(g.port, `${gPath}.port`);
    validateQlConfig(g, gPath, { allowLosslessLegacyInfinity: false });
  } else if (arch.type === 'bp6_parallel') {
    posQty(g.V_rear, 'm3', `${gPath}.V_rear`);
    posQty(g.V_front, 'm3', `${gPath}.V_front`);
    if (g.Fb_rear !== undefined && g.Fb_rear !== null) posQty(g.Fb_rear, 'Hz', `${gPath}.Fb_rear`);
    if (g.Fb_front !== undefined && g.Fb_front !== null) posQty(g.Fb_front, 'Hz', `${gPath}.Fb_front`);
    validatePortGeometry(g.port_rear, `${gPath}.port_rear`);
    validatePortGeometry(g.port_front, `${gPath}.port_front`);
    validateQlConfig(g, gPath, { allowLosslessLegacyInfinity: false });
  } else if (arch.type === 'planar_horn') {
    posQty(g.V_rear, 'm3', `${gPath}.V_rear`);
    posQty(g.throat_area, 'm2', `${gPath}.throat_area`);
    posQty(g.mouth_area, 'm2', `${gPath}.mouth_area`);
    posQty(g.length, 'm', `${gPath}.length`);
    if (g.planar_style !== undefined && !['square', 'triangle', 'round'].includes(g.planar_style)) {
      throw fail('IO_INVALID', `planar_style inválido: "${g.planar_style}"`, `${gPath}.planar_style`);
    }
    if (g.rear_mode !== undefined && !['vented', 'sealed'].includes(g.rear_mode)) {
      throw fail('IO_INVALID', `rear_mode inválido: "${g.rear_mode}"`, `${gPath}.rear_mode`);
    }
    const radModel = g.radiation_model !== undefined ? g.radiation_model : g.planar_radiation;
    if (radModel !== undefined && !['beranek', 'exact'].includes(radModel)) {
      throw fail('IO_INVALID', `radiation_model inválido: "${radModel}"`, `${gPath}.radiation_model`);
    }
    if (g.Fb_rear !== undefined && g.Fb_rear !== null) posQty(g.Fb_rear, 'Hz', `${gPath}.Fb_rear`);
    validateQlConfig(g, gPath, { allowLosslessLegacyInfinity: false });
    if (g.rear_mode === 'vented') {
      validatePortGeometry(g.rear_vent, `${gPath}.rear_vent`);
    } else if (g.rear_mode === 'sealed') {
      if (g.rear_vent !== undefined && g.rear_vent !== null && (!isObj(g.rear_vent) || Object.keys(g.rear_vent).length > 0)) {
        throw fail('IO_INVALID', 'planar_horn sealed não permite rear_vent não vazio', `${gPath}.rear_vent`);
      }
    } else if (g.rear_vent !== undefined && g.rear_vent !== null && isObj(g.rear_vent) && Object.keys(g.rear_vent).length > 0) {
      validatePortGeometry(g.rear_vent, `${gPath}.rear_vent`);
    }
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
    const fStart = num(tc.frequency_grid.start, 'test_case.frequency_grid.start');
    const fStop = num(tc.frequency_grid.stop,  'test_case.frequency_grid.stop');
    if (fStart <= 0 || fStop <= fStart) {
      throw fail('IO_INVALID', 'frequency_grid.start/stop inválidos (exige 0 < start < stop)', 'test_case.frequency_grid');
    }
    if (typeof tc.frequency_grid.points !== 'number' || !Number.isInteger(tc.frequency_grid.points) ||
        tc.frequency_grid.points < 100) {
      throw fail('IO_TC_GRID_POINTS',
        'frequency_grid.points deve ser >= 100');
    }
  } else {
    if (!Array.isArray(tc.frequency_grid.points) || tc.frequency_grid.points.length === 0) {
      throw fail('IO_INVALID', 'frequency_grid.points explícito deve ser array não vazio', 'test_case.frequency_grid.points');
    }
    for (let i = 0; i < tc.frequency_grid.points.length; i++) {
      const fv = num(tc.frequency_grid.points[i], `test_case.frequency_grid.points[${i}]`);
      if (fv <= 0) {
        throw fail('IO_INVALID', `frequency_grid.points[${i}] deve ser finito > 0`, `test_case.frequency_grid.points[${i}]`);
      }
    }
  }
  if (!Array.isArray(tc.reference_frequencies) ||
      tc.reference_frequencies.length === 0) {
    throw fail('IO_TC_REF_FREQS',
      'test_case.reference_frequencies ausente ou vazio');
  }
  for (const rf of tc.reference_frequencies) {
    const rfv = num(rf, 'test_case.reference_frequencies[]');
    if (rfv <= 0) {
      throw fail('IO_INVALID', 'reference_frequencies deve conter apenas valores > 0', 'test_case.reference_frequencies');
    }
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
