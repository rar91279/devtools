import Aurelia from 'aurelia';

import { PropertyList } from '../sidebar/components/property-list';
import { PluginContent } from '../sidebar/components/plugin-content';
import { StateNotice } from '../sidebar/components/state-notice';
import { InspectorView } from '../sidebar/components/inspector-view';
import { SearchRow } from '../sidebar/components/search-row';
import { FlowSteps } from '../sidebar/components/flow-steps';
import { NavAction } from '../sidebar/components/nav-action';
import { CauseText } from '../sidebar/components/cause-text';
import { RefreshButton } from '../sidebar/components/refresh-button';
import { SourcesApp } from './sources-app';

// No CSS import: sources.html links build/sidebar.css, and a second importer would move those styles into a shared chunk
new Aurelia().register(PropertyList, PluginContent, StateNotice, InspectorView, SearchRow, FlowSteps, NavAction, CauseText, RefreshButton).app(SourcesApp).start();
