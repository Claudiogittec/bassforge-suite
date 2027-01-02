// ============================================================================
// MOTOR MATEMÁTICO COMPLETO EM ES6 (COM SLOT PORT, GROUP DELAY, MULTI-DRIVER & TÉRMICA)
// ============================================================================
function computeTopologySuitability({ EBP, Qts, dia }) {
  const d = parseFloat(dia) || 12;
  const big = d >= 8;
  const res = {
    sealed: { level: 'ok', reason: 'Compatível com caixa selada.' },
    'bass-reflex': { level: 'ok', reason: 'Compatível com dutada.' },
    bp4: { level: 'ok', reason: 'Compatível com Band-Pass 4ª ordem.' },
    bp6: { level: 'ok', reason: 'Compatível com Band-Pass 6ª ordem.' },
    planar: { level: 'ok', reason: 'Compatível com Planar Horn.' },
    'free-air': {
      level: Qts >= 0.50 ? 'ideal' : (Qts >= 0.40 ? 'ok' : 'avoid'),
      reason: Qts >= 0.50
        ? `Qts elevado (${Qts.toFixed(2)}): excelente em Baffle Infinito (Free-Air).`
        : (Qts >= 0.40 ? 'Compatível em Free-Air com controle de excursão / HPF.' : `Qts baixo (${Qts.toFixed(2)}): Free-Air exige alto controle mecânico / HPF.`)
    }
  };

  if (EBP < 50 || Qts > 0.55) {
    res.sealed = { level: 'ideal', reason: `Ideal (EBP ${EBP.toFixed(0)} / Qts ${Qts.toFixed(2)}): grave firme e controlado.` };
    res['bass-reflex'] = { level: EBP < 38 ? 'avoid' : 'ok', reason: EBP < 38 ? 'EBP muito baixo: dutada exigiria volume excessivo.' : 'Compatível em dutada com pico moderado.' };
    res.bp4 = { level: big ? 'ideal' : 'avoid', reason: big ? 'Ideal em BP4: câmara traseira selada controla o cone.' : 'BP4 recomendada para drivers ≥ 8".' };
    res.bp6 = { level: 'avoid', reason: 'BP6 exige motor mais forte (EBP > 80 / Qts < 0.45).' };
    res.planar = { level: 'avoid', reason: 'Planar Horn exige maior força de motor (EBP ≥ 65).' };
  } else if (EBP <= 85) {
    res.sealed = { level: 'ok', reason: 'Compatível em selada (resposta plana e compacta).' };
    res['bass-reflex'] = { level: 'ideal', reason: `Ideal em Dutada (EBP ${EBP.toFixed(0)}): ótimo rendimento e extensão.` };
    res.bp4 = { level: big ? 'ideal' : 'avoid', reason: big ? 'Ideal em BP4 (alto ganho na banda passante).' : 'BP4 recomendada para drivers ≥ 8".' };
    res.bp6 = { level: (big && Qts <= 0.46) ? 'ok' : 'avoid', reason: big ? 'Compatível em BP6 (exige sintonia cuidadosa).' : 'BP6 recomendada para drivers ≥ 8".' };
    res.planar = { level: (big && EBP >= 65) ? 'ideal' : 'ok', reason: big ? 'Bom rendimento em Planar Horn para ataque/SPL.' : 'Planar recomendada para drivers ≥ 8".' };
  } else {
    res.sealed = { level: 'avoid', reason: `EBP alto (${EBP.toFixed(0)}): selada perde muita extensão de subgrave.` };
    res['bass-reflex'] = { level: 'ideal', reason: `Ideal em Dutada (EBP ${EBP.toFixed(0)}): alto fator de motor.` };
    res.bp4 = { level: big ? 'ok' : 'avoid', reason: big ? 'Compatível em BP4 (banda mais estreita).' : 'BP4 recomendada para drivers ≥ 8".' };
    res.bp6 = { level: (big && Qts <= 0.45) ? 'ideal' : 'ok', reason: big ? 'Ideal em BP6 (motor forte aproveita 2 câmaras dutadas).' : 'BP6 recomendada para drivers ≥ 8".' };
    res.planar = { level: big ? 'ideal' : 'avoid', reason: big ? 'Ideal em Planar Horn (alta eficiência e pegada).' : 'Planar recomendada para drivers ≥ 8".' };
  }
  return res;
}

let lastActiveTopology = 'bass-reflex';
let autoDesignExactFb = null;
let autoDesignVbRef = null;
let autoDesignNominalPe = null;
let lastAutoDesignPlan = null;

function computeParetoFrontier(candidates, objectives) {
  if (!Array.isArray(candidates) || candidates.length === 0) return [];
  return candidates.filter((a, i) => {
    for (let j = 0; j < candidates.length; j++) {
      if (i === j) continue;
      const b = candidates[j];
      let bBetterOrEqAll = true;
      let bStrictlyBetter = false;
      for (const obj of objectives) {
        const av = a[obj.key], bv = b[obj.key];
        if (!Number.isFinite(av) || !Number.isFinite(bv)) { bBetterOrEqAll = false; break; }
        if (obj.dir === 'min') {
          if (bv > av) { bBetterOrEqAll = false; break; }
          if (bv < av) bStrictlyBetter = true;
        } else {
          if (bv < av) { bBetterOrEqAll = false; break; }
          if (bv > av) bStrictlyBetter = true;
        }
      }
      if (bBetterOrEqAll && bStrictlyBetter) return false;
    }
    return true;
  });
}

function bfQuantizeIndex(val, step) {
  if (!Number.isFinite(val) || !Number.isFinite(step) || step <= 0) return null;
  const s = val < 0 ? -1 : 1;
  const idx = s * Math.floor(Math.abs(val) / step + 0.5 + 1e-12);
  const norm = (idx === 0) ? 0 : idx;
  return Number.isSafeInteger(norm) ? norm : null;
}

function selectAlignmentCandidate(candidates, topology, profile) {
  if (!Array.isArray(candidates) || candidates.length === 0) return null;
  // Passo C: quantização transitiva K(topologia, variante) + d_cell + chave canônica física completa
  const steps = { Vb_L: 0.01, Fb_Hz: 0.01, Fc_Hz: 0.01, portArea_cm2: 0.1, portLen_cm: 0.1 };
  const cellMap = new Map();
  for (const c of candidates) {
    const keys = (topology === 'sealed') ? ['Vb_L', 'Fc_Hz'] : ['Vb_L', 'Fb_Hz'];
    const idxs = keys.map(k => bfQuantizeIndex(c[k], steps[k]));
    if (idxs.some(v => v === null)) continue;
    const varTag = (topology === 'bass-reflex' && Number.isFinite(c.portCount)) ? `#p${c.portCount}` : '';
    const cellKey = `${topology}${varTag}|${idxs.join('|')}`;
    let d2 = 0;
    for (let i = 0; i < keys.length; i++) {
      const err = (c[keys[i]] - idxs[i] * steps[keys[i]]) / steps[keys[i]];
      d2 += err * err;
    }
    const dCell = Math.sqrt(d2);
    const prev = cellMap.get(cellKey);
    if (!prev || dCell < prev.dCell || (dCell === prev.dCell && (c.Vb_L < prev.c.Vb_L || (c.Vb_L === prev.c.Vb_L && (c.Fb_Hz || 0) < (prev.c.Fb_Hz || 0))))) {
      cellMap.set(cellKey, { c, dCell });
    }
  }
  const dedup = Array.from(cellMap.values()).map(v => v.c);
  if (dedup.length === 0) return candidates[0];
  const cmpEps = (a, b, eps, dir) => {
    if (Math.abs(a - b) <= eps) return 0;
    return dir === 'min' ? (a < b ? -1 : 1) : (a > b ? -1 : 1);
  };
  dedup.sort((a, b) => {
    let r = 0;
    if (profile === 'subgrave') {
      r = cmpEps(a.f3, b.f3, 0.2, 'min') || cmpEps(a.rippleScore ?? a.ripple, b.rippleScore ?? b.ripple, 0.1, 'min');
    } else if (profile === 'spl') {
      r = cmpEps(a.peakDb, b.peakDb, 0.1, 'max') || cmpEps(a.Vb_L, b.Vb_L, 0.1, 'min');
    } else {
      r = cmpEps(a.rippleScore ?? a.ripple, b.rippleScore ?? b.ripple, 0.1, 'min') || cmpEps(a.f3, b.f3, 0.2, 'min');
    }
    if (r !== 0) return r;
    if (a.Vb_L !== b.Vb_L) return a.Vb_L - b.Vb_L;
    if ((a.Fb_Hz || 0) !== (b.Fb_Hz || 0)) return (a.Fb_Hz || 0) - (b.Fb_Hz || 0);
    return (a.portCount || 0) - (b.portCount || 0);
  });
  return dedup[0];
}

function chooseBestTopologyForDriver({ Fs, Qes, Qms, Qts, EBP }) {
  const q = Number.isFinite(Qts) ? Qts : ((Qms * Qes) / Math.max(1e-6, Qms + Qes));
  const ebp = Number.isFinite(EBP) ? EBP : (Fs / Math.max(0.05, Qes));
  // Drivers de alto Qts (Open-Baffle / Free-Air / tampão de porta-malas) geram pico alto e caixa gigante em selada
  if (q >= 0.80 && ebp < 50) return 'free-air';
  if (ebp < 50 || q >= 0.55) return 'sealed';
  return 'bass-reflex';
}

