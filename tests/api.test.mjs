// The functions in api/ against a stand-in database and host.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { after, before, test } from 'node:test';

const JPG = `data:image/jpeg;base64,${Buffer.from('picture').toString('base64')}`;
const DATA = {
  settings: {},
  notices: {
    a: { title: 'ভর্তি "চলছে" <script>x</script>', body: '**শেষ** তারিখ\n- [ফরম](https://example.com/f)', date: '2020-01-01', poster: JPG },
    later: { title: 'গোপন', body: 'আগে জানা যাবে না', date: '2999-01-01', poster: JPG },
    drawn: { title: 'আঁকা', body: '', date: '2020-01-01', poster: 'data:image/svg+xml,<svg/>' },
  },
  pages: { history: { title: 'ইতিহাস', body: 'কথা $& কথা' } }, albums: { empty: { title: 'খালি', date: '2020-01-01', count: '0' } },
};
const doc = (col, id) => ({ name: `x/${col}/${id}`, fields: Object.fromEntries(Object.entries(DATA[col][id]).map(([k, v]) => [k, k === 'count' ? { integerValue: v } : { stringValue: v }])) });
let down = false, server, site, page, picture, sitemap;
before(async () => {
  server = createServer((q, r) => {
    const { pathname } = new URL(q.url, 'http://x');
    if (pathname === '/index.html') return r.end('<head><!-- about --><title>old</title><!-- /about --></head><div id="root"></div>');
    const [col, id] = pathname.split('/documents/')[1].split('/');
    if (down) { r.statusCode = 500; return r.end(); }
    if (id && !DATA[col]?.[id]) { r.statusCode = 404; return r.end(); }
    r.end(JSON.stringify(id ? doc(col, id) : { documents: Object.keys(DATA[col] ?? {}).map((x) => doc(col, x)) }));
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  site = `http://127.0.0.1:${server.address().port}`;
  process.env.FIRESTORE_URL = site;
  [page, picture, sitemap] = await Promise.all(['page', 'picture', 'sitemap'].map((f) => import(`../api/${f}.js`)));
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
  assert.match((await open(page, '/notices/drawn')).text, /\/share\.png/);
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
test('without the database the page still opens and nothing is remembered', async () => {
  down = true;
  const r = await open(page, '/notices/a'), s = await open(sitemap, '/sitemap.xml');
  down = false;
  assert.deepEqual([r.status, r.cache, s.status, s.cache], [200, 'no-store', 503, 'no-store']);
});
