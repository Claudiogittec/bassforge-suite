'use strict';
/**
 * BassForge — WP-13: radiação de boca planar (KB-05-EQ-005) opt-in.
 *
 * Trava:
 *   1. funções numéricas J1 e Struve H1 contra oráculo independente
 *      (scipy.special — valores copiados abaixo);
 *   2. limites ka→0 e continuidade das séries/assintóticas em ka = 0,01 e x = 20;
 *   3. opção `planarRadiation`: default `beranek`, `exact` opt-in, fallback seguro;
 *   4. espelho BFRD-01 (`planar-horn.js`) idêntico ao solver 03b e default intacto;
 *   5. envelope de desvio Beranek vs exato de `docs/PLANAR-RADIATION.md`
 *      (auditoria A-3) + fingerprint do documento.
 */

const assert = require('assert');
const fs = require('fs');

const deviation = require('../tools/planar-radiation-deviation.js');
const planarHorn = require('../tools/bfrd-reference/physics/planar-horn.js');

// Oráculo independente: scipy 1.16.3 (j1, struve) — ver cabeçalho do teste.
const EXACT_ORACLE = [
  { ka: 0.01, R: 0.000049999167, X: 0.008488037280 },
  { ka: 0.05, R: 0.001249479275, X: 0.042413032029 },
  { ka: 0.1, R: 0.004991673608, X: 0.084656541145 },
  { ka: 0.2, R: 0.019867110223, X: 0.167962700145 },
  { ka: 0.5, R: 0.119898828510, X: 0.396914672404 },
  { ka: 0.9, R: 0.353870053632, X: 0.613446810265 },
  { ka: 1.0, R: 0.423275192243, X: 0.646763728284 },
  { ka: 1.44, R: 0.734402295281, X: 0.687175924485 },
  { ka: 2.0, R: 1.033021664012, X: 0.534863330654 },
  { ka: 3.0, R: 1.092227952709, X: 0.159391750461 },
  { ka: 5.0, R: 0.991305450766, X: 0.178366498419 },
  { ka: 10.0, R: 0.993316687582, X: 0.047268818429 },
  { ka: 50.0, R: 1.001542907040, X: 0.012326222065 }
];

const J1_H1_ORACLE = [
  { x: 0.1, j1: 4.993752603624200e-02, h1: 2.120651601425553e-03 },
  { x: 1.0, j1: 4.400505857449336e-01, h1: 1.984573362019444e-01 },
  { x: 2.0, j1: 5.767248077568734e-01, h1: 6.467637282835621e-01 },
  { x: 10.0, j1: 4.347274616886141e-02, h1: 8.918324920945379e-01 },
  { x: 20.0, j1: 6.683312417585020e-02, h1: 4.726881842910433e-01 },
  { x: 22.0, j1: 1.171777896438516e-01, h1: 7.613330422262771e-01 },
  { x: 40.0, j1: 1.260383180375850e-01, h1: 6.312234147117644e-01 },
  { x: 100.0, j1: -7.714535201411230e-02, h1: 6.163111032720133e-01 },
  { x: 200.0, j1: -5.430453818237835e-02, h1: 6.519375112490656e-01 }
];

const LIMITS = {
  oracleTol: 1e-7,
  refLowBand: 0.05,
  ref200Min: 1.0,
  ref200Max: 1.6,
  ref300Min: 1.6,
  ref300Max: 2.2,
  ref500Max: 0.5,
  refWorstMax: 2.5,
  matrixLowBandMax: 0.15,
  matrixWorstMax: 4.0,
  matrixPeakMax: 2.0,
  rKa1Min: -25,
  rKa1Max: -18,
  rKa2Min: -40,
  rKa2Max: -30,
  xKa1Min: -15,
  xKa1Max: -8,
  xKa2Min: 4,
  xKa2Max: 13
};

