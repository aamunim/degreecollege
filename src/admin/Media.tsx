import { useState, type ReactNode } from 'react';
import { fileName, MAX_FILE } from '../lib/files';
import type { Attachment } from '../lib/types';
import { num, shrinkImage, sizeText, useFullPhoto } from '../lib/util';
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
/** `data` holds a file not saved yet. */
export type Attaching = Attachment & { data?: string };
const readData = (file: File) => new Promise<string>((done, fail) => { const r = new FileReader(); r.onload = () => done(String(r.result)); r.onerror = () => fail(r.error); r.readAsDataURL(file); });
async function attach(file: File): Promise<Attaching | string> {
  const name = fileName(file.name);
  if (file.type.startsWith('image/')) {
    try { const data = await shrinkImage(file, 2000, 880_000); return { name, url: '', kind: 'image', size: Math.round(data.length * 0.75), data }; } catch { return `${file.name}: ছবিটি খোলা যায়নি।`; }
  }
  if (!(await file.slice(0, 1024).text()).includes('%PDF-')) return `${file.name}: শুধু PDF বা ছবি তোলা যায়। Word ফাইল হলে PDF করে নিন।`;
  if (file.size > MAX_FILE) return `${file.name}: ৩ MB-এর বড়। গুগল ড্রাইভে রেখে লিংক দিন।`;
  return { name, url: '', kind: 'pdf', size: file.size, data: (await readData(file)).replace(/^data:[^,]*/, 'data:application/pdf;base64') };
}
/** `made` is the file the panel makes itself, shown first. */
export function Attachments({ value, change, made }: { value: Attaching[]; change: (v: Attaching[]) => void; made?: ReactNode }) {
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const set = (i: number, part: Partial<Attachment>) => change(value.map((x, k) => (k === i ? { ...x, ...part } : x)));
  const add = async (list: File[]) => {
    setBusy(true); setErrors([]);
    const got = await Promise.all(list.map((f) => attach(f).catch(() => `${f.name}: ফাইলটি পড়া যায়নি।`)));
    change([...value, ...got.filter((x) => typeof x !== 'string')]);
    setErrors(got.filter((x) => typeof x === 'string')); setBusy(false);
  };
  return <div className="attachments">{made}{value.map((a, i) => <div key={i}>
    <input aria-label={`ফাইল ${num(i + 1)}: নাম`} placeholder="নাম, যেমন: পরীক্ষার রুটিন" value={a.name} onChange={(e) => set(i, { name: e.target.value })} />
    {a.kind ? <span className="kept"><I n={a.kind === 'image' ? 'photo' : 'page'} size={18} /> {a.kind === 'image' ? 'ছবি' : 'PDF'} · {sizeText(a.size)}</span>
      : <input type="url" aria-label={`ফাইল ${num(i + 1)}: লিংক`} placeholder="https://drive.google.com/…" value={a.url} onChange={(e) => set(i, { url: e.target.value })} />}
    <button type="button" className="icon-btn danger" aria-label="ফাইলটি সরান" onClick={() => change(value.filter((_, k) => k !== i))}><I n="trash" size={18} /></button></div>)}
    {errors.map((e) => <span key={e} className="error" role="alert">{e}</span>)}
    <span className="actions"><span className="btn plain upload"><I n="plus" size={18} /> {busy ? 'যোগ হচ্ছে…' : 'ফাইল তুলুন'}<input type="file" accept="application/pdf,image/*" multiple disabled={busy} aria-label="ফাইল তুলুন" onChange={(e) => { const f = [...e.target.files!]; e.target.value = ''; void add(f); }} /></span>
      <button type="button" className="btn plain" onClick={() => change([...value, { name: '', url: '' }])}><I n="link" size={18} /> ফাইলের লিংক যোগ</button></span></div>;
}
