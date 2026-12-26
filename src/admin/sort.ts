import { useRef, useState, type CSSProperties, type PointerEvent } from 'react';

type Drag = { id: string; from: number; to: number; dy: number; step: number };
/**
 * Rows dragged by a grip, with mouse, pen or finger. The rows only slide while held and are reordered on letting go:
 * moving the held element in the page would make the browser drop the pointer.
 * Put `box` on the list (its children are the rows, in the order of `ids`) and `style(id)` on each row.
 */
export function useSort(ids: string[], move: (from: number, to: number) => void) {
  const box = useRef<HTMLUListElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const grab = (id: string) => (e: PointerEvent<HTMLElement>) => {
    if (e.button || drag) return;
    e.preventDefault();
    const grip = e.currentTarget, from = ids.indexOf(id), start = e.clientY + window.scrollY;
    const rows = [...box.current!.children].map((c) => { const r = c.getBoundingClientRect(); return { top: r.top + window.scrollY, h: r.height }; });
    const gap = rows.length > 1 ? rows[1].top - rows[0].top - rows[0].h : 0, me = rows[from], last = rows[rows.length - 1];
    let y = e.clientY, now: Drag = { id, from, to: from, dy: 0, step: me.h + gap };
    grip.setPointerCapture(e.pointerId);
    const follow = () => {
      const dy = Math.min(last.top + last.h - me.top - me.h + 12, Math.max(rows[0].top - me.top - 12, y + window.scrollY - start));
      let to = from;
      rows.forEach((r, k) => {
        const middle = r.top + r.h / 2;
        if (k > from && me.top + me.h + dy > middle) to = k;
        if (k < from && me.top + dy < middle) to = Math.min(to, k);
      });
      now = { ...now, to, dy }; setDrag(now);
    };
    const edge = setInterval(() => {
      const by = y > window.innerHeight - 70 ? 10 : y < 130 ? -10 : 0;
      if (by) { window.scrollBy(0, by); follow(); }
    }, 16);
    const moved = (v: globalThis.PointerEvent) => { y = v.clientY; follow(); };
    const end = (v: Event) => {
      clearInterval(edge);
      grip.removeEventListener('pointermove', moved); grip.removeEventListener('pointerup', end); grip.removeEventListener('pointercancel', end); grip.removeEventListener('lostpointercapture', end);
      setDrag(null);
      if (v.type === 'pointerup' && now.to !== from) move(from, now.to);
    };
    grip.addEventListener('pointermove', moved); grip.addEventListener('pointerup', end); grip.addEventListener('pointercancel', end); grip.addEventListener('lostpointercapture', end);
    follow();
  };
  const style = (id: string): CSSProperties | undefined => {
    if (!drag) return;
    if (id === drag.id) return { transform: `translateY(${drag.dy}px)`, zIndex: 3, position: 'relative' };
    const k = ids.indexOf(id), { from, to, step } = drag;
    return { transition: 'transform .18s', transform: k > from && k <= to ? `translateY(${-step}px)` : k < from && k >= to ? `translateY(${step}px)` : undefined };
  };
  return { box, grab, style, held: drag?.id };
}
export const reorder = <T,>(list: T[], from: number, to: number) => { const out = [...list]; out.splice(to, 0, ...out.splice(from, 1)); return out; };
