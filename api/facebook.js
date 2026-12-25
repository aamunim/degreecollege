// Keeps the college's Facebook page in step with the site, for the admin app.
// The page's token stays here and never reaches a phone. Who is asking is settled by the database:
// everything is read and written with the caller's own login, so firestore.rules apply.
import { createHash } from 'node:crypto';
import { siteOf, today, validId } from './_site.js';

const PROJECT = process.env.FIREBASE_PROJECT ?? 'hkadc-c7210';
const DB = () => `${process.env.FIRESTORE_URL ?? 'https://firestore.googleapis.com'}/v1/projects/${PROJECT}/databases/(default)/documents`;
const GRAPH = () => process.env.FB_GRAPH_URL ?? 'https://graph.facebook.com';
const COLS = { notices: 'notices', news: 'news', videos: 'videos', slides: '', albums: 'gallery' };
const MAX = 20; // photos in one post

const say = (status, data) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
class Stop extends Error { constructor(status, code, detail = '') { super(code); Object.assign(this, { status, code, detail }); } }

// ---------- The database, as the caller ----------
const plain = (v) => v.mapValue ? object(v.mapValue.fields) : v.arrayValue ? (v.arrayValue.values ?? []).map(plain) : v.integerValue !== undefined ? Number(v.integerValue) : v.stringValue ?? v.booleanValue ?? v.doubleValue ?? null;
const object = (f = {}) => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, plain(v)]));
const wrap = (v) => v === null ? { nullValue: null } : typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'number' ? { integerValue: String(v) } : Array.isArray(v) ? { arrayValue: { values: v.map(wrap) } } : typeof v === 'object' ? { mapValue: { fields: fields(v) } } : { stringValue: v };
const fields = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, wrap(v)]));
const row = (d) => ({ ...object(d.fields), id: d.name.split('/').pop() });
const database = (key) => {
  const ask = async (path, body, method = body ? 'POST' : 'GET') => {
    const r = await fetch(DB() + path, { method, signal: AbortSignal.timeout(9000), headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' }, ...(body && { body: JSON.stringify(body) }) });
    if (r.status === 404) return null;
    if (r.status === 401 || r.status === 403) throw new Stop(403, 'not-allowed');
    if (!r.ok) throw new Stop(503, 'database', r.status);
    return r.json();
  };
  return {
    one: async (col, id) => { const d = await ask(`/${col}/${id}`); return d && row(d); },
    where: async (col, field, text) => (await ask(':runQuery', { structuredQuery: { from: [{ collectionId: col }], where: { fieldFilter: { field: { fieldPath: field }, op: 'EQUAL', value: { stringValue: text } } } } })).filter((x) => x.document).map((x) => row(x.document)),
    set: (col, id, data) => ask(`/${col}/${id}?currentDocument.exists=true&${Object.keys(data).map((k) => `updateMask.fieldPaths=${k}`).join('&')}`, { fields: fields(data) }, 'PATCH'),
  };
};
/** The caller's database, once they are known to be an admin who may change the website. */
async function admin(request) {
  const key = /^Bearer (\S+)$/.exec(request.headers.get('authorization') ?? '')?.[1];
  let uid;
  // Only to know which document to ask for: the database refuses a token that is forged or expired.
  try { uid = JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString()).user_id; } catch { /* below */ }
  if (!validId(uid)) throw new Stop(401, 'sign-in');
  const db = database(key), me = await db.one('admins', uid);
  if (!me || me.active === false || !((me.role ?? 'owner') === 'owner' || me.areas?.includes('website'))) throw new Stop(403, 'not-allowed');
  return db;
}

// ---------- The page ----------
async function graph(path, data, method = data ? 'POST' : 'GET') {
  const token = process.env.FB_PAGE_TOKEN;
  let body;
  if (data instanceof FormData) body = data; else if (data) body = new URLSearchParams(data);
  const r = await fetch(`${GRAPH()}/${path}`, { method, body, signal: AbortSignal.timeout(25_000), headers: { authorization: `Bearer ${token}` } });
  const out = await r.json().catch(() => ({}));
  if (r.ok && !out.error) return out;
  const { code, error_subcode: sub, message = '' } = out.error ?? {};
  if (code === 190 || code === 102) throw new Stop(502, 'token', message);
  if (code === 10 || (code >= 200 && code < 300)) throw new Stop(502, 'permission', message);
  if ([4, 17, 32, 368, 613].includes(code)) throw new Stop(502, 'slow-down', message);
  if (code === 100 && sub === 33 || r.status === 404) throw new Stop(502, 'gone', message);
  throw new Stop(502, 'facebook', message || String(r.status));
}
const page = () => process.env.FB_PAGE_ID;
const erase = (id) => graph(id, undefined, 'DELETE').catch((e) => { if (e.code !== 'gone') throw e; });

// Drawn samples (SVG) are not photos and stay off the page.
const JPEG = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/;
/** Sends pictures without showing them yet; the post then collects them. */
async function upload(list, when) {
  const ids = [];
  for (let i = 0; i < list.length; i += 4) ids.push(...await Promise.all(list.slice(i, i + 4).map(async (data) => {
    const [, type, text] = JPEG.exec(data), form = new FormData();
    form.set('source', new Blob([Buffer.from(text, 'base64')], { type }), 'photo.jpg');
    form.set('published', 'false');
    if (when) form.set('temporary', 'true');
    return (await graph(`${page()}/photos`, form)).id;
  })));
  return ids;
}
async function post({ message, link, pictures, when }) {
  const ids = await upload(pictures, when);
  const data = { message, ...(link && !ids.length && { link }), ...Object.fromEntries(ids.map((id, i) => [`attached_media[${i}]`, JSON.stringify({ media_fbid: id })])), ...(when && { published: 'false', scheduled_publish_time: String(when) }) };
  return { id: (await graph(`${page()}/feed`, data)).id, photos: ids };
}

/** The site's light formatting as plain words. */
const words = (s = '') => s.replace(/\*\*(.+?)\*\*/g, '$1').replace(/\[([^\]]+)\]\((https?:[^\s)]+)\)/g, (_, a, b) => (a === b ? a : `${a} (${b})`)).replace(/^\s*[-*]\s+/gm, '• ').trim();
const cut = (s, n) => (s.length > n ? `${s.slice(0, s.lastIndexOf(' ', n) > n / 2 ? s.lastIndexOf(' ', n) : n)}…` : s);
/** Midnight in Dhaka when the item appears on the site, or 0 when it already has. */
function moment(date) {
  if (!date || date <= today()) return 0;
  const at = Date.parse(`${date}T00:00:00+06:00`), left = at - Date.now();
  if (left > 28 * 864e5) throw new Stop(409, 'too-far');
  return left < 15 * 60_000 ? Math.floor((Date.now() + 16 * 60_000) / 1000) : Math.floor(at / 1000);
}
async function pictured(db, d, thumb, ids) {
  const full = (await Promise.all(ids.filter(validId).slice(0, MAX).map((id) => db.one('photos', id)))).map((p) => p?.image);
  return [...(full.some(Boolean) ? [] : [d[thumb]]), ...full].filter((x) => JPEG.test(x ?? ''));
}
/** What a post about this item says and shows. */
async function describe(db, site, col, d, pages) {
  const url = `${site}/${COLS[col]}${['notices', 'news'].includes(col) ? `/${d.slug || d.id}` : ''}`;
  const say = (...parts) => parts.filter(Boolean).join('\n\n');
  if (col === 'notices') {
    const shown = [d.photoId, ...(d.files ?? []).filter((f) => f.kind === 'image').map((f) => f.ids?.[0])].filter(Boolean);
    return { message: say(`${d.urgent ? 'জরুরি ' : ''}নোটিশ: ${d.title}`, cut(words(d.body), 3000), `বিস্তারিত ও ফাইল: ${url}`), link: url, pictures: [...pages, ...await pictured(db, d, 'poster', shown)].slice(0, MAX), when: moment(d.date) };
  }
  if (col === 'news') return { message: say(d.title, cut(words(d.body), 3000), `ওয়েবসাইটে পড়ুন: ${url}`), link: url, pictures: [...(JPEG.test(d.image ?? '') ? [d.image] : []), ...await pictured(db, {}, '', d.photoIds ?? [])].slice(0, MAX), when: moment(d.date) };
  if (col === 'videos') return { message: d.title, link: d.url, pictures: [], when: 0 };
  return { message: say(d.title, d.text, /^https?:/.test(d.link ?? '') ? d.link : `${site}${d.link || '/'}`), link: site, pictures: await pictured(db, d, 'image', [d.photoId ?? '']), when: moment(d.from) };
}

