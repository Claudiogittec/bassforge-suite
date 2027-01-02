// ============================================================================
// MOTOR DE OTIMIZAÇÃO FÍSICA MULTI-VARIÁVEL UNIFICADO (BP6 / BP4 / BR / SELADA)
// Busca direta sobre os modelos físicos exatos do simulador (sem DOM no loop),
// com barreira rígida de Xmax, controle de ripple, aerodinâmica de dutos e
// suporte a metas opcionais do projetista (FL, FH, F3, Volume Máximo).
// ============================================================================

const OPT_BP_N = 80;
const OPT_BP_N_COARSE = 40;
const _mkLogFreqs = (n) => {
  const arr = new Float64Array(n);
  const lMin = Math.log10(10.0);
  const lMax = Math.log10(420.0);
  for (let i = 0; i < n; i++) arr[i] = Math.pow(10.0, lMin + (i / (n - 1)) * (lMax - lMin));
  return arr;
};
const OPT_BP_FREQS = _mkLogFreqs(OPT_BP_N);
const OPT_BP_FREQS_COARSE = _mkLogFreqs(OPT_BP_N_COARSE);

function readOptimizerTargets() {
  const boxType = document.getElementById('boxType')?.value || 'bass-reflex';
  const parsePos = (id) => {
    const raw = document.getElementById(id)?.value;
    if (raw === undefined || raw === null || String(raw).trim() === '') return null;
    const v = parseFloat(raw);
    return (Number.isFinite(v) && v > 0) ? v : null;
  };
  let targetFL = parsePos('optTargetFL');
  let targetFH = (boxType === 'bp4' || boxType === 'bp6') ? parsePos('optTargetFH') : null;
  const maxVolL = parsePos('optMaxVol');
  if (targetFL !== null && targetFH !== null && targetFH <= targetFL * 1.15) {
    targetFH = null;
  }
  return { targetFL, targetFH, maxVolL };
}

function clearOptimizerTargets() {
  for (const id of ['optTargetFL', 'optTargetFH', 'optMaxVol']) {
    const el = document.getElementById(id);
    if (el) el.value = '';
  }
  updateOptimizerTargetsBadge();
}

function updateOptimizerTargetsBadge() {
  const badge = document.getElementById('optTargetsBadge');
  if (!badge) return;
  const t = readOptimizerTargets();
  const parts = [];
  if (t.targetFL && t.targetFH) parts.push(`${Math.round(t.targetFL)}–${Math.round(t.targetFH)}Hz`);
  else if (t.targetFL) parts.push(`F≥${Math.round(t.targetFL)}Hz`);
  else if (t.targetFH) parts.push(`F≤${Math.round(t.targetFH)}Hz`);
  if (t.maxVolL) parts.push(`≤${Math.round(t.maxVolL)}L`);
  if (parts.length > 0) {
    badge.textContent = parts.join(' · ');
    badge.style.display = 'inline-block';
  } else {
    badge.textContent = 'Auto';
    badge.style.display = 'inline-block';
  }
}

function syncOptimizerTargetsVisibility(boxType) {
  const panel = document.getElementById('optTargetsPanel');
  if (!panel) return;
  const isBp = (boxType === 'bp4' || boxType === 'bp6');
  const isSupported = isBp || boxType === 'bass-reflex' || boxType === 'sealed';
  panel.style.display = isSupported ? '' : 'none';
  const flLbl = document.getElementById('optTargetFLLabel');
  const fhWrap = document.getElementById('optTargetFHWrap');
  if (flLbl) flLbl.textContent = isBp ? 'FL Alvo (Hz):' : 'F3 Alvo (Hz):';
  if (fhWrap) fhWrap.style.display = isBp ? '' : 'none';
  updateOptimizerTargetsBadge();
}

function ensureOptimizerTargetsUi() {
  if (typeof document === 'undefined') return;
  const wrap = document.getElementById('autoDesignWrap');
  const btn = document.getElementById('btnAutoDesign');
  if (!wrap || !btn || document.getElementById('optTargetsPanel')) return;

  const details = document.createElement('details');
  details.id = 'optTargetsPanel';
  details.style.cssText = 'margin:3px 0 5px; border:1px solid var(--border); border-radius:4px; background:rgba(15,23,42,0.35); padding:3px 6px;';
  details.innerHTML =
    '<summary style="cursor:pointer; font-size:11px; color:var(--text-muted); display:flex; align-items:center; justify-content:space-between; user-select:none; list-style:none;">' +
      '<span>Metas do Otimizador (Opcional)</span>' +
      '<span id="optTargetsBadge" style="font-family:var(--mono); font-size:10px; color:var(--accent); opacity:0.9;">Auto</span>' +
    '</summary>' +
    '<div style="display:grid; grid-template-columns:1fr 1fr; gap:4px 6px; margin-top:5px; padding-top:4px; border-top:1px dashed var(--border);">' +
      '<div>' +
        '<label id="optTargetFLLabel" for="optTargetFL" style="display:block; font-size:10px; color:var(--text-muted); margin-bottom:2px;">FL Alvo (Hz):</label>' +
        '<input type="number" id="optTargetFL" min="15" max="200" step="1" placeholder="Auto" style="width:100%; height:22px; font-size:11px; font-family:var(--mono); padding:0 5px;">' +
      '</div>' +
      '<div id="optTargetFHWrap">' +
        '<label for="optTargetFH" style="display:block; font-size:10px; color:var(--text-muted); margin-bottom:2px;">FH Alvo (Hz):</label>' +
        '<input type="number" id="optTargetFH" min="40" max="400" step="1" placeholder="Auto" style="width:100%; height:22px; font-size:11px; font-family:var(--mono); padding:0 5px;">' +
      '</div>' +
      '<div>' +
        '<label for="optMaxVol" style="display:block; font-size:10px; color:var(--text-muted); margin-bottom:2px;">Vol. Máx (L):</label>' +
        '<input type="number" id="optMaxVol" min="5" max="2000" step="5" placeholder="Livre" style="width:100%; height:22px; font-size:11px; font-family:var(--mono); padding:0 5px;">' +
      '</div>' +
      '<div style="display:flex; align-items:flex-end;">' +
        '<button type="button" id="btnClearOptTargets" class="btn" style="width:100%; height:22px; font-size:10px; padding:0 6px;">Limpar</button>' +
      '</div>' +
    '</div>';

  const statusEl = document.getElementById('autoDesignStatus');
  if (statusEl && statusEl.parentNode === wrap) {
    wrap.insertBefore(details, statusEl);
  } else {
    wrap.appendChild(details);
  }

  const onEnter = (e) => {
    updateOptimizerTargetsBadge();
    if (e && e.key === 'Enter' && typeof runAutoDesignForCurrentState === 'function') {
      runAutoDesignForCurrentState('manual', { enableHpfIfNeeded: true });
    }
  };
  for (const id of ['optTargetFL', 'optTargetFH', 'optMaxVol']) {
    const inp = document.getElementById(id);
    if (inp) {
      inp.addEventListener('input', updateOptimizerTargetsBadge);
      inp.addEventListener('keydown', onEnter);
    }
  }
  const clrBtn = document.getElementById('btnClearOptTargets');
  if (clrBtn) clrBtn.addEventListener('click', clearOptimizerTargets);
  syncOptimizerTargetsVisibility(document.getElementById('boxType')?.value || 'bass-reflex');
}

