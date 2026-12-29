import type { AgentToolDeps, Judgement } from '../hook/agent-tools';
import { filled } from './answer';
import { joined } from '../shared/notation';
import { KEPT_TEXT, STEP_TEXT, growthLines, noLeaksText, noReasonText } from '../shared/leak-text';
import type { HookCallError, LeakCheckStatus, LeakReport } from '../shared/types';

// the garbage collection of a large page takes seconds
const WAIT_MS = 30_000;
const DUE = { off: 'start', 'first-trip': 'next', 'second-trip': 'finish' };
// the client keeps an element of a call or an answer, and with it the component
const KEEP = 'Until finish, do not call aurelia_component_state or aurelia_component_for_element on the view you check.';
const error = (text: string): HookCallError => ({ error: text });

const devtools = (deps: AgentToolDeps, step: 'next' | 'finish') => new Promise<any>((done) => {
  const timer = setTimeout(() => done(undefined), WAIT_MS);
  deps.leakStep(step, (result) => {
    clearTimeout(timer);
    done(result);
  });
});

function found({ parts }: AgentToolDeps, { gc, leaked, kept, before, after }: LeakReport) {
  const growth = growthLines(before, after, leaked);
  return {
    leaked: leaked.map(({ name, className, count, reasons }) => ({ name, className, count, reasons: reasons.length ? reasons.map(parts.reasonText) : [noReasonText()] })),
    growth: filled(growth),
    kept: filled(kept),
    note: joined([
      !leaked.length && noLeaksText(growth),
      kept.length && `kept: ${KEPT_TEXT}`,
      gc === 'none' && 'Chrome ran no full garbage collection, so a listed component may still go.',
    ], ' ') || undefined,
  };
}

/** Check for leaks of the Memory tab, step by step */
export const memory: Judgement['memory'] = async (deps, action) => {
  const { startLeakCheck, cancelLeakCheck, getLeakCheckStatus } = deps.hooks;
  const { step, agent }: LeakCheckStatus = getLeakCheckStatus();
  if (step !== 'off' && !agent) return error('The user is checking for leaks in the Memory tab. Wait until that check has ended.');
  if (action === 'start') {
    if ((globalThis as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__?.getCreations?.(false).on) return error('The user is recording creations in the Memory tab. Stop recording creations first.');
    const started = startLeakCheck(true);
    return started.error ? started : { note: `${STEP_TEXT[2]} Then call next. ${KEEP}` };
  }
  if (action === 'cancel' && agent) return cancelLeakCheck(true);
  if (action !== DUE[step]) return error(`Not now. Call aurelia_memory ${DUE[step]} first.`);
  const result = await devtools(deps, action as 'next' | 'finish');
  if (!result || result.error) return result;
  return action === 'next' ? { note: `${STEP_TEXT[3]} Then call finish. ${KEEP}` } : found(deps, result);
};
