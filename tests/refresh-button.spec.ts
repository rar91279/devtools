import { describe, it, expect, mock } from 'bun:test';
import './setup';
import { createFixture } from '@aurelia/testing';
import { IPlatform, PLATFORM, Registration } from 'aurelia';
import { RefreshButton } from '@/sidebar/components/refresh-button';
import { defineElement } from './helpers';

const RefreshButtonElement = await defineElement('refresh-button', RefreshButton, 'src/sidebar/components/refresh-button.html');

async function render(markup: string, state: Record<string, unknown>) {
  const App = class {
    constructor() {
      Object.assign(this, state);
    }
  };
  const fixture = createFixture(markup, App, [RefreshButtonElement, Registration.instance(IPlatform, PLATFORM)]);
  await fixture.startPromise;
  return fixture;
}

describe('refresh-button', () => {
  it('names what it reloads and calls refresh once on click', async () => {
    const refresh = mock();
    const { appHost, tearDown } = await render('<refresh-button things="routes" refresh.bind="refresh"></refresh-button>', { refresh });
    const button = appHost.querySelector<HTMLButtonElement>('button')!;
    expect(button.getAttribute('aria-label')).toBe('Refresh routes');
    expect(button.getAttribute('title')).toBe('Reload routes from the page');
    expect(button.textContent!.trim()).toBe('Refresh');
    expect([button.querySelector('svg'), button.getAttribute('data-icon')]).toEqual([null, 'refresh']);
    button.click();
    expect(refresh).toHaveBeenCalledTimes(1);
    await tearDown();
  });

  it('is disabled when asked', async () => {
    const refresh = mock();
    const { appHost, tearDown } = await render('<refresh-button things="services" refresh.bind="refresh" disabled.bind="true"></refresh-button>', { refresh });
    const button = appHost.querySelector<HTMLButtonElement>('button')!;
    expect(button.disabled).toBe(true);
    await tearDown();
  });
});