function _optEvalHpfMag(f, fcHz) {
  if (!(fcHz > 0)) return 1.0;
  const r = f / fcHz;
  const r4 = r * r * r * r;
  return r4 / (r4 + 1.0); // LR24 magnitude
}

function _optEstimatePortFeasibility({ Vb, Fb, maxUpRms, portType, dia, nDrivers, cVal }) {
  // Estima rapidamente se existe área de duto que caiba na caixa (2 cm <= Lv <= maxSafeLv) e tenha airVel <= velLimit
  const pType = portType || 'round';
  const kEnd = (typeof portEndCorrection === 'function') ? portEndCorrection(pType) : 0.732;
  const estBcm = Math.max(24, dia * 2.54 * 1.06 + 8.0);
  const maxSafeLvM = Math.min(0.45, Math.max(0.16, (estBcm - 6.0) / 100.0));
  const w = 2.0 * Math.PI * Math.max(10.0, Fb);
  const aC = (cVal * cVal) / (w * w * Math.max(0.001, Vb / 1000.0));
  const bC = (kEnd * 2.0) / Math.sqrt(Math.PI);
  const uMin = (bC + Math.sqrt(bC * bC + 4.0 * aC * 0.025)) / (2.0 * aC);
  const uMax = (bC + Math.sqrt(bC * bC + 4.0 * aC * maxSafeLvM)) / (2.0 * aC);
  const spMin = uMin * uMin;
  const spMax = Math.max(spMin, uMax * uMax);
  // Velocidade alcançável com o maior duto que cabe em maxSafeLvM
  const bestVel = maxUpRms / Math.max(1e-6, spMax);
  const velWarn = cVal * 0.05;
  const velLim = cVal * 0.07;
  return { bestVel, velWarn, velLim, spMin, spMax, feasible: bestVel <= velLim * 1.05 && spMax >= spMin };
}

