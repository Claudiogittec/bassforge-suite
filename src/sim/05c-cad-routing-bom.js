function onWoodlockBracingChange() {
  const ids = ['wlBraceFF', 'wlBraceTB', 'wlBraceLR', 'wlBraceCross', 'wlBraceBaffle', 'wlBraceRear'];
  const activeCount = ids.reduce((acc, id) => acc + (document.getElementById(id)?.checked ? 1 : 0), 0);
  const batEl = document.getElementById('wlBattens');
  if (batEl) batEl.value = String(activeCount);
  updateWoodlock();
}

function getPortOffsetBounds({ boxType, portType, lvMm, t, maxInMm }) {
  const isVented = (boxType === 'bass-reflex' || boxType === 'bp4' || boxType === 'bp6' || boxType === 'planar');
  if (!isVented) return { min: 0, max: 0, disabled: true, hint: 'Sem duto' };
  const tSafe = Math.max(6, parseFloat(t) || 18);
  const lvSafe = Math.max(0, parseFloat(lvMm) || 0);
  if (boxType === 'planar') {
    const inLim = Math.max(Math.round(tSafe), Math.round(Number(maxInMm) || 0));
    const minIn = -inLim;
    return { min: minIn, max: 0, disabled: false, hint: `${minIn} a 0 mm (Planar · Euclides)` };
  }
  if (portType === 'round' || portType === 'flared') {
    // Tubo encaixado/flangeado: nunca negativo (<0 cai p/ dentro do furo); p/ fora mantém engaste mínimo t no painel
    const maxOut = Math.max(0, Math.floor(lvSafe - tSafe));
    return { min: 0, max: maxOut, disabled: false, hint: `0 a +${maxOut} mm` };
  }
  // Régua (slot_wall / slot) e Triângulo (MDF interno): nunca sai voando p/ fora (>0); no máx. recuado até face interna (-t)
  const minIn = -Math.round(tSafe);
  return { min: minIn, max: 0, disabled: false, hint: `${minIn} a 0 mm` };
}

