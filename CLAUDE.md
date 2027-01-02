# Start here

The project is **VETTA: Kannur Nights**, in `NIGHTSHIFT/` (its old name; folder, `window.NIGHTSHIFT` and the saves `nightshift.` keep it). Before any work read `NIGHTSHIFT/docs/PROJECT_NOTES.md` (one page: what it is, where things are, every version, what's open).
Then, as needed: `NIGHTSHIFT/docs/FIXLIST.md` (every fault and how it was fixed; `- [ ]` is still open), `NIGHTSHIFT/docs/places/` (what the pictures of the road showed), `NIGHTSHIFT/tools/dev/README.md` (the tests).
Write down there what you find and fix, as it was done so far.

## What comes next

1. Pictures of the road from the big red cleared plot after Kelakam (9,775 m from the Kottiyoor turn, view point 277) on towards Kottiyoor, when the user sends them.
2. Pictures of the kilometre before Manathana (1,400 to 2,500 m), likewise.
3. The open lines of the fix list: first the jams after accidents at Peravoor's junctions, somebody brushed by a creeping vehicle, the 1 to 2 m jump of a pusher (`src/world/Aside.js`).

## The user's rules

- Plain, simple, short English. The user plays on a GTX 1650 laptop, on Low, and doesn't read code.
- **Only real buildings**: what stands in the game is on the map or in the pictures. Nothing made up where the map is empty.
- Pictures of a place: look at the little map under each one first (where the yellow person stands, which way they look). Every detail counts, the plants too. Afterwards look at the game from the same spot beside the picture, and take away what stands there too much.
- The pictures are looked at only: nothing of them in the game or in this repository (it's public). Private shops and adverts get invented names; churches, temples, mosques, schools, hospitals, police, bus stands keep theirs. No real people, no celebrities.
- The game plays fully offline. No outside AI service, no keys.
- No agent swarm: work alone.
- Nobody in the game can hurt a child. Respect in places of worship and at memorials.
- No pull requests unless asked. Never force-push. `TRAILBREAK` is another project on another branch: read only.

## How work is done

- Work on the default branch, commit and push when a piece is done. Leave nothing uncommitted.
- Test on a frozen copy, at most two headless browsers at once, each on its own port; the desktop test alone. Read each test's output, not only its exit code. Jams differ from run to run: two or three runs say nothing, six at least.
- After taking code out, check for undefined names (ESLint `no-undef`) and start the game: twice something still needed went along.
- Say honestly what failed and what isn't done.

## A release

1. All tests read and good: `smoke`, `missions` (all of them if buildings or roads changed), `prologue`, `bank`, `trip`, `wayside` 1/2 and 2/2, `overs` at Peravoor and Kelakam, `snaps`, `rescue`, `lives`, `vault`, `police`.
2. New section on top of `NIGHTSHIFT/desktop/CHANGES.md`; the version in `desktop/package.json` (once) and `desktop/package-lock.json` (twice). One commit.
3. `desktop/test/smoke.cjs` on exactly that commit, alone.
4. Push. `.github/workflows/vetta-windows.yml` runs on every push that touches `NIGHTSHIFT/desktop/`, builds, installs, plays and publishes `vetta-windows-<version>` once. So push nothing in that folder before it's ready. It's never marked "Latest".
