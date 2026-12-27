# -*- coding: utf-8 -*-
"""
Unified factory for all 20 unique variants of 02_CAIXA_DUTADA:
  - Duto_Redondo                 (4: rect/trap x 1sub/2sub)
  - Duto_Quadrado/Horizontal     (4: rect/trap x 1sub/2sub)
  - Duto_Quadrado/Vertical       (4: rect/trap x 1sub/2sub)
  - Duto_Triangulo               (4: rect/trap x 1sub/2sub)
  - Duto_Unico/Duto_unico_Redondo(2: rect/trap, 2sub single chamber)
  - Duto_Unico/Duto_Unico_Vertical(2: rect/trap, 2sub single chamber)

Exact mold reproduction from C:\\Users\\Dinalli\\Desktop\\BassForge\\IMAGENS\\02_CAIXA_DUTADA\\
"""
import math


def _shell_parts(shape_mode, A, B, C, D, t, has_center_div=False, embedded_front=False, recess_cdiv=False):
    F = A + 2.0 * t
    E = B + 2.0 * t
    a_cam = (A - t) / 2.0 if has_center_div else A
    parts = []
    if shape_mode == "rect":
        z_front_in = t + C
        D_ext = z_front_in if embedded_front else (z_front_in + t)
        parts.append({
            "step": 1, "id": "P_BASE", "label": "Base Inferior (F × C)",
            "kind": "mdf", "shape_type": "box",
            "origin_pgs": [0.0, 0.0, t], "size_pgs": [F, t, C], "expected_size_pgs": [F, t, C],
            "explode_vec": [0.0, -1.0, 0.0], "explode_dist": 180.0, "depends_on": [],
            "reference_image": "1.png / 2.png", "instruction": "Posicione a BASE (F × C) como piso.",
        })
        parts.append({
            "step": 2, "id": "P_REAR", "label": "Tampa Traseira (F × E)",
            "kind": "mdf", "shape_type": "box",
            "origin_pgs": [0.0, 0.0, 0.0], "size_pgs": [F, E, t], "expected_size_pgs": [F, E, t],
            "explode_vec": [0.0, 0.0, -1.0], "explode_dist": 200.0, "depends_on": ["P_BASE"],
            "reference_image": "2.png", "instruction": "Fixe a TRASEIRA (F × E) na borda traseira da BASE.",
        })
        parts.append({
            "step": 3, "id": "P_SIDE_L", "label": "Lateral Esquerda (C × B)",
            "kind": "mdf", "shape_type": "box",
            "origin_pgs": [0.0, t, t], "size_pgs": [t, B, C], "expected_size_pgs": [t, B, C],
            "explode_vec": [-1.0, 0.0, 0.0], "explode_dist": 200.0, "depends_on": ["P_BASE", "P_REAR"],
            "reference_image": "2.png", "instruction": "Fixe as laterais (C × B) sobre a BASE e contra a TRASEIRA.",
        })
        parts.append({
            "step": 3, "id": "P_SIDE_R", "label": "Lateral Direita (C × B)",
            "kind": "mdf", "shape_type": "box",
            "origin_pgs": [t + A, t, t], "size_pgs": [t, B, C], "expected_size_pgs": [t, B, C],
            "explode_vec": [1.0, 0.0, 0.0], "explode_dist": 200.0, "depends_on": ["P_BASE", "P_REAR"],
            "reference_image": "2.png", "instruction": "Fixe as laterais (C × B) sobre a BASE e contra a TRASEIRA.",
        })
        top_deps = ["P_REAR", "P_SIDE_L", "P_SIDE_R"]
        if has_center_div:
            cdiv_dz = (C - t) if recess_cdiv else C
            parts.append({
                "step": 3, "id": "P_CENTER_DIV", "label": "Divisória Central (C × B)",
                "kind": "mdf", "shape_type": "box",
                "origin_pgs": [t + a_cam, t, t], "size_pgs": [t, B, cdiv_dz], "expected_size_pgs": [t, B, cdiv_dz],
                "explode_vec": [0.0, 0.0, 1.0], "explode_dist": 180.0, "depends_on": ["P_BASE", "P_REAR"],
                "reference_image": "2.png", "instruction": "Fixe a divisória central (C × B).",
            })
            top_deps.append("P_CENTER_DIV")
        parts.append({
            "step": 4, "id": "P_TOP", "label": "Tampo Superior (F × C)",
            "kind": "mdf", "shape_type": "box",
            "origin_pgs": [0.0, t + B, t], "size_pgs": [F, t, C], "expected_size_pgs": [F, t, C],
            "explode_vec": [0.0, 1.0, 0.0], "explode_dist": 180.0, "depends_on": top_deps,
            "reference_image": "2.png / 3.png", "instruction": "Feche o topo com o TAMPO (F × C).",
        })
        cav_spec = {
            "shape_type": "box",
            "expected_l": round((A * B * C) / 1e6, 4),
            "ignore_parts": ["P_CENTER_DIV"] if has_center_div else [],
        }
        return parts, z_front_in, D_ext, cav_spec, [round(F, 4), round(E, 4), round(D_ext, 4)]

    # Trapezoidal shell
    tan_t = (D - C) / B
    hyp = math.hypot(B, D - C)
    cos_t = B / hyp
    sin_t = (D - C) / hyp
    z_in_0 = t / cos_t
    H = D + t * tan_t
    z_front_in = z_in_0 + H
    D_ext = z_front_in if embedded_front else (z_front_in + t)

    def z_in(y):
        return z_in_0 + y * tan_t

    def z_out(y):
        return z_in(y) - t / cos_t

    base_yz = [(0.0, z_in(0.0)), (0.0, z_front_in), (t, z_front_in), (t, z_in(t))]
    rear_yz = [(0.0, 0.0), (0.0, z_in(0.0)), (E, z_in(E)), (E, z_out(E))]
    side_yz = [(t, z_in(t)), (t, z_front_in), (t + B, z_front_in), (t + B, z_in(t + B))]
    top_yz = [(t + B, z_in(t + B)), (t + B, z_front_in), (E, z_front_in), (E, z_in(E))]

    parts.append({
        "step": 1, "id": "P_BASE", "label": f"Base Trapezoidal (F × H={H:.1f})",
        "kind": "mdf", "shape_type": "prism_yz", "x0": 0.0, "dx": F, "yz_points": base_yz,
        "expected_size_pgs": [F, t, round(z_front_in - z_in(0.0), 4)],
        "explode_vec": [0.0, -1.0, 0.0], "explode_dist": 180.0, "depends_on": [],
        "reference_image": "1.png / 2.png", "instruction": "Posicione a BASE trapezoidal (F × H).",
    })
    parts.append({
        "step": 2, "id": "P_REAR", "label": f"Traseira Inclinada (F × J={E / cos_t:.1f})",
        "kind": "mdf", "shape_type": "prism_yz", "x0": 0.0, "dx": F, "yz_points": rear_yz,
        "expected_size_pgs": [F, E, round(z_in(E), 4)],
        "explode_vec": [0.0, 0.0, -1.0], "explode_dist": 200.0, "depends_on": ["P_BASE"],
        "reference_image": "2.png", "instruction": "Fixe a TRASEIRA inclinada no chanfro traseiro da BASE.",
    })
    parts.append({
        "step": 3, "id": "P_SIDE_L", "label": f"Lateral Esq Trapézio (C={C:.0f}/D={D:.0f}×B)",
        "kind": "mdf", "shape_type": "prism_yz", "x0": 0.0, "dx": t, "yz_points": side_yz,
        "expected_size_pgs": [t, B, round(z_front_in - z_in(t), 4)],
        "explode_vec": [-1.0, 0.0, 0.0], "explode_dist": 200.0, "depends_on": ["P_BASE", "P_REAR"],
        "reference_image": "2.png", "instruction": "Fixe as laterais trapezoidais sobre a BASE e contra a TRASEIRA.",
    })
    parts.append({
        "step": 3, "id": "P_SIDE_R", "label": f"Lateral Dir Trapézio (C={C:.0f}/D={D:.0f}×B)",
        "kind": "mdf", "shape_type": "prism_yz", "x0": t + A, "dx": t, "yz_points": side_yz,
        "expected_size_pgs": [t, B, round(z_front_in - z_in(t), 4)],
        "explode_vec": [1.0, 0.0, 0.0], "explode_dist": 200.0, "depends_on": ["P_BASE", "P_REAR"],
        "reference_image": "2.png", "instruction": "Fixe as laterais trapezoidais sobre a BASE e contra a TRASEIRA.",
    })
    top_deps = ["P_REAR", "P_SIDE_L", "P_SIDE_R"]
    if has_center_div:
        cdiv_z_front = (z_front_in - t) if recess_cdiv else z_front_in
        cdiv_yz = [(t, z_in(t)), (t, cdiv_z_front), (t + B, cdiv_z_front), (t + B, z_in(t + B))]
        parts.append({
            "step": 3, "id": "P_CENTER_DIV", "label": "Divisória Central Trapézio",
            "kind": "mdf", "shape_type": "prism_yz", "x0": t + a_cam, "dx": t, "yz_points": cdiv_yz,
            "expected_size_pgs": [t, B, round(cdiv_z_front - z_in(t), 4)],
            "explode_vec": [0.0, 0.0, 1.0], "explode_dist": 180.0, "depends_on": ["P_BASE", "P_REAR"],
            "reference_image": "2.png", "instruction": "Fixe a divisória central trapezoidal.",
        })
        top_deps.append("P_CENTER_DIV")
    parts.append({
        "step": 4, "id": "P_TOP", "label": f"Tampo Trapezoidal (F × C={C:.0f})",
        "kind": "mdf", "shape_type": "prism_yz", "x0": 0.0, "dx": F, "yz_points": top_yz,
        "expected_size_pgs": [F, t, round(z_front_in - z_in(t + B), 4)],
        "explode_vec": [0.0, round(cos_t, 4), round(sin_t + 0.08, 4)], "explode_dist": 180.0, "depends_on": top_deps,
        "reference_image": "2.png / 3.png", "instruction": "Desça o TAMPO na diagonal acompanhando o ângulo traseiro.",
    })
    cav_spec = {
        "shape_type": "prism_yz", "x0": t, "dx": A, "yz_points": side_yz,
        "expected_l": round((A * B * 0.5 * (C + D)) / 1e6, 4),
        "ignore_parts": ["P_CENTER_DIV"] if has_center_div else [],
    }
    return parts, z_front_in, D_ext, cav_spec, [round(F, 4), round(E, 4), round(D_ext, 4)]


