## Context

`.wf-name` loses its background to the translucent `--bg-hover` and `--bg-selected` (`profiler-waterfall.css:76`). Ids are `tl-<n>` (`src/hook/timeline.ts:290`). The panel keeps the rows of the earlier page and starts reading at 0 again.

Contracts: `architecture.md` section 4. New in `types.ts`: nothing.

## Verify first

1. Router History uses `nav-<seq>` (`router-tab.ts:903`). Check with a test whether `seq` starts again while the old rows stay.
2. Who else holds a row id: causes of store actions, messages, activities and updates, "Set from", saved Timeline files, `rowIdOf` for joined rows.

## Decisions

- The number of the page is added where the panel takes over a row, so every link of that page gets it too. No hook bytes.
- A link from an earlier page finds the row of that page.
- Saved files keep the ids of the hook. Loading an old file works as before.
- Layered background: the solid colour below, the translucent one above. No new token.

## Risks

- A cause that arrives before the page number has changed would point to the wrong page. Test the order of events at a reload.
