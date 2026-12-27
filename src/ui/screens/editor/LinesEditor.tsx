import { useRef, useState } from 'react';
import { newId } from '../../../data/repos/base';
import type { IngredientLine, SubstituteOverride } from '../../../data/types';
import { findIngredient, ingredientNames } from '../../../domain/ingredients';
import { parseAmount, parseLine, parseLines, type ParsedText } from '../../../domain/line-parse';
import { searchByName } from '../../../domain/normalize';
import { lineText } from '../../../domain/scaling';
import { Button, Chip, Field, Segmented, TextInput } from '../../components/controls';
import { IngredientPickerSheet } from '../../components/IngredientPicker';
import { Sheet } from '../../components/Sheet';
import { SortableList } from '../../components/SortableList';
import { blankSubstitute, SubstituteFields } from '../../components/SubstituteFields';
import type { DraftIngredients } from './useDraftIngredients';

// 材料の入力。「鶏もも肉 300g」と1行書いて足す。複数行の貼り付けもできる。
// docs/spec.md > 画面仕様 > エディタ

interface Props {
  lines: IngredientLine[];
  ingredients: DraftIngredients;
  onChange: (lines: IngredientLine[]) => void;
  /** レシピのときだけ。「この料理での代用」 */
  overrides?: SubstituteOverride[];
  onOverrides?: (o: SubstituteOverride[]) => void;
}

