// ============================================================================
// PONTE OFICIAL COM O BANCO DE DRIVERS (localStorage + JSON + URL Hash)
// ============================================================================
const DB_STORAGE_KEY = 'BASSFORGE_DRIVER_DB_V1';
const DB_ACTIVE_KEY = 'BASSFORGE_ACTIVE_DRIVER_V1';
let DB_DRIVERS_MAP = {};
let activeDbDriverName = '';

function estimateVsubByDia(dia) {
  const d = parseFloat(dia) || 12;
  if (d >= 21) return 12.0;
  if (d >= 18) return 9.0;
  if (d >= 15) return 6.5;
  if (d >= 12) return 3.5;
  if (d >= 10) return 2.5;
  return 1.5;
}

function dbDriverId(drv) {
  const base = `${drv.brand || ''}_${drv.model || ''}`.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  const ref = String(drv.reference_id || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  const z = Number(drv.znom ?? drv.Znom);
  const variant = ref ? `__ref_${ref}` : (Number.isFinite(z) && z > 0 ? `__z${Math.round(z * 10)}` : '');
  let key = 'db_' + (base || String(drv.id || Date.now())) + variant;
  const rawName = `${drv.brand || ''} ${drv.model || ''}${variant}`.trim().toLowerCase();
  if (DB_DRIVERS_MAP[key]) {
    const prev = DB_DRIVERS_MAP[key];
    const prevRef = String(prev.reference_id || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
    const prevZ = Number(prev.znom ?? prev.Znom);
    const prevVar = prevRef ? `__ref_${prevRef}` : (Number.isFinite(prevZ) && prevZ > 0 ? `__z${Math.round(prevZ * 10)}` : '');
    const prevName = `${prev.brand || ''} ${prev.model || ''}${prevVar}`.trim().toLowerCase();
    if (prevName !== rawName) {
      let n = 2;
      while (DB_DRIVERS_MAP[`${key}_${n}`]) n++;
      key = `${key}_${n}`;
    }
  }
  return key;
}

function validateImportedDriver(raw) {
  if (!raw || typeof raw !== 'object') return false;
  const inRange = (v, min, max) => { const n = Number(v); return Number.isFinite(n) && n >= min && n <= max; };
  const fs = Number(raw.fs ?? raw.Fs);
  const vas = Number(raw.vas ?? raw.Vas);
  const qes = Number(raw.qes ?? raw.Qes);
  const qms = Number(raw.qms ?? raw.Qms);
  const re = Number(raw.re ?? raw.Re);
  const sd = Number(raw.sd ?? raw.Sd);
  const pe = Number(raw.pe ?? raw.Pe);
  const xmax = Number(raw.xmax ?? raw.Xmax);
  if (!inRange(fs, 5, 20000)) return false;
  if (!inRange(vas, 0.01, 50000)) return false;
  if (!inRange(qes, 0.02, 10)) return false;
  if (!inRange(qms, 0.2, 100)) return false;
  if (!inRange(re, 0.1, 100)) return false;
  if (!inRange(sd, 1, 10000)) return false;
  if (!inRange(pe, 0.5, 50000)) return false;
  if (!inRange(xmax, 0.05, 150)) return false;
  if (!Number.isFinite(fs / qes) || !Number.isFinite((qes * qms) / (qes + qms))) return false;
  const dia = raw.diameter_in ?? raw.dia;
  if (dia !== undefined && dia !== '' && !inRange(dia, 1, 48)) return false;
  const znom = raw.znom ?? raw.Znom;
  if (znom !== undefined && znom !== '' && !inRange(znom, 0.2, 64)) return false;
  const le = raw.le ?? raw.Le;
  if (le !== undefined && le !== '' && (!Number.isFinite(Number(le)) || Number(le) < 0 || Number(le) > 500)) return false;
  return true;
}

function normalizeBridgeDriver(raw) {
  const d = Object.assign({}, raw);
  if (d.fs === undefined && d.Fs !== undefined) d.fs = d.Fs;
  if (d.vas === undefined && d.Vas !== undefined) d.vas = d.Vas;
  if (d.qes === undefined && d.Qes !== undefined) d.qes = d.Qes;
  if (d.qms === undefined && d.Qms !== undefined) d.qms = d.Qms;
  if (d.re === undefined && d.Re !== undefined) d.re = d.Re;
  if (d.sd === undefined && d.Sd !== undefined) d.sd = d.Sd;
  if (d.pe === undefined && d.Pe !== undefined) d.pe = d.Pe;
  if (d.xmax === undefined && d.Xmax !== undefined) d.xmax = d.Xmax;
  if (d.diameter_in === undefined && d.dia !== undefined) d.diameter_in = d.dia;
  if (d.le === undefined && d.Le !== undefined) d.le = d.Le;
  if (d.znom === undefined && d.Znom !== undefined) d.znom = d.Znom;
  if (d.vsub === undefined && d.Vsub !== undefined) d.vsub = d.Vsub;
  if (d.mms_cat === undefined && d.mms !== undefined) d.mms_cat = d.mms;
  if (d.bl_cat === undefined && d.bl !== undefined) d.bl_cat = d.bl;
  return d;
}

function upsertDbDrivers(arr) {
  if (!Array.isArray(arr)) return [];
  const addedKeys = [];
  arr.forEach(raw => {
    // FIS-15: Validação física completa antes de inserir driver de JSON / localStorage / URL
    if (!validateImportedDriver(raw)) return;
    const norm = normalizeBridgeDriver(raw);
    const key = dbDriverId(norm);
    DB_DRIVERS_MAP[key] = norm;
    addedKeys.push(key);
  });
  refreshCustomDriversDropdown();
  return addedKeys;
}

function refreshCustomDriversDropdown() {
  const grp = document.getElementById('customDriversGroup');
  if (!grp) return;
  const sel = document.getElementById('driverPreset');
  const prev = sel ? sel.value : '';
  const keys = Object.keys(DB_DRIVERS_MAP).sort((ka, kb) => {
    const da = DB_DRIVERS_MAP[ka], db = DB_DRIVERS_MAP[kb];
    const na = String(da.name || `${da.brand || ''} ${da.model || ''}`.trim());
    const nb = String(db.name || `${db.brand || ''} ${db.model || ''}`.trim());
    const cmp = na.localeCompare(nb, 'pt-BR', { numeric: true, sensitivity: 'base' });
    if (cmp !== 0) return cmp;
    return (Number(da.znom) || 0) - (Number(db.znom) || 0);
  });
  grp.innerHTML = '';
  if (keys.length === 0) {
    const opt = document.createElement('option');
    opt.disabled = true;
    opt.textContent = '(Nenhum driver salvo ainda no Banco DB)';
    grp.appendChild(opt);
  } else {
    keys.forEach(k => {
      const d = DB_DRIVERS_MAP[k];
      const opt = document.createElement('option');
      opt.value = k;
      const title = d.name || `${d.brand || ''} ${d.model || ''}`.trim();
      opt.textContent = `${title} (${d.diameter_in || '?'}″ · ${d.znom || '?'}Ω · ${d.pe || '?'}W · Fs ${d.fs}Hz)`;
      grp.appendChild(opt);
    });
  }
  if (sel && prev && (PRESETS[prev] || DB_DRIVERS_MAP[prev])) sel.value = prev;
}

function loadDriversFromStorage() {
  try {
    const raw = localStorage.getItem(DB_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const arr = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.drivers) ? parsed.drivers : []);
      upsertDbDrivers(arr);
    }
  } catch (e) { console.warn('[BassForge] Falha ao ler banco de drivers do localStorage:', e); }
  refreshCustomDriversDropdown();
}

