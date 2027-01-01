// ============================================================================
// PONTE OFICIAL COM O BANCO DE DRIVERS (localStorage + JSON + URL Hash)
// ============================================================================
const DB_STORAGE_KEY = 'BASSFORGE_DRIVER_DB_V1';
const DB_ACTIVE_KEY = 'BASSFORGE_ACTIVE_DRIVER_V1';
let DB_DRIVERS_MAP = {};
let activeDbDriverName = '';
let activeDriverMeta = null;

// ============================================================================
// IDENTIDADE CANÔNICA (BF-DRV-006/011), PROVENIÊNCIA (DRV-A..E) E VALIDADE v1.5
// ============================================================================
function bfSha256Hex(str) {
  let bytes;
  if (typeof TextEncoder === 'function') {
    bytes = new TextEncoder().encode(String(str));
  } else {
    const s = unescape(encodeURIComponent(String(str)));
    bytes = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i);
  }
  const K = [
    0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
    0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
    0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
    0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
    0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
    0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
    0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
    0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
  ];
  const H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
  const bitLen = bytes.length * 8;
  const totalLen = (((bytes.length + 9 + 63) >> 6) << 6);
  const msg = new Uint8Array(totalLen);
  msg.set(bytes);
  msg[bytes.length] = 0x80;
  const dv = new DataView(msg.buffer);
  dv.setUint32(totalLen - 8, Math.floor(bitLen / 0x100000000), false);
  dv.setUint32(totalLen - 4, bitLen >>> 0, false);
  const w = new Uint32Array(64);
  for (let off = 0; off < totalLen; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4, false);
    for (let i = 16; i < 64; i++) {
      const s0 = ((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^ ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^ (w[i - 15] >>> 3);
      const s1 = ((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^ ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
    for (let i = 0; i < 64; i++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ ((~e) & g);
      const t1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0;
      d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
  }
  return H.map(v => v.toString(16).padStart(8, '0')).join('');
}

function bfSlugSegment(raw) {
  const s = String(raw == null ? '' : raw)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, '_and_')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return s || 'unknown';
}

function bfRoundHalfAwayTenths(znom) {
  if (znom === undefined || znom === null || String(znom).trim() === '') return null;
  const n = Number(znom);
  if (!Number.isFinite(n) || n <= 0 || n > 1e14) return null;
  const fixed = n.toFixed(6);
  const parts = fixed.split('.');
  const d1 = parseInt(parts[1][0], 10);
  const d2 = parseInt(parts[1][1], 10);
  return parseInt(parts[0], 10) * 10 + d1 + (d2 >= 5 ? 1 : 0);
}

function bfCanonicalRawIdentityTuple(drv) {
  const brand = drv && (drv.brand ?? drv.manufacturer ?? '');
  const model = drv && (drv.model ?? (brand ? '' : drv.name) ?? '');
  const znom = drv ? (drv.znom ?? drv.Znom) : undefined;
  const ref = drv ? (drv.reference_id ?? drv.referenceId ?? '') : '';
  const m_norm = String(brand == null ? '' : brand).normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
  const mod_norm = String(model == null ? '' : model).normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
  const zTenths = bfRoundHalfAwayTenths(znom);
  const z_canon = (zTenths !== null) ? ('z_tenths:' + String(zTenths)) : 'null';
  const refTrim = String(ref == null ? '' : ref).normalize('NFC').trim();
  const ref_norm = refTrim ? refTrim : 'null';
  const rawString = `${m_norm}\x1F${mod_norm}\x1F${z_canon}\x1F${ref_norm}`;
  return { m_norm, mod_norm, z_canon, zTenths, ref_norm, rawString };
}

function bfComputeDriverKey(drv) {
  const t = bfCanonicalRawIdentityTuple(drv || {});
  const brand = drv && (drv.brand ?? drv.manufacturer ?? '');
  const model = drv && (drv.model ?? (brand ? '' : drv.name) ?? '');
  const variantToken = (t.ref_norm !== 'null')
    ? ('ref:' + bfSlugSegment(t.ref_norm))
    : ((t.zTenths !== null) ? ('z:' + String(t.zTenths)) : 'z:unknown');
  return `${bfSlugSegment(brand)}/${bfSlugSegment(model)}/${variantToken}`;
}

const BF_DRV_PROV_RANK = Object.freeze({ 'DRV-E': 0, 'DRV-D': 1, 'DRV-C': 2, 'DRV-B': 3, 'DRV-A': 4 });
const BF_DRV_CORE_PARAMS = Object.freeze(['Fs', 'Vas', 'Qes', 'Qms', 'Re', 'Sd', 'Xmax', 'Pe']);
const BF_VALID_ORIGINS = Object.freeze(['datasheet', 'measured', 'hybrid', 'synthetic_reference', 'placeholder_unverified']);

function bfNormalizeDriverOrigin(origin) {
  const s = String(origin == null ? '' : origin).trim().toLowerCase();
  if (s === 'mixed') return 'hybrid';
  if (BF_VALID_ORIGINS.includes(s)) return s;
  return 'datasheet';
}

function bfEvaluateDriverProvenance(drv) {
  const d = drv || {};
  const origin = bfNormalizeDriverOrigin(d.origin);
  const defaultClass = (origin === 'datasheet' || origin === 'synthetic_reference')
    ? 'DRV-A'
    : (origin === 'measured'
      ? 'DRV-B'
      : (origin === 'placeholder_unverified' ? 'DRV-E' : null));
  const rawProv = (d.parameterProvenance && typeof d.parameterProvenance === 'object') ? d.parameterProvenance : {};
  const parameterProvenance = {};
  const distinctClasses = new Set();
  let worstRank = 4;
  let worstClass = 'DRV-A';
  let hasMissingParameterProvenance = false;

  for (let i = 0; i < BF_DRV_CORE_PARAMS.length; i++) {
    const k = BF_DRV_CORE_PARAMS[i];
    const kl = k.toLowerCase();
    const explicit = rawProv[k] ?? rawProv[kl];
    let cls = (typeof explicit === 'string' && Object.prototype.hasOwnProperty.call(BF_DRV_PROV_RANK, explicit)) ? explicit : null;
    if (!cls) {
      const val = d[kl] ?? d[k];
      const present = val !== undefined && val !== null && String(val).trim() !== '' && Number.isFinite(Number(val));
      if (defaultClass && present) {
        cls = defaultClass;
      } else {
        hasMissingParameterProvenance = true;
      }
    }
    parameterProvenance[k] = cls;
    const effCls = cls || 'DRV-E';
    distinctClasses.add(effCls);
    const rk = BF_DRV_PROV_RANK[effCls];
    if (rk < worstRank) {
      worstRank = rk;
      worstClass = effCls;
    }
  }
  if (rawProv.Qts && Object.prototype.hasOwnProperty.call(BF_DRV_PROV_RANK, rawProv.Qts)) {
    parameterProvenance.Qts = rawProv.Qts;
  }
  return {
    origin,
    parameterProvenance,
    driverProvenanceClass: worstClass,
    isMixedProvenance: distinctClasses.size >= 2,
    hasMissingParameterProvenance
  };
}

function bfEvaluateDriverSpecValidity(drv) {
  const d = drv || {};
  const isPresent = v => v !== undefined && v !== null && String(v).trim() !== '';
  const pick = (a, b) => (d[a] !== undefined ? d[a] : d[b]);
  const rawCore = {
    Fs: pick('fs', 'Fs'),
    Vas: pick('vas', 'Vas'),
    Qes: pick('qes', 'Qes'),
    Qms: pick('qms', 'Qms'),
    Re: pick('re', 'Re'),
    Sd: pick('sd', 'Sd')
  };
  const missingCore = Object.keys(rawCore).filter(k => !isPresent(rawCore[k]));
  let driverSpecValidity = 'VALID';
  const parsedCore = {};
  if (missingCore.length > 0) {
    driverSpecValidity = 'INCOMPLETE_TS';
  } else {
    for (const k of Object.keys(rawCore)) {
      const n = Number(rawCore[k]);
      if (!Number.isFinite(n) || n <= 0) {
        driverSpecValidity = 'INVALID';
      }
      parsedCore[k] = n;
    }
  }
  let qtsVal = null;
  let qtsProvenance = null;
  const rawQts = pick('qts', 'Qts');
  if (driverSpecValidity === 'VALID') {
    const qtsCalc = (parsedCore.Qes * parsedCore.Qms) / (parsedCore.Qes + parsedCore.Qms);
    if (isPresent(rawQts)) {
      const qn = Number(rawQts);
      if (!Number.isFinite(qn) || qn <= 0 || qn >= Math.min(parsedCore.Qes, parsedCore.Qms) || Math.abs(qn - qtsCalc) / qtsCalc > 0.01) {
        driverSpecValidity = 'INVALID';
      } else {
        qtsVal = qn;
      }
    } else {
      qtsVal = qtsCalc;
      qtsProvenance = 'DRV-C';
    }
  }
  const rawLe = pick('le', 'Le');
  let leVal = null;
  if (isPresent(rawLe)) {
    const ln = Number(rawLe);
    if (!Number.isFinite(ln) || ln < 0) {
      if (driverSpecValidity === 'VALID') driverSpecValidity = 'INVALID';
    } else {
      leVal = ln;
    }
  }
  const rawPe = pick('pe', 'Pe');
  const rawXmax = pick('xmax', 'Xmax');
  const rawZnom = pick('znom', 'Znom');
  const peVal = isPresent(rawPe) ? Number(rawPe) : null;
  const xmaxVal = isPresent(rawXmax) ? Number(rawXmax) : null;
  const znomVal = isPresent(rawZnom) ? Number(rawZnom) : null;
  const peOk = peVal !== null && Number.isFinite(peVal) && peVal > 0;
  const xmaxOk = xmaxVal !== null && Number.isFinite(xmaxVal) && xmaxVal > 0;
  const znomOk = znomVal !== null && Number.isFinite(znomVal) && znomVal > 0;
  const driverDataCompleteness = (peOk && xmaxOk && leVal !== null && znomOk) ? 'COMPLETE' : 'PARTIAL';
  const operationalLimitsVerification = (peOk && xmaxOk) ? 'VERIFIABLE' : 'UNVERIFIED';
  const impedanceRatingVerdict = (znomOk && Number.isFinite(parsedCore.Re) && parsedCore.Re >= znomVal)
    ? 'RE_GE_ZNOM_WARNING'
    : 'UNVERIFIED';
  return {
    driverSpecValidity,
    driverDataCompleteness,
    operationalLimitsVerification,
    impedanceRatingVerdict,
    qts: qtsVal,
    qtsProvenance,
    le: leVal,
    pe: peVal,
    xmax: xmaxVal,
    znom: znomVal,
    missingCore
  };
}

function dbDriverId(drv) {
  const baseCanonical = bfComputeDriverKey(drv);
  const rawTuple = bfCanonicalRawIdentityTuple(drv);
  const rawStr = rawTuple.rawString;
  const prefBase = 'db_' + baseCanonical;

  // 1. Check if identical I_raw already exists anywhere in DB_DRIVERS_MAP (idempotent)
  for (const [existingKey, existingDrv] of Object.entries(DB_DRIVERS_MAP)) {
    if (existingDrv && bfCanonicalRawIdentityTuple(existingDrv).rawString === rawStr) {
      if (rawTuple.ref_norm !== 'null') {
        const coreFields = ['fs', 'vas', 'qes', 'qms', 're', 'sd'];
        const conflict = coreFields.some(f => {
          const a = Number(existingDrv[f]);
          const b = Number(drv[f] ?? drv[f[0].toUpperCase() + f.slice(1)]);
          if (!Number.isFinite(a) || !Number.isFinite(b) || a <= 0 || b <= 0) return false;
          return Math.abs(a - b) / Math.max(Math.abs(a), Math.abs(b)) > 1e-4;
        });
        if (conflict) {
          const err = new Error(`Conflito físico sob o mesmo reference_id "${rawTuple.ref_norm}"`);
          err.code = 'DRIVER_KEY_COLLISION';
          throw err;
        }
      }
      return existingKey;
    }
  }

  // 2. Check for normalization collision on baseCanonical (order-independent ~<hash8> / ~<hash64>)
  const sameBaseEntries = Object.entries(DB_DRIVERS_MAP).filter(([k, d]) => {
    if (!d) return false;
    return bfComputeDriverKey(d) === baseCanonical;
  });

  if (sameBaseEntries.length === 0) {
    return prefBase;
  }

  // Migrate existing colliding entries to ~<hash8> (or ~<hash64> if hash8 collides)
  const allItems = sameBaseEntries.map(([k, d]) => ({
    oldKey: k,
    drv: d,
    rawStr: bfCanonicalRawIdentityTuple(d).rawString,
    hash64: bfSha256Hex(bfCanonicalRawIdentityTuple(d).rawString)
  }));
  const newHash64 = bfSha256Hex(rawStr);
  const allWithNew = allItems.concat([{ oldKey: null, drv, rawStr, hash64: newHash64 }]);

  // Detect any hash8 collision among distinct I_raw
  const h8Counts = new Map();
  for (const item of allWithNew) {
    const h8 = item.hash64.slice(0, 8);
    h8Counts.set(h8, (h8Counts.get(h8) || 0) + 1);
  }
  const useFullHash = Array.from(h8Counts.values()).some(c => c > 1);
  if (useFullHash) {
    const h64Set = new Set(allWithNew.map(x => x.hash64));
    if (h64Set.size !== allWithNew.length) {
      const err = new Error('Colisão criptográfica SHA-256 em driverKey');
      err.code = 'DRIVER_KEY_HASH_COLLISION';
      throw err;
    }
  }

  // Re-key existing entries deterministically
  for (const item of allItems) {
    const suffix = useFullHash ? item.hash64 : item.hash64.slice(0, 8);
    const targetCanonical = `${baseCanonical}~${suffix}`;
    const targetKey = 'db_' + targetCanonical;
    if (item.oldKey !== targetKey) {
      delete DB_DRIVERS_MAP[item.oldKey];
      item.drv.driverKey = targetCanonical;
      DB_DRIVERS_MAP[targetKey] = item.drv;
    }
  }
  const newSuffix = useFullHash ? newHash64 : newHash64.slice(0, 8);
  return 'db_' + `${baseCanonical}~${newSuffix}`;
}

function validateImportedDriver(raw) {
  if (!raw || typeof raw !== 'object') return false;
  const inRange = (v, min, max) => { const n = Number(v); return Number.isFinite(n) && n >= min && n <= max; };
  const fs = Number(raw.fs ?? raw.Fs);
  const vas = Number(raw.vas ?? raw.Vas);
  const qes = Number(raw.qes ?? raw.Qes);
  const qms = Number(raw.qms ?? raw.Qms);
  const re = Number(raw.re ?? raw.Re);
  const sd = Number(raw.sd ?? raw.Sd);
  const pe = Number(raw.pe ?? raw.Pe);
  const xmax = Number(raw.xmax ?? raw.Xmax);
  if (!inRange(fs, 5, 20000)) return false;
  if (!inRange(vas, 0.01, 50000)) return false;
  if (!inRange(qes, 0.02, 10)) return false;
  if (!inRange(qms, 0.2, 100)) return false;
  if (!inRange(re, 0.1, 100)) return false;
  if (!inRange(sd, 1, 10000)) return false;
  if (!inRange(pe, 0.5, 50000)) return false;
  if (!inRange(xmax, 0.05, 150)) return false;
  if (!Number.isFinite(fs / qes) || !Number.isFinite((qes * qms) / (qes + qms))) return false;
  const dia = raw.diameter_in ?? raw.dia;
  if (dia !== undefined && dia !== '' && !inRange(dia, 1, 48)) return false;
  const znom = raw.znom ?? raw.Znom;
  if (znom !== undefined && znom !== '' && !inRange(znom, 0.2, 64)) return false;
  const le = raw.le ?? raw.Le;
  if (le !== undefined && le !== '' && (!Number.isFinite(Number(le)) || Number(le) < 0 || Number(le) > 500)) return false;
  return true;
}

function checkDriverCatalogConsistency(raw) {
  if (!raw || typeof raw !== 'object') return { consistent: true, worstDev: 0 };
  const fs = Number(raw.fs ?? raw.Fs);
  const vas = Number(raw.vas ?? raw.Vas);
  const qes = Number(raw.qes ?? raw.Qes);
  const re = Number(raw.re ?? raw.Re);
  const sd = Number(raw.sd ?? raw.Sd);
  const mmsCat = Number(raw.mms_cat ?? raw.Mms_cat ?? 0);
  const blCat = Number(raw.bl_cat ?? raw.Bl_cat ?? 0);
  if (!(fs > 0 && vas > 0 && qes > 0 && re > 0 && sd > 0)) return { consistent: true, worstDev: 0 };
  if (!(mmsCat > 0 || blCat > 0)) return { consistent: true, worstDev: 0 };
  const c0 = (typeof speedOfSound === 'function') ? speedOfSound(20) : 343.24;
  const rho0 = (typeof airDensity === 'function') ? airDensity(20) : 1.2041;
  const vasM3 = vas / 1000.0;
  const sdM2 = sd / 10000.0;
  const cms = vasM3 / (rho0 * c0 * c0 * sdM2 * sdM2);
  const mmsDer = 1.0 / (Math.pow(2.0 * Math.PI * fs, 2) * cms);
  const blDer = Math.sqrt((2.0 * Math.PI * fs * mmsDer * re) / qes);
  const mmsAud = mmsCat > 0 ? (mmsCat / 1000.0) : mmsDer;
  const blAud = blCat > 0 ? blCat : blDer;
  const fs1 = (mmsAud > 0 && cms > 0) ? (1.0 / (2.0 * Math.PI * Math.sqrt(mmsAud * cms))) : 0;
  const fs3 = (mmsAud > 0 && re > 0 && qes > 0) ? ((qes * blAud * blAud) / (2.0 * Math.PI * mmsAud * re)) : 0;
  const dev1 = fs1 > 0 ? Math.abs((fs1 - fs) / fs) * 100.0 : 0;
  const dev3 = fs3 > 0 ? Math.abs((fs3 - fs) / fs) * 100.0 : 0;
  const worstDev = Math.max(dev1, dev3);
  return { consistent: worstDev <= 10.0, worstDev };
}

function estimateVsubByDia(dia) {
  const d = parseFloat(dia) || 12;
  if (d >= 21) return 12.0;
  if (d >= 18) return 9.0;
  if (d >= 15) return 6.5;
  if (d >= 12) return 3.5;
  if (d >= 10) return 2.5;
  return 1.5;
}

function normalizeBridgeDriver(raw) {
  const d = Object.assign({}, raw);
  if (d.fs === undefined && d.Fs !== undefined) d.fs = d.Fs;
  if (d.vas === undefined && d.Vas !== undefined) d.vas = d.Vas;
  if (d.qes === undefined && d.Qes !== undefined) d.qes = d.Qes;
  if (d.qms === undefined && d.Qms !== undefined) d.qms = d.Qms;
  if (d.re === undefined && d.Re !== undefined) d.re = d.Re;
  if (d.sd === undefined && d.Sd !== undefined) d.sd = d.Sd;
  if (d.pe === undefined && d.Pe !== undefined) d.pe = d.Pe;
  if (d.xmax === undefined && d.Xmax !== undefined) d.xmax = d.Xmax;
  if (d.diameter_in === undefined && d.dia !== undefined) d.diameter_in = d.dia;
  if (d.le === undefined && d.Le !== undefined) d.le = d.Le;
  if (d.znom === undefined && d.Znom !== undefined) d.znom = d.Znom;
  if (d.vsub === undefined && d.Vsub !== undefined) d.vsub = d.Vsub;
  if (d.mms_cat === undefined && d.mms !== undefined) d.mms_cat = d.mms;
  if (d.bl_cat === undefined && d.bl !== undefined) d.bl_cat = d.bl;
  d.coils = Number(d.coils) === 2 ? 2 : 1;
  d.dvc_meas = d.coils === 2
    ? (['series', 'parallel', 'single'].includes(String(d.dvc_meas || '').toLowerCase()) ? String(d.dvc_meas).toLowerCase() : 'series')
    : 'single';
  d.origin = bfNormalizeDriverOrigin(d.origin);
  if (!d.driverKey) d.driverKey = bfComputeDriverKey(d);
  const prov = bfEvaluateDriverProvenance(d);
  const spec = bfEvaluateDriverSpecValidity(d);
  if (spec.qtsProvenance === 'DRV-C' && !prov.parameterProvenance.Qts) {
    prov.parameterProvenance.Qts = 'DRV-C';
  }
  d.parameterProvenance = prov.parameterProvenance;
  d.driverProvenanceClass = prov.driverProvenanceClass;
  d.isMixedProvenance = prov.isMixedProvenance;
  d.hasMissingParameterProvenance = prov.hasMissingParameterProvenance;
  d.driverSpecValidity = spec.driverSpecValidity;
  d.driverDataCompleteness = spec.driverDataCompleteness;
  d.operationalLimitsVerification = spec.operationalLimitsVerification;
  d.impedanceRatingVerdict = spec.impedanceRatingVerdict;
  return d;
}

function upsertDbDrivers(arr) {
  if (!Array.isArray(arr)) return [];
  const inserted = [];
  arr.forEach(raw => {
    // FIS-15: Validação física completa antes de inserir driver de JSON / localStorage / URL
    if (!validateImportedDriver(raw)) return;
    const norm = normalizeBridgeDriver(raw);
    if (!checkDriverCatalogConsistency(norm).consistent) return;
    const key = dbDriverId(norm);
    norm.driverKey = key.startsWith('db_') ? key.slice(3) : key;
    DB_DRIVERS_MAP[key] = norm;
    inserted.push(norm);
  });
  refreshCustomDriversDropdown();
  return inserted.map(n => 'db_' + n.driverKey);
}

function refreshCustomDriversDropdown() {
  const grp = document.getElementById('customDriversGroup');
  if (!grp) return;
  const sel = document.getElementById('driverPreset');
  const prev = sel ? sel.value : '';
  const keys = Object.keys(DB_DRIVERS_MAP).sort((ka, kb) => {
    const da = DB_DRIVERS_MAP[ka], db = DB_DRIVERS_MAP[kb];
    const na = String(da.name || `${da.brand || ''} ${da.model || ''}`.trim());
    const nb = String(db.name || `${db.brand || ''} ${db.model || ''}`.trim());
    const cmp = na.localeCompare(nb, 'pt-BR', { numeric: true, sensitivity: 'base' });
    if (cmp !== 0) return cmp;
    return (Number(da.znom) || 0) - (Number(db.znom) || 0);
  });
  grp.innerHTML = '';
  if (keys.length === 0) {
    const opt = document.createElement('option');
    opt.disabled = true;
    opt.textContent = '(Nenhum driver salvo ainda no Banco DB)';
    grp.appendChild(opt);
  } else {
    keys.forEach(k => {
      const d = DB_DRIVERS_MAP[k];
      const opt = document.createElement('option');
      opt.value = k;
      const title = d.name || `${d.brand || ''} ${d.model || ''}`.trim();
      opt.textContent = `${title} (${d.diameter_in || '?'}″ · ${d.znom || '?'}Ω · ${d.pe || '?'}W · Fs ${d.fs}Hz)`;
      grp.appendChild(opt);
    });
  }
  if (sel && prev && (PRESETS[prev] || DB_DRIVERS_MAP[prev])) sel.value = prev;
}

function loadDriversFromStorage() {
  try {
    const raw = localStorage.getItem(DB_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const arr = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.drivers) ? parsed.drivers : []);
      upsertDbDrivers(arr);
    }
  } catch (e) { console.warn('[BassForge] Falha ao ler banco de drivers do localStorage:', e); }
  refreshCustomDriversDropdown();
}

function decodeBase64UrlJson(b64u) {
  const b64 = b64u.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64u.length + 3) % 4);
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return JSON.parse(new TextDecoder().decode(bytes));
}

