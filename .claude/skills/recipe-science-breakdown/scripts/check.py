"""Cella Penaria 用 JSON の点検。

使い方: python3 check.py 答え.json   (「-」なら標準入力。前後に文章やコードブロックの囲みがあってもよい)

出力は3種類。
  取り込めない … アプリが受け付けない。必ず直す
  直す候補     … 書き方か考証が怪しい。読んで判断し、必要ならそのまま残してよい
  参考         … 塩分ととろみの計算。cautions を書くかどうかの判断に使う
「取り込めない」があるときだけ、終了コードが 1 になる。
"""

import json
import re
import sys

# 材料の名前 → (100g あたりの塩分 g, 大さじ1の重さ g)。日本食品標準成分表(八訂)増補2023年から
SEASONINGS = [
    (r"薄口(醤油|しょうゆ)", 16.0, 18),
    (r"減塩(醤油|しょうゆ)", 8.3, 17),
    (r"ポン酢|ぽん酢", 5.8, 17),
    (r"醤油|しょうゆ|老抽|生抽", 14.5, 18),
    (r"味噌|みそ", 12.4, 18),
    (r"豆板醤", 17.8, 17),
    (r"甜麺醤", 7.3, 18),
    (r"コチュジャン", 6.1, 18),
    (r"豆豉", 14.2, 12),
    (r"オイスター", 11.4, 18),
    (r"めんつゆ", 9.9, 17.5),
    (r"(鶏ガラ|鶏がら|中華)(スープ)?(の素|だし)", 47.5, 9),
    (r"顆粒だし|だしの素|顆粒和風だし", 40.6, 9.6),
    (r"コンソメ|ブイヨン", 43.2, 9),
    (r"ウスター", 8.5, 18),
    (r"中濃ソース|とんかつソース", 5.8, 17.5),
    (r"ケチャップ", 3.1, 17),
    (r"マヨネーズ", 1.9, 14),
    (r"カレールウ|カレールー", 10.6, 18),
    (r"^(塩|食塩|粗塩|あら塩)$", 99.5, 18),
]
STARCH = r"片栗粉|かたくり粉|コーンスターチ|くず粉"
LIQUID = r"^(水|湯|お湯|牛乳|豆乳|だし汁|だし|生クリーム|ココナッツミルク)$|スープ$|^酒$|料理酒|紹興酒|ワイン|みりん"
MEAT = r"鶏|豚|牛(?!乳|脂)|ひき肉|挽肉|肉$|レバー|ささみ|手羽"

CONFIDENCE = {"high", "medium", "low", "高", "中", "低"}
MYTHS = [
    (r"閉じ込め|肉汁を逃が", "焼いて肉汁を閉じ込める、は誤り"),
    (r"冷め(る|て(いく)?)(とき|間|過程)に?.{0,6}(味|し[みむ])", "冷めるときに味がしみる、は確認されていない"),
    (r"(赤み|ピンク).{0,6}(なくな|消え)|色が変わ(る|れば|ったら|るまで)", "肉の色は火が通った合図にならない"),
    (r"アルコール(が|は|を).{0,4}(完全に|すべて|全部)", "アルコールは短い加熱では残る"),
    (r"沸点(が|を)上", "料理の塩の量では、沸点はほとんど上がらない"),
]
SLOW_COOLING = r"(鍋のまま|鍋ごと|常温|室温).{0,8}(冷ま|冷め|置|おい)"
UNNATURAL = r"研究では|測定例|見つから|未確認|ためではなく|(?:強め|弱め)の火|要は|(?:です|(?<![冷覚済澄励])ます|ください)(?=[。\"])"


def load(path):
    text = sys.stdin.read() if path == "-" else open(path, encoding="utf-8").read()
    blocks = re.findall(r"```[a-zA-Z]*\s*\n(.*?)```", text, re.S)
    if "{" in text:
        blocks.append(text[text.index("{") : text.rindex("}") + 1])
    error = "JSON が見つからない"
    for b in blocks:
        try:
            return json.loads(b)
        except json.JSONDecodeError as e:
            error = f"JSON として読めない: {e.msg}({e.lineno}行目)"
    sys.exit(f"取り込めない: {error}")


def tablespoons(line):
    """大さじ何杯ぶんか。計量スプーン以外は None"""
    amount, unit = line.get("amount"), line.get("unit")
    if not isinstance(amount, (int, float)):
        return None
    return {"大さじ": amount, "小さじ": amount / 3}.get(unit)


def grams(line, per_tbsp=15.0):
    amount, unit = line.get("amount"), line.get("unit")
    if not isinstance(amount, (int, float)):
        return None
    if unit in ("g", "kg"):
        return amount * (1000 if unit == "kg" else 1)
    if unit in ("ml", "cc", "L", "l"):
        return amount * (1000 if unit in ("L", "l") else 1) * per_tbsp / 15
    if unit == "カップ":
        return amount * 200 * per_tbsp / 15
    spoons = tablespoons(line)
    return None if spoons is None else spoons * per_tbsp


