// ============================================================================
// SOLUCIONADOR INTELIGENTE E VERSÁTIL DE DUTOS (BR, BP4, BP6, PLANAR)
// ============================================================================
const COMMERCIAL_ROUND_PORT_DIAS = [2, 3, 4, 6, 8];
const FALLBACK_ROUND_PORT_DIAS = [1.5, 2.5, 5, 10];
let lastPortSolutions = [];

function getRoundPortCandidateDias(vbL = 50, diaIn = 12) {
  const tier1 = (vbL < 18 || diaIn <= 6.5) ? [1.5, ...COMMERCIAL_ROUND_PORT_DIAS] : COMMERCIAL_ROUND_PORT_DIAS.slice();
  const tier2 = FALLBACK_ROUND_PORT_DIAS.filter(d => !tier1.includes(d));
  return { tier1, tier2 };
}

function diagnosePortProblems(pack) {
  const issues = [];
  const boxType = document.getElementById('boxType')?.value || pack?.acoustics?.boxType || 'bass-reflex';
  const isBp = (boxType === 'bp4' || boxType === 'bp6');
  const isPlanar = (boxType === 'planar');
  const planarRear = (document.getElementById('wlPlanarRearMode')?.value === 'sealed') ? 'sealed' : 'vented';
  if (boxType === 'sealed' || boxType === 'free-air' || (isPlanar && planarRear === 'sealed')) return issues;

  const meta = (typeof currentCurves !== 'undefined' && currentCurves?.meta) ? currentCurves.meta : {};
  const tMm = Math.max(6, parseFloat(document.getElementById('wlThickness')?.value) || 18);
  const minLvCm = Math.max(2.0, (tMm / 10.0) + 0.2);
  const lvCm = Number.isFinite(meta.LvCm) ? meta.LvCm : ((pack?.acoustics?.lvMm || 0) / 10.0);
  const airVel = Number.isFinite(meta.airVel) ? meta.airVel : 0;
  const velWarn = Number.isFinite(meta.velWarn) ? meta.velWarn : 17.2;
  const velLimit = Number.isFinite(meta.velLimit) ? meta.velLimit : 24.0;
  const fPipe1 = Number.isFinite(meta.fPipe1) ? meta.fPipe1 : 0;
  const portType = document.getElementById('portType')?.value || 'round';
  const isSlot = (portType === 'slot' || portType === 'slot_wall') && !isPlanar;
  const slotAR = (Number.isFinite(meta.slotAR) && meta.slotAR > 0)
    ? meta.slotAR
    : (pack?.acoustics?.portGeom?.aspectRatio || 1.0);

  if (Number.isFinite(lvCm) && lvCm < minLvCm) {
    issues.push({ code: 'LV_TOO_SHORT', severity: 'critical', chamber: 'vf', msg: `Lv=${lvCm.toFixed(1)} cm < mín. ${minLvCm.toFixed(1)} cm` });
  }
  if (airVel > velLimit) {
    issues.push({ code: 'AIR_VEL_CRITICAL', severity: 'critical', chamber: 'vf', msg: `Ar ${airVel.toFixed(1)} m/s > ${velLimit.toFixed(1)} m/s` });
  } else if (airVel > velWarn) {
    issues.push({ code: 'AIR_VEL_WARN', severity: 'warn', chamber: 'vf', msg: `Ar ${airVel.toFixed(1)} m/s (> ${velWarn.toFixed(1)} m/s)` });
  }
  if (pack?.validation?.issues?.some(i => i.code === 'PORT_DEPTH_COLLISION')) {
    issues.push({ code: 'DEPTH_COLLISION', severity: 'critical', chamber: 'vf', msg: 'Colisão de profundidade do duto' });
  }
  if (fPipe1 > 0 && fPipe1 < 400) {
    issues.push({ code: 'ORGAN_PIPE_LOW', severity: 'warn', chamber: 'vf', msg: `Tubo de órgão baixo (${fPipe1.toFixed(0)} Hz)` });
  }
  if (isSlot && slotAR > 8.0) {
    issues.push({ code: 'ASPECT_RATIO_HIGH', severity: 'warn', chamber: 'vf', msg: `Razão de aspecto ${slotAR.toFixed(1)}:1 (> 8:1)` });
  }
  if (boxType === 'bp6') {
    const lvVrCm = Number.isFinite(meta.lvVrCm) ? meta.lvVrCm : ((pack?.acoustics?.lvRearMm || 0) / 10.0);
    const airVelVr = Number.isFinite(meta.airVelVr) ? meta.airVelVr : 0;
    const velLimVr = Number.isFinite(meta.velLimitVr) ? meta.velLimitVr : velLimit;
    if (Number.isFinite(lvVrCm) && lvVrCm < minLvCm) {
      issues.push({ code: 'LV_VR_TOO_SHORT', severity: 'critical', chamber: 'vr', msg: `Lv VR=${lvVrCm.toFixed(1)} cm < ${minLvCm.toFixed(1)} cm` });
    }
    if (airVelVr > velLimVr) {
      issues.push({ code: 'AIR_VEL_VR_CRITICAL', severity: 'critical', chamber: 'vr', msg: `Ar VR ${airVelVr.toFixed(1)} m/s > ${velLimVr.toFixed(1)} m/s` });
    }
  }
  return issues;
}