function syncSimLeToElec() {
  const leVal = parseFloat(document.getElementById('tsLe')?.value);
  const elLe = document.getElementById('elLeMh');
  if (elLe && isFinite(leVal) && leVal >= 0) elLe.value = leVal;
}

function syncSimZnomToElec(coilCfg) {
  const zValRaw = parseFloat(document.getElementById('tsZnom')?.value);
  const elCoils = document.getElementById('elCoils');
  const elCoilMode = document.getElementById('elCoilMode');
  const isDvc = coilCfg ? (Number(coilCfg.coils) === 2) : (elCoils ? parseInt(elCoils.value, 10) === 2 : false);
  const dvcMeas = coilCfg && isDvc ? (coilCfg.dvcMeas || 'series') : (typeof activeDriverMeta !== 'undefined' && activeDriverMeta?.dvcMeas ? activeDriverMeta.dvcMeas : 'single');
  if (coilCfg && elCoils) {
    elCoils.value = isDvc ? '2' : '1';
    if (elCoilMode) {
      elCoilMode.disabled = !isDvc;
      if (isDvc) elCoilMode.value = (dvcMeas === 'parallel') ? 'parallel' : 'series';
    }
  }
  const zVal = (isDvc && isFinite(zValRaw) && zValRaw > 0)
    ? (dvcMeas === 'series' ? zValRaw / 2.0 : (dvcMeas === 'parallel' ? zValRaw * 2.0 : zValRaw))
    : zValRaw;
  const elZ = document.getElementById('elZCoil');
  if (elZ && isFinite(zVal) && zVal > 0) {
    let found = [...elZ.options].some(o => Math.abs(parseFloat(o.value) - zVal) < 0.05);
    if (!found) {
      const opt = document.createElement('option');
      opt.value = String(zVal);
      opt.textContent = `${zVal.toFixed(1)} Ω`;
      elZ.appendChild(opt);
    }
    elZ.value = String([...elZ.options].find(o => Math.abs(parseFloat(o.value) - zVal) < 0.05).value);
  }
}

