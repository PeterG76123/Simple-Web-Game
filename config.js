/*
 * Settings that shape how the game earns money, all in one place so they can
 * be tuned without an app update.
 *
 *   ArrowConfig.get('hints.freePerDay')    a value (dotted path)
 *
 * The defaults are below. On start the game also fetches remote-config.json
 * (from the web site, so changing that file on GitHub changes every player's
 * settings within a launch or two) and remembers the last copy it got, so it
 * still works offline. Anything not in that file keeps its default.
 */
(function (root) {
  'use strict';
  const DEFAULTS = {
    // Every level open, for testing only (leave false for release).
    testUnlockAll: false,
    // Honeycomb (hexagon boards): the Reef / Honeycomb switch on the menu.
    honeycomb: true,
    ads: {
      // No full-screen ads until the player has finished this many levels.
      graceLevels: 10,
      // Then at most one after every N levels finished...
      minLevelsBetween: 4,
      // ...and never more often than this (8 minutes).
      minSecondsBetween: 480,
      // On the web (no real ads): show the stand-in test ads (for trying the
      // flow), or skip them (full-screen ads skipped, rewards just given).
      webTestAds: true,
      // Google's test ads instead of the real ones in the phone app (for test
      // builds, so testers can't tap real ads by mistake).
      testAds: false,
    },
    // Daily puzzles: four a day (Easy, Medium, Hard, Insane), from the
    // RedCurtain Supabase project (table eel_daily_puzzles; the server only
    // hands out days that have started, and the last 7 for catching up).
    daily: {
      url: 'https://ikekuyyvunkulgvhwpqi.supabase.co',
      key: 'sb_publishable_LaZ5-yxMEFhRbjFnw3QKpw_v_GZOTGW', // publishable: safe in the app
      // A daily puzzle pays like a level of its size (pearls.level), times this.
      scale: 2,
      allFour: 50, // bonus for solving all four of a day
      catchUpDays: 7,
    },
    hints: {
      // Free hints each day (unused ones don't carry over).
      freePerDay: 3,
      // Hints for watching an ad, and how many such ads a day.
      perRewardedAd: 1,
      maxRewardedPerDay: 10,
      // Once a day: watch an ad for this many extra hints.
      dailyBonus: 3,
    },
    // Watch an ad to skip a level (difficulty numbers: 0 Easy, 1 Medium, 2 Hard, 3 Insane).
    skip: { enabled: true, tiers: [2, 3] },
    // The starter bundle, offered once after this many levels are finished.
    starter: { afterLevels: 10, hints: 25 },
    // Pearls, for the aquarium. Per level finished, by difficulty (Easy,
    // Medium, Hard, Insane), plus bonuses for a first clear and a best-possible solve.
    pearls: {
      // A level pays by its size, so bigger (slower) levels pay more: base + perEel for each
      // eel, times the difficulty's tier factor (Easy, Medium, Hard, Insane), rounded (to 5s
      // from 20 up). bestSolve: the share added for a best-possible solve (once per level);
      // replay: the share paid for finishing it again.
      level: { base: 5, perEel: 0.5, tier: [1, 1.1, 1.2, 1.3], bestSolve: 0.25, replay: 0.1 },
      // The daily streak: solve this many levels in a day for that day's bonus. Day 1, 2, 3...
      // of a streak pays these (the last repeats), plus a weekly bonus every 7th day.
      // A streak broken by one missed day can be saved once by watching an ad.
      streak: { levels: 3, rewards: [10, 20, 30, 40, 50], weekly: 100, saver: true },
      // Feeding the aquarium fish, once a day.
      feedDaily: 10,
      // Pearl Rush: watch an ad for this many minutes (real time, whatever the player is doing;
      // the clock stops only while an ad shows) of level and daily puzzle pearls times
      // multiplier; perDay rushes a day.
      rush: { minutes: 10, perDay: 3, multiplier: 2 },
      // Pearl packs in the shop.
      packs: { pearls500: 1000, pearls3000: 6000 },
    },
    // Real purchases, through RevenueCat (see store.js). keys: RevenueCat's public SDK keys
    // for each app (Project settings > API keys: "goog_…" for Android, "appl_…" for iOS);
    // left empty, the shop uses stand-in purchases. products: the store product IDs.
    store: {
      keys: { android: 'goog_wWsQgCFLMfzCQOfLTWRpDYqFoyn', ios: 'appl_mthWWPggRDRGmyrNCzsZottyJup' },
      adsEntitlement: 'no_ads',
      products: { removeAds: 'remove_ads', starter: 'starter_bundle', hints10: 'hints_10', hints50: 'hints_50', hints150: 'hints_150', pearls500: 'pearls_500', pearls3000: 'pearls_3000' },
    },
    // Aquarium prices in pearls (any not listed use aquarium-items.js's own; tanks as "tank:marine").
    aquariumPrices: {},
    // Prices as shown (the stores set the real ones).
    prices: { removeAds: '$3.99', hints10: '$0.99', hints50: '$2.99', hints150: '$5.99', starter: '$4.99', pearls500: '$0.99', pearls3000: '$4.99' },
  };

  const CACHE_KEY = 'arrow-escape-remote-config-v1';
  // The live copy on the web site; the app (which has no web address of its
  // own) fetches it from here too.
  const REMOTE_URL = 'https://peterg76123.github.io/Simple-Web-Game/remote-config.json';

  const merge = (base, extra) => {
    if (!extra || typeof extra !== 'object') return base;
    const out = Array.isArray(base) ? base.slice() : { ...base };
    for (const [k, v] of Object.entries(extra)) {
      out[k] = v && typeof v === 'object' && !Array.isArray(v) && base[k] && typeof base[k] === 'object' ? merge(base[k], v) : v;
    }
    return out;
  };

  let values = DEFAULTS;
  try { values = merge(DEFAULTS, JSON.parse(root.localStorage.getItem(CACHE_KEY))); } catch (e) { /* none saved */ }

  const listeners = [];
  const Config = {
    get(pathText) {
      return pathText.split('.').reduce((v, k) => (v == null ? v : v[k]), values);
    },
    all: () => values,
    onChange: (fn) => listeners.push(fn),
  };
  root.ArrowConfig = Config;

  // Fetch the latest settings (quietly: offline or missing just keeps what we have).
  const isApp = !!(root.Capacitor && root.Capacitor.isNativePlatform && root.Capacitor.isNativePlatform());
  const url = isApp || location.protocol === 'file:' ? REMOTE_URL : 'remote-config.json';
  if (root.fetch && location.protocol !== 'file:') {
    fetch(url + '?t=' + Date.now(), { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((remote) => {
        if (!remote) return;
        values = merge(DEFAULTS, remote);
        try { root.localStorage.setItem(CACHE_KEY, JSON.stringify(remote)); } catch (e) { /* ignore */ }
        listeners.forEach((fn) => fn(values));
      })
      .catch(() => {});
  }
})(window);
