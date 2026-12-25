import { useState, type FormEvent } from 'react';
import { Link, Navigate, NavLink, useParams } from 'react-router-dom';
import { starter } from '../lib/seed';
import { store } from '../lib/store';
import { num, fmtDate, byOrder, clearCache, en, shrinkImage, STATUS, today, useDoc, useList, useSession, useSettings } from '../lib/util';
import type { Admission, Col, Status } from '../lib/types';
import { Each, Icon, Loading, StatusTag } from '../ui';
import { englishFields, schemas, settingsFields, type Field, type Schema } from './schema';

type Row = Record<string, unknown> & { id: string };
type Subject = { name: string; marks: number; grade: string };

const shrinkFull = (file: File) => shrinkImage(file, 1600, 300_000);

function useStudentNames() {
  const { data = [] } = useList('students');
  return Object.fromEntries(data.map((s) => [s.id, `${s.name} (${num(s.roll)})`]));
}

function Input({ f, value, photo, setPhoto, editing }: { f: Field; value: unknown; photo?: string; setPhoto: (v: string, full?: string) => void; editing: boolean }) {
  const courses = [...(useList('courses').data ?? [])].sort(byOrder).map((c) => c.name);
  const students = useStudentNames();
  const [error, setError] = useState('');
  const base = { name: f.key, required: !f.optional };
  let options = f.options;
  if (f.type === 'course' || f.type === 'category') options = Object.fromEntries((f.type === 'category' ? ['সাধারণ', ...courses] : courses).map((c) => [c, c]));
  if (f.type === 'student') options = students;
  if (options) {
    const now = String(value ?? '');
    return <select {...base} key={Object.keys(options).join()} defaultValue={now}><option value="" disabled>বাছাই করুন</option>{now && !options[now] && <option>{now}</option>}{Object.entries(options).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>;
  }
  if (f.type === 'check') return <input type="checkbox" name={f.key} defaultChecked={Boolean(value)} />;
  if (f.type === 'image') return <>
    <input type="file" accept="image/*" onChange={async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try { const [side, max] = f.size!; setPhoto(await shrinkImage(file, side, max), f.full ? await shrinkFull(file) : ''); setError(''); } catch { setError('ছবিটি খোলা যায়নি। JPG বা PNG দিন।'); }
    }} />
    {error && <span className="error">{error}</span>}
    {photo && <span className="picked"><img src={photo} alt="" /><button type="button" className="link" onClick={() => setPhoto('')}>ছবি সরান</button></span>}
  </>;
  if (f.type === 'subjects') return <textarea {...base} rows={7} defaultValue={((value as Subject[]) ?? []).map((s) => `${s.name}, ${s.marks}, ${s.grade}`).join('\n')} />;
  if (f.type === 'textarea') return <textarea {...base} rows={8} defaultValue={String(value ?? '')} />;
  return <input {...base} type={f.type ?? 'text'} min={f.type === 'number' ? 0 : undefined} readOnly={f.fixed && editing} defaultValue={String(value ?? (f.type === 'date' ? today() : f.type === 'number' ? 0 : ''))} />;
}

