'use strict';
/**
 * BassForge — Contrato de sensibilidade do guia planar (WP-08 trilha A).
 *
 * `QtWaveguide = 20/24` (EQ-PLN-03) e `Qp = 60` (EQ-PLN-06) são perdas
 * empíricas sem fonte primária. Este teste trava a banda de incerteza
 * documentada em `docs/PLANAR-SENSITIVITY.md` e falha se:
 *   - a física mudar a ponto de estourar os limites aceitos;
 *   - o documento ficar desatualizado em relação à varredura real;
 *   - o `Qp` voltar a afetar a câmara selada (o que indicaria regressão);
 *   - alguém trocar os valores nativos sem atualizar a governança.
 */

const assert = require('assert');
const fs = require('fs');

const sensitivity = require('../tools/planar-sensitivity.js');

const LIMITS = {
  worstQpShapeDev: 1.5,
  worstQpPeakDelta: 1.0,
  worstQtPeakDelta: 0.5,
  sealedQpDeviation: 1e-12,
  ratioMin: 10,
  ratioMax: 100
};

function main() {
  const sim = sensitivity.loadSim();
  const cases = sensitivity.buildCases(sim);
  const summary = sensitivity.summarize(cases);

  // 1. Matriz completa e determinística
  assert.strictEqual(cases.length, 16, 'a varredura deve cobrir 16 casos');
  assert.strictEqual(
    cases.length,
    sensitivity.DRIVERS.length * sensitivity.STYLES.length *
      sensitivity.TUNNELS_MM.length * sensitivity.REAR_MODES.length,
    'matriz de casos incompleta'
  );

  // 2. Valores nativos declarados (Qp = 60; Qt = 20 quadrado / 24 triângulo)
  for (const c of cases) {
    assert.strictEqual(c.nativeQp, 60, `${c.id}: Qp nativo deve ser 60`);
    assert.strictEqual(
      c.nativeQt,
      c.style === 'triangle' ? 24 : 20,
      `${c.id}: Qt nativo fora do contrato (20/24)`
    );
  }

  // 3. Envelope aceito da varredura
  assert(
    summary.worstQpShapeDev > 0.5 && summary.worstQpShapeDev <= LIMITS.worstQpShapeDev,
    `desvio de forma com Qp∈[10,60] fora do envelope: ${summary.worstQpShapeDev}`
  );
  assert(
    summary.worstQpPeakDelta <= LIMITS.worstQpPeakDelta,
    `Δpico com Qp∈[10,60] fora do envelope: ${summary.worstQpPeakDelta}`
  );
  assert(
    summary.worstQtPeakDelta <= LIMITS.worstQtPeakDelta,
    `Δpico ao trocar Qt 20↔24 fora do envelope: ${summary.worstQtPeakDelta}`
  );

  // 4. Invariante física: câmara selada não usa Qp
  assert(
    summary.sealedQpDeviation <= LIMITS.sealedQpDeviation,
    `Qp não pode alterar a câmara selada (desvio ${summary.sealedQpDeviation})`
  );

  // 5. Monotonicidade: aumentar Qp só reduz o desvio
  assert(summary.monotone, 'desvio de Qp deve ser monotônico em [10,60]');

  // 6. A perda empírica domina a atenuação (razão 15×–74× em A-1, com folga)
  assert(
    summary.ratioMin >= LIMITS.ratioMin && summary.ratioMax <= LIMITS.ratioMax,
    `razão Qt/parede fora de [${LIMITS.ratioMin}, ${LIMITS.ratioMax}]: ` +
      `${summary.ratioMin}–${summary.ratioMax}`
  );

  // 7. Clamp de entrada: Qp abaixo de 10 é promovido ao piso
  const clamped = sim.buildPlanarAcousticModel({
    Fs: 41, Qms: 16.32, Qes: 0.45, Re: 3.39, Vas: 76.3, Sd_m2: 0.0814, Pe: 1100,
    Vb: 60, Fb: 41, QL: 7, planarStyle: 'square', planarRearMode: 'vented',
    planarTunnelMm: 200, planarSt_m2: 0.118, planarRh_m: 0.194, planarAMouth_m: 0.194,
    Qp: 1
  });
  assert.strictEqual(clamped.Qp, 10, 'Qp deve ser limitado ao piso de 10');

  // 8. Documento sincronizado com a varredura real
  const doc = fs.readFileSync(sensitivity.OUT_PATH, 'utf8');
  const match = doc.match(/<!-- planar-sensitivity:fingerprint (.+?) -->/);
  assert(match, 'docs/PLANAR-SENSITIVITY.md sem impressão digital');
  assert.strictEqual(
    match[1],
    sensitivity.fingerprint(summary),
    'docs/PLANAR-SENSITIVITY.md desatualizado — rode `node tools/planar-sensitivity.js --write`'
  );
  assert(doc.includes('perda empírica'), 'o documento deve declarar a perda como empírica');
  assert(doc.includes('R-112'), 'o documento deve registrar o bloqueio de R-112');

  console.log(
    `Guia planar (16 casos): Qp∈[10,60] desvio≤${summary.worstQpShapeDev.toFixed(3)} dB, ` +
      `Δpico≤${summary.worstQpPeakDelta.toFixed(3)} dB, Qt 20↔24≤${summary.worstQtPeakDelta.toFixed(3)} dB, ` +
      `selada=${summary.sealedQpDeviation.toExponential(1)} dB, razão=${summary.ratioMin.toFixed(1)}–${summary.ratioMax.toFixed(1)}×`
  );
  return true;
}

if (require.main === module) main();
module.exports = { main, LIMITS };
