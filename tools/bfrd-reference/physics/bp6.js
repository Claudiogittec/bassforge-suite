// BFRD-01 — Bandpass 6ª ordem PARALELA — modelo completo (Fase 5.2)
//
// Escopo aprovado pela revisão externa DeepSeek (msg 38): "Pode seguir com a
// 5.2 bp6_parallel". Ordem de trabalho: paralela antes de série (a paralela é
// a composição direta de duas vented e reaproveita portMap/calcFb/Rap(ω)).
//
//   A) Circuito concentrado em s = jω; cone entre DUAS câmaras dutadas.
//   B) Perdas: somente radiação dos dutos Rap(ω) + vazamento Ql de cada
//      câmara. NÃO se adiciona Qp calibrável (decisão msg 38, mesmo princípio
//      da errata Vas e da 5.1 viscosa arquivada).
//
// DIVERGÊNCIA SISTEMÁTICA REGISTRADA vs index.html: o motor BP do app usa
// Rapf = ωb·Map/Qp e Rapr = ωbr·Mapr/Qp com Qp=60 fixo, enquanto aqui Rap(ω)
// é a resistência de radiação pura. A bp6 tem DOIS ports, então a divergência
// pode ser cumulativa — a revisão msg 38 autoriza reavaliar Qp calibrável
// (fase 5.2.1) SE o Δ medido exceder a tolerância declarada. Não relaxar.
//
// RADIAÇÃO EXTERNA: **os dois dutos irradiam** (auditoria do 03b, linhas
// 159–182): U_out = U_pf + U_pr, com o duto TRASEIRO em oposição de fase
// (U_pr/Uc = −Zr·Ypr). O cone não irradia para fora (está entre as câmaras).
// É exatamente essa oposição que produz o corte passa-alta do band-pass.
//
// Equações (v = velocidade do cone, frente positiva):
//   Câmara traseira:  Yr = 1/Rleak_r + jω·Cab_r + 1/Zap_r,  Zr = 1/Yr
//   Câmara frontal:   Yf = 1/Rleak_f + jω·Cab_f + 1/Zap_f,  Zf = 1/Yf
//     Cab_x  = V_x/(rho0·c0²)                      [acústica, m³/Pa]
//     Zap_x  = Rap_x(ω) + jω·Map_x                 (physics/vented.js)
//     Rleak_x = Ql/(ωb_x·Cab_x), ωb_x = 2π·Fb_x calculado (Ql único, msg 38)
//   Carga mecânica:  Zm = Rms + j(ω·Mms − 1/(ω·Cms)) + Sd²·(Zr + Zf)
//   Ze = Re + jω·Le + BL²/Zm;  I = V/Ze;  v = BL·I/Zm;  x = v/(jω)
//   p_r = −Sd·v·Zr (rarefação traseira),  p_f = +Sd·v·Zf (compressão frontal)
//   U_pr = p_r/Zap_r,  U_pf = p_f/Zap_f,  U_out = U_pf + U_pr
//   SPL ∝ |jω·U_out/V|, normalizado em 1000 Hz (convenção de vented/bp4)
//
// Fb_rear / Fb_front calculados (Map_x·Cab_x) prevalecem sobre os nominais
// (precedente msg34 / errata v1.0.1 §11).
//
// Limites analíticos (tests/bfrd-reference-solver.test.js):
//   V_rear → ∞  ⇒ Zr → 0 ⇒ vented(V_front)      [|Ze| e excursão]
//   V_front → ∞ ⇒ Zf → 0 ⇒ vented(V_rear)       [|Ze| e excursão]
//   Sp_rear → 0 ⇒ câmara traseira selada ⇒ bp4(Vr, Vf, port_front)
//                 (divergência AMORTECIMENTO_CONVENTION: o leak traseiro cai
//                 com ωb_r → 0, enquanto a bp4 o ancorara em ωcR)
//   Sp_front → 0 ⇒ câmara frontal selada ⇒ bp4 com câmaras trocadas
//
// Referência: CONTRACT v1.0 §5.6. Independência: não importa src/.

'use strict';

const C = require('../consistency.js');
const { RMS_DISPLACEMENT } = require('../conventions.js');
const vented = require('./vented.js');

