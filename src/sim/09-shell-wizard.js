// ============================================================================
// SHELL DESKTOP PROFISSIONAL (MENUS, MODAIS, WIZARD, CONTEXT MENU, STATUS BAR)
// ============================================================================
let activeWizardGoal = 'optimum';
let activeWizardPlan = null;
let ctxTargetChartId = 'G4';

function closeAllMenus() {
  document.querySelectorAll('.menu-item.open').forEach(el => el.classList.remove('open'));
  closeChartContextMenu();
}

function toggleMenu(btn) {
  const item = btn && btn.parentElement;
  if (!item) return;
  const wasOpen = item.classList.contains('open');
  closeAllMenus();
  if (!wasOpen) item.classList.add('open');
}

function switchSidebarTab(paneKey) {
  const key = (paneKey === 'port' || paneKey === 'dsp') ? paneKey : 'box';
  document.querySelectorAll('.sb-tab-btn').forEach(b => {
    const active = b.getAttribute('data-sbtab') === key;
    b.classList.toggle('active', active);
    b.setAttribute('aria-selected', active ? 'true' : 'false');
  });
  document.querySelectorAll('.sb-pane').forEach(p => {
    const active = p.getAttribute('data-sbpane') === key;
    p.classList.toggle('sb-pane--active', active);
    if (active && 'open' in p) p.open = true;
  });
}

function syncSidebarPortTab(hasPort, isPlanar) {
  const btn = document.getElementById('sbTabPortBtn');
  const pane = document.getElementById('portControls');
  if (btn) {
    btn.disabled = !hasPort;
    btn.textContent = isPlanar ? 'Planar' : 'Duto';
    btn.title = hasPort ? (isPlanar ? 'Duto e Canhão Planar' : 'Geometria e Aerodinâmica do Duto') : 'Indisponível para Caixa Selada / Free-Air';
    if (!hasPort && btn.classList.contains('active')) {
      switchSidebarTab('box');
    }
  }
  if (pane) pane.style.display = '';
}

function switchCadSubTab(subKey) {
  const key = (subKey === 'cutsheet' || subKey === 'tools') ? subKey : 'viewport';
  document.querySelectorAll('.cad-sub-btn').forEach(b => {
    const active = b.getAttribute('data-cad-sub') === key;
    b.classList.toggle('active', active);
    b.setAttribute('aria-selected', active ? 'true' : 'false');
  });
  document.querySelectorAll('.cad-subpane').forEach(p => {
    p.classList.toggle('cad-subpane--active', p.getAttribute('data-cad-pane') === key);
  });
  if (key === 'viewport' && typeof updateWoodlock === 'function') {
    updateWoodlock();
  }
}

function openConfigModal(modalId) {
  closeAllMenus();
  closeConfigModals();
  if (modalId === 'modalBox' || modalId === 'modalEnv') {
    const sb = document.getElementById('quickSidebar');
    const tb = document.getElementById('tbToggleSidebar');
    if (sb && sb.classList.contains('collapsed')) {
      sb.classList.remove('collapsed');
      syncSidebarToggleUI(false);
      setTimeout(() => { drawAllCharts(); renderExpanded(); updateWoodlock(); }, 210);
    }
    if (modalId === 'modalEnv') {
      const boxGrp = document.getElementById('grpBoxData');
      if (boxGrp) boxGrp.open = true;
      switchSidebarTab('dsp');
    } else {
      const bt = document.getElementById('boxType')?.value;
      switchSidebarTab((bt === 'bass-reflex' || bt === 'bp4' || bt === 'bp6' || bt === 'planar') ? 'port' : 'box');
    }
    const targetId = (modalId === 'modalEnv') ? 'grpDspThermal' : (document.getElementById('boxType')?.value === 'bass-reflex' ? 'portControls' : 'grpBoxData');
    const grp = document.getElementById(targetId);
    if (grp) {
      grp.open = true;
      if (grp.scrollIntoView) grp.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    return;
  }
  const el = document.getElementById(modalId);
  if (el) {
    if (modalId === 'modalGraphPrefs' && typeof syncPrefsModalUI === 'function') syncPrefsModalUI();
    if (!window._bfLastModalTrigger) window._bfLastModalTrigger = document.activeElement || null;
    el.classList.add('open');
    el.setAttribute('tabindex', '-1');
    const first = el.querySelector('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])');
    if (first && first.focus) first.focus();
    else if (el.focus) el.focus();
  }
}

function closeConfigModals() {
  document.querySelectorAll('.bf-modal-backdrop.open').forEach(m => m.classList.remove('open'));
  if (window._bfLastModalTrigger && window._bfLastModalTrigger.focus) {
    try { window._bfLastModalTrigger.focus(); } catch (focusErr) { console.debug('[BassForge] focus restore:', focusErr); }
  }
  window._bfLastModalTrigger = null;
}

if (typeof document !== 'undefined' && document.addEventListener) {
  document.addEventListener('keydown', ev => {
    if (ev.key !== 'Tab') return;
    const openM = document.querySelector('.bf-modal-backdrop.open');
    if (!openM) return;
    const focusables = Array.from(openM.querySelectorAll('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'));
    if (!focusables.length) return;
    const first = focusables[0], last = focusables[focusables.length - 1];
    if (ev.shiftKey && (document.activeElement === first || document.activeElement === openM)) {
      ev.preventDefault(); last.focus();
    } else if (!ev.shiftKey && document.activeElement === last) {
      ev.preventDefault(); first.focus();
    }
  });
}

function switchModalTab(modalId, paneKey, btnEl) {
  const modal = document.getElementById(modalId);
  if (!modal) return;
  modal.querySelectorAll('.bf-mtab-btn').forEach(b => b.classList.remove('active'));
  if (btnEl) btnEl.classList.add('active');
  modal.querySelectorAll('[data-mpane]').forEach(p => {
    const match = (p.getAttribute('data-mpane') === paneKey);
    p.style.display = match ? (paneKey.startsWith('pref-') ? 'flex' : 'block') : 'none';
  });
  if (modalId === 'modalGraphPrefs' && typeof syncPrefsModalUI === 'function') syncPrefsModalUI();
}

function syncSidebarToggleUI(collapsed) {
  const tb = document.getElementById('tbToggleSidebar');
  const rail = document.getElementById('sidebarEdgeToggle');
  const tip = collapsed ? 'Mostrar Painel Lateral (F9)' : 'Ocultar Painel Lateral (F9)';
  if (tb) {
    tb.classList.toggle('active', !collapsed);
    tb.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
    tb.title = tip;
  }
  if (rail) {
    rail.classList.toggle('is-collapsed', collapsed);
    rail.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
    rail.title = tip;
    const ch = rail.querySelector('.sidebar-rail-chevron');
    if (ch) ch.textContent = collapsed ? '›' : '‹';
  }
}

function toggleQuickSidebar() {
  const sb = document.getElementById('quickSidebar');
  if (!sb) return;
  const collapsed = sb.classList.toggle('collapsed');
  syncSidebarToggleUI(collapsed);
  setTimeout(() => { drawAllCharts(); renderExpanded(); updateWoodlock(); }, 210);
}

function resetCurrentProject() {
  const def = (typeof BF_FACTORY_DEFAULTS !== 'undefined') ? BF_FACTORY_DEFAULTS : null;
  const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = String(v); };
  const setChk = (id, v) => { const el = document.getElementById(id); if (el) el.checked = !!v; };

  setVal('driverPreset', def ? def.preset : 'bfrd01');
  setVal('simNumDrivers', '1');
  setVal('elNumSpk', '1');
  setVal('thermalDeltaT', '0');
  setVal('cabinLen', def ? def.cabinLen : 3.4);
  if (def && def.room) {
    setVal('roomLen', def.room.len);
    setVal('roomWid', def.room.wid);
    setVal('roomHgt', def.room.hgt);
    setVal('roomPlacement', def.room.placement);
    setVal('roomRt60', def.room.rt60);
  }
  if (typeof setLpfEnabled === 'function') setLpfEnabled(false, false);
  setVal('lpfCutoff', def ? def.dsp.lpfCutoff : 80.0);
  setVal('lpfType', def ? def.dsp.lpfType : 'LR24');
  if (typeof setLinkwitzEnabled === 'function') setLinkwitzEnabled(false, false);
  setVal('ltFp', def ? def.dsp.ltFp : 28.0);
  setVal('ltQp', def ? def.dsp.ltQp : 0.707);
  setChk('simApplyAmpLimits', false);
  setChk('simUsePathDelay', false);
  setChk('simApplyZobel', false);
  if (typeof importedRoomGainProfile !== 'undefined' && importedRoomGainProfile && typeof clearImportedRoomGain === 'function') {
    clearImportedRoomGain();
  }

  setVal('wlShape', 'rectangular');
  setVal('wlMountMode', 'normal');
  setVal('wlAngle', '15');
  setVal('wlPortLayout', 'independent');
  setVal('wlPortOffset', '0');
  setVal('wlBattens', '0');
  setVal('wlWheelCut', '0');
  setVal('wlMatrixCols', '1');
  setVal('wlMatrixRows', '1');
  setChk('wlWheelArch', false);
  setChk('wlProtectBar', false);
  ['wlBraceFF', 'wlBraceTB', 'wlBraceLR', 'wlBraceCross', 'wlBraceBaffle', 'wlBraceRear'].forEach(id => setChk(id, false));
  setVal('slotWallThick', '18');
  setVal('triCount', '4');
  setVal('triA', '14');

  if (typeof pinnedCrosshairFreq !== 'undefined') pinnedCrosshairFreq = null;
  if (typeof wlExplodeRatio !== 'undefined') wlExplodeRatio = 0.0;
  if (typeof wlViewMode !== 'undefined') wlViewMode = 'exploded';
  clearSnapshotA();
  loadPreset({ autoDesign: false });
  if (typeof updateElectrical === 'function') updateElectrical();
}

