// ═══ WoodLock CAD — Renderers 2D/3D Canvas, Órbita & Controles de Vista (Extraído de 06-cad-pgs-3d.js) ═══
function setWoodlockExplode(ratio) {
  wlExplodeRatio = Math.max(0, Math.min(1, parseFloat(ratio) || 0));
  document.querySelectorAll('[data-wl-exp]').forEach(b => {
    b.classList.toggle('active', Math.abs(parseFloat(b.getAttribute('data-wl-exp')) - wlExplodeRatio) < 0.05);
  });
  const titleEl = document.getElementById('wlCanvasTitle');
  if (titleEl && wlViewMode === 'exploded') {
    titleEl.textContent = `Vista 3D ${wlExplodeRatio < 0.05 ? 'Montada (0%)' : `Explodida (${Math.round(wlExplodeRatio * 100)}%)`}`;
  }
  renderActiveWoodlockCanvas();
}

function setWoodlockViewMode(mode) {
  wlViewMode = ['blueprint', 'exploded', 'cutplan', 'nesting'].includes(mode) ? mode : 'blueprint';
  document.querySelectorAll('[data-wl-view]').forEach(b => {
    b.classList.toggle('active', b.getAttribute('data-wl-view') === wlViewMode);
  });
  const expBar = document.getElementById('wlExplodeBar');
  if (expBar) expBar.style.display = (wlViewMode === 'exploded') ? 'inline-flex' : 'none';
  const titleEl = document.getElementById('wlCanvasTitle');
  if (titleEl) {
    titleEl.textContent = wlViewMode === 'exploded'
      ? `Vista 3D ${wlExplodeRatio < 0.05 ? 'Montada (0%)' : `Explodida (${Math.round(wlExplodeRatio * 100)}%)`}`
      : (wlViewMode === 'cutplan'
        ? 'Planificação de Peças (Cut-Plan 2D) — Quantidades e Cotas'
        : (wlViewMode === 'nesting'
          ? 'Distribuição na Chapa MDF 2750×1830 mm (Nesting 2D)'
          : 'Blueprint Técnico Lateral (Lv vs C) e Frontal'));
  }
  renderActiveWoodlockCanvas();
}

function renderActiveWoodlockCanvas() {
  if (!lastBuildPack) return;
  const dm = lastBuildPack.dimensions;
  const ac = lastBuildPack.acoustics;
  if (wlViewMode === 'exploded') {
    drawWoodlockExploded3D(lastBuildPack, null, wlExplodeRatio);
  } else if (wlViewMode === 'cutplan') {
    drawWoodlockCutPlan2D(lastBuildPack);
  } else if (wlViewMode === 'nesting') {
    drawWoodlockNesting2D(lastBuildPack);
  } else {
    drawWoodlockBlueprint({
      boxType: ac.boxType,
      A: dm.A, B: dm.B, C_top: dm.C_top, D_bot: dm.D_bot, F_ext: dm.F_ext, E_ext: dm.E_ext, t: dm.t,
      isTrap: dm.shape === 'trapezoidal',
      isVented: ['bass-reflex', 'bp4', 'bp6'].includes(ac.boxType),
      lvMm: ac.lvMm,
      bpChambers: ac.bpChambers,
      planarGeom: ac.planarGeom,
      mountMode: ac.mountMode,
      validation: lastBuildPack.validation
    });
  }
}

let wlCamYaw = -0.58;
let wlCamPitch = 0.40;
let wlCamZoom = 1.0;
let wlCamXray = false;
let _wlOrbitBound = false;

function toggleWoodlockXray() {
  wlCamXray = !wlCamXray;
  const b = document.getElementById('btnWlXray');
  if (b) b.classList.toggle('active', wlCamXray);
  if (typeof saveUserPrefs === 'function') saveUserPrefs();
  renderActiveWoodlockCanvas();
}

function resetWoodlockCam() {
  wlCamYaw = -0.58;
  wlCamPitch = 0.40;
  wlCamZoom = 1.0;
  renderActiveWoodlockCanvas();
}

function bindWoodlock3dOrbit() {
  if (_wlOrbitBound) return;
  const cv = document.getElementById('woodlockCanvas');
  if (!cv || typeof cv.addEventListener !== 'function') return;
  _wlOrbitBound = true;
  let dragging = false, lx = 0, ly = 0;
  cv.addEventListener('mousedown', e => {
    if (wlViewMode !== 'exploded') return;
    dragging = true; lx = e.clientX; ly = e.clientY;
    cv.style.cursor = 'grabbing';
  });
  window.addEventListener('mousemove', e => {
    if (!dragging || wlViewMode !== 'exploded') return;
    const dx = e.clientX - lx, dy = e.clientY - ly;
    lx = e.clientX; ly = e.clientY;
    wlCamYaw += dx * 0.0085;
    wlCamPitch = Math.max(-1.35, Math.min(1.35, wlCamPitch + dy * 0.0085));
    renderActiveWoodlockCanvas();
  });
  window.addEventListener('mouseup', () => {
    if (dragging) {
      dragging = false;
      cv.style.cursor = 'grab';
    }
  });
  cv.addEventListener('wheel', e => {
    if (wlViewMode !== 'exploded') return;
    e.preventDefault();
    wlCamZoom = Math.max(0.55, Math.min(2.5, wlCamZoom * (e.deltaY > 0 ? 0.92 : 1.08)));
    renderActiveWoodlockCanvas();
  }, { passive: false });
  cv.addEventListener('dblclick', () => {
    if (wlViewMode === 'exploded') resetWoodlockCam();
  });
  if (typeof bfBindTouchOrbit3D === 'function') {
    bfBindTouchOrbit3D(
      cv,
      () => ({ active: wlViewMode === 'exploded', yaw: wlCamYaw, pitch: wlCamPitch, zoom: wlCamZoom }),
      st => { wlCamYaw = st.yaw; wlCamPitch = st.pitch; wlCamZoom = st.zoom; renderActiveWoodlockCanvas(); },
      resetWoodlockCam
    );
  }
}

/**
 * Visualizador 3D Sólido Interativo 360° (estilo SketchUp) lendo EXCLUSIVAMENTE pack.geometry.parts (PGS).
 * Suporta arrastar com o mouse (Orbit 360°), scroll (Zoom), Raio-X e explosão 0%/50%/100%.
 */
function initWoodlockCanvas(targetCanvas, defW, defH) {
  const cv = targetCanvas || document.getElementById('woodlockCanvas');
  if (!cv || typeof cv.getContext !== 'function') return null;
  const ctx = cv.getContext('2d');
  if (!ctx) return null;
  const dpr = targetCanvas ? 1 : (window.devicePixelRatio || 1);
  const w = targetCanvas ? (targetCanvas.width || 920) : (cv.clientWidth || defW);
  const h = targetCanvas ? (targetCanvas.height || 360) : (cv.clientHeight || defH);
  if (!targetCanvas) {
    cv.width = Math.max(1, Math.round(w * dpr));
    cv.height = Math.max(1, Math.round(h * dpr));
    ctx.scale(dpr, dpr);
  }
  ctx.fillStyle = '#060911';
  ctx.fillRect(0, 0, w, h);
  return { cv, ctx, w, h };
}

