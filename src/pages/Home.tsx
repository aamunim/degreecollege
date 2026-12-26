import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { local, t, tr } from '../lib/i18n';
import { CAMPUS } from '../lib/samples';
import { useHome } from '../lib/home';
import type { Filter } from '../lib/store';
import type { HomePart, Notice, Slide } from '../lib/types';
import { num, byDate, byOrder, isCurrent, isPublished, slideOn, useFullPhoto, useList, useSettings, keyOf } from '../lib/util';
import { Avatar, DateBadge, Each, Hold, Icon, Views, type IconName } from '../ui';
import { VideoCard } from '../viewer';
import { heading, OwnPart, Services } from './HomeParts';
import { Events, NewsCard, NoticeRow, Person, PhotoAlbum, useUpcoming } from './Public';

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

const narrow = matchMedia('(max-width: 620px)');
const useNarrow = () => useSyncExternalStore((f) => { narrow.addEventListener('change', f); return () => narrow.removeEventListener('change', f); }, () => narrow.matches);
function HeroImage({ slide, active }: { slide: Slide; active: boolean }) {
  const tall = useNarrow() && slide.mobile ? { photoId: slide.mobileId, image: slide.mobile } : slide;
  return <img src={useFullPhoto(tall)} alt={active ? local(slide, 'title') || t('কলেজ') : ''} aria-hidden={!active} className={active ? 'active' : ''} style={{ objectPosition: slide.focus ? `center ${slide.focus}` : undefined }} />;
}

export function Hero() {
  const settings = useSettings();
  const q = useList('slides', { sort: ['order', 'asc'] });
  const none: Slide[] = [{ id: 'campus', title: '', image: CAMPUS, photoId: '', order: 0 }];
  const on = q.data?.filter(slideOn);
  const slides = on?.length ? on : on || q.error ? none : [];
  const [at, setAt] = useState(0);
  const [paused, setPaused] = useState(false);
  const [stopped, setStopped] = useState(false);
  const most = useNarrow() ? 5 : 8; // More would run under the arrows.
  const [touch, setTouch] = useState<number | null>(null);
  const n = slides.length;
  const i = n ? ((at % n) + n) % n : 0;
  const wait = Math.max(3, Number(settings.slideSeconds) || 6) * 1000;
  useEffect(() => {
    if (n < 2 || paused || stopped || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setTimeout(() => setAt(i + 1), wait);
    return () => clearTimeout(t);
  }, [n, i, paused, stopped, wait]);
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
      <div className="hero-text" key={slide?.id}><h1>{message ? local(slide, 'title') : local(settings, 'tagline') || local(settings, 'name')}</h1>{message ? slide.text && <p>{local({ ...slide, text: slide.text }, 'text')}</p> : slide?.title && <p>{local(slide, 'title')}</p>}
        {button && (slide.link!.startsWith('/') ? <Link className="btn gold" to={slide.link!}>{button} <Icon name="arrow" size={18} /></Link> : <a className="btn gold" href={slide.link} target="_blank" rel="noreferrer">{button} <Icon name="arrow" size={18} /></a>)}</div>
      {n > 1 && <>
        <button className="prev" aria-label={t('আগের ছবি')} onClick={() => setAt(i - 1)}><Icon name="back" /></button>
        <button className="next" aria-label={t('পরের ছবি')} onClick={() => setAt(i + 1)}><Icon name="arrow" /></button>
        <div className="slide-line">{n <= most
          ? <div className={`dots ${paused || stopped ? 'held' : ''}`} style={{ '--wait': `${wait}ms` } as React.CSSProperties}>{slides.map((s, k) => <button key={s.id} aria-label={`${t('ছবি')} ${num(k + 1)}`} aria-current={k === i} onClick={() => setAt(k)}>{k === i && <i key={at} />}</button>)}</div>
          : <div className="dots count">{num(i + 1)} / {num(n)}</div>}
          <Pause on={stopped} set={setStopped} label={t('ছবি বদল')} /></div>
      </>}
    </section>
  );
}
/** Stops what moves by itself. Hidden for visitors whose device already asks for no movement. */
const Pause = ({ on, set, label }: { on: boolean; set: (on: boolean) => void; label: string }) =>
  <button className="pause" aria-label={`${label}: ${on ? t('চালান') : t('থামান')}`} title={on ? t('চালান') : t('থামান')} onClick={() => set(!on)}><Icon name={on ? 'play' : 'pause'} size={18} /></button>;

