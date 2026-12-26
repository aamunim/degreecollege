import { useSyncExternalStore } from 'react';

export type Lang = 'bn' | 'en';
type Prefs = { lang: Lang; dark: boolean; size: number };
/** Text sizes offered to visitors, as multiples of the normal size. */
export const SIZES = [0.9, 1, 1.12, 1.25];

const KEY = 'college-prefs';
const initial: Prefs = { lang: 'bn', dark: false, size: 1 };
let prefs = initial;
try {
  const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}');
  prefs = {
    lang: saved.lang === 'en' ? 'en' : 'bn',
    dark: saved.dark === true,
    size: SIZES[saved.size] ? saved.size : 1,
  };
} catch { /* storage blocked or damaged: start from the defaults */ }

const listeners = new Set<() => void>();
function apply() {
  const root = document.documentElement;
  root.dataset.theme = prefs.dark ? 'dark' : 'light';
  root.style.setProperty('--scale', String(SIZES[prefs.size]));
}
apply();
export function setPrefs(change: Partial<Prefs>) {
  prefs = { ...prefs, ...change };
  apply();
  try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch { /* still applies until reload */ }
  listeners.forEach((l) => l());
}
/** For a preview: another language on this page only, without changing the visitor's choice. */
export function showLang(lang: Lang) { prefs = { ...prefs, lang }; listeners.forEach((l) => l()); }
export const usePrefs = () =>
  useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => prefs);

/** Language of the page being rendered. App sets it; the admin panel is always Bangla. */
let active: Lang = prefs.lang;
export function setActiveLang(lang: Lang) {
  active = lang;
  document.documentElement.lang = lang;
}
export const activeLang = () => active;

