import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { SECTIONS } from '../../api/_text.js';
import { local, t, tr } from '../lib/i18n';
import { isGold, useHome } from '../lib/home';
import { SCENE } from '../lib/scene';
import type { HomeButton, HomePart } from '../lib/types';
import { byOrder, en, keyOf, num, useList, useSettings } from '../lib/util';
import { Avatar, Drawing, Each, Hold, Icon, isIcon, type IconName } from '../ui';
import { Apply, Directory, Hero, Ticker, Title } from './Home';
import { Board, Moments, quote } from './HomeArch';
import { useHomeData } from './homeData';
import { heading, OwnPart, To } from './HomeParts';
import { Events, NewsCard, Panels, Person } from './Public';

type Hit = { label: string; kind: string; to: string; also?: string };
const flat = (x: string) => en(x).normalize('NFC').toLowerCase();

/** Looks through what the home page already knows; the last line goes on to search every notice. */
function Finder({ data }: { data: ReturnType<typeof useHomeData> }) {
  const [text, setText] = useState(''), [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const go = useNavigate();
  const pages = useList('pages').data ?? [], courses = useList('courses').data ?? [];
  useEffect(() => {
    const away = (e: Event) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, []);
  const wanted = flat(text).split(/\s+/).filter(Boolean);
  const known: Hit[] = !wanted.length ? [] : [
    { label: t('ভর্তির আবেদন'), kind: t('পাতা'), to: '/admission' }, { label: t('আবেদনের অবস্থা'), kind: t('পাতা'), to: '/admission#status' }, { label: tr('আমার ফলাফল'), kind: t('পাতা'), to: '/student' },
    ...Object.entries(SECTIONS).filter(([path]) => !['privacy', 'gallery/other', 'admission'].includes(path)).map(([path, [label]]) => ({ label: tr(label), also: label, kind: t('পাতা'), to: `/${path}` })),
    ...pages.map((p) => ({ label: local(p, 'title'), also: p.title, kind: t('পাতা'), to: `/page/${keyOf(p)}` })),
    ...courses.map((c) => ({ label: local(c, 'name'), also: c.name, kind: t('কোর্স'), to: '/courses' })),
    ...(data.all ?? []).map((n) => ({ label: local(n, 'title'), also: n.title, kind: t('নোটিশ'), to: `/notices/${keyOf(n)}` })),
  ];
  const hits = known.filter((h) => { const all = flat(`${h.label} ${h.also ?? ''}`); return wanted.every((w) => all.includes(w)); }).slice(0, 6);
  const every = `/notices?q=${encodeURIComponent(text.trim())}`;
  const submit = (e: FormEvent) => { e.preventDefault(); if (wanted.length) go(hits[0]?.to ?? every); };
  return <div className="finder-box" ref={box} onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false); }} onBlur={(e) => { if (e.relatedTarget && !box.current?.contains(e.relatedTarget)) setOpen(false); }}>
    <form role="search" onSubmit={submit}><input type="search" autoComplete="off" aria-label={t('ওয়েবসাইটে খুঁজুন')} placeholder={t('কী খুঁজছেন? যেমন: রুটিন')} value={text} onFocus={() => setOpen(true)} onChange={(e) => { setText(e.target.value); setOpen(true); }} />
      <button aria-label={t('খুঁজুন')}><Icon name="search" size={24} /></button></form>
    {open && wanted.length > 0 && <ul className="found">{hits.map((h) => <li key={h.to + h.label}><Link to={h.to}><b>{h.label}</b><small>{h.kind}</small></Link></li>)}
      <li><Link to={every}><b>{t('সব নোটিশে খুঁজুন')}</b><Icon name="arrow" size={18} /></Link></li></ul>}
    <p className="sr" role="status">{open && wanted.length > 0 ? `${num(hits.length)} ${t('টি মিলেছে')}` : ''}</p>
  </div>;
}
/** The shortcuts an admin arranges, as a line of buttons under the search. */
function Quick({ rows }: { rows: HomeButton[] }) {
  const open = useSettings().admissionOpen;
  if (!rows.length) return null;
  const gold = rows.find((b) => isGold(b, open));
  return <nav className="shortcuts" data-pick="buttons" aria-label={t('দ্রুত সেবা')}>{rows.map((b) => <To key={b.id} to={b.to} className={b === gold ? 'gold' : undefined}><Icon name={isIcon(b.icon) ? b.icon : 'arrow'} size={18} />{local(b, 'name')}</To>)}</nav>;
}

