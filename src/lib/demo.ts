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

const KEY = 'college-demo-v4';
const SESSION = 'college-demo-session';
const load = (): Data => JSON.parse(storage.getItem(KEY) ?? 'null') ?? structuredClone(seed) as unknown as Data;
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
    const rows = load()[col].filter((r) => !where || r[where[0]] === where[1]);
    if (sort) rows.sort((a, b) => String(a[sort[0]]).localeCompare(String(b[sort[0]]), 'en', { numeric: true }) * (sort[1] === 'desc' ? -1 : 1));
    return rows.slice(0, limit) as never;
  },
  async get(col, id) {
    return (load()[col].find((r) => r.id === id) ?? null) as never;
  },
  async save(col, data, id = uid()) {
    mutate((d) => {
      d[col] = [...d[col].filter((r) => r.id !== id), { ...d[col].find((r) => r.id === id), ...data, id } as Row];
    });
    return id;
  },
  async countView(id) {
    mutate((d) => patch(d, 'notices', id, { views: Number(d.notices.find((n) => n.id === id)?.views ?? 0) + 1 }));
  },
  async remove(col, id) {
    mutate((d) => {
      d[col] = d[col].filter((r) => r.id !== id);
    });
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
  async login(id, password) {
    const found = load().logins.find((l) => l.id === id.trim() && l.password === password);
    if (!found) throw new Error('bad login');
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
