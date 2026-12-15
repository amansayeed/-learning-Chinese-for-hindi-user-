# -*- coding: utf-8 -*-
"""Build data/chinese-measure-words.json and data/chinese-measure-words.js."""
from __future__ import annotations

import json
import re
from pathlib import Path

from _mw_data_1 import ENTRIES_PART_1
from _mw_data_2 import ENTRIES_PART_2

ROOT = Path(__file__).resolve().parents[1]
JSON_OUT = ROOT / "data" / "chinese-measure-words.json"
JS_OUT = ROOT / "data" / "chinese-measure-words.js"

DEVANAGARI_RE = re.compile(r"[\u0900-\u097f]")
TONE_MARK_RE = re.compile(r"[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]")

CATEGORIES = [
    {"id": "people", "label": "People", "zhTrad": "人", "zhSimp": "人", "icon": "👤"},
    {"id": "animals", "label": "Animals", "zhTrad": "動物", "zhSimp": "动物", "icon": "🐾"},
    {"id": "books", "label": "Books and documents", "zhTrad": "書籍與文件", "zhSimp": "书籍与文件", "icon": "📚"},
    {"id": "food", "label": "Food and drinks", "zhTrad": "飲食", "zhSimp": "饮食", "icon": "🍜"},
    {"id": "vehicles", "label": "Vehicles and machines", "zhTrad": "交通與機器", "zhSimp": "交通与机器", "icon": "🚗"},
    {"id": "clothing", "label": "Clothing and accessories", "zhTrad": "服飾與配件", "zhSimp": "服饰与配件", "icon": "👕"},
    {"id": "furniture", "label": "Furniture and household objects", "zhTrad": "家具與日用品", "zhSimp": "家具与日用品", "icon": "🪑"},
    {"id": "buildings", "label": "Buildings and locations", "zhTrad": "建築與場所", "zhSimp": "建筑与场所", "icon": "🏢"},
    {"id": "nature", "label": "Nature and plants", "zhTrad": "自然與植物", "zhSimp": "自然与植物", "icon": "🌿"},
    {"id": "events", "label": "Events and activities", "zhTrad": "活動與事件", "zhSimp": "活动与事件", "icon": "🎭"},
    {"id": "time", "label": "Time and frequency", "zhTrad": "時間與次數", "zhSimp": "时间与次数", "icon": "⏱️"},
    {"id": "abstract", "label": "Abstract concepts and business", "zhTrad": "抽象概念與商務", "zhSimp": "抽象概念与商务", "icon": "💼"},
]

