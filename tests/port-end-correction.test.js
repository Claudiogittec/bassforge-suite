'use strict';
/**
 * BassForge — Contrato de correção de extremidade e dutos múltiplos (WP-12).
 *
 * Trava a origem e a definição de `d` em `L_eff = L_v + kEnd·d`:
 *  - round/slot: kEnd = 0,732 (1 boca flangeada + 1 livre, R-14 eq. 1.14–1.23);
 *  - flared: kEnd = 0,850 ≈ 8/(3π) (2 bocas flangeadas — hipótese de projeto);
 *  - slot_wall/triangle: kEnd = 1,343 (b empírico 1,34312 de R-14 eq. 1.86 — heurística de projeto);
 *  - d = diâmetro individual (circular), Deq de área da boca (slot) ou Deq de um triângulo (triangle);
 *  - múltiplos dutos: regime desacoplado (R-14 eq. 1.58–1.70 despreza o acoplamento mútuo).
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SIM_DIR = path.join(ROOT, 'src', 'sim');

function loadPortModule() {
  const constantsSrc = fs.readFileSync(path.join(SIM_DIR, '00-constants.js'), 'utf8');
  const portsSrc = fs.readFileSync(path.join(SIM_DIR, '03a-auto-design-ports.js'), 'utf8');
  return new Function(
    `${constantsSrc}\n${portsSrc}\nreturn { computePortGeometry, portEndCorrection };`
  )();
}

function approx(actual, expected, tol, label) {
  assert(Number.isFinite(actual), `${label}: valor não finito (${actual})`);
  assert(
    Math.abs(actual - expected) <= tol,
    `${label}: esperado ${expected} ± ${tol}, obtido ${actual}`
  );
}

function main() {
  const { computePortGeometry, portEndCorrection } = loadPortModule();
  const C = 343.37;
  const FB = 40.0;
  const VB = 60.0;

  // ── 1. Tabela única de kEnd por tipo de duto ────────────────────────────
  assert.strictEqual(portEndCorrection('round'), 0.732, 'round → 0,732');
  assert.strictEqual(portEndCorrection('slot'), 0.732, 'slot → 0,732');
  assert.strictEqual(portEndCorrection('flared'), 0.850, 'flared → 0,850');
  assert.strictEqual(portEndCorrection('slot_wall'), 1.343, 'slot_wall → 1,343');
  assert.strictEqual(portEndCorrection('triangle'), 1.343, 'triangle → 1,343');
  assert.strictEqual(portEndCorrection('desconhecido'), 0.732, 'desconhecido → padrão 0,732');

  // Identidades numéricas da origem (R-14 / clássicos)
  approx(0.465 * Math.PI / 2, 0.7304, 1e-4, '0,465·(π/2) (R-14 eq. 1.22 em D)');
  approx(4 / (3 * Math.PI) + 0.3066, 0.7310, 1e-4, '4/(3π) + 0,3066 (flange + livre)');
  approx(8 / (3 * Math.PI), 0.8488, 1e-4, '8/(3π) (2 bocas flangeadas)');
  approx(1.34312, 1.343, 1e-3, 'b empírico 1,34312 (R-14 eq. 1.86)');

  // ── 2. Circular: d = diâmetro individual, não o equivalente do feixe ────
  const oneDuct = computePortGeometry({
    portType: 'round', numDucts: 1, ductDia: 4, ductThick: 3, Fb: FB, Vb: VB, c: C
  });
  const twoDucts = computePortGeometry({
    portType: 'round', numDucts: 2, ductDia: 4, ductThick: 3, Fb: FB, Vb: VB, c: C
  });
  const dOne = 4 * 0.0254;
  assert.strictEqual(twoDucts.kEnd, 0.732, 'round kEnd');
  approx(oneDuct.dEndM, dOne, 1e-12, '1 duto: d = D individual');
  approx(twoDucts.dEndM, dOne, 1e-12, '2 dutos: d continua D individual');
  approx(twoDucts.DeqM, dOne * Math.sqrt(2), 1e-12, 'Deq do feixe = D·√N');
  assert(twoDucts.DeqM > twoDucts.dEndM * 1.4, 'Deq do feixe difere de dEndM (regime desacoplado)');
  approx(twoDucts.deltaLM, 0.732 * dOne, 1e-12, 'ΔL = kEnd·d individual');
  approx(twoDucts.LeffM, twoDucts.LvM + twoDucts.deltaLM, 1e-12, 'L_eff = L_v + ΔL');
  const expectedLeff = (C * C * twoDucts.Sp) / (Math.pow(2 * Math.PI * FB, 2) * (VB / 1000.0));
  approx(twoDucts.LeffM, expectedLeff, 1e-12, 'L_eff pela inversão de Helmholtz');

  // ── 3. Flareado: kEnd = 0,850 (2 bocas flangeadas) ──────────────────────
  const flared = computePortGeometry({
    portType: 'flared', numDucts: 1, ductDia: 4, ductThick: 3, Fb: FB, Vb: VB, c: C
  });
  assert.strictEqual(flared.kEnd, 0.850, 'flared kEnd');
  approx(flared.dEndM, dOne, 1e-12, 'flared: d = D individual');
  approx(flared.deltaLM, 0.850 * dOne, 1e-12, 'flared: ΔL = 0,850·D');

  // ── 4. Slot: d = Deq de área da boca (não Dh) ───────────────────────────
  const slot = computePortGeometry({
    portType: 'slot', slotW: 20, slotH: 4, slotWallThick: 18, Fb: FB, Vb: VB, c: C
  });
  const slotSp = 0.20 * 0.04;
  const slotDeq = 2 * Math.sqrt(slotSp / Math.PI);
  const slotDh = 2 * 0.20 * 0.04 / (0.20 + 0.04);
  assert.strictEqual(slot.kEnd, 0.732, 'slot kEnd');
  approx(slot.Sp, slotSp, 1e-12, 'slot Sp');
  approx(slot.DeqM, slotDeq, 1e-12, 'slot DeqM = 2√(Sp/π)');
  approx(slot.DhCm / 100, slotDh, 1e-12, 'slot Dh = 4Sp/P (só Reynolds)');
  approx(slot.dEndM, slotDeq, 1e-12, 'slot: d = Deq de área');
  assert(Math.abs(slot.dEndM - slotDh) > 0.03, 'slot: d não é o diâmetro hidráulico');
  approx(slot.deltaLM, 0.732 * slotDeq, 1e-12, 'slot: ΔL = 0,732·Deq');

  // ── 5. Slot na parede (slot_wall): kEnd = 1,343 (heurística) ────────────
  const slotWall = computePortGeometry({
    portType: 'slot_wall', slotW: 20, slotH: 4, slotWallThick: 18, Fb: FB, Vb: VB, c: C
  });
  assert.strictEqual(slotWall.kEnd, 1.343, 'slot_wall kEnd');
  approx(slotWall.dEndM, slotDeq, 1e-12, 'slot_wall: d = Deq de área');
  approx(slotWall.deltaLM, 1.343 * slotDeq, 1e-12, 'slot_wall: ΔL = 1,343·Deq');

  // ── 6. Triângulo: d = Deq de UM triângulo de canto ──────────────────────
  const tri = computePortGeometry({
    portType: 'triangle', triCount: 2, triA: 14, triB: 14, Fb: FB, Vb: VB, c: C
  });
  const areaOne = 0.5 * 0.14 * 0.14;
  const triDeqOne = 2 * Math.sqrt(areaOne / Math.PI);
  const triDeqTotal = 2 * Math.sqrt((2 * areaOne) / Math.PI);
  assert.strictEqual(tri.kEnd, 1.343, 'triangle kEnd');
  approx(tri.Sp, 2 * areaOne, 1e-12, 'triangle Sp total');
  approx(tri.DeqM, triDeqTotal, 1e-12, 'triangle DeqM total');
  approx(tri.dEndM, triDeqOne, 1e-12, 'triangle: d = Deq de um triângulo');
  assert(tri.DeqM > tri.dEndM, 'triangle: Deq total difere do d por boca');
  approx(tri.deltaLM, 1.343 * triDeqOne, 1e-12, 'triangle: ΔL = 1,343·Deq_1');

  // ── 7. Rastreabilidade registrada em código e documentos ────────────────
  const portsSrc = fs.readFileSync(path.join(SIM_DIR, '03a-auto-design-ports.js'), 'utf8');
  for (const token of ['portEndCorrection', '1,34312', '0,465', '8/(3π)', 'R-14', 'Classe B', 'Classe C', 'desacoplado']) {
    assert(portsSrc.includes(token), `03a deve documentar a origem (${token})`);
  }
  const trace = fs.readFileSync(path.join(ROOT, 'docs', 'SCIENCE-TRACEABILITY.md'), 'utf8');
  for (const token of ['WP-12', '1,34312', 'port-end-correction.test.js', 'desacoplado']) {
    assert(trace.includes(token), `SCIENCE-TRACEABILITY.md deve registrar ${token}`);
  }
  const plan = fs.readFileSync(path.join(ROOT, 'docs', 'PHASE-2-PLAN.md'), 'utf8');
  assert(/WP-12[\s\S]{0,1200}concluído/.test(plan), 'PHASE-2-PLAN.md deve marcar WP-12 como concluído');

  // ── 8. A1 (autofix CAD 05a): inversa de Helmholtz usa c(projeto) e kEnd único ──
  const constantsSrcA1 = fs.readFileSync(path.join(SIM_DIR, '00-constants.js'), 'utf8');
  const portsSrcA1 = fs.readFileSync(path.join(SIM_DIR, '03a-auto-design-ports.js'), 'utf8');
  const autofixSrc = fs.readFileSync(path.join(SIM_DIR, '05a-cad-floors-autofix.js'), 'utf8');
  const { bfSlotAreaForLv, bfSlotLvCm, speedOfSound } = new Function(
    `${constantsSrcA1}\n${portsSrcA1}\n${autofixSrc}\nreturn { bfSlotAreaForLv, bfSlotLvCm, speedOfSound };`
  )();
  const lvTargetM = 0.065;
  const c20 = speedOfSound(20);
  const area20 = bfSlotAreaForLv(VB, FB, 0.732, lvTargetM);
  const w20 = 2 * Math.PI * FB;
  const aCoef20 = (c20 * c20) / (w20 * w20 * (VB / 1000.0));
  const bCoef20 = 0.732 * 2.0 / Math.sqrt(Math.PI);
  const u20 = (bCoef20 + Math.sqrt(bCoef20 * bCoef20 + 4.0 * aCoef20 * lvTargetM)) / (2.0 * aCoef20);
  approx(area20, u20 * u20 * 1e4, 1e-9, '05a: área da régua usa c(20 °C) da atmosfera do projeto');
  approx(bfSlotLvCm(VB, FB, 0.732, area20), lvTargetM * 100.0, 1e-9, '05a: ida-e-volta Lv (cm)');
  const area0 = bfSlotAreaForLv(VB, FB, 0.732, lvTargetM, speedOfSound(0));
  const c0 = speedOfSound(0);
  const aCoef0 = (c0 * c0) / (w20 * w20 * (VB / 1000.0));
  const u0 = (bCoef20 + Math.sqrt(bCoef20 * bCoef20 + 4.0 * aCoef0 * lvTargetM)) / (2.0 * aCoef0);
  approx(area0, u0 * u0 * 1e4, 1e-9, '05a: área da régua usa c(0 °C) quando informado');
  assert(area0 > area20, '05a: ar frio (0 °C) exige área maior');
  const pgSlot = computePortGeometry({ portType: 'slot', slotW: 20, slotH: 4, slotWallThick: 18, Fb: FB, Vb: VB, c: c20 });
  approx(bfSlotLvCm(VB, FB, 0.732, 80, c20), pgSlot.LvCm, 1e-9, '05a × 03a: Lv da régua idêntico');
  assert(!autofixSrc.includes('339.8'), '05a não deve conter literal 339.8 (c vem de getProjectAtmosphere)');
  assert(autofixSrc.includes('getProjectAtmosphere().c'), '05a deve derivar c de getProjectAtmosphere().c');
  assert((autofixSrc.match(/portEndCorrection\(/g) || []).length >= 4, '05a deve usar portEndCorrection() para todo kEnd');

  console.log(
    'Correção de extremidade (WP-12): kEnd 0,732/0,850/1,343 travados; ' +
      'd = D individual / Deq de área / Deq de 1 triângulo; Acoplamento tratado como desacoplado (R-14); ' +
      'autofix CAD (05a) alinhado à atmosfera do projeto (A1)'
  );
  return true;
}

if (require.main === module) main();
module.exports = { main };
