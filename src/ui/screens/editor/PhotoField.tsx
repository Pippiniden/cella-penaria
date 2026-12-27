import { useRef, useState } from 'react';
import { db } from '../../../data/db';
import { saveImage } from '../../../media/images';
import { Button } from '../../components/controls';
import { IconCamera } from '../../components/icons';
import { Photo } from '../../components/Photo';

// 写真の追加。撮るか選ぶと、端末内で縮小・WebP に変換してから保存する。docs/spec.md > 画像処理仕様

export function PhotoField({ imageId, onChange }: { imageId: string | null; onChange: (id: string | null) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<'idle' | 'working' | 'failed'>('idle');

  const add = async (file: File) => {
    setStatus('working');
    try {
      onChange(await saveImage(db, file));
      setStatus('idle');
    } catch {
      setStatus('failed');
    }
  };

  return (
    <div className="py-2">
      {imageId && <Photo id={imageId} kind="full" alt="料理の写真" className="mb-2 max-h-60 w-full rounded-lg object-cover" />}
      <div className="flex gap-2">
        <Button className="flex-1" disabled={status === 'working'} onClick={() => input.current?.click()}>
          <IconCamera className="size-5" />
          {status === 'working' ? '写真を変換中…' : imageId ? '写真を変える' : '写真を足す'}
        </Button>
        {imageId && (
          <Button variant="danger" onClick={() => onChange(null)}>
            外す
          </Button>
        )}
      </div>
      {status === 'failed' && (
        <p role="alert" className="pt-1.5 text-sm text-danger">
          この写真は読み込めませんでした。別の写真を選んでください。
        </p>
      )}
      <input
        ref={input}
        type="file"
        accept="image/*"
        aria-label="写真のファイル"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) void add(file);
        }}
      />
    </div>
  );
}
