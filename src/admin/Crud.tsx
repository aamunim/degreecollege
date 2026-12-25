import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { store } from '../lib/store';
import type { Col, Notice, Student } from '../lib/types';
import { keepFile } from '../lib/files';
import { videoSource } from '../lib/video';
import { GoogleButton } from './google';
import type { Attaching, Extra } from './Media';
import { byOrder, dialable, en, fmtDate, num, refresh, shrinkImage, today, useList } from '../lib/util';
import { explain, Form, shrinkFull, studentNames, useStudents, type Row } from './Form';
import { dropPages, memoFailed, newMemo, PadDrawer, PadFile, reworded } from './Pad';
import { ask, downloadCsv, Drawer, Empty, Failed, I, isOwner, log, Skeleton, toast, useMe, usePager } from './kit';
import { announce, moved } from './links';
import type { Field, Schema } from './schema';

type Names = Record<string, string>;
const RECORDS = ['results', 'attendance', 'fees'] as const;

/** A field's value as an admin reads it. */
function show(f: Field, value: unknown, names: Names): string {
  if (f.type === 'image') return '';
  if (f.type === 'check') return (value ?? f.def) ? 'হ্যাঁ' : 'না';
  if (f.type === 'date' || f.type === 'month') return value ? fmtDate(String(value)) : '-';
  if (f.type === 'student') return names[String(value)] ?? 'মুছে ফেলা শিক্ষার্থী';
  if (f.type === 'ref') return names[String(value)] ?? 'অ্যালবাম ছাড়া';
  if (f.type === 'photos') return num(((value as string[]) ?? []).length);
  if (f.type === 'attachments') return ((value as { url: string }[]) ?? []).map((a) => a.url || (a as Attaching).name).join(' ');
  if (f.type === 'subjects') return ((value as { name: string; marks: number; grade: string }[]) ?? []).map((s) => `${s.name} ${s.marks} (${s.grade})`).join('; ');
  return f.options?.[String(value)] ?? (f.type === 'number' ? num(Number(value)) : String(value || '-'));
}
type Editing = { row?: Row; initial?: Record<string, unknown>; seo?: boolean };

/** The parts of a row that only this panel knows. */
const isDraft = (r?: Row) => Boolean(r?._draft);
const pieces = (files: unknown) => ((files as Attaching[]) ?? []).flatMap((a) => a.ids ?? []);
const signedBy = (r: Row) => Boolean((r.signed as string[] | undefined)?.length);
const unsigned = () => toast('লেখা বদলানোয় নোটিশের আগের অনুমোদন বাতিল হয়েছে। প্যাড খুলে আবার অনুমোদন দিন।', false);