function synthesizeOptimalEnclosure(params) {
  const Fs = Math.max(10, params.Fs || 40);
  const Qts = Math.max(0.15, Math.min(1.2, params.Qts || 0.42));
  const Vas = Math.max(1.0, params.Vas || 100);
  const QL = Math.max(3.0, params.QL || 7.0);
  const nDrivers = Math.max(1, params.nDrivers || 1);
  const boxType = params.boxType || 'bass-reflex';
  const planarRearMode = params.planarRearMode === 'sealed' ? 'sealed' : 'vented';
  const profile = params.profile || 'musical';

  const cRef = (typeof speedOfSound === 'function') ? speedOfSound(params.tempC ?? 20) : 343.37;
  const velWarn5 = cRef * 0.05;
  const velTarget = profile === 'subgrave' ? +(velWarn5 * 0.88).toFixed(1) : (profile === 'spl' ? +(velWarn5 * 1.12).toFixed(1) : +velWarn5.toFixed(1));

  // Otimizador físico multi-variável unificado (03e-enclosure-optimizer.js)
  if (typeof runPhysicsEnclosureOptimizer === 'function' && (boxType === 'bp6' || boxType === 'bp4' || boxType === 'bass-reflex' || boxType === 'sealed')) {
    const optRes = runPhysicsEnclosureOptimizer(params);
    if (optRes) {
      return {
        Vb: optRes.Vb,
        Vr: optRes.Vr,
        Fb: optRes.Fb,
        FbVr: optRes.FbVr,
        velTarget,
        alignTag: optRes.alignTag,
        optMetrics: optRes.optMetrics,
        alignmentMode: 'physics_optimizer'
      };
    }
  }

  let Vb = Vas * 0.8;
  let Vr = 0;
  let Fb = Fs;
  let FbVr = 0;
  let alignTag = '';

  if (boxType === 'free-air') {
    return { Vb: Math.max(10, Vas), Vr: 0, Fb: Fs, FbVr: 0, velTarget, alignTag: 'Baffle Infinito (Free-Air)' };
  }

  if (boxType === 'sealed' || (boxType === 'planar' && planarRearMode === 'sealed')) {
    const qBase = (profile === 'subgrave') ? 0.62 : (profile === 'spl' ? 0.88 : 0.7071);
    const qMult = (Qts >= 0.58) ? 1.28 : 1.15;
    const qTarget = (Qts >= qBase * 0.92) ? Math.min(1.15, Math.max(qBase, Qts * qMult)) : qBase;
    const minAlpha = (Qts >= 0.58) ? 0.55 : 0.28;
    const alpha = Math.max(minAlpha, Math.min(5.0, Math.pow(qTarget / Qts, 2) - 1.0));
    Vb = Math.max(2.0 * nDrivers, Math.min(340.0 * nDrivers, Vas / alpha));
    const fc = Fs * Math.sqrt(1.0 + Vas / Vb);
    const qActual = Qts * Math.sqrt(1.0 + Vas / Vb);
    alignTag = (boxType === 'planar')
      ? `Planar Selada + λ/4 (Qtc=${qActual.toFixed(2)} · Fc=${fc.toFixed(0)}Hz)`
      : `Selada Qtc=${qActual.toFixed(2)} · Fc=${fc.toFixed(0)}Hz`;
    return { Vb: Math.round(Vb * 10) / 10, Vr: 0, Fb: Math.round(fc * 10) / 10, FbVr: 0, velTarget, alignTag };
  }

  if (boxType === 'bp4') {
    const cfg = (profile === 'subgrave') ? { S: 0.707, Pa: -1.5, tag: 'BP4 Estendida' }
      : (profile === 'spl' ? { S: 0.55, Pa: 2.5, tag: 'BP4 Chebyshev SPL' }
      : { S: 0.707, Pa: 0.0, tag: 'BP4 Butterworth B4' });
    const diaBp = Math.max(4, params.dia || 12);
    const minVfBp = nDrivers * (diaBp >= 18 ? 42 : (diaBp >= 15 ? 26 : (diaBp >= 12 ? 15 : (diaBp >= 10 ? 10 : (diaBp >= 8 ? 7.5 : 4)))));
    const vfRaw = Math.pow(2.0 * cfg.S * Qts, 2) * Vas;
    Vb = Math.max(minVfBp, Math.min(260.0 * nDrivers, vfRaw));
    const Bcoef = Math.pow(10.0, -cfg.Pa / 40.0);
    const qtcTarget = Math.max(Qts * 1.12, 1.0 / (2.0 * cfg.S * Bcoef));
    const vrRaw = Vas / Math.max(0.18, Math.pow(qtcTarget / Qts, 2) - 1.0);
    const minVrBp = (profile === 'spl') ? (minVfBp * 0.85) : (minVfBp * 1.15);
    Vr = Math.max(minVrBp, Math.min(340.0 * nDrivers, vrRaw));
    Fb = Fs * Math.sqrt(1.0 + Vas / Vr);
    return {
      Vb: Math.round(Vb * 10) / 10,
      Vr: Math.round(Vr * 10) / 10,
      Fb: Math.round(Fb * 100) / 100,
      FbVr: 0,
      velTarget,
      alignTag: `${cfg.tag} (VR=${Vr.toFixed(0)}L / VF=${Vb.toFixed(0)}L)`
    };
  }

  if (boxType === 'bp6') {
    const diaBp6 = Math.max(4, params.dia || 12);
    const minVfBp6 = nDrivers * (diaBp6 >= 18 ? 48 : (diaBp6 >= 15 ? 30 : (diaBp6 >= 12 ? 18 : (diaBp6 >= 10 ? 15 : (diaBp6 >= 8 ? 15 : 6)))));
    const minVrBp6 = minVfBp6 * 1.45;
    const qScaleBp6 = Math.max(0.60, Math.min(1.35, Math.pow(Qts / 0.36, 1.35)));
    const vasScaledBp6 = Vas * qScaleBp6;
    if (profile === 'subgrave') {
      Vr = Math.max(minVrBp6, Math.min(340.0 * nDrivers, vasScaledBp6 * 1.10));
      Vb = Math.max(minVfBp6, Math.min(220.0 * nDrivers, vasScaledBp6 * 0.50));
      FbVr = Math.max(18.0, Fs * 0.78);
      Fb = FbVr * 1.92;
      alignTag = 'BP6 Paralela Subgrave';
    } else if (profile === 'spl') {
      Vr = Math.max(minVrBp6, Math.min(280.0 * nDrivers, vasScaledBp6 * 0.68));
      Vb = Math.max(minVfBp6, Math.min(180.0 * nDrivers, vasScaledBp6 * 0.36));
      FbVr = Math.max(20.0, Fs * 1.00);
      Fb = FbVr * 1.76;
      alignTag = 'BP6 Paralela SPL';
    } else {
      Vr = Math.max(minVrBp6, Math.min(320.0 * nDrivers, vasScaledBp6 * 0.88));
      Vb = Math.max(minVfBp6, Math.min(200.0 * nDrivers, vasScaledBp6 * 0.44));
      FbVr = Math.max(18.0, Fs * 0.86);
      Fb = FbVr * 1.85;
      alignTag = 'BP6 Paralela Quasi-Plana';
    }
    return {
      Vb: Math.round(Vb * 10) / 10,
      Vr: Math.round(Vr * 10) / 10,
      Fb: Math.round(Fb * 100) / 100,
      FbVr: Math.round(FbVr * 10) / 10,
      velTarget,
      alignTag
    };
  }

  // Bass-Reflex (4ª Ordem): Síntese Keele/Bullock por Qts + Refino direto na Função de Transferência Small 1973 com perdas QL
  const qc = Math.max(0.20, Math.min(0.68, Qts));
  let vbSeed, fbSeed, baseFamily;
  if (qc <= 0.38) {
    // Keele (1975) / Bullock (1985) QB3: Vb = 15 * Qts^2.87 * Vas
    vbSeed = 15.0 * Math.pow(qc, 2.87) * Vas;
    fbSeed = 0.42 * Math.pow(qc, -0.9) * Fs;
    baseFamily = 'QB3';
  } else if (qc <= 0.42) {
    const u = (qc - 0.38) / 0.04;
    const vbK = 15.0 * Math.pow(qc, 2.87) * Vas;
    const fbK = 0.42 * Math.pow(qc, -0.9) * Fs;
    const vbB = 0.707 * Vas * Math.pow(qc / 0.39, 2.5);
    const fbB = Fs * Math.pow(0.39 / qc, 0.7);
    vbSeed = vbK * (1.0 - u) + vbB * u;
    fbSeed = fbK * (1.0 - u) + fbB * u;
    baseFamily = 'B4';
  } else {
    const vbCapFactor = (profile === 'subgrave') ? 2.2 : 1.55;
    vbSeed = Math.min(vbCapFactor * Vas, 20.0 * Math.pow(qc, 2.87) * Vas);
    fbSeed = Math.max(20.0, 0.42 * Math.pow(qc, -0.9) * Fs);
    baseFamily = 'C4/EBS';
  }

  const volMult = profile === 'subgrave' ? 1.25 : (profile === 'spl' ? 0.88 : 1.0);
  const fbMult = profile === 'subgrave' ? 0.86 : (profile === 'spl' ? 1.14 : 1.0);
  const diaIn = Math.max(4, params.dia || 12);
  const minVbByDia = nDrivers * (diaIn >= 21 ? 140 : (diaIn >= 18 ? 115 : (diaIn >= 15 ? 65 : (diaIn >= 12 ? 30 : (diaIn >= 10 ? 16 : (diaIn >= 8 ? 8 : 4))))));
  Vb = Math.max(Math.max(minVbByDia, Vas * 0.28), Math.min(Math.min(360.0 * nDrivers, Math.max(60.0 * nDrivers, Vas * 2.2)), vbSeed * volMult));
  const alpha = Vas / Vb;
  const fFloorMusical = (profile === 'musical') ? (Fs * 0.80) : 18.0;
  const fMin = Math.max(18.0, fFloorMusical, fbSeed * fbMult * 0.74);
  const fMax = Math.min(Fs * 1.9, Math.max(fMin + 2.0, fbSeed * fbMult * 1.26));

  // ALN-CRIT-01: Passo A (ripple <= 6.0 dB) -> Passo B (Pareto estrito) -> Passo C (quantização + perfil)
  const maxAllowedRippleDb = Number.isFinite(params.maxAllowedRippleDb) ? params.maxAllowedRippleDb : 6.0;
  const brCandidates = [];
  for (let i = 0; i <= 16; i++) {
    const fTry = fMin + (fMax - fMin) * (i / 16);
    const ev = analyzeTransferAlignment({ boxType: 'bass-reflex', Fs, Qts, alpha, Fb: fTry, QL });
    const pk = Math.max(0, ev.peakDb || 0);
    const f3 = ev.f3Exact > 0 ? ev.f3Exact : Fs;
    if (!Number.isFinite(pk) || !Number.isFinite(f3) || pk > maxAllowedRippleDb) continue;
    // Em bass-reflex, medir desvio real do alvo plano (evita vale médio-grave quando Fb << Fs)
    const targetPk = (profile === 'spl') ? 2.2 : 0.30;
    const rippleScore = Math.abs(pk - targetPk);
    brCandidates.push({
      Vb_L: Math.round(Vb * 10) / 10,
      Fb_Hz: Math.round(fTry * 100) / 100,
      f3,
      ripple: pk,
      rippleScore,
      peakDb: pk,
      portCount: 1
    });
  }
  let bestFb = Math.max(18.0, fbSeed * fbMult);
  let bestPeak = 0;
  const paretoBr = computeParetoFrontier(brCandidates, [
    { key: 'f3', dir: 'min' },
    { key: 'rippleScore', dir: 'min' },
    { key: 'Vb_L', dir: 'min' }
  ]);
  const chosenBr = selectAlignmentCandidate(paretoBr.length > 0 ? paretoBr : brCandidates, 'bass-reflex', profile);
  if (chosenBr) {
    bestFb = chosenBr.Fb_Hz;
    bestPeak = chosenBr.peakDb;
  }

  // ALN-CRIT-03: planar (TMM) nunca é certificada como FEASIBLE nem entra em Pareto aprovado
  if (boxType === 'planar') {
    alignTag = `Planar Dutada + λ/4 (UNVERIFIED · +${bestPeak.toFixed(1)}dB)`;
    return {
      Vb: Math.round(Vb * 10) / 10,
      Vr: 0,
      Fb: Math.round(bestFb * 100) / 100,
      FbVr: 0,
      velTarget,
      alignTag,
      alignmentMode: 'planar_tmm_unverified',
      feasibilityStatus: 'UNVERIFIED',
      infeasibilityReason: 'EXTREMUM_UNVERIFIED',
      paretoCount: 0
    };
  }

  alignTag = `${baseFamily} ${profile === 'subgrave' ? 'EBS' : (profile === 'spl' ? 'SPL' : 'Plano')} (+${bestPeak.toFixed(1)}dB)`;
  return {
    Vb: Math.round(Vb * 10) / 10,
    Vr: 0,
    Fb: Math.round(bestFb * 100) / 100,
    FbVr: 0,
    velTarget,
    alignTag,
    alignmentMode: 'pareto_strict',
    paretoCount: paretoBr.length
  };
}

