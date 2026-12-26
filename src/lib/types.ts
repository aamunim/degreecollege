export type Status = 'pending' | 'approved' | 'rejected';
type Doc = { id: string };
/** What search engines and share previews are told instead of the usual. Empty parts fall back to the item itself. */
export type ItemSeo = { title?: string; text?: string; /** The word people are expected to search for. */ word?: string; hide?: boolean; canonical?: string };
/** Can be opened at a readable address as well as by its id. */
type Findable = { slug?: string; seo?: ItemSeo };

/** Either a link, or a file kept with the site: then `ids` are its pieces in `photos` and `url` is empty. */
export type Attachment = { name: string; url: string; ids?: string[]; kind?: 'pdf' | 'image'; size?: number };

export type Notice = Doc & Findable & { title: string; titleEn?: string; body: string; bodyEn?: string; category: string; date: string; pinned: boolean; views?: number; url?: string;
  /** Last day it is current; afterwards it moves to the archive. A future `date` keeps it off the site until then. */
  until?: string; urgent?: boolean; poster?: string; photoId?: string; files?: Attachment[];
  /** Offered on the college letterhead unless switched off. */
  pad?: boolean;
  /** Reference number, given once when it is published. */
  memo?: string;
  /** Pages in `letters`, drawn with the signature when an owner approved it. Emptied when the wording changes. */
  signed?: string[] };
export type Teacher = Doc & { name: string; nameEn?: string; designation: string; designationEn?: string; department: string; departmentEn?: string; kind: 'teacher' | 'staff' | 'retired'; photo: string; order: number;
  /** Empty here when hidden: this collection is public, so the real ones are then only in `contacts`. */
  phone: string; email: string; showContact?: boolean;
  education?: string; educationEn?: string; joined?: string; bio?: string; bioEn?: string };
export type Contact = Doc & { phone: string; email: string };
export type Course = Doc & { name: string; nameEn?: string; description: string; descriptionEn?: string; seats: number; order: number };
export type News = Doc & Findable & { title: string; titleEn?: string; body: string; bodyEn?: string; image: string; date: string;
  category?: string; author?: string; featured?: boolean; views?: number; video?: string;
  /** More pictures, kept in `photos` so lists stay light. */
  photoIds?: string[] };
export type CollegeEvent = Doc & { title: string; titleEn?: string; date: string; place: string; placeEn?: string };
/** A notice or news item that is not public yet, with the collection it belongs to. */
export type Draft = Doc & { col: 'notices' | 'news'; [field: string]: unknown };
export type Page = Doc & Findable & { title: string; titleEn?: string; body: string; bodyEn?: string; group: 'about' | 'club'; order: number };
export type FileLink = Doc & { title: string; titleEn?: string; kind: 'syllabus' | 'exam' | 'result' | 'form'; url: string; date: string };
/** Only photos from before albums existed have a `date`; sorting by it finds exactly those. */
export type Photo = Doc & { title: string; titleEn?: string; image: string; photoId: string; date?: string; albumId?: string; order?: number };
export type Album = Doc & { title: string; titleEn?: string; date: string; cover: string; count: number; link?: string };
export type VideoAlbum = Doc & { title: string; titleEn?: string; date: string };
export type Video = Doc & { title: string; titleEn?: string; url: string; albumId: string; date: string; image?: string; featured?: boolean; tall?: boolean };
export type Slide = Doc & { title: string; titleEn?: string; image: string; photoId: string; order: number;
  text?: string; textEn?: string; button?: string; buttonEn?: string; link?: string; on?: boolean; from?: string; until?: string;
  focus?: 'top' | 'center' | 'bottom'; mobile?: string; mobileId?: string };
