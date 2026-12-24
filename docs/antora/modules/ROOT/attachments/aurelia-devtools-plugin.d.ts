/** Types of the Aurelia DevTools plugin API (experimental). Copy this file into your project. */

/** The `detail` of the `aurelia-devtools-plugin-register` event. */
export interface PluginRegistration {
  /** Identifies the plugin; registering the same id again replaces it. */
  id: string;
  /** The name shown in the Plugins tab, the inspector and the Timeline. */
  label: string;
  /** The version of this API. */
  api: 2;
  /** Position in the plugin list, lowest first, then by label; 0 when left out. */
  order?: number;
  /** The plugin's own version, at most 32 characters. */
  version?: string;
  /** Returns the content of the plugin's panel, or null for nothing; it must not return a Promise. */
  panel?: () => PluginContent | null;
  /** Returns a section for the selected component, or null for nothing; it must not return a Promise. */
  inspector?: (context: PluginContext) => PluginContent | null;
  /** Runs an action; `value` is the picked choice, else the action's own `value`, and `context` is null for actions of the panel. Throw to report a failure. */
  onAction?: (actionId: string, value: string | undefined, context: PluginContext | null) => unknown;
  /** Stores an edited value; `context` is null for rows of the panel. Throw to refuse the value. */
  onEdit?: (editId: string, value: string | number | boolean | null, context: PluginContext | null) => unknown;
  /** Gets a `record` function while the Timeline records its Plugins layer, and null when that stops. */
  timeline?: (record: ((row: PluginTimelineRow) => void) | null) => unknown;
}

/** The selected component. */
export interface PluginContext {
  /** The id of this component instance, valid until the page reloads. */
  componentId: string;
  /** The name of the component. */
  name: string;
  /** The view-model of whichever component is selected, so check that it is one of yours. */
  viewModel: any;
  /** The element of the component, or null when it has none. */
  host: Element | null;
  /** The Aurelia version of the component. */
  version: 1 | 2;
}

/** What `panel` and `inspector` return. */
export interface PluginContent {
  /** One line above the sections. */
  summary?: string;
  /** At most 20 sections. */
  sections: PluginSection[];
  /** Buttons that call `onAction`. */
  actions?: PluginAction[];
}

export interface PluginSection {
  /** The heading; it is not shown when it equals the plugin's label. */
  title: string;
  /** At most 200 rows. */
  rows?: PluginRow[];
  /** A table below the rows. */
  table?: PluginTable;
}

export interface PluginRow {
  /** The name in front of the value. */
  label: string;
  /** Any value; it is copied like other inspector values. */
  value: unknown;
  /** Shown when you hover the value. */
  hint?: string;
  /** Makes the row editable; this id is passed to `onEdit`. */
  edit?: string;
}

export interface PluginTable {
  /** The column headers. */
  columns: string[];
  /** At most 200 rows, each with one cell per column. */
  rows: unknown[][];
}

export interface PluginAction {
  /** Passed to `onAction`. */
  id: string;
  /** The text of the button. */
  label: string;
  /** A list next to the button; the picked one is passed to `onAction`. */
  choices?: string[];
  /** The choice picked at first; without choices it is passed to `onAction` as it is. */
  value?: string;
}

/** A row that a plugin adds to the Timeline. */
export interface PluginTimelineRow {
  /** The text of the row, cut at 200 characters. */
  title: string;
  /** An object whose first 20 entries show in the details of the row. */
  detail?: object;
  /** In milliseconds. */
  duration?: number;
}

declare global {
  interface WindowEventMap {
    /** Dispatch it to add or replace a plugin. */
    'aurelia-devtools-plugin-register': CustomEvent<PluginRegistration>;
    /** Dispatch it to remove a plugin. */
    'aurelia-devtools-plugin-unregister': CustomEvent<{ id: string }>;
    /** Sent by DevTools when it starts to listen, so register again. */
    'aurelia-devtools-ready': CustomEvent<{ api: 2 }>;
  }
}
