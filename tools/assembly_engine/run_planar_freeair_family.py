# -*- coding: utf-8 -*-
"""
Batch runner for all 10 variants of 06_PLANAR_QUADRADO, 07_PLANAR_TRIANGULO, 08_FREE_AIR.
Run via:
  "C:\\Program Files\\FreeCAD 1.1\\bin\\freecadcmd.exe" tools\\assembly_engine\\run_planar_freeair_family.py
"""
import json
import os
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from engine import run_assembly_spec
from templates.planar_freeair_family import all_planar_freeair_specs

DEFAULT_CAD_ROOT = (
    r"C:\Users\Dinalli\Desktop\BassForge\BassForge_CAD_Biblioteca\09_Assembly_Engine_v1\06_08_PLANAR_FREEAIR"
)
DEFAULT_REPORTS_DIR = os.path.join(SCRIPT_DIR, "reports")


def main():
    cad_root = os.environ.get("BF_ASM_OUT_ROOT", DEFAULT_CAD_ROOT)
    reports_dir = os.environ.get("BF_ASM_REPORTS_DIR", DEFAULT_REPORTS_DIR)
    os.makedirs(reports_dir, exist_ok=True)

    summary_items = []
    all_ok = True
    for spec in all_planar_freeair_specs():
        tid = spec["template_id"]
        out_cad_dir = os.path.join(cad_root, tid)
        report_path = os.path.join(reports_dir, f"{tid}_proof.json")
        report = run_assembly_spec(spec, out_cad_dir, report_path, explode_ratio=0.45)
        ok = bool(report["all_proofs_passed"])
        if not ok:
            all_ok = False
        summary_items.append(
            {
                "template_id": tid,
                "reference_dir": report["reference_dir"],
                "status": report["status"],
                "all_proofs_passed": ok,
                "proofs": {k: v["pass"] for k, v in report["proofs"].items()},
                "mdf_weight_kg": report["mdf_weight_kg"],
                "steps_count": len(report["assembly_guide"]),
                "report": f"{tid}_proof.json",
            }
        )

    summary = {
        "schema": "bassforge-assembly-family-summary/v1",
        "family": "06_08_PLANAR_FREEAIR",
        "total_variants": len(summary_items),
        "proven_variants": sum(1 for it in summary_items if it["all_proofs_passed"]),
        "all_passed": all_ok,
        "variants": summary_items,
    }
    summary_path = os.path.join(reports_dir, "06_08_planar_freeair_summary.json")
    with open(summary_path, "w", encoding="utf-8") as fh:
        json.dump(summary, fh, indent=2, ensure_ascii=False)

    print(json.dumps(summary, ensure_ascii=False))
    if not all_ok:
        sys.exit(2)


if __name__ in ("__main__", "run_planar_freeair_family"):
    main()
