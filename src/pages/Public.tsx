import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { bn, bnDate, byDate, byOrder, countView, isNew, useDoc, useFullPhoto, useList, useSettings } from '../lib/util';
import type { News, Photo, Teacher } from '../lib/types';
import { Avatar, DateBadge, Each, Icon, Loading, PageFrame, Views } from '../ui';
import { ContactLines } from '../Layout';

export const Person = ({ t }: { t: Teacher }) => (
  <article className="person">
    <Avatar src={t.photo} name={t.name} /><h3>{t.name}</h3><p>{t.designation}</p>
    {t.department && <p>{t.department}</p>}
    {t.phone && <a href={`tel:${t.phone}`}>{t.phone}</a>}{t.email && <a href={`mailto:${t.email}`}>{t.email}</a>}
  </article>
);
export const NewsCard = ({ n }: { n: News }) => (
  <Link className="news" to={`/news/${n.id}`}>{n.image && <img src={n.image} alt="" loading="lazy" />}<div><h3>{n.title}</h3><p>{n.body}</p></div><small>{bnDate(n.date)}</small></Link>
);

export function Notices() {
  const [params, setParams] = useSearchParams();
  const category = params.get('category') ?? '';
  const q = useList('notices');
  const options = ['', 'সাধারণ', ...(useList('courses').data ?? []).map((c) => c.name)];
  return (
    <PageFrame title="নোটিশ বোর্ড">
      <div className="filters">{options.map((o) => <button key={o} aria-pressed={o === category} onClick={() => setParams(o ? { category: o } : {})}>{o || 'সকল'}</button>)}</div>
      <Each q={{ ...q, data: q.data?.filter((n) => !category || n.category === category) }} empty="এই বিভাগে কোনো নোটিশ নেই।">{(rows) => (
        <div className="panel"><ul className="notices">{[...rows].sort(byDate).map((n) => (
          <li key={n.id}><Link to={`/notices/${n.id}`}><DateBadge iso={n.date} /><span>{n.title}<small>{n.category}{isNew(n.date) && <b className="new">নতুন</b>}</small></span><Views n={n.views} /></Link></li>
        ))}</ul></div>
      )}</Each>
    </PageFrame>
  );
}

function Article({ col, back }: { col: 'notices' | 'news'; back: string }) {
  const { data, error } = useDoc(col, useParams().id!);
  const [justCounted, setJustCounted] = useState(false);
  const noticeId = col === 'notices' ? data?.id : undefined;
  useEffect(() => {
    // A failed count must never get in the way of reading the notice.
    if (noticeId) countView(noticeId).then(setJustCounted, () => {});
  }, [noticeId]);
  if (error) return <PageFrame title="সমস্যা হয়েছে"><p>তথ্য আনা যায়নি। একটু পরে আবার চেষ্টা করুন।</p></PageFrame>;
  if (data === undefined) return <Loading />;
  if (!data) return <NotFound />;
  return (
    <PageFrame title={data.title}>
      <article className="prose"><p className="muted">{bnDate(data.date)}{'category' in data && <> · {data.category} <Views n={(data.views ?? 0) + (justCounted ? 1 : 0)} /></>}</p>
        {'image' in data && data.image && <img src={data.image} alt="" />}<p>{data.body}</p></article>
      <p className="actions"><Link className="btn" to={back}><Icon name="back" size={18} /> সব দেখুন</Link><button className="btn plain" onClick={() => window.print()}>প্রিন্ট করুন</button></p>
    </PageFrame>
  );
}
export const NoticeView = () => <Article col="notices" back="/notices" />;
export const NewsView = () => <Article col="news" back="/news" />;
export const NewsList = () => (
  <PageFrame title="সংবাদ এবং ইভেন্ট"><Each q={useList('news')} empty="এখনো কোনো সংবাদ নেই।">{(rows) => <div className="cards three">{[...rows].sort(byDate).map((n) => <NewsCard key={n.id} n={n} />)}</div>}</Each></PageFrame>
);

export function People() {
  const kind = useParams().kind ?? '';
  const title = { teacher: 'শিক্ষকমন্ডলী', staff: 'আমাদের কর্মীরা', retired: 'অবসরপ্রাপ্ত শিক্ষকমন্ডলী' }[kind];
  const q = useList('teachers');
  if (!title) return <NotFound />;
  return <PageFrame title={title}><Each q={{ ...q, data: q.data?.filter((t) => t.kind === kind) }} empty="এখনো তথ্য যোগ করা হয়নি।">{(rows) => <div className="cards four">{[...rows].sort(byOrder).map((t) => <Person key={t.id} t={t} />)}</div>}</Each></PageFrame>;
}
export const Courses = () => (
  <PageFrame title="কোর্সসমূহ"><Each q={useList('courses')} empty="এখনো তথ্য যোগ করা হয়নি।">{(rows) => (
    <div className="stack">{[...rows].sort(byOrder).map((c) => <section className="box" key={c.id}><h2>{c.name}</h2><p>{c.description}</p>{c.seats > 0 && <p><b>আসন সংখ্যা:</b> {bn(c.seats)}</p>}<Link to={`/notices?category=${encodeURIComponent(c.name)}`}>{c.name} নোটিশ দেখুন</Link></section>)}</div>
  )}</Each></PageFrame>
);

