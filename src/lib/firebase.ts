import { deleteApp, initializeApp } from 'firebase/app';
import {
  browserLocalPersistence, createUserWithEmailAndPassword, indexedDBLocalPersistence, inMemoryPersistence,
  initializeAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut,
} from 'firebase/auth';
import {
  addDoc, collection, deleteDoc, doc, getDoc, getDocs, getFirestore, query, setDoc, where, writeBatch,
} from 'firebase/firestore/lite';
import { loginEmail, trackingCode } from './ids';
import type { Store } from './store';

const env = import.meta.env;
const config = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  appId: env.VITE_FIREBASE_APP_ID,
};
const app = initializeApp(config);
const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] });
const db = getFirestore(app);

export const firebaseStore: Store = {
  demo: false,
  async list(col, studentUid) {
    const ref = collection(db, col);
    const snap = await getDocs(studentUid ? query(ref, where('studentUid', '==', studentUid)) : ref);
    return snap.docs.map((d) => ({ ...d.data(), id: d.id }) as never);
  },
  async get(col, id) {
    const d = await getDoc(doc(db, col, id));
    return d.exists() ? ({ ...d.data(), id: d.id } as never) : null;
  },
  async save(col, data, id) {
    if (id) {
      await setDoc(doc(db, col, id), data);
      return id;
    }
    return (await addDoc(collection(db, col), data)).id;
  },
  remove: (col, id) => deleteDoc(doc(db, col, id)),
  async apply(data) {
    const id = trackingCode();
    const batch = writeBatch(db);
    batch.set(doc(db, 'admissions', id), { ...data, status: 'pending', createdAt: new Date().toISOString() });
    batch.set(doc(db, 'admissionStatus', id), { status: 'pending' });
    await batch.commit();
    return id;
  },
  async decideAdmission(id, status) {
    const batch = writeBatch(db);
    batch.update(doc(db, 'admissions', id), { status });
    batch.set(doc(db, 'admissionStatus', id), { status });
    await batch.commit();
  },
  async decidePayment(p, status) {
    const batch = writeBatch(db);
    batch.update(doc(db, 'payments', p.id), { status });
    if (status === 'approved') batch.update(doc(db, 'fees', p.feeId), { paid: true });
    await batch.commit();
  },
  async addStudent(data, password) {
    // A second app instance keeps the admin signed in while the student account is created.
    const temp = initializeApp(config, `new-student-${Date.now()}`);
    try {
      const tempAuth = initializeAuth(temp, { persistence: inMemoryPersistence });
      const { user } = await createUserWithEmailAndPassword(tempAuth, loginEmail(data.roll), password);
      await setDoc(doc(db, 'students', user.uid), data);
    } finally {
      await deleteApp(temp);
    }
  },
  async pay(fee, data) {
    await addDoc(collection(db, 'payments'), {
      ...data, feeId: fee.id, studentUid: fee.studentUid, amount: fee.amount,
      status: 'pending', createdAt: new Date().toISOString(),
    });
  },
  async login(id, password) {
    await signInWithEmailAndPassword(auth, loginEmail(id), password);
  },
  logout: () => signOut(auth),
  onSession: (cb) =>
    onAuthStateChanged(auth, async (user) => {
      if (!user) return cb(null);
      try {
        const admin = await getDoc(doc(db, 'admins', user.uid));
        cb({ uid: user.uid, role: admin.exists() ? 'admin' : 'student' });
      } catch {
        cb(null);
      }
    }),
};
