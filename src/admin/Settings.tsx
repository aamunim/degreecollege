import { useEffect, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { setTrial } from '../lib/design';
import { store } from '../lib/store';
import type { Design } from '../lib/types';
import { num, refresh, today, useDoc, useSettings } from '../lib/util';
import { explain, Form, type Row } from './Form';
import { ask, download, Failed, I, log, Skeleton, toast, useMe } from './kit';
import { schemas, settingsTabs } from './schema';

export function useSite() {
  const me = useMe();
  const q = useDoc('settings', 'site');
  const s = useSettings();
  // The first save also stores the defaults, so the site stops counting as empty with half its details missing.
  const save = async (d: object, what: string) => {
    const { id: _, ...rest } = s;
    await store.save('settings', { ...(q.data ? {} : rest), ...d } as never, 'site');
    refresh('settings'); log(me, 'edit', what);
  };
  return { q, s, save };
}

export function Settings() {
  const { q, s, save } = useSite();
  const [params, setParams] = useSearchParams();
  const at = params.get('tab') ?? '';
  const tab = settingsTabs.find((t) => t.id === at) ?? settingsTabs[0];
  const button = (id: string, label: string, icon: Parameters<typeof I>[0]['n']) => <button key={id} aria-pressed={(at === 'backup' ? at : tab.id) === id} onClick={() => setParams({ tab: id }, { replace: true })}><I n={icon} size={18} /> {label}</button>;
  if (at === 'design') return <Navigate to="/admin/design" replace />; // where it used to be
  if (q.error) return <Failed retry={q.reload} />;
  if (q.data === undefined) return <Skeleton />;
  return <>
    <div className="tabs">{settingsTabs.map((t) => button(t.id, t.label, t.icon))}{button('backup', 'ব্যাকআপ', 'download')}</div>
    {at === 'backup' ? <Backup /> : <section className="box" key={tab.id}>{tab.note && <p className="muted note">{tab.note}</p>}
      <Form fields={tab.fields} row={s as unknown as Row} save={async (d) => { await save(d, `কলেজের তথ্য: ${tab.label}`); toast('সংরক্ষণ হয়েছে।'); }} /></section>}
  </>;
}

const DESIGNS: { id: Design; name: string; text: string }[] = [
  { id: 'classic', name: 'ক্লাসিক', text: 'শুরু থেকে যে ডিজাইনটি চলছে। সোজাসাপটা সাজানো, সব পর্দায় উপরে মেনু।' },
  { id: 'arch', name: 'খিলান', text: 'নেভি ও সোনালি। কোর্সের দরজা, নোটিশের ট্যাব, ছবি-ভিডিওর কোলাজ আর মোবাইলে নিচের মেনু।' },
  { id: 'river', name: 'নদী ও শাপলা', text: 'সবুজ, আকাশি ও শাপলার গোলাপি। শুরুতেই খোঁজার ঘর, "আপনি কে?" দেখে দরকারি কাজ, আর মোবাইলে নিচের মেনু।' },
];
/** Which look visitors get. Both read the same content, so switching back and forth loses nothing. */
export function Designs() {
  const { q, s, save } = useSite();
  const now = s.design ?? 'classic';
  const go = useNavigate();
  const [busy, setBusy] = useState(false);
  useEffect(() => setTrial(null), []);
  const pick = async (d: (typeof DESIGNS)[number]) => {
    setBusy(true);
    try { await save({ design: d.id }, `ওয়েবসাইট ডিজাইন: ${d.name}`); toast(`"${d.name}" ডিজাইন চালু হয়েছে।`); } catch (err) { toast(explain(err), false); }
    setBusy(false);
  };
  const open = async (riverHero: 'drawn' | 'slides', label: string) => {
    setBusy(true);
    try { await save({ riverHero }, `নদী ও শাপলা ডিজাইনের শুরুর ছবি: ${label}`); toast('সংরক্ষণ হয়েছে।'); } catch (err) { toast(explain(err), false); }
    setBusy(false);
  };
  if (q.error) return <Failed retry={q.reload} />;
  if (q.data === undefined) return <Skeleton />;
  return <section className="box"><p className="muted note">যেটি চালু করবেন, সবাই ওয়েবসাইটে সেটিই দেখবেন। নোটিশ, ছবি বা অন্য কোনো তথ্য বদলাবে না, আর যেকোনো সময় আগেরটিতে ফেরা যাবে।</p>
    <div className="designs">{DESIGNS.map((d) => <article key={d.id} className={now === d.id ? 'on' : ''}><Sketch id={d.id} />
      <h2>{d.name}{now === d.id && <span className="tag approved">এখন চলছে</span>}</h2><p className="muted">{d.text}</p>
      <div className="actions">{now !== d.id && <button className="btn" disabled={busy} onClick={() => pick(d)}>এই ডিজাইন চালু করুন</button>}
        <button className="btn plain" onClick={() => { go('/'); setTrial(d.id); }}><I n="site" size={18} /> দেখে নিন</button></div>
      {d.id === 'river' && <fieldset className="river-hero"><legend>হোম পাতার শুরুর ছবি</legend>{([['drawn', 'আঁকা দৃশ্য (নদী ও কলেজ)'], ['slides', 'আপনার স্লাইডের ছবি']] as const).map(([v, label]) => <label key={v}><input type="radio" name="riverHero" checked={(s.riverHero ?? 'drawn') === v} disabled={busy} onChange={() => open(v, label)} /> {label}</label>)}</fieldset>}</article>)}</div></section>;
}
const Sketch = ({ id }: { id: Design }) => id === 'river' ? <svg viewBox="0 0 320 200" aria-hidden="true"><path fill="#fff" d="M0 0h320v200H0z" /><path fill="#c2255c" d="M262 5h44v12h-44z" /><path fill="#d5e2db" d="M14 8h64v6H14zM150 8h24v6h-24zM182 8h24v6h-24zM214 8h24v6h-24z" /><path fill="#bfe3f1" d="M0 22h320v62H0z" /><path fill="#fdfcf6" d="M170 48h110v26H170z" /><path fill="#177354" d="M208 48l17-13 17 13z" /><path fill="#8ec063" d="M0 72h320v8H0z" /><path fill="#3f94a4" d="M0 80h320v24H0z" /><path fill="#0f3440" d="M14 32h84v8H14z" /><path fill="#fff" d="M14 48h104v14H14z" /><path fill="#c2255c" d="M104 48h14v14h-14zM236 98q-14-14 0-18 0-10 8-14 8 4 8 14 14 4 0 18z" /><path fill="#0c5a43" d="M0 104h320v36H0z" /><path fill="#fff" d="M14 112h70v10H14z" /><path fill="#5c9280" d="M110 112h90v8h-90zM214 112h90v8h-90zM110 126h90v8h-90zM214 126h90v8h-90z" /><path fill="#d5ecf5" d="M14 150h84v50H14z" /><path fill="#d5e2db" d="M110 152h196v6H110zM110 166h196v6H110zM110 180h196v6H110z" /></svg> : <svg viewBox="0 0 320 200" aria-hidden="true"><path fill="#fff" d="M0 0h320v200H0z" /><path fill="#0f2f57" d="M0 14h320v10H0z" /><path fill="#a5d3ec" d="M0 24h320v62H0z" /><path fill="#fff" d="M110 40h100v6H110z" />
  {id === 'classic' ? <><path fill="#e9f3fa" d="M22 76h276v20H22z" /><path fill="#0f2f57" d="M22 106h178v14H22z" /><path fill="#d5e1eb" d="M22 124h178v5H22zM22 133h178v5H22z" /><path fill="#cfe3f1" d="M226 138v-16a16 16 0 0132 0v16z" /><path fill="#0f2f57" d="M50 200v-20a30 30 0 0160 0v20z" /><path fill="#0d6a6b" d="M130 200v-20a30 30 0 0160 0v20z" /><path fill="#8c2f3f" d="M210 200v-20a30 30 0 0160 0v20z" /></>
    : <><path fill="#e9f3fa" d="M22 76h276v20H22z" /><path fill="#f2a91e" d="M22 76h92v20H22z" /><path fill="#0f2f57" d="M22 104h30v6H22zM22 110h178v12H22z" /><path fill="#d5e1eb" d="M56 104h30v6H56zM90 104h30v6H90zM22 126h178v5H22zM214 110h84v9h-84zM214 122h84v9h-84z" />{[['#14406f', 50], ['#128082', 130], ['#a53b4d', 210]].map(([c, x]) => <g key={c}><path fill="#ffe7ad" d={`M${x} 172v-4a30 28 0 0160 0v4z`} /><path fill={String(c)} d={`M${x} 172h29v28H${x}zM${Number(x) + 31} 172h29v28h-29z`} /></g>)}</>}</svg>;

function Backup() {
  const [step, setStep] = useState('');
  const run = async () => {
    if (!(await ask({ title: 'সব তথ্য নামাবেন?', text: 'ফাইলটিতে শিক্ষার্থী ও আবেদনকারীদের ব্যক্তিগত তথ্য থাকবে। নিরাপদ জায়গায় রাখুন, কাউকে দেবেন না।', yes: 'নামান' }))) return;
    const cols = [...schemas.map((s) => s.col), 'gallery', 'albums', 'videoAlbums', 'drafts', 'contacts', 'settings', 'admissions', 'admissionStatus', 'photos', 'letters', 'counters', 'redirects', 'missing', 'admins', 'activity'] as const;
    const data: Record<string, unknown> = {};
    try {
      for (const [k, col] of cols.entries()) { setStep(`${num(k + 1)}/${num(cols.length)} নামছে…`); data[col] = await store.list(col); }
      download(`college-backup-${today()}.json`, JSON.stringify({ savedAt: new Date().toISOString(), data }), 'application/json');
      toast('ব্যাকআপ নামানো হয়েছে।');
    } catch (err) { toast(explain(err).replace('সংরক্ষণ', 'ব্যাকআপ'), false); }
    setStep('');
  };
  return <section className="box"><h2>সব তথ্যের ব্যাকআপ</h2><p className="muted note">ওয়েবসাইট, শিক্ষার্থী ও ভর্তির সব তথ্য এবং ছবি একটি ফাইলে নামবে। মাসে একবার নামিয়ে রাখা ভালো। পাসওয়ার্ড এবং অধ্যক্ষের স্বাক্ষর ও সিলের আসল ছবি এতে থাকে না।</p><button className="btn" disabled={Boolean(step)} onClick={run}><I n="download" size={18} /> {step || 'ব্যাকআপ নামান'}</button></section>;
}
