import { useState } from 'react';
import { newId } from '../../../data/repos/base';
import type { ID, Part, Recipe, Slot, TagAxis } from '../../../data/types';
import { addSlot, removeSlot } from '../../../domain/draft';
import { searchByName } from '../../../domain/normalize';
import { Button, Chip, Field, TextInput } from '../../components/controls';
import { IconClose, IconEdit } from '../../components/icons';
import { Sheet } from '../../components/Sheet';
import { PART_KINDS, PartEditorSheet } from './PartEditor';

// 切り替え（スロット）の編集。選択肢は、使い回せる「パーツ」から選ぶか、その場で作る。
// docs/spec.md > 画面仕様 > エディタ

export function SlotsEditor({
  recipe,
  parts,
  axes,
  onChange,
}: {
  recipe: Recipe;
  parts: Map<ID, Part>;
  axes: TagAxis[];
  onChange: (r: Recipe) => void;
}) {
  const setSlot = (slot: Slot) => onChange({ ...recipe, slots: recipe.slots.map((s) => (s.id === slot.id ? slot : s)) });
  return (
    <>
      {recipe.slots.map((slot) => (
        <SlotCard
          key={slot.id}
          slot={slot}
          servings={recipe.servings}
          parts={parts}
          axes={axes}
          onChange={setSlot}
          onRemove={() => onChange(removeSlot(recipe, slot.id))}
        />
      ))}
      <Field
        label="切り替えを足す"
        group
        hint={recipe.slots.length === 0 ? 'ソースだけ変えた料理を、1つのレシピにまとめられます' : undefined}
      >
        <div className="flex flex-wrap gap-x-1.5">
          {PART_KINDS.map((name) => (
            <Chip
              key={name}
              onClick={() =>
                onChange(
                  addSlot(recipe, { id: newId(), name, optionPartIds: [], defaultPartId: null, allowNone: false }),
                )
              }
            >
              ＋{name}
            </Chip>
          ))}
        </div>
      </Field>
    </>
  );
}

