import { activeLang } from './i18n';
import { summary } from '../../api/_text.js';
import type { ItemSeo } from './types';

// The server already gave the first page its title, perhaps one written on the SEO page. Google reads the title after our scripts ran, so it is kept.
const served = { path: document.querySelector<HTMLMetaElement>('meta[name="page-path"]')?.content, title: document.title };
export const servedTitle = (path: string) => (served.path === path && activeLang() === 'bn' ? served.title : undefined);

export type Tone = 'g' | 'y' | 'r';
export type Finding = { tone: Tone; text: string; part: 'google' | 'word' | 'read' };
export type Subject = { title: string; body: string; image?: string; seo?: ItemSeo };

const flat = (s = '') => s.normalize('NFC').toLowerCase().replace(/[‌‍]/g, '').replace(/\s+/g, ' ').trim();
const words = (s: string) => s.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w));
let pen: CanvasRenderingContext2D | null | undefined;
/** Width in Google's results: Bangla letters take more room than their count suggests. */
export function width(text: string) {
  pen ??= document.createElement('canvas').getContext('2d');
  if (!pen) return text.length * 9;
  pen.font = '20px Arial, "Hind Siliguri", sans-serif';
  return pen.measureText(text).width;
}
export const TITLE_ROOM = 580;
const n = (x: number) => String(x).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[+d]);

/** Everything worth saying about one item, in the order an admin should look at it. */
export function inspect({ title, body, image, seo = {} }: Subject): Finding[] {
  const out: Finding[] = [];
  const say = (part: Finding['part'], tone: Tone, text: string) => out.push({ part, tone, text });
  const head = (seo.title || title).trim(), about = (seo.text || summary(body)).trim();
  const plain = summary(body, 1e6), count = words(plain).length;

  const w = width(head);
  if (!head) say('google', 'r', 'শিরোনাম নেই।');
  else if (w > TITLE_ROOM) say('google', 'y', 'শিরোনাম লম্বা, গুগলে শেষ অংশ কেটে যাবে। নিচের SEO শিরোনামে ছোট করে লিখুন।');
  else if (words(head).length < 3) say('google', 'y', 'শিরোনাম খুব ছোট। কী নিয়ে লেখা, আরেকটু খুলে বলুন।');
  else say('google', 'g', 'শিরোনামের মাপ ঠিক আছে।');
  if (about.length < 50) say('google', 'r', 'বিবরণ খুব ছোট বা নেই। নিচে SEO বিবরণ লিখুন।');
  else if (about.length > 175) say('google', 'y', 'বিবরণ লম্বা, গুগলে শেষ অংশ কেটে যেতে পারে।');
  else if (!seo.text) say('google', 'y', 'বিবরণ লেখার শুরু থেকে নেওয়া হচ্ছে। নিজে লিখলে ভালো হয়।');
  else say('google', 'g', 'বিবরণ ঠিক আছে।');
  say('google', image ? 'g' : 'y', image ? 'শেয়ারের জন্য নিজের ছবি আছে।' : 'ছবি নেই, শেয়ার করলে কলেজের সাধারণ ছবি দেখাবে।');
  if (seo.hide) say('google', 'r', 'এই লেখাটি গুগলে দেখানো বন্ধ রাখা আছে।');

  const word = flat(seo.word);
  if (!word) say('word', 'y', 'মূল শব্দ দেওয়া হয়নি। মানুষ কী লিখে খুঁজবে, সেটি দিন।');
  else {
    // Endings change in Bangla (ভর্তি, ভর্তির), so looking for the word inside the text is what fits.
    const parts = word.split(' '), has = (s: string) => parts.every((p) => flat(s).includes(p));
    if (!has(head)) say('word', 'r', 'শিরোনামে মূল শব্দ নেই।');
    else if (flat(head).indexOf(parts[0]) > flat(head).length / 2) say('word', 'y', 'মূল শব্দটি শিরোনামের শুরুর দিকে আনলে ভালো।');
    else say('word', 'g', 'শিরোনামে মূল শব্দ আছে।');
    say('word', has(about) ? 'g' : 'y', has(about) ? 'বিবরণে মূল শব্দ আছে।' : 'বিবরণে মূল শব্দ নেই।');
    const first = body.split(/\n\s*\n/).find((p) => p.trim()) ?? '';
    say('word', has(first) ? 'g' : 'y', has(first) ? 'প্রথম অনুচ্ছেদে মূল শব্দ আছে।' : 'প্রথম অনুচ্ছেদে মূল শব্দ আনুন।');
    const times = flat(plain).split(word).length - 1, share = count ? (times * parts.length) / count : 0;
    if (times > 3 && share > 0.05) say('word', 'y', `মূল শব্দ বেশি বার (${n(times)}) এসেছে, পড়তে কৃত্রিম লাগতে পারে।`);
    else if (!times && !has(plain)) say('word', 'r', 'লেখার ভেতরে মূল শব্দ নেই।');
    else say('word', 'g', 'লেখার ভেতরে মূল শব্দ আছে।');
  }

  if (count < 25) say('read', 'y', `লেখা ছোট (${n(count)} শব্দ)। আরেকটু বিস্তারিত দিলে গুগল ভালো বোঝে।`);
  else say('read', 'g', `লেখায় ${n(count)}টি শব্দ আছে।`);
  if (count >= 25) {
    const lines = body.replace(/https?:\/\/\S+/g, '').split(/[।?!\n]+/).map((l) => words(l).length).filter(Boolean);
    const long = lines.filter((l) => l > 20).length / lines.length;
    if (long > 0.25) say('read', long > 0.5 ? 'r' : 'y', 'অনেক বাক্য লম্বা (২০ শব্দের বেশি)। ভেঙে ছোট করুন।'); else say('read', 'g', 'বাক্যগুলো পড়তে সহজ।');
    const thick = body.split(/\n\s*\n/).some((p) => words(p).length > 120);
    say('read', thick ? 'y' : 'g', thick ? 'একটি অনুচ্ছেদ খুব বড়। মাঝে ফাঁকা লাইন দিন।' : 'অনুচ্ছেদের মাপ ঠিক আছে।');
    if (count > 150 && !/\*\*|^\s*[-•]\s/m.test(body)) say('read', 'y', 'বড় লেখায় তালিকা বা মোটা অক্ষর দিলে চোখে পড়ে।');
  }
  return out;
}
export const TONE: Record<Tone, string> = { g: 'ভালো', y: 'মোটামুটি', r: 'ঠিক করা দরকার' };
export function verdict(list: Finding[]): Tone {
  const score = list.reduce((s, f) => s + { g: 1, y: 0.5, r: 0 }[f.tone], 0) / list.length;
  const bad = list.filter((f) => f.tone === 'r').length;
  return score >= 0.75 && !bad ? 'g' : score >= 0.5 && bad < 2 ? 'y' : 'r';
}
