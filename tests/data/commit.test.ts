import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { afterEach, describe, expect, it } from 'vitest';
import { catalog } from '../../src/data/catalog';
import { CellaDB } from '../../src/data/db';
import { DATA_SCHEMA_VERSION } from '../../src/data/migrations';
import { alive } from '../../src/data/repos/base';
import { commit, revert } from '../../src/data/repos/commit';
import { seedIfEmpty } from '../../src/data/seed';
import { addStock, defaultStockInput } from '../../src/domain/stock-changes';
import { exportData, importData, parseDataFile } from '../../src/sync/export-import';

let n = 0;
const dbs: CellaDB[] = [];
function freshDb(name = `commit-${n++}`) {
  const db = new CellaDB(name);
  dbs.push(db);
  return db;
}
afterEach(async () => {
  await Promise.all(dbs.splice(0).map((d) => d.delete()));
});

const egg = catalog.find((i) => i.id === 'ing-egg');
if (!egg) throw new Error('卵がない');
const stock = (id: string) => addStock(egg, defaultStockInput(egg, '2026-12-27'), [], id, '2026-12-27');

describe('commit / revert', () => {
  it('まとめて書き込み、まとめて元に戻せる', async () => {
    const db = freshDb();
    const added = await commit(db, [{ store: 'ingredients', put: egg }, { store: 'stock', put: stock('s1') }], 100);
    expect(await db.stock.get('s1')).toMatchObject({ updatedAt: 100, deletedAt: null });

    const used = await commit(db, [{ store: 'stock', remove: 's1', patch: { endReason: 'used' } }], 200);
    expect(await db.stock.get('s1')).toMatchObject({ deletedAt: 200, endReason: 'used' });

    await revert(db, used, 300);
    expect(await db.stock.get('s1')).toMatchObject({ deletedAt: null, endReason: null, updatedAt: 300 });

    // 新しく作ったものは、消したことが同期で伝わるように論理削除にする
    await revert(db, added, 400);
    expect(await db.stock.get('s1')).toMatchObject({ deletedAt: 400 });
    expect(alive(await db.ingredients.toArray())).toEqual([]);
  });

  it('既に消えているものを消しても何も起きない', async () => {
    const db = freshDb();
    expect(await commit(db, [{ store: 'stock', remove: 'ない' }])).toEqual([]);
  });
});

describe('エクスポートとインポート', () => {
  it('別の端末に取り込め、新しい方だけが残る', async () => {
    const a = freshDb();
    const b = freshDb();
    await seedIfEmpty(a);
    await seedIfEmpty(b);
    await commit(a, [{ store: 'ingredients', put: egg }, { store: 'stock', put: stock('s1') }], 100);
    await commit(b, [{ store: 'ingredients', put: { ...egg, name: 'たまご' } }], 200);

    const text = JSON.stringify(await exportData(a));
    // 取り込まれるのは在庫だけ（食材は b の方が新しく、初期データは同じ）
    expect(await importData(b, parseDataFile(text))).toBe(1);
    expect((await b.ingredients.get('ing-egg'))?.name).toBe('たまご');
    expect(await b.stock.count()).toBe(1);
    expect(await importData(b, parseDataFile(text))).toBe(0);
  });

  it('関係ないファイルや新しすぎるファイルは断る', () => {
    expect(() => parseDataFile('あ')).toThrow('読めません');
    expect(() => parseDataFile('{}')).toThrow('ではない');
    expect(() => parseDataFile(JSON.stringify({ schemaVersion: DATA_SCHEMA_VERSION + 1, records: {} }))).toThrow('更新');
    expect(() => parseDataFile(JSON.stringify({ schemaVersion: 1, records: { stock: [{ id: 1 }] } }))).toThrow('壊れて');
  });

  it('古い形式のファイルには、増えた項目の初期値が入る', () => {
    const meta = { id: 'x', updatedAt: 5, deletedAt: null, deviceId: 'a' };
    const f = parseDataFile(JSON.stringify({ schemaVersion: 1, records: { recipes: [meta], parts: [meta], shopping: [meta], stock: [meta] } }));
    expect(f.records.recipes[0]).toMatchObject({ science: null });
    expect(f.records.parts[0]).toMatchObject({ science: null, servings: null });
    expect(f.records.shopping[0]).toMatchObject({ addedAt: 5 });
    expect(f.records.stock[0]).toMatchObject({ endReason: null });
  });
});

describe('DB の更新', () => {
  it('v2 で作った端末のパーツに、人数の項目が増える', async () => {
    const old = new Dexie('commit-upgrade-v2');
    old.version(2).stores({ stock: 'id', recipes: 'id', parts: 'id', shopping: 'id', settings: 'key' });
    await old.table('parts').put({ id: 'p', updatedAt: 1, name: 'トマトソース', science: null });
    old.close();
    const db = freshDb('commit-upgrade-v2');
    expect(await db.parts.get('p')).toEqual({ id: 'p', updatedAt: 1, name: 'トマトソース', science: null, servings: null });
  });

  it('v1 で作った端末のデータが v2 に上がる', async () => {
    const old = new Dexie('commit-upgrade');
    old.version(1).stores({ stock: 'id', recipes: 'id', parts: 'id', shopping: 'id', settings: 'key' });
    await old.table('stock').put({ id: 's', updatedAt: 1, deletedAt: null, deviceId: 'a', count: 2 });
    old.close();
    const db = freshDb('commit-upgrade');
    expect(await db.stock.get('s')).toEqual({ id: 's', updatedAt: 1, deletedAt: null, deviceId: 'a', count: 2, endReason: null });
  });
});
