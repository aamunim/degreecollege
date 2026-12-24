import { useState, type FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import { store } from '../lib/store';
import { bn, bnDate, en, useDoc, useList, useSession, useSettings } from '../lib/util';
import type { Fee, Payment } from '../lib/types';
import { Each, Loading, PageFrame } from '../ui';

export function Student() {
  const session = useSession();
  if (session === undefined) return <Loading />;
  if (!session) return <Navigate to="/login" replace />;
  if (session.role === 'admin') return <Navigate to="/admin" replace />;
  return <Dashboard uid={session.uid} />;
}

function PayForm({ fee, done }: { fee: Fee; done: () => void }) {
  const s = useSettings();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const methods = [['bkash', 'বিকাশ', s.bkash], ['nagad', 'নগদ', s.nagad]].filter((m) => m[2]);
  if (!methods.length) return <p className="hint">অনলাইনে টাকা দেওয়ার নম্বর এখনো যোগ করা হয়নি। কলেজ অফিসে ফি জমা দিন।</p>;
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    try {
      await store.pay(fee, { method: f.get('method') as Payment['method'], trxId: en(String(f.get('trxId'))).toUpperCase(), sender: en(String(f.get('sender'))) });
      done();
    } catch { setError('জমা হয়নি। আবার চেষ্টা করুন।'); setBusy(false); }
  };
  return (
    <form className="pay" onSubmit={submit}>
      <p>নিচের যেকোনো নম্বরে <b>{bn(fee.amount)} টাকা</b> পাঠিয়ে TrxID লিখুন। অফিস যাচাই করার পর ফি পরিশোধিত দেখাবে।</p>
      {methods.map(([k, l, n]) => <label className="radio" key={k}><input type="radio" name="method" value={k} required /> {l}: {n}</label>)}
      <label>যে নম্বর থেকে পাঠিয়েছেন<input name="sender" required maxLength={20} inputMode="tel" /></label>
      <label>TrxID<input name="trxId" required maxLength={30} /></label>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="btn" disabled={busy}>জমা দিন</button>
    </form>
  );
}

function Dashboard({ uid }: { uid: string }) {
  const me = useDoc('students', uid);
  const results = useList('results', uid), attendance = useList('attendance', uid);
  const fees = useList('fees', uid), payments = useList('payments', uid);
  const [paying, setPaying] = useState('');
  if (me.data === undefined && !me.error) return <Loading />;
  const logout = <button className="btn plain" onClick={() => store.logout()}>লগআউট</button>;
  if (!me.data) return <PageFrame title="আমার পাতা"><p>আপনার শিক্ষার্থী তথ্য পাওয়া যায়নি। কলেজ অফিসে যোগাযোগ করুন।</p>{logout}</PageFrame>;
  const pending = (f: Fee) => payments.data?.filter((p) => p.feeId === f.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]?.status;
  return (
    <PageFrame title={me.data.name}>
      <div className="profile"><p>রোল: <b>{bn(me.data.roll)}</b></p><p>কোর্স: <b>{me.data.program}</b></p><p>সেশন: <b>{bn(me.data.session)}</b></p>{logout}</div>
      <div className="stack">
        <section><h2>ফি</h2><Each q={fees} empty="কোনো ফি নেই।">{(rows) => <ul className="fees">{[...rows].sort((a, b) => b.dueDate.localeCompare(a.dueDate)).map((f) => {
          const st = f.paid ? 'approved' : pending(f);
          return <li key={f.id} className="box"><div className="row"><div><b>{f.title}</b><small>শেষ তারিখ: {bnDate(f.dueDate)}</small></div><strong>{bn(f.amount)} টাকা</strong>
            {f.paid ? <span className="tag approved">পরিশোধিত</span> : st === 'pending' ? <span className="tag pending">যাচাই চলছে</span> : <button className="btn" onClick={() => setPaying(paying === f.id ? '' : f.id)}>ফি দিন</button>}</div>
            {st === 'rejected' && <p className="error">আগের পেমেন্টটি বাতিল হয়েছে। সঠিক TrxID দিয়ে আবার জমা দিন।</p>}
            {paying === f.id && <PayForm fee={f} done={() => { setPaying(''); payments.reload(); }} />}</li>;
        })}</ul>}</Each></section>
        <section><h2>ফলাফল</h2><Each q={results} empty="এখনো কোনো ফলাফল প্রকাশ হয়নি।">{(rows) => rows.map((r) => (
          <div key={r.id} className="box"><div className="row"><b>{r.exam}, {bn(r.year)}</b><strong>জিপিএ {bn(r.gpa)}</strong></div>
            <div className="scroll"><table><thead><tr><th>বিষয়</th><th>নম্বর</th><th>গ্রেড</th></tr></thead><tbody>{r.subjects.map((x) => <tr key={x.name}><td>{x.name}</td><td>{bn(x.marks)}</td><td>{x.grade}</td></tr>)}</tbody></table></div></div>
        ))}</Each></section>
        <section><h2>উপস্থিতি</h2><Each q={attendance} empty="উপস্থিতির তথ্য নেই।">{(rows) => <div className="scroll"><table><thead><tr><th>মাস</th><th>উপস্থিত</th><th>মোট ক্লাস</th><th>হার</th></tr></thead><tbody>{[...rows].sort((a, b) => b.month.localeCompare(a.month)).map((a) => <tr key={a.id}><td>{bnDate(a.month)}</td><td>{bn(a.present)}</td><td>{bn(a.total)}</td><td>{a.total ? bn(Math.round((a.present / a.total) * 100)) : 0}%</td></tr>)}</tbody></table></div>}</Each></section>
      </div>
    </PageFrame>
  );
}
