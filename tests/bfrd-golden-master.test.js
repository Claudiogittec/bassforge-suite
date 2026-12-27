#!/usr/bin/env node
/**
 * BassForge GM-BFRD-01-v1 — Golden Master Analítico (6 topologias)
 *
 * Harness independente do app (`src/`) e do solver de referência
 * (`tools/bfrd-reference/`). Reimplementa apenas as formas fechadas
 * declaradas em `derivation.closed_form` de cada caso, de modo que uma
 * regressão simultânea no app e no solver não mascare a divergência.
 *
 * Verifica:
 *   - schema mínimo obrigatório de cada caso
 *   - environment idêntico ao REF_ENV (P0/rho0/c0/T)
 *   - driver.spec_hash = SHA-256 do JSON canônico de `params` do BFRD-01.json
 *   - expected_hash   = SHA-256 do JSON canônico de `expected`
 *   - tolerance cobre exatamente as métricas de `expected`
 *   - expected é reproduzível pela fórmula fechada, dentro da tolerância
 *   - geometry auto-consistente (sintonia do duto == Fb declarada)
 *   - cobertura das 6 topologias + flare não nulo no planar
 *   - ausência da topologia descontinuada e higiene de IP
 *
 * Uso: node tests/bfrd-golden-master.test.js
 */

'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..');
const BFRD_DIR = path.join(ROOT, 'engineering', 'bfrd');
const REF_DIR = path.join(BFRD_DIR, 'reference-projects');
const REGISTRY_PATH = path.join(BFRD_DIR, 'BFRD-01.json');

// ── Contrato ────────────────────────────────────────────────────────────────
const REF_ENV = {
  P0: { value: 101325, unit: 'Pa' },
  rho0: { value: 1.204085, unit: 'kg/m3' },
  c0: { value: 343.236761, unit: 'm/s' },
  T: { value: 20, unit: 'degC' },
};

const TOPOLOGIES = ['free_air', 'sealed', 'vented', 'bp4', 'bp6_parallel', 'planar_horn'];

// Topologia descontinuada: não pode reaparecer em engineering/bfrd/**
const RETIRED_TOKENS = ['bp6_series'];

// Higiene de IP: nomes comerciais de softwares simuladores concorrentes
const THIRD_PARTY_SIMULATORS = [
  'bassbox', 'bassboxpro', 'bb6', 'winisd', 'elisa', 'hornresp',
  'leap', 'lspcad', 'vituixcad', 'basscad', 'termpro',
];

// ── Utilidades ──────────────────────────────────────────────────────────────
function canonicalJson(value) {
  if (Array.isArray(value)) return '[' + value.map(canonicalJson).join(',') + ']';
  if (value && typeof value === 'object') {
    return '{' + Object.keys(value).sort()
      .map(k => JSON.stringify(k) + ':' + canonicalJson(value[k]))
      .join(',') + '}';
  }
  return JSON.stringify(value);
}

function sha256(input) {
  return crypto.createHash('sha256').update(input, 'utf8').digest('hex');
}

function walkJson(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'validation') continue; // artefato gerado, schema próprio
      out.push(...walkJson(full));
    } else if (entry.name.endsWith('.json')) {
      out.push(full);
    }
  }
  return out.sort();
}

function walkText(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkText(full));
    else if (/\.(json|md)$/i.test(entry.name)) out.push(full);
  }
  return out.sort();
}

// ── Formas fechadas (independentes de src/ e do solver) ─────────────────────
function deriveCommon(params, env) {
  const p = {};
  for (const key of Object.keys(params)) p[key] = params[key].value;
  const qts = (p.Qes * p.Qms) / (p.Qes + p.Qms);
  const cms = 1 / (Math.pow(2 * Math.PI * p.Fs, 2) * p.Mms);
  const vas = env.rho0 * env.c0 * env.c0 * cms * p.Sd * p.Sd;
  return { p, qts, cms, vas };
}

/** Duto cilíndrico (geometry.port): Lp_eff = L + k*sqrt(Sp_each) */
function helmholtzCircular(port, volume, env) {
  const count = (Number.isInteger(port.count) && port.count > 0) ? port.count : 1;
  const d = port.diameter.value;
  const sEach = Math.PI * Math.pow(d / 2, 2);
  const sTotal = sEach * count;
  const lEff = port.length.value + port.k_factor * Math.sqrt(sEach);
  const map = (env.rho0 * lEff) / sTotal;
  const cab = volume / (env.rho0 * env.c0 * env.c0);
  return 1 / (2 * Math.PI * Math.sqrt(map * cab));
}

