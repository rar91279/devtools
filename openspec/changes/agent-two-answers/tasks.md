## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first: value shown, empty and hidden by name, path and key; the panel and the agent name the same component for the same frame.
- [x] 1.3 The value; measure.
- [x] 1.4 The two functions into `parts`, then "Most time in"; measure all four files.
- [x] 1.5 Update or add the e2e spec, do not run it. Wait for state, never for a fixed time.
- [x] 1.6 Docs in sync: the page of the agent tools: both fields, and that the step is not given; one line in `CHANGELOG.md`.
- [x] 1.7 Set the row in `docs/team/backlog.md` to its new state.
- [x] 1.8 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [ ] 2.1 [e2e] With the real client on both fixtures: a slow click names the component the Profiler names; `forms` gives the value of a wrong field and hides one that matches.

## Results

Built on 2026-12-29.

- Verify 1: `hook.js` had 2,682 bytes left, so both answers are built.
- Verify 2: the panel asks by component name, its default, and by instance only when the user turned the grouping off. An agent has no such setting, so it gets the answer by name with the number of instances. The name is the same in both views. Nothing took at least half: `mostTimeIn` is left out.
- Verify 3: `mostTimeIn` in `shared/profile.ts` is split: `mostWorkIn` finds the component, for both; `mostTimeIn` adds the step, for the panel. The panel's texts and its unit tests are unchanged.
- Verify 4: a value that no getter-free read can tell is missing, not `[hidden]`; `""` stays `""`. The rule of the Validation tab, name or key in the preview, moved to `hidesPreview` in `shared/hide-secrets.ts`; the tab and the agents use it. The mask of every answer comes on top, so an agent sees `[hidden]` also inside a typed text such as `"password: x"`, which the tab shows.
- Verify 5: `user.password` hides message and value. The value of a password field under a name that Hide values does not match, such as `pin`, is shown, as in the tab and in `aurelia_component_state`.
- Verify 6: not quite true. A page that still holds the hook of an older build, after an update of the extension without a reload, gets the new agent script. There `forms` with an error, `template` and a leak in `aurelia_issues` or `aurelia_memory` answer an error until the page reloads. Earlier parts such as `storeRoot` have the same limit, and the panel asks for the reload.
- `parts` got three functions, not two: `writtenBinding`, `reasonText` and `hidesPreview`.
- The lifecycle step was measured too: 632 bytes, 299 over the bar. Not built.
- E2E: the `forms` test expects the value; a new test reads `longFrame` with `?profile=slow`. Both in `agent-tools-devtools`, for both versions; not run.
- Bytes: `hook.js` 258,454 (+1,136, 1,546 left), `hook-agents.js` 29,667 (+33, 333 left). `hook-plugins.js` 19,876 and `prehook.js` 3,658 unchanged.
