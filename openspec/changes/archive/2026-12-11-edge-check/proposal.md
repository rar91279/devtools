## Why

The user guide does not say whether the extension runs in Microsoft Edge. #114 waited because Edge was not installed on the build machine; Edge 158.0.4370.61 now is. "What the extension does on other pages", the row's other half, has been in the guide since `4ef506dc`.

Roadmap feature id: `edge-check` (roadmap "Next: round 33", item 6). Dependencies: after item 1 (`v1-at-scale` rebuilds the v1 fixture); it adds an optional `channel` to `e2e/helpers/devtools-cdp.ts`, which item 4 only reads. Closes #114 if Edge loads the build.

## What Changes

- First: launch Edge 158 headless through Playwright (`channel: 'msedge'`, a temporary profile, `--headless=new`) with `--load-extension`; if Edge ignores the flag, try `--enable-unsafe-extension-debugging` with CDP `Extensions.loadUnpacked`. Record which works.
- If one works: an opt-in `e2e/tests/edge-devtools.spec.ts` (`EDGE=1`) on both fixtures: the detector lights up, the Aurelia panel opens, the tree loads, and the Elements pane shows the component. The guide's Install section and the Antora page gain one sentence: "Microsoft Edge: load the same `dist` folder in `edge://extensions` with Developer mode on; checked with Edge 158."
- If neither works: #114 goes back to the user with a two-minute check by hand, and the sentence waits for it.

Not included: an Edge Add-ons listing, Edge-specific code, Edge in the default suite.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `release-packaging`: ADDED "Microsoft Edge check" (the same build is checked in Edge and the guide says so; removed before the item's last commit if Edge cannot be automated).

## Impact

`e2e/helpers/devtools-cdp.ts` (`launchWithDevTools` gains an optional `channel`), new `e2e/tests/edge-devtools.spec.ts`, `docs/user-guide.md` (Install), `docs/antora/modules/ROOT/pages/index.adoc`, `docs/team/backlog.md` #114. No product code, permission, dependency or pre-hook byte. Not a recording path.
