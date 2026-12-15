# -*- coding: utf-8 -*-
"""Comprehensive verification suite for Chinese Measure Words (量詞 / 量词)."""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

import dukpy
import esprima

ROOT = Path(__file__).resolve().parents[1]
JSON_PATH = ROOT / "data" / "chinese-measure-words.json"
JS_DATA_PATH = ROOT / "data" / "chinese-measure-words.js"
STORE_JS = ROOT / "js" / "measure-words-store.js"
UI_JS = ROOT / "js" / "measure-words-ui.js"

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

TONE_MARK_RE = re.compile(r"[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]")
DEVANAGARI_RE = re.compile(r"[\u0900-\u097f]")


def check(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)
    print("OK:", message)


def test_data_and_syntax() -> dict:
    for script in (STORE_JS, UI_JS):
        esprima.parseScript(script.read_text(encoding="utf-8"))
    check(True, "measure-words-store.js and measure-words-ui.js parse cleanly")

    data = json.loads(JSON_PATH.read_text(encoding="utf-8"))
    words = data["measureWords"]
    categories = data["categories"]
    comparisons = data["comparisons"]

    check(len(words) >= 45, f"database has {len(words)} measure words (>= 45 including TOCFL+CCCC)")
    check(len(categories) == 12, "all 12 measure word categories are defined")
    check(len(comparisons) >= 10, f"curated comparisons present ({len(comparisons)})")

    required_chars = {
        "個", "位", "本", "張", "隻", "條", "件", "輛", "臺", "部",
        "杯", "瓶", "碗", "盤", "雙", "對", "把", "棵", "朵", "間",
        "家", "所", "項", "次", "遍", "場", "頓",
    }
    present_trad = {w["traditional"] for w in words}
    missing = required_chars - present_trad
    check(not missing, f"all requested core measure words present (missing={missing})")

    for w in words:
        check(bool(w["traditional"]) and bool(w["simplified"]), f"{w['id']}: Traditional & Simplified present")
        check(bool(TONE_MARK_RE.search(w["pinyin"])), f"{w['id']}: Pinyin has tone marks ({w['pinyin']})")
        check(bool(DEVANAGARI_RE.search(w["hindi"])), f"{w['id']}: Hindi meaning in Devanagari")
        check(len(w["examples"]) >= 5, f"{w['id']}: >= 5 practical example phrases")
        check(len(w["sentences"]) >= 5, f"{w['id']}: >= 5 complete example sentences")
        check(len(w["commonMistakes"]) >= 1, f"{w['id']}: common mistakes present")
        check(len(w["relatedWords"]) >= 1, f"{w['id']}: related words present")

    return data


