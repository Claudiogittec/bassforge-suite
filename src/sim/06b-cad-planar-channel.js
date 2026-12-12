// BassForge 06b: Canal acústico Planar Rear Vent no PGS (Suíte 41)
// Entidade derivada dos painéis existentes (isCutPart=false): nunca entra em
// parts/cutList/nesting/BOM/montagem. Geometria real de seção (X,Y) e percurso (Z)
// usada por G08 (obstrução) e G09 (3 estados) em 06-cad-pgs-3d.js.

// G08 — limiar de obstrução significativa (não de contato): interseção seção×travamento
// abaixo desta área é ruído de contato tangencial, não obstrução funcional do canal.
// ~Ø5,6 mm (área de um círculo de Ø5,6 mm ≈ 24,6 mm²). Heurística auditável e nomeada
// (revisão DeepSeek ffee8217, Ajuste 1) — nunca um literal solto no corpo da função.
const CHANNEL_OBSTRUCTION_MIN_AREA_MM2 = 25;
// G08 — faixa heurística da profundidade do envelope do conjunto do driver atrás do
// baffle (estimativa v1: 1,1 × raio do envelope, limitada a [80, 220] mm). Origem:
// estimativa de engenharia do envelope (cesto + ímã + bobina) — NÃO é norma nem dado
// de catálogo. Fora da faixa, o clamp é diagnosticável (MAGNET_DEPTH_CLAMPED), nunca
// silencioso (Ajuste 3).
const MAGNET_DEPTH_MIN_MM = 80;
const MAGNET_DEPTH_MAX_MM = 220;

function buildPlanarAcousticChannels(ac, dr, g) {
  const out = [];
  const pg = (ac && ac.planarGeom) || null;
  if (!ac || ac.boxType !== 'planar' || !pg || pg.rearMode !== 'vented') return out;
  if (pg.ventTopology !== 'corner4' && pg.ventTopology !== 'bottomSlot') return out;
  if (!(Number(pg.Lv_vent_mm) > 0) || !(Number(pg.Svent_cm2) > 0)) return out;
  const A = g.A, B = g.B, E = g.E, D_ext = g.D_ext, t = g.t, partById = g.partById;
  const nBays = (Math.max(1, parseInt(dr && dr.nDrivers, 10) || 1) >= 2 || ac.hasCenterDiv) ? 2 : 1;
  const bayA = (nBays === 2) ? Math.max(120, (A - t) / 2.0) : A;
  const lvMm = Math.round(Number(pg.Lv_vent_mm));
  const z1 = +(D_ext - t).toFixed(1);
  const z0 = +Math.max(t, z1 - lvMm).toFixed(1);
  const bounds = ids => ids.filter(id => id && !!partById[id]);
  for (let bay = 1; bay <= nBays; bay++) {
    const bx0 = +(bay === 1 ? t : t + bayA + t).toFixed(1);
    const bx1 = +(bx0 + bayA).toFixed(1);
    const by0 = +t, by1 = +(E - t).toFixed(1);
    if (pg.ventTopology === 'corner4') {
      const zl = Math.max(20, Number(pg.Z_leg) || 60);
      const spMm2 = +(0.5 * zl * zl).toFixed(1);
      const dhMm = +(4 * spMm2 / (2 * zl + zl * Math.SQRT2)).toFixed(1);
      const corners = [
        { pts: [[bx0, by0], [bx0 + zl, by0], [bx0, by0 + zl]], yEdge: 'P_BASE' },
        { pts: [[bx1, by0], [bx1 - zl, by0], [bx1, by0 + zl]], yEdge: 'P_BASE' },
        { pts: [[bx0, by1], [bx0 + zl, by1], [bx0, by1 - zl]], yEdge: 'P_TOP' },
        { pts: [[bx1, by1], [bx1 - zl, by1], [bx1, by1 - zl]], yEdge: 'P_TOP' }
      ];
      corners.forEach((cn, ci) => {
        out.push({
          id: `CH_PLANAR_VENT_corner4_B${bay}_C${ci + 1}`,
          kind: 'planar_rear_vent', topology: 'corner4', source: 'panel_defined', isCutPart: false,
          bayIndex: bay, Lv_mm: lvMm, Sp_mm2: spMm2, Dh_mm: dhMm,
          V_air_mm3: +(spMm2 * lvMm).toFixed(1),
          section: cn.pts.map(([px, py]) => ({ x: +px.toFixed(1), y: +py.toFixed(1) })),
          z0_mm: z0, z1_mm: z1,
          boundaryPartIds: bounds(['P_PLANAR_CHAMFER', 'P_SIDES', cn.yEdge, bay === 2 ? 'P_CENTER_DIV' : null])
        });
      });
    } else {
      const slotH = Math.max(15, B - (Number(pg.C4) || Math.round(B * 0.8)) - t);
      const spMm2 = +(bayA * slotH).toFixed(1);
      const dhMm = +(4 * spMm2 / (2 * (bayA + slotH))).toFixed(1);
      out.push({
        id: `CH_PLANAR_VENT_bottomSlot_B${bay}`,
        kind: 'planar_rear_vent', topology: 'bottomSlot', source: 'panel_defined', isCutPart: false,
        bayIndex: bay, Lv_mm: lvMm, Sp_mm2: spMm2, Dh_mm: dhMm,
        V_air_mm3: +(spMm2 * lvMm).toFixed(1),
        section: [
          { x: bx0, y: by0 }, { x: bx1, y: by0 },
          { x: bx1, y: +(by0 + slotH).toFixed(1) }, { x: bx0, y: +(by0 + slotH).toFixed(1) }
        ],
        z0_mm: z0, z1_mm: z1,
        boundaryPartIds: bounds(['P_FRONT_BAFFLE', 'P_BASE', 'P_SIDES', bay === 2 ? 'P_CENTER_DIV' : null])
      });
    }
  }
  return out;
}

