# Marketplace Only

A tiny Chrome extension that turns facebook.com into Marketplace and nothing else.

- The feed, Watch, Reels, Groups, Gaming, Friends and Notifications redirect to `facebook.com/marketplace/`
- Links to the feed, Watch, Reels, Groups, Gaming and Friends do nothing when clicked
- Top-bar tabs, the notifications bell, the app menu and Messenger chat heads are hidden
- Login, 2FA, settings and `/messages` still work, so you can sign in and reply to sellers

No data is collected and nothing leaves your browser. It's three files.

## Install (Chrome, Edge, Brave, Arc)

1. Clone or download this repo
2. Open `chrome://extensions` (Edge: `edge://extensions`)
3. Turn on **Developer mode** (top right)
4. Click **Load unpacked** and pick this folder
5. Open facebook.com, which now lands on Marketplace

To turn it off temporarily, toggle it off on the extensions page.

## Install (iPhone / iPad / Mac Safari)

Uses `marketplace-only.user.js` with the free, open-source **Userscripts** app.

1. Install **Userscripts** from the App Store
2. Settings → Apps → Safari → Extensions → **Userscripts** → turn on, and set **facebook.com** to **Allow**
3. In Safari, open the raw GitHub URL of `marketplace-only.user.js`, tap the puzzle-piece (Extensions) icon in the address bar → **Userscripts** → **Install**
   (or save the file into the Userscripts folder in the Files app)
4. Go to `facebook.com/marketplace` in Safari and add it to Favorites for one-tap access

Notes:
- Use Safari, not the Facebook app. Extensions only run in Safari.
- A home-screen icon made with "Add to Home Screen" may open as a standalone web app, where Safari extensions don't run. A Safari Favorite or bookmark is more reliable.

## Files

| File | What it does |
|---|---|
| `manifest.json` | Extension config (Manifest V3) |
| `content.js` | Redirects and blocks navigation away from Marketplace |
| `hide.css` | Hides the non-Marketplace UI |
| `marketplace-only.user.js` | Same thing as one userscript, for Safari on iPhone/iPad/Mac |

## When Facebook changes something

Facebook redesigns often. If a tab or button reappears:

1. Right-click it → **Inspect**
2. Find a stable attribute, usually an `href` or `aria-label`, not a class name
3. Add a selector to `hide.css`
4. Click the reload icon on the extension in `chrome://extensions`

To block another section of Facebook, add its path to `BLOCKED_PREFIXES` in `content.js` (and in `marketplace-only.user.js` for Safari).
