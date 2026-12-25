import { useState, type FormEvent } from 'react';
import { local, t, tr } from '../lib/i18n';
import { store } from '../lib/store';
import { en, shrinkImage, today, useList, useSettings } from '../lib/util';
import type { Status } from '../lib/types';
import { PageFrame, StatusTag } from '../ui';

const BOARDS = ['ঢাকা', 'বরিশাল', 'চট্টগ্রাম', 'কুমিল্লা', 'দিনাজপুর', 'যশোর', 'ময়মনসিংহ', 'রাজশাহী', 'সিলেট', 'মাদ্রাসা', 'কারিগরি', 'উন্মুক্ত'];

function StatusCheck() {
  const [result, setResult] = useState<Status | 'missing' | 'error' | null>(null);
  const check = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const code = en(String(new FormData(e.currentTarget).get('code'))).toUpperCase();
    try { setResult((await store.get('admissionStatus', code))?.status ?? 'missing'); } catch { setResult('error'); }
  };
  return (
    <form className="box" onSubmit={check}>
      <h2>{t('আবেদনের অবস্থা')}</h2>
      <label>{t('ট্র্যাকিং কোড')}<input name="code" required maxLength={10} pattern="[A-Za-z0-9]{10}" title={t('১০ অক্ষরের কোড')} autoCapitalize="characters" /></label>
      <button className="btn">{t('অবস্থা দেখুন')}</button>
      <p role="status">{result === 'missing' ? t('এই কোডে কোনো আবেদন পাওয়া যায়নি।') : result === 'error' ? t('দেখা যায়নি। আবার চেষ্টা করুন।') : result && <>{t('আপনার আবেদন:')}{' '}<StatusTag status={result} /></>}</p>
    </form>
  );
}

export function Admission() {
  const s = useSettings();
  const courses = useList('courses').data ?? [];
  const [photo, setPhoto] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [code, setCode] = useState('');

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const v = (k: string) => String(f.get(k) ?? '').trim();
    const phone = en(v('phone')), gpa = en(v('sscGpa')), year = en(v('sscYear'));
    if (!/^01[3-9]\d{8}$/.test(phone)) return setError(t('সঠিক ১১ সংখ্যার মোবাইল নম্বর দিন।'));
    if (!/^[1-5](\.\d{1,2})?$/.test(gpa) || +gpa > 5) return setError(t('জিপিএ ১.০০ থেকে ৫.০০-এর মধ্যে হতে হবে।'));
    if (!/^(19|20)\d\d$/.test(year)) return setError(t('পাসের সাল চার সংখ্যায় দিন।'));
    setBusy(true); setError('');
    try {
      setCode(await store.apply({
        name: v('name'), father: v('father'), mother: v('mother'), birthDate: v('birthDate'), phone, address: v('address'),
        program: v('program'), group: v('group'), sscRoll: en(v('sscRoll')), sscBoard: v('sscBoard'), sscYear: year, sscGpa: gpa, photo,
      }));
      window.scrollTo(0, 0);
    } catch { setError(t('আবেদন জমা হয়নি। ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।')); } finally { setBusy(false); }
  };

  if (code) return (
    <PageFrame title={t('আবেদন জমা হয়েছে')}><div className="box success"><p>{t('আপনার ট্র্যাকিং কোড:')}</p><p className="code">{code}</p><p>{t('কোডটি লিখে রাখুন। এই কোড দিয়েই পরে আবেদনের অবস্থা জানতে পারবেন।')}</p><button className="btn" onClick={() => window.print()}>{t('প্রিন্ট করুন')}</button></div></PageFrame>
  );
  return (
    <PageFrame title={t('ভর্তির আবেদন')}>
      <div className="two-col">
        {s.admissionOpen ? (
          <form className="box form" onSubmit={submit}>
            <h2>{t('আবেদন ফরম')}</h2>
            <div className="fields">
              <label>{t('শিক্ষার্থীর নাম')}<input name="name" required maxLength={100} autoComplete="name" /></label>
              <label>{t('জন্ম তারিখ')}<input name="birthDate" type="date" required max={today()} /></label>
              <label>{t('পিতার নাম')}<input name="father" required maxLength={100} /></label>
              <label>{t('মাতার নাম')}<input name="mother" required maxLength={100} /></label>
              <label>{t('মোবাইল নম্বর')}<input name="phone" required inputMode="tel" placeholder="01XXXXXXXXX" autoComplete="tel" /></label>
              <label>{t('কোর্স')}<select name="program" required defaultValue=""><option value="" disabled>{t('বাছাই করুন')}</option>{courses.map((c) => <option key={c.id} value={c.name}>{local(c, 'name')}</option>)}</select></label>
              <label className="wide">{t('ঠিকানা')}<textarea name="address" required maxLength={300} rows={2} /></label>
              <label>{t('বিভাগ (প্রযোজ্য হলে)')}<select name="group"><option value="">-</option><option value="বিজ্ঞান">{t('বিজ্ঞান')}</option><option value="মানবিক">{t('মানবিক')}</option><option value="ব্যবসায় শিক্ষা">{t('ব্যবসায় শিক্ষা')}</option></select></label>
              <label>{t('এসএসসি বোর্ড')}<select name="sscBoard" required defaultValue=""><option value="" disabled>{t('বাছাই করুন')}</option>{BOARDS.map((b) => <option key={b} value={b}>{tr(b)}</option>)}</select></label>
              <label>{t('এসএসসি রোল')}<input name="sscRoll" required maxLength={20} inputMode="numeric" /></label>
              <label>{t('পাসের সাল')}<input name="sscYear" required maxLength={4} inputMode="numeric" /></label>
              <label>{t('এসএসসি জিপিএ')}<input name="sscGpa" required maxLength={4} inputMode="decimal" /></label>
              <label>{t('ছবি (ঐচ্ছিক)')}<input type="file" accept="image/*" onChange={async (e) => {
                const file = e.target.files?.[0];
                try { setPhoto(file ? await shrinkImage(file, 480, 150_000) : ''); setError(''); } catch { setPhoto(''); setError(t('ছবিটি খোলা যায়নি। JPG বা PNG দিন।')); }
              }} /></label>
              {photo && <img className="preview" src={photo} alt={t('নির্বাচিত ছবি')} />}
            </div>
            {error && <p className="error" role="alert">{error}</p>}
            <button className="btn red" disabled={busy}>{busy ? t('জমা হচ্ছে…') : t('আবেদন জমা দিন')}</button>
          </form>
        ) : <div className="box"><h2>{t('আবেদন এখন বন্ধ')}</h2><p>{t('ভর্তির আবেদন শুরু হলে নোটিশ বোর্ডে জানানো হবে।')}</p></div>}
        <StatusCheck />
      </div>
    </PageFrame>
  );
}
