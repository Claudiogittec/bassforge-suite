# -*- coding: utf-8 -*-
"""
Unified factory for all 10 variants of:
  - 06_BAFFLE_PLANAR_HORN_QUADRADO (4: rect/trap x 1sub/2sub)
  - 07_BAFFLE_PLANAR_HORN_TRIANGULO (4: rect/trap x 1sub/2sub)
  - 08_BAFFLE_INFINITO_FREE_AIR     (2: 1sub/2sub)

Exact mold reproduction from C:\\Users\\Dinalli\\Desktop\\BassForge\\IMAGENS\\06_*..08_*
"""
import math


def _shell_planar(shape_mode, A, B, CG, DG, t, has_center_div=False):
    F, E = A + 2.0 * t, B + 2.0 * t
    a_cam = (A - t) / 2.0 if has_center_div else A
    parts = []
    if shape_mode == "rect":
        z_mouth = t + CG
        D_ext = z_mouth
        parts.append({"step": 1, "id": "P_BASE", "label": "Base Planar (F × CG)", "kind": "mdf", "shape_type": "box", "origin_pgs": [0, 0, t], "size_pgs": [F, t, CG], "expected_size_pgs": [F, t, CG], "explode_vec": [0, -1, 0], "explode_dist": 180, "depends_on": [], "reference_image": "2.png", "instruction": "Posicione a BASE."})
        parts.append({"step": 2, "id": "P_REAR", "label": "Traseira (F × E)", "kind": "mdf", "shape_type": "box", "origin_pgs": [0, 0, 0], "size_pgs": [F, E, t], "expected_size_pgs": [F, E, t], "explode_vec": [0, 0, -1], "explode_dist": 200, "depends_on": ["P_BASE"], "reference_image": "2.png", "instruction": "Fixe a TRASEIRA."})
        parts.append({"step": 3, "id": "P_SIDE_L", "label": "Lateral Esq (B × CG)", "kind": "mdf", "shape_type": "box", "origin_pgs": [0, t, t], "size_pgs": [t, B, CG], "expected_size_pgs": [t, B, CG], "explode_vec": [-1, 0, 0], "explode_dist": 200, "depends_on": ["P_BASE", "P_REAR"], "reference_image": "2.png", "instruction": "Fixe a lateral esquerda."})
        parts.append({"step": 3, "id": "P_SIDE_R", "label": "Lateral Dir (B × CG)", "kind": "mdf", "shape_type": "box", "origin_pgs": [t + A, t, t], "size_pgs": [t, B, CG], "expected_size_pgs": [t, B, CG], "explode_vec": [1, 0, 0], "explode_dist": 200, "depends_on": ["P_BASE", "P_REAR"], "reference_image": "2.png", "instruction": "Fixe a lateral direita."})
        top_deps = ["P_REAR", "P_SIDE_L", "P_SIDE_R"]
        if has_center_div:
            parts.append({"step": 3, "id": "P_CENTER_DIV", "label": "Divisória Central", "kind": "mdf", "shape_type": "box", "origin_pgs": [t + a_cam, t, t], "size_pgs": [t, B, CG], "expected_size_pgs": [t, B, CG], "explode_vec": [0, 0, 1], "explode_dist": 180, "depends_on": ["P_BASE", "P_REAR"], "reference_image": "2.png", "instruction": "Fixe a divisória central."})
            top_deps.append("P_CENTER_DIV")
        parts.append({"step": 4, "id": "P_TOP", "label": "Tampo Planar (F × CG)", "kind": "mdf", "shape_type": "box", "origin_pgs": [0, t + B, t], "size_pgs": [F, t, CG], "expected_size_pgs": [F, t, CG], "explode_vec": [0, 1, 0], "explode_dist": 180, "depends_on": top_deps, "reference_image": "2.png", "instruction": "Feche o topo."})
        cav = {"shape_type": "box", "expected_l": round((A * B * CG) / 1e6, 4), "ignore_parts": []}
        return parts, z_mouth, D_ext, cav, [F, E, D_ext]

    tan_t = (DG - CG) / B
    hyp = math.hypot(B, DG - CG)
    cos_t = B / hyp
    sin_t = (DG - CG) / hyp
    z_in_0 = t / cos_t
    H = DG + t * tan_t
    z_mouth = z_in_0 + H
    D_ext = z_mouth
    z_in = lambda y: z_in_0 + y * tan_t
    z_out = lambda y: z_in(y) - t / cos_t
    base_yz = [(0.0, z_in(0.0)), (0.0, z_mouth), (t, z_mouth), (t, z_in(t))]
    rear_yz = [(0.0, 0.0), (0.0, z_in(0.0)), (E, z_in(E)), (E, z_out(E))]
    side_yz = [(t, z_in(t)), (t, z_mouth), (t + B, z_mouth), (t + B, z_in(t + B))]
    top_yz = [(t + B, z_in(t + B)), (t + B, z_mouth), (E, z_mouth), (E, z_in(E))]
    parts.append({"step": 1, "id": "P_BASE", "label": "Base Planar Trapézio", "kind": "mdf", "shape_type": "prism_yz", "x0": 0.0, "dx": F, "yz_points": base_yz, "expected_size_pgs": [F, t, round(z_mouth - z_in(0.0), 4)], "explode_vec": [0, -1, 0], "explode_dist": 180, "depends_on": [], "reference_image": "2.png", "instruction": "Posicione a BASE trapezoidal."})
    parts.append({"step": 2, "id": "P_REAR", "label": "Traseira Inclinada", "kind": "mdf", "shape_type": "prism_yz", "x0": 0.0, "dx": F, "yz_points": rear_yz, "expected_size_pgs": [F, E, round(z_in(E), 4)], "explode_vec": [0, 0, -1], "explode_dist": 200, "depends_on": ["P_BASE"], "reference_image": "2.png", "instruction": "Fixe a TRASEIRA inclinada."})
    parts.append({"step": 3, "id": "P_SIDE_L", "label": "Lateral Esq Trapézio", "kind": "mdf", "shape_type": "prism_yz", "x0": 0.0, "dx": t, "yz_points": side_yz, "expected_size_pgs": [t, B, round(z_mouth - z_in(t), 4)], "explode_vec": [-1, 0, 0], "explode_dist": 200, "depends_on": ["P_BASE", "P_REAR"], "reference_image": "2.png", "instruction": "Fixe a lateral esquerda."})
    parts.append({"step": 3, "id": "P_SIDE_R", "label": "Lateral Dir Trapézio", "kind": "mdf", "shape_type": "prism_yz", "x0": t + A, "dx": t, "yz_points": side_yz, "expected_size_pgs": [t, B, round(z_mouth - z_in(t), 4)], "explode_vec": [1, 0, 0], "explode_dist": 200, "depends_on": ["P_BASE", "P_REAR"], "reference_image": "2.png", "instruction": "Fixe a lateral direita."})
    top_deps = ["P_REAR", "P_SIDE_L", "P_SIDE_R"]
    if has_center_div:
        parts.append({"step": 3, "id": "P_CENTER_DIV", "label": "Divisória Central Trapézio", "kind": "mdf", "shape_type": "prism_yz", "x0": t + a_cam, "dx": t, "yz_points": side_yz, "expected_size_pgs": [t, B, round(z_mouth - z_in(t), 4)], "explode_vec": [0, 0, 1], "explode_dist": 180, "depends_on": ["P_BASE", "P_REAR"], "reference_image": "2.png", "instruction": "Fixe a divisória central."})
        top_deps.append("P_CENTER_DIV")
    parts.append({"step": 4, "id": "P_TOP", "label": "Tampo Planar Trapézio", "kind": "mdf", "shape_type": "prism_yz", "x0": 0.0, "dx": F, "yz_points": top_yz, "expected_size_pgs": [F, t, round(z_mouth - z_in(t + B), 4)], "explode_vec": [0, round(cos_t, 4), round(sin_t + 0.08, 4)], "explode_dist": 180, "depends_on": top_deps, "reference_image": "2.png", "instruction": "Desça o TAMPO na diagonal."})
    cav = {"shape_type": "prism_yz", "x0": t, "dx": A, "yz_points": side_yz, "expected_l": round((A * B * 0.5 * (CG + DG)) / 1e6, 4), "ignore_parts": []}
    return parts, z_mouth, D_ext, cav, [round(F, 4), round(E, 4), round(D_ext, 4)]


