// Sends the same page as always, but with the title, description and picture of what was asked for:
// Facebook, WhatsApp and Google read those before any script runs.
import { addressKey, all, asked, choices, find, fullTitle, HOME_TEXT, isHidden, isPublic, ITEMS, NAME, one, picture, SECTIONS, siteOf, summary, today, validId, xml } from './_site.js';

let shell;
async function getShell(request) {
  if (shell) return shell;
  const cookie = request.headers.get('cookie');
  for (let i = 0; i < 2; i++) {
    const r = await fetch(new URL('/app.html', request.url), { headers: cookie ? { cookie } : {}, signal: AbortSignal.timeout(4000) }).catch(() => null);
    const html = r?.ok ? await r.text() : '';
    if (html.includes('<div id="root">')) return (shell = html);
  }
  return '';
}
/** Sample details from the first day must not reach Google as facts. */
const real = (v) => (v && !/নমুনা|example\.com|XXX/i.test(v) ? v : undefined);
const latin = (v = '') => String(v).replace(/[০-৯]/g, (d) => '০১২৩৪৫৬৭৮৯'.indexOf(d));
function college(site, s) {
  const links = [s.facebook, s.youtube].filter((u) => /^https?:\/\//.test(u ?? ''));
  const year = /^\d{4}$/.exec(latin(s.established));
  return { '@type': 'CollegeOrUniversity', '@id': `${site}/#college`, name: s.name || NAME, alternateName: real(s.nameEn), url: `${site}/`, logo: `${site}/logo.svg`, image: `${site}/share.png`,
    telephone: real(latin(s.phone)), email: real(s.email), address: real(s.address) && { '@type': 'PostalAddress', streetAddress: s.address, addressCountry: 'BD' }, foundingDate: year?.[0], sameAs: links.length ? links : undefined };
}
/** What to say about the address, null when nothing is there. */
async function describe(col, id, site) {
  const { seo, site: s } = await choices();
  const name = s.name || NAME, by = { '@id': `${site}/#college` };
  if (col === 'home') {
    const text = seo.homeText || HOME_TEXT;
    return { title: seo.homeTitle || name, full: seo.homeTitle || name, text, path: '/', url: `${site}/`, seo, name, home: true, hidden: seo.closed, trail: [],
      graph: [college(site, s), { '@type': 'WebSite', '@id': `${site}/#site`, url: `${site}/`, name, alternateName: real(s.nameEn), description: text, inLanguage: 'bn', publisher: by }] };
  }
  const path = id ? `${col}/${id}` : col, hidden = isHidden(col, seo);
  const section = Object.hasOwn(SECTIONS, path) && SECTIONS[path];
  if (section) {
    const own = seo.sections?.[path.replace('/', '-')] ?? {};
    const graph = [];
    if (path === 'news') {
      const events = (await all('events', ['title', 'date', 'place'])).filter((e) => e.date >= today()).slice(0, 20);
      graph.push(...events.map((e) => ({ '@type': 'Event', name: e.title, startDate: e.date, eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode', location: { '@type': 'Place', name: e.place || name, address: real(s.address) || name }, organizer: by })));
    }
    if (path === 'courses') graph.push(...(await all('courses', ['name', 'description'])).map((c) => ({ '@type': 'Course', name: c.name, description: summary(c.description) || c.name, provider: { ...by, '@type': 'CollegeOrUniversity', name } })));
    const title = own.title || section[0];
    return { title, full: fullTitle(title, seo, name), text: own.text || `${section[1]}। ${name}`, path: `/${path}`, url: `${site}/${path}`, seo, name, hidden, graph,
      trail: [...(path === 'gallery/other' ? [[SECTIONS.gallery[0], 'gallery']] : []), [section[0], path]] };
  }
  const kind = Object.hasOwn(ITEMS, col) && ITEMS[col];
  if (!id || !kind || !validId(id)) return null;
  const d = await (kind.slug ? find : one)(kind.from ?? col, id, kind.fields);
  if (!d || !isPublic(col, d)) return null;
  const own = d.seo ?? {}, label = d[kind.title ?? 'title'];
  const title = own.title || label, role = [d.designation, d.department].filter(Boolean).join(', ');
  const text = own.text || summary([role, d.body ?? d.bio].filter(Boolean).join('। ')) || `${kind.about ?? label}। ${name}`;
  const image = kind.image && picture(d[kind.image]) ? `${site}/picture/${col}/${d.id}` : '';
  const url = `${site}/${col}/${d.slug || d.id}`;
  const parent = { teacher: 'people/teacher', page: '' }[col] ?? col;
  const graph = kind.type === 'article' ? [{ '@type': col === 'news' ? 'NewsArticle' : 'Article', headline: title.slice(0, 110), description: text, datePublished: d.date, image: image || `${site}/share.png`, mainEntityOfPage: url, inLanguage: 'bn',
    author: d.author ? { '@type': 'Person', name: d.author } : { ...by, '@type': 'CollegeOrUniversity', name }, publisher: { ...by, '@type': 'CollegeOrUniversity', name } }]
    : col === 'teacher' ? [{ '@type': 'Person', name: label, jobTitle: d.designation || undefined, image: image || undefined, url, worksFor: { ...by, '@type': 'CollegeOrUniversity', name } }] : [];
  return { title, full: fullTitle(title, seo, name), text, image, type: kind.type, date: kind.type === 'article' ? d.date : '', path: `/${col}/${id}`, url: own.canonical || url,
    seo, name, hidden: hidden || own.hide, square: col === 'teacher', graph, trail: [...(parent ? [[SECTIONS[parent][0], parent]] : []), [label, `${col}/${d.slug || d.id}`]] };
}
/** Where an address that no longer exists should lead, if an admin or a changed address said so. */
async function forward(path, here) {
  if (/^\/?index\.html?$/.test(path)) return '/';
  const key = addressKey(path);
  const to = key && (await one('redirects', encodeURIComponent(key), ['to']).catch(() => null))?.to;
  if (!to || !/^(\/(?!\/)|https:\/\/)/.test(to) || addressKey(to) === key || !URL.canParse(to, here)) return '';
  const next = new URL(to, here); // Written the way a header needs it, Bangla letters included.
  return to.startsWith('/') ? next.pathname + next.search + next.hash : next.href;
}
export async function GET(request) {
  const { col, id, path } = asked(request);
  const site = siteOf(request);
  // Without an answer from the database the page still opens, only with the general preview.
  const [html, found] = await Promise.all([getShell(request), describe(col, id, site).catch(() => undefined)]);
  const headers = { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' };
  if (!html) return new Response('<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="3"><p>পাতাটি আসছে, একটু অপেক্ষা করুন…</p>', { status: 503, headers: { ...headers, 'retry-after': '3' } });
  if (found === undefined) return new Response(html, { headers });
  if (!found) {
    const to = await forward(path, request.url);
    if (to) return new Response(null, { status: 301, headers: { location: to, 'cache-control': 'public, max-age=0, s-maxage=300' } });
  }
  if (!found) return new Response(html.replace('</head>', '<meta name="robots" content="noindex" /></head>'), { status: 404, headers });

  const { seo } = found;
  const crumbs = found.trail.length && { '@type': 'BreadcrumbList', itemListElement: [['হোম', ''], ...found.trail].map(([name, path], k) => ({ '@type': 'ListItem', position: k + 1, name, item: `${site}/${path}` })) };
  const graph = JSON.stringify({ '@context': 'https://schema.org', '@graph': [...found.graph, ...(crumbs ? [crumbs] : [])] }).replace(/</g, '\\u003c');
  const own = seo.shareAt ? `${site}/picture/site/${seo.shareAt}` : '';
  const meta = (name, content) => (content ? [`<meta name="${name}" content="${xml(content)}" />`] : []);
  const tags = [
    `<title>${xml(found.full)}</title>`,
    ...meta('description', found.text), ...meta('page-path', found.path),
    ...(found.hidden ? meta('robots', 'noindex') : [...meta('robots', 'max-image-preview:large'), `<link rel="canonical" href="${xml(found.url)}" />`]),
    ...(found.home ? [...meta('google-site-verification', seo.google), ...meta('msvalidate.01', seo.bing)] : []),
    ...Object.entries({
      'og:type': found.type ?? 'website', 'og:site_name': found.name, 'og:locale': 'bn_BD', 'og:url': found.url,
      'og:title': found.title, 'og:description': found.text, 'og:image': found.image || own || `${site}/share.png`,
      ...(found.image || own ? {} : { 'og:image:width': '1200', 'og:image:height': '630' }),
      ...(found.date ? { 'article:published_time': found.date } : {}),
    }).map(([k, v]) => `<meta property="${k}" content="${xml(v)}" />`),
    ...meta('twitter:card', found.image && found.square ? 'summary' : 'summary_large_image'),
    `<script type="application/ld+json">${graph}</script>`,
  ].join('\n    ');
  // The look is told at once, so a first visit does not start in another one.
  const { design } = (await choices()).site;
  const page = (['arch', 'river'].includes(design) ? html.replace('<html ', `<html data-design="${design}" `) : html).replace(/<!-- about -->[\s\S]*<!-- \/about -->/, () => tags);
  // Kept close to visitors for five minutes, so most visits never reach this function.
  return new Response(page, { headers: { ...headers, 'cache-control': 'public, max-age=0, s-maxage=300, stale-while-revalidate=600' } });
}
export const HEAD = GET;
