## ADDED Requirements

### Requirement: App that starts after the pre-hook stood down
An app that starts after the pre-hook stood down (3 s after load on a page where nothing was seen) SHALL still be detected and inspectable with DevTools open; its Store SHALL work without time travel.

#### Scenario: Start after 5 seconds [e2e]
- **WHEN** the Aurelia 2 fixture is loaded with `?delayStart=5000` and DevTools open
- **THEN** the Components tree lists `user-card` and the Store tab shows "Time travel is off: this store does not keep past states."

### Requirement: Compat run against new Aurelia 2 releases
A separate command, `AURELIA_TAG=<npm dist-tag or version> bun x playwright test --config=e2e/compat/playwright.config.ts` (default `latest`), SHALL install that Aurelia 2 release into `e2e/fixtures/aurelia-app-compat`, build the v2 fixture's sources with it and run a smoke set: tree, inspector edit, Timeline navigation, Store action, Profiler activity, Warnings layer. The default e2e run SHALL NOT include it or use the network.

#### Scenario: Smoke set [e2e, compat]
- **WHEN** the compat command runs with `AURELIA_TAG=latest`
- **THEN** the tree lists `user-card` and editing `users[0].name` changes the first card

#### Scenario: Unknown tag [compat]
- **WHEN** the command runs with a tag npm does not have, such as `next` (the newest `aurelia` builds are tagged `dev`)
- **THEN** it stops before installing and lists npm's tags with their versions
