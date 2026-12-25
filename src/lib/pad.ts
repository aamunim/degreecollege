import qrcode from 'qrcode-generator';
import { fmtDate, num } from './util';

/**
 * Draws a notice on the college's letterhead. The browser's own text drawing joins Bangla letters
 * correctly, which PDF libraries do not, so each page is drawn first and then put into the PDF as a picture.
 */
export type PadStyle = 'formal' | 'arch' | 'own';
export type PadNotice = { title: string; body: string; date: string; memo?: string; urgent?: boolean; /** Where the QR code leads. */ link: string };
export type PadCollege = { name: string; nameEn?: string; address?: string; eiin?: string; established?: string; phone?: string; email?: string; site?: string; principal: string };
export type PadLook = {
  style: PadStyle; logo?: CanvasImageSource;
  /** The college's own paper, and how much of its top and bottom (in %) is already printed. */
  paper?: CanvasImageSource; top?: number; bottom?: number;
  /** Only after an admin approves. */
  signature?: CanvasImageSource; seal?: CanvasImageSource; approved: boolean;
};

// A4 at 150 dots an inch. Everything below is measured on this page and scaled when drawn.
export const PAGE = { w: 1240, h: 1754 };
const SIDE = 130, NAVY = '#0f2f57', GOLD = '#c98a12', INK = '#16202c', SOFT = '#4b5c6e';
const serif = (size: number) => `400 ${size}px 'Tiro Bangla', serif`;
const sans = (size: number, weight = 400) => `${weight} ${size}px 'Hind Siliguri', sans-serif`;
export const padFonts = () => Promise.all([serif(30), sans(30), sans(30, 600)].map((f) => document.fonts.load(f, 'বাংলা Abc')));

type Line = { words: string[]; last: boolean; indent: number };
function wrap(c: CanvasRenderingContext2D, text: string, width: number): Line[] {
  return text.split('\n').flatMap((raw): Line[] => {
    const text = raw.trim();
    if (!text) return [{ words: [], last: true, indent: 0 }];
    // Lines such as "১।", "(ক)" or "•" hang under their own first word.
    const mark = /^(?:[০-৯\d]{1,2}[।.)]|\(?[ক-হ]\)|[•*-])\s+/.exec(text)?.[0];
    const indent = mark ? c.measureText(mark.trim() + '  ').width : 0;
    const lines: Line[] = [];
    let words: string[] = [];
    for (let word of text.split(/\s+/)) {
      const room = width - (lines.length ? indent : 0);
      if (words.length && c.measureText([...words, word].join(' ')).width > room) { lines.push({ words, last: false, indent: lines.length ? indent : 0 }); words = []; }
      // A web address longer than the line is cut rather than running off the paper.
      while (c.measureText(word).width > width - indent) {
        let n = word.length;
        while (n > 1 && c.measureText(word.slice(0, n)).width > width - indent) n--;
        lines.push({ words: [word.slice(0, n)], last: true, indent: lines.length ? indent : 0 });
        word = word.slice(n);
      }
      words.push(word);
    }
    lines.push({ words, last: true, indent: lines.length ? indent : 0 });
    return lines;
  });
}
function write(c: CanvasRenderingContext2D, line: Line, x: number, y: number, width: number) {
  const text = line.words.join(' '), left = x + line.indent, spare = width - line.indent - c.measureText(text).width;
  const gap = line.last || line.words.length < 3 ? 0 : spare / (line.words.length - 1);
  if (!gap || gap > 26) return c.fillText(text, left, y);
  let at = left;
  for (const w of line.words) { c.fillText(w, at, y); at += c.measureText(`${w} `).width + gap; }
}
/** Largest size at which the text still fits on one line. */
function fit(c: CanvasRenderingContext2D, text: string, font: (n: number) => string, size: number, width: number) {
  do c.font = font(size); while (c.measureText(text).width > width && --size > 16);
}
function contain(c: CanvasRenderingContext2D, img: CanvasImageSource, x: number, y: number, w: number, h: number) {
  const { width, height } = img as HTMLCanvasElement, k = Math.min(w / width, h / height);
  c.drawImage(img, x + (w - width * k) / 2, y + (h - height * k) / 2, width * k, height * k);
}