function drawWoodlockExploded3D(pack, targetCanvas, explodeRatio = 1.0) {
  bindWoodlock3dOrbit();
  if (!pack) return;
  const setup = initWoodlockCanvas(targetCanvas, 500, 350);
  if (!setup) return;
  const { ctx, w, h } = setup;
  const geom = pack.geometry || buildPgsGeometryModel(pack);

  const env = geom.envelope;
  const ac = pack.acoustics;
  const F = env.F, E = env.E, D = env.D_ext, t = geom.material.thickness;
  const er = Math.max(0, Math.min(1, Number.isFinite(explodeRatio) ? explodeRatio : 1.0));
  const yaw = targetCanvas ? -0.58 : wlCamYaw;
  const pitch = targetCanvas ? 0.40 : wlCamPitch;
  const zoom = targetCanvas ? 1.0 : wlCamZoom;
  const xray = targetCanvas ? false : wlCamXray;

  if (!xray && typeof bfRenderWoodlockWebGL === 'function' &&
    bfRenderWoodlockWebGL(pack, geom, setup, { er, yaw, pitch, zoom, dpr: targetCanvas ? 1 : (window.devicePixelRatio || 1) })) {
    const gPassCountW = (geom.validation || []).filter(v => v.pass).length;
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 11px var(--font)';
    ctx.fillText(`3D INTERATIVO · WebGL (${Math.round(er * 100)}% EXPLOSÃO) — ${ac.boxType.toUpperCase()} · PGS ${gPassCountW}/${geom.validation.length}`, 14, 18);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '10.5px var(--font)';
    ctx.fillText('Arraste: Girar 360° · Scroll: Zoom · Duplo-clique: Redefinir', 14, 33);
    ctx.fillStyle = '#38bdf8';
    ctx.font = '10px var(--mono)';
    const bpTxtW = (ac.bpChambers && ac.bpChambers.isBp) ? ` | VR(A)=${ac.bpChambers.A_rear.toFixed(0)} · VF(G)=${ac.bpChambers.A_front.toFixed(0)}mm` : '';
    ctx.fillText(`F=${F.toFixed(0)} · E=${E.toFixed(0)} · A=${env.A.toFixed(0)} · B=${env.B.toFixed(0)} · C=${env.C.toFixed(0)}/${env.D.toFixed(0)} mm · MDF ${t}mm${bpTxtW}`, 14, h - 10);
    return;
  }

  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const maxD = Math.max(F, E, D, 200);
  const exp = maxD * 0.22 * er;
  const tanHalf = Math.tan((17 * Math.PI) / 180);
  const minDim = Math.min(w, h);
  const camDist = (maxD + 1.8 * exp) / (2.0 * tanHalf * 0.62 * zoom);
  const focal = (minDim * 0.5) / tanHalf;
  const ox = w * 0.50;
  const oy = h * 0.47;

  const project = (x, y, z) => {
    const px = x - F / 2, py = y - E / 2, pz = z - D / 2;
    const rx = px * cy - pz * sy;
    const rz1 = px * sy + pz * cy;
    const ry = py * cp - rz1 * sp;
    const rz = py * sp + rz1 * cp;
    const pSc = focal / Math.max(10, camDist - rz);
    return { x: ox + rx * pSc, y: oy - ry * pSc, z: rz };
  };

  // Iluminação 2 pontos + hemisfério no modo opaco (06b-cad-planar-channel.js)
  const shadeRgb = (base, nx, ny, nz, alpha) => (typeof bfShadeFace3D === 'function')
    ? bfShadeFace3D(base, nx, ny, nz, cy, sy, cp, sp, alpha, !xray)
    : `rgba(${base[0]},${base[1]},${base[2]},${alpha})`;

  const faces = [];
  const opaqueAssembled = !xray && er < 0.01;
  const aoBlend = !xray ? Math.max(0, 1 - er * 4) : 0;
  const aoRgb = (rgb, f) => (typeof bfApplyAoRgb === 'function') ? bfApplyAoRgb(rgb, f) : rgb;
  const isIntShellFace = (pid, n, x0) => (
    (pid === 'P_BASE' && n[1] > 0.5) || (pid === 'P_TOP' && n[1] < -0.5) ||
    (pid === 'P_REAR' && n[2] > 0.5) || (pid === 'P_FRONT_BAFFLE' && n[2] < -0.5) ||
    (pid === 'P_SIDES' && ((x0 < F * 0.5 && n[0] > 0.5) || (x0 > F * 0.5 && n[0] < -0.5)))
  );
  const isShellPartId = pid => {
    if (!pid) return false;
    if (pid === 'P_TOP' || pid === 'P_BASE' || pid === 'P_REAR' || pid === 'P_SIDES') return true;
    if (pid === 'P_FRONT_BAFFLE') return ac.boxType !== 'planar';
    return false;
  };
  const pushBoxFaces = (x0, y0, z0, dx, dy, dz, baseRgb, strokeCol, alpha, partId) => {
    const pts = [
      project(x0, y0, z0), project(x0 + dx, y0, z0), project(x0 + dx, y0, z0 + dz), project(x0, y0, z0 + dz),
      project(x0, y0 + dy, z0), project(x0 + dx, y0 + dy, z0), project(x0 + dx, y0 + dy, z0 + dz), project(x0, y0 + dy, z0 + dz)
    ];
    const isFrontP = (partId === 'P_FRONT_BAFFLE');
    const isTopP = (partId === 'P_TOP');
    const isDivP = !!(partId && partId.startsWith('P_BP_DIVIDER'));
    const isShellP = isShellPartId(partId);
    const quads = [
      { idxs: [0, 1, 2, 3], n: [0, -1, 0], u: dx, v: dz, cutoutFace: isTopP ? 'top' : null, cutoutCoord: y0 },
      { idxs: [4, 7, 6, 5], n: [0, 1, 0], u: dx, v: dz, cutoutFace: isTopP ? 'top' : null, cutoutCoord: y0 + dy },
      { idxs: [0, 4, 5, 1], n: [0, 0, -1], u: dx, v: dy, cutoutFace: isFrontP ? 'front' : null, cutoutCoord: z0 },
      { idxs: [3, 2, 6, 7], n: [0, 0, 1], u: dx, v: dy, cutoutFace: isFrontP ? 'front' : null, cutoutCoord: z0 + dz },
      { idxs: [0, 3, 7, 4], n: [-1, 0, 0], u: dy, v: dz, cutoutFace: isDivP ? 'divider' : null, cutoutCoord: x0 },
      { idxs: [1, 5, 6, 2], n: [1, 0, 0], u: dy, v: dz, cutoutFace: isDivP ? 'divider' : null, cutoutCoord: x0 + dx }
    ];
    quads.forEach(q => {
      const rnz = q.n[1] * sp + (q.n[0] * sy + q.n[2] * cy) * cp;
      if (!xray && rnz < -0.02 && !(q.cutoutFace && er > 0.01)) return;
      const avgZ = (pts[q.idxs[0]].z + pts[q.idxs[1]].z + pts[q.idxs[2]].z + pts[q.idxs[3]].z) * 0.25;
      const isEdge = !xray && Math.min(q.u, q.v) <= t + 2 && Math.max(q.u, q.v) > t * 2.5;
      const isIntShell = isShellP && isIntShellFace(partId, q.n, x0);
      let fRgb = isEdge ? [Math.round(baseRgb[0] * 0.80), Math.round(baseRgb[1] * 0.78), Math.round(baseRgb[2] * 0.75)] : baseRgb;
      if (aoBlend > 0) {
        if (isIntShell) fRgb = aoRgb(fRgb, 1 - 0.44 * aoBlend);
        else if (!isShellP && !(isEdge && q.n[2] > 0.5)) fRgb = aoRgb(fRgb, 1 - 0.28 * aoBlend);
      }
      const layer = !opaqueAssembled ? 0 : (isShellP ? (isIntShell ? 0 : 2) : 1);
      faces.push({
        layer,
        depth: avgZ,
        pts: q.idxs.map(i => pts[i]),
        fill: shadeRgb(fRgb, q.n[0], q.n[1], q.n[2], alpha),
        stroke: strokeCol,
        partId,
        cutoutFace: q.cutoutFace,
        cutoutCoord: q.cutoutCoord,
        xMin: x0,
        xMax: x0 + dx
      });
    });
  };

  const colInfo = (typeof bfGetCollidingPartSet === 'function') ? bfGetCollidingPartSet(geom) : null;
  const isPu3d = (typeof wl3dMaterial !== 'undefined' && wl3dMaterial === 'pu');
  const partColors = p => {
    if (colInfo && colInfo.partIds.has(p.id)) {
      return !xray ? [[220, 38, 38], '#7f1d1d'] : [[239, 68, 68], '#fca5a5'];
    }
    if (p.kind === 'batten') {
      return !xray ? [[56, 168, 212], '#124866'] : [[56, 189, 248], '#7dd3fc'];
    }
    if (!xray) {
      return isPu3d ? [[34, 39, 49], '#111827'] : [[214, 182, 138], '#4a3520'];
    }
    return isPu3d ? [[44, 52, 66], '#64748b'] : [[203, 174, 134], '#38bdf8'];
  };

  const isTrap3d = (env.shape === 'trapezoidal' && Math.abs((env.D || 0) - (env.C || 0)) > 0.5);
  const zRb3d = t;
  const zRt3d = t + Math.max(0, (env.D || (D - 2 * t)) - (env.C || (D - 2 * t)));

  const pushTrapSideFaces = (x0, y0, zFront, dy, thick, baseRgb, strokeCol, alpha, partId, clipY, zBotO, zTopO) => {
    const zb = Number.isFinite(zBotO) ? zBotO : (clipY ? zRb3d + (zRt3d - zRb3d) * Math.max(0, Math.min(1, (y0 - t) / Math.max(1, env.B))) : zRb3d);
    const zt = Number.isFinite(zTopO) ? zTopO : (clipY ? zRb3d + (zRt3d - zRb3d) * Math.max(0, Math.min(1, (y0 + dy - t) / Math.max(1, env.B))) : zRt3d);
    const pts = [
      project(x0, y0, zb), project(x0 + thick, y0, zb), project(x0 + thick, y0, zFront), project(x0, y0, zFront),
      project(x0, y0 + dy, zt), project(x0 + thick, y0 + dy, zt), project(x0 + thick, y0 + dy, zFront), project(x0, y0 + dy, zFront)
    ];
    const isDivP = !!(partId && partId.startsWith('P_BP_DIVIDER'));
    const trapLayer = opaqueAssembled ? (isShellPartId(partId) ? 2 : 1) : 0;
    const quads = [
      { idxs: [0, 1, 2, 3], n: [0, -1, 0] }, { idxs: [4, 7, 6, 5], n: [0, 1, 0] },
      { idxs: [0, 4, 5, 1], n: [0, 0, -1] }, { idxs: [3, 2, 6, 7], n: [0, 0, 1] },
      { idxs: [0, 3, 7, 4], n: [-1, 0, 0], cutoutFace: isDivP ? 'divider' : null, cutoutCoord: x0 },
      { idxs: [1, 5, 6, 2], n: [1, 0, 0], cutoutFace: isDivP ? 'divider' : null, cutoutCoord: x0 + thick }
    ];
    quads.forEach(q => {
      const rnz = q.n[1] * sp + (q.n[0] * sy + q.n[2] * cy) * cp;
      if (!xray && rnz < -0.02) return;
      const avgZ = (pts[q.idxs[0]].z + pts[q.idxs[1]].z + pts[q.idxs[2]].z + pts[q.idxs[3]].z) * 0.25;
      const isIntTrap = isShellPartId(partId) && isIntShellFace(partId, q.n, x0);
      let tRgb = baseRgb;
      if (aoBlend > 0) {
        if (isIntTrap) tRgb = aoRgb(tRgb, 1 - 0.44 * aoBlend);
        else if (!isShellPartId(partId)) tRgb = aoRgb(tRgb, 1 - 0.28 * aoBlend);
      }
      faces.push({
        depth: avgZ,
        layer: !opaqueAssembled ? 0 : (isShellPartId(partId) ? (isIntTrap ? 0 : 2) : 1),
        pts: q.idxs.map(i => pts[i]),
        fill: shadeRgb(tRgb, q.n[0], q.n[1], q.n[2], alpha),
        stroke: strokeCol,
        partId,
        cutoutFace: q.cutoutFace,
        cutoutCoord: q.cutoutCoord
      });
    });
  };

  const pushCylinderFaces = (cx, cy0, cz0, r, len, axis, baseRgb, strokeCol, alpha) => {
    const segs = 12;
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2, a1 = ((i + 1) / segs) * Math.PI * 2;
      const ca0 = Math.cos(a0) * r, sa0 = Math.sin(a0) * r, ca1 = Math.cos(a1) * r, sa1 = Math.sin(a1) * r;
      let p0, p1, p2, p3;
      if (axis === '-Y') {
        p0 = project(cx + ca0, cy0, cz0 + sa0); p1 = project(cx + ca1, cy0, cz0 + sa1);
        p2 = project(cx + ca1, cy0 + len, cz0 + sa1); p3 = project(cx + ca0, cy0 + len, cz0 + sa0);
      } else if (axis === '-X') {
        p0 = project(cx, cy0 + ca0, cz0 + sa0); p1 = project(cx, cy0 + ca1, cz0 + sa1);
        p2 = project(cx + len, cy0 + ca1, cz0 + sa1); p3 = project(cx + len, cy0 + ca0, cz0 + sa0);
      } else {
        p0 = project(cx + ca0, cy0 + sa0, cz0); p1 = project(cx + ca1, cy0 + sa1, cz0);
        p2 = project(cx + ca1, cy0 + sa1, cz0 + len); p3 = project(cx + ca0, cy0 + sa0, cz0 + len);
      }
      const am = 0.5 * (a0 + a1);
      faces.push({
        layer: opaqueAssembled ? 1 : 0,
        depth: (p0.z + p1.z + p2.z + p3.z) * 0.25,
        pts: [p0, p1, p2, p3],
        fill: shadeRgb(baseRgb, Math.cos(am), Math.sin(am), 0, alpha),
        stroke: strokeCol
      });
    }
  };

  const pushElbow90Faces = (cx, cy, zStart, r, R_in, dirX, baseRgb, strokeCol, alpha) => {
    const R = Math.max(r * 1.15, R_in);
    const xc = cx + dirX * R;
    const zc = zStart;
    const arcSegs = 6;
    const radSegs = 12;
    const ringPt = (th, a) => {
      const rx = -dirX * Math.cos(th);
      const rz = -Math.sin(th);
      const ca = Math.cos(a) * r;
      const sa = Math.sin(a) * r;
      return project(xc + (R + ca) * rx, cy + sa, zc + (R + ca) * rz);
    };
    for (let j = 0; j < arcSegs; j++) {
      const th0 = (j / arcSegs) * (Math.PI * 0.5);
      const th1 = ((j + 1) / arcSegs) * (Math.PI * 0.5);
      const thm = 0.5 * (th0 + th1);
      for (let i = 0; i < radSegs; i++) {
        const a0 = (i / radSegs) * Math.PI * 2;
        const a1 = ((i + 1) / radSegs) * Math.PI * 2;
        const am = 0.5 * (a0 + a1);
        const p0 = ringPt(th0, a0), p1 = ringPt(th0, a1);
        const p2 = ringPt(th1, a1), p3 = ringPt(th1, a0);
        const nx = -dirX * Math.cos(thm) * Math.cos(am);
        const ny = Math.sin(am);
        const nz = -Math.sin(thm) * Math.cos(am);
        faces.push({
          layer: opaqueAssembled ? 1 : 0,
          depth: (p0.z + p1.z + p2.z + p3.z) * 0.25,
          pts: [p0, p1, p2, p3],
          fill: shadeRgb(aoBlend > 0 ? aoRgb(baseRgb, 1 - 0.26 * aoBlend) : baseRgb, nx, ny, nz, alpha),
          stroke: strokeCol
        });
      }
    }
  };

  const pushPrismFaces = (quadXY, z0, z1, baseRgb, strokeCol, alpha) => {
    const pB = quadXY.map(([x, y]) => project(x, y, z0));
    const pF = quadXY.map(([x, y]) => project(x, y, z1));
    const pRgb = aoBlend > 0 ? aoRgb(baseRgb, 1 - 0.26 * aoBlend) : baseRgb;
    const pushQ = (pts, nx, ny, nz) => {
      const rnz = ny * sp + (nx * sy + nz * cy) * cp;
      if (!xray && rnz < -0.02) return;
      const avgZ = (pts[0].z + pts[1].z + pts[2].z + pts[3].z) * 0.25;
      faces.push({ layer: opaqueAssembled ? 1 : 0, depth: avgZ, pts, fill: shadeRgb(pRgb, nx, ny, nz, alpha), stroke: strokeCol });
    };
    pushQ([pB[0], pB[1], pB[2], pB[3]], 0, 0, -1);
    pushQ([pF[0], pF[3], pF[2], pF[1]], 0, 0, 1);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      const dx = quadXY[j][0] - quadXY[i][0];
      const dy = quadXY[j][1] - quadXY[i][1];
      const len = Math.max(1e-6, Math.hypot(dx, dy));
      pushQ([pB[i], pB[j], pF[j], pF[i]], dy / len, -dx / len, 0);
    }
  };

  let frontOz = D - t, frontDz = t;
  (geom.parts || []).forEach(p => {
    const [rgb, scCol] = partColors(p);
    const alpha = xray ? (p.kind === 'mdf' ? 0.34 : 0.78) : 0.96;
    const ex = p.explodeDir[0] * p.explodeDist * er;
    const ey = p.explodeDir[1] * p.explodeDist * er;
    const ez = p.explodeDir[2] * p.explodeDist * er;
    const oxP = p.origin[0] + ex, oyP = p.origin[1] + ey, ozP = p.origin[2] + ez;

    if (p.kind === 'port' && p.area <= 0) {
      const pAlpha = xray ? 0.65 : 0.95;
      const portOff3d = Number((pack.acoustics && pack.acoustics.portOffsetMm) || 0);
      const clampCylSpan = (endPos, len) => { const s = Math.max(t, endPos - len); return [s, Math.max(10, endPos - s)]; };
      if (p.bpTopRound) {
        const r = p.size[0] / 2;
        const isRear = (p.id === 'P_PORT_REAR');
        const holes = (geom.cutouts || []).filter(c => c.kind === 'port' && c.shape === 'round' && c.partId === 'P_TOP' && ((/Traseir/.test(c.label || '')) === isRear));
        const list = holes.length ? holes : (isRear ? [] : (geom.cutouts || []).filter(c => c.kind === 'port' && c.shape === 'round' && c.partId === 'P_TOP'));
        list.forEach(ch => {
          const lv = ch.lvMm || p.size[1];
          const cz = (isTrap3d ? zRt3d : t) + ch.yInt + ez;
          const [yStartTop, drawLenTop] = clampCylSpan(E + portOff3d, lv);
          pushCylinderFaces(t + ch.xInt + ex, yStartTop + ey, cz, r, drawLenTop, '-Y', [251, 146, 60], '#fdba74', pAlpha);
        });
      } else {
        const r = p.size[0] / 2;
        const routing3d = (pack.acoustics && pack.acoustics.portRouting) || 'straight';
        const rp3d = (pack.acoustics && pack.acoustics.portRoutePlan) || null;
        const holes = (geom.cutouts || []).filter(c => c.kind === 'port' && c.shape === 'round' && c.partId === 'P_FRONT_BAFFLE');
        if (routing3d === 'side_firing' || p.sideFiring) {
          const rSide = (p.sideFiring ? p.size[1] : p.size[0]) / 2;
          const lv = p.sideFiring ? p.size[0] : p.size[2];
          const sideHoles = (geom.cutouts || []).filter(c => c.kind === 'port' && c.shape === 'round' && (c.partId === 'P_SIDES' || c.panel === 'lateral_dir'));
          const [xStartSide, drawLenSide] = clampCylSpan(F - t + portOff3d, lv);
          if (sideHoles.length) {
            sideHoles.forEach(sh => {
              pushCylinderFaces(xStartSide + ex, t + sh.yInt + ey, t + sh.xInt + ez, rSide, drawLenSide, '-X', [251, 146, 60], '#fdba74', pAlpha);
            });
          } else {
            const nCyl = Math.max(1, p.qty || 1);
            const zCenterSide = t + (D - 2 * t) * 0.5;
            for (let ci = 0; ci < nCyl; ci++) {
              const cySide = t + ((ci + 1) / (nCyl + 1)) * (E - 2 * t);
              pushCylinderFaces(xStartSide + ex, cySide + ey, zCenterSide + ez, rSide, drawLenSide, '-X', [251, 146, 60], '#fdba74', pAlpha);
            }
          }
        } else if (routing3d === 'l_bend' && rp3d && rp3d.l2Mm >= 10 && holes.length) {
          const l1 = Math.max(40, rp3d.l1Mm);
          const l2 = Math.max(10, rp3d.l2Mm);
          const rElb = Math.max(r * 1.15, Number(rp3d.rElbow) || r * 1.6);
          const zBack = Math.max(t + rElb + r, D + portOff3d - l1);
          holes.forEach(ch => {
            const cx = t + ch.xInt + ex;
            const cy = t + ch.yInt + ey;
            const dirX = (cx <= F / 2) ? 1 : -1;
            // 1. Trecho 1 (frontal ao longo de +Z)
            pushCylinderFaces(cx, cy, zBack + ez, r, l1, '+Z', [251, 146, 60], '#fdba74', pAlpha);
            // 2. Joelho 90° toroidal contínuo (conecta Trecho 1 ao Trecho 2)
            pushElbow90Faces(cx, cy, zBack + ez, r, rElb, dirX, [234, 88, 12], '#fed7aa', pAlpha);
            // 3. Trecho 2 (dobrado 90° paralelo ao painel traseiro ao longo do eixo X)
            const xStartL2 = (dirX > 0) ? (cx + rElb) : (cx - rElb - l2);
            pushCylinderFaces(xStartL2, cy, zBack - rElb + ez, r, l2, '-X', [245, 158, 11], '#fde68a', pAlpha);
          });
        } else if (holes.length) {
          holes.forEach(ch => {
            const [zStartFront, drawLenFront] = clampCylSpan(D + portOff3d, ch.lvMm || p.size[2]);
            pushCylinderFaces(t + ch.xInt + ex, t + ch.yInt + ey, zStartFront + ez, r, drawLenFront, '+Z', [251, 146, 60], '#fdba74', pAlpha);
          });
        } else {
          pushCylinderFaces(oxP + r, oyP + r, ozP, r, p.size[2], '+Z', [251, 146, 60], '#fdba74', pAlpha);
        }
      }
      return;
    }

    if (p.id === 'P_FRONT_BAFFLE') {
      frontOz = ozP; frontDz = p.size[2];
      if (p.frontSplit) {
        pushBoxFaces(p.frontSplit.xLeft + ex, oyP, ozP, p.size[0], p.size[1], p.size[2], rgb, scCol, alpha, p.id);
        pushBoxFaces(p.frontSplit.xRight + ex, oyP, ozP, p.size[0], p.size[1], p.size[2], rgb, scCol, alpha, p.id);
      } else {
        pushBoxFaces(oxP, oyP, ozP, p.size[0], p.size[1], p.size[2], rgb, scCol, alpha, p.id);
      }
    } else if (p.id === 'P_TOP' && p.topSplit) {
      const tanT = Math.max(0, env.D - env.C) / Math.max(1, env.B);
      if (isTrap3d && p.size[2] <= env.C + 0.5) {
        pushTrapSideFaces(p.topSplit.xLeft + ex, oyP, ozP + p.size[2], p.size[1], p.size[0], rgb, scCol, alpha, p.id, false, zRt3d + ez, zRt3d + t * tanT + ez);
        pushTrapSideFaces(p.topSplit.xRight + ex, oyP, ozP + p.size[2], p.size[1], p.size[0], rgb, scCol, alpha, p.id, false, zRt3d + ez, zRt3d + t * tanT + ez);
      } else {
        pushBoxFaces(p.topSplit.xLeft + ex, oyP, ozP, p.size[0], p.size[1], p.size[2], rgb, scCol, alpha, p.id);
        pushBoxFaces(p.topSplit.xRight + ex, oyP, ozP, p.size[0], p.size[1], p.size[2], rgb, scCol, alpha, p.id);
      }
    } else if (p.id === 'P_TOP' && isTrap3d && p.size[2] <= env.C + 0.5) {
      const tanT = Math.max(0, env.D - env.C) / Math.max(1, env.B);
      pushTrapSideFaces(oxP, oyP, ozP + p.size[2], p.size[1], p.size[0], rgb, scCol, alpha, p.id, false, zRt3d + ez, zRt3d + t * tanT + ez);
    } else if (p.id === 'P_BASE' && isTrap3d && p.size[2] <= env.D + 0.5) {
      const tanB = Math.max(0, env.D - env.C) / Math.max(1, env.B);
      pushTrapSideFaces(oxP, oyP, ozP + p.size[2], p.size[1], p.size[0], rgb, scCol, alpha, p.id, false, zRb3d - t * tanB + ez, zRb3d + ez);
    } else if (p.id === 'P_SIDES') {
      const dyL = p.leftTopExtend ? (p.size[1] + t) : p.size[1];
      const dyR = p.rightTopExtend ? (p.size[1] + t) : p.size[1];
      if (isTrap3d) {
        pushTrapSideFaces(oxP, oyP, ozP + p.size[2], dyL, p.size[0], rgb, scCol, alpha, p.id);
        pushTrapSideFaces(F - t + p.explodeDist * er, oyP, ozP + p.size[2], dyR, p.size[0], rgb, scCol, alpha, p.id);
      } else {
        pushBoxFaces(F - t + p.explodeDist * er, oyP, ozP, p.size[0], dyR, p.size[2], rgb, scCol, alpha, p.id);
        pushBoxFaces(oxP, oyP, ozP, p.size[0], dyL, p.size[2], rgb, scCol, alpha, p.id);
      }
    } else if (p.id === 'P_REAR' && isTrap3d) {
      const angR = ((env.angle || 0) * Math.PI) / 180;
      const tRearZ = t / Math.max(0.5, Math.cos(angR));
      const fullR = p.size[1] >= env.E - 0.5;
      const tanR = Math.max(0, env.D - env.C) / Math.max(1, env.B);
      const y0R = fullR ? 0 : t, y1R = fullR ? env.E : (t + env.B);
      const zB0 = zRb3d - (fullR ? t * tanR : 0) + ez, zT0 = zRt3d + (fullR ? t * tanR : 0) + ez;
      const pts = [
        project(0, y0R, zB0 - tRearZ), project(F, y0R, zB0 - tRearZ), project(F, y0R, zB0), project(0, y0R, zB0),
        project(0, y1R, zT0 - tRearZ), project(F, y1R, zT0 - tRearZ), project(F, y1R, zT0), project(0, y1R, zT0)
      ];
      [[0, 1, 5, 4], [3, 2, 6, 7], [0, 3, 7, 4], [1, 5, 6, 2], [4, 5, 6, 7], [0, 1, 2, 3]].forEach(idxs => {
        const avgZ = (pts[idxs[0]].z + pts[idxs[1]].z + pts[idxs[2]].z + pts[idxs[3]].z) * 0.25;
        faces.push({ depth: avgZ, layer: opaqueAssembled ? 2 : 0, partId: p.id, pts: idxs.map(i => pts[i]), fill: shadeRgb(rgb, 0, 0, -1, alpha), stroke: scCol });
      });
    } else if (p.triMeta) {
      const tm = p.triMeta;
      const ta = Math.max(10, tm.triA || 140), tb = Math.max(10, tm.triB || 140);
      const lv = Math.max(10, tm.lvMm || p.size[2]), wT = p.thickness || t;
      const offX = wT * Math.hypot(ta, tb) / Math.max(1e-6, tb), offY = wT * Math.hypot(ta, tb) / Math.max(1e-6, ta);
      const portOffTri = Number((pack.acoustics && pack.acoustics.portOffsetMm) || 0);
      const z1 = D + portOffTri + ez, z0 = Math.max(t, D + portOffTri - lv) + ez;
      const cItems = (tm.items && tm.items.length) ? tm.items
        : ((tm.corners && tm.corners.length) ? tm.corners : Array.from({ length: tm.count || 4 }, (_, k) => k % 4)).map(ci => ({ ci, x0: 0, x1: env.A }));
      cItems.forEach(it => {
        const xL = t + it.x0, xR = t + it.x1, yB = t, yT = t + env.B;
        const cX = x => Math.max(xL, Math.min(xR, x)), cY = y => Math.max(yB, Math.min(yT, y));
        const ci = Math.abs(parseInt(it.ci) || 0) % 4;
        const q = ci === 0
          ? [[xL, cY(yB + tb)], [cX(xL + ta), yB], [cX(xL + ta + offX), yB], [xL, cY(yB + tb + offY)]]
          : (ci === 1
            ? [[cX(xR - ta), yB], [xR, cY(yB + tb)], [xR, cY(yB + tb + offY)], [cX(xR - ta - offX), yB]]
            : (ci === 2
              ? [[xL, cY(yT - tb)], [xL, cY(yT - tb - offY)], [cX(xL + ta + offX), yT], [cX(xL + ta), yT]]
              : [[xR, cY(yT - tb)], [cX(xR - ta), yT], [cX(xR - ta - offX), yT], [xR, cY(yT - tb - offY)]]));
        pushPrismFaces(q.map(([px, py]) => [px + ex, py + ey]), z0, z1, rgb, scCol, xray ? 0.72 : 0.96);
      });
    } else if (p.id === 'P_PLANAR_CHAMFER' && ac.planarGeom && ac.planarGeom.Z_leg) {
      const zlBase = ac.planarGeom.Z_leg, wT = p.thickness || t, off = wT * Math.SQRT2;
      const z0 = ozP, z1 = Math.min(D + ez, Math.max(z0 + 10, ozP + p.size[2]));
      const bays = p.dualPlanarTri
        ? [[t, (env.A - t) / 2], [t + (env.A - t) / 2 + t, (env.A - t) / 2]]
        : [[t, env.A]];
      bays.forEach(([oxB, bayW]) => {
        const zl = Math.min(zlBase, Math.min(bayW, env.B) * 0.35);
        const xL = oxB, xR = oxB + bayW, yB = t, yT = t + env.B;
        const cX = x => Math.max(xL, Math.min(xR, x)), cY = y => Math.max(yB, Math.min(yT, y));
        [
          [[xL, cY(yB + zl - off)], [cX(xL + zl - off), yB], [cX(xL + zl), yB], [xL, cY(yB + zl)]],
          [[cX(xR - zl + off), yB], [xR, cY(yB + zl - off)], [xR, cY(yB + zl)], [cX(xR - zl), yB]],
          [[xL, cY(yT - zl + off)], [xL, cY(yT - zl)], [cX(xL + zl), yT], [cX(xL + zl - off), yT]],
          [[xR, cY(yT - zl + off)], [cX(xR - zl + off), yT], [cX(xR - zl), yT], [xR, cY(yT - zl)]]
        ].forEach(q => pushPrismFaces(q.map(([px, py]) => [px + ex, py + ey]), z0, z1, rgb, scCol, xray ? 0.78 : 0.96));
      });
    } else if (p.slotL2Trap && isTrap3d) {
      const m = p.slotL2Trap, xs = p.sharedCenterSlot ? [p.sharedCenterSlot.xLeft + ex, p.sharedCenterSlot.xRight + ex] : (p.splitByCenterDiv ? [p.splitByCenterDiv.xLeft + ex, p.splitByCenterDiv.xRight + ex] : [oxP]);
      xs.forEach(x0 => {
        const y0 = m.y0 + ey, y1 = m.y1 + ey, zb = m.zBackBot + ez, zt = m.zBackTop + ez, tZ = m.tZ, dx = p.size[0];
        const pts = [project(x0, y0, zb), project(x0 + dx, y0, zb), project(x0 + dx, y0, zb + tZ), project(x0, y0, zb + tZ), project(x0, y1, zt), project(x0 + dx, y1, zt), project(x0 + dx, y1, zt + tZ), project(x0, y1, zt + tZ)];
        [[[0, 1, 2, 3], [0, -1, 0]], [[4, 7, 6, 5], [0, 1, 0]], [[0, 4, 5, 1], [0, 0, -1]], [[3, 2, 6, 7], [0, 0, 1]], [[0, 3, 7, 4], [-1, 0, 0]], [[1, 5, 6, 2], [1, 0, 0]]].forEach(([idxs, n]) => {
          const rnz = n[1] * sp + (n[0] * sy + n[2] * cy) * cp;
          if (!xray && rnz < -0.02) return;
          const pArr = idxs.map(i => pts[i]);
          faces.push({ depth: pArr.reduce((s, v) => s + v.z, 0) * 0.25, layer: opaqueAssembled ? 1 : 0, pts: pArr, fill: shadeRgb(rgb, n[0], n[1], n[2], alpha), stroke: scCol, partId: p.id });
        });
      });
    } else if (p.slotL1Trap && isTrap3d) {
      pushTrapSideFaces(oxP, oyP, ozP + p.size[2], p.size[1], p.size[0], rgb, scCol, alpha, p.id, false, p.slotL1Trap.zBackBot + ez, p.slotL1Trap.zBackTop + ez);
    } else if (p.bpTopSlot && isTrap3d) {
      const zf = ozP + p.size[2];
      const xs = p.sharedCenterSlot ? [p.sharedCenterSlot.xLeft + ex, p.sharedCenterSlot.xRight + ex] : [oxP];
      xs.forEach(x => pushTrapSideFaces(x, oyP, zf, p.size[1], p.size[0], rgb, scCol, alpha, p.id, true));
    } else if (p.sharedCenterSlot) {
      pushBoxFaces(p.sharedCenterSlot.xLeft + ex, oyP, ozP, p.size[0], p.size[1], p.size[2], rgb, scCol, alpha, p.id);
      pushBoxFaces(p.sharedCenterSlot.xRight + ex, oyP, ozP, p.size[0], p.size[1], p.size[2], rgb, scCol, alpha, p.id);
    } else if (p.splitByCenterDiv) {
      pushBoxFaces(p.splitByCenterDiv.xLeft + ex, oyP, ozP, p.size[0], p.size[1], p.size[2], rgb, scCol, alpha, p.id);
      pushBoxFaces(p.splitByCenterDiv.xRight + ex, oyP, ozP, p.size[0], p.size[1], p.size[2], rgb, scCol, alpha, p.id);
    } else if (p.id === 'P_MATRIX_V' && p.matrixMeta) {
      const cm = Math.max(2, p.matrixMeta.cols || 2);
      for (let k = 1; k < cm; k++) {
        pushBoxFaces(t + k * (env.A / cm) - t / 2 + ex, oyP, ozP, p.size[0], p.size[1], p.size[2], rgb, scCol, alpha, p.id);
      }
    } else if (p.id === 'P_MATRIX_H' && p.matrixMeta) {
      const rm = Math.max(2, p.matrixMeta.rows || 2);
      for (let j = 1; j < rm; j++) {
        pushBoxFaces(oxP, t + j * (env.B / rm) - t / 2 + ey, ozP, p.size[0], p.size[1], p.size[2], rgb, scCol, alpha, p.id);
      }
    } else if (p.kind === 'batten' && !p.braceMeta && p.qty > 1) {
      const q = Math.max(1, parseInt(p.qty) || 1);
      for (let i = 0; i < q; i++) {
        const bx = t + ((i + 1) / (q + 1)) * env.A - p.size[0] / 2 + ex;
        pushBoxFaces(bx, t + ey, t + ez, p.size[0], Math.min(p.size[1], env.B), t, rgb, scCol, alpha, p.id);
      }
    } else if ((p.id.startsWith('P_BP_DIVIDER') || p.id === 'P_CENTER_DIV' || p.id === 'P_BRACE_CROSS') && isTrap3d) {
      pushTrapSideFaces(oxP, oyP, ozP + p.size[2], p.size[1], p.size[0], rgb, scCol, alpha, p.id);
    } else {
      pushBoxFaces(oxP, oyP, ozP, p.size[0], p.size[1], p.size[2], rgb, scCol, alpha, p.id);
    }
  });

  // Painter's Algorithm: desenha do fundo para a frente com furos vazados reais (evenodd)
  if (typeof bfDrawGroundShadow3D === 'function') bfDrawGroundShadow3D(ctx, project, F, D, !xray && er < 0.05);
  faces.sort((a, b) => ((a.layer || 0) - (b.layer || 0)) || (a.depth - b.depth));
  const getFaceCutoutLoops = fc => {
    const loops = [];
    if (!fc.cutoutFace) return loops;
    const inSpan = x => !Number.isFinite(fc.xMin) || (x >= fc.xMin - 2 && x <= fc.xMax + 2);
    if (fc.cutoutFace === 'front') {
      const zPlane = fc.cutoutCoord;
      (geom.cutouts || []).filter(c => c.partId === 'P_FRONT_BAFFLE' && c.shape === 'round').forEach(c => {
        const cx = t + c.xInt;
        if (!inSpan(cx)) return;
        const pts = [];
        for (let i = 0; i < 32; i++) {
          const ang = (i / 32) * Math.PI * 2;
          pts.push(project(cx + Math.cos(ang) * (c.dia / 2), t + c.yInt + Math.sin(ang) * (c.dia / 2), zPlane));
        }
        loops.push({ pts, stroke: c.kind === 'driver' ? '#f87171' : '#fb923c' });
      });
      (geom.cutouts || []).filter(c => c.partId === 'P_FRONT_BAFFLE' && c.shape === 'slot' && c.w && c.h).forEach(c => {
        const cx = t + c.xInt, cy = t + c.yInt, hw = c.w * 0.5, hh = c.h * 0.5;
        if (!inSpan(cx)) return;
        const rectPts = [[cx - hw, cy - hh], [cx + hw, cy - hh], [cx + hw, cy + hh], [cx - hw, cy + hh]];
        loops.push({ pts: rectPts.map(([px, py]) => project(px, py, zPlane)), stroke: '#fb923c' });
      });
      (geom.cutouts || []).filter(c => c.partId === 'P_FRONT_BAFFLE' && c.shape === 'triangle' && c.triA && c.triB).forEach(c => {
        const ta = c.triA, tb = c.triB;
        const ci = Math.abs(parseInt(c.cornerIdx) || 0) % 4;
        const xL = t + (Number.isFinite(c.x0) ? c.x0 : 0), xR = t + (Number.isFinite(c.x1) ? c.x1 : env.A);
        const triPts = ci === 0
          ? [[xL, t], [xL + ta, t], [xL, t + tb]]
          : ci === 1
            ? [[xR, t], [xR - ta, t], [xR, t + tb]]
            : ci === 2
              ? [[xL, t + env.B], [xL + ta, t + env.B], [xL, t + env.B - tb]]
              : [[xR, t + env.B], [xR - ta, t + env.B], [xR, t + env.B - tb]];
        const cx = (triPts[0][0] + triPts[1][0] + triPts[2][0]) / 3;
        if (!inSpan(cx)) return;
        loops.push({ pts: triPts.map(([px, py]) => project(px, py, zPlane)), stroke: '#fb923c' });
      });
      if (ac.planarGeom && ac.planarGeom.style === 'triangle' && ac.planarGeom.Z_leg) {
        const bx0 = Number.isFinite(fc.xMin) ? fc.xMin : t;
        const bx1 = Number.isFinite(fc.xMax) ? fc.xMax : (t + env.A);
        const zl = Math.min(ac.planarGeom.Z_leg, (bx1 - bx0) * 0.35);
        [
          [[bx0, t], [bx0 + zl, t], [bx0, t + zl]],
          [[bx1, t], [bx1 - zl, t], [bx1, t + zl]],
          [[bx0, t + env.B], [bx0 + zl, t + env.B], [bx0, t + env.B - zl]],
          [[bx1, t + env.B], [bx1 - zl, t + env.B], [bx1, t + env.B - zl]]
        ].forEach(tp => loops.push({ pts: tp.map(([px, py]) => project(px, py, zPlane)), stroke: '#c4b5fd' }));
      }
    } else if (fc.cutoutFace === 'divider') {
      const host = (geom.parts || []).find(pp => pp.id === fc.partId);
      if (!host) return loops;
      const hyOff = host.explodeDir[1] * host.explodeDist * er;
      const hzOff = host.explodeDir[2] * host.explodeDist * er;
      const xPlane = fc.cutoutCoord;
      (geom.cutouts || []).filter(c => c.partId === fc.partId && c.dia).forEach(c => {
        const cz = (isTrap3d ? zRt3d : t) + c.xInt + hzOff;
        const cy = t + c.yInt + hyOff;
        const pts = [];
        for (let i = 0; i < 32; i++) {
          const ang = (i / 32) * Math.PI * 2;
          pts.push(project(xPlane, cy + Math.sin(ang) * (c.dia / 2), cz + Math.cos(ang) * (c.dia / 2)));
        }
        loops.push({ pts, stroke: c.kind === 'driver' ? '#f87171' : '#fb923c' });
      });
    } else if (fc.cutoutFace === 'top') {
      const topPart = (geom.parts || []).find(pp => pp.id === 'P_TOP');
      if (!topPart) return loops;
      const txOff = topPart.explodeDir[0] * topPart.explodeDist * er;
      const tzOff = topPart.explodeDir[2] * topPart.explodeDist * er;
      const yPlane = fc.cutoutCoord;
      (geom.cutouts || []).filter(c => c.partId === 'P_TOP' && c.shape === 'round' && c.dia).forEach(c => {
        const cx = t + c.xInt + txOff;
        if (!inSpan(cx)) return;
        const cz = (isTrap3d ? zRt3d : t) + c.yInt + tzOff;
        const pts = [];
        for (let i = 0; i < 32; i++) {
          const ang = (i / 32) * Math.PI * 2;
          pts.push(project(cx + Math.cos(ang) * (c.dia / 2), yPlane, cz + Math.sin(ang) * (c.dia / 2)));
        }
        loops.push({ pts, stroke: '#fb923c' });
      });
    }
    return loops;
  };

  faces.forEach(fc => {
    const holeLoops = getFaceCutoutLoops(fc);
    ctx.beginPath();
    ctx.moveTo(fc.pts[0].x, fc.pts[0].y);
    for (let i = 1; i < fc.pts.length; i++) ctx.lineTo(fc.pts[i].x, fc.pts[i].y);
    ctx.closePath();
    if (holeLoops.length) {
      holeLoops.forEach(lp => {
        ctx.moveTo(lp.pts[0].x, lp.pts[0].y);
        for (let i = 1; i < lp.pts.length; i++) ctx.lineTo(lp.pts[i].x, lp.pts[i].y);
        ctx.closePath();
      });
      ctx.fillStyle = fc.fill;
      ctx.fill('evenodd');
      // Borda externa da chapa
      ctx.beginPath();
      ctx.moveTo(fc.pts[0].x, fc.pts[0].y);
      for (let i = 1; i < fc.pts.length; i++) ctx.lineTo(fc.pts[i].x, fc.pts[i].y);
      ctx.closePath();
      ctx.strokeStyle = fc.stroke;
      ctx.lineWidth = 0.9;
      ctx.stroke();
      // Contorno de cada furo vazado
      holeLoops.forEach(lp => {
        ctx.beginPath();
        ctx.moveTo(lp.pts[0].x, lp.pts[0].y);
        for (let i = 1; i < lp.pts.length; i++) ctx.lineTo(lp.pts[i].x, lp.pts[i].y);
        ctx.closePath();
        ctx.strokeStyle = !xray ? '#3b2816' : lp.stroke;
        ctx.lineWidth = !xray ? 1.8 : 1.5;
        ctx.stroke();
      });
    } else {
      ctx.fillStyle = fc.fill;
      ctx.fill();
      ctx.strokeStyle = fc.stroke;
      ctx.lineWidth = 0.9;
      ctx.stroke();
    }
  });

  const gPassCount = (geom.validation || []).filter(v => v.pass).length;
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 11px var(--font)';
  ctx.fillText(`3D INTERATIVO (${Math.round(er * 100)}% EXPLOSÃO${xray ? ' · RAIO-X' : ''}) — ${ac.boxType.toUpperCase()} · PGS ${gPassCount}/${geom.validation.length}`, 14, 18);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '10.5px var(--font)';
  ctx.fillText('Arraste: Girar 360° · Scroll: Zoom · Duplo-clique: Redefinir', 14, 33);
  ctx.fillStyle = '#38bdf8';
  ctx.font = '10px var(--mono)';
  const bpTxt = (ac.bpChambers && ac.bpChambers.isBp) ? ` | VR(A)=${ac.bpChambers.A_rear.toFixed(0)} · VF(G)=${ac.bpChambers.A_front.toFixed(0)}mm` : '';
  ctx.fillText(`F=${F.toFixed(0)} · E=${E.toFixed(0)} · A=${env.A.toFixed(0)} · B=${env.B.toFixed(0)} · C=${env.C.toFixed(0)}/${env.D.toFixed(0)} mm · MDF ${t}mm${bpTxt}`, 14, h - 10);
}

