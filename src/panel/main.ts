import Aurelia from 'aurelia';

import { PropertyList } from '../sidebar/components/property-list';
import { StateNotice } from '../sidebar/components/state-notice';
import { InspectorView } from '../sidebar/components/inspector-view';
import { ComponentSearch } from '../sidebar/components/component-search';
import { TabBar } from '../sidebar/components/tab-bar';
import { SplitPane } from '../sidebar/components/split-pane';
import { SettingsPopover } from '../sidebar/components/settings-popover';
import { ComponentsTab } from './tabs/components-tab';
import { PlaceholderTab } from './tabs/placeholder-tab';
import { PanelApp } from './panel-app';

new Aurelia()
  .register(PropertyList, StateNotice, InspectorView, ComponentSearch, TabBar, SplitPane, SettingsPopover, ComponentsTab, PlaceholderTab)
  .app(PanelApp)
  .start();