def build_planar_sq(tid, ref_dir, shape_mode, subs, t=18.0):
    B = 400.0
    horn_g = 110.0
    slot_h = 55.0
    C4 = B - slot_h - t
    CG, DG = (380.0, 380.0) if shape_mode == "rect" else (320.0, 420.0)
    a_cam = 440.0
    A = a_cam if subs == 1 else (a_cam * 2.0 + t)
    F, E = A + 2.0 * t, B + 2.0 * t
    parts, z_mouth, D_ext, cav, env = _shell_planar(shape_mode, A, B, CG, DG, t, has_center_div=(subs == 2))
    z_baffle = z_mouth - horn_g
    bays = [(t, a_cam, "P_SIDE_L", "P_SIDE_R", "")] if subs == 1 else [
        (t, a_cam, "P_SIDE_L", "P_CENTER_DIV", "_L"),
        (t + a_cam + t, a_cam, "P_CENTER_DIV", "P_SIDE_R", "_R"),
    ]
    ign = ["P_CENTER_DIV"] if subs == 2 else []
    for ox, bw, lwall, rwall, suf in bays:
        cx, cy = ox + bw * 0.50, t + C4 * 0.50
        fid = f"P_FRONT{suf}"
        pid = f"P_HORN_TOP{suf}"
        parts.append({
            "step": 4, "id": fid, "label": f"Baffle Planar Recuado ({fid})",
            "kind": "mdf", "shape_type": "baffle_multi_circle_cut",
            "origin_pgs": [ox, t, z_baffle - t], "size_pgs": [bw, C4, t], "expected_size_pgs": [bw, C4, t],
            "cutouts": [{"cx": round(cx, 2), "cy": round(cy, 2), "d": 280.0}],
            "explode_vec": [0, 0, 1], "explode_dist": 200,
            "depends_on": ["P_BASE", lwall, rwall],
            "reference_image": "2.png", "instruction": "Instale o baffle planar recuado.",
        })
        parts.append({
            "step": 5, "id": pid, "label": f"Prateleira Boca Planar ({pid})",
            "kind": "mdf", "shape_type": "box",
            "origin_pgs": [ox, t + C4, z_baffle - t], "size_pgs": [bw, t, horn_g + t], "expected_size_pgs": [bw, t, horn_g + t],
            "explode_vec": [0, 0, 1], "explode_dist": 220,
            "depends_on": [lwall, rwall, fid],
            "reference_image": "2.png", "instruction": "Instale a prateleira superior da boca planar.",
        })
        ign += [fid, pid]
    cav["ignore_parts"] = ign
    return {"template_id": tid, "reference_dir": ref_dir, "dimensions": {"A": A, "B": B, "C": CG, "D": DG, "t": t, "F": F, "E": E, "D_ext": round(D_ext, 4)}, "expected_envelope_pgs": env, "cavity": cav, "parts": parts}


