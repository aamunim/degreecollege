import { CAMPUS, portraits, scenes } from './samples';
import type { Collections, Settings } from './types';

export const defaultSettings: Settings = {
  id: 'site', name: 'হাজী কেরামত আলী ডিগ্রী কলেজ', nameEn: 'Hazi Keramat Ali Degree College',
  // Obvious placeholders, replaced from the admin panel.
  address: 'কলেজের ঠিকানা (নমুনা)', phone: '01XXXXXXXXX', email: 'info@example.com', eiin: 'XXXXXX', established: 'XXXX',
  tagline: 'শিক্ষা, শৃঙ্খলা ও মানবতার পথে',
  principalName: 'অধ্যক্ষের নাম', principalPhoto: portraits[0],
  principalMessage:
    'আসসালামু আলাইকুম। হাজী কেরামত আলী ডিগ্রী কলেজের ওয়েবসাইটে আপনাকে স্বাগতম। এটি একটি নমুনা বাণী। এডমিন প্যানেলের "কলেজের তথ্য" থেকে অধ্যক্ষের নাম, ছবি ও বাণী বসিয়ে দিন।',
  admissionOpen: true,
};

const page = (id: string, title: string, group: 'about' | 'club', order: number) => ({
  id, title, group, order, body: `${title} সম্পর্কে লেখা এডমিন প্যানেলের "পাতা" থেকে যোগ করুন।`,
});
const teacher = (n: number, designation: string, department: string, kind: 'teacher' | 'staff' = 'teacher') => ({
  id: `t${n}`, name: kind === 'teacher' ? 'শিক্ষকের নাম' : 'কর্মচারীর নাম', designation, department, kind,
  phone: '', email: '', photo: kind === 'teacher' ? portraits[(n - 1) % portraits.length] : '', order: n,
});
const notice = (id: string, date: string, category: string, title: string, pinned = false) => ({
  id, date, category, title, pinned, body: 'এটি একটি নমুনা নোটিশ। এডমিন প্যানেল থেকে মুছে আসল নোটিশ যোগ করুন।',
});
const routine = (id: string, program: string, day: string, time: string, subject: string) => ({
  id, program, day, time, subject, teacher: '', room: '১০১',
});

const photo = (id: string, title: string, date: string, image: string) => ({ id, title, date, image, photoId: '' });
const slide = (order: number, title: string, image: string) => ({ id: `s${order}`, title, image, photoId: '', order });

