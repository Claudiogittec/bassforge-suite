// BFRD-01 — Bass-reflex (dutada) — modelo completo de ordem 4 (Fase 5.0)
//
// Escopo confirmado na proposta DeepSeek msg34 (A/B), implementado nesta
// revisão (07/2026 do roadmap BFRD-01) e pendente de revisão externa:
//   A) Matriz de estado em s = jω sobre o circuito concentrado acoplado
//      cone–caixa–duto (equações abaixo), sem copiar o polinômio
//      normalizado de Small usado pelo index.html — a comparação numérica
//      contra o app é o teste, não a premissa.
//   B) Perdas da 5.0: somente resistência de RADIAÇÃO do duto Rap(ω)
//      (função da frequência) + vazamento da caixa Ql. A resistência
//      VISCOSA do duto fica para 5.1, se a comparação exigir.
//
// Equações (analogia de mobilidade/conexão, v = velocidade do cone):
//   Zap   = Rap(ω) + jω·Map
//           Map = rho0·Lp_eff/Sp_total,  Lp_eff = Lp + k·sqrt(Sp_um)
//           Rap = rho0·c0·(k·a)² / (2·Sp_total),  k = ω/c0, a = Øporta/2
//   Ybox  = 1/Rleak + jω·Cab_ac + 1/Zap        [admitância acústica, (m³/s)/Pa]
//           Cab_ac = Vb/(rho0·c0²)            [m³/Pa]
//           Rleak  = Ql/(ω_b·Cab_ac),  ω_b = 2π·Fb calculado (CONTRACT §5.4)
//           (Q_L ≡ ω_b·Cab_ac·Rleak p/ o R em paralelo com Cab; o equivalente
//           SÉRIE em ω_b é 1/(ω_b·Cab·Ql) — forma usada em sealed.js como
//           Rms adicional. Confundir as duas é o erro clássico de QL.)
//   Zm    = Rms + j(ω·Mms − 1/(ω·Cms)) + Sd²/Ybox   [impedância mecânica total]
//   Ze    = Re + jω·Le + BL²/Zm
//   I     = V/Ze;  v = BL·I/Zm;  x = v/(jω)
//   p_b   = −Sd·v/Ybox  (cone p/ frente rarefaz a câmara traseira; a força
//           Sd·p_b soma-se como carga resistiva Sd²/Ybox em Zm)
//   U_port = p_b/Zap (para fora);  U_cone = Sd·v (saindo pela frente)
//   SPL   ∝ |jω·(U_cone + U_port)/V|, normalizado em 1000 Hz (convenção
//           de free-air.js/sealed.js desta série)
//
// Fb = 1/(2π·sqrt(Map·Cab_ac)) — relação de Helmholtz com compliância
// ACÚSTICA (correção Fase 4/msg32 mantida: a versão original ÷Sd² usava a
// compliância mecânica e dava Fb ≈ 1 Hz). O campo nominal geometry.Fb é
// apenas documental: o Fb CALCULADO prevalece (msg34).
//
// Limites analíticos (testados em tests/bfrd-reference-solver.test.js):
//   Sp → 0  ⇒  1/Zap → 0  ⇒  caixa selada com o mesmo Ql
//   Vb → ∞  ⇒  Cab_ac → ∞ ⇒  p_b → 0  ⇒  free-air (α → 0)
//
// Referência: CONTRACT v1.0 §5.4; SPEC v1.0.1 §3.2. Independência: não
// importa src/ (Node core apenas, via consistency.js).

'use strict';

const C = require('../consistency.js');
const { RMS_DISPLACEMENT } = require('../conventions.js');

// ─────────────────────────────────────────────────────────────────────────────
// Geometria do duto: área total, inertância acústica e raio por duto
// ─────────────────────────────────────────────────────────────────────────────
function portMap(port, rho0) {
  const count = (port && Number.isInteger(port.count) && port.count > 0)
    ? port.count : 1;
  const dEach = port.diameter.value;
  const SpEach = Math.PI * Math.pow(dEach / 2, 2); // m² por duto
  const Sp = SpEach * count; // m² total (dutos idênticos em paralelo)
  const Lp = port.length.value;
  const k  = port.k_factor;
  const Lp_eff = Lp + k * Math.sqrt(SpEach);
  // Dutos idênticos em paralelo: inertância total = inertância de um / count
  // = rho0·Lp_eff/Sp_total.
  const Map = (rho0 * Lp_eff) / Sp; // kg/m⁴
  return { Sp, SpEach, count, Lp, Lp_eff, Map, a_each: dEach / 2 };
}

function calcFb(port, Vb_m3, rho0, c0 /* , Sd_m2 — não usado: Helmholtz é acústico */) {
  const { Map } = portMap(port, rho0);
  const Cab_ac = Vb_m3 / (rho0 * c0 * c0);
  return 1 / (2 * Math.PI * Math.sqrt(Map * Cab_ac));
}

// Resistência de radiação acústica do conjunto de dutos (pistão em baffle,
// ka << 1): Rap = rho0·c0·(k·a)²/(2·Sp_total). Por duto em paralelo o
// numerador usa o raio individual e o denominador a área total.
function portRadiationResistance(f_Hz, port, rho0, c0) {
  const w = 2 * Math.PI * f_Hz;
  const ka = (w / c0) * port.a_each;
  return (rho0 * c0 * ka * ka) / (2 * port.Sp);
}

