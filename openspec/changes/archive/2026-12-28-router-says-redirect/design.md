## Context

`test()` (`router-tab.ts:1009`) runs the dry check. The route tree carries the hooks of each route with their owner. History has the words of `cancel-text.ts` since round 98.

Contracts: `architecture.md` section 4. New in `types.ts`: nothing.

## Verify first

1. Whether all hooks that can redirect are in the list: `canLoad` of the component, of a hook class registered for it, router-wide guards, and `authorize` steps on Aurelia 1. If one kind is not in the list, the name is not sure: keep "by a guard" where that kind can exist.
2. What the check costs in the page, and that it never navigates.
3. Whether History text and the new line come from one function.

## Decisions

- One sentence, made in `cancel-text.ts`, for the line and for History.
- For "returned false" nothing is named, because the page you left may have refused.
- The check waits until typing rests, as the searches do; an answer to an older text is dropped. The empty field shows nothing.
- Selecting the matching row while typing would move the tree: the row is only selected on ArrowDown or not at all; default: not at all.
- The line shows on Routes only, it is not shown again after a normal navigation.
- A guard is named only after the panel has read the component's class: no hook class of its own with `canLoad`, no `canLoad` set on the instance, no child routes and no viewport below it.
- Aurelia 1 is never named: `canDeactivate` of the page that was left and pipeline steps can redirect too, and the hooks of a closed route are not known.
- After an error or an unknown route @aurelia/router starts a navigation back by itself, right after the cancel. That start is marked as the way back and belongs to the failed navigation, for the line and for the row History opens on. Without the cancel (`restorePreviousRouteTreeOnError` off, Aurelia 1) or before the first arrival there is no way back.
- A redirect that the app's routes ask for is no news and has no line. A page load says that it was redirected and names nobody.
- Agents keep area `route`.

## Risks

- Two lines under one field (last navigation, check): the line of the field, a check or a result, goes first.
