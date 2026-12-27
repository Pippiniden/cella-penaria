import { useEffect, useState } from 'react';
import { db } from '../../data/db';
import { loadImage } from '../../media/images';

// 保存してある写真を表示する。画像がこの端末にまだなければ何も出さない。

export function Photo({
  id,
  kind,
  alt = '',
  className = '',
}: {
  id: string;
  kind: 'full' | 'thumb';
  alt?: string;
  className?: string;
}) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let current: string | null = null;
    let cancelled = false;
    void loadImage(db, id, kind).then((blob) => {
      if (cancelled || !(blob instanceof Blob)) return;
      current = URL.createObjectURL(blob);
      setUrl(current);
    });
    return () => {
      cancelled = true;
      if (current) URL.revokeObjectURL(current);
      setUrl(null);
    };
  }, [id, kind]);
  return url ? <img src={url} alt={alt} className={className} /> : null;
}