const portMap = vented.portMap;
const calcFb = vented.calcFb;
const portRadiationResistance = vented.portRadiationResistance;

// ─────────────────────────────────────────────────────────────────────────────
// Parâmetros efetivos do sistema bp6 paralelo
// ─────────────────────────────────────────────────────────────────────────────
function effectiveParams(p, derived, geometry, env) {
  const Vr = geometry.V_rear.value;
  const Vf = geometry.V_front.value;
  const Cab_r_ac = Vr / (env.rho0 * env.c0 * env.c0);
  const Cab_f_ac = Vf / (env.rho0 * env.c0 * env.c0);
  const portR = portMap(geometry.port_rear, env.rho0);
  const portF = portMap(geometry.port_front, env.rho0);
  const Fb_r = calcFb(geometry.port_rear, Vr, env.rho0, env.c0);
  const Fb_f = calcFb(geometry.port_front, Vf, env.rho0, env.c0);
  const Ql = (geometry.Ql && typeof geometry.Ql.value === 'number')
    ? geometry.Ql.value : 7.0; // CONTRACT §5.6 (default)
  // Rleak = Ql/(ωb·Cab) — PARALELO com a compliância acústica (ver o
  // comentário cruzado em physics/sealed.js: lá o leak é SÉRIE, não unifique).
  // Fb → 0 (duto estrangulado) ⇒ Rleak → ∞ ⇒ câmara essencialmente selada.
  const Rleak_r_ac = (Fb_r > 0) ? Ql / (2 * Math.PI * Fb_r * Cab_r_ac) : Infinity;
  const Rleak_f_ac = (Fb_f > 0) ? Ql / (2 * Math.PI * Fb_f * Cab_f_ac) : Infinity;
  return {
    Vr, Vf,
    Cab_r_ac, Cab_f_ac,
    portR, portF,
    Fb_r, Fb_f,
    Ql,
    Rleak_r_ac, Rleak_f_ac,
    alphaR: derived.Vas / Vr,
    alphaF: derived.Vas / Vf,
  };
}

