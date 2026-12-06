// The Plugins card links: a full page load with or without ?plugins, other query parameters kept
export const pluginsOn = new URLSearchParams(location.search).has('plugins');

export function pluginsHref(on: boolean, path = location.pathname): string {
  const params = new URLSearchParams(location.search);
  params.delete('plugins');
  const rest = params.toString().replace(/=(?=&|$)/g, '');
  const query = [rest, on ? 'plugins' : ''].filter(Boolean).join('&');
  return `${path}${query ? `?${query}` : ''}`;
}
