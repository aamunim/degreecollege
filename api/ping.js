// Tells Bing and the other IndexNow engines that a public item is new or changed.
// Anyone may call it, but it only ever names items that are on the site, each at most once in ten minutes.
import { addressOf, asked, choices, find, isHidden, isPublic, siteOf, validId } from './_site.js';

// Public by design: the same key stands in public/<key>.txt to prove the site is ours.
const KEY = '6aad0a8de3cd150e88a7b051cf25e3a6';
const COLS = { notices: 'notices', news: 'news', page: 'pages' };
const told = new Map();
const say = (status, text) => new Response(text, { status, headers: { 'cache-control': 'no-store', 'content-type': 'text/plain' } });

export async function POST(request) {
  const { col, id } = asked(request);
  if (!Object.hasOwn(COLS, col) || !validId(id)) return say(400, 'bad address');
  try {
    const [{ seo }, d] = await Promise.all([choices(), find(COLS[col], id, ['date', 'slug', 'seo'])]);
    if (!d || !isPublic(col, d)) return say(404, 'not public');
    if (seo.noPing || isHidden(col, seo) || d.seo?.hide || d.seo?.canonical) return say(200, 'kept quiet');
    const site = siteOf(request), url = addressOf(site, col, d);
    if (!site.startsWith('https://') && !process.env.INDEXNOW_URL) return say(200, 'not a public site');
    if (Date.now() - (told.get(url) ?? 0) < 600_000) return say(200, 'already told');
    if (told.size > 500) told.clear();
    told.set(url, Date.now());
    const r = await fetch(process.env.INDEXNOW_URL ?? 'https://api.indexnow.org/indexnow', { method: 'POST', signal: AbortSignal.timeout(6000), headers: { 'content-type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ host: new URL(site).host, key: KEY, keyLocation: `${site}/${KEY}.txt`, urlList: [url] }) });
    if (!r.ok) told.delete(url);
    return say(r.ok ? 200 : 502, `indexnow ${r.status}`);
  } catch { return say(503, 'try again'); }
}
