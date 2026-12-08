import { Container } from 'aurelia-dependency-injection';
import { EventAggregator } from 'aurelia-event-aggregator';
import { PLATFORM } from 'aurelia-pal';
import * as LogManager from 'aurelia-logging';
import { ConsoleAppender } from 'aurelia-logging-console';
import { Store } from 'aurelia-store';
import { AuthService } from './services';
import { addTodo, toggleFilter } from './store';
import { pluginHref, pluginOn } from './plugin';

const leakOn = new URLSearchParams(location.search).has('leak');
const collectionsOn = new URLSearchParams(location.search).has('collections');

export class CounterChanged {
  constructor(value) {
    this.value = value;
  }
}

// The Router tab lists it on / as an authorize pipeline step
export class AuthorizeStep {
  run(instruction, next) {
    return next();
  }
}

export class App {
  static inject = [EventAggregator, Container, Store];

  constructor(ea, container, store) {
    this.ea = ea;
    // Container rather than AuthService, so the singleton stays unresolved until the login click
    this.container = container;
    this.pluginOn = pluginOn;
    this.pluginOnHref = pluginHref(true);
    this.pluginOffHref = pluginHref(false);
    // ?values shows value-zoo with typed arrays, a buffer, a WeakMap, a Promise and a Temporal date when the browser has one
    this.values = new URLSearchParams(location.search).has('values');
    // ?profile shows Show profile card: profile-card sets its 1000 rows in its bind hook
    this.profile = new URLSearchParams(location.search).has('profile');
    this.profileCardOn = false;
    this.message = 'Aurelia 1 E2E Test App';
    this.counter = 0;
    this.showPanel = true;
    this.showFailing = false;
    this.loggedIn = false;
    this.users = [
      { name: 'John Doe', email: 'john@example.com', role: 'admin' },
      { name: 'Jane Smith', email: 'jane@example.com', role: 'user' },
    ];
    window.__fixtureEa = ea;
    window.__fixtureMessages = { CounterChanged };
    ea.subscribe(CounterChanged, function onCounterChanged(message) {
      void message;
    });
    ea.subscribeOnce('wizard:step', () => undefined);
    this.store = store;
    store.registerAction('addTodo', addTodo);
    store.registerAction('toggleFilter', toggleFilter);
    store.state.subscribe((state) => {
      this.todoCount = state.todos.length;
      this.filter = state.filter;
    });
  }

  configureRouter(config, router) {
    config.title = 'Aurelia 1 Fixture';
    config.options.pushState = true;
    config.options.root = '/';
    config.addAuthorizeStep(AuthorizeStep);
    config.map([
      { route: ['', 'home'], name: 'home', moduleId: PLATFORM.moduleName('pages/home-page'), title: 'Home', nav: true },
      { route: 'about', name: 'about', moduleId: PLATFORM.moduleName('pages/about-page'), title: 'About', nav: true },
      { route: 'users/:id', name: 'user', moduleId: PLATFORM.moduleName('pages/user-detail'), title: 'User', settings: { section: 'users' } },
      { route: 'reports', name: 'reports', moduleId: PLATFORM.moduleName('pages/report-page', 'reports'), title: 'Reports' },
      { route: 'old-users', redirect: 'users/1' },
      ...(leakOn ? [{ route: 'leaky', name: 'leaky-page', moduleId: PLATFORM.moduleName('pages/leaky-page'), title: 'Leaky page' }] : []),
      ...(collectionsOn ? [{ route: 'collections', name: 'collections', moduleId: PLATFORM.moduleName('pages/collections-page'), title: 'Collections' }] : []),
      ...(pluginOn ? [{ route: 'plugin-demo', name: 'plugin-demo', moduleId: PLATFORM.moduleName('pages/plugin-demo'), title: 'Plugins demo' }] : []),
    ]);
    this.router = router;
  }

  increment() {
    this.counter++;
  }

  login() {
    const auth = this.container.get(AuthService);
    auth.login();
    this.loggedIn = auth.loggedIn;
  }

  addTodo() {
    void this.store.dispatch('addTodo', `Todo ${this.todoCount + 1}`);
  }

  toggleFilter() {
    void this.store.dispatch('toggleFilter');
  }

  warnTwice() {
    const logger = LogManager.getLogger('fixture');
    if (!LogManager.getAppenders().some((appender) => appender instanceof ConsoleAppender)) LogManager.addAppender(new ConsoleAppender());
    logger.setLevel(LogManager.logLevel.warn);
    for (let i = 0; i < 2; i++) logger.warn('Fixture warning');
  }

  throwError() {
    throw new Error('Fixture click failure');
  }

  throwInAttached() {
    this.showFailing = true;
  }

  togglePanel() {
    this.showPanel = !this.showPanel;
  }

  addUser() {
    const id = this.users.length + 1;
    this.users.push({ name: `User ${id}`, email: `user${id}@example.com`, role: 'user' });
  }
}
