// Shared by the functions here. Reads only what any visitor may read, so it needs no key.
const PROJECT = process.env.FIREBASE_PROJECT ?? 'hkadc-c7210';
const DOCS = `${process.env.FIRESTORE_URL ?? 'https://firestore.googleapis.com'}/v1/projects/${PROJECT}/databases/(default)/documents`;

export const NAME = 'হাজী কেরামত আলী ডিগ্রী কলেজ';
/** The address search engines should remember: the college's own domain once it is connected in Vercel. */
export const siteOf = (request) => {
  const main = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return main ? `https://${main}` : new URL(request.url).origin;
};
/** What a rewritten address asked for. The host may pass on the visitor's own address or only our parameters, so both are understood. */
export function asked(request) {
  const url = new URL(request.url);
  const parts = url.pathname.split('/').filter(Boolean);
  if (parts[0] === 'picture') parts.shift();
  const [col = '', id = ''] = parts[0] && parts[0] !== 'api' ? parts : [url.searchParams.get('col') ?? '', url.searchParams.get('id') ?? ''];
  return { col, id, robots: url.pathname === '/robots.txt' || url.searchParams.has('robots') };
}
export const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' });
/** A future date keeps a notice or news item off the site until then. */
export const isPublic = (col, d) => !['notices', 'news'].includes(col) || (d.date ?? '') <= today();
export const validId = (id) => /^[\w-]{1,80}$/.test(id ?? '');
export const xml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const value = (v) => v.stringValue ?? v.booleanValue ?? (v.integerValue !== undefined ? Number(v.integerValue) : v.doubleValue);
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
/** The words of a formatted text, cut at a word for a description. */
export function summary(text = '', max = 160) {
  const words = text.replace(/\[([^\]\n]+)\]\(https?:\/\/[^\s)]+\)/g, '$1').replace(/\*\*/g, '').replace(/^\s*[-•]\s+/gm, '').replace(/\s+/g, ' ').trim();
  if (words.length <= max) return words;
  const cut = words.slice(0, max);
  return `${cut.slice(0, cut.lastIndexOf(' ') > 80 ? cut.lastIndexOf(' ') : max)}…`;
}
/** Pictures are kept as data URLs. Drawn samples (SVG) cannot be used in a share preview. */
export const picture = (data = '') => /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(data);
/** Where each kind of item keeps its text and picture. */
export const ITEMS = {
  notices: { fields: ['title', 'body', 'date', 'poster'], image: 'poster', type: 'article' },
  news: { fields: ['title', 'body', 'date', 'image'], image: 'image', type: 'article' },
  teacher: { from: 'teachers', fields: ['name', 'designation', 'department', 'bio', 'photo'], title: 'name', image: 'photo', type: 'profile' },
  gallery: { from: 'albums', fields: ['title', 'date', 'cover'], image: 'cover', about: 'ছবির অ্যালবাম' },
  videos: { from: 'videoAlbums', fields: ['title', 'date'], about: 'ভিডিও অ্যালবাম' },
  page: { from: 'pages', fields: ['title', 'body'] },
};
export const SECTIONS = {
  notices: ['নোটিশ', 'পরীক্ষা, ভর্তি, ছুটি ও অন্যান্য সব নোটিশ'],
  news: ['সংবাদ এবং ইভেন্ট', 'কলেজের সংবাদ ও আসন্ন অনুষ্ঠান'],
  courses: ['কোর্সসমূহ', 'যেসব কোর্সে পড়া যায় ও আসন সংখ্যা'],
  routine: ['ক্লাস রুটিন', 'সব কোর্সের ক্লাস রুটিন'],
  gallery: ['ফটো গ্যালারী', 'কলেজের ছবি ও অ্যালবাম'],
  'gallery/other': ['অন্যান্য ছবি', 'কলেজের ছবি'],
  videos: ['ভিডিও গ্যালারি', 'কলেজের ভিডিও'],
  principal: ['অধ্যক্ষের বাণী', 'অধ্যক্ষের বাণী'],
  contact: ['যোগাযোগ', 'কলেজের ফোন, ইমেইল ও ঠিকানা'],
  admission: ['ভর্তির আবেদন', 'অনলাইনে ভর্তির আবেদন ও আবেদনের অবস্থা'],
  privacy: ['গোপনীয়তা নীতি', 'এই ওয়েবসাইট কোন তথ্য নেয় এবং কী কাজে লাগায়'],
  'people/teacher': ['শিক্ষকমন্ডলী', 'কলেজের শিক্ষকদের তালিকা'],
  'people/staff': ['আমাদের কর্মীরা', 'কলেজের কর্মচারীদের তালিকা'],
  'people/retired': ['অবসরপ্রাপ্ত শিক্ষকমন্ডলী', 'কলেজের অবসরপ্রাপ্ত শিক্ষকদের তালিকা'],
  'files/syllabus': ['সিলেবাস', 'সব কোর্সের সিলেবাস'],
  'files/exam': ['পরীক্ষার রুটিন', 'পরীক্ষার রুটিন'],
  'files/result': ['পরীক্ষার ফলাফল', 'প্রকাশিত পরীক্ষার ফলাফল'],
  'files/form': ['ফর্ম ও ফাইল', 'দরকারি ফর্ম ও ফাইল'],
};
