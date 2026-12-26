import { Fragment, useEffect, useRef, useState, type FormEvent } from 'react';
import { useRich } from '../lib/design';
import { local, t, tr } from '../lib/i18n';
import { store } from '../lib/store';
import { en, fmtDate, num, shrinkImage, today, useList, useSettings } from '../lib/util';
import type { Status } from '../lib/types';
import { Icon, PageFrame, StatusTag } from '../ui';

const BOARDS = ['ঢাকা', 'বরিশাল', 'চট্টগ্রাম', 'কুমিল্লা', 'দিনাজপুর', 'যশোর', 'ময়মনসিংহ', 'রাজশাহী', 'সিলেট', 'মাদ্রাসা', 'কারিগরি', 'উন্মুক্ত'];

const STEPS = ['শিক্ষার্থীর পরিচয়', 'কোর্স ও এসএসসি', 'দেখে জমা দিন'] as const;
const REVIEW = [
  [['name', 'শিক্ষার্থীর নাম'], ['birthDate', 'জন্ম তারিখ'], ['father', 'পিতার নাম'], ['mother', 'মাতার নাম'], ['phone', 'মোবাইল নম্বর'], ['address', 'ঠিকানা']],
  [['program', 'কোর্স'], ['group', 'বিভাগ (প্রযোজ্য হলে)'], ['sscBoard', 'এসএসসি বোর্ড'], ['sscRoll', 'এসএসসি রোল'], ['sscYear', 'পাসের সাল'], ['sscGpa', 'এসএসসি জিপিএ']],
] as const;