function computeSmartPortSolutions(pack) {
  const problems = diagnosePortProblems(pack);
  if (!problems.length) {
    lastPortSolutions = [];
    return [];
  }
  const boxType = document.getElementById('boxType')?.value || pack?.acoustics?.boxType || 'bass-reflex';
  const portType = document.getElementById('portType')?.value || 'round';
  const shape = document.getElementById('wlShape')?.value || 'rectangular';
  const nDrivers = Math.max(1, parseInt(document.getElementById('simNumDrivers')?.value) || 1);
  const portLayout = document.getElementById('wlPortLayout')?.value || 'standard';
  const slotOrient = document.getElementById('wlSlotOrient')?.value || 'horizontal';
  const portRouting = document.getElementById('wlPortRouting')?.value || 'straight';
  const tMm = Math.max(6, parseFloat(document.getElementById('wlThickness')?.value) || 18);
  const minLvCm = Math.max(2.0, (tMm / 10.0) + 0.2);
  const cVal = getProjectAtmosphere().c;
  const velWarn5 = +(cVal * 0.05).toFixed(1);
  const velCrit7 = +(cVal * 0.07).toFixed(1);
  const diaIn = Math.max(4, parseFloat(document.getElementById('tsDia')?.value) || 12);
  const Vb = Math.max(1, parseFloat(document.getElementById('vbInput')?.value) || pack?.acoustics?.Vb || 60);
  const Fb = Math.max(10, parseFloat(document.getElementById('fbInput')?.value) || pack?.acoustics?.Fb || 40);
  const Vr = Math.max(1, parseFloat(document.getElementById('vrInput')?.value) || 50);
  const FbVr = Math.max(10, parseFloat(document.getElementById('fbVrInput')?.value) || 35);
  const meta = (typeof currentCurves !== 'undefined' && currentCurves?.meta) ? currentCurves.meta : {};
  const curVel = Number.isFinite(meta.airVel) ? meta.airVel : 18;
  const curSp = (pack?.acoustics?.portGeom?.Sp) || (meta.Sp) || 0.02;
  const dims = pack?.dimensions || pack?.dims || {};
  const A = Number.isFinite(dims.A) ? dims.A : (parseFloat(document.getElementById('wlWidthA')?.value) || 550);
  const B = Number.isFinite(dims.B) ? dims.B : (parseFloat(document.getElementById('wlHeightB')?.value) || 400);
  const C_min = Math.max(80, Math.min(dims.C_top || 350, dims.D_bot || 350));
  const hasCenterDiv = (boxType === 'bass-reflex' && nDrivers === 2 && portLayout !== 'center_shared');
  const isSharedCenterRound = (boxType === 'bass-reflex' && nDrivers === 2 && portLayout === 'center_shared');
  const availA = hasCenterDiv ? Math.max(100, (A - tMm) / 2) : A;
  const hasDepthErr = problems.some(p => p.code === 'DEPTH_COLLISION');
  const hasVelErr = problems.some(p => p.code === 'AIR_VEL_CRITICAL' || p.code === 'AIR_VEL_WARN');
  const hasArErr = problems.some(p => p.code === 'ASPECT_RATIO_HIGH');
  const hasPipeErr = problems.some(p => p.code === 'ORGAN_PIPE_LOW');

  const solutions = [];
  const seen = new Set();
  const pushSol = (sol) => {
    if (!sol || seen.has(sol.id)) return;
    seen.add(sol.id);
    solutions.push(sol);
  };

  // Helper: busca melhor tubo circular priorizando medidas comerciais (Tier 1) antes de intermediárias (Tier 2),
  // testando reto primeiro e dobra em "L" pré-validada (em BR) quando nenhum duto comercial cabe reto
  const searchRoundBest = (targetPortType, vbL, fbHz, maxLvMm, velRef, spRef, optsR = {}) => {
    const { tier1, tier2 } = getRoundPortCandidateDias(vbL, diaIn);
    const velCap = (targetPortType === 'flared') ? Math.max(24.0, velCrit7) : velWarn5 * 1.08;
    const velHard = (targetPortType === 'flared') ? Math.max(24.0, velCrit7) : velCrit7;
    const thickMm = parseFloat(document.getElementById(optsR.isVr ? 'ductThickVr' : 'ductThick')?.value) || 1.5;
    const curN = parseInt(document.getElementById(optsR.isVr ? 'numDuctsVr' : 'numDucts')?.value) || 1;
    const curD = parseFloat(document.getElementById(optsR.isVr ? 'ductDiaVr' : 'ductDia')?.value) || 4;
    const tryTier = (dias, isCommercial, routeMode) => {
      const cands = [];
      for (const n of (optsR.nList || [1, 2, 3, 4])) {
        if (optsR.evenOnly && n % 2 !== 0) continue;
        if (optsR.singleOnly && n !== 1) continue;
        for (const d of dias) {
          if (optsR.skipSame && routeMode === portRouting && n === curN && Math.abs(d - curD) < 0.05 && targetPortType === portType) continue;
          const odMm = d * 25.4 + 2 * thickMm;
          const clearMm = Math.max(40, 0.50 * odMm);
          const g = computePortGeometry({ portType: targetPortType, numDucts: n, ductDia: d, ductThick: thickMm, Fb: fbHz, Vb: vbL, c: cVal });
          const lvMm = g.LvCm * 10;
          if (g.LvCm < minLvCm) continue;
          if (routeMode === 'straight') {
            if (lvMm > (maxLvMm - clearMm)) continue;
          } else {
            const lp = computePortRoutingPlan({
              portRouting: 'l_bend', portType: targetPortType, slotOrient, A, B, C_min: maxLvMm,
              t: tMm, lvMm, odMm, numDucts: n, hasCenterDiv
            });
            if (!lp.fits) continue;
          }
          const estVel = velRef * (spRef / Math.max(1e-6, g.Sp));
          if (estVel > velHard * 0.98) continue;
          if (routeMode === 'l_bend') {
            const estMagnetDepthMm = Math.max(105, diaIn * 25.4 * 0.46);
            const lpChk = computePortRoutingPlan({
              portRouting: 'l_bend', portType: targetPortType, slotOrient, A, B, C_min: maxLvMm,
              t: tMm, lvMm, odMm, numDucts: n, hasCenterDiv
            });
            if (lpChk.l2Mm > 20 && (lpChk.l1Mm + odMm * 0.5) < (estMagnetDepthMm + 15)) continue;
          }
          const pipePen = (g.fPipe1 > 0 && g.fPipe1 < 400) ? ((400 - g.fPipe1) * 0.04) : 0;
          const velPen = estVel <= velCap ? (estVel * 0.15) : (20 + (estVel - velCap) * 3.0);
          const countPen = (n - 1) * 1.2;
          cands.push({ n, d, lvCm: g.LvCm, estVel, fPipe1: g.fPipe1, isCommercial, routing: routeMode, score: velPen + pipePen + countPen + (lvMm / 600) });
        }
      }
      cands.sort((a, b) => a.score - b.score);
      return cands[0] || null;
    };
    return tryTier(tier1, true, 'straight')
      || (optsR.allowLBend ? tryTier(tier1, true, 'l_bend') : null)
      || tryTier(tier2, false, 'straight')
      || (optsR.allowLBend ? tryTier(tier2, false, 'l_bend') : null);
  };

  if (boxType === 'bass-reflex') {
    const isRoundNow = (portType === 'round' || portType === 'flared');
    const isSlotNow = (portType === 'slot' || portType === 'slot_wall');

    // 1. Melhor ajuste na geometria atual (comerciais primeiro para cilíndrico/flared)
    if (isRoundNow) {
      const bestSame = searchRoundBest(portType, Vb, Fb, C_min, curVel, curSp, {
        evenOnly: hasCenterDiv, singleOnly: isSharedCenterRound, skipSame: true, allowLBend: true
      });
      if (bestSame) {
        const tagCom = bestSame.isCommercial ? 'Comercial' : 'Especial';
        const tagRt = bestSame.routing === 'l_bend' ? ' em "L"' : '';
        pushSol({
          id: `round_${portType}_${bestSame.n}x${bestSame.d}_${bestSame.routing}`,
          kind: 'round',
          priority: 1,
          accent: 'var(--success)',
          numDucts: bestSame.n,
          ductDia: bestSame.d,
          portType,
          routing: bestSame.routing,
          label: `${bestSame.n}× Ø${bestSame.d}″ ${tagCom}${tagRt} (Lv ${bestSame.lvCm.toFixed(1)}cm · ${bestSame.estVel.toFixed(1)} m/s)`
        });
      }
      // 2. Upgrade aerodinâmico p/ Flared (Aeroport) com medida comercial
      if (portType === 'round' && (hasVelErr || hasDepthErr)) {
        const bestFlared = searchRoundBest('flared', Vb, Fb, C_min, curVel, curSp, {
          evenOnly: hasCenterDiv, singleOnly: isSharedCenterRound, skipSame: false, allowLBend: true
        });
        if (bestFlared) {
          const tagRtF = bestFlared.routing === 'l_bend' ? ' em "L"' : '';
          pushSol({
            id: `flared_${bestFlared.n}x${bestFlared.d}_${bestFlared.routing}`,
            kind: 'round',
            priority: 2,
            accent: 'var(--accent)',
            numDucts: bestFlared.n,
            ductDia: bestFlared.d,
            portType: 'flared',
            routing: bestFlared.routing,
            label: `Aeroport ${bestFlared.n}× Ø${bestFlared.d}″${tagRtF} (Lv ${bestFlared.lvCm.toFixed(1)}cm · ${bestFlared.estVel.toFixed(1)} m/s)`
          });
        }
      }
    } else if (isSlotNow) {
      const numSlots = (portType === 'slot_wall' && hasCenterDiv) ? 2 : 1;
      const curW = parseFloat(document.getElementById('slotW')?.value) || (availA / 10);
      const curH = parseFloat(document.getElementById('slotH')?.value) || 6;
      const testSlotOrient = (orient) => {
        const spanCm = (portType === 'slot_wall')
          ? +((orient === 'vertical' ? B : availA) / 10).toFixed(1)
          : curW;
        let bestSl = null;
        for (let h = 2.0; h <= 18.0; h += 0.5) {
          if (orient === slotOrient && Math.abs(h - curH) < 0.2) continue;
          const g = computePortGeometry({ portType, numSlots, slotW: spanCm, slotH: h, slotWallThick: tMm, Fb, Vb, c: cVal });
          const clearMm = Math.max(40, 0.75 * h * 10);
          const estVel = curVel * (curSp / Math.max(1e-6, g.Sp));
          if (g.LvCm < minLvCm || (g.LvCm * 10) > (C_min - clearMm)) continue;
          if (estVel > velCrit7 * 1.02) continue;
          const arPen = g.aspectRatio > 8.0 ? ((g.aspectRatio - 8.0) * 5.0) : 0;
          const velPen = estVel <= velWarn5 * 1.08 ? (estVel * 0.15) : (15 + (estVel - velWarn5) * 2.5);
          const score = velPen + arPen + (g.LvCm / 50);
          if (!bestSl || score < bestSl.score) {
            bestSl = { orient, wCm: spanCm, hCm: +h.toFixed(1), lvCm: g.LvCm, estVel, ar: g.aspectRatio, score };
          }
        }
        return bestSl;
      };
      const bestSameO = testSlotOrient(slotOrient);
      if (bestSameO) {
        pushSol({
          id: `slot_${bestSameO.orient}_${bestSameO.hCm}`,
          kind: 'slot',
          priority: 1,
          accent: 'var(--success)',
          portType,
          slotOrient: bestSameO.orient,
          slotW: bestSameO.wCm,
          slotH: bestSameO.hCm,
          routing: 'straight',
          label: `Régua H=${bestSameO.hCm.toFixed(1)}cm (Lv ${bestSameO.lvCm.toFixed(1)}cm · ${bestSameO.estVel.toFixed(1)} m/s · AR ${bestSameO.ar.toFixed(1)}:1)`
        });
      }
      if (portType === 'slot_wall' && (hasArErr || hasDepthErr || hasVelErr || !bestSameO)) {
        const altOrient = (slotOrient === 'horizontal') ? 'vertical' : 'horizontal';
        const bestAltO = testSlotOrient(altOrient);
        if (bestAltO && (!bestSameO || bestAltO.ar < bestSameO.ar - 1.5 || bestAltO.estVel < bestSameO.estVel - 1.5)) {
          pushSol({
            id: `slot_flip_${altOrient}_${bestAltO.hCm}`,
            kind: 'slot',
            priority: 2,
            accent: 'var(--accent)',
            portType: 'slot_wall',
            slotOrient: altOrient,
            slotW: bestAltO.wCm,
            slotH: bestAltO.hCm,
            routing: 'straight',
            label: `Régua ${altOrient === 'vertical' ? 'Vertical' : 'Horizontal'} ${bestAltO.wCm.toFixed(0)}×${bestAltO.hCm.toFixed(1)}cm (AR ${bestAltO.ar.toFixed(1)}:1 · ${bestAltO.estVel.toFixed(1)} m/s)`
          });
        }
      }
    } else if (portType === 'triangle') {
      const nTri = Math.max(1, Math.min(4, parseInt(document.getElementById('triCount')?.value) || 4));
      const nTriTot = nTri * (nDrivers === 2 ? 2 : 1);
      const brSpec = (typeof getTopologySpec === 'function') ? getTopologySpec('bass-reflex') : null;
      const capLeg = (brSpec && typeof brSpec.maxTriangleLegCm === 'function')
        ? brSpec.maxTriangleLegCm({ A_mm: A, B_mm: B, t_mm: tMm, nDrivers, flangeOD_mm: diaIn * 25.4 + 28 })
        : 20;
      let bestTri = null;
      for (let leg = 3.0; leg <= Math.min(24, capLeg); leg += 0.5) {
        const g = computePortGeometry({ portType: 'triangle', triCount: nTriTot, triA: leg, triB: leg, Fb, Vb, c: cVal });
        const estVel = curVel * (curSp / Math.max(1e-6, g.Sp));
        if (g.LvCm < minLvCm || (g.LvCm * 10) > (C_min - 45) || estVel > velCrit7 * 1.02) continue;
        const score = estVel + (g.LvCm / 40);
        if (!bestTri || score < bestTri.score) bestTri = { leg: +leg.toFixed(1), lvCm: g.LvCm, estVel, score };
      }
      if (bestTri) {
        pushSol({
          id: `tri_${bestTri.leg}`,
          kind: 'triangle',
          priority: 1,
          accent: 'var(--success)',
          triA: bestTri.leg,
          label: `4× Triângulo ${bestTri.leg.toFixed(1)}cm (Lv ${bestTri.lvCm.toFixed(1)}cm · ${bestTri.estVel.toFixed(1)} m/s)`
        });
      }
    }

    // 3. Roteamento geométrico pré-validado (somente se couber de fato!)
    if (hasDepthErr) {
      const lvMmCur = (pack?.acoustics?.lvMm) || ((meta.LvCm || 0) * 10);
      const odMmCur = ((parseFloat(document.getElementById('ductDia')?.value) || 4) * 25.4) + 2 * (parseFloat(document.getElementById('ductThick')?.value) || 1.5);
      const slotHmmCur = (parseFloat(document.getElementById('slotH')?.value) || 6) * 10;
      if (portRouting !== 'l_bend') {
        const lPlan = computePortRoutingPlan({
          portRouting: 'l_bend', portType, slotOrient, A, B, C_min, t: tMm, lvMm: lvMmCur,
          slotHmm: slotHmmCur, slotWallThick: tMm, odMm: odMmCur,
          numDucts: parseInt(document.getElementById('numDucts')?.value) || 1, hasCenterDiv
        });
        if (lPlan.fits) {
          pushSol({
            id: 'route_l_bend',
            kind: 'routing',
            priority: 3,
            accent: 'var(--accent)',
            routing: 'l_bend',
            label: `Dobrar em "L" 90° (L1 ${(lPlan.l1Mm / 10).toFixed(0)} + L2 ${(lPlan.l2Mm / 10).toFixed(0)}cm)`
          });
        }
      }
      if (portRouting !== 'side_firing') {
        const sPlan = computePortRoutingPlan({
          portRouting: 'side_firing', portType, slotOrient, A, B, C_min, t: tMm, lvMm: lvMmCur,
          slotHmm: slotHmmCur, slotWallThick: tMm, odMm: odMmCur,
          numDucts: parseInt(document.getElementById('numDucts')?.value) || 1, hasCenterDiv
        });
        if (sPlan.fits) {
          pushSol({
            id: 'route_side_firing',
            kind: 'routing',
            priority: 4,
            accent: 'var(--accent)',
            routing: 'side_firing',
            label: `Duto na Lateral (Eixo A · folga ${(sPlan.clearanceMm / 10).toFixed(0)}cm)`
          });
        }
      }
    }

    // 4. Troca p/ Régua Parede (reto ou em L pré-validado) quando redondo/flared ainda tem problema
    if (isRoundNow && (hasVelErr || hasDepthErr || hasPipeErr)) {
      const numSlots = hasCenterDiv ? 2 : 1;
      const trySlotConv = (orient) => {
        const wCm = +((orient === 'vertical' ? B : availA) / 10).toFixed(1);
        let bestC = null;
        for (let h = 2.0; h <= 16.0; h += 0.5) {
          const g = computePortGeometry({ portType: 'slot_wall', numSlots, slotW: wCm, slotH: h, slotWallThick: tMm, Fb, Vb, c: cVal });
          const estVel = curVel * (curSp / Math.max(1e-6, g.Sp));
          if (g.LvCm < minLvCm || estVel > velCrit7 * 0.98 || g.aspectRatio > 11.0) continue;
          const fitsStraight = (g.LvCm * 10) <= (C_min - Math.max(40, 0.75 * h * 10));
          const lCheck = fitsStraight ? { fits: true } : computePortRoutingPlan({
            portRouting: 'l_bend', portType: 'slot_wall', slotOrient: orient, A, B, C_min, t: tMm,
            lvMm: g.LvCm * 10, slotHmm: h * 10, slotWallThick: tMm, hasCenterDiv
          });
          if (!lCheck.fits) continue;
          const score = estVel + (fitsStraight ? 0 : 3.0) + (g.aspectRatio > 8 ? (g.aspectRatio - 8) * 1.5 : 0);
          if (!bestC || score < bestC.score) {
            bestC = { orient, wCm, hCm: +h.toFixed(1), lvCm: g.LvCm, estVel, routing: fitsStraight ? 'straight' : 'l_bend', score };
          }
        }
        return bestC;
      };
      const bestConv = trySlotConv('vertical') || trySlotConv('horizontal');
      if (bestConv) {
        pushSol({
          id: `conv_slot_${bestConv.orient}_${bestConv.routing}_${bestConv.hCm}`,
          kind: 'slot',
          priority: 4,
          accent: 'var(--accent)',
          portType: 'slot_wall',
          slotOrient: bestConv.orient,
          slotW: bestConv.wCm,
          slotH: bestConv.hCm,
          routing: bestConv.routing,
          label: `Régua ${bestConv.orient === 'vertical' ? 'V' : 'H'}${bestConv.routing === 'l_bend' ? ' em "L"' : ''} ${bestConv.wCm.toFixed(0)}×${bestConv.hCm.toFixed(1)}cm (${bestConv.estVel.toFixed(1)} m/s)`
        });
      }
    }

    // 5. Saída para paradoxo "cabe vs sopra": expandir Vb com duto comercial limpo
    // Escala conservadora de fluxo volumétrico Up ~ sqrt(tryVb / Vb) para que a prévia bata com o solver após expandir Vb
    if ((hasVelErr || hasDepthErr) && solutions.filter(s => s.priority <= 2 && s.routing === 'straight').length === 0) {
      for (const pct of [1.25, 1.45, 1.70, 2.0]) {
        const tryVb = +(Vb * pct).toFixed(1);
        const estC = Math.max(C_min, (tryVb * 1e6) / Math.max(1e4, A * B));
        const velRefExpanded = curVel * Math.sqrt(tryVb / Math.max(1, Vb)) * 1.10;
        const bestExp = searchRoundBest('round', tryVb, Fb, estC, velRefExpanded, curSp, {
          evenOnly: hasCenterDiv, singleOnly: isSharedCenterRound, skipSame: false, allowLBend: false
        });
        if (bestExp && bestExp.estVel <= velCrit7 * 0.95) {
          pushSol({
            id: `expand_vb_${tryVb}`,
            kind: 'expand_vb',
            priority: 5,
            accent: 'var(--warning)',
            newVb: tryVb,
            portType: 'round',
            numDucts: bestExp.n,
            ductDia: bestExp.d,
            routing: 'straight',
            label: `Expandir Vb → ${tryVb.toFixed(0)}L (+${Math.round((pct - 1) * 100)}% · ${bestExp.n}× Ø${bestExp.d}″ · ~${bestExp.estVel.toFixed(1)} m/s)`
          });
          break;
        }
      }
    }

    if (hasDepthErr) {
      pushSol({
        id: 'stretch_depth',
        kind: 'stretch_depth',
        priority: 6,
        accent: 'var(--text-muted)',
        label: 'Alongar Profundidade C'
      });
    }
  } else if (boxType === 'bp4' || boxType === 'bp6') {
    const maxLvBpMm = Math.max(160, B - 65);
    const bpM = meta.bpMetrics || {};
    const maxUpf = (Number.isFinite(bpM.maxUpf) && bpM.maxUpf > 0) ? (bpM.maxUpf / Math.SQRT2) : (curVel * curSp);
    const bestVf = searchRoundBest('round', Vb, Fb, maxLvBpMm, maxUpf / Math.max(1e-6, curSp), curSp, {
      nList: [1, 2, 3], skipSame: false
    });
    if (bestVf) {
      pushSol({
        id: `bp_vf_round_${bestVf.n}x${bestVf.d}`,
        kind: 'bp_round',
        priority: 1,
        accent: 'var(--success)',
        portType: 'round',
        numDucts: bestVf.n,
        ductDia: bestVf.d,
        label: `VF: ${bestVf.n}× Ø${bestVf.d}″ Comercial (Lv ${bestVf.lvCm.toFixed(1)}cm · ${bestVf.estVel.toFixed(1)} m/s)`
      });
    }
    const bestVfFlared = searchRoundBest('flared', Vb, Fb, maxLvBpMm, maxUpf / Math.max(1e-6, curSp), curSp, {
      nList: [1, 2, 3], skipSame: false
    });
    if (bestVfFlared && (!bestVf || bestVfFlared.estVel < bestVf.estVel - 1.0)) {
      pushSol({
        id: `bp_vf_flared_${bestVfFlared.n}x${bestVfFlared.d}`,
        kind: 'bp_round',
        priority: 2,
        accent: 'var(--accent)',
        portType: 'flared',
        numDucts: bestVfFlared.n,
        ductDia: bestVfFlared.d,
        label: `VF Aeroport ${bestVfFlared.n}× Ø${bestVfFlared.d}″ (Lv ${bestVfFlared.lvCm.toFixed(1)}cm · ${bestVfFlared.estVel.toFixed(1)} m/s)`
      });
    }
    if (boxType === 'bp6') {
      const spVr = (pack?.acoustics?.portGeomVr?.Sp) || 0.02;
      const maxUpr = (Number.isFinite(bpM.maxUpr) && bpM.maxUpr > 0) ? (bpM.maxUpr / Math.SQRT2) : ((meta.airVelVr || 15) * spVr);
      const bestVr = searchRoundBest(portType === 'flared' ? 'flared' : 'round', Vr, FbVr, maxLvBpMm, maxUpr / Math.max(1e-6, spVr), spVr, {
        nList: nDrivers === 2 ? [2, 4] : [1, 2, 3], evenOnly: nDrivers === 2, isVr: true, skipSame: false
      });
      if (bestVr) {
        pushSol({
          id: `bp_vr_${bestVr.n}x${bestVr.d}`,
          kind: 'bp_vr_round',
          priority: 2,
          accent: 'var(--lab)',
          numDuctsVr: bestVr.n,
          ductDiaVr: bestVr.d,
          label: `VR: ${bestVr.n}× Ø${bestVr.d}″ Comercial (Lv ${bestVr.lvCm.toFixed(1)}cm · ${bestVr.estVel.toFixed(1)} m/s)`
        });
      }
    }
    pushSol({
      id: 'bp_auto_ports',
      kind: 'bp_auto',
      priority: 3,
      accent: 'var(--accent)',
      label: `Auto-Otimizar Dutos ${boxType.toUpperCase()}${shape === 'trapezoidal' ? ' (Circular)' : ''}`
    });
  } else if (boxType === 'planar') {
    const pStyle = document.getElementById('wlPlanarStyle')?.value || 'square';
    if (pStyle === 'square') {
      pushSol({
        id: 'planar_auto_c4',
        kind: 'planar_auto_c4',
        priority: 1,
        accent: 'var(--success)',
        label: 'Auto-ajustar C4 (Fenda Traseira Planar)'
      });
    } else if (pStyle === 'round') {
      const bestPl = searchRoundBest('round', Vb, Fb, C_min, curVel, curSp, { nList: [1, 2, 3, 4], skipSame: true });
      if (bestPl) {
        pushSol({
          id: `planar_round_${bestPl.n}x${bestPl.d}`,
          kind: 'round',
          priority: 1,
          accent: 'var(--success)',
          portType: 'round',
          numDucts: bestPl.n,
          ductDia: bestPl.d,
          routing: 'straight',
          label: `${bestPl.n}× Ø${bestPl.d}″ Comercial (Lv ${bestPl.lvCm.toFixed(1)}cm · ${bestPl.estVel.toFixed(1)} m/s)`
        });
      }
    }
  }

  solutions.sort((a, b) => a.priority - b.priority);
  lastPortSolutions = solutions.slice(0, 5);
  return lastPortSolutions;
}

