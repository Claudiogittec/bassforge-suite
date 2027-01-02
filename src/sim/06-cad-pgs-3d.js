// PGS — Parametric Geometry Specification (bassforge-pgs/v1, XYZ em mm)
function computeSheetNesting2D(parts, sheetW = 2750, sheetH = 1830, kerf = 3, margin = 10) {
  const flatItems = [];
  const oversizedParts = [];
  const invalidParts = [];
  const m = Math.max(0, Number(margin) || 0);
  const useW = Math.max(1, sheetW - 2 * m);
  const useH = Math.max(1, sheetH - 2 * m);
  (parts || []).flatMap(p => (typeof bfExpandPartCuts === 'function' ? bfExpandPartCuts(p) : [p])).forEach(p => {
    if (p.kind === 'port' && p.area <= 0 && !/mdf|parede|régua|regua|triângulo|triangulo|quadrado/i.test(p.name || '')) return; // apenas tubos PVC não entram na chapa MDF
    const w = p.cutSize ? p.cutSize.w : p.w;
    const h = p.cutSize ? p.cutSize.h : p.h;
    if (!(Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0)) {
      invalidParts.push({ partId: p.id || p.name, name: p.name || 'Peça', w: Number.isFinite(w) ? +w.toFixed(1) : 0, h: Number.isFinite(h) ? +h.toFixed(1) : 0 });
      return;
    }
    const count = Math.max(1, parseInt(p.qty) || 1);
    for (let i = 0; i < count; i++) {
      flatItems.push({ partId: p.id || p.name, name: p.name, kind: p.kind, w: +w.toFixed(1), h: +h.toFixed(1) });
    }
  });
  // Ordena por maior lado decrescente (Shelf NFDH)
  flatItems.sort((a, b) => Math.max(b.w, b.h) - Math.max(a.w, a.h));

  const sheets = [];
  const placements = [];
  const startNewSheet = () => {
    const s = { idx: sheets.length, shelves: [] };
    sheets.push(s);
    return s;
  };
  if (flatItems.length > 0) startNewSheet();

  flatItems.forEach(item => {
    let placed = false;
    const tryOrientations = [
      { w: item.w, h: item.h, rotated: false },
      { w: item.h, h: item.w, rotated: true }
    ].filter(o => o.w <= useW && o.h <= useH);
    if (tryOrientations.length === 0) {
      oversizedParts.push({ partId: item.partId, name: item.name, w: item.w, h: item.h });
      return;
    }

    for (let sIdx = 0; sIdx < sheets.length && !placed; sIdx++) {
      const sh = sheets[sIdx];
      for (const shelf of sh.shelves) {
        for (const o of tryOrientations) {
          if (o.h <= shelf.h && shelf.curX + o.w <= useW) {
            placements.push({ sheetIdx: sIdx, partId: item.partId, name: item.name, kind: item.kind, x: +(m + shelf.curX).toFixed(1), y: +(m + shelf.y).toFixed(1), w: o.w, h: o.h, rotated: o.rotated });
            shelf.curX += o.w + kerf;
            placed = true;
            break;
          }
        }
        if (placed) break;
      }
      if (!placed) {
        const usedY = sh.shelves.reduce((acc, sf) => acc + sf.h + kerf, 0);
        // Escolhe orientação com menor altura para economizar prateleira
        const best = tryOrientations.slice().sort((a, b) => a.h - b.h)[0];
        if (usedY + best.h <= useH) {
          const newShelf = { y: usedY, h: best.h, curX: best.w + kerf };
          sh.shelves.push(newShelf);
          placements.push({ sheetIdx: sIdx, partId: item.partId, name: item.name, kind: item.kind, x: +m.toFixed(1), y: +(m + usedY).toFixed(1), w: best.w, h: best.h, rotated: best.rotated });
          placed = true;
        }
      }
    }
    if (!placed) {
      const sh = startNewSheet();
      const best = tryOrientations.slice().sort((a, b) => a.h - b.h)[0];
      sh.shelves.push({ y: 0, h: best.h, curX: best.w + kerf });
      placements.push({ sheetIdx: sh.idx, partId: item.partId, name: item.name, kind: item.kind, x: +m.toFixed(1), y: +m.toFixed(1), w: best.w, h: best.h, rotated: best.rotated });
    }
  });

  const usedAreaMm2 = placements.reduce((acc, pl) => acc + pl.w * pl.h, 0);
  const totalSheetAreaMm2 = Math.max(1, sheets.length * sheetW * sheetH);
  return {
    sheetW, sheetH, kerfMm: kerf, marginMm: m,
    sheetsCount: sheets.length,
    utilizationPct: +((usedAreaMm2 / totalSheetAreaMm2) * 100).toFixed(1),
    placements,
    oversizedParts,
    invalidParts
  };
}

function buildAssemblySequence(parts) {
  const sorted = (parts || []).slice().sort((a, b) => (a.assemblyOrder || 99) - (b.assemblyOrder || 99));
  return sorted.map((p, idx) => ({
    step: idx + 1,
    partId: p.id,
    name: p.name,
    qty: p.qty,
    action: p.kind === 'divider'
      ? 'Instalar divisória interna no eixo X da câmara, vedar 100% com cola PVA + massa e fixar driver antes do fechamento.'
      : (p.kind === 'port'
        ? 'Posicionar e colar duto/divisória respeitando o comprimento físico Lv e a folga traseira ≥ 40 mm.'
        : (p.kind === 'batten'
          ? 'Colar e parafusar sarrafos internos nas paredes para elevar f₁₁.'
          : `Posicionar ${p.name} (${p.cutSize.w.toFixed(0)}×${p.cutSize.h.toFixed(0)} mm), aplicar cola PVA e parafusar a cada 120 mm.`))
  }));
}

