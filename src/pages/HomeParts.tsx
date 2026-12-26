import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { goodLink, isGold, spans } from '../lib/home';
import { activeLang, local, t } from '../lib/i18n';
import { Rich } from '../lib/rich';
import type { HomeButton, HomePart } from '../lib/types';
import { useFullPhoto, useSettings } from '../lib/util';
import { Icon, isIcon } from '../ui';

export function To({ to, className, style, children }: { to: string; className?: string; style?: React.CSSProperties; children: ReactNode }) {
  const look = { className, style };
  return to.startsWith('/') ? <Link to={to} {...look}>{children}</Link> : to.startsWith('tel:') ? <a href={to} {...look}>{children}</a> : <a href={to} target="_blank" rel="noreferrer" {...look}>{children}</a>;
}
/** The row of shortcuts. `up` when it follows the picture and overlaps it. */
export function Services({ rows, up }: { rows: HomeButton[]; up: boolean }) {
  const open = useSettings().admissionOpen;
  const gold = rows.find((b) => isGold(b, open));
  const plain = spans(rows.length - (gold ? 1 : 0));
  let k = 0;
  if (!rows.length) return null;
  return <nav className={`wrap services ${up ? '' : 'apart'} ${rows.length > 6 ? 'many' : ''}`} aria-label={t('দ্রুত সেবা')}>{rows.map((b) => (
    <To key={b.id} to={b.to} className={b === gold ? 'gold' : undefined} style={{ '--span': b === gold ? 6 : plain[k++] } as React.CSSProperties}><Icon name={isIcon(b.icon) ? b.icon : 'arrow'} size={34} /><span>{local(b, 'name')}</span></To>))}</nav>;
}
/** The heading an admin gave a part, otherwise the site's own. */
export const heading = (p: HomePart, own: string) => (activeLang() === 'en' && p.titleEn) || p.title || own;

/** A part written by the college. */
export function OwnPart({ part }: { part: HomePart }) {
  const image = useFullPhoto({ photoId: part.photoId, image: part.image ?? '' });
  const label = part.button && goodLink(part.link) ? local({ ...part, button: part.button }, 'button') : '';
  const title = heading(part, ''), text = local({ ...part, text: part.text ?? '' }, 'text');
  return <section className={`section own own-${part.own}`}><div className="wrap">
    {part.own === 'photo' && image && <img src={image} alt="" loading="lazy" />}
    <div>{title && <h2>{title}</h2>}{text && <Rich text={text} />}{label && <To className={`btn ${part.own === 'blue' ? 'gold' : ''}`} to={part.link!}>{label} <Icon name="arrow" size={18} /></To>}</div>
  </div></section>;
}
