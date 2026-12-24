import { useState, type FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import { store } from '../lib/store';
import { en, useSession } from '../lib/util';
import { PageFrame } from '../ui';

export function Login() {
  const session = useSession();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (session) return <Navigate to={`/${session.role}`} replace />;
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true); setError('');
    try { await store.login(en(String(f.get('id'))), String(f.get('password'))); }
    catch (err) {
      setError(String((err as { code?: string }).code).includes('network') ? 'ইন্টারনেট সংযোগ পাওয়া যাচ্ছে না।' : 'রোল/ইমেইল অথবা পাসওয়ার্ড মেলেনি।');
    } finally { setBusy(false); }
  };
  return (
    <PageFrame title="লগইন">
      <form className="box narrow" onSubmit={submit}>
        <label>রোল নম্বর (এডমিন হলে ইমেইল)<input name="id" required autoComplete="username" /></label>
        <label>পাসওয়ার্ড<input name="password" type="password" required autoComplete="current-password" /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn" disabled={busy}>{busy ? 'অপেক্ষা করুন…' : 'লগইন করুন'}</button>
        <p className="muted">পাসওয়ার্ড ভুলে গেলে কলেজ অফিসে যোগাযোগ করুন।</p>
        {store.demo && <p className="hint">ডেমো এডমিন: <b>admin</b> / <b>admin1234</b><br />ডেমো শিক্ষার্থী: <b>1001</b> / <b>demo1234</b></p>}
      </form>
    </PageFrame>
  );
}
