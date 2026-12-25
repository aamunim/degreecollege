import { deleteApp, initializeApp } from 'firebase/app';
import {
  browserLocalPersistence, createUserWithEmailAndPassword, EmailAuthProvider, indexedDBLocalPersistence, inMemoryPersistence,
  initializeAuth, onAuthStateChanged, reauthenticateWithCredential, sendPasswordResetEmail, signInWithEmailAndPassword, signOut, updatePassword, type Auth,
} from 'firebase/auth';
import {
  addDoc, collection, deleteDoc, doc, getCount, getDoc, getDocs, getFirestore, increment, limit, orderBy, query, runTransaction, setDoc, updateDoc, where, writeBatch,
} from 'firebase/firestore/lite';
import { loginEmail, trackingCode } from './ids';
import type { Filter, Store } from './store';
import type { Col } from './types';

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
auth.languageCode = 'bn';

const build = (col: Col, filter: Filter = {}) => query(
  collection(db, col),
  ...(filter.where ? [where(filter.where[0], '==', filter.where[1])] : []),
  ...(filter.sort ? [orderBy(...filter.sort)] : []),
  ...(filter.limit ? [limit(filter.limit)] : []),
);
/** A second app instance keeps the admin signed in while another account is created. */
async function withTempAuth(work: (auth: Auth) => Promise<void>) {
  const temp = initializeApp(config, `new-account-${Date.now()}`);
  try {
    await work(initializeAuth(temp, { persistence: inMemoryPersistence }));
  } finally {
    await deleteApp(temp);
  }
}
/** Firestore takes at most 500 writes at a time. */
async function inBatches<T>(items: T[], write: (batch: ReturnType<typeof writeBatch>, item: T) => void) {
  for (let i = 0; i < items.length; i += 400) {
    const batch = writeBatch(db);
    items.slice(i, i + 400).forEach((item) => write(batch, item));
    await batch.commit();
  }
}

export const firebaseStore: Store = {
  demo: false,
  async list(col, filter) {
    const snap = await getDocs(build(col, filter));
    return snap.docs.map((d) => ({ ...d.data(), id: d.id }) as never);
  },
  count: async (col, filter) => (await getCount(build(col, filter))).data().count,
  async get(col, id) {
    const d = await getDoc(doc(db, col, id));
    return d.exists() ? ({ ...d.data(), id: d.id } as never) : null;
  },
  async save(col, data, id) {
    if (id) {
      await setDoc(doc(db, col, id), data, { merge: true });
      return id;
    }
    return (await addDoc(collection(db, col), data)).id;
  },
  countView: (col, id) => updateDoc(doc(db, col, id), { views: increment(1) }),
  async noteMissing(id, path, day) {
    const ref = doc(db, 'missing', id);
    // Visitors may not read the list, so the first visit shows itself by the count having nothing to add to.
    try { await updateDoc(ref, { hits: increment(1), last: day }); } catch { await setDoc(ref, { path, hits: 1, last: day }); }
  },
  nextNumber: (year) => runTransaction(db, async (tx) => {
    const ref = doc(db, 'counters', year);
    const last = ((await tx.get(ref)).data()?.last ?? 0) + 1;
    tx.set(ref, { last });
    return last;
  }),
  remove: (col, id) => deleteDoc(doc(db, col, id)),
  saveMany: (col, rows) => inBatches(rows, (batch, { id, ...data }) => batch.set(id ? doc(db, col, id) : doc(collection(db, col)), data, { merge: true })),
  removeMany: (col, ids) => inBatches(ids, (batch, id) => batch.delete(doc(db, col, id))),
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
  async addStudent(data, password) {
    await withTempAuth(async (temp) => {
      const { user } = await createUserWithEmailAndPassword(temp, loginEmail(data.roll), password);
      await setDoc(doc(db, 'students', user.uid), data);
    });
  },
  async addAdmin(data, password) {
    const email = data.email!.trim().toLowerCase();
    await withTempAuth(async (temp) => {
      const { user } = await createUserWithEmailAndPassword(temp, email, password).catch((err) => {
        if (err.code !== 'auth/email-already-in-use') throw err;
        // Someone removed earlier still has a login; its password proves it is the right person.
        return signInWithEmailAndPassword(temp, email, password).catch(() => { throw err; });
      });
      const ref = doc(db, 'admins', user.uid);
      if ((await getDoc(ref)).exists()) throw new Error('already-admin');
      await setDoc(ref, { ...data, email });
    });
  },
  async changePassword(current, next) {
    const user = auth.currentUser!;
    await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email!, current));
    await updatePassword(user, next);
  },
  sendReset: (email) => sendPasswordResetEmail(auth, email),
  async login(id, password) {
    const { user } = await signInWithEmailAndPassword(auth, loginEmail(id), password);
    // Only admins sign in with an email. Losing this timestamp must not block a login.
    if (id.includes('@')) await updateDoc(doc(db, 'admins', user.uid), { lastLogin: new Date().toISOString(), email: user.email }).catch(() => {});
  },
  logout: () => signOut(auth),
  onSession: (cb) =>
    onAuthStateChanged(auth, async (user) => {
      if (!user) return cb(null);
      try {
        const admin = await getDoc(doc(db, 'admins', user.uid));
        cb({ uid: user.uid, role: admin.exists() && admin.data().active !== false ? 'admin' : 'student' });
      } catch {
        cb(null);
      }
    }),
};