function applySmartPortSolution(idxOrId) {
  const sol = (typeof idxOrId === 'number')
    ? lastPortSolutions[idxOrId]
    : lastPortSolutions.find(s => s.id === idxOrId);
  if (!sol) return false;
  const ptEl = document.getElementById('portType');
  const routeEl = document.getElementById('wlPortRouting');
  const offEl = document.getElementById('wlPortOffset');

  if (sol.kind === 'round' || sol.kind === 'expand_vb') {
    if (sol.kind === 'expand_vb' && sol.newVb > 0) {
      const vbEl = document.getElementById('vbInput');
      if (vbEl) {
        vbEl.value = sol.newVb.toFixed(1);
        if (typeof syncSliderRange === 'function') syncSliderRange('vbRange', sol.newVb, 5);
      }
    }
    if (ptEl && sol.portType) ptEl.value = sol.portType;
    const nEl = document.getElementById('numDucts');
    const dEl = document.getElementById('ductDia');
    if (nEl && sol.numDucts) nEl.value = String(sol.numDucts);
    if (dEl && sol.ductDia) dEl.value = String(sol.ductDia);
    if (routeEl && sol.routing) routeEl.value = sol.routing;
    if (offEl) offEl.value = '0';
    recalculate();
    autofixWoodlockGeometry('solucionador de duto');
    return true;
  }
  if (sol.kind === 'slot') {
    if (ptEl && sol.portType) ptEl.value = sol.portType;
    const soEl = document.getElementById('wlSlotOrient');
    if (soEl && sol.slotOrient) soEl.value = sol.slotOrient;
    const swEl = document.getElementById('slotW');
    const shEl = document.getElementById('slotH');
    if (swEl && sol.slotW) swEl.value = sol.slotW.toFixed(1);
    if (shEl && sol.slotH) shEl.value = sol.slotH.toFixed(1);
    if (routeEl && sol.routing) routeEl.value = sol.routing;
    if (offEl) offEl.value = '0';
    recalculate();
    autofixWoodlockGeometry('solucionador de duto régua');
    return true;
  }
  if (sol.kind === 'triangle') {
    const aEl = document.getElementById('triA');
    const bEl = document.getElementById('triB');
    if (aEl && sol.triA) aEl.value = sol.triA.toFixed(1);
    if (bEl && sol.triA) bEl.value = sol.triA.toFixed(1);
    recalculate();
    autofixWoodlockGeometry('solucionador duto triângulo');
    return true;
  }
  if (sol.kind === 'routing') {
    if (routeEl && sol.routing) routeEl.value = sol.routing;
    if (offEl) offEl.value = '0';
    updateWoodlock();
    return true;
  }
  if (sol.kind === 'stretch_depth') {
    applyPortFix('stretch_depth');
    return true;
  }
  if (sol.kind === 'bp_round') {
    if (ptEl && sol.portType) ptEl.value = sol.portType;
    const nEl = document.getElementById('numDucts');
    const dEl = document.getElementById('ductDia');
    if (nEl && sol.numDucts) nEl.value = String(sol.numDucts);
    if (dEl && sol.ductDia) dEl.value = String(sol.ductDia);
    recalculate();
    autofixWoodlockGeometry('solucionador duto BP VF');
    return true;
  }
  if (sol.kind === 'bp_vr_round') {
    const nVrEl = document.getElementById('numDuctsVr');
    const dVrEl = document.getElementById('ductDiaVr');
    if (nVrEl && sol.numDuctsVr) nVrEl.value = String(sol.numDuctsVr);
    if (dVrEl && sol.ductDiaVr) dVrEl.value = String(sol.ductDiaVr);
    recalculate();
    autofixWoodlockGeometry('solucionador duto BP6 VR');
    return true;
  }
  if (sol.kind === 'bp_auto') {
    const topo = document.getElementById('boxType')?.value || 'bp4';
    if (typeof autoSizeBandPassPorts === 'function') autoSizeBandPassPorts(topo, true, true);
    autofixWoodlockGeometry(`auto-dutos ${topo}`);
    return true;
  }
  if (sol.kind === 'planar_auto_c4') {
    const c4El = document.getElementById('wlPlanarC4');
    if (c4El) c4El.value = '';
    updateWoodlock();
    recalculate();
    return true;
  }
  return false;
}

