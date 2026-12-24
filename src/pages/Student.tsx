import { Navigate } from 'react-router-dom';
import { store, type Filter } from '../lib/store';
import { bn, bnDate, useDoc, useList, useSession } from '../lib/util';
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
  const logout = <button className="btn plain" onClick={() => store.logout()}>লগআউট</button>;
  if (!me.data) return <PageFrame title="আমার পাতা"><p>আপনার শিক্ষার্থী তথ্য পাওয়া যায়নি। কলেজ অফিসে যোগাযোগ করুন।</p>{logout}</PageFrame>;
  return (
    <PageFrame title={me.data.name}>
      <div className="profile"><p>রোল: <b>{bn(me.data.roll)}</b></p><p>কোর্স: <b>{me.data.program}</b></p><p>সেশন: <b>{bn(me.data.session)}</b></p>{logout}</div>
      <div className="stack">
        <section><h2>ফি</h2><p className="muted">ফি কলেজ অফিসে জমা দিন।</p><Each q={fees} empty="কোনো ফি নেই।">{(rows) => <ul className="fees">{[...rows].sort((a, b) => b.dueDate.localeCompare(a.dueDate)).map((f) => (
          <li key={f.id} className="box row"><div><b>{f.title}</b><small>শেষ তারিখ: {bnDate(f.dueDate)}</small></div><strong>{bn(f.amount)} টাকা</strong>
            <span className={`tag ${f.paid ? 'approved' : 'pending'}`}>{f.paid ? 'পরিশোধিত' : 'বকেয়া'}</span></li>
        ))}</ul>}</Each></section>
        <section><h2>ফলাফল</h2><Each q={results} empty="এখনো কোনো ফলাফল প্রকাশ হয়নি।">{(rows) => rows.map((r) => (
          <div key={r.id} className="box"><div className="row"><b>{r.exam}, {bn(r.year)}</b><strong>জিপিএ {bn(r.gpa)}</strong></div>
            <div className="scroll"><table><thead><tr><th>বিষয়</th><th>নম্বর</th><th>গ্রেড</th></tr></thead><tbody>{r.subjects.map((x) => <tr key={x.name}><td>{x.name}</td><td>{bn(x.marks)}</td><td>{x.grade}</td></tr>)}</tbody></table></div></div>
        ))}</Each></section>
        <section><h2>উপস্থিতি</h2><Each q={attendance} empty="উপস্থিতির তথ্য নেই।">{(rows) => <div className="scroll"><table><thead><tr><th>মাস</th><th>উপস্থিত</th><th>মোট ক্লাস</th><th>হার</th></tr></thead><tbody>{[...rows].sort((a, b) => b.month.localeCompare(a.month)).map((a) => <tr key={a.id}><td>{bnDate(a.month)}</td><td>{bn(a.present)}</td><td>{bn(a.total)}</td><td>{a.total ? bn(Math.round((a.present / a.total) * 100)) : 0}%</td></tr>)}</tbody></table></div>}</Each></section>
      </div>
    </PageFrame>
  );
}
