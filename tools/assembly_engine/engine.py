# -*- coding: utf-8 -*-
"""
BassForge Assembly Engine v1.0 — FreeCAD 1.1 / OpenCASCADE B-Rep Core
Single geometric engine: builds real solids, executes proofs P-01..P-05,
and blocks assembly instructions / exploded export if any proof fails.

Coordinate mapping:
  PGS (input):      X = width, Y = height, Z = depth
  FreeCAD (B-Rep):  X_fc = X_pgs, Y_fc = Z_pgs, Z_fc = Y_pgs (standing at Z_fc = 0)
"""
import json
import os
from datetime import datetime, timezone

import FreeCAD
import Part

DIM_TOL_MM = 0.05
ENV_TOL_MM = 0.05
COLLISION_TOL_MM3 = 0.1
CONTACT_TOL_MM = 0.05
INSERTION_ALPHAS = (1.0, 0.75, 0.5, 0.25, 0.05)
MDF_DENSITY_KG_M3 = 750.0


def pgs_to_fc_vec(px, py, pz):
    return FreeCAD.Vector(float(px), float(pz), float(py))


def pgs_to_fc_size(sx, sy, sz):
    return (float(sx), float(sz), float(sy))


def make_box_pgs(origin_pgs, size_pgs):
    ox, oy, oz = origin_pgs
    sx, sy, sz = size_pgs
    if sx <= 0.05 or sy <= 0.05 or sz <= 0.05:
        raise ValueError(f"Invalid box dimensions (PGS): {size_pgs}")
    dx_fc, dy_fc, dz_fc = pgs_to_fc_size(sx, sy, sz)
    return Part.makeBox(dx_fc, dy_fc, dz_fc, pgs_to_fc_vec(ox, oy, oz))


def make_prism_yz_pgs(x0, dx, yz_points):
    """
    Extrude a closed polygon defined in PGS (y, z) coordinates along +X by dx,
    starting at X = x0. Mapping: PGS (x, y, z) -> FreeCAD (x, z, y).
    """
    if dx <= 0.05 or len(yz_points) < 3:
        raise ValueError(f"Invalid prism_yz_pgs args: dx={dx}, points={len(yz_points)}")
    pts = [pgs_to_fc_vec(x0, py, pz) for (py, pz) in yz_points]
    pts.append(pts[0])
    face = Part.Face(Part.makePolygon(pts))
    return face.extrude(FreeCAD.Vector(float(dx), 0.0, 0.0))


def make_prism_xy_pgs(z0, dz, xy_points, cutouts=None):
    """
    Extrude a closed polygon defined in PGS (x, y) coordinates along +Z by dz,
    starting at Z_pgs = z0 (Y_fc = z0), optionally cutting circular holes.
    """
    if dz <= 0.05 or len(xy_points) < 3:
        raise ValueError(f"Invalid prism_xy_pgs args: dz={dz}, points={len(xy_points)}")
    pts = [pgs_to_fc_vec(px, py, z0) for (px, py) in xy_points]
    pts.append(pts[0])
    shape = Part.Face(Part.makePolygon(pts)).extrude(FreeCAD.Vector(0.0, float(dz), 0.0))
    for cut in (cutouts or []):
        r = float(cut["d"]) / 2.0
        if r <= 0.5:
            raise ValueError(f"Invalid cutout diameter: {cut['d']}")
        cyl = Part.makeCylinder(
            r,
            float(dz) + 2.0,
            pgs_to_fc_vec(cut["cx"], cut["cy"], z0 - 1.0),
            FreeCAD.Vector(0.0, 1.0, 0.0),
        )
        shape = shape.cut(cyl)
    return shape


def make_hollow_tube_pgs(cx, cy, z_front_face, outer_d, wall_t, length, flange_d=None, flange_t=4.0, bore_clearance=0.5):
    """
    Hollow cylindrical port tube extending inward (-Z_pgs) from z_front_face,
    with optional front flange collar seated flush on z_front_face (+Z_pgs).
    """
    r_out = max(2.0, float(outer_d) / 2.0 - float(bore_clearance))
    r_in = max(1.0, r_out - float(wall_t))
    tube_len = float(length)
    outer = Part.makeCylinder(
        r_out,
        tube_len,
        pgs_to_fc_vec(cx, cy, float(z_front_face) - tube_len),
        FreeCAD.Vector(0.0, 1.0, 0.0),
    )
    inner = Part.makeCylinder(
        r_in,
        tube_len + float(flange_t) + 2.0,
        pgs_to_fc_vec(cx, cy, float(z_front_face) - tube_len - 1.0),
        FreeCAD.Vector(0.0, 1.0, 0.0),
    )
    if flange_d and float(flange_d) > float(outer_d):
        r_fl = float(flange_d) / 2.0
        flange = Part.makeCylinder(
            r_fl,
            float(flange_t),
            pgs_to_fc_vec(cx, cy, float(z_front_face)),
            FreeCAD.Vector(0.0, 1.0, 0.0),
        )
        return outer.fuse(flange).cut(inner).removeSplitter()
    return outer.cut(inner).removeSplitter()


