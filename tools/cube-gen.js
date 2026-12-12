/*
 * 3D levels (proof of concept): an N x N x N block packed full of eels. An eel
 * leaves head first, straight on in the way its head points, once nothing
 * is left between its head and the outside of the block.
 *
 *   node tools/cube-gen.js            -> cube-levels.js (5 levels: 4x4x4 ... 8x8x8)
 *
 * How: eels are laid in the order they'll be able to leave. A new eel's head
 * goes where its way out (straight on to the edge) runs only over eels laid
 * before it, which will have gone by then; its body winds back through free
 * cells. Cells left over at the end join the tail of a neighbouring eel (no
 * eel's way out runs over a cell that was free when it was laid, so that's
 * safe). Every level is then checked by playing it: free eels leave one by
 * one until the block is empty.
 */
'use strict';
const fs = require('fs');
const path = require('path');

const DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

function attempt(n, rand, minLen, maxLen) {
  const N3 = n * n * n;
  const id = (x, y, z) => (z * n + y) * n + x;
  const xyz = (c) => [c % n, Math.floor(c / n) % n, Math.floor(c / (n * n))];
  const inb = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < n && y < n && z < n;
  const owner = new Int32Array(N3).fill(-1);
  const eels = [];
  const nb = (c) => {
    const [x, y, z] = xyz(c);
    const out = [];
    for (const [dx, dy, dz] of DIRS) if (inb(x + dx, y + dy, z + dz)) out.push(id(x + dx, y + dy, z + dz));
    return out;
  };
  // Is the way out from cell c going d all over already-laid eels?
  const wayLaid = (c, d) => {
    let [x, y, z] = xyz(c);
    const [dx, dy, dz] = DIRS[d];
    for (x += dx, y += dy, z += dz; inb(x, y, z); x += dx, y += dy, z += dz) if (owner[id(x, y, z)] < 0) return false;
    return true;
  };
  for (;;) {
    // Every possible head: a free cell with a free neck behind it, facing a laid way out.
    const heads = [];
    for (let h = 0; h < N3; h++) {
      if (owner[h] >= 0) continue;
      const [x, y, z] = xyz(h);
      for (let d = 0; d < 6; d++) {
        const [dx, dy, dz] = DIRS[d];
        if (!inb(x - dx, y - dy, z - dz)) continue;
        const neck = id(x - dx, y - dy, z - dz);
        if (owner[neck] >= 0 || !wayLaid(h, d)) continue;
        heads.push([h, neck, d]);
      }
    }
    if (!heads.length) break;
    // Prefer heads deeper in the block (their way out crosses more eels): jams.
    const [h, neck, d] = heads[Math.floor(Math.pow(rand(), 0.7) * heads.length)];
    const k = eels.length;
    const cells = [h, neck];
    owner[h] = k; owner[neck] = k;
    const len = minLen + Math.floor(rand() * (maxLen - minLen + 1));
    // Wind the body back from the neck: prefer cells with fewest free neighbours (no stranding).
    while (cells.length < len) {
      const tail = cells[cells.length - 1];
      const free = nb(tail).filter((c) => owner[c] < 0);
      if (!free.length) break;
      const deg = (c) => nb(c).filter((e) => owner[e] < 0).length;
      free.sort((a, b) => deg(a) - deg(b) || rand() - 0.5);
      const next = rand() < 0.75 ? free[0] : free[Math.floor(rand() * free.length)];
      cells.push(next);
      owner[next] = k;
    }
    eels.push({ cells, dir: d });
  }
  // Left-over cells join a neighbouring eel's tail.
  for (let pass = 0; pass < 50; pass++) {
    let left = 0, moved = false;
    for (let c = 0; c < N3; c++) {
      if (owner[c] >= 0) continue;
      left++;
      const host = nb(c).map((e) => owner[e]).find((k) => k >= 0 && eels[k].cells[eels[k].cells.length - 1] !== undefined
        && nb(eels[k].cells[eels[k].cells.length - 1]).includes(c));
      if (host === undefined) continue;
      eels[host].cells.push(c);
      owner[c] = host;
      moved = true;
    }
    if (!left) break;
    if (!moved) return null;
  }
  if (owner.some((o) => o < 0)) return null;
  return eels.map((e) => ({ cells: e.cells.map(xyz), dir: e.dir }));
}

/** Plays the level: free eels leave one by one. True if the block empties. */
function solvable(n, eels) {
  const key = (x, y, z) => (z * n + y) * n + x;
  const occ = new Map();
  eels.forEach((e, i) => e.cells.forEach(([x, y, z]) => occ.set(key(x, y, z), i)));
  const gone = new Set();
  let progress = true;
  while (progress && gone.size < eels.length) {
    progress = false;
    eels.forEach((e, i) => {
      if (gone.has(i)) return;
      let [x, y, z] = e.cells[0];
      const [dx, dy, dz] = DIRS[e.dir];
      for (x += dx, y += dy, z += dz; x >= 0 && y >= 0 && z >= 0 && x < n && y < n && z < n; x += dx, y += dy, z += dz) {
        const o = occ.get(key(x, y, z));
        if (o !== undefined && !gone.has(o)) return;
      }
      gone.add(i);
      progress = true;
    });
  }
  return gone.size === eels.length;
}

const levels = [];
for (const n of [4, 5, 6, 7, 8]) {
  let got = null;
  for (let t = 1; !got && t < 500; t++) {
    const eels = attempt(n, rng(n * 1000 + t), 3, Math.min(9, n + 2));
    if (eels && solvable(n, eels)) got = eels;
  }
  if (!got) throw new Error(`no ${n}x${n}x${n} level`);
  levels.push({ size: n, eels: got });
  console.log(`${n}x${n}x${n}: ${got.length} eels, lengths ${Math.min(...got.map((e) => e.cells.length))}-${Math.max(...got.map((e) => e.cells.length))}`);
}

const out = path.join(__dirname, '..', 'cube-levels.js');
fs.writeFileSync(out, `// 3D levels (proof of concept), made by tools/cube-gen.js. Do not edit by hand.
// Each eel: cells head first as [x, y, z], and the way its head points (dir: +x, -x, +y, -y, +z, -z).
window.EelCubeLevels = ${JSON.stringify(levels)};
`);
console.log(`wrote ${out}`);
