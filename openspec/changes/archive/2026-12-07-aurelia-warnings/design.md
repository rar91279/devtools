# Design

## Context

The hook is evaluated in the page only while DevTools is open (`devtools.ts` injects `build/hook.js`). Timeline rows are kept in the hook's ring buffer per layer (`events`, `event-bus`, `navigation`, `errors`) and pushed while streaming; the Errors layer already renders a message, a site with "Open in Sources" and a stack through the shared stack list. `src/hook/origins.ts` `trimStack` drops our own frames and `src/shared/stack.ts` `appFrameFirst` orders app frames first. Aurelia 2 dev builds call `console.warn('[DEV:aurelia] …')` (checked in the fixture's `@aurelia/*` `index.dev.mjs`); Aurelia 1's aurelia-logging console appender calls `console.warn('WARN [<logger id>]', …)`.

## Decisions

**D1 Wrapper.** `src/hook/warnings.ts` replaces `console.warn` once per page when the hook installs (not in the pre-hook). The wrapper calls the original first with the same `this` and arguments and returns its result; everything after it runs inside `try {} catch {}`. A call matches when its first argument is a string starting with `[DEV:aurelia]`, matching `^AUR\d{4}`, or starting with `WARN [`. Other calls cost one `typeof` and one string test. Opt-out and hook teardown restore the original (only if `console.warn` is still our wrapper).

**D2 Rows.** Text = the arguments joined like the Console would show strings (non-strings through the existing sanitizer's one-line preview), cut at 2000 characters. Same text as an existing warning row of this document: `count += 1`, `lastAt` updated, the row pushed again as an update. New text: a row of layer `warnings` with `title` = first line without the `[DEV:aurelia] ` prefix (at most 200 characters), `detail.message` = full text, `count: 1`, `stack` = `trimStack(new Error().stack)` and `site` = its first app frame. At most 200 distinct warnings per document; later new texts are counted in the layer's dropped count ("Dropped events notice" words).

**D3 Timeline.** Layer chip "Warnings" (tag "Warning", title "Show or hide Aurelia warnings printed by development builds"), after Errors, on Aurelia 1 and 2, on by default, persisted like the others. Rows use the existing `--warn` colour token for the left border. A row with `count > 1` ends with " (<n>×)". The Event section shows the message as text, "Printed <n> times" (or "Printed once"), "Open in Sources" for the site, and the stack list. Empty layer on a production build: the Timeline's existing empty text; the user guide says production builds print no warnings.

**D4 Contract.** `TimelineLayer` gains `'warnings'`; `TimelineRow.count?: number`; `configureTimeline` accepts and returns it on both versions.

## Copy

- Chip "Warnings", tag "Warning", title "Show or hide Aurelia warnings printed by development builds"
- Row suffix " (<n>×)"
- Detail: "Printed once" / "Printed <n> times"
- Fixture button "Warn twice"

## Risks

A page or another extension that replaces `console.warn` after the hook drops our wrapper; warnings then stop silently and the chip shows 0. The component that caused a warning is not named (no reliable owner while Aurelia prints); the first app frame points at the code instead.