function autoSizeBassReflexPort(velTarget = 17.0, allowFlaredUpgrade = false) {
  const pEl = document.getElementById('portType');
  let pType = pEl?.value || 'round';
  const Vb = Math.max(1, parseFloat(document.getElementById('vbInput')?.value) || 50);
  const Fb = Math.max(10, parseFloat(document.getElementById('fbInput')?.value) || 40);
  const atmo = getProjectAtmosphere();
  const tempC = atmo.tempC;
  const cVal = atmo.c;
  const nDrivers = Math.max(1, parseInt(document.getElementById('simNumDrivers')?.value) || 1);
  const Fs = Math.max(10, parseFloat(document.getElementById('tsFs')?.value) || 40);
  const Qes = Math.max(0.05, parseFloat(document.getElementById('tsQes')?.value) || 0.45);
  const Vas = Math.max(1, (parseFloat(document.getElementById('tsVas')?.value) || 100) * nDrivers);
  const Pe = Math.max(10, (parseFloat(document.getElementById('tsPe')?.value) || 500) * nDrivers);
  const noFrac = (4.0 * Math.PI * Math.PI / Math.pow(cVal, 3)) * (Math.pow(Fs, 3) * (Vas / 1000.0) / Qes);
  const diaInPort = Math.max(4, parseFloat(document.getElementById('tsDia')?.value) || 12);
  const isSlotP = (pType === 'slot' || pType === 'slot_wall');
  const estAcm = isSlotP
    ? Math.max(22, (diaInPort * 2.54 * 1.06 + 3.0) * (nDrivers > 1 ? 1.9 : 1.0))
    : Math.max(24, (diaInPort * 2.54 * 1.06 + 13.0) * (nDrivers > 1 ? 1.85 : 1.0));
  const estBcm = isSlotP
    ? Math.max(22, diaInPort * 2.54 * 1.06 + 7.5)
    : Math.max(20, diaInPort * 2.54 * 1.06 + 3.5);
  const estCcm = (Vb * 1000.0) / Math.max(100, estAcm * estBcm);
  const maxSafeLv = Math.min(48.0, Math.max(12.0, estCcm - 5.5));
  const rhoVal = (typeof airDensity === 'function') ? airDensity(tempC) : atmo.rho;
  const velWarn5 = cVal * 0.05;
  const velCrit7 = cVal * 0.07;
  const kVel = Math.sqrt(cVal / (2.0 * Math.PI * rhoVal));
  const spMinLaminarM2 = (kVel * Math.sqrt(noFrac * Pe)) / (Math.max(8.0, velTarget) * Math.max(10.0, Fb));

  if (pType === 'round' || pType === 'flared') {
    const nEl = document.getElementById('numDucts');
    const dEl = document.getElementById('ductDia');
    const dThick = parseFloat(document.getElementById('ductThick')?.value) || 3;
    if (!nEl || !dEl) return;
    const boxTypeNow = document.getElementById('boxType')?.value || 'bass-reflex';
    const portLayoutNow = document.getElementById('wlPortLayout')?.value || 'independent';
    const isIndepDual = (boxTypeNow === 'bass-reflex' && nDrivers === 2 && portLayoutNow !== 'center_shared');
    const isSharedCenterRound = (nDrivers === 2 && (document.getElementById('wlPortLayout')?.value || 'standard') === 'center_shared' && pType === 'round');
    // Prioriza medidas comerciais (2", 3", 4", 6", 8") antes de intermediárias (1.5", 2.5", 5")
    const candidates = [
      [1, 2], [2, 2], [1, 3], [2, 3], [1, 4], [1, 6], [2, 4], [1, 8], [2, 6], [3, 4], [2, 8], [3, 6],
      [1, 1.5], [2, 1.5], [1, 2.5], [2, 2.5], [1, 5], [2, 5], [3, 5]
    ];
    let tier1 = null, tier1b = null, tier2 = null, tier3 = null;
    for (const [tryN, tryD] of candidates) {
      if (isIndepDual && tryN % 2 !== 0) continue;
      if (isSharedCenterRound && tryN !== 1) continue;
      const pg = computePortGeometry({ portType: pType, numDucts: tryN, ductDia: tryD, ductThick: dThick, Fb, Vb, c: cVal });
      const vel = (kVel * Math.sqrt(noFrac * Pe)) / (Math.max(1e-6, pg.Sp) * Fb);
      if (pg.LvCm >= 4.5 && pg.LvCm <= maxSafeLv && vel <= velTarget * 1.08) {
        tier1 = [tryN, tryD, vel];
        break;
      }
      if (pg.LvCm >= 4.5 && pg.LvCm <= maxSafeLv && vel <= velCrit7) {
        if (!tier1b || vel < tier1b[2]) tier1b = [tryN, tryD, vel];
      }
      if (pg.LvCm >= 3.0 && pg.LvCm <= maxSafeLv) {
        if (!tier2 || vel < tier2[2]) tier2 = [tryN, tryD, vel];
      } else if (pg.LvCm >= 2.0) {
        if (!tier3 || pg.LvCm < tier3[3]) tier3 = [tryN, tryD, vel, pg.LvCm];
      }
    }
    const chosen = tier1 || tier1b || tier2 || tier3;
    if (chosen) {
      nEl.value = String(chosen[0]);
      dEl.value = String(chosen[1]);
      // Se nenhum tubo reto coube dentro de 7% Mach: promove p/ flared ou slot_wall se ainda > 7% Mach * 1.12
      if (!tier1 && !tier1b && allowFlaredUpgrade && pType === 'round' && chosen[2] > velCrit7 && pEl) {
        if (chosen[2] > velCrit7 * 1.12) {
          pEl.value = 'slot_wall';
          autoSizeBassReflexPort(velTarget, false);
          return;
        }
        pEl.value = 'flared';
      }
    } else if (allowFlaredUpgrade && pType === 'round' && pEl) {
      pEl.value = 'slot_wall';
      autoSizeBassReflexPort(velTarget, false);
      return;
    }
  } else if (pType === 'slot' || pType === 'slot_wall') {
    const swEl = document.getElementById('slotW');
    const shEl = document.getElementById('slotH');
    if (!swEl || !shEl) return;
    const kEnd = portEndCorrection(pType);
    const w = 2.0 * Math.PI * Fb;
    const aC = (cVal * cVal) / (w * w * (Vb / 1000.0));
    const bC = kEnd * 2.0 / Math.sqrt(Math.PI);
    const uMin = (bC + Math.sqrt(bC * bC + 4.0 * aC * 0.05)) / (2.0 * aC);
    const spMinCm2 = Math.max(spMinLaminarM2 * 10000.0, uMin * uMin * 10000.0);
    const uMax = (bC + Math.sqrt(bC * bC + 4.0 * aC * (maxSafeLv / 100.0))) / (2.0 * aC);
    const spMaxCm2 = uMax * uMax * 10000.0;
    const spTarget = Math.min(spMaxCm2, Math.max(spMinCm2, spMinLaminarM2 * 10000.0));
    const slotOrientNow = document.getElementById('wlSlotOrient')?.value || 'horizontal';
    const isIndepDualSlot = (nDrivers === 2 && (document.getElementById('wlPortLayout')?.value || 'standard') !== 'center_shared');
    const numSlotsAuto = (pType === 'slot_wall' && isIndepDualSlot) ? 2 : 1;
    // Em Duto Régua (slot_wall), casa exatamente com o vão interno da câmara (metade de A quando 2x câmaras independentes)
    const spanCm = (pType === 'slot_wall')
      ? (slotOrientNow === 'vertical' ? estBcm : (isIndepDualSlot ? estAcm * 0.5 : estAcm))
      : Math.sqrt(spTarget * 4.5);
    const sw = Math.max(10, Math.min(80, Math.round(spanCm * 2) / 2));
    let sh = Math.max(1.8, Math.min(18, Math.round((spTarget / (numSlotsAuto * sw)) * 10) / 10));
    let pgSlot = computePortGeometry({ portType: pType, numSlots: numSlotsAuto, slotW: sw, slotH: sh, Fb, Vb, c: cVal });
    const shMaxPhys = Math.min(26, Math.max(18, Math.floor(estBcm * 0.42 * 2) / 2));
    while (pgSlot.LvCm < 2.8 && sh < shMaxPhys) {
      sh = +(sh + 0.5).toFixed(1);
      pgSlot = computePortGeometry({ portType: pType, numSlots: numSlotsAuto, slotW: sw, slotH: sh, Fb, Vb, c: cVal });
    }
    if (pgSlot.LvCm < 2.5 && allowFlaredUpgrade && pEl) {
      pEl.value = 'flared';
      autoSizeBassReflexPort(velTarget, false);
      return;
    }
    swEl.value = sw.toFixed(1);
    shEl.value = sh.toFixed(1);
  } else if (pType === 'triangle') {
    const cEl = document.getElementById('triCount');
    const aEl = document.getElementById('triA');
    const bEl = document.getElementById('triB');
    if (!aEl || !bEl) return;
    const nTri = Math.max(1, Math.min(4, parseInt(cEl?.value) || 4));
    const nTriTotal = nTri * (nDrivers === 2 ? 2 : 1);
    const wTri = 2.0 * Math.PI * Fb;
    const aCT = (cVal * cVal) / (wTri * wTri * (Vb / 1000.0));
    const bCT = (portEndCorrection('triangle') * 2.0) / Math.sqrt(Math.PI * nTriTotal);
    const uMaxT = (bCT + Math.sqrt(bCT * bCT + 4.0 * aCT * (maxSafeLv / 100.0))) / (2.0 * aCT);
    const spMaxTriCm2 = Math.max(20.0, uMaxT * uMaxT * 10000.0);
    const spTriTarget = Math.min(spMaxTriCm2, Math.max(20.0, spMinLaminarM2 * 10000.0));
    let leg = Math.max(1.5, Math.min(26, Math.round(Math.sqrt((2.0 * spTriTarget) / nTriTotal) * 2) / 2));
    const wlA = parseFloat(document.getElementById('wlWidthA')?.value) || 0;
    const wlB = parseFloat(document.getElementById('wlHeightB')?.value) || 0;
    const aCurMm = wlA > 0 ? Math.min(wlA, estAcm * 10) : (estAcm * 10);
    const bCurMm = wlB > 0 ? Math.min(wlB, estBcm * 10) : (estBcm * 10);
    const tCurMm = parseFloat(document.getElementById('wlThickness')?.value) || 18;
    const bayW = nDrivers === 2 ? Math.max(100, (aCurMm - tCurMm) * 0.5) : aCurMm;
    const bayL = Math.min(bayW, bCurMm);
    const rCut = diaInPort * 25.4 * 0.46;
    const capLegAabb = Math.max(1.5, Math.floor((bayL - Math.SQRT2 * (rCut + 6) - tCurMm * Math.SQRT2) / 5) * 0.5);
    const brSpec = (typeof getTopologySpec === 'function') ? getTopologySpec('bass-reflex') : null;
    const capLegSpec = (brSpec && typeof brSpec.maxTriangleLegCm === 'function')
      ? brSpec.maxTriangleLegCm({ A_mm: aCurMm, B_mm: bCurMm, t_mm: tCurMm, nDrivers, flangeOD_mm: diaInPort * 25.4 + 28 })
      : Infinity;
    leg = Math.min(leg, capLegSpec, capLegAabb);
    aEl.value = leg.toFixed(1);
    bEl.value = leg.toFixed(1);
  }
}

