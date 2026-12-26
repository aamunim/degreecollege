import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { local, t, tr } from '../lib/i18n';
import { useHome } from '../lib/home';
import type { Course, HomePart, Notice, Video } from '../lib/types';
import { num, byOrder, useList, useSettings, keyOf } from '../lib/util';
import { Avatar, DateBadge, Each, Hold, Icon, Views } from '../ui';
import { Cover, VideoPlayer } from '../viewer';
import { type Moment, useHomeData } from './homeData';
import { Apply, Directory, Hero, Ticker, Title } from './Home';
import { heading, OwnPart, Services } from './HomeParts';
import { Events, NewsCard, NoticeRow, Person } from './Public';

/** Notices of one course at a time, without leaving the page. */
export function Board({ rows, count }: { rows: Notice[]; count: number }) {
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
export function quote(text: string) {
  const parts = text.split(/(?<=[।.!?])\s+/).map((x) => x.trim()).filter(Boolean);
  const line = parts.find((x) => x.length >= 40) ?? parts[0] ?? '';
  return line.length > 190 ? `${line.slice(0, 180).replace(/\s\S*$/, '')}…` : line;
}

// Which tiles are bigger, by how many there are, so that the wall always closes without gaps.
const SHAPES: Record<number, string[]> = { 1: ['full'], 2: ['big', 'big'], 3: ['big', 'wide', 'wide'], 4: ['big', 'wide'], 5: ['big'], 6: ['big', 'tall', 'wide', 'wide'], 7: ['big', 'tall', '', '', 'wide'] };
export function Moments({ items }: { items: Moment[] }) {
  const [playing, setPlaying] = useState<Video | null>(null);
  return <><div className="wall">{items.map((m, k) => {
    const look = <>{m.video ? <><Cover video={m.video} /><i><Icon name="play" size={k ? 22 : 32} /></i></> : <img src={m.image} alt="" loading="lazy" />}<span>{m.title}{m.note && <small>{m.note}</small>}</span></>;
    const shape = SHAPES[items.length][k] ?? '';
    return m.video ? <button key={m.id} className={shape} onClick={() => setPlaying(m.video!)}>{look}</button> : <Link key={m.id} className={shape} to={m.to!}>{look}</Link>;
  })}</div>{playing && <VideoPlayer video={playing} close={() => setPlaying(null)} />}</>;
}
export function HomeArch() {
  const s = useSettings();
  const home = useHome('arch');
  const { part, latest, all, courses, teachers, news, events, waiting, lead, wall } = useHomeData(home.parts);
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
        <Each q={{ ...news, data: news.data?.slice(0, p.count || 3) }} empty={t('এখনো কোনো সংবাদ নেই।')} hold={<Hold like="news" n={p.count || 3} />}>{(rows) => <div className="news-grid">{rows.map((n) => <NewsCard key={n.id} n={n} />)}</div>}</Each>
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