def make_baffle_with_cutouts_pgs(origin_pgs, size_pgs, cutouts):
    panel = make_box_pgs(origin_pgs, size_pgs)
    oz = origin_pgs[2]
    sz = size_pgs[2]
    result = panel
    for cut in cutouts:
        radius = float(cut["d"]) / 2.0
        if radius <= 0.5:
            raise ValueError(f"Invalid cutout diameter: {cut['d']}")
        cyl = Part.makeCylinder(
            radius,
            float(sz) + 2.0,
            pgs_to_fc_vec(cut["cx"], cut["cy"], oz - 1.0),
            FreeCAD.Vector(0.0, 1.0, 0.0),
        )
        result = result.cut(cyl)
    return result


def make_baffle_with_cutout_pgs(origin_pgs, size_pgs, cutout_cx, cutout_cy, cutout_d):
    return make_baffle_with_cutouts_pgs(
        origin_pgs,
        size_pgs,
        [{"cx": cutout_cx, "cy": cutout_cy, "d": cutout_d}],
    )


def make_driver_envelope_pgs(
    cx,
    cy,
    z_front_face,
    outer_d,
    cutout_d,
    depth,
    flange_thick=12.0,
    basket_clearance=0.5,
    mounting="normal",
):
    """
    Physical envelope of a front-mounted subwoofer:
      - mounting == "normal":
          Outer flange sits on [z_front_face, z_front_face + flange_thick]
          Internal cone/basket/magnet extends into [z_front_face - depth, z_front_face]
      - mounting == "inverted":
          Outer flange sits on [z_front_face, z_front_face + flange_thick]
          Basket/magnet extends outward into [z_front_face + flange_thick, z_front_face + depth]
    """
    r_outer = float(outer_d) / 2.0
    r_inner = max(1.0, float(cutout_d) / 2.0 - float(basket_clearance))
    if r_outer <= r_inner:
        raise ValueError(f"driver outer_d ({outer_d}) must exceed cutout_d ({cutout_d})")
    ft = float(flange_thick)
    dp = float(depth)
    if mounting == "inverted":
        ext_len = max(1.0, dp - ft)
        flange = Part.makeCylinder(
            r_outer,
            ft,
            pgs_to_fc_vec(cx, cy, z_front_face),
            FreeCAD.Vector(0.0, 1.0, 0.0),
        )
        magnet = Part.makeCylinder(
            r_inner,
            ext_len,
            pgs_to_fc_vec(cx, cy, z_front_face + ft),
            FreeCAD.Vector(0.0, 1.0, 0.0),
        )
        return flange.fuse(magnet).removeSplitter()

    flange = Part.makeCylinder(
        r_outer,
        ft,
        pgs_to_fc_vec(cx, cy, z_front_face),
        FreeCAD.Vector(0.0, 1.0, 0.0),
    )
    internal = Part.makeCylinder(
        r_inner,
        dp,
        pgs_to_fc_vec(cx, cy, z_front_face - dp),
        FreeCAD.Vector(0.0, 1.0, 0.0),
    )
    return flange.fuse(internal).removeSplitter()


def _bb_to_pgs_size(bb):
    return [round(float(bb.XLength), 4), round(float(bb.ZLength), 4), round(float(bb.YLength), 4)]


def _bb_intersects_tol(bb1, bb2, tol=0.05):
    return not (
        bb1.XMax + tol < bb2.XMin
        or bb2.XMax + tol < bb1.XMin
        or bb1.YMax + tol < bb2.YMin
        or bb2.YMax + tol < bb1.YMin
        or bb1.ZMax + tol < bb2.ZMin
        or bb2.ZMax + tol < bb1.ZMin
    )