/** Interface text. A missing key is a type error, so nothing ships untranslated. */
const ui = {
  'হোম': 'Home', 'প্রতিষ্ঠান সম্পর্কে': 'About', 'অধ্যক্ষের বাণী': 'Message from the Principal', 'যোগাযোগ': 'Contact',
  'এডমিনিস্ট্রেশন': 'Administration', 'শিক্ষকমন্ডলী': 'Teachers', 'আমাদের কর্মীরা': 'Our Staff', 'অবসরপ্রাপ্ত শিক্ষকমন্ডলী': 'Retired Teachers',
  'নোটিশ': 'Notices', 'সকল নোটিশ': 'All notices', 'একাডেমিক কর্নার': 'Academic Corner', 'কোর্সসমূহ': 'Courses', 'সিলেবাস': 'Syllabus',
  'ক্লাস রুটিন': 'Class Routine', 'পরীক্ষার রুটিন': 'Exam Routine', 'পরীক্ষার ফলাফল': 'Exam Results', 'ফর্ম ও ফাইল': 'Forms & Files',
  'সংবাদ': 'News', 'ক্লাব ও সংগঠন': 'Clubs', 'গ্যালারী': 'Gallery', 'ভর্তি': 'Admission', 'এডমিন প্যানেল': 'Admin panel', 'আমার পাতা': 'My page',
  'আপনি এখানে আছেন': 'You are here', 'গোপনীয়তা নীতি': 'Privacy Policy', 'আপনার তথ্য কীভাবে রাখা হয়:': 'How your information is kept:',
  'লগইন': 'Log in', 'মূল অংশে যান': 'Skip to main content',
  'ডেমো সংস্করণ: তথ্যগুলো নমুনা, আর পরিবর্তন শুধু এই ব্রাউজারেই থাকে।': 'Demo version: the information is sample data, and changes stay in this browser.',
  'ভর্তির আবেদন': 'Apply for Admission', 'প্রধান মেনু': 'Main menu', 'মেনু': 'Menu', 'প্রতিষ্ঠান': 'College', 'প্রতিষ্ঠানের ইতিহাস': 'Our History',
  'সংবাদ এবং ইভেন্ট': 'News & Events', 'ফটো গ্যালারী': 'Photo Gallery', 'একাডেমিক': 'Academic', '। সর্বস্বত্ব সংরক্ষিত।': '. All rights reserved.',
  'যোগাযোগের তথ্য শীঘ্রই যোগ করা হবে।': 'Contact details will be added soon.', 'লোড হচ্ছে…': 'Loading…', 'তথ্য আনা যায়নি।': 'Could not load this.',
  'আবার চেষ্টা করুন': 'Try again', 'কলেজ': 'College', 'স্লাইডার': 'slider', 'কলেজের ছবি': 'College photos', 'আগের ছবি': 'Previous photo', 'পরের ছবি': 'Next photo',
  'সব দেখুন': 'View all', 'দ্রুত সেবা': 'Quick services', 'নোটিশ বোর্ড': 'Notice Board', 'এখনো কোনো নোটিশ নেই।': 'No notices yet.',
  'গুরুত্বপূর্ণ': 'Important', 'সর্বশেষ': 'Latest', 'নতুন': 'New', 'অধ্যক্ষ': 'Principal', 'পুরো বাণী পড়ুন': 'Read the full message',
  'কোন কোর্সে পড়তে চান?': 'Which course is right for you?', 'কোর্সের তথ্য শীঘ্রই যোগ করা হবে।': 'Course details will be added soon.', 'বিস্তারিত': 'Details',
  'ঘরে বসেই ভর্তির আবেদন': 'Apply from home', 'ভর্তির আবেদনের অবস্থা জানুন': 'Check your application', 'আবেদন শুরু করুন': 'Start application',
  'অবস্থা দেখুন': 'Check status', 'ফরম পূরণ করুন': 'Fill in the form', 'মোবাইল থেকেই নাম, ঠিকানা ও এসএসসির তথ্য দিন।': 'Give your name, address and SSC details, right from your phone.',
  'কোড লিখে রাখুন': 'Write down the code', 'জমা দিলেই একটি ট্র্যাকিং কোড পাবেন।': 'You get a tracking code as soon as you submit.', 'অবস্থা জানুন': 'Follow the status',
  'কোড দিয়ে যেকোনো সময় ফল দেখুন।': 'Use the code to see the decision at any time.', 'সকল শিক্ষক': 'All teachers', 'আমাদের শিক্ষকমন্ডলী': 'Our Teachers',
  'শিক্ষকদের তথ্য শীঘ্রই যোগ করা হবে।': 'Teacher details will be added soon.', 'সব সংবাদ': 'All news', 'সংবাদ ও আয়োজন': 'News & Events', 'এখনো কোনো সংবাদ নেই।': 'No news yet.',
  'পুরো গ্যালারী': 'Full gallery', 'কলেজের মুহূর্ত': 'Moments at College', 'এখনো কোনো ছবি যোগ করা হয়নি।': 'No photos yet.', 'গুরুত্বপূর্ণ লিংক': 'Important Links',
  'সকল': 'All', 'এই বিভাগে কোনো নোটিশ নেই।': 'No notices in this category.', 'সমস্যা হয়েছে': 'Something went wrong',
  'তথ্য আনা যায়নি। একটু পরে আবার চেষ্টা করুন।': 'Could not load this. Please try again shortly.', 'প্রিন্ট করুন': 'Print', 'এখনো তথ্য যোগ করা হয়নি।': 'Nothing added yet.',
  'আসন সংখ্যা:': 'Seats:', 'নোটিশ দেখুন': 'notices', 'রুটিন এখনো প্রকাশ করা হয়নি।': 'The routine has not been published yet.', 'দিন': 'Day', 'সময়': 'Time', 'বিষয়': 'Subject',
  'শিক্ষক': 'Teacher', 'কক্ষ': 'Room', 'এখনো কোনো ফাইল যোগ করা হয়নি।': 'No files yet.', 'বন্ধ করুন': 'Close', 'অধ্যক্ষ,': 'Principal,',
  'পাতাটি পাওয়া যায়নি': 'Page not found', 'ঠিকানাটি ভুল হতে পারে, অথবা পাতাটি সরানো হয়েছে।': 'The address may be wrong, or the page has moved.', 'হোমে ফিরে যান': 'Back to home',
  'আবেদনের অবস্থা': 'Application status', 'ট্র্যাকিং কোড': 'Tracking code', '১০ অক্ষরের কোড': '10-character code', 'এই কোডে কোনো আবেদন পাওয়া যায়নি।': 'No application found for this code.',
  'দেখা যায়নি। আবার চেষ্টা করুন।': 'Could not check. Please try again.', 'আপনার আবেদন:': 'Your application:', 'সঠিক ১১ সংখ্যার মোবাইল নম্বর দিন।': 'Enter a valid 11-digit mobile number.',
  'জিপিএ ১.০০ থেকে ৫.০০-এর মধ্যে হতে হবে।': 'GPA must be between 1.00 and 5.00.', 'পাসের সাল চার সংখ্যায় দিন।': 'Enter the passing year in four digits.',
  'আবেদন জমা হয়নি। ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।': 'Your application was not submitted. Check your internet connection and try again.', 'আবেদন জমা হয়েছে': 'Application submitted',
  'আপনার ট্র্যাকিং কোড:': 'Your tracking code:', 'কোডটি লিখে রাখুন। এই কোড দিয়েই পরে আবেদনের অবস্থা জানতে পারবেন।': 'Write this code down. You need it to check your application later.',
  'আবেদন ফরম': 'Application form', 'শিক্ষার্থীর নাম': 'Student name', 'জন্ম তারিখ': 'Date of birth', 'পিতার নাম': "Father's name", 'মাতার নাম': "Mother's name",
  'মোবাইল নম্বর': 'Mobile number', 'কোর্স': 'Course', 'বাছাই করুন': 'Select', 'ঠিকানা': 'Address', 'বিভাগ (প্রযোজ্য হলে)': 'Group (if applicable)',
  'বিজ্ঞান': 'Science', 'মানবিক': 'Humanities', 'ব্যবসায় শিক্ষা': 'Business Studies', 'এসএসসি বোর্ড': 'SSC board', 'এসএসসি রোল': 'SSC roll', 'পাসের সাল': 'Passing year', 'এসএসসি জিপিএ': 'SSC GPA',
  'ছবি (ঐচ্ছিক)': 'Photo (optional)', 'ছবিটি খোলা যায়নি। JPG বা PNG দিন।': 'Could not open that image. Use a JPG or PNG.', 'নির্বাচিত ছবি': 'Selected photo', 'জমা হচ্ছে…': 'Submitting…',
  'আবেদন জমা দিন': 'Submit application', 'আবেদন এখন বন্ধ': 'Applications are closed', 'ভর্তির আবেদন শুরু হলে নোটিশ বোর্ডে জানানো হবে।': 'The notice board will announce when applications open.',
  'ইন্টারনেট সংযোগ পাওয়া যাচ্ছে না।': 'No internet connection.', 'রোল/ইমেইল অথবা পাসওয়ার্ড মেলেনি।': 'The roll/email or password is incorrect.', 'রোল নম্বর (এডমিন হলে ইমেইল)': 'Roll number (admins: email)',
  'পাসওয়ার্ড': 'Password', 'অপেক্ষা করুন…': 'Please wait…', 'লগইন করুন': 'Log in', 'পাসওয়ার্ড ভুলে গেলে কলেজ অফিসে যোগাযোগ করুন।': 'Forgot your password? Contact the college office.',
  'ডেমো দেখতে এক ক্লিকে লগইন করুন:': 'Log in with one click to see the demo:', 'এডমিন হিসেবে': 'As admin', 'শিক্ষার্থী হিসেবে': 'As student',
  'এডমিন: admin / admin1234': 'Admin: admin / admin1234', 'শিক্ষার্থী: 1001 / demo1234': 'Student: 1001 / demo1234', 'লগআউট': 'Log out',
  'আপনার শিক্ষার্থী তথ্য পাওয়া যায়নি। কলেজ অফিসে যোগাযোগ করুন।': 'Your student record was not found. Contact the college office.', 'রোল:': 'Roll:', 'কোর্স:': 'Course:', 'সেশন:': 'Session:',
  'ফি': 'Fees', 'ফি কলেজ অফিসে জমা দিন।': 'Pay fees at the college office.', 'কোনো ফি নেই।': 'No fees.', 'শেষ তারিখ:': 'Due:', 'টাকা': 'Tk', 'পরিশোধিত': 'Paid', 'বকেয়া': 'Due',
  'ফলাফল': 'Results', 'এখনো কোনো ফলাফল প্রকাশ হয়নি।': 'No results published yet.', 'জিপিএ': 'GPA', 'নম্বর': 'Marks', 'গ্রেড': 'Grade', 'উপস্থিতি': 'Attendance',
  'উপস্থিতির তথ্য নেই।': 'No attendance records.', 'মাস': 'Month', 'উপস্থিত': 'Present', 'মোট ক্লাস': 'Classes', 'হার': 'Rate',
  'স্থাপিত': 'Established', 'বার দেখা হয়েছে': 'views', 'ছবি': 'Photo', 'লেখা ছোট করুন': 'Smaller text', 'লেখা বড় করুন': 'Larger text', 'ডার্ক মোড': 'Dark mode',
  'চালান': 'Play', 'ছবি বদল': 'Changing pictures', 'চলমান নোটিশ': 'Moving notices',
  'হেল্পলাইন': 'Helpline', 'কলেজ অফিস': 'College office',
  'কল করুন': 'Call us', 'সংযুক্ত ফাইল দেখুন': 'Open the attached file', 'জরুরি': 'Urgent', 'ম্যাপে দেখুন': 'View on map', 'WhatsApp-এ লিখুন': 'Message us on WhatsApp', 'এডমিন প্যানেল থেকে আসল নম্বর বসালে বাটনটি চালু হবে।': 'This button starts working once a real number is set in the admin panel.',
  'স্বাক্ষরসহ PDF নামান': 'Download signed PDF', 'PDF নামান': 'Download PDF', 'কলেজের প্যাডে দেখুন': 'View on college letterhead', 'তৈরি হচ্ছে…': 'Preparing…', 'স্মারক নং:': 'Ref. no.:', 'অধ্যক্ষ অনুমোদিত': 'Approved by the Principal',
  'প্যাডটি তৈরি করা যায়নি। পাতাটি রিফ্রেশ করে আবার চেষ্টা করুন।': 'The letterhead could not be prepared. Refresh the page and try again.',
  'সংযুক্ত ফাইল': 'Attachments', 'নোটিশ (কলেজের প্যাডে)': 'Notice (on college letterhead)', 'PDF, স্বাক্ষরসহ': 'PDF, signed', 'ছবিটি দেখুন': 'View picture', 'ফাইলটি খুলুন': 'Open the file',
  'থামান': 'Pause',
  'স্লাইড শো': 'Slide show',
  'নামান': 'Download',
  'নমুনা: আসল লিংক দিলে ভিডিওটি এখানে চলবে।': 'Sample: with a real link the video plays here.',
  'ভিডিওটি খুলুন': 'Open the video',
  'পুরোনো নোটিশ': 'Past notices',
  'চলতি নোটিশ': 'Current notices',
  'নোটিশ খুঁজুন': 'Search notices',
  'সব মাস': 'All months',
  'কোনো নোটিশ মেলেনি।': 'No matching notices.',
  'শেয়ার করুন': 'Share',
  'কপি হয়েছে': 'Copied',
  'লিংক কপি করুন': 'Copy link',
  'ছবিটি বড় করে দেখুন': 'View larger',
  'এটি একটি জরুরি নোটিশ': 'This is an urgent notice',
  'এই নোটিশের মেয়াদ শেষ হয়েছে।': 'This notice has expired.',
  'আরও সংবাদ': 'More news',
  'দিন বাকি': 'days to go',
  'আজ': 'Today',
  'আসন্ন অনুষ্ঠান': 'Upcoming events',
  'নাম বা বিভাগ দিয়ে খুঁজুন': 'Search by name or department',
  'কাউকে পাওয়া যায়নি।': 'Nobody found.',
  'অফিস': 'Office',
  'প্রশাসন': 'Administration',
  'শিক্ষাগত যোগ্যতা': 'Education',
  'যোগদান': 'Joined',
  'সবাইকে দেখুন': 'See everyone',
  'টি ছবি': 'photos',
  'অন্যান্য ছবি': 'Other photos',
  'Google Photos-এ পুরো অ্যালবাম': 'Full album on Google Photos',
  'সব অ্যালবাম': 'All albums',
  'ভিডিও গ্যালারি': 'Video Gallery',
  'ভিডিও অ্যালবাম': 'Video albums',
  'সব ভিডিও': 'All videos',
  'টি ভিডিও': 'videos',
  'এখনো কোনো ভিডিও যোগ করা হয়নি।': 'No videos yet.',
  'ফোন': 'Phone',
  'ইমেইল': 'Email',
  'আরও': 'More',
  'রুটিন': 'Routine',
  'দ্রুত মেনু': 'Quick menu',
  'দরজা খুলে কোর্সের তথ্য দেখুন': 'Open a door to see what is inside',
  'আসন': 'Seats',
  'সব ছবি': 'All photos',
  'ডিজাইনটি শুধু আপনি দেখছেন।': 'Only you can see this design.',
  'এডমিন প্যানেলে ফিরুন': 'Back to the admin panel',
  'এখানেই পড়ুন': 'Read it here',
  'পরিচিতি দেখুন': 'View profile',
  'এখন চলছে': 'On now',
  'এই দিনে ক্লাস নেই।': 'No classes on this day.',
  'শিক্ষার্থীর পরিচয়': 'About the student',
  'কোর্স ও এসএসসি': 'Course and SSC',
  'দেখে জমা দিন': 'Check and submit',
  'ঠিক করুন': 'Change',
  'আগের ধাপ': 'Back',
  'পরের ধাপ': 'Next',
  'পাতা': 'Page',
  'ওয়েবসাইটে খুঁজুন': 'Search the website',
  'কী খুঁজছেন? যেমন: রুটিন': 'Search, e.g. routine',
  'খুঁজুন': 'Search',
  'সব নোটিশে খুঁজুন': 'Search all notices',
  'টি মিলেছে': 'found',
  'নোটিশ, ফলাফল, রুটিন, ভর্তি: যা দরকার লিখে খুঁজুন।': 'Notices, results, routines, admission: type what you need.',
  'আপনি কে?': 'Who are you?',
  'ভর্তি হতে চাই': 'New applicant',
  'শিক্ষার্থী': 'Student',
  'অভিভাবক': 'Guardian',
  'অনলাইনে আবেদন': 'Apply online',
  'ঘরে বসে ফরম পূরণ করুন': 'Fill in the form from home',
  'ট্র্যাকিং কোড দিয়ে দেখুন': 'Check with your tracking code',
  'কোন কোর্সে কী পড়বেন': 'What each course offers',
  'ভর্তি নিয়ে প্রশ্ন': 'Questions about admission',
  'কলেজে যোগাযোগ করুন': 'Contact the college',
  'রোল দিয়ে লগইন করুন': 'Log in with your roll number',
  'দিন অনুযায়ী দেখুন': 'See classes by day',
  'সময়সূচী দেখুন': 'See the schedule',
  'ফাইল নামিয়ে নিন': 'Download the files',
  'ছুটি, পরীক্ষা ও সভা': 'Holidays, exams and meetings',
  'সন্তানের ফলাফল': "Your child's results",
  'শিক্ষার্থীর লগইন দিয়ে দেখুন': "Use the student's login",
  'নাম, পদবি ও বিভাগ': 'Names, posts and departments',
  'ফোন ও ঠিকানা': 'Phone and address',
} as const;

