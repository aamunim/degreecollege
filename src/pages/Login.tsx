import { useState, type FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import { t } from '../lib/i18n';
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
      setError(String((err as { code?: string }).code).includes('network') ? t('ইন্টারনেট সংযোগ পাওয়া যাচ্ছে না।') : t('রোল/ইমেইল অথবা পাসওয়ার্ড মেলেনি।'));
    } finally { setBusy(false); }
  };
  return (
    <PageFrame title={t('লগইন')}>
      <form className="box narrow" onSubmit={submit}>
        <label>{t('রোল নম্বর (এডমিন হলে ইমেইল)')}<input name="id" required autoComplete="username" /></label>
        <label>{t('পাসওয়ার্ড')}<input name="password" type="password" required autoComplete="current-password" /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn" disabled={busy}>{busy ? t('অপেক্ষা করুন…') : t('লগইন করুন')}</button>
        <p className="muted">{t('পাসওয়ার্ড ভুলে গেলে কলেজ অফিসে যোগাযোগ করুন।')}</p>
        {store.demo && <div className="hint"><p>{t('ডেমো দেখতে এক ক্লিকে লগইন করুন:')}</p><div className="actions">
          <button type="button" className="btn plain" onClick={() => store.login('admin', 'admin1234')}>{t('এডমিন হিসেবে')}</button>
          <button type="button" className="btn plain" onClick={() => store.login('1001', 'demo1234')}>{t('শিক্ষার্থী হিসেবে')}</button></div>
          <small>{t('এডমিন: admin / admin1234')}<br />{t('শিক্ষার্থী: 1001 / demo1234')}</small></div>}
      </form>
    </PageFrame>
  );
}