function main() {
  const sim = deviation.loadSim();

  // 1. J1 e Struve H1 contra o oráculo scipy (série x≤20, assintótica x>20)
  for (const row of J1_H1_ORACLE) {
    const j1 = sim.besselJ1(row.x);
    const h1 = sim.struveH1(row.x);
    assert(
      Math.abs(j1 - row.j1) <= LIMITS.oracleTol * Math.max(1, Math.abs(row.j1)),
      `J1(${row.x}) = ${j1} vs oráculo ${row.j1}`
    );
    assert(
      Math.abs(h1 - row.h1) <= LIMITS.oracleTol * Math.max(1, Math.abs(row.h1)),
      `H1(${row.x}) = ${h1} vs oráculo ${row.h1}`
    );
  }

  // 2. Impedância exata R/Z0 e X/Z0 contra o oráculo scipy
  for (const row of EXACT_ORACLE) {
    const rad = sim.planarRadiationImpedance(row.ka, 'exact');
    assert.strictEqual(rad.model, 'exact');
    assert(
      Math.abs(rad.rr - row.R) <= LIMITS.oracleTol * Math.max(1, Math.abs(row.R)),
      `R/Z0(ka=${row.ka}) = ${rad.rr} vs oráculo ${row.R}`
    );
    assert(
      Math.abs(rad.xr - row.X) <= LIMITS.oracleTol * Math.max(1, Math.abs(row.X)),
      `X/Z0(ka=${row.ka}) = ${rad.xr} vs oráculo ${row.X}`
    );
  }

  // 3. Limites ka→0: R → ka²/2, X → (8/(3π))·ka (exato e Beranek)
  for (const ka of [1e-4, 1e-3]) {
    const ex = sim.planarRadiationImpedance(ka, 'exact');
    const be = sim.planarRadiationImpedance(ka, 'beranek');
    const rLim = (ka * ka) / 2;
    const xLim = ((8 / (3 * Math.PI)) * ka);
    assert(Math.abs(ex.rr / rLim - 1) < 1e-6, `exact R(ka→0) razão ${ex.rr / rLim}`);
    assert(Math.abs(ex.xr / xLim - 1) < 1e-6, `exact X(ka→0) razão ${ex.xr / xLim}`);
    assert(Math.abs(be.rr / rLim - 1) < 1e-3, `beranek R(ka→0) razão ${be.rr / rLim}`);
    assert(Math.abs(be.xr / xLim - 1) < 1e-3, `beranek X(ka→0) razão ${be.xr / xLim}`);
  }

  // 4. Série pequena (ka<0,01) confere com a expansão de Taylor até ka⁶
  //    (evita o cancelamento catastrófico de 1 − 2J1(x)/x quando x→0)
  for (const ka of [0.001, 0.0099]) {
    const small = sim.planarRadiationImpedance(ka, 'exact');
    const ka2 = ka * ka;
    const rTaylor = ka2 * (0.5 - ka2 / 12 + ka2 * ka2 / 144);
    const xTaylor = ((8 / (3 * Math.PI)) * ka) * (1 - (4 / 15) * ka2 + (16 / 525) * ka2 * ka2);
    assert(Math.abs(small.rr / rTaylor - 1) < 1e-12, `série R em ka=${ka}: ${small.rr} vs ${rTaylor}`);
    assert(Math.abs(small.xr / xTaylor - 1) < 1e-12, `série X em ka=${ka}: ${small.xr} vs ${xTaylor}`);
  }
  // e a fórmula geral no limiar ka=0,01 é estável dentro da tolerância do oráculo
  {
    const at = sim.planarRadiationImpedance(0.01, 'exact');
    assert(Math.abs(at.rr - 0.000049999167) < 1e-8, `R no limiar ka=0,01: ${at.rr}`);
    assert(Math.abs(at.xr - 0.008488037280) < 1e-8, `X no limiar ka=0,01: ${at.xr}`);
  }

  // 5. Opção planarRadiation: default beranek, exact opt-in, fallback seguro
  const refBase = {
    Fs: 41, Qms: 16.32, Qes: 0.45, Re: 3.39, Vas: 76.3, Sd_m2: 0.0814, Pe: 1100,
    Vb: 75, Fb: 41, QL: 7, planarStyle: 'square', planarRearMode: 'vented',
    planarTunnelMm: 292, planarSt_m2: 0.188, planarRh_m: 0.2446267741, planarAMouth_m: 0.2446267741
  };
  const mDefault = sim.buildPlanarAcousticModel(refBase);
  const mExact = sim.buildPlanarAcousticModel({ ...refBase, planarRadiation: 'exact' });
  const mBogus = sim.buildPlanarAcousticModel({ ...refBase, planarRadiation: 'nao-existe' });
  assert.strictEqual(mDefault.planarRadiation, 'beranek', 'default deve ser beranek');
  assert.strictEqual(mBogus.planarRadiation, 'beranek', 'opção inválida deve cair em beranek');
  assert.strictEqual(mExact.planarRadiation, 'exact', 'opção exact deve ser aceita');

  const dbAt = (m, f) => {
    const ev = sim.evalPlanarFrequency(m, f);
    return 20 * Math.log10(Math.max(1e-12, Math.hypot(ev.H_re, ev.H_im)));
  };
  const deltaLow = Math.abs(dbAt(mExact, 20) - dbAt(mDefault, 20));
  const delta300 = dbAt(mExact, 300) - dbAt(mDefault, 300);
  assert(deltaLow < 0.01, `exato e Beranek devem coincidir em 20 Hz (Δ=${deltaLow} dB)`);
  assert(Math.abs(delta300) > 1.0, `exact deve divergir de Beranek em 300 Hz (Δ=${delta300} dB)`);
  assert(
    Math.abs(dbAt(mBogus, 300) - dbAt(mDefault, 300)) < 1e-12,
    'fallback beranek deve reproduzir a curva padrão'
  );

  // 6. Espelho BFRD-01 (planar-horn.js): mesmas funções e default intacto
  for (const ka of [0, 0.05, 0.1, 0.5, 1.0, 2.0, 5.0, 10.0, 11.0, 50.0]) {
    const a = sim.planarRadiationImpedance(ka, 'exact');
    const b = planarHorn.planarRadiationImpedance(ka, 'exact');
    assert(Math.abs(a.rr - b.rr) < 1e-14 && Math.abs(a.xr - b.xr) < 1e-14,
      `espelho diverge em ka=${ka}: app=(${a.rr},${a.xr}) espelho=(${b.rr},${b.xr})`);
    const ab = sim.planarRadiationImpedance(ka, 'beranek');
    const bb = planarHorn.planarRadiationImpedance(ka, 'beranek');
    assert(Math.abs(ab.rr - bb.rr) < 1e-14 && Math.abs(ab.xr - bb.xr) < 1e-14,
      `espelho diverge (beranek) em ka=${ka}`);
  }
  {
    const env = { rho0: 1.205585, c0: 343.37 };
    const p = {
      Fs: 41, Re: 3.39, Le: 0.0005, BL: 19.0, Rms: 1.0,
      Mms: 0.1858, Cms: 0.0003, Sd: 0.0814
    };
    const derived = { Vas: 0.27 };
    const geom = exact => ({
      V_rear: { value: 0.075, unit: 'm3' },
      throat_area: { value: 0.188, unit: 'm2' },
      mouth_area: { value: 0.188, unit: 'm2' },
      length: { value: 0.292, unit: 'm' },
      planar_style: 'square',
      rear_mode: 'sealed',
      Ql: { value: 7, unit: '1' },
      ...(exact ? { planar_radiation: 'exact' } : {})
    });
    const effDefault = planarHorn.effectiveParams(p, derived, geom(false), env);
    const effExact = planarHorn.effectiveParams(p, derived, geom(true), env);
    assert.strictEqual(effDefault.radiation, 'beranek', 'espelho: default deve ser beranek');
    assert.strictEqual(effExact.radiation, 'exact', 'espelho: planar_radiation deve ser aceito');
    const h0 = planarHorn.solveAt(300, 2.0, p, effDefault, env).spl_abs_db;
    const h1 = planarHorn.solveAt(300, 2.0, p, effExact, env).spl_abs_db;
    assert(Math.abs(h1 - h0) > 0.2, `espelho: exact deve alterar SPL em 300 Hz (Δ=${h1 - h0} dB)`);
  }

  // 7. Envelope de desvio (docs/PLANAR-RADIATION.md / auditoria A-3)
  const cases = deviation.buildCases(sim);
  const rad = deviation.radiationTable(sim);
  const summary = deviation.summarize(cases, rad);
  assert.strictEqual(cases.length, 8, 'matriz deve cobrir 8 casos');

  assert(
    summary.refLowBandAbs <= LIMITS.refLowBand,
    `caso de referência: |ΔSPL| ≤100 Hz = ${summary.refLowBandAbs} (limite ${LIMITS.refLowBand})`
  );
  assert(
    summary.refAbs200 >= LIMITS.ref200Min && summary.refAbs200 <= LIMITS.ref200Max,
    `caso de referência: |ΔSPL|@200 Hz = ${summary.refAbs200} fora do envelope`
  );
  assert(
    summary.refAbs300 >= LIMITS.ref300Min && summary.refAbs300 <= LIMITS.ref300Max,
    `caso de referência: |ΔSPL|@300 Hz = ${summary.refAbs300} fora do envelope`
  );
  assert(
    summary.refAbs500 <= LIMITS.ref500Max,
    `caso de referência: |ΔSPL|@500 Hz = ${summary.refAbs500} (limite ${LIMITS.ref500Max})`
  );
  assert(
    summary.refWorstAbs <= LIMITS.refWorstMax,
    `caso de referência: pior |ΔSPL| = ${summary.refWorstAbs} (limite ${LIMITS.refWorstMax})`
  );

  assert(
    summary.worstLowBandAbs <= LIMITS.matrixLowBandMax,
    `matriz: |ΔSPL| ≤100 Hz = ${summary.worstLowBandAbs} (limite ${LIMITS.matrixLowBandMax})`
  );
  assert(
    summary.worstAbs <= LIMITS.matrixWorstMax,
    `matriz: pior |ΔSPL| = ${summary.worstAbs} (limite ${LIMITS.matrixWorstMax})`
  );
  assert(
    summary.worstPeakDelta <= LIMITS.matrixPeakMax,
    `matriz: |Δpico| = ${summary.worstPeakDelta} (limite ${LIMITS.matrixPeakMax})`
  );

  assert(
    summary.rErrKa1Pct >= LIMITS.rKa1Min && summary.rErrKa1Pct <= LIMITS.rKa1Max,
    `erro R@ka=1 = ${summary.rErrKa1Pct}% fora do envelope`
  );
  assert(
    summary.rErrKa2Pct >= LIMITS.rKa2Min && summary.rErrKa2Pct <= LIMITS.rKa2Max,
    `erro R@ka=2 = ${summary.rErrKa2Pct}% fora do envelope`
  );
  assert(
    summary.xErrKa1Pct >= LIMITS.xKa1Min && summary.xErrKa1Pct <= LIMITS.xKa1Max,
    `erro X@ka=1 = ${summary.xErrKa1Pct}% fora do envelope`
  );
  assert(
    summary.xErrKa2Pct >= LIMITS.xKa2Min && summary.xErrKa2Pct <= LIMITS.xKa2Max,
    `erro X@ka=2 = ${summary.xErrKa2Pct}% fora do envelope`
  );

  // 8. Documento sincronizado com a medição real
  const doc = fs.readFileSync(deviation.OUT_PATH, 'utf8');
  const match = doc.match(/<!-- planar-radiation:fingerprint (.+?) -->/);
  assert(match, 'docs/PLANAR-RADIATION.md sem impressão digital');
  assert.strictEqual(
    match[1],
    deviation.fingerprint(summary, rad),
    'docs/PLANAR-RADIATION.md desatualizado — rode `node tools/planar-radiation-deviation.js --write`'
  );
  assert(doc.includes('KB-05-EQ-005'), 'o documento deve citar KB-05-EQ-005');
  assert(doc.includes('padrão'), 'o documento deve declarar que Beranek segue padrão');

  console.log(
    `Radiação planar (Beranek vs exato): ref ≤100 Hz=${summary.refLowBandAbs.toFixed(3)} dB, ` +
      `@200=${summary.refAbs200.toFixed(2)} dB, @300=${summary.refAbs300.toFixed(2)} dB, ` +
      `@500=${summary.refAbs500.toFixed(2)} dB; matriz pior=${summary.worstAbs.toFixed(2)} dB; ` +
      `R@ka1=${summary.rErrKa1Pct.toFixed(1)}% R@ka2=${summary.rErrKa2Pct.toFixed(1)}%`
  );
  return true;
}

if (require.main === module) main();
module.exports = { main, LIMITS, EXACT_ORACLE, J1_H1_ORACLE };
