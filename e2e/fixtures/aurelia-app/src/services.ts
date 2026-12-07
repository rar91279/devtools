import { DI, Registration, singleton, transient } from 'aurelia';

export class AuthService {
  loggedIn = false;
  user: { name: string } | null = null;

  login() {
    this.loggedIn = true;
    this.user = { name: 'Ana' };
  }
}

export class ApiClient {
  baseUrl = '/api';
}

export interface AppConfig {
  apiUrl: string;
}

export const IAppConfig = DI.createInterface<AppConfig>('IAppConfig');

export class ScopedCounter {
  count = 0;
}

@singleton
export class SessionStore {
  user = 'Ana';
}

let requests = 0;

@transient
export class RequestId {
  id = ++requests;
}
// How many RequestIds were made, so an e2e can check that the inspector creates none
(window as any).__fixtureRequestIds = () => requests;

export interface Greeter {
  greet(): string;
}

export class EnglishGreeter implements Greeter {
  greet() {
    return 'Hello';
  }
}

export class GermanGreeter implements Greeter {
  greet() {
    return 'Hallo';
  }
}

export interface Clock {
  now: number;
}

export interface FeatureFlags {
  darkMode: boolean;
}

export class ScopedLogger {
  lines: string[] = [];
}

export const IClock = DI.createInterface<Clock>('IClock');
export const IFeatureFlags = DI.createInterface<FeatureFlags>('IFeatureFlags');
export const ISettings = DI.createInterface<AppConfig>('ISettings');
export const IGreeter = DI.createInterface<Greeter>('IGreeter');
export const IMissing = DI.createInterface<unknown>('IMissing');
export const IScopedLogger = DI.createInterface<ScopedLogger>('IScopedLogger', (x) => x.transient(ScopedLogger));
export const BuildInfo = Symbol('BuildInfo');

// One registration per DI mode; @singleton SessionStore and @transient RequestId register themselves on first resolve
export const DiModeRegistrations = [
  Registration.callback(IClock, function createClock() {
    return { now: Date.now() };
  }),
  Registration.cachedCallback(IFeatureFlags, function createFeatureFlags() {
    return { darkMode: true };
  }),
  Registration.aliasTo(IAppConfig, ISettings),
  Registration.singleton(IGreeter, EnglishGreeter),
  Registration.singleton(IGreeter, GermanGreeter),
  Registration.instance(BuildInfo, { version: '1.0.0' }),
];
