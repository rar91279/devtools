// getEventListeners and queryObjects are Command Line API functions, available to inspectedWindow.eval only
export const LISTENERS = "typeof getEventListeners === 'function' ? { window: getEventListeners(window), document: getEventListeners(document) } : undefined";
export const LEAK_NEXT = `(() => { try { const h = globalThis.__AURELIA_DEVTOOLS_GLOBAL_HOOK__; if (!h || typeof h.nextLeakCheck !== 'function') return null; return h.nextLeakCheck(${LISTENERS}); } catch (e) { return { error: String((e && e.message) || e) }; } })()`;
// queryObjects() forces a full garbage collection; false where the Command Line API is missing
export const COLLECT_GARBAGE = "typeof queryObjects === 'function' ? (queryObjects(function AureliaDevtoolsGc() {}), true) : false";
// The full garbage collection runs first, so the hook reads its weak references after it
const LEAK_FINISH = `(() => { try { const h = globalThis.__AURELIA_DEVTOOLS_GLOBAL_HOOK__; if (!h || typeof h.finishLeakCheck !== 'function') return null; const gc = typeof queryObjects === 'function'; if (gc) queryObjects(function AureliaDevtoolsGc() {}); return h.finishLeakCheck(gc, ${LISTENERS}, typeof $0 === 'undefined' ? undefined : $0); } catch (e) { return { error: String((e && e.message) || e) }; } })()`;

const GC_ROUNDS = 5;

/** The last step of Check for leaks; each round is its own eval, because a weak reference that was read stays until the eval ends */
export async function finishLeaks<T>(collect: () => Promise<unknown>, run: (code: string) => Promise<T>): Promise<T> {
  // queryObjects alone leaves removed components alive; short-lived allocations in the page make Chrome collect them
  let left = true;
  for (let round = 0; left && round < GC_ROUNDS; round++) left = Number(await collect()) > 0;
  if (left) {
    await run(COLLECT_GARBAGE);
    await collect();
  }
  return run(LEAK_FINISH);
}
