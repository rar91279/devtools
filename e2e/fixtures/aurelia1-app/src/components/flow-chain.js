import { computedFrom } from 'aurelia-binding';

// Bound one-time, written by its own input, and read through six getters: Reactivity's one-time line, own writer and deep nesting
export class FlowChain {
  static $resource = { bindables: ['name'] };

  constructor() {
    this.name = '';
  }

  get upper() {
    return this.name.toUpperCase();
  }

  get framed() {
    return `[${this.upper}]`;
  }

  get greeting() {
    return `Hello ${this.framed}`;
  }

  get sentence() {
    return `${this.greeting}.`;
  }

  get shouted() {
    return `${this.sentence}!`;
  }

  get line() {
    return `> ${this.shouted}`;
  }
}

const getters = ['upper', 'framed', 'greeting', 'sentence', 'shouted', 'line'];
getters.forEach((name, i) => computedFrom(getters[i - 1] ?? 'name')(FlowChain.prototype, name, Object.getOwnPropertyDescriptor(FlowChain.prototype, name)));
