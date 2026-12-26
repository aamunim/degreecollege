import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { activeLang, local, setPrefs, SIZES, t, usePrefs } from './lib/i18n';
import { useDesign, useTrial } from './lib/design';
import { servedTitle } from './lib/seo';
import { store } from './lib/store';
import { num, fmtDate, byOrder, dialable, today, useList, useSession, useSettings, weekday, whatsappLink, keyOf } from './lib/util';
import { Arcade, Icon, Loading, Logo, type IconName } from './ui';

type Item = { label: string; to: string };
type Entry = Item | { label: string; items: Item[] };

export function Layout() {
  const s = useSettings();
  const session = useSession();
  const design = useDesign(), trial = useTrial();
  const location = useLocation();
  const pages = [...(useList('pages').data ?? [])].sort(byOrder);
  const courses = [...(useList('courses').data ?? [])].sort(byOrder);
  const [menu, setMenu] = useState(false);
  const [open, setOpen] = useState('');
  const [sheet, setSheet] = useState(false);
  const nav = useRef<HTMLElement>(null);
  // Once the header has scrolled away, the menu bar carries the logo.
  const head = useRef<HTMLElement>(null);
  const [past, setPast] = useState(false);
  useEffect(() => { const eye = new IntersectionObserver((seen) => setPast(!seen[seen.length - 1].isIntersecting)); eye.observe(head.current!); return () => eye.disconnect(); }, []);

  useEffect(() => { setMenu(false); setOpen(''); setSheet(false); }, [location]);
  useLayoutEffect(() => {
    if (design) document.documentElement.dataset.design = design;
    return () => { delete document.documentElement.dataset.design; };
  }, [design]);
  // Every other page names itself in PageFrame.
  useEffect(() => { if (location.pathname === '/') document.title = servedTitle('/') ?? local(s, 'name'); }, [location.pathname, s.name, s.nameEn]);
  useEffect(() => {
    const away = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !nav.current?.contains(e.target as Node)) setOpen('');
    };
    document.addEventListener('click', away);
    document.addEventListener('keydown', away);
    return () => { document.removeEventListener('click', away); document.removeEventListener('keydown', away); };
  }, []);

  const group = (g: string) => pages.filter((p) => p.group === g).map((p) => ({ label: local(p, 'title'), to: `/page/${keyOf(p)}` }));
  const clubs = group('club');
  const entries: Entry[] = [
    { label: t('হোম'), to: '/' },
    { label: t('প্রতিষ্ঠান সম্পর্কে'), items: [...group('about'), { label: t('অধ্যক্ষের বাণী'), to: '/principal' }, { label: t('যোগাযোগ'), to: '/contact' }] },
    { label: t('এডমিনিস্ট্রেশন'), items: [
      { label: t('শিক্ষকমন্ডলী'), to: '/people/teacher' }, { label: t('আমাদের কর্মীরা'), to: '/people/staff' },
      { label: t('অবসরপ্রাপ্ত শিক্ষকমন্ডলী'), to: '/people/retired' }] },
    { label: t('নোটিশ'), items: [{ label: t('সকল নোটিশ'), to: '/notices' },
      ...courses.map((c) => ({ label: `${local(c, 'name')} ${t('নোটিশ')}`, to: `/notices?category=${encodeURIComponent(c.name)}` }))] },
    { label: t('একাডেমিক কর্নার'), items: [
      { label: t('কোর্সসমূহ'), to: '/courses' }, { label: t('সিলেবাস'), to: '/files/syllabus' }, { label: t('ক্লাস রুটিন'), to: '/routine' },
      { label: t('পরীক্ষার রুটিন'), to: '/files/exam' }, { label: t('পরীক্ষার ফলাফল'), to: '/files/result' }, { label: t('ফর্ম ও ফাইল'), to: '/files/form' }] },
    { label: t('সংবাদ'), to: '/news' },
    ...(clubs.length ? [{ label: t('ক্লাব ও সংগঠন'), items: clubs }] : []),
    { label: t('গ্যালারী'), items: [{ label: t('ফটো গ্যালারী'), to: '/gallery' }, { label: t('ভিডিও গ্যালারি'), to: '/videos' }] },
    { label: t('ভর্তি'), to: '/admission' },
  ];
  const account = session ? { label: session.role === 'admin' ? t('এডমিন প্যানেল') : t('আমার পাতা'), to: `/${session.role}` } : { label: t('লগইন'), to: '/login' };
  const facts = [s.established && `${t('স্থাপিত')}: ${num(s.established)}`, s.eiin && `EIIN: ${num(s.eiin)}`, s.address && local(s, 'address')].filter(Boolean).join(', ');

  return (
    <>
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus(); }}>{t('মূল অংশে যান')}</a>
      {trial && <p className="trial" role="status">{t('ডিজাইনটি শুধু আপনি দেখছেন।')} <Link to="/admin/design">{t('এডমিন প্যানেলে ফিরুন')}</Link></p>}
      {store.demo && <p className="demo">{t('ডেমো সংস্করণ: তথ্যগুলো নমুনা, আর পরিবর্তন শুধু এই ব্রাউজারেই থাকে।')}</p>}
      {s.alertOn && s.alertText && <p className="alert-bar" role="alert"><b>{t('জরুরি')}</b> {activeLang() === 'en' && s.alertTextEn ? s.alertTextEn : s.alertText}</p>}
      <div className="topline"><div className="wrap">
        <span className="topline-date">{weekday()}, {fmtDate(today())}</span>
        <span className="topline-contact">{s.phone && <a href={`tel:${s.phone}`}><Icon name="phone" size={15} /> {s.phone}</a>}{s.email && <a href={`mailto:${s.email}`}><Icon name="mail" size={15} /> {s.email}</a>}</span>
        <Controls />
        <Link to={account.to}><Icon name="person" size={16} /> {account.label}</Link>
      </div></div>
      <header className="masthead" ref={head}><div className="wrap">
        <Link to="/" className="brand"><Logo /><span><strong>{local(s, 'name')}</strong>{s.nameEn && (activeLang() === 'en' ? <em lang="bn">{s.name}</em> : <em lang="en">{s.nameEn}</em>)}{facts && <small>{facts}</small>}</span></Link>
        <Link to="/admission" className="btn gold">{t('ভর্তির আবেদন')}{' '}<Icon name="arrow" size={18} /></Link>
      </div></header>
      <nav className={`nav${past ? ' past' : ''}`} ref={nav} aria-label={t('প্রধান মেনু')}>
        <div className="wrap">
          <button className="burger" aria-expanded={menu} onClick={() => setMenu(!menu)}><Icon name={menu ? 'close' : 'menu'} />{' '}{t('মেনু')}</button>
          <Link to="/" className="nav-brand" aria-label={t('হোম')}><b>{local(s, 'name')}</b><Logo /></Link>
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
      {/* Until the design is known the page stays out of sight, but already fetches what it needs. */}
      {!design && <Loading />}
      <main id="main" tabIndex={-1} hidden={!design}><Outlet /></main>
      <footer className="footer"><Arcade />
        <div className="wrap footer-grid">
          <div><Logo /><p>{local(s, 'name')}</p></div>
          <div><h3>{t('যোগাযোগ')}</h3><ContactLines /></div>
          <div><h3>{t('প্রতিষ্ঠান')}</h3><Link to="/page/history">{t('প্রতিষ্ঠানের ইতিহাস')}</Link><Link to="/people/teacher">{t('শিক্ষকমন্ডলী')}</Link><Link to="/news">{t('সংবাদ এবং ইভেন্ট')}</Link><Link to="/gallery">{t('ফটো গ্যালারী')}</Link><Link to="/videos">{t('ভিডিও গ্যালারি')}</Link></div>
          <div><h3>{t('একাডেমিক')}</h3><Link to="/notices">{t('নোটিশ')}</Link><Link to="/admission">{t('ভর্তির আবেদন')}</Link><Link to="/files/syllabus">{t('সিলেবাস')}</Link><Link to="/routine">{t('ক্লাস রুটিন')}</Link></div>
        </div>
        <div className="wrap copyright">© {num(new Date().getFullYear())} {local(s, 'name')}{t('। সর্বস্বত্ব সংরক্ষিত।')}{' '}<Link to="/privacy">{t('গোপনীয়তা নীতি')}</Link></div>
      </footer>
      <Floating />
      {design === 'arch' && <BottomBar more={() => setSheet(true)} open={sheet} />}
      {design === 'arch' && sheet && <Sheet entries={entries.filter((e) => !('to' in e) || !['/', '/admission'].includes(e.to))} account={account} close={() => setSheet(false)} />}
    </>
  );
}

