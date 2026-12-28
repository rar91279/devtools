import { afterEach, describe, it, expect, mock } from 'bun:test';
import './setup';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { IPlatform, PLATFORM, Registration } from 'aurelia';
import { NavAction } from '@/sidebar/components/nav-action';
import { IEditorOpener, NO_PROJECT_ROOT } from '@/sidebar/editor-opener';
import { defineElement } from './helpers';

const NavActionElement = await defineElement('nav-action', NavAction, 'src/sidebar/components/nav-action.html');

const running = new Set<() => unknown>();
// A button left running keeps its shortcut on window, for the spec files after this one too
afterEach(async () => {
  for (const stop of running) await stop();
  running.clear();
});

async function render(markup: string, state: Record<string, unknown> = {}) {
  const action = mock();
  const App = class { action = action; disabled = false; subject = ''; constructor() { Object.assign(this, state); } };
  const fixture = createFixture(`<div class="row">${markup}</div>`, App, [NavActionElement, Registration.instance(IPlatform, PLATFORM)]);
  await fixture.startPromise;
  const stop = fixture.stop.bind(fixture);
  const end = async (dispose?: boolean) => {
    running.delete(end);
    await stop(dispose);
  };
  running.add(end);
  const button = () => fixture.appHost.querySelector('.row > button') as HTMLButtonElement;
  return Object.assign(fixture, { action, button, stop: end });
}

describe('nav-action', () => {
  it('renders a button directly in the row, with the icon and short label of each kind', async () => {
    const labels: string[] = [];
    const paths: string[] = [];
    for (const kind of ['elements', 'sources', 'editor']) {
      const { button, stop } = await render(`<nav-action kind="${kind}"></nav-action>`);
      expect(button().className).toBe(`icon-btn nav-action nav-${kind}`);
      labels.push(button().querySelector('.action-label')!.textContent!);
      expect(button().querySelector('.action-label')!.getAttribute('aria-hidden')).toBe('true');
      paths.push(button().querySelector('svg path')!.getAttribute('d')!);
      await stop(true);
    }
    expect(labels).toEqual(['Elements', 'Sources', 'Editor']);
    expect(new Set(paths).size).toBe(3);
  });

  it('names the action for assistive technology with and without a subject', async () => {
    const names: string[] = [];
    for (const markup of [
      '<nav-action kind="elements"></nav-action>',
      '<nav-action kind="sources"></nav-action>',
      '<nav-action kind="editor"></nav-action>',
      '<nav-action kind="elements" subject="user-card"></nav-action>',
      '<nav-action kind="sources" subject="user-card"></nav-action>',
      '<nav-action kind="editor" subject="AuthService"></nav-action>',
    ]) {
      const { button, stop } = await render(markup);
      names.push(`${button().getAttribute('aria-label')} | ${button().title}`);
      await stop(true);
    }
    expect(names).toEqual([
      'Reveal in Elements | Reveal in Elements',
      'Open in Sources | Open in Sources',
      `Open in editor | ${NO_PROJECT_ROOT}`,
      'Reveal user-card in Elements | Reveal user-card in Elements',
      'Open user-card in Sources | Open user-card in Sources',
      `Open AuthService in editor | ${NO_PROJECT_ROOT}`,
    ]);
  });

  it('uses the given tooltip and shortcut', async () => {
    const { button } = await render('<nav-action kind="sources" tip="Open in Sources (Alt+O)" shortcut="Alt+O"></nav-action>');
    expect([button().title, button().getAttribute('aria-keyshortcuts')]).toEqual(['Open in Sources (Alt+O)', 'Alt+O']);
  });

  it('names the shortcut in a title made from the subject, not in the name', async () => {
    const titles: string[] = [];
    for (const markup of ['<nav-action kind="sources" subject="user-card" shortcut="Alt+O"></nav-action>', '<nav-action kind="elements" shortcut="Alt+E"></nav-action>']) {
      const { button, stop } = await render(markup);
      titles.push(`${button().getAttribute('aria-label')} | ${button().title}`);
      await stop(true);
    }
    const editor = await render('<nav-action kind="editor" subject="user-card" shortcut="Alt+Shift+O"></nav-action>');
    editor.container.get(IEditorOpener).detectedRoot = 'C:/dev/app';
    await tasksSettled();
    titles.push(editor.button().title);
    expect(titles).toEqual([
      'Open user-card in Sources | Open user-card in Sources (Alt+O)',
      'Reveal in Elements | Reveal in Elements (Alt+E)',
      'Open user-card in JetBrains IDEs (Alt+Shift+O). Change it in Settings > Editor.',
    ]);
  });

  it('names the program an Editor button opens, and follows a new choice', async () => {
    const { button, container } = await render('<nav-action kind="editor" subject="AuthService"></nav-action>');
    const opener = container.get(IEditorOpener);
    opener.detectedRoot = 'C:/dev/app';
    await tasksSettled();
    expect(button().title).toBe('Open AuthService in JetBrains IDEs. Change it in Settings > Editor.');
    opener.save({ root: '', preset: 'vscode', template: '' });
    await tasksSettled();
    expect(button().title).toBe('Open AuthService in VS Code');
    localStorage.clear();
  });

  it('shows only the icon when compact', async () => {
    const { button } = await render('<nav-action kind="editor" compact.bind="true"></nav-action>');
    expect(button().querySelector('.action-label')).toBeNull();
    expect(button().classList.contains('compact')).toBe(true);
    expect(button().getAttribute('aria-label')).toBe('Open in editor');
  });

  it('runs the action on click', async () => {
    const { button, action } = await render('<nav-action kind="sources" action.bind="() => action()"></nav-action>');
    button().click();
    expect(action).toHaveBeenCalledTimes(1);
  });

  it('stays focusable with aria-disabled and does not run the action while disabled', async () => {
    const fixture = await render('<nav-action kind="editor" disabled.bind="disabled" action.bind="() => action()"></nav-action>', { disabled: true });
    const { button, action } = fixture;
    expect([button().getAttribute('aria-disabled'), button().hasAttribute('disabled')]).toEqual(['true', false]);
    button().focus();
    expect(document.activeElement?.className).toBe(button().className);
    button().click();
    expect(action).not.toHaveBeenCalled();
    (fixture.component as { disabled: boolean }).disabled = false;
    await tasksSettled();
    expect(button().getAttribute('aria-disabled')).toBeNull();
    button().click();
    expect(action).toHaveBeenCalledTimes(1);
  });
});
