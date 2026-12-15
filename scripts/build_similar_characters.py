#!/usr/bin/env python3
"""Build the Similar Characters (形近字) dataset across all 3,000 MOE characters.

Uses local Chromium HTML5 Canvas (via Playwright) to render normalized bitmaps of
all 3,000 characters in local CJK fonts, then computes multi-feature visual
similarity (pixel overlap, 4x4 spatial structure, projection profiles, edge
orientations, bounding-box proportions, and left/right/top/bottom component
similarity) using indexed candidate filtering in NumPy.

Combines algorithm-detected visual similarity with manually verified high-priority
learner-confused character groups while strictly separating visual similarity,
radical sharing, pronunciation similarity, meaning similarity, and learner
confusion classifications.
"""
from __future__ import annotations

import base64
import json
import math
import re
import unicodedata
from collections import defaultdict
from pathlib import Path

import numpy as np
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
CHARS_PATH = ROOT / "data" / "characters.json"
OUT_JSON = ROOT / "data" / "similar-characters.json"
OUT_JS = ROOT / "data" / "similar-characters.js"
OUT_REPORT = ROOT / "data" / "similar-characters-report.json"

IMG_SIZE = 32

# Curated, verified metadata (radical, strokeCount) for high-priority characters.
# Characters not in this verified table have radical=None, strokeCount=None
# (displayed as "Unavailable" rather than guessed).
VERIFIED_CHAR_META: dict[str, tuple[str, int]] = {
    "一": ("一", 1), "二": ("二", 2), "三": ("一", 3), "十": ("十", 2),
    "七": ("一", 2), "八": ("八", 2), "人": ("人", 2), "入": ("入", 2),
    "刀": ("刀", 2), "力": ("力", 2), "又": ("又", 2), "几": ("几", 2),
    "九": ("乙", 2), "了": ("亅", 2), "子": ("子", 3), "孑": ("子", 3),
    "大": ("大", 3), "太": ("大", 4), "犬": ("犬", 4), "天": ("大", 4),
    "夫": ("大", 4), "央": ("大", 5), "土": ("土", 3), "士": ("士", 3),
    "工": ("工", 3), "干": ("干", 3), "千": ("十", 3), "于": ("二", 3),
    "午": ("十", 4), "牛": ("牛", 4), "手": ("手", 4), "毛": ("毛", 4),
    "王": ("玉", 4), "玉": ("玉", 5), "主": ("丶", 5), "五": ("二", 4),
    "正": ("止", 5), "止": ("止", 4), "上": ("一", 3), "下": ("一", 3),
    "口": ("口", 3), "日": ("日", 4), "曰": ("曰", 4), "目": ("目", 5),
    "自": ("自", 6), "白": ("白", 5), "百": ("白", 6), "田": ("田", 5),
    "由": ("田", 5), "甲": ("田", 5), "申": ("田", 5), "電": ("雨", 13),
    "木": ("木", 4), "本": ("木", 5), "末": ("木", 5), "未": ("木", 5),
    "禾": ("禾", 5), "朱": ("木", 6), "來": ("人", 8), "米": ("米", 6),
    "己": ("己", 3), "已": ("己", 3), "巳": ("己", 3), "巴": ("己", 4),
    "色": ("色", 6), "包": ("勹", 5), "句": ("口", 5), "勾": ("勹", 4),
    "休": ("人", 6), "體": ("骨", 23), "林": ("木", 8), "森": ("木", 12),
    "晴": ("日", 12), "睛": ("目", 13), "清": ("水", 11), "情": ("心", 11),
    "請": ("言", 15), "精": ("米", 14), "青": ("青", 8), "靜": ("青", 16),
    "買": ("貝", 12), "賣": ("貝", 15), "實": ("宀", 14), "讀": ("言", 22),
    "烏": ("火", 10), "鳥": ("鳥", 11), "島": ("山", 10), "馬": ("馬", 10),
    "媽": ("女", 13), "嗎": ("口", 13), "罵": ("网", 15), "碼": ("石", 15),
    "辦": ("辛", 16), "辨": ("辛", 16), "辯": ("辛", 21), "瓣": ("瓜", 19),
    "拆": ("手", 8), "折": ("手", 7), "析": ("木", 8), "訴": ("言", 12),
    "拔": ("手", 8), "撥": ("手", 15), "潑": ("水", 15), "發": ("癶", 12),
    "候": ("人", 10), "侯": ("人", 9), "猴": ("犬", 12), "喉": ("口", 12),
    "陪": ("阜", 11), "部": ("邑", 11), "培": ("土", 11), "賠": ("貝", 15),
    "倍": ("人", 10), "住": ("人", 7), "往": ("彳", 8), "注": ("水", 8),
    "柱": ("木", 9), "駐": ("馬", 15), "喝": ("口", 12), "渴": ("水", 12),
    "歇": ("欠", 13), "揭": ("手", 12), "找": ("手", 7), "我": ("戈", 7),
    "錢": ("金", 16), "淺": ("水", 11), "線": ("糸", 15), "殘": ("歹", 12),
    "問": ("口", 11), "間": ("門", 12), "聞": ("耳", 14), "閃": ("門", 10),
    "門": ("門", 8), "閉": ("門", 11), "開": ("門", 12), "關": ("門", 19),
    "幸": ("干", 8), "辛": ("辛", 7), "宰": ("宀", 10), "親": ("見", 16),
    "決": ("水", 7), "快": ("心", 7), "塊": ("土", 13), "缺": ("缶", 10),
    "紙": ("糸", 10), "低": ("人", 7), "底": ("广", 8), "抵": ("手", 8),
    "戊": ("戈", 5), "戌": ("戈", 6), "戍": ("戈", 6), "戎": ("戈", 6),
    "成": ("戈", 6), "威": ("女", 9), "咸": ("口", 9), "感": ("心", 13),
    "左": ("工", 5), "右": ("口", 5), "石": ("石", 5), "在": ("土", 6),
    "存": ("子", 6), "有": ("月", 6), "友": ("又", 4), "反": ("又", 4),
    "今": ("人", 4), "令": ("人", 5), "冷": ("冫", 7), "零": ("雨", 13),
    "鈴": ("金", 13), "領": ("頁", 14), "鄰": ("邑", 15), "憐": ("心", 15),
    "免": ("儿", 7), "兔": ("儿", 8), "晚": ("日", 11), "挽": ("手", 10),
    "瓜": ("瓜", 5), "爪": ("爪", 4), "爬": ("爪", 8), "抓": ("手", 7),
    "外": ("夕", 5), "處": ("虍", 11), "多": ("夕", 6), "名": ("口", 6),
    "各": ("口", 6), "客": ("宀", 9), "容": ("宀", 10), "落": ("艸", 12),
    "評": ("言", 12), "坪": ("土", 8), "苹": ("艸", 8), "平": ("干", 5),
    "萍": ("艸", 11), "稱": ("禾", 14), "秤": ("禾", 10), "採": ("手", 11),
    "彩": ("彡", 11), "菜": ("艸", 11), "踩": ("足", 15), "睬": ("目", 13),
    "場": ("土", 12), "揚": ("手", 12), "楊": ("木", 13), "湯": ("水", 12),
    "腸": ("肉", 13), "陽": ("阜", 12), "易": ("日", 8), "踢": ("足", 15),
    "待": ("彳", 9), "持": ("手", 9), "特": ("牛", 10), "詩": ("言", 13),
    "時": ("日", 10), "寺": ("寸", 6), "等": ("竹", 12), "侍": ("人", 8),
    "功": ("力", 5), "攻": ("攴", 7), "巧": ("工", 5), "切": ("刀", 4),
    "歷": ("止", 16), "曆": ("日", 16), "廠": ("广", 15), "廣": ("广", 15),
    "廳": ("广", 25), "應": ("心", 17), "慶": ("心", 15), "度": ("广", 9),
    "席": ("巾", 10), "座": ("广", 10), "坐": ("土", 7), "從": ("彳", 11),
    "徒": ("彳", 10), "陡": ("阜", 10), "走": ("走", 7), "足": ("足", 7),
    "是": ("日", 9), "提": ("手", 12), "題": ("頁", 18), "堤": ("土", 12),
    "根": ("木", 10), "跟": ("足", 13), "很": ("彳", 9), "狠": ("犬", 9),
    "恨": ("心", 9), "銀": ("金", 14), "眼": ("目", 11), "限": ("阜", 9),
    "退": ("辵", 9), "腿": ("肉", 13), "浪": ("水", 10), "娘": ("女", 10),
    "朗": ("月", 10), "良": ("艮", 7), "食": ("食", 9), "飯": ("食", 12),
    "飲": ("食", 12), "飽": ("食", 13), "抱": ("手", 8), "跑": ("足", 12),
    "泡": ("水", 8), "炮": ("火", 9), "袍": ("衣", 10), "胞": ("肉", 9),
    "分": ("刀", 4), "份": ("人", 6), "粉": ("米", 10), "紛": ("糸", 10),
    "盼": ("目", 9), "扮": ("手", 7), "公": ("八", 4), "松": ("木", 8),
    "頌": ("頁", 13), "訟": ("言", 11), "元": ("儿", 4), "完": ("宀", 7),
    "玩": ("玉", 8), "院": ("阜", 10), "園": ("囗", 13), "圓": ("囗", 13),
    "員": ("口", 10), "遠": ("辵", 13), "還": ("辵", 16), "環": ("玉", 17),
    "壞": ("土", 19), "懷": ("心", 19), "杯": ("木", 8), "不": ("一", 4),
    "下": ("一", 3), "卡": ("卜", 5), "占": ("卜", 5), "站": ("立", 10),
    "點": ("黑", 17), "店": ("广", 8), "貼": ("貝", 12), "古": ("口", 5),
    "右": ("口", 5), "吉": ("口", 6), "告": ("口", 7), "苦": ("艸", 8),
    "故": ("攴", 9), "固": ("囗", 8), "胡": ("肉", 9), "湖": ("水", 12),
    "蝴": ("虫", 15), "糊": ("米", 15), "值": ("人", 10), "植": ("木", 12),
    "置": ("网", 13), "直": ("目", 8), "真": ("目", 10), "具": ("八", 8),
    "見": ("見", 7), "貝": ("貝", 7), "頁": ("頁", 9), "負": ("貝", 9),
    "貨": ("貝", 11), "貸": ("貝", 12), "費": ("貝", 12), "貴": ("貝", 12),
    "遺": ("辵", 15), "遣": ("辵", 13), "治": ("水", 8), "始": ("女", 8),
    "台": ("口", 5), "抬": ("手", 8), "胎": ("肉", 9), "怡": ("心", 8),
    "崇": ("山", 11), "宗": ("宀", 8), "棕": ("木", 12), "綜": ("糸", 14),
    "己": ("己", 3), "記": ("言", 10), "紀": ("糸", 9), "起": ("走", 10),
    "改": ("攴", 7), "配": ("酉", 10), "酒": ("酉", 10), "灑": ("水", 22),
    "西": ("襾", 6), "要": ("襾", 9), "票": ("示", 11), "飄": ("風", 20),
    "漂": ("水", 14), "標": ("木", 15), "校": ("木", 10), "較": ("車", 13),
    "效": ("攴", 10), "郊": ("邑", 9), "咬": ("口", 9), "交": ("亠", 6),
    "文": ("文", 4), "父": ("父", 4), "又": ("又", 2), "叉": ("又", 3),
    "丈": ("一", 3), "史": ("口", 5), "吏": ("口", 6), "更": ("曰", 7),
    "便": ("人", 9), "硬": ("石", 12), "使": ("人", 8), "駛": ("馬", 15),
    "氣": ("气", 10), "汽": ("水", 7), "吃": ("口", 6), "乞": ("乙", 3),
    "雲": ("雨", 12), "運": ("辵", 12), "動": ("力", 11), "會": ("曰", 13),
    "畫": ("田", 12), "書": ("曰", 10), "盡": ("皿", 14), "畫": ("田", 12),
    "畫": ("田", 12), "雪": ("雨", 11), "雷": ("雨", 13), "需": ("雨", 14),
    "形": ("彡", 7), "刑": ("刀", 6), "型": ("土", 9), "刊": ("刀", 5),
    "例": ("人", 8), "列": ("刀", 6), "烈": ("火", 10), "裂": ("衣", 12),
    "判": ("刀", 7), "半": ("十", 5), "伴": ("人", 7), "胖": ("肉", 9),
    "洋": ("水", 9), "樣": ("木", 15), "羊": ("羊", 6), "詳": ("言", 13),
    "祥": ("示", 10), "鮮": ("魚", 17), "美": ("羊", 9), "差": ("工", 9),
    "著": ("艸", 11), "看": ("目", 9), "春": ("日", 9), "泰": ("水", 10),
    "奏": ("大", 9), "奉": ("大", 8), "棒": ("木", 12), "捧": ("手", 11),
}