function updateDesktopStatusBar(s) {
  const sel = document.getElementById('driverPreset');
  const dName = sel && sel.selectedIndex >= 0 ? sel.options[sel.selectedIndex].text.split('(')[0].trim() : 'Driver';
  const sbDrv = document.getElementById('sbDriver');
  const sbBox = document.getElementById('sbBox');
  const sbPort = document.getElementById('sbPort');
  const sbEpdr = document.getElementById('sbEpdr');
  const sbTh = document.getElementById('sbThermal');
  if (sbDrv) {
    const fullDrv = `${dName}${s.nDrivers > 1 ? ` (${s.nDrivers}x)` : ''}`;
    sbDrv.textContent = fullDrv;
    sbDrv.title = fullDrv;
  }
  if (sbBox) {
    if (s.boxType === 'bass-reflex') sbBox.textContent = `Dutada ${s.Vb.toFixed(1)}L @ ${s.Fb.toFixed(1)}Hz · F3 ${s.F3.toFixed(1)}Hz`;
    else if (s.boxType === 'bp4') sbBox.textContent = `BP4 VR=${(s.Vr||0).toFixed(0)}L / VF=${s.Vb.toFixed(0)}L @ ${s.Fb.toFixed(1)}Hz`;
    else if (s.boxType === 'bp6') sbBox.textContent = `BP6 Paral. ${(s.FbVr||35).toFixed(0)}/${s.Fb.toFixed(0)}Hz`;
    else if (s.boxType === 'planar') {
      const plMode = currentCurves?.meta?.planarRearMode || 'vented';
      sbBox.textContent = plMode === 'sealed'
        ? `Planar Selada ${s.Vb.toFixed(1)}L · G=${s.planarTunnelMm}mm · F3 ${s.F3.toFixed(1)}Hz`
        : `Planar BR ${s.Vb.toFixed(1)}L @ ${s.Fb.toFixed(1)}Hz · F3 ${s.F3.toFixed(1)}Hz`;
    }
    else if (s.boxType === 'free-air') sbBox.textContent = `Free-Air (Vb→∞) · Fc ${s.fc.toFixed(1)}Hz · F3 ${s.F3.toFixed(1)}Hz`;
    else sbBox.textContent = `Selada ${s.Vb.toFixed(1)}L · Fc ${s.fc.toFixed(1)}Hz · F3 ${s.F3.toFixed(1)}Hz`;
  }
  if (sbPort) {
    const plModeP = currentCurves?.meta?.planarRearMode || 'vented';
    sbPort.textContent = (s.boxType === 'bp6')
      ? `VF ${s.LvCm.toFixed(1)}cm (${s.airVel.toFixed(1)} m/s) · VR ${(s.LvVrCm||0).toFixed(1)}cm (${(s.airVelVr||0).toFixed(1)} m/s)`
      : ((s.boxType === 'bass-reflex' || s.boxType === 'bp4')
          ? `Lv ${s.LvCm.toFixed(1)}cm · ${s.airVel.toFixed(1)} m/s · f₁ ${s.fPipe1.toFixed(0)}Hz`
          : (s.boxType === 'planar'
              ? (plModeP === 'sealed'
                  ? `Selada + Guia G=${s.planarTunnelMm}mm · Pico ${(s.fQuarterWave || 150).toFixed(0)}Hz · λ/2 ${(s.fHalfWave || 300).toFixed(0)}Hz`
                  : `Lv_vent ${s.LvCm.toFixed(1)}cm · ${s.airVel.toFixed(1)} m/s · Pico ${(s.fQuarterWave || 150).toFixed(0)}Hz · λ/2 ${(s.fHalfWave || 300).toFixed(0)}Hz`)
              : (s.boxType === 'free-air' ? `Baffle Infinito` : `Caixa Selada (sem duto)`)));
  }
  if (sbEpdr && currentCurves && currentCurves.meta) {
    const mE = currentCurves.meta;
    const useAssocE = Number.isFinite(mE.assocZScale) && Math.abs(mE.assocZScale - 1.0) > 1e-4 && Number.isFinite(mE.assocEpdrMin);
    const epdrShow = useAssocE ? mE.assocEpdrMin : mE.minEpdrVal;
    const assocTag = (useAssocE && mE.assocLabel) ? ` (${mE.assocLabel})` : '';
    sbEpdr.textContent = `EPDR ${epdrShow.toFixed(2)}Ω${assocTag} @ ${mE.minEpdrFreq.toFixed(0)}Hz`;
  }
  const sbAtmo = document.getElementById('sbAtmo');
  if (sbAtmo && typeof getProjectAtmosphere === 'function') {
    const atmo = getProjectAtmosphere();
    const pHpa = ((atmo.p0_Pa || 101325) / 100).toFixed(2);
    sbAtmo.textContent = `Ar ${atmo.tempC.toFixed(0)}°C · c=${atmo.c.toFixed(2)} m/s · ρ=${atmo.rho.toFixed(4)} kg/m³ · P₀=${pHpa} hPa`;
  }
  if (sbTh) {
    if (s.deltaT > 0) {
      sbTh.style.display = 'inline-flex';
      sbTh.textContent = `ΔT +${s.deltaT}°C (${s.powerCompDb.toFixed(1)} dB)`;
    } else {
      sbTh.style.display = 'none';
    }
  }

  // Atualiza Inspetor Lateral (miniatura SVG + tabela compacta read-only)
  const setTxt = (id, t) => { const e = document.getElementById(id); if (e) e.textContent = t; };
  if (s.EBP != null) setTxt('propEbp', s.EBP.toFixed(1)); // EBP = Fs/Qes: adimensional (ver EQ-MOT-06)
  if (s.alpha != null) setTxt('propAlpha', s.alpha.toFixed(2));
  if (s.F3 != null) setTxt('propF3', s.F3.toFixed(2) + ' Hz');
  if (s.Vtot != null) setTxt('propVtot', s.Vtot.toFixed(2) + ' L');

  const thumbSvg = document.getElementById('boxThumbSvg');
  if (thumbSvg) {
    const svgMap = {
      'bass-reflex': `<svg width="42" height="32" viewBox="0 0 42 32" fill="none"><rect x="2" y="2" width="38" height="28" rx="3" fill="#080d16" stroke="#00d4ff" stroke-width="1.4"/><circle cx="16" cy="16" r="8.5" stroke="#38bdf8" stroke-width="1.4"/><circle cx="16" cy="16" r="3" fill="#00d4ff" fill-opacity="0.3"/><rect x="29" y="6" width="6" height="20" rx="1.5" fill="#10b981" fill-opacity="0.25" stroke="#10b981" stroke-width="1.2"/></svg>`,
      'sealed': `<svg width="42" height="32" viewBox="0 0 42 32" fill="none"><rect x="4" y="2" width="34" height="28" rx="3" fill="#080d16" stroke="#a855f7" stroke-width="1.4"/><circle cx="21" cy="16" r="9" stroke="#c084fc" stroke-width="1.4"/><circle cx="21" cy="16" r="3.2" fill="#a855f7" fill-opacity="0.35"/></svg>`,
      'bp4': `<svg width="42" height="32" viewBox="0 0 42 32" fill="none"><rect x="2" y="2" width="38" height="28" rx="3" fill="#080d16" stroke="#f59e0b" stroke-width="1.4"/><line x1="20" y1="2" x2="20" y2="30" stroke="#f59e0b" stroke-width="1.2"/><circle cx="20" cy="16" r="6" fill="#080d16" stroke="#38bdf8" stroke-width="1.3"/><rect x="31" y="7" width="5" height="18" rx="1" fill="#10b981" fill-opacity="0.3" stroke="#10b981" stroke-width="1.1"/></svg>`,
      'bp6': `<svg width="42" height="32" viewBox="0 0 42 32" fill="none"><rect x="2" y="2" width="38" height="28" rx="3" fill="#080d16" stroke="#ef4444" stroke-width="1.4"/><line x1="21" y1="2" x2="21" y2="30" stroke="#ef4444" stroke-width="1.2"/><circle cx="21" cy="16" r="5.5" fill="#080d16" stroke="#38bdf8" stroke-width="1.3"/><rect x="5" y="8" width="4.5" height="16" rx="1" fill="#f59e0b" fill-opacity="0.3" stroke="#f59e0b" stroke-width="1"/><rect x="32" y="7" width="4.5" height="18" rx="1" fill="#10b981" fill-opacity="0.3" stroke="#10b981" stroke-width="1"/></svg>`,
      'planar': `<svg width="42" height="32" viewBox="0 0 42 32" fill="none"><rect x="2" y="2" width="38" height="28" rx="3" fill="#080d16" stroke="#14b8a6" stroke-width="1.4"/><line x1="15" y1="2" x2="15" y2="30" stroke="#14b8a6" stroke-width="1.2"/><path d="M15 11 L38 4 M15 21 L38 28" stroke="#38bdf8" stroke-width="1.2"/></svg>`,
      'free-air': `<svg width="42" height="32" viewBox="0 0 42 32" fill="none"><rect x="18" y="2" width="6" height="28" rx="1.5" fill="#080d16" stroke="#38bdf8" stroke-width="1.4"/><circle cx="21" cy="16" r="7" stroke="#10b981" stroke-width="1.3"/><path d="M6 16 H13 M29 16 H36" stroke="#94a3b8" stroke-width="1.2" stroke-dasharray="2 2"/></svg>`
    };
    thumbSvg.innerHTML = svgMap[s.boxType] || svgMap['bass-reflex'];
  }
  const titleMap = {
    'bass-reflex': 'Bass-Reflex (4ª Ordem)',
    'sealed': 'Caixa Selada (2ª Ordem)',
    'bp4': 'Band-Pass 4ª (BP4)',
    'bp6': 'Band-Pass 6ª (Paralela)',
    'planar': 'Planar Horn (Dutada + λ/4)',
    'free-air': 'Baffle Infinito (Free-Air)'
  };
  setTxt('thumbBoxTitle', titleMap[s.boxType] || s.boxType);
  setTxt('thumbBoxSub',
    s.boxType === 'bass-reflex' ? `Vb ${s.Vb.toFixed(1)}L · Fb ${s.Fb.toFixed(1)}Hz` :
    s.boxType === 'planar' ? `Vb ${s.Vb.toFixed(1)}L · Fb ${s.Fb.toFixed(1)}Hz · λ/4 ${(s.fQuarterWave||150).toFixed(0)}Hz` :
    s.boxType === 'bp4' ? `VR ${(s.Vr||0).toFixed(0)}L · VF ${s.Vb.toFixed(0)}L @ ${s.Fb.toFixed(0)}Hz` :
    s.boxType === 'bp6' ? `VR ${(s.Vr||0).toFixed(0)}L@${(s.FbVr||35).toFixed(0)} · VF ${s.Vb.toFixed(0)}L@${s.Fb.toFixed(0)}` :
    s.boxType === 'free-air' ? `Vb → ∞ · Qtc=Qts · Fc ${s.fc.toFixed(1)}Hz` :
    `Vb ${s.Vb.toFixed(1)}L · Fc ${s.fc.toFixed(1)}Hz`
  );

  // Diagnóstico Acústico do Transdutor (física Thiele-Small)
  const insBar = document.getElementById('driverInsightsBar');
  if (insBar && s.EBP != null && s.Qts != null) {
    const tips = [];
    if (s.EBP < 50) tips.push('<b>EBP ' + s.EBP.toFixed(0) + '</b>: indicado para Caixa Selada.');
    else if (s.EBP <= 85) tips.push('<b>EBP ' + s.EBP.toFixed(0) + '</b>: apto para Selada ou Bass-Reflex.');
    else tips.push('<b>EBP ' + s.EBP.toFixed(0) + '</b>: indicado para Bass-Reflex (Dutada).');

    if (s.Qts < 0.35) tips.push('<b>Qts ' + s.Qts.toFixed(2) + '</b>: alto amortecimento elétrico.');
    else if (s.Qts <= 0.50) tips.push('<b>Qts ' + s.Qts.toFixed(2) + '</b>: amortecimento equilibrado.');
    else tips.push('<b>Qts ' + s.Qts.toFixed(2) + '</b>: baixo amortecimento (tende a elevar pico).');

    const vWarn = Number.isFinite(s.velWarn) ? s.velWarn : 17.2;
    const vLim = Number.isFinite(s.velLimit) ? s.velLimit : 24.0;
    if (s.boxType === 'bass-reflex' && s.airVel > vLim) {
      tips.push('<span style="color:var(--danger);"><b>Duto ' + s.airVel.toFixed(1) + ' m/s</b> (&gt; 7% Mach): aumente área ou use régua/aeroport.</span>');
    } else if (s.boxType === 'bass-reflex' && s.airVel > vWarn) {
      tips.push('<span style="color:var(--warning);"><b>Duto ' + s.airVel.toFixed(1) + ' m/s</b> (5–7% Mach): aceitável na prática sem HPF.</span>');
    } else if (s.boxType === 'bass-reflex') {
      tips.push('<span style="color:var(--success);"><b>Duto ' + s.airVel.toFixed(1) + ' m/s</b> (≤ 5% Mach · escoamento limpo).</span>');
    }
    const coup = (typeof currentCurves !== 'undefined' && currentCurves?.meta?.coupling) ? currentCurves.meta.coupling : null;
    if (coup && coup.nDrivers >= 2 && Number.isFinite(coup.fHalf)) {
      const chLbl = coup.chamberMode === 'single' ? 'Câmara Única' : 'Câmaras Indep.';
      tips.push(`<span id="insightCouplingChip" title="Acoplamento acústico mútuo (Beranek/Small): +6 dB coerente até λ/2 (d=${(coup.dM * 100).toFixed(0)} cm ${coup.source === 'cad' ? 'CAD' : 'est.'})"><b>Acoplamento ${coup.nDrivers}× (+${coup.gainDb.toFixed(1)} dB · ${chLbl})</b>: ideal ≤ ${coup.fQuarter.toFixed(0)} Hz · λ/2 ~${coup.fHalf.toFixed(0)} Hz</span>`);
    }
    const envTxt = (typeof formatActiveEnvInsight === 'function') ? formatActiveEnvInsight() : '';
    if (envTxt) tips.push('<span id="insightEnvChip" style="color:var(--accent);">' + envTxt + '</span>');
    insBar.innerHTML = tips.map(t => `<span class="insight-chip">${t}</span>`).join('<span style="color:var(--border-strong);">·</span>');
  }
}