function decodeBase64UrlJson(b64u) {
  const b64 = b64u.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64u.length + 3) % 4);
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return JSON.parse(new TextDecoder().decode(bytes));
}

function syncSimLeToElec() {
  const leVal = parseFloat(document.getElementById('tsLe')?.value);
  const elLe = document.getElementById('elLeMh');
  if (elLe && isFinite(leVal) && leVal >= 0) elLe.value = leVal;
}

function syncSimZnomToElec() {
  const zVal = parseFloat(document.getElementById('tsZnom')?.value);
  const elZ = document.getElementById('elZCoil');
  if (elZ && isFinite(zVal) && zVal > 0) {
    let found = [...elZ.options].some(o => Math.abs(parseFloat(o.value) - zVal) < 0.05);
    if (!found) {
      const opt = document.createElement('option');
      opt.value = String(zVal);
      opt.textContent = `${zVal.toFixed(1)} Ω`;
      elZ.appendChild(opt);
    }
    elZ.value = String([...elZ.options].find(o => Math.abs(parseFloat(o.value) - zVal) < 0.05).value);
  }
}

function validateBridgeDriver(drv) {
  return validateImportedDriver(drv);
}

function applyDbDriver(rawDrv) {
  const drv = normalizeBridgeDriver(rawDrv);
  if (!validateBridgeDriver(drv)) {
    const stEl = document.getElementById('driverInsightsBar') || document.getElementById('statusText');
    if (stEl) stEl.textContent = '⚠ Driver inválido rejeitado (parâmetros T/S fora da faixa física)';
    return false;
  }
  const posNum = (v, fb) => { const n = parseFloat(v); return (Number.isFinite(n) && n > 0) ? n : fb; };
  const nonNegNum = (v, fb) => { const n = parseFloat(v); return (Number.isFinite(n) && n >= 0) ? n : fb; };
  const Fs = posNum(drv.fs, 40);
  const Qes = posNum(drv.qes, 0.45);
  const Qms = posNum(drv.qms, 6.0);
  const Vas = posNum(drv.vas, 50);
  const Re = posNum(drv.re, 3.5);
  const Pe = posNum(drv.pe, 500);
  const Sd = posNum(drv.sd, 500);
  const Xmax = posNum(drv.xmax, 8);
  const dia = posNum(drv.diameter_in, 12);
  const Vsub = (parseFloat(drv.vsub) > 0) ? parseFloat(drv.vsub) : estimateVsubByDia(dia);
  const Le = nonNegNum(drv.le, 1.5);
  const Znom = posNum(drv.znom, 4);
  const EBP = Fs / Qes;
  const Qts = (Qms * Qes) / (Qms + Qes);
  const bestTopo = (typeof chooseBestTopologyForDriver === 'function')
    ? chooseBestTopologyForDriver({ Fs, Qes, Qms, Qts, EBP, dia })
    : (EBP >= 50 ? 'bass-reflex' : 'sealed');

  document.getElementById('tsFs').value = Fs;
  document.getElementById('tsQes').value = Qes;
  document.getElementById('tsQms').value = Qms;
  document.getElementById('tsVas').value = Vas;
  document.getElementById('tsRe').value = Re;
  document.getElementById('tsPe').value = Pe;
  autoDesignNominalPe = Pe;
  document.getElementById('tsSd').value = Sd;
  document.getElementById('tsXmax').value = Xmax;
  document.getElementById('tsVsub').value = Vsub;

  const setVal = (id, v) => { const e = document.getElementById(id); if (e) e.value = v; };
  setVal('tsLe', Le);
  setVal('tsZnom', Znom);
  setVal('tsDia', dia);
  setVal('tsCoils', (drv.hvc && drv.hgap) ? `${drv.hvc} / ${drv.hgap}` : '');
  setVal('tsMmsCat', (drv.mms_cat > 0) ? drv.mms_cat : '');
  setVal('tsBlCat', (drv.bl_cat > 0) ? drv.bl_cat : '');
  syncSimLeToElec();
  syncSimZnomToElec();
  const ampPow = document.getElementById('elAmpPower');
  if (ampPow) ampPow.value = Math.round(Pe * 1.25);

  const nome = drv.name || `${drv.brand || ''} ${drv.model || ''}`.trim() || 'Driver DB';
  activeDbDriverName = nome;
  const badge = document.getElementById('dbDriverBadge');
  if (badge) {
    badge.style.display = 'block';
    const extras = [];
    if (drv.mms_cat > 0) extras.push(`Mms Cat: ${drv.mms_cat}g`);
    if (drv.bl_cat > 0) extras.push(`Bl Cat: ${drv.bl_cat}T·m`);
    if (drv.hvc && drv.hgap) extras.push(`Hvc/Hgap: ${drv.hvc}/${drv.hgap}mm`);
    const placeholderWarn = drv.origin === 'placeholder_unverified'
      ? '<br><span style="color:var(--warning,#d4942a)">⚠ Parâmetros placeholder não verificados em datasheet</span>'
      : '';
    badge.innerHTML = `<b>Banco Oficial:</b> ${escapeHtmlStr(nome)} (${dia}″ · ${Znom}Ω · Le ${Le}mH)${extras.length ? '<br>' + escapeHtmlStr(extras.join(' · ')) : ''}${placeholderWarn}`;
  }

  document.getElementById('boxType').value = bestTopo;
  const ptResetEl = document.getElementById('portType');
  if (ptResetEl) ptResetEl.value = 'round';
  const dtEl = document.getElementById('thermalDeltaT');
  if (dtEl) dtEl.value = 0;
  if (typeof setLpfEnabled === 'function') setLpfEnabled(false, false);
  if (typeof setLinkwitzEnabled === 'function') setLinkwitzEnabled(false, false);
  lastActiveTopology = bestTopo;
  isAutoTune = true;
  if (typeof runAutoDesignForCurrentState === 'function') {
    runAutoDesignForCurrentState('db', { enableHpfIfNeeded: true });
  } else {
    setTuningMode(true);
    autofixWoodlockGeometry('driver do Banco DB', { resetToMin: true });
  }
  if (typeof updateElectrical === 'function') updateElectrical();
}

