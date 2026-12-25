import { useState } from 'react';
import { store } from '../lib/store';
import type { Teacher } from '../lib/types';
import { en, num, refresh, useList } from '../lib/util';
import { Crud } from './Crud';
import { explain } from './Form';
import { downloadCsv, Drawer, I, log, toast, useMe } from './kit';
import { schemas } from './schema';

const HEAD = ['নাম', 'পদবি', 'বিভাগ', 'ধরন', 'শিক্ষাগত যোগ্যতা', 'যোগদানের তারিখ', 'ফোন', 'ইমেইল'];
const KINDS: Record<string, Teacher['kind']> = { '': 'teacher', 'শিক্ষক': 'teacher', 'কর্মচারী': 'staff', 'অবসরপ্রাপ্ত': 'retired', 'অবসরপ্রাপ্ত শিক্ষক': 'retired' };
/** Cells copied from Excel come separated by tabs, CSV files by commas or semicolons, quoted where needed. */
export function parseSheet(text: string) {
  const src = text.replace(/^\uFEFF/, '');
  const first = src.split('\n')[0];
  const by = first.includes('\t') ? '\t' : first.split(';').length > first.split(',').length ? ';' : ',';
  const rows: string[][] = [[]];
  let cell = '', quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) { if (c === '"' && src[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') quoted = false; else cell += c; }
    else if (c === '"' && !cell) quoted = true;
    else if (c === by || c === '\n') { rows.at(-1)!.push(cell.trim()); cell = ''; if (c === '\n') rows.push([]); }
    else if (c !== '\r') cell += c;
  }
  rows.at(-1)!.push(cell.trim());
  return rows.filter((r) => r.some(Boolean));
}
/** 2015-07-01, or day first as people write it: 1/7/2015. Null when it is neither. */
function isoDate(raw: string) {
  const v = en(raw);
  if (!v) return '';
  const a = v.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/), b = v.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  const [y, m, d] = a ? [a[1], a[2], a[3]] : b ? [b[3], b[2], b[1]] : [];
  return y && +m! >= 1 && +m! <= 12 && +d! >= 1 && +d! <= 31 ? `${y}-${m!.padStart(2, '0')}-${d!.padStart(2, '0')}` : null;
}
type Line = { data: Omit<Teacher, 'id' | 'order' | 'photo'>; problem: string };
const read = (text: string, known: string[]): Line[] => parseSheet(text).filter((r) => r[0] !== HEAD[0]).map((r) => {
  const [name = '', designation = '', department = '', kind = '', education = '', joinedRaw = '', phone = '', email = ''] = r;
  const joined = isoDate(joinedRaw);
  const problem = !name ? 'নাম নেই' : !designation ? 'পদবি নেই' : !(kind in KINDS) ? `ধরন "${kind}" চেনা যায়নি` : joined === null ? 'তারিখ ঠিক নেই' : known.includes(`${name}|${designation}`) ? 'আগে থেকেই আছে' : '';
  // Excel drops the first zero of a phone number.
  const digits = en(phone).replace(/[\s-]/g, '');
  return { problem, data: { name, designation, department, kind: KINDS[kind] ?? 'teacher', education, joined: joined ?? '', phone: /^1\d{9}$/.test(digits) ? `0${digits}` : digits, email } };
});