function validateBridgeDriver(drv) {
  return validateImportedDriver(drv);
}

function applyDbDriver(rawDrv) {
  const drv = normalizeBridgeDriver(rawDrv);
  if (!validateBridgeDriver(drv)) {
    const stEl = document.getElementById('driverInsightsBar') || document.getElementById('statusText');
    if (stEl) stEl.textContent = '⚠ Driver inválido rejeitado (parâmetros T/S fora da faixa física)';
    return false;
  }
  const posNum = (v, fb) => { const n = parseFloat(v); return (Number.isFinite(n) && n > 0) ? n : fb; };
  const nonNegNum = (v, fb) => { const n = parseFloat(v); return (Number.isFinite(n) && n >= 0) ? n : fb; };
  const Fs = posNum(drv.fs, 40);
  const Qes = posNum(drv.qes, 0.45);
  const Qms = posNum(drv.qms, 6.0);
  const Vas = posNum(drv.vas, 50);
  const Re = posNum(drv.re, 3.5);
  const Pe = posNum(drv.pe, 500);
  const Sd = posNum(drv.sd, 500);
  const Xmax = posNum(drv.xmax, 8);
  const dia = posNum(drv.diameter_in, 12);
  const Vsub = (parseFloat(drv.vsub) > 0) ? parseFloat(drv.vsub) : estimateVsubByDia(dia);
  const Le = nonNegNum(drv.le, 1.5);
  const Znom = posNum(drv.znom, 4);
  const EBP = Fs / Qes;
  const Qts = (Qms * Qes) / (Qms + Qes);
  const bestTopo = (typeof chooseBestTopologyForDriver === 'function')
    ? chooseBestTopologyForDriver({ Fs, Qes, Qms, Qts, EBP, dia })
    : (EBP >= 50 ? 'bass-reflex' : 'sealed');

  document.getElementById('tsFs').value = Fs;
  document.getElementById('tsQes').value = Qes;
  document.getElementById('tsQms').value = Qms;
  document.getElementById('tsVas').value = Vas;
  document.getElementById('tsRe').value = Re;
  document.getElementById('tsPe').value = Pe;
  autoDesignNominalPe = Pe;
  document.getElementById('tsSd').value = Sd;
  document.getElementById('tsXmax').value = Xmax;
  document.getElementById('tsVsub').value = Vsub;

  const setVal = (id, v) => { const e = document.getElementById(id); if (e) e.value = v; };
  setVal('tsLe', Le);
  setVal('tsLeExp', (Number.isFinite(Number(drv.leExp ?? drv.metrologyRecord?.leExpN))) ? Number(drv.leExp ?? drv.metrologyRecord?.leExpN) : 1.0);
  setVal('tsZnom', Znom);
  setVal('tsDia', dia);
  setVal('tsCoils', (drv.hvc && drv.hgap) ? `${String(drv.hvc).replace('.', ',')} / ${String(drv.hgap).replace('.', ',')}` : '');
  setVal('tsMmsCat', (drv.mms_cat > 0) ? drv.mms_cat : '');
  setVal('tsBlCat', (drv.bl_cat > 0) ? drv.bl_cat : '');
  const drvCoils = Number(drv.coils) === 2 ? 2 : 1;
  const drvDvcMeas = drvCoils === 2 ? (drv.dvc_meas || 'series') : 'single';
  syncSimLeToElec();
  syncSimZnomToElec({ coils: drvCoils, dvcMeas: drvDvcMeas });
  const ampPow = document.getElementById('elAmpPower');
  const recAmpW = Math.round(Pe * 1.25);
  if (ampPow) ampPow.value = recAmpW;
  // Auto-ajusta a bitola comercial do cabo de força para a potência do driver selecionado (evita falso ELECTRICAL_CRITICAL)
  const pwrGaugeEl = document.getElementById('elPwrGauge');
  if (pwrGaugeEl && typeof computeNormativeAmpacityA === 'function') {
    const vBat = Math.max(10, parseFloat(document.getElementById('elVbat')?.value) || 12.6);
    const pwrLen = Math.max(0.1, parseFloat(document.getElementById('elPwrLen')?.value) || 4.5);
    const iMaxEst = recAmpW / (vBat * 0.82);
    const rho25 = 0.017241 * (1.0 + 0.00393 * 5.0);
    const gauges = [10, 16, 21, 35, 50, 70];
    let chosenGauge = 70;
    for (const g of gauges) {
      const vDropPct = ((iMaxEst * (rho25 * 2.0 * pwrLen) / g) / vBat) * 100.0;
      if (iMaxEst <= computeNormativeAmpacityA(g) && vDropPct <= 4.5) {
        chosenGauge = g;
        break;
      }
    }
    pwrGaugeEl.value = String(chosenGauge);
  }

  const nome = drv.name || `${drv.brand || ''} ${drv.model || ''}`.trim() || 'Driver DB';
  activeDbDriverName = nome;
  activeDriverMeta = {
    driverKey: drv.driverKey || bfComputeDriverKey(drv),
    origin: drv.origin || 'datasheet',
    coils: drvCoils,
    dvcMeas: drvDvcMeas,
    driverProvenanceClass: drv.driverProvenanceClass || 'DRV-A',
    parameterProvenance: drv.parameterProvenance ? Object.assign({}, drv.parameterProvenance) : {},
    isMixedProvenance: Boolean(drv.isMixedProvenance),
    hasMissingParameterProvenance: Boolean(drv.hasMissingParameterProvenance),
    driverSpecValidity: drv.driverSpecValidity || 'VALID',
    driverDataCompleteness: drv.driverDataCompleteness || 'COMPLETE',
    operationalLimitsVerification: drv.operationalLimitsVerification || 'VERIFIABLE',
    impedanceRatingVerdict: drv.impedanceRatingVerdict || 'UNVERIFIED',
    reference_id: String(drv.reference_id || ''),
    spec_version: String(drv.spec_version || ''),
    spec_class: String(drv.spec_class || ''),
    validated_domains: Array.isArray(drv.validated_domains) ? drv.validated_domains.slice() : [],
    pending_domains: Array.isArray(drv.pending_domains) ? drv.pending_domains.slice() : [],
    metrologyRecord: drv.metrologyRecord ? Object.assign({}, drv.metrologyRecord) : null
  };
  if (typeof bumpProjectStateRev === 'function') bumpProjectStateRev('driver');
  const badge = document.getElementById('dbDriverBadge');
  if (badge) {
    badge.style.display = 'block';
    const extras = [];
    if (drv.mms_cat > 0) extras.push(`Mms Cat: ${drv.mms_cat}g`);
    if (drv.bl_cat > 0) extras.push(`Bl Cat: ${drv.bl_cat}T·m`);
    if (drv.hvc && drv.hgap) extras.push(`Hvc/Hgap: ${String(drv.hvc).replace('.', ',')}/${String(drv.hgap).replace('.', ',')}mm`);
    const placeholderWarn = drv.origin === 'placeholder_unverified'
      ? '<br><span style="color:var(--warning,#d4942a)">⚠ Parâmetros placeholder não verificados em datasheet</span>'
      : '';
    badge.innerHTML = `<b>Banco Oficial:</b> ${escapeHtmlStr(nome)} (${dia}″ · ${Znom}Ω · Le ${Le}mH)${extras.length ? '<br>' + escapeHtmlStr(extras.join(' · ')) : ''}${placeholderWarn}`;
  }

  document.getElementById('boxType').value = bestTopo;
  const ptResetEl = document.getElementById('portType');
  if (ptResetEl) ptResetEl.value = 'round';
  const dtEl = document.getElementById('thermalDeltaT');
  if (dtEl) dtEl.value = 0;
  if (typeof setLpfEnabled === 'function') setLpfEnabled(false, false);
  if (typeof setLinkwitzEnabled === 'function') setLinkwitzEnabled(false, false);
  lastActiveTopology = bestTopo;
  isAutoTune = true;
  if (typeof updateElectrical === 'function') updateElectrical();
  if (typeof runAutoDesignForCurrentState === 'function') {
    runAutoDesignForCurrentState('db', { enableHpfIfNeeded: true });
  } else {
    setTuningMode(true);
    autofixWoodlockGeometry('driver do Banco DB', { resetToMin: true });
  }
  if (typeof updateElectrical === 'function') updateElectrical();
}

