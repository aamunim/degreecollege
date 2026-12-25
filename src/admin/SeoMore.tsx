import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { addressKey, SECTIONS, summary } from '../../api/_text.js';
import { inspect, TONE, verdict } from '../lib/seo';
import { store } from '../lib/store';
import type { ItemSeo } from '../lib/types';
import { fmtDate, keyOf, num, refresh, useList } from '../lib/util';
import { explain } from './Form';
import { announce, broken } from './links';
import { ask, Empty, Failed, I, log, Skeleton, toast, useMe, usePager } from './kit';

type Item = { id: string; slug?: string; title: string; body: string; date?: string; seo?: ItemSeo; poster?: string; image?: string };
const NAMES = { notices: 'নোটিশ', news: 'সংবাদ', pages: 'পাতা' } as const;
type Col = keyof typeof NAMES;
const COLS = Object.keys(NAMES) as Col[];
const useItems = () => {
  const q = { notices: useList('notices'), news: useList('news'), pages: useList('pages') };
  return { q, ready: COLS.every((c) => q[c].data), failed: COLS.some((c) => q[c].error), reload: () => COLS.forEach((c) => q[c].reload()) };
};

/** The search wording of many items on one page, saved together. */
export function Bulk() {
  const me = useMe();
  const { q, ready, failed, reload } = useItems();
  const [col, setCol] = useState<Col>('notices');
  const [todo, setTodo] = useState(false);
  const [edits, setEdits] = useState<Record<string, ItemSeo>>({});
  const [busy, setBusy] = useState(false);
  const all = [...((q[col].data ?? []) as Item[])].sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
  const rows = todo ? all.filter((r) => !r.seo?.text || !r.seo?.word) : all;
  const { shown, pager } = usePager(rows, 10, `${col}${todo}`);
  const count = Object.keys(edits).length;
  if (failed) return <Failed retry={reload} />;
  if (!ready) return <Skeleton />;
  const now = (r: Item) => ({ ...r.seo, ...edits[r.id] });
  const set = (r: Item, change: ItemSeo) => setEdits((e) => ({ ...e, [r.id]: { ...e[r.id], ...change } }));
  const turn = async (to: Col) => { if (to === col) return; if (count && !(await ask({ title: 'না জমিয়েই অন্য তালিকায় যাবেন?', text: 'যা লিখেছেন তা হারিয়ে যাবে।', yes: 'যান' }))) return; setEdits({}); setCol(to); };
  const save = async () => {
    setBusy(true);
    try {
      const list = all.filter((r) => edits[r.id]).map((r) => { const s = now(r); return { id: r.id, date: r.date, seo: { title: s.title?.trim() ?? '', text: s.text?.trim() ?? '', word: s.word?.trim() ?? '', hide: Boolean(s.hide), canonical: s.canonical ?? '' } }; });
      await store.saveMany(col, list.map(({ id, seo }) => ({ id, seo })));
      log(me, 'edit', `SEO: ${num(list.length)}টি ${NAMES[col]}`); toast(`${num(list.length)}টি সংরক্ষণ হয়েছে।`);
      list.slice(0, 20).forEach((r) => announce(col, r.id, r.date ?? ''));
      setEdits({}); refresh(col);
    } catch (err) { toast(explain(err), false); }
    setBusy(false);
  };
  return <section className="box bulk"><p className="muted note">ফাঁকা ঘরে ধূসর লেখাটিই এখন ব্যবহার হচ্ছে। যেগুলো বদলাবেন, শুধু সেগুলো জমা হবে।</p>
    <div className="chips">{COLS.map((c) => <button key={c} aria-pressed={col === c} onClick={() => turn(c)}>{NAMES[c]} <i>{num(q[c].data!.length)}</i></button>)}<button aria-pressed={todo} onClick={() => setTodo(!todo)}>শুধু যেগুলো বাকি</button></div>
    {!rows.length ? <Empty text="এখানে কিছু বাকি নেই।" /> : <ul>{shown.map((r) => { const v = now(r), tone = verdict(inspect({ title: r.title, body: r.body ?? '', image: r.poster || r.image, seo: v })); return <li key={r.id} className={edits[r.id] ? 'changed' : ''}>
      <p><b>{r.title}</b> <span className={`pill ${tone}`}>{TONE[tone]}</span></p>
      <div className="fields"><label>মূল শব্দ<input value={v.word ?? ''} maxLength={60} onChange={(e) => set(r, { word: e.target.value })} /></label><label>SEO শিরোনাম<input value={v.title ?? ''} maxLength={150} placeholder={r.title} onChange={(e) => set(r, { title: e.target.value })} /></label>
        <label className="wide">SEO বিবরণ<textarea rows={2} value={v.text ?? ''} maxLength={300} placeholder={summary(r.body)} onChange={(e) => set(r, { text: e.target.value })} /></label></div></li>; })}</ul>}
    {pager}
    <div className="bulk-save"><button className="btn" disabled={!count || busy} onClick={save}>{busy ? 'সংরক্ষণ হচ্ছে…' : count ? `${num(count)}টি সংরক্ষণ করুন` : 'কিছু বদলানো হয়নি'}</button></div></section>;
}

