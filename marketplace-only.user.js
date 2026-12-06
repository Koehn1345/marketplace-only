// ==UserScript==
// @name         Marketplace Only
// @description  Locks facebook.com to Marketplace and hides the feed, Reels, Watch, Groups and other distractions.
// @version      1.3.0
// @match        *://*.facebook.com/*
// @run-at       document-start
// @inject-into  content
// @noframes
// ==/UserScript==

// Same idea as the Chrome extension, in one file, for Safari on
// iPhone/iPad/Mac via the free "Userscripts" app.
//
// v1.2: switched from an allowlist to a blocklist. Facebook's mobile site
// uses many helper pages for search, photos and listings, so instead of
// guessing every one we only block the distracting sections.

(function () {
  "use strict";

  const HOME = location.origin + "/marketplace/";

  // ---------------------------------------------------------------------------
  // 1. Pages that send you back to Marketplace
  // ---------------------------------------------------------------------------
  const BLOCKED_EXACT = ["/", "/home.php", "/index.php"];
  const BLOCKED_PREFIXES = [
    "/watch", "/video", "/videos", "/reel", "/reels",
    "/groups", "/gaming", "/friends", "/notifications",
    "/stories", "/story.php", "/bookmarks", "/menu", "/feeds",
    "/memories", "/onthisday", "/events", "/pages", "/news",
  ];

  function isBlocked(url) {
    const path = url.pathname.replace(/\/+$/, "") || "/";
    // Anything that's clearly Marketplace is always fine (incl. search pages)
    if (/marketplace/i.test(url.pathname + url.search)) return false;
    if (BLOCKED_EXACT.includes(path) || BLOCKED_EXACT.includes(url.pathname)) return true;
    return BLOCKED_PREFIXES.some((p) => path === p || path.startsWith(p + "/") || path.startsWith(p + "."));
  }

  function enforce() {
    if (isBlocked(location)) location.replace(HOME);
  }

  enforce();

  // Block taps on links into blocked sections
  document.addEventListener(
    "click",
    (e) => {
      const a = e.target.closest && e.target.closest("a[href]");
      if (!a) return;
      let url;
      try { url = new URL(a.href, location.href); } catch { return; }
      if (!url.hostname.endsWith("facebook.com")) return;
      if (isBlocked(url)) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    },
    true
  );

  // Catch in-app route changes
  let lastHref = location.href;
  setInterval(() => {
    if (location.href !== lastHref) {
      lastHref = location.href;
      enforce();
    }
  }, 400);
  window.addEventListener("popstate", enforce);

  // ---------------------------------------------------------------------------
  // 2. Desktop-layout hiding (stable hrefs / aria-labels)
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
    div[data-pagelet="Stories"]
    { display: none !important; }
  `;
  const style = document.createElement("style");
  style.textContent = css;
  (document.head || document.documentElement).appendChild(style);

  // ---------------------------------------------------------------------------
  // 3. Mobile-layout cleanup: top icons and "Open App" prompts
  // ---------------------------------------------------------------------------
  // Matched by accessible label. Plain "search" is deliberately NOT here,
  // because Marketplace's own search box can carry that label.
  const TOP_ICON_LABELS = [
    "home", "facebook", "video", "watch", "reels", "friends", "groups",
    "gaming", "notifications", "menu", "messenger", "chats",
    "search facebook", "create", "make a post", "create a post",
    "stories", "news feed", "feeds",
  ];

  const OPEN_APP_TEXT = /^(open( in)?( the)? app|use (the )?app|get (the )?app|open facebook( app)?|switch to (the )?app)$/i;

  const HIDDEN = "data-mpo-hidden";

  function hide(el) {
    if (el && !el.hasAttribute(HIDDEN)) {
      el.setAttribute(HIDDEN, "");
      el.style.setProperty("display", "none", "important");
    }
  }

  function unhide(el) {
    el.removeAttribute(HIDDEN);
    el.style.removeProperty("display");
  }

  const SEARCHY = "input, textarea, [contenteditable='true'], [role='searchbox'], [role='search'], [role='combobox']";

  // Never touch search boxes, dialogs/overlays (search, photo viewer),
  // or anything labelled Marketplace.
  // Anything mentioning search or Marketplace, by label, placeholder or text.
  const KEEP_INSIDE =
    "[aria-label*='search' i], [aria-label*='marketplace' i], [placeholder], " +
    "[href*='marketplace'], [href*='search']";

  function isProtected(el) {
    if (!el || !el.matches) return false;
    if (el.matches(SEARCHY) || el.querySelector(SEARCHY)) return true;
    if (el.matches(KEEP_INSIDE) || el.querySelector(KEEP_INSIDE)) return true;
    if (el.closest("[role='dialog'], [role='search'], [aria-modal='true'], form")) return true;
    if (/search|marketplace/i.test(el.textContent || "")) return true;
    const label = el.getAttribute("aria-label") || "";
    return /photo|image|listing/i.test(label);
  }

  // Only ever hide single controls, never containers that could hold search.
  const CONTROL = "a, button, [role='link'], [role='button'], [role='tab']";

  function isPinned(el) {
    const pos = getComputedStyle(el).position;
    return pos === "fixed" || pos === "sticky";
  }

  function clean() {
    // Undo anything that has since become protected (e.g. a bar that now
    // holds the search box after you tap it)
    document.querySelectorAll("[" + HIDDEN + "]").forEach((el) => {
      if (isProtected(el)) unhide(el);
    });

    // a) Top icons
    document.querySelectorAll("[aria-label]").forEach((el) => {
      if (el.hasAttribute(HIDDEN) || isProtected(el)) return;
      const label = el.getAttribute("aria-label").trim().toLowerCase();
      const base = label.split(/[,(]/)[0].trim();
      if (TOP_ICON_LABELS.includes(label) || TOP_ICON_LABELS.includes(base)) {
        const target = el.matches(CONTROL) ? el : el.closest(CONTROL);
        if (target && !isProtected(target)) hide(target);
      }
    });

    // b) Whole tab bars only when they hold nothing search/Marketplace related
    //    (otherwise the individual tabs are hidden by step a)
    document.querySelectorAll("[role='tablist']").forEach((bar) => {
      if (!bar.hasAttribute(HIDDEN) && !isProtected(bar)) hide(bar);
    });

    // c) Facebook logo / home links
    document.querySelectorAll("a[href='/'], a[href='https://m.facebook.com/'], a[href='https://www.facebook.com/'], a[href*='/home.php']")
      .forEach((a) => { if (!isProtected(a)) hide(a); });

    // d) "Open App" buttons and banners: hide the pinned bar they sit in
    document.querySelectorAll("a, button, [role='button'], [role='link'], span, div").forEach((el) => {
      if (el.hasAttribute(HIDDEN) || el.children.length > 3) return;
      const text = (el.textContent || "").trim();
      if (text.length > 30 || !OPEN_APP_TEXT.test(text)) return;
      let target = el.closest("a, button, [role='button'], [role='link']") || el;
      for (let p = target; p && p !== document.body; p = p.parentElement) {
        if (isPinned(p)) { target = p; break; }
      }
      if (!isProtected(target)) hide(target);
    });

    // e) App-store / deep links
    document.querySelectorAll("a[href^='fb://'], a[href^='intent:'], a[href*='apps.apple.com'], a[href*='itunes.apple.com'], a[href*='play.google.com']")
      .forEach((a) => hide(a));

    // f) Safari's own "Open in app" smart banner
    document.querySelectorAll("meta[name='apple-itunes-app']").forEach((m) => m.remove());
  }

  let queued = false;
  new MutationObserver(() => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; clean(); });
  }).observe(document.documentElement, { childList: true, subtree: true });
  clean();
})();
