// BassForge 06c: Motor WebGL 3D Nativo Zero-Dependência (v1.3.0)
// Renderização com Z-buffer real, projeção perspectiva, recortes com espessura 18mm,
// materiais procedurais GLSL (MDF / Naval / PU Preto), arestas CAD e sombra de estúdio.
// Fallback automático para Canvas 2D quando WebGL não estiver disponível (ex.: Node headless).

let wl3dMaterial = 'mdf';
let _bfWebglCtx = null;
let _bfWebglCanvas = null;
let _bfWebglBound = false;
let _bfWebglLost = false;
let _bfWebglFailed = false;

function setWoodlock3dMaterial(mat) {
  const m = (mat === 'naval' || mat === 'pu') ? mat : 'mdf';
  wl3dMaterial = m;
  const sel = (typeof document !== 'undefined') ? document.getElementById('wl3dMat') : null;
  if (sel && sel.value !== m) sel.value = m;
  if (typeof renderActiveWoodlockCanvas === 'function') renderActiveWoodlockCanvas();
}

function bfBuildWebglMeshData(pack, geomInput, erInput) {
  const geom = geomInput || (pack && pack.geometry) || (typeof buildPgsGeometryModel === 'function' ? buildPgsGeometryModel(pack) : null);
  if (!pack || !geom) return null;
  const env = geom.envelope;
  const ac = pack.acoustics || {};
  const F = env.F, E = env.E, D = env.D_ext, t = geom.material.thickness;
  const er = Math.max(0, Math.min(1, Number.isFinite(erInput) ? erInput : 0));
  const maxD = Math.max(F, E, D, 200);
  const exp = maxD * 0.22 * er;
  const aoBlend = Math.max(0, 1 - er * 4);
  const isTrap3d = (env.shape === 'trapezoidal' && Math.abs((env.D || 0) - (env.C || 0)) > 0.5);
  const zRt3d = isTrap3d ? (t + Math.max(0, (env.D || 0) - (env.C || 0))) : t;
  const zRb3d = t;

  const triPos = [];
  const triNorm = [];
  const triCol = [];
  const triMeta = [];
  const linePos = [];
  const lineCol = [];

  const pushTri = (a, b, c, n, rgb, isEdge, ao, cls) => {
    triPos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    triNorm.push(n[0], n[1], n[2], n[0], n[1], n[2], n[0], n[1], n[2]);
    const cr = rgb[0] / 255, cg = rgb[1] / 255, cb = rgb[2] / 255;
    triCol.push(cr, cg, cb, cr, cg, cb, cr, cg, cb);
    const eF = isEdge ? 1.0 : 0.0;
    triMeta.push(eF, ao, cls, eF, ao, cls, eF, ao, cls);
  };

  const pushQuad = (p0, p1, p2, p3, n, rgb, isEdge, ao, cls) => {
    pushTri(p0, p1, p2, n, rgb, isEdge, ao, cls);
    pushTri(p0, p2, p3, n, rgb, isEdge, ao, cls);
  };

  const pushLine = (a, b, lrgb) => {
    linePos.push(a[0], a[1], a[2], b[0], b[1], b[2]);
    const r = lrgb[0] / 255, g = lrgb[1] / 255, bl = lrgb[2] / 255;
    lineCol.push(r, g, bl, r, g, bl);
  };

  const pushPolyLoop = (pts3d, lrgb) => {
    for (let i = 0; i < pts3d.length; i++) {
      pushLine(pts3d[i], pts3d[(i + 1) % pts3d.length], lrgb);
    }
  };

  const isShellPartId = pid => {
    if (!pid) return false;
    if (pid === 'P_TOP' || pid === 'P_BASE' || pid === 'P_REAR' || pid === 'P_SIDES') return true;
    if (pid === 'P_FRONT_BAFFLE') return ac.boxType !== 'planar';
    return false;
  };
  const isIntShellFace = (pid, n, x0) => (
    (pid === 'P_BASE' && n[1] > 0.5) || (pid === 'P_TOP' && n[1] < -0.5) ||
    (pid === 'P_REAR' && n[2] > 0.5) || (pid === 'P_FRONT_BAFFLE' && n[2] < -0.5) ||
    (pid === 'P_SIDES' && ((x0 < F * 0.5 && n[0] > 0.5) || (x0 > F * 0.5 && n[0] < -0.5)))
  );
  const colInfo = (typeof bfGetCollidingPartSet === 'function') ? bfGetCollidingPartSet(geom) : null;
  const partMatInfo = p => {
    if (colInfo && colInfo.partIds.has(p.id)) {
      const origCls = isShellPartId(p.id) ? 0.0 : (p.kind === 'port' ? 2.0 : 1.0);
      return [[239, 68, 68], [254, 202, 202], origCls];
    }
    if (p.kind === 'divider') return [[182, 150, 108], [62, 44, 26], 1.0];
    if (p.kind === 'port') return [[214, 128, 48], [94, 46, 14], 2.0];
    if (p.kind === 'batten') return [[164, 136, 98], [56, 40, 24], 1.0];
    return [[214, 182, 138], [68, 48, 28], isShellPartId(p.id) ? 0.0 : 1.0];
  };
  const computeAo = (pid, n, x0, isEdge) => {
    if (aoBlend <= 0) return 1.0;
    const isSh = isShellPartId(pid);
    if (isSh && isIntShellFace(pid, n, x0)) return 1.0 - 0.44 * aoBlend;
    if (!isSh && !(isEdge && n[2] > 0.5)) return 1.0 - 0.28 * aoBlend;
    return 1.0;
  };

  const pushBox = (x0, y0, z0, dx, dy, dz, rgb, lrgb, cls, pid) => {
    const p = [
      [x0, y0, z0], [x0 + dx, y0, z0], [x0 + dx, y0, z0 + dz], [x0, y0, z0 + dz],
      [x0, y0 + dy, z0], [x0 + dx, y0 + dy, z0], [x0 + dx, y0 + dy, z0 + dz], [x0, y0 + dy, z0 + dz]
    ];
    const quads = [
      { idxs: [0, 1, 2, 3], n: [0, -1, 0], u: dx, v: dz },
      { idxs: [4, 7, 6, 5], n: [0, 1, 0], u: dx, v: dz },
      { idxs: [0, 4, 5, 1], n: [0, 0, -1], u: dx, v: dy },
      { idxs: [3, 2, 6, 7], n: [0, 0, 1], u: dx, v: dy },
      { idxs: [0, 3, 7, 4], n: [-1, 0, 0], u: dy, v: dz },
      { idxs: [1, 5, 6, 2], n: [1, 0, 0], u: dy, v: dz }
    ];
    quads.forEach(q => {
      const isEdge = Math.min(q.u, q.v) <= t + 2 && Math.max(q.u, q.v) > t * 2.5;
      const ao = computeAo(pid, q.n, x0, isEdge);
      pushQuad(p[q.idxs[0]], p[q.idxs[1]], p[q.idxs[2]], p[q.idxs[3]], q.n, rgb, isEdge, ao, cls);
    });
    const edges = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
    edges.forEach(([a, b]) => pushLine(p[a], p[b], lrgb));
  };

  const pushPrism = (quadXY, z0, z1, rgb, lrgb, cls) => {
    const bot = quadXY.map(([x, y]) => [x, y, z0]);
    const top = quadXY.map(([x, y]) => [x, y, z1]);
    pushQuad(bot[0], bot[3], bot[2], bot[1], [0, 0, -1], rgb, false, 1.0, cls);
    pushQuad(top[0], top[1], top[2], top[3], [0, 0, 1], rgb, false, 1.0, cls);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      const ex = quadXY[j][0] - quadXY[i][0], ey = quadXY[j][1] - quadXY[i][1];
      const len = Math.max(1e-6, Math.hypot(ex, ey));
      pushQuad(bot[i], bot[j], top[j], top[i], [ey / len, -ex / len, 0], rgb, true, 0.92, cls);
      pushLine(bot[i], bot[j], lrgb);
      pushLine(top[i], top[j], lrgb);
      pushLine(bot[i], top[i], lrgb);
    }
  };

  const pushTrapSide = (x0, y0, zFront, dy, thick, rgb, lrgb, cls, pid, zBotOverride, zTopOverride) => {
    const zTopBack = Number.isFinite(zTopOverride) ? zTopOverride : (zRt3d + (zFront - D));
    const zBotBack = Number.isFinite(zBotOverride) ? zBotOverride : (zRb3d + (zFront - D));
    const p = [
      [x0, y0, zBotBack], [x0 + thick, y0, zBotBack], [x0 + thick, y0, zFront], [x0, y0, zFront],
      [x0, y0 + dy, zTopBack], [x0 + thick, y0 + dy, zTopBack], [x0 + thick, y0 + dy, zFront], [x0, y0 + dy, zFront]
    ];
    const rdx = zTopBack - zBotBack, rdy = dy;
    const rlen = Math.max(1e-6, Math.hypot(rdx, rdy));
    const rn = [0, rdx / rlen, -rdy / rlen];
    const quads = [
      { idxs: [0, 1, 2, 3], n: [0, -1, 0], isEdge: true },
      { idxs: [4, 7, 6, 5], n: [0, 1, 0], isEdge: true },
      { idxs: [0, 4, 5, 1], n: rn, isEdge: true },
      { idxs: [3, 2, 6, 7], n: [0, 0, 1], isEdge: true },
      { idxs: [0, 3, 7, 4], n: [-1, 0, 0], isEdge: false },
      { idxs: [1, 5, 6, 2], n: [1, 0, 0], isEdge: false }
    ];
    quads.forEach(q => {
      const ao = computeAo(pid, q.n, x0, q.isEdge);
      pushQuad(p[q.idxs[0]], p[q.idxs[1]], p[q.idxs[2]], p[q.idxs[3]], q.n, rgb, q.isEdge, ao, cls);
    });
    const edges = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
    edges.forEach(([a, b]) => pushLine(p[a], p[b], lrgb));
  };

  // --- 2D Hole-Bridging + Ear-Clipping Triangulation para painéis com furos reais de 18mm ---
  const polyArea2 = pts => {
    let a = 0;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[(i + 1) % pts.length];
      a += p[0] * q[1] - q[0] * p[1];
    }
    return a * 0.5;
  };
  // Decomposição exata por faixas horizontais (suporta múltiplos furos e até furos sobrepostos)
  const triangulateSlabWithHoles = (u0, u1, v0, v1, holes) => {
    const ySet = [v0, v1];
    const allEdges = [];
    holes.forEach((h, hi) => {
      for (let i = 0; i < h.length; i++) {
        const a = h[i], b = h[(i + 1) % h.length];
        if (a[1] >= v0 - 1e-4 && a[1] <= v1 + 1e-4) ySet.push(Math.max(v0, Math.min(v1, a[1])));
        if (Math.abs(a[1] - b[1]) > 1e-6) allEdges.push({ hi, a, b });
      }
    });
    // Inclui interseções entre furos distintos caso dois dutos se toquem/sobreponham
    for (let i = 0; i < allEdges.length; i++) {
      for (let j = i + 1; j < allEdges.length; j++) {
        if (allEdges[i].hi === allEdges[j].hi) continue;
        const p = allEdges[i].a, q = allEdges[i].b, r = allEdges[j].a, s = allEdges[j].b;
        const den = (q[0] - p[0]) * (s[1] - r[1]) - (q[1] - p[1]) * (s[0] - r[0]);
        if (Math.abs(den) < 1e-8) continue;
        const t1 = ((r[0] - p[0]) * (s[1] - r[1]) - (r[1] - p[1]) * (s[0] - r[0])) / den;
        const t2 = ((r[0] - p[0]) * (q[1] - p[1]) - (r[1] - p[1]) * (q[0] - p[0])) / den;
        if (t1 > 1e-5 && t1 < 1 - 1e-5 && t2 > 1e-5 && t2 < 1 - 1e-5) {
          const iy = p[1] + t1 * (q[1] - p[1]);
          if (iy > v0 + 1e-4 && iy < v1 - 1e-4) ySet.push(iy);
        }
      }
    }
    ySet.sort((a, b) => a - b);
    const ys = [];
    for (const y of ySet) {
      if (!ys.length || y - ys[ys.length - 1] > 1e-4) ys.push(y);
    }
    const tris = [];
    const xAtY = (e, y) => e.a[0] + ((y - e.a[1]) / (e.b[1] - e.a[1])) * (e.b[0] - e.a[0]);
    for (let si = 0; si < ys.length - 1; si++) {
      const ya = ys[si], yb = ys[si + 1], ym = 0.5 * (ya + yb);
      if (yb - ya <= 1e-4) continue;
      const holeSpans = [];
      for (const h of holes) {
        const hits = [];
        for (let i = 0; i < h.length; i++) {
          const a = h[i], b = h[(i + 1) % h.length];
          if ((a[1] <= ym && b[1] > ym) || (b[1] <= ym && a[1] > ym)) {
            const e = { a, b };
            hits.push({ xm: xAtY(e, ym), xa: xAtY(e, ya), xb: xAtY(e, yb) });
          }
        }
        hits.sort((p, q) => p.xm - q.xm);
        for (let k = 0; k + 1 < hits.length; k += 2) {
          const L = hits[k], R = hits[k + 1];
          holeSpans.push({
            xmL: L.xm, xmR: R.xm,
            xaL: Math.max(u0, Math.min(u1, L.xa)), xaR: Math.max(u0, Math.min(u1, R.xa)),
            xbL: Math.max(u0, Math.min(u1, L.xb)), xbR: Math.max(u0, Math.min(u1, R.xb))
          });
        }
      }
      holeSpans.sort((p, q) => p.xmL - q.xmL);
      const merged = [];
      for (const sp of holeSpans) {
        const prev = merged[merged.length - 1];
        if (prev && sp.xmL <= prev.xmR + 1e-4) {
          prev.xmR = Math.max(prev.xmR, sp.xmR);
          prev.xaL = Math.min(prev.xaL, sp.xaL); prev.xaR = Math.max(prev.xaR, sp.xaR);
          prev.xbL = Math.min(prev.xbL, sp.xbL); prev.xbR = Math.max(prev.xbR, sp.xbR);
        } else {
          merged.push({ ...sp });
        }
      }
      let curXa = u0, curXb = u0;
      for (const sp of merged) {
        if (sp.xaL - curXa > 1e-4 || sp.xbL - curXb > 1e-4) {
          if (sp.xaL - curXa > 1e-4 && sp.xbL - curXb > 1e-4) {
            tris.push([[curXa, ya], [sp.xaL, ya], [sp.xbL, yb]]);
            tris.push([[curXa, ya], [sp.xbL, yb], [curXb, yb]]);
          } else if (sp.xaL - curXa > 1e-4) {
            tris.push([[curXa, ya], [sp.xaL, ya], [curXb, yb]]);
          } else {
            tris.push([[curXa, ya], [sp.xbL, yb], [curXb, yb]]);
          }
        }
        curXa = sp.xaR; curXb = sp.xbR;
      }
      if (u1 - curXa > 1e-4 || u1 - curXb > 1e-4) {
        if (u1 - curXa > 1e-4 && u1 - curXb > 1e-4) {
          tris.push([[curXa, ya], [u1, ya], [u1, yb]]);
          tris.push([[curXa, ya], [u1, yb], [curXb, yb]]);
        } else if (u1 - curXa > 1e-4) {
          tris.push([[curXa, ya], [u1, ya], [u1, yb]]);
        } else {
          tris.push([[curXa, ya], [u1, yb], [curXb, yb]]);
        }
      }
    }
    return tris;
  };

  // Constrói painel perfurado genérico em coordenadas locais (u, v) mapeadas para 3D via to3D(u, v, wDepth)
  const pushPerforatedSlab = (u0, u1, v0, v1, w0, w1, holes2d, to3D, nFront, nBack, rgb, lrgb, cls, pid, xHint, octCut = 0) => {
    const validHoles = (holes2d || []).filter(h => {
      if (h.length < 3) return false;
      const xs = h.map(p => p[0]), ys = h.map(p => p[1]);
      return Math.max(...xs) > u0 + 0.4 && Math.min(...xs) < u1 - 0.4 && Math.max(...ys) > v0 + 0.4 && Math.min(...ys) < v1 - 0.4;
    });
    const oc = octCut > 1 ? Math.min(octCut, Math.min(u1 - u0, v1 - v0) * 0.46) : 0;
    if (!validHoles.length && oc <= 0) return false;
    const cornerTris = oc > 0 ? [
      [[u0, v0], [u0 + oc, v0], [u0, v0 + oc]],
      [[u1, v0], [u1, v0 + oc], [u1 - oc, v0]],
      [[u0, v1], [u0, v1 - oc], [u0 + oc, v1]],
      [[u1, v1], [u1 - oc, v1], [u1, v1 - oc]]
    ] : [];
    const tris2d = triangulateSlabWithHoles(u0, u1, v0, v1, cornerTris.length ? validHoles.concat(cornerTris) : validHoles);
    if (!tris2d.length) return false;
    const outer = oc > 0 ? [
      [u0 + oc, v0], [u1 - oc, v0], [u1, v0 + oc], [u1, v1 - oc],
      [u1 - oc, v1], [u0 + oc, v1], [u0, v1 - oc], [u0, v0 + oc]
    ] : [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
    const aoF = computeAo(pid, nFront, xHint, false);
    const aoB = computeAo(pid, nBack, xHint, false);
    for (const [A, B, C] of tris2d) {
      pushTri(to3D(A[0], A[1], w1), to3D(B[0], B[1], w1), to3D(C[0], C[1], w1), nFront, rgb, false, aoF, cls);
      pushTri(to3D(A[0], A[1], w0), to3D(C[0], C[1], w0), to3D(B[0], B[1], w0), nBack, rgb, false, aoB, cls);
    }
    // Bordas externas do painel (4 retangular ou 8 octogonal)
    const oBot = outer.map(([u, v]) => to3D(u, v, w0));
    const oTop = outer.map(([u, v]) => to3D(u, v, w1));
    for (let i = 0; i < outer.length; i++) {
      const j = (i + 1) % outer.length;
      const du = outer[j][0] - outer[i][0], dv = outer[j][1] - outer[i][1];
      const len = Math.max(1e-6, Math.hypot(du, dv));
      const pA = to3D(0, 0, 0), pB = to3D(dv / len, -du / len, 0);
      const nOut = [pB[0] - pA[0], pB[1] - pA[1], pB[2] - pA[2]];
      pushQuad(oBot[i], oBot[j], oTop[j], oTop[i], nOut, rgb, true, 1.0, cls);
      pushLine(oBot[i], oBot[j], lrgb);
      pushLine(oTop[i], oTop[j], lrgb);
      pushLine(oBot[i], oTop[i], lrgb);
    }
    // Paredes internas de 18mm dos recortes (furos do falante, dutos, réguas e triângulos)
    for (const hRaw of validHoles) {
      const hCW = polyArea2(hRaw) > 0 ? hRaw.slice().reverse() : hRaw.slice();
      const hBot = hCW.map(([u, v]) => to3D(u, v, w0));
      const hTop = hCW.map(([u, v]) => to3D(u, v, w1));
      for (let i = 0; i < hCW.length; i++) {
        const j = (i + 1) % hCW.length;
        const du = hCW[j][0] - hCW[i][0], dv = hCW[j][1] - hCW[i][1];
        const len = Math.max(1e-6, Math.hypot(du, dv));
        const pA = to3D(0, 0, 0), pB = to3D(dv / len, -du / len, 0);
        const nIn = [pB[0] - pA[0], pB[1] - pA[1], pB[2] - pA[2]];
        pushQuad(hBot[i], hBot[j], hTop[j], hTop[i], nIn, rgb, true, 0.86, cls);
      }
      pushPolyLoop(hBot, lrgb);
      pushPolyLoop(hTop, lrgb);
    }
    return true;
  };

  const circleHole2d = (cx, cy, r, segs) => {
    const pts = [];
    for (let i = 0; i < segs; i++) {
      const a = -(i / segs) * Math.PI * 2;
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
    return pts;
  };
  const rectHole2d = (x0, y0, x1, y1) => [[x0, y0], [x0, y1], [x1, y1], [x1, y0]];

  const pushCylinder = (cx, cy, cz, r, len, axis, rgb, lrgb, cls) => {
    if (len < 1 || r < 2) return;
    const segs = 24;
    const rIn = Math.max(1.5, r - 2.2);
    const ptOn = (ang, rad, s) => {
      const cA = Math.cos(ang) * rad, sA = Math.sin(ang) * rad;
      if (axis === '+Z') return [cx + cA, cy + sA, cz + s];
      if (axis === '-X') return [cx + s, cy + sA, cz + cA];
      return [cx + cA, cy + s, cz + sA];
    };
    const ring0 = [], ring1 = [], in0 = [], in1 = [];
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const am = (a0 + a1) * 0.5;
      const o00 = ptOn(a0, r, 0), o10 = ptOn(a1, r, 0), o11 = ptOn(a1, r, len), o01 = ptOn(a0, r, len);
      const i00 = ptOn(a0, rIn, 0), i10 = ptOn(a1, rIn, 0), i11 = ptOn(a1, rIn, len), i01 = ptOn(a0, rIn, len);
      const nOut = axis === '+Z' ? [Math.cos(am), Math.sin(am), 0] : (axis === '-X' ? [0, Math.sin(am), Math.cos(am)] : [Math.cos(am), 0, Math.sin(am)]);
      const nIn = [-nOut[0], -nOut[1], -nOut[2]];
      pushQuad(o00, o10, o11, o01, nOut, rgb, false, 1.0, cls);
      pushQuad(i00, i01, i11, i10, nIn, rgb, true, 0.78, cls);
      const nCap0 = axis === '+Z' ? [0, 0, -1] : (axis === '-X' ? [-1, 0, 0] : [0, -1, 0]);
      const nCap1 = [-nCap0[0], -nCap0[1], -nCap0[2]];
      pushQuad(o00, i00, i10, o10, nCap0, rgb, true, 1.0, cls);
      pushQuad(o01, o11, i11, i01, nCap1, rgb, true, 1.0, cls);
      ring0.push(o00); ring1.push(o01); in0.push(i00); in1.push(i01);
    }
    pushPolyLoop(ring0, lrgb);
    pushPolyLoop(ring1, lrgb);
  };

  const pushElbow90 = (cx, cy, zStart, r, rElbow, dirX, rgb, lrgb, cls) => {
    const segs = 20, arcSteps = 8;
    const ptArc = (phi, theta) => {
      const rad = rElbow + r * Math.cos(theta);
      return [cx + dirX * (rElbow - rad * Math.cos(phi)), cy + r * Math.sin(theta), zStart - rad * Math.sin(phi)];
    };
    for (let s = 0; s < arcSteps; s++) {
      const p0 = (s / arcSteps) * (Math.PI * 0.5), p1 = ((s + 1) / arcSteps) * (Math.PI * 0.5);
      const pm = (p0 + p1) * 0.5;
      for (let i = 0; i < segs; i++) {
        const t0 = (i / segs) * Math.PI * 2, t1 = ((i + 1) / segs) * Math.PI * 2;
        const tm = (t0 + t1) * 0.5;
        const n = [-dirX * Math.cos(tm) * Math.cos(pm), Math.sin(tm), -Math.cos(tm) * Math.sin(pm)];
        pushQuad(ptArc(p0, t0), ptArc(p0, t1), ptArc(p1, t1), ptArc(p1, t0), n, rgb, false, 1.0, cls);
      }
    }
  };

  const resolveSlabHoles = (partId, xMin, xMax, ex, ey, ez, skipTriCorners = false) => {
    const holes = [];
    if (partId === 'P_FRONT_BAFFLE') {
      const frontPart = (geom.parts || []).find(pp => pp.id === 'P_FRONT_BAFFLE');
      const fpOffZ = frontPart ? (frontPart.explodeDir[2] * frontPart.explodeDist * er) : 0;
      const inSpan = cx => cx > xMin + 4 && cx < xMax - 4;
      (geom.cutouts || []).filter(c => (!c.partId || c.partId === 'P_FRONT_BAFFLE')).forEach(c => {
        const cx = t + c.xInt + ex, cy = t + c.yInt + ey;
        if (!inSpan(cx)) return;
        if (c.shape === 'round' && c.dia) {
          holes.push(circleHole2d(cx, cy, c.dia * 0.5, 32));
        } else if (c.shape === 'slot' && c.w && c.h) {
          holes.push(rectHole2d(cx - c.w * 0.5, cy - c.h * 0.5, cx + c.w * 0.5, cy + c.h * 0.5));
        } else if (!skipTriCorners && c.shape === 'triangle' && c.triA && c.triB) {
          const ci = Math.abs(parseInt(c.cornerIdx) || 0) % 4;
          const xL = t + (Number.isFinite(c.x0) ? c.x0 : 0) + ex + 0.5;
          const xR = t + (Number.isFinite(c.x1) ? c.x1 : env.A) + ex - 0.5;
          const yB = t + ey + 0.5, yT = t + env.B + ey - 0.5;
          const ta = Math.min(c.triA, (xR - xL) * 0.45), tb = Math.min(c.triB, (yT - yB) * 0.45);
          if (ci === 0) holes.push([[xL, yB], [xL + ta, yB], [xL, yB + tb]]);
          else if (ci === 1) holes.push([[xR, yB], [xR, yB + tb], [xR - ta, yB]]);
          else if (ci === 2) holes.push([[xL, yT], [xL, yT - tb], [xL + ta, yT]]);
          else holes.push([[xR, yT], [xR - ta, yT], [xR, yT - tb]]);
        }
      });
      if (!skipTriCorners && ac.planarGeom && ac.planarGeom.style === 'triangle' && ac.planarGeom.Z_leg) {
        const bx0 = xMin + 0.5, bx1 = xMax - 0.5;
        const zl = Math.min(ac.planarGeom.Z_leg, (bx1 - bx0) * 0.35);
        holes.push([[bx0, t + ey + 0.5], [bx0 + zl, t + ey + 0.5], [bx0, t + ey + zl]]);
        holes.push([[bx1, t + ey + 0.5], [bx1, t + ey + zl], [bx1 - zl, t + ey + 0.5]]);
        holes.push([[bx0, t + env.B + ey - 0.5], [bx0, t + env.B + ey - zl], [bx0 + zl, t + env.B + ey - 0.5]]);
        holes.push([[bx1, t + env.B + ey - 0.5], [bx1 - zl, t + env.B + ey - 0.5], [bx1, t + env.B + ey - zl]]);
      }
    } else if (partId === 'P_TOP') {
      const inSpan = cx => cx > xMin + 4 && cx < xMax - 4;
      (geom.cutouts || []).filter(c => c.partId === 'P_TOP' && c.shape === 'round' && c.dia).forEach(c => {
        const cx = t + c.xInt + ex, cz = (isTrap3d ? zRt3d : t) + c.yInt + ez;
        if (inSpan(cx)) holes.push(circleHole2d(cx, cz, c.dia * 0.5, 28));
      });
    } else if (partId && partId.startsWith('P_BP_DIVIDER')) {
      (geom.cutouts || []).filter(c => c.partId === partId && c.dia).forEach(c => {
        const cz = (isTrap3d ? zRt3d : t) + c.xInt + ez, cy = t + c.yInt + ey;
        holes.push(circleHole2d(cz, cy, c.dia * 0.5, 32));
      });
    } else if (partId === 'P_SIDES') {
      (geom.cutouts || []).filter(c => c.partId === 'P_SIDES' || c.panel === 'lateral_dir').forEach(c => {
        const cz = t + c.xInt + ez, cy = t + c.yInt + ey;
        if (c.shape === 'round' && c.dia) holes.push(circleHole2d(cz, cy, c.dia * 0.5, 28));
        else if (c.shape === 'slot' && c.w && c.h) holes.push(rectHole2d(cz - c.w * 0.5, cy - c.h * 0.5, cz + c.w * 0.5, cy + c.h * 0.5));
      });
    }
    return holes;
  };

  (geom.parts || []).forEach(p => {
    const [rgb, lrgb, cls] = partMatInfo(p);
    const ex = p.explodeDir[0] * p.explodeDist * er;
    const ey = p.explodeDir[1] * p.explodeDist * er;
    const ez = p.explodeDir[2] * p.explodeDist * er;
    const oxP = p.origin[0] + ex, oyP = p.origin[1] + ey, ozP = p.origin[2] + ez;

    if (p.kind === 'port' && p.area <= 0) {
      const portOff3d = Number((ac && ac.portOffsetMm) || 0);
      const clampCyl = (endPos, len) => { const s = Math.max(t, endPos - len); return [s, Math.max(10, endPos - s)]; };
      if (p.bpTopRound) {
        const r = p.size[0] / 2;
        const isRear = (p.id === 'P_PORT_REAR');
        const holes = (geom.cutouts || []).filter(c => c.kind === 'port' && c.shape === 'round' && c.partId === 'P_TOP' && ((/Traseir/.test(c.label || '')) === isRear));
        const list = holes.length ? holes : (isRear ? [] : (geom.cutouts || []).filter(c => c.kind === 'port' && c.shape === 'round' && c.partId === 'P_TOP'));
        list.forEach(ch => {
          const lv = ch.lvMm || p.size[1];
          const cz = (isTrap3d ? zRt3d : t) + ch.yInt + ez;
          const [y0, len] = clampCyl(E + portOff3d, lv);
          pushCylinder(t + ch.xInt + ex, y0 + ey, cz, r, len, '-Y', rgb, lrgb, cls);
        });
      } else {
        const r = p.size[0] / 2;
        const routing3d = (ac && ac.portRouting) || 'straight';
        const rp3d = (ac && ac.portRoutePlan) || null;
        const holes = (geom.cutouts || []).filter(c => c.kind === 'port' && c.shape === 'round' && c.partId === 'P_FRONT_BAFFLE');
        if (routing3d === 'side_firing' || p.sideFiring) {
          const rSide = (p.sideFiring ? p.size[1] : p.size[0]) / 2;
          const lv = p.sideFiring ? p.size[0] : p.size[2];
          const sideHoles = (geom.cutouts || []).filter(c => c.kind === 'port' && c.shape === 'round' && (c.partId === 'P_SIDES' || c.panel === 'lateral_dir'));
          const [x0, len] = clampCyl(F - t + portOff3d, lv);
          if (sideHoles.length) {
            sideHoles.forEach(sh => pushCylinder(x0 + ex, t + sh.yInt + ey, t + sh.xInt + ez, rSide, len, '-X', rgb, lrgb, cls));
          } else {
            const nCyl = Math.max(1, p.qty || 1);
            for (let ci = 0; ci < nCyl; ci++) pushCylinder(x0 + ex, t + ((ci + 1) / (nCyl + 1)) * (E - 2 * t) + ey, t + (D - 2 * t) * 0.5 + ez, rSide, len, '-X', rgb, lrgb, cls);
          }
        } else if (routing3d === 'l_bend' && rp3d && rp3d.l2Mm >= 10 && holes.length) {
          const l1 = Math.max(40, rp3d.l1Mm), l2 = Math.max(10, rp3d.l2Mm);
          const rElb = Math.max(r * 1.15, Number(rp3d.rElbow) || r * 1.6);
          const zBack = Math.max(t + rElb + r, D + portOff3d - l1);
          holes.forEach(ch => {
            const cx = t + ch.xInt + ex, cy = t + ch.yInt + ey, dirX = (cx <= F / 2) ? 1 : -1;
            pushCylinder(cx, cy, zBack + ez, r, l1, '+Z', rgb, lrgb, cls);
            pushElbow90(cx, cy, zBack + ez, r, rElb, dirX, [234, 88, 12], lrgb, cls);
            const xL2 = (dirX > 0) ? (cx + rElb) : (cx - rElb - l2);
            pushCylinder(xL2, cy, zBack - rElb + ez, r, l2, '-X', [245, 158, 11], lrgb, cls);
          });
        } else if (holes.length) {
          holes.forEach(ch => {
            const [z0, len] = clampCyl(D + portOff3d, ch.lvMm || p.size[2]);
            pushCylinder(t + ch.xInt + ex, t + ch.yInt + ey, z0 + ez, r, len, '+Z', rgb, lrgb, cls);
          });
        } else {
          pushCylinder(oxP + r, oyP + r, ozP, r, p.size[2], '+Z', rgb, lrgb, cls);
        }
      }
      return;
    }

    const emitFront = (x0, dx) => {
      const triInSpan = (geom.cutouts || []).filter(c => (!c.partId || c.partId === 'P_FRONT_BAFFLE') && c.shape === 'triangle' && c.triA && (t + c.xInt + ex) > x0 + 4 && (t + c.xInt + ex) < x0 + dx - 4);
      const isOctTri = triInSpan.length >= 4;
      const isOctPlanar = !!(ac.planarGeom && ac.planarGeom.style === 'triangle' && ac.planarGeom.Z_leg);
      const octCut = isOctTri
        ? (triInSpan[0].triA + t * Math.SQRT2)
        : (isOctPlanar ? Math.min(ac.planarGeom.Z_leg, Math.min(dx, p.size[1]) * 0.35) : 0);
      const hs = resolveSlabHoles('P_FRONT_BAFFLE', x0, x0 + dx, ex, ey, ez, octCut > 0);
      if (!pushPerforatedSlab(x0, x0 + dx, oyP, oyP + p.size[1], ozP, ozP + p.size[2], hs, (u, v, w) => [u, v, w], [0, 0, 1], [0, 0, -1], rgb, lrgb, cls, p.id, x0, octCut)) {
        pushBox(x0, oyP, ozP, dx, p.size[1], p.size[2], rgb, lrgb, cls, p.id);
      }
    };
    const emitTop = (x0, dx) => {
      const hs = resolveSlabHoles('P_TOP', x0, x0 + dx, ex, ey, ez);
      if (!pushPerforatedSlab(x0, x0 + dx, ozP, ozP + p.size[2], oyP, oyP + p.size[1], hs, (u, v, w) => [u, w, v], [0, 1, 0], [0, -1, 0], rgb, lrgb, cls, p.id, x0)) {
        if (isTrap3d && p.size[2] <= env.C + 0.5) {
          const tanR = Math.max(0, env.D - env.C) / Math.max(1, env.B);
          pushTrapSide(x0, oyP, ozP + p.size[2], p.size[1], dx, rgb, lrgb, cls, p.id, zRt3d + ez, zRt3d + t * tanR + ez);
        } else {
          pushBox(x0, oyP, ozP, dx, p.size[1], p.size[2], rgb, lrgb, cls, p.id);
        }
      }
    };

    if (p.id === 'P_FRONT_BAFFLE') {
      if (p.frontSplit) { emitFront(p.frontSplit.xLeft + ex, p.size[0]); emitFront(p.frontSplit.xRight + ex, p.size[0]); }
      else emitFront(oxP, p.size[0]);
    } else if (p.id === 'P_TOP') {
      if (p.topSplit) { emitTop(p.topSplit.xLeft + ex, p.size[0]); emitTop(p.topSplit.xRight + ex, p.size[0]); }
      else emitTop(oxP, p.size[0]);
    } else if (p.id === 'P_SIDES') {
      const dyL = p.leftTopExtend ? (p.size[1] + t) : p.size[1];
      const dyR = p.rightTopExtend ? (p.size[1] + t) : p.size[1];
      const xR = F - t + p.explodeDist * er;
      if (isTrap3d) {
        const slopeTan = Math.max(0, env.D - env.C) / Math.max(1, env.B);
        const zTopExtL = zRt3d + ez + Math.max(0, dyL - env.B) * slopeTan;
        const zTopExtR = zRt3d + ez + Math.max(0, dyR - env.B) * slopeTan;
        pushTrapSide(oxP, oyP, ozP + p.size[2], dyL, p.size[0], rgb, lrgb, cls, p.id, zRb3d + ez, zTopExtL);
        const sideHsTrap = resolveSlabHoles('P_SIDES', xR, xR + p.size[0], ex, ey, ez);
        if (sideHsTrap.length > 0 && pushPerforatedSlab(zRt3d, ozP + p.size[2], oyP, oyP + dyR, xR, xR + p.size[0], sideHsTrap, (u, v, w) => [w, v, u], [1, 0, 0], [-1, 0, 0], rgb, lrgb, cls, p.id, xR)) {
          // perforated trapezoidal side wall rendered with cutout
        } else {
          pushTrapSide(xR, oyP, ozP + p.size[2], dyR, p.size[0], rgb, lrgb, cls, p.id, zRb3d + ez, zTopExtR);
        }
      } else {
        pushBox(oxP, oyP, ozP, p.size[0], dyL, p.size[2], rgb, lrgb, cls, p.id);
        const sideHs = resolveSlabHoles('P_SIDES', xR, xR + p.size[0], ex, ey, ez);
        if (!pushPerforatedSlab(ozP, ozP + p.size[2], oyP, oyP + dyR, xR, xR + p.size[0], sideHs, (u, v, w) => [w, v, u], [1, 0, 0], [-1, 0, 0], rgb, lrgb, cls, p.id, xR)) {
          pushBox(xR, oyP, ozP, p.size[0], dyR, p.size[2], rgb, lrgb, cls, p.id);
        }
      }
    } else if (p.id === 'P_BASE' && isTrap3d && p.size[2] <= env.D + 0.5) {
      const tanR = Math.max(0, env.D - env.C) / Math.max(1, env.B);
      pushTrapSide(oxP, oyP, ozP + p.size[2], p.size[1], p.size[0], rgb, lrgb, cls, p.id, zRb3d - t * tanR + ez, zRb3d + ez);
    } else if (p.id === 'P_REAR' && isTrap3d) {
      const angR = ((env.angle || 0) * Math.PI) / 180;
      const tRearZ = t / Math.max(0.5, Math.cos(angR));
      const fullR = p.size[1] >= env.E - 0.5;
      const tanR = Math.max(0, env.D - env.C) / Math.max(1, env.B);
      const y0R = fullR ? 0 : t, y1R = fullR ? env.E : (t + env.B);
      const zB0 = zRb3d - (fullR ? t * tanR : 0) + ez, zT0 = zRt3d + (fullR ? t * tanR : 0) + ez;
      const rp = [
        [0, y0R, zB0 - tRearZ], [F, y0R, zB0 - tRearZ], [F, y0R, zB0], [0, y0R, zB0],
        [0, y1R, zT0 - tRearZ], [F, y1R, zT0 - tRearZ], [F, y1R, zT0], [0, y1R, zT0]
      ];
      const nBack = [0, Math.sin(angR), -Math.cos(angR)], nFront = [0, -Math.sin(angR), Math.cos(angR)];
      pushQuad(rp[0], rp[4], rp[5], rp[1], nBack, rgb, false, 1.0, cls);
      pushQuad(rp[3], rp[2], rp[6], rp[7], nFront, rgb, false, computeAo(p.id, [0, 0, 1], 0, false), cls);
      pushQuad(rp[0], rp[1], rp[2], rp[3], [0, -1, 0], rgb, true, 1.0, cls);
      pushQuad(rp[4], rp[7], rp[6], rp[5], [0, 1, 0], rgb, true, 1.0, cls);
      pushQuad(rp[0], rp[3], rp[7], rp[4], [-1, 0, 0], rgb, true, 1.0, cls);
      pushQuad(rp[1], rp[5], rp[6], rp[2], [1, 0, 0], rgb, true, 1.0, cls);
      [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]].forEach(([a, b]) => pushLine(rp[a], rp[b], lrgb));
    } else if (p.triMeta) {
      const tm = p.triMeta, ta = Math.max(10, tm.triA || 140), tb = Math.max(10, tm.triB || 140);
      const lv = Math.max(10, tm.lvMm || p.size[2]), wT = p.thickness || t;
      const offX = wT * Math.hypot(ta, tb) / Math.max(1e-6, tb), offY = wT * Math.hypot(ta, tb) / Math.max(1e-6, ta);
      const portOffTri = Number((ac && ac.portOffsetMm) || 0);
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
        pushPrism(q.map(([px, py]) => [px + ex, py + ey]), z0, z1, rgb, lrgb, cls);
      });
    } else if (p.id === 'P_PLANAR_CHAMFER' && ac.planarGeom && ac.planarGeom.Z_leg) {
      const zlBase = ac.planarGeom.Z_leg, wT = p.thickness || t, off = wT * Math.SQRT2;
      const z0 = ozP, z1 = Math.min(D + ez, Math.max(z0 + 10, ozP + p.size[2]));
      const bays = p.dualPlanarTri ? [[t, (env.A - t) / 2], [t + (env.A - t) / 2 + t, (env.A - t) / 2]] : [[t, env.A]];
      bays.forEach(([oxB, bayW]) => {
        const zl = Math.min(zlBase, Math.min(bayW, env.B) * 0.35);
        const xL = oxB, xR = oxB + bayW, yB = t, yT = t + env.B;
        const cX = x => Math.max(xL, Math.min(xR, x)), cY = y => Math.max(yB, Math.min(yT, y));
        [
          [[xL, cY(yB + zl - off)], [cX(xL + zl - off), yB], [cX(xL + zl), yB], [xL, cY(yB + zl)]],
          [[cX(xR - zl + off), yB], [xR, cY(yB + zl - off)], [xR, cY(yB + zl)], [cX(xR - zl), yB]],
          [[xL, cY(yT - zl + off)], [xL, cY(yT - zl)], [cX(xL + zl), yT], [cX(xL + zl - off), yT]],
          [[xR, cY(yT - zl + off)], [cX(xR - zl + off), yT], [cX(xR - zl), yT], [xR, cY(yT - zl)]]
        ].forEach(q => pushPrism(q.map(([px, py]) => [px + ex, py + ey]), z0, z1, rgb, lrgb, cls));
      });
    } else if (p.slotL2Trap && isTrap3d) {
      const m = p.slotL2Trap;
      const xs = p.sharedCenterSlot ? [[p.sharedCenterSlot.xLeft + ex, p.size[0]], [p.sharedCenterSlot.xRight + ex, p.size[0]]]
        : (p.splitByCenterDiv ? [[p.splitByCenterDiv.xLeft + ex, p.size[0]], [p.splitByCenterDiv.xRight + ex, p.size[0]]] : [[oxP, p.size[0]]]);
      xs.forEach(([x0, dx]) => {
        const y0 = m.y0 + ey, y1 = m.y1 + ey, zb = m.zBackBot + ez, zt = m.zBackTop + ez, tZ = m.tZ;
        const pts = [[x0, y0, zb], [x0 + dx, y0, zb], [x0 + dx, y0, zb + tZ], [x0, y0, zb + tZ], [x0, y1, zt], [x0 + dx, y1, zt], [x0 + dx, y1, zt + tZ], [x0, y1, zt + tZ]];
        const angR = ((m.angDeg || env.angle || 15) * Math.PI) / 180;
        pushQuad(pts[0], pts[4], pts[5], pts[1], [0, Math.sin(angR), -Math.cos(angR)], rgb, false, 1.0, cls);
        pushQuad(pts[3], pts[2], pts[6], pts[7], [0, -Math.sin(angR), Math.cos(angR)], rgb, false, 1.0, cls);
        pushQuad(pts[0], pts[1], pts[2], pts[3], [0, -1, 0], rgb, true, 1.0, cls);
        pushQuad(pts[4], pts[7], pts[6], pts[5], [0, 1, 0], rgb, true, 1.0, cls);
        pushQuad(pts[0], pts[3], pts[7], pts[4], [-1, 0, 0], rgb, true, 1.0, cls);
        pushQuad(pts[1], pts[5], pts[6], pts[2], [1, 0, 0], rgb, true, 1.0, cls);
        [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]].forEach(([a, b]) => pushLine(pts[a], pts[b], lrgb));
      });
    } else if (p.slotL1Trap && isTrap3d) {
      pushTrapSide(oxP, oyP, ozP + p.size[2], p.size[1], p.size[0], rgb, lrgb, cls, p.id, p.slotL1Trap.zBackBot + ez, p.slotL1Trap.zBackTop + ez);
    } else if (p.bpTopSlot && isTrap3d) {
      const fracBot = Math.max(0, Math.min(1, (oyP - ey - t) / Math.max(1, env.B)));
      const fracTop = Math.max(0, Math.min(1, (oyP + p.size[1] - ey - t) / Math.max(1, env.B)));
      const zBot = zRb3d + (zRt3d - zRb3d) * fracBot + ez;
      const zTop = zRb3d + (zRt3d - zRb3d) * fracTop + ez;
      const zFront = ozP + p.size[2];
      if (p.sharedCenterSlot) {
        pushTrapSide(p.sharedCenterSlot.xLeft + ex, oyP, zFront, p.size[1], p.size[0], rgb, lrgb, cls, p.id, zBot, zTop);
        pushTrapSide(p.sharedCenterSlot.xRight + ex, oyP, zFront, p.size[1], p.size[0], rgb, lrgb, cls, p.id, zBot, zTop);
      } else {
        pushTrapSide(oxP, oyP, zFront, p.size[1], p.size[0], rgb, lrgb, cls, p.id, zBot, zTop);
      }
    } else if (p.sharedCenterSlot) {
      pushBox(p.sharedCenterSlot.xLeft + ex, oyP, ozP, p.size[0], p.size[1], p.size[2], rgb, lrgb, cls, p.id);
      pushBox(p.sharedCenterSlot.xRight + ex, oyP, ozP, p.size[0], p.size[1], p.size[2], rgb, lrgb, cls, p.id);
    } else if (p.splitByCenterDiv) {
      pushBox(p.splitByCenterDiv.xLeft + ex, oyP, ozP, p.size[0], p.size[1], p.size[2], rgb, lrgb, cls, p.id);
      pushBox(p.splitByCenterDiv.xRight + ex, oyP, ozP, p.size[0], p.size[1], p.size[2], rgb, lrgb, cls, p.id);
    } else if (p.id === 'P_MATRIX_V' && p.matrixMeta) {
      const cm = Math.max(2, p.matrixMeta.cols || 2);
      for (let k = 1; k < cm; k++) pushBox(t + k * (env.A / cm) - t / 2 + ex, oyP, ozP, p.size[0], p.size[1], p.size[2], rgb, lrgb, cls, p.id);
    } else if (p.id === 'P_MATRIX_H' && p.matrixMeta) {
      const rm = Math.max(2, p.matrixMeta.rows || 2);
      for (let j = 1; j < rm; j++) pushBox(oxP, t + j * (env.B / rm) - t / 2 + ey, ozP, p.size[0], p.size[1], p.size[2], rgb, lrgb, cls, p.id);
    } else if (p.kind === 'batten' && !p.braceMeta && p.qty > 1) {
      const q = Math.max(1, parseInt(p.qty) || 1);
      for (let i = 0; i < q; i++) pushBox(t + ((i + 1) / (q + 1)) * env.A - p.size[0] / 2 + ex, t + ey, t + ez, p.size[0], Math.min(p.size[1], env.B), t, rgb, lrgb, cls, p.id);
    } else if (p.id && p.id.startsWith('P_BP_DIVIDER')) {
      const divHs = resolveSlabHoles(p.id, oxP, oxP + p.size[0], ex, ey, ez);
      const uStart = isTrap3d ? zRt3d : ozP;
      if (!pushPerforatedSlab(uStart, ozP + p.size[2], oyP, oyP + p.size[1], oxP, oxP + p.size[0], divHs, (u, v, w) => [w, v, u], [1, 0, 0], [-1, 0, 0], rgb, lrgb, cls, p.id, oxP)) {
        if (isTrap3d) pushTrapSide(oxP, oyP, ozP + p.size[2], p.size[1], p.size[0], rgb, lrgb, cls, p.id);
        else pushBox(oxP, oyP, ozP, p.size[0], p.size[1], p.size[2], rgb, lrgb, cls, p.id);
      }
    } else if ((p.id === 'P_CENTER_DIV' || p.id === 'P_BRACE_CROSS') && isTrap3d) {
      pushTrapSide(oxP, oyP, ozP + p.size[2], p.size[1], p.size[0], rgb, lrgb, cls, p.id, zRb3d + ez, zRt3d + ez);
    } else {
      pushBox(oxP, oyP, ozP, p.size[0], p.size[1], p.size[2], rgb, lrgb, cls, p.id);
    }
  });

  // Wireframe vermelho exato do volume de colisão 3D (quando ativo e montagem fechada)
  if (colInfo && colInfo.overlapBoxes.length && er < 0.05) {
    colInfo.overlapBoxes.forEach(ob => {
      const [bx0, bx1, by0, by1, bz0, bz1] = ob;
      const bp = [
        [bx0, by0, bz0], [bx1, by0, bz0], [bx1, by0, bz1], [bx0, by0, bz1],
        [bx0, by1, bz0], [bx1, by1, bz0], [bx1, by1, bz1], [bx0, by1, bz1]
      ];
      [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]].forEach(([a, b]) => pushLine(bp[a], bp[b], [255, 68, 68]));
    });
  }

  // Sombra de contato suave no chão (class = 3.0, centrada sob a caixa)
  const shY = -2.0 - exp * 0.25;
  const shPad = maxD * 0.65 + exp * 0.4;
  const cxS = F * 0.5, czS = D * 0.5;
  const sPts = [
    [cxS - shPad, shY, czS - shPad],
    [cxS + shPad, shY, czS - shPad],
    [cxS + shPad, shY, czS + shPad],
    [cxS - shPad, shY, czS + shPad]
  ];
  pushQuad(sPts[0], sPts[3], sPts[2], sPts[1], [0, 1, 0], [0, 0, 0], false, 1.0, 3.0);

  return {
    triPos: new Float32Array(triPos),
    triNorm: new Float32Array(triNorm),
    triCol: new Float32Array(triCol),
    triMeta: new Float32Array(triMeta),
    linePos: new Float32Array(linePos),
    lineCol: new Float32Array(lineCol),
    bounds: { F, E, D, maxD, exp }
  };
}

