import { useCallback, useEffect, useRef, useState } from 'react';
import { beep, prepareBeep } from '../../../platform/beep';
import { IconClose } from '../../components/icons';

// 調理中のタイマー。複数を同時に動かせる。アプリを開いている間だけ動く。
// docs/spec.md > 画面仕様 > 調理モード

interface Timer {
  id: number;
  label: string;
  endsAt: number;
  done: boolean;
}

export interface Timers {
  list: Timer[];
  now: number;
  start: (label: string, minutes: number) => void;
  stop: (id: number) => void;
}

export function useTimers(): Timers {
  const [list, setList] = useState<Timer[]>([]);
  const [now, setNow] = useState(() => Date.now());
  const nextId = useRef(1);
  const running = list.some((t) => !t.done);

  useEffect(() => {
    if (!running) return;
    const tick = () => {
      const time = Date.now();
      setNow(time);
      setList((cur) => {
        if (!cur.some((t) => !t.done && t.endsAt <= time)) return cur;
        return cur.map((t) => (t.endsAt <= time ? { ...t, done: true } : t));
      });
    };
    const timer = setInterval(tick, 250);
    return () => clearInterval(timer);
  }, [running]);

  // 終わったタイマーがある間、止めるまで鳴らし続ける
  const finished = list.some((t) => t.done);
  useEffect(() => {
    if (!finished) return;
    beep();
    const again = setInterval(beep, 4000);
    return () => clearInterval(again);
  }, [finished]);

  const start = useCallback((label: string, minutes: number) => {
    prepareBeep();
    const time = Date.now();
    setNow(time);
    setList((cur) => [...cur, { id: nextId.current++, label, endsAt: time + minutes * 60_000, done: false }]);
  }, []);
  const stop = useCallback((id: number) => setList((cur) => cur.filter((t) => t.id !== id)), []);
  return { list, now, start, stop };
}

const clock = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export function TimerBar({ timers }: { timers: Timers }) {
  if (timers.list.length === 0) return null;
  return (
    <ul className="mx-auto max-w-xl">
      {timers.list.map((t) => (
        <li
          key={t.id}
          role={t.done ? 'alert' : undefined}
          className={`flex min-h-14 items-center gap-3 border-b border-line pl-5 ${t.done ? 'timer-done bg-danger-bg text-danger' : 'bg-surface'}`}
        >
          <span className="flex-1">
            {t.label}
            {t.done && 'の時間です'}
          </span>
          <span className="text-2xl tabular-nums">{t.done ? '' : clock(t.endsAt - timers.now)}</span>
          <button
            type="button"
            onClick={() => timers.stop(t.id)}
            aria-label={`${t.label}のタイマーを止める`}
            className="flex min-h-14 min-w-14 items-center justify-center px-3 font-semibold"
          >
            {t.done ? '止める' : <IconClose className="size-5" />}
          </button>
        </li>
      ))}
    </ul>
  );
}
