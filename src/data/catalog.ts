import type { Ingredient, TrackingType } from './types';

// 食材カタログ。まだ食材マスタにない食材の候補と初期値。docs/spec.md > データ仕様 > 食材カタログ
//
// - DB には入れない。追加画面や取り込みで使ったものだけが、食材マスタに登録される
// - ID は固定値（CLAUDE.md ルール9）。別々の端末で同じ食材を登録しても二重にならない
// - 漢字の名前には読みも別名に入れる（検索はかなと漢字を区別するため）
// - 期限目安は、買ってから家で使い切る日数のおおよその目安。登録したあとにマスタで直せる

type Row = [id: string, name: string, aliases: string, days: number | null, locationId?: string];

function group(
  categoryId: string,
  defaultLocationId: string,
  tracking: TrackingType,
  rows: Row[],
): Ingredient[] {
  return rows.map(([id, name, aliases, days, loc]) => ({
    id: `ing-${id}`,
    updatedAt: 0,
    deletedAt: null,
    deviceId: '',
    name,
    aliases: aliases === '' ? [] : aliases.split(','),
    categoryId,
    defaultLocationId: loc ?? defaultLocationId,
    tracking,
    shelfLifeDays: days,
    unitConversions: [],
    foodCode: null,
    substitutes: [],
  }));
}

