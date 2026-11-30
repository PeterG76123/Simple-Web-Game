/*
 * Builds the Honeycomb levels (hexagon boards: see rules.js) and writes
 * levels-hex-data.js for the game.
 *
 *   node tools/hex-levels.js                 makes any missing levels, then writes the data file
 *   node tools/hex-levels.js --fresh         makes them all again
 *   node tools/hex-levels.js --group 2       only (re)makes that group (0-5)
 *
 * Honeycomb follows the square game's plan (tools/level-plan.js): the same
 * groups, and the same board size, kind of level and number of reflectors /
 * gate colours / twin pairs in every slot, made by the same makers
 * (tools/kinds.js) on hexagon boards. Every level is proven solvable by the
 * makers' solver checks. To make it a real step up from the square game, each
 * slot tries many boards and keeps one of the hardest (most tangled: longest
 * chains of eels that must go first, fewest free at the start, most dead ends
 * for the solver). Each group is then ordered easiest to hardest and rated 1-10
 * with tools/difficulty.js. Levels are kept in levels-hex/<tier>-<group>.json.
 */
'use strict';
const fs = require('fs');
const path = require('path');
require('../rules.js');
const R = globalThis.ArrowRules;
R.setShape('hex');
const { mulberry32 } = require('./fullgen.js');
const KINDS = require('./kinds.js');
const PLAN = require('./level-plan.js');
const { features, rawScore } = require('./difficulty.js');

const root = path.join(__dirname, '..');
// The square game's Insane Kelp Shallows and Jellyfish Bay come from its picture
// and tricky sets, so its plan has no slots there; Honeycomb gets big boards.
const INSANE_SIZES = [31, 31, 32, 32, 33, 33, 34, 34, 34, 35, 35, 35, 36, 36, 36, 37, 37, 37, 38, 38, 38, 39, 39, 40, 40];
const extraSlots = (tierName, g) => (tierName === 'Insane' && g === 0 ? INSANE_SIZES.map((n) => [n, 'solid', 0])
  : tierName === 'Insane' && g === 1 ? INSANE_SIZES.map((n) => [n, 'clear', 0]) : null);
const TIERS = ['Easy', 'Medium', 'Hard', 'Insane'];
// Boards kept per slot to choose from, and tries to get them (bigger boards
// take far longer to make and prove, so fewer).
// Simpler stand-ins for kinds that may not build on the biggest boards: [kind, count].
const SIMPLER = {
  combo: () => ['gatesclear', 3], gatesclear: (m) => ['gates', m], rotclear: (m) => ['rotate', m],
  twinsall: (m) => ['twinsgates', m], twinsturn: (m) => ['twins', m], twinsmix: (m) => ['twinsclear', m],
  twinsclear: (m) => ['twins', m], twinsgates: (m) => ['twins', m], twinsmirror: (m) => ['twins', m],
};
const EFFORT = { Easy: { cands: 12, attempts: 60, solid: 50, solidAttempts: 150 }, Medium: { cands: 5, attempts: 24, solid: 16, solidAttempts: 48 },
  Hard: { cands: 2, attempts: 12, solid: 6, solidAttempts: 18 }, Insane: { cands: 1, attempts: 8, solid: 3, solidAttempts: 9 } };
const PICK = 0.85; // which one: 0 = easiest of the candidates, 1 = hardest

function buildSlot(tierName, g, i, [n, kind, m]) {
  const rng = mulberry32(7919 * (g + 1) + 131 * i + 17 * n + tierName.length * 1000);
  const cands = [];
  // Solid boards are quick to make: try many more, so the most tangled can be kept.
  const ef = EFFORT[tierName];
  const want = kind === 'solid' ? ef.solid : ef.cands;
  for (let a = 0; a < (kind === 'solid' ? ef.solidAttempts : ef.attempts) && cands.length < want; a++) {
    let e = null;
    try { e = KINDS[kind](n, rng, { mirrors: m }); } catch (err) { e = null; }
    if (!e) continue;
    // Solid boards: the makers don't run the solver, so prove it here. (Boards
    // over 20 are filled by peeling, which only makes boards that clear by
    // sliding eels straight out, one per move: solvable by construction.)
    if (kind === 'solid' && n <= 20) {
      const lv = R.decodeLevel(e.level);
      const res = R.solve(n, lv.lines, { mirrors: lv.mirrors, maxStates: 200000 });
      if (!res.solvable) continue;
      e.states = res.states;
    }
    e.kind = kind;
    try { e.score = rawScore(features(e)); } catch (err) { continue; } // (doesn't read back: skip it)
    cands.push(e);
  }
  if (!cands.length) return null;
  cands.sort((a, b) => a.score - b.score);
  // The first few levels of a group stay gentle while the group's idea sinks in.
  const pick = i < 3 ? 0.5 : kind === 'solid' ? 1 : PICK;
  return cands[Math.min(cands.length - 1, Math.round(pick * (cands.length - 1)))];
}

