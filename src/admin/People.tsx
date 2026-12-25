import { useRef, useState, type FormEvent } from 'react';
import { store } from '../lib/store';
import type { AdminUser, Area } from '../lib/types';
import { num, refresh, useList } from '../lib/util';
import { explain, Form, type Row } from './Form';
import { ago, AREAS, ask, Drawer, Empty, Face, Failed, I, isOwner, log, Skeleton, toast, useMe, type GlyphName } from './kit';
import type { Field } from './schema';

const areaKeys = Object.keys(AREAS) as Area[];
const photo: Field = { key: 'photo', label: 'ছবি', type: 'image', optional: true, size: [240, 24_000] };
const person: Field[] = [{ key: 'name', label: 'নাম' }, { key: 'designation', label: 'পদবি', optional: true }, { key: 'phone', label: 'ফোন', optional: true }];
const access: Field[] = [
  { key: 'role', label: 'ধরন', options: { editor: 'সহকারী এডমিন', owner: 'প্রধান এডমিন (সব অনুমতি)' }, wide: true, hint: 'সহকারী হলে নিচে তাঁর অংশগুলো বেছে দিন। প্রধান এডমিন সব অংশই পান, ইউজার ও কলেজের তথ্যসহ।' },
  ...areaKeys.map((a): Field => ({ key: `area-${a}`, label: `${AREAS[a]} অংশ`, type: 'check' }))];