function importDriversJsonFile(input) {
  const file = input.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const parsed = JSON.parse(e.target.result);
      if (parsed && parsed.schema === 'bassforge-project/v1' && parsed.fields) {
        applyProjectData(parsed);
        alert(`Projeto "${parsed.name || file.name}" carregado.`);
        return;
      }
      const arr = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.drivers) ? parsed.drivers : [parsed]);
      const keys = upsertDbDrivers(arr);
      if (!keys.length) {
        alert('Nenhum driver válido encontrado no JSON.');
        return;
      }
      try {
        let prevFactoryCount = null;
        try {
          const prevRaw = localStorage.getItem(DB_STORAGE_KEY);
          if (prevRaw) {
            const prevObj = JSON.parse(prevRaw);
            if (Number.isFinite(prevObj?.factoryCount)) prevFactoryCount = prevObj.factoryCount;
          }
        } catch (e2) { console.warn('[BassForge] Falha ao ler factoryCount prévio do localStorage:', e2); }
        const factoryCount = Number.isFinite(parsed?.factoryCount) ? parsed.factoryCount : prevFactoryCount;
        const driversOut = Object.values(DB_DRIVERS_MAP);
        const usedIds = new Set();
        let maxId = 0;
        driversOut.forEach(d => {
          const nid = parseInt(d.id, 10);
          if (nid > 0 && !usedIds.has(nid)) {
            d.id = nid;
            usedIds.add(nid);
            if (nid > maxId) maxId = nid;
          } else {
            d.id = 0;
          }
        });
        driversOut.forEach(d => {
          if (!d.id) { d.id = ++maxId; usedIds.add(d.id); }
        });
        const payload = {
          schema: 'bassforge-driver-db/v1',
          updatedAt: new Date().toISOString(),
          drivers: driversOut
        };
        if (factoryCount !== null) payload.factoryCount = factoryCount;
        localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(payload));
      } catch (err) { console.warn('[BassForge] Falha ao persistir banco de drivers no localStorage:', err); }
      const sel = document.getElementById('driverPreset');
      if (sel) sel.value = keys[0];
      loadPreset();
      alert(`${keys.length} driver(s) carregado(s) no simulador com todos os parâmetros!`);
    } catch (err) {
      alert('Erro ao ler arquivo JSON: ' + err.message);
    } finally {
      input.value = '';
    }
  };
  reader.readAsText(file);
}

