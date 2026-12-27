import { IconPlus } from './icons';

// 右下の追加ボタン。何を足すのかを文字でも出す。docs/spec.md > 画面仕様

export function Fab({ text, label, onClick }: { text: string; label: string; onClick: () => void }) {
  return (
    <div
      data-fab
      className="pointer-events-none fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-20 mx-auto flex max-w-xl justify-end px-4"
    >
      <button
        type="button"
        aria-label={label}
        onClick={onClick}
        className="pointer-events-auto flex h-14 items-center gap-1.5 rounded-xl bg-accent pr-5 pl-4 font-semibold text-on-accent shadow-lg"
      >
        <IconPlus className="size-6" />
        {text}
      </button>
    </div>
  );
}
