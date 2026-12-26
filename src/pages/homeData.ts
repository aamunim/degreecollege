import { local, t } from '../lib/i18n';
import type { Filter } from '../lib/store';
import type { Album, HomePart, Photo, Video } from '../lib/types';
import { num, byDate, isCurrent, isPublished, useList } from '../lib/util';
import { useUpcoming } from './Public';

export type Moment = { id: string; title: string; image?: string; to?: string; video?: Video; note?: string };
function moments(videos: Video[], albums: Album[], loose: Photo[]): Moment[] {
  const v = videos.slice(0, 3).map((x): Moment => ({ id: x.id, title: local(x, 'title'), video: x }));
  const a = albums.map((x): Moment => ({ id: x.id, title: local(x, 'title'), image: x.cover, to: `/gallery/${x.id}`, note: `${num(x.count)}${t('টি ছবি').replace(/^(?=\w)/, ' ')}` }));
  const p = loose.map((x): Moment => ({ id: x.id, title: local(x, 'title'), image: x.image, to: `/gallery/${x.albumId || 'other'}` }));
  const mixed = [0, 1, 2, 3].flatMap((k) => [v[k], a[k]]).filter(Boolean);
  return [...mixed, ...p.filter((x) => !a.some((y) => y.image === x.image))].slice(0, 7);
}

/** What the home pages of the newer designs show, whichever way they lay it out. */
export function useHomeData(parts: HomePart[]) {
  const part = (id: string) => parts.find((p) => p.id === id);
  // Nothing is fetched for parts that are switched off.
  const need = (id: string, filter: Filter) => (part(id) ? filter : null);
  const latest = useList('notices', { sort: ['date', 'desc'], limit: 30 });
  const pinned = useList('notices', { where: ['pinned', true] });
  const all = latest.data && [...(pinned.data ?? []), ...latest.data.filter((n) => !n.pinned)].filter(isCurrent).sort((a, b) => Number(b.pinned) - Number(a.pinned) || byDate(a, b));
  const courses = useList('courses', need('courses', {}));
  const teachers = useList('teachers', need('teachers', { sort: ['order', 'asc'], limit: Math.max(12, (part('teachers')?.count ?? 0) * 2) }));
  // A few extra, because items waiting for their day come back too.
  const news = useList('news', need('news', { sort: ['date', 'desc'], limit: 6 + (part('news')?.count || 3) }));
  const top = useList('news', need('news', { where: ['featured', true] })).data?.filter(isPublished)[0];
  const events = useUpcoming(3);
  const albumList = useList('albums', need('gallery', { sort: ['date', 'desc'], limit: 8 })), looseList = useList('gallery', need('gallery', { sort: ['date', 'desc'], limit: 7 })), videoList = useList('videos', need('gallery', { sort: ['date', 'desc'], limit: 4 }));
  const waiting = [albumList, looseList, videoList].some((q) => !q.data && !q.error);
  const albums = (albumList.data ?? []).filter((a) => a.count > 0).slice(0, 4);
  const loose = looseList.data ?? [];
  const fill = useList('gallery', albums.length ? need('gallery', { where: ['albumId', albums[0].id] }) : null).data ?? [];
  const videos = videoList.data ?? [];
  const lead = useList('videos', need('gallery', { where: ['featured', true] })).data?.[0] ?? videos[0];
  const wall = moments(lead ? [lead, ...videos.filter((v) => v.id !== lead.id)] : [], albums, [...fill, ...loose]);
  const ordered = news.data && [...(top ? [top] : []), ...news.data.filter((n) => isPublished(n) && n.id !== top?.id)];
  return { part, latest, all, courses, teachers, news: { ...news, data: ordered }, events, waiting, lead, wall };
}