function _optEvalBandPassCandidate(base, boxType, Vr, Vf, Fb, FbVr, coarse = false) {
  if (typeof buildBandPassAcousticModel !== 'function' || typeof evalBandPassFrequency !== 'function') return null;
  const fArr = coarse ? OPT_BP_FREQS_COARSE : OPT_BP_FREQS;
  const nPts = fArr.length;
  const m = buildBandPassAcousticModel({
    boxType,
    Fs: base.Fs,
    Qms: base.Qms,
    Qes: base.Qes,
    Qts: base.Qts,
    Re: base.Re,
    Le_mH: base.Le_mH,
    leExp: base.leExp,
    Vas: base.Vas,
    Sd_m2: base.Sd_m2,
    Pe: base.Pe,
    Vr,
    Vb: Vf,
    Fb,
    FbVr: boxType === 'bp6' ? FbVr : 35,
    QL: base.QL,
    Qp: 60,
    rho: base.rho,
    c: base.c
  });

  const dbs = new Float64Array(nPts);
  let peakDb = -120;
  let maxUpf = 0;
  let maxUpr = 0;
  let xPkMm = 0;
  const hpfEst = (boxType === 'bp6')
    ? Math.max(18.0, FbVr * 0.78)
    : Math.max(18.0, m.fcR * 0.74);

  for (let i = 0; i < nPts; i++) {
    const f = fArr[i];
    const ev = evalBandPassFrequency(m, f);
    const db = 20.0 * Math.log10(Math.max(1e-6, Math.hypot(ev.H_re, ev.H_im)));
    dbs[i] = db;
    if (db > peakDb) peakDb = db;
    const hpfMag = _optEvalHpfMag(f, hpfEst);
    const xMm = (ev.Uc_mag / (2.0 * Math.PI * f * base.Sd_m2)) * 1000.0 * hpfMag;
    if (xMm > xPkMm) xPkMm = xMm;
    const upfEff = ev.Upf_mag * hpfMag;
    const uprEff = ev.Upr_mag * hpfMag;
    if (upfEff > maxUpf) maxUpf = upfEff;
    if (uprEff > maxUpr) maxUpr = uprEff;
  }

  const thresh = peakDb - 3.0;
  let fL = fArr[0], fH = fArr[nPts - 1];
  let idxL = 0, idxH = nPts - 1;
  for (let i = 1; i < nPts; i++) {
    if (dbs[i - 1] < thresh && dbs[i] >= thresh) {
      const frac = (thresh - dbs[i - 1]) / Math.max(1e-9, dbs[i] - dbs[i - 1]);
      fL = fArr[i - 1] * Math.pow(fArr[i] / fArr[i - 1], frac);
      idxL = i;
      break;
    }
  }
  for (let i = nPts - 1; i >= 1; i--) {
    if (dbs[i - 1] >= thresh && dbs[i] < thresh) {
      const frac = (dbs[i - 1] - thresh) / Math.max(1e-9, dbs[i - 1] - dbs[i]);
      fH = fArr[i - 1] * Math.pow(fArr[i] / fArr[i - 1], frac);
      idxH = i - 1;
      break;
    }
  }
  if (fH <= fL * 1.05) return null;

  // Mede o vale real mais fundo dentro da banda passante (evita resposta em "M" com buraco no meio)
  let minInside = peakDb;
  const innerStart = Math.min(idxH, idxL + 2);
  const innerEnd = Math.max(innerStart, idxH - 2);
  for (let i = innerStart; i <= innerEnd; i++) {
    if (dbs[i] < minInside) minInside = dbs[i];
  }
  const f0 = Math.sqrt(fL * fH);
  const ev0 = evalBandPassFrequency(m, f0);
  const paCenterDb = 20.0 * Math.log10(Math.max(1e-6, Math.hypot(ev0.H_re, ev0.H_im)));
  const dipDb = Math.max(0.0, peakDb - minInside);
  const rippleDb = Math.max(dipDb, Math.max(0.0, peakDb - paCenterDb));
  const octaves = Math.log2(fH / fL);

  const portF = _optEstimatePortFeasibility({
    Vb: Vf, Fb, maxUpRms: maxUpf / Math.SQRT2,
    portType: base.portType, dia: base.dia, nDrivers: base.nDrivers, cVal: base.c
  });
  const portR = (boxType === 'bp6') ? _optEstimatePortFeasibility({
    Vb: Vr, Fb: FbVr, maxUpRms: maxUpr / Math.SQRT2,
    portType: base.portType, dia: base.dia, nDrivers: base.nDrivers, cVal: base.c
  }) : { bestVel: 0, velWarn: base.c * 0.05, velLim: base.c * 0.07, feasible: true };

  return {
    Vr, Vf, Fb, FbVr,
    fL, fH, f0, octaves, peakDb, paCenterDb, rippleDb,
    xPkMm,
    maxVelEst: Math.max(portF.bestVel, portR.bestVel),
    portsFeasible: portF.feasible && portR.feasible,
    totVol: Vr + Vf
  };
}

