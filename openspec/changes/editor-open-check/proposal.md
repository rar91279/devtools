## Why

Open in editor with the JetBrains preset does nothing for the user (WebStorm on Windows), while Zed works. The JetBrains built-in server answers 404 to requests whose `Origin` or `Referer` is `chrome-extension://…` unless "Allow unsigned requests" is on (checked against WebStorm 2026.3 on this machine, `architecture.md` §18.2), and the extension sends the request with `mode: 'no-cors'`, ignores the answer and reports "Opened … in JetBrains IDEs".

Roadmap feature id: `editor-open-check` (roadmap "Next: round 12", item 2; architecture §18 R12-2).
Dependencies: none.

## What Changes

- http(s) editor URLs are fetched without a referrer and without credentials, and the status is read.
- The JetBrains preset names the IDE (`/api/about`) and distinguishes opened, refused and no answer.
- Failures copy the path and say the next step; refused names the exact IDE setting.
- The Settings hint under the JetBrains preset names the setting.

Aurelia 1: unchanged behaviour, the same messages (editor opening does not depend on the framework).

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-source-navigation`: ADDED "Editor answer is checked", "JetBrains refusal names the setting", "No IDE answer", "JetBrains hint in Settings"; MODIFIED "Opening and feedback" (no `no-cors`, failures say why and copy the path).
- `devtools-settings`: MODIFIED "Editor hints per preset" (the new JetBrains hint).

## Impact

`src/shared/editor-link.ts`, `src/sidebar/sidebar-debug-host.ts` (`openEditorAt`), `src/devtools/devtools.ts` (link handler path), `src/sidebar/components/settings-page.*`; specs, user guide "Open in editor", Antora `settings.adoc` / `source-navigation.adoc`.
