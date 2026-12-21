## Context

Read on HEAD `d3d6bc93`. `memory-tab.ts:74-94` `summaryText` returns one string (the names come from `componentNames` and `nameChanges`); `memory-tab.html:27` prints it; `:38-42` rows have no muted class and `memory-tab.css` has no rule for it; `:16` "Check for leaks" has `disabled.bind="recordingCreations"` and no title. `leak-check.ts:46-51` `growthLines` lists every grown `COUNT_ROWS` measure; `rows` (`:111-122`) carry `reasons` (`LeakReason` kinds `listener`, `subscription`, `interval`, `signal`, `bindings`, `path`, `src/shared/types.ts:874-880`). The panel shell has `searchComponents(text)` (`panel-app.ts:631`), already used by the Overview.

## Verify first

1. Unit at HEAD: a table row with change "–" has no muted class (fails after the change).
2. Read `nameChanges` and the first-snapshot branch to list every place a component name is printed in the summary; the screen-reader text of the summary must stay one sentence.
3. Check the subscription reason's kind name in `LeakReason` (`:875`) and which `COUNT_ROWS` key each reason kind explains.

## Decisions

**D1** `summaryParts(snapshots)` returns `Array<{ text: string } | { name: string, text: string }>`; `summaryText` stays as `parts.map(p => p.text).join('')` for tests and the announcement. The template renders `name` parts as `link-btn` buttons titled "Search <name> in Components", calling `shell.searchComponents(name)`.

**D2** `<tr class="${row.change === '–' ? 'memory-unchanged' : ''}">`, CSS `.memory-unchanged { color: var(--text-muted) }`.

**D3** "Check for leaks" title: "Stop recording creations first" while disabled, none otherwise.

**D4** `growthLines(before, after, rows)` drops: `components` when any leak row is listed; `listeners` for a `listener` reason; `messageSubscribers` for a `subscription` reason; `signalSubscribers` for a `signal` reason; `bindings` for a `bindings` reason. Views and DOM nodes always stay (no reason names them).

## Noise check (UX expert)

Links add no text; muted rows and the dropped growth lines take noise away; the title replaces a silent disabled button.

## Not done

- No link for names in the leak rows (they already have Log, Sources and Editor).
