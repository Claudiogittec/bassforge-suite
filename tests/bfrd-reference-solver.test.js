// BFRD-01 — Harness do solver de referência (Fase 4 + Fase 5 vented)
//
// Smoke tests que exercitam solver.solve() para todas as 7 topologias.
// Verifica:
//   - status ok/error conforme esperado
//   - consistency_checks preenchidos (T3.1–T3.10 + BFRD-IDENTITY)
//   - results_hash determinístico
//   - topologias com MODEL_INCOMPLETE emitem o aviso (não silenciam)
//   - topologias free_air, sealed, vented (5.0) e bp4 (5.1) fecham
//     (sem MODEL_INCOMPLETE); bp6_*/planar_horn seguem esboços
//   - Fase 5.0.1: `excursion_kind` declarado por topologia (results +
//     reference_points); esboços omitem a convenção
//   - Fase 5.0 (vented completo, msg34 A/B): Fb analítico, notch de excursão
//     em Fb, duplo pico de |Ze| com vale ~Fb, SPL(Fb) não-nulo, GD finito,
//     limites Sp→0⇒sealed e Vb→∞⇒free_air, e comparação numérica contra o
//     index.html (valores embutidos, extração Playwright 2026-12-12 c/
//     preset bfrd01 via dropdown, HPF bypass, QL=7, 2,83 V) em
//     reference_points [10,20,30,32.606,40,60,80,100,200] Hz.
//
// Uso: node tests/bfrd-reference-solver.test.js

'use strict';

const path = require('path');
const solver = require(path.join(__dirname, '..', 'tools', 'bfrd-reference', 'solver.js'));
const ventedMod = require(path.join(__dirname, '..', 'tools', 'bfrd-reference', 'physics', 'vented.js'));
const bp4Mod = require(path.join(__dirname, '..', 'tools', 'bfrd-reference', 'physics', 'bp4.js'));
const bp6Mod = require(path.join(__dirname, '..', 'tools', 'bfrd-reference', 'physics', 'bp6.js'));
const conv = require(path.join(__dirname, '..', 'tools', 'bfrd-reference', 'conventions.js'));

const DRIVER = {
  id: 'BFRD-01', spec_version: '1.0.1', spec_hash: 'test-hash',
  params: {
    Fs:  { value: 30,      unit: 'Hz'  },
    Re:  { value: 5.8,     unit: 'ohm' },
    Qes: { value: 0.42,    unit: '1'   },
    Qms: { value: 4.0,     unit: '1'   },
    Mms: { value: 0.15,    unit: 'kg'  },
    Sd:  { value: 0.033,   unit: 'm2'  },
    Xmax:{ value: 0.01,    unit: 'm'   },
    Le:  { value: 0.0008,  unit: 'H'   },
    BL:  { value: 19.7599, unit: 'T.m' },
  },
};

function tc(id) {
  return {
    id,
    excitation: { type: 'voltage', value: { value: 2.83, unit: 'V' },
                  source_impedance: { value: 0, unit: 'ohm' } },
    frequency_grid: { type: 'log', start: { value: 5, unit: 'Hz' },
                      stop: { value: 1000, unit: 'Hz' }, points: 200 },
    reference_frequencies: [
      { value: 20, unit: 'Hz' }, { value: 30, unit: 'Hz' },
      { value: 40, unit: 'Hz' },
    ],
    outputs_requested: ['spl_rel', 'excursion', 'impedance', 'group_delay'],
  };
}

function archFree() {
  return { type: 'free_air', schema_version: '1.0', geometry: {} };
}

function archSealed() {
  return { type: 'sealed', schema_version: '1.0',
    geometry: { Vb: { value: 0.05, unit: 'm3' } } };
}

function archVented() {
  return { type: 'vented', schema_version: '1.0', geometry: {
    Vb: { value: 0.07, unit: 'm3' }, Fb: { value: 30, unit: 'Hz' },
    port: { shape: 'cylindrical', count: 1,
            diameter: { value: 0.10, unit: 'm' },
            length: { value: 0.24173769622469787, unit: 'm' },
            k_factor: 0.732, routing: 'straight', wall_proximity: 'free' },
  }};
}

function archBp4() {
  return { type: 'bp4', schema_version: '1.0', geometry: {
    V_rear: { value: 0.04, unit: 'm3' }, V_front: { value: 0.02, unit: 'm3' },
    Fb: { value: 60, unit: 'Hz' }, Ql: { value: 7, unit: '1' },
    port: { shape: 'cylindrical', count: 1,
            diameter: { value: 0.08, unit: 'm' },
            length: { value: 0.14338092002540004, unit: 'm' },
            k_factor: 0.732, routing: 'straight', wall_proximity: 'free' },
  }};
}

function archBp6(mode) {
  // GEOMETRIA ASSIMÉTRICA de propósito: com câmaras/dutos idênticos a bp6
  // paralela cancela exatamente (U_pr = −U_pf) e a saída é nula — o caso
  // degenerado tem teste próprio na Fase 5.2. Aqui buscamos Fb_r≈45 /
  // Fb_f≈90 Hz via Map·Cab (os Fb nominais do contrato são ignorados).
  const pRear = { shape: 'cylindrical', count: 1,
                  diameter: { value: 0.08, unit: 'm' },
                  length: { value: 0.188745, unit: 'm' },
                  k_factor: 0.732, routing: 'straight', wall_proximity: 'free' };
  const pFront = { shape: 'cylindrical', count: 1,
                   diameter: { value: 0.08, unit: 'm' },
                   length: { value: 0.003289, unit: 'm' },
                   k_factor: 0.732, routing: 'straight', wall_proximity: 'free' };
  return { type: mode, schema_version: '1.0', geometry: {
    V_rear: { value: 0.03, unit: 'm3' }, V_front: { value: 0.03, unit: 'm3' },
    Fb_rear: { value: 45, unit: 'Hz' }, Fb_front: { value: 90, unit: 'Hz' },
    port_rear: pRear, port_front: pFront,
  }};
}

function archPlanar() {
  return { type: 'planar_horn', schema_version: '1.0', geometry: {
    V_rear: { value: 0.02, unit: 'm3' },
    throat_area: { value: 0.005, unit: 'm2' },
    mouth_area: { value: 0.05, unit: 'm2' },
    length: { value: 0.30, unit: 'm' },
    flare_type: 'conical',
  }};
}

// TC da Fase 5: faixa msg34 (5–500 Hz log, 300 pts) + refs p/ notch/limites.
function tc5(id) {
  const t = tc(id);
  t.frequency_grid = { type: 'log', start: { value: 5, unit: 'Hz' },
                       stop: { value: 500, unit: 'Hz' }, points: 300 };
  t.reference_frequencies = [10, 20, 27, 30, 32.606, 38, 40, 60, 80, 100, 200, 1000]
    .map(f => ({ value: f, unit: 'Hz' }));
  return t;
}

// TC da Fase 5.1 bp4: mesma faixa da msg34; refs cobrindo a banda (pico
// ~64 Hz no app) + bordas p/ limites e comparação vs index.html.
function tcBp4(id) {
  const t = tc(id);
  t.frequency_grid = { type: 'log', start: { value: 5, unit: 'Hz' },
                       stop: { value: 500, unit: 'Hz' }, points: 300 };
  t.reference_frequencies = [10, 20, 30, 40, 50, 60, 70, 80, 100, 150, 200, 1000]
    .map(f => ({ value: f, unit: 'Hz' }));
  return t;
}

// TC da Fase 5.2 bp6 paralela: refs incluem os DOIS Fb calculados (Map·Cab).
// A fórmula é reimplementada aqui de propósito (independência do módulo).
function fbFromPort(port, V_m3) {
  // Ambiente de referência do contrato (consistency.REF_ENV): 20 °C.
  const rho = 1.204085, c = 343.236761;
  const SpEach = Math.PI * Math.pow(port.diameter.value / 2, 2);
  const Sp = SpEach * port.count;
  const LpEff = port.length.value + port.k_factor * port.diameter.value;
  const Map = (rho * LpEff) / Sp;
  const Cab = V_m3 / (rho * c * c);
  return 1 / (2 * Math.PI * Math.sqrt(Map * Cab));
}

function tcBp6(id) {
  const g = archBp6('bp6_parallel').geometry;
  const fbr = +fbFromPort(g.port_rear, g.V_rear.value).toFixed(6);
  const fbf = +fbFromPort(g.port_front, g.V_front.value).toFixed(6);
  const t = tc(id);
  t.frequency_grid = { type: 'log', start: { value: 5, unit: 'Hz' },
                       stop: { value: 500, unit: 'Hz' }, points: 300 };
  t.reference_frequencies = [10, 20, fbr, fbf, 60, 80, 100, 150, 200, 300, 1000]
    .map(f => ({ value: f, unit: 'Hz' }));
  return t;
}

