## Context

Contracts: architecture section 4; the editor prefs live per origin (`au-devtools.editor-root.<origin>`, round 51 `per-origin-editor-root`), `EditorOpener.detectedRoot` comes from `detectWorkspaceRoot`. Open in editor already falls back to the detected folder when no root is saved. No new `types.ts` additions.

## Decisions

**D1 Show the effective root.** A getter `rootFieldValue` returns the saved root, else the detected folder, else ''. The input binds `value.to-view="rootFieldValue"`. A getter `rootFromServer` is true when the saved root is empty and a folder is detected; then the note `#editor-root-hint` reads "From your dev server." (still referenced by `aria-describedby`).

**D2 Saving.** `change` stores the typed value as today. A typed value equal to the detected folder is stored too (the user chose it). An empty value removes the saved root; the field then shows the detected folder again. "Project root set to <root>" is announced on a non-empty save, as today.

**D3 Different folder.** With a saved root that differs from the detected folder (`folderKey` compare, unchanged), the existing hint and "Use this folder" stay, with the same focus and announcement.

Rejected: keeping the placeholder and only dropping the repeated path (the field still reads as disabled, the UX finding); a "detected" badge inside the field (an extra element in a 200 px pane).

## Risks

- A user who wants no root at all with a dev server running cannot see an empty field; Open in editor uses the detected folder in that case anyway, so the field shows what is used.