export type FullPhoto = Doc & { image: string };
/** One finished page of an approved notice. Never redrawn, so a later principal's name cannot appear on it. */
export type LetterPage = Doc & { image: string };
/** An address that moved. The id is the old one, as `addressKey` writes it. */
export type Redirect = Doc & { from: string; to: string; /** Made by itself when an address was changed. */ auto?: boolean };
/** An address visitors asked for that does not exist. */
export type MissingPage = Doc & { path: string; hits: number; last: string };
/** The last reference number given in a year; the document id is the year. */
export type Counter = Doc & { last: number };
/** Readable by owners only: a public signature could be put on forged papers. */
export type Private = Doc & { signature?: string; seal?: string };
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
export type Design = 'classic' | 'arch' | 'river';
export type PadStyle = 'formal' | 'arch' | 'own';
export type Settings = Doc & {
  name: string; nameEn: string; address: string; addressEn?: string; phone: string; whatsapp: string; email: string; eiin: string; established: string;
  tagline: string; taglineEn?: string; principalName: string; principalNameEn?: string; principalMessage: string; principalMessageEn?: string; principalPhoto: string;
  admissionOpen: boolean;
  logo?: string; facebook?: string; youtube?: string; map?: string;
  /** Urgent announcement across the top of every public page. */
  alertOn?: boolean; alertText?: string; alertTextEn?: string;
  /** Look of the public site; the original one when never chosen. */
  design?: Design;
  /** What opens the home page in the river design: its drawing unless the college prefers its own slides. */
  riverHero?: 'drawn' | 'slides';
  padStyle?: PadStyle;
  /** The college's own paper in `photos`, and how much of its top and bottom (in %) is already printed. */
  padPaper?: string; padTop?: number; padBottom?: number;
  memoPrefix?: string;
  slideSeconds?: string; slideEffect?: 'fade' | 'slide' | 'zoom';
  /** Lets admins pick from Google Photos. Public by design, not a secret. */
  googleClientId?: string;
  /** How the home page is arranged; the original arrangement when never changed. */
  home?: HomeLayout;
  /** People visitors can call or write to. Public. The general numbers serve until this is first saved. */
  helplines?: HelpContact[];
};
export type HelpContact = { id: string; name: string; nameEn?: string; role?: string; roleEn?: string; phone?: string; whatsapp?: string; on?: boolean };
/** One shortcut under the slider. `to` is a page of the site, a web address or `tel:`. */
export type HomeButton = { id: string; name: string; nameEn?: string; icon: string; to: string; on?: boolean; gold?: boolean; from?: string; till?: string };
/** A part of the home page: one of the site's own (see lib/home.ts), or with `own` one the college wrote. Empty headings and counts mean the usual ones. */
export type HomePart = { id: string; on?: boolean; title?: string; titleEn?: string; count?: number;
  own?: 'photo' | 'text' | 'blue'; text?: string; textEn?: string; image?: string; photoId?: string; button?: string; buttonEn?: string; link?: string };
export type HomeLayout = { ticker: boolean; buttons: HomeButton[]; parts: HomePart[] };

/** Kept beside the college's details, as `settings/seo`. Read by the functions in api/. */
export type SeoLook = { sep?: string; short?: string; bare?: boolean; homeTitle?: string; homeText?: string; sections?: Record<string, { title: string; text: string }>;
  /** Kinds of pages search engines are asked to leave out. */
  hide?: string[]; closed?: boolean; noAi?: boolean; google?: string; bing?: string; noPing?: boolean;
  /** Picture for shared links without one of their own; `shareAt` changes with it so old copies are not reused. */
  image?: string; shareAt?: number };

/** Parts of the panel an assistant admin can be given. Enforced by firestore.rules. */
export type Area = 'website' | 'admissions' | 'students';
/** Document id is the login's uid. A document without a role (made in the console) is an owner. */
export type AdminUser = Doc & {
  name: string; email?: string; phone?: string; designation?: string; photo?: string;
  role?: 'owner' | 'editor'; areas?: Area[]; active?: boolean; lastLogin?: string;
};
export type Activity = Doc & { uid: string; name: string; action: 'add' | 'edit' | 'remove'; text: string; at: string };

export type Collections = {
  admins: AdminUser; activity: Activity;
  settings: Settings; notices: Notice; teachers: Teacher; courses: Course; news: News; pages: Page; files: FileLink; gallery: Photo; albums: Album; videoAlbums: VideoAlbum; videos: Video; events: CollegeEvent; slides: Slide; drafts: Draft; contacts: Contact;
  routines: Routine; students: Student; results: Result; attendance: Attendance; fees: Fee;
  photos: FullPhoto; letters: LetterPage; counters: Counter; redirects: Redirect; missing: MissingPage; private: Private; admissions: Admission; admissionStatus: AdmissionStatus;
};
export type Col = keyof Collections;
export type Session = { uid: string; role: 'admin' | 'student' };
