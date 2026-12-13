// BassForge Topology Registry (Fase 2 — Fonte Única de Contratos por Topologia)
const BF_TOPOLOGIES = Object.create(null);

function registerTopologySpec(spec) {
  if (!spec || !spec.id) throw new Error('registerTopologySpec: spec.id obrigatório');
  BF_TOPOLOGIES[spec.id] = spec;
  return spec;
}

function getTopologySpec(boxType) {
  return BF_TOPOLOGIES[boxType] || BF_TOPOLOGIES['bass-reflex'] || null;
}

function listTopologySpecs() {
  const order = ['free-air', 'sealed', 'bass-reflex', 'bp4', 'bp6', 'planar'];
  return order.map(id => BF_TOPOLOGIES[id]).filter(Boolean);
}

function sanitizeTopologyState(boxType, ctx) {
  const spec = getTopologySpec(boxType);
  if (spec && typeof spec.sanitizeState === 'function') {
    spec.sanitizeState(ctx || {});
  }
}

function auditTopologyPack(pack) {
  if (!pack || !pack.acoustics) return ['PACK_MISSING'];
  const spec = getTopologySpec(pack.acoustics.boxType);
  if (!spec || typeof spec.auditPack !== 'function') return [];
  return spec.auditPack(pack) || [];
}
