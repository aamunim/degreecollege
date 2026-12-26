import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { addressKey } from '../../api/_text.js';
import { useDesign, useRich } from '../lib/design';
import { local, t, tr } from '../lib/i18n';
import { plain, Rich } from '../lib/rich';
import { store } from '../lib/store';
import type { Album, Attachment, CollegeEvent, Course, News, Notice, Routine, Teacher } from '../lib/types';
import { num, dateParts, fmtDate, byDate, byOrder, countView, daysUntil, en, isNew, isPublished, noteMissing, phase, sizeText, useDoc, useFullPhoto, useList, useSettings, WEEKDAYS, keyOf, useItem } from '../lib/util';
import { fileName, openFile, saveBlob } from '../lib/files';
import { videoSource } from '../lib/video';
import { Avatar, DateBadge, Each, Icon, Loading, PageFrame, Views } from '../ui';
import { Cover, VideoCard, Viewer } from '../viewer';
import { ContactLines } from '../Layout';

export const Person = ({ t: p }: { t: Teacher }) => (
  <article className="person">
    <Link to={`/teacher/${p.id}`}><Avatar src={p.photo} name={local(p, 'name')} /><h3>{local(p, 'name')}</h3></Link><p>{local(p, 'designation')}</p>
    {p.department && <p>{local(p, 'department')}</p>}
  </article>
);
export const NewsCard = ({ n }: { n: News }) => (
  <Link className="news" to={`/news/${keyOf(n)}`}>{n.image && <img src={n.image} alt="" loading="lazy" />}<div>{n.category && <small className="kicker">{tr(n.category)}</small>}<h3>{local(n, 'title')}</h3><p>{plain(local(n, 'body'))}</p></div><small>{fmtDate(n.date)}</small></Link>
);
export const NoticeRow = ({ n }: { n: Notice }) => (
  <li className={n.urgent ? 'hot' : undefined}><Link to={`/notices/${keyOf(n)}`}><DateBadge iso={n.date} /><span>{local(n, 'title')}<small>{tr(n.category)}{n.urgent ? <b className="new urgent">{t('জরুরি')}</b> : isNew(n.date) && <b className="new">{t('নতুন')}</b>}</small></span><Views n={n.views} /></Link></li>
);
const Chips = ({ list, now, pick }: { list: [key: string, label: string][]; now: string; pick: (k: string) => void }) =>
  <div className="filters">{list.map(([k, l]) => <button key={k} aria-pressed={k === now} onClick={() => pick(k)}>{l}</button>)}</div>;
const Find = ({ label, value, change }: { label: string; value: string; change: (v: string) => void }) =>
  <label className="find"><Icon name="search" /><input type="search" aria-label={label} placeholder={label} value={value} onChange={(e) => change(e.target.value)} /></label>;

/** Notices along a line of months. */
function Timeline({ rows }: { rows: Notice[] }) {
  return <div className="timeline">{[...new Set(rows.map((n) => n.date.slice(0, 7)))].map((m) => <section key={m}>
    <h2>{dateParts(m).month}<small>{dateParts(m).year}</small></h2><ul className="notices">{rows.filter((n) => n.date.startsWith(m)).map((n) => <NoticeRow key={n.id} n={n} />)}</ul></section>)}</div>;
}
export function Notices() {
  const arch = useDesign() === 'arch';
  const [params, setParams] = useSearchParams();
  const category = params.get('category') ?? '';
  const [search, setSearch] = useState(params.get('q') ?? '');
  const [month, setMonth] = useState('');
  const [old, setOld] = useState(false);
  const q = useList('notices');
  const options = ['', 'সাধারণ', ...(useList('courses').data ?? []).map((c) => c.name)];
  const ended = q.data?.some((n) => phase(n.date, n.until) === 'ended');
  const group = q.data?.filter((n) => phase(n.date, n.until) === (old ? 'ended' : 'live') && (!category || n.category === category));
  const months = [...new Set(group?.map((n) => n.date.slice(0, 7)))].sort().reverse();
  const wanted = en(search).toLowerCase();
  return (
    <PageFrame title={old ? t('পুরোনো নোটিশ') : t('নোটিশ বোর্ড')}>
      <div className="finder"><Find label={t('নোটিশ খুঁজুন')} value={search} change={setSearch} />
        <select aria-label={t('মাস')} value={months.includes(month) ? month : ''} onChange={(e) => setMonth(e.target.value)}><option value="">{t('সব মাস')}</option>{months.map((m) => <option key={m} value={m}>{fmtDate(m)}</option>)}</select>
        {ended && <button className="btn plain" onClick={() => { setOld(!old); setMonth(''); }}>{old ? t('চলতি নোটিশ') : t('পুরোনো নোটিশ')}</button>}</div>
      <Chips list={options.map((o) => [o, o ? tr(o) : t('সকল')])} now={category} pick={(o) => setParams(o ? { category: o } : {})} />
      <Each q={{ ...q, data: group?.filter((n) => (!months.includes(month) || n.date.startsWith(month)) && en(`${n.title} ${n.titleEn ?? ''} ${plain(n.body)}`).toLowerCase().includes(wanted)) }} empty={search || month ? t('কোনো নোটিশ মেলেনি।') : t('এই বিভাগে কোনো নোটিশ নেই।')}>{(rows) => arch ? <Timeline rows={[...rows].sort(byDate)} /> : (
        <div className="panel"><ul className="notices">{[...rows].sort(byDate).map((n) => <NoticeRow key={n.id} n={n} />)}</ul></div>
      )}</Each>
    </PageFrame>
  );
}

