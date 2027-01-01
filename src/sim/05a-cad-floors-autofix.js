// ============================================================================
// MOTOR WOODLOCK CAD + VALIDADOR GEOMÉTRICO P0 + AUTOFIX + PACOTE DE CONSTRUÇÃO
// ============================================================================
let lastBuildPack = null;
let lastWoodlockFloors = { minA: 150, minB: 150, diaIn: 12, flangeOD: 315, cutoutDia: 282 };

// Lote 3: inversa de Helmholtz do duto régua (mesma base numérica do reparo PORT_LV_NEGATIVE).
// Usada para resolver a área do duto em UMA passada (sem reduzir/reverter slotH em loop).
// A1 (WP-07/WP-12): c padrão vem da atmosfera do projeto (getProjectAtmosphere().c, m/s),
// nunca de literal fixo de velocidade do som; kEnd sempre de portEndCorrection().
function bfSlotHelmholtzCoefs(vbL, fbHz, kEnd, cCmPerS) {
  const cAtmo = getProjectAtmosphere().c;
  const c = (Number.isFinite(cCmPerS) && cCmPerS > 0) ? cCmPerS : cAtmo;
  const w = 2.0 * Math.PI * Math.max(1.0, fbHz);
  return {
    aCoef: (c * c) / (w * w * Math.max(0.001, vbL / 1000.0)),
    bCoef: kEnd * 2.0 / Math.sqrt(Math.PI)
  };
}
function bfSlotAreaForLv(vbL, fbHz, kEnd, lvM, cCmPerS) {
  const cf = bfSlotHelmholtzCoefs(vbL, fbHz, kEnd, cCmPerS);
  const u = (cf.bCoef + Math.sqrt(cf.bCoef * cf.bCoef + 4.0 * cf.aCoef * Math.max(0, lvM))) / (2.0 * cf.aCoef);
  return u * u * 10000.0; // cm²
}
function bfSlotLvCm(vbL, fbHz, kEnd, spCm2, cCmPerS) {
  const cf = bfSlotHelmholtzCoefs(vbL, fbHz, kEnd, cCmPerS);
  const spM2 = Math.max(1e-6, spCm2 / 10000.0);
  return (cf.aCoef * spM2 - cf.bCoef * Math.sqrt(spM2)) * 100.0;
}
// Lote 3: resolve o C4 AUTOMÁTICO da Planar Quadrada ventilada para uma fenda traseira fisicamente
// construível (Lv_vent <= min(0,35*C_câmara, 300 mm)). Só atua com C4 automático; C4 manual é intocável.
function bfResolvePlanarAutoC4(opts) {
  const A = Math.max(150, parseFloat(opts.A) || 550);
  const B = Math.max(150, parseFloat(opts.B) || 480);
  const t = Math.max(6, parseFloat(opts.t) || 18);
  const Fb = Math.max(10, parseFloat(opts.Fb) || 40);
  const Vb = Math.max(1, parseFloat(opts.Vb) || 50);
  const cVal = Number.isFinite(parseFloat(opts.c)) && parseFloat(opts.c) > 0 ? parseFloat(opts.c) : speedOfSound(20);
  const nDrivers = Math.max(1, parseInt(opts.nDrivers, 10) || 1);
  const tg0 = resolvePlanarTunnelGeometry({
    A, B, t, nDrivers, planarStyle: 'square', recuoGInput: opts.recuoGInput,
    c4Input: opts.c4Input, zLegInput: opts.zLegInput, planarRearMode: 'vented'
  });
  const pg0 = computePlanarRearVentGeometry({ planarTunnelGeom: tg0, A, B, t, nDrivers, Fb, Vb, c: cVal });
  const cEstMm = Math.max(60, (Vb * 1e6) / Math.max(1, A * B));
  const lvLimitMm = Math.min(0.35 * cEstMm, 300);
  // Só atua na patologia real (duto que consome o próprio volume da câmara ou fenda maior que a caixa):
  // nesse regime não existe ponto fixo de Helmholtz e o C4 automático canônico é inutilizável.
  const pg0LvMm = pg0.LvCm * 10;
  const catastrophic = (pg0.vDuto > Vb) || (pg0LvMm > 2 * cEstMm) || (pg0LvMm > lvLimitMm * 4);
  if (!catastrophic) return null; // fenda construível: C4 automático canônico preservado
  const spTargetCm2 = bfSlotAreaForLv(Vb, Fb, portEndCorrection('slot_wall'), lvLimitMm / 1000.0, cVal);
  const tsDia = parseFloat(opts.tsDia) || 12;
  const flangeOD = (typeof estimateDriverCutoutAndFlange === 'function')
    ? estimateDriverCutoutAndFlange(tsDia).flangeOD
    : Math.round(tsDia * 25.4 + 10);
  const c4Floor = flangeOD + 32;                       // flange + 2*edgeMargin (16 mm)
  const c4Max = Math.max(c4Floor, B - t - 20);         // mesmo teto de 03b
  const c4Req = B - t - ((spTargetCm2 * 100.0) / Math.max(1, A));
  const c4 = Math.round(Math.max(c4Floor, Math.min(c4Max, c4Req)));
  return { C4: c4, feasible: c4Req <= c4Max + 0.5, lvLimitMm, c4Floor, c4Max, lvDefaultMm: pg0LvMm };
}

