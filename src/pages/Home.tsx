import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CAMPUS } from '../lib/samples';
import type { Slide } from '../lib/types';
import { bn, byDate, byOrder, isNew, useFullPhoto, useList, useSettings } from '../lib/util';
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
  to.startsWith('/') ? <Link to={to}>{children}</Link> : <a href={to} target="_blank" rel="noreferrer">{children}</a>;

const SERVICES: [string, string, IconName][] = [
  ['ভর্তির আবেদন', '/admission', 'form'], ['আমার ফলাফল', '/student', 'award'], ['ক্লাস রুটিন', '/routine', 'calendar'],
  ['সিলেবাস', '/files/syllabus', 'book'], ['পরীক্ষার রুটিন', '/files/exam', 'exam'], ['শিক্ষকমন্ডলী', '/people/teacher', 'person'],
];

function HeroImage({ slide, active }: { slide: Slide; active: boolean }) {
  return <img src={useFullPhoto(slide)} alt={active ? slide.title || 'কলেজ' : ''} aria-hidden={!active} className={active ? 'active' : ''} />;
}

function Hero() {
  const { tagline } = useSettings();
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
    <section className={`hero ${slide && slide.image !== CAMPUS ? 'photo' : ''}`} aria-roledescription="স্লাইডার" aria-label="কলেজের ছবি"
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={(e) => setPaused(e.target.matches(':focus-visible'))} onBlur={() => setPaused(false)}
      onTouchStart={(e) => setTouch(e.touches[0].clientX)}
      onTouchEnd={(e) => { const d = touch === null ? 0 : e.changedTouches[0].clientX - touch; setTouch(null); if (n > 1 && Math.abs(d) > 45) setAt(i + (d < 0 ? 1 : -1)); }}>
      {near.map((s) => <HeroImage key={s.id} slide={s} active={s === slide} />)}
      <div className="hero-text"><h1>{tagline}</h1>{slide?.title && <p>{slide.title}</p>}</div>
      {n > 1 && <>
        <button className="prev" aria-label="আগের ছবি" onClick={() => setAt(i - 1)}><Icon name="back" /></button>
        <button className="next" aria-label="পরের ছবি" onClick={() => setAt(i + 1)}><Icon name="arrow" /></button>
        {n <= 8
          ? <div className="dots">{slides.map((s, k) => <button key={s.id} aria-label={`ছবি ${bn(k + 1)}`} aria-current={k === i} onClick={() => setAt(k)} />)}</div>
          : <div className="dots count">{bn(i + 1)} / {bn(n)}</div>}
      </>}
    </section>
  );
}

