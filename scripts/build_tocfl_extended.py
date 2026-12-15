# -*- coding: utf-8 -*-
"""Build verified TOCFL Extended dataset from official TOCFL 14,425 workbook + CC-CEDICT."""
from __future__ import annotations

import glob
import json
import re
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path

import openpyxl

from category_taxonomy import apply_taxonomy_to_payload, write_dataset

ROOT = Path(__file__).resolve().parents[1]
WORKBOOK = ROOT / "data" / "source" / "TOCFL_14425_word_list.xlsx"
CEDICT = ROOT / "data" / "external" / "cedict_ts.u8"
TOCFL_8000 = ROOT / "data" / "tocfl-8000.json"
TOCFL_CCCC = ROOT / "data" / "tocfl-cccc.json"
OUT_JSON = ROOT / "data" / "tocfl-extended.json"
OUT_JS = ROOT / "data" / "tocfl-extended.js"

CEDICT_RE = re.compile(r"^(\S+)\s+(\S+)\s+\[([^\]]+)\]\s+/(.+)/\s*$")
ZHUYIN_PAREN_RE = re.compile(r"\([^)]*[\u3100-\u312F\u02D9\uf8f8][^)]*\)")
CEDICT_BRACKET_RE = re.compile(r"\s*\[[a-zA-Z0-9\s]+\]")
CEDICT_PIPE_RE = re.compile(r"([\u3400-\u9fff]+)\|[\u3400-\u9fff]+")

TONE_VOWELS = {
    "a": "āáǎàa",
    "e": "ēéěèe",
    "i": "īíǐìi",
    "o": "ōóǒòo",
    "u": "ūúǔùu",
    "ü": "ǖǘǚǜü",
}

LEVEL_MAP = {
    "第1級": ("level-1", "Level 1", "TOCFL Level 1 (入門級)"),
    "第1*級": ("level-1", "Level 1", "TOCFL Level 1 (入門級)"),
    "第2級": ("level-2", "Level 2", "TOCFL Level 2 (基礎級)"),
    "第2*級": ("level-2", "Level 2", "TOCFL Level 2 (基礎級)"),
    "第3級": ("level-3", "Level 3", "TOCFL Level 3 (進階級)"),
    "第3*級": ("level-3", "Level 3", "TOCFL Level 3 (進階級)"),
    "第4級": ("level-4", "Level 4", "TOCFL Level 4 (高階級)"),
    "第4*級": ("level-4", "Level 4", "TOCFL Level 4 (高階級)"),
    "第5級": ("level-5", "Level 5", "TOCFL Level 5 (流利級)"),
    "第6級": ("level-6", "Level 6", "TOCFL Level 6 (精通級)"),
    "第7級": ("level-7", "Level 7", "TOCFL Level 7 (精通級+)"),
}


def norm_form(value: str) -> str:
    cleaned = ZHUYIN_PAREN_RE.sub("", str(value or ""))
    return re.sub(r"\s+", "", unicodedata.normalize("NFKC", cleaned)).strip()


def norm_py(value: str) -> str:
    return (
        re.sub(r"\s+", "", unicodedata.normalize("NFC", str(value or "")).lower())
        .replace("u:", "ü")
        .replace("v", "ü")
        .strip()
    )


def strip_tones(value: str) -> str:
    return "".join(
        ch for ch in unicodedata.normalize("NFD", norm_py(value)) if not unicodedata.combining(ch)
    )


def numbered_syllable_to_toned(syl: str) -> str:
    s = syl.replace("u:", "ü").replace("v", "ü")
    if not s or not s[-1].isdigit():
        return s
    tone = int(s[-1])
    base = s[:-1]
    if tone < 1 or tone > 5:
        return base
    idx = tone - 1
    lower = base.lower()
    target = -1
    for vowel in ("a", "e"):
        if vowel in lower:
            target = lower.index(vowel)
            break
    if target < 0 and "ou" in lower:
        target = lower.index("o")
    if target < 0:
        for i in range(len(lower) - 1, -1, -1):
            if lower[i] in TONE_VOWELS:
                target = i
                break
    if target < 0:
        return base
    ch = lower[target]
    rep = TONE_VOWELS[ch][idx]
    if base[target].isupper():
        rep = rep.upper()
    return base[:target] + rep + base[target + 1 :]


def cedict_py_to_toned(raw: str) -> str:
    return " ".join(numbered_syllable_to_toned(part) for part in raw.split())


def clean_english(value: str) -> str:
    text = CEDICT_PIPE_RE.sub(r"\1", value)
    text = CEDICT_BRACKET_RE.sub("", text)
    text = re.sub(r"\s*;\s*Taiwan pr\.\s*", "", text)
    text = re.sub(r"\s*;\s*also pr\.\s*$", "", text)
    text = re.sub(r"\s{2,}", " ", text).strip(" ;,")
    return text


