## Why
Authors of plugins write the window events and payloads by hand from the guide. Types would catch mistakes. Feature: plugin API, round 94 item 8. Depends on: nothing.

## What Changes
- A file `aurelia-devtools-plugin.d.ts` that authors copy into their project, linked from the Plugins page.
- A unit test that fails when the file and the source types differ.

Aurelia 1 and 2: the same API.

## Capabilities
### Modified Capabilities
- `plugin-api`, `user-docs`.

## Impact
`docs/antora/modules/ROOT/attachments/`, `plugins.adoc`, one test. No product code, 0 bytes. No npm package, nothing is published.
