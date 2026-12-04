import { describe, it, expect, mock, afterEach } from 'bun:test';
import { trapFirstController } from '@/hook/startup';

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
