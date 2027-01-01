"use strict";

// ============================================================================
// PRESETS DE DRIVERS
// ============================================================================
const PRESETS = {
  oversound: {
    name: "Oversound 18 SUB 800 XT", dia: 18,
    Fs: 40.0, Qms: 7.2, Qes: 0.446, Re: 5.1, Sd: 1186, Vas: 185,
    Xmax: 9.8, Pe: 800, Vsub: 9.0, type: "bass-reflex", Vb: 130, Fb: 44.62,
    numDucts: 2, ductDia: 6.0, ductThick: 1.5, hpf: 36.0
  },
  alumapro: {
    name: "Alumapro Alchemy 12-8", dia: 12,
    Fs: 35.0, Qms: 6.3, Qes: 0.89, Re: 7.8, Sd: 527, Vas: 65.13,
    Xmax: 12.0, Pe: 300, Vsub: 2.0, type: "sealed", Vb: 85.0, Fb: 35.0,
    numDucts: 1, ductDia: 4.0, ductThick: 1.5, hpf: 20.0
  },
  kicker: {
    name: "Kicker Comp 12", dia: 12,
    Fs: 32.06, Qms: 8.111, Qes: 1.902, Re: 3.8, Sd: 531, Vas: 79.3,
    Xmax: 6.6, Pe: 300, Vsub: 3.1, type: "sealed", Vb: 176.3, Fb: 32.0,
    numDucts: 1, ductDia: 4.0, ductThick: 1.5, hpf: 20.0
  },
  jbl: {
    name: "JBL 15SWT2200", dia: 15,
    Fs: 41.0, Qms: 10.32, Qes: 0.48, Re: 3.39, Sd: 814, Vas: 105,
    Xmax: 9.5, Pe: 1100, Vsub: 6.5, type: "bass-reflex", Vb: 102.6, Fb: 47.9,
    numDucts: 3, ductDia: 4.0, ductThick: 1.5, hpf: 40.0
  },
  jbl_opt_c: {
    name: "JBL 15SWT2200 (Opção C — 85L @ 48Hz)", dia: 15,
    Fs: 41.0, Qms: 16.32, Qes: 0.45, Re: 3.4, Sd: 814, Vas: 76.3,
    Xmax: 10.6, Pe: 1100, Vsub: 6.5, type: "bass-reflex", Vb: 85.0, Fb: 48.0,
    ql: 7.0, temp: 25, numDucts: 3, ductDia: 3.937, ductThick: 1.5, hpf: 38.0,
    manualTune: true
  },
  eighteen: {
    name: "18 Sound 18W1300", dia: 18,
    Fs: 35.0, Qms: 7.0, Qes: 0.31, Re: 5.0, Sd: 1225, Vas: 290,
    Xmax: 9.0, Pe: 600, Vsub: 8.5, type: "bass-reflex", Vb: 150, Fb: 44.95,
    numDucts: 2, ductDia: 6.0, ductThick: 1.5, hpf: 35.0
  },
  dayton: {
    name: "Dayton Audio UMII12-22", dia: 12,
    Fs: 31.0, Qms: 2.75, Qes: 0.71, Re: 4.2, Sd: 505, Vas: 42,
    Xmax: 19.0, Pe: 800, Vsub: 3.8, type: "bass-reflex", Vb: 70, Fb: 30.0,
    numDucts: 1, ductDia: 4.0, ductThick: 1.5, hpf: 25.0
  },
  // 10 drivers reais do catálogo — 1 exemplo calibrado por variante principal (menu Drivers de Referência)
  ref_freeair: {
    name: "AE Speakers Dipole15", dia: 15,
    Fs: 21.7, Qms: 15.2, Qes: 1.0, Re: 12.3, Sd: 855, Vas: 623.0,
    Xmax: 12.0, Pe: 200, Le: 0.15, Znom: 16, Vsub: 5.0,
    type: "free-air", preferredTopology: "free-air", shape: "rectangular", Vb: 0, Fb: 21.7,
    numDucts: 1, ductDia: 4.0, ductThick: 1.5, hpf: 34.0, hpfEnabled: true,
    manualTune: true
  },
  ref_sealed: {
    name: "Dayton Audio RSS315HF-4", dia: 12,
    Fs: 25.0, Qms: 3.12, Qes: 0.58, Re: 3.3, Sd: 514.7, Vas: 85.1,
    Xmax: 14.3, Pe: 400, Le: 1.04, Znom: 4, Vsub: 3.0,
    type: "sealed", preferredTopology: "sealed", shape: "rectangular", Vb: 78.0, Fb: 25.0,
    numDucts: 1, ductDia: 4.0, ductThick: 1.5, hpf: 25.0, hpfEnabled: true,
    manualTune: true
  },
  ref_sealed_trap: {
    name: "Dayton Audio Ultimax UM12-22 DVC", dia: 12,
    Fs: 26.2, Qms: 3.62, Qes: 0.71, Re: 3.2, Sd: 491, Vas: 46.8,
    Xmax: 19.0, Pe: 600, Le: 1.25, Znom: 4, coils: 2, dvc_meas: "series", Vsub: 3.5,
    type: "sealed", preferredTopology: "sealed", shape: "trapezoidal", wlAngle: 15, Vb: 45.0, Fb: 26.2,
    numDucts: 1, ductDia: 4.0, ductThick: 1.5, hpf: 24.0, hpfEnabled: true,
    manualTune: true
  },
  ref_br: {
    name: "FaitalPRO 18XL1600", dia: 18,
    Fs: 32.0, Qms: 9.3, Qes: 0.37, Re: 5.4, Sd: 1124, Vas: 184.7,
    Xmax: 12.92, Pe: 1600, Le: 1.45, Znom: 8, Vsub: 9.0,
    type: "bass-reflex", preferredTopology: "bass-reflex", shape: "rectangular", Vb: 165.0, Fb: 39.0,
    portType: "flared", numDucts: 2, ductDia: 6.0, ductThick: 1.5, hpf: 33.0, hpfEnabled: true,
    manualTune: true
  },
  ref_br_slot: {
    name: "JBL 15SWT2200", dia: 15,
    Fs: 41.0, Qms: 16.32, Qes: 0.45, Re: 3.39, Sd: 814, Vas: 76.3,
    Xmax: 10.6, Pe: 1100, Le: 2.79, Znom: 4, Vsub: 6.5,
    type: "bass-reflex", preferredTopology: "bass-reflex", shape: "rectangular", Vb: 108.0, Fb: 44.0,
    portType: "slot_wall", slotOrient: "horizontal", slotW: 48.0, slotH: 7.5,
    numDucts: 1, ductDia: 4.0, ductThick: 1.5, hpf: 38.0, hpfEnabled: true,
    manualTune: true
  },
  ref_br_tri: {
    name: "Eighteen Sound 18LW2500", dia: 18,
    Fs: 34.0, Qms: 6.0, Qes: 0.34, Re: 5.1, Sd: 1130, Vas: 134.0,
    Xmax: 14.5, Pe: 1600, Le: 2.87, Znom: 4, Vsub: 9.0,
    type: "bass-reflex", preferredTopology: "bass-reflex", shape: "rectangular", Vb: 155.0, Fb: 40.0,
    portType: "triangle", triCount: 4, triA: 14.0,
    numDucts: 1, ductDia: 4.0, ductThick: 1.5, hpf: 34.0, hpfEnabled: true,
    manualTune: true
  },
  ref_bp4: {
    name: "JBL W15GTi-MkII", dia: 15,
    Fs: 25.2, Qms: 7.2, Qes: 0.51, Re: 2.95, Sd: 780, Vas: 132.2,
    Xmax: 20.32, Pe: 800, Le: 1.0, Znom: 4, Vsub: 6.5,
    type: "bp4", preferredTopology: "bp4", shape: "rectangular", Vb: 60.0, Vr: 105.0, Fb: 37.5,
    portType: "slot_wall", slotW: 42.0, slotH: 11.0,
    numDucts: 2, ductDia: 4.0, ductThick: 1.5, hpf: 25.0, hpfEnabled: true,
    manualTune: true
  },
  ref_bp6: {
    name: "B&C Speakers 18SW115", dia: 18,
    Fs: 32.0, Qms: 5.6, Qes: 0.32, Re: 5.3, Sd: 1210, Vas: 187.0,
    Xmax: 14.0, Pe: 1700, Le: 1.9, Znom: 8, Vsub: 9.5,
    type: "bp6", preferredTopology: "bp6", shape: "rectangular", Vb: 92.0, Vr: 175.0, Fb: 58.0, FbVr: 31.0,
    portType: "flared", numDucts: 3, ductDia: 6.0, numDuctsVr: 3, ductDiaVr: 6.0,
    ductThick: 1.5, hpf: 26.0, hpfEnabled: true,
    manualTune: true
  },
  ref_planar: {
    name: "Eighteen Sound 18iD", dia: 18,
    Fs: 39.0, Qms: 6.0, Qes: 0.26, Re: 1.4, Sd: 1130, Vas: 69.0,
    Xmax: 14.0, Pe: 1800, Le: 1.22, Znom: 2, Vsub: 9.5,
    type: "planar", preferredTopology: "planar", shape: "rectangular", Vb: 90.0, Fb: 44.0,
    planarStyle: "square", planarRearMode: "vented", planarC4: 0, planarG: 0,
    numDucts: 2, ductDia: 6.0, ductThick: 1.5, hpf: 33.0, hpfEnabled: true,
    manualTune: true
  },
  ref_planar_tri: {
    name: "Celestion TSQ1845", dia: 18,
    Fs: 35.0, Qms: 8.71, Qes: 0.30, Re: 5.0, Sd: 1134, Vas: 119.3,
    Xmax: 15.0, Pe: 1800, Le: 3.06, Znom: 4, Vsub: 9.5,
    type: "planar", preferredTopology: "planar", shape: "rectangular", Vb: 125.0, Fb: 42.0,
    planarStyle: "triangle", planarRearMode: "vented", planarZLeg: 140, planarG: 0,
    numDucts: 2, ductDia: 6.0, ductThick: 1.5, hpf: 34.0, hpfEnabled: true,
    manualTune: true
  },
  // BFRD-01: projetado do registro canônico por scripts/build.js.
  bfrd01: BFRD01_PRESET
};

