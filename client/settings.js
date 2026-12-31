// Per-browser preferences, shared by the game and its panels.
const KEY = 'manamath-settings';
const DEFAULTS = { pace: 'calm', music: 0.4, sfx: 0.7, quality: null, clean: false };
const listeners = new Set();

let stored = {};
try { stored = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* private window or damaged: defaults */ }

export const settings = {
  ...DEFAULTS,
  ...Object.fromEntries(Object.keys(DEFAULTS).filter((k) => stored[k] !== undefined).map((k) => [k, stored[k]])),
  muted: new Set(Array.isArray(stored.muted) ? stored.muted : []),
  save() {
    const data = Object.fromEntries(Object.keys(DEFAULTS).map((k) => [k, this[k]]));
    try { localStorage.setItem(KEY, JSON.stringify({ ...data, muted: [...this.muted] })); } catch { /* full or blocked */ }
    for (const fn of listeners) fn(this);
  },
  onChange(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
};
settings.quality ??= matchMedia('(pointer: coarse)').matches ? 1 : 2;
