// BFRD-01 — Solver de referência (orquestrador)
//
// Consome consistency.js (Fase 3) e as topologias em physics/.
// Produz { metadata, results, diagnostics } conforme CONTRACT v1.0.
//
// Independência: NÃO importa nada de src/.
// Determinismo: mesmas entradas → mesmas saídas (verificado por hash).

'use strict';

const consistency = require('./consistency.js');
const io = require('./io.js');
const freeAir    = require('./physics/free-air.js');
const sealed     = require('./physics/sealed.js');
const vented     = require('./physics/vented.js');
const bp4        = require('./physics/bp4.js');
const bp6        = require('./physics/bp6.js');
const planarHorn = require('./physics/planar-horn.js');

const SOLVER_VERSION = '1.0.0';

// ─────────────────────────────────────────────────────────────────────────────
// Derivações locais (não duplicam consistency.js — apenas reexportam para uso)
// ─────────────────────────────────────────────────────────────────────────────
// CONTRACT §4: o bloco `environment` chega com {value, unit} (validado em
// io.validateEnvironment), mas a física consome números. Sem esta normalização
// o bloco cru viraria aritmética de objetos → NaN silencioso em todas as curvas.
// Números planos também são aceitos (retrocompatível com REF_ENV interno).
function normalizeEnv(raw) {
  if (raw === undefined || raw === null) return consistency.REF_ENV;
  const pick = (k) => (raw[k] && typeof raw[k] === 'object') ? raw[k].value : raw[k];
  const env = { P0: pick('P0'), rho0: pick('rho0'), c0: pick('c0'), T: pick('T') };
  const bad = Object.keys(env).filter(k =>
    typeof env[k] !== 'number' || !Number.isFinite(env[k]) || env[k] <= 0);
  if (bad.length) {
    throw Object.assign(
      new Error(`environment inválido: ${bad.join(', ')}`),
      { code: 'IO_ENV_INVALID', path: 'environment' },
    );
  }
  return Object.freeze(env);
}

function deriveAll(driver, env) {
  const p = driver.params;
  return {
    Qts: consistency.deriveQts({
      Qes: p.Qes.value, Qms: p.Qms.value,
    }),
    Cms: consistency.deriveCms({
      Fs: p.Fs.value, Mms: p.Mms.value,
    }),
    Rms: consistency.deriveRms({
      Fs: p.Fs.value, Mms: p.Mms.value, Qms: p.Qms.value,
    }),
    // Correção OpenCode sobre a Mensagem A (msg 30): deriveVas(p, env)
    // recalcula Cms a partir de Fs/Mms — passar só {Sd} produziria NaN.
    Vas: consistency.deriveVas(
      { Fs: p.Fs.value, Mms: p.Mms.value, Sd: p.Sd.value },
      env,
    ),
    Vd:  consistency.deriveVd({ Sd: p.Sd.value, Xmax: p.Xmax.value }),
    BL:  consistency.deriveBL({
      Fs: p.Fs.value, Mms: p.Mms.value, Re: p.Re.value, Qes: p.Qes.value,
    }),
  };
}

// Extrai os valores SI já validados pelo io.js. A consistência deve
// receber exatamente os mesmos primários que deriveAll() e as físicas usam.
function extractPrimaryValues(driver) {
  const values = {};
  for (const key of io.DRIVER_PRIMARY_KEYS) {
    values[key] = driver.params[key].value;
  }
  return values;
}

// ─────────────────────────────────────────────────────────────────────────────
// Hash canônico (sha256 de JSON canônico) — para metadata.results_hash
// ─────────────────────────────────────────────────────────────────────────────
function canonicalJson(obj) {
  if (obj === null || typeof obj !== 'object') return JSON.stringify(obj);
  if (Array.isArray(obj)) return '[' + obj.map(canonicalJson).join(',') + ']';
  const keys = Object.keys(obj).sort();
  return '{' + keys.map(k => JSON.stringify(k) + ':' + canonicalJson(obj[k])).join(',') + '}';
}

// Correção OpenCode sobre a Mensagem A (msg 30): o fallback entregue era
// FNV-1a de 64 bits rotulado sha256Hex. O CONTRACT v1.0 §9/§10 exige sha256
// do JSON canônico; a independência é em relação a src/, não ao Node core —
// portanto usamos crypto.createHash('sha256') real, síncrono.
function sha256Hex(str) {
  return require('crypto').createHash('sha256').update(str, 'utf8').digest('hex');
}

