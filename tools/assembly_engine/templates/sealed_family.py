# -*- coding: utf-8 -*-
"""
Unified factory for all 8 variants of 01_CAIXA_SELADA:
  - Retangulo / 1SUB  / NORMAL & INVERTIDA
  - Retangulo / 2SUBS / NORMAL & INVERTIDA
  - Trapezio  / 1SUB  / NORMAL & INVERTIDA
  - Trapezio  / 2SUBS / NORMAL & INVERTIDA

Exact mold reproduction from C:\\Users\\Dinalli\\Desktop\\BassForge\\IMAGENS\\01_CAIXA_SELADA\\
"""
import math


def build_sealed_spec(
    shape_mode="rect",
    subs=1,
    mounting="normal",
    A=None,
    B=340.0,
    C=None,
    D=None,
    t=18.0,
    cutout_d=280.0,
    driver_outer_d=312.0,
    driver_depth=145.0,
    flange_thick=12.0,
):
    if shape_mode not in ("rect", "trap"):
        raise ValueError(f"Unsupported shape_mode: {shape_mode}")
    if subs not in (1, 2):
        raise ValueError(f"Unsupported subs count: {subs}")
    if mounting not in ("normal", "inverted"):
        raise ValueError(f"Unsupported mounting: {mounting}")

    if A is None:
        A = 500.0 if subs == 1 else 820.0
    if shape_mode == "rect":
        C = 240.0 if C is None else float(C)
        D = C
    else:
        C = 190.0 if C is None else float(C)
        D = 290.0 if D is None else float(D)

    A = float(A)
    B = float(B)
    C = float(C)
    D = float(D)
    t = float(t)
    F = A + 2.0 * t
    E = B + 2.0 * t

    idx_map = {
        ("rect", 1, "normal"): ("01_sealed_rect_1sub_normal", "01_CAIXA_SELADA/Retangulo/1SUB/NORMAL"),
        ("rect", 1, "inverted"): ("02_sealed_rect_1sub_inverted", "01_CAIXA_SELADA/Retangulo/1SUB/INVERTIDA"),
        ("rect", 2, "normal"): ("03_sealed_rect_2sub_normal", "01_CAIXA_SELADA/Retangulo/2SUBS/NORMAL"),
        ("rect", 2, "inverted"): ("04_sealed_rect_2sub_inverted", "01_CAIXA_SELADA/Retangulo/2SUBS/INVERTIDA"),
        ("trap", 1, "normal"): ("05_sealed_trap_1sub_normal", "01_CAIXA_SELADA/Trapezio/1SUB/NORMAL"),
        ("trap", 1, "inverted"): ("06_sealed_trap_1sub_inverted", "01_CAIXA_SELADA/Trapezio/1SUB/INVERTIDA"),
        ("trap", 2, "normal"): ("07_sealed_trap_2sub_normal", "01_CAIXA_SELADA/Trapezio/2SUBS/NORMAL"),
        ("trap", 2, "inverted"): ("08_sealed_trap_2sub_inverted", "01_CAIXA_SELADA/Trapezio/2SUBS/INVERTIDA"),
    }
    template_id, ref_dir = idx_map[(shape_mode, subs, mounting)]

    # Subwoofer cutout positions
    cy = round(t + B * 0.50, 2)
    if subs == 1:
        cx_list = [round(t + A * 0.38, 2)]
        a_cam = A
    else:
        a_cam = (A - t) / 2.0
        cx_list = [
            round(t + a_cam * 0.50, 2),
            round(t + a_cam + t + a_cam * 0.50, 2),
        ]

    cutouts = [{"cx": cx, "cy": cy, "d": float(cutout_d)} for cx in cx_list]
    driver_total_z = float(driver_depth) if mounting == "inverted" else (float(driver_depth) + float(flange_thick))

    if shape_mode == "rect":
        D_ext = C + 2.0 * t
        z_front_in = t + C
        parts = [
            {
                "step": 1,
                "id": "P_BASE",
                "label": "Base Inferior (F × C)",
                "kind": "mdf",
                "shape_type": "box",
                "origin_pgs": [0.0, 0.0, t],
                "size_pgs": [F, t, C],
                "expected_size_pgs": [F, t, C],
                "explode_vec": [0.0, -1.0, 0.0],
                "explode_dist": 180.0,
                "depends_on": [],
                "reference_image": "1.png / 2.png",
                "instruction": "Posicione a BASE (F × C) como referência de piso da montagem.",
            },
            {
                "step": 2,
                "id": "P_REAR",
                "label": "Tampa Traseira (F × E)",
                "kind": "mdf",
                "shape_type": "box",
                "origin_pgs": [0.0, 0.0, 0.0],
                "size_pgs": [F, E, t],
                "expected_size_pgs": [F, E, t],
                "explode_vec": [0.0, 0.0, -1.0],
                "explode_dist": 200.0,
                "depends_on": ["P_BASE"],
                "reference_image": "2.png",
                "instruction": "Cole e parafuse a TRASEIRA inteiriça (F × E) contra a borda traseira da BASE.",
            },
            {
                "step": 3,
                "id": "P_SIDE_L",
                "label": "Lateral Esquerda (C × B)",
                "kind": "mdf",
                "shape_type": "box",
                "origin_pgs": [0.0, t, t],
                "size_pgs": [t, B, C],
                "expected_size_pgs": [t, B, C],
                "explode_vec": [-1.0, 0.0, 0.0],
                "explode_dist": 200.0,
                "depends_on": ["P_BASE", "P_REAR"],
                "reference_image": "2.png / 3.png",
                "instruction": "Encaixe as laterais (C × B) sobre a BASE e encostadas na TRASEIRA.",
            },
            {
                "step": 3,
                "id": "P_SIDE_R",
                "label": "Lateral Direita (C × B)",
                "kind": "mdf",
                "shape_type": "box",
                "origin_pgs": [t + A, t, t],
                "size_pgs": [t, B, C],
                "expected_size_pgs": [t, B, C],
                "explode_vec": [1.0, 0.0, 0.0],
                "explode_dist": 200.0,
                "depends_on": ["P_BASE", "P_REAR"],
                "reference_image": "2.png / 3.png",
                "instruction": "Encaixe as laterais (C × B) sobre a BASE e encostadas na TRASEIRA.",
            },
        ]
        top_deps = ["P_REAR", "P_SIDE_L", "P_SIDE_R"]
        front_deps = ["P_BASE", "P_SIDE_L", "P_SIDE_R", "P_TOP"]
        if subs == 2:
            parts.append(
                {
                    "step": 3,
                    "id": "P_CENTER_DIV",
                    "label": "Divisória Central (C × B)",
                    "kind": "mdf",
                    "shape_type": "box",
                    "origin_pgs": [t + a_cam, t, t],
                    "size_pgs": [t, B, C],
                    "expected_size_pgs": [t, B, C],
                    "explode_vec": [0.0, 0.0, 1.0],
                    "explode_dist": 180.0,
                    "depends_on": ["P_BASE", "P_REAR"],
                    "reference_image": "1.png / 2.png",
                    "instruction": "Fixe a divisória central (C × B) dividindo as duas câmaras seladas.",
                }
            )
            top_deps.append("P_CENTER_DIV")
            front_deps.append("P_CENTER_DIV")

        parts.append(
            {
                "step": 4,
                "id": "P_TOP",
                "label": "Tampo Superior (F × C)",
                "kind": "mdf",
                "shape_type": "box",
                "origin_pgs": [0.0, t + B, t],
                "size_pgs": [F, t, C],
                "expected_size_pgs": [F, t, C],
                "explode_vec": [0.0, 1.0, 0.0],
                "explode_dist": 180.0,
                "depends_on": top_deps,
                "reference_image": "3.png",
                "instruction": "Feche o topo com o TAMPO (F × C) apoiado nas laterais e faceado com a TRASEIRA.",
            }
        )
        parts.append(
            {
                "step": 5,
                "id": "P_FRONT",
                "label": f"Baffle Frontal c/ {subs} Furo(s) (F × E)",
                "kind": "mdf",
                "shape_type": "baffle_multi_circle_cut",
                "origin_pgs": [0.0, 0.0, z_front_in],
                "size_pgs": [F, E, t],
                "expected_size_pgs": [F, E, t],
                "cutouts": cutouts,
                "explode_vec": [0.0, 0.0, 1.0],
                "explode_dist": 220.0,
                "depends_on": front_deps,
                "reference_image": "4.png",
                "instruction": "Feche a frente com o BAFFLE INTEIRIÇO (F × E) vedando todas as bordas.",
            }
        )
        cavity_spec = None
        expected_env = [F, E, D_ext]
    else:
        # Trapezoidal geometry matching 01_CAIXA_SELADA/Trapezio/*/1.png..3.png
        tan_t = (D - C) / B
        hyp = math.hypot(B, D - C)
        cos_t = B / hyp
        z_in_0 = t / cos_t
        H = D + t * tan_t
        z_front_in = z_in_0 + H
        D_ext = z_front_in + t

        def z_in(y):
            return z_in_0 + y * tan_t

        def z_out(y):
            return z_in(y) - t / cos_t

        base_yz = [(0.0, z_in(0.0)), (0.0, z_front_in), (t, z_front_in), (t, z_in(t))]
        rear_yz = [(0.0, 0.0), (0.0, z_in(0.0)), (E, z_in(E)), (E, z_out(E))]
        side_yz = [(t, z_in(t)), (t, z_front_in), (t + B, z_front_in), (t + B, z_in(t + B))]
        top_yz = [(t + B, z_in(t + B)), (t + B, z_front_in), (E, z_front_in), (E, z_in(E))]

        base_bbox_z = round(z_front_in - z_in(0.0), 4)
        rear_bbox_z = round(z_in(E) - 0.0, 4)
        side_bbox_z = round(z_front_in - z_in(t), 4)
        top_bbox_z = round(z_front_in - z_in(t + B), 4)

        parts = [
            {
                "step": 1,
                "id": "P_BASE",
                "label": f"Base Inferior Chanfrada (F × H={H:.1f})",
                "kind": "mdf",
                "shape_type": "prism_yz",
                "x0": 0.0,
                "dx": F,
                "yz_points": base_yz,
                "expected_size_pgs": [F, t, base_bbox_z],
                "explode_vec": [0.0, -1.0, 0.0],
                "explode_dist": 180.0,
                "depends_on": [],
                "reference_image": "1.png / 2.png",
                "instruction": "Posicione a BASE trapezoidal (F × H) com o chanfro voltado para trás.",
            },
            {
                "step": 2,
                "id": "P_REAR",
                "label": f"Tampa Traseira Inclinada (F × J={E / cos_t:.1f})",
                "kind": "mdf",
                "shape_type": "prism_yz",
                "x0": 0.0,
                "dx": F,
                "yz_points": rear_yz,
                "expected_size_pgs": [F, E, rear_bbox_z],
                "explode_vec": [0.0, 0.0, -1.0],
                "explode_dist": 200.0,
                "depends_on": ["P_BASE"],
                "reference_image": "2.png",
                "instruction": "Cole a TRASEIRA inclinada (F × J) faceada no chanfro traseiro da BASE.",
            },
            {
                "step": 3,
                "id": "P_SIDE_L",
                "label": f"Lateral Esquerda Trapézio (C={C:.0f}/D={D:.0f} × B)",
                "kind": "mdf",
                "shape_type": "prism_yz",
                "x0": 0.0,
                "dx": t,
                "yz_points": side_yz,
                "expected_size_pgs": [t, B, side_bbox_z],
                "explode_vec": [-1.0, 0.0, 0.0],
                "explode_dist": 200.0,
                "depends_on": ["P_BASE", "P_REAR"],
                "reference_image": "2.png / 3.png",
                "instruction": "Encaixe as laterais trapezoidais (C/D × B) sobre a BASE e contra a TRASEIRA.",
            },
            {
                "step": 3,
                "id": "P_SIDE_R",
                "label": f"Lateral Direita Trapézio (C={C:.0f}/D={D:.0f} × B)",
                "kind": "mdf",
                "shape_type": "prism_yz",
                "x0": t + A,
                "dx": t,
                "yz_points": side_yz,
                "expected_size_pgs": [t, B, side_bbox_z],
                "explode_vec": [1.0, 0.0, 0.0],
                "explode_dist": 200.0,
                "depends_on": ["P_BASE", "P_REAR"],
                "reference_image": "2.png / 3.png",
                "instruction": "Encaixe as laterais trapezoidais (C/D × B) sobre a BASE e contra a TRASEIRA.",
            },
        ]
        top_deps = ["P_REAR", "P_SIDE_L", "P_SIDE_R"]
        front_deps = ["P_BASE", "P_SIDE_L", "P_SIDE_R", "P_TOP"]
        if subs == 2:
            parts.append(
                {
                    "step": 3,
                    "id": "P_CENTER_DIV",
                    "label": f"Divisória Central Trapézio (C={C:.0f}/D={D:.0f} × B)",
                    "kind": "mdf",
                    "shape_type": "prism_yz",
                    "x0": t + a_cam,
                    "dx": t,
                    "yz_points": side_yz,
                    "expected_size_pgs": [t, B, side_bbox_z],
                    "explode_vec": [0.0, 0.0, 1.0],
                    "explode_dist": 180.0,
                    "depends_on": ["P_BASE", "P_REAR"],
                    "reference_image": "1.png / 2.png",
                    "instruction": "Fixe a divisória central trapezoidal dividindo as duas câmaras seladas.",
                }
            )
            top_deps.append("P_CENTER_DIV")
            front_deps.append("P_CENTER_DIV")

        parts.append(
            {
                "step": 4,
                "id": "P_TOP",
                "label": f"Tampo Superior Chanfrado (F × C={C:.0f})",
                "kind": "mdf",
                "shape_type": "prism_yz",
                "x0": 0.0,
                "dx": F,
                "yz_points": top_yz,
                "expected_size_pgs": [F, t, top_bbox_z],
                "explode_vec": [0.0, round(cos_t, 4), round((D - C) / hyp, 4)],
                "explode_dist": 180.0,
                "depends_on": top_deps,
                "reference_image": "3.png",
                "instruction": "Feche o topo com o TAMPO (F × C) alinhado ao chanfro da TRASEIRA inclinada.",
            }
        )
        parts.append(
            {
                "step": 5,
                "id": "P_FRONT",
                "label": f"Baffle Frontal c/ {subs} Furo(s) (F × E)",
                "kind": "mdf",
                "shape_type": "baffle_multi_circle_cut",
                "origin_pgs": [0.0, 0.0, z_front_in],
                "size_pgs": [F, E, t],
                "expected_size_pgs": [F, E, t],
                "cutouts": cutouts,
                "explode_vec": [0.0, 0.0, 1.0],
                "explode_dist": 220.0,
                "depends_on": front_deps,
                "reference_image": "4.png",
                "instruction": "Feche a frente com o BAFFLE INTEIRIÇO (F × E) vedando BASE, LATERAIS e TAMPO.",
            }
        )
        # Free internal cavity (full trapezoidal volume; divider overlap checked separately)
        cavity_spec = {
            "shape_type": "prism_yz",
            "x0": t,
            "dx": A,
            "yz_points": side_yz,
            "expected_l": round((A * B * 0.5 * (C + D)) / 1e6, 4),
            "ignore_parts": ["P_CENTER_DIV"] if subs == 2 else [],
        }
        expected_env = [round(F, 4), round(E, 4), round(D_ext, 4)]

    # Step 6: Subwoofer physical envelope(s)
    for idx, cx in enumerate(cx_list, start=1):
        pid = "P_DRIVER_MOCK" if subs == 1 else f"P_DRIVER_{idx}"
        lbl = (
            f"Subwoofer ({'Normal' if mounting == 'normal' else 'Invertida'})"
            if subs == 1
            else f"Subwoofer #{idx} ({'Normal' if mounting == 'normal' else 'Invertida'})"
        )
        parts.append(
            {
                "step": 6,
                "id": pid,
                "label": lbl,
                "kind": "driver",
                "shape_type": "driver_envelope",
                "driver_geom": {
                    "cx": cx,
                    "cy": cy,
                    "z_front_face": D_ext,
                    "outer_d": driver_outer_d,
                    "cutout_d": cutout_d,
                    "depth": driver_depth,
                    "flange_thick": flange_thick,
                    "basket_clearance": 0.5,
                    "mounting": mounting,
                },
                "expected_size_pgs": [
                    float(driver_outer_d),
                    float(driver_outer_d),
                    round(driver_total_z, 4),
                ],
                "explode_vec": [0.0, 0.0, 1.0],
                "explode_dist": 260.0,
                "depends_on": ["P_FRONT"],
                "reference_image": "5.png",
                "instruction": (
                    "Insira o subwoofer pela frente assentando a flange no BAFFLE."
                    if mounting == "normal"
                    else "Assente o subwoofer invertido (ímã para fora) sobre a face externa do BAFFLE."
                ),
            }
        )

    spec = {
        "template_id": template_id,
        "reference_dir": ref_dir,
        "dimensions": {
            "shape_mode": shape_mode,
            "subs": subs,
            "mounting": mounting,
            "A": A,
            "B": B,
            "C": C,
            "D": D,
            "t": t,
            "F": round(F, 4),
            "E": round(E, 4),
            "D_ext": round(D_ext, 4),
        },
        "expected_envelope_pgs": expected_env,
        "parts": parts,
    }
    if cavity_spec is not None:
        spec["cavity"] = cavity_spec
    return spec


def all_sealed_specs():
    specs = []
    for shape_mode in ("rect", "trap"):
        for subs in (1, 2):
            for mounting in ("normal", "inverted"):
                specs.append(build_sealed_spec(shape_mode=shape_mode, subs=subs, mounting=mounting))
    return specs
