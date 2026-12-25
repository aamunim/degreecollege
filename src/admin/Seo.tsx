import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { fullTitle, HOME_TEXT, SECTIONS } from '../../api/_text.js';
import { inspect, TONE, verdict, type Tone } from '../lib/seo';
import { store } from '../lib/store';
import type { ItemSeo, SeoLook } from '../lib/types';
import { dialable, num, refresh, useList, useSeo, useSettings } from '../lib/util';
import { Form, type Row } from './Form';
import { Empty, Failed, I, isOwner, log, Skeleton, toast, useMe, usePager } from './kit';
import type { Field } from './schema';
import { Bulk, Links } from './SeoMore';
import { Previews } from './SeoPanel';

const KINDS = { notices: 'নোটিশ', news: 'সংবাদ', pages: 'পাতা' } as const;
type Item = { id: string; title: string; body: string; seo?: ItemSeo; poster?: string; image?: string };

/** Every notice, news item and page, the ones needing work first. */
function Health() {
  const lists = { notices: useList('notices'), news: useList('news'), pages: useList('pages') };
  const [tone, setTone] = useState<Tone | ''>('');
  const cols = Object.keys(KINDS) as (keyof typeof KINDS)[];
  const ready = cols.every((c) => lists[c].data);
  const rows = ready ? cols.flatMap((col) => (lists[col].data as Item[]).map((r) => {
    const found = inspect({ title: r.title, body: r.body ?? '', image: r.poster || r.image, seo: r.seo });
    return { col, r, tone: verdict(found), todo: found.filter((f) => f.tone !== 'g').sort((a, b) => a.tone.localeCompare(b.tone)) };
  })).sort((a, b) => 'ryg'.indexOf(a.tone) - 'ryg'.indexOf(b.tone) || b.todo.length - a.todo.length) : [];
  const { shown, pager } = usePager(rows.filter((x) => !tone || x.tone === tone), 12, tone);
  if (cols.some((c) => lists[c].error)) return <Failed retry={() => cols.forEach((c) => lists[c].reload())} />;
  return <><SiteChecks /><section className="box"><h2>লেখাগুলোর অবস্থা</h2>
    {!ready ? <Skeleton /> : !rows.length ? <Empty text="এখনো কোনো লেখা নেই।" /> : <>
      <div className="chips">{(['', 'r', 'y', 'g'] as const).map((k) => <button key={k} aria-pressed={tone === k} onClick={() => setTone(k)}>{k ? TONE[k] : 'সব'} <i>{num(k ? rows.filter((x) => x.tone === k).length : rows.length)}</i></button>)}</div>
      <ul className="lines health">{shown.map(({ col, r, tone: at, todo }) => <li key={col + r.id}><span className={`pill ${at}`}>{TONE[at]}</span><span><b>{r.title}</b><small>{KINDS[col]}{todo.length > 0 && ` · ${todo[0].text}`}{todo.length > 1 && ` আরও ${num(todo.length - 1)}টি।`}</small></span>
        <Link className="btn plain" to={`/admin/${col}`} state={{ edit: r.id }}>{at === 'g' ? 'দেখুন' : 'ঠিক করুন'}</Link></li>)}</ul>{pager}</>}</section></>;
}
function SiteChecks() {
  const s = useSettings(), { look } = useSeo(), owner = isOwner(useMe());
  const notices = useList('notices').data;
  const steps: [string, boolean, string][] = [
    ['আসল ফোন ও ঠিকানা', Boolean(dialable(s.phone)) && Boolean(s.address) && !s.address.includes('নমুনা'), '/admin/settings?tab=contact'],
    ['নমুনা নোটিশ সরিয়ে আসল নোটিশ', Boolean(notices) && !notices!.some((n) => n.body.includes('নমুনা নোটিশ')), '/admin/notices'],
    ['হোম পাতার বিবরণ', Boolean(look.homeText), '/admin/seo?tab=titles'], ['গুগলের যাচাই কোড', Boolean(look.google), '/admin/seo?tab=google'],
    ['Facebook পেজের লিংক', Boolean(s.facebook), '/admin/settings?tab=contact']];
  return <section className="box">
    {look.closed && <p className="error" role="alert">পুরো ওয়েবসাইট এখন গুগল থেকে লুকানো। {owner && <Link to="/admin/seo?tab=visible">বদলান</Link>}</p>}
    <h2>পুরো সাইট</h2><ul className="todo">{steps.map(([l, ok, to]) => <li key={l} className={ok ? 'done' : ''}><i>{ok && <I n="check" size={15} />}</i>{ok || !owner ? <span>{l}</span> : <Link to={to}>{l} দিন</Link>}</li>)}</ul></section>;
}

