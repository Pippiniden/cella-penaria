import type { Confidence } from '../data/types';

// Claude との受け渡し形式（JSON）を読む。docs/spec.md > Claude 連携 > 受け渡し形式
// 形式を変えたら .claude/skills/recipe-science-breakdown の references/app-json.md・scripts/check.py と science-request.ts も直す
// （tests/domain/skill.test.ts が、スキルの例を実際にここで読んで確かめている）。

export const EXCHANGE_FORMAT = 'cella-penaria';
export const EXCHANGE_VERSION = 1;

export interface ParsedStage {
  title: string;
  /** 1 始まりの手順番号 */
  steps: number[];
  happening: string;
  effect: string;
  ifSkipped: string;
  confidence: Confidence;
  confidenceNote: string;
  priority: 'must' | 'flexible' | null;
  shortcut: string;
}

export interface ParsedScience {
  conclusion: string;
  cautions: string[];
  stages: ParsedStage[];
  orderNote: string;
  sources: { title: string; url: string }[];
}

export interface ParsedLine {
  name: string;
  text: string;
  amount: number | null;
  unit: string | null;
  optional: boolean;
  /** ないときに代わりに使える食材の名前。この料理だけの代用になる */
  substitute: string | null;
}

export interface ParsedStep {
  text: string;
  minutes: number | null;
}

/** 軸の名前 → 値の名前 */
export type ParsedTags = Record<string, string[]>;

export interface ParsedOption {
  kind: string;
  name: string;
  /** 材料が何人分か。書いてなければ null */
  servings: number | null;
  tags: ParsedTags;
  ingredients: ParsedLine[];
  steps: ParsedStep[];
  science: ParsedScience | null;
}

/** 種類と名前だけの選択肢は、登録済みのパーツを指す */
export const isReference = (o: ParsedOption): boolean => o.ingredients.length === 0 && o.steps.length === 0;

export interface ParsedSlot {
  name: string;
  /** この番号の手順のあとに差し込む（0＝最初） */
  after: number;
  allowNone: boolean;
  default: string | null;
  options: ParsedOption[];
}

export interface ParsedRecipe {
  name: string;
  servings: number;
  minutes: number | null;
  memo: string;
  tags: ParsedTags;
  ingredients: ParsedLine[];
  steps: ParsedStep[];
  slots: ParsedSlot[];
  science: ParsedScience | null;
}

export type Exchange =
  | { type: 'recipe'; recipe: ParsedRecipe }
  | { type: 'parts'; parts: ParsedOption[] }
  | {
      type: 'science';
      name: string;
      science: ParsedScience | null;
      parts: { name: string; science: ParsedScience }[];
    };

export type ExchangeResult = { ok: true; data: Exchange } | { ok: false; errors: string[] };

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

/** 貼り付けた文章から JSON を取り出す。前後の説明文やコードブロックの囲みがあってもよい */
export function extractJson(text: string): unknown {
  const candidates: string[] = [];
  for (const m of text.matchAll(/```[a-zA-Z]*\s*\n([\s\S]*?)```/g)) if (m[1]) candidates.push(m[1]);
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start >= 0 && end > start) candidates.push(text.slice(start, end + 1));

  let fallback: unknown;
  for (const c of candidates) {
    try {
      const value: unknown = JSON.parse(c);
      if (isObj(value) && value.format === EXCHANGE_FORMAT) return value;
      fallback ??= value;
    } catch {
      // 次の候補を試す
    }
  }
  return fallback;
}

/** 値を読みながら、間違いを日本語で集める */
class Reader {
  errors: string[] = [];

  str(o: Obj, key: string, where: string, required = false): string {
    const v = o[key];
    if (typeof v === 'string' && v.trim() !== '') return v.trim();
    if (typeof v === 'number') return String(v);
    if (required) this.errors.push(`${where}の ${key} がありません`);
    return '';
  }

  num(o: Obj, key: string): number | null {
    const v = o[key];
    const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : v;
    return typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : null;
  }

