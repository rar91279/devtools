import { DI } from 'aurelia';

export class Announcer {
  message = '';

  announce(text: string): void {
    this.message = text;
  }
}

export const IAnnouncer = DI.createInterface<Announcer>('IAnnouncer', (x) => x.singleton(Announcer));
