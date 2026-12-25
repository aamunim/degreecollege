// Google does not let a browser read picked photos directly, so this passes one through.
// It stores nothing and holds no secret: the admin's own short-lived Google token comes with the request.
export async function GET(request) {
  const token = request.headers.get('authorization') ?? '';
  let url;
  try { url = new URL(new URL(request.url).searchParams.get('u') ?? ''); } catch { return new Response('bad address', { status: 400 }); }
  if (url.protocol !== 'https:' || !url.hostname.endsWith('.googleusercontent.com') || url.port || url.username || !token.startsWith('Bearer ')) return new Response('not allowed', { status: 403 });
  // 2048 px is plenty before the browser shrinks it further, and stays under the host's response limit.
  const photo = await fetch(`${url.origin}${url.pathname}=w2048-h2048`, { headers: { authorization: token }, redirect: 'error' }).catch(() => null);
  const type = photo?.headers.get('content-type') ?? '';
  if (!photo?.ok || !type.startsWith('image/')) return new Response('photo not available', { status: 502 });
  return new Response(photo.body, { headers: { 'content-type': type, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; sandbox" } });
}
