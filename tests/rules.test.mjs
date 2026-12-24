import { after, before, beforeEach, test } from 'node:test';
import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, doc, getDoc, getDocs, increment, query, setDoc, updateDoc, where, writeBatch } from 'firebase/firestore';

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
test('nobody can make themselves admin', async () => {
  await assertFails(setDoc(doc(as('s1'), 'admins/s1'), { a: 1 }));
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
