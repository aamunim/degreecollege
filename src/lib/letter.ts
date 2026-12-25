import { drawPad, padFonts, padPdf } from './pad';
import { onPaper } from './rich';
import { defaultSettings } from './seed';
import { store } from './store';
import type { Notice, Private, Settings } from './types';

// Loaded only when someone opens a notice's letterhead, so the drawing code never slows the site down.

/** Sample values from the first setup must not end up on paper. */
const real = (v = '') => (/X{3,}|নমুনা|@example\./.test(v) ? '' : v.trim());
async function picture(src: string) {
  const img = new Image();
  img.src = src;
  // An SVG logo may not state a size of its own.
  if (/^data:image\/svg|\.svg$/.test(src)) img.width = img.height = 512;
  await img.decode();
  return img;
}
const siteUrl = () => (window.location.protocol.startsWith('http') ? window.location.origin : 'https://example.com');
export const loadSettings = async (): Promise<Settings> => ({ ...defaultSettings, ...(await store.get('settings', 'site')) });

/** `approval` puts the principal's name, signature and seal under the text. */
export async function drawLetter(n: Notice, s: Settings, approval?: Private, scale = 1) {
  // While choosing, padPaper holds the picture itself; once saved, its id.
  const paper = s.padStyle === 'own' && s.padPaper ? (s.padPaper.startsWith('data:') ? s.padPaper : (await store.get('photos', s.padPaper))?.image) : '';
  const [logo, sheet, signature, seal] = await Promise.all([s.logo || '/favicon.svg', paper, approval?.signature, approval?.seal].map((src) => (src ? picture(src) : undefined)));
  await padFonts();
  return drawPad(
    { title: n.title, body: onPaper(n.body), date: n.date, memo: n.memo, urgent: n.urgent, link: `${siteUrl()}/notices/${n.id}` },
    { name: s.name, nameEn: real(s.nameEn), address: real(s.address), eiin: real(s.eiin), established: real(s.established), phone: real(s.phone), email: real(s.email), site: siteUrl().replace(/^https?:\/\//, ''), principal: s.principalName },
    // Without its picture the college's own paper would be a blank sheet with no name on it.
    { style: s.padStyle === 'own' && !sheet ? 'formal' : s.padStyle ?? 'formal', logo, paper: sheet, top: s.padTop, bottom: s.padBottom, signature, seal, approved: Boolean(approval) }, scale);
}
/** As JPEG data URLs, each at most `max` characters. */
export const toPages = (sheets: HTMLCanvasElement[], max = Infinity) => sheets.map((c) => {
  let quality = 0.86, page = c.toDataURL('image/jpeg', quality);
  while (page.length > max && quality > 0.3) page = c.toDataURL('image/jpeg', quality -= 0.1);
  return page;
});
/** The approved pages if there are any, otherwise a fresh drawing without a signature. */
export async function letterOf(n: Notice): Promise<string[]> {
  if (!n.signed?.length) return toPages(await drawLetter(n, await loadSettings(), undefined, 1.5));
  const pages = await Promise.all(n.signed.map((id) => store.get('letters', id)));
  if (pages.some((p) => !p)) throw new Error('page missing');
  return pages.map((p) => p!.image);
}

function saveBlob(blob: Blob, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30_000);
}
const fileName = (n: Notice) => n.title.replace(/[\\/:*?"<>|\n]+/g, ' ').trim().slice(0, 60).trim() || 'notice';
export const savePdf = async (n: Notice, pages: string[]) => saveBlob(await padPdf(pages, n.title), `${fileName(n)}.pdf`);
export async function savePictures(n: Notice, pages: string[]) {
  for (const [i, p] of pages.entries()) {
    saveBlob(await (await fetch(p)).blob(), `${fileName(n)}${pages.length > 1 ? `-${i + 1}` : ''}.jpg`);
    // Browsers drop downloads that start in the same instant.
    if (i < pages.length - 1) await new Promise((r) => setTimeout(r, 400));
  }
}

/** A photo of ink on white paper, as the ink alone on a transparent ground, cropped to it. */
export async function inkOnly(file: File, side: number) {
  const img = await createImageBitmap(file);
  const k = Math.min(1, side / Math.max(img.width, img.height));
  const canvas = document.createElement('canvas');
  const w = canvas.width = Math.max(1, Math.round(img.width * k)), h = canvas.height = Math.max(1, Math.round(img.height * k));
  const c = canvas.getContext('2d', { willReadFrequently: true })!;
  c.drawImage(img, 0, 0, w, h);
  const data = c.getImageData(0, 0, w, h), px = data.data;
  const dark = (i: number) => Math.min(px[i], px[i + 1], px[i + 2]); // coloured ink is dark in at least one channel
  let clear = false;
  const tones: number[] = [];
  for (let i = 0; i < px.length; i += 4) { if (px[i + 3] < 200) clear = true; tones.push(dark(i)); }
  if (!clear) {
    const paper = tones.sort((a, b) => a - b)[Math.floor(tones.length * 0.8)];
    for (let i = 0; i < px.length; i += 4) px[i + 3] = Math.max(0, Math.min(1, (paper * 0.86 - dark(i)) / (paper * 0.3))) * 255;
  }
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (px[(y * w + x) * 4 + 3] > 90) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x1 < 0) throw new Error('no ink');
  c.putImageData(data, 0, 0);
  const out = document.createElement('canvas');
  out.width = x1 - x0 + 1; out.height = y1 - y0 + 1;
  out.getContext('2d')!.drawImage(canvas, -x0, -y0);
  return out.toDataURL('image/png');
}
