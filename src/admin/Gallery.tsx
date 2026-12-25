import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { store } from '../lib/store';
import type { Album, Photo, VideoAlbum } from '../lib/types';
import { byDate, fmtDate, num, refresh, shrinkImage, useList } from '../lib/util';
import { Crud } from './Crud';
import { explain, Form, shrinkFull, type Row } from './Form';
import { GoogleButton } from './google';
import { ask, Drawer, Empty, Failed, I, log, Skeleton, toast, useMe } from './kit';
import { schemas, type Field } from './schema';

const inOrder = (a: Photo, b: Photo) => (a.order ?? 0) - (b.order ?? 0);
const size = (bytes: number) => num(bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);
/** The first photo is the cover. Lists of albums read only the album documents, so both facts are kept there. */
async function sync(albumId: string) {
  const list = (await store.list('gallery', { where: ['albumId', albumId] })).sort(inOrder);
  await store.save('albums', { count: list.length, cover: list[0]?.image ?? '' } as Album, albumId);
  refresh('albums'); refresh('gallery');
}
const removePhotos = async (list: Photo[]) => {
  await store.removeMany('gallery', list.map((p) => p.id));
  await store.removeMany('photos', list.map((p) => p.photoId).filter(Boolean)).catch(() => {});
};
const albumFields: Field[] = [{ key: 'title', label: 'অ্যালবামের নাম', bi: true, wide: true }, { key: 'date', label: 'তারিখ', type: 'date' }];
const linkField: Field = { key: 'link', label: 'Google Photos অ্যালবামের লিংক', type: 'url', optional: true, hint: 'দিলে অ্যালবামের পাতায় "Google Photos-এ পুরো অ্যালবাম" বাটন আসবে', check: (v) => (!v || /^https:\/\/(photos\.app\.goo\.gl|photos\.google\.com)\//.test(v) ? '' : 'Google Photos-এ Share → Create link থেকে পাওয়া লিংক দিন।') };

export function Gallery() {
  const [params] = useSearchParams();
  const me = useMe();
  const albums = useList('albums'), loose = useList('gallery', { sort: ['date', 'desc'] });
  const [form, setForm] = useState<Album | 'new' | null>(null);
  const [search, setSearch] = useState('');
  const open = params.get('album');
  if (albums.error || loose.error) return <Failed retry={() => { albums.reload(); loose.reload(); }} text="অ্যালবাম আনা যায়নি। Firebase-এ নতুন Rules বসানো হয়েছে কি না দেখুন।" />;
  if (!albums.data || !loose.data) return <Skeleton />;
  const album = albums.data.find((a) => a.id === open);
  if (open === 'other' || album) return <AlbumPhotos key={open} album={album} albums={albums.data} loose={loose.data} />;
  const save = async (d: Record<string, unknown>) => {
    const old = form === 'new' ? undefined : form!;
    await store.save('albums', { ...d, ...(!old && { count: 0, cover: '' }) } as never, old?.id);
    log(me, old ? 'edit' : 'add', `অ্যালবাম: ${d.title}`); toast(old ? 'পরিবর্তন সংরক্ষণ হয়েছে।' : 'অ্যালবাম তৈরি হয়েছে। এবার ছবি যোগ করুন।');
    refresh('albums'); setForm(null);
  };
  const remove = async (a: Album) => {
    if (!(await ask({ danger: true, yes: 'মুছে ফেলুন', title: `"${a.title}" মুছবেন?`, text: `সঙ্গে এর ${num(a.count)}টি ছবিও মুছে যাবে। আর ফেরানো যাবে না।` }))) return;
    try {
      await removePhotos(await store.list('gallery', { where: ['albumId', a.id] }));
      await store.remove('albums', a.id);
      log(me, 'remove', `অ্যালবাম: ${a.title}`); toast('মুছে ফেলা হয়েছে।');
    } catch (e) { toast(explain(e).replace('সংরক্ষণ', 'মোছা'), false); }
    refresh('albums'); refresh('gallery');
  };
  const card = (id: string, cover: string, title: string, note: string, k: number, a?: Album) => <li key={id} className="photo-card" style={{ '--i': k } as React.CSSProperties}>
    <Link className="photo-frame" to={`?album=${id}`} aria-label={`${title}: ছবি দেখুন`}>{cover ? <img src={cover} alt="" /> : <I n="photo" size={48} />}</Link>
    <div className="photo-info"><b>{title}</b><small>{note}</small></div>
    <div className="photo-foot"><Link className="link" to={`?album=${id}`}>ছবি যোগ ও সাজানো</Link>{a && <span className="tools"><button className="icon-btn" aria-label={`${title}: সম্পাদনা`} title="সম্পাদনা" onClick={() => setForm(a)}><I n="edit" size={18} /></button><button className="icon-btn danger" aria-label={`${title}: মুছুন`} title="মুছুন" onClick={() => remove(a)}><I n="trash" size={18} /></button></span>}</div></li>;
  const shown = [...albums.data].sort(byDate).filter((a) => a.title.includes(search.trim()));
  return <>
    <div className="bar"><label className="search"><I n="search" size={18} /><input type="search" aria-label="খুঁজুন" placeholder="অ্যালবাম খুঁজুন" value={search} onChange={(e) => setSearch(e.target.value)} /></label>
      <span className="total">{num(shown.length)}টি অ্যালবাম</span><button className="btn" onClick={() => setForm('new')}><I n="plus" size={18} /> নতুন অ্যালবাম</button></div>
    {!shown.length && !loose.data.length ? <Empty text={search ? 'কিছু পাওয়া যায়নি।' : 'এখনো কোনো অ্যালবাম নেই।'} /> : <ul className="photo-cards">
      {shown.map((a, k) => card(a.id, a.cover, a.title, `${num(a.count)}টি ছবি · ${fmtDate(a.date)}`, k, a))}
      {loose.data.length > 0 && !search && card('other', loose.data[0].image, 'অন্যান্য ছবি', `${num(loose.data.length)}টি ছবি, কোনো অ্যালবামে নেই`, shown.length)}</ul>}
    {form && <Drawer title={form === 'new' ? 'নতুন অ্যালবাম' : 'অ্যালবাম সম্পাদনা'} close={() => setForm(null)}><Form fields={[...albumFields, linkField]} row={form === 'new' ? undefined : form as unknown as Row} save={save} cancel={() => setForm(null)} /></Drawer>}
  </>;
}

type Upload = { name: string; thumb?: string; before: number; after?: number; bad?: boolean };
function AlbumPhotos({ album, albums, loose }: { album?: Album; albums: Album[]; loose: Photo[] }) {
  const me = useMe();
  const q = useList('gallery', album ? { where: ['albumId', album.id] } : null);
  const photos = album ? q.data && [...q.data].sort(inOrder) : loose;
  const [ups, setUps] = useState<Upload[]>([]);
  const [busy, setBusy] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [caption, setCaption] = useState<Photo[] | null>(null);
  const [dragged, setDragged] = useState<string | null>(null);
  const title = album?.title ?? 'অন্যান্য ছবি';
  const chosen = (photos ?? []).filter((p) => picked.has(p.id));

  const work = async (job: () => Promise<unknown>, done: string, action: 'add' | 'edit' | 'remove' = 'edit') => {
    setBusy(true);
    try { await job(); log(me, action, `গ্যালারি, ${title}: ${done}`); toast(done); } catch (e) { toast(explain(e), false); }
    setBusy(false); setPicked(new Set()); refresh('gallery');
  };
  const add = async (files: File[]) => {
    if (!album || !files.length) return;
    setBusy(true);
    const list: Upload[] = files.map((f) => ({ name: f.name, before: f.size }));
    setUps([...list]);
    let order = Math.max(0, ...(photos ?? []).map((p) => p.order ?? 0)), ok = 0, denied: unknown;
    for (const [k, f] of files.entries()) {
      let step = 'read';
      try {
        const image = await shrinkImage(f, 440, 35_000), full = await shrinkFull(f);
        step = 'save';
        const photoId = await store.save('photos', { image: full });
        await store.save('gallery', { title: '', image, photoId, albumId: album.id, order: ++order });
        list[k] = { ...list[k], thumb: image, after: full.length * 0.75 }; ok++;
      } catch (e) { list[k] = { ...list[k], bad: true }; if (step === 'save') denied = e; }
      setUps([...list]);
    }
    try { if (ok) await sync(album.id); } catch (e) { denied = e; }
    if (ok) { log(me, 'add', `গ্যালারি, ${title}: ${num(ok)}টি ছবি`); toast(`${num(ok)}টি ছবি যোগ হয়েছে।`); }
    if (ok < files.length) toast(denied ? explain(denied) : `${num(files.length - ok)}টি ছবি খোলা যায়নি। JPG বা PNG দিন।`, false);
    setBusy(false);
  };
  const place = (id: string, to: number) => {
    const list = [...photos!], from = list.findIndex((p) => p.id === id);
    if (!album || from < 0 || from === to || to < 0 || to >= list.length) return;
    list.splice(to, 0, ...list.splice(from, 1));
    const changed = list.map((p, k) => ({ id: p.id, order: k + 1, was: p.order })).filter((p) => p.was !== p.order).map(({ id: x, order }) => ({ id: x, order }));
    void work(async () => { await store.saveMany('gallery', changed); await sync(album.id); }, to === 0 ? 'প্রচ্ছদ বদলেছে।' : 'ক্রম বদলেছে।');
  };
  const remove = async (list: Photo[]) => {
    if (!(await ask({ danger: true, yes: 'মুছে ফেলুন', title: `${num(list.length)}টি ছবি মুছবেন?`, text: 'আর ফেরানো যাবে না।' }))) return;
    void work(async () => { await removePhotos(list); if (album) await sync(album.id); }, `${num(list.length)}টি ছবি মোছা হয়েছে।`, 'remove');
  };
  const moveTo = (to: string) => work(async () => {
    const last = Math.max(0, ...(await store.list('gallery', { where: ['albumId', to] })).map((p) => p.order ?? 0));
    const rows = chosen.map((p, k) => ({ albumId: to, order: last + k + 1, title: p.title, titleEn: p.titleEn ?? '', image: p.image, photoId: p.photoId }));
    if (album) await store.saveMany('gallery', rows.map((r, k) => ({ id: chosen[k].id, ...r })));
    // Older photos carry a date, which is what marks them as loose, so they are written afresh without it.
    else { await store.saveMany('gallery', rows); await store.removeMany('gallery', chosen.map((p) => p.id)); }
    await sync(to); if (album) await sync(album.id);
  }, `${num(chosen.length)}টি ছবি "${albums.find((a) => a.id === to)?.title}" অ্যালবামে গেছে।`);
  const others = albums.filter((a) => a.id !== album?.id);

  return <>
    <p className="back"><Link to="/admin/gallery"><I n="prev" size={18} /> সব অ্যালবাম</Link>{album && <Link to={`/gallery/${album.id}`}>ওয়েবসাইটে দেখুন</Link>}</p>
    <h2>{title}</h2>
    {album ? <section className="box adder"><h3>ছবি যোগ করুন</h3>
      <div className="actions"><label className="btn upload"><I n="photo" size={18} /> ফোন বা কম্পিউটার থেকে<input type="file" accept="image/*" multiple disabled={busy} onChange={(e) => { const f = [...e.target.files!]; e.target.value = ''; void add(f); }} /></label><GoogleButton multiple disabled={busy} onFiles={add} /></div>
      <p className="muted">একসঙ্গে অনেক ছবি বাছা যায়। প্রতিটি ছবি নিজে থেকেই ছোট হয়ে আপলোড হবে।</p>
      {ups.length > 0 && <div className="uploads" role="status"><b>{num(ups.filter((u) => u.after || u.bad).length)}/{num(ups.length)} শেষ</b><ul>{ups.map((u, k) => <li key={k}>{u.thumb ? <img src={u.thumb} alt="" /> : <span className="no-cover" />}<span>{u.name}</span>{u.bad ? <b className="bad">হয়নি</b> : u.after ? <small><s>{size(u.before)}</s> <b>{size(u.after)}</b></small> : <small>{size(u.before)}</small>}</li>)}</ul></div>}
    </section> : <p className="muted note">এগুলো অ্যালবাম চালুর আগের ছবি। বাছাই করে কোনো অ্যালবামে নিয়ে নিন।</p>}
    {chosen.length > 0 && <div className="picked-bar"><b>{num(chosen.length)}টি বাছাই করা</b>
      {others.length > 0 && <select aria-label="অন্য অ্যালবামে নিন" value="" disabled={busy} onChange={(e) => void moveTo(e.target.value)}><option value="" disabled>অন্য অ্যালবামে নিন</option>{others.map((a) => <option key={a.id} value={a.id}>{a.title}</option>)}</select>}
      <button className="btn plain" disabled={busy} onClick={() => setCaption(chosen)}>শিরোনাম দিন</button><button className="btn red" disabled={busy} onClick={() => remove(chosen)}><I n="trash" size={18} /> মুছুন</button><button className="link" onClick={() => setPicked(new Set())}>বাছাই বাতিল</button></div>}
    {photos && photos.length > 0 && <p className="bar"><label className="all"><input type="checkbox" checked={chosen.length === photos.length} onChange={(e) => setPicked(new Set(e.target.checked ? photos.map((p) => p.id) : []))} /> সব ছবি বাছাই ({num(photos.length)})</label></p>}
    {q.error ? <Failed retry={q.reload} /> : !photos ? <Skeleton /> : !photos.length ? <Empty text="এই অ্যালবামে এখনো ছবি নেই।" /> : <ul className="photo-cards small">{photos.map((p, k) => <li key={p.id} className={`photo-card ${dragged === p.id ? 'dragged' : ''}`} style={{ '--i': Math.min(k, 20) } as React.CSSProperties}
      draggable={Boolean(album) && !busy} onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; setDragged(p.id); }} onDragEnd={() => setDragged(null)} onDragOver={(e) => { if (dragged) e.preventDefault(); }} onDrop={(e) => { e.preventDefault(); if (dragged) place(dragged, k); setDragged(null); }}>
      <div className="photo-frame"><img src={p.image} alt={p.title} loading="lazy" draggable={false} /><input type="checkbox" aria-label={`বাছাই: ছবি ${num(k + 1)}`} checked={picked.has(p.id)} onChange={(e) => setPicked((s) => { const n = new Set(s); if (e.target.checked) n.add(p.id); else n.delete(p.id); return n; })} />{album && !k && <span className="cover-mark">প্রচ্ছদ</span>}</div>
      {p.title && <div className="photo-info"><small>{p.title}</small></div>}
      <div className="photo-foot">{album && k > 0 && <button className="link" disabled={busy} onClick={() => place(p.id, 0)}>প্রচ্ছদ করুন</button>}<span className="tools"><button className="icon-btn" aria-label={`ছবি ${num(k + 1)}: শিরোনাম`} title="শিরোনাম" onClick={() => setCaption([p])}><I n="edit" size={18} /></button><button className="icon-btn danger" aria-label={`ছবি ${num(k + 1)}: মুছুন`} title="মুছুন" disabled={busy} onClick={() => remove([p])}><I n="trash" size={18} /></button></span></div></li>)}</ul>}
    {caption && <Drawer title="ছবির শিরোনাম" close={() => setCaption(null)}><Form fields={[{ key: 'title', label: caption.length > 1 ? `${num(caption.length)}টি ছবির শিরোনাম` : 'শিরোনাম', optional: true, bi: true, wide: true }]} row={caption[0] as unknown as Row} cancel={() => setCaption(null)}
      save={async (d) => { await store.saveMany('gallery', caption.map((p) => ({ id: p.id, ...d }))); refresh('gallery'); setPicked(new Set()); setCaption(null); toast('শিরোনাম সংরক্ষণ হয়েছে।'); }} /></Drawer>}
  </>;
}

