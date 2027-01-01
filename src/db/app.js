    if (typeof location !== 'undefined' && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      var ml = document.createElement('link'); ml.rel = 'manifest'; ml.href = './manifest.webmanifest'; document.head.appendChild(ml);
    }
    const STORAGE_DB_KEY = 'BASSFORGE_DRIVER_DB_V1';
    const STORAGE_ACTIVE_KEY = 'BASSFORGE_ACTIVE_DRIVER_V1';
    const FACTORY_CATALOG = (window.CL_DRIVERS_CATALOG || window.DRIVERS_CATALOG || []).slice();

    // Referência atmosférica padrão da DB (20 °C, ar seco, 101,325 kPa).
    // Espelha BF_ATMO_REF de src/sim/00-constants.js (EQ-ATM-03/04); não há
    // entrada de temperatura nesta página, então a referência é fixa.
    const BF_ATMO_REF = Object.freeze({ c: 343.236761, rho: 1.204085, gamma: 1.400, p_atm_hpa: 1013.25 });

    function bfDbSlugSegment(raw) {
      const s = String(raw == null ? '' : raw)
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/&/g, '_and_')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '');
      return s || 'unknown';
    }

    function bfDbRoundHalfAwayTenths(znom) {
      if (znom === undefined || znom === null || String(znom).trim() === '') return null;
      const n = Number(znom);
      if (!Number.isFinite(n) || n <= 0 || n > 1e14) return null;
      const fixed = n.toFixed(6);
      const parts = fixed.split('.');
      const d1 = parseInt(parts[1][0], 10);
      const d2 = parseInt(parts[1][1], 10);
      return parseInt(parts[0], 10) * 10 + d1 + (d2 >= 5 ? 1 : 0);
    }

    function bfDbNormalizeOrigin(origin) {
      const s = String(origin == null ? '' : origin).trim().toLowerCase();
      if (s === 'mixed') return 'hybrid';
      if (['datasheet', 'measured', 'hybrid', 'synthetic_reference', 'placeholder_unverified'].includes(s)) return s;
      return 'datasheet';
    }

    const CLAudioDatabaseAgent = {
      driverKey(brand, model, znom, referenceId) {
        const refTrim = String(referenceId == null ? '' : referenceId).normalize('NFC').trim();
        const zTenths = bfDbRoundHalfAwayTenths(znom);
        const variantToken = refTrim
          ? ('ref:' + bfDbSlugSegment(refTrim))
          : ((zTenths !== null) ? ('z:' + String(zTenths)) : 'z:unknown');
        return `${bfDbSlugSegment(brand)}/${bfDbSlugSegment(model)}/${variantToken}`;
      },
      estimateVsub(diameterIn) {
        const d = parseFloat(diameterIn) || 12;
        if (d >= 21) return 12.0;
        if (d >= 18) return 9.0;
        if (d >= 15) return 6.5;
        if (d >= 12) return 3.5;
        if (d >= 10) return 2.5;
        return 1.5;
      },
      nextId(table) {
        const maxId = (table || []).reduce((m, x) => Math.max(m, Number(x.id) || 0), 0);
        return maxId + 1;
      },
      findByBrandModel(table, brand, model, znom, referenceId) {
        const key = this.driverKey(brand, model, znom, referenceId);
        return table.find(d => this.driverKey(d.brand, d.model, d.znom, d.reference_id) === key) || null;
      },
      sanitize(driver) {
        const num = (v, def = 0) => {
          if (v === undefined || v === null || v === '') return def;
          const n = parseFloat(v);
          return Number.isFinite(n) ? n : def;
        };
        const dia = num(driver.diameter_in ?? driver.dia, 0);
        const rawVsub = num(driver.vsub, 0);
        return {
          id: parseInt(driver.id, 10) > 0 ? parseInt(driver.id, 10) : 0,
          driverKey: this.driverKey(driver.brand, driver.model, driver.znom, driver.reference_id),
          origin: bfDbNormalizeOrigin(driver.origin),
          reference_id: String(driver.reference_id || ''),
          spec_version: String(driver.spec_version || ''),
          spec_class: String(driver.spec_class || ''),
          validated_domains: Array.isArray(driver.validated_domains) ? driver.validated_domains.slice() : [],
          pending_domains: Array.isArray(driver.pending_domains) ? driver.pending_domains.slice() : [],
          brand: String(driver.brand || '').trim(),
          model: String(driver.model || '').trim(),
          series: String(driver.series || '').trim(),
          year: parseInt(driver.year, 10) || new Date().getFullYear(),
          diameter_in: dia,
          znom: num(driver.znom, 0),
          pe: num(driver.pe, 0),
          sd: num(driver.sd, 0),
          fs: num(driver.fs, 0),
          vas: num(driver.vas, 0),
          qes: num(driver.qes, 0),
          qms: num(driver.qms, 0),
          xmax: num(driver.xmax, 0),
          re: num(driver.re, 0),
          le: num(driver.le, 1.0),
          hvc: num(driver.hvc, 0),
          hgap: num(driver.hgap, 0),
          _coilsInvalid: Boolean(driver._coilsInvalid),
          mms_cat: num(driver.mms_cat ?? driver.mms, 0),
          bl_cat: num(driver.bl_cat ?? driver.bl, 0),
          vsub: rawVsub > 0 ? rawVsub : (dia > 0 ? this.estimateVsub(dia) : 0),
          coils: Number(driver.coils) === 2 ? 2 : 1,
          dvc_meas: (Number(driver.coils) === 2)
            ? (['series', 'parallel', 'single'].includes(String(driver.dvc_meas || '').toLowerCase()) ? String(driver.dvc_meas).toLowerCase() : 'series')
            : 'single'
        };
      },
      validate(driver) {
        const errors = [];
        const invalidIds = [];
        const inRange = (v, lo, hi) => Number.isFinite(Number(v)) && Number(v) >= lo && Number(v) <= hi;
        if (!driver || !String(driver.brand || '').trim()) { errors.push('Marca é obrigatória'); invalidIds.push('inp-brand'); }
        if (!driver || !String(driver.model || '').trim()) { errors.push('Modelo é obrigatório'); invalidIds.push('inp-model'); }
        if (!inRange(driver?.diameter_in, 1, 48)) { errors.push('Diâmetro deve ser entre 1 e 48″'); invalidIds.push('inp-dia'); }
        if (!inRange(driver?.znom, 0.2, 64)) { errors.push('Znom deve ser entre 0,2 e 64 Ω'); invalidIds.push('inp-znom'); }
        if (!inRange(driver?.pe, 0.5, 50000)) { errors.push('Pe deve ser entre 0,5 e 50000 W'); invalidIds.push('inp-pe'); }
        if (!inRange(driver?.xmax, 0.05, 150)) { errors.push('Xmax deve ser entre 0,05 e 150 mm'); invalidIds.push('inp-xmax'); }
        if (!inRange(driver?.fs, 5, 20000)) { errors.push('Fs deve ser entre 5 e 20000 Hz'); invalidIds.push('inp-fs'); }
        if (!inRange(driver?.qes, 0.02, 10)) { errors.push('Qes deve ser entre 0,02 e 10'); invalidIds.push('inp-qes'); }
        if (!inRange(driver?.qms, 0.2, 100)) { errors.push('Qms deve ser entre 0,2 e 100'); invalidIds.push('inp-qms'); }
        if (!inRange(driver?.vas, 0.01, 50000)) { errors.push('Vas deve ser entre 0,01 e 50000 L'); invalidIds.push('inp-vas'); }
        if (!inRange(driver?.sd, 1, 10000)) { errors.push('Sd deve ser entre 1 e 10000 cm²'); invalidIds.push('inp-sd'); }
        if (!inRange(driver?.re, 0.1, 100)) { errors.push('Re deve ser entre 0,1 e 100 Ω'); invalidIds.push('inp-re'); }
        if (driver?.vsub !== undefined && driver?.vsub !== '' && (!Number.isFinite(Number(driver.vsub)) || Number(driver.vsub) < 0)) {
          errors.push('Vsub deve ser ≥ 0'); invalidIds.push('inp-vsub');
        }
        if (driver?.le !== undefined && driver?.le !== '' && (!Number.isFinite(Number(driver.le)) || Number(driver.le) < 0 || Number(driver.le) > 500)) {
          errors.push('Le deve ser entre 0 e 500 mH'); invalidIds.push('inp-le');
        }
        if (driver?._coilsInvalid || Number(driver?.hvc) < 0 || Number(driver?.hgap) < 0) {
          errors.push('Hvc / Hgap deve ser no formato "Hvc / Hgap" com valores ≥ 0'); invalidIds.push('inp-coils');
        }
        if (driver?.mms_cat !== undefined && driver?.mms_cat !== '' && (!Number.isFinite(Number(driver.mms_cat)) || Number(driver.mms_cat) < 0)) {
          errors.push('Mms deve ser ≥ 0'); invalidIds.push('inp-mms');
        }
        if (driver?.bl_cat !== undefined && driver?.bl_cat !== '' && (!Number.isFinite(Number(driver.bl_cat)) || Number(driver.bl_cat) < 0)) {
          errors.push('BL deve ser ≥ 0'); invalidIds.push('inp-bl');
        }
        return { valid: errors.length === 0, errors, invalidIds };
      }
    };

    function escapeHtmlStr(str) {
      return String(str == null ? '' : str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    function fmtNumSafe(val, dec = 1, fallback = '—') {
      const n = Number(val);
      return Number.isFinite(n) ? n.toFixed(dec) : fallback;
    }

    function formatZnomCell(d) {
      const z = Number(d?.znom) || 4;
      if (Number(d?.coils) === 2) {
        const dm = String(d?.dvc_meas || 'series').toLowerCase();
        const zc = dm === 'parallel' ? z * 2 : (dm === 'single' ? z : z / 2);
        const s = Math.abs(zc - Math.round(zc)) < 0.05 ? String(Math.round(zc)) : zc.toFixed(1);
        return `${s}+${s}`;
      }
      return fmtNumSafe(z, 1);
    }

    function updateCatalogCounters() {
      const n = DRIVER_CATALOG.length;
      const btn = document.getElementById('btn-catalog-open');
      if (btn) btn.textContent = `Catálogo (${n})`;
      const hdr = document.getElementById('modal-catalog-title');
      if (hdr) hdr.textContent = `CATÁLOGO DE DRIVERS (${n})`;
    }

    function saveCatalogStorage() {
      try {
        localStorage.setItem(STORAGE_DB_KEY, JSON.stringify({
          schema: 'bassforge-driver-db/v1',
          factoryCount: FACTORY_CATALOG.length,
          updatedAt: new Date().toISOString(),
          drivers: DRIVER_CATALOG
        }));
      } catch (e) { console.warn('[BassForge DB] Falha ao salvar catálogo no localStorage:', e); if (typeof showToast === 'function') showToast('Aviso: armazenamento local indisponível.'); }
      updateCatalogCounters();
    }

    function loadCatalogStorage() {
      try {
        const raw = localStorage.getItem(STORAGE_DB_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          const arr = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.drivers) ? parsed.drivers : null);
          if (arr) {
            const seenIds = new Set();
            let maxId = 0;
            DRIVER_CATALOG = arr.map(d => {
              const s = CLAudioDatabaseAgent.sanitize(d);
              if (s.id > 0 && !seenIds.has(s.id)) {
                seenIds.add(s.id);
                if (s.id > maxId) maxId = s.id;
              } else {
                s.id = 0;
              }
              return s;
            });
            DRIVER_CATALOG.forEach(s => {
              if (!s.id) { s.id = ++maxId; seenIds.add(s.id); }
            });
            let migratedDvc = false;
            const factoryDvcByKey = new Map();
            for (const fd of FACTORY_CATALOG) {
              if (Number(fd.coils) === 2) {
                factoryDvcByKey.set(CLAudioDatabaseAgent.driverKey(fd.brand, fd.model, fd.znom, fd.reference_id), fd);
              }
            }
            if (factoryDvcByKey.size > 0) {
              for (let i = 0; i < DRIVER_CATALOG.length; i++) {
                const rawItem = arr[i];
                const cur = DRIVER_CATALOG[i];
                const fd = factoryDvcByKey.get(CLAudioDatabaseAgent.driverKey(cur.brand, cur.model, cur.znom, cur.reference_id));
                if (fd && (!rawItem || rawItem.coils === undefined)) {
                  cur.coils = 2;
                  cur.dvc_meas = fd.dvc_meas || 'series';
                  migratedDvc = true;
                }
              }
            }
            const savedFactoryCount = Number(parsed?.factoryCount || 0);
            if (arr.length > 0 && savedFactoryCount < FACTORY_CATALOG.length) {
              const existingKeys = new Set(DRIVER_CATALOG.map(x => CLAudioDatabaseAgent.driverKey(x.brand, x.model, x.znom, x.reference_id)));
              let nextId = CLAudioDatabaseAgent.nextId(DRIVER_CATALOG);
              for (const fd of FACTORY_CATALOG) {
                const k = CLAudioDatabaseAgent.driverKey(fd.brand, fd.model, fd.znom, fd.reference_id);
                if (!existingKeys.has(k)) {
                  existingKeys.add(k);
                  const s = CLAudioDatabaseAgent.sanitize(fd);
                  s.id = nextId++;
                  DRIVER_CATALOG.push(s);
                }
              }
              saveCatalogStorage();
              return;
            }
            if (migratedDvc) {
              saveCatalogStorage();
              return;
            }
            updateCatalogCounters();
            return;
          }
        }
      } catch (e) { console.warn('[BassForge DB] Falha ao ler catálogo do localStorage; restaurando catálogo de fábrica:', e); }
      DRIVER_CATALOG = FACTORY_CATALOG.map((d, idx) => {
        const s = CLAudioDatabaseAgent.sanitize(d);
        if (!s.id) s.id = idx + 1;
        return s;
      });
      saveCatalogStorage();
    }

    /**
     * @namespace CLAudioCrossValidation
     * @description Motor Físico Completo de 28 Parâmetros Eletroacústicos
     */
    const CLAudioCrossValidation = {
      audit(d, atmo = BF_ATMO_REF) {
        const { c, rho, gamma } = atmo;
        const Vas_m3 = (d.vas || 0) / 1000.0;
        const Sd_m2 = (d.sd || 0) / 10000.0;
        const hasCoreTS = d.fs > 0 && d.vas > 0 && d.qes > 0 && d.qms > 0 && d.sd > 0 && d.re > 0;
        const w0 = d.fs > 0 ? 2 * Math.PI * d.fs : 0;

        // 1. Parâmetros Eletromecânicos Fundamentais
        const Qts = (d.qes > 0 && d.qms > 0) ? (d.qes * d.qms) / (d.qes + d.qms) : 0;
        const Cms = (rho > 0 && c > 0 && Sd_m2 > 0) ? Vas_m3 / (rho * Math.pow(c, 2) * Math.pow(Sd_m2, 2)) : 0;
        const Kms = Cms > 0 ? 1.0 / Cms : 0;
        const Mms = (w0 > 0 && Cms > 0) ? 1.0 / (Math.pow(w0, 2) * Cms) : 0;
        const a_m = Sd_m2 > 0 ? Math.sqrt(Sd_m2 / Math.PI) : 0; // Raio do pistão em metros
        // Massa de radiação total em espaço livre 4π (ambos os lados = 2 * 4/3 * rho * a^3 = 8/3 * rho * a^3; Morse 1968)
        const Mma_free = (8.0 / 3.0) * rho * Math.pow(a_m, 3);
        const Mmd = Mms > 0 ? Math.max(Mms - Mma_free, 0) : 0;
        const Bl = (d.qes > 0 && Mms > 0 && d.re > 0) ? Math.sqrt((w0 * Mms * d.re) / d.qes) : 0;
        const Rms = (d.qms > 0 && Mms > 0) ? (w0 * Mms) / d.qms : 0;

        // 2. Parâmetros Acústicos
        const Cas = Cms * Math.pow(Sd_m2, 2);
        const Mas = Sd_m2 > 0 ? Mms / Math.pow(Sd_m2, 2) : 0;
        const Ras = Sd_m2 > 0 ? Rms / Math.pow(Sd_m2, 2) : 0;

        // 3. Dinâmica do Motor & Transientes Avançados
        const bl2_re = d.re > 0 ? Math.pow(Bl, 2) / d.re : 0; // N²/W (Densidade de força)
        const accel_factor = Mms > 0 ? Bl / Mms : 0; // m/s²/A (Aceleração do cone)
        const f_breakup = a_m > 0 ? c / (2 * Math.PI * a_m) : 0; // Breakup rígido do pistão em Hz
        const tau_e_ms = d.re > 0 ? (d.le / d.re) : 0; // ms
        const tau_m_ms = Math.pow(Bl, 2) > 0 ? ((Mms * d.re) / Math.pow(Bl, 2)) * 1000 : 0; // ms

        // 4. Curva de Ressonância de Impedância e Circuito Motricional
        const r0 = (d.qes > 0 && d.qms > 0) ? 1 + (d.qms / d.qes) : 1; // Razão de impedância
        const R0 = d.re * r0; // Impedância no pico de ressonância (Ω)
        const Res = (d.re > 0 && d.qes > 0 && d.qms > 0) ? d.re * (d.qms / d.qes) : 0;
        const Ces_uF = (Bl > 0 && Mms > 0) ? (Mms / (Bl * Bl)) * 1e6 : 0;
        const Les_mH = (Bl > 0 && Cms > 0) ? (Cms * Bl * Bl) * 1e3 : 0;
        const delta_f = (d.fs > 0 && d.qms > 0) ? (d.fs * Math.sqrt(r0)) / d.qms : 0; // Largura de banda em Z12 = sqrt(Re * R0) (Hz)
        const f1 = delta_f > 0 ? (-delta_f + Math.sqrt(Math.pow(delta_f, 2) + 4 * Math.pow(d.fs, 2))) / 2 : 0;
        const f2 = f1 + delta_f;

        // 5. Eficiência, Potência & Limites (First-Principles 2π sr @ p_ref = 20 µPa)
        const eta0 = (hasCoreTS && c > 0) ? ((4 * Math.pow(Math.PI, 2)) / Math.pow(c, 3)) * ((Math.pow(d.fs, 3) * Vas_m3) / d.qes) : 0;
        const k_spl = (rho * c) / (2 * Math.PI * 4e-10);
        const SPL1W = eta0 > 0 ? 10 * Math.log10(k_spl * eta0) : null;
        const SPL2_83 = (SPL1W !== null && d.re > 0) ? SPL1W + 10 * Math.log10(8.0 / d.re) : SPL1W;
        const SPL_max_term = (SPL1W !== null && d.pe > 0) ? SPL1W + 10 * Math.log10(d.pe) : SPL1W;
        const Pac_max = eta0 > 0 ? eta0 * (d.pe || 1) : 0;
        const Vd = (d.sd * (d.xmax / 10.0)) / 1000.0;
        const EBP = d.qes > 0 ? d.fs / d.qes : 0;
        const isUnderhung = d.hvc > 0 && d.hgap > 0 && d.hvc < d.hgap;
        const x_geom = (d.hvc > 0 && d.hgap > 0) ? Math.abs(d.hvc - d.hgap) / 2 : d.xmax;

        // 6. Rotas de Auditoria Classe I de Fs (Não-Tautológicas quando Mms/Bl de catálogo são informados)
        const hasMmsCat = (d.mms_cat || 0) > 0;
        const hasBlCat = (d.bl_cat || 0) > 0;
        const hasCatalogAudit = hasMmsCat || hasBlCat;
        const Mms_audit = hasMmsCat ? (d.mms_cat / 1000.0) : Mms;
        const Bl_audit = hasBlCat ? d.bl_cat : Bl;

        const fs_1 = (Mms_audit > 0 && Cms > 0) ? 1.0 / (2 * Math.PI * Math.sqrt(Mms_audit * Cms)) : 0;
        const fs_2 = fs_1;
        const fs_3 = (Mms_audit > 0 && d.re > 0 && d.qes > 0) ? (d.qes * Math.pow(Bl_audit, 2)) / (2 * Math.PI * Mms_audit * d.re) : 0;

        const dev_1 = (d.fs > 0 && fs_1 > 0) ? Math.abs((fs_1 - d.fs) / d.fs) * 100.0 : 0;
        const dev_2 = dev_1;
        const dev_3 = (d.fs > 0 && fs_3 > 0) ? Math.abs((fs_3 - d.fs) / d.fs) * 100.0 : 0;
        const worst_dev = Math.max(dev_1, dev_3);

        const dev_mms_pct = (hasMmsCat && Mms > 0) ? ((d.mms_cat - Mms * 1000) / (Mms * 1000)) * 100.0 : null;
        const dev_bl_pct = (hasBlCat && Bl > 0) ? ((d.bl_cat - Bl) / Bl) * 100.0 : null;
        const dev_xmax_pct = (d.hvc > 0 && d.hgap > 0 && x_geom > 0 && d.xmax > 0) ? ((d.xmax - x_geom) / x_geom) * 100.0 : null;

        const p_atm = (rho * c * c) / gamma;

        let veredito = 'VERIFIED';
        let vereditoClass = 'good';
        let vereditoLabel = hasCatalogAudit ? 'Consistente (≤ 5%)' : 'T/S Derivado (sem Mms/Bl cat.)';

        if (!hasCoreTS) {
          veredito = 'INCOMPLETE'; vereditoClass = 'warn'; vereditoLabel = 'Incompleto (preencha T/S)';
        } else if (worst_dev > 10.0) {
          veredito = 'INCONSISTENT'; vereditoClass = 'bad'; vereditoLabel = 'Inconsistente (> 10%)';
        } else if (worst_dev > 5.0) {
          veredito = 'TOLERATED'; vereditoClass = 'warn'; vereditoLabel = 'Tolerado (5–10%)';
        }

        return {
          atmo: { c, rho, gamma, p_atm },
          hasCoreTS, isUnderhung,
          // Fundamentais
          Qts, Cms, Cms_mm_N: Cms * 1000, Kms, Kms_N_mm: Kms / 1000,
          Mms, Mms_g: Mms * 1000, Mmd_g: Mmd * 1000, Bl, Rms, Cas, Mas, Ras,
          radius_cm: a_m * 100, radius_mm: a_m * 1000,
          // Dinâmica & Motor
          bl2_re, accel_factor, f_breakup, tau_e_ms, tau_m_ms,
          // Curva de Impedância & Circuito Motricional
          r0, R0, Res, Ces_uF, Les_mH, delta_f, f1, f2,
          // Eficiência & SPL
          eta0, eta0_pct: eta0 * 100, SPL1W, SPL2_83, SPL_max_term, Pac_max, Vd, EBP, x_geom,
          // Auditoria
          hasMmsCat, hasBlCat, hasCatalogAudit, dev_mms_pct, dev_bl_pct, dev_xmax_pct,
          fs_1, fs_2, fs_3, dev_1, dev_2, dev_3, worst_dev,
          veredito, vereditoClass, vereditoLabel
        };
      }
    };

    let currentCalculation = null;
    let selectedDBId = null;
    let parsedTsvData = [];
    let editingDriverMeta = null;

    function updateFormModeBadge() {
      const el = document.getElementById('form-mode-badge');
      if (!el) return;
      el.textContent = (editingDriverMeta && editingDriverMeta.id > 0) ? `Editando #${editingDriverMeta.id}` : 'Novo';
    }

    const FORM_FIELD_IDS = ['inp-brand', 'inp-model', 'inp-dia', 'inp-znom', 'inp-pe', 'inp-sd', 'inp-fs', 'inp-vas', 'inp-qes', 'inp-qms', 'inp-xmax', 'inp-re', 'inp-le', 'inp-coils', 'inp-mms', 'inp-bl', 'inp-vsub'];

    function applyFormValidationUI(val) {
      const invalidSet = new Set((val && val.invalidIds) || []);
      FORM_FIELD_IDS.forEach(id => {
        const el = document.getElementById(id);
        if (el && el.classList) el.classList.toggle('field-invalid', invalidSet.has(id));
      });
      const msgEl = document.getElementById('form-validation-msg');
      if (msgEl) {
        if (val && !val.valid && val.errors.length) {
          msgEl.style.display = 'block';
          msgEl.textContent = val.errors.join(' · ');
        } else {
          msgEl.style.display = 'none';
          msgEl.textContent = '';
        }
      }
    }

    window.addEventListener('DOMContentLoaded', () => {
      loadCatalogStorage();
      if (DRIVER_CATALOG.length > 0) {
        carregarNoFormulario(DRIVER_CATALOG[0]);
      } else {
        onParamInput();
      }
      renderTable();
    });

    function parseCoilVal(s) {
      const t = String(s ?? '').trim().replace(',', '.');
      return t === '' ? NaN : Number(t);
    }

    function parseZnomText(raw) {
      const s = String(raw ?? '').trim().replace(/,/g, '.');
      if (!s) return { znom: 0, isPlus: false };
      if (s.includes('+')) {
        const parts = s.split('+').map(x => parseFloat(x.trim()));
        if (parts.length === 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1]) && parts[0] > 0 && parts[1] > 0) {
          return { znom: parts[0] + parts[1], isPlus: true };
        }
        return { znom: 0, isPlus: true };
      }
      const n = parseFloat(s);
      return { znom: Number.isFinite(n) ? n : 0, isPlus: false };
    }

    function onZnomInput() {
      const zEl = document.getElementById('inp-znom');
      const ct = document.getElementById('inp-coil-type');
      const dm = document.getElementById('inp-dvc-meas');
      if (zEl && ct && String(zEl.value || '').includes('+')) {
        ct.value = '2';
        if (dm && !dm.value) dm.value = 'series';
      }
      onParamInput();
    }

    function onCoilTypeChange() {
      const ct = document.getElementById('inp-coil-type');
      const dm = document.getElementById('inp-dvc-meas');
      const zEl = document.getElementById('inp-znom');
      const isDvc = ct && parseInt(ct.value, 10) === 2;
      if (dm && isDvc && !dm.value) dm.value = 'series';
      if (zEl) {
        const parsed = parseZnomText(zEl.value);
        if (isDvc && !parsed.isPlus && parsed.znom > 0) {
          const zc = parsed.znom / 2;
          const zs = Math.abs(zc - Math.round(zc)) < 0.05 ? String(Math.round(zc)) : zc.toFixed(1);
          zEl.value = `${zs}+${zs}`;
        } else if (!isDvc && parsed.isPlus && parsed.znom > 0) {
          zEl.value = Math.abs(parsed.znom - Math.round(parsed.znom)) < 0.05 ? String(Math.round(parsed.znom)) : parsed.znom.toFixed(1);
        }
      }
      onParamInput();
    }

    function getFormValues() {
      const raw = id => document.getElementById(id)?.value;
      const g = id => parseFloat(raw(id)) || 0;
      const t = id => String(raw(id) || '').trim();

      const coilsStr = t('inp-coils');
      let hvc = 0, hgap = 0, coilsInvalid = false;
      if (coilsStr) {
        if (!coilsStr.includes('/')) {
          coilsInvalid = true;
        } else {
          const parts = coilsStr.split('/');
          const p0 = parseCoilVal(parts[0]), p1 = parseCoilVal(parts[1]);
          if (parts.length !== 2 || !Number.isFinite(p0) || !Number.isFinite(p1) || p0 < 0 || p1 < 0) {
            coilsInvalid = true;
          } else {
            hvc = p0; hgap = p1;
          }
        }
      }

      const rawLe = String(raw('inp-le') ?? '').trim();
      const leVal = rawLe === '' ? undefined : rawLe;

      const zParsed = parseZnomText(raw('inp-znom'));
      const coilsFinal = (zParsed.isPlus || parseInt(document.getElementById('inp-coil-type')?.value, 10) === 2) ? 2 : 1;

      return CLAudioDatabaseAgent.sanitize({
        id: editingDriverMeta?.id || 0,
        reference_id: editingDriverMeta?.reference_id || '',
        spec_version: editingDriverMeta?.spec_version || '',
        spec_class: editingDriverMeta?.spec_class || '',
        validated_domains: editingDriverMeta?.validated_domains || [],
        pending_domains: editingDriverMeta?.pending_domains || [],
        brand: t('inp-brand'), model: t('inp-model'), series: t('inp-series'),
        year: g('inp-year'), diameter_in: g('inp-dia'), znom: zParsed.znom,
        pe: g('inp-pe'), sd: g('inp-sd'), fs: g('inp-fs'), vas: g('inp-vas'),
        qes: g('inp-qes'), qms: g('inp-qms'), xmax: g('inp-xmax'), re: g('inp-re'),
        le: leVal, hvc, hgap, _coilsInvalid: coilsInvalid,
        mms_cat: g('inp-mms'), bl_cat: g('inp-bl'), vsub: g('inp-vsub'),
        coils: coilsFinal,
        dvc_meas: zParsed.isPlus ? 'series' : (document.getElementById('inp-dvc-meas')?.value || 'series'),
        origin: document.getElementById('inp-origin')?.value || 'datasheet'
      });
    }

    function onParamInput() {
      const d = getFormValues();
      const msgEl = document.getElementById('form-validation-msg');
      if (msgEl && msgEl.style.display === 'block') {
        applyFormValidationUI(CLAudioDatabaseAgent.validate(d));
      }
      currentCalculation = CLAudioCrossValidation.audit(d);
      const c = currentCalculation;

      // 1. Mecânica & Acústica
      document.getElementById('drv-qts').textContent = c.Qts > 0 ? c.Qts.toFixed(3) : '—';
      document.getElementById('drv-cms').textContent = c.Cms > 0 ? c.Cms_mm_N.toFixed(3) + ' mm/N' : '—';
      document.getElementById('drv-kms').textContent = c.Kms > 0 ? c.Kms_N_mm.toFixed(1) + ' N/mm' : '—';
      document.getElementById('drv-mms').textContent = c.Mms > 0 ? c.Mms_g.toFixed(1) + ' g' : '—';
      document.getElementById('drv-mmd').textContent = c.Mms > 0 ? c.Mmd_g.toFixed(1) + ' g' : '—';
      document.getElementById('drv-rms').textContent = c.Rms > 0 ? c.Rms.toFixed(2) + ' kg/s' : '—';
      document.getElementById('drv-cas').textContent = c.Cas > 0 ? (c.Cas * 1e8).toFixed(2) + ' ×10⁻⁸' : '—';
      document.getElementById('drv-mas').textContent = c.Mas > 0 ? c.Mas.toFixed(1) + ' kg/m⁴' : '—';
      document.getElementById('drv-ras').textContent = c.Ras > 0 ? c.Ras.toFixed(0) + ' N·s/m⁵' : '—';
      document.getElementById('drv-radius').textContent = c.radius_cm > 0 ? c.radius_cm.toFixed(2) + ' cm' : '—';
      document.getElementById('badge-ebp').textContent = c.EBP > 0 ? 'EBP: ' + c.EBP.toFixed(1) : 'EBP: —';

      // 2. Dinâmica & Motor
      document.getElementById('drv-bl').textContent = c.Bl > 0 ? c.Bl.toFixed(2) + ' T·m' : '—';
      document.getElementById('drv-bl2re').textContent = c.bl2_re > 0 ? c.bl2_re.toFixed(1) + ' N²/W' : '—';
      document.getElementById('drv-motor-dense').textContent = c.bl2_re > 0 ? 'Bl²/Re: ' + c.bl2_re.toFixed(1) + ' N²/W' : 'Bl²/Re: —';
      document.getElementById('drv-accel').textContent = c.accel_factor > 0 ? c.accel_factor.toFixed(1) + ' m/s²/A' : '—';
      document.getElementById('drv-fbreak').textContent = c.f_breakup > 0 ? Math.round(c.f_breakup) + ' Hz' : '—';
      document.getElementById('drv-taue').textContent = d.re > 0 ? c.tau_e_ms.toFixed(2) + ' ms' : '—';
      document.getElementById('drv-taum').textContent = c.tau_m_ms > 0 ? c.tau_m_ms.toFixed(2) + ' ms' : '—';
      const setOptText = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
      setOptText('drv-ces', c.Ces_uF > 0 ? c.Ces_uF.toFixed(1) + ' µF' : '—');
      setOptText('drv-les', c.Les_mH > 0 ? c.Les_mH.toFixed(2) + ' mH' : '—');
      setOptText('drv-res', c.Res > 0 ? c.Res.toFixed(1) + ' Ω' : '—');
      const setDevPill = (id, pct) => {
        const el = document.getElementById(id);
        if (!el) return;
        if (pct === null || !Number.isFinite(pct)) {
          el.textContent = '';
          el.className = 'dev-pill';
          return;
        }
        const abs = Math.abs(pct);
        el.textContent = `${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%`;
        el.className = 'dev-pill ' + (abs <= 5 ? 'ok' : (abs <= 10 ? 'warn' : 'bad'));
      };
      setDevPill('dev-mms', c.dev_mms_pct);
      setDevPill('dev-bl', c.dev_bl_pct);
      setDevPill('dev-xmax', c.dev_xmax_pct);

      // 3. Eficiência & Limites
      document.getElementById('drv-eta').textContent = c.eta0 > 0 ? c.eta0_pct.toFixed(2) + ' %' : '—';
      document.getElementById('drv-spl1w').textContent = c.SPL1W !== null ? c.SPL1W.toFixed(1) + ' dB' : '—';
      document.getElementById('drv-spl2v').textContent = c.SPL2_83 !== null ? c.SPL2_83.toFixed(1) + ' dB' : '—';
      document.getElementById('drv-splmax').textContent = (c.SPL_max_term !== null && d.pe > 0) ? c.SPL_max_term.toFixed(1) + ' dB' : '—';
      document.getElementById('drv-splmax-badge').textContent = (c.SPL_max_term !== null && d.pe > 0) ? 'SPL Max: ' + c.SPL_max_term.toFixed(1) + ' dB' : 'SPL Max: —';
      document.getElementById('drv-pac').textContent = (c.eta0 > 0 && d.pe > 0) ? c.Pac_max.toFixed(1) + ' W ac' : '—';
      document.getElementById('drv-vd').textContent = c.Vd > 0 ? c.Vd.toFixed(3) + ' L' : '—';
      document.getElementById('drv-xgeom').textContent = c.x_geom > 0 ? c.x_geom.toFixed(2) + ' mm' + (c.isUnderhung ? ' (underhung)' : '') : '—';
      document.getElementById('drv-r0').textContent = c.R0 > 0 ? c.R0.toFixed(1) + ' Ω' : '—';

      // 4. Painel de Auditoria Cruzada
      const lblAtmo = document.getElementById('lbl-atmo-cond');
      if (lblAtmo && c.atmo) {
        lblAtmo.textContent = `c = ${c.atmo.c.toFixed(2)} m/s · ρ = ${c.atmo.rho.toFixed(4)} kg/m³ · P₀ = ${(c.atmo.p_atm / 100).toFixed(2)} hPa`;
      }
      document.getElementById('aud-fs-1').textContent = c.hasMmsCat && c.fs_1 > 0 ? `${c.fs_1.toFixed(2)} Hz (${c.dev_1.toFixed(1)}%)` : '— (informe Mms cat.)';
      document.getElementById('aud-fs-3').textContent = (c.hasBlCat || c.hasMmsCat) && c.fs_3 > 0 ? `${c.fs_3.toFixed(2)} Hz (${c.dev_3.toFixed(1)}%)` : '— (informe Bl/Mms cat.)';
      const devParts = [];
      if (c.dev_mms_pct !== null) devParts.push(`ΔMms ${c.dev_mms_pct >= 0 ? '+' : ''}${c.dev_mms_pct.toFixed(1)}%`);
      if (c.dev_bl_pct !== null) devParts.push(`ΔBl ${c.dev_bl_pct >= 0 ? '+' : ''}${c.dev_bl_pct.toFixed(1)}%`);
      document.getElementById('aud-fs-2').textContent = devParts.length ? devParts.join(' · ') : 'Modo derivado (sem cat.)';
      document.getElementById('aud-r0').textContent = c.R0 > 0 ? `${c.R0.toFixed(1)} Ω (r₀: ${c.r0.toFixed(1)})` : '—';
      document.getElementById('aud-deltaf').textContent = c.delta_f > 0 ? `${c.delta_f.toFixed(1)} Hz (${c.f1.toFixed(0)} - ${c.f2.toFixed(0)}Hz)` : '—';
      document.getElementById('aud-p-imp').textContent = '20 °C · 1013.25 hPa (ar seco)';

      const vCard = document.getElementById('aud-veredito-card');
      const vColor = (c.vereditoClass === 'good' ? 'var(--status-ok)' : (c.vereditoClass === 'warn' ? 'var(--status-warn)' : 'var(--status-err)'));
      vCard.style.borderLeftColor = vColor;
      const vTitle = document.getElementById('aud-ver-title');
      vTitle.style.color = vColor;
      vTitle.textContent = c.vereditoLabel.toUpperCase();
      const vDot = document.getElementById('aud-ver-dot');
      if (vDot) vDot.style.background = vColor;
      if (!c.hasCoreTS) {
        document.getElementById('aud-ver-desc').textContent = 'Preencha os parâmetros T/S obrigatórios (Fs, Vas, Qes, Qms, Sd, Re) para calcular e auditar o transdutor.';
      } else if (c.hasCatalogAudit) {
        document.getElementById('aud-ver-desc').textContent = `Auditoria independente (Mms/Bl) · Desvio máx. Fs: ${c.worst_dev.toFixed(1)}%${devParts.length ? ' · ' + devParts.join(' · ') : ''}`;
        const secAud = document.getElementById('sec-audit-details');
        if (secAud && c.vereditoClass !== 'good') secAud.open = true;
      } else {
        document.getElementById('aud-ver-desc').textContent = `Modo derivado (Mms/Bl calculados de Vas/Qes). Informe Mms/Bl de catálogo para validação cruzada · Aceleração: ${c.accel_factor.toFixed(0)} m/s²/A.`;
      }
    }

    function estimarSdPorDiametro() {
      const dia = parseFloat(document.getElementById('inp-dia')?.value);
      if (!Number.isFinite(dia) || dia < 1 || dia > 48) {
        showToast('Informe o diâmetro nominal (″) entre 1 e 48 para estimar Sd.');
        return;
      }
      const dEffCm = 0.855 * dia * 2.54;
      const sdEst = Math.round(Math.PI * Math.pow(dEffCm / 2, 2));
      const el = document.getElementById('inp-sd');
      if (el) el.value = String(sdEst);
      onParamInput();
      showToast(`Sd estimado: ${sdEst} cm² (pistão ~0,855×${dia}″). Confira com o datasheet.`);
    }

    function estimarXmaxPorBobina() {
      const txt = String(document.getElementById('inp-coils')?.value || '').trim();
      const parts = txt.split('/');
      const hvc = parseCoilVal(parts[0]), hgap = parseCoilVal(parts[1]);
      if (parts.length !== 2 || !Number.isFinite(hvc) || !Number.isFinite(hgap) || hvc <= 0 || hgap <= 0) {
        showToast('Preencha HVC / HGAP (ex.: 29 / 12 mm) para calcular Xmax geométrico.');
        return;
      }
      const xGeom = Math.abs(hvc - hgap) / 2;
      const el = document.getElementById('inp-xmax');
      if (el) el.value = xGeom.toFixed(2);
      onParamInput();
      showToast(hvc < hgap
        ? `Xmax geométrico: ${xGeom.toFixed(2)} mm (bobina underhung: Hvc < Hgap).`
        : `Xmax geométrico: ${xGeom.toFixed(2)} mm (|${hvc} − ${hgap}| / 2).`);
    }

    function adicionarTabela() {
      const d = getFormValues();
      const val = CLAudioDatabaseAgent.validate(d);
      applyFormValidationUI(val);
      if (!val.valid) {
        showToast('Corrija os campos destacados antes de salvar.');
        return;
      }

      const dKey = CLAudioDatabaseAgent.driverKey(d.brand, d.model, d.znom, d.reference_id);
      const keyIdx = DRIVER_CATALOG.findIndex(x => CLAudioDatabaseAgent.driverKey(x.brand, x.model, x.znom, x.reference_id) === dKey);
      const editIdx = (editingDriverMeta && editingDriverMeta.id > 0)
        ? DRIVER_CATALOG.findIndex(x => x.id === editingDriverMeta.id)
        : -1;

      if (keyIdx >= 0 && (editIdx < 0 || keyIdx === editIdx)) {
        d.id = DRIVER_CATALOG[keyIdx].id || CLAudioDatabaseAgent.nextId(DRIVER_CATALOG);
        DRIVER_CATALOG[keyIdx] = d;
      } else if (editIdx >= 0 && keyIdx < 0) {
        d.id = DRIVER_CATALOG[editIdx].id;
        DRIVER_CATALOG[editIdx] = d;
      } else if (keyIdx >= 0) {
        d.id = DRIVER_CATALOG[keyIdx].id || CLAudioDatabaseAgent.nextId(DRIVER_CATALOG);
        DRIVER_CATALOG[keyIdx] = d;
      } else {
        d.id = CLAudioDatabaseAgent.nextId(DRIVER_CATALOG);
        DRIVER_CATALOG.unshift(d);
      }

      editingDriverMeta = {
        id: d.id,
        reference_id: d.reference_id || '',
        spec_version: d.spec_version || '',
        spec_class: d.spec_class || '',
        validated_domains: Array.isArray(d.validated_domains) ? d.validated_domains.slice() : [],
        pending_domains: Array.isArray(d.pending_domains) ? d.pending_domains.slice() : []
      };
      updateFormModeBadge();
      selectedDBId = d.id;
      saveCatalogStorage();
      const sorted = sortDriversByBrandModel(DRIVER_CATALOG);
      const sortedIdx = sorted.findIndex(x => x.id === d.id);
      if (sortedIdx >= 0) dbCurrentPage = Math.floor(sortedIdx / DB_PAGE_SIZE) + 1;
      renderTable();
      const bLoad = document.getElementById('btn-load-driver'); if (bLoad) bLoad.disabled = false;
      const bDel = document.getElementById('btn-del-driver'); if (bDel) bDel.disabled = false;
      syncSendToSimButton(d);
      showToast(`Driver ${d.brand} ${d.model} salvo no banco local.`);
    }

    let _toastTimer = null;
    function showToast(msg) {
      const el = document.getElementById('bf-toast');
      if (!el) return;
      el.textContent = msg;
      el.classList.add('show');
      clearTimeout(_toastTimer);
      _toastTimer = setTimeout(() => el.classList.remove('show'), 2800);
    }

    const _auditCache = new WeakMap();
    function getCachedAudit(d) {
      let res = _auditCache.get(d);
      if (!res) {
        res = CLAudioCrossValidation.audit(d);
        _auditCache.set(d, res);
      }
      return res;
    }

    let dbCurrentPage = 1;
    let dbLastPageCount = 1;
    let dbLastPageIds = [];
    const DB_PAGE_SIZE = 100;
    let dbColsEssential = true;
    let _dbSearchTimer = null;

    function scheduleRenderTable() {
      dbCurrentPage = 1;
      clearTimeout(_dbSearchTimer);
      _dbSearchTimer = setTimeout(() => renderTable(), 120);
    }

    function changeDbPage(delta) {
      dbCurrentPage = Math.max(1, dbCurrentPage + delta);
      renderTable();
    }

    function toggleDbColumnMode() {
      dbColsEssential = !dbColsEssential;
      const tbl = document.getElementById('db-table');
      if (tbl) tbl.classList.toggle('db-table--essential', dbColsEssential);
      const btn = document.getElementById('btn-cols-mode');
      if (btn) btn.textContent = dbColsEssential ? 'Colunas: Essencial (12)' : 'Colunas: Completo (37)';
    }

    function resetDbFilters() {
      ['db-search', 'flt-pe-min', 'flt-fs-max', 'flt-qts-max'].forEach(id => { const e = document.getElementById(id); if (e) e.value = ''; });
      const t = document.getElementById('flt-topo'); if (t) t.value = 'all';
      const d = document.getElementById('flt-dia'); if (d) d.value = '0';
      dbCurrentPage = 1;
      renderTable();
    }

    function driverMatchesTopo(d, topo) {
      if (topo === 'all') return true;
      const ebp = (d.fs > 0 && d.qes > 0) ? (d.fs / d.qes) : 0;
      const qts = (d.qes > 0 && d.qms > 0) ? (d.qes * d.qms) / (d.qes + d.qms) : 0.45;
      const big = (parseFloat(d.diameter_in) || 12) >= 8;
      if (topo === 'sealed') return ebp < 55 || qts > 0.52;
      if (topo === 'bass-reflex') return ebp >= 50;
      if (topo === 'bp4') return big && ebp >= 42 && ebp <= 90;
      if (topo === 'bp6') return big && ebp > 80 && qts <= 0.46;
      if (topo === 'planar') return big && ebp >= 65;
      return true;
    }

    function sortDriversByBrandModel(list) {
      return list.slice().sort((a, b) => {
        const br = String(a.brand || '').localeCompare(String(b.brand || ''), 'pt-BR', { numeric: true, sensitivity: 'base' });
        if (br !== 0) return br;
        return String(a.model || '').localeCompare(String(b.model || ''), 'pt-BR', { numeric: true, sensitivity: 'base' });
      });
    }

    function renderTable() {
      const tbody = document.getElementById('db-table-body');
      const search = (document.getElementById('db-search')?.value || '').toLowerCase();
      const fltTopo = document.getElementById('flt-topo')?.value || 'all';
      const fltDia = parseFloat(document.getElementById('flt-dia')?.value) || 0;
      const fltPeMin = parseFloat(document.getElementById('flt-pe-min')?.value) || 0;
      const fltFsMax = parseFloat(document.getElementById('flt-fs-max')?.value) || 0;
      const fltQtsMax = parseFloat(document.getElementById('flt-qts-max')?.value) || 0;
      if (!tbody) return;

      const filtered = sortDriversByBrandModel(DRIVER_CATALOG.filter(d => {
        if (search && !(d.brand + ' ' + d.model + ' ' + (d.series || '')).toLowerCase().includes(search)) return false;
        if (fltDia > 0 && Math.abs((parseFloat(d.diameter_in) || 0) - fltDia) > 0.6) return false;
        if (fltPeMin > 0 && (parseFloat(d.pe) || 0) < fltPeMin) return false;
        if (fltFsMax > 0 && (parseFloat(d.fs) || 0) > fltFsMax) return false;
        if (fltQtsMax > 0) {
          const qts = (d.qes > 0 && d.qms > 0) ? (d.qes * d.qms) / (d.qes + d.qms) : 99;
          if (qts > fltQtsMax) return false;
        }
        return driverMatchesTopo(d, fltTopo);
      }));

      const countEl = document.getElementById('db-total-count');
      if (countEl) {
        countEl.textContent = filtered.length < DRIVER_CATALOG.length
          ? `${filtered.length} / ${DRIVER_CATALOG.length}`
          : String(filtered.length);
      }

      if (selectedDBId !== null && !filtered.some(d => d.id === selectedDBId)) {
        selectedDBId = null;
        const bLoad = document.getElementById('btn-load-driver'); if (bLoad) bLoad.disabled = true;
        const bDel = document.getElementById('btn-del-driver'); if (bDel) bDel.disabled = true;
        const bSim = document.getElementById('btn-send-sim'); if (bSim) bSim.disabled = true;
      }

      const totalPages = Math.max(1, Math.ceil(filtered.length / DB_PAGE_SIZE));
      dbLastPageCount = totalPages;
      if (dbCurrentPage > totalPages) dbCurrentPage = totalPages;
      if (dbCurrentPage < 1) dbCurrentPage = 1;
      const startIdx = (dbCurrentPage - 1) * DB_PAGE_SIZE;
      const pageItems = filtered.slice(startIdx, startIdx + DB_PAGE_SIZE);
      dbLastPageIds = pageItems.map(d => d.id);

      const pageInfoEl = document.getElementById('db-page-info');
      const pageNumEl = document.getElementById('db-page-num');
      const prevBtn = document.getElementById('btn-page-prev');
      const nextBtn = document.getElementById('btn-page-next');
      if (pageInfoEl) {
        pageInfoEl.textContent = filtered.length === 0
          ? `Exibindo 0 de ${DRIVER_CATALOG.length}`
          : `Exibindo ${startIdx + 1}–${startIdx + pageItems.length} de ${filtered.length}`;
      }
      if (pageNumEl) pageNumEl.textContent = `Pág. ${dbCurrentPage} / ${totalPages}`;
      if (prevBtn) prevBtn.disabled = (dbCurrentPage <= 1 || filtered.length === 0);
      if (nextBtn) nextBtn.disabled = (dbCurrentPage >= totalPages || filtered.length === 0);

      if (filtered.length === 0) {
        tbody.innerHTML = `<tr class="db-empty-row"><td colspan="37" class="db-empty-state"><span class="db-empty-inner">Nenhum driver encontrado para os filtros atuais. <button type="button" class="btn" onclick="resetDbFilters()">Limpar filtros</button></span></td></tr>`;
        return;
      }

      tbody.innerHTML = pageItems.map(d => {
        const isSel = (d.id === selectedDBId);
        const aud = getCachedAudit(d);
        const isReference = d.origin === 'synthetic_reference';
        const origCode = isReference ? 'R' : (d.origin === 'measured' ? 'M' : (d.origin === 'hybrid' ? 'H' : 'D'));
        const origBg = isReference ? 'rgba(124,58,237,0.18)' : (d.origin === 'measured' ? 'rgba(46,160,112,0.22)' : (d.origin === 'hybrid' ? 'rgba(212,148,42,0.22)' : 'rgba(148,163,184,0.16)'));
        const origFg = isReference ? '#c4b5fd' : (d.origin === 'measured' ? 'var(--status-ok)' : (d.origin === 'hybrid' ? 'var(--status-warn)' : 'var(--txt2)'));
        const originTitle = isReference ? 'Referência sintética — não é datasheet nem medição experimental' : d.origin;

        return `
          <tr data-id="${d.id}" tabindex="0" class="${isSel ? 'selected' : ''}" onclick="selectRow(${d.id})" ondblclick="selectRow(${d.id}); carregarLinhaSelecionada();" onkeydown="handleDbRowKeydown(event, ${d.id})" title="Setas ↑/↓ para navegar · Duplo clique ou Enter para carregar no formulário">
            <td class="col-ext">${d.id}</td>
            <td class="col-ext"><span title="${escapeHtmlStr(originTitle)}" style="background:${origBg};color:${origFg};padding:1px 5px;border-radius:2px;font-size:10px;font-weight:600;">${origCode}</span></td>
            <td><b>${escapeHtmlStr(d.brand)}</b></td><td>${escapeHtmlStr(d.model)}${Number(d.coils) === 2 ? ' <span title="Bobina Dupla (DVC)" style="background:rgba(56,189,248,0.16);color:var(--acc);padding:0 4px;border-radius:2px;font-size:9px;font-weight:700;">DVC</span>' : ''}</td><td class="col-ext">${escapeHtmlStr(d.series || '—')}</td><td class="col-ext">${escapeHtmlStr(d.year || 2024)}</td><td>${fmtNumSafe(d.diameter_in, 1)}″</td>
            <td class="col-ext">${formatZnomCell(d)}</td><td>${fmtNumSafe(d.pe, 0)}</td><td class="col-ext">${fmtNumSafe(d.sd, 0)}</td><td>${fmtNumSafe(d.fs, 1)}</td><td>${fmtNumSafe(d.vas, 1)}</td><td class="col-ext">${fmtNumSafe(d.qes, 3)}</td><td class="col-ext">${fmtNumSafe(d.qms, 2)}</td>
            <td>${fmtNumSafe(d.xmax, 1)}</td><td>${fmtNumSafe(d.re, 2)}</td><td class="col-ext">${fmtNumSafe(d.le, 2)}</td><td class="col-ext">${fmtNumSafe(d.hvc || 0, 1)}</td><td class="col-ext">${fmtNumSafe(d.hgap || 0, 1)}</td>
            <td class="col-ext">${d.mms_cat > 0 ? fmtNumSafe(d.mms_cat, 1) : '—'}</td><td class="col-ext">${d.bl_cat > 0 ? fmtNumSafe(d.bl_cat, 2) : '—'}</td><td class="col-ext">${fmtNumSafe(d.vsub || CLAudioDatabaseAgent.estimateVsub(d.diameter_in), 1)}</td>
            <td class="calc">${fmtNumSafe(aud.Qts, 3)}</td>
            <td class="calc col-ext">${fmtNumSafe(aud.Cms_mm_N, 3)}</td>
            <td class="calc col-ext">${fmtNumSafe(aud.Kms_N_mm, 1)}</td>
            <td class="calc col-ext">${fmtNumSafe(aud.Mms_g, 1)}</td>
            <td class="calc col-ext">${fmtNumSafe(aud.Bl, 2)}</td>
            <td class="calc col-ext">${fmtNumSafe(aud.Rms, 2)}</td>
            <td class="calc col-ext">${fmtNumSafe(aud.bl2_re, 1)}</td>
            <td class="calc col-ext">${fmtNumSafe(aud.accel_factor, 0)}</td>
            <td class="calc col-ext">${fmtNumSafe(aud.eta0_pct, 2)}%</td>
            <td class="calc col-ext">${fmtNumSafe(aud.SPL1W, 1)}</td>
            <td class="calc col-ext">${fmtNumSafe(aud.SPL2_83, 1)}</td>
            <td class="calc" style="color:var(--acc)">${fmtNumSafe(aud.SPL_max_term, 1)}</td>
            <td class="calc col-ext">${fmtNumSafe(aud.Vd, 3)}</td>
            <td class="calc">${fmtNumSafe(aud.EBP, 0)}</td>
            <td style="color:${aud.vereditoClass === 'good' ? 'var(--status-ok)' : (aud.vereditoClass === 'warn' ? 'var(--status-warn)' : 'var(--status-err)')}">${escapeHtmlStr(aud.vereditoLabel)}</td>
          </tr>
        `;
      }).join('');
    }

    function selectRow(id, opts = {}) {
      selectedDBId = id;
      const bLoad = document.getElementById('btn-load-driver'); if (bLoad) bLoad.disabled = false;
      const bDel = document.getElementById('btn-del-driver'); if (bDel) bDel.disabled = false;
      const drvSel = DRIVER_CATALOG.find(x => x.id === id) || null;
      syncSendToSimButton(drvSel);
      const tbody = document.getElementById('db-table-body');
      if (tbody && tbody.querySelector) {
        const prev = tbody.querySelector('tr.selected');
        if (prev && prev.classList) prev.classList.remove('selected');
        const next = tbody.querySelector(`tr[data-id="${id}"]`);
        if (next) {
          if (next.classList) next.classList.add('selected');
          if (opts.scroll && next.scrollIntoView) next.scrollIntoView({ block: 'nearest' });
          if (opts.focus && next.focus) next.focus({ preventScroll: true });
        }
      }
    }

    function moveDbRowSelection(delta) {
      if (!dbLastPageIds.length) return false;
      let idx = dbLastPageIds.indexOf(selectedDBId);
      let nextIdx;
      if (delta === 'first') {
        nextIdx = 0;
      } else if (delta === 'last') {
        nextIdx = dbLastPageIds.length - 1;
      } else if (idx < 0) {
        nextIdx = delta >= 0 ? 0 : dbLastPageIds.length - 1;
      } else {
        nextIdx = idx + delta;
        if (nextIdx >= dbLastPageIds.length) {
          if (dbCurrentPage < dbLastPageCount) {
            dbCurrentPage += 1;
            renderTable();
            if (dbLastPageIds.length) selectRow(dbLastPageIds[0], { focus: true, scroll: true });
            return true;
          }
          nextIdx = dbLastPageIds.length - 1;
        } else if (nextIdx < 0) {
          if (dbCurrentPage > 1) {
            dbCurrentPage -= 1;
            renderTable();
            if (dbLastPageIds.length) selectRow(dbLastPageIds[dbLastPageIds.length - 1], { focus: true, scroll: true });
            return true;
          }
          nextIdx = 0;
        }
      }
      const nextId = dbLastPageIds[nextIdx];
      if (nextId !== undefined) {
        selectRow(nextId, { focus: true, scroll: true });
        return true;
      }
      return false;
    }

    function handleDbRowKeydown(event, id) {
      const k = event.key;
      if (k === 'Enter' || k === ' ') {
        event.preventDefault();
        if (event.stopPropagation) event.stopPropagation();
        selectRow(id);
        if (k === 'Enter') carregarLinhaSelecionada();
      } else if (k === 'ArrowDown') {
        event.preventDefault();
        if (event.stopPropagation) event.stopPropagation();
        selectedDBId = id;
        moveDbRowSelection(1);
      } else if (k === 'ArrowUp') {
        event.preventDefault();
        if (event.stopPropagation) event.stopPropagation();
        selectedDBId = id;
        moveDbRowSelection(-1);
      } else if (k === 'Home') {
        event.preventDefault();
        if (event.stopPropagation) event.stopPropagation();
        moveDbRowSelection('first');
      } else if (k === 'End') {
        event.preventDefault();
        if (event.stopPropagation) event.stopPropagation();
        moveDbRowSelection('last');
      } else if (k === 'PageDown') {
        event.preventDefault();
        if (event.stopPropagation) event.stopPropagation();
        selectedDBId = id;
        moveDbRowSelection(10);
      } else if (k === 'PageUp') {
        event.preventDefault();
        if (event.stopPropagation) event.stopPropagation();
        selectedDBId = id;
        moveDbRowSelection(-10);
      }
    }

    function carregarLinhaSelecionada() {
      const drv = DRIVER_CATALOG.find(x => x.id === selectedDBId);
      if (drv) carregarNoFormulario(drv);
    }

    function carregarNoFormulario(d) {
      const numOrEmpty = v => (v !== undefined && v !== null && v !== '' && Number(v) > 0) ? v : '';
      editingDriverMeta = {
        id: Number(d.id) || 0,
        reference_id: String(d.reference_id || ''),
        spec_version: String(d.spec_version || ''),
        spec_class: String(d.spec_class || ''),
        validated_domains: Array.isArray(d.validated_domains) ? d.validated_domains.slice() : [],
        pending_domains: Array.isArray(d.pending_domains) ? d.pending_domains.slice() : []
      };
      updateFormModeBadge();
      document.getElementById('inp-brand').value = d.brand || '';
      document.getElementById('inp-model').value = d.model || '';
      document.getElementById('inp-series').value = d.series || '';
      document.getElementById('inp-year').value = numOrEmpty(d.year);
      document.getElementById('inp-dia').value = numOrEmpty(d.diameter_in);
      document.getElementById('inp-znom').value = Number(d.coils) === 2 ? formatZnomCell(d) : numOrEmpty(d.znom);
      document.getElementById('inp-pe').value = numOrEmpty(d.pe);
      document.getElementById('inp-sd').value = numOrEmpty(d.sd);
      document.getElementById('inp-fs').value = numOrEmpty(d.fs);
      document.getElementById('inp-vas').value = numOrEmpty(d.vas);
      document.getElementById('inp-qes').value = numOrEmpty(d.qes);
      document.getElementById('inp-qms').value = numOrEmpty(d.qms);
      document.getElementById('inp-xmax').value = numOrEmpty(d.xmax);
      document.getElementById('inp-re').value = numOrEmpty(d.re);
      document.getElementById('inp-le').value = (d.le !== undefined && d.le !== null && d.le !== '') ? d.le : '';
      document.getElementById('inp-coils').value = (d.hvc && d.hgap) ? `${String(d.hvc).replace('.', ',')} / ${String(d.hgap).replace('.', ',')}` : '';
      document.getElementById('inp-mms').value = (d.mms_cat || d.mms) ? (d.mms_cat || d.mms) : '';
      document.getElementById('inp-bl').value = (d.bl_cat || d.bl) ? (d.bl_cat || d.bl) : '';
      const vsubEl = document.getElementById('inp-vsub');
      if (vsubEl) vsubEl.value = d.vsub > 0 ? d.vsub : '';
      const ctEl = document.getElementById('inp-coil-type');
      const dmEl = document.getElementById('inp-dvc-meas');
      const isDvc = Number(d.coils) === 2;
      if (ctEl) ctEl.value = isDvc ? '2' : '1';
      if (dmEl) {
        dmEl.value = isDvc && ['series', 'parallel', 'single'].includes(String(d.dvc_meas || '').toLowerCase()) ? String(d.dvc_meas).toLowerCase() : 'series';
        dmEl.disabled = !isDvc;
      }
      document.getElementById('inp-origin').value = d.origin || 'datasheet';
      applyFormValidationUI({ valid: true, errors: [], invalidIds: [] });
      onParamInput();
      if (d.origin === 'placeholder_unverified') {
        showToast('Aviso: este registro usa parâmetros placeholder não verificados em datasheet.');
      }
    }

    function excluirSelecionado() {
      if (!selectedDBId) return;
      DRIVER_CATALOG = DRIVER_CATALOG.filter(x => x.id !== selectedDBId);
      selectedDBId = null;
      document.getElementById('btn-load-driver').disabled = true;
      document.getElementById('btn-del-driver').disabled = true;
      const bSim = document.getElementById('btn-send-sim');
      if (bSim) bSim.disabled = true;
      saveCatalogStorage();
      renderTable();
    }

    function excluirTodos() {
      if (confirm('Excluir todos os drivers do banco local? Esta ação é irreversível.')) {
        DRIVER_CATALOG = [];
        selectedDBId = null;
        document.getElementById('btn-load-driver').disabled = true;
        document.getElementById('btn-del-driver').disabled = true;
        const bSim = document.getElementById('btn-send-sim');
        if (bSim) bSim.disabled = true;
        saveCatalogStorage();
        renderTable();
      }
    }

    function restaurarCatalogoFabrica() {
      if (!FACTORY_CATALOG.length) return;
      if (confirm(`Restaurar os ${FACTORY_CATALOG.length} drivers de fábrica? (Os drivers atuais serão substituídos)`)) {
        DRIVER_CATALOG = FACTORY_CATALOG.map((d, idx) => {
          const s = CLAudioDatabaseAgent.sanitize(d);
          if (!s.id) s.id = idx + 1;
          return s;
        });
        selectedDBId = null;
        const bLoad = document.getElementById('btn-load-driver'); if (bLoad) bLoad.disabled = true;
        const bDel = document.getElementById('btn-del-driver'); if (bDel) bDel.disabled = true;
        const bSim = document.getElementById('btn-send-sim'); if (bSim) bSim.disabled = true;
        saveCatalogStorage();
        try { if (typeof localStorage !== 'undefined') localStorage.removeItem(STORAGE_ACTIVE_KEY); } catch (err) { console.debug('[BassForge DB] active driver clear:', err); }
        if (typeof resetDbFilters === 'function') resetDbFilters();
        else { dbCurrentPage = 1; renderTable(); }
        if (DRIVER_CATALOG.length > 0) carregarNoFormulario(DRIVER_CATALOG[0]);
      }
    }

    function resetForm() {
      ['inp-brand', 'inp-model', 'inp-series', 'inp-year', 'inp-dia', 'inp-znom', 'inp-pe',
       'inp-fs', 'inp-vas', 'inp-qes', 'inp-qms', 'inp-re', 'inp-sd', 'inp-xmax', 'inp-le',
       'inp-coils', 'inp-mms', 'inp-bl', 'inp-vsub'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = '';
      });
      const orig = document.getElementById('inp-origin');
      if (orig) orig.value = 'datasheet';
      const ctRst = document.getElementById('inp-coil-type');
      const dmRst = document.getElementById('inp-dvc-meas');
      if (ctRst) ctRst.value = '1';
      if (dmRst) { dmRst.value = 'series'; dmRst.disabled = true; }
      editingDriverMeta = null;
      selectedDBId = null;
      updateFormModeBadge();
      const bLoad = document.getElementById('btn-load-driver'); if (bLoad) bLoad.disabled = true;
      const bDel = document.getElementById('btn-del-driver'); if (bDel) bDel.disabled = true;
      const bSim = document.getElementById('btn-send-sim'); if (bSim) bSim.disabled = true;
      const tbody = document.getElementById('db-table-body');
      if (tbody && tbody.querySelector) {
        const prev = tbody.querySelector('tr.selected');
        if (prev && prev.classList) prev.classList.remove('selected');
      }
      applyFormValidationUI({ valid: true, errors: [], invalidIds: [] });
      onParamInput();
    }

    function buildSimulatorPayload(driver) {
      const d = CLAudioDatabaseAgent.sanitize(driver);
      const a = CLAudioCrossValidation.audit(d);
      return {
        ...d,
        name: `${d.brand} ${d.model}`.trim(),
        derived: {
          Qts: +a.Qts.toFixed(4), Cms_mm_N: +a.Cms_mm_N.toFixed(4), Kms_N_mm: +a.Kms_N_mm.toFixed(2),
          Mms_g: +a.Mms_g.toFixed(2), Mmd_g: +a.Mmd_g.toFixed(2), Bl: +a.Bl.toFixed(3), Rms: +a.Rms.toFixed(3),
          bl2_re: +a.bl2_re.toFixed(2), accel_factor: +a.accel_factor.toFixed(2),
          f_breakup: Math.round(a.f_breakup), tau_e_ms: +a.tau_e_ms.toFixed(3), tau_m_ms: +a.tau_m_ms.toFixed(3),
          r0: +a.r0.toFixed(2), R0: +a.R0.toFixed(2), delta_f: +a.delta_f.toFixed(2), f1: +a.f1.toFixed(2), f2: +a.f2.toFixed(2),
          eta0_pct: +a.eta0_pct.toFixed(3),
          SPL1W: a.SPL1W !== null ? +a.SPL1W.toFixed(2) : null,
          SPL2_83: a.SPL2_83 !== null ? +a.SPL2_83.toFixed(2) : null,
          SPL_max_term: a.SPL_max_term !== null ? +a.SPL_max_term.toFixed(2) : null,
          Pac_max: +a.Pac_max.toFixed(2), Vd: +a.Vd.toFixed(4),
          EBP: +a.EBP.toFixed(2), x_geom: +a.x_geom.toFixed(2),
          worst_dev: +a.worst_dev.toFixed(2), veredito: a.veredito, vereditoLabel: a.vereditoLabel
        }
      };
    }

    function encodePayloadBase64Url(obj) {
      const json = JSON.stringify(obj);
      const bytes = new TextEncoder().encode(json);
      let bin = '';
      bytes.forEach(b => { bin += String.fromCharCode(b); });
      return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    }

    function isDriverInconsistentForSim(driver) {
      if (!driver) return { blocked: false, audit: null };
      const d = CLAudioDatabaseAgent.sanitize(driver);
      const aud = CLAudioCrossValidation.audit(d);
      return { blocked: aud.veredito === 'INCONSISTENT', audit: aud };
    }

    function syncSendToSimButton(driver) {
      const bSim = document.getElementById('btn-send-sim');
      if (!bSim) return;
      if (!driver) {
        bSim.disabled = true;
        bSim.title = 'Abrir driver selecionado diretamente no Simulador';
        return;
      }
      const { blocked, audit } = isDriverInconsistentForSim(driver);
      bSim.disabled = blocked;
      bSim.title = blocked
        ? `Envio bloqueado: driver Inconsistente (> 10%, desvio ${audit.worst_dev.toFixed(1)}%). Corrija os parâmetros T/S antes de abrir no Simulador.`
        : 'Abrir driver selecionado diretamente no Simulador';
    }

    function enviarParaSimulador(driver) {
      const val = CLAudioDatabaseAgent.validate(driver);
      if (!val.valid) {
        alert('Corrija antes de enviar ao simulador: ' + val.errors.join(', '));
        return false;
      }
      const { blocked, audit } = isDriverInconsistentForSim(driver);
      if (blocked) {
        const msg = `Envio bloqueado: driver Inconsistente (> 10%, desvio físico de ${audit.worst_dev.toFixed(1)}%). Corrija os parâmetros T/S (Fs/Vas/Sd/Re/Qes/Mms/Bl) antes de enviar ao Simulador.`;
        showToast(msg);
        return false;
      }
      const payload = buildSimulatorPayload(driver);
      try {
        localStorage.setItem(STORAGE_ACTIVE_KEY, JSON.stringify(payload));
        saveCatalogStorage();
      } catch (e) { console.warn('[BassForge DB] Falha ao gravar driver ativo no localStorage (usando hash URL):', e); }
      const simRel = './index.html';
      const targetUrl = `${simRel}#driver=${encodePayloadBase64Url(payload)}`;
      window.open(targetUrl, 'BassForgeSimulator');
    }

    function enviarFormularioParaSimulador() {
      enviarParaSimulador(getFormValues());
    }

    function enviarLinhaParaSimulador() {
      const drv = DRIVER_CATALOG.find(x => x.id === selectedDBId);
      if (drv) enviarParaSimulador(drv);
    }

    function parseTsvRows(text) {
      const lines = text.trim().split(/\r?\n/);
      if (lines.length < 2) return [];
      const headers = lines[0].split('\t').map(h => h.trim().toLowerCase());
      const hasHeader = headers.some(h => ['brand', 'marca', 'model', 'modelo', 'fs', 'vas', 'qes'].includes(h));
      const rows = [];

      for (let i = 1; i < lines.length; i++) {
        const parts = lines[i].split('\t');
        if (parts.length < 3) continue;
        const obj = {};
        if (hasHeader) headers.forEach((h, idx) => { obj[h] = parts[idx] ? parts[idx].trim() : ''; });
        rows.push(CLAudioDatabaseAgent.sanitize(hasHeader ? {
          origin: obj.origin || obj.origem || 'datasheet',
          brand: obj.brand || obj.marca || '',
          model: obj.model || obj.modelo || '',
          series: obj.series || obj['série'] || obj.serie || '',
          year: obj.year || obj.ano || 2024,
          diameter_in: obj.diameter_in || obj['diâmetro'] || obj.diam || obj.dia || '',
          znom: obj.znom || 4,
          pe: obj.pe || '',
          sd: obj.sd || '',
          fs: obj.fs || '',
          vas: obj.vas || '',
          qes: obj.qes || '',
          qms: obj.qms || '',
          xmax: obj.xmax || '',
          re: obj.re || '',
          le: obj.le ?? 1.0,
          hvc: obj.hvc || 0,
          hgap: obj.hgap || 0,
          mms_cat: obj.mms_cat || obj.mms || 0,
          bl_cat: obj.bl_cat || obj.bl || 0,
          vsub: obj.vsub || 0
        } : {
          origin: parts[1] || 'datasheet', brand: parts[2] || parts[1], model: parts[3] || parts[2],
          series: parts[4] || parts[3], year: parts[5] || parts[4], diameter_in: parts[6] || parts[5],
          znom: parts[7] || parts[6], pe: parts[8] || parts[7], sd: parts[9] || parts[8],
          fs: parts[10] || parts[9], vas: parts[11] || parts[10], qes: parts[12] || parts[11],
          qms: parts[13] || parts[12], xmax: parts[14] || parts[13], re: parts[15] || parts[14],
          le: parts[16] || parts[15], hvc: parts[17] || 0, hgap: parts[18] || 0,
          mms_cat: parts[19] || 0, bl_cat: parts[20] || 0, vsub: parts[21] || 0
        }));
      }
      return rows;
    }

    function parseJsonImport(text) {
      const parsed = JSON.parse(text);
      const arr = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.drivers) ? parsed.drivers : (parsed?.brand && parsed?.model ? [parsed] : []));
      return arr.map(d => CLAudioDatabaseAgent.sanitize(d));
    }

    function previewTSV(text, fileName = '') {
      let rows = [];
      const trimmed = (text || '').trim();
      if (fileName.toLowerCase().endsWith('.json') || trimmed.startsWith('{') || trimmed.startsWith('[')) {
        try {
          rows = parseJsonImport(trimmed);
        } catch (e) {
          console.warn('[BassForge DB] Falha ao interpretar JSON importado:', e);
          rows = [];
        }
      } else {
        rows = parseTsvRows(trimmed);
      }
      parsedTsvData = rows;
      const prevArea = document.getElementById('tsv-preview-area');
      if (rows.length === 0) {
        prevArea.innerHTML = '<span style="color:var(--dng)">Nenhum driver válido encontrado no arquivo.</span>';
        document.getElementById('btn-confirm-import').disabled = true;
        return;
      }
      prevArea.innerHTML = `<b>${rows.length} drivers identificados para importação:</b><br><br>` +
        rows.slice(0, 10).map((r, i) => `${i+1}. ${escapeHtmlStr(r.brand)} ${escapeHtmlStr(r.model)} (Fs ${fmtNumSafe(r.fs, 1)}Hz, Vas ${fmtNumSafe(r.vas, 1)}L, Qes ${fmtNumSafe(r.qes, 3)}${r.mms_cat > 0 ? ', Mms ' + fmtNumSafe(r.mms_cat, 1) + 'g' : ''}${r.bl_cat > 0 ? ', Bl ' + fmtNumSafe(r.bl_cat, 2) + 'T·m' : ''})`).join('<br>') +
        (rows.length > 10 ? `<br><i>... e mais ${rows.length - 10} drivers.</i>` : '');
      document.getElementById('btn-confirm-import').disabled = false;
    }

    function handleTSVFileSelect(input) {
      const file = input.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = e => previewTSV(e.target.result, file.name);
      reader.readAsText(file);
    }

    function confirmTSVImport() {
      if (parsedTsvData.length > 0) {
        let importedCount = 0;
        let rejectedCount = 0;
        parsedTsvData.forEach(item => {
          // FIS-15: Validação física completa antes de inserir no catálogo
          const val = CLAudioDatabaseAgent.validate(item);
          if (!val.valid) {
            rejectedCount++;
            return;
          }
          const idx = DRIVER_CATALOG.findIndex(x => CLAudioDatabaseAgent.driverKey(x.brand, x.model, x.znom, x.reference_id) === CLAudioDatabaseAgent.driverKey(item.brand, item.model, item.znom, item.reference_id));
          if (idx >= 0) {
            item.id = DRIVER_CATALOG[idx].id || CLAudioDatabaseAgent.nextId(DRIVER_CATALOG);
            DRIVER_CATALOG[idx] = item;
          } else {
            item.id = CLAudioDatabaseAgent.nextId(DRIVER_CATALOG);
            DRIVER_CATALOG.unshift(item);
          }
          importedCount++;
        });
        saveCatalogStorage();
        dbCurrentPage = 1;
        renderTable();
        closeModal('modal-import');
        alert(`${importedCount} driver(s) importado(s).${rejectedCount > 0 ? ` (${rejectedCount} rejeitado(s) por parâmetros físicos inválidos).` : ''}`);
      }
    }

    function exportTSV() {
      const cleanTsv = v => String(v == null ? '' : v).replace(/[\t\r\n]+/g, ' ').trim();
      const headers = ['ID', 'Origem', 'Marca', 'Modelo', 'Série', 'Ano', 'Diâmetro', 'Znom', 'Pe', 'Sd', 'Fs', 'Vas', 'Qes', 'Qms', 'Xmax', 'Re', 'Le', 'Hvc', 'Hgap', 'Mms_cat', 'Bl_cat', 'Vsub'];
      let tsv = headers.join('\t') + '\n';
      DRIVER_CATALOG.forEach(d => {
        tsv += [
          d.id, cleanTsv(d.origin || 'datasheet'), cleanTsv(d.brand), cleanTsv(d.model), cleanTsv(d.series || ''), d.year || 2024,
          d.diameter_in, d.znom || 4, d.pe, d.sd, d.fs, d.vas, d.qes, d.qms, d.xmax, d.re, d.le,
          d.hvc || 0, d.hgap || 0, d.mms_cat || 0, d.bl_cat || 0, d.vsub || CLAudioDatabaseAgent.estimateVsub(d.diameter_in)
        ].join('\t') + '\n';
      });
      downloadFile('drivers_catalog_22col.tsv', tsv, 'text/tab-separated-values');
    }

    function exportCSV() {
      const safeCsvCell = (v) => {
        let s = String(v == null ? '' : v).replace(/[\r\n]+/g, ' ');
        if (/^[=+\-@]/.test(s)) s = `'${s}`;
        return `"${s.replace(/"/g, '""')}"`;
      };
      const headers = [
        'ID', 'Origem', 'Marca', 'Modelo', 'Série', 'Ano', 'Diâmetro', 'Znom', 'Pe', 'Sd', 'Fs', 'Vas', 'Qes', 'Qms',
        'Xmax', 'Re', 'Le', 'Hvc', 'Hgap', 'Mms_cat', 'Bl_cat', 'Vsub',
        'Qts', 'Cms', 'Kms', 'Mms', 'Mmd', 'Bl', 'Rms', 'Bl2_Re', 'Accel_Gamma', 'eta0',
        'SPL1W', 'SPL2.83', 'SPL_Max', 'Vd', 'EBP', 'FS01_Hz', 'FS02_Hz', 'FS03_Hz', 'Worst_Dev_%', 'Veredito'
      ];
      let csv = headers.join(',') + '\n';
      DRIVER_CATALOG.forEach(d => {
        const a = CLAudioCrossValidation.audit(d);
        csv += [
          d.id, safeCsvCell(d.origin || 'datasheet'), safeCsvCell(d.brand), safeCsvCell(d.model),
          safeCsvCell(d.series || ''), d.year || 2024, d.diameter_in, d.znom || 4,
          d.pe, d.sd, d.fs, d.vas, d.qes, d.qms, d.xmax, d.re, d.le,
          d.hvc || 0, d.hgap || 0, d.mms_cat || 0, d.bl_cat || 0, d.vsub || CLAudioDatabaseAgent.estimateVsub(d.diameter_in),
          a.Qts.toFixed(3), a.Cms_mm_N.toFixed(3), a.Kms_N_mm.toFixed(1), a.Mms_g.toFixed(1), a.Mmd_g.toFixed(1),
          a.Bl.toFixed(2), a.Rms.toFixed(2), a.bl2_re.toFixed(1), a.accel_factor.toFixed(0), a.eta0_pct.toFixed(2),
          a.SPL1W.toFixed(1), a.SPL2_83.toFixed(1), a.SPL_max_term.toFixed(1), a.Vd.toFixed(3), a.EBP.toFixed(0),
          a.fs_1.toFixed(2), a.fs_2.toFixed(2), a.fs_3.toFixed(2), a.worst_dev.toFixed(2), safeCsvCell(a.veredito)
        ].join(',') + '\n';
      });
      downloadFile('bassforge_drivers_completo.csv', csv, 'text/csv');
    }

    function exportJSON() {
      const payload = {
        schema: 'bassforge-driver-db/v1',
        exportedAt: new Date().toISOString(),
        atmo: BF_ATMO_REF,
        count: DRIVER_CATALOG.length,
        drivers: DRIVER_CATALOG.map(d => buildSimulatorPayload(d))
      };
      downloadFile('bassforge_drivers_db.json', JSON.stringify(payload, null, 2), 'application/json');
    }

    function downloadFile(name, content, type) {
      const blob = new Blob([content], { type });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    let _lastDbModalTrigger = null;
    function focusDbModal(m) {
      if (!m) return;
      _lastDbModalTrigger = document.activeElement || null;
      m.setAttribute('tabindex', '-1');
      const first = m.querySelector('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])');
      if (first && first.focus) first.focus();
      else if (m.focus) m.focus();
    }
    function openCatalogModal() { const m = document.getElementById('modal-catalog'); m.classList.add('open'); renderCatalogList(); focusDbModal(m); }
    function openImportTSVModal() { const m = document.getElementById('modal-import'); m.classList.add('open'); focusDbModal(m); }
    function openReportModal() { const m = document.getElementById('modal-report'); m.classList.add('open'); renderPrintableReport(); focusDbModal(m); }
    function closeModal(id) {
      document.getElementById(id).classList.remove('open');
      if (_lastDbModalTrigger && _lastDbModalTrigger.focus) { try { _lastDbModalTrigger.focus(); } catch (focusErr) { console.debug('[BassForge] focus restore:', focusErr); } }
      _lastDbModalTrigger = null;
    }
    document.addEventListener('keydown', (e) => {
      const openModals = document.querySelectorAll('.modal-overlay.open');
      if (!openModals.length) {
        const active = document.activeElement;
        if (active && active.id === 'db-search' && e.key === 'ArrowDown') {
          if (dbLastPageIds.length) {
            e.preventDefault();
            selectRow(dbLastPageIds[0], { focus: true, scroll: true });
          }
          return;
        }
        const tag = active && active.tagName;
        const inTableRow = active && active.closest && active.closest('#db-table-body');
        if (!inTableRow && tag !== 'INPUT' && tag !== 'SELECT' && tag !== 'TEXTAREA' && selectedDBId !== null) {
          if (e.key === 'ArrowDown') { e.preventDefault(); moveDbRowSelection(1); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); moveDbRowSelection(-1); }
        }
        return;
      }
      if (e.key === 'Escape') {
        openModals.forEach(m => m.classList.remove('open'));
        if (_lastDbModalTrigger && _lastDbModalTrigger.focus) { try { _lastDbModalTrigger.focus(); } catch (focusErr) { console.debug('[BassForge] focus restore:', focusErr); } }
        _lastDbModalTrigger = null;
        return;
      }
      if (e.key === 'Tab') {
        const topM = openModals[openModals.length - 1];
        const focusables = Array.from(topM.querySelectorAll('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'));
        if (!focusables.length) return;
        const first = focusables[0], last = focusables[focusables.length - 1];
        if (e.shiftKey && (document.activeElement === first || document.activeElement === topM)) {
          e.preventDefault(); last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault(); first.focus();
        }
      }
    });

    function selectCatalogDriverById(id) {
      const drv = DRIVER_CATALOG.find(x => x.id === id);
      if (drv) carregarNoFormulario(drv);
      closeModal('modal-catalog');
    }

    function renderCatalogList() {
      const cont = document.getElementById('cat-list-container');
      const search = (document.getElementById('cat-search')?.value || '').toLowerCase();
      if (!cont) return;

      const allFiltered = sortDriversByBrandModel(DRIVER_CATALOG.filter(d =>
        (d.brand + ' ' + d.model + ' ' + (d.series || '')).toLowerCase().includes(search)
      ));
      const filtered = allFiltered.slice(0, 150);

      cont.innerHTML = (allFiltered.length > 150
        ? `<div style="font-size:11px;color:var(--txt3);font-family:var(--mono);padding:4px 2px 6px;">Exibindo 150 de ${allFiltered.length} drivers — refine a busca acima.</div>`
        : '') + filtered.map(d => `
        <div role="button" tabindex="0" style="background:var(--bg2); border:1px solid var(--bdr); border-radius:4px; padding:9px 10px; display:flex; justify-content:space-between; align-items:center; cursor:pointer;" onclick="selectCatalogDriverById(${d.id})" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();selectCatalogDriverById(${d.id});}">
          <div>
            <div style="font-weight:600; color:var(--txt); font-family:var(--mono); font-size:11.5px;">${escapeHtmlStr(d.brand)} ${escapeHtmlStr(d.model)}</div>
            <div style="font-size:11px; color:var(--txt3); font-family:var(--mono); font-variant-numeric:tabular-nums;">${fmtNumSafe(d.diameter_in, 1)}″ · ${formatZnomCell(d)}Ω${Number(d.coils) === 2 ? ' (DVC)' : ''} · ${fmtNumSafe(d.pe, 0)}W RMS</div>
          </div>
          <div style="text-align:right; font-family:var(--mono); font-size:11px; color:var(--acc); font-variant-numeric:tabular-nums;">
            Fs ${fmtNumSafe(d.fs, 1)} Hz<br>Qts ${fmtNumSafe(d.qes > 0 && d.qms > 0 ? (d.qes * d.qms) / (d.qes + d.qms) : 0, 3)}
          </div>
        </div>
      `).join('');
    }

    function renderPrintableReport() {
      const d = getFormValues();
      const a = CLAudioCrossValidation.audit(d);
      const rep = document.getElementById('report-printable');
      if (!rep) return;

      rep.innerHTML = `
        <div style="font-variant-numeric:tabular-nums lining-nums; color:#0f172a; line-height:1.45;">
          <div style="border:1.5px solid #0f172a; border-radius:4px; overflow:hidden; margin-bottom:14px;">
            <div style="background:#0f172a; color:#f8fafc; padding:10px 14px; display:flex; justify-content:space-between; align-items:center;">
              <div>
                <div style="font-size:16px; font-weight:700; letter-spacing:0.3px;">BassForge — Relatório Técnico de Transdutor (A4)</div>
                <div style="font-size:10px; color:#94a3b8; font-family:monospace;">AUDITORIA FÍSICA, DINÂMICA DO MOTOR E VALIDAÇÃO CRUZADA (AR SECO 20 °C)</div>
              </div>
              <div style="text-align:right; font-size:10px; font-family:monospace;">
                <div><b>${new Date().toLocaleDateString('pt-BR')}</b></div>
                <div style="color:#94a3b8;">${escapeHtmlStr(a.vereditoLabel)}</div>
              </div>
            </div>
            <div style="display:grid; grid-template-columns:2fr 1fr 1fr; background:#f8fafc; border-top:1px solid #cbd5e1; font-family:monospace; font-size:10px;">
              <div style="padding:6px 10px; border-right:1px solid #cbd5e1;"><span style="display:block;color:#64748b;font-size:8.5px;text-transform:uppercase;">Transdutor</span><b>${escapeHtmlStr(d.brand)} ${escapeHtmlStr(d.model)} (${fmtNumSafe(d.diameter_in, 1)}″)</b></div>
              <div style="padding:6px 10px; border-right:1px solid #cbd5e1;"><span style="display:block;color:#64748b;font-size:8.5px;text-transform:uppercase;">Impedância / Potência</span><b>${formatZnomCell(d)} Ω${Number(d.coils) === 2 ? ' (DVC)' : ''} · ${fmtNumSafe(d.pe, 0)} W RMS</b></div>
              <div style="padding:6px 10px;"><span style="display:block;color:#64748b;font-size:8.5px;text-transform:uppercase;">EBP / Qts</span><b>${fmtNumSafe(a.EBP, 1)} · Qts ${fmtNumSafe(a.Qts, 3)}</b></div>
            </div>
          </div>

          <div style="display:grid; grid-template-columns:1fr 1fr; gap:14px; font-size:11px;">
            <div style="border:1px solid #cbd5e1; border-radius:4px; padding:10px 12px; background:#f8fafc;">
              <h4 style="margin:0 0 6px 0; border-left:3px solid #0284c7; padding-left:6px; font-size:11px; text-transform:uppercase;">1. Parâmetros Thiele-Small</h4>
              <div><b>Fs:</b> ${fmtNumSafe(d.fs, 1)} Hz · <b>Qts:</b> ${fmtNumSafe(a.Qts, 3)} · <b>Vas:</b> ${fmtNumSafe(d.vas, 1)} L</div>
              <div><b>Qes:</b> ${fmtNumSafe(d.qes, 3)} · <b>Qms:</b> ${fmtNumSafe(d.qms, 2)} · <b>Re:</b> ${fmtNumSafe(d.re, 2)} Ω · <b>Le:</b> ${fmtNumSafe(d.le, 2)} mH</div>
              <div><b>Xmax:</b> ${fmtNumSafe(d.xmax, 1)} mm (Geom: ${fmtNumSafe(a.x_geom, 2)} mm · Hvc/Hgap: ${fmtNumSafe(d.hvc || 0, 1)}/${fmtNumSafe(d.hgap || 0, 1)} mm)</div>
              <div><b>Sd:</b> ${fmtNumSafe(d.sd, 0)} cm² · <b>Raio Pistão (a):</b> ${fmtNumSafe(a.radius_cm, 2)} cm · <b>Vsub:</b> ${fmtNumSafe(d.vsub || 0, 1)} L</div>
            </div>
            <div style="border:1px solid #cbd5e1; border-radius:4px; padding:10px 12px; background:#f8fafc;">
              <h4 style="margin:0 0 6px 0; border-left:3px solid #0284c7; padding-left:6px; font-size:11px; text-transform:uppercase;">2. Motor, Massa e Transientes</h4>
              <div><b>Mms / Mmd:</b> ${fmtNumSafe(a.Mms_g, 1)} g / ${fmtNumSafe(a.Mmd_g, 1)} g${d.mms_cat > 0 ? ` (Cat: ${fmtNumSafe(d.mms_cat, 1)} g | Δ ${fmtNumSafe(a.dev_mms_pct, 2)}%)` : ''}</div>
              <div><b>Cms / Rms:</b> ${fmtNumSafe(a.Cms_mm_N, 3)} mm/N / ${fmtNumSafe(a.Rms, 2)} kg/s</div>
              <div><b>Bl:</b> ${fmtNumSafe(a.Bl, 2)} T·m${d.bl_cat > 0 ? ` (Cat: ${fmtNumSafe(d.bl_cat, 2)} T·m | Δ ${fmtNumSafe(a.dev_bl_pct, 2)}%)` : ''} · <b>Bl²/Re:</b> ${fmtNumSafe(a.bl2_re, 1)} N²/W</div>
              <div><b>Γ (Acel.):</b> ${fmtNumSafe(a.accel_factor, 0)} m/s²/A · <b>Breakup:</b> ${fmtNumSafe(a.f_breakup, 0)} Hz · <b>τe/τm:</b> ${fmtNumSafe(a.tau_e_ms, 2)}/${fmtNumSafe(a.tau_m_ms, 2)} ms</div>
              <div><b>Ces/Les/Res:</b> ${fmtNumSafe(a.Ces_uF, 1)} µF / ${fmtNumSafe(a.Les_mH, 2)} mH / ${fmtNumSafe(a.Res, 1)} Ω</div>
            </div>
          </div>

          <div style="display:grid; grid-template-columns:1fr 1fr; gap:14px; font-size:11px; margin-top:12px;">
            <div style="border:1px solid #cbd5e1; border-radius:4px; padding:10px 12px; background:#f8fafc;">
              <h4 style="margin:0 0 6px 0; border-left:3px solid #0284c7; padding-left:6px; font-size:11px; text-transform:uppercase;">3. Eficiência e Pressão Sonora</h4>
              <div><b>Eficiência (η₀):</b> ${fmtNumSafe(a.eta0_pct, 2)} % · <b>Vd:</b> ${fmtNumSafe(a.Vd, 3)} L</div>
              <div><b>Sensibilidade (1W @ 1m):</b> ${fmtNumSafe(a.SPL1W, 1)} dB SPL</div>
              <div><b>Sensibilidade (2.83V @ 1m):</b> ${fmtNumSafe(a.SPL2_83, 1)} dB SPL</div>
              <div><b>SPL Máx. Térmico:</b> ${fmtNumSafe(a.SPL_max_term, 1)} dB SPL · <b>Pac:</b> ${fmtNumSafe(a.Pac_max, 1)} W ac</div>
            </div>
            <div style="border:1px solid #cbd5e1; border-radius:4px; padding:10px 12px; background:#f8fafc;">
              <h4 style="margin:0 0 6px 0; border-left:3px solid #0284c7; padding-left:6px; font-size:11px; text-transform:uppercase;">4. Auditoria Cruzada de Fs (Ar Seco 20 °C)</h4>
              <div><b>FS-01 (Mecânica Mms_cat·Cms):</b> ${a.hasMmsCat && a.fs_1 > 0 ? `${fmtNumSafe(a.fs_1, 2)} Hz (Δ ${fmtNumSafe(a.dev_1, 2)}%)` : '— (informe Mms cat.)'}</div>
              <div><b>FS-02 (Elétrica Bl_cat·Re·Qes):</b> ${(a.hasBlCat || a.hasMmsCat) && a.fs_3 > 0 ? `${fmtNumSafe(a.fs_3, 2)} Hz (Δ ${fmtNumSafe(a.dev_3, 2)}%)` : '— (informe Bl/Mms cat.)'}</div>
              <div><b>Impedância R0:</b> ${fmtNumSafe(a.R0, 1)} Ω · <b>Δf:</b> ${fmtNumSafe(a.delta_f, 1)} Hz · <b>Veredito:</b> ${escapeHtmlStr(a.vereditoLabel)}</div>
            </div>
          </div>

          <div style="margin-top:14px; padding-top:6px; border-top:1px solid #cbd5e1; display:flex; justify-content:space-between; font-family:monospace; font-size:9.5px; color:#64748b;">
            <span>BassForge · Engenharia Eletroacústica</span>
            <span>c = ${fmtNumSafe(a.atmo && a.atmo.c, 2)} m/s · ρ = ${fmtNumSafe(a.atmo && a.atmo.rho, 4)} kg/m³ · P₀ = ${fmtNumSafe(a.atmo && (a.atmo.p_atm / 100), 2)} hPa</span>
          </div>
        </div>
      `;
    }

    function downloadReportPDF() {
      // PRO-02: Bloqueia exportação de laudo PDF quando o driver tem campos obrigatórios inválidos
      const d = getFormValues();
      const val = CLAudioDatabaseAgent.validate(d);
      if (!val.valid) {
        alert('Exportação bloqueada. Preencha os campos obrigatórios:\n- ' + val.errors.join('\n- '));
        return false;
      }
      const el = document.getElementById('report-printable');
      if (typeof html2pdf === 'function') {
        const opt = {
          margin: 10,
          filename: `BassForge_Laudo_${String(d.brand).replace(/[^a-zA-Z0-9_-]+/g, '_')}_${String(d.model).replace(/[^a-zA-Z0-9_-]+/g, '_')}.pdf`,
          image: { type: 'jpeg', quality: 0.98 },
          html2canvas: { scale: 2 },
          jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
        };
        html2pdf().set(opt).from(el).save();
        return true;
      }
      // Modo 100% offline: impressão nativa A4 (Salvar como PDF no navegador)
      const printWin = window.open('', '_blank', 'width=920,height=1100');
      if (printWin && printWin.document) {
        const safeTitle = `BassForge Laudo — ${escapeHtmlStr(d.brand)} ${escapeHtmlStr(d.model)}`;
        const bodyHtml = el ? el.innerHTML : '';
        printWin.document.open();
        printWin.document.write(`<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"><title>${safeTitle}</title><style>@page{size:A4 portrait;margin:12mm;}body{font-family:Inter,'Segoe UI',sans-serif;background:#fff;color:#0f172a;margin:0;padding:0;}</style></head><body>${bodyHtml}</body></html>`);
        printWin.document.close();
        try { printWin.focus(); printWin.print(); } catch (e) { console.warn('[BassForge DB] Falha ao abrir diálogo de impressão PDF:', e); }
      } else if (typeof window.print === 'function') {
        window.print();
      }
      return true;
    }

    let _bfDbInstallPrompt = null;
    (function initBassForgeDbPwaShell() {
      const isSecureApp = (typeof location !== 'undefined') && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1');
      const btnUpdate = (typeof document !== 'undefined') ? document.getElementById('btnPwaUpdate') : null;
      let remoteVerLabel = '';
      const markUpdateReady = (ver) => {
        if (ver) remoteVerLabel = ver;
        if (!btnUpdate) return;
        if (btnUpdate.classList) btnUpdate.classList.add('pwa-update-ready');
        btnUpdate.textContent = remoteVerLabel ? `Atualizar v${remoteVerLabel} ●` : 'Atualizar ●';
      };
      let swReg = null;
      let reloading = false;
      if (isSecureApp && typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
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
          console.warn('[BassForge DB PWA] Falha ao registrar Service Worker:', err);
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
        } catch (err) { console.warn('[BassForge DB PWA Version]', err); }
        let headTag = '';
        try {
          const res = await fetch('./index.html', { method: 'HEAD', cache: 'no-store' });
          headTag = res.headers.get('etag') || res.headers.get('last-modified') || '';
        } catch (err) { console.warn('[BassForge DB PWA HEAD]', err); }
        const tag = [ver, headTag].filter(Boolean).join('|');
        return { version: ver, tag };
      };
      if (isSecureApp && btnUpdate && typeof btnUpdate.addEventListener === 'function') {
        btnUpdate.style.display = '';
        const savedTag = (typeof localStorage !== 'undefined') ? (localStorage.getItem('bf_app_version_tag') || '') : '';
        fetchRemoteVersion().then(({ version, tag }) => {
          if (version && version !== BF_APP_VERSION) { markUpdateReady(version); return; }
          if (!tag || typeof localStorage === 'undefined') return;
          if (!savedTag) localStorage.setItem('bf_app_version_tag', tag);
          else if (tag !== savedTag) markUpdateReady(version);
        }).catch((err) => { console.warn('[BassForge PWA Update]', err); });
        btnUpdate.addEventListener('click', async () => {
          if (typeof navigator !== 'undefined' && navigator.onLine === false) {
            btnUpdate.textContent = 'Sem internet';
            setTimeout(() => { btnUpdate.textContent = (btnUpdate.classList && btnUpdate.classList.contains('pwa-update-ready')) ? (remoteVerLabel ? `Atualizar v${remoteVerLabel} ●` : 'Atualizar ●') : 'Atualizar'; }, 2500);
            return;
          }
          btnUpdate.disabled = true;
          btnUpdate.textContent = 'Verificando...';
          try {
            if (swReg && typeof swReg.update === 'function') await swReg.update();
            const { version, tag: remoteTag } = await fetchRemoteVersion();
            const curSaved = (typeof localStorage !== 'undefined') ? (localStorage.getItem('bf_app_version_tag') || '') : '';
            const verChanged = Boolean(version && version !== BF_APP_VERSION);
            const hasUpdate = Boolean(verChanged || (swReg && swReg.waiting) || (btnUpdate.classList && btnUpdate.classList.contains('pwa-update-ready')) || (remoteTag && curSaved && remoteTag !== curSaved));
            if (hasUpdate) {
              btnUpdate.textContent = 'Atualizando...';
              if (remoteTag && typeof localStorage !== 'undefined') localStorage.setItem('bf_app_version_tag', remoteTag);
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
            if (remoteTag && typeof localStorage !== 'undefined') localStorage.setItem('bf_app_version_tag', remoteTag);
            btnUpdate.textContent = `v${BF_APP_VERSION} ✓`;
            setTimeout(() => { btnUpdate.disabled = false; btnUpdate.textContent = 'Atualizar'; }, 2500);
          } catch (err) {
            console.warn('[BassForge PWA Update]', err);
            btnUpdate.textContent = 'Erro ao verificar';
            setTimeout(() => { btnUpdate.disabled = false; btnUpdate.textContent = (btnUpdate.classList && btnUpdate.classList.contains('pwa-update-ready')) ? (remoteVerLabel ? `Atualizar v${remoteVerLabel} ●` : 'Atualizar ●') : 'Atualizar'; }, 2500);
          }
        });
      }
      const btnInstall = (typeof document !== 'undefined') ? document.getElementById('btnPwaInstall') : null;
      if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
        window.addEventListener('beforeinstallprompt', (e) => {
          e.preventDefault();
          _bfDbInstallPrompt = e;
          if (btnInstall) btnInstall.style.display = '';
        });
      }
      if (btnInstall && typeof btnInstall.addEventListener === 'function') {
        btnInstall.addEventListener('click', async () => {
          if (!_bfDbInstallPrompt) return;
          _bfDbInstallPrompt.prompt();
          try { await _bfDbInstallPrompt.userChoice; } catch (err) { console.warn('[BassForge DB PWA] Prompt de instalação cancelado:', err); }
          _bfDbInstallPrompt = null;
          btnInstall.style.display = 'none';
        });
      }
      if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
        document.addEventListener('fullscreenchange', () => {
          const btnFs = document.getElementById('btnFullscreen');
          if (btnFs) btnFs.textContent = document.fullscreenElement ? 'Sair Tela Cheia' : 'Tela Cheia';
        });
      }
    })();

    async function toggleAppFullscreen() {
      try {
        if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
          await document.documentElement.requestFullscreen();
        } else if (document.fullscreenElement && document.exitFullscreen) {
          await document.exitFullscreen();
        }
      } catch (err) {
        console.warn('[BassForge DB PWA] Tela cheia indisponível:', err);
      }
    }