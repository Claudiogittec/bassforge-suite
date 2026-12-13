// Topologia: Bass-Reflex / Dutada (4ª Ordem) + Full Trap
registerTopologySpec({
  id: 'bass-reflex',
  label: 'Dutada (Bass-Reflex)',
  capabilities: {
    hasPorts: true,
    allowedPortTypes: ['round', 'flared', 'slot_wall', 'triangle'],
    supportsTrapezoid: true,
    supportsCenterDiv: true,
    supportsBracing: true,
    defaultTriCount: 4
  },
  sanitizeState() {
    const pEl = document.getElementById('portType');
    if (pEl && pEl.value === 'triangle') {
      const tcEl = document.getElementById('triCount');
      if (tcEl && !tcEl.value) tcEl.value = '4';
    }
  },
  maxTriangleLegCm({ A_mm, B_mm, t_mm, nDrivers, flangeOD_mm }) {
    const aSub = (nDrivers === 2) ? Math.max(120, (A_mm - t_mm) / 2.0) : A_mm;
    const clearDiag = (aSub / 2.0 + B_mm / 2.0) - (flangeOD_mm / 2.0) * Math.SQRT2 - 14.0;
    const maxLegMm = Math.max(35.0, clearDiag);
    return Math.max(3.5, Math.min(26.0, Math.floor((maxLegMm / 10.0) * 2) / 2));
  },
  auditPack(pack) {
    const errs = [];
    const ac = pack.acoustics || {};
    if (ac.portType === 'triangle') {
      const ch = ac.nDrivers === 2 ? 2 : 1;
      const triPerCh = Math.max(1, Math.min(4, parseInt(ac.triCount) || 4));
      const exp = triPerCh * ch;
      const holes = (pack.baffleHoles || []).filter(h => h.shape === 'triangle');
      const bom = (pack.pieces || []).find(x => x.orient === 'DUTO');
      if (holes.length !== exp) errs.push(`TRI_HOLES_MISMATCH(${holes.length}!=${exp})`);
      if (!bom || bom.qty !== exp) errs.push(`TRI_BOM_MISMATCH(${bom ? bom.qty : 0}!=${exp})`);
    }
    return errs;
  }
});