function buildGroup(tierName, g, slots, fresh) {
  const file = path.join(root, 'levels-hex', `${tierName.toLowerCase()}-${g}.json`);
  const have = !fresh && fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : [];
  const out = [];
  slots.forEach((slot, i) => {
    if (have[i]) { out.push(have[i]); return; }
    const t0 = Date.now();
    // A slot that won't build on a hexagon board (the biggest mixed ones can
    // run out of search before a layout is proven): fall back step by step to
    // fewer pieces, a slightly smaller board, then a simpler mix of the same group's ideas.
    const [n, kind, m] = slot;
    const tries = [slot, [n + 1, kind, m], [n, kind, Math.max(1, m - 2)], [n - 2, kind, Math.max(1, m - 2)], [n - 4, kind, Math.max(1, m - 3)]];
    if (SIMPLER[kind]) { const [k2, m2] = SIMPLER[kind](m); tries.push([n, k2, m2], [n - 3, k2, m2]); }
    // Last resorts for the biggest boards: the group's own idea, scaled right down.
    const base = SIMPLER[kind] ? SIMPLER[kind](m)[0] : kind;
    tries.push([n - 6, base, Math.min(m, 4)], [n - 8, base, 3], [Math.min(n - 8, 28), base, 2]);
    let e = null;
    for (const t of tries) {
      // (Boards are at most 40 wide: the level format has 40 position letters.)
      e = buildSlot(tierName, g, i, [Math.min(40, Math.max(4, t[0])), t[1], t[2]]);
      if (e) { if (t !== slot) console.log(`  (slot ${i}: used ${t.join(' ')} instead of ${slot.join(' ')})`); break; }
    }
    if (!e) throw new Error(`No level for ${tierName} group ${g} slot ${i} (${slot.join(' ')})`);
    out.push(e);
    const lv = R.decodeLevel(e.level);
    console.log(`${tierName} ${g}.${i} ${slot[1]} ${lv.size}: ${lv.lines.length} eels, par ${R.decodeLevel(e.level).par}, partial ${e.partial || 0}, rounds ${e.rounds}, ${Date.now() - t0} ms`);
    fs.writeFileSync(file, JSON.stringify(out.concat(have.slice(out.length)), null, 1) + '\n');
  });
  fs.writeFileSync(file, JSON.stringify(out, null, 1) + '\n');
  return out;
}

function main() {
  const fresh = process.argv.includes('--fresh');
  const gi = process.argv.indexOf('--group');
  const only = gi >= 0 ? Number(process.argv[gi + 1]) : -1;
  const ti = process.argv.indexOf('--tier');
  const onlyTier = ti >= 0 ? process.argv[ti + 1] : null; // with --group: build just that tier's group
  const writeOnly = process.argv.includes('--write'); // just write the data file from levels-hex/
  const tiers = [];
  for (const tierName of TIERS) {
    const plan = PLAN.tiers.find((t) => t.name === tierName);
    const groups = [];
    plan.groups.forEach((planned, g) => {
      const grp = planned.slots.length ? planned : { ...planned, slots: extraSlots(tierName, g) || [] };
      if (!grp.slots.length) return;
      const file = path.join(root, 'levels-hex', `${tierName.toLowerCase()}-${g}.json`);
      const build = !writeOnly && (only < 0 || only === g) && (!onlyTier || onlyTier === tierName);
      const entries = build ? buildGroup(tierName, g, grp.slots, fresh)
        : (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : []);
      if (entries.length < grp.slots.length) return; // not built yet
      const scored = entries.map((e) => ({ e, s: rawScore(features(e)) })).sort((a, b) => a.s - b.s);
      const lo = scored[0].s;
      const hi = scored[scored.length - 1].s;
      groups.push({
        name: grp.name,
        levels: scored.map(({ e }) => e.level),
        ratings: scored.map(({ s }) => Math.round((1 + 9 * (hi > lo ? (s - lo) / (hi - lo) : 0)) * 10) / 10),
        solutions: scored.map(({ e }) => e.solution || null),
      });
    });
    if (groups.length) tiers.push({ name: tierName, groups });
  }
  const lines = [
    '// Generated by tools/hex-levels.js. Do not edit by hand.',
    '// Honeycomb levels (hexagon boards), in the compact format described in rules.js.',
    '(function (root) {',
    '  root.ArrowHexLevelData = {',
    '    tiers: [',
    ...tiers.map((t) => `      { name: ${JSON.stringify(t.name)}, groups: [\n${t.groups.map((g) => `        { name: ${JSON.stringify(g.name)},\n          ratings: ${JSON.stringify(g.ratings)},\n${g.solutions.some(Boolean) ? `          solutions: ${JSON.stringify(g.solutions)},\n` : ''}          levels: [\n${g.levels.map((l) => `            ${JSON.stringify(l)},`).join('\n')}\n          ] },`).join('\n')}\n      ] },`),
    '    ],',
    '  };',
    '})(typeof window !== \'undefined\' ? window : globalThis);',
    '',
  ];
  fs.writeFileSync(path.join(root, 'levels-hex-data.js'), lines.join('\n'));
  console.log(`Wrote levels-hex-data.js: ${tiers.map((t) => `${t.name} ${t.groups.map((g) => g.levels.length).join('/')}`).join(', ')}`);
}

main();
