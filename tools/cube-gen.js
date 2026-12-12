/*
 * 3D levels (proof of concept): N x N x N blocks packed full of eels. An eel
 * leaves head first, straight on the way its head points, once nothing is
 * left between its head and the outside of the block.
 *
 *   node tools/cube-gen.js      -> cube-levels.js: Easy, Medium, Hard, Insane,
 *                                  25 levels each (4-10, 8-15, 12-20, 16-25 wide)
 *
 * How: eels are laid in the order they'll be able to leave. A new eel's head
 * goes where its way out runs only over eels laid before it (which will have
 * gone by then): along each straight row of the block that's the outermost
 * free cell from that side, so the rows are tracked from both ends. The body
 * winds back from the head through free cells. Cells left over at the end
 * join the tail of a neighbouring eel, or pair up into a last short eel. The
 * level is then checked by playing it in that order.
 *
 * Level format (compact): { size, theme, palette, eels: "head:moves,..." ,
 * colors: "0123..." } where head is the head cell's index (x + y*n + z*n*n)
 * in base 36, and moves go from the head back to the tail, one letter per
 * step: R/L (+x/-x), U/D (+y/-y), F/B (+z/-z). The head points away from its
 * neck. Every eel is at least 3 cells long.
 * colors: one palette index per eel.
 */
'use strict';
const fs = require('fs');
const path = require('path');

const DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const LETTERS = 'RLUDFB';

// Colour themes (the daily puzzles' theme names), each six clearly different colours:
// every pair at least 30 apart (CIE76), all bright enough to show on the dark sea.
const THEMES = [
  ['Coral reef', ['ff6f61', 'ffd166', '06d6a0', '4cc9f0', 'c77dff', 'ffc8dd']],
  ['Deep blue', ['3a86ff', '00f5d4', 'ffbe0b', 'ff006e', 'e49aff', 'e0fbfc']],
  ['Kelp forest', ['9be564', '2fae6b', 'ffd60a', '00b4d8', 'f4a261', 'f1faee']],
  ['Sunset', ['ff4d6d', 'ff9f1c', 'fee440', '9b5de5', '00bbf9', 'ffc8dd']],
  ['Glow', ['39ff14', '00f5d4', 'f15bb5', 'fee440', '9b5de5', 'ff6d00']],
  ['Pearl', ['ffffff', 'ff8fab', '74c0fc', 'b197fc', 'ffd43b', '63e6be']],
  ['Lagoon', ['00f5d4', '1e96fc', 'ffd166', 'ef476f', 'b388eb', 'caffbf']],
  ['Ember', ['ff595e', 'ffca3a', '8ac926', '4cc9f0', 'c77dff', 'ff924c']],
  ['Jellyfish', ['c77dff', 'f72585', '4cc9f0', 'ffd6ff', '7bf1a8', 'ffbe0b']],
  ['Seafoam', ['98f5e1', '4ea8de', 'ffb4a2', 'c77dff', 'ffe66d', '70e000']],
];

function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

