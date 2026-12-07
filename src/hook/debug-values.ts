import { builtinKind, previewValue } from '../shared/value-preview';
import { groupName, valueGroups } from '../shared/value-groups';
import { getBindingDetails, isBindingLike } from './expression';

type GroupOf = 'array' | 'map' | 'set';

/** The entries `start` to `end - 1` of a collection, registered as the expandable value of a group row */
export class ValueRange {
  constructor(readonly source: any, readonly groupOf: GroupOf, readonly start: number, readonly end: number) {}
}

interface DebugValueDeps {
  debugValueLookup: Record<number, any>;
  denyListProps: string[];
}

export function createDebugValues({ debugValueLookup, denyListProps }: DebugValueDeps) {
  let nextDebugId = 0;
  const MAP_ENTRY_METADATA_KEY =
    typeof Symbol === "function"
      ? Symbol("au-devtools-map-entry")
      : "__au_devtools_map_entry__";

  function isMapLike(o) {
    if (!o || (typeof o !== "object" && typeof o !== "function")) {
      return false;
    }
    try {
      Map.prototype.has.call(o, undefined);
      return typeof o.size === "number" && typeof o.forEach === "function";
    } catch {
      return false;
    }
  }

  function isSetLike(o) {
    if (!o || (typeof o !== "object" && typeof o !== "function")) {
      return false;
    }
    try {
      Set.prototype.has.call(o, undefined);
      return typeof o.size === "number" && typeof o.forEach === "function";
    } catch {
      return false;
    }
  }

  function isMapEntryLike(o) {
    return !!(o && typeof o === "object" && o[MAP_ENTRY_METADATA_KEY]);
  }

  function formatPreview(value) {
    if (value instanceof Node) return value.constructor?.name || "Node";
    if (typeof value === "function") return value.name ? `function ${value.name}` : "function";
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
        { name: groupName(first, last), groupOf },
        null,
        source,
        { type: "group", value: "", canEdit: false, expandableValue: new ValueRange(source, groupOf, first, last + 1) }
      ));
    }
    if (groupOf === "array") {
      const items: Record<number, unknown> = {};
      for (let index = start; index < end; index++) {
        if (index in source) items[index] = source[index];
      }
      return convertObjectToDebugInfo(items).properties;
    }
    const properties = [];
    let index = 0;
    source.forEach((item, key) => {
      if (index >= start && index < end) {
        properties.push(groupOf === "map" ? mapEntryToDebugInfo(source, key, item, index) : setValueOnDebugInfo({ name: `[${index}]` }, item, source, { canEdit: false }));
      }
      index += 1;
    });
    return properties;
  }

  function mapEntryToDebugInfo(mapValue, entryKey, entryValue, index: number) {
    const entryObject = { key: entryKey, value: entryValue };
    try {
      Object.defineProperty(entryObject, MAP_ENTRY_METADATA_KEY, {
        value: { key: entryKey },
        enumerable: false,
        configurable: false,
      });
    } catch {}
    const preview = `${formatPreview(entryKey)} => ${formatPreview(entryValue)}`;
    return setValueOnDebugInfo(
      { name: `[${index}]` },
      entryObject,
      mapValue,
      {
        displayValue: preview,
        expandableValue: entryObject,
        canEdit: false,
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

    const valueInfo = setValueOnDebugInfo(
      { name: "value" },
      entryObject.value,
      entryObject,
      { canEdit: false }
    );
    properties.push(valueInfo);

    return { properties };
  }

  function expandDebugValue(value: any) {
    if (value instanceof ValueRange) {
      const size = value.groupOf === "array" ? value.source.length : value.source.size;
      return { properties: rangeRows(value.source, value.groupOf, value.start, Math.min(value.end, size)) };
    }

    if (Array.isArray(value)) {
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
      } else if (Array.isArray(value)) {
        debugInfo.canExpand = true;
        debugInfo.type = "array";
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
      } else {
        debugInfo.type = typeof value;
        debugInfo.value = value;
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
        if (!kind || kind === "Error") {
          debugInfo.canExpand = true;
          expandableValue = value;
        }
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
          debugInfo.type === "undefined")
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

      debugInfo.debugId = debugInfo.debugId || getNextDebugId();

      debugValueLookup[debugInfo.debugId] = Object.assign(
        {
          instance: storedInstance,
          expandableValue: expandableValue,
        },
        debugInfo
      );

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

    if (details && Object.prototype.hasOwnProperty.call(details, 'member')) {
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

    if (!obj || (typeof obj !== 'object' && typeof obj !== 'function')) return props;
    let keys = [];
    try { keys = keys.concat(Object.keys(obj)); } catch {}
    try { keys = keys.concat(Object.getOwnPropertyNames(obj)); } catch {}
    const uniqueKeys = keys.filter((value, i, arr) => arr.indexOf(value) === i);

    for (const key of uniqueKeys) {
      const isDenyListed = denyListProps.some((x) => x === key);
      if (
        key &&
        !key.startsWith("_") &&
        !isDenyListed &&
        typeof obj[key] !== "function"
      ) {
        props.push(key);
      }
    }

    return props;
  }

  return { expandDebugValue, setValueOnDebugInfo, convertObjectToDebugInfo, getNextDebugId, formatPreview };
}
