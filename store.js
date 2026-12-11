/*
 * Real in-app purchases, through RevenueCat (Google Play and the App Store).
 *
 *   ArrowStore.live            true in the phone app once RevenueCat is set up
 *   ArrowStore.price(product)  the store's price for a product, e.g. "$3.99" (else the one in the settings)
 *   ArrowStore.buy(product)    resolves 'ok', 'cancelled' or 'failed'
 *   ArrowStore.restore()       resolves true if "Remove ads" was found and given back
 *
 * Products are the game's names (removeAds, starter, hints10, hints50,
 * hints150, pearls500, pearls3000); store.products in the settings maps them
 * to the product IDs set up in Google Play / App Store Connect and RevenueCat.
 * "Remove ads" and the starter bundle unlock the RevenueCat entitlement
 * store.adsEntitlement ("no_ads"), which is how they come back after a
 * reinstall or on a new phone.
 *
 * On the web, or before the RevenueCat keys are filled in (store.keys in
 * config.js), `live` is false and the shop's stand-in purchases are used.
 */
(function (root) {
  'use strict';
  const cfg = (p) => root.ArrowConfig.get(p);
  const Cap = root.Capacitor;
  const native = !!(Cap && Cap.isNativePlatform && Cap.isNativePlatform());
  const platform = native ? Cap.getPlatform() : 'web';
  const RC = native && Cap.Plugins ? Cap.Plugins.Purchases : null;
  const key = () => (cfg('store.keys') || {})[platform] || '';

  const products = {}; // game product -> RevenueCat StoreProduct
  let ready = null;
  let initError = '';

  // What went wrong, in full (code, message, underlying store error), kept as the
  // game's "last error" so testers can see it in Settings and in the failure dialog.
  const describe = (e) => {
    if (!e) return 'unknown error';
    const bits = [e.code, e.message, e.underlyingErrorMessage, e.readableErrorCode].filter((x) => x !== undefined && x !== null && x !== '');
    return [...new Set(bits.map(String))].join(' | ') || String(e);
  };
  function note(msg) {
    Store.lastError = msg;
    const at = new Date().toLocaleString('en-AU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    try { localStorage.setItem('eel-last-error-v1', JSON.stringify({ at, msg: ('Purchase: ' + msg).slice(0, 400) })); } catch (err) { /* storage blocked */ }
  }

  const Store = {
    live: false,
    lastError: '',
    price(product) {
      const p = products[product];
      return p && p.priceString ? p.priceString : (cfg('prices') || {})[product];
    },
    async buy(product) {
      await ready;
      const p = products[product];
      if (!Store.live || !p) {
        note(`${Store.live ? 'product not loaded' : 'store not ready'}: ${product} (loaded: ${Object.keys(products).join(', ') || 'none'})${initError ? '; ' + initError : ''}`);
        return 'failed';
      }
      const started = Date.now();
      try {
        const { customerInfo } = await RC.purchaseStoreProduct({ product: p });
        noteAds(customerInfo);
        return 'ok';
      } catch (e) {
        const cancelled = e && (e.userCancelled || e.code === '1' || e.code === 1 || /cancel/i.test(e.message || ''));
        if (cancelled) return 'cancelled';
        note(`buy ${product}: ${describe(e)}`);
        // The store may have taken the payment even though the check afterwards
        // failed (e.g. a slow or flaky connection). Ask again before saying it failed.
        return (await paidAfterAll(product, p, started)) ? 'ok' : 'failed';
      }
    },
    async restore() {
      await ready;
      if (!Store.live) return false;
      try {
        const { customerInfo } = await RC.restorePurchases();
        return noteAds(customerInfo, { sync: true });
      } catch (e) { return false; }
    },
  };

  // After an error: did the purchase go through anyway? "Remove ads" and the
  // starter bundle show up as the entitlement; packs as a fresh transaction.
  async function paidAfterAll(product, p, started) {
    for (const wait of [0, 1500, 4000]) {
      if (wait) await new Promise((r) => setTimeout(r, wait));
      try {
        const { customerInfo: info } = await RC.getCustomerInfo();
        if ((product === 'removeAds' || product === 'starter') && noteAds(info)) return true;
        const id = p.identifier.split(':')[0];
        const fresh = (info && info.nonSubscriptionTransactions || []).some((t) =>
          (t.productIdentifier || '').split(':')[0] === id &&
          Date.parse(t.purchaseDate) >= started - 60000);
        if (fresh) return true;
      } catch (e) { /* try again */ }
    }
    return false;
  }

  // Whether this store account owns "Remove ads" (or the starter bundle): make sure the
  // game agrees. With sync (a fresh answer from the store, at start-up or Restore), a
  // refunded or revoked purchase also brings the ads back.
  function noteAds(info, { sync = false } = {}) {
    const ent = cfg('store.adsEntitlement') || 'no_ads';
    const active = !!(info && info.entitlements && info.entitlements.active && info.entitlements.active[ent]);
    if (active && !root.ArrowWallet.adsRemoved()) root.ArrowWallet.grant('removeAds');
    if (sync && !active && root.ArrowWallet.adsRemoved()) root.ArrowWallet.revokeAds();
    return active;
  }

  if (RC && key()) {
    ready = (async () => {
      try {
        await RC.configure({ apiKey: key() });
        const ids = cfg('store.products') || {};
        const { products: list } = await RC.getProducts({ productIdentifiers: Object.values(ids), type: 'NON_SUBSCRIPTION' });
        for (const [name, id] of Object.entries(ids)) {
          const p = list.find((x) => x.identifier === id || x.identifier.split(':')[0] === id);
          if (p) products[name] = p;
        }
        Store.live = list.length > 0;
        const { customerInfo } = await RC.getCustomerInfo();
        noteAds(customerInfo, { sync: true });
      } catch (e) { Store.live = false; initError = 'setup: ' + describe(e); note(initError); }
    })();
  } else {
    ready = Promise.resolve();
  }

  root.ArrowStore = Store;
})(window);
