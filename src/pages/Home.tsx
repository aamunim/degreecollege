import { useEffect, useState, useSyncExternalStore } from 'react';
import { Link } from 'react-router-dom';
import { local, t, tr } from '../lib/i18n';
import { CAMPUS } from '../lib/samples';
import type { Album, Course, Notice, Photo, Slide, Video } from '../lib/types';
import { num, byDate, byOrder, isCurrent, isPublished, slideOn, useFullPhoto, useList, useSettings } from '../lib/util';
import { Avatar, DateBadge, Each, Icon, Views, type IconName } from '../ui';
import { Cover, VideoPlayer } from '../viewer';
import { Events, NewsCard, NoticeRow, Person, useUpcoming } from './Public';

const OFFICIAL: [string, string][] = [
  ['বাংলাদেশ জাতীয় তথ্য বাতায়ন', 'https://bangladesh.gov.bd'], ['শিক্ষা মন্ত্রণালয়', 'https://moedu.gov.bd'],
  ['মাধ্যমিক ও উচ্চ শিক্ষা বিভাগ', 'https://shed.gov.bd'], ['মাধ্যমিক ও উচ্চ শিক্ষা অধিদপ্তর', 'https://dshe.gov.bd'],
  ['ব্যানবেইস', 'https://banbeis.gov.bd'], ['জাতীয় বিশ্ববিদ্যালয়', 'https://www.nu.ac.bd'],
  ['শিক্ষা বোর্ডসমূহ', 'http://www.educationboard.gov.bd'], ['বাংলাদেশ কারিগরি শিক্ষা বোর্ড', 'https://bteb.gov.bd'],
  ['বাংলাদেশ উন্মুক্ত বিশ্ববিদ্যালয়', 'https://www.bou.ac.bd'], ['শিক্ষক বাতায়ন', 'https://www.teachers.gov.bd'], ['মুক্তপাঠ', 'https://muktopaath.gov.bd'],
];
const CORNER: { title: string; icon: IconName; links: [string, string][] }[] = [
  { title: 'ভর্তির তথ্য', icon: 'form', links: [['কলেজে ভর্তির আবেদন', '/admission'], ['একাদশে ভর্তির বোর্ড আবেদন', 'https://xiclassadmission.gov.bd'], ['জাতীয় বিশ্ববিদ্যালয়ে ভর্তি', 'https://www.nu.ac.bd']] },
  { title: 'ক্লাস রুটিন', icon: 'calendar', links: [['সব কোর্সের ক্লাস রুটিন', '/routine']] },
  { title: 'সিলেবাস', icon: 'book', links: [['সিলেবাস ডাউনলোড', '/files/syllabus'], ['কোর্সসমূহ', '/courses']] },
  { title: 'পরীক্ষার রুটিন', icon: 'exam', links: [['পরীক্ষার সময়সূচী', '/files/exam'], ['পরীক্ষার নোটিশ', '/notices']] },
  { title: 'পরীক্ষার ফলাফল', icon: 'award', links: [['অভ্যন্তরীণ ফলাফল (লগইন)', '/student'], ['প্রকাশিত ফলাফল', '/files/result'], ['বোর্ড পরীক্ষার ফলাফল', 'http://www.educationboardresults.gov.bd']] },
  { title: 'ফর্ম ও ফাইল', icon: 'folder', links: [['সব ফর্ম ও ফাইল', '/files/form']] },
];
const Go = ({ to, children }: { to: string; children: string }) =>
  to.startsWith('/') ? <Link to={to}>{tr(children)}</Link> : <a href={to} target="_blank" rel="noreferrer">{tr(children)}</a>;

const SERVICES: [string, string, IconName][] = [
  ['ভর্তির আবেদন', '/admission', 'form'], ['আমার ফলাফল', '/student', 'award'], ['ক্লাস রুটিন', '/routine', 'calendar'],
  ['সিলেবাস', '/files/syllabus', 'book'], ['পরীক্ষার রুটিন', '/files/exam', 'exam'], ['শিক্ষকমন্ডলী', '/people/teacher', 'person'],
];

const narrow = matchMedia('(max-width: 620px)');
const useNarrow = () => useSyncExternalStore((f) => { narrow.addEventListener('change', f); return () => narrow.removeEventListener('change', f); }, () => narrow.matches);
function HeroImage({ slide, active }: { slide: Slide; active: boolean }) {
  const tall = useNarrow() && slide.mobile ? { photoId: slide.mobileId, image: slide.mobile } : slide;
  return <img src={useFullPhoto(tall)} alt={active ? local(slide, 'title') || t('কলেজ') : ''} aria-hidden={!active} className={active ? 'active' : ''} style={{ objectPosition: slide.focus ? `center ${slide.focus}` : undefined }} />;
}

