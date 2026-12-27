## Context

Replaces "The hook SHALL NOT create observers" of `property-watch-and-break`. It turns the field into a getter and setter in the page, and it stays one. `watchReason` is sent by the hook today and shown nowhere.

Contracts: `architecture.md` section 4. New in `types.ts`: nothing.

## Verify first

1. Our own listener raises the count of subscribers, by which the marks are decided. Count only listeners that are not ours, and remember observers the hook has made.
2. The panel follows every existing observer of the shown component: an observer made by the hook must not turn the mark off through it.
3. How each version gives the observer: `IObserverLocator` of the container on Aurelia 2, `ObserverLocator` on Aurelia 1. Aurelia 1 may answer with dirty checking: that is no observer for us.
4. Inherited accessors, private setters, non-writable, non-configurable and frozen holders.

## Decisions

- Only an own data field that is writable and configurable on an object that can be extended. Everything else: no entries, and the reason in the tooltip.
- Switching off removes the listener. The observer stays, because taking it away could break the page.
- The click and the keys send a flag that allows to create; without it `setPropertyWatch` answers with the error of today. So a published panel, the restore after a reload and an agent without the switch create nothing.
- After a reload a watch of such a field is dropped: the user decided that the hook never creates an observer by itself. ASK USER 4.
- The value does not change through it, and no view starts to update.
- Agents: the answer without the switch says that the field is not observed and that "Let AI agents change the app" is needed.

## Risks

- Code of the page that compares property descriptors sees the change. The entry is used on purpose, the docs say it.
- When the bar is reached: shorten the reasons first, never the marks.
