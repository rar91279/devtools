## Why

Round 58 left two items (roadmap "round 58" status, backlog "## Round 58"):

- The new `table-columns-devtools` test "Store, Messaging and Router history columns resize, hide, survive reopening and reset on Aurelia 2" failed once in 60 runs during the round 58 QA (then 22 of 22 alone). Cause unknown; the step that failed was not recorded.
- The agent tools (`src/hook/agent-tools.ts`) mask only the default secret keys (`DEFAULT_HIDE_KEYS`) and ignore the user's Hide values setting, a documented limit. It is cheap to lift: the devtools page already replays stored settings into the hook after every install and on storage changes (`PREF_HOOK_CALLS` in `src/devtools/devtools.ts`), with or without a surface open.

Feature id: round 58 leftovers of `agent-tools` and `list-columns`. Dependencies: none.

## What Changes

- Measure first: reproduce the columns flake under load and fix its cause (test or product); if it does not reproduce, record the counts and leave it a watch.
- The devtools page sends the stored Hide values pattern to the hook (`setHideKeys(text)`) after each hook install and when the setting changes; the agent tools mask with that pattern. An empty pattern masks nothing (as for exports); an invalid stored value never reaches the hook (the preference reader already drops it), so the hook keeps the default.
- The Settings hint and the guide name the agent tools; the guide drops "Your own Hide values setting is not applied here".

Aurelia 1: both parts are version independent; the agent-tools e2e runs on both fixtures.

## Capabilities

### Modified Capabilities
- `agent-tools`: the state and Timeline tools mask keys matching the user's Hide values pattern.

## Impact

- `src/devtools/devtools.ts` (`PREF_HOOK_CALLS` row with a string argument), `src/hook/agent-tools.ts`, `src/hook/install.ts` (`setHideKeys`), `src/sidebar/components/settings-page.ts` (hint text), `docs/user-guide.md`, Antora agent-tools page, `openspec/specs/devtools-settings` hint wording if quoted.
- `e2e/tests/table-columns-devtools.spec.ts` (or the product code the measurement points at).
- Unit `tests/hook-agent-tools.spec.ts`, the devtools page test for `PREF_HOOK_CALLS`; e2e `agent-tools-devtools` on both fixtures.
- No new dependency, permission or manifest entry; no pre-hook byte.
