# -*- coding: utf-8 -*-
"""
Runner for Template 01: 01_CAIXA_SELADA / Retangulo / 1SUB / NORMAL
Run via:
  "C:\\Program Files\\FreeCAD 1.1\\bin\\freecadcmd.exe" tools\\assembly_engine\\run_sealed_v1.py
"""
import json
import os
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from engine import run_assembly_spec
from templates.sealed_rect_1sub_normal import build_sealed_rect_1sub_normal_spec

DEFAULT_CAD_OUT = (
    r"C:\Users\Dinalli\Desktop\BassForge\BassForge_CAD_Biblioteca"
    r"\09_Assembly_Engine_v1\01_sealed_rect_1sub_normal"
)
DEFAULT_REPORT_OUT = os.path.join(
    SCRIPT_DIR, "reports", "01_sealed_rect_1sub_normal_proof.json"
)


def main():
    out_cad_dir = os.environ.get("BF_ASM_OUT", DEFAULT_CAD_OUT)
    report_path = os.environ.get("BF_ASM_REPORT", DEFAULT_REPORT_OUT)
    spec = build_sealed_rect_1sub_normal_spec()
    report = run_assembly_spec(spec, out_cad_dir, report_path, explode_ratio=0.45)
    summary = {
        "template_id": report["template_id"],
        "status": report["status"],
        "all_proofs_passed": report["all_proofs_passed"],
        "proofs": {k: v["pass"] for k, v in report["proofs"].items()},
        "mdf_weight_kg": report["mdf_weight_kg"],
        "report": report_path,
        "fcstd_assembled": report["artifacts"]["fcstd_assembled"],
        "fcstd_exploded": report["artifacts"]["fcstd_exploded"],
        "step_assembled": report["artifacts"]["step_assembled"],
    }
    print(json.dumps(summary, ensure_ascii=False))
    if not report["all_proofs_passed"]:
        sys.exit(2)


if __name__ in ("__main__", "run_sealed_v1"):
    main()