function renderPortFixBarHtml(pack, compact = false) {
  const sols = computeSmartPortSolutions(pack);
  if (!sols.length) return '';
  const maxBtns = compact ? 3 : 5;
  const shown = sols.slice(0, maxBtns);
  const title = compact ? 'Resolver duto (1 clique):' : 'Solucionador Inteligente de Dutos:';
  const btnsHtml = shown.map((s, idx) => {
    const baseWrap = 'white-space:normal; text-align:left; line-height:1.25; max-width:100%; padding:4px 7px;';
    const style = idx === 0
      ? `${baseWrap} border-color:${s.accent || 'var(--success)'}; color:${s.accent || 'var(--success)'}; font-weight:600;`
      : `${baseWrap} border-color:${s.accent || 'var(--accent)'}; color:${s.accent || 'var(--accent)'};`;
    return `<button type="button" class="chart-pill-btn" style="${style}" onclick="applySmartPortSolution(${idx})">${escapeHtmlStr(s.label)}</button>`;
  }).join('');
  return `<div class="port-fix-bar" style="margin-top:7px; padding-top:6px; border-top:1px dashed rgba(0,212,255,0.30);">` +
    `<div style="font-size:10px; font-weight:600; color:var(--text-main); margin-bottom:4px; text-transform:uppercase; letter-spacing:0.4px;">${title}</div>` +
    `<div style="display:flex; flex-wrap:wrap; gap:4px;">${btnsHtml}</div></div>`;
}