export const DAYS = ['শনিবার', 'রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার'];
export function Routines() {
  const q = useList('routines');
  return (
    <PageFrame title="ক্লাস রুটিন"><Each q={q} empty="রুটিন এখনো প্রকাশ করা হয়নি।">{(rows) => (
      <div className="stack">{[...new Set(rows.map((r) => r.program))].map((p) => (
        <section key={p}><h2>{p}</h2><div className="scroll"><table><thead><tr><th>দিন</th><th>সময়</th><th>বিষয়</th><th>শিক্ষক</th><th>কক্ষ</th></tr></thead>
          <tbody>{rows.filter((r) => r.program === p).sort((a, b) => DAYS.indexOf(a.day) - DAYS.indexOf(b.day) || a.time.localeCompare(b.time)).map((r) => (
            <tr key={r.id}><td>{r.day}</td><td>{bn(r.time)}</td><td>{r.subject}</td><td>{r.teacher || '-'}</td><td>{r.room || '-'}</td></tr>
          ))}</tbody></table></div></section>
      ))}</div>
    )}</Each></PageFrame>
  );
}
export const FILE_KINDS = { syllabus: 'সিলেবাস', exam: 'পরীক্ষার রুটিন', result: 'পরীক্ষার ফলাফল', form: 'ফর্ম ও ফাইল' };
export function Files() {
  const kind = useParams().kind as keyof typeof FILE_KINDS;
  const q = useList('files');
  if (!FILE_KINDS[kind]) return <NotFound />;
  return <PageFrame title={FILE_KINDS[kind]}><Each q={{ ...q, data: q.data?.filter((f) => f.kind === kind) }} empty="এখনো কোনো ফাইল যোগ করা হয়নি।">{(rows) => (
    <ul className="files">{[...rows].sort(byDate).map((f) => <li key={f.id}><a href={/^https?:/i.test(f.url) ? f.url : undefined} target="_blank" rel="noreferrer"><Icon name="exam" /> {f.title}</a><small>{bnDate(f.date)}</small></li>)}</ul>
  )}</Each></PageFrame>;
}
export function Gallery() {
  const [open, setOpen] = useState<Photo | null>(null);
  const full = useFullPhoto(open ?? undefined);
  return (
    <PageFrame title="ফটো গ্যালারী">
      <Each q={useList('gallery')} empty="এখনো কোনো ছবি যোগ করা হয়নি।">{(rows) => (
        <div className="photos">{[...rows].sort(byDate).map((p) => <button key={p.id} onClick={() => setOpen(p)}><img src={p.image} alt={p.title} loading="lazy" /></button>)}</div>
      )}</Each>
      {open && <dialog className="lightbox" ref={(d) => { if (d && !d.open) d.showModal(); }} onClose={() => setOpen(null)} onClick={() => setOpen(null)}><img src={full} alt={open.title} /><p>{open.title}</p><button className="btn">বন্ধ করুন</button></dialog>}
    </PageFrame>
  );
}
export function PageView() {
  const { data, error } = useDoc('pages', useParams().id!);
  if (data === undefined && !error) return <Loading />;
  if (!data) return <NotFound />;
  return <PageFrame title={data.title}><article className="prose"><p>{data.body}</p></article></PageFrame>;
}
export function Principal() {
  const s = useSettings();
  return <PageFrame title="অধ্যক্ষের বাণী"><article className="prose">{s.principalPhoto && <img className="side" src={s.principalPhoto} alt={s.principalName} />}<p>{s.principalMessage}</p><p><b>{s.principalName}</b>{'\n'}অধ্যক্ষ, {s.name}</p></article></PageFrame>;
}
export const Contact = () => <PageFrame title="যোগাযোগ"><div className="box"><ContactLines /></div></PageFrame>;
export const NotFound = () => <PageFrame title="পাতাটি পাওয়া যায়নি"><p>ঠিকানাটি ভুল হতে পারে, অথবা পাতাটি সরানো হয়েছে।</p><p><Link className="btn" to="/">হোমে ফিরে যান</Link></p></PageFrame>;
