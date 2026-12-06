// Marketplace Only — keeps facebook.com pinned to Marketplace.
//
// Blocks the distracting sections (feed, Watch, Reels, Groups, Gaming,
// Friends, Notifications...) and sends you back to Marketplace. Everything
// else is allowed, so search, photos, listings and messages keep working.

const HOME = location.origin + "/marketplace/";

const BLOCKED_EXACT = ["/", "/home.php", "/index.php"];
const BLOCKED_PREFIXES = [
  "/watch", "/video", "/videos", "/reel", "/reels",
  "/groups", "/gaming", "/friends", "/notifications",
  "/stories", "/story.php", "/bookmarks", "/menu", "/feeds",
  "/memories", "/onthisday", "/events", "/pages", "/news",
];

function isBlocked(url) {
  const path = url.pathname.replace(/\/+$/, "") || "/";
  if (/marketplace/i.test(url.pathname + url.search)) return false;
  if (BLOCKED_EXACT.includes(path) || BLOCKED_EXACT.includes(url.pathname)) return true;
  return BLOCKED_PREFIXES.some((p) => path === p || path.startsWith(p + "/") || path.startsWith(p + "."));
}

function enforce() {
  if (isBlocked(location)) location.replace(HOME);
}

// Full page loads
enforce();

// Clicks on links into blocked sections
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

// In-app route changes
let lastHref = location.href;
setInterval(() => {
  if (location.href !== lastHref) {
    lastHref = location.href;
    enforce();
  }
}, 400);
window.addEventListener("popstate", enforce);