function Import({ close }: { close: () => void }) {
  const me = useMe();
  const now = useList('teachers').data ?? [];
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const lines = read(text, now.map((t) => `${t.name}|${t.designation}`));
  const good = lines.filter((l) => !l.problem);
  const open = async (f?: File) => {
    if (!f) return;
    const t = await f.text();
    setError(/\uFFFD|\0/.test(t) ? 'ফাইলের বাংলা লেখা পড়া যাচ্ছে না। Excel থেকে ঘরগুলো কপি করে নিচের ঘরে পেস্ট করুন।' : '');
    if (!/\uFFFD|\0/.test(t)) setText(t);
  };
  const save = async () => {
    setBusy(true); setError('');
    try {
      const last = Math.max(0, ...now.map((t) => t.order));
      for (const [k, { data }] of good.entries()) {
        const id = await store.save('teachers', { ...data, phone: '', email: '', showContact: false, photo: '', order: last + k + 1 });
        await store.save('contacts', { phone: data.phone, email: data.email }, id);
      }
      log(me, 'add', `শিক্ষক ও কর্মচারী: Excel থেকে ${num(good.length)} জন`); toast(`${num(good.length)} জন যোগ হয়েছেন।`); close();
    } catch (e) { setError(explain(e)); setBusy(false); }
    refresh('teachers'); refresh('contacts');
  };
  return <Drawer title="Excel থেকে তুলুন" close={close}>
    <ol className="steps"><li>নমুনা ফাইলটি নামিয়ে Excel-এ সবার তথ্য লিখুন। <button className="link" onClick={() => downloadCsv('শিক্ষক-নমুনা', HEAD, [['মোঃ নমুনা', 'প্রভাষক', 'বাংলা', 'শিক্ষক', 'এমএ (বাংলা)', '2018-07-01', '01700000000', '']])}>নমুনা ফাইল নামান</button></li><li>Excel-এর সব ঘর বেছে কপি করুন, তারপর নিচে পেস্ট করুন।</li><li>তালিকা মিলিয়ে দেখে সংরক্ষণ করুন।</li></ol>
    <textarea rows={5} aria-label="Excel থেকে কপি করা তথ্য" placeholder="এখানে পেস্ট করুন" value={text} onChange={(e) => setText(e.target.value)} />
    <p className="actions"><label className="btn plain upload"><I n="file" size={18} /> অথবা CSV ফাইল দিন<input type="file" accept=".csv,text/csv,text/plain" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; void open(f); }} /></label></p>
    {lines.length > 0 && <div className="table-box import"><table className="grid"><thead><tr><th>নাম</th><th>পদবি</th><th>বিভাগ</th><th>অবস্থা</th></tr></thead><tbody>{lines.map((l, k) => <tr key={k}><td className="main-cell" data-label="নাম">{l.data.name || '-'}</td><td data-label="পদবি">{l.data.designation || '-'}</td><td data-label="বিভাগ">{l.data.department || '-'}</td><td data-label="অবস্থা"><b className={`pill ${l.problem ? 'y' : 'g'}`}>{l.problem || 'ঠিক আছে'}</b></td></tr>)}</tbody></table></div>}
    {lines.length > good.length && <p className="muted">যেগুলোতে সমস্যা আছে সেগুলো বাদ যাবে।</p>}
    <p className="muted">ফোন ও ইমেইল লুকানো থাকবে। পরে যার যার নম্বর তালিকা থেকে চালু করতে পারবেন।</p>
    {error && <p className="error" role="alert">{error}</p>}
    <div className="actions"><button className="btn" disabled={busy || !good.length} onClick={save}>{busy ? 'সংরক্ষণ হচ্ছে…' : `${num(good.length)} জনকে যোগ করুন`}</button><button className="btn plain" onClick={close}>বাতিল</button></div>
  </Drawer>;
}
export function Staff() {
  const [open, setOpen] = useState(false);
  return <Crud schema={schemas.find((s) => s.col === 'teachers')!} extra={<div className="note"><button className="btn plain" onClick={() => setOpen(true)}><I n="file" size={18} /> Excel থেকে একসঙ্গে তুলুন</button>{open && <Import close={() => setOpen(false)} />}</div>} />;
}

export function Slides() {
  const text = (v: unknown) => String(v ?? '');
  return <Crud schema={schemas.find((s) => s.col === 'slides')!} preview={(v) => <div className="slide-preview" aria-hidden="true">
    {text(v.image) ? <img src={text(v.image)} alt="" style={{ objectPosition: text(v.focus) || 'center' }} /> : <I n="photo" size={48} />}<div><b>{text(v.title)}</b><span>{text(v.text)}</span>{text(v.button) && <i>{text(v.button)}</i>}</div></div>} />;
}