function formatActiveEnvInsight() {
  if (typeof importedRoomGainProfile !== 'undefined' && Array.isArray(importedRoomGainProfile) && importedRoomGainProfile.length >= 2) {
    const nm = (typeof importedRoomGainName === 'string' && importedRoomGainName) ? importedRoomGainName : 'Curva Medida';
    return '<b>Ambiente</b>: ' + escapeHtmlStr(nm);
  }
  const env = (typeof getAnalysisEnv === 'function') ? getAnalysisEnv() : 'automotive';
  const atmo = (typeof getProjectAtmosphere === 'function') ? getProjectAtmosphere() : { c: 343.24 };
  if (env === 'architectural') {
    const pl = document.getElementById('roomPlacement')?.value || 'quarter';
    if (pl === 'free') return '<b>PA / Ar Livre</b>: Campo livre (0 dB)';
    const rL = Math.max(2, parseFloat(document.getElementById('roomLen')?.value) || 5.0);
    const rW = Math.max(2, parseFloat(document.getElementById('roomWid')?.value) || 4.0);
    const rH = Math.max(2, parseFloat(document.getElementById('roomHgt')?.value) || 2.7);
    const f1 = atmo.c / (2.0 * Math.max(rL, rW, rH));
    const pLbl = pl === 'corner' ? 'Canto +9dB' : (pl === 'quarter' ? 'Parede+Piso +6dB' : 'Piso/Parede +3dB');
    return `<b>Sala</b>: ${rL.toFixed(1)}×${rW.toFixed(1)}×${rH.toFixed(1)}m · f₁ ${f1.toFixed(1)}Hz (${pLbl})`;
  }
  const cabM = Math.max(0.5, parseFloat(document.getElementById('cabinLen')?.value) || 3.4);
  const f100 = atmo.c / cabM;
  return `<b>Automotivo</b>: Cabine ${cabM.toFixed(1)}m · F100 ${f100.toFixed(0)}Hz`;
}

