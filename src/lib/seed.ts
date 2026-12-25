import { CAMPUS, portraits, scenes } from './samples';
import type { Collections, Settings } from './types';

export const defaultSettings: Settings = {
  id: 'site', name: 'হাজী কেরামত আলী ডিগ্রী কলেজ', nameEn: 'Hazi Keramat Ali Degree College',
  // Obvious placeholders, replaced from the admin panel.
  address: 'কলেজের ঠিকানা (নমুনা)', addressEn: 'College address (sample)', phone: '01XXXXXXXXX', whatsapp: '01XXXXXXXXX', email: 'info@example.com', eiin: 'XXXXXX', established: 'XXXX',
  tagline: 'শিক্ষা, শৃঙ্খলা ও মানবতার পথে', taglineEn: 'Learning, discipline and humanity',
  principalNameEn: "Principal's name",
  principalMessageEn: 'Assalamu Alaikum. Welcome to the website of Hazi Keramat Ali Degree College. This is a sample message. Replace the name, photo and message from "College information" in the admin panel.',
  principalName: 'অধ্যক্ষের নাম', principalPhoto: portraits[0],
  principalMessage:
    'আসসালামু আলাইকুম। হাজী কেরামত আলী ডিগ্রী কলেজের ওয়েবসাইটে আপনাকে স্বাগতম। এটি একটি নমুনা বাণী। এডমিন প্যানেলের "কলেজের তথ্য" থেকে অধ্যক্ষের নাম, ছবি ও বাণী বসিয়ে দিন।',
  admissionOpen: true, slideEffect: 'fade', slideSeconds: '6',
};

const page = (id: string, title: string, titleEn: string, group: 'about' | 'club', order: number) => ({
  id, title, titleEn, group, order, bodyEn: `Add the text about "${titleEn}" from "Pages" in the admin panel.`, body: `${title} সম্পর্কে লেখা এডমিন প্যানেলের "পাতা" থেকে যোগ করুন।`,
});
const teacher = (n: number, designation: string, department: string, kind: 'teacher' | 'staff' = 'teacher') => ({
  id: `t${n}`, name: kind === 'teacher' ? 'শিক্ষকের নাম' : 'কর্মচারীর নাম', designation, department, kind, nameEn: kind === 'teacher' ? "Teacher's name" : "Staff member's name",
  phone: '', email: '', photo: kind === 'teacher' ? portraits[(n - 1) % portraits.length] : '', order: n,
});
const notice = (id: string, date: string, category: string, title: string, titleEn: string, pinned = false) => ({
  id, date, category, title, titleEn, pinned, bodyEn: 'This is a sample notice. Delete it from the admin panel and add your own.', body: 'এটি একটি নমুনা নোটিশ। এডমিন প্যানেল থেকে মুছে আসল নোটিশ যোগ করুন।',
});
const routine = (id: string, program: string, day: string, time: string, subject: string) => ({
  id, program, day, time, subject, teacher: '', room: '১০১',
});

const photo = (id: string, title: string, titleEn: string, albumId: string, order: number, image: string) => ({ id, title, titleEn, albumId, order, image, photoId: '' });
const inDays = (n: number) => new Date(Date.now() + n * 864e5).toLocaleDateString('en-CA');
const slide = (order: number, title: string, titleEn: string, image: string) => ({ id: `s${order}`, title, titleEn, image, photoId: '', order });

