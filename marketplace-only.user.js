// ==UserScript==
// @name         Marketplace Only
// @description  Locks facebook.com to Marketplace and hides the feed, Reels, Watch, Groups and other distractions.
// @version      1.4.0
// @match        *://*.facebook.com/*
// @run-at       document-start
// @inject-into  content
// @noframes
// ==/UserScript==

// Same idea as the Chrome extension, in one file, for Safari on
// iPhone/iPad/Mac via the free "Userscripts" app.
//
// v1.4: built against the real signed-in mobile layout.
//  - The mobile site briefly switches the address to "facebook.com/" for the
//    search screen and the photo viewer, so "/" is only blocked on a full
//    page load, never during in-app navigation.
//  - Hides the six top tabs (feed, friends, messages, reels, notifications,
//    marketplace) by their exact "N of 6" labels.
//  - Hides the pinned "Open app" bar and dismisses the
//    "Facebook is better on the app" pop-up by tapping "Not now".
//  - Much lighter page scanning, so scrolling stays smooth.

(function () {
  "use strict";

  const HOME = location.origin + "/marketplace/";

  // ---------------------------------------------------------------------------
  // 1. Navigation
  // ---------------------------------------------------------------------------
  // Blocked only when you open them directly (full page load)
  const BLOCKED_ON_LOAD = ["/", "/home.php", "/index.php"];
  // Blocked always
  const BLOCKED_PREFIXES = [
    "/watch", "/video", "/videos", "/reel", "/reels",
    "/groups", "/gaming", "/friends", "/notifications",
    "/stories", "/story.php", "/bookmarks", "/menu", "/feeds",
    "/memories", "/onthisday", "/events", "/pages", "/news",
  ];

  function cleanPath(url) {
    return url.pathname.replace(/\/+$/, "") || "/";
  }

  function isMarketplace(url) {
    return /marketplace/i.test(url.pathname + url.search);
  }

  function isBlockedSection(url) {
    if (isMarketplace(url)) return false;
    const path = cleanPath(url);
    return BLOCKED_PREFIXES.some((p) => path === p || path.startsWith(p + "/") || path.startsWith(p + "."));
  }

  // Full page load: also send the bare home/feed address to Marketplace
  if (!isMarketplace(location) &&
      (BLOCKED_ON_LOAD.includes(cleanPath(location)) || BLOCKED_ON_LOAD.includes(location.pathname) || isBlockedSection(location))) {
    location.replace(HOME);
  }

  // Links into blocked sections do nothing
  document.addEventListener(
    "click",
    (e) => {
      const a = e.target.closest && e.target.closest("a[href]");
      if (!a) return;
      let url;
      try { url = new URL(a.href, location.href); } catch { return; }
      if (url.hostname.endsWith("facebook.com") && isBlockedSection(url)) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    },
    true
  );

  // In-app navigation: only the clearly distracting sections
  let lastHref = location.href;
  function checkRoute() {
    if (location.href === lastHref) return;
    lastHref = location.href;
    if (isBlockedSection(location)) location.replace(HOME);
  }
  setInterval(checkRoute, 500);
  window.addEventListener("popstate", checkRoute);

  // ---------------------------------------------------------------------------
  // 2. Desktop layout: hide by stable hrefs / aria-labels
  // ---------------------------------------------------------------------------
  const css = `
    div[role="banner"] a[href="/"],
    div[role="banner"] a[href="https://www.facebook.com/"],
    div[role="banner"] a[href*="/watch"], div[role="banner"] a[href*="/video"],
    div[role="banner"] a[href*="/reel"], div[role="banner"] a[href*="/gaming"],
    div[role="banner"] a[href*="/friends"], div[role="banner"] a[href*="/groups"],
    div[role="banner"] [aria-label="Notifications"],
    div[role="banner"] [aria-label^="Notifications,"],
    div[role="banner"] [aria-label="Menu"],
    [aria-label="New message"],
    div[data-pagelet="ChatTab"],
    div[data-pagelet="Stories"],
    [data-mpo-hidden]
    { display: none !important; }
  `;
  const style = document.createElement("style");
  style.textContent = css;
  (document.head || document.documentElement).appendChild(style);

  // ---------------------------------------------------------------------------
  // 3. Mobile layout
  // ---------------------------------------------------------------------------
  const HIDDEN = "data-mpo-hidden";
  const hide = (el) => el && el.setAttribute(HIDDEN, "");

  function isPinned(el) {
    const pos = getComputedStyle(el).position;
    return pos === "fixed" || pos === "sticky";
  }

  // Text nodes containing a phrase (native XPath: fast even on long pages)
  function textNodes(phrase) {
    const out = [];
    const snap = document.evaluate(
      "//body//text()[contains(., '" + phrase + "')]",
      document, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null
    );
    for (let i = 0; i < snap.snapshotLength; i++) out.push(snap.snapshotItem(i));
    return out;
  }

  let dismissedSheet = false;

  function clean() {
    // a) The six top tabs: "feed, 1,800 new, 1 of 6" ... "marketplace, 6 of 6".
    //    They share a row with the Marketplace header + search, so only the
    //    tabs themselves are hidden.
    document.querySelectorAll("[role='tab'][aria-label]").forEach((t) => {
      if (/\b\d+ of \d+$/.test(t.getAttribute("aria-label"))) {
        hide(t);
        // The row has a fixed height; let it shrink so no blank gap is left
        const bar = t.closest("[role='tablist']");
        if (bar) bar.style.setProperty("height", "auto", "important");
      }
    });

    // b) Pinned "Open app" / "Get app" bars
    ["Open app", "Get app", "Use Facebook app"].forEach((phrase) => {
      textNodes(phrase).forEach((node) => {
        let el = node.parentElement;
        for (let p = el; p && p !== document.body; p = p.parentElement) {
          if (isPinned(p)) { hide(p); return; }
        }
        const btn = el && el.closest("[role='button'], a, button");
        if (btn && !/search/i.test(btn.getAttribute("aria-label") || "")) hide(btn);
      });
    });

    // c) "Facebook is better on the app" pop-up: tap "Not now" so it closes
    //    properly (hiding it can leave a grey overlay that blocks taps)
    if (!dismissedSheet) {
      textNodes("better on the app").forEach((node) => {
        for (let p = node.parentElement, i = 0; p && p !== document.body && i < 15; p = p.parentElement, i++) {
          const notNow = [...p.querySelectorAll("[role='button'], button")]
            .find((b) => /^not now$/i.test((b.textContent || "").trim()) || /^not now$/i.test(b.getAttribute("aria-label") || ""));
          if (notNow) { notNow.click(); dismissedSheet = true; return; }
        }
      });
    }

    // d) App-store / deep links, and Safari's own app banner
    document.querySelectorAll("a[href^='fb://'], a[href^='intent:'], a[href*='apps.apple.com'], a[href*='itunes.apple.com']")
      .forEach(hide);
    document.querySelectorAll("meta[name='apple-itunes-app']").forEach((m) => m.remove());
  }

  // Re-run as Facebook renders, at most every 400 ms so scrolling stays smooth
  let timer = null;
  new MutationObserver(() => {
    if (timer) return;
    timer = setTimeout(() => { timer = null; clean(); }, 400);
  }).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener("DOMContentLoaded", clean);
})();
