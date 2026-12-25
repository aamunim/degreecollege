import { useState } from 'react';
import type { Attachment } from '../lib/types';
import { num, useFullPhoto } from '../lib/util';
import { shrinkFull } from './Form';
import { GoogleButton } from './google';
import { I } from './kit';

/** A picture already stored (id) or waiting to be (full). */
export type Extra = { id?: string; full?: string; key: string };
const Thumb = ({ p }: { p: Extra }) => { const src = useFullPhoto({ photoId: p.id, image: p.full ?? '' }); return src ? <img src={src} alt="" /> : <span className="no-cover" />; };
export function ManyPhotos({ value, change }: { value: Extra[]; change: (v: Extra[]) => void }) {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const add = async (files: File[]) => {
    const next = [...value], failed: string[] = [];
    for (const [k, f] of files.entries()) {
      setBusy(`${num(k + 1)}/${num(files.length)} ছোট হচ্ছে…`);
      try { next.push({ full: await shrinkFull(f), key: `${Date.now()}-${k}` }); } catch { failed.push(f.name); }
    }
    setBusy(''); setError(failed.length ? `খোলা যায়নি: ${failed.join(', ')}` : '');
    change(next);
  };
  return <>
    {value.length > 0 && <ul className="extras">{value.map((p) => <li key={p.key}><Thumb p={p} /><button type="button" className="icon-btn" aria-label="ছবি সরান" onClick={() => change(value.filter((x) => x !== p))}><I n="close" size={16} /></button></li>)}</ul>}
    <div className="actions"><span className="btn plain upload"><I n="photo" size={18} /> {busy || 'ছবি বাছুন'}<input type="file" accept="image/*" multiple aria-label="আরও ছবি" disabled={Boolean(busy)} onChange={(e) => { const f = [...e.target.files!]; e.target.value = ''; void add(f); }} /></span><GoogleButton multiple disabled={Boolean(busy)} onFiles={add} /></div>
    {error && <span className="error">{error}</span>}
  </>;
}
export function Attachments({ value, change }: { value: Attachment[]; change: (v: Attachment[]) => void }) {
  const set = (i: number, part: Partial<Attachment>) => change(value.map((x, k) => (k === i ? { ...x, ...part } : x)));
  return <div className="attachments">{value.map((a, i) => <div key={i}>
    <input aria-label={`ফাইল ${num(i + 1)}: নাম`} placeholder="নাম, যেমন: পরীক্ষার রুটিন" value={a.name} onChange={(e) => set(i, { name: e.target.value })} />
    <input type="url" aria-label={`ফাইল ${num(i + 1)}: লিংক`} placeholder="https://drive.google.com/…" value={a.url} onChange={(e) => set(i, { url: e.target.value })} />
    <button type="button" className="icon-btn danger" aria-label="ফাইলটি সরান" onClick={() => change(value.filter((_, k) => k !== i))}><I n="trash" size={18} /></button></div>)}
    <button type="button" className="btn plain" onClick={() => change([...value, { name: '', url: '' }])}><I n="plus" size={18} /> ফাইলের লিংক যোগ</button></div>;
}
