import { seed } from './seed';
import { trackingCode } from './ids';
import type { Store } from './store';
import type { Col, Session } from './types';

// Demo backend: everything lives in this browser's storage. Not secure, never for real data.
type Row = { id: string; [k: string]: unknown };
type Data = Record<Col, Row[]> & { logins: { id: string; password: string; uid: string; role: Session['role'] }[] };

/** Some file viewers block localStorage; keep the demo working in memory there. */
function openStorage(): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> {
  try {
    localStorage.getItem('');
    return localStorage;
  } catch {
    const memory = new Map<string, string>();
    return { getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => void memory.set(k, v), removeItem: (k) => void memory.delete(k) };
  }
}
const storage = openStorage();

const KEY = 'college-demo-v10';
const SESSION = 'college-demo-session';
const load = (): Data => ({ redirects: [], missing: [], ...(JSON.parse(storage.getItem(KEY) ?? 'null') ?? structuredClone(seed)) }) as Data;
const mutate = (fn: (d: Data) => void) => {
  const d = load();
  fn(d);
  storage.setItem(KEY, JSON.stringify(d));
};
// Not crypto.randomUUID: it is missing when the mockup is opened outside a secure context.
const uid = trackingCode;
const listeners = new Set<(s: Session | null) => void>();
const session = (): Session | null => JSON.parse(storage.getItem(SESSION) ?? 'null');
const announce = () => listeners.forEach((cb) => cb(session()));
const patch = (d: Data, col: Col, id: string, change: object) => {
  d[col] = d[col].map((r) => (r.id === id ? { ...r, ...change } : r));
};

export const demoStore: Store = {
  demo: true,
  async list(col, { where, sort, limit } = {}) {
    const rows = load()[col].filter((r) => (!where || r[where[0]] === where[1]) && (!sort || r[sort[0]] !== undefined)); // Firestore too leaves out rows without the sort field
    if (sort) rows.sort((a, b) => String(a[sort[0]]).localeCompare(String(b[sort[0]]), 'en', { numeric: true }) * (sort[1] === 'desc' ? -1 : 1));
    return rows.slice(0, limit) as never;
  },
  count: async (col, filter) => (await demoStore.list(col, filter)).length,
  async get(col, id) {
    return (load()[col].find((r) => r.id === id) ?? null) as never;
  },
  async save(col, data, id = uid()) {
    mutate((d) => {
      d[col] = [...d[col].filter((r) => r.id !== id), { ...d[col].find((r) => r.id === id), ...data, id } as Row];
    });
    return id;
  },
  async countView(col, id) {
    mutate((d) => patch(d, col, id, { views: Number(d[col].find((n) => n.id === id)?.views ?? 0) + 1 }));
  },
  async noteMissing(id, path, last) {
    const hits = Number(load().missing.find((m) => m.id === id)?.hits ?? 0) + 1;
    await demoStore.save('missing', { path, hits, last }, id);
  },
  async nextNumber(year) {
    const last = Number(load().counters.find((c) => c.id === year)?.last ?? 0) + 1;
    await demoStore.save('counters', { last }, year);
    return last;
  },
  async remove(col, id) {
    mutate((d) => {
      d[col] = d[col].filter((r) => r.id !== id);
      if (col === 'admins' || col === 'students') d.logins = d.logins.filter((l) => l.uid !== id);
    });
  },
  async saveMany(col, rows) {
    mutate((d) => {
      for (const { id = uid(), ...data } of rows) d[col] = [...d[col].filter((r) => r.id !== id), { ...d[col].find((r) => r.id === id), ...data, id } as Row];
    });
  },
  async removeMany(col, ids) {
    for (const id of ids) await demoStore.remove(col, id);
  },
  async apply(data) {
    const id = trackingCode();
    mutate((d) => {
      d.admissions.push({ ...data, id, status: 'pending', createdAt: new Date().toISOString() });
      d.admissionStatus.push({ id, status: 'pending' });
    });
    return id;
  },
  async decideAdmission(id, status) {
    mutate((d) => {
      patch(d, 'admissions', id, { status });
      patch(d, 'admissionStatus', id, { status });
    });
  },
  async addStudent(data, password) {
    if (load().logins.some((l) => l.id === data.roll)) throw new Error('auth/email-already-in-use');
    mutate((d) => {
      const id = uid();
      d.students.push({ ...data, id });
      d.logins.push({ id: data.roll, password, uid: id, role: 'student' });
    });
  },
  async addAdmin(data, password) {
    const email = data.email!.trim().toLowerCase();
    if (load().logins.some((l) => l.id === email)) throw new Error('already-admin');
    mutate((d) => {
      const id = uid();
      d.admins.push({ ...data, email, id });
      d.logins.push({ id: email, password, uid: id, role: 'admin' });
    });
  },
  async changePassword(current, next) {
    const me = session()?.uid;
    if (!load().logins.some((l) => l.uid === me && l.password === current)) throw new Error('auth/invalid-credential');
    mutate((d) => { d.logins = d.logins.map((l) => (l.uid === me ? { ...l, password: next } : l)); });
  },
  async sendReset() {},
  async login(id, password) {
    const found = load().logins.find((l) => l.id === id.trim() && l.password === password);
    if (!found || load().admins.find((a) => a.id === found.uid)?.active === false) throw new Error('bad login');
    if (found.role === 'admin') mutate((d) => patch(d, 'admins', found.uid, { lastLogin: new Date().toISOString() }));
    storage.setItem(SESSION, JSON.stringify({ uid: found.uid, role: found.role }));
    announce();
  },
  async logout() {
    storage.removeItem(SESSION);
    announce();
  },
  onSession(cb) {
    listeners.add(cb);
    cb(session());
    return () => listeners.delete(cb);
  },
};
