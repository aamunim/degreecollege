import { useEffect, useRef, useState } from 'react';
import { fullTitle, summary } from '../../api/_text.js';
import { related } from './links';
import { inspect, TITLE_ROOM, TONE, verdict, width, type Finding } from '../lib/seo';
import type { ItemSeo } from '../lib/types';
import { num, useList, useSeo, useSettings } from '../lib/util';

export type SeoValue = ItemSeo & { slug: string };
/** Why the SEO part cannot be saved as it is, or nothing. */
export function seoProblem(v: SeoValue) {
  const slug = v.slug.trim(), canonical = v.canonical?.trim();
  if (slug && (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) || slug.length > 80)) return 'ঠিকানায় (slug) শুধু ছোট হাতের ইংরেজি অক্ষর, সংখ্যা ও মাঝে হাইফেন (-) দিন।';
  if (canonical && !/^https:\/\/\S+\.\S+$/.test(canonical)) return 'মূল লেখার লিংক https:// দিয়ে শুরু হবে।';
  return '';
}
const tidy = (s: string) => s.toLowerCase().replace(/[\s_]+/g, '-').replace(/-{2,}/g, '-');

type Look = { title: string; full: string; text: string; image: string; path: string };
const VIEWS = { google: 'গুগল', facebook: 'ফেসবুক', whatsapp: 'WhatsApp' } as const;
/** How a page will look elsewhere. Colours are those of the other site, in dark mode too. */
export function Previews({ title, full, text, image, path }: Look) {
  const [view, setView] = useState<keyof typeof VIEWS>('google');
  const host = window.location.host || 'degreecollege.vercel.app';
  const college = useSettings().name;
  return <div className="previews"><div className="chips">{Object.entries(VIEWS).map(([k, l]) => <button type="button" key={k} aria-pressed={view === k} onClick={() => setView(k as keyof typeof VIEWS)}>{l}</button>)}</div>
    {view === 'google' ? <div className="as-google"><span><img src="/favicon.svg" alt="" /><span>{college}<small>{`https://${host}${path.split('/').filter(Boolean).map((p) => ` › ${p}`).join('')}`}</small></span></span><b>{full}</b><p>{text}</p></div>
      : <div className={`as-${view}`}><img src={image} alt="" /><span>{view === 'facebook' && <small>{host.toUpperCase()}</small>}<b>{title}</b><p>{text}</p>{view === 'whatsapp' && <small>{host}</small>}</span></div>}</div>;
}
/** Bar showing how much of the room is used. */
const Room = ({ used, label }: { used: number; label: string }) => <span className={`room ${used > 1 ? 'over' : ''}`} role="img" aria-label={label}><i style={{ width: `${Math.min(100, used * 100)}%` }} /></span>;
const PARTS: [Finding['part'], string][] = [['google', 'গুগল ও শেয়ার'], ['word', 'মূল শব্দ'], ['read', 'পড়ার সহজতা']];

