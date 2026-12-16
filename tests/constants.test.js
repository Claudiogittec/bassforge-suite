'use strict';
/**
 * BassForge — Contrato das constantes atmosféricas (WP-06/WP-07).
 *
 * Fonte única: `src/sim/00-constants.js`. Este teste prova os valores de
 * referência e impede o retorno das variantes divergentes que existiam antes
 * da Fase 2 (`331,3·√(1+T/273,15)`, `343,21` fixo e `112,4 + 10·log10`).
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SIM_DIR = path.join(ROOT, 'src', 'sim');
const constantsPath = path.join(SIM_DIR, '00-constants.js');

function loadConstants() {
  const source = fs.readFileSync(constantsPath, 'utf8');
  return new Function(
    `${source}\nreturn { BF_ATMO_REF, speedOfSound, airDensity, splConstantFromRhoC };`
  )();
}

function approx(actual, expected, tol, label) {
  assert(Number.isFinite(actual), `${label}: valor não finito (${actual})`);
  assert(Math.abs(actual - expected) <= tol, `${label}: esperado ${expected} ± ${tol}, obtido ${actual}`);
}

function listSimModules() {
  const out = [];
  for (const entry of fs.readdirSync(SIM_DIR, { withFileTypes: true })) {
    if (entry.isFile() && entry.name.endsWith('.js')) out.push(path.join(SIM_DIR, entry.name));
    if (entry.isDirectory() && entry.name === 'topologies') {
      for (const nested of fs.readdirSync(path.join(SIM_DIR, entry.name))) {
        if (nested.endsWith('.js')) out.push(path.join(SIM_DIR, entry.name, nested));
      }
    }
  }
  return out.sort();
}

function main() {
  const { BF_ATMO_REF, speedOfSound, airDensity, splConstantFromRhoC } = loadConstants();

  // 1. Velocidade do som (EQ-ATM-04, R-27)
  approx(speedOfSound(0), 331.450045, 1e-6, 'c(0 °C)');
  approx(speedOfSound(20), 343.370064, 1e-6, 'c(20 °C)');
  approx(speedOfSound(50), 360.511863, 1e-6, 'c(50 °C)');
  approx(speedOfSound(BF_ATMO_REF.tempC), BF_ATMO_REF.c, 1e-6, 'c(BF_ATMO_REF.tempC)');

  // 2. Densidade do ar (EQ-ATM-03)
  approx(airDensity(20), 1.205585, 1e-9, 'rho(20 °C)');
  approx(airDensity(0), 1.293857744, 1e-8, 'rho(0 °C)');
  approx(airDensity(50), 1.093663137, 1e-8, 'rho(50 °C)');
  approx(airDensity(BF_ATMO_REF.tempC), BF_ATMO_REF.rho, 1e-9, 'rho(BF_ATMO_REF.tempC)');

  // 3. Constante de sensibilidade: 10·log10(K_SPL) = 112,167 dB (EQ-MOT-03)
  const kRef = splConstantFromRhoC(airDensity(20), speedOfSound(20));
  approx(10 * Math.log10(kRef), 112.167203, 1e-5, '10·log10(K_SPL @ 20 °C)');

  // 4. Domínio: entradas inválidas não produzem NaN/Infinity
  assert(Number.isFinite(speedOfSound('abc')), 'speedOfSound deve cair no padrão de 20 °C');
  approx(speedOfSound('abc'), speedOfSound(20), 1e-12, 'speedOfSound(inválido)');
  assert(Number.isFinite(speedOfSound(-300)), 'speedOfSound deve limitar T_K > 0');
  assert(Number.isFinite(airDensity(-300)), 'airDensity deve limitar T_K > 0');
  assert(Number.isFinite(splConstantFromRhoC(0, 0)), 'splConstantFromRhoC deve cair na referência');

  // 5. Regressão: variantes divergentes não podem voltar a src/sim
  const forbidden = [
    { re: /331\.3\s*\*\s*Math\.sqrt\(\s*1\.0?\s*\+/, label: 'variante legada 331,3·√(1+T/273,15)' },
    { re: /343\.21\b/, label: 'valor fixo 343,21 m/s' },
    { re: /112\.4\s*\+/, label: 'forma arredondada 112,4 + 10·log10' }
  ];
  for (const file of listSimModules()) {
    if (file === constantsPath) continue;
    const text = fs.readFileSync(file, 'utf8');
    for (const rule of forbidden) {
      assert(!rule.re.test(text), `${path.relative(ROOT, file)} ainda usa ${rule.label}`);
    }
  }

  // 6. A forma canônica existe em um único módulo e o bundle a carrega primeiro
  const build = require('../scripts/build.js');
  assert.strictEqual(build.SIM_MODULES[0], '00-constants.js', '00-constants.js deve ser o primeiro módulo do bundle');
  const constantsText = fs.readFileSync(constantsPath, 'utf8');
  assert(constantsText.includes('20.0547605 * Math.sqrt'), 'forma canônica de c(T) deve viver em 00-constants.js');

  console.log('Constantes atmosféricas: c(20)=343.370 m/s; rho(20)=1.205585 kg/m3; 10log10(K_SPL)=112.167 dB; variantes legadas=0');
  return true;
}

if (require.main === module) main();
module.exports = { main };
