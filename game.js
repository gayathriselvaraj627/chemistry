(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const elementCardsContainer = document.getElementById("elementCards");
  const propertyCardsContainer = document.getElementById("propertyCards");
  const matchHintEl = document.getElementById("matchHint");
  const resetCardsBtn = document.getElementById("resetCardsBtn");
  const restartLevelBtn = document.getElementById("restartLevelBtn");
  const practiceBadgeEl = document.querySelector(".practice-badge");

  const W = canvas.width;
  const H = canvas.height;

  // Game boundaries (the Reaction Chamber)
  const CHAMBER = {
    x: 36,
    y: 76,
    w: W - 72,
    h: H - 112,
    right: W - 36,
    bottom: H - 36,
    radius: 14
  };

  // Game states
  const STATE = {
    START: "start",
    PLAYING: "playing",
    GAMEOVER: "gameover",
    VICTORY: "victory"
  };
  const LEVEL2_TIME_LIMIT = 25;

  let gameState = STATE.START;
  let gameOverReason = null;
  let score = 0;
  let bestScore = 0;
  let completedMatches = 0;
  let level2Unlocked = false;
  let level2StartScore = 0;
  let level2TimeLeft = LEVEL2_TIME_LIMIT;
  let level2TimerActive = false;
  let lives = 3;
  let combo = 0;
  let level = 1;
  let lastTime = 0;
  let spawnTimer = 0;

  // Input state
  const keys = { left: false, right: false };
  let pointerX = null;

  // Start / Restart button bounds
  const startBtn = {
    x: W / 2 - 125,
    y: H / 2 + 95,
    w: 250,
    h: 52
  };

  // Player containment paddle
  const paddle = {
    w: 116,
    h: 18,
    x: W / 2 - 58,
    y: CHAMBER.bottom - 34,
    speed: 520
  };

  // Ambient background molecules & bubbles
  const bgBubbles = Array.from({ length: 24 }, () => ({
    x: Math.random() * W,
    y: Math.random() * H,
    r: 2 + Math.random() * 5,
    vy: 12 + Math.random() * 24,
    alpha: 0.08 + Math.random() * 0.16
  }));

  const bgHexagons = [
    { x: 140, y: 170, r: 46, rot: 0.2 },
    { x: 760, y: 195, r: 58, rot: -0.15 },
    { x: 200, y: 470, r: 52, rot: 0.4 },
    { x: 710, y: 460, r: 44, rot: -0.35 },
    { x: 450, y: 310, r: 80, rot: 0.1 }
  ];

  // Defined elements with names, symbols, atomic numbers, and basic properties
  const ELEMENTS = [
    {
      name: "Hydrogen",
      symbol: "H",
      atomicNumber: 1,
      atomicMass: 1.008,
      category: "Nonmetal",
      state: "Gas",
      description: "Lightest element; fuels stars and forms water.",
      color: "#38ef7d",
      points: 10,
      hazard: false
    },
    {
      name: "Oxygen",
      symbol: "O",
      atomicNumber: 8,
      atomicMass: 15.999,
      category: "Nonmetal",
      state: "Gas",
      description: "Essential gas for respiration and combustion.",
      color: "#00d2ff",
      points: 15,
      hazard: false
    },
    {
      name: "Carbon",
      symbol: "C",
      atomicNumber: 6,
      atomicMass: 12.011,
      category: "Nonmetal",
      state: "Solid",
      description: "Forms the backbone of all organic molecules.",
      color: "#f9d423",
      points: 20,
      hazard: false
    },
    {
      name: "Sodium",
      symbol: "Na",
      atomicNumber: 11,
      atomicMass: 22.99,
      category: "Alkali Metal",
      state: "Solid",
      description: "Soft, reactive alkali metal found in table salt.",
      color: "#ff9f43",
      points: 25,
      hazard: false
    },
    {
      name: "Toxic",
      symbol: "☣",
      atomicNumber: null,
      atomicMass: null,
      category: "Hazard",
      state: "Unstable",
      color: "#ff4b5c",
      points: 0,
      hazard: true
    }
  ];

  // Level 2: More challenging elements & property combinations
  const LEVEL2_ELEMENTS = [
    {
      name: "Iron",
      symbol: "Fe",
      atomicNumber: 26,
      atomicMass: 55.845,
      category: "Transition Metal",
      state: "Solid",
      description: "Magnetic transition metal used in steel and hemoglobin.",
      color: "#e17055",
      points: 30,
      hazard: false
    },
    {
      name: "Chlorine",
      symbol: "Cl",
      atomicNumber: 17,
      atomicMass: 35.45,
      category: "Halogen",
      state: "Gas",
      description: "Yellow-green halogen gas used to disinfect water.",
      color: "#00cec9",
      points: 30,
      hazard: false
    },
    {
      name: "Potassium",
      symbol: "K",
      atomicNumber: 19,
      atomicMass: 39.098,
      category: "Alkali Metal",
      state: "Solid",
      description: "Soft alkali-metal solid and a vital electrolyte.",
      color: "#fd79a8",
      points: 35,
      hazard: false
    },
    {
      name: "Magnesium",
      symbol: "Mg",
      atomicNumber: 12,
      atomicMass: 24.305,
      category: "Alkaline Earth",
      state: "Solid",
      description: "Light alkaline-earth metal that burns with a bright white flame.",
      color: "#74b9ff",
      points: 35,
      hazard: false
    }
  ];

  let particles = [];
  let floatingTexts = [];
  let fallingAtoms = [];

  function updateModeBadge() {
    if (!practiceBadgeEl) return;
    practiceBadgeEl.textContent = level2Unlocked
      ? `Level 2 — ${LEVEL2_TIME_LIMIT}s Timed Challenge`
      : "Level 1 — Practice Mode";
  }

  function resetBlockerPositions() {
    const blockers = document.querySelectorAll(".card-blocker");
    blockers.forEach((blocker) => {
      blocker.style.animation = "none";
      void blocker.offsetWidth;
      blocker.style.animation = "";
    });
  }

  function restartCurrentLevel() {
    selectedSymbol = null;
    completedMatches = 0;
    gameOverReason = null;
    lives = 3;
    combo = 0;
    spawnTimer = 0.4;
    fallingAtoms = [];
    particles = [];
    floatingTexts = [];
    paddle.x = W / 2 - paddle.w / 2;

    if (level2Unlocked) {
      score = level2StartScore;
      level = 2;
      level2TimeLeft = LEVEL2_TIME_LIMIT;
      level2TimerActive = true;
      if (matchHintEl) {
        matchHintEl.textContent = "Level 2 restarted! Match Fe, Cl, K, and Mg.";
      }
    } else {
      score = 0;
      level = 1;
      level2TimeLeft = LEVEL2_TIME_LIMIT;
      level2TimerActive = false;
      if (matchHintEl) {
        matchHintEl.textContent = "Level 1 restarted!";
      }
    }

    if (gameState !== STATE.START) {
      gameState = STATE.PLAYING;
    }

    resetBlockerPositions();
    updateModeBadge();
    renderElementCards();
    renderPropertyCards();
    render();
  }
  function resetGame() {
    score = 0;
    lives = 3;
    combo = 0;
    level = 1;
    spawnTimer = 0.4;
    gameOverReason = null;
    level2Unlocked = false;
    level2StartScore = 0;
    level2TimerActive = false;
    level2TimeLeft = LEVEL2_TIME_LIMIT;
    completedMatches = 0;
    selectedSymbol = null;
    fallingAtoms = [];
    particles = [];
    floatingTexts = [];
    paddle.x = W / 2 - paddle.w / 2;
    if (matchHintEl) matchHintEl.textContent = "";
    resetBlockerPositions();
    renderElementCards();
    renderPropertyCards();
  }

  function startGame() {
    resetGame();
    gameState = STATE.PLAYING;
  }

  function spawnAtom() {
    const hazardChance = Math.min(0.18 + level * 0.025, 0.36);
    const isHazard = Math.random() < hazardChance;
    const pool = ELEMENTS.filter((e) => e.hazard === isHazard);
    const template = pool[Math.floor(Math.random() * pool.length)];

    const r = 20;
    const x = CHAMBER.x + r + 10 + Math.random() * (CHAMBER.w - (r + 10) * 2);
    const speed = 175 + level * 26 + Math.random() * 75;

    fallingAtoms.push({
      x,
      y: CHAMBER.y - r,
      r,
      vy: speed,
      ...template
    });
  }

  function spawnBurst(x, y, color) {
    for (let i = 0; i < 12; i++) {
      const angle = (Math.PI * 2 * i) / 12 + Math.random() * 0.3;
      const speed = 60 + Math.random() * 140;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        r: 2 + Math.random() * 3,
        color,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7
      });
    }
  }

  function addFloatingText(x, y, text, color) {
    floatingTexts.push({
      x,
      y,
      text,
      color,
      life: 0.85,
      maxLife: 0.85
    });
  }

  function update(dt) {
    // Update ambient background bubbles in all states
    for (const b of bgBubbles) {
      b.y -= b.vy * dt;
      if (b.y < -10) {
        b.y = H + 10;
        b.x = Math.random() * W;
      }
    }

    if (level2TimerActive) {
      level2TimeLeft = Math.max(0, level2TimeLeft - dt);
      if (level2TimeLeft <= 0) {
        level2TimerActive = false;
        bestScore = Math.max(bestScore, score);
        gameOverReason = "timeout";
        gameState = STATE.GAMEOVER;
        if (matchHintEl) {
          matchHintEl.textContent = "Time's up! Click Reset Level or Run Again to retry.";
        }
      }
    }

    if (gameState !== STATE.PLAYING) return;

    // Paddle movement
    if (keys.left) paddle.x -= paddle.speed * dt;
    if (keys.right) paddle.x += paddle.speed * dt;
    if (pointerX !== null) {
      paddle.x += (pointerX - paddle.w / 2 - paddle.x) * Math.min(1, dt * 16);
    }

    // Clamp paddle inside chamber boundaries
    const minX = CHAMBER.x + 8;
    const maxX = CHAMBER.right - paddle.w - 8;
    paddle.x = Math.max(minX, Math.min(maxX, paddle.x));

    // Spawn falling atoms
    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnAtom();
      spawnTimer = Math.max(0.28, 0.92 - level * 0.08);
    }

    // Update falling atoms
    for (let i = fallingAtoms.length - 1; i >= 0; i--) {
      const atom = fallingAtoms[i];
      atom.y += atom.vy * dt;

      // Check paddle collision
      const hitX = atom.x + atom.r > paddle.x && atom.x - atom.r < paddle.x + paddle.w;
      const hitY = atom.y + atom.r >= paddle.y && atom.y - atom.r <= paddle.y + paddle.h;

      if (hitX && hitY) {
        if (atom.hazard) {
          lives -= 1;
          combo = 0;
          spawnBurst(atom.x, atom.y, "#ff4b5c");
          addFloatingText(atom.x, paddle.y - 12, "CONTAMINATION!", "#ff4b5c");
          if (lives <= 0) {
            bestScore = Math.max(bestScore, score);
            gameState = STATE.GAMEOVER;
          }
        } else {
          combo += 1;
          const gained = atom.points + Math.min(combo - 1, 10) * 5;
          score += gained;
          level = 1 + Math.floor(score / 180);
          spawnBurst(atom.x, atom.y, atom.color);
          addFloatingText(atom.x, paddle.y - 12, `+${gained} ${atom.symbol}`, atom.color);
        }
        fallingAtoms.splice(i, 1);
        continue;
      }

      // Check chamber floor boundary
      if (atom.y - atom.r > CHAMBER.bottom) {
        if (!atom.hazard) {
          combo = 0;
        }
        fallingAtoms.splice(i, 1);
      }
    }

    // Update particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    // Update floating texts
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.y -= 36 * dt;
      ft.life -= dt;
      if (ft.life <= 0) floatingTexts.splice(i, 1);
    }
  }

  function drawHexagon(x, y, r, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const angle = (Math.PI / 3) * i;
      const px = Math.cos(angle) * r;
      const py = Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();

    // Inner benzene ring circle
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function drawBackground() {
    // Deep lab gradient
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, "#081722");
    grad.addColorStop(1, "#040b11");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Subtle lab grid
    ctx.strokeStyle = "rgba(56, 239, 125, 0.045)";
    ctx.lineWidth = 1;
    const gridSize = 36;
    for (let x = 0; x <= W; x += gridSize) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 0; y <= H; y += gridSize) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    // Subtle benzene rings
    ctx.strokeStyle = "rgba(0, 210, 255, 0.07)";
    ctx.lineWidth = 1.5;
    for (const hex of bgHexagons) {
      drawHexagon(hex.x, hex.y, hex.r, hex.rot);
    }

    // Ambient rising bubbles
    for (const b of bgBubbles) {
      ctx.fillStyle = `rgba(56, 239, 125, ${b.alpha})`;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawChamberBoundaries() {
    ctx.save();

    // Chamber interior tint
    ctx.fillStyle = "rgba(7, 22, 33, 0.55)";
    ctx.beginPath();
    ctx.roundRect(CHAMBER.x, CHAMBER.y, CHAMBER.w, CHAMBER.h, CHAMBER.radius);
    ctx.fill();

    // Glowing chamber border
    ctx.strokeStyle = "rgba(0, 210, 255, 0.45)";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Corner lab brackets
    const bLen = 18;
    ctx.strokeStyle = "#38ef7d";
    ctx.lineWidth = 3;

    // Top-left
    ctx.beginPath();
    ctx.moveTo(CHAMBER.x, CHAMBER.y + bLen);
    ctx.lineTo(CHAMBER.x, CHAMBER.y);
    ctx.lineTo(CHAMBER.x + bLen, CHAMBER.y);
    ctx.stroke();

    // Top-right
    ctx.beginPath();
    ctx.moveTo(CHAMBER.right - bLen, CHAMBER.y);
    ctx.lineTo(CHAMBER.right, CHAMBER.y);
    ctx.lineTo(CHAMBER.right, CHAMBER.y + bLen);
    ctx.stroke();

    // Bottom-left
    ctx.beginPath();
    ctx.moveTo(CHAMBER.x, CHAMBER.bottom - bLen);
    ctx.lineTo(CHAMBER.x, CHAMBER.bottom);
    ctx.lineTo(CHAMBER.x + bLen, CHAMBER.bottom);
    ctx.stroke();

    // Bottom-right
    ctx.beginPath();
    ctx.moveTo(CHAMBER.right - bLen, CHAMBER.bottom);
    ctx.lineTo(CHAMBER.right, CHAMBER.bottom);
    ctx.lineTo(CHAMBER.right, CHAMBER.bottom - bLen);
    ctx.stroke();

    ctx.restore();
  }

  function drawHUD() {
    ctx.save();
    ctx.font = "600 16px 'Segoe UI', system-ui, sans-serif";
    ctx.textBaseline = "middle";

    // Title badge
    ctx.fillStyle = "#38ef7d";
    ctx.textAlign = "left";
    ctx.fillText("REACTION CHAMBER", CHAMBER.x, 40);

    // Score, Matches, Level, Combo
    ctx.fillStyle = "#e6f4f1";
    ctx.textAlign = "center";
    ctx.fillText(
      `SCORE: ${score}  |  MATCHES: ${completedMatches}  |  LVL: ${level}  |  COMBO: x${combo}`,
      W / 2 + 20,
      40
    );

    ctx.textAlign = "right";
    if (level2Unlocked) {
      const secs = Math.ceil(level2TimeLeft);
      const isLowTime = secs <= 10;
      ctx.fillStyle = isLowTime ? "#ff4b5c" : "#00d2ff";
      ctx.fillText(isLowTime ? `⚠ TIME: ${secs}s` : `TIME: ${secs}s`, CHAMBER.right, 40);
    } else {
      ctx.fillStyle = lives > 1 ? "#00d2ff" : "#ff4b5c";
      ctx.fillText(`STABILITY: ${"● ".repeat(lives).trim()}`, CHAMBER.right, 40);
    }
    ctx.restore();
  }

  function drawPaddle() {
    ctx.save();
    const grad = ctx.createLinearGradient(paddle.x, paddle.y, paddle.x + paddle.w, paddle.y);
    grad.addColorStop(0, "#11998e");
    grad.addColorStop(0.5, "#38ef7d");
    grad.addColorStop(1, "#11998e");

    ctx.fillStyle = grad;
    ctx.shadowColor = "rgba(56, 239, 125, 0.55)";
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.roundRect(paddle.x, paddle.y, paddle.w, paddle.h, 9);
    ctx.fill();
    ctx.restore();
  }

  function drawAtoms() {
    ctx.save();
    for (const atom of fallingAtoms) {
      // Outer glow
      ctx.shadowColor = atom.color;
      ctx.shadowBlur = 14;
      ctx.fillStyle = "rgba(8, 23, 34, 0.9)";
      ctx.beginPath();
      ctx.arc(atom.x, atom.y, atom.r, 0, Math.PI * 2);
      ctx.fill();

      // Ring
      ctx.strokeStyle = atom.color;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Symbol
      ctx.shadowBlur = 0;
      ctx.fillStyle = atom.color;
      ctx.font = "bold 17px 'Segoe UI', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(atom.symbol, atom.x, atom.y + 1);
    }
    ctx.restore();
  }

  function drawEffects() {
    ctx.save();
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const ft of floatingTexts) {
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.fillStyle = ft.color;
      ctx.font = "bold 14px 'Segoe UI', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.restore();
  }

  function drawOverlayCard(title, subtitle, buttonLabel) {
    ctx.save();

    // Dimmed backdrop inside chamber
    ctx.fillStyle = "rgba(4, 11, 17, 0.78)";
    ctx.beginPath();
    ctx.roundRect(CHAMBER.x, CHAMBER.y, CHAMBER.w, CHAMBER.h, CHAMBER.radius);
    ctx.fill();

    // Center card
    const cardW = 580;
    const cardH = 340;
    const cardX = W / 2 - cardW / 2;
    const cardY = H / 2 - cardH / 2 + 12;

    ctx.fillStyle = "rgba(10, 27, 40, 0.94)";
    ctx.strokeStyle = "rgba(56, 239, 125, 0.45)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(cardX, cardY, cardW, cardH, 16);
    ctx.fill();
    ctx.stroke();

    // Title
    ctx.fillStyle = "#38ef7d";
    ctx.font = "bold 34px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(title, W / 2, cardY + 64);

    // Subtitle / Instructions
    ctx.fillStyle = "#cfe7e5";
    ctx.font = "16px 'Segoe UI', system-ui, sans-serif";
    subtitle.forEach((line, idx) => {
      ctx.fillText(line, W / 2, cardY + 114 + idx * 26);
    });

    // Action button
    const btnGrad = ctx.createLinearGradient(startBtn.x, startBtn.y, startBtn.x + startBtn.w, startBtn.y);
    btnGrad.addColorStop(0, "#11998e");
    btnGrad.addColorStop(1, "#38ef7d");

    ctx.fillStyle = btnGrad;
    ctx.shadowColor = "rgba(56, 239, 125, 0.4)";
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.roundRect(startBtn.x, startBtn.y, startBtn.w, startBtn.h, 10);
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.fillStyle = "#041016";
    ctx.font = "bold 18px 'Segoe UI', system-ui, sans-serif";
    ctx.textBaseline = "middle";
    ctx.fillText(buttonLabel, W / 2, startBtn.y + startBtn.h / 2);

    ctx.restore();
  }

  function render() {
    drawBackground();
    drawChamberBoundaries();
    drawHUD();

    if (gameState === STATE.PLAYING) {
      // Clip gameplay entities to chamber boundaries
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(CHAMBER.x, CHAMBER.y, CHAMBER.w, CHAMBER.h, CHAMBER.radius);
      ctx.clip();

      drawAtoms();
      drawPaddle();
      drawEffects();
      ctx.restore();
    } else if (gameState === STATE.START) {
      drawOverlayCard(
        "REACTION CHAMBER — LEVEL 1",
        [
          "1. Catch stable elements (H, O, C, Na) & avoid hazards (☣).",
          "2. Match symbol cards below with their properties (+50 pts).",
          "Example Match:  H (Hydrogen)  ↔  Nonmetal • Gas • 1.008 u",
          "Example Match:  Na (Sodium)  ↔  Alkali Metal • Solid • 22.99 u",
          "Move with ← → / A D keys, mouse, or touch."
        ],
        "START LEVEL 1"
      );
    } else if (gameState === STATE.VICTORY) {
      drawOverlayCard(
        "VICTORY! CHAMBER STABILIZED",
        [
          "All Level 2 elements matched in time!",
          `Final Score: ${score}   |   Best Score: ${bestScore}`,
          `Time Remaining: ${Math.ceil(level2TimeLeft)}s`,
          "Press Space, Enter, or click below to play again."
        ],
        "PLAY AGAIN"
      );
    } else if (gameState === STATE.GAMEOVER) {
      const isTimeout = gameOverReason === "timeout";
      drawOverlayCard(
        isTimeout ? "TIME'S UP — YOU LOSE" : "CHAMBER UNSTABLE",
        [
          isTimeout
            ? "The Level 2 countdown reached zero before all matches were completed."
            : `Reached Level ${level}`,
          `Final Score: ${score}   |   Best Score: ${bestScore}`,
          "Press Space, Enter, or click below to retry."
        ],
        "RUN AGAIN"
      );
    }
  }

  function loop(timestamp) {
    const dt = Math.min((timestamp - lastTime) / 1000 || 0, 0.05);
    lastTime = timestamp;

    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  // Keyboard controls
  window.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") keys.left = true;
    if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") keys.right = true;

    if ((e.key === " " || e.key === "Enter") && gameState !== STATE.PLAYING) {
      e.preventDefault();
      startGame();
    }
  });

  window.addEventListener("keyup", (e) => {
    if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") keys.left = false;
    if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") keys.right = false;
  });

  // Mouse / pointer controls
  function getCanvasCoords(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * W,
      y: ((clientY - rect.top) / rect.height) * H
    };
  }

  canvas.addEventListener("mousemove", (e) => {
    const pos = getCanvasCoords(e.clientX, e.clientY);
    pointerX = pos.x;
  });

  canvas.addEventListener(
    "touchmove",
    (e) => {
      if (e.touches.length > 0) {
        const pos = getCanvasCoords(e.touches[0].clientX, e.touches[0].clientY);
        pointerX = pos.x;
      }
    },
    { passive: true }
  );

  canvas.addEventListener("mouseleave", () => {
    pointerX = null;
  });

  canvas.addEventListener("click", (e) => {
    if (gameState === STATE.PLAYING) return;
    const pos = getCanvasCoords(e.clientX, e.clientY);
    const inButton =
      pos.x >= startBtn.x &&
      pos.x <= startBtn.x + startBtn.w &&
      pos.y >= startBtn.y &&
      pos.y <= startBtn.y + startBtn.h;
    if (inButton) {
      startGame();
    }
  });

  let selectedSymbol = null;

  function shuffleArray(items) {
    const arr = [...items];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function isCardObstructed(card) {
    const cardRect = card.getBoundingClientRect();
    const blockers = document.querySelectorAll(".card-blocker");
    for (const blocker of blockers) {
      const bRect = blocker.getBoundingClientRect();
      const overlaps =
        cardRect.left < bRect.right &&
        cardRect.right > bRect.left &&
        cardRect.top < bRect.bottom &&
        cardRect.bottom > bRect.top;
      if (overlaps) return true;
    }
    return false;
  }

  function renderElementCards() {
    if (!elementCardsContainer) return;
    const playableElements = getActiveCardElements();
    elementCardsContainer.classList.toggle("is-level2", level2Unlocked);

    elementCardsContainer.innerHTML = "";
    playableElements.forEach((el) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "element-card";
      card.dataset.symbol = el.symbol;
      card.style.setProperty("--el-color", el.color);
      card.style.setProperty("--el-glow", `${el.color}55`);
      card.setAttribute("aria-pressed", "false");
      card.innerHTML = `
        <div class="element-card__top">
          <span class="element-card__symbol">${el.symbol}</span>
          <span class="element-card__number">#${el.atomicNumber}</span>
        </div>
        <div class="element-card__name">${el.name}</div>
      `;

      card.addEventListener("click", () => {
        if (gameState === STATE.GAMEOVER || gameState === STATE.VICTORY) return;
        if (card.classList.contains("is-matched")) return;
        if (isCardObstructed(card)) {
          card.classList.add("is-wrong");
          if (matchHintEl) {
            matchHintEl.textContent = "Blocked! Wait for the moving barrier to pass.";
          }
          setTimeout(() => card.classList.remove("is-wrong"), 400);
          return;
        }
        const wasSelected = card.classList.contains("is-selected");
        elementCardsContainer.querySelectorAll(".element-card").forEach((c) => {
          c.classList.remove("is-selected");
          c.setAttribute("aria-pressed", "false");
        });
        if (wasSelected) {
          selectedSymbol = null;
        } else {
          card.classList.add("is-selected");
          card.setAttribute("aria-pressed", "true");
          selectedSymbol = el.symbol;
        }
      });

      elementCardsContainer.appendChild(card);
    });
  }

  function getActiveCardElements() {
    return level2Unlocked
      ? LEVEL2_ELEMENTS
      : ELEMENTS.filter((el) => !el.hazard);
  }

  function validateElementMatch(selectedSym, targetSym) {
    const activeElements = getActiveCardElements();
    const selectedEl = activeElements.find((el) => el.symbol === selectedSym);
    const targetEl = activeElements.find((el) => el.symbol === targetSym);
    if (!selectedEl || !targetEl) return false;

    return (
      selectedEl.symbol === targetEl.symbol &&
      selectedEl.name === targetEl.name &&
      selectedEl.atomicNumber === targetEl.atomicNumber &&
      selectedEl.category === targetEl.category
    );
  }

  function renderPropertyCards() {
    if (!propertyCardsContainer) return;
    const shuffled = shuffleArray(getActiveCardElements());
    propertyCardsContainer.classList.toggle("is-level2", level2Unlocked);

    propertyCardsContainer.innerHTML = "";
    shuffled.forEach((el) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "property-card";
      card.dataset.symbol = el.symbol;
      card.innerHTML = `
        <div class="property-card__meta">${el.category} • ${el.state} • ${el.atomicMass} u</div>
        <div class="property-card__desc">${el.description}</div>
      `;

      card.addEventListener("click", () => {
        if (gameState === STATE.GAMEOVER || gameState === STATE.VICTORY) return;
        if (!selectedSymbol || card.classList.contains("is-matched")) return;
        if (isCardObstructed(card)) {
          card.classList.add("is-wrong");
          if (matchHintEl) {
            matchHintEl.textContent = "Blocked! Wait for the moving barrier to pass.";
          }
          setTimeout(() => card.classList.remove("is-wrong"), 400);
          return;
        }

        if (validateElementMatch(selectedSymbol, card.dataset.symbol)) {
          const symbolCard = elementCardsContainer.querySelector(
            `.element-card[data-symbol="${selectedSymbol}"]`
          );
          if (symbolCard) {
            symbolCard.classList.remove("is-selected");
            symbolCard.classList.add("is-matched");
            symbolCard.disabled = true;
          }
          card.classList.add("is-matched");
          card.disabled = true;
          selectedSymbol = null;

          score += 50;
          completedMatches += 1;
          bestScore = Math.max(bestScore, score);
          render();
          if (matchHintEl) matchHintEl.textContent = "";

          const totalPairs = getActiveCardElements().length;
          if (completedMatches >= totalPairs && !level2Unlocked) {
            level2Unlocked = true;
            level2StartScore = score;
            if (level < 2) level = 2;
            if (matchHintEl) {
              matchHintEl.textContent =
                "Level 1 Complete! Unlocking Level 2: Challenging Elements...";
            }
            render();
            setTimeout(() => {
              completedMatches = 0;
              level2TimeLeft = LEVEL2_TIME_LIMIT;
              level2TimerActive = true;
              updateModeBadge();
              renderElementCards();
              renderPropertyCards();
              if (matchHintEl) {
                matchHintEl.textContent =
                  "Level 2: Match Fe, Cl, K, and Mg with their properties!";
              }
              render();
            }, 900);
          } else if (completedMatches >= totalPairs && level2Unlocked) {
            level2TimerActive = false;
            bestScore = Math.max(bestScore, score);
            gameState = STATE.VICTORY;
            if (matchHintEl) {
              matchHintEl.textContent = "Victory! All Level 2 elements matched!";
            }
            render();
          }

          setTimeout(() => {
            if (symbolCard) symbolCard.remove();
            card.remove();
          }, 420);
        } else {
          const symbolCard = elementCardsContainer.querySelector(
            `.element-card[data-symbol="${selectedSymbol}"]`
          );
          const selectedEl = getActiveCardElements().find(
            (e) => e.symbol === selectedSymbol
          );

          if (symbolCard) {
            symbolCard.classList.remove("is-selected");
            symbolCard.classList.add("is-wrong");
          }
          card.classList.add("is-wrong");

          if (matchHintEl && selectedEl) {
            matchHintEl.textContent = `Try again! ${selectedEl.name} (${selectedEl.symbol}, #${selectedEl.atomicNumber}) is a ${selectedEl.category} (${selectedEl.state}).`;
          }

          selectedSymbol = null;
          setTimeout(() => {
            if (symbolCard) symbolCard.classList.remove("is-wrong");
            card.classList.remove("is-wrong");
          }, 500);
        }
      });

      propertyCardsContainer.appendChild(card);
    });
  }

  if (restartLevelBtn) {
    restartLevelBtn.addEventListener("click", restartCurrentLevel);
  }

  if (resetCardsBtn) {
    resetCardsBtn.addEventListener("click", () => {
      if (gameState === STATE.GAMEOVER || gameState === STATE.VICTORY) {
        restartCurrentLevel();
        return;
      }
      selectedSymbol = null;
      completedMatches = 0;
      if (level2Unlocked) {
        level2TimeLeft = LEVEL2_TIME_LIMIT;
        level2TimerActive = true;
      }
      if (matchHintEl) matchHintEl.textContent = "";
      renderElementCards();
      renderPropertyCards();
      render();
    });
  }

  renderElementCards();
  renderPropertyCards();
  requestAnimationFrame(loop);
})();
