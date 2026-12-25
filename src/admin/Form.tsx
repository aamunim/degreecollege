import { useState, type FormEvent } from 'react';
import type { Student } from '../lib/types';
import { byOrder, en, num, shrinkImage, today, useList } from '../lib/util';
import { I } from './kit';
import { englishFields, type Field } from './schema';

export type Row = Record<string, unknown> & { id: string };
type Subject = { name: string; marks: number; grade: string };

export const shrinkFull = (file: File) => shrinkImage(file, 1600, 300_000);

/** Loads students only where names are needed. */
export const useStudents = (needed = true) => useList('students', needed ? undefined : null).data ?? [];
export const studentNames = (list: Student[]) => Object.fromEntries(list.map((s) => [s.id, `${s.name} (${num(s.roll)})`]));

function Input({ f, value, photo, setPhoto, editing }: { f: Field; value: unknown; photo?: string; setPhoto: (v: string, full?: string) => void; editing: boolean }) {
  const isStudent = f.type === 'student';
  const courses = [...(useList('courses').data ?? [])].sort(byOrder).map((c) => c.name);
  const students = useStudents(isStudent);
  const [error, setError] = useState('');
  const base = { name: f.key, required: !f.optional };
  let options = f.options;
  if (f.type === 'course' || f.type === 'category') options = Object.fromEntries((f.type === 'category' ? ['সাধারণ', ...courses] : courses).map((c) => [c, c]));
  if (isStudent) options = { ...(f.whole && !editing && Object.fromEntries(courses.map((c) => [`course:${c}`, `পুরো কোর্স: ${c}`]))), ...studentNames(students) };
  if (options) {
    const now = String(value ?? '');
    return <select {...base} key={Object.keys(options).join()} defaultValue={now}><option value="" disabled>বাছাই করুন</option>{now && !options[now] && <option>{now}</option>}{Object.entries(options).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>;
  }
  if (f.type === 'check') return <input type="checkbox" name={f.key} defaultChecked={Boolean(value)} />;
  if (f.type === 'image') {
    const pick = async (file?: File) => {
      if (!file) return;
      try { const [side, max] = f.size!; setPhoto(await shrinkImage(file, side, max, f.png), f.full ? await shrinkFull(file) : ''); setError(''); } catch { setError('ছবিটি খোলা যায়নি। JPG বা PNG দিন।'); }
    };
    return <>
      <span className={`drop ${photo ? 'filled' : ''}`} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void pick(e.dataTransfer.files[0]); }}>
        {photo ? <img src={photo} alt="" /> : <><I n="photo" size={30} /><span>ছবি বাছাই করুন বা টেনে এনে ছাড়ুন</span></>}
        <input type="file" accept="image/*" aria-label={f.label} onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ''; }} />
      </span>
      {error && <span className="error">{error}</span>}
      {photo && <button type="button" className="link danger" onClick={() => setPhoto('')}>ছবি সরান</button>}
    </>;
  }
  if (f.type === 'subjects') return <textarea {...base} rows={7} defaultValue={((value as Subject[]) ?? []).map((s) => `${s.name}, ${s.marks}, ${s.grade}`).join('\n')} />;
  if (f.type === 'textarea') return <textarea {...base} rows={8} defaultValue={String(value ?? '')} />;
  return <input {...base} type={f.type ?? 'text'} min={f.type === 'number' ? 0 : undefined} readOnly={f.fixed && editing} defaultValue={String(value ?? (f.type === 'date' ? today() : f.type === 'number' ? 0 : ''))} />;
}

const LATIN = ['email', 'phone', 'whatsapp', 'roll', 'gpa', 'year', 'eiin', 'established', 'session'];
type FormProps = {
  fields: Field[];
  /** The document being edited. */
  row?: Row;
  /** Starting values for a new one. */
  initial?: Record<string, unknown>;
  /** Asks for a first password, with this note under it. */
  passwordHint?: string;
  save: (data: Record<string, unknown>, password: string, fullPhoto: string) => Promise<unknown>;
  cancel?: () => void; onDirty?: () => void;
};
const FAILURES: [string, string][] = [
  ['email-already-in-use', 'এই রোল বা ইমেইলে আগেই একটি একাউন্ট আছে।'], ['already-admin', 'এই ইমেইল আগে থেকেই এডমিন তালিকায় আছে।'], ['weak-password', 'আরও শক্ত পাসওয়ার্ড দিন।'],
  ['invalid-credential', 'বর্তমান পাসওয়ার্ড মেলেনি।'], ['invalid-email', 'ইমেইলটি ঠিক নেই।'], ['too-many-requests', 'অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পরে আবার করুন।'], ['network', 'ইন্টারনেট সংযোগ পাওয়া যাচ্ছে না।'],
  ['permission', 'অনুমতি নেই। প্রধান এডমিনকে জানান, অথবা Firebase-এ নতুন Rules বসানো আছে কি না দেখুন।']];