/** Duto retangular/triangular (geometry.rear_vent.area): Lp_eff = L + k*sqrt(Sp) */
function helmholtzArea(vent, volume, env) {
  const sTotal = vent.area.value;
  const lEff = vent.length.value + vent.k_factor * Math.sqrt(sTotal);
  const map = (env.rho0 * lEff) / sTotal;
  const cab = volume / (env.rho0 * env.c0 * env.c0);
  return 1 / (2 * Math.PI * Math.sqrt(map * cab));
}

function sealedAlignment(vas, volume, p, qts) {
  const alpha = vas / volume;
  const fc = p.Fs * Math.sqrt(1 + alpha);
  const qtc = qts * Math.sqrt(1 + alpha);
  return { alpha, fc, qtc };
}

/** f3 exato de passa-alta 2ª ordem: |H| = 1/sqrt(2) => u⁴ - (1/Q² - 2)·u² - 1 = 0 */
function f3SecondOrder(fc, q) {
  const b = 1 / (q * q) - 2;
  const u2 = (b + Math.sqrt(b * b + 4)) / 2;
  return fc * Math.sqrt(u2);
}

/** Ressonância de quarto de onda (limite de área constante, correção de extremidade livre) */
function quarterWave(throatArea, length, env) {
  const a = Math.sqrt(throatArea / Math.PI);
  return env.c0 / (4 * (length + (8 / (3 * Math.PI)) * a));
}

function expectedMetrics(project, derived, env) {
  const g = project.architecture.geometry;
  const topo = project.topology;
  const m = { vas_m3: derived.vas };

  if (topo === 'free_air') {
    m.qts = derived.qts;
    m.fc_hz = derived.p.Fs;
    return m;
  }

  if (topo === 'sealed') {
    const s = sealedAlignment(derived.vas, g.Vb.value, derived.p, derived.qts);
    m.qts = derived.qts;
    m.alpha = s.alpha;
    m.fc_hz = s.fc;
    m.qtc = s.qtc;
    m.f3_hz = f3SecondOrder(s.fc, s.qtc);
    return m;
  }

  if (topo === 'vented') {
    m.alpha = derived.vas / g.Vb.value;
    m.h_tuning = g.Fb.value / derived.p.Fs;
    m.fb_helmholtz_hz = helmholtzCircular(g.port, g.Vb.value, env);
    return m;
  }

  if (topo === 'bp4') {
    const rear = sealedAlignment(derived.vas, g.V_rear.value, derived.p, derived.qts);
    m.alpha_rear = rear.alpha;
    m.alpha_front = derived.vas / g.V_front.value;
    m.fc_rear_hz = rear.fc;
    m.fb_front_hz = helmholtzCircular(g.port, g.V_front.value, env);
    return m;
  }

  if (topo === 'bp6_parallel') {
    m.alpha_rear = derived.vas / g.V_rear.value;
    m.alpha_front = derived.vas / g.V_front.value;
    m.fb_rear_hz = helmholtzCircular(g.port_rear, g.V_rear.value, env);
    m.fb_front_hz = helmholtzCircular(g.port_front, g.V_front.value, env);
    return m;
  }

  if (topo === 'planar_horn') {
    const rear = sealedAlignment(derived.vas, g.V_rear.value, derived.p, derived.qts);
    m.alpha_rear = rear.alpha;
    m.fc_rear_hz = rear.fc;
    if (g.rear_mode === 'sealed') {
      m.qtc_rear = rear.qtc;
    } else {
      m.fb_rear_hz = helmholtzArea(g.rear_vent, g.V_rear.value, env);
    }
    m.f_qw_hz = quarterWave(g.throat_area.value, g.length.value, env);
    m.expansion_ratio = g.mouth_area.value / g.throat_area.value;
    return m;
  }

  throw new Error(`topologia não suportada pelo GM: ${topo}`);
}