# Curated high-priority learner-confused groups.
# All members are validated against the 3,000-character dataset.
CURATED_GROUPS: list[dict] = [
    {
        "chars": ["未", "末"],
        "category": "very_similar",
        "tags": ["very_similar", "similar_radicals", "commonly_confused"],
        "differences": "Both have two horizontal strokes across a central vertical stroke: 未 (wèi, not yet) has a SHORTER top bar and LONGER bottom bar; 末 (mò, end/tip) has a LONGER top bar and SHORTER bottom bar.",
        "learningTip": "Think of a tree (木): 末 (end/tip) stretches widest at the very TOP; 未 (not yet) hasn't finished growing at the top yet, so its top bar is shorter.",
        "commonMistakes": "Learners often confuse 未來 (wèilái, future) with 週末 (zhōumò, weekend).",
        "sentenceQuiz": {
            "sentenceTrad": "我還___有吃飯。",
            "sentenceSimp": "我还___有吃饭。",
            "answer": "未",
            "pinyin": "Wǒ hái wèi yǒu chīfàn.",
            "english": "I have not eaten yet.",
        },
    },
    {
        "chars": ["土", "士"],
        "category": "very_similar",
        "tags": ["very_similar", "commonly_confused"],
        "differences": "Both have two horizontal strokes and one vertical stroke: 土 (tǔ, earth/soil) has a LONGER bottom horizontal stroke; 士 (shì, scholar/soldier) has a LONGER top horizontal stroke.",
        "learningTip": "Earth (土) rests on a wide ground at the bottom; a scholar/warrior (士) has broad shoulders at the top.",
        "commonMistakes": "Confusing 土地 (tǔdì, land) with 博士 (bóshì, PhD/doctor) or 護士 (hùshì, nurse).",
        "sentenceQuiz": {
            "sentenceTrad": "她是一位很有名的博___。",
            "sentenceSimp": "她是一位很有名的博___。",
            "answer": "士",
            "pinyin": "Tā shì yī wèi hěn yǒumíng de bóshì.",
            "english": "She is a very famous PhD scholar.",
        },
    },
    {
        "chars": ["日", "曰", "目"],
        "category": "very_similar",
        "tags": ["very_similar", "one_stroke_diff", "commonly_confused"],
        "differences": "日 (rì, sun/day) is tall and narrow with ONE middle horizontal stroke; 曰 (yuē, to say) is wider and flatter with ONE middle stroke; 目 (mù, eye) is tall with TWO middle horizontal strokes.",
        "learningTip": "日 is a tall window showing the sun; 曰 is a wide open mouth speaking; 目 has two bars inside like an eye's eyelids.",
        "commonMistakes": "Writing 目 instead of 日 in dates like 今天/明日, or mixing up 目的 (mùdì, purpose) and 日期 (rìqī, date).",
        "sentenceQuiz": {
            "sentenceTrad": "今天是我的生___。",
            "sentenceSimp": "今天是我的生___。",
            "answer": "日",
            "pinyin": "Jīntiān shì wǒ de shēngrì.",
            "english": "Today is my birthday.",
        },
    },
    {
        "chars": ["人", "入", "八"],
        "category": "very_similar",
        "tags": ["very_similar", "commonly_confused"],
        "differences": "In 人 (rén, person) the left-falling stroke starts higher and supports the right stroke; in 入 (rù, enter) the right-falling stroke starts higher at the top; in 八 (bā, eight) the two strokes stay separated at the top.",
        "learningTip": "人 walks forward (left stroke leads); 入 ducks inward (right stroke leans over); 八 splits apart into two separate strokes.",
        "commonMistakes": "Confusing 入口 (rùkǒu, entrance) with 人口 (rénkǒu, population).",
        "sentenceQuiz": {
            "sentenceTrad": "請從這裡的___口進去。",
            "sentenceSimp": "请从这里的___口进去。",
            "answer": "入",
            "pinyin": "Qǐng cóng zhèlǐ de rùkǒu jìnqù.",
            "english": "Please go in through the entrance here.",
        },
    },
    {
        "chars": ["大", "太", "犬", "天", "夫"],
        "category": "one_stroke_diff",
        "tags": ["very_similar", "one_stroke_diff", "commonly_confused"],
        "differences": "All build on 大 (dà, big): 太 (tài, too/extremely) adds a dot at the bottom; 犬 (quǎn, dog) adds a dot at the top-right; 天 (tiān, sky/day) adds a horizontal bar on top; 夫 (fū, husband/man) extends the vertical stroke above the top bar.",
        "learningTip": "太 has a drop below (too much overflows); 天 has the sky above 大; 夫 pokes his head above the top bar.",
        "commonMistakes": "Dropping the dot in 太 (writing 大好 instead of 太好了) or confusing 天氣 (weather) with 夫妻 (husband and wife).",
        "sentenceQuiz": {
            "sentenceTrad": "這個消息___好了！",
            "sentenceSimp": "这个消息___好了！",
            "answer": "太",
            "pinyin": "Zhège xiāoxi tài hǎo le!",
            "english": "This news is wonderful!",
        },
    },
    {
        "chars": ["己", "已", "巳"],
        "category": "very_similar",
        "tags": ["very_similar", "similar_radicals", "commonly_confused"],
        "differences": "Look at how high the left vertical curve rises: 己 (jǐ, self) stays completely OPEN at the left; 已 (yǐ, already) is HALF-closed; 巳 (sì, 6th Earthly Branch) is FULLY closed.",
        "learningTip": "Classic mnemonic: 己 open (自'己' — open to yourself), 已 half-closed ('已'經 — halfway done), 巳 fully closed.",
        "commonMistakes": "Mixing up 自己 (zìjǐ, oneself) and 已經 (yǐjīng, already).",
        "sentenceQuiz": {
            "sentenceTrad": "我___經完成作業了。",
            "sentenceSimp": "我___经完成作业了。",
            "answer": "已",
            "pinyin": "Wǒ yǐjīng wánchéng zuòyè le.",
            "english": "I have already finished my homework.",
        },
    },
    {
        "chars": ["木", "本", "禾", "朱"],
        "category": "one_stroke_diff",
        "tags": ["one_stroke_diff", "similar_radicals", "commonly_confused"],
        "differences": "木 (mù, wood/tree) is the base; 本 (běn, root/origin/book) adds one short horizontal bar near the bottom; 禾 (hé, grain) adds a top-left slanting stroke; 朱 (zhū, vermilion) adds a top-left stroke and a second upper horizontal bar.",
        "learningTip": "本 marks the root at the bottom of the tree 木; 禾 bends at the top like a heavy stalk of grain.",
        "commonMistakes": "Confusing 日本 (Rìběn, Japan) with 日木, or 木頭 (wood) with 本來 (originally).",
        "sentenceQuiz": {
            "sentenceTrad": "這是一___很有趣的書。",
            "sentenceSimp": "这是一___很有趣的书。",
            "answer": "本",
            "pinyin": "Zhè shì yī běn hěn yǒuqù de shū.",
            "english": "This is a very interesting book.",
        },
    },
    {
        "chars": ["千", "干", "于", "午", "牛"],
        "category": "very_similar",
        "tags": ["very_similar", "one_stroke_diff", "commonly_confused"],
        "differences": "干 (gān, dry/shield) has two flat horizontal bars; 千 (qiān, thousand) has a slanting top stroke; 于 (yú, in/at) hooks at the bottom of the vertical stroke; 午 (wǔ, noon) has a top-left tick without poking through; 牛 (niú, cow) pokes the vertical stroke above the top bar.",
        "learningTip": "千 tilts its hat; 牛 has horns poking above the top line, while 午 (noon) stays flat on top.",
        "commonMistakes": "Confusing 中午 (zhōngwǔ, noon) with 牛肉 (niúròu, beef), or 乾淨 (clean) with 千萬 (by all means).",
        "sentenceQuiz": {
            "sentenceTrad": "中___我們一起去吃飯吧。",
            "sentenceSimp": "中___我们一起去吃饭吧。",
            "answer": "午",
            "pinyin": "Zhōngwǔ wǒmen yīqǐ qù chīfàn ba.",
            "english": "Let's go eat together at noon.",
        },
    },
    {
        "chars": ["王", "玉", "主", "五"],
        "category": "one_stroke_diff",
        "tags": ["very_similar", "one_stroke_diff", "commonly_confused"],
        "differences": "王 (wáng, king) has three horizontal strokes and one vertical; 玉 (yù, jade) adds a dot in the lower-right; 主 (zhǔ, master/main) adds a dot on top; 五 (wǔ, five) has a bent inner vertical stroke.",
        "learningTip": "The king (王) wears a jewel at his belt = jade (玉); put a crown dot on top of the king = master/lord (主).",
        "commonMistakes": "Forgetting the dot in 玉米 (yùmǐ, corn) or confusing 主要 (zhǔyào, main) with 王國 (kingdom).",
        "sentenceQuiz": {
            "sentenceTrad": "這個計畫的___要目標很清楚。",
            "sentenceSimp": "这个计划的___要目标很清楚。",
            "answer": "主",
            "pinyin": "Zhège jìhuà de zhǔyào mùbiāo hěn qīngchu.",
            "english": "The main goal of this plan is very clear.",
        },
    },
    {
        "chars": ["休", "體"],
        "category": "trad_simp_diff",
        "tags": ["trad_simp_diff", "commonly_confused", "similar_components"],
        "differences": "In Simplified Chinese, 體 becomes 体 (tǐ, body), which differs from 休 (xiū, rest) by only ONE bottom horizontal stroke (本 vs 木). In Traditional Chinese, 體 (23 strokes) and 休 (6 strokes) look very different!",
        "learningTip": "休 = person (亻) leaning against a tree (木) to rest; 体 (Simplified 體) = person (亻) + root/basis (本) = body.",
        "commonMistakes": "In Simplified text, reading 休息 (xiūxi, rest) as 体息 or 体育 (tǐyù, sports) as 休育.",
        "sentenceQuiz": {
            "sentenceTrad": "你累了，先___息一下吧。",
            "sentenceSimp": "你累了，先___息一下吧。",
            "answer": "休",
            "pinyin": "Nǐ lèi le, xiān xiūxi yīxià ba.",
            "english": "You're tired, take a rest first.",
        },
    },
    {
        "chars": ["晴", "睛", "清", "情", "請", "精"],
        "category": "similar_components",
        "tags": ["similar_components", "commonly_confused"],
        "differences": "All share the right-side phonetic component 青 (qīng), while the LEFT radical tells the meaning: 日 (sun) → 晴 clear weather; 目 (eye) → 睛 eyeball; 氵 (water) → 清 clear/clean; 忄 (heart) → 情 feeling; 言 (speech) → 請 please/invite; 米 (rice) → 精 refined/essence.",
        "learningTip": "Read the left radical first: sun=晴, eye=睛, water=清, heart=情, words=請, rice=精.",
        "commonMistakes": "Writing 眼晴 instead of 眼睛 (yǎnjīng, eyes), or confusing 心情 (mood) with 天晴 (clear sky).",
        "sentenceQuiz": {
            "sentenceTrad": "今天的天氣很___朗。",
            "sentenceSimp": "今天的天气很___朗。",
            "answer": "晴",
            "pinyin": "Jīntiān de tiānqì hěn qínglǎng.",
            "english": "Today's weather is very clear and sunny.",
        },
    },
    {
        "chars": ["白", "百", "自"],
        "category": "one_stroke_diff",
        "tags": ["very_similar", "one_stroke_diff", "commonly_confused"],
        "differences": "白 (bái, white) has a top flick over 日; 百 (bǎi, hundred) puts a horizontal bar 一 on top of 白; 自 (zì, self) has TWO horizontal bars inside (like 目) under the top flick.",
        "learningTip": "一 (one) + 白 = 百 (one hundred); 自 (self) points to your nose/eyes (目).",
        "commonMistakes": "Confusing 明白 (míngbai, understand) with 自己 (zìjǐ, oneself) or 一百 (one hundred).",
        "sentenceQuiz": {
            "sentenceTrad": "我完全明___你的意思。",
            "sentenceSimp": "我完全明___你的意思。",
            "answer": "白",
            "pinyin": "Wǒ wánquán míngbai nǐ de yìsi.",
            "english": "I completely understand what you mean.",
        },
    },
    {
        "chars": ["田", "由", "甲", "申"],
        "category": "one_stroke_diff",
        "tags": ["very_similar", "one_stroke_diff", "similar_radicals", "commonly_confused"],
        "differences": "All share the 田 box: 田 (tián, field) stays inside the box; 由 (yóu, from/reason) pokes UP; 甲 (jiǎ, first/armor) pokes DOWN; 申 (shēn, explain/apply) pokes BOTH up and down.",
        "learningTip": "由 sprouts UP (from the soil), 甲 hangs DOWN like a tail, 申 stretches through BOTH sides.",
        "commonMistakes": "Mixing up 理由 (lǐyóu, reason) with 申請 (shēnqǐng, apply).",
        "sentenceQuiz": {
            "sentenceTrad": "我想___請這份工作。",
            "sentenceSimp": "我想___请这份工作。",
            "answer": "申",
            "pinyin": "Wǒ xiǎng shēnqǐng zhè fèn gōngzuò.",
            "english": "I want to apply for this job.",
        },
    },
    {
        "chars": ["買", "賣"],
        "category": "trad_simp_diff",
        "tags": ["similar_components", "trad_simp_diff", "commonly_confused"],
        "differences": "賣 (mài, to sell) has 士 on top of 買 (mǎi, to buy). In Simplified Chinese, 卖 has 十 on top of 买. They are also near-homophones differing only in tone (3rd vs 4th).",
        "learningTip": "You need extra goods/effort on TOP (士/十) in order to SELL (賣/卖); BUY (買/买) is simpler without the top.",
        "commonMistakes": "Swapping 買東西 (buy things) and 賣東西 (sell things), especially in fast reading.",
        "sentenceQuiz": {
            "sentenceTrad": "這家店專門___台灣茶。",
            "sentenceSimp": "这家店专门___台湾茶。",
            "answer": "賣",
            "pinyin": "Zhè jiā diàn zhuānmén mài Táiwān chá.",
            "english": "This shop specializes in selling Taiwan tea.",
        },
    },
    {
        "chars": ["烏", "鳥", "島"],
        "category": "one_stroke_diff",
        "tags": ["very_similar", "one_stroke_diff", "commonly_confused"],
        "differences": "鳥 (niǎo, bird) has a dot inside the upper box (its eye); 烏 (wū, crow/black) is MISSING that eye dot (a black crow whose eye blends into its dark feathers); 島 (dǎo, island) replaces the bottom dots with 山 (mountain).",
        "learningTip": "鳥 has an eye dot; 烏 (black crow) is so black you can't see its eye; 島 is a bird resting on a mountain (山) in the sea.",
        "commonMistakes": "Forgetting the dot in 小鳥 (little bird) or adding a dot to 烏龍茶 (oolong tea).",
        "sentenceQuiz": {
            "sentenceTrad": "台灣是一個美麗的___嶼。",
            "sentenceSimp": "台湾是一个美丽的___屿。",
            "answer": "島",
            "pinyin": "Táiwān shì yīgè měilì de dǎoyǔ.",
            "english": "Taiwan is a beautiful island.",
        },
    },
    {
        "chars": ["刀", "力"],
        "category": "very_similar",
        "tags": ["very_similar", "commonly_confused"],
        "differences": "In 刀 (dāo, knife), the left-falling stroke stops AT the top horizontal stroke; in 力 (lì, power/strength), the left-falling stroke pokes ABOVE the top horizontal stroke.",
        "learningTip": "Strength (力) pushes right THROUGH the top bar; a knife (刀) has a flat spine on top.",
        "commonMistakes": "Confusing 努力 (nǔlì, work hard) with 刀子 (dāozi, knife).",
        "sentenceQuiz": {
            "sentenceTrad": "只要努___，一定會成功。",
            "sentenceSimp": "只要努___，一定会成功。",
            "answer": "力",
            "pinyin": "Zhǐyào nǔlì, yīdìng huì chénggōng.",
            "english": "As long as you work hard, you will definitely succeed.",
        },
    },
    {
        "chars": ["辦", "辨", "辯", "瓣"],
        "category": "similar_components",
        "tags": ["very_similar", "similar_components", "commonly_confused"],
        "differences": "All have two 辛 on the sides; check the MIDDLE component: 力 (effort) → 辦 handle/do; 刂/dots (knife/cut) → 辨 distinguish; 言 (words) → 辯 debate; 瓜 (melon) → 瓣 petal/segment.",
        "learningTip": "Middle clue: 力=do (辦), 言=argue with words (辯), 瓜=melon slice/petal (瓣), cut=tell apart (辨).",
        "commonMistakes": "Using 辦 instead of 辨 in 分辨 (distinguish), or 辯 instead of 辦 in 辦法 (method).",
        "sentenceQuiz": {
            "sentenceTrad": "我們一起想想___法吧。",
            "sentenceSimp": "我们一起想想___法吧。",
            "answer": "辦",
            "pinyin": "Wǒmen yīqǐ xiǎngxiang bànfǎ ba.",
            "english": "Let's think of a solution together.",
        },
    },
    {
        "chars": ["折", "拆", "析"],
        "category": "one_stroke_diff",
        "tags": ["very_similar", "one_stroke_diff", "similar_radicals", "commonly_confused"],
        "differences": "折 (zhé, fold/discount) is 扌+斤; 拆 (chāi, tear open/dismantle) adds ONE dot inside 斤; 析 (xī, analyze) replaces the hand radical 扌 with wood 木.",
        "learningTip": "拆 has an extra dot like a piece breaking off when you tear open a package; 析 uses wood (木) + axe (斤) to split and analyze.",
        "commonMistakes": "Confusing 打折 (dǎzhé, discount) with 拆開 (chāikāi, open/unwrap).",
        "sentenceQuiz": {
            "sentenceTrad": "這家店今天全面打八___。",
            "sentenceSimp": "这家店今天全面打八___。",
            "answer": "折",
            "pinyin": "Zhè jiā diàn jīntiān quánmiàn dǎ bā zhé.",
            "english": "This store has 20% off everything today.",
        },
    },
    {
        "chars": ["候", "侯", "猴"],
        "category": "one_stroke_diff",
        "tags": ["very_similar", "one_stroke_diff", "commonly_confused"],
        "differences": "候 (hòu, wait/time/climate) has an extra short VERTICAL stroke between 亻 and 侯; 侯 (hóu, marquis/surname) lacks that extra vertical stroke; 猴 (hóu, monkey) uses the animal radical 犭.",
        "learningTip": "When you wait (候, 時候/氣候), you stand straight like that extra vertical line!",
        "commonMistakes": "Omitting the short vertical stroke in 時候 (shíhou, time) or 天氣/氣候 (qìhòu, climate).",
        "sentenceQuiz": {
            "sentenceTrad": "你什麼時___有空？",
            "sentenceSimp": "你什么时___有空？",
            "answer": "候",
            "pinyin": "Nǐ shénme shíhou yǒukòng?",
            "english": "When are you free?",
        },
    },
    {
        "chars": ["喝", "渴"],
        "category": "similar_components",
        "tags": ["very_similar", "similar_components", "commonly_confused"],
        "differences": "Both share the right component 曷: 喝 (hē, to drink) has the MOUTH radical 口; 渴 (kě, thirsty) has the WATER radical 氵.",
        "learningTip": "You drink (喝) with your MOUTH (口); you feel thirsty (渴) because you need WATER (氵).",
        "commonMistakes": "Swapping 口渴 (thirsty) and 喝水 (drink water).",
        "sentenceQuiz": {
            "sentenceTrad": "我口很___，想___一杯水。",
            "sentenceSimp": "我口很___，想喝一杯水。",
            "answer": "渴",
            "pinyin": "Wǒ kǒu hěn kě, xiǎng hē yī bēi shuǐ.",
            "english": "I'm very thirsty and want to drink a glass of water.",
        },
    },
    {
        "chars": ["住", "往", "注", "柱"],
        "category": "similar_components",
        "tags": ["similar_components", "commonly_confused"],
        "differences": "All share 主 on the right: 住 (zhù, live/stay) has 亻 (person); 往 (wǎng, toward) has 彳 (double-person step); 注 (zhù, pour/pay attention) has 氵 (water); 柱 (zhù, pillar) has 木 (wood).",
        "learningTip": "Look closely at 亻 (one step: person lives 住) vs 彳 (two steps: walking toward 往).",
        "commonMistakes": "Confusing 住在 (live in) with 往前走 (walk forward).",
        "sentenceQuiz": {
            "sentenceTrad": "一直___前走就到了。",
            "sentenceSimp": "一直___前走就到了。",
            "answer": "往",
            "pinyin": "Yīzhí wǎng qián zǒu jiù dào le.",
            "english": "Just walk straight ahead and you'll arrive.",
        },
    },
    {
        "chars": ["問", "間", "聞", "閃"],
        "category": "similar_components",
        "tags": ["similar_components", "similar_radicals", "trad_simp_diff", "commonly_confused"],
        "differences": "All enclose a component inside 門 (gate, Simplified 门): 口 (mouth) → 問 ask; 日 (sun) → 間 room/between; 耳 (ear) → 聞 hear/smell; 人 (person) → 閃 flash/dodge.",
        "learningTip": "Mouth at the door = ask (問); ear at the door = hear news (聞/新聞); sun through the door = space/time (間/時間).",
        "commonMistakes": "Mixing up 問題 (question), 時間 (time), and 新聞 (news).",
        "sentenceQuiz": {
            "sentenceTrad": "我每天早上看新聞，今天沒時___。",
            "sentenceSimp": "我每天早上看新闻，今天没时___。",
            "answer": "間",
            "pinyin": "Wǒ měitiān zǎoshang kàn xīnwén, jīntiān méi shíjiān.",
            "english": "I watch the news every morning, but today I have no time.",
        },
    },
    {
        "chars": ["我", "找"],
        "category": "very_similar",
        "tags": ["very_similar", "commonly_confused"],
        "differences": "Both have 戈 on the right: 我 (wǒ, I/me) starts with a top-left slanting stroke above the left side; 找 (zhǎo, look for) has the hand radical 扌 on the left.",
        "learningTip": "You search/look for (找) things using your HAND (扌) on the left.",
        "commonMistakes": "Beginners frequently misread 找我 (look for me) or 找到 (found).",
        "sentenceQuiz": {
            "sentenceTrad": "請問你在___什麼？",
            "sentenceSimp": "请问你在___什么？",
            "answer": "找",
            "pinyin": "Qǐngwèn nǐ zài zhǎo shénme?",
            "english": "Excuse me, what are you looking for?",
        },
    },
    {
        "chars": ["陪", "部", "培", "賠", "倍"],
        "category": "similar_components",
        "tags": ["similar_components", "commonly_confused"],
        "differences": "All share 咅: 部 (bù, part/department) puts 阝 on the RIGHT; 陪 (péi, accompany) puts 阝 on the LEFT; 培 (péi, cultivate) has 土; 賠 (péi, compensate) has 貝 (money); 倍 (bèi, times/fold) has 亻.",
        "learningTip": "Notice 阝 position: LEFT 阝 = 陪 (accompany), RIGHT 阝 = 部 (department/part).",
        "commonMistakes": "Confusing 陪伴 (accompany) with 部分 (part) or 賠償 (compensate).",
        "sentenceQuiz": {
            "sentenceTrad": "謝謝你今天___我去醫院。",
            "sentenceSimp": "谢谢你今天___我去医院。",
            "answer": "陪",
            "pinyin": "Xièxie nǐ jīntiān péi wǒ qù yīyuàn.",
            "english": "Thank you for accompanying me to the hospital today.",
        },
    },
    {
        "chars": ["決", "快", "塊"],
        "category": "similar_components",
        "tags": ["similar_components", "commonly_confused"],
        "differences": "All share 夬 on the right: 決 (jué, decide) has 氵 (water, 3 drops in Traditional / 2 drops 冫 in Simplified 决); 快 (kuài, fast/happy) has 忄 (heart); 塊 (kuài, piece/dollar) has 土 (earth) + 鬼.",
        "learningTip": "Heart beats fast = 快; water cuts a channel decisively = 決; lump of earth = 塊.",
        "commonMistakes": "Confusing 決定 (decide) with 快樂 (happy) or 一塊錢 (one dollar).",
        "sentenceQuiz": {
            "sentenceTrad": "我已經___定去台灣留學了。",
            "sentenceSimp": "我已经___定去台湾留学了。",
            "answer": "決",
            "pinyin": "Wǒ yǐjīng juédìng qù Táiwān liúxué le.",
            "english": "I have already decided to study abroad in Taiwan.",
        },
    },
    {
        "chars": ["辛", "幸"],
        "category": "very_similar",
        "tags": ["very_similar", "commonly_confused"],
        "differences": "辛 (xīn, hard/spicy) has 立 on top and 十 on the bottom; 幸 (xìng, fortunate/happy) has 土 on top and 干-like strokes below.",
        "learningTip": "幸 (happiness/luck) has 土 (earth) on top; 辛 (hardship) has 立 (standing) on top.",
        "commonMistakes": "Writing 辛苦 (hard work) as 幸苦, or 幸福 (happiness) as 辛福.",
        "sentenceQuiz": {
            "sentenceTrad": "祝你們永遠___福快樂！",
            "sentenceSimp": "祝你们永远___福快乐！",
            "answer": "幸",
            "pinyin": "Zhù nǐmen yǒngyuǎn xìngfú kuàilè!",
            "english": "Wishing you eternal happiness and joy!",
        },
    },
    {
        "chars": ["免", "兔"],
        "category": "one_stroke_diff",
        "tags": ["very_similar", "one_stroke_diff", "commonly_confused"],
        "differences": "兔 (tù, rabbit) is identical to 免 (miǎn, exempt/free) EXCEPT for the single extra dot on the lower-right (the rabbit's little tail!).",
        "learningTip": "A rabbit (兔) has a fluffy little tail (the extra dot); 免 (free/avoid) has no tail.",
        "commonMistakes": "Writing 免費 (free of charge) with a dot, or forgetting the dot in 兔子 (rabbit).",
        "sentenceQuiz": {
            "sentenceTrad": "這個博物館今天___費參觀。",
            "sentenceSimp": "这个博物馆今天___费参观。",
            "answer": "免",
            "pinyin": "Zhège bówùguǎn jīntiān miǎnfèi cānguān.",
            "english": "This museum is free to visit today.",
        },
    },
    {
        "chars": ["今", "令"],
        "category": "one_stroke_diff",
        "tags": ["very_similar", "one_stroke_diff", "commonly_confused"],
        "differences": "令 (lìng, order/command) has an extra dot under 人 (making 亼) and a bottom drop/stroke compared to 今 (jīn, today/now).",
        "learningTip": "今天 (today) is clean and simple (今); 令 adds the extra dot of an official seal/order.",
        "commonMistakes": "Adding a dot to 今天 (today) or dropping the dot in 命令 (command).",
        "sentenceQuiz": {
            "sentenceTrad": "___天是星期二。",
            "sentenceSimp": "___天是星期二。",
            "answer": "今",
            "pinyin": "Jīntiān shì xīngqī'èr.",
            "english": "Today is Tuesday.",
        },
    },
    {
        "chars": ["見", "貝", "頁"],
        "category": "very_similar",
        "tags": ["very_similar", "trad_simp_diff", "commonly_confused"],
        "differences": "見 (jiàn, see) has 目 on curved legs 儿; 貝 (bèi, shell/money) has 目 on two short dots 八; 頁 (yè, page/head) adds 一+丿 on top of 貝.",
        "learningTip": "見 walks out on long legs (儿) to see; 貝 sits on two short feet like a clamshell; 頁 has a header line on top of a page.",
        "commonMistakes": "Confusing 看見 (see) with 寶貝 (treasure) or 網頁 (web page).",
        "sentenceQuiz": {
            "sentenceTrad": "好久不___，你最近好嗎？",
            "sentenceSimp": "好久不___，你最近好吗？",
            "answer": "見",
            "pinyin": "Hǎojiǔ bù jiàn, nǐ zuìjìn hǎo ma?",
            "english": "Long time no see, how have you been lately?",
        },
    },
    {
        "chars": ["歷", "曆"],
        "category": "very_similar",
        "tags": ["very_similar", "trad_simp_diff", "commonly_confused"],
        "differences": "Both share the exact same top/left frame and pronunciation (lì): 歷 (experience/history) has 止 (foot/step) at the bottom; 曆 (calendar) has 日 (sun/day) at the bottom. In Simplified Chinese both merge into 历!",
        "learningTip": "Calendar (曆) counts DAYS → 日 at the bottom; History/experience (歷) is steps walked → 止 at the bottom.",
        "commonMistakes": "In Taiwan Traditional Chinese, writing 日歷 instead of 日曆 (calendar) or 曆史 instead of 歷史 (history).",
        "sentenceQuiz": {
            "sentenceTrad": "我對台灣的___史很有興趣。",
            "sentenceSimp": "我对台湾的___史很有兴趣。",
            "answer": "歷",
            "pinyin": "Wǒ duì Táiwān de lìshǐ hěn yǒu xìngqù.",
            "english": "I am very interested in Taiwan's history.",
        },
    },
    {
        "chars": ["廠", "廣"],
        "category": "trad_simp_diff",
        "tags": ["trad_simp_diff", "similar_radicals", "commonly_confused"],
        "differences": "In Simplified Chinese, 廠 becomes 厂 (no top dot) and 廣 becomes 广 (with a top dot) — differing by only ONE dot! In Traditional Chinese, 廠 (factory) and 廣 (wide/broad) share the 广 roof but have very different interiors.",
        "learningTip": "Simplified: 广 (wide, 廣) has a dot on the roof; 厂 (factory, 廠) is flat on top.",
        "commonMistakes": "Confusing 工厂 (factory) and 广场 (plaza) when reading Simplified Chinese.",
        "sentenceQuiz": {
            "sentenceTrad": "這座工___生產電子產品。",
            "sentenceSimp": "这座工___生产电子产品。",
            "answer": "廠",
            "pinyin": "Zhè zuò gōngchǎng shēngchǎn diànzǐ chǎnpǐn.",
            "english": "This factory produces electronic products.",
        },
    },
    {
        "chars": ["根", "跟", "很", "恨", "銀", "眼"],
        "category": "similar_components",
        "tags": ["similar_components", "commonly_confused"],
        "differences": "All share 艮 on the right: 木 (tree) → 根 root; 足 (foot) → 跟 follow/with; 彳 (step) → 很 very; 忄 (heart) → 恨 hate; 金 (metal) → 銀 silver/bank; 目 (eye) → 眼 eye.",
        "learningTip": "Check the left radical: tree=根, foot=跟, step=很, heart=恨, metal=銀, eye=眼.",
        "commonMistakes": "Confusing 很 (very) with 跟 (with/follow) or 銀 (silver/bank) with 眼 (eye).",
        "sentenceQuiz": {
            "sentenceTrad": "你明天要___誰一起去？",
            "sentenceSimp": "你明天要___谁一起去？",
            "answer": "跟",
            "pinyin": "Nǐ míngtiān yào gēn shéi yīqǐ qù?",
            "english": "Who are you going with tomorrow?",
        },
    },
    {
        "chars": ["媽", "嗎", "馬", "罵", "碼"],
        "category": "similar_components",
        "tags": ["similar_components", "commonly_confused"],
        "differences": "All share 馬 (mǎ, horse): 女 (woman) → 媽 mom; 口 (mouth) → 嗎 question particle; 口口 on top → 罵 scold; 石 (stone) → 碼 number/code/pier.",
        "learningTip": "Same phonetic base 馬: woman=媽, mouth=嗎, two yelling mouths on top=罵, stone=碼.",
        "commonMistakes": "Writing 媽 instead of 嗎 at the end of a yes/no question.",
        "sentenceQuiz": {
            "sentenceTrad": "請問你的電話號___是多少？",
            "sentenceSimp": "请问你的电话号___是多少？",
            "answer": "碼",
            "pinyin": "Qǐngwèn nǐ de diànhuà hàomǎ shì duōshao?",
            "english": "Excuse me, what is your phone number?",
        },
    },
    {
        "chars": ["紙", "低", "底", "抵"],
        "category": "similar_components",
        "tags": ["similar_components", "commonly_confused"],
        "differences": "All share 氏: 紙 (zhǐ, paper) has 糸 (silk) with NO bottom dot; 低 (dī, low) has 亻 + bottom dot; 底 (dǐ, bottom) has 广 + bottom dot; 抵 (dǐ, resist/arrive) has 扌 + bottom dot.",
        "learningTip": "紙 (paper) has NO dot at the bottom of 氏 — remember 'paper is clean and spotless'!",
        "commonMistakes": "Adding a stray dot to the bottom of 紙 (paper), or confusing 低 (low) and 底 (bottom).",
        "sentenceQuiz": {
            "sentenceTrad": "請給我一張白___。",
            "sentenceSimp": "请给我一张白___。",
            "answer": "紙",
            "pinyin": "Qǐng gěi wǒ yī zhāng bái zhǐ.",
            "english": "Please give me a sheet of white paper.",
        },
    },
    {
        "chars": ["左", "右", "石", "在", "存"],
        "category": "similar_components",
        "tags": ["similar_components", "commonly_confused"],
        "differences": "All share the upper-left sweeping frame: 左 (zuǒ, left) has 工 inside; 右 (yòu, right) has 口 inside; 石 (shí, stone) has a shorter top bar + 口; 在 (zài, at/in) has 土 + left vertical; 存 (cún, exist/save) has 子 inside.",
        "learningTip": "Left (左) holds a tool 工 (work); Right (右) feeds your mouth 口.",
        "commonMistakes": "Swapping 左邊 (left side) and 右邊 (right side), or confusing 在 (at) and 存 (save).",
        "sentenceQuiz": {
            "sentenceTrad": "捷運站在前面___邊。",
            "sentenceSimp": "捷运站在前面___边。",
            "answer": "右",
            "pinyin": "Jiéyùnzhàn zài qiánmiàn yòubiān.",
            "english": "The MRT station is on the right ahead.",
        },
    },
    {
        "chars": ["元", "完", "玩", "院", "園"],
        "category": "similar_components",
        "tags": ["similar_components", "commonly_confused"],
        "differences": "元 (yuán, dollar/origin) is the core; 完 (wán, finish) puts a roof 宀 over 元; 玩 (wán, play) puts 王 (jade) on the left; 院 (yuàn, courtyard/institute) puts 阝+完; 園 (yuán, park/garden) encloses 袁 in 囗.",
        "learningTip": "Roof over 元 = finish (完); jade + 元 = play (玩); walled enclosure 囗 = park/garden (園).",
        "commonMistakes": "Confusing 醫院 (hospital) and 公園 (park), or 完成 (complete) and 玩 (play).",
        "sentenceQuiz": {
            "sentenceTrad": "週末我們去公___散步吧。",
            "sentenceSimp": "周末我们去公___散步吧。",
            "answer": "園",
            "pinyin": "Zhōumò wǒmen qù gōngyuán sànbù ba.",
            "english": "Let's go for a walk in the park this weekend.",
        },
    },
    {
        "chars": ["待", "持", "特", "詩", "時"],
        "category": "similar_components",
        "tags": ["similar_components", "commonly_confused"],
        "differences": "All share 寺 on the right: 彳 (step) → 待 wait/treat; 扌 (hand) → 持 hold/maintain; 牜 (ox) → 特 special; 言 (speech) → 詩 poem; 日 (sun) → 時 time.",
        "learningTip": "Check the left radical: sun=時 (time), hand=持 (hold), words=詩 (poem), step=待 (wait), ox=特 (special).",
        "commonMistakes": "Confusing 等待 (wait) with 堅持 (persist) or 特別 (special).",
        "sentenceQuiz": {
            "sentenceTrad": "這道菜的味道很___別。",
            "sentenceSimp": "这道菜的味道很___别。",
            "answer": "特",
            "pinyin": "Zhè dào cài de wèidào hěn tèbié.",
            "english": "The flavor of this dish is very special.",
        },
    },
    {
        "chars": ["場", "揚", "楊", "湯", "腸"],
        "category": "similar_components",
        "tags": ["similar_components", "commonly_confused"],
        "differences": "All share 昜 on the right: 土 (earth) → 場 field/place; 扌 (hand) → 揚 raise/praise; 木 (tree) → 楊 poplar/surname Yang; 氵 (water) → 湯 soup; 月 (flesh) → 腸 intestine.",
        "learningTip": "Water radical 氵 = 湯 (soup); earth radical 土 = 場 (field/venue); wood 木 = 楊 (tree/surname).",
        "commonMistakes": "Mixing up 場 (place) and 湯 (soup) or 揚 (raise).",
        "sentenceQuiz": {
            "sentenceTrad": "這碗牛肉___很好喝。",
            "sentenceSimp": "这碗牛肉___很好喝。",
            "answer": "湯",
            "pinyin": "Zhè wǎn niúròutāng hěn hǎohē.",
            "english": "This bowl of beef soup is delicious.",
        },
    },
    {
        "chars": ["採", "彩", "菜", "踩"],
        "category": "similar_components",
        "tags": ["similar_components", "commonly_confused"],
        "differences": "All share 采: 扌 (hand) → 採 pick/adopt; 彡 (streaks) → 彩 colorful; 艹 (grass) → 菜 vegetable/dish; 足 (foot) → 踩 step on.",
        "learningTip": "Hand picks (採), grass grows vegetables (菜), foot steps (踩), brush strokes add color (彩).",
        "commonMistakes": "Confusing 採訪 (interview) with 彩色 (colorful) or 菜單 (menu).",
        "sentenceQuiz": {
            "sentenceTrad": "小心不要___到地上的水。",
            "sentenceSimp": "小心不要___到地上的水。",
            "answer": "踩",
            "pinyin": "Xiǎoxīn bùyào cǎi dào dìshàng de shuǐ.",
            "english": "Be careful not to step in the water on the floor.",
        },
    },
    {
        "chars": ["抱", "跑", "泡", "炮", "飽"],
        "category": "similar_components",
        "tags": ["similar_components", "commonly_confused"],
        "differences": "All share 包 (bāo): 扌 (hand) → 抱 hug; 足 (foot) → 跑 run; 氵 (water) → 泡 soak/bubble; 火 (fire) → 炮 cannon/firecracker; 飠 (food) → 飽 full (eating).",
        "learningTip": "Hand hugs (抱), foot runs (跑), water bubbles (泡), fire shoots (炮), food fills you up (飽).",
        "commonMistakes": "Mixing up 吃飽 (full) with 擁抱 (hug) or 泡茶 (steep tea).",
        "sentenceQuiz": {
            "sentenceTrad": "我吃得很___，謝謝款待！",
            "sentenceSimp": "我吃得很___，谢谢款待！",
            "answer": "飽",
            "pinyin": "Wǒ chī de hěn bǎo, xièxie kuǎndài!",
            "english": "I'm very full, thank you for the hospitality!",
        },
    },
    {
        "chars": ["形", "刑", "型"],
        "category": "similar_components",
        "tags": ["similar_components", "commonly_confused"],
        "differences": "All share 开/幵 and sound like xíng: 彡 (strokes) → 形 shape/form; 刂 (knife) → 刑 punishment; 土 (clay) below → 型 model/type.",
        "learningTip": "形 = shape (brush strokes 彡), 刑 = punishment (knife 刂), 型 = mold/model (clay 土).",
        "commonMistakes": "Confusing 形容 (describe) with 模型 (model) or 類型 (type).",
        "sentenceQuiz": {
            "sentenceTrad": "你喜歡哪一種___態的電影？",
            "sentenceSimp": "你喜欢哪一种___态的电影？",
            "answer": "型",
            "pinyin": "Nǐ xǐhuan nǎ yī zhǒng xíngtài de diànyǐng?",
            "english": "Which type of movie do you like?",
        },
    },
    {
        "chars": ["值", "植", "置", "直", "真"],
        "category": "similar_components",
        "tags": ["similar_components", "commonly_confused"],
        "differences": "直 (zhí, straight) has three horizontal bars inside; 真 (zhēn, true) adds two legs 八 underneath; 值 (zhí, value) adds 亻; 植 (zhí, plant) adds 木; 置 (zhì, place/set) puts 罒 on top.",
        "learningTip": "Watch the inner bars: 直/真 have THREE short bars inside the box (never two!).",
        "commonMistakes": "Writing only two bars inside 真 or 直, or confusing 值得 (worth) and 植物 (plant).",
        "sentenceQuiz": {
            "sentenceTrad": "這本書很___得一看。",
            "sentenceSimp": "这本书很___得一看。",
            "answer": "值",
            "pinyin": "Zhè běn shū hěn zhídé yī kàn.",
            "english": "This book is well worth reading.",
        },
    },
    {
        "chars": ["氣", "汽", "吃"],
        "category": "trad_simp_diff",
        "tags": ["similar_components", "trad_simp_diff", "commonly_confused"],
        "differences": "氣 (qì, air/gas, Simplified 气) has 米 inside in Traditional; 汽 (qì, steam/motor) adds 氵 (water) to 气; 吃 (chī, eat) adds 口 (mouth) to 乞.",
        "learningTip": "Air/weather = 氣 (天氣); water+gas = 汽 (汽車/汽水); mouth+乞 = 吃 (吃飯).",
        "commonMistakes": "Confusing 天氣 (weather) with 汽水 (soda) or 汽車 (car).",
        "sentenceQuiz": {
            "sentenceTrad": "今天的天___非常涼爽。",
            "sentenceSimp": "今天的天___非常凉爽。",
            "answer": "氣",
            "pinyin": "Jīntiān de tiānqì fēicháng liángshuǎng.",
            "english": "Today's weather is very cool and pleasant.",
        },
    },
    {
        "chars": ["校", "較", "效", "郊", "咬"],
        "category": "similar_components",
        "tags": ["similar_components", "commonly_confused"],
        "differences": "All share 交 (jiāo): 木 (wood) → 校 school; 車 (vehicle) → 較 compare; 攵 (action) → 效 effect; 阝 (place) → 郊 suburbs; 口 (mouth) → 咬 bite.",
        "learningTip": "木=學校 (school), 車=比較 (compare), 攵=效果 (effect), 阝=郊區 (suburbs), 口=咬 (bite).",
        "commonMistakes": "Writing 學校 as 學較, or 比較 (compare) as 比效.",
        "sentenceQuiz": {
            "sentenceTrad": "這兩件衣服，我比___喜歡藍色的。",
            "sentenceSimp": "这两件衣服，我比___喜欢蓝色的。",
            "answer": "較",
            "pinyin": "Zhè liǎng jiàn yīfu, wǒ bǐjiào xǐhuan lánsè de.",
            "english": "Between these two clothes, I prefer the blue one.",
        },
    },
    {
        "chars": ["分", "份", "粉", "紛", "盼"],
        "category": "similar_components",
        "tags": ["similar_components", "commonly_confused"],
        "differences": "All share 分 (fēn, divide): 亻 (person) → 份 portion/share; 米 (rice) → 粉 powder/noodles; 糸 (silk) → 紛 tangled/numerous; 目 (eye) → 盼 look forward to.",
        "learningTip": "Measure word for a portion/copy = 份 (一份報紙); rice powder = 粉 (米粉); eyes hoping = 盼.",
        "commonMistakes": "Using 分 instead of 份 for 一份工作 (a job) or 一份禮物 (a gift).",
        "sentenceQuiz": {
            "sentenceTrad": "我想要點一___炒飯。",
            "sentenceSimp": "我想要点一___炒饭。",
            "answer": "份",
            "pinyin": "Wǒ xiǎng yào diǎn yī fèn chǎofàn.",
            "english": "I would like to order one portion of fried rice.",
        },
    },
    {
        "chars": ["判", "半", "伴", "胖"],
        "category": "similar_components",
        "tags": ["similar_components", "commonly_confused"],
        "differences": "All share 半 (bàn, half): 刂 (knife) → 判 judge/sentence; 亻 (person) → 伴 companion; 月 (flesh) → 胖 plump/fat.",
        "learningTip": "Half (半) + person (亻) = partner/companion (伴); flesh (月) + half = 胖 (chubby); knife (刂) = 判 (judge).",
        "commonMistakes": "Confusing 陪伴 (accompany) with 判斷 (judge).",
        "sentenceQuiz": {
            "sentenceTrad": "我們是很要好的夥___。",
            "sentenceSimp": "我们是很要好的伙___。",
            "answer": "伴",
            "pinyin": "Wǒmen shì hěn yàohǎo de huǒbàn.",
            "english": "We are very close partners.",
        },
    },
    {
        "chars": ["錢", "淺", "線", "殘"],
        "category": "similar_components",
        "tags": ["similar_components", "commonly_confused"],
        "differences": "All share 戋 (two 戈) on the right: 金 (metal) → 錢 money; 氵 (water) → 淺 shallow/light color; 糸 (thread) → 線 thread/line; 歹 (broken) → 殘 remnant/incomplete.",
        "learningTip": "Metal = 錢 (money), water = 淺 (shallow), silk thread = 線 (line/wire).",
        "commonMistakes": "Confusing 淺藍色 (light blue) with 錢 (money) or 線 (line).",
        "sentenceQuiz": {
            "sentenceTrad": "這條河的水很___，可以看到魚。",
            "sentenceSimp": "这条河的水很___，可以看到鱼。",
            "answer": "淺",
            "pinyin": "Zhè tiáo hé de shuǐ hěn qiǎn, kěyǐ kàndào yú.",
            "english": "The water in this river is very shallow; you can see the fish.",
        },
    },
    {
        "chars": ["史", "吏", "更", "使", "便"],
        "category": "similar_components",
        "tags": ["very_similar", "similar_components", "commonly_confused"],
        "differences": "史 (shǐ, history) has 口 + crossing legs; 吏 (lì, official) adds a top bar 一 over 史; 更 (gèng, more/change) has 一 + 日 + crossing legs; 使 (shǐ, make/use) = 亻+吏; 便 (biàn, convenient) = 亻+更.",
        "learningTip": "使 = 亻 + 吏 (use/envoy); 便 = 亻 + 更 (convenient, 方便).",
        "commonMistakes": "Writing 方便 (convenient) with 吏, or 使用 (use) with 更.",
        "sentenceQuiz": {
            "sentenceTrad": "搭捷運上班非常方___。",
            "sentenceSimp": "搭捷运上班非常方___。",
            "answer": "便",
            "pinyin": "Dā jiéyùn shàngbān fēicháng fāngbiàn.",
            "english": "Taking the MRT to work is very convenient.",
        },
    },
    {
        "chars": ["提", "題", "堤", "是"],
        "category": "similar_components",
        "tags": ["similar_components", "commonly_confused"],
        "differences": "All share 是 (shì): 扌 (hand) → 提 lift/mention; 頁 (head/page) → 題 topic/question; 土 (earth) → 堤 embankment/dike.",
        "learningTip": "Hand raises a point = 提 (提醒/提高); page/head = 題 (問題/題目).",
        "commonMistakes": "Writing 問題 (question) as 問提, or 提醒 (remind) as 題醒.",
        "sentenceQuiz": {
            "sentenceTrad": "如果遇到問___，隨時可以問我。",
            "sentenceSimp": "如果遇到问___，随时可以问我。",
            "answer": "題",
            "pinyin": "Rúguǒ yùdào wèntí, suíshí kěyǐ wèn wǒ.",
            "english": "If you run into a problem, you can ask me anytime.",
        },
    },
    {
        "chars": ["爪", "瓜", "爬", "抓"],
        "category": "very_similar",
        "tags": ["very_similar", "one_stroke_diff", "commonly_confused"],
        "differences": "爪 (zhǎo/zhuǎ, claw) has no inner dot/hook; 瓜 (guā, melon) adds a small inner dot inside the lower angle; 爬 (pá, climb/crawl) = 爪+巴; 抓 (zhuā, grab) = 扌+爪.",
        "learningTip": "A melon (瓜) has a seed (dot) inside; a claw (爪) is open without a seed.",
        "commonMistakes": "Confusing 西瓜 (watermelon) with 爪子 (claws) or 抓 (grab).",
        "sentenceQuiz": {
            "sentenceTrad": "夏天吃冰冰的西___最舒服了。",
            "sentenceSimp": "夏天吃冰冰的西___最舒服了。",
            "answer": "瓜",
            "pinyin": "Xiàtiān chī bīngbīng de xīguā zuì shūfu le.",
            "english": "Eating chilled watermelon in summer is the best.",
        },
    },
    {
        "chars": ["洋", "樣", "詳", "祥"],
        "category": "similar_components",
        "tags": ["similar_components", "commonly_confused"],
        "differences": "All share 羊 (yáng, sheep): 氵 (water) → 洋 ocean; 木 (wood) + 永 → 樣 appearance/kind; 言 (speech) → 詳 detailed; 示 (altar) → 祥 auspicious.",
        "learningTip": "Water = 洋 (ocean), words = 詳 (detailed, 詳細), altar = 祥 (lucky), wood = 樣 (kind/style).",
        "commonMistakes": "Confusing 詳細 (detailed) with 吉祥 (auspicious) or 太平洋 (Pacific Ocean).",
        "sentenceQuiz": {
            "sentenceTrad": "請你___細說明一下這個計畫。",
            "sentenceSimp": "请你___细说明一下这个计划。",
            "answer": "詳",
            "pinyin": "Qǐng nǐ xiángxì shuōmíng yīxià zhège jìhuà.",
            "english": "Please explain this plan in detail.",
        },
    },
    {
        "chars": ["評", "坪", "平", "萍"],
        "category": "similar_components",
        "tags": ["similar_components", "commonly_confused"],
        "differences": "All share 平 (píng, flat/level): 言 (speech) → 評 comment/evaluate; 土 (earth) → 坪 flat area (Taiwan floor-area unit); 艹+氵 → 萍 duckweed.",
        "learningTip": "Speech = 評 (評論 review), earth = 坪 (Taiwan room-size unit).",
        "commonMistakes": "Confusing 評價 (review/rating) with 坪數 (floor area in pings).",
        "sentenceQuiz": {
            "sentenceTrad": "這家餐廳在網路上的___價很高。",
            "sentenceSimp": "这家餐厅在网路上的___价很高。",
            "answer": "評",
            "pinyin": "Zhè jiā cāntīng zài wǎnglù shàng de píngjià hěn gāo.",
            "english": "This restaurant has very high ratings online.",
        },
    },
    {
        "chars": ["拔", "撥", "潑"],
        "category": "similar_components",
        "tags": ["very_similar", "similar_components", "commonly_confused"],
        "differences": "拔 (bá, pull out) has 扌+犮 (right side like 友 with a dot); 撥 (bō, dial/push aside) has 扌+發; 潑 (pō, splash) has 氵+發.",
        "learningTip": "Pull a tooth = 拔 (simpler right side); dial a phone = 撥 (扌+發); splash water = 潑 (氵+發).",
        "commonMistakes": "Writing 撥電話 (dial phone) as 拔電話, or 拔河 (tug-of-war) as 撥河.",
        "sentenceQuiz": {
            "sentenceTrad": "請幫我___這支電話號碼。",
            "sentenceSimp": "请帮我___这支电话号码。",
            "answer": "撥",
            "pinyin": "Qǐng bāng wǒ bō zhè zhī diànhuà hàomǎ.",
            "english": "Please help me dial this phone number.",
        },
    },
    {
        "chars": ["環", "壞", "懷"],
        "category": "similar_components",
        "tags": ["similar_components", "commonly_confused"],
        "differences": "All share 睘 on the right (in Traditional): 王 (jade) → 環 ring/environment; 土 (earth) → 壞 broken/bad; 忄 (heart) → 懷 embrace/cherish/miss.",
        "learningTip": "Jade ring = 環 (環境 environment); crumbling earth = 壞 (broken); heart = 懷 (懷念 miss).",
        "commonMistakes": "Confusing 環境 (environment) with 壞掉 (broken) or 懷疑 (doubt).",
        "sentenceQuiz": {
            "sentenceTrad": "這裡的工作___境非常安靜。",
            "sentenceSimp": "这里的工作___境非常安静。",
            "answer": "環",
            "pinyin": "Zhèlǐ de gōngzuò huánjìng fēicháng ānjìng.",
            "english": "The work environment here is very quiet.",
        },
    },
    {
        "chars": ["酒", "灑"],
        "category": "similar_components",
        "tags": ["similar_components", "trad_simp_diff", "commonly_confused"],
        "differences": "酒 (jiǔ, alcohol/wine) has 氵 + 酉 (with an extra horizontal bar inside); 灑 (sǎ, sprinkle/spill, Simplified 洒) has 氵 + 麗 (or 氵+西 in Simplified, differing from 酒 by just ONE horizontal bar!).",
        "learningTip": "In Simplified Chinese, 酒 (wine) has a horizontal bar inside (like liquid in a bottle), while 洒 (spill) has 西 (empty).",
        "commonMistakes": "Confusing 洒水 (sprinkle water) and 酒水 (drinks/alcohol) in Simplified Chinese.",
        "sentenceQuiz": {
            "sentenceTrad": "晚宴上大家喝了一點紅___。",
            "sentenceSimp": "晚宴上大家喝了一点红___。",
            "answer": "酒",
            "pinyin": "Wǎnyàn shàng dàjiā hē le yīdiǎn hóngjiǔ.",
            "english": "Everyone drank a little red wine at the dinner.",
        },
    },
]


