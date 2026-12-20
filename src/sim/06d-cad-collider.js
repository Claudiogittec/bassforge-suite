// BassForge 06d: Motor de Colisor 3D Inteligente (Prismas Triangulares, Divisórias BP, Destaque & Auto-Desvio)
// Mantido fora de 06-cad-pgs-3d.js para preservar o teto de 107.520 B do módulo PGS.

function bfMapColliderPrimToPartId(rawId) {
  const id = String(rawId || '');
  if (!id) return id;
  if (id === 'P_PORT_REAR' || id.startsWith('P_PORT_REAR_')) return 'P_PORT_REAR';
  if (id === 'P_PORT_SERIES' || id.startsWith('P_PORT_SERIES_')) return 'P_PORT_SERIES';
  if (id === 'P_PORT_TRI' || id.startsWith('P_PORT_TRI_')) return 'P_PORT_TRI';
  if (id.startsWith('P_PORT_')) return 'P_PORT';
  if (id === 'P_MATRIX_V' || id.startsWith('P_MATRIX_V_')) return 'P_MATRIX_V';
  if (id === 'P_MATRIX_H' || id.startsWith('P_MATRIX_H_')) return 'P_MATRIX_H';
  return id;
}

function bfClipOverlapBox(a, b) {
  if (!a || !b) return null;
  const x0 = Math.max(a[0], b[0]), x1 = Math.min(a[1], b[1]);
  const y0 = Math.max(a[2], b[2]), y1 = Math.min(a[3], b[3]);
  const z0 = Math.max(a[4], b[4]), z1 = Math.min(a[5], b[5]);
  if (x1 <= x0 + 0.5 || y1 <= y0 + 0.5 || z1 <= z0 + 0.5) return null;
  return [+x0.toFixed(1), +x1.toFixed(1), +y0.toFixed(1), +y1.toFixed(1), +z0.toFixed(1), +z1.toFixed(1)];
}

function bfPrimToAabb(p) {
  if (p.box) return p.box;
  if (p.axis === '+Z') return [p.cx - p.r, p.cx + p.r, p.cy - p.r, p.cy + p.r, p.z0, p.z1];
  if (p.axis === '-X') return [p.x0, p.x1, p.cy - p.r, p.cy + p.r, p.cz - p.r, p.cz + p.r];
  if (p.axis === '-Y') return [p.cx - p.r, p.cx + p.r, p.y0, p.y1, p.cz - p.r, p.cz + p.r];
  return null;
}

