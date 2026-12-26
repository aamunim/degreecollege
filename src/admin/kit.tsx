import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { store } from '../lib/store';
import type { Activity, AdminUser, Area } from '../lib/types';
import { num, refresh } from '../lib/util';
import { Glyph } from '../ui';

const PATHS = {
  home: 'M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z', inbox: 'M4 13l2-8h12l2 8v6H4zM4 13h5l1 3h4l1-3h5',
  slides: 'M3 5h18v11H3zM9 20h6M12 16v4M7 13l3-4 3 3 2-2 3 3', bell: 'M6 16V11a6 6 0 0112 0v5l2 2H4zM10 21h4',
  news: 'M4 5h13v14H6a2 2 0 01-2-2zM17 9h3v8a2 2 0 01-3 2M7 9h7M7 12h7M7 15h4', photo: 'M4 5h16v14H4zM4 16l5-5 4 4 2-2 5 5M15 9h.01',
  people: 'M9 11a4 4 0 100-8 4 4 0 000 8zM2 21c0-4 3-6 7-6s7 2 7 6M16 4a4 4 0 010 7M18 15c3 1 4 3 4 6', book: 'M5 4h11a3 3 0 013 3v13H8a3 3 0 01-3-3zM5 17a3 3 0 013-3h11',
  page: 'M6 3h9l4 4v14H6zM9 11h7M9 15h7', clock: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2', file: 'M4 5h6l2 2h8v12H4z',
  cap: 'M2 9l10-5 10 5-10 5zM6 11v5c3 3 9 3 12 0v-5M22 9v6', award: 'M12 14a5 5 0 100-10 5 5 0 000 10zM9 13l-2 8 5-3 5 3-2-8', check: 'M5 13l4 4L19 7',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5M9 15l2 2 4-4', money: 'M3 6h18v12H3zM12 15a3 3 0 100-6 3 3 0 000 6zM6 9v6M18 9v6',
  gear: 'M12 15a3 3 0 100-6 3 3 0 000 6zM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1', shield: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM9 12l2 2 4-4',
  log: 'M4 12h4l2-6 4 12 2-6h4', out: 'M10 4H5v16h5M14 8l4 4-4 4M18 12H9', site: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6', plus: 'M12 5v14M5 12h14',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5', edit: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4', copy: 'M8 8h12v12H8zM16 8V4H4v12h4', search: 'M11 18a7 7 0 100-14 7 7 0 000 14zM16 16l5 5',
  prev: 'M15 6l-6 6 6 6', next: 'M9 6l6 6-6 6', download: 'M12 4v11M7 11l5 5 5-5M4 20h16', print: 'M7 9V3h10v6M7 17H4V9h16v8h-3M7 14h10v7H7z', phone: 'M5 4h4l2 5-3 2a12 12 0 005 5l2-3 5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z',
  chat: 'M4 5h16v11H9l-5 4z', close: 'M6 6l12 12M18 6L6 18', person: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 4-6 8-6s8 2 8 6', key: 'M8 19a4 4 0 100-8 4 4 0 000 8zM11 12l9-9M16 7l3 3', alert: 'M3 10v4h4l9 5V5l-9 5zM19 9a4 4 0 010 6',
  cloud: 'M7 18a4 4 0 01-.5-8 6 6 0 0111.500 1.500A3.500 3.500 0 0117.500 18zM12 17v-6M9.500 13L12 10.500l2.500 2.500', link: 'M10 14a4 4 0 006 0l3-3a4 4 0 00-6-6l-1 1M14 10a4 4 0 00-6 0l-3 3a4 4 0 006 6l1-1', video: 'M4 6h11v12H4zM15 10l5-3v10l-5-3', folder: 'M3 6h6l2 3h10v10H3z', grip: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01',
  menu: 'M4 6h16M4 12h16M4 18h16', layout: 'M4 4h16v5H4zM4 13h9v7H4zM17 13h3v7h-3z', up: 'M6 15l6-6 6 6', down: 'M6 9l6 6 6-6', lock: 'M6 11h12v9H6zM8 11V8a4 4 0 018 0v3', undo: 'M9 7L4 12l5 5M4 12h10a5 5 0 010 10',
};
export type GlyphName = keyof typeof PATHS;
export const I = ({ n, size = 20 }: { n: GlyphName; size?: number }) => <Glyph d={PATHS[n]} size={size} />;

/** The signed-in admin, available to every section. */
export const Me = createContext<AdminUser>({ id: '', name: '' });
export const useMe = () => useContext(Me);
export const isOwner = (a: AdminUser) => (a.role ?? 'owner') === 'owner';
export const can = (a: AdminUser, area: Area | 'owner') => isOwner(a) || (area !== 'owner' && Boolean(a.areas?.includes(area)));
export const AREAS: Record<Area, string> = { website: 'ওয়েবসাইট', admissions: 'ভর্তি', students: 'শিক্ষার্থী' };

/** Notes the change for the activity page. The change itself already succeeded, so failing here is silent. */
export function log(me: AdminUser, action: Activity['action'], text: string) {
  store.save('activity', { uid: me.id, name: me.name || 'এডমিন', action, text: text.slice(0, 280), at: new Date().toISOString() })
    .then(() => refresh('activity'), () => {});
}