function importDriversJsonFile(input) {
  const file = input.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const parsed = JSON.parse(e.target.result);
      if (parsed && parsed.schema === 'bassforge-project/v1' && parsed.fields) {
        applyProjectData(parsed);
        alert(`Projeto "${parsed.name || file.name}" carregado.`);
        return;
      }
      const arr = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.drivers) ? parsed.drivers : [parsed]);
      const keys = upsertDbDrivers(arr);
      if (!keys.length) {
        alert('Nenhum driver válido encontrado no JSON.');
        return;
      }
      try {
        let prevFactoryCount = null;
        try {
          const prevRaw = localStorage.getItem(DB_STORAGE_KEY);
          if (prevRaw) {
            const prevObj = JSON.parse(prevRaw);
            if (Number.isFinite(prevObj?.factoryCount)) prevFactoryCount = prevObj.factoryCount;
          }
        } catch (e2) { console.warn('[BassForge] Falha ao ler factoryCount prévio do localStorage:', e2); }
        const factoryCount = Number.isFinite(parsed?.factoryCount) ? parsed.factoryCount : prevFactoryCount;
        const driversOut = Object.values(DB_DRIVERS_MAP);
        const usedIds = new Set();
        let maxId = 0;
        driversOut.forEach(d => {
          const nid = parseInt(d.id, 10);
          if (nid > 0 && !usedIds.has(nid)) {
            d.id = nid;
            usedIds.add(nid);
            if (nid > maxId) maxId = nid;
          } else {
            d.id = 0;
          }
        });
        driversOut.forEach(d => {
          if (!d.id) { d.id = ++maxId; usedIds.add(d.id); }
        });
        const payload = {
          schema: 'bassforge-driver-db/v1',
          updatedAt: new Date().toISOString(),
          drivers: driversOut
        };
        if (factoryCount !== null) payload.factoryCount = factoryCount;
        localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(payload));
      } catch (err) { console.warn('[BassForge] Falha ao persistir banco de drivers no localStorage:', err); }
      const sel = document.getElementById('driverPreset');
      if (sel) sel.value = keys[0];
      loadPreset();
      alert(`${keys.length} driver(s) carregado(s) no simulador com todos os parâmetros!`);
    } catch (err) {
      alert('Erro ao ler arquivo JSON: ' + err.message);
    } finally {
      input.value = '';
    }
  };
  reader.readAsText(file);
}

