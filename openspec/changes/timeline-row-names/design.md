## Context
Checked at HEAD: `toItem` shows `row.title`, the event type. The row already has `detail.handler` and `detail.target`. `search` holds title, component, target and channel, not the handler. Confirmed in code.

## Verify first
- What `handlerOf` gives for a call with arguments, an inline assignment and Aurelia 1, and how long it can get. The Profiler builds "click → increment()" with `eventLabel`: use the same helper.
- Who else reads the title: the "Stop recording" rules, Copy a row, saved files, the palette. They keep the stored title.

Answers, from the code (no browser was run):
- A call with arguments reads as written, `choose('express')`. An assignment reads `(open=(!open))` on Aurelia 2, as in the Profiler. `click.dispatch` reads as its action. Aurelia 1 gives its own text, cut at 120 characters by the hook; Aurelia 2 has no cut.
- `eventLabel` is hook code and cuts at 60 characters. The Timeline uses the same form without the cut: the list cuts by width, and the detail header is the only place left with the whole handler.
- The stored title is used by exclude rules and their tooltip, Copy a row, saved files, "Show <title> in Profiler", the restored property of a Change row and the lookup of the Problems tab. All keep it. The palette lists no rows. "Caused by click button.save" is a text of the hook and stays.

## Decisions
- `click → addFromCode()`; without a named handler `click button.store-code-btn`; when it threw `click → fail(): handler threw`. Without either, the type alone as today.
- Accessible name and detail header use the shown name; the stored row does not change.
- The Target line stays, also when the name holds the target; the scope names only the Handler line.
- The accessible name now says ": handler threw" too, which only the list said before.
- An agent's rows hold title, handler and target as fields already, so nothing changes there.

## Results
hook.js 257,924, hook-plugins.js 17,807, hook-agents.js 29,969 and prehook.js 3,714: all unchanged.