const CHARTS_INFO = [
  { id: 'G1',  key: 'G1_MaxPower',      title: '#1 Max Power (Watts RMS)',     unit: 'W',   kind: 'linear', nonNeg: true,  decimals: 0, min: 0,    max: 4000, color: '#ef4444' },
  { id: 'G2',  key: 'G2_VentSPL',       title: '#2 Vent SPL (dB-SPL)',         unit: 'dB',  kind: 'db',     nonNeg: false, decimals: 0, min: 80,   max: 150,  color: '#f97316' },
  { id: 'G3',  key: 'G3_FreeAirZ',      title: '#3 Free Air Impedance (Ohms)', unit: 'Ω',   kind: 'linear', nonNeg: true,  decimals: 1, min: 0,    max: 100,  color: '#dc2626' },
  { id: 'G4',  key: 'G4_NormAmp',       title: '#4 Normalized Amplitude (dB)', unit: 'dB',  kind: 'db',     nonNeg: false, decimals: 1, min: -18,  max: 12,   color: '#38bdf8' },
  { id: 'G5',  key: 'G5_SPLinCar',      title: '#5 SPL in Car (dB-SPL)',       unit: 'dB',  kind: 'db',     nonNeg: false, decimals: 0, min: 90,   max: 160,  color: '#e11d48' },
  { id: 'G6',  key: 'G6_SPLThermic',    title: '#6 SPL Thermic (dB)',          unit: 'dB',  kind: 'db',     nonNeg: false, decimals: 0, min: 80,   max: 150,  color: '#dc2626' },
  { id: 'G7',  key: 'G7_CabinGain',     title: '#7 Cabin Gain Acoplado (dB)',  unit: 'dB',  kind: 'db',     nonNeg: false, decimals: 0, min: -6,   max: 30,   color: '#fb923c' },
  { id: 'G8',  key: 'G8_ConeExcursion', title: '#8 Cone Excursion (mm)',       unit: 'mm',  kind: 'linear', nonNeg: true,  decimals: 1, min: 0,    max: 40,   color: '#a855f7' },
  { id: 'G9',  key: 'G9_PortAirVel',    title: '#9 Port Air Velocity (m/s)',   unit: 'm/s', kind: 'linear', nonNeg: true,  decimals: 1, min: 0,    max: 60,   color: '#f43f5e' },
  { id: 'G10', key: 'G10_ConeSPL',      title: '#10 Cone SPL (dB-SPL)',        unit: 'dB',  kind: 'db',     nonNeg: false, decimals: 0, min: 80,   max: 150,  color: '#dc2626' },
  { id: 'G11', key: 'G11_InBoxZ',       title: '#11 In Box Impedance (Ohms)',  unit: 'Ω',   kind: 'linear', nonNeg: true,  decimals: 1, min: 0,    max: 60,   color: '#dc2626' },
  { id: 'G12', key: 'G12_Phase',        title: '#12 Fase Acústica (Graus)',    unit: '°',   kind: 'phase',  nonNeg: false, decimals: 0, min: -180, max: 180,  color: '#ea580c' },
  { id: 'G13', key: 'G13_GroupDelay',   title: '#13 Group Delay (ms)',         unit: 'ms',  kind: 'linear', nonNeg: false, decimals: 1, min: 0,    max: 40,   color: '#14b8a6' }
];

// ============================================================================
// ANALYSIS ENGINE — REGISTRO ESTÁVEL, PERFIS DE AMBIENTE E RESTRIÇÕES FÍSICAS
// Camada pura de organização/interpretação. NÃO altera o Physics Core:
// nenhuma fórmula, nenhuma série de `currentCurves` e nenhum input do projeto
// são modificados ao alternar Architectural <-> Automotive.
// ============================================================================
const CHART_REGISTRY = (() => {
  const chartMeta = {
    G1:  { label: 'Max Power',            availability: 'calculated', constraint: 'power', referenceKind: 'absolute_power' },
    G2:  { label: 'Vent SPL',             availability: 'calculated', unit: 'dB-SPL', referenceKind: 'spl_peak_or_rms' },
    G3:  { label: 'Free Air Impedance',   availability: 'calculated', referenceKind: 'magnitude_ohm' },
    G4:  { label: 'Normalized Amplitude', availability: 'calculated', referenceKind: 'relative_normalized' },
    G5:  { label: 'SPL in Car',           availability: 'modeled', constraint: 'cabin', unit: 'dB-SPL', referenceKind: 'spl_cabin_modeled',
           modelNote: 'T_cabin 1D heurístico (F100 = c / L_carro, shelf de pressurização) — não é geometria 3D; use perfil medido importado quando disponível' },
    G6:  { label: 'SPL Thermic',          availability: 'calculated', constraint: 'thermal', unit: 'dB-SPL', referenceKind: 'spl_thermal_and_mech',
           modelNote: 'ΔT da bobina informado manualmente — não é previsão térmica' },
    G7:  { label: 'Cabin Gain Acoplado',  availability: 'modeled', constraint: 'cabin', referenceKind: 'relative_coupled_cabin',
           modelNote: 'G4 + T_cabin heurístico — resposta acoplada à cabine (não é o ganho de cabine isolado)' },
    G8:  { label: 'Cone Excursion',       availability: 'calculated', constraint: 'excursion', referenceKind: 'peak_mm' },
    G9:  { label: 'Port Air Velocity',    availability: 'calculated', constraint: 'portVelocity', referenceKind: 'peak_ms' },
    G10: { label: 'Cone SPL',             availability: 'calculated', unit: 'dB-SPL', referenceKind: 'spl_peak_or_rms' },
    G11: { label: 'In Box Impedance',     availability: 'calculated', referenceKind: 'magnitude_ohm' },
    G12: { label: 'Acoustic Phase',       availability: 'calculated', referenceKind: 'phase_deg_wrapped' },
    G13: { label: 'Group Delay',          availability: 'calculated', constraint: 'groupDelay', referenceKind: 'group_delay_ms' }
  };
  const reg = {};
  CHARTS_INFO.forEach(c => {
    reg[c.id] = Object.assign({}, c, chartMeta[c.id] || { label: c.title, availability: 'calculated' });
  });
  // Modelo físico de sala (Waterhouse Boundary Loading + Modos Axiais/Tangenciais L×W×H + RT60)
  reg.SLOT_ROOM_GAIN = {
    id: 'SLOT_ROOM_GAIN', key: 'G14_RoomGain', label: 'Room Gain', unit: 'dB',
    title: 'Room Gain (dB)', kind: 'db', nonNeg: false, decimals: 1, min: -6, max: 18, color: '#38a3d1',
    availability: 'modeled',
    modelNote: 'Boundary Loading (Waterhouse) + Modos Axiais/Tangenciais (L×W×H, RT60)'
  };
  reg.SLOT_SPL_ROOM = {
    id: 'SLOT_SPL_ROOM', key: 'G15_SPLinRoom', label: 'SPL in Room', unit: 'dB-SPL',
    title: 'SPL in Room (dB-SPL)', kind: 'db', nonNeg: false, decimals: 0, min: 80, max: 150, color: '#e11d48',
    availability: 'modeled',
    modelNote: 'G6 SPL Thermic + G14 Room Gain (L×W×H, Posição e RT60)'
  };
  return reg;
})();

const ENV_PROFILES = {
  architectural: {
    id: 'architectural',
    label: 'Sala / Estúdio',
    description: 'Ambientes residenciais e profissionais: resposta acústica e qualidade sonora.',
    order: ['G4', 'G6', 'G1', 'G8', 'G9', 'G11', 'G13', 'SLOT_SPL_ROOM', 'G10', 'G2', 'SLOT_ROOM_GAIN', 'G3']
  },
  automotive: {
    id: 'automotive',
    label: 'Automotivo',
    description: 'Aplicação automotiva: pressão sonora e capacidade operacional.',
    order: ['G4', 'G6', 'G1', 'G8', 'G9', 'G11', 'G13', 'G5', 'G10', 'G2', 'G7', 'G3']
  }
};

/**
 * Formata o título visual do card/seletor seguindo a numeração 1..13 do perfil ativo,
 * mantendo o prefixo original (#1..#13) em CHARTS_INFO apenas como controle interno.
 */
