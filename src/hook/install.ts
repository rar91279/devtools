// Page-side devtools hook. This entire module is injected into the inspected
// page (world: MAIN) as a self-contained IIFE bundle; it must not reference
// anything outside the page environment.
import { listen } from './listen';
import { listRegistrations, getByName, protoOf, registeredInstance, resolverInstance } from './di';
import { createPlugins } from './plugins';
import { builtInPlugins } from './plugins/builtins';
import { i18nService } from './plugins/i18n';
import { isValidationController } from './plugins/validation';
import type { PluginKit } from '../hook-plugins/kit';
import { componentName, eventAggregatorOf, isEventAggregator, observerLocatorOf, v1Instance, v1Records, v1Roots, v1TemplateController, v1ViewHolding } from './v1';
import { getAppRecords, getApps } from './apps';
import { readItemTexts } from './item-text';
import { adaptV1Tree, buildTree, buildV1Tree, collectIds, createTreeObserver, dirtyCheckedIds, inactiveIds, innermostViewHolding, markForced, viewsOf, walkControllers, walkRendered, walkV1Controllers } from './tree';
import { createTimeline, pageStillLoading, timelineClock } from './timeline';
import { createErrorLog } from './errors';
import { bindingsOn, buildDataFlow, hostOf, memberSource, parentBinding, v1ControllerOf, watchSource, writerGone, type DataFlowDeps } from './reactivity';
import { createForceBranches } from './force-branches';
import { createPerformanceTrack } from './performance-track';
import { RECORD_ON_START_KEY, type ContentToPageMessage, type ExpandedValue, type PropertySnapshot, type HookBatchMessage, type HookEventKind, type MessagingGroup, type RecordOnStart, type RecordOrigin, type RouteSourceTarget, type ScopeChainTarget } from '../shared/types';
import { trapFirstController, trapV1Aurelia } from './startup';
import { createStream } from './stream';
import { createWatcher } from './watch';
import { createPropertyPaths } from './property-path';
import { createOverlay, elementLabel } from './overlay';
import { definitionInfo } from './definition';
import { lifecycleHookSource } from './lifecycle';
import * as router from './router';
import { createServices } from './services';
import { createResources } from './resources';
import { appStores, createStoreInspector, timelineBufferSize } from './store';
import { createPageLog } from './page-console';
import { createConsoleRefs, isCspBlock } from './console-refs';
import { createConsoleFormatter } from './console-formatter';
import { createPropertyWatch } from './property-watch';
import { isOwnWrite } from './own-write';
import { createBindingOwners } from './binding-owners';
import { createUpdateHighlighter, valueText } from './updates';
import { createProfiler } from './profiler';
import { createMemory } from './memory';
import { createLeakCheck } from './leaks';
import { createPendingActivations } from './pending';
import * as messaging from './messaging';
import { createMessageLog } from './message-log';
import { createExcludeRules } from './exclude-rules';
import { callerStack, createOriginCapture } from './origins';
import { warningText, wrapConsoleWarn } from './warnings';
import { createPatches } from './vm-hooks';
import { hasDevtoolsOptedOut } from '../shared/devtools-optout';
import { slotInfo, slotNode } from './slots';
import { previewValue, toJson } from '../shared/value-preview';
import { sanitizeForTransport, serializePropertyValue } from './sanitize';
import { unparseExpression } from './expression';
import { createDebugValues, notByValue, ValueRange } from './debug-values';
import { createDISnapshots } from './di-snapshot';
import { createTemplateSnapshots } from './template-snapshot';
import { createComponentExtras } from './component-extras';
import { createComponentInfo, detectControllerVersion } from './component-info';
import { createScopeChain, scopeOf } from './scope-chain';
import { installAgentTools, lineOf } from './agent-tools';
import { DETACHED, errorOf, errorText } from './error-text';
import { appFrame, writerFrame } from '../shared/stack';
import { namesSecret, previewHolds } from '../shared/hide-secrets';
import { diffStates } from '../shared/state-diff';
import { unknownElements } from './unknown-elements';
import { getProto, hostedV2, isArray, isAttributeKey, isFunction, ownDesc, viewModelOf } from './natives';

