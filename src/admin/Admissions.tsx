import { useState } from 'react';
import { flushSync } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { store } from '../lib/store';
import type { Admission, Status } from '../lib/types';
import { dialable, en, fmtDate, num, refresh, STATUS, today, useCount, useList, whatsappLink } from '../lib/util';
import { StatusTag } from '../ui';
import { explain } from './Form';
import { ask, can, downloadCsv, Empty, Failed, I, log, Skeleton, toast, useMe, usePager } from './kit';

const facts = (a: Admission): [string, string][] => [
  ['পিতা', a.father], ['মাতা', a.mother], ['জন্ম', fmtDate(a.birthDate)], ['মোবাইল', num(a.phone)], ['ঠিকানা', a.address], ['বিভাগ', a.group || '-'],
  ['এসএসসি', `${a.sscBoard}, রোল ${num(a.sscRoll)}, ${num(a.sscYear)}, জিপিএ ${num(a.sscGpa)}`], ['আবেদনের তারিখ', fmtDate(a.createdAt)], ['ট্র্যাকিং কোড', a.id]];

export function Admissions() {
  const me = useMe();
  const go = useNavigate();
  const [filter, setFilter] = useState<Status | ''>('pending');
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState('');
  const [printing, setPrinting] = useState('');
  // Applications carry photos, so only the chosen status is downloaded; the other tabs just count.
  const q = useList('admissions', filter ? { where: ['status', filter] } : undefined);
  const counts = { pending: useCount('admissions', { where: ['status', 'pending'] }), approved: useCount('admissions', { where: ['status', 'approved'] }), rejected: useCount('admissions', { where: ['status', 'rejected'] }), '': useCount('admissions') };
  const rows = q.data?.filter((a) => en(`${a.name} ${a.phone} ${a.program} ${a.id} ${a.father}`).toLowerCase().includes(en(search).toLowerCase())).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const { shown, pager } = usePager(rows ?? [], 10, `${filter}/${search}`);

  const act = async (a: Admission, work: () => Promise<unknown>, text: string, kind: 'edit' | 'remove' = 'edit') => {
    setBusy(a.id);
    try { await work(); log(me, kind, `ভর্তি: ${a.name}, ${text}`); toast(`${a.name}: ${text}`); } catch (err) { toast(explain(err), false); }
    setBusy('');
    refresh('admissions');
  };
  const decide = (a: Admission, s: Status) => act(a, () => store.decideAdmission(a.id, s), STATUS[s]);
  const remove = async (a: Admission) => {
    if (await ask({ danger: true, title: `${a.name}-এর আবেদন মুছবেন?`, text: 'আবেদনকারী আর কোড দিয়ে অবস্থা দেখতে পারবেন না।', yes: 'মুছে ফেলুন' }))
      await act(a, async () => { await store.remove('admissions', a.id); await store.remove('admissionStatus', a.id); }, 'মুছে ফেলা হয়েছে', 'remove');
  };
  const print = (id: string) => { flushSync(() => setPrinting(id)); window.print(); setPrinting(''); };
  const csv = () => downloadCsv(`ভর্তির-আবেদন-${today()}`, ['নাম', 'কোর্স', 'অবস্থা', ...facts(rows![0]).map(([k]) => k)], rows!.map((a) => [a.name, a.program, STATUS[a.status], ...facts(a).map(([, v]) => en(v))]));

  return <>
    <div className="bar"><label className="search"><I n="search" size={18} /><input type="search" aria-label="খুঁজুন" placeholder="নাম, মোবাইল বা কোড দিয়ে খুঁজুন" value={search} onChange={(e) => setSearch(e.target.value)} /></label>
      <button className="btn plain" disabled={!rows?.length} onClick={csv}><I n="download" size={18} /> Excel (CSV)</button></div>
    <div className="chips">{(['pending', 'approved', 'rejected', ''] as const).map((s) => <button key={s} aria-pressed={filter === s} onClick={() => setFilter(s)}>{s ? STATUS[s] : 'সব'} <i>{counts[s] === undefined ? '…' : num(counts[s])}</i></button>)}</div>
    {q.error ? <Failed retry={q.reload} /> : !rows ? <Skeleton rows={3} /> : !rows.length ? <Empty text={search ? 'কিছু পাওয়া যায়নি।' : 'এখানে কোনো আবেদন নেই।'} />
      : <div className="stack">{shown.map((a, k) => <article className={`box application ${printing === a.id ? 'print' : ''}`} key={a.id} style={{ '--i': k } as React.CSSProperties}>
        {a.photo ? <img src={a.photo} alt="" /> : <span className="no-photo"><I n="person" size={48} /></span>}
        <div><div className="app-head"><div><h2>{a.name}</h2><p>{a.program}</p></div><StatusTag status={a.status} /></div>
          <dl>{facts(a).map(([key, v]) => <div key={key}><dt>{key}</dt><dd>{v}</dd></div>)}</dl>
          <div className="actions">
            {a.status === 'pending' ? <><button className="btn green" disabled={busy === a.id} onClick={() => decide(a, 'approved')}><I n="check" size={18} /> অনুমোদন</button><button className="btn plain" disabled={busy === a.id} onClick={() => decide(a, 'rejected')}>বাতিল করুন</button></>
              : <button className="btn plain" disabled={busy === a.id} onClick={() => decide(a, 'pending')}><I n="undo" size={18} /> সিদ্ধান্ত বদলান</button>}
            {a.status === 'approved' && can(me, 'students') && <button className="btn" onClick={() => go('/admin/students', { state: { create: { name: a.name, phone: a.phone, program: a.program } } })}><I n="cap" size={18} /> শিক্ষার্থী বানান</button>}
            <span className="tools">
              {dialable(a.phone) && <a className="icon-btn" href={`tel:${dialable(a.phone)}`} aria-label="কল করুন" title="কল করুন"><I n="phone" size={18} /></a>}
              {whatsappLink(a.phone) && <a className="icon-btn" href={whatsappLink(a.phone)} target="_blank" rel="noreferrer" aria-label="WhatsApp" title="WhatsApp"><I n="chat" size={18} /></a>}
              <button className="icon-btn" aria-label="প্রিন্ট" title="প্রিন্ট" onClick={() => print(a.id)}><I n="print" size={18} /></button>
              <button className="icon-btn danger" aria-label="মুছুন" title="মুছুন" onClick={() => remove(a)}><I n="trash" size={18} /></button></span>
          </div></div></article>)}</div>}
    {pager}
  </>;
}