def build_planar_tri(tid, ref_dir, shape_mode, subs, t=18.0):
    B = 420.0
    horn_g, leg = 110.0, 75.0
    off = round(t * math.sqrt(2.0), 4)
    bb_w = round(leg + off, 4)
    CG, DG = (380.0, 380.0) if shape_mode == "rect" else (320.0, 420.0)
    a_cam = 420.0
    A = a_cam if subs == 1 else (a_cam * 2.0 + t)
    F, E = A + 2.0 * t, B + 2.0 * t
    parts, z_mouth, D_ext, cav, env = _shell_planar(shape_mode, A, B, CG, DG, t, has_center_div=(subs == 2))
    z_baffle = z_mouth - horn_g
    bays = [(t, a_cam, "P_SIDE_L", "P_SIDE_R", "")] if subs == 1 else [
        (t, a_cam, "P_SIDE_L", "P_CENTER_DIV", "_C1"),
        (t + a_cam + t, a_cam, "P_CENTER_DIV", "P_SIDE_R", "_C2"),
    ]
    ign = ["P_CENTER_DIV"] if subs == 2 else []
    for ox, bw, lwall, rwall, suf in bays:
        oct_pts = [
            (ox + leg, t), (ox + bw - leg, t), (ox + bw, t + leg), (ox + bw, t + B - leg),
            (ox + bw - leg, t + B), (ox + leg, t + B), (ox, t + B - leg), (ox, t + leg),
        ]
        cx, cy = ox + bw * 0.50, t + B * 0.50
        fid = f"P_FRONT{suf}"
        parts.append({
            "step": 4, "id": fid, "label": f"Baffle Octogonal Planar ({fid})",
            "kind": "mdf", "shape_type": "prism_xy",
            "z0": z_baffle - t, "dz": t, "xy_points": oct_pts,
            "cutouts": [{"cx": round(cx, 2), "cy": round(cy, 2), "d": 280.0}],
            "expected_size_pgs": [bw, B, t],
            "explode_vec": [0, 0, 1], "explode_dist": 200,
            "depends_on": ["P_BASE", "P_TOP", lwall, rwall],
            "reference_image": "2.png", "instruction": "Instale o baffle octogonal recuado.",
        })
        ign.append(fid)
        bl_pts = [(ox, t + leg), (ox + leg, t), (ox + leg + off, t), (ox, t + leg + off)]
        br_pts = [(ox + bw - leg, t), (ox + bw, t + leg), (ox + bw, t + leg + off), (ox + bw - leg - off, t)]
        tl_pts = [(ox, t + B - leg), (ox, t + B - leg - off), (ox + leg + off, t + B), (ox + leg, t + B)]
        tr_pts = [(ox + bw, t + B - leg), (ox + bw - leg, t + B), (ox + bw - leg - off, t + B), (ox + bw, t + B - leg - off)]
        for tag, pts, deps in [
            (f"P_HTRI_BL{suf}", bl_pts, ["P_BASE", lwall, fid]),
            (f"P_HTRI_BR{suf}", br_pts, ["P_BASE", rwall, fid]),
            (f"P_HTRI_TL{suf}", tl_pts, ["P_TOP", lwall, fid]),
            (f"P_HTRI_TR{suf}", tr_pts, ["P_TOP", rwall, fid]),
        ]:
            parts.append({
                "step": 5, "id": tag, "label": f"Chanfro Boca Planar ({tag})",
                "kind": "mdf", "shape_type": "prism_xy",
                "z0": z_baffle, "dz": horn_g, "xy_points": pts,
                "expected_size_pgs": [bb_w, bb_w, horn_g],
                "explode_vec": [0, 0, 1], "explode_dist": 220, "depends_on": deps,
                "reference_image": "2.png", "instruction": "Instale o chanfro 45° na boca planar.",
            })
            ign.append(tag)
    cav["ignore_parts"] = ign
    return {"template_id": tid, "reference_dir": ref_dir, "dimensions": {"A": A, "B": B, "C": CG, "D": DG, "t": t, "F": F, "E": E, "D_ext": round(D_ext, 4)}, "expected_envelope_pgs": env, "cavity": cav, "parts": parts}


