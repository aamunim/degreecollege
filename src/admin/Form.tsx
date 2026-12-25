import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import type { Student } from '../lib/types';
import { byOrder, en, num, shrinkImage, today, useList } from '../lib/util';
import { GoogleButton } from './google';
import { I } from './kit';
import { Attachments, ManyPhotos, type Attaching, type Extra } from './Media';
import { RichEditor } from './RichEditor';
import { SeoPanel, seoProblem, type SeoValue } from './SeoPanel';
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
  const albums = useList('videoAlbums', f.type === 'ref' ? undefined : null).data ?? [];
  const people = useList('teachers', typeof f.suggest === 'string' ? undefined : null).data ?? [];
  const [error, setError] = useState('');
  // Held here, so a choice made before the options have finished loading is not lost when they arrive.
  const [now, setNow] = useState(String(value ?? f.def ?? ''));
  const base = { name: f.key, required: !f.optional };
  let options = f.options;
  if (f.type === 'course' || f.type === 'category') options = Object.fromEntries((f.type === 'category' ? ['সাধারণ', ...courses] : courses).map((c) => [c, c]));
  if (isStudent) options = { ...(f.whole && !editing && Object.fromEntries(courses.map((c) => [`course:${c}`, `পুরো কোর্স: ${c}`]))), ...studentNames(students) };
  if (f.type === 'ref') options = Object.fromEntries(albums.map((a) => [a.id, a.title]));
  if (options) {
    return <select {...base} value={now} onChange={(e) => setNow(e.target.value)}><option value="" disabled={!f.optional}>{f.type === 'ref' ? 'অ্যালবাম ছাড়া' : 'বাছাই করুন'}</option>{now && !options[now] && f.type !== 'ref' && <option>{now}</option>}{Object.entries(options).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>;
  }
  if (f.type === 'check') return <input type="checkbox" name={f.key} defaultChecked={Boolean(value ?? f.def)} />;
  if (f.type === 'rich') return <RichEditor name={f.key} label={f.label} value={String(value ?? '')} />;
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
      <span className="actions"><GoogleButton onFiles={([file]) => pick(file)} />{photo && <button type="button" className="link danger" onClick={() => setPhoto('')}>ছবি সরান</button>}</span>
    </>;
  }
  if (f.type === 'subjects') return <textarea {...base} rows={7} defaultValue={((value as Subject[]) ?? []).map((s) => `${s.name}, ${s.marks}, ${s.grade}`).join('\n')} />;
  if (f.type === 'textarea') return <textarea {...base} rows={8} defaultValue={String(value ?? '')} />;
  const ideas = f.suggest === 'teachers' ? people.map((p) => p.name) : f.suggest === 'departments' ? people.map((p) => p.department) : f.suggest;
  return <>{ideas && <datalist id={`ideas-${f.key}`}>{[...new Set(ideas)].filter(Boolean).map((x) => <option key={x} value={x} />)}</datalist>}<input {...base} list={ideas && `ideas-${f.key}`} type={f.type ?? 'text'} min={f.type === 'number' ? 0 : undefined} readOnly={f.fixed && editing} defaultValue={String(value ?? (f.type === 'date' && !f.optional ? today() : f.type === 'number' ? 0 : ''))} /></>;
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
  /** `fulls` holds the full-size copy of each newly chosen photo, or '' where one was removed. */
  save: (data: Record<string, unknown>, password: string, fulls: Record<string, string>, draft: boolean) => Promise<unknown>;
  /** Adds a button that keeps the row private. */
  draft?: boolean;
  preview?: (values: Record<string, unknown>) => ReactNode;
  /** A file made from the form itself, listed first among the attachments. `ticked` says whether a checkbox is on. */
  made?: (read: () => Record<string, unknown>, ticked: (key: string) => boolean) => ReactNode;
  cancel?: () => void; onDirty?: () => void;
  /** The collection, for the address shown in the search preview. */
  where?: string;
  /** Start with the SEO part open. */
  openSeo?: boolean;
};
const FAILURES: [string, string][] = [
  ['email-already-in-use', 'এই রোল বা ইমেইলে আগেই একটি একাউন্ট আছে।'], ['already-admin', 'এই ইমেইল আগে থেকেই এডমিন তালিকায় আছে।'], ['weak-password', 'আরও শক্ত পাসওয়ার্ড দিন।'],
  ['invalid-credential', 'বর্তমান পাসওয়ার্ড মেলেনি।'], ['invalid-email', 'ইমেইলটি ঠিক নেই।'], ['too-many-requests', 'অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পরে আবার করুন।'], ['network', 'ইন্টারনেট সংযোগ পাওয়া যাচ্ছে না।'],
  ['slug-taken', 'এই ঠিকানাটি (slug) আরেকটি লেখায় ব্যবহার হয়েছে। অন্য কিছু দিন।'],
  ['notice-reworded', 'এর মধ্যে কেউ নোটিশটি বদলেছেন। নতুন লেখাটি দেখে আবার অনুমোদন দিন।'],
  ['permission', 'অনুমতি নেই। প্রধান এডমিনকে জানান, অথবা Firebase-এ নতুন Rules বসানো আছে কি না দেখুন।']];
