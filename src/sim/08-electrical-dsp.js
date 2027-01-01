// ============================================================================
// MOTOR ELÉTRICO, CABEAMENTO, ESTRUTURA DE GANHO RMS & LIMITER DSP
// ============================================================================
function computeNormativeAmpacityA(gaugeMm2) {
  const s = Math.max(0.5, Number(gaugeMm2) || 0.5);
  // ABNT NBR 5410 Tabela 36 (Método B1, cobre PVC 70 °C, 2 condutores carregados) / IEC 60364-5-52
  const tbl = [[1.5, 17.5], [2.5, 24], [4, 32], [6, 41], [10, 57], [16, 76], [21, 91], [25, 101], [35, 125], [50, 151], [70, 192], [95, 232], [120, 269]];
  if (s <= tbl[0][0]) return (s / tbl[0][0]) * tbl[0][1];
  for (let i = 1; i < tbl.length; i++) {
    if (s <= tbl[i][0]) {
      const t = (s - tbl[i - 1][0]) / (tbl[i][0] - tbl[i - 1][0]);
      return tbl[i - 1][1] + t * (tbl[i][1] - tbl[i - 1][1]);
    }
  }
  const last = tbl[tbl.length - 1];
  return last[1] * Math.pow(s / last[0], 0.72);
}

let lastElectricalAudit = { valid: true, issues: [], zTotal: 0, reTotal: 0, iMax: 0, maxAmp: 0, vDropPct: 0, vAmp: 0, peTotal: 0, estCoilC: null };
let _inUpdateElectrical = false;
const posNumOr = (raw, fb, minV = 0) => {
  const v = parseFloat(raw);
  return (Number.isFinite(v) && v > 0) ? Math.max(minV, v) : fb;
};

