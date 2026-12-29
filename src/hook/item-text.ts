import { namesSecret } from '../shared/hide-secrets';
import { unparseExpression } from './expression';
import { fromEntries, getProto, isArray, isCustomElement, isFunction, isObject, isString, keysOf, ownDesc, valuesOf } from './natives';
import { framesOf } from './scope-chain';
import { walkAll, walkControllers, walkV1Controllers } from './tree';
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

const isPlain = (value: object) => isArray(value) || !getProto(getProto(value) ?? Object.prototype);
const DEPTH = 5;
const MAX_HIDDEN = 100;

// Where hidden values are looked for: data goes into class instances too; those of a component are often services, with hidden names of their own.
// Around the repeat a class instance with a hidden name is searched for hidden values: taken as one itself, an app's sessionService would leave every text out
const COMPONENT = 0;
const DATA = 1;
const AROUND = 2;
const SERVICE = 3;

/** Whether a text holds a hidden value below the owners, or a part of one. '' stands for a value that is not read, which every text holds */
function createHides(secret: RegExp) {
  // items often lead to the same objects, so each is read once per depth
  const read: Map<object, string[]>[] = [];
  const secretsIn = (owner: any, place: number, depth = DEPTH): string[] => {
    const known = (read[place * DEPTH + depth] ??= new Map());
    if (known.has(owner)) return known.get(owner)!;
    let found = [...new Set<string>(keysOf(owner).concat(keysOf(observersIn(owner) ?? {})).flatMap((name) => {
      const value = peek(owner, name);
      if (!value || isFunction(value)) return [];
      const hidden = secret.test(name);
      if (!isObject(value)) return hidden ? `${value}`.trim() : [];
      if (value === owner || (hidden && place !== SERVICE && (place !== AROUND || isPlain(value)))) return hidden ? '' : [];
      return depth > 1 && (hidden || place === DATA || isPlain(value)) ? secretsIn(value instanceof Map ? fromEntries(value) : value, hidden ? SERVICE : place, depth - 1) : [];
    }))];
    // comparing every item with a long shared list would block the page
    if (found.length > MAX_HIDDEN) found = [''];
    known.set(owner, found);
    return found;
  };
  return (text: string, view: any, component: any): boolean => {
    // a component often shows a part of a value; one of three characters or less is in too many values to tell
    const parts = [text, ...text.split(/\s+/)].filter((part) => part.length > 3);
    const scope = view.scope ?? view;
    // a parent passes a value down under any name, so every scope the template around the repeat reads counts too
    const around = framesOf(scope).flatMap((frame) => [frame.bindingContext, frame.overrideContext ?? frame]);
    return [...secretsIn(scope.bindingContext, DATA), ...around.flatMap((owner) => (isObject(owner) ? secretsIn(owner, AROUND) : [])), ...[...(component.behavior ? walkV1Controllers : walkControllers)([component])].flatMap(({ controller }) => secretsIn(controller.viewModel ?? {}, COMPONENT))]
      .some((value) => text.includes(value) || parts.some((part) => value.includes(part)));
  };
}

function shownText(controller: any): string {
  // Aurelia 2 keeps its nodes in `nodes`, 1 in `view`; a containerless one ends at its comment, any other at the end of its host
  const first = (controller.nodes ?? controller.view).firstChild;
  const end = controller.location ?? controller.container.element;
  return textIn(first, end, TELLING) || textIn(first, end, /\S/);
}

/** Component id -> the text that tells a component directly in a repeat from the others: the key of the repeat, else the first text it shows. secret: the keys of Hide values */
export function readItemTexts(v2Roots: any[], v1Roots: any[], getId: (controller: any) => string, secret: RegExp | null): Record<string, string> {
  const texts: Record<string, string> = {};
  const hides = secret && createHides(secret);
  for (const { controller } of walkAll(v2Roots, v1Roots)) {
    if (componentName(controller) !== 'repeat') continue;
    const repeat = controller.viewModel;
    const key = controller.definition && repeat.key;
    if (key && secret && namesSecret(isString(key) ? key : unparseExpression(key), secret)) continue;
    // Aurelia 2 keeps the keys only in a private Map of key -> scope, or scopes when two items share a key
    const keys = new Map<unknown, unknown>();
    if (key) for (const field of valuesOf(repeat)) if (field instanceof Map) field.forEach((held, value) => [held].flat().forEach((scope) => keys.set(scope, value)));
    const found: [id: string, line: string, view: unknown][] = [];
    for (const view of repeat.viewSlot?.children ?? repeat.views) {
      const known = keys.get(view.scope);
      for (const child of view.controllers ?? view.children ?? []) {
        if (!isCustomElement(child) && !child.behavior?.elementName) continue;
        try {
          const text = ((isObject(known ?? repeat) ? '' : `${known}`) || shownText(child)).trim();
          if (!text || hides?.(text, view, child)) continue;
          const line = text.replace(/\s+/g, ' ');
          found.push([getId(child), line.length > 20 ? `${line.slice(0, 19)}…` : line, view]);
        } catch {
          // one odd component leaves the others their texts
        }
      }
    }
    // a label that every item starts with tells nothing apart
    if (found.some(([, line]) => line !== found[0][1]) || found.every(([, , view]) => view === found[0][2])) for (const [id, line] of found) texts[id] = line;
  }
  return texts;
}
