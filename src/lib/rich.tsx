import type { ReactNode } from 'react';

// Formatted text is stored as plain text with **bold**, "- " list lines and [words](https://link).
// Older plain texts are already valid, and nothing an admin pastes can become page code.
const INLINE = /\*\*(.+?)\*\*|\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s<>)]+)/g;
type Part = { text: string; bold?: boolean; href?: string };
function parts(line: string): Part[] {
  const out: Part[] = [];
  let at = 0;
  for (const m of line.matchAll(INLINE)) {
    if (m.index > at) out.push({ text: line.slice(at, m.index) });
    if (m[1]) out.push(...parts(m[1]).map((p) => ({ ...p, bold: true })));
    else out.push({ text: m[2] ?? m[4], href: m[3] ?? m[4] });
    at = m.index + m[0].length;
  }
  if (at < line.length) out.push({ text: line.slice(at) });
  return out;
}
const bullet = (line: string) => /^\s*[-•]\s+/.test(line);
const item = (line: string) => line.replace(/^\s*[-•]\s+/, '');
/** Runs of list lines, and paragraphs separated by blank lines. */
function blocks(text: string) {
  const out: { list: boolean; lines: string[] }[] = [];
  let fresh = true;
  for (const line of text.replace(/\r/g, '').split('\n')) {
    if (!line.trim()) { fresh = true; continue; }
    const list = bullet(line), last = out.at(-1);
    if (last && last.list === list && (list || !fresh)) last.lines.push(line); else out.push({ list, lines: [line] });
    fresh = false;
  }
  return out;
}
const inline = (line: string): ReactNode[] => parts(line).map((p, i) => {
  const text = p.href ? <a href={p.href} target="_blank" rel="noreferrer">{p.text}</a> : p.text;
  return p.bold ? <b key={i}>{text}</b> : <span key={i}>{text}</span>;
});
export const Rich = ({ text }: { text: string }) => <div className="rich">{blocks(text).map((b, i) => b.list
  ? <ul key={i}>{b.lines.map((l, k) => <li key={k}>{inline(item(l))}</li>)}</ul>
  : <p key={i}>{b.lines.map((l, k) => <span key={k}>{k > 0 && '\n'}{inline(l)}</span>)}</p>)}</div>;
/** The words alone, for previews. */
export const plain = (text: string) => text.split('\n').map((l) => parts(bullet(l) ? item(l) : l).map((p) => p.text).join('')).filter((l) => l.trim()).join(' ');

/** The words with their line breaks, for paper: list lines keep a dot and links are written out. */
export const onPaper = (text: string) => text.replace(/\r/g, '').split('\n').map((l) => (bullet(l) ? '• ' : '') + parts(bullet(l) ? item(l) : l).map((p) => (p.href && p.href !== p.text ? `${p.text} (${p.href})` : p.text)).join('')).join('\n');

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** Stored text as HTML for the editor. Everything is escaped. */
export function toHtml(text: string) {
  const line = (l: string) => parts(l).map((p) => {
    const inner = p.href ? `<a href="${esc(p.href)}">${esc(p.text)}</a>` : esc(p.text);
    return p.bold ? `<b>${inner}</b>` : inner;
  }).join('') || '<br>';
  let html = '', open = false;
  for (const l of text.replace(/\r/g, '').split('\n')) {
    if (bullet(l) !== open) { html += open ? '</ul>' : '<ul>'; open = !open; }
    html += open ? `<li>${line(item(l))}</li>` : `<div>${line(l)}</div>`;
  }
  return html + (open ? '</ul>' : '');
}
/** What the editor holds, back as stored text. */
export function fromDom(root: Node): string {
  const walk = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) return (node.textContent ?? '').replace(/\u00a0/g, ' ').replace(/\n/g, ' ');
    if (!(node instanceof HTMLElement)) return '';
    if (node.tagName === 'BR') return '\n';
    let out = '';
    for (const child of node.childNodes) {
      const text = walk(child);
      const block = child instanceof HTMLElement && /^(DIV|P|UL|OL|LI|H[1-6]|BLOCKQUOTE)$/.test(child.tagName);
      out += block ? `${out && !out.endsWith('\n') ? '\n' : ''}${text.replace(/\n$/, '')}\n` : text;
    }
    if (node.tagName === 'LI') return `- ${out.trim().replace(/\n/g, ' ')}`;
    if (node.tagName === 'A') { const href = node.getAttribute('href') ?? ''; return /^https?:\/\/[^\s)]+$/.test(href) && out.trim() ? (out === href ? out : `[${out.trim().replace(/[[\]\n]/g, ' ')}](${href})`) : out; }
    if (/^(B|STRONG)$/.test(node.tagName)) return out.split('\n').map((l) => l.replace(/^(\s*)(.*?)(\s*)$/, (_, a, b, c) => (b ? `${a}**${b.replace(/\*\*/g, '')}**${c}` : l))).join('\n');
    return out;
  };
  return walk(root).replace(/\n{3,}/g, '\n\n').trim();
}
