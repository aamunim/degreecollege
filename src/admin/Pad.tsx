import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { drawLetter, inkOnly, letterOf, loadSettings, savePdf, savePictures, toPages } from '../lib/letter';
import { store } from '../lib/store';
import type { Notice, PadStyle, Private, Settings } from '../lib/types';
import { bnNum, fmtDate, num, refresh, shrinkImage, today, useDoc, useSettings } from '../lib/util';
import { explain } from './Form';
import { ask, Drawer, Failed, I, isOwner, log, Skeleton, toast, useMe } from './kit';

export const memoText = (prefix: string | undefined, year: string, n: number) => `${prefix || 'নোটিশ'}/${bnNum(year)}/${bnNum(String(n).padStart(3, '0'))}`;
/** Takes the next reference number of the notice's year. */
export async function newMemo(date: string) {
  const year = date.slice(0, 4);
  const { memoPrefix } = await loadSettings();
  const n = await store.nextNumber(year);
  refresh('counters');
  return memoText(memoPrefix, year, n);
}
/** What an approval covers. Changing any of these withdraws it. */
const WORDING = ['title', 'body', 'date', 'urgent', 'memo'] as const;
export const reworded = (a: Record<string, unknown>, b: Record<string, unknown>) => WORDING.some((k) => k in b && (a[k] || '') !== (b[k] || ''));
export const dropPages = (ids: unknown) => store.removeMany('letters', (ids as string[]) ?? []).catch(() => {});