function updateSimAdvancedTelemetry(s) {
  const setTxt = (id, txt) => { const e = document.getElementById(id); if (e) e.textContent = txt; };
  const Vas_m3 = (s.Vas || 0) / 1000.0;
  const Cms = (s.rho > 0 && s.c > 0 && s.Sd_m2 > 0) ? Vas_m3 / (s.rho * s.c * s.c * s.Sd_m2 * s.Sd_m2) : 0;
  const w0 = s.Fs > 0 ? 2 * Math.PI * s.Fs : 0;
  const Mms = (w0 > 0 && Cms > 0) ? 1.0 / (w0 * w0 * Cms) : 0;
  const a_m = s.Sd_m2 > 0 ? Math.sqrt(s.Sd_m2 / Math.PI) : 0;
  const Mma_free = (8.0 / 3.0) * s.rho * Math.pow(a_m, 3);
  const Mmd = Mms > 0 ? Math.max(Mms - Mma_free, 0) : 0;
  const Bl = (s.Qes > 0 && Mms > 0 && s.Re > 0) ? Math.sqrt((w0 * Mms * s.Re) / s.Qes) : 0;
  const Rms = (s.Qms > 0 && Mms > 0) ? (w0 * Mms) / s.Qms : 0;
  const bl2_re = s.Re > 0 ? (Bl * Bl) / s.Re : 0;
  const k_spl = (s.rho * s.c) / (2 * Math.PI * 4e-10);
  const eta0 = (s.no_frac > 0) ? s.no_frac : 0;
  const spl1w_exact = eta0 > 0 ? 10 * Math.log10(k_spl * eta0) : null;
  const spl2v = (spl1w_exact !== null && s.Re > 0) ? spl1w_exact + 10 * Math.log10(8.0 / s.Re) : spl1w_exact;
  const r0 = (s.Qes > 0 && s.Qms > 0) ? 1 + (s.Qms / s.Qes) : 1;
  const R0 = s.Re * r0;

  const coilsStr = document.getElementById('tsCoils')?.value || '';
  let xGeom = s.Xmax_mm;
  if (coilsStr.includes('/')) {
    const [hvc, hgap] = coilsStr.split('/').map(v => parseFloat(v) || 0);
    if (hvc > 0 && hgap > 0) xGeom = Math.abs(hvc - hgap) / 2.0;
  }

  setTxt('sim-qts', s.Qts > 0 ? s.Qts.toFixed(3) : '—');
  setTxt('sim-ebp', s.EBP > 0 ? s.EBP.toFixed(1) : '—');
  setTxt('sim-mms', Mms > 0 ? (Mms * 1000).toFixed(1) + ' g' : '—');
  setTxt('sim-mmd', Mms > 0 ? (Mmd * 1000).toFixed(1) + ' g' : '—');
  setTxt('sim-cms', Cms > 0 ? (Cms * 1000).toFixed(3) + ' mm/N' : '—');
  setTxt('sim-rms', Rms > 0 ? Rms.toFixed(2) + ' kg/s' : '—');
  setTxt('sim-bl', Bl > 0 ? Bl.toFixed(2) + ' T·m' : '—');
  setTxt('sim-bl2re', bl2_re > 0 ? bl2_re.toFixed(1) + ' N²/W' : '—');
  setTxt('sim-eta0', eta0 > 0 ? (eta0 * 100).toFixed(2) + ' %' : '—');
  setTxt('sim-spl1w', spl1w_exact !== null ? `${spl1w_exact.toFixed(1)} / ${spl2v.toFixed(1)} dB` : '—');
  setTxt('sim-vd', `${s.Vd.toFixed(3)} L / ${xGeom.toFixed(1)} mm`);
  setTxt('sim-r0', R0 > 0 ? R0.toFixed(1) + ' Ω' : '—');

  const mmsCat = parseFloat(document.getElementById('tsMmsCat')?.value) || 0;
  const blCat = parseFloat(document.getElementById('tsBlCat')?.value) || 0;
  const audEl = document.getElementById('sim-audit');
  if (audEl) {
    if ((mmsCat > 0 || blCat > 0) && Cms > 0 && s.Fs > 0 && s.Re > 0) {
      const mmsUse = mmsCat > 0 ? mmsCat / 1000 : Mms;
      const blUse = blCat > 0 ? blCat : Bl;
      const fs1 = mmsUse > 0 ? 1 / (2 * Math.PI * Math.sqrt(mmsUse * Cms)) : 0;
      const fs3 = mmsUse > 0 ? (s.Qes * blUse * blUse) / (2 * Math.PI * mmsUse * s.Re) : 0;
      const wDev = Math.max(Math.abs(fs1 - s.Fs) / s.Fs, Math.abs(fs3 - s.Fs) / s.Fs) * 100;
      const color = wDev <= 5 ? '#4ade80' : (wDev <= 10 ? '#facc15' : '#f87171');
      audEl.innerHTML = `<span style="color:${color};font-weight:700;">Auditoria Catálogo: desvio máx. Fs = ${wDev.toFixed(1)}%</span>`;
    } else {
      audEl.textContent = 'Auditoria: Modo T/S derivado (informe Mms/Bl opc.)';
    }
  }
}