function computeOptimalHpfHz(boxType, Fb, FbVr, fc, Xmax_mm, extraOpts = {}) {
  const isVentedHpf = (boxType === 'bass-reflex' || boxType === 'planar' || boxType === 'bp4' || boxType === 'bp6');
  const fcRVal = (extraOpts && Number.isFinite(extraOpts.fcR) && extraOpts.fcR > 0)
    ? extraOpts.fcR
    : ((currentCurves && currentCurves.meta && currentCurves.meta.bpMetrics && Number.isFinite(currentCurves.meta.bpMetrics.fcR) && currentCurves.meta.bpMetrics.fcR > 0)
      ? currentCurves.meta.bpMetrics.fcR : 0);
  // BF-PROT-ALIGNMENT §3.6 (ALN-CRIT-05): bp4 ancora em fcR (câmara traseira selada), nunca em Fb
  const fRef = (boxType === 'bp6') ? Math.max(18, FbVr || 35)
    : (boxType === 'bp4') ? Math.max(18, fcRVal || fc || Fb || 40)
    : ((boxType === 'sealed' || boxType === 'free-air') ? Math.max(18, fc || 40) : Math.max(18, Fb || 40));
  const fallback = (boxType === 'sealed' || boxType === 'free-air')
    ? Math.max(15, Math.round(fRef * 0.45))
    : Math.max(18, Math.round(fRef * 0.74));
  const activeHpfType = (extraOpts && extraOpts.hpfType) || (currentCurves && currentCurves.meta && currentCurves.meta.hpfType) || document.getElementById('hpfType')?.value || 'LR24';
  const peNom = Number.isFinite(extraOpts?.nominalRefPowerW)
    ? extraOpts.nominalRefPowerW
    : ((currentCurves && currentCurves.meta && Number.isFinite(currentCurves.meta.Pe)) ? currentCurves.meta.Pe : null);
  const reVal = (currentCurves && currentCurves.meta && Number.isFinite(currentCurves.meta.Re)) ? currentCurves.meta.Re : null;
  const rgVal = (currentCurves && currentCurves.meta && Number.isFinite(currentCurves.meta.ampRgOhm)) ? currentCurves.meta.ampRgOhm : 0;
  const vRmsRef = (peNom !== null && reVal !== null && reVal > 0) ? Math.sqrt(peNom * reVal) : null;
  const f3SysRef = (currentCurves && currentCurves.meta && Number.isFinite(currentCurves.meta.F3_sys))
    ? currentCurves.meta.F3_sys
    : ((currentCurves && currentCurves.meta && Number.isFinite(currentCurves.meta.F3)) ? currentCurves.meta.F3 : null);

  const makeTuple = (status, candidateHz, selectedHz, xPred, xFreq, reason) => {
    const validX = Number.isFinite(Xmax_mm) && Xmax_mm > 0 && Number.isFinite(xPred);
    const marginPct = validX ? +(((Xmax_mm - xPred) / Xmax_mm) * 100.0).toFixed(2) : null;
    return {
      excitationMode: (extraOpts && extraOpts.excitationMode) || 'steady_state_sinusoidal',
      sourceVoltageRmsV: vRmsRef,
      nominalRefPowerW: peNom,
      sourceImpedanceOhm: rgVal,
      activePowerAtPeakW: null,
      filterType: activeHpfType,
      hpfCandidate: candidateHz,
      hpfStatus: status,
      hpfSelected: (status === 'FEASIBLE') ? selectedHz : null,
      F3_sistema: f3SysRef,
      xMaxPredictedMm: Number.isFinite(xPred) ? xPred : null,
      xMaxFreqHz: Number.isFinite(xFreq) ? xFreq : null,
      xMaxMarginPct: marginPct,
      infeasibilityReason: reason
    };
  };

  if (!currentCurves || !Array.isArray(currentCurves.G8_ConeExcursion) || !Array.isArray(currentCurves.frequencies) || currentCurves.frequencies.length === 0 || !(Number.isFinite(Xmax_mm) && Xmax_mm > 0)) {
    const hpfTuple = makeTuple('UNVERIFIED', null, null, null, null, 'MISSING_CURVES_OR_XMAX');
    return {
      hpfHz: fallback,
      needed: false,
      hpfStatus: 'UNVERIFIED',
      hpfCandidate: null,
      hpfSelected: null,
      xSubPeak: null,
      xNotch: 0,
      xPassPeak: 0,
      infeasibilityReason: 'MISSING_CURVES_OR_XMAX',
      hpfTuple
    };
  }
  const freqs = currentCurves.frequencies;
  const g8 = currentCurves.G8_ConeExcursion;
  const curHpf = (currentCurves.meta && currentCurves.meta.hpfHz > 0) ? currentCurves.meta.hpfHz : 0;
  const hasEvalFlt = (typeof evalFilterComplex === 'function');
  // Reconstroi excursão bruta sem HPF (transferência direta, sem clamp de piso artificial)
  const rawG8 = freqs.map((f, i) => {
    if (curHpf > 0) {
      const hLin = hasEvalFlt
        ? evalFilterComplex(f, curHpf, 'hpf', activeHpfType).mag
        : (Math.pow(f / curHpf, 4) / (Math.pow(f / curHpf, 4) + 1.0));
      return (Number.isFinite(hLin) && hLin > 0) ? (g8[i] / hLin) : g8[i];
    }
    return g8[i];
  });

  const fSubHi = isVentedHpf ? (fRef * 0.96) : 200;
  let maxRawSub = 0;
  let maxRawSubFreq = freqs[0];
  let xPassPeak = 0;
  let xNotch = Infinity;
  for (let i = 0; i < freqs.length; i++) {
    const f = freqs[i];
    const x = rawG8[i];
    if (f >= 12 && f <= fSubHi && x > maxRawSub) { maxRawSub = x; maxRawSubFreq = f; }
    if (isVentedHpf && f >= fRef * 1.04 && f <= 260 && x > xPassPeak) xPassPeak = x;
    if (isVentedHpf && Math.abs(f - fRef) <= Math.max(1.5, fRef * 0.04) && x < xNotch) xNotch = x;
  }
  if (!Number.isFinite(xNotch)) xNotch = 0;

  // Alvo de simetria "Camelo Equilibrado": pico subsônico <= 92% Xmax e equilibrado (~88%) com o pico da banda útil
  const subCeiling = isVentedHpf
    ? Math.min(Xmax_mm * 0.92, xPassPeak > 0.5 ? Math.max(Xmax_mm * 0.55, xPassPeak * 0.88) : Xmax_mm * 0.92)
    : Xmax_mm * 0.92;

  if (maxRawSub <= subCeiling) {
    const hpfTuple = makeTuple('FEASIBLE', fallback, fallback, maxRawSub, maxRawSubFreq, null);
    return {
      hpfHz: fallback,
      needed: false,
      hpfStatus: 'FEASIBLE',
      hpfCandidate: fallback,
      hpfSelected: fallback,
      xSubPeak: maxRawSub,
      xNotch,
      xPassPeak,
      infeasibilityReason: null,
      hpfTuple
    };
  }
  const fHiSearch = (boxType === 'free-air')
    ? Math.min(140, Math.max(fallback + 20, Math.round(fRef * 2.5)))
    : (boxType === 'sealed')
      ? Math.min(140, Math.max(fallback + 10, Math.round(fRef * 1.35)))
      : Math.min(140, Math.max(fallback + 6, Math.round(fRef * 1.05)));
  let bestTestedHz = fHiSearch;
  let bestTestedPeak = Infinity;
  let bestTestedFreq = freqs[0];
  for (let fTry = 16; fTry <= fHiSearch; fTry += 1) {
    let peak = 0;
    let peakFreq = freqs[0];
    for (let i = 0; i < freqs.length; i++) {
      const f = freqs[i];
      if (f < 10 || f > fSubHi) continue;
      const hTry = hasEvalFlt
        ? evalFilterComplex(f, fTry, 'hpf', activeHpfType).mag
        : (Math.pow(f / fTry, 4) / (Math.pow(f / fTry, 4) + 1.0));
      const x = rawG8[i] * hTry;
      if (x > peak) { peak = x; peakFreq = f; }
    }
    if (peak < bestTestedPeak) {
      bestTestedPeak = peak;
      bestTestedHz = fTry;
      bestTestedFreq = peakFreq;
    }
    if (peak <= subCeiling) {
      const hpfTuple = makeTuple('FEASIBLE', fTry, fTry, peak, peakFreq, null);
      return {
        hpfHz: fTry,
        needed: true,
        hpfStatus: 'FEASIBLE',
        hpfCandidate: fTry,
        hpfSelected: fTry,
        xSubPeak: peak,
        xNotch,
        xPassPeak,
        infeasibilityReason: null,
        hpfTuple
      };
    }
  }
  // Nenhuma frequência no domínio atende subCeiling: retorna INFEASIBLE com hpfSelected = null
  const finalPeak = Number.isFinite(bestTestedPeak) ? bestTestedPeak : maxRawSub;
  const hpfTuple = makeTuple('INFEASIBLE', bestTestedHz, null, finalPeak, bestTestedFreq, 'NO_FEASIBLE_HPF_IN_DOMAIN');
  return {
    hpfHz: bestTestedHz,
    needed: true,
    hpfStatus: 'INFEASIBLE',
    hpfCandidate: bestTestedHz,
    hpfSelected: null,
    xSubPeak: finalPeak,
    xNotch,
    xPassPeak,
    infeasibilityReason: 'NO_FEASIBLE_HPF_IN_DOMAIN',
    hpfTuple
  };
}