function generate(n, rand, minLen, maxLen) {
  const N3 = n * n * n;
  const step = [1, -1, n, -n, n * n, -n * n];
  const coord = (c, a) => (a === 0 ? c % n : a === 1 ? Math.floor(c / n) % n : Math.floor(c / (n * n)));
  const owner = new Int32Array(N3).fill(-1);
  const nb = (c) => {
    const out = [];
    for (let d = 0; d < 6; d++) {
      const a = d >> 1, k = coord(c, a) + DIRS[d][a];
      if (k >= 0 && k < n) out.push(c + step[d]);
    }
    return out;
  };
  const freeDeg = (c) => { let k = 0; for (const e of nb(c)) if (owner[e] < 0) k++; return k; };
  // Rows along each axis; for each row, the outermost free cell from each end.
  // rows[a][u*n+v] = [lo, hi] as positions along the axis.
  const rowStart = (a, r) => { const u = Math.floor(r / n), v = r % n; return a === 0 ? (u * n + v) * n : a === 1 ? u * n * n + v : u * n + v; };
  const stride = [1, n, n * n];
  const lo = [new Int16Array(n * n).fill(0), new Int16Array(n * n).fill(0), new Int16Array(n * n).fill(0)];
  const hi = [new Int16Array(n * n).fill(n - 1), new Int16Array(n * n).fill(n - 1), new Int16Array(n * n).fill(n - 1)];
  const eels = [];
  const banned = new Set(); // heads (cell*8+dir) whose eel couldn't reach 3 cells; cleared when an eel is placed
  for (;;) {
    // Candidate heads: per row and direction, the outermost free cell, if the cell behind it (its neck) is free.
    const cand = [];
    let wsum = 0;
    for (let a = 0; a < 3; a++) {
      for (let r = 0; r < n * n; r++) {
        const s0 = rowStart(a, r), st = stride[a];
        while (hi[a][r] >= 0 && owner[s0 + hi[a][r] * st] >= 0) hi[a][r]--;
        while (lo[a][r] < n && owner[s0 + lo[a][r] * st] >= 0) lo[a][r]++;
        if (hi[a][r] < 0) continue;
        // +axis: head at hi, neck at hi-1
        const h = hi[a][r];
        if (h - 1 >= 0 && owner[s0 + (h - 1) * st] < 0) { const w = Math.pow(1 + (n - 1 - h), 1.6); cand.push([s0 + h * st, s0 + (h - 1) * st, a * 2, w]); wsum += w; }
        const l = lo[a][r];
        if (l + 1 < n && owner[s0 + (l + 1) * st] < 0) { const w = Math.pow(1 + l, 1.6); cand.push([s0 + l * st, s0 + (l + 1) * st, a * 2 + 1, w]); wsum += w; }
      }
    }
    const okCand = cand.filter((c) => !banned.has(c[0] * 8 + c[2]));
    if (!okCand.length) break;
    cand.length = 0; wsum = 0;
    for (const c of okCand) { cand.push(c); wsum += c[3]; }
    // Prefer heads deep in the block (their way out crosses more eels): jams.
    let x = rand() * wsum, pick = cand[cand.length - 1];
    for (const c of cand) { x -= c[3]; if (x <= 0) { pick = c; break; } }
    const [h, neck, d] = pick;
    const k = eels.length;
    const cells = [h, neck];
    owner[h] = k; owner[neck] = k;
    const len = minLen + Math.floor(rand() * (maxLen - minLen + 1));
    while (cells.length < len) {
      const free = nb(cells[cells.length - 1]).filter((c) => owner[c] < 0);
      if (!free.length) break;
      let next, best = 9;
      for (const c of free) { const g = freeDeg(c); if (g < best) { best = g; next = c; } }
      // Fewest free neighbours first (always for a cell about to be cut off), so no cell is left stranded.
      if (best > 1 && rand() >= 0.7) next = free[Math.floor(rand() * free.length)];
      cells.push(next);
      owner[next] = k;
    }
    // Cells cut off by this eel (a pocket of one or two free cells): it takes
    // them onto its tail if it can; otherwise it's laid another way.
    let cutOff = false;
    if (cells.length >= 3) {
      for (let guard = 0; guard < 6 && !cutOff; guard++) {
        let pocket = null;
        for (const c of cells) {
          for (const f of nb(c)) {
            if (owner[f] >= 0) continue;
            const seen = [f];
            for (let q = 0; q < seen.length && seen.length < 3; q++) for (const g of nb(seen[q])) if (owner[g] < 0 && !seen.includes(g)) seen.push(g);
            if (seen.length < 3) { pocket = seen; break; }
          }
          if (pocket) break;
        }
        if (!pocket) break;
        const tail = cells[cells.length - 1];
        const first = pocket.find((f) => nb(tail).includes(f));
        if (first === undefined) { cutOff = true; break; }
        cells.push(first); owner[first] = k;
        const second = pocket.find((f) => f !== first);
        if (second !== undefined) { cells.push(second); owner[second] = k; }
      }
    }
    if (cells.length < 3 || cutOff) { // too short, or it strands cells: undo, and don't try this head again for now
      for (const c of cells) owner[c] = -1;
      banned.add(h * 8 + d);
      lo.forEach((arr, a) => arr.fill(0)); hi.forEach((arr) => arr.fill(n - 1)); // re-find the row ends
      continue;
    }
    banned.clear();
    eels.push({ cells, dir: d });
  }
  // Left-over cells: onto a neighbouring eel's tail, or (three or more together)
  // as one more eel, laid last. Every eel is at least 3 cells long.
  const tailOf = (k) => eels[k].cells[eels[k].cells.length - 1];
  const wayLaid = (hd, d) => {
    const a = d >> 1;
    for (let p = coord(hd, a) + DIRS[d][a], q = hd + step[d]; p >= 0 && p < n; p += DIRS[d][a], q += step[d]) if (owner[q] < 0) return false;
    return true;
  };
  for (let pass = 0; pass < 200; pass++) {
    let left = 0, moved = false;
    for (let c = 0; c < N3; c++) {
      if (owner[c] >= 0) continue;
      left++;
      const host = nb(c).map((e) => owner[e]).find((k) => k >= 0 && nb(tailOf(k)).includes(c));
      if (host !== undefined) { eels[host].cells.push(c); owner[c] = host; moved = true; continue; }
      // A new eel: head here or at a free neighbour, body on through free cells (3+).
      for (const nk of nb(c)) {
        if (owner[nk] >= 0) continue;
        const d = step.indexOf(c - nk);
        if (d < 0 || !wayLaid(c, d)) continue;
        const cells = [c, nk];
        const used = new Set(cells);
        for (;;) {
          const nx = nb(cells[cells.length - 1]).find((e) => owner[e] < 0 && !used.has(e));
          if (nx === undefined) break;
          cells.push(nx); used.add(nx);
        }
        if (cells.length < 3) continue;
        const k = eels.length;
        eels.push({ cells, dir: d });
        for (const e of cells) owner[e] = k;
        moved = true;
        break;
      }
    }
    if (!left) break;
    if (!moved) return null;
  }
  for (let c = 0; c < N3; c++) if (owner[c] < 0) return null;
  // Check: play it, in the order laid.
  const gone = new Uint8Array(eels.length);
  for (let k = 0; k < eels.length; k++) {
    const e = eels[k];
    const hd = e.cells[0], a = e.dir >> 1;
    for (let p = coord(hd, a) + DIRS[e.dir][a], q = hd + step[e.dir]; p >= 0 && p < n; p += DIRS[e.dir][a], q += step[e.dir]) {
      if (!gone[owner[q]] && owner[q] !== k) return null;
    }
    gone[k] = 1;
  }
  return { eels, owner };
}