function updateEnvInsightChip() {
  const el = document.getElementById('insightEnvChip');
  if (el) el.innerHTML = formatActiveEnvInsight();
}

function openWizardModal() {
  openConfigModal('modalWizard');
  updateWizardPreview();
}

function selectWizardGoal(goal, btnEl) {
  activeWizardGoal = goal;
  document.querySelectorAll('[data-wiz-goal]').forEach(b => b.classList.remove('active'));
  if (btnEl) btnEl.classList.add('active');
  updateWizardPreview();
}

function computeWizardPlan() {
  const Fs = Math.max(10, parseFloat(document.getElementById('tsFs').value) || 40);
  const Qes_nom = Math.max(0.05, parseFloat(document.getElementById('tsQes').value) || 0.45);
  const Qms = Math.max(0.5, parseFloat(document.getElementById('tsQms').value) || 7.2);
  const deltaT = Math.max(0, parseFloat(document.getElementById('thermalDeltaT')?.value) || 0);
  const Qes = Qes_nom * (1.0 + 0.00393 * deltaT);
  const VasSingle = Math.max(1.0, parseFloat(document.getElementById('tsVas').value) || 100);
  const PeSingle = Math.max(10, parseFloat(document.getElementById('tsPe').value) || 500);
  const SdSingle = Math.max(10, parseFloat(document.getElementById('tsSd').value) || 500) / 10000.0;
  const Xmax = Math.max(1.0, parseFloat(document.getElementById('tsXmax').value) || 10);
  const nDrivers = Math.max(1, parseInt(document.getElementById('simNumDrivers')?.value) || 1);
  const dia = Math.max(4, parseFloat(document.getElementById('tsDia')?.value) || 12);
  const QL = Math.max(3.0, parseFloat(document.getElementById('qlInput')?.value) || 7);
  const atmo = getProjectAtmosphere();
  const tempC = atmo.tempC;
  const c = atmo.c;
  const rho = (typeof airDensity === 'function') ? airDensity(tempC) : atmo.rho;
  const kVel = Math.sqrt(c / (2.0 * Math.PI * rho));
  const velWarn5 = c * 0.05;
  const velCrit7 = c * 0.07;

  const Qts = (Qms * Qes) / (Qms + Qes);
  const EBP = Fs / Qes;
  const Vas = VasSingle * nDrivers;
  const Pe = PeSingle * nDrivers;
  const Sd = SdSingle * nDrivers;
  const override = document.getElementById('wizBoxOverride')?.value || 'auto';
  const portPref = document.getElementById('wizPortPref')?.value || 'round';
  const planarRearMode = (document.getElementById('wlPlanarRearMode')?.value === 'sealed') ? 'sealed' : 'vented';
  const g = activeWizardGoal || 'optimum';

  let boxType = override;
  if (boxType === 'auto') {
    if (EBP < 50 && Qts > 0.50 && (g === 'optimum' || g === 'attack')) boxType = 'sealed';
    else if (g === 'spl' && EBP >= 85 && Qts <= 0.42) boxType = 'bp6';
    else if (g === 'trio' && EBP >= 75) boxType = 'planar';
    else boxType = 'bass-reflex';
  }

  const goalMap = {
    optimum: { profile: 'musical', kVol: 1.00, kFb: 1.00, vel: velWarn5, label: 'Equilibrado (Flat)' },
    lowbass: { profile: 'subgrave', kVol: 1.00, kFb: 1.00, vel: velWarn5 * 0.88, label: 'Subgrave Estendido' },
    attack:  { profile: 'musical', kVol: 0.86, kFb: 1.08, vel: velWarn5, label: 'Ataque / Transiente' },
    trio:    { profile: 'spl', kVol: 0.88, kFb: 1.15, vel: velCrit7 * 0.92, label: 'Trio (70–110 Hz)' },
    subext:  { profile: 'subgrave', kVol: 1.08, kFb: 0.92, vel: velWarn5 * 0.90, label: 'Subgrave Profundo (30–40 Hz)', warn: '⚠ Sintonia dedicada a subgrave (30–40 Hz); inadequada para resposta musical plena.' },
    spl:     { profile: 'spl', kVol: 1.00, kFb: 1.06, vel: velCrit7 * 0.95, label: 'SPL Máximo (Pico)', warn: '⚠ Perfil de pico estreito com ganho elevado na sintonia.' }
  };
  const cfg = goalMap[g] || goalMap.optimum;
  const warnNote = cfg.warn || '';
  const minVbByDia = nDrivers * (dia >= 21 ? 140 : (dia >= 18 ? 115 : (dia >= 15 ? 65 : (dia >= 12 ? 30 : (dia >= 10 ? 16 : (dia >= 8 ? 8 : 4))))));

  const synth = (typeof synthesizeOptimalEnclosure === 'function')
    ? synthesizeOptimalEnclosure({ Fs, Qes, Qms, Qts, Vas, QL, nDrivers, dia, tempC, boxType, planarRearMode, profile: cfg.profile })
    : { Vb: Vas * 0.8, Vr: Vas * 0.5, Fb: Fs, FbVr: Math.max(20, Fs * 0.85), velTarget: velWarn5, alignTag: boxType };

  let Vb = synth.Vb;
  let Vr = synth.Vr || 0;
  let Fb = synth.Fb;
  let FbVr = synth.FbVr || 0;
  let hpf = Math.max(18, Math.round(Fs * 0.72));
  let portType = portPref;
  let numDucts = 2, ductDia = 4.0, slotW = 35.0, slotH = 6.0, triCount = 4, triA = 14.0, triB = 14.0;
  let LvCm = 0, airVel = 0, fPipe1 = 0, f3Est = 0, alignDesc = '';
  const keepAutoTune = false;
  const isPlanarSealed = (boxType === 'planar' && planarRearMode === 'sealed');

  if (boxType === 'sealed' || isPlanarSealed) {
    Vb = Math.max(Math.max(10, minVbByDia * 0.55), Math.round(synth.Vb * cfg.kVol * 10) / 10);
    const fc = Fs * Math.sqrt(1 + Vas / Vb);
    const qtcActual = Qts * Math.sqrt(1 + Vas / Vb);
    if (typeof analyzeTransferAlignment === 'function') {
      const ev = analyzeTransferAlignment({ boxType: 'sealed', Fs, Qts, alpha: Vas / Vb, QL });
      if (ev && ev.f3Exact > 0) f3Est = ev.f3Exact;
    }
    if (!(f3Est > 0)) f3Est = fc;
    hpf = Math.max(18, Math.round(fc * (boxType === 'planar' ? 0.65 : 0.45)));
    alignDesc = `${boxType === 'planar' ? 'Planar Selada + λ/4' : 'Caixa Selada'} · ${cfg.label} (Qtc=${qtcActual.toFixed(2)}, Fc=${fc.toFixed(1)} Hz)`;
  } else {
    let brEvalRef = null;
    if (boxType === 'bp4') {
      Vr = Math.max(15, Math.round((synth.Vr || Vb * 0.85) * cfg.kVol * 10) / 10);
      Vb = Math.max(15, Math.round(synth.Vb * cfg.kVol * 10) / 10);
      const fcR = Fs * Math.sqrt(1.0 + Vas / Vr);
      Fb = Math.round(Math.max(30, synth.Fb * cfg.kFb) * 100) / 100;
      hpf = Math.max(22, Math.round(fcR * 0.68));
      alignDesc = `BP4 (VR=${Vr.toFixed(0)}L / VF=${Vb.toFixed(0)}L) · ${cfg.label}`;
    } else if (boxType === 'bp6') {
      Vr = Math.max(20, Math.round((synth.Vr || Vb * 0.9) * cfg.kVol * 10) / 10);
      Vb = Math.max(15, Math.round(synth.Vb * cfg.kVol * 10) / 10);
      FbVr = Math.round(Math.max(18, (synth.FbVr || Fs * 0.85) * (g === 'subext' ? 0.92 : 1.0)) * 10) / 10;
      Fb = Math.round(Math.max(FbVr * 1.55, synth.Fb * cfg.kFb) * 100) / 100;
      hpf = Math.max(20, Math.round(FbVr * 0.78));
      alignDesc = `BP6 Paralela (${FbVr.toFixed(1)}/${Fb.toFixed(1)} Hz) · ${cfg.label}`;
    } else {
      Vb = Math.max(Math.max(minVbByDia, Vas * 0.28), Math.round(synth.Vb * cfg.kVol * 10) / 10);
      Fb = Math.round(Math.max(20, Math.min(Fs * 1.35, synth.Fb * cfg.kFb)) * 100) / 100;
      if (g === 'subext') Fb = Math.round(Math.min(40, Math.max(26, Fb)) * 100) / 100;
      hpf = Math.max(20, Math.round(Fb * 0.76));
      if (typeof analyzeTransferAlignment === 'function') {
        const hpfTypeNow = document.getElementById('hpfType')?.value || 'LR24';
        const ReWiz = Math.max(0.2, (parseFloat(document.getElementById('tsRe')?.value) || 4.0) * (1.0 + 0.00393 * deltaT));
        const LeWiz = Math.max(0, parseFloat(document.getElementById('tsLe')?.value) || 0);
        const leExpWiz = Math.max(0.40, Math.min(1.0, parseFloat(document.getElementById('tsLeExp')?.value) || 1.0));
        const brEvalArgs = { boxType: 'bass-reflex', Fs, Qts, Qes, Qms, Re: ReWiz, Le_mH: LeWiz, leExp: leExpWiz, alpha: Vas / Vb, Fb, QL, Vas, Sd_m2: Sd, Pe, rho, c, hpfHz: hpf, hpfType: hpfTypeNow };
        brEvalRef = analyzeTransferAlignment(brEvalArgs);
        if (boxType === 'bass-reflex' && brEvalRef && brEvalRef.maxXpkMm > Xmax * 1.02) {
          const hpfMax = Math.max(hpf, Math.round(Fb * 0.95));
          while (hpf < hpfMax && brEvalRef && brEvalRef.maxXpkMm > Xmax * 1.02) {
            hpf += 1;
            brEvalArgs.hpfHz = hpf;
            brEvalRef = analyzeTransferAlignment(brEvalArgs);
          }
        }
        if (brEvalRef && brEvalRef.f3Exact > 0) f3Est = brEvalRef.f3Exact;
      }
      alignDesc = `${boxType === 'planar' ? 'Planar Horn (Dutada + λ/4)' : 'Bass-Reflex'} · ${cfg.label}`;
    }

    const no_frac = (4.0 * Math.PI * Math.PI / Math.pow(c, 3)) * (Math.pow(Fs, 3) * (Vas / 1000.0) / Qes);
    const hasExactMaxUp = (boxType === 'bass-reflex' && brEvalRef && Number.isFinite(brEvalRef.maxUp) && brEvalRef.maxUp > 0);
    const calcPortVel = (spM2) => hasExactMaxUp
      ? (brEvalRef.maxUp / Math.max(1e-6, spM2))
      : ((kVel * Math.sqrt(no_frac * Pe)) / (Math.max(1e-6, spM2) * Math.max(10.0, Fb)));
    const spMinLaminarM2 = hasExactMaxUp
      ? (brEvalRef.maxUp / Math.max(8.0, cfg.vel))
      : ((kVel * Math.sqrt(no_frac * Pe)) / (Math.max(8.0, cfg.vel) * Math.max(10.0, Fb)));
    const spMinM2 = Math.max(0.8 * Fb * Sd * (Xmax / 1000.0), spMinLaminarM2);
    const spMinCm2 = spMinM2 * 10000.0;

    const isSlotP = (portPref === 'slot_wall');
    const estAcm = isSlotP
      ? Math.max(22, (dia * 2.54 * 1.06 + 3.0) * (nDrivers > 1 ? 1.9 : 1.0))
      : Math.max(24, (dia * 2.54 * 1.06 + 13.0) * (nDrivers > 1 ? 1.85 : 1.0));
    const estBcm = isSlotP
      ? Math.max(22, dia * 2.54 * 1.06 + 7.5)
      : Math.max(20, dia * 2.54 * 1.06 + 3.5);
    const estCcm = (Vb * 1000.0) / Math.max(100, estAcm * estBcm);
    const maxSafeLv = Math.min(48.0, Math.max(12.0, estCcm - 5.5));
    const portLayoutNow = document.getElementById('wlPortLayout')?.value || 'standard';
    const isIndepDual = (boxType === 'bass-reflex' && nDrivers === 2 && portLayoutNow !== 'center_shared');

    if (portPref === 'triangle' && boxType === 'bass-reflex') {
      portType = 'triangle';
      triCount = Math.max(1, Math.min(4, parseInt(document.getElementById('triCount')?.value) || 4));
      const nTriTotal = triCount * (nDrivers === 2 ? 2 : 1);
      const wTri = 2.0 * Math.PI * Fb;
      const aCT = (c * c) / (wTri * wTri * (Vb / 1000.0));
      const bCT = (portEndCorrection('triangle') * 2.0) / Math.sqrt(Math.PI * nTriTotal);
      const uMaxT = (bCT + Math.sqrt(bCT * bCT + 4.0 * aCT * (maxSafeLv / 100.0))) / (2.0 * aCT);
      const spMaxTriCm2 = Math.max(20.0, uMaxT * uMaxT * 10000.0);
      const spTriTarget = Math.min(spMaxTriCm2, Math.max(20.0, spMinCm2));
      let leg = Math.max(1.5, Math.min(26, Math.round(Math.sqrt((2.0 * spTriTarget) / nTriTotal) * 2) / 2));
      const aCurMm = estAcm * 10, bCurMm = estBcm * 10;
      const tCurMm = parseFloat(document.getElementById('wlThickness')?.value) || 18;
      const bayW = nDrivers === 2 ? Math.max(100, (aCurMm - tCurMm) * 0.5) : aCurMm;
      const bayL = Math.min(bayW, bCurMm);
      const rCut = dia * 25.4 * 0.46;
      const capLegAabb = Math.max(1.5, Math.floor((bayL - Math.SQRT2 * (rCut + 6) - tCurMm * Math.SQRT2) / 5) * 0.5);
      const brSpec = (typeof getTopologySpec === 'function') ? getTopologySpec('bass-reflex') : null;
      const capLegSpec = (brSpec && typeof brSpec.maxTriangleLegCm === 'function')
        ? brSpec.maxTriangleLegCm({ A_mm: aCurMm, B_mm: bCurMm, t_mm: tCurMm, nDrivers, flangeOD_mm: dia * 25.4 + 28 })
        : Infinity;
      leg = Math.min(leg, capLegSpec, capLegAabb);
      triA = leg; triB = leg;
      const pg = computePortGeometry({ portType, triCount: nTriTotal, triA, triB, Fb, Vb, c });
      LvCm = pg.LvCm; fPipe1 = pg.fPipe1;
      airVel = calcPortVel(pg.Sp);
    } else if (portPref === 'slot_wall') {
      portType = 'slot_wall';
      const slotOrientNow = document.getElementById('wlSlotOrient')?.value || 'vertical';
      const spanCm = (slotOrientNow === 'vertical') ? estBcm : (isIndepDual ? estAcm * 0.5 : estAcm);
      slotW = Math.max(10, Math.min(80, Math.round(spanCm * 2) / 2));
      const kEnd = portEndCorrection('slot_wall');
      const w = 2.0 * Math.PI * Fb;
      const aC = (c * c) / (w * w * (Vb / 1000.0));
      const bC = kEnd * 2.0 / Math.sqrt(Math.PI);
      const uMax = (bC + Math.sqrt(bC * bC + 4.0 * aC * (maxSafeLv / 100.0))) / (2.0 * aC);
      const spMaxCm2 = uMax * uMax * 10000.0;
      const spTarget = Math.min(spMaxCm2, Math.max(20.0, spMinCm2));
      slotH = Math.max(1.5, Math.min(18, Math.round((spTarget / slotW) * 10) / 10));
      let pg = computePortGeometry({ portType, slotW, slotH, slotWallThick: 18, Fb, Vb, c });
      const shMaxPhys = Math.min(26, Math.max(18, Math.floor(estBcm * 0.42 * 2) / 2));
      while (pg.LvCm < 2.8 && slotH < shMaxPhys) {
        slotH = +(slotH + 0.5).toFixed(1);
        pg = computePortGeometry({ portType, slotW, slotH, slotWallThick: 18, Fb, Vb, c });
      }
      LvCm = pg.LvCm; fPipe1 = pg.fPipe1;
      airVel = calcPortVel(pg.Sp);
    } else {
      portType = 'round';
      const candidates = [[1, 2], [2, 2], [1, 2.5], [1, 3], [2, 2.5], [2, 3], [1, 4], [1, 5], [1, 6], [2, 4], [2, 5], [3, 4], [2, 6], [3, 5], [1, 8], [3, 6]];
      let tier1 = null, tier1b = null, tier2 = null, tier3 = null;
      for (const [tryN, tryD] of candidates) {
        if (isIndepDual && tryN % 2 !== 0) continue;
        const pg = computePortGeometry({ portType: 'round', numDucts: tryN, ductDia: tryD, ductThick: 1.5, Fb, Vb, c });
        const vel = calcPortVel(pg.Sp);
        if (pg.LvCm >= 4.5 && pg.LvCm <= maxSafeLv && vel <= cfg.vel * 1.08) {
          tier1 = [tryN, tryD, vel, pg];
          break;
        }
        if (pg.LvCm >= 4.5 && pg.LvCm <= maxSafeLv && vel <= velCrit7) {
          if (!tier1b || vel < tier1b[2]) tier1b = [tryN, tryD, vel, pg];
        }
        if (pg.LvCm >= 3.0 && pg.LvCm <= maxSafeLv) {
          if (!tier2 || vel < tier2[2]) tier2 = [tryN, tryD, vel, pg];
        } else if (pg.LvCm >= 2.0) {
          if (!tier3 || pg.LvCm < tier3[3].LvCm) tier3 = [tryN, tryD, vel, pg];
        }
      }
      const chosen = tier1 || tier1b || tier2 || tier3;
      if (chosen) {
        numDucts = chosen[0];
        ductDia = chosen[1];
        airVel = chosen[2];
        LvCm = chosen[3].LvCm;
        fPipe1 = chosen[3].fPipe1;
      } else {
        const pg = computePortGeometry({ portType: 'round', numDucts, ductDia, ductThick: 1.5, Fb, Vb, c });
        LvCm = pg.LvCm; fPipe1 = pg.fPipe1;
        airVel = calcPortVel(pg.Sp);
      }
    }
  }

  const velPctMach = (airVel / Math.max(1, c)) * 100.0;
  return { boxType, Vb, Vr, Fb, FbVr, hpf, portType, numDucts, ductDia, slotW, slotH, triCount, triA, triB, LvCm, airVel, velPctMach, fPipe1, f3Est, EBP, Qts, nDrivers, alignDesc, warnNote, keepAutoTune };
}

