# -*- coding: utf-8 -*-
"""Build data/opposites.js from pairs that both exist in TOCFL 8000 or CCCC."""
from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

# Traditional forms. Both sides must be entries in the TOCFL 8000 or CCCC lists.
PAIRS = [
    ("Size and amount", [
        ("大", "小"), ("多", "少"), ("長", "短"), ("高", "低"), ("高", "矮"), ("厚", "薄"),
        ("深", "淺"), ("寬", "狹窄"), ("粗", "細"), ("重", "輕"), ("胖", "瘦"),
        ("滿", "空"), ("全部", "部分"), ("整體", "部分"),
    ]),
    ("Speed and time", [
        ("快", "慢"), ("早", "晚"), ("新", "舊"), ("先", "後"),         ("開始", "結束"), ("開始", "停止"), ("開始", "完畢"), ("開始", "完成"),
        ("繼續", "停止"), ("以前", "以後"), ("過去", "未來"),
        ("白天", "晚上"), ("上午", "下午"), ("早晨", "晚上"), ("早晨", "傍晚"),
        ("早上", "晚上"), ("白天", "黑夜"),
        ("過去", "將來"), ("永遠", "從不"), ("常常", "從不"), ("早", "遲"),
        ("夏天", "冬天"), ("春天", "秋天"), ("古代", "現代"), ("常常", "偶爾"),
        ("永遠", "暫時"), ("首先", "最後"), ("最初", "最後"), ("起", "止"),
    ]),
    ("Place and direction", [
        ("上", "下"), ("左", "右"), ("前", "後"), ("裡", "外"), ("內", "外"),
        ("東", "西"), ("南", "北"), ("遠", "近"), ("上面", "下面"), ("前面", "後面"),
        ("裡面", "外面"), ("左邊", "右邊"), ("東方", "西方"), ("南方", "北方"),
        ("國內", "國外"), ("城市", "鄉村"), ("都市", "鄉村"), ("這裡", "那裡"), ("城市", "鄉下"),
        ("進口", "國產"), ("天", "地"), ("日", "夜"),
    ]),
    ("People", [
        ("男", "女"), ("男人", "女人"), ("男生", "女生"), ("大人", "孩子"), ("大人", "小孩"),
        ("丈夫", "妻子"), ("兒子", "女兒"), ("哥哥", "弟弟"), ("姐姐", "妹妹"),
        ("老師", "學生"), ("教師", "學生"), ("父母", "子女"), ("父母", "孩子"),
        ("老", "年輕"), ("朋友", "敵人"), ("主人", "客人"),
    ]),
    ("Feelings", [
        ("愛", "恨"), ("笑", "哭"), ("高興", "難過"), ("快樂", "悲傷"),
        ("喜歡", "討厭"), ("喜歡", "厭惡"), ("樂觀", "悲觀"), ("勇敢", "膽小"), ("輕鬆", "緊張"),
        ("幸福", "痛苦"), ("愉快", "痛苦"), ("舒服", "難受"), ("餓", "飽"),
        ("滿意", "不滿"), ("謙虛", "驕傲"), ("信心", "懷疑"), ("相信", "懷疑"),
        ("高興", "生氣"), ("開心", "傷心"), ("開心", "難過"), ("快樂", "痛苦"),
    ]),
    ("Quality", [
        ("好", "壞"), ("對", "錯"), ("真", "假"), ("美", "醜"), ("漂亮", "醜"), ("美麗", "醜"),
        ("強", "弱"), ("硬", "軟"), ("甜", "苦"), ("酸", "甜"), ("香", "臭"),
        ("冷", "熱"), ("乾淨", "髒"), ("安靜", "吵"), ("清楚", "模糊"),
        ("正確", "錯誤"), ("安全", "危險"), ("容易", "困難"), ("簡單", "複雜"),
        ("相同", "不同"), ("富", "窮"), ("聰明", "笨"), ("有用", "沒用"),
        ("有趣", "無聊"), ("溫暖", "寒冷"),
        ("黑", "白"), ("亮", "暗"), ("直", "彎"), ("貴", "便宜"),
        ("勝", "敗"), ("富", "貧"), ("富有", "貧窮"), ("普通", "特殊"), ("正常", "異常"),
        ("動", "靜"), ("忙", "閒"), ("晴", "雨"), ("冷", "暖"),
        ("暖", "涼"), ("整齊", "亂"), ("光明", "黑暗"), ("圓", "方"), ("容易", "難"),
        ("簡單", "困難"), ("鬆", "緊"), ("窄", "寬"), ("乾", "濕"), ("濃", "淡"), ("淨", "髒"),
        ("乾淨", "骯髒"), ("安靜", "吵鬧"), ("聰明", "愚蠢"),
    ]),
    ("Actions", [
        ("開", "關"), ("打開", "關上"), ("開啟", "關閉"), ("開機", "關機"),
        ("進", "出"), ("進", "退"), ("出", "入"), ("後退", "前進"),
        ("攻", "守"), ("攻", "防"), ("伸", "縮"), ("升", "落"), ("得", "失"),
        ("來", "去"), ("去", "回"), ("走", "留"), ("買", "賣"), ("問", "答"),
        ("借", "還"), ("推", "拉"), ("坐", "站"), ("睡", "醒"), ("升", "降"), ("浮", "沉"),
        ("加", "減"), ("增", "減"), ("贏", "輸"), ("賺", "賠"), ("送", "收"),
        ("同意", "反對"), ("贊成", "反對"), ("支持", "反對"), ("增加", "減少"),
        ("上升", "下降"), ("提高", "降低"), ("擴大", "縮小"), ("增長", "下降"),
        ("進口", "出口"), ("輸入", "輸出"), ("上來", "下去"), ("上去", "下來"), ("進來", "出去"),
        ("進入", "離開"), ("出發", "到達"), ("離開", "到達"), ("記得", "忘記"),
        ("成功", "失敗"), ("勝利", "失敗"), ("活", "死"), ("救", "殺"),
        ("聚", "散"), ("合", "分"), ("水", "火"), ("賞", "罰"), ("出現", "消失"),
        ("存在", "消失"), ("得到", "失去"), ("獲得", "失去"), ("接受", "拒絕"),
        ("歡迎", "拒絕"), ("允許", "禁止"), ("肯定", "否定"), ("承認", "否認"),
        ("包括", "排除"), ("參加", "退出"), ("加入", "退出"),
    ]),
    ("Yes and no", [
        ("是", "非"), ("有", "沒有"), ("有", "無"), ("有", "沒"), ("必須", "不必"),
        ("一定", "未必"), ("一樣", "不同"),
    ]),
    ("Daily life", [
        ("上班", "下班"), ("上課", "下課"),
        ("工作", "休息"), ("開學", "放假"), ("結婚", "單身"), ("健康", "疾病"),
        ("收入", "支出"), ("存款", "取款"), ("公開", "秘密"), ("優點", "缺點"),
        ("好處", "壞處"), ("長處", "短處"), ("利益", "損失"), ("直接", "間接"),
        ("單", "雙"), ("積極", "消極"), ("公共", "私人"), ("重要", "次要"), ("方便", "麻煩"),
        ("明白", "糊塗"), ("頭", "尾"),
        ("戰爭", "和平"), ("結婚", "離婚"), ("健康", "生病"), ("節約", "浪費"),
        ("豐富", "缺乏"), ("建設", "破壞"), ("保護", "傷害"), ("表揚", "批評"),
        ("獎勵", "處罰"),
    ]),
    ("Ideas", [
        ("原因", "結果"), ("原因", "後果"), ("問題", "答案"), ("問題", "解答"),
        ("疑問", "回答"), ("表面", "內部"), ("形式", "內容"), ("理論", "實踐"),
        ("理論", "實際"), ("理想", "現實"), ("主動", "被動"),
        ("主觀", "客觀"), ("具體", "抽象"), ("熟悉", "陌生"),
    ]),
]


