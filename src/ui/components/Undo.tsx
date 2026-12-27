import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { config } from '../../config';
import { db } from '../../data/db';
import { revert, type Undo } from '../../data/repos/commit';

// 元に戻すバー。docs/spec.md > 画面仕様 > 共通部品
// 操作の直後に下に出し、押すと直前の操作を取り消す。シートを開いている間は上に出す（theme.css）。

interface Notice {
  message: string;
  undo?: Undo;
  /** 一緒に並べるボタン（「買い物リストへ」など） */
  action?: { label: string; run: () => void };
}

const NoticeContext = createContext<(n: Notice) => void>(() => {});

/** 結果を知らせる。undo を渡すと「元に戻す」が付く */
export const useNotice = () => useContext(NoticeContext);

export function NoticeProvider({ children }: { children: ReactNode }) {
  const [notice, setNotice] = useState<(Notice & { key: number }) | null>(null);
  const show = useCallback((n: Notice) => setNotice({ ...n, key: Date.now() + Math.random() }), []);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), config.undoDurationMs);
    return () => clearTimeout(timer);
  }, [notice]);

  const bar = useMemo(
    () => (
      <div data-notice role="status" className="notice pointer-events-none fixed inset-x-3 z-50 mx-auto max-w-xl">
        {notice && (
          <div
            key={notice.key}
            className="pointer-events-auto flex min-h-12 items-center gap-1 rounded-xl bg-ink py-1 pr-1 pl-4 text-sm text-bg shadow-lg"
          >
            <span className="flex-1 py-2">{notice.message}</span>
            {notice.action && (
              <button
                type="button"
                className="min-h-11 shrink-0 px-3 font-semibold"
                onClick={() => {
                  notice.action?.run();
                  setNotice((cur) => (cur?.key === notice.key ? null : cur));
                }}
              >
                {notice.action.label}
              </button>
            )}
            {notice.undo && notice.undo.length > 0 && (
              <button
                type="button"
                className="min-h-11 shrink-0 px-3 font-semibold underline underline-offset-4"
                onClick={() => {
                  if (notice.undo) void revert(db, notice.undo);
                  setNotice(null);
                }}
              >
                元に戻す
              </button>
            )}
          </div>
        )}
      </div>
    ),
    [notice],
  );

  return (
    <NoticeContext value={show}>
      {children}
      {createPortal(bar, document.body)}
    </NoticeContext>
  );
}