function computeSmartPortSuggestion(pack) {
  if (!pack || !pack.acoustics || pack.acoustics.boxType !== 'bass-reflex') return null;
  const ac = pack.acoustics;
  const dims = pack.dimensions || pack.dims || {};
  const C_avail = Math.max(80, Math.min(dims.C_top || 350, dims.D_bot || 350) - 45);
  const Vb = ac.Vb || 70;
  const Fb = ac.Fb || 40;
  const cVal = getProjectAtmosphere().c;
  const curVel = (currentCurves && currentCurves.meta && currentCurves.meta.airVel) || 18;
  const curSp = (pack.acoustics.portGeom && pack.acoustics.portGeom.Sp) || 0.02;
  const portType = document.getElementById('portType')?.value || 'round';
  const velMaxSafe = (portType === 'flared') ? 24.0 : 18.5;

  if (portType === 'round' || portType === 'flared') {
    const curN = parseInt(document.getElementById('numDucts')?.value) || 2;
    const curD = parseFloat(document.getElementById('ductDia')?.value) || 4;
    const { tier1, tier2 } = getRoundPortCandidateDias(Vb, parseFloat(document.getElementById('tsDia')?.value) || 12);
    const searchTier = (dias) => {
      const candidates = [];
      for (let n = 1; n <= 4; n++) {
        for (const d of dias) {
          if (n === curN && Math.abs(d - curD) < 0.05) continue;
          const g = computePortGeometry({ portType, numDucts: n, ductDia: d, ductThick: 1.5, Fb, Vb, c: cVal });
          const lvMm = g.LvCm * 10;
          const estVel = curVel * (curSp / Math.max(1e-6, g.Sp));
          if (lvMm >= 40 && lvMm <= C_avail && estVel <= velMaxSafe * 1.15) {
            candidates.push({ n, d, lvMm, estVel, score: Math.abs(estVel - velMaxSafe * 0.85) + (lvMm / 500) });
          }
        }
      }
      candidates.sort((a, b) => a.score - b.score);
      return candidates[0] || null;
    };
    const best = searchTier(tier1) || searchTier(tier2);
    if (best) {
      return {
        kind: 'round', numDucts: best.n, ductDia: best.d,
        label: `Ajustar p/ ${best.n}× ${best.d}″ (Lv ${(best.lvMm / 10).toFixed(1)}cm · ${best.estVel.toFixed(1)} m/s)`
      };
    }
  } else if (portType === 'slot' || portType === 'slot_wall') {
    const wCm = parseFloat(document.getElementById('slotW')?.value) || 35;
    const curH = parseFloat(document.getElementById('slotH')?.value) || 6;
    for (let h = curH - 0.5; h >= 2.5; h -= 0.5) {
      const g = computePortGeometry({ portType, slotW: wCm, slotH: h, slotWallThick: 18, Fb, Vb, c: cVal });
      const lvMm = g.LvCm * 10;
      const estVel = curVel * (curSp / Math.max(1e-6, g.Sp));
      if (lvMm >= 40 && lvMm <= C_avail && estVel <= velMaxSafe * 1.15) {
        return {
          kind: 'slot', slotH: +h.toFixed(1),
          label: `Reduzir Alt. H p/ ${h.toFixed(1)} cm (Lv ${(lvMm / 10).toFixed(1)}cm · ${estVel.toFixed(1)} m/s)`
        };
      }
    }
  }
  return null;
}

