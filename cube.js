/*
 * 3D levels (proof of concept): a block of eels you turn round to find one
 * whose way out is clear. Levels come from cube-levels.js (tools/cube-gen.js);
 * the 3D drawing is three.js (vendor/three.min.js, loaded when first needed).
 *
 *   EelCube.renderMenu(gridEl)  fills the menu's level grid with the 3D levels
 *   EelCube.play(i)             opens level i
 *
 * Rules, as on the flat boards: tap an eel and it slides out head first,
 * straight on the way its head points, if nothing is in the way to the edge
 * of the block. Drag to turn the block; pinch or scroll to zoom.
 */
(function (root) {
  'use strict';
  const DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  const LETTERS = 'RLUDFB';
  const DONE_KEY = 'eel-cube-done-v2';
  const data = () => root.EelCubeLevels || { tiers: [] };
  const tiers = () => data().tiers;
  const done = () => { try { return JSON.parse(localStorage.getItem(DONE_KEY)) || {}; } catch (e) { return {}; } };
  const markDone = (t, i) => { try { const d = done(); d[`${t}-${i}`] = true; localStorage.setItem(DONE_KEY, JSON.stringify(d)); } catch (e) { /* ignore */ } };
  // Levels in progress: which eels have left, and how the block was turned.
  const RUN_KEY = 'eel-cube-runs-v1';
  const sigOf = (L) => { let h = 0; for (let k = 0; k < L.eels.length; k += 7) h = (h * 31 + L.eels.charCodeAt(k)) | 0; return `${L.size}:${L.eels.length}:${h}`; };
  const runs = () => { try { return JSON.parse(localStorage.getItem(RUN_KEY)) || {}; } catch (e) { return {}; } };
  const saveRuns = (r) => { try { localStorage.setItem(RUN_KEY, JSON.stringify(r)); } catch (e) { /* ignore */ } };
  function savedRun(t, i) {
    const r = runs()[`${t}-${i}`];
    const L = tiers()[t] && tiers()[t].levels[i];
    return r && L && r.sig === sigOf(L) ? r : null;
  }
  function forgetRun(t, i) { const r = runs(); if (r[`${t}-${i}`]) { delete r[`${t}-${i}`]; saveRuns(r); } }
  // Proof of concept: every level is open.
  const isOpen = () => true;
  let menuTier = 0;

  /** A level from its compact form (see tools/cube-gen.js): eels as { cells: [[x,y,z]...] head first, dir, color }. */
  function decode(L) {
    const n = L.size;
    const step = [1, -1, n, -n, n * n, -n * n];
    const xyz = (c) => [c % n, Math.floor(c / n) % n, Math.floor(c / (n * n))];
    const colors = L.colors || '';
    return L.eels.split(',').map((s, i) => {
      const [h, moves] = s.split(':');
      let c = parseInt(h, 36);
      const cells = [xyz(c)];
      let dir;
      if (moves[0] === '>') dir = LETTERS.indexOf(moves[1]);
      else {
        dir = LETTERS.indexOf(moves[0]) ^ 1; // away from the neck
        for (const m of moves) { c += step[LETTERS.indexOf(m)]; cells.push(xyz(c)); }
      }
      return { cells, dir, color: `#${L.palette[Number(colors[i] || 0) % L.palette.length]}` };
    });
  }

  // ---------- Menu ----------
  function renderMenu(grid, tabs) {
    if (tabs) {
      tabs.innerHTML = '';
      tiers().forEach((t, ti) => {
        const b = document.createElement('button');
        b.className = 'tier-tab';
        b.setAttribute('role', 'tab');
        b.setAttribute('aria-selected', String(ti === menuTier));
        b.textContent = t.name;
        const sizes = t.levels.map((l) => l.size);
        b.title = `Blocks ${Math.min(...sizes)} to ${Math.max(...sizes)} wide`;
        b.addEventListener('click', () => { menuTier = ti; renderMenu(grid, tabs); });
        tabs.appendChild(b);
      });
    }
    grid.innerHTML = '';
    grid.dataset.group = String(menuTier);
    const t = tiers()[menuTier];
    if (!t) return;
    grid.style.setProperty('--rows', String(Math.ceil(t.levels.length / 5)));
    const d = done();
    t.levels.forEach((L, i) => {
      const b = document.createElement('button');
      const open = isOpen(menuTier, i);
      const fin = !!d[`${menuTier}-${i}`];
      b.className = `level-btn${fin ? ' done' : ''}`;
      b.disabled = !open;
      const run = savedRun(menuTier, i);
      const total = L.eels.split(',').length;
      const pct = run ? Math.round((100 * run.gone.length) / total) : 0;
      if (run) { b.classList.add('partial'); b.style.setProperty('--progress', pct); }
      b.innerHTML = `<span>${i + 1}</span><span class="sub">${run ? `${pct}%` : open || fin ? `${L.size}³` : 'Locked'}</span>`;
      b.setAttribute('aria-label', `3D ${t.name} level ${i + 1}, ${L.size} by ${L.size} by ${L.size}${fin ? ', done' : open ? '' : ', locked'}`);
      const ti = menuTier;
      b.addEventListener('click', () => play(ti, i));
      grid.appendChild(b);
    });
  }

  // ---------- three.js, loaded on first use ----------
  let threeReady = null;
  function loadThree() {
    if (root.THREE) return Promise.resolve();
    if (threeReady) return threeReady;
    threeReady = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'vendor/three.min.js';
      s.onload = resolve;
      s.onerror = () => { threeReady = null; reject(new Error('three.js failed to load')); };
      document.head.appendChild(s);
    });
    return threeReady;
  }

  // ---------- The 3D screen ----------
  let ui = null; // the screen's elements, made once
  function makeScreen() {
    const el = document.createElement('section');
    el.className = 'cube-screen';
    el.setAttribute('aria-label', '3D level');
    el.innerHTML = `
      <header class="cube-hud">
        <button class="btn ghost icon-btn cube-back" aria-label="Back to the menu" title="Back">
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>
        </button>
        <div class="cube-title"><strong></strong><span class="cube-left"></span></div>
        <span class="cube-spacer"></span>
      </header>
      <div class="cube-stage"><canvas class="cube-canvas"></canvas><p class="cube-tip">Drag to turn the block. Tap an eel whose way out is clear.</p></div>
      <footer class="cube-bar">
        <button class="btn ghost cube-reset">Reset</button>
        <button class="btn cube-hint">Hint</button>
      </footer>
      <div class="cube-lost" hidden><div class="cube-win-card"><h2>The 3D view stopped</h2><p>Your phone's graphics ran out of room. Your progress is saved.</p>
        <div class="cube-win-buttons"><button class="btn cube-reload">Start it again</button></div></div></div>
      <div class="cube-win" hidden>
        <div class="cube-win-card"><h2>Block cleared!</h2><p class="cube-win-text"></p>
          <div class="cube-win-buttons"><button class="btn cube-next">Next level</button><button class="btn ghost cube-menu">Menu</button></div></div>
      </div>`;
    (document.getElementById('app') || document.body).appendChild(el);
    const q = (s) => el.querySelector(s);
    ui = { el, lost: q('.cube-lost'), canvas: q('.cube-canvas'), stage: q('.cube-stage'), title: q('.cube-title strong'), left: q('.cube-left'),
      tip: q('.cube-tip'), win: q('.cube-win'), winText: q('.cube-win-text'), next: q('.cube-next') };
    q('.cube-back').addEventListener('click', close);
    // A fresh drawing surface after the phone's graphics gave out.
    q('.cube-reload').addEventListener('click', () => {
      const fresh = document.createElement('canvas');
      fresh.className = 'cube-canvas';
      ui.canvas.replaceWith(fresh);
      ui.canvas = fresh;
      try { three && three.renderer.dispose(); } catch (e) { /* ignore */ }
      three = null;
      ui.lost.hidden = true;
      if (game) start(game.tier, game.index);
    });
    // Leaving the page or the app mid-level keeps its progress too.
    root.addEventListener('pagehide', () => { if (game && game.save) game.save(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden && game && game.save) game.save(); });
    q('.cube-menu').addEventListener('click', close);
    q('.cube-reset').addEventListener('click', () => { if (game) { forgetRun(game.tier, game.index); start(game.tier, game.index); } });
    q('.cube-hint').addEventListener('click', hint);
    ui.next.addEventListener('click', () => { if (game && game.index + 1 < tiers()[game.tier].levels.length) start(game.tier, game.index + 1); else close(); });
  }

  let game = null; // the level being played
  let three = null; // renderer, scene, camera, meshes (rebuilt per level)

  async function play(t, i) {
    if (!ui) makeScreen();
    ui.el.classList.add('active');
    try { await loadThree(); } catch (e) {
      ui.tip.textContent = 'Couldn’t load the 3D drawing. Check your connection and try again.';
      return;
    }
    start(t, i);
  }

  function close() {
    if (game && game.save) game.save();
    if (three) { three.renderer.setAnimationLoop(null); }
    if (ui) ui.el.classList.remove('active');
    game = null;
    if (root.ArrowGame && root.ArrowGame.refreshMenu) root.ArrowGame.refreshMenu();
  }

  function palette() {
    const cs = getComputedStyle(document.documentElement);
    const out = [];
    for (let k = 1; k <= 10; k++) { const v = cs.getPropertyValue(`--c${k}`).trim(); if (v) out.push(v); }
    return out.length ? out : ['#5ef2ff', '#ff5dc8', '#7dff8a', '#ffb347', '#a78bff'];
  }

  function start(tier, index) {
    const T = root.THREE;
    const L = tiers()[tier].levels[index];
    const n = L.size;
    const key = (x, y, z) => (z * n + y) * n + x;
    ui.win.hidden = true;
    ui.title.textContent = `${tiers()[tier].name} ${index + 1} · ${n}×${n}×${n}`;
    ui.tip.textContent = 'Drag to turn the block. Tap an eel whose way out is clear.';

    // Eels: each one's track runs tail -> head, then on out of the block.
    const eels = decode(L).map((e, i) => {
      const body = e.cells.slice().reverse(); // tail first
      const [dx, dy, dz] = DIRS[e.dir];
      const [hx, hy, hz] = e.cells[0];
      const track = body.slice();
      for (let k = 1; k <= n + body.length + 2; k++) track.push([hx + dx * k, hy + dy * k, hz + dz * k]);
      return { i, cells: e.cells, dir: e.dir, len: body.length, track, t: 0, leaving: false, gone: false, flash: 0, hex: e.color };
    });
    const occ = new Map();
    eels.forEach((e) => e.cells.forEach(([x, y, z]) => occ.set(key(x, y, z), e.i)));
    game = { tier, index, n, eels, occ, left: eels.length };
    // Carry on where this level was left.
    const prev = savedRun(tier, index);
    if (prev) {
      for (const i of prev.gone) {
        const e = eels[i];
        if (!e || e.gone) continue;
        e.gone = true;
        e.cells.forEach(([x, y, z]) => occ.delete(key(x, y, z)));
        game.left--;
      }
    }
    updateLeft();

    // ---------- Scene ----------
    if (three && three.meshes) { // free the last level's 3D data first
      for (const m of three.meshes) { m.geometry.dispose(); m.material.dispose(); m.dispose(); }
      three.meshes = null;
    }
    if (!three) {
      const renderer = new T.WebGLRenderer({ canvas: ui.canvas, antialias: n <= 15, alpha: true });
      three = { renderer };
      // If the phone's graphics give out, start the 3D view again (progress is saved after every eel).
      ui.canvas.addEventListener('webglcontextlost', (ev) => { ev.preventDefault(); if (game && game.save) game.save(); ui.lost.hidden = false; });
      ui.canvas.addEventListener('webglcontextrestored', () => { ui.lost.hidden = true; if (game) start(game.tier, game.index); });
    }
    const { renderer } = three;
    renderer.setPixelRatio(Math.min(n > 15 ? 1.25 : 2, root.devicePixelRatio || 1));
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(38, 1, 0.1, 500);
    scene.add(new T.HemisphereLight(0xcfefff, 0x0a1830, 0.9));
    const sun = new T.DirectionalLight(0xffffff, 0.75);
    sun.position.set(0.4, 0.8, 1);
    camera.add(sun);
    scene.add(camera);
    const pan = new T.Group(); // sliding the block round the screen (two fingers)
    scene.add(pan);
    const block = new T.Group();
    pan.add(block);

    const quality = n <= 10 ? 1 : n <= 16 ? 0.6 : 0.45; // simpler shapes on big blocks
    // Each eel is one solid tube: straight runs (cylinders) joined by round
    // corners (spheres the same width), with a bigger head and eyes.
    const R = 0.34;
    const nJoint = eels.reduce((s, e) => s + e.len * 2 - 1, 0);
    const nSeg = eels.reduce((s, e) => s + (e.len - 1) * 2, 0);
    const mat = new T.MeshStandardMaterial({ roughness: 0.4, metalness: 0.05 });
    const q = (k) => Math.max(6, Math.round(k * quality));
    const jointMesh = new T.InstancedMesh(new T.SphereGeometry(R, q(18), q(12)), mat, Math.max(1, nJoint));
    const segMesh = new T.InstancedMesh(new T.CylinderGeometry(R, R, 1, q(18), 1, true), mat, Math.max(1, nSeg));
    const headMesh = new T.InstancedMesh(new T.SphereGeometry(0.44, n > 16 ? 12 : 20, n > 16 ? 9 : 14), mat, eels.length);
    const eyeMesh = new T.InstancedMesh(new T.SphereGeometry(0.13, 10, 8), new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 }), eels.length * 2);
    const pupilMesh = new T.InstancedMesh(new T.SphereGeometry(0.07, 8, 6), new T.MeshBasicMaterial({ color: 0x021022 }), eels.length * 2);
    const meshes = [jointMesh, segMesh, headMesh, eyeMesh, pupilMesh];
    for (const m of meshes) { m.instanceMatrix.setUsage(T.DynamicDrawUsage); block.add(m); }
    const jointOwner = new Int32Array(nJoint);
    const segOwner = new Int32Array(nSeg);
    let jo = 0, so = 0;
    eels.forEach((e) => {
      e.jBase = jo; e.sBase = so;
      for (let j = 0; j < e.len * 2 - 1; j++) jointOwner[jo + j] = e.i;
      for (let j = 0; j < (e.len - 1) * 2; j++) segOwner[so + j] = e.i;
      jo += e.len * 2 - 1; so += (e.len - 1) * 2;
      e.color = new T.Color(e.hex);
    });

    const centre = (n - 1) / 2;
    const at = (e, s) => { // a point s steps along an eel's track
      const a = Math.max(0, Math.min(e.track.length - 1, Math.floor(s)));
      const b = Math.min(e.track.length - 1, a + 1);
      const f = s - a;
      const p = e.track[a], q = e.track[b];
      return new T.Vector3(p[0] + (q[0] - p[0]) * f - centre, p[1] + (q[1] - p[1]) * f - centre, p[2] + (q[2] - p[2]) * f - centre);
    };
    const m4 = new T.Matrix4();
    const zero = new T.Matrix4().makeScale(0, 0, 0);
    const Y = new T.Vector3(0, 1, 0);
    const quat = new T.Quaternion();
    const scl = new T.Vector3();
    const tmpC = new T.Color();
    const white = new T.Color(0xffffff);
    const tube = (a, b) => { // a matrix for the cylinder from a to b
      const d = b.clone().sub(a);
      const len = d.length();
      if (len < 1e-4) return zero;
      quat.setFromUnitVectors(Y, d.divideScalar(len));
      return m4.compose(a.clone().add(b).multiplyScalar(0.5), quat, scl.set(1, len, 1));
    };
    function place(e) {
      const hide = e.gone || e.buried;
      mark(jointMesh, e.jBase, e.jBase + e.len * 2 - 1);
      mark(segMesh, e.sBase, e.sBase + (e.len - 1) * 2);
      mark(headMesh, e.i, e.i + 1);
      mark(eyeMesh, e.i * 2, e.i * 2 + 2);
      mark(pupilMesh, e.i * 2, e.i * 2 + 2);
      // Between each pair of neighbouring body points, through the track's
      // corner between them (so a moving eel keeps square corners).
      for (let j = 0; j < e.len; j++) {
        const A = at(e, e.t + j);
        jointMesh.setMatrixAt(e.jBase + j * 2, hide ? zero : m4.makeTranslation(A.x, A.y, A.z));
        if (j === e.len - 1) break;
        const mid = Math.floor(e.t + j) + 1;
        const M = at(e, mid), B = at(e, e.t + j + 1);
        jointMesh.setMatrixAt(e.jBase + j * 2 + 1, hide ? zero : m4.makeTranslation(M.x, M.y, M.z));
        segMesh.setMatrixAt(e.sBase + j * 2, hide ? zero : tube(A, M));
        segMesh.setMatrixAt(e.sBase + j * 2 + 1, hide ? zero : tube(M, B));
      }
      const H = at(e, e.t + e.len - 1);
      const [hx, hy, hz] = [H.x, H.y, H.z];
      headMesh.setMatrixAt(e.i, hide ? zero : m4.makeTranslation(hx, hy, hz));
      // Eyes: forward of the head's middle, to each side.
      const f = DIRS[e.dir];
      const side = Math.abs(f[1]) > 0.5 ? [1, 0, 0] : [0, 1, 0];
      const up = [f[1] * side[2] - f[2] * side[1], f[2] * side[0] - f[0] * side[2], f[0] * side[1] - f[1] * side[0]];
      [-1, 1].forEach((sgn, k) => {
        const ex = hx + f[0] * 0.3 + up[0] * 0.22 * sgn + side[0] * 0.18;
        const ey = hy + f[1] * 0.3 + up[1] * 0.22 * sgn + side[1] * 0.18;
        const ez = hz + f[2] * 0.3 + up[2] * 0.22 * sgn + side[2] * 0.18;
        eyeMesh.setMatrixAt(e.i * 2 + k, hide ? zero : m4.makeTranslation(ex, ey, ez));
        pupilMesh.setMatrixAt(e.i * 2 + k, hide ? zero : m4.makeTranslation(ex + f[0] * 0.09, ey + f[1] * 0.09, ez + f[2] * 0.09));
      });
      tmpC.copy(e.color);
      if (e.flash > 0) tmpC.lerp(white, Math.min(1, e.flash) * 0.75);
      for (let j = 0; j < e.len * 2 - 1; j++) jointMesh.setColorAt(e.jBase + j, tmpC);
      for (let j = 0; j < (e.len - 1) * 2; j++) segMesh.setColorAt(e.sBase + j, tmpC);
      headMesh.setColorAt(e.i, tmpC);
    }
    // Only the changed part of each list goes to the graphics chip (whole lists
    // every frame made big blocks crash phones).
    const span = new Map(meshes.map((m) => [m, [Infinity, -1]]));
    const mark = (m, from, to) => { const r = span.get(m); if (from < r[0]) r[0] = from; if (to > r[1]) r[1] = to; };
    const refresh = () => {
      for (const m of meshes) {
        const r = span.get(m);
        if (r[1] <= r[0]) continue;
        for (const a of [m.instanceMatrix, m.instanceColor]) {
          if (!a) continue;
          a.updateRange.offset = r[0] * a.itemSize;
          a.updateRange.count = (r[1] - r[0]) * a.itemSize;
          a.needsUpdate = true;
        }
        r[0] = Infinity; r[1] = -1;
      }
    };
    // Eels buried inside the block (no side of any cell open) aren't drawn until something next to them leaves.
    const open = (x, y, z) => x < 0 || y < 0 || z < 0 || x >= n || y >= n || z >= n || !occ.has(key(x, y, z));
    const exposed = (e) => e.cells.some(([x, y, z]) => DIRS.some(([dx, dy, dz]) => open(x + dx, y + dy, z + dz)));
    eels.forEach((e) => { e.buried = !e.gone && !exposed(e); });
    eels.forEach(place);
    for (const m of meshes) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    span.forEach((r) => { r[0] = Infinity; r[1] = -1; });
    // When an eel leaves, the eels round it may come into view.
    const uncover = (e) => {
      for (const [x, y, z] of e.cells) for (const [dx, dy, dz] of DIRS) {
        const o = occ.get(key(x + dx, y + dy, z + dz));
        if (o === undefined || !eels[o].buried) continue;
        if (exposed(eels[o])) { eels[o].buried = false; place(eels[o]); }
      }
    };

    // A slight turn to start, so three faces show.
    block.quaternion.setFromEuler(new T.Euler(0.5, -0.7, 0));
    if (prev && prev.q) block.quaternion.fromArray(prev.q);
    const sig = sigOf(L);
    game.save = () => {
      const gone = eels.filter((e) => e.gone || e.leaving).map((e) => e.i);
      const r = runs();
      if (!gone.length || gone.length === eels.length) delete r[`${tier}-${index}`];
      else r[`${tier}-${index}`] = { sig, gone, q: block.quaternion.toArray().map((v) => Math.round(v * 1e4) / 1e4) };
      saveRuns(r);
    };
    let dist = n * 2.35;
    const minDist = n / 2 + 1.6; // right up to the near face of the block
    let dirty = true;
    game.redraw = () => { dirty = true; };
    const size = () => {
      dirty = true;
      const r = ui.stage.getBoundingClientRect();
      renderer.setSize(r.width, r.height, false);
      camera.aspect = r.width / Math.max(1, r.height);
      camera.position.set(0, 0, dist / Math.min(1, camera.aspect));
      camera.updateProjectionMatrix();
    };
    size();
    if (three.onResize) root.removeEventListener('resize', three.onResize);
    three.onResize = size;
    root.addEventListener('resize', size);

    // ---------- Turning and tapping ----------
    const pointers = new Map();
    let moved = 0, pinch = 0, shake = 0;
    const active = new Set(); // eels moving or flashing
    game.active = active;
    const canvas = ui.canvas;
    // Slide by screen pixels: the block moves under the finger at its front face.
    const slide = (dx, dy) => {
      const h = ui.stage.getBoundingClientRect().height || 1;
      const worldPerPx = (2 * Math.tan((camera.fov * Math.PI) / 360) * Math.max(0.5, camera.position.z - n / 2)) / h;
      pan.position.x = Math.max(-n, Math.min(n, pan.position.x + dx * worldPerPx));
      pan.position.y = Math.max(-n, Math.min(n, pan.position.y - dy * worldPerPx));
      dirty = true;
    };
    const turn = (dx, dy) => {
      const q = new T.Quaternion();
      const axis = new T.Vector3(dy, dx, 0);
      const len = axis.length();
      if (!len) return;
      q.setFromAxisAngle(axis.normalize(), len * 0.008 * Math.min(1, dist / (n * 2.35)) ** 0.5);
      block.quaternion.premultiply(q);
      dirty = true;
    };
    canvas.onpointerdown = (ev) => {
      canvas.setPointerCapture(ev.pointerId);
      pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      if (pointers.size === 1) moved = 0;
      if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); moved = 99; }
    };
    canvas.onpointermove = (ev) => {
      const p = pointers.get(ev.pointerId);
      if (!p) return;
      const dx = ev.clientX - p.x, dy = ev.clientY - p.y;
      p.x = ev.clientX; p.y = ev.clientY;
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch) { dist = Math.max(minDist, Math.min(n * 6, dist * (pinch / d))); size(); }
        pinch = d;
        // Two fingers moving together slide the block (half each finger's move).
        slide(dx / 2, dy / 2);
        return;
      }
      moved += Math.abs(dx) + Math.abs(dy);
      if (moved > 6) { if (ev.shiftKey || (ev.buttons & 2)) slide(dx, dy); else turn(dx, dy); }
    };
    canvas.onpointerup = canvas.onpointercancel = (ev) => {
      const wasTap = pointers.size === 1 && moved <= 6 && ev.type === 'pointerup';
      pointers.delete(ev.pointerId);
      if (pointers.size < 2) pinch = 0;
      if (wasTap) tap(ev);
    };
    canvas.onwheel = (ev) => { ev.preventDefault(); dist = Math.max(minDist, Math.min(n * 6, dist * (ev.deltaY > 0 ? 1.08 : 0.93))); size(); };
    canvas.oncontextmenu = (ev) => ev.preventDefault();

    const ray = new T.Raycaster();
    const inv = new T.Matrix4();
    /** The eel under a tap: steps through the block's cells along the line of the tap (fast, even for big blocks). */
    function eelAt(ev) {
      const r = canvas.getBoundingClientRect();
      ray.setFromCamera(new T.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1), camera);
      block.updateMatrixWorld();
      inv.copy(block.matrixWorld).invert();
      const o = ray.ray.origin.clone().applyMatrix4(inv).addScalar(centre + 0.5);
      const d = ray.ray.direction.clone().transformDirection(inv);
      // Where the line enters the block (cells span [0, n) on each axis).
      let t0 = 0, t1 = Infinity;
      for (const ax of ['x', 'y', 'z']) {
        if (Math.abs(d[ax]) < 1e-9) { if (o[ax] < 0 || o[ax] > n) return -1; continue; }
        let a = (0 - o[ax]) / d[ax], b = (n - o[ax]) / d[ax];
        if (a > b) [a, b] = [b, a];
        t0 = Math.max(t0, a); t1 = Math.min(t1, b);
      }
      if (t0 > t1) return -1;
      const p = o.clone().addScaledVector(d, t0 + 1e-6);
      const c = [Math.min(n - 1, Math.floor(p.x)), Math.min(n - 1, Math.floor(p.y)), Math.min(n - 1, Math.floor(p.z))];
      const dv = [d.x, d.y, d.z], pv = [p.x, p.y, p.z];
      const stp = dv.map((v) => (v > 0 ? 1 : -1));
      const tMax = dv.map((v, k) => (v === 0 ? Infinity : ((v > 0 ? c[k] + 1 : c[k]) - pv[k]) / v));
      const tDelta = dv.map((v) => (v === 0 ? Infinity : Math.abs(1 / v)));
      for (let guard = 0; guard < n * 3 + 3; guard++) {
        if (c.some((v) => v < 0 || v >= n)) return -1;
        const hit = game.occ.get(key(c[0], c[1], c[2]));
        if (hit !== undefined) return hit;
        const k = tMax[0] < tMax[1] ? (tMax[0] < tMax[2] ? 0 : 2) : (tMax[1] < tMax[2] ? 1 : 2);
        c[k] += stp[k]; tMax[k] += tDelta[k];
      }
      return -1;
    }
    function tap(ev) {
      if (!game) return;
      const e = eels[eelAt(ev)];
      if (!e || e.gone || e.leaving) return;
      if (e.bump) return;
      const b = blocked(e);
      if (!b) {
        e.leaving = true;
        e.cells.forEach(([x, y, z]) => game.occ.delete(key(x, y, z)));
        uncover(e);
        ui.tip.textContent = '';
      } else {
        // It tries: slides on until its nose meets the eel in the way, then back.
        e.bump = { by: b.eel, to: b.gap + 0.32, out: true };
      }
      active.add(e);
    }
    /** The first eel in an eel's way out, and how many free cells come before it; null if clear. */
    function blocked(e) {
      let [x, y, z] = e.cells[0];
      const [dx, dy, dz] = DIRS[e.dir];
      let gap = 0;
      for (x += dx, y += dy, z += dz; x >= 0 && y >= 0 && z >= 0 && x < n && y < n && z < n; x += dx, y += dy, z += dz) {
        const o = game.occ.get(key(x, y, z));
        if (o !== undefined) return { eel: o, gap };
        gap++;
      }
      return null;
    }
    game.blockerOf = (e) => (blocked(e) ? blocked(e).eel : null);

    // ---------- Each frame (drawn only when something changed) ----------
    let last = performance.now();
    renderer.setAnimationLoop((now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      let changed = false;
      for (const e of [...active]) {
        if (e.leaving && !e.gone) {
          e.t += dt * 14;
          if (e.t >= e.track.length - e.len) { e.gone = true; e.leaving = false; game.left--; updateLeft(); if (!game.left) win(); else game.save(); }
          place(e); changed = true;
        } else if (e.bump) {
          const b = e.bump;
          if (b.out) {
            e.t = Math.min(b.to, e.t + dt * 12);
            if (e.t >= b.to) { // bump!
              b.out = false;
              eels[b.by].flash = 1.6;
              active.add(eels[b.by]);
              shake = 0.6;
              if (navigator.vibrate) navigator.vibrate(30);
            }
          } else {
            e.t = Math.max(0, e.t - dt * 9);
            if (e.t <= 0) { e.t = 0; e.bump = null; }
          }
          place(e); changed = true;
          if (eels[b.by].flash > 0) place(eels[b.by]);
        } else if (e.flash > 0) {
          e.flash = Math.max(0, e.flash - dt * 2.5);
          place(e); changed = true;
        } else active.delete(e);
      }
      if (changed) { refresh(); dirty = true; }
      if (shake > 0) { shake = Math.max(0, shake - dt * 4); block.position.x = Math.sin(now / 25) * 0.12 * shake; dirty = true; } else if (block.position.x) { block.position.x = 0; dirty = true; }
      if (!dirty) return;
      dirty = false;
      renderer.render(scene, camera);
    });
    three.scene = scene;
    three.meshes = meshes;
  }

  function updateLeft() {
    if (!game) return;
    ui.left.textContent = `${game.left} ${game.left === 1 ? 'eel' : 'eels'} left`;
  }

  function hint() {
    if (!game) return;
    // Light up an eel that can leave now (its colour flashes for a moment).
    const free = game.eels.filter((e) => !e.gone && !e.leaving && game.blockerOf(e) === null);
    if (!free.length) return;
    free[0].flash = 2.5;
    game.active.add(free[0]);
    ui.tip.textContent = 'That flashing eel can leave: turn the block to find its head.';
  }

  function win() {
    markDone(game.tier, game.index);
    forgetRun(game.tier, game.index);
    const list = tiers()[game.tier].levels;
    const last = game.index + 1 >= list.length;
    const nx = last ? 0 : list[game.index + 1].size;
    ui.winText.textContent = last ? `That was the last ${tiers()[game.tier].name} 3D level.` : `Next: ${nx}×${nx}×${nx}.`;
    ui.next.textContent = last ? 'Back to the menu' : 'Next level';
    setTimeout(() => { if (ui) ui.win.hidden = false; }, 350);
  }

  root.EelCube = { renderMenu, play };
})(window);
