import type { PartsDraft, RecipeDraft } from '../../../domain/recipe-build';
import { Button } from '../../components/controls';

// 取り込む前の確認。件数と、新しく登録するものを見せる。docs/spec.md > Claude 連携 > 取り込み

type Row = [label: string, value: string];

const names = (rows: { name: string }[]) => rows.map((r) => r.name).join('、');

function Rows({ rows }: { rows: Row[] }) {
  return (
    <dl className="mt-2 divide-y divide-line text-[0.9375rem]">
      {rows.map(([k, v], i) => (
        <div key={i} className="flex gap-3 py-2">
          <dt className="w-28 shrink-0 text-muted">{k}</dt>
          <dd className="min-w-0 flex-1">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function RecipePreview({
  draft,
  duplicated,
  onSave,
}: {
  draft: RecipeDraft;
  duplicated: boolean;
  onSave: () => void;
}) {
  const { recipe, newParts, reusedParts, missingParts, newIngredients, unknownTags } = draft;
  const steps = recipe.entries.filter((e) => e.type === 'step').length;
  const rows: Row[] = [
    ['材料', `${recipe.ingredients.length}品`],
    ['手順', `${steps}個`],
    ['科学メモ', recipe.science ? `${recipe.science.stages.length}工程` : 'なし'],
    ...recipe.slots.map((s): Row => [
      s.name,
      names([...newParts, ...reusedParts].filter((p) => s.optionPartIds.includes(p.id))),
    ]),
    ...(reusedParts.length > 0 ? [['登録済みのものを使う', names(reusedParts)] as Row] : []),
    ...(missingParts.length > 0 ? [['登録がなく、入れないもの', missingParts.join('、')] as Row] : []),
    ...(newIngredients.length > 0 ? [['新しく登録する食材', names(newIngredients)] as Row] : []),
    ...(unknownTags.length > 0 ? [['取り込まないタグ', unknownTags.join('、')] as Row] : []),
  ];
  return (
    <section className="mt-6">
      <h2 className="font-label text-lg font-semibold">3. 確かめて取り込む</h2>
      <div className="mt-2 rounded-lg border border-line bg-surface px-4 py-3">
        <p className="font-label text-xl font-semibold">{recipe.name}</p>
        <p className="text-sm text-muted">
          {recipe.servings}人分{recipe.minutes === null ? '' : `・${recipe.minutes}分`}
        </p>
        <Rows rows={rows} />
      </div>
      {recipe.science && recipe.science.cautions.length > 0 && (
        <ul className="mt-2 space-y-1 rounded-lg bg-warn-bg px-4 py-3 text-warn">
          {recipe.science.cautions.map((c, i) => (
            <li key={i}>{c}</li>
          ))}
        </ul>
      )}
      {duplicated && (
        <p className="px-1 pt-2 text-sm text-warn">同じ名前のレシピがあります。別のレシピとして追加されます。</p>
      )}
      <Button variant="primary" className="mt-3 w-full" onClick={onSave}>
        取り込む
      </Button>
    </section>
  );
}

export function PartsPreview({ draft, onSave }: { draft: PartsDraft; onSave: () => void }) {
  const { newParts, skipped, newIngredients, unknownTags } = draft;
  const rows: Row[] = [
    ...newParts.map((p): Row => [p.kind, `${p.name}（${p.servings}人分、材料${p.ingredients.length}品）`]),
    ...(skipped.length > 0 ? [['登録済みなので入れないもの', names(skipped)] as Row] : []),
    ...(newIngredients.length > 0 ? [['新しく登録する食材', names(newIngredients)] as Row] : []),
    ...(unknownTags.length > 0 ? [['取り込まないタグ', unknownTags.join('、')] as Row] : []),
  ];
  return (
    <section className="mt-6">
      <h2 className="font-label text-lg font-semibold">3. 確かめて取り込む</h2>
      <div className="mt-2 rounded-lg border border-line bg-surface px-4 pb-1">
        <Rows rows={rows} />
      </div>
      {newParts.length > 0 && (
        <Button variant="primary" className="mt-3 w-full" onClick={onSave}>
          {newParts.length}件を取り込む
        </Button>
      )}
    </section>
  );
}