// ─────────────────────────────────────────────────────────────────────────────
// Parâmetros efetivos do sistema vented
// ─────────────────────────────────────────────────────────────────────────────
function effectiveParams(p, derived, geometry, env) {
  const Vb = geometry.Vb.value;
  const Cab_ac = Vb / (env.rho0 * env.c0 * env.c0); // m³/Pa (acústica)
  const Cab_mech = Cab_ac * p.Sd * p.Sd; // m/N (vista pelo cone; p/ relatório)
  const port = portMap(geometry.port, env.rho0);
  const Fb = calcFb(geometry.port, Vb, env.rho0, env.c0);
  const Ql = (geometry.Ql && typeof geometry.Ql.value === 'number')
    ? geometry.Ql.value : 7.0; // CONTRACT §5.4 (default)
  const Rleak_ac = Ql / (2 * Math.PI * Fb * Cab_ac); // Pa·s/m³ (paralelo)
  // ⚠ NÃO UNIFORMIZAR com physics/sealed.js.
  // Aqui o vazamento é PARALELO à compliância ACOSTICA da câmara
  // (Q_L = ωb·Cab_ac·Rleak ⇒ Rleak = Ql/(ωb·Cab_ac)). É o que preserva o
  // segundo pólo e o duplo pico de |Ze|. Em sealed.js a mesma perda entra em
  // SÉRIE como Rms adicional porque lá a câmara é vista mecanicamente.
  // Ver o comentário cruzado em physics/sealed.js (Fase 5.0/5.0.1).
  return {
    Cab_ac,
    Cab_mech,
    Cab: Cab_mech, // compat.: esboço Fase 4 expunha a compliância mecânica
    Vb,
    port,
    Fb,
    Ql,
    Rleak_ac,
    alpha: derived.Vas / Vb,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Solução complexa em s = jω para uma frequência
// ─────────────────────────────────────────────────────────────────────────────
function solveAt(f_Hz, V, p, eff, env) {
  const w = 2 * Math.PI * f_Hz;
  const Rap = portRadiationResistance(f_Hz, eff.port, env.rho0, env.c0);
  // Zap = Rap + jω·Map ; 1/Zap:
  const zapRe = Rap, zapIm = w * eff.port.Map;
  const zapMag2 = zapRe * zapRe + zapIm * zapIm;
  const yPortRe = zapRe / zapMag2, yPortIm = -zapIm / zapMag2;
  // Ybox = 1/Rleak + jω·Cab_ac + 1/Zap
  const yRe = 1 / eff.Rleak_ac + yPortRe;
  const yIm = w * eff.Cab_ac + yPortIm;
  const yMag2 = yRe * yRe + yIm * yIm;
  // Carga mecânica Sd²/Ybox:
  const Sd2 = p.Sd * p.Sd;
  const loadRe = (Sd2 * yRe) / yMag2;
  const loadIm = -(Sd2 * yIm) / yMag2;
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
  // BL·I/Zm:
  const biRe = p.BL * iRe, biIm = p.BL * iIm;
  const vRe = (biRe * zmRe + biIm * zmIm) / zmMag2;
  const vIm = (biIm * zmRe - biRe * zmIm) / zmMag2;
  const xRe = vIm / w, xIm = -vRe / w; // v/(jω)
  // p_b = −Sd·v/Ybox (sinal: v p/ frente aumenta V_rear → rarefação)
  const svRe = p.Sd * vRe, svIm = p.Sd * vIm;
  const pbRe = -(svRe * yRe + svIm * yIm) / yMag2;
  const pbIm = -(svIm * yRe - svRe * yIm) / yMag2;
  // U_port = p_b/Zap ; U_cone = Sd·v ; U_tot = U_cone + U_port
  const upRe = (pbRe * zapRe + pbIm * zapIm) / zapMag2;
  const upIm = (pbIm * zapRe - pbRe * zapIm) / zapMag2;
  const utRe = svRe + upRe, utIm = svIm + upIm;
  // H_spl ∝ jω·U_tot/V  (pressão de campo distante por volt, forma complexa)
  const hRe = (-w * utIm) / V, hIm = (w * utRe) / V;
  // Resistência de radiação do cone (área Sd) p/ potência acústica:
  const aCone = Math.sqrt(p.Sd / Math.PI);
  const rRadCone = (env.rho0 * env.c0 * Math.pow((w / env.c0) * aCone, 2)) / (2 * p.Sd);
  return {
    Ze: { re: zeRe, im: zeIm },
    Zm: { re: zmRe, im: zmIm },
    x_m: Math.hypot(xRe, xIm),
    U_cone: { re: svRe, im: svIm },
    U_port: { re: upRe, im: upIm },
    U_tot: { re: utRe, im: utIm },
    H: { re: hRe, im: hIm },
    Rap,
    air_velocity_m_s: Math.hypot(upRe, upIm) / eff.port.Sp,
    power_elec_w: (V * V * p.Re) / zeMag2,
    power_acoustic_w:
      0.5 * Rap * (upRe * upRe + upIm * upIm) +
      0.5 * rRadCone * (svRe * svRe + svIm * svIm),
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

// Picos locais de |Ze| em varredura log (em vented há dois, com vale ~Fb).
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
// Simulação vented completa (Fase 5.0)
// ─────────────────────────────────────────────────────────────────────────────
function simulateVented({ driver, environment, test_case, derived }) {
  const p = {
    Fs: driver.params.Fs.value, Re: driver.params.Re.value,
    Qes: driver.params.Qes.value, Qms: driver.params.Qms.value,
    Mms: driver.params.Mms.value, Sd: driver.params.Sd.value,
    Xmax: driver.params.Xmax.value, Le: driver.params.Le.value,
    BL: driver.params.BL.value,
    // Campos derivados injetados na convenção dos helpers (como sealed.js
    // recebe `eff` com Rms/Cms): reusamos derived via objeto p estendido.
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
  findImpedancePeaks, simulateVented,
});