function applyPortFix(action) {
  const pack = lastBuildPack;
  if (!pack) return;
  const routeEl = document.getElementById('wlPortRouting');
  const offEl = document.getElementById('wlPortOffset');

  if (action === 'l_bend') {
    if (routeEl) routeEl.value = 'l_bend';
    if (offEl) offEl.value = '0';
    updateWoodlock();
    return;
  }
  if (action === 'side_firing') {
    if (routeEl) routeEl.value = 'side_firing';
    if (offEl) offEl.value = '0';
    updateWoodlock();
    return;
  }
  if (action === 'slot_l_bend') {
    const ptEl = document.getElementById('portType');
    const curSpCm2 = ((pack.acoustics.portGeom && pack.acoustics.portGeom.Sp) || 0.024) * 10000;
    const A = parseFloat(document.getElementById('wlWidthA')?.value) || 550;
    const wCm = +(A / 10).toFixed(1);
    const hCm = Math.max(3.5, Math.min(12.0, +(curSpCm2 / Math.max(10, wCm)).toFixed(1)));
    if (ptEl) ptEl.value = 'slot_wall';
    const swEl = document.getElementById('slotW');
    const shEl = document.getElementById('slotH');
    if (swEl) swEl.value = wCm.toFixed(1);
    if (shEl) shEl.value = hCm.toFixed(1);
    const soEl = document.getElementById('wlSlotOrient');
    if (soEl) soEl.value = 'horizontal';
    if (routeEl) routeEl.value = 'l_bend';
    if (offEl) offEl.value = '0';
    onPortTypeChange();
    return;
  }
  if (action === 'stretch_depth') {
    const minA = (lastWoodlockFloors && lastWoodlockFloors.minA) ? lastWoodlockFloors.minA : 400;
    const minB = (lastWoodlockFloors && lastWoodlockFloors.minB) ? lastWoodlockFloors.minB : 400;
    const aEl = document.getElementById('wlWidthA');
    const bEl = document.getElementById('wlHeightB');
    if (aEl) aEl.value = String(Math.ceil(minA));
    if (bEl) bEl.value = String(Math.ceil(minB));
    if (routeEl) routeEl.value = 'straight';
    updateWoodlock();
    return;
  }
  if (action === 'reduce_area') {
    const sug = computeSmartPortSuggestion(pack);
    if (!sug) return;
    if (sug.kind === 'round') {
      const nEl = document.getElementById('numDucts');
      const dEl = document.getElementById('ductDia');
      if (nEl) nEl.value = String(sug.numDucts);
      if (dEl) dEl.value = String(sug.ductDia);
    } else if (sug.kind === 'slot') {
      const hEl = document.getElementById('slotH');
      if (hEl) hEl.value = String(sug.slotH);
    }
    if (routeEl) routeEl.value = 'straight';
    if (offEl) offEl.value = '0';
    recalculate();
  }
}