/** Accepts the bare code or the whole tag, which is what people copy. */
const code = (v: string) => /content=["']([^"']+)["']/.exec(v)?.[1] ?? v.trim();
const codeOk = (v: string) => (!v || /^[\w-]{10,100}$/.test(code(v)) ? '' : 'কোডটি ঠিক নেই। পুরো meta ট্যাগটি কপি করে বসান।');
const SEPS = { '|': 'শিরোনাম | কলেজ', '-': 'শিরোনাম - কলেজ', '·': 'শিরোনাম · কলেজ', '›': 'শিরোনাম › কলেজ' };
const HIDE = { notices: 'নোটিশ', news: 'সংবাদ', page: 'পাতা (ইতিহাস, ক্লাব ইত্যাদি)', people: 'শিক্ষক ও কর্মচারী', gallery: 'ফটো গ্যালারি', videos: 'ভিডিও গ্যালারি', files: 'ফাইলের তালিকা' };
const slot = (path: string) => path.replace('/', '-');

type Tab = { id: string; label: string; icon: Parameters<typeof I>[0]['n']; note: string; fields: Field[]; row: (l: SeoLook) => object; pack?: (d: Record<string, unknown>, l: SeoLook) => object };
const TABS: Tab[] = [
  { id: 'titles', label: 'শিরোনাম', icon: 'page', note: 'হোম পাতা গুগলে কীভাবে দেখাবে, আর অন্য সব পাতার শিরোনামের শেষে কী থাকবে।', row: (l) => l, fields: [
    { key: 'homeTitle', label: 'হোম পাতার শিরোনাম', optional: true, wide: true, hint: 'ফাঁকা রাখলে কলেজের নাম' }, { key: 'homeText', label: 'হোম পাতার বিবরণ', type: 'textarea', optional: true, hint: 'কলেজটি কোথায় ও কী কী পড়ানো হয়, দুই বাক্যে (১৬০ অক্ষরের মধ্যে)' },
    { key: 'sep', label: 'শিরোনামের ধরন', options: SEPS, def: '|' }, { key: 'short', label: 'কলেজের ছোট নাম', optional: true, hint: 'শিরোনামের শেষে পুরো নামের বদলে বসবে' }, { key: 'bare', label: 'শিরোনামে কলেজের নাম বসবে না', type: 'check' }] },
  { id: 'sections', label: 'তালিকার পাতা', icon: 'file', note: 'নোটিশ বোর্ড, গ্যালারি, ভর্তি ইত্যাদি পাতার শিরোনাম ও বিবরণ। ফাঁকা রাখলে এখন যা আছে তা-ই থাকবে।',
    fields: Object.entries(SECTIONS).filter(([p]) => p !== 'gallery/other').flatMap(([p, [title, text]]): Field[] => [{ key: `${slot(p)}.title`, label: `${title}: শিরোনাম`, optional: true }, { key: `${slot(p)}.text`, label: `${title}: বিবরণ`, optional: true, hint: `এখন: ${text}` }]),
    row: (l) => Object.fromEntries(Object.entries(l.sections ?? {}).flatMap(([k, v]) => [[`${k}.title`, v.title], [`${k}.text`, v.text]])),
    pack: (d) => ({ sections: Object.fromEntries([...new Set(Object.keys(d).map((k) => k.split('.')[0]))].map((k) => [k, { title: d[`${k}.title`], text: d[`${k}.text`] }])) }) },
  { id: 'google', label: 'গুগল ও Bing', icon: 'search', note: '', row: (l) => l, pack: (d) => ({ google: code(String(d.google)), bing: code(String(d.bing)) }), fields: [
    { key: 'google', label: 'গুগলের যাচাই কোড', optional: true, wide: true, check: codeOk }, { key: 'bing', label: 'Bing-এর যাচাই কোড', optional: true, wide: true, check: codeOk }] },
  { id: 'visible', label: 'কী কী দেখাবে', icon: 'site', note: 'কোন ধরনের পাতা গুগলে ও sitemap-এ থাকবে। ওয়েবসাইটে সবই আগের মতো থাকবে।',
    row: (l) => ({ ...l, ...Object.fromEntries(Object.keys(HIDE).map((k) => [`show.${k}`, !l.hide?.includes(k)])), ping: !l.noPing }),
    pack: (d) => ({ hide: Object.keys(HIDE).filter((k) => !d[`show.${k}`]), noAi: d.noAi, noPing: !d.ping, closed: d.closed }), fields: [
      ...Object.entries(HIDE).map(([k, label]): Field => ({ key: `show.${k}`, label, type: 'check', def: true })),
      { key: 'ping', label: 'নতুন লেখার খবর Bing-কে সঙ্গে সঙ্গে দিন', type: 'check', def: true, wide: true, hint: 'IndexNow দিয়ে যায়। গুগল এটি ব্যবহার করে না, তারা sitemap দেখে।' },
      { key: 'noAi', label: 'AI-এর জন্য লেখা সংগ্রহ বন্ধ', type: 'check', wide: true, hint: 'ChatGPT, Claude, Gemini ইত্যাদির সংগ্রাহককে না বলা হবে। llms.txt-ও বন্ধ থাকবে। গুগল সার্চে প্রভাব পড়বে না।' },
      { key: 'closed', label: 'পুরো ওয়েবসাইট গুগল থেকে লুকান', type: 'check', wide: true, hint: 'সাবধান: চালু করলে কেউ গুগলে কলেজের ওয়েবসাইট খুঁজে পাবে না।' }] },
  { id: 'share', label: 'শেয়ারের ছবি', icon: 'photo', note: 'যে লেখার নিজের ছবি নেই, তার লিংক শেয়ার করলে এই ছবি দেখাবে। না দিলে কলেজের নাম লেখা ছবিটি থাকবে।', row: (l) => l,
    pack: (d, l) => ({ image: d.image, shareAt: d.image === (l.image ?? '') ? l.shareAt ?? 0 : d.image ? Date.now() : 0 }), fields: [{ key: 'image', label: 'ছবি', type: 'image', optional: true, size: [1200, 250_000], hint: 'আড়াআড়ি ছবি, ১২০০×৬৩০ মাপ সবচেয়ে ভালো' }] },
];

