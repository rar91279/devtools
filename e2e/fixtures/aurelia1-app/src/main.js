import { PLATFORM } from 'aurelia-pal';
import { Aurelia, Container } from 'aurelia-framework';
import { EventAggregator } from 'aurelia-event-aggregator';
import { SecondService } from './second-app';
import { ApiClient, AuthService, IAppConfig, registerServices } from './services';
import { initialState } from './store';
import { pluginOn, registerFixturePlugin } from './plugin';
import { startSoak } from './soak';
import { HomePage } from './pages/home-page';
import { startShop } from './shop/start';

const params = new URLSearchParams(location.search);
// ?starthook gives the start page a router hook, for Reload and record's router hook row
if (params.has('starthook')) HomePage.prototype.canActivate = function canActivate() {
  return true;
};

// ?twoApps starts a second app after the first, on a div at the end of body, so it is App 2 everywhere
function startSecondApp(first) {
  const second = new Aurelia(first.loader, new Container());
  second.use.standardConfiguration().globalResources(PLATFORM.moduleName('second-note'));
  second.container.registerSingleton(SecondService);
  const host = document.body.appendChild(document.createElement('div'));
  return second.start().then(() => second.setRoot(PLATFORM.moduleName('second-app'), host));
}

export function configure(aurelia) {
  // ?fault=<1 to 10> starts a small shop with that seeded fault instead, for the debugging jobs of agents
  if (params.has('fault')) return startShop(aurelia, params.get('fault'));
  aurelia.use
    .standardConfiguration()
    .plugin(PLATFORM.moduleName('aurelia-store'), { initialState })
    .globalResources([
      PLATFORM.moduleName('components/counter'),
      PLATFORM.moduleName('components/counter-badge'),
      PLATFORM.moduleName('components/user-card'),
      PLATFORM.moduleName('components/plain-note'),
      PLATFORM.moduleName('components/toggled-panel'),
      PLATFORM.moduleName('components/failing-panel'),
      PLATFORM.moduleName('components/leaky-panel'),
      PLATFORM.moduleName('components/service-scope'),
      // ?nobadge leaves <static-badge> as an unknown, inert element
      ...(params.has('nobadge') ? [] : [PLATFORM.moduleName('components/static-badge')]),
      PLATFORM.moduleName('components/shadow-card'),
      PLATFORM.moduleName('components/shadow-child'),
      PLATFORM.moduleName('components/nav-bar'),
      PLATFORM.moduleName('components/message-log'),
      PLATFORM.moduleName('components/di-modes'),
      PLATFORM.moduleName('components/value-zoo'),
      PLATFORM.moduleName('components/profile-card'),
      PLATFORM.moduleName('components/flow-card'),
      PLATFORM.moduleName('components/flow-chain'),
      PLATFORM.moduleName('components/many-items'),
      PLATFORM.moduleName('components/many-item'),
      PLATFORM.moduleName('components/last-item'),
      PLATFORM.moduleName('attributes/highlight'),
      PLATFORM.moduleName('pages/probe-locale'),
    ]);

  aurelia.container.registerSingleton(AuthService);
  aurelia.container.registerTransient(ApiClient);
  aurelia.container.registerInstance(IAppConfig, { apiUrl: '/api' });
  registerServices(aurelia.container);
  // ?layout also registers the event aggregator a second time, as some apps do: the container then keeps a list and gives out its first entry
  if (params.has('layout')) aurelia.container.registerInstance(EventAggregator, new EventAggregator());
  if (pluginOn) {
    registerFixturePlugin();
    aurelia.use
      .plugin(PLATFORM.moduleName('aurelia-i18n'), (i18n) => {
        // e2e reads the i18n service to check that the devtools put its tr back
        window.__fixtureI18n = i18n;
        return i18n.setup({ lng: 'en', fallbackLng: 'en', resources: { en: { translation: { greeting: 'Hello', forms: { subtitle: 'Fill it in' } } }, de: { translation: { greeting: 'Hallo' } } } });
      })
      .plugin(PLATFORM.moduleName('aurelia-dialog'))
      .plugin(PLATFORM.moduleName('aurelia-validation'));
  }

  // ?delayStart=<ms> starts the app late, as the Aurelia 2 fixture does
  const delayStart = Number(params.get('delayStart') ?? 0);
  const ready = delayStart > 0 ? new Promise((resolve) => setTimeout(resolve, delayStart)) : Promise.resolve();
  return ready.then(() => aurelia.start()).then(() => aurelia.setRoot(PLATFORM.moduleName('app'))).then(() => {
    if (params.has('soak')) startSoak(aurelia);
    if (params.has('twoApps')) return startSecondApp(aurelia);
  });
}
