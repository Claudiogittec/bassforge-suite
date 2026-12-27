# -*- coding: utf-8 -*-
"""
Unified factory for all 12 variants of:
  - 03_BANDPASS_4_ORDEM           (6: 2 DutoQuadrado rect + 4 DutoRedondo rect/trap)
  - 04_BANDPASS_6_ORDEM_PARALELO  (6: 2 DutoQuadrado rect + 4 DutoRedondo rect/trap)

Exact mold reproduction from:
  C:\\Users\\Dinalli\\Desktop\\BassForge\\IMAGENS\\03_BANDPASS_4_ORDEM\\
  C:\\Users\\Dinalli\\Desktop\\BassForge\\IMAGENS\\04_BANDPASS_6_ORDEM_PARALELO\\
"""
import math


def _make_bp_div(pid, label, x0, B, C, D, t, z_front_in, shape_mode, cy, cutout_d=280.0, side_hole=True):
    """Internal divider panel separating VR (sealed/rear) and VF (front) with circular driver cutout."""
    if shape_mode == "rect":
        # Make panel in local X via YZ extrusion with a circular cut along X
        return {
            "step": 3, "id": pid, "label": label, "kind": "mdf",
            "shape_type": "bp_div_x",
            "x0": x0, "dx": t, "y0": t, "dy": B, "z0": t, "dz": C,
            "cutout_y": cy, "cutout_z": t + C * 0.50, "cutout_d": cutout_d,
            "expected_size_pgs": [t, B, C],
            "explode_vec": [0.0, 0.0, 1.0], "explode_dist": 180.0,
            "depends_on": ["P_BASE", "P_REAR"],
            "reference_image": "1.png / 2.png",
            "instruction": "Instale a divisória interna com recorte para o subwoofer.",
        }
    tan_t = (D - C) / B
    hyp = math.hypot(B, D - C)
    cos_t = B / hyp
    z_in_0 = t / cos_t
    side_yz = [(t, z_in_0 + t * tan_t), (t, z_front_in), (t + B, z_front_in), (t + B, z_in_0 + (t + B) * tan_t)]
    cz = z_front_in - min(C, 210.0) * 0.52
    return {
        "step": 3, "id": pid, "label": label, "kind": "mdf",
        "shape_type": "bp_div_x_trap",
        "x0": x0, "dx": t, "yz_points": side_yz,
        "cutout_y": cy, "cutout_z": cz, "cutout_d": min(cutout_d, 220.0),
        "expected_size_pgs": [t, B, round(z_front_in - (z_in_0 + t * tan_t), 4)],
        "explode_vec": [0.0, 0.0, 1.0], "explode_dist": 180.0,
        "depends_on": ["P_BASE", "P_REAR"],
        "reference_image": "1.png / 2.png",
        "instruction": "Instale a divisória interna trapezoidal com recorte para o subwoofer.",
    }


def _rect_box(step, pid, label, x, y, z, sx, sy, sz, evec, edist, deps, ref="2.png", inst="Instale o painel."):
    return {
        "step": step, "id": pid, "label": label, "kind": "mdf", "shape_type": "box",
        "origin_pgs": [x, y, z], "size_pgs": [sx, sy, sz], "expected_size_pgs": [sx, sy, sz],
        "explode_vec": evec, "explode_dist": edist, "depends_on": deps,
        "reference_image": ref, "instruction": inst,
    }