// Valores extraídos do index.html compilado (Playwright, 2026-12-12):
// preset bfrd01 pelo dropdown (geometria exata Vb70/Fb32.606/1×3,937"/QL7),
// HPF bypass (hpfCutoff=0), QL=7. G4 = resposta normalizada (dB, passband~0),
// G8 = excursão mm de PICO em Pe=300 W, G11 = |Ze| em caixa (Ω),
// G9 = velocidade no duto m/s RMS em Pe, GD(Fb) index = 35,762 ms.
const INDEX_POINTS = {
  '10':     { G4: -40.4963, G8mm: 30.8748, G11: 8.3546,  G9: 6.3546 },
  '20':     { G4: -16.6977, G8mm: 20.7519, G11: 28.5295, G9: 12.3008 },
  '30':     { G4:   0.4374, G8mm:  9.4561, G11: 12.0600, G9: 26.2071 },
  '32.606': { G4:   3.1371, G8mm:  6.5469, G11: 10.5251, G9: 27.8528 },
  '40':     { G4:   2.1600, G8mm:  9.6484, G11: 28.9036, G9: 13.4837 },
  '60':     { G4:  -0.3136, G8mm:  6.4394, G11: 13.4199, G9:  3.0048 },
  '80':     { G4:  -0.5032, G8mm:  4.1788, G11:  8.9602, G9:  1.2403 },
  '100':    { G4:  -0.43599, G8mm: 2.8854, G11:  7.5230, G9:  0.63994 },
  '200':    { G4:  -0.15401, G8mm: 0.81076, G11: 5.9911, G9:  0.08263 },
};
const INDEX_GD_FB_MS = 35.762;
// Valores BP4 extraídos do index.html (Playwright 2026-12-12, branch bp4):
// driver BFRD-01 manual (Fs30/Qes0.42/Qms4/Re5.8/Sd330/Vas28.98/Xmax10/
// Pe300/Le0.8), Vr=40 L, Vf(Vb)=20 L, Fb=60 (isAutoTune=false), QL=7,
// 1x ductDia 3.15" round, HPF=0. G4 = 20log10|H_bp| do app (pico de banda
// +5,051 dB @63,8 Hz), G8mm excursão de PICO @Pe300, G9 vel. RMS @Pe no
// duto frontal, G11 |Ze| em caixa, GD = G13 ms.
const INDEX_BP4_POINTS = {
  '10':  { G4: -24.1663, G8mm: 20.5101, G9: 6.1267,  G11: 7.3488 },
  '20':  { G4: -13.0432, G8mm: 16.9486, G9: 11.0377, G11: 11.6254 },
  '30':  { G4: -6.6660,  G8mm: 13.2974, G9: 15.3263, G11: 32.6975 },
  '40':  { G4: -2.2395,  G8mm: 9.4178,  G9: 19.1670, G11: 17.3133 },
  '50':  { G4: 1.7143,   G8mm: 5.4199,  G9: 23.9925, G11: 9.3324 },
  '60':  { G4: 4.6679,   G8mm: 2.5831,  G9: 28.2899, G11: 8.4823 },
  '70':  { G4: 4.1050,   G8mm: 4.4767,  G9: 22.6657, G11: 16.8279 },
  '80':  { G4: 0.5288,   G8mm: 4.5727,  G9: 13.0756, G11: 16.6887 },
  '100': { G4: -5.5239,  G8mm: 3.2313,  G9: 5.2199,  G11: 8.8921 },
  '150': { G4: -14.6030, G8mm: 1.4778, G9: 1.2230,  G11: 6.4738 },
  '200': { G4: -20.1938, G8mm: 0.8392, G9: 0.4827,  G11: 6.0210 },
};
const INDEX_BP4_GD60_MS = 13.748;
// Tolerâncias declaradas da comparação bp4 vs index.html (medido na sonda
// 2026-12-12: SPL 0,50 dB / |Ze| 7,3% / exc 7,5% / vel 10,9% / GD 1,3% —
// folga p/ arredondamento de extração e grade): SPL alinhado@60 ±1,0 dB;
// |Ze| ±10%; excursão ±12%; vel. duto ±18% (≤100 Hz); GD(Fb) ±15%.
// Resíduo dominante: app usa Rapf=ωb·Map/Qp (Qp=60 fixo) vs radiação pura
// do solver de referência (escopo B da 5.0) — registrado, não absorvido.
// Valores BP6 Paralela extraídos do index.html compilado (Playwright,
// 2026-12-13): preset bfrd01, boxType='bp6', bp6Mode='parallel',
// isAutoTune=false, Vr=30 L, Vb=30 L, FbVr=44,942409 Hz, Fb=89,868054 Hz,
// QL=7, 1×Ø80 mm em cada duto, HPF=0, LPF=0, Zobel=off, pathDelay=off.
// 1000 Hz excluído da comparação histórica porque o snapshot abaixo foi capturado antes da inclusão de Z_Le em Uc.
const INDEX_BP6_PARALLEL_POINTS = {
  '10':        { G4: -47.960449, G8mm: 31.127014, G9_VF:  9.169420, G9_VR:  9.521622, G11:  8.475690 },
  '20':        { G4: -26.247945, G8mm: 20.829089, G9_VF: 12.743304, G9_VR: 15.048137, G11: 31.173799 },
  '22.854409': { G4: -21.989209, G8mm: 18.308153, G9_VF: 13.003200, G9_VR: 16.312110, G11: 48.586414 },
  '44.942409': { G4:   2.798560, G8mm:  3.709707, G9_VF:  6.428248, G9_VR: 30.481125, G11:  8.836077 },
  '55.67198':  { G4:   5.563628, G8mm:  6.394027, G9_VF: 16.573925, G9_VR: 18.292508, G11: 21.904557 },
  '60':        { G4:   5.531779, G8mm:  6.087841, G9_VF: 18.799602, G9_VR: 13.177659, G11: 17.212601 },
  '80':        { G4:   8.521770, G8mm:  3.288886, G9_VF: 30.279478, G9_VR:  3.512739, G11:  8.500372 },
  '89.868054': { G4:  11.125692, G8mm:  2.420607, G9_VF: 39.770835, G9_VR:  2.105866, G11:  9.244379 },
  '96.746814': { G4:  10.295788, G8mm:  2.889093, G9_VF: 35.082526, G9_VR:  2.234951, G11: 11.290785 },
  '100':       { G4:   8.954403, G8mm:  2.994038, G9_VF: 29.587770, G9_VR:  2.202827, G11: 10.898796 },
  '150':       { G4:  -6.916291, G8mm:  1.489306, G9_VF:  3.613352, G9_VR:  0.641899, G11:  6.502722 },
  '200':       { G4: -14.099939, G8mm:  0.840308, G9_VF:  1.235917, G9_VR:  0.260543, G11:  6.022925 },
  '300':       { G4: -22.479096, G8mm:  0.375121, G9_VF:  0.323226, G9_VR:  0.075340, G11:  5.838372 },
};
const INDEX_BP6_PARALLEL_BAND_EDGES = { fL: 78.945656, fH: 101.549435 };
const INDEX_BP6_PARALLEL_GD_FBR_MS = 19.7722;
// Valores Planar Horn extraídos do index.html compilado (Playwright,
// 2026-12-13): driver bfrd01, Vr=40 L, St=0.12 m2, rh=sqrt(St/pi),
// Lt=0.25 m, rear_vent Sp=0.008 m2 Fb=45 Hz, QL=7, HPF=0, LPF=0, Zobel=off.
const INDEX_PLANAR_POINTS = {
  square_vented: {
    '10': { G4: -45.303284, G8mm: 30.831545, G9: 5.925046, G11: 8.352491 },
    '20': { G4: -24.332197, G8mm: 20.789272, G9: 9.431148, G11: 25.603021 },
    '30': { G4: -11.148860, G8mm: 13.401801, G9: 12.972953, G11: 23.445862 },
    '45': { G4:   4.395854, G8mm:  4.388443, G9: 22.684956, G11:  9.764631 },
    '60': { G4:   3.927755, G8mm:  6.401092, G9:  8.754196, G11: 18.525592 },
    '80': { G4:   2.283511, G8mm:  4.228705, G9:  2.848355, G11:  9.355379 },
    '100': { G4:  2.358759, G8mm:  2.879751, G9:  1.335508, G11:  7.573905 },
    '150': { G4:  5.001120, G8mm:  1.353812, G9:  0.367656, G11:  6.337016 },
    '200': { G4:  9.868223, G8mm:  0.766359, G9:  0.149700, G11:  6.072093 },
    '300': { G4:  5.131139, G8mm:  0.375808, G9:  0.047548, G11:  5.865424 },
  },
  triangle_vented: {
    '10': { G4: -44.978152, G8mm: 30.774000, G9:  5.914569, G11:  8.335424 },
    '20': { G4: -23.753512, G8mm: 20.755711, G9:  9.450264, G11: 24.938787 },
    '30': { G4: -10.145455, G8mm: 13.346885, G9: 13.289019, G11: 23.767558 },
    '45': { G4:   4.776542, G8mm:  5.522850, G9: 20.387333, G11: 12.153531 },
    '60': { G4:   2.616182, G8mm:  6.398902, G9:  5.908756, G11: 15.935907 },
    '80': { G4:   1.369439, G8mm:  4.178830, G9:  1.647932, G11:  9.126625 },
    '100': { G4:  1.567096, G8mm:  2.856522, G9:  0.543248, G11:  7.518233 },
    '150': { G4:  4.121026, G8mm:  1.352088, G9:  0.244660, G11:  6.328305 },
    '200': { G4:  8.826919, G8mm:  0.766540, G9:  0.508010, G11:  6.047032 },
    '300': { G4:  6.024067, G8mm:  0.375894, G9:  0.229721, G11:  5.870588 },
  },
  square_sealed: {
    '10': { G4: -24.392235, G8mm: 20.418760, G9: 0, G11:  7.368290 },
    '20': { G4: -14.201552, G8mm: 16.380294, G9: 0, G11: 10.689686 },
    '30': { G4:  -8.931124, G8mm: 13.192730, G9: 0, G11: 21.546809 },
    '45': { G4:  -4.773741, G8mm:  9.202965, G9: 0, G11: 30.440862 },
    '60': { G4:  -2.549824, G8mm:  6.427562, G9: 0, G11: 13.471628 },
    '80': { G4:  -0.698486, G8mm:  4.162301, G9: 0, G11:  8.976578 },
    '100': { G4:  0.743920, G8mm:  2.854824, G9: 0, G11:  7.502271 },
    '150': { G4:  4.550526, G8mm:  1.350954, G9: 0, G11:  6.332616 },
    '200': { G4:  9.761108, G8mm:  0.765828, G9: 0, G11:  6.071382 },
    '300': { G4:  5.206947, G8mm:  0.375749, G9: 0, G11:  5.865394 },
  },
};
// Escalações p/ 2,83 V RMS: app excursão/velocidade são em Pe=300 W
// (V_Pe_rms = sqrt(Pe·Re)); excursão do solver é amplitude RMS (fasor),
// a do app é PICO (×sqrt(2) p/ comparar). Tolerâncias declaradas:
// SPL alinhado@200Hz ±1,0 dB; |Ze| ±3%; excursão ±8%; vel. duto ±10% (≤100Hz).
const V283_OVER_VPE = 2.83 / Math.sqrt(300 * 5.8);

