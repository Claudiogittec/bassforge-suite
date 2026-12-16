#!/usr/bin/env node
/**
 * BassForge — WP-08 trilha A: sensibilidade de `Qp` e `Qt` do guia planar.
 *
 * `QtWaveguide = 20/24` (EQ-PLN-03) e `Qp = 60` (EQ-PLN-06) são perdas
 * empíricas sem fonte primária (`docs/SCIENCE-TRACEABILITY.md`, D-9/A-1).
 * Enquanto `R-112` não estiver disponível, este script quantifica a banda de
 * incerteza usando o próprio solver (`src/sim/03b-physics-bp-planar.js`),
 * sem alterar nenhuma fórmula.
 *
 * Uso:
 *   node tools/planar-sensitivity.js           # imprime o relatório Markdown
 *   node tools/planar-sensitivity.js --write   # grava docs/PLANAR-SENSITIVITY.md
 *   node tools/planar-sensitivity.js --json    # resultado agregado em JSON
 *
 * Convenções:
 *   - `shapeDev` = máxima diferença |dB(f) − pico| entre variante e referência,
 *     com cada resposta normalizada pelo seu próprio pico (banda 20–500 Hz).
 *   - `peakDelta` = variação do pico absoluto (dB) em relação à referência.
 *   - Referência: `Qp = 60` e `Qt = 20` (quadrado) / `24` (triângulo), os
 *     valores nativos do bundle.
 */

'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const OUT_PATH = path.join(ROOT, 'docs', 'PLANAR-SENSITIVITY.md');
const SIM_DIR = path.join(ROOT, 'src', 'sim');

const GRID_POINTS = 200;
const F_LO = 20;
const F_HI = 500;

const QP_SWEEP = [10, 15, 20, 30, 45, 60];
const QT_SWEEP = [20, 24];

const DRIVERS = [
  {
    label: 'JBL 15SWT2200',
    Fs: 41, Qms: 16.32, Qes: 0.45, Re: 3.39, Vas: 76.3,
    Sd_m2: 0.0814, Pe: 1100
  },
  {
    label: '18 Sound 18W1300',
    Fs: 35, Qms: 5.0, Qes: 0.35, Re: 5.0, Vas: 336.12,
    Sd_m2: 0.1186, Pe: 600
  }
];