// ── Suíte ───────────────────────────────────────────────────────────────────
function main() {
  const checks = [];
  const failures = [];
  let passed = 0;

  const check = (name, fn) => {
    try {
      const detail = fn();
      passed += 1;
      checks.push(`  [PASS] ${name}${detail ? ` (${detail})` : ''}`);
    } catch (err) {
      failures.push(`  [FAIL] ${name}\n         ${err.message}`);
    }
  };

  const assert = (cond, msg) => { if (!cond) throw new Error(msg); };

  const registry = JSON.parse(fs.readFileSync(REGISTRY_PATH, 'utf8'));
  const env = {
    rho0: REF_ENV.rho0.value,
    c0: REF_ENV.c0.value,
    P0: REF_ENV.P0.value,
    T: REF_ENV.T.value,
  };
  const derived = deriveCommon(registry.params, env);
  const canonicalSpecHash = sha256(canonicalJson(registry.params));

  const files = walkJson(REF_DIR);
  const projects = files.map(f => {
    const json = JSON.parse(fs.readFileSync(f, 'utf8'));
    return { file: f, rel: path.relative(ROOT, f).replace(/\\/g, '/'), json };
  });

  // 1. Inventário e cobertura
  check(`inventário de reference-projects (${projects.length} arquivos)`, () => {
    assert(projects.length >= 9, `esperado >= 9 casos, encontrado ${projects.length}`);
    const ids = new Set();
    for (const { rel, json } of projects) {
      assert(typeof json.id === 'string' && json.id.length > 0, `${rel}: id ausente`);
      assert(!ids.has(json.id), `${rel}: id duplicado ${json.id}`);
      ids.add(json.id);
    }
    return [...ids].sort().join(', ');
  });

  // 2. Schema mínimo
  const REQUIRED = ['id', 'name', 'category', 'topology', 'contract', 'driver', 'environment',
    'test_case', 'architecture', 'derivation', 'expected', 'tolerance', 'expected_hash', 'notes'];
  check('schema mínimo obrigatório', () => {
    for (const { rel, json } of projects) {
      for (const key of REQUIRED) {
        assert(json[key] !== undefined && json[key] !== null, `${rel}: campo obrigatório '${key}' ausente`);
      }
      assert(json.contract === 'GM-BFRD-01-v1', `${rel}: contract deve ser 'GM-BFRD-01-v1'`);
      assert(TOPOLOGIES.includes(json.topology), `${rel}: topology '${json.topology}' fora do contrato`);
      assert(typeof json.driver.id === 'string' && typeof json.driver.spec_version === 'string',
        `${rel}: driver.id/spec_version inválidos`);
      assert(/^[0-9a-f]{64}$/.test(json.driver.spec_hash || ''), `${rel}: driver.spec_hash não é SHA-256`);
      assert(/^[0-9a-f]{64}$/.test(json.expected_hash), `${rel}: expected_hash não é SHA-256`);
      const grid = json.test_case.frequency_grid;
      assert(grid && grid.points > 0 && grid.f_min_hz > 0 && grid.f_max_hz > grid.f_min_hz,
        `${rel}: frequency_grid inválido`);
      assert(grid.scale === 'log' || grid.scale === 'linear', `${rel}: frequency_grid.scale inválido`);
      assert(typeof json.derivation.alignment === 'string' && json.derivation.alignment.length > 0,
        `${rel}: derivation.alignment ausente`);
      assert(typeof json.derivation.closed_form === 'string' && json.derivation.closed_form.length > 0,
        `${rel}: derivation.closed_form ausente`);
      assert(Array.isArray(json.derivation.references) && json.derivation.references.length > 0,
        `${rel}: derivation.references ausente`);
    }
    return `${REQUIRED.length} campos, ${projects.length} arquivos`;
  });

  // 3. REF_ENV idêntico
  check('REF_ENV idêntico em todos os casos', () => {
    for (const { rel, json } of projects) {
      for (const key of ['P0', 'rho0', 'c0', 'T']) {
        const got = json.environment[key];
        assert(got && got.value === REF_ENV[key].value && got.unit === REF_ENV[key].unit,
          `${rel}: environment.${key} = ${JSON.stringify(got)} (esperado ${JSON.stringify(REF_ENV[key])})`);
      }
    }
    return `P0=${REF_ENV.P0.value} Pa, rho0=${REF_ENV.rho0.value}, c0=${REF_ENV.c0.value} m/s`;
  });

  // 4. spec_hash
  check('driver.spec_hash = SHA-256(params canônico do BFRD-01.json)', () => {
    for (const { rel, json } of projects) {
      assert(json.driver.id === registry.id, `${rel}: driver.id ${json.driver.id} != ${registry.id}`);
      assert(json.driver.spec_version === registry.spec_version,
        `${rel}: spec_version ${json.driver.spec_version} != ${registry.spec_version}`);
      assert(json.driver.spec_hash === canonicalSpecHash,
        `${rel}: spec_hash ${json.driver.spec_hash} != ${canonicalSpecHash}`);
    }
    return canonicalSpecHash.slice(0, 16) + '…';
  });

  // 5. expected_hash
  check('expected_hash = SHA-256(expected canônico)', () => {
    for (const { rel, json } of projects) {
      const recalculated = sha256(canonicalJson(json.expected));
      assert(json.expected_hash === recalculated,
        `${rel}: expected_hash divergente (arquivo ${json.expected_hash}, recalculado ${recalculated})`);
    }
    return `${projects.length} hashes íntegros`;
  });

  // 6. tolerance cobre expected
  check('tolerance cobre exatamente as métricas de expected', () => {
    for (const { rel, json } of projects) {
      const expectedKeys = Object.keys(json.expected).sort();
      const toleranceKeys = Object.keys(json.tolerance).sort();
      assert(expectedKeys.join(',') === toleranceKeys.join(','),
        `${rel}: chaves divergentes (expected: [${expectedKeys}] | tolerance: [${toleranceKeys}])`);
      for (const key of expectedKeys) {
        assert(Number.isFinite(json.expected[key]), `${rel}: expected.${key} não é número finito`);
        assert(Number.isFinite(json.tolerance[key].rel_pct) && json.tolerance[key].rel_pct > 0,
          `${rel}: tolerance.${key}.rel_pct inválido`);
      }
    }
    return `${projects.length} arquivos`;
  });

  // 7. Física fechada
  for (const { rel, json } of projects) {
    check(`${json.id} — ${json.topology}: fórmula fechada dentro da tolerância`, () => {
      const expected = expectedMetrics(json, derived, env);
      const expectedKeys = Object.keys(json.expected).sort();
      const computedKeys = Object.keys(expected).sort();
      assert(expectedKeys.join(',') === computedKeys.join(','),
        `métricas divergentes (arquivo: [${expectedKeys}] | derivado: [${computedKeys}])`);
      let worst = 0;
      for (const key of expectedKeys) {
        const want = json.expected[key];
        const got = expected[key];
        const relPct = json.tolerance[key].rel_pct / 100;
        const limit = Math.abs(want) * relPct + 1e-12;
        const delta = Math.abs(got - want);
        assert(delta <= limit,
          `${key}: arquivo=${want}, derivado=${got}, Δ=${delta.toExponential(3)} > limite=${limit.toExponential(3)}`);
        if (Math.abs(want) > 0) worst = Math.max(worst, delta / Math.abs(want));
      }
      return `${expectedKeys.length} métricas, erro máx ${(worst * 100).toExponential(2)}%`;
    });
  }

  // 8. Geometria auto-consistente
  const TUNED = ['vented', 'bp4', 'bp6_parallel'];
  for (const { rel, json } of projects) {
    const g = json.architecture.geometry;
    const isPlanarVented = json.topology === 'planar_horn' && g.rear_mode === 'vented';
    if (!TUNED.includes(json.topology) && !isPlanarVented) continue;
    check(`${json.id} — sintonia do duto == Fb declarada`, () => {
      const checksFb = [];
      const assertTuned = (label, computed, declared) => {
        const delta = Math.abs(computed - declared) / Math.abs(declared);
        assert(delta <= 5e-4,
          `${label}: Helmholtz=${computed.toFixed(6)} Hz vs declarado=${declared} Hz (${(delta * 100).toFixed(4)}%)`);
        checksFb.push(`${label}=${computed.toFixed(4)} Hz`);
      };
      if (json.topology === 'vented') {
        assertTuned('Fb', helmholtzCircular(g.port, g.Vb.value, env), g.Fb.value);
      } else if (json.topology === 'bp4') {
        assertTuned('Fb_front', helmholtzCircular(g.port, g.V_front.value, env), g.Fb.value);
      } else if (json.topology === 'bp6_parallel') {
        assertTuned('Fb_rear', helmholtzCircular(g.port_rear, g.V_rear.value, env), g.Fb_rear.value);
        assertTuned('Fb_front', helmholtzCircular(g.port_front, g.V_front.value, env), g.Fb_front.value);
      } else {
        assertTuned('Fb_rear', helmholtzArea(g.rear_vent, g.V_rear.value, env), g.Fb_rear.value);
      }
      return checksFb.join(', ');
    });
  }

  // 9. Cobertura das 6 topologias
  check('cobertura das 6 topologias suportadas', () => {
    const present = new Set(projects.map(p => p.json.topology));
    for (const topo of TOPOLOGIES) {
      assert(present.has(topo), `topologia sem caso de referência: ${topo}`);
    }
    const extra = [...present].filter(t => !TOPOLOGIES.includes(t));
    assert(extra.length === 0, `topologia fora do contrato: ${extra.join(', ')}`);
    return [...present].sort().join(', ');
  });

  // 10. Planar: flare real + 3 submodos
  check('planar: flare não nulo e submodos square/triangle/sealed', () => {
    const planar = projects.filter(p => p.json.topology === 'planar_horn');
    const combos = [];
    for (const { rel, json } of planar) {
      const g = json.architecture.geometry;
      assert(g.mouth_area.value > g.throat_area.value,
        `${rel}: flare nulo (throat=${g.throat_area.value}, mouth=${g.mouth_area.value})`);
      assert(g.flare_type === 'conical' || g.flare_type === 'exponential' || g.flare_type === 'tractrix',
        `${rel}: flare_type inválido`);
      combos.push(`${g.planar_style}:${g.rear_mode}`);
    }
    for (const required of ['square:vented', 'triangle:vented', 'square:sealed']) {
      assert(combos.includes(required), `submodo planar ausente: ${required}`);
    }
    return combos.sort().join(', ');
  });

  // 11. Topologia descontinuada
  check('nenhuma referência à topologia descontinuada', () => {
    const offenders = [];
    for (const file of walkText(BFRD_DIR)) {
      const text = fs.readFileSync(file, 'utf8').toLowerCase();
      for (const token of RETIRED_TOKENS) {
        if (text.includes(token.toLowerCase())) offenders.push(`${path.relative(ROOT, file)} → ${token}`);
      }
    }
    assert(offenders.length === 0, `ocorrências residuais: ${offenders.join(' | ')}`);
    return `token(s) ausente(s): ${RETIRED_TOKENS.join(', ')}`;
  });

  // 12. Higiene de IP
  check('higiene de IP nos reference-projects', () => {
    const offenders = [];
    for (const file of walkText(REF_DIR)) {
      const text = fs.readFileSync(file, 'utf8').toLowerCase();
      for (const name of THIRD_PARTY_SIMULATORS) {
        const re = new RegExp(`\\b${name.replace(/\s+/g, '\\s+')}\\b`);
        if (re.test(text)) offenders.push(`${path.relative(ROOT, file)} → ${name}`);
      }
    }
    assert(offenders.length === 0, `marca/ferramenta de terceiro encontrada: ${offenders.join(' | ')}`);
    return `${THIRD_PARTY_SIMULATORS.length} termos proibidos, 0 ocorrências`;
  });

  // ── Relatório ─────────────────────────────────────────────────────────────
  console.log('');
  console.log('================================================================');
  console.log('  BassForge GM-BFRD-01-v1 — Golden Master Analítico');
  console.log('================================================================');
  for (const line of checks) console.log(line);
  if (failures.length > 0) {
    console.log('');
    for (const line of failures) console.log(line);
  }
  console.log('');
  console.log('----------------------------------------------------------------');
  const total = passed + failures.length;
  if (failures.length === 0) {
    console.log(`  status=ok  projects=${projects.length}  checks=${total}  passed=${passed}  failed=0`);
  } else {
    console.log(`  status=error  projects=${projects.length}  checks=${total}  passed=${passed}  failed=${failures.length}`);
  }
  console.log('----------------------------------------------------------------');
  console.log('');

  return { passed, failed: failures.length, total };
}

if (require.main === module) {
  const result = main();
  process.exit(result.failed > 0 ? 1 : 0);
}

module.exports = { main, canonicalJson, sha256, expectedMetrics, deriveCommon };
