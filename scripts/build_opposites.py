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
        ("深", "淺"), ("寬", "窄"), ("寬", "狹窄"), ("寬闊", "狹窄"), ("粗", "細"),
        ("重", "輕"), ("胖", "瘦"), ("滿", "空"), ("全部", "部分"), ("整體", "部分"),
        ("巨大", "微小"), ("充足", "不足"), ("充分", "不足"), ("豐富", "缺乏"),
        ("多數", "少數"), ("大多數", "少數"), ("全體", "個別"), ("集中", "分散"),
        ("單", "雙"), ("齊全", "缺少"),
    ]),
    ("Time and speed", [
        ("快", "慢"), ("迅速", "緩慢"), ("早", "晚"), ("早", "遲"), ("新", "舊"),
        ("先", "後"), ("首先", "最後"), ("最初", "最後"), ("起", "止"),
        ("開始", "結束"), ("開始", "停止"), ("開始", "完畢"), ("開始", "完成"),
        ("繼續", "停止"), ("繼續", "中斷"), ("準時", "遲到"), ("提早", "延遲"),
        ("突然", "逐漸"),
        ("以前", "以後"), ("過去", "未來"), ("過去", "將來"),
        ("現在", "過去"), ("現在", "未來"), ("目前", "將來"),
        ("昨天", "明天"), ("前天", "後天"), ("去年", "明年"),
        ("白天", "晚上"), ("白天", "黑夜"), ("白天", "夜晚"), ("上午", "下午"),
        ("早上", "晚上"), ("早晨", "晚上"), ("早晨", "傍晚"),
        ("黎明", "黃昏"), ("清晨", "深夜"),
        ("夏天", "冬天"), ("春天", "秋天"),
        ("古代", "現代"), ("古老", "現代"), ("傳統", "現代"),
        ("永遠", "從不"), ("總是", "從不"), ("常常", "從不"), ("常常", "偶爾"),
        ("永遠", "暫時"), ("短暫", "長久"), ("臨時", "固定"),
    ]),
    ("Place and direction", [
        ("上", "下"), ("左", "右"), ("前", "後"), ("裡", "外"), ("內", "外"),
        ("東", "西"), ("南", "北"), ("遠", "近"), ("頭", "尾"),
        ("上面", "下面"), ("前面", "後面"), ("裡面", "外面"), ("左邊", "右邊"),
        ("前方", "後方"), ("東部", "西部"), ("上游", "下游"), ("地面", "空中"),
        ("樓上", "樓下"), ("中央", "邊緣"), ("中心", "周圍"), ("入口", "出口"),
        ("東方", "西方"), ("南方", "北方"),
        ("國內", "國外"), ("國內", "海外"), ("國內", "國際"), ("當地", "外地"),
        ("城市", "鄉村"), ("都市", "鄉村"), ("城市", "鄉下"),
        ("這裡", "那裡"),
    ]),
    ("People and family", [
        ("男", "女"), ("男人", "女人"), ("男生", "女生"), ("男孩", "女孩"),
        ("大人", "孩子"), ("大人", "小孩"), ("老人", "小孩"), ("兒童", "成人"),
        ("老", "年輕"), ("少年", "老年"), ("青年", "老年"),
        ("爸爸", "媽媽"), ("父親", "母親"), ("爺爺", "奶奶"), ("外公", "外婆"),
        ("祖父", "祖母"), ("父母", "子女"), ("父母", "孩子"),
        ("丈夫", "妻子"), ("先生", "太太"), ("老公", "老婆"),
        ("兒子", "女兒"), ("哥哥", "弟弟"), ("姐姐", "妹妹"),
        ("長輩", "晚輩"), ("前輩", "後輩"), ("單身", "已婚"),
        ("老師", "學生"), ("教師", "學生"), ("老闆", "員工"), ("主管", "員工"),
        ("醫生", "病人"), ("醫師", "病人"), ("房東", "房客"), ("司機", "乘客"),
        ("主人", "客人"), ("朋友", "敵人"), ("個人", "集體"), ("自己", "別人"),
        ("內行", "外行"),
    ]),
    ("Feelings and personality", [
        ("愛", "恨"), ("笑", "哭"), ("高興", "難過"), ("高興", "傷心"), ("高興", "生氣"),
        ("開心", "傷心"), ("開心", "難過"), ("快樂", "痛苦"),
        ("喜歡", "討厭"), ("喜歡", "厭惡"), ("幸福", "痛苦"), ("幸福", "不幸"), ("愉快", "痛苦"),
        ("舒服", "難受"), ("滿意", "不滿"), ("滿足", "貪心"), ("希望", "失望"), ("興奮", "沮喪"),
        ("激動", "平靜"), ("輕鬆", "緊張"), ("安心", "擔心"), ("放心", "擔心"),
        ("樂觀", "悲觀"), ("開朗", "憂鬱"), ("積極", "消極"),
        ("勇敢", "膽小"), ("勇敢", "懦弱"), ("堅強", "脆弱"), ("頑強", "軟弱"),
        ("謙虛", "驕傲"), ("信心", "懷疑"), ("相信", "懷疑"), ("信任", "懷疑"),
        ("熱心", "冷淡"), ("溫柔", "粗魯"), ("禮貌", "粗魯"), ("溫和", "暴躁"),
        ("誠實", "說謊"), ("可愛", "可惡"),
        ("慷慨", "小氣"), ("大方", "小氣"),
        ("活潑", "害羞"), ("勤勞", "懶惰"), ("努力", "懶惰"), ("認真", "馬虎"),
        ("細心", "粗心"), ("仔細", "粗心"), ("小心", "粗心"), ("謹慎", "大意"),
        ("耐心", "急躁"), ("冷靜", "衝動"),
        ("感謝", "抱怨"), ("佩服", "輕視"), ("尊重", "輕視"),
    ]),
    ("Food and taste", [
        ("甜", "苦"), ("酸", "甜"), ("鹹", "淡"), ("濃", "淡"),
        ("香", "臭"), ("生", "熟"), ("新鮮", "腐爛"), ("餓", "飽"), ("飢餓", "飽"),
        ("燙", "涼"), ("冰", "熱"), ("肥", "瘦"), ("清淡", "油膩"),
    ]),
    ("Body and health", [
        ("健康", "生病"), ("健康", "疾病"), ("康復", "生病"),
        ("清醒", "昏迷"), ("清醒", "醉"), ("精神", "疲倦"), ("精神", "疲勞"),
        ("睡著", "醒來"),
    ]),
    ("Weather and nature", [
        ("冷", "熱"), ("冷", "暖"), ("暖", "涼"), ("溫暖", "寒冷"),
        ("晴", "雨"), ("晴天", "陰天"), ("乾", "濕"), ("乾燥", "潮濕"),
        ("亮", "暗"), ("光明", "黑暗"), ("天", "地"), ("日", "夜"),
        ("太陽", "月亮"), ("水", "火"), ("陸地", "海洋"), ("陸地", "大海"),
        ("天然", "人工"), ("自然", "人工"), ("自然", "人造"), ("動物", "植物"),
    ]),
    ("Appearance and quality", [
        ("好", "壞"), ("對", "錯"), ("正確", "錯誤"), ("準確", "錯誤"),
        ("真", "假"), ("美", "醜"), ("漂亮", "醜"), ("美麗", "醜"),
        ("強", "弱"), ("硬", "軟"), ("堅固", "脆弱"), ("鬆", "緊"),
        ("乾淨", "髒"), ("乾淨", "骯髒"), ("淨", "髒"), ("整齊", "亂"),
        ("安靜", "吵"), ("安靜", "吵鬧"), ("清楚", "模糊"), ("清晰", "模糊"),
        ("安全", "危險"), ("容易", "困難"), ("容易", "難"),
        ("簡單", "複雜"), ("簡單", "困難"), ("方便", "麻煩"),
        ("相同", "不同"), ("聰明", "笨"), ("聰明", "愚蠢"), ("明白", "糊塗"),
        ("有趣", "無聊"), ("黑", "白"), ("直", "彎"), ("圓", "方"),
        ("動", "靜"), ("精緻", "粗糙"), ("光滑", "粗糙"), ("完整", "破碎"),
        ("普通", "特殊"), ("特別", "普通"), ("普遍", "特殊"), ("正常", "異常"), ("標準", "異常"),
        ("正式", "隨便"), ("正式", "臨時"), ("成熟", "幼稚"), ("合法", "非法"),
        ("先進", "落後"), ("發達", "落後"),
    ]),
    ("Movement and actions", [
        ("開", "關"), ("打開", "關上"), ("拿", "放"), ("穿", "脫"), ("戴", "摘"),
        ("進", "出"), ("進", "退"), ("出", "入"), ("後退", "前進"),
        ("來", "去"), ("去", "回"), ("走", "留"), ("進入", "離開"),
        ("出發", "到達"), ("出發", "抵達"), ("離開", "到達"),
        ("推", "拉"), ("坐", "站"), ("睡", "醒"), ("起床", "睡覺"),
        ("伸", "縮"), ("升", "降"), ("升", "落"), ("浮", "沉"),
        ("上升", "下降"), ("提高", "降低"), ("擴大", "縮小"), ("增長", "下降"),
        ("增加", "減少"), ("加", "減"), ("增", "減"), ("乘", "除"),
        ("聚", "散"), ("合", "分"), ("出現", "消失"), ("存在", "消失"),
        ("隱藏", "暴露"), ("保持", "改變"), ("修理", "破壞"),
        ("送", "收"), ("給予", "接受"), ("借", "還"), ("得", "失"), ("得到", "失去"), ("獲得", "失去"),
        ("攻", "守"), ("攻", "防"), ("救", "殺"), ("活", "死"),
    ]),
    ("Communication and decisions", [
        ("問", "答"), ("說", "聽"), ("講", "聽"), ("讀", "寫"),
        ("疑問", "回答"), ("詢問", "答覆"), ("問題", "答案"), ("問題", "解答"),
        ("記得", "忘記"), ("記憶", "遺忘"), ("理解", "誤解"), ("確定", "懷疑"), ("決定", "猶豫"),
        ("同意", "反對"), ("贊成", "反對"), ("支持", "反對"),
        ("接受", "拒絕"), ("歡迎", "拒絕"), ("請求", "拒絕"), ("批准", "拒絕"),
        ("邀請", "拒絕"), ("答應", "拒絕"), ("通過", "否決"),
        ("允許", "禁止"), ("肯定", "否定"), ("承認", "否認"), ("確認", "否認"),
        ("表揚", "批評"), ("誇獎", "批評"), ("讚美", "批評"),
        ("鼓勵", "打擊"), ("道歉", "原諒"), ("沉默", "發言"),
        ("公開", "秘密"), ("堅持", "放棄"), ("遵守", "違反"), ("服從", "反抗"),
        ("合作", "競爭"), ("合作", "對抗"), ("團結", "分裂"),
    ]),
    ("School and study", [
        ("上課", "下課"), ("上學", "放學"), ("開學", "放假"),
        ("入學", "畢業"), ("複習", "預習"), ("出席", "缺席"), ("請假", "出席"),
        ("錄取", "淘汰"), ("用功", "偷懶"),
        ("參加", "退出"), ("加入", "退出"),
    ]),
    ("Work and money", [
        ("上班", "下班"), ("工作", "休息"), ("加班", "休假"),
        ("失業", "就業"), ("忙", "閒"),
        ("買", "賣"), ("購買", "出售"), ("貴", "便宜"), ("便宜", "昂貴"), ("昂貴", "廉價"),
        ("免費", "收費"), ("現金", "刷卡"),
        ("漲價", "降價"), ("收入", "支出"), ("消費", "儲蓄"),
        ("賺", "賠"), ("富", "窮"), ("富", "貧"), ("富有", "貧窮"),
        ("節約", "浪費"), ("節省", "浪費"), ("利益", "損失"),
        ("進口", "出口"), ("進口", "國產"),
        ("生產", "消費"), ("供應", "需求"), ("批發", "零售"),
        ("賞", "罰"), ("獎勵", "處罰"),
        ("贏", "輸"), ("勝", "敗"), ("成功", "失敗"), ("勝利", "失敗"),
    ]),
    ("Daily life and society", [
        ("結婚", "單身"), ("結婚", "離婚"), ("出生", "死亡"),
        ("公共", "私人"), ("自由", "束縛"), ("獨立", "依賴"),
        ("戰爭", "和平"), ("和平", "暴力"), ("秩序", "混亂"), ("熱鬧", "冷清"),
        ("建設", "破壞"), ("保護", "傷害"), ("愛護", "破壞"),
        ("傳統", "創新"), ("改革", "保守"), ("保守", "開放"), ("進步", "退步"),
        ("輸入", "輸出"), ("包括", "排除"), ("保留", "取消"),
    ]),
    ("Ideas and yes/no", [
        ("是", "非"), ("有", "沒有"), ("有", "無"), ("有", "沒"),
        ("必須", "不必"), ("一定", "未必"), ("一樣", "不同"),
        ("正面", "反面"), ("主要", "次要"), ("重要", "次要"),
        ("優點", "缺點"), ("好處", "壞處"), ("直接", "間接"),
        ("原因", "結果"), ("原因", "後果"), ("表面", "內部"),
        ("形式", "內容"), ("現象", "本質"), ("精神", "物質"), ("內在", "外在"),
        ("理論", "實踐"), ("理論", "實際"), ("理想", "現實"),
        ("主動", "被動"), ("主觀", "客觀"), ("具體", "抽象"),
        ("熟悉", "陌生"), ("必然", "偶然"), ("絕對", "相對"),
        ("普遍", "個別"), ("一般", "特殊"),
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
    "好": "hǎo",
    "乾": "gān",
    "重": "zhòng",
    "少": "shǎo",
}

SIMPLIFIED_FIXES = {
    "裡": "里",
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
    "好": "good",
    "開朗": "cheerful",
    "大意": "careless",
    "天然": "natural",
    "植物": "plant",
    "生": "raw",
    "清醒": "awake / sober",
    "精神": "energetic / spirit",
    "光明": "bright / light",
    "關": "to close",
    "關上": "to close",
    "脫": "to take off",
    "戴": "to wear (glasses/hat)",
    "站": "to stand",
    "出現": "to appear",
    "肯定": "positive / affirm",
    "競爭": "to compete",
    "團結": "to unite",
    "錄取": "to admit / accept",
    "淘汰": "to eliminate",
    "利益": "benefit / profit",
    "理論": "theory",
    "客觀": "objective",
    "微小": "tiny",
    "充分": "sufficient / ample",
    "乾燥": "dry",
    "粗糙": "rough",
    "圓": "round",
    "乘": "to multiply",
    "除": "to divide",
}

HINDI_FIXES = {
    "長": "लंबा",
    "短": "छोटा",
    "矮": "नाटा / छोटा",
    "微小": "अत्यंत छोटा",
    "充分": "पर्याप्त / भरपूर",
    "個別": "व्यक्तिगत / अलग-अलग",
    "集中": "केंद्रित",
    "晚": "देर से",
    "遲到": "देर से आना",
    "過去": "अतीत / बीता हुआ",
    "晚上": "रात / शाम",
    "黑夜": "अंधेरी रात",
    "完畢": "समाप्त करना",
    "長久": "लंबे समय तक",
    "上": "ऊपर",
    "樓上": "ऊपर की मंज़िल",
    "樓下": "नीचे की मंज़िल",
    "出口": "निकास / निर्यात",
    "當地": "स्थानीय",
    "鄉村": "गाँव / देहात",
    "老": "बूढ़ा / पुराना",
    "爸爸": "पिता / पापा",
    "爺爺": "दादा",
    "奶奶": "दादी",
    "外公": "नाना",
    "外婆": "नानी",
    "先生": "श्रीमान / पति",
    "太太": "श्रीमती / पत्नी",
    "男孩": "लड़का",
    "女孩": "लड़की",
    "激動": "उत्तेजित",
    "輕鬆": "आरामदेह / हल्का",
    "開朗": "खुशमिज़ाज / मिलनसार",
    "懦弱": "कायर",
    "謙虛": "विनम्र",
    "相信": "विश्वास करना",
    "冷淡": "उदासीन / ठंडा",
    "粗魯": "असभ्य / रुखा",
    "慷慨": "उदार",
    "懶惰": "आलसी",
    "認真": "गंभीर / मन लगाकर",
    "大意": "लापरवाह",
    "甜": "मीठा",
    "生": "कच्चा",
    "腐爛": "सड़ना",
    "餓": "भूखा",
    "飽": "पेट भरा हुआ",
    "康復": "स्वस्थ होना",
    "清醒": "होश में / सचेत",
    "精神": "ऊर्जावान / आत्मा",
    "疲倦": "थका हुआ",
    "熱": "गरम",
    "乾燥": "सूखा",
    "光明": "उजाला / प्रकाश",
    "天": "आकाश / आसमान",
    "日": "दिन",
    "夜": "रात",
    "天然": "प्राकृतिक",
    "植物": "पौधा / वनस्पति",
    "好": "अच्छा",
    "真": "सच्चा / असली",
    "硬": "कठोर / सख्त",
    "難": "कठिन",
    "圓": "गोल",
    "動": "हिलना / गतिशील",
    "粗糙": "खुरदरा",
    "開": "खोलना",
    "關": "बंद करना",
    "打開": "खोलना",
    "關上": "बंद करना",
    "拿": "पकड़ना / लेना",
    "放": "रखना",
    "脫": "उतारना",
    "戴": "पहनना (चश्मा/टोपी)",
    "進": "प्रवेश करना",
    "出": "बाहर जाना",
    "前進": "आगे बढ़ना",
    "來": "आना",
    "去": "जाना",
    "回": "लौटना",
    "走": "जाना / चलना",
    "到達": "पहुँचना",
    "站": "खड़ा होना",
    "睡": "सोना",
    "醒": "जागना",
    "乘": "गुणा करना",
    "除": "भाग देना",
    "合": "मिलाना / जोड़ना",
    "出現": "प्रकट होना / दिखाई देना",
    "收": "प्राप्त करना",
    "借": "उधार लेना",
    "失": "खोना",
    "聽": "सुनना",
    "記得": "याद रखना",
    "忘記": "भूलना",
    "決定": "निर्णय लेना",
    "允許": "अनुमति देना",
    "肯定": "निश्चित / सकारात्मक",
    "承認": "स्वीकार करना",
    "誇獎": "प्रशंसा करना",
    "打擊": "हतोत्साहित करना / प्रहार",
    "公開": "सार्वजनिक / खुला",
    "遵守": "पालन करना",
    "競爭": "प्रतिस्पर्धा करना",
    "團結": "एकजुट होना",
    "休息": "आराम करना",
    "開學": "स्कूल शुरू होना",
    "錄取": "चयन करना / दाखिला देना",
    "淘汰": "बाहर निकालना",
    "退出": "बाहर निकलना",
    "收費": "शुल्क लेना",
    "儲蓄": "बचत करना",
    "賠": "घाटा होना",
    "利益": "लाभ / फ़ायदा",
    "輸": "हारना",
    "結婚": "शादी करना",
    "束縛": "बंधन / जकड़न",
    "依賴": "निर्भर होना",
    "創新": "नवाचार करना",
    "是": "सही",
    "沒": "नहीं है",
    "理論": "सिद्धांत",
    "客觀": "निष्पक्ष / वस्तुनिष्ठ",
    "請假": "छुट्टी माँगना",
    "出售": "बेचना",
    "刷卡": "कार्ड से भुगतान करना",
}


LEVEL_MAP = {
    "novice-1": 1,
    "novice-2": 1,
    "level-1": 1,
    "sprouting": 1,
    "level-2": 2,
    "growing": 2,
    "level-3": 3,
    "thriving": 3,
    "level-4": 4,
    "level-5": 5,
}

LEVEL_LABELS = {
    1: "入門級 · Level 1",
    2: "基礎級 · Level 2",
    3: "進階級 · Level 3",
    4: "高階級 · Level 4",
    5: "流利級 · Level 5",
}


def card(word, form, hint):
    trad_forms = form_list(word.get("traditional"))
    hindi = HINDI_FIXES.get(form) or first_clause(word.get("hindi"), 42)
    lvl = LEVEL_MAP.get(str(word.get("level") or "").lower(), 3)
    return {
        "traditional": form,
        "simplified": SIMPLIFIED_FIXES.get(form) or simplified_for(word, form, trad_forms),
        "pinyin": pinyin_for(word.get("pinyin") or "", form, trad_forms),
        "english": TEACHING.get(form) or clean_clause(word.get("english"), hint),
        "hindi": hindi,
        "level": lvl,
        "levelLabel": LEVEL_LABELS[lvl],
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
            pair_level = max(left_card["level"], right_card["level"])
            rows.append({"a": left_card, "b": right_card, "level": pair_level})
        if rows:
            rows.sort(key=lambda item: item["level"])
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
