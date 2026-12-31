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
  const fpOriginZ = (partById && partById.P_FRONT_BAFFLE && Array.isArray(partById.P_FRONT_BAFFLE.origin))
    ? Number(partById.P_FRONT_BAFFLE.origin[2])
    : NaN;
  const z1 = +(Number.isFinite(fpOriginZ) ? fpOriginZ : (D_ext - t)).toFixed(1);
  const slotHForZ = Math.max(15, B - (Number(pg.C4) || Math.round(B * 0.8)) - t);
  const z0 = (pg.lBend && pg.lBend.active)
    ? +Math.max(t + slotHForZ, z1 - Number(pg.lBend.l1Mm || lvMm)).toFixed(1)
    : +Math.max(t, z1 - lvMm).toFixed(1);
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
      const isTopSlot = (pg.slotPos === 'top');
      const sy0 = isTopSlot ? +(by1 - slotH).toFixed(1) : by0;
      const sy1 = isTopSlot ? by1 : +(by0 + slotH).toFixed(1);
      const spMm2 = +(bayA * slotH).toFixed(1);
      const dhMm = +(4 * spMm2 / (2 * (bayA + slotH))).toFixed(1);
      const chObj = {
        id: `CH_PLANAR_VENT_${isTopSlot ? 'topSlot' : 'bottomSlot'}_B${bay}`,
        kind: 'planar_rear_vent', topology: 'bottomSlot', source: 'panel_defined', isCutPart: false,
        bayIndex: bay, Lv_mm: lvMm, Sp_mm2: spMm2, Dh_mm: dhMm,
        V_air_mm3: +(spMm2 * lvMm).toFixed(1),
        section: [
          { x: bx0, y: sy0 }, { x: bx1, y: sy0 },
          { x: bx1, y: sy1 }, { x: bx0, y: sy1 }
        ],
        z0_mm: z0, z1_mm: z1,
        boundaryPartIds: bounds(['P_FRONT_BAFFLE', isTopSlot ? 'P_TOP' : 'P_BASE', 'P_SIDES', bay === 2 ? 'P_CENTER_DIV' : null])
      };
      if (pg.lBend && pg.lBend.active) chObj.lBend = pg.lBend;
      out.push(chObj);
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
  if (pg.ventTopology === 'round') {
    const roundOk = (Number(pg.Lv_vent_mm) || 0) > t && channels.length === 0;
    return { pass: roundOk, detail: `Planar ventilada — round: duto redondo no baffle (Lv=${pg.Lv_vent_mm}mm, Sp=${pg.Svent_cm2}cm²)` };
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

function bfResolvePlanarDiv3d(p, ac, dm) {
  const pg = (ac && ac.planarGeom) || {};
  const c4Val = pg.C4 ? pg.C4 : (dm.B * 0.80);
  const isTop = (pg.slotPos === 'top');
  const divY = isTop ? Math.min(dm.E - 2 * dm.t, dm.t + c4Val) : Math.max(dm.t, dm.E - dm.t - c4Val - dm.t);
  const planarOff = (Number.isFinite(ac.portOffsetMm) && ac.portOffsetMm < 0) ? ac.portOffsetMm : 0;
  const lb = pg.lBend || {};
  const slotClear = Math.max(15, lb.clearBackMm || (dm.B - c4Val - dm.t));
  const zBaffleBack = dm.t + dm.D + planarOff;
  const zR1 = +Math.max(dm.t + slotClear, zBaffleBack - (lb.l1Mm || p.h)).toFixed(1);
  if (p.orient === 'PLANAR_DIV_R1') {
    const l2Y = Math.min(p.h, Math.max(10, dm.B - slotClear - dm.t));
    const r1Y = isTop ? Math.max(dm.t, divY - l2Y) : +(divY + dm.t).toFixed(1);
    return { id: 'P_PLANAR_DIV_R1', origin: [dm.t, +r1Y.toFixed(1), zR1], size: [p.w, +l2Y.toFixed(1), dm.t], frontFace: '+Z' };
  }
  const divZ = (lb.active && lb.l1Mm > 0) ? zR1 : +Math.max(dm.t + 40, zBaffleBack).toFixed(1);
  const divEnd = +(dm.D_ext + planarOff).toFixed(1);
  const divLen = Math.max(20, +(divEnd - divZ).toFixed(1));
  return { id: 'P_PLANAR_DIV', origin: [dm.t, +divY.toFixed(1), divZ], size: [p.w, dm.t, divLen], frontFace: isTop ? '-Y' : '+Y' };
}

/** Desenha o Nesting 2D real das peças na chapa MDF 2750×1830 mm. */
function drawWoodlockNesting2D(pack, targetCanvas) {
  const cv = targetCanvas || document.getElementById('woodlockCanvas');
  if (!cv || !pack) return;
  const geom = pack.geometry || buildPgsGeometryModel(pack);
  const nest = geom.manufacturing.sheetLayout;
  const ctx = cv.getContext('2d');
  const dpr = targetCanvas ? 1 : (window.devicePixelRatio || 1);
  const w = targetCanvas ? (targetCanvas.width || 920) : (cv.clientWidth || 500);
  const h = targetCanvas ? (targetCanvas.height || 360) : (cv.clientHeight || 290);
  if (!targetCanvas) {
    cv.width = w * dpr;
    cv.height = h * dpr;
    ctx.scale(dpr, dpr);
  }
  ctx.fillStyle = '#060911';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 11px var(--font)';
  const sheetNote = nest.sheetsCount > 1 ? ` (exibindo chapa 1/${nest.sheetsCount})` : '';
  ctx.fillText(`CHAPA MDF ${nest.sheetW}×${nest.sheetH} mm (Kerf ${nest.kerfMm}mm) — ${nest.sheetsCount} chapa(s)${sheetNote} · Aproveitamento: ${nest.utilizationPct}%`, 12, 17);

  const pad = 16;
  const sc = Math.min((w - 2 * pad) / nest.sheetW, (h - 40) / nest.sheetH);
  const swPx = nest.sheetW * sc;
  const shPx = nest.sheetH * sc;
  const x0 = (w - swPx) / 2;
  const y0 = 26;

  ctx.fillStyle = 'rgba(30, 41, 59, 0.55)';
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 1.4;
  ctx.fillRect(x0, y0, swPx, shPx);
  ctx.strokeRect(x0, y0, swPx, shPx);

  const dmNest = pack.dimensions || {};
  const isTrapNest = (dmNest.shape === 'trapezoidal' || ((dmNest.D_bot || 0) - (dmNest.C_top || 0)) > 0.5);
  const cTopNest = Number(dmNest.C_top) || 0, dBotNest = Number(dmNest.D_bot) || 0;
  const shortNestLbl = pl => {
    const id = String(pl.partId || pl.id || '');
    if (id === 'P_BASE') return 'BASE';
    if (id === 'P_TOP') return 'CIMA';
    if (id === 'P_FRONT_BAFFLE') return 'FRENTE';
    if (id === 'P_REAR') return 'TRÁS';
    if (id === 'P_SIDES') return 'LAT.';
    if (id === 'P_CENTER_DIV' || id.startsWith('P_BP_DIVIDER')) return 'DIV.';
    if (pl.kind === 'port') return 'DUTO';
    if (pl.kind === 'batten') return 'TRAVA';
    return '';
  };
  (nest.placements || []).filter(pl => pl.sheetIdx === 0).forEach(pl => {
    const rx = x0 + pl.x * sc;
    const ry = y0 + pl.y * sc;
    const rw = pl.w * sc;
    const rh = pl.h * sc;
    const stroke = pl.kind === 'port' ? '#fb923c' : (pl.kind === 'divider' ? '#c4b5fd' : (pl.kind === 'batten' ? '#a78bfa' : '#38bdf8'));
    const fill = pl.kind === 'port' ? 'rgba(249,115,22,0.25)' : (pl.kind === 'divider' ? 'rgba(139,92,246,0.28)' : 'rgba(56,189,248,0.18)');
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.2;
    ctx.fillRect(rx, ry, rw, rh);
    ctx.strokeRect(rx, ry, rw, rh);
    const pid = String(pl.partId || pl.id || '');
    if (isTrapNest && dBotNest > cTopNest + 0.5 && (pid === 'P_SIDES' || pid === 'P_CENTER_DIV' || pid.startsWith('P_BP_DIVIDER'))) {
      const ratio = cTopNest / dBotNest;
      ctx.save();
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      if (pl.w >= pl.h) {
        const dxCut = rw * (1 - ratio);
        ctx.moveTo(rx, ry + rh);
        ctx.lineTo(rx + dxCut, ry);
      } else {
        const dyCut = rh * (1 - ratio);
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx + rw, ry + dyCut);
      }
      ctx.stroke();
      ctx.restore();
    }
    if (rw > 34 && rh > 16) {
      ctx.fillStyle = '#f8fafc';
      ctx.font = '8.5px var(--mono)';
      const lbl = shortNestLbl(pl);
      if (lbl && rh > 28) {
        ctx.fillText(lbl, rx + 3, ry + 11);
        ctx.fillStyle = '#cbd5e1';
        ctx.fillText(`${pl.w.toFixed(0)}×${pl.h.toFixed(0)}`, rx + 3, ry + 22);
      } else {
        ctx.fillText(`${lbl ? lbl + ' ' : ''}${pl.w.toFixed(0)}×${pl.h.toFixed(0)}`, rx + 3, ry + 11);
      }
    }
  });
}

