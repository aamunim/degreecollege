import { Navigate } from 'react-router-dom';
import { t, tr } from '../lib/i18n';
import { store, type Filter } from '../lib/store';
import { num, fmtDate, useDoc, useList, useSession } from '../lib/util';
import { Each, Loading, PageFrame } from '../ui';

export function Student() {
  const session = useSession();
  if (session === undefined) return <Loading />;
  if (!session) return <Navigate to="/login" replace />;
  if (session.role === 'admin') return <Navigate to="/admin" replace />;
  return <Dashboard uid={session.uid} />;
}

function Dashboard({ uid }: { uid: string }) {
  const mine: Filter = { where: ['studentUid', uid] };
  const me = useDoc('students', uid);
  const results = useList('results', mine), attendance = useList('attendance', mine);
  const fees = useList('fees', mine);
  if (me.data === undefined && !me.error) return <Loading />;
  const logout = <button className="btn plain" onClick={() => store.logout()}>{t('লগআউট')}</button>;
  if (!me.data) return <PageFrame title={t('আমার পাতা')}><p>{t('আপনার শিক্ষার্থী তথ্য পাওয়া যায়নি। কলেজ অফিসে যোগাযোগ করুন।')}</p>{logout}</PageFrame>;
  return (
    <PageFrame title={tr(me.data.name)}>
      <div className="profile"><p>{t('রোল:')}{' '}<b>{num(me.data.roll)}</b></p><p>{t('কোর্স:')}{' '}<b>{tr(me.data.program)}</b></p><p>{t('সেশন:')}{' '}<b>{num(me.data.session)}</b></p>{logout}</div>
      <div className="stack">
        <section><h2>{t('ফি')}</h2><p className="muted">{t('ফি কলেজ অফিসে জমা দিন।')}</p><Each q={fees} empty={t('কোনো ফি নেই।')}>{(rows) => <ul className="fees">{[...rows].sort((a, b) => b.dueDate.localeCompare(a.dueDate)).map((f) => (
          <li key={f.id} className="box row"><div><b>{tr(f.title)}</b><small>{t('শেষ তারিখ:')}{' '}{fmtDate(f.dueDate)}</small></div><strong>{num(f.amount)}{' '}{t('টাকা')}</strong>
            <span className={`tag ${f.paid ? 'approved' : 'pending'}`}>{f.paid ? t('পরিশোধিত') : t('বকেয়া')}</span></li>
        ))}</ul>}</Each></section>
        <section><h2>{t('ফলাফল')}</h2><Each q={results} empty={t('এখনো কোনো ফলাফল প্রকাশ হয়নি।')}>{(rows) => rows.map((r) => (
          <div key={r.id} className="box"><div className="row"><b>{tr(r.exam)}, {num(r.year)}</b><strong>{t('জিপিএ')}{' '}{num(r.gpa)}</strong></div>
            <div className="scroll"><table><thead><tr><th>{t('বিষয়')}</th><th>{t('নম্বর')}</th><th>{t('গ্রেড')}</th></tr></thead><tbody>{r.subjects.map((x) => <tr key={x.name}><td>{tr(x.name)}</td><td>{num(x.marks)}</td><td>{x.grade}</td></tr>)}</tbody></table></div></div>
        ))}</Each></section>
        <section><h2>{t('উপস্থিতি')}</h2><Each q={attendance} empty={t('উপস্থিতির তথ্য নেই।')}>{(rows) => <div className="scroll"><table><thead><tr><th>{t('মাস')}</th><th>{t('উপস্থিত')}</th><th>{t('মোট ক্লাস')}</th><th>{t('হার')}</th></tr></thead><tbody>{[...rows].sort((a, b) => b.month.localeCompare(a.month)).map((a) => <tr key={a.id}><td>{fmtDate(a.month)}</td><td>{num(a.present)}</td><td>{num(a.total)}</td><td>{a.total ? num(Math.round((a.present / a.total) * 100)) : 0}%</td></tr>)}</tbody></table></div>}</Each></section>
      </div>
    </PageFrame>
  );
}