def _driver_part(pid, label, cx, cy, z_front_face, outer_d=312.0, cutout_d=280.0, depth=145.0, flange_t=12.0, front_id="P_FRONT"):
    return {
        "step": 6, "id": pid, "label": label, "kind": "driver", "shape_type": "driver_envelope",
        "driver_geom": {
            "cx": round(cx, 2), "cy": round(cy, 2), "z_front_face": z_front_face,
            "outer_d": outer_d, "cutout_d": cutout_d, "depth": depth,
            "flange_thick": flange_t, "basket_clearance": 0.5, "mounting": "normal",
        },
        "expected_size_pgs": [float(outer_d), float(outer_d), round(float(depth) + float(flange_t), 4)],
        "explode_vec": [0.0, 0.0, 1.0], "explode_dist": 260.0, "depends_on": [front_id],
        "reference_image": "5.png", "instruction": "Assente o subwoofer pela face frontal do baffle.",
    }


def _round_port_part(pid, label, cx, cy, z_front_face, outer_d=100.0, wall_t=4.0, length=140.0, flange_d=116.0, flange_t=4.0, front_id="P_FRONT"):
    return {
        "step": 6, "id": pid, "label": label, "kind": "port", "shape_type": "hollow_tube",
        "tube_geom": {
            "cx": round(cx, 2), "cy": round(cy, 2), "z_front_face": z_front_face,
            "outer_d": outer_d, "wall_t": wall_t, "length": length,
            "flange_d": flange_d, "flange_t": flange_t, "bore_clearance": 0.5,
        },
        "expected_size_pgs": [float(flange_d), float(flange_d), round(float(length) + float(flange_t), 4)],
        "explode_vec": [0.0, 0.0, 1.0], "explode_dist": 230.0, "depends_on": [front_id],
        "reference_image": "4.png / 5.png", "instruction": "Insira o duto cilíndrico pelo furo frontal até encostar a flange.",
    }