export function ContactLines() {
  const s = useSettings();
  const site = (href: string | undefined, name: string) => href && <a href={href} target="_blank" rel="noreferrer"><Icon name="arrow" size={16} /> {name}</a>;
  if (!s.phone && !s.email && !s.address) return <p>{t('যোগাযোগের তথ্য শীঘ্রই যোগ করা হবে।')}</p>;
  return (
    <div className="contact-lines">
      {s.phone && <a href={`tel:${s.phone}`}><Icon name="phone" size={16} /> {s.phone}</a>}
      {s.email && <a href={`mailto:${s.email}`}><Icon name="mail" size={16} /> {s.email}</a>}
      {s.address && <span><Icon name="pin" size={16} /> {local(s, 'address')}</span>}
      {site(s.map, t('ম্যাপে দেখুন'))}{site(s.facebook, 'Facebook')}{site(s.youtube, 'YouTube')}
    </div>
  );
}

/** Language, text size and dark mode. */
function Controls() {
  const { lang, dark, size } = usePrefs();
  return (
    <span className="controls">
      <button lang={lang === 'bn' ? 'en' : 'bn'} onClick={() => setPrefs({ lang: lang === 'bn' ? 'en' : 'bn' })}>{lang === 'bn' ? 'English' : 'বাংলা'}</button>
      <button aria-label={t('লেখা ছোট করুন')} title={t('লেখা ছোট করুন')} disabled={size === 0} onClick={() => setPrefs({ size: size - 1 })}>{lang === 'bn' ? 'অ' : 'A'}−</button>
      <button className="bigger" aria-label={t('লেখা বড় করুন')} title={t('লেখা বড় করুন')} disabled={size === SIZES.length - 1} onClick={() => setPrefs({ size: size + 1 })}>{lang === 'bn' ? 'অ' : 'A'}+</button>
      <button aria-label={t('ডার্ক মোড')} title={t('ডার্ক মোড')} aria-pressed={dark} onClick={() => setPrefs({ dark: !dark })}><Icon name={dark ? 'sun' : 'moon'} size={18} /></button>
    </span>
  );
}

