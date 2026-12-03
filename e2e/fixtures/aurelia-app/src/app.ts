import { IEventAggregator, resolve } from 'aurelia';

export class App {
  // Resolving IEventAggregator JIT-registers it on the root container, and the
  // e2e suite publishes router events through this instance
  readonly ea = resolve(IEventAggregator);

  message = 'Aurelia 2 E2E Test App';
  counter = 0;
  showPanel = true;

  users = [
    { name: 'John Doe', email: 'john@example.com', role: 'admin' },
    { name: 'Jane Smith', email: 'jane@example.com', role: 'user' },
  ];

  constructor() {
    (window as any).__fixtureEa = this.ea;
  }

  increment() {
    this.counter++;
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
