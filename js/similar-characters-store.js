(function () {
  "use strict";

  var STORAGE_KEY = "chinese-similar-characters-state-v1";

  var DEFAULT_STATE = {
    script: "traditional",
    threshold: 70,
    learnedGroups: {},
    bookmarks: {},
    recentGroups: [],
    quizStats: {
      total: 0,
      correct: 0,
      byType: {
        identify: { total: 0, correct: 0 },
        difference: { total: 0, correct: 0 },
        context: { total: 0, correct: 0 },
        matching: { total: 0, correct: 0 },
        memory: { total: 0, correct: 0 },
      },
      history: [],
    },
  };

  function fold(value) {
    return String(value || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  }

  function toneFromPinyin(value) {
    var first = String(value || "").split("/")[0].split(/\s+/)[0] || "";
    var dec = first.normalize("NFD");
    if (dec.indexOf("\u0304") >= 0) return 1;
    if (dec.indexOf("\u0301") >= 0) return 2;
    if (dec.indexOf("\u030c") >= 0) return 3;
    if (dec.indexOf("\u0300") >= 0) return 4;
    return 5;
  }

  function loadState() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return JSON.parse(JSON.stringify(DEFAULT_STATE));
      var parsed = JSON.parse(raw);
      return {
        script: parsed.script === "simplified" ? "simplified" : "traditional",
        threshold: typeof parsed.threshold === "number" ? Math.max(50, Math.min(95, parsed.threshold)) : 70,
        learnedGroups: parsed.learnedGroups && typeof parsed.learnedGroups === "object" ? parsed.learnedGroups : {},
        bookmarks: parsed.bookmarks && typeof parsed.bookmarks === "object" ? parsed.bookmarks : {},
        recentGroups: Array.isArray(parsed.recentGroups) ? parsed.recentGroups.slice(0, 30) : [],
        quizStats: parsed.quizStats && typeof parsed.quizStats === "object" ? parsed.quizStats : JSON.parse(JSON.stringify(DEFAULT_STATE.quizStats)),
      };
    } catch (e) {
      return JSON.parse(JSON.stringify(DEFAULT_STATE));
    }
  }

  var state = loadState();

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {}
  }

  var hydrated = null;

  function hydrate() {
    if (hydrated) return hydrated;
    var simPayload = window.__SIMILAR_CHARACTERS__;
    var charPayload = window.__CHARACTERS__;
    if (!simPayload || !Array.isArray(simPayload.groups)) return null;

    var charByTrad = {};
    if (charPayload && Array.isArray(charPayload.characters)) {
      charPayload.characters.forEach(function (c) {
        charByTrad[c.traditional] = c;
      });
    }
    var verifiedMeta = simPayload.verifiedMeta || {};

    var groups = [];
    var byId = {};
    var uniqueCharsInGroups = {};

    simPayload.groups.forEach(function (g) {
      var chars;
      if (simPayload.compact && Array.isArray(g.chars)) {
        chars = g.chars.map(function (trad) {
          var src = charByTrad[trad] || {};
          var vm = verifiedMeta[trad] || {};
          return {
            id: src.id || "",
            rank: src.rank || null,
            learningRank: src.learningRank || null,
            traditional: trad,
            simplified: src.simplified || trad,
            pinyin: src.pinyin || "",
            tone: toneFromPinyin(src.pinyin),
            meaning: src.english || "Unavailable",
            hindi: src.hindi || "",
            strokeCount: typeof vm.strokeCount === "number" ? vm.strokeCount : null,
            radical: vm.radical || null,
            examples: Array.isArray(src.examples) ? src.examples.slice(0, 3) : [],
          };
        });
      } else {
        chars = g.characters || [];
      }

      var pairs;
      if (simPayload.compact && Array.isArray(g.pairs) && g.pairs.length && Array.isArray(g.pairs[0])) {
        pairs = g.pairs.map(function (p) {
          return {
            a: p[0],
            b: p[1],
            score: p[2],
            tradScore: p[3],
            simpScore: p[4],
            pixelSim: p[5],
            structSim: p[6],
            compSim: p[7],
          };
        });
      } else {
        pairs = g.pairs || [];
      }

      var searchBlob = chars
        .map(function (c) {
          return [c.traditional, c.simplified, c.pinyin, fold(c.pinyin), c.meaning, c.hindi, c.radical || ""].join(" ");
        })
        .join(" ")
        .toLowerCase();

      chars.forEach(function (c) {
        uniqueCharsInGroups[c.traditional] = true;
      });

      var item = {
        groupId: g.groupId,
        category: g.category,
        tags: g.tags || [g.category],
        classifications: g.classifications || ["visually_similar"],
        curated: !!g.curated,
        characters: chars,
        similarityScore: g.similarityScore,
        averageSimilarity: g.averageSimilarity || g.similarityScore,
        pairs: pairs,
        differences: g.differences || "",
        learningTip: g.learningTip || "",
        commonMistakes: g.commonMistakes || "",
        sentenceQuiz: g.sentenceQuiz || null,
        searchBlob: searchBlob,
      };
      groups.push(item);
      byId[item.groupId] = item;
    });

    hydrated = {
      meta: simPayload.meta || {},
      validationReport: (simPayload.meta && simPayload.meta.validationReport) || {},
      groups: groups,
      byId: byId,
      allCharacters: (charPayload && charPayload.characters) || [],
      uniqueCharCount: Object.keys(uniqueCharsInGroups).length,
    };
    return hydrated;
  }

  function getStats() {
    var data = hydrate();
    if (!data) return null;
    var report = data.validationReport || {};
    var learnedChars = {};
    Object.keys(state.learnedGroups).forEach(function (gid) {
      var g = data.byId[gid];
      if (!g) return;
      g.characters.forEach(function (c) {
        learnedChars[c.traditional] = true;
      });
    });
    var learnedCharCount = Object.keys(learnedChars).length;
    var totalAnalyzed = report.successfullyAnalyzedCharacters || data.allCharacters.length || 3000;
    return {
      totalCharactersAnalyzed: totalAnalyzed,
      totalGroups: data.groups.length,
      totalPairs: report.totalCharacterPairs || 0,
      learnedCharacters: learnedCharCount,
      remainingCharacters: Math.max(0, data.uniqueCharCount - learnedCharCount),
      learnedGroupsCount: Object.keys(state.learnedGroups).length,
      bookmarksCount: Object.keys(state.bookmarks).length,
      quizTotal: state.quizStats.total || 0,
      quizCorrect: state.quizStats.correct || 0,
    };
  }

  function filterGroups(opts) {
    var data = hydrate();
    if (!data) return [];
    var category = (opts && opts.category) || "all";
    var query = fold((opts && opts.query) || "").trim();
    var threshold = typeof (opts && opts.threshold) === "number" ? opts.threshold : state.threshold;
    var status = (opts && opts.status) || "all";

    return data.groups.filter(function (g) {
      if (g.similarityScore < threshold && !g.curated) return false;
      if (g.curated && g.similarityScore < Math.min(threshold, 65)) return false;

      if (category === "bookmarked") {
        if (!state.bookmarks[g.groupId]) return false;
      } else if (category !== "all") {
        if (g.tags.indexOf(category) < 0 && g.category !== category) return false;
      }

      if (status === "learned" && !state.learnedGroups[g.groupId]) return false;
      if (status === "unlearned" && state.learnedGroups[g.groupId]) return false;

      if (query) {
        if (g.searchBlob.indexOf(query) < 0 && g.differences.toLowerCase().indexOf(query) < 0) {
          return false;
        }
      }
      return true;
    });
  }

  window.SimilarCharactersStore = {
    getData: hydrate,
    getState: function () { return state; },
    getStats: getStats,
    filterGroups: filterGroups,
    getGroup: function (groupId) {
      var data = hydrate();
      return data ? data.byId[groupId] || null : null;
    },
    setScript: function (script) {
      state.script = script === "simplified" ? "simplified" : "traditional";
      saveState();
    },
    setThreshold: function (val) {
      state.threshold = Math.max(50, Math.min(95, Number(val) || 70));
      saveState();
    },
    toggleLearned: function (groupId) {
      if (state.learnedGroups[groupId]) {
        delete state.learnedGroups[groupId];
      } else {
        state.learnedGroups[groupId] = Date.now();
      }
      saveState();
      return !!state.learnedGroups[groupId];
    },
    isLearned: function (groupId) {
      return !!state.learnedGroups[groupId];
    },
    toggleBookmark: function (groupId) {
      if (state.bookmarks[groupId]) {
        delete state.bookmarks[groupId];
      } else {
        state.bookmarks[groupId] = true;
      }
      saveState();
      return !!state.bookmarks[groupId];
    },
    isBookmarked: function (groupId) {
      return !!state.bookmarks[groupId];
    },
    recordRecent: function (groupId) {
      state.recentGroups = [groupId].concat(
        state.recentGroups.filter(function (id) { return id !== groupId; })
      ).slice(0, 20);
      saveState();
    },
    recordQuizResult: function (type, groupId, isCorrect) {
      state.quizStats.total = (state.quizStats.total || 0) + 1;
      if (isCorrect) state.quizStats.correct = (state.quizStats.correct || 0) + 1;
      if (!state.quizStats.byType) state.quizStats.byType = {};
      if (!state.quizStats.byType[type]) state.quizStats.byType[type] = { total: 0, correct: 0 };
      state.quizStats.byType[type].total += 1;
      if (isCorrect) state.quizStats.byType[type].correct += 1;
      if (!Array.isArray(state.quizStats.history)) state.quizStats.history = [];
      state.quizStats.history.unshift({
        type: type,
        groupId: groupId,
        correct: !!isCorrect,
        at: Date.now(),
      });
      state.quizStats.history = state.quizStats.history.slice(0, 50);
      if (groupId) {
        state.recentGroups = [groupId].concat(
          state.recentGroups.filter(function (id) { return id !== groupId; })
        ).slice(0, 20);
      }
      saveState();
    },
  };
})();
