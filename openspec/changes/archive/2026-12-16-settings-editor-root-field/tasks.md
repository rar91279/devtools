# Tasks

TDD: the failing test first. Developers run only the touched spec files and `bun run lint` (zero warnings); QA runs the full suite once. Never `HEADED`; never use, stop or reuse ports 4173, 4180, 4181, 5173, 4190, 4191. No new dependency or permission; pre-hook untouched. Runs after `round-51-defects`. Commit each finished task.

## 1. Field shows the effective root

- [x] 1.1 Failing rendered tests in the settings page spec: empty root with `C:\dev\my-app` detected shows the value `C:\dev\my-app`, the note "From your dev server." and no "Use this folder", and stores nothing; clearing a saved root shows the detected path again; a different saved root still shows the hint and "Use this folder".
- [x] 1.2 Design D1-D3 in `settings-page.ts|html`; 1.1 passes; the existing Editor group tests are updated to the new wording only where the spec changed.

## 2. E2e and docs

- [x] 2.1 Update the Settings e2e on the v2 fixture ("Settings show the fixture folder"): the field value is the fixture folder with the note; typing another folder and Open in editor (stubbed) uses it.
- [x] 2.2 One sentence in `docs/user-guide.md` and the Antora settings page; regenerate the Settings docs screenshot and check it by eye.

## 3. Check

- [x] 3.1 `openspec validate settings-editor-root-field --strict`.
