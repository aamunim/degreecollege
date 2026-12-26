import { useEffect, useRef, useState, type ReactNode } from 'react';
import { SECTIONS } from '../../api/_text.js';
import { arranged, buttonOn, framed, goodLink, isGold, MAX_BUTTONS, MAX_OWN, original, PARTS, type FromFrame, type PartId, type ToFrame } from '../lib/home';
import { known } from '../lib/design';
import type { Lang } from '../lib/i18n';
import { trackingCode } from '../lib/ids';
import { store } from '../lib/store';
import type { Design, HomeButton, HomeLayout, HomePart } from '../lib/types';
import { en, fmtDate, keyOf, num, phase, shrinkImage, useList } from '../lib/util';
import { Icon, isIcon, type IconName } from '../ui';
import { explain, shrinkFull } from './Form';
import { ask, Drawer, Failed, I, Skeleton, toast } from './kit';
import { useSite } from './Settings';
import { reorder, useSort } from './sort';

const NAMES: Record<PartId, string> = { buttons: 'বোতামের সারি', notices: 'নোটিশ বোর্ড', principal: 'অধ্যক্ষের বাণী', courses: 'কোর্সসমূহ', apply: 'ভর্তির আবেদন', teachers: 'শিক্ষকমন্ডলী', news: 'সংবাদ ও আয়োজন', gallery: 'গ্যালারী ও ভিডিও', corner: 'একাডেমিক কর্নার ও লিংক' };
/** The heading the site uses by itself, shown as a hint. */
const USUAL: Partial<Record<PartId, string>> = { notices: 'নোটিশ বোর্ড', principal: 'অধ্যক্ষের বাণী', courses: 'কোন কোর্সে পড়তে চান?', apply: 'ঘরে বসেই ভর্তির আবেদন', teachers: 'আমাদের শিক্ষকমন্ডলী', news: 'সংবাদ ও আয়োজন', gallery: 'কলেজের মুহূর্ত', corner: 'একাডেমিক কর্নার' };
const COUNTS: Partial<Record<PartId, number[]>> = { notices: [3, 5, 8, 10], teachers: [4, 8, 12], news: [3, 6, 9] };
const KINDS = { photo: 'ছবি ও লেখা', text: 'শুধু লেখা', blue: 'রঙিন ঘোষণা' };
const ICONS: Partial<Record<IconName, string>> = { form: 'ফরম', award: 'ফলাফল', calendar: 'ক্যালেন্ডার', book: 'বই', exam: 'কাগজ', person: 'মানুষ', bell: 'ঘণ্টা', phone: 'ফোন', mail: 'চিঠি', play: 'ভিডিও', folder: 'ফোল্ডার', pin: 'ঠিকানা', save: 'ডাউনলোড', search: 'খোঁজা', home: 'বাড়ি', more: 'আরও' };
const nameOf = (p: HomePart) => (p.own ? p.title || 'নতুন অংশ' : NAMES[p.id as PartId]);

/** Work not saved yet stays while the admin looks at another page of the panel. Pictures wait here until saving. */
let kept: { home: HomeLayout; photos: Record<string, string> } | null = null;
/** Without empty fields, which the database refuses or which would only take room. */
const tidy = (home: HomeLayout): HomeLayout => {
  const clean = <T extends object>(row: T) => Object.fromEntries(Object.entries(row).flatMap(([k, v]) => { const x = typeof v === 'string' ? v.trim() : v; return x === '' || x === undefined || x === null || x === 0 ? [] : [[k, x]]; })) as T;
  return { ticker: home.ticker, buttons: home.buttons.map(clean), parts: home.parts.map(clean) };
};
const same = (a: HomeLayout, b: HomeLayout) => JSON.stringify(tidy(a), order) === JSON.stringify(tidy(b), order);
/** The database gives keys back in its own order. */
const order = (_: string, v: unknown) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v);

export function HomeEditor() {
  const { q, s, save } = useSite();
  if (q.error) return <Failed retry={q.reload} />;
  if (q.data === undefined) return <Skeleton />;
  return <Editor saved={s.home} design={known(s.design)} open={s.admissionOpen} save={save} />;
}

