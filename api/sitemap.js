// sitemap.xml lists every public page for search engines; robots.txt tells them where it is.
import { addressOf, all, asked, choices, HOME_TEXT, NAME, isHidden, isPublic, SECTIONS, siteOf, summary, xml } from './_site.js';

/** A plain guide to the site for AI assistants, following llmstxt.org. */
async function guide(site) {
  const { seo, site: s } = await choices();
  if (seo.closed || seo.noAi) return new Response('not offered', { status: 404 });
  const shown = (col) => (rows) => (isHidden(col, seo) ? [] : rows.filter((r) => isPublic(col, r) && !r.seo?.hide));
  const [pages, notices, news] = await Promise.all([all('pages', ['title', 'slug', 'seo']).then(shown('page')), all('notices', ['title', 'date', 'slug', 'seo']).then(shown('notices')), all('news', ['title', 'date', 'slug', 'seo']).then(shown('news'))]);
  const word = (t) => summary(t, 200).replace(/[[\]]/g, ' ');
  const link = (col) => (r) => `- [${word(r.title)}](${addressOf(site, col, r)})${r.date ? `: ${r.date}` : ''}`;
  const recent = (rows) => rows.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 20);
  const part = (name, lines) => (lines.length ? `\n## ${name}\n\n${lines.join('\n')}\n` : '');
  const text = `# ${s.name || NAME}\n\n> ${summary(seo.homeText || HOME_TEXT, 300)}\n${part('পাতা', [...Object.entries(SECTIONS).filter(([p]) => p !== 'gallery/other' && !isHidden(p.split('/')[0], seo)).map(([p, [t, d]]) => `- [${t}](${site}/${p}): ${d}`), ...pages.map(link('page'))])}${part('সাম্প্রতিক নোটিশ', recent(notices).map(link('notices')))}${part('সংবাদ', recent(news).map(link('news')))}`;
  return new Response(text, { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=0, s-maxage=3600' } });
}
export async function GET(request) {
  const site = siteOf(request);
  if (asked(request).llms) return guide(site).catch(() => new Response('try again later', { status: 503, headers: { 'cache-control': 'no-store' } }));
  if (asked(request).robots) {
    const { seo } = await choices().catch(() => ({}));
    if (!seo) return new Response('try again later', { status: 503, headers: { 'cache-control': 'no-store' } });
    const ai = seo.noAi ? `${['GPTBot', 'ClaudeBot', 'Google-Extended', 'CCBot', 'meta-externalagent', 'Bytespider'].map((b) => `User-agent: ${b}`).join('\n')}\nDisallow: /\n\n` : '';
    return new Response(`${ai}User-agent: *\nDisallow: /admin\nDisallow: /student\nDisallow: /login\n${seo.closed ? '' : `\nSitemap: ${site}/sitemap.xml\n`}`, { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=0, s-maxage=600' } });
  }
  try {
    const { seo } = await choices();
    if (seo.closed) return new Response('not offered', { status: 404 });
    const [notices, news, pages, teachers, albums, videoAlbums, videos, loose, files, routines] = await Promise.all([
      all('notices', ['date', 'slug', 'seo']), all('news', ['date', 'slug', 'seo']), all('pages', ['slug', 'seo']), all('teachers', ['kind']), all('albums', ['date', 'count']),
      all('videoAlbums', ['date']), all('videos', ['albumId']), all('gallery', ['albumId', 'date']), all('files', ['kind']), all('routines', ['day']),
    ]);
    const single = loose.filter((p) => p.date);
    const full = albums.filter((a) => a.count > 0);
    // Pages that would only say "nothing here yet" are left out.
    const has = {
      notices: notices.length, news: news.length, routine: routines.length, gallery: full.length || single.length, 'gallery/other': single.length, videos: videos.length,
    };
    const filled = (path) => {
      const [part, kind] = path.split('/');
      if (part === 'people') return teachers.some((p) => p.kind === kind);
      if (part === 'files') return files.some((f) => f.kind === kind);
      return has[path] ?? true;
    };
    const open = (rows) => rows.filter((r) => !r.seo?.hide && !r.seo?.canonical);
    const dated = (part, rows) => rows.map((r) => [`${part}/${encodeURIComponent(r.slug || r.id)}`, r.date]);
    const list = [[''], ...Object.keys(SECTIONS).filter(filled).map((p) => [p]),
      ...dated('notices', open(notices).filter((n) => isPublic('notices', n))), ...dated('news', open(news).filter((n) => isPublic('news', n))),
      ...dated('page', open(pages)), ...teachers.map((p) => [`teacher/${encodeURIComponent(p.id)}`]),
      ...dated('gallery', full), ...dated('videos', videoAlbums.filter((a) => videos.some((v) => v.albumId === a.id)))].filter(([path]) => !isHidden(path.split('/')[0], seo));
    const urls = list.map(([path, date]) => `<url><loc>${xml(`${site}/${path}`)}</loc>${/^\d{4}-\d\d-\d\d$/.test(date ?? '') ? `<lastmod>${date}</lastmod>` : ''}</url>`);
    return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`, { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=0, s-maxage=3600' } });
  } catch { return new Response('try again later', { status: 503, headers: { 'cache-control': 'no-store', 'retry-after': '600' } }); }
}
export const HEAD = GET;
