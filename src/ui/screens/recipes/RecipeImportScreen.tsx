import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { db } from '../../../data/db';
import { alive, newId } from '../../../data/repos/base';
import { listTagAxes } from '../../../data/repos/master';
import { todayStr } from '../../../domain/date';
import { parseExchange } from '../../../domain/exchange';
import { toKey } from '../../../domain/normalize';
import { buildRecipe, type RecipeDraft } from '../../../domain/recipe-build';
import { buildRecipeRequest } from '../../../domain/science-request';
import { copyText } from '../../../platform/clipboard';
import { createUnknownIngredient, saveDraft } from '../../actions/recipe';
import { Button } from '../../components/controls';
import { ErrorList, PasteBox } from '../../components/PasteBox';
import { ScreenHeader } from '../../components/ScreenHeader';
import { useNotice } from '../../components/Undo';
import { useMaster } from '../../hooks/useMaster';

// Claude の答え（JSON）からレシピを取り込む。docs/spec.md > Claude 連携 > 取り込み

export function RecipeImportScreen() {
  const master = useMaster();
  const notice = useNotice();
  const navigate = useNavigate();
  const [text, setText] = useState('');
  const stored = useLiveQuery(async () => {
    const [parts, recipes, axes] = await Promise.all([db.parts.toArray(), db.recipes.toArray(), listTagAxes(db)]);
    return { parts: alive(parts), recipes: alive(recipes), axes };
  }, []);

  const parsed = useMemo(() => (text.trim() === '' ? null : parseExchange(text)), [text]);
  const draft = useMemo(
    () =>
      parsed?.ok && parsed.data.type === 'recipe' && stored
        ? buildRecipe(parsed.data.recipe, {
            candidates: master.candidates,
            registeredIds: new Set(master.ingredients.map((i) => i.id)),
            parts: stored.parts,
            axes: stored.axes,
            createIngredient: createUnknownIngredient,
            newId,
            today: todayStr(),
          })
        : null,
    [parsed, stored, master.candidates, master.ingredients],
  );

  // 科学メモだけの結果を貼った場合は、付ける先のレシピへ案内する
  const scienceName = parsed?.ok && parsed.data.type === 'science' ? parsed.data.name : null;
  const target = scienceName ? stored?.recipes.find((r) => toKey(r.name) === toKey(scienceName)) : undefined;

  return (
    <>
      <ScreenHeader title="Claude に作ってもらう" back right={null} />
      <div className="mx-auto max-w-xl px-4 pb-10">
        <ol className="space-y-5">
          <li>
            <h2 className="font-label text-lg font-semibold">1. Claude に頼む</h2>
            <p className="pt-1 pb-3 text-muted">
              依頼文をコピーして Claude に貼り、続けてレシピの文章か URL を入れて送ります。
            </p>
            <Button
              className="w-full"
              onClick={async () =>
                notice({ message: (await copyText(buildRecipeRequest(stored?.axes ?? []))) ? '依頼文をコピーしました' : 'コピーできませんでした' })
              }
            >
              依頼文をコピー
            </Button>
          </li>
          <li>
            <h2 className="pb-2 font-label text-lg font-semibold">2. 答えを貼り付ける</h2>
            <PasteBox value={text} onChange={setText} />
            {parsed && !parsed.ok && <ErrorList errors={parsed.errors} />}
            {scienceName !== null && (
              <p className="mt-3 rounded-lg bg-warn-bg px-4 py-3 text-warn">
                これは科学メモだけのデータです。
                {target ? (
                  <Link className="font-semibold underline underline-offset-4" to={`/recipes/${target.id}`}>
                    {target.name}を開いて取り込む
                  </Link>
                ) : (
                  `「${scienceName}」のレシピを先に取り込んでください。`
                )}
              </p>
            )}
          </li>
        </ol>
        {draft && (
          <Preview
            draft={draft}
            duplicated={stored?.recipes.some((r) => toKey(r.name) === toKey(draft.recipe.name)) ?? false}
            onSave={async () => {
              const undo = await saveDraft(draft);
              notice({ message: `${draft.recipe.name}を取り込みました`, undo });
              void navigate(`/recipes/${draft.recipe.id}`, { replace: true });
            }}
          />
        )}
      </div>
    </>
  );
}

function Preview({ draft, duplicated, onSave }: { draft: RecipeDraft; duplicated: boolean; onSave: () => void }) {
  const { recipe, newParts, reusedParts, newIngredients, unknownTags } = draft;
  const steps = recipe.entries.filter((e) => e.type === 'step').length;
  const names = (rows: { name: string }[]) => rows.map((r) => r.name).join('、');
  const rows: [string, string][] = [
    ['材料', `${recipe.ingredients.length}品`],
    ['手順', `${steps}個`],
    ['科学メモ', recipe.science ? `${recipe.science.stages.length}工程` : 'なし'],
    ...recipe.slots.map((s): [string, string] => [
      s.name,
      names([...newParts, ...reusedParts].filter((p) => s.optionPartIds.includes(p.id))),
    ]),
    ...(reusedParts.length > 0 ? [['登録済みのものを使う', names(reusedParts)] as [string, string]] : []),
    ...(newIngredients.length > 0 ? [['新しく登録する食材', names(newIngredients)] as [string, string]] : []),
    ...(unknownTags.length > 0 ? [['取り込まないタグ', unknownTags.join('、')] as [string, string]] : []),
  ];
  return (
    <section className="mt-6">
      <h2 className="font-label text-lg font-semibold">3. 確かめて取り込む</h2>
      <div className="mt-2 rounded-lg border border-line bg-surface px-4 py-3">
        <p className="font-label text-xl font-semibold">{recipe.name}</p>
        <p className="text-sm text-muted">
          {recipe.servings}人分{recipe.minutes === null ? '' : `・${recipe.minutes}分`}
        </p>
        <dl className="mt-2 divide-y divide-line text-[0.9375rem]">
          {rows.map(([k, v]) => (
            <div key={k} className="flex gap-3 py-2">
              <dt className="w-28 shrink-0 text-muted">{k}</dt>
              <dd className="min-w-0 flex-1">{v}</dd>
            </div>
          ))}
        </dl>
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
