import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { IconBack, IconClose } from './icons';

// 下からせり上がるシート。背景のタップ・Esc・Android の戻る操作で閉じる。

interface Props {
  title: string;
  onClose: () => void;
  /** 渡すと、閉じるボタンの反対側に戻るボタンを出す */
  onBack?: () => void;
  /** 下に固定する操作（「追加」など） */
  footer?: ReactNode;
  /** 中身が少なくても高さを保つ（検索欄がキーボードに隠れないように） */
  tall?: boolean;
  children: ReactNode;
}

interface CloseWatcherLike {
  onclose: (() => void) | null;
  destroy: () => void;
}

let openCount = 0;

export function Sheet({ title, onClose, onBack, footer, tall = false, children }: Props) {
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    const root = document.getElementById('root');
    const previous = document.activeElement;
    openCount += 1;
    if (root) root.inert = true;
    panel.current?.focus();

    const Watcher = (window as { CloseWatcher?: new () => CloseWatcherLike }).CloseWatcher;
    let stop: () => void;
    if (Watcher) {
      const watcher = new Watcher();
      watcher.onclose = () => close.current();
      stop = () => watcher.destroy();
    } else {
      const onKey = (e: KeyboardEvent) => {
        if (e.key === 'Escape') close.current();
      };
      document.addEventListener('keydown', onKey);
      stop = () => document.removeEventListener('keydown', onKey);
    }
    return () => {
      stop();
      openCount -= 1;
      if (root && openCount === 0) root.inert = false;
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, []);

  return createPortal(
    <div data-sheet className="fixed inset-0 z-40 flex items-end justify-center">
      <div className="sheet-backdrop absolute inset-0 bg-black/40" onClick={onClose} />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={`sheet-panel relative flex max-h-[88dvh] w-full max-w-xl flex-col rounded-t-[14px] bg-bg outline-none ${tall ? 'h-[88dvh]' : ''}`}
      >
        <div className="flex h-14 shrink-0 items-center gap-1 px-2">
          {onBack ? (
            <button type="button" onClick={onBack} aria-label="戻る" className="grid size-11 place-items-center">
              <IconBack className="size-6" />
            </button>
          ) : (
            <span className="w-2" />
          )}
          <h2 className="flex-1 truncate font-label text-xl font-semibold">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="閉じる"
            className="grid size-11 place-items-center text-muted"
          >
            <IconClose className="size-6" />
          </button>
        </div>
        <div className={`min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-0.5 ${footer ? 'pb-4' : 'sheet-end'}`}>
          {children}
        </div>
        {footer && <div className="sheet-end shrink-0 border-t border-line px-4 pt-3">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
