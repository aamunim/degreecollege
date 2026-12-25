import { useEffect, useSyncExternalStore } from 'react';
import type { Design } from './types';
import { useDoc } from './util';

const KEY = 'college-design';
const known = (v: unknown): Design => (v === 'arch' ? 'arch' : 'classic');
// Returning visitors get last time's design at once instead of seeing one turn into the other.
let last: Design | undefined;
try { const saved = localStorage.getItem(KEY); if (saved) last = known(saved); } catch { /* storage blocked */ }

/** A design an admin is trying out. Only this browser tab sees it, until it is reloaded. */
let trial: Design | null = null;
const listeners = new Set<() => void>();
export function setTrial(design: Design | null) { trial = design; listeners.forEach((l) => l()); }
export const useTrial = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => trial);

/** The design chosen in the admin panel; undefined only while a first-time visitor's settings load. */
export function useDesign(): Design | undefined {
  const { data, error } = useDoc('settings', 'site');
  const chosen = data === undefined ? undefined : known(data?.design);
  useEffect(() => {
    if (!chosen) return;
    last = chosen;
    try { localStorage.setItem(KEY, chosen); } catch { /* asked again next time */ }
  }, [chosen]);
  return useTrial() ?? chosen ?? last ?? (error ? 'classic' : undefined);
}