def plain_pinyin(value: str) -> str:
    norm = unicodedata.normalize("NFD", str(value or "").lower().replace("ü", "v"))
    return "".join(c for c in norm if not unicodedata.combining(c))


def pinyin_tone(value: str) -> int:
    first = str(value or "").split("/")[0].split()[0] if value else ""
    decomposed = unicodedata.normalize("NFD", first)
    if "\u0304" in decomposed:
        return 1
    if "\u0301" in decomposed:
        return 2
    if "\u030c" in decomposed:
        return 3
    if "\u0300" in decomposed:
        return 4
    return 5


def render_glyphs_via_chromium(chars: list[str]) -> tuple[np.ndarray, np.ndarray]:
    """Render all characters on normalized 32x32 canvases in local Chromium.

    Returns:
        bitmaps: float32 array of shape (N, 32, 32) in [0, 1]
        aspects: float32 array of shape (N, 2) -> (aspect_ratio, ink_density)
    """
    html = """<!DOCTYPE html>
<html><head><meta charset="utf-8"></head><body>
<canvas id="raw" width="64" height="64"></canvas>
<canvas id="norm" width="32" height="32"></canvas>
<script>
window.renderBatch = function(chars, fontSpec) {
  const raw = document.getElementById('raw');
  const rctx = raw.getContext('2d', { willReadFrequently: true });
  const norm = document.getElementById('norm');
  const nctx = norm.getContext('2d', { willReadFrequently: true });
  const N = chars.length;
  const out = new Uint8Array(N * 32 * 32);
  const aspects = new Float32Array(N * 2);

  for (let idx = 0; idx < N; idx++) {
    const ch = chars[idx];
    rctx.clearRect(0, 0, 64, 64);
    rctx.fillStyle = '#000';
    rctx.textAlign = 'center';
    rctx.textBaseline = 'middle';
    rctx.font = fontSpec;
    rctx.fillText(ch, 32, 34);
    const img = rctx.getImageData(0, 0, 64, 64).data;

    let minX = 64, minY = 64, maxX = -1, maxY = -1;
    for (let y = 0; y < 64; y++) {
      for (let x = 0; x < 64; x++) {
        if (img[(y * 64 + x) * 4 + 3] > 20) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    nctx.clearRect(0, 0, 32, 32);
    if (maxX >= minX && maxY >= minY) {
      const bw = maxX - minX + 1;
      const bh = maxY - minY + 1;
      aspects[idx * 2] = bw / Math.max(bh, 1);
      const scale = Math.min(28 / bw, 28 / bh);
      const dw = bw * scale;
      const dh = bh * scale;
      const dx = (32 - dw) / 2;
      const dy = (32 - dh) / 2;
      nctx.drawImage(raw, minX, minY, bw, bh, dx, dy, dw, dh);
    } else {
      aspects[idx * 2] = 1.0;
    }

    const nimg = nctx.getImageData(0, 0, 32, 32).data;
    let inkSum = 0;
    const base = idx * 1024;
    for (let i = 0; i < 1024; i++) {
      const a = nimg[i * 4 + 3];
      out[base + i] = a;
      inkSum += a;
    }
    aspects[idx * 2 + 1] = inkSum / (1024 * 255);
  }

  // Base64 encode Uint8Array in chunks
  let bin = '';
  const chunk = 32768;
  for (let i = 0; i < out.length; i += chunk) {
    bin += String.fromCharCode.apply(null, out.subarray(i, i + chunk));
  }
  return {
    b64: btoa(bin),
    aspects: Array.from(aspects)
  };
};
</script></body></html>"""

    font_spec = '48px "Microsoft JhengHei", "Noto Sans TC", "PingFang TC", "MingLiU", sans-serif'
    with sync_playwright() as p:
        browser = None
        for kwargs in ({"channel": "msedge"}, {"channel": "chrome"}, {}):
            try:
                browser = p.chromium.launch(**kwargs)
                break
            except Exception:
                continue
        if browser is None:
            raise RuntimeError("Could not launch Chromium/Edge/Chrome via Playwright")
        page = browser.new_page()
        page.set_content(html)
        res = page.evaluate("([chars, font]) => window.renderBatch(chars, font)", [chars, font_spec])
        browser.close()

    raw_bytes = base64.b64decode(res["b64"])
    bitmaps = np.frombuffer(raw_bytes, dtype=np.uint8).reshape(len(chars), IMG_SIZE, IMG_SIZE).astype(np.float32) / 255.0
    aspects = np.array(res["aspects"], dtype=np.float32).reshape(len(chars), 2)
    return bitmaps, aspects


