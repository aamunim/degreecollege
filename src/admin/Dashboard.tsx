import { useState } from 'react';
import { Link } from 'react-router-dom';
import { portraits } from '../lib/samples';
import { defaultSettings, starter } from '../lib/seed';
import { store } from '../lib/store';
import type { Col } from '../lib/types';
import { dialable, fmtDate, num, refresh, STATUS, today, useCount, useDoc, useList, useSettings, weekday } from '../lib/util';
import { can, CountUp, Face, I, log, Skeleton, useMe, type GlyphName } from './kit';
import { Feed } from './People';

const greeting = () => { const h = new Date().getHours(); return h < 5 ? 'শুভ রাত্রি' : h < 12 ? 'শুভ সকাল' : h < 16 ? 'শুভ দুপুর' : h < 19 ? 'শুভ বিকেল' : 'শুভ সন্ধ্যা'; };

export function Dashboard() {
  const me = useMe();
  const site = can(me, 'website'), adm = can(me, 'admissions'), stu = can(me, 'students'), owner = can(me, 'owner');
  const setup = useDoc('settings', 'site');
  const waiting = useCount('admissions', adm ? { where: ['status', 'pending'] } : null);
  const students = useCount('students', stu ? undefined : null);
  const unpaid = useCount('fees', stu ? { where: ['paid', false] } : null);
  const notices = useCount('notices', site ? undefined : null);
  const teachers = useCount('teachers', site ? { where: ['kind', 'teacher'] } : null);
  const photos = useCount('gallery', site ? undefined : null);
  const tiles: [boolean, string, number | undefined, string, GlyphName, string][] = [
    [adm, 'নতুন ভর্তির আবেদন', waiting, 'admissions', 'inbox', 'maroon'], [stu, 'মোট শিক্ষার্থী', students, 'students', 'cap', 'teal'], [stu, 'বকেয়া ফি', unpaid, 'fees', 'money', 'gold'],
    [site, 'মোট নোটিশ', notices, 'notices', 'bell', 'blue'], [site, 'শিক্ষক', teachers, 'teachers', 'people', 'teal'], [site, 'গ্যালারির ছবি', photos, 'gallery', 'photo', 'maroon']];
  const quick: [boolean, string, string, GlyphName, boolean][] = [
    [site, 'নোটিশ দিন', 'notices', 'bell', true], [site, 'সংবাদ লিখুন', 'news', 'news', true], [site, 'ছবির অ্যালবাম', 'gallery', 'photo', false], [site, 'ভিডিও দিন', 'videos', 'video', true], [stu, 'শিক্ষার্থী যোগ', 'students', 'cap', true],
    [stu, 'ফি যোগ', 'fees', 'money', true], [owner, 'জরুরি ঘোষণা', 'settings?tab=alert', 'alert', false]];
  return <>
    <section className="hero-card"><div><p>{weekday()}, {fmtDate(today())}</p><h2>{greeting()}, {me.name || 'এডমিন'}</h2>
      <p>{waiting ? `${num(waiting)}টি ভর্তির আবেদন আপনার সিদ্ধান্তের অপেক্ষায়।` : 'আজ কী হালনাগাদ করবেন, নিচ থেকে বেছে নিন।'}</p></div></section>
    {owner && setup.data === null && <Starter />}
    <nav className="quick" aria-label="দ্রুত কাজ">{quick.filter(([on]) => on).map(([, l, to, icon, form]) => <Link key={to} to={`/admin/${to}`} state={form ? { create: {} } : null}><I n={icon} size={22} />{l}</Link>)}</nav>
    <div className="tiles">{tiles.filter(([on]) => on).map(([, l, n, to, icon, tone], k) => <Link key={to} to={`/admin/${to}`} className={tone} style={{ '--i': k } as React.CSSProperties}><span className="tile-icon"><I n={icon} size={24} /></span><b><CountUp n={n} /></b>{l}</Link>)}</div>
    <div className="split">
      <div className="stack">{adm && <AdmissionSummary waiting={waiting} />}{site && <TopNotices />}</div>
      <div className="stack">{owner && <Readiness />}<section className="box"><div className="box-head"><h2>সাম্প্রতিক কার্যক্রম</h2><Link to="/admin/activity">সব দেখুন</Link></div><Feed max={6} /></section></div>
    </div>
  </>;
}

