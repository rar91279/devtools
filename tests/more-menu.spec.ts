import { describe, it, expect, mock } from 'bun:test';
import './setup';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { IPlatform, PLATFORM, Registration } from 'aurelia';
import { MoreMenu } from '@/sidebar/components/more-menu';
import { defineElement } from './helpers';

const MoreMenuElement = await defineElement('more-menu', MoreMenu, 'src/sidebar/components/more-menu.html');

async function render() {
  const first = mock(() => undefined);
  const App = class {
    first = first;
  };
  const fixture = createFixture(
    '<more-menu><button type="button" role="menuitem" class="more-item" click.trigger="first()">First</button><button type="button" role="menuitem" class="more-item">Second</button></more-menu><button type="button" class="outside">Outside</button>',
    App,
    [MoreMenuElement, Registration.instance(IPlatform, PLATFORM)],
  );
  await fixture.startPromise;
  document.body.appendChild(fixture.appHost);
  const host = fixture.appHost as HTMLElement;
  const button = host.querySelector('button[aria-haspopup="menu"]') as HTMLButtonElement;
  const items = () => [...host.querySelectorAll<HTMLElement>('[role="menuitem"]')];
  const key = (k: string) => document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
  return { fixture, host, button, items, key, first };
}

describe('more-menu', () => {
  it('opens on the button with the first item focused and walks the items with the arrows', async () => {
    const { fixture, button, items, key } = await render();
    expect(button.getAttribute('aria-label')).toBe('More actions');
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(items()).toHaveLength(0);
    button.click();
    await tasksSettled();
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(items().map((item) => item.textContent)).toEqual(['First', 'Second']);
    expect(document.activeElement?.textContent).toBe('First');
    key('ArrowDown');
    expect(document.activeElement?.textContent).toBe('Second');
    key('ArrowDown');
    expect(document.activeElement?.textContent).toBe('First');
    await fixture.stop(true);
  });

  it('opens with ArrowDown on the button, on the first item', async () => {
    const { fixture, button, items, key } = await render();
    button.focus();
    key('ArrowDown');
    await tasksSettled();
    expect(items()).toHaveLength(2);
    expect(document.activeElement?.textContent).toBe('First');
    await fixture.stop(true);
  });

  it('closes on Esc and gives focus back to the button', async () => {
    const { fixture, button, items, key } = await render();
    button.click();
    await tasksSettled();
    key('Escape');
    await tasksSettled();
    expect(items()).toHaveLength(0);
    expect(document.activeElement === button).toBe(true);
    await fixture.stop(true);
  });

  it('closes when focus leaves the menu and after an item runs', async () => {
    const { fixture, host, button, items, first } = await render();
    button.click();
    await tasksSettled();
    (host.querySelector('.outside') as HTMLElement).focus();
    items()[0]?.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: host.querySelector('.outside') }));
    await tasksSettled();
    expect(items()).toHaveLength(0);
    button.click();
    await tasksSettled();
    items()[0].click();
    await tasksSettled();
    expect(first).toHaveBeenCalledTimes(1);
    expect(items()).toHaveLength(0);
    expect(document.activeElement === button).toBe(true);
    await fixture.stop(true);
  });
});
