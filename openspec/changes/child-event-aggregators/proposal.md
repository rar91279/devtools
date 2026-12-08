## Why

An app that gives a feature its own event aggregator (registered in a component's container) has messages Messaging only partly shows: its publishes appear in the log filed under the app, its listeners never appear in Subscribers, and the channel counts mix the two aggregators. The log also walks every app record again on each publish of such an aggregator (`message-log.ts` `appIndexOf` runs `ensurePatched` for an unknown instance), a cost on the page's publish path.

Roadmap feature id: `child-event-aggregators` (roadmap "Next: round 27", item 6; backlog #78). Dependencies: none.

## What Changes

- Discovery on the Messaging snapshot pull only: the event aggregators that already exist in component containers (an own registration whose singleton state is an instance), found with the Services container walk, reused; never resolving or creating one.
- Subscribers: under each app's root aggregator, one group per child aggregator, "<owner> event aggregator", with its channels and message types (signals stay app-wide). Listener keys gain `containerId`, so expanding, Log to console, Open in Sources and Open in editor resolve the right aggregator.
- Message log: an entry from a child aggregator carries `containerId` and the owner's name ("on <owner>"), its counts go to that aggregator, and an unknown aggregator is looked up once (a `WeakMap`, a miss remembered), never per publish. Aggregators outside any container are logged as "an unregistered event aggregator".
- Publish (user decision 2026-12-08, "6 no, also child aggregators"): the Publish form gets a "Publish on" select with the app's root aggregator first and preselected, then every listed child aggregator; the publish goes through the chosen instance. Never creates or resolves an aggregator. No select when the app has no child aggregator.
- Aurelia 1 and 2.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `message-bus-inspection`: MODIFIED "Publish a message"; ADDED "Child event aggregators", "Child aggregator messages in the log".
- `messaging-tab`: ADDED "Child aggregator groups in Subscribers", "Publish on a chosen aggregator".

## Impact

`src/hook/messaging.ts`, `src/hook/message-log.ts`, `src/hook/services.ts` (walk reused, `resolveContainer`), `src/hook/v1.ts` (`isEventAggregator` exported), `src/shared/types.ts` (`MessagingApp`, listener key, `MessageLogEntry`), `src/panel/tabs/messaging-tab.ts|html`, the panel debug host call for publish, both fixtures (`service-scope` with its own aggregator), user guide and Antora. No permission, dependency or pre-hook byte.
