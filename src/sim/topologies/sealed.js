// Topologia: Caixa Selada (2ª Ordem)
registerTopologySpec({
  id: 'sealed',
  label: 'Selada',
  capabilities: {
    hasPorts: false,
    allowedPortTypes: [],
    supportsTrapezoid: true,
    supportsCenterDiv: true,
    supportsBracing: true
  },
  sanitizeState() {
    // Selada não utiliza dutos; nenhum ajuste de portType é necessário
  },
  auditPack(pack) {
    const errs = [];
    const ac = pack.acoustics || {};
    const ports = (pack.pieces || []).filter(x => x.kind === 'port');
    const pHoles = (pack.baffleHoles || []).filter(h => h.kind === 'port');
    const chs = (pack.geometry && pack.geometry.acousticChannels) || [];
    if (ports.length > 0) errs.push(`SEALED_HAS_PORTS(${ports.length})`);
    if (pHoles.length > 0) errs.push(`SEALED_HAS_PORT_HOLES(${pHoles.length})`);
    if (chs.length > 0) errs.push(`SEALED_HAS_CHANNELS(${chs.length})`);
    if (ac.nDrivers === 2 && !(pack.pieces || []).some(x => x.orient === 'CENTER_DIV')) {
      errs.push('SEALED_2SUB_MISSING_CENTER_DIV');
    }
    return errs;
  }
});
