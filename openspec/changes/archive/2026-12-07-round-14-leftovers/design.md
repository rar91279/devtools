# Design

## Context

`patchBusOf` (`src/hook/timeline.ts`) wraps `EventAggregator.prototype.publish`:

```ts
try { publishTap?.(this, channel, message); } catch {}
recordPublish(this, channel, message);
return orig.apply(this, arguments as any);
```

`recordPublish` feeds the Event bus layer and, on Aurelia 1, `recordV1Navigation`, which calls the profiler, walks `viewPortInstructions` and runs `v1NavigationEvent` (`src/hook/router-v1.ts`), whose error branch is `typeof output?.message === 'string' ? output.message : String(output)`. The Services detail toolbar is `name | lifetime chip | summary | open-actions` in one flex row; `.services-summary { margin-left: auto }` and `.open-actions { margin-inline-start: auto }` share the free space. `property-list.ts` `change(parent, request)` calls `refresh(parent)`, which re-reads only `getExpandedValue(parent.debugId)` (the children).

## Decisions

**D1 Guard the whole tap (M1).** `recordPublish` moves into the same `try` as `publishTap`; the original `publish` is called exactly once, after the `try`, outside it, so only the page's own throw reaches the caller. A failed record costs that one row.

**D2 Safe error text.** `v1NavigationEvent` builds `event.error` through a local `safeText(output)`: `output.message` when it is a string, else `String(output)` inside `try`, else "Navigation failed". The row is still recorded with that text.

**D3 Toolbar order.** `.services-summary` loses `margin-left: auto` (keeps its muted colour, ellipsis and narrow-layout hiding). The order stays name, lifetime chip, state word, then the open actions at the right end through the shared `open-actions` rule.

**D4 Parent preview.** After a successful `addPropertyEntry` or `deletePropertyEntry`, `change()` also reads the parent row's own value again (the same read the inspector uses for the row on refresh) and replaces `parent.value` with it before refreshing the children. A failed change leaves both untouched and shows the existing error.

**D5 Archive.** Before item work ends, `openspec archive` runs for `round-13-leftovers`, `quiet-on-other-sites`, `keep-selection-on-reload`, `store-budget-and-pause`, `deep-editing`, `slow-interactions` and `useful-leak-check` with `--skip-specs --yes`, because round 14 already synced their specs into `openspec/specs/*` (QA round 14); first check each change's ADDED requirement names exist in the main specs, and `git diff --stat openspec/specs` must show no change from the archive.

## Copy

- Aurelia 1 navigation error row whose reason cannot be turned into text: "Navigation failed".
- No other new words.

## Risks

The fallback text hides an unusual rejection reason; the Timeline row and the Console (aurelia-router logs the reason itself) still show that the navigation failed.
