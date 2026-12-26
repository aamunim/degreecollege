import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { local, t, tr } from '../lib/i18n';
import { useHome } from '../lib/home';
import type { Filter } from '../lib/store';
import type { Album, Course, HomePart, Notice, Photo, Video } from '../lib/types';
import { num, byDate, byOrder, isCurrent, isPublished, useList, useSettings, keyOf } from '../lib/util';
import { Avatar, DateBadge, Each, Hold, Icon, Views } from '../ui';
import { Cover, VideoPlayer } from '../viewer';
import { Apply, Directory, Hero, Ticker, Title } from './Home';
import { heading, OwnPart, Services } from './HomeParts';
import { Events, NewsCard, NoticeRow, Person, useUpcoming } from './Public';

/** Notices of one course at a time, without leaving the page. */
function Board({ rows, count }: { rows: Notice[]; count: number }) {
  const [pick, setPick] = useState('');
  const names = [...(useList('courses').data ?? [])].sort(byOrder).map((c) => c.name).filter((c) => rows.some((n) => n.category === c));
  const [first, ...rest] = pick ? rows.filter((n) => n.category === pick) : rows;
  return <>
    {names.length > 1 && <div className="tabs-line" onFocus={(e) => e.target.scrollIntoView({ block: 'nearest', inline: 'nearest' })}>{['', ...names].map((c) => <button key={c} aria-pressed={c === pick} onClick={() => setPick(c)}>{c ? tr(c) : t('সকল')}</button>)}</div>}
    <div className="board" key={pick}>
      <Link className="lead-notice" to={`/notices/${keyOf(first)}`}><DateBadge iso={first.date} /><span><b>{first.pinned ? t('গুরুত্বপূর্ণ') : t('সর্বশেষ')}</b><strong>{local(first, 'title')}</strong><small>{tr(first.category)}</small></span><Views n={first.views} /></Link>
      <ul className="notices">{rest.slice(0, count - 1).map((n) => <NoticeRow key={n.id} n={n} />)}</ul>
    </div>
  </>;
}

/** Course doors that swing open. Wide screens show the details inside, phones below the row. */
function Doors({ rows }: { rows: Course[] }) {
  const [open, setOpen] = useState('');
  const inside = (c: Course) => <><p>{local(c, 'description')}</p>{c.seats > 0 && <p className="seats">{t('আসন')} <b>{num(c.seats)}</b></p>}<Link to="/courses">{t('বিস্তারিত')} <Icon name="arrow" size={17} /></Link></>;
  const chosen = rows.find((c) => c.id === open);
  return <>
    <div className="gates">{rows.map((c) => <div key={c.id} className={`gate ${open === c.id ? 'open' : ''}`}>
      <button aria-expanded={open === c.id} onClick={() => setOpen(open === c.id ? '' : c.id)}><span className="fan" /><strong>{local(c, 'name')}</strong><span className="leaves"><i /><i /></span></button>
      <div className="inside">{inside(c)}</div></div>)}</div>
    <div className="gate-info" aria-live="polite">{chosen && <div key={chosen.id}><h3>{local(chosen, 'name')}</h3>{inside(chosen)}</div>}</div>
  </>;
}

/** One telling sentence of the message; greetings are too short to stand alone. */
function quote(text: string) {
  const parts = text.split(/(?<=[।.!?])\s+/).map((x) => x.trim()).filter(Boolean);
  const line = parts.find((x) => x.length >= 40) ?? parts[0] ?? '';
  return line.length > 190 ? `${line.slice(0, 180).replace(/\s\S*$/, '')}…` : line;
}