COMPARISONS = [
    {
        "id": "cmp_ge_wei",
        "ids": ["mw_001", "mw_002"],
        "title": "個 / 个 vs 位",
        "summary": "Both count people, but 位 shows politeness and respect.",
        "points": [
            {"id": "mw_001", "text": "個 (gè): General, casual counter for people and everyday objects (一個朋友)."},
            {"id": "mw_002", "text": "位 (wèi): Polite, respectful counter for teachers, guests, customers, and elders (一位老師)."},
        ],
    },
    {
        "id": "cmp_zhang_ben",
        "ids": ["mw_004", "mw_003"],
        "title": "張 / 张 vs 本",
        "summary": "Flat loose sheets vs bound volumes.",
        "points": [
            {"id": "mw_004", "text": "張 (zhāng): Flat objects and surfaces — paper, tickets, photos, tables, beds (一張紙)."},
            {"id": "mw_003", "text": "本 (běn): Bound volumes — books, notebooks, magazines, dictionaries (一本書)."},
        ],
    },
    {
        "id": "cmp_zhi_tiao",
        "ids": ["mw_005", "mw_006"],
        "title": "隻 / 只 vs 條 / 条",
        "summary": "General animals vs long, slender animals and objects.",
        "points": [
            {"id": "mw_005", "text": "隻 (zhī): Commonly used for cats, dogs, birds, and one of a pair (一隻貓, 一隻鳥)."},
            {"id": "mw_006", "text": "條 (tiáo): Used for fish, snakes, rivers, roads, and trousers (一條魚, 一條路)."},
        ],
    },
    {
        "id": "cmp_shuang_dui",
        "ids": ["mw_015", "mw_016"],
        "title": "雙 / 双 vs 對 / 对",
        "summary": "Two ways to say 'a pair'.",
        "points": [
            {"id": "mw_015", "text": "雙 (shuāng): Functional symmetric pairs — shoes, socks, chopsticks, hands (一雙鞋)."},
            {"id": "mw_016", "text": "對 (duì): Couples, twins, and matched decorative pairs — earrings, vases (一對夫妻)."},
        ],
    },
    {
        "id": "cmp_ci_bian",
        "ids": ["mw_026", "mw_027"],
        "title": "次 vs 遍",
        "summary": "Counting occurrences vs completing from start to finish.",
        "points": [
            {"id": "mw_026", "text": "次 (cì): Simply counts how many times an action happens (去過三次)."},
            {"id": "mw_027", "text": "遍 (biàn): Emphasizes doing something thoroughly from beginning to end (看一遍)."},
        ],
    },
    {
        "id": "cmp_tai_bu",
        "ids": ["mw_009", "mw_010"],
        "title": "臺 / 台 vs 部",
        "summary": "Appliances and computers vs movies, dramas, and phones.",
        "points": [
            {"id": "mw_009", "text": "臺/台 (tái): Everyday machines and appliances — computers, TVs, air conditioners (一台電腦)."},
            {"id": "mw_010", "text": "部 (bù): Movies, TV dramas, major literary works, mobile phones, elevators (一部電影)."},
        ],
    },
    {
        "id": "cmp_jian_jia_suo",
        "ids": ["mw_021", "mw_022", "mw_023"],
        "title": "間 / 间 vs 家 vs 所",
        "summary": "Rooms, shops/businesses, and public institutions.",
        "points": [
            {"id": "mw_021", "text": "間 (jiān): Individual rooms and enclosed spaces (一間教室, 兩間臥室)."},
            {"id": "mw_022", "text": "家 (jiā): Families, restaurants, shops, hotels, and companies (一家餐廳)."},
            {"id": "mw_023", "text": "所 (suǒ): Schools, universities, hospitals, and institutes (一所大學)."},
        ],
    },
    {
        "id": "cmp_ke_ke",
        "ids": ["mw_019", "mw_045"],
        "title": "棵 vs 顆 / 颗",
        "summary": "Same Pinyin (kē), very different meanings!",
        "points": [
            {"id": "mw_019", "text": "棵 (kē, wood radical 木): Trees and rooted plants (一棵樹)."},
            {"id": "mw_045", "text": "顆 (kē, 頁 radical): Small round objects — stars, pearls, teeth, pills, hearts (一顆星星)."},
        ],
    },
    {
        "id": "cmp_ke_duo",
        "ids": ["mw_019", "mw_020"],
        "title": "棵 vs 朵",
        "summary": "Whole rooted plants vs individual blossoms.",
        "points": [
            {"id": "mw_019", "text": "棵 (kē): Whole trees and rooted plants (一棵櫻花樹)."},
            {"id": "mw_020", "text": "朵 (duǒ): Individual flowers, roses, and fluffy clouds (一朵花, 一朵白雲)."},
        ],
    },
    {
        "id": "cmp_wan_pan",
        "ids": ["mw_013", "mw_014"],
        "title": "碗 vs 盤 / 盘",
        "summary": "Deep bowls vs flat plates.",
        "points": [
            {"id": "mw_013", "text": "碗 (wǎn): Deep bowls for rice, noodles, soup, and porridge (一碗牛肉麵)."},
            {"id": "mw_014", "text": "盤 (pán): Flat plates for stir-fries, dumplings, fruit, and salad (一盤水餃)."},
        ],
    },
    {
        "id": "cmp_bei_ping",
        "ids": ["mw_011", "mw_012"],
        "title": "杯 vs 瓶",
        "summary": "Open cups/glasses vs sealed bottles.",
        "points": [
            {"id": "mw_011", "text": "杯 (bēi): Drinks served in a cup or glass — coffee, tea, juice (一杯咖啡)."},
            {"id": "mw_012", "text": "瓶 (píng): Bottled liquids — mineral water, soda, milk, sauces (一瓶水)."},
        ],
    },
    {
        "id": "cmp_zhi_gen",
        "ids": ["mw_042", "mw_043"],
        "title": "支 vs 根",
        "summary": "Crafted stick-like items vs slender rod/strand items.",
        "points": [
            {"id": "mw_042", "text": "支 (zhī): Pens, pencils, microphones, sports teams (一支筆)."},
            {"id": "mw_043", "text": "根 (gēn): Bananas, candles, ropes, hair, drinking straws (一根香蕉)."},
        ],
    },
    {
        "id": "cmp_chang_zhen",
        "ids": ["mw_028", "mw_046"],
        "title": "場 / 场 vs 陣 / 阵",
        "summary": "Full events or storms vs brief sudden bursts.",
        "points": [
            {"id": "mw_028", "text": "場 (chǎng): Scheduled events, games, concerts, or sustained rain (一場比賽)."},
            {"id": "mw_046", "text": "陣 (zhèn): Short bursts of wind, rain, applause, or laughter (一陣風)."},
        ],
    },
    {
        "id": "cmp_ba_ba",
        "ids": ["mw_017", "mw_018"],
        "title": "把 (Handled) vs 把 (Handful)",
        "summary": "Two key meanings of the same measure word 把 (bǎ).",
        "points": [
            {"id": "mw_017", "text": "把 (handled objects): Umbrellas, chairs, keys, scissors, guitars (一把傘, 一把椅子)."},
            {"id": "mw_018", "text": "把 (handful/bunch): Rice, leafy greens, peanuts, salt, green onions (一把米, 兩把青菜)."},
        ],
    },
]

