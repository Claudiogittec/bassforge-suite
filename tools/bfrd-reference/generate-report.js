'use strict';

/**
 * BFRD-01 Reference Comparison Report Generator (pure Node, zero imports from src/).
 *
 * Reads engineering/bfrd/BFRD-01.json and the 7 canonical reference projects under
 * engineering/bfrd/reference-projects/, runs tools/bfrd-reference/solver.js at
 * 2.83 V RMS / 0 ohm / 5-500 Hz / 300 log points, and writes:
 *   engineering/bfrd/reference-projects/validation/comparison-report.json
 */

const fs = require('fs');
const path = require('path');
const solver = require('./solver.js');

const ROOT = path.resolve(__dirname, '..', '..');
const BFRD_DIR = path.join(ROOT, 'engineering', 'bfrd');
const REF_DIR = path.join(BFRD_DIR, 'reference-projects');
const OUT_PATH = path.join(REF_DIR, 'validation', 'comparison-report.json');

const PROJECT_FILES = [
  path.join('sealed', 'SEALED-001.json'),
  path.join('sealed', 'SEALED-002.json'),
  path.join('bass-reflex', 'BR-001.json'),
  path.join('bp4', 'BP4-001.json'),
  path.join('bp6', 'BP6-P-001.json'),
  path.join('planar-euclides', 'PLANAR-SQ-001.json'),
  path.join('planar-euclides', 'PLANAR-TRI-001.json'),
];

function computeBandEdges3dB(freqHz, splDb) {
  let peakIdx = 0;
  let peakVal = -Infinity;
  for (let i = 0; i < splDb.length; i++) {
    if (Number.isFinite(splDb[i]) && splDb[i] > peakVal) {
      peakVal = splDb[i];
      peakIdx = i;
    }
  }
  const target = peakVal - 3.0;

  let fL = null;
  for (let i = peakIdx; i > 0; i--) {
    if (splDb[i - 1] <= target && splDb[i] >= target) {
      const t = (target - splDb[i - 1]) / ((splDb[i] - splDb[i - 1]) || 1e-12);
      fL = freqHz[i - 1] + t * (freqHz[i] - freqHz[i - 1]);
      break;
    }
  }

  let fH = null;
  for (let i = peakIdx; i < splDb.length - 1; i++) {
    if (splDb[i] >= target && splDb[i + 1] <= target) {
      const t = (target - splDb[i]) / ((splDb[i + 1] - splDb[i]) || 1e-12);
      fH = freqHz[i] + t * (freqHz[i + 1] - freqHz[i]);
      break;
    }
  }

  return { peak_spl_rel_db: peakVal, f3_hz: fL, fL_hz: fL, fH_hz: fH };
}

function finiteMax(arr) {
  if (!Array.isArray(arr) || arr.length === 0) return null;
  let m = -Infinity;
  let found = false;
  for (const v of arr) {
    if (Number.isFinite(v)) {
      if (v > m) m = v;
      found = true;
    }
  }
  return found ? m : null;
}

function round(v, digits = 4) {
  if (v === null || v === undefined || !Number.isFinite(v)) return null;
  const p = Math.pow(10, digits);
  return Math.round(v * p) / p;
}