export function Users() {
  const me = useMe();
  const q = useList('admins');
  const [editing, setEditing] = useState<AdminUser | 'new' | null>(null);
  const dirty = useRef(false);
  const close = async () => {
    if (dirty.current && !(await ask({ title: 'না জমিয়েই বন্ধ করবেন?', text: 'যা লিখেছেন তা হারিয়ে যাবে।', yes: 'বন্ধ করুন' }))) return;
    dirty.current = false; setEditing(null);
  };
  const run = async (work: () => Promise<unknown>, done: string, note?: [Parameters<typeof log>[1], string]) => {
    try { await work(); toast(done); if (note) log(me, ...note); } catch (err) { toast(explain(err), false); }
    refresh('admins');
  };
  const save = async (raw: Record<string, unknown>, password: string) => {
    const { name, designation, phone, email, role } = raw as Record<string, string>;
    const data = { name, designation, phone, role: role as AdminUser['role'], areas: areaKeys.filter((a) => raw[`area-${a}`]) };
    const row = editing === 'new' ? undefined : editing!;
    if (role === 'editor' && !data.areas.length) { toast('অন্তত একটি অংশ বেছে দিন।', false); return; }
    if (row) await store.save('admins', data as never, row.id);
    else await store.addAdmin({ ...data, email, photo: '', active: true }, password);
    log(me, row ? 'edit' : 'add', `ইউজার: ${name}`);
    toast(row ? 'পরিবর্তন সংরক্ষণ হয়েছে।' : 'নতুন ইউজার যোগ হয়েছে।');
    dirty.current = false; setEditing(null); refresh('admins');
  };
  const remove = async (u: AdminUser) => {
    if (await ask({ danger: true, title: `${u.name}-কে মুছবেন?`, text: 'তিনি আর এডমিন প্যানেলে ঢুকতে পারবেন না। তাঁর করা কাজগুলো থেকে যাবে।', yes: 'মুছে ফেলুন' }))
      await run(() => store.remove('admins', u.id), 'মুছে ফেলা হয়েছে।', ['remove', `ইউজার: ${u.name}`]);
  };
  const reset = async (u: AdminUser) => {
    if (await ask({ title: 'পাসওয়ার্ড রিসেট ইমেইল পাঠাবেন?', text: `${u.email} ঠিকানায় নতুন পাসওয়ার্ড বসানোর লিংক যাবে।`, yes: 'পাঠান' }))
      await run(() => store.sendReset(u.email!), store.demo ? 'ডেমোতে ইমেইল যায় না, আসল সাইটে যাবে।' : 'ইমেইল পাঠানো হয়েছে।');
  };
  const row = editing && editing !== 'new' ? { ...editing, role: editing.role ?? 'owner', ...Object.fromEntries((editing.areas ?? []).map((a) => [`area-${a}`, true])) } as unknown as Row : undefined;
  return <>
    <div className="bar"><p className="muted grow">কে কে এডমিন প্যানেলে ঢুকতে পারবেন এবং কোন অংশে কাজ করবেন, এখান থেকে ঠিক করুন।</p><button className="btn" onClick={() => setEditing('new')}><I n="plus" size={18} /> নতুন ইউজার</button></div>
    {q.error ? <Failed retry={q.reload} text="ইউজার তালিকা আনা যায়নি। Firebase-এ নতুন Rules বসানো হয়েছে কি না দেখুন।" /> : !q.data ? <Skeleton rows={3} /> : <ul className="user-cards">{[...q.data].sort((a, b) => Number(isOwner(b)) - Number(isOwner(a))).map((u, k) => {
      const mine = u.id === me.id, off = u.active === false;
      return <li key={u.id} className={`box ${off ? 'off' : ''}`} style={{ '--i': k } as React.CSSProperties}>
        <Face src={u.photo} name={u.name} size={64} />
        <div className="user-info"><b>{u.name}{mine && <span className="you">আপনি</span>}</b><small>{u.designation || 'পদবি দেওয়া নেই'}</small><small>{u.email || 'ইমেইল: পরের লগইনে দেখা যাবে'}</small>
          <p className="areas"><span className={isOwner(u) ? 'gold' : ''}>{isOwner(u) ? 'প্রধান এডমিন' : 'সহকারী এডমিন'}</span>{!isOwner(u) && u.areas?.map((a) => <span key={a}>{AREAS[a]}</span>)}{off && <span className="bad">বন্ধ আছে</span>}</p>
          <small>{u.lastLogin ? `শেষ লগইন: ${ago(u.lastLogin)}` : 'এখনো লগইন করেননি'}</small></div>
        {!mine && <div className="tools">
          <button className="icon-btn" aria-label={`${u.name}: সম্পাদনা`} title="সম্পাদনা" onClick={() => setEditing(u)}><I n="edit" size={18} /></button>
          {u.email && <button className="icon-btn" aria-label={`${u.name}: পাসওয়ার্ড রিসেট`} title="পাসওয়ার্ড রিসেট ইমেইল" onClick={() => reset(u)}><I n="key" size={18} /></button>}
          <button className="icon-btn danger" aria-label={`${u.name}: মুছুন`} title="মুছুন" onClick={() => remove(u)}><I n="trash" size={18} /></button>
          <button className="toggle" role="switch" aria-checked={!off} aria-label={`${u.name}: চালু`} title={off ? 'চালু করুন' : 'সাময়িক বন্ধ করুন'} onClick={() => run(() => store.save('admins', { active: off } as never, u.id), off ? 'চালু হয়েছে।' : 'সাময়িক বন্ধ হয়েছে।', ['edit', `ইউজার ${off ? 'চালু' : 'বন্ধ'}: ${u.name}`])}><span /></button></div>}
      </li>;
    })}</ul>}
    {editing && <Drawer title={row ? 'ইউজার সম্পাদনা' : 'নতুন ইউজার'} close={close}>
      <Form fields={[...person, ...(row ? [] : [{ key: 'email', label: 'ইমেইল', type: 'email', hint: 'এটি দিয়ে লগইন করবেন' } as Field]), ...access]} row={row} initial={{ role: 'editor', 'area-website': true }}
        passwordHint={row ? undefined : 'ইউজারকে জানিয়ে দিন, পরে তিনি বদলাতে পারবেন। আগে মুছে ফেলা কাউকে ফেরালে তাঁর পুরোনো পাসওয়ার্ডটি দিন।'} save={save} cancel={close} onDirty={() => { dirty.current = true; }} /></Drawer>}
  </>;
}

