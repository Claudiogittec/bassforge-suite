# -*- coding: utf-8 -*-
"""
Template 01: 01_CAIXA_SELADA / Retangulo / 1SUB / NORMAL
Exact reproduction of the 6 MDF cutting molds in:
  C:\\Users\\Dinalli\\Desktop\\BassForge\\IMAGENS\\01_CAIXA_SELADA\\Retangulo\\1SUB\\NORMAL\\1.png..5.png

Mold rules (from 1.png & 2.png):
  - F = A + 2t  (external width)
  - E = B + 2t  (external height)
  - D_ext = C + 2t (external depth)
  - BASE & TOP: F x C x t (sitting between REAR and FRONT, z in [t, t+C])
  - SIDES (L/R): C x B x t (sitting between BASE/TOP and REAR/FRONT)
  - REAR: F x E x t (full external back cover, z in [0, t])
  - FRONT: F x E x t with circular cutout (full external front cover, z in [t+C, C+2t])
"""


def build_sealed_rect_1sub_normal_spec(
    A=500.0,
    B=340.0,
    C=240.0,
    t=18.0,
    cutout_d=280.0,
    driver_outer_d=312.0,
    driver_depth=145.0,
    cx_ratio=0.38,
    cy_ratio=0.50,
    flange_thick=12.0,
):
    F = A + 2.0 * t
    E = B + 2.0 * t
    D_ext = C + 2.0 * t

    cx = round(t + A * float(cx_ratio), 2)
    cy = round(t + B * float(cy_ratio), 2)

    return {
        "template_id": "01_sealed_rect_1sub_normal",
        "reference_dir": "01_CAIXA_SELADA/Retangulo/1SUB/NORMAL",
        "dimensions": {"A": A, "B": B, "C": C, "t": t},
        "driver": {
            "cutout_d": cutout_d,
            "driver_outer_d": driver_outer_d,
            "driver_depth": driver_depth,
            "cx_ratio": cx_ratio,
            "cy_ratio": cy_ratio,
            "cx_mm": cx,
            "cy_mm": cy,
            "mounting": "normal",
        },
        "parts": [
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
                "instruction": "Encaixe as duas LATERAIS (C × B) sobre a BASE e encostadas na TRASEIRA.",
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
                "instruction": "Encaixe as duas LATERAIS (C × B) sobre a BASE e encostadas na TRASEIRA.",
            },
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
                "depends_on": ["P_REAR", "P_SIDE_L", "P_SIDE_R"],
                "reference_image": "3.png",
                "instruction": "Feche o topo com o TAMPO (F × C) apoiado nas duas LATERAIS e faceado com a TRASEIRA.",
            },
            {
                "step": 5,
                "id": "P_FRONT",
                "label": "Baffle Frontal c/ Furo (F × E)",
                "kind": "mdf",
                "shape_type": "baffle_circle_cut",
                "origin_pgs": [0.0, 0.0, t + C],
                "size_pgs": [F, E, t],
                "expected_size_pgs": [F, E, t],
                "cutout": {"cx": cx, "cy": cy, "d": cutout_d},
                "explode_vec": [0.0, 0.0, 1.0],
                "explode_dist": 220.0,
                "depends_on": ["P_BASE", "P_SIDE_L", "P_SIDE_R", "P_TOP"],
                "reference_image": "4.png",
                "instruction": "Feche a frente com o BAFFLE INTEIRIÇO (F × E) vedando BASE, LATERAIS e TAMPO.",
            },
            {
                "step": 6,
                "id": "P_DRIVER_MOCK",
                "label": "Subwoofer (Envelope Físico)",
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
                },
                "expected_size_pgs": [
                    driver_outer_d,
                    driver_outer_d,
                    driver_depth + flange_thick,
                ],
                "explode_vec": [0.0, 0.0, 1.0],
                "explode_dist": 260.0,
                "depends_on": ["P_FRONT"],
                "reference_image": "5.png",
                "instruction": "Insira o subwoofer pelo recorte frontal até assentar a flange na face externa do BAFFLE.",
            },
        ],
    }