function updateWizardPreview() {
  activeWizardPlan = computeWizardPlan();
  const p = activeWizardPlan;
  const drvEl = document.getElementById('wizDriverSummary');
  const prevEl = document.getElementById('wizPreviewBox');
  const sel = document.getElementById('driverPreset');
  const dName = sel && sel.selectedIndex >= 0 ? sel.options[sel.selectedIndex].text : 'Driver Atual';
  if (drvEl) {
    const ebpVerdict = p.EBP < 50 ? 'Indicado para Selada ou BP4' : (p.EBP <= 85 ? 'Apto para Dutada, BP4 ou Planar' : 'Indicado para Dutada, BP6 ou Planar');
    drvEl.innerHTML =
      `<div><b>Transdutor:</b> ${escapeHtmlStr(dName)} (${p.nDrivers}x)</div>` +
      `<div><b>Diagnóstico EBP:</b> <span style="color:var(--accent);font-weight:700;">${p.EBP.toFixed(1)}</span> | <b>Qts:</b> ${p.Qts.toFixed(3)} → <span style="color:var(--success);">${ebpVerdict}</span></div>`;
  }
  if (prevEl) {
    const f3Txt = (p.f3Est > 0) ? ` | <b>F3:</b> ${p.f3Est.toFixed(1)} Hz` : '';
    const isSealedPreview = (p.boxType === 'sealed' || (p.boxType === 'planar' && document.getElementById('wlPlanarRearMode')?.value === 'sealed'));
    if (isSealedPreview) {
      prevEl.innerHTML =
        `<div><b>Alinhamento:</b> ${p.alignDesc}</div>` +
        `<div><b>Volume Útil (Vb):</b> <span style="color:var(--text-main);font-weight:700;">${p.Vb.toFixed(1)} L</span>${f3Txt} | <b>HPF recomendado:</b> ${p.hpf} Hz</div>` +
        (p.warnNote ? `<div style="color:var(--warning);margin-top:4px;">${p.warnNote}</div>` : '');
    } else {
      const dutoTxt = p.portType === 'triangle'
        ? `${p.triCount}× Triângulo ${p.triA}×${p.triB} cm (Lv = ${p.LvCm.toFixed(1)} cm)`
        : (p.portType === 'slot_wall'
          ? `Duto Régua em Parede ${p.slotW}×${p.slotH} cm (Lv = ${p.LvCm.toFixed(1)} cm)`
          : `${p.numDucts}× Cilíndrico ${p.ductDia}" (Lv = ${p.LvCm.toFixed(1)} cm)`);
      const machColor = p.velPctMach > 7.0 ? 'var(--danger)' : (p.velPctMach > 5.0 ? 'var(--warning)' : 'var(--success)');
      prevEl.innerHTML =
        `<div><b>Alinhamento:</b> ${p.alignDesc}</div>` +
        `<div><b>Volume &amp; Sintonia:</b> <span style="color:var(--text-main);font-weight:700;">${(p.boxType==='bp4'||p.boxType==='bp6') ? `VR=${p.Vr.toFixed(1)}L / VF=${p.Vb.toFixed(1)}L` : `Vb=${p.Vb.toFixed(1)}L`} @ Fb=${p.Fb.toFixed(1)} Hz</span>${f3Txt} | <b>HPF:</b> ${p.hpf} Hz</div>` +
        `<div><b>Duto:</b> ${dutoTxt}</div>` +
        `<div><b>Aerodinâmica:</b> Vel. Ar = <b style="color:${machColor};">${p.airVel.toFixed(1)} m/s (${p.velPctMach.toFixed(1)}% Mach)</b> | Ressonância de tubo f₁ = <b>${p.fPipe1.toFixed(0)} Hz</b></div>` +
        (p.warnNote ? `<div style="color:var(--warning);margin-top:4px;">${p.warnNote}</div>` : '');
    }
  }
}