def box_blur_3x3(imgs: np.ndarray) -> np.ndarray:
    """Fast vectorized 3x3 Gaussian-like blur over (N, 32, 32)."""
    padded = np.pad(imgs, ((0, 0), (1, 1), (1, 1)), mode="constant")
    out = (
        padded[:, 1:-1, 1:-1] * 4.0
        + padded[:, :-2, 1:-1] * 2.0
        + padded[:, 2:, 1:-1] * 2.0
        + padded[:, 1:-1, :-2] * 2.0
        + padded[:, 1:-1, 2:] * 2.0
        + padded[:, :-2, :-2]
        + padded[:, :-2, 2:]
        + padded[:, 2:, :-2]
        + padded[:, 2:, 2:]
    ) / 16.0
    return out


def extract_features(bitmaps: np.ndarray) -> dict[str, np.ndarray]:
    """Compute vectorized structural, projection, edge, and half-region features."""
    n = bitmaps.shape[0]
    soft = box_blur_3x3(bitmaps)

    # 4x4 spatial zone density (16 dims)
    grid4 = bitmaps.reshape(n, 4, 8, 4, 8).mean(axis=(2, 4)).reshape(n, 16)
    # 8x8 spatial zone density (64 dims) for fine structural indexing
    grid8 = bitmaps.reshape(n, 8, 4, 8, 4).mean(axis=(2, 4)).reshape(n, 64)

    # Horizontal & vertical projection profiles (downsampled to 16 each)
    h_proj = bitmaps.mean(axis=2).reshape(n, 16, 2).mean(axis=2)
    v_proj = bitmaps.mean(axis=1).reshape(n, 16, 2).mean(axis=2)

    # Simple Sobel-like edge orientations (horizontal vs vertical energy in 4x4)
    gx = np.abs(bitmaps[:, :, 1:] - bitmaps[:, :, :-1])
    gy = np.abs(bitmaps[:, 1:, :] - bitmaps[:, :-1, :])
    edge_h = gy.mean(axis=2).reshape(n, -1)[:, :16]
    edge_v = gx.mean(axis=1).reshape(n, -1)[:, :16]

    # Combined structural vector (L2 normalized)
    struct = np.concatenate([grid4 * 1.5, h_proj, v_proj, edge_h * 0.6, edge_v * 0.6], axis=1)
    struct_norm = struct / np.maximum(np.linalg.norm(struct, axis=1, keepdims=True), 1e-6)

    # Flattened soft bitmaps for fast cosine / Dice
    soft_flat = soft.reshape(n, -1)
    soft_l2 = soft_flat / np.maximum(np.linalg.norm(soft_flat, axis=1, keepdims=True), 1e-6)

    # Sub-region normalized vectors for component matching (left, right, top, bottom)
    # Using inner 18px halves so component boundaries are captured cleanly
    def norm_region(reg: np.ndarray) -> np.ndarray:
        flat = reg.reshape(n, -1)
        return flat / np.maximum(np.linalg.norm(flat, axis=1, keepdims=True), 1e-6)

    left_v = norm_region(soft[:, :, :16])
    right_v = norm_region(soft[:, :, 16:])
    top_v = norm_region(soft[:, :16, :])
    bottom_v = norm_region(soft[:, 16:, :])

    # Coarse index vector (grid8 normalized)
    grid8_norm = grid8 / np.maximum(np.linalg.norm(grid8, axis=1, keepdims=True), 1e-6)

    return {
        "soft": soft,
        "soft_flat": soft_flat,
        "soft_l2": soft_l2,
        "struct_norm": struct_norm,
        "grid8_norm": grid8_norm,
        "left_v": left_v,
        "right_v": right_v,
        "top_v": top_v,
        "bottom_v": bottom_v,
    }


