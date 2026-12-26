import type { Area, Col } from '../lib/types';
import { phase, slideOn } from '../lib/util';
import { videoSource } from '../lib/video';
import type { GlyphName } from './kit';
import { DAYS, FILE_KINDS } from '../pages/Public';

type Options = Record<string, string>;
export type Field = {
  key: string; label: string; optional?: boolean; hint?: string;
  type?: 'text' | 'textarea' | 'date' | 'month' | 'time' | 'number' | 'email' | 'check' | 'image' | 'url' | 'course' | 'category' | 'student' | 'subjects' | 'rich' | 'photos' | 'attachments' | 'ref' | 'seo';
  options?: Options; list?: boolean; fixed?: boolean;
  /** Has an optional English version, stored next to it as `<key>En`. */
  bi?: boolean;
  /** Longest side in pixels and largest encoded size, for images. */
  size?: [number, number];
  /** Also keep a full-size copy in the photos collection, its id stored under `idKey` (photoId if not given). */
  full?: boolean; idKey?: string;
  /** Collection a 'ref' points to. */
  ref?: 'videoAlbums';
  /** Offered while typing; anything else can still be written. */
  suggest?: string[] | 'teachers' | 'departments';
  /** What applies when the field was never saved, as in rows older than the field. */
  def?: boolean | string;
  /** Switching this on switches it off everywhere else. */
  only?: boolean;
  /** Returns a message when the value will not do. */
  check?: (value: string) => string;
  /** Keep transparency, for logos. */
  png?: boolean;
  /** Offer whole courses as well as single students. */
  whole?: boolean;
  /** Can be switched on and off straight from the list. */
  toggle?: boolean;
  wide?: boolean;
};
export type Schema = { col: Col; title: string; one: string; sort: string; desc?: boolean; area: Area; icon: GlyphName;
  /** Field offered as quick filters above the list. */
  facet?: string;
  /** Show photo cards, using this field as the picture. */
  cards?: string;
  /** Where visitors see a row. */
  view?: (row: Record<string, unknown>) => string;
  /** Can be kept private until ready. */
  drafts?: boolean;
  /** Where a row stands today, with its colour. */
  phase?: (row: Record<string, unknown>) => [label: string, tone: 'g' | 'b' | 'y' | 'n'];
  /** Wide cards, one per line. */
  rows?: boolean;
  /** Starting values for a new row. */
  initial?: Record<string, unknown>;
  /** Offer adding many photos at once. */
  bulk?: boolean; fields: Field[] };
const dated = (r: Record<string, unknown>): ReturnType<NonNullable<Schema['phase']>> => ({ scheduled: ['নির্ধারিত', 'b'], ended: ['আর্কাইভ', 'n'], live: ['প্রকাশিত', 'g'] } as const)[phase(String(r.date ?? ''), String(r.until ?? ''))] as ['প্রকাশিত', 'g'];
const cover = 'আড়াআড়ি (landscape) ছবি সবচেয়ে ভালো দেখায়';
const same = (a: string[]): Options => Object.fromEntries(a.map((x) => [x, x]));
const order: Field = { key: 'order', label: 'ক্রম', type: 'number', hint: 'ছোট সংখ্যা আগে দেখাবে' };
const student: Field = { key: 'studentUid', label: 'শিক্ষার্থী', type: 'student', list: true };

/** The English twins of a form's fields. */
export const englishFields = (fields: Field[]): Field[] =>
  fields.filter((f) => f.bi).map((f) => ({ key: `${f.key}En`, label: `${f.label} (ইংরেজি)`, type: f.type, optional: true }));

