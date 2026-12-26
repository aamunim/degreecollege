import { useEffect, useState } from 'react';
import { helplines, WhatsApp } from '../Helpline';
import { trackingCode } from '../lib/ids';
import type { HelpContact } from '../lib/types';
import { dialable, num } from '../lib/util';
import { Icon } from '../ui';
import { explain } from './Form';
import { Text, Toggle } from './HomeEditor';
import { ask, Empty, Failed, I, Skeleton, toast } from './kit';
import { useSite } from './Settings';
import { reorder, useSort } from './sort';

/** Without empty fields, in one order of keys, so that lists can also be compared. */
const tidy = (rows: HelpContact[]) => rows.map((h) => Object.fromEntries(Object.entries(h).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v]).filter(([, v]) => v !== '' && v !== undefined && v !== true).sort(([a], [b]) => (String(a) < String(b) ? -1 : 1))) as HelpContact);
/** Work not saved yet stays while the admin looks at another page of the panel. */
let kept: HelpContact[] | null = null;

export function Helplines() {
  const { q, s, save } = useSite();
  if (q.error) return <Failed retry={q.reload} />;
  if (q.data === undefined) return <Skeleton />;
  return <Editor saved={helplines(s)} save={(rows) => save({ helplines: rows }, `হেল্পলাইন: ${num(rows.length)} জন`)} />;
}