def _planar_face_contact_area(s1, s2, tol=CONTACT_TOL_MM):
    """Returns total coplanar contact area (mm²) between planar faces of s1 and s2."""
    total_area = 0.0
    planar1 = []
    for f in s1.Faces:
        if isinstance(f.Surface, Part.Plane):
            planar1.append(f)
    planar2 = []
    for f in s2.Faces:
        if isinstance(f.Surface, Part.Plane):
            planar2.append(f)

    for f1 in planar1:
        n1 = f1.Surface.Axis
        p1 = f1.Surface.Position
        bb1 = f1.BoundBox
        for f2 in planar2:
            if not _bb_intersects_tol(bb1, f2.BoundBox, tol):
                continue
            n2 = f2.Surface.Axis
            if abs(n1.dot(n2)) < 0.999:
                continue
            dist = abs((f2.Surface.Position - p1).dot(n1))
            if dist > tol:
                continue
            # Compute overlap area via 2D/3D face common or bbox fallback for exact rectangles
            try:
                common = f1.common(f2)
                area = float(getattr(common, "Area", 0.0))
                if area <= 0.0 and hasattr(common, "Faces"):
                    area = sum(float(cf.Area) for cf in common.Faces)
                if area > 1e-3:
                    total_area += area
                    continue
            except Exception:
                pass
            # Fallback for exact coplanar axis-aligned planar overlap when OCC returns empty
            dx = max(0.0, min(bb1.XMax, f2.BoundBox.XMax) - max(bb1.XMin, f2.BoundBox.XMin))
            dy = max(0.0, min(bb1.YMax, f2.BoundBox.YMax) - max(bb1.YMin, f2.BoundBox.YMin))
            dz = max(0.0, min(bb1.ZMax, f2.BoundBox.ZMax) - max(bb1.ZMin, f2.BoundBox.ZMin))
            if abs(n1.x) > 0.999:
                total_area += dy * dz
            elif abs(n1.y) > 0.999:
                total_area += dx * dz
            elif abs(n1.z) > 0.999:
                total_area += dx * dy
    return round(total_area, 2)


def _pair_collision_mm3(s1, s2):
    if not _bb_intersects_tol(s1.BoundBox, s2.BoundBox, 0.01):
        return 0.0
    try:
        inter = s1.common(s2)
        return float(inter.Volume)
    except Exception:
        return -1.0


def _build_shape(item):
    stype = item["shape_type"]
    if stype == "box":
        return make_box_pgs(item["origin_pgs"], item["size_pgs"])
    if stype == "prism_yz":
        return make_prism_yz_pgs(item["x0"], item["dx"], item["yz_points"])
    if stype == "prism_xy":
        return make_prism_xy_pgs(item["z0"], item["dz"], item["xy_points"], item.get("cutouts"))
    if stype == "bp_div_x":
        panel = make_box_pgs([item["x0"], item["y0"], item["z0"]], [item["dx"], item["dy"], item["dz"]])
        cyl = Part.makeCylinder(
            float(item["cutout_d"]) / 2.0,
            float(item["dx"]) + 2.0,
            pgs_to_fc_vec(item["x0"] - 1.0, item["cutout_y"], item["cutout_z"]),
            FreeCAD.Vector(1.0, 0.0, 0.0),
        )
        return panel.cut(cyl)
    if stype == "bp_div_x_trap":
        panel = make_prism_yz_pgs(item["x0"], item["dx"], item["yz_points"])
        cyl = Part.makeCylinder(
            float(item["cutout_d"]) / 2.0,
            float(item["dx"]) + 2.0,
            pgs_to_fc_vec(item["x0"] - 1.0, item["cutout_y"], item["cutout_z"]),
            FreeCAD.Vector(1.0, 0.0, 0.0),
        )
        return panel.cut(cyl)
    if stype == "hollow_tube":
        tg = item["tube_geom"]
        return make_hollow_tube_pgs(
            tg["cx"],
            tg["cy"],
            tg["z_front_face"],
            tg["outer_d"],
            tg["wall_t"],
            tg["length"],
            tg.get("flange_d"),
            tg.get("flange_t", 4.0),
            tg.get("bore_clearance", 0.5),
        )
    if stype == "baffle_circle_cut":
        return make_baffle_with_cutout_pgs(
            item["origin_pgs"],
            item["size_pgs"],
            item["cutout"]["cx"],
            item["cutout"]["cy"],
            item["cutout"]["d"],
        )
    if stype == "baffle_multi_circle_cut":
        return make_baffle_with_cutouts_pgs(
            item["origin_pgs"],
            item["size_pgs"],
            item["cutouts"],
        )
    if stype == "driver_envelope":
        drv = item["driver_geom"]
        return make_driver_envelope_pgs(
            drv["cx"],
            drv["cy"],
            drv["z_front_face"],
            drv["outer_d"],
            drv["cutout_d"],
            drv["depth"],
            drv.get("flange_thick", 12.0),
            drv.get("basket_clearance", 0.5),
            drv.get("mounting", "normal"),
        )
    raise ValueError(f"Unsupported shape_type: {stype}")