export function SeoPage() {
  const me = useMe(), q = useSeo(), college = useSettings().name;
  const [params, setParams] = useSearchParams();
  const at = params.get('tab') ?? '';
  const tab = isOwner(me) ? TABS.find((t) => t.id === at) : undefined;
  const site = window.location.origin;
  if (q.error) return <Failed retry={q.reload} />;
  if (q.data === undefined) return <Skeleton />;
  const look = q.look;
  const save = async (d: Record<string, unknown>) => {
    await store.save('settings', (tab!.pack?.(d, look) ?? d) as never, 'seo');
    refresh('settings'); log(me, 'edit', `SEO: ${tab!.label}`); toast('সংরক্ষণ হয়েছে। ওয়েবসাইটে আসতে মিনিট দশেক লাগতে পারে।');
  };
  const button = (id: string, label: string, icon: Tab['icon']) => <button key={id} aria-pressed={(tab?.id ?? (at === 'bulk' || at === 'links' ? at : '')) === id} onClick={() => setParams(id ? { tab: id } : {}, { replace: true })}><I n={icon} size={18} /> {label}</button>;
  return <>
    <div className="tabs">{button('', 'অবস্থা', 'check')}{button('bulk', 'একসঙ্গে সম্পাদনা', 'edit')}{button('links', 'লিংক', 'link')}{isOwner(me) && TABS.map((t) => button(t.id, t.label, t.icon))}</div>
    {!tab ? at === 'bulk' ? <Bulk /> : at === 'links' ? <Links /> : <div className="seo-page"><Health /></div> : <section className="box" key={tab.id}>
      {tab.note && <p className="muted note">{tab.note}</p>}
      {tab.id === 'google' && <ol className="steps"><li><a href="https://search.google.com/search-console" target="_blank" rel="noreferrer">Google Search Console</a>-এ ঢুকে "URL prefix" ঘরে <b>{site}</b> দিন।</li><li>"HTML tag" খুলে পুরো ট্যাগটি কপি করে নিচে বসিয়ে সংরক্ষণ করুন।</li><li>দশ মিনিট পরে গুগলে ফিরে "Verify" চাপুন।</li><li>"Sitemaps"-এ লিখুন <b>sitemap.xml</b>, তারপর Submit। Bing-এ (<a href="https://www.bing.com/webmasters" target="_blank" rel="noreferrer">Webmaster Tools</a>) একইভাবে করুন।</li></ol>}
      <Form fields={tab.fields} row={{ ...tab.row(look), id: 'seo' } as Row} save={save} preview={tab.id === 'titles' ? (v) => { const now = v as SeoLook, title = now.homeTitle || college; return <>
        <Previews title={title} full={title} text={now.homeText || HOME_TEXT} image={look.image || '/share.png'} path="/" /><p className="muted note">অন্য পাতার উদাহরণ: <b>{fullTitle('ভর্তির আবেদন', now, college)}</b></p></>; } : undefined} />
      {tab.id === 'visible' && <p className="muted note"><a href="/sitemap.xml" target="_blank">sitemap.xml</a> · <a href="/robots.txt" target="_blank">robots.txt</a> · <a href="/llms.txt" target="_blank">llms.txt</a></p>}</section>}
  </>;
}
