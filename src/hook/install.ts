// Page-side devtools hook. This entire module is injected into the inspected
// page (world: MAIN) as a self-contained IIFE bundle; it must not reference
// anything outside the page environment.
import { listen } from './listen';
import { resolverMap, listRegistrations, getByName, protoOf, resolverInstance, findResolver, registeredInstance, existingInstance } from './di';
import { createPlugins } from './plugins';
import { i18nPlugin } from './plugins/i18n';
import { dialogPlugin } from './plugins/dialog';
import { validationPlugin } from './plugins/validation';
import { componentName, v1ComponentType, v1InjectKeys, v1Resolvers, v1ResolverKey, v1Roots } from './v1';
import { getAppRecords, getApps } from './apps';
import { adaptV1Tree, buildTree, buildV1Tree, collectTree, createTreeObserver, walkControllers } from './tree';
import { createTimeline, timelineClock } from './timeline';
import { createErrorLog } from './errors';
import { bindingAst, bindingTarget, buildDataFlow, classifyBinding, memberSource, modeName, parentBinding, templateBindingIds, type DataFlowDeps } from './reactivity';
import { createPerformanceTrack } from './performance-track';
import { RECORD_ON_START_KEY, type ContentToPageMessage, type ExpandedValue, type HookBatchMessage, type MessagingGroup, type RecordOnStart, type RouteSourceTarget } from '../shared/types';
import { trapFirstController } from './startup';
import { createStream } from './stream';
import { createWatcher } from './watch';
import { createPropertyPaths } from './property-path';
import { createOverlay } from './overlay';
import { definitionInfo } from './definition';
import { lifecycleHookSource, V1_LIFECYCLE_HOOKS, V2_LIFECYCLE_HOOKS } from './lifecycle';
import * as router from './router';
import { createServices } from './services';
import { createStoreInspector, timelineBufferSize } from './store';
import { createPageLog } from './page-console';
import { createConsoleRefs, isCspBlock } from './console-refs';
import { createPropertyWatch } from './property-watch';
import { createBindingOwners } from './binding-owners';
import { createUpdateHighlighter } from './updates';
import { createProfiler } from './profiler';
import { createMemory } from './memory';
import { createLeakCheck } from './leaks';
import { createPendingActivations } from './pending';
import * as messaging from './messaging';
import { createMessageLog } from './message-log';
import { callerStack, createOriginCapture } from './origins';
import { warningText, wrapConsoleWarn } from './warnings';
import { hasDevtoolsOptedOut } from '../shared/devtools-optout';
import { slotInfo, slotNode } from './slots';
import { builtinKind, previewValue, toJson } from '../shared/value-preview';
import { sanitizeForTransport } from './sanitize';
import { groupName, valueGroups } from '../shared/value-groups';

type GroupOf = 'array' | 'map' | 'set';