const Title = ({ children, to, more }: { children: string; to?: string; more?: string }) => (
  <div className="title"><h2>{children}</h2>{to && <Link to={to}>{more ?? 'সব দেখুন'} <Icon name="arrow" size={17} /></Link>}</div>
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
      <nav className="wrap services" aria-label="দ্রুত সেবা">{SERVICES.map(([l, u, icon]) => <Link key={u} to={u}><Icon name={icon} size={34} />{l}</Link>)}</nav>

      <div className="wrap front">
        <section>
          <Title to="/notices" more="সকল নোটিশ">নোটিশ বোর্ড</Title>
          <Each q={{ ...latest, data: all }} empty="এখনো কোনো নোটিশ নেই।">{([first, ...rest]) => (
            <div className="board">
              <Link className="lead-notice" to={`/notices/${first.id}`}><DateBadge iso={first.date} /><span><b>{first.pinned ? 'গুরুত্বপূর্ণ' : 'সর্বশেষ'}</b><strong>{first.title}</strong><small>{first.category}</small></span><Views n={first.views} /></Link>
              <ul className="notices">{rest.slice(0, 6).map((n) => <li key={n.id}><Link to={`/notices/${n.id}`}><DateBadge iso={n.date} /><span>{n.title}<small>{n.category}{isNew(n.date) && <b className="new">নতুন</b>}</small></span><Views n={n.views} /></Link></li>)}</ul>
            </div>
          )}</Each>
        </section>
        <section className="principal">
          <Avatar src={s.principalPhoto} name={s.principalName} />
          <h2>অধ্যক্ষের বাণী</h2>
          <p className="message">{s.principalMessage}</p>
          <p><b>{s.principalName}</b><br /><small>অধ্যক্ষ</small></p>
          <Link to="/principal">পুরো বাণী পড়ুন <Icon name="arrow" size={17} /></Link>
        </section>
      </div>

      <section className="doors"><div className="wrap">
        <h2>কোন কোর্সে পড়তে চান?</h2>
        <Each q={courses} empty="কোর্সের তথ্য শীঘ্রই যোগ করা হবে।">{(rows) => (
          <div className="door-row">{[...rows].sort(byOrder).map((c) => <Link key={c.id} to="/courses" className="door"><strong>{c.name}</strong><p>{c.description}</p><span>বিস্তারিত <Icon name="arrow" size={17} /></span></Link>)}</div>
        )}</Each>
      </div></section>

      <section className="apply"><div className="wrap">
        <div><h2>{s.admissionOpen ? 'ঘরে বসেই ভর্তির আবেদন' : 'ভর্তির আবেদনের অবস্থা জানুন'}</h2><Link className="btn gold" to="/admission">{s.admissionOpen ? 'আবেদন শুরু করুন' : 'অবস্থা দেখুন'} <Icon name="arrow" size={18} /></Link></div>
        <ol><li><b>ফরম পূরণ করুন</b>মোবাইল থেকেই নাম, ঠিকানা ও এসএসসির তথ্য দিন।</li><li><b>কোড লিখে রাখুন</b>জমা দিলেই একটি ট্র্যাকিং কোড পাবেন।</li><li><b>অবস্থা জানুন</b>কোড দিয়ে যেকোনো সময় ফল দেখুন।</li></ol>
      </div></section>

      <section className="section"><div className="wrap">
        <Title to="/people/teacher" more="সকল শিক্ষক">আমাদের শিক্ষকমন্ডলী</Title>
        <Each q={{ ...teachers, data: teachers.data?.filter((t) => t.kind === 'teacher') }} empty="শিক্ষকদের তথ্য শীঘ্রই যোগ করা হবে।">{(rows) => <div className="cards four">{rows.slice(0, 4).map((t) => <Person key={t.id} t={t} />)}</div>}</Each>
      </div></section>

      <section className="section pale"><div className="wrap">
        <Title to="/news" more="সব সংবাদ">সংবাদ ও আয়োজন</Title>
        <Each q={news} empty="এখনো কোনো সংবাদ নেই।">{(rows) => <div className="news-grid">{rows.map((n) => <NewsCard key={n.id} n={n} />)}</div>}</Each>
      </div></section>

      <section className="section"><div className="wrap">
        <Title to="/gallery" more="পুরো গ্যালারী">কলেজের মুহূর্ত</Title>
        <Each q={gallery} empty="এখনো কোনো ছবি যোগ করা হয়নি।">{(rows) => <div className="mosaic">{rows.map((p) => <Link key={p.id} to="/gallery"><img src={p.image} alt="" loading="lazy" /><span>{p.title}</span></Link>)}</div>}</Each>
      </div></section>

      <section className="section directory"><div className="wrap">
        <Title>একাডেমিক কর্নার</Title>
        <div className="cards three">{CORNER.map((c) => <section key={c.title}><h3><Icon name={c.icon} size={26} />{c.title}</h3><ul>{c.links.map(([l, u]) => <li key={u}><Go to={u}>{l}</Go></li>)}</ul></section>)}</div>
        <h3 className="official">গুরুত্বপূর্ণ লিংক</h3>
        <ul className="links">{OFFICIAL.map(([l, u]) => <li key={u}><Go to={u}>{l}</Go></li>)}</ul>
      </div></section>
    </>
  );
}