// Admitância de câmara: Y = 1/Rleak + jωCab + 1/Zap (Zap = Rap + jωMap).
function chamberAdmittance(f, w, env, Cab, Rleak, port) {
  const Rap = portRadiationResistance(f, port, env.rho0, env.c0);
  const zapRe = Rap, zapIm = w * port.Map;
  const zapMag2 = zapRe * zapRe + zapIm * zapIm;
  const yPortRe = zapRe / zapMag2, yPortIm = -zapIm / zapMag2;
  const leakRe = (Number.isFinite(Rleak) && Rleak > 0) ? 1 / Rleak : 0;
  const yRe = leakRe + yPortRe;
  const yIm = w * Cab + yPortIm;
  const yMag2 = yRe * yRe + yIm * yIm;
  return {
    zRe: yRe / yMag2, zIm: -yIm / yMag2,
    zapRe, zapIm, zapMag2,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Solução complexa em s = jω para uma frequência
// ─────────────────────────────────────────────────────────────────────────────
function solveAt(f_Hz, V, p, eff, env) {
  const w = 2 * Math.PI * f_Hz;
  const chR = chamberAdmittance(f_Hz, w, env, eff.Cab_r_ac, eff.Rleak_r_ac, eff.portR);
  const chF = chamberAdmittance(f_Hz, w, env, eff.Cab_f_ac, eff.Rleak_f_ac, eff.portF);

  // Zm = Rms + j(ωMms − 1/ωCms) + Sd²(Zr + Zf)
  const Sd2 = p.Sd * p.Sd;
  const zmRe = p.Rms + Sd2 * (chR.zRe + chF.zRe);
  const zmIm = (w * p.Mms - 1 / (w * p.Cms)) + Sd2 * (chR.zIm + chF.zIm);
  const zmMag2 = zmRe * zmRe + zmIm * zmIm;
  const BL2 = p.BL * p.BL;

  // Ze = Re + jωLe + BL²/Zm
  const zeRe = p.Re + (BL2 * zmRe) / zmMag2;
  const zeIm = w * p.Le - (BL2 * zmIm) / zmMag2;
  const zeMag2 = zeRe * zeRe + zeIm * zeIm;

  // I = V/Ze (V real); v = BL·I/Zm; x = v/(jω)
  const iRe = (V * zeRe) / zeMag2, iIm = -(V * zeIm) / zeMag2;
  const biRe = p.BL * iRe, biIm = p.BL * iIm;
  const vRe = (biRe * zmRe + biIm * zmIm) / zmMag2;
  const vIm = (biIm * zmRe - biRe * zmIm) / zmMag2;
  const xRe = vIm / w, xIm = -vRe / w;

  // p_r = −Sd·v·Zr (rarefação) ; p_f = +Sd·v·Zf (compressão)
  const svRe = p.Sd * vRe, svIm = p.Sd * vIm;
  const prRe = -(svRe * chR.zRe - svIm * chR.zIm);
  const prIm = -(svRe * chR.zIm + svIm * chR.zRe);
  const pfRe = svRe * chF.zRe - svIm * chF.zIm;
  const pfIm = svRe * chF.zIm + svIm * chF.zRe;

  // U_pr = p_r/Zap_r ; U_pf = p_f/Zap_f
  const uprRe = (prRe * chR.zapRe + prIm * chR.zapIm) / chR.zapMag2;
  const uprIm = (prIm * chR.zapRe - prRe * chR.zapIm) / chR.zapMag2;
  const upfRe = (pfRe * chF.zapRe + pfIm * chF.zapIm) / chF.zapMag2;
  const upfIm = (pfIm * chF.zapRe - pfRe * chF.zapIm) / chF.zapMag2;

  // Radiação externa: os DOIS dutos (traseiro em oposição de fase)
  const utRe = upfRe + uprRe, utIm = upfIm + uprIm;
  // H_spl ∝ jω·U_out/V
  const hRe = (-w * utIm) / V, hIm = (w * utRe) / V;

  const rapR = portRadiationResistance(f_Hz, eff.portR, env.rho0, env.c0);
  const rapF = portRadiationResistance(f_Hz, eff.portF, env.rho0, env.c0);

  return {
    Ze: { re: zeRe, im: zeIm },
    Zm: { re: zmRe, im: zmIm },
    x_m: Math.hypot(xRe, xIm),
    U_port_front: { re: upfRe, im: upfIm },
    U_port_rear: { re: uprRe, im: uprIm },
    U_out: { re: utRe, im: utIm },
    H: { re: hRe, im: hIm },
    // Velocidade de ar RMS equivalente por duto (o índice de comparação do
    // app é o duto FRONTAL — G9_PortAirVel; o traseiro é exposto à parte).
    air_velocity_m_s: Math.hypot(upfRe, upfIm) / eff.portF.Sp,
    air_velocity_rear_m_s: Math.hypot(uprRe, uprIm) / eff.portR.Sp,
    power_elec_w: (V * V * p.Re) / zeMag2,
    power_acoustic_w:
      0.5 * rapF * (upfRe * upfRe + upfIm * upfIm) +
      0.5 * rapR * (uprRe * uprRe + uprIm * uprIm),
  };
}

function calcGroupDelayMs(f_Hz, V, p, eff, env) {
  const df = f_Hz * 0.001;
  const ph = (f) => {
    const h = solveAt(f, V, p, eff, env).H;
    return Math.atan2(h.im, h.re);
  };
  let dph = ph(f_Hz + df) - ph(f_Hz - df);
  while (dph > Math.PI) dph -= 2 * Math.PI;
  while (dph < -Math.PI) dph += 2 * Math.PI;
  return -dph / (2 * Math.PI * 2 * df) * 1000;
}

// Picos locais de |Ze| em varredura log. Em bp6 paralela o |Ze| costuma
// mostrar dois picos (um por sintonia) com um vale entre eles.
function findImpedancePeaks(V, p, eff, env) {
  const peaks = [];
  const N = 600, a = Math.log10(5), b = Math.log10(500);
  let prevM = null, prevF = 0, prevPrevM = null;
  for (let i = 0; i <= N; i++) {
    const f = Math.pow(10, a + (b - a) * i / N);
    const z = solveAt(f, V, p, eff, env).Ze;
    const m = Math.hypot(z.re, z.im);
    if (prevM !== null && prevPrevM !== null &&
        prevM > prevPrevM && prevM > m) {
      peaks.push({ freq: prevF, type: 'impedance_peak' });
    }
    prevPrevM = prevM; prevM = m; prevF = f;
  }
  return peaks;
}

// Piso numérico do SPL relativo: |H|→0 devolve −Inf em log10, o que violaria o
// contrato de curvas finitas. Um zero físico (ver cancelamento degenerado
// abaixo) passa a valer −600 dB em vez de NaN/Inf.
const SPL_FLOOR_RATIO = 1e-30;

function splDb(hMag, hRef) {
  const r = (hRef > 0) ? hMag / hRef : 0;
  return 20 * Math.log10(Math.max(r, SPL_FLOOR_RATIO));
}

// Predicado EXATO do caso degenerado simétrico: câmaras de mesmo volume e
// dutos equivalentes ⇒ U_pr = −U_pf em toda a faixa. O disparo do aviso é
// baseado na saída (maxH === 0), que é mais estrito que o predicado — este só
// serve para explicar a CAUSA no diagnóstico. Vr = Vf com dutos diferentes
// NÃO é degenerado.
function samePort(a, b) {
  if (!a || !b) return false;
  return a.shape === b.shape
    && a.count === b.count
    && a.k_factor === b.k_factor
    && a.diameter && b.diameter && a.diameter.value === b.diameter.value
    && a.length && b.length && a.length.value === b.length.value;
}

// ─────────────────────────────────────────────────────────────────────────────
// Simulação bp6 paralela completa (Fase 5.2)
// ─────────────────────────────────────────────────────────────────────────────
function simulateBp6Parallel({ driver, environment, test_case, derived }) {
  const p = {
    Fs: driver.params.Fs.value, Re: driver.params.Re.value,
    Qes: driver.params.Qes.value, Qms: driver.params.Qms.value,
    Mms: driver.params.Mms.value, Sd: driver.params.Sd.value,
    Xmax: driver.params.Xmax.value, Le: driver.params.Le.value,
    BL: driver.params.BL.value,
    Cms: derived.Cms, Rms: derived.Rms,
  };
  const env = environment || C.REF_ENV;
  const eff = effectiveParams(p, derived, test_case._geometry, env);

  const grid = (test_case.frequency_grid.type === 'explicit')
    ? test_case.frequency_grid.points.map(x => x.value)
    : (function () {
        const g = test_case.frequency_grid;
        const n = g.points, a = Math.log10(g.start.value), b = Math.log10(g.stop.value);
        const out = new Array(n);
        for (let i = 0; i < n; i++) out[i] = Math.pow(10, a + (b - a) * i / (n - 1));
        return out;
      })();

  const V = test_case.excitation.value.value;
  // Normalização do SPL em 1000 Hz (mesma convenção de vented/bp4). Duas
  // salvaguardas numéricas:
  //   1. se |H(1 kHz)| = 0 (nulo exato), normaliza pelo máximo da grade;
  //   2. se a saída é nula em TODA a grade (câmaras acústicas idênticas ⇒
  //      U_pr = −U_pf exatos ⇒ cancelamento total), o SPL cai no piso
  //      SPL_FLOOR_RATIO e um aviso explica o degenerado. Não é erro do
  //      modelo: é uma propriedade da topologia paralela.
  const sRef = solveAt(1000, V, p, eff, env);
  const hRefRaw = Math.hypot(sRef.H.re, sRef.H.im);

  const spl_rel_db = new Array(grid.length);
  const excursion_m = new Array(grid.length);
  const impedance = new Array(grid.length);
  const air_velocity_m_s = new Array(grid.length);
  const air_velocity_rear_m_s = new Array(grid.length);
  const group_delay_ms = new Array(grid.length);
  const power_elec_w = new Array(grid.length);
  const power_acoustic_w = new Array(grid.length);
  const hMag = new Array(grid.length);
  let maxH = 0;

  for (let i = 0; i < grid.length; i++) {
    const f = grid[i];
    const s = solveAt(f, V, p, eff, env);
    hMag[i] = Math.hypot(s.H.re, s.H.im);
    if (hMag[i] > maxH) maxH = hMag[i];
    excursion_m[i] = s.x_m;
    impedance[i] = s.Ze;
    air_velocity_m_s[i] = s.air_velocity_m_s;
    air_velocity_rear_m_s[i] = s.air_velocity_rear_m_s;
    power_elec_w[i] = s.power_elec_w;
    power_acoustic_w[i] = s.power_acoustic_w;
    group_delay_ms[i] = calcGroupDelayMs(f, V, p, eff, env);
  }

  const hRef = (hRefRaw > 0) ? hRefRaw : maxH;
  for (let i = 0; i < grid.length; i++) spl_rel_db[i] = splDb(hMag[i], hRef);

  const messages = [];
  if (!(hRef > 0)) {
    const geom = test_case._geometry;
    const symmetric = (eff.Vr === eff.Vf)
      && samePort(geom.port_rear, geom.port_front);
    messages.push({
      level: 'warning',
      code: 'BP6_DEGENERATE_CANCELLATION',
      // Piso de REPRESENTAÇÃO, não valor físico (revisão msg 39).
      floor_db: 20 * Math.log10(SPL_FLOOR_RATIO),
      reason: symmetric
        ? 'identical chambers and ports ⇒ U_pr = −U_pf'
        : 'exact cancellation: output null over the whole grid',
      text: 'bp6_parallel: os dois dutos irradiam com a mesma magnitude e '
          + 'fases opostas (câmaras acústicas idênticas) → saída nula. '
          + 'Diferencie V_rear/V_front e/ou Fb_rear/Fb_front; SPL limitado ao '
          + 'piso numérico de representação (−600 dB), não a um resíduo físico.',
    });
  }

  const reference_points = {};
  for (const rf of test_case.reference_frequencies) {
    const f = rf.value;
    const s = solveAt(f, V, p, eff, env);
    reference_points[String(f)] = {
      spl_rel_db: splDb(Math.hypot(s.H.re, s.H.im), hRef),
      excursion_m: s.x_m,
      excursion_kind: RMS_DISPLACEMENT,
      impedance: s.Ze,
      air_velocity_m_s: s.air_velocity_m_s,
      air_velocity_rear_m_s: s.air_velocity_rear_m_s,
    };
  }

  const resonances = [
    { freq: eff.Fb_r, type: 'port_fb_rear' },
    { freq: eff.Fb_f, type: 'port_fb_front' },
    ...findImpedancePeaks(V, p, eff, env),
  ].sort((x, y) => x.freq - y.freq);

  return {
    results: {
      freq_hz: grid,
      spl_rel_db,
      spl_abs_db: spl_rel_db.slice(),
      excursion_m,
      excursion_kind: RMS_DISPLACEMENT,
      impedance,
      air_velocity_m_s,
      air_velocity_rear_m_s,
      group_delay_ms,
      power_elec_w,
      power_acoustic_w,
      resonances_hz: resonances,
      reference_points,
    },
    messages,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Esboço bp6 SÉRIE (Fase 5.3 — NÃO implementada; ordem da revisão msg 38)
// ─────────────────────────────────────────────────────────────────────────────
function simulateBp6SeriesImpl({ driver, environment, test_case }) {
  const n = (test_case.frequency_grid.type === 'explicit')
    ? test_case.frequency_grid.points.length
    : test_case.frequency_grid.points;
  const zeros = () => new Array(n).fill(0);
  return {
    results: {
      freq_hz: zeros(), spl_rel_db: zeros(), spl_abs_db: zeros(),
      excursion_m: zeros(), impedance: new Array(n).fill({ re: 0, im: 0 }),
      air_velocity_m_s: zeros(), group_delay_ms: zeros(),
      power_elec_w: zeros(), power_acoustic_w: zeros(),
      resonances_hz: [
        { freq: driver.params.Fs.value, type: 'driver_fs' },
      ],
      reference_points: {},
    },
    messages: [{ level: 'warning', code: 'MODEL_INCOMPLETE',
      text: 'bp6_series: estrutura esboçada; física de ordem 6 na Fase 5.3 '
          + '(ordem da revisão externa msg 38: paralela primeiro).' }],
  };
}

module.exports = Object.freeze({
  effectiveParams, solveAt, calcGroupDelayMs, findImpedancePeaks,
  simulateBp6Parallel,
  simulateBp6Series: simulateBp6SeriesImpl,
});