function updateElectrical(fromUser) {
  if (_inUpdateElectrical) return;
  _inUpdateElectrical = true;
  try {
    const numSpkEl = document.getElementById('elNumSpk');
    if (!numSpkEl) return;

    const nSpk = Math.max(1, Math.min(16, parseInt(numSpkEl.value) || 1));
    if (fromUser) {
      const simN = document.getElementById('simNumDrivers');
      if (simN && parseInt(simN.value) !== nSpk) {
        if (simN.options) {
          const hasOpt = [...simN.options].some(o => String(o.value) === String(nSpk));
          if (!hasOpt && typeof document.createElement === 'function') {
            const opt = document.createElement('option');
            opt.value = String(nSpk);
            opt.textContent = `${nSpk}x`;
            simN.appendChild(opt);
          }
        }
        simN.value = String(nSpk);
        if (typeof onSimNumDriversChange === 'function') onSimNumDriversChange();
        else recalculate();
        return;
      }
    }
  const elIssues = [];
  const coils = parseInt(document.getElementById('elCoils').value) || 1;
  const zCoil = Math.max(0.25, parseFloat(document.getElementById('elZCoil').value) || 8.0);
  const reDriver = Math.max(0.1, parseFloat(document.getElementById('tsRe').value) || 5.1);
  // ELE-10 + DVC: deriva reCoil conforme modo de medição T/S do driver (series/parallel/single)
  const dvcMeasMeta = (coils === 2 && typeof activeDriverMeta !== 'undefined' && activeDriverMeta?.coils === 2)
    ? (activeDriverMeta.dvcMeas || 'single')
    : 'single';
  const reCoil = (coils === 2)
    ? (dvcMeasMeta === 'series' ? reDriver / 2.0 : (dvcMeasMeta === 'parallel' ? reDriver * 2.0 : reDriver))
    : reDriver;
  const coilModeEl = document.getElementById('elCoilMode');
  const spkModeEl = document.getElementById('elSpkMode');
  if (coilModeEl) coilModeEl.disabled = (coils === 1);
  if (spkModeEl) spkModeEl.disabled = (nSpk <= 1);
  const coilMode = coilModeEl ? coilModeEl.value : 'parallel';
  const spkMode = (nSpk > 1 && spkModeEl) ? spkModeEl.value : 'parallel';

  const zPerSpk = (coils === 1) ? zCoil : (coilMode === 'series' ? zCoil * 2.0 : zCoil / 2.0);
  const rePerSpk = (coils === 1) ? reCoil : (coilMode === 'series' ? reCoil * 2.0 : reCoil / 2.0);

  let zTotal = zPerSpk / nSpk;
  let reTotal = rePerSpk / nSpk;
  let spSer = 1;
  let spPar = 1;
  if (spkMode === 'series-parallel' && nSpk >= 4) {
    let bestSer = 0, bestPar = 0, bestDiff = Infinity;
    for (let s = 2; s * s <= nSpk; s++) {
      if (nSpk % s === 0) {
        const q = nSpk / s;
        const diff = Math.abs(q - s);
        if (diff < bestDiff) {
          bestDiff = diff;
          bestSer = q;
          bestPar = s;
        }
      }
    }
    spSer = bestSer;
    spPar = bestPar;
  }
  const invalidSerPar = (spkMode === 'series-parallel') && (spSer < 2 || spPar < 2);
  if (spkMode === 'series') {
    zTotal = zPerSpk * nSpk;
    reTotal = rePerSpk * nSpk;
  } else if (spkMode === 'series-parallel' && !invalidSerPar) {
    zTotal = (spSer / spPar) * zPerSpk;
    reTotal = (spSer / spPar) * rePerSpk;
  }
  if (invalidSerPar) {
    elIssues.push({
      code: 'ELE_INVALID_SERIES_PARALLEL',
      severity: 'critical',
      msg: `Associação Série-Paralelo inválida para ${nSpk} alto-falante(s) (exige arranjo balanceado Ns×Np com Ns, Np ≥ 2, ex.: 4, 6, 8, 9, 12).`
    });
  }
  if (zTotal < 0.5) {
    elIssues.push({
      code: 'ELE_IMPEDANCE_TOO_LOW',
      severity: 'critical',
      msg: `Impedância resultante Z_final = ${zTotal.toFixed(2)} Ω < 0.50 Ω — risco crítico de curto/queima do amplificador.`
    });
  }
  const pwrW = posNumOr(document.getElementById('elAmpPower')?.value, 1600.0, 1);
  const derate70 = Boolean(document.getElementById('elDerate70')?.checked);
  const effPwrW = derate70 ? pwrW * 0.70 : pwrW;
  const vRmsTarget = Math.sqrt(effPwrW * Math.max(0.1, zTotal));
  const vPeakTarget = vRmsTarget * Math.SQRT2;
  const iRmsTarget = Math.sqrt(effPwrW / Math.max(0.1, zTotal));

  let epdrCompat = null;
  if (typeof currentCurves !== 'undefined' && currentCurves?.meta && Number.isFinite(currentCurves.meta.minEpdrVal) && currentCurves.meta.minEpdrVal > 0 && currentCurves.meta.minEpdrVal < 1e8) {
    const zScaleAssoc = reTotal / Math.max(0.1, reDriver);
    const epdrScaled = currentCurves.meta.minEpdrVal * zScaleAssoc;
    const zMagRaw = (Number.isFinite(currentCurves.meta.minEpdrZMag) && currentCurves.meta.minEpdrZMag > 0)
      ? currentCurves.meta.minEpdrZMag
      : currentCurves.meta.minEpdrVal;
    const zMagAtEpdr = zMagRaw * zScaleAssoc;
    const phaseAtEpdr = Number.isFinite(currentCurves.meta.minEpdrPhaseDeg) ? currentCurves.meta.minEpdrPhaseDeg : 0;
    const freqAtEpdr = Number.isFinite(currentCurves.meta.minEpdrFreq) ? currentCurves.meta.minEpdrFreq : 40;
    const iPeakAtEpdr = vPeakTarget / Math.max(0.1, zMagAtEpdr);
    const epdrLim = Math.max(1.0, 0.5 * zTotal);
    if (epdrScaled < epdrLim) {
      elIssues.push({
        code: 'ELE_EPDR_SOA_STRESS',
        severity: 'warn',
        msg: `Estresse SOA: EPDR escalado (~${epdrScaled.toFixed(2)} Ω @ ${freqAtEpdr.toFixed(0)} Hz) abaixo de ${epdrLim.toFixed(2)} Ω.`
      });
    }
    const classAbText = epdrScaled >= 3.2
      ? 'EPDR ≥ 3,2 Ω: carga leve — confirme SOA e proteção no datasheet do amplificador'
      : (epdrScaled >= 1.8 ? 'EPDR 1,8–3,2 Ω: alta dissipação — exigir estágio estável em 2 Ω (verifique SOA no datasheet)' : 'EPDR < 1,8 Ω: corrente de pico muito alta — pode acionar proteção OCP/térmica');
    const classDText = (zMagAtEpdr >= 1.8 && epdrScaled >= 1.2)
      ? 'Ref. Classe D: verificar I_pico e |Z_min| no datasheet (EPDR complementar)'
      : (zMagAtEpdr >= 0.9 ? 'Ref. Classe D: demanda alta corrente de pico — exigir estágio estável em 1 Ω no datasheet' : 'Crítico Classe D: |Z| < 0,9 Ω em f_min — risco de proteção OCP');
    const assocNote = nSpk > 1
      ? `${nSpk}× falantes (${coils} bob., fator ${zScaleAssoc.toFixed(2)}× sobre 1 driver)`
      : `1× falante (${coils} bob., fator ${zScaleAssoc.toFixed(2)}×)`;
    epdrCompat = {
      epdrMinOhm: +epdrScaled.toFixed(3),
      freqHz: +freqAtEpdr.toFixed(1),
      zMagOhm: +zMagAtEpdr.toFixed(3),
      phaseDeg: +phaseAtEpdr.toFixed(1),
      iPeakA: +iPeakAtEpdr.toFixed(1),
      zScaleAssoc: +zScaleAssoc.toFixed(3),
      vRmsRef: +vRmsTarget.toFixed(2),
      vPeakRef: +vPeakTarget.toFixed(2),
      pAmpRefW: +effPwrW.toFixed(0),
      zNomRefOhm: +zTotal.toFixed(2),
      nSpk,
      assocNote,
      classAbText,
      classDText
    };
  }

  const wiringBox = document.getElementById('elWiringResult');
  if (wiringBox) {
    const wiringAlerts = elIssues
      .filter(i => i.code === 'ELE_INVALID_SERIES_PARALLEL' || i.code === 'ELE_IMPEDANCE_TOO_LOW' || i.code === 'ELE_EPDR_SOA_STRESS')
      .map(i => i.severity === 'critical'
        ? `<div style="color:var(--danger); font-weight:700; font-size:11px; margin-top:4px;">✕ ${escapeHtmlStr(i.msg)}</div>`
        : `<div style="color:var(--warning); font-weight:700; font-size:11px; margin-top:4px;">⚠ ${escapeHtmlStr(i.msg)}</div>`)
      .join('');
    const epdrHtml = epdrCompat ? `
      <div style="margin-top:6px; padding-top:6px; border-top:1px dashed var(--border-dark); font-size:11px; line-height:1.45;">
        <div><b>Compatibilidade Carga–Amplificador (EPDR):</b> EPDR_min = <span style="color:var(--warning);font-weight:700;">${epdrCompat.epdrMinOhm.toFixed(2)} Ω</span> @ <b>${epdrCompat.freqHz.toFixed(0)} Hz</b> · |Z| = ${epdrCompat.zMagOhm.toFixed(2)} Ω · φ = ${epdrCompat.phaseDeg >= 0 ? '+' : ''}${epdrCompat.phaseDeg.toFixed(1)}° · I_pico = <b>${epdrCompat.iPeakA.toFixed(1)} A</b> <span style="color:var(--text-muted);">(sob tensão constante V_rms=${epdrCompat.vRmsRef.toFixed(1)} V / V_pico=${epdrCompat.vPeakRef.toFixed(1)} V p/ ${epdrCompat.pAmpRefW} W @ ${epdrCompat.zNomRefOhm.toFixed(2)} Ω; estimativa, não previsão do amplificador)</span></div>
        <div><b>Associação (${escapeHtmlStr(epdrCompat.assocNote)}):</b> <b>Classe AB:</b> ${escapeHtmlStr(epdrCompat.classAbText)} | <b>Classe D:</b> ${escapeHtmlStr(epdrCompat.classDText)}</div>
      </div>` : '';
    wiringBox.innerHTML = `
      <div><b>Por Alto-Falante:</b> Z_spk = ${zPerSpk.toFixed(2)} Ω | Re_spk = ${rePerSpk.toFixed(2)} Ω</div>
      <div><b>Carga Final no Amplificador:</b> <span style="color:${zTotal < 0.5 ? 'var(--danger)' : 'var(--accent)'}; font-weight:800; font-size:14px;">Z_final = ${zTotal.toFixed(2)} Ω</span> (Re_total = ${reTotal.toFixed(2)} Ω)</div>
      <div style="color:var(--text-muted); font-size:11px;">Verifica compatibilidade com a impedância mínima de ponte (Bridge) do amplificador.</div>
      ${epdrHtml}
      ${wiringAlerts}
    `;
  }

  // Cabos de Força 12V (ida + volta) e Áudio
  const vBat = posNumOr(document.getElementById('elVbat')?.value, 12.6, 1);
  const pwrLen = posNumOr(document.getElementById('elPwrLen')?.value, 4.5, 0.1);
  const pwrGauge = posNumOr(document.getElementById('elPwrGauge')?.value, 21.0, 0.5);
  const spkLen = posNumOr(document.getElementById('elSpkLen')?.value, 3.0, 0.1);
  const spkGauge = posNumOr(document.getElementById('elSpkGauge')?.value, 4.0, 0.5);

  const rho25 = 0.017241 * (1.0 + 0.00393 * 5.0);
  const iMax = pwrW / (vBat * 0.82);
  // ELE-08: Circuito DC completo (ida positivo + retorno negativo/chassi = 2 × L) + ampacidade térmica do cobre
  const rPwr = (rho25 * 2.0 * pwrLen) / pwrGauge;
  const vDrop = iMax * rPwr;
  const vAmp = Math.max(0, vBat - vDrop);
  const vDropPct = (vDrop / vBat) * 100.0;
  const sMin3Pct = (rho25 * 2.0 * pwrLen * iMax) / (0.03 * vBat);
  const maxAmp = computeNormativeAmpacityA(pwrGauge);

  if (iMax > maxAmp) {
    elIssues.push({
      code: 'ELE_CABLE_AMPACITY',
      severity: 'critical',
      msg: `Ampacidade normativa excedida (NBR 5410 Tab. 36 B1 / IEC 60364-5-52): ${iMax.toFixed(0)} A > ~${maxAmp.toFixed(0)} A para cabo ${pwrGauge} mm².`
    });
  }
  if (vDropPct > 5.0 || vAmp < 10.5) {
    const dropReasons = [];
    if (vDropPct > 5.0) dropReasons.push(`queda ${vDropPct.toFixed(1)}% > 5%`);
    dropReasons.push(vAmp < 10.5 ? `V_amp = ${vAmp.toFixed(2)} V < 10.5 V` : `V_amp = ${vAmp.toFixed(2)} V`);
    elIssues.push({
      code: 'ELE_VOLTAGE_DROP_CRITICAL',
      severity: 'critical',
      msg: `Queda de tensão DC crítica (${dropReasons.join(' · ')}). Aumente a bitola do cabo.`
    });
  }

  const rLoopSpk = (0.017241 * 2.0 * spkLen) / spkGauge;
  const lossDb = 20.0 * Math.log10(reTotal / (reTotal + rLoopSpk));
  const lossPct = (rLoopSpk / (reTotal + rLoopSpk)) * 100.0;
  const dfEff = reTotal / ((8.0 / 200.0) + rLoopSpk);
  if (Math.abs(lossDb) >= 0.5 || lossPct > 10.0 || dfEff < 10.0) {
    elIssues.push({
      code: 'ELE_AUDIO_CABLE_LOSS',
      severity: 'warn',
      msg: `Perda excessiva no cabo de áudio: ${lossDb.toFixed(2)} dB (${lossPct.toFixed(1)}%), DF_eff = ${dfEff.toFixed(1)}. Aumente a bitola ou reduza o comprimento.`
    });
  }

  const cableBox = document.getElementById('elCableResult');
  if (cableBox) {
    const dropColor = vDropPct <= 3.0 ? 'var(--success)' : (vDropPct <= 5.0 ? 'var(--warning)' : 'var(--danger)');
    const cableAlerts = elIssues
      .filter(i => i.code === 'ELE_CABLE_AMPACITY' || i.code === 'ELE_VOLTAGE_DROP_CRITICAL' || i.code === 'ELE_AUDIO_CABLE_LOSS')
      .map(i => i.severity === 'critical'
        ? `<div style="color:var(--danger); font-weight:700; font-size:11px; margin-top:4px;">✕ ${escapeHtmlStr(i.msg)}</div>`
        : `<div style="color:var(--warning); font-weight:700; font-size:11px; margin-top:4px;">⚠ ${escapeHtmlStr(i.msg)}</div>`)
      .join('');
    const anlRec = Math.ceil((iMax * 1.15) / 10) * 10;
    const anlCap = Math.max(10, Math.floor(maxAmp / 10) * 10);
    const anlVal = Math.min(anlRec, anlCap);
    const anlNote = (anlRec > anlCap) ? ` (limitado ao cabo ${anlCap} A; ideal ${anlRec} A)` : '';
    cableBox.innerHTML = `
      <div><b>Corrente Máxima DC:</b> ${iMax.toFixed(1)} A (Máx. cabo ${pwrGauge}mm²: ~${maxAmp.toFixed(0)} A) | <b>Fusível ANL:</b> ${anlVal} A${anlNote}</div>
      <div><b>Queda de Tensão DC (Loop 2×L):</b> <span style="color:${dropColor};font-weight:700;">${vDrop.toFixed(2)} V (${vDropPct.toFixed(2)}% · V_amp=${vAmp.toFixed(2)}V)</span> | Mín. p/ ≤3%: <b>${Math.ceil(sMin3Pct)} mm²</b></div>
      <div><b>Cabo de Áudio (Loop):</b> R=${rLoopSpk.toFixed(4)} Ω | Perda=${lossDb.toFixed(2)} dB (${lossPct.toFixed(1)}%)</div>
      <div><b>Fator de Amortecimento Real (DF_eff):</b> <span style="color:var(--accent);font-weight:700;">${dfEff.toFixed(1)}</span></div>
      ${cableAlerts}
    `;
  }

  // Estrutura de Ganho, Limiter e Crossover Passivo + Zobel
  const peSingle = Math.max(1, parseFloat(document.getElementById('tsPe')?.value) || 500);
  const peTotal = peSingle * nSpk;
  if (pwrW > 2.0 * peTotal) {
    elIssues.push({
      code: 'ELE_AMP_OVERPOWER',
      severity: 'critical',
      msg: `Sobrecarga elétrica: amplificador (${pwrW.toFixed(0)} W) excede 2× a potência RMS total (${peTotal.toFixed(0)} W).`
    });
  }

  const preoutV = posNumOr(document.getElementById('elPreoutV')?.value, 2.0, 0.05);
  const limProfile = document.getElementById('elLimProfile').value;
  const xoverHz = posNumOr(document.getElementById('elXoverHz')?.value, 80.0, 10);
  const leMh = Math.max(0, parseFloat(document.getElementById('elLeMh').value) || 0);
  const hpfHzRaw = parseFloat(document.getElementById('hpfCutoff').value);
  const hpfHz = (isHpfEnabled && Number.isFinite(hpfHzRaw) && hpfHzRaw > 0) ? Math.max(10.0, hpfHzRaw) : 20.0;

  const measV = Math.max(0, parseFloat(document.getElementById('elMeasV')?.value) || 0);
  const gainDb = 20.0 * Math.log10(vRmsTarget / Math.max(0.05, preoutV));
  if (gainDb < 0) {
    elIssues.push({
      code: 'ELE_GAIN_SATURATION',
      severity: 'warn',
      msg: `Saturação na entrada do amplificador: V_alvo (${vRmsTarget.toFixed(1)} V) < Pre-out (${preoutV.toFixed(1)} V) → ganho ${gainDb.toFixed(1)} dB.`
    });
  } else if (gainDb > 40) {
    elIssues.push({
      code: 'ELE_GAIN_EXCESSIVE',
      severity: 'warn',
      msg: `Ganho elevado: +${gainDb.toFixed(1)} dB (> 40 dB) aumenta o piso de ruído (Pre-out ${preoutV.toFixed(2)} V).`
    });
  }

  // ELE-07: Estimativa térmica da bobina baseada na potência nominal total dos drivers (Pe_total), com alarme > 250 °C
  let coilTempHtml = '';
  let estCoilC = null;
  if (measV > 0) {
    const pwrApplied = (measV * measV) / Math.max(0.2, zTotal);
    const loadRatio = pwrApplied / Math.max(10, peTotal);
    estCoilC = 25 + loadRatio * 135;
    if (estCoilC > 250) {
      elIssues.push({
        code: 'ELE_COIL_OVERTEMP',
        severity: 'critical',
        msg: `Alarme térmico crítico: temperatura estimada da bobina (${estCoilC.toFixed(0)} °C) excede 250 °C.`
      });
    }
    const tColor = estCoilC <= 120 ? 'var(--success)' : (estCoilC <= 165 ? 'var(--warning)' : 'var(--danger)');
    coilTempHtml = `<div><b>Multímetro (${measV.toFixed(1)}V → ${pwrApplied.toFixed(0)}W / Pe=${peTotal.toFixed(0)}W):</b> Temp. estimada da bobina ≈ <span style="color:${tColor};font-weight:700;">${estCoilC.toFixed(0)} °C</span></div>`;
  }

  const tPeriodMs = 1000.0 / Math.max(10.0, hpfHz);
  const attFactor = limProfile === 'sq_slow' ? 0.50 : (limProfile === 'fast_trio' ? 0.15 : 0.25);
  const relFactor = limProfile === 'sq_slow' ? 16.0 : (limProfile === 'fast_trio' ? 6.0 : 8.0);
  const attMs = attFactor * tPeriodMs;
  const relMs = relFactor * tPeriodMs;

  // Crossover Butterworth 2ª Ordem (12 dB/8ª) + Zobel (FIS-06: Le >= 0)
  const l_mh = ((Math.SQRT2 * zTotal) / (2.0 * Math.PI * xoverHz)) * 1000.0;
  const c_uf = (1.0 / (Math.SQRT2 * 2.0 * Math.PI * xoverHz * zTotal)) * 1e6;
  const rZobel = 1.25 * reTotal;
  const leTotalMh = Math.max(0, leMh * (reTotal / Math.max(0.1, reCoil)));
  const cZobelUf = ((leTotalMh / 1000.0) / Math.max(1e-6, rZobel * rZobel)) * 1e6;

  lastElectricalAudit = {
    valid: !elIssues.some(i => i.severity === 'critical'),
    issues: elIssues,
    zTotal, reTotal, iMax, maxAmp, vDropPct, vAmp, peTotal, estCoilC, epdrCompat
  };

  const dspBox = document.getElementById('elDspResult');
  if (dspBox) {
    const dspAlerts = elIssues
      .filter(i => i.code === 'ELE_AMP_OVERPOWER' || i.code === 'ELE_COIL_OVERTEMP' || i.code === 'ELE_GAIN_SATURATION' || i.code === 'ELE_GAIN_EXCESSIVE')
      .map(i => i.severity === 'critical'
        ? `<div style="color:var(--danger); font-weight:700; font-size:11px; margin-top:4px;">✕ ${escapeHtmlStr(i.msg)}</div>`
        : `<div style="color:var(--warning); font-weight:700; font-size:11px; margin-top:4px;">⚠ ${escapeHtmlStr(i.msg)}</div>`)
      .join('');
    const hpfTag = isHpfEnabled ? `HPF ${hpfHz.toFixed(0)} Hz` : 'HPF OFF (ref. 20 Hz)';
    const shelfRefS = shelfQtoSlope(0.707, 6.0);
    dspBox.innerHTML = `
      <div><b>Alvo de Ganho${derate70 ? ' (Derating 70%)' : ''}:</b> <span style="color:var(--success);font-weight:800;font-size:14px;">${vRmsTarget.toFixed(1)} V_rms</span> (${vPeakTarget.toFixed(1)} V_pico | ${iRmsTarget.toFixed(1)} A_rms)</div>
      ${coilTempHtml}
      <div><b>Ganho de Tensão Exigido:</b> ${gainDb >= 0 ? '+' : ''}${gainDb.toFixed(1)} dB (Entrada ${preoutV.toFixed(1)} V)</div>
      <div><b>Limiter DSP (${hpfTag}):</b> Attack = <b>${attMs.toFixed(2)} ms</b> | Release = <b>${relMs.toFixed(0)} ms</b></div>
      <div><b>Crossover 12dB/8ª (${xoverHz.toFixed(0)} Hz):</b> L = ${l_mh.toFixed(2)} mH | C = ${c_uf.toFixed(1)} µF</div>
      <div><b>Rede Zobel (Estabilização Le):</b> R_z = <b>${rZobel.toFixed(2)} Ω</b> | C_z = <b>${cZobelUf.toFixed(1)} µF</b></div>
      <div style="color:var(--text-muted); font-size:10.5px;"><b>Shelving EQ Ref. (+6 dB, Q=0.707):</b> Inclinação S = <b>${shelfRefS.toFixed(3)}</b> (Butterworth)</div>
      ${dspAlerts}
    `;
  }
  if (fromUser && typeof recalculate === 'function') {
    recalculate();
  }
  } finally {
    _inUpdateElectrical = false;
  }
}

