(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  // Logical coordinate system
  const W = 1100;
  const H = 620;
  const GRAVITY = 560;
  const ORE_RADIUS = 13;
  const HOPPER = { x: W / 2, y: 46 };
  const LAUNCH_SPEED_MAX = 720;

  // DOM refs
  const elLevelName = document.getElementById("level-name");
  const elChordSlots = document.getElementById("chord-slots");
  const elGateStatus = document.getElementById("gate-status");
  const elMeterA = document.getElementById("meter-a");
  const elMeterB = document.getElementById("meter-b");
  const elCountA = document.getElementById("count-a");
  const elCountB = document.getElementById("count-b");
  const elTremorInd = document.getElementById("tremor-indicator");
  const elTremorText = document.getElementById("tremor-text");
  const elOreLeft = document.getElementById("ore-left");
  const elBtnMenu = document.getElementById("btn-menu");
  const elBtnAudio = document.getElementById("btn-audio");
  const elBtnReset = document.getElementById("btn-reset");
  const elOverlay = document.getElementById("overlay");
  const elOverlayTitle = document.getElementById("overlay-title");
  const elOverlayBody = document.getElementById("overlay-body");
  const elOverlayStats = document.getElementById("overlay-stats");
  const elBtnRetry = document.getElementById("btn-overlay-retry");
  const elBtnNext = document.getElementById("btn-overlay-next");
  const elBtnOverlayMenu = document.getElementById("btn-overlay-menu");
  const elBtnOverlayLevels = document.getElementById("btn-overlay-levels");
  const elFrontPage = document.getElementById("front-page");
  const elBtnPlay = document.getElementById("btn-play");
  const elBtnLevelSelect = document.getElementById("btn-level-select");
  const elBtnHowToPlay = document.getElementById("btn-how-to-play");
  const elLevelSelectOverlay = document.getElementById("level-select-overlay");
  const elLevelGrid = document.getElementById("level-grid");
  const elBtnLevelsBack = document.getElementById("btn-levels-back");
  const elHowToPlayOverlay = document.getElementById("how-to-play-overlay");
  const elBtnHowToBack = document.getElementById("btn-howto-back");
  const elHint = document.getElementById("canvas-hint");
  const elChuteControls = document.getElementById("chute-controls");
  const elCtrlFillA = document.getElementById("ctrl-fill-a");
  const elCtrlFillB = document.getElementById("ctrl-fill-b");
  const elCtrlPctA = document.getElementById("ctrl-pct-a");
  const elCtrlPctB = document.getElementById("ctrl-pct-b");
  const elChuteFeedback = document.getElementById("chute-feedback");
  const elBtnAToB = document.getElementById("btn-a-to-b");
  const elBtnBToA = document.getElementById("btn-b-to-a");

  // Audio synthesizer (Web Audio API)
  let audioCtx = null;
  let audioEnabled = true;

  const NOTE_FREQS = {
    A: 220.0,
    B: 246.94,
    C: 261.63,
    D: 293.66,
    D5: 587.33,
    E: 329.63,
    F: 349.23,
    G: 392.0,
    "C5": 523.25,
    "E5": 659.25,
    "G5": 783.99,
    "C6": 1046.5
  };

  const BELL_NAMES = {
    A: "Drift Bell",
    B: "Beacon Bell",
    C: "Crown Bell",
    C5: "Octave Bell",
    D: "Pulse Bell",
    E: "Echo Bell",
    F: "Vein Bell",
    G: "Vault Bell"
  };

  function ensureAudio() {
    if (!audioEnabled) return null;
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      audioCtx = new AC();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playBell(note, volume = 0.24) {
    const ac = ensureAudio();
    if (!ac) return;
    const baseFreq = NOTE_FREQS[note] || 329.63;
    const now = ac.currentTime;

    // Fundamental + harmonic overtones for metallic tunnel bell
    const ratios = [1, 2.01, 2.98, 4.1];
    const amps = [1.0, 0.45, 0.22, 0.1];
    const decays = [1.5, 1.0, 0.7, 0.4];

    ratios.forEach((r, i) => {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = i === 0 ? "triangle" : "sine";
      osc.frequency.setValueAtTime(baseFreq * r, now);
      gain.gain.setValueAtTime(volume * amps[i], now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + decays[i]);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + decays[i] + 0.05);
    });
  }

  function playChordFanfare(notes) {
    const ac = ensureAudio();
    if (!ac) return;
    notes.forEach((note, idx) => {
      setTimeout(() => playBell(note, 0.18), idx * 70);
    });
    // Acoustic gate unlock mechanical hum
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(160, now + 0.1);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.65);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.18);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now + 0.08);
    osc.stop(now + 0.75);
  }

  function playErrorTone() {
    const ac = ensureAudio();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(175, now);
    osc.frequency.linearRampToValueAtTime(110, now + 0.28);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    const filter = ac.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 420;
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  function playChuteTone(isSuccess) {
    const ac = ensureAudio();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(isSuccess ? 392 : 130, now);
    osc.frequency.exponentialRampToValueAtTime(isSuccess ? 659 : 70, now + 0.22);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  function playTremorRumble() {
    const ac = ensureAudio();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(52, now);
    osc.frequency.linearRampToValueAtTime(38, now + 0.6);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    const filter = ac.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 140;
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + 0.68);
  }

  // Levels definition
  const LEVELS = [
    {
      name: "Level 1 — Cobalt Cavern",
      mode: "exit",
      chord: ["C", "G"],
      quota: 0,
      maxOre: 0,
      chordDuration: 999,
      tremorInterval: 999,
      tremorDuration: 0,
      tremorStrength: 0,
      minerStart: { x: 95, y: 525 },
      platforms: [
        { x: 24, y: 560, w: 1052, h: 40 },   // Solid cavern floor
        { x: 140, y: 475, w: 230, h: 18 },   // Left platform (85px step)
        { x: 430, y: 390, w: 240, h: 18 },   // Center bridge (85px step)
        { x: 730, y: 390, w: 250, h: 18 }    // Right platform (same level)
      ],
      bells: [
        { x: 255, y: 422, r: 26, note: "C", name: "Cobalt", color: "#4da6ff" },
        { x: 855, y: 337, r: 26, note: "G", name: "Azure", color: "#79f2c0" }
      ],
      gates: [
        { x: 930, y: 455, w: 18, h: 105, vertical: true }
      ],
      exit: { x: 968, y: 478, w: 72, h: 82 },
      walls: [],
      magnets: [],
      chutes: {
        A: { x: 0, y: 999, w: 0, h: 0 },
        B: { x: 0, y: 999, w: 0, h: 0 }
      },
      hazards: []
    },
    {
      name: "Level 2 — Echoing Vein",
      mode: "balance",
      chord: ["C", "E", "G"],
      quota: 3,
      maxOre: 18,
      chordDuration: 999,
      tremorInterval: 6.5,
      tremorDuration: 2.8,
      tremorStrength: 240,
      minerStart: { x: 550, y: 400 },
      platforms: [
        { x: 24, y: 560, w: 112, h: 24 },    // Bottom-left ledge
        { x: 964, y: 560, w: 112, h: 24 },   // Bottom-right ledge
        { x: 115, y: 368, w: 220, h: 16 },   // Left bell platform (Cobalt C)
        { x: 425, y: 438, w: 250, h: 16 },   // Central lower bridge
        { x: 765, y: 368, w: 220, h: 16 },   // Right bell platform (Sapphire G)
        { x: 310, y: 315, w: 160, h: 15 },   // Mid-left step
        { x: 630, y: 315, w: 160, h: 15 },   // Mid-right step
        { x: 440, y: 268, w: 220, h: 16 }    // Upper center platform (Azure E)
      ],
      bells: [
        { x: 225, y: 315, r: 26, note: "C", name: "Cobalt", color: "#4da6ff" },
        { x: 550, y: 215, r: 26, note: "E", name: "Azure", color: "#65d6ff" },
        { x: 875, y: 315, r: 26, note: "G", name: "Sapphire", color: "#79f2c0" }
      ],
      gates: [
        { x: 140, y: 455, w: 210, h: 16 },
        { x: 750, y: 455, w: 210, h: 16 }
      ],
      walls: [
        { x1: 420, y1: 250, x2: 495, y2: 295 },
        { x1: 680, y1: 250, x2: 605, y2: 295 },
        { x1: 465, y1: 440, x2: 635, y2: 440 },
        { x1: 35, y1: 340, x2: 140, y2: 455 },
        { x1: 1065, y1: 340, x2: 960, y2: 455 }
      ],
      magnets: [
        { x: 330, y: 390, radius: 175 },
        { x: 770, y: 390, radius: 175 }
      ],
      chutes: {
        A: { x: 140, y: 545, w: 210, h: 68 },
        B: { x: 750, y: 545, w: 210, h: 68 }
      },
      hazards: [
        { x: 430, y: 575, w: 240, h: 45 }
      ]
    },
    {
      name: "Level 3 — Deep Cobalt Vault",
      mode: "balance",
      chord: ["E", "C", "G", "C5"],
      startA: 30,
      startB: 70,
      targetA: 60,
      targetB: 40,
      tolerance: 5,
      quota: 3,
      maxOre: 20,
      chordDuration: 999,
      tremorInterval: 6.0,
      tremorDuration: 2.9,
      tremorStrength: 270,
      minerStart: { x: 550, y: 400 },
      platforms: [
        { x: 24, y: 560, w: 108, h: 24 },    // Bottom-left ledge
        { x: 968, y: 560, w: 108, h: 24 },   // Bottom-right ledge
        { x: 105, y: 372, w: 200, h: 16 },   // Left bell deck (Azure E)
        { x: 795, y: 372, w: 200, h: 16 },   // Right bell deck (Octave C5)
        { x: 430, y: 440, w: 240, h: 16 },   // Central lower bridge
        { x: 310, y: 330, w: 150, h: 15, baseX: 310, moveX: 45, speed: 1.4 },  // Moving left deck
        { x: 640, y: 330, w: 150, h: 15, baseX: 640, moveX: -45, speed: 1.4 }, // Moving right deck
        { x: 350, y: 268, w: 160, h: 16 },   // Upper-left bell deck (Cobalt C)
        { x: 590, y: 268, w: 160, h: 16 }    // Upper-right bell deck (Sapphire G)
      ],
      bells: [
        { x: 205, y: 318, r: 24, note: "E", name: "Azure", color: "#65d6ff" },
        { x: 430, y: 216, r: 24, note: "C", name: "Cobalt", color: "#4da6ff" },
        { x: 670, y: 216, r: 24, note: "G", name: "Sapphire", color: "#79f2c0" },
        { x: 895, y: 318, r: 24, note: "C5", name: "Octave", color: "#c084fc" }
      ],
      gates: [
        { x: 130, y: 455, w: 200, h: 16 },
        { x: 455, y: 410, w: 190, h: 14 },
        { x: 770, y: 455, w: 200, h: 16 }
      ],
      obstacles: [
        { x: 270, y: 295, w: 24, h: 78 },  // Pillar between Azure (E) and moving left deck
        { x: 806, y: 295, w: 24, h: 78 },  // Pillar between Octave (C5) and moving right deck
        { x: 536, y: 210, w: 28, h: 68 }   // Center vault divider between Cobalt (C) and Sapphire (G)
      ],
      walls: [
        { x1: 525, y1: 145, x2: 575, y2: 145 },
        { x1: 295, y1: 315, x2: 395, y2: 350 },
        { x1: 805, y1: 315, x2: 705, y2: 350 },
        { x1: 455, y1: 450, x2: 645, y2: 450 },
        { x1: 30, y1: 325, x2: 130, y2: 455 },
        { x1: 1070, y1: 325, x2: 970, y2: 455 }
      ],
      magnets: [
        { x: 550, y: 360, radius: 220 }
      ],
      chutes: {
        A: { x: 130, y: 545, w: 200, h: 68 },
        B: { x: 770, y: 545, w: 200, h: 68 }
      },
      hazards: [
        { x: 405, y: 575, w: 290, h: 45 }
      ]
    },
    {
      name: "Level 4 — Crystal Faultline",
      mode: "balance",
      theme: "crystal",
      chord: ["D", "F", "A", "D5"],
      startA: 25,
      startB: 75,
      targetA: 50,
      targetB: 50,
      tolerance: 5,
      quota: 3,
      maxOre: 22,
      chordDuration: 999,
      tremorInterval: 6.5,
      tremorDuration: 2.6,
      tremorStrength: 280,
      fallingCrystals: true,
      minerStart: { x: 550, y: 400 },
      platforms: [
        { x: 24, y: 560, w: 120, h: 24 },
        { x: 956, y: 560, w: 120, h: 24 },
        { x: 110, y: 375, w: 200, h: 16 },
        { x: 790, y: 375, w: 200, h: 16 },
        { x: 430, y: 445, w: 240, h: 16 },
        { x: 305, y: 335, w: 140, h: 15, baseX: 305, moveX: 40, speed: 1.5 },
        { x: 655, y: 335, w: 140, h: 15, baseX: 655, moveX: -40, speed: 1.5 },
        { x: 350, y: 265, w: 155, h: 15, unstable: true, crumble: 0, fallen: false, respawn: 0 },
        { x: 595, y: 265, w: 155, h: 15, unstable: true, crumble: 0, fallen: false, respawn: 0 }
      ],
      orbs: [
        { x: 165, y: 345, collected: false },
        { x: 375, y: 298, collected: false },
        { x: 550, y: 410, collected: false },
        { x: 550, y: 215, collected: false },
        { x: 725, y: 298, collected: false },
        { x: 935, y: 345, collected: false }
      ],
      checkpoints: [
        { x: 145, y: 345 },
        { x: 955, y: 345 }
      ],
      beams: [
        { x: 540, y: 20, w: 14, h: 520, period: 5.5, offset: 0 }
      ],
      bells: [
        { x: 210, y: 320, r: 24, note: "D", name: "Cyan", color: "#38bdf8" },
        { x: 425, y: 210, r: 24, note: "F", name: "Cobalt Prism", color: "#60a5fa" },
        { x: 675, y: 210, r: 24, note: "A", name: "Amethyst Spire", color: "#a855f7" },
        { x: 890, y: 320, r: 24, note: "D5", name: "Astral Crystals", color: "#e879f9" }
      ],
      gates: [
        { x: 125, y: 450, w: 205, h: 16 },
        { x: 770, y: 450, w: 205, h: 16 }
      ],
      walls: [
        { x1: 505, y1: 265, x2: 595, y2: 265 },
        { x1: 245, y1: 325, x2: 345, y2: 360 },
        { x1: 855, y1: 325, x2: 755, y2: 360 },
        { x1: 450, y1: 445, x2: 650, y2: 445 },
        { x1: 30, y1: 325, x2: 125, y2: 450 },
        { x1: 1070, y1: 325, x2: 975, y2: 450 }
      ],
      magnets: [
        { x: 350, y: 380, radius: 185 },
        { x: 750, y: 380, radius: 185 }
      ],
      chutes: {
        A: { x: 125, y: 545, w: 205, h: 68 },
        B: { x: 770, y: 545, w: 205, h: 68 }
      },
      hazards: [
        { x: 400, y: 575, w: 300, h: 45 }
      ]
    },
    {
      name: "Level 5 — Abyssal Cobalt Core",
      mode: "balance",
      theme: "crystal",
      hasCore: true,
      chord: ["C5", "E5", "G5", "C6"],
      startA: 20,
      startB: 80,
      targetA: 50,
      targetB: 50,
      tolerance: 5,
      quota: 4,
      maxOre: 26,
      chordDuration: 999,
      tremorInterval: 5.8,
      tremorDuration: 3.0,
      tremorStrength: 300,
      minerStart: { x: 550, y: 400 },
      platforms: [
        { x: 24, y: 560, w: 112, h: 24 },
        { x: 964, y: 560, w: 112, h: 24 },
        { x: 95, y: 375, w: 200, h: 16 },
        { x: 805, y: 375, w: 200, h: 16 },
        { x: 425, y: 445, w: 250, h: 16 },
        { x: 300, y: 335, w: 145, h: 15, baseX: 300, moveX: 40, speed: 1.6 },
        { x: 655, y: 335, w: 145, h: 15, baseX: 655, moveX: -40, speed: 1.6 },
        { x: 340, y: 260, w: 160, h: 16 },
        { x: 600, y: 260, w: 160, h: 16 }
      ],
      orbs: [
        { x: 145, y: 340, collected: false },
        { x: 255, y: 340, collected: false },
        { x: 370, y: 298, collected: false },
        { x: 420, y: 222, collected: false },
        { x: 680, y: 222, collected: false },
        { x: 730, y: 298, collected: false },
        { x: 845, y: 340, collected: false },
        { x: 955, y: 340, collected: false }
      ],
      stabilizers: [
        { x: 120, y: 345, active: false },
        { x: 365, y: 230, active: false },
        { x: 735, y: 230, active: false },
        { x: 980, y: 345, active: false }
      ],
      beams: [
        { x: 330, y: 20, w: 12, h: 520, period: 6.0, offset: 0 },
        { x: 758, y: 20, w: 12, h: 520, period: 6.0, offset: 3.0 }
      ],
      bells: [
        { x: 195, y: 318, r: 24, note: "C5", name: "Core", color: "#4da6ff" },
        { x: 420, y: 205, r: 24, note: "E5", name: "Harmony", color: "#65d6ff" },
        { x: 680, y: 205, r: 24, note: "G5", name: "Resonance", color: "#79f2c0" },
        { x: 905, y: 318, r: 24, note: "C6", name: "Eternal", color: "#e879f9" }
      ],
      gates: [
        { x: 120, y: 450, w: 210, h: 16 },
        { x: 770, y: 450, w: 210, h: 16 }
      ],
      walls: [
        { x1: 270, y1: 355, x2: 370, y2: 375 },
        { x1: 830, y1: 355, x2: 730, y2: 375 },
        { x1: 445, y1: 445, x2: 655, y2: 445 },
        { x1: 28, y1: 320, x2: 120, y2: 450 },
        { x1: 1072, y1: 320, x2: 980, y2: 450 }
      ],
      magnets: [
        { x: 350, y: 380, radius: 190 },
        { x: 750, y: 380, radius: 190 }
      ],
      chutes: {
        A: { x: 120, y: 545, w: 210, h: 68 },
        B: { x: 770, y: 545, w: 210, h: 68 }
      },
      hazards: [
        { x: 395, y: 575, w: 310, h: 45 }
      ]
    }
  ];

  // Background ambient dust & crystals
  const dust = Array.from({ length: 48 }, () => ({
    x: Math.random() * W,
    y: Math.random() * H,
    r: 1 + Math.random() * 2,
    vy: -8 - Math.random() * 14,
    alpha: 0.15 + Math.random() * 0.4
  }));

  // Game state & progression (initially only Level 1 is unlocked)
  let levelIndex = 0;
  let unlockedCount = Math.max(1, Math.min(LEVELS.length, Number(localStorage.getItem("cobalt_carillon_unlocked")) || 1));
  let completedLevels = [];
  try {
    completedLevels = JSON.parse(localStorage.getItem("cobalt_carillon_completed") || "[]");
    if (!Array.isArray(completedLevels)) completedLevels = [];
  } catch {
    completedLevels = [];
  }
  let state = null;
  let lastTime = 0;
  let started = false;
  let isAiming = false;
  let aimPoint = { x: HOPPER.x, y: HOPPER.y + 120 };

  function saveProgress() {
    localStorage.setItem("cobalt_carillon_unlocked", String(unlockedCount));
    localStorage.setItem("cobalt_carillon_completed", JSON.stringify(completedLevels));
  }

  function renderLevelGrid() {
    elLevelGrid.innerHTML = "";
    LEVELS.forEach((lvl, idx) => {
      const unlocked = idx < unlockedCount;
      const completed = completedLevels.includes(idx);
      const btn = document.createElement("button");
      btn.className = "level-card" + (unlocked ? "" : " locked") + (completed ? " completed" : "");
      btn.disabled = !unlocked;
      const shortName = lvl.name.replace(/^Level \d+\s*[—-]\s*/, "");
      btn.innerHTML = `
        <span class="level-num">${unlocked ? idx + 1 : "🔒"}</span>
        <span class="level-title-sm">${shortName}</span>
        <span class="level-badge">${completed ? "Cleared" : unlocked ? "Unlocked" : "Locked"}</span>
      `;
      if (unlocked) {
        btn.addEventListener("click", () => {
          ensureAudio();
          elLevelSelectOverlay.classList.add("hidden");
          elFrontPage.classList.add("hidden");
          started = true;
          loadLevel(idx);
        });
      }
      elLevelGrid.appendChild(btn);
    });
  }

  function showFrontPage() {
    started = false;
    elOverlay.classList.add("hidden");
    elLevelSelectOverlay.classList.add("hidden");
    elHowToPlayOverlay.classList.add("hidden");
    elFrontPage.classList.remove("hidden");
  }

  // Ambient mine crystal clusters & lanterns (single-screen environment)
  const BG_CRYSTALS = [
    { x: 64, y: 548, h: 48, w: 18, tilt: -0.22 },
    { x: 86, y: 552, h: 34, w: 14, tilt: 0.18 },
    { x: 1030, y: 548, h: 52, w: 20, tilt: 0.24 },
    { x: 1004, y: 552, h: 36, w: 14, tilt: -0.15 },
    { x: 68, y: 170, h: 32, w: 12, tilt: 0.35 },
    { x: 1034, y: 165, h: 34, w: 13, tilt: -0.32 }
  ];

  const LANTERNS = [
    { x: 190, y: 105 },
    { x: 550, y: 92 },
    { x: 910, y: 105 },
    { x: 350, y: 420 },
    { x: 750, y: 420 }
  ];

  // Solid single-screen mine platforms for the playable miner
  const MINE_PLATFORMS = [
    { x: 24, y: 560, w: 132, h: 24 },    // Bottom-left bedrock ledge
    { x: 944, y: 560, w: 132, h: 24 },   // Bottom-right bedrock ledge
    { x: 345, y: 560, w: 96, h: 22 },    // Inner-left ledge
    { x: 659, y: 560, w: 96, h: 22 },    // Inner-right ledge
    { x: 110, y: 415, w: 230, h: 16 },   // Mid-low left steel deck
    { x: 760, y: 415, w: 230, h: 16 },   // Mid-low right steel deck
    { x: 430, y: 390, w: 240, h: 16 },   // Center steel bridge
    { x: 215, y: 278, w: 220, h: 15 },   // Upper-left catwalk
    { x: 665, y: 278, w: 220, h: 15 },   // Upper-right catwalk
    { x: 460, y: 185, w: 180, h: 14 }    // Top hopper gantry
  ];

  // Keyboard input state for smooth miner movement
  const keys = { left: false, right: false, jump: false };

  window.addEventListener("keydown", (e) => {
    const code = e.code;
    if (code === "KeyA" || code === "ArrowLeft") keys.left = true;
    if (code === "KeyD" || code === "ArrowRight") keys.right = true;
    if (code === "Space" || code === "KeyW" || code === "ArrowUp") {
      if (!started) return;
      e.preventDefault();
      if (state && state.miner && state.miner.onGround) {
        state.miner.vy = -540;
        state.miner.onGround = false;
        spawnParticles(state.miner.x, state.miner.y + state.miner.h / 2, "#8ad3ff", 5, 75);
      }
    }
    if (code === "KeyE" && started && state && !state.ended) {
      interactWithWorld();
    }
    if (code === "KeyR" && started) {
      loadLevel(levelIndex);
    }
  });

  window.addEventListener("keyup", (e) => {
    const code = e.code;
    if (code === "KeyA" || code === "ArrowLeft") keys.left = false;
    if (code === "KeyD" || code === "ArrowRight") keys.right = false;
  });

  function interactWithWorld() {
    const m = state.miner;
    if (!m) return;
    ensureAudio();

    // 1. Check nearby tunnel bells
    let interacted = false;
    for (const b of state.bells) {
      const dist = Math.hypot(m.x - b.x, m.y - b.y);
      if (dist < b.r + 58) {
        strikeBell(b, m.facing * 5.6);
        interacted = true;
        break;
      }
    }

    // 2. Check nearby overhead hopper
    if (!interacted) {
      const distHopper = Math.hypot(m.x - HOPPER.x, m.y - HOPPER.y);
      if (distHopper < 165 && state.oreLeft > 0) {
        launchOre(m.facing * 120, 60);
        interacted = true;
      }
    }

    // 3. Feedback pulse if nothing directly in range
    if (!interacted) {
      spawnRing(m.x, m.y, "#8ad3ff", 55);
    }
  }

  function isChutesBalanced() {
    const targetA = state.def.targetA ?? 50;
    const targetB = state.def.targetB ?? 50;
    const tol = state.def.tolerance ?? 5;
    return (
      Math.abs(state.chuteAPct - targetA) <= tol &&
      Math.abs(state.chuteBPct - targetB) <= tol
    );
  }

  function tryUnlockBalanceGate() {
    if (state.def.mode !== "balance" || state.gateOpen) return;
    const orbsDone = !state.orbs || state.orbs.length === 0 || state.orbsCollected >= state.orbs.length;
    const stabDone = !state.stabilizers || state.stabilizers.length === 0 || state.stabilizersActive >= state.stabilizers.length;

    // Level 5 Guardian shield weakening when harmonic sequence is completed
    if (state.guardian && state.chordComplete && state.guardian.shieldUp) {
      state.guardian.shieldUp = false;
      state.guardian.hp = Math.max(0, state.guardian.hp - 3);
      state.guardian.hitFlash = 0.6;
      state.guardian.stage = state.guardian.hp > 6 ? 1 : state.guardian.hp > 3 ? 2 : 3;
      playChordFanfare(state.def.chord);
      spawnRing(W / 2, 225, "#ff5b6e", 145);
      state.popups.push({
        x: W / 2,
        y: 145,
        text: "SHIELD WEAKENED! CLICK CORE WEAK POINTS",
        color: "#f6c177",
        life: 2.2,
        maxLife: 2.2
      });
    }

    const guardianDefeated = !state.guardian || state.guardian.hp <= 0;
    if (state.chordComplete && isChutesBalanced() && orbsDone && stabDone && guardianDefeated) {
      state.gateOpen = true;
      playChordFanfare(state.def.chord);
      state.def.gates.forEach((g) => {
        spawnParticles(g.x + g.w / 2, g.y, "#3de0a0", 26, 260);
        spawnRing(g.x + g.w / 2, g.y, "#3de0a0", 140);
      });
      state.popups.push({
        x: W / 2,
        y: 120,
        text: "ALL CONDITIONS MET! GATES OPEN",
        color: "#3de0a0",
        life: 2.0,
        maxLife: 2.0
      });
      updateHUD();
      setTimeout(() => {
        if (state && !state.ended && state.def.mode === "balance" && state.gateOpen) {
          endGame(true, `Level ${levelIndex + 1} cleared! Harmonic chord complete and all requirements satisfied.`);
        }
      }, 900);
    }
  }

  elBtnAToB.addEventListener("click", () => {
    if (!started || !state || state.ended || state.def.mode !== "balance") return;
    ensureAudio();
    const amount = Math.min(5, state.chuteAPct);
    if (amount <= 0) return;
    state.chuteAPct -= amount;
    state.chuteBPct += amount;
    playChuteTone(isChutesBalanced());
    updateHUD();
    tryUnlockBalanceGate();
  });

  elBtnBToA.addEventListener("click", () => {
    if (!started || !state || state.ended || state.def.mode !== "balance") return;
    ensureAudio();
    const amount = Math.min(5, state.chuteBPct);
    if (amount <= 0) return;
    state.chuteBPct -= amount;
    state.chuteAPct += amount;
    playChuteTone(isChutesBalanced());
    updateHUD();
    tryUnlockBalanceGate();
  });

  function strikeBell(b, swayImpulse = 4.5) {
    if (b.cooldown > 0) return;
    b.cooldown = 0.22;
    b.glow = 1;
    b.swayVel += swayImpulse;
    state.bellStrikes++;
    playBell(b.note);
    // Double glowing sound-wave rings
    spawnRing(b.x, b.y, b.color, 120);
    setTimeout(() => {
      if (state && !state.ended) spawnRing(b.x, b.y, "#e8f6ff", 85);
    }, 85);
    spawnParticles(b.x, b.y + b.r * 0.2, b.color, 14, 175);
    // Floating visual feedback popup
    state.popups.push({
      x: b.x,
      y: b.y - b.r - 18,
      text: `♪ ${b.note} • ${b.name}`,
      color: b.color,
      life: 1.1,
      maxLife: 1.1
    });

    if (!state.gateOpen && b.note in state.noteTimers) {
      const expected = state.def.chord[state.chordProgress];
      if (b.note === expected) {
        state.noteTimers[b.note] = state.def.chordDuration;
        state.chordProgress++;
        state.sequenceErrorTimer = 0;

        if (state.chordProgress >= state.def.chord.length) {
          state.chordComplete = true;
          if (state.def.mode === "balance") {
            playChordFanfare(state.def.chord);
            if (isChutesBalanced()) {
              tryUnlockBalanceGate();
            } else {
              state.popups.push({
                x: W / 2,
                y: 120,
                text: "CHORD COMPLETE! NOW BALANCE CHUTES (45%–55%)",
                color: "#e0a952",
                life: 2.2,
                maxLife: 2.2
              });
            }
          } else {
            state.gateOpen = true;
            playChordFanfare(state.def.chord);
            state.def.gates.forEach((g) => {
              spawnParticles(g.x + g.w / 2, g.y, "#3de0a0", 26, 260);
              spawnRing(g.x + g.w / 2, g.y, "#3de0a0", 140);
            });
            state.popups.push({
              x: W / 2,
              y: 120,
              text: "HARMONIC CHORD COMPLETE! GATES UNLOCKED",
              color: "#3de0a0",
              life: 2.0,
              maxLife: 2.0
            });
          }
        } else {
          state.popups.push({
            x: b.x,
            y: b.y - b.r - 36,
            text: `✓ ${state.chordProgress}/${state.def.chord.length} NEXT: ${state.def.chord[state.chordProgress]}`,
            color: "#3de0a0",
            life: 1.2,
            maxLife: 1.2
          });
        }
      } else {
        // Wrong order: warn & reset sequence
        state.chordProgress = 0;
        for (const n of state.def.chord) state.noteTimers[n] = 0;
        state.sequenceErrorTimer = 2.0;
        playErrorTone();
        spawnRing(b.x, b.y, "#ff5b6e", 115);
        state.popups.push({
          x: b.x,
          y: b.y - b.r - 36,
          text: `✗ WRONG ORDER! EXPECTED ${expected}`,
          color: "#ff5b6e",
          life: 1.5,
          maxLife: 1.5
        });
      }
      updateHUD();
    }
  }

  function createMiner(start = { x: 550, y: 355 }) {
    return {
      x: start.x,
      y: start.y,
      w: 26,
      h: 40,
      vx: 0,
      vy: 0,
      facing: 1,
      onGround: false,
      walkCycle: 0,
      hp: 3,
      maxHp: 3,
      invulnTimer: 0,
      damageFlash: 0
    };
  }

  function loadLevel(idx) {
    levelIndex = idx % LEVELS.length;
    const def = LEVELS[levelIndex];
    state = {
      def,
      miner: createMiner(def.minerStart || { x: 550, y: 355 }),
      ores: [],
      particles: [],
      rings: [],
      popups: [],
      bells: def.bells.map((b) => ({
        ...b,
        name: b.name || BELL_NAMES[b.note] || "Alloy Bell",
        glow: 0,
        swayAngle: 0,
        swayVel: 0,
        cooldown: 0
      })),
      noteTimers: Object.fromEntries(def.chord.map((n) => [n, 0])),
      chordProgress: 0,
      sequenceErrorTimer: 0,
      gateOpen: false,
      gateAnim: 0, // 0 closed -> 1 open
      chuteA: 0,
      chuteB: 0,
      chuteAPct: def.mode === "balance" ? (def.startA ?? 80) : 0,
      chuteBPct: def.mode === "balance" ? (def.startB ?? 20) : 0,
      chordComplete: false,
      orbs: (def.orbs || []).map((o) => ({ ...o, collected: false })),
      stabilizers: (def.stabilizers || []).map((s) => ({ ...s, active: false })),
      stabilizersActive: 0,
      guardian: def.hasCore
        ? { hp: 9, maxHp: 9, stage: 1, shieldUp: true, hitFlash: 0 }
        : null,
      checkpoints: (def.checkpoints || []).map((c) => ({ ...c, active: false })),
      checkpoint: def.minerStart ? { ...def.minerStart } : { x: 550, y: 355 },
      fallingShards: [],
      shardTimer: 2.2,
      orbsCollected: 0,
      oreLeft: def.maxOre,
      tremorTimer: def.tremorInterval * 0.65,
      tremorState: "calm", // calm | warning | active
      tremorActiveLeft: 0,
      shakeMag: 0,
      ended: false,
      bellStrikes: 0,
      timeElapsed: 0
    };
    elOverlay.classList.add("hidden");
    renderChordSlots();
    updateHUD();
  }

  function renderChordSlots() {
    elChordSlots.innerHTML = "";
    state.def.chord.forEach((note, idx) => {
      if (idx > 0) {
        const arrow = document.createElement("span");
        arrow.className = "chord-arrow";
        arrow.textContent = "→";
        elChordSlots.appendChild(arrow);
      }
      const div = document.createElement("div");
      div.className = "chord-slot";
      div.dataset.index = String(idx);
      div.dataset.note = note;
      div.textContent = note;
      elChordSlots.appendChild(div);
    });
  }

  function updateHUD() {
    const def = state.def;
    elLevelName.textContent = def.name;
    elOreLeft.textContent = state.oreLeft;

    // Chord sequence slots (ordered)
    const slots = elChordSlots.querySelectorAll(".chord-slot");
    slots.forEach((slot) => {
      const idx = Number(slot.dataset.index);
      const completed = state.gateOpen || idx < state.chordProgress;
      const isNext = !state.gateOpen && idx === state.chordProgress;
      slot.classList.toggle("active", completed);
      slot.classList.toggle("next", isNext);
    });

    // Gate status
    elGateStatus.className = "gate-status";
    if (state.gateOpen) {
      elGateStatus.textContent = "ACOUSTIC GATE OPEN";
      elGateStatus.classList.add("open");
    } else if (state.sequenceErrorTimer > 0) {
      elGateStatus.textContent = "WRONG ORDER — SEQUENCE RESET!";
      elGateStatus.classList.add("error");
    } else {
      const nextNote = def.chord[state.chordProgress];
      elGateStatus.textContent = `SEQ ${state.chordProgress}/${def.chord.length} — NEXT: ${nextNote}`;
    }

    // Chute meters & interactive Level 2 balance controls
    const isBalanceMode = def.mode === "balance";
    if (elChuteControls) {
      elChuteControls.classList.toggle("hidden", !isBalanceMode || !started);
    }

    if (isBalanceMode) {
      const balanced = isChutesBalanced();
      elMeterA.style.width = `${state.chuteAPct}%`;
      elMeterB.style.width = `${state.chuteBPct}%`;
      elCountA.textContent = `${state.chuteAPct}%`;
      elCountB.textContent = `${state.chuteBPct}%`;
      elMeterA.className = "meter-fill " + (balanced ? "full" : "warn");
      elMeterB.className = "meter-fill " + (balanced ? "full" : "warn");

      if (elCtrlFillA) {
        const targetA = def.targetA ?? 50;
        const targetB = def.targetB ?? 50;
        const tol = def.tolerance ?? 5;
        elCtrlFillA.style.width = `${state.chuteAPct}%`;
        elCtrlFillB.style.width = `${state.chuteBPct}%`;
        elCtrlFillA.className = "ctrl-fill " + (balanced ? "balanced" : "warn");
        elCtrlFillB.className = "ctrl-fill " + (balanced ? "balanced" : "warn");
        elCtrlPctA.textContent = `${state.chuteAPct}%`;
        elCtrlPctB.textContent = `${state.chuteBPct}%`;
        const reqLabel = tol > 0 && targetA === 50 ? "45%–55%" : `A:${targetA}% / B:${targetB}%`;
        elChuteFeedback.textContent = balanced ? `BALANCED ✓ (${reqLabel})` : `UNBALANCED! NEED ${reqLabel}`;
        elChuteFeedback.className = "chute-feedback" + (balanced ? " balanced" : "");
      }
    } else {
      const pctA = Math.min(100, (state.chuteA / Math.max(1, def.quota)) * 100);
      const pctB = Math.min(100, (state.chuteB / Math.max(1, def.quota)) * 100);
      elMeterA.style.width = `${pctA}%`;
      elMeterB.style.width = `${pctB}%`;
      elCountA.textContent = `${state.chuteA}/${def.quota}`;
      elCountB.textContent = `${state.chuteB}/${def.quota}`;

      const diff = state.chuteA - state.chuteB;
      elMeterA.className = "meter-fill" + (state.chuteA >= def.quota ? " full" : "") + (diff >= 2 ? " warn" : "");
      elMeterB.className = "meter-fill" + (state.chuteB >= def.quota ? " full" : "") + (diff <= -2 ? " warn" : "");
    }

    // Tremor indicator & HUD mode visibility
    const isExitMode = def.mode === "exit";
    elTremorInd.className = "tremor-indicator";
    if (isExitMode) {
      elTremorText.textContent = "NONE";
      elCountA.textContent = "--";
      elCountB.textContent = "--";
      elMeterA.style.width = "0%";
      elMeterB.style.width = "0%";
    } else if (state.tremorState === "warning") {
      elTremorInd.classList.add("warning");
      elTremorText.textContent = "WARNING";
    } else if (state.tremorState === "active") {
      elTremorInd.classList.add("active");
      elTremorText.textContent = "ACTIVE!";
    } else {
      elTremorText.textContent = "CALM";
    }
  }

  function spawnParticles(x, y, color, count = 12, speed = 180) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 40 + Math.random() * speed;
      state.particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        r: 2 + Math.random() * 3,
        life: 0.4 + Math.random() * 0.45,
        maxLife: 0.85,
        color
      });
    }
  }

  function spawnRing(x, y, color, maxR = 95) {
    state.rings.push({ x, y, r: 16, maxR, color, alpha: 0.9 });
  }

  function launchOre(vx, vy) {
    if (state.ended || state.oreLeft <= 0) return;
    state.oreLeft--;
    state.ores.push({
      x: HOPPER.x,
      y: HOPPER.y + 18,
      vx,
      vy,
      r: ORE_RADIUS,
      trail: []
    });
    spawnParticles(HOPPER.x, HOPPER.y + 16, "#8ad3ff", 7, 90);
    elHint.style.opacity = "0";
    updateHUD();
  }

  function getAimVelocity() {
    const dx = aimPoint.x - HOPPER.x;
    const dy = aimPoint.y - HOPPER.y;
    const dist = Math.hypot(dx, dy) || 1;
    const clamped = Math.min(dist, 260);
    const speed = 180 + (clamped / 260) * (LAUNCH_SPEED_MAX - 180);
    const nx = dx / dist;
    const ny = Math.max(0.15, dy / dist);
    const norm = Math.hypot(nx, ny);
    return { vx: (nx / norm) * speed, vy: (ny / norm) * speed };
  }

  function pointerToCanvas(e) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = W / rect.width;
    const scaleY = H / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY
    };
  }

  canvas.addEventListener("pointerdown", (e) => {
    if (!started || state.ended) return;
    ensureAudio();
    const pt = pointerToCanvas(e);

    // Allow clicking on weakened Guardian Core weak points (Level 5)
    if (state.guardian && !state.guardian.shieldUp && state.guardian.hp > 0) {
      if (Math.hypot(pt.x - W / 2, pt.y - 225) <= 68) {
        state.guardian.hp = Math.max(0, state.guardian.hp - 1);
        state.guardian.hitFlash = 0.35;
        state.guardian.stage = state.guardian.hp > 6 ? 1 : state.guardian.hp > 3 ? 2 : 3;
        playBell("C6", 0.16);
        spawnParticles(pt.x, pt.y, "#ff5b6e", 14, 170);
        spawnRing(W / 2, 225, "#e879f9", 95);
        state.popups.push({
          x: W / 2,
          y: 165,
          text: `GUARDIAN HIT! ${state.guardian.hp}/${state.guardian.maxHp}`,
          color: "#ff5b6e",
          life: 1.0,
          maxLife: 1.0
        });
        tryUnlockBalanceGate();
        return;
      }
    }

    // Allow clicking directly on a cobalt-alloy bell when miner is nearby
    const m = state.miner;
    for (const b of state.bells) {
      const clickedBell = Math.hypot(pt.x - b.x, pt.y - b.y) <= b.r + 14;
      const minerNearby = m ? Math.hypot(m.x - b.x, m.y - b.y) <= b.r + 135 : true;
      if (clickedBell && minerNearby) {
        strikeBell(b, (pt.x >= b.x ? -1 : 1) * 6.0);
        return;
      }
    }

    isAiming = true;
    aimPoint = pt;
    canvas.setPointerCapture(e.pointerId);
  });

  canvas.addEventListener("pointermove", (e) => {
    if (!isAiming) return;
    aimPoint = pointerToCanvas(e);
  });

  canvas.addEventListener("pointerup", () => {
    if (!isAiming) return;
    isAiming = false;
    const { vx, vy } = getAimVelocity();
    launchOre(vx, vy);
  });

  elBtnMenu.addEventListener("click", () => {
    showFrontPage();
  });

  elBtnAudio.addEventListener("click", () => {
    audioEnabled = !audioEnabled;
    elBtnAudio.textContent = audioEnabled ? "SFX ON" : "SFX OFF";
  });

  elBtnReset.addEventListener("click", () => {
    loadLevel(levelIndex);
  });

  elBtnPlay.addEventListener("click", () => {
    ensureAudio();
    started = true;
    elFrontPage.classList.add("hidden");
    loadLevel(0);
  });

  elBtnLevelSelect.addEventListener("click", () => {
    renderLevelGrid();
    elLevelSelectOverlay.classList.remove("hidden");
  });

  elBtnLevelsBack.addEventListener("click", () => {
    elLevelSelectOverlay.classList.add("hidden");
  });

  elBtnHowToPlay.addEventListener("click", () => {
    elHowToPlayOverlay.classList.remove("hidden");
  });

  elBtnHowToBack.addEventListener("click", () => {
    elHowToPlayOverlay.classList.add("hidden");
  });

  elBtnRetry.addEventListener("click", () => {
    loadLevel(levelIndex);
  });

  elBtnNext.addEventListener("click", () => {
    loadLevel(levelIndex + 1);
  });

  elBtnOverlayMenu.addEventListener("click", () => {
    showFrontPage();
  });

  if (elBtnOverlayLevels) {
    elBtnOverlayLevels.addEventListener("click", () => {
      elOverlay.classList.add("hidden");
      renderLevelGrid();
      elLevelSelectOverlay.classList.remove("hidden");
    });
  }

  // Collision helper: circle vs line segment
  function collideCircleSegment(ball, x1, y1, x2, y2, restitution = 0.72) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) return;
    let t = ((ball.x - x1) * dx + (ball.y - y1) * dy) / lenSq;
    t = Math.max(0, Math.min(1, t));
    const cx = x1 + t * dx;
    const cy = y1 + t * dy;
    const distX = ball.x - cx;
    const distY = ball.y - cy;
    const dist = Math.hypot(distX, distY);
    if (dist < ball.r && dist > 0.0001) {
      const nx = distX / dist;
      const ny = distY / dist;
      ball.x += nx * (ball.r - dist);
      ball.y += ny * (ball.r - dist);
      const dot = ball.vx * nx + ball.vy * ny;
      if (dot < 0) {
        ball.vx -= (1 + restitution) * dot * nx;
        ball.vy -= (1 + restitution) * dot * ny;
      }
    }
  }

  function endGame(won, reason) {
    if (state.ended) return;
    state.ended = true;
    if (won) {
      if (!completedLevels.includes(levelIndex)) {
        completedLevels.push(levelIndex);
      }
      if (levelIndex + 1 >= unlockedCount && unlockedCount < LEVELS.length) {
        unlockedCount = levelIndex + 2;
      }
      saveProgress();
    }
    const extraStrikes = Math.max(0, state.bellStrikes - state.def.chord.length);
    const score = won
      ? Math.max(100, 1000 - extraStrikes * 50 - Math.floor(state.timeElapsed) * 5)
      : 0;
    const statusLabel = won ? "Cleared ✓" : "Incomplete";
    elOverlayTitle.textContent = won
      ? (levelIndex === 0
          ? "Level 1 Complete"
          : levelIndex === LEVELS.length - 1
          ? "Eternal Cobalt Core Restored"
          : `Level ${levelIndex + 1} Complete`)
      : "Supply Imbalanced";
    elOverlayBody.textContent = reason;
    if (won && levelIndex === LEVELS.length - 1) {
      const levelList = LEVELS.map((_, i) => `L${i + 1} ${completedLevels.includes(i) ? "✓" : "○"}`).join("  •  ");
      elOverlayStats.innerHTML = `
        <span>Final Score: <strong>${score}</strong></span>
        <span>Completed: <strong>${levelList}</strong></span>
      `;
    } else {
      elOverlayStats.innerHTML = `
        <span>Score: <strong>${score}</strong></span>
        <span>Chord: <strong>${state.def.chord.join(" → ")}</strong></span>
        <span>Status: <strong>${statusLabel}</strong></span>
      `;
    }
    elBtnNext.style.display = won ? "inline-block" : "none";
    elBtnNext.textContent =
      levelIndex === LEVELS.length - 1
        ? "Play Again"
        : `Continue to Level ${levelIndex + 2}`;
    elOverlay.classList.remove("hidden");
  }

  function update(dt) {
    if (!state) return;

    // Ambient dust always moves
    dust.forEach((d) => {
      d.y += d.vy * dt;
      if (d.y < -4) {
        d.y = H + 4;
        d.x = Math.random() * W;
      }
    });

    if (!started || state.ended) return;

    state.timeElapsed += dt;

    // Update playable miner movement, gravity, platform collisions & world bounds
    updateMiner(dt);

    // Update note decay timers & sequence error banner
    if (state.sequenceErrorTimer > 0) {
      state.sequenceErrorTimer = Math.max(0, state.sequenceErrorTimer - dt);
      if (state.sequenceErrorTimer === 0) updateHUD();
    }
    if (!state.gateOpen) {
      let changed = false;
      for (const note of state.def.chord) {
        if (state.noteTimers[note] > 0) {
          state.noteTimers[note] = Math.max(0, state.noteTimers[note] - dt);
          if (state.noteTimers[note] === 0) changed = true;
        }
      }
      if (changed) updateHUD();
    } else {
      state.gateAnim = Math.min(1, state.gateAnim + dt * 1.9);
    }

    // Update bell sway & glow
    state.bells.forEach((b) => {
      b.glow = Math.max(0, b.glow - dt * 0.65);
      b.cooldown = Math.max(0, b.cooldown - dt);
      const spring = -18 * b.swayAngle - 2.6 * b.swayVel;
      b.swayVel += spring * dt;
      b.swayAngle += b.swayVel * dt;
    });

    // Magnetic tremor cycle (skip on Level 1 exit mode)
    if (state.def.mode === "exit") {
      state.tremorState = "calm";
      state.shakeMag = 0;
    } else if (state.tremorState === "calm") {
      state.tremorTimer -= dt;
      if (state.tremorTimer <= 1.8) {
        state.tremorState = "warning";
        updateHUD();
      }
    } else if (state.tremorState === "warning") {
      state.tremorTimer -= dt;
      state.shakeMag = 1.5;
      if (state.tremorTimer <= 0) {
        state.tremorState = "active";
        state.tremorActiveLeft = state.def.tremorDuration;
        playTremorRumble();
        updateHUD();
      }
    } else if (state.tremorState === "active") {
      state.tremorActiveLeft -= dt;
      state.shakeMag = 4.5;
      if (state.tremorActiveLeft <= 0) {
        state.tremorState = "calm";
        state.tremorTimer = state.def.tremorInterval;
        state.shakeMag = 0;
        updateHUD();
      }
    }

    // Update ores
    for (let i = state.ores.length - 1; i >= 0; i--) {
      const o = state.ores[i];
      o.vy += GRAVITY * dt;

      // Apply magnetic tremor pull
      if (state.tremorState === "active") {
        state.def.magnets.forEach((m) => {
          const dx = m.x - o.x;
          const dy = m.y - o.y;
          const dist = Math.hypot(dx, dy);
          if (dist < m.radius && dist > 10) {
            const pull = (1 - dist / m.radius) * state.def.tremorStrength;
            o.vx += (dx / dist) * pull * dt;
            o.vy += (dy / dist) * pull * dt;
          }
        });
      }

      o.x += o.vx * dt;
      o.y += o.vy * dt;

      o.trail.push({ x: o.x, y: o.y });
      if (o.trail.length > 10) o.trail.shift();

      // Cavern side walls
      if (o.x - o.r < 24) {
        o.x = 24 + o.r;
        o.vx = Math.abs(o.vx) * 0.72;
      } else if (o.x + o.r > W - 24) {
        o.x = W - 24 - o.r;
        o.vx = -Math.abs(o.vx) * 0.72;
      }

      // Ceiling
      if (o.y - o.r < 20) {
        o.y = 20 + o.r;
        o.vy = Math.abs(o.vy) * 0.65;
      }

      // Static mine walls
      state.def.walls.forEach((w) => {
        collideCircleSegment(o, w.x1, w.y1, w.x2, w.y2, 0.76);
      });

      // Acoustic gates (if locked)
      if (!state.gateOpen) {
        state.def.gates.forEach((g) => {
          collideCircleSegment(o, g.x, g.y, g.x + g.w, g.y, 0.78);
        });
      }

      // Tunnel bells
      state.bells.forEach((b) => {
        const dx = o.x - b.x;
        const dy = o.y - b.y;
        const dist = Math.hypot(dx, dy);
        const minDist = o.r + b.r;
        if (dist < minDist && dist > 0.001) {
          const nx = dx / dist;
          const ny = dy / dist;
          o.x = b.x + nx * minDist;
          o.y = b.y + ny * minDist;
          const dot = o.vx * nx + o.vy * ny;
          if (dot < 0) {
            o.vx -= 1.82 * dot * nx;
            o.vy -= 1.82 * dot * ny;
          }

          if (b.cooldown <= 0) {
            strikeBell(b, (o.vx > 0 ? 1 : -1) * 5.2);
          }
        }
      });

      // Output chutes
      const { A, B } = state.def.chutes;
      let removed = false;
      if (o.y + o.r > A.y && o.x > A.x && o.x < A.x + A.w) {
        state.chuteA++;
        playChuteTone(true);
        spawnParticles(o.x, A.y, "#3de0a0", 14, 160);
        state.ores.splice(i, 1);
        removed = true;
        updateHUD();
      } else if (o.y + o.r > B.y && o.x > B.x && o.x < B.x + B.w) {
        state.chuteB++;
        playChuteTone(true);
        spawnParticles(o.x, B.y, "#3de0a0", 14, 160);
        state.ores.splice(i, 1);
        removed = true;
        updateHUD();
      }

      if (removed) continue;

      // Hazard fissure
      for (const h of state.def.hazards) {
        if (o.y + o.r > h.y && o.x > h.x && o.x < h.x + h.w) {
          playChuteTone(false);
          spawnParticles(o.x, h.y, "#ff5b6e", 16, 170);
          state.ores.splice(i, 1);
          removed = true;
          break;
        }
      }
      if (removed) continue;

      // Fell off bottom
      if (o.y > H + 40) {
        state.ores.splice(i, 1);
      }
    }

    // Update particles & rings
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 120 * dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }

    for (let i = state.rings.length - 1; i >= 0; i--) {
      const r = state.rings[i];
      r.r += 190 * dt;
      r.alpha = Math.max(0, 1 - r.r / r.maxR);
      if (r.r >= r.maxR) state.rings.splice(i, 1);
    }

    // Update floating feedback popups
    for (let i = state.popups.length - 1; i >= 0; i--) {
      const p = state.popups[i];
      p.life -= dt;
      p.y -= 36 * dt;
      if (p.life <= 0) state.popups.splice(i, 1);
    }

    // Win / Loss checks
    if (state.def.mode === "exit") {
      if (state.gateOpen && state.def.exit) {
        const ex = state.def.exit;
        const m = state.miner;
        if (m && m.x > ex.x && m.x < ex.x + ex.w && m.y + m.h / 2 > ex.y) {
          endGame(true, "You struck Cobalt (C) then Azure (G), unlocked the acoustic gate, and reached the exit!");
        }
      }
    } else {
      const q = state.def.quota;
      if (state.chuteA >= q && state.chuteB >= q) {
        endGame(true, `Both output chutes filled to quota with harmonic balance!`);
      } else if (Math.abs(state.chuteA - state.chuteB) >= q + 1) {
        endGame(false, `One chute overloaded while the other lagged behind. Keep supply balanced!`);
      } else if (state.oreLeft === 0 && state.ores.length === 0) {
        endGame(false, `Out of cobalt ore before both chutes reached quota. Try again!`);
      }
    }
  }

  function drawBackground() {
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, "#0b1426");
    grad.addColorStop(0.55, "#070c17");
    grad.addColorStop(1, "#04070e");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Subtle rock strata bands
    ctx.fillStyle = "rgba(30, 52, 92, 0.14)";
    for (let y = 70; y < H; y += 95) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W * 0.35, y + 18);
      ctx.lineTo(W * 0.72, y - 12);
      ctx.lineTo(W, y + 14);
      ctx.lineTo(W, y + 36);
      ctx.lineTo(0, y + 36);
      ctx.closePath();
      ctx.fill();
    }

    // Cavern border walls
    ctx.fillStyle = "#0e172a";
    ctx.fillRect(0, 0, 24, H);
    ctx.fillRect(W - 24, 0, 24, H);
    ctx.fillRect(0, 0, W, 20);
    ctx.strokeStyle = "rgba(77, 166, 255, 0.25)";
    ctx.lineWidth = 2;
    ctx.strokeRect(24, 20, W - 48, H - 20);

    // Metallic mine support structures (vertical steel I-beams & cross braces)
    ctx.fillStyle = "rgba(38, 52, 78, 0.55)";
    [135, 965].forEach((bx) => {
      ctx.fillRect(bx - 10, 20, 20, H - 20);
      ctx.strokeStyle = "rgba(198, 152, 74, 0.28)";
      ctx.lineWidth = 2;
      ctx.strokeRect(bx - 10, 20, 20, H - 20);
      for (let ry = 55; ry < H; ry += 60) {
        ctx.beginPath();
        ctx.moveTo(bx - 9, ry);
        ctx.lineTo(bx + 9, ry + 26);
        ctx.stroke();
      }
    });

    // Overhead steel gantry beam
    ctx.fillStyle = "#1b2842";
    ctx.fillRect(24, 18, W - 48, 12);
    ctx.strokeStyle = "rgba(224, 169, 82, 0.45)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(24, 30);
    ctx.lineTo(W - 24, 30);
    ctx.stroke();

    // Underground stalactites along ceiling
    ctx.fillStyle = "#0c1424";
    for (let sx = 60; sx < W - 40; sx += 95) {
      const sh = 18 + ((sx * 17) % 26);
      ctx.beginPath();
      ctx.moveTo(sx - 20, 20);
      ctx.lineTo(sx, 20 + sh);
      ctx.lineTo(sx + 20, 20);
      ctx.closePath();
      ctx.fill();
    }

    // Warm flickering mine lanterns
    const flicker = 0.92 + Math.sin(performance.now() * 0.008) * 0.08;
    LANTERNS.forEach((l) => {
      const lg = ctx.createRadialGradient(l.x, l.y, 4, l.x, l.y, 130 * flicker);
      lg.addColorStop(0, "rgba(255, 198, 105, 0.24)");
      lg.addColorStop(0.45, "rgba(224, 145, 58, 0.08)");
      lg.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.arc(l.x, l.y, 130 * flicker, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#ffd98a";
      ctx.beginPath();
      ctx.arc(l.x, l.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
    });

    // Glowing cobalt crystal clusters
    BG_CRYSTALS.forEach((c) => {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.tilt);
      const glow = ctx.createRadialGradient(0, -c.h * 0.5, 2, 0, -c.h * 0.5, c.h * 1.1);
      glow.addColorStop(0, "rgba(90, 195, 255, 0.35)");
      glow.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, -c.h * 0.5, c.h * 1.1, 0, Math.PI * 2);
      ctx.fill();

      const cg = ctx.createLinearGradient(0, -c.h, 0, 0);
      cg.addColorStop(0, "#b8eaff");
      cg.addColorStop(0.45, "#2f93ff");
      cg.addColorStop(1, "#0d3575");
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.moveTo(0, -c.h);
      ctx.lineTo(c.w * 0.5, -c.h * 0.3);
      ctx.lineTo(c.w * 0.35, 0);
      ctx.lineTo(-c.w * 0.35, 0);
      ctx.lineTo(-c.w * 0.5, -c.h * 0.3);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });

    // Floating dust motes
    dust.forEach((d) => {
      ctx.fillStyle = `rgba(138, 211, 255, ${d.alpha})`;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function updateMiner(dt) {
    const m = state.miner;
    if (!m) return;

    const accel = m.onGround ? 1800 : 1200;
    const maxSpeed = 290;
    const friction = m.onGround ? 0.82 : 0.94;

    if (keys.left) {
      m.vx -= accel * dt;
      m.facing = -1;
    } else if (keys.right) {
      m.vx += accel * dt;
      m.facing = 1;
    } else {
      m.vx *= friction;
    }

    m.vx = Math.max(-maxSpeed, Math.min(maxSpeed, m.vx));
    if (Math.abs(m.vx) < 4) m.vx = 0;

    // Gravity
    const prevBottom = m.y + m.h / 2;
    m.vy += 1100 * dt;
    m.vy = Math.min(m.vy, 760);

    m.x += m.vx * dt;
    m.y += m.vy * dt;
    m.onGround = false;

    // World boundaries
    if (m.x - m.w / 2 < 24) {
      m.x = 24 + m.w / 2;
      m.vx = 0;
    } else if (m.x + m.w / 2 > W - 24) {
      m.x = W - 24 - m.w / 2;
      m.vx = 0;
    }
    if (m.y - m.h / 2 < 20) {
      m.y = 20 + m.h / 2;
      m.vy = 0;
    }

    // Closed vertical acoustic gate collision
    if (!state.gateOpen) {
      for (const g of state.def.gates) {
        if (!g.vertical) continue;
        if (m.y + m.h / 2 > g.y && m.y - m.h / 2 < g.y + g.h) {
          if (m.x + m.w / 2 > g.x && m.x < g.x + g.w / 2) {
            m.x = g.x - m.w / 2;
            m.vx = 0;
          }
        }
      }
    }

    // Solid vault obstacles (require repositioning before striking bells)
    if (state.def.obstacles) {
      for (const ob of state.def.obstacles) {
        if (
          m.x + m.w / 2 > ob.x &&
          m.x - m.w / 2 < ob.x + ob.w &&
          m.y + m.h / 2 > ob.y &&
          m.y - m.h / 2 < ob.y + ob.h
        ) {
          const overlapLeft = m.x + m.w / 2 - ob.x;
          const overlapRight = ob.x + ob.w - (m.x - m.w / 2);
          if (overlapLeft < overlapRight) {
            m.x = ob.x - m.w / 2;
          } else {
            m.x = ob.x + ob.w + m.w / 2;
          }
          m.vx = 0;
        }
      }
    }

    // Update moving platforms (Level 3+)
    const platforms = state.def.platforms || MINE_PLATFORMS;
    for (const p of platforms) {
      if (p.moveX) {
        p.x = p.baseX + Math.sin(state.timeElapsed * (p.speed || 1.2)) * p.moveX;
      }
    }

    // Update falling crystals (Level 4)
    if (state.def.fallingCrystals) {
      state.shardTimer -= dt;
      if (state.shardTimer <= 0) {
        state.shardTimer = 1.9 + Math.random() * 1.1;
        state.fallingShards.push({
          x: 110 + Math.random() * (W - 220),
          y: 26,
          vy: 195 + Math.random() * 75,
          r: 10,
          color: Math.random() > 0.5 ? "#a855f7" : "#38bdf8"
        });
      }
      for (let i = state.fallingShards.length - 1; i >= 0; i--) {
        const s = state.fallingShards[i];
        s.y += s.vy * dt;
        const m = state.miner;
        if (m && m.invulnTimer <= 0 && Math.hypot(m.x - s.x, m.y - s.y) < s.r + 16) {
          m.hp = Math.max(0, m.hp - 1);
          m.invulnTimer = 1.2;
          m.damageFlash = 0.4;
          state.shakeMag = 6;
          playErrorTone();
          spawnParticles(s.x, s.y, s.color, 12, 160);
          state.fallingShards.splice(i, 1);
          if (m.hp <= 0) endGame(false, "Hit by falling crystal shards. Press Replay Level or R to retry!");
          continue;
        }
        if (s.y > H + 20) state.fallingShards.splice(i, 1);
      }
    }

    // Collect energy orbs
    if (state.miner && state.orbs.length) {
      for (const orb of state.orbs) {
        if (!orb.collected && Math.hypot(state.miner.x - orb.x, state.miner.y - orb.y) < 28) {
          orb.collected = true;
          state.orbsCollected++;
          playChuteTone(true);
          spawnParticles(orb.x, orb.y, "#e879f9", 16, 175);
          spawnRing(orb.x, orb.y, "#38bdf8", 72);
          state.popups.push({
            x: orb.x,
            y: orb.y - 20,
            text: `✦ ORB ${state.orbsCollected}/${state.orbs.length}`,
            color: "#e879f9",
            life: 1.1,
            maxLife: 1.1
          });
          tryUnlockBalanceGate();
        }
      }
    }

    // Update unstable platforms respawn
    if (state.def.platforms) {
      for (const p of state.def.platforms) {
        if (p.unstable && p.fallen) {
          p.respawn -= dt;
          if (p.respawn <= 0) {
            p.fallen = false;
            p.crumble = 0;
          }
        }
      }
    }

    // Platform collisions (landing smoothly on top surfaces)
    if (m.vy >= 0) {
      for (const p of platforms) {
        if (p.unstable && p.fallen) continue;
        const withinX = m.x + m.w * 0.44 > p.x && m.x - m.w * 0.44 < p.x + p.w;
        const bottom = m.y + m.h / 2;
        if (withinX && prevBottom <= p.y + 10 && bottom >= p.y) {
          m.y = p.y - m.h / 2;
          m.vy = 0;
          m.onGround = true;
          if (p.unstable) {
            p.crumble = (p.crumble || 0) + dt;
            if (p.crumble >= 0.9) {
              p.fallen = true;
              p.respawn = 2.6;
              spawnParticles(p.x + p.w / 2, p.y, "#a855f7", 14, 150);
            }
          }
          break;
        }
      }
    }

    // Activate core stabilizers (Level 5)
    if (state.miner && state.stabilizers) {
      for (const st of state.stabilizers) {
        if (!st.active && Math.hypot(state.miner.x - st.x, state.miner.y - st.y) < 38) {
          st.active = true;
          state.stabilizersActive++;
          playChuteTone(true);
          spawnParticles(st.x, st.y, "#3de0a0", 16, 170);
          spawnRing(st.x, st.y, "#4da6ff", 70);
          state.popups.push({
            x: st.x,
            y: st.y - 28,
            text: `STABILIZER ${state.stabilizersActive}/${state.stabilizers.length}`,
            color: "#3de0a0",
            life: 1.2,
            maxLife: 1.2
          });
          tryUnlockBalanceGate();
        }
      }
    }

    // Activate checkpoints when reached
    if (state.miner && state.checkpoints) {
      for (const cp of state.checkpoints) {
        if (!cp.active && Math.hypot(state.miner.x - cp.x, state.miner.y - cp.y) < 38) {
          cp.active = true;
          state.checkpoint = { x: cp.x, y: cp.y };
          playChuteTone(true);
          spawnRing(cp.x, cp.y, "#3de0a0", 60);
          state.popups.push({
            x: cp.x,
            y: cp.y - 28,
            text: "CHECKPOINT SAVED",
            color: "#3de0a0",
            life: 1.2,
            maxLife: 1.2
          });
        }
      }
    }

    // Floor safety respawn at last checkpoint if falling into pit
    if (m.y > H + 30) {
      m.x = state.checkpoint.x;
      m.y = state.checkpoint.y;
      m.vx = 0;
      m.vy = 0;
      spawnRing(m.x, m.y, "#8ad3ff", 65);
    }

    if (m.onGround && Math.abs(m.vx) > 20) {
      m.walkCycle += dt * Math.abs(m.vx) * 0.065;
    } else {
      m.walkCycle = 0;
    }

    // Invulnerability & damage flash decay
    if (m.invulnTimer > 0) m.invulnTimer = Math.max(0, m.invulnTimer - dt);
    if (m.damageFlash > 0) m.damageFlash = Math.max(0, m.damageFlash - dt);

    // Collision detection with active magnetic ore tremors (fair: avoidable by moving or jumping above!)
    if (state.def.mode !== "exit" && state.tremorState === "active" && m.invulnTimer <= 0) {
      for (const mag of state.def.magnets) {
        const dist = Math.hypot(m.x - mag.x, m.y - mag.y);
        if (dist < mag.radius * 0.36 && m.y > mag.y - 38) {
          m.hp = Math.max(0, m.hp - 1);
          m.invulnTimer = 1.2;
          m.damageFlash = 0.45;
          m.vy = -340;
          m.vx = m.x >= mag.x ? 220 : -220;
          m.onGround = false;
          state.shakeMag = 7;
          playErrorTone();
          spawnRing(m.x, m.y, "#ff5b6e", 90);
          spawnParticles(m.x, m.y, "#ff5b6e", 16, 190);
          state.popups.push({
            x: m.x,
            y: m.y - 32,
            text: "⚡ TREMOR HIT! -1 HP",
            color: "#ff5b6e",
            life: 1.2,
            maxLife: 1.2
          });
          if (m.hp <= 0) {
            endGame(false, "Overwhelmed by magnetic ore tremors. Press Replay Level or R to try again!");
          }
          break;
        }
      }
    }
  }

  function drawPlatforms() {
    const platforms = state.def.platforms || MINE_PLATFORMS;
    platforms.forEach((p) => {
      if (p.unstable && p.fallen) return;
      const shake = p.unstable && p.crumble > 0.1 ? (Math.random() - 0.5) * 4 : 0;
      ctx.save();
      ctx.translate(shake, 0);
      // Deck body
      ctx.fillStyle = p.unstable ? "#3b235a" : "#23334f";
      ctx.fillRect(p.x, p.y, p.w, p.h);

      // Top metallic trim
      ctx.fillStyle = p.unstable ? "#a855f7" : "#3e5885";
      ctx.fillRect(p.x, p.y, p.w, 4);

      // Brass border
      ctx.strokeStyle = p.unstable ? "rgba(232, 121, 249, 0.7)" : "rgba(224, 169, 82, 0.55)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(p.x, p.y, p.w, p.h);
      ctx.restore();
    });

    // Draw large glowing Cobalt Core (Level 5)
    if (state.def.hasCore) {
      const pulse = 0.9 + Math.sin(performance.now() * 0.004) * 0.1;
      const cx = W / 2;
      const cy = 225;
      ctx.save();
      const cg = ctx.createRadialGradient(cx, cy, 12, cx, cy, 115 * pulse);
      cg.addColorStop(0, "rgba(255, 255, 255, 0.9)");
      cg.addColorStop(0.28, "rgba(62, 166, 255, 0.7)");
      cg.addColorStop(0.65, "rgba(168, 85, 247, 0.25)");
      cg.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(cx, cy, 115 * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.translate(cx, cy);
      ctx.rotate(performance.now() * 0.0012);
      ctx.strokeStyle = "#8ad3ff";
      ctx.lineWidth = 3;
      ctx.strokeRect(-26, -26, 52, 52);
      ctx.rotate(Math.PI / 4);
      ctx.strokeStyle = "#e879f9";
      ctx.strokeRect(-22, -22, 44, 44);
      ctx.restore();

      // Guardian protective shield, weak points & 9-EP health bar
      if (state.guardian && state.guardian.hp > 0) {
        const g = state.guardian;
        if (g.hitFlash > 0) g.hitFlash = Math.max(0, g.hitFlash - 0.016);
        ctx.save();
        // Protective shield ring
        ctx.strokeStyle = g.shieldUp ? "rgba(62, 166, 255, 0.85)" : "rgba(255, 91, 110, 0.6)";
        ctx.lineWidth = g.shieldUp ? 5 : 2;
        ctx.setLineDash(g.shieldUp ? [] : [10, 8]);
        ctx.beginPath();
        ctx.arc(cx, cy, 56, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Glowing weak points when shield is weakened
        if (!g.shieldUp) {
          const t = performance.now() * 0.003;
          for (let i = 0; i < 3; i++) {
            const a = t + (i * Math.PI * 2) / 3;
            const wx = cx + Math.cos(a) * 46;
            const wy = cy + Math.sin(a) * 46;
            ctx.fillStyle = "#ff5b6e";
            ctx.shadowColor = "#ff5b6e";
            ctx.shadowBlur = 12;
            ctx.beginPath();
            ctx.arc(wx, wy, 7, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
          }
        }

        // Guardian 9-EP health bar
        const bw = 160;
        ctx.fillStyle = "rgba(8, 15, 30, 0.88)";
        ctx.fillRect(cx - bw / 2, cy - 82, bw, 12);
        ctx.fillStyle = g.hitFlash > 0 ? "#ffffff" : g.shieldUp ? "#3ea6ff" : "#ff5b6e";
        ctx.fillRect(cx - bw / 2 + 2, cy - 80, (bw - 4) * (g.hp / g.maxHp), 8);
        ctx.strokeStyle = "rgba(255,255,255,0.4)";
        ctx.strokeRect(cx - bw / 2, cy - 82, bw, 12);
        ctx.fillStyle = "#eaf6ff";
        ctx.font = "bold 10px Segoe UI, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(
          `GUARDIAN • STAGE ${g.stage}/3 (${g.hp}/${g.maxHp} EP)`,
          cx,
          cy - 90
        );
        ctx.restore();
      }
    }

    // Draw core stabilizers (Level 5)
    if (state.stabilizers) {
      state.stabilizers.forEach((st) => {
        ctx.save();
        ctx.fillStyle = st.active ? "#3de0a0" : "#1e3a5f";
        ctx.strokeStyle = st.active ? "#a7f3d0" : "#8ad3ff";
        ctx.lineWidth = 2;
        ctx.fillRect(st.x - 10, st.y - 16, 20, 32);
        ctx.strokeRect(st.x - 10, st.y - 16, 20, 32);
        if (st.active) {
          ctx.strokeStyle = "rgba(61, 224, 160, 0.45)";
          ctx.beginPath();
          ctx.moveTo(st.x, st.y - 16);
          ctx.lineTo(W / 2, 225);
          ctx.stroke();
        }
        ctx.restore();
      });
    }

    // Draw checkpoints (Level 4)
    if (state.checkpoints) {
      state.checkpoints.forEach((cp) => {
        ctx.save();
        ctx.strokeStyle = cp.active ? "#3de0a0" : "rgba(141, 162, 196, 0.55)";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(cp.x, cp.y + 30);
        ctx.lineTo(cp.x, cp.y - 10);
        ctx.stroke();
        ctx.fillStyle = cp.active ? "#3de0a0" : "#64748b";
        ctx.beginPath();
        ctx.arc(cp.x, cp.y - 10, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
    }

    // Draw collectible energy orbs
    if (state.orbs) {
      const t = performance.now() * 0.004;
      state.orbs.forEach((orb) => {
        if (orb.collected) return;
        const oy = orb.y + Math.sin(t + orb.x * 0.03) * 4;
        ctx.save();
        ctx.shadowColor = "#e879f9";
        ctx.shadowBlur = 14;
        ctx.fillStyle = "#e879f9";
        ctx.beginPath();
        ctx.arc(orb.x, oy, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(orb.x - 2, oy - 2, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
    }

    // Draw falling crystal shards
    if (state.fallingShards) {
      state.fallingShards.forEach((s) => {
        ctx.save();
        ctx.fillStyle = s.color;
        ctx.shadowColor = s.color;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y - 12);
        ctx.lineTo(s.x + 8, s.y);
        ctx.lineTo(s.x, s.y + 12);
        ctx.lineTo(s.x - 8, s.y);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      });
    }

    // Draw periodic energy beams
    if (state.def.beams) {
      state.def.beams.forEach((bm) => {
        const phase = (state.timeElapsed + bm.offset) % bm.period;
        const active = phase > bm.period - 1.4;
        const warn = !active && phase > bm.period - 2.6;
        if (!active && !warn) return;
        ctx.save();
        ctx.fillStyle = active ? "rgba(232, 121, 249, 0.55)" : "rgba(56, 189, 248, 0.25)";
        ctx.fillRect(bm.x, bm.y, bm.w, bm.h);
        if (active && state.miner && state.miner.invulnTimer <= 0) {
          const m = state.miner;
          if (m.x + m.w / 2 > bm.x && m.x - m.w / 2 < bm.x + bm.w && m.y + m.h / 2 > bm.y && m.y - m.h / 2 < bm.y + bm.h) {
            m.hp = Math.max(0, m.hp - 1);
            m.invulnTimer = 1.2;
            m.damageFlash = 0.4;
            playErrorTone();
            if (m.hp <= 0) endGame(false, "Struck by an energy beam. Press Replay Level or R to retry!");
          }
        }
        ctx.restore();
      });
    }
    // Draw vault pillar obstacles (Level 3)
    if (state.def.obstacles) {
      state.def.obstacles.forEach((ob) => {
        ctx.fillStyle = "#1f2a42";
        ctx.fillRect(ob.x, ob.y, ob.w, ob.h);
        ctx.strokeStyle = "rgba(224, 169, 82, 0.6)";
        ctx.lineWidth = 2;
        ctx.strokeRect(ob.x, ob.y, ob.w, ob.h);
        ctx.fillStyle = "rgba(62, 166, 255, 0.25)";
        ctx.fillRect(ob.x + 4, ob.y + 6, ob.w - 8, ob.h - 12);
      });
    }
  }

  function drawMiner() {
    const m = state.miner;
    if (!m) return;

    const bob = m.onGround ? Math.abs(Math.sin(m.walkCycle)) * 2.5 : 0;

    // Headlamp light cone
    ctx.save();
    ctx.translate(m.x + m.facing * 8, m.y - 10 - bob);
    const beamGrad = ctx.createRadialGradient(0, 0, 4, m.facing * 95, 0, 120);
    beamGrad.addColorStop(0, "rgba(255, 236, 175, 0.30)");
    beamGrad.addColorStop(1, "rgba(255, 236, 175, 0)");
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.lineTo(m.facing * 155, -52);
    ctx.lineTo(m.facing * 155, 52);
    ctx.lineTo(0, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(m.x, m.y - bob);

    // Cobalt backpack
    ctx.fillStyle = "#1d63b8";
    ctx.strokeStyle = "#8ad3ff";
    ctx.lineWidth = 1.5;
    ctx.fillRect(-m.facing * 12 - 4, -8, 8, 16);
    ctx.strokeRect(-m.facing * 12 - 4, -8, 8, 16);

    // Body / miner suit (flashes red on damage, blinks when invulnerable)
    if (m.invulnTimer > 0 && Math.floor(m.invulnTimer * 12) % 2 === 0) {
      ctx.globalAlpha = 0.55;
    }
    ctx.fillStyle = m.damageFlash > 0 ? "#ff5b6e" : "#2d3f5e";
    ctx.fillRect(-9, -6, 18, 20);
    ctx.fillStyle = "#e0a952";
    ctx.fillRect(-9, 1, 18, 4); // utility belt
    ctx.globalAlpha = 1;

    // Legs (animated)
    const swing = m.onGround ? Math.sin(m.walkCycle) * 4 : 3;
    ctx.fillStyle = "#1a2538";
    ctx.fillRect(-7 + swing * 0.4, 14, 6, 8);
    ctx.fillRect(1 - swing * 0.4, 14, 6, 8);

    // Head
    ctx.fillStyle = "#f2c6a0";
    ctx.beginPath();
    ctx.arc(0, -11, 8, 0, Math.PI * 2);
    ctx.fill();

    // Hardhat helmet
    ctx.fillStyle = "#e0a952";
    ctx.beginPath();
    ctx.arc(0, -13, 9.5, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(-11, -13, 22, 3);

    // Glowing headlamp bulb
    ctx.fillStyle = "#fff5cc";
    ctx.shadowColor = "#ffd966";
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(m.facing * 6, -16, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.restore();

    // [E] interact prompt near closest bell or hopper
    let promptTarget = null;
    for (const b of state.bells) {
      if (Math.hypot(m.x - b.x, m.y - b.y) < b.r + 58) {
        promptTarget = { x: b.x, y: b.y - b.r - 22, text: "[E] RING" };
        break;
      }
    }
    if (!promptTarget && Math.hypot(m.x - HOPPER.x, m.y - HOPPER.y) < 165 && state.oreLeft > 0) {
      promptTarget = { x: HOPPER.x, y: HOPPER.y + 42, text: "[E] DROP ORE" };
    }
    if (promptTarget) {
      ctx.fillStyle = "rgba(8, 16, 32, 0.88)";
      ctx.strokeStyle = "#8ad3ff";
      ctx.lineWidth = 1.2;
      ctx.fillRect(promptTarget.x - 42, promptTarget.y - 12, 84, 22);
      ctx.strokeRect(promptTarget.x - 42, promptTarget.y - 12, 84, 22);
      ctx.fillStyle = "#e8f6ff";
      ctx.font = "bold 11px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(promptTarget.text, promptTarget.x, promptTarget.y - 1);
    }
  }

  function drawMagnets() {
    state.def.magnets.forEach((m) => {
      const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.009);
      let color = "rgba(120, 100, 255, 0.16)";
      if (state.tremorState === "warning") color = `rgba(224, 169, 82, ${0.15 + pulse * 0.2})`;
      if (state.tremorState === "active") color = `rgba(255, 91, 110, ${0.22 + pulse * 0.28})`;

      const radGrad = ctx.createRadialGradient(m.x, m.y, 12, m.x, m.y, m.radius);
      radGrad.addColorStop(0, color);
      radGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = radGrad;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.radius, 0, Math.PI * 2);
      ctx.fill();

      // Core magnetic ore crystal
      ctx.save();
      ctx.translate(m.x, m.y);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle =
        state.tremorState === "active"
          ? "#ff5b6e"
          : state.tremorState === "warning"
          ? "#e0a952"
          : "#3b2f6b";
      ctx.strokeStyle = "rgba(255,255,255,0.35)";
      ctx.lineWidth = 2;
      ctx.fillRect(-10, -10, 20, 20);
      ctx.strokeRect(-10, -10, 20, 20);
      ctx.restore();

      if (state.tremorState === "active") {
        ctx.strokeStyle = `rgba(255, 91, 110, ${0.35 + pulse * 0.4})`;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 8]);
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.radius * (0.45 + pulse * 0.45), 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    });
  }

  function drawWallsAndGates() {
    // Mine deflector rails
    ctx.lineCap = "round";
    state.def.walls.forEach((w) => {
      ctx.strokeStyle = "#3a4b6b";
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(w.x1, w.y1);
      ctx.lineTo(w.x2, w.y2);
      ctx.stroke();

      ctx.strokeStyle = "#c89b4b";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(w.x1, w.y1);
      ctx.lineTo(w.x2, w.y2);
      ctx.stroke();
    });

    // Acoustic gates
    state.def.gates.forEach((g) => {
      if (state.gateAnim >= 1) return;
      ctx.save();
      ctx.globalAlpha = 1 - state.gateAnim * 0.85;
      ctx.fillStyle = "rgba(62, 166, 255, 0.35)";
      ctx.strokeStyle = "#8ad3ff";
      ctx.lineWidth = 2;
      if (g.vertical) {
        const lift = state.gateAnim * g.h;
        ctx.fillRect(g.x, g.y - lift, g.w, g.h);
        ctx.strokeRect(g.x, g.y - lift, g.w, g.h);
      } else {
        const slide = state.gateAnim * (g.w * 0.52);
        const halfW = g.w / 2 - slide;
        ctx.fillRect(g.x, g.y - g.h / 2, halfW, g.h);
        ctx.strokeRect(g.x, g.y - g.h / 2, halfW, g.h);
        ctx.fillRect(g.x + g.w - halfW, g.y - g.h / 2, halfW, g.h);
        ctx.strokeRect(g.x + g.w - halfW, g.y - g.h / 2, halfW, g.h);
      }
      ctx.restore();
    });
  }

  function drawChutesAndHazards() {
    // Exit portal for Level 1
    if (state.def.mode === "exit" && state.def.exit) {
      const ex = state.def.exit;
      const open = state.gateOpen;
      ctx.save();
      ctx.fillStyle = open ? "rgba(61, 224, 160, 0.25)" : "rgba(30, 45, 70, 0.6)";
      ctx.strokeStyle = open ? "#3de0a0" : "rgba(141, 162, 196, 0.5)";
      ctx.lineWidth = 3;
      ctx.fillRect(ex.x, ex.y, ex.w, ex.h);
      ctx.strokeRect(ex.x, ex.y, ex.w, ex.h);
      ctx.fillStyle = open ? "#3de0a0" : "#8da2c4";
      ctx.font = "bold 12px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(open ? "EXIT OPEN" : "EXIT", ex.x + ex.w / 2, ex.y - 10);
      ctx.restore();
      return;
    }
    // Output Chutes A & B
    const drawChute = (c, label, count) => {
      ctx.fillStyle = "rgba(18, 42, 66, 0.72)";
      ctx.fillRect(c.x, c.y, c.w, c.h);
      ctx.strokeStyle = count >= state.def.quota ? "#3de0a0" : "#e0a952";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(c.x, c.y - 12);
      ctx.lineTo(c.x, c.y + c.h);
      ctx.lineTo(c.x + c.w, c.y + c.h);
      ctx.lineTo(c.x + c.w, c.y - 12);
      ctx.stroke();

      ctx.fillStyle = count >= state.def.quota ? "#3de0a0" : "#e8f1ff";
      ctx.font = "bold 16px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`CHUTE ${label}  (${count}/${state.def.quota})`, c.x + c.w / 2, c.y + 42);
    };
    drawChute(state.def.chutes.A, "A", state.chuteA);
    drawChute(state.def.chutes.B, "B", state.chuteB);

    // Hazard fissures
    state.def.hazards.forEach((h) => {
      const grad = ctx.createLinearGradient(0, h.y, 0, h.y + h.h);
      grad.addColorStop(0, "rgba(255, 70, 90, 0.8)");
      grad.addColorStop(1, "rgba(90, 10, 20, 0.95)");
      ctx.fillStyle = grad;
      ctx.fillRect(h.x, h.y, h.w, h.h);

      ctx.fillStyle = "#ffd1d6";
      ctx.font = "bold 11px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("MAGNETIC FISSURE", h.x + h.w / 2, h.y + 27);
    });
  }

  function drawBells() {
    state.bells.forEach((b) => {
      const timerRatio =
        !state.gateOpen && b.note in state.noteTimers
          ? state.noteTimers[b.note] / state.def.chordDuration
          : state.gateOpen
          ? 1
          : 0;

      // Support chain
      ctx.strokeStyle = "rgba(224, 169, 82, 0.5)";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(b.x, 20);
      ctx.lineTo(b.x, b.y - b.r);
      ctx.stroke();

      // Resonance timer halo
      if (timerRatio > 0) {
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r + 10, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * timerRatio);
        ctx.stroke();
      }

      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.swayAngle * 0.24);

      // Glow when struck or resonating
      if (b.glow > 0.01 || timerRatio > 0) {
        ctx.shadowColor = b.color;
        ctx.shadowBlur = 22 * Math.max(b.glow, timerRatio > 0 ? 0.65 : 0);
      }

      // Cobalt-alloy bell silhouette (flared bell body)
      const g = ctx.createLinearGradient(-b.r, -b.r, b.r, b.r);
      g.addColorStop(0, "#ffffff");
      g.addColorStop(0.28, b.color);
      g.addColorStop(0.75, "#1d4e89");
      g.addColorStop(1, "#0d2240");
      ctx.fillStyle = g;

      ctx.beginPath();
      ctx.moveTo(-b.r * 0.38, -b.r * 0.92);
      ctx.quadraticCurveTo(0, -b.r * 1.12, b.r * 0.38, -b.r * 0.92);
      ctx.bezierCurveTo(b.r * 0.72, -b.r * 0.45, b.r * 0.78, b.r * 0.35, b.r * 1.04, b.r * 0.76);
      ctx.lineTo(-b.r * 1.04, b.r * 0.76);
      ctx.bezierCurveTo(-b.r * 0.78, b.r * 0.35, -b.r * 0.72, -b.r * 0.45, -b.r * 0.38, -b.r * 0.92);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.strokeStyle = "rgba(224, 169, 82, 0.85)";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Swinging clapper ball at bell rim
      const clapperOffset = Math.sin(b.swayAngle * 1.6) * 5;
      ctx.fillStyle = "#f6d38b";
      ctx.beginPath();
      ctx.arc(clapperOffset, b.r * 0.82, 5, 0, Math.PI * 2);
      ctx.fill();

      // Note letter inside bell
      ctx.fillStyle = "#08111f";
      ctx.font = "800 17px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(b.note, 0, 2);

      ctx.restore();

      // Display bell's name and note clearly underneath
      ctx.fillStyle = b.glow > 0.2 ? "#ffffff" : "rgba(224, 240, 255, 0.86)";
      ctx.font = "bold 10px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`${b.name} (${b.note})`, b.x, b.y + b.r + 22);
    });
  }

  function drawHopperAndAim() {
    // Overhead dispenser hopper
    ctx.fillStyle = "#263654";
    ctx.strokeStyle = "#e0a952";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(HOPPER.x - 38, 18);
    ctx.lineTo(HOPPER.x + 38, 18);
    ctx.lineTo(HOPPER.x + 18, HOPPER.y + 8);
    ctx.lineTo(HOPPER.x - 18, HOPPER.y + 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Aim trajectory preview
    if (isAiming && state.oreLeft > 0) {
      const { vx, vy } = getAimVelocity();
      ctx.fillStyle = "rgba(138, 211, 255, 0.85)";
      let px = HOPPER.x;
      let py = HOPPER.y + 18;
      let pvx = vx;
      let pvy = vy;
      const step = 0.045;
      for (let i = 0; i < 13; i++) {
        pvy += GRAVITY * step;
        px += pvx * step;
        py += pvy * step;
        ctx.globalAlpha = 1 - i / 14;
        ctx.beginPath();
        ctx.arc(px, py, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  function drawOresAndEffects() {
    // Shockwave rings
    state.rings.forEach((r) => {
      ctx.strokeStyle = r.color;
      ctx.globalAlpha = r.alpha;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
    });
    ctx.globalAlpha = 1;

    // Cobalt ore spheres
    state.ores.forEach((o) => {
      // Motion trail
      for (let i = 0; i < o.trail.length; i++) {
        const t = o.trail[i];
        ctx.fillStyle = `rgba(62, 166, 255, ${(i / o.trail.length) * 0.35})`;
        ctx.beginPath();
        ctx.arc(t.x, t.y, o.r * (0.4 + (i / o.trail.length) * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }

      const g = ctx.createRadialGradient(o.x - 4, o.y - 4, 2, o.x, o.y, o.r);
      g.addColorStop(0, "#d9f3ff");
      g.addColorStop(0.45, "#3ea6ff");
      g.addColorStop(1, "#0d3575");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.5)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    });

    // Particles
    state.particles.forEach((p) => {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;

    // Floating bell-strike visual feedback popups
    state.popups.forEach((p) => {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.font = "bold 13px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 8;
      ctx.fillText(p.text, p.x, p.y);
      ctx.shadowBlur = 0;
    });
    ctx.globalAlpha = 1;
  }

  function render() {
    ctx.save();
    if (state.shakeMag > 0.1) {
      const sx = (Math.random() - 0.5) * state.shakeMag * 2;
      const sy = (Math.random() - 0.5) * state.shakeMag * 2;
      ctx.translate(sx, sy);
    }

    drawBackground();
    drawMagnets();
    drawPlatforms();
    drawChutesAndHazards();
    drawWallsAndGates();
    drawBells();
    drawHopperAndAim();
    drawMiner();
    drawOresAndEffects();

    // Miner HP pips (Level 2+)
    if (state.def.mode !== "exit" && state.miner) {
      ctx.save();
      ctx.fillStyle = "rgba(8, 15, 30, 0.8)";
      ctx.strokeStyle = "rgba(62, 166, 255, 0.35)";
      ctx.lineWidth = 1.5;
      ctx.fillRect(36, 36, 108, 26);
      ctx.strokeRect(36, 36, 108, 26);
      ctx.fillStyle = "#8da2c4";
      ctx.font = "bold 10px Segoe UI, sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText("HP", 46, 49);
      for (let i = 0; i < state.miner.maxHp; i++) {
        ctx.fillStyle = i < state.miner.hp ? "#3de0a0" : "rgba(255,255,255,0.16)";
        ctx.beginPath();
        ctx.arc(76 + i * 22, 49, 6.5, 0, Math.PI * 2);
        ctx.fill();
      }
      // Energy orb progress badge (Level 4)
      if (state.orbs && state.orbs.length > 0) {
        const allOrbs = state.orbsCollected >= state.orbs.length;
        ctx.fillStyle = "rgba(8, 15, 30, 0.8)";
        ctx.strokeStyle = allOrbs ? "rgba(61, 224, 160, 0.7)" : "rgba(232, 121, 249, 0.6)";
        ctx.fillRect(154, 36, 114, 26);
        ctx.strokeRect(154, 36, 114, 26);
        ctx.fillStyle = allOrbs ? "#3de0a0" : "#e879f9";
        ctx.font = "bold 11px Segoe UI, sans-serif";
        ctx.fillText(`✦ ORBS: ${state.orbsCollected}/${state.orbs.length}`, 164, 49);
      }
      ctx.restore();
    }

    ctx.restore();
  }

  function loop(ts) {
    if (!lastTime) lastTime = ts;
    const dt = Math.min(0.033, (ts - lastTime) / 1000);
    lastTime = ts;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  loadLevel(0);
  requestAnimationFrame(loop);
})();