function bfInitWebglPipeline(gl) {
  const vsSrc = `
    attribute vec3 aPos;
    attribute vec3 aNorm;
    attribute vec3 aCol;
    attribute vec3 aMeta;
    uniform mat4 uMVP;
    uniform vec3 uCenter;
    varying vec3 vWorld;
    varying vec3 vNorm;
    varying vec3 vCol;
    varying vec3 vMeta;
    void main() {
      vWorld = aPos - uCenter;
      vNorm = aNorm;
      vCol = aCol;
      vMeta = aMeta;
      gl_Position = uMVP * vec4(vWorld, 1.0);
    }
  `;
  const fsSrc = `
    precision mediump float;
    uniform float uMat;
    uniform float uIsLine;
    uniform float uShadowRadius;
    uniform vec3 uCamDir;
    varying vec3 vWorld;
    varying vec3 vNorm;
    varying vec3 vCol;
    varying vec3 vMeta;

    float hash3(vec3 p) {
      p = fract(p * 0.3183099 + 0.1);
      p *= 17.0;
      return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
    }
    void main() {
      if (uIsLine > 0.5) {
        vec3 lc = (uMat > 1.5) ? vec3(0.30, 0.37, 0.46) : vCol;
        gl_FragColor = vec4(lc, 0.88);
        return;
      }
      if (vMeta.z > 2.5) {
        float d = length(vWorld.xz) / max(1.0, uShadowRadius);
        float a = clamp(1.0 - d, 0.0, 1.0);
        gl_FragColor = vec4(0.01, 0.02, 0.04, a * a * 0.55);
        return;
      }
      vec3 N = normalize(vNorm);
      if (!gl_FrontFacing) N = -N;
      vec3 base = vCol;
      float isEdge = vMeta.x;
      float ao = vMeta.y;
      float isShell = (vMeta.z < 0.5) ? 1.0 : 0.0;

      if (uMat < 0.5) {
        // MDF procedural fino + borda de corte mais escura
        float n = hash3(floor(vWorld * 0.45)) * 0.04 - 0.02;
        base += vec3(n, n * 0.9, n * 0.7);
        if (isEdge > 0.5) base *= vec3(0.76, 0.72, 0.68);
      } else if (uMat < 1.5) {
        // Compensado Naval (veio na face + camadas na borda 18mm)
        if (isEdge > 0.5) {
          float ply = sin(vWorld.x * 1.45 + vWorld.z * 1.45 + vWorld.y * 0.6) * 0.5 + 0.5;
          base = mix(base * 0.62, base * 0.96, ply);
        } else {
          float grain = sin(vWorld.y * 0.14 + sin(vWorld.x * 0.04 + vWorld.z * 0.04) * 2.5) * 0.055;
          base += vec3(grain, grain * 0.82, grain * 0.55);
        }
      } else {
        // PU Preto texturizado na carcaça externa; divisórias e dutos mantêm contraste técnico
        if (isShell > 0.5) {
          float stipple = hash3(floor(vWorld * 0.9)) * 0.035;
          base = vec3(0.11, 0.13, 0.17) + vec3(stipple);
          if (isEdge > 0.5) base *= 0.85;
        } else if (isEdge > 0.5) {
          base *= 0.80;
        }
      }

      // Iluminação 3 pontos + hemisfério CAD
      vec3 L1 = normalize(vec3(0.55, 0.82, 0.68));
      vec3 L2 = normalize(vec3(-0.65, 0.35, -0.45));
      float d1 = max(0.0, dot(N, L1));
      float d2 = max(0.0, dot(N, L2));
      float hemi = 0.5 + 0.5 * N.y;
      vec3 H = normalize(L1 + normalize(uCamDir));
      float specPow = (uMat > 1.5 && isShell > 0.5) ? 28.0 : 12.0;
      float specAmt = (uMat > 1.5 && isShell > 0.5) ? 0.16 : 0.05;
      float spec = pow(max(0.0, dot(N, H)), specPow) * specAmt;

      vec3 lit = base * (0.28 + 0.14 * hemi + 0.58 * d1 + 0.18 * d2) * ao + vec3(spec) * ao;
      gl_FragColor = vec4(clamp(lit, 0.0, 1.0), 1.0);
    }
  `;
  const compile = (type, src) => {
    const sh = gl.createShader(type);
    if (!sh) return null;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      console.warn('[BassForge WebGL] Falha ao compilar shader:', gl.getShaderInfoLog(sh) || 'sem log');
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  };
  const vs = compile(gl.VERTEX_SHADER, vsSrc);
  const fs = compile(gl.FRAGMENT_SHADER, fsSrc);
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    return null;
  }
  const prog = gl.createProgram();
  if (!prog) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    console.warn('[BassForge WebGL] Falha ao linkar programa:', gl.getProgramInfoLog(prog) || 'sem log');
    gl.deleteProgram(prog);
    return null;
  }
  return {
    gl, prog,
    aPos: gl.getAttribLocation(prog, 'aPos'),
    aNorm: gl.getAttribLocation(prog, 'aNorm'),
    aCol: gl.getAttribLocation(prog, 'aCol'),
    aMeta: gl.getAttribLocation(prog, 'aMeta'),
    uMVP: gl.getUniformLocation(prog, 'uMVP'),
    uCenter: gl.getUniformLocation(prog, 'uCenter'),
    uMat: gl.getUniformLocation(prog, 'uMat'),
    uIsLine: gl.getUniformLocation(prog, 'uIsLine'),
    uShadowRadius: gl.getUniformLocation(prog, 'uShadowRadius'),
    uCamDir: gl.getUniformLocation(prog, 'uCamDir'),
    bufPos: gl.createBuffer(),
    bufNorm: gl.createBuffer(),
    bufCol: gl.createBuffer(),
    bufMeta: gl.createBuffer(),
    bufLinePos: gl.createBuffer(),
    bufLineCol: gl.createBuffer()
  };
}