function updateSimAdvancedTelemetry(s) {
  const setTxt = (id, txt) => { const e = document.getElementById(id); if (e) e.textContent = txt; };
  const Vas_m3 = (s.Vas || 0) / 1000.0;
  const Cms = (s.rho > 0 && s.c > 0 && s.Sd_m2 > 0) ? Vas_m3 / (s.rho * s.c * s.c * s.Sd_m2 * s.Sd_m2) : 0;
  const w0 = s.Fs > 0 ? 2 * Math.PI * s.Fs : 0;
  const Mms = (w0 > 0 && Cms > 0) ? 1.0 / (w0 * w0 * Cms) : 0;
  const a_m = s.Sd_m2 > 0 ? Math.sqrt(s.Sd_m2 / Math.PI) : 0;
  const Mma_free = (8.0 / 3.0) * s.rho * Math.pow(a_m, 3);
  const Mmd = Mms > 0 ? Math.max(Mms - Mma_free, 0) : 0;
  const Bl = (s.Qes > 0 && Mms > 0 && s.Re > 0) ? Math.sqrt((w0 * Mms * s.Re) / s.Qes) : 0;
  const Rms = (s.Qms > 0 && Mms > 0) ? (w0 * Mms) / s.Qms : 0;
  const bl2_re = s.Re > 0 ? (Bl * Bl) / s.Re : 0;
  const k_spl = splConstantFromRhoC(s.rho, s.c);
  const eta0 = (s.no_frac > 0) ? s.no_frac : 0;
  const spl1w_exact = eta0 > 0 ? 10 * Math.log10(k_spl * eta0) : null;
  const spl2v = (spl1w_exact !== null && s.Re > 0) ? spl1w_exact + 10 * Math.log10(8.0 / s.Re) : spl1w_exact;
  const r0 = (s.Qes > 0 && s.Qms > 0) ? 1 + (s.Qms / s.Qes) : 1;
  const R0 = s.Re * r0;

  const coilsStr = document.getElementById('tsCoils')?.value || '';
  let xGeom = s.Xmax_mm;
  if (coilsStr.includes('/')) {
    const [hvc, hgap] = coilsStr.split('/').map(v => parseFloat(String(v).trim().replace(',', '.')) || 0);
    if (hvc > 0 && hgap > 0) xGeom = Math.abs(hvc - hgap) / 2.0;
  }

  setTxt('sim-qts', s.Qts > 0 ? s.Qts.toFixed(3) : '—');
  setTxt('sim-ebp', s.EBP > 0 ? s.EBP.toFixed(1) : '—');
  setTxt('sim-mms', Mms > 0 ? (Mms * 1000).toFixed(1) + ' g' : '—');
  setTxt('sim-mmd', Mms > 0 ? (Mmd * 1000).toFixed(1) + ' g' : '—');
  setTxt('sim-cms', Cms > 0 ? (Cms * 1000).toFixed(3) + ' mm/N' : '—');
  setTxt('sim-rms', Rms > 0 ? Rms.toFixed(2) + ' kg/s' : '—');
  setTxt('sim-bl', Bl > 0 ? Bl.toFixed(2) + ' T·m' : '—');
  setTxt('sim-bl2re', bl2_re > 0 ? bl2_re.toFixed(1) + ' N²/W' : '—');
  setTxt('sim-eta0', eta0 > 0 ? (eta0 * 100).toFixed(2) + ' %' : '—');
  setTxt('sim-spl1w', spl1w_exact !== null ? `${spl1w_exact.toFixed(1)} / ${spl2v.toFixed(1)} dB` : '—');
  setTxt('sim-vd', `${s.Vd.toFixed(3)} L / ${xGeom.toFixed(1)} mm`);
  setTxt('sim-r0', R0 > 0 ? R0.toFixed(1) + ' Ω' : '—');

  const mmsCat = parseFloat(document.getElementById('tsMmsCat')?.value) || 0;
  const blCat = parseFloat(document.getElementById('tsBlCat')?.value) || 0;
  const audEl = document.getElementById('sim-audit');
  if (audEl) {
    if ((mmsCat > 0 || blCat > 0) && Cms > 0 && s.Fs > 0 && s.Re > 0) {
      const mmsUse = mmsCat > 0 ? mmsCat / 1000 : Mms;
      const blUse = blCat > 0 ? blCat : Bl;
      const fs1 = mmsUse > 0 ? 1 / (2 * Math.PI * Math.sqrt(mmsUse * Cms)) : 0;
      const fs3 = mmsUse > 0 ? (s.Qes * blUse * blUse) / (2 * Math.PI * mmsUse * s.Re) : 0;
      const wDev = Math.max(Math.abs(fs1 - s.Fs) / s.Fs, Math.abs(fs3 - s.Fs) / s.Fs) * 100;
      const color = wDev <= 5 ? '#4ade80' : (wDev <= 10 ? '#facc15' : '#f87171');
      audEl.innerHTML = `<span style="color:${color};font-weight:700;">Auditoria Catálogo: desvio máx. Fs = ${wDev.toFixed(1)}%</span>`;
    } else {
      audEl.textContent = 'Auditoria: Modo T/S derivado (informe Mms/Bl opc.)';
    }
  }
}

