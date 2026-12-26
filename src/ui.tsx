import { useEffect, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useDesign } from './lib/design';
import { LILY } from './lib/scene';
import { servedTitle } from './lib/seo';
import { local, t, tr } from './lib/i18n';
import { num, dateParts, STATUS, useSettings } from './lib/util';
import type { Status } from './lib/types';

const PATHS = {
  home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', bell: 'M6 16V11a6 6 0 0112 0v5l2 2H4zM10 21h4', more: 'M4 5h6v6H4zM14 5h6v6h-6zM4 15h6v6H4zM14 15h6v6h-6z',
  moon: 'M20 14A8 8 0 0110 4a8 8 0 1010 10z', sun: 'M12 16a4 4 0 100-8 4 4 0 000 8zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2',
  eye: 'M2 12c3-5 6-7 10-7s7 2 10 7c-3 5-6 7-10 7s-7-2-10-7zM12 15a3 3 0 100-6 3 3 0 000 6z',
  menu: 'M4 6h16M4 12h16M4 18h16', close: 'M6 6l12 12M18 6L6 18', arrow: 'M5 12h14M13 6l6 6-6 6',
  back: 'M19 12H5M11 6l-6 6 6 6', down: 'M6 9l6 6 6-6',
  phone: 'M5 4h4l2 5-3 2a12 12 0 005 5l2-3 5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z',
  mail: 'M3 6h18v12H3zM3 7l9 6 9-6', pin: 'M12 21s7-6 7-11a7 7 0 10-14 0c0 5 7 11 7 11zM12 12a2 2 0 100-4 2 2 0 000 4z',
  person: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 4-6 8-6s8 2 8 6', book: 'M12 6c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zM12 6v14',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5', exam: 'M6 3h9l4 4v14H6zM9 10h7M9 14h7M9 18h4', award: 'M12 14a5 5 0 100-10 5 5 0 000 10zM9 13l-2 8 5-3 5 3-2-8',
  play: 'M8 5l11 7-11 7z', pause: 'M8 5v14M16 5v14', save: 'M12 4v11M7 11l5 5 5-5M5 20h14', search: 'M11 18a7 7 0 100-14 7 7 0 000 14zM16 16l4 4', share: 'M8 12l8-5M8 12l8 5M6 14a2 2 0 100-4 2 2 0 000 4zM18 8a2 2 0 100-4 2 2 0 000 4zM18 20a2 2 0 100-4 2 2 0 000 4z',
  folder: 'M3 6h7l2 2h9v11H3z', headset: 'M4 15v-3a8 8 0 0116 0v3M4 14h3v6H6a2 2 0 01-2-2zM20 14h-3v6h1a2 2 0 002-2zM18 20c0 1.500-1.500 2-4 2', form: 'M5 3h14v18H5zM9 8h6M9 12h6M9 16h3',
};
export type IconName = keyof typeof PATHS;
export const isIcon = (name: string): name is IconName => Object.hasOwn(PATHS, name);
export const Icon = ({ name, size }: { name: IconName; size?: number }) => <Glyph d={PATHS[name]} size={size} />;
export const Glyph = ({ d, size = 20 }: { d: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

export const Loading = () => <p className="state" role="status">{t('লোড হচ্ছে…')}</p>;
/** Grey shapes as big as what is coming, so that the page does not jump when it arrives. */
export const Hold = ({ like, n }: { like: 'board' | 'people' | 'news' | 'gates' | 'door-row' | 'wall'; n: number }) => {
  const box = { board: 'board', people: 'cards four', news: 'news-grid', gates: 'gates', 'door-row': 'door-row', wall: 'wall' }[like];
  return <div className={`hold hold-${like} ${box}`} role="status" aria-label={t('লোড হচ্ছে…')}>{Array.from({ length: n }, (_, k) => <span key={k} className={like === 'wall' ? ['big', '', '', 'wide'][k] : undefined} />)}</div>;
};
/** Loading, error and empty states for one list. */
export function Each<T>({ q, empty, hold, children }: { q: { data?: T[]; error?: boolean; reload: () => void }; empty: string; hold?: ReactNode; children: (rows: T[]) => ReactNode }) {
  if (q.error) return <p className="state">{t('তথ্য আনা যায়নি।')}{' '}<button className="link" onClick={q.reload}>{t('আবার চেষ্টা করুন')}</button></p>;
  if (!q.data) return hold ? <>{hold}</> : <Loading />;
  return q.data.length ? <>{children(q.data)}</> : <p className="state">{empty}</p>;
}
/** `trail` is the way back up: the pages this one belongs to. */
export function PageFrame({ title, trail = [], children }: { title: string; trail?: [label: string, to: string][]; children: ReactNode }) {
  const college = local(useSettings(), 'name');
  const { pathname } = useLocation();
  const river = useDesign() === 'river';
  useEffect(() => { document.title = servedTitle(pathname) ?? `${title} | ${college}`; }, [title, college, pathname]);
  return <><div className="page-title"><div className="wrap">
    {trail.length > 0 && <nav className="crumbs" aria-label={t('আপনি এখানে আছেন')}><Link to="/">{t('হোম')}</Link>{trail.map(([label, to]) => <Link key={to} to={to}>{label}</Link>)}</nav>}
    <h1>{title}</h1></div>{river ? <Drawing svg={LILY} /> : <Arcade />}</div><div className="wrap page-body">{children}</div></>;
}
export const DateBadge = ({ iso }: { iso: string }) => {
  const d = dateParts(iso);
  return <time className="badge-date" dateTime={iso}><span>{d.month}</span><b>{d.day}</b><i>{d.year}</i></time>;
};
export const Avatar = ({ src, name }: { src: string; name: string }) => (
  <div className="arch">{src ? <img src={src} alt={name} /> : <Icon name="person" size={72} />}</div>
);
export const Views = ({ n = 0 }: { n?: number }) => (
  <span className="views" title={`${num(n)} ${t('বার দেখা হয়েছে')}`}><Icon name="eye" size={18} /><span aria-hidden="true">{num(n)}</span><span className="sr">{num(n)}{' '}{t('বার দেখা হয়েছে')}</span></span>
);
export const StatusTag = ({ status }: { status: Status }) => <span className={`tag ${status}`}>{tr(STATUS[status])}</span>;
export const Logo = () => <img className="logo" src={useSettings().logo || '/logo.svg'} alt="" width={76} height={76} />;
export const Drawing = ({ svg }: { svg: string }) => <div className="drawing" dangerouslySetInnerHTML={{ __html: svg }} />;
/** The college veranda: a row of arches used as an edge. */
export const Arcade = () => (
  <svg className="arcade" height="34" width="100%" aria-hidden="true"><defs><pattern id="arcade" width="44" height="34" patternUnits="userSpaceOnUse"><path fillRule="evenodd" d="M0 0h44v34H0zM5 34V22a17 17 0 0134 0v12z" /></pattern></defs><rect width="100%" height="34" fill="url(#arcade)" /></svg>
);
