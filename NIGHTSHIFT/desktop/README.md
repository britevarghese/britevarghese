# VETTA for Windows

The game in its own window, whole on the player's PC: no server, no browser, no internet (anything that would go out is
refused). It's the same `public/` and `src/` the server serves, handed to the page from the folder it's installed in
(`files.js`) under `vetta://game/`. Saves are kept under `%APPDATA%\VETTA`, and stay when it's uninstalled or a newer one is
installed over it. It can fetch and put in a newer one itself: see Updates.

    cd desktop && npm install && npm start      # from the repository
    npm run dist                                # dist/VETTA-Setup-<version>.exe

**A release:** raise `version` in `package.json`, say what's new in `CHANGES.md`, and push. `.github/workflows/vetta-windows.yml` builds the installer on a
Windows machine, installs it, cuts it off from the network, plays it (`test/smoke.cjs`), uninstalls it, and, if all of that
went well and there's no release of that version yet, publishes it.

It's never marked as the repository's *Latest* release: the other game here, TRAILBREAK, updates itself from that one.

It isn't signed (a certificate costs money every year), so Windows SmartScreen says it doesn't know it the first time.

## Updates

*Settings > Gameplay > Updates* looks for a newer version, fetches it while you play, and puts it in: the game closes, the installer runs quietly over it, and it starts again. `update.js`
asks GitHub for this repository's releases, takes the newest `vetta-windows-<version>` above its own, and runs only a file by the right name whose size and SHA-256 are those the release
gives. It asks by a session of its own; the page still reaches nothing outside. When the game starts it looks once (at most every three hours); *Look for updates* switches that off.
Tested by `test/update.test.cjs` (no window, no internet), and on Windows by the workflow, which puts the new version over an installed, running one.
