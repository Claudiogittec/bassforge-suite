// Topologia: Band-Pass 6ª Ordem Paralela (BP6)
registerTopologySpec({
  id: 'bp6',
  label: 'Band-Pass 6ª Ordem',
  capabilities: {
    hasPorts: true,
    allowedPortTypes: ['round', 'flared', 'slot_wall'],
    blockedPortTypes: ['triangle'],
    supportsTrapezoid: true,
    supportsCenterDiv: false,
    supportsBracing: true,
    dualRearPort: true
  },
  sanitizeState() {
    const pEl = document.getElementById('portType');
    if (pEl && pEl.value === 'triangle') pEl.value = 'round';
    const nDrv = parseInt(document.getElementById('simNumDrivers')?.value) || 1;
    const nVrEl = document.getElementById('numDuctsVr');
    if (nDrv === 2 && nVrEl) {
      const cur = Math.max(1, parseInt(nVrEl.value) || 1);
      if (cur % 2 !== 0) nVrEl.value = String(cur + 1);
    }
  },
  auditPack(pack) {
    const errs = [];
    const ac = pack.acoustics || {};
    const dm = pack.dimensions || {};
    if (ac.portType === 'triangle') errs.push('BP6_TRIANGLE_FORBIDDEN');
    for (const pid of ['P_PORT_1', 'P_PORT_REAR']) {
      const pp = (pack.geometry && pack.geometry.parts || []).find(x => x.id === pid);
      if (pp && pp.axis === '-Y' && !pp.bpTopRound && pp.origin[1] + pp.size[1] > dm.E_ext - dm.t + 0.6) {
        errs.push(`BP6_${pid}_OVERLAPS_TOP`);
      }
    }
    if (ac.nDrivers === 2 && ac.portType !== 'slot_wall') {
      const vrBom = ((pack.pieces || []).find(x => x.orient === 'DUTO VR') || {}).qty || 0;
      if (vrBom > 0 && vrBom % 2 !== 0) errs.push(`BP6_2SUB_VR_ODD(${vrBom})`);
    }
    return errs;
  }
});
