// ==UserScript==
// @name         Marketplace Only
// @description  Locks facebook.com to Marketplace and hides the feed, Reels, Watch, Groups and other distractions.
// @version      1.0.0
// @match        *://*.facebook.com/*
// @run-at       document-start
// @inject-into  content
// @noframes
// ==/UserScript==

// Same logic as the Chrome extension (content.js + hide.css), in one file,
// for Safari on iPhone/iPad/Mac via the free "Userscripts" app.

(function () {
  "use strict";

  const HOME = location.origin + "/marketplace/";

  const ALLOWED_PREFIXES = [
    "/marketplace",
    "/messages",
    "/login",
    "/checkpoint",
    "/two_step_verification",
    "/recover",
    "/logout",
    "/settings",
    "/privacy",
    "/help",
    "/ajax",
    "/dialog",
    "/photo",
  ];

  function isAllowed(pathname) {
    return ALLOWED_PREFIXES.some(
      (p) => pathname === p || pathname.startsWith(p + "/")
    );
  }

  function enforce() {
    if (!isAllowed(location.pathname)) location.replace(HOME);
  }

  // 1. Full page loads
  enforce();

  // 2. Block taps on links that leave Marketplace
  document.addEventListener(
    "click",
    (e) => {
      const a = e.target.closest && e.target.closest("a[href]");
      if (!a) return;
      let url;
      try {
        url = new URL(a.href, location.href);
      } catch {
        return;
      }
      if (!url.hostname.endsWith("facebook.com")) return;
      if (!isAllowed(url.pathname)) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    },
    true
  );

  // 3. Catch in-app route changes
  let lastPath = location.pathname;
  setInterval(() => {
    if (location.pathname !== lastPath) {
      lastPath = location.pathname;
      enforce();
    }
  }, 400);
  window.addEventListener("popstate", enforce);

  // 4. Hide non-Marketplace UI (desktop + mobile layouts).
  //    Targets hrefs and aria-labels because FB's class names are randomized.
  const css = `
    div[role="banner"] a[href="/"],
    div[role="banner"] a[href="https://www.facebook.com/"],
    a[href*="/watch"], a[href*="/video"], a[href*="/reel"],
    a[href*="/gaming"], a[href*="/friends"],
    div[role="banner"] a[href*="/groups"],
    [aria-label="Notifications"], [aria-label^="Notifications,"],
    div[role="banner"] [aria-label="Menu"],
    [aria-label="New message"],
    div[data-pagelet="ChatTab"],
    div[data-pagelet="Stories"], div[aria-label="Stories"], div[aria-label="Reels"]
    { display: none !important; }
  `;
  const style = document.createElement("style");
  style.textContent = css;
  (document.head || document.documentElement).appendChild(style);
})();