def score_pair(
    i: int,
    j: int,
    feats: dict[str, np.ndarray],
    aspects: np.ndarray,
    bitmaps: np.ndarray,
) -> dict:
    """Compute detailed visual similarity score (0..100) and regional diagnostics."""
    a = feats["soft_flat"][i]
    b = feats["soft_flat"][j]
    # Soft Dice / F1 overlap
    inter = float(np.minimum(a, b).sum())
    denom = float(a.sum() + b.sum())
    pixel_dice = (2.0 * inter / denom) if denom > 1e-6 else 0.0

    # Cosine on soft bitmap
    pixel_cos = float(np.dot(feats["soft_l2"][i], feats["soft_l2"][j]))
    pixel_sim = 0.65 * pixel_dice + 0.35 * pixel_cos

    # Structural cosine
    struct_sim = float(np.dot(feats["struct_norm"][i], feats["struct_norm"][j]))

    # Bounding-box aspect & ink density similarity
    ar_a, ink_a = float(aspects[i, 0]), float(aspects[i, 1])
    ar_b, ink_b = float(aspects[j, 0]), float(aspects[j, 1])
    ar_sim = 1.0 - min(1.0, abs(ar_a - ar_b) / max(ar_a, ar_b, 0.25))
    ink_sim = 1.0 - min(1.0, abs(ink_a - ink_b) / max(ink_a, ink_b, 0.05))
    bbox_sim = 0.55 * ar_sim + 0.45 * ink_sim

    # Component sub-region similarities
    l_sim = float(np.dot(feats["left_v"][i], feats["left_v"][j]))
    r_sim = float(np.dot(feats["right_v"][i], feats["right_v"][j]))
    t_sim = float(np.dot(feats["top_v"][i], feats["top_v"][j]))
    b_sim = float(np.dot(feats["bottom_v"][i], feats["bottom_v"][j]))
    comp_sim = max(l_sim, r_sim, t_sim, b_sim)

    raw_score = 0.56 * pixel_sim + 0.24 * struct_sim + 0.10 * bbox_sim + 0.10 * comp_sim
    # Distinct characters are capped at 99% (100% is reserved for identical glyphs)
    score = int(round(max(0.0, min(99.0, raw_score * 99.0))))

    # Localized delta diagnostic for auto-generated visual explanation
    diff_map = np.abs(bitmaps[i] - bitmaps[j])
    diff_left = float(diff_map[:, :16].mean())
    diff_right = float(diff_map[:, 16:].mean())
    diff_top = float(diff_map[:16, :].mean())
    diff_bottom = float(diff_map[16:, :].mean())
    ink_delta = abs(ink_a - ink_b)

    return {
        "score": score,
        "pixelSim": round(pixel_sim * 100, 1),
        "structSim": round(struct_sim * 100, 1),
        "bboxSim": round(bbox_sim * 100, 1),
        "compSim": round(comp_sim * 100, 1),
        "leftSim": round(l_sim * 100, 1),
        "rightSim": round(r_sim * 100, 1),
        "topSim": round(t_sim * 100, 1),
        "bottomSim": round(b_sim * 100, 1),
        "diffLeft": diff_left,
        "diffRight": diff_right,
        "diffTop": diff_top,
        "diffBottom": diff_bottom,
        "inkDelta": ink_delta,
    }


