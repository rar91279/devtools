import type { ElementBinding } from './types';

const COMMANDS: Record<string, string> = { oneTime: 'one-time', fromView: 'from-view' };

/** A binding as a template would write it: `value.bind="name"`, `click.trigger="save()"`, `${email}` */
export function writtenBinding({ type, expression, target, mode, attr }: ElementBinding): string {
  if (type === 'listener') return `${target}.trigger="${expression}"`;
  if (type === 'ref') return `ref="${expression}"`;
  if (type === 'interpolation') {
    const text = expression.includes('${') ? expression : '${' + expression + '}';
    return target === 'text' || target === 'textContent' ? text : `${target}="${text}"`;
  }
  const command = (mode && COMMANDS[mode]) || 'bind';
  if (!attr) return `${target}.${command}="${expression}"`;
  return target === 'value' ? `${attr}.${command}="${expression}"` : `${attr}="${target}.${command}: ${expression}"`;
}