export const catalog: Ingredient[] = [
  ...group('cat-vegetable', 'loc-vegetable', 'expiry', [
    ['onion', '玉ねぎ', 'たまねぎ,玉葱', 30, 'loc-room'],
    ['carrot', 'にんじん', '人参', 14],
    ['potato', 'じゃがいも', 'ジャガ芋,馬鈴薯', 30, 'loc-room'],
    ['cabbage', 'キャベツ', '', 14],
    ['lettuce', 'レタス', '', 5],
    ['spinach', 'ほうれん草', 'ホウレンソウ', 3],
    ['komatsuna', '小松菜', 'こまつな', 3],
    ['tomato', 'トマト', '', 5],
    ['cherry-tomato', 'ミニトマト', 'プチトマト', 7],
    ['cucumber', 'きゅうり', '胡瓜', 5],
    ['eggplant', 'なす', '茄子,ナスビ', 5],
    ['green-pepper', 'ピーマン', '', 7],
    ['paprika', 'パプリカ', '', 7],
    ['daikon', '大根', 'だいこん', 10],
    ['chinese-cabbage', '白菜', 'はくさい', 14],
    ['green-onion', '長ねぎ', 'ねぎ,ネギ,白ねぎ,長葱,ながねぎ', 10],
    ['thin-green-onion', '小ねぎ', '万能ねぎ,青ねぎ,こねぎ', 5],
    ['broccoli', 'ブロッコリー', '', 4],
    ['bean-sprouts', 'もやし', '', 2],
    ['chinese-chives', 'ニラ', '韮', 3],
    ['asparagus', 'アスパラガス', 'アスパラ', 3],
    ['pumpkin', 'かぼちゃ', '南瓜', 5],
    ['sweet-potato', 'さつまいも', '薩摩芋', 30, 'loc-room'],
    ['burdock', 'ごぼう', '牛蒡', 10],
    ['lotus-root', 'れんこん', '蓮根', 5],
    ['okra', 'オクラ', '', 3],
    ['shiitake', 'しいたけ', '椎茸', 5],
    ['shimeji', 'しめじ', '', 5],
    ['enoki', 'えのき', 'えのきたけ', 5],
    ['maitake', 'まいたけ', '舞茸', 5],
    ['eringi', 'エリンギ', '', 5],
    ['mushroom', 'マッシュルーム', '', 5],
    ['ginger', 'しょうが', '生姜', 14],
    ['garlic', 'にんにく', 'ニンニク,大蒜', 30],
    ['shiso', '大葉', 'しそ,青じそ,おおば', 5],
  ]),
  ...group('cat-fruit', 'loc-vegetable', 'expiry', [
    ['lemon', 'レモン', '', 14],
    ['apple', 'りんご', '林檎', 21],
    ['banana', 'バナナ', '', 4, 'loc-room'],
    ['mandarin', 'みかん', '', 10, 'loc-room'],
    ['avocado', 'アボカド', '', 4],
  ]),
  ...group('cat-meat', 'loc-fridge', 'expiry', [
    ['chicken-thigh', '鶏もも肉', '鶏もも,とりもも,とりもも肉,とりももにく', 2],
    ['chicken-breast', '鶏むね肉', '鶏むね,とりむね,鶏胸肉,とりむね肉', 2],
    ['chicken-tender', '鶏ささみ', 'ささみ', 2],
    ['chicken-wing', '手羽元', '手羽先,鶏手羽,てばもと', 2],
    ['chicken-mince', '鶏ひき肉', '鶏挽肉,とりひき肉,とりひきにく', 1],
    ['pork-belly', '豚バラ肉', '豚バラ,豚ばら肉,ぶたばら,ぶたばらにく', 3],
    ['pork-loin', '豚ロース肉', '豚ロース,ぶたろーす', 3],
    ['pork-komagire', '豚こま切れ肉', '豚こま,豚こま肉,豚小間切れ,ぶたこま', 2],
    ['pork-mince', '豚ひき肉', '豚挽肉,ぶたひき肉,ぶたひきにく', 1],
    ['beef-komagire', '牛こま切れ肉', '牛こま,牛切り落とし,ぎゅうこま', 2],
    ['beef-steak', '牛ステーキ肉', 'ステーキ肉', 3],
    ['beef-mince', '牛ひき肉', '牛挽肉,牛挽き肉,ぎゅうひき肉,ぎゅうひきにく', 1],
    ['mixed-mince', '合いびき肉', '合挽き肉,合いびき,ひき肉,あいびき,ひきにく', 1],
    ['bacon', 'ベーコン', '', 14],
    ['ham', 'ハム', '', 10],
    ['sausage', 'ウインナー', 'ソーセージ,ウィンナー', 14],
  ]),
  ...group('cat-seafood', 'loc-fridge', 'expiry', [
    ['salmon', '鮭', 'さけ,サーモン,生鮭', 2],
    ['mackerel', 'さば', '鯖', 1],
    ['cod', 'たら', '鱈', 1],
    ['yellowtail', 'ぶり', '鰤', 2],
    ['shrimp', 'えび', '海老', 1],
    ['squid', 'いか', '烏賊', 1],
    ['clam', 'あさり', '浅利', 1],
    ['shirasu', 'しらす', 'しらす干し,ちりめんじゃこ', 4],
  ]),
  ...group('cat-egg', 'loc-fridge', 'expiry', [['egg', '卵', 'たまご,玉子,鶏卵', 14]]),
  ...group('cat-dairy', 'loc-fridge', 'expiry', [
    ['milk', '牛乳', 'ミルク,ぎゅうにゅう', 5],
    ['yogurt', 'ヨーグルト', '', 10],
    ['fresh-cream', '生クリーム', 'なまくりーむ', 5],
    ['cheese', 'ピザ用チーズ', 'とろけるチーズ,チーズ', 14],
    ['butter', 'バター', '', 60],
  ]),
  ...group('cat-soy', 'loc-fridge', 'expiry', [
    ['tofu-momen', '木綿豆腐', 'もめんどうふ', 4],
    ['tofu-kinu', '絹ごし豆腐', '絹豆腐,豆腐,とうふ,きぬごしどうふ', 4],
    ['fried-tofu', '油揚げ', 'あぶらあげ', 5],
    ['atsuage', '厚揚げ', '生揚げ,あつあげ', 4],
    ['natto', '納豆', 'なっとう', 7],
  ]),
  ...group('cat-processed', 'loc-fridge', 'expiry', [
    ['chikuwa', 'ちくわ', '竹輪', 7],
    ['kamaboko', 'かまぼこ', '蒲鉾', 7],
    ['konnyaku', 'こんにゃく', '蒟蒻', 30],
    ['kimchi', 'キムチ', '', 14],
  ]),
  ...group('cat-processed', 'loc-room', 'quantity', [
    ['tomato-can', 'トマト缶', 'ホールトマト缶,カットトマト缶,とまとかん', null],
    ['tuna-can', 'ツナ缶', 'ツナ,つなかん', null],
    ['mackerel-can', 'さば缶', 'サバ缶,さばかん', null],
    ['corn-can', 'コーン缶', 'コーン,こーんかん', null],
  ]),
  ...group('cat-staple', 'loc-room', 'quantity', [
    ['rice', '米', 'お米,白米,こめ,おこめ', null],
    ['spaghetti', 'スパゲッティ', 'パスタ,スパゲティ', null],
    ['somen', 'そうめん', '素麺', null],
  ]),
  ...group('cat-staple', 'loc-fridge', 'expiry', [
    ['bread', '食パン', 'パン,しょくぱん', 4, 'loc-room'],
    ['udon', 'うどん', 'ゆでうどん', 5],
    ['yakisoba', '焼きそば麺', '中華麺,中華蒸し麺,やきそば', 5],
  ]),
  ...group('cat-dry', 'loc-room', 'quantity', [
    ['wakame', '乾燥わかめ', 'わかめ', null],
    ['hijiki', 'ひじき', '乾燥ひじき', null],
    ['kombu', '昆布', 'こんぶ', null],
    ['katsuobushi', 'かつお節', '鰹節,削り節,かつおぶし', null],
    ['nori', '焼きのり', 'のり,海苔,やきのり', null],
    ['sesame', 'いりごま', 'ごま,白ごま,胡麻', null],
    ['harusame', '春雨', 'はるさめ', null],
    ['kiriboshi', '切り干し大根', 'きりぼしだいこん', null],
  ]),
  ...group('cat-seasoning', 'loc-seasoning', 'quantity', [
    ['salt', '塩', '食塩,しお', null],
    ['sugar', '砂糖', '上白糖,さとう', null],
    ['soy-sauce', '醤油', 'しょうゆ,正油,濃口醤油', null, 'loc-fridge'],
    ['dark-soy', '老抽', 'ラオチョウ,中国たまり醤油', null, 'loc-fridge'],
    ['miso', '味噌', 'みそ', null, 'loc-fridge'],
    ['mirin', 'みりん', '本みりん', null],
    ['sake', '酒', '料理酒,日本酒,りょうりしゅ', null],
    ['shaoxing', '紹興酒', 'しょうこうしゅ,老酒', null],
    ['vinegar', '酢', '米酢,お酢,穀物酢,す', null],
    ['oil', 'サラダ油', '油,植物油,さらだあぶら,あぶら', null],
    ['olive-oil', 'オリーブオイル', 'オリーブ油', null],
    ['sesame-oil', 'ごま油', '胡麻油,ごまあぶら', null],
    ['sichuan-oil', '花椒油', 'ホアジャオユ,ホアジャオ油', null],
    ['pepper', 'こしょう', '胡椒,黒こしょう,粗びき黒こしょう', null],
    ['mayonnaise', 'マヨネーズ', '', null, 'loc-fridge'],
    ['ketchup', 'ケチャップ', 'トマトケチャップ', null, 'loc-fridge'],
    ['worcester', 'ウスターソース', 'ソース', null, 'loc-fridge'],
    ['chuno-sauce', '中濃ソース', 'とんかつソース,ちゅうのうそーす', null, 'loc-fridge'],
    ['oyster-sauce', 'オイスターソース', '', null, 'loc-fridge'],
    ['ponzu', 'ポン酢', 'ぽん酢醤油,ぽんず', null, 'loc-fridge'],
    ['mentsuyu', 'めんつゆ', '', null, 'loc-fridge'],
    ['dashi', '顆粒だし', '和風だしの素,だしの素,かりゅうだし', null],
    ['chicken-stock', '鶏ガラスープの素', '鶏がらスープの素,とりがらすーぷのもと', null],
    ['consomme', 'コンソメ', '固形コンソメ,顆粒コンソメ', null],
    ['curry-roux', 'カレールウ', 'カレールー', null],
    ['doubanjiang', '豆板醤', 'トウバンジャン', null, 'loc-fridge'],
    ['tianmianjiang', '甜麺醤', 'テンメンジャン', null, 'loc-fridge'],
    ['douchi', '豆豉', 'トウチ', null],
    ['gochujang', 'コチュジャン', '', null, 'loc-fridge'],
    ['chili-oil', 'ラー油', '辣油', null],
    ['sichuan-pepper', '花椒', 'ホアジャオ,花椒粉', null],
    ['red-pepper', '唐辛子', '赤唐辛子,鷹の爪,とうがらし', null],
    ['chili-powder', '一味唐辛子', '一味,いちみ', null],
    ['ground-chili', '唐辛子粉', '粉唐辛子,とうがらしこ', null],
    ['starch', '片栗粉', 'かたくりこ', null],
    ['flour', '薄力粉', '小麦粉,はくりきこ,こむぎこ', null],
    ['panko', 'パン粉', 'ぱんこ', null],
    ['honey', 'はちみつ', '蜂蜜', null],
    ['mustard', 'マスタード', '粒マスタード', null, 'loc-fridge'],
    ['wasabi', 'わさび', '', null, 'loc-fridge'],
    ['garlic-tube', 'おろしにんにく', 'にんにくチューブ', null, 'loc-fridge'],
    ['ginger-tube', 'おろししょうが', 'しょうがチューブ', null, 'loc-fridge'],
  ]),
  // 在庫として管理しないが、レシピの材料に出てくるもの。残量管理なら、在庫になくても「ある」とみなされる
  // だし汁とスープは、「素」と別の食材にする（「だし 200ml」が「顆粒だし 200ml」にならないように）
  ...group('cat-other', 'loc-room', 'quantity', [
    ['water', '水', 'お湯,湯,熱湯,みず', null],
    ['dashi-soup', 'だし汁', 'だし,出汁,和風だし,だしじる', null],
    ['chicken-soup', '鶏がらスープ', 'とりがらすーぷ,中華スープ', null],
    ['cooked-rice', 'ごはん', '白飯,温かいごはん,白ごはん', null],
  ]),
];

