/*
 * Game rules for Eel Escape, shared by the game, the level builder and the
 * level checker.
 *
 *  - A line slides along its own track: forward the way its arrow points (the
 *    body follows the head like a worm, and the head travels in a straight
 *    line off the board), or back again, but never behind where it started.
 *  - A line may stop anywhere. It is removed once it has slid fully off.
 *  - Some parts of a line are see-through. Two lines may share a cell as long
 *    as at least one of them is see-through there. Two solid parts never
 *    overlap, so a solid part blocks another solid part.
 *  - Reflectors are fixed triangles that fill half a cell. A line coming in
 *    through one of the two open sides hits the slanted side and leaves
 *    through the other open side, turned 90 degrees. The flat sides block.
 *
 *  - Rotating reflectors (when a level says so): tapping one turns it 90
 *    degrees clockwise. It can't turn while a line is on it, or while a line
 *    that has gone through it is still on the board.
 *  - Gates and pressure plates: a gate is a coloured square that blocks every
 *    part of a line. It is open while any line covers a plate of the same
 *    colour, and it can't close on a line inside it.
 *
 * Reflectors are given as [x, y, openA, openB], where the open sides are
 * directions (0 up, 1 right, 2 down, 3 left). Gates and plates are [x, y, colour].
 *
 * Honeycomb boards (setShape('hex')): an n x n rectangle of pointy-topped
 * hexagons, odd rows shifted half a cell right, stored as [column, row]. Eels
 * move in 6 directions (0 up-right, 1 right, 2 down-right, 3 down-left, 4 left,
 * 5 up-left) and turn by 60 or 120 degrees. Everything that follows a track
 * works the same. A honeycomb reflector has two of its six sides open (as
 * [x, y, sideA, sideB]): an eel comes in through one and leaves through the
 * other, bent by 60 or 120 degrees; turning one turns both sides a sixth of a turn.
 */
