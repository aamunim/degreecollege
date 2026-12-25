import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { store } from '../lib/store';
import { num, refresh, today, useDoc, useSettings } from '../lib/util';
import { explain, Form, type Row } from './Form';
import { ask, download, Failed, I, log, Skeleton, toast, useMe } from './kit';
import { schemas, settingsTabs } from './schema';

export function Settings() {
  const me = useMe();
  const q = useDoc('settings', 'site');
  const s = useSettings();
  const [params, setParams] = useSearchParams();
  const tab = settingsTabs.find((t) => t.id === params.get('tab')) ?? (params.get('tab') === 'backup' ? null : settingsTabs[0]);
  const button = (id: string, label: string, icon: Parameters<typeof I>[0]['n']) => <button key={id} aria-pressed={(tab?.id ?? 'backup') === id} onClick={() => setParams({ tab: id }, { replace: true })}><I n={icon} size={18} /> {label}</button>;
  if (q.error) return <Failed retry={q.reload} />;
  if (q.data === undefined) return <Skeleton />;
  return <>
    <div className="tabs">{settingsTabs.map((t) => button(t.id, t.label, t.icon))}{button('backup', 'ব্যাকআপ', 'download')}</div>
    {tab ? <section className="box" key={tab.id}>{tab.note && <p className="muted note">{tab.note}</p>}
      <Form fields={tab.fields} row={s as unknown as Row} save={async (d) => {
        // The first save also stores the defaults, so the site stops counting as empty with half its details missing.
        const { id: _, ...rest } = s;
        await store.save('settings', { ...(q.data ? {} : rest), ...d } as never, 'site');
        refresh('settings'); log(me, 'edit', `কলেজের তথ্য: ${tab.label}`); toast('সংরক্ষণ হয়েছে।');
      }} /></section> : <Backup />}
  </>;
}

function Backup() {
  const [step, setStep] = useState('');
  const run = async () => {
    if (!(await ask({ title: 'সব তথ্য নামাবেন?', text: 'ফাইলটিতে শিক্ষার্থী ও আবেদনকারীদের ব্যক্তিগত তথ্য থাকবে। নিরাপদ জায়গায় রাখুন, কাউকে দেবেন না।', yes: 'নামান' }))) return;
    const cols = [...schemas.map((s) => s.col), 'gallery', 'albums', 'videoAlbums', 'drafts', 'contacts', 'settings', 'admissions', 'admissionStatus', 'photos', 'admins', 'activity'] as const;
    const data: Record<string, unknown> = {};
    try {
      for (const [k, col] of cols.entries()) { setStep(`${num(k + 1)}/${num(cols.length)} নামছে…`); data[col] = await store.list(col); }
      download(`college-backup-${today()}.json`, JSON.stringify({ savedAt: new Date().toISOString(), data }), 'application/json');
      toast('ব্যাকআপ নামানো হয়েছে।');
    } catch (err) { toast(explain(err).replace('সংরক্ষণ', 'ব্যাকআপ'), false); }
    setStep('');
  };
  return <section className="box"><h2>সব তথ্যের ব্যাকআপ</h2><p className="muted note">ওয়েবসাইট, শিক্ষার্থী ও ভর্তির সব তথ্য এবং ছবি একটি ফাইলে নামবে। মাসে একবার নামিয়ে রাখা ভালো। পাসওয়ার্ড এতে থাকে না।</p><button className="btn" disabled={Boolean(step)} onClick={run}><I n="download" size={18} /> {step || 'ব্যাকআপ নামান'}</button></section>;
}
