## Context
- `getUnknownElements` and `getPendingActivation` (with `waitingFor`, the deepest waiting child) are hook calls already.
- Versions are proven by script addresses and package.json files, which only extension pages can read. `getPackageVersions` stands in `sidebar-debug-host.ts`; the devtools page needs the same code.
- The times of pending activations are kept only while a surface streams (`pending.setOn` in `setStreaming`).
- The advice for an unregistered element holds the component's name today, so page text stands in our advice.

## Verify first
- Without any surface shown: does `getPendingActivation` answer at all, and what does turning the tracking on cost while nothing is pending?
- How the devtools page hands over the versions: with the evaluated script, and again after new scripts load.
- Free text such as "token abc123": try the rule "a hidden word, then a space, then a word of at least 6 characters with a digit". Take it only when it hides nothing in the messages of both fixtures and of Aurelia's own errors.

## Decisions
- Same merge and same kinds as the Problems tab (`problemRows`), then the agent's ranking by weight. Repeats are one entry with `count`.
- Entry: `kind`, `text`, `advice?`, `next?`, `componentId?`, `componentName?`, `ms?`, `count?`, `waitingFor?`. `next` is the tool with its arguments, for example `aurelia_read` with `area` `errors`.
- `advice` of an unregistered element becomes "…check the spelling in the component's template." for panel and agent.
- Head of the answer: `aurelia` (major, exact version when proven) and `records` (Timeline, Messaging log, Profiler, Track updates). `off` stays: which sources collect nothing.
- Pending activations are followed from the first agent call on until DevTools closes; a hidden panel does not turn them off.

## Result
- **Without a surface** `getPendingActivation` answers, with `waitingFor`, but `since` is `null`. Its cost: the lifecycle patch is there anyway for the error log; following adds one `Map.set` and `delete`, 0.35 µs in Bun, per activation that waits for a promise, and no timer while nothing waits. An activation that began before the first agent call still has no time.
- **Versions:** the devtools page sends `{ exact, mixed }` with `provideVersions` before it evaluates the script, so the first answer has them, and waits for the proof at most 3 s of the call's 5 s. It sends them again 500 ms after a script of an Aurelia package or of Vite was added, and when the hook signals an app that started later, until DevTools closes. The proof is kept per document.
- **Free text rule: not built.** Aurelia 1 throws `Unconsumed token ${raw}` and `Unexpected token ${raw}`; for an expression with `address2` the rule would hide the very name that is wrong. The other messages of both frameworks (229 files, 6,345 texts) and of the fixtures hold no hidden word before a free word. "token abc123" stays readable, and the docs do not promise otherwise.
- **`kind`** is the kind of the Problems tab, so an error says which one it is; the other kinds are written the same way ("Stuck activation").
- Errors and warnings have no `advice`, their text and `next` say it. Mixed versions, leaks and unheard publishes have no `next`: no tool leads on yet, items 4 and 6 add theirs in `nextOf`.
- `count` stands only above 1. `waitingFor` is `{ componentId, name }`, as the hook gives it, and is read only for the entries shown.
- Bytes: `hook.js` 252,136, `hook-agents.js` 8,920 (+4,016, planned 3,400), `hook-plugins.js` 18,965, `prehook.js` 3,714.

## Noise review
The panel's advice line loses the component name, which stands beside it anyway.