function optimizeBp6Physics(base, profile, targets) {
  const nD = base.nDrivers;
  const dia = base.dia;
  const minVf = nD * (dia >= 18 ? 48 : (dia >= 15 ? 30 : (dia >= 12 ? 18 : (dia >= 10 ? 15 : (dia >= 8 ? 12 : 6)))));
  const minVr = minVf * 1.45;
  const isTrapBp6 = (typeof document !== 'undefined' && document.getElementById('wlShape')?.value === 'trapezoidal');
  const minTotBp6Base = nD * (dia >= 21 ? 260 : (dia >= 18 ? 205 : (dia >= 15 ? 112 : (dia >= 12 ? 66 : (dia >= 10 ? 40 : (dia >= 8 ? 26 : 12))))));
  const minTotBp6 = isTrapBp6 ? Math.round(minTotBp6Base * 1.32) : minTotBp6Base;
  const userMaxVol = (targets && targets.maxVolL > 0) ? targets.maxVolL : null;
  const qScale = Math.max(0.50, Math.min(1.40, Math.pow(base.Qts / 0.36, 1.25)));
  const vasQ = base.Vas * qScale;
  const maxTotVol = userMaxVol ? Math.max(minVr + minVf + 4, userMaxVol) : Math.min(480 * nD, Math.max(minTotBp6 + 40 * nD, vasQ * 2.15));
  const maxVr = Math.min(340 * nD, userMaxVol ? (maxTotVol - minVf) : Math.min(maxTotVol - minVf, Math.max(minVr + 25 * nD, vasQ * 1.35)));
  const maxVf = Math.min(200 * nD, maxTotVol - minVr);
  if (maxVr <= minVr || maxVf <= minVf) return null;

  const hasFL = !!(targets && targets.targetFL > 0);
  const hasFH = !!(targets && targets.targetFH > 0);
  const hasTarget = hasFL || hasFH;
  const maxRipple = profile === 'spl' ? 3.2 : (profile === 'subgrave' ? 2.0 : 1.65);
  const xLim = base.Xmax_mm * 0.94;
  const velLim = base.c * 0.07;

  const scoreCand = (r) => {
    if (!r) return 1e9;
    let pen = 0;
    // Barreiras físicas rígidas (não compensáveis)
    if (r.xPkMm > xLim) pen += 5000 + Math.pow((r.xPkMm - xLim) / Math.max(1, base.Xmax_mm), 2) * 8000;
    if (r.rippleDb > maxRipple) pen += 1200 + Math.pow(r.rippleDb - maxRipple, 2) * 600;
    if (!userMaxVol && r.totVol < minTotBp6) pen += 3500 + (minTotBp6 - r.totVol) * 35;
    if (userMaxVol && r.totVol > userMaxVol + 0.5) pen += 4000 + (r.totVol - userMaxVol) * 25;
    if (!r.portsFeasible) pen += 900 + Math.max(0, r.maxVelEst - velLim) * 40;
    if (r.peakDb < -1.2) pen += 400 + Math.abs(r.peakDb + 1.2) * 120;

    const volNorm = r.totVol / Math.max(40 * nD, vasQ * 1.45);
    const velPen = Math.max(0, (r.maxVelEst - base.c * 0.05) / Math.max(1, base.c * 0.02)) * 2.5;
    const xSoft = Math.max(0, (r.xPkMm / Math.max(1, base.Xmax_mm)) - 0.85) * 4.0;

    if (hasTarget) {
      let err = 0;
      if (hasFL) err += Math.pow((r.fL - targets.targetFL) / targets.targetFL, 2) * 180.0;
      if (hasFH) err += Math.pow((r.fH - targets.targetFH) / targets.targetFH, 2) * 180.0;
      return pen + err + r.rippleDb * 1.2 + volNorm * 1.1 + velPen + xSoft;
    }

    // Modo 100% Automático Inteligente por Perfil
    if (profile === 'subgrave') {
      const fLGoal = Math.max(20, base.Fs * 0.82);
      const fLErr = Math.pow((r.fL - fLGoal) / fLGoal, 2) * 22.0;
      const bwReward = -Math.min(1.60, r.octaves) * 5.2;
      return pen + fLErr + bwReward + r.rippleDb * 2.0 + volNorm * 1.8 + velPen + xSoft;
    }
    if (profile === 'spl') {
      const gainReward = -Math.min(3.5, Math.max(-1.0, r.peakDb)) * 3.8;
      const bwReward = -Math.min(1.45, r.octaves) * 4.0;
      return pen + gainReward + bwReward + r.rippleDb * 1.1 + volNorm * 2.8 + velPen + xSoft;
    }
    // Musical: banda útil ampla (~1.45–1.65 oit.), resposta plana (ripple baixo), volume equilibrado e extensão fiel a Fs
    const fLGoal = Math.max(22, base.Fs * 0.96);
    const fLErr = Math.pow(Math.max(0, (r.fL - fLGoal * 1.08) / fLGoal), 2) * 20.0;
    const bwReward = -Math.min(1.70, r.octaves) * 7.5;
    const gainPen = Math.max(0, -r.peakDb) * 3.0 + Math.max(0, r.peakDb - 2.2) * 2.5;
    return pen + fLErr + bwReward + gainPen + r.rippleDb * 2.4 + volNorm * 0.70 + velPen + xSoft;
  };

  // Estágio 1: Grade 4D larga cobrindo regime compacto de VF (0.24–0.54 × VR), escalada por Qts
  const vrScales = [0.58, 0.80, 1.04, 1.30];
  const minVfRatioBp6 = isTrapBp6 ? 0.33 : 0.27;
  const vfRatios = isTrapBp6 ? [0.34, 0.40, 0.48, 0.56] : [0.27, 0.34, 0.43, 0.54];
  const fbrBase = hasFL ? Math.max(18, targets.targetFL * 0.94) : Math.max(18, base.Fs * 0.90);
  const fbrScales = [0.82, 0.94, 1.06, 1.18];
  const ratioCenter = (hasFL && hasFH) ? Math.max(1.65, Math.min(2.55, (targets.targetFH / targets.targetFL) * 0.72)) : 2.08;
  const fbfRatios = [
    Math.max(1.60, ratioCenter - 0.28),
    Math.max(1.65, ratioCenter - 0.10),
    Math.min(2.60, ratioCenter + 0.10),
    Math.min(2.70, ratioCenter + 0.28)
  ];

  const top = [];
  const pushTop = (cand, sc) => {
    if (top.length < 2) { top.push({ cand, sc }); top.sort((a, b) => a.sc - b.sc); }
    else if (sc < top[1].sc) { top[1] = { cand, sc }; top.sort((a, b) => a.sc - b.sc); }
  };

  for (const vs of vrScales) {
    const Vr = Math.max(minVr, Math.min(maxVr, vasQ * vs));
    for (const vfr of vfRatios) {
      const Vf = Math.max(minVf, Math.min(maxVf, Vr * vfr));
      if (Vr + Vf > maxTotVol + 1.0) continue;
      for (const frs of fbrScales) {
        const FbVr = Math.max(18, Math.min(85, fbrBase * frs));
        for (const ffr of fbfRatios) {
          const Fb = Math.max(FbVr * 1.55, Math.min(180, FbVr * ffr));
          const ev = _optEvalBandPassCandidate(base, 'bp6', Vr, Vf, Fb, FbVr, true);
          if (!ev) continue;
          pushTop(ev, scoreCand(ev));
        }
      }
    }
  }
  if (top.length === 0) return null;

  // Estágio 2: Refino coordenado local (3 passos decrescentes) nos Top-2 em grade fina
  let best = null;
  for (const seed of top) {
    let cur = _optEvalBandPassCandidate(base, 'bp6', seed.cand.Vr, seed.cand.Vf, seed.cand.Fb, seed.cand.FbVr, false) || seed.cand;
    let curSc = scoreCand(cur);
    for (const frac of [0.14, 0.06, 0.025]) {
      let improved = true;
      let iter = 0;
      while (improved && iter < 3) {
        improved = false;
        iter++;
        const steps = [
          [cur.Vr * frac, 0, 0, 0], [-cur.Vr * frac, 0, 0, 0],
          [0, cur.Vf * frac, 0, 0], [0, -cur.Vf * frac, 0, 0],
          [0, 0, cur.Fb * frac, 0], [0, 0, -cur.Fb * frac, 0],
          [0, 0, 0, cur.FbVr * frac], [0, 0, 0, -cur.FbVr * frac]
        ];
        for (const [dVr, dVf, dFb, dFbVr] of steps) {
          const nVr = Math.max(minVr, Math.min(maxVr, cur.Vr + dVr));
          const nVf = Math.max(minVf, nVr * minVfRatioBp6, Math.min(maxVf, cur.Vf + dVf));
          const nFbVr = Math.max(18, Math.min(90, cur.FbVr + dFbVr));
          const nFb = Math.max(nFbVr * 1.50, Math.min(190, cur.Fb + dFb));
          if (nVr + nVf > maxTotVol + 1.0) continue;
          const ev = _optEvalBandPassCandidate(base, 'bp6', nVr, nVf, nFb, nFbVr);
          if (!ev) continue;
          const sc = scoreCand(ev);
          if (sc < curSc - 1e-4) {
            cur = ev;
            curSc = sc;
            improved = true;
          }
        }
      }
    }
    if (!best || curSc < best.sc) best = { cand: cur, sc: curSc };
  }

  const w = best.cand;
  const tagBase = hasTarget
    ? 'BP6 Alvo'
    : (profile === 'subgrave' ? 'BP6 Subgrave Otimizada' : (profile === 'spl' ? 'BP6 SPL Otimizada' : 'BP6 Paralela Otimizada'));
  return {
    Vb: Math.round(w.Vf * 10) / 10,
    Vr: Math.round(w.Vr * 10) / 10,
    Fb: Math.round(w.Fb * 10) / 10,
    FbVr: Math.round(w.FbVr * 10) / 10,
    alignTag: `${tagBase} (${w.fL.toFixed(0)}–${w.fH.toFixed(0)}Hz · ${w.octaves.toFixed(2)} oit.)`,
    optMetrics: { fL: w.fL, fH: w.fH, octaves: w.octaves, rippleDb: w.rippleDb, peakDb: w.peakDb, xPkMm: w.xPkMm }
  };
}

