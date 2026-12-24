# হাজী কেরামত আলী ডিগ্রী কলেজ

কলেজের ওয়েবসাইট, এডমিন প্যানেল ও শিক্ষার্থী লগইন। React + Vite + Firebase (Auth, Firestore, Hosting)।

## চালানো

```
npm install
npm run dev
```

`.env.local` না থাকলে সাইট **ডেমো মোডে** চলে: নমুনা তথ্য, সব পরিবর্তন শুধু ওই ব্রাউজারে।
ডেমো লগইন: এডমিন `admin` / `admin1234`, শিক্ষার্থী `1001` / `demo1234`।

## Firebase যুক্ত করা

1. https://console.firebase.google.com এ একটি project খুলুন।
2. **Authentication > Sign-in method** থেকে Email/Password চালু করুন।
3. **Firestore Database** তৈরি করুন (production mode)।
4. **Project settings > Your apps** থেকে একটি Web app যোগ করুন। `.env.example` কপি করে `.env.local` বানিয়ে মানগুলো বসান।
5. এডমিন বানান: Authentication > Users > Add user (আসল ইমেইল দিন), তারপর Firestore-এ `admins` collection-এ একটি document যোগ করুন, যার ID ওই user-এর UID।
6. প্রকাশ করুন: `npx firebase login`, `npx firebase use <project-id>`, `npm run deploy`।
7. ওয়েবসাইটে এডমিন ইমেইল দিয়ে লগইন করে "প্রাথমিক কাঠামো বসান" চাপুন।

## জানা দরকার

- **ফি:** শিক্ষার্থী কলেজের বিকাশ/নগদ নম্বরে টাকা পাঠিয়ে TrxID জমা দেয়, এডমিন মিলিয়ে অনুমোদন করেন। স্বয়ংক্রিয় gateway নেই।
- **ছবি** ছোট করে Firestore-এ রাখা হয়, তাই Firebase Storage লাগে না। PDF গুগল ড্রাইভে রেখে লিংক দিন।
- **শিক্ষার্থী মুছলে** শুধু তথ্য মোছে। লগইন একাউন্ট Firebase console-এর Authentication থেকে আলাদা মুছতে হয় (ইমেইল `<রোল>@student.hkadc.invalid`)। একই রোল আবার যোগ করতে হলে আগে ওটা মুছুন।
- **ভুলে যাওয়া পাসওয়ার্ড** রিসেট করার ব্যবস্থা এখনো নেই।

## পরীক্ষা

`npm run test:rules` Firestore-এর নিরাপত্তা rules পরীক্ষা করে (Java 21 লাগে)।
