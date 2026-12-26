## Context
Checked at HEAD: `toItem` shows `row.title`, the event type. The row already has `detail.handler` and `detail.target`. `search` holds title, component, target and channel, not the handler. Confirmed in code.

## Verify first
- What `handlerOf` gives for a call with arguments, an inline assignment and Aurelia 1, and how long it can get. The Profiler builds "click → increment()" with `eventLabel`: use the same helper.
- Who else reads the title: the "Stop recording" rules, Copy a row, saved files, the palette. They keep the stored title.

## Decisions
- `click → addFromCode()`; without a named handler `click button.store-code-btn`; when it threw `click → fail(): handler threw`. Without either, the type alone as today.
- Accessible name and detail header use the shown name; the stored row does not change.
- An agent's rows hold title, handler and target as fields already, so nothing changes there.