function Share({ title }: { title: string }) {
  const [copied, setCopied] = useState(false);
  const url = window.location.href;
  const copy = () => navigator.clipboard?.writeText(url).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2500); }, () => {});
  return <div className="share"><b><Icon name="share" size={18} /> {t('শেয়ার করুন')}</b>
    <a className="btn plain" href={`https://wa.me/?text=${encodeURIComponent(`${title}\n${url}`)}`} target="_blank" rel="noreferrer">WhatsApp</a>
    <a className="btn plain" href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`} target="_blank" rel="noreferrer">Facebook</a>
    <button className="btn plain" onClick={copy} aria-live="polite">{copied ? t('কপি হয়েছে') : t('লিংক কপি করুন')}</button>
    <button className="btn plain" onClick={() => window.print()}>{t('প্রিন্ট করুন')}</button></div>;
}
/** One notice or news item; counts the visit once it is known to be public. */
function useArticle<C extends 'notices' | 'news'>(col: C) {
  const q = useItem(col, useParams().id!);
  const [extra, setExtra] = useState(0);
  const hidden = q.data && !isPublished(q.data as Notice);
  const id = q.data && !hidden ? q.data.id : '';
  useEffect(() => {
    setExtra(0);
    // A failed count must never get in the way of reading.
    if (id) countView(col, id).then((counted) => setExtra(counted ? 1 : 0), () => {});
  }, [col, id]);
  if (q.error) return { state: <PageFrame title={t('সমস্যা হয়েছে')}><p>{t('তথ্য আনা যায়নি। একটু পরে আবার চেষ্টা করুন।')}</p></PageFrame> };
  if (q.data === undefined) return { state: <Loading /> };
  if (!q.data || hidden) return { state: <NotFound /> };
  return { data: q.data, views: (q.data.views ?? 0) + extra };
}
function Poster({ image, photoId, title }: { image: string; photoId?: string; title: string }) {
  const [open, setOpen] = useState(false);
  const src = useFullPhoto({ photoId, image });
  return <><button className="poster" aria-label={t('ছবিটি বড় করে দেখুন')} onClick={() => setOpen(true)}><img src={src} alt={title} /></button>{open && <Viewer photos={[{ id: 'poster', image, photoId }]} start={0} close={() => setOpen(false)} />}</>;
}
/** Google Drive and Docs files can be shown inside our page; other files open on their own. */
const embed = (url: string) => {
  const drive = /^https:\/\/drive\.google\.com\/(?:file\/d\/|(?:open|uc)\?(?:[^#]*&)?id=)([\w-]{10,})/.exec(url);
  if (drive) return `https://drive.google.com/file/d/${drive[1]}/preview`;
  const doc = /^https:\/\/docs\.google\.com\/(document|spreadsheets|presentation)\/d\/([\w-]{10,})/.exec(url);
  return doc && `https://docs.google.com/${doc[1]}/d/${doc[2]}/preview`;
};
/** The notice on the college letterhead. Drawn in the visitor's browser when asked for; an approved one is a finished picture. */
function Letter({ n }: { n: Notice }) {
  const [pages, setPages] = useState<string[]>();
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<'' | 'busy' | 'failed'>('');
  const signed = Boolean(n.signed?.length);
  const run = async (then: (tools: typeof import('../lib/letter'), pages: string[]) => unknown) => {
    setState('busy');
    try {
      const tools = await import('../lib/letter');
      const ready = pages ?? await tools.letterOf(n);
      setPages(ready);
      await then(tools, ready);
      setState('');
    } catch { setState('failed'); }
  };
  return <li className="letter"><Icon name="form" size={24} /><span><b>{t('নোটিশ (কলেজের প্যাডে)')}</b><small>{signed ? t('PDF, স্বাক্ষরসহ') : 'PDF'}</small></span><div className="actions">
    <button className="btn" disabled={state === 'busy'} onClick={() => run((tools, p) => tools.savePdf(n, p))}><Icon name="save" size={18} /> {signed ? t('স্বাক্ষরসহ PDF নামান') : t('PDF নামান')}</button>
    <button className="btn plain" disabled={state === 'busy'} aria-expanded={open} onClick={() => (open ? setOpen(false) : run(() => setOpen(true)))}>{open ? t('বন্ধ করুন') : t('কলেজের প্যাডে দেখুন')}</button></div>
    <p className="muted" role="status">{state === 'busy' ? t('তৈরি হচ্ছে…') : state === 'failed' ? t('প্যাডটি তৈরি করা যায়নি। পাতাটি রিফ্রেশ করে আবার চেষ্টা করুন।') : ''}</p>
    {open && pages?.map((p, i) => <img key={i} src={p} alt={`${local(n, 'title')} (${num(i + 1)}/${num(pages.length)})`} />)}</li>;
}
/** A file kept with the site, fetched only when wanted. */
function KeptFile({ f }: { f: Attachment }) {
  const [src, setSrc] = useState('');
  const [state, setState] = useState<'' | 'busy' | 'failed'>('');
  const image = f.kind === 'image', name = f.name || t('সংযুক্ত ফাইল');
  useEffect(() => () => { if (src) URL.revokeObjectURL(src); }, [src]);
  const run = async (use: (blob: Blob) => void) => { setState('busy'); try { use(await openFile(f)); setState(''); } catch { setState('failed'); } };
  return <li><Icon name="form" size={24} /><span><b>{name}</b><small>{image ? t('ছবি') : 'PDF'} · {sizeText(f.size)}</small></span><div className="actions">
    <button className="btn" disabled={state === 'busy'} onClick={() => run((b) => saveBlob(b, `${fileName(name)}.${image ? 'jpg' : 'pdf'}`))}><Icon name="save" size={18} /> {t('নামান')}</button>
    {image && <button className="btn plain" disabled={state === 'busy'} aria-expanded={Boolean(src)} onClick={() => (src ? setSrc('') : run((b) => setSrc(URL.createObjectURL(b))))}>{src ? t('বন্ধ করুন') : t('ছবিটি দেখুন')}</button>}</div>
    <p className="muted" role="status">{state === 'busy' ? t('তৈরি হচ্ছে…') : state === 'failed' ? t('তথ্য আনা যায়নি। একটু পরে আবার চেষ্টা করুন।') : ''}</p>
    {src && <img src={src} alt={name} />}</li>;
}
function LinkedFile({ f }: { f: Attachment }) {
  const rich = useRich();
  const [open, setOpen] = useState(false);
  const inside = rich && embed(f.url), name = f.name || t('সংযুক্ত ফাইল');
  return <li><Icon name="form" size={24} /><span><b>{name}</b><small>{new URL(f.url).hostname.replace(/^www\./, '')}</small></span><div className="actions">
    {inside && <button className="btn gold" aria-expanded={open} onClick={() => setOpen(!open)}><Icon name="book" size={18} /> {open ? t('বন্ধ করুন') : t('এখানেই পড়ুন')}</button>}
    <a className={inside ? 'btn plain' : 'btn'} href={f.url} target="_blank" rel="noreferrer" aria-label={`${t('ফাইলটি খুলুন')}: ${name}`}>{t('ফাইলটি খুলুন')}</a></div>
    {open && inside && <iframe className="paper" src={inside} title={name} allow="fullscreen" />}</li>;
}
export function NoticeView() {
  const { state, data: n, views } = useArticle('notices');
  if (!n) return state;
  const title = local(n, 'title');
  const files = (n.files?.length ? n.files : n.url ? [{ name: '', url: n.url }] : []).filter((f) => f.ids?.length || (/^https?:/i.test(f.url) && URL.canParse(f.url)));
  return <PageFrame title={title} trail={[[t('নোটিশ'), '/notices']]}>
    <div className={n.poster ? 'reader' : ''}><article className="prose">
      <p className="muted">{fmtDate(n.date)} · {tr(n.category)} <Views n={views} /></p>
      {n.memo && <p className="muted">{t('স্মারক নং:')} {num(n.memo)}{Boolean(n.signed?.length) && <b className="approved-mark"><Icon name="award" size={18} /> {t('অধ্যক্ষ অনুমোদিত')}</b>}</p>}
      {n.urgent && <p className="urgent-note">{t('এটি একটি জরুরি নোটিশ')}</p>}
      {phase(n.date, n.until) === 'ended' && <p className="muted">{t('এই নোটিশের মেয়াদ শেষ হয়েছে।')}</p>}
      <Rich text={local(n, 'body')} />
      {(files.length > 0 || n.pad !== false) && <><h2 className="attached-title">{t('সংযুক্ত ফাইল')}</h2><ul className="attached">
        {n.pad !== false && <Letter key={`${n.id}${n.signed}`} n={n} />}
        {files.map((f, i) => (f.ids?.length ? <KeptFile key={f.ids[0]} f={f} /> : <LinkedFile key={i} f={f} />))}</ul></>}
    </article>{n.poster && <Poster image={n.poster} photoId={n.photoId} title={title} />}</div>
    <Share title={title} />
    <p><Link className="btn" to="/notices"><Icon name="back" size={18} />{' '}{t('সব দেখুন')}</Link></p>
  </PageFrame>;
}
const Tile = ({ id, open }: { id: string; open: () => void }) => { const src = useFullPhoto({ photoId: id, image: '' }); return <button onClick={open} aria-label={t('ছবিটি বড় করে দেখুন')}>{src ? <img src={src} alt="" /> : <span className="no-cover" />}</button>; };
export function NewsView() {
  const { state, data: n, views } = useArticle('news');
  const others = useList('news', { sort: ['date', 'desc'], limit: 8 }).data;
  const [open, setOpen] = useState<number | null>(null);
  if (!n) return state;
  const title = local(n, 'title');
  const more = others?.filter((x) => x.id !== n.id && isPublished(x)).sort((a, b) => Number(b.category === n.category) - Number(a.category === n.category)).slice(0, 3) ?? [];
  const ids = n.photoIds ?? [];
  return <PageFrame title={title} trail={[[t('সংবাদ'), '/news']]}>
    <article className="story">
      <p className="muted">{[n.category && tr(n.category), fmtDate(n.date), n.author].filter(Boolean).join(' · ')} <Views n={views} /></p>
      {n.image && <img className="lead" src={n.image} alt="" />}
      <Rich text={local(n, 'body')} />
      {ids.length > 0 && <div className="photos">{ids.map((id, i) => <Tile key={id} id={id} open={() => setOpen(i)} />)}</div>}
      {n.video && <VideoCard video={{ id: 'v', title: n.title, titleEn: n.titleEn, url: n.video, albumId: '', date: n.date, image: videoSource(n.video)?.cover || n.image }} />}
    </article>
    {open !== null && <Viewer photos={ids.map((id) => ({ id, photoId: id }))} start={open} close={() => setOpen(null)} />}
    <Share title={title} />
    {more.length > 0 && <><h2 className="sub">{t('আরও সংবাদ')}</h2><div className="cards three">{more.map((x) => <NewsCard key={x.id} n={x} />)}</div></>}
    <p className="after"><Link className="btn" to="/news"><Icon name="back" size={18} />{' '}{t('সব দেখুন')}</Link></p>
  </PageFrame>;
}
export function useUpcoming(limit: number) {
  const rows = useList('events', { sort: ['date', 'desc'], limit: 30 }).data;
  return (rows ?? []).filter((e) => daysUntil(e.date) >= 0).reverse().slice(0, limit);
}
export const Events = ({ rows }: { rows: CollegeEvent[] }) => <ul className="events">{rows.map((e) => { const d = daysUntil(e.date); return (
  <li key={e.id}><DateBadge iso={e.date} /><span><b>{local(e, 'title')}</b>{e.place && <small><Icon name="pin" size={15} /> {local(e, 'place')}</small>}<em>{d ? `${num(d)} ${t('দিন বাকি')}` : t('আজ')}</em></span></li>); })}</ul>;
