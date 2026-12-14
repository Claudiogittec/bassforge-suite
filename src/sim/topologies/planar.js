// Topologia: Planar Horn (TMM / ABCD 1D · Quadrada ou Triângulo)
registerTopologySpec({
  id: 'planar',
  label: 'Planar Horn',
  capabilities: {
    hasPorts: false,
    hasRearVent: true,
    allowedStyles: ['square', 'triangle', 'round'],
    allowedRearModes: ['vented', 'sealed'],
    supportsTrapezoid: true,
    supportsCenterDiv: true,
    supportsBracing: true
  },
  sanitizeState() {
    const stEl = document.getElementById('wlPlanarStyle');
    if (stEl && stEl.value !== 'square' && stEl.value !== 'triangle' && stEl.value !== 'round') stEl.value = 'square';
    const rmEl = document.getElementById('wlPlanarRearMode');
    if (rmEl && rmEl.value !== 'vented' && rmEl.value !== 'sealed') rmEl.value = 'vented';
  },
  auditPack(pack) {
    const errs = [];
    const ac = pack.acoustics || {};
    const pg = ac.planarGeom || null;
    if (pg && pg.rearMode === 'sealed') {
      const ports = (pack.pieces || []).filter(x => x.kind === 'port');
      const chs = (pack.geometry && pack.geometry.acousticChannels) || [];
      const pHoles = (pack.baffleHoles || []).filter(h => h.kind === 'port');
      if (ports.length > 0) errs.push(`PLANAR_SEALED_HAS_PORTS(${ports.length})`);
      if (chs.length > 0) errs.push(`PLANAR_SEALED_HAS_CHANNELS(${chs.length})`);
      if (pHoles.length > 0) errs.push(`PLANAR_SEALED_HAS_HOLES(${pHoles.length})`);
      if ((pg.Z_leg || 0) !== 0) errs.push(`PLANAR_SEALED_ZLEG_NONZERO(${pg.Z_leg})`);
    }
    return errs;
  }
});