type Moment = { id: string; title: string; image?: string; to?: string; video?: Video; note?: string };
// Which tiles are bigger, by how many there are, so that the wall always closes without gaps.
const SHAPES: Record<number, string[]> = { 1: ['full'], 2: ['big', 'big'], 3: ['big', 'wide', 'wide'], 4: ['big', 'wide'], 5: ['big'], 6: ['big', 'tall', 'wide', 'wide'], 7: ['big', 'tall', '', '', 'wide'] };
function Moments({ items }: { items: Moment[] }) {
  const [playing, setPlaying] = useState<Video | null>(null);
  return <><div className="wall">{items.map((m, k) => {
    const look = <>{m.video ? <><Cover video={m.video} /><i><Icon name="play" size={k ? 22 : 32} /></i></> : <img src={m.image} alt="" loading="lazy" />}<span>{m.title}{m.note && <small>{m.note}</small>}</span></>;
    const shape = SHAPES[items.length][k] ?? '';
    return m.video ? <button key={m.id} className={shape} onClick={() => setPlaying(m.video!)}>{look}</button> : <Link key={m.id} className={shape} to={m.to!}>{look}</Link>;
  })}</div>{playing && <VideoPlayer video={playing} close={() => setPlaying(null)} />}</>;
}
function moments(videos: Video[], albums: Album[], loose: Photo[]): Moment[] {
  const v = videos.slice(0, 3).map((x): Moment => ({ id: x.id, title: local(x, 'title'), video: x }));
  const a = albums.map((x): Moment => ({ id: x.id, title: local(x, 'title'), image: x.cover, to: `/gallery/${x.id}`, note: `${num(x.count)}${t('টি ছবি').replace(/^(?=\w)/, ' ')}` }));
  const p = loose.map((x): Moment => ({ id: x.id, title: local(x, 'title'), image: x.image, to: `/gallery/${x.albumId || 'other'}` }));
  const mixed = [0, 1, 2, 3].flatMap((k) => [v[k], a[k]]).filter(Boolean);
  return [...mixed, ...p.filter((x) => !a.some((y) => y.image === x.image))].slice(0, 7);
}

