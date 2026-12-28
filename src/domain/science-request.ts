import type { IngredientLine, Part, Recipe, Step, TagAxis } from '../data/types';
import { baseSteps } from './science';

// Claude に貼り付ける依頼文を作る。docs/spec.md > Claude 連携 > 依頼文
// スキル（recipe-science-breakdown）がなくても答えられるように、形式と注意点を短く含める。

const SCIENCE_SHAPE = `{
  "conclusion": "いちばん大事な工程と理由（1〜2文）",
  "cautions": ["分量で実際に直したほうがよい点と、直し方。なければ空"],
  "stages": [
    {
      "title": "工程名",
      "steps": [1],
      "happening": "起きていること（仕組みを2〜3文）",
      "effect": "味・香り・食感・見た目への効果",
      "ifSkipped": "失敗の姿（画面では「失敗例：」に続けて出る）",
      "confidence": "high / medium / low",
      "confidenceNote": "medium と low は、何によって変わるか",
      "priority": "must / flexible / null",
      "shortcut": "flexible のときの代わりの方法"
    }
  ],
  "orderNote": "入れ替えられない順番と理由",
  "sources": [{ "title": "何の根拠か：題名（発行元）。開いたものだけ", "url": "https://..." }]
}`;

const RULES = `- 目的が変わるところで工程を区切る（目安は5〜8工程）。steps には手順の番号を入れる。番号は下の一覧のとおりで、パーツは別に1から数える
- 説明は「仕組みがあるか」「この料理の温度・時間・量で起きるか」「省いたら違いが出るか」に分けて確かめる。3つともそろえば high、効果の大きさが条件しだいなら medium、経験則だけ・説が分かれる・比べて差がなかったものは low
- 食中毒に関わること、数値、「〜と言われている」という理由は検索で確かめる。確かめられなければ確度を下げる。理由が見つからない工程に、理由を作らない
- 肉に火が通ったかは色で判断せず、中心の温度（75℃で1分）か、透明な肉汁で書く。煮込みを常温でゆっくり冷ますことを勧めない
- 分量の取り違え（水溶き片栗粉と乾いた片栗粉、大さじとグラム、塩分の重複）が実際にあれば cautions に書く。点検して問題がなければ書かない
- スマホで読むので、happening と ifSkipped はそれだけで意味が通る短い文にする
- 料理の本の文章として書く。調べた経過や研究の紹介（「◯◯を比べた研究では」「測定例は見つからず」）、誰も言っていない誤解の打ち消し（「〜のためではなく」）は書かない`;

/** レシピのうち、今選んでいるパーツまでを含めて依頼文にする */
export function buildScienceRequest(
  recipe: Recipe,
  selectedParts: Part[],
  nameOf: (line: IngredientLine) => string,
): string {
  const parts = selectedParts.filter((p) => p.steps.length > 0);
  const lines = (rows: IngredientLine[]) =>
    rows.length === 0 ? '（なし）' : rows.map((l) => `- ${nameOf(l)} ${l.displayText}`.trimEnd()).join('\n');
  const steps = (rows: Step[]) =>
    rows.map((s, i) => `${i + 1}. ${s.text}${s.minutes === null ? '' : `（${s.minutes}分）`}`).join('\n');

  const example = {
    format: 'cella-penaria',
    version: 1,
    type: 'science',
    name: recipe.name,
    science: '（下の形）',
    parts: parts.map((p) => ({ name: p.name, science: '（下の形）' })),
  };

  return `recipe-science-breakdown のスキルがあれば使って、次のレシピの工程を科学的に分析してください。
答えは Cella Penaria に取り込むので、次の形の JSON を1つのコードブロックで出してください。

${JSON.stringify(example, null, 2)}

（下の形）:
${SCIENCE_SHAPE}

${RULES}

# ${recipe.name}（${recipe.servings}人分）

## 材料
${lines(recipe.ingredients)}

## 手順
${steps(baseSteps(recipe))}
${parts
  .map((p) => `\n# パーツ「${p.name}」（${p.kind}）\n\n## 材料\n${lines(p.ingredients)}\n\n## 手順\n${steps(p.steps)}\n`)
  .join('')}`;
}

/** レシピごと取り込むときの依頼文。形式はスキルに書いてある。タグは編集できるので、今の値を添える */
export function buildRecipeRequest(axes: TagAxis[]): string {
  const tags = axes
    .filter((a) => a.valueSource === 'manual')
    .map((a) => `- ${a.name}：${a.values.map((v) => v.name).join('、')}`)
    .join('\n');
  return `recipe-science-breakdown のスキルを使って、次のレシピを Cella Penaria に取り込む JSON（type: "recipe"、科学メモつき）にしてください。

タグは次の値だけを使ってください（スキルの表と違うときは、こちらを優先）。
${tags}

レシピ：
`;
}