function computePortRoutingPlan(opts) {
  const routing = opts.portRouting || 'straight';
  const portType = opts.portType || 'round';
  const isSlot = (portType === 'slot' || portType === 'slot_wall');
  const slotOrient = opts.slotOrient || 'horizontal';
  const A = Math.max(100, Number(opts.A) || 500);
  const B = Math.max(100, Number(opts.B) || 400);
  const C_min = Math.max(80, Number(opts.C_min) || 350);
  const t = Math.max(6, Number(opts.t) || 18);
  const lvMm = Math.max(0, Number(opts.lvMm) || 0);
  const slotHmm = Math.max(10, Number(opts.slotHmm) || 60);
  const slotWallThick = Math.max(6, Number(opts.slotWallThick) || t);
  const odMm = Math.max(25, Number(opts.odMm) || 104.6);
  const numDucts = Math.max(1, parseInt(opts.numDucts) || 1);
  const hasCenterDiv = Boolean(opts.hasCenterDiv);
  // CAD-01: folga mínima respeita regra física max(40, 0.75*H) ou max(40, 0.50*D)
  const minClearanceMm = Number.isFinite(opts.minClearanceMm)
    ? opts.minClearanceMm
    : (isSlot ? Math.max(40, 0.75 * slotHmm) : Math.max(40, 0.50 * odMm));
  // CAD-05: largura útil real por câmara quando existe divisória central
  const availA = hasCenterDiv ? Math.max(60, (A - t) / 2) : A;

  if (routing === 'side_firing') {
    const clearanceMm = availA - lvMm;
    return {
      routing, fits: clearanceMm >= minClearanceMm, clearanceMm,
      l1Mm: lvMm, l2Mm: 0, bendArcMm: 0, clearBackMm: clearanceMm, maxL2Mm: 0
    };
  }
  if (routing === 'l_bend') {
    if (isSlot) {
      const clearBackMm = slotHmm;
      const l1Max = Math.max(40, (C_min + t) - clearBackMm);
      const l1Mm = Math.max(40, Math.min(lvMm, l1Max));
      // Comprimento efetivo de linha de centro no trecho 1 + curva 90° (Small / Dickason)
      const bendArcMm = slotWallThick + slotHmm * 0.5;
      const l2Mm = Math.max(0, lvMm - l1Mm - bendArcMm);
      const transSpan = (slotOrient === 'horizontal') ? B : availA;
      const maxL2Mm = Math.max(0, transSpan - slotHmm - slotWallThick - Math.max(50, minClearanceMm));
      const fits = (l1Max >= 40) && (l2Mm <= maxL2Mm);
      const clearanceMm = maxL2Mm - l2Mm + Math.max(50, minClearanceMm);
      return { routing, fits, clearanceMm, l1Mm, l2Mm, bendArcMm, clearBackMm, maxL2Mm };
    } else {
      // Duto cilíndrico / aeroport com joelho 90° (raio médio ~0.85 * OD, arco = pi/2 * R)
      const rElbow = Math.max(45, odMm * 0.85);
      const bendArcMm = (Math.PI / 2) * rElbow;
      const clearBackMm = Math.max(minClearanceMm, odMm * 0.55);
      const l1Max = C_min - clearBackMm - rElbow;
      const l1Mm = Math.max(40, Math.min(lvMm, l1Max));
      const l2Mm = Math.max(0, lvMm - l1Mm - bendArcMm);
      // CAD-05: se múltiplos dutos na mesma câmara (sem divisória), reserva espaço lateral por duto
      const ductsPerChamber = hasCenterDiv ? Math.ceil(numDucts / 2) : numDucts;
      const perDuctSpan = ductsPerChamber > 1 ? (availA / ductsPerChamber) : availA;
      const maxL2Mm = Math.max(0, perDuctSpan - odMm - Math.max(60, minClearanceMm));
      const fits = (l1Max >= 40) && (l2Mm <= maxL2Mm);
      const clearanceMm = Math.min(clearBackMm, maxL2Mm - l2Mm + Math.max(60, minClearanceMm));
      return { routing, fits, clearanceMm, l1Mm, l2Mm, bendArcMm, clearBackMm, maxL2Mm, rElbow };
    }
  }
  const clearanceMm = C_min - lvMm;
  return {
    routing: 'straight', fits: clearanceMm >= minClearanceMm, clearanceMm,
    l1Mm: lvMm, l2Mm: 0, bendArcMm: 0, clearBackMm: clearanceMm, maxL2Mm: 0
  };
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
    const candidates = [];
    const dias = [3, 3.5, 4, 4.5, 5, 6];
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
    if (candidates.length) {
      const best = candidates[0];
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

function bfExpandPartCuts(p) {
  if (!p || !Array.isArray(p.asymmetricCut) || !p.asymmetricCut.length) return [p];
  return p.asymmetricCut.map((s, i) => ({
    ...s,
    id: `${p.id || p.name}_${i + 1}`,
    kind: p.kind,
    area: (Number(s.w) * Number(s.h)) / 1e6
  }));
}

function updateWoodlock() {
  const shapeEl = document.getElementById('wlShape');
  if (!shapeEl) return;

  const shape = shapeEl.value;
  const mountMode = document.getElementById('wlMountMode')?.value || 'normal';
  const slotOrient = document.getElementById('wlSlotOrient')?.value || 'horizontal';
  const portLayout = document.getElementById('wlPortLayout')?.value || 'standard';
  const portRoutingRaw = document.getElementById('wlPortRouting')?.value || 'straight';
  const portOffsetEl = document.getElementById('wlPortOffset');
  let portOffsetMm = parseFloat(portOffsetEl?.value) || 0;
  const planarStyle = document.getElementById('wlPlanarStyle')?.value || 'square';
  const planarSlotPos = (document.getElementById('wlPlanarSlotPos')?.value === 'top') ? 'top' : 'bottom';
  const planarRearMode = (document.getElementById('wlPlanarRearMode')?.value === 'sealed') ? 'sealed' : 'vented';
  const t = parseFloat(document.getElementById('wlThickness').value) || 18.0;
  const A = parseFloat(document.getElementById('wlWidthA').value) || 800.0;
  const B = parseFloat(document.getElementById('wlHeightB').value) || 450.0;
  const angle = parseFloat(document.getElementById('wlAngle').value) || 15.0;
  const battens = parseInt(document.getElementById('wlBattens').value) || 0;

  const boxType = document.getElementById('boxType').value;
  const isFreeAir = (boxType === 'free-air');
  const isPlanar = (boxType === 'planar');
  const isPlanarVented = (isPlanar && planarRearMode === 'vented');
  const isVented = (boxType === 'bass-reflex' || boxType === 'bp4' || boxType === 'bp6');
  const isBp = (boxType === 'bp4' || boxType === 'bp6');
  const isBp6Parallel = (boxType === 'bp6');
  const nDrivers = Math.max(1, parseInt(document.getElementById('simNumDrivers')?.value) || 1);
  const Vb = isFreeAir ? 0.0 : (parseFloat(document.getElementById('vbInput').value) || 130.0);
  const VsubRaw = (parseFloat(document.getElementById('tsVsub').value) || 9.0) * nDrivers;
  const Vsub = (isFreeAir || mountMode === 'inverted') ? 0.0 : VsubRaw;
  const cVal = getProjectAtmosphere().c;
  const portTypeEl = document.getElementById('portType');
  let portType = portTypeEl?.value || 'round';
  if (isBp && shape === 'trapezoidal' && (portType === 'slot' || portType === 'slot_wall')) {
    if (portTypeEl) portTypeEl.value = 'round';
    if (typeof recalculate === 'function') { recalculate(); return; }
    portType = 'round';
  }
  const isSlotType = (portType === 'slot' || portType === 'slot_wall');
  const isBpSlot = (isBp && isSlotType);
  const isSharedCenterPort = (boxType === 'bass-reflex' && nDrivers === 2 && portLayout === 'center_shared' && (portType === 'round' || (isSlotType && slotOrient === 'vertical')));
  const isSingleChamber2x = (nDrivers === 2 && portLayout === 'center_shared' && (boxType === 'sealed' || (boxType === 'bass-reflex' && (portType === 'round' || isSlotType))));
  const isDualVertSlot = (boxType === 'bass-reflex' && nDrivers === 2 && !isSingleChamber2x && isSlotType && slotOrient === 'vertical');
  const hasCenterDiv = (!isFreeAir && !isBp && nDrivers === 2 && !isSingleChamber2x);
  const numDucts = isSharedCenterPort && portType === 'round' ? 1 : (parseInt(document.getElementById('numDucts').value) || 1);
  const ductDia = parseFloat(document.getElementById('ductDia').value) || 6.0;
  const ductThick = parseFloat(document.getElementById('ductThick').value) || 1.5;
  const numDuctsVrRaw = Math.max(1, parseInt(document.getElementById('numDuctsVr')?.value) || 1);
  const numDuctsVr = (boxType === 'bp6' && nDrivers === 2) ? Math.max(2, numDuctsVrRaw % 2 === 0 ? numDuctsVrRaw : numDuctsVrRaw + 1) : numDuctsVrRaw;
  const ductDiaVr = Math.max(1.0, parseFloat(document.getElementById('ductDiaVr')?.value) || 4.0);
  const ductThickVr = Math.max(0.5, parseFloat(document.getElementById('ductThickVr')?.value) || 1.5);
  const slotW = parseFloat(document.getElementById('slotW')?.value) || 35.0;
  const slotH = parseFloat(document.getElementById('slotH')?.value) || 6.0;
  const slotWallThick = parseFloat(document.getElementById('slotWallThick')?.value) || 18.0;
  const triCount = parseInt(document.getElementById('triCount')?.value) || 4;
  const triA = parseFloat(document.getElementById('triA')?.value) || 14.0;
  const triB = triA;
  const Fb = parseFloat(document.getElementById('fbInput').value) || 44.62;
  const fbVr = parseFloat(document.getElementById('fbVrInput')?.value) || 35.0;

  const planarRecuoGInput = document.getElementById('wlPlanarRecuoG')?.value;
  const planarC4Input = document.getElementById('wlPlanarC4')?.value;
  const planarZLegInput = document.getElementById('wlPlanarZLeg')?.value;
  // Lote 3: em Planar Quadrada ventilada com C4 AUTOMÁTICO (wlPlanarC4 <= 0), resolve o C4
  // pela inversa de Helmholtz quando a fenda padrão exigiria um duto inviável (Lv > 0,35·C).
  // C4 manual (> 0) nunca é alterado — Suites 38-41 permanecem canônicas.
  const planarC4Num = parseFloat(planarC4Input);
  const isPlanarAutoC4 = !(Number.isFinite(planarC4Num) && planarC4Num > 0);
  let planarC4Resolved = null;
  let planarC4EffInput = planarC4Input;
  if (isPlanar && planarStyle === 'square' && planarRearMode === 'vented' && isPlanarAutoC4
      && typeof bfResolvePlanarAutoC4 === 'function') {
    planarC4Resolved = bfResolvePlanarAutoC4({
      A, B, t, nDrivers, Fb, Vb, c: cVal, recuoGInput: planarRecuoGInput,
      c4Input: planarC4Input, zLegInput: planarZLegInput,
      tsDia: parseFloat(document.getElementById('tsDia')?.value) || 12
    });
    if (planarC4Resolved) planarC4EffInput = String(planarC4Resolved.C4);
  }
  const planarTg = isPlanar
    ? resolvePlanarTunnelGeometry({
        A, B, t, nDrivers, planarStyle, planarSlotPos,
        recuoGInput: planarRecuoGInput,
        c4Input: planarC4EffInput,
        zLegInput: planarZLegInput,
        planarRearMode,
        portOffsetMm
      })
    : null;
  if (planarTg && isPlanarAutoC4) planarTg.isAutoC4 = true; // mantém semântica "auto" no BuildPack
  if (planarTg && planarC4Resolved) {
    planarTg.C4_resolved_auto = planarC4Resolved.C4;
    planarTg.C4_lv_limit_mm = +planarC4Resolved.lvLimitMm.toFixed(1);
    planarTg.C4_feasible = planarC4Resolved.feasible;
  }

  let Vduto = 0.0;
  let VdutoRear = 0.0;
  let portGeom = null;
  let portGeomRear = null;
  let planarVentGeom = null;
  const VbpRear = isBp ? (parseFloat(document.getElementById('vrInput')?.value) || 0) : 0;
  if (isVented) {
    portGeom = computePortGeometry({
      portType, numDucts, ductDia, ductThick,
      numSlots: (boxType === 'bass-reflex' && hasCenterDiv && isSlotType) ? 2 : 1,
      slotW, slotH, slotWallThick, t,
      triCount: (hasCenterDiv && portType === 'triangle') ? (triCount * 2) : triCount,
      triA, triB, Fb, Vb, c: cVal
    });
    const lvForBounds = Math.max(0, (portGeom.LvCm || 0) * 10.0);
    const offBounds = getPortOffsetBounds({ boxType, portType, lvMm: lvForBounds, t });
    portOffsetMm = Math.max(offBounds.min, Math.min(offBounds.max, portOffsetMm));
    if (portOffsetEl) {
      portOffsetEl.min = String(offBounds.min);
      portOffsetEl.max = String(offBounds.max);
      portOffsetEl.disabled = !!offBounds.disabled;
      if (parseFloat(portOffsetEl.value) !== portOffsetMm) portOffsetEl.value = String(portOffsetMm);
    }
    const offLbl = document.getElementById('wlPortOffsetLabel');
    if (offLbl) offLbl.textContent = `Posição Duto (${offBounds.hint})`;
    const intFracF = (portOffsetMm > 0 && portGeom.LvCm > 0) ? Math.max(0, 1.0 - (portOffsetMm / 10.0) / portGeom.LvCm) : 1.0;
    Vduto = portGeom.vDuto * intFracF;
    if (isBp6Parallel && VbpRear > 0) {
      portGeomRear = computePortGeometry({
        portType: isSlotType ? portType : (portType === 'flared' ? 'flared' : 'round'),
        numDucts: numDuctsVr, ductDia: ductDiaVr, ductThick: ductThickVr, slotW, slotH, slotWallThick, t,
        triCount, triA, triB, Fb: fbVr, Vb: VbpRear, c: cVal
      });
      const intFracR = (portOffsetMm > 0 && portGeomRear.LvCm > 0) ? Math.max(0, 1.0 - (portOffsetMm / 10.0) / portGeomRear.LvCm) : 1.0;
      VdutoRear = portGeomRear.vDuto * intFracR;
    }
  } else if (isPlanarVented) {
    // Planar Bass-Reflex (Câmara Ventilada + Guia G): contrato próprio governado por resolvePlanarTunnelGeometry()
    planarVentGeom = computePlanarRearVentGeometry({
      planarTunnelGeom: planarTg, A, B, t, nDrivers, Fb, Vb, c: cVal
    });
    const lvVentBounds = Math.max(50, Math.round(Math.max(0, planarVentGeom.LvCm || 0) * 10.0));
    const estRearDepthMm = Math.round(((Vb + Vsub + (planarVentGeom.vDuto || 0)) * 1e6) / Math.max(1, A * B));
    const gLimPlanar = Math.max(t, Math.round((planarTg && planarTg.recuoG) ? planarTg.recuoG : t));
    const maxInPlanar = Math.max(t, Math.min(gLimPlanar, estRearDepthMm - 55));
    const offBounds = getPortOffsetBounds({ boxType, portType: planarVentGeom.portType, lvMm: lvVentBounds, t, maxInMm: maxInPlanar });
    portOffsetMm = Math.max(offBounds.min, Math.min(offBounds.max, portOffsetMm));
    if (portOffsetEl) {
      portOffsetEl.min = String(offBounds.min);
      portOffsetEl.max = String(offBounds.max);
      portOffsetEl.disabled = !!offBounds.disabled;
      if (parseFloat(portOffsetEl.value) !== portOffsetMm) portOffsetEl.value = String(portOffsetMm);
    }
    const offLbl = document.getElementById('wlPortOffsetLabel');
    if (offLbl) offLbl.textContent = `Posição Duto (${offBounds.hint})`;
    const intFracPl = (portOffsetMm > 0 && planarVentGeom.LvCm > 0) ? Math.max(0, 1.0 - (portOffsetMm / 10.0) / planarVentGeom.LvCm) : 1.0;
    const inShiftPl = (portOffsetMm < 0 && planarTg) ? Math.min(planarTg.recuoG || 0, -portOffsetMm) : 0;
    let extraVdutoPl = 0.0;
    if (inShiftPl > 0 && planarTg) {
      if (planarTg.style === 'triangle' && planarTg.Z_leg > 0) {
        const chQtyPl = hasCenterDiv ? 8 : 4;
        extraVdutoPl = (inShiftPl * chQtyPl * 0.5 * planarTg.Z_leg * planarTg.Z_leg) / 1e6;
      } else if (planarTg.style === 'square') {
        const pBayWPl = hasCenterDiv ? Math.max(50, (A - t) / 2.0) : A;
        const pBayQtyPl = hasCenterDiv ? 2 : 1;
        const slotHPl = Math.max(15, B - (planarTg.C4 || B * 0.8) - t);
        extraVdutoPl = (inShiftPl * pBayQtyPl * pBayWPl * (slotHPl + t)) / 1e6;
      }
    }
    Vduto = Math.max(0, (planarVentGeom.vDuto || 0) * intFracPl + extraVdutoPl);
  } else {
    const offBounds = getPortOffsetBounds({ boxType, portType, lvMm: 0, t });
    portOffsetMm = 0;
    if (portOffsetEl) {
      portOffsetEl.min = '0';
      portOffsetEl.max = '0';
      portOffsetEl.disabled = true;
      portOffsetEl.value = '0';
    }
    const offLbl = document.getElementById('wlPortOffsetLabel');
    if (offLbl) offLbl.textContent = isPlanar ? 'Posição Duto (Planar Selada — sem duto)' : `Posição Duto (${offBounds.hint})`;
  }
  const lvRearMmCanon = portGeomRear ? Math.round(Math.max(0, portGeomRear.LvCm * 10.0)) : 0;

  // Travamento Estrutural em 6 Eixos (ou modo legado por quantidade de sarrafos)
  const braceDefs = [
    { id: 'wlBraceFF', code: 'FF', label: 'Sarrafo Frente–Fundo (Eixo Z)', lenFn: (a, b, c) => c },
    { id: 'wlBraceTB', code: 'TB', label: 'Sarrafo Topo–Base (Eixo Y)', lenFn: (a, b) => b },
    { id: 'wlBraceLR', code: 'LR', label: 'Sarrafo Esq–Dir (Eixo X)', lenFn: (a) => a },
    { id: 'wlBraceCross', code: 'CROSS', label: 'Painel Matriz / Window Brace (B×C)', lenFn: (a, b, c) => c, isWindow: true },
    { id: 'wlBraceBaffle', code: 'BAFFLE', label: 'Reforço Interno do Baffle', lenFn: (a, b) => b },
    { id: 'wlBraceRear', code: 'REAR', label: 'Reforço Interno Traseiro', lenFn: (a) => a }
  ];
  const activeBraces = isFreeAir ? [] : braceDefs.filter(d => !!document.getElementById(d.id)?.checked);

  // Alojamento Veicular / Caçamba (Módulo 10: Grade DIV cols×rows, Caixas de Roda CXRODAS, Barra BARRA)
  const matrixCols = isFreeAir ? 1 : Math.max(1, Math.min(6, parseInt(document.getElementById('wlMatrixCols')?.value) || 1));
  const matrixRows = isFreeAir ? 1 : Math.max(1, Math.min(6, parseInt(document.getElementById('wlMatrixRows')?.value) || 1));
  const hasWheelArch = !isFreeAir && !!document.getElementById('wlWheelArch')?.checked;
  const wheelK = Math.max(40, parseFloat(document.getElementById('wlWheelK')?.value) || 120);
  const wheelH = Math.max(80, parseFloat(document.getElementById('wlWheelH')?.value) || 260);
  const wheelJ = Math.max(60, parseFloat(document.getElementById('wlWheelJ')?.value) || 180);
  const hasProtectBar = !isFreeAir && !!document.getElementById('wlProtectBar')?.checked;

  // Desconta espessura das divisórias internas no eixo X para fechamento volumétrico exato G04
  const internalDivCount = isBp ? (nDrivers === 2 ? 2 : 1) : (hasCenterDiv ? 1 : 0);
  const A_net_vol = Math.max(100.0, A - internalDivCount * t);
  // Estimativa inicial de C_med para comprimento de sarrafo Frente-Fundo / Window Brace
  const baseVolNoBrace = Vb + VbpRear + Vsub + Vduto + VdutoRear;
  const cEst = isFreeAir ? t : ((baseVolNoBrace * 1e6) / Math.max(1.0, A_net_vol * B));
  const braceVolMm3 = (d, a, b, cValMm) => {
    if (d.isWindow) {
      const hDia = Math.max(30.0, Math.min(b / 3.8, cValMm / 2.8) * 0.72);
      const holesN = (shape === 'trapezoidal') ? 5 : 6;
      const holesArea = holesN * Math.PI * Math.pow(hDia / 2.0, 2);
      return Math.max(50.0 * cValMm, (b * cValMm) - holesArea) * t;
    }
    return 50.0 * t * Math.max(50.0, d.lenFn(a, b, cValMm));
  };
  const matrixAreaMm2 = (matrixCols > 1 || matrixRows > 1)
    ? Math.max(0, ((matrixCols - 1) * B + (matrixRows - 1) * A - (matrixCols - 1) * (matrixRows - 1) * t) * t)
    : 0.0;
  const wheelArchVolL = hasWheelArch ? ((2.0 * wheelK * wheelH * wheelJ) / 1e6) : 0.0;
  const Vbracing = isFreeAir
    ? 0.0
    : (activeBraces.length > 0
        ? activeBraces.reduce((acc, d) => acc + braceVolMm3(d, A, B, cEst) / 1e6, 0.0)
        : ((battens * 50.0 * t * B) / 1e6));
  const VmatrixEst = isFreeAir ? 0.0 : ((matrixAreaMm2 * cEst) / 1e6);
  const Vbruto = isFreeAir ? 0.0 : (baseVolNoBrace + Vbracing + VmatrixEst + wheelArchVolL);
  const C_med = isFreeAir ? t : ((Vbruto * 1e6) / Math.max(1.0, A_net_vol * B));

  // Recalcula Vbracing final com C_med exato para fechamento perfeito G07
  const finalBraces = activeBraces.map(d => {
    const lenMm = +Math.max(50.0, d.lenFn(A, B, C_med)).toFixed(1);
    const wMm = d.isWindow ? +B.toFixed(1) : 50.0;
    const hDia = d.isWindow ? +Math.max(30.0, Math.min(B / 3.8, C_med / 2.8) * 0.72).toFixed(1) : 0;
    const holesN = d.isWindow ? ((shape === 'trapezoidal') ? 5 : 6) : 0;
    const holesAreaMm2 = d.isWindow ? +(holesN * Math.PI * Math.pow(hDia / 2.0, 2)).toFixed(1) : 0;
    return { ...d, wMm, lenMm, holeDiaMm: hDia, holesCount: holesN, holesAreaMm2 };
  });
  const VbracingExact = isFreeAir
    ? 0.0
    : (finalBraces.length > 0
        ? finalBraces.reduce((acc, d) => acc + Math.max(50.0 * d.lenMm, d.wMm * d.lenMm - d.holesAreaMm2) * t / 1e6, 0.0)
        : Vbracing);
  const VmatrixExact = isFreeAir ? 0.0 : ((matrixAreaMm2 * C_med) / 1e6);
  const VbrutoExact = isFreeAir ? 0.0 : (baseVolNoBrace + VbracingExact + VmatrixExact + wheelArchVolL);
  const C_medExact = isFreeAir ? t : ((VbrutoExact * 1e6) / Math.max(1.0, A_net_vol * B));

  let bpChambers = null;
  if (isBp) {
    const vRearTot = Math.max(1.0, VbpRear + Vsub + VdutoRear);
    const vFrontTot = Math.max(1.0, Vb + Vduto);
    const A_rear = +(A_net_vol * (vRearTot / (vRearTot + vFrontTot))).toFixed(1);
    const A_front = +(A_net_vol - A_rear).toFixed(1);
    const dualDiv = (nDrivers === 2);
    const A_rear_side = dualDiv ? +(A_rear / 2.0).toFixed(1) : A_rear;
    bpChambers = {
      A_rear, A_front, A_rear_side, dualDiv, t, isBp: true, isBp6Parallel, isBpSlot,
      lvRearMm: lvRearMmCanon, slotWidthMm: +(slotH * 10.0).toFixed(1)
    };
  }
  let C_top = C_medExact;
  let D_bot = C_medExact;
  if (!isFreeAir && shape === 'trapezoidal') {
    const thetaRad = (Math.min(45.0, Math.max(0.0, angle)) * Math.PI) / 180.0;
    const deltaC = B * Math.tan(thetaRad);
    C_top = Math.max(50.0, C_medExact - deltaC / 2.0);
    D_bot = (C_top <= 50.001) ? (2.0 * C_medExact - C_top) : (C_medExact + deltaC / 2.0);
  }

  // Geometria Planar Horn (Quadrado: CG, Baffle A×C4, Div. A4×R | Triângulo: Octogonal + 4× 45° V×Z)
  let planarGeom = null;
  if (isPlanar && planarTg) {
    const tg = planarTg;
    const recuoG = tg.recuoG;
    const CG = +(C_top + recuoG).toFixed(1);
    const DG = +(D_bot + recuoG).toFixed(1);
    const curvesMetaPre = (typeof currentCurves !== 'undefined' && currentCurves && currentCurves.meta) ? currentCurves.meta : {};
    const fQwGeoPlan = Number.isFinite(curvesMetaPre.fQuarterWaveGeo) && curvesMetaPre.fQuarterWaveGeo > 0
      ? curvesMetaPre.fQuarterWaveGeo
      : (cVal / (4.0 * tg.Leff_m));
    const fPeakPlan = Number.isFinite(curvesMetaPre.fQuarterWave) && curvesMetaPre.fQuarterWave > 0
      ? curvesMetaPre.fQuarterWave
      : fQwGeoPlan;
    const peakDbPlan = (curvesMetaPre.planarMetrics && Number.isFinite(curvesMetaPre.planarMetrics.peakDb))
      ? curvesMetaPre.planarMetrics.peakDb
      : 0;
    const lvVentMm = (isPlanarVented && planarVentGeom) ? Math.round(Math.max(0, planarVentGeom.LvCm * 10.0)) : 0;
    const spVentCm2 = (isPlanarVented && planarVentGeom) ? +(planarVentGeom.Sp * 10000.0).toFixed(1) : 0;
    const vDutoVentL = isPlanarVented ? +Vduto.toFixed(2) : 0;
    let planarLBend = null;
    if (isPlanarVented && tg.style === 'square' && lvVentMm > 0) {
      const slotHmmP = Math.max(15, B - tg.C4 - t);
      const cAvailP = Math.min(C_top, D_bot);
      const minClearP = Math.max(40, 0.75 * slotHmmP);
      if (lvVentMm > cAvailP - minClearP) {
        const l1MaxP = Math.max(40, cAvailP - slotHmmP);
        const bendArcP = t + 0.5 * slotHmmP;
        const l2MmP = Math.max(0, lvVentMm - l1MaxP - bendArcP);
        const maxL2P = Math.max(0, B - slotHmmP - t - 50);
        if (l2MmP >= 10 && l2MmP <= maxL2P) {
          planarLBend = { active: true, l1Mm: Math.round(l1MaxP), l2Mm: Math.round(l2MmP), clearBackMm: Math.round(slotHmmP), maxL2Mm: Math.round(maxL2P) };
        }
      }
    }
    planarGeom = {
      style: tg.style,
      slotPos: tg.slotPos || planarSlotPos,
      lBend: planarLBend,
      rearMode: tg.rearMode,
      ventTopology: tg.ventTopology,
      recuoG,
      isAutoG: tg.isAutoG,
      CG,
      DG,
      C_chamber: +C_medExact.toFixed(1),
      C4: tg.C4,
      isAutoC4: tg.isAutoC4,
      Z_leg: tg.Z_leg,
      isAutoZLeg: tg.isAutoZLeg,
      Z: tg.Z_hyp,
      S: tg.S_side,
      St_m2: +tg.St_m2.toFixed(4),
      aMouth_mm: +(tg.aMouth_m * 1000.0).toFixed(1),
      dEnd_mm: +(tg.dEnd_m * 1000.0).toFixed(1),
      Leff_mm: +(tg.Leff_m * 1000.0).toFixed(1),
      Vguia_L: tg.Vguia_L,
      fQuarterWaveGeo: +fQwGeoPlan.toFixed(1),
      fPeakCoupled: +fPeakPlan.toFixed(1),
      peakCoupledDb: +peakDbPlan.toFixed(2),
      Lv_vent_mm: lvVentMm,
      Vduto_vent_L: vDutoVentL,
      V_air_vent_L: (isPlanarVented && planarVentGeom) ? +(planarVentGeom.vAir || 0).toFixed(2) : 0,
      V_wood_vent_L: (isPlanarVented && planarVentGeom) ? +(planarVentGeom.vWall || 0).toFixed(2) : 0,
      V_displacement_vent_L: vDutoVentL,
      Svent_cm2: spVentCm2,
      // Lote 3: rastro do solver de C4 automático (só leitura; campos aditivos)
      C4_resolved_auto: (planarC4Resolved ? planarC4Resolved.C4 : undefined),
      C4_lv_limit_mm: (planarC4Resolved ? +planarC4Resolved.lvLimitMm.toFixed(1) : undefined),
      C4_feasible: (planarC4Resolved ? !!planarC4Resolved.feasible : undefined)
    };
  }

  const F_ext = A + 2.0 * t;
  const E_ext = B + 2.0 * t;
  const depthForShellTop = isPlanar ? planarGeom.CG : C_top;
  const depthForShellBot = isPlanar ? planarGeom.DG : D_bot;
  const C_ext_top = isFreeAir ? t : (depthForShellTop + 2.0 * t);
  const D_ext_bot = isFreeAir ? t : (depthForShellBot + 2.0 * t);
  const V_ext = (F_ext * E_ext * 0.5 * (C_ext_top + D_ext_bot)) / 1e6;

  // Rigidez de Placa Kirchhoff-Love (E=3.5 GPa, rho=750 kg/m3, nu=0.25)
  const E_pa = 3.5e9;
  const h_m = t / 1000.0;
  const D_rig = (E_pa * Math.pow(h_m, 3)) / (12.0 * (1.0 - 0.0625));
  const a_m = A / 1000.0;
  const b_m = B / 1000.0;
  const f11_unbraced = (Math.PI / 2.0) * Math.sqrt(D_rig / (750.0 * h_m)) * ((1.0 / (a_m*a_m)) + (1.0 / (b_m*b_m)));
  const effBattenCount = finalBraces.length > 0 ? finalBraces.length : battens;
  // EQ-MEC-05 (heurístico, WP-14): subdivisão efetiva por travamentos internos sem modelagem de rigidez do sarrafo
  const subdiv = 1 + Math.floor(effBattenCount / 2);
  const a_eff = a_m / subdiv;
  const f11_braced = (Math.PI / 2.0) * Math.sqrt(D_rig / (750.0 * h_m)) * ((1.0 / (a_eff*a_eff)) + (1.0 / (b_m*b_m)));

  const isTrap = (!isFreeAir && shape === 'trapezoidal');
  const bev = isTrap ? angle : 0.0;
  const isSideFiring = (boxType === 'bass-reflex' && portRoutingRaw === 'side_firing' && !(portGeom && portGeom.isTri));
  const isSlotFrontReduced = (isVented && !isBp && !isSideFiring && portGeom && portGeom.isSlot);
  const isTriFrontEmbedded = (isVented && !isBp && portGeom && portGeom.isTri);
  const isSharedSlotVert = (isSharedCenterPort && isSlotType && slotOrient === 'vertical');
  const isFullExternalFront = (!isFreeAir && !isPlanar && !isSlotFrontReduced && !isTriFrontEmbedded && !isSharedSlotVert);
  const rearH = isFullExternalFront
    ? (isTrap ? (E_ext / Math.cos((angle * Math.PI) / 180.0)) : E_ext)
    : (isTrap ? (B / Math.cos((angle * Math.PI) / 180.0)) : B);
  const slotC4 = Math.max(50.0, B - (slotH * 10.0) - slotWallThick);
  const slotAbaffle = isSharedSlotVert
    ? Math.max(50.0, (A - (slotH * 10.0) - 2.0 * slotWallThick) / 2.0)
    : (isDualVertSlot
        ? Math.max(50.0, A - 2.0 * (slotH * 10.0 + slotWallThick))
        : Math.max(50.0, A - (slotH * 10.0) - slotWallThick));
  const isSplitSlotHorizFront = (hasCenterDiv && isSlotFrontReduced && slotOrient === 'horizontal');
  const isSplitTriFront = (hasCenterDiv && isTriFrontEmbedded);
  const planarSubW = (isPlanar && hasCenterDiv) ? Math.max(50.0, (A - t) / 2.0) : A;
  const frontW = isSharedSlotVert
    ? slotAbaffle
    : ((isSplitSlotHorizFront || isSplitTriFront)
        ? +((A - t) / 2.0).toFixed(1)
        : (isSlotFrontReduced ? (slotOrient === 'horizontal' ? A : slotAbaffle) : ((isPlanar ? planarSubW : (isTriFrontEmbedded ? A : F_ext)))));
  const isPlanarSealedMode = !!(isPlanar && planarGeom && planarGeom.rearMode === 'sealed');
  const frontH = isSharedSlotVert
    ? B
    : (isSlotFrontReduced
        ? (slotOrient === 'horizontal' ? slotC4 : B)
        : (isPlanar ? (isPlanarSealedMode ? B : (planarGeom.style === 'square' ? planarGeom.C4 : B)) : ((isFreeAir || isFullExternalFront) ? E_ext : (isBpSlot ? (B + t) : B))));
  const topDepthCut = isFullExternalFront ? C_top : (isBpSlot ? Math.max(50.0, C_ext_top - t) : C_ext_top);
  const baseDepthCut = isFullExternalFront ? D_bot : D_ext_bot;
  const frontQty = (isSharedSlotVert || isSplitSlotHorizFront || isSplitTriFront || (isPlanar && hasCenterDiv)) ? 2 : 1;
  const bpSlotPortW = slotH * 10.0;
  const isBpDualSlot = !!(isBpSlot && bpChambers && bpChambers.dualDiv);
  const topQty = isBpDualSlot ? 2 : 1;
  const topW = isBpDualSlot
    ? Math.max(80.0, (F_ext - bpSlotPortW - (isBp6Parallel ? (2.0 * bpSlotPortW + 2.0 * t) : 0.0)) / 2.0)
    : (isBpSlot
        ? Math.max(100.0, F_ext - (isBp6Parallel ? (2.0 * bpSlotPortW + 2.0 * t) : (bpSlotPortW + t)))
        : F_ext);
  // Lote 3 (item 3): FONTE ÚNICA do Tampo Superior Reduzido [F2]. BOM (05c), PGS/3D (06) e
  // DXF/OBJ (07b) consomem este descritor, garantindo mesma largura e mesmo offset X.
  const bpTopPanelsRaw = isBpSlot
    ? (isBpDualSlot
        ? [{ x: isBp6Parallel ? (t + bpSlotPortW) : 0, w: topW },
           { x: (F_ext / 2.0) + (bpSlotPortW / 2.0), w: topW }]
        : [{ x: isBp6Parallel ? (t + bpSlotPortW) : 0, w: topW }])
    : null;
  if (bpTopPanelsRaw && bpChambers) {
    bpChambers.topPanel = {
      qty: bpTopPanelsRaw.length,
      w: +topW.toFixed(1),
      h: +topDepthCut.toFixed(1),
      panels: bpTopPanelsRaw.map(pl => ({ x: +pl.x.toFixed(1), w: +pl.w.toFixed(1) })),
      reduced: topW < F_ext - 0.5,
      label: isBpDualSlot ? 'Tampo Superior Duplo [2x F2]' : 'Tampo Superior Reduzido [F2]'
    };
  }
  const frontNote = isSharedSlotVert
    ? `2× Baffles frontais embutidos (A2=${slotAbaffle.toFixed(0)} × B=${B.toFixed(0)} mm) — abrem duto único vertical central A3=${(slotH * 10).toFixed(0)} mm`
    : (isSlotFrontReduced
        ? (slotOrient === 'horizontal'
            ? `Baffle reduzido embutido (A=${A.toFixed(0)} × C4=${slotC4.toFixed(0)} mm) — abre boca do duto régua horizontal na base`
            : `Baffle reduzido embutido (${slotAbaffle.toFixed(0)} × B=${B.toFixed(0)} mm) — abre boca do duto régua vertical à esquerda`)
        : (isPlanar
            ? (isPlanarSealedMode
                ? `Baffle Planar Selado recuado G=${planarGeom.recuoG} mm (A=${A.toFixed(0)} × B=${B.toFixed(0)} mm) — câmara traseira hermética (sem dutos)`
                : (planarGeom.style === 'square'
                    ? `Baffle Planar recuado G=${planarGeom.recuoG} mm (A=${A.toFixed(0)} × C4=${planarGeom.C4} mm) — forma garganta da boca quadrada (régua ${planarGeom.slotPos === 'top' ? 'superior' : 'inferior'})`
                    : (planarGeom.style === 'round'
                        ? `Baffle Planar Redondo recuado G=${planarGeom.recuoG} mm (A=${A.toFixed(0)} × B=${B.toFixed(0)} mm) — duto redondo no baffle`
                        : `Baffle Octogonal Planar recuado G=${planarGeom.recuoG} mm — chanfrar os 4 cantos em 45° (cateto=${planarGeom.Z_leg} mm, lado S=${planarGeom.S} mm)`)))
            : (isBp
                ? (isBpSlot ? `Painel frontal fechado (duto quadrado sai pelo tampo superior F2=${topW.toFixed(0)} mm)` : `Painel frontal fechado sobre as câmaras (furar apenas os dutos conforme gabarito)`)
                : `Corte reto 90° — furar conforme gabarito abaixo${mountMode === 'inverted' ? ' (Montagem Invertida: ímã p/ fora)' : ''}`)));

  const pieces = isFreeAir
    ? [
        {
          kind: 'mdf', orient: 'FRENTE', name: "Painel Baffle Infinito [FRENTE / Tampão]",
          qty: 1, w: F_ext, h: E_ext, t, bev: 0.0, area: (F_ext * E_ext) / 1e6,
          note: `Painel único plano (F=${F_ext.toFixed(0)} × E=${E_ext.toFixed(0)} mm) — vedar perímetro frente/trás contra curto-circuito acústico`
        }
      ]
    : [
        { kind: 'mdf', orient: 'CIMA', name: isBpSlot ? (isBpDualSlot ? "Tampo Superior Duplo [2× F2]" : "Tampo Superior Reduzido [F2]") : "Tampo Superior [CIMA]", qty: topQty, w: topW, h: topDepthCut, t, bev: bev, area: (topQty * topW * topDepthCut) / 1e6, note: isBpSlot ? `Tampo reduzido F2=${topW.toFixed(0)} mm × ${topDepthCut.toFixed(0)} mm para abertura de duto quadrado no topo` : (isPlanar ? `Cobre câmara + boca planar (F × CG_ext=${C_ext_top.toFixed(0)} mm)` : (isFullExternalFront ? "Entre frente e trás (F × C)" : "Sobrepõe laterais, frente e trás (F × C_ext)")) },
        { kind: 'mdf', orient: 'BASE', name: "Base Inferior [BASE]", qty: 1, w: F_ext, h: baseDepthCut, t, bev: bev, area: (F_ext * baseDepthCut) / 1e6, note: isPlanar ? `Base completa câmara + boca planar (F × DG_ext=${D_ext_bot.toFixed(0)} mm)` : (isFullExternalFront ? "Entre frente e trás (F × D)" : "Base estrutural completa (F × D_ext)") },
        { kind: 'mdf', orient: 'FRENTE', name: isSharedSlotVert ? "Baffles Frontais Duplos [2× A2×B]" : (isTriFrontEmbedded ? (isSplitTriFront ? "Baffles Octogonais Duplos [2× 4×45°]" : "Baffle Octogonal [4×45°]") : (isSlotFrontReduced ? "Painel Frontal Reduzido [Baffle A×C4]" : (isPlanar ? (isPlanarSealedMode ? "Baffle Planar Selado [A×B]" : (planarGeom.style === 'triangle' ? "Baffle Octogonal Planar [4×45°]" : "Baffle Planar Recuado [A×C4]")) : "Painel Frontal [FRENTE / Baffle]"))), qty: frontQty, w: frontW, h: frontH, t, bev: ((isPlanar && !isPlanarSealedMode && planarGeom.style === 'triangle') || (isTriFrontEmbedded && triCount >= 4)) ? 45.0 : 0.0, area: (frontQty * frontW * frontH) / 1e6, note: frontNote },
        { kind: 'mdf', orient: 'TRÁS', name: "Painel Traseiro [TRÁS]", qty: 1, w: F_ext, h: rearH, t, bev: bev, area: (F_ext * rearH) / 1e6, note: isTrap ? "Inclinado com chanfro superior/inferior" : `Corte reto 90° (F × ${isFullExternalFront ? 'E' : 'B'} = ${F_ext.toFixed(0)} × ${rearH.toFixed(0)} mm)` },
        { kind: 'mdf', orient: 'LADO ESQ/DIR', name: isPlanar ? "Laterais Embutidas Planar [B×(CG+t)]" : ((isSlotFrontReduced || isTriFrontEmbedded) ? "Laterais Embutidas Flush [B×(C+t)]" : (isBpSlot ? "Laterais BP Duto Topo [B/BM×C]" : "Laterais Embutidas [ESQ + DIR]")), qty: 2, w: (isBpSlot && (isBp6Parallel || !isBpDualSlot)) ? (B + t) : B, h: Math.max(depthForShellTop, depthForShellBot) + ((isPlanar || isSlotFrontReduced || isTriFrontEmbedded) ? t : 0), t, bev: bev, area: (isBpSlot && !isBp6Parallel && !isBpDualSlot) ? ((B + (B + t)) * (0.5 * (depthForShellTop + depthForShellBot)) / 1e6) : (2.0 * (((isBpSlot && (isBp6Parallel || !isBpDualSlot)) ? (B + t) : B) * (0.5 * (depthForShellTop + depthForShellBot) + ((isPlanar || isSlotFrontReduced || isTriFrontEmbedded) ? t : 0))) / 1e6), ...((isBpSlot && !isBp6Parallel && !isBpDualSlot) ? { asymmetricCut: [{ name: 'Lateral Esquerda BP [B×C]', qty: 1, w: B, h: Math.max(depthForShellTop, depthForShellBot), t, bev, note: `Lateral esquerda padrão (B=${B.toFixed(0)} × C=${C_top.toFixed(0)}/${D_bot.toFixed(0)} mm)` }, { name: 'Lateral Direita BP Estendida [BM×C]', qty: 1, w: B + t, h: Math.max(depthForShellTop, depthForShellBot), t, bev, note: `Lateral direita estendida BM=B+t=${(B + t).toFixed(0)} mm para apoio do duto topo` }] } : {}), note: isPlanar ? `Profundidade média CG+t=${(0.5*(planarGeom.CG + planarGeom.DG) + t).toFixed(1)} mm (rente à boca planar${isTrap ? ` · C_top=${depthForShellTop.toFixed(0)} / D_bot=${depthForShellBot.toFixed(0)} mm` : ''})` : ((isSlotFrontReduced || isTriFrontEmbedded) ? `Avançam até a face frontal (C+t=${(0.5*(C_top + D_bot) + t).toFixed(1)} mm${isTrap ? ` · C_top=${C_top.toFixed(0)} / D_bot=${D_bot.toFixed(0)} mm` : ''}) fechando as quinas para baffle embutido/recuado` : (isBpSlot ? (isBp6Parallel ? `2× Laterais estendidas BM=B+t=${(B+t).toFixed(0)} mm (prof. C=${C_top.toFixed(0)}/${D_bot.toFixed(0)} mm)` : (!isBpDualSlot ? `1× Esq. B=${B.toFixed(0)} mm + 1× Dir. estendida BM=B+t=${(B+t).toFixed(0)} mm (prof. C=${C_top.toFixed(0)}/${D_bot.toFixed(0)} mm)` : `Embutidas B=${B.toFixed(0)} × C=${C_top.toFixed(0)}/${D_bot.toFixed(0)} mm`)) : `Embutidas entre tampo/base e frente/trás (B=${B.toFixed(0)} × C_top=${C_top.toFixed(0)}/D_bot=${D_bot.toFixed(0)} mm)`)) }
      ];

  // Em Planar Horn (apenas modo ventilado): adiciona peças exclusivas da boca (Divisória A4×R no Quadrado ou 4×/8× Paredes Triangulares V×Z no Triângulo)
  if (isPlanar && planarGeom && !isPlanarSealedMode) {
    if (planarGeom.style === 'square') {
      const pDivQty = hasCenterDiv ? 2 : 1;
      const pDivW = hasCenterDiv ? planarSubW : A;
      pieces.push({
        kind: 'divider', orient: 'PLANAR_DIV', name: hasCenterDiv ? "Divisória Boca Planar [2× A4×R]" : "Divisória Boca Planar [A4×R]",
        qty: pDivQty, w: pDivW, h: planarGeom.recuoG, t, bev: 0.0,
        area: (pDivQty * pDivW * planarGeom.recuoG) / 1e6,
        note: `Guia ${planarGeom.slotPos === 'top' ? 'superior (topo)' : 'inferior (base)'} do baffle (A4=${pDivW.toFixed(0)} × R=${planarGeom.recuoG} mm)`
      });
      if (planarGeom.lBend && planarGeom.lBend.active) {
        pieces.push({
          kind: 'divider', orient: 'PLANAR_DIV_R1', name: hasCenterDiv ? "Dobra Duto Planar em L [2× A4×R1]" : "Dobra Duto Planar em L [A4×R1]",
          qty: pDivQty, w: pDivW, h: planarGeom.lBend.l2Mm, t, bev: 0.0,
          area: (pDivQty * pDivW * planarGeom.lBend.l2Mm) / 1e6,
          note: `Dobra 90° em L (A4=${pDivW.toFixed(0)} × R1=${planarGeom.lBend.l2Mm} mm · folga ${planarGeom.lBend.clearBackMm} mm)`
        });
      }
    } else if (planarGeom.style === 'triangle') {
      const chQty = hasCenterDiv ? 8 : 4;
      pieces.push({
        kind: 'divider', orient: 'PLANAR_TRI', name: "Parede Triangular Chanfrada [V×Z]",
        qty: chQty, w: planarGeom.recuoG, h: planarGeom.Z, t, bev: 45.0,
        area: (chQty * planarGeom.recuoG * planarGeom.Z) / 1e6,
        note: `${chQty}× paredes em 45° na boca octogonal (V=${planarGeom.recuoG} × Z=${planarGeom.Z} mm · lado S=${planarGeom.S} mm · CG=${planarGeom.CG} mm)`
      });
    }
  }

  // Divisória Central (2 SUBS em Selada / Dutada Independente / Planar)
  if (hasCenterDiv) {
    const divFlush = isPlanar || (isSlotFrontReduced && slotOrient === 'horizontal') || isTriFrontEmbedded;
    const divDepthMean = (isPlanar ? 0.5 * (planarGeom.CG + planarGeom.DG) : 0.5 * (C_top + D_bot)) + (divFlush ? t : 0);
    const divDepthBlank = (isPlanar ? Math.max(planarGeom.CG, planarGeom.DG) : Math.max(C_top, D_bot)) + (divFlush ? t : 0);
    const divTop = isPlanar ? (planarGeom.CG + t) : (C_top + (divFlush ? t : 0));
    const divBot = isPlanar ? (planarGeom.DG + t) : (D_bot + (divFlush ? t : 0));
    pieces.push({
      kind: 'divider', orient: 'CENTER_DIV', name: "Divisória Central [2 Subs · B×C]",
      qty: 1, w: B, h: divDepthBlank, t, bev: bev,
      area: (B * divDepthMean) / 1e6,
      note: `Separa as 2 câmaras independentes dos subwoofers (espessura ${t} mm${isTrap ? ` · C_top=${divTop.toFixed(0)} / D_bot=${divBot.toFixed(0)} mm` : ''})`
    });
  }

  // Em BP4 / BP6: adiciona Divisória(s) Interna(s) do(s) Falante(s)
  if (isBp && bpChambers) {
    const bpDivMean = 0.5 * (C_top + D_bot);
    const bpDivBlank = Math.max(C_top, D_bot);
    const bpTrapTxt = isTrap ? ` · C_top=${C_top.toFixed(0)} / D_bot=${D_bot.toFixed(0)} mm` : '';
    if (bpChambers.dualDiv) {
      pieces.push({
        kind: 'divider', orient: 'DIVISÓRIA_1', name: "Divisória Interna Esq. [BP 2 Subs]",
        qty: 1, w: B, h: bpDivBlank, t, bev: bev,
        area: (B * bpDivMean) / 1e6,
        note: `Separa Câmara Traseira Esq. (${bpChambers.A_rear_side.toFixed(0)} mm) e Frontal Central (${bpChambers.A_front.toFixed(0)} mm) — Driver #1${bpTrapTxt}`
      });
      pieces.push({
        kind: 'divider', orient: 'DIVISÓRIA_2', name: "Divisória Interna Dir. [BP 2 Subs]",
        qty: 1, w: B, h: bpDivBlank, t, bev: bev,
        area: (B * bpDivMean) / 1e6,
        note: `Separa Câmara Frontal Central (${bpChambers.A_front.toFixed(0)} mm) e Traseira Dir. (${bpChambers.A_rear_side.toFixed(0)} mm) — Driver #2${bpTrapTxt}`
      });
    } else {
      pieces.push({
        kind: 'divider', orient: 'DIVISÓRIA', name: "Divisória Interna do Falante [BP]",
        qty: 1, w: B, h: bpDivBlank, t, bev: bev,
        area: (B * bpDivMean) / 1e6,
        note: `Separa Câmara Traseira A=${bpChambers.A_rear.toFixed(0)} mm (VR) e Frontal G=${bpChambers.A_front.toFixed(0)} mm (VF) — furar driver aqui${bpTrapTxt}`
      });
    }
  }

  // Sarrafos de travamento como peças reais de BOM (6 eixos individuais ou legado)
  if (!isFreeAir) {
    if (finalBraces.length > 0) {
      finalBraces.forEach(br => {
        const netAreaMm2 = Math.max(50.0 * br.lenMm, br.wMm * br.lenMm - (br.holesAreaMm2 || 0));
        pieces.push({
          kind: 'batten', orient: `TRAVA_${br.code}`,
          name: `${br.label} (MDF ${t}mm)`, qty: 1, w: br.wMm, h: br.lenMm, t, bev: br.isWindow ? bev : 0.0,
          area: netAreaMm2 / 1e6,
          braceInfo: { code: br.code, isWindow: !!br.isWindow, holesCount: br.holesCount || 0, holeDiaMm: br.holeDiaMm || 0, holesAreaMm2: br.holesAreaMm2 || 0 },
          note: br.isWindow
            ? `Painel matriz ${br.wMm.toFixed(0)} × ${br.lenMm.toFixed(0)} × ${t} mm com ${br.holesCount}× furos Ø ${br.holeDiaMm} mm`
            : `Travamento eixo ${br.code}: 50 × ${br.lenMm.toFixed(0)} × ${t} mm`
        });
      });
    } else if (battens > 0) {
      pieces.push({
        kind: 'batten', orient: 'INTERNO',
        name: `Sarrafo de Travamento (MDF ${t}mm)`, qty: battens, w: 50.0, h: B, t, bev: 0.0,
        area: (battens * 50.0 * B) / 1e6,
        note: `Colar verticalmente nas paredes internas (50 × ${B.toFixed(0)} × ${t} mm)`
      });
    }

    // Módulo 10 — Grade Modular DIV (cols × rows) com encaixe meia-madeira
    if (matrixCols > 1 || matrixRows > 1) {
      const mDepth = 0.5 * (C_top + D_bot);
      if (matrixCols > 1) {
        pieces.push({
          kind: 'divider', orient: 'MATRIX_V',
          name: `Divisória Vertical Matriz [${matrixCols}×${matrixRows}]`,
          qty: matrixCols - 1, w: B, h: mDepth, t, bev: bev,
          area: ((matrixCols - 1) * B * mDepth) / 1e6,
          note: `${matrixCols - 1}× divisórias verticais com rasgo meia-madeira (largura ${t} mm × prof. ${(mDepth / 2).toFixed(0)} mm)`
        });
      }
      if (matrixRows > 1) {
        pieces.push({
          kind: 'divider', orient: 'MATRIX_H',
          name: `Divisória Horizontal Matriz [${matrixCols}×${matrixRows}]`,
          qty: matrixRows - 1, w: A, h: mDepth, t, bev: 0.0,
          area: ((matrixRows - 1) * A * mDepth) / 1e6,
          note: `${matrixRows - 1}× prateleiras horizontais com rasgo meia-madeira complementar`
        });
      }
    }
    if (hasWheelArch) {
      pieces.push({
        kind: 'divider', orient: 'WHEEL_ARCH',
        name: `Fechamento Interno Cx. de Rodas [2× K=${wheelK}×H=${wheelH}]`,
        qty: 2, w: wheelK, h: wheelH, t, bev: 0.0,
        area: (2.0 * (wheelK * wheelH + wheelJ * wheelH + 2.0 * wheelK * wheelJ)) / 1e6,
        note: `Recorte simétrico de caixas de roda na caçamba (K=${wheelK} × H=${wheelH} × J=${wheelJ} mm)`
      });
    }
    if (hasProtectBar) {
      pieces.push({
        kind: 'divider', orient: 'PROTECT_BAR',
        name: `Barra Estrutural de Proteção [50×E×${t}]`,
        qty: 1, w: 50.0, h: E_ext, t, bev: 0.0,
        area: (50.0 * E_ext) / 1e6,
        note: `Barra frontal de proteção/reforço para caçamba/paredão (50 × ${E_ext.toFixed(0)} × ${t} mm)`
      });
    }
  }

  // Dutos como peça real de BOM (com Lv cortado canônico unificado em mm inteiros)
  const lvMmCanon = (isVented && portGeom)
    ? Math.round(Math.max(0, portGeom.LvCm * 10.0))
    : (isPlanarVented && planarGeom ? planarGeom.Lv_vent_mm : 0);
  const lvCmCanon = +(lvMmCanon / 10.0).toFixed(1);
  const portBom = [];
  if (isPlanarVented && planarGeom && planarGeom.Lv_vent_mm > 0) {
    if (planarGeom.ventTopology === 'round') {
      const odMmPl = Math.round(ductDia * 25.4 + 2.0 * ductThick);
      const pLinePl = {
        kind: 'port', orient: 'DUTO', name: `Tubo PVC/ABS Planar Ø ${ductDia}″`,
        qty: numDucts, w: odMmPl, h: planarGeom.Lv_vent_mm, t: ductThick, bev: 0.0, area: 0.0,
        note: `Ø int ${(ductDia * 25.4).toFixed(0)} mm × Lv = ${planarGeom.Lv_vent_mm} mm (${(planarGeom.Lv_vent_mm / 10).toFixed(1)} cm) — no baffle recuado`
      };
      pieces.push(pLinePl);
      portBom.push(pLinePl);
    } else {
      portBom.push({
        kind: 'planar_vent',
        name: planarGeom.ventTopology === 'corner4'
          ? 'Ventilação Traseira Planar (4× cantos 45°)'
          : (planarGeom.slotPos === 'top' ? 'Ventilação Traseira Planar (Régua Superior)' : 'Ventilação Traseira Planar (Fenda Inferior)'),
        qty: planarGeom.ventTopology === 'corner4' ? 4 : 1,
        Lv_mm: planarGeom.Lv_vent_mm,
        Sp_cm2: planarGeom.Svent_cm2,
        Vduto_L: planarGeom.Vduto_vent_L
      });
    }
  }
  if (isVented && portGeom) {
    const lvMm = lvMmCanon;
    const lvCmStr = lvCmCanon.toFixed(1);
    if (portGeom.isTri) {
      const hypMm = portGeom.hypCm * 10.0;
      const isFullTrap = (boxType === 'bass-reflex' && triCount === 4);
      const triTotalQty = hasCenterDiv ? (triCount * 2) : triCount;
      const pLine = {
        kind: 'port', orient: 'DUTO', name: isFullTrap ? `Paredes Duto Full Trap (${triTotalQty}× Triângulos ${triA}×${triB} cm${hasCenterDiv ? ' · 4/câm.' : ''})` : `Parede Duto Triângulo (${triA}×${triB} cm)`,
        qty: triTotalQty, w: hypMm, h: lvMm, t, bev: 45.0, area: (triTotalQty * hypMm * lvMm) / 1e6,
        note: `MDF ${t}mm em 45° nos cantos — comprimento cortado Lv = ${lvMm} mm (${lvCmStr} cm)`
      };
      pieces.push(pLine);
      portBom.push(pLine);
    } else if (portGeom.isSlot) {
      if (isBpSlot) {
        const bpVfQty = isBpDualSlot ? 2 : 1;
        const lvVfEff = Math.min(B, lvMm);
        const cVfBase = isTrap ? +(C_top + (D_bot - C_top) * (lvVfEff / Math.max(1, B))).toFixed(1) : C_top;
        const vfBev = isTrap ? bev : 0.0;
        const vfArea = (bpVfQty * 0.5 * (C_top + cVfBase) * lvMm) / 1e6;
        const vfTrapNote = isTrap ? ` · Trapézio C_topo=${C_top.toFixed(1)} / C_base=${cVfBase.toFixed(1)} mm · chanfro ${vfBev.toFixed(1)}°` : '';
        const pLine = {
          kind: 'port', orient: 'DUTO_BP_TOP', name: isBpDualSlot ? `Parede Duto Quadrado Central VF [2× C×RF]` : `Parede Duto Quadrado Topo VF [C×RF]`,
          qty: bpVfQty, w: cVfBase, h: lvMm, t: slotWallThick, bev: vfBev, area: vfArea,
          note: `MDF ${slotWallThick}mm — desce do tampo F2 na câmara VF (prof. C × altura RF = ${lvMm} mm)${vfTrapNote}`
        };
        pieces.push(pLine);
        portBom.push(pLine);
      } else if (isSharedSlotVert) {
        const portRoutingEffSV = (boxType === 'bass-reflex') ? portRoutingRaw : 'straight';
        const depthSV = (portRoutingEffSV === 'l_bend' && portOffsetMm < 0)
          ? Math.max(40, Math.min(C_top, D_bot) + portOffsetMm)
          : Math.min(C_top, D_bot);
        const rpSV = computePortRoutingPlan({
          portRouting: portRoutingEffSV, portType, slotOrient: 'vertical', A, B,
          C_min: depthSV, t,
          lvMm: Math.max(0, lvMm - portOffsetMm), slotHmm: slotH * 10.0, slotWallThick, numDucts: 1, hasCenterDiv: false
        });
        if (portRoutingEffSV === 'l_bend' && rpSV.l2Mm >= 10) {
          const l1Cut = Math.round(rpSV.l1Mm), l2Cut = Math.round(rpSV.l2Mm);
          const pL1 = { kind: 'port', orient: 'DUTO_UNICO_V', name: `Parede Duto Único Vertical em T — Trecho 1 [2× B×L1]`, qty: 2, w: B, h: l1Cut, t: slotWallThick, bev: 0.0, area: (2.0 * B * l1Cut) / 1e6, note: `2× MDF ${slotWallThick}mm paralelas no centro — Trecho 1: L1 = ${l1Cut} mm (canal constante = ${Math.round(rpSV.clearBackMm)} mm)` };
          const pL2 = { kind: 'port', orient: 'DUTO_L2', name: `Parede Duto Único Vertical em T — Trecho 2 [2× B×L2]`, qty: 2, w: B, h: l2Cut, t: slotWallThick, bev: isTrap ? bev : 0.0, area: (2.0 * B * l2Cut) / 1e6, note: `2× MDF ${slotWallThick}mm dobra 90° simétrica no fundo: L2 = ${l2Cut} mm (Lv = ${lvMm} mm)` };
          pieces.push(pL1, pL2);
          portBom.push(pL1, pL2);
        } else {
          const pLine = {
            kind: 'port', orient: 'DUTO_UNICO_V', name: `Parede Duto Único Vertical [2× B×R]`,
            qty: 2, w: B, h: lvMm, t: slotWallThick, bev: 0.0, area: (2.0 * B * lvMm) / 1e6,
            note: `2× MDF ${slotWallThick}mm paralelas no centro (abertura A3=${(slotH * 10).toFixed(0)} mm × Lv=${lvMm} mm)`
          };
          pieces.push(pLine);
          portBom.push(pLine);
        }
      } else if (isDualVertSlot) {
        const portRoutingEff2V = (boxType === 'bass-reflex') ? portRoutingRaw : 'straight';
        const depth2V = (portRoutingEff2V === 'l_bend' && portOffsetMm < 0)
          ? Math.max(40, Math.min(C_top, D_bot) + portOffsetMm)
          : Math.min(C_top, D_bot);
        const rp2V = computePortRoutingPlan({
          portRouting: portRoutingEff2V, portType, slotOrient: 'vertical', A, B,
          C_min: depth2V, t,
          lvMm: Math.max(0, lvMm - portOffsetMm), slotHmm: slotH * 10.0, slotWallThick, numDucts: 2, hasCenterDiv: true
        });
        if (portRoutingEff2V === 'l_bend' && rp2V.l2Mm >= 10) {
          const l1Cut = Math.round(rp2V.l1Mm), l2Cut = Math.round(rp2V.l2Mm);
          const pL1 = { kind: 'port', orient: 'DUTO_DUAL_V', name: `Parede Duto Régua Vertical em L — Trecho 1 [2× B×L1]`, qty: 2, w: B, h: l1Cut, t: slotWallThick, bev: 0.0, area: (2.0 * B * l1Cut) / 1e6, note: `2× MDF ${slotWallThick}mm simétricas — Trecho 1: L1 = ${l1Cut} mm (canal constante = ${Math.round(rp2V.clearBackMm)} mm)` };
          const pL2 = { kind: 'port', orient: 'DUTO_L2', name: `Parede Duto Régua Vertical em L — Trecho 2 [2× B×L2]`, qty: 2, w: B, h: l2Cut, t: slotWallThick, bev: isTrap ? bev : 0.0, area: (2.0 * B * l2Cut) / 1e6, note: `2× MDF ${slotWallThick}mm simétricas — dobra 90° fundo: L2 = ${l2Cut} mm (Lv = ${lvMm} mm)${isTrap ? ` · Paralelo à traseira (${bev.toFixed(1)}°) · área constante Sp` : ''}` };
          pieces.push(pL1, pL2);
          portBom.push(pL1, pL2);
        } else {
          const pLine = {
            kind: 'port', orient: 'DUTO_DUAL_V', name: `Parede Duto Régua Vertical Simétrico [2× B×R]`,
            qty: 2, w: B, h: lvMm, t: slotWallThick, bev: 0.0, area: (2.0 * B * lvMm) / 1e6,
            note: `2× MDF ${slotWallThick}mm simétricas (esq. + dir.) — altura BD=${B.toFixed(0)} mm × Lv=${lvMm} mm`
          };
          pieces.push(pLine);
          portBom.push(pLine);
        }
      } else if (hasCenterDiv && slotOrient === 'horizontal') {
        const a4Mm = Math.max(50.0, (A - t) / 2.0);
        const portRoutingEff2H = (boxType === 'bass-reflex') ? portRoutingRaw : 'straight';
        const depth2HBase = (slotOrient === 'horizontal' && D_bot > C_top + 0.5) ? D_bot : Math.min(C_top, D_bot);
        const depth2H = (portRoutingEff2H === 'l_bend' && portOffsetMm < 0) ? Math.max(40, depth2HBase + portOffsetMm) : depth2HBase;
        const rp2H = computePortRoutingPlan({
          portRouting: portRoutingEff2H, portType, slotOrient, A, B, C_min: depth2H, t,
          lvMm: Math.max(0, lvMm - portOffsetMm), slotHmm: slotH * 10.0, slotWallThick, numDucts: 2, hasCenterDiv: true
        });
        if (portRoutingEff2H === 'l_bend' && rp2H.l2Mm >= 10) {
          const l1Cut = Math.round(rp2H.l1Mm), l2Cut = Math.round(rp2H.l2Mm);
          const pL1 = { kind: 'port', orient: 'DUTO', name: `Divisória Duto Régua em L — Trecho 1 [2× A4×L1]`, qty: 2, w: a4Mm, h: l1Cut, t: slotWallThick, bev: 0.0, area: (2.0 * a4Mm * l1Cut) / 1e6, note: `2× MDF ${slotWallThick}mm — Trecho 1: L1 = ${l1Cut} mm (canal constante = ${Math.round(rp2H.clearBackMm)} mm)` };
          const pL2 = { kind: 'port', orient: 'DUTO_L2', name: `Divisória Duto Régua em L — Trecho 2 [2× A4×L2]`, qty: 2, w: a4Mm, h: l2Cut, t: slotWallThick, bev: isTrap ? bev : 0.0, area: (2.0 * a4Mm * l2Cut) / 1e6, note: `2× MDF ${slotWallThick}mm — dobra 90° fundo: L2 = ${l2Cut} mm (Lv = ${lvMm} mm)${isTrap ? ` · Paralelo à traseira (${bev.toFixed(1)}°) · área constante Sp` : ''}` };
          pieces.push(pL1, pL2); portBom.push(pL1, pL2);
        } else {
          const pLine = { kind: 'port', orient: 'DUTO', name: `Divisória Duto Régua [2× A4×R] (Horiz.)`, qty: 2, w: a4Mm, h: lvMm, t: slotWallThick, bev: 0.0, area: (2.0 * a4Mm * lvMm) / 1e6, note: `2× MDF ${slotWallThick}mm (uma por câmara) — largura A4=${a4Mm.toFixed(0)} mm × Lv=${lvMm} mm (${lvCmStr} cm)` };
          pieces.push(pLine); portBom.push(pLine);
        }
      } else {
        const portRoutingEff = (boxType === 'bass-reflex') ? portRoutingRaw : 'straight';
        const isSideSlot = (portRoutingEff === 'side_firing');
        const a4Mm = isSideSlot
          ? ((slotOrient === 'horizontal') ? Math.min(C_top, D_bot) : B)
          : ((portType === 'slot_wall')
              ? ((slotOrient === 'horizontal') ? A : B)
              : ((slotOrient === 'horizontal') ? Math.min(A, slotW * 10.0) : Math.min(B, slotW * 10.0)));
        const depthSlotBase = (slotOrient === 'horizontal' && D_bot > C_top + 0.5)
          ? D_bot : Math.min(C_top, D_bot);
        const depthSlotBom = (portRoutingEff === 'l_bend' && portOffsetMm < 0)
          ? Math.max(40, depthSlotBase + portOffsetMm) : depthSlotBase;
        const rpSlot = computePortRoutingPlan({
          portRouting: portRoutingEff, portType, slotOrient, A, B, C_min: depthSlotBom, t,
          lvMm: Math.max(0, lvMm - portOffsetMm), slotHmm: slotH * 10.0, slotWallThick, numDucts: 1
        });
        if (portRoutingEff === 'l_bend' && rpSlot.l2Mm >= 10) {
          const l1Cut = Math.round(rpSlot.l1Mm);
          const l2Cut = Math.round(rpSlot.l2Mm);
          const pLine1 = {
            kind: 'port', orient: 'DUTO', name: `Divisória Duto Régua em L — Trecho 1 [A4×L1] (${slotOrient === 'horizontal' ? 'Horiz.' : 'Vert.'})`,
            qty: 1, w: a4Mm, h: l1Cut, t: slotWallThick, bev: 0.0, area: (a4Mm * l1Cut) / 1e6,
            note: `MDF ${slotWallThick}mm — parte do baffle p/ trás: L1 = ${l1Cut} mm (canal traseiro constante = ${Math.round(rpSlot.clearBackMm)} mm)`
          };
          const pLine2 = {
            kind: 'port', orient: 'DUTO_L2', name: `Divisória Duto Régua em L — Trecho 2 (90° Fundo) [A4×L2]`,
            qty: 1, w: a4Mm, h: l2Cut, t: slotWallThick, bev: isTrap ? bev : 0.0, area: (a4Mm * l2Cut) / 1e6,
            note: `MDF ${slotWallThick}mm — dobra 90° paralelo ao fundo: L2 = ${l2Cut} mm (Total linha de centro Lv = ${lvMm} mm)${isTrap ? ` · Paralelo à traseira (${bev.toFixed(1)}°) · área constante Sp` : ''}`
          };
          pieces.push(pLine1, pLine2);
          portBom.push(pLine1, pLine2);
        } else {
          const pLine = {
            kind: 'port', orient: 'DUTO', name: (isSideSlot ? 'Divisória Duto Régua Lateral' : 'Divisória Duto Régua [A4×R]') + ` (${slotOrient === 'horizontal' ? 'Horiz.' : 'Vert.'})`,
            qty: 1, w: a4Mm, h: lvMm, t: slotWallThick, bev: 0.0, area: (a4Mm * lvMm) / 1e6,
            note: isSideSlot
              ? `MDF ${slotWallThick}mm — Lateral (Eixo A): largura A4=${a4Mm.toFixed(0)} mm × Lv = ${lvMm} mm (${lvCmStr} cm)`
              : `MDF ${slotWallThick}mm — largura A4=${a4Mm.toFixed(0)} mm × comprimento R = Lv = ${lvMm} mm (${lvCmStr} cm)`
          };
          pieces.push(pLine);
          portBom.push(pLine);
        }
      }
    } else {
      const idMm = ductDia * 25.4;
      const odMm = idMm + 2.0 * ductThick;
      const portRoutingEff = (boxType === 'bass-reflex') ? portRoutingRaw : 'straight';
      const rpCyl = computePortRoutingPlan({
        portRouting: portRoutingEff, portType, slotOrient, A, B, C_min: Math.min(C_top, D_bot), t,
        lvMm: Math.max(0, lvMm - portOffsetMm), odMm, numDucts
      });
      const cylNote = (portRoutingEff === 'l_bend' && rpCyl.l2Mm >= 10)
        ? `Montagem em L (90°): ${numDucts}× [Trecho 1: ${Math.round(rpCyl.l1Mm)} mm + Joelho 90° (${Math.round(rpCyl.bendArcMm)} mm) + Trecho 2: ${Math.round(rpCyl.l2Mm)} mm] · Lv = ${lvMm} mm`
        : (portRoutingEff === 'side_firing'
          ? `Lateral (Eixo A): cortar ${numDucts}× tubo(s) com Lv = ${lvMm} mm (${lvCmStr} cm)`
          : `Cortar ${numDucts}× tubo(s) com comprimento exato Lv = ${lvMm} mm (${lvCmStr} cm)`);
      const pLine = {
        kind: 'port', orient: 'DUTO', name: (isBp ? `Tubo Frontal VF Ø ${ductDia}"` : `Tubo PVC/ABS Ø ${ductDia}"`) + ` (Int ${idMm.toFixed(1)} / Ext ${odMm.toFixed(1)} mm)`,
        qty: numDucts, w: odMm, h: lvMm, t: ductThick, bev: 0.0, area: 0.0,
        note: cylNote
      };
      pieces.push(pLine);
      portBom.push(pLine);
    }
    // Em BP6 Paralela, adiciona o duto da câmara traseira (VR) como peça independente
    if (isBp6Parallel && lvRearMmCanon > 0) {
      const lvRCmStr = (lvRearMmCanon / 10.0).toFixed(1);
      if (isBpSlot) {
        const bpVrQty = isBpDualSlot ? 2 : 1;
        const lvVrEff = Math.min(B, lvRearMmCanon);
        const cVrBase = isTrap ? +(C_top + (D_bot - C_top) * (lvVrEff / Math.max(1, B))).toFixed(1) : C_top;
        const vrBev = isTrap ? bev : 0.0;
        const vrArea = (bpVrQty * 0.5 * (C_top + cVrBase) * lvRearMmCanon) / 1e6;
        const vrTrapNote = isTrap ? ` · Trapézio C_topo=${C_top.toFixed(1)} / C_base=${cVrBase.toFixed(1)} mm · chanfro ${vrBev.toFixed(1)}°` : '';
        const pRear = {
          kind: 'port', orient: 'DUTO_BP_TOP_VR',
          name: isBpDualSlot ? `Parede Duto Quadrado Topo VR [2× C×R]` : `Parede Duto Quadrado Topo VR [C×R]`,
          qty: bpVrQty, w: cVrBase, h: lvRearMmCanon, t: slotWallThick, bev: vrBev, area: vrArea,
          note: `MDF ${slotWallThick}mm — desce do tampo F2 na câmara VR (${fbVr.toFixed(1)} Hz · altura R=${lvRearMmCanon} mm)${vrTrapNote}`
        };
        pieces.push(pRear);
        portBom.push(pRear);
      } else {
        const idMm = ductDiaVr * 25.4;
        const odMm = idMm + 2.0 * ductThickVr;
        const pRear = {
          kind: 'port', orient: 'DUTO VR',
          name: `Tubo Câmara Traseira VR Ø ${ductDiaVr}" (Int ${idMm.toFixed(1)} / Ext ${odMm.toFixed(1)} mm)`,
          qty: numDuctsVr, w: odMm, h: lvRearMmCanon, t: ductThickVr, bev: 0.0, area: 0.0,
          note: `Câmara traseira VR (${fbVr.toFixed(1)} Hz) — cortar ${numDuctsVr}× tubo(s) Lv_rear = ${lvRearMmCanon} mm (${lvRCmStr} cm)`
        };
        pieces.push(pRear);
        portBom.push(pRear);
      }
    }
  }

  const totalArea = pieces.reduce((acc, p) => acc + p.area, 0.0);
  const woodWeightKg = totalArea * (t / 1000.0) * 750.0;
  const sheetArea = 2.75 * 1.83; // Chapa MDF padrão 2750x1830 mm (5.0325 m²)
  const sheetPrice = parseFloat(document.getElementById('wlSheetPrice')?.value) || 260;
  const sheetsNeeded = Math.max(0.25, (totalArea * 1.12) / sheetArea);
  const estCost = sheetsNeeded * sheetPrice;

  // Pisos mínimos dinâmicos & Validação Geométrica P0
  const drvSel = document.getElementById('driverPreset');
  const drvKey = drvSel ? drvSel.value : '';
  const driverName = activeDbDriverName
    || (PRESETS[drvKey] && PRESETS[drvKey].name)
    || (DB_DRIVERS_MAP[drvKey] && (DB_DRIVERS_MAP[drvKey].name || `${DB_DRIVERS_MAP[drvKey].brand || ''} ${DB_DRIVERS_MAP[drvKey].model || ''}`.trim()))
    || (drvSel && drvSel.selectedIndex >= 0 && drvSel.options[drvSel.selectedIndex] ? drvSel.options[drvSel.selectedIndex].text : 'Driver Atual');
  const tsDiaVal = parseFloat(document.getElementById('tsDia')?.value) || 12;
  const sdVal = parseFloat(document.getElementById('tsSd')?.value) || 500;
  lastWoodlockFloors = computeWoodlockFloors({
    driverName, tsDia: tsDiaVal, Sd_cm2: sdVal, nDrivers, boxType, planarStyle, t,
    VbrutoExact, bpVR: VbpRear + Vsub + VdutoRear, bpVF: Vb + Vduto,
    portType, numDucts, ductDia, ductThick, numDuctsVr, ductDiaVr, ductThickVr, slotW, slotH, slotWallThick, slotOrient, portLayout, triCount, triA, triB
  });
  const wlAEl = document.getElementById('wlWidthA');
  const wlBEl = document.getElementById('wlHeightB');
  if (wlAEl) wlAEl.min = lastWoodlockFloors.minA;
  if (wlBEl) wlBEl.min = lastWoodlockFloors.minB;
  const minALbl = document.getElementById('wlMinALabel');
  const minBLbl = document.getElementById('wlMinBLabel');
  if (minALbl) minALbl.textContent = `(mín. ${lastWoodlockFloors.minA} mm)`;
  if (minBLbl) minBLbl.textContent = `(mín. ${lastWoodlockFloors.minB} mm)`;

  const meta = (currentCurves && currentCurves.meta) || {};
  const activeEnv = getAnalysisEnv();
  const simConstraints = currentCurves ? evaluatePhysicalConstraints(currentCurves, chartOpts.fMin, chartOpts.fMax) : [];
  const portRouting = (boxType === 'bass-reflex') ? portRoutingRaw : 'straight';
  const isSlotPlan = (portType === 'slot' || portType === 'slot_wall');
  const depthPlanBase = (!isBp && portRouting !== 'side_firing' && isSlotPlan && slotOrient === 'horizontal' && D_bot > C_top + 0.5)
    ? D_bot : Math.min(C_top, D_bot);
  const depthPlan = (portRouting === 'l_bend' && portOffsetMm < 0)
    ? Math.max(40, depthPlanBase + portOffsetMm) : depthPlanBase;
  const portRoutePlan = computePortRoutingPlan({
    portRouting, portType, slotOrient, A, B, C_min: depthPlan, t,
    lvMm: Math.max(0, Math.round(lvCmCanon * 10) - portOffsetMm), slotHmm: slotH * 10.0, slotWallThick,
    odMm: ductDia * 25.4 + 2.0 * ductThick, numDucts, hasCenterDiv
  });
  const validation = validateBuildGeometry({
    driverName, tsDia: tsDiaVal, Sd_cm2: sdVal, nDrivers, boxType, portOffsetMm, portRouting,
    A, B, C_top, D_bot, t, F_ext, E_ext, portGeom, planarGeom,
    portType, numDucts, ductDia, ductThick, numDuctsVr, ductDiaVr, ductThickVr, slotW, slotH, slotWallThick, slotOrient, portLayout,
    bpChambers, triCount, triA, triB, matrixCols, matrixRows,
    LvCm: (isPlanarVented && planarGeom && planarGeom.ventTopology === 'round') ? (planarGeom.Lv_vent_mm / 10.0) : lvCmCanon,
    simConstraints,
    airVel: Number.isFinite(meta.airVel) ? meta.airVel : undefined,
    velWarn: Number.isFinite(meta.velWarn) ? meta.velWarn : (portGeom ? portGeom.velWarn : undefined),
    velLimit: Number.isFinite(meta.velLimit) ? meta.velLimit : (portGeom ? portGeom.velLimit : undefined),
    c: Number.isFinite(meta.c) ? meta.c : undefined,
    tempC: Number.isFinite(meta.tempC) ? meta.tempC : undefined
  });

  // Congela snapshot de construção (bassforge-buildpack/v1)
  const appVerSnap = (typeof BF_APP_VERSION === 'string' && BF_APP_VERSION) ? BF_APP_VERSION : 'dev';
  const buildIdSnap = (typeof BF_BUILD_ID === 'string' && BF_BUILD_ID) ? BF_BUILD_ID : 'dev';
  const contractStageSnap = (typeof BF_CONTRACT_STAGE === 'string' && BF_CONTRACT_STAGE) ? BF_CONTRACT_STAGE : 'dev';
  if (typeof markProjectStageFresh === 'function') markProjectStageFresh('cad');
  lastBuildPack = {
    schema: 'bassforge-buildpack/v1',
    appVersion: appVerSnap,
    buildId: buildIdSnap,
    contractStage: contractStageSnap,
    generator: `BassForge SUITE v${appVerSnap}`,
    generatedAt: new Date().toISOString(),
    projectStateRev: (typeof getProjectStateSnapshot === 'function') ? getProjectStateSnapshot() : null,
    driver: {
      name: driverName,
      driverKey: (typeof activeDriverMeta !== 'undefined' && activeDriverMeta) ? activeDriverMeta.driverKey : null,
      origin: (typeof activeDriverMeta !== 'undefined' && activeDriverMeta) ? activeDriverMeta.origin : 'datasheet',
      driverProvenanceClass: (typeof activeDriverMeta !== 'undefined' && activeDriverMeta) ? activeDriverMeta.driverProvenanceClass : 'DRV-A',
      driverSpecValidity: (typeof activeDriverMeta !== 'undefined' && activeDriverMeta) ? activeDriverMeta.driverSpecValidity : 'VALID',
      reference_id: (typeof activeDriverMeta !== 'undefined' && activeDriverMeta) ? activeDriverMeta.reference_id : '',
      nDrivers,
      dia_in: tsDiaVal,
      Fs: parseFloat(document.getElementById('tsFs')?.value) || 0,
      Qes: parseFloat(document.getElementById('tsQes')?.value) || 0,
      Qms: parseFloat(document.getElementById('tsQms')?.value) || 0,
      Vas: parseFloat(document.getElementById('tsVas')?.value) || 0,
      Re: parseFloat(document.getElementById('tsRe')?.value) || 0,
      Sd: sdVal,
      Xmax: parseFloat(document.getElementById('tsXmax')?.value) || 0,
      Pe: parseFloat(document.getElementById('tsPe')?.value) || 0,
      Vsub: parseFloat(document.getElementById('tsVsub')?.value) || 0
    },
    acoustics: {
      boxType, Vb, Vr: VbpRear, Fb: meta.Fb || Fb, F3: meta.F3 || 0, FH: meta.FH || 0,
      fc: meta.fc || 0, F100: meta.F100 || 0, hpfEnabled: isHpfEnabled, hpfHz: meta.hpfHz || 0,
      Vmatrix: +VmatrixExact.toFixed(3), VwheelArch: +wheelArchVolL.toFixed(3),
      deltaT: Number.isFinite(meta.deltaT) ? meta.deltaT : 0,
      analysisEnv: activeEnv,
      mountMode,
      slotOrient,
      portLayout,
      portOffsetMm,
      portRouting,
      portRoutePlan,
      portGeom,
      hasCenterDiv,
      isSharedCenterPort,
      isDualVertSlot,
      isBpSlot,
      isFullTrap: !!(boxType === 'bass-reflex' && portGeom && portGeom.isTri && triCount === 4),
      bpChambers,
      planarGeom,
      activeBraces: finalBraces.map(b => b.code),
      vehicleFit: {
        matrixCols, matrixRows,
        wheelArch: hasWheelArch ? { K: wheelK, H: wheelH, J: wheelJ } : null,
        protectBar: hasProtectBar
      },
      band: [chartOpts.fMin || 5, chartOpts.fMax || 1000],
      lvMm: lvMmCanon,
      lvRearMm: lvRearMmCanon,
      LvCm: (isPlanarVented && planarGeom && planarGeom.ventTopology === 'round') ? (planarGeom.Lv_vent_mm / 10.0) : lvCmCanon,
      SpCm2: portGeom ? +(portGeom.Sp * 10000).toFixed(1) : (planarGeom ? planarGeom.Svent_cm2 : 0),
      Vsub: +Vsub.toFixed(2),
      Vduto: +(Vduto + VdutoRear).toFixed(2),
      Vguia: planarGeom ? planarGeom.Vguia_L : 0,
      Vbracing: +VbracingExact.toFixed(2),
      VtotSim: +(Vb + VbpRear + Vsub + Vduto + VdutoRear).toFixed(2),
      Vbruto: +VbrutoExact.toFixed(2),
      constraints: simConstraints
    },
    referencePowerMode: 'thevenin_re_1w',
    radiationSpace: '2pi_ground_plane',
    radiationModel: isFreeAir ? '2pi_infinite_baffle' : '2pi_ground_plane',
    FREE_AIR_ISOLATION: isFreeAir,
    dimensions: {
      shape, angle: isTrap ? angle : 0, rearH: +rearH.toFixed(1), t, A, B, C_top: +C_top.toFixed(1), D_bot: +D_bot.toFixed(1),
      CG: planarGeom ? planarGeom.CG : null,
      F_ext: +F_ext.toFixed(1), E_ext: +E_ext.toFixed(1),
      C_ext_top: +C_ext_top.toFixed(1), D_ext_bot: +D_ext_bot.toFixed(1),
      V_ext: +V_ext.toFixed(1), totalAreaM2: +totalArea.toFixed(3),
      sheetsEst: +sheetsNeeded.toFixed(2), weightKg: +woodWeightKg.toFixed(1)
    },
    pieces,
    portBom,
    baffleHoles: validation.holes,
    validation
  };
  lastBuildPack.geometry = buildPgsGeometryModel(lastBuildPack);

  // CAD-11 & CAD-12: Propaga falhas de chapa MDF (2750x1830) e PGS G04/G08 para o bloqueio P0
  const pgsModel = lastBuildPack.geometry;
  const nestingRes = pgsModel && pgsModel.manufacturing ? (pgsModel.manufacturing.sheetLayout || pgsModel.manufacturing.nesting) : null;
  if (nestingRes && Array.isArray(nestingRes.oversizedParts) && nestingRes.oversizedParts.length > 0) {
    const names = nestingRes.oversizedParts.map(p => `${p.name} (${p.w}×${p.h} mm)`).join(', ');
    validation.issues.push({
      level: 'critical',
      code: 'SHEET_OVERFLOW_P0',
      msg: `Peça(s) excedem a chapa MDF padrão (${nestingRes.sheetW}×${nestingRes.sheetH} mm): ${names}.`
    });
  }
  if (nestingRes && Array.isArray(nestingRes.invalidParts) && nestingRes.invalidParts.length > 0) {
    const names = nestingRes.invalidParts.map(p => `${p.name} (${p.w}×${p.h} mm)`).join(', ');
    validation.issues.push({
      level: 'critical',
      code: 'PART_DIM_INVALID_P0',
      msg: `Peça(s) com cota nula ou negativa (≤ 0 mm): ${names}.`
    });
  }
  const pgsChecks = (pgsModel && Array.isArray(pgsModel.validation)) ? pgsModel.validation : [];
  const g04Check = pgsChecks.find(c => c.code === 'G04');
  if (g04Check && !g04Check.pass) {
    validation.issues.push({
      level: 'critical',
      code: 'PGS_G04_VOLUME_DRIFT',
      msg: `Desvio volumétrico (> 0.35 L): ${g04Check.detail}.`
    });
  }
  const g08Check = pgsChecks.find(c => c.code === 'G08');
  const col3dList = (pgsModel && Array.isArray(pgsModel.collisions3d)) ? pgsModel.collisions3d : [];
  if (col3dList.length > 0) {
    col3dList.forEach(c3 => {
      if (!validation.issues.some(i => i.code === c3.code && i.msg === c3.msg)) {
        validation.issues.push({ level: c3.severity === 'warn' ? 'warn' : 'critical', code: c3.code, msg: c3.msg });
      }
    });
  } else if (g08Check && !g08Check.pass && !validation.issues.some(i => i.code === 'PORT_DEPTH_COLLISION' || i.code === 'BAFFLE_HOLE_COLLISION')) {
    validation.issues.push({
      level: 'critical',
      code: 'PGS_G08_3D_COLLISION',
      msg: `Colisão 3D detectada: ${g08Check.detail}.`
    });
  }
  const g09Check = pgsChecks.find(c => c.code === 'G09');
  if (g09Check && !g09Check.pass && !validation.issues.some(i => i.code === 'PORT_LV_NEGATIVE' || i.code === 'PORT_LV_SHORTER_THAN_WALL')) {
    validation.issues.push({
      level: 'critical',
      code: 'PGS_G09_PORT_INVALID',
      msg: `Duto / canal acústico reprovado no PGS (G09): ${g09Check.detail}.`
    });
  }
  // BF-ENGINEERING-WORKFLOW-01 §3 Estágio 7: propaga TODOS os demais checks críticos de G01–G12
  pgsChecks.forEach(ch => {
    if (!ch || ch.pass || ch.code === 'G04' || ch.code === 'G08' || ch.code === 'G09') return;
    if (ch.severity === 'warn') return;
    const pCode = `PGS_${ch.code}_CRITICAL`;
    if (!validation.issues.some(i => i.code === pCode)) {
      validation.issues.push({
        level: 'critical',
        code: pCode,
        msg: `Falha crítica PGS (${ch.code}): ${ch.detail || ch.label || 'violação geométrica'}.`
      });
    }
  });
  validation.criticalCount = validation.issues.filter(i => i.level === 'critical').length;
  validation.warnCount = validation.issues.filter(i => i.level === 'warn').length;
  validation.valid = (validation.criticalCount === 0);

  const summaryBox = document.getElementById('wlSummaryBox');
  if (summaryBox) {
    summaryBox.innerHTML = `
      <div><b>Balanço Volumétrico:</b> ${isFreeAir ? '<span style="color:var(--accent);font-weight:700;">Baffle Infinito (Vb → ∞ · Painel Único)</span>' : `Vb=${Vb.toFixed(1)}L${VbpRear > 0 ? ` + VR=${VbpRear.toFixed(1)}L` : ''} + Vsub=${Vsub.toFixed(1)}L + Vduto=${(Vduto + VdutoRear).toFixed(2)}L + Vtravas=${VbracingExact.toFixed(2)}L${VmatrixExact > 0.001 ? ` + Vmatriz=${VmatrixExact.toFixed(2)}L` : ''}${wheelArchVolL > 0.001 ? ` + Vroda=${wheelArchVolL.toFixed(2)}L` : ''} = <span style="color:var(--accent);font-weight:700;">${VbrutoExact.toFixed(2)} L Brutos</span>${planarGeom ? ` · V_guia=${planarGeom.Vguia_L.toFixed(1)} L (frontal)` : ''}`}</div>
      <div><b>Cotas Internas ${isFreeAir ? '[Painel A×B]' : '[A×B×C/D]'}:</b> A=${A.toFixed(0)} mm | B=${B.toFixed(0)} mm${isFreeAir ? '' : ` | C=${C_top.toFixed(1)} mm | D=${D_bot.toFixed(1)} mm`}${planarGeom ? ` | <span style="color:var(--accent);">CG=${planarGeom.CG} mm (Boca G=${planarGeom.recuoG} mm)</span>` : ''}</div>
      <div><b>Cotas Externas [F×E]:</b> F=${F_ext.toFixed(0)} mm | E=${E_ext.toFixed(0)} mm | Vol. Externo=${V_ext.toFixed(1)} L</div>
      <div><b>Modo Fundamental Painel (f₁₁):</b> s/ travas=${f11_unbraced.toFixed(0)} Hz → <span style="color:var(--success);font-weight:700;">c/ travas=${f11_braced.toFixed(0)} Hz</span> <span style="color:var(--text-dim);font-size:10.5px;">(estimativa heurística a_eff)</span></div>
      <div><b>Chapa MDF &amp; Orçamento:</b> Área=${totalArea.toFixed(3)} m² (${sheetsNeeded.toFixed(2)} chapa 2750×1830) | Peso=<b>${woodWeightKg.toFixed(1)} kg</b> | Custo Est.: <span style="color:var(--warning);font-weight:700;">R$ ${estCost.toFixed(2)}</span></div>
    `;
  }
  const kpiVtotEl = document.getElementById('kpiVtotVal');
  if (kpiVtotEl && !isFreeAir && Number.isFinite(VbrutoExact)) {
    kpiVtotEl.textContent = `${VbrutoExact.toFixed(2)} L`;
  }

  const plTelBox = document.getElementById('planarTelemetryBox');
  if (plTelBox) {
    if (isPlanar && planarGeom) {
      const modeLbl = planarGeom.rearMode === 'sealed'
        ? '<span style="color:#a78bfa;font-weight:700;">Planar Selada + Guia λ/4</span>'
        : '<span style="color:#14b8a6;font-weight:700;">Planar Bass-Reflex (Ventilada + Guia G)</span>';
      const mouthDimTxt = planarGeom.style === 'triangle'
        ? `Z_leg=${planarGeom.Z_leg} mm (${planarGeom.isAutoZLeg ? 'Auto' : 'Manual'}) · S=${planarGeom.S} mm`
        : `C4=${planarGeom.C4} mm (${planarGeom.isAutoC4 ? 'Auto' : 'Manual'})`;
      const ventTxt = planarGeom.rearMode === 'sealed'
        ? 'Câmara traseira selada (sem dutos traseiros · Lv_vent = 0 mm)'
        : `Fb=${Fb.toFixed(1)} Hz · Lv_vent=${planarGeom.Lv_vent_mm} mm · S_vent=${planarGeom.Svent_cm2} cm² · V_air=${planarGeom.V_air_vent_L.toFixed(2)} L + V_mad=${planarGeom.V_wood_vent_L.toFixed(2)} L = V_disp=${planarGeom.V_displacement_vent_L.toFixed(2)} L`;
      plTelBox.style.display = 'block';
      plTelBox.innerHTML =
        `<div><b>Submodo Planar:</b> ${modeLbl} | <b>Guia Frontal G:</b> ${planarGeom.recuoG} mm (${planarGeom.isAutoG ? 'Auto' : 'Manual'}) | ${mouthDimTxt}</div>` +
        `<div><b>Seção Guia St:</b> ${(planarGeom.St_m2 * 10000).toFixed(0)} cm² | <b>d_End Beranek:</b> ${planarGeom.dEnd_mm} mm | <b>L_eff:</b> ${planarGeom.Leff_mm} mm | <b>V_guia:</b> ${planarGeom.Vguia_L.toFixed(1)} L</div>` +
        `<div><b>f_λ/4 geométrica (c/4L_eff):</b> <span style="color:var(--accent);">${planarGeom.fQuarterWaveGeo.toFixed(1)} Hz</span> &nbsp;|&nbsp; <b>Pico real acoplado (solver TMM):</b> <span style="color:var(--success);font-weight:700;">${planarGeom.fPeakCoupled.toFixed(1)} Hz (+${planarGeom.peakCoupledDb.toFixed(2)} dB)</span></div>` +
        `<div><b>Ventilação Traseira (independente de G):</b> ${ventTxt}</div>` +
        `<div style="color:var(--warning);"><b>Perdas do guia:</b> perda empírica de calibração (Q_t = ${planarGeom.style === 'triangle' ? 24 : 20}, Q_p = 60) — sem fonte primária; banda de sensibilidade em <i>docs/PLANAR-SENSITIVITY.md</i></div>`;
    } else {
      plTelBox.style.display = 'none';
      plTelBox.textContent = '';
    }
  }

  // Renderiza painel do Validador Geométrico + trava botões de exportação se houver erro crítico
  const valBox = document.getElementById('wlValidationBox');
  // Ocultação contextual de controles irrelevantes para a topologia ativa (mantendo todos os IDs no DOM)
  const toggleFieldGroup = (elId, show) => {
    const el = document.getElementById(elId);
    const grp = el && el.closest ? el.closest('.prop-row, .form-group') : null;
    if (grp) grp.style.display = show ? '' : 'none';
  };
  toggleFieldGroup('wlPlanarStyle', isPlanar && planarRearMode !== 'sealed');
  toggleFieldGroup('wlPlanarSlotPos', isPlanar && planarStyle === 'square' && planarRearMode !== 'sealed');
  toggleFieldGroup('wlPlanarRearMode', isPlanar);
  toggleFieldGroup('wlPlanarRecuoG', isPlanar);
  toggleFieldGroup('wlPlanarC4', isPlanar && planarStyle === 'square' && planarRearMode !== 'sealed');
  toggleFieldGroup('wlPlanarZLeg', isPlanar && planarStyle === 'triangle' && planarRearMode !== 'sealed');
  toggleFieldGroup('planarTargetPeakHz', isPlanar);
  toggleFieldGroup('wlAngle', shape === 'trapezoidal');
  toggleFieldGroup('wlSlotOrient', isSlotType && !isPlanar && !isFreeAir);
  toggleFieldGroup('wlPortLayout', nDrivers >= 2 && (boxType === 'bass-reflex' || boxType === 'sealed'));
  toggleFieldGroup('wlPortRouting', boxType === 'bass-reflex');
  toggleFieldGroup('wlPortOffset', (isVented || isPlanarVented) && !isFreeAir);
  toggleFieldGroup('wlShape', !isFreeAir);
  toggleFieldGroup('wlMountMode', !isFreeAir);
  toggleFieldGroup('wlBattens', !isFreeAir);
  toggleFieldGroup('wlWheelCut', !isFreeAir);
  const grpBrace = document.getElementById('grpWlBracing');
  if (grpBrace) grpBrace.style.display = isFreeAir ? 'none' : '';
  const trunkCard = document.getElementById('wlTrunkCard');
  if (trunkCard) trunkCard.style.display = isFreeAir ? 'none' : '';
  const wheelArchChecked = Boolean(document.getElementById('wlWheelArch')?.checked);
  const wheelDimsRow = document.getElementById('wlWheelDimsRow');
  if (wheelDimsRow) wheelDimsRow.style.display = wheelArchChecked ? '' : 'none';
  if (valBox) {
    const hdrColor = validation.valid ? (validation.warnCount > 0 ? 'var(--warning)' : 'var(--success)') : 'var(--danger)';
    const hdrText = validation.valid
      ? (validation.warnCount > 0 ? `Viável com ${validation.warnCount} aviso(s)` : 'Geometria validada para corte e furação')
      : `Exportação bloqueada (${validation.criticalCount} erro(s) crítico(s))`;
    valBox.style.borderColor = hdrColor;
    const hasDepthErr = validation.issues.some(i => i.code === 'PORT_DEPTH_COLLISION');
    let quickFixHtml = '';
    if (hasDepthErr && boxType === 'bass-reflex') {
      const smartSug = computeSmartPortSuggestion(lastBuildPack);
      const isRoundNow = (portType === 'round' || portType === 'flared');
      const btns = [];
      if (portRouting !== 'l_bend') {
        btns.push(`<button type="button" class="chart-pill-btn" style="border-color:var(--accent); color:var(--accent);" onclick="applyPortFix('l_bend')">Dobrar em "L" (90°)</button>`);
      }
      if (isRoundNow) {
        btns.push(`<button type="button" class="chart-pill-btn" style="border-color:var(--accent); color:var(--accent);" onclick="applyPortFix('slot_l_bend')">Converter p/ Régua em "L"</button>`);
      }
      if (portRouting !== 'side_firing' && A > Math.min(C_top, D_bot) + 15) {
        btns.push(`<button type="button" class="chart-pill-btn" onclick="applyPortFix('side_firing')">Duto na Lateral (Eixo A)</button>`);
      }
      if (smartSug) {
        btns.push(`<button type="button" class="chart-pill-btn" style="border-color:var(--success); color:var(--success);" onclick="applyPortFix('reduce_area')">${escapeHtmlStr(smartSug.label)}</button>`);
      }
      btns.push(`<button type="button" class="chart-pill-btn" onclick="applyPortFix('stretch_depth')">Alongar Profundidade C</button>`);
      quickFixHtml = `<div style="margin-top:8px; padding-top:7px; border-top:1px dashed rgba(248,113,113,0.35);">` +
        `<div style="font-size:10px; font-weight:600; color:var(--text-main); margin-bottom:5px; text-transform:uppercase; letter-spacing:0.4px;">Correções sugeridas:</div>` +
        `<div style="display:flex; flex-wrap:wrap; gap:5px;">${btns.join('')}</div></div>`;
    }
    valBox.innerHTML =
      `<div style="font-weight:600; color:${hdrColor}; margin-bottom:4px;">${hdrText}</div>` +
      validation.issues.map(it => {
        const ic = it.level === 'critical' ? '[CRÍTICO]' : (it.level === 'warn' ? '[AVISO]' : '[INFO]');
        const cl = it.level === 'critical' ? '#fca5a5' : (it.level === 'warn' ? '#fde68a' : 'var(--text-muted)');
        return `<div style="color:${cl}; margin-top:2px;"><b>${ic}</b> ${escapeHtmlStr(it.msg)}</div>`;
      }).join('') + quickFixHtml;
  }
  const btnExpHtml = document.getElementById('btnExportBuildPack');
  const btnExpJson = document.getElementById('btnExportBuildJson');
  const btnExpDxf = document.getElementById('btnExportBuildDxf');
  const btnExpDxf3d = document.getElementById('btnExportBuildDxf3d');
  const btnExpObj = document.getElementById('btnExportBuildObj');
  const btnExpFc = document.getElementById('btnExportBuildFreeCad');
  if (btnExpHtml) {
    btnExpHtml.disabled = !validation.valid;
    btnExpHtml.style.opacity = validation.valid ? '1' : '0.45';
    btnExpHtml.title = validation.valid ? 'Exportar arquivo de obra HTML imprimível' : 'Bloqueado por erro geométrico crítico.';
  }
  if (btnExpJson) {
    btnExpJson.disabled = !validation.valid;
    btnExpJson.style.opacity = validation.valid ? '1' : '0.45';
  }
  if (btnExpDxf) {
    btnExpDxf.disabled = !validation.valid;
    btnExpDxf.style.opacity = validation.valid ? '1' : '0.45';
    btnExpDxf.title = validation.valid ? 'Exportar desenho técnico 2D DXF R12 em milímetros (1:1) para CAD/CNC' : 'Bloqueado por erro geométrico crítico.';
  }
  if (btnExpDxf3d) {
    btnExpDxf3d.disabled = !validation.valid;
    btnExpDxf3d.style.opacity = validation.valid ? '1' : '0.45';
    btnExpDxf3d.title = validation.valid ? 'Exportar modelo 3D wireframe/3DFACE (.dxf) para CAD' : 'Bloqueado por erro geométrico crítico.';
  }
  if (btnExpObj) {
    btnExpObj.disabled = !validation.valid;
    btnExpObj.style.opacity = validation.valid ? '1' : '0.45';
    btnExpObj.title = validation.valid ? 'Exportar modelo 3D sólido (.obj em mm) para SketchUp, Blender, FreeCAD ou Visualizador 3D' : 'Bloqueado por erro geométrico crítico.';
  }
  if (btnExpFc) {
    btnExpFc.disabled = !validation.valid;
    btnExpFc.style.opacity = validation.valid ? '1' : '0.45';
    btnExpFc.title = validation.valid ? 'Exportar macro autocontida (.FCMacro) para construção 3D B-Rep no FreeCAD 1.1' : 'Bloqueado por erro geométrico crítico.';
  }
  const btnPrintA4 = document.getElementById('btnPrintDossierA4');
  if (btnPrintA4) {
    btnPrintA4.disabled = !validation.valid;
    btnPrintA4.style.opacity = validation.valid ? '1' : '0.45';
    btnPrintA4.title = validation.valid ? 'Imprimir / Salvar Dossiê Técnico A4 em PDF' : 'Bloqueado por erro geométrico crítico.';
  }
  const menuExpHtml = document.getElementById('menuExportBuildPackHtml');
  if (menuExpHtml) {
    menuExpHtml.disabled = !validation.valid;
    menuExpHtml.style.opacity = validation.valid ? '1' : '0.45';
    menuExpHtml.title = validation.valid ? 'Exportar Pacote de Obra (HTML)' : 'Bloqueado por erro geométrico crítico.';
  }
  const menuPrintA4 = document.getElementById('menuPrintBuildPackA4');
  if (menuPrintA4) {
    menuPrintA4.disabled = !validation.valid;
    menuPrintA4.style.opacity = validation.valid ? '1' : '0.45';
    menuPrintA4.title = validation.valid ? 'Imprimir / Salvar Dossiê A4 (PDF)' : 'Bloqueado por erro geométrico crítico.';
  }

  // Verificador de Alojamento no Veículo
  const trunkEl = document.getElementById('wlTrunkResult');
  if (trunkEl) {
    const tW = parseFloat(document.getElementById('wlTrunkW')?.value) || 950;
    const tH = parseFloat(document.getElementById('wlTrunkH')?.value) || 500;
    const tD = parseFloat(document.getElementById('wlTrunkD')?.value) || 520;
    const wCut = parseFloat(document.getElementById('wlWheelCut')?.value) || 0;
    const maxExtD = Math.max(C_ext_top, D_ext_bot);
    const trunkAvailL = Math.max(0, ((tW * tH * tD) / 1e6) - wCut);
    const fitsDims = (F_ext <= tW && E_ext <= tH && maxExtD <= tD);
    const fitsVol = (V_ext <= trunkAvailL);
    const ok = fitsDims && fitsVol;
    trunkEl.innerHTML =
      `<div><b>Caixa Externa:</b> ${F_ext.toFixed(0)} × ${E_ext.toFixed(0)} × ${maxExtD.toFixed(0)} mm (${V_ext.toFixed(1)} L)</div>` +
      `<div><b>Espaço Livre:</b> ${tW} × ${tH} × ${tD} mm − ${wCut}L = <b>${trunkAvailL.toFixed(1)} L</b></div>` +
      `<div style="margin-top:4px; color:${ok ? 'var(--success)' : 'var(--danger)'}; font-weight:700;">` +
      (ok ? `✓ Compatível (folga de ${(trunkAvailL - V_ext).toFixed(1)} L)` : `⚠ Excede o compartimento: ajuste A/B ou Vb (${!fitsDims ? 'excede cota externa' : 'excede volume'})`) + `</div>`;
  }
  updateReverseVolume();

  const tbody = document.getElementById('cutSheetTableBody');
  if (tbody) {
    const bomRows = pieces.flatMap(bfExpandPartCuts);
    tbody.innerHTML = bomRows.map(p => `
      <tr>
        <td style="font-weight:600; color:${p.kind === 'port' ? '#fb923c' : (p.kind === 'batten' ? '#a78bfa' : '#fff')};">${escapeHtmlStr(p.name)}</td>
        <td>${p.qty}x</td>
        <td style="color:var(--accent); font-weight:700;">${p.w.toFixed(1)} mm</td>
        <td style="color:var(--accent); font-weight:700;">${p.h.toFixed(1)} mm</td>
        <td>${p.bev.toFixed(1)}°</td>
        <td>${p.area > 0 ? p.area.toFixed(3) + ' m²' : '—'}</td>
        <td style="color:var(--text-muted);">${escapeHtmlStr(p.note)}</td>
      </tr>
    `).join('');
  }

  // Tabela de Furação do Baffle
  const originNote = document.getElementById('wlBaffleOriginNote');
  if (originNote) {
    originNote.textContent = `Painel Frontal externo F=${F_ext.toFixed(0)} × E=${E_ext.toFixed(0)} mm (MDF ${t} mm). Origem X=0 (borda esquerda) e Y=0 (borda inferior).`;
  }
  const hBody = document.getElementById('wlHolesTableBody');
  if (hBody) {
    hBody.innerHTML = validation.holes.map(h => {
      const dimTxt = h.shape === 'round'
        ? `Ø ${h.dia.toFixed(1)} mm`
        : (h.shape === 'slot' ? `${h.w.toFixed(0)} × ${h.h.toFixed(0)} mm` : `Triângulo ${h.triA.toFixed(0)} × ${h.triB.toFixed(0)} mm`);
      const flTxt = h.kind === 'driver'
        ? `Flange Ø ${h.flangeDia} mm (est.)`
        : (h.lvMm ? `Lv = ${h.lvMm.toFixed(0)} mm` : '—');
      const statusColor = h.collision ? 'var(--danger)' : 'var(--text-main)';
      return `
        <tr>
          <td style="font-weight:600; color:${statusColor};">${h.collision ? '✕ ' : ''}${escapeHtmlStr(h.label)}</td>
          <td>${h.kind === 'driver' ? 'Transdutor' : 'Duto'} (${h.shape})</td>
          <td style="color:var(--accent); font-weight:700;">${h.xExt.toFixed(1)} mm</td>
          <td style="color:var(--accent); font-weight:700;">${h.yExt.toFixed(1)} mm</td>
          <td style="font-weight:700;">${dimTxt}</td>
          <td style="color:#9ca3af;">${flTxt}</td>
        </tr>
      `;
    }).join('');
  }

  renderActiveWoodlockCanvas();
}

/**
 * Converte coordenadas globais de furo (xExt/yExt no envelope F×E) para coordenadas locais da peça cortada,
 * usando pack.geometry.parts como fonte única de verdade.
 */
function resolveCutPieceHoleLocal(pack, piece, h) {
  if (!pack || !piece || !h) return { inPiece: false, outside: true, x: 0, y: 0 };
  const orient = piece.orient;
  const pw = Number(piece.w) || 0;
  const ph = Number(piece.h) || 0;
  const parts = (pack.geometry && Array.isArray(pack.geometry.parts)) ? pack.geometry.parts : [];

  if (orient === 'DIVISÓRIA' || orient === 'DIVISÓRIA_1' || orient === 'DIVISÓRIA_2') {
    const dmDiv = pack.dimensions || {};
    const trapShift = Math.max(0, (Number(dmDiv.D_bot) || 0) - (Number(dmDiv.C_top) || 0));
    return { inPiece: true, outside: false, x: Number(h.yInt) || 0, y: (Number(h.xInt) || 0) + trapShift, drawW: h.h, drawH: h.w };
  }
  if (orient === 'LADO ESQ/DIR' || orient === 'LATERAL') {
    return { inPiece: true, outside: false, x: Number(h.yInt) || 0, y: Number(h.xInt) || 0, drawW: h.h, drawH: h.w };
  }

  const partId = orient === 'FRENTE' ? 'P_FRONT_BAFFLE' : (orient === 'CIMA' ? 'P_TOP' : null);
  const pgsPart = partId ? parts.find(pt => pt.id === partId) : null;

  if (orient === 'FRENTE') {
    const fX = pgsPart && Array.isArray(pgsPart.origin) ? (Number(pgsPart.origin[0]) || 0) : 0;
    const fY = pgsPart && Array.isArray(pgsPart.origin) ? (Number(pgsPart.origin[1]) || 0) : 0;
    const xExt = Number(h.xExt) || 0;
    const yExt = Number(h.yExt) || 0;
    if (pgsPart && pgsPart.frontSplit) {
      const { xLeft, xRight } = pgsPart.frontSplit;
      const inLeft = xExt >= xLeft - 0.5 && xExt <= xLeft + pw + 0.5;
      const inRight = xExt >= xRight - 0.5 && xExt <= xRight + pw + 0.5;
      if (!inLeft && !inRight) return { inPiece: false, outside: true, x: xExt - fX, y: yExt - fY };
      const xLoc = inLeft ? (xExt - xLeft) : (xExt - xRight);
      const yLoc = yExt - fY;
      const outside = (yLoc < -0.5 || yLoc > ph + 0.5);
      return { inPiece: !outside, outside, x: xLoc, y: yLoc, drawW: h.w, drawH: h.h, splitSide: inLeft ? 'left' : 'right' };
    }
    const x = xExt - fX;
    const y = yExt - fY;
    const outside = (x < -0.5 || x > pw + 0.5 || y < -0.5 || y > ph + 0.5);
    return { inPiece: !outside, outside, x, y, drawW: h.w, drawH: h.h };
  }

  if (orient === 'CIMA') {
    const topX = pgsPart && Array.isArray(pgsPart.origin) ? (Number(pgsPart.origin[0]) || 0) : 0;
    const xExt = Number.isFinite(h.xExt) ? Number(h.xExt) : (Number(h.xInt) || 0);
    const yLoc = (h.shape === 'slot') ? (ph * 0.5) : (Number.isFinite(h.yExt) ? Number(h.yExt) : (Number(h.yInt) || 0));
    if (pgsPart && pgsPart.topSplit) {
      const { xLeft, xRight } = pgsPart.topSplit;
      const inLeft = xExt >= xLeft - 0.5 && xExt <= xLeft + pw + 0.5;
      const inRight = xExt >= xRight - 0.5 && xExt <= xRight + pw + 0.5;
      if (!inLeft && !inRight) return { inPiece: false, outside: true, x: xExt - topX, y: yLoc };
      const xLoc = inLeft ? (xExt - xLeft) : (xExt - xRight);
      return { inPiece: true, outside: false, x: xLoc, y: yLoc, drawW: h.w, drawH: h.h, splitSide: inLeft ? 'left' : 'right' };
    }
    const x = xExt - topX;
    const outside = (x < -0.5 || x > pw + 0.5 || yLoc < -0.5 || yLoc > ph + 0.5);
    return { inPiece: !outside, outside, x, y: yLoc, drawW: h.w, drawH: h.h };
  }

  return { inPiece: false, outside: true, x: 0, y: 0 };
}

let wlViewMode = 'exploded';
let wlExplodeRatio = 0.0;
