import { IconPlus } from './icons';

// 右下の追加ボタン。docs/spec.md > 画面仕様

export function Fab({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <div data-fab className="pointer-events-none fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-20 mx-auto flex max-w-xl justify-end px-4">
      <button
        type="button"
        aria-label={label}
        onClick={onClick}
        className="pointer-events-auto grid size-14 place-items-center rounded-full bg-accent text-on-accent shadow-lg"
      >
        <IconPlus className="size-7" />
      </button>
    </div>
  );
}