  list(o: Obj, key: string, where: string): Obj[] {
    const v = o[key];
    if (v === undefined || v === null) return [];
    if (!Array.isArray(v)) {
      this.errors.push(`${where}の ${key} が一覧（[ ]）になっていません`);
      return [];
    }
    return v.filter((x, i): x is Obj => {
      if (isObj(x)) return true;
      this.errors.push(`${where}の ${key} の${i + 1}番目の形が違います`);
      return false;
    });
  }

  strings(o: Obj, key: string): string[] {
    const v = o[key];
    if (typeof v === 'string') return v.trim() === '' ? [] : [v.trim()];
    if (!Array.isArray(v)) return [];
    return v.filter((x): x is string => typeof x === 'string' && x.trim() !== '').map((x) => x.trim());
  }

  tags(o: Obj): ParsedTags {
    const v = o.tags;
    if (!isObj(v)) return {};
    return Object.fromEntries(Object.keys(v).map((k) => [k, this.strings(v, k)]));
  }

  lines(o: Obj, where: string): ParsedLine[] {
    return this.list(o, 'ingredients', where).map((l, i) => {
      const amount = this.num(l, 'amount');
      const unit = this.str(l, 'unit', '') || null;
      return {
        name: this.str(l, 'name', `${where}の材料${i + 1}`, true),
        text: this.str(l, 'text', ''),
        amount,
        unit,
        optional: l.optional === true,
        substitute: this.str(l, 'substitute', '') || null,
      };
    });
  }

  steps(o: Obj, where: string): ParsedStep[] {
    return this.list(o, 'steps', where).map((s, i) => ({
      text: this.str(s, 'text', `${where}の手順${i + 1}`, true),
      minutes: this.num(s, 'minutes'),
    }));
  }

  /** stepCount が null のときは番号の範囲を確かめない（適用するときに確かめる） */
  science(v: unknown, where: string, stepCount: number | null): ParsedScience | null {
    if (v === undefined || v === null) return null;
    if (!isObj(v)) {
      this.errors.push(`${where}の science の形が違います`);
      return null;
    }
    const w = `${where}の科学メモ`;
    const stages = this.list(v, 'stages', w).map((s, i): ParsedStage => {
      const sw = `${w}の工程${i + 1}`;
      const steps = (Array.isArray(s.steps) ? s.steps : [s.steps])
        .map(Number)
        .filter((n) => Number.isInteger(n) && n >= 1);
      if (steps.length === 0) this.errors.push(`${sw}の steps（手順の番号）がありません`);
      if (stepCount !== null && steps.some((n) => n > stepCount)) {
        this.errors.push(`${sw}が、存在しない手順（${Math.max(...steps)}）を指しています`);
      }
      return {
        title: this.str(s, 'title', sw, true),
        steps: [...new Set(steps)].sort((a, b) => a - b),
        happening: this.str(s, 'happening', sw, true),
        effect: this.str(s, 'effect', sw),
        ifSkipped: this.str(s, 'ifSkipped', sw),
        confidence: this.confidence(s.confidence, sw),
        confidenceNote: this.str(s, 'confidenceNote', sw),
        priority: s.priority === 'must' || s.priority === 'flexible' ? s.priority : null,
        shortcut: this.str(s, 'shortcut', sw),
      };
    });
    if (stages.length === 0) this.errors.push(`${w}に工程（stages）がありません`);
    return {
      conclusion: this.str(v, 'conclusion', w),
      cautions: this.strings(v, 'cautions'),
      stages,
      orderNote: this.str(v, 'orderNote', w),
      sources: this.list(v, 'sources', w).flatMap((s) => {
        const url = this.str(s, 'url', w);
        const title = this.str(s, 'title', w) || url;
        // リンクとして開くので http(s) 以外は受け付けない
        const safe = /^https?:\/\//i.test(url) ? url : '';
        return title === '' ? [] : [{ title, url: safe }];
      }),
    };
  }

