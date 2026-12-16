#!/usr/bin/env node
/**
 * BassForge SUITE - Fase 2: inventario de divergencias (SOMENTE LEITURA)
 *
 * Nao altera nada. Varre `src/` e reporta, por equacao da matriz de
 * rastreabilidade (docs/SCIENCE-TRACEABILITY.md), quantas variantes de uma
 * mesma constante/formula coexistem no codigo - a materia-prima da Fase 2.
 *
 * Uso:
 *   node scripts/phase2-audit.js           # relatorio legivel
 *   node scripts/phase2-audit.js --json    # saida JSON (para CI/diff)
 *   node scripts/phase2-audit.js --strict  # exit 1 se houver promessa de
 *                                          # seguranca sem fonte ancorada
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'src');

// Tolerar pipe fechado (ex.: `| head`) sem estourar EPIPE.
process.stdout.on('error', (err) => {
  if (err && err.code === 'EPIPE') process.exit(0);
  throw err;
});

function listJs(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listJs(full));
    else if (entry.isFile() && entry.name.endsWith('.js')) out.push(full);
  }
  return out.sort();
}

const RULES = [
  {
    id: 'EQ-ATM-04',
    title: 'Velocidade do som c(T)',
    variants: [
      { key: 'canonica', note: 'c = 20,0547605*sqrt(T_K)  ->  331,450 m/s @0 C | 343,370 @20 C (fonte única: 00-constants.js)', pattern: /20\.0547605\s*\*\s*Math\.sqrt\(/g },
      { key: 'equivalente-331.45', note: 'c = 331,45*sqrt(1+T/273,15)  ->  identica a canonica', pattern: /331\.45\s*\*\s*Math\.sqrt\(\s*1\.0?\s*\+/g },
      { key: 'variante-331.3', note: 'c = 331,3*sqrt(1+T/273,15)  ->  331,300 @0 C | 343,215 @20 C (-0,045%)', pattern: /331\.3\s*\*\s*Math\.sqrt\(\s*1\.0?\s*\+/g },
      { key: 'fixo-343.21', note: 'c fixo em 343,21 m/s (sem dependencia de T)', pattern: /343\.21/g },
      { key: 'referencia-343.37', note: 'referencia 343,37 m/s @20 C (constante declarada ou fallback de c)', pattern: /343\.37/g }
    ]
  },
  {
    id: 'EQ-MOT-03',
    title: 'Sensibilidade SPL_1W/1m',
    variants: [
      { key: 'forma-exata', note: 'spl = 10*log10(k_spl*eta0), k_spl = rho*c/(2*pi*4e-10)  ->  112,162 + 10*log10(eta0)', pattern: /k_spl|kSpl/g },
      { key: 'forma-112.4', note: 'spl = 112,4 + 10*log10(eta0)  ->  +0,238 dB vs forma exata', pattern: /112\.4\s*\+/g }
    ]
  },
  {
    id: 'EQ-ELE-03',
    title: 'Ampacidade de cabo e corrente DC',
    variants: [
      { key: 'ampacidade-empirica', note: 'maxAmp = 14,5*gauge^0,62 (sem fonte normativa)', pattern: /14\.5\s*\*\s*Math\.pow/g },
      { key: 'corrente-dc', note: 'iMax = P/(V_bat*0,82)', pattern: /pwrW\s*\/\s*\(vBat\s*\*\s*0\.82\)/g },
      { key: 'limiares-queda', note: 'limiares 5% de queda / 10,5 V no amplificador', pattern: /vDropPct\s*>\s*5\.0|vAmp\s*<\s*10\.5/g }
    ]
  },
  {
    id: 'EQ-ELE-04/05',
    title: 'SOA, EPDR e limiter',
    variants: [
      { key: 'limiares-soa', note: '3,2 / 1,8 / 1,2 / 0,9 ohm e EPDR < max(1, 0,5*Znom)', pattern: /epdrScaled >= 3\.2|>= 1\.8|>= 1\.2|>= 0\.9|0\.5 \* zTotal|0\.5 \* m\.zNom/g },
      { key: 'limiter-fatores', note: 'attack 0,50/0,25/0,15*T e release 16/8/6*T', pattern: /attFactor|relFactor/g }
    ]
  },
  {
    id: 'EQ-PLN-03/06',
    title: 'Perdas do guia planar (QtWaveguide, Qp)',
    variants: [
      { key: 'qt-waveguide', note: 'Qt = 20 (quadrado) / 24 (triangulo) - sem fonte (D-9)', pattern: /QtWaveguide\s*=/g },
      { key: 'qp-camara', note: 'Qp = 60 default - sem fonte (A-4)', pattern: /Qp\s*\|\|\s*60\.0/g }
    ]
  },
  {
    id: 'EQ-SYS-06',
    title: 'Ganho de cabine e modelo de sala',
    variants: [
      { key: 'f100', note: 'F100 = c/L_cabin (shelf heuristico, D-6)', pattern: /F100|f100/g },
      { key: 'perfil-sala', note: 'perfil de sala importado / modos de Schroeder', pattern: /importedRoomGainProfile|schroeder|Schroeder/g }
    ]
  },
  {
    id: 'EQ-THM-02/03',
    title: 'Termico (entrada manual, sem modelo dinamico)',
    variants: [
      { key: 'delta-t-manual', note: 'deltaT vem de campo manual (thermalDeltaT)', pattern: /thermalDeltaT|thermalDeltaT.*value/g },
      { key: 're-por-temperatura', note: 'Re(T) = Re*(1+0,00393*dT)', pattern: /0\.00393/g },
      { key: 'estimativa-bobina', note: 'estimativa de temperatura de bobina por razao de potencia', pattern: /estCoilC/g }
    ]
  },
  {
    id: 'EQ-MET-05',
    title: 'Auditoria de caixa .ZMA (limiares heuristicos)',
    variants: [
      { key: 'limiares-picos', note: 'pico > Re*1,12 | vale < 0,92*min(picos) | separacao > 1,18x - sem fonte (D)', pattern: /re \* 1\.12|minPk \* 0\.92|\) > 1\.18/g }
    ]
  },
  {
    id: 'GOV-SAFETY',
    title: 'Promessas de seguranca sem fonte ancorada (remover/rotular na Fase 2)',
    severity: 'safety',
    variants: [
      { key: 'linguagem-segura', note: 'texto de UI que afirma limite seguro / risco de incendio / SOA seguro', pattern: /limite seguro|risco de inc[êe]ndio|SOA seguro|seguro p\/ Classe|Est[aá]vel p\/ Classe|limiar seguro/gi }
    ]
  }
];

const files = listJs(SRC);
const findings = [];

for (const rule of RULES) {
  for (const variant of rule.variants) {
    const hits = [];
    for (const file of files) {
      const text = fs.readFileSync(file, 'utf8');
      const lines = text.split(/\r?\n/);
      for (let i = 0; i < lines.length; i++) {
        const re = new RegExp(variant.pattern.source, variant.pattern.flags.replace('g', ''));
        const m = re.exec(lines[i]);
        if (m) {
          hits.push({
            file: path.relative(ROOT, file).replace(/\\/g, '/'),
            line: i + 1,
            match: m[0],
            snippet: lines[i].trim().slice(0, 150)
          });
        }
      }
    }
    findings.push({
      eq: rule.id,
      title: rule.title,
      severity: rule.severity || 'consistency',
      variant: variant.key,
      note: variant.note,
      count: hits.length,
      hits
    });
  }
}

const summary = {
  generatedAt: new Date().toISOString(),
  srcFiles: files.length,
  totalHits: findings.reduce((a, f) => a + f.count, 0),
  safetyHits: findings.filter(f => f.severity === 'safety').reduce((a, f) => a + f.count, 0),
  findings
};

if (process.argv.includes('--json')) {
  process.stdout.write(JSON.stringify(summary, null, 2) + '\n');
} else {
  const line = (s) => process.stdout.write(s + '\n');
  line('BassForge - Fase 2: inventario de divergencias (somente leitura)');
  line('Base: ' + path.relative(ROOT, SRC).replace(/\\/g, '/') + ' (' + files.length + ' modulos .js)');
  line('Gerado em: ' + summary.generatedAt);
  line('Total de ocorrencias catalogadas: ' + summary.totalHits + ' | promessas de seguranca: ' + summary.safetyHits);
  line('');
  let currentEq = null;
  for (const f of findings) {
    if (f.eq !== currentEq) {
      currentEq = f.eq;
      line('[' + f.eq + '] ' + f.title);
    }
    line('  - ' + f.variant + ': ' + f.count + (f.count === 1 ? ' ocorrencia' : ' ocorrencias'));
    line('    ' + f.note);
    for (const h of f.hits.slice(0, 40)) {
      line('      ' + h.file + ':' + h.line + '  ' + h.snippet);
    }
    if (f.count > 40) line('      ... +' + (f.count - 40) + ' ocorrencias');
  }
  line('');
  line('Interpretacao: cada bloco com mais de uma variante e um gap de');
  line('consistencia a fechar na Fase 2 (docs/PHASE-2-PLAN.md, WP-06).');
}

if (process.argv.includes('--strict') && summary.safetyHits > 0) {
  process.exitCode = 1;
}
