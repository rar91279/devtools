# Aurelia DevTools 2.0.0-rc.2

Second release candidate for 2.0.0. The full list is in [CHANGELOG.md](../../CHANGELOG.md); the [user guide](../user-guide.md) describes every feature.

- **Resources tab**: the custom elements, attributes, value converters and binding behaviors the app registered, and where each is used.
- **Sources pane**: an Aurelia pane in the Sources sidebar shows the last selected component at each pause.
- **Apps in iframes** show as frame rows in the Components tree.
- **Components**: Star, search words such as `is:starred` and `sort:updates`, the tag the template wrote, and hiding rows by name.
- **Force a branch** of an `if`, `switch` or `promise`, and show the components a hidden branch keeps.
- **Inspector**: Open in sources and Open in editor for computed getters, watch callbacks, listener methods and the HTML template.
- **Inspector**: edit Map entries, Set items, dates and getters with a setter; typed arrays, Temporal values and weak collections read as their contents.
- **Inspector**: Dependency injection says where each dependency comes from; Evaluate completes members after `this.`.
- **Memory**: Record creations draws where the app creates components, views, bindings and subscriptions as a flame graph.
- **Profiler**: zoom to a range on the ruler, the requests a hook waits for, long animation frames and the longest bindings of an update.
- **Timeline**: durations of event handlers and navigations, and Change rows for logged changes.
- **Store**: Pin in log, Keep on reload and Copy as test.
- **Messaging**: event aggregators in component containers, and Publish on a chosen one.
- **Plugins**: edit plugin values, plugin rows in the Timeline, Close dialog and Watch missing keys.
- **Settings**: Hide values of keys matching for exported and copied values, Outline updates on the page, and a project root per site.
