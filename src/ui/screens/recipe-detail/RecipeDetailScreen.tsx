import { useLiveQuery } from 'dexie-react-hooks';
import { Fragment, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { db } from '../../../data/db';
import { getSetting, setSetting } from '../../../data/repos/settings';
import type { ID, Recipe, ScienceNote, Step } from '../../../data/types';
import { selectedParts } from '../../../domain/combinations';
import { composeRecipe } from '../../../domain/compose';
import { judgeIngredient } from '../../../domain/matching';
import { baseSteps, stagesByLastStep } from '../../../domain/science';
import { phrases } from '../../../domain/phrases';
import { addToShopping } from '../../actions/stock';
import { ActionBar, Button, Chip, Field, Section, Stepper } from '../../components/controls';
import { CookedSheet } from '../../components/CookedSheet';
import { EmptyState } from '../../components/EmptyState';
import { IconEdit, IconPot } from '../../components/icons';
import { Photo } from '../../components/Photo';
import { ScreenHeader } from '../../components/ScreenHeader';
import { useNotice } from '../../components/Undo';
import { useCookPlan } from '../../hooks/useCookPlan';
import { useRecipeBook, type RecipeBook } from '../../hooks/useRecipeBook';
import { Ingredients } from './Ingredients';
import { NutritionPanel } from './NutritionPanel';
import { ScienceSheet } from './ScienceSheet';
import { StepList } from './Steps';

// レシピ詳細。docs/spec.md > 画面仕様 > レシピ詳細

export function RecipeDetailScreen() {
  const { id = '' } = useParams();
  const book = useRecipeBook();
  if (!book) return <ScreenHeader title="" back right={null} />;
  const recipe = book.recipes.find((r) => r.id === id);
  if (!recipe) {
    return (
      <>
        <ScreenHeader title="レシピ" back right={null} />
        <EmptyState message="このレシピは見つかりません" />
      </>
    );
  }
  return <Detail key={recipe.id} recipe={recipe} book={book} />;
}

function Detail({ recipe, book }: { recipe: Recipe; book: RecipeBook }) {
  const navigate = useNavigate();
  const notice = useNotice();
  const { selection, servings, k, select, setServings } = useCookPlan(recipe, book);
  const showScience = useLiveQuery(async () => (await getSetting<boolean>(db, 'showScience')) ?? true, [], true);
  const [asking, setAsking] = useState(false);
  const [cooked, setCooked] = useState(false);

  const { ingredients, blocks } = composeRecipe(recipe, book.parts, selection);
  const chosen = selectedParts(recipe, book.parts, selection);
  const steps = baseSteps(recipe);
  const owners = [recipe, ...chosen];
  const cautions = owners.flatMap((x) => x.science?.cautions ?? []);
  const hasScience = owners.some((x) => x.science !== null);
  const lastNote = book.logs
    .filter((l) => l.recipeId === recipe.id && l.note !== '')
    .sort((a, b) => b.cookedOn.localeCompare(a.cookedOn) || b.updatedAt - a.updatedAt)[0];

  /** そのパーツの材料が足りないか（チップを点線にする） */
  const lacks = (partId: ID) =>
    book.parts
      .get(partId)
      ?.ingredients.some((l) => judgeIngredient(l, recipe, book.kitchen).state === 'missing') ?? false;

  const shop = async (ids: ID[]) => {
    const entries = ids.flatMap((id) => {
      const ingredient = book.ingredients.get(id);
      return ingredient ? [{ ingredient }] : [];
    });
    const { undo, added } = await addToShopping(entries, 'recipe', recipe.id);
    const name = entries[0]?.ingredient.name ?? '';
    notice({
      message:
        added === 0
          ? 'もう買い物リストにあります'
          : `${added === 1 ? name : `${added}品`}を買い物リストに追加しました`,
      undo,
    });
  };

  return (
    <>
      <ScreenHeader
        title=""
        back
        right={
          <Link
            to={`/edit/recipe/${recipe.id}`}
            aria-label="編集"
            className="grid size-11 place-items-center text-accent"
          >
            <IconEdit className="size-6" />
          </Link>
        }
      />
      <div className="mx-auto max-w-xl px-4 pb-28">
        {recipe.imageId && (
          <Photo
            id={recipe.imageId}
            kind="full"
            alt={recipe.name}
            className="-mx-4 mb-4 aspect-[4/3] max-h-80 w-[calc(100%+2rem)] max-w-none object-cover sm:mx-0 sm:w-full sm:rounded-lg"
          />
        )}
        <h2 className="pb-3 font-label text-[1.75rem] leading-snug font-semibold text-balance break-keep wrap-anywhere">
          {phrases(recipe.name).map((p, i) => (
            <Fragment key={i}>
              {i > 0 && <wbr />}
              {p}
            </Fragment>
          ))}
        </h2>
        <div className="flex items-center justify-between gap-3">
          <Stepper label="人数" value={servings} min={1} suffix="人分" onChange={setServings} />
          {recipe.minutes !== null && <span className="text-muted">{recipe.minutes}分</span>}
        </div>
        {lastNote && (
          <p className="mt-3 rounded-lg bg-surface-2 px-4 py-3">
            <span className="block text-sm text-muted">
              前に作ったときのメモ（{Number(lastNote.cookedOn.slice(5, 7))}月{Number(lastNote.cookedOn.slice(8))}日）
            </span>
            {lastNote.note}
          </p>
        )}
        {recipe.memo && <p className="pt-3 leading-relaxed break-words whitespace-pre-wrap">{recipe.memo}</p>}

        {recipe.slots.map((slot) => (
          <Field key={slot.id} label={slot.name} group>
            <div className="flex flex-wrap gap-x-1.5">
              {slot.optionPartIds.map((pid) => {
                const part = book.parts.get(pid);
                if (!part) return null;
                const lacking = lacks(pid);
                return (
                  <Chip
                    key={pid}
                    selected={selection[slot.id] === pid}
                    dashed={lacking}
                    label={lacking ? `${part.name}（足りない材料がある）` : undefined}
                    onClick={() => select(slot.id, pid)}
                  >
                    {part.name}
                  </Chip>
                );
              })}
              {slot.allowNone && (
                <Chip selected={(selection[slot.id] ?? null) === null} onClick={() => select(slot.id, null)}>
                  なし
                </Chip>
              )}
            </div>
          </Field>
        ))}

        <NutritionPanel lines={ingredients.flatMap((g) => g.lines)} servings={recipe.servings} book={book} />

        <Section title="材料">
          <Ingredients
            recipe={recipe}
            groups={ingredients}
            k={k}
            kitchen={book.kitchen}
            nameOf={book.nameOf}
            onShop={(ids) => void shop(ids)}
          />
          {cautions.length > 0 && (
            <div className="mt-3 rounded-lg bg-warn-bg px-4 py-3 text-warn">
              <p className="font-semibold">分量で気になる点</p>
              <ul className="mt-1 list-disc space-y-1 pl-5 text-[0.9375rem]">
                {cautions.map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ul>
            </div>
          )}
        </Section>

        <Section
          title="手順"
          action={
            hasScience && (
              <label className="flex min-h-11 items-center gap-2 text-[0.9375rem]">
                <input
                  type="checkbox"
                  className="size-5 accent-accent"
                  checked={showScience}
                  onChange={(e) => void setSetting(db, 'showScience', e.target.checked)}
                />
                なぜ？を表示
              </label>
            )
          }
        >
          {showScience && recipe.science?.conclusion && (
            <p className="mb-5 leading-relaxed text-muted">{recipe.science.conclusion}</p>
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
          <Button variant="plain" className="mt-2 w-full" onClick={() => setAsking(true)}>
            {hasScience ? '「なぜ？」を Claude に聞き直す' : '「なぜ？」を Claude に聞く'}
          </Button>
        </Section>
      </div>

      <ActionBar>
        <Button className="flex-1" onClick={() => setCooked(true)}>
          作った
        </Button>
        <Button
          variant="primary"
          className="flex-[1.6]"
          onClick={() => void navigate(`/cook/${recipe.id}`, { state: { selection, servings } })}
        >
          <IconPot className="size-5" />
          料理を始める
        </Button>
      </ActionBar>

      {asking && (
        <ScienceSheet
          recipe={recipe}
          selectedParts={chosen}
          allParts={recipe.slots.flatMap((s) => s.optionPartIds.flatMap((pid) => book.parts.get(pid) ?? []))}
          nameOf={(l) => book.nameOf(l.ingredientId)}
          onClose={() => setAsking(false)}
        />
      )}
      {cooked && (
        <CookedSheet
          recipe={recipe}
          selection={selection}
          servings={servings}
          book={book}
          onClose={() => setCooked(false)}
          onDone={() => setCooked(false)}
        />
      )}
    </>
  );
}

function Summary({ note, steps }: { note: ScienceNote; steps: Step[] }) {
  const { orphans } = stagesByLastStep(note, steps);
  if (!note.orderNote && note.sources.length === 0 && orphans.length === 0) return null;
  return (
    <section className="mt-2 space-y-3 border-t border-line pt-4 text-[0.9375rem] leading-relaxed">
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