const LATIN = ['phone', 'whatsapp', 'roll', 'gpa', 'year', 'eiin', 'established', 'session'];
function Form({ fields: own, row, extra, save, cancel }: { fields: Field[]; row?: Row; extra?: boolean; save: (data: Record<string, unknown>, password: string, fullPhoto: string) => Promise<unknown>; cancel?: () => void }) {
  const english = englishFields(own);
  const fields = [...own, ...english];
  const [photos, setPhotos] = useState<Record<string, string>>(() => Object.fromEntries(fields.filter((f) => f.type === 'image').map((f) => [f.key, String(row?.[f.key] ?? '')])));
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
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
        if (bad >= 0) return setMessage({ ok: false, text: `${num(bad + 1)} নম্বর লাইনটি ঠিক নেই। লিখুন: বিষয়, নম্বর, গ্রেড` });
        data[f.key] = subjects;
      } else data[f.key] = LATIN.includes(f.key) ? en(raw) : raw;
    }
    if (fields.some((f) => f.full) && !data.image) return setMessage({ ok: false, text: 'একটি ছবি বাছাই করুন।' });
    if ('present' in data && Number(data.present) > Number(data.total)) return setMessage({ ok: false, text: 'উপস্থিতি মোট ক্লাসের বেশি হতে পারে না।' });
    setBusy(true); setMessage(null);
    try { await save(data, String(fd.get('password') ?? ''), photos.full ?? ''); setMessage({ ok: true, text: 'সংরক্ষণ হয়েছে।' }); }
    catch (err) {
      const taken = String((err as { code?: string }).code ?? err).includes('email-already-in-use');
      setMessage({ ok: false, text: taken ? 'এই রোলে আগেই একটি একাউন্ট আছে।' : 'সংরক্ষণ হয়নি। ইন্টারনেট সংযোগ ও এডমিন অনুমতি দেখুন।' });
    } finally { setBusy(false); }
  };
  const input = (f: Field) => (
    <label key={f.key} className={`${f.type === 'textarea' || f.type === 'subjects' || f.type === 'url' ? 'wide' : ''} ${f.type === 'check' ? 'radio' : ''}`}>
      <span>{f.label}{f.optional && <i> (ঐচ্ছিক)</i>}</span>
      <Input f={f} value={row?.[f.key]} photo={photos[f.key]} setPhoto={(v, full = '') => setPhotos((p) => ({ ...p, [f.key]: v, full }))} editing={Boolean(row)} />
      {f.hint && <small>{f.hint}</small>}
    </label>
  );
  return (
    <form className="box form" onSubmit={submit}>
      <div className="fields">
        {own.map(input)}
        {extra && <label><span>প্রাথমিক পাসওয়ার্ড</span><input name="password" required minLength={8} autoComplete="off" /><small>কমপক্ষে ৮ অক্ষর। শিক্ষার্থীকে জানিয়ে দিন।</small></label>}
      </div>
      {english.length > 0 && <details className="english"><summary>ইংরেজি অনুবাদ (ঐচ্ছিক)</summary><p className="muted">ফাঁকা রাখলে ইংরেজি সংস্করণেও বাংলা লেখাটাই দেখাবে।</p><div className="fields">{english.map(input)}</div></details>}
      {message && <p className={message.ok ? 'ok' : 'error'} role="status">{message.text}</p>}
      <div className="actions"><button className="btn" disabled={busy}>{busy ? 'সংরক্ষণ হচ্ছে…' : 'সংরক্ষণ করুন'}</button>{cancel && <button type="button" className="btn plain" onClick={cancel}>ফিরে যান</button>}</div>
    </form>
  );
}

function Cell({ f, value, names }: { f: Field; value: unknown; names: Record<string, string> }) {
  if (f.type === 'image') return value ? <img className="thumb" src={String(value)} alt="" /> : <>-</>;
  if (f.type === 'check') return <>{value ? 'হ্যাঁ' : 'না'}</>;
  if (f.type === 'date' || f.type === 'month') return <>{fmtDate(String(value))}</>;
  if (f.type === 'student') return <>{names[String(value)] ?? 'মুছে ফেলা শিক্ষার্থী'}</>;
  return <>{f.options?.[String(value)] ?? (f.type === 'number' ? num(Number(value)) : String(value || '-'))}</>;
}

