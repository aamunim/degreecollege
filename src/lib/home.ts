import { useEffect, useSyncExternalStore } from 'react';
import type { Lang } from './i18n';
import { showLang } from './i18n';
import type { Design, HomeButton, HomeLayout, HomePart } from './types';
import { phase, useSettings } from './util';

/** The parts the home page is made of, in their original order. */
export const PARTS = ['buttons', 'notices', 'principal', 'courses', 'apply', 'teachers', 'news', 'gallery', 'corner'] as const;
export type PartId = (typeof PARTS)[number];
export const MAX_BUTTONS = 8;
export const MAX_OWN = 6;

const button = (id: string, name: string, to: string, icon: string): HomeButton => ({ id, name, to, icon });
/** What visitors see until an admin arranges the page. */
export const original = (design: Design): HomeLayout => ({
  ticker: true,
  buttons: [{ ...button('admission', 'ভর্তির আবেদন', '/admission', 'form'), gold: design !== 'classic' }, button('result', 'আমার ফলাফল', '/student', 'award'),
    button('routine', 'ক্লাস রুটিন', '/routine', 'calendar'), button('syllabus', 'সিলেবাস', '/files/syllabus', 'book'),
    button('exam', 'পরীক্ষার রুটিন', '/files/exam', 'exam'), button('teachers', 'শিক্ষকমন্ডলী', '/people/teacher', 'person')],
  parts: PARTS.map((id) => ({ id })),
});
/** A saved arrangement, with any part the site has gained since then at the end. */
export function arranged(saved: HomeLayout | undefined, design: Design): HomeLayout {
  if (!saved) return original(design);
  const parts = saved.parts.filter((p) => p.own || (PARTS as readonly string[]).includes(p.id));
  return { ...saved, parts: [...parts, ...PARTS.filter((id) => !parts.some((p) => p.id === id)).map((id) => ({ id }))] };
}

/** Links an admin may set: a page of the site, a web address or a phone number. Nothing else is ever opened. */
export const goodLink = (to = '') => /^(\/(?!\/)|https?:\/\/[^\s]+$|tel:\+?\d{3,15}$)/.test(to);
export const buttonOn = (b: HomeButton) => b.on !== false && phase(b.from, b.till) === 'live' && goodLink(b.to);
/** The button for applying is golden only while applications are open. */
export const isGold = (b: HomeButton, open: boolean) => Boolean(b.gold) && (b.to !== '/admission' || open);
/** How many of a row of six columns each small-screen button takes, so that the last row is always full. */
export function spans(n: number): number[] {
  if (n < 2) return [6];
  const wide = n === 2 ? 2 : n % 3 === 0 ? 0 : n % 3 === 1 ? 4 : 2;
  return Array.from({ length: n }, (_, k) => (k < n - wide ? 2 : 3));
}

// The admin panel shows the real page in a frame and tells it what to draw. Only a page of this same site is listened to.
export type ToFrame = { home?: HomeLayout; lang?: Lang; show?: string };
export type FromFrame = { from: 'home-frame'; ready?: true; pick?: string };
export const framed = window.parent !== window && new URLSearchParams(window.location.search).get('preview') === 'home';
let draft: HomeLayout | null = null;
const listeners = new Set<() => void>();
const tell = (m: Omit<FromFrame, 'from'>) => window.parent.postMessage({ from: 'home-frame', ...m }, window.location.origin);
if (framed) {
  window.addEventListener('message', (e) => {
    if (e.origin !== window.location.origin || e.source !== window.parent) return;
    const { home, lang, show } = e.data as ToFrame;
    if (home) { draft = home; listeners.forEach((l) => l()); }
    if (lang) showLang(lang);
    if (show) setTimeout(() => {
      const part = document.querySelector<HTMLElement>(`[data-part="${CSS.escape(show)}"]`);
      if (!part) return;
      const box = part.getBoundingClientRect();
      window.scrollTo({ top: window.scrollY + box.top - Math.max(80, (window.innerHeight - box.height) / 2), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      part.classList.remove('shown'); void part.offsetWidth; part.classList.add('shown');
    }, 60);
  });
  // A press chooses the part; nothing in the frame leads anywhere.
  window.addEventListener('click', (e) => {
    e.preventDefault(); e.stopPropagation();
    const pick = (e.target as Element).closest<HTMLElement>('[data-part], [data-pick]')?.dataset;
    if (pick) tell({ pick: pick.part ?? pick.pick });
  }, true);
}

export function useHome(design: Design): { ticker: boolean; buttons: HomeButton[]; parts: HomePart[] } {
  const saved = useSettings().home;
  const trial = useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, () => draft);
  useEffect(() => { if (framed) tell({ ready: true }); }, []);
  const home = arranged(trial ?? saved, design);
  return { ticker: home.ticker !== false, buttons: home.buttons.filter(buttonOn).slice(0, MAX_BUTTONS), parts: home.parts.filter((p) => p.on !== false) };
}
