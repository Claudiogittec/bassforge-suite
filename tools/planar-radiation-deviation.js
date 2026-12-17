#!/usr/bin/env node
/**
 * BassForge — WP-13: desvio entre a radiação de boca de Beranek (padrão,
 * EQ-PLN-04) e o pistão circular exato em baffle infinito 2π
 * (KB-05-EQ-005, Bessel/Struve), opt-in via `planarRadiation = 'exact'`.
 *
 * Mede, sem trocar o padrão:
 *   1. erro da aproximação de Beranek em R/Z0 e X/Z0 contra a fórmula exata;
 *   2. desvio de SPL (ΔSPL = SPL_exact − SPL_beranek) no solver planar real
 *      (`buildPlanarAcousticModel` + `evalPlanarFrequency`).
 *
 * Uso:
 *   node tools/planar-radiation-deviation.js           # imprime o Markdown
 *   node tools/planar-radiation-deviation.js --write   # grava docs/PLANAR-RADIATION.md
 *   node tools/planar-radiation-deviation.js --json    # resultado em JSON
 */

'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const OUT_PATH = path.join(ROOT, 'docs', 'PLANAR-RADIATION.md');
const SIM_DIR = path.join(ROOT, 'src', 'sim');

const GRID_POINTS = 200;
const F_LO = 20;
const F_HI = 500;
const MARK_FREQS = [20, 40, 50, 80, 100, 120, 150, 166, 200, 250, 300, 400, 500];
const KA_GRID = [0.1, 0.2, 0.5, 0.9, 1.0, 1.44, 2.0, 3.0, 5.0, 10.0];

const DRIVERS = [
  {
    label: 'JBL 15SWT2200',
    Fs: 41, Qms: 16.32, Qes: 0.45, Re: 3.39, Vas: 76.3,
    Sd_m2: 0.0814, Pe: 1100,
    Vb: 75, Fb: 41, A: 500, B: 480, t: 18, G: 292
  },
  {
    label: '18 Sound 18W1300',
    Fs: 35, Qms: 5.0, Qes: 0.35, Re: 5.0, Vas: 336.12,
    Sd_m2: 0.1186, Pe: 600,
    Vb: 60, Fb: 35, A: 550, B: 480, t: 18, G: 200
  }
];

const STYLES = ['square', 'triangle'];
const REAR_MODES = ['vented', 'sealed'];

function loadSim() {
  const sandbox = {
    console,
    Math,
    Number,
    Object,
    Array,
    JSON,
    isFinite,
    parseFloat,
    parseInt
  };
  vm.createContext(sandbox);
  for (const file of ['00-constants.js', '03b-physics-bp-planar.js']) {
    const abs = path.join(SIM_DIR, file);
    vm.runInContext(fs.readFileSync(abs, 'utf8'), sandbox, { filename: abs });
  }
  for (const fn of ['buildPlanarAcousticModel', 'evalPlanarFrequency', 'planarRadiationImpedance', 'resolvePlanarTunnelGeometry']) {
    if (typeof sandbox[fn] !== 'function') {
      throw new Error(`tools/planar-radiation-deviation: ${fn} não exportado por 03b`);
    }
  }
  return sandbox;
}

function freqGrid() {
  const ratio = Math.pow(F_HI / F_LO, 1 / (GRID_POINTS - 1));
  const out = [];
  for (let i = 0; i < GRID_POINTS; i++) out.push(F_LO * Math.pow(ratio, i));
  return out;
}

function splDb(sim, model, f) {
  const ev = sim.evalPlanarFrequency(model, f);
  return 20 * Math.log10(Math.max(1e-12, Math.hypot(ev.H_re, ev.H_im)));
}

function evaluate(sim, model) {
  let peakDb = -Infinity;
  let peakHz = F_LO;
  const points = [];
  for (const f of freqGrid()) {
    const ev = sim.evalPlanarFrequency(model, f);
    const db = 20 * Math.log10(Math.max(1e-12, Math.hypot(ev.H_re, ev.H_im)));
    points.push({ f, db });
    if (db > peakDb) { peakDb = db; peakHz = f; }
  }
  return { peakDb, peakHz, points };
}