function computeWoodlockFloors(opts) {
  const nDrivers = Math.max(1, parseInt(opts.nDrivers) || 1);
  const tsDia = parseFloat(opts.tsDia) || 12;
  const Sd_cm2 = parseFloat(opts.Sd_cm2) || 500;
  const driverName = String(opts.driverName || '');
  const boxType = opts.boxType || 'bass-reflex';
  const isVented = (boxType === 'bass-reflex' || boxType === 'bp4' || boxType === 'bp6');
  const portType = opts.portType || 'round';
  const isSlot = (portType === 'slot' || portType === 'slot_wall');
  const isTri = (portType === 'triangle');
  const numDucts = Math.max(1, parseInt(opts.numDucts) || 1);
  const ductHoleDia = (parseFloat(opts.ductDia) || 4.0) * 25.4 + 2.0 * (parseFloat(opts.ductThick) || 1.5);
  const numDuctsVr = Math.max(1, parseInt(opts.numDuctsVr) || 1);
  const ductHoleDiaVr = (parseFloat(opts.ductDiaVr) || parseFloat(opts.ductDia) || 4.0) * 25.4 + 2.0 * (parseFloat(opts.ductThickVr) || parseFloat(opts.ductThick) || 1.5);
  const slotWmm = (parseFloat(opts.slotW) || 35.0) * 10.0;
  const slotHmm = (parseFloat(opts.slotH) || 6.0) * 10.0;
  const slotWallThick = parseFloat(opts.slotWallThick) || 18.0;
  const slotOrient = opts.slotOrient || 'horizontal';
  const portLayout = opts.portLayout || 'standard';
  const planarStyle = opts.planarStyle || 'square';
  const t = parseFloat(opts.t) || 18.0;
  const isBp = (boxType === 'bp4' || boxType === 'bp6');
  const isBp6Parallel = (boxType === 'bp6');
  const isBpSlot = (isBp && isSlot);
  const isPlanar = (boxType === 'planar');
  const isPlanarRound = (isPlanar && planarStyle === 'round' && opts.planarRearMode !== 'sealed');
  const isFreeAir = (boxType === 'free-air');
  const isSharedCenterPort = (boxType === 'bass-reflex' && nDrivers === 2 && portLayout === 'center_shared' && (portType === 'round' || (isSlot && slotOrient === 'vertical')));
  const isSingleChamber2x = (nDrivers === 2 && portLayout === 'center_shared' && (boxType === 'sealed' || (boxType === 'bass-reflex' && (portType === 'round' || isSlot))));
  const isDualVertSlot = (boxType === 'bass-reflex' && nDrivers === 2 && !isSingleChamber2x && isSlot && slotOrient === 'vertical');
  const hasCenterDiv = (!isFreeAir && !isBp && nDrivers === 2 && !isSingleChamber2x);

  const pistonDiaCm = 2.0 * Math.sqrt(Math.max(1, Sd_cm2) / Math.PI);
  const diaRatio = pistonDiaCm / (tsDia * 2.54);
  const estDiaFromSd = Math.round(pistonDiaCm / (2.54 * 0.84));
  let effectiveDiaIn = tsDia;
  const sdConsistent = (diaRatio >= 0.65 && diaRatio <= 0.94);
  if (!sdConsistent) {
    effectiveDiaIn = Math.max(tsDia, estDiaFromSd);
    const nameMatch = driverName.match(/(?:^|[\s\-_])(6\.5|8|10|12|15|18|21)(?:"|″|\s*pol|\s*SUB|\s*W\d|\s*SWT)/i);
    if (nameMatch) {
      const nd = parseFloat(nameMatch[1]);
      if (Number.isFinite(nd) && Math.abs(nd - tsDia) >= 1.5) effectiveDiaIn = Math.max(effectiveDiaIn, nd);
    }
  }

  const drvGeom = estimateDriverCutoutAndFlange(effectiveDiaIn);
  const flangeOD = drvGeom.flangeOD;
  const cols = nDrivers <= 2 ? nDrivers : Math.ceil(nDrivers / 2);
  const rows = nDrivers <= 2 ? 1 : 2;
  const edgeMargin = 16;
  const minGap = 18;

  let minB = rows * flangeOD + (rows - 1) * minGap + 20;
  let minA = cols * flangeOD + (cols - 1) * minGap + 20 + (hasCenterDiv ? t + 2 * edgeMargin : 0);
  const isPlanarTri = (isPlanar && planarStyle === 'triangle' && opts.planarRearMode !== 'sealed');
  if ((isVented && isTri && !isBp) || isPlanarTri) {
    // Duto triângulo (Bass-Reflex / Planar): cada câmara é quadrada (bw = B) para o baffle formar um octógono regular
    minA = hasCenterDiv ? (2 * minB + t) : minB;
  }

  if ((isVented && !isTri && !isBp) || isPlanarRound) {
    if (isSharedCenterPort && !isPlanarRound) {
      if (isSlot) {
        minA = Math.max(minA, 2 * flangeOD + slotHmm + 2 * slotWallThick + 4 * edgeMargin);
        minB = Math.max(minB, flangeOD + 20);
      } else {
        minA = Math.max(minA, 2 * flangeOD + ductHoleDia + 2 * minGap + 2 * edgeMargin);
        minB = Math.max(minB, flangeOD + 20, ductHoleDia + 2 * edgeMargin);
      }
    } else if (isSlot && !isPlanarRound) {
      if (slotOrient === 'horizontal') {
        minA = Math.max(minA, cols * flangeOD + 20 + (hasCenterDiv ? t + 2 * edgeMargin : 0));
        minB = Math.max(minB, rows * flangeOD + slotHmm + slotWallThick + 2 * edgeMargin);
      } else {
        minA = Math.max(minA, cols * flangeOD + (isDualVertSlot ? 2 : 1) * (slotHmm + slotWallThick) + 2 * edgeMargin + minGap + (hasCenterDiv ? t + 2 * edgeMargin : 0));
        minB = Math.max(minB, Math.min(slotWmm, rows * flangeOD + 20));
      }
    } else if (nDrivers === 1) {
      minA = Math.max(minA, flangeOD + ductHoleDia + 2 * edgeMargin + minGap + 12);
      const minBPortStack = numDucts * ductHoleDia + (numDucts - 1) * minGap + 2 * edgeMargin;
      minB = Math.max(minB, minBPortStack);
    } else {
      minA = Math.max(minA, numDucts * ductHoleDia + (numDucts + 1) * edgeMargin + (hasCenterDiv ? t : 0));
      minB = Math.max(minB, rows * flangeOD + ductHoleDia + minGap + 2 * edgeMargin);
    }
  } else if (isBp) {
    // Em BP4/BP6, o baffle é a divisória interna B×C (driver na divisória, dutos no tampo)
    minB = Math.max(minB, rows * flangeOD + (rows - 1) * minGap + 20);
    const nDivBp = (nDrivers === 2) ? 2 : 1;
    const minRearW = Math.max(
      Math.round(0.36 * flangeOD + 20),
      isBp6Parallel
        ? (isBpSlot ? (slotHmm + slotWallThick + 2 * edgeMargin) : (ductHoleDiaVr + 2 * edgeMargin))
        : 90
    );
    const minFrontW = Math.max(
      85,
      isBpSlot ? (slotHmm + slotWallThick + 2 * edgeMargin) : (ductHoleDia + 2 * edgeMargin)
    );
    const bpVR = Math.max(1.0, parseFloat(opts.bpVR) || 50.0);
    const bpVF = Math.max(1.0, parseFloat(opts.bpVF) || 50.0);
    const fRear = bpVR / (bpVR + bpVF);
    const fFront = bpVF / (bpVR + bpVF);
    const minANetRear = (nDrivers === 2 ? 2 : 1) * minRearW / Math.max(0.18, fRear);
    const minANetFront = minFrontW / Math.max(0.18, fFront);
    let minABp = Math.max(280, minANetRear + nDivBp * t, minANetFront + nDivBp * t);
    // Garante que A não cresça tanto a ponto de reduzir C abaixo do flange do driver na divisória B×C
    const vBrutoBp = parseFloat(opts.VbrutoExact) || 0;
    if (vBrutoBp > 0) {
      const maxAForDivider = (vBrutoBp * 1e6) / Math.max(1, minB * (flangeOD + 15)) + nDivBp * t;
      if (Number.isFinite(maxAForDivider) && maxAForDivider >= 240) {
        minABp = Math.min(minABp, Math.floor(maxAForDivider));
      }
    }
    minA = Math.max(240, minABp);
  } else if (isPlanar && planarStyle === 'square') {
    // Em Planar Quadrada, o baffle útil tem altura C4 = B - min(110, 0.18*B) - t acima da divisória.
    // Lote 3: piso exige C4 >= flangeOD + 2*edgeMargin (margem de borda completa), não apenas o flange.
    // A fórmula espelha exatamente o auto-C4 de 03b (física congelada intocada) e só ELEVA o piso.
    const c4Floor = rows * flangeOD + 2 * edgeMargin + (rows - 1) * minGap;
    const bRegime018 = Math.ceil((c4Floor + t) / 0.82);   // C4 = 0.82*B - t  (B <= 611 mm)
    const bRegime110 = Math.ceil(c4Floor + t + 110);      // C4 = B - 110 - t  (B > 611 mm)
    const bForC4 = (bRegime018 <= 611) ? bRegime018 : bRegime110;
    const throatReserve = 110 + t;
    minB = Math.max(minB, rows * flangeOD + throatReserve + 20, bForC4);
  }

  return {
    minA: Math.ceil(Math.max(150, minA)),
    minB: Math.ceil(Math.max(150, minB)),
    diaIn: effectiveDiaIn,
    flangeOD,
    cutoutDia: drvGeom.cutoutDia
  };
}

function showWlAutofixBanner(msg, isGuard = false) {
  const el = document.getElementById('wlAutofixBanner');
  if (!el) return;
  if (!msg) { el.style.display = 'none'; el.innerHTML = ''; return; }
  el.style.display = 'block';
  el.style.borderColor = isGuard ? 'rgba(245,158,11,0.55)' : 'rgba(0,212,255,0.45)';
  el.style.background = isGuard ? 'rgba(245,158,11,0.12)' : 'rgba(0,212,255,0.10)';
  el.style.color = isGuard ? '#fde68a' : '#bae6fd';
  el.innerHTML = msg;
}

function autofixWoodlockGeometry(reason = '', opts = {}) {
  const elA = document.getElementById('wlWidthA');
  const elB = document.getElementById('wlHeightB');
  if (!elA || !elB) return { fixed: false, changes: [] };

  updateWoodlock();
  if (!lastBuildPack) return { fixed: false, changes: [] };

  let floors = lastWoodlockFloors;
  const changes = [];
  const rawA = parseFloat(elA.value);
  const rawB = parseFloat(elB.value);
  let A = (Number.isFinite(rawA) && rawA > 0) ? rawA : (lastBuildPack.dimensions?.A || floors.minA);
  let B = (Number.isFinite(rawB) && rawB > 0) ? rawB : (lastBuildPack.dimensions?.B || floors.minB);
  const origA = A, origB = B;

  // 0. Corrige tsDia se inconsistente com Sd / nome (sem alterar parâmetros acústicos)
  const tsDiaEl = document.getElementById('tsDia');
  if (tsDiaEl) {
    const curDia = parseFloat(tsDiaEl.value) || 12;
    if (Math.abs(curDia - floors.diaIn) >= 1.5) {
      tsDiaEl.value = floors.diaIn;
      changes.push(`Ø nominal ${curDia}″→${floors.diaIn}″`);
    }
  }

  // 0.5. Corrige PORT_LV_NEGATIVE (área do duto insuficiente para Lv > 0 em régua, triângulo ou cilíndrico)
  if (lastBuildPack && lastBuildPack.validation.issues.some(i => i.code === 'PORT_LV_NEGATIVE')) {
    const ac0 = lastBuildPack.acoustics || {};
    const pType = document.getElementById('portType')?.value || 'round';
    const isSlot0 = (pType === 'slot' || pType === 'slot_wall');
    const isTri0 = (pType === 'triangle');
    const boxType0 = document.getElementById('boxType')?.value || 'bass-reflex';
    const isBp0 = (boxType0 === 'bp4' || boxType0 === 'bp6');
    const kEnd0 = portEndCorrection(pType);
    const minAreaCm2For = (vbL, fbHz, targetLvM = 0.06) => bfSlotAreaForLv(vbL, fbHz, kEnd0, targetLvM);
    const vb0 = Math.max(1, parseFloat(document.getElementById('vbInput')?.value) || 50);
    const fb0 = Math.max(10, parseFloat(document.getElementById('fbInput')?.value) || 40);
    const vr0 = Math.max(1, parseFloat(document.getElementById('vrInput')?.value) || 50);
    const fbVr0 = Math.max(10, parseFloat(document.getElementById('fbVrInput')?.value) || 35);
    let needAreaCm2 = (ac0.lvMm <= 0) ? minAreaCm2For(vb0, fb0, 0.065) : 0;
    if (boxType0 === 'bp6' && ac0.lvRearMm <= 0) {
      needAreaCm2 = Math.max(needAreaCm2, minAreaCm2For(vr0, fbVr0, 0.065));
    }
    if (isSlot0 && needAreaCm2 > 0) {
      const swEl = document.getElementById('slotW');
      const shEl = document.getElementById('slotH');
      if (swEl && shEl) {
        let sw = Math.max(10, parseFloat(swEl.value) || 35);
        let sh = Math.max(2, parseFloat(shEl.value) || 6);
        const origSw = sw, origSh = sh;
        const slotOr0 = document.getElementById('wlSlotOrient')?.value || 'horizontal';
        const cAvailMm = Math.min(lastBuildPack?.dimensions?.C_top || 420, lastBuildPack?.dimensions?.D_bot || 420);
        const dimSpanMm = isBp0 ? cAvailMm : (slotOr0 === 'vertical' ? B : A);
        const maxSw = Math.max(20, Math.min(58, Math.floor(dimSpanMm / 10.0) - 2));
        const maxSh = isBp0 ? 18.0 : 20.0;
        let shTry = Math.ceil((needAreaCm2 / sw) * 2) / 2;
        if (shTry > 12.0 && sw < maxSw) {
          sw = Math.min(maxSw, Math.ceil((needAreaCm2 / 11.0) * 2) / 2);
          shTry = Math.ceil((needAreaCm2 / sw) * 2) / 2;
        }
        sh = Math.max(sh, Math.min(maxSh, shTry));
        if (sw > maxSw) sw = maxSw;
        // Lote 3: garante Lv > 0 de verdade (não apenas área laminar) e nunca deixa Sp abaixo do limiar
        const kEndLv0 = portEndCorrection(pType);
        const vb0Eff = (!isBp0 && lastBuildPack?.acoustics?.hasCenterDiv) ? (vb0 / 2.0) : vb0;
        const spMinLv0 = bfSlotAreaForLv(vb0Eff, fb0, kEndLv0, 0.065);
        if (sw * sh < spMinLv0) sh = Math.min(maxSh, Math.ceil((spMinLv0 / Math.max(1.0, sw)) * 2) / 2);
        if (bfSlotLvCm(vb0Eff, fb0, kEndLv0, sw * sh) <= 0) {
          sh = Math.min(maxSh, Math.ceil((spMinLv0 / Math.max(1.0, sw)) * 2) / 2);
        }
        swEl.value = sw.toFixed(1);
        shEl.value = sh.toFixed(1);
        if (sw !== origSw || sh !== origSh) {
          const lvFix = bfSlotLvCm(vb0Eff, fb0, kEndLv0, sw * sh);
          changes.push(`Régua ${origSw.toFixed(0)}×${origSh.toFixed(1)}→${sw.toFixed(0)}×${sh.toFixed(1)} cm (Lv ${lvFix.toFixed(1)} cm > 0)`);
          recalculate();
          updateWoodlock();
        } else if (bfSlotLvCm(vb0Eff, fb0, kEndLv0, sw * sh) <= 0) {
          changes.push(`Régua ${sw.toFixed(0)}×${sh.toFixed(1)} cm: sem Lv>0 possível (Sp mín ${spMinLv0.toFixed(1)} cm²) — aumente Vb ou use duto redondo`);
        }
      }
    } else if (isTri0 && needAreaCm2 > 0) {
      const nTri = Math.max(1, Math.min(4, parseInt(document.getElementById('triCount')?.value) || 4));
      const aEl = document.getElementById('triA');
      const bEl = document.getElementById('triB');
      if (aEl && bEl) {
        const leg = Math.ceil(Math.sqrt((2.0 * needAreaCm2) / nTri) * 2) / 2;
        aEl.value = leg.toFixed(1);
        bEl.value = leg.toFixed(1);
        changes.push(`Triângulo catetos→${leg.toFixed(1)} cm (Lv>0)`);
        recalculate();
        updateWoodlock();
      }
    } else if (!isSlot0 && !isTri0) {
      const nEl = document.getElementById('numDucts');
      const dEl = document.getElementById('ductDia');
      if (ac0.lvMm <= 0 && nEl && dEl) {
        for (const [tryN, tryD] of [[1, 6], [1, 8], [1, 10], [2, 6], [2, 8]]) {
          nEl.value = String(tryN);
          dEl.value = String(tryD);
          recalculate();
          updateWoodlock();
          if (lastBuildPack && lastBuildPack.acoustics && lastBuildPack.acoustics.lvMm >= 50) {
            changes.push(`Duto VF→${tryN}×${tryD}″ (Lv>0)`);
            break;
          }
        }
      }
      const nVrEl = document.getElementById('numDuctsVr');
      const dVrEl = document.getElementById('ductDiaVr');
      if (boxType0 === 'bp6' && lastBuildPack?.acoustics?.lvRearMm <= 0 && nVrEl && dVrEl) {
        for (const [tryN, tryD] of [[1, 5], [1, 6], [1, 8], [2, 6], [2, 8]]) {
          nVrEl.value = String(tryN);
          dVrEl.value = String(tryD);
          recalculate();
          updateWoodlock();
          if (lastBuildPack && lastBuildPack.acoustics && lastBuildPack.acoustics.lvRearMm >= 50) {
            changes.push(`Duto VR→${tryN}×${tryD}″ (Lv>0)`);
            break;
          }
        }
      }
    }
  }

  floors = lastWoodlockFloors;
  // 1. Sobe B (ou inicia no mínimo exato quando resetToMin=true ou duto triangular)
  const roundUp5 = v => Math.ceil(v / 5) * 5;
  const forceTriMin = ((document.getElementById('boxType')?.value || 'bass-reflex') === 'bass-reflex' && (document.getElementById('portType')?.value || '') === 'triangle' && opts.resetToMin !== false);
  if (opts.resetToMin || forceTriMin) {
    if (B !== floors.minB || !(rawB > 0)) {
      B = floors.minB;
      elB.value = B;
      changes.push(`B ${origB.toFixed(0)}→${B} mm (mín.)`);
    }
    if (A !== floors.minA || !(rawA > 0)) {
      A = floors.minA;
      elA.value = A;
      changes.push(`A ${origA.toFixed(0)}→${A} mm (mín.)`);
    }
  } else {
    if (B < floors.minB) {
      B = floors.minB;
      elB.value = B;
      changes.push(`B ${origB.toFixed(0)}→${B} mm`);
    }

    // 2. Sobe A até o piso de drivers + dutos + gaps
    if (A < floors.minA) {
      A = floors.minA;
      elA.value = A;
      changes.push(`A ${origA.toFixed(0)}→${A} mm`);
    }
  }

  // P0-1 (v1.0.1): Em Bass-Reflex com Duto Régua, se W > vão interno real (A ou B), sincroniza W ao vão interno
  const boxTypeS = document.getElementById('boxType')?.value || 'bass-reflex';
  const pTypeS = document.getElementById('portType')?.value || 'round';
  if (boxTypeS === 'bass-reflex' && (pTypeS === 'slot' || pTypeS === 'slot_wall')) {
    const swElS = document.getElementById('slotW');
    const shElS = document.getElementById('slotH');
    const nDrvS = Math.max(1, parseInt(document.getElementById('simNumDrivers')?.value) || 1);
    const orS = document.getElementById('wlSlotOrient')?.value || 'horizontal';
    const layS = document.getElementById('wlPortLayout')?.value || 'standard';
    const rtS = document.getElementById('wlPortRouting')?.value || 'straight';
    const isShS = (nDrvS === 2 && layS === 'center_shared' && rtS !== 'side_firing');
    const tS = parseFloat(document.getElementById('wlThickness')?.value) || 18.0;
    const spanS = (rtS === 'side_firing') ? (lastBuildPack?.dimensions?.C_top || A) : (orS === 'vertical' ? B : ((nDrvS === 2 && !isShS) ? Math.max(100, (A - tS) / 2.0) : A));
    const curSwMm = (parseFloat(swElS?.value) || 0) * 10.0;
    if (swElS && curSwMm > spanS + 0.5) {
      const targetSwCm = +(spanS / 10.0).toFixed(1);
      if (shElS) {
        const curArea = (parseFloat(swElS.value) || 35) * (parseFloat(shElS.value) || 6);
        shElS.value = Math.max(1.8, Math.min(18.0, Math.round((curArea / Math.max(1, targetSwCm)) * 2) / 2)).toFixed(1);
      }
      swElS.value = targetSwCm.toFixed(1);
      changes.push(`Duto régua W→${targetSwCm.toFixed(1)} cm (vão interno)`);
      recalculate();
    }
  }

  // 3. Revalida; em BP4/BP6 dutos descem do tampo ao longo de B (cresce B se PORT_DEPTH_COLLISION); em dutada frontal/divisória BP reduz A/B p/ crescer C
  updateWoodlock();
  if (lastBuildPack && (boxTypeS === 'bp4' || boxTypeS === 'bp6') && lastBuildPack.dimensions?.C_top > 620) {
    // Evita gabinete "corredor" (C > 620 mm) em BP4/BP6 ao escalar volume (ex.: 1x -> 2x): expande A proporcionalmente
    const vEstMm3 = A * B * lastBuildPack.dimensions.C_top;
    const cIdealBp = Math.max(420, (lastBuildPack.validation?.flangeOD || 280) + 120);
    const aIdeal = Math.min(1400, Math.max(floors.minA, roundUp5(vEstMm3 / Math.max(1, B * cIdealBp))));
    if (aIdeal > A + 10) {
      const prevA = A;
      A = aIdeal;
      elA.value = A;
      changes.push(`A ${prevA.toFixed(0)}→${A} mm (proporção C)`);
      updateWoodlock();
    }
  }
  if (lastBuildPack && !lastBuildPack.validation.valid) {
    const boxTypeP = String(document.getElementById('boxType')?.value || '').toLowerCase();
    const isBpActive = (boxTypeP === 'bp4' || boxTypeP === 'bp6');
    const hasPortDepthErr = () => lastBuildPack.validation.issues.some(i => i.code === 'PORT_DEPTH_COLLISION');
    const hasBpDivDepthErr = () => lastBuildPack.validation.issues.some(i => i.code === 'BP_DIVIDER_DEPTH_FIT');
    const acP0 = lastBuildPack.acoustics || {};
    let lvNeedBp = isBpActive ? Math.max(acP0.lvMm || 0, boxTypeP === 'bp6' ? (acP0.lvRearMm || 0) : 0) : 0;
    let minBForBpPort = isBpActive ? roundUp5(Math.max(floors.minB, lvNeedBp + 55)) : floors.minB;
    if (isBpActive && hasPortDepthErr()) {
      // Primeiro tenta manter B saudável reduzindo Ø do duto (ou slotH) se Lv estoura B atual
      const pTypeBp = document.getElementById('portType')?.value || 'round';
      if (pTypeBp === 'round' || pTypeBp === 'flared') {
        const shrinkChamberDuct = (dId, isRear) => {
          const dEl = document.getElementById(dId);
          if (!dEl) return;
          for (let step = 0; step < 5; step++) {
            const acNow = lastBuildPack?.acoustics || {};
            const lvCheck = isRear ? (acNow.lvRearMm || 0) : (acNow.lvMm || 0);
            if (lvCheck <= B - 55) break;
            const curD = parseFloat(dEl.value) || 6;
            if (curD <= 3) break;
            const nextD = Math.max(3, curD - 1);
            dEl.value = String(nextD);
            recalculate();
            updateWoodlock();
            changes.push(`Duto ${isRear ? 'VR' : 'VF'} Ø ${curD}→${nextD}″ (folga B)`);
          }
        };
        shrinkChamberDuct('ductDia', false);
        if (boxTypeP === 'bp6') shrinkChamberDuct('ductDiaVr', true);
      } else if (pTypeBp === 'slot' || pTypeBp === 'slot_wall') {
        const shEl = document.getElementById('slotH');
        if (shEl) {
          const tBpMin = (lastBuildPack?.dimensions?.t) || 18;
          for (let step = 0; step < 16; step++) {
            if (!hasPortDepthErr()) break;
            const curSh = parseFloat(shEl.value) || 6;
            if (curSh <= 1.8) break;
            const nextSh = Math.max(1.8, Math.round((curSh - 0.5) * 2) / 2);
            shEl.value = nextSh.toFixed(1);
            recalculate();
            updateWoodlock();
            if ((lastBuildPack?.acoustics?.lvMm || 0) <= tBpMin || (boxTypeP === 'bp6' && (lastBuildPack?.acoustics?.lvRearMm || 0) <= tBpMin)) {
              shEl.value = curSh.toFixed(1);
              recalculate();
              updateWoodlock();
              break;
            }
            changes.push(`Régua BP H ${curSh.toFixed(1)}→${nextSh.toFixed(1)} cm (folga B)`);
          }
        }
      }
      const acNow2 = lastBuildPack?.acoustics || {};
      lvNeedBp = Math.max(acNow2.lvMm || 0, boxTypeP === 'bp6' ? (acNow2.lvRearMm || 0) : 0);
      minBForBpPort = roundUp5(Math.max(floors.minB, lvNeedBp + 55));
      if (hasPortDepthErr()) {
        const targetB = minBForBpPort;
        if (targetB > B && targetB <= 650) {
          const prevB = B;
          B = targetB;
          elB.value = B;
          changes.push(`B ${prevB.toFixed(0)}→${B} mm (folga duto topo)`);
          updateWoodlock();
        }
      }
      // Atualiza floors após ajuste de Ø/H do duto BP e recolhe A ao mínimo físico se resetToMin
      floors = lastWoodlockFloors;
      if (opts.resetToMin && A > floors.minA) {
        const prevA = A;
        A = floors.minA;
        elA.value = A;
        changes.push(`A ${prevA.toFixed(0)}→${A} mm (mín. BP)`);
        updateWoodlock();
      }
    }
    floors = lastWoodlockFloors;
    const needsMoreDepth = () => isBpActive ? hasBpDivDepthErr() : (hasPortDepthErr() || hasBpDivDepthErr());
    let hasDepthErr = needsMoreDepth();
    if (hasDepthErr && A > floors.minA) {
      let targetA = roundUp5(floors.minA);
      if (isBpActive && hasBpDivDepthErr() && lastBuildPack?.dimensions?.C_top > 0) {
        // Reduz A apenas o necessário para C_top acomodar a flange do driver na divisória (evita gabinete corredor)
        const vEstMm3 = A * B * lastBuildPack.dimensions.C_top;
        const cNeedBp = Math.max(260, (lastBuildPack.validation?.flangeOD || 280) + 55);
        const aExact = roundUp5(Math.floor(vEstMm3 / Math.max(1, B * cNeedBp)));
        targetA = Math.min(A - 5, Math.max(roundUp5(floors.minA), aExact));
      }
      if (targetA < A) {
        const prevA = A;
        A = targetA;
        elA.value = A;
        changes.push(`A ${prevA.toFixed(0)}→${A} mm (profundidade C)`);
        updateWoodlock();
        hasDepthErr = needsMoreDepth();
      }
    }
    if (hasDepthErr && !(isBpActive && hasPortDepthErr()) && B > minBForBpPort) {
      const targetB = roundUp5(minBForBpPort);
      if (targetB < B) {
        const prevB = B;
        B = targetB;
        elB.value = B;
        changes.push(`B ${prevB.toFixed(0)}→${B} mm (profundidade C)`);
        updateWoodlock();
      }
    }
    // Lote 3: em duto régua reto com colisão de profundidade, tenta dobra em "L" (90°) PRIMEIRO
    // para preservar a área laminar (Sp) e evitar estrangulamento aerodinâmico; só reduz slotH se ainda colidir.
    const pTypeNow = document.getElementById('portType')?.value || 'round';
    const prElPre = document.getElementById('wlPortRouting');
    if (!isBpActive && hasPortDepthErr() && (pTypeNow === 'slot' || pTypeNow === 'slot_wall') && prElPre && (prElPre.value || 'straight') === 'straight') {
      const hasLBendPre = Array.from(prElPre.options || []).some(o => o.value === 'l_bend');
      if (hasLBendPre) {
        prElPre.value = 'l_bend';
        recalculate();
        updateWoodlock();
        if (!hasPortDepthErr()) {
          changes.push('Roteamento reto→L (dobra automática preservando área laminar Sp)');
        } else {
          prElPre.value = 'straight';
          recalculate();
          updateWoodlock();
        }
      }
    }
    if (!isBpActive && hasPortDepthErr() && (pTypeNow === 'slot' || pTypeNow === 'slot_wall')) {
      const shEl = document.getElementById('slotH');
      const swElR = document.getElementById('slotW');
      if (shEl && swElR) {
        const kEndR = portEndCorrection(pTypeNow);
        const vbR = Math.max(1, parseFloat(document.getElementById('vbInput')?.value) || 50);
        const fbR = Math.max(10, parseFloat(document.getElementById('fbInput')?.value) || 40);
        const cAvailR = Math.max(60, Math.min(lastBuildPack?.dimensions?.C_top || 300, lastBuildPack?.dimensions?.D_bot || 300));
        const origShR = parseFloat(shEl.value) || 8;
        const shMmR = Math.max(10, origShR * 10.0);
        const lvMaxM = Math.max(0.09, (cAvailR - Math.max(40, 0.75 * shMmR) - 5) / 1000.0);
        const vbEffR = lastBuildPack?.acoustics?.hasCenterDiv ? (vbR / 2.0) : vbR;
        const spMinR = bfSlotAreaForLv(vbEffR, fbR, kEndR, 0.065);
        const spMaxR = bfSlotAreaForLv(vbEffR, fbR, kEndR, lvMaxM);
        const swR = Math.max(10, Math.min(70, parseFloat(swElR.value) || 35));
        if (spMinR > spMaxR) {
          changes.push(`Régua H mantida em ${origShR.toFixed(1)} cm: sem Lv>0 dentro de C=${cAvailR.toFixed(0)} mm (Sp mín ${spMinR.toFixed(1)} > máx ${spMaxR.toFixed(1)} cm²) — use duto redondo/2 dutos`);
        } else {
          const spNowR = Math.max(spMinR, swR * origShR);
          const spTargetR = Math.min(spMaxR, spNowR);
          const shNewR = Math.max(1.0, Math.min(18.0, Math.round((spTargetR / swR) * 10) / 10));
          if (Math.abs(shNewR - origShR) > 0.05) {
            shEl.value = shNewR.toFixed(1);
            recalculate();
            updateWoodlock();
            const lvAfterR = bfSlotLvCm(vbEffR, fbR, kEndR, swR * shNewR);
            changes.push(`Régua H ${origShR.toFixed(1)}→${shNewR.toFixed(1)} cm (Lv ${lvAfterR.toFixed(1)} cm, folga C)`);
          }
        }
      }
    } else if (!isBpActive && hasPortDepthErr() && pTypeNow === 'triangle') {
      const taEl = document.getElementById('triA');
      const tbEl = document.getElementById('triB');
      if (taEl && tbEl) {
        const origTri = parseFloat(taEl.value) || 3.5;
        for (let triTry = Math.round((origTri - 0.2) * 10) / 10; triTry >= 1.5; triTry = Math.round((triTry - 0.2) * 10) / 10) {
          taEl.value = triTry.toFixed(1);
          tbEl.value = triTry.toFixed(1);
          recalculate();
          updateWoodlock();
          if ((lastBuildPack?.acoustics?.lvMm || 0) <= (lastBuildPack?.dimensions?.t || 18)) {
            taEl.value = origTri.toFixed(1);
            tbEl.value = origTri.toFixed(1);
            recalculate();
            updateWoodlock();
            break;
          }
          if (!hasPortDepthErr()) {
            changes.push(`Triângulo cateto ${origTri.toFixed(1)}→${triTry.toFixed(1)} cm (folga C)`);
            break;
          }
        }
      }
    }
    // Se ainda houver PORT_DEPTH_COLLISION em duto frontal reto, tenta dobra automática em L (l_bend)
    const prEl = document.getElementById('wlPortRouting');
    if (!isBpActive && hasPortDepthErr() && prEl && (prEl.value || 'straight') === 'straight') {
      const hasLBendOpt = Array.from(prEl.options || []).some(o => o.value === 'l_bend');
      if (hasLBendOpt) {
        prEl.value = 'l_bend';
        recalculate();
        updateWoodlock();
        if (!hasPortDepthErr()) {
          changes.push('Roteamento reto→L (dobra automática para folga)');
        } else {
          prEl.value = 'straight';
          recalculate();
          updateWoodlock();
        }
      }
    }
    // 3b. Duto régua em L: resolve zona morta (l2 < 10 mm -> DUCT_3D_COLLISION) ou colisão L2 × driver (PORT_DRIVER_3D_COLLISION)
    const g08Issue = () => (lastBuildPack?.geometry?.validation || []).find(c => c.code === 'G08' && !c.pass);
    if (!isBpActive && (pTypeNow === 'slot' || pTypeNow === 'slot_wall') && (prEl?.value || 'straight') === 'l_bend') {
      const shElL = document.getElementById('slotH');
      const g08Now = g08Issue();
      if (shElL && g08Now) {
        const curShL = parseFloat(shElL.value) || 2;
        if (/DUCT_3D_COLLISION/.test(g08Now.detail || '') && (lastBuildPack?.acoustics?.portRoutePlan?.l2Mm || 0) < 10) {
          for (let shTry = Math.round((curShL + 0.2) * 10) / 10; shTry <= 2.4; shTry = Math.round((shTry + 0.2) * 10) / 10) {
            shElL.value = shTry.toFixed(1);
            recalculate();
            updateWoodlock();
            if (!g08Issue() && (lastBuildPack?.acoustics?.portRoutePlan?.l2Mm || 0) >= 10) {
              changes.push(`Régua H ${curShL.toFixed(1)}→${shTry.toFixed(1)} cm (dobra L ativa)`);
              break;
            }
          }
        } else if (/PORT_DRIVER_3D_COLLISION/.test(g08Now.detail || '') && curShL > 1.0) {
          for (let shTry = Math.round((curShL - 0.2) * 10) / 10; shTry >= 1.0; shTry = Math.round((shTry - 0.2) * 10) / 10) {
            shElL.value = shTry.toFixed(1);
            recalculate();
            updateWoodlock();
            if (!g08Issue()) {
              changes.push(`Régua H ${curShL.toFixed(1)}→${shTry.toFixed(1)} cm (folga ímã L2)`);
              break;
            }
          }
        }
      }
    }
    if (g08Issue() && typeof bfSmartResolve3dCollisions === 'function') {
      const smartChanges = bfSmartResolve3dCollisions({
        getLastPack: () => lastBuildPack,
        updateWoodlock,
        recalculate,
        elA,
        elB,
        floors
      });
      if (smartChanges && smartChanges.length) {
        changes.push(...smartChanges);
        A = parseFloat(elA.value) || A;
        B = parseFloat(elB.value) || B;
      }
    }
  }

  // 3.9. Em BP4/BP6, garante profundidade interna C suficiente para o flange do driver na divisória B×C
  // (reduzindo A/B quando o usuário herdou uma caixa larga de outra topologia).
  {
    const btBpC = String(document.getElementById('boxType')?.value || '').toLowerCase();
    const isBpC = (btBpC === 'bp4' || btBpC === 'bp6');
    const cNeedBp = (floors.flangeOD || 300) + 20;
    const cNowBp = (lastBuildPack && lastBuildPack.dimensions) ? (lastBuildPack.dimensions.C_top || 0) : cNeedBp;
    if (isBpC && lastBuildPack && cNowBp < cNeedBp) {
      const vBrutoBp = (lastBuildPack.acoustics && lastBuildPack.acoustics.Vbruto) || 0;
      const nDrvBp = Math.max(1, parseInt(document.getElementById('simNumDrivers')?.value) || 1);
      const nDivBp = (nDrvBp === 2) ? 2 : 1;
      const tBp = (lastBuildPack.dimensions && lastBuildPack.dimensions.t) || 18;
      if (vBrutoBp > 0) {
        const isTrapBp = (document.getElementById('wlShape')?.value === 'trapezoidal');
        const trapAngleBp = parseFloat(document.getElementById('wlTrapAngle')?.value) || 15;
        const trapHalfDelta = isTrapBp ? (0.5 * B * Math.tan((trapAngleBp * Math.PI) / 180)) : 0;
        const cMedTarget = cNeedBp + 4 + trapHalfDelta;
        const targetABp = Math.max(floors.minA, Math.floor((vBrutoBp * 1e6) / Math.max(1, B * cMedTarget) + nDivBp * tBp));
        if (targetABp < A - 2) {
          const prevA = A;
          A = targetABp;
          elA.value = A;
          changes.push(`A ${prevA.toFixed(0)}→${A} mm (profundidade C≥${cNeedBp} mm p/ divisória BP)`);
          updateWoodlock();
        } else if (!(parseFloat(elA.value) > 0)) {
          elA.value = A;
          updateWoodlock();
        }
        const cAfterA = (lastBuildPack && lastBuildPack.dimensions) ? (lastBuildPack.dimensions.C_top || 0) : cNeedBp;
        if (cAfterA < cNeedBp && B > floors.minB) {
          const trapHalfDeltaB = isTrapBp ? (0.5 * floors.minB * Math.tan((trapAngleBp * Math.PI) / 180)) : 0;
          const cMedTargetB = cNeedBp + 4 + trapHalfDeltaB;
          const targetBBp = Math.max(floors.minB, Math.floor((vBrutoBp * 1e6) / Math.max(1, Math.max(1, A - nDivBp * tBp) * cMedTargetB)));
          if (targetBBp < B - 2) {
            const prevB = B;
            B = targetBBp;
            elB.value = B;
            changes.push(`B ${prevB.toFixed(0)}→${B} mm (profundidade C≥${cNeedBp} mm p/ divisória BP)`);
            updateWoodlock();
          }
        }
      }
    }
  }

  // 4. Se ainda houver colisão residual de borda/furos, dá um passo de segurança em A e B
  if (lastBuildPack && !lastBuildPack.validation.valid) {
    const hasBaffleErr = lastBuildPack.validation.issues.some(i => i.code === 'BAFFLE_BORDER_OVERFLOW' || i.code === 'BAFFLE_HOLE_COLLISION');
    if (hasBaffleErr) {
      const btStep4 = String(document.getElementById('boxType')?.value || '').toLowerCase();
      const isBpStep4 = (btStep4 === 'bp4' || btStep4 === 'bp6');
      const cTooShallowBp = isBpStep4 && ((lastBuildPack.dimensions && lastBuildPack.dimensions.C_top) || 0) < (floors.flangeOD || 300) + 20;
      const prevA = A, prevB = B;
      if (!cTooShallowBp) A = Math.max(A, roundUp5(floors.minA + 25));
      B = Math.max(B, roundUp5(floors.minB + 15));
      elA.value = A;
      elB.value = B;
      if (A !== prevA) changes.push(`A ${prevA.toFixed(0)}→${A} mm`);
      if (B !== prevB) changes.push(`B ${prevB.toFixed(0)}→${B} mm`);
      updateWoodlock();
    }
  }

  // 4.4. Lote 3: Planar quadrada com C4 AUTOMÁTICO (wlPlanarC4 === 0) e fenda traseira inviável
  // (Lv_vent > profundidade útil da câmara E V_disp > Vb) cai limpo para Planar Selada.
  // C4 manual (360/380/430 etc.) nunca é tocado → Suites 38-41 permanecem canônicas.
  if (lastBuildPack && lastBuildPack.acoustics) {
    const acP4 = lastBuildPack.acoustics;
    const pgP4 = acP4.planarGeom || null;
    const rearEl4 = document.getElementById('wlPlanarRearMode');
    const c4El4 = document.getElementById('wlPlanarC4');
    const c4Manual4 = c4El4 ? (parseFloat(c4El4.value) || 0) > 0 : true;
    const cCh4 = Number(pgP4 && pgP4.C_chamber) || 0;
    const lvVent4 = Number(pgP4 && pgP4.Lv_vent_mm) || 0;
    const vDisp4 = Number(pgP4 && pgP4.V_displacement_vent_L) || 0;
    const vb4 = Math.max(1.0, parseFloat(document.getElementById('vbInput')?.value) || 1);
    // Lote 3 (condição endurecida): só cai para Planar Selada quando a fenda é fisicamente
    // impossível — comprimento maior que a própria câmara E deslocamento maior que Vb.
    // A versão anterior disparava com `Lv > C-40` OU `Lv > 2C`, alcançável em geometria legal
    // (estado herdado de outra topologia) e zerava G9 da Planar dutada (Suíte 25.4).
    if (!c4Manual4 && rearEl4 && pgP4 && pgP4.style === 'square' && pgP4.rearMode === 'vented'
        && pgP4.isAutoC4 !== false && !(pgP4.lBend && pgP4.lBend.active) && lvVent4 > 0 && cCh4 > 0
        && lvVent4 > cCh4 && vDisp4 > vb4) {
      rearEl4.value = 'sealed';
      changes.push(`Planar Selada (fenda auto inviável: Lv_vent ${lvVent4} mm vs C ${cCh4.toFixed(0)} mm · V_disp ${vDisp4.toFixed(1)} L vs Vb ${vb4.toFixed(1)} L)`);
      recalculate();
      updateWoodlock();
    }
  }

  // 4.5. Em resetToMin, evita caixas excessivamente profundas ("túnel fino" C >> B, ex. BP4/BP6 com 160L+)
  // Exceto em Duto Triângulo (Full Trap), onde A e B devem permanecer no mínimo físico (câmara quadrada / octógono).
  if (opts.resetToMin && lastBuildPack && lastBuildPack.dimensions) {
    floors = lastWoodlockFloors;
    const btReset = String(document.getElementById('boxType')?.value || '').toLowerCase();
    const isTriReset = (btReset === 'bass-reflex' && (document.getElementById('portType')?.value || '') === 'triangle')
      || (btReset === 'planar' && (document.getElementById('wlPlanarStyle')?.value || '') === 'triangle' && (document.getElementById('wlPlanarRearMode')?.value || 'vented') !== 'sealed');
    const isBpReset = (btReset === 'bp4' || btReset === 'bp6');
    const cNow = lastBuildPack.dimensions.C_top || 0;
    const cCap = isBpReset
      ? Math.max(floors.flangeOD + 90, 480)
      : Math.max(580, Math.round(B * 1.55));
    if (btReset !== 'free-air' && !isTriReset && cNow > cCap && lastBuildPack.acoustics && lastBuildPack.acoustics.Vbruto > 0) {
      const nDrvReset = Math.max(1, parseInt(document.getElementById('simNumDrivers')?.value) || 1);
      const tReset = lastBuildPack.dimensions.t || 18;
      const divThick = isBpReset ? (nDrvReset === 2 ? 2 * tReset : tReset) : 0;
      const targetA = Math.min(1400, Math.max(floors.minA, Math.ceil((lastBuildPack.acoustics.Vbruto * 1e6) / Math.max(1, B * cCap) + divThick)));
      if (targetA > A + 10) {
        const prevA = A;
        A = targetA;
        elA.value = A;
        updateWoodlock();
        if (!lastBuildPack.validation.valid) {
          A = prevA;
          elA.value = A;
          updateWoodlock();
        } else {
          changes.push(`A→${A} mm (proporção C≤${cCap} mm)`);
        }
      }
    }
  }

  // 4.6. Em BP4/BP6 Retangular com Duto Régua (Topo), sincroniza slotW = C_top/10 após estabilizar A/B/C preservando área Sp (VF e VR independentes em BP6)
  {
    const btSyncBp = String(document.getElementById('boxType')?.value || '').toLowerCase();
    if ((btSyncBp === 'bp4' || btSyncBp === 'bp6') && lastBuildPack
        && (document.getElementById('portType')?.value === 'slot_wall')
        && (document.getElementById('wlShape')?.value !== 'trapezoidal')) {
      const swElBp = document.getElementById('slotW');
      const shElBp = document.getElementById('slotH');
      const shVrElBp = document.getElementById('slotHVr');
      const cTopBpMm = lastBuildPack.dimensions?.C_top || 0;
      if (swElBp && cTopBpMm >= 150 && cTopBpMm <= 750) {
        const targetSwCm = +(cTopBpMm / 10.0).toFixed(1);
        const curSwCm = parseFloat(swElBp.value) || targetSwCm;
        if (Math.abs(curSwCm - targetSwCm) > 0.3) {
          const curShCm = parseFloat(shElBp?.value) || 4.0;
          const curArea = Math.max(25, curSwCm * curShCm);
          const nextShCm = Math.max(1.5, Math.min(20.0, +(curArea / targetSwCm).toFixed(1)));
          swElBp.value = targetSwCm.toFixed(1);
          if (shElBp) shElBp.value = nextShCm.toFixed(1);
          if (btSyncBp === 'bp6' && shVrElBp) {
            const curShVrCm = parseFloat(shVrElBp.value) || curShCm;
            const curAreaVr = Math.max(25, curSwCm * curShVrCm);
            const nextShVrCm = Math.max(1.5, Math.min(20.0, +(curAreaVr / targetSwCm).toFixed(1)));
            shVrElBp.value = nextShVrCm.toFixed(1);
          }
          changes.push(`Duto BP W→${targetSwCm.toFixed(1)} cm (= C_top)`);
          recalculate();
          updateWoodlock();
        }
      }
      // Se após sincronizar W=C_top ainda houver PORT_DEPTH_COLLISION em BP, eleva B (até 750 mm) ou ajusta slotH / slotHVr independentemente preservando Lv > t
      if (lastBuildPack && lastBuildPack.validation?.issues?.some(i => i.code === 'PORT_DEPTH_COLLISION')) {
        const acSync = lastBuildPack.acoustics || {};
        const lvMaxSync = Math.max(acSync.lvMm || 0, btSyncBp === 'bp6' ? (acSync.lvRearMm || 0) : 0);
        const needB = roundUp5(Math.max(B, lvMaxSync + 55));
        if (needB > B && needB <= 750) {
          const prevB = B;
          B = needB;
          elB.value = B;
          changes.push(`B ${prevB.toFixed(0)}→${B} mm (folga duto topo)`);
          updateWoodlock();
        } else {
          if (B < 650) {
            const prevB = B;
            B = 650;
            elB.value = B;
            changes.push(`B ${prevB.toFixed(0)}→${B} mm (folga duto topo)`);
            updateWoodlock();
          }
          const tSync = lastBuildPack.dimensions?.t || 18;
          const trimOne = (elTarget, isRear) => {
            if (!elTarget) return;
            for (let step = 0; step < 40; step++) {
              if (!lastBuildPack?.validation?.issues?.some(i => i.code === 'PORT_DEPTH_COLLISION')) break;
              const lvCur = isRear ? (lastBuildPack?.acoustics?.lvRearMm || 0) : (lastBuildPack?.acoustics?.lvMm || 0);
              const bNow = lastBuildPack?.dimensions?.B || B;
              if (lvCur <= bNow - 55) break;
              const rawSh = parseFloat(elTarget.value);
              const curSh = (Number.isFinite(rawSh) && rawSh >= 1.2) ? rawSh : (parseFloat(shElBp?.value) || 6.0);
              if (curSh <= 1.2) break;
              const nextSh = Math.max(1.2, +(curSh - 0.3).toFixed(1));
              elTarget.value = nextSh.toFixed(1);
              recalculate();
              updateWoodlock();
              const lvAfter = isRear ? (lastBuildPack?.acoustics?.lvRearMm || 0) : (lastBuildPack?.acoustics?.lvMm || 0);
              if (lvAfter <= tSync + 2) {
                elTarget.value = curSh.toFixed(1);
                recalculate();
                updateWoodlock();
                break;
              }
            }
          };
          if (btSyncBp === 'bp6' && shVrElBp) trimOne(shVrElBp, true);
          trimOne(shElBp, false);
        }
      }
    }
  }

  if (changes.length > 0) {
    const rTxt = reason ? ` (${escapeHtmlStr(reason)})` : '';
    showWlAutofixBanner(`<b>Ajuste geométrico automático${rTxt}:</b> ${escapeHtmlStr(changes.join(' · '))}. Motivo: flange ${floors.diaIn}″ (${floors.flangeOD} mm) e folga de dutos. Vb/Fb mantidos intactos.`);
  } else {
    showWlAutofixBanner('');
  }
  return { fixed: changes.length > 0, changes, valid: lastBuildPack ? lastBuildPack.validation.valid : false };
}

function onWoodlockDimChange(axis) {
  const elA = document.getElementById('wlWidthA');
  const elB = document.getElementById('wlHeightB');
  if (!elA || !elB) return;
  let floors = lastWoodlockFloors;
  if (axis === 'A') {
    const val = parseFloat(elA.value);
    if (!Number.isFinite(val) || val < floors.minA) {
      elA.value = floors.minA;
      showWlAutofixBanner(`<b>Piso mínimo aplicado:</b> largura A ajustada para <b>${floors.minA} mm</b> (mínimo físico para driver ${floors.diaIn}″ + dutos).`, true);
    } else {
      showWlAutofixBanner('');
    }
  } else if (axis === 'B') {
    const val = parseFloat(elB.value);
    if (!Number.isFinite(val) || val < floors.minB) {
      elB.value = floors.minB;
      showWlAutofixBanner(`<b>Piso mínimo aplicado:</b> altura B ajustada para <b>${floors.minB} mm</b> (mínimo físico para flange ${floors.diaIn}″ ≈ ${floors.flangeOD} mm).`, true);
    } else {
      showWlAutofixBanner('');
    }
  }
  if (document.getElementById('boxType')?.value === 'planar') { recalculate(); return; }
  const btDim = document.getElementById('boxType')?.value || 'bass-reflex';
  const ptDim = document.getElementById('portType')?.value || 'round';
  const swDimEl = document.getElementById('slotW');
  if (btDim === 'bass-reflex' && (ptDim === 'slot' || ptDim === 'slot_wall') && swDimEl) {
    const aDim = parseFloat(elA.value) || 400;
    const bDim = parseFloat(elB.value) || 400;
    const orDim = document.getElementById('wlSlotOrient')?.value || 'horizontal';
    const spanDim = (orDim === 'vertical') ? bDim : aDim;
    if ((parseFloat(swDimEl.value) || 0) * 10.0 > spanDim + 0.5 && typeof syncSlotWidthToBoxSpan === 'function' && syncSlotWidthToBoxSpan()) {
      recalculate();
      return;
    }
  }
  else updateWoodlock();
}
