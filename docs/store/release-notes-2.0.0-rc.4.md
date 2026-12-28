# Aurelia DevTools 2.0.0-rc.4

Fourth release candidate for 2.0.0. The full list is in [CHANGELOG.md](../../CHANGELOG.md); the [user guide](../user-guide.md) describes every feature.

- **Reactivity graph**: a property's chain or the whole component as boxes and arrows, with *Find in graph*.
- **Problems tab**: errors, failed navigations, mixed versions and unregistered tags in one list, with what to do.
- **Overview**: logo and links, tiles per app, libraries with exact versions, and components that are still activating.
- **Measure startup**: constructor, hooks, template and children of a component, each with its time.
- **Watches**: *Log changes to console* and *Pause when it changes* also for services and for fields Aurelia does not observe. They survive a reload where Aurelia observes the value.
- **Last writer**: a watched row names the line that changed the value (Aurelia 2).
- **Causes**: Store, Messaging and Updates name the click behind a change without a recording.
- **Profiler**: Ranked counts own time, long frames name the slow component, and links lead to its code.
- **Your source lines**: every shown line is one of your source file, never of the bundle.
- **Live values**: the inspector follows the page within a second, also where Aurelia observes nothing.
- **Picker**: Shift+click opens the component in your editor.
- **Search**: the same row and keys in every tab.
- **Keyboard**: the same keys and shortcuts in every list.
- **Agent tools**: AI agents get the answers of the panel, and change the app only with a setting that is off by default.
- **Plugin API**: a type file for plugin authors.
