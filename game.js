(async function () {
  "use strict";

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const overlayPanel = document.getElementById("overlayPanel");
  const overlayKicker = document.getElementById("overlayKicker");
  const overlayTitle = document.getElementById("overlayTitle");
  const overlayText = document.getElementById("overlayText");
  const overlayControls = document.getElementById("overlayControls");
  const overlayButton = document.getElementById("overlayButton");
  const overlayHint = document.getElementById("overlayHint");

  const TARGET_SCORE = 3000;
  const TILE = 24;
  const HUD_HEIGHT = 156;
  const MAZE_TOP = HUD_HEIGHT + 12;
  const PLAYER_SPEED = 122;
  const PICKUP_COLLISION_RADIUS = TILE * 0.42;
  const ALIGN_TOLERANCE = 2.6;
  const CENTER_SNAP_TOLERANCE = 0.9;
  const POWER_DURATION = 6.2;
  const GHOST_HOME_TIME = 2.6;
  const GHOST_WAKE_DELAY = 45;
  const READY_DURATION = 1.5;
  const CLEAR_DURATION = 3.3;
  const RESPAWN_DELAY = 1.25;
  const HIT_FREEZE = 0.26;
  const VICTORY_TEXT = 'Tillykke! Du har vundet! Koden til næste øvelse er "jklhftymhkhuihgy5424812"';

  const STATE = {
    START: "start",
    READY: "ready",
    PLAYING: "playing",
    ROUND_CLEAR: "roundClear",
    LIFE_LOST: "lifeLost",
    GAME_OVER: "gameOver",
    VICTORY: "victory"
  };

  const DIRS = {
    left: { x: -1, y: 0 },
    right: { x: 1, y: 0 },
    up: { x: 0, y: -1 },
    down: { x: 0, y: 1 }
  };

  const DIR_ORDER = ["left", "right", "up", "down"];
  const KEY_TO_DIR = {
    ArrowLeft: "left",
    ArrowRight: "right",
    ArrowUp: "up",
    ArrowDown: "down",
    a: "left",
    d: "right",
    w: "up",
    s: "down",
    A: "left",
    D: "right",
    W: "up",
    S: "down"
  };

  const GHOST_PERSONALITIES = [
    { name: "Rød", color: "#ff5b6b", personality: "hunter", speedBias: 1.08 },
    { name: "Blå", color: "#61d6ff", personality: "ambush", speedBias: 1.03 },
    { name: "Grøn", color: "#64ffb2", personality: "random", speedBias: 0.96 },
    { name: "Orange", color: "#ffae42", personality: "patrol", speedBias: 0.92 }
  ];

  const MAZE_LAYOUTS = [
    {
      name: "Bane Neon",
      grid: [
        "###################",
        "#........#........#",
        "#.###.##.#.##.###.#",
        "#o###.##.#.##.###o#",
        "#.................#",
        "#.###.#.#####.#.###",
        "#.....#...#...#...#",
        "#####.### # ###.###",
        "#####.#       #.###",
        "     .# ##-## #.   ",
        "#####.#       #.###",
        "#####.# ##### #.###",
        "#........#........#",
        "#.###.##.#.##.###.#",
        "#o..#....P....#..o#",
        "###.#.#.#####.#.###",
        "#.....#...#...#...#",
        "#.#######.#.#######",
        "#.................#",
        "###################"
      ],
      pickupSlots: [
        { x: 3, y: 1 }, { x: 8, y: 1 }, { x: 15, y: 1 },
        { x: 1, y: 4 }, { x: 9, y: 4 }, { x: 17, y: 4 },
        { x: 3, y: 12 }, { x: 15, y: 12 }, { x: 2, y: 18 }, { x: 16, y: 18 }
      ],
      playerSpawn: { x: 9, y: 14 },
      ghostHouse: [{ x: 8, y: 9 }, { x: 9, y: 9 }, { x: 10, y: 9 }, { x: 9, y: 8 }],
      scatterTargets: [
        { x: 17, y: 1 },
        { x: 1, y: 1 },
        { x: 17, y: 18 },
        { x: 1, y: 18 }
      ]
    },
    {
      name: "Bane Vector",
      grid: [
        "###################",
        "#o......#.#......o#",
        "#.####.#.#.#.####.#",
        "#......#...#......#",
        "###.##.#####.##.###",
        "#...##...#...##...#",
        "#.#####.#.#.#####.#",
        "#.......#.#.......#",
        "#.###.### ###.###.#",
        "  .#.#       #.#.  ",
        "##.#.# ##-## #.#.##",
        "#....#   G   #....#",
        "#.##.###.#.###.##.#",
        "#o##.....P.....##o#",
        "#.##.#.#####.#.##.#",
        "#....#...#...#....#",
        "#.######.#.######.#",
        "#.................#",
        "#.###.#########.###",
        "#.....#.......#...#",
        "###################"
      ],
      pickupSlots: [
        { x: 2, y: 1 }, { x: 8, y: 3 }, { x: 15, y: 3 },
        { x: 3, y: 7 }, { x: 15, y: 7 }, { x: 2, y: 13 },
        { x: 9, y: 15 }, { x: 16, y: 17 }, { x: 4, y: 19 }, { x: 14, y: 19 }
      ],
      playerSpawn: { x: 9, y: 13 },
      ghostHouse: [{ x: 8, y: 11 }, { x: 9, y: 11 }, { x: 10, y: 11 }, { x: 9, y: 10 }],
      scatterTargets: [
        { x: 17, y: 1 },
        { x: 1, y: 1 },
        { x: 17, y: 19 },
        { x: 1, y: 19 }
      ]
    }
  ];

  const audio = createAudioSystem();
  const questions = await loadQuestions();

  const state = {
    screen: STATE.START,
    timer: 0,
    flashTimer: 0,
    shake: 0,
    freezeTimer: 0,
    score: 0,
    lives: 3,
    round: 0,
    questionIndex: 0,
    questionOrder: shuffle(questions.map((_, index) => index)),
    currentQuestion: null,
    mazeIndex: 0,
    maze: null,
    mazeMeta: null,
    player: null,
    ghosts: [],
    pickups: [],
    pellets: [],
    particles: [],
    explanation: "",
    message: "",
    subMessage: "",
    ghostWakeTimer: 0,
    pulse: 0,
    lastTimestamp: 0
  };

  function createAudioSystem() {
    let audioContext = null;

    function ensure() {
      if (!audioContext) {
        const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextCtor) {
          return null;
        }
        audioContext = new AudioContextCtor();
      }
      if (audioContext.state === "suspended") {
        audioContext.resume().catch(() => {});
      }
      return audioContext;
    }

    function beep(type) {
      const audioContextRef = ensure();
      if (!audioContextRef) {
        return;
      }
      const now = audioContextRef.currentTime;
      const osc = audioContextRef.createOscillator();
      const gain = audioContextRef.createGain();
      const config = {
        pickup: { start: 560, end: 780, dur: 0.09, wave: "square", vol: 0.02 },
        pellet: { start: 260, end: 420, dur: 0.16, wave: "triangle", vol: 0.024 },
        danger: { start: 220, end: 120, dur: 0.25, wave: "sawtooth", vol: 0.018 },
        clear: { start: 480, end: 780, dur: 0.22, wave: "square", vol: 0.024 },
        ghost: { start: 300, end: 620, dur: 0.18, wave: "triangle", vol: 0.022 },
        start: { start: 280, end: 520, dur: 0.24, wave: "square", vol: 0.018 }
      }[type];

      if (!config) {
        return;
      }

      osc.type = config.wave;
      osc.frequency.setValueAtTime(config.start, now);
      osc.frequency.exponentialRampToValueAtTime(config.end, now + config.dur);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(config.vol, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + config.dur);
      osc.connect(gain);
      gain.connect(audioContextRef.destination);
      osc.start(now);
      osc.stop(now + config.dur + 0.02);
    }

    return { beep };
  }

  function parseSeedQuestions() {
    const seedNode = document.getElementById("questions-seed");
    if (!seedNode) {
      return [];
    }
    try {
      return JSON.parse(seedNode.textContent.trim());
    } catch (error) {
      console.error("Kunne ikke læse indlejret spørgsmålsdata.", error);
      return [];
    }
  }

  async function loadQuestions() {
    const fallback = parseSeedQuestions();
    try {
      const response = await fetch("data/questions.json");
      if (!response.ok) {
        throw new Error("Kunne ikke hente questions.json");
      }
      const data = await response.json();
      return Array.isArray(data) && data.length ? data : fallback;
    } catch (error) {
      console.warn("Bruger indlejret spørgsmålsdata som fallback.", error);
      return fallback;
    }
  }

  function shuffle(list) {
    const copy = list.slice();
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function cloneLayout(layout) {
    return layout.grid.map((row) => row.split(""));
  }

  function getMazeWidth() {
    return state.maze ? state.maze[0].length : MAZE_LAYOUTS[0].grid[0].length;
  }

  function getMazeHeight() {
    return state.maze ? state.maze.length : MAZE_LAYOUTS[0].grid.length;
  }

  function getMazeLeft() {
    return Math.round((canvas.width - getMazeWidth() * TILE) / 2);
  }

  function tileToPixel(tileX, tileY) {
    return {
      x: getMazeLeft() + tileX * TILE + TILE / 2,
      y: MAZE_TOP + tileY * TILE + TILE / 2
    };
  }

  function pixelToTile(x, y) {
    return {
      x: Math.round((x - getMazeLeft() - TILE / 2) / TILE),
      y: Math.round((y - MAZE_TOP - TILE / 2) / TILE)
    };
  }

  function wrapTileX(tileX) {
    const width = getMazeWidth();
    if (tileX < 0) {
      return width - 1;
    }
    if (tileX >= width) {
      return 0;
    }
    return tileX;
  }

  function isWalkable(tileX, tileY, allowDoor) {
    if (!state.maze || tileY < 0 || tileY >= state.maze.length) {
      return false;
    }
    const cell = state.maze[tileY][wrapTileX(tileX)];
    if (cell === "#") {
      return false;
    }
    if (cell === "-" && !allowDoor) {
      return false;
    }
    return true;
  }

  function canMoveFrom(tileX, tileY, dirName, allowDoor) {
    if (!dirName) {
      return false;
    }
    const dir = DIRS[dirName];
    return isWalkable(tileX + dir.x, tileY + dir.y, allowDoor);
  }

  function getCenterData(x, y) {
    const tileX = Math.round((x - getMazeLeft() - TILE / 2) / TILE);
    const tileY = Math.round((y - MAZE_TOP - TILE / 2) / TILE);
    return {
      tileX,
      tileY,
      centerX: getMazeLeft() + tileX * TILE + TILE / 2,
      centerY: MAZE_TOP + tileY * TILE + TILE / 2
    };
  }

  function isPickupSlotSafe(tileX, tileY) {
    if (!state.maze || tileY < 0 || tileY >= state.maze.length) {
      return false;
    }
    const cell = state.maze[tileY][tileX];
    if (!cell || cell === "#" || cell === "-" || cell === " ") {
      return false;
    }
    return DIR_ORDER.filter((dirName) => canMoveFrom(tileX, tileY, dirName, false)).length >= 2;
  }

  function getPickupSlots(requiredCount) {
    const reachable = getReachableTiles(state.mazeMeta.playerSpawn.x, state.mazeMeta.playerSpawn.y);
    const preferred = shuffle(state.mazeMeta.pickupSlots).filter((slot) => {
      return isPickupSlotSafe(slot.x, slot.y) && reachable.has(`${slot.x},${slot.y}`);
    });
    const preferredSelection = selectSpacedPickupSlots(preferred, requiredCount, 3);
    if (preferredSelection.length >= requiredCount) {
      return preferredSelection;
    }

    const used = new Set(preferred.map((slot) => `${slot.x},${slot.y}`));
    const fallback = [];
    state.maze.forEach((row, y) => {
      row.forEach((cell, x) => {
        if (!isPickupSlotSafe(x, y)) {
          return;
        }
        if (!reachable.has(`${x},${y}`)) {
          return;
        }
        if (used.has(`${x},${y}`)) {
          return;
        }
        if (Math.abs(x - state.mazeMeta.playerSpawn.x) <= 1 && Math.abs(y - state.mazeMeta.playerSpawn.y) <= 1) {
          return;
        }
        if (state.mazeMeta.ghostHouse.some((home) => Math.abs(x - home.x) <= 1 && Math.abs(y - home.y) <= 1)) {
          return;
        }
        fallback.push({ x, y });
      });
    });
    const allCandidates = preferred.concat(shuffle(fallback));
    const wideSelection = selectSpacedPickupSlots(allCandidates, requiredCount, 3);
    if (wideSelection.length >= requiredCount) {
      return wideSelection;
    }
    const mediumSelection = selectSpacedPickupSlots(allCandidates, requiredCount, 2);
    if (mediumSelection.length >= requiredCount) {
      return mediumSelection;
    }
    return allCandidates.slice(0, requiredCount);
  }

  function selectSpacedPickupSlots(candidates, requiredCount, minTileDistance) {
    const chosen = [];
    candidates.forEach((candidate) => {
      if (chosen.length >= requiredCount) {
        return;
      }
      const tooClose = chosen.some((slot) => {
        return Math.abs(slot.x - candidate.x) + Math.abs(slot.y - candidate.y) < minTileDistance;
      });
      if (!tooClose) {
        chosen.push(candidate);
      }
    });
    return chosen;
  }

  function getReachableTiles(startX, startY) {
    const visited = new Set();
    const queue = [{ x: startX, y: startY }];
    visited.add(`${startX},${startY}`);

    while (queue.length) {
      const current = queue.shift();
      DIR_ORDER.forEach((dirName) => {
        const dir = DIRS[dirName];
        const nextX = wrapTileX(current.x + dir.x);
        const nextY = current.y + dir.y;
        const key = `${nextX},${nextY}`;
        if (visited.has(key) || !isWalkable(nextX, nextY, false)) {
          return;
        }
        visited.add(key);
        queue.push({ x: nextX, y: nextY });
      });
    }

    return visited;
  }

  function isOpenCellInGrid(grid, tileX, tileY) {
    if (tileY < 0 || tileY >= grid.length) {
      return false;
    }
    const width = grid[0].length;
    const wrappedX = tileX < 0 ? width - 1 : tileX >= width ? 0 : tileX;
    const cell = grid[tileY][wrappedX];
    return cell !== "#" && cell !== "-" && cell !== " ";
  }

  function isProtectedMazeCell(tileX, tileY) {
    if (tileY <= 1 || tileY >= state.maze.length - 2) {
      return true;
    }
    if (tileX <= 1 || tileX >= state.maze[0].length - 2) {
      return true;
    }
    if (Math.abs(tileX - state.mazeMeta.playerSpawn.x) <= 1 && Math.abs(tileY - state.mazeMeta.playerSpawn.y) <= 1) {
      return true;
    }
    return state.mazeMeta.ghostHouse.some((home) => {
      return Math.abs(tileX - home.x) <= 2 && Math.abs(tileY - home.y) <= 2;
    });
  }

  function shouldKeepNarrowPassage(tileX, tileY) {
    return ((tileX * 17) + (tileY * 31) + (state.mazeIndex * 11)) % 4 === 0;
  }

  function canCarveMazeCell(grid, tileX, tileY) {
    if (tileY < 0 || tileY >= grid.length || tileX < 0 || tileX >= grid[0].length) {
      return false;
    }
    if (isProtectedMazeCell(tileX, tileY)) {
      return false;
    }
    const cell = grid[tileY][tileX];
    return cell === "#";
  }

  function applyCorridorSpacingProfile() {
    const base = state.maze.map((row) => row.slice());
    for (let y = 1; y < base.length - 1; y += 1) {
      for (let x = 1; x < base[0].length - 1; x += 1) {
        if (!isOpenCellInGrid(base, x, y) || isProtectedMazeCell(x, y) || shouldKeepNarrowPassage(x, y)) {
          continue;
        }

        const left = isOpenCellInGrid(base, x - 1, y);
        const right = isOpenCellInGrid(base, x + 1, y);
        const up = isOpenCellInGrid(base, x, y - 1);
        const down = isOpenCellInGrid(base, x, y + 1);

        if (left && right) {
          const preferredOffset = y % 2 === 0 ? -1 : 1;
          const firstY = y + preferredOffset;
          const secondY = y - preferredOffset;
          if (canCarveMazeCell(base, x, firstY)) {
            state.maze[firstY][x] = ".";
          } else if (canCarveMazeCell(base, x, secondY)) {
            state.maze[secondY][x] = ".";
          }
          continue;
        }

        if (up && down) {
          const preferredOffset = x % 2 === 0 ? -1 : 1;
          const firstX = x + preferredOffset;
          const secondX = x - preferredOffset;
          if (canCarveMazeCell(base, firstX, y)) {
            state.maze[y][firstX] = ".";
          } else if (canCarveMazeCell(base, secondX, y)) {
            state.maze[y][secondX] = ".";
          }
        }
      }
    }
  }

  function showOverlay(options) {
    overlayKicker.textContent = options.kicker;
    overlayTitle.textContent = options.title;
    overlayText.textContent = options.text;
    overlayButton.textContent = options.buttonText;
    overlayHint.textContent = options.hint;
    overlayControls.style.display = options.showControls ? "grid" : "none";
    overlayPanel.classList.remove("hidden");
  }

  function startGame() {
    audio.beep("start");
    state.score = 0;
    state.lives = 3;
    state.round = 0;
    state.questionIndex = 0;
    state.questionOrder = shuffle(questions.map((_, index) => index));
    buildRound();
    state.screen = STATE.READY;
    state.timer = READY_DURATION;
    overlayPanel.classList.add("hidden");
  }

  function buildRound() {
    const questionIndex = state.questionOrder[state.questionIndex % state.questionOrder.length];
    const question = questions[questionIndex];
    state.currentQuestion = question;
    state.mazeIndex = state.round % MAZE_LAYOUTS.length;
    state.mazeMeta = MAZE_LAYOUTS[state.mazeIndex];
    state.maze = cloneLayout(state.mazeMeta);
    applyCorridorSpacingProfile();
    state.pickups = [];
    state.pellets = [];
    state.particles = [];
    state.flashTimer = 0;
    state.shake = 0;
    state.freezeTimer = 0;
    state.ghostWakeTimer = GHOST_WAKE_DELAY;

    const answers = shuffle(
      question.distractors.map((label) => ({ label, correct: false })).concat([{ label: question.correctAnswer, correct: true }])
    );
    const slots = getPickupSlots(answers.length);

    answers.forEach((answer, index) => {
      const slot = slots[index];
      const point = tileToPixel(slot.x, slot.y);
      state.pickups.push({
        id: `${question.id}-${index}`,
        order: index + 1,
        label: answer.label,
        correct: answer.correct,
        collected: false,
        tileX: slot.x,
        tileY: slot.y,
        x: point.x,
        y: point.y,
        seed: Math.random() * Math.PI * 2
      });
    });

    state.maze.forEach((row, y) => {
      row.forEach((cell, x) => {
        if (cell === "o") {
          const point = tileToPixel(x, y);
          state.pellets.push({
            x: point.x,
            y: point.y,
            tileX: x,
            tileY: y,
            active: true,
            seed: Math.random() * Math.PI * 2
          });
        }
      });
    });

    spawnPlayer();
    spawnGhosts();
  }

  function spawnPlayer() {
    const point = tileToPixel(state.mazeMeta.playerSpawn.x, state.mazeMeta.playerSpawn.y);
    state.player = {
      x: point.x,
      y: point.y,
      dir: "left",
      desiredDir: "left",
      speed: PLAYER_SPEED,
      radius: TILE * 0.36,
      mouth: 0,
      powerTimer: 0,
      invulnerable: 0
    };
  }

  function spawnGhosts() {
    const ghostsToUse = 1;
    const difficultyBoost = 1 + state.round * 0.03;
    state.ghosts = GHOST_PERSONALITIES.slice(0, ghostsToUse).map((ghostData, index) => {
      const house = state.mazeMeta.ghostHouse[index % state.mazeMeta.ghostHouse.length];
      const point = tileToPixel(house.x, house.y);
      return {
        name: ghostData.name,
        color: ghostData.color,
        personality: ghostData.personality,
        x: point.x,
        y: point.y,
        dir: index % 2 === 0 ? "left" : "right",
        speed: 86 * ghostData.speedBias * difficultyBoost,
        frightened: false,
        frightenedTimer: 0,
        eatenTimer: 0,
        scatterTarget: state.mazeMeta.scatterTargets[index % state.mazeMeta.scatterTargets.length]
      };
    });
  }

  function beginNextRound() {
    if (state.score >= TARGET_SCORE) {
      triggerVictory();
      return;
    }
    state.round += 1;
    state.questionIndex += 1;
    buildRound();
    state.screen = STATE.READY;
    state.timer = READY_DURATION;
  }

  function restartCurrentRound() {
    buildRound();
    state.screen = STATE.READY;
    state.timer = READY_DURATION;
  }

  function triggerVictory() {
    state.screen = STATE.VICTORY;
    showOverlay({
      kicker: `Score ${state.score}`,
      title: "Sejr!",
      text: VICTORY_TEXT,
      buttonText: "Spil igen",
      hint: "Tryk Enter eller klik for at spille igen",
      showControls: false
    });
  }

  function triggerGameOver() {
    state.screen = STATE.GAME_OVER;
    showOverlay({
      kicker: `Slutscore ${state.score}`,
      title: "Game Over",
      text: "Spøgelserne vandt denne omgang. Start igen og jagt målscoren på ny.",
      buttonText: "Prøv igen",
      hint: "Tryk Enter eller klik for at starte forfra",
      showControls: false
    });
  }

  function handleActionButton() {
    if (state.screen === STATE.START || state.screen === STATE.GAME_OVER || state.screen === STATE.VICTORY) {
      startGame();
    }
  }

  function awardScore(points) {
    state.score = Math.max(0, state.score + points);
    if (state.score >= TARGET_SCORE && state.screen !== STATE.VICTORY) {
      triggerVictory();
      return true;
    }
    return false;
  }

  function spawnParticles(x, y, color, amount, speedScale) {
    for (let i = 0; i < amount; i += 1) {
      const angle = (Math.PI * 2 * i) / amount + Math.random() * 0.35;
      const speed = (26 + Math.random() * 52) * speedScale;
      state.particles.push({
        x,
        y,
        dx: Math.cos(angle) * speed,
        dy: Math.sin(angle) * speed,
        life: 0.42 + Math.random() * 0.3,
        maxLife: 0.42 + Math.random() * 0.3,
        color
      });
    }
  }

  function frightenGhosts() {
    state.ghosts.forEach((ghost) => {
      if (ghost.eatenTimer > 0) {
        return;
      }
      ghost.frightened = true;
      ghost.frightenedTimer = POWER_DURATION;
    });
  }

  function collectPickup(pickup) {
    if (pickup.collected || state.screen !== STATE.PLAYING) {
      return;
    }
    pickup.collected = true;
    if (pickup.correct) {
      awardScore(-300);
      hitPlayer("danger", "Forkert!", "Det korrekte begreb blev ramt. Banen nulstilles.");
      return;
    }

    audio.beep("pickup");
    spawnParticles(pickup.x, pickup.y, "#ffdb4d", 10, 1.15);
    if (awardScore(100)) {
      return;
    }

    const distractorsLeft = state.pickups.some((item) => !item.collected && !item.correct);
    if (!distractorsLeft) {
      audio.beep("clear");
      spawnParticles(pickup.x, pickup.y, "#62ffbe", 18, 1.8);
      if (awardScore(250)) {
        return;
      }
      state.explanation = state.currentQuestion.explanation;
      state.screen = STATE.ROUND_CLEAR;
      state.timer = CLEAR_DURATION;
    }
  }

  function collectPellet(pellet) {
    if (!pellet.active || state.screen !== STATE.PLAYING) {
      return;
    }
    pellet.active = false;
    state.player.powerTimer = POWER_DURATION;
    frightenGhosts();
    audio.beep("pellet");
    spawnParticles(pellet.x, pellet.y, "#62ffbe", 14, 1.45);
    awardScore(50);
  }

  function hitPlayer(sound, headline, detail) {
    if (!state.player || state.player.invulnerable > 0 || state.screen !== STATE.PLAYING) {
      return;
    }
    state.lives -= 1;
    state.flashTimer = 0.55;
    state.shake = 12;
    state.freezeTimer = HIT_FREEZE;
    state.message = headline;
    state.subMessage = detail;
    state.screen = STATE.LIFE_LOST;
    state.timer = RESPAWN_DELAY;
    state.player.invulnerable = 0.7;
    audio.beep(sound);
    spawnParticles(state.player.x, state.player.y, sound === "danger" ? "#ff5f85" : "#61d6ff", 20, 1.95);
  }

  function updateParticles(delta) {
    state.particles = state.particles.filter((particle) => {
      particle.life -= delta;
      if (particle.life <= 0) {
        return false;
      }
      particle.x += particle.dx * delta;
      particle.y += particle.dy * delta;
      particle.dx *= 0.96;
      particle.dy *= 0.96;
      return true;
    });
  }

  function wrapEntity(entity) {
    const left = getMazeLeft() - TILE / 2;
    const right = getMazeLeft() + getMazeWidth() * TILE - TILE / 2;
    if (entity.x < left) {
      entity.x = right;
    } else if (entity.x > right) {
      entity.x = left;
    }
  }

  function getOppositeDir(dir) {
    return {
      left: "right",
      right: "left",
      up: "down",
      down: "up"
    }[dir] || null;
  }

  function updatePlayer(delta) {
    const player = state.player;
    player.mouth += delta * 13;
    if (player.powerTimer > 0) {
      player.powerTimer = Math.max(0, player.powerTimer - delta);
    }
    if (player.invulnerable > 0) {
      player.invulnerable = Math.max(0, player.invulnerable - delta);
    }

    const center = getCenterData(player.x, player.y);
    const deltaX = player.x - center.centerX;
    const deltaY = player.y - center.centerY;
    const closeX = Math.abs(deltaX) < ALIGN_TOLERANCE;
    const closeY = Math.abs(deltaY) < ALIGN_TOLERANCE;
    const snappedX = Math.abs(deltaX) < CENTER_SNAP_TOLERANCE;
    const snappedY = Math.abs(deltaY) < CENTER_SNAP_TOLERANCE;
    const movingHorizontally = player.dir === "left" || player.dir === "right";
    const movingVertically = player.dir === "up" || player.dir === "down";

    if ((movingHorizontally || !player.dir) && closeY) {
      player.y = center.centerY;
    }
    if ((movingVertically || !player.dir) && closeX) {
      player.x = center.centerX;
    }

    if (snappedX && snappedY) {
      player.x = center.centerX;
      player.y = center.centerY;
      const wantsTurn = player.desiredDir && player.desiredDir !== player.dir;
      if (wantsTurn && canMoveFrom(center.tileX, center.tileY, player.desiredDir, false)) {
        player.dir = player.desiredDir;
      } else if (player.dir && !canMoveFrom(center.tileX, center.tileY, player.dir, false)) {
        player.dir = null;
      }
    }

    if (player.dir) {
      const dir = DIRS[player.dir];
      player.x += dir.x * player.speed * delta;
      player.y += dir.y * player.speed * delta;
      wrapEntity(player);
    }

    let nearestPickup = null;
    let nearestDistance = Infinity;
    state.pickups.forEach((pickup) => {
      if (pickup.collected) {
        return;
      }
      const distance = Math.hypot(player.x - pickup.x, player.y - pickup.y);
      if (distance < PICKUP_COLLISION_RADIUS && distance < nearestDistance) {
        nearestPickup = pickup;
        nearestDistance = distance;
      }
    });
    if (nearestPickup) {
      collectPickup(nearestPickup);
    }

    state.pellets.forEach((pellet) => {
      if (pellet.active && Math.hypot(player.x - pellet.x, player.y - pellet.y) < TILE * 0.48) {
        collectPellet(pellet);
      }
    });
  }

  function getGhostTarget(ghost) {
    const playerTile = pixelToTile(state.player.x, state.player.y);
    if (ghost.personality === "hunter") {
      return playerTile;
    }
    if (ghost.personality === "ambush") {
      const dir = state.player.dir ? DIRS[state.player.dir] : { x: 0, y: 0 };
      return { x: playerTile.x + dir.x * 3, y: playerTile.y + dir.y * 3 };
    }
    if (ghost.personality === "patrol") {
      const distractor = state.pickups.find((pickup) => !pickup.collected && !pickup.correct);
      if (distractor) {
        return { x: distractor.tileX, y: distractor.tileY };
      }
    }
    if (ghost.personality === "random" && Math.random() < 0.28) {
      return ghost.scatterTarget;
    }
    return Math.random() < 0.18 ? ghost.scatterTarget : playerTile;
  }

  function chooseGhostDirection(ghost, tileX, tileY) {
    const opposite = getOppositeDir(ghost.dir);
    const options = DIR_ORDER.filter((dirName) => canMoveFrom(tileX, tileY, dirName, true));
    const legal = options.length > 1 ? options.filter((dirName) => dirName !== opposite) : options;
    if (!legal.length) {
      return opposite;
    }
    if (ghost.frightened) {
      return legal[Math.floor(Math.random() * legal.length)];
    }

    const target = getGhostTarget(ghost);
    let bestDir = legal[0];
    let bestScore = Infinity;
    legal.forEach((dirName) => {
      const dir = DIRS[dirName];
      const distance = Math.hypot(target.x - (tileX + dir.x), target.y - (tileY + dir.y));
      const randomBias = ghost.personality === "random" ? Math.random() * 4.5 : 0;
      if (distance + randomBias < bestScore) {
        bestScore = distance + randomBias;
        bestDir = dirName;
      }
    });
    return bestDir;
  }

  function moveGhost(ghost, delta) {
    const center = getCenterData(ghost.x, ghost.y);
    const deltaX = ghost.x - center.centerX;
    const deltaY = ghost.y - center.centerY;
    const closeX = Math.abs(deltaX) < ALIGN_TOLERANCE;
    const closeY = Math.abs(deltaY) < ALIGN_TOLERANCE;
    const snappedX = Math.abs(deltaX) < CENTER_SNAP_TOLERANCE;
    const snappedY = Math.abs(deltaY) < CENTER_SNAP_TOLERANCE;
    const movingHorizontally = ghost.dir === "left" || ghost.dir === "right";
    const movingVertically = ghost.dir === "up" || ghost.dir === "down";

    if ((movingHorizontally || !ghost.dir) && closeY) {
      ghost.y = center.centerY;
    }
    if ((movingVertically || !ghost.dir) && closeX) {
      ghost.x = center.centerX;
    }

    if (snappedX && snappedY) {
      ghost.x = center.centerX;
      ghost.y = center.centerY;
      ghost.dir = chooseGhostDirection(ghost, center.tileX, center.tileY);
    }

    if (!ghost.dir) {
      return;
    }

    const dir = DIRS[ghost.dir];
    const speed = ghost.speed * (ghost.frightened ? 0.62 : 1);
    ghost.x += dir.x * speed * delta;
    ghost.y += dir.y * speed * delta;
    wrapEntity(ghost);
  }

  function updateGhosts(delta) {
    if (state.ghostWakeTimer > 0) {
      state.ghosts.forEach((ghost) => {
        if (ghost.frightenedTimer > 0) {
          ghost.frightenedTimer = Math.max(0, ghost.frightenedTimer - delta);
          ghost.frightened = ghost.frightenedTimer > 0;
        } else {
          ghost.frightened = false;
        }
      });
      return;
    }

    state.ghosts.forEach((ghost) => {
      if (ghost.eatenTimer > 0) {
        ghost.eatenTimer = Math.max(0, ghost.eatenTimer - delta);
        if (ghost.eatenTimer === 0) {
          const home = state.mazeMeta.ghostHouse[1];
          const point = tileToPixel(home.x, home.y);
          ghost.x = point.x;
          ghost.y = point.y;
          ghost.dir = "left";
        }
        return;
      }

      if (ghost.frightenedTimer > 0) {
        ghost.frightenedTimer = Math.max(0, ghost.frightenedTimer - delta);
        ghost.frightened = ghost.frightenedTimer > 0;
      } else {
        ghost.frightened = false;
      }

      moveGhost(ghost, delta);
      if (state.screen !== STATE.PLAYING) {
        return;
      }
      const collisionDistance = Math.hypot(state.player.x - ghost.x, state.player.y - ghost.y);
      if (collisionDistance < TILE * 0.55) {
        if (ghost.frightened && state.player.powerTimer > 0) {
          ghost.eatenTimer = GHOST_HOME_TIME;
          ghost.frightened = false;
          ghost.frightenedTimer = 0;
          audio.beep("ghost");
          spawnParticles(ghost.x, ghost.y, "#ffffff", 16, 1.6);
          state.shake = Math.max(state.shake, 5);
          awardScore(150);
        } else {
          hitPlayer("danger", "Ramt!", "Et spøgelse fangede dig. Banen nulstilles.");
        }
      }
    });
  }

  function updateDangerFeedback() {
    if (state.screen !== STATE.PLAYING || state.player.powerTimer > 0 || state.ghostWakeTimer > 0) {
      return;
    }
    const nearest = state.ghosts.reduce((best, ghost) => {
      if (ghost.eatenTimer > 0) {
        return best;
      }
      return Math.min(best, Math.hypot(state.player.x - ghost.x, state.player.y - ghost.y));
    }, Infinity);
    if (nearest < TILE * 2.3) {
      state.flashTimer = Math.max(state.flashTimer, 0.12);
    }
  }

  function update(delta) {
    state.pulse += delta * 3.2;
    if (state.flashTimer > 0) {
      state.flashTimer = Math.max(0, state.flashTimer - delta);
    }
    if (state.shake > 0) {
      state.shake = Math.max(0, state.shake - delta * 22);
    }
    updateParticles(delta);

    if (state.freezeTimer > 0) {
      state.freezeTimer = Math.max(0, state.freezeTimer - delta);
      return;
    }

    if (state.screen === STATE.READY) {
      if (state.ghostWakeTimer > 0) {
        state.ghostWakeTimer = Math.max(0, state.ghostWakeTimer - delta);
      }
      state.timer -= delta;
      if (state.timer <= 0) {
        state.screen = STATE.PLAYING;
      }
      return;
    }

    if (state.screen === STATE.ROUND_CLEAR) {
      state.timer -= delta;
      if (state.timer <= 0) {
        beginNextRound();
      }
      return;
    }

    if (state.screen === STATE.LIFE_LOST) {
      state.timer -= delta;
      if (state.timer <= 0) {
        if (state.lives <= 0) {
          triggerGameOver();
        } else {
          restartCurrentRound();
        }
      }
      return;
    }

    if (state.screen !== STATE.PLAYING) {
      return;
    }

    if (state.ghostWakeTimer > 0) {
      state.ghostWakeTimer = Math.max(0, state.ghostWakeTimer - delta);
    }

    updatePlayer(delta);
    if (state.screen !== STATE.PLAYING) {
      return;
    }
    updateGhosts(delta);
    updateDangerFeedback();
  }

  function drawRoundedRect(x, y, width, height, radius, fill, stroke) {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + width - radius, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
    ctx.lineTo(x + width, y + height - radius);
    ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    ctx.lineTo(x + radius, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  }

  function wrapLabel(text, maxWidth, font, maxLines) {
    ctx.save();
    ctx.font = font;
    const words = text.split(" ");
    const lines = [];
    let current = "";
    words.forEach((word) => {
      const next = current ? `${current} ${word}` : word;
      if (!current || ctx.measureText(next).width <= maxWidth) {
        current = next;
      } else {
        lines.push(current);
        current = word;
      }
    });
    if (current) {
      lines.push(current);
    }
    ctx.restore();
    return lines.slice(0, maxLines || 3);
  }

  function hexToRgba(hex, alpha) {
    const normalized = hex.replace("#", "");
    const value = normalized.length === 3
      ? normalized.split("").map((char) => char + char).join("")
      : normalized;
    const int = Number.parseInt(value, 16);
    return `rgba(${(int >> 16) & 255}, ${(int >> 8) & 255}, ${int & 255}, ${alpha})`;
  }

  function drawBackground() {
    const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
    gradient.addColorStop(0, "#0a1531");
    gradient.addColorStop(0.42, "#07101f");
    gradient.addColorStop(1, "#02040a");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    for (let i = 0; i < 18; i += 1) {
      const x = ((i * 91) + state.pulse * 16) % (canvas.width + 120) - 60;
      const y = 68 + (i % 6) * 106;
      ctx.fillStyle = `rgba(34, 210, 255, ${0.02 + (i % 3) * 0.012})`;
      ctx.fillRect(x, y, 40, 2);
    }
  }

  function drawStat(label, value, x, y) {
    ctx.fillStyle = "rgba(231, 246, 255, 0.66)";
    ctx.fillText(`${label}:`, x, y);
    ctx.fillStyle = "#ffffff";
    ctx.fillText(String(value), x, y + 17);
  }

  function drawHud() {
    drawRoundedRect(18, 18, canvas.width - 36, HUD_HEIGHT - 24, 20, "rgba(4, 9, 21, 0.78)", "rgba(34, 210, 255, 0.24)");
    ctx.fillStyle = "#62ffbe";
    ctx.font = '14px "Lucida Console", "Courier New", monospace';
    ctx.fillText("Saml de forkerte svar - men undgå det korrekte begreb!", 38, 42);

    ctx.font = '12px "Lucida Console", "Courier New", monospace';
    drawStat("Score", state.score, 38, 74);
    drawStat("Liv", state.lives, 182, 74);
    drawStat("Runde", state.round + 1, 294, 74);
    drawStat("Målscore", TARGET_SCORE, 424, 74);
    drawStat("Bane", state.mazeMeta ? state.mazeMeta.name : "-", 610, 74);
    drawStat("Spøgelse", state.ghostWakeTimer > 0 ? `${Math.ceil(state.ghostWakeTimer)} sek` : "aktiv", 760, 74);

    ctx.fillStyle = "#ffdb4d";
    ctx.font = 'bold 15px "Lucida Console", "Courier New", monospace';
    const question = state.currentQuestion
      ? state.currentQuestion.prompt
      : "Tryk start for at hente første finansspørgsmål.";
    const questionLines = wrapLabel(question, canvas.width - 100, 'bold 15px "Lucida Console", "Courier New", monospace', 3);
    const questionOffset = Math.sin(state.pulse * 0.85) * 12;
    questionLines.forEach((line, index) => {
      ctx.fillText(line, 38 + questionOffset, 105 + index * 18);
    });
  }

  function drawHudEnhanced() {
    drawRoundedRect(18, 18, canvas.width - 36, HUD_HEIGHT - 24, 20, "rgba(4, 9, 21, 0.78)", "rgba(34, 210, 255, 0.24)");
    ctx.fillStyle = "#62ffbe";
    ctx.font = '12px "Lucida Console", "Courier New", monospace';
    ctx.fillText("Læs spørgsmålet øverst. Find det rigtige svar i sidekortene.", 38, 38);
    ctx.fillText("Det nummer må du ikke ramme i mazen. Saml alle de andre numre.", 38, 56);

    ctx.font = '12px "Lucida Console", "Courier New", monospace';
    drawStat("Score", state.score, 38, 78);
    drawStat("Liv", state.lives, 182, 78);
    drawStat("Runde", state.round + 1, 294, 78);
    drawStat("Målscore", TARGET_SCORE, 424, 78);
    drawStat("Bane", state.mazeMeta ? state.mazeMeta.name : "-", 610, 78);
    drawStat("Karens", state.ghostWakeTimer > 0 ? `${Math.ceil(state.ghostWakeTimer)} sek` : "slut", 760, 78);

    ctx.fillStyle = "#ffdb4d";
    ctx.font = 'bold 15px "Lucida Console", "Courier New", monospace';
    const question = state.currentQuestion
      ? state.currentQuestion.prompt
      : "Tryk start for at hente første finansspørgsmål.";
    const questionLines = wrapLabel(question, canvas.width - 100, 'bold 15px "Lucida Console", "Courier New", monospace', 3);
    questionLines.forEach((line, index) => {
      ctx.fillText(line, 38, 109 + index * 18);
    });
  }

  function drawReadingCountdownNotice() {
    if ((state.screen !== STATE.READY && state.screen !== STATE.PLAYING) || state.ghostWakeTimer <= 0) {
      return;
    }

    const width = 560;
    const height = 98;
    const x = (canvas.width - width) / 2;
    const y = canvas.height - 132;
    drawRoundedRect(x, y, width, height, 18, "rgba(4, 9, 21, 0.9)", "rgba(255, 219, 77, 0.55)");

    ctx.textAlign = "center";
    ctx.fillStyle = "#ffdb4d";
    ctx.font = 'bold 28px "Lucida Console", "Courier New", monospace';
    ctx.fillText(`LÆSETID ${Math.ceil(state.ghostWakeTimer)} SEK`, canvas.width / 2, y + 32);

    ctx.fillStyle = "#e7f6ff";
    ctx.font = '13px "Lucida Console", "Courier New", monospace';
    ctx.fillText("Læs spørgsmålet, find det rigtige svar i sidekortene,", canvas.width / 2, y + 58);
    ctx.fillText("og beslut hvilket nummer du ikke må ramme i mazen.", canvas.width / 2, y + 76);
    ctx.textAlign = "left";
  }

  function drawMaze() {
    if (!state.maze) {
      return;
    }
    const left = getMazeLeft();
    const width = getMazeWidth() * TILE;
    const height = getMazeHeight() * TILE;
    drawRoundedRect(left - 12, MAZE_TOP - 8, width + 24, height + 16, 24, "rgba(2, 5, 12, 0.95)", "rgba(98, 255, 190, 0.16)");

    state.maze.forEach((row, y) => {
      row.forEach((cell, x) => {
        const px = left + x * TILE;
        const py = MAZE_TOP + y * TILE;
        if (cell === "#") {
          const glow = 0.16 + 0.03 * Math.sin(state.pulse + x * 0.8 + y * 0.3);
          ctx.fillStyle = `rgba(34, 210, 255, ${glow})`;
          ctx.fillRect(px, py, TILE, TILE);
          ctx.strokeStyle = "rgba(98, 255, 190, 0.26)";
          ctx.strokeRect(px + 2.5, py + 2.5, TILE - 5, TILE - 5);
        } else if (cell === "-") {
          ctx.fillStyle = "rgba(255, 95, 133, 0.16)";
          ctx.fillRect(px + 3, py + 10, TILE - 6, 8);
        } else if (cell !== " ") {
          ctx.fillStyle = "rgba(12, 28, 56, 0.62)";
          ctx.fillRect(px + 11, py + 11, 6, 6);
        }
      });
    });
  }

  function drawPickups() {
    state.pickups.forEach((pickup) => {
      if (pickup.collected) {
        return;
      }
      const pulse = 1 + Math.sin(state.pulse * 2 + pickup.seed) * 0.08;
      const radius = 8;

      ctx.save();
      ctx.translate(pickup.x, pickup.y);
      ctx.scale(pulse, pulse);
      ctx.beginPath();
      ctx.fillStyle = "rgba(10, 23, 55, 0.96)";
      ctx.strokeStyle = "rgba(255, 219, 77, 0.82)";
      ctx.lineWidth = 2;
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#fff3bc";
      ctx.font = 'bold 10px "Lucida Console", "Courier New", monospace';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(pickup.order), 0, 0.5);
      ctx.restore();
    });
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
  }

  function drawPickupLegend() {
    const cardWidth = 200;
    const cardHeight = 60;
    const top = MAZE_TOP + 18;
    const gap = 12;
    const leftColumnX = 28;
    const rightColumnX = canvas.width - cardWidth - 28;

    state.pickups.forEach((pickup, index) => {
      const column = index < 3 ? 0 : 1;
      const row = column === 0 ? index : index - 3;
      const x = column === 0 ? leftColumnX : rightColumnX;
      const y = top + row * (cardHeight + gap);
      const alpha = pickup.collected ? 0.26 : 1;
      const border = pickup.collected ? "rgba(98, 255, 190, 0.22)" : "rgba(255, 219, 77, 0.75)";
      const fill = pickup.collected ? "rgba(8, 16, 34, 0.62)" : "rgba(10, 23, 55, 0.92)";
      const lines = wrapLabel(pickup.label, cardWidth - 56, '11px "Lucida Console", "Courier New", monospace', 3);

      ctx.save();
      ctx.globalAlpha = alpha;
      drawRoundedRect(x, y, cardWidth, cardHeight, 12, fill, border);
      ctx.beginPath();
      ctx.fillStyle = pickup.collected ? "rgba(98, 255, 190, 0.3)" : "#ffdb4d";
      ctx.arc(x + 20, y + cardHeight / 2, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#081229";
      ctx.font = 'bold 12px "Lucida Console", "Courier New", monospace';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(pickup.order), x + 20, y + cardHeight / 2 + 1);

      ctx.fillStyle = pickup.collected ? "rgba(231, 246, 255, 0.54)" : "#fff3bc";
      ctx.font = '11px "Lucida Console", "Courier New", monospace';
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      lines.forEach((line, lineIndex) => {
        ctx.fillText(line, x + 42, y + 22 + lineIndex * 13);
      });
      ctx.restore();
    });
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
  }

  function drawPellets() {
    state.pellets.forEach((pellet) => {
      if (!pellet.active) {
        return;
      }
      const pulse = 1 + Math.sin(state.pulse * 2.4 + pellet.seed) * 0.2;
      ctx.beginPath();
      ctx.fillStyle = `rgba(98, 255, 190, ${0.55 + Math.sin(state.pulse * 2.4 + pellet.seed) * 0.1})`;
      ctx.arc(pellet.x, pellet.y, 5.8 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.fillStyle = "#d6fff0";
      ctx.arc(pellet.x, pellet.y, 2.8 * pulse, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function drawGhosts() {
    state.ghosts.forEach((ghost) => {
      if (ghost.eatenTimer > 0) {
        return;
      }
      const frightened = ghost.frightened && state.player && state.player.powerTimer > 0;
      const bodyColor = frightened ? "#88a6ff" : ghost.color;
      const asleep = state.ghostWakeTimer > 0;
      ctx.save();
      ctx.translate(ghost.x, ghost.y);
      ctx.beginPath();
      ctx.moveTo(-10, 10);
      ctx.lineTo(-10, -2);
      ctx.quadraticCurveTo(-10, -16, 0, -16);
      ctx.quadraticCurveTo(10, -16, 10, -2);
      ctx.lineTo(10, 10);
      ctx.lineTo(6, 6);
      ctx.lineTo(2, 10);
      ctx.lineTo(-2, 6);
      ctx.lineTo(-6, 10);
      ctx.closePath();
      ctx.fillStyle = bodyColor;
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.24)";
      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.ellipse(-4, -4, 3.8, 4.6, 0, 0, Math.PI * 2);
      ctx.ellipse(4, -4, 3.8, 4.6, 0, 0, Math.PI * 2);
      ctx.fill();

      if (asleep) {
        ctx.strokeStyle = "#0a1531";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-7, -4);
        ctx.lineTo(-1, -4);
        ctx.moveTo(1, -4);
        ctx.lineTo(7, -4);
        ctx.stroke();
      } else {
        const eyeX = ghost.dir === "left" ? -1.3 : ghost.dir === "right" ? 1.3 : 0;
        const eyeY = ghost.dir === "up" ? -1.1 : ghost.dir === "down" ? 1.1 : 0;
        ctx.fillStyle = frightened ? "#0b1030" : "#0a1531";
        ctx.beginPath();
        ctx.arc(-4 + eyeX, -4 + eyeY, 1.7, 0, Math.PI * 2);
        ctx.arc(4 + eyeX, -4 + eyeY, 1.7, 0, Math.PI * 2);
        ctx.fill();
      }

      if (asleep) {
        ctx.fillStyle = "rgba(231, 246, 255, 0.85)";
        ctx.font = 'bold 10px "Lucida Console", "Courier New", monospace';
        ctx.textAlign = "center";
        ctx.fillText("ZZZ", 0, -24);
      } else if (frightened && ghost.frightenedTimer < 1.8 && Math.floor(state.pulse * 5) % 2 === 0) {
        ctx.strokeStyle = "#ffffff";
        ctx.beginPath();
        ctx.moveTo(-6, 4);
        ctx.lineTo(-2, 6);
        ctx.lineTo(2, 4);
        ctx.lineTo(6, 6);
        ctx.stroke();
      }
      ctx.restore();
    });
    ctx.textAlign = "left";
  }

  function drawPlayer() {
    if (!state.player) {
      return;
    }
    const player = state.player;
    const mouth = 0.18 + Math.abs(Math.sin(player.mouth)) * 0.32;
    let angle = 0;
    if (player.dir === "left") {
      angle = Math.PI;
    } else if (player.dir === "up") {
      angle = -Math.PI / 2;
    } else if (player.dir === "down") {
      angle = Math.PI / 2;
    }

    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, player.radius, mouth, Math.PI * 2 - mouth);
    ctx.closePath();
    ctx.fillStyle = player.powerTimer > 0 ? "#ffe98c" : "#ffdb4d";
    ctx.fill();
    ctx.restore();
  }

  function drawParticles() {
    state.particles.forEach((particle) => {
      const alpha = Math.max(0, particle.life / particle.maxLife);
      ctx.fillStyle = hexToRgba(particle.color, alpha);
      ctx.fillRect(particle.x - 2, particle.y - 2, 4, 4);
    });
  }

  function drawCenterBanner(title, subtitle) {
    const width = canvas.width - 180;
    const height = 122;
    drawRoundedRect((canvas.width - width) / 2, canvas.height / 2 - 82, width, height, 18, "rgba(4, 9, 21, 0.88)", "rgba(255, 219, 77, 0.45)");
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffdb4d";
    ctx.font = 'bold 28px "Lucida Console", "Courier New", monospace';
    ctx.fillText(title, canvas.width / 2, canvas.height / 2 - 26);

    const lines = wrapLabel(subtitle, width - 64, '13px "Lucida Console", "Courier New", monospace', 3);
    ctx.fillStyle = "#e7f6ff";
    ctx.font = '13px "Lucida Console", "Courier New", monospace';
    lines.forEach((line, index) => {
      ctx.fillText(line, canvas.width / 2, canvas.height / 2 + 10 + index * 16);
    });
    ctx.textAlign = "left";
  }

  function drawStateMessages() {
    if (state.screen === STATE.READY) {
      drawCenterBanner("Klar!", `Runde ${state.round + 1} begynder nu. Spøgelset sover i 20 sekunder.`);
    } else if (state.screen === STATE.ROUND_CLEAR) {
      drawCenterBanner("Korrekt! Næste bane...", state.explanation);
    } else if (state.screen === STATE.LIFE_LOST) {
      drawCenterBanner(state.message, state.subMessage);
    }
  }

  function drawStateMessagesEnhanced() {
    if (state.screen === STATE.READY) {
      drawCenterBanner("Klar!", `Læs spørgsmålet først. Vælg hvilket nummer du ikke må ramme. Spøgelset vågner om ${Math.ceil(state.ghostWakeTimer)} sek.`);
    } else if (state.screen === STATE.ROUND_CLEAR) {
      drawCenterBanner("Korrekt! Næste bane...", state.explanation);
    } else if (state.screen === STATE.LIFE_LOST) {
      drawCenterBanner(state.message, state.subMessage);
    }
  }

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
    ctx.save();
    ctx.translate(shakeX, shakeY);
    drawBackground();
    drawHudEnhanced();
    drawMaze();
    drawPickupLegend();
    drawPickups();
    drawPellets();
    drawGhosts();
    drawPlayer();
    drawParticles();
    drawStateMessagesEnhanced();
    drawReadingCountdownNotice();
    ctx.restore();

    if (state.flashTimer > 0) {
      ctx.fillStyle = `rgba(255, 71, 103, ${Math.min(0.24, state.flashTimer * 0.55)})`;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
  }

  function gameLoop(timestamp) {
    if (!state.lastTimestamp) {
      state.lastTimestamp = timestamp;
    }
    const delta = Math.min(0.033, (timestamp - state.lastTimestamp) / 1000);
    state.lastTimestamp = timestamp;
    update(delta);
    draw();
    requestAnimationFrame(gameLoop);
  }

  function setDesiredDirection(dir) {
    if (state.player) {
      state.player.desiredDir = dir;
    }
  }

  window.addEventListener("keydown", (event) => {
    const dir = KEY_TO_DIR[event.key];
    if (dir) {
      event.preventDefault();
      setDesiredDirection(dir);
      return;
    }
    if (event.key === "Enter") {
      handleActionButton();
    }
  });

  overlayButton.addEventListener("click", handleActionButton);
  canvas.addEventListener("click", () => {
    if (state.screen === STATE.START || state.screen === STATE.GAME_OVER || state.screen === STATE.VICTORY) {
      handleActionButton();
    }
  });

  state.mazeMeta = MAZE_LAYOUTS[0];
  state.maze = cloneLayout(state.mazeMeta);
  state.pellets = [];
  state.maze.forEach((row, y) => {
    row.forEach((cell, x) => {
      if (cell === "o") {
        const point = tileToPixel(x, y);
        state.pellets.push({
          x: point.x,
          y: point.y,
          tileX: x,
          tileY: y,
          active: true,
          seed: Math.random() * Math.PI * 2
        });
      }
    });
  });

  showOverlay({
    kicker: "Klar til eksamensjagt",
    title: "Finance Pac-Man",
    text: "Naviger mazen, saml alle forkerte finansbegreber, undgå det korrekte svar og brug power pellets til at skabe luft mod spøgelserne.",
    buttonText: "Start spil",
    hint: "Tryk Enter eller klik for at starte",
    showControls: true
  });

  requestAnimationFrame(gameLoop);
})();
