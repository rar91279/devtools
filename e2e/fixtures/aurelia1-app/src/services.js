import { singleton, transient } from 'aurelia-framework';

export class AuthService {
  constructor() {
    this.loggedIn = false;
    this.user = null;
  }

  login() {
    this.loggedIn = true;
    this.user = { name: 'Ana' };
  }
}

export class ApiClient {
  constructor() {
    this.baseUrl = '/api';
  }
}

export class ScopedCounter {
  constructor() {
    this.count = 0;
  }
}

export class SessionStore {
  constructor() {
    this.user = 'Ana';
  }
}
singleton()(SessionStore);

let requests = 0;
export class RequestId {
  constructor() {
    this.id = ++requests;
  }
}
transient()(RequestId);

export class EnglishGreeter {
  greet() {
    return 'Hello';
  }
}

export class GermanGreeter {
  greet() {
    return 'Hallo';
  }
}

// Aurelia 1 has no DI interfaces: string keys play their part
export const IAppConfig = 'IAppConfig';
export const ISettings = 'ISettings';
export const IClock = 'IClock';
export const IGreeter = 'IGreeter';
export const IMissing = 'IMissing';

export function registerServices(container) {
  container.registerHandler(IClock, function createClock() {
    return { now: Date.now() };
  });
  container.registerAlias(IAppConfig, ISettings);
  container.registerSingleton(IGreeter, EnglishGreeter);
  container.registerSingleton(IGreeter, GermanGreeter);
}