export const explain = (err: unknown) => {
  const code = `${(err as { code?: string }).code ?? ''} ${err}`;
  return FAILURES.find(([k]) => code.includes(k))?.[1] ?? 'সংরক্ষণ হয়নি। আবার চেষ্টা করুন।';
};
export function Form({ fields: own, row, initial, passwordHint, save, cancel, onDirty, draft, preview, made, where = '', openSeo }: FormProps) {
  const start = row ?? initial;
  const english = englishFields(own);
  const fields = [...own, ...english];
  const [photos, setPhotos] = useState<Record<string, string>>(() => Object.fromEntries(fields.filter((f) => f.type === 'image').map((f) => [f.key, String(start?.[f.key] ?? '')])));
  const [fulls, setFulls] = useState<Record<string, string>>({});
  const [extras, setExtras] = useState<Record<string, Extra[]>>(() => Object.fromEntries(fields.filter((f) => f.type === 'photos').map((f) => [f.key, ((start?.[f.key] as string[]) ?? []).map((id) => ({ id, key: id }))])));
  // A notice saved before several files were possible has a single link.
  const [files, setFiles] = useState<Record<string, Attaching[]>>(() => Object.fromEntries(fields.filter((f) => f.type === 'attachments').map((f) => [f.key, (start?.[f.key] as Attaching[]) ?? (start?.url ? [{ name: '', url: String(start.url) }] : [])])));
  const form = useRef<HTMLFormElement>(null);
  const searchable = own.some((f) => f.type === 'seo');
  const [seo, setSeo] = useState<SeoValue>(() => ({ ...(start?.seo as object), slug: String(start?.slug ?? '') }));
  const [live, setLive] = useState<Record<string, unknown>>(start ?? {});
  // A moment later: the text editor hands its words to the form only after this event.
  const changed = () => { onDirty?.(); if (preview || made || searchable) setTimeout(() => { if (form.current) setLive(Object.fromEntries(new FormData(form.current))); }); };
  const read = () => ({ ...start, ...Object.fromEntries(new FormData(form.current!)) });
  const ticked = (key: string) => { const box = form.current?.elements.namedItem(key); return box instanceof HTMLInputElement ? box.checked : Boolean(start?.[key] ?? own.find((f) => f.key === key)?.def); };
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const asDraft = (e.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'draft';
    const data: Record<string, unknown> = {};
    for (const f of fields) {
      const raw = String(fd.get(f.key) ?? '').trim();
      if (f.type === 'check') data[f.key] = fd.has(f.key);
      else if (f.type === 'seo') {
        const problem = seoProblem(seo);
        if (problem) return setMessage(problem);
        const { slug, ...rest } = seo;
        data.slug = slug.trim(); data.seo = { title: rest.title?.trim() ?? '', text: rest.text?.trim() ?? '', word: rest.word?.trim() ?? '', hide: Boolean(rest.hide), canonical: rest.canonical?.trim() ?? '' };
      }
      else if (f.type === 'image') data[f.key] = photos[f.key];
      else if (f.type === 'photos') data[f.key] = extras[f.key];
      else if (f.type === 'attachments') {
        const list = files[f.key].map((a) => ({ ...a, name: a.name.trim(), url: a.url.trim() })).filter((a) => a.name || a.url || a.kind);
        if (list.some((a) => !a.kind && !/^https?:\/\/\S+$/.test(a.url))) return setMessage('সংযুক্ত ফাইলের লিংক https:// দিয়ে শুরু হবে।');
        data[f.key] = list;
      }
      else if (f.type === 'number') data[f.key] = Number(raw);
      else if (f.type === 'subjects') {
        const subjects = raw.split('\n').filter((l) => l.trim()).map((l) => { const [name = '', marks = '', grade = ''] = l.split(',').map((x) => x.trim()); return { name, marks: marks ? Number(en(marks)) : NaN, grade }; });
        const bad = subjects.findIndex((s) => !s.name || !Number.isFinite(s.marks) || !s.grade);
        if (bad >= 0) return setMessage(`${num(bad + 1)} নম্বর লাইনটি ঠিক নেই। লিখুন: বিষয়, নম্বর, গ্রেড`);
        data[f.key] = subjects;
      } else data[f.key] = LATIN.includes(f.key) ? en(raw) : raw;
    }
    for (const f of fields) {
      if (f.type === 'image' && !f.optional && !data[f.key]) return setMessage('একটি ছবি বাছাই করুন।');
      if (f.type === 'rich' && !f.optional && !data[f.key] && !asDraft) return setMessage(`${f.label} লিখুন।`);
      const wrong = f.check?.(String(data[f.key] ?? ''));
      if (wrong) return setMessage(wrong);
    }
    if (data.until && String(data.until) < String(data.date || data.from || '')) return setMessage('শেষ তারিখ শুরুর তারিখের আগে হতে পারে না।');
    if ('present' in data && Number(data.present) > Number(data.total)) return setMessage('উপস্থিতি মোট ক্লাসের বেশি হতে পারে না।');
    setBusy(true); setMessage('');
    try { await save(data, String(fd.get('password') ?? ''), fulls, asDraft); }
    catch (err) { setMessage(explain(err)); }
    finally { setBusy(false); }
  };
  const input = (f: Field) => {
    // Fields made of several controls are groups; a label would pass every click to the first one.
    const group = f.type && ['rich', 'photos', 'attachments', 'image'].includes(f.type);
    const Tag = group ? 'div' : 'label';
    return (
      <Tag key={f.key} className={`field ${f.wide || (group && f.type !== 'image') || f.type === 'textarea' || f.type === 'subjects' || f.type === 'url' ? 'wide' : ''} ${f.type === 'check' ? 'switch' : ''}`}>
        <span>{f.label}{f.optional && <i> (ঐচ্ছিক)</i>}</span>
        {f.type === 'photos' ? <ManyPhotos value={extras[f.key]} change={(v) => { setExtras((x) => ({ ...x, [f.key]: v })); onDirty?.(); }} />
          : f.type === 'attachments' ? <Attachments made={made?.(read, ticked)} value={files[f.key]} change={(v) => { setFiles((x) => ({ ...x, [f.key]: v })); onDirty?.(); }} />
            : <Input f={f} value={start?.[f.key]} photo={photos[f.key]} setPhoto={(v, full = '') => { setPhotos((p) => ({ ...p, [f.key]: v })); if (f.full) setFulls((p) => ({ ...p, [f.key]: full })); onDirty?.(); }} editing={Boolean(row)} />}
        {f.hint && <small>{f.hint}</small>}
      </Tag>
    );
  };
  return (
    <form className="form" ref={form} onSubmit={submit} onInput={changed}>
      {preview?.({ ...live, ...photos, ...Object.fromEntries(Object.entries(fulls).filter(([, v]) => v)) })}
      <div className="fields">
        {own.filter((f) => f.type !== 'seo').map(input)}
        {passwordHint && <label className="wide"><span>প্রাথমিক পাসওয়ার্ড</span><input name="password" required minLength={8} autoComplete="new-password" /><small>কমপক্ষে ৮ অক্ষর। {passwordHint}</small></label>}
      </div>
      {english.length > 0 && <details className="english"><summary>ইংরেজি অনুবাদ (ঐচ্ছিক)</summary><p className="muted">ফাঁকা রাখলে ইংরেজি সংস্করণেও বাংলা লেখাটাই দেখাবে।</p><div className="fields">{english.map(input)}</div></details>}
      {searchable && <SeoPanel where={where} id={row?.id} open={openSeo} value={seo} change={(v) => { setSeo((x) => ({ ...x, ...v })); onDirty?.(); }}
        item={{ title: String(live.title ?? ''), body: String(live.body ?? ''), image: photos.poster || photos.image || '' }} />}
      {message && <p className="error" role="alert">{message}</p>}
      <div className="actions"><button className="btn" disabled={busy}>{busy ? 'সংরক্ষণ হচ্ছে…' : draft ? 'প্রকাশ করুন' : 'সংরক্ষণ করুন'}</button>{draft && <button className="btn plain" value="draft" disabled={busy}>খসড়া রাখুন</button>}{cancel && <button type="button" className="btn plain" onClick={cancel}>বাতিল</button>}</div>
    </form>
  );
}