def build_bp4_slot(tid, ref_dir, subs, t=18.0):
    B, C = 340.0, 340.0
    slot_w, rf = 55.0, 140.0
    if subs == 1:
        A_r, A_f = 220.0, 260.0
        A = A_r + t + A_f
        F, E, D_ext = A + 2.0 * t, B + 2.0 * t, C + 2.0 * t
        F2 = F - slot_w - t
        x_div = t + A_r
        x_port = F - t - slot_w - t
        parts = [
            _rect_box(1, "P_BASE", "Base Inferior (F × C)", 0, 0, t, F, t, C, [0, -1, 0], 180, []),
            _rect_box(2, "P_REAR", "Tampa Traseira (F × E)", 0, 0, 0, F, E, t, [0, 0, -1], 200, ["P_BASE"]),
            _rect_box(3, "P_SIDE_L", "Lateral Esq (B × C)", 0, t, t, t, B, C, [-1, 0, 0], 200, ["P_BASE", "P_REAR"]),
            _rect_box(3, "P_SIDE_R", "Lateral Dir Estendida (BM × C)", t + A, t, t, t, B + t, C, [1, 0, 0], 200, ["P_BASE", "P_REAR"]),
            _make_bp_div("P_BP_DIV", "Divisória Interna BP4", x_div, B, C, C, t, t + C, "rect", t + B * 0.50, 260.0),
            _rect_box(4, "P_TOP", "Tampo Reduzido (F2 × C)", 0, t + B, t, F2, t, C, [0, 1, 0], 180, ["P_REAR", "P_SIDE_L", "P_BP_DIV"]),
            _rect_box(4, "P_PORT_VF", "Parede Duto Topo (RF × C)", x_port, t + B - rf, t, t, rf, C, [0, 0, 1], 180, ["P_REAR", "P_TOP"]),
            _rect_box(5, "P_FRONT", "Tampa Frontal Fechada (F × E)", 0, 0, t + C, F, E, t, [0, 0, 1], 220, ["P_BASE", "P_SIDE_L", "P_SIDE_R", "P_BP_DIV", "P_TOP", "P_PORT_VF"]),
        ]
        ign = ["P_BP_DIV", "P_PORT_VF"]
    else:
        # 2SUB mirrored around central twin-slot opening
        A_r, A_f = 190.0, 220.0
        A_c = A_r + t + A_f
        A = A_c * 2.0 + t
        F, E, D_ext = A + 2.0 * t, B + 2.0 * t, C + 2.0 * t
        x_cd = t + A_c
        x_div_l = t + A_r
        x_div_r = x_cd + t + A_f
        x_port_l = x_cd - slot_w - t
        x_port_r = x_cd + t + slot_w
        F2_w = t + A_r + t + (A_f - slot_w)
        parts = [
            _rect_box(1, "P_BASE", "Base Inferior (F × C)", 0, 0, t, F, t, C, [0, -1, 0], 180, []),
            _rect_box(2, "P_REAR", "Tampa Traseira (F × E)", 0, 0, 0, F, E, t, [0, 0, -1], 200, ["P_BASE"]),
            _rect_box(3, "P_SIDE_L", "Lateral Esq (B × C)", 0, t, t, t, B, C, [-1, 0, 0], 200, ["P_BASE", "P_REAR"]),
            _rect_box(3, "P_SIDE_R", "Lateral Dir (B × C)", t + A, t, t, t, B, C, [1, 0, 0], 200, ["P_BASE", "P_REAR"]),
            _rect_box(3, "P_CENTER_DIV", "Divisória Central (BM × C)", x_cd, t, t, t, B + t, C, [0, 0, 1], 180, ["P_BASE", "P_REAR"]),
            _make_bp_div("P_BP_DIV_L", "Divisória BP4 Esq", x_div_l, B, C, C, t, t + C, "rect", t + B * 0.50, 260.0),
            _make_bp_div("P_BP_DIV_R", "Divisória BP4 Dir", x_div_r, B, C, C, t, t + C, "rect", t + B * 0.50, 260.0),
            _rect_box(4, "P_TOP_L", "Tampo Esq (F2 × C)", 0, t + B, t, F2_w, t, C, [0, 1, 0], 180, ["P_REAR", "P_SIDE_L", "P_BP_DIV_L"]),
            _rect_box(4, "P_TOP_R", "Tampo Dir (F2 × C)", x_port_r, t + B, t, F2_w, t, C, [0, 1, 0], 180, ["P_REAR", "P_SIDE_R", "P_BP_DIV_R"]),
            _rect_box(4, "P_PORT_VF_L", "Parede Duto Esq (RF × C)", x_port_l, t + B - rf, t, t, rf, C, [0, 0, 1], 180, ["P_REAR", "P_TOP_L"]),
            _rect_box(4, "P_PORT_VF_R", "Parede Duto Dir (RF × C)", x_port_r, t + B - rf, t, t, rf, C, [0, 0, 1], 180, ["P_REAR", "P_TOP_R"]),
            _rect_box(5, "P_FRONT", "Tampa Frontal Fechada (F × E)", 0, 0, t + C, F, E, t, [0, 0, 1], 220, ["P_BASE", "P_SIDE_L", "P_SIDE_R", "P_CENTER_DIV", "P_TOP_L", "P_TOP_R", "P_PORT_VF_L", "P_PORT_VF_R"]),
        ]
        ign = ["P_CENTER_DIV", "P_BP_DIV_L", "P_BP_DIV_R", "P_PORT_VF_L", "P_PORT_VF_R"]
    return {
        "template_id": tid, "reference_dir": ref_dir,
        "dimensions": {"A": A, "B": B, "C": C, "D": C, "t": t, "F": F, "E": E, "D_ext": D_ext},
        "expected_envelope_pgs": [F, E, D_ext],
        "cavity": {"shape_type": "box", "expected_l": round((A * B * C) / 1e6, 4), "ignore_parts": ign},
        "parts": parts,
    }