def run_assembly_spec(spec, out_cad_dir, report_json_path, explode_ratio=0.45):
    dims = spec["dimensions"]
    A = float(dims["A"])
    B = float(dims["B"])
    C = float(dims["C"])
    t = float(dims["t"])
    F = A + 2.0 * t
    E = B + 2.0 * t
    D_ext = C + 2.0 * t

    parts = []
    for item in spec["parts"]:
        shape = _build_shape(item)
        parts.append((item, shape))

    # --- P-01: Dimensional fidelity vs cutting mold + free internal volume ---
    p01_checks = []
    p01_ok = True
    for item, shape in parts:
        bb_size = _bb_to_pgs_size(shape.BoundBox)
        exp_size = [float(v) for v in item["expected_size_pgs"]]
        diffs = [round(abs(bb_size[k] - exp_size[k]), 4) for k in range(3)]
        ok = max(diffs) <= DIM_TOL_MM and shape.isValid() and shape.Volume > 0.0
        if not ok:
            p01_ok = False
        p01_checks.append(
            {
                "id": item["id"],
                "expected_size_pgs": exp_size,
                "actual_bbox_pgs": bb_size,
                "max_diff_mm": max(diffs),
                "volume_cm3": round(float(shape.Volume) / 1000.0, 2),
                "valid_solid": bool(shape.isValid()),
                "pass": ok,
            }
        )

    # Verify free internal cavity does not collide with MDF shell
    cav_spec = spec.get("cavity")
    if cav_spec and cav_spec.get("skip"):
        cavity_expected_l = 0.0
        cavity_actual_l = 0.0
        cavity_mdf_overlap = 0.0
        cavity_ok = True
    else:
        if cav_spec and cav_spec.get("shape_type") == "prism_yz":
            cavity = make_prism_yz_pgs(cav_spec["x0"], cav_spec["dx"], cav_spec["yz_points"])
            cavity_expected_l = float(cav_spec["expected_l"])
            ignore_cav = set(cav_spec.get("ignore_parts", []))
        else:
            cavity = make_box_pgs([t, t, t], [A, B, C])
            cavity_expected_l = round((A * B * C) / 1e6, 4)
            ignore_cav = set((cav_spec or {}).get("ignore_parts", []))
            if any(it["id"] == "P_CENTER_DIV" for it, _ in parts):
                ignore_cav.add("P_CENTER_DIV")
        cavity_actual_l = round(float(cavity.Volume) / 1e6, 4)
        ignore_kinds = set((cav_spec or {}).get("ignore_kinds", ["port", "driver"]))
        cavity_mdf_overlap = 0.0
        for item, shape in parts:
            if item["kind"] == "mdf" and item["kind"] not in ignore_kinds and item["id"] not in ignore_cav:
                ov = _pair_collision_mm3(cavity, shape)
                if ov > 0:
                    cavity_mdf_overlap += ov
        cavity_ok = cavity_mdf_overlap <= COLLISION_TOL_MM3 and abs(cavity_actual_l - cavity_expected_l) <= 0.01
    if not cavity_ok:
        p01_ok = False

    # --- P-02: Zero boolean collision across all steps 1..N ---
    steps_sorted = sorted({int(it["step"]) for it, _ in parts})
    p02_collisions = []
    p02_steps = []
    for st in steps_sorted:
        active = [(it, sh) for it, sh in parts if int(it["step"]) <= st]
        step_cols = []
        for i in range(len(active)):
            it1, s1 = active[i]
            for j in range(i + 1, len(active)):
                it2, s2 = active[j]
                vol = _pair_collision_mm3(s1, s2)
                if vol < 0.0 or vol > COLLISION_TOL_MM3:
                    col = {
                        "step": st,
                        "partA": it1["id"],
                        "partB": it2["id"],
                        "overlap_mm3": round(vol, 4),
                    }
                    step_cols.append(col)
                    p02_collisions.append(col)
        p02_steps.append({"step": st, "parts_count": len(active), "collisions": len(step_cols)})
    p02_ok = len(p02_collisions) == 0

    # --- P-03: Real planar glue/seating contact area for every dependency ---
    shape_by_id = {it["id"]: sh for it, sh in parts}
    p03_contacts = []
    p03_ok = True
    for item, shape in parts:
        for dep_id in item.get("depends_on", []):
            dep_shape = shape_by_id[dep_id]
            area_mm2 = _planar_face_contact_area(shape, dep_shape, CONTACT_TOL_MM)
            ok = area_mm2 > 0.0
            if not ok:
                p03_ok = False
            p03_contacts.append(
                {
                    "step": int(item["step"]),
                    "part": item["id"],
                    "depends_on": dep_id,
                    "contact_area_mm2": area_mm2,
                    "pass": ok,
                }
            )

    # --- P-04: Collision-free insertion path along explode_vec ---
    p04_paths = []
    p04_ok = True
    for item, shape in parts:
        st = int(item["step"])
        prev = [(it, sh) for it, sh in parts if int(it["step"]) < st]
        ex, ey, ez = [float(v) for v in item["explode_vec"]]
        dist = float(item["explode_dist"])
        blocked = []
        for alpha in INSERTION_ALPHAS:
            moved = shape.copy()
            moved.translate(pgs_to_fc_vec(ex * dist * alpha, ey * dist * alpha, ez * dist * alpha))
            for pit, psh in prev:
                vol = _pair_collision_mm3(moved, psh)
                if vol < 0.0 or vol > COLLISION_TOL_MM3:
                    blocked.append(
                        {
                            "alpha": alpha,
                            "blocked_by": pit["id"],
                            "overlap_mm3": round(vol, 4),
                        }
                    )
        ok = len(blocked) == 0
        if not ok:
            p04_ok = False
        p04_paths.append(
            {
                "step": st,
                "part": item["id"],
                "explode_vec": [ex, ey, ez],
                "explode_dist": dist,
                "alphas_tested": list(INSERTION_ALPHAS),
                "blocked": blocked,
                "pass": ok,
            }
        )

    # --- P-05: Exact external MDF envelope ---
    mdf_shapes = [sh for it, sh in parts if it["kind"] == "mdf"]
    x_min = min(sh.BoundBox.XMin for sh in mdf_shapes)
    x_max = max(sh.BoundBox.XMax for sh in mdf_shapes)
    y_min = min(sh.BoundBox.ZMin for sh in mdf_shapes)  # PGS Y = FC Z
    y_max = max(sh.BoundBox.ZMax for sh in mdf_shapes)
    z_min = min(sh.BoundBox.YMin for sh in mdf_shapes)  # PGS Z = FC Y
    z_max = max(sh.BoundBox.YMax for sh in mdf_shapes)
    actual_env = [round(x_max - x_min, 4), round(y_max - y_min, 4), round(z_max - z_min, 4)]
    exp_override = spec.get("expected_envelope_pgs")
    if exp_override:
        expected_env = [round(float(v), 4) for v in exp_override]
    else:
        expected_env = [round(F, 4), round(E, 4), round(D_ext, 4)]
    env_diffs = [
        abs(x_min - 0.0),
        abs(x_max - expected_env[0]),
        abs(y_min - 0.0),
        abs(y_max - expected_env[1]),
        abs(z_min - 0.0),
        abs(z_max - expected_env[2]),
    ]
    p05_ok = max(env_diffs) <= ENV_TOL_MM

    all_passed = bool(p01_ok and p02_ok and p03_ok and p04_ok and p05_ok)

    # Build assembly guide ONLY if all proofs pass
    assembly_guide = []
    if all_passed:
        for st in steps_sorted:
            st_items = [it for it, _ in parts if int(it["step"]) == st]
            assembly_guide.append(
                {
                    "step": st,
                    "parts": [it["id"] for it in st_items],
                    "labels": [it["label"] for it in st_items],
                    "depends_on": sorted({d for it in st_items for d in it.get("depends_on", [])}),
                    "reference_image": st_items[0].get("reference_image"),
                    "instruction": st_items[0].get("instruction"),
                }
            )

    mdf_vol_m3 = sum(sh.Volume for it, sh in parts if it["kind"] == "mdf") / 1e9
    mdf_weight_kg = round(mdf_vol_m3 * MDF_DENSITY_KG_M3, 2)

    # Export FCStd (assembled + exploded) and STEP
    os.makedirs(out_cad_dir, exist_ok=True)
    tid = spec["template_id"]
    fcstd_assembled = os.path.join(out_cad_dir, f"{tid}_assembled.FCStd")
    fcstd_exploded = os.path.join(out_cad_dir, f"{tid}_exploded.FCStd")
    step_assembled = os.path.join(out_cad_dir, f"{tid}_assembled.step")

    doc = FreeCAD.newDocument(f"{tid}_assembled")
    grp_mdf = doc.addObject("App::DocumentObjectGroup", "01_Estrutura_MDF")
    grp_drv = doc.addObject("App::DocumentObjectGroup", "02_Subwoofer_Envelope")
    export_objs = []
    for item, shape in parts:
        obj = doc.addObject("Part::Feature", item["id"])
        obj.Label = item["label"]
        obj.Shape = shape
        if item["kind"] == "mdf":
            grp_mdf.addObject(obj)
        else:
            grp_drv.addObject(obj)
        export_objs.append(obj)
    doc.recompute()
    doc.saveAs(fcstd_assembled)
    Part.export(export_objs, step_assembled)
    FreeCAD.closeDocument(doc.Name)

    exported_exploded = None
    if all_passed:
        doc_ex = FreeCAD.newDocument(f"{tid}_exploded")
        for item, shape in parts:
            ex, ey, ez = [float(v) for v in item["explode_vec"]]
            dist = float(item["explode_dist"]) * float(explode_ratio)
            sh_ex = shape.copy()
            sh_ex.translate(pgs_to_fc_vec(ex * dist, ey * dist, ez * dist))
            obj = doc_ex.addObject("Part::Feature", item["id"])
            obj.Label = item["label"]
            obj.Shape = sh_ex
        doc_ex.recompute()
        doc_ex.saveAs(fcstd_exploded)
        FreeCAD.closeDocument(doc_ex.Name)
        exported_exploded = fcstd_exploded

    report = {
        "schema": "bassforge-assembly-proof/v1",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "freecad_version": ".".join(FreeCAD.Version()[:3]),
        "template_id": tid,
        "reference_dir": spec["reference_dir"],
        "status": "PROVEN" if all_passed else "BLOCKED",
        "all_proofs_passed": all_passed,
        "dimensions_pgs_mm": {
            "A": A,
            "B": B,
            "C": C,
            "t": t,
            "F": F,
            "E": E,
            "D_ext": D_ext,
        },
        "mdf_weight_kg": mdf_weight_kg,
        "proofs": {
            "P-01": {
                "name": "Fidelidade ao molde e volume interno livre",
                "pass": p01_ok,
                "tolerance_mm": DIM_TOL_MM,
                "cavity_expected_l": cavity_expected_l,
                "cavity_mdf_overlap_mm3": round(cavity_mdf_overlap, 4),
                "parts": p01_checks,
            },
            "P-02": {
                "name": "Zero colisão booleana em todos os passos",
                "pass": p02_ok,
                "tolerance_mm3": COLLISION_TOL_MM3,
                "steps": p02_steps,
                "collisions": p02_collisions,
            },
            "P-03": {
                "name": "Contato real de colagem entre dependências",
                "pass": p03_ok,
                "tolerance_mm": CONTACT_TOL_MM,
                "contacts": p03_contacts,
            },
            "P-04": {
                "name": "Caminho de inserção livre ao longo de explode_vec",
                "pass": p04_ok,
                "alphas_tested": list(INSERTION_ALPHAS),
                "paths": p04_paths,
            },
            "P-05": {
                "name": "Envelope externo exato da caixa MDF",
                "pass": p05_ok,
                "tolerance_mm": ENV_TOL_MM,
                "expected_pgs_mm": expected_env,
                "actual_pgs_mm": actual_env,
                "max_edge_error_mm": round(max(env_diffs), 4),
            },
        },
        "assembly_guide": assembly_guide,
        "artifacts": {
            "fcstd_assembled": fcstd_assembled,
            "fcstd_exploded": exported_exploded,
            "step_assembled": step_assembled,
        },
    }

    os.makedirs(os.path.dirname(report_json_path), exist_ok=True)
    with open(report_json_path, "w", encoding="utf-8") as fh:
        json.dump(report, fh, indent=2, ensure_ascii=False)

    return report