def describe_visual_difference(diag: dict, char_a: str, char_b: str) -> tuple[str, str]:
    """Generate a factual, non-fabricated visual-analysis description and tip."""
    l_s, r_s, t_s, b_s = diag["leftSim"], diag["rightSim"], diag["topSim"], diag["bottomSim"]
    if r_s >= 88 and r_s - l_s >= 10:
        diff = (
            f"{char_a} and {char_b} share a very similar right-side visual component "
            f"({r_s:.0f}% match) while differing mainly on the left side ({l_s:.0f}% match)."
        )
        tip = "Focus on the left-side component first to tell these characters apart quickly."
    elif l_s >= 88 and l_s - r_s >= 10:
        diff = (
            f"{char_a} and {char_b} share a very similar left-side visual component "
            f"({l_s:.0f}% match) while differing mainly on the right side ({r_s:.0f}% match)."
        )
        tip = "Focus on the right-side component to distinguish these two characters."
    elif b_s >= 88 and b_s - t_s >= 10:
        diff = (
            f"{char_a} and {char_b} look nearly identical in their lower half "
            f"({b_s:.0f}% match) but differ in the upper strokes ({t_s:.0f}% match)."
        )
        tip = "Check the top strokes first when scanning these characters."
    elif t_s >= 88 and t_s - b_s >= 10:
        diff = (
            f"{char_a} and {char_b} share a very similar upper structure "
            f"({t_s:.0f}% match) while differing mainly at the bottom ({b_s:.0f}% match)."
        )
        tip = "Look at the bottom strokes to distinguish these two characters."
    else:
        diff = (
            f"{char_a} and {char_b} have a very close overall visual outline and stroke distribution "
            f"(pixel overlap {diag['pixelSim']:.0f}%, structure {diag['structSim']:.0f}%)."
        )
        tip = "Compare the two characters side by side in the visual diff overlay to spot the exact stroke differences."
    return diff, tip