type Task = [icon: IconName, title: string, note: string, to: string];
const roles = (open: boolean): [string, IconName, Task[]][] => [
  [t('ভর্তি হতে চাই'), 'form', [['form', t('অনলাইনে আবেদন'), open ? t('ঘরে বসে ফরম পূরণ করুন') : t('আবেদন এখন বন্ধ'), '/admission'], ['search', t('আবেদনের অবস্থা'), t('ট্র্যাকিং কোড দিয়ে দেখুন'), '/admission#status'], ['book', t('কোর্সসমূহ'), t('কোন কোর্সে কী পড়বেন'), '/courses'], ['headset', t('ভর্তি নিয়ে প্রশ্ন'), t('কলেজে যোগাযোগ করুন'), '/contact']]],
  [t('শিক্ষার্থী'), 'book', [['award', tr('আমার ফলাফল'), t('রোল দিয়ে লগইন করুন'), '/student'], ['calendar', t('ক্লাস রুটিন'), t('দিন অনুযায়ী দেখুন'), '/routine'], ['exam', t('পরীক্ষার রুটিন'), t('সময়সূচী দেখুন'), '/files/exam'], ['folder', t('সিলেবাস'), t('ফাইল নামিয়ে নিন'), '/files/syllabus']]],
  [t('অভিভাবক'), 'person', [['bell', t('সকল নোটিশ'), t('ছুটি, পরীক্ষা ও সভা'), '/notices'], ['award', t('সন্তানের ফলাফল'), t('শিক্ষার্থীর লগইন দিয়ে দেখুন'), '/student'], ['person', t('শিক্ষকমন্ডলী'), t('নাম, পদবি ও বিভাগ'), '/people/teacher'], ['phone', t('যোগাযোগ'), t('ফোন ও ঠিকানা'), '/contact']]],
];
/** Who is asking decides which four things come first. */
function Roles({ part }: { part: HomePart }) {
  const [at, setAt] = useState(0);
  const list = roles(useSettings().admissionOpen), line = useRef<HTMLDivElement>(null);
  const keys = (e: KeyboardEvent) => {
    const to = { ArrowRight: at + 1, ArrowDown: at + 1, ArrowLeft: at + 2, ArrowUp: at + 2, Home: 0, End: 2 }[e.key];
    if (to === undefined) return;
    e.preventDefault(); setAt(to % 3); (line.current!.children[to % 3] as HTMLElement).focus();
  };
  return <section className="role-band"><div className="wrap">
    <div><h2>{heading(part, t('আপনি কে?'))}</h2><div className="roles" role="tablist" aria-label={t('আপনি কে?')} ref={line} onKeyDown={keys}>{list.map(([name, icon], k) => <button key={icon} role="tab" id={`role-${k}`} aria-controls="role-tasks" aria-selected={k === at} tabIndex={k === at ? 0 : -1} onClick={() => setAt(k)}><Icon name={icon} size={22} />{name}</button>)}</div></div>
    <div className="tasks" id="role-tasks" role="tabpanel" aria-labelledby={`role-${at}`}>{list[at][2].map(([icon, title, note, to]) => <Link key={title} to={to}><Icon name={icon} size={28} /><span><b>{title}</b><small>{note}</small></span><Icon name="arrow" /></Link>)}</div>
  </div></section>;
}