// Área da interseção seção-polígono × retângulo XY (Sutherland–Hodgman).
function planarSectionRectArea(section, rx0, ry0, rx1, ry1) {
  let poly = section.map(p => [p.x, p.y]);
  const clip = (pts, inside, intersect) => {
    const res = [];
    for (let i = 0; i < pts.length; i++) {
      const cur = pts[i], prev = pts[(i + pts.length - 1) % pts.length];
      const ci = inside(cur), pi = inside(prev);
      if (ci && pi) res.push(cur);
      else if (pi && !ci) res.push(intersect(prev, cur));
      else if (!pi && ci) { res.push(intersect(prev, cur)); res.push(cur); }
    }
    return res;
  };
  const ix = (a, b, x) => { const s = (x - a[0]) / ((b[0] - a[0]) || 1e-9); return [x, a[1] + s * (b[1] - a[1])]; };
  const iy = (a, b, y) => { const s = (y - a[1]) / ((b[1] - a[1]) || 1e-9); return [a[0] + s * (b[0] - a[0]), y]; };
  poly = clip(poly, p => p[0] >= rx0, (a, b) => ix(a, b, rx0));
  poly = clip(poly, p => p[0] <= rx1, (a, b) => ix(a, b, rx1));
  poly = clip(poly, p => p[1] >= ry0, (a, b) => iy(a, b, ry0));
  poly = clip(poly, p => p[1] <= ry1, (a, b) => iy(a, b, ry1));
  let area = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    area += a[0] * b[1] - b[0] * a[1];
  }
  return Math.abs(area) / 2;
}

// Distância centro→seção: 0 se centro dentro do polígono, senão aresta mais próxima.
function planarSectionPointDist(section, cx, cy) {
  let inside = false;
  let best2 = Infinity;
  for (let i = 0, j = section.length - 1; i < section.length; j = i++) {
    const xi = section[i].x, yi = section[i].y, xj = section[j].x, yj = section[j].y;
    if ((yi > cy) !== (yj > cy) && cx < ((xj - xi) * (cy - yi)) / ((yj - yi) || 1e-9) + xi) inside = !inside;
    const dx = xj - xi, dy = yj - yi;
    const len2 = dx * dx + dy * dy || 1e-9;
    let s = ((cx - xi) * dx + (cy - yi) * dy) / len2;
    s = Math.max(0, Math.min(1, s));
    const ex = xi + s * dx - cx, ey = yi + s * dy - cy;
    best2 = Math.min(best2, ex * ex + ey * ey);
  }
  return inside ? 0 : Math.sqrt(best2);
}