HAN = re.compile(r"^[\u4e00-\u9fff]+$")
PAREN = re.compile(r"[（(]([^)）]*)[)）]")
SPLIT = re.compile(r"[/／]")


def load_list(name):
    text = (ROOT / "data" / name).read_text(encoding="utf-8")
    raw = text.split("=", 1)[1].strip()
    if raw.endswith(";"):
        raw = raw[:-1]
    return json.loads(raw)["words"]


def form_list(value):
    seen = []

    def add(text):
        text = str(text or "").strip()
        if text and HAN.fullmatch(text) and text not in seen:
            seen.append(text)

    for part in SPLIT.split(str(value or "")):
        part = part.strip()
        if not part:
            continue
        add(PAREN.sub("", part))

        def expand(match):
            inner = match.group(1)
            return inner if HAN.fullmatch(inner or "") else ""

        add(PAREN.sub(expand, part))
    return seen


def load_words():
    index = {}
    for word in load_list("tocfl-8000.js") + load_list("tocfl-cccc.js"):
        keys = form_list(word.get("traditional")) + form_list(word.get("simplified"))
        for key in dict.fromkeys(keys):
            bucket = index.setdefault(key, [])
            if word not in bucket:
                bucket.append(word)
    return index


def first_clause(value, limit):
    text = str(value or "").strip()
    for mark in (";", "；", ",", "，"):
        if mark in text:
            text = text.split(mark, 1)[0].strip()
            break
    if len(text) > limit:
        text = text[: limit - 1].rstrip() + "…"
    return text


