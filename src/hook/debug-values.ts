import { builtinKind, functionText, previewValue, typedArrayTag, unlistedNote } from '../shared/value-preview';
import { groupName, valueGroups } from '../shared/value-groups';
import { getBindingDetails, isBindingLike } from './expression';
import { errorText } from './error-text';
import { isArray, isFunction, isObject } from './natives';

type GroupOf = 'array' | 'map' | 'set';

/** The entries `start` to `end - 1` of a collection, registered as the expandable value of a group row */
export class ValueRange {
  constructor(readonly source: any, readonly groupOf: GroupOf, readonly start: number, readonly end: number) {}
}

interface DebugValueDeps {
  debugValueLookup: Record<number, any>;
  denyListProps: string[];
}

const ROOTS_KEPT = 16;
// Children stay for this many reads of their component without being read again: another surface may still show them
const READS_KEPT = 60;

const SIZE_KEYS: Record<string, string[]> = { ArrayBuffer: ['byteLength'], SharedArrayBuffer: ['byteLength'], DataView: ['byteLength', 'byteOffset'] };

interface RootEntries {
  top: Set<number>;
  /** Each child id with the number of the read that last touched it */
  expanded: Map<number, number>;
  reads: number;
}

/** inspectedWindow.eval answers by value: a bigint or symbol fails the whole answer and a non-finite number arrives as null */
export function notByValue(value: unknown): boolean {
  const t = typeof value;
  return t === 'bigint' || t === 'symbol' || (t === 'number' && !Number.isFinite(value));
}