function optimizeBp4Physics(base, profile, targets) {
  const nD = base.nDrivers;
  const dia = base.dia;
  const minVf = nD * (dia >= 18 ? 45 : (dia >= 15 ? 28 : (dia >= 12 ? 16 : (dia >= 10 ? 11 : (dia >= 8 ? 8 : 4)))));
  const minVr = minVf * 1.15;
  const minTotBp4 = nD * (dia >= 21 ? 235 : (dia >= 18 ? 185 : (dia >= 15 ? 105 : (dia >= 12 ? 64 : (dia >= 10 ? 38 : (dia >= 8 ? 24 : 10))))));
  const userMaxVol = (targets && targets.maxVolL > 0) ? targets.maxVolL : null;
  const maxTotVol = userMaxVol ? Math.max(minVr + minVf + 4, userMaxVol) : Math.min(440 * nD, Math.max(minTotBp4 + 40 * nD, base.Vas * 2.1));
  const maxVr = Math.min(340 * nD, maxTotVol - minVf);
  const maxVf = Math.min(240 * nD, maxTotVol - minVr);
  if (maxVr <= minVr || maxVf <= minVf) return null;

  const hasFL = !!(targets && targets.targetFL > 0);
  const hasFH = !!(targets && targets.targetFH > 0);
  const hasTarget = hasFL || hasFH;
  const maxRipple = profile === 'spl' ? 3.5 : (profile === 'subgrave' ? 1.8 : 1.5);
  const xLim = base.Xmax_mm * 0.94;
  const velLim = base.c * 0.07;

  // Semente Geddes
  const cfg = (profile === 'subgrave') ? { S: 0.707, Pa: -1.5 } : (profile === 'spl' ? { S: 0.55, Pa: 2.5 } : { S: 0.707, Pa: 0.0 });
  const vfSeed = Math.max(minVf, Math.min(maxVf, Math.pow(2.0 * cfg.S * base.Qts, 2) * base.Vas));
  const Bcoef = Math.pow(10.0, -cfg.Pa / 40.0);
  const qtcSeed = Math.max(base.Qts * 1.12, 1.0 / (2.0 * cfg.S * Bcoef));
  const vrSeed = Math.max(minVr, Math.min(maxVr, base.Vas / Math.max(0.18, Math.pow(qtcSeed / base.Qts, 2) - 1.0)));
  const fbSeed = base.Fs * Math.sqrt(1.0 + base.Vas / vrSeed);

  const scoreCand = (r) => {
    if (!r) return 1e9;
    let pen = 0;
    if (r.xPkMm > xLim) pen += 5000 + Math.pow((r.xPkMm - xLim) / Math.max(1, base.Xmax_mm), 2) * 8000;
    if (r.rippleDb > maxRipple) pen += 1200 + Math.pow(r.rippleDb - maxRipple, 2) * 600;
    if (!userMaxVol && r.totVol < minTotBp4) pen += 3500 + (minTotBp4 - r.totVol) * 35;
    if (userMaxVol && r.totVol > userMaxVol + 0.5) pen += 4000 + (r.totVol - userMaxVol) * 25;
    if (!r.portsFeasible) pen += 900 + Math.max(0, r.maxVelEst - velLim) * 40;
    const volNorm = r.totVol / Math.max(35 * nD, base.Vas * 1.35);
    const velPen = Math.max(0, (r.maxVelEst - base.c * 0.05) / Math.max(1, base.c * 0.02)) * 2.5;
    if (hasTarget) {
      let err = 0;
      if (hasFL) err += Math.pow((r.fL - targets.targetFL) / targets.targetFL, 2) * 180.0;
      if (hasFH) err += Math.pow((r.fH - targets.targetFH) / targets.targetFH, 2) * 180.0;
      return pen + err + r.rippleDb * 1.2 + volNorm * 1.0 + velPen;
    }
    if (profile === 'subgrave') {
      return pen + (r.fL / Math.max(15, base.Fs)) * 12.0 - Math.min(1.5, r.octaves) * 4.5 + r.rippleDb * 1.8 + volNorm * 1.8 + velPen;
    }
    if (profile === 'spl') {
      return pen - Math.min(4.0, r.peakDb) * 3.5 - Math.min(1.3, r.octaves) * 3.0 + r.rippleDb * 1.0 + volNorm * 2.5 + velPen;
    }
    return pen - Math.min(1.55, r.octaves) * 6.0 + Math.max(0, -r.peakDb - 0.5) * 2.5 + r.rippleDb * 2.2 + volNorm * 2.0 + velPen;
  };

  let best = null;
  for (const svr of [0.65, 0.85, 1.0, 1.25, 1.55]) {
    const Vr = Math.max(minVr, Math.min(maxVr, vrSeed * svr));
    for (const svf of [0.55, 0.78, 1.0, 1.28]) {
      const Vf = Math.max(minVf, Math.min(maxVf, vfSeed * svf));
      if (Vr + Vf > maxTotVol + 1.0) continue;
      const fcR = base.Fs * Math.sqrt(1.0 + base.Vas / Vr);
      for (const sfb of [0.85, 1.0, 1.15, 1.32]) {
        const Fb = Math.max(25, Math.min(150, fcR * sfb));
        const ev = _optEvalBandPassCandidate(base, 'bp4', Vr, Vf, Fb, 35);
        if (!ev) continue;
        const sc = scoreCand(ev);
        if (!best || sc < best.sc) best = { cand: ev, sc };
      }
    }
  }
  if (!best) return null;

  let cur = best.cand, curSc = best.sc;
  for (const frac of [0.12, 0.05, 0.02]) {
    for (let iter = 0; iter < 3; iter++) {
      let moved = false;
      for (const [dVr, dVf, dFb] of [
        [cur.Vr * frac, 0, 0], [-cur.Vr * frac, 0, 0],
        [0, cur.Vf * frac, 0], [0, -cur.Vf * frac, 0],
        [0, 0, cur.Fb * frac], [0, 0, -cur.Fb * frac]
      ]) {
        const nVr = Math.max(minVr, Math.min(maxVr, cur.Vr + dVr));
        const nVf = Math.max(minVf, Math.min(maxVf, cur.Vf + dVf));
        const nFb = Math.max(22, Math.min(160, cur.Fb + dFb));
        if (nVr + nVf > maxTotVol + 1.0) continue;
        const ev = _optEvalBandPassCandidate(base, 'bp4', nVr, nVf, nFb, 35);
        if (!ev) continue;
        const sc = scoreCand(ev);
        if (sc < curSc - 1e-4) { cur = ev; curSc = sc; moved = true; }
      }
      if (!moved) break;
    }
  }
  const tagBase = hasTarget
    ? 'BP4 Alvo'
    : (profile === 'subgrave' ? 'BP4 Estendida Otimizada' : (profile === 'spl' ? 'BP4 SPL Otimizada' : 'BP4 Otimizada'));
  return {
    Vb: Math.round(cur.Vf * 10) / 10,
    Vr: Math.round(cur.Vr * 10) / 10,
    Fb: Math.round(cur.Fb * 100) / 100,
    FbVr: 0,
    alignTag: `${tagBase} (${cur.fL.toFixed(0)}–${cur.fH.toFixed(0)}Hz · ${cur.octaves.toFixed(2)} oit.)`,
    optMetrics: { fL: cur.fL, fH: cur.fH, octaves: cur.octaves, rippleDb: cur.rippleDb, peakDb: cur.peakDb, xPkMm: cur.xPkMm }
  };
}

