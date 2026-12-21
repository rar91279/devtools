## Context

Read on HEAD `47100ab0`.

- `src/sources/sources-app.html`: toolbar = `refresh-button` (icon and word), the note `span.toolbar-note` (`noteText`, `noteTitle`), `span.toolbar-note` "Read only", `span.toolbar-version`. `base.css`: `.toolbar-note` shrinks with ellipsis; `.toolbar-note + .toolbar-note` keeps "Read only" whole; `.toolbar-version` hides below 240 px. So at 240-300 px the note is the only thing that shrinks.
- `sidebar-debug-host.ts` `getPropertySnapshot` (line 1067): resolves `null` when `pushes.get(key)` moved; `selectComponentByKey(key, options, retried = false)` copies `new Map(this.pushes)` and retries once through a public third parameter.
- `devtools-shell.ts` `refreshSelectedValues`: returns on a `null` snapshot.
- `install.ts` `componentIdOf`: on a miss for an object it calls `hooks.getComponentTreeV2()` and looks again, on both versions.

## Verify first

1. Width: with the pane at 200 px and 280 px (unit with a fixed-width fixture is not enough: write the e2e, QA runs it), measure which parts fit after D1. If "Refresh" plus "Paused in app" do not fit at 200 px, stop and report the widths instead of cutting more.
2. Unit "Snapshot read overtaken" in `tests/sidebar-debug-host.spec.ts`: change it to expect one more read and the second answer; it must fail at HEAD.
3. `refreshSelectedValues` and the fallback poll: after the change, check every caller of `getPropertySnapshot` (`grep`) treats the retried answer like a normal one and `null` only as gone.
4. `componentIdOf`: the hook knows the version per app record; check that a version test costs fewer bytes than the walk it saves is worth (round 77 note: a version check cost more bytes). Pick the cheaper correct form; the walk must not run on Aurelia 2. Measure `build/hook.js`.

## Decisions

**D1 Fewer words in the Sources toolbar (UX noise check).** The pane is the narrowest surface and is read only by nature; the toolbar keeps only Refresh and the note. The version label is not needed there (the panel and the Elements pane show it). "Read only" goes into the note's title: "The page is paused in a method of <name>. Read only: edit values in the Aurelia panel or the Elements pane." and "The component last selected in the Aurelia panel or the Elements pane. Read only: edit values there." No new line, no new control. With no component shown there is no note and nothing to edit. The name is cut at its end (`text-overflow: ellipsis` on the note keeps "Paused in" first because it is the start of the text). ASK USER: keep the "Read only" word and make Refresh icon-only below 240 px instead; default as described.

**D2 Overtaken snapshot read: read once more.** `getPropertySnapshot` reads, and when the push count of its key moved it reads once more and resolves that answer whatever happens next (no loop, like the selection read). `refreshSelectedValues` and the poll keep their code.

**D3 `selectComponentByKey`.** A plain read answers its own key, so the count of that key taken before the eval is enough; only a paused read (Sources pane) can answer another id, which is unknown before the read. So copy the counts only for a paused read (or keep the copy if that is not shorter), and retry through a private method: the public signature becomes `selectComponentByKey(key, options?)`. The three round 77 units stay green.

**D4 `componentIdOf` on Aurelia 2.** No tree walk when the page's apps are all Aurelia 2.

## Not done

- A wrapping toolbar (takes a second line from the 200 px pane).