function bfBindWebglContextEvents(canvas) {
  if (_bfWebglBound || !canvas || typeof canvas.addEventListener !== 'function') return;
  _bfWebglBound = true;
  canvas.addEventListener('webglcontextlost', e => {
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    _bfWebglLost = true;
    _bfWebglCtx = null;
    console.warn('[BassForge WebGL] Contexto perdido; renderização em Canvas 2D ativada até a restauração.');
    if (typeof renderActiveWoodlockCanvas === 'function') renderActiveWoodlockCanvas();
  });
  canvas.addEventListener('webglcontextrestored', () => {
    _bfWebglLost = false;
    _bfWebglFailed = false;
    _bfWebglCtx = null;
    if (typeof renderActiveWoodlockCanvas === 'function') renderActiveWoodlockCanvas();
  });
}

function bfRenderWoodlockWebGL(pack, geom, setup, opts) {
  if (typeof document === 'undefined' || !setup || !setup.ctx) return false;
  if (_bfWebglLost || _bfWebglFailed) return false;
  if (!_bfWebglCanvas) {
    _bfWebglCanvas = document.createElement('canvas');
  }
  if (!_bfWebglCtx && _bfWebglCanvas && typeof _bfWebglCanvas.getContext === 'function') {
    const gl = _bfWebglCanvas.getContext('webgl', { antialias: true, alpha: false, preserveDrawingBuffer: true }) ||
      _bfWebglCanvas.getContext('experimental-webgl', { antialias: true, alpha: false, preserveDrawingBuffer: true });
    if (!gl || typeof gl.createShader !== 'function' || typeof gl.createProgram !== 'function') {
      _bfWebglFailed = true;
      return false;
    }
    bfBindWebglContextEvents(_bfWebglCanvas);
    _bfWebglCtx = bfInitWebglPipeline(gl);
    if (!_bfWebglCtx) {
      _bfWebglFailed = true;
      console.warn('[BassForge WebGL] Pipeline indisponível; usando fallback Canvas 2D.');
      return false;
    }
  }
  const st = _bfWebglCtx;
  if (!st || !st.gl) return false;
  const gl = st.gl;
  if (gl.isContextLost && gl.isContextLost()) return false;

  const dpr = Math.max(1, Number(opts && opts.dpr) || 1);
  const pw = Math.max(2, Math.round(setup.w * dpr));
  const ph = Math.max(2, Math.round(setup.h * dpr));
  if (_bfWebglCanvas.width !== pw || _bfWebglCanvas.height !== ph) {
    _bfWebglCanvas.width = pw;
    _bfWebglCanvas.height = ph;
  }

  const mesh = bfBuildWebglMeshData(pack, geom, opts ? opts.er : 0);
  if (!mesh || !mesh.triPos.length) return false;

  const { F, E, D, maxD, exp } = mesh.bounds;
  const yaw = Number.isFinite(opts && opts.yaw) ? opts.yaw : -0.58;
  const pitch = Number.isFinite(opts && opts.pitch) ? opts.pitch : 0.40;
  const zoom = Math.max(0.35, Number(opts && opts.zoom) || 1.0);
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);

  const fovRad = (34 * Math.PI) / 180;
  const tanHalf = Math.tan(fovRad * 0.5);
  const minDim = Math.min(setup.w, setup.h);
  const scaleY = (1.0 / tanHalf) * (minDim / setup.h);
  const scaleX = scaleY * (setup.h / setup.w);
  const camDist = (maxD + 1.8 * exp) / (2.0 * tanHalf * 0.62 * zoom);
  const near = Math.max(10, camDist * 0.12);
  const far = camDist + maxD * 4 + exp * 4;
  const aZ = (far + near) / (near - far);
  const bZ = (2 * far * near) / (near - far);
  const yBias = 0.06;

  // Matriz coluna-maior = P * T(0,0,-camDist) * R_x(pitch) * R_y(yaw)
  const r00 = cy, r01 = 0, r02 = -sy;
  const r10 = -sp * sy, r11 = cp, r12 = -sp * cy;
  const r20 = cp * sy, r21 = sp, r22 = cp * cy;
  const mvp = new Float32Array([
    scaleX * r00, scaleY * r10 - yBias * (-r20), aZ * r20, -r20,
    scaleX * r01, scaleY * r11 - yBias * (-r21), aZ * r21, -r21,
    scaleX * r02, scaleY * r12 - yBias * (-r22), aZ * r22, -r22,
    0, yBias * camDist, aZ * (-camDist) + bZ, camDist
  ]);

  gl.viewport(0, 0, pw, ph);
  gl.clearColor(0.024, 0.035, 0.067, 1.0);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.useProgram(st.prog);

  gl.uniformMatrix4fv(st.uMVP, false, mvp);
  gl.uniform3f(st.uCenter, F * 0.5, E * 0.5, D * 0.5);
  gl.uniform1f(st.uMat, wl3dMaterial === 'naval' ? 1.0 : (wl3dMaterial === 'pu' ? 2.0 : 0.0));
  gl.uniform1f(st.uShadowRadius, maxD * 0.65 + exp * 0.4);
  gl.uniform3f(st.uCamDir, r20, r21, r22);

  const bindAttr = (buf, loc, data, size) => {
    if (loc < 0) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
  };

  // Pass 1: Sombra de contato no chão (últimos 6 vértices, alpha-blended) + Sólidos com Z-buffer
  const totalVerts = mesh.triPos.length / 3;
  const solidVerts = Math.max(0, totalVerts - 6);

  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  bindAttr(st.bufPos, st.aPos, mesh.triPos, 3);
  bindAttr(st.bufNorm, st.aNorm, mesh.triNorm, 3);
  bindAttr(st.bufCol, st.aCol, mesh.triCol, 3);
  bindAttr(st.bufMeta, st.aMeta, mesh.triMeta, 3);

  gl.uniform1f(st.uIsLine, 0.0);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.depthMask(false);
  if (totalVerts >= 6) gl.drawArrays(gl.TRIANGLES, solidVerts, 6);
  gl.depthMask(true);
  gl.disable(gl.BLEND);

  gl.enable(gl.POLYGON_OFFSET_FILL);
  gl.polygonOffset(1.0, 1.0);
  if (solidVerts > 0) gl.drawArrays(gl.TRIANGLES, 0, solidVerts);
  gl.disable(gl.POLYGON_OFFSET_FILL);

  // Pass 2: Arestas CAD nítidas (GL_LINES)
  if (mesh.linePos.length > 0) {
    gl.uniform1f(st.uIsLine, 1.0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    if (st.aNorm >= 0) gl.disableVertexAttribArray(st.aNorm);
    if (st.aMeta >= 0) gl.disableVertexAttribArray(st.aMeta);
    bindAttr(st.bufLinePos, st.aPos, mesh.linePos, 3);
    bindAttr(st.bufLineCol, st.aCol, mesh.lineCol, 3);
    gl.drawArrays(gl.LINES, 0, mesh.linePos.length / 3);
    gl.disable(gl.BLEND);
  }

  setup.ctx.drawImage(_bfWebglCanvas, 0, 0, setup.w, setup.h);
  return true;
}