function applyWizardRecommendation() {
  if (!activeWizardPlan) activeWizardPlan = computeWizardPlan();
  const p = activeWizardPlan;
  if (typeof autoDesignExactFb !== 'undefined') autoDesignExactFb = null;
  if (typeof autoDesignVbRef !== 'undefined') autoDesignVbRef = null;
  if (typeof lastActiveTopology !== 'undefined') lastActiveTopology = p.boxType;

  document.getElementById('boxType').value = p.boxType;
  if (typeof sanitizeTopologyState === 'function') sanitizeTopologyState(p.boxType);

  document.getElementById('vbInput').value = p.Vb;
  const vbR = document.getElementById('vbRange');
  if (vbR) {
    if (p.Vb > parseFloat(vbR.max)) vbR.max = Math.ceil(p.Vb * 1.3);
    if (p.Vb < parseFloat(vbR.min)) vbR.min = Math.max(5, Math.floor(p.Vb * 0.7));
    vbR.value = p.Vb;
  }
  document.getElementById('hpfCutoff').value = p.hpf;
  if (p.boxType === 'bp4' || p.boxType === 'bp6') {
    const vrEl = document.getElementById('vrInput');
    if (vrEl) { vrEl.value = p.Vr; if (typeof syncSliderRange === 'function') syncSliderRange('vrRange', p.Vr, 5); }
    if (p.boxType === 'bp6') {
      const fbVrEl = document.getElementById('fbVrInput');
      if (fbVrEl) { fbVrEl.value = p.FbVr; if (typeof syncSliderRange === 'function') syncSliderRange('fbVrRange', p.FbVr, 15); }
    }
  }
  const isPlanarVentedApply = (p.boxType === 'planar' && document.getElementById('wlPlanarRearMode')?.value !== 'sealed');
  if (p.boxType === 'bass-reflex' || p.boxType === 'bp4' || p.boxType === 'bp6' || isPlanarVentedApply) {
    document.getElementById('fbInput').value = p.Fb;
    syncSliderRange('fbRange', p.Fb, 10);
    document.getElementById('portType').value = p.portType;
    if (p.portType === 'triangle') {
      document.getElementById('triCount').value = p.triCount;
      document.getElementById('triA').value = p.triA;
      document.getElementById('triB').value = p.triB;
    } else if (p.portType === 'slot_wall') {
      document.getElementById('slotW').value = p.slotW;
      document.getElementById('slotH').value = p.slotH;
    } else {
      document.getElementById('numDucts').value = p.numDucts;
      document.getElementById('ductDia').value = p.ductDia;
    }
    setTuningMode(false);
  } else {
    recalculate();
  }

  const xmaxVal = parseFloat(document.getElementById('tsXmax')?.value);
  if (typeof setHpfEnabled === 'function') {
    setHpfEnabled(false, false);
    let wizHpfPlan = null;
    if (typeof computeOptimalHpfHz === 'function') {
      wizHpfPlan = computeOptimalHpfHz(p.boxType, p.Fb, p.FbVr, currentCurves?.meta?.fc || p.Fb, xmaxVal, {
        fcR: currentCurves?.meta?.bpMetrics?.fcR || 0
      });
      if (wizHpfPlan && wizHpfPlan.needed && (wizHpfPlan.hpfSelected !== null || wizHpfPlan.hpfCandidate !== null)) {
        const hpfEl = document.getElementById('hpfCutoff');
        if (hpfEl) hpfEl.value = String(wizHpfPlan.hpfSelected !== null ? wizHpfPlan.hpfSelected : wizHpfPlan.hpfCandidate);
        setHpfEnabled(true, false);
      }
    }
    recalculate();
    if (currentCurves && currentCurves.meta && wizHpfPlan) {
      currentCurves.meta.hpfStatus = wizHpfPlan.hpfStatus;
      currentCurves.meta.hpfTuple = wizHpfPlan.hpfTuple;
      const maxXpkW = Array.isArray(currentCurves.G8_ConeExcursion) ? Math.max(...currentCurves.G8_ConeExcursion) : 0;
      const xOkW = Number.isFinite(xmaxVal) && xmaxVal > 0 && maxXpkW <= xmaxVal;
      const feasW = (p.boxType === 'planar') ? 'UNVERIFIED'
        : ((wizHpfPlan.hpfStatus === 'UNVERIFIED' || !(Number.isFinite(xmaxVal) && xmaxVal > 0)) ? 'UNVERIFIED'
          : ((wizHpfPlan.hpfStatus === 'FEASIBLE' && xOkW) ? 'FEASIBLE' : 'INFEASIBLE'));
      currentCurves.meta.feasibilityStatus = feasW;
      currentCurves.meta.buildApproval = (feasW === 'FEASIBLE') ? 'APPROVED_FOR_BUILD' : 'REJECTED_FOR_BUILD';
      currentCurves.meta.integralProtectionOk = (feasW === 'FEASIBLE');
    }
  }

  if (typeof autofixWoodlockGeometry === 'function') {
    autofixWoodlockGeometry(`wizard ${p.boxType}`, { resetToMin: true });
    if (p.boxType === 'bass-reflex' && document.getElementById('portType')?.value === 'slot_wall' && typeof syncSlotWidthToBoxSpan === 'function' && syncSlotWidthToBoxSpan()) {
      recalculate();
      updateWoodlock();
    }
  }
  closeConfigModals();
}

