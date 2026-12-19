import Aurelia, { customElement } from 'aurelia';

@customElement({ name: 'ssr-child', template: '<em class="ssr-label">${label}</em>' })
export class SsrChild {
  label = 'Server child';
}

@customElement({
  name: 'ssr-app',
  template: '<p class="ssr-count">Count: ${count}</p><button class="ssr-add" click.trigger="count++">Add</button><ssr-child></ssr-child>',
  dependencies: [SsrChild],
})
export class SsrApp {
  count = 3;
}

// The manifest a server would send with the markup in hydrate.html: the root and its one child element
void new Aurelia().hydrate({
  host: document.querySelector('ssr-app')!,
  component: SsrApp,
  ssrScope: { name: 'ssr-app', children: [{ name: 'ssr-child', children: [] }] },
});
