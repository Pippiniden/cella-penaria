import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { db } from '../../../data/db';
import { alive } from '../../../data/repos/base';
import { commit } from '../../../data/repos/commit';
import { getSetting, setSetting } from '../../../data/repos/settings';
import type { IngredientLine, Part, Recipe, ScienceNote, Step } from '../../../data/types';
import { composeRecipe, defaultSelection, type Selection, type StepBlock } from '../../../domain/compose';
import { baseSteps, stagesByLastStep } from '../../../domain/science';
import { Button, Chip, Field } from '../../components/controls';
import { EmptyState } from '../../components/EmptyState';
import { IconTrash } from '../../components/icons';
import { ScreenHeader } from '../../components/ScreenHeader';
import { useNotice } from '../../components/Undo';
import { ScienceSheet } from './ScienceSheet';
import { ScienceStageCard } from './ScienceStageCard';

// レシピ詳細。docs/spec.md > 画面仕様 > レシピ詳細
// TODO(フェーズ2): 写真、前回の調理メモ、人数変更、在庫の照合、調理モード、「作った」、編集

export function RecipeDetailScreen() {
  const { id = '' } = useParams();
  const data = useLiveQuery(async () => {
    const [recipe, parts, ingredients, showScience] = await Promise.all([
      db.recipes.get(id),
      db.parts.toArray(),
      db.ingredients.toArray(),
      getSetting<boolean>(db, 'showScience'),
    ]);
    return {
      recipe: recipe && recipe.deletedAt === null ? recipe : null,
      parts: alive(parts),
      names: new Map(ingredients.map((i) => [i.id, i.name])),
      showScience: showScience ?? true,
    };
  }, [id]);

  if (!data) return <ScreenHeader title="" back right={null} />;
  if (!data.recipe) {
    return (
      <>
        <ScreenHeader title="レシピ" back right={null} />
        <EmptyState message="このレシピは見つかりません" />
      </>
    );
  }
  return <Detail key={data.recipe.id} {...data} recipe={data.recipe} />;
}