export function SeoPanel({ item, value, change, where, id, open }: { item: { title: string; body: string; image: string }; value: SeoValue; change: (v: Partial<SeoValue>) => void; where: string; id?: string; open?: boolean }) {
  const [shown, setShown] = useState(false);
  const box = useRef<HTMLDetailsElement>(null);
  // Once the drawer has slid in and put the cursor in its first field.
  useEffect(() => { if (!open) return; const timer = setTimeout(() => box.current?.scrollIntoView({ block: 'start' }), 350); return () => clearTimeout(timer); }, []);
  const { look } = useSeo();
  const college = useSettings().name;
  const list = inspect({ ...item, seo: value });
  const tone = verdict(list), left = list.filter((f) => f.tone !== 'g').length;
  const title = value.title?.trim() || item.title, text = value.text?.trim() || summary(item.body);
  return <details className="english seo" open={open} ref={box} onToggle={(e) => { if (e.currentTarget.open) setShown(true); }}>
    <summary>SEO <span className={`pill ${tone}`}>{TONE[tone]}</span>{left > 0 && <small> {num(left)}টি জিনিস আরও ভালো করা যায়</small>}</summary>
    <p className="muted">সবগুলো ঐচ্ছিক। ফাঁকা রাখলে শিরোনাম ও লেখা থেকেই নেওয়া হবে।</p>
    <Previews title={title || 'শিরোনাম'} full={fullTitle(title || 'শিরোনাম', look, college)} text={text || 'বিবরণ'} image={item.image || look.image || '/share.png'} path={`${where}${value.slug || id || '…'}`} />
    <div className="fields">
      <label className="field"><span>মূল শব্দ</span><input value={value.word ?? ''} maxLength={60} onChange={(e) => change({ word: e.target.value })} /><small>মানুষ যা লিখে গুগলে খুঁজবে। যেমন: ডিগ্রী ভর্তি</small></label>
      <label className="field"><span>ঠিকানা (slug)</span><input value={value.slug} maxLength={80} placeholder="degree-admission-2027" autoCapitalize="none" onChange={(e) => change({ slug: tidy(e.target.value) })} /><small>ইংরেজিতে। পরে বদলালে আগের লিংক নিজে থেকেই নতুনটিতে যাবে।</small></label>
      <label className="field wide"><span>SEO শিরোনাম</span><input value={value.title ?? ''} maxLength={150} placeholder={item.title} onChange={(e) => change({ title: e.target.value })} /><Room used={width(title) / TITLE_ROOM} label="শিরোনামের মাপ" /></label>
      <label className="field wide"><span>SEO বিবরণ</span><textarea rows={3} value={value.text ?? ''} maxLength={300} placeholder={summary(item.body)} onChange={(e) => change({ text: e.target.value })} /><Room used={text.length / 160} label="বিবরণের মাপ" /></label>
    </div>
    {PARTS.map(([part, name]) => <section key={part} className="findings"><h3>{name}</h3><ul>{list.filter((f) => f.part === part).map((f) => <li key={f.text} className={f.tone}><span className="sr">{TONE[f.tone]}: </span>{f.text}</li>)}</ul></section>)}
    {shown && <Related item={item} id={id} />}
    <details className="more"><summary>উন্নত</summary><div className="fields">
      <label className="field wide switch"><span>গুগলে দেখাবেন না (noindex)</span><input type="checkbox" checked={Boolean(value.hide)} onChange={(e) => change({ hide: e.target.checked })} /><small>ওয়েবসাইটে থাকবে, শুধু গুগলের তালিকায় আসবে না।</small></label>
      <label className="field wide"><span>মূল লেখার লিংক (canonical)</span><input value={value.canonical ?? ''} placeholder="https://" inputMode="url" onChange={(e) => change({ canonical: e.target.value })} /><small>লেখাটি অন্য কোনো ওয়েবসাইট থেকে নেওয়া হলে শুধু তখনই দিন।</small></label></div></details>
  </details>;
}
/** Other public items about the same thing, one press away from being linked. */
function Related({ item, id }: { item: { title: string; body: string }; id?: string }) {
  const notices = useList('notices').data, news = useList('news').data, pages = useList('pages').data;
  if (!notices || !news || !pages) return null;
  const list = related(item, id, { notices, news, page: pages });
  const add = (from: HTMLElement, line: string) => from.closest('form')?.querySelector('[data-editor=body]')?.dispatchEvent(new CustomEvent('add-line', { detail: line }));
  return <section className="findings"><h3>সম্পর্কিত লেখার লিংক</h3>{!list.length ? <p className="muted">মিল আছে এমন লেখা পাওয়া যায়নি।</p>
    : <ul className="related">{list.map((r) => <li key={r.path}><span>{r.title}</span><button type="button" className="btn plain" aria-label={`লিংক যোগ: ${r.title}`} onClick={(e) => add(e.currentTarget, `[${r.title.replace(/[[\]]/g, ' ')}](${window.location.origin}${r.path})`)}>লেখার শেষে যোগ</button></li>)}</ul>}</section>;
}