export function Profile() {
  const me = useMe();
  const [saved, setSaved] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const password = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget, fd = new FormData(form);
    if (fd.get('next') !== fd.get('again')) return setError('নতুন পাসওয়ার্ড দুটি মেলেনি।');
    setBusy(true); setError('');
    try { await store.changePassword(String(fd.get('current')), String(fd.get('next'))); form.reset(); toast('পাসওয়ার্ড বদলে গেছে।'); } catch (err) { setError(explain(err)); } finally { setBusy(false); }
  };
  return <>
    <section className="profile-hero"><Face src={me.photo} name={me.name} size={104} /><div><h2>{me.name}</h2><p>{me.designation || 'পদবি দেওয়া নেই'}</p><p className="areas"><span className="gold">{isOwner(me) ? 'প্রধান এডমিন' : 'সহকারী এডমিন'}</span>{!isOwner(me) && me.areas?.map((a) => <span key={a}>{AREAS[a]}</span>)}</p>{me.email && <p>{me.email}</p>}</div></section>
    <div className="split">
      <section className="box"><h2>আমার তথ্য</h2><Form key={saved} fields={[...person, photo]} row={me as unknown as Row} save={async (d) => { await store.save('admins', d as never, me.id); refresh('admins'); toast('প্রোফাইল হালনাগাদ হয়েছে।'); setSaved((n) => n + 1); }} /></section>
      <div className="stack">
        <section className="box"><h2>পাসওয়ার্ড পরিবর্তন</h2><form className="form" onSubmit={password}>
          <div className="stack tight"><label><span>বর্তমান পাসওয়ার্ড</span><input type="password" name="current" required autoComplete="current-password" /></label>
            <label><span>নতুন পাসওয়ার্ড</span><input type="password" name="next" required minLength={8} autoComplete="new-password" /><small>কমপক্ষে ৮ অক্ষর</small></label>
            <label><span>নতুন পাসওয়ার্ড আবার</span><input type="password" name="again" required minLength={8} autoComplete="new-password" /></label></div>
          {error && <p className="error" role="alert">{error}</p>}<button className="btn" disabled={busy}><I n="key" size={18} /> পাসওয়ার্ড বদলান</button></form></section>
        <section className="box"><h2>আমার সাম্প্রতিক কাজ</h2><Feed only={me.id} max={8} /></section>
      </div>
    </div>
  </>;
}

const ACTIONS: Record<string, [string, GlyphName]> = { add: ['যোগ', 'plus'], edit: ['সম্পাদনা', 'edit'], remove: ['মুছেছেন', 'trash'] };
export function Feed({ only, max }: { only?: string; max: number }) {
  const q = useList('activity', { sort: ['at', 'desc'], limit: 100 });
  if (q.error) return <p className="muted">কার্যক্রম এখনো দেখা যাচ্ছে না। Firebase-এ নতুন Rules বসালে চালু হবে।</p>;
  if (!q.data) return <Skeleton rows={3} />;
  const rows = q.data.filter((a) => !only || a.uid === only).slice(0, max);
  if (!rows.length) return <p className="muted">এখনো কোনো কাজ নেই।</p>;
  return <ol className="feed">{rows.map((a, k) => { const [word, icon] = ACTIONS[a.action] ?? ACTIONS.edit; return <li key={a.id} style={{ '--i': k } as React.CSSProperties}><span className={`feed-icon ${a.action}`}><I n={icon} size={16} /></span><div><p>{a.text}</p><small>{!only && `${a.name} · `}{word} · <time dateTime={a.at}>{ago(a.at)}</time></small></div></li>; })}</ol>;
}
export function ActivityPage() {
  const people = useList('activity', { sort: ['at', 'desc'], limit: 100 }).data;
  const [who, setWho] = useState('');
  const names = [...new Map(people?.map((a) => [a.uid, a.name]))];
  return <><p className="muted note">সর্বশেষ {num(100)}টি কাজ। এগুলো কেউ বদলাতে পারে না।</p>
    {names.length > 1 && <div className="chips">{[['', 'সবাই'], ...names].map(([k, l]) => <button key={k} aria-pressed={who === k} onClick={() => setWho(k)}>{l}</button>)}</div>}
    {people?.length === 0 ? <Empty text="এখনো কোনো কাজ নেই।" /> : <section className="box"><Feed only={who || undefined} max={100} /></section>}</>;
}
