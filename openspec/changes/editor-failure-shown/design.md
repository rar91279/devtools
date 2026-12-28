## Context

Every tab opens through `EditorOpener.run()`, which only announces the result. Problems, Timeline, Store, Services, Messaging, Profiler, Memory, Resources and the leak check throw the returned result away. The Router has `openError`, the inspector its own notice. The footer is rendered only while the tab has a total or a Refresh (`statusShown`).

Contracts: `architecture.md` section 4. New in `types.ts`: nothing.

## Verify first

1. Every Editor button and every Shift+click of a stack frame goes through `run()`. List what does not, `src/devtools/link-handler.ts` included.
2. Which results are failures (`ok: false`) and which hand-overs (`ok: true` without "Opened"): VS Code, custom link, JetBrains link.
3. What the footer does in Profiler and Settings, where it is not rendered.

## Decisions

- The note lives in the shell and is set by `run()`. No tab gets code of its own.
- "The next action" is the next click or key in the panel that is not a modifier key, a change of tab, or a new Editor click. Moving the mouse is none.
- The reason is the message of today without its first words where they repeat "did not open". The path is still copied and the sentence still says so.
- The announcement stays as it is; the note is no live region, so nothing is read twice.
- Where a line of its own shows the same failure (Router, inspector in the panel), that line stays and the status bar stays empty.
- Without a project folder or template the click still opens Settings; no note.
- Several files of the same name are a failure like any other: "Could not open user-card in your editor: Several files are named user-card." The note leaves out "Pick one:", because only the inspector has the choice buttons; there its own notice keeps the full message.

## Risks

- A long reason in a narrow bar: one line, cut, full text in the title. Below 360 px the note goes before the totals.
