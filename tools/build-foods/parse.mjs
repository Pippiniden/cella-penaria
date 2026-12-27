// 成分表の行（列名 → 文字列）を、アプリで使う食品の一覧に変える。docs/spec.md > 成分表データ変換仕様
// 列の位置は版によって動くので、「成分識別子」の行（ENERC_KCAL など）から探す。

/** 成分識別子 → foods.json の項目 */
export const COLUMNS = {
  ENERC_KCAL: 'kcal',
  'PROT-': 'protein',
  'FAT-': 'fat',
  'CHOCDF-': 'carb',
  'FIB-': 'fiber',
  NACL_EQ: 'salt',
};

/** 「(5.1)」は推定値、「Tr」は微量、「-」は未測定、「†」は測定法の印。表計算の誤差（64.900000000000006）も丸める */
export function toNumber(raw) {
  const v = String(raw ?? '')
    .normalize('NFKC')
    .replace(/[()†*\s]/g, '');
  if (v === '' || v === '-') return null;
  if (v === 'Tr') return 0;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`数値として読めない値: ${raw}`);
  return Number(n.toPrecision(8));
}

/** 備考の「100 mL： 118.1 g」。液体や粉の、大さじ・小さじの換算に使う */
export function toDensity(note) {
  const m = /100\s*mL\s*[:：]\s*([\d.]+)\s*g/.exec(String(note ?? ''));
  return m ? Number(m[1]) : null;
}

/** 備考の「別名： 長ねぎ」。成分表の名前は独特なので、検索に使う */
export function toAliases(note) {
  const m = /別名\s*[:：]([^\n]*)/.exec(String(note ?? ''));
  return m
    ? m[1]
        .split(/[、，,]/)
        .map((s) => s.trim())
        .filter(Boolean)
    : [];
}

/** rows: 1行を { A: '01', B: '01001', … } の形にしたもの（先頭のシート「表全体」） */
export function parseFoods(rows) {
  const idRow = rows.find((r) => Object.values(r).some((v) => String(v).trim() === 'ENERC_KCAL'));
  if (!idRow) throw new Error('成分識別子の行が見つかりません');
  const columns = {};
  for (const [col, id] of Object.entries(idRow)) {
    const key = COLUMNS[String(id).trim()];
    if (key) columns[key] = col;
  }
  const missing = Object.values(COLUMNS).filter((k) => !columns[k]);
  if (missing.length > 0) throw new Error(`列が見つかりません: ${missing.join('、')}`);

  const find = (label) => {
    for (const r of rows.slice(0, 12)) {
      for (const [col, v] of Object.entries(r)) if (String(v).replace(/\s/g, '') === label) return col;
    }
    throw new Error(`「${label}」の列が見つかりません`);
  };
  const [codeCol, nameCol, noteCol] = [find('食品番号'), find('食品名'), find('備考')];
  const updated = rows
    .slice(0, 3)
    .flatMap((r) => Object.values(r))
    .map((v) => /更新日[:：]\s*(\d+)年(\d+)月(\d+)日/.exec(String(v)))
    .find(Boolean);

  const foods = rows
    .filter((r) => /^\d{5}$/.test(String(r[codeCol] ?? '').trim()))
    .map((r) => ({
      code: r[codeCol].trim(),
      name: r[nameCol].replace(/\s+/g, ' ').trim(),
      aliases: toAliases(r[noteCol]),
      ...Object.fromEntries(Object.entries(columns).map(([key, col]) => [key, toNumber(r[col])])),
      gramsPer100ml: toDensity(r[noteCol]),
    }));
  return {
    updated: updated ? `${updated[1]}-${updated[2].padStart(2, '0')}-${updated[3].padStart(2, '0')}` : null,
    foods,
  };
}