export function createDebugValues({ debugValueLookup, denyListProps }: DebugValueDeps) {
  let nextDebugId = 0;
  const stableIds = new WeakMap<object, Map<string, number>>();
  const roots = new Map<string, RootEntries>();
  let reading: { root: string; seen: Set<number> | null; pinned?: boolean } | null = null;

  function idFor(owner: unknown, name: unknown, overridden: boolean) {
    if (!isObject(owner) || name === undefined) return getNextDebugId();
    let byName = stableIds.get(owner);
    if (!byName) stableIds.set(owner, (byName = new Map()));
    // Synthetic rows (bindings, instructions) can share a name with a real property of the same owner
    const key = overridden ? `synthetic:${String(name)}` : `own:${String(name)}`;
    let id = byName.get(key);
    if (id === undefined) byName.set(key, (id = getNextDebugId()));
    return id;
  }

  const holds = ({ top, expanded }: RootEntries, id: number) => top.has(id) || expanded.has(id);

  /** Takes a value from a root; one that another root still holds, such as an object shown in two places, goes over to it */
  function forget(id: number, root: string) {
    const entry = debugValueLookup[id];
    if (entry?.root !== root) return;
    for (const [other, entries] of roots) {
      if (holds(entries, id)) {
        entry.root = other;
        return;
      }
    }
    delete debugValueLookup[id];
  }

  function dropRoot(root: string) {
    const entries = roots.get(root);
    roots.delete(root);
    if (entries) [...entries.top, ...entries.expanded.keys()].forEach((id) => forget(id, root));
  }

  function touch(root: string) {
    const entries = roots.get(root) ?? { top: new Set<number>(), expanded: new Map<number, number>(), reads: 0 };
    roots.delete(root);
    roots.set(root, entries);
    while (roots.size > ROOTS_KEPT) dropRoot(roots.keys().next().value!);
    return entries;
  }

  function inRoot<T>(root: string | undefined, top: boolean, read: () => T, pinned = false): T {
    if (!root || reading?.root === root) return read();
    const outer = reading;
    const entries = touch(root);
    const current = { root, seen: top ? new Set<number>() : null, pinned };
    reading = current;
    try {
      return read();
    } finally {
      reading = outer;
      if (current.seen) {
        const before = entries.top;
        entries.top = current.seen;
        for (const id of before) forget(id, root);
        entries.reads++;
        for (const [id, at] of entries.expanded) {
          if (at + READS_KEPT > entries.reads) continue;
          entries.expanded.delete(id);
          forget(id, root);
        }
      }
    }
  }

  /** A top-level read of one component (or surface): its rows replace those of its previous read; the last 16 roots stay */
  function readRoot<T>(root: string, read: () => T): T {
    return inRoot(root, true, read);
  }

  /** Adds rows to a root without replacing its earlier rows; no later read brings them, so they stay as long as the root */
  function readInRoot<T>(root: string, read: () => T): T {
    return inRoot(root, false, read, true);
  }

  /** Expands a stored value inside every root that shows it, so its children live as long as those. `again`: a repeated read of the root that read it last */
  function expandId(id: number, again?: boolean) {
    const entry = debugValueLookup[id];
    if (!entry) return null;
    const { root } = entry;
    const expanded = inRoot(root, false, () => expandDebugValue(entry.expandableValue));
    if (!again) {
      for (const [other, entries] of roots) {
        if (other !== root && holds(entries, id)) for (const { debugId } of expanded.properties) if (debugId) entries.expanded.set(debugId, entries.reads);
      }
    }
    return expanded;
  }

  const stamps = new Map<number, string[]>();

  /** Size and, for a range of at most 100 entries, the one-line preview of each entry of a Map, a Set or one of their groups */
  function stampOf(value: unknown): string[] | null {
    const range = value instanceof ValueRange ? value : null;
    const source: any = range ? range.source : value;
    const groupOf = range ? range.groupOf : isMapLike(value) ? 'map' : isSetLike(value) ? 'set' : null;
    if (groupOf !== 'map' && groupOf !== 'set') return null;
    const start = range?.start ?? 0;
    const end = Math.min(range?.end ?? source.size, source.size);
    const stamp = [String(source.size)];
    if (end - start > 100) return stamp;
    let index = 0;
    for (const [key, item] of source.entries()) {
      if (index >= end) break;
      if (index++ >= start) stamp.push(groupOf === 'map' ? `${formatPreview(key)} => ${formatPreview(item)}` : formatPreview(item));
    }
    return stamp;
  }

  /** The asked collections whose stamp differs from the previous ask; ids left out of the ask are forgotten */
  function changedCollections(ids: number[]): Array<{ id: number; error?: string }> {
    const asked = new Set(ids);
    for (const id of stamps.keys()) if (!asked.has(id)) stamps.delete(id);
    const changed: Array<{ id: number; error?: string }> = [];
    for (const id of ids) {
      try {
        const stamp = stampOf(debugValueLookup[id]?.expandableValue);
        if (!stamp) continue;
        const previous = stamps.get(id);
        stamps.set(id, stamp);
        if (previous && (previous.length !== stamp.length || previous.some((text, i) => text !== stamp[i]))) changed.push({ id });
      } catch (e) {
        changed.push({ id, error: errorText(e) });
      }
    }
    return changed;
  }

  /** Forgets every stored value, rooted or not, so nothing is held for a closed DevTools */
  function dropAllRoots() {
    roots.clear();
    stamps.clear();
    for (const id of Object.keys(debugValueLookup)) delete debugValueLookup[id];
  }

  /** Deletes the entries of every root whose component is gone */
  function dropDeadRoots(isLive: (root: string) => boolean) {
    for (const root of [...roots.keys()]) if (!isLive(root)) dropRoot(root);
  }
  const MAP_ENTRY_METADATA_KEY = Symbol("au-devtools-map-entry");

  // has() throws on anything but a real Map or Set, also one from another realm; a throw is slow, so plain objects never get there
  const collectionLike = (Type: MapConstructor | SetConstructor) => (o) => {
    try {
      if (!isObject(o) || !("forEach" in o)) return false;
      Type.prototype.has.call(o, undefined);
      return typeof o.size === "number" && isFunction(o.forEach);
    } catch {
      return false;
    }
  };
  const isMapLike = collectionLike(Map);
  const isSetLike = collectionLike(Set);

  function isMapEntryLike(o) {
    return !!(o && typeof o === "object" && o[MAP_ENTRY_METADATA_KEY]);
  }

  function formatPreview(value) {
    if (value instanceof Node) return value.constructor?.name || "Node";
    if (isFunction(value)) return functionText(value);
    return previewValue(value);
  }

  function collectionToDebugInfo(collection, groupOf: GroupOf) {
    const sizeInfo = setValueOnDebugInfo({ name: "size" }, collection.size, collection, { canEdit: false });
    return { properties: [sizeInfo, ...rangeRows(collection, groupOf, 0, collection.size)] };
  }

  function rangeRows(source, groupOf: GroupOf, start: number, end: number) {
    const groups = valueGroups(start, end);
    if (groups) {
      return groups.map(([first, last]) => setValueOnDebugInfo(
        { name: groupName(first, last), groupOf, ...(typedArrayTag(source) ? { fixedSize: true } : {}) },
        null,
        source,
        { type: "group", value: "", canEdit: false, expandableValue: new ValueRange(source, groupOf, first, last + 1) }
      ));
    }
    if (groupOf === "array") {
      const items = [];
      for (let index = start; index < end; index++) {
        if (index in source && !isFunction(source[index])) items.push(setValueOnDebugInfo({ name: String(index) }, source[index], source));
      }
      return items;
    }
    const properties = [];
    let index = 0;
    source.forEach((item, key) => {
      if (index >= start && index < end) {
        properties.push(groupOf === "map" ? mapEntryToDebugInfo(source, key, item, index) : setValueOnDebugInfo({ name: `[${index}]` }, item, source, { canEdit: false, entryKey: item }));
      }
      index += 1;
    });
    return properties;
  }

  function mapEntryToDebugInfo(mapValue, entryKey, entryValue, index: number) {
    // The same object at every read, so the rows of its key and value keep their ids
    const entryObject = Object.assign(debugValueLookup[idFor(mapValue, `[${index}]`, true)]?.expandableValue ?? { [MAP_ENTRY_METADATA_KEY]: true }, { key: entryKey, value: entryValue });
    const preview = `${formatPreview(entryKey)} => ${formatPreview(entryValue)}`;
    return setValueOnDebugInfo(
      { name: `[${index}]` },
      entryObject,
      mapValue,
      {
        displayValue: preview,
        expandableValue: entryObject,
        canEdit: false,
        entryKey,
      }
    );
  }

  function convertMapEntryToDebugInfo(entryObject) {
    const properties = [];

    const keyInfo = setValueOnDebugInfo(
      { name: "key" },
      entryObject.key,
      entryObject,
      { canEdit: false }
    );
    properties.push(keyInfo);

    const valueInfo = setValueOnDebugInfo({ name: "value" }, entryObject.value, entryObject);
    properties.push(valueInfo);

    return { properties };
  }

  function expandDebugValue(value: any) {
    if (value instanceof ValueRange) {
      const size = value.groupOf === "array" ? value.source.length : value.source.size;
      return { properties: rangeRows(value.source, value.groupOf, value.start, Math.min(value.end, size)) };
    }

    if (isArray(value) || typedArrayTag(value)) {
      return { properties: rangeRows(value, "array", 0, value.length) };
    }

    if (isMapLike(value)) {
      return collectionToDebugInfo(value, "map");
    }

    if (isSetLike(value)) {
      return collectionToDebugInfo(value, "set");
    }

    if (isMapEntryLike(value)) {
      return convertMapEntryToDebugInfo(value);
    }

    const sizeKeys = SIZE_KEYS[builtinKind(value) ?? ""];
    if (sizeKeys) {
      return { properties: sizeKeys.map((key) => setValueOnDebugInfo({ name: key }, value[key], value, { canEdit: false })) };
    }

    if (builtinKind(value) === "Error") {
      const keys = ["name", "message", "stack", "cause"];
      const properties = [];
      for (const key of keys) {
        try {
          if (key !== "cause" || value.cause !== undefined) properties.push(setValueOnDebugInfo({ name: key }, value[key], value, { canEdit: false }));
        } catch {
          properties.push({ name: key, type: "error", value: "unavailable" });
        }
      }
      return { properties };
    }

    return convertObjectToDebugInfo(value);
  }

  function setValueOnDebugInfo(debugInfo: any, value: any, instance: any, overrides?: any) {
    try {
      overrides = overrides || {};
      const bindingDetails = isBindingLike(value) ? getBindingDetails(value) : null;
      debugInfo.canExpand = false;
      debugInfo.canEdit = false;
      let expandableValue;

      if (value instanceof Node) {
        debugInfo.canExpand = true;
        debugInfo.type = "node";
        debugInfo.value = value.constructor.name;
        expandableValue = value;
      } else if (isArray(value) || typedArrayTag(value)) {
        debugInfo.canExpand = true;
        debugInfo.type = "array";
        if (!isArray(value)) debugInfo.fixedSize = true;
        debugInfo.value = previewValue(value);
        expandableValue = value;
      } else if (isMapLike(value)) {
        debugInfo.canExpand = true;
        debugInfo.type = "map";
        debugInfo.value = previewValue(value);
        expandableValue = value;
      } else if (isSetLike(value)) {
        debugInfo.canExpand = true;
        debugInfo.type = "set";
        debugInfo.value = previewValue(value);
        expandableValue = value;
      } else if (isFunction(value)) {
        debugInfo.type = "function";
        debugInfo.value = functionText(value);
      } else {
        debugInfo.type = typeof value;
        debugInfo.value = notByValue(value) ? previewValue(value) : value;
      }

      if (value === null) {
        debugInfo.type = "null";
        debugInfo.value = "null";
      } else if (value === undefined) {
        debugInfo.type = "undefined";
        debugInfo.value = "undefined";
      } else if (debugInfo.type === "object" && expandableValue === undefined) {
        const kind = builtinKind(value);
        debugInfo.value = previewValue(value);
        if (kind === "Date") debugInfo.type = "date";
        if (!kind || kind === "Error" || SIZE_KEYS[kind]) {
          debugInfo.canExpand = true;
          expandableValue = value;
        }
        const note = unlistedNote(value);
        if (note) debugInfo.title = note;
      }

      if (bindingDetails) {
        debugInfo.type = debugInfo.type === 'object' ? 'binding' : debugInfo.type;
        debugInfo.expression = bindingDetails.expression;
      }

      if (
        overrides.canEdit === undefined &&
        (debugInfo.type === "string" ||
          debugInfo.type === "number" ||
          debugInfo.type === "boolean" ||
          debugInfo.type === "null" ||
          debugInfo.type === "undefined" ||
          debugInfo.type === "date")
      ) {
        debugInfo.canEdit = true;
      }

      if (overrides.type) {
        debugInfo.type = overrides.type;
      }
      if (overrides.displayValue !== undefined) {
        debugInfo.value = overrides.displayValue;
      }
      if (overrides.value !== undefined) {
        debugInfo.value = overrides.value;
      }
      if (overrides.canExpand !== undefined) {
        debugInfo.canExpand = overrides.canExpand;
      }
      if (overrides.canEdit !== undefined) {
        debugInfo.canEdit = overrides.canEdit;
      }
      if (overrides.expandableValue !== undefined) {
        expandableValue = overrides.expandableValue;
        if (expandableValue !== undefined && overrides.canExpand === undefined) {
          debugInfo.canExpand = true;
        }
      }

      const storedInstance =
        overrides.instance !== undefined ? overrides.instance : instance;

      debugInfo.debugId = debugInfo.debugId || idFor(instance, debugInfo.name, !!overrides && Object.keys(overrides).length > 0);

      debugValueLookup[debugInfo.debugId] = Object.assign(
        {
          instance: storedInstance,
          expandableValue: expandableValue,
          root: reading?.root,
          ...("entryKey" in overrides ? { entry: { key: overrides.entryKey } } : {}),
        },
        debugInfo
      );
      if (reading?.seen) reading.seen.add(debugInfo.debugId);
      else if (reading) {
        const { expanded, reads } = roots.get(reading.root)!;
        expanded.set(debugInfo.debugId, reading.pinned ? Infinity : reads);
      }

      return debugInfo;
    } catch (e) {
      return createErrorObject(e);
    }
  }


  function convertBindingToDebugInfo(binding, blackList) {
    blackList = blackList || {};
    const properties = [];
    const details = getBindingDetails(binding) || {};

    if (details.expression) {
      properties.push(
        setValueOnDebugInfo(
          { name: 'expression', canEdit: false },
          details.expression,
          binding,
          { type: 'string', canExpand: false, canEdit: false }
        )
      );
    }

    if (details && Object.hasOwn(details, 'member')) {
      properties.push(
        setValueOnDebugInfo(
          { name: 'member', canEdit: false },
          details.member,
          binding,
          { canEdit: false }
        )
      );
    }

    const keys = getDebugPropertyKeys(binding).filter((x) => !(x in blackList));
    for (const key of keys) {
      try {
        properties.push(
          setValueOnDebugInfo(
            { name: key },
            binding[key],
            binding
          )
        );
      } catch {
        properties.push({ name: key, type: 'error', value: 'unavailable' });
      }
    }

    return { properties };
  }

  function convertObjectToDebugInfo(obj: any, blackList?: Record<string, boolean>) {
    if (isBindingLike(obj)) {
      return convertBindingToDebugInfo(obj, blackList);
    }

    blackList = blackList || {};
    return {
      properties: getDebugPropertyKeys(obj)
        .filter((x) => !(x in blackList))
        .map((x) => {
          try {
            return setValueOnDebugInfo(
              { name: x },
              obj[x],
              obj
            );
          } catch {
            return { name: x, type: 'error', value: 'unavailable' };
          }
        }),
    };
  }

  function getNextDebugId() {
    return ++nextDebugId;
  }

  function createErrorObject(e) {
    return [
      {
        // bindingContext: {
        // properties: [
        // {
        name: "Debugger Error",
        value: e.message,
        type: "string",
        canEdit: false,
        // }
        // ]
        // }
      },
    ];
  }

  function getDebugPropertyKeys(obj) {
    let props = [];

    if (!isObject(obj)) return props;
    const uniqueKeys = new Set<string>();
    try { for (const key of Object.keys(obj)) uniqueKeys.add(key); } catch {}
    try { for (const key of Object.getOwnPropertyNames(obj)) uniqueKeys.add(key); } catch {}

    for (const key of uniqueKeys) {
      if (
        key &&
        !key.startsWith("_") &&
        !denyListProps.includes(key) &&
        !isFunction(obj[key])
      ) {
        props.push(key);
      }
    }

    return props;
  }

  return { readRoot, readInRoot, expandId, changedCollections, dropDeadRoots, dropAllRoots, setValueOnDebugInfo, convertObjectToDebugInfo, getDebugPropertyKeys, getNextDebugId, formatPreview };
}