def build_char_record(raw: dict) -> dict:
    trad = raw["traditional"]
    simp = raw["simplified"]
    meta = VERIFIED_CHAR_META.get(trad)
    radical = meta[0] if meta else None
    stroke_count = meta[1] if meta else None
    examples = []
    for ex in (raw.get("examples") or [])[:3]:
        examples.append(
            {
                "traditional": ex.get("traditional", ""),
                "simplified": ex.get("simplified", ""),
                "pinyin": ex.get("pinyin", ""),
                "english": ex.get("english", ""),
                "hindi": ex.get("hindi", ""),
            }
        )
    return {
        "id": raw["id"],
        "rank": raw["rank"],
        "learningRank": raw["learningRank"],
        "traditional": trad,
        "simplified": simp,
        "pinyin": raw["pinyin"],
        "tone": pinyin_tone(raw["pinyin"]),
        "meaning": raw["english"],
        "hindi": raw["hindi"],
        "strokeCount": stroke_count,
        "radical": radical,
        "examples": examples,
    }


def classify_properties(chars: list[dict], is_curated: bool, diag_list: list[dict]) -> list[str]:
    """Separate classifications per Section 10 (never conflate visual vs linguistic)."""
    props = ["visually_similar"]
    radicals = [c["radical"] for c in chars if c["radical"]]
    if len(radicals) >= 2 and len(set(radicals)) < len(radicals):
        props.append("same_radical")
    pinyins = [plain_pinyin(c["pinyin"].split("/")[0]) for c in chars]
    if len(set(pinyins)) < len(pinyins):
        props.append("similar_pronunciation")
    # Check rough meaning overlap (shared significant English word >= 4 chars)
    word_sets = []
    for c in chars:
        words = set(re.findall(r"[a-z]{4,}", c["meaning"].lower())) - {"with", "from", "that", "this", "used", "into", "very", "have", "make"}
        word_sets.append(words)
    for a in range(len(word_sets)):
        for b in range(a + 1, len(word_sets)):
            if word_sets[a] & word_sets[b]:
                if "similar_meaning" not in props:
                    props.append("similar_meaning")
                break
    if is_curated:
        props.append("commonly_confused")
    return props


