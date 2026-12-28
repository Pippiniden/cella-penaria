import { useLiveQuery } from 'dexie-react-hooks';
import { useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { config } from '../../../config';
import { db } from '../../../data/db';
import { alive, newId } from '../../../data/repos/base';
import { commit } from '../../../data/repos/commit';
import { listTagAxes } from '../../../data/repos/master';
import type { Part, TagAxis } from '../../../data/types';
import { blankPart, cleanPart, usedIngredientIds } from '../../../domain/draft';
import { toKey } from '../../../domain/normalize';
import { registrations } from '../../actions/stock';
import { Confirm, LeaveGuard } from '../../components/Confirm';
import { ActionBar, Button, Chip, Field, Section, Stepper, TextInput } from '../../components/controls';
import { EmptyState } from '../../components/EmptyState';
import { ScreenHeader } from '../../components/ScreenHeader';
import { Sheet } from '../../components/Sheet';
import { useNotice } from '../../components/Undo';
import { LinesEditor } from './LinesEditor';
import { StepsEditor } from './StepsEditor';
import { TagsEditor } from './TagsEditor';
import { useDraftIngredients, type DraftIngredients } from './useDraftIngredients';

// パーツ（ソース・トッピングなど、入れ替えられる部分）の編集。
// 単独の画面と、レシピの編集中に開くシートの2通りで使う。

export const PART_KINDS = ['ソース', 'トッピング', '付け合わせ', '主食', '下味'];

function usePartDraft(initial: Part) {
  const [draft, setDraft] = useState(initial);
  const [error, setError] = useState('');
  const ingredients = useDraftIngredients();
  const notice = useNotice();
  const saved = useRef(false);
  const start = useRef(JSON.stringify(initial));

  const save = async (): Promise<Part | null> => {
    const part = cleanPart(draft);
    if (toKey(part.name) === '') {
      setError('名前を入れてください');
      return null;
    }
    saved.current = true;
    const undo = await commit(db, [
      ...(await registrations(ingredients.pick(usedIngredientIds(part)))),
      { store: 'parts', put: part },
    ]);
    notice({ message: `${part.name}を保存しました`, undo });
    return part;
  };
  return {
    draft,
    setDraft,
    error,
    ingredients,
    save,
    dirty: () => !saved.current && JSON.stringify(draft) !== start.current,
    markSaved: () => {
      saved.current = true;
    },
  };
}

function PartForm({
  draft,
  onChange,
  ingredients,
  axes,
  error,
}: {
  draft: Part;
  onChange: (p: Part) => void;
  ingredients: DraftIngredients;
  axes: TagAxis[];
  error: string;
}) {
  const set = (patch: Partial<Part>) => onChange({ ...draft, ...patch });
  return (
    <>
      <Field label="名前">
        <TextInput
          aria-label="パーツの名前"
          aria-invalid={error !== ''}
          placeholder="トマトソース"
          value={draft.name}
          onChange={(e) => set({ name: e.target.value })}
        />
        {error && (
          <p role="alert" className="pt-1 text-sm text-danger">
            {error}
          </p>
        )}
      </Field>
      <Field label="種類" group>
        <div className="flex flex-wrap gap-x-1.5">
          {[...new Set([...PART_KINDS, draft.kind])].map((k) => (
            <Chip key={k} selected={draft.kind === k} onClick={() => set({ kind: k })}>
              {k}
            </Chip>
          ))}
        </div>
      </Field>
      <Section title="材料">
        {draft.servings === null ? (
          <div className="pb-3">
            <p className="text-sm text-muted">何人分か決まっていないので、使うレシピの人数分とみなしています。</p>
            <Button variant="plain" className="px-0!" onClick={() => set({ servings: config.defaultServings })}>
              何人分かを決める
            </Button>
          </div>
        ) : (
          <div className="pb-3">
            <Stepper label="材料の人数" value={draft.servings} min={1} suffix="人分" onChange={(n) => set({ servings: n })} />
            <p className="pt-1 text-sm text-muted">人数の違うレシピで使うときは、換算して表示します</p>
          </div>
        )}
        <LinesEditor lines={draft.ingredients} ingredients={ingredients} onChange={(l) => set({ ingredients: l })} />
      </Section>
      <Section title="手順">
        <StepsEditor
          entries={draft.steps.map((step) => ({ type: 'step', step }))}
          onChange={(entries) => set({ steps: entries.flatMap((e) => (e.type === 'step' ? [e.step] : [])) })}
        />
      </Section>
      <Section title="タグ">
        <TagsEditor axes={axes.filter((a) => a.partTaggable)} value={draft.tags} onChange={(tags) => set({ tags })} />
      </Section>
    </>
  );
}

/** レシピの編集中に、パーツを作る・直すシート */
export function PartEditorSheet({
  part,
  kind,
  servings,
  axes,
  onClose,
  onSaved,
}: {
  /** null なら新しく作る */
  part: Part | null;
  kind: string;
  /** 新しく作るときの人数 */
  servings: number;
  axes: TagAxis[];
  onClose: () => void;
  onSaved: (p: Part) => void;
}) {
  const [initial] = useState(() => part ?? blankPart(newId(), kind, servings));
  const { draft, setDraft, error, ingredients, save, dirty } = usePartDraft(initial);
  const [confirming, setConfirming] = useState(false);
  return (
    <>
      <Sheet
        title={part ? part.name : `新しい${kind}`}
        onClose={() => (dirty() ? setConfirming(true) : onClose())}
        tall
        footer={
          <Button
            variant="primary"
            className="w-full"
            onClick={async () => {
              const p = await save();
              if (p) onSaved(p);
            }}
          >
            {part ? '保存' : '作って選択肢に入れる'}
          </Button>
        }
      >
        <PartForm draft={draft} onChange={setDraft} ingredients={ingredients} axes={axes} error={error} />
      </Sheet>
      {confirming && (
        <Confirm
          title="保存していない変更があります"
          message="このまま閉じると、変更した内容は消えます。"
          confirmLabel="破棄して閉じる"
          cancelLabel="編集を続ける"
          onConfirm={onClose}
          onCancel={() => setConfirming(false)}
        />
      )}
    </>
  );
}

export function PartEditorScreen() {
  const { id } = useParams();
  const data = useLiveQuery(async () => {
    const [part, axes] = await Promise.all([id ? db.parts.get(id) : undefined, listTagAxes(db)]);
    return { part: part && part.deletedAt === null ? part : null, axes };
  }, [id]);
  const [blank] = useState(() => blankPart(newId(), PART_KINDS[0] ?? 'ソース'));
  if (!data) return null;
  if (id && !data.part) {
    return (
      <>
        <ScreenHeader title="パーツ" back right={null} />
        <EmptyState message="このパーツは見つかりません" />
      </>
    );
  }
  return <PartEditor initial={data.part ?? blank} isNew={!id} axes={data.axes} />;
}

function PartEditor({ initial, isNew, axes }: { initial: Part; isNew: boolean; axes: TagAxis[] }) {
  const navigate = useNavigate();
  const notice = useNotice();
  const { draft, setDraft, error, ingredients, save, dirty, markSaved } = usePartDraft(initial);
  return (
    <>
      <ScreenHeader title={isNew ? '新しいパーツ' : initial.name} back right={null} />
      <div className="mx-auto max-w-xl px-4 pb-28">
        <PartForm draft={draft} onChange={setDraft} ingredients={ingredients} axes={axes} error={error} />
        {!isNew && (
          <Button
            variant="danger"
            className="mt-6 w-full"
            onClick={async () => {
              const using = alive(await db.recipes.toArray()).filter((r) =>
                r.slots.some((s) => s.optionPartIds.includes(initial.id)),
              );
              if (using.length > 0) {
                return notice({ message: `「${using[0]?.name ?? ''}」など${using.length}件で使っているので消せません` });
              }
              markSaved();
              const undo = await commit(db, [{ store: 'parts', remove: initial.id }]);
              notice({ message: `${initial.name}を消しました`, undo });
              void navigate(-1);
            }}
          >
            このパーツを消す
          </Button>
        )}
      </div>
      <ActionBar>
        <Button
          variant="primary"
          className="flex-1"
          onClick={async () => {
            if (await save()) void navigate(-1);
          }}
        >
          保存
        </Button>
      </ActionBar>
      <LeaveGuard dirty={dirty} />
    </>
  );
}