function checkIncomingDriverLink() {
  const hash = window.location.hash || '';
  if (hash.startsWith('#driver=')) {
    try {
      const drv = decodeBase64UrlJson(hash.slice(8));
      const keys = upsertDbDrivers([drv]);
      if (keys.length) {
        const sel = document.getElementById('driverPreset');
        if (sel) sel.value = keys[0];
        loadPreset();
        try {
          if (typeof history !== 'undefined' && history.replaceState) {
            history.replaceState(null, '', (window.location.pathname || '') + (window.location.search || ''));
          }
        } catch (histErr) { console.debug('[BassForge] hash clear:', histErr); }
        try { localStorage.removeItem(DB_ACTIVE_KEY); } catch (err) { console.debug('[BassForge] active driver clear:', err); }
        return true;
      }
      const st = document.getElementById('driverInsightsBar') || document.getElementById('statusBarText');
      if (st) st.textContent = '⚠ Driver recebido via link rejeitado: parâmetros T/S fora dos limites físicos.';
      console.warn('[BassForge] Driver recebido via #driver= rejeitado por validação física.');
    } catch (e) { console.warn('[BassForge] Link #driver= inválido ou corrompido:', e); }
  }
  return false;
}

window.addEventListener('hashchange', () => { checkIncomingDriverLink(); });
window.addEventListener('storage', ev => {
  if (ev.key === DB_STORAGE_KEY || ev.key === DB_ACTIVE_KEY) {
    loadDriversFromStorage();
    if (ev.key === DB_ACTIVE_KEY && ev.newValue) {
      try {
        const drv = JSON.parse(ev.newValue);
        const keys = upsertDbDrivers([drv]);
        if (keys.length) {
          const sel = document.getElementById('driverPreset');
          if (sel) sel.value = keys[0];
          loadPreset();
        }
      } catch (e) { console.warn('[BassForge] Falha ao sincronizar driver ativo via storage event:', e); }
    }
  }
});