/** One notice on the letterhead: look, download, approve. */
export function PadDrawer({ notice: n, close }: { notice: Notice; close: () => void }) {
  const me = useMe();
  const owner = isOwner(me);
  const secret = useDoc('private', owner ? 'pad' : '');
  const [pages, setPages] = useState<string[]>();
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [tries, setTries] = useState(0);
  const signed = Boolean(n.signed?.length);
  useEffect(() => {
    let live = true;
    setPages(undefined); setFailed(false);
    letterOf(n).then((p) => { if (live) setPages(p); }, () => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [n, tries]);
  const [error, setError] = useState('');
  const act = async (work: () => Promise<string | void>) => {
    setBusy(true); setError('');
    // The drawer covers the toasts, so a failure is also said here.
    try { const done = await work(); if (done) toast(done); } catch (err) { setError(explain(err)); toast(explain(err), false); }
    setBusy(false);
  };
  const change = async (part: Partial<Notice>, text: string) => { await store.save('notices', part as never, n.id); log(me, 'edit', `${text}: ${n.title}`); refresh('notices'); };
  const approve = async () => {
    if (!(await ask({ title: 'এই নোটিশ অনুমোদন দেবেন?', text: 'অধ্যক্ষের নাম, স্বাক্ষর ও সিল বসে PDF চূড়ান্ত হবে এবং সবাই ওয়েবসাইটে দেখবেন।', yes: 'অনুমোদন দিন' }))) return;
    await act(async () => {
      // Someone may have changed the wording since this list was loaded; sign only what is on screen.
      const now = await store.get('notices', n.id);
      if (!now || reworded(n as never, { title: now.title, body: now.body, date: now.date, urgent: now.urgent, memo: now.memo })) { refresh('notices'); throw new Error('notice-reworded'); }
      const sheets = toPages(await drawLetter(now, await loadSettings(), secret.data!, 1.2), 900_000);
      const ids: string[] = [];
      try {
        for (const image of sheets) ids.push(await store.save('letters', { image }));
        await change({ signed: ids }, 'নোটিশ অনুমোদন');
      } catch (err) { await dropPages(ids); throw err; }
      return 'অনুমোদন হয়েছে। ওয়েবসাইটে এখন স্বাক্ষরসহ PDF পাওয়া যাবে।';
    });
  };
  const withdraw = async () => {
    if (!(await ask({ title: 'অনুমোদন তুলে নেবেন?', text: 'ওয়েবসাইটের PDF থেকে স্বাক্ষর ও সিল সরে যাবে। যাঁরা আগে নামিয়েছেন, তাঁদের কপি থেকে যাবে।', yes: 'তুলে নিন', danger: true }))) return;
    await act(async () => { const old = n.signed; await change({ signed: [] }, 'অনুমোদন প্রত্যাহার'); await dropPages(old); return 'অনুমোদন তুলে নেওয়া হয়েছে।'; });
  };
  return <Drawer wide title="কলেজের প্যাডে নোটিশ" close={close}>
    <div className="pad-info"><p><b>{n.title}</b><small>{n.memo ? `স্মারক নং: ${n.memo}` : 'স্মারক নং নেই'} · {fmtDate(n.date)}</small></p><span className={`pill ${signed ? 'g' : 'y'}`}>{signed ? 'অনুমোদিত' : 'স্বাক্ষর ছাড়া'}</span></div>
    <div className="actions">
      <button className="btn" disabled={!pages} onClick={() => act(() => savePdf(n, pages!))}><I n="download" size={18} /> PDF নামান</button>
      <button className="btn plain" disabled={!pages} onClick={() => act(() => savePictures(n, pages!))}><I n="photo" size={18} /> ছবি নামান</button>
      {!n.memo && !signed && <button className="btn plain" disabled={busy} onClick={() => act(async () => { await change({ memo: await newMemo(n.date) }, 'স্মারক নং'); })}>স্মারক নং বসান</button>}
      {owner && (signed ? <button className="btn plain" disabled={busy} onClick={withdraw}>অনুমোদন তুলে নিন</button>
        : secret.data?.signature ? <button className="btn gold" disabled={busy || !pages} onClick={approve}><I n="check" size={18} /> {busy ? 'অপেক্ষা করুন…' : 'অনুমোদন দিন'}</button> : null)}
    </div>
    {error && <p className="error" role="alert">{error}</p>}
    {owner && !signed && (secret.data === null || (secret.data && !secret.data.signature)) && <p className="hint">অনুমোদন দিতে আগে <Link to="/admin/pad">কলেজের প্যাড</Link> পাতায় অধ্যক্ষের স্বাক্ষর দিন।</p>}
    {!owner && !signed && <p className="hint">স্বাক্ষর ও সিল শুধু প্রধান এডমিন বসাতে পারেন।</p>}
    {n.pad === false && <p className="hint">এই PDF ওয়েবসাইটে দেখানো হচ্ছে না। নোটিশের সম্পাদনায় "এই লেখা থেকে PDF" টিক দিলে দেখাবে।</p>}
    {failed ? <Failed retry={() => setTries(tries + 1)} text="প্যাডটি তৈরি করা যায়নি।" /> : pages ? <Sheets pages={pages} /> : <Skeleton />}
  </Drawer>;
}
/** In the notice form: the PDF that will be made from the text being written. */
export function PadFile({ read }: { read: () => Record<string, unknown> }) {
  const [shown, setShown] = useState<{ pages?: string[]; error?: string } | null>(null);
  const look = async () => {
    const v = read();
    if (!String(v.title ?? '').trim() || !String(v.body ?? '').trim()) return setShown({ error: 'আগে শিরোনাম ও বিস্তারিত লিখুন।' });
    setShown({});
    try { setShown({ pages: toPages(await drawLetter({ ...v, id: String(v.id ?? 'new'), urgent: v.urgent === 'on', date: String(v.date || today()) } as Notice, await loadSettings())) }); } catch { setShown({ error: 'প্যাডটি তৈরি করা যায়নি। আবার চেষ্টা করুন।' }); }
  };
  return <div className="made"><span><I n="page" size={20} /> <span><b>নোটিশ (কলেজের প্যাডে).pdf</b><small>লেখা থেকে নিজেই তৈরি হবে</small></span></span><button type="button" className="btn plain" onClick={look}>দেখে নিন</button>
    {shown?.error && <p className="error" role="alert">{shown.error}</p>}
    {shown && !shown.error && <Drawer wide title="প্যাডে যেমন দেখাবে" close={() => setShown(null)}><p className="muted">{!read().memo && 'স্মারক নং প্রকাশ করার সময় বসবে। '}স্বাক্ষর ও সিল বসবে অনুমোদন দিলে।</p>{shown.pages ? <Sheets pages={shown.pages} /> : <Skeleton />}</Drawer>}</div>;
}
const Sheets = ({ pages }: { pages: string[] }) => <div className="sheets">{pages.map((p, i) => <img key={i} src={p} alt={`পাতা ${num(i + 1)}`} />)}</div>;

const STYLES: Record<PadStyle, string> = { formal: 'প্রচলিত', arch: 'খিলান', own: 'নিজের প্যাড' };
const SAMPLE: Notice = { id: 'sample', category: '', pinned: false, date: today(), title: 'নমুনা নোটিশের বিষয় এখানে থাকবে', body: 'এতদ্বারা কলেজের সকল শিক্ষার্থীকে জানানো যাচ্ছে যে, নোটিশের বিস্তারিত লেখা এভাবে প্যাডে বসবে। লেখা লম্বা হলে নিজে থেকেই পরের পাতায় যাবে।\n\n১। প্রথম নির্দেশনা এখানে থাকবে।\n২। দ্বিতীয় নির্দেশনা এখানে থাকবে।' };
type Look = Required<Pick<Settings, 'padStyle' | 'padPaper' | 'padTop' | 'padBottom' | 'memoPrefix'>>;

/** The letterhead itself, the numbering, and the signature. Owners only. */
export function PadPage() {
  const site = useDoc('settings', 'site'), secret = useDoc('private', 'pad'), counter = useDoc('counters', today().slice(0, 4));
  const broken = [site, secret, counter].filter((q) => q.error);
  if (broken.length) return <Failed retry={() => broken.forEach((q) => q.reload())} text="তথ্য আনা যায়নি। Firebase-এ নতুন Rules বসানো হয়েছে কি না দেখুন।" />;
  if (site.data === undefined || secret.data === undefined || counter.data === undefined) return <Skeleton />;
  return <PadForm fresh={!site.data} secret={secret.data ?? { id: 'pad' }} last={counter.data?.last ?? 0} />;
}
function PadForm({ fresh, secret, last }: { fresh: boolean; secret: Private; last: number }) {
  const me = useMe();
  const s = useSettings();
  const year = today().slice(0, 4);
  const [look, setLook] = useState<Look>({ padStyle: s.padStyle ?? 'formal', padPaper: s.padPaper ?? '', padTop: s.padTop ?? 18, padBottom: s.padBottom ?? 8, memoPrefix: s.memoPrefix ?? '' });
  const [ink, setInk] = useState({ signature: secret.signature ?? '', seal: secret.seal ?? '' });
  const [next, setNext] = useState(String(last + 1));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (part: Partial<Look>) => setLook((l) => ({ ...l, ...part }));
  const pick = async (file: File | undefined, use: (f: File) => Promise<void>) => {
    if (!file) return;
    setError('');
    try { await use(file); } catch { setError('ছবিটি খোলা যায়নি বা লেখা পাওয়া যায়নি। সাদা কাগজে কালো বা নীল কালির পরিষ্কার ছবি দিন।'); }
  };
  const prefix = look.memoPrefix.trim().replace(/\/+$/, '');
  const number = Math.max(last + 1, Math.floor(Number(next)) || 0);
  const save = async () => {
    if (look.padStyle === 'own' && !look.padPaper) return setError('নিজের প্যাডের ছবি দিন, অথবা অন্য প্যাড বাছুন।');
    setBusy(true); setError('');
    try {
      const old = s.padPaper, isNew = look.padPaper.startsWith('data:');
      const padPaper = isNew ? await store.save('photos', { image: look.padPaper }) : look.padPaper;
      const { id: _, ...rest } = s;
      await store.save('settings', { ...(fresh ? rest : {}), ...look, padPaper, memoPrefix: prefix } as never, 'site');
      await store.save('private', ink, 'pad');
      // Never step back behind a number someone was given meanwhile.
      if (number > last + 1) await store.save('counters', { last: Math.max(number - 1, (await store.get('counters', year))?.last ?? 0) }, year);
      set({ padPaper });
      if (old && old !== padPaper) await store.remove('photos', old).catch(() => {});
      refresh('settings'); refresh('private'); refresh('counters');
      log(me, 'edit', 'কলেজের প্যাড'); toast('সংরক্ষণ হয়েছে।');
    } catch (err) { setError(explain(err)); }
    setBusy(false);
  };
  return <div className="pad-page"><div className="stack">
    <section className="box"><h2>কোন প্যাড</h2><p className="muted note">নতুন নোটিশ ও স্বাক্ষর ছাড়া সব PDF এই প্যাডে হবে। আগে অনুমোদন দেওয়া নোটিশ বদলাবে না।</p>
      <div className="tabs">{(Object.keys(STYLES) as PadStyle[]).map((k) => <button key={k} aria-pressed={look.padStyle === k} onClick={() => set({ padStyle: k })}>{STYLES[k]}</button>)}</div>
      {look.padStyle === 'own' && <div className="form"><p className="muted">কলেজের খালি প্যাড স্ক্যান করে বা সোজা উপর থেকে ছবি তুলে দিন। কাগজের বাইরের অংশ কেটে নেবেন।</p>
        <Upload label={look.padPaper ? 'অন্য ছবি দিন' : 'প্যাডের ছবি দিন'} onFile={(f) => pick(f, async (file) => set({ padPaper: await shrinkImage(file, 1754, 600_000) }))} />
        <label><span>উপরে ছাপা অংশ: {num(look.padTop)}%</span><input type="range" min={5} max={40} value={look.padTop} onChange={(e) => set({ padTop: +e.target.value })} /></label>
        <label><span>নিচে ছাপা অংশ: {num(look.padBottom)}%</span><input type="range" min={2} max={30} value={look.padBottom} onChange={(e) => set({ padBottom: +e.target.value })} /></label></div>}</section>
    <section className="box"><h2>স্মারক নং</h2><p className="muted note">নোটিশ প্রকাশ করলে পরের নম্বরটি নিজে থেকে বসে। প্রতি বছর আবার ০০১ থেকে শুরু হয়।</p>
      <div className="form"><div className="fields"><label><span>শুরুর অংশ</span><input value={look.memoPrefix} placeholder="নোটিশ" maxLength={40} onChange={(e) => set({ memoPrefix: e.target.value })} /><small>যেমন: হকেআডিক/নোটিশ</small></label>
        <label><span>{num(year)} সালের পরের নম্বর</span><input type="number" min={last + 1} value={next} onChange={(e) => setNext(e.target.value)} /><small>খাতায় আগে নম্বর দেওয়া থাকলে তার পরেরটি লিখুন</small></label></div>
        <p>পরের নোটিশ: <b>{memoText(prefix, year, number)}</b></p></div></section>
    <section className="box"><h2>স্বাক্ষর ও সিল</h2><p className="muted note">সাদা কাগজে দেওয়া স্বাক্ষর ও সিলের ছবি দিন, কাগজের সাদা অংশ নিজে থেকেই মুছে যাবে। শুধু প্রধান এডমিন এগুলো দেখতে পান, আর অনুমোদন দিলে তবেই নোটিশে বসে।</p>
      <div className="inks"><Ink title="অধ্যক্ষের স্বাক্ষর" src={ink.signature} onFile={(f) => pick(f, async (file) => { const signature = await inkOnly(file, 700); setInk((x) => ({ ...x, signature })); })} clear={() => setInk((x) => ({ ...x, signature: '' }))} />
        <Ink title="কলেজের সিল" src={ink.seal} onFile={(f) => pick(f, async (file) => { const seal = await inkOnly(file, 420); setInk((x) => ({ ...x, seal })); })} clear={() => setInk((x) => ({ ...x, seal: '' }))} /></div></section>
    {error && <p className="error" role="alert">{error}</p>}
    <div className="actions"><button className="btn" disabled={busy} onClick={save}>{busy ? 'সংরক্ষণ হচ্ছে…' : 'সংরক্ষণ করুন'}</button></div>
  </div><section className="box pad-preview"><h2>দেখতে যেমন হবে</h2><Preview s={{ ...s, ...look }} ink={ink} memo={memoText(prefix, year, number)} /></section></div>;
}
const Upload = ({ label, onFile }: { label: string; onFile: (f?: File) => void }) => <span className="btn plain upload"><I n="photo" size={18} /> {label}<input type="file" accept="image/*" aria-label={label} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; onFile(f); }} /></span>;
const Ink = ({ title, src, onFile, clear }: { title: string; src: string; onFile: (f?: File) => void; clear: () => void }): ReactNode => <div><b>{title}</b><span className="ink">{src ? <img src={src} alt={title} /> : 'দেওয়া হয়নি'}</span>
  <span className="actions"><Upload label={src ? `${title} বদলান` : `${title} দিন`} onFile={onFile} />{src && <button className="link danger" onClick={clear}>সরান</button>}</span></div>;
function Preview({ s, ink, memo }: { s: Settings; ink: { signature: string; seal: string }; memo: string }) {
  const [page, setPage] = useState('');
  const turn = useRef(0);
  const key = JSON.stringify([s.padStyle, s.padPaper, s.padTop, s.padBottom, ink, memo]);
  useEffect(() => {
    const mine = ++turn.current;
    // Sliders and typing change many times a second.
    const wait = setTimeout(() => {
      drawLetter({ ...SAMPLE, memo }, s, ink.signature || ink.seal ? { id: 'pad', ...ink } : undefined).then((c) => { if (mine === turn.current) setPage(toPages(c)[0]); }, () => {});
    }, 120);
    return () => clearTimeout(wait);
  }, [key]);
  return page ? <Sheets pages={[page]} /> : <Skeleton />;
}
/** Shown when a notice went out without its number. */
export const memoFailed = () => toast('নোটিশ প্রকাশ হয়েছে, কিন্তু স্মারক নং বসেনি। প্যাড খুলে "স্মারক নং বসান" চাপুন।', false);
