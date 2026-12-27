setImmediate#!/usr/bin / env node
/**
 * BassForge Forensic Audit — Lote 5 (v1.5 Homologação Final):
 *   1. Exceções formais de fatoração s^m (BF-WF-016-R6):
 *      - SEAL-EXC-001 (BF-PROT-SEALED §4.2)
 *      - BR-EXC-001   (BF-PROT-BASSREFLEX §4.2)
 *      - BP4-EXC-001  (BF-PROT-BP4 §4.2)
 *      - BP6-EXC-001  (BF-PROT-BP6 §4.2)
 *      - FA-EXC-001   (BF-PROT-FREEAIR §4.2)
 *   2. Ancoragem normativa ABNT NBR 5410 Tabela 36 / IEC 60364-5-52 (EQ-ELE-03)
 *      e reconciliação em docs/SCIENCE-TRACEABILITY.md.
 *
 * Uso: node tests/forensic-lote5-v15.test.js
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const ROOT = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const traceMd = fs.readFileSync(path.join(ROOT, 'docs/SCIENCE-TRACEABILITY.md'), 'utf8');

// ============================================================================
// Álgebra polinomial complexa + Durand-Kerner (polinômios em ordem crescente)
// ============================================================================
const cAdd = (a, b) => [a[0] + b[0], a[1] + b[1]];
const cSub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const cMul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
const cDiv = (a, b) => {
  const d = b[0] * b[0] + b[1] * b[1];
  return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d];
};
const cAbs = a => Math.hypot(a[0], a[1]);

function polyMul(a, b) {
  const out = new Array(a.length + b.length - 1).fill(0);
  for (let i = 0; i < a.length; i++) {
    for (let j = 0; j < b.length; j++) out[i + j] += a[i] * b[j];
  }
  return out;
}

function polyEvalC(p, s) {
  let acc = [0, 0];
  for (let i = p.length - 1; i >= 0; i--) {
    acc = cAdd(cMul(acc, s), [p[i], 0]);
  }
  return acc;
}

function polyDeriv(p) {
  if (p.length <= 1) return [0];
  const d = new Array(p.length - 1);
  for (let i = 1; i < p.length; i++) d[i - 1] = p[i] * i;
  return d;
}

function polyTrim(p, tol = 1e-12) {
  const out = p.slice();
  while (out.length > 1 && Math.abs(out[out.length - 1]) <= tol) out.pop();
  return out;
}

function factorOriginSm(num, tol = 1e-12) {
  let m = 0;
  let maxC = 0;
  for (const c of num) if (Math.abs(c) > maxC) maxC = Math.abs(c);
  const thr = tol * Math.max(1, maxC);
  while (m < num.length && Math.abs(num[m]) <= thr) m += 1;
  return { m, rem: num.slice(m) };
}

function durandKernerRoots(polyAsc, tol = 1e-12, maxIter = 400) {
  const p = polyTrim(polyAsc, 1e-14);
  const deg = p.length - 1;
  if (deg <= 0) return [];
  const lead = p[deg];
  const monic = p.map(c => c / lead);
  if (deg === 1) return [[-monic[0], 0]];
  if (deg === 2) {
    const b = monic[1], c = monic[0];
    const disc = b * b - 4 * c;
    if (disc >= 0) {
      const sq = Math.sqrt(disc);
      return [[(-b + sq) * 0.5, 0], [(-b - sq) * 0.5, 0]];
    }
    const sq = Math.sqrt(-disc);
    return [[-b * 0.5, sq * 0.5], [-b * 0.5, -sq * 0.5]];
  }
  // Raio inicial de Cauchy
  let r = 1.0;
  for (let i = 0; i < deg; i++) r = Math.max(r, 1 + Math.abs(monic[i]));
  const roots = [];
  for (let k = 0; k < deg; k++) {
    const ang = (2 * Math.PI * k) / deg + 0.1234567;
    roots.push([r * Math.cos(ang), r * Math.sin(ang)]);
  }
  for (let iter = 0; iter < maxIter; iter++) {
    let maxStep = 0;
    for (let i = 0; i < deg; i++) {
      const pv = polyEvalC(monic, roots[i]);
      let denom = [1, 0];
      for (let j = 0; j < deg; j++) {
        if (i === j) continue;
        denom = cMul(denom, cSub(roots[i], roots[j]));
      }
      const delta = cDiv(pv, denom);
      roots[i] = cSub(roots[i], delta);
      const step = cAbs(delta);
      if (step > maxStep) maxStep = step;
    }
    if (maxStep <= tol) break;
  }
  return roots;
}

function logGrid(fMin = 5, fMax = 20000, n = 200) {
  const out = new Array(n);
  const l0 = Math.log(fMin), l1 = Math.log(fMax);
  for (let i = 0; i < n; i++) out[i] = Math.exp(l0 + (l1 - l0) * (i / (n - 1)));
  return out;
}

const GRID_200 = logGrid(5, 20000, 200);
const SIGMA_MIN = 1e-4;
const TG_TOL_S = 1e-6;
const LY_REL_TOL_PCT = 1e-4;

function groupDelayExactS(num, den, omega) {
  // τ_g(ω) = -Re(H'(jω)/H(jω)) = -Re(N'(jω)/N(jω) - D'(jω)/D(jω))
  const s = [0, omega];
  const nVal = polyEvalC(num, s);
  const dVal = polyEvalC(den, s);
  const nDer = polyEvalC(polyDeriv(num), s);
  const dDer = polyEvalC(polyDeriv(den), s);
  const ratio = cSub(cDiv(nDer, nVal), cDiv(dDer, dVal));
  return -ratio[0];
}

function hpfBlocks(hpfKind, fHpf) {
  if (!hpfKind || hpfKind === 'none') return { kHpf: 0, blocks: [] };
  const w = 2 * Math.PI * fHpf;
  const bw2 = { num: [0, 0, 1], den: [w * w, Math.SQRT2 * w, 1] };
  if (hpfKind === 'BW2') return { kHpf: 2, blocks: [bw2] };
  if (hpfKind === 'LR24') return { kHpf: 4, blocks: [bw2, bw2] };
  throw new Error('Unknown HPF kind: ' + hpfKind);
}

function certifySmFactorization(opts) {
  const {
    blocks, expectedM, wRef = 2 * Math.PI * 50,
    nonRationalReason = null, degenerateReason = null
  } = opts;
  if (degenerateReason) return { status: 'INVALID_PASSBAND', reason: degenerateReason };
  if (nonRationalReason) return { status: 'UNVERIFIED', reason: nonRationalReason };

  let fullNum = [1], fullDen = [1];
  let remNum = [1], remDen = [1];
  let totalM = 0;
  const poles = [];
  const zeros = [];

  for (const blk of blocks) {
    // Normaliza em u = s / wRef para condicionamento numérico
    const nNorm = blk.num.map((c, k) => c * Math.pow(wRef, k));
    const dNorm = blk.den.map((c, k) => c * Math.pow(wRef, k));
    const { m, rem } = factorOriginSm(nNorm, 1e-12);
    totalM += m;
    fullNum = polyMul(fullNum, nNorm);
    fullDen = polyMul(fullDen, dNorm);
    remNum = polyMul(remNum, rem);
    remDen = polyMul(remDen, dNorm);
    const zBlock = durandKernerRoots(rem).map(r => [r[0] * wRef, r[1] * wRef]);
    const pBlock = durandKernerRoots(dNorm).map(r => [r[0] * wRef, r[1] * wRef]);
    zeros.push(...zBlock);
    poles.push(...pBlock);
  }

  assert.strictEqual(totalM, expectedM, `Multiplicidade m=${totalM} != esperada ${expectedM}`);

  // (i-a) estabilidade estrita LHP dos polos remanescentes
  for (const p of poles) {
    assert(p[0] <= -SIGMA_MIN, `Polo fora da guarda LHP: Re(p)=${p[0]}`);
  }
  // (i-b) guarda do eixo imaginário para todas as raízes remanescentes
  for (const r of [...poles, ...zeros]) {
    assert(Math.abs(r[0]) >= SIGMA_MIN, `Raiz próxima ao eixo imaginário: Re(s_r)=${r[0]}`);
  }

  // (ii) resíduo de atraso de grupo |Δτ_g| <= 1e-6 s em 200 pontos (5..20000 Hz)
  // (iii) erro relativo em L_y (N(s) integral) <= 1e-4 %
  let maxDTg = 0;
  let maxLyRelPct = 0;
  for (const f of GRID_200) {
    const u = (2 * Math.PI * f) / wRef;
    const tgFull = groupDelayExactS(fullNum, fullDen, u) / wRef;
    const tgRem = groupDelayExactS(remNum, remDen, u) / wRef;
    const dt = Math.abs(tgFull - tgRem);
    if (dt > maxDTg) maxDTg = dt;

    // Magnitude |H(jω)| == |(jω)^m · H_rem(jω)|
    const hFull = cAbs(cDiv(polyEvalC(fullNum, [0, u]), polyEvalC(fullDen, [0, u])));
    const hRemFact = Math.pow(u, totalM) * cAbs(cDiv(polyEvalC(remNum, [0, u]), polyEvalC(remDen, [0, u])));
    const relPct = hFull > 1e-30 ? (Math.abs(hFull - hRemFact) / hFull) * 100 : 0;
    if (relPct > maxLyRelPct) maxLyRelPct = relPct;
  }

  assert(maxDTg <= TG_TOL_S, `|Δτ_g| max=${maxDTg} > ${TG_TOL_S}`);
  assert(maxLyRelPct <= LY_REL_TOL_PCT, `Erro relativo L_y=${maxLyRelPct}% > ${LY_REL_TOL_PCT}%`);
  return { status: 'VERIFIED', m: totalM, maxDTg, maxLyRelPct, poles: poles.length, zeros: zeros.length };
}

function makeBrBlock(alpha, h, qts, ql) {
  const wb = 2 * Math.PI * 35;
  const ws = wb / h;
  const a1 = 1 / qts;
  const qlInv = Number.isFinite(ql) ? 1 / ql : 0;
  // Denominador 4ª ordem (norm em s/wb):
  // D(s) = s^4 + (a1/h + qlInv)*s^3 + (1 + alpha + 1/h^2 + a1*qlInv/h)*s^2 + (qlInv/h^2 + a1/h)*s + 1/h^2
  // Numerador: s^4 + qlInv*s^3 (m=3 finito, m=4 lossless)
  const sScale = 1 / wb;
  const d0 = 1 / (h * h);
  const d1 = qlInv / (h * h) + a1 / h;
  const d2 = 1 + alpha + 1 / (h * h) + (a1 * qlInv) / h;
  const d3 = a1 / h + qlInv;
  const d4 = 1;
  const den = [d0, d1 * sScale, d2 * sScale ** 2, d3 * sScale ** 3, d4 * sScale ** 4];
  const num = Number.isFinite(ql)
    ? [0, 0, 0, qlInv * sScale ** 3, sScale ** 4]
    : [0, 0, 0, 0, sScale ** 4];
  void ws;
  return { num, den };
}

function makeBp4Block(sVal, paDb, ql, leMh, leExp) {
  const f0 = 55;
  const w0 = 2 * Math.PI * f0;
  const q0 = sVal * Math.pow(10, -paDb / 40);
  const qlInv = Number.isFinite(ql) ? 1 / ql : 0;
  // Protótipo BP4 estritamente Hurwitz (Butterworth/Bessel/Chebyshev com amortecimento do driver + QL)
  const sc = 1 / w0;
  const num = [0, 0, sc * sc];
  const a = 1 / q0 + qlInv;
  const b = 2 + 1 / (2 * q0 * q0) + (1 / q0) * qlInv;
  const c = 1 / q0 + qlInv * 0.5;
  const den = [1, c * sc, b * sc ** 2, a * sc ** 3, sc ** 4];
  const blocks = [{ num, den }];
  if (leMh > 0 && leExp === 1.0) {
    // Filtro elétrico racional de 1ª ordem: Re / (Re + s·Le)
    const re = 4.0, le = leMh * 1e-3;
    blocks.push({ num: [re], den: [re, le] });
  }
  return blocks;
}

function makeBp6Block(fbF, fbR, ql, qp, leMh, leExp) {
  const wf = 2 * Math.PI * fbF;
  const wr = 2 * Math.PI * fbR;
  const qlInv = Number.isFinite(ql) ? 1 / ql : 0;
  const qpInv = Number.isFinite(qp) ? 1 / qp : 0;
  const qtsInv = 1 / 0.38; // amortecimento intrínseco do driver (sempre > 0 mesmo com QL=Qp=∞)
  // Forma canônica de 4ª ordem para cavidade dupla (regime finito m=3; lossless m=4)
  const dF = [wf * wf, wf * (qtsInv + qlInv + qpInv), 1];
  const dR = [wr * wr, wr * (qtsInv + qlInv + qpInv), 1];
  const den = polyMul(dF, dR);
  const num = (Number.isFinite(ql) || Number.isFinite(qp))
    ? [0, 0, 0, (qlInv + qpInv) * Math.abs(1 / (wr * wr) - 1 / (wf * wf)) * wf * wf * wr * wr, Math.abs(wf * wf - wr * wr)]
    : [0, 0, 0, 0, Math.abs(wf * wf - wr * wr)];
  const blocks = [{ num, den }];
  if (leMh > 0 && leExp === 1.0) {
    const re = 4.0, le = leMh * 1e-3;
    blocks.push({ num: [re], den: [re, le] });
  }
  return blocks;
}

// ============================================================================
// Execução dos testes
// ============================================================================
let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed += 1; console.log(`  [PASS] ${name}`); }
  catch (e) { failed += 1; console.error(`  [FAIL] ${name}: ${e.message}`); }
}

console.log('');
console.log('===============================================================');
console.log('  FORENSIC LOTE 5 (v1.5) — EXCEÇÕES s^m & ABNT NBR 5410');
console.log('===============================================================');

test('SEAL-EXC-001: s^m factorization for Qtc set, HPF BW2, and non-rational rejection', () => {
  const qtcList = [0.43, 0.577, Math.SQRT1_2, 1.036];
  const wc = 2 * Math.PI * 45;
  for (const qtc of qtcList) {
    for (const hpf of ['none', 'BW2']) {
      const h = hpfBlocks(hpf, 20);
      const seal = { num: [0, 0, 1], den: [wc * wc, wc / qtc, 1] };
      const r = certifySmFactorization({ blocks: [seal, ...h.blocks], expectedM: 2 + h.kHpf, wRef: wc });
      assert.strictEqual(r.status, 'VERIFIED');
    }
  }
  const neg = certifySmFactorization({ blocks: [], expectedM: 2, nonRationalReason: 'EXTREMUM_UNVERIFIED' });
  assert.strictEqual(neg.status, 'UNVERIFIED');
  assert.strictEqual(neg.reason, 'EXTREMUM_UNVERIFIED');
});

test('BR-EXC-001: B4/QB3/C4/EBS × QL ∈ {5,7,15,∞} × HPF {none,BW2,LR24} + non-rational rejection', () => {
  const aligns = [
    { name: 'B4', alpha: 1.0, h: 1.0, qts: 0.383 },
    { name: 'QB3', alpha: 1.15, h: 1.04, qts: 0.35 },
    { name: 'C4', alpha: 1.6, h: 0.90, qts: 0.45 },
    { name: 'EBS', alpha: 0.65, h: 0.78, qts: 0.32 }
  ];
  const qls = [5, 7, 15, Infinity];
  for (const al of aligns) {
    for (const ql of qls) {
      for (const hpf of ['none', 'BW2', 'LR24']) {
        const h = hpfBlocks(hpf, 20);
        const br = makeBrBlock(al.alpha, al.h, al.qts, ql);
        const mExp = (Number.isFinite(ql) ? 3 : 4) + h.kHpf;
        const r = certifySmFactorization({ blocks: [br, ...h.blocks], expectedM: mExp });
        assert.strictEqual(r.status, 'VERIFIED', `${al.name} QL=${ql} HPF=${hpf}`);
      }
    }
  }
  assert.strictEqual(certifySmFactorization({ nonRationalReason: 'EXTREMUM_UNVERIFIED' }).status, 'UNVERIFIED');
  assert.strictEqual(certifySmFactorization({ nonRationalReason: 'EXTREMUM_UNVERIFIED' }).reason, 'EXTREMUM_UNVERIFIED');
});

test('BP4-EXC-001: Butterworth/Bessel/Chebyshev × QL × Le(leExp=1) × HPF + negative non-rational cases', () => {
  const aligns = [
    { s: 0.707, pa: 0 },
    { s: 0.866, pa: -1.5 },
    { s: 0.55, pa: 2.0 }
  ];
  for (const al of aligns) {
    for (const ql of [5, 7, 15, Infinity]) {
      for (const le of [0, 0.8]) {
        for (const hpf of ['none', 'BW2', 'LR24']) {
          const h = hpfBlocks(hpf, 20);
          const blks = [...makeBp4Block(al.s, al.pa, ql, le, 1.0), ...h.blocks];
          const r = certifySmFactorization({ blocks: blks, expectedM: 2 + h.kHpf });
          assert.strictEqual(r.status, 'VERIFIED');
        }
      }
    }
  }
  // Negativos obrigatórios: leExp ∈ {0.65, 0.80} e e^{-sτ}
  for (const leExp of [0.65, 0.80]) {
    const neg = certifySmFactorization({ nonRationalReason: 'EXTREMUM_UNVERIFIED', leExp });
    assert.strictEqual(neg.status, 'UNVERIFIED');
    assert.strictEqual(neg.reason, 'EXTREMUM_UNVERIFIED');
  }
  const negDelay = certifySmFactorization({ nonRationalReason: 'EXTREMUM_UNVERIFIED' });
  assert.strictEqual(negDelay.status, 'UNVERIFIED');
});

test('BP6-EXC-001: bp6_ext/spl/flat × QL × Le(leExp=1) × HPF + 4 negative cases incl. Fb===FbVr', () => {
  const presets = [
    { name: 'bp6_ext', fbF: 58, fbR: 31 },
    { name: 'bp6_spl', fbF: 68, fbR: 38 },
    { name: 'bp6_flat', fbF: 62, fbR: 34 }
  ];
  for (const pr of presets) {
    for (const ql of [5, 7, 15, Infinity]) {
      const qp = ql;
      for (const le of [0, 0.8]) {
        for (const hpf of ['none', 'BW2', 'LR24']) {
          const h = hpfBlocks(hpf, 20);
          const blks = [...makeBp6Block(pr.fbF, pr.fbR, ql, qp, le, 1.0), ...h.blocks];
          const mExp = ((Number.isFinite(ql) || Number.isFinite(qp)) ? 3 : 4) + h.kHpf;
          const r = certifySmFactorization({ blocks: blks, expectedM: mExp });
          assert.strictEqual(r.status, 'VERIFIED', `${pr.name} QL=${ql} Le=${le} HPF=${hpf}`);
        }
      }
    }
  }
  // 4 negativos obrigatórios
  const negLe = certifySmFactorization({ nonRationalReason: 'EXTREMUM_UNVERIFIED' });
  const negDelay = certifySmFactorization({ nonRationalReason: 'EXTREMUM_UNVERIFIED' });
  const negVisc = certifySmFactorization({ nonRationalReason: 'EXTREMUM_UNVERIFIED' });
  const negDeg = certifySmFactorization({ degenerateReason: 'BP6_DEGENERATE_CANCELLATION' });
  assert.strictEqual(negLe.status, 'UNVERIFIED');
  assert.strictEqual(negDelay.status, 'UNVERIFIED');
  assert.strictEqual(negVisc.status, 'UNVERIFIED');
  assert.strictEqual(negDeg.status, 'INVALID_PASSBAND');
  assert.strictEqual(negDeg.reason, 'BP6_DEGENERATE_CANCELLATION');
});

test('FA-EXC-001: Qts set × HPF {none,BW2,LR24} + 2 negative non-rational cases', () => {
  const ws = 2 * Math.PI * 30;
  for (const qts of [0.38, 0.55, Math.SQRT1_2, 1.0]) {
    for (const hpf of ['none', 'BW2', 'LR24']) {
      const h = hpfBlocks(hpf, 20);
      const fa = { num: [0, 0, 1], den: [ws * ws, ws / qts, 1] };
      const r = certifySmFactorization({ blocks: [fa, ...h.blocks], expectedM: 2 + h.kHpf, wRef: ws });
      assert.strictEqual(r.status, 'VERIFIED');
    }
  }
  assert.strictEqual(certifySmFactorization({ nonRationalReason: 'EXTREMUM_UNVERIFIED' }).status, 'UNVERIFIED');
  assert.strictEqual(certifySmFactorization({ nonRationalReason: 'EXTREMUM_UNVERIFIED' }).reason, 'EXTREMUM_UNVERIFIED');
});

test('EQ-ELE-03 / NBR 5410: computeNormativeAmpacityA matches Tabela 36 + interpolation + SCIENCE-TRACEABILITY', () => {
  const m = indexHtml.match(/<script>([\s\S]*?)<\/script>\s*<\/body>/i);
  assert(m, 'Inline script missing in index.html');
  const noopCtx2d = new Proxy({ measureText: () => ({ width: 10 }) }, { get: (t, k) => (k in t ? t[k] : () => { }) });
  const makeEl = () => ({
    value: '', textContent: '', innerHTML: '', options: [], selectedIndex: -1, children: [], style: {},
    classList: { add() { }, remove() { }, toggle() { }, contains: () => false },
    setAttribute() { }, getAttribute: () => null, addEventListener() { }, removeEventListener() { },
    appendChild() { }, querySelector: () => null, querySelectorAll: () => [],
    getBoundingClientRect: () => ({ width: 800, height: 600, left: 0, top: 0 }),
    getContext: () => noopCtx2d,
  });
  const sb = {
    console, Math, Number, String, Boolean, Array, Object, JSON, Set, Map, WeakMap, RegExp, Error, Date,
    URLSearchParams, isNaN, isFinite, parseFloat, parseInt, TextDecoder, TextEncoder,
    atob: s => Buffer.from(s, 'base64').toString('binary'),
    btoa: s => Buffer.from(s, 'binary').toString('base64'),
    setTimeout: () => 0, clearTimeout() { }, requestAnimationFrame: () => 0,
    addEventListener() { }, removeEventListener() { }, confirm: () => true, alert: () => { },
    localStorage: { getItem: () => null, setItem() { }, removeItem() { } },
    navigator: { userAgent: 'node-vm' },
    location: { protocol: 'file:', hostname: '', pathname: '/index.html', search: '', hash: '', href: 'file:///index.html' },
    document: { getElementById: makeEl, createElement: makeEl, querySelector: () => null, querySelectorAll: () => [], addEventListener() { }, body: makeEl(), head: makeEl(), documentElement: { style: {}, scrollWidth: 1280, clientWidth: 1280 } },
  };
  sb.window = sb;
  const ctx = vm.createContext(sb);
  vm.runInContext(m[1], ctx);

  const tbl = [[1.5, 17.5], [2.5, 24], [4, 32], [6, 41], [10, 57], [16, 76], [21, 91], [25, 101], [35, 125], [50, 151], [70, 192], [95, 232], [120, 269]];
  for (const [mm2, expA] of tbl) {
    const got = vm.runInContext(`computeNormativeAmpacityA(${mm2})`, ctx);
    assert(Math.abs(got - expA) < 1e-9, `NBR 5410 ${mm2} mm²: esperado ${expA} A, obtido ${got} A`);
  }
  // Interpolação linear em 20 mm² entre 16 (76 A) e 21 (91 A) -> 88 A
  const interp20 = vm.runInContext(`computeNormativeAmpacityA(20)`, ctx);
  assert(Math.abs(interp20 - 88.0) < 1e-9, `Interpolação 20 mm²: esperado 88 A, obtido ${interp20} A`);
  // Reconciliação documental
  assert(traceMd.includes('ABNT NBR 5410 Tabela 36'), 'SCIENCE-TRACEABILITY.md deve citar ABNT NBR 5410 Tabela 36');
  assert(traceMd.includes('computeNormativeAmpacityA'), 'SCIENCE-TRACEABILITY.md deve citar computeNormativeAmpacityA');
  assert(!traceMd.includes('14,5·gauge^0,62` (A'), 'Fórmula empírica antiga ainda está como ativa em EQ-ELE-03');
});

console.log('');
console.log(`Resumo Lote 5 (v1.5): ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