  confidence(v: unknown, where: string): Confidence {
    if (v === 'high' || v === '高') return 'high';
    if (v === 'medium' || v === '中') return 'medium';
    if (v === 'low' || v === '低') return 'low';
    this.errors.push(`${where}の confidence は high / medium / low のどれかにしてください`);
    return 'low';
  }

  recipe(o: Obj): ParsedRecipe {
    const steps = this.steps(o, 'レシピ');
    if (steps.length === 0) this.errors.push('レシピに手順（steps）がありません');
    return {
      name: this.str(o, 'name', 'レシピ', true),
      servings: this.num(o, 'servings') || 1,
      minutes: this.num(o, 'minutes'),
      memo: this.str(o, 'memo', ''),
      tags: this.tags(o),
      ingredients: this.lines(o, 'レシピ'),
      steps,
      slots: this.list(o, 'slots', 'レシピ').map((s, i) => this.slot(s, i, steps.length)),
      science: this.science(o.science, 'レシピ', steps.length),
    };
  }

  part(p: Obj, where: string, defaultKind: string): ParsedOption {
    const steps = this.steps(p, where);
    return {
      kind: this.str(p, 'kind', where) || defaultKind,
      name: this.str(p, 'name', where, true),
      servings: this.num(p, 'servings') || null,
      tags: this.tags(p),
      ingredients: this.lines(p, where),
      steps,
      science: this.science(p.science, where, steps.length),
    };
  }

  slot(s: Obj, i: number, stepCount: number): ParsedSlot {
    const where = `切り替え${i + 1}`;
    const options = this.list(s, 'options', where).map((p, j) =>
      this.part(p, `${where}の選択肢${j + 1}`, this.str(s, 'name', where)),
    );
    if (options.length === 0) this.errors.push(`${where}に選択肢（options）がありません`);
    const after = this.num(s, 'after');
    return {
      name: this.str(s, 'name', where, true),
      after: after === null ? stepCount : Math.min(Math.floor(after), stepCount),
      allowNone: s.allowNone === true,
      default: this.str(s, 'default', where) || null,
      options,
    };
  }
}

export function parseExchange(text: string): ExchangeResult {
  const root = extractJson(text);
  if (!isObj(root)) {
    return { ok: false, errors: ['JSON が見つかりません。Claude の答えのコードブロックを、最後の } まで貼り付けてください'] };
  }
  if (root.format !== EXCHANGE_FORMAT) {
    return { ok: false, errors: ['このアプリ用の形式ではありません（format が cella-penaria ではない）'] };
  }
  if (typeof root.version === 'number' && root.version > EXCHANGE_VERSION) {
    return { ok: false, errors: ['新しい形式のデータです。アプリを更新してから取り込んでください'] };
  }

  const r = new Reader();
  let data: Exchange | null = null;
  if (root.type === 'recipe') {
    if (isObj(root.recipe)) data = { type: 'recipe', recipe: r.recipe(root.recipe) };
    else r.errors.push('recipe がありません');
  } else if (root.type === 'parts') {
    const parts = r.list(root, 'parts', 'データ').map((p, i) => r.part(p, `パーツ${i + 1}`, 'ソース'));
    for (const p of parts) if (p.name && isReference(p)) r.errors.push(`「${p.name}」に材料も手順もありません`);
    if (parts.length === 0 && r.errors.length === 0) r.errors.push('パーツ（parts）がありません');
    data = { type: 'parts', parts };
  } else if (root.type === 'science') {
    const science = r.science(root.science, 'レシピ', null);
    const parts = r.list(root, 'parts', 'データ').flatMap((p, i) => {
      const s = r.science(p.science, `パーツ${i + 1}`, null);
      return s ? [{ name: r.str(p, 'name', `パーツ${i + 1}`, true), science: s }] : [];
    });
    if (!science && parts.length === 0 && r.errors.length === 0) r.errors.push('科学メモ（science）がありません');
    data = { type: 'science', name: r.str(root, 'name', 'データ'), science, parts };
  } else {
    r.errors.push('type は recipe・parts・science のどれかにしてください');
  }
  return data && r.errors.length === 0 ? { ok: true, data } : { ok: false, errors: r.errors };
}
