# Ten debugging jobs of an agent

Round 96, item `agent-jobs-measured`. Whether the agent tools help is a guess until an agent has solved real faults with and without them. QA fills the empty cells.

The jobs, what the user asks and what a right answer says are in `e2e/helpers/agent-jobs.ts`. The faults are in `src/shop/app-<n>` of both fixtures; `?fault=<n>` opens a small shop with that fault instead of the fixture page. The number gives nothing away, and the code of a fault has no comment on it, because a model can read the source map.

## Shortest way

`bun x playwright test --config=e2e/playwright.config.ts agent-jobs` prints the numbers. Limits: 5 calls and 20,000 characters. A click of the user is no call. Tokens are the characters divided by four, a rough number.

Job 6 is not solved on Aurelia 1: our tools show the redirect and the component of the route, and do not name its guard. Its numbers count as the cost of a partial answer.

| Job | Aurelia 2: calls | characters | tokens | Aurelia 1: calls | characters | tokens |
|---|---|---|---|---|---|---|
| 1 A stale value | | | | | | |
| 2 The writer of a wrong value | | | | | | |
| 3 A missing component | | | | | | |
| 4 A dead click | | | | | | |
| 5 A page that hangs | | | | | | |
| 6 A wrong navigation | | | | not solved: | | |
| 7 A wrong store state | | | | | | |
| 8 A slow click | | | | | | |
| 9 Growing memory | | | | | | |
| 10 A form that says nothing | | | | | | |

## Runs with a model

Rules: at most 20 runs in total, failed ones included; Aurelia 2 fixture; one run per job and side, no repeats; 5 minutes and 30 turns each; an empty temporary working folder; only the MCP server, its configuration given as an argument. When no model starts without new credentials or settings, there are no runs and this part says so.

Both sides get the same prompt: "Open http://localhost:4192/?fault=<n>. <the sentence of the job> Do not change the app. Answer in three sentences: which component or place, and why." One run shows a direction and proves nothing.

1. *With our tools*: a browser with the extension, started as `agent-real-client` does (`launchWithDevTools({ autoOpen: false })`), and chrome-devtools-mcp with `--browserUrl` and `--categoryExperimentalThirdParty=true`. The text for an app's `AGENTS.md` from the Agent tools page goes with it, as a user would have it (`--append-system-prompt`).
2. *Plain client*: a browser without the extension, the same client without that flag and without the text.

Both sides use the pinned version and the privacy flags of `e2e/helpers/mcp-client.ts`. The command, not tried yet:

```sh
claude -p "<prompt>" --mcp-config <file> --strict-mcp-config --tools "" --allowedTools "mcp__chrome-devtools" \
  --setting-sources "" --no-session-persistence --output-format stream-json --verbose
```

The help of `claude` 2.1.357 lists no flag for the number of turns, so the script that starts it counts them in the stream, and ends the process at 30 turns or 5 minutes.

An answer is right when it names the place and the reason of `expect` in the job; the place alone is half.

| Job | With our tools: right | calls | tokens | errors | Plain client: right | calls | tokens | errors |
|---|---|---|---|---|---|---|---|---|
| 1 | | | | | | | | |
| 2 | | | | | | | | |
| 3 | | | | | | | | |
| 4 | | | | | | | | |
| 5 | | | | | | | | |
| 6 | | | | | | | | |
| 7 | | | | | | | | |
| 8 | | | | | | | | |
| 9 | | | | | | | | |
| 10 | | | | | | | | |

## Found while building the jobs

These are in the backlog ("Found by the ten jobs"). They came from the built fixtures and the built hook in happy-dom, without a browser.

## What to improve next

To fill in after the runs, sorted by what costs an agent most.
