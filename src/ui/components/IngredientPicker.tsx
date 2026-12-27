import { useState } from 'react';
import { defaultsForCategory } from '../../data/catalog';
import { newId } from '../../data/repos/base';
import type { Ingredient, TrackingType } from '../../data/types';
import { todayStr } from '../../domain/date';
import { expiryLabel } from '../../domain/expiry';
import { findIngredient, ingredientNames, newIngredient } from '../../domain/ingredients';
import { searchByName, toKey } from '../../domain/normalize';
import { defaultStockInput } from '../../domain/stock-changes';
import { useMaster, type Master } from '../hooks/useMaster';
import { Button, Chip, Field, Segmented, TextInput } from './controls';
import { Sheet } from './Sheet';

// 食材を選ぶ部品。検索結果の一覧、新しい食材の登録、選ぶだけのシート。

const MAX_RESULTS = 20;

export const TRACKING_OPTIONS = [
  { value: 'expiry', label: '期限で管理' },
  { value: 'quantity', label: '残量で管理' },
] as const satisfies readonly { value: TrackingType; label: string }[];

export function IngredientResults({
  query,
  master,
  onPick,
  onRegister,
}: {
  query: string;
  master: Master;
  onPick: (i: Ingredient) => void;
  onRegister: (name: string) => void;
}) {
  const today = todayStr();
  const results = searchByName(query, master.candidates, ingredientNames).slice(0, MAX_RESULTS);
  const exact = findIngredient(query, results);
  return (
    <ul className="band mt-3">
      {results.map((i) => (
        <li key={i.id}>
          <button
            type="button"
            onClick={() => onPick(i)}
            className="flex min-h-13 w-full items-center justify-between gap-3 px-4 text-left text-[1.0625rem]"
          >
            <span>{i.name}</span>
            <span className="text-sm text-muted">
              {i.tracking === 'expiry'
                ? expiryLabel(defaultStockInput(i, today).expiresOn, today)
                : master.categories.find((c) => c.id === i.categoryId)?.name}
            </span>
          </button>
        </li>
      ))}
      {!exact && toKey(query) !== '' && (
        <li>
          <button
            type="button"
            onClick={() => onRegister(query.trim())}
            className="flex min-h-13 w-full items-center px-4 text-left font-semibold text-accent"
          >
            ＋「{query.trim()}」を新しく登録
          </button>
        </li>
      )}
    </ul>
  );
}

export function RegisterIngredient({
  name: initialName,
  onClose,
  onBack,
  onDone,
}: {
  name: string;
  onClose: () => void;
  onBack: () => void;
  onDone: (i: Ingredient) => void;
}) {
  const master = useMaster();
  const [name, setName] = useState(initialName);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [tracking, setTracking] = useState<TrackingType>('expiry');
  const [error, setError] = useState('');

  return (
    <Sheet
      title="新しい食材"
      onClose={onClose}
      onBack={onBack}
      tall
      footer={
        <Button
          variant="primary"
          className="w-full"
          onClick={() => {
            if (toKey(name) === '') return setError('名前を入れてください');
            if (!categoryId) return setError('カテゴリを選んでください');
            onDone(newIngredient(newId(), name, { ...defaultsForCategory(categoryId), tracking }));
          }}
        >
          次へ
        </Button>
      }
    >
      <Field label="名前">
        <TextInput aria-label="名前" value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      <Field label="カテゴリ" group>
        <div className="flex flex-wrap gap-x-1.5">
          {master.categories.map((c) => (
            <Chip
              key={c.id}
              selected={categoryId === c.id}
              onClick={() => {
                setError('');
                setCategoryId(c.id);
                setTracking(defaultsForCategory(c.id).tracking);
              }}
            >
              {c.name}
            </Chip>
          ))}
        </div>
      </Field>
      <Field
        label="管理のしかた"
        hint={tracking === 'expiry' ? '買うたびに期限つきで登録します' : '「ある・少ない・ない」だけを記録します'}
      >
        <Segmented label="管理のしかた" value={tracking} options={TRACKING_OPTIONS} onChange={setTracking} />
      </Field>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </Sheet>
  );
}

/** 食材を1つ選ぶシート。まだ登録していない食材（カタログ・新規）も選べる。登録は、使う側が保存するときに行う */
export function IngredientPickerSheet({
  title = '食材を選ぶ',
  initialQuery = '',
  onPick,
  onClose,
}: {
  title?: string;
  initialQuery?: string;
  onPick: (i: Ingredient) => void;
  onClose: () => void;
}) {
  const master = useMaster();
  const [query, setQuery] = useState(initialQuery);
  const [registering, setRegistering] = useState<string | null>(null);
  if (registering !== null) {
    return (
      <RegisterIngredient
        name={registering}
        onClose={onClose}
        onBack={() => setRegistering(null)}
        onDone={onPick}
      />
    );
  }
  return (
    <Sheet title={title} onClose={onClose} tall>
      <TextInput
        type="search"
        aria-label="食材を検索"
        placeholder="食材名"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {query.trim() !== '' && (
        <IngredientResults query={query} master={master} onPick={onPick} onRegister={setRegistering} />
      )}
    </Sheet>
  );
}