def build_bp6_slot(tid, ref_dir, subs, t=18.0):
    B, C = 340.0, 340.0
    slot_r, slot_f, r_len, rf_len = 50.0, 55.0, 120.0, 140.0
    if subs == 1:
        A_r, A_f = 240.0, 260.0
        A = A_r + t + A_f
        F, E, D_ext = A + 2.0 * t, B + 2.0 * t, C + 2.0 * t
        x_div = t + A_r
        x_pr = t + slot_r
        x_pf = F - t - slot_f - t
        F2 = x_pf + t - x_pr
        parts = [
            _rect_box(1, "P_BASE", "Base Inferior (F × C)", 0, 0, t, F, t, C, [0, -1, 0], 180, []),
            _rect_box(2, "P_REAR", "Tampa Traseira (F × E)", 0, 0, 0, F, E, t, [0, 0, -1], 200, ["P_BASE"]),
            _rect_box(3, "P_SIDE_L", "Lateral Esq Estendida (BM × C)", 0, t, t, t, B + t, C, [-1, 0, 0], 200, ["P_BASE", "P_REAR"]),
            _rect_box(3, "P_SIDE_R", "Lateral Dir Estendida (BM × C)", t + A, t, t, t, B + t, C, [1, 0, 0], 200, ["P_BASE", "P_REAR"]),
            _make_bp_div("P_BP_DIV", "Divisória Interna BP6", x_div, B, C, C, t, t + C, "rect", t + B * 0.50, 260.0),
            _rect_box(4, "P_TOP", "Tampo Central Reduzido (F2 × C)", x_pr, t + B, t, F2, t, C, [0, 1, 0], 180, ["P_REAR", "P_BP_DIV"]),
            _rect_box(4, "P_PORT_VR", "Parede Duto VR (R × C)", x_pr, t + B - r_len, t, t, r_len, C, [0, 0, 1], 180, ["P_REAR", "P_TOP"]),
            _rect_box(4, "P_PORT_VF", "Parede Duto VF (RF × C)", x_pf, t + B - rf_len, t, t, rf_len, C, [0, 0, 1], 180, ["P_REAR", "P_TOP"]),
            _rect_box(5, "P_FRONT", "Tampa Frontal Fechada (F × E)", 0, 0, t + C, F, E, t, [0, 0, 1], 220, ["P_BASE", "P_SIDE_L", "P_SIDE_R", "P_BP_DIV", "P_TOP", "P_PORT_VR", "P_PORT_VF"]),
        ]
        ign = ["P_BP_DIV", "P_PORT_VR", "P_PORT_VF"]
    else:
        A_r, A_f = 220.0, 230.0
        A_c = A_r + t + A_f
        A = A_c * 2.0 + t
        F, E, D_ext = A + 2.0 * t, B + 2.0 * t, C + 2.0 * t
        x_cd = t + A_c
        x_div_l = t + A_r
        x_div_r = x_cd + t + A_f
        x_pr_l = t + slot_r
        x_pf_l = x_cd - slot_f - t
        x_pf_r = x_cd + t + slot_f
        x_pr_r = F - t - slot_r - t
        F2_w = (x_pf_l + t) - x_pr_l
        parts = [
            _rect_box(1, "P_BASE", "Base Inferior (F × C)", 0, 0, t, F, t, C, [0, -1, 0], 180, []),
            _rect_box(2, "P_REAR", "Tampa Traseira (F × E)", 0, 0, 0, F, E, t, [0, 0, -1], 200, ["P_BASE"]),
            _rect_box(3, "P_SIDE_L", "Lateral Esq (BM × C)", 0, t, t, t, B + t, C, [-1, 0, 0], 200, ["P_BASE", "P_REAR"]),
            _rect_box(3, "P_SIDE_R", "Lateral Dir (BM × C)", t + A, t, t, t, B + t, C, [1, 0, 0], 200, ["P_BASE", "P_REAR"]),
            _rect_box(3, "P_CENTER_DIV", "Divisória Central (BM × C)", x_cd, t, t, t, B + t, C, [0, 0, 1], 180, ["P_BASE", "P_REAR"]),
            _make_bp_div("P_BP_DIV_L", "Divisória BP6 Esq", x_div_l, B, C, C, t, t + C, "rect", t + B * 0.50, 260.0),
            _make_bp_div("P_BP_DIV_R", "Divisória BP6 Dir", x_div_r, B, C, C, t, t + C, "rect", t + B * 0.50, 260.0),
            _rect_box(4, "P_TOP_L", "Tampo Esq (F2 × C)", x_pr_l, t + B, t, F2_w, t, C, [0, 1, 0], 180, ["P_REAR", "P_BP_DIV_L"]),
            _rect_box(4, "P_TOP_R", "Tampo Dir (F2 × C)", x_pf_r, t + B, t, F2_w, t, C, [0, 1, 0], 180, ["P_REAR", "P_BP_DIV_R"]),
            _rect_box(4, "P_PORT_VR_L", "Duto VR Esq", x_pr_l, t + B - r_len, t, t, r_len, C, [0, 0, 1], 180, ["P_REAR", "P_TOP_L"]),
            _rect_box(4, "P_PORT_VF_L", "Duto VF Esq", x_pf_l, t + B - rf_len, t, t, rf_len, C, [0, 0, 1], 180, ["P_REAR", "P_TOP_L"]),
            _rect_box(4, "P_PORT_VF_R", "Duto VF Dir", x_pf_r, t + B - rf_len, t, t, rf_len, C, [0, 0, 1], 180, ["P_REAR", "P_TOP_R"]),
            _rect_box(4, "P_PORT_VR_R", "Duto VR Dir", x_pr_r, t + B - r_len, t, t, r_len, C, [0, 0, 1], 180, ["P_REAR", "P_TOP_R"]),
            _rect_box(5, "P_FRONT", "Tampa Frontal Fechada (F × E)", 0, 0, t + C, F, E, t, [0, 0, 1], 220, ["P_BASE", "P_SIDE_L", "P_SIDE_R", "P_CENTER_DIV", "P_BP_DIV_L", "P_BP_DIV_R", "P_TOP_L", "P_TOP_R"]),
        ]
        ign = ["P_CENTER_DIV", "P_BP_DIV_L", "P_BP_DIV_R", "P_PORT_VR_L", "P_PORT_VF_L", "P_PORT_VR_R", "P_PORT_VF_R"]
    return {
        "template_id": tid, "reference_dir": ref_dir,
        "dimensions": {"A": A, "B": B, "C": C, "D": C, "t": t, "F": F, "E": E, "D_ext": D_ext},
        "expected_envelope_pgs": [F, E, D_ext],
        "cavity": {"shape_type": "box", "expected_l": round((A * B * C) / 1e6, 4), "ignore_parts": ign},
        "parts": parts,
    }