function zMag(r) { return Math.hypot(r.impedance.re, r.impedance.im); }

// O solver de referência para free_air/sealed agora resolve o circuito
// eletromecânico completo (Módulo 2) com RMS_DISPLACEMENT e SPL físico direto.

function runCase(name, arch, expectStatus, expectComplete) {
  const out = solver.solve({
    driver: DRIVER, architecture: arch, test_case: tc(`TC-${name}`),
  });
  const msgs = (out.diagnostics && out.diagnostics.messages) || [];
  const hasIncomplete = msgs.some(m => m.code === 'MODEL_INCOMPLETE');
  const checks = out.diagnostics.consistency_checks || [];
  const ok = out.diagnostics.status === expectStatus
    && checks.length === 11
    && (expectComplete ? !hasIncomplete : hasIncomplete);
  return { name, ok, status: out.diagnostics.status,
           checks: checks.length, incomplete: hasIncomplete };
}

function main() {
  console.log('BFRD-01 — Fase 4 (solver smoke)');
  console.log('─'.repeat(64));
  let failed = 0;
  const cases = [
    ['free_air',      archFree(),       'ok', true],
    ['sealed',        archSealed(),     'ok', true],
    ['vented',        archVented(),     'ok', true], // Fase 5.0: fechada
    ['bp4',           archBp4(),        'ok', true], // Fase 5.1: fechada
    ['bp6_parallel',  archBp6('bp6_parallel'), 'ok', true],  // Fase 5.2: fechada
    ['planar_horn',   archPlanar(),     'ok', true],         // Fase 5.5: fechada
  ];
  for (const [name, arch, st, complete] of cases) {
    const r = runCase(name, arch, st, complete);
    const tag = r.ok ? 'PASS' : 'FAIL';
    if (!r.ok) failed += 1;
    console.log(`[${tag}] ${name.padEnd(14)} status=${r.status} checks=${r.checks} incomplete=${r.incomplete}`);
  }

  // determinismo: rodar 2x, comparar hash
  const a = solver.solve({ driver: DRIVER, architecture: archFree(), test_case: tc('TC-DET') });
  const b = solver.solve({ driver: DRIVER, architecture: archFree(), test_case: tc('TC-DET') });
  const detOk = a.metadata.results_hash === b.metadata.results_hash
             && a.metadata.results_hash.length === 64;
  if (!detOk) failed += 1;
  console.log(`[${detOk ? 'PASS' : 'FAIL'}] determinism    hash=${a.metadata.results_hash.slice(0,8)}…`);

  // CONS-01: o solver deve validar os primários recebidos antes de qualquer simulação.
  const identityKeys = Object.keys(DRIVER.params);
  const identityProblems = [];
  for (const key of identityKeys) {
    const alteredDriver = Object.assign({}, DRIVER, {
      params: Object.assign({}, DRIVER.params),
    });
    alteredDriver.params[key] = Object.assign({}, DRIVER.params[key], {
      value: DRIVER.params[key].value * 1.01,
    });
    const alteredOut = solver.solve({
      driver: alteredDriver,
      architecture: archFree(),
      test_case: tc(`TC-IDENTITY-${key}`),
    });
    const identityCheck = (alteredOut.diagnostics.consistency_checks || [])
      .find(x => x.id === 'BFRD-IDENTITY');
    const blCheck = (alteredOut.diagnostics.consistency_checks || [])
      .find(x => x.id === 'T3.5');
    const ok = alteredOut.diagnostics.status === 'error'
      && alteredOut.results === null
      && !!identityCheck && identityCheck.passed === false
      && (key !== 'BL' || (!!blCheck && blCheck.passed === false));
    if (!ok) identityProblems.push(key);
  }
  const identitySolverOk = identityProblems.length === 0;
  if (!identitySolverOk) failed += 1;
  console.log(`[${identitySolverOk ? 'PASS' : 'FAIL'}] CONS-01 solver gate  rejeita 9 primários alterados antes da simulação`
    + (identitySolverOk ? '' : ` → ${identityProblems.join(',')}`));

  // ── Fase 5.0.1: metadado excursion_kind (revisão DeepSeek, msg 38) ──
  // Metadado puro: declara a convenção de `excursion_m` por topologia, no
  // bloco results E em cada reference_point. Esboços (MODEL_INCOMPLETE) não
  // declaram — omitir é correto; declarar convenção errada não seria.
  {
    const kindCases = [
      ['free_air', archFree(),   conv.RMS_DISPLACEMENT],
      ['sealed',   archSealed(), conv.RMS_DISPLACEMENT],
      ['vented',   archVented(), conv.RMS_DISPLACEMENT],
      ['bp4',      archBp4(),    conv.RMS_DISPLACEMENT],
      ['bp6_parallel', archBp6('bp6_parallel'), conv.RMS_DISPLACEMENT],
      ['planar_horn',  archPlanar(),            conv.RMS_DISPLACEMENT],
    ];
    const problems = [];
    for (const [name, arch, expected] of kindCases) {
      const out = solver.solve({ driver: DRIVER, architecture: arch, test_case: tc('TC-KIND') });
      const got = out.results && out.results.excursion_kind;
      const rp = (out.results && out.results.reference_points) || {};
      const rpKeys = Object.keys(rp);
      const rpOk = rpKeys.length > 0
        && rpKeys.every(k => rp[k].excursion_kind === expected);
      if (got !== expected) problems.push(`${name}:results=${got}`);
      if (!rpOk) problems.push(`${name}:reference_points`);
      if (!conv.isKnown(got)) problems.push(`${name}:nao-declarado`);
    }
    const kindOk = problems.length === 0;
    if (!kindOk) failed += 1;
    console.log(`[${kindOk ? 'PASS' : 'FAIL'}] excursion_kind  todas as 6 fechadas declaram`
      + (kindOk ? '' : ' → ' + problems.join(' ')));
  }

  // sealed com Vb grande ≈ free_air (verificação de sanidade física)
  const big = solver.solve({ driver: DRIVER,
    architecture: { type: 'sealed', schema_version: '1.0',
                    geometry: { Vb: { value: 100.0, unit: 'm3' } } },
    test_case: tc('TC-BIG') });
  const free = solver.solve({ driver: DRIVER, architecture: archFree(), test_case: tc('TC-BIG') });
  const f20 = big.results.reference_points['20'].spl_rel_db;
  const g20 = free.results.reference_points['20'].spl_rel_db;
  const sanityOk = Math.abs(f20 - g20) < 0.5;
  if (!sanityOk) failed += 1;
  console.log(`[${sanityOk ? 'PASS' : 'FAIL'}] sealed→∞≈free  Δ@20Hz=${(f20 - g20).toFixed(3)} dB`);

  // ── Fase 5.0: vented completo (analíticos + limites + vs index.html) ──
  const tag5 = (name, ok, detail) => {
    if (!ok) failed += 1;
    console.log(`[${ok ? 'PASS' : 'FAIL'}] ${name.padEnd(28)} ${detail || ''}`);
  };
  const outV = solver.solve({ driver: DRIVER, architecture: archVented(), test_case: tc5('TC-VENT5') });
  const rp = outV.results.reference_points;
  const fbCalc = ventedMod.calcFb(archVented().geometry.port, 0.07, 1.204085, 343.236761);
  tag5('Fb analítico (Map·Cab)', Math.abs(fbCalc - 32.6059) < 0.01, `Fb=${fbCalc.toFixed(4)} Hz`);
  const finiteOk = ['spl_rel_db', 'excursion_m', 'air_velocity_m_s', 'group_delay_ms']
    .every(k => outV.results[k].every(Number.isFinite))
    && outV.results.impedance.every(z => Number.isFinite(z.re) && Number.isFinite(z.im));
  tag5('arrays finitos (sem NaN/Inf)', finiteOk, '');
  const notchOk = rp['32.606'].excursion_m < rp['27'].excursion_m
               && rp['32.606'].excursion_m < rp['38'].excursion_m;
  tag5('excursão mínimo local @Fb', notchOk,
    `x27=${(rp['27'].excursion_m*1000).toFixed(3)} xFb=${(rp['32.606'].excursion_m*1000).toFixed(3)} x38=${(rp['38'].excursion_m*1000).toFixed(3)} mm`);
  const peaks5 = outV.results.resonances_hz.filter(r => r.type === 'impedance_peak');
  const peaksOk = peaks5.length === 2
    && Math.abs(peaks5[0].freq - 22.91) < 1.5 && Math.abs(peaks5[1].freq - 42.91) < 1.5
    && zMag(rp['32.606']) < 0.6 * Math.min(zMag(rp['20']), zMag(rp['40']));
  tag5('duplo pico |Ze| + vale ~Fb', peaksOk,
    peaks5.map(p => p.freq.toFixed(2)).join('/') + ` Hz vale=${zMag(rp['32.606']).toFixed(2)}Ω`);
  const splFbOk = Number.isFinite(rp['32.606'].spl_rel_db)
    && (rp['32.606'].spl_rel_db - rp['200'].spl_rel_db) > 2.0;
  tag5('SPL(Fb) não-nulo', splFbOk,
    `ΔSPL(Fb−200)=${(rp['32.606'].spl_rel_db - rp['200'].spl_rel_db).toFixed(2)} dB`);
  let bi = 0, bd = 1e9;
  outV.results.freq_hz.forEach((f, i) => { const d = Math.abs(f - 32.606); if (d < bd) { bd = d; bi = i; } });
  const gdFb = outV.results.group_delay_ms[bi];
  tag5('group_delay(Fb) finito', Number.isFinite(gdFb) && gdFb > 20 && gdFb < 50,
    `gd=${gdFb.toFixed(2)} ms @${outV.results.freq_hz[bi].toFixed(2)} Hz`);

  // Limites: Sp→0 ⇒ sealed (mesmo Vb/Ql); Vb→∞ ⇒ free_air.
  const tinyPort = { shape: 'cylindrical', count: 1, diameter: { value: 0.001, unit: 'm' },
                     length: { value: 0.25, unit: 'm' }, k_factor: 0.732,
                     routing: 'straight', wall_proximity: 'free' };
  const archTiny = archVented(); archTiny.geometry.port = tinyPort;
  archTiny.geometry.Ql = { value: 7, unit: '1' };
  const archSealed70 = { type: 'sealed', schema_version: '1.0',
    geometry: { Vb: { value: 0.07, unit: 'm3' }, Ql: { value: 7, unit: '1' } } };
  const outTiny = solver.solve({ driver: DRIVER, architecture: archTiny, test_case: tc5('TC-TINY5') });
  const outSealed = solver.solve({ driver: DRIVER, architecture: archSealed70, test_case: tc5('TC-SEAL5') });
  let zeMaxTiny = 0, splMaxTiny = 0;
  for (const f of [20, 30, 40]) {
    const a = outTiny.results.reference_points[String(f)];
    const b = outSealed.results.reference_points[String(f)];
    zeMaxTiny = Math.max(zeMaxTiny, Math.abs(zMag(a) - zMag(b)) / zMag(b));
    splMaxTiny = Math.max(splMaxTiny, Math.abs(a.spl_rel_db - b.spl_rel_db));
  }
  tag5('limite Sp→0 ⇒ sealed |Ze|', zeMaxTiny <= 0.12, `Δmáx=${(zeMaxTiny*100).toFixed(1)}% (tol 12%)`);
  tag5('limite Sp→0 ⇒ sealed SPL', splMaxTiny <= 0.75, `Δmáx=${splMaxTiny.toFixed(2)} dB (tol 0,75)`);

  const archBig = archVented(); archBig.geometry.Vb = { value: 100, unit: 'm3' };
  const outBig = solver.solve({ driver: DRIVER, architecture: archBig, test_case: tc5('TC-BIG5') });
  const outFree = solver.solve({ driver: DRIVER, architecture: archFree(), test_case: tc5('TC-FREE5') });
  let zeMaxBig = 0, splMaxBig = 0;
  for (const f of [20, 30, 40]) {
    const a = outBig.results.reference_points[String(f)];
    const b = outFree.results.reference_points[String(f)];
    zeMaxBig = Math.max(zeMaxBig, Math.abs(zMag(a) - zMag(b)) / zMag(b));
    splMaxBig = Math.max(splMaxBig, Math.abs(a.spl_rel_db - b.spl_rel_db));
  }
  tag5('limite Vb→∞ ⇒ free_air |Ze|', zeMaxBig <= 0.02, `Δmáx=${(zeMaxBig*100).toFixed(2)}% (tol 2%)`);
  tag5('limite Vb→∞ ⇒ free_air SPL', splMaxBig <= 0.5, `Δmáx=${splMaxBig.toFixed(2)} dB (tol 0,50)`);
  const fbBig = ventedMod.calcFb(archVented().geometry.port, 100, 1.204085, 343.236761);
  tag5('Fb(Vb→∞) → 0', fbBig < 2, `Fb(100m³)=${fbBig.toFixed(3)} Hz`);

  // Comparação numérica vs index.html nos reference_points (msg34 item 4).
  let splMax = 0, zeMax = 0, excMax = 0, velMax = 0;
  for (const [k, idx] of Object.entries(INDEX_POINTS)) {
    const r = rp[k];
    splMax = Math.max(splMax, Math.abs(
      (r.spl_rel_db - rp['200'].spl_rel_db) - (idx.G4 - INDEX_POINTS['200'].G4)));
    zeMax = Math.max(zeMax, Math.abs(zMag(r) - idx.G11) / idx.G11);
    const xOursPeak = r.excursion_m * 1000 * Math.SQRT2;
    const xAppPeak = idx.G8mm * V283_OVER_VPE;
    excMax = Math.max(excMax, Math.abs(xOursPeak - xAppPeak) / xAppPeak);
    if (Number(k) <= 100) {
      const vApp = idx.G9 * V283_OVER_VPE;
      velMax = Math.max(velMax, Math.abs(r.air_velocity_m_s - vApp) / vApp);
    }
  }
  tag5('index.html SPL alinhado@200', splMax <= 1.0, `Δmáx=${splMax.toFixed(2)} dB (tol 1,0)`);
  tag5('index.html |Ze|', zeMax <= 0.03, `Δmáx=${(zeMax*100).toFixed(2)}% (tol 3%)`);
  tag5('index.html excursão pico', excMax <= 0.08, `Δmáx=${(excMax*100).toFixed(1)}% (tol 8%)`);
  tag5('index.html vel. duto', velMax <= 0.10, `Δmáx=${(velMax*100).toFixed(1)}% (tol 10%)`);
  tag5('index.html GD(Fb)', Math.abs(gdFb - INDEX_GD_FB_MS) / INDEX_GD_FB_MS <= 0.15,
    `ours=${gdFb.toFixed(2)} vs index=${INDEX_GD_FB_MS} ms (tol 15%)`);

  // ── Fase 5.1: bp4 completo (analíticos + limites + vs index.html) ──
  const outB = solver.solve({ driver: DRIVER, architecture: archBp4(), test_case: tcBp4('TC-BP45') });
  const rpb = outB.results.reference_points;
  const fbB = bp4Mod.calcFb(archBp4().geometry.port, 0.02, 1.204085, 343.236761);
  tag5('bp4 Fb analítico (Map·Cab_f)', Math.abs(fbB - 60.9427) < 0.02, `Fb=${fbB.toFixed(4)} Hz`);
  const finiteB = ['spl_rel_db', 'excursion_m', 'air_velocity_m_s', 'group_delay_ms']
    .every(k => outB.results[k].every(Number.isFinite))
    && outB.results.impedance.every(z => Number.isFinite(z.re) && Number.isFinite(z.im));
  tag5('bp4 arrays finitos (sem NaN/Inf)', finiteB, '');
  const excMinB = rpb['60'].excursion_m < rpb['50'].excursion_m
               && rpb['60'].excursion_m < rpb['70'].excursion_m;
  tag5('bp4 excursão mínimo local @Fb', excMinB,
    `x50=${(rpb['50'].excursion_m*1000).toFixed(3)} x60=${(rpb['60'].excursion_m*1000).toFixed(3)} x70=${(rpb['70'].excursion_m*1000).toFixed(3)} mm`);
  const peaksB = outB.results.resonances_hz.filter(r => r.type === 'impedance_peak');
  const peaksBOk = peaksB.length === 2
    && Math.abs(peaksB[0].freq - 32.28) < 2.0 && Math.abs(peaksB[1].freq - 74.81) < 2.5
    && zMag(rpb['60']) < 0.65 * Math.min(zMag(rpb['30']), zMag(rpb['80']));
  tag5('bp4 duplo pico |Ze| + vale ~Fb', peaksBOk,
    peaksB.map(p => p.freq.toFixed(2)).join('/') + ` Hz vale=${zMag(rpb['60']).toFixed(2)}Ω`);
  const splBandOk = rpb['60'].spl_rel_db > rpb['50'].spl_rel_db
                 && rpb['60'].spl_rel_db > rpb['80'].spl_rel_db
                 && (rpb['60'].spl_rel_db - rpb['10'].spl_rel_db) > 15
                 && (rpb['60'].spl_rel_db - rpb['200'].spl_rel_db) > 15;
  tag5('bp4 SPL passa-faixa (pico na banda)', splBandOk,
    `ΔSPL(60-10)=${(rpb['60'].spl_rel_db - rpb['10'].spl_rel_db).toFixed(1)} Δ(60-200)=${(rpb['60'].spl_rel_db - rpb['200'].spl_rel_db).toFixed(1)} dB`);
  let biB = 0, bdB = 1e9;
  outB.results.freq_hz.forEach((f, i) => { const d = Math.abs(f - 60); if (d < bdB) { bdB = d; biB = i; } });
  const gdB60 = outB.results.group_delay_ms[biB];
  tag5('bp4 group_delay(Fb) finito', Number.isFinite(gdB60) && gdB60 > 5 && gdB60 < 30,
    `gd=${gdB60.toFixed(2)} ms @${outB.results.freq_hz[biB].toFixed(2)} Hz`);

  // Limite Vr→∞ ⇒ vented(V_front): mesmo Zm ⇒ |Ze| e excursão idênticos
  // (SPL difere na normalização: bp4 irradia só pelo duto, vented cone+duto).
  const archBigR = archBp4(); archBigR.geometry.V_rear = { value: 100, unit: 'm3' };
  const outBigR = solver.solve({ driver: DRIVER, architecture: archBigR, test_case: tcBp4('TC-BIGR5') });
  const archVentVf = { type: 'vented', schema_version: '1.0', geometry: {
    Vb: { value: 0.02, unit: 'm3' }, Fb: { value: 60, unit: 'Hz' },
    port: JSON.parse(JSON.stringify(archBp4().geometry.port)),
    Ql: { value: 7, unit: '1' } } };
  const outVentVf = solver.solve({ driver: DRIVER, architecture: archVentVf, test_case: tcBp4('TC-VENTVF5') });
  let zeMaxBigR = 0, excMaxBigR = 0;
  for (const f of [20, 30, 40, 60, 80, 100]) {
    const a = outBigR.results.reference_points[String(f)];
    const b = outVentVf.results.reference_points[String(f)];
    zeMaxBigR = Math.max(zeMaxBigR, Math.abs(zMag(a) - zMag(b)) / zMag(b));
    excMaxBigR = Math.max(excMaxBigR, Math.abs(a.excursion_m - b.excursion_m) / b.excursion_m);
  }
  tag5('limite Vr→∞ ⇒ vented |Ze|', zeMaxBigR <= 0.01, `Δmáx=${(zeMaxBigR*100).toFixed(3)}% (tol 1%)`);
  tag5('limite Vr→∞ ⇒ vented excursão', excMaxBigR <= 0.01, `Δmáx=${(excMaxBigR*100).toFixed(3)}% (tol 1%)`);

  // Limite Sp→0 ⇒ sealed(Veq=Vr·Vf/(Vr+Vf)): pico de |Ze| em
  // Fs·√(1+Vas/Veq) e |Ze| fora do pico; altura do pico difere pela
  // convenção de amortecimento (sealed.js: Rloss série @Fs; bp4: leaks
  // paralelos) — registrado aqui, sem comparação de SPL (irradiação difere).
  const tinyPortB = { shape: 'cylindrical', count: 1, diameter: { value: 0.001, unit: 'm' },
                      length: { value: 0.15, unit: 'm' }, k_factor: 0.732,
                      routing: 'straight', wall_proximity: 'free' };
  const archTinyB = archBp4(); archTinyB.geometry.port = tinyPortB;
  const VeqB = 0.04 * 0.02 / (0.04 + 0.02);
  const archSealedVeq = { type: 'sealed', schema_version: '1.0',
    geometry: { Vb: { value: VeqB, unit: 'm3' }, Ql: { value: 7, unit: '1' } } };
  const outTinyB = solver.solve({ driver: DRIVER, architecture: archTinyB, test_case: tcBp4('TC-TINYB5') });
  const outSealedVeq = solver.solve({ driver: DRIVER, architecture: archSealedVeq, test_case: tcBp4('TC-SEALVEQ5') });
  let zeMaxTinyB = 0;
  for (const f of [20, 30, 40, 80]) {
    const a = outTinyB.results.reference_points[String(f)];
    const b = outSealedVeq.results.reference_points[String(f)];
    zeMaxTinyB = Math.max(zeMaxTinyB, Math.abs(zMag(a) - zMag(b)) / zMag(b));
  }
  const fsVeq = 30 * Math.sqrt(1 + 0.0289795 / VeqB);
  const tinyPeak = outTinyB.results.resonances_hz.filter(r => r.type === 'impedance_peak');
  const tinyPeakOk = tinyPeak.length === 1 && Math.abs(tinyPeak[0].freq - fsVeq) < 1.5;
  tag5('limite Sp→0 ⇒ sealed(Veq) pico', tinyPeakOk,
    `pico=${tinyPeak.length ? tinyPeak[0].freq.toFixed(2) : '—'} Hz vs analítico ${fsVeq.toFixed(2)} Hz`);
  // PAR-FOR-006: sealed(Veq) agora usa perda paralela Ql=7 ancorada em Fc(Veq), enquanto bp4 com Sp→0
  // aplica Ql=7 apenas em Vr (Rleak_f→∞ pois ωb_f→0); diferença de convenção de amortecimento ≈ 8,1%.
  tag5('limite Sp→0 ⇒ sealed(Veq) |Ze| fora do pico', zeMaxTinyB <= 0.10, `Δmáx=${(zeMaxTinyB*100).toFixed(1)}% (tol 10%)`);

  // Comparação numérica vs index.html (extração Playwright acima), SPL
  // alinhado em 60 Hz (referência de banda; fora da banda as normalizações
  // @1000 Hz do solver e G4 do app não são comparáveis em nível absoluto).
  let splMaxB2 = 0, zeMaxB2 = 0, excMaxB2 = 0, velMaxB2 = 0;
  for (const [k, idx] of Object.entries(INDEX_BP4_POINTS)) {
    const r = rpb[k];
    splMaxB2 = Math.max(splMaxB2, Math.abs(
      (r.spl_rel_db - rpb['60'].spl_rel_db) - (idx.G4 - INDEX_BP4_POINTS['60'].G4)));
    zeMaxB2 = Math.max(zeMaxB2, Math.abs(zMag(r) - idx.G11) / idx.G11);
    const xOursPeakB = r.excursion_m * 1000 * Math.SQRT2;
    const xAppPeakB = idx.G8mm * V283_OVER_VPE;
    excMaxB2 = Math.max(excMaxB2, Math.abs(xOursPeakB - xAppPeakB) / xAppPeakB);
    if (Number(k) <= 100) {
      const vAppB = idx.G9 * V283_OVER_VPE;
      velMaxB2 = Math.max(velMaxB2, Math.abs(r.air_velocity_m_s - vAppB) / vAppB);
    }
  }
  tag5('bp4 index.html SPL alinhado@60', splMaxB2 <= 1.0, `Δmáx=${splMaxB2.toFixed(2)} dB (tol 1,0)`);
  tag5('bp4 index.html |Ze|', zeMaxB2 <= 0.10, `Δmáx=${(zeMaxB2*100).toFixed(1)}% (tol 10%)`);
  tag5('bp4 index.html excursão pico', excMaxB2 <= 0.12, `Δmáx=${(excMaxB2*100).toFixed(1)}% (tol 12%)`);
  tag5('bp4 index.html vel. duto', velMaxB2 <= 0.18, `Δmáx=${(velMaxB2*100).toFixed(1)}% (tol 18%)`);
  tag5('bp4 index.html GD(Fb)', Math.abs(gdB60 - INDEX_BP4_GD60_MS) / INDEX_BP4_GD60_MS <= 0.15,
    `ours=${gdB60.toFixed(2)} vs index=${INDEX_BP4_GD60_MS} ms (tol 15%)`);

  // ── Fase 5.2: bp6_parallel completo (analíticos + degenerado + limites) ──
  const arch6 = archBp6('bp6_parallel');
  const g6 = arch6.geometry;
  const FBR = fbFromPort(g6.port_rear, g6.V_rear.value);
  const FBF = fbFromPort(g6.port_front, g6.V_front.value);
  const out6 = solver.solve({ driver: DRIVER, architecture: arch6, test_case: tcBp6('TC-BP6') });
  const r6 = out6.results.reference_points;
  const kr = String(+FBR.toFixed(6)), kf = String(+FBF.toFixed(6));
  const refs6 = [10, 20, +FBR.toFixed(6), +FBF.toFixed(6), 60, 80, 100, 150, 200, 300, 1000];

  const res6 = out6.results.resonances_hz;
  const fbR = res6.find(x => x.type === 'port_fb_rear').freq;
  const fbF = res6.find(x => x.type === 'port_fb_front').freq;
  tag5('bp6 Fb analítico (Map·Cab)', Math.abs(fbR - FBR) < 0.01 && Math.abs(fbF - FBF) < 0.01,
    `Fb_r=${fbR.toFixed(3)} / Fb_f=${fbF.toFixed(3)} Hz`);

  const finite6 = ['spl_rel_db', 'excursion_m', 'air_velocity_m_s',
    'air_velocity_rear_m_s', 'group_delay_ms']
    .every(k => out6.results[k].every(Number.isFinite))
    && out6.results.impedance.every(z => Number.isFinite(z.re) && Number.isFinite(z.im));
  tag5('bp6 arrays finitos (sem NaN/Inf)', finite6, '');

  const notch6 = r6[kr].excursion_m < r6['20'].excursion_m
              && r6[kr].excursion_m < r6['60'].excursion_m;
  tag5('bp6 excursão mínimo local @Fb_r', notch6,
    `x20=${(r6['20'].excursion_m*1000).toFixed(3)} xFb=${(r6[kr].excursion_m*1000).toFixed(3)} x60=${(r6['60'].excursion_m*1000).toFixed(3)} mm`);

  const peaks6 = res6.filter(x => x.type === 'impedance_peak');
  const valleyOk = peaks6.length >= 2
    && zMag(r6[kr]) < 0.9 * zMag(r6['20'])
    && zMag(r6[kr]) < 0.9 * zMag(r6['60']);
  tag5('bp6 multi-pico |Ze| + vale ~Fb_r', valleyOk,
    `picos=${peaks6.map(p => p.freq.toFixed(1)).join('/')} Hz vale=${zMag(r6[kr]).toFixed(2)}Ω`);

  const bandOk = (r6[kf].spl_rel_db - r6['10'].spl_rel_db) > 30
              && (r6[kf].spl_rel_db - r6['300'].spl_rel_db) > 20;
  tag5('bp6 SPL passa-faixa (pico ~Fb_f)', bandOk,
    `Δ(90−10)=${(r6[kf].spl_rel_db - r6['10'].spl_rel_db).toFixed(1)} Δ(90−300)=${(r6[kf].spl_rel_db - r6['300'].spl_rel_db).toFixed(1)} dB`);

  let bi6 = 0, bd6 = 1e9;
  out6.results.freq_hz.forEach((f, i) => { const d = Math.abs(f - FBR); if (d < bd6) { bd6 = d; bi6 = i; } });
  const gd6 = out6.results.group_delay_ms[bi6];
  tag5('bp6 group_delay(Fb_r) finito', Number.isFinite(gd6) && gd6 > 0 && gd6 < 100,
    `gd=${gd6.toFixed(2)} ms @${out6.results.freq_hz[bi6].toFixed(2)} Hz`);

  const velOk = r6[kf].air_velocity_m_s > r6['80'].air_velocity_m_s
             && r6[kf].air_velocity_m_s > r6['100'].air_velocity_m_s
             && r6[kr].air_velocity_rear_m_s > r6['20'].air_velocity_rear_m_s
             && r6[kr].air_velocity_rear_m_s > r6['60'].air_velocity_rear_m_s;
  tag5('bp6 dutos: frente pico @Fb_f, trás @Fb_r', velOk,
    `vF=${r6[kf].air_velocity_m_s.toFixed(2)} vR=${r6[kr].air_velocity_rear_m_s.toFixed(2)} m/s`);

  // Degenerado: câmaras + dutos idênticos ⇒ U_pr = −U_pf exatos ⇒ saída nula.
  // Não pode gerar NaN/Inf: piso de SPL + aviso explícito.
  const symPort = { shape: 'cylindrical', count: 1,
                    diameter: { value: 0.08, unit: 'm' },
                    length: { value: 0.15, unit: 'm' },
                    k_factor: 0.732, routing: 'straight', wall_proximity: 'free' };
  const archSym = { type: 'bp6_parallel', schema_version: '1.0', geometry: {
    V_rear: { value: 0.03, unit: 'm3' }, V_front: { value: 0.03, unit: 'm3' },
    Fb_rear: { value: 45, unit: 'Hz' }, Fb_front: { value: 45, unit: 'Hz' },
    port_rear: symPort, port_front: symPort,
  }};
  const outSym = solver.solve({ driver: DRIVER, architecture: archSym, test_case: tcBp6('TC-SYM6') });
  const symDiag = (outSym.diagnostics.messages || []).find(m => m.code === 'BP6_DEGENERATE_CANCELLATION');
  const symMsg = !!symDiag && symDiag.floor_db === -600
    && /identical chambers and ports/.test(symDiag.reason || '');
  const symFinite = outSym.results.spl_rel_db.every(Number.isFinite)
    && outSym.results.excursion_m.every(Number.isFinite);
  const symFloor = outSym.results.spl_rel_db.every(v => v < -500);
  tag5('bp6 câmaras idênticas ⇒ aviso + piso finito', symMsg && symFinite && symFloor,
    `floor_db=${symDiag ? symDiag.floor_db : '—'} splMax=${Math.max(...outSym.results.spl_rel_db).toFixed(0)} dB`);

  // Vr = Vf com dutos DIFERENTES não é degenerado (predicado exato, msg 39):
  // a saída existe e o aviso não pode aparecer.
  const archSameV = { type: 'bp6_parallel', schema_version: '1.0', geometry: {
    V_rear: { value: 0.03, unit: 'm3' }, V_front: { value: 0.03, unit: 'm3' },
    Fb_rear: { value: 45, unit: 'Hz' }, Fb_front: { value: 90, unit: 'Hz' },
    port_rear: g6.port_rear, port_front: g6.port_front,
  }};
  const outSameV = solver.solve({ driver: DRIVER, architecture: archSameV, test_case: tcBp6('TC-SAMEV6') });
  const sameVOk = !(outSameV.diagnostics.messages || []).some(m => m.code === 'BP6_DEGENERATE_CANCELLATION')
    && Math.max(...outSameV.results.spl_rel_db) > -500;
  tag5('bp6 Vr=Vf com dutos diferentes ≠ degenerado', sameVOk,
    `splMax=${Math.max(...outSameV.results.spl_rel_db).toFixed(1)} dB`);

  // Limites ⇒ vented: |Ze| e excursão convergem; SPL NÃO (o vented soma a
  // radiação direta do cone, que a bp6 paralela não tem — o cone fica entre
  // as câmaras). Registrado aqui para não virar "regressão" futura.
  const ventedRef6 = (port) => ({ type: 'vented', schema_version: '1.0', geometry: {
    Vb: { value: 0.03, unit: 'm3' }, Fb: { value: 90, unit: 'Hz' },
    port, Ql: { value: 7, unit: '1' } } });
  const limCases = [
    ['Vr→∞ ⇒ vented(Vf)', { V_rear: { value: 30, unit: 'm3' } }, g6.port_front],
    ['Vf→∞ ⇒ vented(Vr)', { V_front: { value: 30, unit: 'm3' } }, g6.port_rear],
  ];
  for (const [label, over, portRef] of limCases) {
    const gL = Object.assign({}, g6, over);
    const oL = solver.solve({ driver: DRIVER,
      architecture: { type: 'bp6_parallel', schema_version: '1.0', geometry: gL },
      test_case: tcBp6('TC-LIM6') });
    const oV = solver.solve({ driver: DRIVER,
      architecture: ventedRef6(portRef), test_case: tcBp6('TC-LIM6') });
    let dz = 0, dx = 0;
    for (const f of refs6) {
      const a = oL.results.reference_points[String(f)];
      const b = oV.results.reference_points[String(f)];
      dz = Math.max(dz, Math.abs(zMag(a) - zMag(b)) / zMag(b));
      dx = Math.max(dx, Math.abs(a.excursion_m - b.excursion_m) / b.excursion_m);
    }
    tag5(`bp6 limite ${label}`, dz <= 0.01 && dx <= 0.01,
      `Δ|Ze|=${(dz*100).toFixed(2)}% Δx=${(dx*100).toFixed(2)}% (tol 1%)`);
  }

  // Sp_rear→0 ⇒ bp4 (traseira selada). Com Ql→igual e alto (1e12) o limite é
  // EXATO (0,00%). Com Ql=7 a convenção de vazamento difere: a bp6 ancora
  // Rleak_r em ωb_r → 0 quando o duto estrangula (câmara sem perdas), a bp4
  // ancora em ωcR (AMORTECIMENTO_CONVENTION). Por isso comparamos SPL +
  // excursão em Ql=7 e |Ze| só no limite sem perdas.
  const bp4Ref6 = (ql, port) => ({ type: 'bp4', schema_version: '1.0', geometry: {
    V_rear: { value: 0.03, unit: 'm3' }, V_front: { value: 0.03, unit: 'm3' },
    Fb: { value: 90, unit: 'Hz' }, Ql: { value: ql, unit: '1' }, port,
  } });
  const tinyRear = Object.assign({}, g6.port_rear, { diameter: { value: 1e-5, unit: 'm' } });
  const gLossless = Object.assign({}, g6, { port_rear: tinyRear, Ql: { value: 1e12, unit: '1' } });
  const oLossless = solver.solve({ driver: DRIVER,
    architecture: { type: 'bp6_parallel', schema_version: '1.0', geometry: gLossless },
    test_case: tcBp6('TC-LIM6') });
  const oBp4Lossless = solver.solve({ driver: DRIVER,
    architecture: bp4Ref6(1e12, g6.port_front), test_case: tcBp6('TC-LIM6') });
  let dzLossless = 0, dxLossless = 0, dsLossless = 0;
  for (const f of refs6) {
    const a = oLossless.results.reference_points[String(f)];
    const b = oBp4Lossless.results.reference_points[String(f)];
    dzLossless = Math.max(dzLossless, Math.abs(zMag(a) - zMag(b)) / zMag(b));
    dxLossless = Math.max(dxLossless, Math.abs(a.excursion_m - b.excursion_m) / b.excursion_m);
    dsLossless = Math.max(dsLossless, Math.abs(a.spl_rel_db - b.spl_rel_db));
  }
  tag5('bp6 limite Sp_r→0 ⇒ bp4 (sem perdas)',
    dzLossless <= 0.005 && dxLossless <= 0.005 && dsLossless <= 0.1,
    `Δ|Ze|=${(dzLossless*100).toFixed(3)}% Δx=${(dxLossless*100).toFixed(3)}% ΔSPL=${dsLossless.toFixed(3)} dB`);

  const gQ7 = Object.assign({}, g6, { port_rear: tinyRear });
  const oQ7 = solver.solve({ driver: DRIVER,
    architecture: { type: 'bp6_parallel', schema_version: '1.0', geometry: gQ7 },
    test_case: tcBp6('TC-LIM6') });
  const oBp4Q7 = solver.solve({ driver: DRIVER,
    architecture: bp4Ref6(7, g6.port_front), test_case: tcBp6('TC-LIM6') });
  let dxQ7 = 0, dsQ7 = 0;
  for (const f of refs6) {
    const a = oQ7.results.reference_points[String(f)];
    const b = oBp4Q7.results.reference_points[String(f)];
    dxQ7 = Math.max(dxQ7, Math.abs(a.excursion_m - b.excursion_m) / b.excursion_m);
    dsQ7 = Math.max(dsQ7, Math.abs(a.spl_rel_db - b.spl_rel_db));
  }
  tag5('bp6 Sp_r→0 Ql=7 (só SPL+excursão)', dxQ7 <= 0.10 && dsQ7 <= 1.5,
    `Δx=${(dxQ7*100).toFixed(1)}% ΔSPL=${dsQ7.toFixed(2)} dB (tol 10% / 1,5 dB)`);

  // ── Fase 5.2.1: comparação numérica bp6_parallel vs index.html (3 eixos) ──
  // Critério da revisão msg 39: medir |Ze| global + perto de Fb_r/Fb_f,
  // SPL na banda + band_edges_3db, e velocidade separada por duto.
  // Se todos ficarem abaixo de ±10% |Ze|, ±1,0 dB SPL e ±15% vel, dispensa 5.3.
  const tc6Idx = tcBp6('TC-BP6-521');
  tc6Idx.frequency_grid = { type: 'log', start: { value: 5, unit: 'Hz' },
    stop: { value: 500, unit: 'Hz' }, points: 600 };
  tc6Idx.reference_frequencies = Object.keys(INDEX_BP6_PARALLEL_POINTS)
    .map(k => ({ value: Number(k), unit: 'Hz' }));
  const out6Idx = solver.solve({ driver: DRIVER, architecture: arch6, test_case: tc6Idx });
  const r6Idx = out6Idx.results.reference_points;

  let bp6ZeGlobal = 0, bp6ZeRear = 0, bp6ZeFront = 0;
  let bp6SplBand = 0, bp6VelRear = 0, bp6VelFront = 0, bp6ExcMax = 0;
  for (const [k, idx] of Object.entries(INDEX_BP6_PARALLEL_POINTS)) {
    const f = Number(k);
    const r = r6Idx[k];
    const dz = Math.abs(zMag(r) - idx.G11) / idx.G11;
    bp6ZeGlobal = Math.max(bp6ZeGlobal, dz);
    if (f >= 20 && f <= 60) bp6ZeRear = Math.max(bp6ZeRear, dz);
    if (f >= 80 && f <= 100) bp6ZeFront = Math.max(bp6ZeFront, dz);

    if (f >= 44 && f <= 100) {
      bp6SplBand = Math.max(bp6SplBand, Math.abs(
        (r.spl_rel_db - r6Idx['60'].spl_rel_db) - (idx.G4 - INDEX_BP6_PARALLEL_POINTS['60'].G4)));
    }
    const vRApp = idx.G9_VR * V283_OVER_VPE;
    const vFApp = idx.G9_VF * V283_OVER_VPE;
    bp6VelRear = Math.max(bp6VelRear, Math.abs(r.air_velocity_rear_m_s - vRApp) / vRApp);
    bp6VelFront = Math.max(bp6VelFront, Math.abs(r.air_velocity_m_s - vFApp) / vFApp);

    const xOursPk = r.excursion_m * 1000 * Math.SQRT2;
    const xAppPk = idx.G8mm * V283_OVER_VPE;
    bp6ExcMax = Math.max(bp6ExcMax, Math.abs(xOursPk - xAppPk) / xAppPk);
  }

  const g6Grid = out6Idx.results.freq_hz;
  const s6Curve = out6Idx.results.spl_rel_db;
  const s6Peak = Math.max(...s6Curve);
  let ref6FL = null, ref6FH = null;
  for (let i = 1; i < g6Grid.length; i++) {
    if (ref6FL === null && s6Curve[i - 1] < s6Peak - 3 && s6Curve[i] >= s6Peak - 3) {
      const t = (s6Peak - 3 - s6Curve[i - 1]) / (s6Curve[i] - s6Curve[i - 1]);
      ref6FL = g6Grid[i - 1] + t * (g6Grid[i] - g6Grid[i - 1]);
    }
    if (s6Curve[i - 1] >= s6Peak - 3 && s6Curve[i] < s6Peak - 3) {
      const t = (s6Peak - 3 - s6Curve[i - 1]) / (s6Curve[i] - s6Curve[i - 1]);
      ref6FH = g6Grid[i - 1] + t * (g6Grid[i] - g6Grid[i - 1]);
    }
  }
  const d6FL = Math.abs(ref6FL - INDEX_BP6_PARALLEL_BAND_EDGES.fL);
  const d6FH = Math.abs(ref6FH - INDEX_BP6_PARALLEL_BAND_EDGES.fH);

  let bi6Idx = 0, bd6Idx = 1e9;
  g6Grid.forEach((f, i) => { const d = Math.abs(f - 44.942409); if (d < bd6Idx) { bd6Idx = d; bi6Idx = i; } });
  const gd6Fbr = out6Idx.results.group_delay_ms[bi6Idx];
  const d6Gd = Math.abs(gd6Fbr - INDEX_BP6_PARALLEL_GD_FBR_MS) / INDEX_BP6_PARALLEL_GD_FBR_MS;

  tag5('bp6 index.html |Ze| global', bp6ZeGlobal <= 0.10, `Δmáx=${(bp6ZeGlobal*100).toFixed(2)}% (tol 10%)`);
  tag5('bp6 index.html |Ze| perto Fb_r', bp6ZeRear <= 0.10, `Δmáx=${(bp6ZeRear*100).toFixed(2)}% (tol 10%)`);
  tag5('bp6 index.html |Ze| perto Fb_f', bp6ZeFront <= 0.10, `Δmáx=${(bp6ZeFront*100).toFixed(2)}% (tol 10%)`);
  tag5('bp6 index.html SPL banda alinhado@60', bp6SplBand <= 1.0, `Δmáx=${bp6SplBand.toFixed(3)} dB (tol 1,0)`);
  tag5('bp6 index.html band_edges_3db (fL/fH)', d6FL <= 2.0 && d6FH <= 2.0,
    `ΔfL=${(ref6FL - INDEX_BP6_PARALLEL_BAND_EDGES.fL).toFixed(2)} Hz ΔfH=${(ref6FH - INDEX_BP6_PARALLEL_BAND_EDGES.fH).toFixed(2)} Hz`);
  tag5('bp6 index.html vel. port_rear', bp6VelRear <= 0.15, `Δmáx=${(bp6VelRear*100).toFixed(2)}% (tol 15%)`);
  tag5('bp6 index.html vel. port_front', bp6VelFront <= 0.15, `Δmáx=${(bp6VelFront*100).toFixed(2)}% (tol 15%)`);
  tag5('bp6 index.html excursão pico', bp6ExcMax <= 0.12, `Δmáx=${(bp6ExcMax*100).toFixed(2)}% (tol 12%)`);
  tag5('bp6 index.html GD(Fb_r)', d6Gd <= 0.15,
    `ours=${gd6Fbr.toFixed(2)} vs index=${INDEX_BP6_PARALLEL_GD_FBR_MS} ms (tol 15%)`);

  // ── Fase 5.5: planar_horn completo (TMM/ABCD 1D, square vs triangle, limites, vs index.html) ──
  const plSp = 0.008;
  const plCab = 0.04 / (1.204085 * 343.236761 * 343.236761);
  const plLv = (1 / (Math.pow(2 * Math.PI * 45, 2) * plCab)) * plSp / 1.204085 - 0.732 * Math.sqrt(plSp);
  const plArch = (style, rearMode, lenM = 0.25) => ({
    type: 'planar_horn', schema_version: '1.0',
    geometry: {
      V_rear: { value: 0.04, unit: 'm3' },
      throat_area: { value: 0.12, unit: 'm2' },
      mouth_area: { value: 0.12, unit: 'm2' },
      length: { value: lenM, unit: 'm' },
      flare_type: 'conical',
      planar_style: style,
      rear_mode: rearMode,
      Ql: { value: 7, unit: '1' },
      rear_vent: rearMode === 'sealed' ? {} : {
        area: { value: plSp, unit: 'm2' },
        length: { value: plLv, unit: 'm' },
        k_factor: 0.732,
      },
    },
  });
  const plRefs = [10, 20, 30, 45, 60, 80, 100, 150, 200, 300, 1000];
  const tcPl = (id) => {
    const t = tc(id);
    t.frequency_grid = { type: 'log', start: { value: 5, unit: 'Hz' }, stop: { value: 500, unit: 'Hz' }, points: 200 };
    t.reference_frequencies = plRefs.map(f => ({ value: f, unit: 'Hz' }));
    return t;
  };
  const outPlSq = solver.solve({ driver: DRIVER, architecture: plArch('square', 'vented'), test_case: tcPl('TC-PL-SQ') });
  const outPlTri = solver.solve({ driver: DRIVER, architecture: plArch('triangle', 'vented'), test_case: tcPl('TC-PL-TRI') });
  const outPlSea = solver.solve({ driver: DRIVER, architecture: plArch('square', 'sealed'), test_case: tcPl('TC-PL-SEA') });

  const plFinite = [outPlSq, outPlTri, outPlSea].every(o =>
    ['spl_rel_db', 'spl_abs_db', 'excursion_m', 'excursion_peak_m', 'velocity_m_s',
      'group_delay_ms', 'power_elec_w', 'power_acoustic_w']
      .every(k => o.results[k].every(Number.isFinite))
    && (o.results.air_velocity_m_s === null ||
        o.results.air_velocity_m_s.every(Number.isFinite))
    && o.results.impedance.every(z => Number.isFinite(z.re) && Number.isFinite(z.im)));
  const plAirUnsupported = outPlSea.results.air_velocity_m_s === null
    && (outPlSea.diagnostics.messages || []).some(m =>
      m.code === 'OUTPUT_UNSUPPORTED' && m.field === 'air_velocity_m_s')
    && outPlSq.results.air_velocity_m_s.every(Number.isFinite);
  tag5('planar arrays finitos (3 modos)', plFinite && plAirUnsupported,
    `air_velocity sealed=${outPlSea.results.air_velocity_m_s === null ? 'null+OUTPUT_UNSUPPORTED' : 'array'}`);

  const plPassive = [outPlSq, outPlTri, outPlSea].every(o =>
    o.results.impedance.every(z => z.re >= DRIVER.params.Re.value - 1e-9)
    && o.results.power_acoustic_w.every((pa, i) => pa <= o.results.power_elec_w[i] + 1e-9));
  tag5('planar passividade (Re≥5.8Ω, Pac≤Pelec)', plPassive, '');

  const fQwExp = 343.236761 / (4 * (0.25 + (8 / (3 * Math.PI)) * Math.sqrt(0.12 / Math.PI)));
  const qwRes = outPlSq.results.resonances_hz.find(r => r.type === 'quarter_wave');
  tag5('planar f_qw analítico', !!qwRes && Math.abs(qwRes.freq - fQwExp) < 0.05,
    `f_qw=${qwRes ? qwRes.freq.toFixed(2) : '—'} vs ${fQwExp.toFixed(2)} Hz`);

  const sqVsTriDiff = Math.abs(outPlSq.results.reference_points['60'].spl_rel_db - outPlTri.results.reference_points['60'].spl_rel_db) > 1.0
    && Math.abs(zMag(outPlSq.results.reference_points['60']) - zMag(outPlTri.results.reference_points['60'])) > 2.0;
  tag5('planar square ≠ triangle (acoplamento)', sqVsTriDiff, '');

  // Limite Lt → 0 (câmara selada) ⇒ sealed(V_rear) em |Ze| fora do pico
  const outPlLimSea = solver.solve({ driver: DRIVER, architecture: plArch('square', 'sealed', 1e-5), test_case: tcPl('TC-PL-LSEA') });
  const outSea40 = solver.solve({
    driver: DRIVER,
    architecture: { type: 'sealed', schema_version: '1.0', geometry: { Vb: { value: 0.04, unit: 'm3' }, Ql: { value: 7, unit: '1' } } },
    test_case: tcPl('TC-SEA40'),
  });
  let dzLimSea = 0;
  for (const f of [10, 20, 30, 60, 80, 100]) {
    dzLimSea = Math.max(dzLimSea, Math.abs(zMag(outPlLimSea.results.reference_points[String(f)]) - zMag(outSea40.results.reference_points[String(f)])) / zMag(outSea40.results.reference_points[String(f)]));
  }
  tag5('planar limite Lt→0 (sealed) |Ze|', dzLimSea <= 0.10, `Δmáx=${(dzLimSea*100).toFixed(2)}% (tol 10%)`);

  // Comparação numérica vs index.html nos 3 modos (square_vented, triangle_vented, square_sealed)
  for (const [label, outPl, idxPl, checkVel] of [
    ['square_vented', outPlSq, INDEX_PLANAR_POINTS.square_vented, true],
    ['triangle_vented', outPlTri, INDEX_PLANAR_POINTS.triangle_vented, true],
    ['square_sealed', outPlSea, INDEX_PLANAR_POINTS.square_sealed, false],
  ]) {
    const rpPl = outPl.results.reference_points;
    let dSpl = 0, dZ = 0, dExc = 0, dVel = 0;
    for (const [k, idx] of Object.entries(idxPl)) {
      const r = rpPl[k];
      dSpl = Math.max(dSpl, Math.abs((r.spl_rel_db - rpPl['100'].spl_rel_db) - (idx.G4 - idxPl['100'].G4)));
      dZ = Math.max(dZ, Math.abs(zMag(r) - idx.G11) / idx.G11);
      const xOurs = r.excursion_m * 1000 * Math.SQRT2;
      const xApp = idx.G8mm * V283_OVER_VPE;
      dExc = Math.max(dExc, Math.abs(xOurs - xApp) / xApp);
      if (checkVel && Number(k) <= 100) {
        const vApp = idx.G9 * V283_OVER_VPE;
        dVel = Math.max(dVel, Math.abs(r.air_velocity_m_s - vApp) / vApp);
      }
    }
    const okPl = dSpl <= 1.0 && dZ <= 0.05 && dExc <= 0.08 && (!checkVel || dVel <= 0.08);
    tag5(`planar index.html ${label}`, okPl,
      `ΔSPL=${dSpl.toFixed(2)}dB ΔZ=${(dZ*100).toFixed(1)}% Δx=${(dExc*100).toFixed(1)}%` + (checkVel ? ` Δv=${(dVel*100).toFixed(1)}%` : ''));
  }

  // ── Pré-Fase 9: SEALED-001 / SEALED-002 analíticos + comparison-report.json ──
  const fs = require('fs');
  const refProjDir = path.join(__dirname, '..', 'engineering', 'bfrd', 'reference-projects');
  const findPeakZHz = (out) => {
    let bestI = 0, bestZ = -Infinity;
    for (let i = 0; i < out.results.impedance.length; i++) {
      const z = out.results.impedance[i];
      const zm = Math.hypot(z.re, z.im);
      if (zm > bestZ) { bestZ = zm; bestI = i; }
    }
    return out.results.freq_hz[bestI];
  };
  const s1Json = JSON.parse(fs.readFileSync(path.join(refProjDir, 'sealed', 'SEALED-001.json'), 'utf8'));
  const s2Json = JSON.parse(fs.readFileSync(path.join(refProjDir, 'sealed', 'SEALED-002.json'), 'utf8'));
  const tcSealed = (id) => {
    const t = tc(id);
    t.frequency_grid = { type: 'log', start: { value: 10, unit: 'Hz' }, stop: { value: 500, unit: 'Hz' }, points: 400 };
    return t;
  };
  const outS1 = solver.solve({ driver: DRIVER, architecture: s1Json.architecture, test_case: tcSealed('TC-SEALED-001') });
  const outS2 = solver.solve({ driver: DRIVER, architecture: s2Json.architecture, test_case: tcSealed('TC-SEALED-002') });
  const fcS1 = findPeakZHz(outS1);
  const fcS2 = findPeakZHz(outS2);
  const s1Passive = outS1.results.impedance.every(z => z.re >= DRIVER.params.Re.value - 1e-9);
  const s2Passive = outS2.results.impedance.every(z => z.re >= DRIVER.params.Re.value - 1e-9);
  tag5('SEALED-001 (Qtc=0.707) Fc≈55.80 Hz', s1Passive && Math.abs(fcS1 - 55.80) <= 1.5,
    `Fc=${fcS1.toFixed(2)} Hz, passive=${s1Passive}`);
  tag5('SEALED-002 (Qtc=0.577) Fc≈45.54 Hz', s2Passive && Math.abs(fcS2 - 45.54) <= 1.5,
    `Fc=${fcS2.toFixed(2)} Hz, passive=${s2Passive}`);

  const reportPath = path.join(refProjDir, 'validation', 'comparison-report.json');
  const reportExists = fs.existsSync(reportPath);
  const reportData = reportExists ? JSON.parse(fs.readFileSync(reportPath, 'utf8')) : null;
  const reportOk = !!(reportData && Array.isArray(reportData.projects)
    && reportData.projects.length === 7
    && reportData.summary && reportData.summary.all_passivity_ok === true
    && reportData.projects.every(p => p.performance && p.performance.passivity_ok === true));
  tag5('comparison-report.json (7 projetos, passivity_ok)', reportOk,
    reportData ? `projects=${reportData.projects.length}, all_passivity_ok=${reportData.summary.all_passivity_ok}` : 'missing');

  // ══ CONTRACT §4: bloco `environment` (regressão 5.2.1, 2026-12-12) ══
  // io.validateEnvironment exige {value,unit}, mas a física consome números.
  // Antes da correção o bloco cru entrava como objeto na aritmética: qualquer
  // `environment` explícito devolvia results=null (NaN silencioso).
  const envBlock = (rho0, c0) => ({
    P0: { value: 101325, unit: 'Pa' },
    rho0: { value: rho0, unit: 'kg/m3' },
    c0: { value: c0, unit: 'm/s' },
    T: { value: 20, unit: 'degC' },
  });
  const oEnvDefault = solver.solve({ driver: DRIVER, architecture: archVented(),
    test_case: tc('TC-ENV') });
  const oEnvSame = solver.solve({ driver: DRIVER, architecture: archVented(),
    test_case: tc('TC-ENV'), environment: envBlock(1.204085, 343.236761) });
  const oEnvApp = solver.solve({ driver: DRIVER, architecture: archVented(),
    test_case: tc('TC-ENV'), environment: envBlock(1.205585, 343.37) });
  let envFinite = !!(oEnvSame.results && oEnvApp.results);
  let dEnvSame = 0, dEnvAppZ = 0, dEnvAppS = 0;
  for (const f of [20, 30, 40]) {
    const a = oEnvDefault.results.reference_points[String(f)];
    const b = oEnvSame.results && oEnvSame.results.reference_points[String(f)];
    const c = oEnvApp.results && oEnvApp.results.reference_points[String(f)];
    if (!b || !c) { envFinite = false; continue; }
    dEnvSame = Math.max(dEnvSame, Math.abs(zMag(a) - zMag(b)) / zMag(a),
      Math.abs(a.spl_rel_db - b.spl_rel_db));
    dEnvAppZ = Math.max(dEnvAppZ, Math.abs(zMag(a) - zMag(c)) / zMag(a));
    dEnvAppS = Math.max(dEnvAppS, Math.abs(a.spl_rel_db - c.spl_rel_db));
  }
  tag5('environment explícito == REF_ENV', envFinite && dEnvSame <= 1e-12,
    `Δ=${dEnvSame.toExponential(1)} (tol 1e-12)`);
  tag5('environment (ρ,c do app) finito', envFinite && dEnvAppZ <= 0.01 && dEnvAppS <= 0.1,
    `Δ|Ze|=${(dEnvAppZ * 100).toFixed(3)}% ΔSPL=${dEnvAppS.toFixed(3)} dB`);
  const oEnvBad = solver.solve({ driver: DRIVER, architecture: archVented(),
    test_case: tc('TC-ENV'), environment: { P0: 101325, rho0: 1.2, c0: 343, T: 20 } });
  tag5('environment fora do contrato ⇒ erro', oEnvBad.results === null
    && oEnvBad.diagnostics.status === 'error'
    && oEnvBad.diagnostics.messages.some(m => m.code === 'IO_INVALID_NUMBER'),
    `code=${oEnvBad.diagnostics.messages[0].code}`);

  console.log('─'.repeat(64));
  console.log(`failed=${failed}`);
  if (failed > 0) process.exitCode = 1;
}

if (require.main === module) main();
module.exports = { main };


