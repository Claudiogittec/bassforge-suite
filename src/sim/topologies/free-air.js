// Topologia: Free-Air (Baffle Infinito)
registerTopologySpec({
  id: 'free-air',
  label: 'Free-Air',
  capabilities: {
    hasPorts: false,
    allowedPortTypes: [],
    supportsTrapezoid: false,
    supportsCenterDiv: false,
    supportsBracing: false
  },
  sanitizeState() {
    const shEl = document.getElementById('wlShape');
    if (shEl && shEl.value !== 'rectangular') shEl.value = 'rectangular';
  },
  auditPack(pack) {
    const errs = [];
    const ports = (pack.pieces || []).filter(x => x.kind === 'port');
    const divs = (pack.pieces || []).filter(x => x.kind === 'divider');
    const pHoles = (pack.baffleHoles || []).filter(h => h.kind === 'port');
    if (ports.length > 0) errs.push(`FREE_AIR_HAS_PORTS(${ports.length})`);
    if (divs.length > 0) errs.push(`FREE_AIR_HAS_DIVIDERS(${divs.length})`);
    if (pHoles.length > 0) errs.push(`FREE_AIR_HAS_PORT_HOLES(${pHoles.length})`);
    return errs;
  }
});
