import type { Admission, Col, Collections, Fee, Payment, Session, Student } from './types';

/** Everything the UI needs from a backend. Implemented by Firebase and by the in-browser demo. */
export interface Store {
  demo: boolean;
  list<C extends Col>(col: C, studentUid?: string): Promise<Collections[C][]>;
  get<C extends Col>(col: C, id: string): Promise<Collections[C] | null>;
  save<C extends Col>(col: C, data: Omit<Collections[C], 'id'>, id?: string): Promise<string>;
  remove(col: Col, id: string): Promise<void>;
  apply(data: Omit<Admission, 'id' | 'status' | 'createdAt'>): Promise<string>;
  decideAdmission(id: string, status: Admission['status']): Promise<void>;
  decidePayment(payment: Payment, status: Payment['status']): Promise<void>;
  addStudent(data: Omit<Student, 'id'>, password: string): Promise<void>;
  pay(fee: Fee, data: Pick<Payment, 'method' | 'trxId' | 'sender'>): Promise<void>;
  login(id: string, password: string): Promise<void>;
  logout(): Promise<void>;
  onSession(cb: (s: Session | null) => void): () => void;
}

// Helpers live in ids.ts: a backend importing them from here would deadlock on the await below.
const configured = Boolean(import.meta.env.VITE_FIREBASE_API_KEY);
export const store: Store = configured
  ? (await import('./firebase')).firebaseStore
  : (await import('./demo')).demoStore;
