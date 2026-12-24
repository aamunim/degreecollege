import { seed } from './seed';
import { trackingCode } from './ids';
import type { Store } from './store';
import type { Col, Session } from './types';

// Demo backend: everything lives in this browser's localStorage. Not secure, never for real data.
type Row = { id: string; [k: string]: unknown };
type Data = Record<Col, Row[]> & { logins: { id: string; password: string; uid: string; role: Session['role'] }[] };

const KEY = 'college-demo-v1';
const SESSION = 'college-demo-session';
const load = (): Data => JSON.parse(localStorage.getItem(KEY) ?? 'null') ?? structuredClone(seed) as unknown as Data;
const mutate = (fn: (d: Data) => void) => {
  const d = load();
  fn(d);
  localStorage.setItem(KEY, JSON.stringify(d));
};
const uid = () => crypto.randomUUID();
const listeners = new Set<(s: Session | null) => void>();
const session = (): Session | null => JSON.parse(localStorage.getItem(SESSION) ?? 'null');
const announce = () => listeners.forEach((cb) => cb(session()));
const patch = (d: Data, col: Col, id: string, change: object) => {
  d[col] = d[col].map((r) => (r.id === id ? { ...r, ...change } : r));
};

export const demoStore: Store = {
  demo: true,
  async list(col, studentUid) {
    return load()[col].filter((r) => !studentUid || r.studentUid === studentUid) as never;
  },
  async get(col, id) {
    return (load()[col].find((r) => r.id === id) ?? null) as never;
  },
  async save(col, data, id = uid()) {
    mutate((d) => {
      d[col] = [...d[col].filter((r) => r.id !== id), { ...data, id } as Row];
    });
    return id;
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
  async decidePayment(p, status) {
    mutate((d) => {
      patch(d, 'payments', p.id, { status });
      if (status === 'approved') patch(d, 'fees', p.feeId, { paid: true });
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
  async pay(fee, data) {
    mutate((d) => {
      d.payments.push({
        ...data, id: uid(), feeId: fee.id, studentUid: fee.studentUid, amount: fee.amount,
        status: 'pending', createdAt: new Date().toISOString(),
      });
    });
  },
  async login(id, password) {
    const found = load().logins.find((l) => l.id === id.trim() && l.password === password);
    if (!found) throw new Error('bad login');
    localStorage.setItem(SESSION, JSON.stringify({ uid: found.uid, role: found.role }));
    announce();
  },
  async logout() {
    localStorage.removeItem(SESSION);
    announce();
  },
  onSession(cb) {
    listeners.add(cb);
    cb(session());
    return () => listeners.delete(cb);
  },
};
