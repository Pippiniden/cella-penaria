import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db } from '../../../data/db';
import { alive } from '../../../data/repos/base';
import { commit } from '../../../data/repos/commit';
import { listStockView, type StockView } from '../../../data/repos/stock';
import type { Level } from '../../../data/types';
import { todayStr } from '../../../domain/date';
import {
  EXPIRY_BUCKET_LABEL,
  EXPIRY_BUCKET_ORDER,
  expiryBucket,
  expiryLabel,
  type ExpiryBucket,
} from '../../../domain/expiry';
import { addToShopping } from '../../actions/stock';
import { useOpenAddStock } from '../../components/AddStock';
import { Button, Chip, Segmented } from '../../components/controls';
import { EmptyState } from '../../components/EmptyState';
import { ScreenHeader } from '../../components/ScreenHeader';
import { LEVEL_OPTIONS } from '../../components/StockFields';
import { SwipeRow } from '../../components/SwipeRow';
import { useNotice } from '../../components/Undo';
import { useMaster, type Master } from '../../hooks/useMaster';
import { StockEditSheet, useEndStock } from './StockEditSheet';

// 在庫。docs/spec.md > 画面仕様 > 在庫

type View = 'fridge' | 'pantry';

const VIEW_OPTIONS = [
  { value: 'fridge', label: '冷蔵庫' },
  { value: 'pantry', label: '調味料・ストック' },
] as const;

const BADGE: Record<ExpiryBucket, string> = {
  expired: 'bg-danger-bg text-danger',
  soon: 'bg-danger-bg text-danger',
  week: 'bg-warn-bg text-warn',
  later: 'text-muted',
  none: 'text-muted',
};

export function StockScreen() {
  const [view, setView] = useState<View>('fridge');
  const [editing, setEditing] = useState<StockView | null>(null);
  const items = useLiveQuery(() => listStockView(db), []);
  const master = useMaster();

  return (
    <>
      <ScreenHeader title="在庫" />
      <div className="mx-auto max-w-xl px-4 pb-20">
        <Segmented label="表示する在庫" value={view} options={VIEW_OPTIONS} onChange={setView} />
        {items &&
          (view === 'fridge' ? (
            <FridgeView items={items.filter((i) => i.tracking === 'expiry')} master={master} onEdit={setEditing} />
          ) : (
            <PantryView items={items.filter((i) => i.tracking === 'quantity')} master={master} onEdit={setEditing} />
          ))}
      </div>
      {editing && (
        <StockEditSheet item={editing} locations={master.locations} onClose={() => setEditing(null)} />
      )}
    </>
  );
}

interface ViewProps {
  items: StockView[];
  master: Master;
  onEdit: (i: StockView) => void;
}

function EmptyStock({ message }: { message: string }) {
  const open = useOpenAddStock();
  return (
    <EmptyState
      message={message}
      action={
        <Button variant="primary" onClick={open}>
          食材を追加
        </Button>
      }
    />
  );
}