def build_vented_round(tid, ref_dir, shape_mode, subs, t=18.0):
    A = 540.0 if subs == 1 else 960.0
    B = 360.0
    C, D = (260.0, 260.0) if shape_mode == "rect" else (210.0, 310.0)
    F, E = A + 2.0 * t, B + 2.0 * t
    parts, z_front_in, D_ext, cav, env = _shell_parts(shape_mode, A, B, C, D, t, has_center_div=(subs == 2), embedded_front=False)
    cy = t + B * 0.50
    cutouts = []
    if subs == 1:
        sub_xs = [t + A * 0.58]
        port_pts = [(t + 85.0, t + 85.0)]
    else:
        a_cam = (A - t) / 2.0
        sub_xs = [t + a_cam * 0.62, t + a_cam + t + a_cam * 0.38]
        port_pts = [(t + 80.0, t + 85.0), (t + A - 80.0, t + 85.0)]
    for sx in sub_xs:
        cutouts.append({"cx": round(sx, 2), "cy": round(cy, 2), "d": 280.0})
    for (px, py) in port_pts:
        cutouts.append({"cx": round(px, 2), "cy": round(py, 2), "d": 100.0})
    f_deps = ["P_BASE", "P_SIDE_L", "P_SIDE_R", "P_TOP"] + (["P_CENTER_DIV"] if subs == 2 else [])
    parts.append({
        "step": 5, "id": "P_FRONT", "label": f"Baffle Frontal Dutada ({subs}SUB)",
        "kind": "mdf", "shape_type": "baffle_multi_circle_cut",
        "origin_pgs": [0.0, 0.0, z_front_in], "size_pgs": [F, E, t], "expected_size_pgs": [F, E, t],
        "cutouts": cutouts, "explode_vec": [0.0, 0.0, 1.0], "explode_dist": 220.0, "depends_on": f_deps,
        "reference_image": "4.png", "instruction": "Feche a frente com o baffle furado para sub e duto(s) redondo(s).",
    })
    for i, (px, py) in enumerate(port_pts, 1):
        parts.append(_round_port_part(f"P_PORT_{i}", f"Duto Redondo #{i}", px, py, D_ext, 100.0, 4.0, 140.0, 116.0, 4.0))
    for i, sx in enumerate(sub_xs, 1):
        parts.append(_driver_part(f"P_DRIVER_{i}", f"Subwoofer #{i}", sx, cy, D_ext))
    return {"template_id": tid, "reference_dir": ref_dir, "dimensions": {"A": A, "B": B, "C": C, "D": D, "t": t, "F": F, "E": E, "D_ext": round(D_ext, 4)}, "expected_envelope_pgs": env, "cavity": cav, "parts": parts}


