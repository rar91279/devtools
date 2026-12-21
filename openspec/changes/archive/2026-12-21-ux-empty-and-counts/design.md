## Context

Read on HEAD `e90e8071`. Bytes (built): `build/hook.js` 254,206 of 260,000, `hook-plugins.js` 16,707, pre-hook 3,714. Everything here is panel-side.

At HEAD (all still open):
- `services-tab.html:110-125` Used by: no count slot, body "No component uses it." (`usedByEmpty`).
- `resources-tab.html:64-65` Used in: an `h3`, not a `.section`.
- `inspector-view.ts:398` builds "Goes to: n"; `inspector-view.html:445` renders the `dt` always.
- `overview-tab.html:46` "No router, no store"; `:48` "This page" always.
- `store-tab.html:224` Action payload shows whenever `showPayload`.
- `shared/profile.ts:72` `${span.name} updates (${count})`; `profiler-tab.ts:114` `${b.count}×`; `:834` `${name} ×${n}`.
- `memory-tab.ts:83` `${name} ×${n}`; `leak-check.ts:111-112`, `leak-check.html:46` `×${row.count}`.
- `inspector-view.html:189` `dep-shadow` long "in N containers" / short "×N" form.
- `store-tab.html:63` unpin button text `×` inside the chip.
- Repeat context count from all overrideContext rows, rows from `contextRows` (flags left out).

## Verify first

1. Grep every place above again at the start; an item already true is skipped and named in the commit body.
2. Grep `openspec/specs`, `e2e/`, `tests/`, `docs/` for each old text ("No component uses it", "No router, no store", "No errors, nothing recording", "updates (", "×", "Selected row" is not this change) and list the hits before editing, so specs, e2e and docs change in the same commits.
3. Confirm the Inspector DI section's count-slot markup (`section-count` or similar) and reuse it as is; no new component.

## Decisions

**D1 One empty pattern.** The Inspector DI header (closed, "none" in the count slot, no body, no disclosure arrow) is copied, not re-invented: same classes, same `aria-expanded` absence when empty. A section with items keeps its current open/closed default.

**D2 Reasons in titles.** Where an empty section needs a reason (Services Used by), it goes into the header's `title`, not a body line.

**D3 Word forms.** Counts read "<n> <noun>" or "<name> (<n> <noun>)", with the `plural` helper already used by the tabs. One instance shows the name only. `×` stays only on page outlines (canvas) and as the multiplication sign in sizes (`240 × 96`).

**D4 Narrow DI rows.** Below 320 px the shadow count is hidden (container query, as today), not shortened; the row title already says "also registered in ...".

**D5 Store pin glyph.** The unpin button keeps its `aria-label`; its visible `×` becomes the existing close icon pattern (`data-icon` or the `clear` glyph the search box uses) with `aria-hidden`, so text reads exclude it.

## Not done

- Status bar counts (Components, Messaging, Store, Resources, Router): `ux-status-and-actions`.
- Services Used by grouping and cap (3.16): round 84 with the Services small findings.
- Overview duplicated error count (2.10): round 83.