function runAutoDesignForCurrentState(source = 'manual', opts = {}) {
  const boxType = document.getElementById('boxType')?.value || 'bass-reflex';
  const profile = document.getElementById('autoDesignProfile')?.value || 'musical';
  const nDrivers = Math.max(1, parseInt(document.getElementById('simNumDrivers')?.value) || 1);
  const Fs = Math.max(10, parseFloat(document.getElementById('tsFs')?.value) || 40);
  const Qes_nom = Math.max(0.05, parseFloat(document.getElementById('tsQes')?.value) || 0.45);
  const Qms = Math.max(0.5, parseFloat(document.getElementById('tsQms')?.value) || 7.0);
  const deltaT = Math.max(0, parseFloat(document.getElementById('thermalDeltaT')?.value) || 0);
  const Qes = Qes_nom * (1.0 + 0.00393 * deltaT);
  const Qts = (Qms * Qes) / (Qms + Qes);
  const Vas = Math.max(1.0, (parseFloat(document.getElementById('tsVas')?.value) || 100) * nDrivers);
  const QL = Math.max(3.0, parseFloat(document.getElementById('qlInput')?.value) || 7);
  const Xmax_mm = Math.max(1.0, parseFloat(document.getElementById('tsXmax')?.value) || 10);
  const peEl = document.getElementById('tsPe');
  const peNominal = Math.max(10, parseFloat(peEl?.value) || 500);
  autoDesignNominalPe = peNominal;

  const dia = Math.max(4, parseFloat(document.getElementById('tsDia')?.value) || 12);
  const Re_nom = Math.max(0.2, parseFloat(document.getElementById('tsRe')?.value) || 4.0);
  const Re = Re_nom * (1.0 + 0.00393 * deltaT);
  const Le_mH = Math.max(0, parseFloat(document.getElementById('tsLe')?.value) || 0);
  const leExp = Math.max(0.1, parseFloat(document.getElementById('tsLeExp')?.value) || 1.0);
  const Sd_m2 = Math.max(1e-4, ((parseFloat(document.getElementById('tsSd')?.value) || 500) * nDrivers) / 10000.0);
  const PeTot = peNominal * nDrivers;
  const curPortType = document.getElementById('portType')?.value || 'round';
  const tempC = getProjectAtmosphere().tempC;
  const planarRearMode = (document.getElementById('wlPlanarRearMode')?.value === 'sealed') ? 'sealed' : 'vented';
  const isPlanarSealedAuto = (boxType === 'planar' && planarRearMode === 'sealed');
  if (typeof ensureOptimizerTargetsUi === 'function') ensureOptimizerTargetsUi();
  if (typeof syncOptimizerTargetsVisibility === 'function') syncOptimizerTargetsVisibility(boxType);
  const plan = synthesizeOptimalEnclosure({
    Fs, Qes, Qms, Qts, Vas, QL, nDrivers, dia, tempC, boxType, planarRearMode, profile,
    Re, Le_mH, leExp, Sd_m2, Pe: PeTot, Xmax_mm, portType: curPortType,
    useMultiVarBr: true
  });

  if (opts.enableHpfIfNeeded && typeof setHpfEnabled === 'function') {
    setHpfEnabled(false, false);
  }

  const vbEl = document.getElementById('vbInput');
  const vrEl = document.getElementById('vrInput');
  const fbEl = document.getElementById('fbInput');
  const fbVrEl = document.getElementById('fbVrInput');

  if (vbEl && boxType !== 'free-air') {
    vbEl.value = plan.Vb.toFixed(1);
    syncSliderRange('vbRange', plan.Vb, 5);
  }
  if ((boxType === 'bp4' || boxType === 'bp6') && vrEl && plan.Vr > 0) {
    vrEl.value = plan.Vr.toFixed(1);
    syncSliderRange('vrRange', plan.Vr, 5);
  }
  if (fbEl && (boxType === 'bass-reflex' || (boxType === 'planar' && !isPlanarSealedAuto) || boxType === 'bp4' || boxType === 'bp6')) {
    fbEl.value = plan.Fb.toFixed(2);
    syncSliderRange('fbRange', plan.Fb, 15);
  }
  if (boxType === 'bp6' && fbVrEl && plan.FbVr > 0) {
    fbVrEl.value = plan.FbVr.toFixed(1);
    syncSliderRange('fbVrRange', plan.FbVr, 15);
  }

  autoDesignExactFb = (boxType === 'bass-reflex' || (boxType === 'planar' && !isPlanarSealedAuto)) ? plan.Fb : null;
  autoDesignVbRef = (boxType === 'bass-reflex' || (boxType === 'planar' && !isPlanarSealedAuto)) ? plan.Vb : null;
  isAutoTune = (boxType === 'bass-reflex' || (boxType === 'planar' && !isPlanarSealedAuto));
  recalculate({ skipUi: true });

  // Etapa 2.5 (Refino Mecânico de Excursão na Banda Útil — "Camelo Equilibrado"):
  // Se o pico direito (acima de Fb) excede 95% de Xmax em Pe nominal, ajusta levemente (Vb, Fb) antes de cortar Pe
  if (opts.enableHpfIfNeeded && (boxType === 'bass-reflex' || (boxType === 'planar' && !isPlanarSealedAuto)) && currentCurves && Array.isArray(currentCurves.G8_ConeExcursion)) {
    const getPassPeak = () => {
      let pk = 0;
      const fMinP = Math.max(15, (currentCurves.meta?.Fb || plan.Fb) * 1.05);
      for (let i = 0; i < currentCurves.frequencies.length; i++) {
        const f = currentCurves.frequencies[i];
        if (f >= fMinP && f <= 260 && currentCurves.G8_ConeExcursion[i] > pk) pk = currentCurves.G8_ConeExcursion[i];
      }
      return pk;
    };
    const origPassPk = getPassPeak();
    if (origPassPk > Xmax_mm * 0.99) {
      let bestVb = plan.Vb, bestFb = plan.Fb, bestScore = Infinity, foundFeasible = false;
      let bestDiagVb = plan.Vb, bestDiagFb = plan.Fb, bestDiagPk = origPassPk;
      const minVbFloor = nDrivers * (dia >= 21 ? 140 : (dia >= 18 ? 115 : (dia >= 15 ? 65 : (dia >= 12 ? 28 : (dia >= 10 ? 16 : (dia >= 8 ? 8 : 4))))));
      const maxFbCap = Math.min(130.0, Math.max(plan.Fb * 1.45, Fs * 1.75));
      const vScales = [1.0, 0.92, 0.84, 0.80, 0.72, 0.60, 0.50];
      const fScales = [1.0, 1.06, 1.12, 1.18, 1.24, 1.30, 1.36, 1.42];
      const triedPairs = new Set();
      for (const sv of vScales) {
        const tryVb = Math.max(minVbFloor, +(plan.Vb * sv).toFixed(1));
        for (const sf of fScales) {
          const tryFb = Math.max(20.0, Math.min(maxFbCap, +(plan.Fb * sf).toFixed(2)));
          const pairKey = `${tryVb}|${tryFb}`;
          if (triedPairs.has(pairKey)) continue;
          triedPairs.add(pairKey);
          if (vbEl) vbEl.value = tryVb.toFixed(1);
          if (fbEl) fbEl.value = tryFb.toFixed(2);
          autoDesignExactFb = tryFb;
          autoDesignVbRef = tryVb;
          recalculate({ skipUi: true });
          const pkTry = getPassPeak();
          const respPk = Math.max(0, analyzeTransferAlignment({ boxType: 'bass-reflex', Fs, Qts, alpha: Vas / tryVb, Fb: tryFb, QL }).peakDb || 0);
          if (pkTry < bestDiagPk && (respPk <= 4.0 || pkTry <= Xmax_mm)) {
            bestDiagPk = pkTry;
            bestDiagVb = tryVb;
            bestDiagFb = tryFb;
          }
          // ALN-CRIT-02: barreira não compensável Xpk <= Xmax (proibida penalidade compensável)
          if (pkTry > Xmax_mm) continue;
          const ripplePen = Math.max(0, respPk - 3.5) * 8.0;
          const f3Pen = Math.max(0, (currentCurves.meta?.F3 || tryFb) - plan.Fb * 1.40) * 0.05;
          const devPen = Math.abs(1.0 - sv) * 4.5 + Math.abs(sf - 1.0) * 1.5;
          const score = ripplePen + f3Pen + devPen;
          if (!foundFeasible || score < bestScore) {
            foundFeasible = true;
            bestScore = score;
            bestVb = tryVb;
            bestFb = tryFb;
          }
        }
      }
      plan.Vb = foundFeasible ? bestVb : bestDiagVb;
      plan.Fb = foundFeasible ? bestFb : bestDiagFb;
      if (vbEl) { vbEl.value = plan.Vb.toFixed(1); syncSliderRange('vbRange', plan.Vb, 5); }
      if (fbEl) { fbEl.value = plan.Fb.toFixed(2); syncSliderRange('fbRange', plan.Fb, 15); }
      autoDesignExactFb = plan.Fb;
      autoDesignVbRef = plan.Vb;
      recalculate({ skipUi: true });
    }
  } else if (opts.enableHpfIfNeeded && boxType === 'sealed' && Qts <= 0.80 && currentCurves && Array.isArray(currentCurves.G8_ConeExcursion)) {
    // Etapa 2.5b (Selada): se excursão na banda útil (acima de 0.85·Fc) excede Xmax, enrijece Vb preservando Qtc <= 1.08
    const getSealedPeak = () => {
      const fcCur = currentCurves.meta?.fc || Fs;
      let pk = 0;
      for (let i = 0; i < currentCurves.frequencies.length; i++) {
        const f = currentCurves.frequencies[i];
        if (f >= Math.max(15, fcCur * 0.85) && f <= 260 && currentCurves.G8_ConeExcursion[i] > pk) pk = currentCurves.G8_ConeExcursion[i];
      }
      return pk;
    };
    const origSealedPk = getSealedPeak();
    if (origSealedPk > Xmax_mm * 0.95) {
      const minVbSealed = Math.max(2.0 * nDrivers, nDrivers * (dia >= 18 ? 60 : (dia >= 15 ? 35 : (dia >= 12 ? 18 : (dia >= 10 ? 10 : 4)))));
      let bestVbS = plan.Vb, bestPkS = origSealedPk, foundS = false;
      for (const sv of [0.85, 0.72, 0.60, 0.50, 0.40]) {
        const tryVb = Math.max(minVbSealed, +(plan.Vb * sv).toFixed(1));
        if (tryVb >= plan.Vb - 0.2) continue;
        const qtcTry = Qts * Math.sqrt(1.0 + Vas / tryVb);
        if (qtcTry > 1.08) continue;
        if (vbEl) vbEl.value = tryVb.toFixed(1);
        recalculate({ skipUi: true });
        const pkTry = getSealedPeak();
        if (pkTry <= Xmax_mm) {
          bestVbS = tryVb;
          foundS = true;
          break;
        }
        if (pkTry < bestPkS && qtcTry <= 0.98) {
          bestPkS = pkTry;
          bestVbS = tryVb;
        }
      }
      if (foundS || bestVbS !== plan.Vb) {
        plan.Vb = bestVbS;
        const fcNew = Fs * Math.sqrt(1.0 + Vas / plan.Vb);
        const qNew = Qts * Math.sqrt(1.0 + Vas / plan.Vb);
        plan.Fb = Math.round(fcNew * 10) / 10;
        plan.alignTag = `Selada Qtc=${qNew.toFixed(2)} · Fc=${fcNew.toFixed(0)}Hz`;
        if (vbEl) { vbEl.value = plan.Vb.toFixed(1); syncSliderRange('vbRange', plan.Vb, 5); }
        recalculate({ skipUi: true });
      }
    }
  }

  const allowPortUpgrade = (source === 'db' || source === 'manual' || source === 'profile' || source === 'db_sealed_fallback');
  if (boxType === 'bass-reflex') {
    autoSizeBassReflexPort(plan.velTarget, allowPortUpgrade);
    recalculate({ skipUi: true });

    // Etapa 2.8 (Expansão Aerodinâmica de Vb): em drivers de alta potência/motor forte que colapsam no piso mínimo
    // de volume e estouram o limite de velocidade do ar no duto (chuffing crítico), expande Vb progressivamente
    // preservando Xpk <= Xmax e ripple <= +3.5 dB para dar profundidade ao duto e atingir escoamento limpo.
    const curAirVel = currentCurves?.meta?.airVel || 0;
    const curVelLim = currentCurves?.meta?.velLimit || 24.0;
    if (allowPortUpgrade && curAirVel > curVelLim && vbEl) {
      const getBrPassPk = () => {
        if (!currentCurves || !Array.isArray(currentCurves.G8_ConeExcursion)) return 0;
        let pk = 0;
        const fMinP = Math.max(15, (currentCurves.meta?.Fb || plan.Fb) * 1.05);
        for (let i = 0; i < currentCurves.frequencies.length; i++) {
          const f = currentCurves.frequencies[i];
          if (f >= fMinP && f <= 260 && currentCurves.G8_ConeExcursion[i] > pk) pk = currentCurves.G8_ConeExcursion[i];
        }
        return pk;
      };
      const origVbAero = plan.Vb;
      const origPortAero = document.getElementById('portType')?.value || 'round';
      const origPassPkAero = getBrPassPk();
      const maxXpkGuard = Math.max(Xmax_mm, origPassPkAero * 1.02);
      const maxVbAero = Math.min(360.0 * nDrivers, Math.max(120.0 * nDrivers, Vas * 2.5));
      let bestAero = { vb: origVbAero, vel: curAirVel, port: origPortAero, improved: false };
      for (const mult of [1.22, 1.45, 1.72, 2.05, 2.45]) {
        const tryVb = Math.min(maxVbAero, +(origVbAero * mult).toFixed(1));
        if (tryVb <= origVbAero + 1.0) continue;
        vbEl.value = tryVb.toFixed(1);
        autoDesignVbRef = tryVb;
        const ptElA = document.getElementById('portType');
        if (ptElA) ptElA.value = 'round';
        autoSizeBassReflexPort(plan.velTarget, true);
        recalculate({ skipUi: true });
        const velTry = currentCurves?.meta?.airVel || Infinity;
        const limTry = currentCurves?.meta?.velLimit || 24.0;
        const pkTry = getBrPassPk();
        const respPkTry = Math.max(0, analyzeTransferAlignment({ boxType: 'bass-reflex', Fs, Qts, alpha: Vas / tryVb, Fb: plan.Fb, QL }).peakDb || 0);
        if (pkTry <= maxXpkGuard && respPkTry <= 3.5 && velTry < bestAero.vel) {
          bestAero = { vb: tryVb, vel: velTry, port: ptElA?.value || 'round', improved: true };
          if (velTry <= limTry) break;
        }
      }
      plan.Vb = bestAero.vb;
      vbEl.value = plan.Vb.toFixed(1);
      syncSliderRange('vbRange', plan.Vb, 5);
      autoDesignVbRef = plan.Vb;
      const ptElFinal = document.getElementById('portType');
      if (ptElFinal) ptElFinal.value = bestAero.improved ? 'round' : origPortAero;
      autoSizeBassReflexPort(plan.velTarget, bestAero.improved ? true : allowPortUpgrade);
      recalculate({ skipUi: true });
    }
  } else if (boxType === 'planar' && !isPlanarSealedAuto && (document.getElementById('wlPlanarStyle')?.value || 'square') === 'round') {
    const ptElPl = document.getElementById('portType');
    const prevPtPl = ptElPl ? ptElPl.value : 'round';
    if (ptElPl) ptElPl.value = 'round';
    autoSizeBassReflexPort(plan.velTarget, false);
    if (ptElPl) ptElPl.value = prevPtPl;
    recalculate();
  } else if (boxType === 'bp4' || boxType === 'bp6') {
    const curPtBp = document.getElementById('portType')?.value || 'round';
    const keepManualSlotBp = (source === 'manual' || source === 'profile' || source === 'bp_synth') && (curPtBp === 'slot' || curPtBp === 'slot_wall');
    autoSizeBandPassPorts(boxType, true, allowPortUpgrade && !keepManualSlotBp, keepManualSlotBp);
  }

  // Calcula HPF subsônico ótimo com simetria de dois picos (pico esquerdo equilibrado com pico direito <= 92% Xmax)
  // BF-PROT-ALIGNMENT §3.6 (ALN-CRIT-05): ancora bp4 em fcR, inclui sealed e publica tupla de 14 campos
  const hpfPlan = computeOptimalHpfHz(boxType, plan.Fb, plan.FbVr, currentCurves?.meta?.fc || Fs, Xmax_mm, {
    fcR: currentCurves?.meta?.bpMetrics?.fcR || 0,
    nominalRefPowerW: peNominal
  });
  const hpfEl = document.getElementById('hpfCutoff');
  if (hpfEl && hpfPlan.hpfSelected !== null) hpfEl.value = String(hpfPlan.hpfSelected);
  else if (hpfEl && hpfPlan.hpfCandidate !== null) hpfEl.value = String(hpfPlan.hpfCandidate);
  if (opts.enableHpfIfNeeded && typeof setHpfEnabled === 'function') {
    setHpfEnabled(Boolean(hpfPlan.needed && (hpfPlan.hpfStatus === 'FEASIBLE' || hpfPlan.hpfCandidate !== null)), false);
  }
  recalculate();

  // Etapa 4: telemetria somente leitura do teto mecânico (95% Xmax) — NUNCA mutar #tsPe nominal do driver
  let peLimitMech = null;
  let finalMaxXpk = 0;
  let finalMaxXpkFreq = 0;
  if (currentCurves && Array.isArray(currentCurves.G8_ConeExcursion)) {
    for (let i = 0; i < currentCurves.frequencies.length; i++) {
      const f = currentCurves.frequencies[i];
      if (f >= 5 && f <= 300 && currentCurves.G8_ConeExcursion[i] > finalMaxXpk) {
        finalMaxXpk = currentCurves.G8_ConeExcursion[i];
        finalMaxXpkFreq = f;
      }
    }
    if (opts.enableHpfIfNeeded && finalMaxXpk > Xmax_mm * 0.97) {
      const peSafe = Math.max(2, Math.floor(peNominal * Math.pow((Xmax_mm * 0.95) / finalMaxXpk, 2)));
      if (peSafe < peNominal) peLimitMech = peSafe;
    }
  }
  plan.peLimitMech = peLimitMech;
  plan.hpfStatus = hpfPlan.hpfStatus;
  if (hpfPlan.hpfTuple) {
    hpfPlan.hpfTuple.F3_sistema = (currentCurves && currentCurves.meta && Number.isFinite(currentCurves.meta.F3_sys))
      ? currentCurves.meta.F3_sys
      : ((currentCurves && currentCurves.meta && Number.isFinite(currentCurves.meta.F3)) ? currentCurves.meta.F3 : hpfPlan.hpfTuple.F3_sistema);
    hpfPlan.hpfTuple.xMaxPredictedMm = finalMaxXpk > 0 ? finalMaxXpk : hpfPlan.hpfTuple.xMaxPredictedMm;
    hpfPlan.hpfTuple.xMaxFreqHz = finalMaxXpk > 0 ? finalMaxXpkFreq : hpfPlan.hpfTuple.xMaxFreqHz;
    hpfPlan.hpfTuple.xMaxMarginPct = (Xmax_mm > 0 && finalMaxXpk > 0) ? +(((Xmax_mm - finalMaxXpk) / Xmax_mm) * 100.0).toFixed(2) : hpfPlan.hpfTuple.xMaxMarginPct;
  }
  plan.hpfTuple = hpfPlan.hpfTuple;

  // Dimensões ortogonais (BF-WF-001 / ALN-CRIT-02): nunca promover INFEASIBLE/UNVERIFIED a FEASIBLE
  const violatedBarriers = [];
  let feasibilityStatus = 'FEASIBLE';
  let infeasibilityReason = null;
  if (boxType === 'planar') {
    feasibilityStatus = 'UNVERIFIED';
    infeasibilityReason = 'EXTREMUM_UNVERIFIED';
    violatedBarriers.push('EXTREMUM_UNVERIFIED');
  } else if (hpfPlan.hpfStatus === 'UNVERIFIED') {
    feasibilityStatus = 'UNVERIFIED';
    infeasibilityReason = hpfPlan.infeasibilityReason || 'MISSING_CURVES_OR_XMAX';
    violatedBarriers.push('HPF_UNVERIFIED');
  } else {
    if (finalMaxXpk > Xmax_mm) violatedBarriers.push('EXCURSION_OVER_XMAX');
    if (hpfPlan.hpfStatus === 'INFEASIBLE') violatedBarriers.push('HPF_INFEASIBLE');
    const velLim = (currentCurves && currentCurves.meta && Number.isFinite(currentCurves.meta.velLimit)) ? currentCurves.meta.velLimit : Infinity;
    const airVelCur = (currentCurves && currentCurves.meta && Number.isFinite(currentCurves.meta.airVel)) ? currentCurves.meta.airVel : 0;
    if ((boxType === 'bass-reflex' || boxType === 'bp4' || boxType === 'bp6') && airVelCur > velLim) {
      violatedBarriers.push('PORT_AIR_VELOCITY_CRITICAL');
    }
    if (typeof lastElectricalAudit !== 'undefined' && lastElectricalAudit && lastElectricalAudit.valid === false) {
      violatedBarriers.push('ELECTRICAL_CRITICAL');
    }
    if (violatedBarriers.length > 0) {
      feasibilityStatus = 'INFEASIBLE';
      infeasibilityReason = violatedBarriers[0];
    }
  }
  const integralProtectionOk = (feasibilityStatus === 'FEASIBLE' && hpfPlan.hpfStatus === 'FEASIBLE' && violatedBarriers.length === 0);
  plan.feasibilityStatus = feasibilityStatus;
  plan.buildApproval = (feasibilityStatus === 'FEASIBLE') ? 'APPROVED_FOR_BUILD' : 'REJECTED_FOR_BUILD';
  plan.exportAuthorization = (feasibilityStatus === 'FEASIBLE') ? 'EXPORTED_APPROVED' : 'BLOCKED';
  plan.violatedBarriers = violatedBarriers;
  plan.infeasibilityReason = infeasibilityReason;
  plan.integralProtectionOk = integralProtectionOk;
  if (currentCurves && currentCurves.meta) {
    currentCurves.meta.hpfStatus = hpfPlan.hpfStatus;
    currentCurves.meta.hpfTuple = hpfPlan.hpfTuple;
    currentCurves.meta.integralProtectionOk = integralProtectionOk;
    currentCurves.meta.feasibilityStatus = feasibilityStatus;
    currentCurves.meta.buildApproval = plan.buildApproval;
  }

  autofixWoodlockGeometry(`auto-design ${boxType}/${profile}`, { resetToMin: true });
  if ((boxType === 'bass-reflex' || boxType === 'bp4' || boxType === 'bp6') && document.getElementById('portType')?.value === 'slot_wall' && syncSlotWidthToBoxSpan()) {
    recalculate();
    updateWoodlock();
  }

  // Em micro-gabinetes vindos do Banco DB onde nenhum duto reto cabe fisicamente (BR ou BP6), migra automaticamente
  if (source === 'db' && (boxType === 'bass-reflex' || boxType === 'bp6') && lastBuildPack && !lastBuildPack.validation.valid && lastBuildPack.validation.issues.some(i => i.code === 'PORT_DEPTH_COLLISION')) {
    const btEl = document.getElementById('boxType');
    const nextTopo = (boxType === 'bp6') ? 'bass-reflex' : 'sealed';
    if (btEl) btEl.value = nextTopo;
    lastActiveTopology = nextTopo;
    return runAutoDesignForCurrentState('db_sealed_fallback', opts);
  }

  const adSt = document.getElementById('autoDesignStatus');
  if (adSt) {
    adSt.style.display = 'block';
    const velTxt = (boxType === 'bass-reflex' || boxType === 'planar' || boxType === 'bp4' || boxType === 'bp6')
      ? ` · Ar ${(currentCurves?.meta?.airVel || 0).toFixed(1)} m/s`
      : '';
    const hpfTxt = ` · HPF ${hpfPlan.hpfHz}Hz`;
    const finalMaxX = (currentCurves && Array.isArray(currentCurves.G8_ConeExcursion))
      ? Math.max(...currentCurves.G8_ConeExcursion) : 0;
    const xPct = Xmax_mm > 0 ? Math.round((finalMaxX / Xmax_mm) * 100) : 0;
    const xTxt = (finalMaxX > 0) ? ` · Xpk ${finalMaxX.toFixed(1)}/${Xmax_mm}mm (${xPct}%)` : '';
    const peTxt = (peLimitMech !== null) ? ` · <span style="color:#facc15;">P_lim Xmax: ${peLimitMech}W</span>` : '';
    const fbNote = (source === 'db_sealed_fallback') ? ' (micro-caixa)' : '';
    adSt.innerHTML = `<span style="color:var(--success);">${plan.alignTag}${fbNote}</span>${velTxt}${hpfTxt}${xTxt}${peTxt}`;
  }
  lastAutoDesignPlan = plan;
  return plan;
}

