// BFRD-01 — Bandpass 4ª ordem (BP4) — modelo completo (Fase 5.1)
//
// Escopo espelhado na Fase 5.0 vented (msg34 A/B), aplicado autonomamente
// à bp4 (revisão externa DeepSeek pendente desde a msg35; aviso na msg36):
//   A) Matriz/circuito concentrado em s = jω sobre o sistema acoplado
//      cone–câmara traseira selada–câmara frontal dutada, sem copiar o
//      motor do index.html — a comparação numérica contra o app é o teste.
//   B) Perdas: somente radiação do duto Rap(ω) + vazamento Ql das câmaras.
//      DIVERGÊNCIA SISTEMÁTICA REGISTRADA vs index.html: o motor BP do app
//      usa Rapf = ωb·Map/Qp com Qp=60 fixo (≈314 Pa·s/m³ @Fb na geometria
//      Ø80 de referência), enquanto aqui Rap(ω) é a resistência de
//      radiação pura (≈82 Pa·s/m³ @Fb). O Δ resultante concentra-se perto
//      de Fb (altura do pico de banda / velocidade no duto) e é quantificado
//      nos testes com tolerâncias declaradas — não absorvido em silêncio.
//
// Equações (analogia mecânica; v = velocidade do cone, frente positiva):
//   Traseira selada:  Yr = 1/Rleak_r + jω·Cab_r,  Zr = 1/Yr
//     Cab_r  = V_rear/(rho0·c0²)              [acústica, m³/Pa]
//     Rleak_r = Ql/(ωcR·Cab_r), ωcR = 2π·Fs·√(1+Vas/V_rear)  (ressonância
//     do sistema selado traseiro — mesma convenção Gar do motor BP do app;
//     Ql default 7, CONTRACT §5.5)
//   Frontal dutada:  Yf = 1/Rleak_f + jω·Cab_f + 1/Zap_f,  Zf = 1/Yf
//     Cab_f  = V_front/(rho0·c0²)
//     Zap_f  = Rap(ω) + jω·Map_f   (Map_f/Rap de physics/vented.js)
//     Rleak_f = Ql/(ωb·Cab_f), ωb = 2π·Fb calculado (Helmholtz Map_f·Cab_f)
//   Carga mecânica:  Zm = Rms + j(ω·Mms − 1/(ω·Cms)) + Sd²·(Zr + Zf)
//   Ze = Re + jω·Le + BL²/Zm;  I = V/Ze;  v = BL·I/Zm;  x = v/(jω)
//   p_f = Sd·v/Zf⁻¹ = (Sd·v)·Zf   (pressão da câmara frontal)
//   U_port = p_f/Zap_f            (ÚNICA radiação externa: traseira selada)
//   SPL ∝ |jω·U_port/V|, normalizado em 1000 Hz (convenção da série)
//
// Fb calculado (Map_f·Cab_f) prevalece sobre geometry.Fb nominal
// (precedente msg34/errata v1.0.1 §11: a fórmula prevalece).
//
// Limites analíticos (testados em tests/bfrd-reference-solver.test.js):
//   V_rear → ∞ ⇒ Zr → 0 ⇒ vented com Vb = V_front (mesmo |Ze|/SPL; o sinal
//                 de U_port difere por π do vented — magnitude idêntica)
//   Sp → 0     ⇒ frontal selada ⇒ sealed com Veq = Vr·Vf/(Vr+Vf)
//                 (compliâncias traseira+frontal em série p/ o cone)
//
// Referência: CONTRACT v1.0 §5.5; SPEC v1.0.1 §3.2. Independência: não
// importa src/ (apenas physics/vented.js desta série + Node core).

'use strict';

const C = require('../consistency.js');
const { RMS_DISPLACEMENT } = require('../conventions.js');
const vented = require('./vented.js');

const portMap = vented.portMap;
const calcFb = vented.calcFb;
const portRadiationResistance = vented.portRadiationResistance;

