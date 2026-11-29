/*
 * Asks happy players to rate the game, with the stores' own review pop-up
 * (Google Play's in-app review / Apple's rating prompt), at a happy moment:
 * just after solving a level without a hint, once they've solved 10 levels
 * and have had the game a couple of days. At most 3 times ever, 4 months apart
 * (the stores also limit how often the pop-up really shows). Only in the apps.
 * Tunable in the settings (remote-config.json): review: { enabled, minLevels, minDays }.
 */
(function (root) {
  'use strict';
  const KEY = 'eel-review-v1';
  const DAY = 864e5;
  const Cap = root.Capacitor;
  const native = !!(Cap && Cap.isNativePlatform && Cap.isNativePlatform());
  const plugin = native && Cap.Plugins ? Cap.Plugins.InAppReview : null;
  const load = () => { try { return JSON.parse(root.localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  const save = (s) => { try { root.localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* ignore */ } };
  const first = load();
  if (!first.since) { first.since = Date.now(); save(first); }

  function happyMoment({ levels, hints }) {
    if (!plugin || hints > 0) return;
    const cfg = (root.ArrowConfig && root.ArrowConfig.get('review')) || {};
    if (cfg.enabled === false) return;
    const s = load();
    const asked = s.asked || [];
    if (levels < (cfg.minLevels || 10)) return;
    if (Date.now() - (s.since || Date.now()) < (cfg.minDays == null ? 2 : cfg.minDays) * DAY) return;
    if (asked.length >= 3 || (asked.length && Date.now() - asked[asked.length - 1] < 120 * DAY)) return;
    s.asked = asked.concat(Date.now());
    save(s);
    plugin.requestReview().catch(() => {});
  }

  root.ArrowReview = { happyMoment };
})(window);