/** The latest notices, moving slowly under the menu. Stops under the pointer, for the keyboard and for good with its button; it can then be scrolled by hand. */
export function Ticker({ rows }: { rows?: Notice[] }) {
  const [stopped, setStopped] = useState(false), [keyed, setKeyed] = useState(false);
  if (rows && !rows.length) return null;
  const items = (copy: boolean) => <span aria-hidden={copy}>{rows?.map((n) => <Link key={n.id} to={`/notices/${keyOf(n)}`} tabIndex={copy ? -1 : undefined}>{n.urgent && <b>{t('জরুরি')}</b>}{local(n, 'title')}</Link>)}</span>;
  return <div className={`ticker ${stopped || keyed ? 'still' : ''}`}><strong>{t('সর্বশেষ')}</strong>
    <div onBlur={() => setKeyed(false)} onFocus={({ target }) => { if (!target.matches(':focus-visible')) return; setKeyed(true); requestAnimationFrame(() => target.scrollIntoView({ block: 'nearest', inline: 'center' })); }}><p>{items(false)}{items(true)}</p></div>
    <Pause on={stopped} set={setStopped} label={t('চলমান নোটিশ')} /></div>;
}

export const Title = ({ children, to, more }: { children: string; to?: string; more?: string }) => (
  <div className="title"><h2>{children}</h2>{to && <Link to={to}>{more ?? t('সব দেখুন')} <Icon name="arrow" size={17} /></Link>}</div>
);

export function Apply({ part }: { part: HomePart }) {
  const s = useSettings();
  return (
    <section className="apply"><div className="wrap">
      <div><h2>{heading(part, s.admissionOpen ? t('ঘরে বসেই ভর্তির আবেদন') : t('ভর্তির আবেদনের অবস্থা জানুন'))}</h2><Link className="btn gold" to="/admission">{s.admissionOpen ? t('আবেদন শুরু করুন') : t('অবস্থা দেখুন')} <Icon name="arrow" size={18} /></Link></div>
      <ol><li><b>{t('ফরম পূরণ করুন')}</b>{t('মোবাইল থেকেই নাম, ঠিকানা ও এসএসসির তথ্য দিন।')}</li><li><b>{t('কোড লিখে রাখুন')}</b>{t('জমা দিলেই একটি ট্র্যাকিং কোড পাবেন।')}</li><li><b>{t('অবস্থা জানুন')}</b>{t('কোড দিয়ে যেকোনো সময় ফল দেখুন।')}</li></ol>
    </div></section>
  );
}
export const Directory = ({ part }: { part: HomePart }) => (
  <section className="section directory"><div className="wrap">
    <Title>{heading(part, t('একাডেমিক কর্নার'))}</Title>
    <div className="cards three">{CORNER.map((c) => <section key={c.title}><h3><Icon name={c.icon} size={26} />{tr(c.title)}</h3><ul>{c.links.map(([l, u]) => <li key={u}><Go to={u}>{l}</Go></li>)}</ul></section>)}</div>
    <h3 className="official">{t('গুরুত্বপূর্ণ লিংক')}</h3>
    <ul className="links">{OFFICIAL.map(([l, u]) => <li key={u}><Go to={u}>{l}</Go></li>)}</ul>
  </div></section>
);