def build_bp_round(tid, ref_dir, order, shape_mode, subs, t=18.0):
    B = 340.0
    C, D = (340.0, 340.0) if shape_mode == "rect" else (240.0, 340.0)
    A_r, A_f = (220.0, 260.0) if subs == 1 else (190.0, 220.0)
    A_c = A_r + t + A_f
    A = A_c if subs == 1 else (A_c * 2.0 + t)
    F, E = A + 2.0 * t, B + 2.0 * t
    parts = []
    if shape_mode == "rect":
        z_front_in = t + C
        D_ext = z_front_in + t
        parts.append(_rect_box(1, "P_BASE", "Base Inferior (F × C)", 0, 0, t, F, t, C, [0, -1, 0], 180, []))
        parts.append(_rect_box(2, "P_REAR", "Tampa Traseira (F × E)", 0, 0, 0, F, E, t, [0, 0, -1], 200, ["P_BASE"]))
        parts.append(_rect_box(3, "P_SIDE_L", "Lateral Esq (B × C)", 0, t, t, t, B, C, [-1, 0, 0], 200, ["P_BASE", "P_REAR"]))
        parts.append(_rect_box(3, "P_SIDE_R", "Lateral Dir (B × C)", t + A, t, t, t, B, C, [1, 0, 0], 200, ["P_BASE", "P_REAR"]))
        top_deps = ["P_REAR", "P_SIDE_L", "P_SIDE_R"]
        ign = []
        if subs == 1:
            parts.append(_make_bp_div("P_BP_DIV", "Divisória Interna", t + A_r, B, C, C, t, z_front_in, "rect", t + B * 0.50))
            top_deps.append("P_BP_DIV"); ign.append("P_BP_DIV")
        else:
            x_cd = t + A_c
            parts.append(_rect_box(3, "P_CENTER_DIV", "Divisória Central", x_cd, t, t, t, B, C, [0, 0, 1], 180, ["P_BASE", "P_REAR"]))
            parts.append(_make_bp_div("P_BP_DIV_L", "Divisória Esq", t + A_r, B, C, C, t, z_front_in, "rect", t + B * 0.50))
            parts.append(_make_bp_div("P_BP_DIV_R", "Divisória Dir", x_cd + t + A_f, B, C, C, t, z_front_in, "rect", t + B * 0.50))
            top_deps += ["P_CENTER_DIV", "P_BP_DIV_L", "P_BP_DIV_R"]; ign += ["P_CENTER_DIV", "P_BP_DIV_L", "P_BP_DIV_R"]
        parts.append(_rect_box(4, "P_TOP", "Tampo Superior (F × C)", 0, t + B, t, F, t, C, [0, 1, 0], 180, top_deps))
        cav = {"shape_type": "box", "expected_l": round((A * B * C) / 1e6, 4), "ignore_parts": ign}
        env = [F, E, D_ext]
    else:
        tan_t = (D - C) / B
        hyp = math.hypot(B, D - C)
        cos_t = B / hyp
        sin_t = (D - C) / hyp
        z_in_0 = t / cos_t
        H = D + t * tan_t
        z_front_in = z_in_0 + H
        D_ext = z_front_in + t
        z_in = lambda y: z_in_0 + y * tan_t
        z_out = lambda y: z_in(y) - t / cos_t
        base_yz = [(0.0, z_in(0.0)), (0.0, z_front_in), (t, z_front_in), (t, z_in(t))]
        rear_yz = [(0.0, 0.0), (0.0, z_in(0.0)), (E, z_in(E)), (E, z_out(E))]
        side_yz = [(t, z_in(t)), (t, z_front_in), (t + B, z_front_in), (t + B, z_in(t + B))]
        top_yz = [(t + B, z_in(t + B)), (t + B, z_front_in), (E, z_front_in), (E, z_in(E))]
        parts.append({"step": 1, "id": "P_BASE", "label": "Base Trapézio", "kind": "mdf", "shape_type": "prism_yz", "x0": 0.0, "dx": F, "yz_points": base_yz, "expected_size_pgs": [F, t, round(z_front_in - z_in(0.0), 4)], "explode_vec": [0, -1, 0], "explode_dist": 180, "depends_on": [], "reference_image": "2.png", "instruction": "Posicione a BASE trapezoidal."})
        parts.append({"step": 2, "id": "P_REAR", "label": "Traseira Inclinada", "kind": "mdf", "shape_type": "prism_yz", "x0": 0.0, "dx": F, "yz_points": rear_yz, "expected_size_pgs": [F, E, round(z_in(E), 4)], "explode_vec": [0, 0, -1], "explode_dist": 200, "depends_on": ["P_BASE"], "reference_image": "2.png", "instruction": "Fixe a TRASEIRA inclinada."})
        parts.append({"step": 3, "id": "P_SIDE_L", "label": "Lateral Esq Trapézio", "kind": "mdf", "shape_type": "prism_yz", "x0": 0.0, "dx": t, "yz_points": side_yz, "expected_size_pgs": [t, B, round(z_front_in - z_in(t), 4)], "explode_vec": [-1, 0, 0], "explode_dist": 200, "depends_on": ["P_BASE", "P_REAR"], "reference_image": "2.png", "instruction": "Fixe a lateral esquerda."})
        parts.append({"step": 3, "id": "P_SIDE_R", "label": "Lateral Dir Trapézio", "kind": "mdf", "shape_type": "prism_yz", "x0": t + A, "dx": t, "yz_points": side_yz, "expected_size_pgs": [t, B, round(z_front_in - z_in(t), 4)], "explode_vec": [1, 0, 0], "explode_dist": 200, "depends_on": ["P_BASE", "P_REAR"], "reference_image": "2.png", "instruction": "Fixe a lateral direita."})
        top_deps = ["P_REAR", "P_SIDE_L", "P_SIDE_R"]
        ign = []
        if subs == 1:
            parts.append(_make_bp_div("P_BP_DIV", "Divisória Interna Trapézio", t + A_r, B, C, D, t, z_front_in, "trap", t + B * 0.50))
            top_deps.append("P_BP_DIV"); ign.append("P_BP_DIV")
        else:
            x_cd = t + A_c
            parts.append({"step": 3, "id": "P_CENTER_DIV", "label": "Divisória Central Trapézio", "kind": "mdf", "shape_type": "prism_yz", "x0": x_cd, "dx": t, "yz_points": side_yz, "expected_size_pgs": [t, B, round(z_front_in - z_in(t), 4)], "explode_vec": [0, 0, 1], "explode_dist": 180, "depends_on": ["P_BASE", "P_REAR"], "reference_image": "2.png", "instruction": "Fixe a divisória central."})
            parts.append(_make_bp_div("P_BP_DIV_L", "Divisória Esq Trapézio", t + A_r, B, C, D, t, z_front_in, "trap", t + B * 0.50))
            parts.append(_make_bp_div("P_BP_DIV_R", "Divisória Dir Trapézio", x_cd + t + A_f, B, C, D, t, z_front_in, "trap", t + B * 0.50))
            top_deps += ["P_CENTER_DIV", "P_BP_DIV_L", "P_BP_DIV_R"]; ign += ["P_CENTER_DIV", "P_BP_DIV_L", "P_BP_DIV_R"]
        parts.append({"step": 4, "id": "P_TOP", "label": "Tampo Trapezoidal", "kind": "mdf", "shape_type": "prism_yz", "x0": 0.0, "dx": F, "yz_points": top_yz, "expected_size_pgs": [F, t, round(z_front_in - z_in(t + B), 4)], "explode_vec": [0, round(cos_t, 4), round(sin_t + 0.08, 4)], "explode_dist": 180, "depends_on": top_deps, "reference_image": "2.png", "instruction": "Desça o TAMPO na diagonal."})
        cav = {"shape_type": "prism_yz", "x0": t, "dx": A, "yz_points": side_yz, "expected_l": round((A * B * 0.5 * (C + D)) / 1e6, 4), "ignore_parts": ign}
        env = [round(F, 4), round(E, 4), round(D_ext, 4)]

    # Front baffle with circular port cutouts (BP4: 1 per chamber; BP6: 2 per chamber)
    cy = t + B * 0.50
    port_xs = []
    if subs == 1:
        port_xs.append(t + A_r + t + A_f * 0.50)
        if order == 6:
            port_xs.append(t + A_r * 0.50)
    else:
        x_cd = t + A_c
        port_xs.append(t + A_r + t + A_f * 0.50)
        port_xs.append(x_cd + t + A_f * 0.50)
        if order == 6:
            port_xs.append(t + A_r * 0.50)
            port_xs.append(x_cd + t + A_f + t + A_r * 0.50)
    cutouts = [{"cx": round(px, 2), "cy": round(cy, 2), "d": 100.0} for px in port_xs]
    f_deps = ["P_BASE", "P_SIDE_L", "P_SIDE_R", "P_TOP"] + (["P_CENTER_DIV"] if subs == 2 else [])
    parts.append({
        "step": 5, "id": "P_FRONT", "label": f"Baffle Frontal BP{order} c/ Duto(s) Redondo(s)",
        "kind": "mdf", "shape_type": "baffle_multi_circle_cut",
        "origin_pgs": [0.0, 0.0, z_front_in], "size_pgs": [F, E, t], "expected_size_pgs": [F, E, t],
        "cutouts": cutouts, "explode_vec": [0, 0, 1], "explode_dist": 220, "depends_on": f_deps,
        "reference_image": "4.png", "instruction": "Feche a frente com o baffle furado para os dutos.",
    })
    for idx, px in enumerate(port_xs, 1):
        parts.append({
            "step": 6, "id": f"P_PORT_{idx}", "label": f"Duto Redondo #{idx}",
            "kind": "port", "shape_type": "hollow_tube",
            "tube_geom": {"cx": round(px, 2), "cy": round(cy, 2), "z_front_face": D_ext, "outer_d": 100.0, "wall_t": 4.0, "length": 130.0, "flange_d": 116.0, "flange_t": 4.0, "bore_clearance": 0.5},
            "expected_size_pgs": [116.0, 116.0, 134.0],
            "explode_vec": [0, 0, 1], "explode_dist": 230, "depends_on": ["P_FRONT"],
            "reference_image": "4.png / 5.png", "instruction": "Insira o duto redondo até assentar a flange.",
        })
    return {
        "template_id": tid, "reference_dir": ref_dir,
        "dimensions": {"A": A, "B": B, "C": C, "D": D, "t": t, "F": F, "E": E, "D_ext": round(D_ext, 4)},
        "expected_envelope_pgs": env, "cavity": cav, "parts": parts,
    }


