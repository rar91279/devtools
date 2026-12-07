# Tasks

QA item. E2E headless, never `HEADED`, never ports 4180/4181. Local only: the zip stays in the scratch folder; nothing is tagged, pushed or uploaded.

## 1. Checks

- [ ] 1.1 D1 unit, lint, build, fixture builds; record counts.
- [ ] 1.2 D1 full Playwright once; Aurelia 1 specs three times.
- [ ] 1.3 D1 docs screenshots (default) and `STORE=1`; commit regenerated store images.
- [ ] 1.4 D1 soak ten minutes; readings in the report.
- [ ] 1.5 D1 pre-hook bytes; `openspec validate --specs --strict`.

## 2. Measure and walk

- [ ] 2.1 D2 Store overhead and recording cost.
- [ ] 2.2 D3 walkthrough gaps.
- [ ] 2.3 D4 package check.

## 3. Report

- [ ] 3.1 `docs/team/qa-rc1.md`: every result, the D5 manual list, defects.
- [ ] 3.2 Defects fixed here (TDD, each with its test) or listed as round 22 item 12.
- [ ] 3.3 D6: roadmap status line; sync spec `release-packaging`; `openspec validate rc1-qa --strict`; archive `rc1-qa`.
- [ ] 3.4 Senior Engineer review of any fix.