function Starter() {
  const me = useMe();
  const [step, setStep] = useState('');
  const [failed, setFailed] = useState(false);
  const fill = async () => {
    setFailed(false);
    try {
      // Settings last: its absence is what keeps this button available after a partial failure.
      const order = ['courses', 'pages', 'notices', 'news', 'teachers', 'routines', 'albums', 'gallery', 'slides', 'settings'] as const;
      for (const [k, col] of order.entries()) { setStep(`${num(k + 1)}/${num(order.length)} বসানো হচ্ছে…`); await store.saveMany(col, starter[col] as never); refresh(col as Col); }
      log(me, 'add', 'নমুনা তথ্য বসানো হয়েছে');
    } catch { setFailed(true); }
    setStep('');
  };
  return <section className="box starter"><I n="site" size={36} /><div><h2>শুরু করুন</h2><p>ডেটাবেস এখনো খালি। এক ক্লিকে নমুনা তথ্য (পাতা, কোর্স, নোটিশ, সংবাদ, শিক্ষক, রুটিন) বসিয়ে নিন, পরে সম্পাদনা করতে পারবেন।</p>{failed && <p className="error" role="alert">বসানো যায়নি। আবার চেষ্টা করুন।</p>}</div><button className="btn gold" disabled={Boolean(step)} onClick={fill}>{step || 'নমুনা তথ্য বসান'}</button></section>;
}

function AdmissionSummary({ waiting }: { waiting?: number }) {
  const approved = useCount('admissions', { where: ['status', 'approved'] }), rejected = useCount('admissions', { where: ['status', 'rejected'] });
  const latest = useList('admissions', { where: ['status', 'pending'], limit: 5 }).data;
  const parts = [['approved', approved], ['pending', waiting], ['rejected', rejected]] as const;
  const total = parts.reduce((t, [, n]) => t + (n ?? 0), 0);
  return <section className="box"><div className="box-head"><h2>ভর্তির আবেদন</h2><Link to="/admin/admissions">সব দেখুন</Link></div>
    <p className="muted">মোট {num(total)}টি আবেদন</p>
    {total > 0 && <div className="split-bar" aria-hidden="true">{parts.map(([s, n]) => n ? <span key={s} className={s} style={{ flexGrow: n }} title={`${STATUS[s]}: ${num(n)}টি (${num(Math.round((n / total) * 100))}%)`} /> : null)}</div>}
    <ul className="legend">{parts.map(([s, n]) => <li key={s}><i className={s} />{STATUS[s]} <b>{n === undefined ? '…' : num(n)}</b></li>)}</ul>
    {latest && latest.length > 0 && <ul className="lines">{latest.map((a) => <li key={a.id}><Face src={a.photo} name={a.name} size={38} /><span>{a.name}<small>{a.program}</small></span><small>{fmtDate(a.createdAt)}</small></li>)}</ul>}
  </section>;
}

function TopNotices() {
  const rows = useList('notices', { sort: ['views', 'desc'], limit: 5 }).data?.filter((n) => n.views);
  const max = Math.max(1, ...(rows ?? []).map((n) => n.views ?? 0));
  return <section className="box"><div className="box-head"><h2>সবচেয়ে বেশি দেখা নোটিশ</h2><Link to="/admin/notices">সব নোটিশ</Link></div>
    {!rows ? <Skeleton rows={4} /> : !rows.length ? <p className="muted">দর্শকেরা নোটিশ খুললে এখানে হিসাব দেখা যাবে।</p>
      : <ol className="bars">{rows.map((n, k) => <li key={n.id} title={`${n.title}: ${num(n.views!)} বার দেখা হয়েছে`} style={{ '--i': k } as React.CSSProperties}><span>{n.title}</span><b>{num(n.views!)}</b><i style={{ width: `${(n.views! / max) * 100}%` }} /></li>)}</ol>}
  </section>;
}

/** What still shows sample or missing information to visitors. */
function Readiness() {
  const s = useSettings();
  const slides = useList('slides').data;
  const steps: [string, boolean, string][] = [
    ['ফোন নম্বর', Boolean(dialable(s.phone)), 'settings?tab=contact'], ['WhatsApp নম্বর', Boolean(dialable(s.whatsapp)), 'settings?tab=contact'],
    ['কলেজের ঠিকানা', Boolean(s.address) && s.address !== defaultSettings.address, 'settings?tab=contact'], ['EIIN ও স্থাপনের সাল', /\d/.test(s.eiin) && /\d/.test(s.established), 'settings'],
    ['কলেজের লোগো', Boolean(s.logo), 'settings'], ['অধ্যক্ষের নাম ও ছবি', s.principalName !== defaultSettings.principalName && Boolean(s.principalPhoto) && s.principalPhoto !== portraits[0], 'settings?tab=principal'],
    ['কলেজের আসল স্লাইডার ছবি', Boolean(slides?.some((x) => x.photoId)), 'slides']];
  const done = steps.filter(([, ok]) => ok).length;
  return <section className="box"><div className="box-head"><h2>সাইট কতটা প্রস্তুত</h2><b>{num(done)}/{num(steps.length)}</b></div>
    <div className="meter" role="progressbar" aria-label="সাইট কতটা প্রস্তুত" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={done}><span style={{ width: `${(done / steps.length) * 100}%` }} /></div>
    <ul className="todo">{steps.map(([l, ok, to]) => <li key={l} className={ok ? 'done' : ''}><i>{ok && <I n="check" size={15} />}</i>{ok ? <span>{l}</span> : <Link to={`/admin/${to}`}>{l} দিন</Link>}</li>)}</ul></section>;
}
