function generateSimulationData(p) {
  const freqs = [];
  const logMin = Math.log10(5);
  const logMax = Math.log10(20000);
  const N = 900;
  for(let i=0; i<N; i++) {
    freqs.push(Math.pow(10, logMin + (i/(N-1))*(logMax-logMin)));
  }

  const G1 = [], G2 = [], G2_front = [], G2_rear = [], G3 = [], G4 = [], G4_raw = [], G5 = [], G6 = [];
  const G3_re = [], G3_im = [], G3_imAbs = [], G3_phaseDeg = [];
  const G7 = [], G8 = [], G9 = [], G9_front = [], G9_rear = [], G10 = [];
  const G11 = [], G11_phaseDeg = [], G11_re = [], G11_im = [], G11_imAbs = [], G11_noZobel = [];
  const G12 = [], G13 = [];
  const phaseRadRaw = [];

  const leExpVal = Number.isFinite(Number(p.leExp)) ? Math.max(0.40, Math.min(1.0, Number(p.leExp))) : 1.0;
  const applyZobelFlag = !!p.applyZobel;
  const zobRVal = applyZobelFlag ? (Number(p.zobelR) || (1.25 * (p.Re || 4.0))) : 0;
  const zobCUfVal = applyZobelFlag ? (Number(p.zobelCUf) || ((((p.Le_mH || 0) / 1000.0) / Math.max(1e-6, zobRVal * zobRVal)) * 1e6)) : 0;

  const extRgProfile = (Array.isArray(p.importedRoomGainProfile) && p.importedRoomGainProfile.length >= 2)
    ? p.importedRoomGainProfile
    : ((typeof importedRoomGainProfile !== 'undefined' && Array.isArray(importedRoomGainProfile) && importedRoomGainProfile.length >= 2) ? importedRoomGainProfile : null);
  const evalExtRoomGain = f => {
    if (typeof interpolateRoomGainDb === 'function') return interpolateRoomGainDb(extRgProfile, f);
    if (!extRgProfile || !extRgProfile.length) return 0;
    if (f <= extRgProfile[0].freq) return extRgProfile[0].db;
    const last = extRgProfile[extRgProfile.length - 1];
    if (f >= last.freq) return last.db;
    const lf = Math.log10(f);
    for (let k = 1; k < extRgProfile.length; k++) {
      if (f <= extRgProfile[k].freq) {
        const l0 = Math.log10(Math.max(1e-6, extRgProfile[k - 1].freq));
        const l1 = Math.log10(Math.max(1e-6, extRgProfile[k].freq));
        const t = (l1 > l0) ? ((lf - l0) / (l1 - l0)) : 0;
        return extRgProfile[k - 1].db + t * (extRgProfile[k].db - extRgProfile[k - 1].db);
      }
    }
    return last.db;
  };
  const applyAmpLimits = !!p.applyAmpLimits;
  const ampRgOhm = applyAmpLimits ? Math.max(0, Number(p.ampRgOhm) || 0) : 0;
  const ampZScale = (applyAmpLimits && Number.isFinite(p.ampZScale) && p.ampZScale > 0) ? p.ampZScale : 1.0;
  const evalCableTransfer = (zRe, zIm) => {
    if (!(ampRgOhm > 0)) return { mag: 1.0, db: 0.0, phaseRad: 0.0 };
    const zReS = zRe * ampZScale;
    const zImS = zIm * ampZScale;
    const dRe = zReS + ampRgOhm;
    const dIm = zImS;
    const d2 = Math.max(1e-18, dRe * dRe + dIm * dIm);
    const hRe = (zReS * dRe + zImS * dIm) / d2;
    const hIm = (zImS * dRe - zReS * dIm) / d2;
    const mag = Math.max(1e-9, Math.hypot(hRe, hIm));
    return { mag, db: 20.0 * Math.log10(mag), phaseRad: Math.atan2(hIm, hRe) };
  };
  const evalInductanceTransfer = (z0Re, z0Im, z1Re, z1Im) => {
    if (z0Re === z1Re && z0Im === z1Im) return { mag: 1.0, db: 0.0, phaseRad: 0.0 };
    const d2 = Math.max(1e-30, z1Re * z1Re + z1Im * z1Im);
    const hRe = (z0Re * z1Re + z0Im * z1Im) / d2;
    const hIm = (z0Im * z1Re - z0Re * z1Im) / d2;
    const mag = Math.max(1e-12, Math.hypot(hRe, hIm));
    return { mag, db: 20.0 * Math.log10(mag), phaseRad: Math.atan2(hIm, hRe) };
  };
  const usePathDelay = !!p.usePathDelay;
  const pathDelayM = usePathDelay ? Math.max(0, Number(p.pathDelayM) || 0) : 0;
  const pathDelayVrM = usePathDelay ? Math.max(0, Number(p.pathDelayVrM) || 0) : 0;
  const ltActive = (p.boxType === 'sealed') && !!p.ltEnabled && Number.isFinite(p.ltFp) && p.ltFp > 0 && Number.isFinite(p.ltQp) && p.ltQp > 0;
  const portRadM = Math.max(0, Number(p.portRadiusM) || (p.SpFront > 0 ? Math.sqrt(p.SpFront / Math.PI) : 0));
  const portRadVrM = Math.max(0, Number(p.portRadiusVrM) || (p.SpRear > 0 ? Math.sqrt(p.SpRear / Math.PI) : 0));
  const portTypeF = p.portType || 'round';
  const portTypeVrF = p.portTypeVr || 'round';
  const rCurvM = portEndCurvatureRadius(portTypeF, portRadM);
  const rCurvVrM = portEndCurvatureRadius(portTypeVrF, portRadVrM);
  let minStrouhal = Infinity;
  let minStrouhalFreq = p.Fb || 40.0;
  let minStrouhalVr = Infinity;
  let minStrouhalVrFreq = p.FbVr || 40.0;

  const Fs_s = Math.max(1e-3, p.Fs || 0);
  const Fb_s = Math.max(1e-3, p.Fb || 0);
  const fc_s = Math.max(1e-3, p.fc || Fs_s);
  const Qts_s = Math.max(1e-3, p.Qts || 0.4);
  const Qms_s = Math.max(1e-3, p.Qms || 5.0);
  const Qes_s = Math.max(1e-3, p.Qes || 0.45);
  const QL_s = Math.max(0.1, p.QL || 7.0);
  const alpha_s = Math.max(0, p.alpha || 0);
  const hpfOn = Number.isFinite(p.hpfHz) && p.hpfHz > 0;
  const hpfType = p.hpfType || 'LR24';
  const lpfOn = Number.isFinite(p.lpfHz) && p.lpfHz > 0;
  const lpfType = p.lpfType || 'LR24';
  const wrapPi = rad => {
    let r = ((rad + Math.PI) % (2.0 * Math.PI) + 2.0 * Math.PI) % (2.0 * Math.PI) - Math.PI;
    return r;
  };

  const isBrLike = (p.boxType === 'bass-reflex');
  const h = (isBrLike ? Math.max(1e-6, Fb_s / Fs_s) : 1.0);
  const sh = Math.sqrt(h);
  const w0 = 2.0 * Math.PI * Math.sqrt(Fs_s * (isBrLike ? Fb_s : fc_s));

  // Coeficientes exatos do polinômio de 4ª ordem (Small 1973 Eq. 19)
  const a1 = (sh / Qts_s) + (1.0 / (sh * QL_s));
  const a2 = ((1.0 + alpha_s + (h * h)) / h) + (1.0 / (Qts_s * QL_s));
  const a3 = (1.0 / (sh * Qts_s)) + (sh / QL_s);

  // Coeficientes com QL real configurado para excursão do cone #8 (Small 1973 Eq. 24)
  const qb_disp = QL_s;
  const a1_disp = a1;
  const a2_disp = a2;
  const a3_disp = a3;

  // Coeficientes mecânicos puros (Qms) para impedância acoplada #11 (Small 1973 Eq. 11)
  const a1_m = (sh / Qms_s) + (1.0 / (sh * QL_s));
  const a2_m = ((1.0 + alpha_s + (h * h)) / h) + (1.0 / (Qms_s * QL_s));
  const a3_m = (1.0 / (sh * Qms_s)) + (sh / QL_s);

  // Parâmetros mecânicos e acústicos analíticos para G11, EPDR e G8
  const rho_val = (Number.isFinite(Number(p.rho)) && Number(p.rho) > 0) ? Number(p.rho) : airDensity(Number.isFinite(Number(p.tempC)) ? Number(p.tempC) : 20.0);
  const c_val = p.c || speedOfSound(20);
  const Cms = (p.Vas / 1000.0) / (rho_val * Math.pow(c_val, 2) * Math.pow(p.Sd_m2, 2));
  const ws = 2.0 * Math.PI * Fs_s;
  const Mms = 1.0 / (Math.pow(ws, 2) * Cms);
  const Bl = Math.sqrt((ws * Mms * p.Re) / Qes_s);

  // Deslocamento de pico de referência em malha aberta na potência Pe (Small 1972 Eq. 27: X_dc,pk = sqrt(2*Pe*Cms/(ws*Qes)))
  const x_ref_peak_mm = Math.sqrt((2.0 * p.Pe * Cms) / (ws * Qes_s)) * 1000.0;
  const x_ref_box_mm = x_ref_peak_mm / (1.0 + alpha_s);

  // Normalizador da função de transferência de velocidade |sn / D(sn)| (sem HPF, para que HPF atenue G9)
  let max_hv = 1e-9;
  if (isBrLike) {
    freqs.forEach(f => {
      const rw = (2.0 * Math.PI * f) / w0;
      const d_re = Math.pow(rw, 4) - a2*Math.pow(rw, 2) + 1.0;
      const d_im = -a3*Math.pow(rw, 3) + a1*rw;
      const d_mag = Math.sqrt(d_re*d_re + d_im*d_im);
      const hv_val = rw / d_mag;
      if (hv_val > max_hv) max_hv = hv_val;
    });
  }

  // EPDR exato segundo AES (Eric Benjamin, JAES 1994 / Keith Howard 2007)
  const computeEpdrAes = (zMag, phaseRad) => {
    if (!Number.isFinite(zMag) || zMag <= 0) return NaN;
    const phi = Number.isFinite(phaseRad) ? phaseRad : 0;
    const absPhi = Math.min(Math.PI / 2 - 1e-4, Math.abs(phi));
    const den = (1.0 - Math.sin((5.0 * Math.PI) / 6.0 + (2.0 * absPhi) / 3.0)) * Math.sin((5.0 * Math.PI) / 6.0 - absPhi / 3.0);
    const epdr = (den > 1e-9) ? (0.25 * zMag) / den : zMag;
    return Math.min(zMag, Math.max(0, epdr));
  };

  // Modelo físico acoplado Band-Pass (pré-computado uma vez por varredura)
  const bpModel = (p.boxType === 'bp4' || p.boxType === 'bp6')
    ? buildBandPassAcousticModel(p)
    : null;

  // Modelo físico TMM / ABCD 1D acoplado Planar Horn / Euclides
  const planarModel = (p.boxType === 'planar')
    ? buildPlanarAcousticModel(p)
    : null;
  const fQW = (p.fQuarterWave && p.fQuarterWave > 0) ? p.fQuarterWave : (planarModel ? planarModel.fQuarterWave : 0);
  const fHW = (p.fHalfWave && p.fHalfWave > 0) ? p.fHalfWave : (planarModel ? planarModel.fHalfWave : 0);

  let minEpdrVal = 1e9;
  let minEpdrFreq = 40.0;
  let minEpdrZMag = 0.0;
  let minEpdrPhaseDeg = 0.0;

  let minZRawRe = Infinity;
  const recordBoxImpedance = (zRawRe, zRawIm, f) => {
    const zRawMag = Math.hypot(zRawRe, zRawIm);
    if (Number.isFinite(zRawRe)) {
      if (zRawRe < minZRawRe) minZRawRe = zRawRe;
    } else {
      minZRawRe = NaN;
    }
    G11_noZobel.push(zRawMag);
    const zTot = applyZobelFlag ? applyZobelParallel(zRawRe, zRawIm, f, zobRVal, zobCUfVal) : { re: zRawRe, im: zRawIm };
    const zBoxVal = Math.hypot(zTot.re, zTot.im);
    const thetaZ = Math.atan2(zTot.im, zTot.re);
    const phaseDeg = thetaZ * 180.0 / Math.PI;
    G11.push(zBoxVal);
    G11_phaseDeg.push(phaseDeg);
    G11_re.push(zTot.re);
    G11_im.push(zTot.im);
    G11_imAbs.push(Math.abs(zTot.im));
    const epdr_f = computeEpdrAes(zBoxVal, thetaZ);
    if (epdr_f < minEpdrVal) {
      minEpdrVal = epdr_f;
      minEpdrFreq = f;
      minEpdrZMag = zBoxVal;
      minEpdrPhaseDeg = phaseDeg;
    }
    return zTot;
  };

  freqs.forEach(f => {
    const w = 2.0 * Math.PI * f;
    // Filtros ativos HPF + LPF no domínio complexo H(jw) = H_HPF(jw) * H_LPF(jw) (magnitude, fase e group delay reais)
    const hpfC = hpfOn ? evalFilterComplex(f, p.hpfHz, 'hpf', hpfType) : { mag: 1.0, db: 0.0, phaseRad: 0.0 };
    const lpfC = lpfOn ? evalFilterComplex(f, p.lpfHz, 'lpf', lpfType) : { mag: 1.0, db: 0.0, phaseRad: 0.0 };
    const hpf_lin = hpfC.mag * lpfC.mag;
    const hpf_db = hpfC.db + lpfC.db;
    const flt_phi = hpfC.phaseRad + lpfC.phaseRad;

    // Ganho de cabine heurístico T_cabin(f) com vazamento físico de cabine (f_leak = 18 Hz) ou perfil medido importado
    const fLeakCabin = 18.0;
    const t_cabin_db = extRgProfile
      ? evalExtRoomGain(f)
      : ((f > 0.0 && p.F100 > 0.0)
          ? 20.0 * Math.log10(1.0 + (Math.SQRT2 - 1.0) / (Math.pow(f / p.F100, 2) + Math.pow(fLeakCabin / p.F100, 2)))
          : 0.0);

    // Free Air Impedance #3 (Small 1972 RLC motional impedance + semi-indutância Leach Z_L(jw)^n)
    const zLe = evalVoiceCoilInductanceZ(f, p.Le_mH, leExpVal);
    const rel_fs = f / Fs_s;
    const inv_qes_eff = (1.0 / Qts_s) - (1.0 / Qms_s);
    const d_free_re = 1.0 - Math.pow(rel_fs, 2);
    const d_free_im = rel_fs / Qms_s;
    const d_free_mag2 = d_free_re*d_free_re + d_free_im*d_free_im;
    const z_free_re = p.Re * (1.0 + inv_qes_eff * (rel_fs * d_free_im) / d_free_mag2) + zLe.re;
    const z_free_im = p.Re * (inv_qes_eff * (rel_fs * d_free_re) / d_free_mag2) + zLe.im;
    G3.push(Math.hypot(z_free_re, z_free_im));
    G3_re.push(z_free_re);
    G3_im.push(z_free_im);
    G3_imAbs.push(Math.abs(z_free_im));
    G3_phaseDeg.push(Math.atan2(z_free_im, z_free_re) * 180.0 / Math.PI);

    if (isBrLike) {
      const rel_w = w / w0;
      const rw2 = rel_w * rel_w;
      const rw4 = rw2 * rw2;
      const den_re = rw4 - a2 * rw2 + 1.0;
      const den_im = -a3 * rw2 * rel_w + a1 * rel_w;
      const den_mag2 = den_re * den_re + den_im * den_im;

      // G11: In Box Impedance #11 (Ohms) — Small (1973) Eq. 11 + Z_Le(jw) [+ Zobel]
      const dm_re = rw4 - a2_m * rw2 + 1.0;
      const dm_im = -a3_m * rw2 * rel_w + a1_m * rel_w;
      const dm_mag2 = dm_re * dm_re + dm_im * dm_im;
      const z_in_0_re = p.Re * ((den_re * dm_re + den_im * dm_im) / dm_mag2);
      const z_in_0_im = p.Re * ((den_im * dm_re - den_re * dm_im) / dm_mag2);
      const z_in_re = z_in_0_re + zLe.re;
      const z_in_im = z_in_0_im + zLe.im;
      const zTotBr = recordBoxImpedance(z_in_re, z_in_im, f);

      const leC = evalInductanceTransfer(z_in_0_re, z_in_0_im, z_in_re, z_in_im);
      const cblC = evalCableTransfer(zTotBr.re, zTotBr.im);
      const tot_lin = hpf_lin * cblC.mag;
      const tot_db = hpf_db + cblC.db;
      const tot_phi = flt_phi + cblC.phaseRad;

      // G4: Normalized Amplitude Response (Small 1973 Eq. 19 + Z_Le(jw) + filtros + atraso acústico opcional cone<->duto)
      let g_mag_db;
      let rawSumPhi;
      if (pathDelayM > 0) {
        const delta = (w * pathDelayM) / c_val;
        const nSumRe = (rw4 - h * rw2) + (h * rw2) * Math.cos(delta);
        const nSumIm = -(sh / QL_s) * rw2 * rel_w - (h * rw2) * Math.sin(delta);
        const hRe = (nSumRe * den_re + nSumIm * den_im) / den_mag2;
        const hIm = (nSumIm * den_re - nSumRe * den_im) / den_mag2;
        g_mag_db = 10.0 * Math.log10(Math.max(1e-12, hRe * hRe + hIm * hIm)) + leC.db + tot_db;
        rawSumPhi = Math.atan2(hIm, hRe);
      } else {
        const n0Im = -(sh / QL_s) * rw2 * rel_w;
        const hRe = (rw4 * den_re + n0Im * den_im) / den_mag2;
        const hIm = (n0Im * den_re - rw4 * den_im) / den_mag2;
        g_mag_db = 10.0 * Math.log10(Math.max(1e-12, hRe * hRe + hIm * hIm)) + leC.db + tot_db;
        rawSumPhi = Math.atan2(hIm, hRe);
      }
      G4.push(g_mag_db);
      G4_raw.push(g_mag_db - tot_db);

      // G6: SPL Thermic & G7: Cabin Gain (G4 + T_cabin) & G5: SPL in Car (G6 + T_cabin)
      const spl_th = p.spl_rated + g_mag_db;
      const c_gain = g_mag_db + t_cabin_db;
      G6.push(spl_th);
      G7.push(c_gain);
      G5.push(spl_th + t_cabin_db);

      // G2: Vent SPL (Small 1973: |-h * sn^2 / D(sn)| * |Z_e0/Z_e| * |H_HPF|, iguala G6 em Fb)
      const vent_mag_db = 10.0 * Math.log10(Math.max(1e-12, (h * h * rw4) / den_mag2)) + leC.db + tot_db;
      const ventSplBr = p.spl_rated + vent_mag_db;
      G2.push(ventSplBr);
      G2_front.push(ventSplBr);
      G2_rear.push(0);

      // G10: Cone SPL (Small 1973: |sn^2 * (sn^2 + (sh/QL)*sn + h) / D(sn)| * |Z_e0/Z_e| * |H_HPF|, notch finito em Fb)
      const c_num_re = h - rw2;
      const c_num_im = (sh / QL_s) * rel_w;
      const c_num_mag2 = rw4 * (c_num_re * c_num_re + c_num_im * c_num_im);
      const cone_mag_db = 10.0 * Math.log10(Math.max(1e-9, c_num_mag2 / den_mag2)) + leC.db + tot_db;
      G10.push(p.spl_rated + cone_mag_db);

      // G8: Cone Displacement #8 (mm) (Small 1972/1973 Eq. 24 com QB = 7.0 + Z_Le)
      const dd_re = rw4 - a2_disp * rw2 + 1.0;
      const dd_im = -a3_disp * rw2 * rel_w + a1_disp * rel_w;
      const dd_mag2 = dd_re * dd_re + dd_im * dd_im;
      const nd_re = h - rw2;
      const nd_im = (sh / qb_disp) * rel_w;
      const nd_mag2 = nd_re * nd_re + nd_im * nd_im;
      const exc_mm = x_ref_peak_mm * (Math.sqrt(nd_mag2 / dd_mag2) / h) * leC.mag * tot_lin;
      G8.push(exc_mm);

      // G1: Max Power #1 (Watts RMS) — Limitada por Pe e Xmax (Small 1973)
      const p_max_f = (exc_mm > 1e-6) ? Math.min(p.Pe, p.Pe * Math.pow(p.Xmax_mm / exc_mm, 2)) : p.Pe;
      G1.push(p_max_f);

      // G9: Port Air Velocity #9 (m/s RMS) — Equação analítica exata de Small (1973) + Z_Le
      const xRefRmsM = Math.sqrt((p.Pe * Cms) / (ws * Qes_s));
      const vBr = (p.SpFront > 0 && xRefRmsM > 0)
        ? ((w * p.Sd_m2 * xRefRmsM) / (p.SpFront * Math.sqrt(Math.max(1e-18, den_mag2)))) * leC.mag * tot_lin
        : ((p.airVel || 12.5963) * ((rel_w / Math.sqrt(den_mag2)) * leC.mag * tot_lin / max_hv));
      G9.push(vBr);
      G9_front.push(vBr);
      G9_rear.push(0);
      if (portRadM > 0 && vBr >= 0.05 && f <= 2000) {
        const stBr = computePortStrouhal(f, vBr, portRadM);
        if (stBr < minStrouhal) { minStrouhal = stBr; minStrouhalFreq = f; }
      }

      // G12: Fase Acústica do Gabinete + Z_Le + Filtros HPF/LPF (Graus)
      const phiRad = rawSumPhi + leC.phaseRad + tot_phi;
      phaseRadRaw.push(phiRad);
      G12.push(wrapPi(phiRad) * 180.0 / Math.PI);
    } else if (p.boxType === 'bp4' || p.boxType === 'bp6') {
      // Modelo físico eletromecânico-acústico acoplado exato (BP4 & BP6 Paralela)
      const ev = evalBandPassFrequency(bpModel, f);
      // Impedância complexa real Zin(jw) + Z_Le(jw) [+ Zobel] e EPDR real
      const zBpRe = ev.Zin_re + zLe.re;
      const zBpIm = ev.Zin_im + zLe.im;
      const zTotBp = recordBoxImpedance(zBpRe, zBpIm, f);

      const cblC = evalCableTransfer(zTotBp.re, zTotBp.im);
      const tot_lin = hpf_lin * cblC.mag;
      const tot_db = hpf_db + cblC.db;
      const tot_phi = flt_phi + cblC.phaseRad;

      let hReTot = ev.H_re;
      let hImTot = ev.H_im;
      if (p.boxType === 'bp6' && pathDelayVrM > 0 && Number.isFinite(ev.Hf_re) && Number.isFinite(ev.Hr_re)) {
        const deltaVr = (w * pathDelayVrM) / c_val;
        const cD = Math.cos(deltaVr);
        const sD = Math.sin(deltaVr);
        hReTot = ev.Hf_re + (ev.Hr_re * cD + ev.Hr_im * sD);
        hImTot = ev.Hf_im + (ev.Hr_im * cD - ev.Hr_re * sD);
      }

      const bpMag = Math.max(1e-6, Math.hypot(hReTot, hImTot));
      const g_mag_db = 20.0 * Math.log10(bpMag) + tot_db;
      G4.push(g_mag_db);
      G4_raw.push(g_mag_db - tot_db);
      const spl_th = p.spl_rated + g_mag_db;
      G6.push(spl_th);
      G7.push(g_mag_db + t_cabin_db);
      G5.push(spl_th + t_cabin_db);
      G2.push(spl_th); // Em Band-Pass toda a radiação externa sai pelos dutos
      const splVf = p.spl_rated + 20.0 * Math.log10(Math.max(1e-6, ev.Hf_mag || bpMag)) + tot_db;
      const splVr = (p.boxType === 'bp6') ? (p.spl_rated + 20.0 * Math.log10(Math.max(1e-6, ev.Hr_mag || 1e-6)) + tot_db) : 0;
      G2_front.push(splVf);
      G2_rear.push(splVr);
      G10.push(spl_th - 24.0); // Cone confinado nas câmaras internas

      // Excursão real de pico do cone Xpk(f) = |Uc_pk| / (w * Sd) * |H_HPF| [mm]
      const exc_mm = Math.max(0.0, (ev.Uc_mag / Math.max(1e-12, w * bpModel.Sd_m2)) * 1000.0 * tot_lin);
      G8.push(exc_mm);
      G1.push(exc_mm > 1e-6 ? Math.min(p.Pe, p.Pe * Math.pow(p.Xmax_mm / exc_mm, 2)) : p.Pe);

      // Velocidade RMS real do ar nos dutos (|Up_pk| / sqrt(2)) / Sp * |H_HPF| [m/s]
      const vFront = ((ev.Upf_mag / Math.SQRT2) / bpModel.SpFront) * tot_lin;
      const vRear = (p.boxType === 'bp6') ? (((ev.Upr_mag / Math.SQRT2) / bpModel.SpRear) * tot_lin) : 0.0;
      G9.push(Math.max(vFront, vRear));
      G9_front.push(vFront);
      G9_rear.push(vRear);
      if (portRadM > 0 && vFront >= 0.05 && f <= 2000) {
        const stF = computePortStrouhal(f, vFront, portRadM);
        if (stF < minStrouhal) { minStrouhal = stF; minStrouhalFreq = f; }
      }
      if (p.boxType === 'bp6' && portRadVrM > 0 && vRear >= 0.05 && f <= 2000) {
        const stR = computePortStrouhal(f, vRear, portRadVrM);
        if (stR < minStrouhalVr) { minStrouhalVr = stR; minStrouhalVrFreq = f; }
      }

      // Fase acústica real do gabinete + filtros HPF/LPF (unwrapped em G13 para atraso de grupo real)
      const phiRad = Math.atan2(hImTot, hReTot) + tot_phi;
      phaseRadRaw.push(phiRad);
      G12.push(wrapPi(phiRad) * 180.0 / Math.PI);
    } else if (p.boxType === 'planar') {
      // Planar Horn / Euclides: Solver TMM / ABCD 1D acoplado exato
      const ev = evalPlanarFrequency(planarModel, f);
      // G11: Impedância elétrica complexa real Zin(jw) carregada pelo túnel + Z_Le(jw) [+ Zobel] + EPDR
      const zPlRe = ev.Zin_re + zLe.re;
      const zPlIm = ev.Zin_im + zLe.im;
      const zTotPl = recordBoxImpedance(zPlRe, zPlIm, f);

      const cblC = evalCableTransfer(zTotPl.re, zTotPl.im);
      const tot_lin = hpf_lin * cblC.mag;
      const tot_db = hpf_db + cblC.db;
      const tot_phi = flt_phi + cblC.phaseRad;

      const plMag = Math.max(1e-6, Math.hypot(ev.H_re, ev.H_im));
      const g_mag_db = 20.0 * Math.log10(plMag) + tot_db;
      G4.push(g_mag_db);
      G4_raw.push(g_mag_db - tot_db);

      const spl_th = p.spl_rated + g_mag_db;
      G6.push(spl_th);
      G7.push(g_mag_db + t_cabin_db);
      G5.push(spl_th + t_cabin_db);

      // G2: Vent SPL (radiação do duto; 0 quando câmara traseira selada) & G10: Cone/Tunnel SPL
      const isSealedRearPl = (planarModel.planarRearMode === 'sealed');
      const ventSplPl = isSealedRearPl ? 0 : (p.spl_rated + 20.0 * Math.log10(Math.max(1e-6, ev.Hvent_mag)) + tot_db);
      const coneSplPl = p.spl_rated + 20.0 * Math.log10(Math.max(1e-6, ev.Hcone_mag)) + tot_db;
      G2.push(ventSplPl);
      G2_front.push(ventSplPl);
      G2_rear.push(0);
      G10.push(coneSplPl);

      // G8: Excursão real de pico do cone carregado pela impedância de garganta Z_throat [mm]
      const exc_mm = Math.max(0.0, (ev.Uc_mag / Math.max(1e-12, w * planarModel.Sd_m2)) * 1000.0 * tot_lin);
      G8.push(exc_mm);

      // G1: Potência máxima limitada por Pe térmico e Xmax mecânico real
      G1.push(exc_mm > 1e-6 ? Math.min(p.Pe, p.Pe * Math.pow(p.Xmax_mm / exc_mm, 2)) : p.Pe);

      // G9: Velocidade RMS real do ar no duto (|Up_pk| / sqrt(2)) / Sp * |H_HPF| [m/s] (0 se selada)
      const vPort = isSealedRearPl ? 0.0 : (((ev.Up_mag / Math.SQRT2) / planarModel.Sp) * tot_lin);
      G9.push(vPort);
      G9_front.push(vPort);
      G9_rear.push(0);
      if (!isSealedRearPl && portRadM > 0 && vPort >= 0.05 && f <= 2000) {
        const stPl = computePortStrouhal(f, vPort, portRadM);
        if (stPl < minStrouhal) { minStrouhal = stPl; minStrouhalFreq = f; }
      }

      // G12: Fase acústica real + filtros HPF/LPF (unwrapped em G13 para atraso de grupo real)
      const phiRad = Math.atan2(ev.H_im, ev.H_re) + tot_phi;
      phaseRadRaw.push(phiRad);
      G12.push(wrapPi(phiRad) * 180.0 / Math.PI);
    } else {
      // Sealed (Small 1972 + PAR-FOR-005 perda paralela QL ancorada em Fc) ou Free-Air (alpha = 0)
      const qlSealedRaw = Number(p.QL);
      const useParallelQl = (p.boxType === 'sealed') && (p.alpha > 0) && Number.isFinite(qlSealedRaw) && qlSealedRaw > 0 && qlSealedRaw < 1e6;
      const r_tot = (ws * Mms) / Qms_s;
      let z_m_re = r_tot;
      let z_m_im = 0;
      if (useParallelQl) {
        const wFc = 2.0 * Math.PI * p.fc;
        const cBox = Cms / p.alpha; // compliância mecânica equivalente da caixa (m/N)
        const gBox = (wFc * cBox) / qlSealedRaw;
        const yBoxRe = gBox;
        const yBoxIm = w * cBox;
        const yBoxMag2 = yBoxRe * yBoxRe + yBoxIm * yBoxIm;
        z_m_re = r_tot + (yBoxRe / yBoxMag2);
        z_m_im = (w * Mms) - (1.0 / (w * Cms)) - (yBoxIm / yBoxMag2);
      } else {
        const c_tot = Cms / (1.0 + p.alpha);
        z_m_im = (w * Mms) - (1.0 / (w * c_tot));
      }
      const z_m_mag2 = z_m_re*z_m_re + z_m_im*z_m_im;
      const z_in_0_re = p.Re + (Bl*Bl * z_m_re) / z_m_mag2;
      const z_in_0_im = -(Bl*Bl * z_m_im) / z_m_mag2;
      const z_in_re = z_in_0_re + zLe.re;
      const z_in_im = z_in_0_im + zLe.im;
      const zTotSealed = recordBoxImpedance(z_in_re, z_in_im, f);

      const leC = evalInductanceTransfer(z_in_0_re, z_in_0_im, z_in_re, z_in_im);
      const cblC = evalCableTransfer(zTotSealed.re, zTotSealed.im);
      const ltC = ltActive ? evalLinkwitzTransformComplex(f, p.fc, p.qtc, p.ltFp, p.ltQp) : { mag: 1.0, db: 0.0, phaseRad: 0.0 };
      const tot_lin = hpf_lin * cblC.mag * ltC.mag;
      const tot_db = hpf_db + cblC.db + ltC.db;
      const tot_phi = flt_phi + cblC.phaseRad + ltC.phaseRad;

      const rel_fc = f / p.fc;
      let h_re = 0, h_im = 0, g_lin2 = 0, x_norm_mag = 0;
      if (useParallelQl) {
        const lam = 1.0 / qlSealedRaw;
        const a1 = 1.0 + p.alpha;
        const bDen = lam * lam + rel_fc * rel_fc;
        const zmNormRe = (1.0 / p.qtc) + (p.alpha * lam) / (a1 * bDen);
        const zmNormIm = rel_fc - (1.0 / (rel_fc * a1)) - (p.alpha * rel_fc) / (a1 * bDen);
        const zmNormMag2 = zmNormRe * zmNormRe + zmNormIm * zmNormIm;
        // Pressão H(ju) = ju / Zm_norm  (no limite lam→0: -u² / (1 - u² + ju/Qtc))
        h_re = (rel_fc * zmNormIm) / zmNormMag2;
        h_im = (rel_fc * zmNormRe) / zmNormMag2;
        g_lin2 = (rel_fc * rel_fc) / zmNormMag2;
        // Excursão normalizada |X(ju)| = 1 / (u · |Zm_norm|)
        x_norm_mag = 1.0 / (Math.max(1e-12, rel_fc) * Math.sqrt(zmNormMag2));
      } else {
        const den_re_s = 1.0 - Math.pow(rel_fc, 2);
        const den_im_s = rel_fc / p.qtc;
        const den_mag2 = den_re_s*den_re_s + den_im_s*den_im_s;
        h_re = (Math.pow(rel_fc, 4) - Math.pow(rel_fc, 2)) / den_mag2;
        h_im = (Math.pow(rel_fc, 3) / p.qtc) / den_mag2;
        g_lin2 = Math.pow(rel_fc, 4) / den_mag2;
        x_norm_mag = 1.0 / Math.sqrt(den_mag2);
      }
      const g_mag_db = 10.0 * Math.log10(Math.max(1e-24, g_lin2)) + leC.db + tot_db;
      G4.push(g_mag_db);
      G4_raw.push(g_mag_db - tot_db);

      const spl_th = p.spl_rated + g_mag_db;
      const c_gain = g_mag_db + t_cabin_db;
      G6.push(spl_th);
      G7.push(c_gain);
      G5.push(spl_th + t_cabin_db);
      G2.push(0);
      G2_front.push(0);
      G2_rear.push(0);
      G10.push(spl_th);
      G9.push(0);
      G9_front.push(0);
      G9_rear.push(0);

      const exc_mm = x_ref_box_mm * x_norm_mag * leC.mag * tot_lin;
      G8.push(exc_mm);

      const p_max_f = (exc_mm > 1e-6) ? Math.min(p.Pe, p.Pe * Math.pow(p.Xmax_mm / exc_mm, 2)) : p.Pe;
      G1.push(p_max_f);

      // Fase Acústica de 2ª Ordem (+ perda paralela QL + Z_Le) + filtros HPF/LPF + Transformada de Linkwitz
      const phiRad = Math.atan2(h_im, h_re) + leC.phaseRad + tot_phi;
      phaseRadRaw.push(phiRad);
      G12.push(wrapPi(phiRad) * 180.0 / Math.PI);
    }
  });

  // G13: Group Delay (ms) = -d(phi_unwrapped)/d(omega) * 1000
  const unwrapped = new Array(N);
  unwrapped[0] = phaseRadRaw[0];
  for (let i = 1; i < N; i++) {
    let diff = phaseRadRaw[i] - phaseRadRaw[i - 1];
    while (diff > Math.PI) diff -= 2.0 * Math.PI;
    while (diff < -Math.PI) diff += 2.0 * Math.PI;
    unwrapped[i] = unwrapped[i - 1] + diff;
  }
  for (let i = 0; i < N; i++) {
    const i0 = Math.max(0, i - 1);
    const i1 = Math.min(N - 1, i + 1);
    const dPhi = unwrapped[i1] - unwrapped[i0];
    const dW = 2.0 * Math.PI * (freqs[i1] - freqs[i0]);
    const gdMs = dW > 0 ? ((-dPhi / dW) * 1000.0) : 0;
    G13.push(gdMs);
  }

  // FIS-07: Passividade elétrica real: Re(Z_drv(jω)) >= 0 e |Z_drv(f)| >= Re(T)
  let minZMag = Infinity;
  let passivityOk = Number.isFinite(minZRawRe) && minZRawRe >= -1e-9;
  const reMinPass = (Number.isFinite(p.Re) && p.Re > 0) ? p.Re * 0.999 : 0;
  for (let i = 0; i < G11_noZobel.length; i++) {
    const zv = G11_noZobel[i];
    if (!Number.isFinite(zv) || zv < reMinPass) passivityOk = false;
    if (Number.isFinite(zv) && zv < minZMag) minZMag = zv;
  }

  const epdrValid = Number.isFinite(minEpdrVal) && minEpdrVal > 0 && minEpdrVal < 1e8;
  const safeMinEpdr = epdrValid ? minEpdrVal : (Number.isFinite(p.Re) && p.Re > 0 ? p.Re : 0);
  const assocZScaleVal = (Number.isFinite(p.assocZScale) && p.assocZScale > 0) ? p.assocZScale : 1.0;
  const hasAssocScale = Math.abs(assocZScaleVal - 1.0) > 1e-4;
  const assocLabelStr = hasAssocScale ? String(p.assocLabel || '') : '';
  const assocEpdrMin = hasAssocScale ? (safeMinEpdr * assocZScaleVal) : safeMinEpdr;
  const assocZTotalVal = (Number.isFinite(p.assocZTotal) && p.assocZTotal > 0) ? p.assocZTotal : (Number.isFinite(p.zNom) && p.zNom > 0 ? p.zNom * assocZScaleVal : null);
  const assocReTotalVal = (Number.isFinite(p.assocReTotal) && p.assocReTotal > 0) ? p.assocReTotal : (Number.isFinite(p.Re) && p.Re > 0 ? p.Re * assocZScaleVal : null);
  const G11_systemZ = hasAssocScale ? G11.map(v => v * assocZScaleVal) : null;
  const epdrEl = document.getElementById('kpiEpdrVal');
  const epdrSub = document.getElementById('kpiEpdrSub');
  if (epdrEl && epdrSub) {
    epdrEl.textContent = assocEpdrMin > 0 ? (assocEpdrMin.toFixed(2) + ' Ω') : '—';
    epdrSub.textContent = assocEpdrMin > 0
      ? ('@ ' + minEpdrFreq.toFixed(0) + ' Hz' + (hasAssocScale && assocLabelStr ? ` · ${assocLabelStr} (1× ${safeMinEpdr.toFixed(2)}Ω)` : ''))
      : '—';
  }

  // G6_SPLMaxReal: SPL máximo acústico real limitado por min(Pe térmico, Xmax mecânico [, Amplificador V/I/W])
  const peSafeG6 = Math.max(1e-6, p.Pe || 1.0);
  const ampPSafe = (applyAmpLimits && Number.isFinite(p.ampPowerW) && p.ampPowerW > 0) ? p.ampPowerW : peSafeG6;
  const zRefAmp = (applyAmpLimits && Number.isFinite(p.ampZTotal) && p.ampZTotal > 0) ? p.ampZTotal : Math.max(0.5, Number(p.zNom) || Number(p.Re) || 4.0);
  const reTotG6 = Math.max(0.1, (Number(p.Re) || 4.0) * ampZScale);
  const vLimVolt = Math.sqrt(Math.max(1e-6, ampPSafe * zRefAmp));
  const iAmpMax = Math.sqrt(Math.max(1e-6, ampPSafe / zRefAmp));
  const G6_maxReal = G6.map((splTh, i) => {
    const pMech = G1[i] != null ? G1[i] : peSafeG6;
    let pLimit = Math.min(peSafeG6, pMech);
    let splBase = splTh;
    if (applyAmpLimits) {
      const zI = Math.max(0.2, (G11[i] != null ? G11[i] * ampZScale : zRefAmp));
      const vLimCurr = iAmpMax * zI;
      const vLimPwr = Math.sqrt(Math.max(1e-6, ampPSafe * zI));
      const vLim = Math.min(vLimVolt, vLimCurr, vLimPwr);
      const pEqAmp = (vLim * vLim) / reTotG6;
      if (pEqAmp < pLimit) {
        pLimit = pEqAmp;
        // Compensa a atenuação de cabo apenas quando o limitador ativo é estritamente corrente (I_max)
        if (vLimCurr < vLimVolt && vLimCurr < vLimPwr) {
          const cblDb = evalCableTransfer(
            G11_re[i] != null ? G11_re[i] : zRefAmp,
            G11_im[i] != null ? G11_im[i] : 0
          ).db;
          if (Number.isFinite(cblDb) && cblDb !== 0) {
            splBase = splTh - cblDb;
          }
        }
      }
    }
    const pMax = Math.max(1e-6, pLimit);
    return splBase + 10.0 * Math.log10(pMax / peSafeG6);
  });

  // Modelo físico de sala (Architectural): Boundary Loading (Waterhouse) + Zona de Pressão + Modos L×W×H (RT60)
  const roomL = Math.max(2.0, Math.min(25.0, parseFloat(document.getElementById('roomLen')?.value) || 5.0));
  const roomW = Math.max(2.0, Math.min(25.0, parseFloat(document.getElementById('roomWid')?.value) || 4.0));
  const roomH = Math.max(2.0, Math.min(10.0, parseFloat(document.getElementById('roomHgt')?.value) || 2.7));
  const roomPlace = document.getElementById('roomPlacement')?.value || 'quarter';
  const roomRt60 = Math.max(0.15, Math.min(1.50, parseFloat(document.getElementById('roomRt60')?.value) || 0.45));
  const roomVol = roomL * roomW * roomH;
  const fSchroeder = 2000.0 * Math.sqrt(roomRt60 / Math.max(1.0, roomVol));
  const fRoomMin = c_val / (2.0 * Math.max(roomL, roomW, roomH));
  const nBounds = roomPlace === 'corner' ? 3 : (roomPlace === 'quarter' ? 2 : (roomPlace === 'half' ? 1 : 0));
  const fBoundTrans = c_val / (2.0 * Math.PI * 0.45);
  const fLeakRoom = 12.0;
  const roomModes = [];
  const dfMode = 2.2 / roomRt60;
  for (let nx = 0; nx <= 3; nx++) {
    for (let ny = 0; ny <= 3; ny++) {
      for (let nz = 0; nz <= 3; nz++) {
        const nzCnt = (nx > 0 ? 1 : 0) + (ny > 0 ? 1 : 0) + (nz > 0 ? 1 : 0);
        if (nzCnt === 0 || nzCnt === 3) continue; // apenas axiais (1) e tangenciais (2)
        const fm = (c_val / 2.0) * Math.sqrt((nx / roomL) ** 2 + (ny / roomW) ** 2 + (nz / roomH) ** 2);
        if (fm > fSchroeder * 1.45) continue;
        const qm = Math.min(9.5, Math.max(1.8, fm / dfMode));
        const wMode = (nzCnt === 1 ? 1.0 : 0.35) / Math.pow(nx + ny + nz, 0.45);
        roomModes.push({ fm, qm, wMode });
      }
    }
  }
  const pzRefAtFmin = 10.0 * Math.log10(1.0 + 0.65 / (1.0 + (fLeakRoom / fRoomMin) ** 2));
  const G14_roomGain = new Array(freqs.length);
  const G15_splRoom = new Array(freqs.length);
  for (let i = 0; i < freqs.length; i++) {
    const f = freqs[i];
    if (extRgProfile) {
      const rgExt = evalExtRoomGain(f);
      G14_roomGain[i] = rgExt;
      G15_splRoom[i] = G6[i] + rgExt;
      continue;
    }
    // Som Profissional / PA em campo livre (Ar Livre): sem pressurização nem modos de sala fechada
    if (roomPlace === 'free') {
      G14_roomGain[i] = 0.0;
      G15_splRoom[i] = G6[i];
      continue;
    }
    // Waterhouse boundary loading (0 / +3 / +6 / +9 dB)
    const gBound = nBounds > 0
      ? 10.0 * Math.log10(1.0 + (Math.pow(2, nBounds) - 1.0) / (1.0 + Math.pow(f / fBoundTrans, 2)))
      : 0.0;
    // Pressurizacao abaixo do 1o modo axial
    const gPz = f < fRoomMin * 2.0
      ? Math.max(0.0, 10.0 * Math.log10(1.0 + 0.65 / (Math.pow(f / fRoomMin, 2) + Math.pow(fLeakRoom / fRoomMin, 2))) - pzRefAtFmin)
      : 0.0;
    // Modos estacionarios (L x W x H) abaixo de Schroeder
    let mPeak = 0.0;
    const modalRoll = Math.exp(-Math.pow(f / Math.max(45.0, fSchroeder * 1.15), 2));
    if (modalRoll > 0.01 && roomModes.length > 0) {
      for (let m = 0; m < roomModes.length; m++) {
        const md = roomModes[m];
        const r = f / md.fm;
        const resp = 1.0 / Math.sqrt(Math.pow(1.0 - r * r, 2) + Math.pow(r / md.qm, 2));
        mPeak += md.wMode * Math.min(4.5, resp);
      }
    }
    const expectedMean = Math.max(1.2, 0.38 * roomModes.length * Math.min(1.0, f / Math.max(20.0, fRoomMin)));
    const gModal = modalRoll * Math.max(-4.5, Math.min(5.0, 6.0 * Math.log10((0.45 + mPeak) / (0.45 + expectedMean))));
    const rg = gBound + gPz + gModal;
    G14_roomGain[i] = rg;
    G15_splRoom[i] = G6[i] + rg;
  }

  let maxHiDeltaDb = 0;
  for (let i = 0; i < G4.length; i++) {
    if (freqs[i] >= 120 && freqs[i] <= 250) {
      const d = Math.abs(G4[i] - G4_raw[i]);
      if (d > maxHiDeltaDb) maxHiDeltaDb = d;
    }
  }
  const dspFilters = [];
  if (p.hpfHz > 0) dspFilters.push({ kind: 'hpf', fc: p.hpfHz, type: hpfType });
  if (lpfOn) dspFilters.push({ kind: 'lpf', fc: p.lpfHz, type: lpfType });
  if (ltActive) dspFilters.push({ kind: 'lt', fp: p.ltFp, qp: p.ltQp });
  const hasDspFilter = dspFilters.length > 0;
  let F3_sys = p.F3;
  if (hasDspFilter && G4.length === freqs.length) {
    const isBpSys = (p.boxType === 'bp4' || p.boxType === 'bp6');
    const needsPassbandRef = isBpSys || lpfOn || ltActive || maxHiDeltaDb > 0.35;
    let refDb = 0.0;
    let peakIdx = freqs.length - 1;
    const fPassHi = Math.min(1000, Math.max(250, (p.hpfHz || 0) * 2.5, (p.Fb || 0) * 1.5));
    if (needsPassbandRef) {
      refDb = -1e9;
      for (let i = 0; i < freqs.length; i++) {
        if (freqs[i] >= 15 && freqs[i] <= fPassHi && G4[i] > refDb) {
          refDb = G4[i];
          peakIdx = i;
        }
      }
      if (!Number.isFinite(refDb) || refDb < -100) refDb = 0.0;
    } else {
      for (let i = 0; i < freqs.length; i++) {
        if (freqs[i] <= fPassHi) peakIdx = i;
      }
    }
    const targetDb = refDb - 3.0;
    if (G4[0] >= targetDb) {
      F3_sys = freqs[0];
    } else {
      for (let i = 1; i <= peakIdx; i++) {
        if (G4[i - 1] < targetDb && G4[i] >= targetDb) {
          const span = G4[i] - G4[i - 1];
          const frac = span > 1e-9 ? (targetDb - G4[i - 1]) / span : 0;
          F3_sys = Math.exp(Math.log(freqs[i - 1]) + frac * (Math.log(freqs[i]) - Math.log(freqs[i - 1])));
          break;
        }
      }
    }
  }

  currentCurves = {
    frequencies: freqs,
    G1_MaxPower: G1,
    G2_VentSPL: G2,
    G2_VentSPL_VF: G2_front,
    G2_VentSPL_VR: G2_rear,
    G3_FreeAirZ: G3,
    G3_Re: G3_re,
    G3_Im: G3_im,
    G3_ImAbs: G3_imAbs,
    G3_PhaseDeg: G3_phaseDeg,
    G4_NormAmp: G4,
    G4_RawAcoustic: G4_raw,
    G5_SPLinCar: G5,
    G6_SPLThermic: G6,
    G6_SPLMaxReal: G6_maxReal,
    G7_CabinGain: G7,
    G8_ConeExcursion: G8,
    G9_PortAirVel: G9,
    G9_PortAirVel_VF: G9_front,
    G9_PortAirVel_VR: G9_rear,
    G10_ConeSPL: G10,
    G11_InBoxZ: G11,
    G11_PhaseDeg: G11_phaseDeg,
    G11_Re: G11_re,
    G11_Im: G11_im,
    G11_ImAbs: G11_imAbs,
    G11_NoZobel: G11_noZobel,
    G11_SystemZ: G11_systemZ,
    G12_Phase: G12,
    G13_GroupDelay: G13,
    G14_RoomGain: G14_roomGain,
    G15_SPLinRoom: G15_splRoom,
    meta: {
      room: { L: roomL, W: roomW, H: roomH, V: roomVol, fSchroeder, fMin: fRoomMin, placement: roomPlace, rt60: roomRt60 },
      boxType: p.boxType,
      Fs: p.Fs,
      Fb: p.Fb,
      FbVr: p.FbVr,
      fc: p.fc,
      F3: p.F3,
      F3_sys: F3_sys,
      hasDspFilter: hasDspFilter,
      dspApplied: { filters: dspFilters },
      FH: p.FH,
      hpfHz: p.hpfHz,
      hpfType: hpfType,
      lpfHz: p.lpfHz,
      lpfType: lpfType,
      F100: p.F100,
      Xmax: p.Xmax_mm,
      Pe: p.Pe,
      Re: p.Re,
      c: c_val,
      tempC: Number.isFinite(Number(p.tempC)) ? Number(p.tempC) : 20.0,
      airVel: p.airVel,
      fPipe1: p.fPipe1,
      fQuarterWave: fQW,
      fQuarterWaveGeo: Number.isFinite(p.fQuarterWaveGeo) ? p.fQuarterWaveGeo : (planarModel ? planarModel.fQuarterWave : 0),
      fHalfWave: fHW,
      planarTunnelMm: p.planarTunnelMm || 0,
      planarStyle: p.planarStyle || 'square',
      planarRearMode: p.planarRearMode || 'vented',
      planarRadiation: p.planarRadiation === 'exact' ? 'exact' : 'beranek',
      velWarn: p.velWarn,
      velLimit: p.velLimit,
      portRadiusM: portRadM,
      portRadiusVrM: portRadVrM,
      portType: portTypeF,
      portTypeVr: portTypeVrF,
      rCurvM: Number.isFinite(rCurvM) ? rCurvM : 0,
      rCurvVrM: Number.isFinite(rCurvVrM) ? rCurvVrM : 0,
      minStrouhal: Number.isFinite(minStrouhal) ? minStrouhal : Infinity,
      minStrouhalFreq: minStrouhalFreq,
      minStrouhalVr: Number.isFinite(minStrouhalVr) ? minStrouhalVr : Infinity,
      minStrouhalVrFreq: minStrouhalVrFreq,
      applyAmpLimits: applyAmpLimits,
      ampRgOhm: ampRgOhm,
      ampPowerW: applyAmpLimits ? ampPSafe : null,
      usePathDelay: usePathDelay,
      pathDelayM: pathDelayM,
      ltEnabled: ltActive,
      ltFp: ltActive ? p.ltFp : null,
      ltQp: ltActive ? p.ltQp : null,
      hasImportedRoomGain: !!extRgProfile,
      nDrivers: p.nDrivers, deltaT: p.deltaT, powerCompDb: p.powerCompDb,
      referencePowerMode: 'thevenin_re_1w', radiationSpace: '2pi_ground_plane',
      radiationModel: p.boxType === 'free-air' ? '2pi_infinite_baffle' : '2pi_ground_plane',
      FREE_AIR_ISOLATION: p.boxType === 'free-air',
      minEpdrVal: safeMinEpdr,
      minEpdrFreq: minEpdrFreq,
      minEpdrZMag: epdrValid ? minEpdrZMag : safeMinEpdr,
      minEpdrPhaseDeg: epdrValid ? minEpdrPhaseDeg : 0,
      assocZScale: assocZScaleVal,
      assocLabel: assocLabelStr,
      assocEpdrMin: assocEpdrMin,
      assocZTotal: assocZTotalVal,
      assocReTotal: assocReTotalVal,
      coupling: p.coupling || null,
      passivityOk: passivityOk,
      minZRe: Number.isFinite(minZRawRe) ? minZRawRe : 0,
      minZMag: Number.isFinite(minZMag) ? minZMag : 0,
      dspIssues: Array.isArray(p.dspIssues) ? p.dspIssues : [],
      zNom: Number.isFinite(p.zNom) ? p.zNom : null,
      slotAR: Number.isFinite(p.slotAR) ? p.slotAR : 0,
      Vb: p.Vb,
      leExp: leExpVal,
      applyZobel: applyZobelFlag,
      zobelR: applyZobelFlag ? zobRVal : null,
      zobelCUf: applyZobelFlag ? zobCUfVal : null,
      bpMetrics: p.bpMetrics || null,
      planarMetrics: p.planarMetrics || null,
      driverKey: (typeof activeDriverMeta !== 'undefined' && activeDriverMeta) ? activeDriverMeta.driverKey : null,
      driverOrigin: (typeof activeDriverMeta !== 'undefined' && activeDriverMeta) ? activeDriverMeta.origin : 'datasheet',
      driverProvenanceClass: (typeof activeDriverMeta !== 'undefined' && activeDriverMeta) ? activeDriverMeta.driverProvenanceClass : 'DRV-A',
      parameterProvenance: (typeof activeDriverMeta !== 'undefined' && activeDriverMeta && activeDriverMeta.parameterProvenance) ? Object.assign({}, activeDriverMeta.parameterProvenance) : null,
      isMixedProvenance: (typeof activeDriverMeta !== 'undefined' && activeDriverMeta) ? Boolean(activeDriverMeta.isMixedProvenance) : false,
      hasMissingParameterProvenance: (typeof activeDriverMeta !== 'undefined' && activeDriverMeta) ? Boolean(activeDriverMeta.hasMissingParameterProvenance) : false,
      driverSpecValidity: (typeof activeDriverMeta !== 'undefined' && activeDriverMeta) ? activeDriverMeta.driverSpecValidity : 'VALID',
      driverDataCompleteness: (typeof activeDriverMeta !== 'undefined' && activeDriverMeta) ? activeDriverMeta.driverDataCompleteness : 'COMPLETE',
      operationalLimitsVerification: (typeof activeDriverMeta !== 'undefined' && activeDriverMeta) ? activeDriverMeta.operationalLimitsVerification : 'VERIFIABLE',
      impedanceRatingVerdict: (typeof activeDriverMeta !== 'undefined' && activeDriverMeta) ? activeDriverMeta.impedanceRatingVerdict : 'UNVERIFIED',
      reference_id: (typeof activeDriverMeta !== 'undefined' && activeDriverMeta) ? activeDriverMeta.reference_id : '',
      projectStateRev: (typeof getProjectStateSnapshot === 'function') ? getProjectStateSnapshot() : null
    }
  };
}
