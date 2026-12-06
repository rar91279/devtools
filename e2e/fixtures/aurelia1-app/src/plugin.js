// ?plugin (the Plugins card on the home page) registers a page-API plugin, now and again when the hook says it is ready
export const pluginOn = new URLSearchParams(location.search).has('plugin');

export function pluginHref(on) {
  const params = new URLSearchParams(location.search);
  params.delete('plugin');
  const rest = params.toString().replace(/=(?=&|$)/g, '');
  const query = [rest, on ? 'plugin' : ''].filter(Boolean).join('&');
  return `${location.pathname}${query ? `?${query}` : ''}`;
}

export function registerFixturePlugin() {
  const cart = { items: 1 };
  const register = () =>
    window.dispatchEvent(new CustomEvent('aurelia-devtools-plugin-register', {
      detail: {
        id: 'v1-cart',
        label: 'V1 Cart',
        api: 2,
        panel: () => ({ sections: [{ title: 'Cart', rows: [{ label: 'Items', value: cart.items }] }], actions: [{ id: 'add', label: 'Add item' }] }),
        onAction: (actionId) => {
          if (actionId === 'add') cart.items++;
        },
      },
    }));
  register();
  window.addEventListener('aurelia-devtools-ready', register);
}
