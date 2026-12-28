import type Dexie from 'dexie';
import type { SyncedStore } from './types';

// IndexedDB のスキーマ定義。保存する形を変えたら、ここに新しい version を追加する（CLAUDE.md ルール3）。
// 既存の version は書き換えない。古いデータへの初期値の補完は upgradeRecord に書き、
// 端末内の DB（.upgrade）と、取り込むファイル（エクスポート・同期）の両方で同じ処理を使う。
// 注意: boolean はインデックスにできない（IndexedDB のキーにならない）。

/** 同期ファイル（data.json）の形式のバージョン。保存する形を変えたら 1 上げる */
export const DATA_SCHEMA_VERSION = 3;

type Row = Record<string, unknown>;

/** 古い形式のレコードに、後から増えた項目の初期値を補う */
export function upgradeRecord(store: SyncedStore, row: Row, fromVersion: number): Row {
  let r = row;
  if (fromVersion < 2) {
    // v2: 科学メモ、在庫から外した理由、買い物の追加日時
    if (store === 'recipes' || store === 'parts') r = { science: null, ...r };
    if (store === 'stock') r = { endReason: null, ...r };
    if (store === 'shopping') r = { addedAt: r.updatedAt ?? 0, ...r };
  }
  if (fromVersion < 3) {
    // v3: パーツが何人分か。前からあるものは分からないので null（使うレシピの人数分とみなす）
    if (store === 'parts') r = { servings: null, ...r };
  }
  return r;
}

export function applyMigrations(db: Dexie): void {
  db.version(1).stores({
    ingredients: 'id, name, updatedAt',
    stock: 'id, ingredientId, expiresOn, locationId, updatedAt',
    parts: 'id, updatedAt',
    recipes: 'id, updatedAt',
    tagAxes: 'id, order',
    shopping: 'id, updatedAt',
    cookLogs: 'id, recipeId, cookedOn',
    locations: 'id, order',
    categories: 'id, order',
    imageMeta: 'id, updatedAt',
    imageBlobs: 'id',
    thumbBlobs: 'id',
    foods: 'code, key',
    settings: 'key',
  });

  // ストアやインデックスは変わらない。レコードの項目だけ補う
  db.version(2).upgrade(async (tx) => {
    for (const store of ['recipes', 'parts', 'stock', 'shopping'] as const) {
      await tx
        .table(store)
        .toCollection()
        .modify((row: Row, ref) => {
          ref.value = upgradeRecord(store, row, 1);
        });
    }
  });

  db.version(3).upgrade(async (tx) => {
    await tx
      .table('parts')
      .toCollection()
      .modify((row: Row, ref) => {
        ref.value = upgradeRecord('parts', row, 2);
      });
  });
}
