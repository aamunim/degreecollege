import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, NavLink, useLocation, useParams } from 'react-router-dom';
import { setPrefs, usePrefs } from '../lib/i18n';
import { store } from '../lib/store';
import type { Area, Col } from '../lib/types';
import { num, useCount, useDoc, useSession, useSettings } from '../lib/util';
import { Icon, Loading, Logo } from '../ui';
import { Admissions } from './Admissions';
import { Crud } from './Crud';
import { Dashboard } from './Dashboard';
import { Helplines } from './Helplines';
import { HomeEditor } from './HomeEditor';
import { can, Empty, Face, Feedback, I, isOwner, Me, type GlyphName } from './kit';
import { PadPage } from './Pad';
import { ActivityPage, Profile, Users } from './People';
import { Designs, Settings } from './Settings';
import { Gallery, Videos } from './Gallery';
import { SeoPage } from './Seo';
import { schemas } from './schema';
import { Slides, Staff } from './Staff';
import './admin.css';

type Section = { to: string; title: string; icon: GlyphName; need?: Area | 'owner'; tone: string; View: () => React.ReactNode };
const TONES: Record<Area, string> = { website: 'blue', admissions: 'maroon', students: 'teal' };
const crud = (col: Col): Section => { const s = schemas.find((x) => x.col === col)!; return { to: col, title: s.title, icon: s.icon, need: s.area, tone: TONES[s.area], View: () => <Crud key={col} schema={s} /> }; };
const groups: [string, Section[]][] = [
  ['', [{ to: '', title: 'ড্যাশবোর্ড', icon: 'home', tone: 'blue', View: Dashboard }, { to: 'admissions', title: 'ভর্তির আবেদন', icon: 'inbox', need: 'admissions', tone: 'maroon', View: Admissions }]],
  ['ওয়েবসাইট', [{ to: 'design', title: 'ওয়েবসাইট ডিজাইন', icon: 'site', need: 'owner', tone: TONES.website, View: Designs }, { to: 'home', title: 'হোম পাতা সাজান', icon: 'layout', need: 'owner', tone: TONES.website, View: HomeEditor }, { to: 'helpline', title: 'হেল্পলাইন', icon: 'chat', need: 'owner', tone: TONES.website, View: Helplines }, { to: 'seo', title: 'SEO', icon: 'search', need: 'website', tone: TONES.website, View: SeoPage }, { to: 'pad', title: 'কলেজের প্যাড', icon: 'print', need: 'owner', tone: TONES.website, View: PadPage }, { ...crud('slides'), View: Slides }, ...(['notices', 'news', 'events'] as const).map(crud), { to: 'gallery', title: 'ছবির গ্যালারি', icon: 'photo', need: 'website', tone: TONES.website, View: Gallery }, { ...crud('videos'), View: Videos }, { ...crud('teachers'), View: Staff }, ...(['courses', 'pages', 'routines', 'files'] as const).map(crud)]],
  ['শিক্ষার্থী', (['students', 'results', 'attendance', 'fees'] as const).map(crud)],
  ['সেটিংস', [{ to: 'settings', title: 'কলেজের তথ্য', icon: 'gear', need: 'owner', tone: 'gold', View: Settings }, { to: 'users', title: 'ইউজার', icon: 'shield', need: 'owner', tone: 'gold', View: Users },
    { to: 'activity', title: 'কার্যক্রম', icon: 'log', tone: 'gold', View: ActivityPage }, { to: 'profile', title: 'আমার প্রোফাইল', icon: 'person', tone: 'gold', View: Profile }]],
];
const MINI = 'college-admin-mini';
const readMini = () => { try { return localStorage.getItem(MINI) === '1'; } catch { return false; } };

