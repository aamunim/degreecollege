import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { store } from './lib/store';
import { bn, bnDate, byOrder, today, useList, useSession, useSettings, weekday } from './lib/util';
import { Arcade, Icon, Logo } from './ui';

type Item = { label: string; to: string };
type Entry = Item | { label: string; items: Item[] };

export function Layout() {
  const s = useSettings();
  const session = useSession();
  const location = useLocation();
  const pages = [...(useList('pages').data ?? [])].sort(byOrder);
  const courses = [...(useList('courses').data ?? [])].sort(byOrder);
  const [menu, setMenu] = useState(false);
  const [open, setOpen] = useState('');
  const nav = useRef<HTMLElement>(null);

  useEffect(() => { setMenu(false); setOpen(''); }, [location]);
  useEffect(() => { document.title = s.name; }, [s.name]);
  useEffect(() => {
    const away = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !nav.current?.contains(e.target as Node)) setOpen('');
    };
    document.addEventListener('click', away);
    document.addEventListener('keydown', away);
    return () => { document.removeEventListener('click', away); document.removeEventListener('keydown', away); };
  }, []);

  const group = (g: string) => pages.filter((p) => p.group === g).map((p) => ({ label: p.title, to: `/page/${p.id}` }));
  const clubs = group('club');
  const entries: Entry[] = [
    { label: 'হোম', to: '/' },
    { label: 'প্রতিষ্ঠান সম্পর্কে', items: [...group('about'), { label: 'অধ্যক্ষের বাণী', to: '/principal' }, { label: 'যোগাযোগ', to: '/contact' }] },
    { label: 'এডমিনিস্ট্রেশন', items: [
      { label: 'শিক্ষকমন্ডলী', to: '/people/teacher' }, { label: 'আমাদের কর্মীরা', to: '/people/staff' },
      { label: 'অবসরপ্রাপ্ত শিক্ষকমন্ডলী', to: '/people/retired' }] },
    { label: 'নোটিশ', items: [{ label: 'সকল নোটিশ', to: '/notices' },
      ...courses.map((c) => ({ label: `${c.name} নোটিশ`, to: `/notices?category=${encodeURIComponent(c.name)}` }))] },
    { label: 'একাডেমিক কর্নার', items: [
      { label: 'কোর্সসমূহ', to: '/courses' }, { label: 'সিলেবাস', to: '/files/syllabus' }, { label: 'ক্লাস রুটিন', to: '/routine' },
      { label: 'পরীক্ষার রুটিন', to: '/files/exam' }, { label: 'পরীক্ষার ফলাফল', to: '/files/result' }, { label: 'ফর্ম ও ফাইল', to: '/files/form' }] },
    { label: 'সংবাদ', to: '/news' },
    ...(clubs.length ? [{ label: 'ক্লাব ও সংগঠন', items: clubs }] : []),
    { label: 'গ্যালারী', to: '/gallery' },
    { label: 'ভর্তি', to: '/admission' },
  ];
  const account = session ? { label: session.role === 'admin' ? 'এডমিন প্যানেল' : 'আমার পাতা', to: `/${session.role}` } : { label: 'লগইন', to: '/login' };
  const facts = [s.established && `স্থাপিত: ${bn(s.established)}`, s.eiin && `EIIN: ${bn(s.eiin)}`, s.address].filter(Boolean).join(', ');

  return (
    <>
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus(); }}>মূল অংশে যান</a>
      {store.demo && <p className="demo">ডেমো সংস্করণ: তথ্যগুলো নমুনা, আর পরিবর্তন শুধু এই ব্রাউজারেই থাকে।</p>}
      <div className="topline"><div className="wrap">
        <span>{weekday()}, {bnDate(today())}</span>
        <span className="topline-contact">{s.phone && <a href={`tel:${s.phone}`}><Icon name="phone" size={15} /> {s.phone}</a>}{s.email && <a href={`mailto:${s.email}`}><Icon name="mail" size={15} /> {s.email}</a>}</span>
        <Link to={account.to}><Icon name="person" size={16} /> {account.label}</Link>
      </div></div>
      <header className="masthead"><div className="wrap">
        <Link to="/" className="brand"><Logo /><span><strong>{s.name}</strong><em lang="en">{s.nameEn}</em>{facts && <small>{facts}</small>}</span></Link>
        <Link to="/admission" className="btn gold">ভর্তির আবেদন <Icon name="arrow" size={18} /></Link>
      </div></header>
      <nav className="nav" ref={nav} aria-label="প্রধান মেনু">
        <div className="wrap">
          <button className="burger" aria-expanded={menu} onClick={() => setMenu(!menu)}><Icon name={menu ? 'close' : 'menu'} /> মেনু</button>
          <ul className={menu ? 'open' : ''}>
            {entries.map((e) => 'to' in e
              ? <li key={e.label}><NavLink to={e.to} end>{e.label}</NavLink></li>
              : (
                <li key={e.label} className={open === e.label ? 'expanded' : ''}>
                  <button aria-expanded={open === e.label} onClick={() => setOpen(open === e.label ? '' : e.label)}>{e.label} <Icon name="down" size={14} /></button>
                  <ul>{e.items.map((i) => <li key={i.to}><Link to={i.to}>{i.label}</Link></li>)}</ul>
                </li>
              ))}
          </ul>
        </div>
      </nav>
      <main id="main" tabIndex={-1}><Outlet /></main>
      <footer className="footer"><Arcade />
        <div className="wrap footer-grid">
          <div><Logo /><p>{s.name}</p></div>
          <div><h3>যোগাযোগ</h3><ContactLines /></div>
          <div><h3>প্রতিষ্ঠান</h3><Link to="/page/history">প্রতিষ্ঠানের ইতিহাস</Link><Link to="/people/teacher">শিক্ষকমন্ডলী</Link><Link to="/news">সংবাদ এবং ইভেন্ট</Link><Link to="/gallery">ফটো গ্যালারী</Link></div>
          <div><h3>একাডেমিক</h3><Link to="/notices">নোটিশ</Link><Link to="/admission">ভর্তির আবেদন</Link><Link to="/files/syllabus">সিলেবাস</Link><Link to="/routine">ক্লাস রুটিন</Link></div>
        </div>
        <div className="wrap copyright">© {bn(new Date().getFullYear())} {s.name}। সর্বস্বত্ব সংরক্ষিত।</div>
      </footer>
    </>
  );
}

export function ContactLines() {
  const s = useSettings();
  if (!s.phone && !s.email && !s.address) return <p>যোগাযোগের তথ্য শীঘ্রই যোগ করা হবে।</p>;
  return (
    <div className="contact-lines">
      {s.phone && <a href={`tel:${s.phone}`}><Icon name="phone" size={16} /> {s.phone}</a>}
      {s.email && <a href={`mailto:${s.email}`}><Icon name="mail" size={16} /> {s.email}</a>}
      {s.address && <span><Icon name="pin" size={16} /> {s.address}</span>}
    </div>
  );
}