export function drawPad(n: PadNotice, college: PadCollege, look: PadLook, scale = 1): HTMLCanvasElement[] {
  const pages: HTMLCanvasElement[] = [];
  const own = look.style === 'own';
  const width = PAGE.w - SIDE * 2, right = PAGE.w - SIDE;
  const floor = own ? PAGE.h * (1 - (look.bottom ?? 8) / 100) - 20 : PAGE.h - 190;
  const facts = [college.established && `স্থাপিত: ${num(college.established)}`, college.eiin && `EIIN: ${num(college.eiin)}`].filter(Boolean).join('   |   ');
  const reach = [college.phone && `ফোন: ${college.phone}`, college.email, college.site].filter(Boolean).join('   |   ');
  let c!: CanvasRenderingContext2D;
  let y = 0;

  const page = () => {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(PAGE.w * scale); canvas.height = Math.round(PAGE.h * scale);
    c = canvas.getContext('2d')!;
    c.scale(scale, scale);
    c.fillStyle = '#fff'; c.fillRect(0, 0, PAGE.w, PAGE.h);
    c.textBaseline = 'alphabetic';
    pages.push(canvas);
    const first = pages.length === 1;
    if (own) {
      if (look.paper) c.drawImage(look.paper, 0, 0, PAGE.w, PAGE.h);
      y = PAGE.h * (look.top ?? 18) / 100 + 50;
      return;
    }
    if (look.logo) { c.globalAlpha = 0.05; contain(c, look.logo, 370, 640, 500, 500); c.globalAlpha = 1; }
    if (look.style === 'arch') arch(first); else formal(first);
  };
  const center = (text: string, at: number, color: string) => { c.fillStyle = color; c.textAlign = 'center'; c.fillText(text, PAGE.w / 2, at); c.textAlign = 'left'; };
  const formal = (first: boolean) => {
    c.strokeStyle = NAVY; c.lineWidth = 3; c.strokeRect(38, 38, PAGE.w - 76, PAGE.h - 76); c.lineWidth = 1; c.strokeRect(47, 47, PAGE.w - 94, PAGE.h - 94);
    if (!first) { c.font = serif(30); center(college.name, 118, NAVY); rule(142); y = 215; return; }
    if (look.logo) contain(c, look.logo, 92, 92, 150, 150);
    const room = PAGE.w - 2 * 255;
    fit(c, college.name, serif, 60, room); center(college.name, 142, NAVY);
    if (college.nameEn) { fit(c, college.nameEn, (s) => sans(s, 600), 27, room); center(college.nameEn, 184, GOLD); }
    if (college.address) { fit(c, college.address, sans, 25, room); center(college.address, 220, INK); }
    c.font = sans(23); center(facts, 254, SOFT);
    rule(280); y = 350;
  };
  const rule = (at: number) => { c.fillStyle = NAVY; c.fillRect(92, at, PAGE.w - 184, 4); c.fillStyle = GOLD; c.fillRect(92, at + 7, PAGE.w - 184, 2); };
  const arch = (first: boolean) => {
    const h = first ? 250 : 96;
    c.fillStyle = NAVY; c.fillRect(0, 0, PAGE.w, h);
    c.beginPath(); // the veranda, as on the website
    for (let x = 0; x < PAGE.w; x += 62) { c.moveTo(x, h); c.lineTo(x + 62, h); c.lineTo(x + 62, h + 44); c.lineTo(x + 56, h + 44); c.lineTo(x + 56, h + 32); c.arc(x + 31, h + 32, 25, 0, Math.PI, true); c.lineTo(x + 6, h + 44); c.lineTo(x, h + 44); c.closePath(); }
    c.fill();
    if (!first) { c.font = serif(34); center(college.name, 62, '#fff'); y = 225; return; }
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(SIDE - 20, 226); c.lineTo(SIDE - 20, 118); c.arc(SIDE + 68, 118, 88, Math.PI, 0); c.lineTo(SIDE + 156, 226); c.fill();
    if (look.logo) contain(c, look.logo, SIDE - 4, 56, 144, 144);
    const x = SIDE + 200, room = PAGE.w - x - 90;
    c.fillStyle = '#fff'; fit(c, college.name, serif, 60, room); c.fillText(college.name, x, 100);
    c.fillStyle = '#ffd681'; if (college.nameEn) { fit(c, college.nameEn, (s) => sans(s, 600), 27, room); c.fillText(college.nameEn, x, 142); }
    c.fillStyle = '#dbe8f3'; c.font = sans(24); if (college.address) c.fillText(college.address, x, 179); c.fillText(facts, x, 212);
    y = 372;
  };

  page();
  c.font = sans(27); c.fillStyle = INK;
  if (n.memo) c.fillText(`স্মারক নং: ${n.memo}`, SIDE, y);
  c.textAlign = 'right'; c.fillText(`তারিখ: ${fmtDate(n.date)}`, right, y); c.textAlign = 'left';
  y += 92;
  const head = n.urgent ? 'জরুরি নোটিশ' : 'নোটিশ';
  c.font = serif(48); center(head, y, n.urgent ? '#a3231f' : NAVY);
  const half = c.measureText(head).width / 2 + 14; c.fillRect(PAGE.w / 2 - half, y + 20, half * 2, 3);
  y += 92;
  // The heading may take several lines; they start beside the word and stay clear of it.
  c.font = sans(31, 600); c.fillStyle = INK;
  const label = 'বিষয়: ', gap = c.measureText(label).width + 8;
  wrap(c, n.title, width - gap).forEach((l, i) => { if (!i) c.fillText(label, SIDE, y); write(c, { ...l, last: true }, SIDE + gap, y, width - gap); y += 48; });
  y += 26;
  const body = () => { c.font = sans(30); c.fillStyle = INK; };
  body();
  for (const line of wrap(c, n.body.trim(), width)) {
    if (!line.words.length) { y += 24; continue; }
    if (y > floor) { page(); body(); }
    write(c, line, SIDE, y, width); y += 49;
  }
  // The signature never stands alone on a page without room for all of it.
  if (y + 330 > floor + 60) page();
  y += 50;
  const mid = right - 170;
  if (look.approved) {
    if (look.seal) contain(c, look.seal, mid - 310, y - 10, 170, 170);
    if (look.signature) contain(c, look.signature, mid - 150, y, 300, 110);
  }
  y += 130;
  c.textAlign = 'center'; c.fillStyle = INK;
  if (look.approved) {
    c.fillRect(mid - 165, y - 6, 330, 1.5);
    c.font = sans(29, 600); c.fillText(college.principal, mid, y + 34); c.font = sans(26); c.fillText('অধ্যক্ষ', mid, y + 70); fit(c, college.name, sans, 25, 380); c.fillText(college.name, mid, y + 104);
  } else {
    c.fillStyle = SOFT; c.font = sans(25); c.fillText('কলেজ কর্তৃপক্ষ', mid, y + 34); fit(c, college.name, sans, 25, 380); c.fillText(college.name, mid, y + 68);
  }
  c.textAlign = 'left';
  // Anyone holding a printed copy can check it against the website.
  const code = qrcode(0, 'M'); code.addData(n.link); code.make();
  const cells = code.getModuleCount(), size = Math.floor(128 / cells), qx = SIDE, qy = y - 30;
  c.fillStyle = '#fff'; c.fillRect(qx - 12, qy - 12, cells * size + 24, cells * size + 24); c.fillStyle = '#000';
  for (let r = 0; r < cells; r++) for (let k = 0; k < cells; k++) if (code.isDark(r, k)) c.fillRect(qx + k * size, qy + r * size, size, size);
  c.fillStyle = SOFT; c.font = sans(21); ['স্ক্যান করে ওয়েবসাইটে', 'আসল নোটিশটি মিলিয়ে নিন'].forEach((l, i) => c.fillText(l, qx + cells * size + 22, qy + 50 + i * 30));

  pages.forEach((p, i) => {
    c = p.getContext('2d')!;
    if (!own) {
      if (look.style === 'arch') { c.fillStyle = NAVY; c.fillRect(0, PAGE.h - 74, PAGE.w, 74); c.fillStyle = GOLD; c.fillRect(0, PAGE.h - 80, PAGE.w, 6); fit(c, reach, sans, 24, PAGE.w - 160); center(reach, PAGE.h - 29, '#fff'); }
      else { rule(PAGE.h - 126); fit(c, reach, sans, 23, PAGE.w - 200); center(reach, PAGE.h - 82, SOFT); }
    }
    if (pages.length > 1) { c.font = sans(21); c.fillStyle = SOFT; c.textAlign = 'right'; c.fillText(`পাতা ${num(i + 1)}/${num(pages.length)}`, right, own ? floor + 40 : PAGE.h - 142); c.textAlign = 'left'; }
  });
  return pages;
}

