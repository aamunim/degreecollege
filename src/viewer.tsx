import { useEffect, useRef, useState, type ReactNode } from 'react';
import { local, t } from './lib/i18n';
import { store } from './lib/store';
import type { Video } from './lib/types';
import { fmtDate, num, useFullPhoto } from './lib/util';
import { videoSource } from './lib/video';
import { Icon } from './ui';

type Pic = { id: string; title?: string; image?: string; photoId?: string };
function Box({ label, close, className = '', onKey, children }: { label: string; close: () => void; className?: string; onKey?: (key: string) => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current!; d.showModal(); return () => d.close(); }, []);
  return <dialog ref={ref} className={`viewer ${className}`} aria-label={label} onCancel={(e) => { e.preventDefault(); close(); }} onKeyDown={(e) => onKey?.(e.key)} onClick={(e) => { if (e.target === e.currentTarget) close(); }}>{children}</dialog>;
}
/** Full-screen photos with next, previous, swipe, slide show and download. */
export function Viewer({ photos, start, playing = false, close }: { photos: Pic[]; start: number; playing?: boolean; close: () => void }) {
  const [at, setAt] = useState(start);
  const [play, setPlay] = useState(playing);
  const touch = useRef(0);
  const p = photos[at];
  const go = (by: number) => setAt((i) => (i + by + photos.length) % photos.length);
  const src = useFullPhoto({ photoId: p.photoId, image: p.image ?? '' });
  // Fetch the next one early so the slide show does not wait.
  const next = photos[(at + 1) % photos.length];
  useFullPhoto({ photoId: next.photoId, image: '' });
  useEffect(() => { if (!play || !src) return; const timer = setTimeout(() => go(1), 3500); return () => clearTimeout(timer); }, [play, at, src]);
  const title = local({ ...p, title: p.title ?? '' }, 'title');
  return <Box label={t('ছবি')} close={close} onKey={(k) => { if (k === 'ArrowLeft') go(-1); if (k === 'ArrowRight') go(1); }}>
    {src ? <img key={p.id} src={src} alt={title} onTouchStart={(e) => { touch.current = e.touches[0].clientX; }} onTouchEnd={(e) => { const d = e.changedTouches[0].clientX - touch.current; if (Math.abs(d) > 45) go(d < 0 ? 1 : -1); }} /> : <p role="status">{t('লোড হচ্ছে…')}</p>}
    <p>{title && <b>{title}</b>} {num(at + 1)} / {num(photos.length)}</p>
    {photos.length > 1 && <><button className="v-prev" aria-label={t('আগের ছবি')} onClick={() => go(-1)}><Icon name="back" size={26} /></button><button className="v-next" aria-label={t('পরের ছবি')} onClick={() => go(1)}><Icon name="arrow" size={26} /></button></>}
    <div className="v-tools">
      {photos.length > 1 && <button aria-pressed={play} onClick={() => setPlay(!play)}><Icon name="play" /> {play ? t('থামান') : t('স্লাইড শো')}</button>}
      {src && <a href={src} download={`photo-${at + 1}`}><Icon name="save" /> {t('নামান')}</a>}
      <button aria-label={t('বন্ধ করুন')} onClick={close}><Icon name="close" /></button>
    </div>
  </Box>;
}

/** The player loads only after a click, so pages with many videos stay fast. */
export function VideoPlayer({ video, close }: { video: Pick<Video, 'title' | 'url' | 'tall'>; close: () => void }) {
  const src = videoSource(video.url);
  const title = local(video, 'title');
  return <Box label={title} close={close} className="player">
    <div className={`tube ${video.tall || src?.tall ? 'tall' : ''}`}>
      {store.demo && video.url.endsWith('/sampleVideo') ? <p>{t('নমুনা: আসল লিংক দিলে ভিডিওটি এখানে চলবে।')}</p>
        : src ? <iframe src={src.embed} title={title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
          : <p><a href={video.url} target="_blank" rel="noreferrer">{t('ভিডিওটি খুলুন')}</a></p>}</div>
    <p>{title}</p>
    <div className="v-tools"><button aria-label={t('বন্ধ করুন')} onClick={close}><Icon name="close" /></button></div>
  </Box>;
}
export const Cover = ({ video }: { video?: Video }) => {
  const src = video && (video.image || videoSource(video.url)?.cover);
  return src ? <img src={src} alt="" loading="lazy" /> : <span className="no-cover" />;
};
export function VideoCard({ video: v }: { video: Video }) {
  const [open, setOpen] = useState(false);
  return <><button className="vid" onClick={() => setOpen(true)}><span className="shot"><Cover video={v} /><i><Icon name="play" size={26} /></i></span><b>{local(v, 'title')}</b><small>{fmtDate(v.date)}</small></button>
    {open && <VideoPlayer video={v} close={() => setOpen(false)} />}</>;
}