function formatChartDisplayTitle(entry, posIndex) {
  if (!entry) return '';
  const cleanTitle = String(entry.title || entry.label || entry.id).replace(/^#\d+\s+/, '');
  return (typeof posIndex === 'number' && posIndex >= 0) ? `#${posIndex + 1} ${cleanTitle}` : cleanTitle;
}

const ANALYSIS_THRESHOLDS = {
  portVelocityWarnRatio: +(5 / 7).toFixed(4),
  excursionWarnRatio: 0.90,
  powerWarnRatio: 0.95,
  groupDelayWarnMs: 20,
  thermalWarnDb: -1.0
};

const SEVERITY_RANK = { info: 1, warn: 2, critical: 3 };

function getAnalysisEnv() {
  return ENV_PROFILES[analysisEnv] ? analysisEnv : 'automotive';
}

function getAnalysisProfile(env) {
  return ENV_PROFILES[env] || ENV_PROFILES.automotive;
}

/** Varre uma série dentro da banda visível e devolve o extremo (max/min) e a frequência. */
function scanSeriesInBand(freqs, values, fLo, fHi, mode) {
  const res = { value: null, freq: null };
  if (!Array.isArray(freqs) || !Array.isArray(values)) return res;
  for (let i = 0; i < freqs.length; i++) {
    const f = freqs[i];
    if (f < fLo || f > fHi) continue;
    const v = values[i];
    if (!Number.isFinite(v)) continue;
    if (res.value === null || (mode === 'min' ? v < res.value : v > res.value)) {
      res.value = v;
      res.freq = f;
    }
  }
  return res;
}

/**
 * Avalia as restrições de engenharia obrigatórias (§4 da spec) sobre as séries
 * JÁ CALCULADAS. Função pura: não recalcula física, não escreve no DOM.
 * @returns {Array<{id,code,severity,badge,message,value,limit,freq}>}
 */
function evaluatePhysicalConstraints(curves, fMin, fMax) {
  const out = [];
  if (!curves || !Array.isArray(curves.frequencies) || !curves.frequencies.length) return out;
  const m = curves.meta || {};
  const fLo = Math.max(1, Number.isFinite(fMin) ? fMin : 5);
  const fHi = Number.isFinite(fMax) ? Math.max(fLo, fMax) : 1000;
  const tuneRef = (Number.isFinite(m.Fb) && m.Fb > 0) ? m.Fb
    : ((Number.isFinite(m.fc) && m.fc > 0) ? m.fc : fLo);
  const fUsefulLo = Math.min(fHi, Math.max(fLo, tuneRef));
  const T = ANALYSIS_THRESHOLDS;

  // 1. Cone Excursion vs Xmax (limite mecânico absoluto)
  const xmax = (Number.isFinite(m.Xmax) && m.Xmax > 0) ? m.Xmax : null;
  const exc = scanSeriesInBand(curves.frequencies, curves.G8_ConeExcursion, fLo, fHi, 'max');
  if (xmax && exc.value !== null) {
    const ratio = exc.value / xmax;
    if (ratio >= 1.0) {
      const isVentedBox = (m.boxType === 'bass-reflex' || m.boxType === 'bp4' || m.boxType === 'bp6' || m.boxType === 'planar');
      const noHpfRisk = isVentedBox && !(Number.isFinite(m.hpfHz) && m.hpfHz > 0);
      out.push({
        id: 'G8',
        code: 'EXCURSION_OVER_XMAX',
        subCode: noHpfRisk ? 'ELE_NO_HPF_XMAX_RISK' : null,
        severity: 'critical',
        noHpfProtection: noHpfRisk,
        badge: noHpfRisk ? `Xmax ${(ratio * 100).toFixed(0)}% (sem HPF)` : `Xmax ${(ratio * 100).toFixed(0)}%`,
        value: exc.value, limit: xmax, freq: exc.freq,
        message: noHpfRisk
          ? `Caixa ventilada sem HPF ativo com excursão ${exc.value.toFixed(1)} mm > Xmax (${xmax.toFixed(1)} mm) em ${exc.freq.toFixed(0)} Hz — ative o HPF.`
          : `Excursão de ${exc.value.toFixed(1)} mm em ${exc.freq.toFixed(0)} Hz excede o Xmax de ${xmax.toFixed(1)} mm.`
      });
    } else if (ratio >= T.excursionWarnRatio) {
      out.push({
        id: 'G8', code: 'EXCURSION_NEAR_XMAX', severity: 'warn',
        badge: `Xmax ${(ratio * 100).toFixed(0)}%`, value: exc.value, limit: xmax, freq: exc.freq,
        message: `Excursão de ${exc.value.toFixed(1)} mm em ${exc.freq.toFixed(0)} Hz está em ${(ratio * 100).toFixed(0)}% do Xmax (${xmax.toFixed(1)} mm).`
      });
    }
  }

  // 2. Port Air Velocity vs limite laminar (5% Mach amarelo / 7% Mach vermelho)
  const velLimit = (Number.isFinite(m.velLimit) && m.velLimit > 0) ? m.velLimit : null;
  const vel = scanSeriesInBand(curves.frequencies, curves.G9_PortAirVel, fLo, fHi, 'max');
  if (velLimit && vel.value !== null && vel.value > 0.01) {
    const velWarn = (Number.isFinite(m.velWarn) && m.velWarn > 0) ? m.velWarn : (velLimit * T.portVelocityWarnRatio);
    if (vel.value > velLimit) {
      out.push({
        id: 'G9', code: 'PORT_VELOCITY_OVER_LIMIT', severity: 'critical',
        badge: `${vel.value.toFixed(1)} m/s`, value: vel.value, limit: velLimit, freq: vel.freq,
        message: `Velocidade do ar de ${vel.value.toFixed(1)} m/s em ${vel.freq.toFixed(0)} Hz excede 7% Mach (${velLimit.toFixed(1)} m/s — turbulência/chuffing).`
      });
    } else if (vel.value > velWarn) {
      out.push({
        id: 'G9', code: 'PORT_VELOCITY_NEAR_LIMIT', severity: 'warn',
        badge: `${vel.value.toFixed(1)} m/s`, value: vel.value, limit: velLimit, freq: vel.freq,
        message: `Velocidade do ar de ${vel.value.toFixed(1)} m/s em ${vel.freq.toFixed(0)} Hz está na faixa 5–7% Mach (${velWarn.toFixed(1)}–${velLimit.toFixed(1)} m/s, aceitável sem HPF).`
      });
    }
  }

  // 3. Max Power limitada mecanicamente na banda útil (acima da sintonia)
  const pe = (Number.isFinite(m.Pe) && m.Pe > 0) ? m.Pe : null;
  const pw = scanSeriesInBand(curves.frequencies, curves.G1_MaxPower, fUsefulLo, fHi, 'min');
  if (pe && pw.value !== null && pw.value < pe * T.powerWarnRatio) {
    out.push({
      id: 'G1', code: 'POWER_MECH_LIMITED', severity: 'warn',
      badge: `${pw.value.toFixed(0)} W`, value: pw.value, limit: pe, freq: pw.freq,
      message: `Potência admissível cai a ${pw.value.toFixed(0)} W em ${pw.freq.toFixed(0)} Hz (limite mecânico por excursão, Pe = ${pe.toFixed(0)} W).`
    });
  }

  // 4. Compressão térmica ativa
  if (Number.isFinite(m.deltaT) && m.deltaT > 0) {
    const comp = Number.isFinite(m.powerCompDb) ? m.powerCompDb : 0;
    if (comp <= T.thermalWarnDb) {
      out.push({
        id: 'G6', code: 'THERMAL_COMPRESSION', severity: 'warn',
        badge: `${comp.toFixed(1)} dB`, value: comp, limit: T.thermalWarnDb, freq: null,
        message: `Compressão térmica de ${comp.toFixed(1)} dB com ΔT = +${m.deltaT} °C (informado) — o SPL térmico já está atenuado.`
      });
    } else {
      out.push({
        id: 'G6', code: 'THERMAL_ACTIVE', severity: 'info',
        badge: `+${m.deltaT} °C`, value: comp, limit: null, freq: null,
        message: `ΔT = +${m.deltaT} °C (informado) aplicado ao Re/Qes — compressão de ${comp.toFixed(2)} dB (abaixo do limiar de alerta).`
      });
    }
  }

  // 5. Group Delay na banda útil
  const gd = scanSeriesInBand(curves.frequencies, curves.G13_GroupDelay, fUsefulLo, fHi, 'max');
  if (gd.value !== null && gd.value > T.groupDelayWarnMs) {
    out.push({
      id: 'G13', code: 'GROUP_DELAY_HIGH', severity: 'warn',
      badge: `${gd.value.toFixed(0)} ms`, value: gd.value, limit: T.groupDelayWarnMs, freq: gd.freq,
      message: `Atraso de grupo de ${gd.value.toFixed(1)} ms em ${gd.freq.toFixed(0)} Hz acima do limiar audível de ${T.groupDelayWarnMs} ms.`
    });
  }

  // 6. Validação DSP P0 (ELE-01: HPF >= LPF | ELE-02: fc <= 0 ou >= 20 kHz)
  if (Array.isArray(m.dspIssues) && m.dspIssues.length) {
    m.dspIssues.forEach(di => out.push(di));
  }

  // 7. Asserção pós-varredura de passividade elétrica (FIS-07: |Z(f)| >= Re(T))
  if (m.passivityOk === false) {
    out.push({
      id: 'G11', code: 'FIS_PASSIVITY_VIOLATION', severity: 'critical',
      badge: '|Z| < Re', value: m.minZMag, limit: m.Re, freq: null,
      message: `Violação de passividade: impedância mínima |Z| (${Number.isFinite(m.minZMag) ? m.minZMag.toFixed(2) : 'NaN'} Ω) abaixo de Re(T) (${Number.isFinite(m.Re) ? m.Re.toFixed(2) : '—'} Ω).`
    });
  }

  // 8. Estresse SOA no amplificador (ELE-05: EPDR < 0.5*Znom ou < 1.0 Ω; usa conjunto quando associado)
  const hasAssocEpdr = Number.isFinite(m.assocZScale) && Math.abs(m.assocZScale - 1.0) > 1e-4 && Number.isFinite(m.assocEpdrMin) && m.assocEpdrMin > 0;
  const epdrCheckVal = hasAssocEpdr ? m.assocEpdrMin : m.minEpdrVal;
  const zNomRefSoa = hasAssocEpdr ? (Number.isFinite(m.assocZTotal) && m.assocZTotal > 0 ? m.assocZTotal : (m.zNom || 4) * m.assocZScale) : m.zNom;
  if (Number.isFinite(epdrCheckVal) && epdrCheckVal > 0 && epdrCheckVal < 1e8) {
    const epdrLimit = Math.max(1.0, (Number.isFinite(zNomRefSoa) && zNomRefSoa > 0) ? 0.5 * zNomRefSoa : 1.0);
    if (epdrCheckVal < epdrLimit) {
      const assocSuffix = hasAssocEpdr && m.assocLabel ? ` (${m.assocLabel})` : '';
      out.push({
        id: 'G11', code: 'ELE_EPDR_SOA_STRESS', severity: 'warn',
        badge: `EPDR ${epdrCheckVal.toFixed(2)}Ω`, value: epdrCheckVal, limit: epdrLimit,
        freq: Number.isFinite(m.minEpdrFreq) ? m.minEpdrFreq : null,
        message: `Estresse SOA no amplificador${assocSuffix}: EPDR mínimo de ${epdrCheckVal.toFixed(2)} Ω abaixo do limiar de referência (${epdrLimit.toFixed(2)} Ω = 0,5·Z_nom). Confirme o SOA no datasheet do amplificador.`
      });
    }
  }

  // 9. Ressonância longitudinal de tubo de órgão baixa (CAD-07: fPipe1 < 400 Hz)
  const isVentedPipe = (m.boxType === 'bass-reflex' || m.boxType === 'bp4' || m.boxType === 'bp6');
  if (isVentedPipe && Number.isFinite(m.fPipe1) && m.fPipe1 > 0 && m.fPipe1 < 400) {
    out.push({
      id: 'G9', code: 'PORT_ORGAN_PIPE_RESONANCE', severity: 'warn',
      badge: `f₁ ${m.fPipe1.toFixed(0)}Hz`, value: m.fPipe1, limit: 400, freq: m.fPipe1,
      message: `Ressonância longitudinal de tubo de órgão baixa: f₁ = ${m.fPipe1.toFixed(0)} Hz (< 400 Hz) pode colorir a banda útil.`
    });
  }

  // 10. Razão de aspecto excessiva no duto régua (CAD-07: slot AR > 8:1)
  if (Number.isFinite(m.slotAR) && m.slotAR > 8.0) {
    out.push({
      id: 'G9', code: 'PORT_SLOT_AR_HIGH', severity: 'warn',
      badge: `AR ${m.slotAR.toFixed(1)}:1`, value: m.slotAR, limit: 8.0, freq: null,
      message: `Razão de aspecto excessiva no duto régua: ${m.slotAR.toFixed(1)}:1 (> 8:1) aumenta perdas viscosas e turbulência.`
    });
  }

  // 11. Indicador heurístico de Strouhal no duto (Número de Strouhal St < 1.0).
  // St < 1.0 NÃO é limite universal de ruído; sinaliza investigação heurística.
  // A formação real de vórtices depende do raio de curvatura da extremidade (R_curv,
  // Roozen et al., R-17): boca reta (R_curv ≈ 0) favorece vórtices; flareada (R_curv > 0) os atenua.
  if ((isVentedPipe || m.boxType === 'planar') && Number.isFinite(m.minStrouhal) && m.minStrouhal < 1.0) {
    const stF = Number.isFinite(m.minStrouhalFreq) ? m.minStrouhalFreq : null;
    const rCurvMm = (Number.isFinite(m.rCurvM) ? m.rCurvM * 1000.0 : 0).toFixed(1);
    const pt = m.portType || 'round';
    out.push({
      id: 'G9', code: 'PORT_STROUHAL_VORTEX', severity: 'warn',
      badge: `St ${m.minStrouhal.toFixed(2)}`, value: m.minStrouhal, limit: 1.0, freq: stF,
      message: `Indicador heurístico de Strouhal no duto (St = ${m.minStrouhal.toFixed(2)} < 1.0${stF ? ` em ${stF.toFixed(0)} Hz` : ''}): deslocamento acústico excede o raio efetivo. Não é fronteira física — risco de vórtice depende de R_curv da boca (${pt}, R_curv ≈ ${rCurvMm} mm). Avaliar medição de ruído de porta (R-17).`
    });
  }
  if (m.boxType === 'bp6' && Number.isFinite(m.minStrouhalVr) && m.minStrouhalVr < 1.0) {
    const stVrF = Number.isFinite(m.minStrouhalVrFreq) ? m.minStrouhalVrFreq : null;
    const rCurvVrMm = (Number.isFinite(m.rCurvVrM) ? m.rCurvVrM * 1000.0 : 0).toFixed(1);
    const ptVr = m.portTypeVr || 'round';
    out.push({
      id: 'G9', code: 'PORT_STROUHAL_VORTEX', severity: 'warn',
      badge: `St VR ${m.minStrouhalVr.toFixed(2)}`, value: m.minStrouhalVr, limit: 1.0, freq: stVrF,
      message: `Indicador heurístico de Strouhal no duto VR (St = ${m.minStrouhalVr.toFixed(2)} < 1.0${stVrF ? ` em ${stVrF.toFixed(0)} Hz` : ''}): não é fronteira física — risco de vórtice depende de R_curv da boca traseira (${ptVr}, R_curv ≈ ${rCurvVrMm} mm). Avaliar medição (R-17).`
    });
  }

  // 12. Referência perceptual de Claus Futtrup (atraso de grupo dependente da frequência)
  if (gd.value !== null && gd.freq && typeof evalFuttrupGroupDelayLimitMs === 'function') {
    const futLim = evalFuttrupGroupDelayLimitMs(gd.freq);
    if (futLim !== null && gd.value > futLim && gd.value <= T.groupDelayWarnMs) {
      const cyc = (gd.value / 1000.0) * gd.freq;
      out.push({
        id: 'G13', code: 'GROUP_DELAY_FUTTRUP', severity: 'info',
        badge: `${cyc.toFixed(2)} cic`, value: gd.value, limit: futLim, freq: gd.freq,
        message: `Atraso de grupo de ${gd.value.toFixed(1)} ms (${cyc.toFixed(2)} ciclos) em ${gd.freq.toFixed(0)} Hz ultrapassa a curva perceptual de Futtrup (${futLim.toFixed(1)} ms).`
      });
    }
  }

  return out;
}

/** Aplica os badges de restrição nos cabeçalhos dos cards (pior severidade por gráfico). */
function updateChartConstraintBadges(constraints) {
  const worst = {};
  (constraints || []).forEach(item => {
    const cur = worst[item.id];
    if (!cur || (SEVERITY_RANK[item.severity] || 0) > (SEVERITY_RANK[cur.severity] || 0)) worst[item.id] = item;
  });
  CHARTS_INFO.forEach(cfg => {
    const el = document.getElementById('badge_' + cfg.id);
    if (!el) return;
    const hit = worst[cfg.id];
    if (!hit) {
      el.style.display = 'none';
      el.textContent = '';
      el.className = 'chart-alert';
      el.setAttribute('title', '');
      return;
    }
    const icon = hit.severity === 'critical' ? '✕' : (hit.severity === 'warn' ? '⚠' : 'i');
    el.style.display = 'inline-flex';
    el.className = 'chart-alert chart-alert-' + hit.severity;
    el.textContent = icon + ' ' + hit.badge;
    el.setAttribute('title', hit.message);
  });
}

/** Monta a grade de gráficos na ordem do perfil ativo (por ID estável, nunca por índice). */
function buildChartGridForEnv() {
  const grid = document.getElementById('tabGrid');
  if (!grid) return;
  const profile = getAnalysisProfile(getAnalysisEnv());
  const isCompact = (chartOpts.gridMode !== 'all');
  grid.classList.toggle('charts-grid-compact', isCompact);
  grid.innerHTML = '';
  profile.order.forEach((slotId, posIndex) => {
    const entry = CHART_REGISTRY[slotId];
    if (!entry) return;
    const displayTitle = formatChartDisplayTitle(entry, posIndex);
    const isSec = posIndex >= 6;
    const box = document.createElement('div');
    if (entry.availability === 'unimplemented') {
      box.className = 'chart-box chart-box-placeholder' + (isSec ? ' chart-box--secondary' : '');
      box.setAttribute('data-chart-id', entry.id);
      box.setAttribute('data-chart-pos', String(posIndex + 1));
      box.innerHTML = `
        <div class="chart-header">
          <span class="chart-title">${displayTitle}</span>
          <span class="chart-alert chart-alert-info">N/D</span>
        </div>
        <div class="chart-placeholder-body">
          <b>${entry.placeholder}</b>
          <small>${entry.placeholderDetail}</small>
        </div>
      `;
      grid.appendChild(box);
      return;
    }
    box.className = 'chart-box' + (isSec ? ' chart-box--secondary' : '');
    box.setAttribute('data-chart-id', entry.id);
    box.setAttribute('data-chart-pos', String(posIndex + 1));
    box.innerHTML = `
      <div class="chart-header" style="cursor:pointer;" title="Clique para abrir em tela expandida" onclick="openExpandedChart('${entry.id}')">
        <span class="chart-title">${displayTitle}</span>
        <span style="display:flex; align-items:center; gap:5px;">
          <span class="chart-alert" id="badge_${entry.id}" style="display:none;"></span>
          ${entry.id === 'G4' ? '<button type="button" id="btnTogglePhase_G4" class="chart-phase-btn" aria-pressed="false" title="Mostrar curva de fase acústica (±180°)" onclick="toggleAmpPhase(event)">Fase</button>' : ''}
          <button type="button" class="chart-expand-btn" aria-label="Expandir ${displayTitle}">⤢</button>
        </span>
      </div>
      <canvas id="cv_${entry.id}" class="chart-canvas" role="img" aria-label="Gráfico ${escapeHtmlStr(displayTitle)}" ondblclick="openExpandedChart('${entry.id}')"></canvas>
      <div class="chart-info" id="info_${entry.id}"><span>Pico: --</span><span>Passe o cursor</span></div>
    `;
    grid.appendChild(box);
  });
  syncExpandedSelectForEnv();
  syncAmpPhaseButtons();
}

/** Reordena o seletor do modo Expandido pelo perfil ativo (séries calculadas). */
function syncExpandedSelectForEnv() {
  const sel = document.getElementById('expandedSelect');
  if (!sel) return;
  const prev = sel.value;
  const profile = getAnalysisProfile(getAnalysisEnv());
  const ordered = profile.order.filter(id => CHART_REGISTRY[id] && CHART_REGISTRY[id].availability !== 'unimplemented');
  // Séries calculadas fora do perfil continuam acessíveis na análise individual
  CHARTS_INFO.forEach(c => { if (ordered.indexOf(c.id) === -1) ordered.push(c.id); });
  sel.innerHTML = '';
  ordered.forEach(id => {
    const opt = document.createElement('option');
    opt.value = id;
    const posIndex = profile.order.indexOf(id);
    opt.textContent = formatChartDisplayTitle(CHART_REGISTRY[id], posIndex >= 0 ? posIndex : null);
    sel.appendChild(opt);
  });
  sel.value = ordered.indexOf(prev) !== -1 ? prev : (ordered.indexOf('G4') !== -1 ? 'G4' : ordered[0]);
}

/**
 * Alterna o ambiente de análise. NUNCA chama recalculate(), NUNCA altera inputs
 * do projeto: apenas reordena a apresentação e reavalia os critérios.
 */
function setAnalysisEnvironment(env, opts = {}) {
  analysisEnv = ENV_PROFILES[env] ? env : 'automotive';
  if (typeof bumpProjectStateRev === 'function' && !opts.skipRender) bumpProjectStateRev('env');
  const isArch = (analysisEnv === 'architectural');
  document.querySelectorAll('[data-env-btn]').forEach(b => {
    b.classList.toggle('active', b.getAttribute('data-env-btn') === analysisEnv);
  });
  const rowCab = document.getElementById('rowCabinLen');
  const roomCtrls = document.getElementById('roomControls');
  if (rowCab) rowCab.style.display = isArch ? 'none' : '';
  if (roomCtrls) roomCtrls.style.display = isArch ? 'flex' : 'none';
  if (typeof updateEnvKpiCard === 'function') updateEnvKpiCard();
  if (typeof updateEnvInsightChip === 'function') updateEnvInsightChip();
  if (!opts.skipSave) saveUserPrefs();
  if (opts.skipRender) return analysisEnv;
  buildChartGridForEnv();
  if (currentCurves) {
    drawAllCharts();
    renderExpanded();
  }
  return analysisEnv;
}

let currentCurves = null;
let referenceSnapshot = null;
let isAutoTune = true;
let analysisEnv = BF_FACTORY_DEFAULTS.analysisEnv;
const chartOpts = { ...BF_FACTORY_DEFAULTS.chartOpts };

function syncAmpPhaseButtons() {
  const on = Boolean(chartOpts.showAmpPhase);
  const title = on ? 'Ocultar curva de fase acústica (±180°)' : 'Mostrar curva de fase acústica (±180°)';
  ['btnTogglePhase_G4', 'btnExpandedAmpPhase'].forEach(id => {
    const btn = document.getElementById(id);
    if (!btn) return;
    btn.classList.toggle('active', on);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.setAttribute('title', title);
  });
}

function toggleAmpPhase(ev) {
  if (ev && typeof ev.stopPropagation === 'function') ev.stopPropagation();
  chartOpts.showAmpPhase = !chartOpts.showAmpPhase;
  syncAmpPhaseButtons();
  saveUserPrefs();
  drawAllCharts();
  renderExpanded();
}

function syncPrefsModalUI() {
  const key = `${chartOpts.fMin}-${chartOpts.fMax}`;
  document.querySelectorAll('[data-freq-btn], [data-freq-btn-modal]').forEach(b => b.classList.remove('active'));
  document.querySelector(`[data-freq-btn="${key}"]`)?.classList.add('active');
  document.querySelector(`[data-freq-btn-modal="${key}"]`)?.classList.add('active');
  const map = { autoScaleY: 'btnAutoScaleY', showMarkers: 'btnShowMarkers', showLimits: 'btnShowLimits' };
  Object.entries(map).forEach(([k, id]) => {
    const btn = document.getElementById(id);
    if (btn) btn.classList.toggle('active', !!chartOpts[k]);
  });
  document.querySelectorAll('[data-env-btn]').forEach(b => {
    b.classList.toggle('active', b.getAttribute('data-env-btn') === analysisEnv);
  });
  const gm = (chartOpts.gridMode === 'all') ? 'all' : 'essential';
  document.querySelectorAll('[data-grid-mode]').forEach(b => {
    b.classList.toggle('active', b.getAttribute('data-grid-mode') === gm);
  });
  const gridEl = document.getElementById('tabGrid');
  if (gridEl) gridEl.classList.toggle('charts-grid-compact', gm !== 'all');
  const pThick = document.getElementById('prefMdfThick');
  const wlThick = document.getElementById('wlThickness');
  if (pThick && wlThick) pThick.value = wlThick.value;
  const pPrice = document.getElementById('prefSheetPrice');
  const wlPrice = document.getElementById('wlSheetPrice');
  if (pPrice && wlPrice) pPrice.value = wlPrice.value;
  const pMat = document.getElementById('pref3dMat');
  const wlMat = document.getElementById('wl3dMat');
  if (pMat && wlMat) pMat.value = wlMat.value;
  const pXray = document.getElementById('prefCamXray');
  if (pXray && typeof wlCamXray !== 'undefined') pXray.checked = !!wlCamXray;
  syncAmpPhaseButtons();
}

function syncPrefCadInput(targetId, val) {
  const el = document.getElementById(targetId);
  if (!el) return;
  el.value = String(val);
  if (targetId === 'wl3dMat' && typeof setWoodlock3dMaterial === 'function') {
    setWoodlock3dMaterial(val);
  } else if (typeof updateWoodlock === 'function') {
    updateWoodlock();
  }
  saveUserPrefs();
}

function syncPrefXray(checked) {
  if (typeof wlCamXray !== 'undefined' && Boolean(checked) !== Boolean(wlCamXray) && typeof toggleWoodlockXray === 'function') {
    toggleWoodlockXray();
  }
}

function setChartGridMode(mode, opts = {}) {
  chartOpts.gridMode = (mode === 'all') ? 'all' : 'essential';
  syncPrefsModalUI();
  if (!opts.skipSave) saveUserPrefs();
  if (!opts.skipRender && currentCurves) {
    drawAllCharts();
  }
  return chartOpts.gridMode;
}

function saveUserPrefs() {
  try {
    if (typeof localStorage === 'undefined') return;
    const thickEl = document.getElementById('wlThickness');
    const priceEl = document.getElementById('wlSheetPrice');
    const matEl = document.getElementById('wl3dMat');
    const payload = {
      analysisEnv,
      chartOpts: { ...chartOpts },
      wlThickness: thickEl ? (parseFloat(thickEl.value) || BF_FACTORY_DEFAULTS.cad.thickness) : BF_FACTORY_DEFAULTS.cad.thickness,
      wlSheetPrice: priceEl ? (parseFloat(priceEl.value) || BF_FACTORY_DEFAULTS.cad.sheetPrice) : BF_FACTORY_DEFAULTS.cad.sheetPrice,
      wl3dMaterial: matEl ? (matEl.value || BF_FACTORY_DEFAULTS.cad.material3d) : (typeof wl3dMaterial !== 'undefined' ? wl3dMaterial : BF_FACTORY_DEFAULTS.cad.material3d),
      wlCamXray: (typeof wlCamXray !== 'undefined') ? !!wlCamXray : BF_FACTORY_DEFAULTS.cad.camXray,
      xrayDefaultV2: true
    };
    localStorage.setItem(BF_PREFS_STORAGE_KEY, JSON.stringify(payload));
  } catch (e) { console.debug('[BassForge] saveUserPrefs:', e); }
}

function loadUserPrefs() {
  try {
    if (typeof localStorage === 'undefined') return false;
    const raw = localStorage.getItem(BF_PREFS_STORAGE_KEY);
    if (!raw) { syncPrefsModalUI(); return false; }
    const p = JSON.parse(raw);
    if (!p || typeof p !== 'object') return false;
    if (p.analysisEnv && ENV_PROFILES[p.analysisEnv]) {
      setAnalysisEnvironment(p.analysisEnv, { skipRender: true, skipSave: true });
    }
    if (p.chartOpts && typeof p.chartOpts === 'object') {
      const fMin = Number(p.chartOpts.fMin), fMax = Number(p.chartOpts.fMax);
      if (Number.isFinite(fMin) && Number.isFinite(fMax) && fMin > 0 && fMin < fMax) {
        chartOpts.fMin = fMin;
        chartOpts.fMax = fMax;
      }
      if (typeof p.chartOpts.autoScaleY === 'boolean') chartOpts.autoScaleY = p.chartOpts.autoScaleY;
      if (typeof p.chartOpts.showMarkers === 'boolean') chartOpts.showMarkers = p.chartOpts.showMarkers;
      if (typeof p.chartOpts.showLimits === 'boolean') chartOpts.showLimits = p.chartOpts.showLimits;
      if (typeof p.chartOpts.showAmpPhase === 'boolean') chartOpts.showAmpPhase = p.chartOpts.showAmpPhase;
      if (typeof p.chartOpts.expandedLogY === 'boolean') {
        chartOpts.expandedLogY = p.chartOpts.expandedLogY;
        if (typeof expandedLogY !== 'undefined') expandedLogY = p.chartOpts.expandedLogY;
      }
      if (p.chartOpts.gridMode === 'all' || p.chartOpts.gridMode === 'essential') {
        chartOpts.gridMode = p.chartOpts.gridMode;
      }
    }
    const thickEl = document.getElementById('wlThickness');
    if (thickEl && [15, 18, 20, 22, 25].includes(Number(p.wlThickness))) thickEl.value = String(p.wlThickness);
    const priceEl = document.getElementById('wlSheetPrice');
    if (priceEl && Number.isFinite(Number(p.wlSheetPrice)) && Number(p.wlSheetPrice) > 0) priceEl.value = String(p.wlSheetPrice);
    const matEl = document.getElementById('wl3dMat');
    if (matEl && typeof p.wl3dMaterial === 'string' && ['mdf', 'pu'].includes(p.wl3dMaterial)) {
      matEl.value = p.wl3dMaterial;
      if (typeof wl3dMaterial !== 'undefined') wl3dMaterial = p.wl3dMaterial;
    }
    if (typeof wlCamXray !== 'undefined') {
      wlCamXray = (p.xrayDefaultV2 === true && typeof p.wlCamXray === 'boolean') ? p.wlCamXray : BF_FACTORY_DEFAULTS.cad.camXray;
      const bXray = document.getElementById('btnWlXray');
      if (bXray) bXray.classList.toggle('active', wlCamXray);
    }
    syncPrefsModalUI();
    return true;
  } catch (e) { console.debug('[BassForge] loadUserPrefs:', e); return false; }
}

function resetUserPrefsToFactory() {
  try {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(BF_PREFS_STORAGE_KEY);
  } catch (e) { console.debug('[BassForge] resetUserPrefsToFactory:', e); }
  Object.assign(chartOpts, BF_FACTORY_DEFAULTS.chartOpts);
  if (typeof expandedLogY !== 'undefined') expandedLogY = Boolean(BF_FACTORY_DEFAULTS.chartOpts.expandedLogY);
  setAnalysisEnvironment(BF_FACTORY_DEFAULTS.analysisEnv, { skipRender: true, skipSave: true });
  const thickEl = document.getElementById('wlThickness');
  if (thickEl) thickEl.value = String(BF_FACTORY_DEFAULTS.cad.thickness);
  const priceEl = document.getElementById('wlSheetPrice');
  if (priceEl) priceEl.value = String(BF_FACTORY_DEFAULTS.cad.sheetPrice);
  const matEl = document.getElementById('wl3dMat');
  if (matEl) matEl.value = BF_FACTORY_DEFAULTS.cad.material3d;
  if (typeof wl3dMaterial !== 'undefined') wl3dMaterial = BF_FACTORY_DEFAULTS.cad.material3d;
  if (typeof wlCamXray !== 'undefined') {
    wlCamXray = BF_FACTORY_DEFAULTS.cad.camXray;
    const bXray = document.getElementById('btnWlXray');
    if (bXray) bXray.classList.toggle('active', wlCamXray);
  }
  syncPrefsModalUI();
  buildChartGridForEnv();
  if (currentCurves) { drawAllCharts(); renderExpanded(); }
  if (typeof updateWoodlock === 'function') updateWoodlock();
}

function captureSnapshotA() {
  if (!currentCurves) return;
  const m = currentCurves.meta || {};
  const sel = document.getElementById('driverPreset');
  const dName = sel && sel.selectedIndex >= 0 ? sel.options[sel.selectedIndex].text.split('(')[0].trim() : 'Ref';
  const tuneTxt = m.boxType === 'bp6'
    ? `BP6 ${(m.Vb || 0).toFixed(0)}L @ ${(m.Fb || 0).toFixed(1)}Hz`
    : (m.boxType === 'bp4'
        ? `BP4 ${(m.Vb || 0).toFixed(0)}L @ ${(m.Fb || 0).toFixed(1)}Hz`
        : (m.boxType === 'planar'
            ? `Planar ${(m.Vb || 0).toFixed(0)}L @ ${(m.Fb || 0).toFixed(1)}Hz`
            : (m.boxType === 'free-air'
                ? `Free-Air Fs=${(m.Fs || 0).toFixed(1)}Hz`
                : (m.boxType === 'bass-reflex'
                    ? `${(m.Vb || 0).toFixed(0)}L @ ${(m.Fb || 0).toFixed(1)}Hz`
                    : `Selada ${(m.Vb || 0).toFixed(0)}L`))));
  const extra = (m.nDrivers > 1 ? ` ${m.nDrivers}x` : '') + (m.deltaT > 0 ? ` +${m.deltaT}°C` : '');
  const cloned = {};
  Object.values(CHART_REGISTRY).forEach(c => { if (c && c.key && currentCurves[c.key]) cloned[c.key] = Array.from(currentCurves[c.key]); });
  if (Array.isArray(currentCurves.G6_SPLMaxReal)) cloned.G6_SPLMaxReal = Array.from(currentCurves.G6_SPLMaxReal);
  referenceSnapshot = {
    label: `Ref A: ${dName.slice(0, 18)} (${tuneTxt}${extra})`,
    shortLabel: 'Ref A',
    frequencies: Array.from(currentCurves.frequencies || []),
    curves: cloned,
    meta: {
      ...m,
      sourceId: m.driverKey || (typeof activeDriverMeta !== 'undefined' && activeDriverMeta ? activeDriverMeta.driverKey : 'manual'),
      dataRevision: (m.projectStateRev && Number.isFinite(m.projectStateRev.simRefRev)) ? m.projectStateRev.simRefRev : 0,
      radiationModel: m.radiationModel || (m.boxType === 'free-air' ? '2pi_infinite_baffle' : '2pi_ground_plane'),
      ambientTempC: Number.isFinite(Number(m.tempC)) ? Number(m.tempC) : 20.0,
      coilDeltaT_C: Number.isFinite(Number(m.deltaT)) ? Number(m.deltaT) : 0,
      analysisEnv: getAnalysisEnv(),
      dspApplied: m.dspApplied || { filters: [] }
    }
  };
  const btnClr = document.getElementById('btnClearA');
  const badge = document.getElementById('snapshotABadge');
  const btnFrz = document.getElementById('btnFreezeA');
  const tbFrz = document.getElementById('tbFreezeA');
  if (btnClr) btnClr.style.display = 'inline-flex';
  if (btnFrz) btnFrz.classList.add('active');
  if (tbFrz) tbFrz.classList.add('active');
  if (badge) { badge.style.display = 'inline'; badge.textContent = referenceSnapshot.label; }
  const sbAB = document.getElementById('sbAB');
  if (sbAB) { sbAB.style.display = 'inline-flex'; sbAB.textContent = 'A/B Ativo'; }
  drawAllCharts();
  renderExpanded();
}

function clearSnapshotA() {
  referenceSnapshot = null;
  const btnClr = document.getElementById('btnClearA');
  const badge = document.getElementById('snapshotABadge');
  const btnFrz = document.getElementById('btnFreezeA');
  const tbFrz = document.getElementById('tbFreezeA');
  if (btnClr) btnClr.style.display = 'none';
  if (btnFrz) btnFrz.classList.remove('active');
  if (tbFrz) tbFrz.classList.remove('active');
  if (badge) { badge.style.display = 'none'; badge.textContent = ''; }
  const sbAB = document.getElementById('sbAB');
  if (sbAB) sbAB.style.display = 'none';
  drawAllCharts();
  renderExpanded();
}

function buildExportSidecarManifest(format, meta) {
  const m = meta || (typeof currentCurves !== 'undefined' && currentCurves && currentCurves.meta) || {};
  const fmt = String(format || '').toLowerCase().replace(/^\./, '');
  const isFrd = fmt === 'frd';
  const isZma = fmt === 'zma';
  if (!isFrd && !isZma) {
    return { valid: false, code: 'INVALID_EXPORT_FORMAT', format: fmt };
  }
  const dsp = (m.dspApplied && Array.isArray(m.dspApplied.filters)) ? m.dspApplied.filters : [];
  return {
    valid: true,
    schemaVersion: '1.0',
    format: fmt,
    seriesUnit: isZma ? 'Ω' : 'dB-SPL',
    phaseUnit: 'deg',
    referenceKind: isZma ? 'magnitude_ohm' : (m.referencePowerMode || 'thevenin_re_1w'),
    sourceId: m.driverKey || 'manual',
    driverKey: m.driverKey || null,
    driverProvenanceClass: m.driverProvenanceClass || 'DRV-A',
    boxType: m.boxType || null,
    radiationModel: m.radiationModel || (m.boxType === 'free-air' ? '2pi_infinite_baffle' : '2pi_ground_plane'),
    radiationSpace: m.radiationSpace || '2pi_ground_plane',
    ambientTempC: Number.isFinite(Number(m.tempC)) ? Number(m.tempC) : 20.0,
    coilDeltaT_C: Number.isFinite(Number(m.deltaT)) ? Number(m.deltaT) : 0,
    analysisEnv: (typeof getAnalysisEnv === 'function') ? getAnalysisEnv() : 'automotive',
    dspApplied: { filters: dsp.map(f => ({ ...f })) },
    projectStateRev: m.projectStateRev ? { ...m.projectStateRev } : null,
    exportedAt: new Date().toISOString()
  };
}

let _lastSimNumDrivers = 1;
function onSimNumDriversChange() {
  const n = Math.max(1, parseInt(document.getElementById('simNumDrivers')?.value) || 1);
  const prevN = Math.max(1, _lastSimNumDrivers || 1);
  _lastSimNumDrivers = n;
  const elSpk = document.getElementById('elNumSpk');
  if (elSpk && parseInt(elSpk.value) !== n) elSpk.value = n;
  updateFbLockButtonUI();
  if (isAutoTune && typeof runAutoDesignForCurrentState === 'function') {
    runAutoDesignForCurrentState('drivers', { enableHpfIfNeeded: false });
    return;
  }
  if (n !== prevN) {
    const ratio = n / prevN;
    const vbEl = document.getElementById('vbInput');
    if (vbEl) {
      const curVb = parseFloat(vbEl.value);
      if (Number.isFinite(curVb) && curVb > 0) {
        const nextVb = +(curVb * ratio).toFixed(1);
        vbEl.value = String(nextVb);
        if (typeof syncSliderRange === 'function') syncSliderRange('vbRange', nextVb, 5);
      }
    }
    const curBoxType = document.getElementById('boxType')?.value || '';
    const vrEl = (curBoxType === 'bp4' || curBoxType === 'bp6') ? document.getElementById('vrInput') : null;
    if (vrEl) {
      const curVr = parseFloat(vrEl.value);
      if (Number.isFinite(curVr) && curVr > 0) {
        const nextVr = +(curVr * ratio).toFixed(1);
        vrEl.value = String(nextVr);
        if (typeof syncSliderRange === 'function') syncSliderRange('vrRange', nextVr, 5);
      }
    }
  }
  recalculate();
  autofixWoodlockGeometry(`alteração para ${n}× drivers`);
}

const PROJECT_FIELD_IDS = [
  'driverPreset', 'boxType', 'simNumDrivers', 'autoDesignProfile', 'vbInput', 'fbInput', 'vrInput', 'fbVrInput', 'qlInput', 'tempInput',
  'bpAlignPreset', 'bpTargetS', 'bpTargetPa',
  'portType', 'numDucts', 'ductDia', 'ductThick', 'numDuctsVr', 'ductDiaVr', 'ductThickVr', 'slotW', 'slotH', 'slotHVr', 'slotWallThick', 'triCount', 'triA', 'triB',
  'cabinLen', 'roomLen', 'roomWid', 'roomHgt', 'roomPlacement', 'roomRt60',
  'hpfCutoff', 'hpfType', 'lpfCutoff', 'lpfType', 'thermalDeltaT',
  'ltFp', 'ltQp', 'simApplyAmpLimits', 'simUsePathDelay',
  'tsFs', 'tsQes', 'tsQms', 'tsVas', 'tsRe', 'tsPe', 'tsSd', 'tsXmax', 'tsVsub',
  'tsLe', 'tsLeExp', 'tsZnom', 'tsDia', 'tsCoils', 'tsMmsCat', 'tsBlCat',
  'simApplyZobel', 'simZobelR', 'simZobelC',
  'wlShape', 'wlMountMode', 'wlSlotOrient', 'wlPortLayout', 'wlPortOffset', 'wlPortRouting', 'wlPlanarStyle', 'wlPlanarRearMode', 'wlPlanarRadiation', 'wlPlanarRecuoG', 'wlPlanarC4', 'wlPlanarZLeg', 'planarTargetPeakHz', 'wlThickness', 'wl3dMat', 'wlWidthA', 'wlHeightB', 'wlAngle', 'wlBattens', 'wlSheetPrice', 'wlWheelCut', 'wlTrunkW', 'wlTrunkH', 'wlTrunkD', 'wlMatrixCols', 'wlMatrixRows', 'wlWheelK', 'wlWheelH', 'wlWheelJ',
  'wlBraceFF', 'wlBraceTB', 'wlBraceLR', 'wlBraceCross', 'wlBraceBaffle', 'wlBraceRear', 'wlWheelArch', 'wlProtectBar', 'elDerate70',
  'elNumSpk', 'elCoils', 'elZCoil', 'elCoilMode', 'elSpkMode',
  'elAmpPower', 'elVbat', 'elPwrLen', 'elPwrGauge', 'elSpkLen', 'elSpkGauge',
  'elPreoutV', 'elLimProfile', 'elXoverHz', 'elLeMh', 'elMeasV'
];

function buildProjectPayload() {
  const fields = {};
  PROJECT_FIELD_IDS.forEach(id => {
    const el = document.getElementById(id);
    if (el) fields[id] = (el.type === 'checkbox') ? !!el.checked : el.value;
  });
  const sel = document.getElementById('driverPreset');
  const driverLabel = sel && sel.selectedIndex >= 0 ? sel.options[sel.selectedIndex].text : 'Projeto';
  return {
    schema: 'bassforge-project/v1',
    appVersion: (typeof BF_APP_VERSION === 'string' && BF_APP_VERSION) ? BF_APP_VERSION : '1.4.0',
    buildId: (typeof BF_BUILD_ID === 'string' && BF_BUILD_ID) ? BF_BUILD_ID : 'dev',
    savedAt: new Date().toISOString(),
    name: driverLabel,
    isAutoTune,
    isHpfEnabled,
    isLpfEnabled,
    isLtEnabled: (typeof isLtEnabled !== 'undefined' ? isLtEnabled : false),
    importedRoomGainProfile: (Array.isArray(importedRoomGainProfile) && importedRoomGainProfile.length >= 2) ? importedRoomGainProfile : null,
    importedRoomGainName: importedRoomGainName || '',
    atmosphere: (typeof getProjectAtmosphere === 'function') ? getProjectAtmosphere() : null,
    analysisEnv: getAnalysisEnv(),
    chartOpts: { ...chartOpts },
    driverMeta: (typeof activeDriverMeta !== 'undefined' && activeDriverMeta) ? Object.assign({}, activeDriverMeta) : null,
    projectStateRev: (typeof getProjectStateSnapshot === 'function') ? getProjectStateSnapshot() : null,
    validation: lastBuildPack ? {
      valid: lastBuildPack.validation.valid,
      criticalCount: lastBuildPack.validation.criticalCount,
      warnCount: lastBuildPack.validation.warnCount,
      issues: lastBuildPack.validation.issues
    } : null,
    fields
  };
}

function exportProjectJson() {
  const payload = buildProjectPayload();
  const driverLabel = payload.name;
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  const safe = driverLabel.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 32);
  a.download = `BassForge_Projeto_${safe}.json`;
  a.href = URL.createObjectURL(blob);
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}

