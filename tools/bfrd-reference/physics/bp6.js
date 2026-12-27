// BFRD-01 — Bandpass 6ª ordem PARALELA — modelo completo (Módulo 4)
//
// Escopo aprovado pela revisão externa DeepSeek (msg 38): "Pode seguir com a
// 5.2 bp6_parallel". Ordem de trabalho: paralela antes de série (a paralela é
// a composição direta de duas vented e reaproveita portMap/calcFb/Rap(ω)).
//
//   A) Circuito concentrado em s = jω; cone entre DUAS câmaras dutadas.
//   B) Perdas: radiação dos dutos Rap_rad(ω) + viscosa opt-in Rap_visc(ω)
//      (`port.viscous_losses = true`, padrão `false`) + vazamento Ql de cada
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
//   Ze = Re + jω·Le + BL²/Zm
//   Excitação unificada via excitation.js (voltage, power, current + Rg)
//   v = BL·I/Zm; x_rms = |v|/ω; x_peak = √2·x_rms
//   p_r = −Sd·v·Zr (rarefação traseira),  p_f = +Sd·v·Zf (compressão frontal)
//   U_pr = p_r/Zap_r,  U_pf = p_f/Zap_f,  U_out = U_pf + U_pr
//   SPL_abs e P_ac pelo modelo compacto hemisférico 2π a r = 1 m (quantities.js)
//   SPL_rel = SPL_abs(f) − SPL_abs(1000 Hz), com piso numérico no degenerado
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
// Referência: CONTRACT v1.0 §5.6; v1.1 §13; v1.2 §14; v1.3 §15; v1.4 §16.
// Independência: não importa src/.

'use strict';

const C = require('../consistency.js');
const { RMS_DISPLACEMENT } = require('../conventions.js');
const excitation = require('../excitation.js');
const quantities = require('../quantities.js');
const vented = require('./vented.js');
const freeAir = require('./free-air.js');

const portMap = vented.portMap;
const calcFb = vented.calcFb;
const portRadiationResistance = vented.portRadiationResistance;
const portViscousResistance = vented.portViscousResistance;
const asExcNorm = vented.asExcNorm;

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
  const Ql = (geometry.ql_mode === 'lossless' && geometry.ql_value === null)
    ? Infinity
    : (geometry.ql_mode === 'finite' && Number.isFinite(geometry.ql_value) && geometry.ql_value > 0)
      ? geometry.ql_value
      : ((geometry.Ql && typeof geometry.Ql.value === 'number' && Number.isFinite(geometry.Ql.value) && geometry.Ql.value > 0)
        ? geometry.Ql.value : 7.0); // CONTRACT §5.6 (default)
  // Rleak = Ql/(ωb·Cab) — PARALELO com a compliância acústica (ver o
  // comentário cruzado em physics/sealed.js: lá o leak é SÉRIE, não unifique).
  // Fb → 0 (duto estrangulado) ⇒ Rleak → ∞ ⇒ câmara essencialmente selada.
  const Rleak_r_ac = (Number.isFinite(Ql) && Fb_r > 0) ? Ql / (2 * Math.PI * Fb_r * Cab_r_ac) : Infinity;
  const Rleak_f_ac = (Number.isFinite(Ql) && Fb_f > 0) ? Ql / (2 * Math.PI * Fb_f * Cab_f_ac) : Infinity;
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
  const rapRad = portRadiationResistance(f, port, env.rho0, env.c0);
  const rapVisc = portViscousResistance(f, port, env.rho0);
  const Rap = rapRad + rapVisc;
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
    rapRad, rapVisc, Rap,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Solução complexa em s = jω para uma frequência
