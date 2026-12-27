import { useRef, type PointerEvent, type ReactNode } from 'react';

// 左右のスワイプで操作する行。docs/spec.md > 画面仕様 > 在庫
// スワイプできない人のために、同じ操作を必ずタップでもできるようにしておくこと（編集シートなど）。

interface Props {
  /** 右へ */
  right: { label: string; run: () => void };
  /** 左へ */
  left: { label: string; run: () => void };
  onTap: () => void;
  children: ReactNode;
}

const START_PX = 10;

export function SwipeRow({ right, left, onTap, children }: Props) {
  const row = useRef<HTMLDivElement>(null);
  const front = useRef<HTMLButtonElement>(null);
  const drag = useRef<{ x: number; y: number; dx: number; active: boolean } | null>(null);
  const swiped = useRef(false);

  const move = (dx: number, animate: boolean) => {
    if (!front.current || !row.current) return;
    front.current.style.transition = animate ? 'transform 0.18s ease-out' : 'none';
    front.current.style.transform = dx === 0 ? '' : `translateX(${dx}px)`;
    row.current.dataset.swipe = dx > 0 ? 'right' : dx < 0 ? 'left' : '';
  };

  const onDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    swiped.current = false;
    drag.current = { x: e.clientX, y: e.clientY, dx: 0, active: false };
  };
  const onMove = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    if (!d.active) {
      if (Math.abs(dx) < START_PX || Math.abs(dx) < Math.abs(e.clientY - d.y)) return;
      d.active = true;
      swiped.current = true;
      front.current?.setPointerCapture(e.pointerId);
    }
    d.dx = dx;
    move(dx, false);
  };
  const onEnd = (cancelled: boolean) => {
    const d = drag.current;
    drag.current = null;
    if (!d?.active) return;
    const width = row.current?.offsetWidth ?? 0;
    if (cancelled || Math.abs(d.dx) < Math.min(140, width * 0.35)) {
      move(0, true);
      return;
    }
    move(d.dx > 0 ? width : -width, true);
    (d.dx > 0 ? right : left).run();
  };

  return (
    <div ref={row} className="group relative overflow-hidden bg-surface-2">
      <div aria-hidden className="absolute inset-0 flex items-center justify-between px-4 text-sm font-semibold">
        <span className="text-ok opacity-0 group-data-[swipe=right]:opacity-100">{right.label}</span>
        <span className="text-danger opacity-0 group-data-[swipe=left]:opacity-100">{left.label}</span>
      </div>
      <button
        ref={front}
        type="button"
        className="swipe-row relative flex min-h-13 w-full items-center justify-between gap-3 bg-surface px-4 text-left text-[1.0625rem] select-none"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={() => onEnd(false)}
        onPointerCancel={() => onEnd(true)}
        onClick={() => {
          if (!swiped.current) onTap();
        }}
      >
        {children}
      </button>
    </div>
  );
}