function onAutoDesignProfileChange() {
  runAutoDesignForCurrentState('profile', { enableHpfIfNeeded: true });
}

function autoSizeBandPassPorts(topo, resetCount = false, allowUpgrade = false, preserveManualSlot = false) {
  if (topo !== 'bp4' && topo !== 'bp6') return;
  const pEl = document.getElementById('portType');
  let pType = pEl ? pEl.value : 'round';
  const nEl = document.getElementById('numDucts');
  const dEl = document.getElementById('ductDia');
  const nVrEl = document.getElementById('numDuctsVr');
  const dVrEl = document.getElementById('ductDiaVr');
  const dThick = parseFloat(document.getElementById('ductThick')?.value) || 3;
  const dThickVr = parseFloat(document.getElementById('ductThickVr')?.value) || 3;
  const Vb = Math.max(1, parseFloat(document.getElementById('vbInput')?.value) || 50);
  const Vr = Math.max(1, parseFloat(document.getElementById('vrInput')?.value) || 50);
  const Fb = Math.max(10, parseFloat(document.getElementById('fbInput')?.value) || 65);
  const FbVr = Math.max(10, parseFloat(document.getElementById('fbVrInput')?.value) || 38);
  const cVal = getProjectAtmosphere().c;
  const velWarn5 = cVal * 0.05;
  const velCrit7 = cVal * 0.07;
  const diaBpP = Math.max(4, parseFloat(document.getElementById('tsDia')?.value) || 12);
  const estBmm = Math.max(260, diaBpP * 25.4 * 1.06 + 80);
  const domBmm = parseFloat(document.getElementById('wlHeightB')?.value) || estBmm;
  const refBmm = resetCount ? estBmm : Math.max(estBmm, domBmm);
  const maxSafeLv = Math.min(42.0, Math.max(16.0, (refBmm - 65) / 10.0));
  const bpM = (currentCurves && currentCurves.meta && currentCurves.meta.bpMetrics) || null;
  // ALN-CRIT-06: converter velocidade de pico (Pg_pk em 03b) para RMS antes de comparar com velWarn5/velCrit7
  const maxUpf = (bpM && Number.isFinite(bpM.maxUpf) && bpM.maxUpf > 0) ? (bpM.maxUpf / Math.SQRT2) : (0.15 / Math.SQRT2);
  const maxUpr = (bpM && Number.isFinite(bpM.maxUpr) && bpM.maxUpr > 0) ? (bpM.maxUpr / Math.SQRT2) : (0.15 / Math.SQRT2);

  const solveBpSlot = (slotType) => {
    const kEnd = portEndCorrection(slotType);
    const areaForLv = (vL, fHz, lvM) => {
      const w = 2.0 * Math.PI * Math.max(1, fHz);
      const aC = (cVal * cVal) / (w * w * Math.max(0.001, vL / 1000.0));
      const bC = kEnd * 2.0 / Math.sqrt(Math.PI);
      const u = (bC + Math.sqrt(bC * bC + 4.0 * aC * Math.max(0.01, lvM))) / (2.0 * aC);
      return u * u * 10000.0;
    };
    const minAreaF = areaForLv(Vb, Fb, 0.045);
    const maxAreaF = areaForLv(Vb, Fb, Math.max(0.18, maxSafeLv / 100.0));
    const aeroAreaF = (maxUpf / velWarn5) * 10000.0;
    const targetAreaF = Math.min(maxAreaF, Math.max(minAreaF, aeroAreaF));
    let targetAreaR = targetAreaF;
    if (topo === 'bp6') {
      const minAreaR = areaForLv(Vr, FbVr, 0.045);
      const maxAreaR = areaForLv(Vr, FbVr, Math.max(0.20, maxSafeLv / 100.0));
      const aeroAreaR = (maxUpr / velWarn5) * 10000.0;
      targetAreaR = Math.min(maxAreaR, Math.max(minAreaR, aeroAreaR));
    }
    const bpCTopMm = (typeof lastBuildPack !== 'undefined' && lastBuildPack?.dimensions?.C_top > 0)
      ? lastBuildPack.dimensions.C_top : 0;
    const bpCTopCm = bpCTopMm > 0 ? Math.max(15, Math.min(80, Math.round((bpCTopMm / 10.0) * 2) / 2)) : 0;
    const swNew = (bpCTopCm > 0)
      ? bpCTopCm
      : Math.max(15, Math.min(48, Math.round(Math.sqrt(Math.max(targetAreaF, targetAreaR) * 3.5) * 2) / 2));
    const shNew = Math.max(1.8, Math.min(20, Math.round((targetAreaF / swNew) * 2) / 2));
    const shVrNew = (topo === 'bp6')
      ? Math.max(1.8, Math.min(20, Math.round((targetAreaR / swNew) * 2) / 2))
      : shNew;
    const pgF = computePortGeometry({ portType: slotType, slotW: swNew, slotH: shNew, Fb, Vb, c: cVal });
    const pgR = (topo === 'bp6') ? computePortGeometry({ portType: slotType, slotW: swNew, slotH: shVrNew, Fb: FbVr, Vb: Vr, c: cVal }) : null;
    const velF = maxUpf / Math.max(1e-6, pgF.Sp);
    const velR = (topo === 'bp6' && pgR) ? (maxUpr / Math.max(1e-6, pgR.Sp)) : 0;
    const lvMinOk = pgF.LvCm >= 2.0 && (!pgR || pgR.LvCm >= 2.0);
    const lvOk = lvMinOk && pgF.LvCm <= maxSafeLv + 1.0 && (!pgR || pgR.LvCm <= maxSafeLv + 1.0);
    return { swNew, shNew, shVrNew, velMax: Math.max(velF, velR), lvOk, lvMinOk };
  };

  if (pType === 'round' || pType === 'flared') {
    const pickRound = (modeType, chamberVb, chamberFb, chamberThick, maxUp, curN, curD) => {
      const candMaxLv = (tryD) => Math.min(maxSafeLv, Math.max(12.0, (refBmm - (tryD * 25.4 + 2.0 * chamberThick + 12.0)) / 10.0));
      const curPg = computePortGeometry({ portType: modeType, numDucts: curN, ductDia: curD, ductThick: chamberThick, Fb: chamberFb, Vb: chamberVb, c: cVal });
      const curVel = maxUp / Math.max(1e-6, curPg.Sp);
      if (!resetCount && curPg.LvCm >= 4.0 && curPg.LvCm <= candMaxLv(curD) && curVel <= (curPg.velWarn || 17.2) * 1.15) {
        return [curN, curD, curVel, true];
      }
      const diaBpP = Math.max(4, parseFloat(document.getElementById('tsDia')?.value) || 12);
      const candidates = (diaBpP <= 8)
        ? [[1, 3], [1, 2.5], [1, 2], [1, 4], [1, 5], [2, 3], [2, 4]]
        : [[1, 6], [1, 8], [1, 5], [1, 4], [1, 10], [1, 3], [2, 6], [2, 8], [2, 10], [3, 6], [3, 8], [2, 5], [2, 4], [2, 3], [1, 2.5], [1, 2]];
      const minLvCm = Math.max(2.0, ((parseFloat(document.getElementById('wlThickness')?.value) || 18) / 10.0) + 0.2);
      let tier1 = null, tier2 = null, tier3 = null;
      for (const [tryN, tryD] of candidates) {
        const pg = computePortGeometry({ portType: modeType, numDucts: tryN, ductDia: tryD, ductThick: chamberThick, Fb: chamberFb, Vb: chamberVb, c: cVal });
        const vel = maxUp / Math.max(1e-6, pg.Sp);
        const lvCap = candMaxLv(tryD);
        if (pg.LvCm >= 4.5 && pg.LvCm <= lvCap && vel <= (pg.velWarn || 17.2) * 1.15) {
          tier1 = [tryN, tryD, vel, true];
          break;
        }
        if (pg.LvCm >= 4.5 && pg.LvCm <= lvCap) {
          if (!tier2 || (tryN === 1 && tier2[0] > 1 && vel <= tier2[2] * 1.25) || (tryN === tier2[0] && vel < tier2[2]) || (tier2[0] === 1 && tryN > 1 && vel < tier2[2] * 0.72)) {
            tier2 = [tryN, tryD, vel, false];
          }
        } else if (pg.LvCm >= minLvCm && pg.LvCm <= lvCap) {
          if (!tier3 || vel < tier3[2]) tier3 = [tryN, tryD, vel, false];
        }
      }
      const chosen = tier1 || tier2 || tier3;
      return chosen || [1, curD, curVel, false];
    };

    const applyRoundMode = (modeType) => {
      let velF = 0, velR = 0;
      if (nEl && dEl) {
        const [bestN, bestD, vF] = pickRound(modeType, Vb, Fb, dThick, maxUpf, parseInt(nEl.value) || 1, parseFloat(dEl.value) || 6);
        nEl.value = String(bestN);
        dEl.value = String(bestD);
        velF = vF;
      }
      if (topo === 'bp6' && nVrEl && dVrEl) {
        const [bestNVr, bestDVr, vR] = pickRound(modeType, Vr, FbVr, dThickVr, maxUpr, parseInt(nVrEl.value) || 1, parseFloat(dVrEl.value) || 6);
        nVrEl.value = String(bestNVr);
        dVrEl.value = String(bestDVr);
        velR = vR;
      }
      return Math.max(velF, velR);
    };

    let peakVel = applyRoundMode(pType);

    // Upgrade automático aerodinâmico em Band-Pass quando tubos retos estouram o limite laminar:
    // - BP4: promove p/ flared (24 m/s) ou slot_wall se ainda > 24 m/s e régua entregar menor velocidade
    // - BP6: promove p/ flared mantendo dutos VF e VR independentes (régua única em BP6 estrangula VF)
    if (allowUpgrade && pType === 'round' && pEl && peakVel > velWarn5 * 1.05) {
      pEl.value = 'flared';
      pType = 'flared';
      const flaredVel = applyRoundMode('flared');
      if (topo === 'bp4' && flaredVel > velCrit7) {
        const swEl = document.getElementById('slotW');
        const shEl = document.getElementById('slotH');
        const sl = solveBpSlot('slot_wall');
        if (swEl && shEl && sl.lvOk && sl.velMax < flaredVel * 0.90) {
          pEl.value = 'slot_wall';
          swEl.value = sl.swNew.toFixed(1);
          shEl.value = sl.shNew.toFixed(1);
          recalculate();
          return;
        }
      }
    }
    recalculate();
  } else if (pType === 'slot' || pType === 'slot_wall') {
    const swEl = document.getElementById('slotW');
    const shEl = document.getElementById('slotH');
    const shVrEl = document.getElementById('slotHVr');
    if (swEl && shEl) {
      const swCur = Math.max(10, parseFloat(swEl.value) || 35);
      const shCur = Math.max(2, parseFloat(shEl.value) || 6);
      const shVrRaw = parseFloat(shVrEl?.value);
      const shVrCur = (topo === 'bp6' && Number.isFinite(shVrRaw) && shVrRaw >= 1.2) ? shVrRaw : shCur;
      const pgF = computePortGeometry({ portType: pType, slotW: swCur, slotH: shCur, Fb, Vb, c: cVal });
      const pgR = (topo === 'bp6') ? computePortGeometry({ portType: pType, slotW: swCur, slotH: shVrCur, Fb: FbVr, Vb: Vr, c: cVal }) : null;
      const velF = maxUpf / Math.max(1e-6, pgF.Sp);
      const velR = (topo === 'bp6' && pgR) ? (maxUpr / Math.max(1e-6, pgR.Sp)) : 0;
      const minLvSlotCm = Math.max(2.0, ((parseFloat(document.getElementById('wlThickness')?.value) || 18) / 10.0) + 0.2);
      if (resetCount || pgF.LvCm < minLvSlotCm || pgF.LvCm > maxSafeLv || (pgR && (pgR.LvCm < minLvSlotCm || pgR.LvCm > maxSafeLv)) || velF > velWarn5 * 1.15 || velR > velWarn5 * 1.15) {
        const sl = solveBpSlot(pType);
        if (((!preserveManualSlot && !sl.lvOk) || !sl.lvMinOk) && (topo === 'bp4' || topo === 'bp6') && pEl) {
          // Régua em BP não satisfaz Lv >= 2 cm (ou maxSafeLv no auto-design): promove para dutos independentes flared
          pEl.value = 'flared';
          autoSizeBandPassPorts(topo, true, false);
          return;
        }
        swEl.value = sl.swNew.toFixed(1);
        shEl.value = sl.shNew.toFixed(1);
        if (topo === 'bp6' && shVrEl) shVrEl.value = sl.shVrNew.toFixed(1);
        recalculate();
      }
    }
  }
}

