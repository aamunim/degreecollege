import type { Area, Col } from '../lib/types';
import type { GlyphName } from './kit';
import { DAYS, FILE_KINDS } from '../pages/Public';

type Options = Record<string, string>;
export type Field = {
  key: string; label: string; optional?: boolean; hint?: string;
  type?: 'text' | 'textarea' | 'date' | 'month' | 'time' | 'number' | 'email' | 'check' | 'image' | 'url' | 'course' | 'category' | 'student' | 'subjects';
  options?: Options; list?: boolean; fixed?: boolean;
  /** Has an optional English version, stored next to it as `<key>En`. */
  bi?: boolean;
  /** Longest side in pixels and largest encoded size, for images. */
  size?: [number, number];
  /** Also keep a full-size copy in the photos collection. */
  full?: boolean;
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
  /** Offer adding many photos at once. */
  bulk?: boolean; fields: Field[] };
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
    { key: 'tagline', label: 'হোমের মূল বাক্য', optional: true, bi: true, wide: true },
    { key: 'logo', label: 'লোগো', type: 'image', optional: true, size: [240, 60_000], png: true, hint: 'স্বচ্ছ (transparent) PNG সবচেয়ে ভালো' }] },
  { id: 'contact', label: 'যোগাযোগ', icon: 'phone', fields: [
    { key: 'phone', label: 'ফোন', optional: true, hint: 'ভাসমান কল বাটনেও লাগবে' }, { key: 'whatsapp', label: 'WhatsApp নম্বর', optional: true, hint: 'ভাসমান WhatsApp বাটনে লাগবে' },
    { key: 'email', label: 'ইমেইল', type: 'email', optional: true }, { key: 'address', label: 'ঠিকানা', optional: true, bi: true },
    { key: 'facebook', label: 'Facebook পেজের লিংক', type: 'url', optional: true }, { key: 'youtube', label: 'YouTube চ্যানেলের লিংক', type: 'url', optional: true }, { key: 'map', label: 'Google Map লিংক', type: 'url', optional: true }] },
  { id: 'principal', label: 'অধ্যক্ষ', icon: 'person', fields: [
    { key: 'principalName', label: 'অধ্যক্ষের নাম', bi: true }, { key: 'principalPhoto', label: 'অধ্যক্ষের ছবি', type: 'image', optional: true, size: [480, 60_000] },
    { key: 'principalMessage', label: 'অধ্যক্ষের বাণী', type: 'textarea', bi: true }] },
  { id: 'alert', label: 'জরুরি ঘোষণা', icon: 'alert', note: 'চালু করলে ওয়েবসাইটের প্রতিটি পাতার একদম উপরে লাল পট্টিতে ঘোষণাটি দেখাবে।', fields: [
    { key: 'alertOn', label: 'ঘোষণা চালু', type: 'check' }, { key: 'alertText', label: 'ঘোষণার লেখা', optional: true, bi: true, wide: true }] },
  { id: 'admission', label: 'ভর্তি', icon: 'inbox', note: 'বন্ধ রাখলে ওয়েবসাইটে ভর্তির ফরম দেখাবে না।', fields: [{ key: 'admissionOpen', label: 'ভর্তির আবেদন চালু', type: 'check' }] },
];

