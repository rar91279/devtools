## Context
Measured at HEAD with a build of the sketch: 253,587 to 253,148 bytes. Containerless, Shadow DOM and slots come from `getDefinition()` for the Definition section and stay there.

## Verify first
- No reader is left: panel, Elements pane, Sources pane, `agent-tools.ts`, the plugin API and its types, and the e2e specs that read the snapshot from the page (`reactivity`, `hook-value-preview`, `panel`).
- "A published panel's calls load unchanged" is about the calls and their arguments; those stay. The panel and the hook come from the same installed extension, and a page with an older hook is told to reload.

## Decisions
- Fields go, the call stays. `bindings` and `controllers` are unchanged, because round 96 reads them for agents.
- `definitionInfo` is no longer imported here.

## Noise review
Nothing to see.

## As built
- hook.js 253,590 to 253,143 bytes (-447).
- The unused types `RepeatItem.key` and `TemplateInstructionInfo` are gone too; the hook never answered the first.
- Containerless and Shadow DOM stay covered on both versions by `hook-definition`.
