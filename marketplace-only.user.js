// ==UserScript==
// @name         Marketplace Only
// @description  Locks facebook.com to Marketplace and hides the feed, Reels, Watch, Groups and other distractions.
// @version      1.1.0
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

  // 5. Mobile layout cleanup (iPhone Safari).
  //    The mobile site doesn't use stable hrefs for its top icons, so we
  //    match by accessible label and visible text instead.

  // Top-bar / tab-bar icons to remove. Anything mentioning "marketplace"
  // is always kept (e.g. the "Search Marketplace" box).
  const TOP_ICON_LABELS = [
    "home", "facebook", "video", "watch", "reels", "friends", "groups",
    "gaming", "notifications", "menu", "messenger", "chats", "messages",
    "search", "search facebook", "create", "make a post", "create a post",
    "stories", "news feed", "feeds", "profile", "your profile",
  ];

  // Text of the "open in the app" prompts.
  const OPEN_APP_TEXT = /^(open( in)?( the)? app|use (the )?app|get (the )?app|open facebook( app)?|switch to (the )?app)$/i;

  const HIDDEN = "data-mpo-hidden";

  function hide(el) {
    if (el && !el.hasAttribute(HIDDEN)) {
      el.setAttribute(HIDDEN, "");
      el.style.setProperty("display", "none", "important");
    }
  }

  function keeps(el) {
    // Never hide anything that holds a search box or mentions Marketplace.
    if (el.querySelector && el.querySelector("input, textarea, [role='searchbox'], [role='search']")) return true;
    const label = (el.getAttribute && el.getAttribute("aria-label")) || "";
    return /marketplace/i.test(label);
  }

  function isPinned(el) {
    const pos = getComputedStyle(el).position;
    return pos === "fixed" || pos === "sticky";
  }

  function clean() {
    // a) Top icons, matched by aria-label (exact, or "Notifications, 3 new" style)
    document.querySelectorAll("[aria-label]").forEach((el) => {
      if (el.hasAttribute(HIDDEN) || keeps(el)) return;
      const label = el.getAttribute("aria-label").trim().toLowerCase();
      const base = label.split(/[,(]/)[0].trim();
      if (TOP_ICON_LABELS.includes(label) || TOP_ICON_LABELS.includes(base)) {
        hide(el.closest("a, [role='link'], [role='button'], [role='tab']") || el);
      }
    });

    // b) Whole nav/tab bars and the top banner, once they hold no search box
    document.querySelectorAll("[role='tablist'], [role='navigation'], [role='banner']").forEach((bar) => {
      if (!bar.hasAttribute(HIDDEN) && !keeps(bar)) hide(bar);
    });

    // c) Facebook logo / home links
    document.querySelectorAll("a[href='/'], a[href='https://m.facebook.com/'], a[href='https://www.facebook.com/'], a[href^='/home'], a[href*='/home.php']")
      .forEach((a) => hide(a));

    // d) "Open App" buttons and banners: hide the pinned bar they sit in
    document.querySelectorAll("a, button, [role='button'], [role='link'], span, div").forEach((el) => {
      if (el.hasAttribute(HIDDEN) || el.children.length > 3) return;
      const text = (el.textContent || "").trim();
      if (text.length > 30 || !OPEN_APP_TEXT.test(text)) return;
      let target = el.closest("a, button, [role='button'], [role='link']") || el;
      for (let p = target; p && p !== document.body; p = p.parentElement) {
        if (isPinned(p)) { target = p; break; }
      }
      hide(target);
    });

    // e) App-store / deep links
    document.querySelectorAll("a[href^='fb://'], a[href^='intent:'], a[href*='apps.apple.com'], a[href*='itunes.apple.com'], a[href*='play.google.com']")
      .forEach((a) => hide(a));

    // f) Safari's own "Open in app" smart banner
    document.querySelectorAll("meta[name='apple-itunes-app']").forEach((m) => m.remove());
  }

  // Facebook renders continuously, so re-run (batched to once per frame).
  let queued = false;
  new MutationObserver(() => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; clean(); });
  }).observe(document.documentElement, { childList: true, subtree: true });
  clean();
})();