export function Crud({ schema, extra, preview }: { schema: Schema; extra?: ReactNode; preview?: (values: Record<string, unknown>) => ReactNode }) {
  const me = useMe();
  const go = useNavigate();
  const location = useLocation();
  const q = useList(schema.col) as { data?: unknown[]; error?: boolean; reload: () => void };
  const staff = schema.col === 'teachers';
  const notices = schema.col === 'notices';
  const drafts = useList('drafts', schema.drafts ? { where: ['col', schema.col] } : null);
  const contacts = useList('contacts', staff ? undefined : null);
  const albums = useList('videoAlbums', schema.fields.some((f) => f.type === 'ref') ? undefined : null).data;
  const names: Names = { ...studentNames(useStudents(schema.fields.some((f) => f.type === 'student'))), ...Object.fromEntries((albums ?? []).map((a) => [a.id, a.title])) };
  const [editing, setEditing] = useState<Editing | null>(null);
  const [viewing, setViewing] = useState<Row | null>(null);
  const [sheet, setSheet] = useState(false);
  const [onPad, setOnPad] = useState('');
  /** A reference number already taken for a notice whose saving failed, so trying again does not skip one. */
  const uploaded = useRef(new Map<string, string[]>());
  const spare = useRef<{ year: string; memo: string } | null>(null);
  const [search, setSearch] = useState('');
  const [facet, setFacet] = useState('');
  const [stage, setStage] = useState('');
  const [dragged, setDragged] = useState<string | null>(null);
  const [sort, setSort] = useState<{ key: string; desc: boolean }>({ key: schema.sort, desc: Boolean(schema.desc) });
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [progress, setProgress] = useState('');
  const dirty = useRef(false);

  // The dashboard's shortcuts and "make a student" open the form straight away.
  useEffect(() => {
    const wanted = location.state as { create?: Record<string, unknown> } | null;
    if (!wanted?.create) return;
    setEditing({ initial: { ...schema.initial, ...wanted.create } });
    go(location.pathname, { replace: true, state: null });
  }, [location.state]);

  const cols = schema.fields.filter((f) => f.list);
  // Hidden phone numbers live apart from the public row; the panel shows them together.
  const ready = q.data && (!schema.drafts || drafts.data) && (!staff || contacts.data);
  const all = ready ? [...(drafts.data ?? []).map((d) => ({ ...d, _draft: true }) as Row), ...(q.data as Row[]).map((r) => { const c = staff && contacts.data!.find((x) => x.id === r.id); return c ? { ...r, phone: c.phone, email: c.email } : r; })] : undefined;
  // The SEO page sends an admin straight to the item to be improved.
  const wantedId = (location.state as { edit?: string } | null)?.edit;
  useEffect(() => {
    if (!wantedId || !all) return;
    const row = all.find((r) => r.id === wantedId);
    if (row) setEditing({ row, seo: true });
    go(location.pathname, { replace: true, state: null });
  }, [wantedId, Boolean(all)]);
  const failed = q.error || drafts.error || contacts.error;
  const reload = () => { q.reload(); if (drafts.error) drafts.reload(); if (contacts.error) contacts.reload(); };
  const phaseOf = (r: Row): [string, string] | undefined => isDraft(r) ? ['খসড়া', 'y'] : schema.phase?.(r);
  const stages = schema.phase && all ? [...new Set(all.map((r) => phaseOf(r)![0]))] : [];
  const home = (r: Row): Col => (isDraft(r) ? 'drafts' : schema.col);
  const value = (r: Row, key: string) => { const f = schema.fields.find((x) => x.key === key); return f?.type === 'student' ? names[String(r[key])] ?? '' : String(r[key] ?? ''); };
  const label = (r: Row) => String(r.title || r.name || r.exam || r.subject || (r.studentUid && names[String(r.studentUid)]) || schema.one);
  const facetField = schema.fields.find((f) => f.key === schema.facet);
  const facets = facetField && all ? [...new Map(all.map((r) => [String(r[facetField.key] ?? ''), show(facetField, r[facetField.key], names)]))].sort((a, b) => a[0].localeCompare(b[0], 'bn')) : [];
  const rows = all
    ?.filter((r) => !stage || phaseOf(r)![0] === stage)
    .filter((r) => !facet || String(r[schema.facet!] ?? '') === facet)
    .filter((r) => en(cols.map((c) => `${show(c, r[c.key], names)} ${value(r, c.key)}`).join(' ')).toLowerCase().includes(en(search).toLowerCase()))
    .sort((a, b) => value(a, sort.key).localeCompare(value(b, sort.key), 'bn', { numeric: true }) * (sort.desc ? -1 : 1) || Number(a.order ?? 0) - Number(b.order ?? 0));
  const { shown, pager } = usePager(rows ?? [], schema.cards ? 24 : 15, `${search}/${facet}/${stage}/${sort.key}${sort.desc}`);
  const chosen = (rows ?? []).filter((r) => picked.has(r.id));
  const canMove = schema.sort === 'order' && sort.key === 'order' && !sort.desc && !facet && !search && !stage;

  const close = async () => {
    if (dirty.current && !(await ask({ title: 'না জমিয়েই বন্ধ করবেন?', text: 'যা লিখেছেন তা হারিয়ে যাবে।', yes: 'বন্ধ করুন' }))) return;
    dirty.current = false;
    setEditing(null);
  };
  /** Keeps a person's phone and email out of the public row unless they are meant to be seen. */
  const saveStaff = async (data: Record<string, unknown>, id?: string) => {
    const contact = { phone: String(data.phone ?? ''), email: String(data.email ?? '') };
    if (id) await store.save('contacts', contact, id);
    const saved = await store.save('teachers', { ...data, ...(data.showContact ? {} : { phone: '', email: '' }) } as never, id);
    if (!id) await store.save('contacts', contact, saved);
    refresh('contacts');
  };
  const save = async (data: Record<string, unknown>, password: string, fulls: Record<string, string>, draft: boolean) => {
    const row = editing?.row;
    if (data.slug && all?.some((r) => r.id !== row?.id && (r.slug === data.slug || r.id === data.slug))) throw new Error('slug-taken');
    let count = 1;
    if (schema.col === 'students' && !row) await store.addStudent(data as never, password);
    else if (String(data.studentUid).startsWith('course:')) {
      const course = String(data.studentUid).slice(7);
      const group = (await store.list('students', { where: ['program', course] })) as Student[];
      if (!group.length) { toast(`${course} কোর্সে কোনো শিক্ষার্থী নেই।`, false); return; }
      await store.saveMany(schema.col, group.map((s) => ({ ...data, studentUid: s.id })) as never);
      count = group.length;
    } else {
      const stale: string[] = [];
      for (const f of schema.fields.filter((x) => x.full)) {
        const id = f.idKey ?? 'photoId';
        data[id] = f.key in fulls ? (fulls[f.key] ? await store.save('photos', { image: fulls[f.key] }) : '') : row?.[id] ?? '';
        if (row?.[id] && row[id] !== data[id]) stale.push(String(row[id]));
      }
      for (const f of schema.fields.filter((x) => x.type === 'photos')) {
        const ids: string[] = [];
        for (const p of data[f.key] as Extra[]) ids.push(p.id ?? await store.save('photos', { image: p.full! }));
        stale.push(...((row?.[f.key] as string[]) ?? []).filter((id) => !ids.includes(id)));
        data[f.key] = ids;
      }
      for (const f of schema.fields.filter((x) => x.type === 'attachments')) {
        const list: Attaching[] = [];
        for (const { data: file, ...a } of data[f.key] as Attaching[]) {
          // Remembered, so that trying again after a failure does not store the file twice.
          if (file && !uploaded.current.has(file)) uploaded.current.set(file, await keepFile(file));
          list.push(file ? { ...a, ids: uploaded.current.get(file)! } : a);
        }
        const kept = list.flatMap((a) => a.ids ?? []);
        stale.push(...pieces(row?.[f.key]).filter((id) => !kept.includes(id)));
        data[f.key] = list;
      }
      // Attachments replaced the older single link.
      if (row?.url && data.files) data.url = '';
      const id = row && isDraft(row) === draft ? row.id : undefined;
      let unsign = false, noMemo = false;
      if (notices && !draft) {
        if (id) { unsign = signedBy(row!) && reworded(row!, data); if (unsign) data.signed = []; }
        else if (data.pad) {
          const year = String(data.date).slice(0, 4);
          // A missing number must not keep a notice off the site.
          if (spare.current?.year !== year) spare.current = await newMemo(String(data.date)).then((memo) => ({ year, memo }), () => null);
          if (spare.current) data.memo = spare.current.memo; else noMemo = true;
        }
      }
      if (staff) await saveStaff(data, id);
      else {
        const saved = await store.save(draft ? 'drafts' : schema.col, { ...data, ...(draft && { col: schema.col }) } as never, id);
        if (!draft) announce(schema.col, saved, String(data.date ?? ''));
        // An owner can approve straight away.
        if (notices && !draft && data.pad && (!id || unsign) && isOwner(me)) setOnPad(saved);
      }
      if (id && !draft && schema.view && (row!.slug ?? '') !== (data.slug ?? '')) await moved(schema.view({ ...row, slug: '' }), String(row!.slug ?? ''), String(data.slug ?? '')).catch(() => setTimeout(() => toast('পুরোনো ঠিকানা থেকে নতুনটিতে পাঠানোর নিয়ম বসানো যায়নি। Firebase-এ নতুন Rules বসানো আছে কি না দেখুন।', false)));
      uploaded.current.clear();
      if (isDraft(row) && !draft) await store.remove('drafts', row!.id);
      for (const f of schema.fields.filter((x) => x.only && data[x.key] && !draft)) await clearOthers(f, id);
      await store.removeMany('photos', stale).catch(() => {});
      if (!draft) spare.current = null;
      if (unsign) { await dropPages(row!.signed); setTimeout(unsigned); }
      if (noMemo) setTimeout(memoFailed);
    }
    log(me, row ? 'edit' : 'add', `${schema.one}: ${count > 1 ? `${num(count)} জনের জন্য ${data.title ?? ''}` : label({ id: '', ...data })}`);
    dirty.current = false;
    setEditing(null);
    const waiting = schema.drafts && !draft && String(data.date) > today();
    toast(draft ? 'খসড়া রাখা হয়েছে। ওয়েবসাইটে দেখাবে না।' : waiting ? `${fmtDate(String(data.date))} তারিখে নিজে থেকে প্রকাশ হবে।` : count > 1 ? `${num(count)} জন শিক্ষার্থীর জন্য যোগ হয়েছে।` : row ? 'পরিবর্তন সংরক্ষণ হয়েছে।' : `নতুন ${schema.one} যোগ হয়েছে।`);
    refresh(schema.col); if (schema.drafts) refresh('drafts');
  };
  const clearOthers = (f: Field, id?: string) => store.saveMany(schema.col, (q.data as Row[]).filter((r) => r[f.key] && r.id !== id).map((r) => ({ id: r.id, [f.key]: false })) as never);
  const remove = async (list: Row[]) => {
    const many = list.length > 1;
    const student = schema.col === 'students';
    if (!(await ask({ danger: true, yes: 'মুছে ফেলুন', title: many ? `${num(list.length)}টি একসঙ্গে মুছবেন?` : `"${label(list[0])}" মুছবেন?`,
      text: student ? 'সঙ্গে এই শিক্ষার্থীর ফলাফল, উপস্থিতি ও ফি-ও মুছে যাবে। আর ফেরানো যাবে না।' : 'এটি আর ফেরানো যাবে না।' }))) return;
    try {
      if (student) for (const s of list) for (const col of RECORDS) {
        await store.removeMany(col, (await store.list(col, { where: ['studentUid', s.id] })).map((r) => r.id));
        refresh(col);
      }
      for (const col of [schema.col, 'drafts'] as const) { const ids = list.filter((r) => home(r) === col).map((r) => r.id); if (ids.length) await store.removeMany(col, ids); }
      if (staff) await store.removeMany('contacts', list.map((r) => r.id));
      if (notices) await dropPages(list.flatMap((r) => (r.signed as string[]) ?? []));
      await store.removeMany('photos', list.flatMap((r) => [r.photoId, r.mobileId, ...pieces(r.files), ...((r.photoIds as string[]) ?? [])]).filter(Boolean).map(String)).catch(() => {});
      log(me, 'remove', `${schema.one}: ${many ? `${num(list.length)}টি` : label(list[0])}`);
      toast('মুছে ফেলা হয়েছে।');
    } catch (err) { toast(explain(err).replace('সংরক্ষণ', 'মোছা'), false); }
    setPicked(new Set());
    refresh(schema.col); if (schema.drafts) refresh('drafts');
  };
  const quick = async (work: () => Promise<unknown>, text: string, done?: string) => {
    try { await work(); log(me, 'edit', text); if (done) toast(done); } catch (err) { toast(explain(err), false); }
    refresh(schema.col); if (schema.drafts) refresh('drafts');
  };
  const toggle = (r: Row, f: Field) => {
    const on = !(r[f.key] ?? f.def);
    return quick(async () => {
      if (staff) await saveStaff({ [f.key]: on, phone: r.phone, email: r.email }, r.id);
      else {
        // "Urgent" is printed on the letterhead, so an approved one has to be approved again.
        const unsign = notices && signedBy(r) && reworded(r, { [f.key]: on });
        await store.save(home(r), { [f.key]: on, ...(unsign && { signed: [] }) } as never, r.id);
        if (unsign) { await dropPages(r.signed); unsigned(); }
      }
      if (f.only && on && !isDraft(r)) await clearOthers(f, r.id);
    }, `${label(r)}: ${f.label} ${on ? 'চালু' : 'বন্ধ'}`, `${f.label}: ${on ? 'হ্যাঁ' : 'না'}`);
  };
  const retire = (r: Row) => quick(() => store.save('teachers', { kind: 'retired' } as never, r.id), `${label(r)}: অবসরপ্রাপ্ত`, `${label(r)} অবসরপ্রাপ্ত তালিকায় গেছেন।`);
  const move = (r: Row, by: number) => place(r.id, rows!.indexOf(r) + by);
  const place = (id: string, to: number) => {
    const list = [...rows!];
    const i = list.findIndex((x) => x.id === id);
    if (i < 0 || i === to) return;
    list.splice(to, 0, ...list.splice(i, 1));
    const changed = list.map((x, k) => ({ id: x.id, order: k + 1, was: x.order })).filter((x) => x.order !== x.was).map(({ id, order }) => ({ id, order }));
    return quick(() => store.saveMany(schema.col, changed as never), `${schema.title}: ক্রম বদল`);
  };
  const addMany = async (files: File[]) => {
    const image = schema.fields.find((f) => f.full && !f.optional)!;
    let order = Math.max(0, ...(all ?? []).map((r) => Number(r.order)));
    const failed: string[] = [];
    for (const [n, file] of files.entries()) {
      setProgress(`${num(n + 1)}/${num(files.length)} যোগ হচ্ছে…`);
      try {
        const thumb = await shrinkImage(file, ...image.size!);
        const photoId = await store.save('photos', { image: await shrinkFull(file) });
        await store.save(schema.col, { title: '', ...schema.initial, [image.key]: thumb, photoId, order: ++order } as never);
      } catch { failed.push(file.name); }
    }
    setProgress('');
    const added = files.length - failed.length;
    if (added) { log(me, 'add', `${schema.title}: ${num(added)}টি ছবি`); toast(`${num(added)}টি ছবি যোগ হয়েছে।`); }
    if (failed.length) toast(`যোগ হয়নি: ${failed.join(', ')}`, false);
    refresh(schema.col);
  };
  const csv = () => {
    const fields = schema.fields.filter((f) => f.type !== 'image' && f.type !== 'seo');
    downloadCsv(`${schema.title}-${today()}`, fields.map((f) => f.label), rows!.map((r) => fields.map((f) => en(show(f, r[f.key], names)))));
  };
  const pick = (ids: string[], on: boolean) => setPicked((p) => { const next = new Set(p); ids.forEach((id) => (on ? next.add(id) : next.delete(id))); return next; });

  const tools = (r: Row) => <div className="tools">
    {schema.col === 'students' && <button className="icon-btn" aria-label="বিস্তারিত" title="বিস্তারিত" onClick={() => setViewing(r)}><I n="person" size={18} /></button>}
    {staff && r.kind === 'teacher' && <button className="icon-btn" aria-label="অবসরপ্রাপ্ত করুন" title="অবসরপ্রাপ্ত করুন" onClick={() => retire(r)}><I n="clock" size={18} /></button>}
    {notices && !isDraft(r) && <button className="icon-btn" aria-label="কলেজের প্যাড" title="কলেজের প্যাড" onClick={() => setOnPad(r.id)}><I n="print" size={18} /></button>}
    {schema.view && (!schema.drafts || phaseOf(r)![0] === 'প্রকাশিত' || phaseOf(r)![0] === 'আর্কাইভ') && <Link className="icon-btn" aria-label="ওয়েবসাইটে দেখুন" title="ওয়েবসাইটে দেখুন" to={schema.view(r)}><I n="site" size={18} /></Link>}
    {schema.col !== 'students' && !schema.cards && <button className="icon-btn" aria-label="কপি করে নতুন" title="কপি করে নতুন" onClick={() => setEditing({ initial: { ...r, poster: undefined, photoIds: undefined, slug: '', seo: { ...(r.seo as object), canonical: '' }, featured: false, ...(Array.isArray(r.files) && { files: (r.files as Attaching[]).filter((a) => !a.kind) }) } })}><I n="copy" size={18} /></button>}
    <button className="icon-btn" aria-label="সম্পাদনা" title="সম্পাদনা" onClick={() => setEditing({ row: r })}><I n="edit" size={18} /></button>
    <button className="icon-btn danger" aria-label="মুছুন" title="মুছুন" onClick={() => remove([r])}><I n="trash" size={18} /></button>
  </div>;
  const cell = (r: Row, f: Field) => f.type === 'image' ? (r[f.key] ? <img className="thumb" src={String(r[f.key])} alt="" /> : '-')
    : f.toggle ? <button className="toggle" role="switch" aria-checked={Boolean(r[f.key] ?? f.def)} aria-label={`${f.label}: ${label(r)}`} onClick={() => toggle(r, f)}><span /></button>
      : show(f, r[f.key], names);
  const move1 = (r: Row) => canMove && <span className="movers">
    <button className="icon-btn" aria-label={`${label(r)}: আগে নিন`} title="আগে নিন" disabled={rows![0] === r} onClick={() => move(r, -1)}><I n="prev" size={18} /></button>
    <button className="icon-btn" aria-label={`${label(r)}: পরে নিন`} title="পরে নিন" disabled={rows!.at(-1) === r} onClick={() => move(r, 1)}><I n="next" size={18} /></button></span>;

  return (
    <>
      <div className="bar">
        <label className="search"><I n="search" size={18} /><input type="search" aria-label="খুঁজুন" placeholder={`${schema.title} খুঁজুন`} value={search} onChange={(e) => setSearch(e.target.value)} /></label>
        <span className="total">{rows ? `${num(rows.length)}টি` : ''}</span>
        <button className="btn plain" disabled={!rows?.length} onClick={csv}><I n="download" size={18} /> Excel (CSV)</button>
        {schema.col === 'attendance' && <button className="btn plain" onClick={() => setSheet(true)}><I n="calendar" size={18} /> পুরো কোর্সের হাজিরা</button>}
        {schema.bulk
          ? <><button className="btn plain" onClick={() => setEditing({ initial: { ...schema.initial, order: (all?.length ?? 0) + 1 } })}><I n="plus" size={18} /> নতুন {schema.one}</button><GoogleButton multiple disabled={Boolean(progress)} onFiles={addMany} /><label className="btn upload"><I n="plus" size={18} /> {progress || 'ছবি যোগ করুন'}<input type="file" accept="image/*" multiple disabled={Boolean(progress)} onChange={(e) => { const files = [...e.target.files!]; e.target.value = ''; void addMany(files); }} /></label></>
          : <button className="btn" onClick={() => setEditing({ initial: { ...schema.initial, ...(facet && schema.facet === 'albumId' && { albumId: facet }), ...(schema.sort === 'order' && { order: (all?.length ?? 0) + 1 }) } })}><I n="plus" size={18} /> নতুন {schema.one}</button>}
      </div>
      {schema.bulk && <p className="muted note">ছবি নিজে থেকেই ছোট হয়ে যোগ হয়। কার্ড টেনে ক্রম বদলানো যায়।</p>}
      {extra}
      {stages.length > 1 && <div className="chips">{['', ...stages].map((s) => <button key={s} aria-pressed={stage === s} onClick={() => setStage(s)}>{s || 'সব অবস্থা'} <i>{num(s ? all!.filter((r) => phaseOf(r)![0] === s).length : all!.length)}</i></button>)}</div>}
      {facets.length > 1 && <div className="chips">{[['', 'সব'], ...facets].map(([k, l]) => <button key={k} aria-pressed={facet === k} onClick={() => setFacet(k)}>{schema.facet === 'paid' && k ? (k === 'true' ? 'পরিশোধিত' : 'বকেয়া') : l} <i>{num(k ? all!.filter((r) => String(r[schema.facet!] ?? '') === k).length : all!.length)}</i></button>)}</div>}
      {chosen.length > 0 && <div className="picked-bar"><b>{num(chosen.length)}টি বাছাই করা</b><button className="btn red" onClick={() => remove(chosen)}><I n="trash" size={18} /> মুছুন</button><button className="link" onClick={() => setPicked(new Set())}>বাছাই বাতিল</button></div>}

      {failed ? <Failed retry={reload} text={q.error ? undefined : 'তথ্য আনা যায়নি। Firebase-এ নতুন Rules বসানো হয়েছে কি না দেখুন।'} /> : !rows ? <Skeleton /> : !rows.length ? <Empty text={search || facet || stage ? 'কিছু পাওয়া যায়নি।' : `এখনো কোনো ${schema.one} নেই।`} />
        : schema.cards ? <ul className={`photo-cards ${schema.rows ? 'as-rows' : ''}`}>{shown.map((r, k) => <li key={r.id} className={`photo-card ${dragged === r.id ? 'dragged' : ''}`} style={{ '--i': k } as React.CSSProperties}
          draggable={canMove} onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; setDragged(r.id); }} onDragEnd={() => setDragged(null)} onDragOver={(e) => { if (dragged) e.preventDefault(); }} onDrop={(e) => { e.preventDefault(); if (dragged) void place(dragged, rows!.indexOf(r)); setDragged(null); }}>
          <div className="photo-frame">{r[schema.cards!] || videoSource(String(r.url ?? ''))?.cover ? <img src={String(r[schema.cards!] || videoSource(String(r.url))!.cover)} alt="" draggable={false} /> : <I n={schema.icon} size={56} />}
            <input type="checkbox" aria-label={`বাছাই: ${label(r)}`} checked={picked.has(r.id)} onChange={(e) => pick([r.id], e.target.checked)} /></div>
          <div className="photo-info"><b>{String(r.title || r.name || 'শিরোনাম নেই')}</b>
            <small>{cols.filter((c) => c.key !== schema.cards && !c.toggle && !['title', 'name', 'order', 'from', 'until'].includes(c.key)).map((c) => show(c, r[c.key], names)).filter((x) => x !== '-').join(' · ')}</small>
            {schema.phase && <Phase of={phaseOf(r)!} from={String(r.from ?? '')} until={String(r.until ?? '')} />}
            {schema.fields.filter((f) => f.toggle).map((f) => <span key={f.key} className="card-toggle">{cell(r, f)} {f.label}</span>)}</div>
          <div className="photo-foot">{move1(r)}{tools(r)}</div></li>)}</ul>
          : <div className="table-box"><table className="grid"><thead><tr>
            <th className="tick"><input type="checkbox" aria-label="এই পাতার সব বাছাই" checked={shown.every((r) => picked.has(r.id))} onChange={(e) => pick(shown.map((r) => r.id), e.target.checked)} /></th>
            {cols.map((c) => <th key={c.key} aria-sort={sort.key === c.key ? (sort.desc ? 'descending' : 'ascending') : undefined}><button onClick={() => setSort({ key: c.key, desc: sort.key === c.key && !sort.desc })}>{c.label}<span aria-hidden="true">{sort.key === c.key ? (sort.desc ? '▼' : '▲') : ''}</span></button></th>)}<th>কাজ</th></tr></thead>
            <tbody>{shown.map((r, k) => <tr key={r.id} style={{ '--i': k } as React.CSSProperties} className={picked.has(r.id) ? 'on' : ''}>
              <td className="tick"><input type="checkbox" aria-label={`বাছাই: ${label(r)}`} checked={picked.has(r.id)} onChange={(e) => pick([r.id], e.target.checked)} /></td>
              {cols.map((c, n) => <td key={c.key} data-label={c.label} className={n ? '' : 'main-cell'}>{cell(r, c)}{!n && schema.phase && <Phase of={phaseOf(r)!} until={String(r.until ?? '')} />}{!n && notices && Boolean(r.memo) && <small className="memo">{String(r.memo)}{signedBy(r) && <b> · অনুমোদিত</b>}</small>}</td>)}
              <td className="act">{move1(r)}{tools(r)}</td></tr>)}</tbody></table></div>}
      {pager}

      {editing && <Drawer title={editing.row ? `${schema.one} সম্পাদনা` : `নতুন ${schema.one}`} close={close}>
        <Form fields={schema.fields} where={schema.view && String(schema.view({ id: '' }))} openSeo={editing.seo} row={editing.row} initial={editing.initial} passwordHint={schema.col === 'students' && !editing.row ? 'শিক্ষার্থীকে জানিয়ে দিন।' : undefined} save={save} draft={schema.drafts && (!editing.row || isDraft(editing.row))} preview={preview} made={notices ? (read, ticked) => ticked('pad') && <PadFile read={read} /> : undefined} cancel={close} onDirty={() => { dirty.current = true; }} /></Drawer>}
      {viewing && <StudentFile student={viewing as unknown as Student} close={() => setViewing(null)} />}
      {onPad && all?.some((r) => r.id === onPad) && <PadDrawer notice={(q.data as Notice[]).find((r) => r.id === onPad)!} close={() => setOnPad('')} />}
      {sheet && <AttendanceSheet close={() => setSheet(false)} />}
    </>
  );
}