export const settingsTabs: { id: string; label: string; icon: GlyphName; note?: string; fields: Field[] }[] = [
  { id: 'college', label: 'পরিচিতি', icon: 'home', fields: [
    { key: 'name', label: 'কলেজের নাম' }, { key: 'nameEn', label: 'ইংরেজি নাম', optional: true },
    { key: 'established', label: 'স্থাপিত (সাল)', optional: true }, { key: 'eiin', label: 'EIIN', optional: true },
    { key: 'tagline', label: 'হোমের মূল বাক্য', optional: true, bi: true, wide: true, hint: 'হোমের ছবির উপরে বড় করে দেখায়। খালি রাখলে কলেজের নাম দেখাবে' },
    { key: 'logo', label: 'লোগো', type: 'image', optional: true, size: [240, 60_000], png: true, hint: 'স্বচ্ছ (transparent) PNG সবচেয়ে ভালো' }] },
  { id: 'contact', label: 'যোগাযোগ', icon: 'phone', fields: [
    { key: 'phone', label: 'ফোন', optional: true, hint: 'কলেজের সাধারণ নম্বর। হেল্পলাইনের নম্বরগুলো মেনুর "হেল্পলাইন" থেকে ঠিক করুন' }, { key: 'whatsapp', label: 'WhatsApp নম্বর', optional: true, hint: 'কলেজের সাধারণ WhatsApp' },
    { key: 'email', label: 'ইমেইল', type: 'email', optional: true }, { key: 'address', label: 'ঠিকানা', optional: true, bi: true },
    { key: 'facebook', label: 'Facebook পেজের লিংক', type: 'url', optional: true }, { key: 'youtube', label: 'YouTube চ্যানেলের লিংক', type: 'url', optional: true }, { key: 'map', label: 'Google Map লিংক', type: 'url', optional: true }] },
  { id: 'principal', label: 'অধ্যক্ষ', icon: 'person', fields: [
    { key: 'principalName', label: 'অধ্যক্ষের নাম', bi: true }, { key: 'principalPhoto', label: 'অধ্যক্ষের ছবি', type: 'image', optional: true, size: [480, 60_000] },
    { key: 'principalMessage', label: 'অধ্যক্ষের বাণী', type: 'textarea', bi: true }] },
  { id: 'slider', label: 'স্লাইডার', icon: 'slides', note: 'হোম পাতার স্লাইড কীভাবে ও কত সময় পর বদলাবে।', fields: [
    { key: 'slideEffect', label: 'বদলের ধরন', options: { fade: 'মিলিয়ে যাওয়া', slide: 'সরে যাওয়া', zoom: 'ধীরে জুম' }, def: 'fade' }, { key: 'slideSeconds', label: 'কত সময় পর', options: { 4: '৪ সেকেন্ড', 6: '৬ সেকেন্ড', 8: '৮ সেকেন্ড', 12: '১২ সেকেন্ড' }, def: '6' }] },
  { id: 'alert', label: 'জরুরি ঘোষণা', icon: 'alert', note: 'চালু করলে ওয়েবসাইটের প্রতিটি পাতার একদম উপরে লাল পট্টিতে ঘোষণাটি দেখাবে।', fields: [
    { key: 'alertOn', label: 'ঘোষণা চালু', type: 'check' }, { key: 'alertText', label: 'ঘোষণার লেখা', optional: true, bi: true, wide: true }] },
  { id: 'admission', label: 'ভর্তি', icon: 'inbox', note: 'বন্ধ রাখলে ওয়েবসাইটে ভর্তির ফরম দেখাবে না।', fields: [{ key: 'admissionOpen', label: 'ভর্তির আবেদন চালু', type: 'check' }] },
  { id: 'google', label: 'Google Photos', icon: 'cloud', note: 'এটি দিলে ছবি যোগ করার জায়গায় সরাসরি Google Photos-এর অ্যালবাম থেকে ছবি আনা যাবে। কীভাবে পাবেন, README-র "Google Photos" অংশে লেখা আছে।', fields: [
    { key: 'googleClientId', label: 'Google Client ID', optional: true, wide: true, hint: 'শেষে .apps.googleusercontent.com থাকে। এটি গোপন কিছু নয়। Client secret এখানে দেবেন না।', check: (v) => (!v || /^[\w-]+\.apps\.googleusercontent\.com$/.test(v) ? '' : 'Client ID ঠিক নেই। এর শেষে .apps.googleusercontent.com থাকে।') }] },
];