function selectTopology(topo) {
  bpSynthClampNote = '';
  const el = document.getElementById('boxType');
  const prevTopo = lastActiveTopology || (el ? el.value : '');
  lastActiveTopology = topo;
  if (el) el.value = topo;
  if (prevTopo !== topo) {
    if (typeof autoDesignExactFb !== 'undefined') autoDesignExactFb = null;
    if (typeof autoDesignVbRef !== 'undefined') autoDesignVbRef = null;
    if (typeof setHpfEnabled === 'function') setHpfEnabled(false, false);
    if (typeof setLpfEnabled === 'function') setLpfEnabled(false, false);
    if (typeof bumpProjectStateRev === 'function') bumpProjectStateRev('protection');
  }
  if (typeof bumpProjectStateRev === 'function') bumpProjectStateRev('alignment');
  if (typeof sanitizeTopologyState === 'function') sanitizeTopologyState(topo);
  if (typeof syncOptimizerTargetsVisibility === 'function') syncOptimizerTargetsVisibility(topo);
  const vbEl = document.getElementById('vbInput');
  const vrEl = document.getElementById('vrInput');
  const fbEl = document.getElementById('fbInput');
  const fbVrEl = document.getElementById('fbVrInput');
  const fbR = document.getElementById('fbRange');
  const VbCur = parseFloat(vbEl?.value) || 80;
  const curVr = parseFloat(vrEl?.value) || 0;
  const isTinyDriverBp4 = (topo === 'bp4' && VbCur < 20 && curVr > 0 && curVr < 20);

  if (fbR && isAutoTune) {
    fbR.min = 20;
    fbR.max = 80;
  }

  // Com Modo Automático ligado ao trocar de topologia, sintetiza automaticamente o melhor Vb/VR/Fb/duto p/ a nova topologia
  if (isAutoTune && prevTopo !== topo && !isTinyDriverBp4 && typeof runAutoDesignForCurrentState === 'function') {
    runAutoDesignForCurrentState('topology', { enableHpfIfNeeded: false });
    return;
  }

  const enteringBp = (topo === 'bp4' || topo === 'bp6') && (prevTopo !== 'bp4' && prevTopo !== 'bp6');
  if (topo === 'bp4' || topo === 'bp6') {
    if (enteringBp && isAutoTune && !isTinyDriverBp4 && vbEl && vrEl && VbCur >= 20 && (curVr < 0.5 || (Math.abs(curVr - 60) < 0.01 && VbCur > curVr * 1.15))) {
      const targetVr = Math.max(15, Math.round(VbCur));
      const targetVf = Math.max(10, Math.round(targetVr * (topo === 'bp6' ? 0.55 : 0.50)));
      vrEl.value = targetVr;
      vbEl.value = targetVf;
      syncSliderRange('vbRange', targetVf, 5);
    } else if (vrEl && (!curVr || curVr < 0.5)) {
      vrEl.value = Math.max(0.5, Math.round(VbCur * 0.75 * 10) / 10);
    }
  }
  if (vrEl && parseFloat(vrEl.value) > 0) syncSliderRange('vrRange', parseFloat(vrEl.value), 5);
  if (topo === 'bp6' && fbVrEl && fbEl) {
    const fbF = parseFloat(fbEl.value) || 65;
    if (!parseFloat(fbVrEl.value) || parseFloat(fbVrEl.value) >= fbF) {
      fbVrEl.value = Math.max(18, Math.round(fbF * 0.62));
    }
    syncSliderRange('fbVrRange', parseFloat(fbVrEl.value), 15);
  }
  recalculate();
  if ((topo === 'bp4' || topo === 'bp6') && isAutoTune) {
    autoSizeBandPassPorts(topo, enteringBp);
  }
  autofixWoodlockGeometry(`topologia ${topo}`, { resetToMin: true });
}

function syncSlotWidthToBoxSpan() {
  const boxType = document.getElementById('boxType')?.value || 'bass-reflex';
  const portType = document.getElementById('portType')?.value || 'round';
  const isBp = (boxType === 'bp4' || boxType === 'bp6');
  if ((!isBp && boxType !== 'bass-reflex') || portType !== 'slot_wall') return false;
  const swEl = document.getElementById('slotW');
  const shEl = document.getElementById('slotH');
  const elA = document.getElementById('wlWidthA');
  const elB = document.getElementById('wlHeightB');
  if (!swEl || !shEl || !elA || !elB) return false;
  let spanMm = 0;
  if (isBp) {
    const cTopBp = (typeof lastBuildPack !== 'undefined' && lastBuildPack?.dimensions?.C_top > 0)
      ? lastBuildPack.dimensions.C_top : 0;
    if (cTopBp <= 0) return false;
    spanMm = cTopBp;
  } else {
    const A = parseFloat(elA.value) || 400;
    const B = parseFloat(elB.value) || 400;
    const t = parseFloat(document.getElementById('wlThickness')?.value) || 18;
    const nDrivers = Math.max(1, parseInt(document.getElementById('simNumDrivers')?.value) || 1);
    const slotOrient = document.getElementById('wlSlotOrient')?.value || 'horizontal';
    const portLayout = document.getElementById('wlPortLayout')?.value || 'standard';
    const isShared = (nDrivers === 2 && portLayout === 'center_shared');
    spanMm = (slotOrient === 'vertical')
      ? B
      : ((nDrivers === 2 && !isShared) ? Math.max(100, (A - t) / 2.0) : A);
  }
  const targetSwCm = +(spanMm / 10.0).toFixed(1);
  const curSw = Math.max(5, parseFloat(swEl.value) || 35);
  const curSh = Math.max(1.2, parseFloat(shEl.value) || 6);
  if (Math.abs(curSw - targetSwCm) < 0.25) return false;
  const curArea = curSw * curSh;
  const minSh = isBp ? 1.2 : 1.8;
  const newSh = Math.max(minSh, Math.min(18.0, Math.round((curArea / targetSwCm) * 2) / 2));
  swEl.value = targetSwCm.toFixed(1);
  shEl.value = newSh.toFixed(1);
  if (boxType === 'bp6') {
    const shVrEl = document.getElementById('slotHVr');
    const curShVr = parseFloat(shVrEl?.value);
    if (shVrEl && Number.isFinite(curShVr) && curShVr >= 1.2) {
      const newShVr = Math.max(minSh, Math.min(20.0, Math.round(((curSw * curShVr) / targetSwCm) * 2) / 2));
      shVrEl.value = newShVr.toFixed(1);
    }
  }
  return true;
}

function onSlotOrientChange() {
  syncSlotWidthToBoxSpan();
  recalculate();
  autofixWoodlockGeometry('orientação duto régua');
  if (syncSlotWidthToBoxSpan()) {
    recalculate();
    updateWoodlock();
  }
}

function onPortLayoutChange() {
  const topo = document.getElementById('boxType')?.value || 'bass-reflex';
  const pType = document.getElementById('portType')?.value || 'round';
  if (topo === 'bass-reflex' && (pType === 'round' || pType === 'flared' || pType === 'slot_wall')) {
    autoSizeBassReflexPort(getProjectAtmosphere().c * 0.05, false);
  }
  syncSlotWidthToBoxSpan();
  recalculate();
  autofixWoodlockGeometry('arranjo 2 subs / duto');
  if (syncSlotWidthToBoxSpan()) {
    recalculate();
    updateWoodlock();
  }
}

function onPortTypeChange() {
  const topo = document.getElementById('boxType')?.value || 'bass-reflex';
  if (typeof sanitizeTopologyState === 'function') sanitizeTopologyState(topo);
  if (typeof syncOptimizerTargetsVisibility === 'function') syncOptimizerTargetsVisibility(topo);
  const pType = document.getElementById('portType')?.value || 'round';
  if (pType === 'triangle') {
    const tcEl = document.getElementById('triCount');
    if (tcEl && !tcEl.value) tcEl.value = '4';
  }
  if (topo === 'bass-reflex') {
    autoSizeBassReflexPort(getProjectAtmosphere().c * 0.05, false);
    if (pType === 'slot_wall') syncSlotWidthToBoxSpan();
  }
  recalculate();
  if (topo === 'bp4' || topo === 'bp6') {
    const allowUpgrade = !(pType === 'slot' || pType === 'slot_wall');
    autoSizeBandPassPorts(topo, true, allowUpgrade, !allowUpgrade);
  }
  autofixWoodlockGeometry(`duto ${pType}`);
}