/** The entries `start` to `end - 1` of a collection, registered as the expandable value of a group row */
class ValueRange {
  constructor(readonly source: any, readonly groupOf: GroupOf, readonly start: number, readonly end: number) {}
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function install(debugValueLookup: Record<number, any>, pre?: any) {
  const denyListProps = [
    "$controller",
    "$observers",
    "$element",
    "$bindingContext",
  ];
  let nextDebugId = 0;
  if (!debugValueLookup) {
    debugValueLookup = {};
  }

  // Per-instance component identity. Definition keys are shared by every
  // instance of a component, so lookups keyed by them always resolve to the
  // first matching instance; instance ids disambiguate repeated components.
  let nextInstanceId = 0;
  const controllerToInstanceId = new WeakMap();
  const instanceRegistry = new Map();
  // Aurelia 2 clears controller.parent on unbind; Select parent needs it after the component is gone
  const knownParents = new WeakMap();

  function getInstanceId(controller) {
    let id = controllerToInstanceId.get(controller);
    if (!id) {
      for (let c = controller; c && c.parent && !knownParents.has(c); c = c.parent) knownParents.set(c, c.parent);
      id = `aui-${++nextInstanceId}`;
      controllerToInstanceId.set(controller, id);
      instanceRegistry.set(
        id,
        typeof WeakRef === 'function' ? new WeakRef(controller) : { deref: () => controller }
      );
    }
    return id;
  }

  function getControllerHost(controller) {
    if (!controller) return null;
    return controller.host || controller.element || (controller.view && controller.view.firstChild) || null;
  }

  // A v1 app root has no `au` on its host; its controller is `host.aurelia.root`
  const v1Refs = (element) => element.au ?? (element.aurelia?.root?.behavior ? { controller: element.aurelia.root } : undefined);
  const dataFlowDeps: DataFlowDeps = { unparse: (ast) => unparseExpression(ast), idOf: getInstanceId, refs: v1Refs };

  function getStoredController(instanceId) {
    const ref = instanceId ? instanceRegistry.get(instanceId) : null;
    if (!ref) return null;
    const controller = typeof ref.deref === 'function' ? ref.deref() : ref;
    if (!controller) instanceRegistry.delete(instanceId);
    return controller || null;
  }

  function getControllerByInstanceId(instanceId) {
    const controller = getStoredController(instanceId);
    if (!controller) return null;
    if ('isActive' in controller) {
      return controller.isActive ? controller : null;
    }
    const host = getControllerHost(controller);
    if (host && host.isConnected === false) {
      return null;
    }
    return controller;
  }

  const MAP_ENTRY_METADATA_KEY =
    typeof Symbol === "function"
      ? Symbol("au-devtools-map-entry")
      : "__au_devtools_map_entry__";
  const activePropertyWatchers = new Map();

  const v2Roots = () =>
    getAppRecords(window, pre)
      .filter((record) => record.version === 2)
      .map((record) => record.aurelia?.root?.controller)
      .filter(Boolean);
  const timers = {
    setTimeout: (fn: () => void, ms: number) => window.setTimeout(fn, ms),
    clearTimeout: (handle: number) => window.clearTimeout(handle),
  };
  const stream = createStream({ post: (batch) => window.postMessage(batch, '*'), now: Date.now, ...timers });
  const track = createPerformanceTrack({ perf: performance });
  const errors = createErrorLog({
    now: timelineClock,
    emit: (entry) => {
      stream.emit('error', entry);
      timeline.recordError(entry);
    },
  });
  errors.listen(window);
  const isV1Page = () => {
    const records = getAppRecords(window, pre);
    return records.length > 0 && !records.some((record) => record.version === 2);
  };
  const profiler = createProfiler({
    now: () => performance.now(),
    timeOrigin: performance.timeOrigin,
    setTimeout: timers.setTimeout,
    roots: v2Roots,
    v1Roots: () => v1Roots(getAppRecords(window, pre)),
    page: window,
    ownerOf: (node) => {
      const found = overlay.nearest(node);
      return found ? { componentId: found.id, componentName: componentName(found.controller) } : null;
    },
    isV1: isV1Page,
    getInstanceId,
    componentOf: (binding) => updates.ownerComponent(binding),
    onChange: (on) => {
      updates.profile(on ? profiler : null);
      if (on) timeline.onTreeChanged();
    },
  });
  const pending = createPendingActivations({
    getInstanceId,
    walkControllers,
    emit: stream.emit,
    now: Date.now,
    setInterval: (fn, ms) => window.setInterval(fn, ms),
    clearInterval: (handle) => window.clearInterval(handle),
  });
  const timeline = createTimeline({
    profiler,
    pending,
    getAppRecords: () => getAppRecords(window, pre),
    walkControllers,
    getInstanceId,
    sanitize: (value) => sanitizeForTransport(value),
    unparse: (ast) => unparseExpression(ast),
    emit: stream.emit,
    protoOf,
    getByName,
    now: timelineClock,
    setTimeout: timers.setTimeout,
    track,
    pageLoad: () => pre?.pageLoad,
    onError: (error, controller) => void errors.record(error, 'lifecycle', { componentId: getInstanceId(controller), componentName: componentName(controller) }),
  });
  timeline.onTreeChanged();
  const restoreWarn = wrapConsoleWarn(console, (args) => {
    if (!timeline.recordsWarnings) return;
    if (hasDevtoolsOptedOut(window)) return restoreWarn();
    timeline.recordWarning(warningText(args, previewValue), callerStack);
  });
  const updates = createUpdateHighlighter({
    owners: createBindingOwners({ walk: walkControllers }),
    getRoots: v2Roots,
    getV1Roots: () => v1Roots(getAppRecords(window, pre)),
    getInstanceId,
    emit: stream.emit,
    raf: (fn) => window.requestAnimationFrame(fn),
    cancelRaf: (handle) => window.cancelAnimationFrame(handle),
    now: () => performance.now(),
    stamp: timelineClock,
    unparse: (ast) => unparseExpression(ast),
    isLive: (id) => !!getControllerByInstanceId(id),
    isV1: isV1Page,
    ...timers,
  });
  const treeObserver = createTreeObserver({
    getRoots: v2Roots,
    getV1Roots: () => {
      if (!isV1Page()) return null;
      const records = getAppRecords(window, pre).filter((record) => record.aurelia?.root && record.host);
      return { roots: records.map((record) => record.aurelia.root), hosts: records.map((record) => record.host!) };
    },
    getId: getInstanceId,
    emit: (kind, payload) => {
      payload?.removed?.forEach((id) => propertyWatch.dropComponent(id));
      updates.drop(payload?.removed ?? []);
      stream.emit(kind, payload);
      timeline.onTreeChanged();
      updates.onTreeChanged();
    },
    ...timers,
  });
  const watcher = createWatcher({ getController: getControllerByInstanceId, emit: stream.emit, sanitize: (value) => sanitizeForTransport(value) });
  const propertyPaths = createPropertyPaths({ getController: getControllerByInstanceId, setPropertyById: watcher.setPropertyById });
  const pageLog = createPageLog();
  const propertyWatch = createPropertyWatch({ getController: getControllerByInstanceId, isSelfWrite: watcher.isSelfWrite, pageLog });
  const overlay = createOverlay({ getController: getControllerByInstanceId, getStoredController, parentOf: (c) => c.parent ?? knownParents.get(c) ?? null, getInstanceId, emit: stream.emit });
  const services = createServices({
    getAppRecords: () => getAppRecords(window, pre),
    walkControllers,
    getInstanceId,
    getControllerByInstanceId,
    toProperties: (value) => convertObjectToDebugInfo(value).properties,
    di: { listRegistrations, resolverInstance },
  });
  const origins = createOriginCapture({});
  const stores = createStoreInspector({
    getAppRecords: () => getAppRecords(window, pre),
    getByName,
    emit: stream.emit,
    bufferSize: timelineBufferSize(timeline),
    sanitize: (value) => sanitizeForTransport(value),
    pre,
    track,
    origins,
  });
  const messageLog = createMessageLog({
    getAppRecords: () => getAppRecords(window, pre),
    getByName,
    protoOf,
    sanitize: (value) => sanitizeForTransport(value),
    now: timelineClock,
    tapPublish: (listener) => timeline.tapPublish(listener),
    subscriptions: pre?.subscriptions,
    origins,
  });
  const messagingDeps: messaging.MessagingDeps = {
    log: messageLog,
    getByName,
    unparse: (ast) => unparseExpression(ast),
    owners: createBindingOwners({ walk: walkControllers }),
    getInstanceId,
    origins,
  };
  const appRecords = () => getAppRecords(window, pre);
  const consoleRefs = createConsoleRefs({
    win: window,
    getController: getControllerByInstanceId,
    pageLog,
    nearest: overlay.nearest,
    findController: findControllerByKey,
    getInstanceId,
    findByViewModel: (viewModel) => {
      for (const id of instanceRegistry.keys()) {
        const controller = getControllerByInstanceId(id);
        if (controller && controller.viewModel === viewModel) return controller;
      }
      return null;
    },
    // Sent at once, outside the stream: the Console is the visible surface, so streaming is usually off
    postInspect: (componentId) => {
      const batch: HookBatchMessage = { source: 'aurelia-devtools-hook', v: 1, events: [{ kind: 'inspect-request', seq: 0, t: Date.now(), payload: { componentId } }], dropped: 0 };
      window.postMessage(batch, '*');
    },
    resolveRoot: (target) => {
      switch (target?.kind) {
        case 'component':
        case 'context': {
          const controller = getControllerByInstanceId(target.componentId);
          if (!controller) return { error: 'detached' };
          return { root: target.kind === 'component' ? controller.viewModel : overrideContextOf(controller) };
        }
        case 'service':
          return services.serviceRoot(target.containerId, target.name);
        case 'store':
          return stores.storeRoot(target.name, target.index);
        case 'listener': {
          const list = messaging.messagingList(appRecords(), messagingDeps, target.appIndex, target.group, target.name);
          return 'error' in list ? list : { root: list.root.map(messageLog.callbackOf) };
        }
        case 'message':
          return messageLog.payload(target.seq);
        default:
          return { error: 'not-found' };
      }
    },
  });
  const tapRouters = () => router.installRouterTaps(getAppRecords(window, pre), stream.emit, (error) => void errors.record(error, 'navigation'));
  tapRouters();
  listen(document, 'au-started', tapRouters, true);
  listen(document, 'aurelia-composed', tapRouters, true);
  // Without the pre-hook, subscribe sites and subscribeOnce callbacks are only known for subscriptions made after this patch
  messageLog.ensurePatched();
  listen(document, 'au-started', () => messageLog.ensurePatched(), true);
  let pageLoadSent = false;
  const sendPageLoad = () => {
    const load = pre?.pageLoad;
    if (pageLoadSent || !load || !stream.isStreaming()) return;
    pageLoadSent = true;
    stream.emit('navigation', router.pageLoadNavigation(load), load.t);
  };
  for (const type of ['au-started', 'aurelia-composed']) {
    listen(document, type, sendPageLoad, true);
    listen(document, type, treeObserver.refresh, true);
  }
  const applyPerformanceTrack = () => {
    timeline.onTreeChanged();
    if (track.on) stores.attachAll();
  };
  listen(document, 'au-started', applyPerformanceTrack, true);
  listen(document, 'aurelia-composed', applyPerformanceTrack, true);
  listen(document, 'au-started', () => updates.onTreeChanged(), true);
  const armed: RecordOnStart | undefined = (window as any)[RECORD_ON_START_KEY];
  if (armed) {
    delete (window as any)[RECORD_ON_START_KEY];
    if (armed.layers) {
      timeline.configure({ recording: true, layers: armed.layers, bufferSize: armed.bufferSize });
      messageLog.configure({ recording: true });
    }
    if (armed.profile) profiler.start();
    const untrap = trapFirstController(window, (controller) => {
      timeline.onController(controller);
      profiler.adopt(controller);
    });
    for (const type of ['au-started', 'aurelia-composed']) {
      listen(document, type, () => {
        untrap();
        stores.attachAll();
      }, true);
    }
    // Aurelia 1 has no first-controller trap: its components are recorded from the composed root on
    listen(document, 'aurelia-composed', () => getAppRecords(window, pre).forEach((record) => record.version === 1 && profiler.adopt(record.aurelia?.root)), true);
  }
  listen(window, 'message', (event: MessageEvent) => {
    const data = event.data as Partial<ContentToPageMessage> | null;
    if (event.source !== window || data?.source !== 'aurelia-devtools-content' || data.type !== 'devtools-closed') return;
    stream.setStreaming(false);
    pending.setOn(false);
    treeObserver.setActive(false);
    timeline.configurePerformanceTrack({ enabled: false });
    updates.onDevtoolsClosed();
    origins.set(false);
    profiler.drop();
    leakCheck.cancel();
  });
  const configurePerformanceTrack = (cfg?: { enabled?: boolean }) => {
    const result = timeline.configurePerformanceTrack(cfg);
    if (track.on) stores.attachAll();
    return result;
  };

  const plugins = createPlugins({
    target: window,
    emit: (ids) => stream.emit('plugins-changed', { ids }),
    now: () => performance.now(),
    sanitize: (value) => sanitizeForTransport(value),
    context: (componentId) => {
      const controller = getControllerByInstanceId(componentId);
      if (!controller?.viewModel) return null;
      return { componentId, name: componentName(controller), viewModel: controller.viewModel, host: getControllerHost(controller), version: controller.definition ? 2 : 1 };
    },
    builtIns: () => {
      const containers = getAppRecords(window, pre).filter((record) => record.version === 2).map((record) => record.aurelia?.container).filter(Boolean);
      const instance = (name: string) => containers.map((container) => registeredInstance(container, name)).find(Boolean);
      return [
        i18nPlugin(instance('I18N')),
        dialogPlugin(instance('IDialogService'), containers.some((container) => findResolver(container, 'IDialogService'))),
        containers.some((container) => findResolver(container, 'IValidator')) ? validationPlugin() : null,
      ].filter((plugin) => plugin !== null);
    },
  });

  const memory = createMemory({
    records: () => getAppRecords(window, pre),
    win: window,
    preHookTypes: pre?.__au_devtools_prehook__ ? ['au-started', 'au-stopped', 'aurelia-composed', 'DOMContentLoaded'] : undefined,
  });
  const leakCheck = createLeakCheck({
    records: () => getAppRecords(window, pre),
    win: window,
    getInstanceId,
    counts: memory.getMemoryCounts,
    now: Date.now,
    pageLog,
  });

  const routerDeps: router.SnapshotDeps = {
    controllers: () => collectTree(v2Roots(), getInstanceId).controllers,
    getInstanceId,
    sanitize: (value) => sanitizeForTransport(value),
  };
  const hooks = {
    getApps: () => getApps(window, pre),
    setStreaming: (on: boolean) => {
      stream.setStreaming(!!on);
      pending.setOn(!!on);
      if (on) timeline.onTreeChanged();
      treeObserver.setActive(!!on);
      sendPageLoad();
    },
    watchComponent: (componentId: string) => watcher.watchComponent(componentId),
    unwatchComponent: (componentId: string) => watcher.unwatchComponent(componentId),
    setPropertyById: (componentId: string, name: string, value: unknown) => watcher.setPropertyById(componentId, name, value),
    ...propertyPaths,
    setPropertyWatch: propertyWatch.setPropertyWatch,
    highlight: overlay.highlight,
    startPicker: overlay.startPicker,
    stopPicker: overlay.stopPicker,
    getPickedComponentId: overlay.getPickedComponentId,
    getComponentHost: overlay.getComponentHost,
    getConnectedAncestor: overlay.getConnectedAncestor,
    scrollComponentIntoView: overlay.scrollIntoView,
    getComponentType: overlay.getComponentType,
    currentElement: undefined,
    currentAttributes: [],
    getPlugins: plugins.list,
    getPluginPanels: plugins.panels,
    getPluginSections: plugins.sections,
    runPluginAction: plugins.runAction,
    emitDevtoolsEvent: (eventName, payload) => emitDevtoolsEvent(eventName, payload),
    getOverrideContextForNode: (node) => resolveOverrideContextFromNode(node),
    configureTimeline: timeline.configure,
    getTimeline: timeline.get,
    clearTimeline: timeline.clear,
    getTimelineTarget: timeline.target,
    configurePerformanceTrack,
    enableUpdateHighlight: (on: boolean) => {
      try {
        return updates.enable(!!on);
      } catch (error) {
        return { error: errorMessage(error) };
      }
    },
    getUpdateCounts: updates.counts,
    clearUpdateCounts: updates.clear,
    getUpdateFlashes: updates.flashes,
    getRecentUpdates: updates.recent,
    setOriginCapture: origins.set,
    getPendingActivation: (componentId: string) => {
      if (isV1Page()) return { error: 'unsupported' };
      const controller = getControllerByInstanceId(componentId);
      return controller ? pending.get(controller) : { error: 'gone' };
    },
    startProfiling: profiler.start,
    stopProfiling: profiler.stop,
    getProfilingStatus: profiler.status,
    getMemoryCounts: memory.getMemoryCounts,
    measurePageMemory: memory.measurePageMemory,
    startLeakCheck: leakCheck.start,
    nextLeakCheck: leakCheck.next,
    finishLeakCheck: leakCheck.finish,
    collectLeakGarbage: leakCheck.collectGarbage,
    cancelLeakCheck: leakCheck.cancel,
    getLeakCheckStatus: leakCheck.status,
    getLeakSource: leakCheck.source,
    logLeak: leakCheck.log,
    getErrors: errors.list,
    getErrorCounts: errors.counts,
    clearErrors: errors.clear,
    getRouterSnapshot: () => router.getRouterSnapshot(getAppRecords(window, pre), routerDeps),
    getRouteSource: (routeId: string, target?: RouteSourceTarget) => {
      try {
        return router.getRouteSource(getAppRecords(window, pre), routerDeps, routeId, target);
      } catch (error) {
        return { error: errorMessage(error) };
      }
    },
    routerLoad: (path: unknown) => router.routerLoad(getAppRecords(window, pre), path),
    testRoute: (path: unknown) => router.testRoute(getAppRecords(window, pre), path),
    listContainers: services.listContainers,
    listRegistrations: services.listRegistrations,
    getServiceState: services.getServiceState,
    getServiceSource: services.getServiceSource,
    setServiceProperty: services.setServiceProperty,
    findContainerId: services.findContainerId,
    getStoreSnapshot: stores.getStoreSnapshot,
    getStoreState: stores.getStoreState,
    storeJumpTo: stores.storeJumpTo,
    storeReset: stores.storeReset,
    storeDispatch: stores.storeDispatch,
    storeImport: stores.storeImport,
    storeEditState: stores.storeEditState,
    configureStoreLog: stores.configureStoreLog,
    selectConsoleReference: (componentId: string) => consoleRefs.select(componentId),
    getConsoleReferences: () => consoleRefs.slots(),
    logToConsole: (target, path, label) => consoleRefs.log(target, path, label),
    logExpression: (componentKey: string, expression: string) => consoleRefs.logExpression(componentKey, expression),
    getMessagingSnapshot: () => {
      messageLog.ensurePatched();
      return messaging.readMessagingSnapshot(appRecords(), messagingDeps);
    },
    configureMessageLog: (config) => messageLog.configure(config),
    getMessageLog: (sinceSeq) => messageLog.get(sinceSeq),
    clearMessageLog: () => messageLog.clear(),
    getMessageJson: (seq) => messageLog.json(seq),
    getMessagingListeners: (appIndex: number, group: MessagingGroup, name: string) => messaging.readMessagingListeners(appRecords(), messagingDeps, appIndex, group, name),
    dispatchSignal: (appIndex: number, name: string) => messaging.dispatchSignal(appRecords(), messagingDeps, appIndex, name),
    publishMessage: (appIndex: number, channel: string, json: string) => messaging.publishMessage(appRecords(), messagingDeps, appIndex, channel, json),
    getMessagingSource: (appIndex: number, group: MessagingGroup, name: string, index: number) => messaging.messagingSource(appRecords(), messagingDeps, appIndex, group, name, index),
    getAllInfo: (root) => {
      root = root ?? document.body;
      return [
        hooks.getCustomElementInfo(root, false),
        ...Array.from(root.children).flatMap((y) => hooks.getAllInfo(y)),
      ].filter((x) => x);
    },
    getComponentTree: () => {
      try {
        const elementToNode = new Map();
        const roots = [];
        const elements = Array.from(document.querySelectorAll('*'));

        for (const element of elements) {
          const info = hooks.getCustomElementInfo(element, false);
          if (!info) continue;

          const hasElement = !!(info.customElementInfo && info.customElementInfo.name);
          const hasAttributes = !!(info.customAttributesInfo && info.customAttributesInfo.length);

          if (!hasElement && !hasAttributes) continue;

          const domPath = getDomPath(element);
          const nodeId = createNodeId(info, domPath);

          elementToNode.set(element, {
            id: nodeId,
            domPath,
            tagName: element.tagName ? element.tagName.toLowerCase() : null,
            customElementInfo: info.customElementInfo,
            customAttributesInfo: info.customAttributesInfo || [],
            children: [],
          });
        }

        for (const element of elements) {
          const node = elementToNode.get(element);
          if (!node) continue;

          let parent = element.parentElement;
          while (parent && !elementToNode.has(parent)) {
            parent = parent.parentElement;
          }

          if (parent && elementToNode.has(parent)) {
            elementToNode.get(parent).children.push(node);
          } else {
            roots.push(node);
          }
        }

        return roots;
      } catch {
        return [];
      }
    },
    getComponentTreeV2: () => {
      try {
        const records = getAppRecords(window, pre);
        if (!records.some((record) => record.version === 2) && records.length) {
          const roots = records.map((record) => record.aurelia?.root);
          records.forEach((record, i) => record.host && roots[i]?.behavior && overlay.v1Id(record.host, roots[i]));
          return buildV1Tree(roots, getInstanceId) ?? adaptV1Tree(hooks.getComponentTree(), (node) => getInstanceId(node));
        }
        return buildTree(v2Roots(), getInstanceId, pending.annotate);
      } catch (e) {
        return { error: errorMessage(e) };
      }
    },
    getCustomElementInfo: (element, traverse = true) => {
      let customElement;
      let customAttributes = [];

      try {
        while (!customElement && element) {

          // Try Aurelia v2 first
          const auV2 = element["$au"];
          if (auV2) {
            customElement = auV2["au:resource:custom-element"];

            // Look for custom attributes with various patterns
            const customAttributeKeys = Object.getOwnPropertyNames(auV2).filter(
              (key) => {
                // Standard custom attribute patterns
                if (key.includes("custom-attribute") || key.includes("au:resource:custom-attribute")) {
                  return true;
                }
                // Any au:resource that isn't a custom element
                if (key.startsWith("au:resource:") && key !== "au:resource:custom-element") {
                  return true;
                }
                // Check for specific attribute patterns like 'aut-sort'
                if (key.match(/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/)) {
                  const controller = auV2[key];
                  // Verify it looks like a controller with definition/viewModel
                  if (controller && typeof controller === 'object' &&
                      (controller.definition || controller.viewModel || controller.behavior)) {
                    return true;
                  }
                }
                return false;
              }
            );

            customAttributes = customAttributeKeys.map((x) => auV2[x]).filter(attr =>
              attr != null && attr !== customElement && attr.vmKind !== 'customElement');
          }
          // Try Aurelia v1
          else {
            const auV1 = v1Refs(element);
            if (auV1) {
              if (auV1.controller) {
                customElement = auV1.controller;
                overlay.v1Id(element);
              }
              // Get v1 custom attributes
              const tagName = element.tagName ? element.tagName.toLowerCase() : null;
              Object.keys(auV1).forEach(key => {
                const controller = auV1[key];
                // Check for custom attribute controllers (they have behavior and viewModel)
                if (key !== 'controller' && key !== tagName && controller) {
                  // Look for behavior with attributeName or properties
                  if (controller.behavior && (controller.behavior.attributeName || controller.behavior.properties)) {
                    customAttributes.push(controller);
                  }
                  // Also check for viewModels without behavior (edge case)
                  else if (controller.viewModel && typeof controller.viewModel === 'object') {
                    customAttributes.push(controller);
                  }
                }
              });
            }
          }

          if (!traverse || element === document.body) break;
          element = element.parentElement;
        }
      } catch {
        // Silent error handling
      }

      if (!customElement && !customAttributes.length) return;

      hooks.currentElement = customElement;
      hooks.currentAttributes = customAttributes;

      const customElementInfo = customElement ? extractControllerInfo(customElement) : null;
      const customAttributesInfo = customAttributes.length > 0 ?
        customAttributes.map(extractControllerInfo).filter((x) => x) : [];
      return {
        customElementInfo,
        customAttributesInfo,
      };
    },

    copyValueForId(id) {
      const entry = debugValueLookup[id];
      if (!entry) return null;
      try {
        return toJson(entry.expandableValue ?? entry.value);
      } catch {
        return null;
      }
    },

    getExpandedDebugValueForId(id) {
      const value = debugValueLookup[id]?.expandableValue;
      const expanded: ExpandedValue | null = expandDebugValue(value);
      if (expanded && value && typeof value === 'object' && !(value instanceof Node) && !(value instanceof ValueRange)) expanded.preview = previewValue(value);
      return expanded;
    },

    evaluateInComponentContext(componentKey, expression) {
      try {
        // Find the component by instance id or definition key
        let viewModel = null;

        const controller = findControllerByKey(componentKey);
        if (controller) {
          viewModel = controller.viewModel || controller.instance || controller.bindingContext || null;
        }

        if (!viewModel) {
          return { success: false, error: 'Component not found: ' + componentKey };
        }

        // Create a function that executes in the viewmodel context
        const evalFn = new Function('return (' + expression + ')');
        const result = evalFn.call(viewModel);

        // Serialize the result
        let serializedValue;
        let resultType: string = typeof result;

        if (result === null) {
          serializedValue = null;
          resultType = 'null';
        } else if (result === undefined) {
          serializedValue = undefined;
          resultType = 'undefined';
        } else if (typeof result === 'function') {
          serializedValue = '[Function: ' + (result.name || 'anonymous') + ']';
          resultType = 'function';
        } else if (typeof result === 'object') {
          try {
            // Check for circular references and complex objects
            const seen = new WeakSet();
            serializedValue = JSON.parse(JSON.stringify(result, (key, value) => {
              if (typeof value === 'object' && value !== null) {
                if (seen.has(value)) {
                  return '[Circular]';
                }
                seen.add(value);
              }
              if (typeof value === 'function') {
                return '[Function]';
              }
              if (value instanceof Element) {
                return '[Element: ' + value.tagName + ']';
              }
              return value;
            }));
            resultType = Array.isArray(result) ? 'array' : 'object';
          } catch {
            serializedValue = String(result);
            resultType = 'object (non-serializable)';
          }
        } else {
          serializedValue = result;
        }

        return {
          success: true,
          value: serializedValue,
          type: resultType,
        };
      } catch (e) {
        return {
          success: false,
          error: isCspBlock(e) ? 'csp' : errorMessage(e),
        };
      }
    },

    getNodeBindingInfo(node) {
      if (!node) return null;

      try {
        const result = {
          nodeType: node.nodeType,
          nodeName: node.nodeName,
          bindings: [],
          interpolations: [],
          nearestComponent: null,
          overrideContext: null,
        };

        // Find nearest Aurelia controller by walking up the DOM
        let element = node.nodeType === 3 ? node.parentElement : node;
        let controller = null;
        let view = null;

        while (element && !controller) {
          // Check Aurelia v2
          const auV2 = element['$au'];
          if (auV2) {
            const ce = auV2['au:resource:custom-element'];
            if (ce) {
              controller = ce;
              view = ce.view || ce.viewModel?.view || ce.viewModel?.$view;
              result.nearestComponent = {
                name: ce.definition?.name || element.tagName?.toLowerCase(),
                type: 'custom-element',
                version: 2,
              };
              break;
            }
          }

          // Check Aurelia v1
          const auV1 = v1Refs(element);
          if (auV1 && auV1.controller) {
            controller = auV1.controller;
            view = controller.view;
            result.nearestComponent = {
              name: controller.behavior?.elementName || controller.behavior?.attributeName || element.tagName?.toLowerCase(),
              type: 'custom-element',
              version: 1,
            };
            break;
          }

          element = element.parentElement;
        }

        if (!view || !view.bindings) return result;

        // Find bindings that target this node
        let firstScopeContext = null;
        for (const binding of view.bindings) {
          if (!binding) continue;

          const bindingTarget = binding.target || binding.targetNode;
          const isTargetMatch = bindingTarget === node ||
            (node.nodeType === 3 && bindingTarget === node.parentElement) ||
            (bindingTarget && bindingTarget.contains && bindingTarget.contains(node)) ||
            // handle text nodes under the selected element
            (node.nodeType === 1 && bindingTarget && bindingTarget.nodeType === 3 && bindingTarget.parentElement === node);

          if (!isTargetMatch) continue;

          // Capture the scope/overrideContext associated with this binding (repeat item)
          if (!firstScopeContext) {
            const scope = binding.scope || binding._scope || binding.$scope || binding.sourceScope || binding.$context || null;
            if (scope && scope.overrideContext) {
              firstScopeContext = scope.overrideContext;
            }
          }

          const ast = binding.ast || binding.sourceExpression || binding.expression;
          if (!ast) continue;

          const kind = ast.$kind || ast.kind || ast.type || (ast.constructor && ast.constructor.name);
          const expr = unparseExpression(ast);

          if (kind === 'Interpolation') {
            result.interpolations.push({
              expression: expr,
              targetProperty: binding.targetProperty || 'textContent',
            });
          } else {
            result.bindings.push({
              expression: expr,
              targetProperty: binding.targetProperty || binding.targetEvent || 'value',
              mode: modeName(binding.mode, detectControllerVersion(controller) === 1 ? 1 : 2) ?? 'toView',
            });
          }
        }

        if (firstScopeContext) {
          result.overrideContext = convertObjectToDebugInfo(
            firstScopeContext,
            { bindingContext: true, parentOverrideContext: true, $this: true }
          );
        }

        return result;
      } catch (e) {
        return { error: errorMessage(e) };
      }
    },

    findElementByComponentInfo(componentInfo) {
      // Exact instance match via the registry when an instance id is present
      const instanceId =
        componentInfo &&
        (componentInfo.instanceId ||
          (componentInfo.customElementInfo && componentInfo.customElementInfo.instanceId) ||
          (componentInfo.customAttributesInfo &&
            componentInfo.customAttributesInfo[0] &&
            componentInfo.customAttributesInfo[0].instanceId));
      if (instanceId) {
        const controller = getControllerByInstanceId(instanceId);
        const host = getControllerHost(controller);
        if (host && host.nodeType === 1) {
          return host;
        }
      }

      // Fallback: first DOM element whose definition matches the component info
      const allElements = document.querySelectorAll("*");

      for (const element of allElements) {
        // Try Aurelia v2 first
        const auV2 = element["$au"];
        if (auV2) {
          const customElement = auV2["au:resource:custom-element"];
          if (customElement) {
            // Check if this element matches the component info
            if (
              componentInfo.customElementInfo &&
              customElement.definition.name ===
                componentInfo.customElementInfo.name &&
              customElement.definition.key ===
                componentInfo.customElementInfo.key
            ) {
              return element;
            }
          }

          // Check custom attributes
          if (componentInfo.customAttributesInfo) {
            const customAttributeKeys = Object.getOwnPropertyNames(auV2).filter(
              (y) => y.includes("custom-attribute")
            );
            const customAttributes = customAttributeKeys.map((x) => auV2[x]);

            for (const attr of customAttributes) {
              if (
                componentInfo.customAttributesInfo.some(
                  (attrInfo) =>
                    attr.definition.name === attrInfo.name &&
                    attr.definition.key === attrInfo.key
                )
              ) {
                return element;
              }
            }
          }
        }
        // Try Aurelia v1
        else {
          const auV1 = v1Refs(element);
          if (auV1) {
            // Check custom element
            if (auV1.controller && componentInfo.customElementInfo) {
              const controller = auV1.controller;
              if (controller.behavior &&
                  ((controller.behavior.elementName === componentInfo.customElementInfo.name) ||
                   (controller.behavior.attributeName === componentInfo.customElementInfo.name))) {
                return element;
              }
            }

            // Check custom attributes
            if (componentInfo.customAttributesInfo) {
              const tagName = element.tagName ? element.tagName.toLowerCase() : null;
              for (const key in auV1) {
                if (key !== 'controller' && key !== tagName && auV1[key] && auV1[key].behavior) {
                  const attrController = auV1[key];
                  if (componentInfo.customAttributesInfo.some(
                    (attrInfo) => {
                      return (attrController.behavior.attributeName === attrInfo.name) ||
                             (attrController.behavior.elementName === attrInfo.name);
                    }
                  )) {
                    return element;
                  }
                }
              }
            }
          }
        }
      }

      return null;
    },

    getLifecycleHooks: (componentKey) => {
      const controller = findControllerByKey(componentKey);
      return extractLifecycleHooks(controller);
    },
    getLifecycleHookSource: (componentKey: string, hook: string) => lifecycleHookSource(findControllerByKey(componentKey), String(hook)),

    getComputedProperties: (componentKey) => {
      const controller = findControllerByKey(componentKey);
      return extractComputedProperties(controller);
    },

    getDependencies: (componentKey) => {
      const controller = findControllerByKey(componentKey);
      return extractDependencies(controller);
    },

    getEnhancedDISnapshot: (componentKey) => {
      const controller = findControllerByKey(componentKey);
      return extractEnhancedDISnapshot(controller);
    },

    getRouteInfo: (componentKey) => {
      const controller = findControllerByKey(componentKey);
      return extractRouteInfo(controller);
    },

    getDefinition: (componentKey) => definitionInfo(findControllerByKey(componentKey)),

    getSlotInfo: (componentKey) => slotInfo(findControllerByKey(componentKey)),
    getSlotNode: (componentKey: string, slotIndex: number) => slotNode(findControllerByKey(componentKey), Number(slotIndex)),

    getDataFlow: (componentId: string) => {
      try {
        const controller = getControllerByInstanceId(componentId);
        if (!controller) return { error: `Unknown component ${componentId}` };
        return buildDataFlow(controller, dataFlowDeps);
      } catch (error) {
        return { error: errorMessage(error) };
      }
    },
    getMemberSource: (componentId: string, member: string) => memberSource(getControllerByInstanceId(componentId), String(member)),

    getTemplateSnapshot: (componentKey) => {
      const controller = findControllerByKey(componentKey);
      return extractTemplateSnapshot(controller);
    },

    attachPropertyWatchers: (componentKey) => attachPropertyWatchers(componentKey),
    detachPropertyWatchers: (componentKey) => detachPropertyWatchers(componentKey),
    detachAllPropertyWatchers: () => detachAllPropertyWatchers(),

    getComponentByKey: (componentKey) => {
      const controller = findControllerByKey(componentKey);
      if (!controller) return null;
      return extractControllerInfo(controller);
    },

    getSimplifiedComponentTree: () => {
      try {
        const fullTree = hooks.getComponentTree();
        const simplifyNode = (node) => {
          const simplified = [];

          if (node.customElementInfo && node.customElementInfo.name) {
            simplified.push({
              key: node.customElementInfo.instanceId || node.customElementInfo.key || node.customElementInfo.name,
              name: node.customElementInfo.name,
              tagName: node.tagName || node.customElementInfo.name,
              type: 'custom-element',
              hasChildren: (node.children && node.children.length > 0) ||
                           (node.customAttributesInfo && node.customAttributesInfo.length > 0),
              childCount: (node.children ? node.children.length : 0) +
                          (node.customAttributesInfo ? node.customAttributesInfo.length : 0),
              children: [
                ...(node.customAttributesInfo || []).map(attr => ({
                  key: attr.instanceId || attr.key || attr.name,
                  name: attr.name,
                  tagName: node.tagName || '',
                  type: 'custom-attribute',
                  hasChildren: false,
                  childCount: 0,
                  children: []
                })),
                ...(node.children || []).flatMap(child => simplifyNode(child))
              ]
            });
          } else if (node.customAttributesInfo && node.customAttributesInfo.length > 0) {
            for (const attr of node.customAttributesInfo) {
              simplified.push({
                key: attr.instanceId || attr.key || attr.name,
                name: attr.name,
                tagName: node.tagName || '',
                type: 'custom-attribute',
                hasChildren: node.children && node.children.length > 0,
                childCount: node.children ? node.children.length : 0,
                children: (node.children || []).flatMap(child => simplifyNode(child))
              });
            }
          }

          return simplified;
        };

        return fullTree.flatMap(root => simplifyNode(root));
      } catch {
        return [];
      }
    },
  };

  function getDomPath(element) {
    if (!element || element.nodeType !== 1) {
      return '';
    }

    const segments = [];
    let current = element;

    while (current && current.nodeType === 1 && current !== document) {
      const tag = current.tagName ? current.tagName.toLowerCase() : 'unknown';
      let index = 1;
      let sibling = current;

      while ((sibling = sibling.previousElementSibling)) {
        if (sibling.tagName === current.tagName) {
          index++;
        }
      }

      segments.push(`${tag}:nth-of-type(${index})`);
      current = current.parentElement;
    }

    segments.push('html');
    return segments.reverse().join(' > ');
  }

  function createNodeId(info, domPath) {
    const elementKey = info && info.customElementInfo ? (info.customElementInfo.key || info.customElementInfo.name || '') : '';
    const attrKeys = (info && info.customAttributesInfo ? info.customAttributesInfo.map((attr) => attr && (attr.key || attr.name || '')).join('|') : '');
    return `${domPath}::${elementKey}::${attrKeys}`;
  }

  // Enhanced Component Inspection - Lifecycle Hooks

  function detectControllerVersion(controller) {
    if (!controller) return 2;
    if (controller.definition && controller.definition.key) return 2;
    if (controller.behavior) return 1;
    return 2;
  }

  function findControllerByKey(componentKey) {
    if (!componentKey) return null;

    const registered = getControllerByInstanceId(componentKey);
    if (registered) return registered;

    // Fallback: definition key/name lookup, which resolves to the first
    // matching instance in the document
    const allElements = document.querySelectorAll('*');

    for (const element of allElements) {
      const auV2 = element['$au'];
      if (auV2) {
        const ce = auV2['au:resource:custom-element'];
        if (ce) {
          const key = ce.definition?.key || ce.definition?.name;
          const name = ce.definition?.name;
          if (key === componentKey || name === componentKey) {
            return ce;
          }
        }

        const attrKeys = Object.getOwnPropertyNames(auV2).filter(k =>
          k.includes('custom-attribute') || (k.startsWith('au:resource:') && k !== 'au:resource:custom-element')
        );
        for (const attrKey of attrKeys) {
          const attr = auV2[attrKey];
          if (attr && attr.definition) {
            const key = attr.definition.key || attr.definition.name;
            if (key === componentKey) {
              return attr;
            }
          }
        }
      }

      const auV1 = v1Refs(element);
      if (auV1) {
        if (auV1.controller) {
          const ctrl = auV1.controller;
          const key = ctrl.behavior?.elementName || ctrl.behavior?.attributeName;
          if (key === componentKey) {
            return ctrl;
          }
        }

        const tagName = element.tagName ? element.tagName.toLowerCase() : null;
        for (const attrKey in auV1) {
          if (attrKey !== 'controller' && attrKey !== tagName) {
            const attr = auV1[attrKey];
            if (attr && attr.behavior) {
              const key = attr.behavior.attributeName || attr.behavior.elementName;
              if (key === componentKey) {
                return attr;
              }
            }
          }
        }
      }
    }

    return null;
  }

  function serializePropertyValue(value) {
    if (value === null) return { value: null, type: 'null' };
    if (value === undefined) return { value: undefined, type: 'undefined' };
    const t = typeof value;
    if (t === 'function') return { value: '[Function]', type: 'function' };
    if (t === 'object') {
      try {
        return { value: JSON.parse(JSON.stringify(value)), type: Array.isArray(value) ? 'array' : 'object' };
      } catch {
        return { value: '[Object]', type: 'object' };
      }
    }
    return { value, type: t };
  }

  function attachPropertyWatchers(componentKey) {
    if (!componentKey) return false;

    detachPropertyWatchers(componentKey);

    const controller = findControllerByKey(componentKey);
    if (!controller) return false;

    const viewModel = controller.viewModel || controller.bindingContext || controller;
    if (!viewModel) return false;

    const version = detectControllerVersion(controller);
    if (version !== 2) {
      return false;
    }

    const container = controller.container;
    if (!container) return false;

    let observerLocator = null;
    try {
      const IObserverLocator = container.get && container.getAll
        ? Array.from(container.getAll ? container.getAll(Symbol.for('au:resource:observer-locator')) || [] : []).find(Boolean)
        : null;

      if (!IObserverLocator) {
        const tryGet = (key) => {
          try { return container.get(key); } catch { return null; }
        };
        observerLocator = tryGet(Symbol.for('au:resource:observer-locator'))
          || tryGet('IObserverLocator')
          || (container.root && container.root.get && tryGet.call(container.root, Symbol.for('au:resource:observer-locator')));
      } else {
        observerLocator = IObserverLocator;
      }
    } catch {}

    if (!observerLocator) {
      try {
        if (typeof viewModel.$controller !== 'undefined' && viewModel.$controller.container) {
          const c = viewModel.$controller.container;
          observerLocator = c.get && c.get(Symbol.for('au:resource:observer-locator'));
        }
      } catch {}
    }

    if (!observerLocator || typeof observerLocator.getObserver !== 'function') {
      return false;
    }

    const unsubscribers = [];
    const propertyKeys = Object.keys(viewModel).filter(k =>
      !k.startsWith('$') &&
      !k.startsWith('_') &&
      typeof viewModel[k] !== 'function'
    );

    for (const key of propertyKeys) {
      try {
        const observer = observerLocator.getObserver(viewModel, key);
        if (!observer || typeof observer.subscribe !== 'function') continue;

        const subscriber = {
          handleChange(newValue, oldValue) {
            const serializedNew = serializePropertyValue(newValue);
            const serializedOld = serializePropertyValue(oldValue);
            emitDevtoolsEvent('aurelia-devtools:property-change', {
              componentKey,
              propertyName: key,
              newValue: serializedNew.value,
              oldValue: serializedOld.value,
              newType: serializedNew.type,
              oldType: serializedOld.type,
              timestamp: Date.now()
            });
          }
        };

        observer.subscribe(subscriber);
        unsubscribers.push(() => {
          try { observer.unsubscribe(subscriber); } catch {}
        });
      } catch {}
    }

    if (unsubscribers.length > 0) {
      activePropertyWatchers.set(componentKey, { unsubscribers, viewModel });
      return true;
    }

    return false;
  }

  function detachPropertyWatchers(componentKey) {
    if (!componentKey) return false;

    const entry = activePropertyWatchers.get(componentKey);
    if (entry) {
      for (const unsub of entry.unsubscribers) {
        try { unsub(); } catch {}
      }
      activePropertyWatchers.delete(componentKey);
      return true;
    }
    return false;
  }

  function detachAllPropertyWatchers() {
    for (const [key] of activePropertyWatchers) {
      detachPropertyWatchers(key);
    }
  }

  function extractLifecycleHooks(controller) {
    if (!controller) return null;

    try {
      const version = detectControllerVersion(controller);
      const hookNames = version === 1 ? V1_LIFECYCLE_HOOKS : V2_LIFECYCLE_HOOKS;
      const viewModel = controller.viewModel || controller.bindingContext || controller;

      if (!viewModel) return null;

      const hooks = hookNames.map(name => {
        const fn = viewModel[name];
        const implemented = typeof fn === 'function';
        let isAsync = false;

        if (implemented) {
          try {
            const fnStr = fn.toString();
            isAsync = fnStr.startsWith('async') || fnStr.includes('return new Promise') || fnStr.includes('.then(');
          } catch {}
        }

        return { name, implemented, isAsync };
      });

      return { version, hooks };
    } catch {
      return null;
    }
  }

  function extractComputedProperties(controller) {
    if (!controller) return [];

    try {
      const viewModel = controller.viewModel || controller.bindingContext || controller;
      if (!viewModel) return [];

      const computed = [];
      let proto = Object.getPrototypeOf(viewModel);

      while (proto && proto !== Object.prototype) {
        const descriptors = Object.getOwnPropertyDescriptors(proto);
        for (const [name, desc] of Object.entries(descriptors)) {
          if (name === 'constructor' || name.startsWith('_') || name.startsWith('$')) continue;
          if (typeof desc.get !== 'function') continue;

          let value, type = 'unknown';
          try {
            value = viewModel[name];
            type = value === null ? 'null' : value === undefined ? 'undefined' : Array.isArray(value) ? 'array' : typeof value;
            value = formatPreview(value);
          } catch {
            value = '[Error]';
            type = 'error';
          }

          computed.push({ name, value, type, hasGetter: true, hasSetter: !!desc.set });
        }
        proto = Object.getPrototypeOf(proto);
      }

      return computed;
    } catch {
      return [];
    }
  }

  function extractKeyName(key) {
    if (!key) return null;
    if (typeof key === 'string') return key;
    if (typeof key === 'function') return key.name || 'Anonymous';
    if (typeof key === 'symbol') return key.description || 'Symbol';
    if (key.key) return extractKeyName(key.key);
    if (key.friendlyName) return key.friendlyName;
    return String(key);
  }

  function inferDependencyType(key) {
    if (!key) return 'unknown';

    const keyStr = String(key);

    if (typeof key === 'function' && key.name && key.name[0] === 'I' && key.name[1] === key.name[1].toUpperCase()) {
      return 'interface';
    }

    if (keyStr.includes('Token') || keyStr.includes('KEY')) {
      return 'token';
    }

    if (typeof key === 'function' && key.prototype) {
      return 'service';
    }

    return 'unknown';
  }

  function extractDependencies(controller) {
    if (!controller) return null;

    try {
      const version = detectControllerVersion(controller);
      const deps = [];

      if (version === 2) {
        const Type = controller.definition?.Type;
        if (Type && Type.inject) {
          const injectKeys = Array.isArray(Type.inject) ? Type.inject : [Type.inject];
          injectKeys.forEach(key => {
            deps.push({
              name: extractKeyName(key) || 'unknown',
              key: String(key),
              type: inferDependencyType(key)
            });
          });
        }
      }

      if (version === 1) {
        const Type = controller.behavior?.target;
        if (Type && Type.inject) {
          const injectKeys = Array.isArray(Type.inject) ? Type.inject : [Type.inject];
          injectKeys.forEach(key => {
            deps.push({
              name: extractKeyName(key) || 'unknown',
              key: String(key),
              type: inferDependencyType(key)
            });
          });
        }
      }

      return { dependencies: deps, containerDepth: 0 };
    } catch {
      return null;
    }
  }

  function getRegistrationCount(container) {
    try {
      return resolverMap(container)?.size ?? -1;
    } catch {
      return -1;
    }
  }

  function getContainerOwnerName(container) {
    try {
      if (container.root === container) return 'Root';

      const res = container.res;
      if (res) {
        for (const key in res) {
          if (key.startsWith('au:resource:custom-element:')) {
            return key.replace('au:resource:custom-element:', '');
          }
        }
      }
    } catch {}
    return null;
  }

  // Nearest custom element on the parent chain per container; the app root owns the root container
  function containerOwners(controller) {
    const owners = new Map();
    let top = controller;
    for (let c = controller; c; c = c.parent) {
      if (c.container && c.vmKind !== 'synthetic' && c.vmKind !== 'customAttribute' && !owners.has(c.container)) owners.set(c.container, getInstanceId(c));
      top = c;
    }
    const root = top.container?.root;
    if (root && !owners.has(root)) owners.set(root, getInstanceId(top));
    return owners;
  }

  function extractContainerHierarchy(controller) {
    const container = controller.container;
    if (!container) return null;

    try {
      const owners = containerOwners(controller);
      const ancestors = [];
      let current = container;
      let depthCounter = 0;

      while (current) {
        ancestors.push({
          id: typeof current.id === 'number' ? current.id : depthCounter,
          depth: typeof current.depth === 'number' ? current.depth : depthCounter,
          isRoot: current.parent === null,
          registrationCount: getRegistrationCount(current),
          ownerName: getContainerOwnerName(current),
          ...(depthCounter > 0 && owners.has(current) ? { ownerId: owners.get(current) } : {})
        });
        current = current.parent;
        depthCounter++;
      }

      return {
        current: ancestors[0],
        ancestors: ancestors.slice(1)
      };
    } catch {
      return null;
    }
  }

  function findProvidingContainerDepth(container, key) {
    let current = container;
    let depth = 0;

    while (current) {
      try {
        if (typeof current.has === 'function' && current.has(key, false)) {
          return typeof current.depth === 'number' ? current.depth : depth;
        }
      } catch {}
      current = current.parent;
      depth++;
    }

    return -1;
  }

  function findProvidingContainer(container, key) {
    let current = container;
    let depthCounter = 0;

    while (current) {
      try {
        if (typeof current.has === 'function' && current.has(key, false)) {
          return {
            id: typeof current.id === 'number' ? current.id : depthCounter,
            depth: typeof current.depth === 'number' ? current.depth : depthCounter,
            isRoot: current.parent === null,
            registrationCount: getRegistrationCount(current)
          };
        }
      } catch {}
      current = current.parent;
      depthCounter++;
    }

    return null;
  }

  function getValueType(value) {
    if (value === null) return 'null';
    if (value === undefined) return 'undefined';
    if (Array.isArray(value)) return 'Array';
    const type = typeof value;
    if (type === 'object' && value.constructor && value.constructor.name !== 'Object') {
      return value.constructor.name;
    }
    return type;
  }


  function getInstancePreview(instance, maxProps) {
    if (!instance || typeof instance !== 'object') return null;

    try {
      const preview = {};
      const keys = Object.keys(instance);
      let count = 0;

      for (let i = 0; i < keys.length && count < maxProps; i++) {
        const key = keys[i];
        if (key.startsWith('_') || key.startsWith('$')) continue;

        const val = instance[key];
        const type = typeof val;

        if (type === 'function') continue;

        if (type === 'string' || type === 'number' || type === 'boolean' || val === null) {
          preview[key] = val;
          count++;
        } else if (Array.isArray(val)) {
          preview[key] = '[Array(' + val.length + ')]';
          count++;
        } else if (type === 'object') {
          preview[key] = '{...}';
          count++;
        }
      }

      return Object.keys(preview).length > 0 ? preview : null;
    } catch {
      return null;
    }
  }

  function describeResolved(dep, resolved) {
    dep.resolvedType = getValueType(resolved);
    if (resolved && typeof resolved === 'object') {
      const ctorName = resolved.constructor ? resolved.constructor.name : null;
      if (ctorName && ctorName !== 'Object' && ctorName.length > 1) {
        dep.instanceName = ctorName;
      }
      dep.instancePreview = getInstancePreview(resolved, 4);
    } else {
      dep.resolvedValue = resolved;
    }
  }

  const v1ContainerDepth = (container) => {
    let depth = 0;
    for (let c = container.parent; c; c = c.parent) depth++;
    return depth;
  };

  const v1ContainerInfo = (container, extra = {}) => ({
    id: v1ContainerDepth(container),
    depth: v1ContainerDepth(container),
    isRoot: !container.parent,
    registrationCount: v1Resolvers(container)?.size ?? -1,
    ...extra
  });

  // Reads only the resolver map and the state a StrategyResolver already holds: container.get would create instances
  function v1Dependency(container, key) {
    const resolverKey = v1ResolverKey(key);
    const lookup = resolverKey ? resolverKey.inner : key;
    const keyName = extractKeyName(lookup) || 'unknown';
    const dep = {
      name: resolverKey && resolverKey.kind.length > 1 ? `${resolverKey.kind}.of(${keyName})` : keyName,
      registrationName: keyName,
      key: String(lookup),
      type: inferDependencyType(lookup),
      containerDepth: -1,
      containerInfo: null,
      resolvedValue: null,
      resolvedType: null,
      instanceName: null,
      instancePreview: null
    };
    let depth = 0;
    for (let c = container; c; c = c.parent, depth++) {
      const resolver = v1Resolvers(c)?.get(lookup);
      if (!resolver) continue;
      dep.containerDepth = depth;
      dep.containerInfo = v1ContainerInfo(c);
      const instance = resolverInstance(resolver);
      if (instance !== undefined) describeResolved(dep, instance);
      break;
    }
    return dep;
  }

  // Aurelia 1 controllers have no parent link, so the chain follows the DOM: own container, each ancestor element's, then the root
  function v1ContainerHierarchy(controller) {
    const own = controller.container;
    if (!own) return null;
    const chain = [{ container: own, owner: controller }];
    const host = overlay.getComponentHost(getInstanceId(controller));
    for (let up = host?.parentElement; up; up = up.parentElement) {
      const owner = (up as any).au?.controller;
      if (owner?.container && !chain.some((entry) => entry.container === owner.container)) chain.push({ container: owner.container, owner });
    }
    let root = own;
    while (root.parent) root = root.parent;
    if (!chain.some((entry) => entry.container === root)) chain.push({ container: root, owner: null });
    const infos = chain.map(({ container, owner }, index) => v1ContainerInfo(container, {
      ownerName: owner ? componentName(owner) : 'Root',
      ...(index > 0 && owner ? { ownerId: getInstanceId(owner) } : {})
    }));
    return { current: infos[0], ancestors: infos.slice(1) };
  }

  function extractV1DISnapshot(controller) {
    const container = controller.container;
    return {
      version: 1,
      dependencies: container ? v1InjectKeys(v1ComponentType(controller)).map((key) => v1Dependency(container, key)) : [],
      containerHierarchy: v1ContainerHierarchy(controller),
      availableServices: container ? services.availableServices(container) : []
    };
  }

  function extractEnhancedDependencies(controller) {
    const version = detectControllerVersion(controller);
    if (version !== 2) return null;

    const container = controller.container;
    const Type = controller.definition && controller.definition.Type;
    if (!Type || !Type.inject || !container) return null;

    try {
      const deps = [];
      const injectKeys = Array.isArray(Type.inject) ? Type.inject : [Type.inject];

      injectKeys.forEach(function(key) {
        const dep = {
          name: extractKeyName(key) || 'unknown',
          key: String(key),
          type: inferDependencyType(key),
          containerDepth: findProvidingContainerDepth(container, key),
          containerInfo: findProvidingContainer(container, key),
          resolvedValue: null,
          resolvedType: null,
          instanceName: null,
          instancePreview: null
        };

        try {
          const existing = existingInstance(container, key);
          if (existing) describeResolved(dep, existing.instance);
        } catch {}

        deps.push(dep);
      });

      return deps;
    } catch {
      return null;
    }
  }

  function extractAvailableServices(controller) {
    if (detectControllerVersion(controller) !== 2 || !controller.container) return null;
    return services.availableServices(controller.container);
  }

  function extractEnhancedDISnapshot(controller) {
    if (!controller) return null;

    const version = detectControllerVersion(controller);
    try {
      if (version === 1) return extractV1DISnapshot(controller);

      const result = {
        version: 2,
        dependencies: [],
        containerHierarchy: null,
        availableServices: [],
        unavailableReason: resolverMap(controller.container) ? undefined : 'build'
      };

      try {
        result.dependencies = extractEnhancedDependencies(controller) || [];
      } catch {}

      try {
        result.containerHierarchy = extractContainerHierarchy(controller);
      } catch {}

      try {
        result.availableServices = extractAvailableServices(controller) || [];
      } catch {}

      return result;
    } catch (error) {
      return { error: errorMessage(error) };
    }
  }

  function extractRouteInfo(controller) {
    if (!controller) return null;

    try {
      const viewModel = controller.viewModel || controller.bindingContext;
      const info = {
        currentRoute: null,
        params: [],
        queryParams: [],
        navigationId: null,
        isNavigating: false
      };

      if (viewModel) {
        if (viewModel.$params && typeof viewModel.$params === 'object') {
          Object.entries(viewModel.$params).forEach(([k, v]) => {
            info.params.push({ name: k, value: String(v) });
          });
        }

        if (viewModel.activationParams && typeof viewModel.activationParams === 'object') {
          Object.entries(viewModel.activationParams).forEach(([k, v]) => {
            info.params.push({ name: k, value: String(v) });
          });
        }

        if (viewModel.routeConfig) {
          info.currentRoute = viewModel.routeConfig.route || viewModel.routeConfig.name || null;
        }
      }

      // Aurelia 2 view-models carry no route; the router's tree knows which component each route renders
      if (!info.currentRoute && detectControllerVersion(controller) === 2) {
        const routed = router.componentRoute(router.getRouterSnapshot(getAppRecords(window, pre), routerDeps), getInstanceId(controller));
        if (routed) {
          info.currentRoute = routed.path;
          if (!info.params.length) info.params = routed.params;
        }
      }

      try {
        const urlParams = new URLSearchParams(window.location.search);
        urlParams.forEach((v, k) => {
          info.queryParams.push({ name: k, value: v });
        });
      } catch {}

      return info;
    } catch {
      return null;
    }
  }

  function extractTemplateSnapshot(controller) {
    if (!controller) return null;

    try {
      const version = detectControllerVersion(controller);
      const componentKey = controller.definition?.key || controller.definition?.name ||
                          controller.behavior?.elementName || controller.behavior?.attributeName || 'unknown';
      const componentName = controller.definition?.name ||
                           controller.behavior?.elementName || controller.behavior?.attributeName || 'unknown';

      const bindings = extractTemplateBindings(controller, version);
      const controllers = extractTemplateControllers(controller, version);

      let hasSlots = false;
      let shadowMode = 'none';
      let isContainerless = false;

      if (version === 2) {
        const def = controller.definition || controller._compiledDef;
        hasSlots = def?.hasSlots || false;
        shadowMode = def?.shadowOptions?.mode || 'none';
        isContainerless = def?.containerless || false;
      }

      return {
        componentKey,
        componentName,
        bindings,
        controllers,
        instructions: [],
        hasSlots,
        shadowMode,
        isContainerless
      };
    } catch {
      return null;
    }
  }

  function extractTemplateBindings(controller, version) {
    const bindings = [];

    try {
      let bindingList = [];

      if (version === 2) {
        bindingList = controller.bindings || [];
      } else {
        const view = controller.view;
        bindingList = view?.bindings || [];
      }

      const ids = templateBindingIds(bindingList);
      for (const binding of bindingList) {
        const id = ids.get(binding);
        if (!id) continue;

        const ast = bindingAst(binding);
        const expr = unparseExpression(ast);
        const type = classifyBinding(binding, ast);

        const mode = modeName(binding.mode, version === 1 ? 1 : 2) ?? 'toView';

        let value = undefined;
        let valueType = 'unknown';
        try {
          if (binding._value !== undefined) {
            value = binding._value;
          } else if (binding.value !== undefined) {
            value = binding.value;
          } else if (binding._scope && ast) {
            const scope = binding._scope;
            if (scope.bindingContext) {
              const propName = ast.name || (ast.object && ast.object.name);
              if (propName && scope.bindingContext[propName] !== undefined) {
                value = scope.bindingContext[propName];
              }
            }
          }
          valueType = value === null ? 'null' : value === undefined ? 'undefined' :
                     Array.isArray(value) ? 'array' : typeof value;
          if (valueType === 'object' || valueType === 'array') {
            value = formatPreview(value);
          }
        } catch {}

        const target = bindingTarget(binding, type);

        bindings.push({
          id,
          type,
          expression: expr,
          target,
          value,
          valueType,
          mode,
          ...(binding.target?.$controller ? { toComponent: true } : {}),
          isBound: binding.isBound !== false
        });
      }
    } catch {}

    return bindings;
  }

  function extractTemplateControllers(controller, version) {
    const controllers = [];
    let controllerId = 0;

    try {
      const children = controller.children || [];

      for (const child of children) {
        if (!child) continue;

        const defName = child.definition?.name || child.vmKind || '';
        const vmKind = child.vmKind;

        if (vmKind === 'synthetic' || defName === 'if' || defName === 'else' ||
            defName === 'repeat' || defName === 'with' || defName === 'switch' ||
            defName === 'case' || defName === 'au-slot' || defName === 'portal') {

          const vm = child.viewModel;
          let type = defName || 'other';
          let expression = '';
          let isActive = child.isActive !== false;
          let condition = undefined;
          let items = undefined;
          let itemCount = undefined;
          let localVariable = undefined;
          let cachedViews = undefined;

          if (type === 'if' || type === 'else') {
            condition = vm?.value;
            isActive = !!condition;
            if (vm?.ifView) cachedViews = 1;
            if (vm?.elseView) cachedViews = (cachedViews || 0) + 1;
          }

          if (type === 'repeat') {
            const repeatVm = vm;
            localVariable = repeatVm?.local;
            itemCount = repeatVm?.items?.length ?? repeatVm?._normalizedItems?.length ?? 0;

            if (repeatVm?.forOf) {
              expression = unparseExpression(repeatVm.forOf);
            }

            const maxItems = 10;
            items = [];
            const normalizedItems = repeatVm?._normalizedItems || repeatVm?.items || [];
            const count = Math.min(normalizedItems.length, maxItems);

            for (let i = 0; i < count; i++) {
              const itemValue = normalizedItems[i];
              items.push({
                index: i,
                value: formatPreview(itemValue),
                isFirst: i === 0,
                isLast: i === normalizedItems.length - 1,
                isEven: i % 2 === 0,
                isOdd: i % 2 === 1
              });
            }

            if (normalizedItems.length > maxItems) {
              items.push({
                index: maxItems,
                value: `... and ${normalizedItems.length - maxItems} more`,
                isFirst: false,
                isLast: true,
                isEven: false,
                isOdd: false
              });
            }
          }

          controllers.push({
            id: `tc-${controllerId++}`,
            type,
            name: defName,
            expression,
            isActive,
            condition,
            items,
            itemCount,
            localVariable,
            cachedViews
          });
        }

        const nestedControllers = extractTemplateControllers(child, version);
        controllers.push(...nestedControllers);
      }
    } catch {}

    return controllers;
  }

  return { hooks, debugValueLookup };

  function emitDevtoolsEvent(eventName, payload) {
    if (!eventName || typeof window === 'undefined' || typeof window.dispatchEvent !== 'function') {
      return false;
    }
    try {
      window.dispatchEvent(new CustomEvent(eventName, { detail: payload }));
      return true;
    } catch {
      return false;
    }
  }

  function resolveOverrideContextFromNode(node) {
    try {
      if (!node) return null;

      const toDebug = (ctx) =>
        ctx
          ? convertObjectToDebugInfo(ctx, {
              bindingContext: true,
              parentOverrideContext: true,
              $this: true,
            })
          : null;

      // 0) Binding-targeted scope (most precise for repeat items)
      try {
        const bindingInfo: any = hooks.getNodeBindingInfo ? hooks.getNodeBindingInfo(node) : null;
        if (bindingInfo && bindingInfo.overrideContext && bindingInfo.overrideContext.properties?.length) {
          return bindingInfo.overrideContext;
        }
      } catch {}

      // Helper: try a controller-ish object for its view/scope
      const tryControllerContext = (ctrl) => {
        if (!ctrl) return null;
        const scope =
          ctrl.scope ||
          ctrl.$scope ||
          ctrl.context ||
          (ctrl.view && (ctrl.view.scope || ctrl.view.$scope)) ||
          (ctrl.viewModel && ctrl.viewModel.$controller && ctrl.viewModel.$controller.scope) ||
          null;
        if (scope && scope.overrideContext) return scope.overrideContext;
        if (ctrl.view && ctrl.view.overrideContext) return ctrl.view.overrideContext;
        return null;
      };

      // 1) Direct node controllers (AU1 & AU2)
      if (node.au) {
        // AU1: element.au entries
        const au = node.au;
        // controller
        const ctx = tryControllerContext(au.controller);
        if (ctx) return toDebug(ctx);
        // any other controllers on the element (custom attributes, repeat/if/with)
        for (const key of Object.keys(au)) {
          const maybe = tryControllerContext(au[key]);
          if (maybe) return toDebug(maybe);
        }
      }
      if (node['$au']) {
        // AU2: $au resource bag
        const au2 = node['$au'];
        const ce = au2['au:resource:custom-element'];
        const ctx = tryControllerContext(ce);
        if (ctx) return toDebug(ctx);
        // other resources (custom attributes/template controllers)
        for (const key of Object.keys(au2)) {
          const maybe = tryControllerContext(au2[key]);
          if (maybe) return toDebug(maybe);
        }
      }

      // 2) Owning view (AU1) discovered via DOM anchors
      const view = typeof findOwningViewOfNode === 'function' ? findOwningViewOfNode(node) : null;
      if (view && view.overrideContext) {
        return toDebug(view.overrideContext);
      }

      // 3) Walk up DOM to find any parent with controllers/scopes
      let el = node.nodeType === 1 ? node : node.parentElement;
      while (el && el !== document.body) {
        if (el.au) {
          const au = (el as any).au;
          if (au.controller) {
            const ctx = tryControllerContext(au.controller);
            if (ctx) return toDebug(ctx);
          }
          for (const key of Object.keys(au)) {
            const maybe = tryControllerContext(au[key]);
            if (maybe) return toDebug(maybe);
          }
        }

        if (el['$au']) {
          const au2 = el['$au'];
          const ce = au2['au:resource:custom-element'];
          const ctx = tryControllerContext(ce);
          if (ctx) return toDebug(ctx);
          for (const key of Object.keys(au2)) {
            const maybe = tryControllerContext(au2[key]);
            if (maybe) return toDebug(maybe);
          }
        }

        el = el.parentElement;
      }
    } catch {}

    return null;
  }

  function overrideContextOf(controller) {
    let scope =
      (controller && (controller.scope || controller.$scope || controller.$context || controller.context)) ||
      (controller && controller.view && (controller.view.scope || controller.view.$scope)) ||
      null;

    if (!scope && controller && controller.viewModel && controller.viewModel.$controller) {
      const childController = controller.viewModel.$controller;
      scope = childController.scope || childController.$scope || null;
    }

    return (
      (scope && scope.overrideContext) ||
      (controller && controller.view && controller.view.overrideContext) ||
      null
    );
  }

  function extractOverrideContext(controller) {
    try {
      const overrideContext = overrideContextOf(controller);
      if (!overrideContext) return null;

      const ctxInfo = convertObjectToDebugInfo(
        overrideContext,
        { bindingContext: true, parentOverrideContext: true, $this: true }
      );

      if (!ctxInfo || !ctxInfo.properties || !ctxInfo.properties.length) return null;

      return ctxInfo.properties.map((prop) => {
        prop.canEdit = false;
        if (['string', 'number', 'boolean', 'null', 'undefined', 'bigint'].includes(prop.type)) {
          prop.type = 'context-' + prop.type;
        }
        return prop;
      });
    } catch {
      return null;
    }
  }

  function extractControllerInfo(controller) {
    const info: any = extractControllerInfoCore(controller);
    if (info) {
      info.instanceId = getInstanceId(controller);
      if (controller.definition || controller.behavior) [info.bindables, info.properties].forEach((rows) => propertyWatch.annotate(info.instanceId, controller, rows));
      annotateBindingModes(controller, info.bindables);
    }
    return info;
  }

  function annotateBindingModes(controller, rows) {
    for (const row of rows ?? []) {
      try {
        const link = parentBinding(controller, row.name, dataFlowDeps);
        const mode = link && modeName(link.binding.mode, detectControllerVersion(controller) === 1 ? 1 : 2);
        if (mode) row.bindingMode = mode;
      } catch {}
    }
  }

  function extractControllerInfoCore(controller) {
    if (!controller) return null;

    try {
      // Handle Aurelia v2 (both custom elements and custom attributes)
      if (controller.definition && controller.viewModel) {
        const interpolationMap = extractInterpolationMap(controller);
        const bindableKeys = Object.keys(controller.definition.bindables || {});
        const overrideContext = extractOverrideContext(controller);
        const properties = Object.keys(controller.viewModel)
          .filter((x) => !bindableKeys.some((y) => y === x))
          .filter((x) => !x.startsWith("$"))
          .map((y) => {
            const debugInfo = setValueOnDebugInfo(
              { name: y },
              controller.viewModel[y],
              controller.viewModel,
            );
            if (interpolationMap[y] && interpolationMap[y].length) {
              debugInfo.expression = interpolationMap[y].join(' | ');
            }
            return debugInfo;
          });

        const bindingList = getControllerBindings(controller);
        if (bindingList && bindingList.length) {
          properties.unshift(
            setValueOnDebugInfo(
              { name: 'bindings', canEdit: false },
              bindingList,
              controller,
              { canEdit: false }
            )
          );
        }

        const instructions = getControllerInstructions(controller);
        if (instructions && instructions.length) {
          properties.unshift(
            setValueOnDebugInfo(
              { name: 'instructions', canEdit: false },
              instructions,
              controller,
              { canEdit: false }
            )
          );
        }

        return {
          bindables: bindableKeys.map((y) => {
            const debugInfo = setValueOnDebugInfo(
              { name: y },
              controller.viewModel[y],
              controller.viewModel,
            );
            if (interpolationMap[y] && interpolationMap[y].length) {
              debugInfo.expression = interpolationMap[y].join(' | ');
            }
            return debugInfo;
          }),
          properties,
          name: controller.definition.name,
          aliases: controller.definition.aliases || [],
          key: controller.definition.key,
          overrideContext: overrideContext || [],
          // Expose controller internals for inspection (exclude viewModel to avoid duplication)
          controller: convertObjectToDebugInfo(controller, { viewModel: true })
        };
      }
      // Handle Aurelia v1 (both custom elements and custom attributes)
      else if (controller.behavior && controller.viewModel) {
        const interpolationMap = extractInterpolationMap(controller);
        const behavior = controller.behavior;
        const viewModel = controller.viewModel;
        const bindableProperties = behavior.properties || [];
        const bindableKeys = bindableProperties.map(prop => prop.name);
        const overrideContext = extractOverrideContext(controller);
        const properties = Object.keys(viewModel)
          .filter((x) => !bindableKeys.some((y) => y === x))
          .filter((x) => !x.startsWith("$") && !denyListProps.includes(x))
          .map((y) => {
            const debugInfo = setValueOnDebugInfo(
              { name: y },
              viewModel[y],
              viewModel,
            );
            if (interpolationMap[y] && interpolationMap[y].length) {
              debugInfo.expression = interpolationMap[y].join(' | ');
            }
            return debugInfo;
          });

        const bindingList = getControllerBindings(controller);
        if (bindingList && bindingList.length) {
          properties.unshift(
            setValueOnDebugInfo(
              { name: 'bindings', canEdit: false },
              bindingList,
              controller,
              { canEdit: false }
            )
          );
        }

        const instructions = getControllerInstructions(controller);
        if (instructions && instructions.length) {
          properties.unshift(
            setValueOnDebugInfo(
              { name: 'instructions', canEdit: false },
              instructions,
              controller,
              { canEdit: false }
            )
          );
        }

        return {
          bindables: bindableProperties.map((prop) => {
            const debugInfo = setValueOnDebugInfo(
              { name: prop.name, attribute: prop.attribute },
              viewModel[prop.name],
              viewModel,
            );
            if (interpolationMap[prop.name] && interpolationMap[prop.name].length) {
              debugInfo.expression = interpolationMap[prop.name].join(' | ');
            }
            return debugInfo;
          }),
          properties,
          name: behavior.elementName || behavior.attributeName,
          aliases: [],
          key: behavior.elementName || behavior.attributeName,
          overrideContext: overrideContext || [],
          controller: convertObjectToDebugInfo(controller, { viewModel: true })
        };
      }
      // Handle edge cases where controller has different structure
      else if (controller.viewModel || controller.bindingContext) {
        const viewModel = controller.viewModel || controller.bindingContext;
        const name = controller.name || controller.constructor?.name || 'unknown';
        const overrideContext = extractOverrideContext(controller);
        const properties = Object.keys(viewModel)
          .filter((x) => !x.startsWith("$") && !denyListProps.includes(x))
          .map((y) => {
            return setValueOnDebugInfo(
              { name: y },
              viewModel[y],
              viewModel,
            );
          });

        const bindingList = getControllerBindings(controller);
        if (bindingList && bindingList.length) {
          properties.unshift(
            setValueOnDebugInfo(
              { name: 'bindings', canEdit: false },
              bindingList,
              controller,
              { canEdit: false }
            )
          );
        }

        const instructions = getControllerInstructions(controller);
        if (instructions && instructions.length) {
          properties.unshift(
            setValueOnDebugInfo(
              { name: 'instructions', canEdit: false },
              instructions,
              controller,
              { canEdit: false }
            )
          );
        }

        return {
          bindables: [],
          properties,
          name: name,
          aliases: [],
          key: name,
          overrideContext: overrideContext || [],
        };
      }
      // Handle cases where controller itself is the viewModel
      else if (typeof controller === 'object' && controller.constructor) {
        const name = controller.constructor.name || 'unknown';
        return {
          bindables: [],
          properties: Object.keys(controller)
            .filter((x) => !x.startsWith("$") && !denyListProps.includes(x))
            .map((y) => {
              return setValueOnDebugInfo(
                { name: y },
                controller[y],
                controller,
              );
            }),
          name: name,
          aliases: [],
          key: name,
          overrideContext: [],
        };
      }
    } catch (error) {
      // If extraction fails, return a basic error info object
      return {
        bindables: [],
        properties: [{
          name: 'extraction_error',
          value: errorMessage(error) || 'Failed to extract controller info',
          type: 'string',
          canEdit: false,
          debugId: getNextDebugId()
        }],
        name: 'error',
        aliases: [],
        key: 'error',
      };
    }

    return null;
  }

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

  function getControllerBindings(controller) {
    try {
      const view = controller && (controller.view || controller.viewModel?.view || controller.viewModel?.$view || controller.viewCache?.peek?.());
      const bindings = view && Array.isArray(view.bindings) ? view.bindings : null;
      return bindings && bindings.length ? bindings : null;
    } catch {
      return null;
    }
  }

  function extractInterpolationMap(controller) {
    const map = {};
    try {
      const bindings = getControllerBindings(controller);
      if (!bindings) return map;

      for (const binding of bindings) {
        if (!binding) continue;

        const ast = binding.ast || binding.sourceExpression || binding.expression;
        if (!ast) continue;

        const kind = ast.$kind || ast.kind || ast.type || (ast.constructor && ast.constructor.name);
        if (kind === 'Interpolation') {
          const fullExpr = unparseExpression(ast);
          const referencedNames = extractReferencedNames(ast);
          for (const name of referencedNames) {
            if (!map[name]) {
              map[name] = [];
            }
            map[name].push(fullExpr);
          }
        } else {
          const referencedNames = extractReferencedNames(ast);
          if (referencedNames.length) {
            const fullExpr = unparseExpression(ast);
            for (const name of referencedNames) {
              if (!map[name]) {
                map[name] = [];
              }
              if (fullExpr && !map[name].includes(fullExpr)) {
                map[name].push(fullExpr);
              }
            }
          }
        }
      }
    } catch {}
    return map;
  }

  function extractReferencedNames(ast) {
    const names = [];
    if (!ast) return names;

    const visit = (node) => {
      if (!node) return;
      const kind = node.$kind || node.kind || node.type || (node.constructor && node.constructor.name);

      switch (kind) {
        case 'AccessScope':
          if (node.name && !node.ancestor) {
            names.push(node.name);
          }
          break;
        case 'AccessMember':
          if (node.object) {
            const objKind = node.object.$kind || node.object.kind || node.object.type || (node.object.constructor && node.object.constructor.name);
            if (objKind === 'AccessScope' && node.object.name && !node.object.ancestor) {
              names.push(node.object.name);
            }
            visit(node.object);
          }
          break;
        case 'AccessKeyed':
          if (node.object) visit(node.object);
          if (node.key) visit(node.key);
          break;
        case 'CallScope':
          if (node.name && !node.ancestor) {
            names.push(node.name);
          }
          if (node.args) node.args.forEach(visit);
          break;
        case 'CallMember':
          if (node.object) visit(node.object);
          if (node.args) node.args.forEach(visit);
          break;
        case 'CallFunction':
          if (node.func) visit(node.func);
          if (node.args) node.args.forEach(visit);
          break;
        case 'Binary':
          if (node.left) visit(node.left);
          if (node.right) visit(node.right);
          break;
        case 'Unary':
          if (node.expression) visit(node.expression);
          break;
        case 'Conditional':
          if (node.condition) visit(node.condition);
          if (node.yes) visit(node.yes);
          if (node.no) visit(node.no);
          break;
        case 'Assign':
          if (node.target) visit(node.target);
          if (node.value) visit(node.value);
          break;
        case 'ValueConverter':
        case 'BindingBehavior':
          if (node.expression) visit(node.expression);
          if (node.args) node.args.forEach(visit);
          break;
        case 'Template':
        case 'TaggedTemplate':
        case 'Interpolation':
          if (node.expressions) node.expressions.forEach(visit);
          break;
        case 'ArrayLiteral':
          if (node.elements) node.elements.forEach(visit);
          break;
        case 'ObjectLiteral':
          if (node.values) node.values.forEach(visit);
          break;
        case 'ForOfStatement':
          if (node.iterable) visit(node.iterable);
          break;
      }
    };

    visit(ast);
    return [...new Set(names)];
  }

  function getControllerInstructions(controller) {
    try {
      const view = controller && (controller.view || controller.viewModel?.view || controller.viewModel?.$view || controller.viewCache?.peek?.());
      const instructions = view && Array.isArray(view.instructions) ? view.instructions : null;
      if (instructions && instructions.length && Array.isArray(instructions[0])) {
        // Flatten instruction rows if needed
        return instructions.flat().filter((x) => x);
      }
      return instructions && instructions.length ? instructions : null;
    } catch {
      return null;
    }
  }

  function isBindingLike(value) {
    if (!value || (typeof value !== "object" && typeof value !== "function")) {
      return false;
    }

    const ctorName = value.constructor && value.constructor.name;
    const looksLikeCtor = typeof ctorName === 'string' && ctorName.toLowerCase().includes('binding');
    const hasAst = !!(value && (value.ast || value.sourceExpression || value.expression));
    const hasTargetMeta = 'targetProperty' in value || 'target' in value;
    const hasBindMethods = typeof value.updateTarget === 'function' || typeof value.callSource === 'function' || typeof value.updateSource === 'function';
    const hasInstructionShape = typeof value === 'object' && value !== null && ('from' in value) && ('to' in value);

    return looksLikeCtor || hasInstructionShape || (hasAst && (hasBindMethods || hasTargetMeta));
  }

  function extractBindingExpression(binding) {
    try {
      const candidate = binding && (binding.ast || binding.sourceExpression || binding.expression || binding.from);
      if (!candidate) return undefined;

      if (typeof candidate === 'string') {
        return candidate;
      }

      const unparsed = unparseExpression(candidate);
      if (unparsed) return unparsed;

      if (typeof candidate.expression === 'string') return candidate.expression;
      if (typeof candidate.name === 'string') return candidate.name;
      if (typeof binding.from === 'string') return binding.from;
      if (typeof candidate.toString === 'function') {
        const str = candidate.toString();
        if (str && typeof str === 'string' && str !== '[object Object]') {
          return str;
        }
      }
    } catch {}
    return undefined;
  }

  function unparseExpression(expr: any): string {
    try {
      const visit = (node) => {
        if (!node) return '';
        const kind = node.$kind || node.kind || node.type || (node.constructor && node.constructor.name);
        switch (kind) {
          case 'AccessThis':
            if (node.ancestor === 0) return '$this';
            return Array(node.ancestor).fill('$parent').join('.');
          case 'AccessScope': {
            const parents = node.ancestor ? Array(node.ancestor).fill('$parent.').join('') : '';
            return parents + node.name;
          }
          case 'AccessMember':
            return `${visit(node.object)}${node.optional ? '?.' : '.'}${node.name}`;
          case 'AccessKeyed':
            return `${visit(node.object)}${node.optional ? '?.' : ''}[${visit(node.key)}]`;
          case 'CallScope':
            return `${visit({ $kind: 'AccessScope', name: node.name, ancestor: node.ancestor || 0 })}${node.optional ? '?.' : ''}(${(node.args || []).map(visit).join(', ')})`;
          case 'CallMember':
            return `${visit(node.object)}${node.optionalMember ? '?.' : '.'}${node.name}${node.optionalCall ? '?.' : ''}(${(node.args || []).map(visit).join(', ')})`;
          case 'CallFunction':
            return `${visit(node.func)}${node.optional ? '?.' : ''}(${(node.args || []).map(visit).join(', ')})`;
          case 'PrimitiveLiteral':
            if (typeof node.value === 'string') return `'${String(node.value).replace(/'/g, "\\'")}'`;
            return String(node.value);
          case 'ArrayLiteral':
            return `[${(node.elements || []).map(visit).join(', ')}]`;
          case 'ObjectLiteral':
            return `{${(node.keys || []).map((k, i) => `'${k}':${visit(node.values[i])}`).join(',')}}`;
          case 'Binary':
            return `(${visit(node.left)}${node.operation.charCodeAt && node.operation.charCodeAt(0) === 105 ? ' ' + node.operation + ' ' : node.operation}${visit(node.right)})`;
          case 'Unary':
            return `(${node.operation}${node.operation.charCodeAt && node.operation.charCodeAt(0) >= 97 ? ' ' : ''}${visit(node.expression)})`;
          case 'Conditional':
            return `(${visit(node.condition)}?${visit(node.yes)}:${visit(node.no)})`;
          case 'Assign':
            return `(${visit(node.target)}=${visit(node.value)})`;
          case 'ValueConverter':
            return `${visit(node.expression)}|${node.name}${(node.args || []).map((a) => ':' + visit(a)).join('')}`;
          case 'BindingBehavior':
            return `${visit(node.expression)}&${node.name}${(node.args || []).map((a) => ':' + visit(a)).join('')}`;
          case 'Template': {
            const parts = node.cooked || [];
            const exprs = node.expressions || [];
            let text = '`' + (parts[0] || '');
            for (let i = 0; i < exprs.length; i++) {
              text += '${' + visit(exprs[i]) + '}' + (parts[i + 1] || '');
            }
            text += '`';
            return text;
          }
          case 'TaggedTemplate': {
            const parts = node.cooked || [];
            const exprs = node.expressions || [];
            let text = visit(node.func) + '`' + (parts[0] || '');
            for (let i = 0; i < exprs.length; i++) {
              text += '${' + visit(exprs[i]) + '}' + (parts[i + 1] || '');
            }
            text += '`';
            return text;
          }
          case 'Interpolation': {
            const parts = node.parts || [];
            const exprs = node.expressions || [];
            let text = parts[0] || '';
            for (let i = 0; i < exprs.length; i++) {
              text += '${' + visit(exprs[i]) + '}' + (parts[i + 1] || '');
            }
            return text;
          }
          case 'ForOfStatement':
            return `${visit(node.declaration)} of ${visit(node.iterable)}`;
          case 'BindingIdentifier':
            return node.name;
          case 'ArrayBindingPattern':
            return `[${(node.elements || []).map(visit).join(', ')}]`;
          case 'ObjectBindingPattern':
            return `{${(node.keys || []).map((k, i) => `${k}:${visit(node.values[i])}`).join(',')}}`;
          default:
            return '';
        }
      };

      const result = visit(expr);
      return result || undefined;
    } catch {
      return undefined;
    }
  }

  function isAccessMemberAst(ast) {
    if (!ast) return false;
    const kind = ast.$kind || ast.kind || ast.type || (ast.constructor && ast.constructor.name);
    return kind === 'AccessMember' || kind === 'CallMember' || kind === 'AccessKeyed';
  }

  function getFromScope(scope: any, name: any, ancestor?: number) {
    let current = scope || null;
    let steps = typeof ancestor === 'number' ? ancestor : 0;

    while (current && steps > 0) {
      current = current.parent || current.parentScope || current.scope || current.parentContext || null;
      steps -= 1;
    }

    if (!current) return undefined;

    if (current.bindingContext && Object.prototype.hasOwnProperty.call(current.bindingContext, name)) {
      return current.bindingContext[name];
    }

    if (current.overrideContext && Object.prototype.hasOwnProperty.call(current.overrideContext, name)) {
      return current.overrideContext[name];
    }

    if (current.bindingContext && name in current.bindingContext) {
      return current.bindingContext[name];
    }

    if (current.overrideContext && name in current.overrideContext) {
      return current.overrideContext[name];
    }

    if (name in current) {
      return current[name];
    }

    return undefined;
  }

  function evaluateAstNode(expr, scope) {
    try {
      if (!expr) return undefined;
      const kind = expr.$kind || expr.kind || expr.type || (expr.constructor && expr.constructor.name);
      switch (kind) {
        case 'AccessThis':
          return scope && scope.bindingContext ? scope.bindingContext : scope;
        case 'AccessScope':
          return getFromScope(scope, expr.name, expr.ancestor || 0);
        case 'AccessMember': {
          const base = evaluateAstNode(expr.object, scope);
          return base != null ? base[expr.name] : undefined;
        }
        case 'AccessKeyed': {
          const obj = evaluateAstNode(expr.object, scope);
          const key = evaluateAstNode(expr.key, scope);
          return obj != null ? obj[key] : undefined;
        }
        case 'PrimitiveLiteral':
          return expr.value;
        default:
          return undefined;
      }
    } catch {
      return undefined;
    }
  }

  function getBindingDetails(binding) {
    if (!isBindingLike(binding)) {
      return null;
    }

    const expression = extractBindingExpression(binding);
    const details: any = { expression };

    const ast = binding.ast || binding.sourceExpression || null;
    if (isAccessMemberAst(ast)) {
      const scope = binding.scope || binding._scope || binding.$scope || binding.sourceScope || binding.$context || binding.source || null;
      details.member = evaluateAstNode(ast.object || ast.expression || null, scope);
    }

    return details;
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
          debugInfo.type === "boolean")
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


  function findOwningViewOfNode(node) {
    function moveUp(n) {
      let current = n.parentNode;

      if (current) {
        return (
          findComposingView(current) ||
          findSiblingRepeaterView(current) ||
          findImmediateControllerOwningView(current) ||
          moveUp(current)
        );
      }

      return null;
    }

    return (
      attachedOwner(node) ||
      findSiblingRepeaterView(node) ||
      findImmediateControllerOwningView(node) ||
      moveUp(node)
    );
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

  function attachedOwner(node) {
    let ownerView = node.auOwnerView;

    if (ownerView && ownerView.viewFactory) {
      return ownerView;
    }

    return null;
  }

  function nodeIsImmediateChildOfView(view, node) {
    let currentChild = view.firstChild;
    let lastChild = view.lastChild;
    let nextChild;

    while (currentChild) {
      nextChild = currentChild.nextSibling;

      if (currentChild === node) {
        return true;
      }

      if (currentChild === lastChild) {
        break;
      }

      currentChild = nextChild;
    }

    return false;
  }

  function findSiblingRepeaterView(node) {
    if (!node) {
      return null;
    }

    let current = node.nextSibling;

    while (current) {
      if (
        current.nodeType === 8 &&
        current.viewSlot &&
        current.data === "anchor"
      ) {
        let children = current.viewSlot.children;

        for (let i = 0, ii = children.length; i < ii; ++i) {
          let view = children[i];

          if (nodeIsImmediateChildOfView(view, node)) {
            return view;
          }
        }
      }

      current = current.nextSibling;
    }

    return null;
  }

  function findImmediateControllerOwningView(node) {
    let parent = node.parentNode;

    if (
      parent &&
      parent.au &&
      parent.au.controller &&
      parent.au.controller.view &&
      nodeIsImmediateChildOfView(parent.au.controller.view, node)
    ) {
      return parent.au.controller.view;
    }

    return null;
  }

  function findComposingView(node) {
    if (!node) {
      return null;
    }

    if (node.aurelia) {
      return node.aurelia.root.view;
    } else if (attachedOwner(node)) {
      return attachedOwner(node);
    } else if (node.au) {
      var au = node.au;

      if (au.controller) {
        //custom element
        var controller = au.controller;
        var tagName = node.tagName ? node.tagName.toLowerCase() : null;

        if (tagName === "router-view") {
          return controller.viewModel.view;
        } else if (tagName === "compose") {
          return controller.viewModel.currentController.view;
        } else if (controller["with"]) {
          return controller["with"].viewModel.view;
        }
      }
    }

    return null;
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
}
