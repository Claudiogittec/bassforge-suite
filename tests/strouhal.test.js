'use strict';
/**
 * BassForge — Contrato de Strouhal heurístico + R_curv (WP-11).
 *
 * `St < 1` NÃO é limite universal de ruído; é um indicador heurístico de
 * investigação (classe C). A formação real de vórtices depende do raio de
 * curvatura da extremidade do duto (R_curv, Roozen et al., R-17).
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SIM_DIR = path.join(ROOT, 'src', 'sim');

function loadSolverPure() {
  // Carregamos 00-constants primeiro (speedOfSound é usado em 03c), depois 03c.
  // Removemos a chamada de nível superior a generateSimulationData (usa variáveis de UI).
  const constantsSrc = fs.readFileSync(path.join(SIM_DIR, '00-constants.js'), 'utf8');
  const solverSrc = fs.readFileSync(path.join(SIM_DIR, '03c-physics-solver.js'), 'utf8');
  const isolatedSrc = solverSrc.replace(
    /generateSimulationData\(\{\s*[\s\S]*?\n  \}\);/,
    ''
  );
  const combined = constantsSrc + '\n' + isolatedSrc;
  return new Function(`${combined}\nreturn { computePortStrouhal, portEndCurvatureRadius, speedOfSound };`)();
}

function approx(actual, expected, tol, label) {
  assert(Number.isFinite(actual), `${label}: valor não finito (${actual})`);
  assert(Math.abs(actual - expected) <= tol, `${label}: esperado ${expected} ± ${tol}, obtido ${actual}`);
}

function main() {
  const { computePortStrouhal, portEndCurvatureRadius } = loadSolverPure();

  // ── 1. Fórmula de Strouhal: St = 2·pi·f·a / u_pico ──────────────────────
  // f = 50 Hz, a = 0.05 m, u_rms = 5 m/s → u_pico = 7.071 m/s
  // St = 2·pi·50·0.05 / 7.071 = 15.708 / 7.071 = 2.2214
  approx(computePortStrouhal(50, 5, 0.05), 2.221441, 1e-4, 'St(50Hz, 5m/s, 5cm)');

  // f = 40 Hz, a = 0.04 m, u_rms = 10 m/s → u_pico = 14.142 m/s
  // St = 2·pi·40·0.04 / 14.142 = 10.053 / 14.142 = 0.7109
  approx(computePortStrouhal(40, 10, 0.04), 0.710914, 1e-4, 'St(40Hz, 10m/s, 4cm)');

  // Domínio: entradas inválidas → Infinity (não afeta minStrouhal)
  assert.strictEqual(computePortStrouhal(0, 5, 0.05), Infinity, 'f=0 → Infinity');
  assert.strictEqual(computePortStrouhal(50, 0, 0.05), Infinity, 'v=0 → Infinity');
  assert.strictEqual(computePortStrouhal(50, 5, 0), Infinity, 'a=0 → Infinity');
  assert.strictEqual(computePortStrouhal(-10, 5, 0.05), Infinity, 'f<0 → Infinity');

  // ── 2. R_curv: raio de curvatura da extremidade ─────────────────────────
  assert.strictEqual(portEndCurvatureRadius('flared', 0.05), 0.05, 'flareada: R_curv = raio');
  assert.strictEqual(portEndCurvatureRadius('round', 0.05), 0, 'aresta viva: R_curv = 0');
  assert.strictEqual(portEndCurvatureRadius('slot', 0.05), 0, 'slot: R_curv = 0');
  assert.strictEqual(portEndCurvatureRadius('slot_wall', 0.05), 0, 'slot_wall: R_curv = 0');
  assert.strictEqual(portEndCurvatureRadius('triangle', 0.05), 0, 'triangle: R_curv = 0');
  assert.strictEqual(portEndCurvatureRadius('desconhecido', 0.05), 0, 'tipo desconhecido: R_curv = 0');
  assert.strictEqual(portEndCurvatureRadius('flared', 0), 0, 'raio 0 → R_curv = 0');
  assert.strictEqual(portEndCurvatureRadius('flared', -1), 0, 'raio negativo → R_curv = 0');

  // ── 3. Mensagens de UI: indicador heurístico, sem afirmação física ──────
  const presetSource = fs.readFileSync(path.join(SIM_DIR, '01-presets-analysis.js'), 'utf8');
  const forbiddenPhysical = [
    { re: /gerando\s+v[oó]rtices/i, label: '"gerando vórtices" como certeza' },
    { re: /risco\s+de\s+v[oó]rtices\s+e/i, label: '"risco de vórtices e sopro" como certeza' },
    { re: /Escoamento\s+oscilat[oó]rio\s+cr[ií]tico/i, label: '"escoamento oscilatório crítico"' }
  ];
  for (const rule of forbiddenPhysical) {
    assert(!rule.re.test(presetSource), `01-presets-analysis.js ainda contém ${rule.label}`);
  }

  // A mensagem deve declarar a natureza heurística e citar R_curv
  assert(presetSource.includes('Indicador heurístico de Strouhal'),
    '01-presets-analysis.js deve usar "Indicador heurístico de Strouhal"');
  assert(presetSource.includes('R_curv'),
    '01-presets-analysis.js deve mencionar R_curv');
  assert(presetSource.includes('Não é fronteira física'),
    '01-presets-analysis.js deve declarar que St não é fronteira física');

  // ── 4. Solver: sem afirmação de vórtice como fato; R_curv exposto ───────
  const solverSource = fs.readFileSync(path.join(SIM_DIR, '03c-physics-solver.js'), 'utf8')
    + '\n' + fs.readFileSync(path.join(SIM_DIR, '03d-physics-curves.js'), 'utf8');
  assert(!/gerando\s+v[oó]rtices/i.test(solverSource),
    '03c não deve afirmar "gerando vórtices" como fato físico');
  assert(!/v[oó]rtice\/compress[aã]o/i.test(solverSource),
    '03c não deve rotular St < 1 como "vórtice/compressão" na telemetria');
  assert(/INDICADOR HEURÍSTICO/.test(solverSource),
    '03c deve classificar St como indicador heurístico no comentário');
  assert(/rCurvM\s*:/.test(solverSource) && /rCurvVrM\s*:/.test(solverSource),
    '03c deve expor rCurvM/rCurvVrM no meta das curvas');
  assert(/portEndCurvatureRadius\(portTypeF,\s*portRadM\)/.test(solverSource),
    '03c deve calcular rCurvM a partir do tipo de duto e do raio');

  console.log(
    `Strouhal/R_curv (WP-11): St fórmula travada, R_curv flareada=raio/reta=0, ` +
    `UI/telemetria heurísticas sem afirmação física de vórtice`
  );
  return true;
}

if (require.main === module) main();
module.exports = { main };