function StatusCheck() {
  const [result, setResult] = useState<Status | 'missing' | 'error' | null>(null);
  // Asked for directly: after the page has gone to its top, on to this form.
  const box = useRef<HTMLFormElement>(null);
  useEffect(() => { const id = window.location.hash === '#status' && setTimeout(() => { box.current?.scrollIntoView({ block: 'center' }); box.current?.querySelector('input')?.focus({ preventScroll: true }); }, 50); return () => { if (id) clearTimeout(id); }; }, []);
  const check = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const code = en(String(new FormData(e.currentTarget).get('code'))).toUpperCase();
    try { setResult((await store.get('admissionStatus', code))?.status ?? 'missing'); } catch { setResult('error'); }
  };
  return (
    <form className="box" onSubmit={check} ref={box}>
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

  const rich = useRich();
  const [step, setStep] = useState(0);
  const [given, setGiven] = useState<Record<string, string>>({});
  const form = useRef<HTMLFormElement>(null);

  /** What the browser cannot check by itself; an empty text means all is well. */
  const wrong = (v: (k: string) => string, part?: number) => {
    if (part !== 1 && !/^01[3-9]\d{8}$/.test(en(v('phone')))) return t('সঠিক ১১ সংখ্যার মোবাইল নম্বর দিন।');
    if (part === 0) return '';
    if (!/^[1-5](\.\d{1,2})?$/.test(en(v('sscGpa'))) || +en(v('sscGpa')) > 5) return t('জিপিএ ১.০০ থেকে ৫.০০-এর মধ্যে হতে হবে।');
    return /^(19|20)\d\d$/.test(en(v('sscYear'))) ? '' : t('পাসের সাল চার সংখ্যায় দিন।');
  };
  const show = (n: number) => { setError(''); setStep(n); form.current?.scrollIntoView({ block: 'start' }); };
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const v = (k: string) => String(f.get(k) ?? '').trim();
    if (rich && step < 2) {
      // The other step is hidden, so each one is checked on its own.
      const inputs = e.currentTarget.querySelectorAll<HTMLInputElement>(`[data-step="${step}"] :is(input, select, textarea)`);
      if ([...inputs].some((x) => !x.reportValidity())) return;
      const problem = wrong(v, step);
      if (problem) return setError(problem);
      setGiven(Object.fromEntries([...f.keys()].map((k) => [k, v(k)])));
      return show(step + 1);
    }
    const problem = wrong(v);
    if (problem) return setError(problem);
    const phone = en(v('phone')), gpa = en(v('sscGpa')), year = en(v('sscYear'));
    setBusy(true); setError('');
    try {
      setCode(await store.apply({
        name: v('name'), father: v('father'), mother: v('mother'), birthDate: v('birthDate'), phone, address: v('address'),
        program: v('program'), group: v('group'), sscRoll: en(v('sscRoll')), sscBoard: v('sscBoard'), sscYear: year, sscGpa: gpa, photo,
      }));
      window.scrollTo(0, 0);
    } catch { setError(t('আবেদন জমা হয়নি। ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।')); } finally { setBusy(false); }
  };

  const fields = {
    name: <label>{t('শিক্ষার্থীর নাম')}<input name="name" required maxLength={100} autoComplete="name" /></label>,
    birth: <label>{t('জন্ম তারিখ')}<input name="birthDate" type="date" required max={today()} /></label>,
    father: <label>{t('পিতার নাম')}<input name="father" required maxLength={100} /></label>,
    mother: <label>{t('মাতার নাম')}<input name="mother" required maxLength={100} /></label>,
    phone: <label>{t('মোবাইল নম্বর')}<input name="phone" required inputMode="tel" placeholder="01XXXXXXXXX" autoComplete="tel" /></label>,
    course: <label>{t('কোর্স')}<select name="program" required defaultValue=""><option value="" disabled>{t('বাছাই করুন')}</option>{courses.map((c) => <option key={c.id} value={c.name}>{local(c, 'name')}</option>)}</select></label>,
    address: <label className="wide">{t('ঠিকানা')}<textarea name="address" required maxLength={300} rows={2} /></label>,
    group: <label>{t('বিভাগ (প্রযোজ্য হলে)')}<select name="group"><option value="">-</option><option value="বিজ্ঞান">{t('বিজ্ঞান')}</option><option value="মানবিক">{t('মানবিক')}</option><option value="ব্যবসায় শিক্ষা">{t('ব্যবসায় শিক্ষা')}</option></select></label>,
    board: <label>{t('এসএসসি বোর্ড')}<select name="sscBoard" required defaultValue=""><option value="" disabled>{t('বাছাই করুন')}</option>{BOARDS.map((b) => <option key={b} value={b}>{tr(b)}</option>)}</select></label>,
    roll: <label>{t('এসএসসি রোল')}<input name="sscRoll" required maxLength={20} inputMode="numeric" /></label>,
    year: <label>{t('পাসের সাল')}<input name="sscYear" required maxLength={4} inputMode="numeric" /></label>,
    gpa: <label>{t('এসএসসি জিপিএ')}<input name="sscGpa" required maxLength={4} inputMode="decimal" /></label>,
    photo: <label>{t('ছবি (ঐচ্ছিক)')}<input type="file" accept="image/*" onChange={async (e) => {
                const file = e.target.files?.[0];
                try { setPhoto(file ? await shrinkImage(file, 480, 150_000) : ''); setError(''); } catch { setPhoto(''); setError(t('ছবিটি খোলা যায়নি। JPG বা PNG দিন।')); }
              }} /></label>,
    preview: photo && <img className="preview" src={photo} alt={t('নির্বাচিত ছবি')} />,
  };
  // In a new tab, so a half-filled form is not lost.
  const policy = <p className="muted">{t('আপনার তথ্য কীভাবে রাখা হয়:')} <a href="/privacy" target="_blank">{t('গোপনীয়তা নীতি')}</a></p>;
  if (code) return (
    <PageFrame title={t('আবেদন জমা হয়েছে')}><div className="box success"><p>{t('আপনার ট্র্যাকিং কোড:')}</p><p className="code">{code}</p><p>{t('কোডটি লিখে রাখুন। এই কোড দিয়েই পরে আবেদনের অবস্থা জানতে পারবেন।')}</p><button className="btn" onClick={() => window.print()}>{t('প্রিন্ট করুন')}</button></div></PageFrame>
  );
  return (
    <PageFrame title={t('ভর্তির আবেদন')}>
      <div className="two-col">
        {s.admissionOpen && rich ? (
          <form className="box form stepped" onSubmit={submit} noValidate ref={form}>
            <ol className="step-line">{STEPS.map((l, k) => <li key={l} className={k < step ? 'done' : ''} aria-current={k === step ? 'step' : undefined}><b>{num(k + 1)}</b>{t(l)}</li>)}</ol>
            <div className="fields" data-step="0" hidden={step !== 0}>{fields.name}{fields.birth}{fields.father}{fields.mother}{fields.phone}{fields.photo}{fields.address}{fields.preview}</div>
            <div className="fields" data-step="1" hidden={step !== 1}>{fields.course}{fields.group}{fields.board}{fields.roll}{fields.year}{fields.gpa}</div>
            {step === 2 && <div className="review">{photo && <img className="preview" src={photo} alt={t('নির্বাচিত ছবি')} />}
              {REVIEW.map((part, k) => <section key={k}><h3>{t(STEPS[k])}<button type="button" className="link" onClick={() => show(k)}>{t('ঠিক করুন')}</button></h3>
                <dl>{part.filter(([key]) => given[key]).map(([key, label]) => <div key={key}><dt>{t(label)}</dt><dd>{key === 'birthDate' ? fmtDate(given[key]) : key === 'program' ? local(courses.find((c) => c.name === given[key]) ?? { name: given[key] }, 'name') : tr(given[key])}</dd></div>)}</dl></section>)}</div>}
            {policy}
            {error && <p className="error" role="alert">{error}</p>}
            <div className="actions">{step > 0 && <button type="button" className="btn plain" onClick={() => show(step - 1)}><Icon name="back" size={18} /> {t('আগের ধাপ')}</button>}
              <button className={step < 2 ? 'btn' : 'btn red'} disabled={busy}>{step < 2 ? <>{t('পরের ধাপ')} <Icon name="arrow" size={18} /></> : busy ? t('জমা হচ্ছে…') : t('আবেদন জমা দিন')}</button></div>
          </form>
        ) : s.admissionOpen ? (
          <form className="box form" onSubmit={submit}>
            <h2>{t('আবেদন ফরম')}</h2>
            <div className="fields">{(Object.keys(fields) as (keyof typeof fields)[]).map((k) => <Fragment key={k}>{fields[k]}</Fragment>)}</div>
            {policy}
            {error && <p className="error" role="alert">{error}</p>}
            <button className="btn red" disabled={busy}>{busy ? t('জমা হচ্ছে…') : t('আবেদন জমা দিন')}</button>
          </form>
        ) : <div className="box"><h2>{t('আবেদন এখন বন্ধ')}</h2><p>{t('ভর্তির আবেদন শুরু হলে নোটিশ বোর্ডে জানানো হবে।')}</p></div>}
        <StatusCheck />
      </div>
    </PageFrame>
  );
}
