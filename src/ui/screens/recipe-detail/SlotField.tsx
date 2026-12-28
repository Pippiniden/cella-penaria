import { useMemo, useState } from 'react';
import { stapleIds } from '../../../data/catalog';
import type { ID, Recipe, Slot } from '../../../data/types';
import { SWAP_GROUPS, swapChoices, type SwapChoice, type SwapGroup } from '../../../domain/swap';
import { addSlotOption } from '../../actions/recipe';
import { Button, Chip, Field, GroupTitle } from '../../components/controls';
import { IconCheck, IconSwap } from '../../components/icons';
import { Sheet } from '../../components/Sheet';
import { useNotice } from '../../components/Undo';
import type { RecipeBook } from '../../hooks/useRecipeBook';

// 切り替えの選択。登録した選択肢はチップで、同じ種類のほかのパーツは在庫つきのシートから選ぶ。
// docs/spec.md > 画面仕様 > レシピ詳細

const GROUP_TITLE: Record<SwapGroup, string> = {
  ready: 'あるもので作れる',
  substitute: '代用すれば作れる',
  check: '家にあるか確かめる',
  missing: '足りないものがある',
};

interface Props {
  recipe: Recipe;
  slot: Slot;
  book: RecipeBook;
  /** 選んでいるパーツ。null＝なし */
  selected: ID | null;
  onSelect: (partId: ID | null) => void;
}

export function SlotField({ recipe, slot, book, selected, onSelect }: Props) {
  const notice = useNotice();
  const [open, setOpen] = useState(false);
  const choices = useMemo(
    () => swapChoices(recipe, slot, book.parts, book.kitchen, stapleIds),
    [recipe, slot, book.parts, book.kitchen],
  );
  const choiceOf = (id: ID) => choices.find((c) => c.part.id === id);
  const makeable = choices.filter((c) => c.group === 'ready' || c.group === 'substitute').length;
  // 登録した選択肢にない、今回だけのパーツ
  const guest = selected !== null && !slot.optionPartIds.includes(selected) ? choiceOf(selected)?.part : undefined;

  const chip = (id: ID) => {
    const c = choiceOf(id);
    if (!c) return null;
    const lacking = c.missing.length > 0;
    return (
      <Chip
        key={id}
        selected={selected === id}
        dashed={lacking}
        label={lacking ? `${c.part.name}（足りない材料がある）` : undefined}
        onClick={() => onSelect(id)}
      >
        {c.part.name}
      </Chip>
    );
  };

  return (
    <Field label={slot.name} group>
      <div className="flex flex-wrap gap-x-1.5">
        {slot.optionPartIds.map(chip)}
        {guest && chip(guest.id)}
        {slot.allowNone && (
          <Chip selected={selected === null} onClick={() => onSelect(null)}>
            なし
          </Chip>
        )}
      </div>
      {guest && (
        <p className="flex flex-wrap items-center gap-x-1 text-[0.9375rem] text-muted">
          {guest.name}は今回だけの組み合わせです。
          <Button
            variant="plain"
            className="px-0!"
            onClick={async () => {
              const undo = await addSlotOption(recipe, slot.id, guest.id);
              notice({ message: `${guest.name}を選択肢に入れました`, undo });
            }}
          >
            いつもの選択肢に入れる
          </Button>
        </p>
      )}
      {choices.length > 1 && (
        <Button className="mt-1" onClick={() => setOpen(true)}>
          <IconSwap className="size-5" />
          {makeable > 0 ? `あるもので作れる${slot.name}（${makeable}種）` : `ほかの${slot.name}を見る`}
        </Button>
      )}
      {open && (
        <Sheet title={`${slot.name}を選ぶ`} onClose={() => setOpen(false)} tall={choices.length > 5}>
          {SWAP_GROUPS.map((group) => {
            const rows = choices.filter((c) => c.group === group);
            if (rows.length === 0) return null;
            return (
              <section key={group}>
                <GroupTitle>{GROUP_TITLE[group]}</GroupTitle>
                <ul className="band">
                  {rows.map((c) => (
                    <li key={c.part.id}>
                      <button
                        type="button"
                        aria-pressed={selected === c.part.id}
                        className="flex min-h-13 w-full items-center gap-3 px-4 py-2 text-left"
                        onClick={() => {
                          onSelect(c.part.id);
                          setOpen(false);
                        }}
                      >
                        <span className="min-w-0 flex-1">
                          {c.part.name}
                          {notesOf(c, book.nameOf).map((n) => (
                            <span key={n} className="block text-sm text-muted">
                              {n}
                            </span>
                          ))}
                        </span>
                        {selected === c.part.id && <IconCheck className="size-5 shrink-0 text-accent" />}
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </Sheet>
      )}
    </Field>
  );
}

function notesOf(c: SwapChoice, nameOf: (id: ID) => string): string[] {
  const names = (ids: ID[]) => ids.map(nameOf).join('、');
  return [
    ...(c.missing.length > 0 ? [`足りない：${names(c.missing)}`] : []),
    ...(c.unlisted.length > 0 ? [`在庫に登録がない：${names(c.unlisted)}`] : []),
    ...c.substituted.map(
      (s) => `${nameOf(s.ingredientId)}の代わりに${s.substitute.items.map((i) => nameOf(i.ingredientId)).join('＋')}`,
    ),
    ...(c.expiring.length > 0 ? [`期限が近い${names(c.expiring)}を使う`] : []),
  ];
}