/**
 * Desenha Planificação de Peças 2D (Cut-Plan) com quantidades (1x/2x/4x) e cotas reais.
 */
function drawWoodlockCutPlan2D(pack, targetCanvas) {
  if (!pack) return;
  const setup = initWoodlockCanvas(targetCanvas, 500, 290);
  if (!setup) return;
  const { ctx, w, h } = setup;

  const dmPlan = pack.dimensions || {};
  const isTrapPlan = (dmPlan.shape === 'trapezoidal' || ((dmPlan.D_bot || 0) - (dmPlan.C_top || 0)) > 0.5);
  const cTopPlan = Number(dmPlan.C_top) || 0, dBotPlan = Number(dmPlan.D_bot) || 0;
  const angPlan = Number(dmPlan.angle) || 0;
  const items = (pack.pieces || []).filter(p => p.w > 0 && p.h > 0);
  const cols = Math.min(4, Math.max(2, Math.ceil(items.length / 2)));
  const rows = Math.max(1, Math.ceil(items.length / cols));
  const cellW = (w - 24) / cols;
  const cellH = (h - 36) / rows;
  const maxDim = Math.max(1, ...items.map(p => Math.max(p.w, p.h)));

  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 11px var(--font)';
  ctx.fillText(`PLANIFICAÇÃO DE PEÇAS (${items.length} tipos · MDF ${pack.dimensions.t} mm)`, 12, 17);

  items.forEach((p, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const x0 = 12 + col * cellW;
    const y0 = 26 + row * cellH;
    const maxW = cellW - 24;
    const maxH = cellH - 42;
    const sc = Math.min(maxW / maxDim, maxH / maxDim) * 1.15;
    const isTrapPoly = isTrapPlan && dBotPlan > cTopPlan + 0.5 && (p.orient === 'LADO ESQ/DIR' || p.orient === 'LATERAL' || p.orient === 'CENTER_DIV' || String(p.orient || '').startsWith('DIVISÓRIA'));
    const drawW = isTrapPoly ? p.h : p.w;
    const drawH = isTrapPoly ? p.w : p.h;
    const rw = Math.max(22, Math.min(maxW, drawW * sc));
    const rh = Math.max(16, Math.min(maxH, drawH * sc));
    const rx = x0 + (cellW - rw) / 2;
    const ry = y0 + (cellH - 30 - rh) / 2;
    const topRatio = isTrapPoly ? Math.max(0.25, Math.min(1, cTopPlan / dBotPlan)) : 1;
    const xTopLeft = isTrapPoly ? (rx + rw * (1 - topRatio)) : rx;

    const stroke = p.kind === 'port' ? '#fb923c' : (p.kind === 'divider' ? '#c4b5fd' : (p.kind === 'batten' ? '#a78bfa' : '#38bdf8'));
    const fill = p.kind === 'port' ? 'rgba(249,115,22,0.18)' : (p.kind === 'divider' ? 'rgba(139,92,246,0.22)' : 'rgba(56,189,248,0.12)');
    const isOctFront = (p.orient === 'FRENTE' && (p.bev || 0) >= 44 && p.w > 0 && p.h > 0);
    let octCutPx = 0;
    if (isOctFront) {
      const th0 = (pack.validation && Array.isArray(pack.validation.holes))
        ? pack.validation.holes.find(h => h.shape === 'triangle' && h.triA > 0) : null;
      const cutMm = th0 ? (th0.triA + (p.t || 18) * Math.SQRT2)
        : ((pack.acoustics && pack.acoustics.planarGeom && pack.acoustics.planarGeom.Z_leg) || (Math.min(p.w, p.h) * (1 - Math.SQRT1_2)));
      octCutPx = Math.min(rw, rh) * Math.min(0.42, cutMm / Math.max(1, Math.min(p.w, p.h)));
    }
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    if (isTrapPoly) {
      ctx.moveTo(xTopLeft, ry);
      ctx.lineTo(rx + rw, ry);
      ctx.lineTo(rx + rw, ry + rh);
      ctx.lineTo(rx, ry + rh);
      ctx.closePath();
    } else if (isOctFront && octCutPx > 2) {
      ctx.moveTo(rx + octCutPx, ry);
      ctx.lineTo(rx + rw - octCutPx, ry);
      ctx.lineTo(rx + rw, ry + octCutPx);
      ctx.lineTo(rx + rw, ry + rh - octCutPx);
      ctx.lineTo(rx + rw - octCutPx, ry + rh);
      ctx.lineTo(rx + octCutPx, ry + rh);
      ctx.lineTo(rx, ry + rh - octCutPx);
      ctx.lineTo(rx, ry + octCutPx);
      ctx.closePath();
    } else {
      ctx.rect(rx, ry, rw, rh);
    }
    ctx.fill();
    ctx.stroke();

    if (!isTrapPoly && !isOctFront && (p.bev || 0) > 0.1) {
      ctx.save();
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(rx + 2, ry + 6);
      ctx.lineTo(rx + rw - 2, ry + 6);
      ctx.stroke();
      ctx.restore();
    }

    const isHoledPanel = p.kind !== 'port' && p.kind !== 'batten' && ['FRENTE', 'DIVISÓRIA', 'DIVISÓRIA_1', 'DIVISÓRIA_2', 'CIMA', 'LADO ESQ/DIR', 'LATERAL'].includes(p.orient);
    if (isHoledPanel && pack.validation && Array.isArray(pack.validation.holes) && p.w > 0 && p.h > 0) {
      const panelHoles = pack.validation.holes.filter(h => {
        if (p.orient === 'FRENTE') return (!h.panel || h.panel === 'frontal') && h.portRouting !== 'side_firing';
        if (p.orient === 'DIVISÓRIA') return h.panel === 'divisoria';
        if (p.orient === 'DIVISÓRIA_1') return h.panel === 'divisoria_1';
        if (p.orient === 'DIVISÓRIA_2') return h.panel === 'divisoria_2';
        if (p.orient === 'CIMA') return h.panel === 'topo';
        if (p.orient === 'LADO ESQ/DIR' || p.orient === 'LATERAL') return h.panel === 'lateral_dir' || h.portRouting === 'side_firing';
        return false;
      });
      if (panelHoles.length > 0) {
        const refW = Math.max(1, p.w);
        const refH = Math.max(1, p.h);
        ctx.save();
        ctx.beginPath();
        ctx.rect(rx, ry, rw, rh);
        ctx.clip();
        ctx.strokeStyle = '#38a3d1';
        ctx.fillStyle = 'rgba(6, 9, 15, 0.72)';
        ctx.lineWidth = 1.1;
        for (const h of panelHoles) {
          if (h.shape === 'triangle' && h.triA > 0 && h.triB > 0) {
            if (isOctFront) continue;
            const ta = (h.triA / refW) * rw;
            const tb = (h.triB / refH) * rh;
            const xL = rx + ((Number.isFinite(h.x0) ? h.x0 : 0) / refW) * rw;
            const xR = rx + ((Number.isFinite(h.x1) ? h.x1 : refW) / refW) * rw;
            const ci = h.cornerIdx || 0;
            const pts = ci === 0 ? [[xL, ry + rh], [xL + ta, ry + rh], [xL, ry + rh - tb]]
              : (ci === 1 ? [[xR, ry + rh], [xR - ta, ry + rh], [xR, ry + rh - tb]]
                : (ci === 2 ? [[xL, ry], [xL + ta, ry], [xL, ry + tb]]
                  : [[xR, ry], [xR - ta, ry], [xR, ry + tb]]));
            ctx.beginPath();
            ctx.moveTo(pts[0][0], pts[0][1]);
            ctx.lineTo(pts[1][0], pts[1][1]);
            ctx.lineTo(pts[2][0], pts[2][1]);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            continue;
          }
          const loc = resolveCutPieceHoleLocal(pack, p, h);
          if (!loc || !loc.inPiece || loc.splitSide === 'right') continue;
          const hx = rx + (loc.x / refW) * rw;
          const hy = ry + rh - (loc.y / refH) * rh;
          if (h.shape === 'round' && h.dia > 0) {
            const rPx = Math.max(2, ((h.dia / 2) / refW) * rw);
            ctx.beginPath();
            ctx.arc(hx, hy, Math.min(rPx, rw * 0.48, rh * 0.48), 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          } else if (h.shape === 'slot' && loc.drawW > 0 && loc.drawH > 0) {
            const sw = Math.max(3, (loc.drawW / refW) * rw);
            const sh = Math.max(3, (loc.drawH / refH) * rh);
            ctx.fillRect(hx - sw / 2, hy - sh / 2, sw, sh);
            ctx.strokeRect(hx - sw / 2, hy - sh / 2, sw, sh);
          }
        }
        ctx.restore();
      }
    }

    ctx.textAlign = 'left';
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 10.5px var(--mono)';
    ctx.fillText(`${p.qty}x`, (isTrapPoly ? xTopLeft : rx) + 4, ry + 13);
    if ((p.bev || 0) > 0.1 || isTrapPoly) {
      ctx.fillStyle = '#fbbf24';
      ctx.font = '9.5px var(--mono)';
      if (rw < 56) {
        ctx.textAlign = 'center';
        ctx.fillText(`∠${(p.bev || angPlan).toFixed(0)}°`, rx + rw / 2, ry - 4);
      } else {
        ctx.textAlign = 'right';
        ctx.fillText(`∠${(p.bev || angPlan).toFixed(0)}°`, rx + rw - 4, ry + 13);
      }
    }

    const cxCell = x0 + cellW / 2;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '10.5px var(--font)';
    const cleanName = p.name.replace(/\s*\(Int.*?\)/g, '').replace(/\s*\[.*?\]/g, '').trim();
    const shortName = cleanName.length > 26 ? cleanName.slice(0, 25) + '…' : cleanName;
    ctx.fillText(shortName, cxCell, y0 + cellH - 16);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '10px var(--mono)';
    const dimTxt = isTrapPoly
      ? `C=${cTopPlan.toFixed(0)} / D=${dBotPlan.toFixed(0)} × B=${p.w.toFixed(0)} mm`
      : `${p.w.toFixed(0)}×${p.h.toFixed(0)} mm`;
    ctx.fillText(dimTxt, cxCell, y0 + cellH - 4);
  });
  ctx.textAlign = 'left';
}

// Helpers de renderização 3D opaca (iluminação 2 pontos + sombra de contato no piso)
function bfShadeFace3D(base, nx, ny, nz, cy, sy, cp, sp, alpha, isOpaque) {
  const rnx = nx * cy - nz * sy;
  const rnz1 = nx * sy + nz * cy;
  const rny = ny * cp - rnz1 * sp;
  const rnz = ny * sp + rnz1 * cp;
  if (!isOpaque) {
    const dot = Math.max(0, Math.min(1, rnx * 0.45 + rny * 0.72 + rnz * 0.53));
    const lum = 0.44 + 0.56 * dot;
    return `rgba(${Math.round(base[0] * lum)},${Math.round(base[1] * lum)},${Math.round(base[2] * lum)},${alpha})`;
  }
  const key = Math.max(0, rnx * 0.48 + rny * 0.76 + rnz * 0.44);
  const fill = Math.max(0, rnx * -0.55 + rny * 0.25 + rnz * 0.40);
  const hemi = 0.5 + 0.5 * ny;
  const lum = Math.max(0.38, Math.min(1.06, 0.36 + 0.46 * key + 0.16 * fill + 0.14 * hemi));
  return `rgb(${Math.min(255, Math.round(base[0] * lum))},${Math.min(255, Math.round(base[1] * lum))},${Math.min(255, Math.round(base[2] * lum))})`;
}

function bfApplyAoRgb(rgb, factor) {
  if (factor >= 0.999) return rgb;
  return [Math.round(rgb[0] * factor), Math.round(rgb[1] * factor), Math.round(rgb[2] * factor)];
}

function bfDrawGroundShadow3D(ctx, project, F, D, active) {
  if (!active) return;
  const pads = [
    { p: 18, a: 0.30 },
    { p: 6, a: 0.24 }
  ];
  pads.forEach(({ p, a }) => {
    const pts = [project(-p, -2, -p), project(F + p, -2, -p), project(F + p, -2, D + p), project(-p, -2, D + p)];
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < 4; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.fillStyle = `rgba(0,0,0,${a})`;
    ctx.fill();
  });
}

// Orbit 3D por toque (1 dedo = girar, 2 dedos = pinça/zoom, toque duplo = reset)
function bfBindTouchOrbit3D(cv, getState, onChange, onReset) {
  if (!cv || typeof cv.addEventListener !== 'function') return;
  if (cv.style) cv.style.touchAction = 'none';
  let lx = 0, ly = 0, pinchDist = 0, lastTap = 0;
  cv.addEventListener('touchstart', e => {
    const st = getState();
    if (!st || !st.active) return;
    e.preventDefault();
    if (e.touches.length === 1) {
      const now = Date.now();
      if (now - lastTap < 300 && typeof onReset === 'function') onReset();
      lastTap = now;
      lx = e.touches[0].clientX; ly = e.touches[0].clientY; pinchDist = 0;
    } else if (e.touches.length === 2) {
      pinchDist = Math.hypot(e.touches[1].clientX - e.touches[0].clientX, e.touches[1].clientY - e.touches[0].clientY);
    }
  }, { passive: false });
  cv.addEventListener('touchmove', e => {
    const st = getState();
    if (!st || !st.active) return;
    e.preventDefault();
    if (e.touches.length === 1) {
      const dx = e.touches[0].clientX - lx, dy = e.touches[0].clientY - ly;
      lx = e.touches[0].clientX; ly = e.touches[0].clientY;
      onChange({
        yaw: st.yaw + dx * 0.0095,
        pitch: Math.max(-1.35, Math.min(1.35, st.pitch + dy * 0.0095)),
        zoom: st.zoom
      });
    } else if (e.touches.length === 2 && pinchDist > 5) {
      const d = Math.hypot(e.touches[1].clientX - e.touches[0].clientX, e.touches[1].clientY - e.touches[0].clientY);
      const z = Math.max(0.55, Math.min(2.5, st.zoom * (d / pinchDist)));
      pinchDist = d;
      onChange({ yaw: st.yaw, pitch: st.pitch, zoom: z });
    }
  }, { passive: false });
  const endTouch = e => {
    pinchDist = 0;
    if (e.touches && e.touches.length === 1) {
      lx = e.touches[0].clientX; ly = e.touches[0].clientY;
    }
  };
  cv.addEventListener('touchend', endTouch);
  cv.addEventListener('touchcancel', endTouch);
}

function bfResolveRoundDuct3d(ac, p, t, D_ext, portOff) {
  const rp = ac && ac.portRoutePlan;
  const zEnd = D_ext + portOff;
  if (ac && ac.portRouting === 'l_bend' && rp && Number(rp.l2Mm) >= 10) {
    const r = Math.max(10, (Number(p.w) || 100) * 0.5);
    const l1 = Math.max(t, Number(rp.l1Mm) || p.h);
    const rElb = Math.max(r * 1.15, Number(rp.rElbow) || r * 1.6);
    const zStart = Math.max(t + rElb + r, zEnd - l1);
    const lenZ = Math.max(10, zEnd - zStart);
    return { zStart: +zStart.toFixed(1), lenZ: +lenZ.toFixed(1) };
  }
  return { zStart: +Math.max(t, zEnd - p.h).toFixed(1), lenZ: p.h };
}

function bfResolveSlotL2Part(ac, p, pack, t, F, E, A, B, D_ext, portOff, trapInfo) {
  const isH = (ac.slotOrient !== 'vertical');
  const rp = ac.portRoutePlan || {};
  const l1Eff = Math.max(t, Number(rp.l1Mm) || p.h);
  const slotHole = (pack.baffleHoles || []).find(hl => hl.kind === 'port' && hl.shape === 'slot');
  const slotClear = Number(rp.clearBackMm) || (isH ? (slotHole && slotHole.h ? slotHole.h : 55) : (slotHole && slotHole.w ? slotHole.w : 60));
  const isTrap = !!(trapInfo && trapInfo.isTrap && (trapInfo.D - trapInfo.C) > 0.5);
  const dSlope = isTrap ? Math.max(0, trapInfo.D - trapInfo.C) : 0;
  const hypT = isTrap ? Math.hypot(B, dSlope) : B;
  const cosA = isTrap ? Math.max(0.5, B / hypT) : 1;
  const hZ = slotClear / cosA;
  const tZ = p.t / cosA;
  const zBackAt = y => t + dSlope * Math.max(0, Math.min(1, (y - t) / Math.max(1, B)));
  const zL2 = +Math.max(t + slotClear, Math.min(D_ext - t - p.t, D_ext + portOff - l1Eff)).toFixed(1);
  const extraMeta = {};
  let origin, size;
  if (isH) {
    const sh = slotHole && slotHole.h ? slotHole.h : 55;
    const maxL2Y = Math.max(10, B - sh - p.t);
    const l2Y = Math.min(p.h, maxL2Y);
    const sx = (p.qty === 2 && ac.hasCenterDiv)
      ? t
      : (slotHole && Number.isFinite(slotHole.xInt)
          ? Math.max(t, Math.min(F - t - p.w, t + slotHole.xInt - p.w / 2))
          : t);
    if (p.qty === 2 && ac.hasCenterDiv) extraMeta.splitByCenterDiv = { xLeft: t, xRight: +(t + p.w + t).toFixed(1) };
    if (isTrap) {
      const y0 = +(t + sh).toFixed(1);
      const y1 = +Math.min(E - t - 4, y0 + l2Y * cosA).toFixed(1);
      const zBot = +(zBackAt(y0) + hZ).toFixed(1);
      const zTop = +(zBackAt(y1) + hZ).toFixed(1);
      origin = [+sx.toFixed(1), y0, zBot];
      size = [p.w, +Math.max(10, y1 - y0).toFixed(1), +Math.max(tZ, (zTop + tZ) - zBot).toFixed(1)];
      extraMeta.slotL2Trap = { y0, y1, zBackBot: zBot, zBackTop: zTop, tZ: +tZ.toFixed(2), angDeg: trapInfo.angle || 0, clearMm: +slotClear.toFixed(1) };
    } else {
      origin = [+sx.toFixed(1), +(t + sh + p.t).toFixed(1), zL2];
      size = [p.w, +l2Y.toFixed(1), p.t];
    }
  } else {
    const sw = slotHole && slotHole.w ? slotHole.w : 60;
    const sy = slotHole && Number.isFinite(slotHole.yInt)
      ? Math.max(t, Math.min(E - t - p.w, t + slotHole.yInt - p.w / 2))
      : t;
    const chamberA = ((ac.isDualVertSlot || ac.isSharedCenterPort) && p.qty === 2) ? Math.max(80, (A - t) / 2) : A;
    const maxL2X = Math.max(10, chamberA - sw - p.t);
    const l2X = Math.min(p.h, maxL2X);
    let oxL2 = +(t + sw + p.t).toFixed(1);
    if (ac.isSharedCenterPort && p.qty === 2) {
      const xLeftWall = t + (A - sw - 2 * p.t) / 2;
      const xRightWall = xLeftWall + p.t + sw;
      oxL2 = +Math.max(t, xLeftWall - l2X).toFixed(1);
      const xRight = +Math.min(F - t - l2X, xRightWall + p.t).toFixed(1);
      extraMeta.sharedCenterSlot = { xLeft: oxL2, xRight };
    } else if (ac.isDualVertSlot && p.qty === 2) {
      const xRight = +(F - t - sw - p.t - l2X).toFixed(1);
      extraMeta.sharedCenterSlot = { xLeft: oxL2, xRight };
    }
    if (isTrap) {
      const y0 = +sy.toFixed(1), y1 = +(sy + p.w).toFixed(1);
      const zBot = +(zBackAt(y0) + hZ).toFixed(1);
      const zTop = +(zBackAt(y1) + hZ).toFixed(1);
      origin = [oxL2, y0, zBot];
      size = [+l2X.toFixed(1), p.w, +Math.max(tZ, (zTop + tZ) - zBot).toFixed(1)];
      extraMeta.slotL2Trap = { y0, y1, zBackBot: zBot, zBackTop: zTop, tZ: +tZ.toFixed(2), angDeg: trapInfo.angle || 0, clearMm: +slotClear.toFixed(1) };
    } else {
      origin = [oxL2, +sy.toFixed(1), zL2];
      size = [+l2X.toFixed(1), p.w, p.t];
    }
  }
  return { origin, size, explodeDir: [0, 0, -0.45], extraMeta };
}

function bfClampSlotL1Span(endPos, len, t, ac, pack, trapInfo) {
  let minZ = t;
  if (ac && ac.portRouting === 'l_bend' && ac.portRoutePlan && Number(ac.portRoutePlan.l2Mm) >= 10) {
    const isH = (ac.slotOrient !== 'vertical');
    const slotHole = (pack && pack.baffleHoles || []).find(hl => hl.kind === 'port' && hl.shape === 'slot');
    const slotClear = Number(ac.portRoutePlan.clearBackMm) || (isH ? (slotHole && slotHole.h ? slotHole.h : 55) : (slotHole && slotHole.w ? slotHole.w : 60));
    const isTrap = !!(trapInfo && trapInfo.isTrap && (trapInfo.D - trapInfo.C) > 0.5);
    if (isTrap) {
      const dSlope = Math.max(0, trapInfo.D - trapInfo.C);
      const B = Math.max(1, trapInfo.B || 300);
      const cosA = Math.max(0.5, B / Math.hypot(B, dSlope));
      const hZ = slotClear / cosA;
      const tZ = isH ? (t / cosA) : 0;
      const yRef = isH ? (t + slotClear) : t;
      minZ = t + dSlope * Math.max(0, Math.min(1, (yRef - t) / B)) + hZ + tZ;
    } else {
      minZ = t + slotClear;
    }
  }
  const s = Math.max(minZ, endPos - len);
  return [s, Math.max(10, endPos - s)];
}

function bfAppendBpDividerDriverCyls(drvCyls, parts, cutouts, t, C_min) {
  const bpDivs = (parts || []).filter(pt => pt.id && pt.id.startsWith('P_BP_DIVIDER'));
  if (!bpDivs.length) return;
  (cutouts || []).filter(c => c.kind === 'driver' && String(c.partId || '').startsWith('P_BP_DIVIDER') && c.dia).forEach(dc => {
    const divPt = bpDivs.find(pt => pt.id === dc.partId) || bpDivs[0];
    if (!divPt || !Array.isArray(divPt.origin)) return;
    const divX = Number(divPt.origin[0]);
    const divT = (divPt.size && Number(divPt.size[0])) || t;
    const isRightDiv = (divPt.id === 'P_BP_DIVIDER_2');
    const dd = dc.dia;
    const dBasket = Math.min(Math.max(40, C_min - 25), Math.min(110, dd * 0.28));
    const dMagnet = Math.min(Math.max(60, C_min - 30), dd * 0.56);
    const cy = t + dc.yInt;
    const cz = t + dc.xInt;
    drvCyls.push({
      id: dc.id, partId: divPt.id, isBpDivider: true, label: dc.label || 'Driver BP', part: 'cesta', axis: '-X', cy, cz, r: dd * 0.50,
      x0: isRightDiv ? (divX + divT) : (divX - dBasket),
      x1: isRightDiv ? (divX + divT + dBasket) : divX
    });
    drvCyls.push({
      id: dc.id, partId: divPt.id, isBpDivider: true, label: dc.label || 'Driver BP', part: 'ímã', axis: '-X', cy, cz, r: dd * 0.34,
      x0: isRightDiv ? (divX + divT) : (divX - dMagnet),
      x1: isRightDiv ? (divX + divT + dMagnet) : divX
    });
  });
}

function bfResolveBracePgs(p, ctx) {
  const { ac, pack, F, E, A, B, C, D, C_med, D_ext, t, isTrapModel, battenIdx, expBase, dm } = ctx;
  const bi = p.braceInfo || null;
  const bCode = bi ? bi.code : (String(p.orient || '').startsWith('TRAVA_') ? String(p.orient).replace('TRAVA_', '') : null);
  const id = bCode ? `P_BRACE_${bCode}` : `P_BATTEN_${battenIdx}`;
  const drvFrontList = (ac.mountMode === 'inverted') ? [] : (pack.baffleHoles || []).filter(hl => hl.kind === 'driver' && (!hl.panel || hl.panel === 'frontal') && hl.dia);
  const portFrontList = (pack.baffleHoles || []).filter(hl => hl.kind === 'port' && (!hl.panel || hl.panel === 'frontal'));
  const maxDrvDiaPgs = drvFrontList.reduce((mx, d) => Math.max(mx, d.dia || 0), 0);
  const maxPortLvPgs = portFrontList.reduce((mx, d) => Math.max(mx, d.lvMm || 0), 0);
  const pgV = (ac.planarGeom && ac.planarGeom.rearMode === 'vented') ? ac.planarGeom : null;
  const pgVTop = !!(pgV && pgV.slotPos === 'top');
  const pgSlotH = (pgV && pgV.ventTopology === 'bottomSlot') ? Math.max(15, B - (Number(pgV.C4) || Math.round(B * 0.8)) - t) : 0;
  const pgZl = (pgV && pgV.ventTopology === 'corner4') ? Math.max(20, Number(pgV.Z_leg) || 60) : 0;
  const clampHy = yc => {
    if (pgSlotH > 0) return pgVTop ? Math.min(yc, E - t - pgSlotH - 56) : Math.max(yc, t + pgSlotH + 6);
    if (pgZl > 0) return Math.max(t + pgZl + 4, Math.min(yc, E - t - pgZl - 54));
    return yc;
  };
  const xTbRef = pgZl > 0 ? Math.max(t + pgZl + 4, Math.min(t + A * 0.22 - 25, F - t - pgZl - 54)) : (t + A * 0.22 - 25);
  const zTbRef = isTrapModel ? +(t + (D - C) + Math.min(20, Math.max(0, C * 0.5 - t))).toFixed(1) : t;
  const zFrontInner = ac.planarGeom ? (t + D) : (D_ext - t);
  const extraMeta = {};
  let origin, size, explodeDir;

  if (bCode === 'CROSS') {
    let cxPgs = ac.hasCenterDiv ? (t + (A - t) * 0.25 - t / 2) : (F * 0.5 - t / 2);
    drvFrontList.forEach(dc => {
      const dcx = t + dc.xInt, rClr = dc.dia * 0.50 + 18;
      if (Math.abs((cxPgs + t / 2) - dcx) < rClr) {
        if (dcx - rClr - t >= t + 30) cxPgs = dcx - rClr - t;
        else if (dcx + rClr + t <= F - t - 30) cxPgs = dcx + rClr;
        else cxPgs = t + 35;
      }
    });
    portFrontList.forEach(pc => {
      const pcx = t + pc.xInt;
      const rClr = (pc.shape === 'round' ? (pc.dia * 0.5) : ((pc.w || 60) * 0.5)) + 14;
      if (Math.abs((cxPgs + t / 2) - pcx) < rClr) {
        if (pcx - rClr - t >= t + 25) cxPgs = pcx - rClr - t;
        else if (pcx + rClr + t <= F - t - 25) cxPgs = pcx + rClr;
      }
    });
    if (ac.hasCenterDiv && Math.abs(cxPgs - xTbRef) < 50 + 2 && cxPgs < xTbRef + 50) {
      const candRight = xTbRef + 58;
      const maxX = t + (A - t) / 2 - t - 4;
      cxPgs = candRight <= maxX ? candRight : Math.max(t + 4, xTbRef - t - 8);
    } else if (!ac.hasCenterDiv && Math.abs(cxPgs - xTbRef) < 50 + 2 && cxPgs < xTbRef + 50) {
      const candRight = xTbRef + 58;
      const maxX = F - t - t - 4;
      cxPgs = candRight <= maxX ? candRight : Math.max(t + 4, xTbRef - t - 8);
    }
    if (ac.hasCenterDiv) {
      const divLeft = t + (A - t) / 2;
      if (cxPgs + t > divLeft - 2) cxPgs = Math.max(t + 4, divLeft - t - 8);
      if (pgZl > 0 && divLeft - t - 2 * (pgZl + 4) > t) {
        cxPgs = Math.max(t + pgZl + 4, Math.min(cxPgs, divLeft - pgZl - t - 4));
      }
    }
    const yCross = (pgSlotH > 0 && !pgVTop) ? +(t + pgSlotH + 4).toFixed(1) : t;
    const hCross = (pgSlotH > 0) ? Math.max(60, +(B - pgSlotH - 4).toFixed(1)) : B;
    if (!ac.hasCenterDiv && pgZl > 0 && F > 2 * (t + pgZl + 4) + t) cxPgs = Math.max(t + pgZl + 4, Math.min(cxPgs, F - t - pgZl - t - 4));
    if (ac.bpChambers && ac.bpChambers.isBp) {
      const dX = t + (ac.bpChambers.dualDiv ? ac.bpChambers.A_rear_side : ac.bpChambers.A_rear);
      cxPgs = dX > t + 65 ? t + 25 : Math.min(F - t - t - 25, dX + t + 35);
    }
    origin = [+cxPgs.toFixed(1), yCross, t];
    const crossDepth = ac.planarGeom ? +(D).toFixed(1) : +(D_ext - 2 * t).toFixed(1);
    size = [t, hCross, crossDepth];
    explodeDir = [0, 0.5, 0];
    if (isTrapModel) extraMeta.trapezoid = { cTop: C, dBot: D, angleDeg: dm.angle || 0 };
    extraMeta.braceMeta = { code: 'CROSS', axis: 'YZ', isWindow: true, holesCount: bi ? bi.holesCount : (isTrapModel ? 5 : 6), holeDiaMm: bi ? bi.holeDiaMm : 80, holesAreaMm2: bi ? bi.holesAreaMm2 : 0 };
  } else if (bCode === 'TB') {
    const yTb = (pgSlotH > 0 && !pgVTop) ? +(t + pgSlotH + 4).toFixed(1) : t;
    const hTb = (pgSlotH > 0) ? Math.max(60, +(B - pgSlotH - 4).toFixed(1)) : B;
    origin = [+xTbRef.toFixed(1), yTb, zTbRef];
    size = [50, hTb, t];
    explodeDir = [0, 0.5, 0];
    extraMeta.braceMeta = { code: 'TB', axis: 'Y', isWindow: false, holesAreaMm2: 0 };
  } else if (bCode === 'LR') {
    let zLr = t + C_med * 0.5 - t / 2;
    let yLr = t + B * 0.5 - 25;
    if (maxDrvDiaPgs > 0) {
      const zBehind = (D_ext - t) - Math.min(Math.max(60, D_ext - 2 * t - 45), maxDrvDiaPgs * 0.56) - t;
      zLr = Math.max(t + t + 12, Math.min(zLr, zBehind));
    }
    if (maxPortLvPgs > 0) {
      const zBehindPort = (D_ext - maxPortLvPgs) - t - 12;
      if (zBehindPort >= t + t + 12) {
        zLr = Math.min(zLr, zBehindPort);
      } else {
        const hitsPortY = yCand => portFrontList.some(pc => {
          const py = t + pc.yInt;
          const pr = pc.shape === 'round' ? (pc.dia * 0.5 + 8) : ((pc.h || 60) * 0.5 + 8);
          return (yCand < py + pr && yCand + 50 > py - pr);
        });
        if (hitsPortY(yLr)) {
          const cands = [t + B * 0.80 - 25, t + B * 0.20 - 25, t + 15, E - t - 65];
          const clearY = cands.find(yc => yc >= t + 8 && yc + 50 <= E - t - 8 && !hitsPortY(yc));
          if (Number.isFinite(clearY)) yLr = clearY;
        }
      }
    }
    if (isTrapModel && Math.abs(zLr - zTbRef) < t + 2) {
      const zFwd = zTbRef + t + 10;
      zLr = (zFwd + t <= D_ext - 2 * t) ? zFwd : Math.max(t + 10, zTbRef - t - 10);
    }
    if (ac.hasCenterDiv) {
      const halfW = +((A - t) / 2).toFixed(1);
      origin = [t, +clampHy(yLr).toFixed(1), +zLr.toFixed(1)];
      size = [halfW, 50, t];
      extraMeta.splitByCenterDiv = { xLeft: t, xRight: +(t + halfW + t).toFixed(1) };
    } else {
      origin = [t, +clampHy(yLr).toFixed(1), +zLr.toFixed(1)];
      size = [A, 50, t];
    }
    explodeDir = [0, 0.4, 0.3];
    extraMeta.braceMeta = { code: 'LR', axis: 'X', isWindow: false, holesAreaMm2: 0 };
  } else if (bCode === 'FF') {
    let xFf = t + A * 0.78 - 25;
    drvFrontList.forEach(dc => {
      if (Math.hypot((xFf + 25) - (t + dc.xInt), (t + 20 + t * 0.5) - (t + dc.yInt)) < dc.dia * 0.50 + 35) xFf = F - t - 58;
    });
    const hitsPortFf = xCand => portFrontList.some(pc => {
      const px = t + pc.xInt, py = t + pc.yInt;
      const rx = pc.shape === 'round' ? (pc.dia * 0.5 + 10) : ((pc.w || 60) * 0.5 + 10);
      const ry = pc.shape === 'round' ? (pc.dia * 0.5 + 10) : ((pc.h || 60) * 0.5 + 10);
      return (xCand < px + rx && xCand + 50 > px - rx) && (t + 20 < py + ry && t + 20 + t > py - ry);
    });
    if (hitsPortFf(xFf)) {
      const xCands = [t + A * 0.78 - 25, F - t - 70, t + A * 0.5 - 25, t + 20];
      const clearX = xCands.find(xc => xc >= t + 10 && xc + 50 <= F - t - 10 && !hitsPortFf(xc));
      if (Number.isFinite(clearX)) xFf = clearX;
    }
    if (xFf < xTbRef + 54 && xFf + 50 > xTbRef - 4) {
      xFf = (xTbRef + 58 + 50 <= F - t - 4) ? (xTbRef + 58) : Math.max(t + 4, xTbRef - 58);
    }
    if (pgZl > 0) xFf = Math.max(t + pgZl + 4, Math.min(xFf, F - t - pgZl - 54));
    const yFf = (pgSlotH > 0 && !pgVTop) ? Math.max(t + 20, t + pgSlotH + t + 4) : (t + 20);
    const zStartFf = isTrapModel ? +(t + (D - C) * Math.min(1, (yFf + t - t) / Math.max(1, B))).toFixed(1) : +(t + t).toFixed(1);
    const zEndFf = zFrontInner - t;
    origin = [+xFf.toFixed(1), +yFf.toFixed(1), zStartFf];
    size = [50, t, Math.max(40, +(zEndFf - zStartFf).toFixed(1))];
    explodeDir = [0, 0.3, 0.5];
    extraMeta.braceMeta = { code: 'FF', axis: 'Z', isWindow: false, holesAreaMm2: 0 };
  } else if (bCode === 'BAFFLE') {
    const xBf = xTbRef;
    const yBf = (pgSlotH > 0 && !pgVTop) ? +(t + pgSlotH + t + 4).toFixed(1) : t;
    const hBf = (pgSlotH > 0) ? Math.max(60, +(B - pgSlotH - t - 4).toFixed(1)) : B;
    origin = [+xBf.toFixed(1), yBf, +(zFrontInner - t).toFixed(1)];
    size = [50, hBf, t];
    explodeDir = [0, 0.3, 0.6];
    extraMeta.braceMeta = { code: 'BAFFLE', axis: 'Y', isWindow: false, holesAreaMm2: 0 };
  } else if (bCode === 'REAR') {
    const yRear = clampHy(t + B * 0.22 - 25);
    const zRearBrace = isTrapModel ? (t + ((yRear + 50 - t) / Math.max(1, B)) * (D - C) + t) : (t + t);
    if (ac.hasCenterDiv) {
      const halfW = +((A - t) / 2).toFixed(1);
      origin = [t, +yRear.toFixed(1), +zRearBrace.toFixed(1)];
      size = [halfW, 50, t];
      extraMeta.splitByCenterDiv = { xLeft: t, xRight: +(t + halfW + t).toFixed(1) };
    } else {
      origin = [t, +yRear.toFixed(1), +zRearBrace.toFixed(1)];
      size = [A, 50, t];
    }
    explodeDir = [0, 0.3, -0.5];
    extraMeta.braceMeta = { code: 'REAR', axis: 'X', isWindow: false, holesAreaMm2: 0 };
  } else {
    origin = [+(F * 0.5 - 25).toFixed(1), t, t];
    size = [50, p.h, t];
    explodeDir = [0, 0.5, 0];
  }
  return { id, origin, size, explodeDir, explodeDist: +(expBase * 0.5).toFixed(1), assemblyOrder: 4, frontFace: '+Z', extraMeta };
}