/** Public sample content. Also offered to an admin whose Firestore is still empty. */
export const starter = {
  settings: [defaultSettings],
  courses: [
    { id: 'hsc', name: 'এইচএসসি', description: 'উচ্চ মাধ্যমিক (একাদশ ও দ্বাদশ শ্রেণি): বিজ্ঞান, মানবিক ও ব্যবসায় শিক্ষা।', descriptionEn: 'Higher secondary (classes XI and XII): Science, Humanities and Business Studies.', seats: 0, order: 1 },
    { id: 'bmt', name: 'এইচএসসি (বিএমটি)', description: 'বিজনেস ম্যানেজমেন্ট অ্যান্ড টেকনোলজি শিক্ষাক্রম।', descriptionEn: 'The Business Management and Technology programme.', seats: 0, order: 2 },
    { id: 'degree', name: 'ডিগ্রী (পাস)', description: 'জাতীয় বিশ্ববিদ্যালয়ের অধীনে তিন বছর মেয়াদি স্নাতক (পাস) কোর্স।', descriptionEn: 'Three-year Bachelor (Pass) course under the National University.', seats: 0, order: 3 },
  ],
  pages: [
    page('history', 'প্রতিষ্ঠানের ইতিহাস', 'Our History', 'about', 1), page('founder', 'প্রতিষ্ঠাতা', 'Our Founder', 'about', 2),
    page('achievements', 'আমাদের অর্জন', 'Our Achievements', 'about', 3), page('library', 'লাইব্রেরি', 'Library', 'about', 4),
    page('rover', 'রোভার স্কাউটস', 'Rover Scouts', 'club', 1), page('red-crescent', 'রেড ক্রিসেন্ট', 'Red Crescent', 'club', 2),
    page('science', 'বিজ্ঞান ক্লাব', 'Science Club', 'club', 3), page('blood', 'ব্লাড ডোনেশন ক্লাব', 'Blood Donation Club', 'club', 4),
  ],
  notices: [
    notice('n1', '2026-12-22', 'এইচএসসি', 'একাদশ শ্রেণির অর্ধ-বার্ষিক পরীক্ষার সময়সূচী প্রকাশ প্রসঙ্গে', 'Class XI half-yearly exam schedule published', true),
    notice('n2', '2026-12-20', 'ডিগ্রী (পাস)', 'ডিগ্রী (পাস) ১ম বর্ষে ভর্তির আবেদন সংক্রান্ত বিজ্ঞপ্তি', 'Degree (Pass) first-year admission notice'),
    notice('n3', '2026-12-17', 'সাধারণ', 'শীতকালীন ছুটি উপলক্ষে কলেজ বন্ধ থাকা প্রসঙ্গে', 'College closed for the winter holiday'),
    notice('n4', '2026-12-13', 'এইচএসসি (বিএমটি)', 'বিএমটি দ্বাদশ শ্রেণির নির্বাচনী পরীক্ষার ফরম পূরণ', 'BMT class XII test exam form fill-up'),
    notice('n5', '2026-12-10', 'এইচএসসি', 'উপবৃত্তির তথ্য জমা দেওয়ার শেষ তারিখ', 'Last date to submit stipend information'),
    notice('n6', '2026-12-06', 'সাধারণ', 'বার্ষিক ক্রীড়া ও সাংস্কৃতিক প্রতিযোগিতার নাম নিবন্ধন', 'Sign up for the annual sports and cultural competition'),
  ],
  news: [
    { id: 'w1', date: '2026-12-16', title: 'মহান বিজয় দিবস উদ্‌যাপন', titleEn: 'Victory Day celebrated', bodyEn: 'Sample news. Add your own news and photos from the admin panel.', body: 'নমুনা সংবাদ। আসল সংবাদ ও ছবি এডমিন প্যানেল থেকে যোগ করুন।', image: scenes.monument },
    { id: 'w2', date: '2026-11-28', title: 'আন্তঃশ্রেণি ফুটবল প্রতিযোগিতা', titleEn: 'Inter-class football tournament', bodyEn: 'Sample news. Add your own news and photos from the admin panel.', body: 'নমুনা সংবাদ। আসল সংবাদ ও ছবি এডমিন প্যানেল থেকে যোগ করুন।', image: scenes.football },
    { id: 'w3', date: '2026-10-05', title: 'একাদশ শ্রেণির নবীনবরণ', titleEn: 'Welcoming the new class XI', bodyEn: 'Sample news. Add your own news and photos from the admin panel.', body: 'নমুনা সংবাদ। আসল সংবাদ ও ছবি এডমিন প্যানেল থেকে যোগ করুন।', image: scenes.welcome },
  ],
  teachers: [
    teacher(1, 'অধ্যক্ষ', ''), teacher(2, 'সহকারী অধ্যাপক', 'বাংলা'), teacher(3, 'সহকারী অধ্যাপক', 'ইংরেজি'),
    teacher(4, 'প্রভাষক', 'হিসাববিজ্ঞান'), teacher(5, 'প্রভাষক', 'পদার্থবিজ্ঞান'), teacher(6, 'অফিস সহকারী', '', 'staff'),
  ],
  routines: [
    routine('r1', 'এইচএসসি', 'রবিবার', '10:00', 'বাংলা'), routine('r2', 'এইচএসসি', 'রবিবার', '10:45', 'ইংরেজি'),
    routine('r3', 'এইচএসসি', 'সোমবার', '10:00', 'আইসিটি'), routine('r4', 'ডিগ্রী (পাস)', 'রবিবার', '11:30', 'রাষ্ট্রবিজ্ঞান'),
  ],
  slides: [slide(1, '', '', CAMPUS), slide(2, 'কলেজ লাইব্রেরি', 'College library', scenes.library), slide(3, 'শহীদ দিবসে শ্রদ্ধা', "Tribute on Martyrs' Day", scenes.minar), slide(4, 'কলেজের পুকুরে শাপলা', 'Water lilies in the college pond', scenes.pond)],
  albums: [
    { id: 'al1', title: 'আমাদের ক্যাম্পাস', titleEn: 'Our campus', date: '2026-12-05', cover: scenes.pond, count: 4 },
    { id: 'al2', title: 'দিবস ও উৎসব', titleEn: 'Days and festivals', date: '2026-12-16', cover: scenes.monument, count: 4 },
  ],
  gallery: [
    photo('g4', 'কলেজের পুকুর', 'The college pond', 'al1', 1, scenes.pond), photo('g2', 'কলেজ লাইব্রেরি', 'College library', 'al1', 2, scenes.library),
    photo('g3', 'বিজ্ঞানাগার', 'Science laboratory', 'al1', 3, scenes.lab), photo('g6', 'কলেজ মাঠ', 'The college field', 'al1', 4, scenes.football),
    photo('g7', 'বিজয় দিবস', 'Victory Day', 'al2', 1, scenes.monument), photo('g1', 'শহীদ দিবসে শ্রদ্ধা', "Tribute on Martyrs' Day", 'al2', 2, scenes.minar),
    photo('g5', 'নবীনবরণ', "Freshers' welcome", 'al2', 3, scenes.welcome), photo('g8', 'ফুটবল প্রতিযোগিতা', 'Football tournament', 'al2', 4, scenes.football),
  ],
} satisfies Partial<{ [C in keyof Collections]: Collections[C][] }>;