function buildCase(sim, driver, style, rear) {
  const tg = sim.resolvePlanarTunnelGeometry({
    A: driver.A, B: driver.B, t: driver.t, nDrivers: 1,
    planarStyle: style, planarSlotPos: 'bottom',
    recuoGInput: driver.G, c4Input: 0, zLegInput: 0,
    planarRearMode: rear
  });
  const base = {
    Fs: driver.Fs, Qms: driver.Qms, Qes: driver.Qes, Re: driver.Re,
    Vas: driver.Vas, Sd_m2: driver.Sd_m2, Pe: driver.Pe,
    Vb: driver.Vb, Fb: driver.Fb, QL: 7,
    planarStyle: style, planarRearMode: rear,
    planarTunnelMm: tg.recuoG,
    planarSt_m2: tg.St_m2,
    planarRh_m: tg.rh_m,
    planarAMouth_m: tg.aMouth_m,
    SpFront: 0.01
  };
  const modelB = sim.buildPlanarAcousticModel({ ...base, planarRadiation: 'beranek' });
  const modelE = sim.buildPlanarAcousticModel({ ...base, planarRadiation: 'exact' });
  const b = evaluate(sim, modelB);
  const e = evaluate(sim, modelE);

  let lowBandAbs = 0;
  let maxAbs = 0;
  let maxAbsHz = F_LO;
  let maxAbsDb = 0;
  for (let i = 0; i < b.points.length; i++) {
    const f = b.points[i].f;
    const delta = e.points[i].db - b.points[i].db; // exato − Beranek
    if (f <= 100) lowBandAbs = Math.max(lowBandAbs, Math.abs(delta));
    if (Math.abs(delta) > maxAbs) {
      maxAbs = Math.abs(delta);
      maxAbsHz = f;
      maxAbsDb = delta;
    }
  }
  const marks = {};
  for (const f of MARK_FREQS) {
    marks[f] = splDb(sim, modelE, f) - splDb(sim, modelB, f);
  }

  return {
    id: `${driver.label} · ${style} · ${rear} · G=${tg.recuoG} mm`,
    driver: driver.label,
    style,
    rearMode: rear,
    recuoG: tg.recuoG,
    St_m2: tg.St_m2,
    aMouth_m: tg.aMouth_m,
    ka200: (2 * Math.PI * 200 / modelB.c) * modelB.aMouth_m,
    ka300: (2 * Math.PI * 300 / modelB.c) * modelB.aMouth_m,
    lowBandAbs,
    maxAbs,
    maxAbsHz,
    maxAbsDb,
    peakDelta: e.peakDb - b.peakDb,
    peakShiftPct: ((e.peakHz - b.peakHz) / b.peakHz) * 100,
    marks
  };
}

function buildCases(sim) {
  const cases = [];
  for (const driver of DRIVERS) {
    for (const style of STYLES) {
      for (const rear of REAR_MODES) {
        cases.push(buildCase(sim, driver, style, rear));
      }
    }
  }
  return cases;
}

function radiationTable(sim) {
  return KA_GRID.map(ka => {
    const exact = sim.planarRadiationImpedance(ka, 'exact');
    const ber = sim.planarRadiationImpedance(ka, 'beranek');
    return {
      ka,
      rExact: exact.rr,
      xExact: exact.xr,
      rBeranek: ber.rr,
      xBeranek: ber.xr,
      rErrPct: (ber.rr / exact.rr - 1) * 100,
      xErrPct: (ber.xr / exact.xr - 1) * 100
    };
  });
}