export function Home() {
  const s = useSettings();
  const home = useHome('classic');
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
  const albums = useList('albums', need('gallery', { sort: ['date', 'desc'], limit: 8 }));
  const gallery = useList('gallery', need('gallery', { sort: ['date', 'desc'], limit: 5 }));
  const videos = useList('videos', need('gallery', { sort: ['date', 'desc'], limit: 4 })).data ?? [];
  const lead = useList('videos', need('gallery', { where: ['featured', true] })).data?.[0] ?? videos[0];
  const shownAlbums = albums.data?.filter((a) => a.count > 0).slice(0, 4) ?? [];
  const views: Record<string, (p: HomePart, first: boolean) => ReactNode> = {
    buttons: (_, first) => <Services rows={home.buttons} up={first} />,
    notices: (p) => (
        <section>
          <Title to="/notices" more={t('সকল নোটিশ')}>{heading(p, t('নোটিশ বোর্ড'))}</Title>
          <Each q={{ ...latest, data: all }} empty={t('এখনো কোনো নোটিশ নেই।')} hold={<Hold like="board" n={p.count || 7} />}>{([first, ...rest]) => (
            <div className="board">
              <Link className="lead-notice" to={`/notices/${keyOf(first)}`}><DateBadge iso={first.date} /><span><b>{first.pinned ? t('গুরুত্বপূর্ণ') : t('সর্বশেষ')}</b><strong>{local(first, 'title')}</strong><small>{tr(first.category)}</small></span><Views n={first.views} /></Link>
              <ul className="notices">{rest.slice(0, p.count ? p.count - 1 : 6).map((n) => <NoticeRow key={n.id} n={n} />)}</ul>
            </div>
          )}</Each>
        </section>
    ),
    principal: (p) => (
        <section className="principal">
          <Avatar src={s.principalPhoto} name={local(s, 'principalName')} />
          <h2>{heading(p, t('অধ্যক্ষের বাণী'))}</h2>
          <p className="message">{local(s, 'principalMessage')}</p>
          <p><b>{local(s, 'principalName')}</b><br /><small>{t('অধ্যক্ষ')}</small></p>
          <Link to="/principal">{t('পুরো বাণী পড়ুন')}{' '}<Icon name="arrow" size={17} /></Link>
        </section>
    ),
    courses: (p) => (
      <section className="doors"><div className="wrap">
        <h2>{heading(p, t('কোন কোর্সে পড়তে চান?'))}</h2>
        <Each q={courses} empty={t('কোর্সের তথ্য শীঘ্রই যোগ করা হবে।')} hold={<Hold like="door-row" n={3} />}>{(rows) => (
          <div className="door-row">{[...rows].sort(byOrder).map((c) => <Link key={c.id} to="/courses" className="door"><strong>{local(c, 'name')}</strong><p>{local(c, 'description')}</p><span>{t('বিস্তারিত')}{' '}<Icon name="arrow" size={17} /></span></Link>)}</div>
        )}</Each>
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
        {events.length > 0 && <><h3 className="sub">{t('আসন্ন অনুষ্ঠান')}</h3><Events rows={events} /></>}
      </div></section>
    ),
    gallery: (p) => <>
      <section className="section"><div className="wrap">
        <Title to="/gallery" more={t('পুরো গ্যালারী')}>{heading(p, t('কলেজের মুহূর্ত'))}</Title>
        {shownAlbums.length ? <div className="albums">{shownAlbums.map((a) => <PhotoAlbum key={a.id} a={a} />)}</div> : <Each q={gallery} empty={t('এখনো কোনো ছবি যোগ করা হয়নি।')}>{(rows) => <div className="mosaic">{rows.map((p) => <Link key={p.id} to="/gallery"><img src={p.image} alt="" loading="lazy" /><span>{local(p, 'title')}</span></Link>)}</div>}</Each>}
      </div></section>
      {lead && <section className="section video-band"><div className="wrap">
        <Title to="/videos" more={t('সব ভিডিও')}>{t('ভিডিও গ্যালারি')}</Title>
        <div className={videos.length > 1 ? 'video-home' : 'video-one'}><VideoCard video={lead} />{videos.length > 1 && <div>{videos.filter((v) => v.id !== lead.id).slice(0, 3).map((v) => <VideoCard key={v.id} video={v} />)}</div>}</div>
      </div></section>}
    </>,
    corner: (p) => <Directory part={p} />,
  };
  // The notice board and the principal share a row when they are neighbours.
  const side = (id?: string) => id === 'notices' || id === 'principal';
  return (
    <>
      {home.ticker && <Ticker rows={all?.slice(0, 6)} />}
      <Hero />
      {home.parts.map((p, k) => {
        const next = home.parts[k + 1], pair = side(p.id) && side(next?.id);
        if (side(p.id) && side(home.parts[k - 1]?.id)) return null; // drawn with the one before
        if (side(p.id)) return <div key="front" className={`wrap front ${pair ? p.id === 'principal' ? 'flip' : '' : 'alone'}`}><div data-part={p.id}>{views[p.id](p, false)}</div>{pair && <div data-part={next.id}>{views[next.id](next, false)}</div>}</div>;
        return <div key={p.id} data-part={p.id}>{p.own ? <OwnPart part={p} /> : views[p.id](p, k === 0)}</div>;
      })}
    </>
  );
}