// CAD-03: Detector puro de colisões 3D entre dutos e ímã/cesta do driver ou travamentos internos (CROSS/FF/TB/LR/MATRIX)
function detectPgs3dCollisions(model, ac) {
  if (typeof bfDetectSmart3dCollisions === 'function') return bfDetectSmart3dCollisions(model, ac);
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
  const tol = 2.0; // 2 mm tolerância numérica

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
  const ductOverlapDriverCyl = (du, drv) => {
    if (du.kind === 'box') return cylOverlapAabb(drv, du.box);
    if (du.axis === '+Z') {
      if (Math.min(du.z1, drv.z1) - Math.max(du.z0, drv.z0) <= tol) return false;
      return Math.hypot(du.cx - drv.cx, du.cy - drv.cy) < (du.r + drv.r - tol);
    }
    if (du.axis === '-X') {
      if (drv.axis === '-X') {
        if (Math.min(du.x1, drv.x1) - Math.max(du.x0, drv.x0) <= tol) return false;
        return Math.hypot(du.cy - drv.cy, du.cz - drv.cz) < (du.r + drv.r - tol);
      }
      // Cilindro ao longo de X (x0..x1, cy, cz, r) vs cilindro do driver ao longo de Z (cx, cy, z0..z1, r)
      const qx = clampVal(drv.cx, du.x0, du.x1);
      const qz = clampVal(du.cz, drv.z0, drv.z1);
      const d3 = Math.hypot(qx - drv.cx, du.cy - drv.cy, du.cz - qz);
      return d3 < (du.r + drv.r - tol);
    }
    if (du.axis === '-Y') {
      if (drv.axis === '-X') {
        const qy = clampVal(drv.cy, du.y0, du.y1);
        const qx = clampVal(du.cx, drv.x0, drv.x1);
        return Math.abs(qx - du.cx) < (du.r - tol) && Math.abs(qy - drv.cy) < (drv.r - tol) && Math.abs(du.cz - drv.cz) < (du.r + drv.r - tol);
      }
      const qy = clampVal(drv.cy, du.y0, du.y1);
      const qz = clampVal(du.cz, drv.z0, drv.z1);
      const d3 = Math.hypot(du.cx - drv.cx, qy - drv.cy, du.cz - qz);
      return d3 < (du.r + drv.r - tol);
    }
    return false;
  };

  // 1. Coleta todos os volumes 3D reais dos dutos (incluindo numDucts > 1, l_bend, side_firing, slot, triMeta)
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
          ductPrims.push({ id: `${p.id}_${idx + 1}`, label: ch.label || p.name, kind: 'cyl', axis: '-Y', cx: t + ch.xInt, y0, y1: y0 + lv, cz: t + ch.yInt, r });
        });
      } else if (routing === 'side_firing' || p.sideFiring) {
        const r = dy / 2;
        const lv = dx;
        const hs = cutouts.filter(c => c.kind === 'port' && c.shape === 'round' && (c.partId === 'P_SIDES' || c.panel === 'lateral_dir'));
        if (hs.length) {
          hs.forEach((ch, idx) => {
            const lCur = ch.lvMm || lv;
            const x0 = Math.max(t, F - t + portOff - lCur);
            ductPrims.push({ id: `${p.id}_${idx + 1}`, label: ch.label || p.name, kind: 'cyl', axis: '-X', x0, x1: x0 + lCur, cy: t + ch.yInt, cz: t + ch.xInt, r });
          });
        } else {
          ductPrims.push({ id: p.id, label: p.name, kind: 'cyl', axis: '-X', x0: ox, x1: ox + lv, cy: oy + r, cz: oz + r, r });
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
            ductPrims.push({ id: `${p.id}_L1_${idx + 1}`, label: `${ch.label || p.name} (Trecho 1)`, kind: 'cyl', axis: '+Z', cx, cy, z0: zBack, z1: zBack + l1, r });
            const xStartL2 = (dirX > 0) ? (cx + rElb) : (cx - rElb - l2);
            ductPrims.push({ id: `${p.id}_L2_${idx + 1}`, label: `${ch.label || p.name} (Trecho 2 · 90°)`, kind: 'cyl', axis: '-X', x0: xStartL2, x1: xStartL2 + l2, cy, cz: zBack - rElb, r });
          });
        } else if (hs.length) {
          hs.forEach((ch, idx) => {
            const lv = ch.lvMm || dz;
            const z0 = Math.max(t, D_ext + portOff - lv);
            ductPrims.push({ id: `${p.id}_${idx + 1}`, label: ch.label || p.name, kind: 'cyl', axis: '+Z', cx: t + ch.xInt, cy: t + ch.yInt, z0, z1: z0 + lv, r });
          });
        } else {
          ductPrims.push({ id: p.id, label: p.name, kind: 'cyl', axis: '+Z', cx: ox + r, cy: oy + r, z0: oz, z1: oz + dz, r });
        }
      }
    } else if (p.triMeta) {
      const tm = p.triMeta;
      const ta = tm.triA || 140, tb = tm.triB || 140, lv = tm.lvMm || dz;
      const z0 = Math.max(t, D_ext + portOff - lv);
      const tItems = (tm.items && tm.items.length) ? tm.items : (tm.corners || [0]).map(ci => ({ ci, x0: 0, x1: A }));
      tItems.forEach((it, idx) => {
        const c = ((it.ci % 4) + 4) % 4;
        const x0 = (c === 0 || c === 2) ? (t + it.x0) : (t + it.x1 - ta);
        const y0 = (c === 0 || c === 1) ? t : (t + B - tb);
        ductPrims.push({ id: `P_PORT_TRI_${idx + 1}`, label: p.name, kind: 'box', box: [x0, x0 + ta, y0, y0 + tb, z0, z0 + lv] });
      });
    } else if (p.sharedCenterSlot) {
      ductPrims.push({ id: `${p.id}_L`, label: p.name, kind: 'box', box: [p.sharedCenterSlot.xLeft, p.sharedCenterSlot.xLeft + dx, oy, oy + dy, oz, oz + dz] });
      ductPrims.push({ id: `${p.id}_R`, label: p.name, kind: 'box', box: [p.sharedCenterSlot.xRight, p.sharedCenterSlot.xRight + dx, oy, oy + dy, oz, oz + dz] });
    } else if (p.splitByCenterDiv) {
      ductPrims.push({ id: `${p.id}_L`, label: p.name, kind: 'box', box: [p.splitByCenterDiv.xLeft, p.splitByCenterDiv.xLeft + dx, oy, oy + dy, oz, oz + dz] });
      ductPrims.push({ id: `${p.id}_R`, label: p.name, kind: 'box', box: [p.splitByCenterDiv.xRight, p.splitByCenterDiv.xRight + dx, oy, oy + dy, oz, oz + dz] });
    } else {
      ductPrims.push({ id: p.id, label: p.name, kind: 'box', box: [ox, ox + dx, oy, oy + dy, oz, oz + dz] });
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
            msg: `Colisão 3D: ${br.name || br.id} intercepta divisória Band-Pass (${dv.id}). Ajuste o travamento.`
          });
        }
      });
    });
  }

  if (ductPrims.length === 0) return collisions;

  // 2. Colisão 3D Duto × Ímã/Cesta do Driver (quando montagem normal, ímã interno no baffle frontal)
  if (!isInverted) {
    const drvCyls = [];
    const fpPart = parts.find(pt => pt.id === 'P_FRONT_BAFFLE');
    const fpZ = (fpPart && Array.isArray(fpPart.origin)) ? Number(fpPart.origin[2]) : NaN;
    const zFrontBack = Number.isFinite(fpZ) ? fpZ : (D_ext - t);
    cutouts.filter(c => c.kind === 'driver' && c.partId === 'P_FRONT_BAFFLE' && c.dia).forEach(dc => {
      const dcx = t + dc.xInt, dcy = t + dc.yInt, dd = dc.dia;
      const dBasket = Math.min(Math.max(40, C_min - 25), Math.min(110, dd * 0.28));
      const dMagnet = Math.min(Math.max(60, C_min - 30), dd * 0.56);
      drvCyls.push({ id: dc.id, label: dc.label || 'Driver', part: 'cesta', axis: '+Z', cx: dcx, cy: dcy, r: dd * 0.50, z0: zFrontBack - dBasket, z1: zFrontBack });
      drvCyls.push({ id: dc.id, label: dc.label || 'Driver', part: 'ímã', axis: '+Z', cx: dcx, cy: dcy, r: dd * 0.34, z0: zFrontBack - dMagnet, z1: zFrontBack });
    });
    const reportedDrv = new Set();
    ductPrims.forEach(du => {
      drvCyls.forEach(drv => {
        const key = `${du.id}::${drv.id}`;
        if (reportedDrv.has(key)) return;
        if (ductOverlapDriverCyl(du, drv)) {
          reportedDrv.add(key);
          collisions.push({
            code: 'PORT_DRIVER_3D_COLLISION',
            ductId: du.id,
            targetId: drv.id,
            msg: `Colisão 3D: ${du.label} intercepta ${drv.part} do ${drv.label} no interior da caixa. Reposicione o duto, reduza Lv ou aumente a profundidade C.`
          });
        }
      });
    });
  }

  // 3. Colisão 3D Duto × Travamentos Internos (CROSS/FF/TB/LR/BAFFLE/REAR) e Divisórias Matriz (MATRIX_V/H)
  const braceBoxes = [];
  parts.forEach(p => {
    const [ox, oy, oz] = p.origin;
    const [dx, dy, dz] = p.size;
    if (p.kind === 'batten') {
      braceBoxes.push({ id: p.id, label: p.name || p.id, box: [ox, ox + dx, oy, oy + dy, oz, oz + dz] });
    } else if (p.id === 'P_MATRIX_V' && p.matrixMeta) {
      const cols = Math.max(2, parseInt(p.matrixMeta.cols) || 2);
      for (let k = 1; k < cols; k++) {
        const xk = t + k * (A / cols) - t / 2;
        braceBoxes.push({ id: `P_MATRIX_V_${k}`, label: `Divisória Matriz V#${k}`, box: [xk, xk + t, t, t + B, t, D_ext - t] });
      }
    } else if (p.id === 'P_MATRIX_H' && p.matrixMeta) {
      const rows = Math.max(2, parseInt(p.matrixMeta.rows) || 2);
      for (let j = 1; j < rows; j++) {
        const yj = t + j * (B / rows) - t / 2;
        braceBoxes.push({ id: `P_MATRIX_H_${j}`, label: `Divisória Matriz H#${j}`, box: [t, t + A, yj, yj + t, t, D_ext - t] });
      }
    }
  });

  const reportedBrace = new Set();
  ductPrims.forEach(du => {
    braceBoxes.forEach(br => {
      const key = `${du.id}::${br.id}`;
      if (reportedBrace.has(key)) return;
      const hit = (du.kind === 'box') ? aabbOverlap(du.box, br.box) : cylOverlapAabb(du, br.box);
      if (hit) {
        reportedBrace.add(key);
        collisions.push({
          code: 'PORT_BRACE_3D_COLLISION',
          ductId: du.id,
          targetId: br.id,
          msg: `Colisão 3D: ${du.label} intercepta travamento/divisória interna (${br.label}). Ajuste o travamento ou o roteamento do duto.`
        });
      }
    });
  });

  return collisions;
}