function main() {
  const rawDriver = JSON.parse(fs.readFileSync(path.join(BFRD_DIR, 'BFRD-01.json'), 'utf8'));
  const driver = {
    id: rawDriver.id,
    spec_version: rawDriver.spec_version,
    spec_hash: (rawDriver.source && rawDriver.source.spec_git_blob_sha1) || 'bfrd-01',
    params: rawDriver.params,
  };

  const projects = [];
  for (const relPath of PROJECT_FILES) {
    const proj = JSON.parse(fs.readFileSync(path.join(REF_DIR, relPath), 'utf8'));
    const testCase = {
      id: `REPORT-${proj.id}`,
      excitation: {
        type: 'voltage',
        value: { value: 2.83, unit: 'V' },
        source_impedance: { value: 0, unit: 'ohm' },
      },
      frequency_grid: {
        type: 'log',
        start: { value: 5, unit: 'Hz' },
        stop: { value: 500, unit: 'Hz' },
        points: 300,
      },
      reference_frequencies: [
        { value: 20, unit: 'Hz' },
        { value: 30, unit: 'Hz' },
        { value: 45, unit: 'Hz' },
        { value: 60, unit: 'Hz' },
        { value: 100, unit: 'Hz' },
      ],
      outputs_requested: ['spl_rel', 'excursion', 'impedance', 'group_delay'],
    };

    const out = solver.solve({
      driver,
      environment: rawDriver.environment,
      architecture: proj.architecture,
      test_case: testCase,
    });

    if (!out.results || out.diagnostics.status === 'error') {
      throw new Error(`Solver failed for ${proj.id}: ${JSON.stringify(out.diagnostics.messages)}`);
    }

    const r = out.results;
    const band = computeBandEdges3dB(r.freq_hz, r.spl_rel_db);
    const maxGd = finiteMax(r.group_delay_ms);
    const maxExcM = finiteMax(r.excursion_m);
    const maxVel = finiteMax(r.air_velocity_m_s);
    const maxVelRear = finiteMax(r.air_velocity_rear_m_s);

    let minZMag = Infinity;
    let minZRe = Infinity;
    let passivityOk = true;
    for (const z of r.impedance) {
      if (!Number.isFinite(z.re) || !Number.isFinite(z.im) || z.re < 0) {
        passivityOk = false;
      }
      const zm = Math.hypot(z.re, z.im);
      if (zm < minZMag) minZMag = zm;
      if (z.re < minZRe) minZRe = z.re;
    }

    projects.push({
      id: proj.id,
      name: proj.name,
      category: proj.category,
      type: proj.architecture.type,
      source_file: relPath.replace(/\\/g, '/'),
      acoustic_quality: {
        f3_hz: round(band.f3_hz, 3),
        band_edges_3db: {
          fL_hz: round(band.fL_hz, 3),
          fH_hz: round(band.fH_hz, 3),
        },
        max_gd_ms: round(maxGd, 4),
        max_excursion_mm: round(maxExcM !== null ? maxExcM * 1000 : null, 4),
        excursion_kind: r.excursion_kind || null,
      },
      performance: {
        peak_spl_rel_db: round(band.peak_spl_rel_db, 4),
        max_air_velocity_m_s: round(maxVel, 4),
        ...(maxVelRear !== null ? { max_air_velocity_rear_m_s: round(maxVelRear, 4) } : {}),
        min_z_mag_ohm: round(minZMag, 4),
        min_z_re_ohm: round(minZRe, 4),
        passivity_ok: passivityOk,
      },
      resonances_hz: r.resonances_hz || {},
      determinism: {
        results_hash: out.metadata.results_hash,
      },
    });
  }

  const report = {
    schema: 'bassforge-bfrd-comparison-report/v1',
    generated_at: new Date().toISOString(),
    driver: {
      id: driver.id,
      spec_version: driver.spec_version,
      spec_hash: driver.spec_hash,
    },
    test_conditions: {
      voltage_rms_v: 2.83,
      source_impedance_ohm: 0,
      freq_start_hz: 5,
      freq_stop_hz: 500,
      points: 300,
      scale: 'log',
    },
    summary: {
      total_projects: projects.length,
      all_passivity_ok: projects.every(p => p.performance.passivity_ok),
    },
    projects,
  };

  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, JSON.stringify(report, null, 2) + '\n', 'utf8');
  console.log(`Generated ${OUT_PATH} (${projects.length} projects, all_passivity_ok=${report.summary.all_passivity_ok})`);
}

if (require.main === module) {
  main();
}

module.exports = { main };
