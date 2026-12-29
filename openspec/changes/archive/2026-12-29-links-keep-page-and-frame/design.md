## Context

`onHookBatch` compares `sender.documentId` for the top frame only. The Timeline finds out by itself, from the `timeOrigin` of its snapshot, and its comment says "Only the reload of a frame is never reported". Store, Messaging and Profiler count pages in the listener of `onPageNavigated`.

Contracts: `architecture.md` section 4. New in `types.ts`: nothing; `SidebarDebugHost` tells its consumer about a new document of the selected frame.

## Verify first

1. The backlog row "Links … pass the plain id" is already done: since 813d8c93 `selectComponent` reads a plain id as one of the selected frame. A test exists or is added; nothing is built for it.
2. When the selected frame changes, the other tabs are mounted again, so no row of another frame stays. Check the Profiler, which keeps a profile.
3. `documentId` is there for messages of an iframe, and a frame that reloads keeps its `frameId`.
4. The order: does the first batch of the new document come before or after its rows are read? `turnPageEarly` holds batches back for the top frame.
5. Which listeners of `onPageNavigated` may not run for a frame: Startup, i18n, the shell itself. The page and its tree are still there.
6. A click in the iframe that navigates it to another address: the frame is gone or found again under the new address; that way stays as it is.

## Decisions

- One signal from the host, and the tabs use the listener they have.
- The Timeline must not count twice: whichever comes first turns the page. Its exception for frames goes away if the signal replaces it.
- For the highlight a getter gives the id or null; no logic in the template.
- No new text: the divider "Page reloaded at" stands for a frame too.

## Risks

- Two counts of one reload shift every link by one page. The test counts pages, not calls.
