(function () {
  "use strict";

  function isOfflineFile() {
    return !!window.__OFFLINE_FILE__;
  }

  function isMobilePack() {
    return !!window.__MOBILE_PACK__;
  }

  function protocolLabel() {
    try {
      return window.location.protocol;
    } catch (e) {
      return "";
    }
  }

  /* An Android file manager hands Chrome a content:// URI that grants access to
     the opened file alone. Any navigation re-requests that URI, so even a bare
     fragment change dies with ERR_FILE_NOT_FOUND, and sibling pages were never
     reachable to begin with. Such a document has to route purely in memory. */
  function isSandboxedDocument() {
    var protocol = protocolLabel();
    if (!protocol) return true;
    return protocol !== "http:" && protocol !== "https:" && protocol !== "file:";
  }

  function offlineFetchHint(jsonPath, jsPath) {
    if (isMobilePack()) {
      return "Mobile pack failed to load embedded data. Re-copy the mobile/ folder from git or rebuild with: python scripts/build_mobile_pack.py";
    }
    return (
      "Offline mode (" +
      protocolLabel() +
      "): cannot load " +
      jsonPath +
      ". On your phone, open the mobile/ folder: use mobile/START.html (one file per page, no separate css/js). " +
      "Or copy the full project and ensure " +
      jsPath +
      " exists (run python scripts/build_mobile_pack.py on a PC)."
    );
  }

  function hasGlobal(name) {
    var g = window[name];
    return g && typeof g === "object" && (g.levels || g.quartets);
  }

  /* Phones stay silent for several reasons:
     - iPhone and Android both drop speech that starts outside the tap itself,
       so a delayed speak() is silently discarded.
     - iPhone also forgets the utterance if no script still holds it.
     - Android has no sound when the page asks for zh-TW and only zh-CN is
       installed, which is the usual phone setup.
     - Android Chrome leaves the engine "paused" until a gesture calls resume(). */
  var heldUtterance = null;
  var cachedVoices = [];
  var phoneAudio = null;

  function speechSynth() {
    return window.speechSynthesis || null;
  }

  function isTouch() {
    if ("ontouchstart" in window) return true;
    return (navigator.maxTouchPoints || 0) > 0;
  }

  function appleTouch() {
    var ua = navigator.userAgent || "";
    if (/iP(hone|ad|od)/.test(ua)) return true;
    return navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
  }

  function refreshVoices() {
    var engine = speechSynth();
    if (!engine || typeof engine.getVoices !== "function") return cachedVoices;
    var next = engine.getVoices() || [];
    if (next.length) cachedVoices = next;
    return cachedVoices;
  }

  function pickVoice(kind) {
    refreshVoices();
    var patterns =
      kind === "en"
        ? [/^en[-_]US/i, /^en[-_]GB/i, /^en/i]
        : kind === "hi"
          ? [/^hi/i]
          : [/^zh[-_]TW/i, /^zh[-_]HK/i, /^zh[-_]CN/i, /^zh/i, /^cmn/i];
    for (var i = 0; i < patterns.length; i += 1) {
      for (var j = 0; j < cachedVoices.length; j += 1) {
        if (patterns[i].test(cachedVoices[j].lang || "")) return cachedVoices[j];
      }
    }
    return null;
  }

  function voiceKind(lang) {
    var value = String(lang || "");
    if (value.indexOf("en") === 0) return "en";
    if (value.indexOf("hi") === 0) return "hi";
    return "zh";
  }

  function makeUtterance(text, lang, rate) {
    var kind = voiceKind(lang);
    var utterance = new SpeechSynthesisUtterance(String(text).split("/")[0]);
    var voice = pickVoice(kind);
    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang || (kind === "zh" ? "zh-CN" : lang);
    } else if (kind === "en") {
      utterance.lang = "en-US";
    } else if (kind === "hi") {
      utterance.lang = "hi-IN";
    } else {
      utterance.lang = "zh-CN";
    }
    utterance.rate = rate != null ? rate : kind === "zh" ? 0.86 : 0.92;
    utterance.volume = 1;
    return utterance;
  }

  function keepAlive(engine) {
    var tries = 0;
    var timer = window.setInterval(function () {
      tries += 1;
      if (engine.paused) engine.resume();
      if (tries > 10 || (!engine.speaking && !engine.pending)) window.clearInterval(timer);
    }, 250);
  }

  function audioLang(lang) {
    var value = String(lang || "");
    if (value.indexOf("en") === 0) return "en";
    if (value.indexOf("hi") === 0) return "hi";
    return "zh-TW";
  }

  /* Realme and most Android phones have no Taiwan voice, and calling
     cancel() before speak() makes Chrome report a fake error. Playing a
     short recording inside the tap works without any installed voice. */
  function speakWithAudio(text, lang) {
    var spoken = String(text).split("/")[0];
    if (!spoken || navigator.onLine === false) return false;
    var url =
      "https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=" +
      audioLang(lang) +
      "&q=" +
      encodeURIComponent(spoken);
    try {
      if (phoneAudio) {
        phoneAudio.pause();
      }
      phoneAudio = new Audio(url);
      phoneAudio.volume = 1;
      var started = phoneAudio.play();
      if (started && typeof started.catch === "function") {
        started.catch(function () {
          speakWithSynth(text, lang);
        });
      }
      return true;
    } catch (e) {
      return false;
    }
  }

  function speakWithSynth(text, lang, rate) {
    var engine = speechSynth();
    if (!engine || typeof window.SpeechSynthesisUtterance !== "function") return;
    refreshVoices();
    if (engine.paused) engine.resume();
    var utterance = makeUtterance(text, lang, rate);
    heldUtterance = utterance;
    if (isTouch()) {
      engine.speak(utterance);
      engine.resume();
      keepAlive(engine);
      return;
    }
    engine.cancel();
    window.setTimeout(function () {
      var again = makeUtterance(text, lang, rate);
      heldUtterance = again;
      if (engine.paused) engine.resume();
      engine.speak(again);
      keepAlive(engine);
    }, 60);
  }

  function speak(text, lang, rate) {
    if (!text) return;
    if (isTouch() && speakWithAudio(text, lang)) return;
    speakWithSynth(text, lang, rate);
  }

  var speechPrimed = false;

  function primeSpeech() {
    var engine = speechSynth();
    if (!engine) return;
    refreshVoices();
    if (engine.paused) engine.resume();
    if (speechPrimed) return;
    speechPrimed = true;
    if (typeof engine.addEventListener === "function") {
      engine.addEventListener("voiceschanged", refreshVoices);
    }
    engine.onvoiceschanged = refreshVoices;
  }

  primeSpeech();
  document.addEventListener("touchstart", primeSpeech, { passive: true });
  document.addEventListener("click", primeSpeech, true);

  window.ChineseSpeak = {
    speak: speak,
    prime: primeSpeech,
  };

  window.ChineseOffline = {
    isOfflineFile: isOfflineFile,
    isMobilePack: isMobilePack,
    isSandboxed: isSandboxedDocument,
    offlineFetchHint: offlineFetchHint,
    hasGlobal: hasGlobal,
    tonePayload: function () {
      if (window.__TONE_PAGE_DATA__ && window.__TONE_PAGE_DATA__.quartets) {
        return window.__TONE_PAGE_DATA__;
      }
      if (window.__TONE_DATA__ && window.__TONE_DATA__.quartets) {
        return window.__TONE_DATA__;
      }
      return null;
    },
    toneLoadError: function () {
      return (
        "Could not load tone data offline. Keep the full folder (css/, js/, data/) and ensure " +
        "data/tone-page.data.js exists (run node scripts/build-tone-data.js on a PC, then copy data/ to your phone)."
      );
    },
    showSetupBanner: function (issues) {
      if (!issues || !issues.length) return;
      var main = document.querySelector(".layout-main");
      if (!main || document.getElementById("offline-setup-banner")) return;
      var el = document.createElement("div");
      el.id = "offline-setup-banner";
      el.className = "banner banner--error";
      el.setAttribute("role", "alert");
      el.innerHTML =
        "<strong>Files not loaded correctly.</strong><ul style=\"margin:0.5rem 0 0 1rem;padding:0\">" +
        issues
          .map(function (item) {
            return "<li>" + item + "</li>";
          })
          .join("") +
        "</ul><p style=\"margin:0.65rem 0 0;font-size:0.9rem\">" +
        (isMobilePack()
          ? window.__UNIFIED_APP__
            ? "Re-copy <code>chinese.html</code> from git or rebuild: python scripts/build_offline_app.py"
            : "Re-copy the <code>mobile/</code> folder from git or rebuild on a PC."
          : "On phone, copy <code>mobile/chinese.html</code> and open it in Chrome—not separate page links from Drive.") +
        "</p>";
      main.insertBefore(el, main.firstChild);
    },
  };
})();