export default function Admin() {
  const session = useSession();
  const admin = session?.role === 'admin';
  const mine = useDoc('admins', admin ? session.uid : '');
  const settings = useSettings();
  const section = useParams().section ?? '';
  const { pathname } = useLocation();
  const [menu, setMenu] = useState(false);
  const [mini, setMini] = useState(readMini);
  const found = groups.flatMap(([, s]) => s).find((s) => s.to === section);
  const title = found?.title ?? 'এডমিন প্যানেল';
  useEffect(() => { document.title = `${title} | এডমিন প্যানেল`; }, [title]);
  useEffect(() => { setMenu(false); }, [pathname]);

  if (session === undefined || (admin && !mine.data && !mine.error && mine.data !== null)) return <Loading />;
  if (!session) return <Navigate to="/login" replace />;
  if (!admin) return <Navigate to="/student" replace />;
  if (!mine.data) return <Empty text="আপনার এডমিন তথ্য আনা যায়নি।"><button className="btn" onClick={mine.reload}>আবার চেষ্টা করুন</button></Empty>;
  const me = mine.data;
  const allowed = (s: Section) => !s.need || can(me, s.need);
  const shrink = () => { setMini(!mini); try { localStorage.setItem(MINI, mini ? '0' : '1'); } catch { /* only for this visit */ } };

  return (
    <Me.Provider value={me}>
      <div className={`admin ${mini ? 'mini' : ''} ${menu ? 'menu-open' : ''}`}>
        <aside>
          <Link to="/admin" className="admin-top"><Logo /><span>এডমিন প্যানেল<small>{settings.name}</small></span></Link>
          <nav aria-label="এডমিন মেনু">{groups.map(([name, list]) => {
            const shown = list.filter(allowed);
            return shown.length > 0 && <div key={name}>{name && <h2>{name}</h2>}{shown.map((s) => <NavLink key={s.to} to={`/admin${s.to && `/${s.to}`}`} end title={mini ? s.title : undefined}><I n={s.icon} /><span>{s.title}</span></NavLink>)}</div>;
          })}</nav>
          <button className="shrink" onClick={shrink} aria-label={mini ? 'মেনু বড় করুন' : 'মেনু ছোট করুন'}><I n={mini ? 'next' : 'prev'} /><span>মেনু ছোট করুন</span></button>
        </aside>
        {menu && <button className="scrim" aria-label="মেনু বন্ধ করুন" onClick={() => setMenu(false)} />}
        <div className="panel">
          <header className="admin-head">
            <button className="icon-btn burger-btn" aria-label="মেনু" aria-expanded={menu} onClick={() => setMenu(!menu)}><I n="menu" /></button>
            <div className="where"><small>{groups.find(([, l]) => l.some((s) => s.to === section))?.[0] || 'এডমিন প্যানেল'}</small><h1>{title}</h1></div>
            <Tools watch={can(me, 'admissions')} name={me.name} photo={me.photo} role={isOwner(me) ? 'প্রধান এডমিন' : 'সহকারী এডমিন'} />
          </header>
          <main key={section} className={`tone-${found?.tone ?? 'blue'}`}>
            {store.demo && <p className="hint">ডেমো সংস্করণ: পরিবর্তন শুধু এই ব্রাউজারেই থাকে।</p>}
            {!found ? <Empty text="এই অংশটি নেই।" /> : !allowed(found) ? <Empty text="এই অংশে কাজ করার অনুমতি আপনার নেই। দরকার হলে প্রধান এডমিনকে জানান।" /> : <found.View />}
          </main>
          <footer className="admin-foot"><span>© {num(new Date().getFullYear())} {settings.name}</span><span><Link to="/">ওয়েবসাইট</Link>{isOwner(me) && <Link to="/admin/settings?tab=backup">ব্যাকআপ</Link>}<Link to="/admin/activity">কার্যক্রম</Link></span></footer>
        </div>
        <Feedback />
      </div>
    </Me.Provider>
  );
}

function Tools({ watch, name, photo, role }: { watch: boolean; name: string; photo?: string; role: string }) {
  const { dark } = usePrefs();
  const waiting = useCount('admissions', watch ? { where: ['status', 'pending'] } : null);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { if (e instanceof KeyboardEvent ? e.key === 'Escape' : !box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('click', away); document.addEventListener('keydown', away);
    return () => { document.removeEventListener('click', away); document.removeEventListener('keydown', away); };
  }, [open]);
  return <div className="head-tools">
    <Link className="icon-btn site-link" to="/" title="ওয়েবসাইট দেখুন"><I n="site" /><span>ওয়েবসাইট দেখুন</span></Link>
    {watch && <Link className="icon-btn" to="/admin/admissions" aria-label={`নতুন আবেদন: ${num(waiting ?? 0)}`} title="নতুন ভর্তির আবেদন"><I n="bell" />{Boolean(waiting) && <b className="badge">{num(waiting!)}</b>}</Link>}
    <button className="icon-btn" aria-label="ডার্ক মোড" title="ডার্ক মোড" aria-pressed={dark} onClick={() => setPrefs({ dark: !dark })}><Icon name={dark ? 'sun' : 'moon'} /></button>
    <div className="who" ref={box}>
      <button aria-expanded={open} aria-label="প্রোফাইল মেনু" onClick={() => setOpen(!open)}><Face src={photo} name={name} /><span>{name}<small>{role}</small></span><Icon name="down" size={16} /></button>
      {open && <div className="who-menu"><Link to="/admin/profile" onClick={() => setOpen(false)}><I n="person" size={18} /> আমার প্রোফাইল</Link><button onClick={() => store.logout()}><I n="out" size={18} /> লগআউট</button></div>}
    </div>
  </div>;
}
