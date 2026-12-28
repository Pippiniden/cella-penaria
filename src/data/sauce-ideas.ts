// いろいろな肉や魚に使い回せる、定番ソースの候補。docs/spec.md > データ仕様 > 定番ソースの候補
//
// 名前と、土台から入れ替える材料だけを持つ。分量と作り方は Claude に調べてもらって取り込む（依頼文に入れる）。
// DB には入れない。足す・直すのは自由（ID はない。登録済みかどうかは名前で見る）。

export interface SauceFamily {
  name: string;
  /** 土台の作り方。系統の中で共通 */
  base: string;
  sauces: { name: string; origin: string; key: string }[];
}

export const sauceFamilies: SauceFamily[] = [
  {
    name: 'クリーム',
    base: '玉ねぎを炒め、白ワインと生クリームを加える',
    sauces: [
      { name: 'マスタードクリーム', origin: 'フランス', key: '粒マスタード' },
      { name: 'イェーガーソース', origin: 'ドイツ', key: 'きのことベーコン' },
      { name: 'パプリカクリーム', origin: 'ハンガリー', key: 'パプリカパウダーとサワークリーム' },
      { name: 'ディルクリーム', origin: '北欧', key: 'ディルとレモン' },
    ],
  },
  {
    name: 'トマト',
    base: 'にんにくを油で温め、トマト缶を煮詰める',
    sauces: [
      { name: 'ピッツァイオーラ', origin: 'イタリア', key: 'オレガノ' },
      { name: 'プッタネスカ', origin: 'イタリア', key: 'オリーブ、ケッパー、アンチョビ' },
      { name: 'バスク風ソース', origin: 'フランス・スペイン', key: 'パプリカと玉ねぎ' },
      { name: '猟師風ソース', origin: 'イタリア', key: 'きのこと白ワイン' },
    ],
  },
  {
    name: 'バター',
    base: 'バターを溶かして酸味を足す',
    sauces: [
      { name: 'レモンバター', origin: 'フランス', key: 'レモンとパセリ' },
      { name: 'ピカタソース', origin: 'イタリア', key: 'レモンと白ワイン' },
      { name: 'グルノーブル風ソース', origin: 'フランス', key: 'レモンとケッパー' },
      { name: 'ガーリックバター', origin: 'フランス', key: 'にんにくとパセリ' },
    ],
  },
  {
    name: '肉汁と玉ねぎ',
    base: '炒め玉ねぎをコンソメで煮詰める',
    sauces: [
      { name: '玉ねぎグレービー', origin: 'イギリス', key: 'ウスターソース' },
      { name: '赤ワインソース', origin: 'フランス', key: '赤ワイン' },
      { name: 'ペッパーソース', origin: 'フランス', key: '粗びきこしょうと生クリーム' },
      { name: 'シャルキュティエール', origin: 'フランス', key: 'マスタードとピクルス' },
    ],
  },
  {
    name: 'オイルと酸味',
    base: '混ぜてかけるだけ',
    sauces: [
      { name: 'サルモリッリョ', origin: 'イタリア', key: 'レモン、オレガノ、にんにく' },
      { name: 'ソース・ヴィエルジュ', origin: 'フランス', key: '生のトマトとバジル' },
      { name: 'サルサ・ヴェルデ', origin: 'イタリア', key: 'パセリ、アンチョビ、ケッパー' },
      { name: 'ロメスコ', origin: 'スペイン', key: '焼きパプリカとアーモンド' },
    ],
  },
  {
    name: 'ヨーグルト・マヨネーズ',
    base: '混ぜて添えるだけ',
    sauces: [
      { name: 'ザジキ', origin: 'ギリシャ', key: 'きゅうりとにんにく' },
      { name: 'アイオリ', origin: 'スペイン・フランス', key: 'にんにくとレモン' },
      { name: 'タルタルソース', origin: 'フランス', key: 'ゆで卵とピクルス' },
      { name: 'ディルマスタード', origin: '北欧', key: 'ディルとマスタード' },
    ],
  },
];