(function (root) {
  'use strict';

  // Direction vectors: up, right, down, left.
  const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];

  // Honeycomb: the step to each of the 6 neighbours depends on the row (odd rows sit half a cell right).
  const HEX_EVEN = [[0, -1], [1, 0], [0, 1], [-1, 1], [-1, 0], [-1, -1]];
  const HEX_ODD = [[1, -1], [1, 0], [1, 1], [0, 1], [-1, 0], [0, -1]];
  const ROOT3 = Math.sqrt(3);
  let hex = false;
  /** 'square' (the default) or 'hex': the board shape the functions below work on. */
  function setShape(shape) { hex = shape === 'hex'; }
  const getShape = () => (hex ? 'hex' : 'square');
  const dirCount = (isHex = hex) => (isHex ? 6 : 4);
  /** The cell next to (x, y) in direction d (on or off the board). */
  function step(x, y, d, isHex = hex) {
    const v = isHex ? ((y & 1) ? HEX_ODD : HEX_EVEN)[d] : DIRS[d];
    return [x + v[0], y + v[1]];
  }
  /** The direction from cell a to the neighbouring cell b (-1 if not neighbours). */
  function dirBetween(a, b, isHex = hex) {
    for (let d = 0; d < dirCount(isHex); d++) {
      const [x, y] = step(a[0], a[1], d, isHex);
      if (x === b[0] && y === b[1]) return d;
    }
    return -1;
  }
  /**
   * Where a cell's centre is, in cell widths from the board's top-left corner
   * (neighbouring centres are always 1 apart), and the board's size in the same units.
   */
  function unitPos(x, y, isHex = hex) {
    return isHex ? [x + 0.5 + (y & 1) * 0.5, y * ROOT3 / 2 + 1 / ROOT3] : [x + 0.5, y + 0.5];
  }
  function boardExtent(n, isHex = hex) {
    return isHex ? [n + 0.5, (n - 1) * ROOT3 / 2 + 2 / ROOT3] : [n, n];
  }
  /** The cell under a point (in the same units as unitPos), or null if off the board. */
  function cellAtUnit(n, ux, uy, isHex = hex) {
    if (!isHex) {
      const x = Math.floor(ux);
      const y = Math.floor(uy);
      return inBounds(n, x, y) ? [x, y] : null;
    }
    const row = Math.round((uy - 1 / ROOT3) / (ROOT3 / 2));
    let best = null;
    let bestD = Infinity;
    for (let y = row - 1; y <= row + 1; y++) {
      const col = Math.round(ux - 0.5 - (y & 1) * 0.5);
      for (let x = col - 1; x <= col + 1; x++) {
        const [cx, cy] = unitPos(x, y, true);
        const dd = (cx - ux) ** 2 + (cy - uy) ** 2;
        if (dd < bestD) { bestD = dd; best = [x, y]; }
      }
    }
    // Inside the hexagon: within its inner circle, or nearer it than any other centre.
    return best && inBounds(n, best[0], best[1]) && bestD <= 1 / 3 + 1e-9 ? best : null;
  }

  function inBounds(n, x, y) {
    return x >= 0 && y >= 0 && x < n && y < n;
  }

  /** Cells from just in front of (x, y) to the edge, travelling in direction d. */
  function rayCells(n, x, y, d) {
    // d: a direction number, or (square boards) a [dx, dy] vector.
    const dir = typeof d === 'number' ? d : DIRS.findIndex(([dx, dy]) => dx === d[0] && dy === d[1]);
    const out = [];
    let [cx, cy] = step(x, y, dir);
    while (inBounds(n, cx, cy)) {
      out.push([cx, cy]);
      [cx, cy] = step(cx, cy, dir);
    }
    return out;
  }

  /** Map of cell index -> [openA, openB] for a level's reflectors. */
  function mirrorMap(n, mirrors) {
    const map = new Map();
    for (const [x, y, a, b] of mirrors || []) map.set(y * n + x, [a, b]);
    return map;
  }

  /**
   * The cells a head at (x, y) passes through travelling in `dir`, bouncing
   * off reflectors, until it leaves the board. Returns { cells, escapes, dir }:
   * escapes is false if the path runs into a flat side or loops forever, and
   * dir is the direction it leaves the board in.
   */
  function tracePath(n, x, y, dir, mirrors) {
    const cells = [];
    const seen = new Set();
    for (;;) {
      const [nx, ny] = step(x, y, dir);
      if (!inBounds(n, nx, ny)) return { cells, escapes: true, dir };
      let next = dir;
      const m = mirrors && mirrors.get(ny * n + nx);
      if (m) {
        const entry = (dir + dirCount() / 2) % dirCount(); // the side it comes in through
        if (!m.includes(entry)) return { cells, escapes: false, dir };
        next = m[0] === entry ? m[1] : m[0];
      }
      const key = (ny * n + nx) * 4 + next;
      if (seen.has(key)) return { cells, escapes: false, dir };
      seen.add(key);
      cells.push([nx, ny]);
      x = nx;
      y = ny;
      dir = next;
    }
  }

  /**
   * Turns level data ({ cells: head first, dir, clear: see-through indices
   * counted from the head }) into a line that can slide along its track.
   * The track runs tail -> head -> straight out past the edge. A line at
   * offset o has its segment j (0 = tail) on track[o + j]. `ray` is the path
   * from just in front of the head to the edge, bent by any reflectors.
   */
  function buildLine(n, arrow, mirrors) {
    const len = arrow.cells.length;
    const [hx, hy] = arrow.cells[0];
    const path = tracePath(n, hx, hy, arrow.dir, mirrors);
    const ray = path.cells;
    const track = arrow.cells.slice().reverse().concat(ray);
    if (path.escapes) {
      let [ex, ey] = ray.length ? ray[ray.length - 1] : [hx, hy];
      for (let i = 1; i <= len + 2; i++) {
        [ex, ey] = step(ex, ey, path.dir);
        track.push([ex, ey]);
      }
    }
    const solid = new Array(len).fill(true);
    for (const k of arrow.clear || []) solid[len - 1 - k] = false;
    return {
      len,
      dir: arrow.dir,
      ray,
      track,
      solid,
      escapes: path.escapes,
      // Offset at which it is fully off the board (if it can get off at all).
      exitAt: path.escapes ? len + ray.length : Infinity,
      // Furthest offset the track allows.
      limit: path.escapes ? len + ray.length : ray.length,
      // True if no square appears twice along the track (the path never
      // crosses itself), which allows a quicker exit check.
      simple: (() => {
        const seen = new Set();
        for (const [x, y] of track) {
          if (!inBounds(n, x, y)) continue;
          const c = y * n + x;
          if (seen.has(c)) return false;
          seen.add(c);
        }
        return true;
      })(),
      firstSolid: solid.indexOf(true),
    };
  }

  /**
   * Gates and plates for a level, in a form the movement checks can use.
   * Attach it to a lines array as lines.world.
   */
  function makeWorld(n, gates = [], plates = []) {
    if (!gates.length) return null;
    const gateAt = new Map(gates.map(([x, y, c]) => [y * n + x, c]));
    const platesOf = new Map();
    for (const [x, y, c] of plates) {
      if (!platesOf.has(c)) platesOf.set(c, []);
      platesOf.get(c).push(y * n + x);
    }
    return { gateAt, platesOf };
  }

  /** Count of line segments (solid or see-through) on each cell. */
  function anyMap(n, lines, offsets) {
    const any = new Int16Array(n * n);
    lines.forEach((line, id) => {
      if (offsets[id] < 0) return;
      for (let j = 0; j < line.len; j++) {
        const [x, y] = line.track[offsets[id] + j];
        if (inBounds(n, x, y)) any[y * n + x]++;
      }
    });
    return any;
  }

  /**
   * Gate check for one step of a slide: the line is moving from offset `prev`
   * to `to` (one square), having started the whole slide at `from`. Returns
   * the cell of a closed gate it would run into, or -1. `any` counts every
   * line's segments where they were when the slide started (this line at
   * `from`).
   */
  function gateBlock(n, line, from, prev, to, world, any) {
    // Where gates and plates fall along this line's track, worked out once.
    if (!line.gateInfo || line.gateInfo.world !== world) {
      const gates = [];
      const plateT = new Map();
      const plateCells = new Set([].concat(...world.platesOf.values()));
      line.track.forEach(([x, y], t) => {
        if (!inBounds(n, x, y)) return;
        const c = y * n + x;
        if (world.gateAt.has(c)) gates.push([t, c, world.gateAt.get(c)]);
        if (plateCells.has(c)) {
          if (!plateT.has(c)) plateT.set(c, []);
          plateT.get(c).push(t);
        }
      });
      line.gateInfo = { world, gates, plateT };
    }
    const { gates, plateT } = line.gateInfo;
    if (!gates.length) return -1;
    const last = line.len - 1;
    const inAt = (t, o) => t >= o && t <= o + last;
    for (const [t, c, colour] of gates) {
      // Only gates this step newly enters matter: a line already inside a
      // gate (as of the previous step) keeps it open.
      if (!inAt(t, to) || inAt(t, prev)) continue;
      // Another line is inside it, holding it open.
      if (any[c] > 0) continue;
      // Open if any plate of its colour is covered after the step.
      let covered = false;
      for (const pc of world.platesOf.get(colour) || []) {
        const ts = plateT.get(pc);
        const before = ts && ts.some((tt) => inAt(tt, from)) ? 1 : 0;
        const after = ts && ts.some((tt) => inAt(tt, to));
        if (after || any[pc] - before > 0) { covered = true; break; }
      }
      if (!covered) return c;
    }
    return -1;
  }

  /** Map of cell -> id of the line whose solid part is there (-1 if none). */
  function solidMap(n, lines, offsets, skip) {
    const occ = new Int16Array(n * n).fill(-1);
    lines.forEach((line, id) => {
      if (id === skip || offsets[id] < 0) return;
      for (let j = 0; j < line.len; j++) {
        if (!line.solid[j]) continue;
        const [x, y] = line.track[offsets[id] + j];
        if (inBounds(n, x, y)) occ[y * n + x] = id;
      }
    });
    return occ;
  }

  /**
   * First line hit by line `id`'s solid parts when it moves to offset `to`,
   * or -1. A path that bends back across itself can make a line hit itself.
   */
  function hitAt(n, line, occ, to, id) {
    let own = null;
    for (let j = 0; j < line.len; j++) {
      if (!line.solid[j]) continue;
      const [x, y] = line.track[to + j];
      if (!inBounds(n, x, y)) continue;
      const i = y * n + x;
      // occ may include this line's own cells (a shared map); those don't block.
      if (occ[i] !== -1 && occ[i] !== id) return occ[i];
      own = own || new Set();
      if (own.has(i)) return id;
      own.add(i);
    }
    return -1;
  }

  /**
   * How far line `id` can slide forward from where it is now.
   * Returns { max, exit, blocker }: the furthest offset it can reach, whether
   * it can slide all the way off, and which line stops it (or -1).
   */
  function reach(n, lines, offsets, id, occ, any) {
    const line = lines[id];
    const world = lines.world;
    occ = occ || solidMap(n, lines, offsets, id);
    if (world) any = any || anyMap(n, lines, offsets);
    let s = offsets[id];
    while (s < line.limit) {
      const blocker = hitAt(n, line, occ, s + 1, id);
      if (blocker !== -1) return { max: s, exit: false, blocker, gate: -1 };
      if (world) {
        const gate = gateBlock(n, line, offsets[id], s, s + 1, world, any);
        if (gate !== -1) return { max: s, exit: false, blocker: -1, gate };
      }
      s++;
    }
    return { max: s, exit: line.escapes, blocker: -1, gate: -1 };
  }

  /**
   * How far line `id` can slide back towards where it started.
   * Returns { min, blocker }: the lowest offset it can reach (0 is its start)
   * and which line stops it (or -1).
   */
  function reachBack(n, lines, offsets, id, occ, any) {
    const line = lines[id];
    const world = lines.world;
    occ = occ || solidMap(n, lines, offsets, id);
    if (world) any = any || anyMap(n, lines, offsets);
    let s = offsets[id];
    while (s > 0) {
      const blocker = hitAt(n, line, occ, s - 1, id);
      if (blocker !== -1) return { min: s, blocker, gate: -1 };
      if (world) {
        const gate = gateBlock(n, line, offsets[id], s, s - 1, world, any);
        if (gate !== -1) return { min: s, blocker: -1, gate };
      }
      s--;
    }
    return { min: 0, blocker: -1, gate: -1 };
  }

  /**
   * Slides out every line that can leave, repeating until none can.
   * Taking a line off never blocks another, so this is always safe.
   * Returns the ids removed, in order.
   */
  /**
   * Quick exit check for a line whose track never crosses itself, with no
   * gates: its solid parts sweep every square from its first solid part
   * onwards, so it can leave exactly when none of those squares holds
   * another line's solid part. Same answer as stepping with reach().
   */
  function canExitQuick(n, line, offset, occ, id) {
    if (!line.escapes) return false;
    if (line.firstSolid < 0) return true;
    const track = line.track;
    for (let t = offset + line.firstSolid; t < track.length; t++) {
      const [x, y] = track[t];
      if (x < 0 || y < 0 || x >= n || y >= n) continue;
      const o = occ[y * n + x];
      if (o !== -1 && o !== id) return false;
    }
    return true;
  }

  /** Square -> ids of lines whose track passes it (cached on the lines array). */
  function trackIndex(n, lines) {
    if (lines.trackIndex) return lines.trackIndex;
    const index = new Map();
    lines.forEach((line, id) => {
      for (const [x, y] of line.track) {
        if (!inBounds(n, x, y)) continue;
        const c = y * n + x;
        if (!index.has(c)) index.set(c, []);
        index.get(c).push(id);
      }
    });
    lines.trackIndex = index;
    return index;
  }

  function clearFree(n, lines, offsets, occ, canTake) {
    // One map shared by every line (solid parts never overlap), updated as
    // lines leave, instead of rebuilding it for each line checked.
    occ = occ || solidMap(n, lines, offsets, -1);
    if (!lines.world && !canTake) {
      // Fast path: check each line once, and after a line leaves, re-check
      // only lines whose tracks pass the squares it freed. Lines whose path
      // crosses itself use the full step-by-step check.
      const index = trackIndex(n, lines);
      const queued = new Uint8Array(lines.length);
      const queue = [];
      for (let id = 0; id < lines.length; id++) if (offsets[id] >= 0) { queue.push(id); queued[id] = 1; }
      const removed = [];
      while (queue.length) {
        const id = queue.pop();
        queued[id] = 0;
        if (offsets[id] < 0) continue;
        const free = lines[id].simple ? canExitQuick(n, lines[id], offsets[id], occ, id) : reach(n, lines, offsets, id, occ).exit;
        if (!free) continue;
        const line = lines[id];
        for (let j = 0; j < line.len; j++) {
          const [x, y] = line.track[offsets[id] + j];
          if (!inBounds(n, x, y)) continue;
          const c = y * n + x;
          if (occ[c] === id) occ[c] = -1;
          for (const k of index.get(c) || []) if (k !== id && offsets[k] >= 0 && !queued[k]) { queued[k] = 1; queue.push(k); }
        }
        offsets[id] = -1;
        removed.push(id);
      }
      return removed;
    }
    // With gates, plates depend on every segment, so keep a count map too,
    // updated the same way.
    const any = lines.world ? anyMap(n, lines, offsets) : undefined;
    const removed = [];
    let changed = true;
    while (changed) {
      changed = false;
      for (let id = 0; id < lines.length; id++) {
        if (offsets[id] < 0 || (canTake && !canTake(id, offsets)) || !reach(n, lines, offsets, id, occ, any).exit) continue;
        const line = lines[id];
        for (let j = 0; j < line.len; j++) {
          const [x, y] = line.track[offsets[id] + j];
          if (!inBounds(n, x, y)) continue;
          if (occ[y * n + x] === id) occ[y * n + x] = -1;
          if (any) any[y * n + x]--;
        }
        offsets[id] = -1;
        removed.push(id);
        changed = true;
      }
    }
    return removed;
  }

  const TURN = [1, 3, 0, 2]; // shape index after one clockwise turn: UL -> UR -> DR -> DL -> UL
  const SHAPE_LIST = [[0, 3], [0, 1], [2, 3], [2, 1]];
  const shapeOf = (a, b) => SHAPE_LIST.findIndex(([p, q]) => (p === a && q === b) || (p === b && q === a));

  /** The reflectors after turning reflector `k` one step clockwise. */
  function turnMirror(mirrors, k) {
    if (hex) return mirrors.map((m, i) => (i === k ? [m[0], m[1], (m[2] + 1) % 6, (m[3] + 1) % 6] : m));
    return mirrors.map((m, i) => (i === k ? [m[0], m[1], ...SHAPE_LIST[TURN[shapeOf(m[2], m[3])]]] : m));
  }

  /**
   * True if reflector `k` may turn: no line is on it, and no line still on the
   * board has gone through it.
   */
  function canTurn(n, lines, offsets, mirror) {
    const cell = mirror[1] * n + mirror[0];
    for (let id = 0; id < lines.length; id++) {
      const o = offsets[id];
      if (o < 0) continue;
      const line = lines[id];
      // Reflectors are only ever on the track beyond the line's starting
      // body. If one is at or behind the head, the line is on it or has
      // gone through it.
      const head = Math.min(o + line.len - 1, line.track.length - 1);
      for (let t = line.len; t <= head; t++) {
        const [x, y] = line.track[t];
        if (y * n + x === cell) return false;
      }
    }
    return true;
  }

  /**
   * Finds the fewest moves to clear a level. Every line needs one move to
   * leave, so the search is over partial slides (forward or back) of lines
   * that are stuck, with free lines always taken off straight away.
   *
   * `start` gives each line's offset to search from (-1 for lines already
   * gone); by default every line is where the level starts it.
   *
   * Returns { solvable, par, partialMoves, path, states } where par counts
   * every move still needed and path lists them as { line, to } (to = -1
   * means it leaves the board).
   */
  /** A copy of `occ` with line `id` moved from offset `from` to `to` (solid parts only). */
  function movedMap(n, line, occ, id, from, to) {
    const out = occ.slice();
    for (let j = 0; j < line.len; j++) {
      if (!line.solid[j]) continue;
      const [x, y] = line.track[from + j];
      if (inBounds(n, x, y) && out[y * n + x] === id) out[y * n + x] = -1;
    }
    for (let j = 0; j < line.len; j++) {
      if (!line.solid[j]) continue;
      const [x, y] = line.track[to + j];
      if (inBounds(n, x, y)) out[y * n + x] = id;
    }
    return out;
  }

  function solve(n, arrows, opts = {}) {
    if (opts.twins && opts.twins.length) return solveTwins(n, arrows, opts);
    if (opts.rotatable || opts.gates) return solveWorld(n, arrows, opts);
    const { maxStates = 200000, mirrors = [], start: from } = opts;
    const map = mirrorMap(n, mirrors);
    const lines = arrows.map((a) => buildLine(n, a, map));
    const start = from ? from.slice() : lines.map(() => 0);
    const remaining = start.filter((o) => o >= 0).length;
    const startExits = clearFree(n, lines, start);
    const seen = new Map([[start.join(','), null]]);
    let frontier = [start];
    let depth = 0;

    const pathTo = (key) => {
      const steps = [];
      for (let s = seen.get(key); s; s = seen.get(s.prev)) steps.unshift(s);
      const path = startExits.map((id) => ({ line: id, to: -1 }));
      for (const s of steps) {
        path.push({ line: s.line, to: s.to });
        for (const id of s.exits) path.push({ line: id, to: -1 });
      }
      return path;
    };

    while (frontier.length > 0) {
      const next = [];
      for (const offsets of frontier) {
        if (offsets.every((o) => o < 0)) {
          return { solvable: true, par: remaining + depth, partialMoves: depth, path: pathTo(offsets.join(',')), states: seen.size };
        }
        const key = offsets.join(',');
        const occ = solidMap(n, lines, offsets, -1);
        for (let id = 0; id < lines.length; id++) {
          if (offsets[id] < 0) continue;
          // A line never stops with its head past the edge (in the game it
          // swims right off).
          const hi = Math.min(reach(n, lines, offsets, id, occ).max, lines[id].ray.length);
          const lo = reachBack(n, lines, offsets, id, occ).min;
          for (let s = lo; s <= hi; s++) {
            if (s === offsets[id]) continue;
            const o = offsets.slice();
            o[id] = s;
            // Start from this position's map with just the moved line updated.
            const exits = clearFree(n, lines, o, movedMap(n, lines[id], occ, id, offsets[id], s));
            const k = o.join(',');
            if (seen.has(k)) continue;
            if (seen.size > maxStates) return { solvable: false, gaveUp: true, states: seen.size };
            seen.set(k, { prev: key, line: id, to: s, exits });
            next.push(o);
          }
        }
        if (seen.size > maxStates) return { solvable: false, gaveUp: true, states: seen.size };
      }
      frontier = next;
      depth++;
    }
    return { solvable: false, states: seen.size };
  }

  // ---------------------------------------------------------------------------
  // Twin eels
  // ---------------------------------------------------------------------------
  //
  // Twins are pairs of lines that always move together: slide one and its twin
  // slides the same number of squares along its own track, at the same time.
  // If either is blocked, neither moves. Once one twin has left the board the
  // other is an ordinary line again.

  /** Each line's twin (or -1), from pairs [[a, b], ...]. */
  function twinMap(count, twins = []) {
    const t = new Array(count).fill(-1);
    for (const [a, b] of twins) { t[a] = b; t[b] = a; }
    return t;
  }

  /** The twin of line `id` if both are still on the board, else -1. */
  function activeTwin(twin, offsets, id) {
    const t = twin[id];
    return t >= 0 && offsets[t] >= 0 && offsets[id] >= 0 ? t : -1;
  }

  /**
   * How far twins a and b can slide together from where they are now. Every
   * step moves both one square; a step is blocked if either would hit another
   * line's solid part, the other twin, or itself. Sliding forward also stops
   * the moment either twin is fully off the board (it has left; the other
   * stays where it got to).
   * Returns { fwd, back, out: [a leaves, b leaves] at the full forward slide,
   * blocker (forward), backBlocker }.
   */
  function twinReach(n, lines, offsets, a, b, occ) {
    const la = lines[a], lb = lines[b];
    const world = lines.world;
    // With gates: every other line's segments (for plates and gates held open).
    let others = null;
    if (world) {
      others = anyMap(n, lines, offsets);
      for (const [id, line] of [[a, la], [b, lb]]) {
        for (let j = 0; j < line.len; j++) {
          const [x, y] = line.track[offsets[id] + j];
          if (inBounds(n, x, y)) others[y * n + x]--;
        }
      }
    }
    // A closed gate that `line` would newly enter going prevO -> toO, while its
    // twin goes to otherTo at the same time (the twin can hold a gate open, or
    // press a plate that opens it). Returns the gate's cell, or -1.
    const gateFor = (line, prevO, toO, other, otherTo) => {
      for (const [t, c, colour] of lineGates(n, line, world)) {
        if (!(t >= toO && t < toO + line.len) || (t >= prevO && t < prevO + line.len)) continue;
        if (others[c] > 0 || onCell(other, otherTo, c)) continue;
        let open = false;
        for (const pc of world.platesOf.get(colour) || []) {
          if (others[pc] > 0 || onCell(line, toO, pc) || onCell(other, otherTo, pc)) { open = true; break; }
        }
        if (!open) return c;
      }
      return -1;
    };
    occ = (occ || solidMap(n, lines, offsets, -1)).slice();
    for (const [id, line] of [[a, la], [b, lb]]) {
      for (let j = 0; j < line.len; j++) {
        const [x, y] = line.track[offsets[id] + j];
        if (inBounds(n, x, y) && occ[y * n + x] === id) occ[y * n + x] = -1;
      }
    }
    // Blocked at offsets (sa, sb)? Returns the line hit, or -1.
    const blockedAt = (sa, sb) => {
      const hitA = hitAt(n, la, occ, sa, a);
      if (hitA !== -1) return hitA;
      const hitB = hitAt(n, lb, occ, sb, b);
      if (hitB !== -1) return hitB;
      const cells = new Set();
      for (let j = 0; j < la.len; j++) {
        if (!la.solid[j]) continue;
        const [x, y] = la.track[sa + j];
        if (inBounds(n, x, y)) cells.add(y * n + x);
      }
      for (let j = 0; j < lb.len; j++) {
        if (!lb.solid[j]) continue;
        const [x, y] = lb.track[sb + j];
        if (inBounds(n, x, y) && cells.has(y * n + x)) return b;
      }
      return -1;
    };
    const gateAt = (pa, pb, na, nb) => {
      if (!world) return -1;
      const g = gateFor(la, pa, na, lb, nb);
      return g !== -1 ? g : gateFor(lb, pb, nb, la, na);
    };
    const sa = offsets[a], sb = offsets[b];
    let fwd = 0, blocker = -1, gate = -1;
    for (;;) {
      const na = sa + fwd + 1, nb = sb + fwd + 1;
      if (na > la.limit || nb > lb.limit) break;
      const hit = blockedAt(na, nb);
      if (hit !== -1) { blocker = hit; break; }
      const g = gateAt(na - 1, nb - 1, na, nb);
      if (g !== -1) { gate = g; break; }
      fwd++;
      if (na === la.exitAt || nb === lb.exitAt) break;
    }
    let back = 0, backBlocker = -1, backGate = -1;
    while (sa - back - 1 >= 0 && sb - back - 1 >= 0) {
      const pa = sa - back - 1, pb = sb - back - 1;
      const hit = blockedAt(pa, pb);
      if (hit !== -1) { backBlocker = hit; break; }
      const g = gateAt(pa + 1, pb + 1, pa, pb);
      if (g !== -1) { backGate = g; break; }
      back++;
    }
    return { fwd, back, out: [sa + fwd === la.exitAt, sb + fwd === lb.exitAt], blocker, backBlocker, gate, backGate };
  }

  /** Track positions of each square a line's track passes (cached on the line). */
  function cellTimes(n, line) {
    if (!line.cellT) {
      line.cellT = new Map();
      line.track.forEach(([x, y], t) => {
        if (!inBounds(n, x, y)) return;
        const c = y * n + x;
        if (!line.cellT.has(c)) line.cellT.set(c, []);
        line.cellT.get(c).push(t);
      });
      line.cellN = n;
    }
    return line.cellT;
  }
  /** True if `line` at offset `o` has any segment on square `cell`. */
  function onCell(line, o, cell) {
    const ts = line.cellT && line.cellT.get(cell);
    if (!ts) return false;
    for (const t of ts) if (t >= o && t < o + line.len) return true;
    return false;
  }
  /** Gates along a line's track: [track position, cell, colour] (cached). */
  function lineGates(n, line, world) {
    if (!line.twinGates || line.twinGates.world !== world) {
      cellTimes(n, line);
      const list = [];
      line.track.forEach(([x, y], t) => {
        if (!inBounds(n, x, y)) return;
        const c = y * n + x;
        if (world.gateAt.has(c)) list.push([t, c, world.gateAt.get(c)]);
      });
      line.twinGates = { world, list };
    }
    return line.twinGates.list;
  }

  /**
   * Moves twins a and b together by `delta` squares (which must be within
   * twinReach), in place. A twin that ends fully off the board has left (-1).
   */
  function moveTwins(lines, offsets, a, b, delta) {
    for (const id of [a, b]) {
      offsets[id] += delta;
      if (offsets[id] >= lines[id].exitAt) offsets[id] = -1;
    }
  }

  /**
   * Solver for levels with twin eels, on any board: see-through parts, fixed
   * or turning reflectors, gates and plates. Every slide, exit or turn is one
   * move; a slide of a twin moves both. Lines with no twin on the board leave
   * as soon as they can (each costs the one move it must cost anyway), unless
   * they sit on a plate or in a gate (taking those off could shut a gate, so
   * the search decides). Finds the fewest moves, as par.
   * Path items are { line, to } (`to` is where that line ends, -1 = it left;
   * a twin's twin moves by the same amount) or { turn: k }.
   * With `slides: false`, lines without a twin only ever leave (no partial
   * slides): far quicker on big boards with no see-through parts, where a
   * partial slide of a single line is very rarely any use. `noTurns` leaves
   * the reflectors as they are.
   */
  function solveTwins(n, arrows, { twins = [], maxStates = 200000, mirrors = [], rotatable = false, gates = [], plates = [], start: from, startMirrors, slides = true, noTurns = false } = {}) {
    const world = makeWorld(n, gates, plates);
    const shapes = (ms) => ms.map((m) => `${m[2]}${m[3]}`).join('');
    const cache = new Map();
    const linesFor = (ms, key = shapes(ms)) => {
      let lines = cache.get(key);
      if (!lines) {
        const map = mirrorMap(n, ms);
        lines = arrows.map((a) => buildLine(n, a, map));
        lines.world = world;
        cache.set(key, lines);
      }
      return lines;
    };
    const twin = twinMap(arrows.length, twins);
    // Gate and plate squares: a line on one isn't taken off automatically.
    const special = world ? new Set([...gates, ...plates].map(([x, y]) => y * n + x)) : null;
    const takeable = (lines, o, id) => {
      if (!special) return true;
      const line = lines[id];
      for (let j = 0; j < line.len; j++) {
        const [x, y] = line.track[o[id] + j];
        if (inBounds(n, x, y) && special.has(y * n + x)) return false;
      }
      return true;
    };
    // Take off every line that can leave and has no twin on the board.
    const settle = (lines, o) => {
      const out = [];
      if (world) {
        let changed = true;
        while (changed) {
          changed = false;
          const occ = solidMap(n, lines, o, -1);
          const any = anyMap(n, lines, o);
          for (let id = 0; id < lines.length; id++) {
            if (o[id] < 0 || activeTwin(twin, o, id) >= 0 || !takeable(lines, o, id)) continue;
            if (!reach(n, lines, o, id, occ, any).exit) continue;
            o[id] = -1;
            out.push(id);
            changed = true;
            break;
          }
        }
        return out;
      }
      const occ = solidMap(n, lines, o, -1);
      let changed = true;
      while (changed) {
        changed = false;
        for (let id = 0; id < lines.length; id++) {
          if (o[id] < 0 || activeTwin(twin, o, id) >= 0) continue;
          const line = lines[id];
          const free = line.simple ? canExitQuick(n, line, o[id], occ, id) : reach(n, lines, o, id, occ).exit;
          if (!free) continue;
          // Gone: clear its squares from the shared map.
          for (let j = 0; j < line.len; j++) {
            const [x, y] = line.track[o[id] + j];
            if (inBounds(n, x, y) && occ[y * n + x] === id) occ[y * n + x] = -1;
          }
          o[id] = -1;
          out.push(id);
          changed = true;
        }
      }
      return out;
    };
    const ms0 = (startMirrors || mirrors).map((m) => m.slice());
    const start = from ? from.slice() : arrows.map(() => 0);
    const startExits = settle(linesFor(ms0), start);
    const keyOf = (o, ms) => o.join(',') + '|' + shapes(ms);
    const startKey = keyOf(start, ms0);
    const best = new Map([[startKey, startExits.length]]);
    const prev = new Map([[startKey, null]]);
    const state = new Map([[startKey, { o: start, ms: ms0 }]]);
    const buckets = [];
    buckets[startExits.length] = [startKey];
    const pathTo = (key) => {
      const steps = [];
      for (let s = prev.get(key); s; s = prev.get(s.prev)) steps.unshift(s);
      const path = startExits.map((id) => ({ line: id, to: -1 }));
      for (const s of steps) {
        path.push(s.move);
        for (const id of s.exits) path.push({ line: id, to: -1 });
      }
      return path;
    };
    for (let cost = 0; cost < buckets.length; cost++) {
      for (const key of buckets[cost] || []) {
        if (best.get(key) !== cost) continue;
        const { o, ms } = state.get(key);
        if (o.every((v) => v < 0)) {
          const path = pathTo(key);
          return {
            solvable: true, par: cost, path, states: best.size,
            partialMoves: path.filter((p) => p.turn === undefined && p.to >= 0).length,
            turns: path.filter((p) => p.turn !== undefined).length,
          };
        }
        const lines = linesFor(ms);
        const occ = solidMap(n, lines, o, -1);
        const any = world ? anyMap(n, lines, o) : undefined;
        const tryState = (next, nextMs, move) => {
          const exits = settle(linesFor(nextMs), next);
          const k = keyOf(next, nextMs);
          const c = cost + 1 + exits.length;
          if (best.has(k) && best.get(k) <= c) return;
          best.set(k, c);
          prev.set(k, { prev: key, move, exits });
          state.set(k, { o: next, ms: nextMs });
          (buckets[c] = buckets[c] || []).push(k);
        };
        for (let id = 0; id < lines.length; id++) {
          if (o[id] < 0) continue;
          const t = activeTwin(twin, o, id);
          if (t >= 0) {
            if (t < id) continue; // each pair once, moved by its first line
            const r = twinReach(n, lines, o, id, t, occ);
            for (let d = -r.back; d <= r.fwd; d++) {
              if (d === 0) continue;
              const next = o.slice();
              moveTwins(lines, next, id, t, d);
              tryState(next, ms, { line: id, to: next[id] });
            }
            continue;
          }
          const r = reach(n, lines, o, id, occ, any);
          // A free line on a plate or in a gate: leaving is a choice.
          if (r.exit && world && !takeable(lines, o, id)) {
            const next = o.slice();
            next[id] = -1;
            tryState(next, ms, { line: id, to: -1 });
          }
          if (!slides && !world) continue;
          const lo = reachBack(n, lines, o, id, occ, any).min;
          // As in the game: a single line never stops with its head past the
          // edge (dragged that far, it swims right off).
          const hi = Math.min(r.max, lines[id].ray.length);
          for (let s = lo; s <= hi; s++) {
            if (s === o[id] || s >= lines[id].exitAt) continue;
            // Without slides, singles only shuffle when gates are involved.
            if (!slides && !special) continue;
            const next = o.slice();
            next[id] = s;
            tryState(next, ms, { line: id, to: s });
          }
        }
        if (rotatable && !noTurns) {
          ms.forEach((m, k) => {
            if (!canTurn(n, lines, o, m)) return;
            tryState(o.slice(), turnMirror(ms, k), { turn: k });
          });
        }
        if (best.size > maxStates) return { solvable: false, gaveUp: true, states: best.size };
      }
    }
    return { solvable: false, states: best.size };
  }

  /**
   * Solver for levels with rotating reflectors and/or gates. A state is every
   * line's offset plus every reflector's shape. Moves are slides (to any
   * reachable offset) and single clockwise turns of a reflector. Free lines
   * are taken off straight away. With `turnCost`/`slideCost` it finds the
   * cheapest solution under those costs (e.g. turnCost 1, slideCost 0 gives
   * the fewest turns needed); by default every move costs 1.
   *
   * Returns { solvable, par, turns, partialMoves, path, states } where path
   * items are { line, to } or { turn: k }.
   */
  function solveWorld(n, arrows, { maxStates = 200000, mirrors = [], rotatable = false, gates = [], plates = [], start: from, startMirrors, turnCost = 1, slideCost = 1, noTurns = false, slides = true } = {}) {
    const world = makeWorld(n, gates, plates);
    const cache = new Map();
    const lineMemo = new Map();
    const linesFor = (ms) => {
      // Line paths for each reflector arrangement, keeping only the most
      // recently used ones: a big board can visit thousands of arrangements,
      // and a full copy of every line for each would not fit in memory.
      const key = ms.map((m) => shapeOf(m[2], m[3])).join('');
      let lines = cache.get(key);
      if (lines) {
        cache.delete(key);
      } else {
        // Each line's path only depends on the reflectors it passes, so
        // reuse a line built earlier when those are the same (most lines
        // never touch a reflector, so they are built once).
        const map = mirrorMap(n, ms);
        lines = arrows.map((a, id) => {
          const trace = tracePath(n, a.cells[0][0], a.cells[0][1], a.dir, map);
          let sig = id + ':';
          for (const [x, y] of trace.cells) { const m = map.get(y * n + x); if (m) sig += `${x},${y},${m[0]}${m[1]};`; }
          let line = lineMemo.get(sig);
          if (!line) {
            line = buildLine(n, a, map);
            if (lineMemo.size > 20000) lineMemo.clear();
            lineMemo.set(sig, line);
          }
          return line;
        });
        lines.world = world;
        if (cache.size >= 64) cache.delete(cache.keys().next().value);
      }
      cache.set(key, lines);
      return lines;
    };
    const shapeKey = (ms) => ms.map((m) => shapeOf(m[2], m[3])).join('');
    const startMs = (startMirrors || mirrors).map((m) => m.slice());
    const offsets0 = from ? from.slice() : arrows.map(() => 0);
    // Taking a free line off is always safe without gates. With gates it is
    // only safe if the line isn't on a plate or inside a gate (leaving could
    // close a gate); otherwise leaving is a move like any other.
    const special = world ? new Set([...world.gateAt.keys(), ...[].concat(...world.platesOf.values())]) : null;
    const safeToTake = (lines) => (id, offsets) => {
      if (!special) return true;
      const line = lines[id];
      for (let j = 0; j < line.len; j++) {
        const [x, y] = line.track[offsets[id] + j];
        if (inBounds(n, x, y) && special.has(y * n + x)) return false;
      }
      return true;
    };
    const take = (lines, o, occ) => clearFree(n, lines, o, occ, special ? safeToTake(lines) : undefined);
    const firstExits = take(linesFor(startMs), offsets0);
    const keyOf = (o, ms) => o.join(',') + '|' + shapeKey(ms);

    // 0-1 / small-integer cost search with buckets (costs are 0 or 1).
    const best = new Map();
    const startKey = keyOf(offsets0, startMs);
    best.set(startKey, { cost: 0, prev: null, move: null, exits: firstExits, o: offsets0, ms: startMs, turns: 0, moves: 0 });
    let buckets = [[startKey]];
    for (let cost = 0; cost < buckets.length; cost++) {
      const bucket = buckets[cost] || [];
      for (let bi = 0; bi < bucket.length; bi++) {
        const key = bucket[bi];
        const node = best.get(key);
        if (node.cost !== cost || node.done) continue;
        node.done = true;
        const { o: offsets, ms } = node;
        if (offsets.every((v) => v < 0)) {
          const path = [];
          for (let k = key; k; k = best.get(k).prev) {
            const nd = best.get(k);
            const step = [];
            if (nd.move) step.push(nd.move);
            for (const id of nd.exits) step.push({ line: id, to: -1 });
            path.unshift(...step);
          }
          const partial = path.filter((p) => p.to !== undefined && p.to >= 0).length;
          return { solvable: true, par: path.length, turns: node.turns, partialMoves: partial, path, states: best.size, cost };
        }
        const lines = linesFor(ms);
        const occ = solidMap(n, lines, offsets, -1);
        const any = world ? anyMap(n, lines, offsets) : undefined;
        // Every line leaves exactly once however it happens, so leaving costs
        // nothing extra in the search; only slides and turns are counted.
        const push = (o2, ms2, move, isTurn, isExit, occ2) => {
          const lines2 = isTurn ? linesFor(ms2) : lines;
          const exits = take(lines2, o2, occ2);
          const k2 = keyOf(o2, ms2);
          const c2 = cost + (isExit ? 0 : isTurn ? turnCost : slideCost);
          const old = best.get(k2);
          if (old && old.cost <= c2) return;
          if (best.size > maxStates) return;
          best.set(k2, { cost: c2, prev: key, move, exits, o: o2, ms: ms2, turns: node.turns + (isTurn ? 1 : 0), moves: node.moves + 1 });
          (buckets[c2] = buckets[c2] || []).push(k2);
        };
        for (let id = 0; id < lines.length; id++) {
          if (offsets[id] < 0) continue;
          const r = reach(n, lines, offsets, id, occ, any);
          const lo = reachBack(n, lines, offsets, id, occ, any).min;
          // As in the game, a line never stops with its head past the edge
          // (dragged that far, it swims right off).
          const hi = Math.min(r.max, lines[id].ray.length);
          // With slides: false only turns and lines leaving are searched (a
          // much smaller search, used on big boards; it can only overcount).
          for (let s2 = lo; slides && s2 <= hi; s2++) {
            if (s2 === offsets[id]) continue;
            const o2 = offsets.slice();
            o2[id] = s2;
            push(o2, ms, { line: id, to: s2 }, false, false, world ? undefined : movedMap(n, lines[id], occ, id, offsets[id], s2));
          }
          if (r.exit) {
            // A line that wasn't safe to take off automatically leaves as a move.
            const o2 = offsets.slice();
            o2[id] = -1;
            push(o2, ms, { line: id, to: -1 }, false, true);
          }
        }
        if (rotatable && !noTurns) {
          for (let k = 0; k < ms.length; k++) {
            if (!canTurn(n, lines, offsets, ms[k])) continue;
            push(offsets.slice(), turnMirror(ms, k), { turn: k }, true);
          }
        }
        if (best.size > maxStates) return { solvable: false, gaveUp: true, states: best.size };
      }
    }
    return { solvable: false, states: best.size };
  }

  /**
   * Quick way forward for turning-reflector levels (used for hints): a
   * depth-first search over reflector turns, taking free lines off after
   * each turn and trying the turns that free the most lines first. It finds
   * *a* way to clear the board (not the shortest), usually in a fraction of
   * a second on big boards. Returns { k, taps } for the first reflector to
   * turn and how many taps, or null if none was found within `maxNodes`.
   */
  function findTurnWay(n, arrows, { mirrors, start, maxNodes = 300 }) {
    const memo = new Map();
    const linesFor = (ms) => {
      const map = mirrorMap(n, ms);
      return arrows.map((a, id) => {
        const trace = tracePath(n, a.cells[0][0], a.cells[0][1], a.dir, map);
        let sig = id + ':';
        for (const [x, y] of trace.cells) { const m = map.get(y * n + x); if (m) sig += `${x},${y},${m[0]}${m[1]};`; }
        let line = memo.get(sig);
        if (!line) { line = buildLine(n, a, map); memo.set(sig, line); }
        return line;
      });
    };
    const seen = new Set();
    let nodes = 0;
    const dfs = (ms, offsets) => {
      if (offsets.every((o) => o < 0)) return [];
      if (++nodes > maxNodes) return null;
      const key = offsets.join(',') + '|' + ms.map((m) => shapeOf(m[2], m[3])).join('');
      if (seen.has(key)) return null;
      seen.add(key);
      const lines = linesFor(ms);
      const options = [];
      for (let k = 0; k < ms.length; k++) {
        if (!canTurn(n, lines, offsets, ms[k])) continue;
        let m2 = ms;
        for (let taps = 1; taps <= 3; taps++) {
          m2 = turnMirror(m2, k);
          const o2 = offsets.slice();
          const freed = clearFree(n, linesFor(m2), o2).length;
          options.push({ k, taps, ms: m2, o: o2, freed });
        }
      }
      options.sort((a, b) => b.freed - a.freed || a.taps - b.taps);
      for (const opt of options) {
        if (opt.freed === 0 && options[0].freed > 0) break;
        const rest = dfs(opt.ms, opt.o);
        if (rest) return [{ k: opt.k, taps: opt.taps }, ...rest];
        if (nodes > maxNodes) return null;
      }
      return null;
    };
    const o0 = start.slice();
    clearFree(n, linesFor(mirrors), o0);
    const way = dfs(mirrors, o0);
    return way && way.length ? way[0] : null;
  }

  /**
   * Plays a list of moves ({ line, to } or { turn: k }) by the game's rules
   * and checks every move is allowed and the board ends up clear. Used to
   * prove a level can be solved without a search. Returns true or false.
   */
  function playPath(n, arrows, { mirrors = [], rotatable = false, gates = [], plates = [], twins = [] }, path, { state = false } = {}) {
    const world = makeWorld(n, gates, plates);
    let ms = mirrors.map((m) => m.slice());
    const build = () => {
      const lines = arrows.map((a) => buildLine(n, a, mirrorMap(n, ms)));
      lines.world = world;
      return lines;
    };
    let lines = build();
    const offsets = arrows.map(() => 0);
    const twinOf = twinMap(arrows.length, twins);
    for (const step of path) {
      if (step.turn !== undefined) {
        if (!rotatable || !canTurn(n, lines, offsets, ms[step.turn])) return false;
        ms = turnMirror(ms, step.turn);
        lines = build();
        continue;
      }
      const id = step.line;
      if (offsets[id] < 0) return false;
      const t = activeTwin(twinOf, offsets, id);
      if (t >= 0) {
        // A twin: both slide by the same amount.
        const r = twinReach(n, lines, offsets, id, t);
        const delta = step.to === -1 ? lines[id].exitAt - offsets[id] : step.to - offsets[id];
        if (delta === 0 || delta < -r.back || delta > r.fwd) return false;
        moveTwins(lines, offsets, id, t, delta);
        if ((step.to === -1) !== (offsets[id] === -1)) return false;
        continue;
      }
      const r = reach(n, lines, offsets, id);
      if (step.to === -1) {
        if (!r.exit) return false;
        offsets[id] = -1;
      } else {
        const b = reachBack(n, lines, offsets, id);
        if (step.to < b.min || step.to > r.max) return false;
        // A single line can't stop with its head past the edge (in the game,
        // dragged that far it swims right off).
        if (step.to > lines[id].ray.length) return false;
        offsets[id] = step.to;
      }
    }
    // state: where everything ended up (for checking positions part way through).
    if (state) return { offsets, mirrors: ms };
    return offsets.every((o) => o < 0);
  }

  /** Moves as compact text ("t3" = turn reflector 3, "5:2" = line 5 to 2, "5:x" = line 5 out) and back. */
  const pathToText = (path) => path.map((p) => (p.turn !== undefined ? `t${p.turn}` : `${p.line}:${p.to < 0 ? 'x' : p.to}`)).join(' ');
  const pathFromText = (text) => text.split(' ').filter(Boolean).map((t) => (t[0] === 't' ? { turn: Number(t.slice(1)) } : { line: Number(t.split(':')[0]), to: t.split(':')[1] === 'x' ? -1 : Number(t.split(':')[1]) }));

  /** True if the level can be cleared by sliding lines straight out, with no partial slides. */
  function solvableWithWholeExits(n, arrows, mirrors = [], gates = [], plates = []) {
    const map = mirrorMap(n, mirrors);
    const lines = arrows.map((a) => buildLine(n, a, map));
    lines.world = makeWorld(n, gates, plates);
    const offsets = lines.map(() => 0);
    clearFree(n, lines, offsets);
    return offsets.every((o) => o < 0);
  }

  // ---------------------------------------------------------------------------
  // Compact level format
  // ---------------------------------------------------------------------------
  //
  //   "<size>|<par>|<line>,<line>,...|<reflectors>"
  //
  // size: base 36. Each line: head x and y (one character each: 0-9, a-z for
  // 0-35, then W X Y Z for 36-39, so boards up to 40x40), then one letter per
  // further cell for the step to it (U, R, D, L); a lowercase letter means
  // that cell is see-through. Reflectors: x, y and the shape (0-3) for each,
  // run together. A 10x10 level is about 150 characters.
  //
  // Optional sixth part, for levels with their own colours (picture and theme
  // levels): the colours as hex, separated by dots, then ';' and one base-36
  // digit per line giving its colour, e.g. "000000.d83a33;0110".

  const STEP = 'URDL';
  // Honeycomb steps: up-right, right, down-right, down-left, left, up-left.
  // A honeycomb level's size starts with '*' (e.g. "*7|..."; not a letter: sizes are base 36).
  const HEX_STEP = 'ABCDEF';
  const COORD = '0123456789abcdefghijklmnopqrstuvwxyzWXYZ';
  const enc1 = (v) => COORD[v];
  const dec1 = (ch) => COORD.indexOf(ch);
  const SHAPES = [[0, 3], [0, 1], [2, 3], [2, 1]];

  function encodeLevel({ size, par, lines, mirrors = [], extras = {}, colors = null, shape = 'square' }) {
    const isHex = shape === 'hex';
    const letters = isHex ? HEX_STEP : STEP;
    const enc = lines.map(({ cells, clear = [] }) => {
      let out = enc1(cells[0][0]) + enc1(cells[0][1]);
      for (let k = 1; k < cells.length; k++) {
        const d = dirBetween(cells[k - 1], cells[k], isHex);
        if (d < 0) throw new Error('Line cells are not neighbours');
        out += clear.includes(k) ? letters[d].toLowerCase() : letters[d];
      }
      return out;
    });
    // Reflectors: x y shape (square), or x y sideA sideB (honeycomb).
    const m = mirrors.map(([x, y, a, b]) => enc1(x) + enc1(y) + (isHex ? `${a}${b}` :
      SHAPES.findIndex(([p, q]) => (p === a && q === b) || (p === b && q === a)))).join('');
    // Extras: R = reflectors can be turned; G/P x y colour = gate / plate.
    let x = extras.rotatable ? 'R' : '';
    for (const [gx, gy, c] of extras.gates || []) x += 'G' + enc1(gx) + enc1(gy) + c;
    for (const [px, py, c] of extras.plates || []) x += 'P' + enc1(px) + enc1(py) + c;
    // T a b = lines a and b are twins (two base-36 digits each).
    for (const [a, b] of extras.twins || []) x += 'T' + a.toString(36).padStart(2, '0') + b.toString(36).padStart(2, '0');
    const c = colors ? `|${colors.palette.join('.')};${colors.lines.map((i) => i.toString(36)).join('')}` : '';
    return `${isHex ? '*' : ''}${size.toString(36)}|${par}|${enc.join(',')}|${m}` + (x || c ? `|${x}` : '') + c;
  }

  function decodeLevel(text) {
    const [sizeText, par, lineText, mirrorText, extraText = '', colorText = ''] = text.split('|');
    const isHex = sizeText[0] === '*';
    const size = isHex ? sizeText.slice(1) : sizeText;
    const letters = isHex ? HEX_STEP : STEP;
    const lines = lineText.split(',').map((t) => {
      const cells = [[dec1(t[0]), dec1(t[1])]];
      const clear = [];
      for (let k = 2; k < t.length; k++) {
        const ch = t[k];
        const [px, py] = cells[cells.length - 1];
        cells.push(step(px, py, letters.indexOf(ch.toUpperCase()), isHex));
        if (ch !== ch.toUpperCase()) clear.push(cells.length - 1);
      }
      // The head points on the way the body goes into it.
      const dir = dirBetween(cells[1], cells[0], isHex);
      return { cells, dir, clear };
    });
    const mirrors = [];
    const per = isHex ? 4 : 3;
    for (let i = 0; i + per - 1 < (mirrorText || '').length; i += per) {
      const [a, b] = isHex ? [Number(mirrorText[i + 2]), Number(mirrorText[i + 3])] : SHAPES[Number(mirrorText[i + 2])];
      mirrors.push([dec1(mirrorText[i]), dec1(mirrorText[i + 1]), a, b]);
    }
    const gates = [];
    const plates = [];
    const twins = [];
    for (let i = 0; i < extraText.length; i++) {
      const ch = extraText[i];
      if (ch === 'G' || ch === 'P') {
        (ch === 'G' ? gates : plates).push([dec1(extraText[i + 1]), dec1(extraText[i + 2]), Number(extraText[i + 3])]);
        i += 3;
      } else if (ch === 'T') {
        twins.push([parseInt(extraText.slice(i + 1, i + 3), 36), parseInt(extraText.slice(i + 3, i + 5), 36)]);
        i += 4;
      }
    }
    // The level's own colours, if it has them: palette (as #hex) and each line's colour.
    let colors = null;
    if (colorText) {
      const [pal, per] = colorText.split(';');
      colors = { palette: pal.split('.').map((h) => `#${h}`), lines: [...per].map((ch) => parseInt(ch, 36)) };
      lines.forEach((l, i) => { l.color = colors.palette[colors.lines[i]]; });
    }
    return { shape: isHex ? 'hex' : 'square', size: parseInt(size, 36), par: Number(par), lines, mirrors, rotatable: extraText.includes('R'), gates, plates, twins, colors };
  }

  /**
   * A quicker way through big boards (picture levels): solves one jam at a
   * time. Free lines leave, then a small search finds the fewest partial
   * slides that let at least one more line out, and so on. Not always the
   * shortest overall, but each jam is solved in the fewest slides, and it
   * handles boards far too big for solve(). `start` as for solve().
   * Returns { solvable, stages: [slides per jam], path, par } or
   * { solvable: false, gaveUp } if a jam can't be undone within `maxStates`.
   */
  function solveStaged(n, arrows, { mirrors = [], start: from, maxStates = 20000, maxStuck = Infinity } = {}) {
    const map = mirrorMap(n, mirrors);
    const lines = arrows.map((a) => buildLine(n, a, map));
    let offsets = from ? from.slice() : lines.map(() => 0);
    const path = clearFree(n, lines, offsets).map((id) => ({ line: id, to: -1 }));
    const stages = [];
    while (offsets.some((o) => o >= 0)) {
      if (offsets.filter((o) => o >= 0).length > maxStuck) return { solvable: false, gaveUp: true };
      const seen = new Map([[offsets.join(','), null]]);
      let frontier = [offsets];
      let found = null;
      while (frontier.length && !found) {
        const next = [];
        for (const o0 of frontier) {
          const occ = solidMap(n, lines, o0, -1);
          for (let id = 0; id < lines.length && !found; id++) {
            if (o0[id] < 0) continue;
            const hi = Math.min(reach(n, lines, o0, id, occ).max, lines[id].ray.length);
            const lo = reachBack(n, lines, o0, id, occ).min;
            for (let s = lo; s <= hi; s++) {
              if (s === o0[id]) continue;
              const o = o0.slice();
              o[id] = s;
              const k = o.join(',');
              if (seen.has(k)) continue;
              seen.set(k, { prev: o0.join(','), line: id, to: s });
              if (seen.size > maxStates) return { solvable: false, gaveUp: true };
              const after = o.slice();
              const exits = clearFree(n, lines, after);
              if (exits.length) { found = { key: k, after, exits }; break; }
              next.push(o);
            }
          }
          if (found) break;
        }
        frontier = next;
      }
      if (!found) return { solvable: false };
      const steps = [];
      for (let e = seen.get(found.key); e; e = seen.get(e.prev)) steps.unshift({ line: e.line, to: e.to });
      stages.push(steps.length);
      path.push(...steps, ...found.exits.map((id) => ({ line: id, to: -1 })));
      offsets = found.after;
    }
    return { solvable: true, stages, path, par: path.length, partialMoves: stages.reduce((a, b) => a + b, 0) };
  }

  root.ArrowRules = { setShape, getShape, dirCount, step, dirBetween, unitPos, boardExtent, cellAtUnit, twinMap, activeTwin, twinReach, moveTwins, solveTwins, encodeLevel, decodeLevel, findTurnWay, playPath, pathToText, pathFromText, makeWorld, anyMap, turnMirror, canTurn, solveWorld, DIRS, inBounds, rayCells, mirrorMap, tracePath, buildLine, solidMap, reach, reachBack, clearFree, solve, solveStaged, solvableWithWholeExits };
})(typeof window !== 'undefined' ? window : globalThis);
