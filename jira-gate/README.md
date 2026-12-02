# jira-gate

## Extension
`chrome://extensions` → Developer mode → Load unpacked → this folder.
Runs on `https://*.atlassian.net/*` and `jira.knowitops.com` (edit `matches` in `manifest.json` for other hosts).
Toolbar icon toggles ON/OFF.

## Bookmarklet
`node build-bookmarklet.mjs`, open `install.html`, drag the link to the bookmarks bar, click it on Jira.

## Keys
- `Alt+Shift+L` lock now
- `Alt+Shift+U` emergency unlock

Settings: `CONFIG` at the top of `gate.js` (rebuild the bookmarklet after editing).