/** Public sample content. Also offered to an admin whose Firestore is still empty. */
export const starter = {
  settings: [defaultSettings],
  courses: [
    { id: 'hsc', name: 'এইচএসসি', description: 'উচ্চ মাধ্যমিক (একাদশ ও দ্বাদশ শ্রেণি): বিজ্ঞান, মানবিক ও ব্যবসায় শিক্ষা।', seats: 0, order: 1 },
    { id: 'bmt', name: 'এইচএসসি (বিএমটি)', description: 'বিজনেস ম্যানেজমেন্ট অ্যান্ড টেকনোলজি শিক্ষাক্রম।', seats: 0, order: 2 },
    { id: 'degree', name: 'ডিগ্রী (পাস)', description: 'জাতীয় বিশ্ববিদ্যালয়ের অধীনে তিন বছর মেয়াদি স্নাতক (পাস) কোর্স।', seats: 0, order: 3 },
  ],
  pages: [
    page('history', 'প্রতিষ্ঠানের ইতিহাস', 'about', 1), page('founder', 'প্রতিষ্ঠাতা', 'about', 2),
    page('achievements', 'আমাদের অর্জন', 'about', 3), page('library', 'লাইব্রেরি', 'about', 4),
    page('rover', 'রোভার স্কাউটস', 'club', 1), page('red-crescent', 'রেড ক্রিসেন্ট', 'club', 2),
    page('science', 'বিজ্ঞান ক্লাব', 'club', 3), page('blood', 'ব্লাড ডোনেশন ক্লাব', 'club', 4),
  ],
  notices: [
    notice('n1', '2026-12-22', 'এইচএসসি', 'একাদশ শ্রেণির অর্ধ-বার্ষিক পরীক্ষার সময়সূচী প্রকাশ প্রসঙ্গে', true),
    notice('n2', '2026-12-20', 'ডিগ্রী (পাস)', 'ডিগ্রী (পাস) ১ম বর্ষে ভর্তির আবেদন সংক্রান্ত বিজ্ঞপ্তি'),
    notice('n3', '2026-12-17', 'সাধারণ', 'শীতকালীন ছুটি উপলক্ষে কলেজ বন্ধ থাকা প্রসঙ্গে'),
    notice('n4', '2026-12-13', 'এইচএসসি (বিএমটি)', 'বিএমটি দ্বাদশ শ্রেণির নির্বাচনী পরীক্ষার ফরম পূরণ'),
    notice('n5', '2026-12-10', 'এইচএসসি', 'উপবৃত্তির তথ্য জমা দেওয়ার শেষ তারিখ'),
    notice('n6', '2026-12-06', 'সাধারণ', 'বার্ষিক ক্রীড়া ও সাংস্কৃতিক প্রতিযোগিতার নাম নিবন্ধন'),
  ],
  news: [
    { id: 'w1', date: '2026-12-16', title: 'মহান বিজয় দিবস উদ্‌যাপন', body: 'নমুনা সংবাদ। আসল সংবাদ ও ছবি এডমিন প্যানেল থেকে যোগ করুন।', image: scenes.monument },
    { id: 'w2', date: '2026-11-28', title: 'আন্তঃশ্রেণি ফুটবল প্রতিযোগিতা', body: 'নমুনা সংবাদ। আসল সংবাদ ও ছবি এডমিন প্যানেল থেকে যোগ করুন।', image: scenes.football },
    { id: 'w3', date: '2026-10-05', title: 'একাদশ শ্রেণির নবীনবরণ', body: 'নমুনা সংবাদ। আসল সংবাদ ও ছবি এডমিন প্যানেল থেকে যোগ করুন।', image: scenes.welcome },
  ],
  teachers: [
    teacher(1, 'অধ্যক্ষ', ''), teacher(2, 'সহকারী অধ্যাপক', 'বাংলা'), teacher(3, 'সহকারী অধ্যাপক', 'ইংরেজি'),
    teacher(4, 'প্রভাষক', 'হিসাববিজ্ঞান'), teacher(5, 'প্রভাষক', 'পদার্থবিজ্ঞান'), teacher(6, 'অফিস সহকারী', '', 'staff'),
  ],
  routines: [
    routine('r1', 'এইচএসসি', 'রবিবার', '10:00', 'বাংলা'), routine('r2', 'এইচএসসি', 'রবিবার', '10:45', 'ইংরেজি'),
    routine('r3', 'এইচএসসি', 'সোমবার', '10:00', 'আইসিটি'), routine('r4', 'ডিগ্রী (পাস)', 'রবিবার', '11:30', 'রাষ্ট্রবিজ্ঞান'),
  ],
  slides: [slide(1, '', CAMPUS), slide(2, 'কলেজ লাইব্রেরি', scenes.library), slide(3, 'শহীদ দিবসে শ্রদ্ধা', scenes.minar), slide(4, 'কলেজের পুকুরে শাপলা', scenes.pond)],
  gallery: [
    photo('g1', 'শহীদ দিবসে শ্রদ্ধা', '2026-12-05', scenes.minar), photo('g2', 'কলেজ লাইব্রেরি', '2026-12-04', scenes.library),
    photo('g3', 'বিজ্ঞানাগার', '2026-12-03', scenes.lab), photo('g4', 'কলেজের পুকুর', '2026-12-02', scenes.pond),
    photo('g5', 'নবীনবরণ', '2026-12-01', scenes.welcome),
  ],
} satisfies Partial<{ [C in keyof Collections]: Collections[C][] }>;

export const seed = {
  ...starter,
  // Example counts are for the demo only; a real site starts from zero.
  notices: starter.notices.map((n, i) => ({ ...n, views: [128, 94, 156, 73, 210, 187][i] })),
  files: [],
  students: [{ id: 's1', name: 'নমুনা শিক্ষার্থী', roll: '1001', program: 'এইচএসসি', session: '2026-27', phone: '' }],
  results: [{
    id: 'x1', studentUid: 's1', exam: 'অর্ধ-বার্ষিক পরীক্ষা', year: '2026', gpa: '4.50',
    subjects: [{ name: 'বাংলা', marks: 74, grade: 'A' }, { name: 'ইংরেজি', marks: 71, grade: 'A' }, { name: 'আইসিটি', marks: 86, grade: 'A+' }],
  }],
  attendance: [
    { id: 'a1', studentUid: 's1', month: '2026-11', present: 19, total: 22 },
    { id: 'a2', studentUid: 's1', month: '2026-10', present: 15, total: 20 },
  ],
  fees: [
    { id: 'f1', studentUid: 's1', title: 'ডিসেম্বর মাসের বেতন', amount: 300, dueDate: '2026-12-31', paid: false },
    { id: 'f2', studentUid: 's1', title: 'নভেম্বর মাসের বেতন', amount: 300, dueDate: '2026-11-30', paid: true },
  ],
  photos: [], admissions: [], admissionStatus: [],
  logins: [
    { id: 'admin', password: 'admin1234', uid: 'admin', role: 'admin' },
    { id: '1001', password: 'demo1234', uid: 's1', role: 'student' },
  ],
} satisfies { [C in keyof Collections]: Collections[C][] } & { logins: unknown };