function validatePgsGeometry(model, p0Validation) {
  const checks = [];
  const env = model.envelope;
  const t = model.material.thickness;
  const parts = model.parts || [];
  const partMap = {};
  parts.forEach(p => { partMap[p.id] = p; });

  // G01: Dimensões externas
  const g01Pass = Math.abs(env.F - (env.A + 2 * t)) < 0.5 && Math.abs(env.E - (env.B + 2 * t)) < 0.5;
  checks.push({ code: 'G01', label: 'Dimensões externas (F, E, C_ext)', pass: g01Pass, detail: `F=${env.F}mm, E=${env.E}mm, C_ext=${env.C_ext}/${env.D_ext}mm` });

  // G02: Dimensões internas
  const g02Pass = env.A > 0 && env.B > 0 && env.C > 0 && env.D > 0;
  checks.push({ code: 'G02', label: 'Dimensões internas (A, B, C, D)', pass: g02Pass, detail: `A=${env.A}mm, B=${env.B}mm, C=${env.C}/${env.D}mm` });

  // G03: Espessura real dos painéis
  const g03Pass = parts.filter(p => p.kind === 'mdf' || p.kind === 'divider').every(p => Math.abs(p.thickness - t) < 0.1);
  checks.push({ code: 'G03', label: 'Espessura real dos painéis', pass: g03Pass, detail: `MDF ${t} mm consistente em todos os painéis estruturais` });

  // G04: Volume líquido reconstruído vs alvo
  const isFreeAirModel = (model.topology === 'free-air');
  const g04Pass = isFreeAirModel || Math.abs(model.volumes.deltaL) <= 0.35;
  checks.push({ code: 'G04', label: 'Volume líquido verificado', pass: g04Pass, detail: isFreeAirModel ? 'Baffle Infinito (Vb → ∞ · painel plano)' : `Alvo=${(model.volumes.VbTarget + model.volumes.VrTarget).toFixed(1)}L | Reconstruído=${model.volumes.VnetVerified.toFixed(1)}L (Δ=${model.volumes.deltaL.toFixed(2)}L)` });

  // G05: Volume driver
  const g05Pass = model.volumes.Vsub >= 0;
  checks.push({ code: 'G05', label: 'Volume ocupado pelo(s) driver(s)', pass: g05Pass, detail: `Vsub=${model.volumes.Vsub.toFixed(2)}L (${model.drivers[0] ? model.drivers[0].mountMode : 'normal'})` });

  // G06: Volume dutos
  const g06Pass = model.volumes.Vduto >= 0;
  checks.push({ code: 'G06', label: 'Volume ocupado pelos dutos', pass: g06Pass, detail: `Vduto=${model.volumes.Vduto.toFixed(2)}L` });

  // G07: Volume reforços (desconta furos circulares quando Window Brace / Painel Matriz)
  const battenVol = parts.filter(p => p.kind === 'batten').reduce((acc, p) => {
    const holesA = (p.braceMeta && p.braceMeta.holesAreaMm2) ? p.braceMeta.holesAreaMm2 : 0;
    const netA = Math.max(50.0 * p.cutSize.h, p.cutSize.w * p.cutSize.h - holesA);
    return acc + (p.qty * netA * p.thickness) / 1e6;
  }, 0);
  const g07Pass = Math.abs(battenVol - model.volumes.Vbracing) <= 0.15;
  checks.push({ code: 'G07', label: 'Volume ocupado pelos reforços', pass: g07Pass, detail: `Vtravas=${model.volumes.Vbracing.toFixed(2)}L` });

  // G08: Interferências e colisões (2D P0 + 3D profundidade duto + CAD-03 duto×driver/travamentos)
  const p0Crit = (p0Validation && p0Validation.issues) ? p0Validation.issues.filter(i => i.level === 'critical') : [];
  const sc41 = parts.some(pt => pt.orient === 'DUTO_L2') ? (model.cutouts || []).find(c => c.kind === 'port' && c.shape === 'slot') : null;
  const minZ = sc41 ? Math.min(sc41.w || 40, sc41.h || 40) - 0.5 : 39.5;
  const ductColl3d = (model.ducts || []).some(du => du.axis === '-Y' ? du.origin[1] < t + 39.5 : (du.axis === '-X' ? du.origin[0] < t + 39.5 : du.origin[2] < t + minZ));
  const col3d = Array.isArray(model.collisions3d) ? model.collisions3d.filter(c => c.severity !== 'warn') : [];
  // SUÍTE 41 (41.7): obstrução do canal Planar — geometria real em 06b (seção×travamento/círculo do driver)
  const channels41 = Array.isArray(model.acousticChannels) ? model.acousticChannels : [];
  const channelObstruction41 = planarChannelObstructed(model, parts, t);
  const g08Pass = p0Crit.length === 0 && !ductColl3d && col3d.length === 0 && !channelObstruction41;
  const g08Codes = [...p0Crit.map(i => i.code), ...(ductColl3d ? ['DUCT_3D_COLLISION'] : []), ...col3d.map(c => c.code), ...(channelObstruction41 ? ['CHANNEL_OBSTRUCTION'] : [])];
  checks.push({ code: 'G08', label: 'Interferências e colisões (2D + 3D)', pass: g08Pass, detail: g08Pass ? 'Zero colisões de furos e sólidos' : g08Codes.join(', ') });

  // G09: SUÍTE 41 — três estados em 06b (Planar selada/ventilada); demais topologias: regra clássica (CAD-02: Lv > t)
  const g09Planar41 = planarG09State(model, channels41, partMap, t);
  let g09Pass, g09Detail;
  if (g09Planar41) {
    g09Pass = g09Planar41.pass;
    g09Detail = g09Planar41.detail;
  } else {
    g09Pass = (model.ducts || []).every(du => Number.isFinite(du.lvMm) && du.lvMm > t);
    g09Detail = (model.ducts && model.ducts.length) ? model.ducts.map(d => `${d.id}=${d.lvMm}mm`).join(', ') : 'Sem duto (selada)';
  }
  checks.push({ code: 'G09', label: 'Comprimento físico dos dutos (Lv)', pass: g09Pass, detail: g09Detail });

  // G10: Recortes e furos vinculados a partId válido
  const g10Pass = (model.cutouts || []).every(c => !!partMap[c.partId]);
  checks.push({ code: 'G10', label: 'Recortes e furos vinculados a painéis', pass: g10Pass, detail: `${model.cutouts.length} recorte(s) validados` });

  // G11: Montagem e encaixes
  const seqIds = new Set((model.manufacturing.assemblySequence || []).map(s => s.partId));
  const g11Pass = (model.joints || []).every(j => !!partMap[j.partA] && !!partMap[j.partB]) && parts.every(p => seqIds.has(p.id));
  checks.push({ code: 'G11', label: 'Montagem, uniões e sequência', pass: g11Pass, detail: `${model.joints.length} uniões · ${model.manufacturing.assemblySequence.length} etapas` });

  // G12: Correspondência 3D <-> Plano de Corte (inclui checagem estrutural 3D vs cutSize em painéis MDF retangulares)
  const cl = model.manufacturing.cutList || [];
  const isTrapModelG12 = !!(env.C_ext && env.D_ext && Math.abs(env.C_ext - env.D_ext) > 0.5);
  const g12Pass = cl.length === parts.length && cl.every((c, i) => {
    const p = parts[i];
    if (c.id !== p.id || Math.abs(c.w - p.cutSize.w) >= 0.05 || Math.abs(c.h - p.cutSize.h) >= 0.05) return false;
    if (p.kind === 'mdf' && !isTrapModelG12 && !p.leftTopExtend && !p.rightTopExtend && !p.frontSplit && !p.topSplit && Array.isArray(p.size)) {
      const dims = p.size.slice().sort((a, b) => b - a);
      const cutSorted = [p.cutSize.w, p.cutSize.h].sort((a, b) => b - a);
      return Math.abs(dims[0] - cutSorted[0]) <= (2 * t + 8) && Math.abs(dims[1] - cutSorted[1]) <= (2 * t + 8);
    }
    return true;
  });
  checks.push({ code: 'G12', label: 'Correspondência 3D ↔ Plano de Corte', pass: g12Pass, detail: `Fonte única: ${parts.length} sólidos === ${cl.length} itens de corte` });

  return checks;
}