// Conversão analítica Q <-> Slope (S) para equalizadores Shelving de 2ª ordem (Audio EQ Cookbook)
function shelfQtoSlope(q, gainDb = 6.0) {
  const qs = Math.max(0.1, Number(q) || 0.7071);
  const g = Number(gainDb) || 0;
  if (Math.abs(g) < 1e-6) return 1.0;
  const ampTerm = Math.pow(10.0, g / 40.0) + Math.pow(10.0, -g / 40.0);
  const den = (((1.0 / (qs * qs)) - 2.0) / ampTerm) + 1.0;
  return 1.0 / Math.max(1e-6, den);
}

function updateReverseVolume() {
  const resEl = document.getElementById('revVolResult');
  if (!resEl) return;
  const w = Math.max(5, parseFloat(document.getElementById('revW')?.value) || 80);
  const h = Math.max(5, parseFloat(document.getElementById('revH')?.value) || 42);
  const d1 = Math.max(5, parseFloat(document.getElementById('revD1')?.value) || 32);
  const d2 = Math.max(5, parseFloat(document.getElementById('revD2')?.value) || 44);
  const tCm = (Math.max(4, parseFloat(document.getElementById('revMdf')?.value) || 18)) / 10.0;
  const wIn = Math.max(1, w - 2 * tCm);
  const hIn = Math.max(1, h - 2 * tCm);
  const dIn = Math.max(1, 0.5 * (d1 + d2) - 2 * tCm);
  const volBrutoInt = (wIn * hIn * dIn) / 1000.0;
  const vSub = Math.max(0, parseFloat(document.getElementById('tsVsub')?.value) || 0);
  const volLiq = Math.max(1, volBrutoInt - vSub);
  resEl.innerHTML =
    `<div><b>Medidas Internas:</b> ${wIn.toFixed(1)} × ${hIn.toFixed(1)} × ${dIn.toFixed(1)} cm (média)</div>` +
    `<div><b>Volume Interno Bruto:</b> <span style="color:var(--accent);font-weight:700;">${volBrutoInt.toFixed(1)} L</span> | <b>Líquido (−Vsub ${vSub}L):</b> <span style="color:#4ade80;font-weight:700;">${volLiq.toFixed(1)} L</span></div>`;
}
