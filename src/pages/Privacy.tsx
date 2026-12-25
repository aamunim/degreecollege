import { activeLang, t } from '../lib/i18n';
import { ContactLines } from '../Layout';
import { PageFrame } from '../ui';

// Says what the site really does. Whoever adds a form or an outside service must update this too.
const TEXT: Record<'bn' | 'en', [string, string[]][]> = {
  bn: [
    ['ভর্তির আবেদনে যা নেওয়া হয়', [
      'শিক্ষার্থীর নাম, পিতা ও মাতার নাম, জন্ম তারিখ, মোবাইল নম্বর, ঠিকানা, পছন্দের কোর্স ও বিভাগ, এসএসসি-র বোর্ড, রোল, সাল ও জিপিএ। ছবি দেওয়া ঐচ্ছিক।',
      'এগুলো শুধু ভর্তির কাজে লাগে। কলেজের দায়িত্বপ্রাপ্ত ব্যক্তিরাই এডমিন প্যানেল থেকে দেখতে পারেন।',
      'ট্র্যাকিং কোড দিয়ে কেবল আবেদনের অবস্থা দেখা যায়, ব্যক্তিগত তথ্য নয়।']],
    ['শিক্ষার্থীর তথ্য', ['শিক্ষার্থীর নাম, রোল, কোর্স, সেশন, মোবাইল নম্বর, ফলাফল, উপস্থিতি ও বেতনের হিসাব রাখা হতে পারে। শিক্ষার্থী লগইন করে শুধু নিজেরটা দেখতে পারে, আর দেখতে পারেন কলেজের দায়িত্বপ্রাপ্ত ব্যক্তিরা।']],
    ['সবাই যা দেখতে পায়', ['নোটিশ, সংবাদ, ছবি এবং শিক্ষক ও কর্মচারীদের পরিচিতি সবার জন্য প্রকাশিত। নোটিশ, সংবাদ, ছবি ও ভিডিও কলেজের ফেসবুক পেজেও দেওয়া হতে পারে। শিক্ষার্থী বা আবেদনকারীর ব্যক্তিগত তথ্য সেখানে পাঠানো হয় না।']],
    ['ওয়েবসাইট দেখার সময়', [
      'এই ওয়েবসাইটে কোনো বিজ্ঞাপন নেই এবং আপনাকে অনুসরণ করার কোনো ব্যবস্থা নেই।',
      'নোটিশ ও সংবাদ কতবার দেখা হয়েছে শুধু সেই সংখ্যা গোনা হয়, কে দেখেছেন তা রাখা হয় না। ভুল ঠিকানায় কেউ এলে শুধু ঠিকানাটি ও সংখ্যা রাখা হয়।',
      'ভাষা, ডার্ক মোড ও লেখার মাপের পছন্দ এবং লগইন আপনার নিজের ব্রাউজারে জমা থাকে।']],
    ['তথ্য কোথায় থাকে', [
      'ওয়েবসাইটটি Vercel-এ চলে এবং তথ্য Google Firebase-এ থাকে। তাদের সার্ভার বাংলাদেশের বাইরে হতে পারে। সংযোগের জন্য তারা আইপি ঠিকানার মতো কারিগরি তথ্য পায়।',
      'কিছু পাতায় YouTube বা Google Drive-এর অংশ থাকে। WhatsApp, Facebook বা অন্য লিংকে গেলে সেখানকার নিজস্ব নীতি চলে।']],
    ['তথ্য দেখা, ঠিক করা বা মোছা', ['নিজের তথ্য জানতে, ভুল ঠিক করাতে বা মুছে ফেলার অনুরোধ করতে কলেজে যোগাযোগ করুন। শিক্ষার্থীর বয়স ১৮-এর কম হলে অভিভাবকও অনুরোধ করতে পারেন।']],
  ],
  en: [
    ['What the admission form collects', [
      "The student's name, parents' names, date of birth, mobile number, address, chosen course and group, and SSC board, roll, year and GPA. A photo is optional.",
      'It is used only for admission. Only authorised college staff can see it, in the admin panel.',
      'The tracking code shows only the status of an application, never personal details.']],
    ['Student records', ["A student's name, roll, course, session, mobile number, results, attendance and fee records may be kept. Students see only their own after logging in; authorised college staff can see them too."]],
    ['What everyone can see', ["Notices, news, photos and the profiles of teachers and staff are public. Notices, news, photos and videos may also be posted on the college's Facebook page. Personal details of students or applicants are never sent there."]],
    ['When you visit', [
      'This website has no advertising and does not track you.',
      'We count how many times a notice or news item was viewed, not who viewed it. When someone opens a wrong address, only that address and a count are kept.',
      'Your language, dark mode and text size choices, and your login, are kept in your own browser.']],
    ['Where information is kept', [
      'The website runs on Vercel and its data is stored in Google Firebase. Their servers may be outside Bangladesh. To connect you, they receive technical details such as your IP address.',
      'Some pages include parts from YouTube or Google Drive. WhatsApp, Facebook and other links follow their own policies.']],
    ['Seeing, correcting or deleting your information', ['Contact the college to ask about your information, correct it, or request its deletion. A guardian may ask on behalf of a student under 18.']],
  ],
};
export const Privacy = () => (
  <PageFrame title={t('গোপনীয়তা নীতি')}><article className="prose rich">
    {TEXT[activeLang()].map(([head, lines]) => <section key={head}><h2>{head}</h2>{lines.length > 1 ? <ul>{lines.map((l) => <li key={l}>{l}</li>)}</ul> : <p>{lines[0]}</p>}</section>)}
    <h2>{t('যোগাযোগ')}</h2><ContactLines />
  </article></PageFrame>
);
