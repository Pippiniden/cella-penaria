// 見出しを改行してよい場所で区切る。docs/spec.md > 画面仕様 > 見た目の方針

/**
 * 「鶏とほうれん草のクリーム煮」→「鶏と」「ほうれん草の」「クリーム煮」。
 * 1文字だけの語（助詞や「煮」「丼」）は前の語につなぎ、行の頭に来ないようにする。
 */
export function phrases(text: string): string[] {
  if (typeof Intl.Segmenter !== 'function') return [text];
  const result: string[] = [];
  for (const { segment } of new Intl.Segmenter('ja', { granularity: 'word' }).segment(text)) {
    const last = result.length - 1;
    if (last >= 0 && [...segment].length === 1) result[last] += segment;
    else result.push(segment);
  }
  return result;
}