class Checker:
    def __init__(self):
        self.errors, self.hints, self.info = [], [], []

    def science(self, note, where, step_count):
        if not note:
            return
        stages = note.get("stages") or []
        if not stages:
            self.errors.append(f"{where}: stages がない")
        for i, s in enumerate(stages, 1):
            w = f"{where}の工程{i}「{s.get('title', '')}」"
            for key in ("title", "happening"):
                if not s.get(key):
                    self.errors.append(f"{w}: {key} がない")
            steps = s.get("steps") or []
            if not steps:
                self.errors.append(f"{w}: steps(手順の番号)がない")
            elif step_count is not None and max(steps) > step_count:
                self.errors.append(f"{w}: 手順は{step_count}までなのに {max(steps)} を指している")
            confidence = s.get("confidence")
            if confidence not in CONFIDENCE:
                self.errors.append(f"{w}: confidence は high / medium / low のどれか")
            elif confidence not in ("high", "高") and not s.get("confidenceNote"):
                self.hints.append(f"{w}: 確度が中か低なのに confidenceNote がない")
            if s.get("priority") == "flexible" and not s.get("shortcut"):
                self.hints.append(f"{w}: flexible なのに shortcut(代わりの方法)がない")
            if s.get("priority") == "must" and confidence in ("low", "低"):
                self.hints.append(f"{w}: 確度が低いのに「必ず守る」になっている")
            for key, limit in (("happening", 120), ("ifSkipped", 90), ("effect", 90)):
                if len(s.get(key) or "") > limit:
                    self.hints.append(f"{w}: {key} が長い({len(s[key])}字。目安は{limit}字まで)")
        body = json.dumps({k: v for k, v in note.items() if k != "sources"}, ensure_ascii=False)
        for word in sorted(set(re.findall(UNNATURAL, body))):
            self.hints.append(f"{where}: 料理の本らしくない言い方「{word}」")
        for pattern, why in MYTHS:
            m = re.search(pattern, body)
            if m:
                self.hints.append(f"{where}: 「{m.group(0)}」→ {why}(science-notes の5を確かめる)")
        for s in note.get("sources") or []:
            if not re.match(r"https?://", s.get("url") or ""):
                self.hints.append(f"{where}: 出典「{s.get('title')}」の URL がない")

    def owner(self, o, where):
        """レシピ本体か、パーツ1つ"""
        for l in o.get("ingredients") or []:
            if not l.get("name"):
                self.errors.append(f"{where}: 名前のない材料がある")
            for inside in re.findall(r"[(（](.*?)[)）]", l.get("text") or ""):
                if not re.fullmatch(r"約?[\d./〜]+(g|kg|ml|L|個|本|枚|片|丁|缶|袋|合)(分)?", inside):
                    self.hints.append(f"{where}の材料「{l['name']}」: 分量に「{inside}」が混ざっている")
        steps = o.get("steps") or []
        for n, s in enumerate(steps, 1):
            text, minutes = s.get("text") or "", s.get("minutes")
            if not text:
                self.errors.append(f"{where}の手順{n}: 文がない")
            if minutes and not re.search(rf"(?<!\d){minutes:g}(〜\d+)?分", text):
                self.hints.append(f"{where}の手順{n}: 文に「{minutes:g}分」がない")
            if re.search(r"(強め|弱め)の火", text):
                self.hints.append(f"{where}の手順{n}: 火加減は弱火・中火・強火などで書く")
            if re.search(MYTHS[2][0], text) and re.search(MEAT, text):
                self.hints.append(f"{where}の手順{n}: 色だけを、肉に火が通った合図にしている")
            if re.search(SLOW_COOLING, text):
                self.hints.append(f"{where}の手順{n}: 加熱した料理なら、ゆっくり冷ますと菌が増える(小分けして冷蔵)")
        self.science(o.get("science"), f"{where}の科学メモ", len(steps))

    def numbers(self, recipe, options):
        lines = (recipe.get("ingredients") or []) + [l for o in options for l in o.get("ingredients") or []]
        salt, details, unknown = 0.0, [], []
        for l in lines:
            name = l.get("name") or ""
            hit = next(((s, g) for p, s, g in SEASONINGS if re.search(p, name)), None)
            if not hit:
                continue
            weight = grams(l, hit[1])
            if weight is None and l.get("unit") == "個" and re.search(r"コンソメ|ブイヨン", name):
                weight = l["amount"] * 5
            if weight is None:
                unknown.append(name)
                continue
            salt += weight * hit[0] / 100
            details.append(f"{name}{weight * hit[0] / 100:.1f}")
        servings = recipe.get("servings") or 1
        if details:
            tail = f"。数で書いていないので除いたもの:{'、'.join(unknown)}" if unknown else ""
            self.info.append(f"調味料の塩分 合計{salt:.1f}g、1人分{salt / servings:.1f}g({'、'.join(details)}){tail}")
        starch = sum(grams(l, 9) or 0 for l in lines if re.search(STARCH, l.get("name") or ""))
        liquid = sum(grams(l) or 0 for l in lines if re.search(LIQUID, l.get("name") or ""))
        if starch and liquid >= 100:
            self.info.append(
                f"とろみ でんぷん{starch:.0f}g/液体{liquid:.0f}g={starch / liquid * 100:.1f}%"
                "(薄い汁0.5〜1%、あん3〜5%。材料から出る水は入っていない)"
            )

    def recipe(self, r):
        if not r.get("name"):
            self.errors.append("レシピ: name がない")
        if not r.get("steps"):
            self.errors.append("レシピ: steps がない")
        if re.search(r"https?://|比べ|平均|まとめたもの", r.get("memo") or ""):
            self.hints.append("memo に作った過程か URL がある")
        self.owner(r, "レシピ")
        options = []
        for s in r.get("slots") or []:
            names = [o.get("name") for o in s.get("options") or []]
            if not names:
                self.errors.append(f"切り替え「{s.get('name')}」: options がない")
            if s.get("default") and s["default"] not in names:
                self.hints.append(f"切り替え「{s.get('name')}」: default が options の名前と合わない")
            for o in s.get("options") or []:
                if is_reference(o):
                    self.info.append(f"登録済みのパーツとして探す: {o.get('kind') or s.get('name')}「{o.get('name')}」(一覧の名前と同じか確かめる)")
                    continue
                self.owner(o, f"パーツ「{o.get('name')}」")
                if o.get("name") == (s.get("default") or (names[0] if names else None)):
                    options.append(o)
        everything = json.dumps(r, ensure_ascii=False)
        meat = [l["name"] for l in r.get("ingredients") or [] if re.search(MEAT, l.get("name") or "")]
        meat = [n for n in meat if not re.search(r"スープ|ガラ|がら|だし|ハム|ベーコン", n)]
        if meat and not re.search(r"75℃|70℃|63℃|透明な肉汁|肉汁が透明|中まで火|火が通", everything):
            self.hints.append(f"{'、'.join(meat)}: 火が通ったかの見分け方がどこにもない")
        self.numbers(r, options)

    def parts(self, rows):
        """ソースなどだけのデータ"""
        if not rows:
            self.errors.append("parts がない")
        for p in rows:
            where = f"パーツ「{p.get('name')}」"
            if not p.get("name"):
                self.errors.append("名前のないパーツがある")
            if is_reference(p):
                self.errors.append(f"{where}: 材料も手順もない")
            if p.get("servings") != 2:
                self.hints.append(f"{where}: servings を2にそろえる(今は {p.get('servings')})")
            if any(l.get("substitute") for l in p.get("ingredients") or []):
                self.hints.append(f"{where}: substitute は取り込まれない")
            text = "".join(s.get("text") or "" for s in p.get("steps") or [])
            m = re.search(r"(鶏|豚|牛(?!乳)|鮭|たら|さば|えび)[^、。]{0,4}(を|の)", text)
            if m:
                self.hints.append(f"{where}: 手順に「{m.group(0)}」がある。何に合わせても通じるように「主材料」と書く")
            self.owner(p, where)
            self.numbers({"servings": p.get("servings") or 2}, [p])


