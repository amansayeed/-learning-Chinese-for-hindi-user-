(function () {
  "use strict";

  var DB_NAME = "chinese-learning-db";
  var DB_VERSION = 1;
  var STORE_NAME = "measure_words_progress";
  var RECORD_KEY = "progress";
  var FALLBACK_KEY = "chinese-measure-words-progress-v1";
  var listeners = [];
  var dbInstance = null;
  var idbAvailable = false;
  var idbStatus = "initializing";

  function todayKey() {
    var d = new Date();
    return [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, "0"),
      String(d.getDate()).padStart(2, "0"),
    ].join("-");
  }

  function emptyState() {
    return {
      version: 1,
      learned: {},
      bookmarked: {},
      quiz: {
        total: 0,
        correct: 0,
        incorrectList: [],
      },
      daily: {},
      recent: [],
      updatedAt: "",
    };
  }

  function normalizeState(raw) {
    var base = emptyState();
    if (!raw || typeof raw !== "object") return base;
    if (raw.learned && typeof raw.learned === "object") base.learned = raw.learned;
    if (raw.bookmarked && typeof raw.bookmarked === "object") base.bookmarked = raw.bookmarked;
    if (raw.quiz && typeof raw.quiz === "object") {
      base.quiz.total = Number(raw.quiz.total) || 0;
      base.quiz.correct = Number(raw.quiz.correct) || 0;
      base.quiz.incorrectList = Array.isArray(raw.quiz.incorrectList)
        ? raw.quiz.incorrectList.slice(0, 50)
        : [];
    }
    if (raw.daily && typeof raw.daily === "object") base.daily = raw.daily;
    if (Array.isArray(raw.recent)) base.recent = raw.recent.slice(0, 15);
    if (raw.updatedAt) base.updatedAt = String(raw.updatedAt);
    return base;
  }

  function readLocalFallback() {
    try {
      var text = localStorage.getItem(FALLBACK_KEY);
      if (!text) return emptyState();
      return normalizeState(JSON.parse(text));
    } catch (e) {
      return emptyState();
    }
  }

  function writeLocalFallback(next) {
    try {
      localStorage.setItem(FALLBACK_KEY, JSON.stringify(next));
    } catch (e) {}
  }

  var state = readLocalFallback();

  function emit() {
    listeners.forEach(function (fn) {
      try {
        fn(state);
      } catch (e) {}
    });
  }

  function writeIndexedDB(next) {
    if (!dbInstance) return;
    try {
      var tx = dbInstance.transaction(STORE_NAME, "readwrite");
      var store = tx.objectStore(STORE_NAME);
      store.put({ key: RECORD_KEY, data: next });
    } catch (e) {}
  }

  function save() {
    state.updatedAt = new Date().toISOString();
    writeLocalFallback(state);
    writeIndexedDB(state);
    emit();
  }

  function touchDay() {
    var key = todayKey();
    if (!state.daily[key]) {
      state.daily[key] = { learned: 0, practiced: 0, quizAnswered: 0, quizCorrect: 0 };
    }
    return state.daily[key];
  }

  function touchRecent(id) {
    if (!id) return;
    state.recent = [id]
      .concat(
        state.recent.filter(function (item) {
          return item !== id;
        })
      )
      .slice(0, 15);
  }

  function openDatabase() {
    if (typeof window.indexedDB === "undefined" || !window.indexedDB) {
      idbAvailable = false;
      idbStatus = "localStorage-fallback";
      return;
    }
    try {
      var req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = function (event) {
        var db = event.target.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: "key" });
        }
      };
      req.onsuccess = function (event) {
        dbInstance = event.target.result;
        idbAvailable = true;
        idbStatus = "indexeddb";
        try {
          var tx = dbInstance.transaction(STORE_NAME, "readonly");
          var store = tx.objectStore(STORE_NAME);
          var getReq = store.get(RECORD_KEY);
          getReq.onsuccess = function () {
            var rec = getReq.result;
            if (rec && rec.data) {
              var idbState = normalizeState(rec.data);
              if (!state.updatedAt || (idbState.updatedAt && idbState.updatedAt >= state.updatedAt)) {
                state = idbState;
                writeLocalFallback(state);
                emit();
              } else {
                writeIndexedDB(state);
              }
            } else {
              writeIndexedDB(state);
            }
          };
        } catch (e) {}
      };
      req.onerror = function () {
        idbAvailable = false;
        idbStatus = "localStorage-fallback";
      };
    } catch (e) {
      idbAvailable = false;
      idbStatus = "localStorage-fallback";
    }
  }

  openDatabase();

  function toggleLearned(id) {
    if (!id) return false;
    var on = !state.learned[id];
    if (on) {
      state.learned[id] = { learnedAt: new Date().toISOString() };
      touchRecent(id);
      touchDay().learned += 1;
    } else {
      delete state.learned[id];
    }
    save();
    return on;
  }

  function toggleBookmark(id) {
    if (!id) return false;
    var on = !state.bookmarked[id];
    if (on) state.bookmarked[id] = true;
    else delete state.bookmarked[id];
    save();
    return on;
  }

  function recordPractice(id) {
    if (!id) return;
    touchRecent(id);
    touchDay().practiced += 1;
    save();
  }

  function recordQuizAnswer(entry) {
    if (!entry) return;
    var correct = !!entry.correct;
    state.quiz.total += 1;
    if (correct) state.quiz.correct += 1;
    var day = touchDay();
    day.quizAnswered += 1;
    if (correct) day.quizCorrect += 1;
    if (entry.id) touchRecent(entry.id);
    if (!correct) {
      state.quiz.incorrectList.unshift({
        id: entry.id || "",
        type: entry.type || "quiz",
        question: entry.question || "",
        userAnswer: entry.userAnswer || "",
        correctAnswer: entry.correctAnswer || "",
        explanation: entry.explanation || "",
        at: new Date().toISOString(),
      });
      state.quiz.incorrectList = state.quiz.incorrectList.slice(0, 50);
    }
    save();
  }

  function removeIncorrect(index) {
    if (index < 0 || index >= state.quiz.incorrectList.length) return;
    state.quiz.incorrectList.splice(index, 1);
    save();
  }

  function resetProgress() {
    state = emptyState();
    save();
  }

  function getStats(totalWords) {
    var total = Number(totalWords) || 0;
    var learned = Object.keys(state.learned).length;
    var bookmarked = Object.keys(state.bookmarked).length;
    var qTotal = state.quiz.total || 0;
    var qCorrect = state.quiz.correct || 0;
    var accuracy = qTotal ? Math.round((qCorrect / qTotal) * 100) : 0;
    var today = state.daily[todayKey()] || {
      learned: 0,
      practiced: 0,
      quizAnswered: 0,
      quizCorrect: 0,
    };
    return {
      total: total,
      learned: learned,
      learnedPct: total ? Math.round((learned / total) * 100) : 0,
      bookmarked: bookmarked,
      quizTotal: qTotal,
      quizCorrect: qCorrect,
      quizAccuracy: accuracy,
      today: today,
      recent: state.recent.slice(),
      incorrectList: state.quiz.incorrectList.slice(),
      storageMode: idbAvailable ? "IndexedDB" : "Local Storage",
      storageStatus: idbStatus,
    };
  }

  window.MeasureWordsStore = {
    getState: function () {
      return state;
    },
    isLearned: function (id) {
      return !!state.learned[id];
    },
    isBookmarked: function (id) {
      return !!state.bookmarked[id];
    },
    toggleLearned: toggleLearned,
    toggleBookmark: toggleBookmark,
    recordPractice: recordPractice,
    recordQuizAnswer: recordQuizAnswer,
    removeIncorrect: removeIncorrect,
    resetProgress: resetProgress,
    getStats: getStats,
    subscribe: function (fn) {
      listeners.push(fn);
      return function () {
        listeners = listeners.filter(function (item) {
          return item !== fn;
        });
      };
    },
    dbName: DB_NAME,
    storeName: STORE_NAME,
    fallbackKey: FALLBACK_KEY,
  };
})();
