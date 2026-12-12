// BFRD-01 — Convenções declaradas (Fase 5.0.1)
//
// Metadado puro: NÃO altera física nem valores. Existe para que o consumidor
// saiba como interpretar `excursion_m` sem consultar o código de cada
// topologia — a divergência de convenção foi registrada na Fase 5.0 (vented)
// e reconhecida pela revisão externa (DeepSeek, msg 38):
//
//   rms_displacement
//     Deslocamento físico RMS da membrana: |v|/ω, com v = BL·I/Zm.
//     Usado por: vented (5.0), bp4 (5.1), bp6_* (5.2+).
//
//   velocity_amplitude_under_I
//     Amplitude de VELOCIDADE (não deslocamento) sob a aproximação
//     I ≈ V/Re: BL·V/(Re·|Zm|). Usado por: free_air, sealed (Fases 4).
//     NÃO é diretamente comparável com rms_displacement — a conversão real
//     (unificar as três) fica para a fase de harmonização de convenções
//     antes da auditoria final, por decisão da revisão externa.
//
// Regra: cada topologia declara `results.excursion_kind` e repete o campo em
// cada entrada de `results.reference_points`. Topologias ainda em esboço
// (MODEL_INCOMPLETE) NÃO declaram — declarar uma convenção errada seria pior
// que omitir.

'use strict';

const RMS_DISPLACEMENT = 'rms_displacement';
const VELOCITY_AMPLITUDE_UNDER_I = 'velocity_amplitude_under_I';

const ALL = Object.freeze([RMS_DISPLACEMENT, VELOCITY_AMPLITUDE_UNDER_I]);

function isKnown(kind) {
  return ALL.indexOf(kind) !== -1;
}

module.exports = Object.freeze({
  RMS_DISPLACEMENT,
  VELOCITY_AMPLITUDE_UNDER_I,
  ALL,
  isKnown,
});
