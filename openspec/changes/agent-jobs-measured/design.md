## Context
The ten jobs: 1. a value on the page is stale; 2. a value is wrong, who wrote it; 3. a component does not appear; 4. a click does nothing; 5. the page hangs on loading; 6. wrong route or cancelled navigation; 7. the store state is wrong; 8. a slow click or start; 9. memory grows; 10. a form does not validate, or a text is not translated.

Job 5 is a hanging activation on Aurelia 2; on Aurelia 1 it is a `canActivate` that never settles. A `claude` command is on the path of this machine; whether it runs without new credentials is not tried.

## Verify first
- Without the parameter the fixtures behave as before; the scenario "Quiet page" of the Problems tab depends on it.
- Which faults the fixtures already hold (`leaky-panel`, `slow-panel`, the slow click, the guard) and need no new code.

## Decisions
- `?fault=<job>` turns one fault on. Names in the code of a fault do not give the answer away.
- Each job has one sentence for the agent, as a user would say it, and an answer that can be checked by words: the component, the property or the place, and the reason.
- The ideal sequence has at most 5 calls and at most 20,000 characters of answers. A job that needs more is a finding about the tools, not a reason to raise the number.
- Model runs: one per job and side, no repeats, on the Aurelia 2 fixture; a time limit of 5 minutes and 30 turns each; an empty temporary working folder; only the MCP server allowed, its config given by argument. At most 20 runs in total, failed ones included.
- Without a model that starts without new credentials or settings: no runs, say so, and measure the ideal sequences only, with characters divided by four as a rough token count.
- One run per job shows direction, not proof; the report says so. It lists success, calls, tokens and errors, and what to improve next.

## Noise review
Nothing in the extension.