// ─────────────────────────────────────────────────────────────────────────────
// Parâmetros efetivos do sistema bp4
// ─────────────────────────────────────────────────────────────────────────────
function effectiveParams(p, derived, geometry, env) {
  const Vr = geometry.V_rear.value;
  const Vf = geometry.V_front.value;
  const Cab_r_ac = Vr / (env.rho0 * env.c0 * env.c0); // m³/Pa
  const Cab_f_ac = Vf / (env.rho0 * env.c0 * env.c0); // m³/Pa
  const port = portMap(geometry.port, env.rho0);
  const Fb = calcFb(geometry.port, Vf, env.rho0, env.c0);
  const Ql = (geometry.Ql && typeof geometry.Ql.value === 'number')
    ? geometry.Ql.value : 7.0; // CONTRACT §5.5 (default)
  const fcR = p.Fs * Math.sqrt(1 + derived.Vas / Vr); // ressonância traseira selada
  const Rleak_r_ac = Ql / (2 * Math.PI * fcR * Cab_r_ac); // paralelo, em ωcR
  const Rleak_f_ac = Ql / (2 * Math.PI * Fb * Cab_f_ac);  // paralelo, em ωb
  return {
    Vr, Vf,
    Cab_r_ac, Cab_f_ac,
    port,
    Fb, fcR,
    Ql,
    Rleak_r_ac, Rleak_f_ac,
    alphaR: derived.Vas / Vr,
    alphaF: derived.Vas / Vf,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Solução complexa em s = jω para uma frequência
// ─────────────────────────────────────────────────────────────────────────────
function solveAt(f_Hz, V, p, eff, env) {
  const w = 2 * Math.PI * f_Hz;
  const Rap = portRadiationResistance(f_Hz, eff.port, env.rho0, env.c0);
  // Zap_f = Rap + jω·Map ; 1/Zap:
  const zapRe = Rap, zapIm = w * eff.port.Map;
  const zapMag2 = zapRe * zapRe + zapIm * zapIm;
  const yPortRe = zapRe / zapMag2, yPortIm = -zapIm / zapMag2;
  // Yf = 1/Rleak_f + jω·Cab_f + 1/Zap ; Zf = 1/Yf
  const yfRe = 1 / eff.Rleak_f_ac + yPortRe;
  const yfIm = w * eff.Cab_f_ac + yPortIm;
  const yfMag2 = yfRe * yfRe + yfIm * yfIm;
  const zfRe = yfRe / yfMag2, zfIm = -yfIm / yfMag2;
  // Yr = 1/Rleak_r + jω·Cab_r ; Zr = 1/Yr
  const yrRe = 1 / eff.Rleak_r_ac;
  const yrIm = w * eff.Cab_r_ac;
  const yrMag2 = yrRe * yrRe + yrIm * yrIm;
  const zrRe = yrRe / yrMag2, zrIm = -yrIm / yrMag2;
  // Carga mecânica Sd²·(Zr + Zf):
  const Sd2 = p.Sd * p.Sd;
  const loadRe = Sd2 * (zrRe + zfRe);
  const loadIm = Sd2 * (zrIm + zfIm);
  // Zm total:
  const zmRe = p.Rms + loadRe;
  const zmIm = (w * p.Mms - 1 / (w * p.Cms)) + loadIm;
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
  const xRe = vIm / w, xIm = -vRe / w; // v/(jω)
  // Uc = Sd·v (p/ dentro da câmara frontal); p_f = Uc·Zf; U_port = p_f/Zap
  const ucRe = p.Sd * vRe, ucIm = p.Sd * vIm;
  const pfRe = ucRe * zfRe - ucIm * zfIm;
  const pfIm = ucRe * zfIm + ucIm * zfRe;
  const upRe = (pfRe * zapRe + pfIm * zapIm) / zapMag2;
  const upIm = (pfIm * zapRe - pfRe * zapIm) / zapMag2;
  // H_spl ∝ jω·U_port/V (só o duto frontal radia p/ o exterior)
  const hRe = (-w * upIm) / V, hIm = (w * upRe) / V;
  return {
    Ze: { re: zeRe, im: zeIm },
    Zm: { re: zmRe, im: zmIm },
    x_m: Math.hypot(xRe, xIm),
    U_cone: { re: ucRe, im: ucIm },
    U_port: { re: upRe, im: upIm },
    H: { re: hRe, im: hIm },
    Rap,
    air_velocity_m_s: Math.hypot(upRe, upIm) / eff.port.Sp,
    power_elec_w: (V * V * p.Re) / zeMag2,
    power_acoustic_w: 0.5 * Rap * (upRe * upRe + upIm * upIm),
  };
}

function calcZe(f_Hz, V, p, eff, env) {
  return solveAt(f_Hz, V, p, eff, env).Ze;
}

function calcSplRel(f_Hz, f_ref_Hz, V, p, eff, env) {
  const sF = solveAt(f_Hz, V, p, eff, env);
  const sRef = solveAt(f_ref_Hz, V, p, eff, env);
  return 20 * Math.log10(
    Math.hypot(sF.H.re, sF.H.im) / Math.hypot(sRef.H.re, sRef.H.im));
}

function calcExcursion(f_Hz, V, p, eff, env) {
  return solveAt(f_Hz, V, p, eff, env).x_m;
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

// Picos locais de |Ze| em varredura log (bp4: dois picos, vale na banda).
function findImpedancePeaks(V, p, eff, env) {
  const peaks = [];
  const N = 400, a = Math.log10(5), b = Math.log10(500);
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

// ─────────────────────────────────────────────────────────────────────────────
// Simulação bp4 completa (Fase 5.1)
// ─────────────────────────────────────────────────────────────────────────────
function simulateBp4({ driver, environment, test_case, derived }) {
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
  const fRef = 1000;
  const sRef = solveAt(fRef, V, p, eff, env);
  const hRef = Math.hypot(sRef.H.re, sRef.H.im);

  const spl_rel_db = new Array(grid.length);
  const excursion_m = new Array(grid.length);
  const impedance = new Array(grid.length);
  const air_velocity_m_s = new Array(grid.length);
  const group_delay_ms = new Array(grid.length);
  const power_elec_w = new Array(grid.length);
  const power_acoustic_w = new Array(grid.length);

  for (let i = 0; i < grid.length; i++) {
    const f = grid[i];
    const s = solveAt(f, V, p, eff, env);
    spl_rel_db[i] = 20 * Math.log10(Math.hypot(s.H.re, s.H.im) / hRef);
    excursion_m[i] = s.x_m;
    impedance[i] = s.Ze;
    air_velocity_m_s[i] = s.air_velocity_m_s;
    power_elec_w[i] = s.power_elec_w;
    power_acoustic_w[i] = s.power_acoustic_w;
    group_delay_ms[i] = calcGroupDelayMs(f, V, p, eff, env);
  }

  const reference_points = {};
  for (const rf of test_case.reference_frequencies) {
    const f = rf.value;
    const s = solveAt(f, V, p, eff, env);
    reference_points[String(f)] = {
      spl_rel_db: 20 * Math.log10(Math.hypot(s.H.re, s.H.im) / hRef),
      excursion_m: s.x_m,
      excursion_kind: RMS_DISPLACEMENT,
      impedance: s.Ze,
      air_velocity_m_s: s.air_velocity_m_s,
    };
  }

  const resonances = [
    { freq: eff.Fb, type: 'port_fb' },
    ...findImpedancePeaks(V, p, eff, env),
  ].sort((x, y) => x.freq - y.freq);

  return {
    results: {
      freq_hz: grid,
      spl_rel_db,
      spl_abs_db: spl_rel_db.slice(),
      excursion_m,
      impedance,
      air_velocity_m_s,
      group_delay_ms,
      power_elec_w,
      power_acoustic_w,
      excursion_kind: RMS_DISPLACEMENT,
      resonances_hz: resonances,
      reference_points,
    },
    messages: [],
  };
}

module.exports = Object.freeze({
  portMap, calcFb, portRadiationResistance, effectiveParams,
  solveAt, calcZe, calcSplRel, calcExcursion, calcGroupDelayMs,
  findImpedancePeaks, simulateBp4,
});
