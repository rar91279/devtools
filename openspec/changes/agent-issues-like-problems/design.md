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

## Noise review
The panel's advice line loses the component name, which stands beside it anyway.