function Detail({
  recipe,
  parts,
  names,
  showScience,
}: {
  recipe: Recipe;
  parts: Part[];
  names: Map<string, string>;
  showScience: boolean;
}) {
  const navigate = useNavigate();
  const notice = useNotice();
  const [selection, setSelection] = useState<Selection>(() => defaultSelection(recipe));
  const [asking, setAsking] = useState(false);

  const partById = new Map(parts.map((p) => [p.id, p]));
  const { ingredients, blocks } = composeRecipe(recipe, partById, selection);
  const selectedParts = recipe.slots.flatMap((s) => partById.get(selection[s.id] ?? '') ?? []);
  const nameOf = (l: IngredientLine) => names.get(l.ingredientId) ?? '（不明な食材）';
  const steps = baseSteps(recipe);
  const cautions = [recipe, ...selectedParts].flatMap((x) => x.science?.cautions ?? []);
  const analyzed = [recipe, ...selectedParts].filter((x) => x.science !== null);

  return (
    <>
      <ScreenHeader
        title={recipe.name}
        back
        right={
          <button
            type="button"
            aria-label="このレシピを消す"
            className="grid size-11 place-items-center text-muted"
            onClick={async () => {
              const undo = await commit(db, [{ store: 'recipes', remove: recipe.id }]);
              notice({ message: `${recipe.name}を消しました`, undo });
              void navigate('/recipes', { replace: true });
            }}
          >
            <IconTrash className="size-6" />
          </button>
        }
      />
      <div className="mx-auto max-w-xl px-4 pb-10">
        <p className="px-1 text-sm text-muted">
          {recipe.servings}人分{recipe.minutes === null ? '' : `・${recipe.minutes}分`}
        </p>
        {recipe.memo && <p className="px-1 pt-2 text-sm break-words whitespace-pre-wrap">{recipe.memo}</p>}

        {recipe.slots.map((slot) => (
          <Field key={slot.id} label={slot.name} group>
            <div className="flex flex-wrap gap-x-1.5">
              {slot.optionPartIds.map((pid) => {
                const part = partById.get(pid);
                return part ? (
                  <Chip
                    key={pid}
                    selected={selection[slot.id] === pid}
                    onClick={() => setSelection({ ...selection, [slot.id]: pid })}
                  >
                    {part.name}
                  </Chip>
                ) : null;
              })}
              {slot.allowNone && (
                <Chip
                  selected={(selection[slot.id] ?? null) === null}
                  onClick={() => setSelection({ ...selection, [slot.id]: null })}
                >
                  なし
                </Chip>
              )}
            </div>
          </Field>
        ))}

        <h2 className="px-1 pt-5 pb-2 font-semibold">材料</h2>
        <div className="overflow-hidden rounded-xl bg-surface">
          {ingredients.map((g) => (
            <section key={g.key}>
              {g.heading && <h3 className="bg-surface-2 px-4 py-1.5 text-sm font-semibold">{g.heading}</h3>}
              <ul className="divide-y divide-line">
                {g.lines.map((l) => (
                  <li key={l.id} className="flex min-h-11 items-center justify-between gap-3 px-4 py-2">
                    <span>
                      {nameOf(l)}
                      {l.optional && <span className="ml-1.5 text-xs text-muted">なくてもよい</span>}
                    </span>
                    <span className="shrink-0 text-right text-muted">{l.displayText}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        {cautions.length > 0 && (
          <div className="mt-2 rounded-xl bg-warn-bg px-4 py-3 text-sm text-warn">
            <p className="font-semibold">分量で気になる点</p>
            <ul className="mt-1 list-disc space-y-1 pl-5">
              {cautions.map((c, i) => (
                <li key={i}>{c}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex items-center justify-between pt-5 pb-1">
          <h2 className="px-1 font-semibold">手順</h2>
          {analyzed.length > 0 && (
            <label className="flex min-h-11 items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="size-5 accent-accent"
                checked={showScience}
                onChange={(e) => void setSetting(db, 'showScience', e.target.checked)}
              />
              なぜ？を表示
            </label>
          )}
        </div>
        {showScience && recipe.science?.conclusion && (
          <p className="mb-4 rounded-xl border border-line px-4 py-3 text-sm leading-relaxed">
            {recipe.science.conclusion}
          </p>
        )}
        {blocks.map((b) => (
          <StepList
            key={b.key}
            block={b}
            note={showScience ? (b.part ? b.part.science : recipe.science) : null}
            ownerSteps={b.part ? b.part.steps : steps}
          />
        ))}
        {showScience && recipe.science && <Summary note={recipe.science} steps={steps} />}

        <Button className="mt-6 w-full" onClick={() => setAsking(true)}>
          {analyzed.length > 0 ? '科学メモを付け直す' : '「なぜ？」を Claude に聞く'}
        </Button>
      </div>
      {asking && (
        <ScienceSheet
          recipe={recipe}
          selectedParts={selectedParts}
          allParts={parts.filter((p) => recipe.slots.some((s) => s.optionPartIds.includes(p.id)))}
          nameOf={nameOf}
          onClose={() => setAsking(false)}
        />
      )}
    </>
  );
}

function StepList({
  block,
  note,
  ownerSteps,
}: {
  block: StepBlock;
  note: ScienceNote | null;
  ownerSteps: Step[];
}) {
  const byStep = note ? stagesByLastStep(note, ownerSteps).byStep : null;
  return (
    <section className={block.part ? 'my-4 border-l-2 border-accent pl-3' : ''}>
      {block.part && (
        <h3 className="pb-2 text-sm font-semibold">
          {block.slot?.name}：{block.part.name}
        </h3>
      )}
      <ol className="space-y-3 pb-3">
        {block.steps.map(({ step, no }) => (
          <li key={step.id} className="space-y-2">
            <div className="flex gap-3">
              <span className="w-6 shrink-0 text-right font-semibold text-accent tabular-nums">{no}</span>
              <p className="flex-1 leading-relaxed">
                {step.text}
                {step.minutes !== null && <span className="ml-2 text-sm text-muted">{step.minutes}分</span>}
              </p>
            </div>
            {byStep?.get(step.id)?.map((stage) => (
              <div key={stage.id} className="ml-9">
                <ScienceStageCard stage={stage} steps={ownerSteps} />
              </div>
            ))}
          </li>
        ))}
      </ol>
    </section>
  );
}

function Summary({ note, steps }: { note: ScienceNote; steps: Step[] }) {
  const { orphans } = stagesByLastStep(note, steps);
  if (!note.orderNote && note.sources.length === 0 && orphans.length === 0) return null;
  return (
    <section className="mt-2 space-y-3 rounded-xl border border-line px-4 py-3 text-sm leading-relaxed">
      {note.orderNote && (
        <div>
          <h3 className="font-semibold">順番の意味</h3>
          <p className="pt-1">{note.orderNote}</p>
        </div>
      )}
      {note.sources.length > 0 && (
        <div>
          <h3 className="font-semibold">出典</h3>
          <ul className="pt-1">
            {note.sources.map((s, i) => (
              <li key={i} className="py-1 break-words">
                {s.url ? (
                  <a href={s.url} target="_blank" rel="noreferrer" className="text-accent underline underline-offset-4">
                    {s.title}
                  </a>
                ) : (
                  s.title
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      {orphans.length > 0 && (
        <p className="text-warn">手順が変わったため表示していない説明：{orphans.map((o) => o.title).join('、')}</p>
      )}
    </section>
  );
}