// Toasts and confirmations: one of each host in the shell, callable from anywhere.
type Toast = { id: number; text: string; ok: boolean };
type Question = { title: string; text?: string; yes: string; danger?: boolean; answer: (v: boolean) => void };
let state: { toasts: Toast[]; question: Question | null } = { toasts: [], question: null };
const subs = new Set<() => void>();
const set = (change: Partial<typeof state>) => { state = { ...state, ...change }; subs.forEach((s) => s()); };
let nextId = 0;
export function toast(text: string, ok = true) {
  const id = ++nextId;
  set({ toasts: [...state.toasts.slice(-2), { id, text, ok }] });
  setTimeout(() => set({ toasts: state.toasts.filter((t) => t.id !== id) }), ok ? 3500 : 7000);
}
export const ask = (q: Omit<Question, 'answer'>) => new Promise<boolean>((resolve) => {
  set({ question: { ...q, answer: (v) => { set({ question: null }); resolve(v); } } });
});
export function Feedback() {
  const { toasts, question: q } = useSyncExternalStore((s) => { subs.add(s); return () => subs.delete(s); }, () => state);
  return <>
    <div className="toasts" role="status">{toasts.map((t) => <p key={t.id} className={t.ok ? '' : 'bad'}><I n={t.ok ? 'check' : 'alert'} /> {t.text}</p>)}</div>
    {q && <Modal className="asker" label={q.title} close={() => q.answer(false)}>
      <span className={`asker-icon ${q.danger ? 'bad' : ''}`}><I n={q.danger ? 'trash' : 'alert'} size={28} /></span><h2>{q.title}</h2>{q.text && <p>{q.text}</p>}
      <div className="actions"><button className="btn plain" autoFocus onClick={() => q.answer(false)}>না, থাক</button><button className={`btn ${q.danger ? 'red' : ''}`} onClick={() => q.answer(true)}>{q.yes}</button></div>
    </Modal>}
  </>;
}

function Modal({ className, label, close, children }: { className: string; label: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current!; d.showModal(); return () => d.close(); }, []);
  return <dialog ref={ref} className={className} aria-label={label} onCancel={(e) => { if (e.target !== e.currentTarget) return; /* from a file chooser or a dialog inside this one */ e.preventDefault(); close(); }} onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>{children}</dialog>;
}
/** A panel that slides in from the side, over the list it belongs to. */
export const Drawer = ({ title, wide, close, children }: { title: string; wide?: boolean; close: () => void; children: ReactNode }) => (
  <Modal className={`drawer ${wide ? 'wide-drawer' : ''}`} label={title} close={close}>
    <header><h2>{title}</h2><button type="button" className="icon-btn" aria-label="বন্ধ করুন" onClick={close}><I n="close" /></button></header>
    <div className="drawer-body">{children}</div>
  </Modal>
);

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** A number that counts up when it arrives. */
export function CountUp({ n }: { n?: number }) {
  const [shown, setShown] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    if (n === undefined) return;
    if (still()) { setShown(n); return; }
    const start = performance.now(), base = from.current;
    let frame = requestAnimationFrame(function step(now) {
      const p = Math.min(1, Math.max(0, now - start) / 700);
      from.current = Math.round(base + (n - base) * (1 - (1 - p) ** 3));
      setShown(from.current);
      if (p < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [n]);
  return <>{n === undefined ? '…' : num(shown)}</>;
}
export const Skeleton = ({ rows = 4 }: { rows?: number }) => <div className="skeleton" role="status" aria-label="লোড হচ্ছে">{Array.from({ length: rows }, (_, i) => <span key={i} />)}</div>;
export const Empty = ({ text, children }: { text: string; children?: ReactNode }) => <div className="empty"><I n="inbox" size={44} /><p>{text}</p>{children}</div>;
export const Failed = ({ retry, text = 'তথ্য আনা যায়নি। ইন্টারনেট সংযোগ দেখুন।' }: { retry: () => void; text?: string }) => <Empty text={text}><button className="btn plain" onClick={retry}>আবার চেষ্টা করুন</button></Empty>;
export const Face = ({ src, name, size = 40 }: { src?: string; name: string; size?: number }) => (
  <span className="face" style={{ width: size, height: size, fontSize: size * 0.42 }}>{src ? <img src={src} alt="" /> : [...new Intl.Segmenter('bn').segment(name || '?')][0].segment}</span>
);
export const ago = (iso: string) => {
  const m = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  return m < 1 ? 'এইমাত্র' : m < 60 ? `${num(m)} মিনিট আগে` : m < 1440 ? `${num(Math.floor(m / 60))} ঘণ্টা আগে` : `${num(Math.floor(m / 1440))} দিন আগে`;
};

export function download(name: string, text: string, type: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}
/** Opens in Excel with Bangla intact. Text that Excel would run as a formula is defused: applicants write some of it. */
export function downloadCsv(name: string, head: string[], rows: (string | number)[][]) {
  const cell = (v: string | number) => `"${String(v).replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""')}"`;
  download(`${name}.csv`, `\uFEFF${[head, ...rows].map((r) => r.map(cell).join(',')).join('\r\n')}`, 'text/csv;charset=utf-8');
}
export function usePager<T>(rows: T[], size: number, resetKey: string) {
  const [at, setAt] = useState({ key: resetKey, page: 0 });
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const page = at.key === resetKey ? Math.min(at.page, pages - 1) : 0;
  const go = (p: number) => setAt({ key: resetKey, page: p });
  const pager = rows.length > size && <nav className="pager" aria-label="পাতা">
    <button className="icon-btn" aria-label="আগের পাতা" disabled={!page} onClick={() => go(page - 1)}><I n="prev" /></button>
    <span>{num(page + 1)} / {num(pages)}</span>
    <button className="icon-btn" aria-label="পরের পাতা" disabled={page === pages - 1} onClick={() => go(page + 1)}><I n="next" /></button></nav>;
  return { shown: rows.slice(page * size, (page + 1) * size), pager };
}
