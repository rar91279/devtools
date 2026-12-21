## Why

Round 78 item 1, gap G2 of `docs/team/parity-research-2026-12-21.md` (user, 2026-12-21: "Improve agentic workflows, this will close some competitor gaps"). Svelte (`list_performance_issues`), Vue (runtime health) and Effect UI (`list_problems`) give an agent one entry call that says what is wrong. Our agent needs several `aurelia_read` calls and has to know which areas to ask. One ranked list orients the agent in one call.

Aurelia 1 and 2: errors, slow interactions, leak results, warnings and unheard publishes on both; stuck activations only on Aurelia 2 (Aurelia 1 has no pending activation tracking, as `aurelia_read activations` already says).

## What Changes

- New tool `aurelia_issues`, no input: one list, worst first, of recorded errors, stuck activations, slow interactions of the last Profiler recording, components of the last Check for leaks result, Timeline warnings and publishes nobody received (Messaging log). Each entry `{ kind, text, componentId?, componentName?, ms?, count? }`, at most 50 (`truncated: true` past that), masked by Hide values like every tool.
- `off` lists, in plain words, the sources that collect nothing right now (warnings need a Timeline recording with the Warnings layer, unheard publishes need the Messaging log, slow interactions need a Profiler recording), so the agent knows what an empty list does not cover.
- The hook keeps the leaked rows (name, count, first reason) of the last finished Check for leaks, strings only, so the tool can list them; nothing else is collected and nothing runs until an agent asks.
- Read only; no UI change (UX noise check: none needed).

## Capabilities

### New Capabilities
(none)

### Modified Capabilities
- `agent-tools`: the issues tool.
- `leak-check`: the hook keeps the last result's leaked names for the agent.

## Impact

`src/hook/agent-tools.ts`, `src/hook/leaks.ts` (keep the last leaked rows), `src/hook/install.ts` (deps only if needed); unit `tests/hook-agent-tools.spec.ts`, the leak unit; e2e (written, QA runs) `e2e/tests/agent-tools-devtools.spec.ts`; docs `docs/antora/modules/ROOT/pages/agent-tools.adoc`, `docs/user-guide.md` Agent tools. `build/hook.js` about +1,000 (prototype of rounds 78 agent items on HEAD, reverted: +1,891 for items 1-3 together). No dependency, permission or manifest change.