// ─────────────────────────────────────────────────────────────────────────────
function solveAt(f_Hz, excOrV, p, eff, env) {
  const excNorm = asExcNorm(excOrV);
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
  const Ze = { re: zeRe, im: zeIm };

  // Excitação unificada via excitation.js:
  const exc = excitation.resolveExcitationAtFreq(excNorm, Ze, p.Re);
  const I = exc.I;

  // v = BL·I/Zm
  const biRe = p.BL * I.re, biIm = p.BL * I.im;
  const vRe = (biRe * zmRe + biIm * zmIm) / zmMag2;
  const vIm = (biIm * zmRe - biRe * zmIm) / zmMag2;
  const vMag = Math.hypot(vRe, vIm);

  const excursion_m = quantities.displacementRmsFromVelocity(vMag, f_Hz);
  const excursion_peak_m = quantities.displacementPeakFromRms(excursion_m);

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
  const uOutMag = Math.hypot(utRe, utIm);

  // Pressão em campo distante hemisférico 2π (r = 1 m): p = j·(rho0·ω/(2πr))·U_out
  const k_p = (env.rho0 * w) / (2 * Math.PI * 1.0);
  const p_phasor = { re: -k_p * utIm, im: k_p * utRe };
  const spl_abs_db = quantities.splAbsCompact2Pi(uOutMag, f_Hz, env, 1.0);
  const power_acoustic_w = quantities.acousticPowerCompact2Pi(uOutMag, f_Hz, env);

  return {
    Ze,
    Zm: { re: zmRe, im: zmIm },
    I,
    V_term: exc.V_term,
    V_compliance_rms: exc.V_compliance_rms,
    velocity_m_s: vMag,
    excursion_m,
    excursion_peak_m,
    x_m: excursion_m,
    U_port_front: { re: upfRe, im: upfIm },
    U_port_rear: { re: uprRe, im: uprIm },
    U_out: { re: utRe, im: utIm },
    U_tot: { re: utRe, im: utIm },
    H: p_phasor,
    p_phasor,
    Rap_rear: chR.Rap,
    Rap_front: chF.Rap,
    // Velocidade de ar RMS equivalente por duto (o índice de comparação do
    // app é o duto FRONTAL — G9_PortAirVel; o traseiro é exposto à parte).
    air_velocity_m_s: Math.hypot(upfRe, upfIm) / eff.portF.Sp,
    air_velocity_rear_m_s: Math.hypot(uprRe, uprIm) / eff.portR.Sp,
    spl_abs_db,
    power_elec_w: exc.P_elec_w,
    power_acoustic_w,
    diagnostics: exc.diagnostics,
  };
}

function calcGroupDelayMs(f_Hz, excOrV, p, eff, env) {
  const df = f_Hz * 0.001;
  const ph = (f) => {
    const h = solveAt(f, excOrV, p, eff, env).p_phasor;
    return Math.atan2(h.im, h.re);
  };
  let dph = ph(f_Hz + df) - ph(f_Hz - df);
  while (dph > Math.PI) dph -= 2 * Math.PI;
  while (dph < -Math.PI) dph += 2 * Math.PI;
  return -dph / (2 * Math.PI * 2 * df) * 1000;
}

