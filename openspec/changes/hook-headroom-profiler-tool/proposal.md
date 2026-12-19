## Why

`build/hook.js` is 249,498 bytes against the user's hard bar of 249,800 (302 left), so the `aurelia_profiler` agent tool dropped at round 69's budget stop (777 bytes measured as built) cannot land. The minified hook still spells out the same long built-in calls hundreds of times (`Array.isArray(` 70 times in hook sources, `Object.getPrototypeOf(` 23, `Object.getOwnPropertyDescriptor(` 15, `Object.keys(` 44), and its two overlay style sheets keep their source spacing. Cutting those frees bytes with no behaviour change, and the freed bytes pay for the Profiler tool.

Feature id: `hook-headroom-profiler-tool` (round 70 group A; backlog "Round 69" group A "Dropped at the budget stop"). Dependencies: `agent-tools-more` (archived).

## What Changes

- Hook headroom, no behaviour change: hook-only short aliases for built-in statics, compact overlay and update-flash CSS text, each measured and committed on its own. Target at least 1,100 bytes freed. The 249,800 bar is never raised.
- `aurelia_profiler { action: start | stop | status }`, built only if at least 250 bytes stay free after it: `start` starts a Profiler recording unless one runs (then "Already recording" note), `stop` stops only a recording the agent started and answers a per-activity summary, `status` answers the profiler status. The PO counts start and stop as a recording toggle (A2 default NO stays: no app writes).

Not changed: the pre-hook (3,714 of 3,840; it bundles `subscribe-recorder.ts` and `devtools-optout.ts`, which keep their code), `hook-plugins.js` (14,661 of 16,000; it may only shrink or stay), the open user questions A1 and A2 (defaults kept).

## Capabilities

### Modified Capabilities
- `agent-tools`: the Profiler tool, and the "Tools write only one property" rule names the Profiler recording toggle as the one allowed state change besides the property write.

## Impact

- `src/hook/natives.ts` (new, hook only), the hook modules that use the aliased statics, `src/hook/overlay.ts`, `src/hook/updates.ts`, `src/hook/agent-tools.ts`.
- Tests: `tests/hook-agent-tools*.spec.ts` (profiler tool), existing hook unit tests unchanged; e2e agent tools spec gains the profiler call (written, not run).
- Docs: `docs/user-guide.md` agent tools list, Antora agent tools page.
