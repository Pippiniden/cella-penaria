import type { ID, IngredientLine, Part, Recipe, Step, TagAxis } from '../data/types';
import { config } from '../config';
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

/** 依頼文に添える、今のアプリの中身 */
export interface RequestContext {
  axes: TagAxis[];
  /** 登録済みのパーツ */
  parts: Part[];
  nameOf: (ingredientId: ID) => string;
  /** 家にある食材の名前 */
  onHand: string[];
}

const tagTable = (axes: TagAxis[]) =>
  axes.map((a) => `- ${a.name}：${a.values.map((v) => v.name).join('、')}`).join('\n');

/** 登録済みのパーツの一覧。中身は、同じものか見分けられるように材料の名前だけを添える */
function partTable({ parts, nameOf }: RequestContext): string {
  const kinds = [...new Set(parts.map((p) => p.kind))];
  return kinds
    .flatMap((kind) => parts.filter((p) => p.kind === kind).sort((a, b) => a.name.localeCompare(b.name, 'ja')))
    .map((p) => {
      const names = [...new Set(p.ingredients.map((l) => nameOf(l.ingredientId)))].join('、');
      return `- ${p.kind}「${p.name}」${names === '' ? '' : `：${names}`}`;
    })
    .join('\n');
}

/** 使わない見出しを残さないように、中身のある節だけをつなぐ */
const sections = (rows: (string | false)[]) => rows.filter((r) => r !== false).join('\n\n');

/**
 * レシピごと取り込むときの依頼文。形式はスキルに書いてある。
 * タグは編集できるので今の値を、ソースなどは使い回せるように登録済みの一覧を添える。
 */
export function buildRecipeRequest(ctx: RequestContext): string {
  return `${sections([
    `recipe-science-breakdown のスキルを使って、次のレシピを Cella Penaria に取り込む JSON（type: "recipe"、科学メモつき）にしてください。`,
    `タグは次の値だけを使ってください（スキルの表と違うときは、こちらを優先）。
${tagTable(ctx.axes.filter((a) => a.valueSource === 'manual'))}`,
    ctx.parts.length > 0 &&
      `アプリには、使い回せるパーツが登録してあります。切り替え（slots）を作るときは、先にこの中から選んでください。
- この料理に合うものだけを options に入れる。中身は書かず、{ "kind": "${ctx.parts[0]?.kind ?? ''}", "name": "${ctx.parts[0]?.name ?? ''}" } のように種類と名前だけにする（一覧の書き方のまま）
- もとのレシピのソースが登録済みのものとほぼ同じなら、新しく作らずにそれを使う。違うなら新しいパーツとして中身も書き、default にする
- 焼くだけ・ゆでるだけの料理なら、もとのレシピにソースがなくても、合うものを選べるように切り替えを作る。煮込みのように味が決まっている料理には作らない

登録済みのパーツ：
${partTable(ctx)}`,
    ctx.onHand.length > 0 &&
      `家にあるもの（切り替えの選択肢と、代わりの食材を考えるときの参考。もとのレシピの材料は変えない）：
${ctx.onHand.join('、')}`,
    'レシピ：',
  ])}
`;
}

const PARTS_EXAMPLE = `{
  "format": "cella-penaria",
  "version": 1,
  "type": "parts",
  "parts": [
    {
      "kind": "ソース",
      "name": "トマトソース",
      "servings": ${config.defaultServings},
      "tags": { "気分": ["さっぱり"], "ジャンル": ["イタリアン"] },
      "ingredients": [
        { "name": "トマト缶", "text": "1/2缶", "amount": 0.5, "unit": "缶", "optional": false },
        { "name": "塩", "text": "少々", "amount": null, "unit": null, "optional": false }
      ],
      "steps": [
        { "text": "トマト缶を加え、つぶしながら中火で5分煮詰める", "minutes": 5 }
      ],
      "science": null
    }
  ]
}`;

/** ソースなどのパーツだけを調べてもらう依頼文。スキルがなくても答えられるように、形も含める */
export function buildPartsRequest(ctx: RequestContext, wanted: string[]): string {
  return `${sections([
    `最後の「作ってほしいもの」を、いろいろな肉や魚に使い回せるパーツとして調べ、Cella Penaria に取り込む JSON にしてください。
答えは次の形の JSON を1つのコードブロックで、省略せずに出してください（recipe-science-breakdown のスキルがあれば、材料と手順の書き方はそれに合わせる）。`,
    PARTS_EXAMPLE,
    `- 分量と作り方は、検索で複数のレシピを確かめて決める。文章は写さず、自分の言葉で短く書く
- 分量はどれも${config.defaultServings}人分（servings: ${config.defaultServings}）にそろえる。アプリがレシピの人数に換算する
- 手順はソースの分だけを書く。何に合わせても通じるように、肉や魚の名前は出さず「主材料を焼いたフライパンで」のように書く
- 材料は日本のスーパーで買えるもの。手に入りにくいものは、代わりのもので組み立てる。name は食材名だけ、分量は text に書き、数えられるものは amount と unit も入れる
- なくても成り立つ材料は optional を true にする
- science は null でよい（あとからアプリで付けられる）`,
    `タグは次の値だけを使う（当てはまらない軸は書かない）。
${tagTable(ctx.axes.filter((a) => a.valueSource === 'manual' && a.partTaggable))}`,
    ctx.parts.length > 0 &&
      `登録済みのパーツ（同じものは作らない）：
${partTable(ctx)}`,
    ctx.onHand.length > 0 &&
      `家にあるもの（材料に幅があるときは、これで作れるほうを選ぶ。味が変わるほどの置き換えはしない）：
${ctx.onHand.join('、')}`,
    `作ってほしいもの：${wanted.map((w) => `\n- ${w}`).join('')}`,
  ])}
`;
}