function FridgeView({ items, master, onEdit }: ViewProps) {
  const [locationId, setLocationId] = useState<string | null>(null);
  const endStock = useEndStock();
  const today = todayStr();
  if (items.length === 0) return <EmptyStock message="冷蔵庫の食材はまだありません" />;

  // 在庫のある場所だけをチップにする
  const places = master.locations.filter((l) => items.some((i) => i.locationId === l.id));
  const active = places.some((l) => l.id === locationId) ? locationId : null;
  const shown = items
    .filter((i) => active === null || i.locationId === active)
    .sort((a, b) => (a.expiresOn ?? '9999').localeCompare(b.expiresOn ?? '9999'));

  return (
    <>
      {places.length > 1 && (
        <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pt-2">
          <Chip selected={active === null} onClick={() => setLocationId(null)}>
            すべて
          </Chip>
          {places.map((l) => (
            <Chip key={l.id} selected={active === l.id} onClick={() => setLocationId(l.id)}>
              {l.name}
            </Chip>
          ))}
        </div>
      )}
      {EXPIRY_BUCKET_ORDER.map((bucket) => {
        const rows = shown.filter((i) => expiryBucket(i.expiresOn, today) === bucket);
        if (rows.length === 0) return null;
        return (
          <section key={bucket} className="mt-3">
            <h2 className="px-1 pb-1 text-xs text-muted">{EXPIRY_BUCKET_LABEL[bucket]}</h2>
            <ul className="divide-y divide-line overflow-hidden rounded-xl">
              {rows.map((i) => (
                <li key={`${i.id}-${i.updatedAt}`}>
                  <SwipeRow
                    right={{ label: '使い切り', run: () => void endStock(i, 'used') }}
                    left={{ label: '廃棄', run: () => void endStock(i, 'discarded') }}
                    onTap={() => onEdit(i)}
                  >
                    <span className="min-w-0">
                      {i.name}
                      {i.count !== null && <span className="ml-1.5 text-muted">×{i.count}</span>}
                      {i.count === null && i.level === 'low' && <span className="ml-1.5 text-sm text-muted">少し</span>}
                    </span>
                    {i.expiresOn !== null && (
                      <span className={`shrink-0 rounded-md px-2 py-0.5 text-xs ${BADGE[bucket]}`}>
                        {expiryLabel(i.expiresOn, today)}
                      </span>
                    )}
                  </SwipeRow>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </>
  );
}

const LEVEL_RANK: Record<Level, number> = { none: 0, low: 1, enough: 2 };

function PantryView({ items, master, onEdit }: ViewProps) {
  const notice = useNotice();
  if (items.length === 0) return <EmptyStock message="調味料・ストックはまだありません" />;

  const setLevel = async (item: StockView, level: Level) => {
    if (item.level === level) return;
    const row = await db.stock.get(item.id);
    if (!row) return;
    const undo = await commit(db, [{ store: 'stock', put: { ...row, level } }]);
    const ingredient = master.ingredients.find((i) => i.id === item.ingredientId);
    const listed = alive(await db.shopping.toArray()).some((s) => s.ingredientId === item.ingredientId && !s.checked);
    const label = LEVEL_OPTIONS.find((o) => o.value === level)?.label ?? '';
    notice({
      message: `${item.name}を「${label}」にしました`,
      undo,
      action:
        level !== 'enough' && ingredient && !listed
          ? {
              label: '買い物リストへ',
              run: () =>
                void addToShopping([{ ingredient }], 'stock').then((r) =>
                  notice({ message: `${ingredient.name}を買い物リストに追加しました`, undo: r.undo }),
                ),
            }
          : undefined,
    });
  };

  const known = new Set(master.locations.map((l) => l.id));
  const groups = [
    ...master.locations.map((l) => ({ id: l.id, name: l.name, rows: items.filter((i) => i.locationId === l.id) })),
    { id: 'unknown', name: 'その他', rows: items.filter((i) => !known.has(i.locationId)) },
  ];

  return groups.map(({ id, name, rows }) =>
    rows.length === 0 ? null : (
      <section key={id} className="mt-3">
        <h2 className="px-1 pb-1 text-xs text-muted">{name}</h2>
        <ul className="divide-y divide-line overflow-hidden rounded-xl bg-surface">
          {rows
            .sort((a, b) => LEVEL_RANK[a.level] - LEVEL_RANK[b.level] || a.name.localeCompare(b.name, 'ja'))
            .map((i) => (
              <li key={i.id} className="flex items-center gap-2 py-1 pr-2">
                <button type="button" onClick={() => onEdit(i)} className="min-h-11 min-w-0 flex-1 truncate pl-4 text-left">
                  {i.name}
                </button>
                <Segmented
                  label={`${i.name}の残量`}
                  value={i.level}
                  options={LEVEL_OPTIONS}
                  onChange={(level) => void setLevel(i, level)}
                  className="w-44 shrink-0 text-xs!"
                />
              </li>
            ))}
        </ul>
      </section>
    ),
  );
}
