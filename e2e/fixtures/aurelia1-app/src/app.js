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
// ?layout adds the route /framed, whose page stands in the slot of a router layout
const layoutOn = new URLSearchParams(location.search).has('layout');
// ?slots adds the route /panels: info-panel once with the default content of its slot, once filled
const slotsOn = new URLSearchParams(location.search).has('slots');
// ?cached adds the routes /cached-list and /cached-detail, whose layout has view-cache
const cachedOn = new URLSearchParams(location.search).has('cached');
// ?number adds the route /number: a number field bound through valueAsNumber, which is NaN once it is cleared
const numberOn = new URLSearchParams(location.search).has('number');
// ?unsaved adds the route /draft, whose page refuses to leave while its changes are not saved
const unsavedOn = new URLSearchParams(location.search).has('unsaved');
// ?chain adds the route /old-locked, which redirects to a page whose guard says no
const chainOn = new URLSearchParams(location.search).has('chain');
const collectionsOn = new URLSearchParams(location.search).has('collections');
const stressRows = (on) => (on ? Array.from({ length: 200 }, (_, i) => i) : []);

// Aurelia listens through handleEvent objects, which Chrome cannot attribute to a file; a plain function listener has a source position
function busyScript() {
  const until = performance.now() + 300;
  while (performance.now() < until) {
    // the longest script of the click's long animation frame, so Open in Sources has a file and line
  }
}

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
    // ?flow shows flow-card, which reads its user only inside an if on open
    this.flow = new URLSearchParams(location.search).has('flow');
    // ?profile shows Show profile card: profile-card sets its 1000 rows in its bind hook
    this.profile = new URLSearchParams(location.search).has('profile');
    this.profileCardOn = false;
    // ?many=<n> renders n small components for the large-tree tests
    this.many = Number(new URLSearchParams(location.search).get('many') ?? 0);
    // ?stress shows Toggle stress, which swaps 200 rows and an if for the tree churn test
    this.stress = new URLSearchParams(location.search).has('stress');
    this.stressOn = true;
    this.stressItems = stressRows(true);
    this.plainRows = [];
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
      { route: 'order', name: 'order', moduleId: PLATFORM.moduleName('pages/order-form'), title: 'Order' },
      { route: 'old-users', redirect: 'users/1' },
      ...(leakOn ? [{ route: 'leaky', name: 'leaky-page', moduleId: PLATFORM.moduleName('pages/leaky-page'), title: 'Leaky page' }] : []),
      ...(collectionsOn ? [{ route: 'collections', name: 'collections', moduleId: PLATFORM.moduleName('pages/collections-page'), title: 'Collections' }] : []),
      // both routes show the same page, so the router keeps it between them
      ...(layoutOn ? ['framed', 'framed-again'].map((route) => ({ route, name: route, moduleId: PLATFORM.moduleName('pages/framed-page'), layoutViewModel: PLATFORM.moduleName('pages/shell-layout'), title: 'Framed' })) : []),
      ...(slotsOn ? [{ route: 'panels', name: 'panels', moduleId: PLATFORM.moduleName('pages/panels-page'), title: 'Panels' }] : []),
      ...(cachedOn
        ? [
            { route: 'cached-list', name: 'cached-list', moduleId: PLATFORM.moduleName('pages/cached-list'), layoutViewModel: PLATFORM.moduleName('pages/cached-layout'), title: 'Cached list' },
            { route: 'cached-detail', name: 'cached-detail', moduleId: PLATFORM.moduleName('pages/cached-detail'), layoutViewModel: PLATFORM.moduleName('pages/cached-layout'), title: 'Cached detail' },
          ]
        : []),
      ...(numberOn ? [{ route: 'number', name: 'number', moduleId: PLATFORM.moduleName('pages/number-page'), title: 'Number' }] : []),
      ...(unsavedOn ? [{ route: 'draft', name: 'draft', moduleId: PLATFORM.moduleName('pages/draft-page'), title: 'Draft' }] : []),
      ...(chainOn ? [{ route: 'old-locked', redirect: 'users/locked' }] : []),
      ...(pluginOn ? [{ route: 'plugin-demo', name: 'plugin-demo', moduleId: PLATFORM.moduleName('pages/plugin-demo'), title: 'Plugins demo' }] : []),
    ]);
    this.router = router;
  }

  // ?slowscript adds Slow script click, whose plain click listener is the long frame's longest script; built in code, so the component tree stays the same
  attached() {
    if (!new URLSearchParams(location.search).has('slowscript')) return;
    const button = Object.assign(document.createElement('button'), { type: 'button', className: 'slow-script-btn', textContent: 'Slow script click' });
    button.addEventListener('click', busyScript);
    // the counter update opens a Profiler activity, which the long frame of busyScript overlaps
    button.addEventListener('click', () => this.counter++);
    document.querySelector('.delegate-btn').after(button);
  }

  increment() {
    this.counter++;
  }

  slowClick() {
    const until = performance.now() + 300;
    while (performance.now() < until) {
      // keeps the main thread busy, so the Timeline row takes 300 ms
    }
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

  toggleStress() {
    this.stressOn = !this.stressOn;
    this.stressItems = stressRows(this.stressOn);
  }

  addPlainRow() {
    this.plainRows.push({ label: `Row ${this.plainRows.length + 1}` });
  }

  renamePlainRows() {
    this.plainRows.forEach((row) => (row.label = `${row.label.split(' (')[0]} (${Date.now() % 1000})`));
  }

  togglePanel() {
    this.showPanel = !this.showPanel;
  }

  addUser() {
    const id = this.users.length + 1;
    this.users.push({ name: `User ${id}`, email: `user${id}@example.com`, role: 'user' });
  }
}
