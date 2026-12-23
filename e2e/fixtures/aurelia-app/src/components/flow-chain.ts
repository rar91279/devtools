import { bindable } from 'aurelia';

// Bound one-time, written by its own input, and read through six getters: Reactivity's one-time line, own writer and deep nesting
export class FlowChain {
  @bindable name = '';

  get upper(): string {
    return this.name.toUpperCase();
  }

  get framed(): string {
    return `[${this.upper}]`;
  }

  get greeting(): string {
    return `Hello ${this.framed}`;
  }

  get sentence(): string {
    return `${this.greeting}.`;
  }

  get shouted(): string {
    return `${this.sentence}!`;
  }

  get line(): string {
    return `> ${this.shouted}`;
  }
}