def build_free_air(tid, ref_dir, subs, t=18.0):
    A = 560.0 if subs == 1 else 940.0
    B = 380.0
    cutouts = [{"cx": round(A * 0.50, 2), "cy": round(B * 0.50, 2), "d": 280.0}] if subs == 1 else [
        {"cx": round(A * 0.28, 2), "cy": round(B * 0.50, 2), "d": 280.0},
        {"cx": round(A * 0.72, 2), "cy": round(B * 0.50, 2), "d": 280.0},
    ]
    parts = [{
        "step": 1, "id": "P_FRONT", "label": f"Baffle Infinito Free-Air ({subs}SUB)",
        "kind": "mdf", "shape_type": "baffle_multi_circle_cut",
        "origin_pgs": [0, 0, 0], "size_pgs": [A, B, t], "expected_size_pgs": [A, B, t],
        "cutouts": cutouts, "explode_vec": [0, 0, -1], "explode_dist": 160, "depends_on": [],
        "reference_image": "1.png / 2.png", "instruction": "Posicione o tampão baffle infinito.",
    }]
    for i, c in enumerate(cutouts, 1):
        parts.append({
            "step": 2, "id": f"P_DRIVER_{i}", "label": f"Subwoofer #{i}",
            "kind": "driver", "shape_type": "driver_envelope",
            "driver_geom": {"cx": c["cx"], "cy": c["cy"], "z_front_face": t, "outer_d": 312.0, "cutout_d": 280.0, "depth": 145.0, "flange_thick": 12.0, "basket_clearance": 0.5, "mounting": "normal"},
            "expected_size_pgs": [312.0, 312.0, 157.0],
            "explode_vec": [0, 0, 1], "explode_dist": 220, "depends_on": ["P_FRONT"],
            "reference_image": "2.png / 5.png", "instruction": "Assente o subwoofer no tampão.",
        })
    return {
        "template_id": tid, "reference_dir": ref_dir,
        "dimensions": {"A": A, "B": B, "C": 0.0, "D": 0.0, "t": t, "F": A, "E": B, "D_ext": t},
        "expected_envelope_pgs": [A, B, t],
        "cavity": {"skip": True},
        "parts": parts,
    }