const Phase = ({ of: [text, tone], from, until }: { of: [string, string]; from?: string; until?: string }) => <span className="phase"><b className={`pill ${tone}`}>{text}</b>{(from || until) && <small>{from ? fmtDate(from) : 'এখন'} থেকে {until ? fmtDate(until) : 'সবসময়'}</small>}</span>;

/** Everything about one student in one place. */
function StudentFile({ student: s, close }: { student: Student; close: () => void }) {
  const mine = { where: ['studentUid', s.id] as [string, string] };
  const results = useList('results', mine).data, attendance = useList('attendance', mine).data, fees = useList('fees', mine).data;
  const due = fees?.filter((f) => !f.paid).reduce((t, f) => t + f.amount, 0);
  const present = attendance?.reduce((t, a) => t + a.present, 0) ?? 0, total = attendance?.reduce((t, a) => t + a.total, 0) ?? 0;
  const add = (to: string, create: Record<string, unknown>) => <Link className="link" to={`/admin/${to}`} state={{ create: { studentUid: s.id, ...create } }}>যোগ করুন</Link>;
  return <Drawer title={s.name} close={close}>
    <p className="muted">রোল {num(s.roll)} · {s.program} · সেশন {num(s.session)}</p>
    {dialable(s.phone) && <p><a className="btn plain" href={`tel:${dialable(s.phone)}`}><I n="phone" size={18} /> {num(s.phone)}</a></p>}
    <div className="mini-stats"><p><b>{due === undefined ? '…' : num(due)}</b>টাকা বকেয়া</p><p><b>{total ? `${num(Math.round((present / total) * 100))}%` : '-'}</b>উপস্থিতি</p><p><b>{results ? num(results.length) : '…'}</b>ফলাফল</p></div>
    <h3>ফলাফল {add('results', {})}</h3>
    <ul className="lines">{results?.map((r) => <li key={r.id}><span>{r.exam}, {num(r.year)}</span><b>জিপিএ {num(r.gpa)}</b></li>)}</ul>
    <h3>ফি {add('fees', {})}</h3>
    <ul className="lines">{fees?.map((f) => <li key={f.id}><span>{f.title}<small>শেষ তারিখ {fmtDate(f.dueDate)}</small></span><b>{num(f.amount)} টাকা</b><span className={`tag ${f.paid ? 'approved' : 'pending'}`}>{f.paid ? 'পরিশোধিত' : 'বকেয়া'}</span></li>)}</ul>
    <h3>উপস্থিতি {add('attendance', {})}</h3>
    <ul className="lines">{attendance?.map((a) => <li key={a.id}><span>{fmtDate(a.month)}</span><b>{num(a.present)}/{num(a.total)}</b></li>)}</ul>
  </Drawer>;
}