/** Colours each eel from the palette so touching eels differ where possible. */
function colour(n, eels, owner, pal, rand) {
  const N3 = n * n * n;
  const near = eels.map(() => new Set());
  const step = [1, n, n * n];
  for (let c = 0; c < N3; c++) {
    const x = c % n, y = Math.floor(c / n) % n, z = Math.floor(c / (n * n));
    const nbrs = [x + 1 < n ? c + 1 : -1, y + 1 < n ? c + n : -1, z + 1 < n ? c + n * n : -1];
    for (const e of nbrs) if (e >= 0 && owner[e] !== owner[c]) { near[owner[c]].add(owner[e]); near[owner[e]].add(owner[c]); }
  }
  const col = new Array(eels.length).fill(-1);
  eels.forEach((_, i) => {
    const counts = pal.map((_, k) => [...near[i]].filter((j) => col[j] === k).length);
    const best = Math.min(...counts);
    const choices = counts.map((cnt, k) => (cnt === best ? k : -1)).filter((k) => k >= 0);
    col[i] = choices[Math.floor(rand() * choices.length)];
  });
  return col;
}

function encode(n, eels) {
  const step = [1, -1, n, -n, n * n, -n * n];
  return eels.map((e) => {
    let s = `${e.cells[0].toString(36)}:`;
    for (let j = 1; j < e.cells.length; j++) s += LETTERS[step.indexOf(e.cells[j] - e.cells[j - 1])];
    return s;
  }).join(',');
}

const TIERS = [['Easy', 4, 10], ['Medium', 8, 15], ['Hard', 12, 20], ['Insane', 16, 25]];
const out = { tiers: [] };
// Each level is saved as it's made (levels-3d/<tier>-<n>.json), so a run can stop
// and carry on; progress goes to levels-3d/progress.log.
const cacheDir = path.join(__dirname, '..', 'levels-3d');
fs.mkdirSync(cacheDir, { recursive: true });
const log = (line) => fs.appendFileSync(path.join(cacheDir, 'progress.log'), `${new Date().toISOString().slice(11, 19)} ${line}\n`);
TIERS.forEach(([name, from, to], ti) => {
  const levels = [];
  for (let i = 0; i < 25; i++) {
    const n = from + Math.floor((i * (to - from + 1)) / 25);
    const file = path.join(cacheDir, `${ti}-${String(i + 1).padStart(2, '0')}.json`);
    if (fs.existsSync(file)) { levels.push(JSON.parse(fs.readFileSync(file, 'utf8'))); continue; }
    const maxLen = Math.min(14, n + 3);
    const t0 = Date.now();
    let got = null, t = 1;
    for (; !got; t++) {
      if (t > 3000) throw new Error(`no ${n}x${n}x${n} level`);
      got = generate(n, rng(ti * 100000 + i * 1000 + t), 3, maxLen);
    }
    const [themeName, palette] = THEMES[(ti * 25 + i) % THEMES.length];
    const colors = colour(n, got.eels, got.owner, palette, rng(i + 7));
    const level = { size: n, theme: themeName, palette, eels: encode(n, got.eels), colors: colors.join('') };
    fs.writeFileSync(file, JSON.stringify(level));
    levels.push(level);
    log(`${name} ${i + 1}: ${n}^3, ${got.eels.length} eels, ${t - 1} tries, ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  }
  out.tiers.push({ name, levels });
  const sizes = levels.map((l) => l.size);
  const shortest = Math.min(...levels.map((l) => Math.min(...l.eels.split(',').map((e) => e.split(':')[1].length + 1))));
  console.log(`${name}: 25 levels, ${Math.min(...sizes)}-${Math.max(...sizes)} wide, ${levels.reduce((s, l) => s + l.eels.split(',').length, 0)} eels in all (shortest ${shortest} cells)`);
});

const file = path.join(__dirname, '..', 'cube-levels.js');
fs.writeFileSync(file, `// 3D levels (proof of concept), made by tools/cube-gen.js. Do not edit by hand.
// Format: see tools/cube-gen.js.
window.EelCubeLevels = ${JSON.stringify(out)};
`);
console.log(`wrote ${file} (${(fs.statSync(file).size / 1024).toFixed(0)} KB)`);
