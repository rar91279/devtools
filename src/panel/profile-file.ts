import type { ProfileSnapshotV3, SavedProfile } from '../shared/types';

export const MAX_PROFILE_BYTES = 20 * 1024 * 1024;
export const NOT_A_PROFILE = 'This file is not an Aurelia DevTools profile.';
export const NEWER_FILE = 'This profile was saved by a newer version of the extension.';
export const TOO_LARGE = 'This file is larger than 20 MB.';

const two = (n: number): string => String(n).padStart(2, '0');
const day = (d: Date): string => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replaceAll(':', '-') || 'page';
  } catch {
    return 'page';
  }
}

export function profileFileName(url: string, at: Date): string {
  return `aurelia-profile-${hostOf(url)}-${day(at)}-${two(at.getHours())}${two(at.getMinutes())}.json`;
}

export function savedAtText(savedAt: string): string {
  const at = new Date(savedAt);
  return Number.isNaN(at.getTime()) ? savedAt : `${day(at)} ${two(at.getHours())}:${two(at.getMinutes())}`;
}

export function saveProfileFile(profile: ProfileSnapshotV3, page: SavedProfile['page'], at: Date): string {
  const saved: SavedProfile = { format: 'aurelia-devtools-profile', version: 1, savedAt: at.toISOString(), page, profile };
  return JSON.stringify(saved, null, 2);
}

export function parseProfileFile(text: string, bytes = 0): SavedProfile | { error: string } {
  if (bytes > MAX_PROFILE_BYTES) return { error: TOO_LARGE };
  let saved: Partial<SavedProfile> | null;
  try {
    saved = JSON.parse(text);
  } catch {
    return { error: NOT_A_PROFILE };
  }
  if (!saved || saved.format !== 'aurelia-devtools-profile') return { error: NOT_A_PROFILE };
  if (typeof saved.version === 'number' && saved.version > 1) return { error: NEWER_FILE };
  const profile = saved.profile;
  if (profile?.version !== 3 || !Array.isArray(profile.activities) || !Array.isArray(profile.otherRequests)) return { error: NOT_A_PROFILE };
  return { format: saved.format, version: 1, savedAt: String(saved.savedAt ?? ''), page: { url: String(saved.page?.url ?? ''), aureliaVersion: saved.page?.aureliaVersion ?? null }, profile };
}
