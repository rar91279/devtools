# Design

## Context

HEAD `8cc1a3a6` (names binding, lines not). `devtools-shell.ts` calls `inspector.notifyPropertyChanged(componentKey)` from the watch push (:676) and `onPropertyChanges` (:681-686). `inspector-view.ts` `notifyPropertyChanged` (:818-825) debounces `loadReactivity` only and returns early when `canLoadReactivity` is false. Plugin sections: `loadPlugins` (:661) on selection, `loadPluginSections(ids)` (:676) pulls the given ids and drops a late answer for another component, `togglePlugin` (:688) pulls on expand; `expandedPlugins` holds the open state.

## Decisions

**D1 Timer.** A `pluginTimer` separate from `reactivityTimer`: `notifyPropertyChanged` for the shown component starts it when it is not running (a leading-edge-free throttle: the first push schedules a pull 500 ms later, pushes inside the window add nothing). On fire it calls `loadPluginSections` with the ids whose section is expanded; none expanded, no call. It does not depend on `canLoadReactivity`.

**D2 Cleanup.** `componentChanged` and `detaching` clear the timer; `loadPluginSections` already ignores a late answer for another component.

ASK USER default: at most one refresh every 500 ms.

## Measurement

Not a recording path. Count of `getPluginSections` requests during 50 pushes in 5 s with one section expanded (unit with fake timers): at most 10.

## Results

## Findings
