// BFRD-01 — Módulo 1: Contrato de Excitação & Impedância de Fonte
//
// Funções puras em SI. Sem dependência de src/.
// Referência: BFRD-01-CONTRACT.md §13.1 (Adendo v1.1)

'use strict';

const EXCITATION_UNITS = Object.freeze({
  voltage: 'V',
  current: 'A',
  power: 'W',
});

function normalizeExcitation(excitation) {
  if (!excitation || typeof excitation !== 'object') {
    throw new Error('excitation ausente ou inválido');
  }
  const type = excitation.type;
  const expectedUnit = EXCITATION_UNITS[type];
  if (!expectedUnit) {
    throw new Error(`excitation.type inválido: "${type}"`);
  }
  if (!excitation.value || typeof excitation.value.value !== 'number' || !Number.isFinite(excitation.value.value)) {
    throw new Error('excitation.value.value deve ser número finito');
  }
  if (excitation.value.unit !== expectedUnit) {
    throw new Error(`excitation.value.unit "${excitation.value.unit}" incompatível com type "${type}" (esperado "${expectedUnit}")`);
  }
  const val = excitation.value.value;
  if (type === 'power' ? val <= 0 : val < 0) {
    throw new Error(`excitation.value.value inválido (${val}) para type "${type}"`);
  }

  let Rg = 0.0;
  if (excitation.source_impedance !== undefined && excitation.source_impedance !== null) {
    const si = excitation.source_impedance;
    if (typeof si.value !== 'number' || !Number.isFinite(si.value) || si.value < 0 || si.unit !== 'ohm') {
      throw new Error('excitation.source_impedance deve ter unidade "ohm" e valor finito >= 0');
    }
    Rg = si.value;
  }

  return Object.freeze({
    type,
    value: val,
    unit: expectedUnit,
    source_impedance_ohm: Rg,
  });
}

function resolveExcitationAtFreq(excNorm, Ze, Re) {
  if (!Ze || !Number.isFinite(Ze.re) || !Number.isFinite(Ze.im)) {
    throw new Error('Ze inválido para resolução da excitação');
  }
  const Rg = excNorm.source_impedance_ohm || 0.0;
  const diagnostics = [];

  if (excNorm.type === 'current') {
    const I_re = excNorm.value;
    const I_im = 0.0;
    const I_mag = Math.abs(I_re);
    const Vt_re = I_re * Ze.re;
    const Vt_im = I_re * Ze.im;
    const Vt_mag = Math.hypot(Vt_re, Vt_im);
    const V_compliance_rms = I_mag * Math.hypot(Ze.re + Rg, Ze.im);
    const P_elec_w = I_mag * I_mag * Ze.re;
    if (Rg > 0) {
      diagnostics.push({
        level: 'warning',
        code: 'CURRENT_SOURCE_RG_IGNORED',
        text: `Fonte de corrente ideal mantém I=${I_mag.toFixed(4)} A independentemente de Rg=${Rg} ohm; distinguir V_term (${Vt_mag.toFixed(4)} V) de V_compliance (${V_compliance_rms.toFixed(4)} V).`,
      });
    }
    return {
      I: { re: I_re, im: I_im, mag: I_mag },
      V_source_rms: null,
      V_term: { re: Vt_re, im: Vt_im, mag: Vt_mag },
      V_compliance_rms,
      P_elec_w,
      diagnostics,
    };
  }

  let V_source_rms;
  if (excNorm.type === 'power') {
    if (!Number.isFinite(Re) || Re <= 0) {
      throw new Error('Re > 0 obrigatório para excitação em modo power');
    }
    V_source_rms = Math.sqrt(excNorm.value * Re);
  } else {
    V_source_rms = excNorm.value;
  }

  const Ztot_re = Ze.re + Rg;
  const Ztot_im = Ze.im;
  const Ztot_mag2 = Ztot_re * Ztot_re + Ztot_im * Ztot_im;
  if (!(Ztot_mag2 > 0)) {
    throw new Error('|Ze + Rg| deve ser estritamente positivo');
  }

  const I_re = (V_source_rms * Ztot_re) / Ztot_mag2;
  const I_im = (-V_source_rms * Ztot_im) / Ztot_mag2;
  const I_mag = Math.hypot(I_re, I_im);

  const Vt_re = I_re * Ze.re - I_im * Ze.im;
  const Vt_im = I_re * Ze.im + I_im * Ze.re;
  const Vt_mag = Math.hypot(Vt_re, Vt_im);
  const P_elec_w = I_mag * I_mag * Ze.re;

  return {
    I: { re: I_re, im: I_im, mag: I_mag },
    V_source_rms,
    V_term: { re: Vt_re, im: Vt_im, mag: Vt_mag },
    V_compliance_rms: V_source_rms,
    P_elec_w,
    diagnostics,
  };
}

module.exports = Object.freeze({
  EXCITATION_UNITS,
  normalizeExcitation,
  resolveExcitationAtFreq,
});