def infer_pos(english: str) -> str:
    first = english.split(";")[0].strip().lower()
    if re.match(r"^to\s+[a-z]", first) or re.match(r"^\([^)]+\)\s+to\s+[a-z]", first):
        return "V"
    if any(
        first.startswith(prefix)
        for prefix in ("(adv)", "very ", "extremely ", "always ", "never ", "suddenly ", "gradually ")
    ):
        return "ADV"
    if re.match(r"^(?:un|in|im|dis)?[a-z]+(?:ful|less|ous|ive|able|ible|al|ic|ary|ory|ish|ly)\b", first):
        return "VS"
    return "N"


def load_cedict() -> dict[str, list[tuple[bool, str, str, str]]]:
    """Map Traditional -> list of (is_common_lowercase, simplified, toned_pinyin, clean_english)."""
    entries: dict[str, list[tuple[bool, str, str, str]]] = defaultdict(list)
    with CEDICT.open(encoding="utf-8") as handle:
        for line in handle:
            if line.startswith("#"):
                continue
            match = CEDICT_RE.match(line)
            if not match:
                continue
            trad, simp, raw_py, defs = match.groups()
            is_common = not raw_py[0].isupper()
            parts = [
                d.strip()
                for d in defs.split("/")
                if d.strip()
                and not d.strip().startswith("CL:")
                and not d.strip().startswith("surname ")
                and not d.strip().startswith("old variant of ")
                and not d.strip().startswith("variant of ")
                and not d.strip().startswith("see ")
                and not d.strip().startswith("see also ")
            ]
            if not parts:
                parts = [
                    d.strip()
                    for d in defs.split("/")
                    if d.strip() and not d.strip().startswith("CL:") and not d.strip().startswith("surname ")
                ]
            if not parts:
                continue
            toned_py = cedict_py_to_toned(raw_py)
            eng = clean_english("; ".join(parts[:3]))
            if not eng:
                continue
            entries[trad].append((is_common, simp, toned_py, eng))
    return entries


def pick_cedict(
    candidates: list[tuple[bool, str, str, str]], official_py: str
) -> tuple[str, str, str]:
    target = norm_py(official_py.split("/")[0])
    target_tl = strip_tones(target)
    common = [c for c in candidates if c[0]]
    pool = common if common else candidates

    if target:
        for _cm, simp, py, eng in pool:
            if norm_py(py) == target:
                return simp, py, eng
    if target_tl:
        for _cm, simp, py, eng in pool:
            if strip_tones(py) == target_tl:
                return simp, py, eng
    _cm, simp, py, eng = pool[0]
    return simp, py, eng


def load_verified_hindi_cache() -> dict[str, str]:
    """Load verified Hindi translations from existing repository caches only (no invention)."""
    caches: dict[str, str] = {}
    for p in sorted(glob.glob(str(ROOT / "data" / "*hindi-cache.json"))):
        data = json.loads(Path(p).read_text(encoding="utf-8"))
        for k, v in data.items():
            if isinstance(v, str) and v.strip():
                caches.setdefault(k.strip(), v.strip())
    for p in (TOCFL_8000, TOCFL_CCCC, ROOT / "data" / "vocabulary-master.json"):
        if not p.is_file():
            continue
        data = json.loads(p.read_text(encoding="utf-8"))
        for w in data.get("words", []):
            hi = str(w.get("hindi") or "").strip()
            if not hi:
                continue
            for f in re.split(r"[/／]", str(w.get("traditional") or "")):
                nf = norm_form(f)
                if nf:
                    caches.setdefault(nf, hi)
    return caches