function optimizeBassReflexPhysics(base, profile, targets) {
  if (typeof analyzeTransferAlignment !== 'function') return null;
  const nD = base.nDrivers;
  const dia = base.dia;
  const minVb = Math.max(
    nD * (dia >= 21 ? 140 : (dia >= 18 ? 115 : (dia >= 15 ? 65 : (dia >= 12 ? 30 : (dia >= 10 ? 16 : (dia >= 8 ? 8 : 4)))))),
    base.Vas * 0.25
  );
  const userMaxVol = (targets && targets.maxVolL > 0) ? targets.maxVolL : null;
  const maxVb = userMaxVol
    ? Math.max(minVb + 2, userMaxVol)
    : Math.min(360 * nD, Math.max(80 * nD, base.Vas * 2.2));
  const hasF3 = !!(targets && targets.targetFL > 0);
  const qc = Math.max(0.20, Math.min(0.68, base.Qts));
  const vbSeed = (qc <= 0.38)
    ? (15.0 * Math.pow(qc, 2.87) * base.Vas)
    : Math.min(1.65 * base.Vas, 20.0 * Math.pow(qc, 2.87) * base.Vas);
  const fbSeed = Math.max(18.0, 0.42 * Math.pow(qc, -0.9) * base.Fs);
  const maxRipple = profile === 'spl' ? 4.5 : (profile === 'subgrave' ? 3.0 : 2.2);
  const xLim = base.Xmax_mm * 0.96;

  const evalBr = (Vb, Fb) => {
    const alpha = base.Vas / Math.max(0.5, Vb);
    const h = Fb / base.Fs;
    const h2 = h * h;
    const A = 1.0 / (base.QL * h) + 1.0 / base.Qts;
    const B = (1.0 + alpha) / h2 + 1.0 / (base.Qts * base.QL * h) + 1.0;
    const C = 1.0 / (base.QL * h) + 1.0 / (base.Qts * h2);
    const D = 1.0 / h2;
    const hpfEst = Math.max(16, Fb * 0.74);
    const rhoC2 = base.rho * base.c * base.c;
    const cas = (base.Vas / 1000.0) / rhoC2;
    const ws = 2.0 * Math.PI * base.Fs;
    const mas = 1.0 / (ws * ws * cas);
    const rae = (ws * mas) / base.Qes;
    const pgPk = Math.sqrt(2.0 * base.Pe * rae);
    const fArr = OPT_BP_FREQS_COARSE;
    const nPts = fArr.length;
    let peakDb = -120;
    let maxXpkMm = 0;
    let maxUp = 0;
    let prevDb = -120;
    let f3Exact = 0;
    for (let i = 0; i < nPts; i++) {
      const f = fArr[i];
      const fn = f / base.Fs;
      const fn2 = fn * fn;
      const fn4 = fn2 * fn2;
      const reD = fn4 - B * fn2 + D;
      const imD = -A * fn2 * fn + C * fn;
      const den = Math.max(1e-18, Math.hypot(reD, imD));
      const mag = fn4 / den;
      const db = 20.0 * Math.log10(Math.max(1e-6, mag));
      if (db > peakDb) peakDb = db;
      if (i > 0 && f3Exact === 0 && prevDb < -3.0 && db >= -3.0) {
        const frac = (-3.0 - prevDb) / Math.max(1e-9, db - prevDb);
        f3Exact = fArr[i - 1] * Math.pow(f / fArr[i - 1], frac);
      }
      prevDb = db;
      if (f <= 260) {
        const hpfMag = _optEvalHpfMag(f, hpfEst);
        const numCRe = -fn2 + h2;
        const numCIm = (fn * h) / base.QL;
        const uCMag = (pgPk / (ws * mas)) * (Math.hypot(numCRe, numCIm) / den) * hpfMag;
        const xMm = (uCMag / (2.0 * Math.PI * f * base.Sd_m2)) * 1000.0;
        if (xMm > maxXpkMm) maxXpkMm = xMm;
        const uPMag = (pgPk / (ws * mas)) * (h2 / den) * hpfMag;
        if (uPMag > maxUp) maxUp = uPMag;
      }
    }
    if (!(f3Exact > 0)) f3Exact = base.Fs;
    const pk = Math.max(0, peakDb);
    const maxUpRms = maxUp / Math.SQRT2;
    const pf = _optEstimatePortFeasibility({
      Vb, Fb, maxUpRms, portType: base.portType, dia: base.dia, nDrivers: nD, cVal: base.c
    });
    return { Vb, Fb, f3: f3Exact, pk, xpk: maxXpkMm, velEst: pf.bestVel, portOk: pf.feasible };
  };

  const scoreBr = (r) => {
    if (!r) return 1e9;
    let pen = 0;
    if (r.xpk > xLim) pen += 4000 + Math.pow((r.xpk - xLim) / Math.max(1, base.Xmax_mm), 2) * 6000;
    if (r.pk > maxRipple) pen += 1200 + Math.pow(r.pk - maxRipple, 2) * 500;
    if (userMaxVol && r.Vb > userMaxVol + 0.5) pen += 4000 + (r.Vb - userMaxVol) * 25;
    if (!r.portOk) pen += 800 + Math.max(0, r.velEst - base.c * 0.07) * 35;
    const volNorm = r.Vb / Math.max(30 * nD, base.Vas * 1.2);
    const velPen = Math.max(0, (r.velEst - base.c * 0.05) / Math.max(1, base.c * 0.02)) * 2.0;
    if (hasF3) {
      const f3Err = Math.pow((r.f3 - targets.targetFL) / targets.targetFL, 2) * 160.0;
      return pen + f3Err + r.pk * 0.8 + volNorm * 1.2 + velPen;
    }
    if (profile === 'subgrave') {
      return pen + (r.f3 / Math.max(15, base.Fs)) * 18.0 + Math.abs(r.pk - 0.5) * 1.5 + volNorm * 1.4 + velPen;
    }
    if (profile === 'spl') {
      return pen + Math.abs(r.pk - 2.4) * 3.0 + (r.f3 / Math.max(15, base.Fs)) * 6.0 + volNorm * 2.6 + velPen;
    }
    return pen + Math.abs(r.pk - 0.35) * 4.0 + (r.f3 / Math.max(15, base.Fs)) * 12.0 + volNorm * 2.0 + velPen;
  };

  let best = null;
  for (const sv of [0.55, 0.72, 0.90, 1.08, 1.30, 1.60]) {
    const Vb = Math.max(minVb, Math.min(maxVb, vbSeed * sv));
    for (const sf of [0.76, 0.88, 1.0, 1.12, 1.26]) {
      const Fb = Math.max(18.0, Math.min(base.Fs * 1.8, fbSeed * sf));
      const ev = evalBr(Vb, Fb);
      const sc = scoreBr(ev);
      if (ev && (!best || sc < best.sc)) best = { cand: ev, sc };
    }
  }
  if (!best) return null;

  let cur = best.cand, curSc = best.sc;
  for (const frac of [0.10, 0.04, 0.015]) {
    for (let iter = 0; iter < 3; iter++) {
      let moved = false;
      for (const [dV, dF] of [[cur.Vb * frac, 0], [-cur.Vb * frac, 0], [0, cur.Fb * frac], [0, -cur.Fb * frac]]) {
        const nVb = Math.max(minVb, Math.min(maxVb, cur.Vb + dV));
        const nFb = Math.max(18.0, Math.min(base.Fs * 1.85, cur.Fb + dF));
        const ev = evalBr(nVb, nFb);
        const sc = scoreBr(ev);
        if (ev && sc < curSc - 1e-4) { cur = ev; curSc = sc; moved = true; }
      }
      if (!moved) break;
    }
  }
  const tag = hasF3
    ? `Dutada Otimizada (F3=${cur.f3.toFixed(0)}Hz · +${cur.pk.toFixed(1)}dB)`
    : `Dutada ${profile === 'subgrave' ? 'EBS' : (profile === 'spl' ? 'SPL' : 'Plana')} Otimizada (+${cur.pk.toFixed(1)}dB)`;
  return {
    Vb: Math.round(cur.Vb * 10) / 10,
    Vr: 0,
    Fb: Math.round(cur.Fb * 100) / 100,
    FbVr: 0,
    alignTag: tag,
    optMetrics: { f3: cur.f3, peakDb: cur.pk, xPkMm: cur.xpk }
  };
}

