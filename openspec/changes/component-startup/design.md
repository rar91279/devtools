## Context
Sketched and measured in a scratch build, not run: `hydrating`, `hydrated` and `created` on Aurelia 2 cost 61 bytes (wrap the hooks before `Controller.$el` runs the original), `created` on Aurelia 1 145, the constructor on Aurelia 2 320. Together about 530, the Aurelia 1 constructor not included. Existing parts: `reloadAndRecord({ profile: true })` records from the page start, the selection comes back by its name path, the Profiler opens a loaded profile beside the live one (`openedProfile`). architecture.md section 4: `WaterfallSpan` gets no new field; new labels only.

## Verify first
- That `viewModel.$controller` is set when `hydrating` runs, so the span finds its component. If not, name it as Aurelia 1's routed view models are named (`pendingNames`).
- The constructor: `container.invoke` with a custom element class is the place in Aurelia 2; in Aurelia 1 `HtmlBehaviorResource.create` asks the container. Its time holds the creation of injected services; the tooltip says so. Drop the constructor, with the reason here, if both versions together go over 900 bytes or if wrapping `invoke` is measurable on a busy page.
- That the compile span, which has a name and no id, can be matched to the component's first activation.
- Elements pane: whether it can reload, record and stop without the panel, and what happens when both are open. If two surfaces could stop each other's recording, the pane gets no button. The Sources pane has none.

## Verified
- `$controller` is not set yet when `hydrating` runs; the controller is its first argument, and the span takes the id from there.
- The constructor is kept on both versions: 484 bytes for all steps together. A constructor under the clock's resolution gives no row. The root component of Aurelia 2 is adopted too late for `constructor` and `hydrating`.
- The compile span is matched by name and by the order of the component's instances. Aurelia 1 compiles with the module, before the component, so its compile is not listed.
- Elements pane: both surfaces share the page's one recorder and would stop each other's recording, so the pane has no button (an empty slot in the shared inspector).
- The Profiler does not time `@lifecycleHooks` classes, so a step is the component's own method only.

## Decisions
- **One recorder.** The measurement is a Profiler recording. While a recording runs the button is disabled with the reason "Stop the running recording first."
- **No profile is lost.** The Profiler keeps the profile the user recorded or loaded. The measurement is kept apart; "Show in Profiler" opens it like a loaded file named "Startup of user-card", with the way back that loaded files have.
- **Reload once.** The tooltip says "Reloads the page and times this component's startup". Before the reload the name path is kept. The recording stops by itself when the component is attached, after 30 seconds, or with Stop. It never reloads again by itself.
- Not there after the start: "Waiting for user-card to start. Open the view that shows it." with Stop. The 30 seconds count only while the page is busy starting; while waiting for the user there is no limit but Stop and the Profiler's own caps.
- Several instances: the one at the same path. When only the name matches: "Measured the first user-card found; it may be another instance."
- Look (UX expert): rows of 20 px, name, bar on a common axis, time. Own time solid in `--wf-hook`, waiting hatched as in the Waterfall, `async` as the muted word. What a step waited for stands under its row; rows are not selectable. Children are one row "Children (3)". Last row "Total". At 280 px: name 9ch, bar at least 80 px, time 7ch.
- Steps the component does not have are not listed. The section, and so the button, shows only for components with lifecycle hooks.
- After the reload the inspector is empty until the component is back, so the progress, Stop and errors stand above it. Picking another component ends a running measurement.
- The result shows for every component the recording holds and goes when the page is left. "Measure again" replaces "Measure startup" while a result shows.

## Noise review
One quiet text button in a collapsed section. Nothing shows before it is pressed, except a result that is already there.

## Risks
- Wrapping constructors changes stacks while recording. Only while recording, restored at the end, as the other wrappers.
- An app that redirects at the start may never show the component: covered by the waiting line and Stop.
