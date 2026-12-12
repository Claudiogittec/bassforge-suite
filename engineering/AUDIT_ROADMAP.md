# BassForge — Audit Roadmap & Engineering Decision Brief

**Status:** Planning / review only  
**Prepared from:** Static repository audit of the state observed on 2026-11-28  
**Scope:** This document is a briefing for the next engineering agent. It does not authorize implementation, refactoring, module changes, or commits to production code.

## 1. Purpose

Review the audit observations, independently verify them against the current repository, and decide which actions are justified. The next agent is the decision-maker: it may revise priorities, reject findings, identify additional risks, and propose a bounded plan. Do not treat this document as unquestioned truth or as an implementation mandate.

## 2. Snapshot and observed architecture

Audit snapshot: branch `main`, commit `c2c1d822b04b22d0a5bd86881c64ba255bc8151a` (observed 2026-11-28; `refactor(arch): Phase 2 SRP split`). Re-check the current HEAD before acting.

- `src/` is documented as the source of truth; compiled HTML artifacts must not be edited directly.
- `scripts/build.js` assembles `index.html` and `drivers-db.html`.
- Build reportedly supports normal build, `--mirror`, and `--check` modes.
- Simulation and database sources are split across JS, CSS, templates, and data.
- Guardian tests and GitHub Actions CI provide structural, mathematical-contract, CAD, security, and regression coverage.
- Product constraints include standalone/offline operation, including `file://` compatibility, and preserving existing contracts and Golden Master references.

The static audit did not execute build, Guardian, browser automation, FreeCAD, or external CAD validation. Verify all claims and current state.

## 3. Preliminary findings to verify (not presumed defects)

### Documentation / governance
- Terminology discrepancy: some documentation appears to describe six modes/topologies while other sources and tests describe five cabinet topologies. Consider distinguishing five cabinet topologies from Free-Air analysis mode, or choose and consistently document another definition.
- The `--mirror` behavior and outcome when the destination is missing may be ambiguous. Establish a clear contract (e.g. success, skipped, failure) and whether requesting a mirror should fail or warn when the destination is unavailable.
- Governance requirements in `AGENTS.md` should be evaluated for enforceability via tests, scripts, or CI, not just documentation.

### Security
Audit context-sensitive uses and paths involving:
- `innerHTML`, dynamic HTML and DOM insertion;
- SVG, attributes, URLs and export generation;
- imports (JSON, CSV/TSV, project data), `localStorage`, URL hashes, catalog data;
- escaping and sanitization, ensuring the method is appropriate for the insertion context;
- offline dependencies and their failure behavior.

Do not assume the presence of escaping helpers guarantees safe usage everywhere. Treat imported and stored data as untrusted. Avoid broad rewrites; document exploitability and concrete evidence.

### Browser / functional validation
Guardian tests reportedly rely in part on mocked DOM and Canvas, which may validate logic but not actual rendering, browser events, downloads, file:// behavior, or external CAD consumers. Confirm this by inspecting the test harness and coverage.

### Physics / CAD independent validation
- Existing tests and Golden Masters are valuable but can share assumptions with implementation.
- Identify high-risk equations and outputs requiring independent calculation, documented references, tolerances, and reproducible test cases.
- Determine which CAD export formats require validation by external programs and what constitutes valid geometry, dimensions, and artifact integrity.

### Architecture / coupling
Inspect module dependencies, shared state, side effects, contracts, initialization order, and error propagation. Module count or file separation alone does not demonstrate low coupling. Do not propose a large refactor without measurable justification.

## 4. Suggested validation levels

Use these as candidate layers; adjust to the actual risk and cost.

- **L0 — Guardian:** existing test suite, integrity checks, invariants and regression coverage.
- **L1 — Build:** deterministic build, source/artifact parity, clean environment, mirror contract.
- **L2 — Browser:** Playwright or equivalent with real browser; critical workflows, UI, events, charts, downloads and error states.
- **L3 — Independent physics:** reference calculations / implementations, boundary cases and stated tolerances.
- **L4 — External CAD:** open and validate exported files in independent tools; verify geometry and dimensions.
- **L5 — Physical validation:** measurement and build comparisons where feasible and meaningful.

Offline and `file://` behavior should be explicit test dimensions, not assumed from the architecture.

## 5. Proposed priority bands

Priorities are provisional. The reviewing agent should make and explain its own decisions.

- **P0 — Integrity and material risk:** documentation/contract contradictions that affect safety of engineering decisions, concrete security exposure, build or source/artifact integrity risks.
- **P1 — Functional and scientific confidence:** browser QA for critical flows, independent physics references, CAD export validation.
- **P2 — Structural consolidation:** coupling and dependency documentation, enforceable governance, module freeze/approval records, maintainability improvements.

Avoid prioritizing cosmetic refactors or feature work over validation.

## 6. Review workflow (analysis before changes)

1. Verify repository HEAD, worktree assumptions, and current documentation/tests.
2. Independently confirm or refute each preliminary observation; label findings as evidence, hypothesis, or false positive.
3. Identify gaps and rank them by severity, likelihood, impact, and cost.
4. Propose alternatives and explain the technically preferred approach.
5. Define scope, module/file boundaries, contracts, test cases and acceptance criteria before any implementation.
6. Keep work to one bounded module or audit scope at a time; protect frozen modules and quantify regression risk.
7. Only implement after an explicit decision/authorization. Then validate, audit, document and report remaining risks.

## 7. Expected deliverable from the reviewing agent

Before modifying production code, report:

- current commit and scope reviewed;
- findings with file paths and evidence;
- confirmed issues versus hypotheses / non-issues;
- severity, priority, impact and rationale;
- alternatives considered and recommendation;
- proposed bounded work items with contracts and acceptance tests;
- validation layers and gaps;
- risks, limitations and whether any existing module should be frozen.

**No implementation is requested by this document.** The reviewing agent should decide whether action is warranted and request/await authorization where needed.

## 8. Audit verdict from the prior static review (provisional)

The modular architecture, governance documentation, build discipline, Guardian suite and CI were assessed as a solid foundation. The primary strategic concern was increasing complexity without sufficient independent validation—particularly real-browser QA, independently referenced physics, and external CAD validation. The preliminary recommendation was consolidation and validation rather than another large refactor.

This verdict is a starting hypothesis to be re-evaluated, not a binding conclusion.