def reading_list(word):
    raw = str(word.get("pinyin") or "").replace("；", "/")
    out = []
    for part in SPLIT.split(raw):
        bare = PAREN.sub("", part).strip()
        if bare:
            out.append(bare)
    return out


def pick(entries, hint, reading=""):
    needle = (hint or "").lower()

    def rank(word):
        english = (word.get("english") or "").lower()
        has = 0 if needle and needle in english else 1
        tone = 0 if not reading or reading in reading_list(word) else 1
        tocfl = 0 if str(word.get("id") or "").startswith("tocfl") else 1
        return (has, tone, tocfl, len(english))

    return sorted(entries, key=rank)[0]


HINTS = {
    "長": "long",
    "老": "old",
    "過去": "past",
    "晚": "late",
    "關": "close",
    "站": "stand",
    "進": "enter",
    "熱": "hot",
    "真": "true",
    "正": "correct",
    "雙": "double",
    "借": "borrow",
    "先": "first",
    "上": "up",
    "右": "right",
    "後": "back",
    "還": "pay back",
    "反": "contrary",
    "矮": "short",
    "熟": "ripe",
    "負": "negative",
    "敗": "defeat",
    "退": "retreat",
    "散": "scatter",
    "止": "stop",
    "殺": "kill",
    "活": "live",
    "回": "return",
    "留": "stay",
    "除": "divide",
    "火": "fire",
    "地": "ground",
    "夜": "night",
    "非": "wrong",
    "無": "without",
    "靜": "calm",
    "閒": "free",
    "罰": "punish",
    "死": "die",
    "天": "sky",
    "生": "living",
    "合": "join",
    "起": "start",
    "地": "ground",
    "現在": "now",
    "將來": "future",
    "從不": "never",
    "遲": "late",
    "黑夜": "night",
    "子女": "child",
    "老師": "teacher",
    "亂": "messy",
    "暖": "warm",
    "涼": "cool",
    "晴": "sunny",
    "雨": "rain",
    "方": "square",
    "圓": "round",
    "光明": "light",
    "黑暗": "dark",
    "整齊": "neat",
    "容易": "easy",
    "難": "difficult",
    "簡單": "simple",
    "困難": "difficult",
    "出": "out",
    "入": "enter",
    "增": "increase",
    "減": "decrease",
    "上去": "go up",
    "下來": "come down",
    "生氣": "angry",
    "開心": "happy",
    "傷心": "sad",
    "快樂": "happy",
    "痛苦": "pain",
    "兒子": "son",
    "女兒": "daughter",
    "哥哥": "older brother",
    "弟弟": "younger brother",
    "姐姐": "older sister",
    "妹妹": "younger sister",
    "父母": "parent",
    "早上": "morning",
    "常常": "often",
    "永遠": "forever",
    "高興": "happy",
    "守": "guard",
    "陌生": "strange",
    "抽象": "abstract",
    "關上": "close",
    "鬆": "loose",
    "緊": "tight",
    "窄": "narrow",
    "濕": "wet",
    "後退": "back",
    "前進": "advance",
    "悲觀": "pessimistic",
    "鄉下": "countryside",
    "骯髒": "dirty",
    "吵鬧": "noisy",
    "愚蠢": "silly",
    "失": "lose",
    "防": "guard",
    "縮": "withdraw",
    "落": "fall",
    "月": "moon",
    "打開": "open",
    "攻": "attack",
    "升": "rise",
    "得": "get",
    "具體": "specific",
    "熟悉": "familiar",
    "是": "right",
    "日": "day",
    "走": "leave",
    "單": "single",
    "沒有": "not have",
    "前": "front",
    "裡": "inside",
    "收": "receive",
    "賠": "loss",
    "分": "divide",
    "濃": "thick",
    "淡": "thin",
    "淨": "clean",
    "餓": "hungry",
    "飽": "full",
    "浮": "float",
    "沉": "sink",
    "輕": "light",
    "重": "heavy",
    "空": "empty",
    "開": "open",
    "熱": "hot",
    "下": "down",
    "快": "quick",
    "真": "true",
    "餓": "hungry",
    "飽": "full",
}