function applyProjectData(proj, opts = {}) {
  if (!proj || !proj.fields || typeof proj.fields !== 'object') return false;
  const flds = proj.fields;
  // BP6-04: BP6 Série permanece bloqueada em importação/carregamento de projeto
  const btRaw = String(flds.boxType || proj.boxType || '').toLowerCase();
  const bp6ModeRaw = String(flds.bp6Mode || proj.bp6Mode || '').toLowerCase();
  if (btRaw === 'bp6_series' || btRaw === 'bp6-series' || bp6ModeRaw === 'series') {
    return false;
  }
  if (flds.tsFs !== undefined && !(Number(flds.tsFs) > 0)) return false;
  if (flds.qlInput !== undefined && !(Number(flds.qlInput) > 0)) return false;
  if (flds.vbInput !== undefined && !(Number.isFinite(Number(flds.vbInput)) && Number(flds.vbInput) >= 0)) return false;

  // Isolamento PRJ-001: limpa resíduos booleanos/DSP/gráficos antes de aplicar o projeto
  PROJECT_FIELD_IDS.forEach(id => {
    const el = document.getElementById(id);
    if (el && el.type === 'checkbox') el.checked = false;
  });
  if (typeof setHpfEnabled === 'function') setHpfEnabled(false, false);
  if (typeof setLpfEnabled === 'function') setLpfEnabled(false, false);
  if (typeof setLinkwitzEnabled === 'function') setLinkwitzEnabled(false, false);
  if (typeof clearSnapshotA === 'function') clearSnapshotA();
  if (typeof pinnedCrosshairFreq !== 'undefined') pinnedCrosshairFreq = null;
  if (typeof autoDesignExactFb !== 'undefined') autoDesignExactFb = null;
  if (typeof autoDesignVbRef !== 'undefined') autoDesignVbRef = null;

  PROJECT_FIELD_IDS.forEach(id => {
    const el = document.getElementById(id);
    if (!el || flds[id] === undefined) return;
    if (el.type === 'checkbox') el.checked = !!flds[id];
    else el.value = flds[id];
  });
  if (typeof flds.wl3dMat === 'string' && ['mdf', 'pu', 'dark', 'wire'].includes(flds.wl3dMat) && typeof wl3dMaterial !== 'undefined') {
    wl3dMaterial = flds.wl3dMat;
  }

  // Hidratação PRJ-002: se driverPreset for db_* ausente no catálogo local, reconstrói a partir dos parâmetros do projeto
  const drvSel = document.getElementById('driverPreset');
  if (drvSel && typeof flds.driverPreset === 'string' && flds.driverPreset.startsWith('db_')) {
    const hasOpt = Array.from(drvSel.options || []).some(o => o.value === flds.driverPreset);
    if (!hasOpt && typeof upsertDbDrivers === 'function') {
      const cleanName = String(proj.name || 'Driver Importado').replace(/\s*\([^)]*\)\s*$/, '').trim() || 'Driver Importado';
      const parts = cleanName.split(/\s+/);
      const keys = upsertDbDrivers([{
        name: cleanName,
        brand: parts[0] || 'Custom',
        model: parts.slice(1).join(' ') || cleanName,
        fs: Number(flds.tsFs),
        qes: Number(flds.tsQes),
        qms: Number(flds.tsQms),
        vas: Number(flds.tsVas),
        re: Number(flds.tsRe),
        pe: Number(flds.tsPe),
        sd: Number(flds.tsSd),
        xmax: Number(flds.tsXmax),
        diameter_in: Number(flds.tsDia) || 15,
        le: (flds.tsLe !== undefined && flds.tsLe !== '' && Number.isFinite(Number(flds.tsLe))) ? Number(flds.tsLe) : 1.5,
        znom: Number(flds.tsZnom) || 4,
        vsub: (flds.tsVsub !== undefined && flds.tsVsub !== '' && Number.isFinite(Number(flds.tsVsub))) ? Number(flds.tsVsub) : 3.5
      }]);
      if (keys.length) {
        drvSel.value = keys[0];
        if (typeof activeDbDriverName !== 'undefined') activeDbDriverName = cleanName;
      }
    }
  }
  const vb = parseFloat(proj.fields.vbInput);
  const fb = parseFloat(proj.fields.fbInput);
  const vbR = document.getElementById('vbRange');
  if (vbR && !isNaN(vb)) {
    if (vb > parseFloat(vbR.max)) vbR.max = Math.ceil(vb * 1.3);
    if (vb < parseFloat(vbR.min)) vbR.min = Math.max(5, Math.floor(vb * 0.7));
    vbR.value = vb;
  }
  const fbR = document.getElementById('fbRange');
  if (fbR && !isNaN(fb)) {
    if (fb > parseFloat(fbR.max)) fbR.max = Math.ceil(fb * 1.3);
    if (fb < parseFloat(fbR.min)) fbR.min = Math.max(10, Math.floor(fb * 0.7));
    fbR.value = fb;
  }
  const vr = parseFloat(proj.fields.vrInput);
  if (!isNaN(vr) && vr > 0) syncSliderRange('vrRange', vr, 5);
  const fbVr = parseFloat(proj.fields.fbVrInput);
  if (!isNaN(fbVr) && fbVr > 0) syncSliderRange('fbVrRange', fbVr, 15);
  const plPk = parseFloat(proj.fields.planarTargetPeakHz);
  const plPkR = document.getElementById('planarTargetPeakRange');
  if (plPkR && Number.isFinite(plPk)) plPkR.value = String(Math.max(80, Math.min(450, Math.round(plPk))));
  if (typeof proj.isHpfEnabled === 'boolean') setHpfEnabled(proj.isHpfEnabled, false);
  if (typeof proj.isLpfEnabled === 'boolean') setLpfEnabled(proj.isLpfEnabled, false);
  if (typeof proj.isLtEnabled === 'boolean') setLinkwitzEnabled(proj.isLtEnabled, false);
  if (Array.isArray(proj.importedRoomGainProfile)) {
    const isNumLike = v => v !== null && v !== '' && typeof v !== 'boolean' && !Array.isArray(v) && Number.isFinite(Number(v));
    const sortedPts = proj.importedRoomGainProfile
      .filter(p => p && isNumLike(p.freq) && isNumLike(p.db))
      .map(p => ({ freq: Number(p.freq), db: Number(p.db) }))
      .filter(p => p.freq > 0 && p.freq <= 200000 && p.db >= -60 && p.db <= 60)
      .sort((a, b) => a.freq - b.freq);
    const validPts = [];
    for (let i = 0; i < sortedPts.length; i++) {
      if (validPts.length > 0 && Math.abs(sortedPts[i].freq - validPts[validPts.length - 1].freq) < 1e-6) {
        validPts[validPts.length - 1] = sortedPts[i];
      } else {
        validPts.push(sortedPts[i]);
      }
    }
    if (validPts.length >= 2) {
      importedRoomGainProfile = validPts;
      importedRoomGainName = String(proj.importedRoomGainName || 'Perfil importado');
    } else {
      importedRoomGainProfile = null;
      importedRoomGainName = '';
    }
  } else {
    importedRoomGainProfile = null;
    importedRoomGainName = '';
  }
  updateImportedRoomGainUI();
  setTuningMode(proj.isAutoTune !== false);
  if (typeof proj.analysisEnv === 'string' && ENV_PROFILES[proj.analysisEnv]) {
    analysisEnv = proj.analysisEnv;
  }
  if (proj.chartOpts && typeof proj.chartOpts === 'object') {
    if (Number.isFinite(proj.chartOpts.fMin) && proj.chartOpts.fMin > 0 && Number.isFinite(proj.chartOpts.fMax) && proj.chartOpts.fMax > proj.chartOpts.fMin) {
      chartOpts.fMin = proj.chartOpts.fMin;
      chartOpts.fMax = proj.chartOpts.fMax;
    }
    if (typeof proj.chartOpts.autoScaleY === 'boolean') chartOpts.autoScaleY = proj.chartOpts.autoScaleY;
    if (typeof proj.chartOpts.showMarkers === 'boolean') chartOpts.showMarkers = proj.chartOpts.showMarkers;
    if (typeof proj.chartOpts.showLimits === 'boolean') chartOpts.showLimits = proj.chartOpts.showLimits;
    if (typeof proj.chartOpts.showAmpPhase === 'boolean') chartOpts.showAmpPhase = proj.chartOpts.showAmpPhase;
    syncPrefsModalUI();
  }
  if (typeof lastActiveTopology !== 'undefined') {
    lastActiveTopology = proj.fields.boxType || document.getElementById('boxType')?.value || 'bass-reflex';
  }
  if (!opts.skipAutofix) autofixWoodlockGeometry('abertura de projeto');
  setAnalysisEnvironment(getAnalysisEnv(), { skipSave: true });
  return true;
}