function summarize(cases, rad) {
  const maxOf = (pick) => cases.reduce((acc, c) => Math.max(acc, pick(c)), 0);
  const worstCase = (pick) => cases.slice().sort((a, b) => Math.abs(pick(b)) - Math.abs(pick(a)))[0];
  const at = (ka) => rad.find(r => Math.abs(r.ka - ka) < 1e-9);
  const worstMax = worstCase(c => c.maxAbsDb);
  const worstPeak = worstCase(c => c.peakDelta);
  const ref = cases[0];
  return {
    cases: cases.length,
    refId: ref.id,
    refLowBandAbs: ref.lowBandAbs,
    refAbs200: Math.abs(ref.marks[200]),
    refAbs300: Math.abs(ref.marks[300]),
    refAbs500: Math.abs(ref.marks[500]),
    refWorstAbs: ref.maxAbs,
    refWorstHz: ref.maxAbsHz,
    worstLowBandAbs: maxOf(c => c.lowBandAbs),
    worstAbs200: maxOf(c => Math.abs(c.marks[200])),
    worstAbs300: maxOf(c => Math.abs(c.marks[300])),
    worstAbs500: maxOf(c => Math.abs(c.marks[500])),
    worstAbs: maxOf(c => c.maxAbs),
    worstAbsHz: worstMax.maxAbsHz,
    worstAbsSign: Math.sign(worstMax.maxAbsDb),
    worstAbsCase: worstMax.id,
    worstPeakDelta: Math.max(...cases.map(c => Math.abs(c.peakDelta))),
    worstPeakCase: worstPeak.id,
    maxShiftPct: maxOf(c => Math.abs(c.peakShiftPct)),
    rErrKa1Pct: at(1).rErrPct,
    xErrKa1Pct: at(1).xErrPct,
    rErrKa2Pct: at(2).rErrPct,
    xErrKa2Pct: at(2).xErrPct,
    refMarks: ref.marks
  };
}

function fingerprint(summary, rad) {
  const r = (v, d) => Number(v).toFixed(d);
  return [
    `cases=${summary.cases}`,
    `refLow=${r(summary.refLowBandAbs, 3)}`,
    `ref200=${r(summary.refAbs200, 2)}`,
    `ref300=${r(summary.refAbs300, 2)}`,
    `ref500=${r(summary.refAbs500, 2)}`,
    `refWorst=${r(summary.refWorstAbs, 2)}@${r(summary.refWorstHz, 0)}Hz`,
    `matWorst=${r(summary.worstAbs, 2)}@${r(summary.worstAbsHz, 0)}Hz`,
    `peak=${r(summary.worstPeakDelta, 2)}`,
    `rKa1=${r(summary.rErrKa1Pct, 1)}%`,
    `rKa2=${r(summary.rErrKa2Pct, 1)}%`,
    `xKa1=${r(summary.xErrKa1Pct, 1)}%`,
    `xKa2=${r(summary.xErrKa2Pct, 1)}%`,
    `kaMax=${r(rad[rad.length - 1].ka, 0)}`
  ].join(';');
}

function mdTable(header, rows) {
  const line = header.map((h, i) => (i === 0 ? `| ${h} |` : ` ${h} |`)).join('');
  const sep = `|${header.map(() => '---|').join('')}`;
  return [line, sep, ...rows.map(r => `| ${r.join(' | ')} |`)].join('\n');
}

