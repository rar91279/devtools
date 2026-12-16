import type { DetectionSnapshot } from './sidebar-debug-host';
import type { NoticeState } from './components/state-notice';

export type DetectionState = 'checking' | 'detected' | 'not-found' | 'disabled';
export type GlobalNotice = Extract<NoticeState, 'invalidated' | 'disabled' | 'not-found-reload' | 'not-found' | 'detecting'>;

const CHECKING_NOTICE_DELAY_MS = 300;

export class DetectionStatus {
  state: DetectionState = 'checking';
  version: number | null = null;
  hasPreHook = false;
  hookBuild: string | true | null = null;
  invalidated = false;
  checkingDelayElapsed = false;

  private timer: ReturnType<typeof setTimeout> | null = null;

  update(snapshot: DetectionSnapshot): void {
    this.hasPreHook = snapshot.hasPreHook === true;
    this.hookBuild = snapshot.hookBuild ?? null;
    const state = snapshot.state;
    const was = this.state;
    this.state = state === 'detected' || state === 'disabled' || state === 'not-found' ? state : 'checking';
    this.version = this.state === 'detected' ? snapshot.version : this.state === 'checking' ? this.version : null;
    if (this.state !== 'checking') this.stop();
    else if (was !== 'checking') {
      this.checkingDelayElapsed = false;
      this.start();
    }
  }

  start(): void {
    if (this.state !== 'checking') return;
    this.stop();
    this.timer = setTimeout(() => {
      this.timer = null;
      this.checkingDelayElapsed = true;
    }, CHECKING_NOTICE_DELAY_MS);
  }

  stop(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  get isDetected(): boolean {
    return !this.invalidated && this.state === 'detected';
  }

  get staleHook(): boolean {
    return this.isDetected && this.hookBuild !== null && this.hookBuild !== __HOOK_BUILD__;
  }

  get notice(): GlobalNotice | null {
    if (this.invalidated) return 'invalidated';
    switch (this.state) {
      case 'disabled':
        return 'disabled';
      case 'not-found':
        return this.hasPreHook ? 'not-found' : 'not-found-reload';
      case 'checking':
        return this.checkingDelayElapsed ? 'detecting' : null;
      default:
        return null;
    }
  }
}
