import { useEffect, useRef, useState } from 'react';
import { num, useSettings } from '../lib/util';
import { store } from '../lib/store';
import { can, Drawer, I, toast, useMe } from './kit';

const API = 'https://photospicker.googleapis.com/v1/';
const SCOPE = 'https://www.googleapis.com/auth/photospicker.mediaitems.readonly';
type Session = { id: string; pickerUri: string; mediaItemsSet?: boolean; pollingConfig?: { pollInterval?: string } };
type Item = { id: string; type?: string; mediaFile?: { baseUrl: string; filename?: string } };
type Google = { accounts: { oauth2: { initTokenClient(o: { client_id: string; scope: string; callback: (r: { access_token?: string }) => void; error_callback: () => void }): { requestAccessToken(): void } } } };

let script: Promise<void> | undefined;
const loadScript = () => script ??= new Promise((done, fail) => {
  const s = document.createElement('script');
  s.src = 'https://accounts.google.com/gsi/client';
  s.onload = () => done(); s.onerror = () => { script = undefined; s.remove(); fail(new Error('script')); };
  document.head.append(s);
});
const signIn = (clientId: string) => new Promise<string>((done, fail) => {
  (window as unknown as { google: Google }).google.accounts.oauth2.initTokenClient({
    client_id: clientId, scope: SCOPE,
    callback: (r) => (r.access_token ? done(r.access_token) : fail(new Error('denied'))), error_callback: () => fail(new Error('closed')),
  }).requestAccessToken();
});
async function call<T>(token: string, path: string, method = 'GET', body?: object): Promise<T> {
  const r = await fetch(API + path, { method, headers: { authorization: `Bearer ${token}`, ...(body && { 'content-type': 'application/json' }) }, body: body && JSON.stringify(body) });
  if (!r.ok) throw new Error(`google ${r.status}`);
  return r.json();
}