function Hero() {
  const settings = useSettings();
  const q = useList('slides', { sort: ['order', 'asc'] });
  const none: Slide[] = [{ id: 'campus', title: '', image: CAMPUS, photoId: '', order: 0 }];
  const on = q.data?.filter(slideOn);
  const slides = on?.length ? on : on || q.error ? none : [];
  const [at, setAt] = useState(0);
  const [paused, setPaused] = useState(false);
  const [touch, setTouch] = useState<number | null>(null);
  const n = slides.length;
  const i = n ? ((at % n) + n) % n : 0;
  const wait = Math.max(3, Number(settings.slideSeconds) || 6) * 1000;
  useEffect(() => {
    if (n < 2 || paused || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setTimeout(() => setAt(i + 1), wait);
    return () => clearTimeout(t);
  }, [n, i, paused, wait]);
  const slide = slides[i];
  // Only the neighbours are mounted, so any number of slides costs the same up front.
  const near = slides.filter((_, k) => k === i || k === (i + 1) % n || k === (i + n - 1) % n);
  const button = slide?.button && slide.link ? local({ ...slide, button: slide.button }, 'button') : '';
  // A slide with its own message speaks for itself; a plain picture carries the college's motto.
  const message = Boolean(slide?.title && (slide.text || button));
  return (
    <section className={`hero fx-${settings.slideEffect ?? 'fade'} ${slide && slide.image !== CAMPUS ? 'photo' : ''} ${message ? 'photo message' : ''}`} aria-roledescription={t('স্লাইডার')} aria-label={t('কলেজের ছবি')}
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={(e) => setPaused(e.target.matches(':focus-visible'))} onBlur={() => setPaused(false)}
      onTouchStart={(e) => setTouch(e.touches[0].clientX)}
      onTouchEnd={(e) => { const d = touch === null ? 0 : e.changedTouches[0].clientX - touch; setTouch(null); if (n > 1 && Math.abs(d) > 45) setAt(i + (d < 0 ? 1 : -1)); }}>
      {near.map((s) => <HeroImage key={s.id} slide={s} active={s === slide} />)}
      <div className="hero-text" key={slide?.id}><h1>{message ? local(slide, 'title') : local(settings, 'tagline')}</h1>{message ? slide.text && <p>{local({ ...slide, text: slide.text }, 'text')}</p> : slide?.title && <p>{local(slide, 'title')}</p>}
        {button && (slide.link!.startsWith('/') ? <Link className="btn gold" to={slide.link!}>{button} <Icon name="arrow" size={18} /></Link> : <a className="btn gold" href={slide.link} target="_blank" rel="noreferrer">{button} <Icon name="arrow" size={18} /></a>)}</div>
      {n > 1 && <>
        <button className="prev" aria-label={t('আগের ছবি')} onClick={() => setAt(i - 1)}><Icon name="back" /></button>
        <button className="next" aria-label={t('পরের ছবি')} onClick={() => setAt(i + 1)}><Icon name="arrow" /></button>
        {n <= 8
          ? <div className={`dots ${paused ? 'held' : ''}`} style={{ '--wait': `${wait}ms` } as React.CSSProperties}>{slides.map((s, k) => <button key={k === i ? `${s.id}-${at}` : s.id} aria-label={`${t('ছবি')} ${num(k + 1)}`} aria-current={k === i} onClick={() => setAt(k)} />)}</div>
          : <div className="dots count">{num(i + 1)} / {num(n)}</div>}
      </>}
    </section>
  );
}
/** The latest notices, moving slowly under the menu. Stops under the pointer or keyboard focus. */
function Ticker({ rows }: { rows: Notice[] }) {
  if (!rows.length) return null;
  const items = (copy: boolean) => <span aria-hidden={copy}>{rows.map((n) => <Link key={n.id} to={`/notices/${n.id}`} tabIndex={copy ? -1 : undefined}>{n.urgent && <b>{t('জরুরি')}</b>}{local(n, 'title')}</Link>)}</span>;
  return <div className="ticker"><strong>{t('সর্বশেষ')}</strong><div><p>{items(false)}{items(true)}</p></div></div>;
}

const Title = ({ children, to, more }: { children: string; to?: string; more?: string }) => (
  <div className="title"><h2>{children}</h2>{to && <Link to={to}>{more ?? t('সব দেখুন')} <Icon name="arrow" size={17} /></Link>}</div>
);

/** Notices of one course at a time, without leaving the page. */
function Board({ rows }: { rows: Notice[] }) {
  const [pick, setPick] = useState('');
  const names = [...(useList('courses').data ?? [])].sort(byOrder).map((c) => c.name).filter((c) => rows.some((n) => n.category === c));
  const [first, ...rest] = pick ? rows.filter((n) => n.category === pick) : rows;
  return <>
    {names.length > 1 && <div className="tabs-line">{['', ...names].map((c) => <button key={c} aria-pressed={c === pick} onClick={() => setPick(c)}>{c ? tr(c) : t('সকল')}</button>)}</div>}
    <div className="board" key={pick}>
      <Link className="lead-notice" to={`/notices/${first.id}`}><DateBadge iso={first.date} /><span><b>{first.pinned ? t('গুরুত্বপূর্ণ') : t('সর্বশেষ')}</b><strong>{local(first, 'title')}</strong><small>{tr(first.category)}</small></span><Views n={first.views} /></Link>
      <ul className="notices">{rest.slice(0, 5).map((n) => <NoticeRow key={n.id} n={n} />)}</ul>
    </div>
  </>;
}

/** Course doors that swing open. Wide screens show the details inside, phones below the row. */
function Doors({ rows }: { rows: Course[] }) {
  const [open, setOpen] = useState('');
  const inside = (c: Course) => <><p>{local(c, 'description')}</p>{c.seats > 0 && <p className="seats">{t('আসন')} <b>{num(c.seats)}</b></p>}<Link to="/courses">{t('বিস্তারিত')} <Icon name="arrow" size={17} /></Link></>;
  const chosen = rows.find((c) => c.id === open);
  return <>
    <div className="door-row">{rows.map((c) => <div key={c.id} className={`door ${open === c.id ? 'open' : ''}`}>
      <button aria-expanded={open === c.id} onClick={() => setOpen(open === c.id ? '' : c.id)}><span className="fan" /><strong>{local(c, 'name')}</strong><span className="leaves"><i /><i /></span></button>
      <div className="inside">{inside(c)}</div></div>)}</div>
    <div className="door-info" aria-live="polite">{chosen && <div key={chosen.id}><h3>{local(chosen, 'name')}</h3>{inside(chosen)}</div>}</div>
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

export function Home() {
  const s = useSettings();
  const latest = useList('notices', { sort: ['date', 'desc'], limit: 30 });
  const pinned = useList('notices', { where: ['pinned', true] });
  const all = latest.data && [...(pinned.data ?? []), ...latest.data.filter((n) => !n.pinned)].filter(isCurrent).sort((a, b) => Number(b.pinned) - Number(a.pinned) || byDate(a, b));
  const courses = useList('courses');
  const teachers = useList('teachers', { sort: ['order', 'asc'], limit: 12 });
  // A few extra, because items waiting for their day come back too.
  const news = useList('news', { sort: ['date', 'desc'], limit: 9 });
  const top = useList('news', { where: ['featured', true] }).data?.filter(isPublished)[0];
  const events = useUpcoming(3);
  const albums = (useList('albums', { sort: ['date', 'desc'], limit: 8 }).data ?? []).filter((a) => a.count > 0).slice(0, 4);
  const loose = useList('gallery', { sort: ['date', 'desc'], limit: 7 }).data ?? [];
  const fill = useList('gallery', albums.length ? { where: ['albumId', albums[0].id] } : null).data ?? [];
  const videos = useList('videos', { sort: ['date', 'desc'], limit: 4 }).data ?? [];
  const lead = useList('videos', { where: ['featured', true] }).data?.[0] ?? videos[0];
  const wall = moments(lead ? [lead, ...videos.filter((v) => v.id !== lead.id)] : [], albums, [...fill, ...loose]);
  return (
    <>
      <Ticker rows={(all ?? []).slice(0, 6)} />
      <Hero />
      <nav className={`wrap services ${s.admissionOpen ? 'admitting' : ''}`} aria-label={t('দ্রুত সেবা')}>{SERVICES.map(([l, u, icon]) => <Link key={u} to={u}><Icon name={icon} size={34} />{tr(l)}</Link>)}</nav>

      <div className={`wrap front ${events.length ? '' : 'alone'}`}>
        <section>
          <Title to="/notices" more={t('সকল নোটিশ')}>{t('নোটিশ বোর্ড')}</Title>
          <Each q={{ ...latest, data: all }} empty={t('এখনো কোনো নোটিশ নেই।')}>{(rows) => <Board rows={rows} />}</Each>
        </section>
        {events.length > 0 && <aside><Title to="/news">{t('আসন্ন অনুষ্ঠান')}</Title><Events rows={events} /></aside>}
      </div>

      <section className="head-band"><div className="wrap">
        <Avatar src={s.principalPhoto} name={local(s, 'principalName')} />
        <div><h2>{t('অধ্যক্ষের বাণী')}</h2><blockquote>{quote(local(s, 'principalMessage'))}</blockquote>
          <p><b>{local(s, 'principalName')}</b>{t('অধ্যক্ষ')}</p><Link className="btn plain" to="/principal">{t('পুরো বাণী পড়ুন')}{' '}<Icon name="arrow" size={17} /></Link></div>
      </div></section>

      <section className="doors"><div className="wrap">
        <h2>{t('কোন কোর্সে পড়তে চান?')}</h2><p className="tip">{t('দরজা খুলে কোর্সের তথ্য দেখুন')}</p>
        <Each q={courses} empty={t('কোর্সের তথ্য শীঘ্রই যোগ করা হবে।')}>{(rows) => <Doors rows={[...rows].sort(byOrder)} />}</Each>
      </div></section>

      <section className="apply"><div className="wrap">
        <div><h2>{s.admissionOpen ? t('ঘরে বসেই ভর্তির আবেদন') : t('ভর্তির আবেদনের অবস্থা জানুন')}</h2><Link className="btn gold" to="/admission">{s.admissionOpen ? t('আবেদন শুরু করুন') : t('অবস্থা দেখুন')} <Icon name="arrow" size={18} /></Link></div>
        <ol><li><b>{t('ফরম পূরণ করুন')}</b>{t('মোবাইল থেকেই নাম, ঠিকানা ও এসএসসির তথ্য দিন।')}</li><li><b>{t('কোড লিখে রাখুন')}</b>{t('জমা দিলেই একটি ট্র্যাকিং কোড পাবেন।')}</li><li><b>{t('অবস্থা জানুন')}</b>{t('কোড দিয়ে যেকোনো সময় ফল দেখুন।')}</li></ol>
      </div></section>

      <section className="section"><div className="wrap">
        <Title to="/people/teacher" more={t('সকল শিক্ষক')}>{t('আমাদের শিক্ষকমন্ডলী')}</Title>
        <Each q={{ ...teachers, data: teachers.data?.filter((t) => t.kind === 'teacher') }} empty={t('শিক্ষকদের তথ্য শীঘ্রই যোগ করা হবে।')}>{(rows) => <div className="cards four">{rows.slice(0, 4).map((t) => <Person key={t.id} t={t} />)}</div>}</Each>
      </div></section>

      <section className="section pale"><div className="wrap">
        <Title to="/news" more={t('সব সংবাদ')}>{t('সংবাদ ও আয়োজন')}</Title>
        <Each q={{ ...news, data: news.data && [...(top ? [top] : []), ...news.data.filter((n) => isPublished(n) && n.id !== top?.id)].slice(0, 3) }} empty={t('এখনো কোনো সংবাদ নেই।')}>{(rows) => <div className="news-grid">{rows.map((n) => <NewsCard key={n.id} n={n} />)}</div>}</Each>
      </div></section>

      {wall.length > 0 && <section className="section moments"><div className="wrap">
        <div className="title"><h2>{t('কলেজের মুহূর্ত')}</h2><span><Link to="/gallery">{t('সব ছবি')} <Icon name="arrow" size={17} /></Link>{lead && <Link to="/videos">{t('সব ভিডিও')} <Icon name="arrow" size={17} /></Link>}</span></div>
        <Moments items={wall} />
      </div></section>}

      <section className="section directory"><div className="wrap">
        <Title>{t('একাডেমিক কর্নার')}</Title>
        <div className="cards three">{CORNER.map((c) => <section key={c.title}><h3><Icon name={c.icon} size={26} />{tr(c.title)}</h3><ul>{c.links.map(([l, u]) => <li key={u}><Go to={u}>{l}</Go></li>)}</ul></section>)}</div>
        <h3 className="official">{t('গুরুত্বপূর্ণ লিংক')}</h3>
        <ul className="links">{OFFICIAL.map(([l, u]) => <li key={u}><Go to={u}>{l}</Go></li>)}</ul>
      </div></section>
    </>
  );
}