def build_vented_shared_round(tid, ref_dir, shape_mode, t=18.0):
    A, B = 900.0, 360.0
    C, D = (260.0, 260.0) if shape_mode == "rect" else (210.0, 310.0)
    F, E = A + 2.0 * t, B + 2.0 * t
    parts, z_front_in, D_ext, cav, env = _shell_parts(shape_mode, A, B, C, D, t, has_center_div=False, embedded_front=False)
    cy = t + B * 0.50
    sub_xs = [t + 185.0, t + A - 185.0]
    px, py = t + A * 0.50, cy
    cutouts = [{"cx": round(sx, 2), "cy": round(cy, 2), "d": 280.0} for sx in sub_xs] + [{"cx": round(px, 2), "cy": round(py, 2), "d": 110.0}]
    parts.append({
        "step": 5, "id": "P_FRONT", "label": "Baffle Duto Único Redondo",
        "kind": "mdf", "shape_type": "baffle_multi_circle_cut",
        "origin_pgs": [0.0, 0.0, z_front_in], "size_pgs": [F, E, t], "expected_size_pgs": [F, E, t],
        "cutouts": cutouts, "explode_vec": [0.0, 0.0, 1.0], "explode_dist": 220.0,
        "depends_on": ["P_BASE", "P_SIDE_L", "P_SIDE_R", "P_TOP"],
        "reference_image": "4.png", "instruction": "Feche a frente com o baffle para 2 subs e duto único central.",
    })
    parts.append(_round_port_part("P_PORT_CENTER", "Duto Único Redondo Central", px, py, D_ext, 110.0, 4.0, 140.0, 128.0, 4.0))
    for i, sx in enumerate(sub_xs, 1):
        parts.append(_driver_part(f"P_DRIVER_{i}", f"Subwoofer #{i}", sx, cy, D_ext))
    return {"template_id": tid, "reference_dir": ref_dir, "dimensions": {"A": A, "B": B, "C": C, "D": D, "t": t, "F": F, "E": E, "D_ext": round(D_ext, 4)}, "expected_envelope_pgs": env, "cavity": cav, "parts": parts}


def build_vented_slot_h(tid, ref_dir, shape_mode, subs, t=18.0):
    A = 500.0 if subs == 1 else 840.0
    B = 400.0
    C, D = (280.0, 280.0) if shape_mode == "rect" else (220.0, 320.0)
    slot_h, R = 45.0, 160.0
    C4 = B - slot_h - t
    F, E = A + 2.0 * t, B + 2.0 * t
    a_cam = (A - t) / 2.0 if subs == 2 else A
    parts, z_front_in, D_ext, cav, env = _shell_parts(shape_mode, A, B, C, D, t, has_center_div=(subs == 2), embedded_front=True, recess_cdiv=(subs == 2))
    if subs == 1:
        parts.append({
            "step": 4, "id": "P_PORT_H", "label": f"Prateleira Duto Horiz (A × R={R:.0f})",
            "kind": "mdf", "shape_type": "box",
            "origin_pgs": [t, t + slot_h, z_front_in - R], "size_pgs": [A, t, R], "expected_size_pgs": [A, t, R],
            "explode_vec": [0.0, 0.0, 1.0], "explode_dist": 180.0, "depends_on": ["P_SIDE_L", "P_SIDE_R"],
            "reference_image": "2.png", "instruction": "Instale a prateleira horizontal do duto régua.",
        })
        f_deps = ["P_SIDE_L", "P_SIDE_R", "P_TOP", "P_PORT_H"]
        sub_xs = [t + A * 0.50]
    else:
        parts.append({
            "step": 4, "id": "P_PORT_H_L", "label": "Prateleira Duto Esq",
            "kind": "mdf", "shape_type": "box",
            "origin_pgs": [t, t + slot_h, z_front_in - R], "size_pgs": [a_cam, t, R], "expected_size_pgs": [a_cam, t, R],
            "explode_vec": [0.0, 0.0, 1.0], "explode_dist": 180.0, "depends_on": ["P_SIDE_L", "P_CENTER_DIV"],
            "reference_image": "2.png", "instruction": "Instale a prateleira horizontal esquerda.",
        })
        parts.append({
            "step": 4, "id": "P_PORT_H_R", "label": "Prateleira Duto Dir",
            "kind": "mdf", "shape_type": "box",
            "origin_pgs": [t + a_cam + t, t + slot_h, z_front_in - R], "size_pgs": [a_cam, t, R], "expected_size_pgs": [a_cam, t, R],
            "explode_vec": [0.0, 0.0, 1.0], "explode_dist": 180.0, "depends_on": ["P_CENTER_DIV", "P_SIDE_R"],
            "reference_image": "2.png", "instruction": "Instale a prateleira horizontal direita.",
        })
        f_deps = ["P_SIDE_L", "P_SIDE_R", "P_CENTER_DIV", "P_TOP", "P_PORT_H_L", "P_PORT_H_R"]
        sub_xs = [t + a_cam * 0.50, t + a_cam + t + a_cam * 0.50]
    cy = t + slot_h + t + C4 * 0.50
    cutouts = [{"cx": round(sx, 2), "cy": round(cy, 2), "d": 280.0} for sx in sub_xs]
    parts.append({
        "step": 5, "id": "P_FRONT", "label": f"Baffle Embutido (A × C4={C4:.0f})",
        "kind": "mdf", "shape_type": "baffle_multi_circle_cut",
        "origin_pgs": [t, t + slot_h + t, z_front_in - t], "size_pgs": [A, C4, t], "expected_size_pgs": [A, C4, t],
        "cutouts": cutouts, "explode_vec": [0.0, 0.0, 1.0], "explode_dist": 220.0, "depends_on": f_deps,
        "reference_image": "2.png / 4.png", "instruction": "Encaixe o baffle embutido sobre a prateleira do duto.",
    })
    for i, sx in enumerate(sub_xs, 1):
        parts.append(_driver_part(f"P_DRIVER_{i}", f"Subwoofer #{i}", sx, cy, D_ext))
    cav["ignore_parts"] = list(set(cav.get("ignore_parts", [])) | {"P_FRONT", "P_PORT_H", "P_PORT_H_L", "P_PORT_H_R"})
    return {"template_id": tid, "reference_dir": ref_dir, "dimensions": {"A": A, "B": B, "C": C, "D": D, "t": t, "F": F, "E": E, "D_ext": round(D_ext, 4)}, "expected_envelope_pgs": env, "cavity": cav, "parts": parts}