/** The news page laid out like a front page: one lead story, events beside it, the rest in ruled columns. */
function Paper({ rows, events }: { rows: News[]; events: CollegeEvent[] }) {
  const lead = rows.find((n) => n.featured) ?? rows[0];
  const small = (n: News) => <small>{[n.category && tr(n.category), fmtDate(n.date)].filter(Boolean).join(' · ')}</small>;
  return <div className="front-page"><div className={events.length ? 'top' : 'top whole'}>
    <Link className="lead-story" to={`/news/${keyOf(lead)}`}>{lead.image && <img src={lead.image} alt="" />}<h2>{local(lead, 'title')}</h2><p>{plain(local(lead, 'body'))}</p>{small(lead)}</Link>
    {events.length > 0 && <aside><h3>{t('আসন্ন অনুষ্ঠান')}</h3><Events rows={events} /></aside>}</div>
    {rows.length > 1 && <div className="columns">{rows.filter((n) => n !== lead).map((n) => <Link key={n.id} to={`/news/${keyOf(n)}`}>{n.image && <img src={n.image} alt="" loading="lazy" />}<h3>{local(n, 'title')}</h3><p>{plain(local(n, 'body'))}</p>{small(n)}</Link>)}</div>}</div>;
}
export function NewsList() {
  const rich = useRich();
  const q = useList('news');
  const [category, setCategory] = useState('');
  const events = useUpcoming(12);
  const shown = q.data?.filter(isPublished);
  const kinds = [...new Set(shown?.map((n) => n.category ?? '').filter(Boolean))];
  return <PageFrame title={t('সংবাদ এবং ইভেন্ট')}>
    {events.length > 0 && !(rich && shown?.length) && <><h2 className="sub">{t('আসন্ন অনুষ্ঠান')}</h2><Events rows={events} /><h2 className="sub">{t('সংবাদ')}</h2></>}
    {kinds.length > 1 && <Chips list={[['', t('সকল')], ...kinds.map((k): [string, string] => [k, tr(k)])]} now={category} pick={setCategory} />}
    <Each q={{ ...q, data: shown?.filter((n) => !category || n.category === category) }} empty={t('এখনো কোনো সংবাদ নেই।')}>{(rows) => rich ? <Paper rows={[...rows].sort(byDate)} events={events.slice(0, 4)} /> : <div className="cards three">{[...rows].sort(byDate).map((n) => <NewsCard key={n.id} n={n} />)}</div>}</Each>
  </PageFrame>;
}