export const seed = {
  ...starter,
  // Sample wording and numbers that show the design at its best; never copied to a real site.
  settings: starter.settings.map((x) => ({ ...x, design: 'arch' as const, slideEffect: 'zoom', principalMessage: `আসসালামু আলাইকুম। ভালো ফলের পাশাপাশি ভালো মানুষ গড়াই আমাদের কলেজের সবচেয়ে বড় লক্ষ্য। (নমুনা বাণী, এডমিন প্যানেল থেকে বদলানো যাবে।)`, principalMessageEn: 'Assalamu Alaikum. Our greatest aim is to raise good people as well as good results. (Sample message, to be replaced from the admin panel.)' })),
  slides: starter.slides.map((x) => (x.id === 's2' ? { ...x, title: 'একাদশ শ্রেণিতে ভর্তি চলছে', titleEn: 'Class XI admission is open', text: 'ঘরে বসেই মোবাইল থেকে আবেদন করুন', textEn: 'Apply from your phone at home', button: 'আবেদন করুন', buttonEn: 'Apply now', link: '/admission' } : x)),
  courses: starter.courses.map((x, i) => ({ ...x, seats: [300, 150, 200][i] })),
  // Example counts are for the demo only; a real site starts from zero.
  notices: [...starter.notices.map((n, i) => ({ ...n, views: [128, 94, 156, 73, 210, 187][i] })),
    { ...notice('n7', '2026-11-25', 'এইচএসসি', 'একাদশ শ্রেণির নবীনবরণ অনুষ্ঠানের সময় পরিবর্তন', 'New time for the class XI welcome programme'), views: 240, urgent: true },
    { ...notice('n8', '2026-11-12', 'ডিগ্রী (পাস)', 'ডিগ্রী ২য় বর্ষের ফরম পূরণের নির্দেশনা', 'Form fill-up guide for Degree second year'), views: 165 }],
  // A full week, so the timetable can be judged.
  routines: [['এইচএসসি', ['বাংলা', 'ইংরেজি', 'আইসিটি', 'পদার্থবিজ্ঞান', 'রসায়ন', 'গণিত']], ['ডিগ্রী (পাস)', ['রাষ্ট্রবিজ্ঞান', 'ইতিহাস', 'বাংলা', 'অর্থনীতি', 'সমাজবিজ্ঞান']]].flatMap(([program, list], p) =>
    ['শনিবার', 'রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার'].flatMap((day, d) => ['10:00', '10:45', '11:30', '12:15'].slice(0, day === 'বৃহস্পতিবার' ? 3 : 4).map((time, k) => ({
      ...routine(`w${p}${d}${k}`, String(program), day, time, list[(d + k) % list.length]), room: p ? '২০৩' : '১০১' })))),
  // Made-up links and dates that would mislead visitors of a real site.
  events: [
    { id: 'e1', title: 'নতুন বছরের বই উৎসব', titleEn: 'New year book festival', date: inDays(7), place: 'কলেজ মাঠ', placeEn: 'College field' },
    { id: 'e2', title: 'পিঠা উৎসব', titleEn: 'Pitha festival', date: inDays(20), place: 'কলেজ প্রাঙ্গণ', placeEn: 'College grounds' },
    { id: 'e3', title: 'অভিভাবক সমাবেশ', titleEn: 'Guardians’ meeting', date: inDays(34), place: 'মিলনায়তন', placeEn: 'Auditorium' },
  ],
  videoAlbums: [{ id: 'va1', title: 'ক্রীড়া ও প্রতিযোগিতা', titleEn: 'Sports and competitions', date: '2026-12-10' }, { id: 'va2', title: 'ক্লাস ও লেকচার', titleEn: 'Classes and lectures', date: '2026-11-30' }],
  videos: [
    { id: 'v1', title: 'বার্ষিক ক্রীড়া: উদ্বোধনী অনুষ্ঠান', titleEn: 'Annual sports: opening ceremony', url: 'https://youtu.be/sampleVideo', albumId: 'va1', date: '2026-12-10', image: scenes.football, featured: true },
    { id: 'v2', title: 'বিজয় দিবসের আয়োজন', titleEn: 'Victory Day programme', url: 'https://youtu.be/sampleVideo', albumId: 'va1', date: '2026-12-16', image: scenes.monument },
    { id: 'v3', title: 'রসায়ন: ব্যবহারিক ক্লাস', titleEn: 'Chemistry: practical class', url: 'https://youtu.be/sampleVideo', albumId: 'va2', date: '2026-11-30', image: scenes.lab },
    { id: 'v4', title: 'বাংলা কবিতা পাঠ ও আলোচনা', titleEn: 'Bangla poetry reading', url: 'https://youtu.be/sampleVideo', albumId: 'va2', date: '2026-11-22', image: scenes.library },
  ],
  drafts: [], contacts: [], files: [],
  admins: [
    { id: 'admin', name: 'প্রধান এডমিন', email: 'admin@example.com', designation: 'অফিস প্রধান', phone: '', photo: '', role: 'owner', active: true },
    { id: 'helper', name: 'নমুনা সহকারী', email: 'helper@example.com', designation: 'অফিস সহকারী', phone: '', photo: '', role: 'editor', areas: ['website'], active: true },
  ],
  activity: [],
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
  photos: [], letters: [], counters: [], redirects: [], missing: [], private: [], admissions: [], admissionStatus: [],
  logins: [
    { id: 'admin', password: 'admin1234', uid: 'admin', role: 'admin' },
    { id: 'helper@example.com', password: 'demo1234', uid: 'helper', role: 'admin' },
    { id: '1001', password: 'demo1234', uid: 's1', role: 'student' },
  ],
} satisfies { [C in keyof Collections]: Collections[C][] } & { logins: unknown };
