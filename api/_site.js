// Shared by the functions here. Reads only what any visitor may read, so it needs no key.
export * from './_text.js';

const PROJECT = process.env.FIREBASE_PROJECT ?? 'hkadc-c7210';
const DOCS = `${process.env.FIRESTORE_URL ?? 'https://firestore.googleapis.com'}/v1/projects/${PROJECT}/databases/(default)/documents`;

/** The address search engines should remember: the college's own domain once it is connected in Vercel. */
export const siteOf = (request) => {
  const main = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return main ? `https://${main}` : new URL(request.url).origin;
};
/** What a rewritten address asked for. The host may pass on the visitor's own address or only our parameters, so both are understood. */
export function asked(request) {
  const url = new URL(request.url);
  if (url.pathname === '/') return { col: 'home', id: '' };
  const inside = url.pathname.startsWith('/api/'), q = url.searchParams;
  const path = inside ? q.get('path') ?? '' : url.pathname;
  const robots = path === '/robots.txt' || q.has('robots'), llms = path === '/llms.txt' || q.has('llms');
  if (inside && !q.has('path')) return { col: q.get('col') ?? '', id: q.get('id') ?? '', path: `${q.get('col') ?? ''}/${q.get('id') ?? ''}`, robots, llms };
  const parts = path.split('/').filter(Boolean);
  if (parts[0] === 'picture') parts.shift();
  const [col = '', id = ''] = parts.length > 2 || parts[0] === 'home' ? [] : parts;
  return { col, id, path, robots, llms };
}
export const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' });
/** A future date keeps a notice or news item off the site until then. */
export const isPublic = (col, d) => !['notices', 'news'].includes(col) || (d.date ?? '') <= today();
export const validId = (id) => /^[\w-]{1,80}$/.test(id ?? '');
export const xml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const value = (v) => v.mapValue ? Object.fromEntries(Object.entries(v.mapValue.fields ?? {}).map(([k, x]) => [k, value(x)])) : v.arrayValue ? (v.arrayValue.values ?? []).map(value) : v.stringValue ?? v.booleanValue ?? (v.integerValue !== undefined ? Number(v.integerValue) : v.doubleValue);
const row = (d) => ({ ...Object.fromEntries(Object.entries(d.fields ?? {}).map(([k, v]) => [k, value(v)])), id: d.name.split('/').pop() });
async function read(path, fields, more = '') {
  const query = fields.map((f) => `mask.fieldPaths=${f}`).join('&') + more;
  const r = await fetch(`${DOCS}/${path}?${query}`, { signal: AbortSignal.timeout(4000) });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`firestore ${r.status}`);
  return r.json();
}
/** One document, or null when there is none. */
export async function one(col, id, fields) {
  const d = await read(`${col}/${id}`, fields);
  return d && row(d);
}
/** By its own id, or by the short address an admin gave it. Ids made by the database have capitals, addresses never do. */
export async function find(col, key, fields) {
  const bySlug = async () => {
    const r = await fetch(`${DOCS}:runQuery`, { method: 'POST', signal: AbortSignal.timeout(4000), headers: { 'content-type': 'application/json' }, body: JSON.stringify({ structuredQuery: {
      from: [{ collectionId: col }], where: { fieldFilter: { field: { fieldPath: 'slug' }, op: 'EQUAL', value: { stringValue: key } } }, select: { fields: fields.map((fieldPath) => ({ fieldPath })) }, limit: 1 } }) });
    if (!r.ok) throw new Error(`firestore ${r.status}`);
    const hit = (await r.json()).find((x) => x.document);
    return hit ? row(hit.document) : null;
  };
  const [own, named] = await Promise.all([one(col, key, fields), /[A-Z]/.test(key) ? null : bySlug()]);
  return own ?? named;
}
const SITE = ['name', 'nameEn', 'phone', 'email', 'address', 'established', 'facebook', 'youtube'];
const SEO = ['sep', 'short', 'bare', 'homeTitle', 'homeText', 'sections', 'hide', 'closed', 'noAi', 'google', 'bing', 'shareAt', 'noPing'];
let known = { at: 0 };
/** The college's details and its SEO choices, asked for at most once a minute. */
export async function choices() {
  if (Date.now() - known.at > 60_000) {
    const [site, seo] = await Promise.all([one('settings', 'site', SITE), one('settings', 'seo', SEO)]);
    known = { at: Date.now(), site: site ?? {}, seo: seo ?? {} };
  }
  return known;
}
/** Kinds of pages the college chose to keep out of search engines. */
export const isHidden = (col, seo) => Boolean(seo.closed || seo.hide?.includes(col === 'teacher' ? 'people' : col));
export async function all(col, fields) {
  const rows = [];
  let next = '';
  do {
    const page = await read(col, fields, `&pageSize=300${next && `&pageToken=${encodeURIComponent(next)}`}`);
    rows.push(...(page?.documents ?? []).map(row));
    next = page?.nextPageToken ?? '';
  } while (next && rows.length < 20000);
  return rows;
}
/** The newest by date; what has no date is left out. */
export const latest = async (col, n) => ((await read(col, [], `&orderBy=${encodeURIComponent('date desc')}&pageSize=${n}`))?.documents ?? []).map(row);
export async function where(col, field, text) {
  const r = await fetch(`${DOCS}:runQuery`, { method: 'POST', signal: AbortSignal.timeout(6000), headers: { 'content-type': 'application/json' }, body: JSON.stringify({ structuredQuery: {
    from: [{ collectionId: col }], where: { fieldFilter: { field: { fieldPath: field }, op: 'EQUAL', value: { stringValue: text } } } } }) });
  if (!r.ok) throw new Error(`firestore ${r.status}`);
  return (await r.json()).filter((x) => x.document).map((x) => row(x.document));
}
/** Pictures are kept as data URLs. Drawn samples (SVG) cannot be used in a share preview. */
export const picture = (data = '') => /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(data);
/** Where each kind of item keeps its text and picture. */
export const ITEMS = {
  notices: { fields: ['title', 'body', 'date', 'poster', 'slug', 'seo'], slug: true, image: 'poster', type: 'article' },
  news: { fields: ['title', 'body', 'date', 'image', 'author', 'slug', 'seo'], slug: true, image: 'image', type: 'article' },
  teacher: { from: 'teachers', fields: ['name', 'designation', 'department', 'bio', 'photo'], title: 'name', image: 'photo', type: 'profile' },
  gallery: { from: 'albums', fields: ['title', 'date', 'cover'], image: 'cover', about: 'ছবির অ্যালবাম' },
  videos: { from: 'videoAlbums', fields: ['title', 'date'], about: 'ভিডিও অ্যালবাম' },
  page: { from: 'pages', fields: ['title', 'body', 'slug', 'seo'], slug: true },
};
/** The address this item should be known by. */
export const addressOf = (site, col, d) => `${site}/${col}/${d.slug || d.id}`;
