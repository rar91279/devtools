import { describe, it, expect, mock, afterEach } from 'bun:test';
import { trapFirstController, trapV1Aurelia } from '@/hook/startup';

const CE = 'au:resource:custom-element';
let untrap = () => {};

afterEach(() => untrap());

describe('trapFirstController', () => {
  it('hands over the root controller when the app is started, then removes its traps', () => {
    const found = mock((_c: unknown) => undefined);
    untrap = trapFirstController(window, found);
    const host = document.createElement('my-app') as any;
    const ref: any = {};
    host.$au ??= ref;
    const controller = { vmKind: 'customElement' };
    ref[CE] = controller;
    expect(found).not.toHaveBeenCalled();
    host.$aurelia = { app: 1 };
    expect(found).toHaveBeenCalledWith(controller);
    expect(host.$au).toBe(ref);
    expect(host.$aurelia).toEqual({ app: 1 });
    expect(Object.getOwnPropertyDescriptor(Node.prototype, '$au')).toBeUndefined();
    expect(Object.getOwnPropertyDescriptor(Node.prototype, '$aurelia')).toBeUndefined();
  });

  it('finds the root controller when a child node gets its refs first', () => {
    const found = mock((_c: unknown) => undefined);
    untrap = trapFirstController(window, found);
    const host = document.createElement('my-app') as any;
    const rootRef: any = {};
    host.$au = rootRef;
    const controller = { vmKind: 'customElement' };
    rootRef[CE] = controller;
    (document.createElement('child-el') as any).$au = {};
    expect(found).toHaveBeenCalledTimes(1);
    expect(found).toHaveBeenCalledWith(controller);
  });

  it('leaves nodes without Aurelia refs alone', () => {
    const found = mock((_c: unknown) => undefined);
    untrap = trapFirstController(window, found);
    const div = document.createElement('div') as any;
    expect(div.$au).toBeUndefined();
    untrap();
    expect('$au' in div).toBe(false);
    expect(found).not.toHaveBeenCalled();
  });
});

describe('trapV1Aurelia', () => {
  const aurelia = () => ({ container: {}, resources: { elements: {} } });

  it('hands over the Aurelia instance on the first host.aurelia write and removes itself', () => {
    const found = mock((_a: unknown) => undefined);
    untrap = trapV1Aurelia(window, found);
    const host = document.createElement('div') as any;
    const app = aurelia();
    host.aurelia = app;
    expect(found).toHaveBeenCalledTimes(1);
    expect(found.mock.calls[0][0] === app).toBe(true);
    expect(host.aurelia === app).toBe(true);
    expect(Object.getOwnPropertyDescriptor(host, 'aurelia')).toMatchObject({ writable: true, enumerable: true, configurable: true });
    expect(Object.getOwnPropertyDescriptor(Node.prototype, 'aurelia')).toBeUndefined();
  });

  it('defines a value that is not an Aurelia instance without handing it over, and still removes itself', () => {
    const found = mock((_a: unknown) => undefined);
    untrap = trapV1Aurelia(window, found);
    const other = document.createElement('div') as any;
    other.aurelia = 5;
    expect(other.aurelia).toBe(5);
    expect(found).not.toHaveBeenCalled();
    expect(Object.getOwnPropertyDescriptor(Node.prototype, 'aurelia')).toBeUndefined();
  });

  it('leaves a page-defined Node.prototype.aurelia alone', () => {
    const own = { configurable: true, writable: true, value: 'page' };
    Object.defineProperty(Node.prototype, 'aurelia', own);
    try {
      const found = mock((_a: unknown) => undefined);
      untrap = trapV1Aurelia(window, found);
      expect(Object.getOwnPropertyDescriptor(Node.prototype, 'aurelia')?.value).toBe('page');
      untrap();
      expect(Object.getOwnPropertyDescriptor(Node.prototype, 'aurelia')?.value).toBe('page');
    } finally {
      delete (Node.prototype as any).aurelia;
    }
  });

  it('untrap restores the prototype', () => {
    untrap = trapV1Aurelia(window, () => {});
    untrap();
    expect(Object.getOwnPropertyDescriptor(Node.prototype, 'aurelia')).toBeUndefined();
    expect('aurelia' in document.createElement('div')).toBe(false);
  });
});
