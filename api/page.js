// Sends the same page as always, but with the title, description and picture of what was asked for:
// Facebook, WhatsApp and Google read those before any script runs.
import { asked, isPublic, ITEMS, NAME, one, picture, SECTIONS, siteOf, summary, validId, xml } from './_site.js';

let shell;
async function getShell(request) {
  if (shell) return shell;
  const cookie = request.headers.get('cookie');
  for (let i = 0; i < 2; i++) {
    const r = await fetch(new URL('/index.html', request.url), { headers: cookie ? { cookie } : {}, signal: AbortSignal.timeout(4000) }).catch(() => null);
    const html = r?.ok ? await r.text() : '';
    if (html.includes('<div id="root">')) return (shell = html);
  }
  return '';
}
/** What to say about the address, null when nothing is there. */
async function describe(col, id) {
  const path = id ? `${col}/${id}` : col;
  const section = Object.hasOwn(SECTIONS, path) && SECTIONS[path];
  if (section) return { title: section[0], text: `${section[1]}। ${NAME}` };
  const kind = Object.hasOwn(ITEMS, col) && ITEMS[col];
  if (!id || !kind || !validId(id)) return null;
  const d = await one(kind.from ?? col, id, kind.fields);
  if (!d || !isPublic(col, d)) return null;
  const role = [d.designation, d.department].filter(Boolean).join(', ');
  return {
    title: d[kind.title ?? 'title'], type: kind.type, date: kind.type === 'article' ? d.date : '',
    text: summary([role, d.body ?? d.bio].filter(Boolean).join('। ')) || `${kind.about ?? d[kind.title ?? 'title']}। ${NAME}`,
    image: kind.image && picture(d[kind.image]) ? `/picture/${col}/${id}` : '',
  };
}
export async function GET(request) {
  const { col, id } = asked(request);
  // Without an answer from the database the page still opens, only with the general preview.
  const [html, found] = await Promise.all([getShell(request), describe(col, id).catch(() => undefined)]);
  const headers = { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' };
  if (!html) return new Response('<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="3"><p>পাতাটি আসছে, একটু অপেক্ষা করুন…</p>', { status: 503, headers: { ...headers, 'retry-after': '3' } });
  if (found === undefined) return new Response(html, { headers });
  if (!found) return new Response(html.replace('</head>', '<meta name="robots" content="noindex" /></head>'), { status: 404, headers });

  const site = siteOf(request), url = `${site}/${col}${id && `/${id}`}`;
  const title = `${found.title} | ${NAME}`;
  const tags = [
    `<title>${xml(title)}</title>`,
    `<meta name="description" content="${xml(found.text)}" />`,
    `<link rel="canonical" href="${xml(url)}" />`,
    ...Object.entries({
      'og:type': found.type ?? 'website', 'og:site_name': NAME, 'og:locale': 'bn_BD', 'og:url': url,
      'og:title': found.title, 'og:description': found.text, 'og:image': `${site}${found.image || '/share.png'}`,
      ...(found.image ? {} : { 'og:image:width': '1200', 'og:image:height': '630' }),
      ...(found.date ? { 'article:published_time': found.date } : {}),
    }).map(([k, v]) => `<meta property="${k}" content="${xml(v)}" />`),
    `<meta name="twitter:card" content="${found.image && col === 'teacher' ? 'summary' : 'summary_large_image'}" />`,
  ].join('\n    ');
  const page = html.replace(/<!-- about -->[\s\S]*<!-- \/about -->/, () => tags);
  // Kept close to visitors for five minutes, so most visits never reach this function.
  return new Response(page, { headers: { ...headers, 'cache-control': 'public, max-age=0, s-maxage=300, stale-while-revalidate=600' } });
}
export const HEAD = GET;
