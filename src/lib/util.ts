import { useCallback, useEffect, useState } from 'react';
import { activeLang, tr } from './i18n';
import { defaultSettings } from './seed';
import { store, type Filter } from './store';
import type { Col, Collections, Session, SeoLook } from './types';

const BN = '০১২৩৪৫৬৭৮৯';
export const bnNum = (v: string | number) => String(v).replace(/\d/g, (d) => BN[+d]);
/** Digits in the visitor's language. */
export const num = (v: string | number) => (activeLang() === 'en' ? String(v) : bnNum(v));
/** People type Bangla digits; phone numbers, rolls and GPAs are stored in English ones. */
export const en = (v: string) => v.replace(/[০-৯]/g, (d) => String(BN.indexOf(d))).trim();

const MONTHS = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];
const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const dateParts = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split('-');
  return { day: d ? num(+d) : '', month: (activeLang() === 'en' ? MONTHS_EN : MONTHS)[+m - 1] ?? '', year: num(y) };
};
export const fmtDate = (iso: string) => {
  const { day, month, year } = dateParts(iso);
  return `${day} ${month} ${year}`.trim();
};
/** For papers that are always in Bangla. */
export const bnDate = (iso: string) => { const [y, m, d] = iso.split('-'); return `${bnNum(+d)} ${MONTHS[+m - 1]} ${bnNum(y)}`; };
export const WEEKDAYS = ['রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার'];
export const weekday = () => tr(WEEKDAYS[new Date().getDay()]);
export const today = () => new Date().toLocaleDateString('en-CA');
export const isNew = (iso: string) => {
  const age = Date.now() - new Date(iso).getTime();
  return age >= 0 && age < 7 * 864e5;
};
export const byDate = (a: { date: string }, b: { date: string }) => b.date.localeCompare(a.date);
export const byOrder = (a: { order: number }, b: { order: number }) => a.order - b.order;
/** Where a dated item stands today: waiting for its day, on the site, or past its last day. */
export type Phase = 'scheduled' | 'live' | 'ended';
export const phase = (from?: string, until?: string): Phase => (from && from > today() ? 'scheduled' : until && until < today() ? 'ended' : 'live');
export const isPublished = (n: { date: string }) => n.date <= today();
export const isCurrent = (n: { date: string; until?: string }) => phase(n.date, n.until) === 'live';
export const slideOn = (s: { on?: boolean; from?: string; until?: string }) => s.on !== false && phase(s.from, s.until) === 'live';
export const daysUntil = (iso: string) => Math.round((Date.parse(iso) - Date.parse(today())) / 864e5);
export const sizeText = (bytes = 0) => (bytes < 1e6 ? `${num(Math.max(1, Math.round(bytes / 1024)))} KB` : `${num((bytes / 1048576).toFixed(1))} MB`);
export const STATUS = { pending: 'অপেক্ষমাণ', approved: 'অনুমোদিত', rejected: 'বাতিল' };

const cache = new Map<string, Promise<unknown>>();
export const clearCache = () => cache.clear();
const watchers = new Set<(col: string) => void>();
/** Call after changing a collection: every list, count or document of it on screen loads again. */
export function refresh(col: Col) {
  for (const k of cache.keys()) if (k.startsWith(`${col}/`)) cache.delete(k);
  watchers.forEach((w) => w(col));
}

/** An empty key loads nothing. */
function useCached<T>(key: string, load: () => Promise<T>) {
  const [state, setState] = useState<{ key: string; data?: T; error?: boolean }>({ key });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!key) return;
    let live = true;
    if (!cache.has(key)) cache.set(key, load());
    (cache.get(key) as Promise<T>).then(
      (data) => live && setState({ key, data }),
      () => {
        cache.delete(key);
        if (live) setState({ key, error: true });
      },
    );
    return () => {
      live = false;
    };
  }, [key, tick]);
  const col = key.split('/')[0];
  useEffect(() => {
    const watch = (changed: string) => { if (changed === col) setTick((t) => t + 1); };
    watchers.add(watch);
    return () => { watchers.delete(watch); };
  }, [col]);
  const reload = useCallback(() => refresh(col as Col), [col]);
  const current = state.key === key ? state : { data: undefined, error: undefined };
  return { data: current.data, error: current.error, reload };
}
/** Pass null as the filter to skip loading. */
export const useList = <C extends Col>(col: C, filter?: Filter | null) =>
  useCached<Collections[C][]>(filter === null ? '' : `${col}/${JSON.stringify(filter ?? {})}`, () => store.list(col, filter ?? {}));
export const useCount = (col: Col, filter?: Filter | null) => useCached(filter === null ? '' : `${col}/count/${JSON.stringify(filter ?? {})}`, () => store.count(col, filter ?? {})).data;
/** An empty id loads nothing. */
export const useDoc = <C extends Col>(col: C, id: string) =>
  useCached<Collections[C] | null>(id && `${col}//${id}`, () => store.get(col, id));