/** A PDF holding one picture a page. */
export async function padPdf(pages: HTMLCanvasElement[], title: string): Promise<Blob> {
  const pictures = await Promise.all(pages.map((p) => new Promise<Uint8Array<ArrayBuffer>>((done, fail) => p.toBlob((b) => (b ? b.arrayBuffer().then((x) => done(new Uint8Array(x)), fail) : fail(new Error('no picture'))), 'image/jpeg', 0.86))));
  const parts: (string | Uint8Array<ArrayBuffer>)[] = [];
  const at: number[] = [];
  let size = 0;
  const put = (x: string | Uint8Array<ArrayBuffer>) => { parts.push(x); size += x.length; }; // every string here is plain ASCII
  const object = (id: number, dict: string, stream?: string | Uint8Array<ArrayBuffer>) => {
    at[id] = size;
    put(`${id} 0 obj\n${dict}\n`);
    if (stream) { put('stream\n'); put(stream); put('\nendstream\n'); }
    put('endobj\n');
  };
  const hex = `FEFF${[...Array(title.length).keys()].map((i) => title.charCodeAt(i).toString(16).padStart(4, '0')).join('')}`;
  put('%PDF-1.4\n');
  object(1, '<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /DisplayDocTitle true >> >>');
  object(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${4 + i * 3} 0 R`).join(' ')}] >>`);
  object(3, `<< /Title <${hex}> >>`);
  pages.forEach((p, i) => {
    const id = 4 + i * 3, draw = 'q 595.28 0 0 841.89 0 0 cm /P Do Q';
    object(id, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Contents ${id + 1} 0 R /Resources << /XObject << /P ${id + 2} 0 R >> >> >>`);
    object(id + 1, `<< /Length ${draw.length} >>`, draw);
    object(id + 2, `<< /Type /XObject /Subtype /Image /Width ${p.width} /Height ${p.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${pictures[i].length} >>`, pictures[i]);
  });
  const start = size;
  put(`xref\n0 ${at.length}\n0000000000 65535 f \n${at.slice(1).map((n) => `${String(n).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${at.length} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${start}\n%%EOF\n`);
  return new Blob(parts, { type: 'application/pdf' });
}

/** What a post on the college's Facebook page becomes: its first line is the subject, the tags steer it. */
export function readPost(post: string) {
  const urgent = /#জরুরি/.test(post);
  const lines = post.replace(/#[^\s#]+/g, '').split('\n').map((l) => l.trimEnd());
  const first = lines.findIndex((l) => l.trim());
  return { notice: /#নোটিশ/.test(post), urgent, title: (lines[first] ?? '').trim().replace(/^বিষয়\s*[:ঃ]\s*/, ''), body: lines.slice(first + 1).join('\n').trim() };
}
