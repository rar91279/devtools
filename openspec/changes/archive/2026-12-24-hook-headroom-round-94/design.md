## Context
Sizes at HEAD, each module stubbed out in a scratch build with esbuild (whole hook there 255,025): framework-names 5,845, leaks 9,097, agent-tools 11,788, services 8,623, di-snapshot 6,905, expression 6,529, scope-chain 4,662, template-snapshot 4,628, messaging 4,312, memory 2,775, property-watch 2,453, force-branches 2,240, creations 2,181, interactions 2,170, console-refs 2,161, definition 1,811, converter-calls 1,599, console-formatter 1,257, unknown-elements 971. `hook-plugins.js` is 16,707 of 20,000.

## Verify first
- `grep` that only the Memory tab calls `startCreations`, `stopCreations` and `getCreations` (the agent tools do not at HEAD).
- Measure the kit: `createCreations` needs the app records, `createPatches`, `v1Records`, `v1Instance`, `eventAggregatorOf` and `registeredInstance`. Pass them through `pluginKit()`; copies of them in `hook-plugins.js` would cost more than the move saves there.
- A recording must still stop when DevTools closes, and a second evaluation of the script must not lose a running one.

## Decisions
- **H1** creations to `hook-plugins.js`: expected about 1,900 net, and the file stays under 20,000.
- **H2** merges in the largest modules (`install.ts` 41,356, `reactivity.ts` 29,600, `timeline.ts` 27,233, `profiler.ts` 23,630): repeated walks over children and views, repeated `try/errorOf` wrappers in `install.ts`, dead branches. Only identical behaviour is merged. Each step is one commit with "hook.js before -> after". A step under 20 bytes is dropped.
- **Not chosen: the framework name lists.** They are the largest single part, but the agent tools read `listContainers` in the page without the panel, and `inheritOrigins` needs the names next to the live objects. Sending the list after install would only move about 4,900 bytes past the bar. ASK USER in the roadmap; default: not built.
- **Not chosen: unknown-elements.** With creations it would not fit into `hook-plugins.js`.
- If the goal is missed, the Results say what was tried. The round needs about 900 bytes in all, so 2,000 are enough to go on. No bar is raised.
- The method-name pin changes for the three moved names only, and the spec says so.

## Risks
- Record creations waits for one more file on first use. The Memory tab must show the same busy state as today.
- Wrapping order: creations wraps after the profiler as before, because both use `createPatches`.

## Results
| Step | Commit | hook.js | hook-plugins.js |
|---|---|---|---|
| H1 creations on demand | a38eedc7 | 258,986 -> 256,705 | 16,707 -> 19,170 |
| H2 `isFunction` and `isObject` for 170 typeof checks, one Map/Set test | d0feea2d | 256,705 -> 253,958 | 19,170 -> 19,015 |
| H2 `isString` for 75 typeof checks | 5bff5c25 | 253,958 -> 253,101 | 19,015 -> 18,945 |
| H2 `byKey` and `guarded` in install.ts | cf85a4e0 | 253,101 -> 252,885 | unchanged |
| `patch.ts` keeps its own typeof, because the pre-hook bundles it | this commit | 252,885 -> 252,900 | unchanged |

- The goal is met with more than 6,000 bytes less, so the walks over children and views in the other large modules stay as they are.
- `getCreations` never loads the script: opening the Memory tab only asks whether the page records. A page without the script is not recording, which is also how a reload is noticed.
- An older build's creation methods stay when a newer script is evaluated, because they may be recording.
- V8 needs the same time for the helper and the inline check (node, 20 million checks: 13.5 to 15.5 ms against 13.4 to 16.6 ms). The page measurement is QA's.