function importProjectJsonFile(input) {
  const file = input.files?.[0];
  if (!file) return;
  if (file.size > 2 * 1024 * 1024) {
    alert('Arquivo excede o limite de 2 MB para projetos BassForge (.json).');
    input.value = '';
    return;
  }
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const parsed = JSON.parse(e.target.result);
      if (parsed && parsed.schema === 'bassforge-project/v1' && parsed.fields) {
        if (applyProjectData(parsed)) {
          alert(`Projeto "${parsed.name || file.name}" carregado.`);
        } else {
          alert('Projeto rejeitado: parâmetros físicos inválidos (Fs, Vb ou QL fora da faixa válida).');
        }
      } else {
        alert('Formato inválido: esperado schema bassforge-project/v1.');
      }
    } catch (err) {
      alert('Erro ao abrir projeto JSON: ' + err.message);
    } finally {
      input.value = '';
    }
  };
  reader.readAsText(file);
}

function setFreqRange(fMin, fMax, btnEl) {
  chartOpts.fMin = fMin;
  chartOpts.fMax = fMax;
  syncPrefsModalUI();
  if (btnEl) btnEl.classList.add('active');
  saveUserPrefs();
  drawAllCharts();
  renderExpanded();
}

function toggleChartOpt(key) {
  chartOpts[key] = !chartOpts[key];
  syncPrefsModalUI();
  saveUserPrefs();
  drawAllCharts();
  renderExpanded();
}