/** The end of an item's address: the readable one when it has it. */
export const keyOf = (r: { id: string; slug?: string }) => r.slug || r.id;
/** An item by either of its addresses. Ids made by the database have capitals, readable addresses never do. */
export const useItem = <C extends 'notices' | 'news' | 'pages'>(col: C, key: string) =>
  useCached<Collections[C] | null>(key && `${col}//at/${key}`, async () => {
    const [own, named] = await Promise.all([store.get(col, key), /[A-Z]/.test(key) ? [] : store.list(col, { where: ['slug', key], limit: 1 })]);
    return own ?? named[0] ?? null;
  });
export const useSeo = () => { const q = useDoc('settings', 'seo'); return { ...q, look: (q.data ?? {}) as unknown as SeoLook }; };
// What the college had set last time, so that a reload does not show the samples while the real ones load.
const SITE = 'college-site';
let lastSite: Partial<Collections['settings']> | null | undefined;
try { lastSite = JSON.parse(localStorage.getItem(SITE) ?? 'null'); } catch { /* storage blocked */ }
/** A first visitor sees no sample numbers while the real ones load. */
const unknown = store.demo ? {} : { phone: '', whatsapp: '', email: '', address: '', established: '', eiin: '' };
export function useSettings(): Collections['settings'] {
  const { data } = useDoc('settings', 'site');
  useEffect(() => {
    if (!data || data === lastSite) return;
    lastSite = data;
    try { localStorage.setItem(SITE, JSON.stringify(data)); } catch { /* loaded anew next time */ }
  }, [data]);
  return { ...defaultSettings, ...(data === undefined ? lastSite ?? unknown : data) };
}

let signedIn = false;
export function useSession() {
  const [session, setSession] = useState<Session | null | undefined>();
  // A visitor without an account keeps what is already on its way; anything else may not outlive a change of account.
  useEffect(() => store.onSession((s) => { if (s || signedIn) clearCache(); signedIn = Boolean(s); setSession(s); }), []);
  return session;
}

/** Counts a notice or news item once per browser session, then lets lists fetch the new number. */
/** Once per browser session for each address, so a reload does not count again. */
export function noteMissing(key: string, path: string) {
  try { if (sessionStorage.getItem(`missing-${key}`)) return; sessionStorage.setItem(`missing-${key}`, '1'); } catch { /* counted each time then */ }
  store.noteMissing(key, path.slice(0, 200), today()).catch(() => {}); // Never in the visitor's way.
}
const seen = new Set<string>();
export async function countView(col: 'notices' | 'news', id: string) {
  const key = `seen-${id}`;
  try {
    if (sessionStorage.getItem(key)) return false;
    sessionStorage.setItem(key, '1');
  } catch {
    if (seen.has(id)) return false; // storage blocked: remember until reload
  }
  seen.add(id);
  await store.countView(col, id);
  for (const k of cache.keys()) if (k.startsWith(`${col}/`)) cache.delete(k);
  return true;
}

/**
 * Full-size photos sit in their own collection so lists only download thumbnails.
 * A photo document never changes (a new upload gets a new id), so the browser keeps a copy.
 */
async function fullPhoto(id: string) {
  const key = `/__photo/${id}`;
  const saved = 'caches' in window ? await caches.open('photos').catch(() => null) : null;
  const hit = await saved?.match(key);
  if (hit) return hit.text();
  const image = (await store.get('photos', id))?.image ?? '';
  if (image) await saved?.put(key, new Response(image)).catch(() => {});
  return image;
}
/** The full photo once loaded, its thumbnail until then. */
export const useFullPhoto = (p?: { photoId?: string; image: string }) =>
  useCached(`photo/${p?.photoId ?? ''}`, async () => (p?.photoId ? fullPhoto(p.photoId) : '')).data || p?.image;

/** Photos are stored inside Firestore documents (max 1 MB), so shrink them first. */
export async function shrinkImage(file: File, side: number, maxChars: number, png = false) {
  const img = await createImageBitmap(file);
  let scale = Math.min(1, side / Math.max(img.width, img.height));
  for (;;) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext('2d')!;
    if (!png) { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height); }
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const url = png ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.78);
    if (url.length <= maxChars) return url;
    scale *= 0.8;
  }
}

/** A phone number we can really dial, or '' for blanks and placeholders like 01XXXXXXXXX. */
export const dialable = (raw = '') => {
  const plain = en(raw).replace(/[\s()-]/g, '');
  return /^\+?\d{6,15}$/.test(plain) ? plain : '';
};
/** WhatsApp links need the country code without a plus. */
export const whatsappLink = (raw = '') => {
  const plain = dialable(raw).replace(/^\+/, '').replace(/^00/, '');
  return plain && `https://wa.me/${plain.startsWith('0') ? `88${plain}` : plain}`;
};