function buildPgsGeometryModel(pack) {
  const dm = pack.dimensions;
  const ac = pack.acoustics;
  const dr = pack.driver;
  const t = dm.t;
  const A = dm.A, B = dm.B, C = dm.C_top, D = dm.D_bot, F = dm.F_ext, E = dm.E_ext;
  const C_ext = dm.C_ext_top, D_ext = dm.D_ext_bot;
  const C_med = 0.5 * (C + D);
  const maxD = Math.max(F, E, D_ext, 200);
  const expBase = +(maxD * 0.22).toFixed(1);

  const parts = [];
  const joints = [];
  const ducts = [];
  const cutouts = [];

  // Mapeia cada peça de pack.pieces para um sólido XYZ real (Fonte Única de Verdade)
  const isTrapModel = (dm.shape === 'trapezoidal' && Math.abs(D - C) > 0.5);
  const isBpSlotModel = !!(ac.isBpSlot || (ac.bpChambers && ac.bpChambers.isBpSlot));
  const isBp6ParSlot = !!(isBpSlotModel && ac.bpChambers && ac.bpChambers.isBp6Parallel);
  const isBpDualSlot = !!(isBpSlotModel && ac.bpChambers && ac.bpChambers.dualDiv);
  const bpSlotW = (ac.bpChambers && ac.bpChambers.slotWidthMm) ? ac.bpChambers.slotWidthMm : 60;
  const bpSlotWVr = (ac.bpChambers && ac.bpChambers.slotWidthVrMm) ? ac.bpChambers.slotWidthVrMm : bpSlotW;
  let battenIdx = 0;
  let portIdx = 0;
  (pack.pieces || []).forEach(p => {
    let id = 'P_MISC', origin = [0, 0, 0], size = [p.w, p.h, p.t], explodeDir = [0, 0, 0], explodeDist = expBase, assemblyOrder = 5, frontFace = '+Z', extraMeta = {};
    if (p.orient === 'BASE') {
      const isExtCapBase = (p.h <= D + 0.5 && !ac.planarGeom && ac.boxType !== 'free-air');
      id = 'P_BASE'; origin = [0, 0, isExtCapBase ? t : 0]; size = [F, t, isExtCapBase ? +p.h.toFixed(1) : D_ext]; explodeDir = [0, -1, 0]; explodeDist = +(expBase * 0.85).toFixed(1); assemblyOrder = 1; frontFace = '+Y';
    } else if (p.orient === 'TRÁS') {
      const isExtCapRear = (p.h >= E - 0.5 && !ac.planarGeom && ac.boxType !== 'free-air');
      id = 'P_REAR'; origin = [0, isExtCapRear ? 0 : t, 0]; size = [F, isExtCapRear ? E : B, t]; explodeDir = [0, 0, -1]; assemblyOrder = 2; frontFace = '+Z';
      if (isTrapModel) extraMeta.trapezoid = { cTop: C, dBot: D, angleDeg: dm.angle || 0, rearH: dm.rearH || B };
    } else if (p.orient === 'LADO ESQ/DIR') {
      // Gera referência espacial da lateral esquerda (e segunda instância em X = F - t)
      const isFlushFrontSide = !!(ac.planarGeom || p.h > Math.max(C, D) + 0.5);
      const sideDepth = isFlushFrontSide ? +(D_ext - t).toFixed(1) : +(D_ext - 2 * t).toFixed(1);
      id = 'P_SIDES'; origin = [0, t, t]; size = [t, B, sideDepth]; explodeDir = [-1, 0, 0]; explodeDist = +(expBase * 0.9).toFixed(1); assemblyOrder = 3; frontFace = '+X';
      if (isTrapModel) extraMeta.trapezoid = { cTop: C, dBot: D, angleDeg: dm.angle || 0 };
      if (isBpSlotModel) {
        if (isBp6ParSlot) {
          extraMeta.leftTopExtend = true;
          extraMeta.rightTopExtend = true;
        } else if (!isBpDualSlot) {
          extraMeta.rightTopExtend = true;
        }
      }
    } else if (p.kind === 'divider') {
      if (p.orient === 'PLANAR_DIV' || p.orient === 'PLANAR_DIV_R1') {
        const pl3d = bfResolvePlanarDiv3d(p, ac, { B, D, E, D_ext, t });
        id = pl3d.id; origin = pl3d.origin; size = pl3d.size; frontFace = pl3d.frontFace;
        explodeDir = [0, -0.35, 0.5]; explodeDist = +(expBase * 0.7).toFixed(1); assemblyOrder = 5;
        if (p.qty === 2 && ac.hasCenterDiv) {
          extraMeta.splitByCenterDiv = { xLeft: t, xRight: +(t + p.w + t).toFixed(1) };
        }
      } else if (p.orient === 'PLANAR_TRI') {
        const planarOffT = (Number.isFinite(ac.portOffsetMm) && ac.portOffsetMm < 0) ? ac.portOffsetMm : 0;
        const zRearLimT = (isTrapModel ? (t + Math.max(0, D - C)) : t) + 40;
        const chLenT = Math.max(10, +(D_ext - (t + D + t)).toFixed(1));
        const chZ0T = +Math.max(zRearLimT, (t + D + t) + planarOffT).toFixed(1);
        id = 'P_PLANAR_CHAMFER'; origin = [t, t, chZ0T]; size = [t, p.h, chLenT]; explodeDir = [-0.6, 0.3, 0.6]; explodeDist = +(expBase * 0.75).toFixed(1); assemblyOrder = 5; frontFace = '+X';
        if (ac.hasCenterDiv) extraMeta.dualPlanarTri = true;
      } else if (p.orient === 'CENTER_DIV') {
        const divX = t + (A - t) / 2;
        const divDepth = (ac.planarGeom || p.h > Math.max(C, D) + 0.5) ? +(D_ext - t).toFixed(1) : +(D_ext - 2 * t).toFixed(1);
        id = 'P_CENTER_DIV'; origin = [+divX.toFixed(1), t, t]; size = [t, B, divDepth]; explodeDir = [0, 0.35, 0]; explodeDist = +(expBase * 0.6).toFixed(1); assemblyOrder = 4; frontFace = '+X';
        if (isTrapModel) extraMeta.trapezoid = { cTop: C, dBot: D, angleDeg: dm.angle || 0 };
      } else if (p.orient === 'MATRIX_V') {
        id = 'P_MATRIX_V';
        const vf = ac.vehicleFit || {};
        origin = [+(t + A / Math.max(2, vf.matrixCols || 2) - t / 2).toFixed(1), t, t];
        size = [t, B, +(D_ext - 2 * t).toFixed(1)];
        explodeDir = [0, 0.4, 0]; explodeDist = +(expBase * 0.65).toFixed(1); assemblyOrder = 4; frontFace = '+X';
        extraMeta.matrixMeta = { axis: 'V', cols: vf.matrixCols || 2, rows: vf.matrixRows || 1 };
      } else if (p.orient === 'MATRIX_H') {
        id = 'P_MATRIX_H';
        const vf = ac.vehicleFit || {};
        origin = [t, +(t + B / Math.max(2, vf.matrixRows || 2) - t / 2).toFixed(1), t];
        size = [A, t, +(D_ext - 2 * t).toFixed(1)];
        explodeDir = [0, 0, 0.45]; explodeDist = +(expBase * 0.65).toFixed(1); assemblyOrder = 4; frontFace = '+Y';
        extraMeta.matrixMeta = { axis: 'H', cols: vf.matrixCols || 1, rows: vf.matrixRows || 2 };
      } else if (p.orient === 'WHEEL_ARCH') {
        id = 'P_WHEEL_ARCH';
        const wa = (ac.vehicleFit && ac.vehicleFit.wheelArch) ? ac.vehicleFit.wheelArch : { K: 120, H: 260, J: 180 };
        const wK = Math.max(t, +(wa.K - t).toFixed(1));
        const wJ = Math.max(t, +(wa.J - t).toFixed(1));
        const wH = Math.max(t, Math.min(+(D_ext - 2 * t).toFixed(1), wa.H));
        origin = [t, t, +(Math.max(t, (D_ext - wH) / 2)).toFixed(1)];
        size = [wK, wJ, wH];
        explodeDir = [-0.8, -0.3, 0]; explodeDist = +(expBase * 0.8).toFixed(1); assemblyOrder = 4; frontFace = '+X';
        extraMeta.wheelArch = wa;
      } else if (p.orient === 'PROTECT_BAR') {
        id = 'P_PROTECT_BAR';
        origin = [+(F / 2 - 25).toFixed(1), t, +(D_ext + 20).toFixed(1)];
        size = [50, B, t];
        explodeDir = [0, 0, 1.15]; explodeDist = +(expBase * 0.95).toFixed(1); assemblyOrder = 8; frontFace = '+Z';
      } else if (p.orient === 'DIVISÓRIA_1' || p.orient === 'DIVISÓRIA_2') {
        const aRearS = (ac.bpChambers && ac.bpChambers.A_rear_side) ? ac.bpChambers.A_rear_side : (A / 4);
        const aFront = (ac.bpChambers && ac.bpChambers.A_front) ? ac.bpChambers.A_front : (A / 2);
        const divX = (p.orient === 'DIVISÓRIA_1') ? (t + aRearS) : (t + aRearS + t + aFront);
        id = (p.orient === 'DIVISÓRIA_1') ? 'P_BP_DIVIDER_1' : 'P_BP_DIVIDER_2';
        origin = [+divX.toFixed(1), t, t]; size = [t, B, +(D_ext - 2 * t).toFixed(1)]; explodeDir = [0, 0.35, 0]; explodeDist = +(expBase * 0.6).toFixed(1); assemblyOrder = 4; frontFace = '+X';
        if (isTrapModel) extraMeta.trapezoid = { cTop: C, dBot: D, angleDeg: dm.angle || 0 };
      } else {
        const divX = (ac.bpChambers && ac.bpChambers.A_rear) ? (t + ac.bpChambers.A_rear) : (F / 2 - t / 2);
        id = 'P_BP_DIVIDER'; origin = [+divX.toFixed(1), t, t]; size = [t, B, +(D_ext - 2 * t).toFixed(1)]; explodeDir = [0, 0.35, 0]; explodeDist = +(expBase * 0.6).toFixed(1); assemblyOrder = 4; frontFace = '+X';
        if (isTrapModel) extraMeta.trapezoid = { cTop: C, dBot: D, angleDeg: dm.angle || 0 };
      }
    } else if (p.kind === 'batten') {
      battenIdx++;
      const br = bfResolveBracePgs(p, { ac, pack, F, E, A, B, C, D, C_med, D_ext, t, isTrapModel, battenIdx, expBase, dm });
      id = br.id; origin = br.origin; size = br.size; explodeDir = br.explodeDir;
      explodeDist = br.explodeDist; assemblyOrder = br.assemblyOrder; frontFace = br.frontFace;
      Object.assign(extraMeta, br.extraMeta);
    } else if (p.kind === 'port') {
      portIdx++;
      const isBpTopSlotP = (p.orient === 'DUTO_BP_TOP' || p.orient === 'DUTO_BP_TOP_VR');
      const isSharedVertP = (p.orient === 'DUTO_UNICO_V');
      const isDualVertP = (p.orient === 'DUTO_DUAL_V');
      const isSlotP = /Régua|Divisória Duto/.test(p.name);
      const isTriP = /Triângulo/.test(p.name);
      const isRearP = (p.orient === 'DUTO_BP_TOP_VR' || /Traseira/.test(p.name));
      const isBpTopRoundP = !isBpTopSlotP && !!(ac.bpChambers && ac.bpChambers.isBp);
      id = isRearP ? 'P_PORT_REAR' : `P_PORT_${portIdx}`;
      const portOff = Number(ac.portOffsetMm || 0);
      const clampSpan = (endPos, len) => { const s = Math.max(t, endPos - len); return [s, Math.max(10, endPos - s)]; };
      const zStart = Math.max(t, D_ext + portOff - p.h);
      let ductAxis = '+Z';
      if (isBpTopSlotP) {
        const isRearTop = p.orient === 'DUTO_BP_TOP_VR';
        const wallH = Math.min(B - 40, p.h);
        if (p.h > B - 40 + 0.5) extraMeta.bpSlotClamped = true;
        const yTopSlot = Math.max(t, (E - t) + portOff - wallH);
        const zBackSlot = isTrapModel ? +(t + Math.max(0, D - C) * Math.max(0, Math.min(1, (yTopSlot - t) / Math.max(1, B)))).toFixed(1) : t;
        const zLenSlot = +Math.max(20, (D_ext - t) - zBackSlot).toFixed(1);
        const wX = isRearTop ? (t + bpSlotWVr) : (F - t - bpSlotW - p.t);
        if (isBpDualSlot) {
          const xL = isRearTop ? (t + bpSlotWVr) : (F / 2 - bpSlotW / 2 - p.t);
          const xR = isRearTop ? (F - t - bpSlotWVr - p.t) : (F / 2 + bpSlotW / 2);
          origin = [+xL.toFixed(1), +yTopSlot.toFixed(1), zBackSlot];
          extraMeta.sharedCenterSlot = { xLeft: +xL.toFixed(1), xRight: +xR.toFixed(1) };
        } else origin = [+wX.toFixed(1), +yTopSlot.toFixed(1), zBackSlot];
        size = [p.t, +wallH.toFixed(1), zLenSlot];
        explodeDir = isRearTop ? [-0.4, 0.5, 0] : [0.4, 0.5, 0];
        extraMeta.bpTopSlot = true;
        extraMeta.axis = ductAxis = '-Y';
        if (isTrapModel) extraMeta.trapezoid = { cTop: C, dBot: D, angleDeg: dm.angle || 0 };
      } else if (isSharedVertP) {
        const slotHole = (pack.baffleHoles || []).find(hl => hl.kind === 'port' && hl.shape === 'slot');
        const a3 = (slotHole && slotHole.w) ? slotHole.w : 70;
        const [zStartSlot, slotDrawLen] = bfClampSlotL1Span(D_ext + portOff, p.h, t, ac, pack, { isTrap: isTrapModel, B, C, D });
        const xLeftWall = t + (A - a3 - 2 * p.t) / 2;
        const xRightWall = xLeftWall + p.t + a3;
        origin = [+xLeftWall.toFixed(1), t, +zStartSlot.toFixed(1)];
        size = [p.t, B, +slotDrawLen.toFixed(1)];
        explodeDir = [0, 0, 0.6];
        extraMeta.sharedCenterSlot = { xLeft: +xLeftWall.toFixed(1), xRight: +xRightWall.toFixed(1) };
      } else if (isDualVertP) {
        const slotHole = (pack.baffleHoles || []).find(hl => hl.kind === 'port' && hl.shape === 'slot');
        const sw = (slotHole && slotHole.w) ? slotHole.w : 60;
        const [zStartSlot, slotDrawLen] = bfClampSlotL1Span(D_ext + portOff, p.h, t, ac, pack);
        const xLeftWall = t + sw;
        const xRightWall = F - t - sw - p.t;
        origin = [+xLeftWall.toFixed(1), t, +zStartSlot.toFixed(1)];
        size = [p.t, B, +slotDrawLen.toFixed(1)];
        explodeDir = [0, 0, 0.6];
        extraMeta.sharedCenterSlot = { xLeft: +xLeftWall.toFixed(1), xRight: +xRightWall.toFixed(1) };
      } else if (p.orient === 'DUTO_L2') {
        const l2Res = bfResolveSlotL2Part(ac, p, pack, t, F, E, A, B, D_ext, portOff, { isTrap: isTrapModel, C, D, angle: dm.angle || 0 });
        origin = l2Res.origin; size = l2Res.size; explodeDir = l2Res.explodeDir;
        Object.assign(extraMeta, l2Res.extraMeta);
      } else if (isSlotP) {
        const isH = (ac.slotOrient !== 'vertical');
        const isSideSlotP = (ac.portRouting === 'side_firing' && ac.boxType === 'bass-reflex');
        const slotHole = (pack.baffleHoles || []).find(hl => hl.kind === 'port' && hl.shape === 'slot');
        if (isSideSlotP) {
          const [xStartSide, sideDrawLen] = clampSpan(F - t + portOff, p.h);
          if (isH) {
            const sh = slotHole && slotHole.h ? slotHole.h : 55;
            origin = [+xStartSide.toFixed(1), +(t + sh).toFixed(1), t];
            size = [+sideDrawLen.toFixed(1), p.t, Math.min(C_med, p.w)];
          } else {
            const sw = slotHole && slotHole.w ? slotHole.w : 60;
            origin = [+xStartSide.toFixed(1), t, +(t + sw).toFixed(1)];
            size = [+sideDrawLen.toFixed(1), Math.min(B, p.w), p.t];
          }
          explodeDir = [0.65, 0, 0];
          extraMeta.axis = '-X';
          extraMeta.sideFiring = true;
          ductAxis = '-X';
        } else {
          const slotFrontEnd = D_ext + portOff;
          const [zStartSlot, slotDrawLen] = bfClampSlotL1Span(slotFrontEnd, p.h, t, ac, pack, { isTrap: isTrapModel, B, C, D });
          if (isH) {
            const sh = slotHole && slotHole.h ? slotHole.h : 55;
            if (p.qty === 2 && ac.hasCenterDiv) {
              origin = [t, +(t + sh).toFixed(1), +zStartSlot.toFixed(1)];
              size = [p.w, p.t, +slotDrawLen.toFixed(1)];
              extraMeta.splitByCenterDiv = { xLeft: t, xRight: +(t + p.w + t).toFixed(1) };
            } else {
              const sx = slotHole && Number.isFinite(slotHole.xInt)
                ? Math.max(t, Math.min(F - t - p.w, t + slotHole.xInt - p.w / 2))
                : t;
              origin = [+sx.toFixed(1), +(t + sh).toFixed(1), +zStartSlot.toFixed(1)];
              size = [p.w, p.t, +slotDrawLen.toFixed(1)];
            }
          } else {
            const sw = slotHole && slotHole.w ? slotHole.w : 60;
            const sy = slotHole && Number.isFinite(slotHole.yInt)
              ? Math.max(t, Math.min(E - t - p.w, t + slotHole.yInt - p.w / 2))
              : t;
            origin = [+(t + sw).toFixed(1), +sy.toFixed(1), +zStartSlot.toFixed(1)];
            size = [p.t, p.w, +slotDrawLen.toFixed(1)];
            if (isTrapModel && ac.portRouting === 'l_bend' && ac.portRoutePlan && Number(ac.portRoutePlan.l2Mm) >= 10) {
              const scV = Number(ac.portRoutePlan.clearBackMm) || sw;
              const dSl = Math.max(0, D - C), cA = Math.max(0.5, B / Math.hypot(B, dSl)), hZv = scV / cA;
              const zbV = yy => t + dSl * Math.max(0, Math.min(1, (yy - t) / Math.max(1, B))) + hZv;
              extraMeta.slotL1Trap = { zBackBot: +zbV(sy).toFixed(1), zBackTop: +zbV(sy + p.w).toFixed(1) };
            }
          }
          explodeDir = isH ? [0, -0.35, 0.5] : [-0.5, 0, 0.5];
        }
      } else if (isTriP) {
        const triHoles = (pack.baffleHoles || []).filter(hl => hl.kind === 'port' && hl.shape === 'triangle');
        const ta = triHoles[0] && triHoles[0].triA ? triHoles[0].triA : 140;
        const tb = triHoles[0] && triHoles[0].triB ? triHoles[0].triB : 140;
        const [zStartTri, triDrawLen] = clampSpan((D_ext - t) + portOff, Math.max(10, p.h - t));
        origin = [t, t, +zStartTri.toFixed(1)];
        size = [p.w, p.t, +triDrawLen.toFixed(1)];
        explodeDir = [0, 0, 0.65];
        extraMeta.triMeta = {
          count: p.qty, triA: ta, triB: tb, lvMm: p.h,
          corners: triHoles.map(h => h.cornerIdx),
          items: triHoles.map(h => ({ ci: h.cornerIdx || 0, x0: Number.isFinite(h.x0) ? h.x0 : 0, x1: Number.isFinite(h.x1) ? h.x1 : A }))
        };
      } else if (isBpTopRoundP) {
        const vfHole = (pack.baffleHoles || []).find(hl => hl.kind === 'port' && hl.panel === 'topo' && !/Traseir/i.test(hl.label || ''));
        const vrHole = (pack.baffleHoles || []).find(hl => hl.kind === 'port' && hl.panel === 'topo' && /Traseir/i.test(hl.label || ''));
        const topHole = isRearP ? vrHole : vfHole;
        const aRearEff = ac.bpChambers ? (ac.bpChambers.dualDiv ? ac.bpChambers.A_rear_side : ac.bpChambers.A_rear) : 0;
        const aFrontEff = ac.bpChambers ? ac.bpChambers.A_front : (A / 2);
        const cxTop = (topHole && Number.isFinite(topHole.xExt))
          ? topHole.xExt
          : (isRearP && ac.bpChambers
              ? (t + aRearEff / 2)
              : (ac.bpChambers ? (t + aRearEff + t + aFrontEff / 2) : (F / 2)));
        const czTop = topHole ? (t + topHole.yInt) : (D_ext - C_ext + C_ext / 2);
        const yStartTop = Math.max(t, E + portOff - p.h);
        origin = [+(cxTop - p.w / 2).toFixed(1), +yStartTop.toFixed(1), +(czTop - p.w / 2).toFixed(1)];
        size = [p.w, p.h, p.w];
        explodeDir = [0, 0.75, 0];
        extraMeta.axis = '-Y';
        extraMeta.bpTopRound = true;
        ductAxis = '-Y';
      } else if (ac.portRouting === 'side_firing' && ac.boxType === 'bass-reflex') {
        const xStartSide = Math.max(t, F - t + portOff - p.h);
        origin = [+xStartSide.toFixed(1), +(t + B * 0.5 - p.w * 0.5).toFixed(1), +(t + C_med * 0.5 - p.w * 0.5).toFixed(1)];
        size = [p.h, p.w, p.w];
        explodeDir = [0.75, 0, 0];
        extraMeta.axis = '-X';
        extraMeta.sideFiring = true;
        ductAxis = '-X';
      } else if (ac.boxType === 'planar' && ac.planarGeom && ac.planarGeom.ventTopology === 'round') {
        const pHolePl = (pack.baffleHoles || []).find(hl => hl.kind === 'port' && hl.shape === 'round');
        const pxPl = pHolePl ? (t + pHolePl.xInt - p.w * 0.5) : (F - t - p.w);
        const pyPl = pHolePl ? (t + pHolePl.yInt - p.w * 0.5) : (t + 40);
        const zPl = Math.max(t, (t + D + t) + portOff - p.h);
        origin = [+pxPl.toFixed(1), +pyPl.toFixed(1), +zPl.toFixed(1)];
        size = [p.w, p.w, p.h];
        explodeDir = [0, 0, 0.75];
      } else {
        const px = F - t - p.w;
        const rd = bfResolveRoundDuct3d(ac, p, t, D_ext, portOff);
        origin = [+px.toFixed(1), +(t + 40).toFixed(1), rd.zStart];
        size = [p.w, p.w, rd.lenZ];
        explodeDir = [0, 0, 0.75];
      }
      assemblyOrder = 5; frontFace = extraMeta.sideFiring ? '-X' : ((isBpTopSlotP || isBpTopRoundP) ? '-Y' : '+Z');
      ducts.push({ id, name: p.name, lvMm: Math.round(p.h), origin, size, axis: ductAxis, chamber: isRearP ? 'rear' : 'front' });
    } else if (p.orient === 'CIMA') {
      const isExtCapTop = (p.h <= C + 0.5 && !ac.planarGeom && ac.boxType !== 'free-air');
      const topZ = isTrapModel ? +(D_ext - (isExtCapTop ? (t + p.h) : C_ext)).toFixed(1) : (isExtCapTop ? t : 0);
      // Lote 3 (item 3): largura/offset do Tampo Superior F2 vêm do descritor único do BOM (05c).
      const topPanelsMeta = (ac.bpChambers && ac.bpChambers.topPanel && Array.isArray(ac.bpChambers.topPanel.panels))
        ? ac.bpChambers.topPanel.panels : null;
      const topX = topPanelsMeta && topPanelsMeta.length
        ? +(topPanelsMeta[0].x).toFixed(1)
        : (isBp6ParSlot ? +(t + bpSlotWVr).toFixed(1) : 0);
      id = 'P_TOP'; origin = [topX, E - t, topZ]; size = [+p.w.toFixed(1), t, +p.h.toFixed(1)]; explodeDir = [0, 1, 0]; explodeDist = +(expBase * 0.9).toFixed(1); assemblyOrder = 6; frontFace = '-Y';
      if (isBpDualSlot) {
        extraMeta.topSplit = {
          xLeft: topPanelsMeta && topPanelsMeta[0] ? +(topPanelsMeta[0].x).toFixed(1) : (isBp6ParSlot ? +(t + bpSlotWVr).toFixed(1) : 0),
          xRight: topPanelsMeta && topPanelsMeta[1] ? +(topPanelsMeta[1].x).toFixed(1) : +(F / 2 + bpSlotW / 2).toFixed(1)
        };
      }
    } else if (p.orient === 'FRENTE') {
      id = 'P_FRONT_BAFFLE';
      const isSharedVertFront = (p.qty === 2 && ac.isSharedCenterPort);
      const isPlanarDualFront = (p.qty === 2 && !!ac.planarGeom && ac.hasCenterDiv);
      const isSplitSlotHorizFront3d = (p.qty === 2 && !ac.planarGeom && !isSharedVertFront && ac.hasCenterDiv);
      const isSlotVert1Front = (ac.boxType === 'bass-reflex' && ac.slotOrient === 'vertical' && p.w < A - 0.5 && !isSharedVertFront && !ac.isDualVertSlot);
      const fX = (isSharedVertFront || isPlanarDualFront || isSplitSlotHorizFront3d)
        ? t
        : (isSlotVert1Front ? +(F - t - p.w).toFixed(1) : +((F - p.w) / 2).toFixed(1));
      const fY = (ac.boxType === 'free-air' || p.h >= E - 0.5)
        ? 0
        : (((ac.planarGeom && ac.planarGeom.slotPos === 'top') || ac.isBpSlot) ? t : +(E - t - p.h).toFixed(1));
      const fZ = (ac.boxType === 'free-air') ? 0 : (ac.planarGeom ? +(t + D).toFixed(1) : +(D_ext - t).toFixed(1));
      origin = [fX, Math.max(0, fY), fZ];
      size = [p.w, p.h, t];
      if (isSharedVertFront) extraMeta.frontSplit = { xLeft: t, xRight: +(F - t - p.w).toFixed(1) };
      if (isPlanarDualFront || isSplitSlotHorizFront3d) {
        extraMeta.frontSplit = { xLeft: t, xRight: +(t + p.w + t).toFixed(1) };
        if (isSplitSlotHorizFront3d) extraMeta.splitByCenterDiv = { xLeft: t, xRight: +(t + p.w + t).toFixed(1) };
      }
      explodeDir = [0, 0, 1];
      assemblyOrder = 7;
      frontFace = '+Z';
    }
    parts.push({
      id, name: p.name, kind: p.kind, orient: p.orient, qty: p.qty,
      material: p.kind === 'port' && p.area <= 0 ? 'PVC/ABS' : `MDF ${p.t}mm`,
      thickness: p.t, origin, size,
      cutSize: { w: +p.w.toFixed(1), h: +p.h.toFixed(1), bevelDeg: +p.bev.toFixed(1) },
      ...(Array.isArray(p.asymmetricCut) ? { asymmetricCut: p.asymmetricCut } : {}),
      rotation: [0, 0, 0], frontFace, explodeDir, explodeDist, assemblyOrder,
      cutoutIds: [], jointIds: [], area: p.area, note: p.note, ...extraMeta
    });
  });

  // Cutouts vinculados ao partId hospedeiro
  const partById = {};
  parts.forEach(p => { partById[p.id] = p; });
  (pack.baffleHoles || []).forEach((hl, i) => {
    const cid = `CUT_${hl.kind === 'driver' ? 'DRV' : 'PORT'}_${i + 1}`;
    let hostId = 'P_FRONT_BAFFLE';
    if (hl.panel === 'divisoria_1' && partById.P_BP_DIVIDER_1) hostId = 'P_BP_DIVIDER_1';
    else if (hl.panel === 'divisoria_2' && partById.P_BP_DIVIDER_2) hostId = 'P_BP_DIVIDER_2';
    else if (hl.panel === 'divisoria' && partById.P_BP_DIVIDER) hostId = 'P_BP_DIVIDER';
    else if (hl.panel === 'topo' && partById.P_TOP) hostId = 'P_TOP';
    else if (hl.panel === 'lateral_dir' && partById.P_SIDES) hostId = 'P_SIDES';
    cutouts.push({
      id: cid, partId: hostId, panel: hl.panel || 'frontal', kind: hl.kind, shape: hl.shape, label: hl.label,
      xInt: hl.xInt, yInt: hl.yInt, xExt: hl.xExt, yExt: hl.yExt,
      dia: hl.dia || null, flangeDia: hl.flangeDia || null, w: hl.w || null, h: hl.h || null,
      triA: hl.triA || null, triB: hl.triB || null, cornerIdx: Number.isFinite(hl.cornerIdx) ? hl.cornerIdx : null,
      lvMm: hl.lvMm || 0
    });
    if (partById[hostId]) partById[hostId].cutoutIds.push(cid);
  });

  // Uniões estruturais verificáveis
  const addJoint = (id, a, b, type) => {
    if (partById[a] && partById[b]) {
      joints.push({ id, partA: a, partB: b, type });
      partById[a].jointIds.push(id);
      partById[b].jointIds.push(id);
    }
  };
  addJoint('J_REAR_BASE', 'P_REAR', 'P_BASE', 'butt_glue_screw');
  addJoint('J_SIDES_BASE', 'P_SIDES', 'P_BASE', 'butt_glue_screw');
  addJoint('J_SIDES_TOP', 'P_SIDES', 'P_TOP', 'butt_glue_screw');
  addJoint('J_FRONT_BASE', 'P_FRONT_BAFFLE', 'P_BASE', 'butt_glue_screw');
  addJoint('J_FRONT_TOP', 'P_FRONT_BAFFLE', 'P_TOP', 'butt_glue_screw');
  if (partById.P_BP_DIVIDER) addJoint('J_DIV_BASE', 'P_BP_DIVIDER', 'P_BASE', 'internal_divider');
  if (partById.P_BP_DIVIDER_1) addJoint('J_DIV1_BASE', 'P_BP_DIVIDER_1', 'P_BASE', 'internal_divider');
  if (partById.P_BP_DIVIDER_2) addJoint('J_DIV2_BASE', 'P_BP_DIVIDER_2', 'P_BASE', 'internal_divider');
  if (partById.P_CENTER_DIV) addJoint('J_CENTER_DIV_BASE', 'P_CENTER_DIV', 'P_BASE', 'internal_divider');
  if (partById.P_PLANAR_DIV) addJoint('J_PLANAR_DIV_BASE', 'P_PLANAR_DIV', 'P_BASE', 'planar_throat');
  if (partById.P_PLANAR_CHAMFER) addJoint('J_PLANAR_CHAMFER_FRONT', 'P_PLANAR_CHAMFER', 'P_FRONT_BAFFLE', 'miter_45');

  // SUÍTE 41: Canal acústico da ventilação traseira Planar — síntese/G08/G09 em 06b-cad-planar-channel.js
  // (entidade derivada dos painéis; NÃO é peça: fora de parts/cutList/nesting/BOM/montagem)
  const acousticChannels = buildPlanarAcousticChannels(ac, dr, { A, B, E, D_ext, t, partById });

  const isFreeAirModel = (ac.boxType === 'free-air');
  const isBp = !!(ac.bpChambers && ac.bpChambers.isBp);
  const internalDivCnt = isBp ? (ac.bpChambers.dualDiv ? 2 : 1) : (ac.hasCenterDiv ? 1 : 0);
  const A_net = Math.max(100, A - internalDivCnt * t);
  const VgrossFromParts = isFreeAirModel ? 0 : +((A_net * B * C_med) / 1e6).toFixed(2);
  const VnetVerified = isFreeAirModel ? 0 : +(VgrossFromParts - ac.Vsub - ac.Vduto - ac.Vbracing - (ac.Vmatrix || 0) - (ac.VwheelArch || 0)).toFixed(2);
  const targetNet = isFreeAirModel ? 0 : +(ac.Vb + (ac.Vr || 0)).toFixed(2);

  const sheetLayout = computeSheetNesting2D(parts, 2750, 1830, 3);
  const assemblySequence = buildAssemblySequence(parts);
  const cutList = parts.map(p => ({ id: p.id, name: p.name, qty: p.qty, w: p.cutSize.w, h: p.cutSize.h, t: p.thickness, bevelDeg: p.cutSize.bevelDeg, ...(Array.isArray(p.asymmetricCut) ? { asymmetricCut: p.asymmetricCut } : {}) }));

  const model = {
    schema: 'bassforge-pgs/v1',
    topology: ac.boxType,
    units: { length: 'mm', angle: 'deg', volume: 'L' },
    coordinateSystem: { x: 'width', y: 'height', z: 'depth', origin: 'ext-bottom-left-rear' },
    material: { name: 'MDF', thickness: t, densityKgM3: 750, sheetW: 2750, sheetH: 1830, kerfMm: 3 },
    envelope: { shape: dm.shape || 'rectangular', angleDeg: dm.angle || 0, A, B, C, D, F, E, C_ext, D_ext },
    parts, cutouts, ducts,
    acousticChannels, planarGeom: ac.planarGeom || null,
    drivers: [{ name: dr.name, qty: dr.nDrivers, diaIn: dr.dia_in, mountMode: ac.mountMode || 'normal', vSub: ac.Vsub }],
    joints,
    dimensions: [
      { key: 'F', label: 'Largura Externa', value: F }, { key: 'E', label: 'Altura Externa', value: E },
      { key: 'A', label: 'Largura Interna', value: A }, { key: 'B', label: 'Altura Interna', value: B },
      { key: 'C', label: 'Profundidade Sup. Int.', value: C }, { key: 'D', label: 'Profundidade Inf. Int.', value: D },
      { key: 'T', label: 'Espessura MDF', value: t }
    ],
    volumes: {
      VbTarget: ac.Vb, VrTarget: ac.Vr || 0, Vsub: ac.Vsub, Vduto: ac.Vduto, Vbracing: ac.Vbracing,
      VgrossFromParts, VnetVerified, deltaL: +(VnetVerified - targetNet).toFixed(2)
    },
    manufacturing: { cutList, sheetLayout, assemblySequence },
    collisions3d: [],
    validation: []
  };
  model.collisions3d = detectPgs3dCollisions(model, ac);
  model.validation = validatePgsGeometry(model, pack.validation);
  return model;
}

