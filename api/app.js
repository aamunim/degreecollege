// What the Android app shows, in one answer kept near visitors: however many phones ask,
// the database is read once per few minutes. Pictures are left out and given an address of their own.
import { createHash } from 'node:crypto';
import { all, latest, one, today, validId, where } from './_site.js';

const PIC = { notices: ['poster'], news: ['image'], teachers: ['photo'], albums: ['cover'], gallery: ['image'], slides: ['image', 'mobile'], videos: ['image'], settings: ['principalPhoto', 'logo'] };
// Drawn samples (SVG) are fine here: the app draws them itself and never runs what is inside.
const PICTURE = /^data:(image\/(?:jpeg|png|webp|svg\+xml))(;base64)?,([\s\S]+)$/;
/** The same item with short addresses in place of its pictures. The address changes with the picture, so phones may keep it. */
function light(col, d) {
  const out = { ...d };
  delete out.seo; delete out.googleClientId;
  for (const f of PIC[col] ?? []) if (out[f]?.startsWith('data:')) out[f] = `/api/app?pic=${col}/${d.id}/${f}&v=${createHash('sha1').update(out[f]).digest('hex').slice(0, 10)}`;
  return out;
}
const whole = (col) => all(col, []).then((rows) => rows.map((d) => light(col, d)));
const recent = (col, n) => latest(col, n).then((rows) => rows.filter((d) => (d.date ?? '') <= today()).map((d) => light(col, d)));

async function news() {
  const [rows, site] = await Promise.all([recent('notices', 80), one('settings', 'site', ['alertOn', 'alertText', 'alertTextEn'])]);
  return { notices: rows, alert: site?.alertOn && site.alertText ? { text: site.alertText, textEn: site.alertTextEn ?? '' } : null };
}
async function rest() {
  const names = ['pages', 'courses', 'teachers', 'routines', 'slides', 'albums', 'videos', 'videoAlbums'];
  const [site, stories, events, files, loose, ...lists] = await Promise.all([one('settings', 'site', []), recent('news', 40), latest('events', 30), latest('files', 100), latest('gallery', 1), ...names.map(whole)]);
  return { settings: light('settings', site ?? { id: 'site' }), news: stories, events, files, loosePhotos: loose.length > 0, ...Object.fromEntries(names.map((n, i) => [n, lists[i]])) };
}
/** One album's photos; `other` holds those from before albums existed. */
const album = async (id) => ({ photos: (id === 'other' ? await latest('gallery', 200) : await where('gallery', 'albumId', id)).map((d) => light('gallery', d)) });

const json = (data, seconds) => new Response(JSON.stringify(data), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': `public, max-age=0, s-maxage=${seconds}, stale-while-revalidate=${seconds * 4}` } });
function image(data) {
  const m = PICTURE.exec(data ?? '');
  if (!m) return new Response('not found', { status: 404 });
  const bytes = m[2] ? Buffer.from(m[3], 'base64') : Buffer.from(decodeURIComponent(m[3]));
  return new Response(bytes, { headers: { 'content-type': m[1], 'cache-control': 'public, max-age=31536000, s-maxage=31536000, immutable', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox" } });
}
export async function GET(request) {
  const q = new URL(request.url).searchParams, part = q.get('part'), id = q.get('id');
  try {
    if (part === 'notices') return json(await news(), 300);
    if (part === 'rest') return json(await rest(), 1800);
    if (part === 'album' && validId(id)) return json(await album(id), 1800);
    if (validId(q.get('photo'))) return image((await one('photos', q.get('photo'), ['image']))?.image);
    const [col, key, field] = (q.get('pic') ?? '').split('/');
    if (Object.hasOwn(PIC, col) && PIC[col].includes(field) && validId(key)) {
      const d = await one(col, key, ['date', field]);
      return image(d && ['notices', 'news'].includes(col) && (d.date ?? '') > today() ? '' : d?.[field]);
    }
    return new Response('bad address', { status: 400 });
  } catch { return new Response('try again', { status: 503, headers: { 'cache-control': 'no-store' } }); }
}
