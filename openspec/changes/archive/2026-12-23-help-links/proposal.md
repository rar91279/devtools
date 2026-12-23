## Why

"User guide", "Troubleshooting" and "Why?" open a GitHub URL that answers 404, and the install steps clone the original repository, which has no Aurelia panel. The user on 2026-12-23: "yes modify links". Round 92 item 1.

## What Changes

- "User guide" opens https://rar91279.github.io/devtools/.
- "Troubleshooting" and "Why?" open https://rar91279.github.io/devtools/aurelia-devtools/2.0/troubleshooting.html.
- The install steps in `README.md`, `docs/user-guide.md` and the Antora start page clone https://github.com/rar91279/devtools.git.
- The Troubleshooting page gets the notices it does not cover yet.
- Links that credit the original project stay on github.com/aurelia/devtools.

## Capabilities

### Modified Capabilities
- `devtools-settings`, `ui-states`, `component-source-navigation`: link targets.
- `user-docs`: help links lead to a page that answers the notice.

## Impact

`settings-page.ts`, `state-notice.ts`, three docs files, the Troubleshooting page and its user-guide twin; `tests/settings-page.spec.ts`, `tests/state-notice.spec.ts`, `tests/inspector-view.spec.ts`, `e2e/tests/panel.spec.ts:568`, `e2e/tests/performance-track-devtools.spec.ts:112`. 0 hook bytes. Same for Aurelia 1 and 2. No dependency.