def build_vented_slot_v(tid, ref_dir, shape_mode, subs, t=18.0):
    A = 540.0 if subs == 1 else 920.0
    B = 360.0
    C, D = (280.0, 280.0) if shape_mode == "rect" else (220.0, 320.0)
    slot_w, R = 50.0, 160.0
    F, E = A + 2.0 * t, B + 2.0 * t
    parts, z_front_in, D_ext, cav, env = _shell_parts(shape_mode, A, B, C, D, t, has_center_div=(subs == 2), embedded_front=True)
    cy = t + B * 0.50
    if subs == 1:
        A2 = A - slot_w
        parts.append({
            "step": 4, "id": "P_PORT_V", "label": f"Parede Duto Vert (BD=B × R={R - t:.0f})",
            "kind": "mdf", "shape_type": "box",
            "origin_pgs": [t + slot_w, t, z_front_in - R], "size_pgs": [t, B, R - t], "expected_size_pgs": [t, B, R - t],
            "explode_vec": [0.0, 0.0, 1.0], "explode_dist": 180.0, "depends_on": ["P_BASE", "P_TOP"],
            "reference_image": "2.png", "instruction": "Instale a parede vertical do duto régua.",
        })
        sx = t + slot_w + A2 * 0.50
        parts.append({
            "step": 5, "id": "P_FRONT", "label": f"Baffle Embutido (A2={A2:.0f} × B)",
            "kind": "mdf", "shape_type": "baffle_multi_circle_cut",
            "origin_pgs": [t + slot_w, t, z_front_in - t], "size_pgs": [A2, B, t], "expected_size_pgs": [A2, B, t],
            "cutouts": [{"cx": round(sx, 2), "cy": round(cy, 2), "d": 280.0}],
            "explode_vec": [0.0, 0.0, 1.0], "explode_dist": 220.0,
            "depends_on": ["P_BASE", "P_TOP", "P_SIDE_R", "P_PORT_V"],
            "reference_image": "2.png / 4.png", "instruction": "Encaixe o baffle embutido fechando a frente da parede do duto.",
        })
        parts.append(_driver_part("P_DRIVER_1", "Subwoofer #1", sx, cy, D_ext))
    else:
        a_cam = (A - t) / 2.0
        A2 = a_cam - slot_w
        parts.append({
            "step": 4, "id": "P_PORT_V_L", "label": "Parede Duto Vert Esq",
            "kind": "mdf", "shape_type": "box",
            "origin_pgs": [t + slot_w, t, z_front_in - R], "size_pgs": [t, B, R - t], "expected_size_pgs": [t, B, R - t],
            "explode_vec": [0.0, 0.0, 1.0], "explode_dist": 180.0, "depends_on": ["P_BASE", "P_TOP"],
            "reference_image": "2.png", "instruction": "Instale a parede vertical do duto esquerdo.",
        })
        parts.append({
            "step": 4, "id": "P_PORT_V_R", "label": "Parede Duto Vert Dir",
            "kind": "mdf", "shape_type": "box",
            "origin_pgs": [t + A - slot_w - t, t, z_front_in - R], "size_pgs": [t, B, R - t], "expected_size_pgs": [t, B, R - t],
            "explode_vec": [0.0, 0.0, 1.0], "explode_dist": 180.0, "depends_on": ["P_BASE", "P_TOP"],
            "reference_image": "2.png", "instruction": "Instale a parede vertical do duto direito.",
        })
        sx1 = t + slot_w + A2 * 0.50
        sx2 = t + a_cam + t + A2 * 0.50
        parts.append({
            "step": 5, "id": "P_FRONT_L", "label": f"Baffle Esq (A2={A2:.0f} × B)",
            "kind": "mdf", "shape_type": "baffle_multi_circle_cut",
            "origin_pgs": [t + slot_w, t, z_front_in - t], "size_pgs": [A2, B, t], "expected_size_pgs": [A2, B, t],
            "cutouts": [{"cx": round(sx1, 2), "cy": round(cy, 2), "d": 280.0}],
            "explode_vec": [0.0, 0.0, 1.0], "explode_dist": 220.0,
            "depends_on": ["P_BASE", "P_TOP", "P_CENTER_DIV", "P_PORT_V_L"],
            "reference_image": "2.png / 4.png", "instruction": "Encaixe o baffle esquerdo.",
        })
        parts.append({
            "step": 5, "id": "P_FRONT_R", "label": f"Baffle Dir (A2={A2:.0f} × B)",
            "kind": "mdf", "shape_type": "baffle_multi_circle_cut",
            "origin_pgs": [t + a_cam + t, t, z_front_in - t], "size_pgs": [A2, B, t], "expected_size_pgs": [A2, B, t],
            "cutouts": [{"cx": round(sx2, 2), "cy": round(cy, 2), "d": 280.0}],
            "explode_vec": [0.0, 0.0, 1.0], "explode_dist": 220.0,
            "depends_on": ["P_BASE", "P_TOP", "P_CENTER_DIV", "P_PORT_V_R"],
            "reference_image": "2.png / 4.png", "instruction": "Encaixe o baffle direito.",
        })
        parts.append(_driver_part("P_DRIVER_1", "Subwoofer #1", sx1, cy, D_ext, front_id="P_FRONT_L"))
        parts.append(_driver_part("P_DRIVER_2", "Subwoofer #2", sx2, cy, D_ext, front_id="P_FRONT_R"))
    cav["ignore_parts"] = list(set(cav.get("ignore_parts", [])) | {"P_FRONT", "P_FRONT_L", "P_FRONT_R", "P_PORT_V", "P_PORT_V_L", "P_PORT_V_R"})
    return {"template_id": tid, "reference_dir": ref_dir, "dimensions": {"A": A, "B": B, "C": C, "D": D, "t": t, "F": F, "E": E, "D_ext": round(D_ext, 4)}, "expected_envelope_pgs": env, "cavity": cav, "parts": parts}