export function install(debugValueLookup: Record<number, any>, pre?: any) {
  const denyListProps = [
    "$controller",
    "$observers",
    "$element",
    "$bindingContext",
  ];
  if (!debugValueLookup) {
    debugValueLookup = {};
  }

  // Per-instance component identity. Definition keys are shared by every
  // instance of a component, so lookups keyed by them always resolve to the
  // first matching instance; instance ids disambiguate repeated components.
  let nextInstanceId = 0;
  const controllerToInstanceId = new WeakMap();
  // ids, never controllers: a view-model must not keep its Aurelia 1 controller alive
  const viewModelToInstanceId = new WeakMap<object, string>();
  const instanceRegistry = new Map();
  // Aurelia 2 clears controller.parent on unbind; Select parent needs it after the component is gone
  const knownParents = new WeakMap();
  const released = new FinalizationRegistry<string>((id) => {
    if (!instanceRegistry.get(id)?.deref()) instanceRegistry.delete(id);
  });

  function getInstanceId(controller) {
    let id = controllerToInstanceId.get(controller);
    if (!id) {
      for (let c = controller; c && c.parent && !knownParents.has(c); c = c.parent) knownParents.set(c, c.parent);
      id = `aui-${++nextInstanceId}`;
      controllerToInstanceId.set(controller, id);
      if (controller.viewModel && typeof controller.viewModel === 'object') viewModelToInstanceId.set(controller.viewModel, id);
      instanceRegistry.set(id, new WeakRef(controller));
      released.register(controller, id);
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
    if (!ref || leakCheck.isHeldOut(instanceId)) return null;
    const controller = isFunction(ref.deref) ? ref.deref() : ref;
    if (!controller) instanceRegistry.delete(instanceId);
    return controller || null;
  }

  // Ids the last tree read listed as cached: deactivated and off the page, but kept to show again, so still inspectable
  let cachedIds = new Set<string>();

  function getControllerByInstanceId(instanceId) {
    const controller = getStoredController(instanceId);
    if (!controller) return null;
    if (cachedIds.has(instanceId)) return controller;
    if ('isActive' in controller) {
      return controller.isActive ? controller : null;
    }
    const host = getControllerHost(controller);
    if (host && host.isConnected === false) {
      return null;
    }
    return controller;
  }

  const appRecords = () => getAppRecords(window, pre);
  const v2Roots = () =>
    appRecords()
      .filter((record) => record.version === 2)
      .map((record) => record.aurelia?.root?.controller)
      .filter(Boolean);
  const timers = {
    setTimeout: (fn: () => void, ms: number) => window.setTimeout(fn, ms),
    clearTimeout: (handle: number) => window.clearTimeout(handle),
  };
  const { readRoot, readInRoot, expandId, changedCollections, dropDeadRoots, dropAllRoots, setValueOnDebugInfo, convertObjectToDebugInfo, getNextDebugId, formatPreview } = createDebugValues({ debugValueLookup, denyListProps });
  // Reading a removed controller through its WeakRef would keep it alive for the garbage collection that follows, so the check's own ids are used
  // shortcut: a removed component that is shown again (cached view) loses its stored values and live watch until it is read again; fine for one check
  const dropRemovedValues = () => {
    const removed = new Set(leakCheck.removedIds());
    dropDeadRoots((root) => !removed.has(root.split('#')[0]));
    removed.forEach((id) => watcher.dropComponent(id));
  };
  const stream = createStream({ post: (batch) => window.postMessage(batch, '*'), now: Date.now, ...timers });
  // Sent outside the stream: the Console or an agent asks, so streaming is usually off
  const postNow = (kind: HookEventKind, payload: unknown = null) => {
    const batch: HookBatchMessage = { source: 'aurelia-devtools-hook', v: 1, events: [{ kind, seq: 0, t: Date.now(), payload }], dropped: 0 };
    window.postMessage(batch, '*');
  };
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
    const records = appRecords();
    return records.length > 0 && !records.some((record) => record.version === 2);
  };
  const profiler = createProfiler({
    now: () => performance.now(),
    timeOrigin: performance.timeOrigin,
    setTimeout: timers.setTimeout,
    roots: v2Roots,
    v1Roots: () => v1Roots(appRecords()),
    page: window,
    ownerOf: (node) => {
      const found = overlay.nearest(node);
      return found ? { componentId: found.id, componentName: componentName(found.controller) } : null;
    },
    isV1: isV1Page,
    getInstanceId,
    componentOf: (binding) => updates.ownerComponent(binding),
    describeBinding: (binding) => updates.describeBinding(binding),
    track,
    cause: () => timeline.cause(),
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
  let agentCalled = false;
  let agentsWanted = false;
  const exclude = createExcludeRules();
  const timeline = createTimeline({
    exclude,
    profiler,
    pending,
    getAppRecords: () => appRecords(),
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
    loading: () => pageStillLoading(pre, document, performance.now()),
    onError: (error, controller) => void errors.record(error, 'lifecycle', { componentId: getInstanceId(controller), componentName: componentName(controller) }),
  });
  timeline.onTreeChanged();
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
    builtIns: () => builtInPlugins(appRecords()),
    recordTimeline: (label, row) => timeline.recordPlugin(label, row),
  });
  let restoreWarn: (() => void) | null = null;
  const unwrapWarn = () => {
    restoreWarn?.();
    restoreWarn = null;
  };
  // console.warn is the page's own unless the warnings layer records
  const configureTimeline = (cfg?: Parameters<typeof timeline.configure>[0]) => {
    const result = timeline.configure(cfg);
    plugins.syncTimeline(timeline.recordsPlugins);
    if (!timeline.recordsWarnings) unwrapWarn();
    else if (!restoreWarn) {
      const restore = wrapConsoleWarn(console, (args) => {
        if (restoreWarn !== restore) return;
        if (hasDevtoolsOptedOut(window)) return unwrapWarn();
        timeline.recordWarning(warningText(args, previewValue), callerStack);
      });
      restoreWarn = restore;
    }
    return result;
  };
  // store actions and messages name their event while DevTools is open; the hook is only installed then
  let devtoolsOpen = true;
  timeline.causes(true);
  // the user's setting and an agent's recording each want updates tracked; only the user's draws and counts
  const tracks = { user: false, outline: true, agent: false };
  const applyTracking = () => {
    const on = tracks.user || tracks.agent;
    timeline.causes(on || devtoolsOpen);
    return updates.enable(on, tracks.user && tracks.outline);
  };
  const updates = createUpdateHighlighter({
    owners: createBindingOwners({ walk: walkControllers }),
    getRoots: v2Roots,
    getV1Roots: () => v1Roots(appRecords()),
    getInstanceId,
    cause: timeline.updateCause,
    // tracked for an agent only, the panel shows no counts
    emit: (kind, payload) => void (tracks.user && stream.emit(kind, payload)),
    raf: (fn) => window.requestAnimationFrame(fn),
    cancelRaf: (handle) => window.cancelAnimationFrame(handle),
    now: () => performance.now(),
    stamp: timelineClock,
    unparse: (ast) => unparseExpression(ast),
    isLive: (id) => !!getControllerByInstanceId(id),
    isV1: isV1Page,
    track,
    secret: () => agent.hideKeys(),
    ...timers,
  });
  const treeObserver = createTreeObserver({
    getRoots: v2Roots,
    getV1Roots: () => {
      if (!isV1Page()) return null;
      const records = appRecords().filter((record) => record.aurelia?.root && record.host);
      return { roots: records.map((record) => record.aurelia.root), hosts: records.map((record) => record.host!) };
    },
    getId: getInstanceId,
    emit: (kind, payload, added) => {
      payload?.removed?.forEach((id) => propertyWatch.dropComponent(id));
      updates.drop(payload?.removed ?? []);
      stream.emit(kind, payload);
      timeline.onTreeChanged(added);
      updates.onTreeChanged(added);
      overlay.onTreeChanged();
      messageLog.treeChanged();
    },
    ...timers,
  });
  const watcher = createWatcher({ getController: getControllerByInstanceId, emit: stream.emit, sanitize: (value) => sanitizeForTransport(value) });
  const resolveEntry = (id: number) => {
    const shown = debugValueLookup[id];
    return shown?.entry ? { owner: shown.instance, key: shown.entry.key } : null;
  };
  const propertyPaths = createPropertyPaths({ getController: getControllerByInstanceId, setPropertyById: watcher.setPropertyById, resolveEntry });
  const pageLog = createPageLog();
  // Aurelia 1 reports a change later, when the writer is off the stack
  const writer = (controller: any, prop: string) => (controller.definition ? writerFrame(callerStack(), prop.split('.').at(-1)!) : undefined);
  const propertyWatch = createPropertyWatch({
    getController: (id) => {
      const [kind, container, ...name] = String(id).split('#');
      return kind === 'service' ? services.target(container, name.join('#')) : getControllerByInstanceId(id);
    },
    isSelfWrite: isOwnWrite,
    locatorOf: (controller) => observerLocatorOf(controller, getByName),
    pageLog,
    writer,
    onChange: timeline.recordChange,
    onStop: (componentId, path, segment) => stream.emit('watch-stopped', { componentId, path, segment }),
  });
  const valueNode = (id: number): Node | null => {
    const value = debugValueLookup[id]?.expandableValue;
    return value instanceof Node && value.isConnected ? value : null;
  };
  const overlay = createOverlay({ getController: getControllerByInstanceId, getStoredController, parentOf: (c) => c.parent ?? knownParents.get(c) ?? null, getInstanceId, emit: stream.emit });
  const services = createServices({
    getAppRecords: () => appRecords(),
    walkControllers,
    getInstanceId,
    getControllerByInstanceId,
    toProperties: (target) => {
      const rows = convertObjectToDebugInfo(target.viewModel).properties;
      propertyWatch.annotate(target, rows);
      return rows;
    },
    di: { listRegistrations, resolverInstance },
  });
  const resources = createResources({ getAppRecords: () => appRecords(), getInstanceId });
  const origins = createOriginCapture({});
  const stores = createStoreInspector({
    getAppRecords: () => appRecords(),
    getByName,
    emit: stream.emit,
    bufferSize: timelineBufferSize(timeline),
    sanitize: (value) => sanitizeForTransport(value),
    pre,
    track,
    origins,
    cause: timeline.actionCause,
  });
  const messageLog = createMessageLog({
    getAppRecords: () => appRecords(),
    getByName,
    protoOf,
    sanitize: (value) => sanitizeForTransport(value),
    now: timelineClock,
    tapPublish: (listener) => timeline.tapPublish(listener),
    subscriptions: pre?.subscriptions,
    origins,
    emit: stream.emit,
    isStreaming: stream.isStreaming,
    childAggregators: () => services.ownInstances(isEventAggregator),
    exclude,
    cause: timeline.actionCause,
    owner: timeline.owner,
  });
  const messagingDeps: messaging.MessagingDeps = {
    log: messageLog,
    getByName,
    unparse: (ast) => unparseExpression(ast),
    owners: createBindingOwners({ walk: walkControllers }),
    getInstanceId,
    origins,
    childAggregators: messageLog.childAggregators,
    childAggregator: (containerId) => services.ownInstance(containerId, isEventAggregator),
  };
  const { extractTemplateSnapshot, extractInterpolationMap, getControllerInstructions } = createTemplateSnapshots({ detectControllerVersion, formatPreview });
  const scopeChain = createScopeChain({
    rowsOf: (values) => convertObjectToDebugInfo(values).properties,
    unparse: (ast) => unparseExpression(ast),
    getInstanceId,
    v1ControllerOf: (viewModel, start) => (start ? v1ControllerOf(viewModel, hostOf(start), dataFlowDeps) : null),
    v1ItemOf: (context, start) => (start ? v1TemplateController(context, hostOf(start), v1Refs) : null),
  });
  // An Elements selection that is not a component: v2 starts in the innermost synthetic view holding the node
  function nodeScopeChain(nodeId: string) {
    // The dom paths start "html > html:nth-of-type(1)", which no selector matches
    const node = document.querySelector(nodeId.split('::')[0].replace(/^html > (?=html)/, ''));
    let element = node;
    while (element && !hostedV2(element) && !v1Refs(element)?.controller) element = element.parentElement;
    if (!node || !element) return { error: 'No Aurelia component holds this element.' };
    const component = hostedV2(element);
    if (!component) {
      const view = v1ViewHolding(node, element, v1Refs);
      // { host } lets the Aurelia 1 lookups walk up from the selected node
      return view ? scopeChain.chainFrom(view.overrideContext, { host: node }, null) : scopeChain.getScopeChain(v1Refs(element).controller, null);
    }
    const innermost = innermostViewHolding(node, component);
    return innermost ? scopeChain.chainFrom(innermost.scope, innermost, null) : scopeChain.getScopeChain(component, null);
  }
  const { getDomPath, createNodeId, findControllerByKey, resolveOverrideContextFromNode, extractControllerInfo: readControllerInfo } = createComponentInfo({
    convertObjectToDebugInfo,
    dataFlowDeps,
    denyListProps,
    errorMessage: errorText,
    extractInterpolationMap,
    getControllerByInstanceId,
    getControllerInstructions,
    getInstanceId,
    getNextDebugId,
    hooks: { getNodeBindingInfo: (node) => hooks.getNodeBindingInfo(node) },
    propertyWatch,
    scopeChain,
    setValueOnDebugInfo,
    v1Refs,
  });
  const forceBranches = createForceBranches({
    getController: getControllerByInstanceId,
    getStoredController,
    bindingOf: (controller, key) => parentBinding(controller, key, dataFlowDeps)?.binding ?? null,
    preview: previewValue,
  });
  // A forced branch whose views do not change brings no tree change, so the badge would wait for the next one
  const forceChanged = <T,>(result: T): T => {
    stream.emit('tree-changed', { added: [], removed: [] });
    return result;
  };
  const extractControllerInfo = (controller) => {
    const info = controller ? readRoot(getInstanceId(controller), () => readControllerInfo(controller)) : null;
    const force = info && forceBranches.info(controller);
    if (force) info.force = force;
    return info;
  };
  createConsoleFormatter({ win: window, idOf: (value) => viewModelToInstanceId.get(value as object), controllerOf: getControllerByInstanceId }).install();
  const consoleRefs = createConsoleRefs({
    win: window,
    getController: getControllerByInstanceId,
    pageLog,
    nearest: overlay.nearest,
    findController: findControllerByKey,
    getInstanceId,
    findByViewModel: (viewModel) => getControllerByInstanceId(viewModelToInstanceId.get(viewModel as object)),
    postInspect: (componentId) => postNow('inspect-request', { componentId }),
    resolveRoot: (target) => {
      switch (target?.kind) {
        case 'component':
        case 'context': {
          const controller = getControllerByInstanceId(target.componentId);
          if (!controller) return { error: 'detached' };
          return { root: target.kind === 'component' ? controller.viewModel : scopeChain.itemContextOf(controller) };
        }
        case 'service':
          return services.serviceRoot(target.containerId, target.name);
        case 'store':
          return stores.storeRoot(target.name, target.index);
        case 'listener': {
          const list = messaging.messagingList(appRecords(), messagingDeps, target.appIndex, target.group, target.name, target.containerId);
          return 'error' in list ? list : { root: list.root.map(messageLog.callbackOf) };
        }
        case 'message':
          return messageLog.payload(target.seq);
        default:
          return { error: 'not-found' };
      }
    },
  });
  const tapRouters = () => router.installRouterTaps(appRecords(), stream.emit, (error, route) => void errors.record(error, 'navigation', {}, route));
  tapRouters();
  const appHandlers = { 'au-started': [] as Array<() => void>, 'aurelia-composed': [] as Array<() => void> };
  const appEvents = Object.keys(appHandlers) as Array<keyof typeof appHandlers>;
  for (const type of appEvents) {
    listen(document, type, () => appHandlers[type].forEach((run) => {
      try {
        run();
      } catch {}
    }), true);
  }
  const onAppEvent = (run: () => void, types = appEvents) => types.forEach((type) => appHandlers[type].push(run));
  onAppEvent(tapRouters);
  // Without the pre-hook, subscribe sites and subscribeOnce callbacks are only known for subscriptions made after this patch
  messageLog.ensurePatched();
  onAppEvent(messageLog.treeChanged);
  onAppEvent(() => messageLog.ensurePatched(), ['au-started']);
  let pageLoadSent = false;
  const sendPageLoad = () => {
    const load = pre?.pageLoad;
    if (pageLoadSent || !load || !stream.isStreaming()) return;
    pageLoadSent = true;
    stream.emit('navigation', router.pageLoadNavigation(load), load.t);
  };
  onAppEvent(sendPageLoad);
  onAppEvent(treeObserver.refresh);
  const applyPerformanceTrack = () => {
    timeline.onTreeChanged();
    if (track.on) stores.attachAll();
  };
  onAppEvent(applyPerformanceTrack);
  onAppEvent(() => updates.onTreeChanged(), ['au-started']);
  const armed: RecordOnStart | undefined = (window as any)[RECORD_ON_START_KEY];
  if (armed) {
    delete (window as any)[RECORD_ON_START_KEY];
    if (armed.layers) {
      configureTimeline({ recording: true, layers: armed.layers, bufferSize: armed.bufferSize });
      messageLog.configure({ recording: true });
    }
    if (armed.profile) profiler.start();
    const untrap = trapFirstController(window, (controller) => {
      timeline.onController(controller);
      profiler.adopt(controller);
    });
    const untrapV1 = armed.profile ? trapV1Aurelia(window, (aurelia) => profiler.adoptV1App(aurelia)) : () => {};
    onAppEvent(() => {
      untrap();
      untrapV1();
      stores.attachAll();
    });
    // an enhance() app, or a page that defines Node.prototype.aurelia, is recorded from the composed root on
    const adoptV1Roots = () => appRecords().forEach((record) => record.version === 1 && profiler.adopt(record.aurelia?.root));
    onAppEvent(adoptV1Roots, ['aurelia-composed']);
  }
  listen(window, 'message', (event: MessageEvent) => {
    const data = event.data as Partial<ContentToPageMessage> | null;
    if (event.source !== window || data?.source !== 'aurelia-devtools-content' || data.type !== 'devtools-closed') return;
    const steps = [
      () => stream.setStreaming(false),
      () => pending.setOn((agentCalled = agentsWanted = false)),
      () => treeObserver.setActive(false),
      () => timeline.configurePerformanceTrack({ enabled: false }),
      () => {
        tracks.user = tracks.agent = false;
        updates.onDevtoolsClosed();
      },
      () => timeline.causes((devtoolsOpen = false)),
      () => origins.set(false),
      () => profiler.drop(),
      () => leakCheck.cancel(true),
      () => forceBranches.restoreAll(),
      () => hooks.configureTimeline({ recording: false }),
      () => agent.provideAgentRecording(),
      () => agent.allowAgentActions(false),
      () => watcher.unwatchAll(),
      () => propertyWatch.clearAll(),
      () => overlay.stopPicker(),
      () => overlay.highlight(null),
      () => messageLog.configure({ recording: false }),
      () => messageLog.follow(false),
      stores.devtoolsClosed,
      dropAllRoots,
    ];
    for (const step of steps) {
      try {
        step();
      } catch {}
    }
  });
  const configurePerformanceTrack = (cfg?: { enabled?: boolean }) => {
    const result = timeline.configurePerformanceTrack(cfg);
    if (track.on) stores.attachAll();
    return result;
  };

  const memory = createMemory({
    records: () => appRecords(),
    win: window,
    preHookTypes: pre?.__au_devtools_prehook__ ? ['au-started', 'au-stopped', 'aurelia-composed', 'DOMContentLoaded'] : undefined,
  });
  // an agent waits here for what the devtools page finds
  const asked: Record<string, Array<(answer?: any) => void>> = {};
  const ASK_MS = 5000;
  // an agent waits here for the step the devtools page runs
  let leakDone: ((result: unknown) => void) | undefined;
  const leakStepped = <T>(result: T): T => {
    leakDone?.(result);
    leakDone = undefined;
    return result;
  };
  const leakCheck = createLeakCheck({
    records: () => appRecords(),
    win: window,
    getInstanceId,
    counts: memory.getMemoryCounts,
    now: Date.now,
    pageLog,
  });

  const routerDeps: router.SnapshotDeps = {
    controllers: () => collectIds(v2Roots(), getInstanceId).controllers,
    getInstanceId,
    sanitize: (value) => sanitizeForTransport(value),
  };
  const { extractDependencies, extractEnhancedDISnapshot } = createDISnapshots({ detectControllerVersion, getInstanceId, overlay, services, errorMessage: errorText });
  const { extractLifecycleHooks, extractComputedProperties, readComputedProperty, extractRouteInfo } = createComponentExtras({ detectControllerVersion, formatPreview, getInstanceId, pre, routerDeps, setValueOnDebugInfo });
  const byKey = <T,>(read: (controller: any) => T) => (componentKey: string) => read(findControllerByKey(componentKey));
  /** A read that throws answers { error } */
  const guarded = <A extends unknown[], T>(read: (...args: A) => T) => (...args: A) => {
    try {
      return read(...args);
    } catch (error) {
      return errorOf(error);
    }
  };
  const hooks = {
    getApps: () => getApps(window, pre, (r, c = r.aurelia?.root) => ({ rootId: (c = c?.controller ?? (c?.behavior && c)) && getInstanceId(c), router: (router.findRouter([r]) as { status?: string }).status != 'no-router', stores: appStores(r, getByName).map(([n]) => n), plugins: builtInPlugins([r]).map((p) => p.label), hydrated: !!c?.ssrScope || undefined })),
    setStreaming: (on: boolean) => {
      const started = !!on && !stream.isStreaming();
      stream.setStreaming(!!on);
      // a surface whose tree read came before the stream started missed the changes in between
      if (started) stream.emit('tree-changed', { added: [], removed: [] });
      pending.setOn(!!on || agentCalled);
      if (on) {
        timeline.causes((devtoolsOpen = true));
        timeline.onTreeChanged();
        messageLog.treeChanged();
      }
      treeObserver.setActive(!!on);
      sendPageLoad();
    },
    watchComponent: (componentId: string, owner?: string) => watcher.watchComponent(componentId, owner),
    unwatchComponent: (componentId: string, owner?: string) => watcher.unwatchComponent(componentId, owner),
    setPropertyById: (componentId: string, name: string, value: unknown) => watcher.setPropertyById(componentId, name, value),
    ...propertyPaths,
    setPropertyWatch: propertyWatch.setPropertyWatch,
    forceBranch: (componentId: string, choice: number | string, byName?: boolean) => forceChanged(forceBranches.force(String(componentId), choice, byName)),
    restoreBranch: (componentId: string) => forceChanged(forceBranches.restore(String(componentId))),
    highlight: overlay.highlight,
    getValueNode: valueNode,
    highlightValue: (id: number | null) => overlay.highlightElement(id == null ? null : valueNode(id)),
    startPicker: overlay.startPicker,
    stopPicker: overlay.stopPicker,
    getPickedComponentId: overlay.getPickedComponentId,
    getComponentHost: overlay.getComponentHost,
    getHostElement: overlay.getHostElement,
    getFrameHosts: overlay.frameHosts,
    getConnectedAncestor: overlay.getConnectedAncestor,
    scrollComponentIntoView: overlay.scrollIntoView,
    getComponentType: overlay.getComponentType,
    getPlugins: plugins.list,
    provideAnswer: (what: string, answer: unknown) => {
      asked[what]?.forEach((done) => done(answer));
      delete asked[what];
    },
    // read-only page access for the on-demand build/hook-plugins.js, so it shares the tree's component ids
    pluginKit: (): PluginKit => ({ appRecords, getInstanceId, listen, record: timeline.recordPlugin, callerStack, componentName, createPatches, elementLabel, eventAggregatorOf, i18nService, isValidationController, namesSecret, previewHolds, registeredInstance, v1Instance, v1Records, v1Roots, valueText, viewsOf, walkRendered, walkV1Controllers }),
    getPluginPanels: plugins.panels,
    getPluginSections: plugins.sections,
    runPluginAction: plugins.runAction,
    editPluginValue: plugins.editValue,
    getOverrideContextForNode: (node) => readRoot('node#context', () => resolveOverrideContextFromNode(node)),
    configureTimeline,
    setExcludeRules: exclude.set,
    getTimeline: timeline.get,
    clearTimeline: () => {
      const result = timeline.clear();
      plugins.syncTimeline(timeline.recordsPlugins, true);
      return result;
    },
    getTimelineTarget: timeline.target,
    getConverterCalls: timeline.converters.read,
    converterCall: timeline.converters.paused,
    configurePerformanceTrack,
    enableUpdateHighlight: guarded((on: boolean, outline?: boolean) => {
      if (!!on !== tracks.user) updates.clearCounts();
      tracks.user = !!on;
      tracks.outline = outline !== false;
      const status = applyTracking();
      return on ? status : { enabled: false, status: 'ok' };
    }),
    getUpdateCounts: updates.counts,
    clearUpdateCounts: updates.clear,
    getUpdateFlashes: updates.flashes,
    getRecentUpdates: (componentId: string) => {
      const recent = updates.recent(componentId);
      return isArray(recent) ? { updates: recent } : recent;
    },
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
    nextLeakCheck: (listeners?: Parameters<typeof leakCheck.next>[0]) => leakStepped(leakCheck.next(listeners)),
    finishLeakCheck: (...args: Parameters<typeof leakCheck.finish>) => leakStepped(leakCheck.finish(...args)),
    collectLeakGarbage: () => {
      dropRemovedValues();
      return leakCheck.collectGarbage();
    },
    cancelLeakCheck: leakCheck.cancel,
    getLeakCheckStatus: leakCheck.status,
    getLeakSource: leakCheck.source,
    getLastLeaks: leakCheck.lastLeaks,
    logLeak: leakCheck.log,
    getErrors: errors.list,
    getErrorCounts: errors.counts,
    getWarningCounts: timeline.warningCounts,
    getUnknownElements: () => unknownElements(v2Roots(), v1Roots(appRecords()), getInstanceId),
    getItemTexts: guarded(() => readItemTexts(v2Roots(), v1Roots(appRecords()), getInstanceId, agent.hideKeys())),
    getDirtyChecked: guarded(() => dirtyCheckedIds(v2Roots(), v1Roots(appRecords()), getInstanceId)),
    clearErrors: errors.clear,
    getRouterSnapshot: () => router.getRouterSnapshot(appRecords(), routerDeps),
    getRouteSource: guarded((routeId: string, target?: RouteSourceTarget) => router.getRouteSource(appRecords(), routerDeps, routeId, target)),
    routerLoad: (path: unknown) => router.routerLoad(appRecords(), path),
    testRoute: (path: unknown) => router.testRoute(appRecords(), path),
    listContainers: services.listContainers,
    listRegistrations: services.listRegistrations,
    getServiceState: (containerId: string, name: string) => readRoot(`service#${containerId}#${name}`, () => services.getServiceState(containerId, name)),
    getServiceSource: services.getServiceSource,
    setServiceProperty: services.setServiceProperty,
    findContainerId: services.findContainerId,
    getRegistrationConsumers: services.getRegistrationConsumers,
    listResources: resources.listResources,
    getResourceSource: resources.getResourceSource,
    getResourceUsage: resources.getResourceUsage,
    getStoreSnapshot: stores.getStoreSnapshot,
    getStoreState: stores.getStoreState,
    storeJumpTo: stores.storeJumpTo,
    storeReset: stores.storeReset,
    storeDispatch: stores.storeDispatch,
    storeImport: stores.storeImport,
    storeEditState: stores.storeEditState,
    storePin: stores.storePin,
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
    getMessageLog: (sinceSeq?: number, all?: boolean) => messageLog.get(sinceSeq, all),
    clearMessageLog: () => messageLog.clear(),
    getMessageJson: (seq) => messageLog.json(seq),
    getMessagingListeners: (appIndex: number, group: MessagingGroup, name: string, containerId?: string) => messaging.readMessagingListeners(appRecords(), messagingDeps, appIndex, group, name, containerId),
    dispatchSignal: (appIndex: number, name: string) => messaging.dispatchSignal(appRecords(), messagingDeps, appIndex, name),
    publishMessage: (appIndex: number, channel: string, json: string, containerId?: string, origin?: RecordOrigin) => messaging.publishMessage(appRecords(), messagingDeps, appIndex, channel, json, containerId, origin),
    getMessagingSource: (appIndex: number, group: MessagingGroup, name: string, index: number, containerId?: string) => messaging.messagingSource(appRecords(), messagingDeps, appIndex, group, name, index, containerId),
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
            tagName: element.tagName.toLowerCase(),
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

          if (parent) {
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
    getComponentTreeV2: guarded((options?: { cached?: boolean }) => {
      treeObserver.flush();
      const cached = options?.cached === true;
      const records = appRecords();
      let tree;
      if (!records.some((record) => record.version === 2) && records.length) {
        const roots = records.map((record) => record.aurelia?.root);
        records.forEach((record, i) => record.host && roots[i]?.behavior && overlay.v1Id(record.host, roots[i]));
        tree = buildV1Tree(roots, getInstanceId, cached) ?? adaptV1Tree(hooks.getComponentTree(), (node) => getInstanceId(node));
      } else {
        tree = buildTree(v2Roots(), getInstanceId, pending.annotate, cached);
      }
      // Only the Components tab passes the option; other tree reads (Profiler, Timeline, search) keep its ids
      if (options) cachedIds = cached && 'apps' in tree ? inactiveIds(tree.apps) : new Set();
      if ('apps' in tree) markForced(tree.apps, forceBranches.forcedIds());
      return tree;
    }),
    getCustomElementInfo: (element, traverse = true) => {
      let customElement;
      let customAttributes = [];

      try {
        while (!customElement && element) {

          // Try Aurelia v2 first
          const auV2 = element["$au"];
          if (auV2) {
            customElement = hostedV2(element);

            // Look for custom attributes with various patterns
            const customAttributeKeys = Object.getOwnPropertyNames(auV2).filter(
              (key) => {
                if (isAttributeKey(key)) {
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
              const tagName = element.tagName?.toLowerCase();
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

    getExpandedDebugValueForId(id: number, again?: boolean) {
      const value = debugValueLookup[id]?.expandableValue;
      const expanded: ExpandedValue | null = expandId(id, again);
      if (expanded && value && typeof value === 'object' && !(value instanceof Node) && !(value instanceof ValueRange)) {
        expanded.preview = previewValue(value);
        propertyWatch.annotateNested(value, expanded.properties);
      }
      return expanded;
    },

    /** The expanded Maps and Sets among `ids` that changed since the previous ask, with their rows as on expand */
    collectionStamps(ids: number[]) {
      return changedCollections(ids).map((change) => {
        if (change.error !== undefined) return change;
        try {
          return { id: change.id, ...this.getExpandedDebugValueForId(change.id) };
        } catch (e) {
          return { id: change.id, error: errorText(e) };
        }
      });
    },

    // The typed path is read like Run would read it; members at its end are listed, never read
    getMemberNames(componentKey: string, path: string[] = []) {
      let value = viewModelOf(findControllerByKey(componentKey));
      try {
        for (const step of path) value = value?.[step];
      } catch {
        return [];
      }
      const members = new Map<string, boolean>();
      for (let target = value == null ? null : Object(value); target && target !== Object.prototype; target = getProto(target)) {
        for (const name of Object.getOwnPropertyNames(target)) {
          if (name === 'constructor' || /^\d+$/.test(name) || members.has(name)) continue;
          const descriptor = ownDesc(target, name)!;
          members.set(name, isFunction(descriptor.value));
        }
      }
      return [...members].map(([name, fn]) => ({ name, fn })).sort((a, b) => a.name.localeCompare(b.name));
    },

    evaluateInComponentContext(componentKey, expression) {
      try {
        const viewModel = viewModelOf(findControllerByKey(componentKey));
        if (!viewModel) {
          return { success: false, error: DETACHED.error };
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
        } else if (isFunction(result)) {
          serializedValue = '[Function: ' + (result.name || 'anonymous') + ']';
          resultType = 'function';
        } else if (typeof result === 'object') {
          serializedValue = sanitizeForTransport(result);
          resultType = isArray(result) ? 'array' : 'object';
        } else {
          serializedValue = notByValue(result) ? previewValue(result) : result;
        }

        return {
          success: true,
          value: serializedValue,
          type: resultType,
        };
      } catch (e) {
        return {
          success: false,
          error: isCspBlock(e) ? 'csp' : errorText(e),
        };
      }
    },

    getNodeBindingInfo: guarded((node: any) => {
      if (!node) return null;
      let element = node.nodeType === 3 ? node.parentElement : node;
      let controller = null;
      while (element && !controller) {
        controller = hostedV2(element) || v1Refs(element)?.controller;
        element = element.parentElement;
      }
      const view = controller && (controller.view || controller.viewModel?.view || controller.viewModel?.$view);
      for (const binding of view?.bindings ?? []) {
        const target = binding?.target || binding?.targetNode;
        const targetsNode = target === node || (node.nodeType === 3 && target === node.parentElement) || target?.contains?.(node) || (node.nodeType === 1 && target?.nodeType === 3 && target.parentElement === node);
        const scope = targetsNode && scopeOf(binding);
        const item = scope && scopeChain.itemContextOfScope(scope, controller);
        if (item) return { overrideContext: readRoot('node#binding', () => convertObjectToDebugInfo(item)) };
      }
      return { overrideContext: null };
    }),

    getLifecycleHooks: byKey(extractLifecycleHooks),
    getLifecycleHookSource: (componentKey: string, hook: string, classIndex?: number) => lifecycleHookSource(findControllerByKey(componentKey), String(hook), classIndex === undefined ? undefined : Number(classIndex)),

    getComputedProperties: (componentKey) => {
      const controller = findControllerByKey(componentKey);
      if (!controller) return [];
      const rows = readRoot(`${getInstanceId(controller)}#computed`, () => extractComputedProperties(controller));
      propertyWatch.annotate(controller, rows);
      return rows;
    },

    readComputed: (componentKey: string, name: string) => {
      const controller = findControllerByKey(componentKey);
      if (!controller) return null;
      const entry = readInRoot(`${getInstanceId(controller)}#computed`, () => readComputedProperty(controller, String(name)));
      if (entry) propertyWatch.annotate(controller, [entry]);
      return entry;
    },

    getDependencies: byKey(extractDependencies),

    getEnhancedDISnapshot: byKey(extractEnhancedDISnapshot),

    getRouteInfo: byKey(extractRouteInfo),

    getDefinition: byKey(definitionInfo),

    getSlotInfo: byKey(slotInfo),
    getSlotNode: (componentKey: string, slotIndex: number) => slotNode(findControllerByKey(componentKey), Number(slotIndex)),

    getDataFlow: guarded((componentId: string, secret: RegExp | null = null) => {
      const controller = getControllerByInstanceId(componentId);
      if (!controller) return { error: `Unknown component ${componentId}` };
      return buildDataFlow(controller, { ...dataFlowDeps, secret });
    }),
    // agent: its rows go again at once, so those of the panel stay
    getScopeChain: guarded((target: ScopeChainTarget, agent?: boolean) => {
      if (target && 'nodeId' in target) return readRoot(`node:${target.nodeId}#scope`, () => nodeScopeChain(String(target.nodeId)));
      const { componentId } = target as { componentId: string };
      const controller = findControllerByKey(componentId);
      if (!controller) return { error: `Unknown component ${componentId}` };
      const id = getInstanceId(controller);
      const chain = readRoot(`${id}#${agent ? 'agent' : 'scope'}`, () => scopeChain.getScopeChain(controller, id));
      if (agent) dropDeadRoots((root) => root !== `${id}#agent`);
      return chain;
    }),
    getMemberSource: (componentId: string, member: string) => memberSource(getControllerByInstanceId(componentId), String(member)),
    getWatchSource: (componentId: string, index: number) => watchSource(getControllerByInstanceId(componentId), Number(index)),

    // Elements selection only: `host` is the containing component's element
    bindingsOn: (node, host) => {
      const controller = hostedV2(host) ?? host?.au?.controller;
      return controller ? bindingsOn(node, controller) : null;
    },

    getTemplateSnapshot: byKey(extractTemplateSnapshot),

    // The Sources pane's paused frame this; a view-model unknown so far (Aurelia 1) gets ids from one tree walk per pause read
    componentIdOf: (target) =>
      target?.$controller ? getInstanceId(target.$controller)
        : target instanceof Object && target !== window && !target.nodeType ? viewModelToInstanceId.get(target) ?? (appRecords().some((record) => record.version === 1) ? (hooks.getComponentTreeV2(), viewModelToInstanceId.get(target)) : null) ?? null
        : null,

    getComponentByKey: (componentKey) => {
      const controller = findControllerByKey(componentKey);
      if (!controller) return null;
      return extractControllerInfo(controller);
    },

    getPropertySnapshot: (componentKey: string): PropertySnapshot | null => {
      const controller = findControllerByKey(componentKey);
      if (!controller) return null;
      const info = extractControllerInfo(controller);
      if (!info) return null;
      // p.value of an object row is already its preview text, so the row's own type is kept
      const rows = (list) => (list || []).map((p) => ({ name: p.name, ...serializePropertyValue(p.value), ...(p.type && { type: p.type }) }));
      return { componentKey, bindables: rows(info.bindables), properties: rows(info.properties), timestamp: Date.now() };
    },
  };

  const agent = installAgentTools(window, { tree: () => hooks.getComponentTreeV2(), state: hooks.getPropertySnapshot, timeline: () => timeline.get(), set: hooks.setPropertyById, vm: (id) => getControllerByInstanceId(id)?.viewModel, tracking: updates.tracking, nearest: overlay.nearest, name: componentName, hooks,
    pageHook: () => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__,
    wantAgents: () => {
      agentsWanted = true;
      postNow('agents-wanted');
    },
    reload: () => postNow('agents-reload'),
    recorded: () => postNow('agents-recorded'),
    leakStep: (step, done) => {
      leakDone = done;
      postNow(`agents-leak-${step}`);
    },
    followActivations: () => {
      agentCalled = true;
      if (!pending.on) pending.setOn(true);
    },
    track: (on) => {
      if (tracks.agent === on) return;
      tracks.agent = on;
      applyTracking();
    },
    ask: (what) => new Promise((done) => {
      (asked[what] ??= []).push(done);
      setTimeout(done, ASK_MS);
      postNow('agents-ask', what);
    }),
    parts: { appFrame, diffStates, lineOf, namesSecret, storeRoot: stores.storeRoot },
    follow: (on) => {
      if (on) stores.attachAll(true);
      return messageLog.follow(on);
    },
    watching: propertyWatch.following,
    watch: (id, path, off) => {
      if (!id || !path) return void propertyWatch.unfollow();
      const name = componentName(getControllerByInstanceId(id));
      if (exclude.timeline({ layer: 'events', title: `${name}.${path}`, componentName: name })) return { error: `The user excluded ${path} or its component from the Timeline, so it cannot be watched.` };
      return propertyWatch.follow(id, path.split('.'), (controller, prop, oldValue, newValue, observer) => {
        const gone = writerGone(controller, prop, newValue, observer, dataFlowDeps);
        const stack = callerStack(10);
        timeline.recordChange(controller, prop, oldValue, newValue, gone ? null : writer(controller, prop)?.site, { stack: gone ? '' : stack || undefined });
      }, off);
    },
  });
  // The devtools page proves versions only for a started app
  onAppEvent(() => agentsWanted && postNow('agents-wanted'));
  Object.assign(hooks, agent, {
    // the item texts of the shown tree follow the new keys
    setHideKeys: (text: string) => forceChanged(agent.setHideKeys(text)),
  });
  if (armed?.agent) {
    agent.configureTimeline({ recording: true, agent: true });
    agent.startProfiling(true, true);
  }

  return { hooks, debugValueLookup };
}
