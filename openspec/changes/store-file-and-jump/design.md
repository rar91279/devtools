## Context

`onLogKeydown` uses the shared `listKeydown`, which has an `open` for Alt+Enter; the Store leaves it out on purpose ("No key changes the page"). `jump()` has the guards `showJump` and `jumpDisabled`. The Timeline and the Profiler have a file input already.

Contracts: `architecture.md` section 4. New in `types.ts`: nothing.

## Verify first

1. How Timeline and Profiler open a file (input, size limit, message), and use the same.
2. Whether `[hidden]` can also be a real value of the app: only a JSON string that is exactly `[hidden]` counts.
3. That a held Alt+Enter jumps once.

## Decisions

- Only Alt+Enter on a row of the log. On the current row and without time travel it does nothing and says nothing new.
- The guards are those of the button; no second rule.
- The file only fills the box. Nothing is sent before Apply. Ctrl+Enter follows Apply.
- A file that is no JSON shows the message of today at Apply.
- The line in the shortcut list: `Alt+Enter`, "Store log", "Jump to the state of the row". It stands beside the one line for all lists.
- The words Export and Import stay.
- The comment in `list-keys.ts` and the refusals in the backlog get the exception.

## Risks

- The one key in a list that changes the page. The tooltip and the shortcut list say so.
