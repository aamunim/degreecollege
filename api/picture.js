// The picture of one public item as an ordinary image file, for share previews.
import { asked, isPublic, ITEMS, one, picture, validId } from './_site.js';

export async function GET(request) {
  const { col, id } = asked(request);
  if (col === 'site') return send(await one('settings', 'seo', ['image']).catch(() => undefined), 'image');
  const kind = Object.hasOwn(ITEMS, col) && ITEMS[col];
  if (!kind || !kind.image || !validId(id)) return new Response('not found', { status: 404 });
  const d = await one(kind.from ?? col, id, ['date', kind.image]).catch(() => undefined);
  return send(d && !isPublic(col, d) ? null : d, kind.image);
}
/** Undefined when the database did not answer. */
function send(d, field) {
  if (d === undefined) return new Response('try again', { status: 503 });
  const found = d && picture(d[field]);
  if (!found) return new Response('not found', { status: 404 });
  return new Response(Buffer.from(found[2], 'base64'), { headers: { 'content-type': found[1], 'cache-control': 'public, max-age=300, s-maxage=3600', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; sandbox" } });
}
export const HEAD = GET;
