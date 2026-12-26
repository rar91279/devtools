import { namesSecret } from '../shared/hide-secrets';
import { unparseExpression } from './expression';
import { isObject, isString, ownDesc } from './natives';
import { walkRendered, walkV1Controllers } from './tree';
import { componentName } from './v1';

// Initials, bullets and icons come before the text that tells two cards apart
const TELLING = /\d|\S[^]+\S/;

/** The first run of text from node up to end; an interpolation is a text node of its own */
function textIn(node: any, end: unknown, wanted: RegExp): string {
  let text = '';
  for (; node && node !== end; node = node.nextSibling) {
    if (node.nodeType === 3) text += node.data;
    else if (node.nodeType === 1) {
      if (wanted.test(text)) break;
      text = node.hidden || node.localName === 'style' ? '' : textIn((node.shadowRoot ?? node).firstChild, end, wanted);
      if (text) return text;
    }
  }
  return wanted.test(text) ? text : '';
}

const observersIn = (owner: any) => owner.$observers ?? owner.__observers__;

/** A property without running a getter that Aurelia does not already run; the owner itself when only such a getter knows the value */
const peek = (owner: any, name: string): any => (observersIn(owner)?.[name] || 'value' in (ownDesc(owner, name) ?? {}) ? owner[name] : owner);

const hides = (secret: RegExp, owner: any, text: string): boolean =>
  isObject(owner) && [...Object.keys(owner), ...Object.keys(observersIn(owner) ?? {})].some((name) => {
    const value = secret.test(name) && peek(owner, name);
    return value && typeof value !== 'function' && (isObject(value) || text.includes(value));
  });

function shownText(controller: any, context: any, secret: RegExp | null): string {
  // Aurelia 2 keeps its nodes in `nodes`, 1 in `view`; a containerless one ends at its comment, any other at the end of its host
  const first = (controller.nodes ?? controller.view).firstChild;
  const end = controller.location ?? controller.container.element;
  const text = textIn(first, end, TELLING) || textIn(first, end, /\S/);
  // the repeated item too: a component often gets the whole item, or one of its fields under another name
  return secret && [controller.viewModel, context, ...Object.keys(context).map((name) => peek(context, name))].some((owner) => hides(secret, owner, text)) ? '' : text;
}

/** Component id -> the text that tells a component directly in a repeat from the others: the key of the repeat, else the first text it shows. secret: the keys of Hide values */
export function readItemTexts(v2Roots: any[], v1Roots: any[], getId: (controller: any) => string, secret: RegExp | null): Record<string, string> {
  const texts: Record<string, string> = {};
  for (const { controller } of [...walkRendered(v2Roots), ...walkV1Controllers(v1Roots)]) {
    if (componentName(controller) !== 'repeat') continue;
    const repeat = controller.viewModel;
    const key = controller.definition && repeat.key;
    if (key && secret && namesSecret(isString(key) ? key : unparseExpression(key), secret)) continue;
    // Aurelia 2 keeps the keys only in a private Map of key -> scope, or scopes when two items share a key
    const keys = new Map<unknown, unknown>();
    if (key) for (const field of Object.values(repeat)) if (field instanceof Map) field.forEach((held, value) => [held].flat().forEach((scope) => keys.set(scope, value)));
    for (const view of repeat.viewSlot?.children ?? repeat.views) {
      const known = keys.get(view.scope);
      for (const child of view.controllers ?? view.children ?? []) {
        if (child.vmKind !== 'customElement' && !child.behavior?.elementName) continue;
        try {
          const text = ((isObject(known ?? repeat) ? '' : `${known}`) || shownText(child, (view.scope ?? view).bindingContext, secret)).trim().replace(/\s+/g, ' ');
          if (text) texts[getId(child)] = text.length > 20 ? `${text.slice(0, 19)}…` : text;
        } catch {
          // one odd component leaves the others their texts
        }
      }
    }
  }
  return texts;
}
