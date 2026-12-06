## Why

Round 12 made Open in editor honest, but any 403/404 from a JetBrains IDE is read as "refused" and tells the user to turn on "Allow unsigned requests". JetBrains also answers 404 when the file does not exist, for example when the project root in Settings is wrong, so a user with the setting already on gets a wrong next step (round 12 QA defect 3). And with several JetBrains IDEs running (WebStorm on 63342, RustRover on 63343) the only way to reach the second one is a Custom URL with a hand-edited port (backlog round-13 item 2).

Roadmap feature id: `jetbrains-ide-pick` (roadmap "Next: round 13", item 2; architecture §19 R13-2).
Dependencies: round 12 `editor-open-check`.

## What Changes

- A 403/404 for the file while `/api/about` answers 2xx is a missing file, with its own message naming the path and the project root.
- The "Allow unsigned requests" message stays only when `/api/about` is refused too.
- Settings shows an "IDE" select with the JetBrains IDEs found on ports 63342-63352; the choice sets the port of the JetBrains preset.
- The no-answer message points to that select instead of the URL.

Aurelia 1: unchanged (editor opening does not depend on the framework).

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-source-navigation`: ADDED "Missing file is named"; MODIFIED "JetBrains refusal names the setting", "No IDE answer".
- `devtools-settings`: ADDED "JetBrains IDE choice", "JetBrains IDE choice without an answer".

## Impact

`src/shared/editor-link.ts` (outcome `missing`, `port`), `src/sidebar/sidebar-debug-host.ts` (messages), `src/devtools/link-handler.ts` (opens only on `opened`, unchanged), `src/sidebar/components/settings-page.*`; specs, user guide "Open in editor" and Troubleshooting, Antora `settings.adoc`, `source-navigation`/troubleshooting pages.