function optimizeSealedPhysics(base, profile, targets) {
  const nD = base.nDrivers;
  const minVb = Math.max(2.0 * nD, nD * (base.dia >= 18 ? 45 : (base.dia >= 15 ? 25 : (base.dia >= 12 ? 12 : 5))));
  const userMaxVol = (targets && targets.maxVolL > 0) ? targets.maxVolL : null;
  const maxVb = userMaxVol ? Math.max(minVb + 1, userMaxVol) : Math.min(340 * nD, Math.max(40 * nD, base.Vas * 2.5));
  const hasF3 = !!(targets && targets.targetFL > 0);
  const qTarget = (profile === 'subgrave') ? 0.65 : (profile === 'spl' ? 0.88 : 0.7071);

  let best = null;
  for (let i = 0; i <= 40; i++) {
    const Vb = minVb * Math.pow(maxVb / minVb, i / 40);
    const alpha = base.Vas / Vb;
    const fc = base.Fs * Math.sqrt(1.0 + alpha);
    const qtc = base.Qts * Math.sqrt(1.0 + alpha);
    const t2 = 1.0 / (2.0 * qtc * qtc) - 1.0;
    const f3 = fc * Math.sqrt(t2 + Math.sqrt(t2 * t2 + 1.0));
    let pen = 0;
    if (qtc > 1.12) pen += 2000 + (qtc - 1.12) * 3000;
    if (qtc < 0.50) pen += 500 + (0.50 - qtc) * 1000;
    if (userMaxVol && Vb > userMaxVol + 0.5) pen += 4000 + (Vb - userMaxVol) * 25;
    let sc = pen;
    if (hasF3) {
      sc += Math.pow((f3 - targets.targetFL) / targets.targetFL, 2) * 160.0 + Math.abs(qtc - qTarget) * 2.0;
    } else {
      sc += Math.pow(qtc - Math.max(base.Qts * 1.12, qTarget), 2) * 50.0 + (Vb / Math.max(20 * nD, base.Vas)) * 0.5;
    }
    if (!best || sc < best.sc) best = { Vb, fc, qtc, f3, sc };
  }
  if (!best) return null;
  return {
    Vb: Math.round(best.Vb * 10) / 10,
    Vr: 0,
    Fb: Math.round(best.fc * 10) / 10,
    FbVr: 0,
    alignTag: `Selada Qtc=${best.qtc.toFixed(2)} · F3=${best.f3.toFixed(0)}Hz`,
    optMetrics: { f3: best.f3, qtc: best.qtc, fc: best.fc }
  };
}

