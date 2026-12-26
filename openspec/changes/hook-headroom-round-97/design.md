## Context
Measured on cd44df97. Real build: hook.js 259,996, hook-plugins.js 19,778, hook-agents.js 29,655, prehook.js 3,714.

Scratch builds with esbuild (hook 256,080 there, plugins 19,311); only the differences count:

| Step | hook.js | hook-plugins.js |
|---|---|---|
| Helpers through `pluginKit()` (`viewsOf`, `walkRendered`, `walkV1Controllers`, `componentName`, `v1Roots`, `i18nService`, `isValidationController`) | +117 | -4,085 |
| `timelineRows`, `agentRow`, `hideUpdate` out | -1,535 | about the same up |
| `componentTree` out | -490 | same |
| `act` out | -408 | same |
| `record`, `watchProperty` out (reserve) | -918 | same |
| `valueAt` out (reserve) | -552 | same |

The first four steps leave about 2,200 bytes, minus the glue. hook-plugins.js ends near 18,200.

## Verify first
- Repeat the table with the real build after each step; write "before -> after" into the commit and the Results.
- An agent's first call now waits for the script. Check that a call right after the page start answers, and what it answers when the devtools page does not (today: `NO_ANSWER`).
- `withPlugins` reads the methods from the page's hook object, which a page can replace. Hide values and the off switch must stay in hook.js, after the answer.
- A second evaluation of the script, and an older script on a page with a newer hook.

## Decisions
- The kit first, because it makes the room the moved code needs.
- Order of the moves as in the table; stop when 2,000 bytes are free. The reserve is used only when the goal is missed.
- Masking (`mask`, `hideText`), `off()`, the claim on a recording and the tool list stay in hook.js. The moved functions get the helpers they need as arguments.
- No public hook method moves. `getUnknownElements` (about 990) would be free to move, because v2.0.0-rc.3 did not have it, but the Problems tab reads it whenever a page opens, so the script would no longer be on demand.
- Not chosen: the leak check and the resources, too large for the freed room; the framework name lists, see round 94.
- When the goal is missed, the Results say what was tried. 1,000 bytes are enough to build items 10 to 12.

## Risks
- Tests that read an agent's answer without `await` turn red; the client already accepts a promise.
