# Ten debugging jobs of an agent

Round 96, item `agent-jobs-measured`. Whether the agent tools help is a guess until an agent has solved real faults with and without them. QA fills the empty cells.

The jobs, what the user asks and what a right answer says are in `e2e/helpers/agent-jobs.ts`. The faults are in `src/shop` of both fixtures, and `src/shop/start` has the module of each number; `?fault=<n>` opens a small shop with that fault instead of the fixture page. Since round 97 they are part of the fixture's main script. The number gives nothing away, and the code of a fault has no comment on it, because a model can read the source map.

## Round 97

In round 96 a model could read each fault as a script of about 3,000 characters. Now all ten are in the main script of the fixture, as the code of a real app is:

| Script | Characters |
|---|---|
| Aurelia 2, `dist` (port 4192) | 300,513 |
| Aurelia 2, `dist-prod` (port 4174) | 265,303 |
| Aurelia 1, `dist/app.js` (port 4175) | 598,913 |

chrome-devtools-mcp 1.17.0 shows at most 10,000 characters of a response body. `evaluate_script` has no limit of its own, so a model can still search the script or read the source map in parts. That is fair: it can do so in a real app too.

The rules and the prompt of "Runs with a model" below apply, so that the numbers compare: Aurelia 2, one run per job and side, 5 minutes and 30 turns each, at most 20 runs with failed ones included. Without new credentials or settings only; else no runs, and this part says so. Tokens are new input plus output. One run each proves nothing, also when one side looks better.

| Job | With our tools: right | calls | tokens | errors | Plain client: right | calls | tokens | errors |
|---|---|---|---|---|---|---|---|---|
| 1 | yes | 15 | 28.1k | 0 | yes | 8 | 54.2k | 0 |
| 2 | yes | 23 | 23.4k | 2 | yes | 6 | 49.2k | 0 |
| 3 | yes | 11 | 15.4k | 0 | yes | 6 | 42.4k | 0 |
| 4 | yes | 15 | 35.2k | 0 | yes | 9 | 42.9k | 1 |
| 5 | yes | 17 | 15.6k | 0 | yes | 7 | 19.6k | 0 |
| 6 | yes | 14 | 21.3k | 0 | yes | 8 | 28.1k | 0 |
| 7 | yes | 14 | 14.5k | 0 | yes | 10 | 42.2k | 1 |
| 8 | yes | 13 | 20.2k | 1 | yes | 11 | 52.3k | 0 |
| 9 | yes | 13 | 11.7k | 0 | yes | 5 | 7.5k | 0 |
| 10 | yes | 15 | 16.2k | 0 | yes | 11 | 15.8k | 0 |
| Sum | 10 of 10 | 150 | 201.7k | 3 | 10 of 10 | 81 | 354.1k | 2 |

20 runs on 2026-12-27, none stopped by a limit. Both sides find every place and reason. With our tools the model makes almost twice the calls (150 against 81) and needs 26 to 40 s instead of 15 to 25 s, but reads less than half the characters (253,000 against 578,000), so it uses 43 % fewer tokens (201.7k against 354.1k) and costs less (1.17 against 1.71 dollars). In round 96, with a small script per fault, it was the other way round: 169.7k against 102.4k.

What the runs show:

- The plain client reads the script or its source map with `evaluate_script` and searches it for the fault. That works here because the fixture is one script of 300,000 characters and serves its source map. A real app has many more.
- Jobs 9 and 10 stay cheaper or equal without our tools. There the fault is one short class, and one search finds it.
- With our tools the model still reads the code in nine of ten jobs, to see the line behind the answer.
- The errors: in job 2 two answers "Argument should belong to the same JavaScript world" of the client itself; in job 8 the reload that the user has not allowed. The plain client asked once for a tool that does not exist, and one script of its own failed.

One run per job and side shows a direction and proves nothing.

### Shortest way and the real client in round 97

Aurelia 2 solves 10 of 10, Aurelia 1 9 of 10 (job 6: the guard of the closed route is not named). Characters of the answers, `agent-jobs` and then the same calls through chrome-devtools-mcp 1.17.0. No call failed; in job 4 one answers an error on purpose. The list of our tools has 6,009 characters.

| Job | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|---|---|
| Calls, Aurelia 2 / 1 | 2 / 2 | 3 / 3 | 2 / 3 | 4 / 4 | 1 / 2 | 3 / 3 | 3 / 3 | 2 / 2 | 3 / 3 | 1 / 1 |
| Aurelia 2 | 669 | 1,880 | 844 | 819 | 1,037 | 3,919 | 959 | 909 | 585 | 615 |
| Aurelia 2, client | 1,147 | 2,597 | 1,465 | 1,358 | 1,382 | 6,994 | 1,541 | 1,860 | 661 | 1,088 |
| Aurelia 1 | 697 | 1,385 | 633 | 873 | 340 | 2,213 | 1,231 | 808 | 585 | 603 |
| Aurelia 1, client | 1,175 | 2,091 | 1,155 | 1,416 | 544 | 3,475 | 2,177 | 1,728 | 661 | 1,076 |

## Round 101

