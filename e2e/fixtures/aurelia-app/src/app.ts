import { IContainer, IEventAggregator, resolve } from 'aurelia';
import { AuthService } from './services';
import { HomePage } from './pages/home-page';
import { AboutPage } from './pages/about-page';
import { UserDetail } from './pages/user-detail';
import { OrderForm } from './pages/order-form';
import { FormsPage } from './pages/forms-page';
import { NumberPage } from './pages/number-page';
import { finishLoading } from './components/slow-panel';
import { pluginsHref, pluginsOn } from './plugins-switch';

// ?number adds the route /number: a number field bound through valueAsNumber, which is NaN once it is cleared
const numberOn = new URLSearchParams(location.search).has('number');

const stressRows = (on: boolean): number[] => (on ? Array.from({ length: 200 }, (_, i) => i) : []);

// Aurelia listens through handleEvent objects, which Chrome cannot attribute to a file; a plain function listener has a source position
function busyScript() {
  const until = performance.now() + 300;
  while (performance.now() < until) {
    // the longest script of the slow interaction, so Open in Sources has a file and line
  }
}

export class CounterChanged {
  constructor(readonly value: number) {}
}

export class App {
  static routes = [
    { path: '', component: HomePage, title: 'Home' },
    { path: 'about', component: AboutPage, title: 'About' },
    { path: 'users/:id', component: UserDetail, title: 'User', data: { section: 'users' } },
    { path: 'reports', component: () => import('./pages/report-page'), title: 'Reports' },
    { path: 'order', component: OrderForm, title: 'Order' },
    { path: 'old-users', redirectTo: 'users/1' },
    ...(pluginsOn ? [{ path: 'forms', component: FormsPage, title: 'Forms' }] : []),
    ...(numberOn ? [{ path: 'number', component: NumberPage, title: 'Number' }] : []),
  ];

  // Resolving IEventAggregator JIT-registers it on the root container, and the
  // e2e suite publishes router events through this instance
  readonly ea = resolve(IEventAggregator);
  // IContainer rather than AuthService, so the singleton stays unresolved until the login click
  private readonly container = resolve(IContainer);

  readonly pluginsOn = pluginsOn;
  readonly pluginsOnHref = pluginsHref(true);
  readonly pluginsOffHref = pluginsHref(false, location.pathname.startsWith('/forms') ? '/' : location.pathname);

  message = 'Aurelia 2 E2E Test App';
  counter = 0;
  showPanel = true;
  loggedIn = false;
  showBroken = false;
  showSlow = false;
  private resolveLoadFn: (value: string) => void = () => undefined;
  load = this.newLoad();
  // ?many=<n> renders n small components for the large-tree tests
  readonly many = Number(new URLSearchParams(location.search).get('many') ?? 0);
  // ?stress shows Toggle stress, which swaps 200 rows and an if for the tree churn test
  readonly stress = new URLSearchParams(location.search).has('stress');
  stressOn = true;
  // ?scopes shows role-chip in a Map repeat inside a teams repeat, and one in a with, for Comes from through repeat and with
  readonly scopes = new URLSearchParams(location.search).has('scopes');
  // ?values shows value-zoo with typed arrays, a buffer, a WeakMap, a Promise and a Temporal date when the browser has one
  readonly values = new URLSearchParams(location.search).has('values');
  // ?flow shows flow-card, which reads its user only inside an if on open
  readonly flow = new URLSearchParams(location.search).has('flow');
  // ?slots projects a user-card into frame-box's au-slot, so the inspector says it is declared in app
  readonly slots = new URLSearchParams(location.search).has('slots');
  // ?profile shows Show profile card: profile-card sets its 1000 rows in its binding hook
  readonly profile = new URLSearchParams(location.search).has('profile');
  profileCardOn = false;
  // ?branches shows a role-chip in each switch case and promise branch, for the cached rows of the ones not shown
  readonly branches = new URLSearchParams(location.search).has('branches');
  branchCase = 'first';
  private resolveBranchFn: (value: string) => void = () => undefined;
  branchLoad = new Promise<string>((resolve) => (this.resolveBranchFn = resolve));
  teams = [
    { name: 'Core', roleCounts: new Map([['admin', 1], ['user', 3]]) },
    { name: 'Docs', roleCounts: new Map([['editor', 2], ['admin', 1], ['guest', 4]]) },
  ];
  selectedTeam = this.teams[1];

  addRole(): void {
    const roles = this.teams[0].roleCounts;
    roles.set(`role${roles.size}`, roles.size);
  }

  stressItems = stressRows(true);

  users = [
    { name: 'John Doe', email: 'john@example.com', role: 'admin' },
    { name: 'Jane Smith', email: 'jane@example.com', role: 'user' },
  ];

  constructor() {
    (window as any).__fixtureEa = this.ea;
    (window as any).__fixtureMessages = { CounterChanged };
    this.ea.subscribe(CounterChanged, function onCounterChanged(message: CounterChanged) {
      void message;
    });
    this.ea.subscribeOnce('wizard:step', () => undefined);
  }

  increment() {
    this.counter++;
  }

  // ?slowscript adds Slow script click, whose plain click listener is the slow interaction's longest script; built in code, so the component tree stays the same
  attached() {
    if (!new URLSearchParams(location.search).has('slowscript')) return;
    const button = Object.assign(document.createElement('button'), { type: 'button', className: 'slow-script-btn', textContent: 'Slow script click' });
    button.addEventListener('click', busyScript);
    // the counter update opens a Profiler activity, which the long frame of busyScript overlaps
    button.addEventListener('click', () => this.counter++);
    document.querySelector('.slow-click-btn')!.after(button);
  }

  slowClick() {
    const until = performance.now() + 300;
    while (performance.now() < until) {
      // keeps the main thread busy, so the Profiler lists a slow interaction
    }
    this.counter++;
  }

  login() {
    const auth = this.container.get(AuthService);
    auth.login();
    this.loggedIn = auth.loggedIn;
  }

  toggleStress() {
    this.stressOn = !this.stressOn;
    this.stressItems = stressRows(this.stressOn);
  }

  warnTwice() {
    for (let i = 0; i < 2; i++) console.warn('[DEV:aurelia] Fixture warning: ' + 'check');
  }

  throwError() {
    throw new Error('Fixture click failure');
  }

  showSlowPanel() {
    this.showSlow = true;
  }

  finishLoading() {
    finishLoading();
  }

  resolveLoad() {
    this.resolveLoadFn('Loaded data');
  }

  restartLoad() {
    this.load = this.newLoad();
  }

  private newLoad(): Promise<string> {
    return new Promise<string>((resolve) => (this.resolveLoadFn = resolve));
  }

  nextCase() {
    this.branchCase = 'second';
  }

  resolveBranch() {
    this.resolveBranchFn('done');
  }

  togglePanel() {
    this.showPanel = !this.showPanel;
  }

  addUser() {
    const id = this.users.length + 1;
    this.users.push({
      name: `User ${id}`,
      email: `user${id}@example.com`,
      role: 'user'
    });
  }
}
