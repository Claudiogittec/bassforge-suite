# -*- coding: utf-8 -*-
"""
BassForge Assembly Engine v1.0 — Simulator Project -> FreeCAD Bridge
Maps a real BassForge project JSON to the exact proven reference template,
builds real B-Rep solids in FreeCAD 1.1.4 / OpenCASCADE, executes P-01..P-05,
and blocks assembly instructions / exploded export if any proof fails.

Usage:
  BF_PROJECT_JSON=proj.json BF_ASM_OUT=dir freecadcmd.exe tools/assembly_engine/project_to_assembly.py
"""
import json
import os
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from engine import run_assembly_spec
from templates.sealed_family import build_sealed_spec
from templates.vented_family import (
    build_vented_round,
    build_vented_shared_round,
    build_vented_shared_slot_v,
    build_vented_slot_h,
    build_vented_slot_v,
    build_vented_tri,
)
from templates.bandpass_family import build_bp4_slot, build_bp6_slot, build_bp_round
from templates.planar_freeair_family import build_free_air, build_planar_sq, build_planar_tri


def project_to_spec(proj):
    ac = proj.get("acoustics") or {}
    dims = proj.get("dimensions") or {}
    dr = proj.get("driver") or {}

    box_type = str(ac.get("boxType") or "sealed").lower()
    shape_raw = str(dims.get("shape") or ac.get("shape") or "rectangular").lower()
    shape_mode = "trap" if shape_raw.startswith("trap") else "rect"
    subs = 2 if int(ac.get("driverQty") or dr.get("qty") or 1) >= 2 else 1
    mounting = "inverted" if str(ac.get("mountMode") or "normal").lower() == "inverted" else "normal"
    port_type = str(ac.get("portType") or "round").lower()

    t = float(dims.get("t") or 18.0)
    A = float(dims.get("A") or (500.0 if subs == 1 else 820.0))
    B = float(dims.get("B") or 340.0)
    C = float(dims.get("C_top") or dims.get("C") or 240.0)
    D = float(dims.get("D_bot") or dims.get("D") or C)

    cutout_d = float(dr.get("cutout_d") or dr.get("cutoutMm") or 280.0)
    outer_d = float(dr.get("driver_outer_d") or dr.get("outerDiaMm") or (cutout_d + 32.0))
    depth = float(dr.get("driver_depth") or dr.get("depthMm") or 145.0)

    if box_type == "sealed":
        return build_sealed_spec(
            shape_mode=shape_mode,
            subs=subs,
            mounting=mounting,
            A=A,
            B=B,
            C=C,
            D=D,
            t=t,
            cutout_d=cutout_d,
            driver_outer_d=outer_d,
            driver_depth=depth,
        )
    if box_type == "bass-reflex":
        if port_type in ("slot_h", "horizontal"):
            return build_vented_slot_h(f"proj_br_slot_h_{shape_mode}_{subs}sub", "02_CAIXA_DUTADA/Duto_Quadrado/Horizontal", shape_mode, subs, t=t)
        if port_type in ("slot_v", "vertical"):
            return build_vented_slot_v(f"proj_br_slot_v_{shape_mode}_{subs}sub", "02_CAIXA_DUTADA/Duto_Quadrado/Vertical", shape_mode, subs, t=t)
        if port_type == "triangle":
            return build_vented_tri(f"proj_br_tri_{shape_mode}_{subs}sub", "02_CAIXA_DUTADA/Duto_Triangulo", shape_mode, subs, t=t)
        if port_type == "shared_round":
            return build_vented_shared_round(f"proj_br_shared_round_{shape_mode}", "02_CAIXA_DUTADA/Duto_Unico/Duto_unico_Redondo", shape_mode, t=t)
        if port_type == "shared_slot_v":
            return build_vented_shared_slot_v(f"proj_br_shared_slot_v_{shape_mode}", "02_CAIXA_DUTADA/Duto_Unico/Duto_Unico_Vertical", shape_mode, t=t)
        return build_vented_round(f"proj_br_round_{shape_mode}_{subs}sub", "02_CAIXA_DUTADA/Duto_Redondo", shape_mode, subs, t=t)
    if box_type == "bp4":
        if port_type in ("slot_wall", "slot_top", "square"):
            return build_bp4_slot(f"proj_bp4_slot_{subs}sub", "03_BANDPASS_4_ORDEM/DutoQuadrado", subs, t=t)
        return build_bp_round(f"proj_bp4_round_{shape_mode}_{subs}sub", "03_BANDPASS_4_ORDEM/DutoRedondo", 4, shape_mode, subs, t=t)
    if box_type == "bp6":
        if port_type in ("slot_wall", "slot_top", "square"):
            return build_bp6_slot(f"proj_bp6_slot_{subs}sub", "04_BANDPASS_6_ORDEM_PARALELO/DutoQuadrado", subs, t=t)
        return build_bp_round(f"proj_bp6_round_{shape_mode}_{subs}sub", "04_BANDPASS_6_ORDEM_PARALELO/DutoRedondo", 6, shape_mode, subs, t=t)
    if box_type == "planar":
        if port_type == "triangle":
            return build_planar_tri(f"proj_planar_tri_{shape_mode}_{subs}sub", "07_BAFFLE_PLANAR_HORN_TRIANGULO", shape_mode, subs, t=t)
        return build_planar_sq(f"proj_planar_sq_{shape_mode}_{subs}sub", "06_BAFFLE_PLANAR_HORN_QUADRADO", shape_mode, subs, t=t)
    if box_type == "free-air":
        return build_free_air(f"proj_free_air_{subs}sub", "08_BAFFLE_INFINITO_FREE_AIR", subs, t=t)
    raise ValueError(f"Unsupported boxType: {box_type}")


def main():
    proj_path = os.environ.get("BF_PROJECT_JSON")
    out_dir = os.environ.get("BF_ASM_OUT") or os.path.join(SCRIPT_DIR, "reports", "bridge_out")
    report_path = os.environ.get("BF_ASM_REPORT") or os.path.join(out_dir, "bridge_proof.json")
    if not proj_path or not os.path.isfile(proj_path):
        raise FileNotFoundError(f"BF_PROJECT_JSON not found: {proj_path}")
    with open(proj_path, "r", encoding="utf-8") as fh:
        proj = json.load(fh)
    spec = project_to_spec(proj)
    report = run_assembly_spec(spec, out_dir, report_path, explode_ratio=0.45)
    print(json.dumps({
        "template_id": report["template_id"],
        "status": report["status"],
        "all_proofs_passed": report["all_proofs_passed"],
        "report": report_path,
    }, ensure_ascii=False))
    if not report["all_proofs_passed"]:
        sys.exit(2)


if __name__ in ("__main__", "project_to_assembly"):
    main()
