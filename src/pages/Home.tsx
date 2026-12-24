import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { local, t, tr } from '../lib/i18n';
import { CAMPUS } from '../lib/samples';
import type { Slide } from '../lib/types';
import { num, byDate, byOrder, isNew, useFullPhoto, useList, useSettings } from '../lib/util';
import { Avatar, DateBadge, Each, Icon, Views, type IconName } from '../ui';
import { NewsCard, Person } from './Public';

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

function HeroImage({ slide, active }: { slide: Slide; active: boolean }) {
  return <img src={useFullPhoto(slide)} alt={active ? local(slide, 'title') || t('কলেজ') : ''} aria-hidden={!active} className={active ? 'active' : ''} />;
}

function Hero() {
  const settings = useSettings();
  const q = useList('slides', { sort: ['order', 'asc'] });
  const none: Slide[] = [{ id: 'campus', title: '', image: CAMPUS, photoId: '', order: 0 }];
  const slides = q.data?.length ? q.data : q.data || q.error ? none : [];
  const [at, setAt] = useState(0);
  const [paused, setPaused] = useState(false);
  const [touch, setTouch] = useState<number | null>(null);
  const n = slides.length;
  const i = n ? ((at % n) + n) % n : 0;
  useEffect(() => {
    if (n < 2 || paused || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setTimeout(() => setAt(i + 1), 5500);
    return () => clearTimeout(t);
  }, [n, i, paused]);
  const slide = slides[i];
  // Only the neighbours are mounted, so any number of slides costs the same up front.
  const near = slides.filter((_, k) => k === i || k === (i + 1) % n || k === (i + n - 1) % n);
  return (
    <section className={`hero ${slide && slide.image !== CAMPUS ? 'photo' : ''}`} aria-roledescription={t('স্লাইডার')} aria-label={t('কলেজের ছবি')}
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={(e) => setPaused(e.target.matches(':focus-visible'))} onBlur={() => setPaused(false)}
      onTouchStart={(e) => setTouch(e.touches[0].clientX)}
      onTouchEnd={(e) => { const d = touch === null ? 0 : e.changedTouches[0].clientX - touch; setTouch(null); if (n > 1 && Math.abs(d) > 45) setAt(i + (d < 0 ? 1 : -1)); }}>
      {near.map((s) => <HeroImage key={s.id} slide={s} active={s === slide} />)}
      <div className="hero-text"><h1>{local(settings, 'tagline')}</h1>{slide?.title && <p>{local(slide, 'title')}</p>}</div>
      {n > 1 && <>
        <button className="prev" aria-label={t('আগের ছবি')} onClick={() => setAt(i - 1)}><Icon name="back" /></button>
        <button className="next" aria-label={t('পরের ছবি')} onClick={() => setAt(i + 1)}><Icon name="arrow" /></button>
        {n <= 8
          ? <div className="dots">{slides.map((s, k) => <button key={s.id} aria-label={`${t('ছবি')} ${num(k + 1)}`} aria-current={k === i} onClick={() => setAt(k)} />)}</div>
          : <div className="dots count">{num(i + 1)} / {num(n)}</div>}
      </>}
    </section>
  );
}

const Title = ({ children, to, more }: { children: string; to?: string; more?: string }) => (
  <div className="title"><h2>{children}</h2>{to && <Link to={to}>{more ?? t('সব দেখুন')} <Icon name="arrow" size={17} /></Link>}</div>
);

export function Home() {
  const s = useSettings();
  const latest = useList('notices', { sort: ['date', 'desc'], limit: 10 });
  const pinned = useList('notices', { where: ['pinned', true] });
  const all = latest.data && [...(pinned.data ?? []), ...latest.data.filter((n) => !n.pinned)].sort((a, b) => Number(b.pinned) - Number(a.pinned) || byDate(a, b));
  const courses = useList('courses');
  const teachers = useList('teachers', { sort: ['order', 'asc'], limit: 12 });
  const news = useList('news', { sort: ['date', 'desc'], limit: 3 });
  const gallery = useList('gallery', { sort: ['date', 'desc'], limit: 5 });
  return (
    <>
      <Hero />
      <nav className="wrap services" aria-label={t('দ্রুত সেবা')}>{SERVICES.map(([l, u, icon]) => <Link key={u} to={u}><Icon name={icon} size={34} />{tr(l)}</Link>)}</nav>

      <div className="wrap front">
        <section>
          <Title to="/notices" more={t('সকল নোটিশ')}>{t('নোটিশ বোর্ড')}</Title>
          <Each q={{ ...latest, data: all }} empty={t('এখনো কোনো নোটিশ নেই।')}>{([first, ...rest]) => (
            <div className="board">
              <Link className="lead-notice" to={`/notices/${first.id}`}><DateBadge iso={first.date} /><span><b>{first.pinned ? t('গুরুত্বপূর্ণ') : t('সর্বশেষ')}</b><strong>{local(first, 'title')}</strong><small>{tr(first.category)}</small></span><Views n={first.views} /></Link>
              <ul className="notices">{rest.slice(0, 6).map((n) => <li key={n.id}><Link to={`/notices/${n.id}`}><DateBadge iso={n.date} /><span>{local(n, 'title')}<small>{tr(n.category)}{isNew(n.date) && <b className="new">{t('নতুন')}</b>}</small></span><Views n={n.views} /></Link></li>)}</ul>
            </div>
          )}</Each>
        </section>
        <section className="principal">
          <Avatar src={s.principalPhoto} name={local(s, 'principalName')} />
          <h2>{t('অধ্যক্ষের বাণী')}</h2>
          <p className="message">{local(s, 'principalMessage')}</p>
          <p><b>{local(s, 'principalName')}</b><br /><small>{t('অধ্যক্ষ')}</small></p>
          <Link to="/principal">{t('পুরো বাণী পড়ুন')}{' '}<Icon name="arrow" size={17} /></Link>
        </section>
      </div>

      <section className="doors"><div className="wrap">
        <h2>{t('কোন কোর্সে পড়তে চান?')}</h2>
        <Each q={courses} empty={t('কোর্সের তথ্য শীঘ্রই যোগ করা হবে।')}>{(rows) => (
          <div className="door-row">{[...rows].sort(byOrder).map((c) => <Link key={c.id} to="/courses" className="door"><strong>{local(c, 'name')}</strong><p>{local(c, 'description')}</p><span>{t('বিস্তারিত')}{' '}<Icon name="arrow" size={17} /></span></Link>)}</div>
        )}</Each>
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
        <Each q={news} empty={t('এখনো কোনো সংবাদ নেই।')}>{(rows) => <div className="news-grid">{rows.map((n) => <NewsCard key={n.id} n={n} />)}</div>}</Each>
      </div></section>

      <section className="section"><div className="wrap">
        <Title to="/gallery" more={t('পুরো গ্যালারী')}>{t('কলেজের মুহূর্ত')}</Title>
        <Each q={gallery} empty={t('এখনো কোনো ছবি যোগ করা হয়নি।')}>{(rows) => <div className="mosaic">{rows.map((p) => <Link key={p.id} to="/gallery"><img src={p.image} alt="" loading="lazy" /><span>{local(p, 'title')}</span></Link>)}</div>}</Each>
      </div></section>

      <section className="section directory"><div className="wrap">
        <Title>{t('একাডেমিক কর্নার')}</Title>
        <div className="cards three">{CORNER.map((c) => <section key={c.title}><h3><Icon name={c.icon} size={26} />{tr(c.title)}</h3><ul>{c.links.map(([l, u]) => <li key={u}><Go to={u}>{l}</Go></li>)}</ul></section>)}</div>
        <h3 className="official">{t('গুরুত্বপূর্ণ লিংক')}</h3>
        <ul className="links">{OFFICIAL.map(([l, u]) => <li key={u}><Go to={u}>{l}</Go></li>)}</ul>
      </div></section>
    </>
  );
}
