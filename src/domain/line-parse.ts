import { amountText } from './scaling';

// 「鶏もも肉 300g」「醤油 大さじ1と1/2」「塩 少々」のような1行を、食材名と分量に分ける。
// docs/spec.md > ロジック仕様 > 材料の行の読み取り

export interface ParsedText {
  name: string;
  displayText: string;
  amount: number | null;
  unit: string | null;
}

const NUMBER = String.raw`(?:\d+(?:\.\d+)?と\d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?)`;
const VAGUE = '少々|適量|適宜|ひとつまみ|ひとつかみ|お好みで|少量|たっぷり';
const QUANTITY = new RegExp(String.raw`(?:大さじ|小さじ|カップ|約|各)?\s*${NUMBER}|${VAGUE}`);
const AMOUNT = new RegExp(String.raw`^(?:約|各)?(大さじ|小さじ|カップ)?\s*(${NUMBER})\s*([^\d\s(~〜\-]*)`);

export function parseNumber(text: string): number | null {
  const mixed = /^(\d+(?:\.\d+)?)と(\d+)\/(\d+)$/.exec(text);
  if (mixed) return Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3]);
  const frac = /^(\d+)\/(\d+)$/.exec(text);
  if (frac) return Number(frac[1]) / Number(frac[2]);
  const n = Number(text);
  return text !== '' && Number.isFinite(n) ? n : null;
}

/** 分量の文字から、計算用の数量と単位を取り出す。「少々」や「2〜3個」は数量なし */
export function parseAmount(text: string): { amount: number | null; unit: string | null } {
  const t = text.normalize('NFKC').trim();
  const none = { amount: null, unit: null };
  if (/\d\s*[~〜-]\s*\d/.test(t)) return none;
  const m = AMOUNT.exec(t);
  if (!m) return none;
  const amount = parseNumber(m[2] ?? '');
  if (amount === null || !Number.isFinite(amount) || amount <= 0) return none;
  // 「2枚(300g)」のように重さが添えてあれば、栄養計算に使える重さの方を採る
  const grams = /\((?:約)?(\d+(?:\.\d+)?)\s*(g|ml)\)/i.exec(t);
  if (grams) return { amount: Number(grams[1]), unit: (grams[2] ?? 'g').toLowerCase() };
  return { amount, unit: m[1] ?? (m[3] || null) };
}

/** 1行を読む。空行や記号だけの行は null */
export function parseLine(raw: string): ParsedText | null {
  const text = raw
    .normalize('NFKC')
    .replace(/[….]{2,}|\t|:/g, ' ')
    // 行頭の記号と、合わせ調味料の「A 」のような印
    .replace(/^[\s・●○◯■□☆★◎*-]+/, '')
    .replace(/^[A-Da-d]\s+/, '')
    .trim();
  if (text === '') return null;
  const found = QUANTITY.exec(text)?.index ?? text.length;
  // 「7分づき米 2合」のように数字で始まる名前は、最初の空白で分ける
  const space = text.search(/\s/);
  const split = found > 0 ? found : space > 0 ? space : text.length;
  const name = text.slice(0, split).trim();
  const displayText = text.slice(split).trim();
  return { name, displayText, ...parseAmount(displayText) };
}

/** 貼り付けた複数行を、1行ずつ読む */
export const parseLines = (text: string): ParsedText[] => text.split('\n').flatMap((l) => parseLine(l) ?? []);

/** 手順の貼り付け。行頭の番号や記号を外し、空行で区切る */
export function splitSteps(text: string): string[] {
  return text
    .split('\n')
    .map((l) => l.replace(/^\s*(?:手順\s*)?(?:[0-9０-９]{1,2}\s*[.．、):）]|[①-⑳]|[・●■])\s*/u, '').trim())
    .filter((l) => l !== '');
}

/** 数量と単位から作る表示（表示テキストが空のとき） */
export const autoText = (amount: number | null, unit: string | null): string =>
  amount === null ? '' : amountText(amount, unit);