// ============================================================================
// INICIALIZAÇÃO DA INTERFACE
// ============================================================================
function openExpandedChart(chartId) {
  const entry = CHART_REGISTRY[chartId];
  if (!entry || entry.availability === 'unimplemented') return;
  const sel = document.getElementById('expandedSelect');
  if (sel) sel.value = chartId;
  const ov = document.getElementById('expandedOverlay');
  if (ov) ov.value = 'none';
  switchTab('expanded');
}

function initUI() {
  if (typeof loadUserPrefs === 'function') loadUserPrefs();
  buildChartGridForEnv();
  loadDriversFromStorage();
  if (!checkIncomingDriverLink()) {
    let urlPreset = null;
    try {
      urlPreset = new URLSearchParams(window.location.search).get('preset');
      const sel = document.getElementById('driverPreset');
      if (urlPreset && typeof PRESETS !== 'undefined' && PRESETS[urlPreset] && sel) {
        sel.value = urlPreset;
      }
    } catch (e) { console.warn('[BassForge] Parâmetro ?preset= inválido:', e); }
    if (!urlPreset) {
      try {
        const rawActive = localStorage.getItem(DB_ACTIVE_KEY);
        if (rawActive) {
          localStorage.removeItem(DB_ACTIVE_KEY);
          const drv = JSON.parse(rawActive);
          const keys = upsertDbDrivers([drv]);
          if (keys.length) {
            const sel = document.getElementById('driverPreset');
            if (sel) sel.value = keys[0];
            loadPreset();
            return;
          }
        }
      } catch (e) { console.warn('[BassForge] Falha ao consumir driver ativo do localStorage:', e); }
    }
    loadPreset({ autoDesign: false });
  }
}

