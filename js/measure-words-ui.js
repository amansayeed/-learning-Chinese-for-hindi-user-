(function () {
  "use strict";

  var SCRIPT_KEY = "chinese-measure-words-script-v1";

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function fold(value) {
    return String(value || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/ü/gi, "u")
      .toLowerCase()
      .trim();
  }

  function readScriptMode() {
    try {
      var saved = localStorage.getItem(SCRIPT_KEY);
      if (saved === "both" || saved === "traditional" || saved === "simplified") return saved;
    } catch (e) {}
    return "both";
  }

  function saveScriptMode(mode) {
    try {
      localStorage.setItem(SCRIPT_KEY, mode);
    } catch (e) {}
  }

  function shuffle(list) {
    var arr = list.slice();
    for (var i = arr.length - 1; i > 0; i -= 1) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  function pickRandom(list) {
    if (!list || !list.length) return null;
    return list[Math.floor(Math.random() * list.length)];
  }

  function speechAvailable() {
    return !!(
      (window.ChineseSpeak && typeof window.ChineseSpeak.speak === "function") ||
      (window.speechSynthesis && typeof window.SpeechSynthesisUtterance === "function")
    );
  }

  function speakText(text, rate, onStatus) {
    if (!text) return false;
    var clean = String(text).split("/")[0].trim();
    if (!clean) return false;
    if (window.ChineseSpeak && typeof window.ChineseSpeak.speak === "function") {
      window.ChineseSpeak.speak(clean, "zh-TW", rate != null ? rate : 0.84);
      if (onStatus) onStatus("Playing via system speech synthesis (zh-TW).");
      return true;
    }
    if (window.speechSynthesis && typeof window.SpeechSynthesisUtterance === "function") {
      try {
        window.speechSynthesis.cancel();
        var u = new SpeechSynthesisUtterance(clean);
        u.lang = "zh-TW";
        u.rate = rate != null ? rate : 0.84;
        window.speechSynthesis.speak(u);
        if (onStatus) onStatus("Playing via browser speech synthesis.");
        return true;
      } catch (e) {}
    }
    if (onStatus) {
      onStatus("Pronunciation audio is unavailable in this browser. Read the Pinyin tone marks below.");
    }
    return false;
  }

  function formatHan(item, scriptMode) {
    var trad = item.traditional || "";
    var simp = item.simplified || trad;
    if (scriptMode === "traditional") return escapeHtml(trad);
    if (scriptMode === "simplified") return escapeHtml(simp);
    if (trad === simp) return escapeHtml(trad);
    return (
      '<span class="mw-han-trad">' + escapeHtml(trad) + "</span>" +
      '<span class="mw-han-sep" aria-hidden="true"> / </span>' +
      '<span class="mw-han-simp">' + escapeHtml(simp) + "</span>"
    );
  }

  function plainHan(item, scriptMode) {
    var trad = item.traditional || "";
    var simp = item.simplified || trad;
    if (scriptMode === "traditional") return trad;
    if (scriptMode === "simplified") return simp;
    return trad === simp ? trad : trad + " / " + simp;
  }

  function Controller(root, payload) {
    this.root = root;
    this.payload = payload;
    this.words = payload.measureWords || [];
    this.categories = payload.categories || [];
    this.comparisons = payload.comparisons || [];
    this.byId = {};
    this.catById = {};
    var self = this;
    this.words.forEach(function (w) {
      self.byId[w.id] = w;
    });
    this.categories.forEach(function (c) {
      self.catById[c.id] = c;
    });

    this.tab = "browse";
    this.script = readScriptMode();
    this.category = "all";
    this.query = "";
    this.sort = "default";
    this.columns = { word: true, pinyin: true, meaning: true, usage: true };
    this.selectedId = null;
    this.compareA = this.words[0] ? this.words[0].id : "";
    this.compareB = this.words[1] ? this.words[1].id : "";

    this.quizType = "mixed";
    this.quizCategory = "all";
    this.quizQuestion = null;
    this.quizAnswered = false;
    this.quizSession = { answered: 0, correct: 0 };
    this.matchState = { selectedLeft: null, matched: {}, wrongPair: null };

    this.audioStatus = speechAvailable()
      ? "Audio ready: using offline system speech synthesis when local audio is not bundled."
      : "Pronunciation audio is unavailable in this browser. Pinyin with tone marks is shown for practice.";
    this.recorder = null;
    this.recChunks = [];
    this.recUrl = "";
    this.isRecording = false;
    this.repeatTimer = null;

    this.store = window.MeasureWordsStore || null;
    if (this.store && typeof this.store.subscribe === "function") {
      this.store.subscribe(function () {
        if (self.tab === "progress") self.render();
      });
    }

    this.bind();
    this.render();
  }

  Controller.prototype.searchMatches = function (word, q) {
    if (!q) return true;
    var needle = fold(q);
    if (!needle) return true;
    var parts = [
      word.traditional,
      word.simplified,
      word.pinyin,
      word.meaning,
      word.hindi,
      word.usage,
      word.tocflLevel || "",
      word.ccccLevel || "",
      (word.nounCategories || []).join(" "),
    ];
    (word.examples || []).forEach(function (e) {
      parts.push(e.traditional, e.simplified, e.pinyin, e.english, e.hindi || "");
    });
    var cat = this.catById[word.category];
    if (cat) parts.push(cat.label, cat.zhTrad, cat.zhSimp);
    var haystack = fold(parts.join(" "));
    return haystack.indexOf(needle) >= 0;
  };

  Controller.prototype.filteredWords = function () {
    var self = this;
    return this.words.filter(function (w) {
      if (self.category === "bookmarked") {
        if (!self.store || !self.store.isBookmarked(w.id)) return false;
      } else if (self.category === "learned") {
        if (!self.store || !self.store.isLearned(w.id)) return false;
      } else if (self.category !== "all") {
        if (w.category !== self.category) return false;
      }
      return self.searchMatches(w, self.query);
    });
  };

  Controller.prototype.openDetail = function (id) {
    if (!this.byId[id]) return;
    this.selectedId = id;
    this.tab = "browse";
    this.stopRecording();
    if (this.store) this.store.recordPractice(id);
    this.render();
    if (this.root && typeof this.root.scrollIntoView === "function") {
      this.root.scrollIntoView({ block: "start" });
    }
  };

  Controller.prototype.openCompare = function (idA, idB) {
    if (idA && this.byId[idA]) this.compareA = idA;
    if (idB && this.byId[idB]) this.compareB = idB;
    this.selectedId = null;
    this.tab = "compare";
    this.render();
  };

  Controller.prototype.stopRecording = function () {
    if (this.repeatTimer) {
      window.clearTimeout(this.repeatTimer);
      this.repeatTimer = null;
    }
    if (this.recorder && this.isRecording) {
      try {
        this.recorder.stop();
      } catch (e) {}
    }
    this.isRecording = false;
  };

  Controller.prototype.startRecording = function () {
    var self = this;
    if (
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== "function" ||
      typeof window.MediaRecorder !== "function"
    ) {
      this.audioStatus = "Microphone recording is not supported in this browser.";
      this.updateAudioStatusEl();
      return;
    }
    navigator.mediaDevices
      .getUserMedia({ audio: true })
      .then(function (stream) {
        self.recChunks = [];
        self.recorder = new MediaRecorder(stream);
        self.recorder.ondataavailable = function (ev) {
          if (ev.data && ev.data.size > 0) self.recChunks.push(ev.data);
        };
        self.recorder.onstop = function () {
          stream.getTracks().forEach(function (t) {
            t.stop();
          });
          if (self.recUrl && window.URL && window.URL.revokeObjectURL) {
            window.URL.revokeObjectURL(self.recUrl);
          }
          var blob = new Blob(self.recChunks, { type: "audio/webm" });
          self.recUrl = window.URL.createObjectURL(blob);
          self.isRecording = false;
          self.audioStatus = "Recording saved! Tap Replay Recording to listen.";
          self.render();
        };
        self.recorder.start();
        self.isRecording = true;
        self.audioStatus = "Recording… speak clearly, then tap Stop.";
        self.render();
      })
      .catch(function () {
        self.audioStatus = "Microphone permission was denied or unavailable.";
        self.updateAudioStatusEl();
      });
  };

  Controller.prototype.repeatPronunciation = function (text) {
    var self = this;
    if (this.repeatTimer) window.clearTimeout(this.repeatTimer);
    var count = 0;
    function step() {
      count += 1;
      speakText(text, 0.78, function (msg) {
        self.audioStatus = "Repeat " + count + "/3 — " + msg;
        self.updateAudioStatusEl();
      });
      if (count < 3) {
        self.repeatTimer = window.setTimeout(step, 1450);
      }
    }
    step();
  };

  Controller.prototype.updateAudioStatusEl = function () {
    var el = this.root.querySelector("[data-mw-audio-status]");
    if (el) el.textContent = this.audioStatus;
  };

  /* ---------------- QUIZ GENERATOR (Types A, B, C, D, E) ---------------- */

  Controller.prototype.quizPool = function () {
    var self = this;
    var pool = this.words.filter(function (w) {
      return self.quizCategory === "all" || w.category === self.quizCategory;
    });
    return pool.length >= 4 ? pool : this.words;
  };

  Controller.prototype.distractors = function (correctWord, count) {
    var seen = {};
    seen[correctWord.traditional] = true;
    var candidates = shuffle(this.words).filter(function (w) {
      if (seen[w.traditional]) return false;
      seen[w.traditional] = true;
      return true;
    });
    return candidates.slice(0, count || 3);
  };

  Controller.prototype.buildQuizQuestion = function () {
    var pool = this.quizPool();
    var types = ["fill", "mc", "match", "translate", "mistake"];
    var type = this.quizType === "mixed" ? pickRandom(types) : this.quizType;
    var word = pickRandom(pool);
    if (!word) return null;

    if (type === "fill") {
      var example = pickRandom(word.sentences || []) || pickRandom(word.examples || []);
      var tradText = example.traditional;
      var simpText = example.simplified;
      var blankedTrad = tradText.replace(word.traditional, " ___ ");
      var blankedSimp = simpText.replace(word.simplified, " ___ ");
      if (blankedTrad === tradText) {
        var ph = word.examples[0];
        blankedTrad = ph.traditional.replace(word.traditional, " ___ ");
        blankedSimp = ph.simplified.replace(word.simplified, " ___ ");
        example = ph;
      }
      var opts = shuffle([word].concat(this.distractors(word, 3)));
      return {
        type: "fill",
        label: "A. Fill in the Missing Measure Word",
        word: word,
        promptTrad: blankedTrad,
        promptSimp: blankedSimp,
        hint: example.english,
        fullExample: example,
        options: opts,
        correctId: word.id,
        explanation:
          plainHan(word, this.script) +
          " (" + word.pinyin + ") — " + word.meaning + ". " + word.usage,
      };
    }

    if (type === "mc") {
      var noun = pickRandom(word.nounCategories || []) || word.meaning;
      var mcOpts = shuffle([word].concat(this.distractors(word, 3)));
      return {
        type: "mc",
        label: "B. Multiple Choice",
        word: word,
        prompt: "Which measure word is used for: " + noun + "?",
        hint: "Category: " + (this.catById[word.category] ? this.catById[word.category].label : word.category),
        options: mcOpts,
        correctId: word.id,
        explanation:
          plainHan(word, this.script) +
          " (" + word.pinyin + ") is used for " + noun + ". Example: " +
          plainHan(word.examples[0], this.script) + " (" + word.examples[0].english + ").",
      };
    }

    if (type === "match") {
      var seenChars = {};
      var chosen = [];
      shuffle(pool).forEach(function (w) {
        if (chosen.length >= 4 || seenChars[w.traditional]) return;
        seenChars[w.traditional] = true;
        chosen.push(w);
      });
      var pairs = chosen.map(function (w) {
        var nounLabel = (w.nounCategories && w.nounCategories[0]) || w.meaning;
        var ex0 = w.examples && w.examples[0];
        return {
          id: w.id,
          word: w,
          leftLabel: plainHan(w, "both"),
          pinyin: w.pinyin,
          rightLabel: nounLabel + (ex0 ? " (" + ex0.english + ")" : ""),
        };
      });
      this.matchState = { selectedLeft: null, matched: {}, wrongPair: null };
      return {
        type: "match",
        label: "C. Match Measure Words with Nouns",
        word: chosen[0],
        left: pairs,
        right: shuffle(pairs),
        explanation: "Each measure word pairs with a specific category of nouns.",
      };
    }

    if (type === "translate") {
      var targetEx = pickRandom(word.examples || []);
      var transOpts = shuffle([
        targetEx,
      ].concat(
        this.distractors(word, 3).map(function (d) {
          return d.examples[0];
        })
      ));
      return {
        type: "translate",
        label: "D. Translate into Chinese",
        word: word,
        prompt: targetEx.english,
        hindiHint: targetEx.hindi || "",
        target: targetEx,
        options: transOpts,
        explanation:
          plainHan(targetEx, this.script) +
          " (" + targetEx.pinyin + ") uses " + plainHan(word, this.script) +
          " (" + word.pinyin + ") — " + word.meaning + ".",
      };
    }

    /* type === "mistake" */
    var wrongWord = this.distractors(word, 1)[0];
    var baseSent = pickRandom(word.sentences || []);
    var brokenTrad = baseSent.traditional.replace(word.traditional, wrongWord.traditional);
    var brokenSimp = baseSent.simplified.replace(word.simplified, wrongWord.simplified);
    if (brokenTrad === baseSent.traditional) {
      baseSent = word.examples[0];
      brokenTrad = baseSent.traditional.replace(word.traditional, wrongWord.traditional);
      brokenSimp = baseSent.simplified.replace(word.simplified, wrongWord.simplified);
    }
    var fixOpts = shuffle([word, wrongWord].concat(this.distractors(word, 3).filter(function (x) {
      return x.traditional !== wrongWord.traditional;
    }).slice(0, 2)));
    return {
      type: "mistake",
      label: "E. Identify & Fix the Incorrect Measure Word",
      word: word,
      wrongWord: wrongWord,
      brokenTrad: brokenTrad,
      brokenSimp: brokenSimp,
      correctSentence: baseSent,
      options: fixOpts,
      correctId: word.id,
      explanation:
        "The sentence wrongly used " + plainHan(wrongWord, this.script) + " (" + wrongWord.pinyin + "). " +
        "The correct measure word is " + plainHan(word, this.script) + " (" + word.pinyin + "): " +
        plainHan(baseSent, this.script) + " (" + baseSent.english + ").",
    };
  };

  Controller.prototype.startNewQuestion = function () {
    this.quizQuestion = this.buildQuizQuestion();
    this.quizAnswered = false;
    this.quizResult = null;
    this.render();
  };

  Controller.prototype.submitQuizOption = function (chosenId) {
    if (this.quizAnswered || !this.quizQuestion) return;
    var q = this.quizQuestion;
    var correct = false;
    var userLabel = "";
    var correctLabel = "";

    if (q.type === "translate") {
      correct = chosenId === q.target.traditional;
      userLabel = chosenId;
      correctLabel = plainHan(q.target, this.script) + " (" + q.target.pinyin + ")";
    } else {
      var chosenWord = this.byId[chosenId];
      correct = chosenId === q.correctId || (chosenWord && chosenWord.traditional === q.word.traditional);
      userLabel = chosenWord ? plainHan(chosenWord, this.script) : chosenId;
      correctLabel = plainHan(q.word, this.script) + " (" + q.word.pinyin + ")";
    }

    this.quizAnswered = true;
    this.quizSession.answered += 1;
    if (correct) this.quizSession.correct += 1;
    this.quizResult = {
      correct: correct,
      userAnswer: userLabel,
      correctAnswer: correctLabel,
      explanation: q.explanation,
    };

    if (this.store) {
      this.store.recordQuizAnswer({
        id: q.word.id,
        type: q.type,
        question: q.prompt || q.promptTrad || q.brokenTrad || q.label,
        userAnswer: userLabel,
        correctAnswer: correctLabel,
        explanation: q.explanation,
        correct: correct,
      });
    }
    this.render();
  };

  Controller.prototype.submitTranslateInput = function (rawInput) {
    if (this.quizAnswered || !this.quizQuestion || this.quizQuestion.type !== "translate") return;
    var q = this.quizQuestion;
    var cleaned = String(rawInput || "").trim();
    if (!cleaned) return;
    var fIn = fold(cleaned).replace(/\s+/g, "");
    var ok =
      cleaned === q.target.traditional ||
      cleaned === q.target.simplified ||
      fIn === fold(q.target.pinyin).replace(/\s+/g, "");
    this.quizAnswered = true;
    this.quizSession.answered += 1;
    if (ok) this.quizSession.correct += 1;
    var correctLabel = plainHan(q.target, this.script) + " (" + q.target.pinyin + ")";
    this.quizResult = {
      correct: ok,
      userAnswer: cleaned,
      correctAnswer: correctLabel,
      explanation: q.explanation,
    };
    if (this.store) {
      this.store.recordQuizAnswer({
        id: q.word.id,
        type: "translate",
        question: q.prompt,
        userAnswer: cleaned,
        correctAnswer: correctLabel,
        explanation: q.explanation,
        correct: ok,
      });
    }
    this.render();
  };

  Controller.prototype.handleMatchClick = function (side, id) {
    if (!this.quizQuestion || this.quizQuestion.type !== "match" || this.quizAnswered) return;
    if (this.matchState.matched[id]) return;

    if (side === "left") {
      this.matchState.selectedLeft = id;
      this.matchState.wrongPair = null;
      this.render();
      return;
    }

    if (side === "right" && this.matchState.selectedLeft) {
      var leftId = this.matchState.selectedLeft;
      if (leftId === id) {
        this.matchState.matched[id] = true;
        this.matchState.selectedLeft = null;
        this.matchState.wrongPair = null;
        var totalPairs = this.quizQuestion.left.length;
        var doneCount = Object.keys(this.matchState.matched).length;
        if (doneCount === totalPairs) {
          this.quizAnswered = true;
          this.quizSession.answered += 1;
          this.quizSession.correct += 1;
          this.quizResult = {
            correct: true,
            userAnswer: "All " + totalPairs + " pairs matched",
            correctAnswer: "All " + totalPairs + " pairs matched",
            explanation: "Great job! You matched every measure word with its noun category.",
          };
          if (this.store) {
            this.store.recordQuizAnswer({
              id: this.quizQuestion.word.id,
              type: "match",
              question: "Match 4 measure words with nouns",
              userAnswer: "All matched",
              correctAnswer: "All matched",
              explanation: this.quizResult.explanation,
              correct: true,
            });
          }
        }
      } else {
        this.matchState.wrongPair = { left: leftId, right: id };
        if (this.store) {
          var lw = this.byId[leftId];
          var rw = this.byId[id];
          this.store.recordQuizAnswer({
            id: leftId,
            type: "match",
            question: "Match " + (lw ? lw.traditional : leftId),
            userAnswer: rw ? rw.nounCategories[0] : id,
            correctAnswer: lw ? lw.nounCategories[0] : leftId,
            explanation: lw ? lw.traditional + " (" + lw.pinyin + ") is used for " + lw.nounCategories.join(", ") : "",
            correct: false,
          });
        }
      }
      this.render();
    }
  };

  /* ---------------- RENDERING ---------------- */

  Controller.prototype.renderTopControls = function () {
    var tabs = [
      { id: "browse", label: "📚 Browse & Learn" },
      { id: "compare", label: "⚖️ Compare" },
      { id: "quiz", label: "🎯 Practice & Quiz" },
      { id: "progress", label: "📈 Progress" },
    ];
    var self = this;
    var tabHtml = tabs
      .map(function (t) {
        var active = self.tab === t.id;
        return (
          '<button type="button" class="mw-tab' + (active ? " is-active" : "") +
          '" data-mw-tab="' + t.id + '" aria-pressed="' + (active ? "true" : "false") + '">' +
          t.label + "</button>"
        );
      })
      .join("");

    var scripts = [
      { id: "both", label: "繁 / 简 Both" },
      { id: "traditional", label: "繁體 Traditional" },
      { id: "simplified", label: "简体 Simplified" },
    ];
    var scriptHtml = scripts
      .map(function (s) {
        var active = self.script === s.id;
        return (
          '<button type="button" class="mw-script-btn' + (active ? " is-active" : "") +
          '" data-mw-script="' + s.id + '" aria-pressed="' + (active ? "true" : "false") + '">' +
          s.label + "</button>"
        );
      })
      .join("");

    return (
      '<div class="mw-toolbar">' +
      '<div class="mw-tabs" role="tablist" aria-label="Measure word modes">' + tabHtml + "</div>" +
      '<div class="mw-script-switch" role="group" aria-label="Chinese script display">' + scriptHtml + "</div>" +
      "</div>"
    );
  };

  Controller.prototype.renderBrowse = function () {
    if (this.selectedId && this.byId[this.selectedId]) {
      return this.renderDetail(this.byId[this.selectedId]);
    }
    var self = this;
    var stats = this.store ? this.store.getStats(this.words.length) : { learned: 0, bookmarked: 0 };
    var filtered = this.filteredWords().slice();

    if (this.sort === "pinyin-asc" || this.sort === "pinyin-desc") {
      var pDesc = this.sort === "pinyin-desc";
      filtered.sort(function (a, b) {
        var r = fold(a.pinyin).localeCompare(fold(b.pinyin), "en");
        return pDesc ? -r : r;
      });
    } else if (this.sort === "meaning-asc" || this.sort === "meaning-desc") {
      var mDesc = this.sort === "meaning-desc";
      filtered.sort(function (a, b) {
        var r = fold(a.meaning).localeCompare(fold(b.meaning), "en");
        return mDesc ? -r : r;
      });
    }

    var levelButtons = [
      { id: "all", label: "All measure words", detail: this.words.length + " words" },
      { id: "bookmarked", label: "⭐ Bookmarked", detail: stats.bookmarked + " saved" },
      { id: "learned", label: "✅ Learned", detail: stats.learned + " done" },
    ].concat(
      this.categories.map(function (c) {
        var count = self.words.filter(function (w) {
          return w.category === c.id;
        }).length;
        return {
          id: c.id,
          label: c.icon + " " + c.label,
          detail: count + " words",
        };
      })
    );

    var catNavHtml = levelButtons
      .map(function (btn) {
        var on = self.category === btn.id;
        return (
          '<button type="button" class="character-level' + (on ? " is-active" : "") +
          '" data-mw-cat="' + escapeHtml(btn.id) + '" aria-pressed="' + (on ? "true" : "false") + '">' +
          "<strong>" + escapeHtml(btn.label) + "</strong><span>" + escapeHtml(btn.detail) + "</span></button>"
        );
      })
      .join("");

    var colDefs = [
      ["word", "Word"],
      ["pinyin", "Pinyin"],
      ["meaning", "Meaning"],
      ["usage", "Usage"],
    ];
    var colBtns = colDefs
      .map(function (pair) {
        var key = pair[0];
        var label = pair[1];
        var hidden = !self.columns[key];
        return (
          '<button type="button" data-mw-col-toggle="' + key + '" aria-pressed="' + (hidden ? "true" : "false") + '">' +
          (hidden ? "Show " : "Hide ") + label + "</button>"
        );
      })
      .join("");

    var sortOpts = [
      ["default", "TOCFL order"],
      ["pinyin-asc", "Pinyin A–Z"],
      ["pinyin-desc", "Pinyin Z–A"],
      ["meaning-asc", "Meaning A–Z"],
      ["meaning-desc", "Meaning Z–A"],
    ];
    var controlsHtml =
      '<div class="vocab-list-column-controls" aria-label="Choose visible measure word columns">' +
      '<span class="vocab-list-column-controls__label">Columns</span>' +
      colBtns +
      '<label class="char-sort">Sort <select data-mw-sort aria-label="Sort measure words">' +
      sortOpts
        .map(function (o) {
          return '<option value="' + o[0] + '"' + (self.sort === o[0] ? " selected" : "") + ">" + o[1] + "</option>";
        })
        .join("") +
      "</select></label></div>";

    var tableClasses = ["character-list", "mw-table"];
    if (!this.columns.word) tableClasses.push("is-col-word-hidden");
    if (!this.columns.pinyin) tableClasses.push("is-col-pinyin-hidden");
    if (!this.columns.meaning) tableClasses.push("is-col-meaning-hidden");
    if (!this.columns.usage) tableClasses.push("is-col-usage-hidden");
    if (this.script === "traditional") tableClasses.push("is-script-simplified-hidden");
    else if (this.script === "simplified") tableClasses.push("is-script-traditional-hidden");

    var rowsHtml = filtered.length
      ? filtered
          .map(function (w, idx) {
            var isFav = self.store && self.store.isBookmarked(w.id);
            var isDone = self.store && self.store.isLearned(w.id);
            var ex0 = w.examples && w.examples[0];
            var simp = w.simplified || w.traditional;
            return (
              '<tr class="character-list__row' + (isDone ? " is-learned" : "") + '">' +
              '<td class="character-list__rank" data-label="#">' + (idx + 1) + "</td>" +
              '<td data-label="Word" data-mw-col="word"><div class="character-list__scripts">' +
              '<button type="button" class="character-list__han character-list__han--traditional" data-mw-speak="' +
              escapeHtml(w.traditional) + '" aria-label="Listen to ' + escapeHtml(w.traditional + ", " + w.meaning) + '">' +
              escapeHtml(w.traditional) + "</button>" +
              '<button type="button" class="character-list__han character-list__han--simplified" data-mw-speak="' +
              escapeHtml(simp) + '" aria-label="Listen to ' + escapeHtml(simp) + '">' +
              escapeHtml(simp) + "</button>" +
              "</div></td>" +
              '<td class="character-list__pinyin" data-label="Pinyin" data-mw-col="pinyin">' + escapeHtml(w.pinyin) + "</td>" +
              '<td class="character-list__meaning" data-label="Meaning" data-mw-col="meaning">' +
              "<strong>" + escapeHtml(w.meaning) + "</strong>" +
              (w.hindi ? '<small lang="hi">' + escapeHtml(w.hindi) + "</small>" : "") +
              "</td>" +
              '<td class="mw-table__usage" data-label="Usage" data-mw-col="usage">' +
              '<div class="mw-table__usage-main">' +
              (ex0
                ? '<span class="mw-table__example" lang="zh-Hant">' + formatHan(ex0, self.script) + "</span> " +
                  '<span class="mw-table__example-en">(' + escapeHtml(ex0.english) + ")</span>"
                : "") +
              '<div class="mw-table__nouns">' + escapeHtml((w.nounCategories || []).slice(0, 3).join(" · ")) + "</div>" +
              "</div>" +
              '<div class="mw-table__row-actions">' +
              '<button type="button" class="mw-icon-btn' + (isFav ? " is-active" : "") + '" data-mw-bookmark="' + w.id +
              '" aria-pressed="' + (isFav ? "true" : "false") + '" aria-label="Bookmark ' + escapeHtml(w.traditional) + '">' +
              (isFav ? "★" : "☆") + "</button>" +
              '<button type="button" class="mw-btn-ghost" data-mw-open="' + w.id + '">Details →</button>' +
              "</div>" +
              "</td>" +
              "</tr>"
            );
          })
          .join("")
      : "";

    var tableHtml = filtered.length
      ? controlsHtml +
        '<div class="character-list-wrap"><table class="' + tableClasses.join(" ") + '"><thead><tr>' +
        '<th scope="col">#</th>' +
        '<th scope="col" data-mw-col="word">Measure word</th>' +
        '<th scope="col" data-mw-col="pinyin">Pinyin</th>' +
        '<th scope="col" data-mw-col="meaning">Meaning</th>' +
        '<th scope="col" data-mw-col="usage">Usage &amp; Example</th>' +
        "</tr></thead><tbody>" + rowsHtml + "</tbody></table></div>"
      : '<div class="mw-empty">No measure words match your search or filter. Try clearing the search box or switching to All measure words.</div>';

    return (
      '<section class="mw-browse" aria-label="Browse measure words">' +
      '<nav class="character-levels" aria-label="Measure word categories">' + catNavHtml + "</nav>" +
      '<label class="filter-search character-search">Search this list' +
      '<input type="search" data-mw-search value="' + escapeHtml(this.query) + '" placeholder="本, běn, book, car, 貓, किताब…" autocomplete="off" />' +
      "</label>" +
      '<div class="result-heading">' +
      "<strong>" + filtered.length + " measure word" + (filtered.length === 1 ? "" : "s") + "</strong>" +
      "<span>Tap a character to hear it. Tap Details for 5+ examples, sentences &amp; pronunciation practice.</span>" +
      "</div>" +
      tableHtml +
      "</section>"
    );
  };

  Controller.prototype.renderDetail = function (w) {
    var self = this;
    var cat = this.catById[w.category];
    var isFav = this.store && this.store.isBookmarked(w.id);
    var isDone = this.store && this.store.isLearned(w.id);
    var idx = this.words.findIndex(function (x) {
      return x.id === w.id;
    });
    var prev = idx > 0 ? this.words[idx - 1] : null;
    var next = idx >= 0 && idx < this.words.length - 1 ? this.words[idx + 1] : null;

    var nounChips = (w.nounCategories || [])
      .map(function (n) {
        return '<span class="mw-noun-chip">' + escapeHtml(n) + "</span>";
      })
      .join("");

    var phrasesHtml = (w.examples || [])
      .map(function (ex, i) {
        return (
          '<li class="mw-example-item">' +
          '<div class="mw-example-item__main">' +
          '<span class="mw-example-num">' + (i + 1) + "</span>" +
          "<div>" +
          '<div class="mw-example-han" lang="zh-Hant">' + formatHan(ex, self.script) + "</div>" +
          '<div class="mw-example-py">' + escapeHtml(ex.pinyin) + "</div>" +
          '<div class="mw-example-en">' + escapeHtml(ex.english) +
          (ex.hindi ? ' · <span lang="hi">' + escapeHtml(ex.hindi) + "</span>" : "") +
          "</div>" +
          "</div>" +
          "</div>" +
          '<button type="button" class="mw-listen-btn" data-mw-speak="' + escapeHtml(ex.traditional) + '" aria-label="Listen to ' + escapeHtml(ex.traditional) + '">🔊 Listen</button>' +
          "</li>"
        );
      })
      .join("");

    var sentencesHtml = (w.sentences || [])
      .map(function (s, i) {
        return (
          '<li class="mw-sentence-item">' +
          '<div class="mw-sentence-item__main">' +
          '<span class="mw-example-num">' + (i + 1) + "</span>" +
          "<div>" +
          '<div class="mw-sentence-han" lang="zh-Hant">' + formatHan(s, self.script) + "</div>" +
          '<div class="mw-example-py">' + escapeHtml(s.pinyin) + "</div>" +
          '<div class="mw-example-en">' + escapeHtml(s.english) + "</div>" +
          (s.hindi ? '<div class="mw-example-hi" lang="hi">' + escapeHtml(s.hindi) + "</div>" : "") +
          "</div>" +
          "</div>" +
          '<button type="button" class="mw-listen-btn" data-mw-speak="' + escapeHtml(s.traditional) + '" aria-label="Listen to sentence">🔊 Listen</button>' +
          "</li>"
        );
      })
      .join("");

    var mistakesHtml = (w.commonMistakes || [])
      .map(function (m) {
        if (typeof m === "string") {
          return '<li class="mw-mistake-item">' + escapeHtml(m) + "</li>";
        }
        return (
          '<li class="mw-mistake-item">' +
          '<div class="mw-mistake-pair">' +
          '<span class="mw-mistake-wrong">✗ ' + escapeHtml(m.wrong) + "</span>" +
          '<span class="mw-mistake-right">✓ ' + escapeHtml(m.right) + "</span>" +
          "</div>" +
          '<p class="mw-mistake-note">' + escapeHtml(m.explanation) + "</p>" +
          "</li>"
        );
      })
      .join("");

    var relatedHtml = (w.relatedWords || [])
      .map(function (r) {
        return (
          '<div class="mw-related-card">' +
          '<div class="mw-related-card__head">' +
          '<strong class="mw-related-han" lang="zh-Hant">' + formatHan(r, self.script) + "</strong>" +
          '<span class="mw-related-py">' + escapeHtml(r.pinyin) + "</span>" +
          "</div>" +
          "<p>" + escapeHtml(r.difference) + "</p>" +
          '<div class="mw-related-actions">' +
          (r.id && self.byId[r.id]
            ? '<button type="button" class="mw-btn-ghost" data-mw-open="' + r.id + '">Open ' + escapeHtml(r.traditional) + "</button>" +
              '<button type="button" class="mw-btn-ghost" data-mw-compare-pair="' + w.id + "," + r.id + '">⚖️ Compare</button>'
            : "") +
          "</div>" +
          "</div>"
        );
      })
      .join("");

    return (
      '<article class="mw-detail" aria-label="Measure word details">' +
      '<div class="mw-detail-nav">' +
      '<button type="button" class="mw-btn-ghost" data-mw-back>← All measure words</button>' +
      '<div class="mw-detail-nav__right">' +
      (prev ? '<button type="button" class="mw-btn-ghost" data-mw-open="' + prev.id + '">‹ ' + escapeHtml(prev.traditional) + "</button>" : "") +
      (next ? '<button type="button" class="mw-btn-ghost" data-mw-open="' + next.id + '">' + escapeHtml(next.traditional) + " ›</button>" : "") +
      "</div>" +
      "</div>" +

      '<section class="mw-hero">' +
      '<div class="mw-hero__chars">' +
      '<div class="mw-hero__script">' +
      '<span class="mw-hero__label">Traditional (繁體)</span>' +
      '<span class="mw-hero__han" lang="zh-Hant">' + escapeHtml(w.traditional) + "</span>" +
      "</div>" +
      '<div class="mw-hero__script">' +
      '<span class="mw-hero__label">Simplified (简体)</span>' +
      '<span class="mw-hero__han" lang="zh-Hans">' + escapeHtml(w.simplified) + "</span>" +
      "</div>" +
      "</div>" +
      '<div class="mw-hero__pinyin">' + escapeHtml(w.pinyin) + "</div>" +
      '<div class="mw-hero__meaning">' + escapeHtml(w.meaning) + "</div>" +
      '<div class="mw-hero__hindi" lang="hi">' + escapeHtml(w.hindi) + "</div>" +
      '<div class="mw-hero__meta">' +
      '<span class="mw-badge">' + (cat ? cat.icon + " " + escapeHtml(cat.label) : escapeHtml(w.category)) + "</span>" +
      '<span class="mw-level-pill">TOCFL: ' + escapeHtml(w.tocflLevel || "Core") + "</span>" +
      '<span class="mw-level-pill">CCCC: ' + escapeHtml(w.ccccLevel || "Core") + "</span>" +
      "</div>" +
      '<div class="mw-hero__actions">' +
      '<button type="button" class="mw-btn-primary" data-mw-learned="' + w.id + '" aria-pressed="' + (isDone ? "true" : "false") + '">' +
      (isDone ? "✓ Marked as Learned" : "Mark as Learned") + "</button>" +
      '<button type="button" class="mw-btn-secondary' + (isFav ? " is-active" : "") + '" data-mw-bookmark="' + w.id + '" aria-pressed="' + (isFav ? "true" : "false") + '">' +
      (isFav ? "★ Bookmarked" : "☆ Bookmark") + "</button>" +
      "</div>" +
      "</section>" +

      '<section class="mw-section mw-pronounce-box">' +
      "<h2>🗣️ Pronunciation Practice</h2>" +
      '<div class="mw-pronounce-controls">' +
      '<button type="button" class="mw-btn-primary" data-mw-speak="' + escapeHtml(w.traditional) + '">🔊 Listen (' + escapeHtml(w.pinyin) + ")</button>" +
      '<button type="button" class="mw-btn-secondary" data-mw-speak-slow="' + escapeHtml(w.traditional) + '">🐢 Slow</button>' +
      '<button type="button" class="mw-btn-secondary" data-mw-repeat="' + escapeHtml(w.traditional) + '">🔁 Repeat 3×</button>' +
      (this.isRecording
        ? '<button type="button" class="mw-btn-danger" data-mw-rec-stop>⏹ Stop Recording</button>'
        : '<button type="button" class="mw-btn-secondary" data-mw-rec-start>🎙️ Record Yourself</button>') +
      "</div>" +
      (this.recUrl
        ? '<div class="mw-rec-player"><label>Your recording:</label><audio controls src="' + this.recUrl + '"></audio></div>'
        : "") +
      '<p class="mw-audio-status" data-mw-audio-status>' + escapeHtml(this.audioStatus) + "</p>" +
      "</section>" +

      '<section class="mw-section">' +
      "<h2>When to Use It</h2>" +
      '<p class="mw-usage-text">' + escapeHtml(w.usage) + "</p>" +
      "<h3>Common Noun Categories</h3>" +
      '<div class="mw-noun-chips">' + nounChips + "</div>" +
      "</section>" +

      '<section class="mw-section">' +
      "<h2>Practical Example Phrases (" + (w.examples || []).length + ")</h2>" +
      '<ol class="mw-example-list">' + phrasesHtml + "</ol>" +
      "</section>" +

      '<section class="mw-section">' +
      "<h2>Complete Example Sentences (" + (w.sentences || []).length + ")</h2>" +
      '<ol class="mw-sentence-list">' + sentencesHtml + "</ol>" +
      "</section>" +

      '<section class="mw-section">' +
      "<h2>⚠️ Common Mistakes</h2>" +
      '<ul class="mw-mistake-list">' + mistakesHtml + "</ul>" +
      "</section>" +

      '<section class="mw-section">' +
      "<h2>⚖️ Similar Measure Words &amp; Differences</h2>" +
      '<div class="mw-related-grid">' + relatedHtml + "</div>" +
      "</section>" +
      "</article>"
    );
  };

  Controller.prototype.renderCompare = function () {
    var self = this;
    var wordA = this.byId[this.compareA] || this.words[0];
    var wordB = this.byId[this.compareB] || this.words[1];

    var optionsA = this.words
      .map(function (w) {
        return (
          '<option value="' + w.id + '"' + (wordA && w.id === wordA.id ? " selected" : "") + ">" +
          escapeHtml(w.traditional + (w.simplified !== w.traditional ? " / " + w.simplified : "") + " (" + w.pinyin + ") — " + w.meaning) +
          "</option>"
        );
      })
      .join("");

    var optionsB = this.words
      .map(function (w) {
        return (
          '<option value="' + w.id + '"' + (wordB && w.id === wordB.id ? " selected" : "") + ">" +
          escapeHtml(w.traditional + (w.simplified !== w.traditional ? " / " + w.simplified : "") + " (" + w.pinyin + ") — " + w.meaning) +
          "</option>"
        );
      })
      .join("");

    function renderSide(w) {
      if (!w) return "";
      var cat = self.catById[w.category];
      return (
        '<div class="mw-compare-col">' +
        '<div class="mw-compare-col__head">' +
        '<div class="mw-card__han" lang="zh-Hant">' + formatHan(w, self.script) + "</div>" +
        '<div class="mw-card__pinyin">' + escapeHtml(w.pinyin) + "</div>" +
        '<div class="mw-card__meaning">' + escapeHtml(w.meaning) + "</div>" +
        '<div class="mw-card__hindi" lang="hi">' + escapeHtml(w.hindi) + "</div>" +
        '<div class="mw-compare-col__btns">' +
        '<button type="button" class="mw-listen-btn" data-mw-speak="' + escapeHtml(w.traditional) + '">🔊 Listen</button>' +
        '<button type="button" class="mw-btn-ghost" data-mw-open="' + w.id + '">Full Details →</button>' +
        "</div>" +
        "</div>" +
        '<div class="mw-compare-row"><strong>Category:</strong> ' + (cat ? escapeHtml(cat.label) : escapeHtml(w.category)) + "</div>" +
        '<div class="mw-compare-row"><strong>When to use:</strong> ' + escapeHtml(w.usage) + "</div>" +
        '<div class="mw-compare-row"><strong>Common nouns:</strong> ' + escapeHtml((w.nounCategories || []).join(", ")) + "</div>" +
        '<div class="mw-compare-row"><strong>Examples:</strong><ul>' +
        (w.examples || []).slice(0, 3).map(function (e) {
          return "<li>" + formatHan(e, self.script) + " (" + escapeHtml(e.pinyin) + ") — " + escapeHtml(e.english) + "</li>";
        }).join("") +
        "</ul></div>" +
        "</div>"
      );
    }

    var curatedHtml = this.comparisons
      .map(function (c) {
        var pairAttr = c.ids.length >= 2 ? c.ids[0] + "," + c.ids[1] : "";
        return (
          '<article class="mw-curated-cmp">' +
          '<div class="mw-curated-cmp__head">' +
          "<h3>" + escapeHtml(c.title) + "</h3>" +
          (pairAttr ? '<button type="button" class="mw-btn-ghost" data-mw-compare-pair="' + pairAttr + '">Compare Side-by-Side</button>' : "") +
          "</div>" +
          '<p class="mw-curated-cmp__summary">' + escapeHtml(c.summary) + "</p>" +
          "<ul>" +
          c.points.map(function (p) {
            return "<li>" + escapeHtml(p.text) + "</li>";
          }).join("") +
          "</ul>" +
          "</article>"
        );
      })
      .join("");

    return (
      '<section class="mw-compare" aria-label="Compare measure words">' +
      '<div class="mw-section">' +
      "<h2>Side-by-Side Comparison</h2>" +
      '<div class="mw-compare-pickers">' +
      '<label>Measure word A<select data-mw-cmp-a>' + optionsA + "</select></label>" +
      '<label>Measure word B<select data-mw-cmp-b>' + optionsB + "</select></label>" +
      "</div>" +
      '<div class="mw-compare-grid">' + renderSide(wordA) + renderSide(wordB) + "</div>" +
      "</div>" +
      '<div class="mw-section">' +
      "<h2>Commonly Confused Measure Words (" + this.comparisons.length + ")</h2>" +
      '<div class="mw-curated-grid">' + curatedHtml + "</div>" +
      "</div>" +
      "</section>"
    );
  };

  Controller.prototype.renderQuiz = function () {
    var self = this;
    if (!this.quizQuestion) {
      this.quizQuestion = this.buildQuizQuestion();
    }
    var q = this.quizQuestion;
    var types = [
      { id: "mixed", label: "All Mixed" },
      { id: "fill", label: "A. Fill Blank" },
      { id: "mc", label: "B. Multiple Choice" },
      { id: "match", label: "C. Match Nouns" },
      { id: "translate", label: "D. Translate" },
      { id: "mistake", label: "E. Spot Mistake" },
    ];
    var typeBtns = types
      .map(function (t) {
        return (
          '<button type="button" class="mw-cat-chip' + (self.quizType === t.id ? " is-active" : "") +
          '" data-mw-qtype="' + t.id + '">' + t.label + "</button>"
        );
      })
      .join("");

    var catOpts =
      '<option value="all"' + (this.quizCategory === "all" ? " selected" : "") + ">All categories</option>" +
      this.categories
        .map(function (c) {
          return (
            '<option value="' + c.id + '"' + (self.quizCategory === c.id ? " selected" : "") + ">" +
            escapeHtml(c.label) + "</option>"
          );
        })
        .join("");

    var bodyHtml = "";
    if (q) {
      if (q.type === "fill") {
        var sentDisplay =
          this.script === "simplified"
            ? escapeHtml(q.promptSimp)
            : this.script === "traditional"
              ? escapeHtml(q.promptTrad)
              : q.promptTrad === q.promptSimp
                ? escapeHtml(q.promptTrad)
                : escapeHtml(q.promptTrad) + '<div class="mw-quiz-subhan">' + escapeHtml(q.promptSimp) + "</div>";
        bodyHtml =
          '<div class="mw-quiz-prompt" lang="zh-Hant">' + sentDisplay + "</div>" +
          '<p class="mw-quiz-hint">Meaning: ' + escapeHtml(q.hint) + "</p>" +
          '<div class="mw-quiz-options">' +
          q.options
            .map(function (o) {
              var cls = "mw-quiz-opt";
              if (self.quizAnswered) {
                if (o.id === q.correctId || o.traditional === q.word.traditional) cls += " is-correct";
              }
              return (
                '<button type="button" class="' + cls + '" data-mw-qopt="' + o.id + '"' +
                (self.quizAnswered ? " disabled" : "") + ">" +
                '<span class="mw-quiz-opt__han" lang="zh-Hant">' + formatHan(o, self.script) + "</span>" +
                '<span class="mw-quiz-opt__py">' + escapeHtml(o.pinyin) + "</span>" +
                "</button>"
              );
            })
            .join("") +
          "</div>";
      } else if (q.type === "mc") {
        bodyHtml =
          '<div class="mw-quiz-prompt">' + escapeHtml(q.prompt) + "</div>" +
          '<p class="mw-quiz-hint">' + escapeHtml(q.hint) + "</p>" +
          '<div class="mw-quiz-options">' +
          q.options
            .map(function (o) {
              var cls = "mw-quiz-opt";
              if (self.quizAnswered && (o.id === q.correctId || o.traditional === q.word.traditional)) {
                cls += " is-correct";
              }
              return (
                '<button type="button" class="' + cls + '" data-mw-qopt="' + o.id + '"' +
                (self.quizAnswered ? " disabled" : "") + ">" +
                '<span class="mw-quiz-opt__han" lang="zh-Hant">' + formatHan(o, self.script) + "</span>" +
                '<span class="mw-quiz-opt__py">' + escapeHtml(o.pinyin) + "</span>" +
                "</button>"
              );
            })
            .join("") +
          "</div>";
      } else if (q.type === "match") {
        var leftHtml = q.left
          .map(function (p) {
            var matched = !!self.matchState.matched[p.id];
            var selected = self.matchState.selectedLeft === p.id;
            var wrong = self.matchState.wrongPair && self.matchState.wrongPair.left === p.id;
            return (
              '<button type="button" class="mw-match-btn' +
              (matched ? " is-matched" : selected ? " is-selected" : wrong ? " is-wrong" : "") +
              '" data-mw-match-left="' + p.id + '"' + (matched ? " disabled" : "") + ">" +
              '<span class="mw-quiz-opt__han" lang="zh-Hant">' + formatHan(p.word, self.script) + "</span>" +
              '<span class="mw-quiz-opt__py">' + escapeHtml(p.pinyin) + "</span>" +
              "</button>"
            );
          })
          .join("");
        var rightHtml = q.right
          .map(function (p) {
            var matched = !!self.matchState.matched[p.id];
            var wrong = self.matchState.wrongPair && self.matchState.wrongPair.right === p.id;
            return (
              '<button type="button" class="mw-match-btn' +
              (matched ? " is-matched" : wrong ? " is-wrong" : "") +
              '" data-mw-match-right="' + p.id + '"' + (matched ? " disabled" : "") + ">" +
              escapeHtml(p.rightLabel) +
              "</button>"
            );
          })
          .join("");
        bodyHtml =
          '<p class="mw-quiz-hint">Tap a measure word on the left, then tap its matching noun category on the right.</p>' +
          '<div class="mw-match-board">' +
          '<div class="mw-match-col">' + leftHtml + "</div>" +
          '<div class="mw-match-col">' + rightHtml + "</div>" +
          "</div>";
      } else if (q.type === "translate") {
        bodyHtml =
          '<div class="mw-quiz-prompt">Translate: “' + escapeHtml(q.prompt) + "”</div>" +
          (q.hindiHint ? '<p class="mw-quiz-hint" lang="hi">हिन्दी: ' + escapeHtml(q.hindiHint) + "</p>" : "") +
          '<form class="mw-translate-form" data-mw-trans-form>' +
          '<input type="text" data-mw-trans-input placeholder="Type Traditional, Simplified, or Pinyin…" autocomplete="off"' +
          (this.quizAnswered ? " disabled" : "") + " />" +
          '<button type="submit" class="mw-btn-primary"' + (this.quizAnswered ? " disabled" : "") + ">Check</button>" +
          "</form>" +
          '<p class="mw-quiz-hint">Or choose the matching Chinese phrase:</p>' +
          '<div class="mw-quiz-options">' +
          q.options
            .map(function (ex) {
              var cls = "mw-quiz-opt";
              if (self.quizAnswered && ex.traditional === q.target.traditional) cls += " is-correct";
              return (
                '<button type="button" class="' + cls + '" data-mw-qopt="' + escapeHtml(ex.traditional) + '"' +
                (self.quizAnswered ? " disabled" : "") + ">" +
                '<span class="mw-quiz-opt__han" lang="zh-Hant">' + formatHan(ex, self.script) + "</span>" +
                '<span class="mw-quiz-opt__py">' + escapeHtml(ex.pinyin) + "</span>" +
                "</button>"
              );
            })
            .join("") +
          "</div>";
      } else if (q.type === "mistake") {
        var brokenDisplay =
          this.script === "simplified"
            ? escapeHtml(q.brokenSimp)
            : this.script === "traditional"
              ? escapeHtml(q.brokenTrad)
              : q.brokenTrad === q.brokenSimp
                ? escapeHtml(q.brokenTrad)
                : escapeHtml(q.brokenTrad) + '<div class="mw-quiz-subhan">' + escapeHtml(q.brokenSimp) + "</div>";
        bodyHtml =
          '<p class="mw-quiz-hint">This sentence contains an incorrect measure word. Select the correct replacement:</p>' +
          '<div class="mw-quiz-prompt mw-quiz-prompt--warn" lang="zh-Hant">' + brokenDisplay + "</div>" +
          '<p class="mw-quiz-hint">Intended meaning: ' + escapeHtml(q.correctSentence.english) + "</p>" +
          '<div class="mw-quiz-options">' +
          q.options
            .map(function (o) {
              var cls = "mw-quiz-opt";
              if (self.quizAnswered && (o.id === q.correctId || o.traditional === q.word.traditional)) {
                cls += " is-correct";
              }
              return (
                '<button type="button" class="' + cls + '" data-mw-qopt="' + o.id + '"' +
                (self.quizAnswered ? " disabled" : "") + ">" +
                '<span class="mw-quiz-opt__han" lang="zh-Hant">' + formatHan(o, self.script) + "</span>" +
                '<span class="mw-quiz-opt__py">' + escapeHtml(o.pinyin) + "</span>" +
                "</button>"
              );
            })
            .join("") +
          "</div>";
      }
    }

    var feedbackHtml = "";
    if (this.quizAnswered && this.quizResult) {
      feedbackHtml =
        '<div class="mw-quiz-feedback ' + (this.quizResult.correct ? "is-correct" : "is-wrong") + '" role="status">' +
        "<strong>" + (this.quizResult.correct ? "✅ Correct!" : "❌ Not quite right.") + "</strong>" +
        "<p><strong>Correct answer:</strong> " + escapeHtml(this.quizResult.correctAnswer) + "</p>" +
        "<p>" + escapeHtml(this.quizResult.explanation) + "</p>" +
        '<div class="mw-quiz-feedback__actions">' +
        (q && q.word
          ? '<button type="button" class="mw-listen-btn" data-mw-speak="' + escapeHtml(q.word.traditional) + '">🔊 Listen</button>' +
            '<button type="button" class="mw-btn-ghost" data-mw-open="' + q.word.id + '">Study ' + escapeHtml(q.word.traditional) + "</button>"
          : "") +
        '<button type="button" class="mw-btn-primary" data-mw-qnext>Next Question →</button>' +
        "</div>" +
        "</div>";
    }

    return (
      '<section class="mw-quiz" aria-label="Measure word practice and quiz">' +
      '<div class="mw-section">' +
      '<div class="mw-quiz-head">' +
      '<div class="mw-cat-bar" role="group" aria-label="Quiz type">' + typeBtns + "</div>" +
      '<div class="mw-quiz-meta">' +
      '<label>Topic <select data-mw-qcat>' + catOpts + "</select></label>" +
      '<span class="mw-score-pill">Session: ' + this.quizSession.correct + " / " + this.quizSession.answered + "</span>" +
      "</div>" +
      "</div>" +
      '<div class="mw-quiz-card">' +
      '<div class="mw-quiz-type-badge">' + (q ? escapeHtml(q.label) : "Quiz") + "</div>" +
      bodyHtml +
      feedbackHtml +
      (!this.quizAnswered
        ? '<div class="mw-quiz-skip"><button type="button" class="mw-btn-ghost" data-mw-qnext>Skip / New Question</button></div>'
        : "") +
      "</div>" +
      "</div>" +
      "</section>"
    );
  };

  Controller.prototype.renderProgress = function () {
    var self = this;
    var stats = this.store
      ? this.store.getStats(this.words.length)
      : {
          total: this.words.length,
          learned: 0,
          learnedPct: 0,
          bookmarked: 0,
          quizTotal: 0,
          quizCorrect: 0,
          quizAccuracy: 0,
          today: { learned: 0, practiced: 0, quizAnswered: 0, quizCorrect: 0 },
          recent: [],
          incorrectList: [],
          storageMode: "Memory",
        };

    var recentHtml = stats.recent.length
      ? stats.recent
          .map(function (id) {
            var w = self.byId[id];
            if (!w) return "";
            return (
              '<button type="button" class="mw-recent-chip" data-mw-open="' + w.id + '">' +
              '<span lang="zh-Hant">' + formatHan(w, self.script) + "</span> · " + escapeHtml(w.pinyin) +
              "</button>"
            );
          })
          .join("")
      : '<p class="mw-muted">No recently practised measure words yet. Open any card to begin!</p>';

    var bookmarkedWords = this.words.filter(function (w) {
      return self.store && self.store.isBookmarked(w.id);
    });
    var bookmarkedHtml = bookmarkedWords.length
      ? bookmarkedWords
          .map(function (w) {
            return (
              '<button type="button" class="mw-recent-chip" data-mw-open="' + w.id + '">' +
              "★ " + formatHan(w, self.script) + " (" + escapeHtml(w.pinyin) + ") — " + escapeHtml(w.meaning) +
              "</button>"
            );
          })
          .join("")
      : '<p class="mw-muted">No bookmarked measure words yet. Tap ☆ on any card to bookmark it.</p>';

    var incorrectHtml = stats.incorrectList.length
      ? stats.incorrectList
          .slice(0, 15)
          .map(function (item, idx) {
            return (
              '<li class="mw-incorrect-item">' +
              "<div>" +
              "<strong>" + escapeHtml(item.question) + "</strong>" +
              '<div class="mw-incorrect-meta">Your answer: <span class="mw-mistake-wrong">' +
              escapeHtml(item.userAnswer) + '</span> · Correct: <span class="mw-mistake-right">' +
              escapeHtml(item.correctAnswer) + "</span></div>" +
              "<p>" + escapeHtml(item.explanation) + "</p>" +
              "</div>" +
              '<div class="mw-incorrect-actions">' +
              (item.id && self.byId[item.id]
                ? '<button type="button" class="mw-btn-ghost" data-mw-open="' + item.id + '">Review</button>'
                : "") +
              '<button type="button" class="mw-btn-ghost" data-mw-dismiss-incorrect="' + idx + '" aria-label="Dismiss">✕</button>' +
              "</div>" +
              "</li>"
            );
          })
          .join("")
      : '<p class="mw-muted">No incorrect quiz answers recorded. Keep practising!</p>';

    return (
      '<section class="mw-progress" aria-label="Measure word learning progress">' +
      '<div class="mw-stats-grid">' +
      '<div class="mw-stat-card"><strong>' + stats.learned + " / " + stats.total + "</strong><span>Measure Words Learned (" + stats.learnedPct + "%)</span></div>" +
      '<div class="mw-stat-card"><strong>' + stats.bookmarked + "</strong><span>Bookmarked Words</span></div>" +
      '<div class="mw-stat-card"><strong>' + stats.quizAccuracy + "%</strong><span>Quiz Accuracy (" + stats.quizCorrect + "/" + stats.quizTotal + ")</span></div>" +
      '<div class="mw-stat-card"><strong>' + (stats.today.practiced + stats.today.quizAnswered) + "</strong><span>Today's Practice &amp; Quiz</span></div>" +
      "</div>" +
      '<div class="mw-section">' +
      "<h2>Recently Practised</h2>" +
      '<div class="mw-recent-row">' + recentHtml + "</div>" +
      "</div>" +
      '<div class="mw-section">' +
      "<h2>⭐ Bookmarked Measure Words</h2>" +
      '<div class="mw-recent-row">' + bookmarkedHtml + "</div>" +
      "</div>" +
      '<div class="mw-section">' +
      "<h2>📝 Incorrect Answers to Review</h2>" +
      '<ul class="mw-incorrect-list">' + incorrectHtml + "</ul>" +
      "</div>" +
      '<div class="mw-section mw-storage-foot">' +
      "<span>Progress saved locally via <strong>" + escapeHtml(stats.storageMode) + "</strong>.</span>" +
      '<button type="button" class="mw-btn-ghost" data-mw-reset>Reset Measure Words Progress</button>' +
      "</div>" +
      "</section>"
    );
  };

  Controller.prototype.render = function () {
    var host = this.root.querySelector("[data-mw-host]");
    if (!host) return;
    var activeInput = document.activeElement;
    var keepSearchFocus = activeInput && activeInput.hasAttribute("data-mw-search");
    var cursorPos = keepSearchFocus ? activeInput.selectionStart : null;

    var content = "";
    if (this.tab === "browse") content = this.renderBrowse();
    else if (this.tab === "compare") content = this.renderCompare();
    else if (this.tab === "quiz") content = this.renderQuiz();
    else if (this.tab === "progress") content = this.renderProgress();

    host.innerHTML = this.renderTopControls() + content;

    if (keepSearchFocus) {
      var nextInput = host.querySelector("[data-mw-search]");
      if (nextInput) {
        nextInput.focus();
        if (cursorPos != null && typeof nextInput.setSelectionRange === "function") {
          nextInput.setSelectionRange(cursorPos, cursorPos);
        }
      }
    }
  };

  Controller.prototype.bind = function () {
    var self = this;

    this.root.addEventListener("input", function (event) {
      var target = event.target;
      if (!target) return;
      if (target.hasAttribute("data-mw-search")) {
        self.query = target.value || "";
        self.render();
      }
    });

    this.root.addEventListener("change", function (event) {
      var target = event.target;
      if (!target) return;
      if (target.hasAttribute("data-mw-cmp-a")) {
        self.compareA = target.value;
        self.render();
      } else if (target.hasAttribute("data-mw-cmp-b")) {
        self.compareB = target.value;
        self.render();
      } else if (target.hasAttribute("data-mw-qcat")) {
        self.quizCategory = target.value;
        self.startNewQuestion();
      } else if (target.hasAttribute("data-mw-sort")) {
        self.sort = target.value || "default";
        self.render();
      }
    });

    this.root.addEventListener("submit", function (event) {
      var form = event.target;
      if (!form || !form.hasAttribute("data-mw-trans-form")) return;
      event.preventDefault();
      var input = form.querySelector("[data-mw-trans-input]");
      if (input) self.submitTranslateInput(input.value);
    });

    this.root.addEventListener("click", function (event) {
      var target = event.target;
      if (!target || !target.closest) return;

      var speakBtn = target.closest("[data-mw-speak]");
      if (speakBtn) {
        event.stopPropagation();
        speakText(speakBtn.getAttribute("data-mw-speak"), 0.84, function (msg) {
          self.audioStatus = msg;
          self.updateAudioStatusEl();
        });
        return;
      }

      var slowBtn = target.closest("[data-mw-speak-slow]");
      if (slowBtn) {
        speakText(slowBtn.getAttribute("data-mw-speak-slow"), 0.6, function (msg) {
          self.audioStatus = "Slow speed — " + msg;
          self.updateAudioStatusEl();
        });
        return;
      }

      var repeatBtn = target.closest("[data-mw-repeat]");
      if (repeatBtn) {
        self.repeatPronunciation(repeatBtn.getAttribute("data-mw-repeat"));
        return;
      }

      if (target.closest("[data-mw-rec-start]")) {
        self.startRecording();
        return;
      }

      if (target.closest("[data-mw-rec-stop]")) {
        self.stopRecording();
        return;
      }

      var bmBtn = target.closest("[data-mw-bookmark]");
      if (bmBtn) {
        event.stopPropagation();
        if (self.store) self.store.toggleBookmark(bmBtn.getAttribute("data-mw-bookmark"));
        self.render();
        return;
      }

      var learnBtn = target.closest("[data-mw-learned]");
      if (learnBtn) {
        if (self.store) self.store.toggleLearned(learnBtn.getAttribute("data-mw-learned"));
        self.render();
        return;
      }

      var tabBtn = target.closest("[data-mw-tab]");
      if (tabBtn) {
        self.stopRecording();
        self.tab = tabBtn.getAttribute("data-mw-tab");
        if (self.tab !== "browse") self.selectedId = null;
        if (self.tab === "quiz" && !self.quizQuestion) self.quizQuestion = self.buildQuizQuestion();
        self.render();
        return;
      }

      var scriptBtn = target.closest("[data-mw-script]");
      if (scriptBtn) {
        self.script = scriptBtn.getAttribute("data-mw-script");
        saveScriptMode(self.script);
        self.render();
        return;
      }

      var catBtn = target.closest("[data-mw-cat]");
      if (catBtn) {
        self.category = catBtn.getAttribute("data-mw-cat");
        self.render();
        return;
      }

      var colBtn = target.closest("[data-mw-col-toggle]");
      if (colBtn) {
        var key = colBtn.getAttribute("data-mw-col-toggle");
        if (Object.prototype.hasOwnProperty.call(self.columns, key)) {
          self.columns[key] = !self.columns[key];
          self.render();
        }
        return;
      }

      var openBtn = target.closest("[data-mw-open]");
      if (openBtn) {
        self.openDetail(openBtn.getAttribute("data-mw-open"));
        return;
      }

      if (target.closest("[data-mw-back]")) {
        self.stopRecording();
        self.selectedId = null;
        self.render();
        return;
      }

      var cmpPairBtn = target.closest("[data-mw-compare-pair]");
      if (cmpPairBtn) {
        var pair = String(cmpPairBtn.getAttribute("data-mw-compare-pair") || "").split(",");
        self.openCompare(pair[0], pair[1]);
        return;
      }

      var qTypeBtn = target.closest("[data-mw-qtype]");
      if (qTypeBtn) {
        self.quizType = qTypeBtn.getAttribute("data-mw-qtype");
        self.startNewQuestion();
        return;
      }

      var qOptBtn = target.closest("[data-mw-qopt]");
      if (qOptBtn) {
        self.submitQuizOption(qOptBtn.getAttribute("data-mw-qopt"));
        return;
      }

      if (target.closest("[data-mw-qnext]")) {
        self.startNewQuestion();
        return;
      }

      var matchLeft = target.closest("[data-mw-match-left]");
      if (matchLeft) {
        self.handleMatchClick("left", matchLeft.getAttribute("data-mw-match-left"));
        return;
      }

      var matchRight = target.closest("[data-mw-match-right]");
      if (matchRight) {
        self.handleMatchClick("right", matchRight.getAttribute("data-mw-match-right"));
        return;
      }

      var dismissBtn = target.closest("[data-mw-dismiss-incorrect]");
      if (dismissBtn) {
        if (self.store) self.store.removeIncorrect(Number(dismissBtn.getAttribute("data-mw-dismiss-incorrect")));
        self.render();
        return;
      }

      if (target.closest("[data-mw-reset]")) {
        if (typeof window.confirm !== "function" || window.confirm("Reset all Measure Words learning progress?")) {
          if (self.store) self.store.resetProgress();
          self.render();
        }
      }
    });
  };

  var instances = [];

  function mountAll(payload) {
    if (!payload || !Array.isArray(payload.measureWords)) return;
    document.querySelectorAll("[data-measure-words]").forEach(function (root) {
      if (root.__mwMounted) return;
      root.__mwMounted = true;
      instances.push(new Controller(root, payload));
    });
  }

  function boot() {
    if (window.__MEASURE_WORDS__ && Array.isArray(window.__MEASURE_WORDS__.measureWords)) {
      mountAll(window.__MEASURE_WORDS__);
      return;
    }
    if (typeof window.fetch === "function") {
      window
        .fetch("./data/chinese-measure-words.json")
        .then(function (r) {
          return r.json();
        })
        .then(function (data) {
          window.__MEASURE_WORDS__ = data;
          mountAll(data);
        })
        .catch(function () {});
    }
  }

  window.MeasureWordsUI = {
    refresh: function () {
      if (!instances.length) boot();
      else {
        instances.forEach(function (inst) {
          inst.render();
        });
      }
    },
    getInstances: function () {
      return instances;
    },
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