export function LinesEditor({ lines, ingredients, onChange, overrides, onOverrides }: Props) {
  const [text, setText] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const target = lines.find((l) => l.id === editing);

  const add = (parsed: ParsedText[]) => {
    // 同じ貼り付けの中で新しい食材が重なっても1つにまとめる
    const made = new Map<string, string>();
    const next = parsed.map((p): IngredientLine => {
      const ingredientId = made.get(p.name) ?? ingredients.resolve(p.name).id;
      made.set(p.name, ingredientId);
      return {
        id: newId(),
        ingredientId,
        displayText: p.displayText,
        amount: p.amount,
        unit: p.unit,
        optional: false,
      };
    });
    onChange([...lines, ...next]);
    setText('');
  };

  // 名前を書いている途中だけ、候補を出す
  const typing = parseLine(text);
  const suggestions =
    typing && typing.displayText === '' && !findIngredient(typing.name, ingredients.candidates)
      ? searchByName(typing.name, ingredients.candidates, ingredientNames).slice(0, 6)
      : [];

  return (
    <>
      {lines.length > 0 && (
        <SortableList
          items={lines}
          idOf={(l) => l.id}
          labelOf={(l) => ingredients.nameOf(l.ingredientId)}
          onChange={onChange}
        >
          {(l) => (
            <button
              type="button"
              onClick={() => setEditing(l.id)}
              className="flex min-h-12 w-full items-center justify-between gap-3 py-2 pr-4 text-left"
            >
              <span className="min-w-0">
                {ingredients.nameOf(l.ingredientId)}
                {ingredients.isNew(l.ingredientId) && <span className="ml-2 text-sm text-accent">新しい食材</span>}
                {l.optional && <span className="ml-2 text-sm text-muted">なくてもよい</span>}
              </span>
              <span className="shrink-0 text-muted">{lineText(l, 1) || '分量なし'}</span>
            </button>
          )}
        </SortableList>
      )}
      <form
        className="flex gap-2 pt-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (typing) add([typing]);
        }}
      >
        <TextInput
          ref={input}
          aria-label="材料を足す"
          placeholder="鶏もも肉 300g"
          enterKeyHint="next"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onPaste={(e) => {
            const pasted = e.clipboardData.getData('text');
            if (!pasted.includes('\n')) return;
            e.preventDefault();
            add(parseLines(pasted));
          }}
        />
        <Button type="submit" className="shrink-0">
          足す
        </Button>
      </form>
      {suggestions.length > 0 && (
        <div className="hscroll -mx-4 flex gap-1.5 px-4 pt-1">
          {suggestions.map((i) => (
            <Chip
              key={i.id}
              onClick={() => {
                setText(`${i.name} `);
                input.current?.focus();
              }}
            >
              {i.name}
            </Chip>
          ))}
        </div>
      )}
      {lines.length === 0 && (
        <p className="pt-2 text-sm text-muted">1行に1つ。レシピの材料欄をそのまま貼り付けることもできます。</p>
      )}
      {target && (
        <LineSheet
          key={target.id}
          line={target}
          ingredients={ingredients}
          override={overrides?.find((o) => o.ingredientId === target.ingredientId)}
          onOverride={
            onOverrides &&
            ((o) => {
              const rest = (overrides ?? []).filter((x) => x.ingredientId !== target.ingredientId);
              onOverrides(o ? [...rest, o] : rest);
            })
          }
          onChange={(l) => onChange(lines.map((x) => (x.id === l.id ? l : x)))}
          onRemove={() => {
            onChange(lines.filter((x) => x.id !== target.id));
            setEditing(null);
          }}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}

const RULE_OPTIONS = [
  { value: 'normal', label: 'いつもの代用' },
  { value: 'noSubstitute', label: '代用しない' },
  { value: 'substitute', label: 'この料理だけ' },
] as const;

function LineSheet({
  line,
  ingredients,
  override,
  onOverride,
  onChange,
  onRemove,
  onClose,
}: {
  line: IngredientLine;
  ingredients: DraftIngredients;
  override: SubstituteOverride | undefined;
  onOverride?: (o: SubstituteOverride | null) => void;
  onChange: (l: IngredientLine) => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const [picking, setPicking] = useState(false);
  const rule = override?.rule === 'noSubstitute' || override?.rule === 'substitute' ? override.rule : 'normal';

  return (
    <Sheet
      title={ingredients.nameOf(line.ingredientId)}
      onClose={onClose}
      footer={
        <Button variant="primary" className="w-full" onClick={onClose}>
          決定
        </Button>
      }
    >
      <Field label="分量" hint={amountHint(line)}>
        <TextInput
          aria-label="分量"
          placeholder="300g、大さじ1、少々"
          value={line.displayText || lineText(line, 1)}
          onChange={(e) => onChange({ ...line, displayText: e.target.value, ...parseAmount(e.target.value) })}
        />
      </Field>
      <label className="flex min-h-12 items-center gap-3">
        <input
          type="checkbox"
          className="size-5 accent-accent"
          checked={line.optional}
          onChange={(e) => onChange({ ...line, optional: e.target.checked })}
        />
        なくても作れる
      </label>
      {onOverride && !line.optional && (
        <Field
          label="在庫にないとき"
          hint={rule === 'normal' ? '食材に登録してある代用を使います' : undefined}
        >
          <Segmented
            label="在庫にないとき"
            value={rule}
            options={RULE_OPTIONS}
            onChange={(v) =>
              onOverride(
                v === 'normal'
                  ? null
                  : v === 'noSubstitute'
                    ? { ingredientId: line.ingredientId, rule: v }
                    : { ingredientId: line.ingredientId, rule: v, substitute: blankSubstitute() },
              )
            }
          />
          {override?.rule === 'substitute' && override.substitute && (
            <div className="pt-2">
              <SubstituteFields
                value={override.substitute}
                nameOf={ingredients.nameOf}
                onAddIngredient={ingredients.add}
                onChange={(substitute) => onOverride({ ...override, substitute })}
              />
            </div>
          )}
        </Field>
      )}
      <div className="grid grid-cols-2 gap-2 pt-3">
        <Button onClick={() => setPicking(true)}>食材を変える</Button>
        <Button variant="danger" onClick={onRemove}>
          材料から外す
        </Button>
      </div>
      {picking && (
        <IngredientPickerSheet
          title="食材を変える"
          onClose={() => setPicking(false)}
          onPick={(i) => {
            ingredients.add(i);
            onChange({ ...line, ingredientId: i.id });
            setPicking(false);
          }}
        />
      )}
    </Sheet>
  );
}

const amountHint = (l: IngredientLine) =>
  l.amount !== null
    ? '人数を変えると、分量も計算されます'
    : l.displayText === ''
      ? undefined
      : 'この書き方は計算できないので、人数を変えたときは「×1.5」のように添えます';