def build_vented_shared_slot_v(tid, ref_dir, shape_mode, t=18.0):
    A, B = 860.0, 360.0
    C, D = (280.0, 280.0) if shape_mode == "rect" else (220.0, 320.0)
    A3, R = 76.0, 160.0
    A2 = (A - A3) / 2.0
    F, E = A + 2.0 * t, B + 2.0 * t
    parts, z_front_in, D_ext, cav, env = _shell_parts(shape_mode, A, B, C, D, t, has_center_div=False, embedded_front=True)
    x_cl = F / 2.0 - A3 / 2.0 - t
    x_cr = F / 2.0 + A3 / 2.0
    parts.append({
        "step": 4, "id": "P_PORT_CL", "label": "Parede Duto Central Esq",
        "kind": "mdf", "shape_type": "box",
        "origin_pgs": [x_cl, t, z_front_in - R], "size_pgs": [t, B, R - t], "expected_size_pgs": [t, B, R - t],
        "explode_vec": [0.0, 0.0, 1.0], "explode_dist": 180.0, "depends_on": ["P_BASE", "P_TOP"],
        "reference_image": "2.png", "instruction": "Instale a parede esquerda do duto central único.",
    })
    parts.append({
        "step": 4, "id": "P_PORT_CR", "label": "Parede Duto Central Dir",
        "kind": "mdf", "shape_type": "box",
        "origin_pgs": [x_cr, t, z_front_in - R], "size_pgs": [t, B, R - t], "expected_size_pgs": [t, B, R - t],
        "explode_vec": [0.0, 0.0, 1.0], "explode_dist": 180.0, "depends_on": ["P_BASE", "P_TOP"],
        "reference_image": "2.png", "instruction": "Instale a parede direita do duto central único.",
    })
    cy = t + B * 0.50
    sx1, sx2 = t + A2 * 0.50, t + A - A2 * 0.50
    parts.append({
        "step": 5, "id": "P_FRONT_L", "label": f"Baffle Esq (A2={A2:.0f} × B)",
        "kind": "mdf", "shape_type": "baffle_multi_circle_cut",
        "origin_pgs": [t, t, z_front_in - t], "size_pgs": [A2, B, t], "expected_size_pgs": [A2, B, t],
        "cutouts": [{"cx": round(sx1, 2), "cy": round(cy, 2), "d": 280.0}],
        "explode_vec": [0.0, 0.0, 1.0], "explode_dist": 220.0,
        "depends_on": ["P_BASE", "P_TOP", "P_SIDE_L", "P_PORT_CL"],
        "reference_image": "2.png / 4.png", "instruction": "Encaixe o baffle esquerdo.",
    })
    parts.append({
        "step": 5, "id": "P_FRONT_R", "label": f"Baffle Dir (A2={A2:.0f} × B)",
        "kind": "mdf", "shape_type": "baffle_multi_circle_cut",
        "origin_pgs": [t + A - A2, t, z_front_in - t], "size_pgs": [A2, B, t], "expected_size_pgs": [A2, B, t],
        "cutouts": [{"cx": round(sx2, 2), "cy": round(cy, 2), "d": 280.0}],
        "explode_vec": [0.0, 0.0, 1.0], "explode_dist": 220.0,
        "depends_on": ["P_BASE", "P_TOP", "P_SIDE_R", "P_PORT_CR"],
        "reference_image": "2.png / 4.png", "instruction": "Encaixe o baffle direito.",
    })
    parts.append(_driver_part("P_DRIVER_1", "Subwoofer #1", sx1, cy, D_ext, front_id="P_FRONT_L"))
    parts.append(_driver_part("P_DRIVER_2", "Subwoofer #2", sx2, cy, D_ext, front_id="P_FRONT_R"))
    cav["ignore_parts"] = list(set(cav.get("ignore_parts", [])) | {"P_FRONT_L", "P_FRONT_R", "P_PORT_CL", "P_PORT_CR"})
    return {"template_id": tid, "reference_dir": ref_dir, "dimensions": {"A": A, "B": B, "C": C, "D": D, "t": t, "F": F, "E": E, "D_ext": round(D_ext, 4)}, "expected_envelope_pgs": env, "cavity": cav, "parts": parts}


