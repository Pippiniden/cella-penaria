// ファイルの書き出し。iPhone のホーム画面アプリではダウンロードが使いにくいため、
// ファイルを共有できる端末では共有画面（「ファイルに保存」など）を使い、できなければダウンロードする。

export type SaveResult = 'saved' | 'cancelled';

export async function saveTextFile(name: string, text: string, type = 'application/json'): Promise<SaveResult> {
  const file = new File([text], name, { type });
  const touch = window.matchMedia('(pointer: coarse)').matches;
  if (touch && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return 'saved';
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled';
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return 'saved';
}