function SlotCard({
  slot,
  servings,
  parts,
  axes,
  onChange,
  onRemove,
}: {
  slot: Slot;
  /** レシピの人数。新しく作るパーツの初期値 */
  servings: number;
  parts: Map<ID, Part>;
  axes: TagAxis[];
  onChange: (s: Slot) => void;
  onRemove: () => void;
}) {
  const [picking, setPicking] = useState(false);
  /** null＝閉じている、'new'＝新しく作る */
  const [editing, setEditing] = useState<Part | 'new' | null>(null);

  const add = (part: Part) => {
    if (slot.optionPartIds.includes(part.id)) return;
    onChange({
      ...slot,
      optionPartIds: [...slot.optionPartIds, part.id],
      defaultPartId: slot.defaultPartId ?? (slot.allowNone && slot.optionPartIds.length > 0 ? null : part.id),
    });
  };
  const remove = (id: ID) => {
    const optionPartIds = slot.optionPartIds.filter((x) => x !== id);
    const defaultPartId = slot.defaultPartId === id ? (optionPartIds[0] ?? null) : slot.defaultPartId;
    onChange({ ...slot, optionPartIds, defaultPartId });
  };
  const radio = `default-${slot.id}`;

  return (
    <div className="mb-4 rounded-lg border border-line bg-surface">
      <div className="flex items-center gap-1 border-b border-line py-1 pr-1 pl-3">
        <input
          aria-label="切り替えの名前"
          className="min-h-11 min-w-0 flex-1 rounded-md bg-transparent px-1 font-label text-lg font-semibold"
          value={slot.name}
          onChange={(e) => onChange({ ...slot, name: e.target.value })}
        />
        <Button variant="danger" className="px-3!" onClick={onRemove}>
          外す
        </Button>
      </div>
      {slot.optionPartIds.length > 0 && <p className="px-4 pt-2 text-sm text-muted">丸を付けたものを、最初に選んでおきます</p>}
      <ul>
        {slot.optionPartIds.map((id) => {
          const part = parts.get(id);
          return (
            <li key={id} className="flex items-center pl-4">
              <label className="flex min-h-12 min-w-0 flex-1 items-center gap-3">
                <input
                  type="radio"
                  name={radio}
                  className="size-5 accent-accent"
                  checked={slot.defaultPartId === id}
                  onChange={() => onChange({ ...slot, defaultPartId: id })}
                />
                <span className="truncate">{part?.name ?? '（消えたパーツ）'}</span>
              </label>
              {part && (
                <button
                  type="button"
                  aria-label={`${part.name}を編集`}
                  onClick={() => setEditing(part)}
                  className="grid size-12 place-items-center text-accent"
                >
                  <IconEdit className="size-5" />
                </button>
              )}
              <button
                type="button"
                aria-label={`${part?.name ?? 'パーツ'}を選択肢から外す`}
                onClick={() => remove(id)}
                className="grid size-12 place-items-center text-muted"
              >
                <IconClose className="size-5" />
              </button>
            </li>
          );
        })}
        {slot.allowNone && (
          <li className="pl-4">
            <label className="flex min-h-12 items-center gap-3">
              <input
                type="radio"
                name={radio}
                className="size-5 accent-accent"
                checked={slot.defaultPartId === null}
                onChange={() => onChange({ ...slot, defaultPartId: null })}
              />
              なし
            </label>
          </li>
        )}
      </ul>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line p-3">
        <Button onClick={() => setPicking(true)}>選択肢を足す</Button>
        <label className="flex min-h-11 items-center gap-2">
          <input
            type="checkbox"
            className="size-5 accent-accent"
            checked={slot.allowNone}
            onChange={(e) =>
              onChange({
                ...slot,
                allowNone: e.target.checked,
                defaultPartId: slot.defaultPartId ?? (e.target.checked ? null : (slot.optionPartIds[0] ?? null)),
              })
            }
          />
          「なし」も選べる
        </label>
      </div>

      {picking && (
        <PartPicker
          kind={slot.name}
          parts={[...parts.values()].filter((p) => !slot.optionPartIds.includes(p.id))}
          onClose={() => setPicking(false)}
          onPick={(p) => {
            add(p);
            setPicking(false);
          }}
          onNew={() => {
            setPicking(false);
            setEditing('new');
          }}
        />
      )}
      {editing !== null && (
        <PartEditorSheet
          part={editing === 'new' ? null : editing}
          kind={slot.name}
          servings={servings}
          axes={axes}
          onClose={() => setEditing(null)}
          onSaved={(p) => {
            add(p);
            setEditing(null);
          }}
        />
      )}
    </div>
  );
}

function PartPicker({
  kind,
  parts,
  onPick,
  onNew,
  onClose,
}: {
  kind: string;
  parts: Part[];
  onPick: (p: Part) => void;
  onNew: () => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  // 同じ種類のものを先に出す
  const rows =
    query.trim() === ''
      ? [...parts].sort(
          (a, b) => Number(b.kind === kind) - Number(a.kind === kind) || a.name.localeCompare(b.name, 'ja'),
        )
      : searchByName(query, parts, (p) => [p.name]);
  return (
    <Sheet
      title={`${kind}を選ぶ`}
      onClose={onClose}
      tall={parts.length > 0}
      footer={
        <Button variant="primary" className="w-full" onClick={onNew}>
          新しく作る
        </Button>
      }
    >
      {parts.length === 0 ? (
        <p className="py-2 text-muted">登録してあるパーツはまだありません。</p>
      ) : (
        <>
          <TextInput
            type="search"
            aria-label="パーツを検索"
            placeholder="パーツの名前"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <ul className="band mt-3">
            {rows.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => onPick(p)}
                  className="flex min-h-13 w-full items-center justify-between gap-3 px-4 text-left"
                >
                  {p.name}
                  <span className="text-sm text-muted">{p.kind}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </Sheet>
  );
}
