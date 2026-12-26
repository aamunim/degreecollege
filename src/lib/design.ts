import { useEffect, useSyncExternalStore } from 'react';
import type { Design } from './types';
import { useDoc } from './util';

const KEY = 'college-design';
export const known = (v: unknown): Design => (v === 'arch' || v === 'river' ? v : 'classic');
// Returning visitors get last time's design at once instead of seeing one turn into the other.
let last: Design | undefined;
// The server already wrote the design into the first page; what this browser remembers may be older.
const served = document.documentElement.dataset.design;
try { const saved = localStorage.getItem(KEY); if (saved) last = known(saved); } catch { /* storage blocked */ }
if (served) last = known(served);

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
/** The parts both newer designs share: chips, the week grid, the stepped form and so on. */
export const useRich = () => { const d = useDesign(); return d === 'arch' || d === 'river'; };
