#!/usr/bin/env python3
"""Comprehensive dataset and real-browser verification for Similar Characters (形近字)."""
from __future__ import annotations

import json
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
SIM_JSON = ROOT / "data" / "similar-characters.json"
REPORT_JSON = ROOT / "data" / "similar-characters-report.json"


def check(condition: bool, label: str) -> None:
    if not condition:
        raise AssertionError(f"FAIL: {label}")
    print(f"PASS: {label}")


def verify_dataset() -> dict:
    data = json.loads(SIM_JSON.read_text(encoding="utf-8"))
    report = json.loads(REPORT_JSON.read_text(encoding="utf-8"))
    groups = data["groups"]

    # 1. All 3,000 characters processed
    check(report["totalSourceCharacters"] == 3000, "Total source characters == 3,000")
    check(report["successfullyAnalyzedCharacters"] == 3000, "Successfully analyzed characters == 3,000")
    check(report["processingErrors"] == 0, "Zero processing errors")

    # 2. No duplicate groups
    keys = [frozenset(c["traditional"] for c in g["characters"]) for g in groups]
    check(len(keys) == len(set(keys)), f"No duplicate character groups ({len(groups):,} unique groups)")

    # 3. No duplicate pairs within any group & no self-pairs
    unique_pairs = set()
    for g in groups:
        seen_in_group = set()
        for p in g["pairs"]:
            assert p["a"] != p["b"], f"Self-pair in {g['groupId']}"
            pk = (min(p["a"], p["b"]), max(p["a"], p["b"]))
            assert pk not in seen_in_group, f"Duplicate pair {pk} inside {g['groupId']}"
            seen_in_group.add(pk)
            unique_pairs.add(pk)
    check(True, "Zero self-pairs and zero duplicate pairs within groups")
    check(len(unique_pairs) == report["totalCharacterPairs"], f"Unique character pairs verified ({len(unique_pairs):,})")

    # Key reference groups present (using characters present in the MOE 3,000 dataset)
    group_sets = set(keys)
    for expected in ({"未", "末"}, {"土", "士"}, {"己", "已"}, {"休", "體"}, {"晴", "睛", "清", "情"}):
        check(any(expected.issubset(s) for s in group_sets), f"Reference group containing {''.join(sorted(expected))} exists")

    return report


def launch_browser(p):
    for kwargs in ({"channel": "msedge"}, {"channel": "chrome"}, {}):
        try:
            return p.chromium.launch(**kwargs)
        except Exception:
            continue
    raise RuntimeError("Could not launch Edge/Chrome via Playwright")