READINGS = {
    "得": "dé",
    "還": "huán",
    "長": "cháng",
    "地": "dì",
}


SYLLABLE = re.compile(
    r"[bcdfghjklmnpqrstwxyz]*[aeiouüāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜv]+(?:ng|n|r)?",
    re.I,
)


def syllable_count(text):
    return len(SYLLABLE.findall(text or ""))


def pinyin_for(raw, form, trad_forms):
    parts = [part.strip() for part in SPLIT.split(raw or "") if part.strip()]
    if form in trad_forms and len(parts) == len(trad_forms):
        chosen = parts[trad_forms.index(form)]
    else:
        chosen = parts[0] if parts else ""
    match = re.fullmatch(r"([^（(]+)[（(]([^)）]+)[)）]", chosen.replace(" ", ""))
    if match:
        base, inner = match.group(1), match.group(2)
        if syllable_count(base) < len(form):
            return (base + inner).strip()
        return base.strip()
    return PAREN.sub("", chosen).strip() or chosen


def simplified_for(word, form, trad_forms):
    simps = form_list(word.get("simplified"))
    if form in trad_forms and len(simps) == len(trad_forms):
        return simps[trad_forms.index(form)]
    if form in simps:
        return form
    if len(simps) == 1:
        only = simps[0]
        if only.startswith(form) and len(form) < len(only):
            return form
        return only
    return simps[0] if simps else form


TEACHING = {
    "是": "right",
    "非": "wrong",
    "無": "not have",
    "沒有": "do not have",
    "單": "single",
    "走": "leave",
    "日": "day",
    "前": "front",
    "裡": "inside",
    "亂": "messy",
    "收": "receive",
    "賠": "lose",
    "靜": "still",
    "濃": "thick",
    "淡": "thin",
    "餓": "hungry",
    "飽": "full",
}


def card(word, form, hint):
    trad_forms = form_list(word.get("traditional"))
    return {
        "traditional": form,
        "simplified": simplified_for(word, form, trad_forms),
        "pinyin": pinyin_for(word.get("pinyin") or "", form, trad_forms),
        "english": TEACHING.get(form) or clean_clause(word.get("english"), hint),
        "hindi": first_clause(word.get("hindi"), 42),
    }


def side(index, form):
    hits = index.get(form)
    if not hits:
        return None
    hint = HINTS.get(form, "")
    return card(pick(hits, hint, READINGS.get(form, "")), form, hint)


def clean_clause(value, hint):
    parts = [part.strip() for part in re.split(r"[;；]", str(value or "")) if part.strip()]
    chosen = ""
    needle = (hint or "").lower()
    if needle:
        for part in parts:
            if needle in part.lower():
                chosen = part
                break
    if not chosen and parts:
        chosen = parts[0]
    chosen = re.sub(r"\([^)]*\)", "", chosen)
    chosen = re.sub(r"\s+", " ", chosen).strip(" ,")
    if len(chosen) > 42:
        chosen = chosen[:41].rstrip() + "…"
    return chosen


PAIR_GLOSS = {
    ("先", "後"): ("first", "later"),
    ("前", "後"): ("front", "back"),
}


def main():
    index = load_words()
    groups = []
    missing = []
    seen = set()
    for name, pairs in PAIRS:
        rows = []
        for left, right in pairs:
            key = tuple(sorted((left, right)))
            if key in seen:
                missing.append(f"duplicate {left}/{right}")
                continue
            seen.add(key)
            left_card = side(index, left)
            right_card = side(index, right)
            if not left_card or not right_card:
                missing.append(f"missing {left}/{right}")
                continue
            gloss = PAIR_GLOSS.get((left, right))
            if gloss:
                left_card["english"], right_card["english"] = gloss
            rows.append({"a": left_card, "b": right_card})
        if rows:
            groups.append({"name": name, "pairs": rows})
    payload = {"groups": groups}
    body = "window.__OPPOSITES__ = " + json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + ";\n"
    out = ROOT / "data" / "opposites.js"
    out.write_text(body, encoding="utf-8")
    count = sum(len(group["pairs"]) for group in groups)
    print(f"Wrote {out.name}: {count} pairs in {len(groups)} groups")
    print("MISSING")
    for line in missing:
        print(line)


if __name__ == "__main__":
    main()