def main() -> None:
    cedict = load_cedict()
    hindi_cache = load_verified_hindi_cache()

    existing_exact: set[tuple[str, str]] = set()
    existing_toneless: set[tuple[str, str]] = set()
    for path in (TOCFL_8000, TOCFL_CCCC):
        data = json.loads(path.read_text(encoding="utf-8"))
        for word in data["words"]:
            pys = [norm_py(p) for p in re.split(r"[/／]", str(word.get("pinyin") or "")) if norm_py(p)]
            for field in ("traditional", "simplified"):
                for form in re.split(r"[/／]", str(word.get(field) or "")):
                    nf = norm_form(form)
                    if not nf:
                        continue
                    for py in pys:
                        existing_exact.add((nf, py))
                        # For multi-character words, toneless match catches neutral-tone & yī/bù sandhi duplicates
                        if len(nf) >= 2:
                            existing_toneless.add((nf, strip_tones(py)))

    wb = openpyxl.load_workbook(WORKBOOK, read_only=True)
    ws = wb["out"]
    rows = list(ws.iter_rows(values_only=True))[1:]

    words: list[dict] = []
    seen_exact: set[tuple[str, str]] = set()
    seen_toneless: set[tuple[str, str]] = set()
    level_counts: Counter[str] = Counter()
    skipped_dupes = 0
    hindi_filled = 0

    for row_index, row in enumerate(rows, start=2):
        raw_word = str(row[2] or "").strip()
        raw_level = str(row[4] or "").strip()
        raw_topic = str(row[5] or "").strip()
        raw_py = str(row[10] or "").strip() if len(row) > 10 else ""
        if not raw_word or raw_level not in LEVEL_MAP:
            continue

        forms = [norm_form(p) for p in re.split(r"[/／]", raw_word) if norm_form(p)]
        if not forms:
            continue
        primary_trad = forms[0]
        if primary_trad not in cedict:
            continue

        simp, cedict_py, english = pick_cedict(cedict[primary_trad], raw_py)
        pinyin = raw_py.split("/")[0].strip() if raw_py else cedict_py
        npy = norm_py(pinyin)
        tl = strip_tones(npy)
        nsimp = norm_form(simp)
        if not npy:
            continue

        # Skip duplicates of TOCFL 8,000 / CCCC (preserving single-char homonyms with different tones!)
        is_existing = (
            any((f, npy) in existing_exact for f in forms)
            or (nsimp, npy) in existing_exact
            or (len(primary_trad) >= 2 and any((f, tl) in existing_toneless for f in forms))
            or (len(nsimp) >= 2 and (nsimp, tl) in existing_toneless)
        )
        if is_existing:
            skipped_dupes += 1
            continue

        # Internal deduplication
        if (
            (primary_trad, npy) in seen_exact
            or (nsimp, npy) in seen_exact
            or (len(primary_trad) >= 2 and (primary_trad, tl) in seen_toneless)
        ):
            skipped_dupes += 1
            continue

        seen_exact.add((primary_trad, npy))
        seen_exact.add((nsimp, npy))
        if len(primary_trad) >= 2:
            seen_toneless.add((primary_trad, tl))
            seen_toneless.add((nsimp, tl))

        level_id, level_code, _level_label = LEVEL_MAP[raw_level]
        level_counts[level_id] += 1
        seq = level_counts[level_id]
        source_cat = raw_topic if raw_topic and raw_topic != "核心詞" else ""
        hindi = hindi_cache.get(primary_trad, "")
        if hindi:
            hindi_filled += 1

        words.append(
            {
                "id": f"tocfl14k-{level_id}-{seq:05d}",
                "level": level_id,
                "levelCode": level_code,
                "traditional": raw_word,
                "simplified": simp,
                "pinyin": pinyin,
                "english": english,
                "hindi": hindi,
                "partOfSpeech": infer_pos(english),
                "sourceSheet": raw_level,
                "sourceRow": row_index,
                "categoryCode": source_cat,
                "sourceCategory": source_cat,
                "subcategory": source_cat,
            }
        )

    levels_meta = [
        {"id": "level-1", "code": "Level 1", "label": "TOCFL Level 1 (入門級)", "wordCount": level_counts["level-1"]},
        {"id": "level-2", "code": "Level 2", "label": "TOCFL Level 2 (基礎級)", "wordCount": level_counts["level-2"]},
        {"id": "level-3", "code": "Level 3", "label": "TOCFL Level 3 (進階級)", "wordCount": level_counts["level-3"]},
        {"id": "level-4", "code": "Level 4", "label": "TOCFL Level 4 (高階級)", "wordCount": level_counts["level-4"]},
        {"id": "level-5", "code": "Level 5", "label": "TOCFL Level 5 (流利級)", "wordCount": level_counts["level-5"]},
        {"id": "level-6", "code": "Level 6", "label": "TOCFL Level 6 (精通級)", "wordCount": level_counts["level-6"]},
        {"id": "level-7", "code": "Level 7", "label": "TOCFL Level 7 (精通級+)", "wordCount": level_counts["level-7"]},
    ]
    levels_meta = [lvl for lvl in levels_meta if lvl["wordCount"] > 0]

    payload = {
        "meta": {
            "source": "TOCFL_14425_word_list.xlsx + CC-CEDICT",
            "wordCount": len(words),
        },
        "levels": levels_meta,
        "words": words,
    }
    apply_taxonomy_to_payload(payload, expected_count=len(words))
    write_dataset(payload, OUT_JSON, OUT_JS, "__TOCFL_EXTENDED__")
    print(
        json.dumps(
            {
                "verifiedExpansionWords": len(words),
                "duplicatesFiltered": skipped_dupes,
                "verifiedHindiPopulated": hindi_filled,
                "byLevel": dict(level_counts),
            },
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
