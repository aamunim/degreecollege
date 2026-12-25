// The functions in api/ against a stand-in database and host.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { after, before, test } from 'node:test';

const JPG = `data:image/jpeg;base64,${Buffer.from('picture').toString('base64')}`;
const DATA = {
  settings: { site: { name: 'আমাদের কলেজ', phone: '01XXXXXXXXX', address: 'আসল রোড' }, seo: { sep: '-', homeTitle: 'হোম শিরোনাম', homeText: 'হোম বিবরণ', google: 'abcdefghij123', hide: ['videos'], sections: { notices: { title: 'নোটিশ বোর্ড', text: 'সব নোটিশ' } }, noAi: true, shareAt: 7, image: JPG } },
  notices: {
    a: { title: 'ভর্তি "চলছে" <script>x</script>', body: '**শেষ** তারিখ\n- [ফরম](https://example.com/f)', date: '2020-01-01', poster: JPG },
    later: { title: 'গোপন', body: 'আগে জানা যাবে না', date: '2999-01-01', poster: JPG },
    named: { title: 'সাধারণ শিরোনাম', body: 'কথা', date: '2020-01-01', slug: 'my-notice', seo: { title: 'SEO </script> শিরোনাম', text: 'SEO বিবরণ' } },
    secret: { title: 'লুকানো', body: 'কথা', date: '2020-01-01', seo: { hide: true } },
    drawn: { title: 'আঁকা', body: '', date: '2020-01-01', poster: 'data:image/svg+xml,<svg/>' },
  },
  redirects: { 'old-page': { to: '/admission' }, 'notices~gone': { to: '/notices/my-notice' }, 'পুরোনো': { to: '/page/ইতিহাস?a=%26' }, out: { to: 'https://example.com/x' }, bad: { to: '//evil.example' }, loop: { to: '/loop' } },
  pages: { history: { title: 'ইতিহাস', body: 'কথা $& কথা' } }, albums: { empty: { title: 'খালি', date: '2020-01-01', count: 0 } },
  gallery: { g1: { title: 'মাঠ', albumId: 'field', image: JPG, date: '2020-01-01' } }, photos: { big: { image: JPG } }, teachers: { t1: { name: 'শিক্ষক', photo: 'data:image/svg+xml,%3Csvg/%3E' } },
};
const wrap = (v) => (typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'number' ? { integerValue: String(v) } : Array.isArray(v) ? { arrayValue: { values: v.map(wrap) } } : typeof v === 'object' ? { mapValue: { fields: fields(v) } } : { stringValue: v });
const fields = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, wrap(v)]));
const doc = (col, id) => ({ name: `x/${col}/${id}`, fields: fields(DATA[col][id]) });
let down = false, server, site, page, picture, sitemap, ping, app;
const told = [];
before(async () => {
  server = createServer(async (q, r) => {
    const { pathname } = new URL(q.url, 'http://x');
    if (pathname === '/app.html') return r.end('<head><!-- about --><title>old</title><!-- /about --></head><div id="root"></div>');
    if (pathname.endsWith(':runQuery')) {
      let body = ''; for await (const c of q) body += c;
      if (down) { r.statusCode = 500; return r.end(); }
      const { from, where } = JSON.parse(body).structuredQuery, want = where.fieldFilter.value.stringValue, by = where.fieldFilter.field.fieldPath;
      const hit = Object.keys(DATA[from[0].collectionId] ?? {}).find((x) => DATA[from[0].collectionId][x][by] === want);
      return r.end(JSON.stringify([hit ? { document: doc(from[0].collectionId, hit) } : { readTime: 'x' }]));
    }
    if (pathname === '/indexnow') { let b = ''; for await (const c of q) b += c; told.push(JSON.parse(b)); r.statusCode = 202; return r.end(); }
    const [col, id] = decodeURIComponent(pathname.split('/documents/')[1]).split('/');
    if (down) { r.statusCode = 500; return r.end(); }
    if (id && !DATA[col]?.[id]) { r.statusCode = 404; return r.end(); }
    r.end(JSON.stringify(id ? doc(col, id) : { documents: Object.keys(DATA[col] ?? {}).map((x) => doc(col, x)) }));
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  site = `http://127.0.0.1:${server.address().port}`;
  process.env.FIRESTORE_URL = site;
  process.env.INDEXNOW_URL = `${site}/indexnow`;
  [page, picture, sitemap, ping, app] = await Promise.all(['page', 'picture', 'sitemap', 'ping', 'app'].map((f) => import(`../api/${f}.js`)));
});
after(() => server.close());
const open = async (fn, path) => { const r = await fn.GET(new Request(site + path)); return { status: r.status, cache: r.headers.get('cache-control'), type: r.headers.get('content-type'), text: await r.text() }; };

test('a notice introduces itself, whichever address the host passes on', async () => {
  for (const path of ['/notices/a', '/api/page?col=notices&id=a']) {
    const r = await open(page, path);
    assert.equal(r.status, 200);
    assert.match(r.text, /<title>ভর্তি &quot;চলছে&quot; &lt;script&gt;/);
    assert.ok(!r.text.includes('<script>x') && !r.text.includes('<title>old'));
    assert.match(r.text, /og:description" content="শেষ তারিখ ফরম"/);
    assert.ok(r.text.includes(`og:image" content="${site}/picture/notices/a"`) && r.text.includes(`canonical" href="${site}/notices/a"`));
  }
});
test('drawings fall back to the college picture, and $ stays as written', async () => {
  assert.match((await open(page, '/notices/drawn')).text, /og:image" content="[^"]*\/picture\/site\/7"/);
  assert.match((await open(page, '/page/history')).text, /কথা \$&amp; কথা/);
});
test('nothing tells about a notice before its date', async () => {
  const r = await open(page, '/notices/later');
  assert.equal(r.status, 404); assert.ok(!r.text.includes('গোপন'));
  assert.equal((await open(picture, '/picture/notices/later')).status, 404);
  assert.ok(!(await open(sitemap, '/sitemap.xml')).text.includes('later'));
});
test('only listed kinds can be reached', async () => {
  for (const p of ['/drafts/a', '/settings/site', '/constructor', '/notices/..%2Fa', '/people/x']) assert.equal((await open(page, p)).status, 404, p);
  assert.equal((await open(picture, '/picture/settings/site')).status, 404);
});
test('pictures come out as they are', async () => {
  const r = await open(picture, '/picture/notices/a');
  assert.deepEqual([r.status, r.type, r.text], [200, 'image/jpeg', 'picture']);
});
test('sitemap leaves out empty pages', async () => {
  const { text } = await open(sitemap, '/sitemap.xml');
  assert.ok(text.includes('/notices/a<') && text.includes('/privacy<') && !text.includes('/videos<') && !text.includes('/gallery/empty'));
  assert.match((await open(sitemap, '/robots.txt')).text, /Sitemap: http/);
});
test('the home page and lists say what the college chose', async () => {
  const { text } = await open(page, '/');
  assert.ok(text.includes('<title>হোম শিরোনাম</title>') && text.includes('content="হোম বিবরণ"') && text.includes('google-site-verification" content="abcdefghij123"'));
  assert.ok(text.includes('CollegeOrUniversity') && text.includes('আসল রোড') && !text.includes('01XXX'), 'real details only');
  assert.match((await open(page, '/notices')).text, /<title>নোটিশ বোর্ড - আমাদের কলেজ</);
  assert.equal((await open(picture, '/picture/site/7')).text, 'picture');
});
test('an item can be opened at its readable address, with its own wording', async () => {
  const { status, text } = await open(page, '/notices/my-notice');
  assert.equal(status, 200);
  assert.ok(text.includes('<title>SEO &lt;/script&gt; শিরোনাম - আমাদের কলেজ</title>') && text.includes('page-path" content="/notices/my-notice"'));
  assert.ok((await open(page, '/notices/named')).text.includes(`canonical" href="${site}/notices/my-notice"`));
  const data = JSON.parse(/ld\+json">(.*?)<\/script>/.exec(text)[1])['@graph'];
  assert.equal(data[0].headline, 'SEO </script> শিরোনাম');
  assert.deepEqual(data[1].itemListElement.map((x) => x.name), ['হোম', 'নোটিশ', 'সাধারণ শিরোনাম']);
});
test('what is kept from search engines stays out of the sitemap too', async () => {
  assert.match((await open(page, '/notices/secret')).text, /robots" content="noindex"/);
  assert.match((await open(page, '/videos')).text, /robots" content="noindex"/);
  const { text } = await open(sitemap, '/sitemap.xml');
  assert.ok(text.includes('/notices/my-notice<') && !text.includes('/notices/named<') && !text.includes('secret') && !text.includes('/videos'));
  assert.match((await open(sitemap, '/robots.txt')).text, /User-agent: GPTBot\n[\s\S]*Disallow: \/\n\nUser-agent: \*/);
});
test('without the database the page still opens and nothing is remembered', async () => {
  down = true;
  const r = await open(page, '/notices/a'), s = await open(sitemap, '/sitemap.xml');
  down = false;
  assert.deepEqual([r.status, r.cache, s.status, s.cache], [200, 'no-store', 503, 'no-store']);
});

test('an old address leads on, a wrong one stays 404', async () => {
  const go = async (path) => { const r = await page.GET(new Request(site + path)); return [r.status, r.headers.get('location')]; };
  assert.deepEqual(await go('/old-page'), [301, '/admission']);
  assert.deepEqual(await go('/api/page?path=/old-page/'), [301, '/admission']);
  assert.deepEqual(await go('/notices/gone'), [301, '/notices/my-notice']);
  assert.deepEqual(await go('/api/page?col=notices&id=gone'), [301, '/notices/my-notice']);
  assert.deepEqual(await go('/পুরোনো'), [301, `/page/${encodeURIComponent('ইতিহাস')}?a=%26`]);
  assert.deepEqual(await go('/out'), [301, 'https://example.com/x']);
  assert.deepEqual(await go('/index.html'), [301, '/']);
  for (const path of ['/bad', '/loop', '/nothing', '/a/b/c', '/%E0%A4', '/__x__']) assert.deepEqual(await go(path), [404, null], path);
});
test('only public items are announced, once', async () => {
  const send = async (q) => { const r = await ping.POST(new Request(`${site}/api/ping?${q}`, { method: 'POST' })); return `${r.status} ${await r.text()}`; };
  assert.equal(await send('col=notices&id=named'), '200 indexnow 202');
  assert.equal(await send('col=notices&id=named'), '200 already told');
  assert.equal(await send('col=notices&id=later'), '404 not public');
  assert.equal(await send('col=notices&id=secret'), '200 kept quiet');
  assert.equal(await send('col=students&id=a'), '400 bad address');
  assert.equal(told.length, 1);
  assert.deepEqual(told[0].urlList, [`${site}/notices/my-notice`]);
  const { readFileSync } = await import('node:fs');
  assert.equal(readFileSync(new URL(`../public/${told[0].key}.txt`, import.meta.url), 'utf8'), told[0].key);
});
test('llms.txt follows the choice about AI', async () => {
  assert.equal((await open(sitemap, '/llms.txt')).status, 404);
  const now = Date.now;
  DATA.settings.seo.noAi = false; Date.now = () => now() + 120_000;
  try {
    const r = await open(sitemap, '/api/sitemap?llms=1');
    assert.equal(r.status, 200);
    assert.ok(r.text.startsWith('# আমাদের কলেজ') && r.text.includes('/notices/my-notice)') && !r.text.includes('/later') && !r.text.includes('লুকানো') && !r.text.includes('/videos)'));
  } finally { Date.now = now; DATA.settings.seo.noAi = true; await new Promise((r) => setTimeout(r, 5)); }
});

test('the app gets everything public in small answers, and nothing before its date', async () => {
  const news = await open(app, '/api/app?part=notices'), rest = await open(app, '/api/app?part=rest'), album = await open(app, '/api/app?part=album&id=field');
  for (const r of [news, rest, album]) { assert.equal(r.status, 200); assert.match(r.cache, /s-maxage=\d+/); assert.ok(!r.text.includes('data:image') && !r.text.includes('গোপন')); }
  const poster = JSON.parse(news.text).notices.find((n) => n.id === 'a').poster;
  assert.match(poster, /^\/api\/app\?pic=notices\/a\/poster&v=\w{10}$/);
  const shown = await open(app, poster);
  assert.deepEqual([shown.status, shown.type, shown.text], [200, 'image/jpeg', 'picture']);
  assert.match(shown.cache, /immutable/);
  assert.equal(JSON.parse(rest.text).settings.name, 'আমাদের কলেজ');
  assert.equal(JSON.parse(album.text).photos.length, 1);
  assert.equal((await open(app, '/api/app?photo=big')).text, 'picture');
  assert.equal((await open(app, JSON.parse(rest.text).teachers[0].photo)).type, 'image/svg+xml');
});
test('the app cannot be used to read anything else', async () => {
  assert.equal((await open(app, '/api/app?pic=notices/later/poster')).status, 404);
  assert.equal((await open(app, '/api/app?photo=missing')).status, 404);
  for (const q of ['', '?part=students', '?pic=students/x/photo', '?pic=notices/a/title', '?pic=notices/../poster', '?part=album&id=../students', '?photo=a/b', '?pic=constructor/a/name']) assert.equal((await open(app, `/api/app${q}`)).status, 400, q);
  down = true;
  try { const r = await open(app, '/api/app?part=rest'); assert.deepEqual([r.status, r.cache], [503, 'no-store']); } finally { down = false; }
});
