import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { local, t } from './lib/i18n';
import { store } from './lib/store';
import type { HelpContact, Settings } from './lib/types';
import { dialable, useSettings, whatsappLink } from './lib/util';
import { Icon } from './ui';

export const WhatsApp = ({ size = 22 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" /></svg>;

/** Until the college lists its own people, the one entry is its general phone and WhatsApp number. */
export const helplines = (s: Settings): HelpContact[] => s.helplines ?? (s.phone || s.whatsapp ? [{ id: 'office', name: 'কলেজ অফিস', phone: s.phone, whatsapp: s.whatsapp }] : []);

/** One floating button that opens the list of people to call or write to. */
export function Helpline() {
  const s = useSettings();
  // Placeholder numbers show only in the demo, where they explain themselves.
  const people = helplines(s).filter((h) => h.on !== false && (store.demo || dialable(h.phone) || dialable(h.whatsapp)));
  const [open, setOpen] = useState(false);
  // On phones it steps aside while the reader moves down, and returns on the way up.
  const [away, setAway] = useState(false);
  const [top, setTop] = useState(true);
  const { pathname } = useLocation();
  const box = useRef<HTMLDivElement>(null), button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    let last = window.scrollY;
    const on = () => { const y = window.scrollY; setTop(y < 40); if (Math.abs(y - last) > 8) { setAway(y > last && y > 200); last = y; } };
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => {
    if (!open) return;
    const press = (e: Event) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); button.current?.focus(); } };
    document.addEventListener('pointerdown', press); document.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', press); document.removeEventListener('keydown', key); };
  }, [open]);
  if (!people.length) return null;
  const link = (h: HelpContact, kind: 'call' | 'chat') => {
    const raw = kind === 'call' ? h.phone : h.whatsapp, href = kind === 'call' ? dialable(raw) && `tel:${dialable(raw)}` : whatsappLink(raw);
    const word = kind === 'call' ? t('কল করুন') : t('WhatsApp-এ লিখুন'), label = `${local(h, 'name')}: ${word}`, icon = kind === 'call' ? <Icon name="phone" size={21} /> : <WhatsApp />;
    if (href) return <a className={kind} href={href} aria-label={label} title={word} {...(kind === 'chat' && { target: '_blank', rel: 'noreferrer' })}>{icon}</a>;
    return raw && store.demo && <button className={kind} aria-label={label} title={word} onClick={() => alert(t('এডমিন প্যানেল থেকে আসল নম্বর বসালে বাটনটি চালু হবে।'))}>{icon}</button>;
  };
  return <div ref={box} className={`floating ${away && !open ? 'away' : ''} ${pathname === '/' && top ? 'on-picture' : ''}`}>
    {open && <section className="helpline" id="helpline" aria-label={t('হেল্পলাইন')}>
      <header><b>{t('হেল্পলাইন')}</b><button aria-label={t('বন্ধ করুন')} onClick={() => { setOpen(false); button.current?.focus(); }}><Icon name="close" /></button></header>
      <ul>{people.map((h) => <li key={h.id}><span><b>{local(h, 'name')}</b>{h.role && <small>{local({ ...h, role: h.role }, 'role')}</small>}</span>{link(h, 'call')}{link(h, 'chat')}</li>)}</ul>
    </section>}
    <button ref={button} className="help-button" aria-expanded={open} aria-controls={open ? 'helpline' : undefined} aria-label={t('হেল্পলাইন')} title={t('হেল্পলাইন')} onClick={() => setOpen(!open)}><Icon name={open ? 'close' : 'headset'} size={28} /><span aria-hidden="true">{t('হেল্পলাইন')}</span></button>
  </div>;
}