/** The principal on top, then everyone under a choice of departments. */
function Faculty({ rows, searching }: { rows: Teacher[]; searching: boolean }) {
  const [pick, setPick] = useState('');
  const head = searching ? undefined : rows.find((p) => !p.department && p.designation.includes('অধ্যক্ষ'));
  const rest = rows.filter((p) => p !== head);
  const groups = [...new Set(rest.map((p) => p.department).filter(Boolean))];
  const now = groups.includes(pick) ? pick : '';
  return <>
    {head && <section className="chief"><Link to={`/teacher/${head.id}`} tabIndex={-1} aria-hidden="true"><Avatar src={head.photo} name="" /></Link><div><p>{local(head, 'designation')}</p><h2>{local(head, 'name')}</h2>{head.education && <p className="muted">{local({ ...head, education: head.education }, 'education')}</p>}<Link className="btn" to={`/teacher/${head.id}`}>{t('পরিচিতি দেখুন')} <Icon name="arrow" size={18} /></Link></div></section>}
    {groups.length > 1 && <Chips list={[['', t('সকল')], ...groups.map((d): [string, string] => [d, local(rest.find((p) => p.department === d)!, 'department')])]} now={now} pick={setPick} />}
    <div className="cards four faculty" key={now}>{rest.filter((p) => !now || p.department === now).map((p) => <Person key={p.id} t={p} />)}</div></>;
}
export function People() {
  const rich = useRich();
  const kind = useParams().kind ?? '';
  const [search, setSearch] = useState('');
  const title = { teacher: t('শিক্ষকমন্ডলী'), staff: t('আমাদের কর্মীরা'), retired: t('অবসরপ্রাপ্ত শিক্ষকমন্ডলী') }[kind];
  const q = useList('teachers');
  if (!title) return <NotFound />;
  const wanted = search.trim().toLowerCase();
  const all = q.data?.filter((p) => p.kind === kind);
  return <PageFrame title={title}>
    {(all?.length ?? 0) > 4 && <div className="finder"><Find label={t('নাম বা বিভাগ দিয়ে খুঁজুন')} value={search} change={setSearch} /></div>}
    <Each q={{ ...q, data: all?.filter((p) => [p.name, p.nameEn, p.designation, p.department, p.departmentEn, tr(p.department)].join(' ').toLowerCase().includes(wanted)) }} empty={wanted ? t('কাউকে পাওয়া যায়নি।') : t('এখনো তথ্য যোগ করা হয়নি।')}>{(rows) => {
      const sorted = [...rows].sort(byOrder);
      if (rich) return <Faculty key={kind} rows={sorted} searching={Boolean(wanted)} />;
      // Departments appear in the order of their first person, so the principal stays on top.
      return <div className="depts">{[...new Set(sorted.map((p) => p.department))].map((d) => { const group = sorted.filter((p) => p.department === d); return <section key={d} style={{ '--n': Math.min(4, group.length) } as React.CSSProperties}>
        <h2>{d ? local(group[0], 'department') : kind === 'staff' ? t('অফিস') : t('প্রশাসন')}</h2><div>{group.map((p) => <article key={p.id} className="person"><Link to={`/teacher/${p.id}`}><Avatar src={p.photo} name={local(p, 'name')} /><h3>{local(p, 'name')}</h3></Link><p>{local(p, 'designation')}</p></article>)}</div></section>; })}</div>;
    }}</Each></PageFrame>;
}
export function PersonView() {
  const { data: p, error } = useDoc('teachers', useParams().id!);
  const classes = useList('routines', p ? { where: ['teacher', p.name] } : null).data;
  if (p === undefined && !error) return <Loading />;
  if (!p) return <NotFound />;
  const facts: [string, ReactNode][] = [[t('শিক্ষাগত যোগ্যতা'), p.education && local({ ...p, education: p.education }, 'education')], [t('যোগদান'), p.joined && fmtDate(p.joined)],
    [t('ফোন'), p.phone && <a href={`tel:${p.phone}`}>{p.phone}</a>], [t('ইমেইল'), p.email && <a href={`mailto:${p.email}`}>{p.email}</a>]];
  return <PageFrame title={local(p, 'name')} trail={[[{ teacher: t('শিক্ষকমন্ডলী'), staff: t('আমাদের কর্মীরা'), retired: t('অবসরপ্রাপ্ত শিক্ষকমন্ডলী') }[p.kind], `/people/${p.kind}`]]}><div className="profile"><Avatar src={p.photo} name={local(p, 'name')} /><div>
    <p className="role">{[local(p, 'designation'), p.department && local(p, 'department')].filter(Boolean).join(', ')}</p>
    <dl>{facts.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    {p.bio && <Rich text={local({ ...p, bio: p.bio }, 'bio')} />}
    {classes && classes.length > 0 && <><h2>{t('ক্লাস রুটিন')}</h2><div className="scroll"><table><thead><tr><th>{t('দিন')}</th><th>{t('সময়')}</th><th>{t('কোর্স')}</th><th>{t('বিষয়')}</th><th>{t('কক্ষ')}</th></tr></thead><tbody>{[...classes].sort((a, b) => DAYS.indexOf(a.day) - DAYS.indexOf(b.day) || a.time.localeCompare(b.time)).map((r) => <tr key={r.id}><td>{tr(r.day)}</td><td>{num(r.time)}</td><td>{tr(r.program)}</td><td>{tr(r.subject)}</td><td>{tr(r.room) || '-'}</td></tr>)}</tbody></table></div></>}
  </div></div><p className="after"><Link className="btn plain" to={`/people/${p.kind}`}><Icon name="back" size={18} />{' '}{t('সবাইকে দেখুন')}</Link></p></PageFrame>;
}
/** Courses as wide coloured panels. On their own page they lead on to the notices of the course. */
export const Panels = ({ rows, own }: { rows: Course[]; own?: boolean }) => <div className="panels">{rows.map((c) => <Link key={c.id} to={own ? `/notices?category=${encodeURIComponent(c.name)}` : '/courses'}><h3>{local(c, 'name')}</h3><p>{local(c, 'description')}</p>{c.seats > 0 && <p className="seats">{t('আসন')} <b>{num(c.seats)}</b></p>}<span>{own ? t('নোটিশ দেখুন') : t('বিস্তারিত')} <Icon name="arrow" /></span></Link>)}</div>;
export function Courses() {
  const river = useDesign() === 'river', q = useList('courses');
  return <PageFrame title={t('কোর্সসমূহ')}><Each q={q} empty={t('এখনো তথ্য যোগ করা হয়নি।')}>{(rows) => river ? <Panels rows={[...rows].sort(byOrder)} own /> : (
    <div className="stack">{[...rows].sort(byOrder).map((c) => <section className="box" key={c.id}><h2>{local(c, 'name')}</h2><p>{local(c, 'description')}</p>{c.seats > 0 && <p><b>{t('আসন সংখ্যা:')}</b> {num(c.seats)}</p>}<Link to={`/notices?category=${encodeURIComponent(c.name)}`}>{local(c, 'name')}{' '}{t('নোটিশ দেখুন')}</Link></section>)}</div>
  )}</Each></PageFrame>;
}

export const DAYS = ['শনিবার', 'রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার'];
/** The clock as the routine needs it, looked at twice a minute. */
function useClock() {
  const read = () => { const d = new Date(); return `${WEEKDAYS[d.getDay()]} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
  const [now, setNow] = useState(read);
  useEffect(() => { const id = setInterval(() => setNow(read()), 30_000); return () => clearInterval(id); }, []);
  const [day, time] = now.split(' ');
  return { day, time };
}
const minutes = (time: string) => { const [h, m] = time.split(':').map(Number); return h * 60 + (m || 0); };
/** Only starting times are known: a class lasts until the next one starts, an hour at most. */
function runningTime(rows: Routine[], day: string, time: string) {
  const starts = [...new Set(rows.filter((r) => r.day === day).map((r) => r.time))].sort();
  const at = starts.filter((x) => x <= time).length - 1;
  if (at < 0) return '';
  const end = Math.min(minutes(starts[at + 1] ?? '24:00'), minutes(starts[at]) + 60);
  return minutes(time) < end ? starts[at] : '';
}
/** One course at a time: a week grid on wide screens, one day at a time on phones. */
function Week({ rows }: { rows: Routine[] }) {
  const clock = useClock();
  const programs = [...new Set(rows.map((r) => r.program))];
  const [pick, setPick] = useState(programs[0]);
  const [day, setDay] = useState(DAYS.includes(clock.day) ? clock.day : DAYS[0]);
  const mine = rows.filter((r) => r.program === (programs.includes(pick) ? pick : programs[0]));
  const times = [...new Set(mine.map((r) => r.time))].sort();
  const running = runningTime(mine, clock.day, clock.time);
  const live = (r: Routine) => r.day === clock.day && r.time === running;
  const today = mine.filter((r) => r.day === day).sort((a, b) => a.time.localeCompare(b.time));
  const lesson = (r: Routine) => <div key={r.id} className={live(r) ? 'lesson live' : 'lesson'}>{live(r) && <em>{t('এখন চলছে')}</em>}<b>{tr(r.subject)}</b>{r.teacher && <span>{tr(r.teacher)}</span>}{r.room && <small>{t('কক্ষ')} {tr(r.room)}</small>}</div>;
  return <>
    {programs.length > 1 && <Chips list={programs.map((p) => [p, tr(p)])} now={mine[0].program} pick={setPick} />}
    <div className="scroll week" tabIndex={0} role="region" aria-label={t('ক্লাস রুটিন')}><table><thead><tr><th>{t('সময়')}</th>{DAYS.map((d) => <th key={d} className={d === clock.day ? 'now' : ''}>{tr(d)}</th>)}</tr></thead>
      <tbody>{times.map((x) => <tr key={x}><th scope="row">{num(x)}</th>{DAYS.map((d) => <td key={d} className={d === clock.day ? 'now' : ''}>{mine.filter((r) => r.day === d && r.time === x).map(lesson)}</td>)}</tr>)}</tbody></table></div>
    <div className="day"><div className="day-picks">{DAYS.map((d) => <button key={d} aria-pressed={d === day} onClick={() => setDay(d)}>{tr(d)}{d === clock.day && <small>{t('আজ')}</small>}</button>)}</div>
      {today.length ? <ol key={day}>{today.map((r) => <li key={r.id}><time>{num(r.time)}</time>{lesson(r)}</li>)}</ol> : <p className="state">{t('এই দিনে ক্লাস নেই।')}</p>}</div></>;
}
export function Routines() {
  const rich = useRich();
  const q = useList('routines');
  return (
    <PageFrame title={t('ক্লাস রুটিন')}><Each q={q} empty={t('রুটিন এখনো প্রকাশ করা হয়নি।')}>{(rows) => rich ? <Week rows={rows} /> : (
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
/** ৪টি ছবি, but 4 photos. */
const many = (n: number, key: 'টি ছবি' | 'টি ভিডিও') => num(n) + `${t(key)}`.replace(/^(?=\w)/, ' ');
const AlbumCard = ({ to, cover, title, note, play }: { to: string; cover: ReactNode; title: string; note: string; play?: boolean }) =>
  <Link className="album" to={to}><span className="shot">{cover}{play && <i><Icon name="play" size={24} /></i>}</span><b>{title}</b><small>{note}</small></Link>;
const picture = (src?: string) => (src ? <img src={src} alt="" loading="lazy" /> : <span className="no-cover" />);
export const PhotoAlbum = ({ a }: { a: Album }) => <AlbumCard to={`/gallery/${a.id}`} cover={picture(a.cover)} title={local(a, 'title')} note={`${many(a.count, 'টি ছবি')} · ${fmtDate(a.date)}`} />;
export function Gallery() {
  const albums = useList('albums'), loose = useList('gallery', { sort: ['date', 'desc'] });
  const rows = albums.data && loose.data && [...albums.data.filter((a) => a.count > 0).sort(byDate).map((a) => <PhotoAlbum key={a.id} a={a} />),
    ...(loose.data.length ? [<AlbumCard key="other" to="/gallery/other" cover={picture(loose.data[0].image)} title={t('অন্যান্য ছবি')} note={`${many(loose.data.length, 'টি ছবি')}`} />] : [])];
  return <PageFrame title={t('ফটো গ্যালারী')}><Each q={{ data: rows, error: albums.error || loose.error, reload: () => { albums.reload(); loose.reload(); } }} empty={t('এখনো কোনো ছবি যোগ করা হয়নি।')}>{(cards) => <div className="albums">{cards}</div>}</Each></PageFrame>;
}
export function AlbumView() {
  const id = useParams().id!;
  const other = id === 'other';
  const album = useDoc('albums', other ? '' : id);
  const q = useList('gallery', other ? { sort: ['date', 'desc'] } : { where: ['albumId', id] });
  const [open, setOpen] = useState<{ at: number; play?: boolean } | null>(null);
  if (!other && album.data === undefined && !album.error) return <Loading />;
  if (!other && !album.data) return <NotFound />;
  const a = album.data;
  const rows = q.data && (other ? q.data : [...q.data].sort((x, y) => (x.order ?? 0) - (y.order ?? 0)));
  return <PageFrame title={a ? local(a, 'title') : t('অন্যান্য ছবি')} trail={[[t('ফটো গ্যালারী'), '/gallery']]}>
    <Each q={{ ...q, data: rows }} empty={t('এখনো কোনো ছবি যোগ করা হয়নি।')}>{(photos) => <>
      <div className="album-head"><p className="muted">{many(photos.length, 'টি ছবি')}{a && ` · ${fmtDate(a.date)}`}</p>{photos.length > 1 && <button className="btn" onClick={() => setOpen({ at: 0, play: true })}><Icon name="play" size={18} /> {t('স্লাইড শো')}</button>}
        {a?.link && /^https:/.test(a.link) && <a className="btn plain" href={a.link} target="_blank" rel="noreferrer">{t('Google Photos-এ পুরো অ্যালবাম')}</a>}</div>
      <div className="photos mix">{photos.map((p, i) => <button key={p.id} onClick={() => setOpen({ at: i })}><img src={p.image} alt={local(p, 'title') || `${t('ছবি')} ${num(i + 1)}`} loading="lazy" /></button>)}</div>
      {open && <Viewer photos={photos} start={open.at} playing={open.play} close={() => setOpen(null)} />}</>}</Each>
    <p className="after"><Link className="btn plain" to="/gallery"><Icon name="back" size={18} />{' '}{t('সব অ্যালবাম')}</Link></p>
  </PageFrame>;
}
export function Videos() {
  const id = useParams().id;
  const q = useList('videos'), albums = useList('videoAlbums');
  const all = q.data && [...q.data].sort(byDate);
  if (id) {
    const a = albums.data?.find((x) => x.id === id);
    if (!albums.data && !albums.error) return <Loading />;
    if (!a) return <NotFound />;
    return <PageFrame title={local(a, 'title')} trail={[[t('ভিডিও গ্যালারি'), '/videos']]}><Each q={{ ...q, data: all?.filter((v) => v.albumId === id) }} empty={t('এখনো কোনো ভিডিও যোগ করা হয়নি।')}>{(rows) => <div className="vids">{rows.map((v) => <VideoCard key={v.id} video={v} />)}</div>}</Each>
      <p className="after"><Link className="btn plain" to="/videos"><Icon name="back" size={18} />{' '}{t('সব ভিডিও')}</Link></p></PageFrame>;
  }
  const folders = (albums.data ?? []).map((a) => ({ a, rows: all?.filter((v) => v.albumId === a.id) ?? [] })).filter((x) => x.rows.length).sort((x, y) => byDate(x.a, y.a));
  return <PageFrame title={t('ভিডিও গ্যালারি')}>
    {folders.length > 0 && <><h2 className="sub">{t('ভিডিও অ্যালবাম')}</h2><div className="albums">{folders.map(({ a, rows }) => <AlbumCard key={a.id} play to={`/videos/${a.id}`} cover={<Cover video={rows[0]} />} title={local(a, 'title')} note={`${many(rows.length, 'টি ভিডিও')}`} />)}</div><h2 className="sub">{t('সব ভিডিও')}</h2></>}
    <Each q={{ ...q, data: all }} empty={t('এখনো কোনো ভিডিও যোগ করা হয়নি।')}>{(rows) => <div className="vids">{rows.map((v) => <VideoCard key={v.id} video={v} />)}</div>}</Each></PageFrame>;
}
export function PageView() {
  const { data, error } = useItem('pages', useParams().id!);
  if (data === undefined && !error) return <Loading />;
  if (!data) return <NotFound />;
  return <PageFrame title={local(data, 'title')}><article className="prose"><Rich text={local(data, 'body')} /></article></PageFrame>;
}
export function Principal() {
  const s = useSettings();
  return <PageFrame title={t('অধ্যক্ষের বাণী')}><article className="prose">{s.principalPhoto && <img className="side" src={s.principalPhoto} alt={local(s, 'principalName')} />}<p>{local(s, 'principalMessage')}</p><p><b>{local(s, 'principalName')}</b>{'\n'}{t('অধ্যক্ষ,')}{' '}{local(s, 'name')}</p></article></PageFrame>;
}
export const Contact = () => <PageFrame title={t('যোগাযোগ')}><div className="box"><ContactLines /></div></PageFrame>;
/** Leads on when the address is known to have moved; otherwise says so and counts it for the admins. */
export function NotFound() {
  const { pathname } = useLocation(), go = useNavigate();
  const [sure, setSure] = useState(false);
  useEffect(() => {
    let here = true;
    setSure(false);
    const key = addressKey(pathname);
    (key ? store.get('redirects', key) : Promise.resolve(null)).catch(() => null).then((moved) => {
      if (!here) return;
      if (moved && addressKey(moved.to) !== key) { if (/^\/(?!\/)/.test(moved.to)) go(moved.to, { replace: true }); else if (/^https:\/\//.test(moved.to)) window.location.replace(moved.to); return; }
      setSure(true);
      if (key) noteMissing(key, pathname);
    });
    return () => { here = false; };
  }, [pathname]);
  if (!sure) return <Loading />;
  return <PageFrame title={t('পাতাটি পাওয়া যায়নি')}><p>{t('ঠিকানাটি ভুল হতে পারে, অথবা পাতাটি সরানো হয়েছে।')}</p><p><Link className="btn" to="/">{t('হোমে ফিরে যান')}</Link></p></PageFrame>;
}