/** Words that arrive as data: categories, designations, days, subjects and fixed lists. */
const data: Record<string, string> = {
  'একাডেমিক': 'Academic', 'ক্রীড়া': 'Sports', 'সংস্কৃতি': 'Culture', 'অর্জন': 'Achievement',
  'সাধারণ': 'General', 'এইচএসসি': 'HSC', 'এইচএসসি (বিএমটি)': 'HSC (BMT)', 'ডিগ্রী (পাস)': 'Degree (Pass)',
  'উপাধ্যক্ষ': 'Vice Principal', 'সহযোগী অধ্যাপক': 'Associate Professor', 'সহকারী অধ্যাপক': 'Assistant Professor', 'প্রভাষক': 'Lecturer', 'অফিস সহকারী': 'Office Assistant',
  'বাংলা': 'Bangla', 'ইংরেজি': 'English', 'আইসিটি': 'ICT', 'গণিত': 'Mathematics', 'হিসাববিজ্ঞান': 'Accounting', 'পদার্থবিজ্ঞান': 'Physics', 'রসায়ন': 'Chemistry', 'জীববিজ্ঞান': 'Biology',
  'রাষ্ট্রবিজ্ঞান': 'Political Science', 'অর্থনীতি': 'Economics', 'ইতিহাস': 'History', 'দর্শন': 'Philosophy', 'সমাজবিজ্ঞান': 'Sociology', 'ব্যবস্থাপনা': 'Management',
  'শনিবার': 'Saturday', 'রবিবার': 'Sunday', 'সোমবার': 'Monday', 'মঙ্গলবার': 'Tuesday', 'বুধবার': 'Wednesday', 'বৃহস্পতিবার': 'Thursday', 'শুক্রবার': 'Friday',
  'অপেক্ষমাণ': 'Pending', 'অনুমোদিত': 'Approved', 'বাতিল': 'Rejected',
  'ঢাকা': 'Dhaka', 'বরিশাল': 'Barishal', 'চট্টগ্রাম': 'Chattogram', 'কুমিল্লা': 'Cumilla', 'দিনাজপুর': 'Dinajpur', 'যশোর': 'Jashore', 'ময়মনসিংহ': 'Mymensingh', 'রাজশাহী': 'Rajshahi', 'সিলেট': 'Sylhet',
  'মাদ্রাসা': 'Madrasah', 'কারিগরি': 'Technical', 'উন্মুক্ত': 'Open University',
  'আমার ফলাফল': 'My Results', 'ভর্তির তথ্য': 'Admission', 'কলেজে ভর্তির আবেদন': 'Apply to the college', 'একাদশে ভর্তির বোর্ড আবেদন': 'Class XI board application', 'জাতীয় বিশ্ববিদ্যালয়ে ভর্তি': 'National University admission',
  'সব কোর্সের ক্লাস রুটিন': 'Class routine for all courses', 'সিলেবাস ডাউনলোড': 'Download syllabus', 'পরীক্ষার সময়সূচী': 'Exam schedule', 'পরীক্ষার নোটিশ': 'Exam notices',
  'অভ্যন্তরীণ ফলাফল (লগইন)': 'Internal results (log in)', 'প্রকাশিত ফলাফল': 'Published results', 'বোর্ড পরীক্ষার ফলাফল': 'Board exam results', 'সব ফর্ম ও ফাইল': 'All forms & files',
  'বাংলাদেশ জাতীয় তথ্য বাতায়ন': 'Bangladesh National Portal', 'শিক্ষা মন্ত্রণালয়': 'Ministry of Education', 'মাধ্যমিক ও উচ্চ শিক্ষা বিভাগ': 'Secondary & Higher Education Division',
  'মাধ্যমিক ও উচ্চ শিক্ষা অধিদপ্তর': 'Directorate of Secondary & Higher Education', 'ব্যানবেইস': 'BANBEIS', 'জাতীয় বিশ্ববিদ্যালয়': 'National University', 'শিক্ষা বোর্ডসমূহ': 'Education Boards',
  'বাংলাদেশ কারিগরি শিক্ষা বোর্ড': 'Bangladesh Technical Education Board', 'বাংলাদেশ উন্মুক্ত বিশ্ববিদ্যালয়': 'Bangladesh Open University', 'শিক্ষক বাতায়ন': 'Shikkhok Batayon', 'মুক্তপাঠ': 'Muktopaath',
  'নমুনা শিক্ষার্থী': 'Sample Student', 'অর্ধ-বার্ষিক পরীক্ষা': 'Half-yearly Exam', 'ডিসেম্বর মাসের বেতন': 'December tuition fee', 'নভেম্বর মাসের বেতন': 'November tuition fee',
};

export const t = (key: keyof typeof ui): string => (active === 'en' ? ui[key] : key);
const latinDigits = (text: string) => text.replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)));
/** Translates a known word that came from data; anything else is shown as written, with English digits. */
export const tr = (text: string): string =>
  active === 'en' ? data[text] ?? (ui as Record<string, string>)[text] ?? latinDigits(text) : text;

/** A content field in the visitor's language: `titleEn` when filled in, otherwise `title`. */
export function local<K extends string>(row: { [P in K]: string }, field: K): string {
  const english = active === 'en' ? (row as Record<string, unknown>)[`${field}En`] : '';
  return typeof english === 'string' && english.trim() ? english : tr(row[field]);
}