// ─────────────────────────────────────────────────────────────────────────────
// Dispatch por tipo de arquitetura
// ─────────────────────────────────────────────────────────────────────────────
function dispatchSimulate(architecture, ctx) {
  // injeta a geometria no test_case para as topologias (padrão das físicas)
  const tc = Object.assign({}, ctx.test_case, { _geometry: architecture.geometry });
  const c2 = Object.assign({}, ctx, { test_case: tc });

  switch (architecture.type) {
    case 'free_air':      return freeAir.simulateFreeAir(c2);
    case 'sealed':        return sealed.simulateSealed(c2);
    case 'vented':        return vented.simulateVented(c2);
    case 'bp4':           return bp4.simulateBp4(c2);
    case 'bp6_parallel':  return bp6.simulateBp6Parallel(c2);
    case 'planar_horn':   return planarHorn.simulatePlanarHorn(c2);
    default:
      throw Object.assign(
        new Error(`Topologia desconhecida: "${architecture.type}"`),
        { code: 'UNKNOWN_ARCH', path: 'architecture.type' },
      );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Entrypoint público
// ─────────────────────────────────────────────────────────────────────────────
function solve(input) {
  // 1. Validação de entrada (CONTRACT §3–§6)
  let env;
  try {
    io.validateInput(input);
    env = normalizeEnv(input.environment);
  } catch (e) {
    return {
      metadata: io.buildMetadata({
        spec_hash: input && input.driver ? input.driver.spec_hash : null,
        contract_hash: null,
        solver_version: SOLVER_VERSION,
        solver_commit: null,
        results_hash: null,
      }),
      results: null,
      diagnostics: io.buildDiagnostics({
        status: 'error',
        messages: [{ level: 'error', code: e.code || 'IO_INVALID', text: e.message }],
        consistency: null,
      }),
    };
  }

  // 2. Consistência interna: validar os primários recebidos, não REF_PRIMARY
  // implicitamente. O ambiente é REF_ENV porque deriveAll() usa esse mesmo
  // ambiente canônico para Vas; a validação de ambiente customizado é outro
  // contrato e não altera a identidade do driver.
  const cons = consistency.runConsistency(
    extractPrimaryValues(input.driver),
    consistency.REF_ENV,
  );
  if (cons.status !== 'ok') {
    const failedChecks = cons.checks.filter(c => !c.passed);
    const identityFailed = failedChecks.some(c => c.id === 'BFRD-IDENTITY');
    const failedIds = failedChecks.map(c => c.id).join(', ');
    return {
      metadata: io.buildMetadata({
        spec_hash: input.driver.spec_hash,
        contract_hash: null,
        solver_version: SOLVER_VERSION,
        solver_commit: null,
        results_hash: null,
      }),
      results: null,
      diagnostics: io.buildDiagnostics({
        status: 'error',
        messages: [{
          level: 'error',
          code: identityFailed ? 'DRIVER_IDENTITY_MISMATCH' : 'CONSISTENCY_FAILED',
          text: `Validação BFRD-01 reprovada (${failedIds || 'sem detalhes'}); solver não executado.`,
        }],
        consistency: cons,
      }),
    };
  }

  // 3. Derivações
  const derived = deriveAll(input.driver, env);

  // 4. Simulação
  let sim;
  try {
    sim = dispatchSimulate(input.architecture, {
      driver: input.driver,
      environment: env,
      test_case: input.test_case,
      derived,
      consistency: cons,
    });
  } catch (e) {
    return {
      metadata: io.buildMetadata({
        spec_hash: input.driver.spec_hash,
        contract_hash: null,
        solver_version: SOLVER_VERSION,
        solver_commit: null,
        results_hash: null,
      }),
      results: null,
      diagnostics: io.buildDiagnostics({
        status: 'error',
        messages: [{ level: 'error', code: e.code || 'SIM_ERROR', text: e.message }],
        consistency: cons,
      }),
    };
  }

  // 5. Empacotamento
  const results = io.buildResults({
    freq_hz: sim.results.freq_hz,
    arrays: {
      spl_rel_db:        sim.results.spl_rel_db,
      spl_abs_db:        sim.results.spl_abs_db,
      excursion_m:       sim.results.excursion_m,
      excursion_peak_m:  sim.results.excursion_peak_m,
      velocity_m_s:      sim.results.velocity_m_s,
      impedance:         sim.results.impedance,
      air_velocity_m_s:  sim.results.air_velocity_m_s,
      air_velocity_rear_m_s: sim.results.air_velocity_rear_m_s,
      group_delay_ms:    sim.results.group_delay_ms,
      power_elec_w:      sim.results.power_elec_w,
      power_acoustic_w:  sim.results.power_acoustic_w,
    },
    resonances: sim.results.resonances_hz,
    reference_points: sim.results.reference_points,
    // Fase 5.0.1 — convenção de `excursion_m` declarada pela topologia
    // (conventions.js). Ausente em esboços MODEL_INCOMPLETE.
    excursion_kind: sim.results.excursion_kind,
  });

  const results_hash = sha256Hex(canonicalJson(results));

  const envWarnMsgs = [];
  if (Math.abs(env.T - consistency.REF_ENV.T) > 1e-3 ||
      Math.abs(env.c0 - consistency.REF_ENV.c0) > 1e-3 ||
      Math.abs(env.rho0 - consistency.REF_ENV.rho0) > 1e-3) {
    envWarnMsgs.push({
      level: 'warn',
      code: 'ENV_T_MISMATCH',
      text: `Ambiente customizado (${env.T} °C, c=${env.c0} m/s, ρ=${env.rho0} kg/m³) difere de REF_ENV (${consistency.REF_ENV.T} °C).`,
    });
  }

  return {
    metadata: io.buildMetadata({
      spec_hash: input.driver.spec_hash,
      contract_hash: null,
      solver_version: SOLVER_VERSION,
      solver_commit: null,
      results_hash,
    }),
    results,
    diagnostics: io.buildDiagnostics({
      status: 'ok',
      messages: [...(sim.messages || []), ...envWarnMsgs],
      consistency: cons,
    }),
  };
}

module.exports = Object.freeze({
  SOLVER_VERSION,
  solve,
  deriveAll,
  // exportados para testes:
  _internal: Object.freeze({ canonicalJson, sha256Hex, dispatchSimulate }),
});