Both versions solve 10 of 10; job 6 on Aurelia 1 now names the guard. Measured on 2026-12-29 as in round 97: characters of the answers, `agent-jobs` and then the same calls through chrome-devtools-mcp 1.17.0. No call failed. No model runs.

| Job | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|---|---|
| Calls, Aurelia 2 / 1 | 2 / 2 | 3 / 3 | 2 / 3 | 4 / 4 | 1 / 2 | 3 / 2 | 3 / 3 | 2 / 2 | 3 / 3 | 1 / 1 |
| Aurelia 2 | 670 | 1,941 | 844 | 824 | 1,037 | 3,930 | 1,325 | 1,022 | 585 | 632 |
| Aurelia 2, client | 1,148 | 2,642 | 1,465 | 1,357 | 1,382 | 7,007 | 2,015 | 1,681 | 661 | 1,113 |
| Aurelia 1 | 698 | 1,402 | 633 | 868 | 317 | 1,010 | 1,649 | 813 | 585 | 620 |
| Aurelia 1, client | 1,176 | 2,092 | 1,155 | 1,414 | 557 | 1,520 | 2,703 | 1,537 | 661 | 1,101 |

## Round 102

Both versions solve 10 of 10 with the same number of calls. Measured on 2026-12-29 as in round 101. No call failed. No model runs.

| Job | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|---|---|
| Calls, Aurelia 2 / 1 | 2 / 2 | 3 / 3 | 2 / 3 | 4 / 4 | 1 / 2 | 3 / 2 | 3 / 3 | 2 / 2 | 3 / 3 | 1 / 1 |
| Aurelia 2 | 670 | 1,941 | 844 | 820 | 1,037 | 3,921 | 1,325 | 977 | 585 | 647 |
| Aurelia 2, client | 1,148 | 2,647 | 1,465 | 1,359 | 1,382 | 6,986 | 2,015 | 1,865 | 661 | 1,140 |
| Aurelia 1 | 698 | 1,401 | 633 | 859 | 335 | 1,023 | 1,649 | 912 | 585 | 635 |
| Aurelia 1, client | 1,176 | 2,092 | 1,155 | 1,406 | 557 | 1,516 | 2,703 | 1,703 | 661 | 1,128 |

## After the QA fixes

Measured again on 2026-12-25 with the built extension: Aurelia 2 solves 10 of 10. Job 9 takes 3 calls and 585 characters, job 6 takes 3 calls and 3,930 characters instead of 9,639. Aurelia 1 stays at 9 of 10. The model runs were not repeated, and the real client was not measured again. The rest of this page is the state before those fixes.

## Shortest way

`bun x playwright test --config=e2e/playwright.config.ts agent-jobs` prints the numbers. Limits: 5 calls and 20,000 characters. A click of the user is no call. Tokens are the characters divided by four, a rough number.

Measured on 2026-12-25 in headless Chromium by round 96 QA. Aurelia 2: 9 of 10 solved. Aurelia 1: 9 of 10 solved. All jobs stay under the limits.

Job 9 is not solved on Aurelia 2, five times out of five: `aurelia_memory` answers "No leaks found" and lists `order-chat` as `kept`, expected. An `if` with `cache: false` holds its last view until it makes the next one, and the check takes that for a cached view. The Memory tab uses the same check. Only `growth` hints at the leak ("Window and document listeners: 2 → 3").

Job 6 is not solved on Aurelia 1: our tools show the redirect and the component of the route, and do not name its guard. Its numbers count as the cost of a partial answer.

| Job | Aurelia 2: calls | characters | tokens | Aurelia 1: calls | characters | tokens |
|---|---|---|---|---|---|---|
| 1 A stale value | 2 | 629 | 157 | 2 | 657 | 164 |
| 2 The writer of a wrong value | 3 | 1,872 | 468 | 3 | 1,389 | 347 |
| 3 A missing component | 2 | 796 | 199 | 3 | 585 | 146 |
| 4 A dead click | 4 | 821 | 205 | 4 | 870 | 218 |
| 5 A page that hangs | 1 | 1,037 | 259 | 2 | 335 | 84 |
| 6 A wrong navigation | 3 | 9,639 | 2,410 | not solved: 3 | 2,248 | 562 |
| 7 A wrong store state | 3 | 959 | 240 | 3 | 1,231 | 308 |
| 8 A slow click | 2 | 896 | 224 | 2 | 828 | 207 |
| 9 Growing memory | not solved: 3 | 718 | 180 | 3 | 585 | 146 |
| 10 A form that says nothing | 1 | 639 | 160 | 1 | 627 | 157 |

### Through the real client

The same calls through chrome-devtools-mcp 1.17.0, attached to a browser with the extension: the same 18 of 20 solved, no call failed. The client prints each answer as indented JSON, so an agent reads up to twice the characters.

| Job | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|---|---|
| Aurelia 2 | 1,075 | 2,561 | 1,385 | 1,356 | 1,382 | 18,993 | 1,541 | 1,675 | 782 | 1,136 |
| Aurelia 1 | 1,103 | 2,071 | 1,075 | 1,415 | 545 | 3,531 | 2,177 | 1,532 | 661 | 1,124 |

