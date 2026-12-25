## Context
`hook-plugins.js` is the pattern: an IIFE that adds methods to the installed hook once per build. There the panel loads it; here it must be the devtools page, since no panel may be open.

Measured with a sketch in esbuild, minified; the repo was not changed. esbuild gives 249,763 bytes for hook.js at HEAD, the real build 253,669, so read the differences:

| Part | Bytes |
|---|---|
| `hook.js` without `issues`, `profile` and `report`, with the loader | -2,666 |
| Those parts, now in `hook-agents.js` | 3,764 |
| Problems 2,243, flow chains 7,005, compare 910, startup 2,417, state diff 560, ranking 2,327, leak texts 1,421, versions 1,489, `observeTitle` 808, cancel text 265 | |
| All of these together, shared parts once | 17,855 |

So `hook-agents.js` ends near 21,600 bytes before the glue of items 2 to 8, which leaves about 8,000 for it. `hook.js` has about 9,000 left after this item.

## Verify first
- The path of the signal: the content script forwards hook events already, without a streaming check (`inspect-request` uses it). Does it arrive in the devtools page when no surface was ever shown, on both fixtures?
- Proved in `agent-real-client`: a tool may answer late (5 s tried), and `open_devtools` loads the devtools page without a panel. The agent can call before the hook has its extra script, so the wait below is the normal first call.
- `hookBuildStamp()` follows imports of shared modules one level deep only. `flow-chains` imports `format`, which imports `value-preview`: make it follow all levels, or an old page keeps old judgement.
- Panel and hook of the same build only: the pinned hook method names stay, new ones are added.

## Decisions
- **`hook.js` keeps** discovery, names, schemas, descriptions, masking, simple reads and who owns a recording. Discovery answers at once.
- **The signal** is one event `agents-wanted` without a payload, sent like `inspect-request`. The devtools page takes nothing from it: it evaluates its own file in the top frame of its own tab, once at a time, and only when the script is missing. Any page can forge the signal; all it gets is this script.
- **Waiting:** a call waits up to 5 s. Then it answers `{ error }`: "The extension did not answer. Close and open DevTools on this tab." Calls that wait together share one load.
- **Moved, not copied:** `problems.ts`, `profile-compare.ts`, `startup.ts`, `flow-chains.ts`, the reason texts of `format.ts` (`observeTitle`, `modeTitle`), and the texts of the leak check (`reasonText`, `growthLines`, `COUNT_ROWS`). Each moves with the item that first uses it, so no item ships unused bytes.
- **Page text:** `advice` and `next` are constant sentences of ours. Names, messages and values of the page stand in their own fields, masked and cut at 500 characters. A shared text that puts a page name into advice is reworded for both sides.
- **Masking** happens in one place: the answer of `hook-agents.js` passes through `hook.js`, which masks it before it leaves.
- Later items must stay within the bars: stop and report at 29,500 bytes of `hook-agents.js`.

## Result
- The real build: `hook.js` 251,953 bytes (253,959 before), `hook-agents.js` 4,904, `hook-plugins.js` 18,965, `prehook.js` 3,714. `hook.js` got 2,006 smaller, not 2,666: the masking inside texts stayed there and grew.
- The hook hands its data over: `provideAgents({ issues, profile })` is the one new hook method.
- "At most once per document" is kept in the devtools page by the page's `performance.timeOrigin`; a load that never answered is forgotten with the next document.
- `stop` waits for the script before it stops, so a call without an answer loses no recording.
- Masking inside texts left some values readable: after another key (`Error: token=x`), after `=>`, in escaped, single or cut quotes, after `Bearer`, in the rest of an `Authorization` or `Cookie` line, and in every tool but `aurelia_issues`. All tools use one function now. Free text without a separator, "token abc", stays readable as before.
- Only the ranking was shared here; the other modules move with items 2 to 7.

## Noise review
Nothing visible in the panel.
