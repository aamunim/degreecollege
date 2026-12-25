import { after, before, beforeEach, test } from 'node:test';
import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, increment, query, setDoc, updateDoc, where, writeBatch } from 'firebase/firestore';

let env;
before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-college',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  });
});
after(() => env.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (c) => {
    const db = c.firestore();
    await setDoc(doc(db, 'admins/boss'), { name: 'x' });
    await setDoc(doc(db, 'admins/web'), { name: 'w', role: 'editor', areas: ['website'] });
    await setDoc(doc(db, 'admins/off'), { name: 'o', role: 'owner', active: false });
    await setDoc(doc(db, 'fees/f1'), { studentUid: 's1', amount: 500, paid: false });
    await setDoc(doc(db, 'results/r1'), { studentUid: 's1' });
    await setDoc(doc(db, 'students/s1'), { name: 'x' });
  });
});
const as = (uid) => env.authenticatedContext(uid).firestore();
const guest = () => env.unauthenticatedContext().firestore();

const application = {
  name: 'ক', father: 'খ', mother: 'গ', birthDate: '2008-01-01', phone: '01712345678', address: 'ঘ',
  program: 'HSC', group: '', sscRoll: '1', sscBoard: 'b', sscYear: '2026', sscGpa: '5.00', photo: '',
  status: 'pending', createdAt: '2026-01-01',
};
const apply = (data, id = 'ABCDEFGHJK') => {
  const db = guest();
  const b = writeBatch(db);
  b.set(doc(db, 'admissions', id), data);
  b.set(doc(db, 'admissionStatus', id), { status: 'pending' });
  return b.commit();
};
test('public content: anyone reads, only admin writes', async () => {
  await assertSucceeds(getDocs(collection(guest(), 'notices')));
  await assertFails(setDoc(doc(as('s1'), 'notices/n'), { title: 'x' }));
  await assertSucceeds(setDoc(doc(as('boss'), 'notices/n'), { title: 'x' }));
});
test('visitors can only add one view to a notice', async () => {
  const ref = (db) => doc(db, 'notices/n');
  await setDoc(ref(as('boss')), { title: 'x' });
  await assertSucceeds(updateDoc(ref(guest()), { views: increment(1) }));
  await assertSucceeds(updateDoc(ref(guest()), { views: increment(1) }));
  await assertFails(updateDoc(ref(guest()), { views: increment(5) }));
  await assertFails(updateDoc(ref(guest()), { views: 0 }));
  await assertFails(updateDoc(ref(guest()), { views: increment(1), title: 'y' }));
  await assertFails(updateDoc(doc(guest(), 'notices/missing'), { views: 1 }));
});
test('news views count like notices', async () => {
  await setDoc(doc(as('boss'), 'news/w'), { title: 'x' });
  await assertSucceeds(updateDoc(doc(guest(), 'news/w'), { views: increment(1) }));
  await assertFails(updateDoc(doc(guest(), 'news/w'), { featured: true }));
  await setDoc(doc(as('boss'), 'albums/a'), { title: 'x' });
  await assertFails(updateDoc(doc(guest(), 'albums/a'), { views: increment(1) }));
});
test('albums, videos and events are public to read, website admins write', async () => {
  for (const col of ['albums', 'videos', 'videoAlbums', 'events']) {
    await assertSucceeds(getDocs(collection(guest(), col)));
    await assertSucceeds(setDoc(doc(as('web'), `${col}/x`), { title: 'x' }));
    await assertFails(setDoc(doc(as('s1'), `${col}/y`), { title: 'x' }));
  }
});
test('drafts and hidden contacts stay private', async () => {
  for (const col of ['drafts', 'contacts']) {
    await assertSucceeds(setDoc(doc(as('web'), `${col}/x`), { phone: '1' }));
    await assertSucceeds(getDocs(collection(as('web'), col)));
    for (const db of [guest(), as('s1')]) {
      await assertFails(getDoc(doc(db, `${col}/x`)));
      await assertFails(getDocs(collection(db, col)));
    }
  }
});
test('photos open one by one but cannot be browsed', async () => {
  await setDoc(doc(as('web'), 'photos/p'), { image: 'x' });
  await assertSucceeds(getDoc(doc(guest(), 'photos/p')));
  await assertFails(getDocs(collection(guest(), 'photos')));
  await assertSucceeds(getDocs(collection(as('boss'), 'photos')));
});
test('only an owner approves a notice, and an assistant cannot reword an approved one', async () => {
  const ref = (uid) => doc(as(uid), 'notices/n');
  await assertFails(setDoc(ref('web'), { title: 'x', signed: ['l1'] }));
  await assertSucceeds(setDoc(ref('web'), { title: 'x', signed: [] }));
  await assertFails(updateDoc(ref('web'), { signed: ['l1'] }));
  await assertSucceeds(updateDoc(ref('boss'), { signed: ['l1'] }));
  await assertSucceeds(updateDoc(ref('web'), { pinned: true }));
  await assertSucceeds(updateDoc(doc(guest(), 'notices/n'), { views: increment(1) }));
  for (const change of [{ title: 'y' }, { body: 'y' }, { date: '2027-01-01' }, { urgent: true }, { memo: 'y' }, { signed: ['l2'] }]) await assertFails(updateDoc(ref('web'), change));
  await assertSucceeds(updateDoc(ref('web'), { title: 'y', signed: [] }));
  await assertSucceeds(deleteDoc(ref('web')));
});
test('signature is for owners, finished pages are public but fixed', async () => {
  await assertSucceeds(setDoc(doc(as('boss'), 'private/pad'), { signature: 'x' }));
  for (const db of [guest(), as('s1'), as('web'), as('off')]) await assertFails(getDoc(doc(db, 'private/pad')));
  await assertFails(setDoc(doc(as('web'), 'private/pad'), { signature: 'y' }));
  await assertFails(setDoc(doc(as('web'), 'letters/l'), { image: 'x' }));
  await assertSucceeds(setDoc(doc(as('boss'), 'letters/l'), { image: 'x' }));
  await assertSucceeds(getDoc(doc(guest(), 'letters/l')));
  await assertFails(getDocs(collection(guest(), 'letters')));
  for (const uid of ['web', 'boss']) await assertFails(updateDoc(doc(as(uid), 'letters/l'), { image: 'y' }));
  await assertSucceeds(deleteDoc(doc(as('web'), 'letters/l')));
});
test('reference numbers go up one at a time', async () => {
  const ref = (uid) => doc(as(uid), 'counters/2026');
  await assertFails(setDoc(ref('web'), { last: 5 }));
  await assertSucceeds(setDoc(ref('web'), { last: 1 }));
  await assertSucceeds(setDoc(ref('web'), { last: 2 }));
  await assertFails(setDoc(ref('web'), { last: 2 }));
  await assertFails(setDoc(ref('web'), { last: 4 }));
  await assertFails(deleteDoc(ref('web')));
  await assertSucceeds(setDoc(ref('boss'), { last: 45 }));
  await assertFails(getDoc(doc(guest(), 'counters/2026')));
  await assertFails(setDoc(ref('s1'), { last: 46 }));
});
test('nobody can make themselves admin', async () => {
  await assertFails(setDoc(doc(as('s1'), 'admins/s1'), { a: 1 }));
});
test('assistants work only in their own area', async () => {
  const db = as('web');
  await assertSucceeds(setDoc(doc(db, 'notices/n'), { title: 'x' }));
  await assertFails(setDoc(doc(db, 'settings/site'), { name: 'x' }));
  await assertFails(getDocs(collection(db, 'students')));
  await assertFails(getDocs(collection(db, 'admissions')));
  await assertFails(updateDoc(doc(db, 'fees/f1'), { paid: true }));
  await assertSucceeds(setDoc(doc(as('boss'), 'settings/site'), { name: 'x' }));
  await assertSucceeds(updateDoc(doc(as('boss'), 'fees/f1'), { paid: true }));
});
test('a suspended admin can do nothing', async () => {
  await assertFails(setDoc(doc(as('off'), 'notices/n'), { title: 'x' }));
  await assertFails(getDocs(collection(as('off'), 'admins')));
});
test('only owners manage admins, and never their own access', async () => {
  const added = { name: 'n', email: 'a@b.c', role: 'editor', areas: ['students'], active: true };
  await assertSucceeds(setDoc(doc(as('boss'), 'admins/new'), added));
  await assertFails(setDoc(doc(as('web'), 'admins/new2'), added));
  await assertSucceeds(getDocs(collection(as('boss'), 'admins')));
  await assertFails(getDocs(collection(as('web'), 'admins')));
  await assertSucceeds(updateDoc(doc(as('boss'), 'admins/web'), { active: false }));
  await assertFails(updateDoc(doc(as('boss'), 'admins/boss'), { role: 'editor' }));
  await assertFails(deleteDoc(doc(as('boss'), 'admins/boss')));
  await assertSucceeds(deleteDoc(doc(as('boss'), 'admins/new')));
});
test('an admin edits only their own profile fields', async () => {
  await assertSucceeds(updateDoc(doc(as('web'), 'admins/web'), { name: 'z', photo: '' }));
  await assertFails(updateDoc(doc(as('web'), 'admins/web'), { role: 'owner' }));
  await assertFails(updateDoc(doc(as('web'), 'admins/web'), { areas: ['students'] }));
  await assertFails(updateDoc(doc(as('web'), 'admins/boss'), { name: 'z' }));
});
test('activity is written in your own name and never changed', async () => {
  const entry = { uid: 'web', name: 'w', action: 'add', text: 't', at: '2026' };
  await assertSucceeds(setDoc(doc(as('web'), 'activity/a'), entry));
  await assertFails(setDoc(doc(as('web'), 'activity/b'), { ...entry, uid: 'boss' }));
  await assertFails(updateDoc(doc(as('boss'), 'activity/a'), { text: 'y' }));
  await assertFails(getDocs(collection(as('s1'), 'activity')));
});
test('a large batch passes the rules', async () => {
  const db = as('boss');
  const b = writeBatch(db);
  for (let i = 0; i < 400; i++) b.set(doc(db, `fees/b${i}`), { studentUid: 's1', amount: 1 });
  await assertSucceeds(b.commit());
});
test('students see only their own records and cannot change them', async () => {
  const mine = (uid) => getDocs(query(collection(as(uid), 'results'), where('studentUid', '==', 's1')));
  await assertSucceeds(mine('s1'));
  await assertFails(mine('s2'));
  await assertFails(getDoc(doc(as('s2'), 'students/s1')));
  await assertFails(updateDoc(doc(as('s1'), 'fees/f1'), { paid: true }));
});
test('admission: public apply, private contents, status by code', async () => {
  await assertSucceeds(apply(application));
  await assertFails(getDoc(doc(guest(), 'admissions/ABCDEFGHJK')));
  await assertSucceeds(getDoc(doc(guest(), 'admissionStatus/ABCDEFGHJK')));
  await assertFails(getDocs(collection(guest(), 'admissionStatus')));
  await assertSucceeds(getDocs(collection(as('boss'), 'admissions')));
});
test('admission: rejects self-approval, bad phone, extra fields, overwrite', async () => {
  await assertFails(apply({ ...application, status: 'approved' }));
  await assertFails(apply({ ...application, phone: '123' }));
  await assertFails(apply({ ...application, extra: 1 }));
  await apply(application);
  await assertFails(apply({ ...application, name: 'other' }));
});
test('the site takes no payments', async () => {
  await assertFails(setDoc(doc(as('s1'), 'payments/p'), { studentUid: 's1', amount: 500 }));
});
test('old addresses: visitors follow them, only website admins write them', async () => {
  const boss = as('boss');
  await assertSucceeds(setDoc(doc(boss, 'redirects/old'), { from: '/old', to: '/new' }));
  await assertSucceeds(getDoc(doc(guest(), 'redirects/old')));
  await assertFails(getDocs(collection(guest(), 'redirects')));
  await assertFails(setDoc(doc(guest(), 'redirects/x'), { from: '/x', to: '/y' }));
  for (const to of ['//evil.example', 'javascript:alert(1)', 'http://plain.example', 5]) await assertFails(setDoc(doc(boss, 'redirects/x'), { from: '/x', to }));
  await assertSucceeds(setDoc(doc(boss, 'redirects/x'), { from: '/x', to: '/' }));
});
test('missing addresses: visitors only add to the count', async () => {
  const ref = (db) => doc(db, 'missing/wrong'), first = { path: '/wrong', hits: 1, last: '2026-01-01' };
  await assertFails(setDoc(ref(guest()), { ...first, hits: 9 }));
  await assertFails(setDoc(ref(guest()), { ...first, who: 'x' }));
  await assertSucceeds(setDoc(ref(guest()), first));
  await assertSucceeds(updateDoc(ref(guest()), { hits: increment(1), last: '2026-01-02' }));
  await assertFails(updateDoc(ref(guest()), { hits: increment(5), last: '2026-01-02' }));
  await assertFails(updateDoc(ref(guest()), { hits: increment(1), path: '/y' }));
  await assertFails(getDoc(ref(guest())));
  await assertSucceeds(getDocs(collection(as('boss'), 'missing')));
});
