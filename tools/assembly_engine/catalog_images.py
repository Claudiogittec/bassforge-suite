# -*- coding: utf-8 -*-
"""
BassForge Assembly Engine v1.0 — Stage 1: Reference Images Cataloger
Scans C:\\Users\\Dinalli\\Desktop\\BassForge\\IMAGENS recursively and emits
tools/assembly_engine/catalog_395.json with families, variants, files, and anomalies.
"""
import json
import os
import re
import unicodedata
from collections import defaultdict
from datetime import datetime, timezone

DEFAULT_IMAGENS_DIR = r"C:\Users\Dinalli\Desktop\BassForge\IMAGENS"
DEFAULT_OUTPUT_JSON = os.path.join(
    os.path.dirname(os.path.abspath(__file__)), "catalog_395.json"
)


def natural_key(name):
    return [int(tok) if tok.isdigit() else tok.lower() for tok in re.split(r"(\d+)", name)]


def fold_ascii(text):
    norm = unicodedata.normalize("NFKD", text)
    return "".join(ch for ch in norm if not unicodedata.combining(ch)).lower()


def catalog_reference_images(imagens_dir=DEFAULT_IMAGENS_DIR, output_json=DEFAULT_OUTPUT_JSON):
    if not os.path.isdir(imagens_dir):
        raise FileNotFoundError(f"IMAGENS directory not found: {imagens_dir}")

    exts = {".png", ".jpg", ".jpeg", ".webp", ".bmp"}
    grouped = defaultdict(list)

    for root, _dirs, files in os.walk(imagens_dir):
        img_files = [f for f in files if os.path.splitext(f)[1].lower() in exts]
        if not img_files:
            continue
        rel = os.path.relpath(root, imagens_dir).replace("\\", "/")
        grouped[rel] = sorted(img_files, key=natural_key)

    variants = []
    families_summary = defaultdict(lambda: {"variants": 0, "images": 0})
    norm_paths = defaultdict(list)

    for rel in sorted(grouped.keys(), key=lambda s: s.lower()):
        parts = rel.split("/")
        family = parts[0]
        files = grouped[rel]
        variants.append(
            {
                "family": family,
                "variant_path": rel,
                "image_count": len(files),
                "files": files,
            }
        )
        families_summary[family]["variants"] += 1
        families_summary[family]["images"] += len(files)
        norm_paths[fold_ascii(rel)].append(rel)

    anomalies = []
    for norm_key, paths in sorted(norm_paths.items()):
        if len(paths) > 1:
            anomalies.append(
                {
                    "type": "case_or_accent_duplicate",
                    "normalized_key": norm_key,
                    "paths": paths,
                    "description": f"Pastas duplicadas por acentuação ou maiúsculas/minúsculas: {', '.join(paths)}",
                }
            )

    # Detect unexpected small thumbnails if any ever reappear
    small_files = []
    for v in variants:
        for fname in v["files"]:
            if "small" in fname.lower():
                small_files.append(f"{v['variant_path']}/{fname}")
    if small_files:
        anomalies.append(
            {
                "type": "small_thumbnails_present",
                "count": len(small_files),
                "files": small_files,
            }
        )

    # Check family sequence gaps (e.g., 05_ missing)
    present_nums = sorted(
        {
            int(m.group(1))
            for fam in families_summary.keys()
            for m in [re.match(r"^(\d+)_", fam)]
            if m
        }
    )
    if present_nums:
        missing_nums = [n for n in range(1, max(present_nums) + 1) if n not in present_nums]
        for mn in missing_nums:
            anomalies.append(
                {
                    "type": "family_number_gap",
                    "number": mn,
                    "description": f"Numeração de família ausente na estrutura de pastas: {mn:02d}_*",
                }
            )

    total_images = sum(v["image_count"] for v in variants)
    catalog = {
        "schema": "bassforge-assembly-catalog/v1",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "source_dir": imagens_dir,
        "total_families": len(families_summary),
        "total_variants": len(variants),
        "total_images": total_images,
        "families": [
            {
                "family": fam,
                "variants": families_summary[fam]["variants"],
                "images": families_summary[fam]["images"],
            }
            for fam in sorted(families_summary.keys())
        ],
        "anomalies": anomalies,
        "variants": variants,
    }

    os.makedirs(os.path.dirname(output_json), exist_ok=True)
    with open(output_json, "w", encoding="utf-8") as fh:
        json.dump(catalog, fh, indent=2, ensure_ascii=False)

    return catalog


if __name__ == "__main__":
    img_dir = os.environ.get("BF_IMAGENS_DIR", DEFAULT_IMAGENS_DIR)
    out_path = os.environ.get("BF_CATALOG_OUT", DEFAULT_OUTPUT_JSON)
    cat = catalog_reference_images(img_dir, out_path)
    print(
        json.dumps(
            {
                "total_families": cat["total_families"],
                "total_variants": cat["total_variants"],
                "total_images": cat["total_images"],
                "anomalies": len(cat["anomalies"]),
                "output": out_path,
            },
            ensure_ascii=False,
        )
    )
