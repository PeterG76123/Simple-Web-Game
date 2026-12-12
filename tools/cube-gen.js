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
 * neck. A baby eel (one cell) has no moves, just ">" and the way it points.
 * colors: one palette index per eel.
 */
'use strict';
const fs = require('fs');
const path = require('path');

const DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const LETTERS = 'RLUDFB';

// The same colour themes as the themed daily puzzles (tools/daily-make.js).
const THEMES = [
  ['Coral reef', ['ff6f61', 'ffb347', 'ff9ff3', 'ffd166', 'ff7aa2', 'f49b70']],
  ['Deep blue', ['5ef2ff', '4cc9f0', '4895ef', '7b9cff', 'a0c4ff', '56cfe1']],
  ['Kelp forest', ['9be564', '52b788', 'b5e48c', '74c69d', 'd9ed92', '2dd4bf']],
  ['Sunset', ['ff6b6b', 'ff9f1c', 'ffbf69', 'f15bb5', 'fee440', 'ff8fab']],
  ['Glow', ['39ff14', '00f5d4', 'f15bb5', 'fee440', '9b5de5', '00bbf9']],
  ['Pearl', ['f8f9fa', 'e0c3fc', 'bde0fe', 'ffc8dd', 'cdb4db', 'a2d2ff']],
  ['Lagoon', ['00f5d4', '00bbf9', '72efdd', '64dfdf', '80ffdb', '5390d9']],
  ['Ember', ['ff595e', 'ffca3a', 'ff924c', 'ff6392', 'f9844a', 'ffd6a5']],
  ['Jellyfish', ['c77dff', 'e0aaff', 'ff8fab', '9d4edd', 'f72585', 'b8c0ff']],
  ['Seafoam', ['b9fbc0', '98f5e1', '8eecf5', '90dbf4', 'a3c4f3', 'cfbaf0']],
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
    if (!cand.length) break;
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
      let next;
      if (rand() < 0.7) { // fewest free neighbours first, so no cell is left stranded
        let best = 9;
        for (const c of free) { const g = freeDeg(c); if (g < best) { best = g; next = c; } }
      } else next = free[Math.floor(rand() * free.length)];
      cells.push(next);
      owner[next] = k;
    }
    eels.push({ cells, dir: d });
  }
  // Left-over cells: onto a neighbouring eel's tail, or two at a time as a last eel.
  const tailOf = (k) => eels[k].cells[eels[k].cells.length - 1];
  for (let pass = 0; pass < 200; pass++) {
    let left = 0, moved = false;
    for (let c = 0; c < N3; c++) {
      if (owner[c] >= 0) continue;
      left++;
      const host = nb(c).map((e) => owner[e]).find((k) => k >= 0 && nb(tailOf(k)).includes(c));
      if (host !== undefined) { eels[host].cells.push(c); owner[c] = host; moved = true; continue; }
      // Pair with a free neighbour as a new eel, laid last: its way out must run over laid cells only.
      for (const c2 of nb(c)) {
        if (owner[c2] >= 0) continue;
        for (const [hd, nk] of [[c, c2], [c2, c]]) {
          const d = step.indexOf(hd - nk);
          if (d < 0) continue;
          const a = d >> 1;
          let ok = true;
          for (let p = coord(hd, a) + DIRS[d][a], q = hd + step[d]; p >= 0 && p < n; p += DIRS[d][a], q += step[d]) if (owner[q] < 0) { ok = false; break; }
          if (!ok) continue;
          const k = eels.length;
          eels.push({ cells: [hd, nk], dir: d });
          owner[hd] = k; owner[nk] = k; moved = true;
          break;
        }
        if (owner[c] >= 0) break;
      }
      if (owner[c] >= 0) continue;
      // Last resort: a baby eel, one cell (just a head), facing a laid way out.
      for (let d = 0; d < 6 && owner[c] < 0; d++) {
        const a = d >> 1;
        let ok = true;
        for (let p = coord(c, a) + DIRS[d][a], q = c + step[d]; p >= 0 && p < n; p += DIRS[d][a], q += step[d]) if (owner[q] < 0) { ok = false; break; }
        if (!ok) continue;
        const k = eels.length;
        eels.push({ cells: [c], dir: d });
        owner[c] = k; moved = true;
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
    if (e.cells.length === 1) return `${s}>${LETTERS[e.dir]}`; // a baby eel: just its way
    for (let j = 1; j < e.cells.length; j++) s += LETTERS[step.indexOf(e.cells[j] - e.cells[j - 1])];
    return s;
  }).join(',');
}

const TIERS = [['Easy', 4, 10], ['Medium', 8, 15], ['Hard', 12, 20], ['Insane', 16, 25]];
const out = { tiers: [] };
let themeIdx = 0;
TIERS.forEach(([name, from, to], ti) => {
  const levels = [];
  for (let i = 0; i < 25; i++) {
    const n = from + Math.floor((i * (to - from + 1)) / 25);
    const maxLen = Math.min(14, n + 3);
    let got = null;
    for (let t = 1; !got; t++) {
      if (t > 300) throw new Error(`no ${n}x${n}x${n} level`);
      got = generate(n, rng(ti * 100000 + i * 1000 + t), 3, maxLen);
    }
    const [themeName, palette] = THEMES[themeIdx++ % THEMES.length];
    const colors = colour(n, got.eels, got.owner, palette, rng(i + 7));
    levels.push({ size: n, theme: themeName, palette, eels: encode(n, got.eels), colors: colors.join('') });
    process.stdout.write(`${name} ${i + 1}: ${n}^3, ${got.eels.length} eels   \r`);
  }
  out.tiers.push({ name, levels });
  const sizes = levels.map((l) => l.size);
  const babies = levels.reduce((s, l) => s + (l.eels.match(/:>/g) || []).length, 0);
  console.log(`${name}: 25 levels, ${Math.min(...sizes)}-${Math.max(...sizes)} wide, ${levels.reduce((s, l) => s + l.eels.split(',').length, 0)} eels in all (${babies} one-cell)`);
});

const file = path.join(__dirname, '..', 'cube-levels.js');
fs.writeFileSync(file, `// 3D levels (proof of concept), made by tools/cube-gen.js. Do not edit by hand.
// Format: see tools/cube-gen.js.
window.EelCubeLevels = ${JSON.stringify(out)};
`);
console.log(`wrote ${file} (${(fs.statSync(file).size / 1024).toFixed(0)} KB)`);
