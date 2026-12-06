// Marketplace Only — keeps facebook.com pinned to Marketplace.
//
// Facebook is a single-page app, so most navigation never triggers a page
// load. We cover three cases:
//   1. Full page loads   -> checked immediately at document_start
//   2. Link clicks       -> intercepted in the capture phase before FB handles them
//   3. In-app route changes we missed -> a light URL watcher catches them

const HOME = "https://www.facebook.com/marketplace/";

// Paths that are allowed besides Marketplace itself.
// Login/security flows must stay reachable or you can lock yourself out.
// /messages is allowed so you can reply to buyers and sellers.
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
  "/photo", // some listing photo viewers
];

function isAllowed(pathname) {
  return ALLOWED_PREFIXES.some(
    (p) => pathname === p || pathname.startsWith(p + "/") || pathname.startsWith(p + "?")
  );
}

function enforce() {
  if (!isAllowed(location.pathname)) {
    location.replace(HOME);
  }
}

// 1. Full page loads
enforce();

// 2. Clicks on links that would leave Marketplace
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
    if (!url.hostname.endsWith("facebook.com")) return; // outside links are fine
    if (!isAllowed(url.pathname)) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  },
  true
);

// 3. Catch route changes we didn't intercept (back button, programmatic nav)
let lastPath = location.pathname;
setInterval(() => {
  if (location.pathname !== lastPath) {
    lastPath = location.pathname;
    enforce();
  }
}, 400);
window.addEventListener("popstate", enforce);