export const explain = (err: unknown) => {
  const code = `${(err as { code?: string }).code ?? ''} ${err}`;
  return FAILURES.find(([k]) => code.includes(k))?.[1] ?? 'সংরক্ষণ হয়নি। আবার চেষ্টা করুন।';
};
export function Form({ fields: own, row, initial, passwordHint, save, cancel, onDirty }: FormProps) {
  const start = row ?? initial;
  const english = englishFields(own);
  const fields = [...own, ...english];
  const [photos, setPhotos] = useState<Record<string, string>>(() => Object.fromEntries(fields.filter((f) => f.type === 'image').map((f) => [f.key, String(start?.[f.key] ?? '')])));
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const data: Record<string, unknown> = {};
    for (const f of fields) {
      const raw = String(fd.get(f.key) ?? '').trim();
      if (f.type === 'check') data[f.key] = fd.has(f.key);
      else if (f.type === 'image') data[f.key] = photos[f.key];
      else if (f.type === 'number') data[f.key] = Number(raw);
      else if (f.type === 'subjects') {
        const subjects = raw.split('\n').filter((l) => l.trim()).map((l) => { const [name = '', marks = '', grade = ''] = l.split(',').map((x) => x.trim()); return { name, marks: marks ? Number(en(marks)) : NaN, grade }; });
        const bad = subjects.findIndex((s) => !s.name || !Number.isFinite(s.marks) || !s.grade);
        if (bad >= 0) return setMessage(`${num(bad + 1)} নম্বর লাইনটি ঠিক নেই। লিখুন: বিষয়, নম্বর, গ্রেড`);
        data[f.key] = subjects;
      } else data[f.key] = LATIN.includes(f.key) ? en(raw) : raw;
    }
    if (fields.some((f) => f.full) && !data.image) return setMessage('একটি ছবি বাছাই করুন।');
    if ('present' in data && Number(data.present) > Number(data.total)) return setMessage('উপস্থিতি মোট ক্লাসের বেশি হতে পারে না।');
    setBusy(true); setMessage('');
    try { await save(data, String(fd.get('password') ?? ''), photos.full ?? ''); }
    catch (err) { setMessage(explain(err)); }
    finally { setBusy(false); }
  };
  const input = (f: Field) => (
    <label key={f.key} className={`${f.wide || f.type === 'textarea' || f.type === 'subjects' || f.type === 'url' ? 'wide' : ''} ${f.type === 'check' ? 'switch' : ''}`}>
      <span>{f.label}{f.optional && <i> (ঐচ্ছিক)</i>}</span>
      <Input f={f} value={start?.[f.key]} photo={photos[f.key]} setPhoto={(v, full = '') => { setPhotos((p) => ({ ...p, [f.key]: v, full })); onDirty?.(); }} editing={Boolean(row)} />
      {f.hint && <small>{f.hint}</small>}
    </label>
  );
  return (
    <form className="form" onSubmit={submit} onInput={onDirty}>
      <div className="fields">
        {own.map(input)}
        {passwordHint && <label className="wide"><span>প্রাথমিক পাসওয়ার্ড</span><input name="password" required minLength={8} autoComplete="new-password" /><small>কমপক্ষে ৮ অক্ষর। {passwordHint}</small></label>}
      </div>
      {english.length > 0 && <details className="english"><summary>ইংরেজি অনুবাদ (ঐচ্ছিক)</summary><p className="muted">ফাঁকা রাখলে ইংরেজি সংস্করণেও বাংলা লেখাটাই দেখাবে।</p><div className="fields">{english.map(input)}</div></details>}
      {message && <p className="error" role="alert">{message}</p>}
      <div className="actions"><button className="btn" disabled={busy}>{busy ? 'সংরক্ষণ হচ্ছে…' : 'সংরক্ষণ করুন'}</button>{cancel && <button type="button" className="btn plain" onClick={cancel}>বাতিল</button>}</div>
    </form>
  );
}