// ---------- What the app asks for ----------
/** Makes the page match the item: a new post, a changed one, or none. */
async function sync(db, site, col, d, pages) {
  const old = d.fb ?? {};
  if (old.from) return { state: 'theirs' }; // it came from the page, so the page's own post is left alone
  if (col === 'albums') return album(db, site, d);
  const hidden = col === 'slides' && (d.on === false || (d.until && d.until < today()));
  if (!d.share || hidden) {
    if (old.id && !hidden) await erase(old.id);
    await db.set(col, d.id, { fbDue: false, ...(!hidden && { fb: {} }) });
    return { state: hidden ? 'waiting' : 'none' };
  }
  if (col === 'videos' && /^https?:\/\/([\w-]+\.)?(facebook\.com|fb\.watch)\//.test(d.url ?? '')) { await db.set(col, d.id, { fbDue: false }); return { state: 'theirs' }; }
  const want = await describe(db, site, col, d, pages);
  const look = createHash('sha1').update(JSON.stringify([want.pictures, want.pictures.length ? '' : want.link])).digest('hex').slice(0, 16);
  let id = old.id;
  const planned = old.when * 1000 > Date.now() ? old.when : 0;
  if (id && old.look === look && planned === want.when) {
    try { await graph(id, { message: want.message }); } catch (e) { if (e.code !== 'gone') throw e; id = ''; }
  } else id = '';
  const fresh = !id;
  if (fresh) id = (await post(want)).id;
  try { await db.set(col, d.id, { fb: { id, look, when: want.when, at: new Date().toISOString() }, fbDue: false }); }
  catch (e) { if (fresh) await erase(id).catch(() => {}); throw e; } // a post the site does not know of would be sent twice
  // The pictures of a post cannot be changed, so a new post took its place.
  if (old.id && old.id !== id) await erase(old.id).catch(() => {});
  return { state: want.when ? 'planned' : 'posted' };
}
async function album(db, site, d) {
  const url = `${site}/gallery/${d.id}`, all = (await db.where('gallery', 'albumId', d.id)).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  if (!d.share) {
    for (const id of d.fbPosts ?? []) await erase(id);
    for (const p of all.filter((x) => x.fb)) await db.set('gallery', p.id, { fb: '' });
    await db.set('albums', d.id, { fbDue: false, fbPosts: [] });
    return { state: 'none' };
  }
  const fresh = all.filter((p) => !p.fb), batch = fresh.slice(0, MAX), ready = [];
  for (const p of batch) { const [data] = await pictured(db, p, 'image', [p.photoId ?? '']); if (data) ready.push([p, data]); }
  const posts = [...(d.fbPosts ?? [])];
  if (ready.length) {
    const made = await post({ message: `${d.title}${posts.length ? ' (আরও ছবি)' : ''}\n\nওয়েবসাইটে সব ছবি: ${url}`, pictures: ready.map(([, data]) => data), when: 0 });
    posts.push(made.id);
    // The post first: if a later step fails, it can still be found and removed.
    await db.set('albums', d.id, { fbPosts: posts });
    await Promise.all(ready.map(([p], i) => db.set('gallery', p.id, { fb: made.photos[i] })));
  }
  for (const p of batch.filter((x) => !ready.some(([r]) => r === x))) await db.set('gallery', p.id, { fb: '-' }); // a drawn sample
  const more = fresh.length > batch.length;
  if (!more) await db.set('albums', d.id, { fbDue: false });
  return { state: 'posted', more };
}
async function remove(db, col, ids) {
  for (const id of ids) {
    const d = await db.one(col, id);
    if (!d || d.fb?.from) continue;
    const posts = col === 'albums' ? d.fbPosts ?? [] : col === 'gallery' ? [d.fb].filter((x) => x && x !== '-') : [d.fb?.id].filter(Boolean);
    for (const p of posts) await erase(p);
  }
  return { state: 'none' };
}
/** The page's latest posts, for bringing them to the site. */
async function posts() {
  const { data = [] } = await graph(`${page()}/posts?limit=25&fields=${encodeURIComponent('id,message,created_time,permalink_url,full_picture,attachments{media_type,url,media,subattachments.limit(20){media_type,url,media}}')}`);
  return data.map((p) => {
    const first = p.attachments?.data?.[0], parts = first?.subattachments?.data ?? (first ? [first] : []);
    const pictures = parts.filter((x) => x.media_type !== 'video').map((x) => x.media?.image?.src).filter(Boolean);
    const video = parts.find((x) => x.media_type === 'video')?.url ?? '';
    return { id: p.id, text: p.message ?? '', at: p.created_time, link: p.permalink_url, video, cover: p.full_picture ?? '', pictures: pictures.length || video ? pictures : [p.full_picture].filter(Boolean) };
  });
}

async function answer(work) {
  try { return say(200, await work()); }
  catch (e) { return e instanceof Stop ? say(e.status, { error: e.code, detail: String(e.detail).slice(0, 200) }) : say(503, { error: 'try-again' }); }
}
const connected = () => { if (!process.env.FB_PAGE_TOKEN || !validId(page())) throw new Stop(409, 'not-connected'); };
export const GET = (request) => answer(async () => {
  await admin(request);
  connected();
  if (new URL(request.url).searchParams.get('part') === 'posts') return { posts: await posts() };
  const { name, link = '' } = await graph(`${page()}?fields=name,link`);
  return { name, link };
});
export const POST = (request) => answer(async () => {
  const db = await admin(request);
  connected();
  const { action, col, id, ids = [id], pages = [] } = await request.json().catch(() => ({}));
  if (!Object.hasOwn(COLS, col) && !(action === 'remove' && col === 'gallery')) throw new Stop(400, 'bad-request');
  if (!Array.isArray(ids) || !ids.length || ids.length > 100 || !ids.every(validId) || !Array.isArray(pages) || pages.length > 6 || !pages.every((p) => typeof p === 'string' && JPEG.test(p))) throw new Stop(400, 'bad-request');
  if (action === 'remove') return remove(db, col, ids);
  const d = await db.one(col, ids[0]);
  if (!d) throw new Stop(404, 'no-item');
  return sync(db, siteOf(request), col, d, pages);
});
