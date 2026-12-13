// Topologia: Band-Pass 4ª Ordem (BP4)
registerTopologySpec({
  id: 'bp4',
  label: 'Band-Pass 4ª Ordem',
  capabilities: {
    hasPorts: true,
    allowedPortTypes: ['round', 'flared', 'slot_wall'],
    blockedPortTypes: ['triangle'],
    supportsTrapezoid: true,
    supportsCenterDiv: false,
    supportsBracing: true
  },
  sanitizeState() {
    const pEl = document.getElementById('portType');
    if (pEl && pEl.value === 'triangle') pEl.value = 'round';
  },
  auditPack(pack) {
    const errs = [];
    const ac = pack.acoustics || {};
    const dm = pack.dimensions || {};
    if (ac.portType === 'triangle') errs.push('BP4_TRIANGLE_FORBIDDEN');
    const p1 = (pack.geometry && pack.geometry.parts || []).find(x => x.id === 'P_PORT_1');
    if (p1 && p1.axis === '-Y' && !p1.bpTopRound && p1.origin[1] + p1.size[1] > dm.E_ext - dm.t + 0.6) {
      errs.push('BP4_PORT_OVERLAPS_TOP');
    }
    return errs;
  }
});