function bfDetectSmart3dCollisions(model, ac) {
  const collisions = [];
  if (!model || !model.envelope) return collisions;
  const env = model.envelope;
  const t = (model.material && model.material.thickness) || 18;
  const F = env.F || 500, E = env.E || 400, A = env.A || 464, B = env.B || 364;
  const D_ext = env.D_ext || 350;
  const C_min = Math.min(env.C || 300, env.D || 300);
  const parts = model.parts || [];
  const cutouts = model.cutouts || [];
  const acSafe = ac || {};
  const routing = acSafe.portRouting || 'straight';
  const rp = acSafe.portRoutePlan || null;
  const portOff = Number(acSafe.portOffsetMm || 0);
  const isInverted = (acSafe.mountMode === 'inverted') || (model.drivers && model.drivers[0] && model.drivers[0].mountMode === 'inverted');
  const tol = 2.0;

  const clampVal = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const aabbOverlap = (a, b) => (
    Math.min(a[1], b[1]) - Math.max(a[0], b[0]) > tol &&
    Math.min(a[3], b[3]) - Math.max(a[2], b[2]) > tol &&
    Math.min(a[5], b[5]) - Math.max(a[4], b[4]) > tol
  );
  const cylOverlapAabb = (cyl, box) => {
    if (cyl.axis === '+Z') {
      if (Math.min(cyl.z1, box[5]) - Math.max(cyl.z0, box[4]) <= tol) return false;
      const qx = clampVal(cyl.cx, box[0], box[1]);
      const qy = clampVal(cyl.cy, box[2], box[3]);
      return Math.hypot(cyl.cx - qx, cyl.cy - qy) < cyl.r - tol;
    }
    if (cyl.axis === '-X') {
      if (Math.min(cyl.x1, box[1]) - Math.max(cyl.x0, box[0]) <= tol) return false;
      const qy = clampVal(cyl.cy, box[2], box[3]);
      const qz = clampVal(cyl.cz, box[4], box[5]);
      return Math.hypot(cyl.cy - qy, cyl.cz - qz) < cyl.r - tol;
    }
    if (cyl.axis === '-Y') {
      if (Math.min(cyl.y1, box[3]) - Math.max(cyl.y0, box[2]) <= tol) return false;
      const qx = clampVal(cyl.cx, box[0], box[1]);
      const qz = clampVal(cyl.cz, box[4], box[5]);
      return Math.hypot(cyl.cx - qx, cyl.cz - qz) < cyl.r - tol;
    }
    return false;
  };
  const triPrismOverlapAabb = (tp, box) => {
    if (Math.min(tp.z1, box[5]) - Math.max(tp.z0, box[4]) <= tol) return false;
    if (!aabbOverlap(tp.box, box)) return false;
    if (typeof planarSectionRectArea === 'function') {
      return planarSectionRectArea(tp.triPts, box[0], box[2], box[1], box[3]) > 4.0;
    }
    return true;
  };
  const triPrismOverlapDriverCyl = (tp, drv) => {
    if (drv.axis === '-X') {
      if (Math.min(tp.z1, drv.cz + drv.r) - Math.max(tp.z0, drv.cz - drv.r) <= tol) return false;
      if (Math.min(tp.box[1], drv.x1) - Math.max(tp.box[0], drv.x0) <= tol) return false;
      if (typeof planarSectionRectArea === 'function') {
        return planarSectionRectArea(tp.triPts, drv.x0, drv.cy - drv.r, drv.x1, drv.cy + drv.r) > 4.0;
      }
      return cylOverlapAabb(drv, tp.box);
    }
    if (Math.min(tp.z1, drv.z1) - Math.max(tp.z0, drv.z0) <= tol) return false;
    if (typeof planarSectionPointDist === 'function') {
      return planarSectionPointDist(tp.triPts, drv.cx, drv.cy) < (drv.r - tol);
    }
    return cylOverlapAabb(drv, tp.box);
  };
  const ductOverlapDriverCyl = (du, drv) => {
    if (du.kind === 'triPrism') return triPrismOverlapDriverCyl(du, drv);
    if (du.kind === 'box') return cylOverlapAabb(drv, du.box);
    if (du.axis === '+Z') {
      if (drv.axis === '-X') {
        const qx = clampVal(du.cx, drv.x0, drv.x1);
        const qz = clampVal(drv.cz, du.z0, du.z1);
        return Math.hypot(qx - du.cx, du.cy - drv.cy, qz - drv.cz) < (du.r + drv.r - tol);
      }
      if (Math.min(du.z1, drv.z1) - Math.max(du.z0, drv.z0) <= tol) return false;
      return Math.hypot(du.cx - drv.cx, du.cy - drv.cy) < (du.r + drv.r - tol);
    }
    if (du.axis === '-X') {
      if (drv.axis === '-X') {
        if (Math.min(du.x1, drv.x1) - Math.max(du.x0, drv.x0) <= tol) return false;
        return Math.hypot(du.cy - drv.cy, du.cz - drv.cz) < (du.r + drv.r - tol);
      }
      const qx = clampVal(drv.cx, du.x0, du.x1);
      const qz = clampVal(du.cz, drv.z0, drv.z1);
      return Math.hypot(qx - drv.cx, du.cy - drv.cy, du.cz - qz) < (du.r + drv.r - tol);
    }
    if (du.axis === '-Y') {
      if (drv.axis === '-X') {
        const qy = clampVal(drv.cy, du.y0, du.y1);
        const qx = clampVal(du.cx, drv.x0, drv.x1);
        return Math.abs(qx - du.cx) < (du.r - tol) && Math.abs(qy - drv.cy) < (drv.r - tol) && Math.abs(du.cz - drv.cz) < (du.r + drv.r - tol);
      }
      const qy = clampVal(drv.cy, du.y0, du.y1);
      const qz = clampVal(drv.cz, drv.z0, drv.z1);
      return Math.hypot(du.cx - drv.cx, qy - drv.cy, du.cz - qz) < (du.r + drv.r - tol);
    }
    return false;
  };

  // 1. Coleta todos os volumes 3D reais dos dutos (incluindo prismas triangulares exatos)
  const ductPrims = [];
  parts.filter(p => p.kind === 'port').forEach(p => {
    const [ox, oy, oz] = p.origin;
    const [dx, dy, dz] = p.size;
    if (p.area <= 0) {
      if (p.bpTopRound) {
        const r = dx / 2;
        const isRear = (p.id === 'P_PORT_REAR');
        const hs = cutouts.filter(c => c.kind === 'port' && c.shape === 'round' && c.partId === 'P_TOP' && ((/Traseir/.test(c.label || '')) === isRear));
        hs.forEach((ch, idx) => {
          const lv = ch.lvMm || dy;
          const y0 = Math.max(t, E + portOff - lv);
          ductPrims.push({ id: `${p.id}_${idx + 1}`, partId: p.id, label: ch.label || p.name, kind: 'cyl', axis: '-Y', cx: t + ch.xInt, y0, y1: y0 + lv, cz: t + ch.yInt, r });
        });
      } else if (p.id === 'P_PORT_SERIES') {
        const r = dy / 2;
        const hs = cutouts.filter(c => c.partId && c.partId.startsWith('P_BP_DIVIDER') && c.kind === 'port');
        if (hs.length) {
          hs.forEach((ch, idx) => {
            const lv = Math.min(dx, ch.lvMm || dx);
            ductPrims.push({ id: `${p.id}_${idx + 1}`, partId: p.id, label: ch.label || p.name, kind: 'cyl', axis: '-X', x0: ox, x1: ox + lv, cy: t + ch.yInt, cz: t + ch.xInt, r });
          });
        } else {
          ductPrims.push({ id: p.id, partId: p.id, label: p.name, kind: 'cyl', axis: '-X', x0: ox, x1: ox + dx, cy: oy + r, cz: oz + r, r });
        }
      } else if (routing === 'side_firing' || p.sideFiring) {
        const r = dy / 2;
        const lv = dx;
        const hs = cutouts.filter(c => c.kind === 'port' && c.shape === 'round' && (c.partId === 'P_SIDES' || c.panel === 'lateral_dir'));
        if (hs.length) {
          hs.forEach((ch, idx) => {
            const lCur = ch.lvMm || lv;
            const x0 = Math.max(t, F - t + portOff - lCur);
            ductPrims.push({ id: `${p.id}_${idx + 1}`, partId: p.id, label: ch.label || p.name, kind: 'cyl', axis: '-X', x0, x1: x0 + lCur, cy: t + ch.yInt, cz: t + ch.xInt, r });
          });
        } else {
          ductPrims.push({ id: p.id, partId: p.id, label: p.name, kind: 'cyl', axis: '-X', x0: ox, x1: ox + lv, cy: oy + r, cz: oz + r, r });
        }
      } else {
        const r = dx / 2;
        const hs = cutouts.filter(c => c.kind === 'port' && c.shape === 'round' && c.partId === 'P_FRONT_BAFFLE');
        if (routing === 'l_bend' && rp && rp.l2Mm >= 10 && hs.length) {
          const l1 = Math.max(40, rp.l1Mm);
          const l2 = Math.max(10, rp.l2Mm);
          const rElb = Math.max(r * 1.15, Number(rp.rElbow) || r * 1.6);
          const zBack = Math.max(t + rElb + r, D_ext + portOff - l1);
          hs.forEach((ch, idx) => {
            const cx = t + ch.xInt, cy = t + ch.yInt;
            const dirX = (cx <= F / 2) ? 1 : -1;
            ductPrims.push({ id: `${p.id}_L1_${idx + 1}`, partId: p.id, label: `${ch.label || p.name} (Trecho 1)`, kind: 'cyl', axis: '+Z', cx, cy, z0: zBack, z1: zBack + l1, r });
            const xStartL2 = (dirX > 0) ? (cx + rElb) : (cx - rElb - l2);
            ductPrims.push({ id: `${p.id}_L2_${idx + 1}`, partId: p.id, label: `${ch.label || p.name} (Trecho 2 · 90°)`, kind: 'cyl', axis: '-X', x0: xStartL2, x1: xStartL2 + l2, cy, cz: zBack - rElb, r });
          });
        } else if (hs.length) {
          hs.forEach((ch, idx) => {
            const lv = ch.lvMm || dz;
            const z0 = Math.max(t, D_ext + portOff - lv);
            ductPrims.push({ id: `${p.id}_${idx + 1}`, partId: p.id, label: ch.label || p.name, kind: 'cyl', axis: '+Z', cx: t + ch.xInt, cy: t + ch.yInt, z0, z1: z0 + lv, r });
          });
        } else {
          ductPrims.push({ id: p.id, partId: p.id, label: p.name, kind: 'cyl', axis: '+Z', cx: ox + r, cy: oy + r, z0: oz, z1: oz + dz, r });
        }
      }
    } else if (p.triMeta) {
      const tm = p.triMeta;
      const ta = tm.triA || 140, tb = tm.triB || 140, lv = tm.lvMm || dz;
      const z0 = Math.max(t, D_ext + portOff - lv);
      const z1 = z0 + lv;
      const tItems = (tm.items && tm.items.length) ? tm.items : (tm.corners || [0]).map(ci => ({ ci, x0: 0, x1: A }));
      tItems.forEach((it, idx) => {
        const c = ((it.ci % 4) + 4) % 4;
        const x0 = (c === 0 || c === 2) ? (t + it.x0) : (t + it.x1 - ta);
        const y0 = (c === 0 || c === 1) ? t : (t + B - tb);
        const triXY = (c === 0) ? [[x0, y0], [x0 + ta, y0], [x0, y0 + tb]]
          : (c === 1) ? [[x0 + ta, y0], [x0, y0], [x0 + ta, y0 + tb]]
          : (c === 2) ? [[x0, y0 + tb], [x0 + ta, y0 + tb], [x0, y0]]
          : [[x0 + ta, y0 + tb], [x0, y0 + tb], [x0 + ta, y0]];
        ductPrims.push({
          id: `P_PORT_TRI_${idx + 1}`,
          partId: p.id,
          label: p.name,
          kind: 'triPrism',
          triPts: triXY.map(([px, py]) => ({ x: px, y: py })),
          z0, z1,
          box: [x0, x0 + ta, y0, y0 + tb, z0, z1]
        });
      });
    } else if (p.sharedCenterSlot) {
      ductPrims.push({ id: `${p.id}_L`, partId: p.id, label: p.name, kind: 'box', box: [p.sharedCenterSlot.xLeft, p.sharedCenterSlot.xLeft + dx, oy, oy + dy, oz, oz + dz] });
      ductPrims.push({ id: `${p.id}_R`, partId: p.id, label: p.name, kind: 'box', box: [p.sharedCenterSlot.xRight, p.sharedCenterSlot.xRight + dx, oy, oy + dy, oz, oz + dz] });
    } else if (p.splitByCenterDiv) {
      ductPrims.push({ id: `${p.id}_L`, partId: p.id, label: p.name, kind: 'box', box: [p.splitByCenterDiv.xLeft, p.splitByCenterDiv.xLeft + dx, oy, oy + dy, oz, oz + dz] });
      ductPrims.push({ id: `${p.id}_R`, partId: p.id, label: p.name, kind: 'box', box: [p.splitByCenterDiv.xRight, p.splitByCenterDiv.xRight + dx, oy, oy + dy, oz, oz + dz] });
    } else {
      ductPrims.push({ id: p.id, partId: p.id, label: p.name, kind: 'box', box: [ox, ox + dx, oy, oy + dy, oz, oz + dz] });
    }
  });

  // Colisões entre travas eixo-X e divisórias internas Band-Pass (P_BP_DIVIDER*)
  const bpDivs = parts.filter(p => String(p.id || '').startsWith('P_BP_DIVIDER'));
  if (bpDivs.length > 0) {
    const xBraces = parts.filter(p => p.kind === 'batten' && p.braceMeta);
    xBraces.forEach(br => {
      const [bx, by, bz] = br.origin, [bdx, bdy, bdz] = br.size;
      const bBox = [bx, bx + bdx, by, by + bdy, bz, bz + bdz];
      bpDivs.forEach(dv => {
        const [dx0, dy0, dz0] = dv.origin, [ddx, ddy, ddz] = dv.size;
        const dBox = [dx0, dx0 + ddx, dy0, dy0 + ddy, dz0, dz0 + ddz];
        if (aabbOverlap(bBox, dBox)) {
          collisions.push({
            code: 'BRACE_DIVIDER_3D_COLLISION',
            ductId: br.id,
            targetId: dv.id,
            partIds: [bfMapColliderPrimToPartId(br.id), bfMapColliderPrimToPartId(dv.id)],
            severity: 'critical',
            overlapBox: bfClipOverlapBox(bBox, dBox),
            suggestion: 'Desativar ou reposicionar travamento conflitante',
            msg: `Colisão 3D: ${br.name || br.id} intercepta divisória Band-Pass (${dv.id}). Ajuste o travamento.`
          });
        }
      });
    });
  }

  if (ductPrims.length === 0) return collisions;

  // 2. Colisão 3D Duto × Ímã/Cesta do Driver (baffle frontal + divisória BP4/BP6)
  if (!isInverted) {
    const drvCyls = [];
    const fpPart = parts.find(pt => pt.id === 'P_FRONT_BAFFLE');
    const fpZ = (fpPart && Array.isArray(fpPart.origin)) ? Number(fpPart.origin[2]) : NaN;
    const zFrontBack = Number.isFinite(fpZ) ? fpZ : (D_ext - t);
    cutouts.filter(c => c.kind === 'driver' && c.partId === 'P_FRONT_BAFFLE' && c.dia).forEach(dc => {
      const dcx = t + dc.xInt, dcy = t + dc.yInt, dd = dc.dia;
      const dBasket = Math.min(Math.max(40, C_min - 25), Math.min(110, dd * 0.28));
      const dMagnet = Math.min(Math.max(60, C_min - 30), dd * 0.56);
      drvCyls.push({ id: dc.id, partId: 'P_FRONT_BAFFLE', label: dc.label || 'Driver', part: 'cesta', axis: '+Z', cx: dcx, cy: dcy, r: dd * 0.50, z0: zFrontBack - dBasket, z1: zFrontBack });
      drvCyls.push({ id: dc.id, partId: 'P_FRONT_BAFFLE', label: dc.label || 'Driver', part: 'ímã', axis: '+Z', cx: dcx, cy: dcy, r: dd * 0.34, z0: zFrontBack - dMagnet, z1: zFrontBack });
    });
    if (bpDivs.length > 0 && typeof bfAppendBpDividerDriverCyls === 'function') {
      bfAppendBpDividerDriverCyls(drvCyls, parts, cutouts, t, C_min);
    }
    const reportedDrv = new Set();
    ductPrims.forEach(du => {
      drvCyls.forEach(drv => {
        const key = `${du.id}::${drv.id}`;
        if (reportedDrv.has(key)) return;
        if (ductOverlapDriverCyl(du, drv)) {
          reportedDrv.add(key);
          const dPartId = bfMapColliderPrimToPartId(du.partId || du.id);
          const tPartId = drv.partId || (bpDivs[0] && bpDivs[0].id) || 'P_FRONT_BAFFLE';
          const isBpAdv = !!drv.isBpDivider;
          collisions.push({
            code: isBpAdv ? 'BP_DIVIDER_MAGNET_PROXIMITY' : 'PORT_DRIVER_3D_COLLISION',
            ductId: du.id,
            targetId: drv.id,
            partIds: [dPartId, tPartId],
            severity: isBpAdv ? 'warn' : 'critical',
            overlapBox: bfClipOverlapBox(bfPrimToAabb(du), bfPrimToAabb(drv)),
            suggestion: isBpAdv
              ? 'Inverta o lado do ímã na divisória BP (polaridade 180°) ou afaste o duto VR'
              : (bpDivs.length ? 'Reposicionar duto VR ou ajustar câmara BP' : 'Aplicar dobra em L (90°) ou ampliar A/B para recuar Lv'),
            msg: isBpAdv
              ? `Aviso 3D: ${du.label} próximo ao ${drv.part} do ${drv.label} na divisória BP (inverta a montagem/polaridade 180° ou afaste o duto).`
              : `Colisão 3D: ${du.label} intercepta ${drv.part} do ${drv.label} no interior da caixa. Reposicione o duto, reduza Lv ou aumente a profundidade C.`
          });
        }
      });
    });
  }

  // 3. Colisão 3D Duto × Travamentos Internos e Divisórias Matriz
  const braceBoxes = [];
  parts.forEach(p => {
    const [ox, oy, oz] = p.origin;
    const [dx, dy, dz] = p.size;
    if (p.kind === 'batten') {
      braceBoxes.push({ id: p.id, partId: p.id, label: p.name || p.id, box: [ox, ox + dx, oy, oy + dy, oz, oz + dz] });
    } else if (p.id === 'P_MATRIX_V' && p.matrixMeta) {
      const cols = Math.max(2, parseInt(p.matrixMeta.cols) || 2);
      for (let k = 1; k < cols; k++) {
        const xk = t + k * (A / cols) - t / 2;
        braceBoxes.push({ id: `P_MATRIX_V_${k}`, partId: 'P_MATRIX_V', label: `Divisória Matriz V#${k}`, box: [xk, xk + t, t, t + B, t, D_ext - t] });
      }
    } else if (p.id === 'P_MATRIX_H' && p.matrixMeta) {
      const rows = Math.max(2, parseInt(p.matrixMeta.rows) || 2);
      for (let j = 1; j < rows; j++) {
        const yj = t + j * (B / rows) - t / 2;
        braceBoxes.push({ id: `P_MATRIX_H_${j}`, partId: 'P_MATRIX_H', label: `Divisória Matriz H#${j}`, box: [t, t + A, yj, yj + t, t, D_ext - t] });
      }
    }
  });

  const reportedBrace = new Set();
  ductPrims.forEach(du => {
    braceBoxes.forEach(br => {
      const key = `${du.id}::${br.id}`;
      if (reportedBrace.has(key)) return;
      const hit = (du.kind === 'triPrism')
        ? triPrismOverlapAabb(du, br.box)
        : ((du.kind === 'box') ? aabbOverlap(du.box, br.box) : cylOverlapAabb(du, br.box));
      if (hit) {
        reportedBrace.add(key);
        collisions.push({
          code: 'PORT_BRACE_3D_COLLISION',
          ductId: du.id,
          targetId: br.id,
          partIds: [bfMapColliderPrimToPartId(du.partId || du.id), bfMapColliderPrimToPartId(br.partId || br.id)],
          severity: 'critical',
          overlapBox: bfClipOverlapBox(bfPrimToAabb(du), br.box),
          suggestion: 'Desativar ou ajustar travamento que cruza o duto',
          msg: `Colisão 3D: ${du.label} intercepta travamento/divisória interna (${br.label}). Ajuste o travamento ou o roteamento do duto.`
        });
      }
    });
  });

  return collisions;
}