// Coeficientes empacotados de correção de extremidade: ΔL = kEnd · dEndM (ver computePortGeometry).
// Origem conferida em 2026-12-17 (WP-12) contra R-14 (DUTOS.pdf, cópia local):
//  - round / slot: 0,732 = 1 boca flangeada + 1 livre. R-14 eq. (1.14)–(1.23):
//      Lc = (0,27√π + 0,195√π)·√S = 0,465·√π·√S; para S = πD²/4 → 0,465·(π/2)·D = 0,7304·D
//      (clássico Rayleigh/Levine-Schwinger: 4/(3π) + 0,3066 = 0,7310). Classe B.
//  - flared: 0,850 ≈ 8/(3π) = 0,8488 = 2 bocas flangeadas (2 × 4/(3π)); hipótese de projeto para boca
//      flareada, sem medição dedicada — Classe C.
//  - slot_wall / triangle: 1,343 = coeficiente empírico b = 1,34312 de R-14 eq. (1.86), ajuste de 2 medições
//      (D = 10 cm, Vb = 250 L) em par com a = 38993; NÃO é derivação geométrica para fenda junto à parede nem
//      para triângulo de canto (R-13 é 2ª mão; R-15 pendente cobre perda em cotovelo) — Classe C.
function portEndCorrection(portType) {
  if (portType === 'flared') return 0.850;
  if (portType === 'slot_wall' || portType === 'triangle') return 1.343;
  return 0.732;
}

function computePortGeometry(opts) {
  const portType = opts.portType || 'round';
  const isSlot = (portType === 'slot' || portType === 'slot_wall');
  const isTri = (portType === 'triangle');
  const numD = Math.max(1, parseInt(opts.numDucts) || 1);
  const Fb = Math.max(1.0, parseFloat(opts.Fb) || 40.0);
  const Vb = Math.max(0.5, parseFloat(opts.Vb) || 50.0);
  const cVal = opts.c || speedOfSound(20);

  let Sp = 0;
  let DeqM = 0;
  let DeqIn = 0;
  let DhCm = 0;
  let aspectRatio = 1.0;
  const kEnd = portEndCorrection(portType);
  const velWarn = +(cVal * 0.05).toFixed(1);
  const velLimit = (opts && Number.isFinite(opts.velLimitCfg) && opts.velLimitCfg > 0)
    ? +opts.velLimitCfg.toFixed(1)
    : ((portType === 'flared') ? Math.max(24.0, +(cVal * 0.07).toFixed(1)) : +(cVal * 0.07).toFixed(1));
  let hypCm = 0;

  if (isTri) {
    const nTri = Math.max(1, Math.min(8, parseInt(opts.triCount) || 4));
    const aCm = Math.max(1.5, parseFloat(opts.triA) || 14.0);
    const bCm = Math.max(1.5, parseFloat(opts.triB) || 14.0);
    hypCm = Math.sqrt(aCm * aCm + bCm * bCm);
    const areaOneCm2 = 0.5 * aCm * bCm;
    Sp = (nTri * areaOneCm2) / 10000.0;
    DeqM = 2.0 * Math.sqrt(Sp / Math.PI);
    var triDeqOneM = 2.0 * Math.sqrt((areaOneCm2 / 10000.0) / Math.PI);
    DeqIn = DeqM / 0.0254;
    DhCm = (4.0 * areaOneCm2) / (aCm + bCm + hypCm);
    aspectRatio = Math.max(aCm, bCm) / Math.min(aCm, bCm);
  } else if (isSlot) {
    const numSlots = Math.max(1, parseInt(opts.numSlots, 10) || 1);
    const wCm = Math.max(0.5, parseFloat(opts.slotW) || 35.0);
    const hCm = Math.max(0.5, parseFloat(opts.slotH) || 6.0);
    const spOneM2 = (wCm / 100.0) * (hCm / 100.0);
    Sp = numSlots * spOneM2;
    DeqM = 2.0 * Math.sqrt(Sp / Math.PI);
    var slotDeqOneM = 2.0 * Math.sqrt(spOneM2 / Math.PI);
    DeqIn = DeqM / 0.0254;
    DhCm = (2.0 * wCm * hCm) / (wCm + hCm);
    aspectRatio = Math.max(wCm, hCm) / Math.min(wCm, hCm);
  } else {
    const dDia = Math.max(0.5, parseFloat(opts.ductDia) || 4.0);
    Sp = numD * Math.PI * Math.pow((dDia * 0.0254) / 2.0, 2);
    DeqIn = dDia * Math.sqrt(numD);
    DeqM = DeqIn * 0.0254;
    DhCm = dDia * 2.54;
    aspectRatio = 1.0;
  }

  const omega_b = 2.0 * Math.PI * Fb;
  const LeffM = (cVal * cVal * Sp) / (Math.pow(omega_b, 2) * (Vb / 1000.0));
  // Definição de d = dEndM (WP-12):
  //  - circular (round/flared): diâmetro interno de UM duto (ductDia), não o equivalente do feixe (DeqM = dDia·√N);
  //  - slot/slot_wall: diâmetro equivalente de ÁREA da boca única, DeqM = 2√(Sp/π) (não o hidráulico Dh = 4Sp/P);
  //  - triangle: diâmetro equivalente de UM triângulo de canto (triDeqOneM = 2√(A_tri/π)), não o total.
  // Acoplamento mútuo: R-14 eq. (1.58)–(1.70) despreza a alteração de Lc pela proximidade das bocas; o modelo
  // segue esse regime desacoplado (cada boca com seu próprio dEndM), sem termo de acoplamento empírico.
  const dEndM = isTri ? triDeqOneM : ((!isSlot) ? (Math.max(0.5, parseFloat(opts.ductDia) || 4.0) * 0.0254) : slotDeqOneM);
  const deltaLM = kEnd * dEndM;
  const LvM = LeffM - deltaLM;
  const LvCm = LvM * 100.0;
  const fPipe1 = LeffM > 1e-4 ? (cVal / (2.0 * LeffM)) : 0;

  let vDuto = 0;
  if (isTri) {
    const nTri = Math.max(1, Math.min(8, parseInt(opts.triCount) || 4));
    const aCm = Math.max(1.5, parseFloat(opts.triA) || 14.0);
    const bCm = Math.max(1.5, parseFloat(opts.triB) || 14.0);
    const tCm = (Math.max(1.0, parseFloat(opts.t || opts.slotWallThick) || 18.0)) / 10.0;
    const extAreaCm2 = nTri * (0.5 * aCm * bCm + hypCm * tCm);
    vDuto = (extAreaCm2 * Math.max(1.0, LvCm)) / 1000.0;
  } else if (isSlot) {
    const numSlots = Math.max(1, parseInt(opts.numSlots, 10) || 1);
    const wCm = Math.max(0.5, parseFloat(opts.slotW) || 35.0);
    const hCm = Math.max(0.5, parseFloat(opts.slotH) || 6.0);
    const tCm = (Math.max(1.0, parseFloat(opts.slotWallThick) || 18.0)) / 10.0;
    const extAreaCm2 = (portType === 'slot_wall')
      ? ((wCm + tCm) * (hCm + tCm))
      : ((wCm + 2 * tCm) * (hCm + 2 * tCm));
    vDuto = numSlots * ((extAreaCm2 * Math.max(1.0, LvCm)) / 1000.0);
  } else {
    const dDia = Math.max(0.5, parseFloat(opts.ductDia) || 4.0);
    const dThick = Math.max(0.0, parseFloat(opts.ductThick) || 1.5);
    const dExtM = (dDia * 0.0254) + 2.0 * (dThick / 1000.0);
    vDuto = (numD * Math.PI * Math.pow(dExtM / 2.0, 2) * Math.max(0.01, LvM) * 1000.0) + 0.08;
  }

  const vAir = (Sp * 10000.0 * Math.max(1.0, LvCm)) / 1000.0;
  const vWall = Math.max(0, vDuto - vAir);

  return { portType, isSlot, isTri, hypCm, Sp, DeqM, DeqIn, DhCm, aspectRatio, kEnd, dEndM, deltaLM, LeffM, LvM, LvCm, vDuto, vAir, vWall, fPipe1, velWarn, velLimit };
}

function computePlanarRearVentGeometry(opts) {
  const tg = opts.planarTunnelGeom || null;
  const Fb = Math.max(1.0, parseFloat(opts.Fb) || 40.0);
  const Vb = Math.max(0.5, parseFloat(opts.Vb) || 50.0);
  const cVal = opts.c || speedOfSound(20);
  const A = Math.max(150, parseFloat(opts.A) || 550);
  const B = Math.max(150, parseFloat(opts.B) || 480);
  const t = Math.max(6, parseFloat(opts.t) || 18);

  if (!tg || tg.rearMode === 'sealed' || tg.ventTopology === 'none') {
    return {
      active: false,
      ventTopology: 'none',
      portType: 'none',
      isSlot: false,
      isTri: false,
      hypCm: 0,
      Sp: 0,
      DeqM: 0,
      DeqIn: 0,
      DhCm: 0,
      aspectRatio: 1.0,
      kEnd: 0,
      LeffM: 0,
      LvM: 0,
      LvCm: 0,
      vDuto: 0,
      vAir: 0,
      vWall: 0,
      fPipe1: 0,
      velWarn: +(cVal * 0.05).toFixed(1),
      velLimit: +(cVal * 0.07).toFixed(1),
      qty: 0,
      geomLabel: 'Selada (sem duto traseiro)'
    };
  }

  const nBays = Math.max(1, parseInt(tg.nBays, 10) || (Math.max(1, parseInt(opts.nDrivers, 10) || 1) >= 2 ? 2 : 1));
  const vbBay = Math.max(0.5, Vb / nBays);

  if (tg.ventTopology === 'corner4') {
    const zLegMm = Math.max(20, parseFloat(tg.Z_leg) || 60);
    const zCm = zLegMm / 10.0;
    const pgBay = computePortGeometry({
      portType: 'triangle',
      triCount: 4,
      triA: zCm,
      triB: zCm,
      Fb,
      Vb: vbBay,
      c: cVal
    });
    const spTotal = pgBay.Sp * nBays;
    const deqTotalM = 2.0 * Math.sqrt(spTotal / Math.PI);
    return {
      ...pgBay,
      active: true,
      ventTopology: 'corner4',
      portType: 'triangle',
      Sp: spTotal,
      DeqM: deqTotalM,
      DeqIn: deqTotalM / 0.0254,
      vDuto: pgBay.vDuto * nBays,
      vAir: pgBay.vAir * nBays,
      vWall: pgBay.vWall * nBays,
      qty: 4 * nBays,
      zLegMm,
      geomLabel: `${4 * nBays}× cantos 45° (${Math.round(zLegMm)}×${Math.round(zLegMm)} mm)`
    };
  }

  if (tg.ventTopology === 'round') {
    const nRound = Math.max(1, parseInt(opts.numDucts ?? document.getElementById('numDucts')?.value, 10) || 1);
    const dIn = Math.max(1, parseFloat(opts.ductDia ?? document.getElementById('ductDia')?.value) || 4);
    const dThick = Math.max(1, parseFloat(opts.ductThick ?? document.getElementById('ductThick')?.value) || 3);
    const pgR = computePortGeometry({ portType: 'round', numDucts: nRound, ductDia: dIn, ductThick: dThick, Fb, Vb, c: cVal });
    return {
      ...pgR,
      active: true,
      ventTopology: 'round',
      portType: 'round',
      qty: nRound,
      ductDiaIn: dIn,
      ductThickMm: dThick,
      geomLabel: `${nRound}× Ø${dIn}″ (no baffle)`
    };
  }

  const bayA_mm = (nBays === 2) ? Math.max(120, (A - t) / 2.0) : A;
  const c4Mm = Math.max(50, parseFloat(tg.C4) || Math.round(B * 0.80));
  const slotH_mm = Math.max(15, B - c4Mm - t);
  const pgBay = computePortGeometry({
    portType: 'slot_wall',
    slotW: bayA_mm / 10.0,
    slotH: slotH_mm / 10.0,
    slotWallThick: t,
    Fb,
    Vb: vbBay,
    c: cVal
  });
  const spTotal = pgBay.Sp * nBays;
  const deqTotalM = 2.0 * Math.sqrt(spTotal / Math.PI);
  return {
    ...pgBay,
    active: true,
    ventTopology: 'bottomSlot',
    portType: 'slot_wall',
    Sp: spTotal,
    DeqM: deqTotalM,
    DeqIn: deqTotalM / 0.0254,
    vDuto: pgBay.vDuto * nBays,
    vAir: pgBay.vAir * nBays,
    vWall: pgBay.vWall * nBays,
    qty: nBays,
    slotW_mm: +bayA_mm.toFixed(1),
    slotH_mm: +slotH_mm.toFixed(1),
    geomLabel: `${nBays > 1 ? nBays + '× ' : ''}${tg.slotPos === 'top' ? 'Régua superior' : 'Fenda inferior'} (${Math.round(bayA_mm)}×${Math.round(slotH_mm)} mm)`
  };
}