export function HomeArch() {
  const s = useSettings();
  const home = useHome('arch');
  const part = (id: string) => home.parts.find((p) => p.id === id);
  // Nothing is fetched for parts that are switched off.
  const need = (id: string, filter: Filter) => (part(id) ? filter : null);
  const latest = useList('notices', { sort: ['date', 'desc'], limit: 30 });
  const pinned = useList('notices', { where: ['pinned', true] });
  const all = latest.data && [...(pinned.data ?? []), ...latest.data.filter((n) => !n.pinned)].filter(isCurrent).sort((a, b) => Number(b.pinned) - Number(a.pinned) || byDate(a, b));
  const courses = useList('courses', need('courses', {}));
  const teachers = useList('teachers', need('teachers', { sort: ['order', 'asc'], limit: Math.max(12, (part('teachers')?.count ?? 0) * 2) }));
  // A few extra, because items waiting for their day come back too.
  const news = useList('news', need('news', { sort: ['date', 'desc'], limit: 6 + (part('news')?.count || 3) }));
  const top = useList('news', need('news', { where: ['featured', true] })).data?.filter(isPublished)[0];
  const events = useUpcoming(3);
  const albumList = useList('albums', need('gallery', { sort: ['date', 'desc'], limit: 8 })), looseList = useList('gallery', need('gallery', { sort: ['date', 'desc'], limit: 7 })), videoList = useList('videos', need('gallery', { sort: ['date', 'desc'], limit: 4 }));
  const waiting = [albumList, looseList, videoList].some((q) => !q.data && !q.error);
  const albums = (albumList.data ?? []).filter((a) => a.count > 0).slice(0, 4);
  const loose = looseList.data ?? [];
  const fill = useList('gallery', albums.length ? need('gallery', { where: ['albumId', albums[0].id] }) : null).data ?? [];
  const videos = videoList.data ?? [];
  const lead = useList('videos', need('gallery', { where: ['featured', true] })).data?.[0] ?? videos[0];
  const wall = moments(lead ? [lead, ...videos.filter((v) => v.id !== lead.id)] : [], albums, [...fill, ...loose]);
  const views: Record<string, (p: HomePart, first: boolean) => ReactNode> = {
    buttons: (_, first) => <Services rows={home.buttons} up={first} />,
    notices: (p) => (
      <div className={`wrap front ${events.length ? '' : 'alone'}`}>
        <section>
          <Title to="/notices" more={t('সকল নোটিশ')}>{heading(p, t('নোটিশ বোর্ড'))}</Title>
          <Each q={{ ...latest, data: all }} empty={t('এখনো কোনো নোটিশ নেই।')} hold={<Hold like="board" n={p.count || 6} />}>{(rows) => <Board rows={rows} count={p.count || 6} />}</Each>
        </section>
        {events.length > 0 && <aside><Title to="/news">{t('আসন্ন অনুষ্ঠান')}</Title><Events rows={events} /></aside>}
      </div>
    ),
    principal: (p) => (
      <section className="head-band"><div className="wrap">
        <Avatar src={s.principalPhoto} name={local(s, 'principalName')} />
        <div><h2>{heading(p, t('অধ্যক্ষের বাণী'))}</h2><blockquote>{quote(local(s, 'principalMessage'))}</blockquote>
          <p><b>{local(s, 'principalName')}</b>{t('অধ্যক্ষ')}</p><Link className="btn plain" to="/principal">{t('পুরো বাণী পড়ুন')}{' '}<Icon name="arrow" size={17} /></Link></div>
      </div></section>
    ),
    courses: (p) => (
      <section className="doors"><div className="wrap">
        <h2>{heading(p, t('কোন কোর্সে পড়তে চান?'))}</h2><p className="tip">{t('দরজা খুলে কোর্সের তথ্য দেখুন')}</p>
        <Each q={courses} empty={t('কোর্সের তথ্য শীঘ্রই যোগ করা হবে।')} hold={<Hold like="gates" n={3} />}>{(rows) => <Doors rows={[...rows].sort(byOrder)} />}</Each>
      </div></section>
    ),
    apply: (p) => <Apply part={p} />,
    teachers: (p) => (
      <section className="section"><div className="wrap">
        <Title to="/people/teacher" more={t('সকল শিক্ষক')}>{heading(p, t('আমাদের শিক্ষকমন্ডলী'))}</Title>
        <Each q={{ ...teachers, data: teachers.data?.filter((t) => t.kind === 'teacher') }} empty={t('শিক্ষকদের তথ্য শীঘ্রই যোগ করা হবে।')} hold={<Hold like="people" n={p.count || 4} />}>{(rows) => <div className="cards four">{rows.slice(0, p.count || 4).map((t) => <Person key={t.id} t={t} />)}</div>}</Each>
      </div></section>
    ),
    news: (p) => (
      <section className="section pale"><div className="wrap">
        <Title to="/news" more={t('সব সংবাদ')}>{heading(p, t('সংবাদ ও আয়োজন'))}</Title>
        <Each q={{ ...news, data: news.data && [...(top ? [top] : []), ...news.data.filter((n) => isPublished(n) && n.id !== top?.id)].slice(0, p.count || 3) }} empty={t('এখনো কোনো সংবাদ নেই।')} hold={<Hold like="news" n={p.count || 3} />}>{(rows) => <div className="news-grid">{rows.map((n) => <NewsCard key={n.id} n={n} />)}</div>}</Each>
        {!part('notices') && events.length > 0 && <><h3 className="sub">{t('আসন্ন অনুষ্ঠান')}</h3><Events rows={events} /></>}
      </div></section>
    ),
    gallery: (p) => (waiting || wall.length > 0) && <section className="section moments"><div className="wrap">
        <div className="title"><h2>{heading(p, t('কলেজের মুহূর্ত'))}</h2><span><Link to="/gallery">{t('সব ছবি')} <Icon name="arrow" size={17} /></Link>{lead && <Link to="/videos">{t('সব ভিডিও')} <Icon name="arrow" size={17} /></Link>}</span></div>
        {waiting ? <Hold like="wall" n={4} /> : <Moments items={wall} />}
      </div></section>,
    corner: (p) => <Directory part={p} />,
  };
  return (
    <>
      {home.ticker && <Ticker rows={all?.slice(0, 6)} />}
      <Hero />
      {home.parts.map((p, k) => <div key={p.id} data-part={p.id}>{p.own ? <OwnPart part={p} /> : views[p.id](p, k === 0)}</div>)}
    </>
  );
}