/** One month's attendance for a whole course on one page. */
function AttendanceSheet({ close }: { close: () => void }) {
  const me = useMe();
  const courses = [...(useList('courses').data ?? [])].sort(byOrder);
  const [course, setCourse] = useState('');
  const [month, setMonth] = useState(today().slice(0, 7));
  const [total, setTotal] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const students = useList('students', course ? { where: ['program', course] } : null).data;
  const saved = useList('attendance', { where: ['month', month] }).data;
  const old = (id: string) => saved?.find((a) => a.studentUid === id);
  const known = saved?.find((a) => students?.some((s) => s.id === a.studentUid))?.total;
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const all = Number(total || known);
    const rows = students!.filter((s) => fd.get(s.id) !== '').map((s) => ({ ...(old(s.id) && { id: old(s.id)!.id }), studentUid: s.id, month, present: Number(fd.get(s.id)), total: all }));
    if (rows.some((r) => r.present > all)) return setError('উপস্থিতি মোট ক্লাসের বেশি হতে পারে না।');
    setBusy(true); setError('');
    try {
      await store.saveMany('attendance', rows);
      log(me, 'edit', `উপস্থিতি: ${course}, ${fmtDate(month)}`);
      toast(`${num(rows.length)} জনের হাজিরা সংরক্ষণ হয়েছে।`);
      refresh('attendance' as Col);
      close();
    } catch (err) { setError(explain(err)); setBusy(false); }
  };
  return <Drawer title="পুরো কোর্সের হাজিরা" close={close}><form className="form" onSubmit={submit}>
    <div className="fields">
      <label><span>কোর্স</span><select required value={course} onChange={(e) => setCourse(e.target.value)}><option value="" disabled>বাছাই করুন</option>{courses.map((c) => <option key={c.id}>{c.name}</option>)}</select></label>
      <label><span>মাস</span><input type="month" required value={month} onChange={(e) => setMonth(e.target.value)} /></label>
      <label><span>মোট ক্লাস</span><input type="number" required min={1} value={total || known || ''} onChange={(e) => setTotal(e.target.value)} /></label>
    </div>
    {course && students && saved && (students.length ? <ul className="lines sheet">{[...students].sort((a, b) => a.roll.localeCompare(b.roll, 'en', { numeric: true })).map((s) => <li key={`${s.id}${month}`}><label><span>{num(s.roll)}. {s.name}</span><input type="number" name={s.id} min={0} aria-label={`${s.name}: উপস্থিত`} placeholder="উপস্থিত" defaultValue={old(s.id)?.present ?? ''} /></label></li>)}</ul> : <Empty text="এই কোর্সে কোনো শিক্ষার্থী নেই।" />)}
    <p className="muted">যার ঘর ফাঁকা থাকবে, তার হাজিরা বদলাবে না।</p>
    {error && <p className="error" role="alert">{error}</p>}
    <div className="actions"><button className="btn" disabled={busy || !students?.length || !saved}>{busy ? 'সংরক্ষণ হচ্ছে…' : 'সংরক্ষণ করুন'}</button><button type="button" className="btn plain" onClick={close}>বাতিল</button></div>
  </form></Drawer>;
}
