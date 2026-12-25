import Aurelia, { refs, Registration } from 'aurelia';
import { RouterConfiguration } from '@aurelia/router';
import { App } from './app';
import { Counter } from './components/counter';
import { CounterBadge } from './components/counter-badge';
import { UserCard } from './components/user-card';
import { PlainNote } from './components/plain-note';
import { ToggledPanel } from './components/toggled-panel';
import { ShadowCard } from './components/shadow-card';
import { ShadowChild } from './components/shadow-child';
import { Highlight } from './components/highlight';
import { NavBar } from './components/nav-bar';
import { ServiceScope } from './components/service-scope';
import { StorePanel } from './components/store-panel';
import { StaticBadge } from './components/static-badge';
import { BrokenWidget } from './components/broken-widget';
import { DiModes } from './components/di-modes';
import { SlowPanel } from './components/slow-panel';
import { LeakyPanel } from './components/leaky-panel';
import { LastItem, ManyItem, ManyItems } from './components/many-items';
import { RoleChip } from './components/role-chip';
import { ValueZoo } from './components/value-zoo';
import { FrameBox } from './components/frame-box';
import { ProfileCard } from './components/profile-card';
import { FlowCard } from './components/flow-card';
import { FlowChain } from './components/flow-chain';
import { ApiClient, AuthService, DiModeRegistrations, IAppConfig, RequestId, ScopedCounter, SessionStore } from './services';
import { IStore } from '@aurelia/state';
import { startSoak } from './soak';
import { StoreConfiguration, storeWithCartConfiguration } from './store';
import { AuditHooks } from './audit-hooks';
import { ProbeLocaleValueConverter } from './pages/home-page';
import { PluginsConfiguration, registerFixturePlugin } from './plugins';
import { I18N } from '@aurelia/i18n';
import { startSecondApp } from './second-app';

const params = new URLSearchParams(location.search);

if (params.has('hideProp')) {
  refs.hideProp = true;
}

const delayStart = Number(params.get('delayStart') ?? 0);

// The production build minifies class names; e2e tests read the names the DI keys really have
(window as any).__fixtureServiceNames = { AuthService: AuthService.name, ApiClient: ApiClient.name, ScopedCounter: ScopedCounter.name, AuditHooks: AuditHooks.name, SessionStore: SessionStore.name, RequestId: RequestId.name };

function start() {
  const au = new Aurelia().register(
    Counter, CounterBadge, UserCard, PlainNote, ToggledPanel, ShadowCard, ShadowChild, Highlight, ServiceScope, StaticBadge, DiModes, BrokenWidget, ProbeLocaleValueConverter, ManyItems, ManyItem, LastItem, SlowPanel, LeakyPanel, RoleChip, ValueZoo, FrameBox, ProfileCard, FlowCard, FlowChain,
    Registration.singleton(AuthService, AuthService),
    Registration.transient(ApiClient, ApiClient),
    Registration.instance(IAppConfig, { apiUrl: '/api' }),
    ...DiModeRegistrations,
  );
  // ?noRouter leaves <nav-bar> and <au-viewport> as unknown, inert elements
  if (!params.has('noRouter')) au.register(RouterConfiguration, NavBar, AuditHooks);
  // ?nostore leaves <store-panel> as an unknown, inert element; ?cart adds a second store named cart
  if (!params.has('nostore')) au.register(params.has('cart') ? storeWithCartConfiguration() : StoreConfiguration, StorePanel);
  // ?plugins (the Plugins card on the home page) adds i18n, validation, dialog, the /forms route and a page-API plugin
  if (params.has('plugins')) {
    au.register(...PluginsConfiguration);
    registerFixturePlugin();
  }
  const started = au.app(App).start();
  // ?reduxApp makes the app open its own Redux DevTools connection, as an app using Redux DevTools would
  if (params.has('reduxApp')) void Promise.resolve(started).then(() => au.container.get(IStore).connectDevTools({}));
  // e2e reads the i18n service to check that the devtools put its tr back
  if (params.has('plugins')) void Promise.resolve(started).then(() => ((window as any).__fixtureI18n = au.container.get(I18N)));
  // ?twoApps starts a second app after the first, so it is App 2 everywhere
  if (params.has('twoApps')) void Promise.resolve(started).then(startSecondApp);
  if (params.has('soak')) void Promise.resolve(started).then(() => startSoak(au));
}

// ?fault=<1 to 10> starts a small shop with that seeded fault instead, for the debugging jobs of agents
const fault = params.get('fault');

if (fault) {
  void import('./shop/start').then(({ startShop }) => startShop(fault));
} else if (delayStart > 0) {
  setTimeout(start, delayStart);
} else {
  start();
}
