// sitemap.xml lists every public page for search engines; robots.txt tells them where it is.
import { all, asked, choices, isHidden, isPublic, SECTIONS, siteOf, xml } from './_site.js';

export async function GET(request) {
  const site = siteOf(request);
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
