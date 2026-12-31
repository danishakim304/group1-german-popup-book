/* =========================================================
   GROUP 1 – GERMAN 3D POP-UP STORYBOOK CONTROLLER
   3D Page Flips · Interactive Pop-Ups · Audio & German TTS
   ========================================================= */

(() => {
  "use strict";

  const TOTAL_PAGES = 6;
  const PAGE_LABELS = [
    "Cover · Page 1 / 6",
    "Szene 1: Telefonat · Page 2 / 6",
    "Szene 2: Termin vereinbaren · Page 3 / 6",
    "Szene 3: Häuser besichtigen · Page 4 / 6",
    "Szene 4: Möbel kaufen · Page 5 / 6",
    "Vielen Dank! · Page 6 / 6"
  ];

  // Scene 3 Interactive Comparison Data
  const HOUSES = [
    {
      name: "Modernes Apartment · KL Sentral",
      price: "RM 2.800 / Monat",
      de: "2 Schlafzimmer, Balkon, Schwimmbad, Fitnessstudio und direkt am Bahnhof – aber kein Garten.",
      en: "2 bedrooms, balcony, swimming pool, gym, and right by the train station — but no garden.",
      verdict: "Modern, aber kein Garten (Modern, no garden)"
    },
    {
      name: "Gemütliches Reihenhaus · Shah Alam",
      price: "RM 2.200 / Monat",
      de: "3 Schlafzimmer, moderne Küche, Wohnzimmer, kleiner Garten und ruhige Nachbarschaft.",
      en: "3 bedrooms, modern kitchen, living room, small garden, and a quiet neighborhood.",
      verdict: "✓ Alexanders Wahl (Alexander's Choice)"
    },
    {
      name: "Großer Bungalow · Subang Jaya",
      price: "RM 4.500 / Monat",
      de: "4 Schlafzimmer, großer tropischer Garten, Garage und sehr viel Platz – aber zu teuer.",
      en: "4 bedrooms, large tropical garden, garage, and lots of space — but too expensive.",
      verdict: "Schön, aber zu groß & teuer (Nice, too big & pricey)"
    }
  ];

  // DOM References
  const appShell = document.getElementById("appShell");
  const bookWrapper = document.getElementById("bookWrapper");
  const leatherBook = document.getElementById("leatherBook");
  const flipLeaf = document.getElementById("flipLeaf");
  const pages = Array.from(document.querySelectorAll(".book-page"));
  const sceneTabs = Array.from(document.querySelectorAll(".scene-tab"));
  const progressDots = Array.from(document.querySelectorAll(".progress-dots .dot"));

  const startBookBtn = document.getElementById("startBookBtn");
  const restartBookBtn = document.getElementById("restartBookBtn");
  const prevBtn = document.getElementById("prevBtn");
  const nextBtn = document.getElementById("nextBtn");
  const pageIndicator = document.getElementById("pageIndicator");

  const narrationBtn = document.getElementById("narrationBtn");
  const translateBtn = document.getElementById("translateBtn");
  const musicBtn = document.getElementById("musicBtn");
  const sfxBtn = document.getElementById("sfxBtn");
  const fullscreenBtn = document.getElementById("fullscreenBtn");
  const celebrateBtn = document.getElementById("celebrateBtn");
  const confettiLayer = document.getElementById("confettiLayer");
  const bgMusicFile = document.getElementById("bgMusicFile");

  // Application State
  let currentPage = 0;
  let isTransitioning = false;
  let sfxEnabled = true;
  let musicPlaying = false;
  let audioCtx = null;
  let musicInterval = null;

  // Narration State
  let activeNarrationAudio = null;
  let isNarrating = false;
  let narrationQueue = [];
  let narrationIndex = 0;

  /* =========================================================
     1. CUSTOM IMAGE DETECTION WITH ZERO-FLASH SVG FALLBACK
     ========================================================= */
  function initImageFallbacks() {
    document.querySelectorAll(".custom-scene-img").forEach((img) => {
      const parent = img.parentElement;
      const fallback = parent ? parent.querySelector(".svg-fallback") : null;

      const showImage = () => {
        if (img.naturalWidth > 0) {
          img.classList.add("is-loaded");
          if (fallback) fallback.classList.add("is-hidden");
        }
      };

      img.addEventListener("load", showImage);
      img.addEventListener("error", () => {
        img.classList.remove("is-loaded");
        if (fallback) fallback.classList.remove("is-hidden");
      });

      if (img.complete && img.naturalWidth > 0) {
        showImage();
      }
    });
  }

  /* =========================================================
     2. WEB AUDIO ENGINE (SFX + STORYBOOK MUSIC BOX FALLBACK)
     ========================================================= */
  function ensureAudioContext() {
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) audioCtx = new AudioContextClass();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume();
    }
    return audioCtx;
  }

  function playTone(freq, duration, type = "sine", volume = 0.08, delay = 0) {
    const ctx = ensureAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playNoiseBurst(duration = 0.22, volume = 0.06) {
    const ctx = ensureAudioContext();
    if (!ctx) return;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 1400;
    filter.Q.value = 0.9;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start();
  }

  function playSFX(kind) {
    if (!sfxEnabled) return;
    switch (kind) {
      case "page":
        playNoiseBurst(0.24, 0.075);
        playTone(320, 0.09, "triangle", 0.025, 0.04);
        break;
      case "cover":
        playTone(120, 0.22, "triangle", 0.09);
        playNoiseBurst(0.28, 0.05);
        break;
      case "phone":
        playTone(680, 0.14, "sine", 0.07, 0);
        playTone(860, 0.14, "sine", 0.07, 0.16);
        playTone(680, 0.14, "sine", 0.07, 0.36);
        playTone(860, 0.16, "sine", 0.07, 0.52);
        break;
      case "calendar":
        playTone(523.25, 0.12, "triangle", 0.07, 0);
        playTone(659.25, 0.18, "triangle", 0.07, 0.1);
        break;
      case "doorbell":
        playTone(659.25, 0.28, "sine", 0.08, 0);
        playTone(523.25, 0.42, "sine", 0.08, 0.26);
        break;
      case "cash":
        playTone(1046.5, 0.1, "sine", 0.07, 0);
        playTone(1567.98, 0.26, "sine", 0.08, 0.09);
        break;
      case "celebrate":
        [523.25, 659.25, 783.99, 1046.5].forEach((n, idx) => {
          playTone(n, 0.32, "triangle", 0.075, idx * 0.1);
        });
        break;
      default:
        break;
    }
  }

  // Gentle Music-Box Storybook Waltz (Fallback if audio/background.mp3 is absent)
  function startSynthMusic() {
    if (musicInterval) return;
    const notes = [
      392.0, 493.88, 587.33, 493.88,
      329.63, 493.88, 587.33, 493.88,
      349.23, 440.0, 523.25, 440.0,
      392.0, 493.88, 587.33, 783.99
    ];
    let step = 0;
    const tick = () => {
      if (!musicPlaying) return;
      playTone(notes[step % notes.length], 0.55, "sine", 0.032);
      step++;
    };
    tick();
    musicInterval = window.setInterval(tick, 620);
  }

  function stopSynthMusic() {
    if (musicInterval) {
      clearInterval(musicInterval);
      musicInterval = null;
    }
  }

  function toggleMusic() {
    ensureAudioContext();
    if (!musicPlaying) {
      musicPlaying = true;
      musicBtn.classList.add("is-on");
      bgMusicFile.volume = 0.28;
      const playPromise = bgMusicFile.play();
      if (playPromise && typeof playPromise.catch === "function") {
        playPromise.catch(() => {
          if (musicPlaying) startSynthMusic();
        });
      }
    } else {
      musicPlaying = false;
      musicBtn.classList.remove("is-on");
      bgMusicFile.pause();
      stopSynthMusic();
    }
  }

  /* =========================================================
     3. GERMAN NARRATION (MP3 FILE OR AUTOMATIC de-DE SPEECH)
     ========================================================= */
  function clearSpeakingHighlights() {
    document.querySelectorAll(".speech-bubble.is-speaking").forEach((el) => {
      el.classList.remove("is-speaking");
    });
  }

  function syncNarrationButtons(playing) {
    narrationBtn.classList.toggle("is-on", playing);
    narrationBtn.querySelector(".btn-icon").textContent = playing ? "⏸" : "🔊";
    document.querySelectorAll(".scene-play-btn").forEach((btn) => {
      const btnPage = Number(btn.dataset.narrate);
      const active = playing && btnPage === currentPage;
      btn.classList.toggle("is-playing", active);
      btn.textContent = active ? "⏹ Stopp" : "▶ Deutsch anhören";
    });
  }

  function stopNarration() {
    isNarrating = false;
    narrationQueue = [];
    narrationIndex = 0;
    if (activeNarrationAudio) {
      activeNarrationAudio.pause();
      activeNarrationAudio.currentTime = 0;
      activeNarrationAudio = null;
    }
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    clearSpeakingHighlights();
    syncNarrationButtons(false);
  }

  function getGermanVoice() {
    if (!("speechSynthesis" in window)) return null;
    const voices = window.speechSynthesis.getVoices();
    return (
      voices.find((v) => v.lang.toLowerCase() === "de-de") ||
      voices.find((v) => v.lang.toLowerCase().startsWith("de")) ||
      null
    );
  }

  function speakGermanText(text, bubbleEl = null, onDone = null) {
    if (!("speechSynthesis" in window)) {
      if (onDone) onDone();
      return;
    }
    window.speechSynthesis.cancel();
    clearSpeakingHighlights();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "de-DE";
    utterance.rate = 0.94;
    utterance.pitch = 1.02;
    const deVoice = getGermanVoice();
    if (deVoice) utterance.voice = deVoice;

    if (bubbleEl) {
      bubbleEl.classList.add("is-speaking");
      bubbleEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }

    utterance.onend = () => {
      if (bubbleEl) bubbleEl.classList.remove("is-speaking");
      if (onDone) onDone();
    };
    utterance.onerror = () => {
      if (bubbleEl) bubbleEl.classList.remove("is-speaking");
      if (onDone) onDone();
    };

    window.speechSynthesis.speak(utterance);
  }

  function runNextQueuedLine() {
    if (!isNarrating) return;
    if (narrationIndex >= narrationQueue.length) {
      stopNarration();
      return;
    }
    const bubble = narrationQueue[narrationIndex];
    const lineText = bubble.dataset.de || "";
    narrationIndex++;
    speakGermanText(lineText, bubble, () => {
      if (isNarrating) {
        window.setTimeout(runNextQueuedLine, 260);
      }
    });
  }

  function startSceneNarration(pageNum) {
    if (isNarrating) {
      stopNarration();
      return;
    }
    if (pageNum === 0) {
      speakGermanText("Willkommen zu Gruppe Eins! Eine Geschichte über ein neues Zuhause in Malaysia.");
      return;
    }

    const activeSection = pages[pageNum];
    const sceneKey = activeSection.dataset.scene;
    const bubbles = Array.from(activeSection.querySelectorAll(".speech-bubble"));

    isNarrating = true;
    syncNarrationButtons(true);

    // Try pre-recorded narration MP3 first; fall back to German Web Speech API
    const mp3 = new Audio(`audio/narration/${sceneKey}.mp3`);
    activeNarrationAudio = mp3;

    mp3.addEventListener("ended", () => stopNarration());
    mp3.addEventListener("error", () => {
      if (!isNarrating) return;
      activeNarrationAudio = null;
      narrationQueue = bubbles;
      narrationIndex = 0;
      runNextQueuedLine();
    });

    const p = mp3.play();
    if (p && typeof p.catch === "function") {
      p.catch(() => {
        if (!isNarrating) return;
        activeNarrationAudio = null;
        narrationQueue = bubbles;
        narrationIndex = 0;
        runNextQueuedLine();
      });
    }
  }

  /* =========================================================
     4. PAGE TRANSITION & 3D FLIP NAVIGATION
     ========================================================= */
  function updateUI() {
    pageIndicator.textContent = PAGE_LABELS[currentPage];

    sceneTabs.forEach((tab) => {
      tab.classList.toggle("is-active", Number(tab.dataset.goto) === currentPage);
    });

    progressDots.forEach((dot, idx) => {
      dot.classList.toggle("is-active", idx === currentPage);
    });

    prevBtn.disabled = currentPage === 0;
    nextBtn.disabled = currentPage === TOTAL_PAGES - 1;

    prevBtn.textContent = currentPage === 1 ? "← Close Cover" : "← Previous";
    nextBtn.textContent = currentPage === 0 ? "Open Book →" : "Next →";
  }

  function triggerSceneAtmosphere(pageNum) {
    if (pageNum === 1) window.setTimeout(() => playSFX("phone"), 380);
    if (pageNum === 2) window.setTimeout(() => playSFX("calendar"), 380);
    if (pageNum === 3) window.setTimeout(() => playSFX("doorbell"), 380);
    if (pageNum === 4) window.setTimeout(() => playSFX("cash"), 380);
    if (pageNum === 5) {
      window.setTimeout(() => {
        playSFX("celebrate");
        launchConfetti();
      }, 360);
    }
  }

  function goToPage(targetPage) {
    if (
      isTransitioning ||
      targetPage < 0 ||
      targetPage >= TOTAL_PAGES ||
      targetPage === currentPage
    ) {
      return;
    }

    stopNarration();
    isTransitioning = true;
    const goingForward = targetPage > currentPage;
    const fromCover = currentPage === 0;
    const toCover = targetPage === 0;

    if (fromCover) {
      playSFX("cover");
      leatherBook.classList.add("is-opening");

      window.setTimeout(() => {
        pages[currentPage].classList.remove("is-active");
        leatherBook.classList.remove("is-opening");
        bookWrapper.classList.remove("is-closed");
        currentPage = targetPage;
        pages[currentPage].classList.add("is-active");
        updateUI();
        triggerSceneAtmosphere(currentPage);
        isTransitioning = false;
      }, 460);
      return;
    }

    if (toCover) {
      playSFX("cover");
      pages[currentPage].classList.remove("is-active");
      bookWrapper.classList.add("is-closed");

      window.setTimeout(() => {
        currentPage = 0;
        pages[0].classList.add("is-active");
        updateUI();
        isTransitioning = false;
      }, 380);
      return;
    }

    // 3D Paper Leaf Flip between open spreads
    playSFX("page");
    flipLeaf.classList.remove("animate-next", "animate-prev");
    void flipLeaf.offsetWidth;
    flipLeaf.classList.add(goingForward ? "animate-next" : "animate-prev");

    window.setTimeout(() => {
      pages[currentPage].classList.remove("is-active");
      currentPage = targetPage;
      pages[currentPage].classList.add("is-active");
      updateUI();
      triggerSceneAtmosphere(currentPage);
    }, 260);

    window.setTimeout(() => {
      flipLeaf.classList.remove("animate-next", "animate-prev");
      isTransitioning = false;
    }, 690);
  }

  /* =========================================================
     5. INTERACTIVE EXTRAS (HOUSES, FURNITURE, 3D TILT, CONFETTI)
     ========================================================= */
  function selectHouse(index) {
    const h = HOUSES[index];
    if (!h) return;

    document.getElementById("houseName").textContent = h.name;
    document.getElementById("housePrice").textContent = h.price;
    document.getElementById("houseDe").textContent = h.de;
    document.getElementById("houseEn").textContent = h.en;
    document.getElementById("houseVerdict").textContent = h.verdict;

    document.querySelectorAll(".house-chip").forEach((btn) => {
      btn.classList.toggle("is-selected", Number(btn.dataset.house) === index);
    });

    document.querySelectorAll(".svg-house").forEach((svgGroup) => {
      svgGroup.classList.toggle("is-highlighted", Number(svgGroup.dataset.svgHouse) === index);
    });

    playSFX("calendar");
  }

  function launchConfetti() {
    if (!confettiLayer) return;
    confettiLayer.innerHTML = "";
    const colors = ["#d4af37", "#c0392b", "#2c7a63", "#2e567b", "#f39c12", "#a25a7a"];
    for (let i = 0; i < 34; i++) {
      const piece = document.createElement("span");
      piece.className = "confetti-piece";
      piece.style.left = `${Math.random() * 96}%`;
      piece.style.backgroundColor = colors[i % colors.length];
      piece.style.animationDelay = `${Math.random() * 0.65}s`;
      piece.style.animationDuration = `${2 + Math.random() * 1.4}s`;
      confettiLayer.appendChild(piece);
    }
  }

  function initParallaxTilt() {
    document.querySelectorAll(".popup-tilt").forEach((stage) => {
      stage.addEventListener("mousemove", (e) => {
        const rect = stage.getBoundingClientRect();
        const x = (e.clientX - rect.left) / rect.width - 0.5;
        const y = (e.clientY - rect.top) / rect.height - 0.5;
        const fg = stage.querySelector(".layer-fg");
        if (fg) {
          fg.style.transform = `rotateX(${-y * 7}deg) rotateY(${x * 9}deg) translateZ(26px)`;
        }
      });

      stage.addEventListener("mouseleave", () => {
        const fg = stage.querySelector(".layer-fg");
        if (fg) {
          fg.style.transform = "";
        }
      });
    });
  }

  /* =========================================================
     6. EVENT LISTENERS & KEYBOARD SHORTCUTS
     ========================================================= */
  startBookBtn.addEventListener("click", () => goToPage(1));
  restartBookBtn.addEventListener("click", () => goToPage(0));
  prevBtn.addEventListener("click", () => goToPage(currentPage - 1));
  nextBtn.addEventListener("click", () => goToPage(currentPage + 1));

  sceneTabs.forEach((tab) => {
    tab.addEventListener("click", () => goToPage(Number(tab.dataset.goto)));
  });

  narrationBtn.addEventListener("click", () => startSceneNarration(currentPage));

  translateBtn.addEventListener("click", () => {
    const hidden = appShell.classList.toggle("hide-english");
    translateBtn.classList.toggle("is-on", !hidden);
  });

  musicBtn.addEventListener("click", toggleMusic);

  sfxBtn.addEventListener("click", () => {
    sfxEnabled = !sfxEnabled;
    sfxBtn.classList.toggle("is-on", sfxEnabled);
    if (sfxEnabled) playSFX("calendar");
  });

  fullscreenBtn.addEventListener("click", () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  });

  document.addEventListener("fullscreenchange", () => {
    fullscreenBtn.classList.toggle("is-on", Boolean(document.fullscreenElement));
  });

  document.querySelectorAll(".scene-play-btn").forEach((btn) => {
    btn.addEventListener("click", () => startSceneNarration(Number(btn.dataset.narrate)));
  });

  document.querySelectorAll(".speak-line-btn").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      stopNarration();
      const bubble = btn.closest(".speech-bubble");
      if (bubble) speakGermanText(bubble.dataset.de || "", bubble);
    });
  });

  document.querySelectorAll(".mini-sfx-btn[data-sfx]").forEach((btn) => {
    btn.addEventListener("click", () => playSFX(btn.dataset.sfx));
  });

  celebrateBtn.addEventListener("click", () => {
    playSFX("celebrate");
    launchConfetti();
  });

  document.querySelectorAll(".house-chip").forEach((btn) => {
    btn.addEventListener("click", () => selectHouse(Number(btn.dataset.house)));
  });

  document.querySelectorAll(".svg-house").forEach((svgGroup) => {
    svgGroup.addEventListener("click", () => selectHouse(Number(svgGroup.dataset.svgHouse)));
  });

  document.querySelectorAll(".item-tag").forEach((btn) => {
    btn.addEventListener("click", () => {
      playSFX("cash");
      speakGermanText(btn.dataset.speakWord || "");
    });
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      goToPage(currentPage + 1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      goToPage(currentPage - 1);
    } else if (e.key === " " && document.activeElement.tagName !== "BUTTON") {
      e.preventDefault();
      goToPage(currentPage + 1);
    } else if (e.key === "Home") {
      goToPage(0);
    } else if (e.key === "End") {
      goToPage(TOTAL_PAGES - 1);
    } else if (e.key.toLowerCase() === "f") {
      fullscreenBtn.click();
    } else if (e.key.toLowerCase() === "m") {
      toggleMusic();
    }
  });

  if ("speechSynthesis" in window) {
    window.speechSynthesis.onvoiceschanged = () => getGermanVoice();
  }

  initImageFallbacks();
  initParallaxTilt();
  updateUI();
})();