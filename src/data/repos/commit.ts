import type { CellaDB } from '../db';
import type {
  Category,
  CookLog,
  ID,
  ImageMeta,
  Ingredient,
  Location,
  Part,
  Recipe,
  ShoppingItem,
  StockItem,
  SyncedStore,
  SyncMeta,
  TagAxis,
} from '../types';
import { getDeviceId } from './settings';

// まとめて書き込み、あとで一括して取り消せるようにする。
// docs/spec.md > 画面仕様 > 共通部品（元に戻すバー）

export interface RecordMap {
  ingredients: Ingredient;
  stock: StockItem;
  parts: Part;
  recipes: Recipe;
  tagAxes: TagAxis;
  shopping: ShoppingItem;
  cookLogs: CookLog;
  locations: Location;
  categories: Category;
  imageMeta: ImageMeta;
}

export type Change = {
  [S in SyncedStore]:
    | { store: S; put: RecordMap[S] }
    /** 論理削除。patch で一緒に書き換える項目を渡せる */
    | { store: S; remove: ID; patch?: Partial<RecordMap[S]> };
}[SyncedStore];

/** 取り消しに使う、書き込む前の状態（新規作成だったものは before が null） */
export type Undo = { store: SyncedStore; id: ID; before: SyncMeta | null }[];

async function write(
  db: CellaDB,
  stores: SyncedStore[],
  run: (stamp: { updatedAt: number; deviceId: string }) => Promise<void>,
  now: number,
): Promise<void> {
  const deviceId = await getDeviceId(db);
  await db.transaction('rw', [...new Set(stores)], () => run({ updatedAt: now, deviceId }));
}

/** 変更を1つのトランザクションで書き込む */
export async function commit(db: CellaDB, changes: Change[], now: number = Date.now()): Promise<Undo> {
  const undo: Undo = [];
  if (changes.length === 0) return undo;
  await write(
    db,
    changes.map((c) => c.store),
    async (stamp) => {
      for (const c of changes) {
        const table = db.table<SyncMeta, ID>(c.store);
        const id = 'put' in c ? c.put.id : c.remove;
        const before = (await table.get(id)) ?? null;
        if ('put' in c) {
          await table.put({ ...c.put, ...stamp });
        } else {
          if (!before || before.deletedAt !== null) continue;
          await table.put({ ...before, ...c.patch, ...stamp, deletedAt: now });
        }
        undo.push({ store: c.store, id, before });
      }
    },
    now,
  );
  return undo;
}

/** commit を取り消す。同期で他の端末にも伝わるように、更新日時は新しくする */
export async function revert(db: CellaDB, undo: Undo, now: number = Date.now()): Promise<void> {
  if (undo.length === 0) return;
  await write(
    db,
    undo.map((u) => u.store),
    async (stamp) => {
      for (const u of [...undo].reverse()) {
        const table = db.table<SyncMeta, ID>(u.store);
        if (u.before) {
          await table.put({ ...u.before, ...stamp });
        } else {
          const current = await table.get(u.id);
          if (current) await table.put({ ...current, ...stamp, deletedAt: now });
        }
      }
    },
    now,
  );
}