function Editor({ saved, design, open: admitting, save }: { saved?: HomeLayout; design: Design; open: boolean; save: (d: object, what: string) => Promise<void> }) {
  const base = arranged(saved, design);
  const [home, setHome] = useState(kept?.home ?? base);
  const [photos, setPhotos] = useState(kept?.photos ?? {});
  const [open, setOpen] = useState(''), [adding, setAdding] = useState(false), [busy, setBusy] = useState(false), [tab, setTab] = useState<'list' | 'view'>('list');
  const frame = useRef<(m: ToFrame) => void>(() => {});
  const dirty = !same(home, base);
  useEffect(() => { kept = dirty ? { home, photos } : null; }, [home, photos, dirty]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const show = (id: string) => frame.current({ show: id });
  const change = (id: string, d: Partial<HomePart>) => setHome((h) => ({ ...h, parts: h.parts.map((p) => (p.id === id ? { ...p, ...d } : p)) }));
  const move = (from: number, to: number) => { const id = home.parts[from].id; setHome({ ...home, parts: reorder(home.parts, from, to) }); show(id); };
  const sort = useSort(home.parts.map((p) => p.id), move);
  const pick = (id: string) => { setTab('list'); setOpen(id); setTimeout(() => document.getElementById(`part-${id}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 60); };

  const store_ = async () => {
    const bad = home.buttons.find((b) => !b.name.trim() || !goodLink(b.to));
    if (bad) { setOpen('buttons'); toast(`"${bad.name || 'নাম ছাড়া'}" বোতামের নাম বা লিংক ঠিক নেই।`, false); return; }
    const own = home.parts.find((p) => p.own && (!p.title?.trim() || (p.button?.trim() && !goodLink(p.link))));
    if (own) { pick(own.id); toast(`"${nameOf(own)}" অংশের শিরোনাম বা বোতামের লিংক ঠিক নেই।`, false); return; }
    setBusy(true);
    const made: string[] = [];
    try {
      const parts = [];
      for (const p of home.parts) {
        const photoId = photos[p.id] && p.image ? await store.save('photos', { image: photos[p.id] }) : p.photoId;
        if (photoId && photoId !== p.photoId) made.push(photoId);
        parts.push(p.own ? { ...p, photoId } : p);
      }
      const next = tidy({ ...home, parts });
      await save({ home: next }, 'হোম পাতার সাজ');
      const gone = (saved?.parts ?? []).map((p) => p.photoId).filter((id): id is string => Boolean(id) && !next.parts.some((p) => p.photoId === id));
      if (gone.length) await store.removeMany('photos', gone).catch(() => {});
      setPhotos({}); setHome(next); toast('সংরক্ষণ হয়েছে। ওয়েবসাইটে এখনই দেখা যাবে।');
    } catch (err) { if (made.length) await store.removeMany('photos', made).catch(() => {}); toast(explain(err), false); }
    setBusy(false);
  };
  const reset = async () => {
    const mine = home.parts.filter((p) => p.own);
    if (!(await ask({ title: 'আগের মতো করবেন?', text: `সব অংশ ও বোতাম শুরুর সাজে ফিরে যাবে।${mine.length ? ' আপনার বানানো অংশগুলো মুছবে না, বন্ধ হয়ে সবার নিচে থাকবে।' : ''} "সেভ করুন" না চাপা পর্যন্ত ওয়েবসাইট বদলাবে না।`, yes: 'ফিরিয়ে আনুন' }))) return;
    const first = original(design);
    setHome({ ...first, parts: [...first.parts, ...mine.map((p) => ({ ...p, on: false }))] }); setOpen('');
  };
  const undo = async () => { if (await ask({ title: 'বদলগুলো বাতিল করবেন?', text: 'শেষবার সেভ করার পর যা বদলেছেন তা মুছে যাবে।', yes: 'বাতিল করুন', danger: true })) { setHome(base); setPhotos({}); } };
  const drop = async (p: HomePart) => { if (await ask({ title: 'অংশটি মুছবেন?', text: `"${nameOf(p)}" অংশটি হোম পাতা থেকে মুছে যাবে।`, yes: 'মুছুন', danger: true })) { setHome((h) => ({ ...h, parts: h.parts.filter((x) => x.id !== p.id) })); setPhotos(({ [p.id]: _, ...rest }) => rest); } };

  const shownButtons = home.buttons.filter(buttonOn).length;
  const note = (p: HomePart) => (p.on === false ? 'বন্ধ' : p.id === 'buttons' ? `${num(shownButtons)}টি বোতাম` : p.own ? 'নিজের বানানো অংশ' : p.count ? `${num(p.count)}টি দেখাবে` : '');
  return <div className={`home-page on-${tab}`}>
    <div className="home-bar">
      <div className="tabs"><button aria-pressed={tab === 'list'} onClick={() => setTab('list')}>সাজান</button><button aria-pressed={tab === 'view'} onClick={() => setTab('view')}>প্রিভিউ</button></div>
      <span className="grow muted">{dirty ? 'বদলগুলো এখনো সেভ হয়নি' : 'সব সেভ করা আছে'}</span>
      <button className="btn plain" onClick={reset}>আগের মতো করুন</button>{dirty && <button className="btn plain" disabled={busy} onClick={undo}>বাতিল</button>}
      <button className="btn" disabled={!dirty || busy} onClick={store_}>{busy ? 'সেভ হচ্ছে…' : 'সেভ করুন'}</button>
    </div>
    <section className="home-list">
      <p className="muted note">বাম পাশের দাগ ধরে টেনে উপর-নিচ করুন। সুইচ বন্ধ করলে অংশটি হোম পাতায় দেখাবে না।</p>
      <div className="part"><div className="part-line"><span className="grip still"><I n="lock" size={18} /></span><span className="part-name">ছবির স্লাইডার<small>সবসময় সবার উপরে থাকে</small></span></div></div>
      <div className={`part ${home.ticker ? '' : 'off'}`}><div className="part-line"><span className="grip still"><I n="lock" size={18} /></span><span className="part-name">"সর্বশেষ" খবরের চলমান লাইন<small>{home.ticker ? '' : 'বন্ধ'}</small></span><Toggle on={home.ticker} label="চলমান লাইন" set={(ticker) => setHome({ ...home, ticker })} /></div></div>
      <ul ref={sort.box} className="parts">{home.parts.map((p, k) => <li key={p.id} id={`part-${p.id}`} style={sort.style(p.id)} className={`part ${p.on === false ? 'off' : ''} ${open === p.id ? 'open' : ''} ${sort.held === p.id ? 'held' : ''}`}>
        <div className="part-line"><button className="grip" aria-label={`${nameOf(p)}: টেনে সরান`} onPointerDown={sort.grab(p.id)}><I n="menu" /></button>
          <span className="part-name">{nameOf(p)}<small>{note(p)}</small></span>
          <button className="icon-btn" aria-label={`${nameOf(p)}: উপরে নিন`} disabled={!k} onClick={() => move(k, k - 1)}><I n="up" /></button><button className="icon-btn" aria-label={`${nameOf(p)}: নিচে নিন`} disabled={k === home.parts.length - 1} onClick={() => move(k, k + 1)}><I n="down" /></button>
          <button className="icon-btn" aria-label={`${nameOf(p)}: সম্পাদনা`} aria-expanded={open === p.id} onClick={() => { setOpen(open === p.id ? '' : p.id); if (open !== p.id) show(p.id); }}><I n="edit" /></button>
          <Toggle on={p.on !== false} label={nameOf(p)} set={(on) => { change(p.id, { on: on ? undefined : false }); if (on) show(p.id); }} /></div>
        {open === p.id && <div className="part-edit">{p.id === 'buttons' ? <Buttons rows={home.buttons} admitting={admitting} set={(buttons) => setHome((h) => ({ ...h, buttons }))} />
          : p.own ? <OwnFields part={p} set={(d) => change(p.id, d)} photo={async (file) => { const [image, full] = await Promise.all([shrinkImage(file, 320, 18_000), shrinkFull(file)]); setPhotos((x) => ({ ...x, [p.id]: full })); change(p.id, { image, photoId: undefined }); }}><button className="btn plain" onClick={() => drop(p)}><I n="trash" size={18} /> এই অংশ মুছুন</button></OwnFields>
            : <><div className="two"><Text label="শিরোনাম (বাংলা)" value={p.title} hint={USUAL[p.id as PartId]} set={(title) => change(p.id, { title })} /><Text label="শিরোনাম (ইংরেজি)" value={p.titleEn} set={(titleEn) => change(p.id, { titleEn })} /></div>
              {COUNTS[p.id as PartId] && <label className="field"><span>কয়টি দেখাবে</span><select value={p.count ?? 0} onChange={(e) => change(p.id, { count: Number(e.target.value) || undefined })}><option value={0}>যেমন ছিল</option>{COUNTS[p.id as PartId]!.map((n) => <option key={n} value={n}>{num(n)}টি</option>)}</select></label>}
              <p className="muted">শিরোনাম খালি রাখলে আগেরটিই থাকবে।</p></>}</div>}
      </li>)}</ul>
      <button className="btn plain add-part" disabled={home.parts.filter((p) => p.own).length >= MAX_OWN} onClick={() => setAdding(true)}><I n="plus" size={18} /> {home.parts.filter((p) => p.own).length >= MAX_OWN ? `নিজের অংশ সর্বোচ্চ ${num(MAX_OWN)}টি` : 'নতুন অংশ যোগ করুন'}</button>
    </section>
    <Preview home={home} photos={photos} tell={frame} pick={pick} />
    {adding && <Drawer title="কেমন অংশ চান?" close={() => setAdding(false)}><div className="kinds">{(Object.keys(KINDS) as (keyof typeof KINDS)[]).map((own) => <button key={own} onClick={() => {
      const id = `own-${trackingCode()}`;
      setHome((h) => ({ ...h, parts: [...h.parts, { id, own, title: 'নতুন অংশ' }] })); setAdding(false); pick(id); setTimeout(() => show(id), 150);
    }}><i className={`kind-${own}`} /><b>{KINDS[own]}</b></button>)}</div></Drawer>}
  </div>;
}

export const Toggle = ({ on, label, set }: { on: boolean; label: string; set: (on: boolean) => void }) => <button type="button" className="toggle" role="switch" aria-checked={on} aria-label={`${label}: দেখাবে`} onClick={() => set(!on)} />;
export const Text = ({ label, value = '', hint, set, area }: { label: string; value?: string; hint?: string; set: (v: string) => void; area?: boolean }) => <label className="field"><span>{label}</span>
  {area ? <textarea rows={5} maxLength={3000} value={value} onChange={(e) => set(e.target.value)} /> : <input value={value} maxLength={80} placeholder={hint} onChange={(e) => set(e.target.value)} />}</label>;

function OwnFields({ part: p, set, photo, children }: { part: HomePart; set: (d: Partial<HomePart>) => void; photo: (f: File) => Promise<void>; children: ReactNode }) {
  const [error, setError] = useState('');
  return <>
    <div className="chips">{(Object.keys(KINDS) as (keyof typeof KINDS)[]).map((k) => <button key={k} aria-pressed={p.own === k} onClick={() => set({ own: k })}>{KINDS[k]}</button>)}</div>
    <div className="two"><Text label="শিরোনাম (বাংলা)" value={p.title} set={(title) => set({ title })} /><Text label="শিরোনাম (ইংরেজি)" value={p.titleEn} set={(titleEn) => set({ titleEn })} /></div>
    {p.own === 'photo' && <div className="field"><span>ছবি</span><span className={`drop ${p.image ? 'filled' : ''}`}>{p.image ? <img src={p.image} alt="" /> : <><I n="photo" size={30} /><span>ছবি বাছাই করুন</span></>}
      <input type="file" accept="image/*" aria-label="ছবি" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; try { await photo(f); setError(''); } catch { setError('ছবিটি খোলা যায়নি। JPG বা PNG দিন।'); } }} /></span>
      {error && <span className="error">{error}</span>}{p.image && <button className="link danger" onClick={() => set({ image: undefined, photoId: undefined })}>ছবি সরান</button>}</div>}
    <Text area label="লেখা (বাংলা)" value={p.text} set={(text) => set({ text })} /><Text area label="লেখা (ইংরেজি)" value={p.textEn} set={(textEn) => set({ textEn })} />
    <p className="muted">খালি লাইন দিলে নতুন অনুচ্ছেদ হয়, লাইনের শুরুতে "- " দিলে তালিকা হয়। ইংরেজি না দিলে ইংরেজি পাতায় বাংলাটিই দেখাবে।</p>
    <div className="two"><Text label="বোতামের লেখা (ঐচ্ছিক)" value={p.button} set={(button) => set({ button, link: p.link || '/notices' })} /><Text label="বোতামের লেখা (ইংরেজি)" value={p.buttonEn} set={(buttonEn) => set({ buttonEn })} /></div>
    {p.button?.trim() && <LinkPicker value={p.link ?? ''} set={(link) => set({ link })} />}
    {children}
  </>;
}

const PLACES: [string, string][] = [['/', 'হোম'], ...Object.entries(SECTIONS as Record<string, string[]>).filter(([k]) => k !== 'gallery/other').map(([k, v]): [string, string] => [`/${k}`, v[0]]), ['/student', 'আমার ফলাফল (শিক্ষার্থী লগইন)']];
type Way = 'place' | 'notices' | 'page' | 'file' | 'web' | 'tel';
const WAYS: Record<Way, string> = { place: 'সাইটের একটি পাতা', notices: 'একটি নোটিশ', page: 'নিজের বানানো পাতা', file: 'একটি ফাইল', web: 'অন্য ওয়েবসাইট', tel: 'ফোন নম্বর' };
/** Where a button leads. Lists are fetched only for the kind that is chosen. */
function LinkPicker({ value, set }: { value: string; set: (to: string) => void }) {
  const [way, setWay] = useState<Way>(() => (value.startsWith('tel:') ? 'tel' : /^https?:/.test(value) ? 'web' : value.startsWith('/notices/') ? 'notices' : value.startsWith('/page/') ? 'page' : 'place'));
  const notices = useList('notices', way === 'notices' ? { sort: ['date', 'desc'], limit: 60 } : null).data;
  const pages = useList('pages', way === 'page' ? {} : null).data;
  const files = useList('files', way === 'file' ? {} : null).data;
  const rows: [string, string][] | undefined = way === 'place' ? PLACES : way === 'notices' ? notices?.map((n) => [`/notices/${keyOf(n)}`, `${n.title} (${fmtDate(n.date)})`]) : way === 'page' ? pages?.map((p) => [`/page/${keyOf(p)}`, p.title]) : way === 'file' ? files?.filter((f) => goodLink(f.url)).map((f) => [f.url, f.title]) : undefined;
  const listed = way !== 'web' && way !== 'tel';
  return <div className="two"><label className="field"><span>চাপ দিলে কোথায় যাবে</span><select value={way} onChange={(e) => { const w = e.target.value as Way; setWay(w); set(w === 'place' ? '/notices' : ''); }}>{Object.entries(WAYS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
    {listed ? <label className="field"><span>কোনটি</span><select value={value} onChange={(e) => set(e.target.value)}>{!rows?.some(([to]) => to === value) && <option value={value}>{rows ? value ? 'এটি আর নেই, নতুন বাছুন' : rows.length ? 'বাছাই করুন' : 'এখনো কিছু নেই' : 'লোড হচ্ছে…'}</option>}{rows?.map(([to, l]) => <option key={to} value={to}>{l}</option>)}</select></label>
      : way === 'web' ? <label className="field"><span>পুরো লিংক</span><input type="url" placeholder="https://…" value={value} onChange={(e) => set(e.target.value.trim())} />{value && !goodLink(value) && <small className="error">https:// দিয়ে শুরু হওয়া পুরো লিংক দিন</small>}</label>
        : <label className="field"><span>ফোন নম্বর</span><input inputMode="tel" placeholder="01…" value={value.replace('tel:', '')} onChange={(e) => { const n = en(e.target.value).replace(/[^\d+]/g, ''); set(n && `tel:${n}`); }} /></label>}</div>;
}

function Buttons({ rows, admitting, set }: { rows: HomeButton[]; admitting: boolean; set: (rows: HomeButton[]) => void }) {
  const [open, setOpen] = useState('');
  const move = (from: number, to: number) => set(reorder(rows, from, to));
  const sort = useSort(rows.map((b) => b.id), move);
  const change = (id: string, d: Partial<HomeButton>) => set(rows.map((b) => (b.id === id ? { ...b, ...d } : b)));
  const enough = (b: HomeButton) => { if (b.on === false || rows.filter((x) => x.on !== false).length > 2) return true; toast('অন্তত ২টি বোতাম রাখতে হবে। পুরো সারি বন্ধ করতে উপরের সুইচ চাপুন।', false); return false; };
  const note = (b: HomeButton) => { const at = phase(b.from, b.till); return b.on === false ? 'বন্ধ' : !goodLink(b.to) ? 'লিংক দেওয়া হয়নি' : at === 'scheduled' ? `${fmtDate(b.from!)} থেকে দেখাবে` : at === 'ended' ? 'সময় শেষ, আর দেখাচ্ছে না' : b.gold ? isGold(b, admitting) ? 'হলুদ বড় বোতাম' : 'ভর্তি বন্ধ, তাই এখন হলুদ নয়' : b.till ? `${fmtDate(b.till)} পর্যন্ত দেখাবে` : ''; };
  return <><ul ref={sort.box} className="parts small">{rows.map((b, k) => <li key={b.id} style={sort.style(b.id)} className={`part ${b.on === false ? 'off' : ''} ${b.gold ? 'golden' : ''} ${sort.held === b.id ? 'held' : ''}`}>
    <div className="part-line"><button className="grip" aria-label={`${b.name}: টেনে সরান`} onPointerDown={sort.grab(b.id)}><I n="menu" size={18} /></button><Icon name={isIcon(b.icon) ? b.icon : 'arrow'} />
      <span className="part-name">{b.name || 'নাম ছাড়া'}<small>{note(b)}</small></span>
      <button className="icon-btn" aria-label={`${b.name}: সম্পাদনা`} aria-expanded={open === b.id} onClick={() => setOpen(open === b.id ? '' : b.id)}><I n="edit" size={18} /></button>
      <Toggle on={b.on !== false} label={b.name} set={(on) => { if (on || enough(b)) change(b.id, { on: on ? undefined : false }); }} /></div>
    {open === b.id && <div className="part-edit">
      <div className="two"><Text label="নাম (বাংলা)" value={b.name} set={(name) => change(b.id, { name })} /><Text label="নাম (ইংরেজি)" value={b.nameEn} set={(nameEn) => change(b.id, { nameEn })} /></div>
      <div className="field"><span>আইকন</span><div className="icons">{(Object.entries(ICONS) as [IconName, string][]).map(([n, l]) => <button key={n} aria-label={l} title={l} aria-pressed={b.icon === n} onClick={() => change(b.id, { icon: n })}><Icon name={n} size={22} /></button>)}</div></div>
      <LinkPicker value={b.to} set={(to) => change(b.id, { to })} />
      <label className="check"><input type="checkbox" checked={Boolean(b.gold)} onChange={(e) => set(rows.map((x) => ({ ...x, gold: x.id === b.id && e.target.checked ? true : undefined })))} /><span>হলুদ বড় বোতাম করুন<small>একসাথে একটিই হলুদ থাকে। ভর্তির আবেদনের বোতাম হলে ভর্তি বন্ধের সময় হলুদ রং নিজেই চলে যায়।</small></span></label>
      <div className="two"><label className="field"><span>যেদিন থেকে (ঐচ্ছিক)</span><input type="date" value={b.from ?? ''} max={b.till} onChange={(e) => change(b.id, { from: e.target.value })} /></label><label className="field"><span>যেদিন পর্যন্ত (ঐচ্ছিক)</span><input type="date" value={b.till ?? ''} min={b.from} onChange={(e) => change(b.id, { till: e.target.value })} /></label></div>
      <div className="actions"><button className="btn plain" disabled={!k} onClick={() => move(k, k - 1)}><I n="up" size={18} /> আগে নিন</button><button className="btn plain" disabled={k === rows.length - 1} onClick={() => move(k, k + 1)}><I n="down" size={18} /> পরে নিন</button><button className="btn plain" onClick={() => { if (enough(b)) set(rows.filter((x) => x.id !== b.id)); }}><I n="trash" size={18} /> মুছুন</button></div></div>}
  </li>)}</ul>
  <button className="btn plain add-part" disabled={rows.length >= MAX_BUTTONS} onClick={() => { const id = trackingCode(); set([...rows, { id, name: 'নতুন বোতাম', icon: 'bell', to: '/notices' }]); setOpen(id); }}><I n="plus" size={18} /> {rows.length >= MAX_BUTTONS ? `সর্বোচ্চ ${num(MAX_BUTTONS)}টি বোতাম` : 'বোতাম যোগ করুন'}</button></>;
}

/** The real home page in a frame, drawn from the unsaved arrangement. */
function Preview({ home, photos, tell, pick }: { home: HomeLayout; photos: Record<string, string>; tell: { current: (m: ToFrame) => void }; pick: (id: string) => void }) {
  const [phone, setPhone] = useState(() => window.innerWidth < 700), [lang, setLang] = useState<Lang>('bn'), [ready, setReady] = useState(false);
  const box = useRef<HTMLDivElement>(null), frame = useRef<HTMLIFrameElement>(null);
  const [room, setRoom] = useState({ w: 0, h: 0 });
  const chosen = useRef(pick); chosen.current = pick;
  tell.current = (m) => frame.current?.contentWindow?.postMessage(m, window.location.origin);
  useEffect(() => {
    const hear = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== frame.current?.contentWindow || (e.data as FromFrame)?.from !== 'home-frame') return;
      const m = e.data as FromFrame;
      if (m.ready) setReady(true);
      if (m.pick && (m.pick.startsWith('own-') || (PARTS as readonly string[]).includes(m.pick))) chosen.current(m.pick);
    };
    window.addEventListener('message', hear);
    const size = new ResizeObserver(([e]) => setRoom({ w: e.contentRect.width, h: e.contentRect.height })); size.observe(box.current!);
    return () => { window.removeEventListener('message', hear); size.disconnect(); };
  }, []);
  // Until it is saved, a new picture exists only here.
  useEffect(() => { if (ready) tell.current({ home: { ...home, parts: home.parts.map((p) => (photos[p.id] && p.image ? { ...p, image: photos[p.id] } : p)) }, lang }); }, [ready, home, photos, lang, tell]);
  const width = phone ? 390 : 1280, scale = room.w ? Math.min(1, room.w / width) : 1;
  return <section className="home-view"><div className="view-bar"><h2>প্রিভিউ</h2>
    <div className="seg"><button aria-pressed={!phone} onClick={() => setPhone(false)}>পিসি</button><button aria-pressed={phone} onClick={() => setPhone(true)}>মোবাইল</button></div>
    <div className="seg"><button aria-pressed={lang === 'bn'} onClick={() => setLang('bn')}>বাংলা</button><button aria-pressed={lang === 'en'} onClick={() => setLang('en')}>English</button></div></div>
    <div className={`view-frame ${phone ? 'phone' : ''}`} ref={box}>{!framed && <iframe ref={frame} title="হোম পাতার প্রিভিউ" src="/?preview=home" style={{ width, height: room.h / scale, transform: `scale(${scale})` }} />}</div>
    <p className="muted">কোনো অংশে চাপ দিলে সেটির সম্পাদনা খুলবে।</p></section>;
}
