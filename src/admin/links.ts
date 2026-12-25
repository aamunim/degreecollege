import { addressKey, SECTIONS } from '../../api/_text.js';
import { store } from '../lib/store';
import type { Notice, Redirect } from '../lib/types';
import { isPublished, keyOf, refresh } from '../lib/util';

type Any = { id: string; slug?: string; title: string; body: string; date?: string };
export type Sets = Record<'notices' | 'news' | 'page', Any[]>;

/** After an address changed: the old one leads to the new one, and so do older ones that led to the old. */
export async function moved(base: string, was: string, now: string) {
  const at = (slug: string) => (slug ? `${base.slice(0, base.lastIndexOf('/'))}/${slug}` : base);
  const to = at(now), old = at(was);
  const earlier = was ? (await store.list('redirects', { where: ['to', old] })).filter((r) => r.id !== addressKey(to)) : [];
  await store.saveMany('redirects', [...earlier.map((r) => ({ id: r.id, to })), ...(was ? [{ id: addressKey(old), from: old, to, auto: true }] : [])]);
  // The new address is a real page again if it was once an old one.
  await store.remove('redirects', addressKey(to));
  refresh('redirects');
}
/** Tells Bing about a new or changed item. Failing is harmless: search engines come by themselves too. */
export function announce(col: string, id: string, date: string) {
  const part = ({ notices: 'notices', news: 'news', pages: 'page' } as Record<string, string>)[col];
  if (store.demo || !part || !isPublished({ date })) return;
  void fetch(`/api/ping?col=${part}&id=${encodeURIComponent(id)}`, { method: 'POST' }).catch(() => {});
}

const COMMON = new Set(['এবং', 'জন্য', 'থেকে', 'করা', 'করে', 'হবে', 'হয়েছে', 'প্রসঙ্গে', 'সংক্রান্ত', 'নোটিশ', 'বিজ্ঞপ্তি', 'কলেজ', 'কলেজের', 'তারিখ', 'সকল', 'এই', 'একটি', 'আগামী', 'the', 'and', 'for', 'notice'].map((w) => w.normalize('NFC')));
/** Words by their first letters: Bangla endings change (ভর্তি, ভর্তির). */
const stems = (text: string) => new Set((text.normalize('NFC').toLowerCase().match(/[\p{L}\p{M}]+/gu) ?? []).filter((w) => w.length > 2 && !COMMON.has(w)).map((w) => w.slice(0, 5)));
export function related(item: { title: string; body: string }, id: string | undefined, sets: Sets) {
  const title = stems(item.title), body = stems(item.body);
  return (Object.keys(sets) as (keyof Sets)[]).flatMap((col) => sets[col].filter((r) => r.id !== id && (!r.date || isPublished(r as Notice))).map((r) => {
    const words = [...stems(r.title)];
    return { title: r.title, date: r.date ?? '', path: `/${col}/${keyOf(r)}`, other: `/${col}/${r.id}`, score: words.reduce((s, w) => s + (title.has(w) ? 2 : body.has(w) ? 1 : 0), 0) };
  })).filter((r) => r.score >= 2 && !item.body.includes(`${r.path})`) && !item.body.includes(`${r.other})`)).sort((a, b) => b.score - a.score || b.date.localeCompare(a.date)).slice(0, 4);
}

const LINK = /\]\((https?:\/\/[^\s)]+)\)|(?<!\()(https?:\/\/[^\s<>)]+)/g;
/** Links inside our own texts and slides that lead to a page of ours that is not there. */
export function broken(sets: Sets, slides: { id: string; title: string; link?: string }[], forwards: Redirect[]) {
  const here = window.location.host;
  const good = (href: string) => {
    let u: URL; try { u = new URL(href, window.location.origin); } catch { return false; }
    if (u.host !== here) return true;
    const path = u.pathname.replace(/\/$/, ''), [, col = '', key = '', more] = path.split('/');
    if (!path || forwards.some((r) => r.id === addressKey(path)) || /^\/(login|student|admin(\/.*)?|sitemap\.xml)$/.test(path)) return true;
    if (Object.hasOwn(SECTIONS, path.slice(1)) || (!more && /^(teacher|gallery|videos|picture)$/.test(col) && key)) return true;
    return !more && col in sets && sets[col as keyof Sets].some((r) => r.id === key || r.slug === key);
  };
  return [
    ...(Object.keys(sets) as (keyof Sets)[]).flatMap((col) => sets[col].flatMap((r) => [...(r.body ?? '').matchAll(LINK)].map((m) => m[1] ?? m[2]).filter((h) => !good(h)).map((href) => ({ col: col === 'page' ? 'pages' : col, id: r.id, title: r.title, href })))),
    ...slides.filter((s) => s.link && !good(s.link)).map((s) => ({ col: 'slides', id: s.id, title: s.title || 'স্লাইড', href: s.link! })),
  ];
}