export const schemas: Schema[] = [
  { col: 'slides', area: 'website', icon: 'slides', cards: 'image', view: () => '/', title: 'হোম স্লাইডার', one: 'স্লাইড', sort: 'order', bulk: true, fields: [
    { key: 'image', label: 'ছবি', type: 'image', size: [240, 14_000], full: true, list: true }, { key: 'title', label: 'ছবির নিচের লেখা', optional: true, list: true, bi: true }, { ...order, list: true }] },
  { col: 'notices', area: 'website', icon: 'bell', facet: 'category', view: (r) => `/notices/${r.id}`, title: 'নোটিশ', one: 'নোটিশ', sort: 'date', desc: true, fields: [
    { key: 'title', label: 'শিরোনাম', list: true, bi: true }, { key: 'category', label: 'বিভাগ', type: 'category', list: true },
    { key: 'date', label: 'তারিখ', type: 'date', list: true }, { key: 'pinned', label: 'হোমে সবার উপরে', type: 'check', toggle: true, list: true }, { key: 'body', label: 'বিস্তারিত', type: 'textarea', bi: true },
    { key: 'url', label: 'সংযুক্ত ফাইলের লিংক', type: 'url', optional: true, hint: 'PDF গুগল ড্রাইভে রেখে "Anyone with the link" করে লিংকটি দিন' }] },
  { col: 'news', area: 'website', icon: 'news', view: (r) => `/news/${r.id}`, title: 'সংবাদ', one: 'সংবাদ', sort: 'date', desc: true, fields: [
    { key: 'title', label: 'শিরোনাম', list: true, bi: true }, { key: 'date', label: 'তারিখ', type: 'date', list: true }, { key: 'image', label: 'ছবি', type: 'image', size: [800, 100_000] }, { key: 'body', label: 'বিস্তারিত', type: 'textarea', bi: true }] },
  { col: 'gallery', area: 'website', icon: 'photo', cards: 'image', view: () => '/gallery', title: 'গ্যালারী', one: 'ছবি', sort: 'date', desc: true, fields: [
    { key: 'title', label: 'শিরোনাম', list: true, bi: true }, { key: 'date', label: 'তারিখ', type: 'date', list: true }, { key: 'image', label: 'ছবি', type: 'image', size: [440, 35_000], full: true, list: true }] },
  { col: 'teachers', area: 'website', icon: 'people', cards: 'photo', facet: 'kind', view: (r) => `/people/${r.kind}`, title: 'শিক্ষক ও কর্মচারী', one: 'ব্যক্তি', sort: 'order', fields: [
    { key: 'name', label: 'নাম', list: true, bi: true }, { key: 'designation', label: 'পদবি', list: true, bi: true }, { key: 'department', label: 'বিষয়', optional: true, list: true, bi: true },
    { key: 'kind', label: 'ধরন', options: { teacher: 'শিক্ষক', staff: 'কর্মচারী', retired: 'অবসরপ্রাপ্ত শিক্ষক' }, list: true },
    { key: 'phone', label: 'ফোন', optional: true, hint: 'লিখলে ওয়েবসাইটে সবাই দেখবে' }, { key: 'email', label: 'ইমেইল', optional: true }, order, { key: 'photo', label: 'ছবি', type: 'image', size: [280, 25_000] }] },
  { col: 'courses', area: 'website', icon: 'book', view: () => '/courses', title: 'কোর্স', one: 'কোর্স', sort: 'order', fields: [
    { key: 'name', label: 'নাম', bi: true, list: true }, { key: 'seats', label: 'আসন সংখ্যা', type: 'number', hint: '০ দিলে দেখাবে না', list: true }, order, { key: 'description', label: 'বিবরণ', type: 'textarea', bi: true }] },
  { col: 'pages', area: 'website', icon: 'page', facet: 'group', view: (r) => `/page/${r.id}`, title: 'পাতা', one: 'পাতা', sort: 'group', fields: [
    { key: 'title', label: 'শিরোনাম', list: true, bi: true }, { key: 'group', label: 'মেনু', options: { about: 'প্রতিষ্ঠান সম্পর্কে', club: 'ক্লাব ও সংগঠন' }, list: true }, order, { key: 'body', label: 'লেখা', type: 'textarea', bi: true }] },
  { col: 'routines', area: 'website', icon: 'clock', facet: 'program', view: () => '/routine', title: 'ক্লাস রুটিন', one: 'ক্লাস', sort: 'program', fields: [
    { key: 'program', label: 'কোর্স', type: 'course', list: true }, { key: 'day', label: 'দিন', options: same(DAYS), list: true }, { key: 'time', label: 'সময়', type: 'time', list: true },
    { key: 'subject', label: 'বিষয়', list: true }, { key: 'teacher', label: 'শিক্ষক', optional: true }, { key: 'room', label: 'কক্ষ', optional: true }] },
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
