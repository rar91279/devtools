import { PLATFORM } from 'aurelia-pal';
import { ApiClient, AuthService, IAppConfig, registerServices } from './services';
import { initialState } from './store';
import { pluginOn, registerFixturePlugin } from './plugin';

export function configure(aurelia) {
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
      PLATFORM.moduleName('components/static-badge'),
      PLATFORM.moduleName('components/shadow-card'),
      PLATFORM.moduleName('components/shadow-child'),
      PLATFORM.moduleName('components/nav-bar'),
      PLATFORM.moduleName('components/message-log'),
      PLATFORM.moduleName('components/di-modes'),
      PLATFORM.moduleName('components/value-zoo'),
      PLATFORM.moduleName('components/profile-card'),
      PLATFORM.moduleName('attributes/highlight'),
      PLATFORM.moduleName('pages/probe-locale'),
    ]);

  aurelia.container.registerSingleton(AuthService);
  aurelia.container.registerTransient(ApiClient);
  aurelia.container.registerInstance(IAppConfig, { apiUrl: '/api' });
  registerServices(aurelia.container);
  if (pluginOn) {
    registerFixturePlugin();
    aurelia.use
      .plugin(PLATFORM.moduleName('aurelia-i18n'), (i18n) =>
        i18n.setup({ lng: 'en', fallbackLng: 'en', resources: { en: { translation: { greeting: 'Hello' } }, de: { translation: { greeting: 'Hallo' } } } }))
      .plugin(PLATFORM.moduleName('aurelia-dialog'))
      .plugin(PLATFORM.moduleName('aurelia-validation'));
  }

  return aurelia.start().then(() => aurelia.setRoot(PLATFORM.moduleName('app')));
}
