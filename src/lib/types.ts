export type Status = 'pending' | 'approved' | 'rejected';
type Doc = { id: string };

export type Notice = Doc & { title: string; titleEn?: string; body: string; bodyEn?: string; category: string; date: string; pinned: boolean; views?: number };
export type Teacher = Doc & { name: string; nameEn?: string; designation: string; designationEn?: string; department: string; departmentEn?: string; kind: 'teacher' | 'staff' | 'retired'; phone: string; email: string; photo: string; order: number };
export type Course = Doc & { name: string; nameEn?: string; description: string; descriptionEn?: string; seats: number; order: number };
export type News = Doc & { title: string; titleEn?: string; body: string; bodyEn?: string; image: string; date: string };
export type Page = Doc & { title: string; titleEn?: string; body: string; bodyEn?: string; group: 'about' | 'club'; order: number };
export type FileLink = Doc & { title: string; titleEn?: string; kind: 'syllabus' | 'exam' | 'result' | 'form'; url: string; date: string };
export type Photo = Doc & { title: string; titleEn?: string; image: string; photoId: string; date: string };
export type Slide = Doc & { title: string; titleEn?: string; image: string; photoId: string; order: number };
export type FullPhoto = Doc & { image: string };
export type Routine = Doc & { program: string; day: string; time: string; subject: string; teacher: string; room: string };
export type Student = Doc & { name: string; roll: string; program: string; session: string; phone: string };
export type Result = Doc & { studentUid: string; exam: string; year: string; gpa: string; subjects: { name: string; marks: number; grade: string }[] };
export type Attendance = Doc & { studentUid: string; month: string; present: number; total: number };
export type Fee = Doc & { studentUid: string; title: string; amount: number; dueDate: string; paid: boolean };
export type Admission = Doc & {
  name: string; father: string; mother: string; birthDate: string; phone: string; address: string;
  program: string; group: string; sscRoll: string; sscBoard: string; sscYear: string; sscGpa: string;
  photo: string; status: Status; createdAt: string;
};
export type AdmissionStatus = Doc & { status: Status };
export type Settings = Doc & {
  name: string; nameEn: string; address: string; addressEn?: string; phone: string; whatsapp: string; email: string; eiin: string; established: string;
  tagline: string; taglineEn?: string; principalName: string; principalNameEn?: string; principalMessage: string; principalMessageEn?: string; principalPhoto: string;
  admissionOpen: boolean;
};

export type Collections = {
  settings: Settings; notices: Notice; teachers: Teacher; courses: Course; news: News; pages: Page; files: FileLink; gallery: Photo; slides: Slide;
  routines: Routine; students: Student; results: Result; attendance: Attendance; fees: Fee;
  photos: FullPhoto; admissions: Admission; admissionStatus: AdmissionStatus;
};
export type Col = keyof Collections;
export type Session = { uid: string; role: 'admin' | 'student' };
