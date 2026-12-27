import { config } from '../config';
import type { CellaDB } from '../data/db';
import { newId } from '../data/repos/base';
import { commit } from '../data/repos/commit';
import type { ID } from '../data/types';
import { processImage } from './process-image';

// 画像の保存と読み出し。画像は書き換えず、差し替えは新しい ID で保存する（CLAUDE.md ルール6）。

/** 写真を縮小・変換して保存し、その ID を返す */
export async function saveImage(db: CellaDB, file: Blob): Promise<ID> {
  const id = newId();
  const { blob, width, height } = await processImage(file);
  await db.imageBlobs.put({ id, blob });
  await commit(db, [
    {
      store: 'imageMeta',
      put: { id, updatedAt: 0, deletedAt: null, deviceId: '', width, height, bytes: blob.size, uploaded: false },
    },
  ]);
  await makeThumb(db, id, blob);
  return id;
}

async function makeThumb(db: CellaDB, id: ID, source: Blob): Promise<Blob> {
  const { blob } = await processImage(source, config.image.thumb);
  await db.thumbBlobs.put({ id, blob });
  return blob;
}

/** 画像を読む。サムネイルがなければ（他の端末から届いた直後など）本画像から作る。画像がなければ null */
export async function loadImage(db: CellaDB, id: ID, kind: 'full' | 'thumb'): Promise<Blob | null> {
  if (kind === 'thumb') {
    const thumb = await db.thumbBlobs.get(id);
    if (thumb) return thumb.blob;
  }
  const full = await db.imageBlobs.get(id);
  if (!full) return null;
  return kind === 'full' ? full.blob : makeThumb(db, id, full.blob);
}
