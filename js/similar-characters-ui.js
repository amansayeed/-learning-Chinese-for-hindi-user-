(function () {
  "use strict";

  var PAGE_SIZE = 24;

  var CATEGORIES = [
    { id: "all", label: "All groups" },
    { id: "very_similar", label: "Very similar (90–100%)" },
    { id: "commonly_confused", label: "Commonly confused" },
    { id: "one_stroke_diff", label: "One-stroke difference" },
    { id: "similar_radicals", label: "Similar radicals" },
    { id: "similar_components", label: "Similar components" },
    { id: "trad_simp_diff", label: "Traditional vs Simplified" },
    { id: "bookmarked", label: "★ Bookmarked" },
  ];

  var CLASSIFICATION_LABELS = {
    visually_similar: "Visually similar",
    same_radical: "Same radical",
    similar_pronunciation: "Similar pronunciation",
    similar_meaning: "Similar meaning",
    commonly_confused: "Commonly confused",
  };

  var EXERCISE_TYPES = [
    { id: "identify", label: "A · Identify meaning" },
    { id: "difference", label: "B · Visual difference" },
    { id: "context", label: "C · Fill in the blank" },
    { id: "matching", label: "D · Character matching" },
    { id: "memory", label: "E · Memory recall" },
  ];

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function speakZh(text) {
    if (!text) return;
    if (window.ChineseOffline && typeof window.ChineseOffline.speak === "function") {
      window.ChineseOffline.speak(text, "zh-TW");
      return;
    }
    try {
      if (window.speechSynthesis) {
        window.speechSynthesis.cancel();
        var u = new SpeechSynthesisUtterance(String(text));
        u.lang = "zh-TW";
        window.speechSynthesis.speak(u);
      }
    } catch (e) {}
  }

  function tierInfo(score) {
    if (score >= 90) return { cls: "sim-tier--very", label: "Very similar" };
    if (score >= 80) return { cls: "sim-tier--high", label: "Similar" };
    if (score >= 70) return { cls: "sim-tier--mod", label: "Moderately similar" };
    return { cls: "sim-tier--rel", label: "Related structure" };
  }

  function primaryChar(chObj, script) {
    return script === "simplified" ? (chObj.simplified || chObj.traditional) : chObj.traditional;
  }

  function secondaryChar(chObj, script) {
    if (chObj.traditional === chObj.simplified) return "";
    return script === "simplified" ? chObj.traditional : chObj.simplified;
  }

  function shuffle(arr) {
    var copy = arr.slice();
    for (var i = copy.length - 1; i > 0; i -= 1) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function mountHost(host) {
    var store = window.SimilarCharactersStore;
    var engine = window.SimilarCharactersEngine;
    if (!store || !store.getData()) {
      host.innerHTML = '<div class="banner banner--error">Similar Characters dataset did not load.</div>';
      return null;
    }

    var ui = {
      mode: "browse", // browse | compare | practice
      category: "all",
      status: "all",
      query: "",
      page: 1,
      activeGroupId: null,
      activePairIdx: 0,
      compareA: "未",
      compareB: "末",
      scanProgress: null,
      cachedScan: null,
      practiceType: "identify",
      practiceGroupId: null, // optional pin when user clicks "Practise this group"
      practiceItem: null,
      practiceAnswered: false,
      practiceSelected: null,
      practiceMatchLeft: null,
      practiceMatchSolved: {},
      practiceMemoryRevealed: false,
    };

    if (engine && typeof engine.getCachedScan === "function") {
      engine.getCachedScan().then(function (cached) {
        if (cached) {
          ui.cachedScan = cached;
          if (ui.mode === "compare") render();
        }
      });
    }

    function renderStatsHtml() {
      var s = store.getStats();
      return (
        '<section class="sim-stats" aria-label="Similar characters dashboard statistics">' +
          '<div class="sim-stat"><strong>' + s.totalCharactersAnalyzed.toLocaleString() + '</strong><span>Characters analyzed</span></div>' +
          '<div class="sim-stat"><strong>' + s.totalGroups.toLocaleString() + '</strong><span>Similar groups</span></div>' +
          '<div class="sim-stat"><strong>' + s.totalPairs.toLocaleString() + '</strong><span>Confusing pairs</span></div>' +
          '<div class="sim-stat sim-stat--good"><strong>' + s.learnedCharacters.toLocaleString() + '</strong><span>Characters learned</span></div>' +
          '<div class="sim-stat"><strong>' + s.remainingCharacters.toLocaleString() + '</strong><span>Remaining to practise</span></div>' +
        '</section>'
      );
    }

    function renderTopBarHtml() {
      var script = store.getState().script;
      return (
        '<div class="sim-topbar">' +
          '<div class="sim-mode-tabs" role="tablist" aria-label="Similar characters sections">' +
            '<button type="button" role="tab" class="sim-tab' + (ui.mode === "browse" ? " is-active" : "") + '" data-sim-mode="browse" aria-selected="' + (ui.mode === "browse") + '">Browse Groups</button>' +
            '<button type="button" role="tab" class="sim-tab' + (ui.mode === "compare" ? " is-active" : "") + '" data-sim-mode="compare" aria-selected="' + (ui.mode === "compare") + '">Compare &amp; Engine</button>' +
            '<button type="button" role="tab" class="sim-tab' + (ui.mode === "practice" ? " is-active" : "") + '" data-sim-mode="practice" aria-selected="' + (ui.mode === "practice") + '">Practice Mode</button>' +
          '</div>' +
          '<div class="sim-script-switch" role="group" aria-label="Chinese script">' +
            '<button type="button" class="sim-script-btn' + (script === "traditional" ? " is-active" : "") + '" data-sim-script="traditional" aria-pressed="' + (script === "traditional") + '">繁體中文 (TW)</button>' +
            '<button type="button" class="sim-script-btn' + (script === "simplified" ? " is-active" : "") + '" data-sim-script="simplified" aria-pressed="' + (script === "simplified") + '">简体中文</button>' +
          '</div>' +
        '</div>'
      );
    }

    function renderBrowseHtml() {
      var st = store.getState();
      var script = st.script;
      var filtered = store.filterGroups({
        category: ui.category,
        query: ui.query,
        threshold: st.threshold,
        status: ui.status,
      });

      var totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
      if (ui.page > totalPages) ui.page = totalPages;
      var start = (ui.page - 1) * PAGE_SIZE;
      var slice = filtered.slice(start, start + PAGE_SIZE);

      var chipsHtml = CATEGORIES.map(function (c) {
        var on = ui.category === c.id;
        return '<button type="button" class="sim-chip' + (on ? " is-active" : "") + '" data-sim-cat="' + c.id + '" aria-pressed="' + on + '">' + escapeHtml(c.label) + '</button>';
      }).join("");

      var recentHtml = "";
      if (st.recentGroups && st.recentGroups.length && !ui.query && ui.category === "all") {
        var recChips = st.recentGroups.slice(0, 8).map(function (gid) {
          var g = store.getGroup(gid);
          if (!g) return "";
          var label = g.characters.map(function (c) { return primaryChar(c, script); }).join(" / ");
          return '<button type="button" class="sim-recent-chip" data-sim-open="' + escapeHtml(gid) + '">' + escapeHtml(label) + '</button>';
        }).join("");
        if (recChips) {
          recentHtml = '<div class="sim-recent-row"><span class="sim-recent-label">Recently practised:</span>' + recChips + '</div>';
        }
      }

      var cardsHtml = slice.length
        ? slice.map(function (g) {
            var tier = tierInfo(g.similarityScore);
            var learned = store.isLearned(g.groupId);
            var bookmarked = store.isBookmarked(g.groupId);
            var charTiles = g.characters.map(function (c) {
              var main = primaryChar(c, script);
              var alt = secondaryChar(c, script);
              return (
                '<div class="sim-card__char">' +
                  '<span class="sim-card__hanzi" lang="' + (script === "simplified" ? "zh-Hans" : "zh-Hant") + '">' + escapeHtml(main) + '</span>' +
                  (alt ? '<span class="sim-card__alt">' + (script === "simplified" ? "繁 " : "简 ") + escapeHtml(alt) + '</span>' : '') +
                  '<span class="sim-card__pinyin tone-t' + c.tone + '">' + escapeHtml(c.pinyin) + '</span>' +
                  '<span class="sim-card__meaning">' + escapeHtml(c.meaning.split(";")[0]) + '</span>' +
                '</div>'
              );
            }).join("");

            var classBadges = g.classifications.map(function (cl) {
              return '<span class="sim-class-badge sim-class-badge--' + cl + '">' + escapeHtml(CLASSIFICATION_LABELS[cl] || cl) + '</span>';
            }).join("");

            return (
              '<article class="sim-card' + (learned ? " is-learned" : "") + '" data-sim-group="' + escapeHtml(g.groupId) + '">' +
                '<div class="sim-card__head">' +
                  '<span class="sim-score-pill ' + tier.cls + '">' + g.similarityScore + '% · ' + tier.label + '</span>' +
                  '<div class="sim-card__actions">' +
                    '<button type="button" class="sim-icon-btn' + (bookmarked ? " is-on" : "") + '" data-sim-bookmark="' + escapeHtml(g.groupId) + '" aria-label="Bookmark group" title="Bookmark">' + (bookmarked ? "★" : "☆") + '</button>' +
                    '<button type="button" class="sim-icon-btn' + (learned ? " is-on" : "") + '" data-sim-learned="' + escapeHtml(g.groupId) + '" aria-label="Mark group learned" title="Mark learned">' + (learned ? "✓" : "○") + '</button>' +
                  '</div>' +
                '</div>' +
                '<div class="sim-card__chars">' + charTiles + '</div>' +
                '<p class="sim-card__diff">' + escapeHtml(g.differences) + '</p>' +
                '<div class="sim-card__meta">' + classBadges + '</div>' +
                '<div class="sim-card__foot">' +
                  '<button type="button" class="sim-open-btn" data-sim-open="' + escapeHtml(g.groupId) + '">Compare details →</button>' +
                '</div>' +
              '</article>'
            );
          }).join("")
        : '<div class="sim-empty">No similar character groups match your current search and similarity threshold (' + st.threshold + '%). Try lowering the threshold or clearing filters.</div>';

      var pagerHtml = totalPages > 1
        ? '<nav class="words-pager" aria-label="Similar character group pages">' +
            '<button type="button" class="btn-page" data-sim-page="1"' + (ui.page <= 1 ? " disabled" : "") + '>First</button>' +
            '<button type="button" class="btn-page" data-sim-page="' + (ui.page - 1) + '"' + (ui.page <= 1 ? " disabled" : "") + '>Prev</button>' +
            '<span class="words-page-info">Page ' + ui.page + ' / ' + totalPages + ' (' + filtered.length.toLocaleString() + ' groups)</span>' +
            '<button type="button" class="btn-page" data-sim-page="' + (ui.page + 1) + '"' + (ui.page >= totalPages ? " disabled" : "") + '>Next</button>' +
            '<button type="button" class="btn-page" data-sim-page="' + totalPages + '"' + (ui.page >= totalPages ? " disabled" : "") + '>Last</button>' +
          '</nav>'
        : '';

      return (
        '<section class="sim-controls" aria-label="Filter similar characters">' +
          '<div class="sim-chip-row">' + chipsHtml + '</div>' +
          '<div class="sim-filter-bar">' +
            '<label class="filter-search sim-search-field">Search characters, pinyin, meaning' +
              '<input type="search" data-sim-search value="' + escapeHtml(ui.query) + '" placeholder="未, 末, wèi, sun, wood…" autocomplete="off" />' +
            '</label>' +
            '<label class="sim-threshold-field">Min similarity: <strong data-sim-threshold-val>' + st.threshold + '%</strong>' +
              '<input type="range" min="50" max="95" step="1" value="' + st.threshold + '" data-sim-threshold />' +
            '</label>' +
            '<label class="sim-status-field">Progress' +
              '<select data-sim-status>' +
                '<option value="all"' + (ui.status === "all" ? " selected" : "") + '>All groups</option>' +
                '<option value="unlearned"' + (ui.status === "unlearned" ? " selected" : "") + '>To practise</option>' +
                '<option value="learned"' + (ui.status === "learned" ? " selected" : "") + '>Learned</option>' +
              '</select>' +
            '</label>' +
          '</div>' +
          '<div class="sim-tier-legend" aria-label="Similarity tiers">' +
            '<span><i class="sim-dot sim-tier--very"></i> Very similar (90–100%)</span>' +
            '<span><i class="sim-dot sim-tier--high"></i> Similar (80–89%)</span>' +
            '<span><i class="sim-dot sim-tier--mod"></i> Moderately similar (70–79%)</span>' +
            '<span><i class="sim-dot sim-tier--rel"></i> Related structure (&lt;70%)</span>' +
          '</div>' +
          recentHtml +
        '</section>' +
        '<div class="result-heading">' +
          '<strong>' + filtered.length.toLocaleString() + ' similar character groups</strong>' +
          '<span>Tap any group for visual stroke diff, examples &amp; memory tips</span>' +
        '</div>' +
        pagerHtml +
        '<div class="sim-grid" aria-live="polite">' + cardsHtml + '</div>' +
        pagerHtml
      );
    }

    function renderCompareHtml() {
      var data = store.getData();
      var r = data.validationReport || {};
      var cmp = engine ? engine.compareTwoCharacters(ui.compareA, ui.compareB) : null;
      var metricsHtml = "";
      if (cmp) {
        var m = cmp.metrics;
        var tier = tierInfo(m.score);
        metricsHtml =
          '<div class="sim-live-result">' +
            '<div class="sim-live-visuals">' +
              '<div class="sim-live-glyph"><span class="sim-live-big" lang="zh-Hant">' + escapeHtml(cmp.charA) + '</span><small>Character A (coral)</small></div>' +
              '<div class="sim-live-diff-box"><canvas width="144" height="144" data-sim-live-canvas></canvas><small>Visual diff overlay</small></div>' +
              '<div class="sim-live-glyph"><span class="sim-live-big" lang="zh-Hant">' + escapeHtml(cmp.charB) + '</span><small>Character B (blue)</small></div>' +
            '</div>' +
            '<div class="sim-live-scores">' +
              '<div class="sim-live-overall"><span class="sim-score-pill ' + tier.cls + '">' + m.score + '% · ' + tier.label + '</span></div>' +
              '<p class="sim-live-summary">' + escapeHtml(cmp.summary) + '</p>' +
              '<div class="sim-bars">' +
                '<div class="sim-bar"><span>Pixel overlap</span><progress max="100" value="' + m.pixelSim + '"></progress><strong>' + m.pixelSim + '%</strong></div>' +
                '<div class="sim-bar"><span>Visual structure</span><progress max="100" value="' + m.structSim + '"></progress><strong>' + m.structSim + '%</strong></div>' +
                '<div class="sim-bar"><span>Bounding box &amp; density</span><progress max="100" value="' + m.bboxSim + '"></progress><strong>' + m.bboxSim + '%</strong></div>' +
                '<div class="sim-bar"><span>Best component match</span><progress max="100" value="' + m.compSim + '"></progress><strong>' + m.compSim + '%</strong></div>' +
              '</div>' +
              '<div class="sim-region-chips">' +
                '<span>Left: ' + m.leftSim + '%</span>' +
                '<span>Right: ' + m.rightSim + '%</span>' +
                '<span>Top: ' + m.topSim + '%</span>' +
                '<span>Bottom: ' + m.bottomSim + '%</span>' +
              '</div>' +
            '</div>' +
          '</div>';
      }

      var scanStatusHtml = "";
      if (ui.scanProgress) {
        scanStatusHtml =
          '<div class="sim-scan-progress">' +
            '<progress max="100" value="' + ui.scanProgress.percent + '"></progress>' +
            '<span>' + ui.scanProgress.percent + '% · ' + escapeHtml(ui.scanProgress.stage) + '</span>' +
          '</div>';
      } else if (ui.cachedScan) {
        var c = ui.cachedScan;
        scanStatusHtml =
          '<p class="sim-scan-meta">Last browser Web Worker scan (' + escapeHtml(c.scriptMode) + '): analyzed <strong>' + c.analyzedCount.toLocaleString() +
          '</strong> characters in <strong>' + (c.elapsedMs / 1000).toFixed(2) + 's</strong> · ' +
          c.candidatePairs.toLocaleString() + ' indexed candidate pairs · ' + c.highSimilarityPairs.toLocaleString() + ' high-similarity pairs cached in IndexedDB.</p>';
      }

      return (
        '<section class="sim-panel">' +
          '<h2>Live Visual Similarity Comparator</h2>' +
          '<p class="sim-muted">Enter any two Chinese characters to run the local Canvas image normalization, pixel overlap, structural, bounding-box, and component similarity engine right in your browser.</p>' +
          '<div class="sim-compare-inputs">' +
            '<label>Character A <input type="text" maxlength="2" data-sim-cmp-a value="' + escapeHtml(ui.compareA) + '" /></label>' +
            '<button type="button" class="sim-chip" data-sim-cmp-swap title="Swap characters">⇄ Swap</button>' +
            '<label>Character B <input type="text" maxlength="2" data-sim-cmp-b value="' + escapeHtml(ui.compareB) + '" /></label>' +
            '<div class="sim-quick-pairs">' +
              '<button type="button" class="sim-recent-chip" data-sim-quick="未,末">未/末</button>' +
              '<button type="button" class="sim-recent-chip" data-sim-quick="土,士">土/士</button>' +
              '<button type="button" class="sim-recent-chip" data-sim-quick="己,已">己/已</button>' +
              '<button type="button" class="sim-recent-chip" data-sim-quick="休,体">休/体</button>' +
              '<button type="button" class="sim-recent-chip" data-sim-quick="晴,睛">晴/睛</button>' +
            '</div>' +
          '</div>' +
          metricsHtml +
        '</section>' +
        '<section class="sim-panel">' +
          '<h2>Local Browser Similarity Engine (Web Worker + IndexedDB)</h2>' +
          '<p class="sim-muted">The full 3,000-character dataset is pre-analyzed offline for instant startup. You can also run a live indexed browser scan across all 3,000 characters using your device\'s local CJK fonts and cache the result in IndexedDB.</p>' +
          '<div class="sim-engine-actions">' +
            '<button type="button" class="primary-button" data-sim-run-scan' + (ui.scanProgress ? " disabled" : "") + '>Run 3,000-Character Browser Scan</button>' +
            (ui.cachedScan ? '<button type="button" class="sim-chip" data-sim-clear-cache>Clear IndexedDB Cache</button>' : '') +
          '</div>' +
          scanStatusHtml +
        '</section>' +
        '<section class="sim-panel">' +
          '<h2>Dataset Validation Report</h2>' +
          '<p class="sim-muted">Transparent audit of the 3,000-character analysis pipeline. Characters without verified local radical/stroke metadata are explicitly marked as unavailable rather than guessed.</p>' +
          '<div class="sim-report-grid">' +
            '<div class="sim-report-item"><span>Total source characters</span><strong>' + (r.totalSourceCharacters || 0).toLocaleString() + '</strong></div>' +
            '<div class="sim-report-item"><span>Successfully analyzed</span><strong>' + (r.successfullyAnalyzedCharacters || 0).toLocaleString() + '</strong></div>' +
            '<div class="sim-report-item"><span>Verified radical &amp; strokes</span><strong>' + (r.charactersWithVerifiedRadicalAndStrokes || 0).toLocaleString() + '</strong></div>' +
            '<div class="sim-report-item"><span>Missing radical/stroke metadata</span><strong>' + (r.charactersMissingMetadata || 0).toLocaleString() + '</strong></div>' +
            '<div class="sim-report-item"><span>Indexed candidate pairs</span><strong>' + (r.totalCandidatePairs || 0).toLocaleString() + ' / ' + (r.totalPossiblePairs || 4498500).toLocaleString() + '</strong></div>' +
            '<div class="sim-report-item"><span>Validated similar groups</span><strong>' + (r.validatedSimilarGroups || 0).toLocaleString() + ' (' + (r.curatedGroups || 0) + ' curated + ' + (r.algorithmDetectedGroups || 0).toLocaleString() + ' detected)</strong></div>' +
            '<div class="sim-report-item"><span>Total unique character pairs</span><strong>' + (r.totalCharacterPairs || 0).toLocaleString() + '</strong></div>' +
            '<div class="sim-report-item"><span>Duplicate groups removed / Errors</span><strong>' + (r.duplicateGroupsRemoved || 0) + ' / ' + (r.processingErrors || 0) + '</strong></div>' +
          '</div>' +
        '</section>'
      );
    }

    function pickPracticeGroup(type) {
      var data = store.getData();
      if (ui.practiceGroupId) {
        var pinned = store.getGroup(ui.practiceGroupId);
        if (pinned && (type !== "context" || pinned.sentenceQuiz || pinned.characters.some(function (c) { return c.examples && c.examples.length; }))) {
          return pinned;
        }
      }
      var pool = data.groups;
      if (type === "difference" || type === "context") {
        var curated = pool.filter(function (g) {
          return type === "context" ? !!g.sentenceQuiz : g.curated;
        });
        if (curated.length) pool = curated;
      } else {
        // Favor high-similarity & curated groups 65% of the time, full dataset 35%
        var high = pool.filter(function (g) { return g.curated || g.similarityScore >= 86; });
        if (high.length && Math.random() < 0.65) pool = high;
      }
      return pool[Math.floor(Math.random() * pool.length)];
    }

    function buildPracticeQuestion() {
      var type = ui.practiceType;
      var group = pickPracticeGroup(type);
      var script = store.getState().script;
      ui.practiceAnswered = false;
      ui.practiceSelected = null;
      ui.practiceMatchLeft = null;
      ui.practiceMatchSolved = {};
      ui.practiceMemoryRevealed = false;

      if (type === "identify") {
        var target = group.characters[Math.floor(Math.random() * group.characters.length)];
        var options = group.characters.map(function (c) {
          return { id: c.traditional, label: c.meaning.split(";").slice(0, 2).join("; "), char: c };
        });
        // Ensure at least 3 options if group has 2 chars
        if (options.length < 3) {
          var allG = store.getData().groups;
          var extraG = allG[Math.floor(Math.random() * Math.min(allG.length, 100))];
          if (extraG && extraG.characters[0] && extraG.characters[0].traditional !== target.traditional) {
            options.push({ id: extraG.characters[0].traditional, label: extraG.characters[0].meaning.split(";")[0], char: extraG.characters[0] });
          }
        }
        ui.practiceItem = {
          type: type,
          group: group,
          target: target,
          options: shuffle(options),
        };
      } else if (type === "difference") {
        var curatedAll = store.getData().groups.filter(function (g) { return g.curated && g.groupId !== group.groupId; });
        var distractors = shuffle(curatedAll).slice(0, 2).map(function (g) {
          return { id: g.groupId, label: g.differences };
        });
        var opts = shuffle([{ id: group.groupId, label: group.differences }].concat(distractors));
        ui.practiceItem = {
          type: type,
          group: group,
          pairA: group.characters[0],
          pairB: group.characters[1] || group.characters[0],
          options: opts,
        };
      } else if (type === "context") {
        var promptText, answerChar, transPinyin, transEn;
        if (group.sentenceQuiz) {
          promptText = script === "simplified" ? group.sentenceQuiz.sentenceSimp : group.sentenceQuiz.sentenceTrad;
          answerChar = group.sentenceQuiz.answer;
          transPinyin = group.sentenceQuiz.pinyin;
          transEn = group.sentenceQuiz.english;
        } else {
          var tgt = group.characters.find(function (c) { return c.examples && c.examples.length; }) || group.characters[0];
          var ex = tgt.examples[0];
          var wordText = script === "simplified" ? ex.simplified : ex.traditional;
          var tgtGlyph = primaryChar(tgt, script);
          promptText = wordText.replace(tgtGlyph, "___");
          answerChar = tgt.traditional;
          transPinyin = ex.pinyin;
          transEn = ex.english;
        }
        var targetObj = group.characters.find(function (c) { return c.traditional === answerChar; }) || group.characters[0];
        var optsC = shuffle(group.characters.map(function (c) {
          return { id: c.traditional, label: primaryChar(c, script), sub: c.pinyin, char: c };
        }));
        ui.practiceItem = {
          type: type,
          group: group,
          promptText: promptText,
          answer: targetObj,
          transPinyin: transPinyin,
          transEn: transEn,
          options: optsC,
        };
      } else if (type === "matching") {
        var subset = group.characters.slice(0, 4);
        var matchMode = Math.random() < 0.5 ? "pinyin" : "meaning";
        ui.practiceItem = {
          type: type,
          group: group,
          matchMode: matchMode,
          leftItems: subset,
          rightItems: shuffle(subset.map(function (c) {
            var txt = matchMode === "pinyin"
              ? c.pinyin
              : c.meaning.split(";")[0];
            return { id: c.traditional, label: txt };
          })),
        };
      } else {
        // memory
        ui.practiceItem = {
          type: "memory",
          group: group,
          pairA: group.characters[0],
          pairB: group.characters[1] || group.characters[0],
        };
      }
    }

    function renderPracticeHtml() {
      if (!ui.practiceItem || ui.practiceItem.type !== ui.practiceType) {
        buildPracticeQuestion();
      }
      var item = ui.practiceItem;
      var group = item.group;
      var script = store.getState().script;
      var qStats = store.getState().quizStats || { total: 0, correct: 0 };
      var acc = qStats.total ? Math.round((qStats.correct / qStats.total) * 100) : 0;

      var typeTabs = EXERCISE_TYPES.map(function (t) {
        var on = ui.practiceType === t.id;
        return '<button type="button" class="sim-chip' + (on ? " is-active" : "") + '" data-sim-ex-type="' + t.id + '" aria-pressed="' + on + '">' + escapeHtml(t.label) + '</button>';
      }).join("");

      var bodyHtml = "";
      if (item.type === "identify") {
        var tChar = primaryChar(item.target, script);
        bodyHtml =
          '<p class="sim-ex-prompt">Select the correct meaning for this character:</p>' +
          '<div class="sim-ex-hero">' +
            '<button type="button" class="sim-hanzi-speak" data-sim-speak="' + escapeHtml(tChar) + '" title="Hear pronunciation">' + escapeHtml(tChar) + '</button>' +
            '<span class="sim-muted">Confused with: ' + group.characters.map(function (c) { return primaryChar(c, script); }).join(" · ") + '</span>' +
          '</div>' +
          '<div class="sim-ex-options">' +
            item.options.map(function (o) {
              var cls = "sim-ex-opt";
              if (ui.practiceAnswered) {
                if (o.id === item.target.traditional) cls += " is-correct";
                else if (ui.practiceSelected === o.id) cls += " is-wrong";
              }
              return '<button type="button" class="' + cls + '" data-sim-ans="' + escapeHtml(o.id) + '"' + (ui.practiceAnswered ? " disabled" : "") + '>' + escapeHtml(o.label) + '</button>';
            }).join("") +
          '</div>';
      } else if (item.type === "difference") {
        var aChar = primaryChar(item.pairA, script);
        var bChar = primaryChar(item.pairB, script);
        bodyHtml =
          '<p class="sim-ex-prompt">What is the main visual difference between these two characters?</p>' +
          '<div class="sim-ex-pair-hero">' +
            '<button type="button" class="sim-hanzi-speak" data-sim-speak="' + escapeHtml(aChar) + '">' + escapeHtml(aChar) + '</button>' +
            '<span class="sim-vs">vs</span>' +
            '<button type="button" class="sim-hanzi-speak" data-sim-speak="' + escapeHtml(bChar) + '">' + escapeHtml(bChar) + '</button>' +
          '</div>' +
          '<div class="sim-ex-options sim-ex-options--stack">' +
            item.options.map(function (o) {
              var cls = "sim-ex-opt";
              if (ui.practiceAnswered) {
                if (o.id === group.groupId) cls += " is-correct";
                else if (ui.practiceSelected === o.id) cls += " is-wrong";
              }
              return '<button type="button" class="' + cls + '" data-sim-ans="' + escapeHtml(o.id) + '"' + (ui.practiceAnswered ? " disabled" : "") + '>' + escapeHtml(o.label) + '</button>';
            }).join("") +
          '</div>';
      } else if (item.type === "context") {
        bodyHtml =
          '<p class="sim-ex-prompt">Choose the correct character to complete the sentence:</p>' +
          '<div class="sim-ex-sentence">' +
            '<p class="sim-ex-sentence-zh">' + escapeHtml(item.promptText) + '</p>' +
            '<p class="sim-muted">' + escapeHtml(item.transEn) + '</p>' +
          '</div>' +
          '<div class="sim-ex-options">' +
            item.options.map(function (o) {
              var cls = "sim-ex-opt sim-ex-opt--hanzi";
              if (ui.practiceAnswered) {
                if (o.id === item.answer.traditional) cls += " is-correct";
                else if (ui.practiceSelected === o.id) cls += " is-wrong";
              }
              return '<button type="button" class="' + cls + '" data-sim-ans="' + escapeHtml(o.id) + '"' + (ui.practiceAnswered ? " disabled" : "") + '>' +
                '<strong>' + escapeHtml(o.label) + '</strong>' +
                (ui.practiceAnswered ? '<small>' + escapeHtml(o.sub) + '</small>' : '') +
              '</button>';
            }).join("") +
          '</div>';
      } else if (item.type === "matching") {
        var allSolved = Object.keys(ui.practiceMatchSolved).length >= item.leftItems.length;
        bodyHtml =
          '<p class="sim-ex-prompt">Match each similar character on the left with its correct ' + (item.matchMode === "pinyin" ? "Pinyin" : "English meaning") + ' on the right:</p>' +
          '<div class="sim-match-board">' +
            '<div class="sim-match-col">' +
              item.leftItems.map(function (c) {
                var solved = !!ui.practiceMatchSolved[c.traditional];
                var sel = ui.practiceMatchLeft === c.traditional;
                return '<button type="button" class="sim-match-btn sim-match-btn--hanzi' + (solved ? " is-solved" : "") + (sel ? " is-selected" : "") + '" data-sim-match-left="' + escapeHtml(c.traditional) + '"' + (solved ? " disabled" : "") + '>' + escapeHtml(primaryChar(c, script)) + '</button>';
              }).join("") +
            '</div>' +
            '<div class="sim-match-col">' +
              item.rightItems.map(function (rItem) {
                var solved = !!ui.practiceMatchSolved[rItem.id];
                return '<button type="button" class="sim-match-btn' + (solved ? " is-solved" : "") + '" data-sim-match-right="' + escapeHtml(rItem.id) + '"' + (solved ? " disabled" : "") + '>' + escapeHtml(rItem.label) + '</button>';
              }).join("") +
            '</div>' +
          '</div>';
        if (allSolved) ui.practiceAnswered = true;
      } else {
        // Memory practice
        var mA = primaryChar(item.pairA, script);
        var mB = primaryChar(item.pairB, script);
        bodyHtml =
          '<p class="sim-ex-prompt">Look at these two similar characters. Can you remember their meanings, pronunciations, and visual difference?</p>' +
          '<div class="sim-ex-pair-hero">' +
            '<button type="button" class="sim-hanzi-speak" data-sim-speak="' + escapeHtml(mA) + '">' + escapeHtml(mA) + '</button>' +
            '<span class="sim-vs">vs</span>' +
            '<button type="button" class="sim-hanzi-speak" data-sim-speak="' + escapeHtml(mB) + '">' + escapeHtml(mB) + '</button>' +
          '</div>' +
          (!ui.practiceMemoryRevealed
            ? '<div class="sim-ex-center"><button type="button" class="primary-button" data-sim-mem-reveal>Show difference &amp; answer</button></div>'
            : '<div class="sim-ex-memory-reveal">' +
                '<div class="sim-ex-mem-cards">' +
                  '<div class="sim-ex-mem-card"><strong>' + escapeHtml(mA) + '</strong> <span class="tone-t' + item.pairA.tone + '">' + escapeHtml(item.pairA.pinyin) + '</span> · ' + escapeHtml(item.pairA.meaning) + '</div>' +
                  '<div class="sim-ex-mem-card"><strong>' + escapeHtml(mB) + '</strong> <span class="tone-t' + item.pairB.tone + '">' + escapeHtml(item.pairB.pinyin) + '</span> · ' + escapeHtml(item.pairB.meaning) + '</div>' +
                '</div>' +
                (!ui.practiceAnswered
                  ? '<div class="sim-ex-rate">' +
                      '<button type="button" class="sim-rate-btn sim-rate-btn--good" data-sim-mem-rate="1">✓ Got it!</button>' +
                      '<button type="button" class="sim-rate-btn sim-rate-btn--retry" data-sim-mem-rate="0">↻ Need more practice</button>' +
                    '</div>'
                  : '') +
              '</div>');
      }

      var feedbackHtml = "";
      if (ui.practiceAnswered) {
        var pronList = group.characters.map(function (c) {
          var g = primaryChar(c, script);
          return '<button type="button" class="sim-pron-chip" data-sim-speak="' + escapeHtml(g) + '">🔊 ' + escapeHtml(g) + ' <span class="tone-t' + c.tone + '">' + escapeHtml(c.pinyin) + '</span> (' + escapeHtml(c.meaning.split(";")[0]) + ')</button>';
        }).join("");
        feedbackHtml =
          '<div class="sim-ex-feedback" role="status" aria-live="polite">' +
            '<p><strong>Difference:</strong> ' + escapeHtml(group.differences) + '</p>' +
            (group.learningTip ? '<p><strong>Memory tip:</strong> ' + escapeHtml(group.learningTip) + '</p>' : '') +
            '<div class="sim-pron-row">' + pronList + '</div>' +
            '<div class="sim-ex-next-row">' +
              '<button type="button" class="primary-button" data-sim-next-q>Next question →</button>' +
              '<button type="button" class="sim-chip" data-sim-open="' + escapeHtml(group.groupId) + '">Open full comparison</button>' +
            '</div>' +
          '</div>';
      }

      return (
        '<section class="sim-panel">' +
          '<div class="sim-ex-header">' +
            '<div class="sim-chip-row">' + typeTabs + '</div>' +
            '<div class="sim-ex-score">Score: <strong>' + qStats.correct + ' / ' + qStats.total + '</strong> (' + acc + '%)</div>' +
          '</div>' +
          (ui.practiceGroupId ? '<div class="sim-pinned-banner">Practising group: <strong>' + group.characters.map(function (c) { return primaryChar(c, script); }).join(" / ") + '</strong> <button type="button" class="sim-chip" data-sim-unpin>Switch to all groups</button></div>' : '') +
          '<div class="sim-ex-card">' + bodyHtml + feedbackHtml + '</div>' +
        '</section>'
      );
    }

    function renderDetailModalHtml() {
      if (!ui.activeGroupId) return "";
      var group = store.getGroup(ui.activeGroupId);
      if (!group) return "";
      var script = store.getState().script;
      var learned = store.isLearned(group.groupId);
      var bookmarked = store.isBookmarked(group.groupId);
      var pairs = group.pairs && group.pairs.length ? group.pairs : [{ a: group.characters[0].traditional, b: (group.characters[1] || group.characters[0]).traditional, score: group.similarityScore }];
      if (ui.activePairIdx >= pairs.length) ui.activePairIdx = 0;
      var activePair = pairs[ui.activePairIdx];
      var charAObj = group.characters.find(function (c) { return c.traditional === activePair.a; }) || group.characters[0];
      var charBObj = group.characters.find(function (c) { return c.traditional === activePair.b; }) || group.characters[1] || group.characters[0];
      var glyphA = primaryChar(charAObj, script);
      var glyphB = primaryChar(charBObj, script);
      var tier = tierInfo(activePair.score);

      var pairTabs = pairs.length > 1
        ? '<div class="sim-pair-tabs" role="group" aria-label="Select character pair to compare">' +
            pairs.map(function (p, idx) {
              var ca = group.characters.find(function (c) { return c.traditional === p.a; }) || { traditional: p.a, simplified: p.a };
              var cb = group.characters.find(function (c) { return c.traditional === p.b; }) || { traditional: p.b, simplified: p.b };
              return '<button type="button" class="sim-chip' + (idx === ui.activePairIdx ? " is-active" : "") + '" data-sim-pair-idx="' + idx + '">' +
                escapeHtml(primaryChar(ca, script)) + ' vs ' + escapeHtml(primaryChar(cb, script)) + ' (' + p.score + '%)</button>';
            }).join("") +
          '</div>'
        : '';

      var tradSimpDiffNote = "";
      var differing = group.characters.filter(function (c) { return c.traditional !== c.simplified; });
      if (differing.length) {
        tradSimpDiffNote =
          '<div class="sim-detail-box sim-detail-box--script">' +
            '<h3>Traditional vs Simplified forms</h3>' +
            '<p>' + differing.map(function (c) {
              return '<strong>' + escapeHtml(c.traditional) + '</strong> (Traditional) ↔ <strong>' + escapeHtml(c.simplified) + '</strong> (Simplified)';
            }).join(" · ") + '. Both represent the same underlying character and are never counted as separate confusing characters.</p>' +
          '</div>';
      }

      var tableRows = [
        ["Character (" + (script === "simplified" ? "Simplified" : "Traditional") + ")", '<strong class="sim-tbl-hanzi">' + escapeHtml(glyphA) + '</strong>', '<strong class="sim-tbl-hanzi">' + escapeHtml(glyphB) + '</strong>'],
        ["Other script form", escapeHtml(secondaryChar(charAObj, script) || "Same"), escapeHtml(secondaryChar(charBObj, script) || "Same")],
        ["Pinyin & Tone", '<span class="tone-t' + charAObj.tone + '">' + escapeHtml(charAObj.pinyin) + '</span> (Tone ' + charAObj.tone + ')', '<span class="tone-t' + charBObj.tone + '">' + escapeHtml(charBObj.pinyin) + '</span> (Tone ' + charBObj.tone + ')'],
        ["English meaning", escapeHtml(charAObj.meaning), escapeHtml(charBObj.meaning)],
        ["Hindi meaning", escapeHtml(charAObj.hindi || "Unavailable"), escapeHtml(charBObj.hindi || "Unavailable")],
        ["Stroke count", charAObj.strokeCount != null ? String(charAObj.strokeCount) : '<span class="sim-muted">Unavailable</span>', charBObj.strokeCount != null ? String(charBObj.strokeCount) : '<span class="sim-muted">Unavailable</span>'],
        ["Radical", charAObj.radical ? escapeHtml(charAObj.radical) : '<span class="sim-muted">Unavailable</span>', charBObj.radical ? escapeHtml(charBObj.radical) : '<span class="sim-muted">Unavailable</span>'],
        ["MOE Frequency Rank", charAObj.rank ? "#" + charAObj.rank : "Unavailable", charBObj.rank ? "#" + charBObj.rank : "Unavailable"],
      ];

      var cardsAllHtml = group.characters.map(function (c) {
        var g = primaryChar(c, script);
        var alt = secondaryChar(c, script);
        var exHtml = (c.examples || []).map(function (ex) {
          var w = script === "simplified" ? ex.simplified : ex.traditional;
          return '<button type="button" class="sim-ex-word" data-sim-speak="' + escapeHtml(w) + '"><strong>' + escapeHtml(w) + '</strong> <em>' + escapeHtml(ex.pinyin) + '</em> <span>' + escapeHtml(ex.english) + '</span></button>';
        }).join("");
        return (
          '<div class="sim-detail-char-card">' +
            '<div class="sim-detail-char-top">' +
              '<button type="button" class="sim-hanzi-speak" data-sim-speak="' + escapeHtml(g) + '" title="Tap to hear">' + escapeHtml(g) + '</button>' +
              '<div>' +
                '<div class="sim-detail-pinyin tone-t' + c.tone + '">' + escapeHtml(c.pinyin) + ' <small>Tone ' + c.tone + '</small></div>' +
                (alt ? '<div class="sim-detail-alt">' + (script === "simplified" ? "Traditional: " : "Simplified: ") + escapeHtml(alt) + '</div>' : '') +
                '<div class="sim-detail-meaning">' + escapeHtml(c.meaning) + '</div>' +
                (c.hindi ? '<div class="sim-detail-hindi">' + escapeHtml(c.hindi) + '</div>' : '') +
                '<div class="sim-detail-meta-line">Strokes: ' + (c.strokeCount != null ? c.strokeCount : "Unavailable") + ' · Radical: ' + (c.radical || "Unavailable") + '</div>' +
              '</div>' +
            '</div>' +
            (exHtml ? '<div class="sim-detail-examples"><span class="sim-examples-label">Common words:</span>' + exHtml + '</div>' : '') +
          '</div>'
        );
      }).join("");

      return (
        '<div class="character-detail-overlay" data-sim-modal-backdrop>' +
          '<section class="character-detail sim-detail-dialog" role="dialog" aria-modal="true" aria-labelledby="sim-detail-title">' +
            '<button type="button" class="character-detail__close" data-sim-close aria-label="Close comparison">×</button>' +
            '<div class="sim-detail-head">' +
              '<div>' +
                '<p class="eyebrow">Character comparison · ' + escapeHtml(group.groupId) + '</p>' +
                '<h2 id="sim-detail-title">' + group.characters.map(function (c) { return primaryChar(c, script); }).join("  vs  ") + '</h2>' +
              '</div>' +
              '<span class="sim-score-pill ' + tier.cls + '">' + activePair.score + '% · ' + tier.label + '</span>' +
            '</div>' +
            '<div class="sim-detail-actions">' +
              '<button type="button" class="sim-chip' + (learned ? " is-active" : "") + '" data-sim-learned="' + escapeHtml(group.groupId) + '">' + (learned ? "✓ Learned" : "○ Mark as learned") + '</button>' +
              '<button type="button" class="sim-chip' + (bookmarked ? " is-active" : "") + '" data-sim-bookmark="' + escapeHtml(group.groupId) + '">' + (bookmarked ? "★ Bookmarked" : "☆ Bookmark") + '</button>' +
              '<button type="button" class="primary-button" data-sim-practise-group="' + escapeHtml(group.groupId) + '">Practise this group</button>' +
            '</div>' +
            pairTabs +
            '<div class="sim-detail-visual-compare">' +
              '<div class="sim-compare-hero-card">' +
                '<button type="button" class="sim-hanzi-speak sim-hanzi-speak--xl" data-sim-speak="' + escapeHtml(glyphA) + '">' + escapeHtml(glyphA) + '</button>' +
                '<span class="sim-legend-dot sim-legend-dot--a">Unique to ' + escapeHtml(glyphA) + '</span>' +
              '</div>' +
              '<div class="sim-live-diff-box">' +
                '<canvas width="144" height="144" data-sim-detail-canvas data-char-a="' + escapeHtml(glyphA) + '" data-char-b="' + escapeHtml(glyphB) + '"></canvas>' +
                '<small>Highlighted visual diff</small>' +
              '</div>' +
              '<div class="sim-compare-hero-card">' +
                '<button type="button" class="sim-hanzi-speak sim-hanzi-speak--xl" data-sim-speak="' + escapeHtml(glyphB) + '">' + escapeHtml(glyphB) + '</button>' +
                '<span class="sim-legend-dot sim-legend-dot--b">Unique to ' + escapeHtml(glyphB) + '</span>' +
              '</div>' +
            '</div>' +
            '<div class="sim-detail-box">' +
              '<h3>Visual difference &amp; stroke notes</h3>' +
              '<p>' + escapeHtml(group.differences) + '</p>' +
              (group.learningTip ? '<p><strong>Memory trick:</strong> ' + escapeHtml(group.learningTip) + '</p>' : '') +
              (group.commonMistakes ? '<p><strong>Common mistake:</strong> ' + escapeHtml(group.commonMistakes) + '</p>' : '') +
            '</div>' +
            (group.sentenceQuiz
              ? '<div class="sim-detail-box">' +
                  '<h3>Example sentence</h3>' +
                  '<p class="sim-sentence-example">' +
                    '<button type="button" class="sim-pron-chip" data-sim-speak="' + escapeHtml((script === "simplified" ? group.sentenceQuiz.sentenceSimp : group.sentenceQuiz.sentenceTrad).replace("___", primaryChar(group.characters.find(function (c) { return c.traditional === group.sentenceQuiz.answer; }) || charAObj, script))) + '">🔊 ' +
                    escapeHtml((script === "simplified" ? group.sentenceQuiz.sentenceSimp : group.sentenceQuiz.sentenceTrad).replace("___", primaryChar(group.characters.find(function (c) { return c.traditional === group.sentenceQuiz.answer; }) || charAObj, script))) +
                    '</button><br />' +
                    '<small>' + escapeHtml(group.sentenceQuiz.pinyin) + ' — ' + escapeHtml(group.sentenceQuiz.english) + '</small>' +
                  '</p>' +
                '</div>'
              : '') +
            tradSimpDiffNote +
            '<div class="sim-table-wrap">' +
              '<table class="sim-compare-table"><thead><tr><th>Property</th><th>' + escapeHtml(glyphA) + '</th><th>' + escapeHtml(glyphB) + '</th></tr></thead><tbody>' +
                tableRows.map(function (r) {
                  return '<tr><th>' + r[0] + '</th><td>' + r[1] + '</td><td>' + r[2] + '</td></tr>';
                }).join("") +
              '</tbody></table>' +
            '</div>' +
            '<h3>All characters in this group</h3>' +
            '<div class="sim-detail-chars-grid">' + cardsAllHtml + '</div>' +
          '</section>' +
        '</div>'
      );
    }

    function paintCanvases() {
      if (!engine) return;
      var liveCanvas = host.querySelector("[data-sim-live-canvas]");
      if (liveCanvas) {
        engine.drawDiffCanvas(liveCanvas, ui.compareA, ui.compareB);
      }
      var detailCanvas = host.querySelector("[data-sim-detail-canvas]");
      if (detailCanvas) {
        engine.drawDiffCanvas(
          detailCanvas,
          detailCanvas.getAttribute("data-char-a"),
          detailCanvas.getAttribute("data-char-b")
        );
      }
    }

    function render() {
      var body =
        ui.mode === "browse"
          ? renderBrowseHtml()
          : ui.mode === "compare"
            ? renderCompareHtml()
            : renderPracticeHtml();

      host.innerHTML = renderStatsHtml() + renderTopBarHtml() + body + renderDetailModalHtml();
      paintCanvases();
    }

    // Delegated event handling so re-renders stay ultra-fast and leak-free
    host.addEventListener("click", function (e) {
      var target = e.target;
      if (!target || !target.closest) return;

      var modeBtn = target.closest("[data-sim-mode]");
      if (modeBtn) {
        ui.mode = modeBtn.getAttribute("data-sim-mode");
        render();
        return;
      }

      var scriptBtn = target.closest("[data-sim-script]");
      if (scriptBtn) {
        store.setScript(scriptBtn.getAttribute("data-sim-script"));
        render();
        return;
      }

      var catBtn = target.closest("[data-sim-cat]");
      if (catBtn) {
        ui.category = catBtn.getAttribute("data-sim-cat");
        ui.page = 1;
        render();
        return;
      }

      var pageBtn = target.closest("[data-sim-page]");
      if (pageBtn && !pageBtn.disabled) {
        ui.page = parseInt(pageBtn.getAttribute("data-sim-page"), 10) || 1;
        render();
        window.scrollTo(0, 0);
        return;
      }

      var speakBtn = target.closest("[data-sim-speak]");
      if (speakBtn) {
        speakZh(speakBtn.getAttribute("data-sim-speak"));
        return;
      }

      var bmBtn = target.closest("[data-sim-bookmark]");
      if (bmBtn) {
        store.toggleBookmark(bmBtn.getAttribute("data-sim-bookmark"));
        render();
        return;
      }

      var learnBtn = target.closest("[data-sim-learned]");
      if (learnBtn) {
        store.toggleLearned(learnBtn.getAttribute("data-sim-learned"));
        render();
        return;
      }

      var openBtn = target.closest("[data-sim-open]");
      if (openBtn) {
        ui.activeGroupId = openBtn.getAttribute("data-sim-open");
        ui.activePairIdx = 0;
        store.recordRecent(ui.activeGroupId);
        render();
        return;
      }

      if (target.closest("[data-sim-close]") || target.matches("[data-sim-modal-backdrop]")) {
        ui.activeGroupId = null;
        render();
        return;
      }

      var pairIdxBtn = target.closest("[data-sim-pair-idx]");
      if (pairIdxBtn) {
        ui.activePairIdx = parseInt(pairIdxBtn.getAttribute("data-sim-pair-idx"), 10) || 0;
        render();
        return;
      }

      var pracGroupBtn = target.closest("[data-sim-practise-group]");
      if (pracGroupBtn) {
        ui.practiceGroupId = pracGroupBtn.getAttribute("data-sim-practise-group");
        ui.activeGroupId = null;
        ui.mode = "practice";
        ui.practiceItem = null;
        render();
        return;
      }

      if (target.closest("[data-sim-unpin]")) {
        ui.practiceGroupId = null;
        ui.practiceItem = null;
        render();
        return;
      }

      if (target.closest("[data-sim-cmp-swap]")) {
        var tmp = ui.compareA;
        ui.compareA = ui.compareB;
        ui.compareB = tmp;
        render();
        return;
      }

      var quickBtn = target.closest("[data-sim-quick]");
      if (quickBtn) {
        var parts = quickBtn.getAttribute("data-sim-quick").split(",");
        ui.compareA = parts[0] || "未";
        ui.compareB = parts[1] || "末";
        render();
        return;
      }

      if (target.closest("[data-sim-run-scan]") && engine && !ui.scanProgress) {
        var allChars = store.getData().allCharacters;
        ui.scanProgress = { percent: 1, stage: "Starting 3,000-character scan…" };
        render();
        engine.runFullDatasetScan(allChars, store.getState().script, function (p) {
          ui.scanProgress = p;
          render();
        }).then(function (res) {
          ui.scanProgress = null;
          ui.cachedScan = res;
          render();
        }).catch(function () {
          ui.scanProgress = null;
          render();
        });
        return;
      }

      if (target.closest("[data-sim-clear-cache]") && engine) {
        engine.clearCachedScan().then(function () {
          ui.cachedScan = null;
          render();
        });
        return;
      }

      var exTypeBtn = target.closest("[data-sim-ex-type]");
      if (exTypeBtn) {
        ui.practiceType = exTypeBtn.getAttribute("data-sim-ex-type");
        ui.practiceItem = null;
        render();
        return;
      }

      var ansBtn = target.closest("[data-sim-ans]");
      if (ansBtn && ui.practiceItem && !ui.practiceAnswered) {
        var val = ansBtn.getAttribute("data-sim-ans");
        ui.practiceSelected = val;
        ui.practiceAnswered = true;
        var expected =
          ui.practiceItem.type === "identify"
            ? ui.practiceItem.target.traditional
            : ui.practiceItem.type === "difference"
              ? ui.practiceItem.group.groupId
              : ui.practiceItem.answer.traditional;
        store.recordQuizResult(ui.practiceItem.type, ui.practiceItem.group.groupId, val === expected);
        render();
        return;
      }

      var matchL = target.closest("[data-sim-match-left]");
      if (matchL && ui.practiceItem) {
        ui.practiceMatchLeft = matchL.getAttribute("data-sim-match-left");
        render();
        return;
      }

      var matchR = target.closest("[data-sim-match-right]");
      if (matchR && ui.practiceItem && ui.practiceMatchLeft) {
        var rid = matchR.getAttribute("data-sim-match-right");
        if (rid === ui.practiceMatchLeft) {
          ui.practiceMatchSolved[rid] = true;
          ui.practiceMatchLeft = null;
          if (Object.keys(ui.practiceMatchSolved).length >= ui.practiceItem.leftItems.length) {
            ui.practiceAnswered = true;
            store.recordQuizResult("matching", ui.practiceItem.group.groupId, true);
          }
        } else {
          store.recordQuizResult("matching", ui.practiceItem.group.groupId, false);
          matchR.classList.add("is-wrong-flash");
        }
        render();
        return;
      }

      if (target.closest("[data-sim-mem-reveal]")) {
        ui.practiceMemoryRevealed = true;
        render();
        return;
      }

      var memRate = target.closest("[data-sim-mem-rate]");
      if (memRate && ui.practiceItem && !ui.practiceAnswered) {
        var ok = memRate.getAttribute("data-sim-mem-rate") === "1";
        ui.practiceAnswered = true;
        store.recordQuizResult("memory", ui.practiceItem.group.groupId, ok);
        render();
        return;
      }

      if (target.closest("[data-sim-next-q]")) {
        ui.practiceItem = null;
        render();
        return;
      }
    });

    var searchTimer = null;
    host.addEventListener("input", function (e) {
      var target = e.target;
      if (!target) return;
      if (target.matches("[data-sim-search]")) {
        ui.query = target.value;
        ui.page = 1;
        clearTimeout(searchTimer);
        searchTimer = setTimeout(function () {
          render();
          var inp = host.querySelector("[data-sim-search]");
          if (inp) {
            inp.focus();
            inp.setSelectionRange(inp.value.length, inp.value.length);
          }
        }, 120);
      } else if (target.matches("[data-sim-threshold]")) {
        var val = parseInt(target.value, 10) || 70;
        store.setThreshold(val);
        ui.page = 1;
        var labelEl = host.querySelector("[data-sim-threshold-val]");
        if (labelEl) labelEl.textContent = val + "%";
        clearTimeout(searchTimer);
        searchTimer = setTimeout(render, 80);
      } else if (target.matches("[data-sim-cmp-a]")) {
        if (target.value.trim()) {
          ui.compareA = target.value.trim().charAt(0);
          render();
          var inpA = host.querySelector("[data-sim-cmp-a]");
          if (inpA) inpA.focus();
        }
      } else if (target.matches("[data-sim-cmp-b]")) {
        if (target.value.trim()) {
          ui.compareB = target.value.trim().charAt(0);
          render();
          var inpB = host.querySelector("[data-sim-cmp-b]");
          if (inpB) inpB.focus();
        }
      }
    });

    host.addEventListener("change", function (e) {
      if (e.target && e.target.matches("[data-sim-status]")) {
        ui.status = e.target.value;
        ui.page = 1;
        render();
      }
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && ui.activeGroupId) {
        ui.activeGroupId = null;
        render();
      }
    });

    render();
    return { refresh: render };
  }

  var instances = [];

  function initAll() {
    document.querySelectorAll("[data-similar-host]").forEach(function (host) {
      if (host.__simMounted) return;
      host.__simMounted = true;
      var inst = mountHost(host);
      if (inst) instances.push(inst);
    });
  }

  window.SimilarCharactersUI = {
    refresh: function () {
      initAll();
      instances.forEach(function (inst) { inst.refresh(); });
    },
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initAll);
  } else {
    initAll();
  }
})();