function checkIncomingDriverLink() {
  const hash = window.location.hash || '';
  if (hash.startsWith('#driver=')) {
    try {
      const drv = decodeBase64UrlJson(hash.slice(8));
      const keys = upsertDbDrivers([drv]);
      if (keys.length) {
        const sel = document.getElementById('driverPreset');
        if (sel) sel.value = keys[0];
        loadPreset();
        try {
          if (typeof history !== 'undefined' && history.replaceState) {
            history.replaceState(null, '', (window.location.pathname || '') + (window.location.search || ''));
          }
        } catch (histErr) { console.debug('[BassForge] hash clear:', histErr); }
        try { localStorage.removeItem(DB_ACTIVE_KEY); } catch (err) { console.debug('[BassForge] active driver clear:', err); }
        return true;
      }
      const st = document.getElementById('driverInsightsBar') || document.getElementById('statusBarText');
      if (st) st.textContent = '⚠ Driver recebido via link rejeitado: parâmetros T/S fora dos limites físicos.';
      console.warn('[BassForge] Driver recebido via #driver= rejeitado por validação física.');
    } catch (e) { console.warn('[BassForge] Link #driver= inválido ou corrompido:', e); }
  }
  return false;
}

window.addEventListener('hashchange', () => { checkIncomingDriverLink(); });
window.addEventListener('storage', ev => {
  if (ev.key === DB_STORAGE_KEY || ev.key === DB_ACTIVE_KEY) {
    loadDriversFromStorage();
    if (ev.key === DB_ACTIVE_KEY && ev.newValue) {
      try {
        const drv = JSON.parse(ev.newValue);
        const keys = upsertDbDrivers([drv]);
        if (keys.length) {
          const sel = document.getElementById('driverPreset');
          if (sel) sel.value = keys[0];
          loadPreset();
        }
      } catch (e) { console.warn('[BassForge] Falha ao sincronizar driver ativo via storage event:', e); }
    }
  }
});

