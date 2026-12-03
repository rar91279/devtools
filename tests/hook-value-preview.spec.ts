import { describe, it, expect, beforeEach, afterEach, jest } from 'bun:test';
import { install } from '@/hook/install';

function component(vmProps: Record<string, unknown>) {
  const el = document.createElement('user-list');
  const controller: any = {
    definition: { name: 'user-list', key: 'au:resource:custom-element:user-list', bindables: {} },
    viewModel: { ...vmProps },
    host: el,
  };
  (el as any).$au = { 'au:resource:custom-element': controller };
  document.body.appendChild(el);
  return el;
}

describe('hook value preview', () => {
  let hooks: ReturnType<typeof install>['hooks'];

  beforeEach(() => {
    jest.useFakeTimers();
    document.body.innerHTML = '';
    hooks = install(undefined as any).hooks;
  });

  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it('previews objects and arrays instead of naming their constructor', () => {
    const users = [{ name: 'User 6', role: 'user' }, { name: 'User 7', role: 'admin' }];
    const el = component({ users, owner: users[0] });
    const info = hooks.getCustomElementInfo(el, false).customElementInfo;
    const row = (name: string) => info.properties.find((p: any) => p.name === name);

    expect(row('users')).toMatchObject({ type: 'array', canExpand: true, canEdit: false, value: 'Array(2) [{…}, {…}]' });
    expect(row('owner')).toMatchObject({ type: 'object', canExpand: true, canEdit: false, value: '{name: "User 6", role: "user"}' });

    const items = hooks.getExpandedDebugValueForId(row('users').debugId).properties;
    expect(items.find((p: any) => p.name === '1').value).toBe('{name: "User 7", role: "admin"}');
  });
});