def test_runtime_in_dukpy() -> None:
    harness = r"""
    var storageData = {};
    var idbRecords = {};
    var idbWrites = 0;

    var window = this;
    window.localStorage = {
      getItem: function (k) { return Object.prototype.hasOwnProperty.call(storageData, k) ? storageData[k] : null; },
      setItem: function (k, v) { storageData[k] = String(v); },
      removeItem: function (k) { delete storageData[k]; },
    };
    window.indexedDB = {
      open: function (name, version) {
        var req = { result: null, onupgradeneeded: null, onsuccess: null, onerror: null };
        var db = {
          objectStoreNames: { contains: function () { return true; } },
          createObjectStore: function () {},
          transaction: function (storeName, mode) {
            return {
              objectStore: function () {
                return {
                  put: function (obj) { idbRecords[obj.key] = JSON.parse(JSON.stringify(obj)); idbWrites += 1; },
                  get: function (key) {
                    var g = { result: idbRecords[key] || null, onsuccess: null };
                    setTimeout(function () { if (g.onsuccess) g.onsuccess(); }, 0);
                    return g;
                  }
                };
              }
            };
          }
        };
        req.result = db;
        setTimeout(function () {
          if (req.onupgradeneeded) req.onupgradeneeded({ target: req });
          if (req.onsuccess) req.onsuccess({ target: req });
        }, 0);
        return req;
      }
    };
    var timers = [];
    function setTimeout(fn) { timers.push(fn); return timers.length; }
    function clearTimeout() {}
    function flushTimers() { while (timers.length) { var f = timers.shift(); f(); } }
    window.setTimeout = setTimeout;
    window.clearTimeout = clearTimeout;
    window.confirm = function () { return true; };

    var hostEl = {
      innerHTML: "",
      querySelector: function () { return null; }
    };
    var rootEl = {
      __mwMounted: false,
      addEventListener: function () {},
      querySelector: function (sel) {
        if (sel === "[data-mw-host]") return hostEl;
        return null;
      },
      scrollIntoView: function () {}
    };
    var document = {
      readyState: "complete",
      activeElement: null,
      addEventListener: function () {},
      querySelectorAll: function (sel) {
        if (sel === "[data-measure-words]") return [rootEl];
        return [];
      }
    };
    window.document = document;
    window.navigator = {};
    """
    code = "\n".join([
        harness,
        JS_DATA_PATH.read_text(encoding="utf-8"),
        STORE_JS.read_text(encoding="utf-8"),
        "flushTimers();",
        UI_JS.read_text(encoding="utf-8"),
        r"""
        var inst = window.MeasureWordsUI.getInstances()[0];
        if (!inst) throw new Error("Controller did not mount");

        var results = {};

        // 1 & 2. Traditional and Simplified display
        inst.script = "traditional";
        inst.render();
        results.hasTrad = hostEl.innerHTML.indexOf("個") >= 0 && hostEl.innerHTML.indexOf("輛") >= 0;

        inst.script = "simplified";
        inst.render();
        results.hasSimp = hostEl.innerHTML.indexOf("个") >= 0 && hostEl.innerHTML.indexOf("辆") >= 0;

        inst.script = "both";
        inst.render();
        results.hasBoth = hostEl.innerHTML.indexOf("個") >= 0 && hostEl.innerHTML.indexOf("个") >= 0;

        // 3. Pinyin with tone marks
        results.hasPinyin = hostEl.innerHTML.indexOf("běn") >= 0 && hostEl.innerHTML.indexOf("liàng") >= 0;

        // 4. Search by English, Chinese, Pinyin, Hindi
        inst.query = "car";
        results.searchEn = inst.filteredWords().some(function (w) { return w.traditional === "輛"; });
        inst.query = "書";
        results.searchZh = inst.filteredWords().some(function (w) { return w.traditional === "本"; });
        inst.query = "ben";
        results.searchPy = inst.filteredWords().some(function (w) { return w.traditional === "本"; });
        inst.query = "bēi";
        results.searchPyTone = inst.filteredWords().some(function (w) { return w.traditional === "杯"; });
        inst.query = "किताब";
        results.searchHi = inst.filteredWords().some(function (w) { return w.traditional === "本"; });
        inst.query = "";

        // 5. Category filters (all 12)
        results.allCategoriesWork = inst.categories.every(function (c) {
          inst.category = c.id;
          return inst.filteredWords().length >= 3;
        });
        inst.category = "all";

        // 6. Measure word details
        inst.openDetail("mw_003");
        results.detailHasBen = hostEl.innerHTML.indexOf("Traditional (繁體)") >= 0 &&
          hostEl.innerHTML.indexOf("Practical Example Phrases (5)") >= 0 &&
          hostEl.innerHTML.indexOf("Complete Example Sentences (5)") >= 0 &&
          hostEl.innerHTML.indexOf("Common Mistakes") >= 0 &&
          hostEl.innerHTML.indexOf("Pronunciation Practice") >= 0;

        // 7. Comparison feature
        inst.openCompare("mw_001", "mw_002");
        results.compareWorks = hostEl.innerHTML.indexOf("Side-by-Side Comparison") >= 0 &&
          hostEl.innerHTML.indexOf("個 / 个 vs 位") >= 0 &&
          hostEl.innerHTML.indexOf("張 / 张 vs 本") >= 0 &&
          hostEl.innerHTML.indexOf("隻 / 只 vs 條 / 条") >= 0;

        // 8. Quiz modes A-E and scoring
        var quizTypes = ["fill", "mc", "match", "translate", "mistake"];
        results.quizModes = {};
        quizTypes.forEach(function (qt) {
          inst.tab = "quiz";
          inst.quizType = qt;
          inst.startNewQuestion();
          var q = inst.quizQuestion;
          if (!q || q.type !== qt) throw new Error("Failed to generate quiz type " + qt);
          if (qt === "match") {
            q.left.forEach(function (p) {
              inst.handleMatchClick("left", p.id);
              inst.handleMatchClick("right", p.id);
            });
          } else if (qt === "translate") {
            inst.submitTranslateInput(q.target.simplified);
          } else {
            inst.submitQuizOption(q.correctId);
          }
          results.quizModes[qt] = inst.quizAnswered && inst.quizResult && inst.quizResult.correct === true;
        });

        // 9. IndexedDB progress persistence
        window.MeasureWordsStore.toggleBookmark("mw_003");
        window.MeasureWordsStore.toggleLearned("mw_003");
        var st = window.MeasureWordsStore.getStats(inst.words.length);
        results.idbWrites = idbWrites;
        results.idbHasProgress = !!(idbRecords.progress && idbRecords.progress.data && idbRecords.progress.data.learned["mw_003"]);
        results.statsCorrect = st.learned === 1 && st.bookmarked === 1 && st.quizTotal >= 5 && st.quizAccuracy === 100 && st.storageMode === "IndexedDB";

        JSON.stringify(results);
        """,
    ])
    out = json.loads(dukpy.evaljs(code))
    check(out["hasTrad"], "1. Traditional Chinese display works")
    check(out["hasSimp"], "2. Simplified Chinese display works")
    check(out["hasBoth"], "1 & 2. Combined Traditional + Simplified display works")
    check(out["hasPinyin"], "3. Pinyin with tone marks displays properly")
    check(
        out["searchEn"] and out["searchZh"] and out["searchPy"] and out["searchPyTone"] and out["searchHi"],
        "4. Search works by English, Chinese, Pinyin (plain & toned), and Hindi",
    )
    check(out["allCategoriesWork"], "5. All 12 category filters return results")
    check(out["detailHasBen"], "6. Measure word details render phrases, sentences, mistakes & pronunciation")
    check(out["compareWorks"], "7. Comparison feature renders side-by-side & curated comparisons")
    check(all(out["quizModes"].values()), f"8. All 5 quiz modes (A-E) score accurately: {out['quizModes']}")
    check(
        out["idbWrites"] > 0 and out["idbHasProgress"] and out["statsCorrect"],
        f"9. IndexedDB progress persistence verified ({out['idbWrites']} writes)",
    )


def test_offline_bundles() -> None:
    for rel in ("measure-words.html", "mobile/measure-words.html", "chinese.html", "mobile/index.html"):
        p = ROOT / rel
        check(p.is_file(), f"10. Offline bundle exists: {rel}")
        html = p.read_text(encoding="utf-8")
        check("window.__MEASURE_WORDS__" in html, f"10. {rel} embeds measure words data offline")
        check("window.MeasureWordsStore" in html, f"10. {rel} embeds IndexedDB progress store")
        check("window.MeasureWordsUI" in html, f"10. {rel} embeds MeasureWordsUI controller")
        check("data-measure-words" in html, f"10. {rel} contains measure words view container")


def main() -> None:
    test_data_and_syntax()
    test_runtime_in_dukpy()
    test_offline_bundles()
    print("\nALL MEASURE WORDS TESTS PASSED!")


if __name__ == "__main__":
    main()
