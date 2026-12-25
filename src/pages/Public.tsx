import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { local, t, tr } from '../lib/i18n';
import { num, fmtDate, byDate, byOrder, countView, isNew, useDoc, useFullPhoto, useList, useSettings } from '../lib/util';
import type { News, Photo, Teacher } from '../lib/types';
import { Avatar, DateBadge, Each, Icon, Loading, PageFrame, Views } from '../ui';
import { ContactLines } from '../Layout';

export const Person = ({ t: p }: { t: Teacher }) => (
  <article className="person">
    <Avatar src={p.photo} name={local(p, 'name')} /><h3>{local(p, 'name')}</h3><p>{local(p, 'designation')}</p>
    {p.department && <p>{local(p, 'department')}</p>}
    {p.phone && <a href={`tel:${p.phone}`}>{p.phone}</a>}{p.email && <a href={`mailto:${p.email}`}>{p.email}</a>}
  </article>
);
export const NewsCard = ({ n }: { n: News }) => (
  <Link className="news" to={`/news/${n.id}`}>{n.image && <img src={n.image} alt="" loading="lazy" />}<div><h3>{local(n, 'title')}</h3><p>{local(n, 'body')}</p></div><small>{fmtDate(n.date)}</small></Link>
);

export function Notices() {
  const [params, setParams] = useSearchParams();
  const category = params.get('category') ?? '';
  const q = useList('notices');
  const options = ['', 'সাধারণ', ...(useList('courses').data ?? []).map((c) => c.name)];
  return (
    <PageFrame title={t('নোটিশ বোর্ড')}>
      <div className="filters">{options.map((o) => <button key={o} aria-pressed={o === category} onClick={() => setParams(o ? { category: o } : {})}>{o ? tr(o) : t('সকল')}</button>)}</div>
      <Each q={{ ...q, data: q.data?.filter((n) => !category || n.category === category) }} empty={t('এই বিভাগে কোনো নোটিশ নেই।')}>{(rows) => (
        <div className="panel"><ul className="notices">{[...rows].sort(byDate).map((n) => (
          <li key={n.id}><Link to={`/notices/${n.id}`}><DateBadge iso={n.date} /><span>{local(n, 'title')}<small>{tr(n.category)}{isNew(n.date) && <b className="new">{t('নতুন')}</b>}</small></span><Views n={n.views} /></Link></li>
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
  if (error) return <PageFrame title={t('সমস্যা হয়েছে')}><p>{t('তথ্য আনা যায়নি। একটু পরে আবার চেষ্টা করুন।')}</p></PageFrame>;
  if (data === undefined) return <Loading />;
  if (!data) return <NotFound />;
  return (
    <PageFrame title={local(data, 'title')}>
      <article className="prose"><p className="muted">{fmtDate(data.date)}{'category' in data && <> · {tr(data.category)} <Views n={(data.views ?? 0) + (justCounted ? 1 : 0)} /></>}</p>
        {'image' in data && data.image && <img src={data.image} alt="" />}<p>{local(data, 'body')}</p>{'url' in data && data.url && <p><a className="btn" href={data.url} target="_blank" rel="noreferrer"><Icon name="form" size={18} /> {t('সংযুক্ত ফাইল দেখুন')}</a></p>}</article>
      <p className="actions"><Link className="btn" to={back}><Icon name="back" size={18} />{' '}{t('সব দেখুন')}</Link><button className="btn plain" onClick={() => window.print()}>{t('প্রিন্ট করুন')}</button></p>
    </PageFrame>
  );
}
export const NoticeView = () => <Article col="notices" back="/notices" />;
export const NewsView = () => <Article col="news" back="/news" />;
export const NewsList = () => (
  <PageFrame title={t('সংবাদ এবং ইভেন্ট')}><Each q={useList('news')} empty={t('এখনো কোনো সংবাদ নেই।')}>{(rows) => <div className="cards three">{[...rows].sort(byDate).map((n) => <NewsCard key={n.id} n={n} />)}</div>}</Each></PageFrame>
);

export function People() {
  const kind = useParams().kind ?? '';
  const title = { teacher: t('শিক্ষকমন্ডলী'), staff: t('আমাদের কর্মীরা'), retired: t('অবসরপ্রাপ্ত শিক্ষকমন্ডলী') }[kind];
  const q = useList('teachers');
  if (!title) return <NotFound />;
  return <PageFrame title={title}><Each q={{ ...q, data: q.data?.filter((p) => p.kind === kind) }} empty={t('এখনো তথ্য যোগ করা হয়নি।')}>{(rows) => <div className="cards four">{[...rows].sort(byOrder).map((p) => <Person key={p.id} t={p} />)}</div>}</Each></PageFrame>;
}
export const Courses = () => (
  <PageFrame title={t('কোর্সসমূহ')}><Each q={useList('courses')} empty={t('এখনো তথ্য যোগ করা হয়নি।')}>{(rows) => (
    <div className="stack">{[...rows].sort(byOrder).map((c) => <section className="box" key={c.id}><h2>{local(c, 'name')}</h2><p>{local(c, 'description')}</p>{c.seats > 0 && <p><b>{t('আসন সংখ্যা:')}</b> {num(c.seats)}</p>}<Link to={`/notices?category=${encodeURIComponent(c.name)}`}>{local(c, 'name')}{' '}{t('নোটিশ দেখুন')}</Link></section>)}</div>
  )}</Each></PageFrame>
);

export const DAYS = ['শনিবার', 'রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার'];
export function Routines() {
  const q = useList('routines');
  return (
    <PageFrame title={t('ক্লাস রুটিন')}><Each q={q} empty={t('রুটিন এখনো প্রকাশ করা হয়নি।')}>{(rows) => (
      <div className="stack">{[...new Set(rows.map((r) => r.program))].map((p) => (
        <section key={p}><h2>{tr(p)}</h2><div className="scroll"><table><thead><tr><th>{t('দিন')}</th><th>{t('সময়')}</th><th>{t('বিষয়')}</th><th>{t('শিক্ষক')}</th><th>{t('কক্ষ')}</th></tr></thead>
          <tbody>{rows.filter((r) => r.program === p).sort((a, b) => DAYS.indexOf(a.day) - DAYS.indexOf(b.day) || a.time.localeCompare(b.time)).map((r) => (
            <tr key={r.id}><td>{tr(r.day)}</td><td>{num(r.time)}</td><td>{tr(r.subject)}</td><td>{tr(r.teacher) || '-'}</td><td>{tr(r.room) || '-'}</td></tr>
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
  return <PageFrame title={tr(FILE_KINDS[kind])}><Each q={{ ...q, data: q.data?.filter((f) => f.kind === kind) }} empty={t('এখনো কোনো ফাইল যোগ করা হয়নি।')}>{(rows) => (
    <ul className="files">{[...rows].sort(byDate).map((f) => <li key={f.id}><a href={/^https?:/i.test(f.url) ? f.url : undefined} target="_blank" rel="noreferrer"><Icon name="exam" /> {local(f, 'title')}</a><small>{fmtDate(f.date)}</small></li>)}</ul>
  )}</Each></PageFrame>;
}
export function Gallery() {
  const [open, setOpen] = useState<Photo | null>(null);
  const full = useFullPhoto(open ?? undefined);
  return (
    <PageFrame title={t('ফটো গ্যালারী')}>
      <Each q={useList('gallery')} empty={t('এখনো কোনো ছবি যোগ করা হয়নি।')}>{(rows) => (
        <div className="photos">{[...rows].sort(byDate).map((p) => <button key={p.id} onClick={() => setOpen(p)}><img src={p.image} alt={local(p, 'title')} loading="lazy" /></button>)}</div>
      )}</Each>
      {open && <dialog className="lightbox" ref={(d) => { if (d && !d.open) d.showModal(); }} onClose={() => setOpen(null)} onClick={() => setOpen(null)}><img src={full} alt={local(open, 'title')} /><p>{local(open, 'title')}</p><button className="btn">{t('বন্ধ করুন')}</button></dialog>}
    </PageFrame>
  );
}
export function PageView() {
  const { data, error } = useDoc('pages', useParams().id!);
  if (data === undefined && !error) return <Loading />;
  if (!data) return <NotFound />;
  return <PageFrame title={local(data, 'title')}><article className="prose"><p>{local(data, 'body')}</p></article></PageFrame>;
}
export function Principal() {
  const s = useSettings();
  return <PageFrame title={t('অধ্যক্ষের বাণী')}><article className="prose">{s.principalPhoto && <img className="side" src={s.principalPhoto} alt={local(s, 'principalName')} />}<p>{local(s, 'principalMessage')}</p><p><b>{local(s, 'principalName')}</b>{'\n'}{t('অধ্যক্ষ,')}{' '}{local(s, 'name')}</p></article></PageFrame>;
}
export const Contact = () => <PageFrame title={t('যোগাযোগ')}><div className="box"><ContactLines /></div></PageFrame>;
export const NotFound = () => <PageFrame title={t('পাতাটি পাওয়া যায়নি')}><p>{t('ঠিকানাটি ভুল হতে পারে, অথবা পাতাটি সরানো হয়েছে।')}</p><p><Link className="btn" to="/">{t('হোমে ফিরে যান')}</Link></p></PageFrame>;