function loadPreset(opts = {}) {
  const key = document.getElementById('driverPreset').value;
  if (DB_DRIVERS_MAP[key]) {
    applyDbDriver(DB_DRIVERS_MAP[key]);
    return;
  }
  const p = PRESETS[key];
  if (!p) return;
  // Correção Fase 5 (BFRD-01): preset com manualTune nunca passa pelo desvio
  // Auto-Design do dropdown — a geometria declarada (type/Vb/Fb/dutos/QL) é
  // exata por contrato (bfrd01; idem jbl_opt_c). Sem isto, o onchange
  // "{autoDesign:true}" do template descartava esses campos via
  // applyDbDriver() e re-sintetizava a caixa (sealed/11,8 L no BFRD-01).
  if (opts && opts.autoDesign && !p.manualTune) {
    applyDbDriver({
      name: p.name, diameter_in: p.dia || 15,
      fs: p.Fs, qms: p.Qms, qes: p.Qes, re: p.Re,
      sd: p.Sd, vas: p.Vas, xmax: p.Xmax, pe: p.Pe,
      vsub: p.Vsub, le: p.Le || 1.5, znom: p.Znom || 4
    });
    if (p.preferredTopology && document.getElementById('boxType')?.value !== p.preferredTopology && typeof selectTopology === 'function') {
      selectTopology(p.preferredTopology);
    }
    return;
  }
  activeDbDriverName = '';
  const badge = document.getElementById('dbDriverBadge');
  if (badge) badge.style.display = 'none';

  document.getElementById('boxType').value = p.type;
  const ptPresetEl = document.getElementById('portType');
  if (ptPresetEl) ptPresetEl.value = p.portType || 'round';
  document.getElementById('vbInput').value = p.Vb;
  document.getElementById('fbInput').value = p.Fb;
  document.getElementById('numDucts').value = p.numDucts;
  document.getElementById('ductDia').value = p.ductDia;
  document.getElementById('ductThick').value = p.ductThick;
  document.getElementById('hpfCutoff').value = p.hpf;
  document.getElementById('qlInput').value = (p.ql != null) ? p.ql : 7;
  document.getElementById('tempInput').value = (p.temp != null) ? p.temp : 20;

  document.getElementById('tsFs').value = p.Fs;
  document.getElementById('tsQes').value = p.Qes;
  document.getElementById('tsQms').value = p.Qms;
  document.getElementById('tsVas').value = p.Vas;
  document.getElementById('tsRe').value = p.Re;
  document.getElementById('tsPe').value = p.Pe;
  autoDesignNominalPe = p.Pe;
  document.getElementById('tsSd').value = p.Sd;
  document.getElementById('tsXmax').value = p.Xmax;
  document.getElementById('tsVsub').value = p.Vsub;
  const setVal = (id, v) => { const e = document.getElementById(id); if (e) e.value = v; };
  if (p.Vr != null) setVal('vrInput', p.Vr);
  if (p.FbVr != null) setVal('fbVrInput', p.FbVr);
  if (p.numDuctsVr != null) setVal('numDuctsVr', p.numDuctsVr);
  if (p.ductDiaVr != null) setVal('ductDiaVr', p.ductDiaVr);
  if (p.planarStyle) setVal('wlPlanarStyle', p.planarStyle);
  if (p.planarRearMode) setVal('wlPlanarRearMode', p.planarRearMode);
  if (p.planarRadiation) setVal('wlPlanarRadiation', p.planarRadiation);
  if (p.planarC4 != null) setVal('wlPlanarC4', p.planarC4);
  if (p.planarG != null) setVal('wlPlanarRecuoG', p.planarG);
  if (p.slotW != null) setVal('slotW', p.slotW);
  if (p.slotH != null) setVal('slotH', p.slotH);
  setVal('wlSlotOrient', p.slotOrient || 'horizontal');
  setVal('wlPortRouting', p.portRouting || 'straight');
  setVal('wlThickness', (p.wlThickness != null) ? p.wlThickness : 18);
  if (p.wlWidthA != null) setVal('wlWidthA', p.wlWidthA);
  if (p.wlHeightB != null) setVal('wlHeightB', p.wlHeightB);
  setVal('hpfType', p.hpfType || 'LR24');
  if (typeof p.hpfEnabled === 'boolean' && typeof setHpfEnabled === 'function') {
    setHpfEnabled(p.hpfEnabled, false);
  }
  const thEl = document.getElementById('thermalDeltaT');
  if (thEl) thEl.value = '0';
  if (typeof setLpfEnabled === 'function') setLpfEnabled(false, false);
  if (typeof setLinkwitzEnabled === 'function') setLinkwitzEnabled(false, false);
  const elNumSpkEl = document.getElementById('elNumSpk');
  if (elNumSpkEl) elNumSpkEl.value = document.getElementById('simNumDrivers')?.value || '1';
  setVal('tsLe', p.Le || 1.5);
  setVal('tsZnom', p.Znom || 4);
  setVal('tsDia', p.dia || 15);
  setVal('tsCoils', '');
  setVal('tsMmsCat', p.mms_cat || '');
  setVal('tsBlCat', p.bl_cat || '');
  syncSimLeToElec();
  syncSimZnomToElec();
  const ampPowPreset = document.getElementById('elAmpPower');
  if (ampPowPreset) ampPowPreset.value = Math.round((p.Pe || 300) * 1.25);

  // Calibra dinamicamente as escalas dos ranges baseados no driver
  const vbR = document.getElementById('vbRange');
  if (vbR) {
    vbR.min = Math.max(10, Math.floor(p.Vas * 0.15));
    vbR.max = Math.max(250, Math.ceil(p.Vas * 2.2));
    vbR.value = p.Vb;
  }
  const fbR = document.getElementById('fbRange');
  if (fbR) {
    fbR.min = Math.max(15, Math.floor(p.Fs * 0.5));
    fbR.max = Math.ceil(p.Fs * 2.0);
    fbR.value = p.Fb;
  }
  const useAuto = !p.manualTune;
  lastActiveTopology = p.type;
  autoDesignExactFb = null;
  autoDesignVbRef = null;
  const adSt = document.getElementById('autoDesignStatus');
  if (adSt) adSt.style.display = 'none';
  isAutoTune = useAuto;
  setTuningMode(useAuto);
  autofixWoodlockGeometry(`preset ${p.name}`, { resetToMin: !(p.wlWidthA != null && p.wlHeightB != null) });
  if (typeof updateElectrical === 'function') updateElectrical();
}

