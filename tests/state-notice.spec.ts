import { describe, it, expect, mock } from 'bun:test';
import { readFileSync } from 'node:fs';
import './setup';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { IPlatform, PLATFORM, Registration } from 'aurelia';
import { StateNotice, TROUBLESHOOTING_URL } from '@/sidebar/components/state-notice';
import { defineElement } from './helpers';

const StateNoticeElement = await defineElement('state-notice', StateNotice, 'src/sidebar/components/state-notice.html');

async function render(markup: string, state: Record<string, unknown>) {
  const App = class {
    constructor() {
      Object.assign(this, state);
    }
  };
  const fixture = createFixture(markup, App, [StateNoticeElement, Registration.instance(IPlatform, PLATFORM)]);
  await fixture.startPromise;
  return fixture;
}

const text = (el: Element) => el.textContent!.replace(/\s+/g, ' ').trim();

describe('state-notice', () => {
  it('links the Troubleshooting page of the docs version in antora.yml', () => {
    const version = /^version: '([^']+)'/m.exec(readFileSync('docs/antora/antora.yml', 'utf8'))![1];
    expect(TROUBLESHOOTING_URL).toContain(`/aurelia-devtools/${version}/troubleshooting.html`);
  });

  it('renders the detecting copy', async () => {
    const { appHost, stop } = await render('<state-notice state="detecting"></state-notice>', {});
    expect(appHost.querySelector('.notice')!.textContent).toContain('Looking for Aurelia…');
    await stop(true);
  });

  it('renders variant A with three checks and a Troubleshooting link, without a button', async () => {
    const { appHost, stop } = await render('<state-notice state="not-found"></state-notice>', {});
    expect(appHost.querySelector('.notice-title')!.textContent).toBe('No Aurelia app on this page yet');
    expect(text(appHost)).toContain('It is picked up automatically when it starts.');
    expect([...appHost.querySelectorAll('.notice-checks li')].map(text)).toEqual([
      'App in an iframe? Select an element inside it in Elements.',
      'Production build? Some builds remove what DevTools needs to find the app.',
      'Opened the page before installing the extension? Reload the page.',
    ]);
    const link = appHost.querySelector('a')!;
    expect(link.textContent).toBe('Troubleshooting');
    expect(link.getAttribute('href')).toBe('https://rar91279.github.io/devtools/aurelia-devtools/2.0/troubleshooting.html');
    expect(link.getAttribute('target')).toBe('_blank');
    expect(appHost.querySelector('button')).toBeNull();
    await stop(true);
  });

  it('says where to pick a frame as plain text, with no button or link naming the Aurelia panel', async () => {
    const { appHost, stop } = await render('<state-notice state="not-found" iframe-hint.bind="true"></state-notice>', {});
    expect(text(appHost.querySelector('.notice-checks li')!)).toBe('App in an iframe? Select an element inside it in Elements.');
    expect(appHost.querySelector('button')).toBeNull();
    expect([...appHost.querySelectorAll('a')].map((a) => a.textContent)).toEqual(['Troubleshooting']);
    await stop(true);
  });

  it('leaves out the iframe check when the page has no iframe app', async () => {
    const { appHost, stop } = await render('<state-notice state="not-found" iframe-hint.bind="false"></state-notice>', {});
    expect([...appHost.querySelectorAll('.notice-checks li')].map(text)).toEqual([
      'Production build? Some builds remove what DevTools needs to find the app.',
      'Opened the page before installing the extension? Reload the page.',
    ]);
    await stop(true);
  });

  it('renders variant B with one Reload page button', async () => {
    const reload = mock();
    const { appHost, stop } = await render('<state-notice state="not-found-reload" reload.bind="reload"></state-notice>', { reload });
    expect(text(appHost)).toContain('The extension was not active when this page loaded. Reload the page to attach.');
    const buttons = appHost.querySelectorAll('button');
    expect(buttons).toHaveLength(1);
    expect(buttons[0].getAttribute('type')).toBe('button');
    expect(buttons[0].textContent).toBe('Reload page');
    buttons[0].click();
    expect(reload).toHaveBeenCalledTimes(1);
    await stop(true);
  });

  it('renders the old version line as a status with one Reload page button', async () => {
    const reload = mock();
    const { appHost, stop } = await render('<state-notice state="stale-hook" reload.bind="reload"></state-notice>', { reload });
    expect(text(appHost.querySelector('.notice')!)).toBe('The page still runs the old version of Aurelia DevTools. Reload the page. Reload page');
    expect(appHost.querySelector('.notice')!.getAttribute('role')).toBe('status');
    const buttons = appHost.querySelectorAll('button');
    expect(buttons).toHaveLength(1);
    buttons[0].click();
    expect(reload).toHaveBeenCalledTimes(1);
    await stop(true);
  });

  it('renders disabled and invalidated', async () => {
    const disabled = await render('<state-notice state="disabled"></state-notice>', {});
    expect(disabled.appHost.querySelector('.notice-title')!.textContent).toBe('Aurelia DevTools is disabled on this page');
    expect(disabled.appHost.querySelector('button')).toBeNull();
    await disabled.stop(true);

    const invalidated = await render('<state-notice state="invalidated"></state-notice>', {});
    const alert = invalidated.appHost.querySelector('[role="alert"]')!;
    expect(alert.classList.contains('notice-error')).toBe(true);
    expect(alert.textContent).toContain('Extension was reloaded');
    expect(alert.textContent).toContain('Close and reopen DevTools to reconnect.');
    await invalidated.stop(true);
  });

  it('renders empty and loading messages', async () => {
    const { appHost, stop } = await render('<state-notice state="empty" message="Coming in a later version."></state-notice>', {});
    expect(appHost.querySelector('.empty')!.textContent).toBe('Coming in a later version.');
    await stop(true);
  });

  it('renders a section error with a named Retry button', async () => {
    const retry = mock();
    const { appHost, stop } = await render(
      '<state-notice state="error" retry-label="Dependencies" message="TypeError: boom" retry.bind="retry"></state-notice>',
      { retry }
    );
    const notice = appHost.querySelector('.notice-error')!;
    expect(notice.getAttribute('role')).toBe('alert');
    expect(notice.querySelector('.notice-title')!.textContent).toBe('Could not read dependencies.');
    expect(notice.textContent).toContain('TypeError: boom');
    const button = notice.querySelector('button')!;
    expect(button.textContent).toBe('Retry');
    expect(button.getAttribute('aria-label')).toBe('Retry Dependencies');
    button.click();
    expect(retry).toHaveBeenCalledTimes(1);
    await stop(true);
  });

  it('uses role=alert only on the first render', async () => {
    const fixture = await render('<state-notice if.bind="show" state="error" retry-label="Route" message="x"></state-notice>', { show: true });
    expect(fixture.appHost.querySelectorAll('[role="alert"]')).toHaveLength(1);
    (fixture.component as any).show = false;
    await tasksSettled();
    (fixture.component as any).show = true;
    await tasksSettled();
    expect(fixture.appHost.querySelector('.notice-error')).not.toBeNull();
    expect(fixture.appHost.querySelectorAll('[role="alert"]')).toHaveLength(0);
    await fixture.stop(true);
  });

  it('offers Load… only with an openProfile action and only on the two not-found notices', async () => {
    const openProfile = mock(async () => null);
    for (const state of ['not-found', 'not-found-reload']) {
      const { appHost, stop } = await render(`<state-notice state="${state}" open-profile.bind="openProfile"></state-notice>`, { openProfile });
      const button = [...appHost.querySelectorAll('button')].find((b) => b.textContent === 'Load…')!;
      expect(button.getAttribute('title')).toBe("Open a profile saved with the Profiler's Save");
      expect(appHost.querySelector('input[type="file"]')!.getAttribute('accept')).toBe('application/json,.json');
      await stop(true);
    }
    for (const state of ['detecting', 'disabled', 'invalidated']) {
      const { appHost, stop } = await render(`<state-notice state="${state}" open-profile.bind="openProfile"></state-notice>`, { openProfile });
      expect(text(appHost)).not.toContain('Load…');
      await stop(true);
    }
    const { appHost, stop } = await render('<state-notice state="not-found"></state-notice>', {});
    expect(text(appHost)).not.toContain('Load…');
    await stop(true);
  });

  it('hands the chosen file to openProfile and shows its error as an alert under the button', async () => {
    const openProfile = mock(async () => 'This file is not an Aurelia DevTools profile.');
    const { appHost, stop } = await render('<state-notice state="not-found" open-profile.bind="openProfile"></state-notice>', { openProfile });
    const input = appHost.querySelector<HTMLInputElement>('input[type="file"]')!;
    const file = new File(['nope'], 'x.json');
    Object.defineProperty(input, 'files', { value: [file], configurable: true });
    input.dispatchEvent(new Event('change'));
    await Promise.resolve();
    await tasksSettled();
    expect(openProfile).toHaveBeenCalledTimes(1);
    expect((openProfile.mock.calls[0] as unknown[])[0]).toBe(file);
    const alert = appHost.querySelector('.notice-profile-error')!;
    expect([alert.getAttribute('role'), alert.textContent]).toEqual(['alert', 'This file is not an Aurelia DevTools profile.']);
    expect(appHost.querySelector('.notice-title')!.textContent).toBe('No Aurelia app on this page yet');
    await stop(true);
  });

  it('never carries its own aria-live', async () => {
    const { appHost, stop } = await render('<state-notice state="not-found-reload"></state-notice>', {});
    expect(appHost.querySelector('[aria-live]')).toBeNull();
    await stop(true);
  });
});
