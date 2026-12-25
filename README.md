# হাজী কেরামত আলী ডিগ্রী কলেজ

কলেজের ওয়েবসাইট, এডমিন প্যানেল ও শিক্ষার্থী লগইন। React + Vite + Firebase (Auth, Firestore, Hosting)।

## চালানো

```
npm install
npm run dev
```

`.env.local` না থাকলে সাইট **ডেমো মোডে** চলে: নমুনা তথ্য, সব পরিবর্তন শুধু ওই ব্রাউজারে।
ডেমো লগইন: এডমিন `admin` / `admin1234`, শিক্ষার্থী `1001` / `demo1234`।

## সাইট চালু করা (কোনো কমান্ড লাগে না)

**ধাপ ১: Firebase project**
1. https://console.firebase.google.com খুলে **Create a project** চাপুন, নাম দিন, Google Analytics বন্ধ রাখুন।
2. Project খুললে Web চিহ্ন **</>** চাপুন, একটি নাম দিয়ে **Register app** চাপুন।
3. `firebaseConfig` লেখা অংশের `apiKey`, `authDomain`, `projectId`, `appId` মানগুলো `.env.example`-এর মতো করে `.env.production` ফাইলে বসান। এগুলো গোপন কিছু নয়, commit করা যায়।

**ধাপ ২: ডেটাবেস**
1. **Firestore Database > Create database**, production mode। Location পরে বদলানো যায় না, তাই কাছের `asia-south1` (Mumbai) নিন।
2. **Rules** ট্যাবে সব মুছে এই repo-র `firestore.rules`-এর লেখা বসিয়ে **Publish** চাপুন।

**ধাপ ৩: এডমিন**
1. **Authentication > Get started > Email/Password** চালু করুন।
2. **Users > Add user**: আপনার ইমেইল ও শক্ত পাসওয়ার্ড দিন। তালিকা থেকে **User UID** কপি করুন।
3. **Firestore Database > Data > Start collection**: Collection ID `admins`, Document ID-তে UID, একটি field `name`-এ আপনার নাম, **Save**।

**ধাপ ৪: প্রকাশ**
1. https://vercel.com এ GitHub দিয়ে লগইন করে **Add New > Project** থেকে এই repo **Import** করে **Deploy** চাপুন। পরে `main` branch বদলালে সাইট নিজেই হালনাগাদ হবে।
2. সাইটে এডমিন ইমেইল দিয়ে লগইন করে "নমুনা তথ্য বসান" চাপুন।

(Firebase Hosting ব্যবহার করতে চাইলে: `npx firebase login`, `npx firebase use <project-id>`, `npm run deploy`।)

## ইউজার ও অনুমতি

- ধাপ ৩-এ হাতে বানানো একাউন্টটি **প্রধান এডমিন**। বাকিদের এডমিন প্যানেলের **ইউজার** থেকে যোগ করুন।
- **সহকারী এডমিন** শুধু বেছে দেওয়া অংশে (ওয়েবসাইট, ভর্তি, শিক্ষার্থী) কাজ করতে পারেন। এটি `firestore.rules` দিয়ে নিশ্চিত করা, তাই `firestore.rules` বদলালে Firebase console-এর **Rules** ট্যাবে আবার বসিয়ে **Publish** করতে হবে।
- ইউজার মুছলে প্যানেলে ঢোকা বন্ধ হয়, তবে তাঁর লগইন একাউন্ট Authentication-এ থেকে যায়।
- এডমিনদের পাসওয়ার্ড রিসেট ইমেইল **ইউজার** পাতা থেকে পাঠানো যায়।

## জানা দরকার

- **ফি:** সাইটে কোনো লেনদেন হয় না। শিক্ষার্থী শুধু বকেয়া/পরিশোধিত দেখে; টাকা অফিসে জমা হলে এডমিন "পরিশোধিত" চিহ্ন দেন।
- **হোম স্লাইডার:** এডমিন প্যানেলের "হোম স্লাইডার" থেকে একসঙ্গে যত খুশি ছবি দেওয়া যায়।
- **ছবি** ছোট করে Firestore-এ রাখা হয়, তাই Firebase Storage লাগে না। PDF গুগল ড্রাইভে রেখে লিংক দিন।
- **শিক্ষার্থী মুছলে** শুধু তথ্য মোছে। লগইন একাউন্ট Firebase console-এর Authentication থেকে আলাদা মুছতে হয় (ইমেইল `<রোল>@student.hkadc.invalid`)। একই রোল আবার যোগ করতে হলে আগে ওটা মুছুন।
- **শিক্ষার্থীর ভুলে যাওয়া পাসওয়ার্ড** রিসেট করার ব্যবস্থা এখনো নেই।

## পরীক্ষা

`npm run test:rules` Firestore-এর নিরাপত্তা rules পরীক্ষা করে (Java 21 লাগে)।
