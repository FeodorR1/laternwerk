/* Laternwerk – spielbare Demo (3 Level)
   © Laternwerk Studio GmbH (fiktiv). Steuerung per Maus, Touch und Tastatur. */
(function () {
  "use strict";
  const LEVELS = [
    { name: "Level 1 – Die erste Laterne", hint: "Drehe den Spiegel, damit das Licht nach unten fällt.",
      map: [">...a.", "......", "....L.", "......", "......", "......"] },
    { name: "Level 2 – Um die Ecke", hint: "Zwei Spiegel, zwei Laternen. Das Licht leuchtet durch Laternen hindurch.",
      map: ["v...#.", "......", "a.L.a.", "#.....", "b....#", "....L."] },
    { name: "Level 3 – Rundgang über die Dächer", hint: "Der feste Spiegel unten rechts lenkt das Licht zurück. Verfolge den Strahl.",
      map: [">..a..b", ".#.....", "...L...", "L..b..a", ".......", "#..L...", "...a../"] }
  ];
  const DIRS = { ">": [0, 1], "<": [0, -1], "^": [-1, 0], "v": [1, 0] };
  const DIRNAME = { ">": "rechts", "<": "links", "^": "oben", "v": "unten" };
  const REFLECT = {
    "/": { "0,1": [-1, 0], "-1,0": [0, 1], "0,-1": [1, 0], "1,0": [0, -1] },
    "\\": { "0,1": [1, 0], "1,0": [0, 1], "0,-1": [-1, 0], "-1,0": [0, -1] }
  };
  const board = document.getElementById("board");
  if (!board) return;
  const status = document.getElementById("game-status");
  const live = document.getElementById("game-live");
  const title = document.getElementById("level-title");
  const hintEl = document.getElementById("level-hint");
  const beamSvg = document.getElementById("beam-layer");
  const nextBtn = document.getElementById("next-level");
  const soundCb = document.getElementById("opt-sound");
  const hcCb = document.getElementById("opt-hc");
  const sfx = { turn: new Audio("assets/audio/sfx-drehen.mp3"), done: new Audio("assets/audio/sfx-geschafft.mp3") };
  function play(k) { if (soundCb && soundCb.checked) { try { sfx[k].currentTime = 0; sfx[k].play(); } catch (e) {} } }

  let lv = Math.min(LW.store.get("lw_demo_level", 0), LEVELS.length - 1);
  let grid, rows, cols, focusR = 0, focusC = 0, solved = false;

  const ICON = {
    src: d => `<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="10" fill="#F2B33D"/><path d="${({">":"M38 20 L30 13 V27Z","<":"M2 20 L10 13 V27Z","^":"M20 2 L13 10 H27Z","v":"M20 38 L13 30 H27Z"})[d]}" fill="#F2B33D"/></svg>`,
    lamp: on => on
      ? `<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="16" fill="#F2B33D" opacity=".35"/><path d="M13 9h14l-2 20H15z" fill="#F2B33D" stroke="#FFF8E7" stroke-width="2"/><path d="M20 13l3 6-3 6-3-6z" fill="#fff"/><rect x="12" y="29" width="16" height="4" fill="#FFF8E7"/></svg>`
      : `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M13 9h14l-2 20H15z" fill="none" stroke="#C9C1AE" stroke-width="2" stroke-dasharray="3 2"/><rect x="12" y="29" width="16" height="4" fill="#C9C1AE"/></svg>`,
    mirror: m => m === "/"
      ? `<svg viewBox="0 0 40 40" aria-hidden="true"><line x1="8" y1="32" x2="32" y2="8" stroke="#FFF8E7" stroke-width="5" stroke-linecap="round"/></svg>`
      : `<svg viewBox="0 0 40 40" aria-hidden="true"><line x1="8" y1="8" x2="32" y2="32" stroke="#FFF8E7" stroke-width="5" stroke-linecap="round"/></svg>`,
    wall: () => `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M4 12h32M4 24h32M4 36h32M14 4v8M28 12v12M14 24v12" stroke="#3A4766" stroke-width="2"/></svg>`
  };

  function load(i) {
    lv = i; solved = false;
    LW.store.set("lw_demo_level", lv);
    const L = LEVELS[lv];
    rows = L.map.length; cols = L.map[0].length;
    grid = L.map.map(r => r.split("").map(ch => {
      if (ch === "a") return { t: "m", m: "/", rot: true };
      if (ch === "b") return { t: "m", m: "\\", rot: true };
      if (ch === "/" || ch === "\\") return { t: "m", m: ch, rot: false };
      if (DIRS[ch]) return { t: "s", d: ch };
      if (ch === "L") return { t: "l", on: false };
      if (ch === "#") return { t: "w" };
      return { t: "e" };
    }));
    title.textContent = L.name;
    hintEl.textContent = L.hint;
    nextBtn.hidden = true;
    board.style.gridTemplateColumns = `repeat(${cols}, auto)`;
    // erste drehbare Zelle fokussierbar machen
    outer: for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (grid[r][c].rot) { focusR = r; focusC = c; break outer; }
    build();
    update(false);
    document.querySelectorAll("[data-level]").forEach(b => b.setAttribute("aria-pressed", String(+b.dataset.level === lv)));
  }

  function build() {
    board.innerHTML = "";
    for (let r = 0; r < rows; r++) {
      const row = document.createElement("div");
      row.style.display = "contents";
      for (let c = 0; c < cols; c++) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "cell";
        b.dataset.r = r; b.dataset.c = c;
        b.tabIndex = (r === focusR && c === focusC) ? 0 : -1;
        row.appendChild(b);
      }
      board.appendChild(row);
    }
  }

  function trace() {
    grid.forEach(row => row.forEach(g => { if (g.t === "l") g.on = false; }));
    const segs = [];
    let src = null;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (grid[r][c].t === "s") src = [r, c];
    if (!src) return segs;
    let [r, c] = src, [dr, dc] = DIRS[grid[r][c].d];
    const seen = new Set();
    let start = [r, c];
    for (let steps = 0; steps < 400; steps++) {
      const nr = r + dr, nc = c + dc;
      if (nr < 0 || nc < 0 || nr >= rows || nc >= cols) { segs.push([start, [r + dr * 0.5, c + dc * 0.5]]); break; }
      const key = nr + "," + nc + "," + dr + "," + dc;
      if (seen.has(key)) { segs.push([start, [nr, nc]]); break; }
      seen.add(key);
      r = nr; c = nc;
      const g = grid[r][c];
      if (g.t === "w") { segs.push([start, [r - dr * 0.5, c - dc * 0.5]]); break; }
      if (g.t === "l") g.on = true;
      if (g.t === "m") {
        segs.push([start, [r, c]]);
        [dr, dc] = REFLECT[g.m][dr + "," + dc];
        start = [r, c];
      }
      if (g.t === "s") { segs.push([start, [r, c]]); break; }
    }
    return segs;
  }

  function describe(g, r, c, lit) {
    const pos = `Zeile ${r + 1}, Spalte ${c + 1}: `;
    if (g.t === "s") return pos + `Lichtquelle, strahlt nach ${DIRNAME[g.d]}`;
    if (g.t === "l") return pos + (g.on ? "Laterne, leuchtet" : "Laterne, dunkel");
    if (g.t === "w") return pos + "Mauer, blockiert Licht";
    if (g.t === "m") return pos + (g.rot ? "drehbarer " : "fester ") + `Spiegel, ausgerichtet ${g.m === "/" ? "von links unten nach rechts oben" : "von links oben nach rechts unten"}` + (lit ? ", wird beleuchtet" : "") + (g.rot ? ". Eingabetaste oder Leertaste zum Drehen" : "");
    return pos + (lit ? "leer, Lichtstrahl" : "leer");
  }

  function update(announce) {
    const segs = trace();
    const litCells = new Set();
    segs.forEach(([a, b]) => {
      const [r1, c1] = a, [r2, c2] = b;
      const n = Math.max(Math.abs(r2 - r1), Math.abs(c2 - c1)) * 2;
      for (let i = 0; i <= n; i++) litCells.add(Math.round(r1 + (r2 - r1) * i / (n || 1)) + "," + Math.round(c1 + (c2 - c1) * i / (n || 1)));
    });
    const cells = board.querySelectorAll(".cell");
    cells.forEach(b => {
      const r = +b.dataset.r, c = +b.dataset.c, g = grid[r][c];
      b.classList.toggle("rot", !!g.rot);
      b.classList.toggle("wall", g.t === "w");
      b.innerHTML = g.t === "s" ? ICON.src(g.d) : g.t === "l" ? ICON.lamp(g.on) : g.t === "m" ? ICON.mirror(g.m) : g.t === "w" ? ICON.wall() : "";
      b.setAttribute("aria-label", describe(g, r, c, litCells.has(r + "," + c)));
      if (g.rot) b.removeAttribute("aria-disabled"); else b.setAttribute("aria-disabled", "true");
    });
    drawBeam(segs);
    const lamps = grid.flat().filter(g => g.t === "l");
    const on = lamps.filter(g => g.on).length;
    status.textContent = `${on} von ${lamps.length} Laternen leuchten`;
    if (on === lamps.length && !solved) {
      solved = true;
      play("done");
      status.textContent += " – Level geschafft!";
      if (lv < LEVELS.length - 1) { nextBtn.hidden = false; }
      else { status.textContent += " Du hast die Demo abgeschlossen. Die Vollversion hat 40 weitere Level."; document.getElementById("demo-end").hidden = false; }
      live.textContent = status.textContent;
    } else if (announce) {
      live.textContent = `${on} von ${lamps.length} Laternen leuchten`;
    }
  }

  function drawBeam(segs) {
    const first = board.querySelector(".cell");
    if (!first) return;
    const size = first.getBoundingClientRect().width, gap = 4;
    const w = cols * size + (cols - 1) * gap, h = rows * size + (rows - 1) * gap;
    beamSvg.setAttribute("viewBox", `0 0 ${w} ${h}`);
    beamSvg.setAttribute("width", w); beamSvg.setAttribute("height", h);
    const P = (r, c) => [c * (size + gap) + size / 2, r * (size + gap) + size / 2];
    const pts = segs.map(([a, b]) => { const [x1, y1] = P(a[0], a[1]), [x2, y2] = P(b[0], b[1]); return `M${x1} ${y1}L${x2} ${y2}`; }).join("");
    beamSvg.innerHTML = `<path d="${pts}" stroke="#F2B33D" stroke-opacity=".35" stroke-width="${size * 0.32}" stroke-linecap="round" fill="none"/><path d="${pts}" stroke="#FFE29A" stroke-width="3" stroke-linecap="round" fill="none"/>`;
  }

  function setFocus(r, c) {
    const old = board.querySelector('.cell[tabindex="0"]');
    if (old) old.tabIndex = -1;
    focusR = r; focusC = c;
    const b = board.querySelector(`.cell[data-r="${r}"][data-c="${c}"]`);
    b.tabIndex = 0; b.focus();
  }

  function rotate(r, c) {
    const g = grid[r][c];
    if (!g.rot || solved) return;
    g.m = g.m === "/" ? "\\" : "/";
    play("turn");
    update(true);
    // Fokus bleibt auf der Zelle; Beschriftung wurde aktualisiert
  }

  board.addEventListener("click", e => {
    const b = e.target.closest(".cell"); if (!b) return;
    const r = +b.dataset.r, c = +b.dataset.c;
    setFocus(r, c); rotate(r, c);
  });
  board.addEventListener("keydown", e => {
    const b = e.target.closest(".cell"); if (!b) return;
    let r = +b.dataset.r, c = +b.dataset.c;
    const k = e.key;
    if (k === "ArrowRight") c = Math.min(cols - 1, c + 1);
    else if (k === "ArrowLeft") c = Math.max(0, c - 1);
    else if (k === "ArrowDown") r = Math.min(rows - 1, r + 1);
    else if (k === "ArrowUp") r = Math.max(0, r - 1);
    else if (k === "Home") c = 0;
    else if (k === "End") c = cols - 1;
    else if (k === "r" || k === "R") { e.preventDefault(); load(lv); setFocus(focusR, focusC); live.textContent = "Level neu gestartet."; return; }
    else return;
    e.preventDefault();
    setFocus(r, c);
  });

  nextBtn.addEventListener("click", () => { load(lv + 1); setFocus(focusR, focusC); live.textContent = LEVELS[lv].name + " gestartet."; });
  document.getElementById("reset-level").addEventListener("click", () => { load(lv); live.textContent = "Level neu gestartet."; });
  document.querySelectorAll("[data-level]").forEach(b => b.addEventListener("click", () => { load(+b.dataset.level); live.textContent = LEVELS[lv].name + " gestartet."; }));
  if (hcCb) hcCb.addEventListener("change", () => { document.body.classList.toggle("hc", hcCb.checked); LW.store.set("lw_hc", hcCb.checked); });
  if (hcCb && LW.store.get("lw_hc", false)) { hcCb.checked = true; document.body.classList.add("hc"); }
  window.addEventListener("resize", () => update(false));

  load(lv);
  // Testhilfe: Lösbarkeit prüfen (nur in der Konsole)
  window.LW_GAME = { LEVELS, state: () => grid, rotate, load, trace };
})();
