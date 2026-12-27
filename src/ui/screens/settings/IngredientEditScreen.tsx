import { useLiveQuery } from 'dexie-react-hooks';
import { useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { defaultsForCategory } from '../../../data/catalog';
import { db } from '../../../data/db';
import { newId } from '../../../data/repos/base';
import { commit } from '../../../data/repos/commit';
import type { Ingredient } from '../../../data/types';
import { splitBulk } from '../../../domain/bulk-parse';
import { findIngredient, newIngredient } from '../../../domain/ingredients';
import { toKey } from '../../../domain/normalize';
import { registrations } from '../../actions/stock';
import { LeaveGuard } from '../../components/Confirm';
import { ActionBar, Button, Chip, Field, Section, Segmented, TextInput } from '../../components/controls';
import { EmptyState } from '../../components/EmptyState';
import { TRACKING_OPTIONS } from '../../components/IngredientPicker';
import { fromUnitDrafts, NutritionFields, toUnitDrafts } from '../../components/NutritionFields';
import { ScreenHeader } from '../../components/ScreenHeader';
import { blankSubstitute, SubstituteFields } from '../../components/SubstituteFields';
import { useNotice } from '../../components/Undo';
import { useMaster } from '../../hooks/useMaster';
import { useDraftIngredients } from '../editor/useDraftIngredients';

// 食材マスタの編集。docs/spec.md > 画面仕様 > エディタ（食材マスタ編集）

export function IngredientEditScreen() {
  const { id } = useParams();
  const row = useLiveQuery(async () => (id ? ((await db.ingredients.get(id)) ?? null) : null), [id]);
  const [blank] = useState(() => newIngredient(newId(), '', defaultsForCategory('cat-other')));
  if (id && row === undefined) return null;
  if (id && (!row || row.deletedAt !== null)) {
    return (
      <>
        <ScreenHeader title="食材" back right={null} />
        <EmptyState message="この食材は見つかりません" />
      </>
    );
  }
  return <Editor key={id ?? 'new'} initial={row ?? blank} isNew={!id} />;
}

function Editor({ initial, isNew }: { initial: Ingredient; isNew: boolean }) {
  const master = useMaster();
  const others = useDraftIngredients();
  const notice = useNotice();
  const navigate = useNavigate();
  const [draft, setDraft] = useState(initial);
  const [aliases, setAliases] = useState(initial.aliases.join('、'));
  const [days, setDays] = useState(initial.shelfLifeDays?.toString() ?? '');
  const [units, setUnits] = useState(() => toUnitDrafts(initial.unitConversions));
  const [error, setError] = useState('');
  const set = (patch: Partial<Ingredient>) => setDraft({ ...draft, ...patch });

  const next: Ingredient = {
    ...draft,
    name: draft.name.trim(),
    aliases: splitBulk(aliases),
    unitConversions: fromUnitDrafts(units),
    substitutes: draft.substitutes.filter((s) => s.items.length > 0),
    shelfLifeDays: draft.tracking === 'expiry' && /^\d+$/.test(days.trim()) ? Number(days) : null,
  };
  const content = (i: Ingredient) =>
    JSON.stringify([i.name, i.aliases, i.categoryId, i.defaultLocationId, i.tracking, i.shelfLifeDays, i.substitutes, i.foodCode, i.unitConversions]);

  const leaving = useRef(false);
  const leave = () => {
    leaving.current = true;
    void navigate(-1);
  };

  const save = async () => {
    if (toKey(next.name) === '') return setError('名前を入れてください');
    const same = findIngredient(
      next.name,
      master.ingredients.filter((i) => i.id !== next.id),
    );
    if (same) return setError(`「${same.name}」に同じ名前か別名があります`);
    const undo = await commit(db, [
      ...(await registrations(others.pick(next.substitutes.flatMap((s) => s.items.map((i) => i.ingredientId))))),
      { store: 'ingredients', put: next },
    ]);
    notice({ message: `${next.name}を保存しました`, undo });
    leave();
  };

  return (
    <>
      <ScreenHeader title={isNew ? '新しい食材' : initial.name} back right={null} />
      <div className="mx-auto max-w-xl px-4 pb-28">
        <Field label="名前">
          <TextInput aria-label="名前" value={draft.name} onChange={(e) => set({ name: e.target.value })} />
        </Field>
        <Field label="別名" hint="「、」で区切ります。ひらがな・カタカナの違いは入れなくても一致します">
          <TextInput aria-label="別名" value={aliases} onChange={(e) => setAliases(e.target.value)} />
        </Field>
        <Field label="カテゴリ" group>
          <div className="flex flex-wrap gap-x-1.5">
            {master.categories.map((c) => (
              <Chip
                key={c.id}
                selected={draft.categoryId === c.id}
                onClick={() => set(isNew ? defaultsForCategory(c.id) : { categoryId: c.id })}
              >
                {c.name}
              </Chip>
            ))}
          </div>
        </Field>
        <Field label="管理のしかた">
          <Segmented
            label="管理のしかた"
            value={draft.tracking}
            options={TRACKING_OPTIONS}
            onChange={(tracking) => set({ tracking })}
          />
        </Field>
        {draft.tracking === 'expiry' && (
          <Field label="期限の目安（日）" hint="在庫に入れるときの期限の初期値。空なら期限なし">
            <TextInput
              aria-label="期限の目安（日）"
              inputMode="numeric"
              className="w-28!"
              value={days}
              onChange={(e) => setDays(e.target.value)}
            />
          </Field>
        )}
        <Field label="いつもの保管場所" group>
          <div className="flex flex-wrap gap-x-1.5">
            {master.locations.map((l) => (
              <Chip
                key={l.id}
                selected={draft.defaultLocationId === l.id}
                onClick={() => set({ defaultLocationId: l.id })}
              >
                {l.name}
              </Chip>
            ))}
          </div>
        </Field>
        <Section title="ないときの代用">
          <p className="pb-2 text-muted">
            在庫にないとき、レシピの画面で提案します。「{draft.name || 'この食材'}の代わりに使えるもの」を入れてください。
          </p>
          <div className="space-y-3">
            {draft.substitutes.map((s) => (
              <SubstituteFields
                key={s.id}
                value={s}
                nameOf={others.nameOf}
                onAddIngredient={others.add}
                onChange={(v) => set({ substitutes: draft.substitutes.map((x) => (x.id === v.id ? v : x)) })}
                onRemove={() => set({ substitutes: draft.substitutes.filter((x) => x.id !== s.id) })}
              />
            ))}
          </div>
          <Button
            className="mt-3 w-full"
            onClick={() => set({ substitutes: [...draft.substitutes, blankSubstitute()] })}
          >
            代用を足す
          </Button>
        </Section>
        <NutritionFields
          ingredient={{ ...draft, name: draft.name.trim() }}
          units={units}
          onFood={(foodCode) => set({ foodCode })}
          onUnits={setUnits}
        />
        {error && (
          <p role="alert" className="pt-3 text-sm text-danger">
            {error}
          </p>
        )}
        {!isNew && (
          <Button
            variant="danger"
            className="mt-6 w-full"
            onClick={async () => {
              const undo = await commit(db, [{ store: 'ingredients', remove: initial.id }]);
              notice({ message: `${initial.name}を消しました`, undo });
              leave();
            }}
          >
            この食材を消す
          </Button>
        )}
      </div>
      <ActionBar>
        <Button variant="primary" className="flex-1" onClick={() => void save()}>
          保存
        </Button>
      </ActionBar>
      <LeaveGuard dirty={() => !leaving.current && content(next) !== content(initial)} />
    </>
  );
}
