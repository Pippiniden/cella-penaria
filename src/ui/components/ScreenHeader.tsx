import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { IconBack, IconSettings } from './icons';

// 画面上部の見出し。右上は既定で設定へのリンク。

interface Props {
  title: string;
  /** 戻るボタンを出す */
  back?: boolean;
  /** 右上の中身を差し替える（null で何も出さない） */
  right?: ReactNode | null;
  /** 見出しの横に小さく添える文字（日付など） */
  note?: string;
  /** 戻るボタンの動きを差し替える */
  onBack?: () => void;
  /** PC 幅で2列にする画面 */
  wide?: boolean;
}

export function SettingsLink() {
  return (
    <Link to="/settings" className="grid size-11 place-items-center rounded-full text-muted" aria-label="設定">
      <IconSettings className="size-6" />
    </Link>
  );
}

export function ScreenHeader({ title, back = false, right, note, onBack, wide = false }: Props) {
  const navigate = useNavigate();
  return (
    <header className="pt-safe sticky top-0 z-10 bg-bg">
      <div className={`mx-auto flex h-14 items-center gap-1 px-2 ${wide ? 'max-w-5xl' : 'max-w-xl'}`}>
        {back ? (
          <button
            type="button"
            onClick={onBack ?? (() => navigate(-1))}
            className="grid size-11 place-items-center rounded-full text-ink"
            aria-label="戻る"
          >
            <IconBack className="size-6" />
          </button>
        ) : (
          <span className="w-2" />
        )}
        <h1 className="flex-1 truncate font-label text-[1.375rem] font-semibold">
          {title}
          {note && <span className="ml-2.5 text-base text-muted">{note}</span>}
        </h1>
        {right === undefined ? <SettingsLink /> : right}
      </div>
    </header>
  );
}
