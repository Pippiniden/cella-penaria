import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { newId } from '../../../data/repos/base';
import { todayStr } from '../../../domain/date';
import { parseExchange } from '../../../domain/exchange';
import { onHandNames } from '../../../domain/kitchen';
import { toKey } from '../../../domain/normalize';
import { buildParts, buildRecipe, type BuildContext } from '../../../domain/recipe-build';
import { buildPartsRequest, buildRecipeRequest, type RequestContext } from '../../../domain/science-request';
import { copyText } from '../../../platform/clipboard';
import { createUnknownIngredient, saveDraft, savePartsDraft } from '../../actions/recipe';
import { Button, Segmented } from '../../components/controls';
import { ErrorList, PasteBox } from '../../components/PasteBox';
import { ScreenHeader } from '../../components/ScreenHeader';
import { useNotice } from '../../components/Undo';
import { useMaster } from '../../hooks/useMaster';
import { useRecipeBook, type RecipeBook } from '../../hooks/useRecipeBook';
import { PartsPreview, RecipePreview } from './ImportPreview';
import { SauceIdeas } from './SauceIdeas';

// Claude の答え（JSON）から、レシピかソースなどのパーツを取り込む。docs/spec.md > Claude 連携 > 取り込み

type Mode = 'recipe' | 'parts';

export function RecipeImportScreen() {
  const book = useRecipeBook();
  if (!book) return <ScreenHeader title="Claude に作ってもらう" back right={null} />;
  return <Import book={book} />;
}

function Import({ book }: { book: RecipeBook }) {
  const master = useMaster();
  const notice = useNotice();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const mode: Mode = params.get('for') === 'parts' ? 'parts' : 'recipe';
  const [wanted, setWanted] = useState<string[]>([]);
  const [text, setText] = useState('');

  const request = useMemo(
    (): RequestContext => ({
      axes: book.axes,
      parts: [...book.parts.values()],
      nameOf: book.nameOf,
      onHand: onHandNames(book.stock, book.ingredients),
    }),
    [book],
  );
  const copy = async () => {
    const body = mode === 'parts' ? buildPartsRequest(request, wanted) : buildRecipeRequest(request);
    notice({ message: (await copyText(body)) ? '依頼文をコピーしました' : 'コピーできませんでした' });
  };
  const attached = [
    ...(request.parts.length > 0 ? [`登録済みのパーツ${request.parts.length}件`] : []),
    ...(request.onHand.length > 0 ? [`家にあるもの${request.onHand.length}品`] : []),
  ];

  const parsed = useMemo(() => (text.trim() === '' ? null : parseExchange(text)), [text]);
  const draft = useMemo(() => {
    if (!parsed?.ok || parsed.data.type === 'science') return null;
    const ctx: BuildContext = {
      candidates: master.candidates,
      registeredIds: new Set(master.ingredients.map((i) => i.id)),
      parts: [...book.parts.values()],
      axes: book.axes,
      createIngredient: createUnknownIngredient,
      newId,
      today: todayStr(),
    };
    return parsed.data.type === 'parts'
      ? { type: 'parts' as const, ...buildParts(parsed.data.parts, ctx) }
      : { type: 'recipe' as const, ...buildRecipe(parsed.data.recipe, ctx) };
  }, [parsed, book, master.candidates, master.ingredients]);

  // 科学メモだけの結果を貼った場合は、付ける先のレシピへ案内する
  const scienceName = parsed?.ok && parsed.data.type === 'science' ? parsed.data.name : null;
  const target = scienceName ? book.recipes.find((r) => toKey(r.name) === toKey(scienceName)) : undefined;

  return (
    <>
      <ScreenHeader title="Claude に作ってもらう" back right={null} />
      <div className="mx-auto max-w-xl px-4 pb-10">
        <Segmented
          label="作ってもらうもの"
          className="mb-5"
          value={mode}
          options={[
            { value: 'recipe', label: 'レシピ' },
            { value: 'parts', label: 'ソースなどのパーツ' },
          ]}
          onChange={(v) => setParams(v === 'parts' ? { for: 'parts' } : {}, { replace: true })}
        />
        <ol className="space-y-5">
          <li>
            <h2 className="font-label text-lg font-semibold">1. Claude に頼む</h2>
            <p className="pt-1 pb-3 text-muted">
              {mode === 'recipe'
                ? '依頼文をコピーして Claude に貼り、続けてレシピの文章か URL を入れて送ります。'
                : '依頼文をコピーして Claude に貼り、最後に作ってほしいものを書いて送ります。定番から選んでおくこともできます。'}
            </p>
            {mode === 'parts' && <SauceIdeas parts={request.parts} value={wanted} onChange={setWanted} />}
            <Button className="w-full" onClick={() => void copy()}>
              依頼文をコピー
            </Button>
            {attached.length > 0 && (
              <p className="pt-1.5 text-sm text-muted">{attached.join('と、')}の名前も、依頼文に入ります。</p>
            )}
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
        {draft?.type === 'recipe' && (
          <RecipePreview
            draft={draft}
            duplicated={book.recipes.some((r) => toKey(r.name) === toKey(draft.recipe.name))}
            onSave={async () => {
              const undo = await saveDraft(draft);
              notice({ message: `${draft.recipe.name}を取り込みました`, undo });
              void navigate(`/recipes/${draft.recipe.id}`, { replace: true });
            }}
          />
        )}
        {draft?.type === 'parts' && (
          <PartsPreview
            draft={draft}
            onSave={async () => {
              const undo = await savePartsDraft(draft);
              notice({ message: `${draft.newParts.length}件のパーツを取り込みました`, undo });
              void navigate('/settings/parts', { replace: true });
            }}
          />
        )}
      </div>
    </>
  );
}
