import type { Level, Location, TrackingType } from '../../data/types';
import { addDays, todayStr } from '../../domain/date';
import { expiryLabel } from '../../domain/expiry';
import type { StockInput } from '../../domain/stock-changes';
import { Chip, Field, Segmented, Stepper, TextInput } from './controls';

// 在庫の状態・期限・保管場所の入力。追加シートと編集シートで共通。

export const LEVEL_OPTIONS = [
  { value: 'enough', label: 'ある' },
  { value: 'low', label: '少ない' },
  { value: 'none', label: 'ない' },
] as const satisfies readonly { value: Level; label: string }[];

const AMOUNT_OPTIONS = [
  { value: 'enough', label: 'ある' },
  { value: 'low', label: '少し' },
  { value: 'count', label: '個数' },
] as const;

const QUICK_DAYS = [
  [0, '今日'],
  [1, '明日'],
  [3, '3日'],
  [7, '1週間'],
  [30, '1か月'],
] as const;

interface Props {
  tracking: TrackingType;
  value: StockInput;
  locations: Location[];
  onChange: (v: StockInput) => void;
}

export function StockFields({ tracking, value, locations, onChange }: Props) {
  const today = todayStr();
  const set = (patch: Partial<StockInput>) => onChange({ ...value, ...patch });
  const amount = value.count !== null ? 'count' : value.level === 'low' ? 'low' : 'enough';

  return (
    <>
      {tracking === 'quantity' ? (
        <Field label="残量">
          <Segmented label="残量" value={value.level} options={LEVEL_OPTIONS} onChange={(level) => set({ level })} />
        </Field>
      ) : (
        <>
          <Field label="量">
            <Segmented
              label="量"
              value={amount}
              options={AMOUNT_OPTIONS}
              onChange={(v) => (v === 'count' ? set({ count: 1, level: 'enough' }) : set({ count: null, level: v }))}
            />
            {value.count !== null && (
              <div className="pt-2">
                <Stepper label="個数" value={value.count} min={1} onChange={(count) => set({ count })} />
              </div>
            )}
          </Field>
          <Field label={`期限：${expiryLabel(value.expiresOn, today)}`} group>
            <div className="flex flex-wrap gap-x-1.5">
              {QUICK_DAYS.map(([days, label]) => {
                const date = addDays(today, days);
                return (
                  <Chip key={days} selected={value.expiresOn === date} onClick={() => set({ expiresOn: date })}>
                    {label}
                  </Chip>
                );
              })}
              <Chip selected={value.expiresOn === null} onClick={() => set({ expiresOn: null })}>
                なし
              </Chip>
            </div>
            <TextInput
              type="date"
              aria-label="期限の日付"
              className="mt-1"
              value={value.expiresOn ?? ''}
              onChange={(e) => set({ expiresOn: e.target.value || null })}
            />
          </Field>
        </>
      )}
      <Field label="保管場所" group>
        <div className="flex flex-wrap gap-x-1.5">
          {locations.map((l) => (
            <Chip key={l.id} selected={value.locationId === l.id} onClick={() => set({ locationId: l.id })}>
              {l.name}
            </Chip>
          ))}
        </div>
      </Field>
    </>
  );
}