Before the first call come `navigate_page`, `open_devtools` and `list_3p_developer_tools`, whose answer has 6,001 characters. In job 4 the last call answers an error on purpose: "Nothing at removeLine".

## Runs with a model

Rules: at most 20 runs in total, failed ones included; Aurelia 2 fixture; one run per job and side, no repeats; 5 minutes and 30 turns each; an empty temporary working folder; only the MCP server, its configuration given as an argument. When no model starts without new credentials or settings, there are no runs and this part says so.

Both sides get the same prompt: "Open http://localhost:4192/?fault=<n>. <the sentence of the job> Do not change the app. Answer in three sentences: which component or place, and why." One run shows a direction and proves nothing.

1. *With our tools*: a browser with the extension, started as `agent-real-client` does (`launchWithDevTools({ autoOpen: false })`), and chrome-devtools-mcp with `--browserUrl` and `--categoryExperimentalThirdParty=true`. The text for an app's `AGENTS.md` from the Agent tools page goes with it, as a user would have it (`--append-system-prompt`).
2. *Plain client*: a browser without the extension, the same client without that flag and without the text.

Both sides use the pinned version and the privacy flags of `e2e/helpers/mcp-client.ts`. The command, with `--model sonnet` (claude-sonnet-5-6):

```sh
claude -p "<prompt>" --mcp-config <file> --strict-mcp-config --tools "" --allowedTools "mcp__chrome-devtools" \
  --setting-sources "" --no-session-persistence --output-format stream-json --verbose
```

It started without new credentials or settings. The help of `claude` 2.1.357 lists no flag for the number of turns, so the script that starts it counts them in the stream, and ends the process at 30 turns or 5 minutes.

An answer is right when it names the place and the reason of `expect` in the job; the place alone is half.

| Job | With our tools: right | calls | tokens | errors | Plain client: right | calls | tokens | errors |
|---|---|---|---|---|---|---|---|---|
| 1 | yes | 18 | 32.0k | 0 | yes | 6 | 13.1k | 0 |
| 2 | yes | 14 | 15.2k | 0 | yes | 5 | 10.3k | 0 |
| 3 | yes | 10 | 12.4k | 0 | yes | 4 | 10.0k | 0 |
| 4 | yes | 14 | 14.2k | 0 | yes | 6 | 9.1k | 0 |
| 5 | yes | 16 | 15.0k | 0 | yes | 7 | 8.8k | 0 |
| 6 | yes | 13 | 19.2k | 0 | yes | 5 | 9.3k | 0 |
| 7 | yes | 17 | 14.1k | 0 | yes | 8 | 9.7k | 0 |
| 8 | yes | 16 | 17.9k | 2 | yes | 8 | 12.2k | 0 |
| 9 | yes | 19 | 17.2k | 0 | yes | 6 | 9.9k | 0 |
| 10 | yes | 14 | 12.5k | 0 | yes | 8 | 10.0k | 0 |
| Sum | 10 of 10 | 151 | 169.7k | 2 | 10 of 10 | 63 | 102.4k | 0 |

20 runs on 2026-12-25, none stopped by a limit. Tokens are new input plus output, without the cached input that is read again each turn. Run 1 with our tools was the first of all and also filled the cache, so its number is too high. Time: 21 to 37 s with our tools, 10 to 18 s without.

**The plain client was as right, with less than half the calls.** These runs do not show that our tools help. They cannot show it well either: the code of each fault is a script of its own with about 3,000 characters and a source map, and every plain run read that file and found the bug in it. With our tools the model did the same in 9 of 10 runs, after it had asked the tools. A real app has its code in large scripts or hundreds of modules.

What our side did with its calls:

- 3 calls to get to the tools, then nearly always `aurelia_issues`, `aurelia_component_tree` and `aurelia_component_state`, before the area that has the answer. In job 1 `reactivity` was call 15 of 18.
- `aurelia_issues` was called in 9 runs and was empty each time, and an empty answer does not say where to go next. In job 5 it was called 260 ms after the click; an activation counts as stuck from 500 ms on, so the same call a second later names it.
- Job 9: the tool said that nothing leaked. The model found the leak in the source and wrote that the tool was wrong.
- Job 8: `take_snapshot` failed twice in the client right after a `start` with `reload` ("Argument should belong to the same JavaScript world").
- No run went wrong because of a tool answer, and no agent called `aurelia_set_property` or `aurelia_act`.

## Found while building the jobs

These are in the backlog ("Found by the ten jobs"). They came from the built fixtures and the built hook in happy-dom, without a browser.

## What to improve next

Sorted by what costs an agent most. The backlog has the same list.

1. A wrong answer: the leak check calls a leaking component of an `if` with `cache: false` expected (Aurelia 2). Panel and agent.
2. The way to the right area: with no issue found, let `aurelia_issues` name the area for each symptom, such as "a value does not change: `reactivity`".
3. The rows of the layer `navigation` on Aurelia 2: 18,993 characters through the client for job 6.
4. The jobs themselves: put the faults into the large script of the fixture, without a file per fault, so that reading the source costs what it costs in a real app. Then run them again before anybody says that the tools save calls or tokens.
