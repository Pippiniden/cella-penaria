import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, Ref } from 'react';

// 入力とボタンの共通部品。タップ領域は最小 44px、文字入力は 16px（iOS の自動拡大を避ける）。
// 角丸は操作で 8px、チップ（ラベル）で 4px に揃える。

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'plain' | 'danger' };

const VARIANT = {
  primary: 'bg-accent text-on-accent font-semibold',
  secondary: 'bg-surface border border-accent/40 text-accent font-semibold',
  plain: 'text-accent font-semibold',
  danger: 'text-danger font-semibold',
} as const;

export function Button({ variant = 'secondary', className = '', ...props }: ButtonProps) {
  return (
    <button
      type="button"
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-[0.9375rem] disabled:opacity-50 ${VARIANT[variant]} ${className}`}
      {...props}
    />
  );
}

export function TextInput({
  className = '',
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { ref?: Ref<HTMLInputElement> }) {
  return (
    <input
      className={`min-h-11 w-full rounded-lg border border-line bg-surface px-3 text-base placeholder:text-muted ${className}`}
      {...props}
    />
  );
}

/** 見出しつきの入力欄。中身がチップの並びのときは group を付けて、読み上げでひとまとまりにする */
export function Field({
  label,
  hint,
  group = false,
  children,
}: {
  label: string;
  hint?: string;
  group?: boolean;
  children: ReactNode;
}) {
  return (
    <div {...(group ? { role: 'group', 'aria-label': label } : {})} className="py-2">
      <p className="pb-1.5 text-sm font-semibold text-muted">{label}</p>
      {children}
      {hint && <p className="pt-1 text-sm text-muted">{hint}</p>}
    </div>
  );
}

interface Option<T extends string> {
  value: T;
  label: string;
}

/** 2〜3択の切り替え */
export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  className = '',
}: {
  label: string;
  value: T;
  options: readonly Option<T>[];
  onChange: (v: T) => void;
  className?: string;
}) {
  return (
    <div role="group" aria-label={label} className={`flex rounded-lg bg-surface-2 p-0.5 text-sm ${className}`}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={`min-h-11 flex-1 rounded-md px-1 whitespace-nowrap ${value === o.value ? 'bg-raised font-semibold text-accent shadow-sm' : 'text-muted'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** 選べるチップ。見た目は小さくても、押せる範囲は 44px 取る */
export function Chip({
  selected = false,
  dashed = false,
  label,
  children,
  onClick,
}: {
  selected?: boolean;
  dashed?: boolean;
  /** 見た目の文字だけで足りないときの読み上げ */
  label?: string;
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-label={label}
      onClick={onClick}
      className="flex min-h-11 shrink-0 items-center"
    >
      <span
        className={`flex min-h-9 items-center gap-1 rounded-sm border px-3 text-[0.9375rem] whitespace-nowrap ${
          selected ? 'border-accent bg-accent font-semibold text-on-accent' : 'border-accent/35 bg-surface'
        } ${dashed ? 'border-dashed' : ''}`}
      >
        {children}
      </span>
    </button>
  );
}

export function Stepper({
  label,
  value,
  min = 0,
  max = Infinity,
  suffix = '',
  onChange,
}: {
  label: string;
  value: number;
  min?: number;
  max?: number;
  suffix?: string;
  onChange: (v: number) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex items-center gap-1">
      <button
        type="button"
        aria-label="減らす"
        disabled={value <= min}
        onClick={() => onChange(Math.max(min, value - 1))}
        className="size-11 rounded-lg border border-accent/40 bg-surface text-xl text-accent disabled:opacity-40"
      >
        −
      </button>
      <output className={`px-1 text-center text-lg tabular-nums ${suffix ? 'min-w-16' : 'min-w-10'}`}>
        {value}
        {suffix && <span className="ml-0.5 text-sm text-muted">{suffix}</span>}
      </output>
      <button
        type="button"
        aria-label="増やす"
        disabled={value >= max}
        onClick={() => onChange(Math.min(max, value + 1))}
        className="size-11 rounded-lg border border-accent/40 bg-surface text-xl text-accent disabled:opacity-40"
      >
        ＋
      </button>
    </div>
  );
}

/** 見出しと、その中身。一覧なら中身に .band を使う */
export function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="mt-6 first:mt-2">
      <div className="flex min-h-9 items-center justify-between gap-3 pb-1">
        <h2 className="font-label text-lg font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** 一覧の中の小見出し（期限の区分、売り場など） */
export function GroupTitle({ children }: { children: ReactNode }) {
  return <h2 className="pt-5 pb-1.5 text-sm font-semibold text-muted">{children}</h2>;
}

/** 画面の下に固定する操作。下部タブがあればその上に出す */
export function ActionBar({ aboveTabs = false, children }: { aboveTabs?: boolean; children: ReactNode }) {
  return (
    <div
      data-actionbar
      className={`fixed inset-x-0 z-10 border-t border-line bg-bg ${aboveTabs ? 'bottom-[calc(3.5rem+env(safe-area-inset-bottom))]' : 'pb-safe bottom-0'}`}
    >
      <div className="mx-auto flex max-w-xl gap-2 px-4 py-2.5">{children}</div>
    </div>
  );
}
