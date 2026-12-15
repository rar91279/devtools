## Context

"Open in Sources" grew one tab at a time; "Open in editor" came later in lowercase. The phrase sits in templates, view-model strings, debug-host messages, the shortcut table (in-app and `shortcuts.adoc`, kept equal by `tests/shortcuts.spec.ts`), the guide, the Antora pages and many test expectations. No contract (architecture section 4) and no `types.ts` change.

## Decisions

### D1 What changes

A phrase changes when it names the extension's action: a form of "open" ("Open", "Opened", "open", "Could not open") followed in the same sentence by "in Sources". The regex `\b[Oo]pen(ed|s|ing)?\b(?:[^.\n]|\.(?=\S)){0,60}\bin Sources\b` finds them (345 lines in 76 files on 2026-12-15, counted over `src`, `docs` without `docs/team`, `openspec/specs`, `tests`, `e2e`). The developer reviews each hit; the replacement is "in sources" only, nothing else in the sentence.

### D2 What stays

The button label "Sources" (the nav action names the panel), the panel's name in other sentences ("the Aurelia pane in Sources", "Sources panel", "Elements, Sources and the Aurelia panel"), Chrome's own context-menu item "Reveal in Sources panel", code identifiers (`openInSources`, `openTemplateInSources`), `docs/team/` (round history) and `openspec/changes/archive/`.

### D3 Specs are reworded in place

The phrase sits in 19 main spec files, in requirement and scenario text across many requirements. A MODIFIED delta per touched requirement would copy most of the specs for a word; instead this change ADDs one wording requirement, and its task rewords `openspec/specs` in place (wording only, no requirement meaning changes) in the same commit as the code. `openspec validate --all --strict` must stay green afterwards.

### D4 The guard test

`tests/open-in-sources-wording.spec.ts` reads every file under `src/` and `docs/` (skipping `docs/team/`, `docs/store/release-notes-2.0.0-rc.1.md`, images and `node_modules`), applies the D1 regex and expects no match (a dot followed by a non-space does not end the sentence, so file names such as `app.ts:3` and `AuditHooks.loading()` count), listing file and line on failure. Plain `readdirSync`/`readFileSync`, no dependency.

## Risks / Trade-offs

- Rewording specs in place skips the delta trail for those lines; the change's own requirement and this design record why.
- Docs screenshots that show menus go stale until QA regenerates them.
- `docs/store/release-notes-2.0.0-rc.1.md` stays as written (it records what shipped; Project Owner default 2026-12-15) and the guard skips it.

## Results

- Before: 408 lines with the old `[^.
]` regex over `src`, `docs` (without `docs/team` and the rc.1 notes), `openspec/specs`, `tests`, `e2e`; the guard listed 116 of them in `src` and `docs`. The widened regex found 70 more (file names and `name.hook()` labels).
- After: 0 in `src`, `docs`, `openspec/specs`, `tests`, `e2e/tests`, `e2e/helpers` (plus `README.md`). Two guide sentences naming the panel ("because you are already in Sources") became "already in the Sources panel" so the guard stays a plain regex; five wrapped guide lines ("Open in / Sources") were fixed by hand.
- Kept: "Sources" button label, "Reveal in Sources panel", "Aurelia pane in Sources", "Sources > Workspace", "reveals it in Sources", spec scenario titles such as "Router hook in Sources".
- Also: `openspec/specs/component-overlay` (picker-isolation) had grown past the 500-character requirement limit and failed `validate --all --strict`; its wording was shortened.