function openChartContextMenu(e, chartId) {
  e.preventDefault();
  closeAllMenus();
  ctxTargetChartId = chartId || 'G4';
  const menu = document.getElementById('chartContextMenu');
  const clrBtn = document.getElementById('ctxClearA');
  if (!menu) return;
  if (clrBtn) clrBtn.style.display = referenceSnapshot ? 'flex' : 'none';
  menu.classList.add('open');
  const mx = Math.min(window.innerWidth - 235, e.clientX);
  const my = Math.min(window.innerHeight - 210, e.clientY);
  menu.style.left = Math.max(8, mx) + 'px';
  menu.style.top = Math.max(8, my) + 'px';
}

function closeChartContextMenu() {
  const menu = document.getElementById('chartContextMenu');
  if (menu) menu.classList.remove('open');
}

function ctxAction(action) {
  closeChartContextMenu();
  if (action === 'expand') openExpandedChart(ctxTargetChartId);
  else if (action === 'freezeA') captureSnapshotA();
  else if (action === 'clearA') clearSnapshotA();
  else if (action === 'autoScale') toggleChartOpt('autoScaleY');
  else if (action === 'prefs') openConfigModal('modalGraphPrefs');
  else if (action === 'exportPng') {
    const sel = document.getElementById('expandedSelect');
    const ov = document.getElementById('expandedOverlay');
    const prevOv = ov ? ov.value : null;
    if (sel) sel.value = ctxTargetChartId;
    if (ov) ov.value = 'none';
    exportExpandedPNG();
    if (ov && prevOv !== null) ov.value = prevOv;
  }
}

document.addEventListener('change', e => {
  const id = e && e.target && e.target.id;
  if (!id || typeof bumpProjectStateRev !== 'function') return;
  if (/^(ts|simNumDrivers)/.test(id)) bumpProjectStateRev('driver');
  else if (id === 'tempInput') bumpProjectStateRev('simRef');
  else if (/^(vbInput|vrInput|fbInput|fbVrInput|qlInput|portType|numDucts|ductDia|slotW|slotH|triCount|triA|triB|wlPlanar)/.test(id)) bumpProjectStateRev('alignment');
  else if (/^(el|simApplyAmpLimits)/.test(id)) bumpProjectStateRev('limits');
  else if (/^(hpfCutoff|hpfType|lpfCutoff|lpfType|ltFp|ltQp|thermalDeltaT)/.test(id)) bumpProjectStateRev('protection');
  else if (/^(cabinLen|room)/.test(id)) bumpProjectStateRev('env');
  else if (/^(wlWidthA|wlHeightB|wlThickness|wlShape|wlMountMode|wlBrace|wlBattens|wlWheel)/.test(id)) bumpProjectStateRev('cad_constructive');
});

document.addEventListener('click', e => {
  if (!e.target.closest || (!e.target.closest('.menu-item') && !e.target.closest('#chartContextMenu'))) {
    closeAllMenus();
  }
});

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    closeAllMenus();
    closeConfigModals();
    if (pinnedCrosshairFreq != null) {
      pinnedCrosshairFreq = null;
      drawAllCharts();
      renderExpanded();
    }
    return;
  }
  if (e.ctrlKey && e.key.toLowerCase() === 's') { e.preventDefault(); exportProjectJson(); return; }
  if (e.ctrlKey && e.key.toLowerCase() === 'o') { e.preventDefault(); document.getElementById('projJsonInput')?.click(); return; }
  if (e.ctrlKey && e.key.toLowerCase() === 'n') { e.preventDefault(); resetCurrentProject(); return; }
  if (e.ctrlKey && e.key.toLowerCase() === 'p') { e.preventDefault(); printBuildPackA4(); return; }
  if (e.key === 'F1') { e.preventDefault(); openConfigModal('modalShortcuts'); return; }
  if (e.key === 'F2') { e.preventDefault(); openConfigModal('modalDriver'); return; }
  if (e.key === 'F3') { e.preventDefault(); openConfigModal('modalBox'); return; }
  if (e.key === 'F4') { e.preventDefault(); openConfigModal('modalEnv'); return; }
  if (e.key === 'F6') { e.preventDefault(); openWizardModal(); return; }
  if (e.key === 'F7') { e.preventDefault(); openConfigModal('modalGraphPrefs'); return; }
  if (e.key === 'F8') { e.preventDefault(); captureSnapshotA(); return; }
  if (e.key === 'F9') { e.preventDefault(); toggleQuickSidebar(); return; }
  const tag = (e.target && e.target.tagName) || '';
  if (['INPUT', 'SELECT', 'TEXTAREA'].includes(tag)) return;
  if (e.key === '1') switchTab('grid');
  else if (e.key === '2') switchTab('expanded');
  else if (e.key === '3') switchTab('woodlock');
  else if (e.key === '4') switchTab('electrical');
  else if (e.key === '5') switchTab('audit');
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault();
    const fMin = chartOpts.fMin || 5;
    const fMax = chartOpts.fMax || 1000;
    const dir = (e.key === 'ArrowRight') ? 1 : -1;
    if (pinnedCrosshairFreq == null) {
      const m = (currentCurves && currentCurves.meta) || {};
      const seed = m.Fb || m.fc || m.Fs || Math.sqrt(fMin * fMax);
      pinnedCrosshairFreq = Math.min(fMax, Math.max(fMin, seed));
    } else if (e.ctrlKey || e.altKey) {
      pinnedCrosshairFreq = Math.min(fMax, Math.max(fMin, +(pinnedCrosshairFreq + dir * 0.1).toFixed(2)));
    } else {
      const frac = e.shiftKey ? 0.05 : 0.01;
      const factor = Math.pow(fMax / fMin, frac);
      pinnedCrosshairFreq = Math.min(fMax, Math.max(fMin, dir > 0 ? pinnedCrosshairFreq * factor : pinnedCrosshairFreq / factor));
    }
    drawAllCharts();
    renderExpanded();
  } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
    const expTab = document.getElementById('tabExpanded');
    const sel = document.getElementById('expandedSelect');
    if (expTab && expTab.style.display === 'flex' && sel && sel.options.length > 0) {
      e.preventDefault();
      const len = sel.options.length;
      const cur = sel.selectedIndex >= 0 ? sel.selectedIndex : 0;
      const delta = (e.key === 'ArrowDown') ? 1 : -1;
      sel.selectedIndex = (cur + delta + len) % len;
      renderExpanded();
    }
  } else if ((e.key === 'Home' || e.key === 'End') && pinnedCrosshairFreq != null) {
    e.preventDefault();
    pinnedCrosshairFreq = (e.key === 'Home') ? (chartOpts.fMin || 5) : (chartOpts.fMax || 1000);
    drawAllCharts();
    renderExpanded();
  }
});

