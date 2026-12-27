import { config } from '../../../config';
import type { StockView } from '../../../data/repos/stock';
import { addDays, diffDays } from '../../../domain/date';

// 期限の札。食材名を縦に書いた札を、期限の日のレールに吊るす。docs/spec.md > 画面仕様 > 今日
// このアプリで一番目立たせる部品なので、まわりは静かにしておくこと。

const WEEKDAY = ['日', '月', '火', '水', '木', '金', '土'];
const MAX_CHARS = 9;

interface Day {
  key: string;
  label: string;
  /** 日付の数字（今日・明日・過ぎたもの以外） */
  date: string | null;
  spoken: string;
  items: StockView[];
}

function daysOf(items: StockView[], today: string): Day[] {
  const left = (i: StockView) => diffDays(today, i.expiresOn ?? '9999-12-31');
  const overdue = items.filter((i) => left(i) < 0);
  const days = Array.from({ length: config.homeBoardDays }, (_, d): Day => {
    const date = addDays(today, d);
    const weekday = WEEKDAY[new Date(`${date}T00:00:00Z`).getUTCDay()] ?? '';
    const label = d === 0 ? '今日' : d === 1 ? '明日' : weekday;
    return {
      key: date,
      label,
      date: d < 2 ? null : String(Number(date.slice(8))),
      spoken: d < 2 ? `${label}まで` : `${Number(date.slice(5, 7))}月${Number(date.slice(8))}日まで`,
      items: items.filter((i) => left(i) === d),
    };
  });
  return overdue.length === 0
    ? days
    : [{ key: 'overdue', label: '過ぎた', date: null, spoken: '期限切れ', items: overdue }, ...days];
}

/** この板に出る在庫（期限切れ〜板の最後の日） */
export const boardItems = (items: StockView[], today: string): StockView[] =>
  items
    .filter((i) => i.tracking === 'expiry' && i.expiresOn !== null && diffDays(today, i.expiresOn) < config.homeBoardDays)
    .sort((a, b) => (a.expiresOn ?? '').localeCompare(b.expiresOn ?? ''));

export function ExpiryBoard({
  items,
  today,
  onPick,
}: {
  items: StockView[];
  today: string;
  onPick: (i: StockView) => void;
}) {
  return (
    <div className="hscroll -mx-4 pb-2" role="region" aria-label="期限の札" tabIndex={0}>
      <ol className="flex w-max min-w-full">
        {daysOf(items, today).map((day, n, all) => {
          const urgent = day.key === 'overdue' || day.label === '今日';
          return (
            <li key={day.key} className={`flex flex-col ${n === 0 ? '*:pl-4' : ''} ${n === all.length - 1 ? 'flex-1' : ''}`} aria-label={day.spoken}>
              <div
                aria-hidden
                className={`flex h-11 min-w-11 items-end gap-1 px-1.5 pb-1.5 leading-none whitespace-nowrap ${
                  day.items.length === 0 ? 'text-muted' : urgent ? 'font-semibold text-danger' : 'font-semibold'
                }`}
              >
                <span className={day.date === null ? 'text-[0.9375rem]' : 'text-sm'}>{day.label}</span>
                {day.date && <span className="text-xs tabular-nums">{day.date}</span>}
              </div>
              <div className="h-1 bg-accent" />
              <ul className="flex min-h-36 gap-1.5 px-1">
                {day.items.map((i) => (
                  <li key={i.id}>
                    <button
                      type="button"
                      onClick={() => onPick(i)}
                      aria-label={`${i.name} ${day.spoken}`}
                      className={`fuda ${urgent ? 'fuda-now' : day.label === '明日' ? 'fuda-next' : ''}`}
                    >
                      <span>{i.name.length > MAX_CHARS ? `${i.name.slice(0, MAX_CHARS - 1)}…` : i.name}</span>
                      {i.count !== null && i.count > 1 && (
                        <span className="text-sm">
                          <span className="tcy">{i.count}</span>個
                        </span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