export const schemas: Schema[] = [
  { col: 'slides', area: 'website', icon: 'slides', cards: 'image', view: () => '/', title: 'হোম স্লাইডার', one: 'স্লাইড', sort: 'order', bulk: true, rows: true, initial: { on: true, focus: 'center' },
    phase: (r) => (r.on === false ? ['বন্ধ', 'n'] : slideOn(r) ? ['চলছে', 'g'] : phase(String(r.from ?? '')) === 'scheduled' ? ['নির্ধারিত', 'b'] : ['মেয়াদ শেষ', 'n']), fields: [
    { key: 'image', label: 'ছবি', type: 'image', size: [240, 14_000], full: true, list: true, hint: cover },
    { key: 'title', label: 'শিরোনাম', optional: true, list: true, bi: true, wide: true }, { key: 'text', label: 'ছোট বিবরণ', optional: true, list: true, bi: true, wide: true },
    { key: 'button', label: 'বাটনের লেখা', optional: true, bi: true, hint: 'যেমন: ভর্তির আবেদন করুন' },
    { key: 'link', label: 'বাটনের লিংক', optional: true, suggest: ['/admission', '/notices', '/news', '/gallery', '/videos', '/courses'], hint: 'সাইটের পাতা (/admission) বা পুরো লিংক (https://…)', check: (v) => (!v || /^(\/(?!\/)|https?:\/\/)/.test(v) ? '' : 'বাটনের লিংক / অথবা https:// দিয়ে শুরু হবে।') },
    { key: 'from', label: 'কবে থেকে দেখাবে', type: 'date', optional: true, list: true }, { key: 'until', label: 'কবে পর্যন্ত', type: 'date', optional: true, list: true },
    { key: 'focus', label: 'ছবির কোন অংশ থাকবে', options: { top: 'উপরের অংশ', center: 'মাঝের অংশ', bottom: 'নিচের অংশ' }, def: 'center' }, { key: 'on', label: 'স্লাইড চালু', type: 'check', def: true, toggle: true, list: true }, order,
    { key: 'mobile', label: 'মোবাইলের জন্য আলাদা ছবি', type: 'image', size: [240, 14_000], full: true, idKey: 'mobileId', optional: true, hint: 'লম্বালম্বি ছবি। না দিলে উপরের ছবিটাই মোবাইলে দেখাবে।' }] },
  { col: 'notices', area: 'website', icon: 'bell', facet: 'category', view: (r) => `/notices/${r.slug || r.id}`, title: 'নোটিশ', one: 'নোটিশ', sort: 'date', desc: true, drafts: true, phase: dated, fields: [
    { key: 'title', label: 'শিরোনাম', list: true, bi: true }, { key: 'category', label: 'বিভাগ', type: 'category', list: true },
    { key: 'date', label: 'প্রকাশের তারিখ', type: 'date', list: true, hint: 'সামনের তারিখ দিলে সেদিন নিজে থেকে প্রকাশ হবে' }, { key: 'until', label: 'মেয়াদ শেষ', type: 'date', optional: true, hint: 'এরপর নোটিশটি আর্কাইভে চলে যাবে' },
    { key: 'pinned', label: 'হোমে সবার উপরে', type: 'check', toggle: true, list: true }, { key: 'urgent', label: 'জরুরি নোটিশ', type: 'check', toggle: true, list: true }, { key: 'body', label: 'বিস্তারিত', type: 'rich', bi: true },
    { key: 'pad', label: 'এই লেখা থেকে PDF তৈরি করে সংযুক্ত করুন', type: 'check', def: true, wide: true, hint: 'কলেজের প্যাডে PDF হয়ে নিচের ফাইলের তালিকায় বসবে। লেখা বদলালে PDF-ও বদলাবে।' },
    { key: 'files', label: 'সংযুক্ত ফাইল', type: 'attachments', optional: true, hint: `PDF ৩ MB পর্যন্ত সরাসরি তোলা যায়, ছবি নিজে থেকে ছোট হয়। বড় ফাইল গুগল ড্রাইভে রেখে "Anyone with the link" করে লিংক দিন।` },
    { key: 'poster', label: 'পোস্টার বা ছবি', type: 'image', size: [440, 35_000], full: true, optional: true }, { key: 'seo', label: 'SEO', type: 'seo', optional: true }] },
  { col: 'news', area: 'website', icon: 'news', view: (r) => `/news/${r.slug || r.id}`, title: 'সংবাদ', one: 'সংবাদ', sort: 'date', desc: true, facet: 'category', drafts: true, phase: dated, fields: [
    { key: 'image', label: 'প্রধান ছবি', type: 'image', size: [800, 100_000], optional: true, hint: cover }, { key: 'title', label: 'শিরোনাম', list: true, bi: true, wide: true },
    { key: 'category', label: 'বিভাগ', optional: true, list: true, suggest: ['একাডেমিক', 'ক্রীড়া', 'সংস্কৃতি', 'অর্জন'] }, { key: 'author', label: 'লেখক', optional: true },
    { key: 'date', label: 'প্রকাশের তারিখ', type: 'date', list: true, hint: 'সামনের তারিখ দিলে সেদিন নিজে থেকে প্রকাশ হবে' }, { key: 'featured', label: 'প্রধান সংবাদ', type: 'check', toggle: true, only: true, list: true },
    { key: 'body', label: 'বিস্তারিত', type: 'rich', bi: true }, { key: 'photoIds', label: 'আরও ছবি', type: 'photos', optional: true },
    { key: 'video', label: 'ভিডিওর লিংক', type: 'url', optional: true, hint: 'YouTube বা Facebook', check: (v) => (!v || videoSource(v) ? '' : 'ভিডিওর জন্য YouTube বা Facebook-এর লিংক দিন।') }, { key: 'seo', label: 'SEO', type: 'seo', optional: true }] },
  { col: 'events', area: 'website', icon: 'calendar', view: () => '/news', title: 'অনুষ্ঠান', one: 'অনুষ্ঠান', sort: 'date', desc: true, phase: (r) => (phase(undefined, String(r.date)) === 'ended' ? ['হয়ে গেছে', 'n'] : ['আসন্ন', 'g']), fields: [
    { key: 'title', label: 'অনুষ্ঠানের নাম', list: true, bi: true }, { key: 'date', label: 'তারিখ', type: 'date', list: true }, { key: 'place', label: 'স্থান', optional: true, list: true, bi: true }] },
  { col: 'videos', area: 'website', icon: 'video', facet: 'albumId', cards: 'image', view: () => '/videos', title: 'ভিডিও গ্যালারি', one: 'ভিডিও', sort: 'date', desc: true, fields: [
    { key: 'url', label: 'YouTube বা Facebook লিংক', type: 'url', check: (v) => (videoSource(v) ? '' : 'YouTube বা Facebook-এর ভিডিও লিংক দিন।') }, { key: 'title', label: 'শিরোনাম', list: true, bi: true, wide: true },
    { key: 'albumId', label: 'ভিডিও অ্যালবাম', type: 'ref', ref: 'videoAlbums', optional: true, list: true }, { key: 'date', label: 'তারিখ', type: 'date', list: true },
    { key: 'featured', label: 'হোমে প্রধান ভিডিও', type: 'check', toggle: true, only: true, list: true }, { key: 'tall', label: 'লম্বা ভিডিও (Shorts)', type: 'check' },
    { key: 'image', label: 'প্রচ্ছদ ছবি', type: 'image', size: [640, 60_000], optional: true, hint: 'YouTube-এর প্রচ্ছদ নিজেই আসে। Facebook ভিডিওর জন্য একটি ছবি দিন।' }] },
  { col: 'teachers', area: 'website', icon: 'people', cards: 'photo', facet: 'kind', view: (r) => `/teacher/${r.id}`, title: 'শিক্ষক ও কর্মচারী', one: 'ব্যক্তি', sort: 'order', initial: { showContact: false }, fields: [
    { key: 'name', label: 'নাম', list: true, bi: true }, { key: 'designation', label: 'পদবি', list: true, bi: true }, { key: 'department', label: 'বিভাগ', optional: true, list: true, bi: true, suggest: 'departments' },
    { key: 'kind', label: 'ধরন', options: { teacher: 'শিক্ষক', staff: 'কর্মচারী', retired: 'অবসরপ্রাপ্ত শিক্ষক' }, list: true },
    { key: 'education', label: 'শিক্ষাগত যোগ্যতা', optional: true, bi: true }, { key: 'joined', label: 'যোগদানের তারিখ', type: 'date', optional: true },
    { key: 'phone', label: 'ফোন', optional: true }, { key: 'email', label: 'ইমেইল', type: 'email', optional: true },
    { key: 'showContact', label: 'ফোন ও ইমেইল সবাই দেখবে', type: 'check', def: true, toggle: true, hint: 'বন্ধ রাখলে নম্বরটি শুধু এডমিনরা দেখবেন' }, order,
    { key: 'bio', label: 'পরিচিতি', type: 'rich', optional: true, bi: true }, { key: 'photo', label: 'ছবি', type: 'image', size: [420, 45_000], optional: true }] },
  { col: 'courses', area: 'website', icon: 'book', view: () => '/courses', title: 'কোর্স', one: 'কোর্স', sort: 'order', fields: [
    { key: 'name', label: 'নাম', bi: true, list: true }, { key: 'seats', label: 'আসন সংখ্যা', type: 'number', hint: '০ দিলে দেখাবে না', list: true }, order, { key: 'description', label: 'বিবরণ', type: 'textarea', bi: true }] },
  { col: 'pages', area: 'website', icon: 'page', facet: 'group', view: (r) => `/page/${r.slug || r.id}`, title: 'পাতা', one: 'পাতা', sort: 'group', fields: [
    { key: 'title', label: 'শিরোনাম', list: true, bi: true }, { key: 'group', label: 'মেনু', options: { about: 'প্রতিষ্ঠান সম্পর্কে', club: 'ক্লাব ও সংগঠন' }, list: true }, order, { key: 'body', label: 'লেখা', type: 'rich', bi: true }, { key: 'seo', label: 'SEO', type: 'seo', optional: true }] },
  { col: 'routines', area: 'website', icon: 'clock', facet: 'program', view: () => '/routine', title: 'ক্লাস রুটিন', one: 'ক্লাস', sort: 'program', fields: [
    { key: 'program', label: 'কোর্স', type: 'course', list: true }, { key: 'day', label: 'দিন', options: same(DAYS), list: true }, { key: 'time', label: 'সময়', type: 'time', list: true },
    { key: 'subject', label: 'বিষয়', list: true }, { key: 'teacher', label: 'শিক্ষক', optional: true, suggest: 'teachers', hint: 'তালিকা থেকে নিলে শিক্ষকের প্রোফাইলেও ক্লাসটি দেখাবে' }, { key: 'room', label: 'কক্ষ', optional: true }] },
  { col: 'files', area: 'website', icon: 'file', facet: 'kind', view: (r) => `/files/${r.kind}`, title: 'ফাইল (সিলেবাস, রুটিন, ফর্ম)', one: 'ফাইল', sort: 'date', desc: true, fields: [
    { key: 'title', label: 'শিরোনাম', list: true, bi: true }, { key: 'kind', label: 'ধরন', options: FILE_KINDS, list: true }, { key: 'date', label: 'তারিখ', type: 'date', list: true },
    { key: 'url', label: 'ফাইলের লিংক', type: 'url', hint: 'PDF গুগল ড্রাইভে রেখে "Anyone with the link" করে লিংকটি দিন' }] },
  { col: 'students', area: 'students', icon: 'cap', facet: 'program', title: 'শিক্ষার্থী', one: 'শিক্ষার্থী', sort: 'roll', fields: [
    { key: 'name', label: 'নাম', list: true }, { key: 'roll', label: 'রোল', fixed: true, list: true, hint: 'লগইনে লাগে, পরে বদলানো যায় না' }, { key: 'program', label: 'কোর্স', type: 'course', list: true },
    { key: 'session', label: 'সেশন', list: true }, { key: 'phone', label: 'ফোন', optional: true }] },
  { col: 'results', area: 'students', icon: 'award', facet: 'exam', title: 'ফলাফল', one: 'ফলাফল', sort: 'year', desc: true, fields: [
    student, { key: 'exam', label: 'পরীক্ষা', list: true }, { key: 'year', label: 'সাল', list: true }, { key: 'gpa', label: 'জিপিএ', list: true }, { key: 'subjects', label: 'বিষয়ভিত্তিক নম্বর', type: 'subjects', hint: 'প্রতি লাইনে: বিষয়, নম্বর, গ্রেড। যেমন: বাংলা, 74, A' }] },
  { col: 'attendance', area: 'students', icon: 'calendar', facet: 'month', title: 'উপস্থিতি', one: 'মাসের উপস্থিতি', sort: 'month', desc: true, fields: [
    student, { key: 'month', label: 'মাস', type: 'month', list: true }, { key: 'present', label: 'উপস্থিত', type: 'number', list: true }, { key: 'total', label: 'মোট ক্লাস', type: 'number', list: true }] },
  { col: 'fees', area: 'students', icon: 'money', facet: 'paid', title: 'ফি', one: 'ফি', sort: 'dueDate', desc: true, fields: [
    { ...student, whole: true }, { key: 'title', label: 'বিবরণ', list: true }, { key: 'amount', label: 'টাকা', type: 'number', list: true }, { key: 'dueDate', label: 'শেষ তারিখ', type: 'date', list: true }, { key: 'paid', label: 'পরিশোধিত', type: 'check', toggle: true, list: true }] },
];
