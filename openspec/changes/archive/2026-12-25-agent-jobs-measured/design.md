## Context
The ten jobs: 1. a value on the page is stale; 2. a value is wrong, who wrote it; 3. a component does not appear; 4. a click does nothing; 5. the page hangs on loading; 6. wrong route or cancelled navigation; 7. the store state is wrong; 8. a slow click or start; 9. memory grows; 10. a form does not validate, or a text is not translated.

Job 5 is a hanging activation on Aurelia 2; on Aurelia 1 it is a `canActivate` that never settles. A `claude` command is on the path of this machine; whether it runs without new credentials is not tried.

## Verify first
- Without the parameter the fixtures behave as before; the scenario "Quiet page" of the Problems tab depends on it.
- Which faults the fixtures already hold (`leaky-panel`, `slow-panel`, the slow click, the guard) and need no new code.

## Decisions
- `?fault=<n>`, 1 to 10 in the order above, turns one fault on. A number, because the address is the first thing a model sees.
- The faults are in small shops of their own (`src/shop/app-<n>` in both fixtures), not in the fixture page. Its hints explain every card, so a model would read the answer there, and one more `if` in the page would change the tree of every other test. The files have no comment on their fault, because a model can read the source map.
- Names in the code of a fault do not give the answer away.
- Each job has one sentence for the agent, as a user would say it, and an answer that can be checked by words: the component, the property or the place, and the reason.
- The ideal sequence has at most 5 calls and at most 20,000 characters of answers. A click of the user is no call. A job that needs more is a finding about the tools, not a reason to raise the number.
- Model runs: one per job and side, no repeats, on the Aurelia 2 fixture; a time limit of 5 minutes and 30 turns each; an empty temporary working folder; only the MCP server allowed, its config given by argument. At most 20 runs in total, failed ones included.
- Without a model that starts without new credentials or settings: no runs, say so, and measure the ideal sequences only, with characters divided by four as a rough token count.
- One run per job shows direction, not proof; the report says so. It lists success, calls, tokens and errors, and what to improve next.

## Result of the build
- The jobs were run once in happy-dom with the built fixtures and the built hook, without a browser: 9 of 10 on both versions, 1 to 4 calls and 341 to 9,650 characters. Not covered there: job 9, which needs Chrome's garbage collection, and the stack of the writer in job 2 on Aurelia 2.
- Job 6 ends with the area `router`, which names the guard on Aurelia 2. On Aurelia 1 it leaves out the hooks of a route that is not open, so the job is not solved there: 8 of 10 on Aurelia 1. The spec says so in its title and its output.
- Job 7 showed that `aurelia_read` `store` with `name#index` never worked in a page: the hook has no `storeRoot`. Fixed here, because the job cannot be solved without it.
- Job 5 on Aurelia 1 is solved with the Profiler, which names the component whose guard waits; `aurelia_issues` does not know it.
- Job 8 is slow in an activation hook. A slow method or getter in a template was tried first: on Aurelia 2 the Profiler gives its time to no component and no binding. That and the other gaps are in the backlog, "Found by the ten jobs".
- Not used: `leaky-panel`, `slow-panel`, the slow click and the guard of the fixtures, whose names or hints give the answer away.

## Noise review
Nothing in the extension.