// ============================================================================
// CONTROLES DE SINTONIA E SLIDERS INTERATIVOS
// ============================================================================
function syncSliderRange(rangeId, val, minFloor = 10) {
  const r = document.getElementById(rangeId);
  if (!r || !Number.isFinite(val) || val <= 0) return;
  if (val > parseFloat(r.max)) r.max = Math.ceil(val * 1.25);
  if (val < parseFloat(r.min)) r.min = Math.max(minFloor, Math.floor(val * 0.75));
  r.value = val;
}

function updateFbLockButtonUI(boxTypeOverride) {
  const boxType = boxTypeOverride || document.getElementById('boxType')?.value || 'bass-reflex';
  const formulaHint = boxType === 'bp4'
    ? 'BP4 (VR+VF)'
    : (boxType === 'bp6' ? 'BP6 (VR+VF)' : 'Fb = Fs·α^0.31');
  ['fbLockBtn', 'fbVrLockBtn'].forEach(btnId => {
    const lockBtn = document.getElementById(btnId);
    if (!lockBtn) return;
    lockBtn.textContent = isAutoTune ? 'AUTO' : 'MAN';
    lockBtn.classList.toggle('manual', !isAutoTune);
    lockBtn.title = isAutoTune
      ? `Modo Automático (${formulaHint}). Alternar para Manual.`
      : `Modo Manual. Alternar para Automático (${formulaHint}).`;
  });
}