def all_bandpass_specs():
    return [
        # 03_BANDPASS_4_ORDEM (6)
        build_bp4_slot("29_bp4_slot_rect_1sub", "03_BANDPASS_4_ORDEM/DutoQuadrado/Retangulo/1SUB/NORMAL", 1),
        build_bp4_slot("30_bp4_slot_rect_2sub", "03_BANDPASS_4_ORDEM/DutoQuadrado/Retangulo/2SUB/NORMAL", 2),
        build_bp_round("31_bp4_round_rect_1sub", "03_BANDPASS_4_ORDEM/DutoRedondo/Retangulo/1SUB/NORMAL", 4, "rect", 1),
        build_bp_round("32_bp4_round_rect_2sub", "03_BANDPASS_4_ORDEM/DutoRedondo/Retangulo/2SUB/NORMAL", 4, "rect", 2),
        build_bp_round("33_bp4_round_trap_1sub", "03_BANDPASS_4_ORDEM/DutoRedondo/Trapezio/1SUB/NORMAL", 4, "trap", 1),
        build_bp_round("34_bp4_round_trap_2sub", "03_BANDPASS_4_ORDEM/DutoRedondo/Trapezio/2SUB/NORMAL", 4, "trap", 2),
        # 04_BANDPASS_6_ORDEM_PARALELO (6)
        build_bp6_slot("35_bp6_slot_rect_1sub", "04_BANDPASS_6_ORDEM_PARALELO/DutoQuadrado/Retangulo/1SUB/NORMAL", 1),
        build_bp6_slot("36_bp6_slot_rect_2sub", "04_BANDPASS_6_ORDEM_PARALELO/DutoQuadrado/Retangulo/2SUB/NORMAL", 2),
        build_bp_round("37_bp6_round_rect_1sub", "04_BANDPASS_6_ORDEM_PARALELO/DutoRedondo/Retangulo/1SUB/NORMAL", 6, "rect", 1),
        build_bp_round("38_bp6_round_rect_2sub", "04_BANDPASS_6_ORDEM_PARALELO/DutoRedondo/Retangulo/2SUB/NORMAL", 6, "rect", 2),
        build_bp_round("39_bp6_round_trap_1sub", "04_BANDPASS_6_ORDEM_PARALELO/DutoRedondo/Trapezio/1SUB/NORMAL", 6, "trap", 1),
        build_bp_round("40_bp6_round_trap_2sub", "04_BANDPASS_6_ORDEM_PARALELO/DutoRedondo/Trapezio/2SUB/NORMAL", 6, "trap", 2),
    ]
