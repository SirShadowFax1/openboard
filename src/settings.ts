import { DEFAULT_TIME_CONTROL } from './config/timeControls';

export interface Settings {
  sound: boolean;
  view: '3d' | '2d';
  animations: boolean;
  autoFlip: boolean;
  // 'never' after the player chooses to keep 3D when asked about frame rate.
  fpsPrompt: 'ask' | 'never';
  timeControl: string;
}

const KEY = 'openboard.settings';

const defaults: Settings = {
  sound: true,
  view: '3d',
  animations: true,
  autoFlip: false,
  fpsPrompt: 'ask',
  timeControl: DEFAULT_TIME_CONTROL,
};

function load(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...defaults, ...(JSON.parse(raw) as Partial<Settings>) };
  } catch {
    // Storage blocked or bad JSON. Use defaults.
  }
  return { ...defaults };
}

let current = load();
const listeners = new Set<(s: Settings) => void>();

export function getSettings(): Readonly<Settings> {
  return current;
}

export function updateSettings(patch: Partial<Settings>) {
  current = { ...current, ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    // Not saved. The change still applies for this visit.
  }
  for (const fn of listeners) fn(current);
}

export function onSettings(fn: (s: Settings) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// ?reduceMotion in dev simulates the system setting.
export const prefersReducedMotion = () =>
  (import.meta.env.DEV && new URLSearchParams(location.search).has('reduceMotion')) ||
  (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
