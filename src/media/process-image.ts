import { config } from '../config';

// 画像の縮小と WebP への変換。docs/spec.md > 画像処理仕様
// すべて端末内で行う。ブラウザが WebP を書き出せない端末（iPhone の Safari など）では、
// WebAssembly 版のエンコーダを使う。

export interface Processed {
  blob: Blob;
  width: number;
  height: number;
}

type Size = { maxEdge: number; quality: number };

function canvasOf(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('画像を処理できませんでした');
  ctx.imageSmoothingQuality = 'high';
  return [canvas, ctx];
}

/** 半分ずつ縮めて、目標の大きさにする（一度に縮めると粗くなるため） */
function shrink(source: ImageBitmap, maxEdge: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const scale = Math.min(1, maxEdge / Math.max(source.width, source.height));
  const width = Math.max(1, Math.round(source.width * scale));
  const height = Math.max(1, Math.round(source.height * scale));
  let current: CanvasImageSource = source;
  let w = source.width;
  let h = source.height;
  while (w / 2 > width) {
    const [half, ctx] = canvasOf(Math.round(w / 2), Math.round(h / 2));
    ctx.drawImage(current, 0, 0, half.width, half.height);
    current = half;
    w = half.width;
    h = half.height;
  }
  const [canvas, ctx] = canvasOf(width, height);
  ctx.drawImage(current, 0, 0, width, height);
  return [canvas, ctx];
}

async function toWebp(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D, quality: number): Promise<Blob> {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', quality));
  if (blob?.type === 'image/webp') return blob;
  const { default: encode } = await import('@jsquash/webp/encode');
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return new Blob([await encode(data, { quality: Math.round(quality * 100) })], { type: 'image/webp' });
}

export async function processImage(file: Blob, size: Size = config.image.full): Promise<Processed> {
  // 写真の向き（EXIF）を反映して読む
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    const [canvas, ctx] = shrink(bitmap, size.maxEdge);
    return { blob: await toWebp(canvas, ctx, size.quality), width: canvas.width, height: canvas.height };
  } finally {
    bitmap.close();
  }
}