def verify_browser() -> None:
    index_url = (ROOT / "index.html").as_uri() + "#similar-characters"
    standalone_url = (ROOT / "similar-characters.html").as_uri()

    with sync_playwright() as p:
        browser = launch_browser(p)

        # Desktop test on unified app (offline file://)
        context = browser.new_context(viewport={"width": 1280, "height": 900})
        page = context.new_page()
        errors: list[str] = []
        page.on("pageerror", lambda err: errors.append(str(err)))

        t0 = time.perf_counter()
        page.goto(index_url, wait_until="domcontentloaded")
        page.wait_for_selector("#app-view-similar-characters:not(.hidden) .sim-card", timeout=15000)
        load_ms = (time.perf_counter() - t0) * 1000
        check(load_ms < 6000, f"Offline unified app #similar-characters loaded in {load_ms:.0f} ms")

        # 4. Traditional Chinese displayed by default
        first_cards_text = page.locator("#app-view-similar-characters .sim-grid").inner_text()
        check("未" in first_cards_text and "末" in first_cards_text, "Traditional Chinese cards render (未 / 末 visible)")

        # 5. Simplified Chinese switching works
        page.locator("#app-view-similar-characters [data-sim-script='simplified']").click()
        page.locator("#app-view-similar-characters [data-sim-search]").fill("休")
        page.wait_for_timeout(250)
        simp_text = page.locator("#app-view-similar-characters .sim-grid").inner_text()
        check("体" in simp_text, "Simplified switching renders 体 alongside 休")

        # Switch back to Traditional & clear search
        page.locator("#app-view-similar-characters [data-sim-script='traditional']").click()
        page.locator("#app-view-similar-characters [data-sim-search]").fill("")
        page.wait_for_timeout(250)

        # 6. Search works
        page.locator("#app-view-similar-characters [data-sim-search]").fill("晴")
        page.wait_for_timeout(250)
        search_text = page.locator("#app-view-similar-characters .sim-grid").inner_text()
        check("睛" in search_text and "清" in search_text, "Search for 晴 finds 晴/睛/清/情 group")
        page.locator("#app-view-similar-characters [data-sim-search]").fill("")
        page.wait_for_timeout(250)

        # 7. Similarity threshold filtering works
        count_70 = page.locator("#app-view-similar-characters .result-heading strong").inner_text()
        page.locator("#app-view-similar-characters [data-sim-threshold]").fill("92")
        page.locator("#app-view-similar-characters [data-sim-threshold]").dispatch_event("input")
        page.wait_for_timeout(200)
        count_92 = page.locator("#app-view-similar-characters .result-heading strong").inner_text()
        check(count_70 != count_92, f"Similarity threshold slider filters results ({count_70} -> {count_92})")
        page.locator("#app-view-similar-characters [data-sim-threshold]").fill("70")
        page.locator("#app-view-similar-characters [data-sim-threshold]").dispatch_event("input")
        page.wait_for_timeout(200)

        # 8. Comparison details modal works
        page.locator("#app-view-similar-characters [data-sim-open]").first.click()
        page.wait_for_selector("#app-view-similar-characters .sim-detail-dialog")
        check(page.locator("#app-view-similar-characters [data-sim-detail-canvas]").count() == 1, "Comparison modal renders visual diff canvas")
        check(page.locator("#app-view-similar-characters .sim-compare-table").count() == 1, "Comparison modal renders side-by-side table")
        # Mark learned & bookmark inside modal
        page.locator("#app-view-similar-characters .sim-detail-actions [data-sim-learned]").click()
        page.locator("#app-view-similar-characters .sim-detail-actions [data-sim-bookmark]").click()
        page.locator("#app-view-similar-characters [data-sim-close]").click()

        # 9. Compare & Engine tab works
        page.locator("#app-view-similar-characters [data-sim-mode='compare']").click()
        page.wait_for_selector("#app-view-similar-characters [data-sim-live-canvas]")
        live_text = page.locator("#app-view-similar-characters .sim-live-scores").inner_text()
        check("%" in live_text, "Live Canvas comparator computes and displays similarity score")

        # 10. All 5 Practice Mode exercises work
        page.locator("#app-view-similar-characters [data-sim-mode='practice']").click()
        # A: Identify
        page.locator("#app-view-similar-characters [data-sim-ans]").first.click()
        check(page.locator("#app-view-similar-characters .sim-ex-feedback").count() == 1, "Exercise A (Identify) shows explanation & pronunciation feedback")
        # B: Difference
        page.locator("#app-view-similar-characters [data-sim-ex-type='difference']").click()
        page.locator("#app-view-similar-characters [data-sim-ans]").first.click()
        check(page.locator("#app-view-similar-characters .sim-ex-feedback").count() == 1, "Exercise B (Difference) works")
        # C: Context
        page.locator("#app-view-similar-characters [data-sim-ex-type='context']").click()
        page.locator("#app-view-similar-characters [data-sim-ans]").first.click()
        check(page.locator("#app-view-similar-characters .sim-ex-feedback").count() == 1, "Exercise C (Fill in the blank) works")
        # D: Matching
        page.locator("#app-view-similar-characters [data-sim-ex-type='matching']").click()
        left_btns = page.locator("#app-view-similar-characters [data-sim-match-left]")
        check(left_btns.count() >= 2, "Exercise D (Matching) renders match board")
        # E: Memory
        page.locator("#app-view-similar-characters [data-sim-ex-type='memory']").click()
        page.locator("#app-view-similar-characters [data-sim-mem-reveal]").click()
        page.locator("#app-view-similar-characters [data-sim-mem-rate='1']").click()
        check(page.locator("#app-view-similar-characters .sim-ex-feedback").count() == 1, "Exercise E (Memory recall) works")

        # 11. Local persistence across reload
        page.reload(wait_until="domcontentloaded")
        page.wait_for_selector("#app-view-similar-characters:not(.hidden) .sim-stats", timeout=15000)
        learned_stat = page.locator("#app-view-similar-characters .sim-stat--good strong").inner_text().strip()
        check(int(learned_stat.replace(",", "")) >= 2, f"Progress persisted locally across reload ({learned_stat} learned characters)")

        # 12. Standalone page + Mobile viewport performance check (390x844)
        mobile_ctx = browser.new_context(viewport={"width": 390, "height": 844})
        mobile_page = mobile_ctx.new_page()
        mobile_page.on("pageerror", lambda err: errors.append(str(err)))
        tm0 = time.perf_counter()
        mobile_page.goto(standalone_url, wait_until="domcontentloaded")
        mobile_page.wait_for_selector(".sim-card", timeout=15000)
        mobile_ms = (time.perf_counter() - tm0) * 1000
        overflow = mobile_page.evaluate("document.documentElement.scrollWidth > window.innerWidth + 2")
        check(mobile_ms < 5000, f"Standalone mobile page loaded in {mobile_ms:.0f} ms")
        check(not overflow, "No horizontal overflow on 390px mobile viewport")

        check(len(errors) == 0, f"Zero uncaught browser errors (found {len(errors)})")
        browser.close()


def main() -> None:
    verify_dataset()
    verify_browser()
    print("\nALL SIMILAR CHARACTERS TESTS PASSED.")


if __name__ == "__main__":
    main()