/** A pasted full link of this site counts as its path. */
function toPath(text: string) {
  const v = text.trim();
  try { const u = new URL(v); return u.host === window.location.host ? u.pathname : ''; } catch { return v.startsWith('/') ? v.split(/[?#]/)[0] : `/${v.split(/[?#]/)[0]}`; }
}
/** Old addresses, wrong addresses and links that lead nowhere. */
export function Links() {
  const me = useMe();
  const { q, ready, failed, reload } = useItems();
  const forwards = useList('redirects'), missing = useList('missing'), slides = useList('slides').data;
  const [from, setFrom] = useState(''), [to, setTo] = useState(''), [error, setError] = useState('');
  if (forwards.error || missing.error) return <Failed text="তথ্য আনা যায়নি। Firebase-এ নতুন Rules বসানো হয়েছে কি না দেখুন।" retry={() => { forwards.reload(); missing.reload(); }} />;
  if (failed) return <Failed retry={reload} />;
  if (!ready || !forwards.data || !missing.data || !slides) return <Skeleton />;
  const sets = { notices: q.notices.data as Item[], news: q.news.data as Item[], page: q.pages.data as Item[] };
  const paths = [...Object.entries(SECTIONS).map(([p, [t]]) => [`/${p}`, t]), ...(Object.keys(sets) as (keyof typeof sets)[]).flatMap((c) => sets[c].map((r) => [`/${c}/${keyOf(r)}`, r.title]))];
  const real = (path: string) => { const [, c = '', key = ''] = path.split('/'); return Object.hasOwn(SECTIONS, path.slice(1)) || (c in sets && sets[c as keyof typeof sets].some((r) => r.id === key || r.slug === key)); };
  const dead = broken(sets, slides, forwards.data);
  const wrong = missing.data.filter((m) => !forwards.data!.some((r) => r.id === m.id) && !real(m.path)).sort((a, b) => b.hits - a.hits);
  const act = async (work: () => Promise<unknown>, note: string, done: string) => { try { await work(); log(me, 'edit', note); toast(done); } catch (err) { toast(explain(err), false); } refresh('redirects'); refresh('missing'); };
  const add = async (e: FormEvent) => {
    e.preventDefault();
    const old = toPath(from), key = addressKey(old), next = /^https:\/\//.test(to.trim()) && !toPath(to) ? to.trim() : toPath(to);
    if (!key) return setError('পুরোনো ঠিকানাটি এই ওয়েবসাইটের হতে হবে। যেমন: /old-page');
    if (/^http:/.test(next) || (next !== '/' && !/^(\/[^/]|https:\/\/\S+\.\S+)/.test(next))) return setError('নতুন ঠিকানা / অথবা https:// দিয়ে শুরু হবে।');
    if (real(old)) return setError('পুরোনো ঠিকানাটিতে এখনো একটি পাতা আছে, তাই সেখান থেকে পাঠানো যাবে না।');
    if (addressKey(next) === key || forwards.data!.some((r) => r.id === addressKey(next))) return setError('নতুন ঠিকানাটিও পুরোনো তালিকায় আছে। শেষ যে পাতায় যাবে, সেটিই দিন।');
    setError('');
    await act(async () => { await store.save('redirects', { from: old, to: next }, key); await store.remove('missing', key); }, `ঠিকানা বদল: ${old}`, 'নিয়মটি বসেছে।');
    setFrom(''); setTo('');
  };
  const forget = (col: 'redirects' | 'missing', id: string, path: string) => act(() => store.remove(col, id), `ঠিকানা মোছা: ${path}`, 'মুছে ফেলা হয়েছে।');
  return <div className="seo-page">
    <section className="box"><h2>পুরোনো ঠিকানা থেকে নতুনে</h2><p className="muted note">কেউ পুরোনো ঠিকানায় এলে নিজে থেকেই নতুনটিতে যাবে। লেখার ঠিকানা (slug) বদলালে নিয়মটি নিজেই বসে।</p>
      <form className="form forward" onSubmit={add}><label>পুরোনো ঠিকানা<input value={from} required maxLength={200} placeholder="/old-page" onChange={(e) => setFrom(e.target.value)} /></label>
        <label>নতুন ঠিকানা<input value={to} required maxLength={400} list="our-pages" placeholder="/admission" onChange={(e) => setTo(e.target.value)} /></label><datalist id="our-pages"><option value="/">হোম</option>{paths.map(([p, l]) => <option key={p} value={p}>{l}</option>)}</datalist><button className="btn">যোগ করুন</button></form>
      {error && <p className="error" role="alert">{error}</p>}
      {forwards.data.length > 0 && <ul className="lines paths">{forwards.data.map((r) => <li key={r.id}><span><b>{r.from}</b><small>→ {r.to}{r.auto && ' · নিজে বসেছে'}</small></span><button className="icon-btn danger" aria-label={`মুছুন: ${r.from}`} title="মুছুন" onClick={() => forget('redirects', r.id, r.from)}><I n="trash" size={18} /></button></li>)}</ul>}</section>
    <section className="box"><h2>ভুল ঠিকানায় আসা</h2><p className="muted note">দর্শকেরা যেসব ঠিকানায় এসে কিছু পাননি।</p>
      {!wrong.length ? <p className="muted">এখনো কেউ ভুল ঠিকানায় আসেননি।</p> : <ul className="lines paths">{wrong.slice(0, 50).map((m) => <li key={m.id}><span><b>{m.path}</b><small>{num(m.hits)} বার, শেষ {fmtDate(m.last)}</small></span>
        <button className="btn plain" onClick={() => { setFrom(m.path); setTo(''); document.querySelector<HTMLInputElement>('.forward input[list]')?.focus(); }}>অন্য পাতায় পাঠান</button><button className="icon-btn danger" aria-label={`মুছুন: ${m.path}`} title="মুছুন" onClick={() => forget('missing', m.id, m.path)}><I n="trash" size={18} /></button></li>)}</ul>}</section>
    <section className="box"><h2>লেখার ভেতরের ভাঙা লিংক</h2>{!dead.length ? <p className="muted">এই ওয়েবসাইটের পাতার কোনো ভাঙা লিংক নেই। অন্য ওয়েবসাইটের লিংক যাচাই করা হয় না।</p>
      : <ul className="lines paths">{dead.map((d) => <li key={d.col + d.id + d.href}><span><b>{d.title}</b><small>{d.href}</small></span><Link className="btn plain" to={`/admin/${d.col}`} state={{ edit: d.id }}>ঠিক করুন</Link></li>)}</ul>}</section>
  </div>;
}
