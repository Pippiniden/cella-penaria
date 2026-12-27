import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react';

// 入力とボタンの共通部品。タップ領域は最小 44px、文字入力は 16px（iOS の自動拡大を避ける）。

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'plain' | 'danger' };

const VARIANT = {
  primary: 'bg-accent text-on-accent font-semibold',
  secondary: 'bg-surface border border-line font-semibold',
  plain: 'text-accent font-semibold',
  danger: 'text-danger font-semibold',
} as const;

export function Button({ variant = 'secondary', className = '', ...props }: ButtonProps) {
  return (
    <button
      type="button"
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm disabled:opacity-50 ${VARIANT[variant]} ${className}`}
      {...props}
    />
  );
}

export function TextInput({ className = '', ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={`min-h-11 w-full rounded-xl border border-line bg-surface px-3 text-base placeholder:text-muted ${className}`}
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
      <p className="px-1 pb-1.5 text-xs text-muted">{label}</p>
      {children}
      {hint && <p className="px-1 pt-1 text-xs text-muted">{hint}</p>}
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
    <div role="group" aria-label={label} className={`flex rounded-xl bg-surface-2 p-1 text-sm ${className}`}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={`min-h-11 flex-1 rounded-lg px-2 ${value === o.value ? 'bg-raised font-semibold shadow-sm' : 'text-muted'}`}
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
  children,
  onClick,
}: {
  selected?: boolean;
  dashed?: boolean;
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <button type="button" aria-pressed={selected} onClick={onClick} className="flex min-h-11 items-center">
      <span
        className={`flex min-h-9 items-center rounded-full border px-3.5 text-sm whitespace-nowrap ${
          selected ? 'border-accent bg-accent font-semibold text-on-accent' : 'border-line bg-surface'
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
  onChange,
}: {
  label: string;
  value: number;
  min?: number;
  onChange: (v: number) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex items-center gap-1">
      <button
        type="button"
        aria-label="減らす"
        disabled={value <= min}
        onClick={() => onChange(Math.max(min, value - 1))}
        className="size-11 rounded-xl border border-line bg-surface text-xl disabled:opacity-40"
      >
        −
      </button>
      <output className="min-w-10 text-center text-lg tabular-nums">{value}</output>
      <button
        type="button"
        aria-label="増やす"
        onClick={() => onChange(value + 1)}
        className="size-11 rounded-xl border border-line bg-surface text-xl"
      >
        ＋
      </button>
    </div>
  );
}
