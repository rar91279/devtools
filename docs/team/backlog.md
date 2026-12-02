# Backlog

Deferred follow-ups from feature triage. Each entry names the feature it came
from and why it was not done in that iteration.

## main-world-early-hook

- **Pre-existing `globalThis.Aurelia.ListenerBinding` lookup in
  `src/hook/install.ts`** (8.2 drift checklist). Reason: predates this feature
  and is outside its scope; handle in a hook cleanup change.
- **E2E coverage for paths only unit-tested**: existing global not replaced,
  `au-stopped` marks the app stopped, `aurelia-composed` gives v1, buffer cap
  at 200/37, Redux shim scenarios, the 300ms detecting delay, DI reasons
  `build`/`v1` and the read-error Retry. Reason: all pass in `bun test`; e2e
  needs new fixture variants (v1, stop, Redux) that are a separate piece of
  work.
- **E2E tooling under bun**: `bunx` is not on PATH in some environments
  (`bun x playwright ...` works), and the Playwright `webServer` still runs
  `npm run build && npm run preview` for the fixture. Reason: works today;
  switching the webServer and docs to bun is a tooling chore, not a feature
  blocker.
