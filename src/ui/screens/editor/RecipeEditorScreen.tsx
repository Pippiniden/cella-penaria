import { useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { db } from '../../../data/db';
import { newId } from '../../../data/repos/base';
import { commit } from '../../../data/repos/commit';
import type { ID, Part, Recipe } from '../../../data/types';
import { composeRecipe, defaultSelection } from '../../../domain/compose';
import { blankRecipe, cleanRecipe, usedIngredientIds } from '../../../domain/draft';
import { toKey } from '../../../domain/normalize';
import { lineText } from '../../../domain/scaling';
import { registrations } from '../../actions/stock';
import { LeaveGuard } from '../../components/Confirm';
import { Button, Field, Section, Stepper, TextInput } from '../../components/controls';
import { EmptyState } from '../../components/EmptyState';
import { ScreenHeader } from '../../components/ScreenHeader';
import { useNotice } from '../../components/Undo';
import { useRecipeBook, type RecipeBook } from '../../hooks/useRecipeBook';
import { StepList } from '../recipe-detail/Steps';
import { LinesEditor } from './LinesEditor';
import { PhotoField } from './PhotoField';
import { SlotsEditor } from './SlotsEditor';
import { StepsEditor } from './StepsEditor';
import { TagsEditor } from './TagsEditor';
import { useDraftIngredients } from './useDraftIngredients';

// レシピの編集。広い画面では、左に入力、右に出来上がりを並べる。docs/spec.md > 画面仕様 > エディタ

export function RecipeEditorScreen() {
  const { id } = useParams();
  const book = useRecipeBook();
  const [blank] = useState(() => blankRecipe(newId()));
  if (!book) return null;
  const recipe = id ? book.recipes.find((r) => r.id === id) : blank;
  if (!recipe) {
    return (
      <>
        <ScreenHeader title="レシピ" back right={null} />
        <EmptyState message="このレシピは見つかりません" />
      </>
    );
  }
  return <RecipeEditor key={recipe.id} initial={recipe} isNew={!id} book={book} />;
}

function RecipeEditor({ initial: given, isNew, book }: { initial: Recipe; isNew: boolean; book: RecipeBook }) {
  const navigate = useNavigate();
  const notice = useNotice();
  const ingredients = useDraftIngredients();
  const [initial] = useState(given);
  const [draft, setDraft] = useState(initial);
  const [error, setError] = useState('');
  const saved = useRef(false);
  const nameInput = useRef<HTMLInputElement>(null);
  const set = (patch: Partial<Recipe>) => setDraft((d) => ({ ...d, ...patch }));

  const save = async () => {
    const recipe = cleanRecipe(draft);
    if (toKey(recipe.name) === '') {
      setError('料理の名前を入れてください');
      nameInput.current?.focus();
      return;
    }
    saved.current = true;
    const undo = await commit(db, [
      ...(await registrations(ingredients.pick(usedIngredientIds(recipe)))),
      { store: 'recipes', put: recipe },
    ]);
    notice({ message: `${recipe.name}を保存しました`, undo });
    if (isNew) void navigate(`/recipes/${recipe.id}`, { replace: true });
    else void navigate(-1);
  };

  const remove = async () => {
    saved.current = true;
    const undo = await commit(db, [{ store: 'recipes', remove: initial.id }]);
    notice({ message: `${initial.name}を消しました`, undo });
    void navigate('/recipes');
  };

  return (
    <>
      <ScreenHeader
        title={isNew ? '新しいレシピ' : 'レシピを編集'}
        back
        wide
        right={
          <Button variant="primary" className="mr-2" onClick={() => void save()}>
            保存
          </Button>
        }
      />
      <div className="mx-auto grid max-w-xl gap-10 px-4 pb-16 md:max-w-5xl md:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
        <div>
          <Field label="料理の名前">
            <TextInput
              ref={nameInput}
              aria-label="料理の名前"
              aria-invalid={error !== ''}
              placeholder="鶏とほうれん草のクリーム煮"
              className="font-label text-xl! font-semibold"
              value={draft.name}
              onChange={(e) => {
                setError('');
                set({ name: e.target.value });
              }}
            />
            {error && (
              <p role="alert" className="pt-1 text-sm text-danger">
                {error}
              </p>
            )}
          </Field>
          <div className="flex flex-wrap items-end gap-x-8">
            <Field label="何人分">
              <Stepper label="何人分" value={draft.servings} min={1} suffix="人分" onChange={(servings) => set({ servings })} />
            </Field>
            <Field label="かかる時間">
              <span className="flex items-center gap-2">
                <TextInput
                  aria-label="かかる時間（分）"
                  inputMode="numeric"
                  className="w-20! text-right"
                  value={draft.minutes ?? ''}
                  onChange={(e) => {
                    const n = Number(e.target.value.normalize('NFKC').replace(/\D/g, ''));
                    set({ minutes: n > 0 ? n : null });
                  }}
                />
                分
              </span>
            </Field>
          </div>
          <PhotoField imageId={draft.imageId} onChange={(imageId) => set({ imageId })} />

          <Section title="材料">
            <LinesEditor
              lines={draft.ingredients}
              ingredients={ingredients}
              onChange={(l) => set({ ingredients: l })}
              overrides={draft.overrides}
              onOverrides={(overrides) => set({ overrides })}
            />
          </Section>
          <Section title="手順">
            <StepsEditor entries={draft.entries} slots={draft.slots} onChange={(entries) => set({ entries })} />
          </Section>
          <Section title="切り替え">
            <SlotsEditor recipe={draft} parts={book.parts} axes={book.axes} onChange={setDraft} />
          </Section>
          <Section title="タグ">
            <p className="text-sm text-muted">「質問で探す」で使います。迷うものは空のままで構いません。</p>
            <TagsEditor axes={book.axes} value={draft.tags} onChange={(tags) => set({ tags })} />
          </Section>
          <Section title="メモ">
            <textarea
              aria-label="メモ"
              rows={3}
              placeholder="参考にしたページや、気をつけること"
              className="w-full rounded-lg border border-line bg-surface p-3 text-base placeholder:text-muted"
              value={draft.memo}
              onChange={(e) => set({ memo: e.target.value })}
            />
          </Section>
          {!isNew && (
            <Button variant="danger" className="mt-6 w-full" onClick={() => void remove()}>
              このレシピを消す
            </Button>
          )}
        </div>
        <aside aria-label="出来上がり" className="hidden md:block">
          <div className="sticky top-20 max-h-[calc(100dvh-6rem)] overflow-y-auto rounded-lg border border-line bg-surface p-5">
            <Preview recipe={draft} parts={book.parts} nameOf={ingredients.nameOf} />
          </div>
        </aside>
      </div>
      <LeaveGuard dirty={() => !saved.current && JSON.stringify(draft) !== JSON.stringify(initial)} />
    </>
  );
}

function Preview({ recipe, parts, nameOf }: { recipe: Recipe; parts: Map<ID, Part>; nameOf: (id: ID) => string }) {
  const { ingredients, blocks } = composeRecipe(cleanRecipe(recipe), parts, defaultSelection(cleanRecipe(recipe)));
  return (
    <>
      <p className="font-label text-2xl font-semibold">{recipe.name || '料理の名前'}</p>
      <p className="pt-1 text-muted">
        {recipe.servings}人分{recipe.minutes === null ? '' : ` ${recipe.minutes}分`}
      </p>
      {ingredients.map((g) => (
        <div key={g.key} className="pt-4">
          {g.heading && <p className="pb-1 font-label font-semibold">{g.heading}</p>}
          <ul className="divide-y divide-line border-y border-line">
            {g.lines.map((l) => (
              <li key={l.id} className="flex justify-between gap-3 py-1.5">
                <span>{nameOf(l.ingredientId)}</span>
                <span className="text-muted">{lineText(l, 1)}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
      <div className="pt-5">
        {blocks.map((b) => (
          <StepList key={b.key} block={b} note={null} ownerSteps={[]} />
        ))}
      </div>
    </>
  );
}