function switchTab(tabId) {
  const btns = document.querySelectorAll('.tab-btn');
  const activeIdx = ({ grid: 0, expanded: 1, woodlock: 2, electrical: 3, audit: 4 })[tabId];
  btns.forEach((b, idx) => {
    b.classList.remove('active');
    b.setAttribute('aria-selected', idx === activeIdx ? 'true' : 'false');
  });
  document.getElementById('tabGrid').style.display = (tabId === 'grid' ? 'grid' : 'none');
  document.getElementById('tabExpanded').style.display = (tabId === 'expanded' ? 'flex' : 'none');
  document.getElementById('tabWoodlock').style.display = (tabId === 'woodlock' ? 'flex' : 'none');
  document.getElementById('tabElectrical').style.display = (tabId === 'electrical' ? 'flex' : 'none');
  document.getElementById('tabAudit').style.display = (tabId === 'audit' ? 'block' : 'none');

  const tb = document.getElementById('chartToolbar');
  if (tb) tb.style.display = (tabId === 'grid' || tabId === 'expanded') ? 'flex' : 'none';

  if(tabId === 'grid') {
    if (btns[0]) btns[0].classList.add('active');
    drawAllCharts();
  } else if(tabId === 'expanded') {
    if (btns[1]) btns[1].classList.add('active');
    renderExpanded();
  } else if(tabId === 'woodlock') {
    if (btns[2]) btns[2].classList.add('active');
    updateWoodlock();
  } else if(tabId === 'electrical') {
    if (btns[3]) btns[3].classList.add('active');
    updateElectrical();
  } else if(tabId === 'audit') {
    if (btns[4]) btns[4].classList.add('active');
    populateAuditTable();
  }
}

function updateConeFrontVolume() {
  const resEl = document.getElementById('cfvResult');
  const d1 = parseFloat(document.getElementById('cfvD1')?.value) || 0;
  const d2 = parseFloat(document.getElementById('cfvD2')?.value) || 0;
  const d3 = parseFloat(document.getElementById('cfvD3')?.value);
  const h1 = parseFloat(document.getElementById('cfvH1')?.value) || 0;
  const h2 = parseFloat(document.getElementById('cfvH2')?.value) || 0;
  const h3 = parseFloat(document.getElementById('cfvH3')?.value) || 0;
  const vFrontL = (typeof computeConeFrontVolumeL === 'function')
    ? computeConeFrontVolumeL({ d1, d2, d3: Number.isFinite(d3) ? d3 : d2, h1, h2, h3 })
    : 0;
  if (resEl) {
    resEl.innerHTML = `Volume frontal estimado (V_front): <b style="color:var(--accent);">${vFrontL.toFixed(3)} L</b>`;
  }
  return vFrontL;
}

function applyConeFrontVolumeToVsub() {
  const vFrontL = updateConeFrontVolume();
  const vsubEl = document.getElementById('tsVsub');
  if (vsubEl && Number.isFinite(vFrontL) && vFrontL > 0) {
    const cur = parseFloat(vsubEl.value) || 0;
    vsubEl.value = (cur + vFrontL).toFixed(2);
    recalculate();
  }
}
