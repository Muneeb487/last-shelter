/* Skarnhold Android app: the parts that only the Play Store app has.
 * Google login through the phone's browser, the back button, ads and in-app items.
 * Copyright (c) 2026 Muhammad Muneeb. All rights reserved.
 * The app opens the game from the website, so every website update reaches the app by itself.
 * This file is served by the website (it does nothing in a normal browser).
 * android-app/tools/make_native.py writes the IDs from ids.json into {"admob_app_id": "ca-app-pub-3940256099942544~3347511713", "admob_rewarded_id": "ca-app-pub-3940256099942544/5224354917", "admob_interstitial_id": "ca-app-pub-3940256099942544/1033173712", "product_remove_ads": "remove_ads", "product_coins_300": "coins_300", "version_code": 2, "version_name": "11.1"} below. */
(function () {
  "use strict";
  var IDS = {"admob_app_id": "ca-app-pub-3940256099942544~3347511713", "admob_rewarded_id": "ca-app-pub-3940256099942544/5224354917", "admob_interstitial_id": "ca-app-pub-3940256099942544/1033173712", "product_remove_ads": "remove_ads", "product_coins_300": "coins_300", "version_code": 2, "version_name": "11.1"};
  var C = window.Capacitor;
  if (!C || !C.isNativePlatform || !C.isNativePlatform()) return;

  var P = C.Plugins || {}, App = P.App, Browser = P.Browser, AdMob = P.AdMob, AppUpdate = P.AppUpdate;
  try { console.log("SKAPP native ready"); } catch (e) {}
  var CB = "com.muneeb.skarnhold://auth";
  var K = "skarnhold-app:";
  function get(k, d) { try { var v = localStorage.getItem(K + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }
  function put(k, v) { try { localStorage.setItem(K + k, JSON.stringify(v)); } catch (e) {} }
  function game() { return window.__SKG || null; }
  function now() { return Date.now(); }
  function inRun(g) { return !!(g && g.S && !(g.match && g.match.on) && /^(story|hardcore|endless|challenge)$/.test(g.S.mode || "")); }
  function toast(t) { var g = game(); try { g && g.toast ? g.toast(t, "good") : 0; } catch (e) {} }

  /* ---------- Google login ----------
   * Google does not allow its sign-in page inside an app's web view, so the page opens in the
   * phone's browser and comes back to the app through com.muneeb.skarnhold://auth. */
  window.SkNative = {
    google: function (sb) {
      return sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: CB, skipBrowserRedirect: true, queryParams: { prompt: "select_account" } } })
        .then(function (r) { if (r && r.data && r.data.url && Browser) Browser.open({ url: r.data.url }); return r; });
    }
  };
  function back(url) {
    if (!url || url.indexOf(CB) !== 0) return;
    try { Browser && Browser.close(); } catch (e) {}
    var q = url.slice(CB.length), h = "";
    var i = q.indexOf("#"); if (i >= 0) { h = q.slice(i + 1); q = q.slice(0, i); }
    q = q.replace(/^[/?]+/, "");
    if (h && !q) q = h; // errors can come after #
    if (q) location.replace(location.origin + location.pathname + "?" + q);
  }
  if (App) {
    App.addListener("appUrlOpen", function (e) { back(e && e.url); });
    App.getLaunchUrl && App.getLaunchUrl().then(function (r) { r && back(r.url); }).catch(function () {});
  }

  /* ---------- Back button: close the open panel or pause, like Escape on a keyboard ---------- */
  function esc() {
    var t = document.activeElement && document.activeElement !== document.body ? document.activeElement : document.body;
    ["keydown", "keyup"].forEach(function (type) { t.dispatchEvent(new KeyboardEvent(type, { key: "Escape", code: "Escape", keyCode: 27, bubbles: true, cancelable: true })); });
  }
  if (App) App.addListener("backButton", function () {
    var g = game();
    if (shop.open) return shop.hide();
    if (g && g.state === "menu" && !(g.ui && g.ui.current && g.ui.current !== "menu")) return App.minimizeApp();
    esc();
  });

  /* ---------- Sound: quiet while an ad plays ---------- */
  function hush(on) { var g = game(); try { var x = g && g.audio && g.audio.ctx; if (x) on ? x.suspend() : x.resume(); } catch (e) {} }

  /* ---------- Ads (AdMob) ----------
   * Rewarded: only when the player taps "Watch an ad". Interstitial: at most one every 4 minutes,
   * only when a run or match has ended, never in the first 3 minutes after opening the app,
   * and never for players who bought Remove ads. */
  var ads = { ok: false, rew: false, int: false, lastInt: now(), privacy: false };
  var REWARD = 25, DAILY = 8, GAP_REWARD = 60e3, GAP_INT = 240e3;
  function noAds() { return !!get("noads", false); }
  function loadRew() { if (!ads.ok || ads.rew) return; AdMob.prepareRewardVideoAd({ adId: IDS.admob_rewarded_id }).then(function () { ads.rew = true; ui(); }).catch(function () { setTimeout(loadRew, 60e3); }); }
  function loadInt() { if (!ads.ok || ads.int || noAds()) return; AdMob.prepareInterstitial({ adId: IDS.admob_interstitial_id }).then(function () { ads.int = true; }).catch(function () { setTimeout(loadInt, 60e3); }); }
  function adsStart() {
    if (!AdMob) return;
    AdMob.initialize({}).then(function () {
      return AdMob.requestConsentInfo().then(function (c) {
        ads.privacy = c && c.privacyOptionsRequirementStatus === "REQUIRED";
        if (c && c.isConsentFormAvailable && c.status === "REQUIRED") return AdMob.showConsentForm().then(function (c2) { return c2 || c; });
        return c;
      }).catch(function () { return null; });
    }).then(function (c) {
      if (c && c.canRequestAds === false) return;
      ads.ok = true; loadRew(); loadInt(); ui();
    }).catch(function () {});
  }
  function today() { var d = new Date(); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }
  function rewardsLeft() { var r = get("rew", { d: "", n: 0, t: 0 }); return r.d === today() ? DAILY - r.n : DAILY; }
  function watch() {
    var g = game();
    if (!ads.rew || !inRun(g)) return;
    var r = get("rew", { d: "", n: 0, t: 0 });
    if (r.d !== today()) r = { d: today(), n: 0, t: 0 };
    if (r.n >= DAILY || now() - r.t < GAP_REWARD) return;
    var got = false;
    hush(true);
    var l = AdMob.addListener("onRewardedVideoAdReward", function () { got = true; });
    AdMob.showRewardVideoAd().then(function (item) { got = got || !!item; })
      .catch(function () {})
      .then(function () {
        hush(false); ads.rew = false;
        Promise.resolve(l).then(function (h) { h && h.remove && h.remove(); });
        if (got) { r.n++; r.t = now(); put("rew", r); coins(REWARD, "+" + REWARD + " coins. Thank you for watching"); }
        loadRew(); ui();
      });
  }
  var lastState = "";
  function interstitial() {
    if (!ads.int || noAds() || now() - ads.lastInt < GAP_INT || now() - started < 180e3) return;
    ads.int = false; ads.lastInt = now(); hush(true);
    AdMob.showInterstitial().catch(function () {}).then(function () { hush(false); loadInt(); });
  }

  /* ---------- In-app items (Google Play Billing) ---------- */
  var bill = { ready: false, store: null };
  function coins(n, msg) { put("coins", (get("coins", 0) | 0) + n); payOut(msg); }
  function payOut(msg) {
    var g = game(), due = get("coins", 0) | 0;
    if (!due || !inRun(g) || !g.give) return;
    var have = (g.S.inv && g.S.inv.coin) | 0, room = Math.max(0, 999 - have), n = Math.min(due, room);
    if (!n) return;
    try { g.give("coin", n); put("coins", due - n); toast(msg || ("+" + n + " coins added")); } catch (e) {}
  }
  function billStart() {
    var CP = window.CdvPurchase; if (!CP || !CP.store) return;
    var store = CP.store, T = CP.ProductType, G = CP.Platform.GOOGLE_PLAY;
    bill.store = store;
    store.register([
      { id: IDS.product_remove_ads, type: T.NON_CONSUMABLE, platform: G },
      { id: IDS.product_coins_300, type: T.CONSUMABLE, platform: G }
    ]);
    store.when()
      .productUpdated(function () { ui(); })
      .approved(function (t) {
        (t.products || []).forEach(function (p) {
          if (p.id === IDS.product_coins_300) coins(300, "+300 coins added. Thank you for your support");
          if (p.id === IDS.product_remove_ads) { put("noads", true); toast("Ads removed. Thank you for your support"); }
        });
        t.finish();
      })
      .receiptUpdated(function () { if (store.owned(IDS.product_remove_ads)) put("noads", true); ui(); });
    store.initialize([G]).then(function () { bill.ready = true; ui(); });
  }
  function buy(id) {
    var s = bill.store, p = s && s.get(id), o = p && p.getOffer();
    if (!o) return toast("The shop is not available right now");
    o.order().then(function (err) { if (err && err.code !== window.CdvPurchase.ErrorCode.PAYMENT_CANCELLED) toast("The purchase did not go through"); });
  }
  function price(id) { var p = bill.store && bill.store.get(id); return p && p.pricing ? p.pricing.price : ""; }

  /* ---------- Buttons added to the game's own pause screen ---------- */
  var shop = { open: false, hide: function () { shop.open = false; ui(); } };
  var css = null;
  function style() {
    if (css) return; css = document.createElement("style");
    css.textContent = "#skapp{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:8px;margin-top:4px}#skapp button{flex:1 1 45%}#skapp .x{display:none;flex-basis:100%;gap:8px;flex-wrap:wrap}#skapp.o .x{display:flex}#skapp .x button{flex:1 1 30%}";
    document.head.appendChild(css);
  }
  function el() {
    var panel = document.querySelector("#panel.show #box"), stack = panel && panel.querySelector(".stack");
    if (!stack) return null;
    var d = stack.querySelector("#skapp");
    if (d) return d;
    style();
    d = document.createElement("div"); d.id = "skapp";
    d.innerHTML = '<button class="go" data-sk="watch"></button><button data-sk="shop">Shop</button>' +
      '<div class="x"><button data-sk="noads"></button><button data-sk="coins"></button><button data-sk="privacy">Ad privacy choices</button></div>';
    d.addEventListener("click", function (e) {
      var t = e.target && e.target.closest && e.target.closest("[data-sk]"); if (!t) return;
      e.stopPropagation(); e.preventDefault();
      var a = t.getAttribute("data-sk");
      if (a === "watch") watch();
      else if (a === "shop") { shop.open = !shop.open; ui(); }
      else if (a === "noads") buy(IDS.product_remove_ads);
      else if (a === "coins") buy(IDS.product_coins_300);
      else if (a === "privacy") AdMob.showPrivacyOptionsForm().catch(function () {});
    }, true);
    var save = stack.querySelector('[data-a="savenow"]');
    save && save.nextSibling ? stack.insertBefore(d, save.nextSibling) : stack.appendChild(d);
    return d;
  }
  function ui() {
    if (!document.body) return;
    var g = game(), show = !!(g && g.state === "pause" && g.ui && g.ui.current === "pause" && inRun(g));
    if (!show) { shop.open = false; return; }
    var d = el(); if (!d) return;
    d.classList.toggle("o", shop.open);
    var w = d.querySelector('[data-sk="watch"]'), left = rewardsLeft();
    w.textContent = !ads.ok ? "Free coins (needs internet)" : left > 0 ? "Watch an ad: +" + REWARD + " coins" : "No more free coins today";
    w.disabled = !ads.rew || left <= 0;
    var n = d.querySelector('[data-sk="noads"]'), c = d.querySelector('[data-sk="coins"]');
    n.style.display = noAds() ? "none" : "";
    n.textContent = "Remove ads " + price(IDS.product_remove_ads);
    c.textContent = "300 coins " + price(IDS.product_coins_300);
    n.disabled = c.disabled = !bill.ready;
    d.querySelector('[data-sk="privacy"]').style.display = ads.privacy ? "" : "none";
  }

  /* ---------- A new version of the app itself on Google Play: Play's own update screen ---------- */
  function appUpdate() {
    if (!AppUpdate) return;
    AppUpdate.getAppUpdateInfo().then(function (i) {
      if (!i || i.updateAvailability !== 2) return; // 2 = an update is available
      var b = document.createElement("div");
      b.style.cssText = "position:fixed;left:50%;top:max(10px,env(safe-area-inset-top));transform:translateX(-50%);z-index:400;background:#0f1c29f2;color:#f2f7fb;border:1px solid #ffb02e;border-radius:14px;padding:10px 12px;display:flex;gap:10px;align-items:center;font:600 15px/1.2 Barlow,system-ui,sans-serif";
      b.innerHTML = '<span>A new version of Skarnhold is ready</span><button style="background:#ffb02e;color:#1b100a;border:0;border-radius:10px;padding:8px 14px;font:inherit">Update</button><button aria-label="Later" style="background:none;color:#cfe0e8;border:0;font:inherit">Later</button>';
      var bs = b.querySelectorAll("button");
      bs[0].onclick = function () { b.remove(); (i.immediateUpdateAllowed ? AppUpdate.performImmediateUpdate() : AppUpdate.openAppStore()).catch(function () { AppUpdate.openAppStore().catch(function () {}); }); };
      bs[1].onclick = function () { b.remove(); };
      document.body.appendChild(b);
    }).catch(function () {});
  }
  setTimeout(appUpdate, 8000);

  var started = now();
  if (/apptest/.test(location.hash)) { started = 0; GAP_INT = 0; GAP_REWARD = 0; ads.lastInt = 0; } // only for automatic tests
  setInterval(function () {
    var g = game(), s = g ? g.state : "";
    if (s !== lastState) {
      if (s === "over" && lastState === "play") setTimeout(interstitial, 1500);
      lastState = s;
    }
    ui(); payOut();
  }, 700);

  document.addEventListener("deviceready", billStart, false);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { adsStart(); ui(); });
  else { adsStart(); ui(); }
})();