function Editor({ saved, save }: { saved: HelpContact[]; save: (rows: HelpContact[]) => Promise<void> }) {
  const [rows, setRows] = useState(kept ?? saved);
  const [open, setOpen] = useState(''), [busy, setBusy] = useState(false);
  const dirty = JSON.stringify(tidy(rows)) !== JSON.stringify(tidy(saved));
  useEffect(() => { kept = dirty ? rows : null; }, [rows, dirty]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  const move = (from: number, to: number) => setRows((r) => reorder(r, from, to));
  const sort = useSort(rows.map((h) => h.id), move);
  const change = (id: string, d: Partial<HelpContact>) => setRows((r) => r.map((h) => (h.id === id ? { ...h, ...d } : h)));
  const wrong = (n?: string) => Boolean(n?.trim()) && !dialable(n);
  const fault = (h: HelpContact) => (!h.name.trim() ? 'নাম দিন' : wrong(h.phone) ? 'ফোন নম্বরটি ঠিক নেই' : wrong(h.whatsapp) ? 'WhatsApp নম্বরটি ঠিক নেই' : !h.phone?.trim() && !h.whatsapp?.trim() ? 'অন্তত একটি নম্বর দিন' : '');
  const add = () => { const id = trackingCode(); setRows([...rows, { id, name: '' }]); setOpen(id); setTimeout(() => document.querySelector<HTMLInputElement>(`#help-${id} input`)?.focus(), 50); };
  const drop = async (h: HelpContact) => { if (await ask({ title: 'হেল্পলাইন থেকে সরাবেন?', text: `"${h.name || 'নাম ছাড়া'}" আর ওয়েবসাইটের হেল্পলাইনে থাকবে না।`, yes: 'সরান', danger: true })) setRows((r) => r.filter((x) => x.id !== h.id)); };
  const undo = async () => { if (await ask({ title: 'বদলগুলো বাতিল করবেন?', text: 'শেষবার সেভ করার পর যা বদলেছেন তা মুছে যাবে।', yes: 'বাতিল করুন', danger: true })) setRows(saved); };
  const keep = async () => {
    const bad = rows.find(fault);
    if (bad) { setOpen(bad.id); toast(`${bad.name || 'নাম ছাড়া একজন'}: ${fault(bad)}।`, false); return; }
    setBusy(true);
    try { const next = tidy(rows); await save(next); setRows(next); toast('সংরক্ষণ হয়েছে। ওয়েবসাইটে এখনই দেখা যাবে।'); } catch (err) { toast(explain(err), false); }
    setBusy(false);
  };
  return <div className="help-page">
    <div className="home-bar"><span className="grow muted">{dirty ? 'বদলগুলো এখনো সেভ হয়নি' : 'সব সেভ করা আছে'}</span>{dirty && <button className="btn plain" disabled={busy} onClick={undo}>বাতিল</button>}<button className="btn" disabled={!dirty || busy} onClick={keep}>{busy ? 'সেভ হচ্ছে…' : 'সেভ করুন'}</button></div>
    <p className="muted note">ওয়েবসাইটের ভাসমান হেল্পলাইন বোতামে চাপ দিলে এই তালিকা খোলে। নম্বরগুলো সবাই দেখতে পাবেন, তাই যাঁর নম্বর দিচ্ছেন তাঁর অনুমতি নিন।</p>
    {rows.length ? <ul ref={sort.box} className="parts">{rows.map((h, k) => <li key={h.id} id={`help-${h.id}`} style={sort.style(h.id)} className={`part ${h.on === false ? 'off' : ''} ${open === h.id ? 'open' : ''} ${sort.held === h.id ? 'held' : ''}`}>
      <div className="part-line"><button className="grip" aria-label={`${h.name}: টেনে সরান`} onPointerDown={sort.grab(h.id)}><I n="menu" /></button>
        <span className="part-name">{h.name || 'নতুন ব্যক্তি'}<small>{h.on === false ? 'বন্ধ' : h.role}</small></span>
        <span className="help-has">{dialable(h.phone) && <Icon name="phone" size={17} />}{dialable(h.whatsapp) && <WhatsApp size={17} />}</span>
        <button className="icon-btn" aria-label={`${h.name}: সম্পাদনা`} aria-expanded={open === h.id} onClick={() => setOpen(open === h.id ? '' : h.id)}><I n="edit" /></button>
        <Toggle on={h.on !== false} label={h.name} set={(on) => change(h.id, { on: on ? undefined : false })} /></div>
      {open === h.id && <div className="part-edit">
        <div className="two"><Text label="নাম" value={h.name} hint="যেমন: মোঃ রহিম উদ্দিন" set={(name) => change(h.id, { name })} /><Text label="পদ বা কাজ (ঐচ্ছিক)" value={h.role} hint="যেমন: ভর্তি শাখা" set={(role) => change(h.id, { role })} /></div>
        <div className="two"><Text label="ফোন নম্বর" value={h.phone} hint="01…" set={(phone) => change(h.id, { phone })} />
          <div><Text label="WhatsApp নম্বর" value={h.whatsapp} hint="01…" set={(whatsapp) => change(h.id, { whatsapp })} />{h.phone?.trim() && h.phone !== h.whatsapp && <button className="link" onClick={() => change(h.id, { whatsapp: h.phone })}>ফোন নম্বরটিই বসান</button>}</div></div>
        <div className="two"><Text label="নাম (ইংরেজি, ঐচ্ছিক)" value={h.nameEn} set={(nameEn) => change(h.id, { nameEn })} /><Text label="পদ (ইংরেজি, ঐচ্ছিক)" value={h.roleEn} set={(roleEn) => change(h.id, { roleEn })} /></div>
        <div className="actions"><button className="btn plain" disabled={!k} onClick={() => move(k, k - 1)}><I n="up" size={18} /> উপরে</button><button className="btn plain" disabled={k === rows.length - 1} onClick={() => move(k, k + 1)}><I n="down" size={18} /> নিচে</button><button className="btn plain" onClick={() => drop(h)}><I n="trash" size={18} /> সরান</button></div></div>}
    </li>)}</ul> : <Empty text="হেল্পলাইনে কেউ নেই। কেউ না থাকলে ওয়েবসাইটে বোতামটি দেখাবে না।" />}
    <button className="btn plain add-part" onClick={add}><I n="plus" size={18} /> ব্যক্তি যোগ করুন</button>
  </div>;
}