function Crud({ schema }: { schema: Schema }) {
  const q = useList(schema.col) as { data?: unknown[]; error?: boolean; reload: () => void };
  const names = useStudentNames();
  const [editing, setEditing] = useState<Row | 'new' | null>(null);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [progress, setProgress] = useState('');
  const cols = schema.fields.filter((f) => f.list);
  const finish = () => { q.reload(); setEditing(null); };

  if (editing) {
    const row = editing === 'new' ? undefined : editing;
    const newStudent = schema.col === 'students' && !row;
    return <><h1>{schema.one} {row ? 'সম্পাদনা' : 'যোগ করুন'}</h1><Form fields={schema.fields} row={row} extra={newStudent} cancel={() => setEditing(null)}
      save={async (data, password, fullPhoto) => {
        if (newStudent) await store.addStudent(data as never, password);
        else {
          if (schema.fields.some((f) => f.full)) data.photoId = fullPhoto ? await store.save('photos', { image: fullPhoto }) : row?.photoId ?? '';
          await store.save(schema.col, data as never, row?.id);
          if (fullPhoto && row?.photoId) await store.remove('photos', String(row.photoId)).catch(() => {});
        }
        finish();
      }} /></>;
  }
  const remove = async (row: Row) => {
    if (!confirm('মুছে ফেলবেন? এটি আর ফেরানো যাবে না।')) return;
    try { await store.remove(schema.col, row.id); if (row.photoId) await store.remove('photos', String(row.photoId)); setError(''); q.reload(); } catch { setError('মুছে ফেলা যায়নি।'); }
  };
  const addMany = async (files: File[]) => {
    const image = schema.fields.find((f) => f.full)!;
    let order = Math.max(0, ...((q.data as Row[]) ?? []).map((r) => Number(r.order)));
    const failed: string[] = [];
    for (const [n, file] of files.entries()) {
      setProgress(`${num(n + 1)}/${num(files.length)} যোগ হচ্ছে…`);
      try {
        const thumb = await shrinkImage(file, ...image.size!);
        const photoId = await store.save('photos', { image: await shrinkFull(file) });
        await store.save(schema.col, { title: '', [image.key]: thumb, photoId, order: ++order } as never);
      } catch { failed.push(file.name); }
    }
    setProgress('');
    setError(failed.length ? `যোগ হয়নি: ${failed.join(', ')}` : '');
    q.reload();
  };
  const text = (r: Row) => cols.map((c) => (c.type === 'student' ? names[String(r[c.key])] : c.type === 'image' ? '' : r[c.key])).join(' ').toLowerCase();
  const rows = (q.data as Row[] | undefined)?.filter((r) => en(text(r)).includes(en(search).toLowerCase()))
    .sort((a, b) => String(a[schema.sort]).localeCompare(String(b[schema.sort]), 'bn', { numeric: true }) * (schema.desc ? -1 : 1));
  return (
    <>
      <div className="bar"><h1>{schema.title}</h1><input type="search" aria-label="খুঁজুন" placeholder="খুঁজুন" value={search} onChange={(e) => setSearch(e.target.value)} />
        {schema.bulk
          ? <label className="btn upload">{progress || 'ছবি যোগ করুন'}<input type="file" accept="image/*" multiple disabled={Boolean(progress)} onChange={(e) => { const files = [...e.target.files!]; e.target.value = ''; void addMany(files); }} /></label>
          : <button className="btn" onClick={() => setEditing('new')}>নতুন {schema.one}</button>}</div>
      {schema.bulk && <p className="muted">একসঙ্গে যত খুশি ছবি বাছাই করা যায়। আড়াআড়ি (landscape) ছবি সবচেয়ে ভালো দেখায়।</p>}
      {error && <p className="error" role="alert">{error}</p>}
      <Each q={{ ...q, data: rows }} empty={search ? 'কিছু পাওয়া যায়নি।' : `এখনো কোনো ${schema.one} নেই।`}>{(list) => (
        <div className="scroll"><table><thead><tr>{cols.map((c) => <th key={c.key}>{c.label}</th>)}<th>কাজ</th></tr></thead>
          <tbody>{list.map((r) => <tr key={r.id}>{cols.map((c) => <td key={c.key}><Cell f={c} value={r[c.key]} names={names} /></td>)}
            <td className="tools"><button className="link" onClick={() => setEditing(r)}>সম্পাদনা</button><button className="link danger" onClick={() => remove(r)}>মুছুন</button></td></tr>)}</tbody></table></div>
      )}</Each>
    </>
  );
}