/** Phones: the four places people come for, always under the thumb. */
function BottomBar({ more, open }: { more: () => void; open: boolean }) {
  const item = (to: string, label: string, icon: IconName, name = '') => <NavLink to={to} end={to === '/'} className={({ isActive }) => `${name} ${isActive ? 'active' : ''}`}><span><Icon name={icon} size={24} /></span>{label}</NavLink>;
  return <nav className="bottom-bar" aria-label={t('দ্রুত মেনু')}>{item('/', t('হোম'), 'home')}{item('/notices', t('নোটিশ'), 'bell')}{item('/admission', t('ভর্তি'), 'form', 'main')}{item('/routine', t('রুটিন'), 'calendar')}
    <button aria-expanded={open} onClick={more}><span><Icon name="more" size={24} /></span>{t('আরও')}</button></nav>;
}
function Sheet({ entries, account, close }: { entries: Entry[]; account: Item; close: () => void }) {
  const box = useRef<HTMLDialogElement>(null);
  const s = useSettings();
  const call = dialable(s.phone), chat = whatsappLink(s.whatsapp);
  useEffect(() => { box.current?.showModal(); }, []);
  return <dialog className="sheet" ref={box} aria-label={t('মেনু')} onClose={close} onClick={(e) => { if (e.target === box.current) close(); }}><div>
    <header><b>{t('মেনু')}</b><button aria-label={t('বন্ধ করুন')} onClick={close}><Icon name="close" /></button></header>
    {(call || chat) && <p className="reach">{call && <a href={`tel:${call}`}><Icon name="phone" /> {t('কল করুন')}</a>}{chat && <a className="chat" href={chat} target="_blank" rel="noreferrer">WhatsApp</a>}</p>}
    {entries.map((e) => 'to' in e ? <Link key={e.label} className="single" to={e.to}>{e.label} <Icon name="arrow" size={18} /></Link>
      : <details key={e.label} name="sheet"><summary>{e.label} <Icon name="down" size={18} /></summary><ul>{e.items.map((i) => <li key={i.to}><Link to={i.to}>{i.label}</Link></li>)}</ul></details>)}
    <Link className="single" to={account.to}>{account.label} <Icon name="person" size={18} /></Link></div></dialog>;
}

/** Call and WhatsApp. Placeholder numbers show only in the demo, where they explain themselves. */
function Floating() {
  const s = useSettings();
  const call = dialable(s.phone) && `tel:${dialable(s.phone)}`;
  const chat = whatsappLink(s.whatsapp);
  // On phones they step aside while the reader moves down, and return on the way up.
  const [away, setAway] = useState(false);
  const [top, setTop] = useState(true);
  const home = useLocation().pathname === '/';
  useEffect(() => {
    let last = window.scrollY;
    const on = () => { const y = window.scrollY; setTop(y < 40); if (Math.abs(y - last) > 8) { setAway(y > last && y > 200); last = y; } };
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  const link = (href: string, name: string, label: string, icon: React.ReactNode) =>
    href ? <a className={name} href={href} aria-label={label} title={label} {...(name === 'chat' && { target: '_blank', rel: 'noreferrer' })}>{icon}</a>
      : store.demo && <button className={name} aria-label={label} title={label} onClick={() => alert(t('এডমিন প্যানেল থেকে আসল নম্বর বসালে বাটনটি চালু হবে।'))}>{icon}</button>;
  return (
    <div className={`floating ${away ? 'away' : ''} ${home && top ? 'on-picture' : ''}`}>
      {link(chat, 'chat', t('WhatsApp-এ লিখুন'), <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" /></svg>)}
      {link(call, 'call', t('কল করুন'), <Icon name="phone" size={25} />)}
    </div>
  );
}
