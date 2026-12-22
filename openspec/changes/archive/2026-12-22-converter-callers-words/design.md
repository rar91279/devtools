## Context

HEAD `9cb18d86`.
- `resources-tab.ts:180-185` builds the row text with a leading "· " and "×count".
- `resources-tab.html:86` holds "Calls while recording".
- `sources-app.ts:57` says "Called by".
- `router-tab.ts:806` sets `extra: ['page load', redirect]`.

## Verify first

1. Grep `e2e/`, `e2e/docs/`, `tests/` and `docs/` (except `timeline.adoc`) for "Calls while recording", "×" in converter rows, "from view" and "page load" Details.
2. Confirm that the Router History kind column (the `page load` kind word) is a separate field from Details, so only Details change.

## Decisions

**W1** Row text: `${expression}${target ? ` → ${target}` : ''}${mode === 'fromView' ? ' · fromView' : ''} · ${count} ${count === 1 ? 'call' : 'calls'}`. The template puts "<link> · " before it only when `componentId` is set.

**W2** Section header "Called by", count = callers. The header title is unchanged. The requirement keeps its name "Calls while recording", so the spec history stays readable.

**W3** The "Used in" title for value converters adds the recording sentence. No new visible text.

**W4** Router Details "Page loaded".

The UX expert reviews before the commit.

## As built

- Verify 1: the old words were only in `resources-tab.ts|html`, `router-tab.ts`, their unit specs, `resources-devtools`, `router-devtools:196` and `router-tab:38/256` (e2e), the guide, `resources.adoc` and `router.adoc` (and `timeline.adoc`, left alone). `e2e/docs/` had none. Hook tests keep `trigger: 'page load'`: that is the event field, not Details.
- Verify 2: the row kind (`kind: 'page load'`, used for the `extra-page load` class) is separate from Details, so only Details changed.
- W1: the separator after the component is built in `callItems` (`componentId ? '· ' : ''`) instead of the template, so the row stays one text span and no whitespace node lands between link and text.
- W3: the "Used in" title moved to a `usedInTitle` getter.
- The UX review is part of QA 3.1 (no new visible text; one sentence added to an existing title).
