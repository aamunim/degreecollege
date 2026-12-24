import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { byDate, byOrder, isNew, useFullPhoto, useList, useSettings } from '../lib/util';
import { DateBadge, Each, Icon, More, Section, type IconName } from '../ui';
import { Campus } from './Campus';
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

function Slider() {
  const { name } = useSettings();
  const slides = [...(useList('gallery', { where: ['slider', true] }).data ?? [])].sort(byDate).slice(0, 5);
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const n = slides.length;
  useEffect(() => {
    if (n < 2 || paused || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setInterval(() => setI((x) => x + 1), 6000);
    return () => clearInterval(t);
  }, [n, paused]);
  const slide = slides[((i % n) + n) % n];
  const image = useFullPhoto(slide);
  return (
    <div className="slider" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
      {slide ? <img key={slide.id} src={image} alt={slide.title} /> : <Campus />}
      {n > 1 && <>
        <button className="prev" aria-label="আগের ছবি" onClick={() => setI(i - 1)}><Icon name="back" /></button>
        <button className="next" aria-label="পরের ছবি" onClick={() => setI(i + 1)}><Icon name="arrow" /></button>
      </>}
      <p>{slide?.title || name}</p>
    </div>
  );
}

export function Home() {
  const s = useSettings();
  const latest = useList('notices', { sort: ['date', 'desc'], limit: 10 });
  const pinned = useList('notices', { where: ['pinned', true] });
  const notices = { ...latest, data: latest.data && [...(pinned.data ?? []), ...latest.data.filter((n) => !n.pinned)] };
  const courses = useList('courses');
  const teachers = useList('teachers', { sort: ['order', 'asc'], limit: 12 });
  const news = useList('news', { sort: ['date', 'desc'], limit: 3 });
  const gallery = useList('gallery', { sort: ['date', 'desc'], limit: 8 });
  return (
    <>
      <Slider />
      <div className="wrap board-grid">
        <section className="panel">
          <h2>নোটিশ বোর্ড</h2>
          <Each q={notices} empty="এখনো কোনো নোটিশ নেই।">{(rows) => (
            <ul className="notices">
              {[...rows].sort((a, b) => Number(b.pinned) - Number(a.pinned) || byDate(a, b)).slice(0, 10).map((n) => (
                <li key={n.id}><Link to={`/notices/${n.id}`}><DateBadge iso={n.date} /><span>{n.title}</span>{isNew(n.date) && <b className="new">নতুন</b>}</Link></li>
              ))}
            </ul>
          )}</Each>
          <More to="/notices">সকল নোটিশ দেখুন</More>
        </section>
        <aside>
          <section className="panel"><h2>একাডেমিক লিংক</h2>
            <ul className="links"><li><Link to="/page/history">প্রতিষ্ঠানের ইতিহাস</Link></li><li><Link to="/routine">ক্লাস রুটিন</Link></li><li><Link to="/files/syllabus">সিলেবাস</Link></li><li><Link to="/gallery">ফটো গ্যালারী</Link></li><li><Link to="/contact">যোগাযোগ</Link></li></ul>
          </section>
          <section className="panel"><h2>গুরুত্বপূর্ণ লিংক</h2>
            <ul className="links">{OFFICIAL.map(([l, u]) => <li key={u}><Go to={u}>{l}</Go></li>)}</ul>
          </section>
        </aside>
      </div>
      <Section title="অধ্যক্ষের বাণী" tone="navy">
        <div className="principal">
          <div className="portrait">{s.principalPhoto ? <img src={s.principalPhoto} alt={s.principalName} /> : <Icon name="person" size={96} />}</div>
          <div><h3>{s.principalName}</h3><p className="role">অধ্যক্ষ, {s.name}</p><p className="message">{s.principalMessage}</p><Link className="btn outline" to="/principal">বিস্তারিত পড়ুন</Link></div>
        </div>
      </Section>
      <Section title="কোর্সসমূহ">
        <Each q={courses} empty="কোর্সের তথ্য শীঘ্রই যোগ করা হবে।">{(rows) => (
          <div className="cards three">{[...rows].sort(byOrder).map((c) => (
            <Link key={c.id} to="/courses" className="course"><strong>{c.name}</strong><p>{c.description}</p><span>বিস্তারিত দেখুন <Icon name="arrow" size={16} /></span></Link>
          ))}</div>
        )}</Each>
      </Section>
      <div className="apply-band"><div className="wrap"><h2>{s.admissionOpen ? 'শিক্ষার্থী ভর্তির আবেদন ফরম' : 'ভর্তির আবেদনের অবস্থা দেখুন'}</h2><Link className="btn red" to="/admission">{s.admissionOpen ? 'আবেদন করুন' : 'অবস্থা দেখুন'} <Icon name="arrow" size={18} /></Link></div></div>
      <Section title="একাডেমিক কর্নার">
        <div className="cards three">{CORNER.map((c) => (
          <section className="panel corner" key={c.title}><h3>{c.title}</h3><div><Icon name={c.icon} size={52} /><ul>{c.links.map(([l, u]) => <li key={u}><Go to={u}>{l}</Go></li>)}</ul></div></section>
        ))}</div>
      </Section>
      <Section title="শিক্ষকমন্ডলী">
        <Each q={{ ...teachers, data: teachers.data?.filter((t) => t.kind === 'teacher') }} empty="শিক্ষকদের তথ্য শীঘ্রই যোগ করা হবে।">{(rows) => (
          <><div className="cards four">{[...rows].sort(byOrder).slice(0, 4).map((t) => <Person key={t.id} t={t} />)}</div><More to="/people/teacher" /></>
        )}</Each>
      </Section>
      <Section title="সংবাদ এবং ইভেন্ট" tone="pale">
        <Each q={news} empty="এখনো কোনো সংবাদ নেই।">{(rows) => (
          <><div className="cards three">{[...rows].sort(byDate).slice(0, 3).map((n) => <NewsCard key={n.id} n={n} />)}</div><More to="/news" /></>
        )}</Each>
      </Section>
      <Section title="ফটো গ্যালারী">
        <Each q={gallery} empty="এখনো কোনো ছবি যোগ করা হয়নি।">{(rows) => (
          <><div className="photos">{[...rows].sort(byDate).slice(0, 8).map((p) => <Link key={p.id} to="/gallery"><img src={p.image} alt={p.title} loading="lazy" /></Link>)}</div><More to="/gallery" /></>
        )}</Each>
      </Section>
    </>
  );
}