function buildMarkdown(cases, rad, summary) {
  const fmt = (v, d = 3) => Number(v).toFixed(d).replace('.', ',');
  const fmtDb = (v, d = 2) => (v >= 0 ? '+' : '') + Number(v).toFixed(d).replace('.', ',');
  const fmtPct = (v) => (v >= 0 ? '+' : '') + Number(v).toFixed(1).replace('.', ',') + '%';

  const radRows = rad.map(r => [
    fmt(r.ka, 2),
    fmt(r.rExact, 4), fmt(r.rBeranek, 4), fmtPct(r.rErrPct),
    fmt(r.xExact, 4), fmt(r.xBeranek, 4), fmtPct(r.xErrPct)
  ]);

  const caseRows = cases.map(c => [
    c.id,
    fmt(c.ka200, 2),
    fmtDb(c.marks[100]), fmtDb(c.marks[200]), fmtDb(c.marks[300]), fmtDb(c.marks[500]),
    fmtDb(c.maxAbsDb), fmt(c.maxAbsHz, 0),
    fmtDb(c.peakDelta), fmt(c.peakShiftPct, 1) + '%'
  ]);

  const marksRows = MARK_FREQS.map(f => [
    String(f),
    ...cases.slice(0, 2).map(c => fmtDb(c.marks[f]))
  ]);

  const worstSign = summary.worstAbsSign > 0 ? 'a favor do modelo de Beranek' : 'contra o modelo de Beranek (exato menor)';

  return `# Radiação de boca planar — Beranek vs. pistão exato (Fase 2 / WP-13)

<!-- planar-radiation:fingerprint ${fingerprint(summary, rad)} -->

Este documento mede o desvio entre a radiação de boca **empírica de Beranek**
(\`EQ-PLN-04\`, padrão atual) e a radiação **exata de pistão circular em baffle
infinito 2π** (\`KB-05-EQ-005\`, Bessel/Struve), sem trocar o padrão:

| Modelo | Fórmulas (\`R/Z0\`, \`X/Z0\`) | Onde vive | Estado |
|---|---|---|---|
| Beranek (padrão) | $R = \\frac{ka^2}{2+ka^2}$ · $X = \\frac{(8/3\\pi)ka}{1+0,48ka^2}$ | \`03b\` e \`planar-horn.js\` | Empírico (\`R-27\`, 2ª mão) |
| Pistão exato (opt-in) | $R = 1-\\frac{2J_1(2ka)}{2ka}$ · $X = \\frac{2\\mathbf H_1(2ka)}{2ka}$ | \`planarRadiation = 'exact'\` | \`KB-05-EQ-005\` (literatura clássica de radiação) |

A opção \`exact\` é **opt-in** em \`03b-physics-bp-planar.js\`, no espelho
\`tools/bfrd-reference/physics/planar-horn.js\` (\`geometry.planar_radiation\`) e
na UI (\`wlPlanarRadiation\`, padrão \`beranek\`). Nenhuma curva padrão muda.

Gerado por \`node tools/planar-radiation-deviation.js --write\`. O teste
\`tests/planar-radiation.test.js\` recalcula e falha se a impressão digital acima
divergir.

## 1. Método

- Caminho de código real: \`buildPlanarAcousticModel()\` + \`evalPlanarFrequency()\`
  de \`src/sim/03b-physics-bp-planar.js\`, com \`planarRadiation\` trocado entre
  \`beranek\` e \`exact\` mantendo todo o resto idêntico.
- \`ΔSPL = SPL_exato − SPL_Beranek\` (dB): valor **negativo** significa que o
  modelo de Beranek superestima o SPL em relação ao pistão exato.
- Grade de SPL: ${GRID_POINTS} pontos logarítmicos entre ${F_LO} e ${F_HI} Hz.
- Matriz: ${DRIVERS.length} drivers × 2 estilos × 2 modos de câmara traseira =
  **${cases.length} casos**; \`Vb\`, \`Fb\`, \`A/B/t\` e \`G\` de cada driver conforme
  a tabela abaixo. Referência principal: JBL 15SWT2200, Vb = 75 L, Fb = 41 Hz,
  A = 500 mm, B = 480 mm, t = 18 mm, G = 292 mm.
- \`ka = k·a_boca\`, \`a_boca = √(S_t/π)\`, \`ρ = 1,205585 kg/m³\`,
  \`c = 343,370 m/s\` (\`00-constants.js\`, 20 °C).

## 2. Erro da aproximação de Beranek na impedância de radiação

\`Erro = Beranek / Exato − 1\`:

${mdTable(['ka', 'R exato', 'R Beranek', 'erro R', 'X exato', 'X Beranek', 'erro X'], radRows)}

- Em \`ka = 1\`: erro em \`R\` de **${fmtPct(summary.rErrKa1Pct)}** e em \`X\` de
  **${fmtPct(summary.xErrKa1Pct)}**.
- Em \`ka = 2\`: erro em \`R\` de **${fmtPct(summary.rErrKa2Pct)}** e em \`X\` de
  **${fmtPct(summary.xErrKa2Pct)}**.
- A aproximação subestima a resistência de radiação na região \`0,9 ≲ ka ≲ 2\`
  (daí o pico de desvio de SPL na banda de 200–350 Hz) e satura em \`R → 1\`
  sem reproduzir o pico de \`R > 1\` do pistão exato perto de \`ka = 2\`.
- Limites \`ka → 0\`: ambos coincidem em \`R ≈ ka²/2\` e
  \`X ≈ (8/(3π))·ka\` (coberto pelo teste).

## 3. Desvio de SPL no solver planar

\`ΔSPL = SPL_exato − SPL_Beranek\` em dB:

${mdTable(
  ['Caso', 'ka@200Hz', '100 Hz', '200 Hz', '300 Hz', '500 Hz', 'pior |ΔSPL|', '@ Hz', 'Δpico', 'Δf_pico'],
  caseRows
)}

Desvio $\Delta$SPL por frequência nos dois casos do primeiro driver
(quadrado e triângulo, câmara ventilada):

${mdTable(['f (Hz)', 'JBL 15SWT2200 · square (dB)', 'JBL 15SWT2200 · triangle (dB)'], marksRows)}

Caso de referência (JBL 15SWT2200, square, ventilada, G = 292 mm — o mesmo da
auditoria \`A-3\`):

- Desvio absoluto máximo: **${fmt(summary.refWorstAbs, 2)} dB** em
  **${fmt(summary.refWorstHz, 0)} Hz**.
- Banda baixa (\`f ≤ 100 Hz\`): desvio máximo **${fmt(summary.refLowBandAbs, 3)} dB**.
- Em 200 Hz: **${fmt(summary.refAbs200, 2)} dB**; em 300 Hz:
  **${fmt(summary.refAbs300, 2)} dB**; em 500 Hz: **${fmt(summary.refAbs500, 2)} dB**.

Matriz completa (${cases.length} casos, inclui triângulo e câmara selada):

- Pior \`|ΔSPL|\`: **${fmt(summary.worstAbs, 2)} dB** em
  **${fmt(summary.worstAbsHz, 0)} Hz** (${worstSign}; ${summary.worstAbsCase}).
- Banda baixa (\`f ≤ 100 Hz\`): pior **${fmt(summary.worstLowBandAbs, 3)} dB**.
- Em 200 Hz: pior **${fmt(summary.worstAbs200, 2)} dB**; em 300 Hz:
  **${fmt(summary.worstAbs300, 2)} dB**; em 500 Hz: **${fmt(summary.worstAbs500, 2)} dB**.
- Pico de resposta: \`|Δpico|\` máximo **${fmt(summary.worstPeakDelta, 2)} dB**;
  deslocamento de frequência de pico até **${fmt(summary.maxShiftPct, 1)}%**
  (${summary.worstPeakCase}).

Leitura: na região de sintonia e abaixo de 100 Hz os dois modelos são
equivalentes dentro de **< 0,1 dB** (no caso de referência, < 0,05 dB); entre
200 e 350 Hz (\`ka ≈ 0,9–1,5\`) a aproximação de Beranek superestima o SPL;
no caso de referência o desvio fica em **1,3–2,1 dB** (\`A-3\` registra
1,2 dB em 200 Hz e 1,9–2,1 dB em 300 Hz). Em certas geometrias de triângulo +
câmara selada o desvio chega a ~3,3 dB perto do pico. Por isso o padrão
permanece \`beranek\` (não regride curvas existentes) e o modelo exato fica
disponível como opção explícita para quem opera nessa banda.

## 4. Intervalo aceito (travado pelo teste)

Caso de referência:

| Critério | Limite adotado | Medido |
|---|---|---|
| \`|ΔSPL|\` para \`f ≤ 100 Hz\` | ≤ 0,05 dB | ${fmt(summary.refLowBandAbs, 3)} dB |
| \`|ΔSPL|\` em 200 Hz | 1,0–1,6 dB | ${fmt(summary.refAbs200, 2)} dB |
| \`|ΔSPL|\` em 300 Hz | 1,6–2,2 dB | ${fmt(summary.refAbs300, 2)} dB |
| \`|ΔSPL|\` em 500 Hz | ≤ 0,5 dB | ${fmt(summary.refAbs500, 2)} dB |
| Pior \`|ΔSPL|\` na grade | ≤ 2,5 dB | ${fmt(summary.refWorstAbs, 2)} dB |
| Erro de \`R\` em \`ka = 1\` | −25% a −18% | ${fmtPct(summary.rErrKa1Pct)} |
| Erro de \`R\` em \`ka = 2\` | −40% a −30% | ${fmtPct(summary.rErrKa2Pct)} |
| Erro de \`X\` em \`ka = 1\` | −15% a −8% | ${fmtPct(summary.xErrKa1Pct)} |
| Erro de \`X\` em \`ka = 2\` | +4% a +13% | ${fmtPct(summary.xErrKa2Pct)} |

Matriz completa:

| Critério | Limite adotado | Medido |
|---|---|---|
| \`|ΔSPL|\` para \`f ≤ 100 Hz\` | ≤ 0,15 dB | ${fmt(summary.worstLowBandAbs, 3)} dB |
| Pior \`|ΔSPL|\` na grade | ≤ 4,0 dB | ${fmt(summary.worstAbs, 2)} dB |
| \`|Δpico|\` | ≤ 2,0 dB | ${fmt(summary.worstPeakDelta, 2)} dB |

## 5. Governança e o que falta

- \`beranek\` continua **padrão** em \`03b\`, no espelho BFRD-01 e na UI; o
  contrato \`BFRD-01\` não muda (campo opcional \`planar_radiation\`, default
  \`beranek\`).
- \`KB-05-EQ-005\` é a forma clássica de radiação de pistão em baffle infinito
  2π (Bessel/Struve); a implementação numérica usa série de potências para
  \`x = 2ka ≤ 20\` e expansão assintótica de Hankel/Struve acima, validada contra
  valores independentes de \`scipy.special\` (ver \`tests/planar-radiation.test.js\`).
- Trocar o padrão para \`exact\` exige decisão explícita de física/limiar
  (AGENTS.md §2), com atualização de \`EQ-PLN-04\`, do golden master BFRD-01 e
  deste documento.
- \`R-27\` (radiação de boca) segue 🟡 2ª mão; o módulo planar não vai a Classe A
  enquanto \`R-112\` e a medição da Fase 3 não forem concluídas.
`;
}

function main() {
  const args = process.argv.slice(2);
  const sim = loadSim();
  const cases = buildCases(sim);
  const rad = radiationTable(sim);
  const summary = summarize(cases, rad);

  if (args.includes('--json')) {
    console.log(JSON.stringify({ summary, fingerprint: fingerprint(summary, rad), radiation: rad, cases }, null, 2));
    return summary;
  }

  const markdown = buildMarkdown(cases, rad, summary);
  if (args.includes('--write')) {
    fs.writeFileSync(OUT_PATH, markdown, 'utf8');
    console.log(`Wrote ${path.relative(ROOT, OUT_PATH)} (${cases.length} casos)`);
    console.log(`fingerprint: ${fingerprint(summary, rad)}`);
  } else {
    console.log(markdown);
  }
  return summary;
}

if (require.main === module) main();

module.exports = {
  loadSim,
  freqGrid,
  evaluate,
  buildCases,
  radiationTable,
  summarize,
  fingerprint,
  buildMarkdown,
  OUT_PATH,
  KA_GRID,
  MARK_FREQS,
  DRIVERS,
  STYLES,
  REAR_MODES
};