def build_vented_tri(tid, ref_dir, shape_mode, subs, t=18.0):
    A = 420.0 if subs == 1 else (420.0 * 2.0 + t)
    B = 420.0
    C, D = (280.0, 280.0) if shape_mode == "rect" else (220.0, 320.0)
    leg, V = 75.0, 140.0
    off = round(t * math.sqrt(2.0), 4)
    F, E = A + 2.0 * t, B + 2.0 * t
    parts, z_front_in, D_ext, cav, env = _shell_parts(shape_mode, A, B, C, D, t, has_center_div=(subs == 2), embedded_front=True)
    bays = [(t, 420.0, "P_SIDE_L", "P_SIDE_R", "")] if subs == 1 else [
        (t, 420.0, "P_SIDE_L", "P_CENTER_DIV", "_C1"),
        (t + 420.0 + t, 420.0, "P_CENTER_DIV", "P_SIDE_R", "_C2"),
    ]
    for idx, (ox, bw, lwall, rwall, suf) in enumerate(bays, 1):
        # 4 diagonal 45° corner port walls (step 4, seated against adjacent chamber walls)
        bl_pts = [(ox, t + leg), (ox + leg, t), (ox + leg + off, t), (ox, t + leg + off)]
        br_pts = [(ox + bw - leg, t), (ox + bw, t + leg), (ox + bw, t + leg + off), (ox + bw - leg - off, t)]
        tl_pts = [(ox, t + B - leg), (ox, t + B - leg - off), (ox + leg + off, t + B), (ox + leg, t + B)]
        tr_pts = [(ox + bw, t + B - leg), (ox + bw - leg, t + B), (ox + bw - leg - off, t + B), (ox + bw, t + B - leg - off)]
        bb_w = round(leg + off, 4)
        for tag, pts, deps in [
            (f"P_TRI_BL{suf}", bl_pts, ["P_BASE", lwall]),
            (f"P_TRI_BR{suf}", br_pts, ["P_BASE", rwall]),
            (f"P_TRI_TL{suf}", tl_pts, ["P_TOP", lwall]),
            (f"P_TRI_TR{suf}", tr_pts, ["P_TOP", rwall]),
        ]:
            parts.append({
                "step": 4, "id": tag, "label": f"Parede Duto Triângulo ({tag})",
                "kind": "mdf", "shape_type": "prism_xy",
                "z0": z_front_in - t - V, "dz": V, "xy_points": pts,
                "expected_size_pgs": [bb_w, bb_w, V],
                "explode_vec": [0.0, 0.0, 1.0], "explode_dist": 180.0, "depends_on": deps,
                "reference_image": "2.png", "instruction": "Instale a parede diagonal 45° do duto triângulo.",
            })
        oct_pts = [
            (ox + leg, t), (ox + bw - leg, t),
            (ox + bw, t + leg), (ox + bw, t + B - leg),
            (ox + bw - leg, t + B), (ox + leg, t + B),
            (ox, t + B - leg), (ox, t + leg),
        ]
        cx, cy = ox + bw * 0.50, t + B * 0.50
        fid = "P_FRONT" if subs == 1 else f"P_FRONT_{idx}"
        fdeps = ["P_BASE", "P_TOP", lwall, rwall, f"P_TRI_BL{suf}", f"P_TRI_BR{suf}", f"P_TRI_TL{suf}", f"P_TRI_TR{suf}"]
        parts.append({
            "step": 5, "id": fid, "label": f"Baffle Octogonal #{idx}",
            "kind": "mdf", "shape_type": "prism_xy",
            "z0": z_front_in - t, "dz": t, "xy_points": oct_pts,
            "cutouts": [{"cx": round(cx, 2), "cy": round(cy, 2), "d": 280.0}],
            "expected_size_pgs": [bw, B, t],
            "explode_vec": [0.0, 0.0, 1.0], "explode_dist": 220.0, "depends_on": fdeps,
            "reference_image": "1.png / 2.png / 4.png", "instruction": "Encaixe o baffle octogonal fechando as 4 paredes triangulares.",
        })
        parts.append(_driver_part(f"P_DRIVER_{idx}", f"Subwoofer #{idx}", cx, cy, D_ext, front_id=fid))
    cav["ignore_parts"] = list(set(cav.get("ignore_parts", [])) | {p["id"] for p in parts if p["id"].startswith(("P_TRI_", "P_FRONT"))})
    return {"template_id": tid, "reference_dir": ref_dir, "dimensions": {"A": A, "B": B, "C": C, "D": D, "t": t, "F": F, "E": E, "D_ext": round(D_ext, 4)}, "expected_envelope_pgs": env, "cavity": cav, "parts": parts}


