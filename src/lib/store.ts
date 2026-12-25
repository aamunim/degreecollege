import type { Admission, Col, Collections, Session, Student } from './types';

/** Keep `where` and `sort` in separate queries: together they would need a Firestore index. */
export type Filter = { where?: [field: string, value: string | boolean]; sort?: [field: string, direction: 'asc' | 'desc']; limit?: number };

/** Everything the UI needs from a backend. Implemented by Firebase and by the in-browser demo. */
export interface Store {
  demo: boolean;
  list<C extends Col>(col: C, filter?: Filter): Promise<Collections[C][]>;
  get<C extends Col>(col: C, id: string): Promise<Collections[C] | null>;
  /** With an id, fields that are not in `data` (such as a notice's views) are kept. */
  save<C extends Col>(col: C, data: Omit<Collections[C], 'id'>, id?: string): Promise<string>;
  /** Adds one to a notice's view count. */
  countView(noticeId: string): Promise<void>;
  remove(col: Col, id: string): Promise<void>;
  apply(data: Omit<Admission, 'id' | 'status' | 'createdAt'>): Promise<string>;
  decideAdmission(id: string, status: Admission['status']): Promise<void>;
  addStudent(data: Omit<Student, 'id'>, password: string): Promise<void>;
  login(id: string, password: string): Promise<void>;
  logout(): Promise<void>;
  onSession(cb: (s: Session | null) => void): () => void;
}

// Helpers live in ids.ts: a backend importing them from here would deadlock on the await below.
const configured = Boolean(import.meta.env.VITE_FIREBASE_API_KEY);
export const store: Store = configured
  ? (await import('./firebase')).firebaseStore
  : (await import('./demo')).demoStore;