let _bfResizeTimer = null;
function scheduleViewportRedraw() {
  if (_bfResizeTimer) clearTimeout(_bfResizeTimer);
  _bfResizeTimer = setTimeout(() => {
    requestAnimationFrame(() => {
      drawAllCharts();
      renderExpanded();
      updateWoodlock();
    });
  }, 60);
}

window.onload = () => { initUI(); initBassForgePwaShell(); };
window.addEventListener('resize', scheduleViewportRedraw);
document.addEventListener('fullscreenchange', () => {
  const btnFs = document.getElementById('btnFullscreen');
  if (btnFs) btnFs.textContent = document.fullscreenElement ? 'Sair Tela Cheia' : 'Tela Cheia';
  scheduleViewportRedraw();
});

let _bfDeferredInstallPrompt = null;
function initBassForgePwaShell() {
  const isSecureApp = location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  const btnUpdate = document.getElementById('btnPwaUpdate');
  let remoteVerLabel = '';
  const markUpdateReady = (ver) => {
    if (ver) remoteVerLabel = ver;
    const helpTrig = document.getElementById('menuAjudaTrigger');
    if (helpTrig && helpTrig.classList) helpTrig.classList.add('has-update-dot');
    if (!btnUpdate) return;
    if (btnUpdate.classList) btnUpdate.classList.add('pwa-update-ready');
    btnUpdate.textContent = remoteVerLabel ? `Atualizar v${remoteVerLabel} ●` : 'Atualizar ●';
  };
  let swReg = null;
  let reloading = false;
  if (isSecureApp && 'serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').then((reg) => {
      swReg = reg;
      if (reg.waiting && navigator.serviceWorker.controller) markUpdateReady();
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        if (!nw) return;
        nw.addEventListener('statechange', () => {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) markUpdateReady();
        });
      });
    }).catch((err) => {
      console.warn('[BassForge PWA] Falha ao registrar Service Worker:', err);
    });
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (reloading) return;
      reloading = true;
      window.location.reload();
    });
  }
  const BF_APP_VERSION = '{{APP_VERSION}}';
  const fetchRemoteVersion = async () => {
    let ver = '';
    try {
      const r = await fetch('./version.json', { cache: 'no-store' });
      if (r.ok) {
        const d = await r.json();
        if (d && d.version) ver = String(d.version).trim();
      }
    } catch (err) { console.warn('[BassForge PWA Version]', err); }
    let headTag = '';
    try {
      const res = await fetch('./index.html', { method: 'HEAD', cache: 'no-store' });
      headTag = res.headers.get('etag') || res.headers.get('last-modified') || '';
    } catch (err) { console.warn('[BassForge PWA HEAD]', err); }
    const tag = [ver, headTag].filter(Boolean).join('|');
    return { version: ver, tag };
  };
  if (isSecureApp && btnUpdate && typeof btnUpdate.addEventListener === 'function') {
    btnUpdate.style.display = '';
    const savedTag = localStorage.getItem('bf_app_version_tag') || '';
    fetchRemoteVersion().then(({ version, tag }) => {
      if (version && version !== BF_APP_VERSION) { markUpdateReady(version); return; }
      if (!tag) return;
      if (!savedTag) localStorage.setItem('bf_app_version_tag', tag);
      else if (tag !== savedTag) markUpdateReady(version);
    }).catch((err) => { console.warn('[BassForge PWA Update]', err); });
    btnUpdate.addEventListener('click', async () => {
      if (navigator.onLine === false) {
        btnUpdate.textContent = 'Sem internet';
        setTimeout(() => { btnUpdate.textContent = (btnUpdate.classList && btnUpdate.classList.contains('pwa-update-ready')) ? (remoteVerLabel ? `Atualizar v${remoteVerLabel} ●` : 'Atualizar ●') : 'Atualizar'; }, 2500);
        return;
      }
      btnUpdate.disabled = true;
      btnUpdate.textContent = 'Verificando...';
      try {
        if (swReg && typeof swReg.update === 'function') await swReg.update();
        const { version, tag: remoteTag } = await fetchRemoteVersion();
        const curSaved = localStorage.getItem('bf_app_version_tag') || '';
        const verChanged = Boolean(version && version !== BF_APP_VERSION);
        const hasUpdate = Boolean(verChanged || (swReg && swReg.waiting) || (btnUpdate.classList && btnUpdate.classList.contains('pwa-update-ready')) || (remoteTag && curSaved && remoteTag !== curSaved));
        if (hasUpdate) {
          btnUpdate.textContent = 'Atualizando...';
          if (remoteTag) localStorage.setItem('bf_app_version_tag', remoteTag);
          if (typeof caches !== 'undefined') {
            const keys = await caches.keys();
            await Promise.all(keys.filter((k) => k.startsWith('bassforge-pwa-')).map((k) => caches.delete(k)));
          }
          if (swReg && swReg.waiting) {
            swReg.waiting.postMessage({ type: 'SKIP_WAITING' });
          } else {
            reloading = true;
            window.location.reload();
          }
          return;
        }
        if (remoteTag) localStorage.setItem('bf_app_version_tag', remoteTag);
        btnUpdate.textContent = `v${BF_APP_VERSION} ✓`;
        setTimeout(() => { btnUpdate.disabled = false; btnUpdate.textContent = 'Atualizar'; }, 2500);
      } catch (err) {
        console.warn('[BassForge PWA Update]', err);
        btnUpdate.textContent = 'Erro ao verificar';
        setTimeout(() => { btnUpdate.disabled = false; btnUpdate.textContent = (btnUpdate.classList && btnUpdate.classList.contains('pwa-update-ready')) ? (remoteVerLabel ? `Atualizar v${remoteVerLabel} ●` : 'Atualizar ●') : 'Atualizar'; }, 2500);
      }
    });
  }
  const btnInstall = document.getElementById('btnPwaInstall');
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    _bfDeferredInstallPrompt = e;
    if (btnInstall) btnInstall.style.display = '';
  });
  if (btnInstall && typeof btnInstall.addEventListener === 'function') {
    btnInstall.addEventListener('click', async () => {
      if (!_bfDeferredInstallPrompt) return;
      _bfDeferredInstallPrompt.prompt();
      try { await _bfDeferredInstallPrompt.userChoice; } catch (err) { console.warn('[BassForge PWA] Prompt de instalação cancelado:', err); }
      _bfDeferredInstallPrompt = null;
      btnInstall.style.display = 'none';
    });
  }
}

if (typeof location !== 'undefined' && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
  const ml = document.createElement('link'); ml.rel = 'manifest'; ml.href = './manifest.webmanifest'; document.head.appendChild(ml);
}
async function toggleAppFullscreen() {
  try {
    if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
      await document.documentElement.requestFullscreen();
    } else if (document.fullscreenElement && document.exitFullscreen) {
      await document.exitFullscreen();
    }
  } catch (err) {
    console.warn('[BassForge PWA] Tela cheia indisponível:', err);
  }
}