// Picos locais de |Ze| em varredura log. Em bp6 paralela o |Ze| costuma
// mostrar dois picos (um por sintonia) com um vale entre eles.
function findImpedancePeaks(excOrV, p, eff, env) {
  const peaks = [];
  const N = 600, a = Math.log10(5), b = Math.log10(500);
  let prevM = null, prevF = 0, prevPrevM = null;
  for (let i = 0; i <= N; i++) {
    const f = Math.pow(10, a + (b - a) * i / N);
    const z = solveAt(f, excOrV, p, eff, env).Ze;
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
    && a.length && b.length && a.length.value === b.length.value
    && Boolean(a.viscous_losses) === Boolean(b.viscous_losses);
}

// ─────────────────────────────────────────────────────────────────────────────
// Simulação bp6 paralela completa (Módulo 4)
// ─────────────────────────────────────────────────────────────────────────────
function simulateBp6Parallel({ driver, environment, test_case, derived }) {
  const p = {
    ...freeAir.extractDriverParams(driver),
    Cms: derived.Cms,
    Rms: derived.Rms,
  };
  const env = environment || C.REF_ENV;
  const eff = effectiveParams(p, derived, test_case._geometry, env);
  const excNorm = excitation.normalizeExcitation(test_case.excitation);
  const grid = freeAir.buildGrid(test_case.frequency_grid);

  // Normalização do SPL relativo pela referência analítica de banda passante
  // (FA-CRIT-02: desacoplado de 1000 Hz e de Le). Se a saída é nula em TODA
  // a grade (câmaras acústicas idênticas ⇒ U_pr = −U_pf exatos ⇒ cancelamento
  // total), o SPL relativo cai no piso SPL_FLOOR_RATIO e um aviso explica o
  // degenerado. Não é erro do modelo: é uma propriedade da topologia paralela.
  const splAbsRef = quantities.splRefPassband2Pi(p, env, excNorm, 1.0);

  const spl_rel_db = new Array(grid.length);
  const spl_abs_db = new Array(grid.length);
  const excursion_m = new Array(grid.length);
  const excursion_peak_m = new Array(grid.length);
  const velocity_m_s = new Array(grid.length);
  const impedance = new Array(grid.length);
  const air_velocity_m_s = new Array(grid.length);
  const air_velocity_rear_m_s = new Array(grid.length);
  const group_delay_ms = new Array(grid.length);
  const power_elec_w = new Array(grid.length);
  const power_acoustic_w = new Array(grid.length);
  const hMag = new Array(grid.length);
  let maxH = 0;

  const diags = vented.collectDiagnostics();

  for (let i = 0; i < grid.length; i++) {
    const f = grid[i];
    const s = solveAt(f, excNorm, p, eff, env);
    hMag[i] = Math.hypot(s.p_phasor.re, s.p_phasor.im);
    if (hMag[i] > maxH) maxH = hMag[i];
    spl_abs_db[i] = s.spl_abs_db;
    excursion_m[i] = s.excursion_m;
    excursion_peak_m[i] = s.excursion_peak_m;
    velocity_m_s[i] = s.velocity_m_s;
    impedance[i] = s.Ze;
    air_velocity_m_s[i] = s.air_velocity_m_s;
    air_velocity_rear_m_s[i] = s.air_velocity_rear_m_s;
    power_elec_w[i] = s.power_elec_w;
    power_acoustic_w[i] = s.power_acoustic_w;
    group_delay_ms[i] = calcGroupDelayMs(f, excNorm, p, eff, env);
    diags.push(s.diagnostics);
  }

  const splFloorDb = 20 * Math.log10(SPL_FLOOR_RATIO);
  const isDegenerate = !(maxH > 0);
  for (let i = 0; i < grid.length; i++) {
    spl_rel_db[i] = isDegenerate
      ? splFloorDb
      : Math.max(splFloorDb, quantities.splRelFromAbs(spl_abs_db[i], splAbsRef));
  }

  if (isDegenerate) {
    const geom = test_case._geometry;
    const symmetric = (eff.Vr === eff.Vf)
      && samePort(geom.port_rear, geom.port_front);
    diags.messages.push({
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
    const s = solveAt(f, excNorm, p, eff, env);
    reference_points[String(f)] = {
      spl_rel_db: isDegenerate
        ? splFloorDb
        : Math.max(splFloorDb, quantities.splRelFromAbs(s.spl_abs_db, splAbsRef)),
      spl_abs_db: s.spl_abs_db,
      excursion_m: s.excursion_m,
      excursion_peak_m: s.excursion_peak_m,
      velocity_m_s: s.velocity_m_s,
      excursion_kind: RMS_DISPLACEMENT,
      impedance: s.Ze,
      air_velocity_m_s: s.air_velocity_m_s,
      air_velocity_rear_m_s: s.air_velocity_rear_m_s,
      power_elec_w: s.power_elec_w,
      power_acoustic_w: s.power_acoustic_w,
    };
    diags.push(s.diagnostics);
  }

  const resonances = [
    { freq: eff.Fb_r, type: 'port_fb_rear' },
    { freq: eff.Fb_f, type: 'port_fb_front' },
    ...findImpedancePeaks(excNorm, p, eff, env),
  ].sort((x, y) => x.freq - y.freq);

  return {
    results: {
      freq_hz: grid,
      spl_rel_db,
      spl_abs_db,
      excursion_m,
      excursion_peak_m,
      velocity_m_s,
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
    messages: diags.messages,
  };
}

module.exports = Object.freeze({
  effectiveParams, solveAt, calcGroupDelayMs, findImpedancePeaks,
  simulateBp6Parallel,
});