function runPhysicsEnclosureOptimizer(params) {
  const boxType = params.boxType || 'bass-reflex';
  if (boxType === 'free-air' || boxType === 'planar') return null;
  const targets = params.targets || readOptimizerTargets();
  const hasAnyTarget = !!(targets && (targets.targetFL || targets.targetFH || targets.maxVolL));
  // Em Bass-Reflex/Selada sem metas explícitas, preserva compatibilidade se Qts for extremo;
  // em BP6 e BP4 (e sempre que houver metas), o otimizador multi-variável roda sempre!
  const atmo = (typeof getProjectAtmosphere === 'function')
    ? getProjectAtmosphere()
    : { tempC: params.tempC ?? 20, c: 343.24, rho: 1.2041 };
  const qmsVal = Math.max(0.5, params.Qms || 7.0);
  const qtsIn = Math.max(0.15, Math.min(1.2, params.Qts || 0.42));
  const qesVal = (Number.isFinite(params.Qes) && params.Qes > 0)
    ? Math.max(0.05, params.Qes)
    : Math.max(0.05, (qtsIn * qmsVal) / Math.max(0.05, qmsVal - qtsIn));
  const qtsVal = (qmsVal * qesVal) / (qmsVal + qesVal);
  const diaVal = Math.max(4, params.dia || 12);
  const nDrvVal = Math.max(1, params.nDrivers || 1);
  const estSdM2 = nDrvVal * Math.PI * Math.pow((diaVal * 0.0254 * 0.82) / 2.0, 2);
  const base = {
    Fs: Math.max(10, params.Fs || 40),
    Qms: qmsVal,
    Qes: qesVal,
    Qts: qtsVal,
    Re: Math.max(0.2, params.Re || 4.0),
    Le_mH: Math.max(0, params.Le_mH || 0),
    leExp: (Number.isFinite(params.leExp) && params.leExp > 0) ? params.leExp : 1.0,
    Vas: Math.max(1.0, params.Vas || 100),
    Sd_m2: Math.max(1e-4, params.Sd_m2 || estSdM2),
    Pe: Math.max(10, params.Pe || 500),
    Xmax_mm: Math.max(1.0, params.Xmax_mm || 10),
    QL: Math.max(3.0, params.QL || 7.0),
    nDrivers: nDrvVal,
    dia: diaVal,
    portType: params.portType || 'round',
    c: atmo.c,
    rho: atmo.rho
  };
  const profile = params.profile || 'musical';

  if (boxType === 'bp6') return optimizeBp6Physics(base, profile, targets);
  if (boxType === 'bp4') return optimizeBp4Physics(base, profile, targets);
  if (boxType === 'bass-reflex' && hasAnyTarget) {
    return optimizeBassReflexPhysics(base, profile, targets);
  }
  if (boxType === 'sealed' && hasAnyTarget) {
    return optimizeSealedPhysics(base, profile, targets);
  }
  return null;
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', ensureOptimizerTargetsUi);
  } else {
    ensureOptimizerTargetsUi();
  }
}