def all_planar_freeair_specs():
    return [
        # 06_BAFFLE_PLANAR_HORN_QUADRADO (4)
        build_planar_sq("41_planar_sq_rect_1sub", "06_BAFFLE_PLANAR_HORN_QUADRADO/Retangulo/1SUB/NORMAL", "rect", 1),
        build_planar_sq("42_planar_sq_rect_2sub", "06_BAFFLE_PLANAR_HORN_QUADRADO/Retangulo/2SUB/NORMAL", "rect", 2),
        build_planar_sq("43_planar_sq_trap_1sub", "06_BAFFLE_PLANAR_HORN_QUADRADO/Trapezio/1SUB/NORMAL", "trap", 1),
        build_planar_sq("44_planar_sq_trap_2sub", "06_BAFFLE_PLANAR_HORN_QUADRADO/Trapezio/2SUB/NORMAL", "trap", 2),
        # 07_BAFFLE_PLANAR_HORN_TRIANGULO (4)
        build_planar_tri("45_planar_tri_rect_1sub", "07_BAFFLE_PLANAR_HORN_TRIANGULO/Retangulo/1SUB/NORMAL", "rect", 1),
        build_planar_tri("46_planar_tri_rect_2sub", "07_BAFFLE_PLANAR_HORN_TRIANGULO/Retangulo/2SUB/NORMAL", "rect", 2),
        build_planar_tri("47_planar_tri_trap_1sub", "07_BAFFLE_PLANAR_HORN_TRIANGULO/Trapezio/1SUB/NORMAL", "trap", 1),
        build_planar_tri("48_planar_tri_trap_2sub", "07_BAFFLE_PLANAR_HORN_TRIANGULO/Trapezio/2SUB/NORMAL", "trap", 2),
        # 08_BAFFLE_INFINITO_FREE_AIR (2)
        build_free_air("49_free_air_1sub", "08_BAFFLE_INFINITO_FREE_AIR/1SUB", 1),
        build_free_air("50_free_air_2sub", "08_BAFFLE_INFINITO_FREE_AIR/2SUB", 2),
    ]
