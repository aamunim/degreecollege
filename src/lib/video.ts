/** Works out where a pasted link plays. Null for anything but YouTube and Facebook. */
export function videoSource(link = ''): { site: 'YouTube' | 'Facebook'; embed: string; cover: string; tall: boolean } | null {
  let u: URL;
  try { u = new URL(link.trim()); } catch { return null; }
  const host = u.hostname.replace(/^(www|m|web)\./, '');
  if (host === 'youtu.be' || host === 'youtube.com' || host === 'youtube-nocookie.com') {
    const [, first, second] = u.pathname.split('/');
    const id = host === 'youtu.be' ? first : ['shorts', 'embed', 'live'].includes(first) ? second : u.searchParams.get('v');
    if (!id || !/^[\w-]{11}$/.test(id)) return null;
    return { site: 'YouTube', embed: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`, cover: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`, tall: first === 'shorts' };
  }
  if (host === 'facebook.com' || host === 'fb.watch') return { site: 'Facebook', embed: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(u.href)}&show_text=false&autoplay=true`, cover: '', tall: u.pathname.startsWith('/reel') };
  return null;
}