let isHpfEnabled = false;
let isLpfEnabled = false;
let isLtEnabled = false;
let importedRoomGainProfile = null;
let importedRoomGainName = '';

// Motor de Filtros Ativos / DSP no Domínio Complexo s = jω (Polinômios Exatos de Laplace)
// BW e Bessel normalizados para -3.01 dB em fc; Linkwitz-Riley (cascata BW²) para -6.02 dB em fc.
const FILTER_ALIGNMENTS = {
  BW6:  { label: 'BW 6 dB/oit',  firstOrder: 1, biquads: [] },
  BW12: { label: 'BW 12 dB/oit', firstOrder: 0, biquads: [{ q: Math.SQRT1_2, s: 1.0 }] },
  LR12: { label: 'LR 12 dB/oit', firstOrder: 0, biquads: [{ q: 0.5, s: 1.0 }] },
  BS12: { label: 'BS 12 dB/oit', firstOrder: 0, biquads: [{ q: 1.0 / Math.sqrt(3.0), s: 1.27201965 }] },
  BW18: { label: 'BW 18 dB/oit', firstOrder: 1, biquads: [{ q: 1.0, s: 1.0 }] },
  BW24: { label: 'BW 24 dB/oit', firstOrder: 0, biquads: [{ q: 0.54119610, s: 1.0 }, { q: 1.30656296, s: 1.0 }] },
  LR24: { label: 'LR 24 dB/oit', firstOrder: 0, biquads: [{ q: Math.SQRT1_2, s: 1.0 }, { q: Math.SQRT1_2, s: 1.0 }] },
  BS24: { label: 'BS 24 dB/oit', firstOrder: 0, biquads: [{ q: 0.52193458, s: 1.43017156 }, { q: 0.80553828, s: 1.60335752 }] },
  BW36: { label: 'BW 36 dB/oit', firstOrder: 0, biquads: [{ q: 0.51763809, s: 1.0 }, { q: Math.SQRT1_2, s: 1.0 }, { q: 1.93185165, s: 1.0 }] },
  LR36: { label: 'LR 36 dB/oit', firstOrder: 2, biquads: [{ q: 1.0, s: 1.0 }, { q: 1.0, s: 1.0 }] },
  BW48: { label: 'BW 48 dB/oit', firstOrder: 0, biquads: [{ q: 0.50979558, s: 1.0 }, { q: 0.60134489, s: 1.0 }, { q: 0.89997622, s: 1.0 }, { q: 2.56291545, s: 1.0 }] },
  LR48: { label: 'LR 48 dB/oit', firstOrder: 0, biquads: [{ q: 0.54119610, s: 1.0 }, { q: 1.30656296, s: 1.0 }, { q: 0.54119610, s: 1.0 }, { q: 1.30656296, s: 1.0 }] }
};

function evalFilterComplex(f, fc, kind, alignCode = 'LR24') {
  if (!Number.isFinite(f) || !(f > 0) || !Number.isFinite(fc) || !(fc > 0) || fc >= 20000) {
    return { mag: 1.0, db: 0.0, phaseRad: 0.0, invalid: true };
  }
  const def = FILTER_ALIGNMENTS[alignCode] || FILTER_ALIGNMENTS.LR24;
  const isHp = (kind === 'hpf');
  const om = f / fc;
  let mag = 1.0;
  let phaseRad = 0.0;
  for (let i = 0; i < def.firstOrder; i++) {
    // LPF: 1 / (1 + j*om) | HPF: j*om / (1 + j*om)
    const denMag = Math.hypot(1.0, om);
    if (isHp) {
      mag *= om / denMag;
      phaseRad += (Math.PI * 0.5) - Math.atan2(om, 1.0);
    } else {
      mag *= 1.0 / denMag;
      phaseRad += -Math.atan2(om, 1.0);
    }
  }
  for (let i = 0; i < def.biquads.length; i++) {
    const bq = def.biquads[i];
    const u = isHp ? (om * bq.s) : (om / bq.s);
    const u2 = u * u;
    const dRe = 1.0 - u2;
    const dIm = u / bq.q;
    const dMag = Math.hypot(dRe, dIm);
    const dPhi = Math.atan2(dIm, dRe);
    if (isHp) {
      // HPF: -u^2 / ((1 - u^2) + j*(u/Q)) => arg(-u^2) = +pi
      mag *= u2 / Math.max(1e-12, dMag);
      phaseRad += Math.PI - dPhi;
    } else {
      // LPF: 1 / ((1 - u^2) + j*(u/Q))
      mag *= 1.0 / Math.max(1e-12, dMag);
      phaseRad += -dPhi;
    }
  }
  return {
    mag: Math.max(1e-9, mag),
    db: 20.0 * Math.log10(Math.max(1e-9, mag)),
    phaseRad
  };
}

function setHpfEnabled(enabled, shouldRecalc = true) {
  isHpfEnabled = !!enabled;
  if (typeof bumpProjectStateRev === 'function') bumpProjectStateRev('protection');
  const btn = document.getElementById('hpfToggleBtn');
  const inp = document.getElementById('hpfCutoff');
  const sel = document.getElementById('hpfType');
  if (btn) {
    btn.textContent = isHpfEnabled ? 'ON' : 'OFF';
    btn.style.color = isHpfEnabled ? 'var(--success)' : 'var(--text-muted)';
    btn.style.borderColor = isHpfEnabled ? 'rgba(46, 160, 112, 0.5)' : 'var(--border)';
    btn.style.background = isHpfEnabled ? 'rgba(46, 160, 112, 0.14)' : 'var(--bg-input)';
  }
  if (inp) { inp.style.opacity = ''; if (inp.classList) inp.classList.toggle('is-bypassed', !isHpfEnabled); }
  if (sel) { sel.style.opacity = ''; if (sel.classList) sel.classList.toggle('is-bypassed', !isHpfEnabled); }
  if (shouldRecalc) recalculate();
}

function toggleHpfEnabled() {
  const next = !isHpfEnabled;
  if (next) {
    const grp = document.getElementById('grpDspThermal');
    if (grp) grp.open = true;
  }
  setHpfEnabled(next);
}

function setLpfEnabled(enabled, shouldRecalc = true) {
  isLpfEnabled = !!enabled;
  if (typeof bumpProjectStateRev === 'function') bumpProjectStateRev('protection');
  const btn = document.getElementById('lpfToggleBtn');
  const inp = document.getElementById('lpfCutoff');
  const sel = document.getElementById('lpfType');
  if (btn) {
    btn.textContent = isLpfEnabled ? 'ON' : 'OFF';
    btn.style.color = isLpfEnabled ? 'var(--accent)' : 'var(--text-muted)';
    btn.style.borderColor = isLpfEnabled ? 'var(--accent-border)' : 'var(--border)';
    btn.style.background = isLpfEnabled ? 'var(--accent-muted)' : 'var(--bg-input)';
  }
  if (inp) { inp.style.opacity = ''; if (inp.classList) inp.classList.toggle('is-bypassed', !isLpfEnabled); }
  if (sel) { sel.style.opacity = ''; if (sel.classList) sel.classList.toggle('is-bypassed', !isLpfEnabled); }
  if (shouldRecalc) recalculate();
}