LEVEL_WEIGHT = {
    "Novice 1": 100,
    "Novice 2": 92,
    "Level 1": 85,
    "Level 2": 75,
    "Level 3": 65,
    "Level 4": 55,
    "Level 5": 45,
}


def validate(entries: list[dict]) -> None:
    cat_ids = {c["id"] for c in CATEGORIES}
    ids_seen: set[str] = set()
    by_cat: dict[str, int] = {cid: 0 for cid in cat_ids}

    for entry in entries:
        mw_id = entry["id"]
        assert mw_id not in ids_seen, f"Duplicate id: {mw_id}"
        ids_seen.add(mw_id)
        for field in (
            "traditional",
            "simplified",
            "pinyin",
            "meaning",
            "hindi",
            "category",
            "usage",
        ):
            assert entry.get(field), f"{mw_id} missing {field}"
        assert entry["category"] in cat_ids, f"{mw_id} invalid category {entry['category']}"
        by_cat[entry["category"]] += 1
        assert TONE_MARK_RE.search(entry["pinyin"]), f"{mw_id} pinyin lacks tone mark: {entry['pinyin']}"
        assert DEVANAGARI_RE.search(entry["hindi"]), f"{mw_id} hindi lacks Devanagari: {entry['hindi']}"
        assert len(entry.get("nounCategories", [])) >= 3, f"{mw_id} needs >=3 nounCategories"
        assert len(entry.get("examples", [])) >= 5, f"{mw_id} needs >=5 example phrases"
        assert len(entry.get("sentences", [])) >= 5, f"{mw_id} needs >=5 example sentences"
        for item in entry["examples"] + entry["sentences"]:
            for k in ("traditional", "simplified", "pinyin", "english", "hindi"):
                assert item.get(k), f"{mw_id} example/sentence missing {k}"
        assert len(entry.get("commonMistakes", [])) >= 1, f"{mw_id} needs commonMistakes"
        assert len(entry.get("relatedWords", [])) >= 1, f"{mw_id} needs relatedWords"

    for cid, count in by_cat.items():
        assert count >= 3, f"Category {cid} has only {count} entries (need >=3)"

    for cmp_item in COMPARISONS:
        for ref_id in cmp_item["ids"]:
            assert ref_id in ids_seen, f"Comparison {cmp_item['id']} references unknown {ref_id}"


def enrich_weights(entries: list[dict]) -> list[dict]:
    enriched = []
    for index, entry in enumerate(entries, start=1):
        copy = dict(entry)
        base = LEVEL_WEIGHT.get(copy.get("tocflLevel", "Level 2"), 70)
        if copy.get("ccccLevel") in ("Sprouting", "Growing", "Thriving"):
            base += 5
        copy["frequencyWeight"] = min(100, base)
        copy["order"] = index
        enriched.append(copy)
    return enriched


def main() -> None:
    entries = enrich_weights(ENTRIES_PART_1 + ENTRIES_PART_2)
    validate(entries)
    payload = {
        "meta": {
            "title": "Chinese Measure Words (中文量詞 / 中文量词)",
            "count": len(entries),
            "categoryCount": len(CATEGORIES),
            "comparisonCount": len(COMPARISONS),
            "source": "Curated core measure words + TOCFL & CCCC weighted vocabulary",
        },
        "categories": CATEGORIES,
        "comparisons": COMPARISONS,
        "measureWords": entries,
    }
    json_text = json.dumps(payload, ensure_ascii=False, indent=2) + "\n"
    JSON_OUT.write_text(json_text, encoding="utf-8")
    JS_OUT.write_text(
        "window.__MEASURE_WORDS__ = " + json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + ";\n",
        encoding="utf-8",
    )
    print(f"Wrote {JSON_OUT.relative_to(ROOT)} ({len(entries)} measure words, {len(CATEGORIES)} categories)")
    print(f"Wrote {JS_OUT.relative_to(ROOT)} ({JS_OUT.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