// drawWoodlockNesting2D & drawWoodlockCutPlan2D movidas para 06b-cad-planar-channel.js

function drawWoodlockBlueprint(g, targetCanvas) {
  const setup = initWoodlockCanvas(targetCanvas, 460, 290);
  if (!setup) return;
  const { ctx, w, h } = setup;

  // Vista 1: Corte Lateral (Esquerda) - Cotas B, C, D, E + Duto Lv vs C (ou Guia Planar G)
  const pad = 28;
  const halfW = w * 0.44;
  const pg = g.planarGeom || null;
  const cTopShell = pg ? pg.CG : g.C_top;
  const dBotShell = pg ? pg.DG : g.D_bot;
  const maxDimSide = Math.max(dBotShell + 2 * g.t, g.E_ext, 100);
  const scaleSide = Math.min((halfW - 2 * pad) / maxDimSide, (h - 2 * pad - 24) / maxDimSide);

  const sideX0 = pad + 10;
  const sideY0 = pad + 14;
  const isFaView = (g.boxType === 'free-air');
  const hExtPx = g.E_ext * scaleSide;
  const tSidePx = Math.max(2, g.t * scaleSide);
  const wTopPx = isFaView ? tSidePx : ((cTopShell + 2 * g.t) * scaleSide);
  const wBotPx = isFaView ? tSidePx : ((dBotShell + 2 * g.t) * scaleSide);

  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2;
  ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
  ctx.beginPath();
  ctx.moveTo(sideX0, sideY0);
  ctx.lineTo(sideX0 + wTopPx, sideY0);
  ctx.lineTo(sideX0 + wBotPx, sideY0 + hExtPx);
  ctx.lineTo(sideX0, sideY0 + hExtPx);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (pg) {
    // Desenha câmara traseira C, baffle recuado e guia frontal G
    const cChTopPx = pg.C_chamber * scaleSide;
    const gRecPx = pg.recuoG * scaleSide;
    const xBaf = sideX0 + tSidePx + cChTopPx;
    ctx.fillStyle = 'rgba(20, 184, 166, 0.14)';
    ctx.fillRect(xBaf + tSidePx, sideY0 + tSidePx, Math.max(4, gRecPx), hExtPx - 2 * tSidePx);
    ctx.fillStyle = 'rgba(248, 113, 113, 0.30)';
    ctx.strokeStyle = '#f87171';
    ctx.lineWidth = 1.6;
    if (pg.style === 'square' && pg.C4) {
      const c4Px = pg.C4 * scaleSide;
      const yBafTop = sideY0 + tSidePx;
      ctx.fillRect(xBaf, yBafTop, tSidePx, c4Px);
      ctx.strokeRect(xBaf, yBafTop, tSidePx, c4Px);
      ctx.fillStyle = 'rgba(20, 184, 166, 0.35)';
      ctx.strokeStyle = '#14b8a6';
      ctx.fillRect(xBaf, yBafTop + c4Px, gRecPx + tSidePx, tSidePx);
      ctx.strokeRect(xBaf, yBafTop + c4Px, gRecPx + tSidePx, tSidePx);
    } else {
      ctx.fillRect(xBaf, sideY0 + tSidePx, tSidePx, hExtPx - 2 * tSidePx);
      ctx.strokeRect(xBaf, sideY0 + tSidePx, tSidePx, hExtPx - 2 * tSidePx);
    }
    if (pg.rearMode !== 'sealed' && pg.Lv_vent_mm > 0) {
      const lvVPx = Math.min(cChTopPx - 2, pg.Lv_vent_mm * scaleSide);
      const pHpx = Math.max(10, Math.min(hExtPx * 0.18, 60 * scaleSide));
      const pY = sideY0 + hExtPx - tSidePx - pHpx - 4;
      ctx.fillStyle = 'rgba(249, 115, 22, 0.28)';
      ctx.strokeStyle = '#f97316';
      ctx.fillRect(Math.max(sideX0 + tSidePx, xBaf - lvVPx), pY, lvVPx, pHpx);
      ctx.strokeRect(Math.max(sideX0 + tSidePx, xBaf - lvVPx), pY, lvVPx, pHpx);
    }
  }

  // Desenha duto real na vista lateral (Lv vs C na frente, ou Lv vs B no tampo em BP4/BP6)
  if (g.isVented && (g.lvMm > 0 || (g.bpChambers && g.bpChambers.lvRearMm > 0))) {
    const portColl = g.validation && g.validation.clearanceMm < 40;
    ctx.lineWidth = 1.6;
    if (g.bpChambers && g.bpChambers.isBp) {
      const hasVrTop = !!(g.bpChambers.isBp6Parallel && g.bpChambers.lvRearMm > 0);
      const pWpx = Math.max(12, Math.min(wTopPx * (hasVrTop ? 0.24 : 0.30), 90 * scaleSide));
      if (g.lvMm > 0) {
        const lvPx = Math.min(hExtPx - 2 * tSidePx, g.lvMm * scaleSide);
        const pX = hasVrTop ? (sideX0 + wTopPx * 0.62 - pWpx * 0.5) : (sideX0 + (wTopPx - pWpx) * 0.5);
        ctx.fillStyle = portColl ? 'rgba(239,68,68,0.35)' : 'rgba(249,115,22,0.28)';
        ctx.strokeStyle = portColl ? '#ef4444' : '#f97316';
        ctx.fillRect(pX, sideY0 + tSidePx, pWpx, lvPx);
        ctx.strokeRect(pX, sideY0 + tSidePx, pWpx, lvPx);
        ctx.fillStyle = portColl ? '#fca5a5' : '#fdba74';
        ctx.font = 'bold 9px var(--mono)';
        ctx.fillText(`VF=${g.lvMm.toFixed(0)}`, pX + 2, sideY0 + tSidePx + lvPx / 2 + 3);
      }
      if (hasVrTop) {
        const lvVrPx = Math.min(hExtPx - 2 * tSidePx, g.bpChambers.lvRearMm * scaleSide);
        const pXVr = sideX0 + wTopPx * 0.30 - pWpx * 0.5;
        ctx.fillStyle = portColl ? 'rgba(239,68,68,0.35)' : 'rgba(192,132,252,0.28)';
        ctx.strokeStyle = portColl ? '#ef4444' : '#c084fc';
        ctx.fillRect(pXVr, sideY0 + tSidePx, pWpx, lvVrPx);
        ctx.strokeRect(pXVr, sideY0 + tSidePx, pWpx, lvVrPx);
        ctx.fillStyle = portColl ? '#fca5a5' : '#e9d5ff';
        ctx.font = 'bold 9px var(--mono)';
        ctx.fillText(`VR=${g.bpChambers.lvRearMm.toFixed(0)}`, pXVr + 2, sideY0 + tSidePx + lvVrPx / 2 + 3);
      }
    } else if (g.lvMm > 0) {
      ctx.fillStyle = portColl ? 'rgba(239,68,68,0.35)' : 'rgba(249,115,22,0.28)';
      ctx.strokeStyle = portColl ? '#ef4444' : '#f97316';
      const lvPx = Math.min(wTopPx - tSidePx, g.lvMm * scaleSide);
      const pHpx = Math.max(12, Math.min(hExtPx * 0.28, 120 * scaleSide));
      const pY = sideY0 + hExtPx - tSidePx - pHpx - 6;
      ctx.fillRect(sideX0 + tSidePx, pY, lvPx, pHpx);
      ctx.strokeRect(sideX0 + tSidePx, pY, lvPx, pHpx);
      ctx.fillStyle = portColl ? '#fca5a5' : '#fdba74';
      ctx.font = 'bold 9.5px var(--mono)';
      ctx.fillText(`Lv=${g.lvMm.toFixed(0)}mm`, sideX0 + tSidePx + 4, pY + pHpx / 2 + 3);
    }
  }

  ctx.fillStyle = '#e5e7eb';
  ctx.font = 'bold 11px var(--font)';
  ctx.fillText(pg ? 'CORTE LATERAL PLANAR (C + Guia G = CG)' : (isFaView ? 'CORTE LATERAL (BAFFLE PLANO)' : ((g.bpChambers && g.bpChambers.isBp) ? 'CORTE LATERAL (Lv vs B)' : 'CORTE LATERAL (Lv vs C)')), sideX0, 18);
  ctx.fillStyle = '#38bdf8';
  ctx.font = '10px var(--mono)';
  const isBpSideLbl = !!(g.bpChambers && g.bpChambers.isBp);
  const sideLblY = isBpSideLbl ? (sideY0 + hExtPx - 18) : (sideY0 + 14);
  const sideLblY2 = isBpSideLbl ? (sideY0 + hExtPx - 6) : (sideY0 + 27);
  ctx.fillText(pg ? `C=${pg.C_chamber.toFixed(0)}+G=${pg.recuoG} → CG=${pg.CG.toFixed(0)}mm` : (isFaView ? `MDF=${g.t.toFixed(0)}mm` : `C=${g.C_top.toFixed(0)}mm`), sideX0 + 6, sideLblY);
  if (pg) {
    ctx.fillStyle = pg.rearMode === 'sealed' ? '#c4b5fd' : '#5eead4';
    const pgSub = pg.rearMode === 'sealed' ? 'Selada + Guia λ/4' : `Vent Lv=${pg.Lv_vent_mm}mm`;
    ctx.fillText(pg.style === 'square' ? `C4=${pg.C4}mm · ${pgSub}` : `Z_leg=${pg.Z_leg}mm · ${pgSub}`, sideX0 + 6, sideY0 + 27);
  } else if (g.isVented && g.validation) {
    ctx.fillStyle = g.validation.clearanceMm < 40 ? '#f87171' : '#4ade80';
    ctx.fillText(`Folga=${g.validation.clearanceMm.toFixed(0)}mm`, sideX0 + 6, sideLblY2);
  }
  ctx.fillStyle = '#38bdf8';
  ctx.fillText(`E=${g.E_ext.toFixed(0)}mm (B=${g.B.toFixed(0)})`, sideX0, sideY0 + hExtPx + 15);

  // Vista 2: Em BP4/BP6 exibe VISTA SUPERIOR (TAMPO A×C) com dutos reais; nas demais, VISTA FRONTAL (A×B)
  const isBpView = !!(g.bpChambers && g.bpChambers.isBp);
  const frontX0 = w * 0.49;
  const viewHExt = isBpView ? (g.C_top + 2 * g.t) : g.E_ext;
  const maxDimFront = Math.max(g.F_ext, viewHExt, 100);
  const scaleFront = Math.min((w - frontX0 - pad) / maxDimFront, (h - 2 * pad - 24) / maxDimFront);
  const fPx = g.F_ext * scaleFront;
  const ePx = viewHExt * scaleFront;
  const tPx = Math.max(2, g.t * scaleFront);

  ctx.fillStyle = '#e5e7eb';
  ctx.font = 'bold 11px var(--font)';
  ctx.fillText(isBpView ? 'VISTA SUPERIOR — TAMPO (A×C / F×C_ext)' : 'VISTA FRONTAL — FURAÇÃO REAL (A×B / F×E)', frontX0, 18);

  // Contorno externo
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2;
  ctx.fillStyle = 'rgba(56, 189, 248, 0.06)';
  ctx.fillRect(frontX0, sideY0, fPx, ePx);
  ctx.strokeRect(frontX0, sideY0, fPx, ePx);

  // Contorno interno (omitido em Free-Air)
  if (!isFaView) {
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.strokeRect(frontX0 + tPx, sideY0 + tPx, fPx - 2 * tPx, ePx - 2 * tPx);
    ctx.setLineDash([]);
  }

  // Em Planar Horn na vista frontal, desenha divisória da boca C4 (Quadrada) ou 4 chanfros 45° Z_leg (Triângulo)
  if (pg) {
    const xL = frontX0 + tPx, xR = frontX0 + fPx - tPx;
    const yT = sideY0 + tPx, yB = sideY0 + ePx - tPx;
    ctx.strokeStyle = '#14b8a6';
    ctx.fillStyle = 'rgba(20, 184, 166, 0.22)';
    ctx.lineWidth = 1.4;
    if (pg.style === 'square' && pg.C4) {
      const yDiv = yT + pg.C4 * scaleFront;
      ctx.beginPath(); ctx.moveTo(xL, yDiv); ctx.lineTo(xR, yDiv); ctx.stroke();
    } else if (pg.style === 'triangle' && pg.Z_leg) {
      const zl = pg.Z_leg * scaleFront;
      [[[xL, yT + zl], [xL + zl, yT], [xL, yT]],
      [[xR - zl, yT], [xR, yT + zl], [xR, yT]],
      [[xL, yB - zl], [xL + zl, yB], [xL, yB]],
      [[xR - zl, yB], [xR, yB - zl], [xR, yB]]].forEach(tri => {
        ctx.beginPath();
        ctx.moveTo(tri[0][0], tri[0][1]); ctx.lineTo(tri[1][0], tri[1][1]); ctx.lineTo(tri[2][0], tri[2][1]);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      });
    }
  }

  // Em BP4/BP6, desenha a(s) Divisória(s) Interna(s) separando VR e VF
  if (isBpView) {
    const divW = Math.max(2, g.t * scaleFront);
    ctx.fillStyle = 'rgba(167, 139, 250, 0.45)';
    ctx.strokeStyle = '#a78bfa';
    ctx.lineWidth = 1.5;
    if (g.bpChambers.dualDiv) {
      const div1X = frontX0 + tPx + g.bpChambers.A_rear_side * scaleFront;
      const div2X = frontX0 + tPx + (g.bpChambers.A_rear_side + g.t + g.bpChambers.A_front) * scaleFront;
      ctx.fillRect(div1X, sideY0 + tPx, divW, ePx - 2 * tPx);
      ctx.strokeRect(div1X, sideY0 + tPx, divW, ePx - 2 * tPx);
      ctx.fillRect(div2X, sideY0 + tPx, divW, ePx - 2 * tPx);
      ctx.strokeRect(div2X, sideY0 + tPx, divW, ePx - 2 * tPx);
      ctx.fillStyle = '#c4b5fd';
      ctx.font = 'bold 9px var(--mono)';
      ctx.save();
      ctx.textAlign = 'center';
      const yLblTop = sideY0 + tPx + 12;
      const yLblMid = sideY0 + ePx / 2;
      const wVr1 = div1X - (frontX0 + tPx);
      const wVf = div2X - (div1X + divW);
      const wVr2 = (frontX0 + fPx - tPx) - (div2X + divW);
      ctx.fillText('VR1', frontX0 + tPx + wVr1 / 2, yLblTop);
      ctx.fillText(wVf >= 56 ? `VF=${g.bpChambers.A_front.toFixed(0)}` : 'VF', div1X + divW + wVf / 2, wVf >= 34 ? yLblTop : yLblMid);
      ctx.fillText('VR2', div2X + divW + wVr2 / 2, yLblTop);
      ctx.restore();
    } else {
      const divX = frontX0 + tPx + g.bpChambers.A_rear * scaleFront;
      ctx.fillRect(divX, sideY0 + tPx, divW, ePx - 2 * tPx);
      ctx.strokeRect(divX, sideY0 + tPx, divW, ePx - 2 * tPx);
      ctx.fillStyle = '#c4b5fd';
      ctx.font = 'bold 9px var(--mono)';
      const wVr = divX - (frontX0 + tPx);
      const wVf = (frontX0 + fPx - tPx) - (divX + divW);
      ctx.fillText(wVr >= 78 ? `VR: A=${g.bpChambers.A_rear.toFixed(0)}mm` : 'VR', frontX0 + tPx + 4, sideY0 + tPx + 12);
      ctx.fillText(wVf >= 78 ? `VF: G=${g.bpChambers.A_front.toFixed(0)}mm` : 'VF', divX + divW + 4, sideY0 + tPx + 12);
    }
  }

  // Desenha furos reais do painel ativo (tampo em BP4/BP6, frontal nas demais)
  const holes = (g.validation && g.validation.holes) ? g.validation.holes : [];
  const activeHoles = isBpView
    ? holes.filter(hl => hl.panel === 'topo')
    : holes.filter(hl => !hl.panel || hl.panel === 'frontal');
  activeHoles.forEach(hl => {
    const cx = frontX0 + tPx + hl.xInt * scaleFront;
    const cy = isBpView
      ? (sideY0 + tPx + hl.yInt * scaleFront)
      : (sideY0 + ePx - tPx - hl.yInt * scaleFront);
    const isErr = !!hl.collision;
    const isVrPort = /Traseir|\(VR\d?\)/.test(hl.label || '');
    if (hl.shape === 'round') {
      const rCut = (hl.dia / 2) * scaleFront;
      const rFlg = ((hl.flangeDia || hl.dia) / 2) * scaleFront;
      if (hl.kind === 'driver') {
        ctx.strokeStyle = isErr ? '#ef4444' : 'rgba(248, 113, 113, 0.55)';
        ctx.lineWidth = 1.2;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(cx, cy, rFlg, 0, 2 * Math.PI);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.fillStyle = isErr ? 'rgba(239, 68, 68, 0.25)' : (hl.kind === 'driver' ? 'rgba(15, 23, 42, 0.85)' : (isVrPort ? 'rgba(192, 132, 252, 0.24)' : 'rgba(249, 115, 22, 0.22)'));
      ctx.strokeStyle = isErr ? '#ef4444' : (hl.kind === 'driver' ? '#f87171' : (isVrPort ? '#c084fc' : '#f97316'));
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(cx, cy, rCut, 0, 2 * Math.PI);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.moveTo(cx - 4, cy); ctx.lineTo(cx + 4, cy); ctx.moveTo(cx, cy - 4); ctx.lineTo(cx, cy + 4); ctx.stroke();
    } else if (hl.shape === 'slot') {
      const sw = hl.w * scaleFront;
      const sh = hl.h * scaleFront;
      ctx.fillStyle = isErr ? 'rgba(239,68,68,0.3)' : (isVrPort ? 'rgba(192,132,252,0.28)' : 'rgba(249,115,22,0.28)');
      ctx.strokeStyle = isErr ? '#ef4444' : (isVrPort ? '#c084fc' : '#f97316');
      ctx.lineWidth = 1.6;
      const slotY = isBpView ? (sideY0 + tPx) : (cy - sh / 2);
      const slotHDraw = isBpView ? (ePx - 2 * tPx) : sh;
      ctx.fillRect(cx - sw / 2, slotY, sw, slotHDraw);
      ctx.strokeRect(cx - sw / 2, slotY, sw, slotHDraw);
    } else if (hl.shape === 'triangle') {
      const ta = hl.triA * scaleFront;
      const tb = hl.triB * scaleFront;
      const xL = frontX0 + tPx + (Number.isFinite(hl.x0) ? hl.x0 * scaleFront : 0);
      const xR = frontX0 + tPx + (Number.isFinite(hl.x1) ? hl.x1 * scaleFront : (fPx - 2 * tPx));
      const yT = sideY0 + tPx, yB = sideY0 + ePx - tPx;
      ctx.fillStyle = 'rgba(249,115,22,0.28)';
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      if (hl.cornerIdx === 0) { ctx.moveTo(xL, yB); ctx.lineTo(xL + ta, yB); ctx.lineTo(xL, yB - tb); }
      else if (hl.cornerIdx === 1) { ctx.moveTo(xR, yB); ctx.lineTo(xR - ta, yB); ctx.lineTo(xR, yB - tb); }
      else if (hl.cornerIdx === 2) { ctx.moveTo(xL, yT); ctx.lineTo(xL + ta, yT); ctx.lineTo(xL, yT + tb); }
      else { ctx.moveTo(xR, yT); ctx.lineTo(xR - ta, yT); ctx.lineTo(xR, yT + tb); }
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  });

  ctx.fillStyle = '#93c5fd';
  ctx.font = '10px var(--mono)';
  ctx.fillText(`F=${g.F_ext.toFixed(0)}mm (A=${g.A.toFixed(0)}mm) · MDF ${g.t}mm`, frontX0, sideY0 + ePx + 15);
}