// ============================================================================
// INICIALIZAÇÃO DA INTERFACE
// ============================================================================
function openExpandedChart(chartId) {
  const entry = CHART_REGISTRY[chartId];
  if (!entry || entry.availability === 'unimplemented') return;
  const sel = document.getElementById('expandedSelect');
  if (sel) sel.value = chartId;
  const ov = document.getElementById('expandedOverlay');
  if (ov) ov.value = 'none';
  switchTab('expanded');
}

function initUI() {
  if (typeof loadUserPrefs === 'function') loadUserPrefs();
  buildChartGridForEnv();
  loadDriversFromStorage();
  if (!checkIncomingDriverLink()) {
    let urlPreset = null;
    try {
      urlPreset = new URLSearchParams(window.location.search).get('preset');
      const sel = document.getElementById('driverPreset');
      if (urlPreset && typeof PRESETS !== 'undefined' && PRESETS[urlPreset] && sel) {
        sel.value = urlPreset;
      }
    } catch (e) { console.warn('[BassForge] Parâmetro ?preset= inválido:', e); }
    if (!urlPreset) {
      try {
        const rawActive = localStorage.getItem(DB_ACTIVE_KEY);
        if (rawActive) {
          localStorage.removeItem(DB_ACTIVE_KEY);
          const drv = JSON.parse(rawActive);
          const keys = upsertDbDrivers([drv]);
          if (keys.length) {
            const sel = document.getElementById('driverPreset');
            if (sel) sel.value = keys[0];
            loadPreset();
            return;
          }
        }
      } catch (e) { console.warn('[BassForge] Falha ao consumir driver ativo do localStorage:', e); }
    }
    loadPreset({ autoDesign: false });
  }
}

function loadPreset(opts = {}) {
  const key = document.getElementById('driverPreset').value;
  if (DB_DRIVERS_MAP[key]) {
    applyDbDriver(DB_DRIVERS_MAP[key]);
    return;
  }
  const p = PRESETS[key];
  if (!p) return;
  // Correção Fase 5 (BFRD-01): preset com manualTune nunca passa pelo desvio
  // Auto-Design do dropdown — a geometria declarada (type/Vb/Fb/dutos/QL) é
  // exata por contrato (bfrd01; idem jbl_opt_c). Sem isto, o onchange
  // "{autoDesign:true}" do template descartava esses campos via
  // applyDbDriver() e re-sintetizava a caixa (sealed/11,8 L no BFRD-01).
  if (opts && opts.autoDesign && !p.manualTune) {
    applyDbDriver({
      name: p.name, diameter_in: p.dia || 15,
      fs: p.Fs, qms: p.Qms, qes: p.Qes, re: p.Re,
      sd: p.Sd, vas: p.Vas, xmax: p.Xmax, pe: p.Pe,
      vsub: p.Vsub, le: p.Le || 1.5, znom: p.Znom || 4
    });
    if (p.preferredTopology && document.getElementById('boxType')?.value !== p.preferredTopology && typeof selectTopology === 'function') {
      selectTopology(p.preferredTopology);
    }
    return;
  }
  activeDbDriverName = '';
  if (typeof _lastSimNumDrivers !== 'undefined') _lastSimNumDrivers = 1;
  const presetProv = bfEvaluateDriverProvenance({
    origin: key === 'bfrd01' ? 'synthetic_reference' : 'datasheet',
    fs: p.Fs, vas: p.Vas, qes: p.Qes, qms: p.Qms, re: p.Re, sd: p.Sd, xmax: p.Xmax, pe: p.Pe
  });
  const presetSpec = bfEvaluateDriverSpecValidity({
    fs: p.Fs, vas: p.Vas, qes: p.Qes, qms: p.Qms, re: p.Re, sd: p.Sd, xmax: p.Xmax, pe: p.Pe, le: p.Le, znom: p.Znom
  });
  activeDriverMeta = {
    driverKey: bfComputeDriverKey({
      brand: p.brand || (key === 'bfrd01' ? 'BassForge' : 'Preset'),
      model: p.model || p.name || key,
      znom: p.Znom,
      reference_id: key === 'bfrd01' ? 'BFRD-01' : ''
    }),
    origin: presetProv.origin,
    driverProvenanceClass: presetProv.driverProvenanceClass,
    parameterProvenance: presetProv.parameterProvenance,
    isMixedProvenance: presetProv.isMixedProvenance,
    hasMissingParameterProvenance: presetProv.hasMissingParameterProvenance,
    driverSpecValidity: presetSpec.driverSpecValidity,
    driverDataCompleteness: presetSpec.driverDataCompleteness,
    operationalLimitsVerification: presetSpec.operationalLimitsVerification,
    impedanceRatingVerdict: presetSpec.impedanceRatingVerdict,
    reference_id: key === 'bfrd01' ? 'BFRD-01' : '',
    spec_version: '',
    spec_class: '',
    validated_domains: [],
    pending_domains: [],
    metrologyRecord: null
  };
  if (typeof bumpProjectStateRev === 'function') bumpProjectStateRev('driver');
  const badge = document.getElementById('dbDriverBadge');
  if (badge) badge.style.display = 'none';

  document.getElementById('boxType').value = p.type;
  const ptPresetEl = document.getElementById('portType');
  if (ptPresetEl) ptPresetEl.value = p.portType || 'round';
  document.getElementById('vbInput').value = p.Vb;
  document.getElementById('fbInput').value = p.Fb;
  document.getElementById('numDucts').value = p.numDucts;
  document.getElementById('ductDia').value = p.ductDia;
  document.getElementById('ductThick').value = p.ductThick;
  document.getElementById('hpfCutoff').value = p.hpf;
  document.getElementById('qlInput').value = (p.ql != null) ? p.ql : 7;
  document.getElementById('tempInput').value = (p.temp != null) ? p.temp : 20;

  document.getElementById('tsFs').value = p.Fs;
  document.getElementById('tsQes').value = p.Qes;
  document.getElementById('tsQms').value = p.Qms;
  document.getElementById('tsVas').value = p.Vas;
  document.getElementById('tsRe').value = p.Re;
  document.getElementById('tsPe').value = p.Pe;
  autoDesignNominalPe = p.Pe;
  document.getElementById('tsSd').value = p.Sd;
  document.getElementById('tsXmax').value = p.Xmax;
  document.getElementById('tsVsub').value = p.Vsub;
  const setVal = (id, v) => { const e = document.getElementById(id); if (e) e.value = v; };
  if (p.Vr != null) setVal('vrInput', p.Vr);
  if (p.FbVr != null) setVal('fbVrInput', p.FbVr);
  if (p.numDuctsVr != null) setVal('numDuctsVr', p.numDuctsVr);
  if (p.ductDiaVr != null) setVal('ductDiaVr', p.ductDiaVr);
  if (p.planarStyle) setVal('wlPlanarStyle', p.planarStyle);
  if (p.planarRearMode) setVal('wlPlanarRearMode', p.planarRearMode);
  if (p.planarRadiation) setVal('wlPlanarRadiation', p.planarRadiation);
  if (p.planarC4 != null) setVal('wlPlanarC4', p.planarC4);
  if (p.planarZLeg != null) setVal('wlPlanarZLeg', p.planarZLeg);
  if (p.planarG != null) setVal('wlPlanarRecuoG', p.planarG);
  if (p.slotW != null) setVal('slotW', p.slotW);
  if (p.slotH != null) setVal('slotH', p.slotH);
  if (p.triCount != null) setVal('triCount', p.triCount);
  if (p.triA != null) { setVal('triA', p.triA); setVal('triB', p.triB != null ? p.triB : p.triA); }
  setVal('wlShape', p.shape || 'rectangular');
  if (p.wlAngle != null) setVal('wlAngle', p.wlAngle);
  setVal('wlSlotOrient', p.slotOrient || 'horizontal');
  setVal('wlPortRouting', p.portRouting || 'straight');
  setVal('wlThickness', (p.wlThickness != null) ? p.wlThickness : 18);
  if (p.wlWidthA != null) setVal('wlWidthA', p.wlWidthA);
  if (p.wlHeightB != null) setVal('wlHeightB', p.wlHeightB);
  setVal('hpfType', p.hpfType || 'LR24');
  if (typeof p.hpfEnabled === 'boolean' && typeof setHpfEnabled === 'function') {
    setHpfEnabled(p.hpfEnabled, false);
  }
  const thEl = document.getElementById('thermalDeltaT');
  if (thEl) thEl.value = '0';
  if (typeof setLpfEnabled === 'function') setLpfEnabled(false, false);
  if (typeof setLinkwitzEnabled === 'function') setLinkwitzEnabled(false, false);
  const elNumSpkEl = document.getElementById('elNumSpk');
  if (elNumSpkEl) elNumSpkEl.value = document.getElementById('simNumDrivers')?.value || '1';
  setVal('tsLe', (p.Le !== undefined && p.Le !== null) ? p.Le : 1.5);
  setVal('tsLeExp', 1.0);
  setVal('tsZnom', p.Znom || 4);
  setVal('tsDia', p.dia || 15);
  setVal('tsCoils', '');
  setVal('tsMmsCat', p.mms_cat || '');
  setVal('tsBlCat', p.bl_cat || '');
  const pCoils = Number(p.coils) === 2 ? 2 : 1;
  const pDvcMeas = pCoils === 2 ? (p.dvc_meas || 'series') : 'single';
  if (typeof activeDriverMeta !== 'undefined' && activeDriverMeta) {
    activeDriverMeta.coils = pCoils;
    activeDriverMeta.dvcMeas = pDvcMeas;
  }
  syncSimLeToElec();
  syncSimZnomToElec({ coils: pCoils, dvcMeas: pDvcMeas });
  const ampPowPreset = document.getElementById('elAmpPower');
  if (ampPowPreset) ampPowPreset.value = Math.round((p.Pe || 300) * 1.25);

  // Calibra dinamicamente as escalas dos ranges baseados no driver
  const vbR = document.getElementById('vbRange');
  if (vbR) {
    vbR.min = Math.max(10, Math.floor(p.Vas * 0.15));
    vbR.max = Math.max(250, Math.ceil(p.Vas * 2.2));
    vbR.value = p.Vb;
  }
  const fbR = document.getElementById('fbRange');
  if (fbR) {
    fbR.min = Math.max(15, Math.floor(p.Fs * 0.5));
    fbR.max = Math.ceil(p.Fs * 2.0);
    fbR.value = p.Fb;
  }
  const useAuto = !p.manualTune;
  lastActiveTopology = p.type;
  autoDesignExactFb = null;
  autoDesignVbRef = null;
  const adSt = document.getElementById('autoDesignStatus');
  if (adSt) adSt.style.display = 'none';
  isAutoTune = useAuto;
  setTuningMode(useAuto);
  autofixWoodlockGeometry(`preset ${p.name}`, { resetToMin: !(p.wlWidthA != null && p.wlHeightB != null) });
  if (typeof updateElectrical === 'function') updateElectrical();
}