def is_reference(option):
    """種類と名前だけの選択肢は、アプリに登録済みのパーツを指す"""
    return not option.get("ingredients") and not option.get("steps")


def main():
    d = load(sys.argv[1] if len(sys.argv) > 1 else "-")
    c = Checker()
    if d.get("format") != "cella-penaria":
        c.errors.append('format が "cella-penaria" ではない')
    if d.get("type") == "recipe" and isinstance(d.get("recipe"), dict):
        c.recipe(d["recipe"])
    elif d.get("type") == "parts":
        c.parts(d.get("parts") or [])
    elif d.get("type") == "science":
        if not d.get("name"):
            c.errors.append("name(レシピ名)がない")
        if not d.get("science") and not d.get("parts"):
            c.errors.append("science がない")
        c.science(d.get("science"), "科学メモ", None)
        for p in d.get("parts") or []:
            c.science(p.get("science"), f"パーツ「{p.get('name')}」", None)
    else:
        c.errors.append("type は recipe か parts か science")
    for label, rows in (("取り込めない", c.errors), ("直す候補", c.hints), ("参考", c.info)):
        for row in rows:
            print(f"{label}: {row}")
    if not c.errors and not c.hints:
        print("OK")
    sys.exit(1 if c.errors else 0)


if __name__ == "__main__":
    main()