/** Lets the admin choose photos, or a whole album, on Google's own page and hands them over as files. */
function GooglePicker({ clientId, multiple, onFiles, close }: { clientId: string; multiple: boolean; onFiles: (files: File[]) => void; close: () => void }) {
  const [step, setStep] = useState<{ token?: string; session?: Session; busy?: string; error?: string }>({ busy: 'প্রস্তুত হচ্ছে…' });
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    loadScript().then(() => live.current && setStep({}), () => live.current && setStep({ error: 'Google খোলা যাচ্ছে না। ইন্টারনেট সংযোগ দেখুন।' }));
    return () => { live.current = false; };
  }, []);
  const start = async () => {
    try {
      const token = await signIn(clientId);
      if (!live.current) return;
      setStep({ busy: 'Google Photos-এর সঙ্গে যুক্ত হচ্ছে…' });
      const session = await call<Session>(token, 'sessions', 'POST', { pickingConfig: { maxItemCount: multiple ? '200' : '1' } });
      if (live.current) setStep({ token, session });
    } catch (e) { if (live.current) setStep({ error: String(e).includes('google') ? 'Google Photos সাড়া দেয়নি। Google-এর সেটআপ ঠিক আছে কি না দেখুন।' : 'Google-এ লগইন শেষ হয়নি। আবার চেষ্টা করুন।' }); }
  };
  const wait = async (token: string, session: Session) => {
    setStep({ busy: 'Google Photos-এর পাতায় ছবি বেছে "Done" চাপুন। ছবি নিজে থেকেই এখানে চলে আসবে।' });
    try {
      const every = Math.max(2, parseFloat(session.pollingConfig?.pollInterval ?? '3') || 3) * 1000;
      const until = Date.now() + 15 * 60_000;
      for (;;) {
        await new Promise((r) => setTimeout(r, every));
        if (!live.current) return;
        if ((await call<Session>(token, `sessions/${session.id}`)).mediaItemsSet) break;
        if (Date.now() > until) throw new Error('slow');
      }
      const items: Item[] = [];
      for (let page = ''; ;) {
        const r = await call<{ mediaItems?: Item[]; nextPageToken?: string }>(token, `mediaItems?sessionId=${encodeURIComponent(session.id)}&pageSize=100${page && `&pageToken=${encodeURIComponent(page)}`}`);
        items.push(...(r.mediaItems ?? []));
        if (!r.nextPageToken) break;
        page = r.nextPageToken;
      }
      const pictures = items.filter((i) => i.type !== 'VIDEO' && i.mediaFile);
      const files: File[] = [];
      for (const [k, i] of pictures.entries()) {
        if (!live.current) return;
        setStep({ busy: `${num(k + 1)}/${num(pictures.length)} ছবি আনা হচ্ছে…` });
        const r = await fetch(`/api/photo?u=${encodeURIComponent(i.mediaFile!.baseUrl)}`, { headers: { authorization: `Bearer ${token}` } }).catch(() => null);
        const blob = r?.ok ? await r.blob() : null;
        if (blob?.type.startsWith('image/')) files.push(new File([blob], i.mediaFile!.filename || `google-${k + 1}.jpg`, { type: blob.type }));
      }
      void fetch(`${API}sessions/${session.id}`, { method: 'DELETE', headers: { authorization: `Bearer ${token}` } }).catch(() => {});
      if (!live.current) return;
      const missed = pictures.length - files.length, videos = items.length - pictures.length;
      if (missed) toast(`${num(missed)}টি ছবি আনা যায়নি।`, false);
      if (videos) toast(`${num(videos)}টি ভিডিও বাদ গেছে। ভিডিও YouTube-এ রেখে লিংক দিন।`, false);
      if (!files.length) return setStep({ error: 'কোনো ছবি আনা যায়নি।' });
      close(); onFiles(files);
    } catch { if (live.current) setStep({ error: 'ছবি আনা যায়নি। আবার চেষ্টা করুন।' }); }
  };
  const { token, session, busy, error } = step;
  return <Drawer title="Google Photos থেকে আনুন" close={close}>
    <ol className="steps"><li>নিজের Google একাউন্টে লগইন করুন।</li><li>Google Photos খুলে অ্যালবাম থেকে {multiple ? 'ছবিগুলো' : 'একটি ছবি'} বাছুন।</li><li>ছবি নিজে থেকেই ছোট হয়ে সাইটে আসবে। আপনার বাকি ছবি সাইট দেখতে পায় না।</li></ol>
    {error && <p className="error" role="alert">{error}</p>}
    {busy ? <p className="waiting" role="status">{busy}</p>
      : session && token ? <a className="btn" href={`${session.pickerUri}/autoclose`} target="_blank" rel="opener" onClick={() => { void wait(token, session); }}><I n="photo" size={18} /> Google Photos খুলুন</a>
        : <button type="button" className="btn" onClick={start}><I n="key" size={18} /> Google-এ লগইন করুন</button>}
  </Drawer>;
}

/** Choose photos from this device or from Google Photos. Children are the look of the first button. */
export function GoogleButton({ multiple = false, onFiles, disabled }: { multiple?: boolean; onFiles: (files: File[]) => void; disabled?: boolean }) {
  const me = useMe();
  const clientId = useSettings().googleClientId?.trim();
  const [open, setOpen] = useState(false);
  const press = () => {
    if (clientId && !store.demo) return setOpen(true);
    toast(store.demo ? 'ডেমোতে Google Photos চলে না। আসল সাইটে এখানে আপনার অ্যালবাম খুলবে।' : can(me, 'owner') ? 'আগে "কলেজের তথ্য → Google Photos" থেকে একবার সেটআপ করুন।' : 'Google Photos এখনো চালু হয়নি। প্রধান এডমিনকে জানান।', false);
  };
  return <><button type="button" className="btn plain" disabled={disabled} onClick={press}><I n="cloud" size={18} /> Google Photos</button>
    {open && <GooglePicker clientId={clientId!} multiple={multiple} onFiles={onFiles} close={() => setOpen(false)} />}</>;
}