// G08 (41.7): obstrução real do canal por travamento (seção×retângulo) ou pelo conjunto
// do driver atrás do baffle (seção×círculo dia/2, percurso Z do ímã). AABB não é usado:
// triângulo corner4 e furo circular seriam superestimados como quadrados.
// Ajuste 2 (revisão ffee8217): raio dia/2 é o ENVELOPE CONSERVADOR v1 do conjunto do
// driver (cesto + ímã + bobina) — um único cilindro. Roadmap v2: dois cilindros (cesto
// e ímã separados) SOMENTE se aparecer evidência de falso positivo/negativo nos 1.063
// drivers do catálogo; sem evidência, não complicar o v1.
// Ajuste 3 (revisão ffee8217): profundidade do ímã clampada em
// [MAGNET_DEPTH_MIN_MM, MAGNET_DEPTH_MAX_MM] é diagnosticável — cada clamp emite
// {level:'warning', code:'MAGNET_DEPTH_CLAMPED', original_mm, clamped_mm} em
// model.channelDiagnostics.magnetDepthWarnings (refletido no relatório HTML §9).
// O warning NÃO reprova o G08: a validação geométrica prossegue com o envelope clampado.
function planarChannelObstructed(model, parts, t) {
  const channels = Array.isArray(model.acousticChannels) ? model.acousticChannels : [];
  if (!channels.length) return false;
  const tol = 2.0;
  const frontBaffle = (model.parts || []).find(p => p.id === 'P_FRONT_BAFFLE') || null;
  const magnetDepthWarnings = [];
  const drivers = (!frontBaffle) ? [] : (model.cutouts || []).filter(c => c.kind === 'driver').map(c => {
    const r = ((Number(c.dia) || Number(c.flangeDia) || 300) / 2) || 150;
    const originalMm = r * 1.1;
    const magDepth = Math.max(MAGNET_DEPTH_MIN_MM, Math.min(MAGNET_DEPTH_MAX_MM, originalMm));
    if (originalMm < MAGNET_DEPTH_MIN_MM || originalMm > MAGNET_DEPTH_MAX_MM) {
      magnetDepthWarnings.push({
        level: 'warning', code: 'MAGNET_DEPTH_CLAMPED',
        original_mm: +originalMm.toFixed(1), clamped_mm: magDepth
      });
    }
    return {
      cx: t + (Number(c.xInt) || 0), cy: t + (Number(c.yInt) || 0), r,
      z0: frontBaffle.origin[2] - magDepth, z1: frontBaffle.origin[2]
    };
  });
  model.channelDiagnostics = { magnetDepthWarnings };
  for (const ch of channels) {
    const sec = Array.isArray(ch.section) ? ch.section : [];
    if (sec.length < 3 || !Number.isFinite(ch.z0_mm) || !Number.isFinite(ch.z1_mm)) return true;
    const zOverlap = b0 => Math.min(ch.z1_mm, b0[1]) - Math.max(ch.z0_mm, b0[0]) > tol;
    const bounds = new Set(ch.boundaryPartIds || []);
    const battenHit = parts.some(p => {
      if (p.kind !== 'batten' || bounds.has(p.id) || !Array.isArray(p.origin) || !Array.isArray(p.size)) return false;
      if (!zOverlap([p.origin[2], p.origin[2] + p.size[2]])) return false;
      const area = planarSectionRectArea(sec, p.origin[0], p.origin[1], p.origin[0] + p.size[0], p.origin[1] + p.size[1]);
      return area > CHANNEL_OBSTRUCTION_MIN_AREA_MM2;
    });
    if (battenHit) return true;
    const drvHit = drivers.some(dv => zOverlap([dv.z0, dv.z1]) && planarSectionPointDist(sec, dv.cx, dv.cy) < dv.r - 0.5);
    if (drvHit) return true;
  }
  return false;
}

// G09 em 3 estados (Suíte 41): null quando não-Planar (regra clássica de dutos em 06).
function planarG09State(model, channels, partMap, t) {
  const pg = model.planarGeom || null;
  if (!(model.topology === 'planar' || !!pg) || !pg) return null;
  if (pg.rearMode === 'sealed' || pg.ventTopology === 'none') {
    return { pass: channels.length === 0, detail: 'Planar selada — sem ventilação traseira' };
  }
  const topoOk = (pg.style === 'triangle' && pg.ventTopology === 'corner4') || (pg.style === 'square' && pg.ventTopology === 'bottomSlot');
  const bays = channels.length ? Math.max(...channels.map(c => Number(c.bayIndex) || 1)) : 0;
  const expectedQty = pg.ventTopology === 'corner4' ? 4 * bays : bays;
  const spSumCm2 = channels.reduce((s, c) => s + (Number(c.Sp_mm2) || 0), 0) / 100.0;
  const spOk = channels.length > 0 && Math.abs(spSumCm2 - (Number(pg.Svent_cm2) || 0)) <= 0.6;
  const lvOk = channels.length > 0 && channels.every(c => Number.isFinite(c.Lv_mm) && c.Lv_mm > t && Math.abs(c.Lv_mm - (Number(pg.Lv_vent_mm) || 0)) <= 0.51);
  const boundaryOk = channels.length > 0 && channels.every(c => (c.boundaryPartIds || []).length > 0 && c.boundaryPartIds.every(id => !!partMap[id]));
  const qtyOk = bays >= 1 && channels.length === expectedQty;
  return {
    pass: !!(topoOk && qtyOk && spOk && lvOk && boundaryOk),
    detail: `Planar ventilada — ${pg.ventTopology}: ${channels.length} canal(is) derivado(s) dos painéis existentes (Lv=${pg.Lv_vent_mm}mm, Sp_total=${spSumCm2.toFixed(1)}cm²)`
  };
}
