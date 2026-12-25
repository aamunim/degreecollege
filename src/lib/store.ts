import type { AdminUser, Admission, Col, Collections, Session, Student } from './types';

/** Keep `where` and `sort` in separate queries: together they would need a Firestore index. */
export type Filter = { where?: [field: string, value: string | boolean]; sort?: [field: string, direction: 'asc' | 'desc']; limit?: number };

/** Everything the UI needs from a backend. Implemented by Firebase and by the in-browser demo. */
export interface Store {
  demo: boolean;
  list<C extends Col>(col: C, filter?: Filter): Promise<Collections[C][]>;
  get<C extends Col>(col: C, id: string): Promise<Collections[C] | null>;
  /** Counting is far cheaper than listing: one read per thousand documents. */
  count(col: Col, filter?: Filter): Promise<number>;
  /** With an id, fields that are not in `data` (such as a notice's views) are kept. */
  save<C extends Col>(col: C, data: Omit<Collections[C], 'id'>, id?: string): Promise<string>;
  /** Adds one to the view count of a notice or news item. */
  countView(col: 'notices' | 'news', id: string): Promise<void>;
  /** Counts a visit to an address that does not exist. */
  noteMissing(id: string, path: string, day: string): Promise<void>;
  /** The next reference number of a year. Two admins publishing together never get the same one. */
  nextNumber(year: string): Promise<number>;
  remove(col: Col, id: string): Promise<void>;
  /** Saves many rows of one collection together; rows with an id are merged into the existing document. */
  saveMany<C extends Col>(col: C, rows: (Partial<Collections[C]> & { id?: string })[]): Promise<void>;
  removeMany(col: Col, ids: string[]): Promise<void>;
  apply(data: Omit<Admission, 'id' | 'status' | 'createdAt'>): Promise<string>;
  decideAdmission(id: string, status: Admission['status']): Promise<void>;
  addStudent(data: Omit<Student, 'id'>, password: string): Promise<void>;
  /** An email that already has a login is accepted only with that login's password. */
  addAdmin(data: Omit<AdminUser, 'id'>, password: string): Promise<void>;
  changePassword(current: string, next: string): Promise<void>;
  sendReset(email: string): Promise<void>;
  login(id: string, password: string): Promise<void>;
  logout(): Promise<void>;
  onSession(cb: (s: Session | null) => void): () => void;
}

// Helpers live in ids.ts: a backend importing them from here would deadlock on the await below.
const configured = Boolean(import.meta.env.VITE_FIREBASE_API_KEY);
export const store: Store = configured
  ? (await import('./firebase')).firebaseStore
  : (await import('./demo')).demoStore;