/** 履歴がまだないときに、追加画面へ出しておく食材 */
export const starterIds = [
  'egg', 'milk', 'chicken-thigh', 'pork-komagire', 'onion', 'carrot',
  'cabbage', 'green-onion', 'tofu-kinu', 'natto', 'soy-sauce', 'miso',
].map((id) => `ing-${id}`);

/** どの台所にもあるとみなす食材。在庫に登録がなくても、わざわざ確かめてもらわない */
export const stapleIds: ReadonlySet<string> = new Set(['water', 'salt', 'sugar', 'pepper', 'oil'].map((id) => `ing-${id}`));

/** カテゴリから決める、新しい食材の管理タイプと保管場所の初期値 */
export function defaultsForCategory(categoryId: string): {
  categoryId: string;
  defaultLocationId: string;
  tracking: TrackingType;
} {
  const quantity = ['cat-seasoning', 'cat-dry', 'cat-other'].includes(categoryId);
  const location: Record<string, string> = {
    'cat-vegetable': 'loc-vegetable',
    'cat-fruit': 'loc-vegetable',
    'cat-seasoning': 'loc-seasoning',
    'cat-dry': 'loc-room',
    'cat-staple': 'loc-room',
    'cat-other': 'loc-room',
  };
  return {
    categoryId,
    defaultLocationId: location[categoryId] ?? 'loc-fridge',
    tracking: quantity ? 'quantity' : 'expiry',
  };
}
