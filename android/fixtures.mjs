// Writes the answers the app's tests use: the website's sample content through the real api/app.js.
// Run from the repository's root: node android/fixtures.mjs
import { createServer } from 'node:http';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer as vite } from 'vite';

const v = await vite({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const { starter } = await v.ssrLoadModule('/src/lib/seed.ts');
await v.close();
const data = structuredClone(starter);
Object.assign(data.notices[0], { date: '2026-12-22', memo: 'হকেআডিক/২০২৬/০০৭', body: 'এতদ্বারা একাদশ শ্রেণির সকল শিক্ষার্থীকে জানানো যাচ্ছে যে, **অর্ধ-বার্ষিক পরীক্ষা** আগামী ৫ জানুয়ারি থেকে শুরু হবে।\n\n- প্রবেশপত্র নিতে হবে ৩ জানুয়ারির মধ্যে\n- সকাল ১০টার মধ্যে হলে উপস্থিত থাকতে হবে\n- মোবাইল ফোন আনা যাবে না\n\nবিস্তারিত [ওয়েবসাইটে](https://example.com) দেখুন।', files: [{ name: 'পরীক্ষার সময়সূচী', url: '', ids: ['piece1', 'piece2'], kind: 'pdf', size: 184320 }, { name: 'আসন বিন্যাস', url: 'https://drive.google.com/file/d/x/view' }] });
data.notices.push({ id: 'old', title: 'মেয়াদ শেষ নোটিশ', body: 'কথা', date: '2026-10-01', until: '2026-10-05', category: 'সাধারণ', pinned: false });
data.notices.push({ id: 'later', title: 'ভবিষ্যতের গোপন নোটিশ', body: 'কথা', date: '2999-01-01', category: 'সাধারণ', pinned: false });
data.events = [{ id: 'e1', title: 'বার্ষিক ক্রীড়া প্রতিযোগিতা', date: '2027-01-10', place: 'কলেজ মাঠ' }, { id: 'e0', title: 'পুরোনো অনুষ্ঠান', date: '2026-01-10', place: '' }];
data.files = [{ id: 'f1', title: 'একাদশ শ্রেণির সিলেবাস', kind: 'syllabus', url: 'https://drive.google.com/file/d/x/view', date: '2026-11-01' }];

const wrap = (x) => (x == null ? { nullValue: null } : typeof x === 'boolean' ? { booleanValue: x } : typeof x === 'number' ? { integerValue: String(x) } : Array.isArray(x) ? { arrayValue: { values: x.map(wrap) } } : typeof x === 'object' ? { mapValue: { fields: fields(x) } } : { stringValue: x });
const fields = (o) => Object.fromEntries(Object.entries(o).filter(([, x]) => x !== undefined).map(([k, x]) => [k, wrap(x)]));
const doc = (col, r) => ({ name: `x/${col}/${r.id}`, fields: fields(r) });
const db = createServer(async (q, r) => {
  const u = new URL(q.url, 'http://x');
  if (u.pathname.endsWith(':runQuery')) {
    let b = ''; for await (const c of q) b += c;
    const { from, where } = JSON.parse(b).structuredQuery, col = from[0].collectionId;
    return r.end(JSON.stringify((data[col] ?? []).filter((d) => d[where.fieldFilter.field.fieldPath] === where.fieldFilter.value.stringValue).map((d) => ({ document: doc(col, d) }))));
  }
  const [col, id] = decodeURIComponent(u.pathname.split('/documents/')[1]).split('/');
  let rows = data[col] ?? [];
  if (id) { const d = rows.find((x) => x.id === id); if (!d) { r.statusCode = 404; return r.end(); } return r.end(JSON.stringify(doc(col, d))); }
  if (u.searchParams.get('orderBy')) rows = rows.filter((x) => x.date).sort((a, b) => b.date.localeCompare(a.date)).slice(0, +u.searchParams.get('pageSize'));
  r.end(JSON.stringify({ documents: rows.map((d) => doc(col, d)) }));
}).listen(0, '127.0.0.1');
await new Promise((done) => db.on('listening', done));
process.env.FIRESTORE_URL = `http://127.0.0.1:${db.address().port}`;
const { GET } = await import('../api/app.js');
const ask = (q) => GET(new Request(`http://x${q}`));
const out = new URL('app/src/test/resources/', import.meta.url);
mkdirSync(out, { recursive: true });
const pictures = {};
for (const [name, q] of [['notices', 'part=notices'], ['rest', 'part=rest'], ['album', 'part=album&id=al1']]) {
  const text = await (await ask(`/api/app?${q}`)).text();
  if (text.includes('গোপন')) throw new Error('a notice got out before its date');
  writeFileSync(new URL(`${name}.json`, out), text);
  for (const [address] of text.matchAll(/\/api\/app\?pic=[^"]+/g)) { const r = await ask(address); if (r.status !== 200) throw new Error(address); pictures[address] = [r.headers.get('content-type'), Buffer.from(await r.arrayBuffer()).toString('base64')]; }
}
writeFileSync(new URL('pictures.json', out), JSON.stringify(pictures));
db.close(); db.closeAllConnections();
