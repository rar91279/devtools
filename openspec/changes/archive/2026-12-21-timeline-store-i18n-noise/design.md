## Context

Read on HEAD `d3d6bc93`.
- `timeline-tab.ts:144-147` `ownFields` capitalises detail keys and drops values equal to the title; the hook (`src/hook/timeline.ts:701-702`) strips "[DEV:aurelia] " from a warning's title but keeps the raw text in `detail.message`, so Message shows. `printedText` (`:711-715`) and `timeline-tab.html:170`. Error rows carry `detail.source` of type `ErrorSource` (`'error' | 'promise' | 'lifecycle' | 'navigation'`, `src/shared/types.ts:623`).
- `store-tab.html:96-101` column header row (#, Action, Changes, Time); `:128` `.store-pinned` with `background: var(--bg-active)` (`store-tab.css:153-160`).
- `i18n-tab.ts:198-206` `answeredBy`; `i18n-tab.html:72` header `nav-action` Reveal for `firstUse`.

## Verify first

1. Read an error row's and a warning row's `detail` on both fixtures (unit fixtures or the hook unit tests) to list every key shown; confirm where "Code" comes from (an `AURxxxx` warning or an error `code`).
2. Grep `e2e/` and `e2e/docs/` for `timeline-printed`, `Printed`, `'Source'`, `store-pinned`, `has its own text` and the i18n header reveal selector.
3. Check the Store column widths with one more column (the pinned column takes the space the chip had; `column-menu` lists it only while pinned).

## Decisions

**D1** `ownFields` for errors maps `source` to the term "Raised in" and the words above; other layers unchanged.

**D2** For warnings, drop `message` when `message.replace(/^\[DEV:aurelia\] /, '').split('\n')[0]` equals the title (a longer message keeps its other lines), drop `code` when the title contains it; delete `printedText` and its `<p>`.

**D3** Store: a `store-col-pinned` header span with the path text (title "Value of <path> after each action") rendered only while pinned; `.store-pinned` loses its background and padding and uses `--text-muted`.

**D4** i18n: render the answer line only when `answeredBy` is not "<active> has its own text"; remove the header `nav-action` (Used on page keeps its per-row Reveal).

## Noise check (UX expert)

Every item removes text or decoration; the Store header is a column title where a column already exists.

## Not done

- 3.31 second half (fold Aurelia runtime frames by function name for bundled builds): the finding marks it optional and production bundles minify the names, so a fold would guess. Not built.
- 3.32 ("page load /" becomes "Page loaded at /"): the title is built in the hook from the trigger word that Router History shares, and five requirements and about 40 e2e lines quote it; the gain is one word. Not built, listed in the closing report.
