import { useState } from 'react';
import { catalog } from '../../data/catalog';
import { foodLinks } from '../../data/food-links';
import type { Food, Ingredient, UnitWeight } from '../../data/types';
import { searchFoods } from '../../domain/food-search';
import { findIngredient, ingredientNames } from '../../domain/ingredients';
import { foodLabel, linkOf } from '../../domain/nutrition';
import { useFoods, type Foods } from '../hooks/useFoods';
import { Button, Section, TextInput } from './controls';
import { IconClose } from './icons';
import { Sheet } from './Sheet';

// 食材の、成分表の食品と単位の重さ。空のままなら、アプリに入っている対応を使う。
// docs/spec.md > ロジック仕様 > 栄養計算

const MAX_RESULTS = 30;

/** 入力中の1行。重さは文字のまま持ち、保存するときに数にする */
export interface UnitDraft {
  unit: string;
  grams: string;
}

export const toUnitDrafts = (units: UnitWeight[]): UnitDraft[] =>
  units.map((u) => ({ unit: u.unit, grams: String(u.grams) }));

/** 単位か重さが空・0 の行は捨てる */
export const fromUnitDrafts = (drafts: UnitDraft[]): UnitWeight[] =>
  drafts
    .map((d) => ({ unit: d.unit.trim(), grams: Number(d.grams.normalize('NFKC')) }))
    .filter((u) => u.unit !== '' && Number.isFinite(u.grams) && u.grams > 0);

interface Props {
  ingredient: Ingredient;
  units: UnitDraft[];
  onFood: (code: string | null) => void;
  onUnits: (units: UnitDraft[]) => void;
}

export function NutritionFields({ ingredient, units, onFood, onUnits }: Props) {
  const foods = useFoods();
  const [picking, setPicking] = useState(false);
  if (!foods) return null;

  const link = linkOf({ ...ingredient, unitConversions: [] }, catalog, foodLinks);
  const food = link.code ? foods.byCode.get(link.code) : undefined;
  const defaults = link.units.filter((u) => !units.some((d) => d.unit.trim() === u.unit));
  const edit = (i: number, patch: Partial<UnitDraft>) =>
    onUnits(units.map((u, n) => (n === i ? { ...u, ...patch } : u)));

  return (
    <Section title="栄養の計算">
      <p className="text-muted">成分表の食品</p>
      <div className="flex min-h-12 items-center justify-between gap-3">
        <span className="min-w-0">
          {food ? foodLabel(food) : link.zero ? '栄養なし（0として計算）' : '決まっていません'}
        </span>
        <span className="flex shrink-0 gap-2">
          {ingredient.foodCode !== null && (
            <Button variant="plain" onClick={() => onFood(null)}>
              最初に戻す
            </Button>
          )}
          <Button onClick={() => setPicking(true)}>{food ? '変える' : '選ぶ'}</Button>
        </span>
      </div>

      <p className="pt-3 text-muted">単位の重さ（食べる部分）</p>
      {defaults.length > 0 && (
        <p className="pt-1 text-[0.9375rem]">{defaults.map((u) => `${unitLabel(u.unit)} ${u.grams}g`).join('、')}</p>
      )}
      <ul className="space-y-2 pt-2">
        {units.map((u, i) => (
          <li key={i} className="flex items-center gap-2">
            <TextInput
              aria-label={`単位${i + 1}`}
              placeholder="個"
              className="w-24!"
              value={u.unit}
              onChange={(e) => edit(i, { unit: e.target.value })}
            />
            <span className="text-muted">1つ</span>
            <TextInput
              aria-label={`単位${i + 1}の重さ（g）`}
              inputMode="decimal"
              className="w-24!"
              value={u.grams}
              onChange={(e) => edit(i, { grams: e.target.value })}
            />
            <span>g</span>
            <button
              type="button"
              aria-label={`${u.unit || `単位${i + 1}`}を消す`}
              onClick={() => onUnits(units.filter((_, n) => n !== i))}
              className="ml-auto grid size-11 place-items-center text-muted"
            >
              <IconClose className="size-5" />
            </button>
          </li>
        ))}
      </ul>
      <Button className="mt-2 w-full" onClick={() => onUnits([...units, { unit: '', grams: '' }])}>
        単位の重さを足す
      </Button>

      {picking && (
        <FoodPicker
          foods={foods}
          initial={ingredient.name}
          onClose={() => setPicking(false)}
          onPick={(f) => {
            onFood(f.code);
            setPicking(false);
          }}
        />
      )}
    </Section>
  );
}

const unitLabel = (unit: string) => (unit === '大さじ' || unit === '小さじ' ? `${unit}1` : `1${unit}`);

function FoodPicker({
  foods,
  initial,
  onClose,
  onPick,
}: {
  foods: Foods;
  initial: string;
  onClose: () => void;
  onPick: (f: Food) => void;
}) {
  const [query, setQuery] = useState(initial);
  const found = searchFoods(query, foods.index, (word) => {
    const same = findIngredient(word, catalog);
    return same ? ingredientNames(same) : [];
  });
  const results = found.slice(0, MAX_RESULTS);
  return (
    <Sheet title="成分表の食品を選ぶ" onClose={onClose} tall>
      <TextInput
        type="search"
        aria-label="食品名"
        placeholder="食品名（豚 ロース など）"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {results.length === 0 ? (
        <p className="py-6 text-muted">見つかりません。短い言葉や、ひらがなで試してください。</p>
      ) : (
        <ul className="band mt-3">
          {results.map((f) => (
            <li key={f.code}>
              <button
                type="button"
                onClick={() => onPick(f)}
                className="flex min-h-13 w-full items-center justify-between gap-3 px-4 py-2 text-left"
              >
                <span className="min-w-0">
                  {foodLabel(f)}
                  {f.aliases.length > 0 && (
                    <span className="block text-sm text-muted">{f.aliases.join('、')}</span>
                  )}
                </span>
                <span className="shrink-0 text-sm text-muted">100gで{f.kcal ?? '―'}kcal</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {found.length > MAX_RESULTS && (
        <p className="py-3 text-sm text-muted">
          ほかに{found.length - MAX_RESULTS}件あります。「豚 ロース」のように言葉を足すと絞れます。
        </p>
      )}
    </Sheet>
  );
}
