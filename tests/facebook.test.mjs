// api/facebook.js against a stand-in database and a stand-in Facebook.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { after, before, beforeEach, test } from 'node:test';

const JPG = `data:image/jpeg;base64,${Buffer.from('picture').toString('base64')}`;
const key = (uid) => `a.${Buffer.from(JSON.stringify({ user_id: uid })).toString('base64url')}.c`;
const plain = (v) => v.mapValue ? object(v.mapValue.fields) : v.arrayValue ? (v.arrayValue.values ?? []).map(plain) : v.integerValue !== undefined ? Number(v.integerValue) : v.stringValue ?? v.booleanValue;
const object = (f = {}) => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, plain(v)]));
const wrap = (v) => typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'number' ? { integerValue: String(v) } : Array.isArray(v) ? { arrayValue: { values: v.map(wrap) } } : typeof v === 'object' ? { mapValue: { fields: fields(v) } } : { stringValue: v };
const fields = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, wrap(v)]));
let data, posts, photos, erased, refuse, n = 0, api, server;
beforeEach(() => {
  process.env.FB_PAGE_TOKEN = 'secret-token'; process.env.FB_PAGE_ID = '777';
  posts = new Map(); photos = new Set(); erased = []; refuse = null;
  data = {
    admins: { boss: { name: 'ক' }, helper: { name: 'খ', role: 'editor', areas: ['website'] }, clerk: { name: 'গ', role: 'editor', areas: ['students'] }, gone: { name: 'ঘ', active: false } },
    notices: { n1: { title: 'পরীক্ষা', body: '**কাল** পরীক্ষা\n- এক\n[ফরম](https://a.b/c)', date: '2020-01-01', share: true, fbDue: true, files: [{ kind: 'image', ids: ['p1'] }] } },
    photos: { p1: { image: JPG }, p2: { image: JPG } }, news: {}, videos: {}, slides: {},
    albums: { a1: { title: 'মাঠ', share: true, fbDue: true } }, gallery: {},
  };
});
before(async () => {
  server = createServer(async (q, r) => {
    let raw = ''; q.setEncoding('latin1'); for await (const c of q) raw += c;
    const { pathname, searchParams } = new URL(q.url, 'http://x'), out = (o, s = 200) => { r.statusCode = s; r.end(JSON.stringify(o)); };
    if (pathname.startsWith('/graph/')) {
      assert.equal(q.headers.authorization, 'Bearer secret-token');
      const path = pathname.slice(7);
      if (refuse) return out({ error: refuse }, 400);
      if (path === '777/photos') { const id = `ph${++n}`; assert.ok(raw.includes('picture') && raw.includes('name="published"')); photos.add(id); return out({ id }); }
      if (path === '777/feed') { const id = `777_${++n}`; posts.set(id, Object.fromEntries(new URLSearchParams(Buffer.from(raw, 'latin1').toString()))); return out({ id }); }
      if (path === '777/posts') return out({ data: [{ id: '777_9', message: 'পেজের লেখা', created_time: 'x', permalink_url: 'https://f/9', full_picture: 'https://f/a.jpg', attachments: { data: [{ media_type: 'album', subattachments: { data: [{ media_type: 'photo', media: { image: { src: 'https://f/a.jpg' } } }, { media_type: 'photo', media: { image: { src: 'https://f/b.jpg' } } }] } }] } }, { id: '777_8', attachments: { data: [{ media_type: 'video', url: 'https://www.facebook.com/7/videos/8' }] }, full_picture: 'https://f/v.jpg' }] });
      if (path === '777') return out({ name: 'HKADC Test' });
      if (!posts.has(path) && !photos.has(path)) return out({ error: { code: 100, error_subcode: 33 } }, 400);
      if (q.method === 'DELETE') { posts.delete(path); photos.delete(path); erased.push(path); return out({ success: true }); }
      Object.assign(posts.get(path), Object.fromEntries(new URLSearchParams(Buffer.from(raw, 'latin1').toString()))); return out({ success: true });
    }
    const body = raw && JSON.parse(Buffer.from(raw, 'latin1').toString()), who = JSON.parse(Buffer.from(q.headers.authorization.split('.')[1], 'base64url')).user_id;
    const doc = (col, id) => ({ name: `x/${col}/${id}`, fields: fields(data[col][id]) });
    if (pathname.endsWith(':runQuery')) { const { from, where } = body.structuredQuery, f = where.fieldFilter; return out(Object.keys(data[from[0].collectionId]).filter((id) => data[from[0].collectionId][id][f.field.fieldPath] === f.value.stringValue).map((id) => ({ document: doc(from[0].collectionId, id) }))); }
    const [col, id] = pathname.split('/documents/')[1].split('/');
    if (who === 'forged') return out({}, 401);
    if (!data[col]?.[id]) return out({}, 404);
    if (q.method === 'PATCH') { const v = object(body.fields); for (const k of searchParams.getAll('updateMask.fieldPaths')) data[col][id][k] = v[k]; }
    out(doc(col, id));
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  process.env.FIRESTORE_URL = `http://127.0.0.1:${server.address().port}`; process.env.FB_GRAPH_URL = `${process.env.FIRESTORE_URL}/graph`;
  api = await import('../api/facebook.js');
});
after(() => server.close());
const headers = (uid) => (uid ? { authorization: `Bearer ${key(uid)}` } : {});
const send = async (body, uid = 'helper') => { const r = await api.POST(new Request('https://college.example/api/facebook', { method: 'POST', headers: headers(uid), body: JSON.stringify(body) })); return { status: r.status, ...(await r.json()) }; };
const ask = async (q = '', uid = 'helper') => { const r = await api.GET(new Request(`https://college.example/api/facebook${q}`, { headers: headers(uid) })); return { status: r.status, ...(await r.json()) }; };
const only = () => [...posts.values()][0];

test('only admins of the website may use it, and the token never leaves', async () => {
  for (const [uid, status] of [['', 401], ['stranger', 403], ['clerk', 403], ['gone', 403], ['forged', 403]]) { assert.equal((await ask('', uid)).status, status, uid); assert.equal((await send({ action: 'sync', col: 'notices', id: 'n1' }, uid)).status, status, uid); }
  assert.equal(posts.size, 0);
  assert.deepEqual(await ask('', 'boss'), { status: 200, name: 'HKADC Test', link: '' });
  refuse = { code: 190, message: 'expired' };
  const r = await ask(); assert.equal(r.error, 'token'); assert.ok(!JSON.stringify(r).includes('secret-token'));
  delete process.env.FB_PAGE_TOKEN; assert.deepEqual([(await ask()).status, (await ask()).error], [409, 'not-connected']);
});
test('a notice is posted, changed in place, replaced when its pictures change, and removed', async () => {
  assert.equal((await send({ action: 'sync', col: 'notices', id: 'n1', pages: [JPG] })).state, 'posted');
  const first = data.notices.n1.fb.id;
  assert.equal(only().message, 'নোটিশ: পরীক্ষা\n\nকাল পরীক্ষা\n• এক\nফরম (https://a.b/c)\n\nবিস্তারিত ও ফাইল: https://college.example/notices/n1');
  assert.ok(only()['attached_media[1]'] && !only().link && !only().published); assert.equal(data.notices.n1.fbDue, false);
  data.notices.n1.title = 'নতুন'; await send({ action: 'sync', col: 'notices', id: 'n1', pages: [JPG] });
  assert.equal(data.notices.n1.fb.id, first); assert.match(only().message, /নতুন/);
  await send({ action: 'sync', col: 'notices', id: 'n1' });
  assert.notEqual(data.notices.n1.fb.id, first); assert.equal(posts.size, 1); assert.deepEqual(erased, [first]);
  assert.equal((await send({ action: 'remove', col: 'notices', id: 'n1' })).status, 200); assert.equal(posts.size, 0);
  assert.equal((await send({ action: 'remove', col: 'notices', id: 'n1' })).status, 200, 'already gone is fine');
  data.notices.n1.share = false; await send({ action: 'sync', col: 'notices', id: 'n1' }); assert.deepEqual(data.notices.n1.fb, {});
});
test('a later date is planned, and too late a date is refused', async () => {
  const day = (n) => new Date(Date.now() + n * 864e5).toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' });
  data.notices.n1.date = day(3); assert.equal((await send({ action: 'sync', col: 'notices', id: 'n1' })).state, 'planned');
  assert.equal(only().published, 'false'); assert.equal(+only().scheduled_publish_time, Date.parse(`${day(3)}T00:00:00+06:00`) / 1000);
  data.news.w = { title: 'ক', date: day(60), share: true }; assert.equal((await send({ action: 'sync', col: 'news', id: 'w' })).error, 'too-far'); assert.equal(posts.size, 1);
});
test('what came from the page is never changed or removed there', async () => {
  posts.set('777_5', {}); data.news.w = { title: 'ক', date: '2020-01-01', share: false, fb: { id: '777_5', from: true } };
  assert.equal((await send({ action: 'sync', col: 'news', id: 'w' })).state, 'theirs'); await send({ action: 'remove', col: 'news', id: 'w' });
  assert.ok(posts.has('777_5'));
  data.videos.v = { title: 'ভ', url: 'https://www.facebook.com/x/videos/1', share: true }; assert.equal((await send({ action: 'sync', col: 'videos', id: 'v' })).state, 'theirs'); assert.equal(posts.size, 1);
});
test('an album goes out twenty photos at a time, each only once', async () => {
  for (let i = 0; i < 23; i++) data.gallery[`g${i}`] = { albumId: 'a1', order: i, image: JPG, photoId: 'p2' };
  data.gallery.drawn = { albumId: 'a1', order: 99, image: 'data:image/svg+xml,x', photoId: '' };
  assert.equal((await send({ action: 'sync', col: 'albums', id: 'a1' })).more, true); assert.equal(data.albums.a1.fbDue, true);
  assert.equal((await send({ action: 'sync', col: 'albums', id: 'a1' })).more, false); assert.equal(data.albums.a1.fbDue, false);
  await send({ action: 'sync', col: 'albums', id: 'a1' }); assert.equal(posts.size, 2); assert.equal(photos.size, 23); assert.equal(data.albums.a1.fbPosts.length, 2);
  await send({ action: 'remove', col: 'gallery', ids: ['g1', 'g2', 'drawn'] }); assert.equal(photos.size, 21);
  await send({ action: 'remove', col: 'albums', id: 'a1' }); assert.equal(posts.size, 0);
});
test('slides and videos', async () => {
  data.slides.s = { title: 'স', text: 'ব', link: '/admission', image: JPG, photoId: 'p1', on: false, share: true };
  assert.equal((await send({ action: 'sync', col: 'slides', id: 's' })).state, 'waiting'); assert.equal(posts.size, 0);
  data.slides.s.on = true; await send({ action: 'sync', col: 'slides', id: 's' }); assert.equal(only().message, 'স\n\nব\n\nhttps://college.example/admission'); posts.clear();
  data.videos.v = { title: 'ভ', url: 'https://youtu.be/abcdefghijk', share: true }; await send({ action: 'sync', col: 'videos', id: 'v' }); assert.equal(only().link, 'https://youtu.be/abcdefghijk');
});
test('the page\'s own posts come with their pictures', async () => {
  const r = await ask('?part=posts'); assert.deepEqual(r.posts[0].pictures, ['https://f/a.jpg', 'https://f/b.jpg']); assert.deepEqual([r.posts[1].video, r.posts[1].pictures, r.posts[1].cover], ['https://www.facebook.com/7/videos/8', [], 'https://f/v.jpg']);
});
test('odd requests are refused', async () => {
  for (const b of [{}, { action: 'sync', col: 'admins', id: 'boss' }, { action: 'sync', col: 'notices', id: '../x' }, { action: 'remove', col: 'photos', id: 'p1' }, { action: 'sync', col: 'notices', id: 'n1', pages: ['http://x'] }]) assert.equal((await send(b)).status, 400);
  assert.equal((await send({ action: 'sync', col: 'notices', id: 'none' })).status, 404);
  refuse = { code: 200, message: 'no' }; assert.equal((await send({ action: 'sync', col: 'notices', id: 'n1' })).error, 'permission'); assert.equal(data.notices.n1.fbDue, true);
});