function bfGetCollidingPartSet(geom) {
  const partIds = new Set();
  const overlapBoxes = [];
  const cols = (geom && Array.isArray(geom.collisions3d))
    ? geom.collisions3d
    : ((geom && Array.isArray(geom.collisions)) ? geom.collisions : []);
  cols.forEach(c => {
    if (!c) return;
    if (Array.isArray(c.partIds)) {
      c.partIds.forEach(pid => { if (pid) partIds.add(pid); });
    } else {
      if (c.ductId) partIds.add(bfMapColliderPrimToPartId(c.ductId));
      if (c.targetId) partIds.add(bfMapColliderPrimToPartId(c.targetId));
    }
    if (Array.isArray(c.overlapBox) && c.overlapBox.length === 6) {
      overlapBoxes.push(c.overlapBox);
    }
  });
  return { partIds, overlapBoxes, count: cols.length };
}

function bfSmartResolve3dCollisions(opts) {
  const resolved = [];
  if (!opts || typeof document === 'undefined') return resolved;
  const { updateWoodlock, recalculate, elA, elB, floors } = opts;
  const getCollisions = () => (opts.getLastPack ? (opts.getLastPack()?.geometry?.collisions3d || opts.getLastPack()?.geometry?.collisions || []) : []);
  const getG08Fail = () => (opts.getLastPack ? (opts.getLastPack()?.geometry?.validation || []).find(c => c.code === 'G08' && !c.pass) : null);
  if (!getG08Fail() && getCollisions().length === 0) return resolved;

  // 1. Auto-desvio de travamentos em colisão com duto ou divisória BP
  const braceIdMap = {
    P_BRACE_CROSS: 'wlBraceCross',
    P_BRACE_FF: 'wlBraceFF',
    P_BRACE_TB: 'wlBraceTB',
    P_BRACE_LR: 'wlBraceLR',
    P_BRACE_BAFFLE: 'wlBraceBaffle',
    P_BRACE_REAR: 'wlBraceRear'
  };
  let cols = getCollisions();
  for (const col of cols) {
    if (col.code !== 'PORT_BRACE_3D_COLLISION' && col.code !== 'BRACE_DIVIDER_3D_COLLISION') continue;
    const candidates = [col.targetId, col.ductId].map(bfMapColliderPrimToPartId);
    for (const pid of candidates) {
      const cbId = braceIdMap[pid];
      const cbEl = cbId ? document.getElementById(cbId) : null;
      if (cbEl && cbEl.checked) {
        cbEl.checked = false;
        if (typeof recalculate === 'function') recalculate();
        if (typeof updateWoodlock === 'function') updateWoodlock();
        resolved.push(`Colisor 3D: trava ${pid.replace('P_BRACE_', '')} desativada (colisão com ${col.code === 'BRACE_DIVIDER_3D_COLLISION' ? 'divisória BP' : 'duto'})`);
      }
    }
  }

  // 2. Se ainda houver colisão duto x driver em duto frontal reto, tenta dobra em L ou leve ampliação de A/B
  cols = getCollisions();
  const hasDrvCol = cols.some(c => c.code === 'PORT_DRIVER_3D_COLLISION');
  const boxTypeNow = String(document.getElementById('boxType')?.value || '').toLowerCase();
  if (hasDrvCol && boxTypeNow !== 'bp4' && boxTypeNow !== 'bp6') {
    const prEl = document.getElementById('wlPortRouting');
    if (prEl && (prEl.value || 'straight') === 'straight') {
      const hasL = Array.from(prEl.options || []).some(o => o.value === 'l_bend');
      if (hasL) {
        prEl.value = 'l_bend';
        if (typeof recalculate === 'function') recalculate();
        if (typeof updateWoodlock === 'function') updateWoodlock();
        if (!getG08Fail()) {
          resolved.push('Colisor 3D: roteamento reto→L para desviar do ímã do driver');
          return resolved;
        }
        prEl.value = 'straight';
        if (typeof recalculate === 'function') recalculate();
        if (typeof updateWoodlock === 'function') updateWoodlock();
      }
    }
    if (elA && elB) {
      const origA = parseFloat(elA.value) || 500;
      const origB = parseFloat(elB.value) || 400;
      for (const [da, db] of [[30, 0], [0, 30], [50, 20], [80, 40]]) {
        elA.value = String(Math.round(origA + da));
        elB.value = String(Math.round(origB + db));
        if (typeof updateWoodlock === 'function') updateWoodlock();
        if (!getG08Fail()) {
          resolved.push(`Colisor 3D: A/B ${origA}×${origB}→${elA.value}×${elB.value} mm (desvio do ímã)`);
          return resolved;
        }
      }
      elA.value = String(origA);
      elB.value = String(origB);
      if (typeof updateWoodlock === 'function') updateWoodlock();
    }
  }
  return resolved;
}
