# Aurelia DevTools 2.0.0-rc.5

Fifth release candidate for 2.0.0. The full list is in [CHANGELOG.md](../../CHANGELOG.md); the [user guide](../user-guide.md) describes every feature.

- **Timeline**: store actions have rows of their own, with payload and cause, and lead to the Store tab and back.
- **Open in editor**: works without a setting on a local page that a Vite dev server serves, and says why when a file does not open.
- **Router**: *Navigate* goes to a route without parameters at once; on Aurelia 1 a cancelled or redirected navigation names its guard.
- **Validation**: an error shows the value that failed.
- **Profiler**: a long frame names the method that took most of the time.
- **Reactivity**: names the fields that Aurelia does not observe, and says what to do.
- **Store**: *Open file…* imports a saved state, and Alt+Enter jumps to the state of a row.
- **Aurelia 1**: pages in router layouts, components in dialogs and default slot content are in the component tree.
- **Check for leaks**: fewer false reports after a recording and for components that a dialog keeps for reuse.
- **Hide values**: also covers password fields, addresses in saved files and channel texts.
- **After a reload**: links of old rows no longer lead to another component of the new page.
- **Agent tools**: large messages no longer make equally large answers.
