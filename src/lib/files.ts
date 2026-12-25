import { store } from './store';
import type { Attachment } from './types';

/** Files up to this size are kept with the site; larger ones belong on Google Drive. */
export const MAX_FILE = 3 * 1024 * 1024;
/** A Firestore document holds 1 MB at most, so a file is stored in pieces. */
const PIECE = 900_000;
/** Cut from the start of a data URL. Pieces share the `photos` collection, which opens one document at a time by id. */
export async function keepFile(data: string) {
  const ids: string[] = [];
  try {
    for (let i = 0; i < data.length; i += PIECE) ids.push(await store.save('photos', { image: data.slice(i, i + PIECE) }));
  } catch (err) {
    await store.removeMany('photos', ids).catch(() => {});
    throw err;
  }
  return ids;
}
/** The stored file as an address the browser can open. Only the two kinds we accept are ever opened. */
export async function openFile(f: Attachment) {
  const pieces = await Promise.all(f.ids!.map((id) => store.get('photos', id)));
  if (pieces.some((p) => !p)) throw new Error('piece missing');
  const data = pieces.map((p) => p!.image).join('');
  const bytes = Uint8Array.from(atob(data.slice(data.indexOf(',') + 1)), (c) => c.charCodeAt(0));
  return new Blob([bytes], { type: f.kind === 'image' ? 'image/jpeg' : 'application/pdf' });
}
export const fileName = (name: string) => name.replace(/\.(pdf|jpe?g|png|webp)$/i, '').replace(/[\\/:*?"<>|\n]+/g, ' ').trim().slice(0, 60).trim() || 'file';
export function saveBlob(blob: Blob, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30_000);
}
