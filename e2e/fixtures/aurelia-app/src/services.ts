import { DI } from 'aurelia';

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