function Decide({ status, act }: { status: Status; act: (s: Status) => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  if (status !== 'pending') return <StatusTag status={status} />;
  const go = async (s: Status) => { setBusy(true); setError(false); try { await act(s); } catch { setError(true); } finally { setBusy(false); } };
  return <div className="actions"><button className="btn" disabled={busy} onClick={() => go('approved')}>অনুমোদন</button><button className="btn plain" disabled={busy} onClick={() => go('rejected')}>বাতিল</button>{error && <span className="error">হয়নি, আবার চেষ্টা করুন।</span>}</div>;
}
function StatusFilter({ value, set }: { value: Status | ''; set: (s: Status | '') => void }) {
  return <div className="filters">{(['pending', 'approved', 'rejected', ''] as const).map((s) => <button key={s} aria-pressed={value === s} onClick={() => set(s)}>{s ? STATUS[s] : 'সব'}</button>)}</div>;
}

function Admissions() {
  const q = useList('admissions');
  const [filter, setFilter] = useState<Status | ''>('pending');
  const facts = (a: Admission): [string, string][] => [
    ['পিতা', a.father], ['মাতা', a.mother], ['জন্ম', fmtDate(a.birthDate)], ['মোবাইল', a.phone], ['ঠিকানা', a.address], ['বিভাগ', a.group || '-'],
    ['এসএসসি', `${a.sscBoard}, রোল ${num(a.sscRoll)}, ${num(a.sscYear)}, জিপিএ ${num(a.sscGpa)}`], ['আবেদনের তারিখ', fmtDate(a.createdAt)], ['ট্র্যাকিং কোড', a.id]];
  return <><h1>ভর্তির আবেদন</h1><StatusFilter value={filter} set={setFilter} />
    <Each q={{ ...q, data: q.data?.filter((a) => !filter || a.status === filter) }} empty="এখানে কোনো আবেদন নেই।">{(rows) => <div className="stack">{[...rows].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((a) => (
      <article className="box application" key={a.id}>{a.photo && <img src={a.photo} alt="" />}<div><h2>{a.name}</h2><p>{a.program}</p><dl>{facts(a).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        <Decide status={a.status} act={async (s) => { await store.decideAdmission(a.id, s); q.reload(); }} /></div></article>
    ))}</div>}</Each></>;
}
function SettingsForm() {
  const q = useDoc('settings', 'site');
  const s = useSettings();
  if (q.error) return <p className="error">তথ্য আনা যায়নি।</p>;
  if (q.data === undefined) return <Loading />;
  return <><h1>কলেজের তথ্য</h1><Form fields={settingsFields} row={s as unknown as Row} save={async (d) => { await store.save('settings', d as never, 'site'); clearCache(); }} /></>;
}

function Overview() {
  const setup = useDoc('settings', 'site');
  const [failed, setFailed] = useState(false);
  const admissions = useList('admissions').data, students = useList('students').data, notices = useList('notices').data;
  const waiting = (l?: { status: Status }[]) => l?.filter((x) => x.status === 'pending').length;
  const tiles: [string, number | undefined, string][] = [
    ['নতুন ভর্তির আবেদন', waiting(admissions), 'admissions'], ['মোট শিক্ষার্থী', students?.length, 'students'], ['মোট নোটিশ', notices?.length, 'notices']];
  const fill = async () => {
    try {
      // Settings last: its absence is what keeps this button available after a partial failure.
      for (const col of ['courses', 'pages', 'notices', 'news', 'teachers', 'routines', 'gallery', 'slides', 'settings'] as const) for (const { id, ...data } of starter[col]) await store.save(col as Col, data as never, id);
      setup.reload();
    } catch { setFailed(true); }
  };
  return <><h1>ড্যাশবোর্ড</h1>
    {setup.data === null && <div className="box"><h2>শুরু করুন</h2><p>ডেটাবেস এখনো খালি। এক ক্লিকে নমুনা তথ্য (পাতা, কোর্স, নোটিশ, সংবাদ, শিক্ষক, রুটিন) বসিয়ে নিন, পরে সম্পাদনা করতে পারবেন।</p><button className="btn" onClick={fill}>নমুনা তথ্য বসান</button>{failed && <p className="error">বসানো যায়নি। আবার চেষ্টা করুন।</p>}</div>}
    <div className="tiles">{tiles.map(([l, n, to]) => <Link key={to} to={`/admin/${to}`}><b>{n === undefined ? '…' : num(n)}</b>{l}</Link>)}</div></>;
}

export default function Admin() {
  const session = useSession();
  const section = useParams().section ?? '';
  const [menu, setMenu] = useState(false);
  if (session === undefined) return <Loading />;
  if (!session) return <Navigate to="/login" replace />;
  if (session.role !== 'admin') return <Navigate to="/student" replace />;
  const special: Record<string, [string, () => React.ReactNode]> = { '': ['ড্যাশবোর্ড', Overview], admissions: ['ভর্তির আবেদন', Admissions], settings: ['কলেজের তথ্য', SettingsForm] };
  const schema = schemas.find((s) => s.col === section);
  const View = special[section]?.[1];
  const item = (to: string, label: string) => <NavLink key={to} to={`/admin${to && `/${to}`}`} end>{label}</NavLink>;
  const of = (...cols: Col[]) => cols.map((c) => item(c, schemas.find((s) => s.col === c)!.title));
  return (
    <div className="admin">
      <aside>
        <div className="admin-top"><strong>এডমিন প্যানেল</strong><button aria-expanded={menu} aria-label="মেনু" onClick={() => setMenu(!menu)}><Icon name={menu ? 'close' : 'menu'} /></button></div>
        <nav className={menu ? 'open' : ''} onClick={() => setMenu(false)}>
          {item('', 'ড্যাশবোর্ড')}{item('admissions', 'ভর্তির আবেদন')}
          <h2>ওয়েবসাইট</h2>{of('slides', 'notices', 'news', 'gallery', 'teachers', 'courses', 'pages', 'routines', 'files')}
          <h2>শিক্ষার্থী</h2>{of('students', 'results', 'attendance', 'fees')}
          <h2>সেটিংস</h2>{item('settings', 'কলেজের তথ্য')}<Link to="/">ওয়েবসাইট দেখুন</Link><button onClick={() => store.logout()}>লগআউট</button>
        </nav>
      </aside>
      <main>{store.demo && <p className="hint">ডেমো সংস্করণ: পরিবর্তন শুধু এই ব্রাউজারেই থাকে।</p>}{schema ? <Crud key={section} schema={schema} /> : View ? <View /> : <p>এই অংশটি নেই।</p>}</main>
    </div>
  );
}