function toggleLpfEnabled() {
  const next = !isLpfEnabled;
  if (next) {
    const grp = document.getElementById('grpDspThermal');
    if (grp) grp.open = true;
  }
  setLpfEnabled(next);
}

function setLinkwitzEnabled(enabled, shouldRecalc = true) {
  isLtEnabled = !!enabled;
  if (typeof bumpProjectStateRev === 'function') bumpProjectStateRev('protection');
  const btn = document.getElementById('ltToggleBtn');
  const inpFp = document.getElementById('ltFp');
  const inpQp = document.getElementById('ltQp');
  if (btn) {
    btn.textContent = isLtEnabled ? 'ON' : 'OFF';
    btn.style.color = isLtEnabled ? 'var(--success)' : 'var(--text-muted)';
    btn.style.borderColor = isLtEnabled ? 'rgba(46, 160, 112, 0.5)' : 'var(--border)';
    btn.style.background = isLtEnabled ? 'rgba(46, 160, 112, 0.14)' : 'var(--bg-input)';
  }
  if (inpFp && inpFp.classList) inpFp.classList.toggle('is-bypassed', !isLtEnabled);
  if (inpQp && inpQp.classList) inpQp.classList.toggle('is-bypassed', !isLtEnabled);
  if (shouldRecalc) recalculate();
}

function toggleLinkwitzEnabled() {
  const next = !isLtEnabled;
  if (next) {
    const grp = document.getElementById('grpDspThermal');
    if (grp) grp.open = true;
  }
  setLinkwitzEnabled(next);
}

// ============================================================================
// IMPORTAÇÃO DE GANHO DE CABINE / SALA (.FRD/.TXT/.CSV) & EXPORTAÇÃO .FRD/.ZMA
// ============================================================================
function parseRoomGainProfile(text) {
  if (typeof text !== 'string' || !text.trim()) return [];
  const pts = [];
  const lines = text.split(/\r?\n/);
  let freqScale = 1.0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    if (/^[#*;\/]/.test(line) || !/^[+-]?(?:\d|\.\d)/.test(line)) {
      const hdr = line.replace(/^[#*;/]+\s*/, '');
      const col1 = hdr.split(/\t|,|\s{2,}/)[0] || '';
      if (/\bkhz\b/i.test(col1) && !/\bhz\b/i.test(col1) && /(?:freq|\(khz\)|\[khz\]|^khz\b)/i.test(col1)) {
        freqScale = 1000.0;
      }
      continue;
    }
    const cols = typeof parseNumericRowCols === 'function' ? parseNumericRowCols(line) : null;
    if (cols) {
      const f = cols[0] * freqScale;
      const db = cols[1];
      if (f > 0 && f <= 200000 && db >= -60 && db <= 60) {
        pts.push({ freq: f, db });
      }
    }
  }
  pts.sort((a, b) => a.freq - b.freq);
  const dedup = [];
  for (let i = 0; i < pts.length; i++) {
    if (dedup.length > 0 && Math.abs(pts[i].freq - dedup[dedup.length - 1].freq) < 1e-6) {
      dedup[dedup.length - 1] = pts[i];
    } else {
      dedup.push(pts[i]);
    }
  }
  return dedup;
}

function interpolateRoomGainDb(profile, f) {
  if (!Array.isArray(profile) || profile.length === 0 || !Number.isFinite(f) || f <= 0) return 0.0;
  if (profile.length === 1 || f <= profile[0].freq) return profile[0].db;
  const last = profile[profile.length - 1];
  if (f >= last.freq) return last.db;
  const lf = Math.log10(f);
  let lo = 0;
  let hi = profile.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (profile[mid].freq <= f) lo = mid;
    else hi = mid;
  }
  const l0 = Math.log10(Math.max(1e-6, profile[lo].freq));
  const l1 = Math.log10(Math.max(1e-6, profile[hi].freq));
  const t = (l1 > l0) ? ((lf - l0) / (l1 - l0)) : 0.0;
  return profile[lo].db + t * (profile[hi].db - profile[lo].db);
}

function updateImportedRoomGainUI() {
  const badge = document.getElementById('roomGainBadge');
  const clearMenuBtn = document.getElementById('menuClearRoomGain');
  const hasProf = Array.isArray(importedRoomGainProfile) && importedRoomGainProfile.length >= 2;
  if (badge) {
    if (hasProf) {
      const fLo = importedRoomGainProfile[0].freq.toFixed(0);
      const fHi = importedRoomGainProfile[importedRoomGainProfile.length - 1].freq.toFixed(0);
      badge.style.display = 'flex';
      badge.innerHTML = `<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">Perfil: <b>${escapeHtmlStr(importedRoomGainName || 'Medido')}</b> (${importedRoomGainProfile.length} pts · ${fLo}–${fHi} Hz)</span><button type="button" class="fb-lock-btn" onclick="clearImportedRoomGain()" title="Limpar curva de ganho importada" style="padding:1px 6px;">×</button>`;
    } else {
      badge.style.display = 'none';
      badge.innerHTML = '';
    }
  }
  if (clearMenuBtn) clearMenuBtn.style.display = hasProf ? 'flex' : 'none';
}

function importRoomGainFile(input) {
  const file = input?.files?.[0];
  if (!file) return;
  if (file.size > 5 * 1024 * 1024) {
    if (typeof showToast === 'function') showToast('Arquivo excede o limite de 5 MB.', 'warn');
    return;
  }
  const reader = new FileReader();
  reader.onerror = () => { if (typeof showToast === 'function') showToast('Erro ao ler arquivo de ganho de sala.', 'warn'); };
  reader.onload = () => {
    const pts = parseRoomGainProfile(String(reader.result || ''));
    if (pts.length < 2) {
      if (typeof showToast === 'function') showToast('Arquivo sem pontos válidos (Freq Hz, Ganho dB).', 'warn');
      return;
    }
    importedRoomGainProfile = pts;
    importedRoomGainName = file.name.replace(/\.[^.]+$/, '').slice(0, 28);
    updateImportedRoomGainUI();
    recalculate();
  };
  reader.readAsText(file);
}

function clearImportedRoomGain() {
  importedRoomGainProfile = null;
  importedRoomGainName = '';
  const inp = document.getElementById('roomGainFileInput');
  if (inp) inp.value = '';
  updateImportedRoomGainUI();
  recalculate();
}

function getSafeDriverSlugForExport() {
  const sel = document.getElementById('driverPreset');
  const raw = sel && sel.selectedIndex >= 0 ? sel.options[sel.selectedIndex].text : 'BassForge';
  return raw.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 32) || 'BassForge';
}

function buildFrdString(curves = (typeof currentCurves !== 'undefined' ? currentCurves : null)) {
  if (!curves || !Array.isArray(curves.frequencies) || !curves.frequencies.length) return '';
  const m = curves.meta || {};
  const lines = [
    '* BassForge Frequency Response Data (.frd)',
    `* Topology: ${m.boxType || 'bass-reflex'} | Vb: ${Number(m.Vb || 0).toFixed(2)} L | Fb: ${Number(m.Fb || 0).toFixed(2)} Hz | Pe: ${Number(m.Pe || 0).toFixed(0)} W @ 1m`,
    '* Freq(Hz)\tSPL(dB)\tPhase(deg)'
  ];
  for (let i = 0; i < curves.frequencies.length; i++) {
    const f = curves.frequencies[i];
    const spl = curves.G6_SPLThermic?.[i];
    const ph = curves.G12_Phase?.[i];
    if (!Number.isFinite(f) || f <= 0 || !Number.isFinite(spl) || !Number.isFinite(ph)) continue;
    lines.push(`${f.toFixed(4)}\t${spl.toFixed(4)}\t${ph.toFixed(3)}`);
  }
  return lines.join('\r\n') + '\r\n';
}

function buildZmaString(curves = (typeof currentCurves !== 'undefined' ? currentCurves : null)) {
  if (!curves || !Array.isArray(curves.frequencies) || !curves.frequencies.length) return '';
  const m = curves.meta || {};
  const lines = [
    '* BassForge Electrical Impedance Data (.zma)',
    `* Topology: ${m.boxType || 'bass-reflex'} | Re: ${Number(m.Re || 0).toFixed(3)} Ohm`,
    '* Freq(Hz)\tImpedance(Ohm)\tPhase(deg)'
  ];
  for (let i = 0; i < curves.frequencies.length; i++) {
    const f = curves.frequencies[i];
    const z = curves.G11_InBoxZ?.[i];
    const ph = curves.G11_PhaseDeg?.[i];
    if (!Number.isFinite(f) || f <= 0 || !Number.isFinite(z) || !(z > 0) || !Number.isFinite(ph)) continue;
    lines.push(`${f.toFixed(4)}\t${z.toFixed(4)}\t${ph.toFixed(3)}`);
  }
  return lines.join('\r\n') + '\r\n';
}

function exportFrdFile() {
  const txt = buildFrdString();
  if (!txt) return;
  const blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
  const a = document.createElement('a');
  a.download = `BassForge_${getSafeDriverSlugForExport()}_SPL.frd`;
  a.href = URL.createObjectURL(blob);
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}

function exportZmaFile() {
  const txt = buildZmaString();
  if (!txt) return;
  const blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
  const a = document.createElement('a');
  a.download = `BassForge_${getSafeDriverSlugForExport()}_Impedance.zma`;
  a.href = URL.createObjectURL(blob);
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}

function setTuningMode(auto) {
  isAutoTune = auto;
  updateFbLockButtonUI();
  recalculate();
}

function onVbRangeChange(val) {
  bpSynthClampNote = '';
  const vb = parseFloat(val);
  document.getElementById('vbInput').value = vb;
  document.getElementById('vbValBadge').textContent = vb.toFixed(1) + ' L';
  updateFbLockButtonUI();
  recalculate();
}

function onVbInputChange(val) {
  bpSynthClampNote = '';
  const vb = parseFloat(val);
  if (!isNaN(vb) && vb > 0) {
    syncSliderRange('vbRange', vb, 5);
    document.getElementById('vbValBadge').textContent = vb.toFixed(1) + ' L';
    recalculate();
  }
}

function onFbRangeChange(val) {
  bpSynthClampNote = '';
  const fb = parseFloat(val);
  document.getElementById('fbInput').value = fb;
  document.getElementById('fbValBadge').textContent = fb.toFixed(2) + ' Hz';
  if (isAutoTune) {
    setTuningMode(false);
  } else {
    recalculate();
  }
}

function onFbInputChange(val) {
  bpSynthClampNote = '';
  const fb = parseFloat(val);
  if (!isNaN(fb) && fb > 0) {
    syncSliderRange('fbRange', fb, 10);
    document.getElementById('fbValBadge').textContent = fb.toFixed(2) + ' Hz';
    if (isAutoTune) {
      setTuningMode(false);
    } else {
      recalculate();
    }
  }
}

function onVrRangeChange(val) {
  bpSynthClampNote = '';
  const vr = parseFloat(val);
  if (!isNaN(vr) && vr > 0) {
    const el = document.getElementById('vrInput');
    if (el) el.value = vr;
    recalculate();
  }
}

function onVrInputChange(val) {
  bpSynthClampNote = '';
  const vr = parseFloat(val);
  if (!isNaN(vr) && vr > 0) {
    syncSliderRange('vrRange', vr, 5);
    recalculate();
  }
}

function onFbVrRangeChange(val) {
  const fbVr = parseFloat(val);
  if (!isNaN(fbVr) && fbVr > 0) {
    const el = document.getElementById('fbVrInput');
    if (el) el.value = fbVr;
    if (isAutoTune) {
      setTuningMode(false);
    } else {
      recalculate();
    }
  }
}

function onFbVrInputChange(val) {
  const fbVr = parseFloat(val);
  if (!isNaN(fbVr) && fbVr > 0) {
    syncSliderRange('fbVrRange', fbVr, 15);
    if (isAutoTune) {
      setTuningMode(false);
    } else {
      recalculate();
    }
  }
}