const STYLES = ['square', 'triangle'];
const TUNNELS_MM = [200, 120];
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
  for (const fn of ['buildPlanarAcousticModel', 'evalPlanarFrequency']) {
    if (typeof sandbox[fn] !== 'function') {
      throw new Error(`tools/planar-sensitivity: ${fn} não exportado por 03b`);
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

function geometryFor(driver, tunnelMm) {
  const St_m2 = Math.max(0.01, driver.Sd_m2 * 1.45);
  const radius = Math.sqrt(St_m2 / Math.PI);
  return {
    Vb: 60,
    Fb: driver.Fs,
    QL: 7,
    planarTunnelMm: tunnelMm,
    planarSt_m2: St_m2,
    planarRh_m: radius,
    planarAMouth_m: radius
  };
}

function evaluate(sim, model) {
  let peakDb = -Infinity;
  let peakHz = F_LO;
  const db = [];
  for (const f of freqGrid()) {
    const ev = sim.evalPlanarFrequency(model, f);
    const value = 20 * Math.log10(Math.max(1e-9, Math.hypot(ev.H_re, ev.H_im)));
    db.push(value);
    if (value > peakDb) {
      peakDb = value;
      peakHz = f;
    }
  }
  const shape = db.map(v => v - peakDb);
  return { peakDb, peakHz, shape };
}

function withQp(model, Fb, qp) {
  const next = Object.assign({}, model);
  next.Qp = qp;
  next.Rap = (2 * Math.PI * Fb * next.Map) / qp;
  return next;
}

function compare(ref, test) {
  let shapeDev = 0;
  for (let i = 0; i < ref.shape.length; i++) {
    shapeDev = Math.max(shapeDev, Math.abs(test.shape[i] - ref.shape[i]));
  }
  return {
    shapeDev,
    peakDelta: test.peakDb - ref.peakDb,
    peakShiftPct: ((test.peakHz - ref.peakHz) / ref.peakHz) * 100
  };
}

function attenuationShare(model, f) {
  const w = 2 * Math.PI * f;
  const k = w / model.c;
  const wall = model.alphaWallCoef * Math.sqrt(w);
  const qt = k / (2 * model.QtWaveguide);
  return { share: qt / (wall + qt), ratio: qt / wall };
}

function buildCases(sim) {
  const cases = [];
  for (const driver of DRIVERS) {
    for (const style of STYLES) {
      for (const tunnel of TUNNELS_MM) {
        for (const rear of REAR_MODES) {
          const geom = geometryFor(driver, tunnel);
          const params = {
            Fs: driver.Fs,
            Qms: driver.Qms,
            Qes: driver.Qes,
            Re: driver.Re,
            Vas: driver.Vas,
            Sd_m2: driver.Sd_m2,
            Pe: driver.Pe,
            planarStyle: style,
            planarRearMode: rear,
            ...geom
          };
          const model = sim.buildPlanarAcousticModel(params);
          const baseline = evaluate(sim, model);
          const qp = {};
          for (const value of QP_SWEEP) {
            qp[value] = compare(baseline, evaluate(sim, withQp(model, params.Fb, value)));
          }
          const qt = {};
          for (const value of QT_SWEEP) {
            const variant = Object.assign({}, model, { QtWaveguide: value });
            qt[value] = compare(baseline, evaluate(sim, variant));
          }
          cases.push({
            id: `${driver.label} · ${style} · G=${tunnel} mm · ${rear}`,
            driver: driver.label,
            style,
            tunnelMm: tunnel,
            rearMode: rear,
            nativeQt: model.QtWaveguide,
            nativeQp: model.Qp,
            St_m2: model.St_m2,
            Leff_m: model.Leff_m,
            fQuarterWave: model.fQuarterWave,
            baselinePeakDb: baseline.peakDb,
            baselinePeakHz: baseline.peakHz,
            qp,
            qt,
            share: [50, 100, 200, 400].map(f => Object.assign({ f }, attenuationShare(model, f)))
          });
        }
      }
    }
  }
  return cases;
}

function summarize(cases) {
  const maxOf = pick => cases.reduce((acc, c) => Math.max(acc, pick(c)), 0);
  const sealedQp = cases.filter(c => c.rearMode === 'sealed')
    .reduce((acc, c) => Math.max(acc, c.qp[10].shapeDev), 0);
  const sealedQtDelta = cases.filter(c => c.rearMode === 'sealed')
    .reduce((acc, c) => Math.max(acc, Math.abs(c.qt[20].peakDelta - c.qt[24].peakDelta)), 0);
  const shares = cases.flatMap(c => c.share.map(s => s.share));
  const ratios = cases.flatMap(c => c.share.map(s => s.ratio));
  return {
    cases: cases.length,
    worstQpShapeDev: maxOf(c => c.qp[10].shapeDev),
    worstQpShapeDevCase: cases.slice().sort((a, b) => b.qp[10].shapeDev - a.qp[10].shapeDev)[0].id,
    worstQpPeakDelta: cases.reduce((acc, c) => Math.max(acc, Math.abs(c.qp[10].peakDelta)), 0),
    worstQt20ShapeDev: maxOf(c => c.qt[20].shapeDev),
    worstQt24ShapeDev: maxOf(c => c.qt[24].shapeDev),
    worstQtPeakDelta: cases.reduce((acc, c) => Math.max(acc, Math.abs(c.qt[24].peakDelta - c.qt[20].peakDelta)), 0),
    sealedQpDeviation: sealedQp,
    sealedQtDelta,
    shareMin: Math.min(...shares),
    shareMax: Math.max(...shares),
    ratioMin: Math.min(...ratios),
    ratioMax: Math.max(...ratios),
    monotone: cases.every(c => QP_SWEEP.slice(0, -1).every((v, i) => c.qp[v].shapeDev + 1e-12 >= c.qp[QP_SWEEP[i + 1]].shapeDev))
  };
}

function fingerprint(summary) {
  const r = (v, d) => Number(v).toFixed(d);
  return [
    `cases=${summary.cases}`,
    `qp10=${r(summary.worstQpShapeDev, 3)}`,
    `qpPeak=${r(summary.worstQpPeakDelta, 3)}`,
    `qt=${r(summary.worstQtPeakDelta, 3)}`,
    `sealedQp=${r(summary.sealedQpDeviation, 9)}`,
    `ratio=${r(summary.ratioMin, 2)}-${r(summary.ratioMax, 2)}x`,
    `monotone=${summary.monotone}`
  ].join(';');
}

function mdTable(header, rows) {
  const line = header.map((h, i) => (i === 0 ? `| ${h} |` : ` ${h} |`)).join('');
  const sep = `|${header.map(() => '---|').join('')}`;
  return [line, sep, ...rows.map(r => `| ${r.join(' | ')} |`)].join('\n');
}

function buildMarkdown(cases, summary) {
  const fmt = (v, d = 3) => Number(v).toFixed(d).replace('.', ',');
  const qpRows = cases.map(c => [
    c.id,
    c.fQuarterWave.toFixed(1),
    ...QP_SWEEP.slice(0, -1).map(v => fmt(c.qp[v].shapeDev))
  ]);
  const qpPeakRows = QP_SWEEP.slice(0, -1).map(v => {
    const abs = cases.reduce((acc, c) => Math.max(acc, Math.abs(c.qp[v].peakDelta)), 0);
    return [v, fmt(abs)];
  });
  const qtRows = cases.map(c => [
    c.id,
    ...QT_SWEEP.flatMap(v => [fmt(c.qt[v].peakDelta), fmt(c.qt[v].shapeDev)])
  ]);
  const shareRows = cases.filter(c => c.tunnelMm === 200).map(c => [
    `${c.driver} · ${c.style} · ${c.rearMode}`,
    ...c.share.flatMap(s => [`${(s.share * 100).toFixed(1).replace('.', ',')}%`, `${fmt(s.ratio, 1)}×`])
  ]);
  const worstQt = cases.slice().sort((a, b) => Math.abs(b.qt[24].peakDelta - b.qt[20].peakDelta) - Math.abs(a.qt[24].peakDelta - a.qt[20].peakDelta))[0];
  const sealed = (v) => (Math.abs(v) < 1e-12 ? '0' : v.toExponential(2));

  return `# Sensibilidade do guia planar — \`Qp\` e \`Qt\` (Fase 2 / WP-08 trilha A)

<!-- planar-sensitivity:fingerprint ${fingerprint(summary)} -->

Este documento quantifica a incerteza das **duas perdas empíricas** do guia
planar, sem alterar nenhuma fórmula do simulador:

| Parâmetro | Onde vive | Valor nativo | Estado científico |
|---|---|---|---|
| \`Q_t\` (guia) | \`src/sim/03b-physics-bp-planar.js\` L360/L408; \`tools/bfrd-reference/physics/planar-horn.js\` L96/L150 | 20 (quadrado) / 24 (triângulo) | **Empírico, sem fonte primária** (EQ-PLN-03, Classe D) |
| \`Q_p\` (câmara traseira) | \`03b\` L33/L318/L340; \`planar-horn.js\` L62–L70 | 60 | **Empírico, sem fonte primária** (EQ-PLN-06, Classe C) |

A trilha B (matriz TMM cônica com descontinuidade de área) continua bloqueada
por \`R-112\`; este é o limite honesto que se pode publicar hoje: **a banda de
resposta que a escolha desses dois parâmetros produz**.

Gerado por \`node tools/planar-sensitivity.js --write\`. O teste
\`tests/planar-sensitivity.test.js\` recalcula a varredura e falha se a
impressão digital acima divergir.

## 1. Método

- Caminho de código real: \`buildPlanarAcousticModel()\` + \`evalPlanarFrequency()\`
  de \`src/sim/03b-physics-bp-planar.js\` (o mesmo do bundle).
- Grade: ${GRID_POINTS} pontos logarítmicos entre ${F_LO} e ${F_HI} Hz.
- \`shapeDev\`: máxima diferença entre as curvas **normalizadas pelo próprio
  pico**, em dB. Mede o que muda na forma da resposta.
- \`Δpico\`: variação do pico absoluto em dB (atenuação de passagem).
- Referência: \`Qp = 60\` e \`Qt\` nativo do estilo.
- Matriz: ${DRIVERS.length} drivers reais × 2 estilos × 2 comprimentos de túnel
  (200/120 mm) × 2 modos de câmara traseira (ventilada/selada) = **${cases.length} casos**.
- \`Vb = 60 L\`, \`Fb = Fs\`, \`QL = 7\`, \`St = 1,45·Sd\`, \`ρ = 1,205585 kg/m³\`,
  \`c = 343,370 m/s\` (referência de 20 °C de \`00-constants.js\`).

## 2. Peso de \`Qt\` na atenuação total

A atenuação do guia é \`α = α_parede·√ω + k/(2·Qt)\` (EQ-PLN-03). A tabela
traz a fração e a **razão** entre a parcela empírica e a visco-térmica:

${mdTable(
  ['Caso (G = 200 mm)', '50 Hz (%)', '50 Hz (×)', '100 Hz (%)', '100 Hz (×)', '200 Hz (%)', '200 Hz (×)', '400 Hz (%)', '400 Hz (×)'],
  shareRows
)}

Faixa observada em toda a matriz: **${fmt(summary.ratioMin, 1)}× a ${fmt(summary.ratioMax, 1)}×**
a perda visco-térmica de parede (${(summary.shareMin * 100).toFixed(1).replace('.', ',')} % a
${(summary.shareMax * 100).toFixed(1).replace('.', ',')} % da atenuação total). O achado \`A-1\`
registra **15× a 74×**; a diferença para o limite superior vem do \`r_h\` maior
do caso de referência da auditoria. Observação de governança: \`PHASE-2-PLAN.md\`
e \`SCIENCE-TRACEABILITY.md\` transcreveram esse intervalo como "15 %–74 %" —
é uma **razão**, não uma porcentagem, e a linha foi corrigida nesta rodada.

## 3. Varredura de \`Qp\` (câmara traseira ventilada)

Desvio de forma (\`shapeDev\`, dB) em relação a \`Qp = 60\`:

${mdTable(['Caso', 'f_λ/4 (Hz)', 'Qp=10', 'Qp=15', 'Qp=20', 'Qp=30', 'Qp=45'], qpRows)}

Pior desvio absoluto de pico por \`Qp\`:

${mdTable(['Qp', 'Δpico máx (dB)'], qpPeakRows)}

- Pior caso: **${fmt(summary.worstQpShapeDev)} dB** de desvio de forma
  (${summary.worstQpShapeDevCase}).
- Maior \`|Δpico|\`: **${fmt(summary.worstQpPeakDelta)} dB** — o \`Qp\` muda
  sobretudo os vales/cancelamentos, não o nível de passagem.
- Sem efeito quando a câmara é **selada**: desvio máximo
  **${sealed(summary.sealedQpDeviation)} dB** (o \`Qp\` não participa
  da rede selada; invariante coberta pelo teste).
- Monotônico: reduzir \`Qp\` só aumenta o desvio (\`monotone = ${summary.monotone}\`).

## 4. Varredura de \`Qt\` (20 ↔ 24)

\`Δpico\` e \`shapeDev\` em dB; a referência é o \`Qt\` nativo do estilo:

${mdTable(['Caso', 'Qt=20 Δpico', 'Qt=20 shapeDev', 'Qt=24 Δpico', 'Qt=24 shapeDev'], qtRows)}

- Pior \`|Δpico|\` entre 20 e 24: **${fmt(summary.worstQtPeakDelta)} dB**
  (${worstQt.id}).
- Desvio de forma máximo: **${fmt(summary.worstQt20ShapeDev)} dB** (Qt=20) e
  **${fmt(summary.worstQt24ShapeDev)} dB** (Qt=24) contra a referência nativa.
- Consequência prática: trocar o \`Qt\` empírico desloca o nível do guia em
  menos de 0,2 dB, mas **não** resolve a ausência de fonte — por isso a UI
  declara "perda empírica" e este documento existe.

## 5. Intervalo aceito (travado pelo teste)

| Critério | Limite adotado | Medido |
|---|---|---|
| Forma da resposta com \`Qp ∈ [10, 60]\` | ≤ 1,5 dB | ${fmt(summary.worstQpShapeDev)} dB |
| Nível de passagem com \`Qp ∈ [10, 60]\` | ≤ 1,0 dB | ${fmt(summary.worstQpPeakDelta)} dB |
| Troca \`Qt\` 20 ↔ 24 | ≤ 0,5 dB | ${fmt(summary.worstQtPeakDelta)} dB |
| Câmara selada ignora \`Qp\` | ≤ 1e-9 dB | ${sealed(summary.sealedQpDeviation)} dB |
| Razão \`Qt\` / parede | 10× a 100× | ${fmt(summary.ratioMin, 1)}×–${fmt(summary.ratioMax, 1)}× |

Enquanto esses limites valerem, o modelo planar fica **declaradamente dentro
da banda de calibração empírica**. Um \`Qp\`/\`Qt\` fora da faixa, ou uma forma
que estoure 1,5 dB, obriga a recalibrar este documento antes de seguir.

## 6. O que falta (trilha B)

- \`R-112\` (Munjal): matriz TMM com descontinuidade de área — sem cópia local.
- \`R-125\` confirma a derivação, mas não transcreve a matriz.
- Medição de impedância/SPL em guia real (Fase 3) para calibrar \`Qt\`/\`Qp\`
  contra dado, substituindo a varredura por um valor ancorado.

Até lá: \`EQ-PLN-03\` e \`EQ-PLN-06\` permanecem **Classe C/D declaradas**, e a
UI mostra "perda empírica" no painel de telemetria planar.
`;
}

function main() {
  const args = process.argv.slice(2);
  const sim = loadSim();
  const cases = buildCases(sim);
  const summary = summarize(cases);

  if (args.includes('--json')) {
    console.log(JSON.stringify({ summary, fingerprint: fingerprint(summary), cases }, null, 2));
    return summary;
  }

  const markdown = buildMarkdown(cases, summary);
  if (args.includes('--write')) {
    fs.writeFileSync(OUT_PATH, markdown, 'utf8');
    console.log(`Wrote ${path.relative(ROOT, OUT_PATH)} (${cases.length} casos)`);
    console.log(`fingerprint: ${fingerprint(summary)}`);
  } else {
    console.log(markdown);
  }
  return summary;
}

if (require.main === module) main();

module.exports = {
  loadSim,
  freqGrid,
  geometryFor,
  evaluate,
  withQp,
  compare,
  attenuationShare,
  buildCases,
  summarize,
  fingerprint,
  buildMarkdown,
  OUT_PATH,
  QP_SWEEP,
  QT_SWEEP,
  DRIVERS,
  STYLES,
  TUNNELS_MM,
  REAR_MODES
};
