# VETTA for Windows

The game in its own window, whole on the player's PC: no server, no browser, no internet (anything that would go out is
refused). It's the same `public/` and `src/` the server serves, handed to the page from the folder it's installed in
(`files.js`) under `vetta://game/`. Saves are kept under `%APPDATA%\VETTA`, and stay when it's uninstalled or a newer one is
installed over it. It doesn't look for updates: a newer one is downloaded and run like the first.

    cd desktop && npm install && npm start      # from the repository
    npm run dist                                # dist/VETTA-Setup-<version>.exe

**A release:** raise `version` in `package.json`, say what's new in `CHANGES.md`, and push. `.github/workflows/vetta-windows.yml` builds the installer on a
Windows machine, installs it, cuts it off from the network, plays it (`test/smoke.cjs`), uninstalls it, and, if all of that
went well and there's no release of that version yet, publishes it.

It's never marked as the repository's *Latest* release: the other game here, TRAILBREAK, updates itself from that one.

It isn't signed (a certificate costs money every year), so Windows SmartScreen says it doesn't know it the first time.