function switchTab(tabId) {
  const btns = document.querySelectorAll('.tab-btn');
  btns.forEach(b => {
    const match = b.getAttribute('data-tab') === tabId;
    b.classList.toggle('active', match);
    b.setAttribute('aria-selected', match ? 'true' : 'false');
  });
  document.getElementById('tabGrid').style.display = (tabId === 'grid' ? 'grid' : 'none');
  document.getElementById('tabExpanded').style.display = (tabId === 'expanded' ? 'flex' : 'none');
  document.getElementById('tabWoodlock').style.display = (tabId === 'woodlock' ? 'flex' : 'none');
  document.getElementById('tabElectrical').style.display = (tabId === 'electrical' ? 'flex' : 'none');
  document.getElementById('tabAudit').style.display = (tabId === 'audit' ? 'block' : 'none');

  const tb = document.getElementById('chartToolbar');
  if (tb) tb.style.display = (tabId === 'grid' || tabId === 'expanded') ? 'flex' : 'none';
  const gmWrap = document.getElementById('gridModeToggleWrap');
  if (gmWrap) gmWrap.style.display = (tabId === 'grid') ? 'inline-flex' : 'none';

  if (tabId === 'grid') {
    drawAllCharts();
  } else if (tabId === 'expanded') {
    renderExpanded();
  } else if (tabId === 'woodlock') {
    updateWoodlock();
  } else if (tabId === 'electrical') {
    updateElectrical();
  } else if (tabId === 'audit') {
    populateAuditTable();
  }
}

function updateConeFrontVolume() {
  const resEl = document.getElementById('cfvResult');
  const d1 = parseFloat(document.getElementById('cfvD1')?.value) || 0;
  const d2 = parseFloat(document.getElementById('cfvD2')?.value) || 0;
  const d3 = parseFloat(document.getElementById('cfvD3')?.value);
  const h1 = parseFloat(document.getElementById('cfvH1')?.value) || 0;
  const h2 = parseFloat(document.getElementById('cfvH2')?.value) || 0;
  const h3 = parseFloat(document.getElementById('cfvH3')?.value) || 0;
  const vFrontL = (typeof computeConeFrontVolumeL === 'function')
    ? computeConeFrontVolumeL({ d1, d2, d3: Number.isFinite(d3) ? d3 : d2, h1, h2, h3 })
    : 0;
  if (resEl) {
    resEl.innerHTML = `Volume frontal estimado (V_front): <b style="color:var(--accent);">${vFrontL.toFixed(3)} L</b>`;
  }
  return vFrontL;
}

function applyConeFrontVolumeToVsub() {
  const vFrontL = updateConeFrontVolume();
  const vsubEl = document.getElementById('tsVsub');
  if (vsubEl && Number.isFinite(vFrontL) && vFrontL > 0) {
    const cur = parseFloat(vsubEl.value) || 0;
    vsubEl.value = (cur + vFrontL).toFixed(2);
    recalculate();
  }
}