/** Videos, with their albums above the list. */
export function Videos() {
  const me = useMe();
  const albums = useList('videoAlbums').data, videos = useList('videos').data;
  const [form, setForm] = useState<VideoAlbum | 'new' | null>(null);
  const save = async (d: Record<string, unknown>) => {
    const old = form === 'new' ? undefined : form!;
    await store.save('videoAlbums', d as never, old?.id);
    log(me, old ? 'edit' : 'add', `ভিডিও অ্যালবাম: ${d.title}`); toast(old ? 'পরিবর্তন সংরক্ষণ হয়েছে।' : 'ভিডিও অ্যালবাম তৈরি হয়েছে।'); refresh('videoAlbums'); setForm(null);
  };
  const remove = async (a: VideoAlbum) => {
    if (!(await ask({ danger: true, yes: 'মুছে ফেলুন', title: `"${a.title}" মুছবেন?`, text: 'এর ভিডিওগুলো থেকে যাবে, শুধু অ্যালবাম ছাড়া হয়ে যাবে।' }))) return;
    try {
      await store.saveMany('videos', (await store.list('videos', { where: ['albumId', a.id] })).map((v) => ({ id: v.id, albumId: '' })));
      await store.remove('videoAlbums', a.id); log(me, 'remove', `ভিডিও অ্যালবাম: ${a.title}`); toast('মুছে ফেলা হয়েছে।');
    } catch (e) { toast(explain(e).replace('সংরক্ষণ', 'মোছা'), false); }
    refresh('videos'); refresh('videoAlbums');
  };
  const folders = <section className="folders"><div className="box-head"><h2>ভিডিও অ্যালবাম</h2><button className="btn plain" onClick={() => setForm('new')}><I n="folder" size={18} /> নতুন ভিডিও অ্যালবাম</button></div>
    <ul>{[...(albums ?? [])].sort(byDate).map((a) => <li key={a.id}><I n="folder" size={24} /><span><b>{a.title}</b><small>{num(videos?.filter((v) => v.albumId === a.id).length ?? 0)}টি ভিডিও</small></span><span className="tools"><button className="icon-btn" aria-label={`${a.title}: সম্পাদনা`} onClick={() => setForm(a)}><I n="edit" size={18} /></button><button className="icon-btn danger" aria-label={`${a.title}: মুছুন`} onClick={() => remove(a)}><I n="trash" size={18} /></button></span></li>)}</ul>
    {form && <Drawer title={form === 'new' ? 'নতুন ভিডিও অ্যালবাম' : 'ভিডিও অ্যালবাম সম্পাদনা'} close={() => setForm(null)}><Form fields={albumFields} row={form === 'new' ? undefined : form as unknown as Row} save={save} cancel={() => setForm(null)} /></Drawer>}</section>;
  return <Crud schema={schemas.find((s) => s.col === 'videos')!} extra={folders} />;
}
