import { useEffect, useRef, useState } from 'react';
import { fromDom, toHtml } from '../lib/rich';
import { I } from './kit';

/** Bold, lists and links, without ever storing HTML. */
export function RichEditor({ name, label, value }: { name: string; label: string; value: string }) {
  const box = useRef<HTMLDivElement>(null);
  // Held in state: React would reset a hidden input's default value on every render.
  const [text, setText] = useState(value);
  const range = useRef<Range | null>(null);
  const [linking, setLinking] = useState(false);
  const [url, setUrl] = useState('');
  useEffect(() => { box.current!.innerHTML = toHtml(value); }, []);
  // Lets the SEO part add a line, such as a link to a related notice.
  useEffect(() => {
    const el = box.current!;
    const add = (e: Event) => { el.innerHTML = toHtml(`${fromDom(el)}\n\n${(e as CustomEvent<string>).detail}`.trim()); setText(fromDom(el)); el.dispatchEvent(new Event('input', { bubbles: true })); };
    el.addEventListener('add-line', add);
    return () => el.removeEventListener('add-line', add);
  }, []);
  const sync = () => { setText(fromDom(box.current!)); };
  const run = (command: string, arg?: string) => { box.current!.focus(); document.execCommand(command, false, arg); sync(); };
  const keep = () => { const s = getSelection(); range.current = s?.rangeCount && box.current!.contains(s.anchorNode) ? s.getRangeAt(0).cloneRange() : null; setLinking(!linking); };
  const addLink = () => {
    const href = url.trim();
    if (!/^https?:\/\/\S+\.\S+$/.test(href)) return;
    box.current!.focus();
    const s = getSelection()!;
    if (range.current) { s.removeAllRanges(); s.addRange(range.current); }
    if (s.isCollapsed) document.execCommand('insertText', false, href); else document.execCommand('createLink', false, href);
    sync(); setLinking(false); setUrl('');
    box.current!.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const tool = (text: string, act: () => void, icon?: 'link') => <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={act}>{icon && <I n={icon} size={16} />}{text}</button>;
  return <div className="editor">
    <div className="editor-bar">{tool('মোটা', () => run('bold'))}{tool('• তালিকা', () => run('insertUnorderedList'))}{tool('লিংক', keep, 'link')}{tool('সাধারণ', () => { run('removeFormat'); run('unlink'); })}</div>
    {linking && <div className="editor-link"><input type="url" aria-label="লিংক" placeholder="https://…" value={url} autoFocus onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addLink(); } }} /><button type="button" className="btn" onClick={addLink}>বসান</button></div>}
    <div ref={box} data-editor={name} className="editor-text rich" contentEditable suppressContentEditableWarning role="textbox" aria-multiline="true" aria-label={label} onInput={sync}
      onPaste={(e) => { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain')); }} onDrop={(e) => e.preventDefault()} />
    <input type="hidden" name={name} value={text} readOnly />
  </div>;
}
