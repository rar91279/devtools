import Aurelia from 'aurelia';

import { PropertyList } from '../sidebar/components/property-list';
import { PluginContent } from '../sidebar/components/plugin-content';
import { StateNotice } from '../sidebar/components/state-notice';
import { InspectorView } from '../sidebar/components/inspector-view';
import { SearchRow } from '../sidebar/components/search-row';
import { MarkedText } from '../sidebar/components/marked-text';
import { FlowSteps } from '../sidebar/components/flow-steps';
import { TreeView } from '../sidebar/components/tree-view';
import { TabBar } from '../sidebar/components/tab-bar';
import { SplitPane } from '../sidebar/components/split-pane';
import { SettingsPage } from '../sidebar/components/settings-page';
import { HighlightSource } from '../sidebar/components/highlight-source';
import { StackTrace } from '../sidebar/components/stack-trace';
import { RefreshButton } from '../sidebar/components/refresh-button';
import { NavAction } from '../sidebar/components/nav-action';
import { CauseText } from '../sidebar/components/cause-text';
import { MoreMenu } from '../sidebar/components/more-menu';
import { ComponentsTab } from './tabs/components-tab';
import { TimelineTab } from './tabs/timeline-tab';
import { ProfilerTab } from './tabs/profiler-tab';
import { ProfilerWaterfall } from './tabs/profiler-waterfall';
import { MemoryTab } from './tabs/memory-tab';
import { LeakCheck } from './tabs/leak-check';
import { CreationFlame } from './tabs/creation-flame';
import { RouterTab } from './tabs/router-tab';
import { ServicesTab } from './tabs/services-tab';
import { ResourcesTab } from './tabs/resources-tab';
import { StoreTab } from './tabs/store-tab';
import { MessagingTab } from './tabs/messaging-tab';
import { PluginsTab } from './tabs/plugins-tab';
import { I18nTab } from './tabs/i18n-tab';
import { ValidationTab } from './tabs/validation-tab';
import { OverviewTab } from './tabs/overview-tab';
import { ProblemsTab } from './tabs/problems-tab';
import { EntryDetail } from './entry-detail';
import { DetailHead } from './detail-head';
import { ColumnHandle } from './column-handle';
import { ColumnMenu } from './column-menu';
import { CommandPalette } from './command-palette';
import { ReactivityGraph } from './reactivity-graph/reactivity-graph';
import { StartupLine } from './startup-line';
import { PanelApp } from './panel-app';

new Aurelia()
  .register(PropertyList, PluginContent, StateNotice, InspectorView, SearchRow, MarkedText, FlowSteps, TreeView, TabBar, SplitPane, SettingsPage, HighlightSource, StackTrace, RefreshButton, NavAction, CauseText, MoreMenu, ComponentsTab, TimelineTab, ProfilerTab, ProfilerWaterfall, MemoryTab, LeakCheck, CreationFlame, RouterTab, ServicesTab, ResourcesTab, StoreTab, MessagingTab, PluginsTab, I18nTab, ValidationTab, OverviewTab, ProblemsTab, EntryDetail, DetailHead, ColumnHandle, ColumnMenu, CommandPalette, ReactivityGraph, StartupLine)
  .app(PanelApp)
  .start();