def all_vented_specs():
    return [
        # Duto_Redondo (4)
        build_vented_round("09_vented_round_rect_1sub", "02_CAIXA_DUTADA/Duto_Redondo/Retangulo/1SUB/NORMAL", "rect", 1),
        build_vented_round("10_vented_round_rect_2sub", "02_CAIXA_DUTADA/Duto_Redondo/Retangulo/2SUB/NORMAL", "rect", 2),
        build_vented_round("11_vented_round_trap_1sub", "02_CAIXA_DUTADA/Duto_Redondo/Trapezio/1SUB/NORMAL", "trap", 1),
        build_vented_round("12_vented_round_trap_2sub", "02_CAIXA_DUTADA/Duto_Redondo/Trapezio/2SUB/NORMAL", "trap", 2),
        # Duto_Quadrado / Horizontal (4)
        build_vented_slot_h("13_vented_slot_h_rect_1sub", "02_CAIXA_DUTADA/Duto_Quadrado/Horizontal/Retangulo/1SUB/NORMAL", "rect", 1),
        build_vented_slot_h("14_vented_slot_h_rect_2sub", "02_CAIXA_DUTADA/Duto_Quadrado/Horizontal/Retangulo/2SUB/NORMAL", "rect", 2),
        build_vented_slot_h("15_vented_slot_h_trap_1sub", "02_CAIXA_DUTADA/Duto_Quadrado/Horizontal/Trapezio/1SUB/NORMAL", "trap", 1),
        build_vented_slot_h("16_vented_slot_h_trap_2sub", "02_CAIXA_DUTADA/Duto_Quadrado/Horizontal/Trapezio/2SUB/Normal", "trap", 2),
        # Duto_Quadrado / Vertical (4)
        build_vented_slot_v("17_vented_slot_v_rect_1sub", "02_CAIXA_DUTADA/Duto_Quadrado/Vertical/Retangulo/1SUB/NORMAL", "rect", 1),
        build_vented_slot_v("18_vented_slot_v_rect_2sub", "02_CAIXA_DUTADA/Duto_Quadrado/Vertical/Retangulo/2SUB/NORMAL", "rect", 2),
        build_vented_slot_v("19_vented_slot_v_trap_1sub", "02_CAIXA_DUTADA/Duto_Quadrado/Vertical/Trapezio/1SUB/NORMAL", "trap", 1),
        build_vented_slot_v("20_vented_slot_v_trap_2sub", "02_CAIXA_DUTADA/Duto_Quadrado/Vertical/Trapezio/2SUB/NORMAL", "trap", 2),
        # Duto_Triangulo (4)
        build_vented_tri("21_vented_tri_rect_1sub", "02_CAIXA_DUTADA/Duto_Triangulo/Retangulo/1SUB/NORMAL", "rect", 1),
        build_vented_tri("22_vented_tri_rect_2sub", "02_CAIXA_DUTADA/Duto_Triangulo/Retangulo/2SUB/NORMAL", "rect", 2),
        build_vented_tri("23_vented_tri_trap_1sub", "02_CAIXA_DUTADA/Duto_Triangulo/Trapezio/1SUB/NORMAL", "trap", 1),
        build_vented_tri("24_vented_tri_trap_2sub", "02_CAIXA_DUTADA/Duto_Triangulo/Trapezio/2SUB/NORMAL", "trap", 2),
        # Duto_Unico / Redondo (2)
        build_vented_shared_round("25_vented_shared_round_rect", "02_CAIXA_DUTADA/Duto_Unico/Duto_unico_Redondo/Retangulo/NORMAL", "rect"),
        build_vented_shared_round("26_vented_shared_round_trap", "02_CAIXA_DUTADA/Duto_Unico/Duto_unico_Redondo/Trapezio/NORMAL", "trap"),
        # Duto_Unico / Vertical (2)
        build_vented_shared_slot_v("27_vented_shared_slot_v_rect", "02_CAIXA_DUTADA/Duto_Unico/Duto_Unico_Vertical/Retangulo/NORMAL", "rect"),
        build_vented_shared_slot_v("28_vented_shared_slot_v_trap", "02_CAIXA_DUTADA/Duto_Unico/Duto_Unico_Vertical/Trapezio/NORMAL", "trap"),
    ]
