import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { db } from '../../../data/db';
import { listTagAxes } from '../../../data/repos/master';
import { todayStr } from '../../../domain/date';
import { saveTextFile } from '../../../platform/file';
import { getStorageInfo, type StorageInfo } from '../../../platform/storage';
import { exportData, importData, parseDataFile } from '../../../sync/export-import';
import { IconChevron } from '../../components/icons';
import { ScreenHeader } from '../../components/ScreenHeader';
import { useNotice } from '../../components/Undo';
import { useMaster } from '../../hooks/useMaster';

// 設定。docs/spec.md > 画面仕様 > 設定
// TODO(フェーズ3): タグ軸の編集
// TODO(フェーズ4): Google Drive 同期

function formatBytes(n: number | null): string {
  if (n === null) return '不明';
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

const ROW = 'flex min-h-12 w-full items-center justify-between gap-3 px-4 text-left';

export function SettingsScreen() {
  const notice = useNotice();
  const master = useMaster();
  const [storage, setStorage] = useState<StorageInfo | null>(null);
  const [error, setError] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);
  const axes = useLiveQuery(() => listTagAxes(db), [], []);

  useEffect(() => {
    void getStorageInfo().then(setStorage);
  }, []);

  const doExport = async () => {
    const data = await exportData(db);
    const result = await saveTextFile(`cella-penaria-${todayStr()}.json`, JSON.stringify(data));
    if (result === 'saved') notice({ message: 'データを書き出しました' });
  };

  const doImport = async (file: File) => {
    setError('');
    try {
      const changed = await importData(db, parseDataFile(await file.text()));
      notice({ message: changed === 0 ? '新しいデータはありませんでした' : `${changed}件を取り込みました` });
    } catch (e) {
      setError(e instanceof Error ? e.message : '取り込めませんでした');
    }
  };

  const links = [
    { to: '/settings/ingredients', label: '食材', count: master.ingredients.length },
    { to: '/settings/locations', label: '保管場所', count: master.locations.length },
    { to: '/settings/categories', label: 'カテゴリ（売り場順）', count: master.categories.length },
  ];

  return (
    <>
      <ScreenHeader title="設定" back right={null} />
      <div className="mx-auto max-w-xl space-y-6 px-4 pb-8">
        <section>
          <h2 className="px-1 pb-1 text-xs text-muted">登録しているもの</h2>
          <ul className="divide-y divide-line overflow-hidden rounded-xl bg-surface text-sm">
            {links.map((l) => (
              <li key={l.to}>
                <Link to={l.to} className={ROW}>
                  <span className="flex-1">{l.label}</span>
                  <span className="text-muted tabular-nums">{l.count}</span>
                  <IconChevron className="size-4 text-muted" />
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h2 className="px-1 pb-1 text-xs text-muted">データ</h2>
          <div className="divide-y divide-line overflow-hidden rounded-xl bg-surface text-sm">
            <button type="button" className={ROW} onClick={() => void doExport()}>
              ファイルに書き出す
            </button>
            <button type="button" className={ROW} onClick={() => fileInput.current?.click()}>
              ファイルから取り込む
              <span className="text-xs text-muted">今のデータと合わせる</span>
            </button>
            <input
              ref={fileInput}
              type="file"
              accept="application/json,.json"
              aria-label="取り込むファイル"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) void doImport(file);
              }}
            />
            <div className={ROW}>
              <span>データの保護</span>
              <span className="text-muted">
                {storage === null || storage.persisted === null
                  ? '不明'
                  : storage.persisted
                    ? '自動削除されない'
                    : '未保護'}
              </span>
            </div>
            <div className={ROW}>
              <span>使用容量</span>
              <span className="text-muted">{formatBytes(storage?.usageBytes ?? null)}</span>
            </div>
          </div>
          {error && (
            <p role="alert" className="px-1 pt-2 text-sm text-danger">
              {error}
            </p>
          )}
        </section>

        <section>
          <h2 className="px-1 pb-1 text-xs text-muted">タグ軸</h2>
          <ul className="divide-y divide-line rounded-xl bg-surface text-sm">
            {axes.map((a) => (
              <li key={a.id} className="px-4 py-3">
                <p className="font-semibold">
                  {a.name}
                  <span className="ml-2 font-normal text-muted">{a.question}</span>
                </p>
                <p className="mt-1 text-muted">{a.values.map((v) => v.name).join('、')}</p>
                {a.valueSource === 'minutes' && (
                  <p className="mt-1 text-xs text-muted">所要時間から自動で決まります</p>
                )}
              </li>
            ))}
          </ul>
        </section>

        <p className="text-center text-xs text-muted">Cella Penaria</p>
      </div>
    </>
  );
}