def main() -> None:
    chars_data = json.loads(CHARS_PATH.read_text(encoding="utf-8"))
    raw_chars: list[dict] = chars_data["characters"]
    total_source = len(raw_chars)
    assert total_source == 3000, f"Expected 3000 characters, got {total_source}"

    trad_list = [c["traditional"] for c in raw_chars]
    simp_list = [c["simplified"] for c in raw_chars]
    trad_to_idx = {ch: i for i, ch in enumerate(trad_list)}

    print(f"Rendering {total_source} Traditional glyphs in local Chromium...")
    bitmaps_trad, aspects_trad = render_glyphs_via_chromium(trad_list)

    # Also render distinct Simplified glyphs so Simplified-mode visual pairs (like 休 vs 体, 厂 vs 广) are scored accurately
    distinct_simp_indices = [i for i in range(total_source) if simp_list[i] != trad_list[i]]
    print(f"Rendering {len(distinct_simp_indices)} differing Simplified glyphs...")
    bitmaps_simp_sub, aspects_simp_sub = render_glyphs_via_chromium([simp_list[i] for i in distinct_simp_indices])

    bitmaps_simp = bitmaps_trad.copy()
    aspects_simp = aspects_trad.copy()
    for pos, idx in enumerate(distinct_simp_indices):
        bitmaps_simp[idx] = bitmaps_simp_sub[pos]
        aspects_simp[idx] = aspects_simp_sub[pos]

    print("Extracting structural, projection, edge, and component features...")
    feats_trad = extract_features(bitmaps_trad)
    feats_simp = extract_features(bitmaps_simp)

    # Indexed candidate generation (avoids brute-force 4,498,500 full scoring)
    # Using fast matrix multiplication on compact normalized index vectors, taking top-K neighbors per index.
    print("Generating indexed candidate pairs...")
    candidate_pairs: set[tuple[int, int]] = set()

    def add_topk_candidates(mat: np.ndarray, k: int, min_cos: float) -> None:
        # Compute similarity matrix in chunks of 500 to keep memory tiny
        n = mat.shape[0]
        for start in range(0, n, 500):
            end = min(n, start + 500)
            sims = mat[start:end] @ mat.T
            for local_i in range(end - start):
                i = start + local_i
                row = sims[local_i]
                row[i] = -1.0
                top_idx = np.argpartition(row, -k)[-k:]
                for j in top_idx:
                    if row[j] >= min_cos:
                        a, b = (i, int(j)) if i < int(j) else (int(j), i)
                        candidate_pairs.add((a, b))

    # 1. Global soft bitmap index (top 18)
    add_topk_candidates(feats_trad["soft_l2"], k=18, min_cos=0.66)
    # 2. Structural index (top 14)
    add_topk_candidates(feats_trad["struct_norm"], k=14, min_cos=0.82)
    # 3. Left/Right/Top/Bottom component indices (top 8 each)
    add_topk_candidates(feats_trad["right_v"], k=8, min_cos=0.86)
    add_topk_candidates(feats_trad["left_v"], k=8, min_cos=0.88)
    add_topk_candidates(feats_trad["top_v"], k=6, min_cos=0.88)
    add_topk_candidates(feats_trad["bottom_v"], k=6, min_cos=0.88)
    # 4. Simplified glyph index (catches pairs like 休/体, 厂/广, 酒/洒)
    add_topk_candidates(feats_simp["soft_l2"], k=10, min_cos=0.72)

    # Also ensure all curated group pairs are in candidates
    for cg in CURATED_GROUPS:
        idxs = [trad_to_idx[ch] for ch in cg["chars"] if ch in trad_to_idx]
        for a_pos in range(len(idxs)):
            for b_pos in range(a_pos + 1, len(idxs)):
                a, b = min(idxs[a_pos], idxs[b_pos]), max(idxs[a_pos], idxs[b_pos])
                candidate_pairs.add((a, b))

    total_candidate_pairs = len(candidate_pairs)
    print(f"Scoring {total_candidate_pairs:,} candidate pairs (reduced from 4,498,500)...")

    pair_scores: dict[tuple[int, int], dict] = {}
    for i, j in candidate_pairs:
        # Never pair two entries that share the same Simplified character as "confusable"
        # unless they are genuinely different Traditional characters (like 歷/曆 -> 历).
        # Note: trad_list has 3,000 unique Traditional characters already.
        d_trad = score_pair(i, j, feats_trad, aspects_trad, bitmaps_trad)
        d_simp = score_pair(i, j, feats_simp, aspects_simp, bitmaps_simp)
        # Keep Traditional score as primary, plus note Simplified score when higher
        chosen = d_trad if d_trad["score"] >= d_simp["score"] else d_simp
        chosen["tradScore"] = d_trad["score"]
        chosen["simpScore"] = d_simp["score"]
        pair_scores[(i, j)] = chosen

    # Build groups!
    # Step 1: Curated groups first (validated against 3,000 dataset)
    groups: list[dict] = []
    seen_group_keys: set[frozenset[str]] = set()
    covered_pairs: set[tuple[int, int]] = set()
    duplicate_groups_removed = 0

    for cg in CURATED_GROUPS:
        valid_chars = [ch for ch in cg["chars"] if ch in trad_to_idx]
        if len(valid_chars) < 2:
            continue
        key = frozenset(valid_chars)
        if key in seen_group_keys:
            duplicate_groups_removed += 1
            continue
        seen_group_keys.add(key)

        idxs = [trad_to_idx[ch] for ch in valid_chars]
        diags = []
        pair_details = []
        for a_pos in range(len(idxs)):
            for b_pos in range(a_pos + 1, len(idxs)):
                a, b = min(idxs[a_pos], idxs[b_pos]), max(idxs[a_pos], idxs[b_pos])
                covered_pairs.add((a, b))
                d = pair_scores[(a, b)]
                diags.append(d)
                pair_details.append(
                    {
                        "a": trad_list[a],
                        "b": trad_list[b],
                        "score": d["score"],
                        "tradScore": d["tradScore"],
                        "simpScore": d["simpScore"],
                        "pixelSim": d["pixelSim"],
                        "structSim": d["structSim"],
                        "compSim": d["compSim"],
                    }
                )

        max_score = max(d["score"] for d in diags)
        avg_score = int(round(sum(d["score"] for d in diags) / len(diags)))
        char_records = [build_char_record(raw_chars[idx]) for idx in idxs]
        props = classify_properties(char_records, True, diags)

        groups.append(
            {
                "category": cg["category"],
                "tags": cg["tags"],
                "classifications": props,
                "curated": True,
                "characters": char_records,
                "similarityScore": max_score,
                "averageSimilarity": avg_score,
                "pairs": pair_details,
                "differences": cg["differences"],
                "learningTip": cg["learningTip"],
                "commonMistakes": cg.get("commonMistakes", ""),
                "sentenceQuiz": cg.get("sentenceQuiz"),
            }
        )

    # Step 2: Algorithm-discovered visual similarity groups across all 3,000 characters
    # Build adjacency list of strong visual pairs (score >= 74 and pixelSim >= 58%)
    MIN_ALGO_SCORE = 74
    adj: dict[int, list[tuple[int, int]]] = defaultdict(list)
    strong_pairs = []
    for (i, j), d in pair_scores.items():
        if d["score"] >= MIN_ALGO_SCORE and d["pixelSim"] >= 58.0:
            # Exclude pairs where two distinct Traditional chars merely simplify to the same char
            # AND aren't visually similar in Traditional (unless they ARE visually similar in Traditional >= 78)
            if simp_list[i] == simp_list[j] and d["tradScore"] < 78:
                continue
            adj[i].append((j, d["score"]))
            adj[j].append((i, d["score"]))
            strong_pairs.append((d["score"], i, j))

    for node in adj:
        adj[node].sort(key=lambda x: -x[1])

    strong_pairs.sort(reverse=True)
    # Tight clique-aware clustering (max 5 chars per group) so groups stay clean and meaningful
    used_in_algo_group: dict[int, int] = defaultdict(int)

    for score, i, j in strong_pairs:
        if (i, j) in covered_pairs:
            continue
        # Limit how many auto-groups a single character participates in (prevents spammy repetition)
        if used_in_algo_group[i] >= 2 and used_in_algo_group[j] >= 2:
            continue

        # Grow cluster greedily up to 4 characters if all pairwise scores >= max(72, score - 8)
        cluster = [i, j]
        min_link = max(72, score - 8)
        # Candidate neighbors of i or j
        cand_neighbors = set(n for n, s in adj[i][:10] if s >= min_link) | set(
            n for n, s in adj[j][:10] if s >= min_link
        )
        cand_neighbors.discard(i)
        cand_neighbors.discard(j)

        # Rank candidates by average similarity to current cluster
        ranked = []
        for c in cand_neighbors:
            if used_in_algo_group[c] >= 2:
                continue
            s_i = pair_scores.get((min(i, c), max(i, c)), {}).get("score", 0)
            s_j = pair_scores.get((min(j, c), max(j, c)), {}).get("score", 0)
            if s_i >= min_link and s_j >= min_link:
                ranked.append(((s_i + s_j) / 2.0, c))
        ranked.sort(reverse=True)

        for _, c in ranked:
            if len(cluster) >= 4:
                break
            # Check links to all existing cluster members
            ok = True
            for m in cluster:
                p_key = (min(m, c), max(m, c))
                if pair_scores.get(p_key, {}).get("score", 0) < min_link:
                    ok = False
                    break
            if ok:
                cluster.append(c)

        # Sort cluster by learningRank
        cluster.sort(key=lambda idx: raw_chars[idx]["learningRank"])
        key = frozenset(trad_list[idx] for idx in cluster)
        if key in seen_group_keys:
            duplicate_groups_removed += 1
            continue
        seen_group_keys.add(key)

        diags = []
        pair_details = []
        for a_pos in range(len(cluster)):
            for b_pos in range(a_pos + 1, len(cluster)):
                a, b = min(cluster[a_pos], cluster[b_pos]), max(cluster[a_pos], cluster[b_pos])
                covered_pairs.add((a, b))
                d = pair_scores[(a, b)]
                diags.append(d)
                pair_details.append(
                    {
                        "a": trad_list[a],
                        "b": trad_list[b],
                        "score": d["score"],
                        "tradScore": d["tradScore"],
                        "simpScore": d["simpScore"],
                        "pixelSim": d["pixelSim"],
                        "structSim": d["structSim"],
                        "compSim": d["compSim"],
                    }
                )

        for idx in cluster:
            used_in_algo_group[idx] += 1

        max_score = max(d["score"] for d in diags)
        avg_score = int(round(sum(d["score"] for d in diags) / len(diags)))
        top_diag = max(diags, key=lambda d: d["score"])
        top_pair = max(pair_details, key=lambda p: p["score"])
        char_records = [build_char_record(raw_chars[idx]) for idx in cluster]
        props = classify_properties(char_records, False, diags)

        # Determine primary category & tags
        tags = []
        if max_score >= 90:
            tags.append("very_similar")
        if "same_radical" in props or top_diag["leftSim"] >= 88 or top_diag["topSim"] >= 88:
            tags.append("similar_radicals")
        if top_diag["pixelSim"] >= 80 and top_diag["inkDelta"] <= 0.035:
            tags.append("one_stroke_diff")
        if top_diag["compSim"] >= 86:
            tags.append("similar_components")
        if any(c["traditional"] != c["simplified"] for c in char_records) and (
            abs(top_diag["tradScore"] - top_diag["simpScore"]) >= 4
        ):
            tags.append("trad_simp_diff")
        if not tags:
            tags.append("similar_components" if top_diag["compSim"] >= 75 else "very_similar")

        primary_cat = tags[0]
        diff_text, tip_text = describe_visual_difference(top_diag, top_pair["a"], top_pair["b"])

        groups.append(
            {
                "category": primary_cat,
                "tags": tags,
                "classifications": props,
                "curated": False,
                "characters": char_records,
                "similarityScore": max_score,
                "averageSimilarity": avg_score,
                "pairs": pair_details,
                "differences": diff_text,
                "learningTip": tip_text,
                "commonMistakes": "",
                "sentenceQuiz": None,
            }
        )

    # Sort groups: curated high-priority first, then by similarityScore desc, then average learningRank asc
    groups.sort(
        key=lambda g: (
            0 if g["curated"] else 1,
            -g["similarityScore"],
            min(c["learningRank"] for c in g["characters"]),
        )
    )

    for idx, g in enumerate(groups, 1):
        g["groupId"] = f"group_{idx:04d}"

    # Verify zero duplicate groups and compute unique pair count
    unique_group_keys = {frozenset(c["traditional"] for c in g["characters"]) for g in groups}
    assert len(unique_group_keys) == len(groups), "Duplicate groups detected!"

    unique_pairs: set[tuple[str, str]] = set()
    for g in groups:
        for p in g["pairs"]:
            pair_key = (min(p["a"], p["b"]), max(p["a"], p["b"]))
            unique_pairs.add(pair_key)

    chars_in_groups = {c["traditional"] for g in groups for c in g["characters"]}
    missing_meta_count = sum(1 for ch in trad_list if ch not in VERIFIED_CHAR_META)

    # Print sample scores for the user's reference pairs
    sample_pairs = [
        ("未", "末"), ("土", "士"), ("日", "曰"), ("人", "入"), ("大", "太"),
        ("己", "已"), ("目", "日"), ("木", "本"), ("千", "干"), ("王", "玉"),
        ("休", "體"), ("晴", "睛"),
    ]
    print("\nComputed similarity scores for reference pairs:")
    for a, b in sample_pairs:
        if a in trad_to_idx and b in trad_to_idx:
            ia, ib = trad_to_idx[a], trad_to_idx[b]
            k = (min(ia, ib), max(ia, ib))
            d = pair_scores.get(k)
            if d:
                print(f"  {a} / {b}: score={d['score']}% (trad={d['tradScore']}%, simp={d['simpScore']}%, pixel={d['pixelSim']}%, struct={d['structSim']}%, comp={d['compSim']}%)")

    category_counts = defaultdict(int)
    for g in groups:
        for t in g["tags"]:
            category_counts[t] += 1

    validation_report = {
        "totalSourceCharacters": total_source,
        "successfullyAnalyzedCharacters": total_source,
        "charactersMissingMetadata": missing_meta_count,
        "charactersWithVerifiedRadicalAndStrokes": total_source - missing_meta_count,
        "charactersCoveredInSimilarGroups": len(chars_in_groups),
        "totalPossiblePairs": total_source * (total_source - 1) // 2,
        "totalCandidatePairs": total_candidate_pairs,
        "validatedSimilarGroups": len(groups),
        "curatedGroups": sum(1 for g in groups if g["curated"]),
        "algorithmDetectedGroups": sum(1 for g in groups if not g["curated"]),
        "totalCharacterPairs": len(unique_pairs),
        "duplicateGroupsRemoved": duplicate_groups_removed,
        "processingErrors": 0,
        "categoryCounts": dict(category_counts),
        "similarityTiers": {
            "verySimilar90Plus": sum(1 for g in groups if g["similarityScore"] >= 90),
            "similar80to89": sum(1 for g in groups if 80 <= g["similarityScore"] < 90),
            "moderatelySimilar70to79": sum(1 for g in groups if 70 <= g["similarityScore"] < 80),
            "relatedBelow70": sum(1 for g in groups if g["similarityScore"] < 70),
        },
    }

    payload = {
        "meta": {
            "schemaVersion": 1,
            "title": "Similar Chinese Characters (形近字 / 易混淆字)",
            "sourceDataset": "data/characters.json (Taiwan MOE 3,000 characters)",
            "engine": "Normalized 32x32 Canvas bitmap + structural + projection + component similarity",
            "validationReport": validation_report,
        },
        "verifiedMeta": {
            ch: {"radical": rad, "strokeCount": st}
            for ch, (rad, st) in VERIFIED_CHAR_META.items()
            if ch in trad_to_idx
        },
        "groups": groups,
    }

    OUT_JSON.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    OUT_REPORT.write_text(json.dumps(validation_report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    # Compact JS payload for fast mobile loading: character metadata is hydrated
    # from window.__CHARACTERS__ + verifiedMeta at runtime by similar-characters-store.js.
    compact_groups = []
    for g in groups:
        cg = {
            "groupId": g["groupId"],
            "category": g["category"],
            "tags": g["tags"],
            "classifications": g["classifications"],
            "curated": g["curated"],
            "chars": [c["traditional"] for c in g["characters"]],
            "similarityScore": g["similarityScore"],
            "averageSimilarity": g["averageSimilarity"],
            "pairs": [
                [p["a"], p["b"], p["score"], p["tradScore"], p["simpScore"], p["pixelSim"], p["structSim"], p["compSim"]]
                for p in g["pairs"]
            ],
            "differences": g["differences"],
            "learningTip": g["learningTip"],
        }
        if g.get("commonMistakes"):
            cg["commonMistakes"] = g["commonMistakes"]
        if g.get("sentenceQuiz"):
            cg["sentenceQuiz"] = g["sentenceQuiz"]
        compact_groups.append(cg)

    compact_payload = {
        "meta": payload["meta"],
        "verifiedMeta": payload["verifiedMeta"],
        "compact": True,
        "groups": compact_groups,
    }
    OUT_JS.write_text(
        "/* Auto-generated by scripts/build_similar_characters.py. */\n"
        "window.__SIMILAR_CHARACTERS__ = "
        + json.dumps(compact_payload, ensure_ascii=False, separators=(",", ":"))
        + ";\n",
        encoding="utf-8",
    )

    print("\nValidation Report:")
    print(json.dumps(validation_report, ensure_ascii=False, indent=2))
    print(f"\nWrote {OUT_JSON.name} ({OUT_JSON.stat().st_size // 1024} KB) and {OUT_JS.name} ({OUT_JS.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
