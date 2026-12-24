/* Hero Snake Easter egg for the home page. The hero's own 41px background grid is a game board:
   while idle, a tiny dot snake sneaks along the grid lines and hides under the slogans; "Feed the
   snake" turns the same grid into a Snake playground. One canvas behind the hero content draws both,
   so the copy and buttons stay on top, readable and clickable. Desktop pointers only: home.css hides
   every part below 1000px, on touch screens and without JavaScript. Game keys are read only while
   the game is on and the hero is in view, so the page scrolls normally the rest of the time. */
(() => {
  "use strict";
  const hero = document.querySelector(".hero");
  const startButton = document.querySelector("[data-snake-start]");
  const canvas = document.querySelector("[data-snake-field]");
  const hud = document.querySelector("[data-snake-hud]");
  const ctx = canvas && canvas.getContext && canvas.getContext("2d");
  if (!hero || !startButton || !hud || !ctx) return;

  const startLabel = startButton.querySelector("[data-snake-label]");
  const startNote = startButton.querySelector("[data-snake-note]");
  const title = hero.querySelector("#hero-title");
  const tagline = hero.querySelector(".hero-tagline");
  const scoreOut = hud.querySelector("[data-snake-score]");
  const bestOut = hud.querySelector("[data-snake-best]");
  const statusOut = hud.querySelector("[data-snake-status]");
  const restartButton = hud.querySelector("[data-snake-restart]");
  const exitButton = hud.querySelector("[data-snake-exit]");
  const desktop = window.matchMedia("(min-width: 1000px) and (hover: hover) and (pointer: fine)");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  // Must match .hero background-size in home.css; the grid is centred horizontally, top-aligned.
  const CELL = 41;
  const INK = "#1c1210";
  const RED = "#e5311f";
  const ORANGE = "#fe7a1c";
  const YELLOW = "#fdc010";

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const randomInt = (min, max) => min + Math.floor(Math.random() * (max - min + 1));

  /* Board geometry, shared by the teaser and the game. */
  let width = 0;
  let height = 0;
  let originX = 0;

  const sizeBoard = () => {
    width = hero.clientWidth;
    height = hero.clientHeight;
    originX = (((width - CELL) / 2) % CELL + CELL) % CELL;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  const clearBoard = () => ctx.clearRect(0, 0, width, height);
  const heroRect = (element) => {
    const bounds = hero.getBoundingClientRect();
    const rect = element.getBoundingClientRect();
    return {
      left: rect.left - bounds.left,
      top: rect.top - bounds.top,
      width: rect.width,
      height: rect.height,
    };
  };

  /* ---------------------------------------------------------------------------------------------
     Teaser: four dots in the brand colours crawl along the grid lines, wander towards the slogans,
     pause underneath them as if hiding, and hurry over to "Feed the snake" when it is hovered. It
     runs only while the hero is on screen, and never with reduced motion. */
  const TEASER_SPEED = 44;
  const TEASER_GAP = 9;
  const TEASER_DOTS = [
    [INK, 3.6],
    [RED, 3.1],
    [ORANGE, 3],
    [YELLOW, 2.8],
  ];
  const teaser = {
    frame: 0,
    last: 0,
    a: null,
    b: null,
    dir: [1, 0],
    t: 0,
    trail: [],
    target: null,
    rest: 0,
    eager: false,
  };
  let heroVisible = !("IntersectionObserver" in window);

  const lineX = (i) => originX + i * CELL + 0.5;
  const lineY = (j) => j * CELL + 0.5;
  const maxI = () => Math.floor((width - 1 - originX) / CELL);
  const maxJ = () => Math.floor((height - 2) / CELL);
  const onBoard = (i, j) => i >= 0 && j >= 1 && i <= maxI() && j <= maxJ();
  const nodeNear = (x, y) => ({
    i: clamp(Math.round((x - originX) / CELL), 0, maxI()),
    j: clamp(Math.round(y / CELL), 1, maxJ()),
  });

  const pickTarget = () => {
    if (teaser.eager) {
      // Just left of the hint, beside its own little dot snake, where no button covers it.
      const rect = heroRect(startButton);
      teaser.target = nodeNear(rect.left - 24, rect.top + rect.height / 2);
      return;
    }
    const slogans = [title, tagline].filter(Boolean).map(heroRect).filter((rect) => rect.width);
    if (slogans.length && Math.random() < 0.7) {
      const rect = slogans[randomInt(0, slogans.length - 1)];
      teaser.target = nodeNear(
        rect.left + Math.random() * rect.width,
        rect.top + Math.random() * rect.height,
      );
    } else teaser.target = { i: randomInt(0, maxI()), j: randomInt(1, maxJ()) };
  };

  // At each crossing: mostly the turn that heads for the target, sometimes a random one.
  const chooseTurn = () => {
    const { a, dir, target } = teaser;
    let options = [dir, [dir[1], -dir[0]], [-dir[1], dir[0]]].filter(([x, y]) =>
      onBoard(a.i + x, a.j + y),
    );
    if (!options.length) options = [[-dir[0], -dir[1]]];
    if (Math.random() < 0.3) return options[randomInt(0, options.length - 1)];
    let best = options[0];
    let bestDistance = Infinity;
    options.forEach((option) => {
      const distance = Math.abs(a.i + option[0] - target.i) + Math.abs(a.j + option[1] - target.j);
      if (distance < bestDistance) {
        best = option;
        bestDistance = distance;
      }
    });
    return best;
  };

  // The teaser slips in from the left or right edge on the row under the tagline.
  const spawnTeaser = () => {
    const anchor = tagline || title;
    const row = anchor ? nodeNear(0, heroRect(anchor).top + heroRect(anchor).height / 2).j : 2;
    const fromLeft = Math.random() < 0.5;
    const edge = fromLeft ? -1 : maxI() + 1;
    teaser.dir = fromLeft ? [1, 0] : [-1, 0];
    teaser.a = { i: edge, j: row };
    teaser.b = { i: edge + teaser.dir[0], j: row };
    teaser.t = 0;
    teaser.trail = [teaser.a];
    teaser.rest = 0;
    pickTarget();
  };

  // Head between the two crossings, body dots spaced along the path already travelled.
  const teaserPoints = () => {
    const { a, b, t } = teaser;
    const mix = t / CELL;
    const head = {
      x: lineX(a.i) + (lineX(b.i) - lineX(a.i)) * mix,
      y: lineY(a.j) + (lineY(b.j) - lineY(a.j)) * mix,
    };
    const path = [head];
    for (let k = teaser.trail.length - 1; k >= 0; k--) {
      path.push({ x: lineX(teaser.trail[k].i), y: lineY(teaser.trail[k].j) });
    }
    const points = [head];
    let k = 1;
    let travelled = 0;
    for (let dot = 1; dot < TEASER_DOTS.length; dot++) {
      const want = dot * TEASER_GAP;
      let placed = false;
      while (k < path.length) {
        const from = path[k - 1];
        const to = path[k];
        const length = Math.hypot(to.x - from.x, to.y - from.y);
        if (length && travelled + length >= want) {
          const f = (want - travelled) / length;
          points.push({ x: from.x + (to.x - from.x) * f, y: from.y + (to.y - from.y) * f });
          placed = true;
          break;
        }
        travelled += length;
        k++;
      }
      if (!placed) points.push(path[path.length - 1]);
    }
    return points;
  };

  const drawTeaser = () => {
    clearBoard();
    const points = teaserPoints();
    for (let dot = points.length - 1; dot >= 0; dot--) {
      const [colour, radius] = TEASER_DOTS[dot];
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.arc(points[dot].x, points[dot].y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  const teaserTick = (now) => {
    teaser.frame = window.requestAnimationFrame(teaserTick);
    const dt = Math.min(0.05, (now - teaser.last) / 1000);
    teaser.last = now;
    if (teaser.rest > 0) {
      teaser.rest -= dt;
      return;
    }
    teaser.t += TEASER_SPEED * (teaser.eager ? 2.4 : 1) * dt;
    while (teaser.t >= CELL) {
      teaser.t -= CELL;
      teaser.a = teaser.b;
      teaser.trail.push(teaser.a);
      if (teaser.trail.length > 3) teaser.trail.shift();
      const arrived = teaser.a.i === teaser.target.i && teaser.a.j === teaser.target.j;
      if (arrived) {
        // A short hide under the slogan before the next sneak.
        if (!teaser.eager) teaser.rest = 0.7 + Math.random() * 1.1;
        pickTarget();
      }
      teaser.dir = chooseTurn();
      teaser.b = { i: teaser.a.i + teaser.dir[0], j: teaser.a.j + teaser.dir[1] };
      if (teaser.rest > 0) {
        teaser.t = 0;
        break;
      }
    }
    drawTeaser();
  };

  const stopTeaser = () => {
    if (teaser.frame) window.cancelAnimationFrame(teaser.frame);
    teaser.frame = 0;
    teaser.a = null;
    teaser.eager = false;
  };

  // Starts or holds the teaser to match the page: idle game, desktop, motion allowed, hero on screen.
  const refreshTeaser = () => {
    const allowed =
      state === "off" && desktop.matches && !reduceMotion.matches && heroVisible && !document.hidden;
    if (allowed) {
      if (teaser.frame) return;
      if (!teaser.a) {
        sizeBoard();
        spawnTeaser();
      }
      teaser.last = performance.now();
      teaser.frame = window.requestAnimationFrame(teaserTick);
      return;
    }
    if (!teaser.frame) return;
    window.cancelAnimationFrame(teaser.frame);
    teaser.frame = 0;
    // Scrolled away or a hidden tab only holds it; anything else clears it from the board.
    if (state !== "off" || reduceMotion.matches || !desktop.matches) {
      stopTeaser();
      clearBoard();
    }
  };

  const setEager = (on) => {
    if (state !== "off" || teaser.eager === on) return;
    teaser.eager = on;
    teaser.rest = 0;
    if (teaser.a) pickTarget();
  };

  /* ---------------------------------------------------------------------------------------------
     Game: the playable snake on the grid cells. It wraps at the edges and fades behind text. */
  const INSET = 5;
  const SIZE = CELL - 1;
  const START_STEP = 125;
  const MIN_STEP = 65;
  const FADED = 0.22;
  // Body fades from the head along the brand bars: red, orange, then yellow at the tail.
  const STOPS = [
    [229, 49, 31],
    [254, 122, 28],
    [253, 192, 16],
  ];
  const BEST_KEY = "marzi-snake-best";
  const KEYS = {
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    w: [0, -1],
    s: [0, 1],
    a: [-1, 0],
    d: [1, 0],
  };
  const MESSAGES = {
    ready: "Welcome to Marzi Arcade · arrow keys to play",
    playing: "Space to pause · Esc to exit",
    paused: "Paused · Space to resume",
  };

  let cols = 0;
  let rows = 0;
  let covered = new Uint8Array(0);
  let snake = [];
  let dir = [1, 0];
  let queue = [];
  let food = null;
  let score = 0;
  let best = 0;
  let step = START_STEP;
  let state = "off";
  let frame = 0;
  let last = 0;

  try {
    best = Number(window.localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    best = 0;
  }
  bestOut.textContent = best;

  const index = (x, y) => y * cols + x;

  // Cells that sit under hero copy, buttons or the score chip. The snake fades there and food
  // never lands there, so nothing competes with the text.
  const measureCover = (bounds) => {
    covered = new Uint8Array(cols * rows);
    const rects = [];
    [title, tagline].filter(Boolean).forEach((element) => {
      const range = document.createRange();
      range.selectNodeContents(element);
      rects.push(...range.getClientRects());
    });
    hero
      .querySelectorAll(".hero-mark, .hero .eyebrow, .hero-actions .button, .snake-start, .snake-hud")
      .forEach((element) => rects.push(element.getBoundingClientRect()));
    rects.forEach((rect) => {
      if (!rect.width || !rect.height) return;
      const left = rect.left - bounds.left - 4;
      const right = rect.right - bounds.left + 4;
      const top = rect.top - bounds.top - 4;
      const bottom = rect.bottom - bounds.top + 4;
      const x1 = Math.max(0, Math.floor((left - originX) / CELL));
      const x2 = Math.min(cols - 1, Math.floor((right - originX) / CELL));
      const y1 = Math.max(0, Math.floor(top / CELL));
      const y2 = Math.min(rows - 1, Math.floor(bottom / CELL));
      for (let y = y1; y <= y2; y++) for (let x = x1; x <= x2; x++) covered[index(x, y)] = 1;
    });
  };

  // Whole cells only, and only the rows that fit on screen with the page at the top, so the snake
  // never travels out of sight.
  const measure = () => {
    sizeBoard();
    const bounds = hero.getBoundingClientRect();
    const visible = Math.min(height, window.innerHeight - (bounds.top + window.scrollY));
    cols = Math.max(8, Math.floor((width - originX) / CELL));
    rows = Math.max(6, Math.floor(visible / CELL));
    measureCover(bounds);
    return `${cols}x${rows}`;
  };

  const cellX = (x) => originX + x * CELL + 1;
  const cellY = (y) => y * CELL + 1;

  const bodyColour = (t) => {
    const position = t * (STOPS.length - 1);
    const i = Math.min(STOPS.length - 2, Math.floor(position));
    const mix = position - i;
    return `rgb(${STOPS[i].map((value, k) => Math.round(value + (STOPS[i + 1][k] - value) * mix))})`;
  };

  const block = (cell, inset, radius) => {
    const x = cellX(cell.x) + inset;
    const y = cellY(cell.y) + inset;
    const size = SIZE - inset * 2;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, size, size, radius);
    else ctx.rect(x, y, size, size);
    ctx.fill();
  };

  // Food is a small Marzi mark: three bars and the charcoal dot.
  const drawFood = () => {
    const left = cellX(food.x) + SIZE / 2 - 13;
    const base = cellY(food.y) + SIZE / 2 + 10;
    [
      [YELLOW, 12],
      [RED, 20],
      [ORANGE, 15],
    ].forEach(([colour, barHeight], i) => {
      ctx.fillStyle = colour;
      ctx.fillRect(left + i * 7, base - barHeight, 5, barHeight);
    });
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(left + 24, base - 2.5, 2.5, 0, Math.PI * 2);
    ctx.fill();
  };

  const draw = () => {
    clearBoard();
    const strength = state === "over" ? 0.45 : 1;
    if (food) {
      ctx.globalAlpha = strength;
      drawFood();
    }
    const length = snake.length;
    for (let i = length - 1; i >= 0; i--) {
      const cell = snake[i];
      ctx.globalAlpha = (covered[index(cell.x, cell.y)] ? FADED : 1) * strength;
      if (i === 0) {
        ctx.fillStyle = INK;
        block(cell, INSET - 1, 9);
      } else {
        ctx.fillStyle = bodyColour((i - 1) / Math.max(1, length - 2));
        block(cell, INSET, 8);
      }
    }
    const head = snake[0];
    if (head) {
      // Eyes sit forward of centre, either side of the direction of travel.
      const cx = cellX(head.x) + SIZE / 2 + dir[0] * 5;
      const cy = cellY(head.y) + SIZE / 2 + dir[1] * 5;
      ctx.fillStyle = "#fff";
      [-1, 1].forEach((side) => {
        ctx.beginPath();
        ctx.arc(cx - dir[1] * 6 * side, cy + dir[0] * 6 * side, 2.8, 0, Math.PI * 2);
        ctx.fill();
      });
    }
    ctx.globalAlpha = 1;
  };

  const spawnFood = () => {
    const taken = new Set(snake.map(({ x, y }) => index(x, y)));
    const open = [];
    const any = [];
    for (let i = 0; i < cols * rows; i++) {
      if (taken.has(i)) continue;
      any.push(i);
      if (!covered[i]) open.push(i);
    }
    const pool = open.length ? open : any;
    if (!pool.length) return null;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    return { x: pick % cols, y: Math.floor(pick / cols) };
  };

  const setStatus = (text) => {
    if (statusOut.textContent !== text) statusOut.textContent = text;
  };

  const setScore = (value, bump) => {
    score = value;
    scoreOut.textContent = score;
    if (!bump) return;
    scoreOut.classList.remove("is-bump");
    void scoreOut.offsetWidth;
    scoreOut.classList.add("is-bump");
  };

  const stopLoop = () => {
    if (frame) window.cancelAnimationFrame(frame);
    frame = 0;
  };

  // The snake starts on the left, on the row nearest the middle whose first cells are clear of text.
  const startRow = () => {
    const middle = Math.floor(rows / 2);
    for (let d = 0; d < rows; d++) {
      for (const y of [middle + d, middle - d]) {
        if (y < 0 || y >= rows) continue;
        let clear = true;
        for (let x = 1; x <= 7 && x < cols; x++) if (covered[index(x, y)]) clear = false;
        if (clear) return y;
      }
    }
    return middle;
  };

  const reset = () => {
    stopLoop();
    const y = startRow();
    snake = [
      { x: 4, y },
      { x: 3, y },
      { x: 2, y },
    ];
    dir = [1, 0];
    queue = [];
    step = START_STEP;
    setScore(0, false);
    food = spawnFood();
    state = "ready";
    setStatus(MESSAGES.ready);
    draw();
  };

  const finish = (message) => {
    stopLoop();
    state = "over";
    const record = score > best && score > 0;
    if (record) {
      best = score;
      bestOut.textContent = best;
      try {
        window.localStorage.setItem(BEST_KEY, String(best));
      } catch {
        /* Private browsing can refuse storage; the best score then lasts for this visit. */
      }
    }
    setStatus(`${record ? "New best!" : message} Space to play again`);
    draw();
  };

  const advance = () => {
    if (queue.length) dir = queue.shift();
    const head = {
      x: (snake[0].x + dir[0] + cols) % cols,
      y: (snake[0].y + dir[1] + rows) % rows,
    };
    const eating = food && head.x === food.x && head.y === food.y;
    // The tail moves away this step unless the snake grows, so its cell is free to enter.
    const body = eating ? snake : snake.slice(0, -1);
    if (body.some(({ x, y }) => x === head.x && y === head.y)) return finish("Game over.");
    snake.unshift(head);
    if (eating) {
      setScore(score + 1, true);
      step = Math.max(MIN_STEP, step - 3);
      food = spawnFood();
      if (!food) return finish("Board cleared!");
    } else snake.pop();
    draw();
  };

  const tick = (now) => {
    frame = 0;
    if (state !== "playing") return;
    frame = window.requestAnimationFrame(tick);
    if (now - last < step) return;
    last = now;
    advance();
  };

  const play = () => {
    if (state === "over") reset();
    if (state !== "ready" && state !== "paused") return;
    // The playground is sized for the page at the top; any scroll while playing pauses.
    if (window.scrollY > 2) window.scrollTo({ top: 0, behavior: "instant" });
    state = "playing";
    setStatus(MESSAGES.playing);
    last = performance.now();
    stopLoop();
    frame = window.requestAnimationFrame(tick);
  };

  const pause = () => {
    if (state !== "playing") return;
    stopLoop();
    state = "paused";
    setStatus(MESSAGES.paused);
  };

  const turn = (next) => {
    const previous = queue.length ? queue[queue.length - 1] : dir;
    const same = previous[0] === next[0] && previous[1] === next[1];
    const reverse = previous[0] === -next[0] && previous[1] === -next[1];
    if (!same && !reverse && queue.length < 2) queue.push(next);
  };

  const heroInView = () => window.scrollY < hero.offsetTop + hero.offsetHeight / 2;

  const onKey = (event) => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    const target = event.target instanceof Element ? event.target : document.body;
    if (target.closest("input, textarea, select, [contenteditable]")) return;
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (key === "Escape") {
      event.preventDefault();
      exit();
      return;
    }
    if (state !== "playing" && !heroInView()) return;
    if (key === " ") {
      // Space still presses a focused button, such as Restart or Exit.
      if (target.closest("button")) return;
      event.preventDefault();
      if (state === "playing") pause();
      else play();
      return;
    }
    if (key === "r") {
      event.preventDefault();
      reset();
      return;
    }
    const next = KEYS[key];
    if (!next) return;
    event.preventDefault();
    if (state === "over") return;
    turn(next);
    if (state === "ready" || state === "paused") play();
  };

  const onScroll = () => {
    if (state === "playing" && window.scrollY > 2) pause();
  };
  const onBlur = () => pause();

  const enter = () => {
    if (state !== "off" || !desktop.matches) return;
    stopTeaser();
    hud.hidden = false;
    hero.classList.add("snake-on");
    startLabel.textContent = "Back to business";
    startNote.hidden = true;
    measure();
    reset();
    // Focus moves to the playground, so Space pauses instead of pressing the toggle again.
    hero.tabIndex = -1;
    hero.focus({ preventScroll: true });
    if (window.scrollY > 2) window.scrollTo({ top: 0, behavior: "smooth" });
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("blur", onBlur);
  };

  const exit = () => {
    if (state === "off") return;
    stopLoop();
    state = "off";
    document.removeEventListener("keydown", onKey);
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("blur", onBlur);
    clearBoard();
    hud.hidden = true;
    hero.classList.remove("snake-on");
    hero.removeAttribute("tabindex");
    startLabel.textContent = "Feed the snake";
    startNote.hidden = false;
    if (desktop.matches) startButton.focus({ preventScroll: true });
    refreshTeaser();
  };

  /* Page events. */
  const onResize = () => {
    if (state === "off") {
      stopTeaser();
      clearBoard();
      refreshTeaser();
      return;
    }
    if (!desktop.matches) {
      exit();
      return;
    }
    const before = `${cols}x${rows}`;
    if (measure() !== before) reset();
    else draw();
  };

  startButton.addEventListener("click", () => (state === "off" ? enter() : exit()));
  startButton.addEventListener("pointerenter", () => setEager(true));
  startButton.addEventListener("pointerleave", () => setEager(false));
  exitButton.addEventListener("click", exit);
  restartButton.addEventListener("click", () => {
    reset();
    hero.focus({ preventScroll: true });
  });

  window.addEventListener("resize", onResize);
  if ("ResizeObserver" in window) {
    let previous = "";
    new ResizeObserver(() => {
      const size = `${hero.clientWidth}x${hero.clientHeight}`;
      if (size === previous) return;
      previous = size;
      onResize();
    }).observe(hero);
  }
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      heroVisible = entry.isIntersecting;
      refreshTeaser();
    }).observe(hero);
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) pause();
    refreshTeaser();
  });
  desktop.addEventListener("change", () => {
    if (!desktop.matches) exit();
    refreshTeaser();
  });
  reduceMotion.addEventListener("change", refreshTeaser);

  canvas.hidden = false;
  startButton.hidden = false;
  document.fonts.ready.then(() => {
    stopTeaser();
    refreshTeaser();
  });
})();