export function HomeRiver() {
  const s = useSettings();
  const home = useHome('river');
  const data = useHomeData(home.parts);
  const { part, latest, all, courses, teachers, news, events, waiting, lead, wall } = data;
  const dates = events.length > 0 && <div className="dates"><h3 className="sub">{t('আসন্ন অনুষ্ঠান')}</h3><Events rows={events} /></div>;
  const views: Record<string, (p: HomePart) => ReactNode> = {
    buttons: (p) => <Roles part={p} />,
    notices: (p) => <section className="section"><div className="wrap">
      <Title to="/notices" more={t('সকল নোটিশ')}>{heading(p, t('নোটিশ বোর্ড'))}</Title>
      <Each q={{ ...latest, data: all }} empty={t('এখনো কোনো নোটিশ নেই।')} hold={<Hold like="board" n={p.count || 6} />}>{(rows) => <Board rows={rows} count={p.count || 6} />}</Each>
      {!part('news') && dates}
    </div></section>,
    principal: (p) => <section className="message-band"><div className="wrap">
      <Avatar src={s.principalPhoto} name={local(s, 'principalName')} />
      <div><h2>{heading(p, t('অধ্যক্ষের বাণী'))}</h2><blockquote>{quote(local(s, 'principalMessage'))}</blockquote>
        <p><b>{local(s, 'principalName')}</b>{t('অধ্যক্ষ')}</p><Link className="btn plain" to="/principal">{t('পুরো বাণী পড়ুন')} <Icon name="arrow" size={18} /></Link></div>
    </div></section>,
    courses: (p) => <section className="section"><div className="wrap">
      <Title to="/courses">{heading(p, t('কোন কোর্সে পড়তে চান?'))}</Title>
      <Each q={courses} empty={t('কোর্সের তথ্য শীঘ্রই যোগ করা হবে।')} hold={<Hold like="door-row" n={3} />}>{(rows) => <Panels rows={[...rows].sort(byOrder)} />}</Each>
    </div></section>,
    apply: (p) => <Apply part={p} />,
    teachers: (p) => <section className="section"><div className="wrap">
      <Title to="/people/teacher" more={t('সকল শিক্ষক')}>{heading(p, t('আমাদের শিক্ষকমন্ডলী'))}</Title>
      <Each q={{ ...teachers, data: teachers.data?.filter((x) => x.kind === 'teacher') }} empty={t('শিক্ষকদের তথ্য শীঘ্রই যোগ করা হবে।')} hold={<Hold like="people" n={p.count || 4} />}>{(rows) => <div className="cards four">{rows.slice(0, p.count || 4).map((x) => <Person key={x.id} t={x} />)}</div>}</Each>
    </div></section>,
    news: (p) => <section className="section"><div className="wrap">
      <Title to="/news" more={t('সব সংবাদ')}>{heading(p, t('সংবাদ ও আয়োজন'))}</Title>
      <Each q={{ ...news, data: news.data?.slice(0, p.count || 3) }} empty={t('এখনো কোনো সংবাদ নেই।')} hold={<Hold like="news" n={p.count || 3} />}>{(rows) => <div className="news-grid">{rows.map((n) => <NewsCard key={n.id} n={n} />)}</div>}</Each>
      {dates}
    </div></section>,
    gallery: (p) => (waiting || wall.length > 0) && <section className="section moments"><div className="wrap">
      <div className="title"><h2>{heading(p, t('কলেজের মুহূর্ত'))}</h2><span><Link to="/gallery">{t('সব ছবি')} <Icon name="arrow" size={17} /></Link>{lead && <Link to="/videos">{t('সব ভিডিও')} <Icon name="arrow" size={17} /></Link>}</span></div>
      {waiting ? <Hold like="wall" n={4} /> : <Moments items={wall} />}
    </div></section>,
    corner: (p) => <Directory part={p} />,
  };
  const start = <><Finder data={data} />{part('buttons') && <Quick rows={home.buttons} />}</>;
  return <>
    {s.riverHero === 'slides' ? <><Hero /><div className="river-start"><div className="wrap">{start}</div></div></>
      : <section className="river"><Drawing svg={SCENE} /><div className="wrap"><h1>{local(s, 'tagline') || local(s, 'name')}</h1><p>{t('নোটিশ, ফলাফল, রুটিন, ভর্তি: যা দরকার লিখে খুঁজুন।')}</p>{start}</div></section>}
    {home.ticker && <Ticker rows={all?.slice(0, 6)} />}
    {home.parts.map((p) => <div key={p.id} data-part={p.id}>{p.own ? <OwnPart part={p} /> : views[p.id](p)}</div>)}
  </>;
}
