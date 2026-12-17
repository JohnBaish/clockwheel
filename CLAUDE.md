# Clockmaker — implementation status

(Renamed from Clockwheel 2026-09-30 — see the dated entry further down for
what that did and didn't touch. Historical entries throughout this file
that say "Clockwheel" are accurate records of what the app was called at
the time they were written; they're deliberately not rewritten.)

**Project tracker:** when something significant changes (a stage finished, a decision made, something goes live or is parked), update the relevant files (`clockmaker.md`, `backtimer.md` or `baish-net-hub.md`) and their lines in `INDEX.md` in `JohnBaish/baish.net-directory`, following that repo's README, straight to its `main` (John's standing permission, even when this session was given its own branch). Before committing there, run `node site/check-tracker.mjs` in that repo and fix anything it lists.

**Pace check:** if John types `/pace` with a number (e.g. `/pace 41`), or just "pace 41" when the slash
command isn't offered (as on the iPhone app), follow `.claude/skills/pace/SKILL.md`. It compares his weekly
Claude usage with his weekly targets. Nothing to do with the websites.

**Starting a new tool in the same style (e.g. Flowcharter)? Read
`HOUSE-STYLE.md` first** — the shared design system, phone rules, privacy
wording, hosting and ways of working, in one short file.

A React + TypeScript rebuild of the Organic-design broadcast clock builder
(`../project/Clock and List.dc.html` is the original Claude Design handoff
this was built from). Vite app, no backend — state lives in localStorage.

**Live preview:** https://claude.ai/code/artifact/c11281cb-2a48-41f4-83cb-e252339d2dd5
(a self-contained artifact rebuilt from `npm run build` — see "Publishing the
artifact" below. It is a separate deployment from this source tree; redeploy
it after any change the user should see.)

## Current architecture

- `src/state/store.tsx` — all app state (`AppProvider`/`useApp`), persisted to
  `localStorage` under key `clockwheel-state-v2`. Bump the version suffix again
  if you make a breaking change to the state shape — old data is dropped
  cleanly rather than merged (merging a shape change has caused real crashes
  before).
- Clocks are real, user-created objects (`src/data/clocks.ts`: `Clock = {id,
  name, color, hour, segments, lastEditedAt}`), not placeholder metadata.
  `state.clocks` + `state.clockOrder` + `state.openClockId`. Library seeds
  with exactly one real clock (the user's own Breakfast/07:00 hour).
- Categories are also real and user-editable (`src/data/categories.ts`,
  `CategoriesScreen.tsx`) — add/rename/recolour/reorder/delete, delete is
  blocked while any clock's segments still use it.
- `src/config.ts` — `PINS_ENABLED` and `NOTES_ENABLED`, both `false`. Pin
  (anchor) and per-segment-note UI were built, then hidden at the user's
  request (launch-scope decision, not abandoned) — code and data (`segment.pin`,
  `segment.note`) are intact behind these flags for a possible future re-enable.
- `src/lib/clockStats.ts` — `computeSplit` (category mix from real segments),
  `newsJunctionCount` (segments whose category is named "News",
  case-insensitive — still used by `LibraryScreen.tsx`'s per-card line), and
  `songCount` (same pattern, category named "Music" — used by
  `EditorHeader.tsx`'s tag row).
- `src/components/ClockFace.tsx` — the SVG donut. `RO = 140`, `RI = 39`
  (shrunk from 80 on 2026-09-28, in two steps, to give the ring more
  radial room and the hub less dead space — see below). Labels are drawn
  radially (like spokes — "News" at 12 o'clock reads top-to-bottom), not
  curved along the arc; the callout fit-test is capped at the ring's
  radial thickness (`RO-RI-6`), not arc length, since arc length is
  unbounded for a long segment while the ring's physical thickness isn't
  (this was a real bug, fixed — see git log). Callouts that land on the
  same shelf (both near :00 or :30, same side) are spread apart width-aware
  in `place()`, ordered by `Math.abs(turns[i][0])` (closest to the shelf's
  boundary time sits closest to the ring, on either side) — two related
  bugs fixed 2026-09-28, see below. The hub shows just the open clock's
  name and hour (e.g. "BREAKFAST" / "07:00", the hour now 18px, just a
  little bigger than the ring's own `:00`/`:15` labels at 14px) — total
  duration and balance state are deliberately not repeated here since
  they're already in EditorHeader's tag row above the face.
- `src/components/EditorHeader.tsx` — shared header for Clock+List screens:
  editable clock name and hour, balance tag, an "N songs" tag, Duplicate/Share
  link/Done.

## Recently completed (2026-09-27)

The three items parked on 2026-09-09 are done:

1. Clock hub shows the open clock's real name (uppercased), not a hardcoded
   "Breakfast" — `ClockFace.tsx`'s `buildFace()` now takes `name: string`,
   threaded from `ClockScreen.tsx` (`clock.name`).
2. The hub's total-duration and balance-state lines are removed — the hub
   now shows only name + hour; total/balance stay in EditorHeader's tag row.
3. EditorHeader's tag row shows "N songs" (via `songCount()` in
   `clockStats.ts`) instead of "N news junctions". `LibraryScreen.tsx` still
   shows news junctions on its per-card line — that wasn't in scope for this
   change and was left alone.

Also done the same day, in a follow-up round:

4. `WeekHeader.tsx`'s kicker just says "Standard week" now (dropped
   "· applies until changed").
5. `App.tsx`'s `Shell` wraps everything below `Nav` in a `max-width: 1100px,
   margin: 0 auto` container, so content doesn't stretch full-bleed on wide
   monitors.
6. Segment names are capped at 50 characters (`maxLength={50}` on the name
   `<input>` in `ListScreen.tsx`). The List screen's Segment column now has
   a fixed `width: 460` (sized by actually measuring the app's real Figtree
   font against realistic 50-char content, not guessed), and `.table`'s CSS
   no longer forces `width: 100%` — that was the one style making the table
   stretch to fill the page now that every column has a fixed width.
   (`SummaryScreen.tsx` sets its own `width: 100%` inline, so it's
   unaffected by removing it from the shared class.)

## Recently completed (2026-09-27, later same day)

7. **Print now works, scoped to Clock and List only.** `Nav.tsx`'s Print
   button only renders when `screen === 'clock' || screen === 'list'` — it
   did nothing useful anywhere else, so it's gone from Library/Week/Summary/
   Categories. Each of the two screens prints *only its own content*, per
   the user's explicit call: printing is really a "get it into a PDF"
   vehicle for producers, not primarily a paper thing, in colour, portrait.
   - Clock: `EditorHeader` is `data-noprint` (shared by both screens), and
     the category-legend row below the face is `data-noprint` too. The
     clock's outer "card" div got a `print-clock-card` class that drops its
     background/shadow/padding in print — `ClockFace` already shows the
     clock's own name+hour in its hub, so nothing else is needed to
     identify the sheet.
   - List: the toolbar (segment count + Add segment) is `data-noprint`; the
     drag-handle and delete `<td>`/`<th>` are `data-noprint`. Since the
     table itself has no name/hour anywhere, a plain `.print-only` heading
     (`{clock.name} · {hour}:00`) was added above it — `.print-only` is a
     new small CSS utility in `global.css` (opposite of `[data-noprint]`:
     hidden on screen, `display: block` only under `@media print`).
   - Verified with Playwright's `page.emulateMedia({ media: 'print' })` +
     screenshot on both screens, and confirmed the Print button's
     count is 0 on lib/week/summary/categories and 1 on clock/list.

8. **"Share link" replaced with "Copy image."** Share link only ever copied
   `window.location.href` — verified with Playwright that opening that link
   in a fresh browser lands on a different, default clock, not the one that
   was open, since nothing in the URL encodes which clock/screen it was.
   Now `EditorHeader.tsx`'s button (still shared by both screens) calls
   `copyImage()`, which branches on `screen` and calls one of two new
   functions in `src/lib/exportImage.ts`:
   - `copyClockImage(svg, filename)` — serializes the clock face's own
     `<svg id="clock-face-svg">` (id added in `ClockFace.tsx` so it can be
     found from `EditorHeader`), draws it onto an offscreen canvas at 2x
     scale, and writes the PNG to the clipboard. One real wrinkle caught
     before shipping: the SVG paints two shapes via CSS custom properties
     (`var(--color-bg)`, `var(--color-neutral-700)`) which work fine live
     on the page but silently resolve to nothing in a *serialized,
     standalone* SVG (no access to the page's stylesheet) — fixed by
     reading their live computed values and inlining a `<style>:root{...}`
     block into the serialized string before rasterizing it. Verified by
     actually reading the resulting PNG back off the clipboard in
     Playwright: without the fix the background would render broken;
     with it, the cream background and hub text render correctly.
   - `copyListImage(rows, clock, categories, filename)` — hand-draws the
     table (time/name/category-pill/duration per row, plus a
     `{clock.name} · {hour}:00` heading) directly with the canvas 2D API,
     per the user's explicit choice — there's no native "rasterize this
     DOM" API for a plain HTML table the way SVG has one for itself, so
     this mirrors `ListScreen.tsx`'s own columns rather than pulling in a
     screenshot library. Column widths reuse the same ~50-char sizing
     logic as the List screen's own Segment column.
   - Both funnel through a shared `deliver()` helper: tries
     `navigator.clipboard.write([new ClipboardItem({'image/png': blob})])`
     first, and falls back to a plain file download if the Clipboard API
     throws or isn't available (the known Safari-timing wrinkle flagged
     when this was scoped) — the button reads "Copied!" or "Downloaded"
     accordingly, reusing the same transient-status pattern the old Share
     link button used.
   - Verified end-to-end in Playwright by reading the actual clipboard
     contents back out as PNGs and visually inspecting them on both
     screens — not just checking that the code ran without throwing.

## Parked for next session — user has NOT asked for these to be done yet

Raised 2026-09-27, explicitly deferred so the user could move on to other
questions. Implement only when the user actually asks to resume this.

1. **Callouts not moving back inline when a segment shrinks — investigated
   2026-09-27, could NOT reproduce.** User's original report: make a
   segment's label big enough to force it into a callout, then shrink it
   back down to a size that should fit inline — it stayed a callout.
   Tested three ways with Playwright against a real running build, each
   testing a different reading of "make it smaller":
   1. Shorten an over-long name back down (e.g. a forced-callout title →
      "News") — correctly returned inline.
   2. Grow the segment's duration a lot while keeping an over-wide name —
      correctly *stayed* a callout, because `RADIAL_AVAIL = RO - RI - 6`
      (~54px) is a hard physical ceiling no duration can raise; this is
      the earlier arc-vs-radial fix working as intended, not a bug.
   3. Grow the duration with a name sized right at that ~54px edge —
      correctly returned inline once there was enough room.
   `buildFace()` has no persisted "is a callout" flag — it's a plain
   function re-deriving `scored`/`callouts`/`inner` from scratch on every
   call, memoized only on `[segments, hour, name, categories]` — and every
   test confirmed that recomputation is correct in both directions. Best
   guess at the original report: an edit that didn't shrink the label
   *enough* to cross back under the ~54px threshold would correctly stay a
   callout, which can look identical to "stuck" — or the user was on a
   build from before some of the same day's other fixes. Left un-"fixed"
   since nothing reproducibly wrong was found; if it recurs, get the exact
   before/after name+duration values before touching `ClockFace.tsx`.

Items 2 (Print) and the old item 3 (Copy image) are both done — see
"Recently completed" above. No items are currently parked.

## Recently completed (2026-09-28) — six fixes from real work usage

The user started using Clockwheel at work and reported six things from a
real clock they'd built. All six are done:

1. **Overlapping callout labels, fixed — then a follow-up ordering bug,
   also fixed, same day.** `ClockFace.tsx`'s `place()` assigned every
   "shelf" item (a callout near :00 or :30, which has nowhere useful to
   point sideways) the exact same `(x, y)` whenever two of them shared a
   side and top/bottom. Fixed by grouping shelf items by side+top/bottom
   and spacing each one out by the previous item's actual rendered text
   width (a fixed gap was tried first and still overlapped for unusually
   long labels). The user then reported the fixed labels were reading in
   the *wrong order* with crossing leader lines on a real clock (three
   segments — "Weather", "Trail", "Travel" — straddling :30). Root cause:
   the initial fix sorted shelf items within a group by raw `turns[i][0]`
   (signed turn x) — fine on the right side (positive x), but backwards on
   the left side (negative x), where it put the segment *furthest* from
   the :00/:30 boundary closest to the ring instead of furthest out.
   Fixed by sorting on `Math.abs(turns[i][0])` instead (closest to the
   shelf boundary = closest to the ring, regardless of which side), which
   is direction-agnostic and correct for both sides. Verified by
   reproducing the exact reported scenario (one right-side item, two
   left-side items at different distances from :30) and confirming their
   rendered x-positions land in true chronological order.
2. **Tab from Duration → next row's Segment field**, not its Duration
   field — for both an existing next row and a newly-created one (user
   confirmed both, via question). This also simplified `ListScreen.tsx`:
   the old `focusNewRowDuration` ref (which made Tab-created rows behave
   differently from button-created ones) is gone — both now just focus the
   name field.
3. **Up/Down arrow row navigation.** From the Segment or Duration field,
   ArrowUp/ArrowDown jumps to the same column on the previous/next row
   (`handleRowArrow` in `ListScreen.tsx`). Does nothing at the first/last
   row (no wraparound, no new-row creation — that's still Tab's job).
4. **Hub hour text shrunk** from 38px to 18px — "just a little bigger"
   than the ring's own `:00`/`:15`/`:30` labels (14px), per the user's ask.
5. **Hub shrunk, ring thickened** — `RI: 80 → 58`, then per a same-day
   follow-up ask ("another third of the blank space") → `39`. Ring
   thickness is now 101px, up from the original 60px (more inline-label
   room, so fewer segments need to become callouts at all — a nice side
   effect) and the blank centre is visibly smaller. Vertical hub layout
   (name/hour y-offsets) tightened to match the now-much-smaller hour
   text, rather than leaving a gap. Checked that "BREAKFAST"/"07:00" and a
   longer real name ("DAYTIME 1") both still read clearly at this size
   before settling on it.
6. **Ctrl/Cmd+C / Ctrl/Cmd+V in Schedule.** `WeekScreen.tsx` gained a
   `clipboard` state (`ClockId | null | undefined`; `undefined` = nothing
   copied yet). Copy takes the first selected cell's clock; paste assigns
   it to whatever's currently selected — reuses the existing multi-cell
   selection as-is, so pasting onto a whole day or hour-row works
   automatically, same as assigning from the library already does. Guarded
   to do nothing while focus is in a text input (so it doesn't hijack
   normal browser copy/paste), and shows a small "Copied X — Ctrl/Cmd+V to
   paste" tag in the toolbar so the copied value isn't invisible state.

All six verified with Playwright against a real running build (not just
"the code looks right") — the label-collision fix specifically needed two
attempts before the repro actually stopped overlapping.

## Library: Open/Duplicate swapped, then Open given a matching frame (2026-09-28)

`LibraryScreen.tsx`'s per-card button row: the wide, `flex: 1` box (which
used to be Duplicate) now contains **Open**, styled in Open's own
typeface (`btn-ghost` + `color: var(--color-accent-700)`) rather than
adopting the box's old bordered look. The narrower box next to it (which
used to be Open's position) now contains **Duplicate**, in its own
original `btn-secondary` look. So: box *shape/size* stayed anchored to
*position* (left = wide, right = narrow); button *label + typeface +
onClick* moved as a unit between positions. Verified both still do the
right thing (Open navigates to the Clock screen; Duplicate adds a second
card and stays on Library).

Follow-up same day: Open had no visible border (`.btn-ghost` doesn't set
one, only `.btn-secondary` does, via `border-color: var(--color-divider)`)
— user asked for Open to get the same frame Duplicate has. Added
`borderColor: 'var(--color-divider)'` directly to Open's inline style,
keeping its `btn-ghost` class and accent-coloured text exactly as-is —
only the border changed. Verified computed `border-color` is now
byte-identical between the two buttons.

## EditorHeader: clock name field now wraps + capped at 40 chars (2026-09-28)

User reported a long clock name ("Daytime 1 copy" et al) overlapping the
tag/button row above it — screenshot showed the name sitting right under
a cropped-looking header. Root cause: the name field was a plain
`<input>`, which can never wrap its value onto a second line no matter
how much CSS you throw at it — a single-line form control is a hard HTML
constraint, not a styling choice. Fixed in `EditorHeader.tsx` by:
- Swapping the name field from `<input>` to `<textarea rows={1}>` (same
  `plain-input` class, so it still looks like plain text until focused).
  `resize: none`, `overflow: hidden`, `wordBreak: 'break-word'`.
- Auto-growing its height to fit content: a `useEffect` keyed on
  `clock.name` resets `el.style.height` to `'auto'` then to
  `scrollHeight` on every change, so a short name stays one line and a
  long one grows to exactly as many lines as it needs (verified it also
  *shrinks* back down when renamed shorter again).
- Enter is intercepted (`preventDefault` + blur) so it commits the name
  rather than inserting a literal newline — same pattern as the Duration
  field.
- The name block's container got `maxWidth: 420` so wrapping actually has
  something to wrap against (a `flex: 'none'` box with no width cap would
  just keep growing wider instead of ever wrapping).
- Added `maxLength={40}` — tighter than the 50-char cap on segment names,
  since this renders at 32px (vs. List's ~14px) so the same character
  count takes up much more visual space.

**A second bug this surfaced, also fixed in `ClockFace.tsx`:** once
longer names were possible, the SVG hub's own name label (rendered at a
tiny 8px inside the now-small `RI: 39` hub circle) started overflowing
out of the hub and onto the wheel itself — the hub label was never
designed to hold more than a short name. Added `truncateHubName()`,
which measures the rendered width (canvas `measureText` plus a manual
add-back for the `.1em` letter-spacing it doesn't account for) and
binary-searches for the longest prefix + "…" that fits
`2*(RI-1) - 12` px. The header still shows the *full* (wrapped) name —
only the hub's small badge-style label gets shortened, since it was
always meant to be a small identifier, not the full title. Verified with
a 61-character typed name: capped to 40 by the field, wraps to 3 lines
in the header, and reads as "THIS IS A D…" in the hub without spilling
onto the wheel.

## Nav + List made to work on a phone (2026-09-28)

The earlier verdict on List not working on mobile named two separate root
causes; a planning discussion first (see git log for that conversation)
turned up a third, and the user weighed in on two real design decisions
before any of this was built:

0. **Nav overflow (prerequisite, affects every screen).** The nav bar's
   links, Print, and the saved-tag now live inside `.nav-panel`
   (`Nav.tsx`), which is `display: contents` above 720px (so desktop is
   byte-for-byte the same layout as before) and collapses behind a
   hamburger toggle (`.nav-menu-toggle`, from `lucide-react`'s `Menu`/`X`)
   below it (`global.css`). Clicking a link closes the menu. This alone
   fixed body-level horizontal overflow on *every* screen, not just List
   — verified `document.body.scrollWidth` exactly matches the viewport
   width at both 1400px and 390px on all six screens.
1. **List's table → a card layout below 720px.** A 5-6 column table with
   text inputs in it doesn't become mobile-friendly by shrinking — it
   stops being readable as a table. `ListScreen.tsx` now branches on
   `useIsNarrow(720)` (`src/lib/responsive.ts`) and renders either the
   original `<table>` or a `.list-cards` stack (one card per segment:
   name prominent, time/category/duration/delete beneath it) — **never
   both at once**. That matters more than it sounds: rendering both and
   hiding one with CSS would have left two sets of `<input>` elements
   fighting over the same `nameInputs.current[id]` / `durInputs.current[id]`
   ref keys, silently breaking Tab/Arrow keyboard navigation on whichever
   layout's refs lost. The category `<select>` needed no special mobile
   handling — phones already turn a plain `<select>` into their own native
   picker UI.
2. **Drag-to-reorder rebuilt on Pointer Events, handle-only.** The old
   reordering used the browser's native HTML5 drag-and-drop, which is
   mouse-only by design — it has never responded to touch on any
   touchscreen, on any site, ever; not a bug in this app. Replaced
   entirely (not just supplemented) with `useDragReorder()`
   (`src/lib/useDragReorder.ts`), a small hook built on Pointer Events
   (which unify mouse/touch/pen) and shared verbatim by both the desktop
   table's rows and the new mobile cards — one mechanism, not two. Per
   the user's own observation and explicit request: the drag only starts
   from `onPointerDown` on the grip icon specifically (`setPointerCapture`
   on that element keeps move/up events firing on it even once the
   pointer has moved well off it) — clicking/tapping into a segment's
   name or duration field to edit it can no longer be mistaken for a
   reorder gesture, on desktop or mobile alike. Verified with a real mouse
   drag (desktop table) and a dispatched touch-type `PointerEvent`
   sequence (mobile cards), plus a regression check that dragging *from
   the name field* does nothing on either layout.

Two decisions were the user's call, not assumed: reordering got the full
Pointer Events rebuild rather than simple up/down arrow buttons, and this
effort was scoped to Nav + List only — Clock/Week/Library/Summary/
Categories likely have smaller versions of the same underlying problem
(dense desktop-oriented layouts) but weren't touched. Week's 7-day grid in
particular is still cramped at phone width, though it no longer causes
page-level overflow now that Nav is fixed — worth a look whenever the
other screens' turn comes.

## Publishing the artifact (do this after any change the user should see)

```
cd app && npm run build
SCRATCH="<the session's scratchpad dir>"
{ echo '<title>Clockwheel</title>'; echo '<style>'; cat dist/assets/index-*.css; echo '</style>';
  echo '<div id="root"></div>'; echo '<script type="module">'; cat dist/assets/index-*.js; echo '</script>';
} > "$SCRATCH/clockwheel-artifact.html"
```
Then publish that file via the Artifact tool with `url:
https://claude.ai/code/artifact/c11281cb-2a48-41f4-83cb-e252339d2dd5` to
update the same link in place (omitting `url` creates a new, separate
artifact — don't do that).

## Export/Import — done (2026-09-27)

Built as a no-backend way to back up a browser's data or move it to another
device/browser, since everything still lives only in `localStorage`.
- `store.tsx`: `exportState()` wraps the full `PersistedState` as
  `{ app: 'clockwheel', version: 2, exportedAt, state }` and pretty-prints it.
  `importState(json)` is the one place in the app that parses data from
  outside itself, so it's the one place that validates: rejects invalid
  JSON, rejects anything not shaped like a Clockwheel export (checks `app`,
  and that `clocks`/`clockOrder`/`categories`/`categoryOrder` exist with the
  right basic types), then merges over current state, forces `screen: 'lib'`
  so the import is visibly obvious, and re-points `openClockId` at a real
  clock if the imported one doesn't exist. Returns an error string (same
  pattern as `deleteCategory`) rather than throwing.
- `LibraryScreen.tsx`: "Import"/"Export" buttons, top-right of the header
  (Library is the natural whole-library-not-one-clock home for this).
  Export triggers a browser download (`clockwheel-YYYY-MM-DD.json`) via a
  Blob + object URL; Import is a hidden `<input type="file">` triggered by
  the visible button. Reuses `CategoriesScreen.tsx`'s existing dismissible
  error-banner pattern for a bad import, rather than a new one.
- Verified with Playwright end-to-end: exported, changed the state further
  (renamed the clock, added another), imported the earlier export back in,
  confirmed the changes were undone — including after a full page reload,
  proving it actually persists rather than just updating in-memory state.
  Also confirmed importing garbage JSON shows the error banner and leaves
  the app fully functional rather than crashing.

## Hide 0%-usage categories from the Clock screen legend (2026-09-28)

`ClockScreen.tsx`'s percentage legend (the row of colour dots + names +
percentages under the clock face) used to list every category in
`categoryOrder`, including ones with 0% usage in the currently-open clock.
User's reasoning: categories are shared across all clocks for different
purposes, so a category being absent from *this particular* clock isn't
meaningful information — it just clutters the legend with irrelevant rows.
Fix: the `categoryOrder.map(...)` was split into a `.map()` that computes
`{ id, pct }` pairs, a `.filter(({ pct }) => pct > 0)`, then the render
`.map()` — categories at exactly 0% are dropped before rendering. `PINS_ENABLED`
pin-legend entry is unaffected (separate, unconditional block). Verified with
Playwright: added a brand-new, genuinely-unused category via the Categories
screen (confirmed it was really created — via the category count tag and by
reading each name `<input>`'s `.value`, since `input` values don't show up
in `document.body.innerText`), then confirmed it does NOT appear in the
Clock screen legend while existing in-use categories (Music, Speech, Travel,
News, Imaging) still show their correct percentages.

## Fan pole-hugging callouts by angle, not by a shared diagonal line (2026-09-28)

User's complaint, from a screenshot of their real clock: callouts near :00
or :30 (the "shelf" case in `ClockFace.tsx`'s `place()` — a segment whose
angle is too close to vertical for the normal side-column treatment to look
right) were stacked in a flat horizontal strip hugging tight to the ring,
even though there's usually a much bigger empty triangle of space further
out, between that strip and the full height the side columns reach. Asked,
in effect, for a general way to code "spend the corner space, and try not to
leave anything sitting dead-center above :00 or below :30."

First attempt (superseded, see below): walked each shelf item out along a
fixed-slope diagonal, both `x` and `y` growing together as more items shared
a shelf. That moved things into the corner, but the user's follow-up
screenshot showed two new problems it introduced: (1) with several items on
one shelf all placed along one straight line from a shared point, and their
leader-line bend points all clustering near the pole (since the segments
are close together in time), each item's line overlapped the ones before
it — the group read as one continuous chain threading through the labels
("Weather"→"Trail"→"Travel") rather than separate lines back to the ring;
(2) a lone item like "Ident" still bent from a near-vertical elbow to a
barely-offset label, reading as a line dropping onto the ring from directly
overhead rather than pointing at its segment.

Fixed by changing what varies per item, in the same `shelfGroups.forEach`
block: instead of walking along one shared line, each item gets its own
**angle** away from the pole (`a = poleSign * (Math.PI/2 - side*offset)`,
`offset` starting at `MIN_OFF` ≈ 29° and growing by each label's own arc
length at radius `TURN_R`), so a group of them genuinely fans out around
the ring rather than sitting collinear. And shelf items drop the elbow
bend entirely — one straight line runs from the segment's true position on
the ring directly to the label (`shelf[j]` branches to a single `<line>`
instead of the tip→turn→label pair column items still use) — so it always
points straight at its own segment, satisfying "parallel with :00 [or
whichever mark], pointing straight at the segment." `MIN_OFF` is what keeps
even a lone shelf item off the pole itself.

Still a heuristic, not a true whitespace-optimiser — it doesn't measure how
tall the side columns happen to be this time, and a callout's side is still
decided purely by which hemisphere its own angle falls in (never moved
across to the other side). Verified with Playwright against the same
synthetic three-way split of the seed clock's "Weather trail travel"
segment used to catch the first attempt's bug, plus a forced two-item
same-side top shelf (by shrinking "Song 8" to push it into callout
territory alongside "Ident") — cropped screenshots confirm distinct fanned
lines with no chaining in both the 3-item and 2-item cases, and Ident's
line now sits roughly level with :00 and points straight at its segment.
Not verified against the user's own live "Daytime 1"/"Daytime 2" clocks,
which this session has no access to.

**Follow-up (same day):** user's next screenshot (their real "Daytime 2"
clock) showed the angle-fan working — no more chain, no more dogleg — but
too aggressive: a 3-item bottom cluster swung as far as :40, ten real
minutes from :30, reading as if those labels belonged to a different part
of the hour than they do. Halved both knobs: `MIN_OFF` from `0.5` (~29°) to
`0.25` (~14°), and the per-item angular growth from `(w+24)/TURN_R` to
`(w+24)/(TURN_R*2)`. Re-verified with the same synthetic 3-item and 2-item
cases — labels now land much closer to their true mark while still
fanning out cleanly with no crossing or overlapping text. These two
constants are the ones to retune first if it still reads as too far or
not far enough on the user's real data.

**Verified against real data:** the user exported their actual library
(`Export` on the Library screen) and confirmed "Daytime 2" — the clock in
every screenshot above — was looking better. Loaded their export's raw
state directly into a test browser's `localStorage` and re-screenshotted
both problem spots (the bottom 3-item cluster, the "Ident" top item):
distinct fanned lines, no chaining, no dogleg, both close to their true
mark. Confirms the tuned constants above hold up on their real segment
lengths and label text, not just synthetic test data.

## Replace the seed clock/categories with the user's own "Daytime 1" (2026-09-28)

User asked: fresh browser (no `localStorage`) should default to just their
"Daytime 1" clock — no other clocks, no unused categories, empty Week.
Previously the seed was a placeholder "Breakfast" hour invented early in
this project, before real user data existed.

- `data/segments.ts`: `INITIAL_SEGMENTS` replaced wholesale with "Daytime
  1"'s actual 18 segments and durations (from the user's exported JSON),
  category ids remapped to the new short ids below. Sums to exactly 60:00,
  same as their real clock.
- `data/categories.ts`: `SEED_CATEGORIES`/`SEED_CATEGORY_ORDER` cut down to
  exactly the 5 categories Daytime 1 uses (`mus`, `trv`, `nws`, `img`, and a
  new `cnt` for their custom "Content" category) — `spe` (Speech) dropped
  since Daytime 1 never uses it. Names/colours match the user's own
  customisation verbatim, e.g. `trv` is named "Junction" now, not "Travel",
  and `nws` is pure black (`#000000`) — both are what the user actually set,
  not this file's old placeholder values.
- `data/clocks.ts`: `SEED_CLOCK_ID` changed from `breakfast-07` to
  `daytime-1-10`, `seedClocks()` returns a single "Daytime 1" clock at hour
  10 instead of "Breakfast" at hour 7.
- Week (`week: {}`) was already seeded empty in `store.tsx`'s
  `loadInitial()` — no change needed there, a fresh browser has never
  pre-assigned any clock to the week grid.

Verified with Playwright against a completely fresh `localStorage`: Library
shows exactly one clock ("Daytime 1"), Categories shows exactly 5 rows all
marked "used" (none orphaned), Week shows "0 of 83 local hours assigned",
and the Clock screen renders correctly — including the 0%-category-legend
filter (shipped earlier the same day) correctly hiding Imaging, since
Ident's 17s rounds to 0% of the hour.

## Draggable callout labels (2026-09-29)

User asked (feasibility question first, then went ahead) for the auto-placed
callout labels — the ones with leader lines, per the last several sections —
to be manually draggable, "as you can do in Excel." Scoped in advance to two
decisions: only the callout labels (not the ones that already sit inline on
the ring), and double-click to reset a dragged label back to automatic
placement.

- `data/segments.ts`: `SegmentSeed` gained an optional `labelPos?: { x, y }`
  — a manually-dragged position in the face's own SVG coordinate space
  (centred on the hub, same units `place()` already computes in). Persists
  and round-trips through localStorage/export exactly like every other
  segment field, no special-casing needed.
- `state/store.tsx`: `setSegmentLabelPos(segmentId, pos | null)`, same
  `editOpenClock` pattern as the other per-segment setters. `null` clears it.
- `components/ClockFace.tsx`:
  - `buildFace()` now takes a `LabelInteraction` object (drag id/position
    plus the four pointer-event handlers) and, inside `place()`, applies it
    as the *last* step after the normal auto-layout maths — so a manual
    override never throws off how the *other* labels in that list computed
    their own gaps/angles, it just substitutes the final `(x, y)` for the
    one label being overridden. Priority: live drag position, then a saved
    `labelPos`, then whatever the automatic layout produced.
  - Each callout's swatch dot + text is wrapped in a `<g className="callout-label">`
    with a generous invisible hit-rect behind it (the visible dot/glyphs
    alone are too small and gappy to reliably grab, especially on touch),
    carrying `onPointerDown`/`onPointerMove`/`onPointerUp`/`onPointerCancel`
    and `onDoubleClick`. Same `setPointerCapture` technique as the List
    screen's row-reorder drag (`lib/useDragReorder.ts`) — works for mouse
    and touch alike, verified with a synthetic `pointerType: 'touch'` drag
    the same way that hook was verified.
  - The `ClockFace` component (not `buildFace`, which is a plain function
    with no access to the mounted DOM) holds the actual drag state and a
    `svgRef`, and converts pointer screen coordinates into the face's own
    SVG units via `svg.getScreenCTM().inverse()` — necessary because the
    face is drawn at a fixed internal size but displayed scaled to fit its
    container (confirmed the conversion is exact: a mid-drag bounding-box
    check tracked the mouse 1:1 in screen pixels throughout).
  - Dragging updates local state live (so the leader line visibly follows
    the pointer); the position is only written to the segment — via
    `setSegmentLabelPos` — on pointer-up, not on every pointermove.
  - `.callout-label` in `global.css`: `cursor: grab` (`grabbing` on
    `:active`), `touch-action: none` (stops touch-scroll hijacking a drag,
    same reason the List grips need it), and `user-select: none` — without
    it, double-clicking a label (the reset gesture) also triggered the
    browser's native double-click-to-select-word, leaving a visible text
    selection highlight behind after the reset.
- A dragged label's leader line always runs as one straight line from the
  segment's true ring position to wherever the label now sits — it doesn't
  try to re-introduce the elbow bend that ordinary side-column callouts use,
  regardless of which kind the segment originally was.
- Known, accepted limitation (same as Excel): dragging one label does **not**
  make other automatically-placed labels dodge it. If a manual drag now
  overlaps a different label, the fix is to drag that one too. True mutual
  collision-avoidance between manual and automatic placement was considered
  and explicitly ruled out as unnecessary scope for what this needed to do.
- Verified with Playwright: dragging visibly follows the pointer and updates
  the leader line live; the final position survives a reload (confirmed via
  the persisted `labelPos` in `localStorage`); double-click clears it back
  to automatic (confirmed `labelPos` becomes `undefined` again, and the
  rendering matches the pre-drag layout); a synthetic touch-type drag works
  identically; "Copy image" correctly captures a far-dragged label (the
  exported PNG's dimensions grow to match the expanded canvas extent, same
  mechanism as any other callout that pushes `ext.x`/`ext.y` outward).

## New screen: Backtimer (2026-09-29)

User asked for a whole new page, alongside Library/Clock/List/etc., for
backtiming — working out what time a running order's items each need to
start so the last one lands exactly on a target "out time". Explicitly
asked to be checked with questions before starting, given the size; two
real decisions got made up front rather than assumed:
- **Single tool, not a mini-library** (like Week, not like the clock
  Library) — one Backtimer, not several named/saved ones.
- **"Add item" appends to the bottom of the display**, which is also the
  *earliest* row (see below on ordering) — matching how a producer actually
  builds one: start from the out time, add what comes right before it, then
  what comes before that, each new row landing further down as you go
  further back in time. (The alternative — new rows joining the top — was
  offered too, but this is what was picked.)

**Data model** (`data/backtimer.ts`, new file):
- `BacktimerItemSeed { id, n, d }` — same shape as `SegmentSeed`, minus a
  category (not needed here).
- `BacktimerState { outTime, items }` — `outTime` is seconds, minutes:seconds
  only, no hour (this tool isn't tied to any clock's hour).
- **Order in `items` IS display order** — deliberately not reversed at
  render time. `items[0]` is the top row, the last thing before `outTime`;
  each row after it is progressively earlier. This is the opposite
  convention from `data/segments.ts` (where array order is chronological and
  the Clock face/List both read it forward) — worth remembering if the two
  ever need to interact.
- `withBackTimes(items, outTime)` computes each row's start/end by counting
  *backward*: the mirror image of `withTimes()`'s forward cumulative sum.
  A row's `end` is always the row above's `start` (or `outTime`, for the top
  row). Deliberately not clamped at zero — a row's `start` can go negative,
  which is the actual point of the tool (it's telling you you're overrunning
  and by how much), so `lib/time.ts` gained `signedDur()` (`dur()` itself
  mishandles negative seconds, since JS's `%` keeps the dividend's sign).

**Store** (`state/store.tsx`): `backtimer: BacktimerState` added to
`PersistedState` (defaults via `seedBacktimer()` — an old export/localStorage
without this key just falls back to it via the existing `{...defaults,
...parsed}` merge, no migration needed, same pattern as every other field
added this way this session). A new `editBacktimer()` helper mirrors
`editOpenClock()` but writes directly into `state.backtimer` rather than a
specific clock's segments, since Backtimer isn't `openClockId`-scoped. Six
new actions (`setBacktimerOutTime`, `addBacktimerItem`,
`removeBacktimerItem`, `setBacktimerItemName`, `setBacktimerItemDuration`,
`reorderBacktimerItems`) — same shape as the equivalent segment actions.

**Screen** (`screens/BacktimerScreen.tsx`, new file): built by closely
mirroring `ListScreen.tsx` — same duration-parsing/editing pattern, same
Tab-to-next-row and arrow-key row navigation, same `useIsNarrow(720)` split
between a desktop `<table>` and mobile `.list-cards`, same
`useDragReorder()` for drag-to-reorder (unmodified — it doesn't care what
the rows represent, just their count and a reorder callback), same
`data-noprint`/`.print-only` wiring. Differences: no category column (not
needed), an editable "Out time" field in the header instead of a fixed
clock hour, a "Starts" time column instead of List's "Time" (computed via
`withBackTimes`, shown via `signedDur()`, styled in the accent colour when
negative), and a header tag that explicitly calls out an overrunning bottom
row ("starts -3:00 — before the top of the hour") rather than leaving a
lone minus sign to be noticed on its own.

**Nav/routing**: `Screen` union gained `'backtimer'`; added to `Nav.tsx`'s
`LINKS` (last, per the request) and to the Print-button visibility check
(alongside clock/list); `App.tsx` renders `<BacktimerScreen />` for it,
with no `EditorHeader` (that's clock-name/hour chrome that doesn't apply
here) — Backtimer's own header lives inside the screen component itself.

Verified with Playwright: correct backward maths on desktop (a 3-item
sequence out at 29:30 landing on exactly the expected start times);
negative-overage styling and header warning when items exceed the out
time; drag-to-reorder on both a real mouse sequence (desktop table) and a
synthetic touch-type pointer sequence (mobile cards) — note the touch test
needed real delays between dispatched pointer events, not one synchronous
burst, or React never gets a chance to re-render between them and every
`onPointerMove` reads a stale (pre-drag) closure and no-ops, which cost
some debugging time but was a test-script issue, not an app bug; everything
persists across a reload; and importing the user's own pre-Backtimer export
doesn't crash, it just falls back to the seeded empty Backtimer as designed.

## backtimer.baish.net — same build, Backtimer-only presentation (2026-09-29)

User asked about a separate subdomain that shows only Backtimer, none of
the clock functions. Talked through the options first (this was an
advisory conversation before any code): a genuinely separate app/deployment
would mean real ongoing maintenance (keeping shared bits like drag-reorder
and duration parsing in sync across two codebases), for very little benefit
at this app's size — so went with the cheap version instead: **one build,
one Vercel deployment, a second custom domain pointed at the same project**,
with the app deciding what to show based on which hostname it was loaded
from. No new deployment, no routing library, no server-side config at all.

- `lib/hostMode.ts` (new file): `isBacktimerHost()` — true when
  `window.location.hostname === 'backtimer.baish.net'`, or when the page
  was loaded with `?host=backtimer` (a manual override for testing this
  locally/in preview URLs before the real subdomain exists in DNS — this is
  how it was verified in this session, since the sandbox obviously can't
  resolve the real subdomain).
- `state/store.tsx`'s `loadInitial()`: on that host, always forces
  `screen: 'backtimer'`, overriding whatever screen a previous visit to
  that origin happened to save — so there's no stored state that could put
  a Backtimer-only visitor on a Clockwheel screen.
- `components/Nav.tsx`: on that host, the links list is empty (no link to
  "the only page there is" — the brand text already says which app this
  is), the "New clock" button doesn't render, the brand reads "Backtimer"
  instead of "Clockwheel", and `document.title` is set to "Backtimer". The
  Print button (still shown, Backtimer supports printing same as List)
  picks up the `margin-left: auto` that "New clock" used to provide, so it
  still sits at the right edge without an empty gap.
- Nothing else needed changing — `App.tsx`'s screen switch, `EditorHeader`,
  and every other screen are simply unreachable on this host, since Nav is
  the only way to navigate and nothing on the Backtimer screen itself calls
  `setScreen`/`openClock`. Confirmed nothing else in the codebase calls
  those either, outside Nav and EditorHeader's "Done" button (which only
  renders on the clock/list screens, which can never be reached here).
- **Data is automatically separate, not shared** — `backtimer.baish.net`
  and `clockwheel.baish.net` are different origins, so they get different
  `localStorage`. This wasn't extra work, just a consequence of how the
  web works, and it's the right behaviour here: Backtimer was built as a
  standalone tool with no reference to any clock's data in the first place.
- **What's still needed, outside this repo/session**: the user adds
  `backtimer.baish.net` as a domain on the Vercel project that already
  serves `clockwheel.baish.net`, and adds whatever DNS record Vercel's
  dashboard then asks for (almost always a CNAME to `cname.vercel-dns.com`
  for a subdomain, but Vercel should be treated as the source of truth for
  the exact value) at wherever `baish.net`'s DNS is managed. Until that's
  done, `?host=backtimer` on the existing `clockwheel.baish.net` domain is
  the only way to see this mode live.

Verified with Playwright: normal domain (no query override) renders
completely unchanged, desktop and mobile, full nav intact — the
`?host=backtimer` override affects nothing unless explicitly present.
`?host=backtimer` mode: correct title, correct brand text, zero nav links,
no "New clock" button, Print button correctly right-aligned, Backtimer
screen loads directly with no flash of any other screen; mobile hamburger
menu (with the reduced set of collapsed items — just Print and the saved
tag) still opens/closes correctly.

## Fix: backtiming to "0:00" gave a negative start instead of 59:43 (2026-09-29)

User's real bug report: backtiming a 17-second item to an out time of
"0:00" showed a start of roughly -0:17, when the actually-wanted answer was
59:43 — i.e. "0:00" as an out time should mean the top of the hour, the
same instant a broadcast clock calls both "00:00" and "60:00", not the
literal first instant of the hour (backtiming a positive-duration item to
the literal start of an hour is nonsensical — everything before it goes
negative immediately).

Two layered causes, found in order:
1. **The real fix**: `data/backtimer.ts` gained `normalizeOutTime(seconds)`
   — `0` becomes `3600`. `withBackTimes()` now normalizes internally
   (so the maths is always right no matter what's stored), and so does
   `BacktimerScreen.tsx`'s displayed/edited out-time value (so the field
   never shows a misleading "0:00" that doesn't match what's actually being
   calculated). `seedBacktimer()`'s default was also changed from `0` to
   `3600`, so a brand-new Backtimer already reads "60:00" rather than
   silently meaning the same thing while displaying "0:00".
2. **A second, independent bug this uncovered**: typing "0:00" into the out
   time field wasn't even reaching `normalizeOutTime()`'s `=== 0` check,
   because `lib/time.ts`'s shared `parseDur()` clamps *every* parsed value
   to a minimum of 1 second — correct for an item's duration (a segment
   can't be zero-length) but wrong for the out time, where 0 is meaningful
   input, not a degenerate one. `parseDur` was refactored to share its
   regex logic with a new `parseOutTime()` (via a private `parseMmSs(input,
   min)`) that allows exactly 0; `BacktimerScreen.tsx`'s `commitOutTime`
   now uses `parseOutTime`, item durations still use `parseDur` unchanged.
   Without this second fix, typing "0:00" silently became 1 second (not 0,
   not 3600), which is why the very first attempt at the "real fix" above
   still failed in testing until this was found.

Verified with Playwright: the user's exact scenario (out time typed as
"0:00", one 17-second item) now shows the out-time field reading "60:00"
and the item starting at 59:43. Regression-checked: a normal non-zero out
time (29:30) still computes correctly and unaffected by the 0-handling;
deliberately overrunning a small non-zero out time (1:00) still correctly
shows a negative start rather than being swallowed by the new
normalization (which only ever triggers on a literal 0); an item's own
duration typed as "0:00" still clamps to "0:01" as before, confirming
`parseDur` itself (used for item durations) wasn't changed in behaviour.

## Follow-up: wrap rows that cross the hour boundary onto the clock face, don't go negative (2026-09-29)

Same day, next real usage bug: with out time 10:00 and four items totalling
15:00, the two that fall before :00 were showing raw negative deltas
(-1:38, -5:00). User's ask: those items are still real, they're just in
the hour before this one — a producer backtiming to :10 with 15 minutes of
material expects the earlier items to read as clock positions in the
*previous* hour (58:22, 55:00), the same way the "0:00 means the top of the
hour" fix treated :00 as a wrap point rather than a wall.

- `lib/time.ts`: new `wrapHour(seconds)` — `((seconds % 3600) + 3600) %
  3600`, i.e. wherever that moment actually sits on a 60-minute dial,
  regardless of sign or magnitude. Replaces `signedDur()` in
  `BacktimerScreen.tsx` entirely (no longer used anywhere, kept in
  `lib/time.ts` in case something else wants a literal signed delta later,
  but nothing currently does).
- `BacktimerScreen.tsx`: every displayed start time — the per-row "Starts"
  column/card value, and the header's overage tag — now shows
  `dur(wrapHour(it.start))` instead of the raw signed value. The
  **underlying raw `start` from `withBackTimes()` is unchanged** and still
  goes negative internally; that's deliberately kept as the source of truth
  for *detecting* a boundary crossing (`it.start < 0`), which still drives
  the accent-colour styling on that row and whether the header warning
  shows at all — only the number shown to the user changed, not the
  underlying maths or the "something crossed the hour" signal.
- Worth knowing: this wraps onto *a* 60-minute dial, not a specific
  calendar hour — Backtimer has no hour-of-day concept (per the original
  design), so overrunning by more than a full 60 minutes would wrap back
  round rather than distinguish "one hour early" from "two hours early".
  Not addressed; a real scenario that overruns by more than an hour is rare
  and arguably a sign something else needs fixing first.

Verified with Playwright, the user's exact scenario (out 10:00; items
0:17, 2:10, 9:11, 3:22): now reads 9:43, 7:33, 58:22, 55:00 — matching
exactly what was asked for — with the last two rows still flagged in
accent colour and the header reading "starts 55:00 — in the hour before
this one". Also checked the same crossing on the mobile card layout, and
re-confirmed a non-crossing case (a smaller items list against the same
10:00 out time) still displays plainly with no accent colour, i.e. the
wrap logic is invisible until it's actually needed.

## Per-domain link previews for backtimer.baish.net (2026-09-29)

User's real-world report: sharing the `backtimer.baish.net` link in a chat
app shows a preview card titled "Clockwheel" with no image. Cause: a link
preview ("unfurl") is built by the sharing app's own crawler reading
`<meta>` tags straight out of the static HTML — it never runs JavaScript,
so `Nav.tsx`'s `document.title = 'Backtimer'` (client-side, JS-driven) was
invisible to it; the crawler only ever saw the one hardcoded `<title>` and
zero `og:image` tag that `index.html` shipped with from the start.

Fixing this needed something the *hostname-based runtime check*
(`lib/hostMode.ts`) can't reach, because a crawler's plain HTTP GET never
executes that check — the two domains needed to actually receive different
static HTML. Kept the "one build, one deployment" principle from the
original backtimer.baish.net work by using Vite's native multi-page-app
support plus a Vercel host-based rewrite, rather than a second build or a
runtime Edge Function:

- `og-clockwheel.png` / `og-backtimer.png` (new, `public/`): 1200×630
  preview images, generated by rendering a small standalone HTML/SVG
  template (matching the app's real palette — `--color-bg` `#f5ead8`,
  `--color-surface` `#ebddc5`, `--color-accent` `#c67139`, Caprasimo
  heading font — not the generic default favicon, which is an unrelated
  placeholder graphic) and screenshotting it with Playwright. Not built by
  the app itself; these are static assets checked into `public/`.
- `backtimer.html` (new, repo root, sibling to `index.html`): a second HTML
  entry point, identical to `index.html` except its `<title>`,
  `og:*`/`twitter:*` tags, and `og:image` point at "Backtimer" and
  `og-backtimer.png`. Both load the exact same `src/main.tsx` — which app
  actually renders (Clockwheel UI vs Backtimer-only UI) is still entirely
  `lib/hostMode.ts`'s runtime hostname check, same as before; this only
  fixes what a non-JS crawler sees before that check ever runs.
- `vite.config.ts`: `build.rollupOptions.input` now lists both HTML files,
  Vite's standard multi-page-app mechanism. Confirmed both entries share
  one output JS bundle and one CSS file (Vite dedupes the shared
  `src/main.tsx` import automatically) — so this doesn't double the
  app's actual code, just adds one small extra HTML shell. Note for future
  publishes: the output bundle's filenames changed from `index-*.{js,css}`
  to `main-*.{js,css}` (Rollup names chunks after the input's key, and the
  input now has two explicitly-named keys instead of one implicit one) —
  the artifact-publishing steps in this file's own instructions need that
  glob updated accordingly.
- `vercel.json` (new): a single `rewrites` rule — when the request's `host`
  header is `backtimer.baish.net`, serve `/backtimer.html` instead of
  `/index.html` for the root path. Everything else (the shared JS/CSS,
  `favicon.svg`, both `og-*.png` files) is untouched by this rule and still
  served as plain static files regardless of host, since the rewrite's
  `source` only matches `/` exactly.

Verified with Playwright: built output has both HTML files each referencing
the identical shared JS/CSS filenames; loading `backtimer.html` directly
(the same file Vercel's rewrite will serve on that domain) renders the full
working Backtimer-only app exactly as `index.html?host=backtimer` already
did, confirms its `og:title`/`og:image` tags read "Backtimer" /
`og-backtimer.png` without needing any JS to run, and confirms
`og-backtimer.png` itself actually loads (200, `image/png`) rather than
just being a correctly-worded but broken reference; re-checked `index.html`
on its own is completely unaffected (still "Clockwheel", still all 7 nav
links). Not verified: the actual rendered preview card in a real chat app,
since that depends on `backtimer.baish.net`'s DNS/Vercel domain setup
(still pending, per the earlier backtimer.baish.net section) and on each
platform's own crawler, which this session can't invoke directly — worth
the user checking once the domain + this deploy are both live (some apps,
notably iMessage, cache a link's preview the first time it's sent to a
given conversation, so a stale "Clockwheel" card seen before this shipped
may need a fresh conversation/link to pick up the fix, not just a resend).

## Follow-up: Clockwheel's link-preview wording (2026-09-29)

Small wording tweak: the Clockwheel description said "clockwheels" — user
asked for "clocks" instead, to stop echoing the product's own name back
inside its own description. Changed in three places in `index.html`
(`meta[name=description]`, `og:description`, `twitter:description`) from
"Build broadcast radio clockwheels and print-ready hour clocks." to "Build
broadcast radio clocks, ready to print for any hour." — and regenerated
`public/og-clockwheel.png`, since the tagline is baked into that image as
rendered text, not read from the meta tag. Backtimer's copy was
user-confirmed already good and untouched.

Also worth logging: right after shipping the per-domain preview fix, the
user reported still seeing the old "Clockwheel" card when sharing the
`backtimer.baish.net` link. Couldn't verify server-side myself — this
session's sandbox has no outbound network access at all (confirmed by
trying to fetch both the live site and Vercel's own docs, both blocked at
the egress proxy, not application-level) — so there's no way to `curl` the
live HTML or otherwise confirm from here whether `vercel.json`'s rewrite is
actually matching in production. Best guess, not confirmed: this is the
link-preview caching behaviour already flagged when this was first built —
iMessage and similar caches a URL's preview card server-side (Apple's
servers, not the device) the first time it's shared, independent of
whatever the site serves afterwards, so a `backtimer.baish.net` link sent
before this fix shipped could keep showing the stale card indefinitely
regardless of resends. Asked the user to test with the link in a context
it's never been sent in before, to isolate "still actually broken" from
"just an old cached card" — outcome not yet known as of this entry.

## Follow-up: vercel.json's host-based rewrite doesn't fire for "/" — trying Edge Middleware instead (2026-09-29, unresolved)

The per-domain link-preview fix above didn't actually work once deployed —
user confirmed on a second, different phone (ruling out per-device or
Apple-side caching — iMessage's "typing a link" preview is generated live
by whichever phone is composing, not from a shared server cache, so two
fresh phones agreeing means the live server is genuinely still returning
Clockwheel's tags for `backtimer.baish.net`, not that something's cached).

Diagnosed step by step, since this session still has no outbound network
access and can't just fetch the live site to check directly:
- Confirmed the deploy that added `backtimer.html`/`vercel.json` (and every
  one since) shows "Ready" in Vercel's dashboard — not a failed build.
- Asked the user to visit `backtimer.baish.net/backtimer.html` and
  `clockwheel.baish.net/backtimer.html` directly (typed URLs, not shared
  links). Both loaded correctly and both tabs read "Backtimer" — proving
  the file itself is present and correct in the deployment, on both
  domains, when addressed by its real name.
- That isolates the fault to exactly one thing: **`vercel.json`'s
  `rewrites` rule for `source: "/"` never fires**, even though the
  destination file it points to is right there and working. Best
  explanation (not independently verified against Vercel's docs, since
  those are equally unreachable from here): a request for the literal path
  `/` already matches a real file — `index.html` — via Vercel's own default
  "serve the file that exists" behavior for static deployments, and that
  resolution likely happens before, or instead of, evaluating a custom
  `has`-conditioned rewrite. A rewrite conditioned on Host might work fine
  for a path that *wouldn't* otherwise resolve to anything, but `/` isn't
  that case.
- Correction to this file's own earlier (wrong) diagnostic: the fact that
  the *app itself* has always behaved correctly on `backtimer.baish.net`
  (locked to the Backtimer screen) was never actually evidence that the
  right HTML file was being served — `index.html` and `backtimer.html`
  both boot the identical JS bundle, which does its own independent
  `window.location.hostname` check (`lib/hostMode.ts`) regardless of which
  of the two static shells loaded it. That check would look identical
  either way, so it couldn't have told us anything about which file the
  rewrite was actually choosing.

**Attempted fix (unverified — needs the user to check after this
deploys):** `middleware.ts`, new file at the project root. Vercel Edge
Middleware runs on every matching request *before* static files are
resolved at all, which should sidestep the precedence problem a
declarative rewrite apparently has for `/`. Deliberately written using
only standard `Request`/`Response`/`fetch` — no `@vercel/edge` or
`next/server` import — because this is a plain Vite project (not Next.js),
and this session couldn't verify the exact non-Next helper API
(`rewrite()`/`next()` equivalents) against live documentation while
offline. Instead, on a `backtimer.baish.net` request it just `fetch()`es
this same deployment's own `/backtimer.html` and returns that `Response`
directly — using nothing beyond web standards should make it more likely
to actually behave as written, at the cost of being less idiomatic than
whatever Vercel's own helpers would offer. `config.matcher: '/'` scopes it
to just the root path, leaving asset requests untouched. The existing
`vercel.json` rewrite was left in place rather than removed — harmless if
unused, and no reason to touch it while this is still unverified.
`middleware.ts` sits outside `src/`, so it's not picked up by either
tsconfig (`tsconfig.app.json` only includes `src`, `tsconfig.node.json`
only `vite.config.ts`) — confirmed `npm run build`/`npm run lint` are
unaffected by its presence.

**Not yet confirmed working.** Next step is the user checking
`backtimer.baish.net/` again (a fresh/never-sent link, same test as
before) once this deploys. If Middleware *also* doesn't fix it, the
likely next things to try, roughly in order: (1) an actual `redirect`
(not rewrite) in `vercel.json` with the same `has: host` condition — a
much simpler, more battle-tested mechanism, at the cost of visibly
changing the URL to include `/backtimer.html`; (2) revisiting whether
`@vercel/edge`'s real (not guessed) rewrite helper behaves differently
than a raw `fetch()` pass-through; (3) asking the user to check Vercel's
own deployment logs for `middleware.ts` specifically (Vercel's dashboard
shows whether Middleware compiled and is actually attached to a
deployment, which would immediately confirm or rule out a syntax/detection
problem this session has no way to see from here).

## backtimer.baish.net link preview, round 2: middleware regressed to *no* preview (2026-09-29)

After the `middleware.ts` fix above was deployed, the user reported a
*different* symptom on a never-before-shared link: no preview card at all,
rather than the previous wrong-but-readable "Clockwheel" one.

Diagnosis (not independently confirmed — no live network access this
session, as usual — but a known footgun for exactly this pattern):
`return fetch(...)` handed back the upstream `Response` object completely
unchanged, including headers like `content-encoding`,
`content-length`/`transfer-encoding` that described the *original* fetch.
Vercel's edge re-serving that same Response under a different outer
request can mismatch those headers against the actual bytes, corrupting or
truncating the body. A crawler that gets a broken body finds no readable
`<meta>` tags at all — which fits "no preview," as opposed to a body that
loads fine but just has the wrong tags in it (the earlier symptom, from
before middleware existed, when the real static `index.html` was being
served untouched).

Fix: read the upstream response out as text and construct a fresh
`Response` with only the header it actually needs
(`content-type: text/html; charset=utf-8`), instead of forwarding the
original `Response` object. Same `fetch('/backtimer.html', ...)` call,
just no longer passing its headers through wholesale.

**Still not confirmed working** — next step is the user testing a
never-shared `backtimer.baish.net` link again once this redeploys. If this
still doesn't produce the right preview, the fallback list from the entry
above still applies (actual `redirect` instead of rewrite/middleware being
the most likely next thing to try).

## Other known backlog (not urgent, not asked for — just context)

- Per-anchor over/under (the fuller "over by 2:30 before the 07:29 anchor"
  version from the original brief) was explicitly dropped along with pins.
- Library's Duplicate stays on Library after cloning; EditorHeader's
  Duplicate jumps straight into editing the copy — deliberate, different
  contexts.
- Change history / per-segment notes / a real multi-user Share link are all
  out of scope per earlier discussion (no backend).

## Four small usability fixes (2026-09-29)

- **Library export filename now includes the time, not just the date.**
  `LibraryScreen.tsx`'s `handleExport` used
  `clockwheel-${new Date().toISOString().slice(0, 10)}.json` — two exports
  in the same day collided/overwrote each other. Now builds a local-time
  (not UTC — a filename is for the person reading it off their own wall
  clock) `YYYY-MM-DD-HHmm` stamp inline with a small `pad()` helper, no new
  dependency needed for one call site.
- **Week screen: double-clicking an assigned cell opens that clock in
  Clock mode.** Added `onDoubleClick={() => { if (id) openClock(id); }}`
  to the grid cell — `openClock` already sets both `openClockId` and
  `screen: 'clock'` in one store action (existing), so no new store code
  needed.
- **Week screen: the grid cells now show the assigned clock's name**, not
  just its colour swatch. Each cell got a `<span>` with
  `whiteSpace: nowrap; overflow: hidden; textOverflow: ellipsis`, sized to
  the cell — long names truncate with `…` rather than overflowing into
  neighbouring cells (verified visually at a realistic ~134px cell width).
  Text colour uses the existing `contrastInk()` helper (already used for
  category pills) so it reads against whichever of the rotating
  `CLOCK_COLORS` that clock has, instead of hardcoding one text colour that
  might not contrast against every swatch.
- **Library: clicking a clock's name opens it**, same as the existing
  "Open" button — just an `onClick={() => openClock(id)}` plus a
  `.library-clock-name:hover` CSS rule (accent colour + underline) so it
  reads as clickable, following the same hover-affordance pattern already
  used for `.week-pick-label`/`.week-toggle-local`/`.week-picker-row`.

All four verified end-to-end with a scripted Playwright pass against a
production build (`vite preview`) rather than just a type-check: assigned
a clock to a Week cell, confirmed the cell showed its name, double-clicked
it and confirmed the Clock screen opened with that clock's name in the
header field, clicked a Library card's name and confirmed the same, and
captured the actual downloaded filename from a real Export click
(`clockwheel-2026-09-29-1837.json`). Also renamed a clock to a
50-character string and screenshotted the resulting Week cell to confirm
the ellipsis truncation looks right rather than just trusting the CSS.

## Seed clock renamed "Daytime 1" → "Example" (2026-09-30)

`data/clocks.ts`'s `seedClocks()` — the one clock a brand-new browser
starts with, since `loadInitial()` in `state/store.tsx` only calls it when
`localStorage` has no saved state at all — is now named `"Example"`
instead of `"Daytime 1"`. Existing users (anyone with saved state already)
are unaffected; this only changes what a first-time visitor sees. Verified
with a fresh (no localStorage) Playwright page load against a production
build, confirming the Library card reads "Example".

## New Guide screen, placeholder text (2026-09-30)

John wants an intro screen for Clockwheel explaining how to use it,
written in his own words — this adds the screen and its plumbing with
clearly-labelled placeholder copy, ready for his text to replace it later.

- `src/screens/GuideScreen.tsx` (new): a `.card`-based page — kicker
  ("Start here") + `<h2>How to use Clockwheel</h2>`, an intro paragraph,
  then one `<h3>`/paragraph pair per existing tab (Library, Clock, List,
  Week, Summary, Categories), all currently reading "Placeholder — …". A
  `Go to Library` primary button at the end calls `setScreen('lib')`. Not
  meant to be the final shape — John may want to restructure once he's
  actually writing, this is a reasonable starting layout, not a spec.
- `state/store.tsx`: `Screen` type gained `'guide'` (added first in the
  union, matches its nav position). `loadInitial()` now special-cases the
  *no-`localStorage`-at-all* branch to return `screen: 'guide'` instead of
  the regular `defaults.screen` ('lib') — everywhere else (existing state,
  parse errors, backtimer pinning) is untouched. This piggybacks on the
  exact same "is this a first-ever visit" check the Example-clock seeding
  already relies on, so the two stay in sync for free: once someone
  navigates anywhere, `screen` gets persisted like the rest of the state,
  so this only ever fires once per browser — after that, Guide is still
  reachable, just not automatic.
- `components/Nav.tsx`: added `{ screen: 'guide', label: 'Guide' }` as the
  *first* entry in `LINKS`, ahead of Library. Nothing else needed for the
  "not on backtimer.baish.net" requirement — `Nav` already reduces `links`
  to `[]` on `isBacktimerHost()`, so a new `LINKS` entry is automatically
  excluded there with no extra flag.
- `src/App.tsx`: added the `GuideScreen` import and
  `{screen === 'guide' && <GuideScreen />}` alongside the other screens.

Verified end-to-end with Playwright against a production build: a fresh
browser on the Clockwheel domain lands on Guide with a working "Go to
Library" button; reloading afterward stays on Library (doesn't re-show
Guide); the Guide nav link still opens it on demand; and a fresh browser
on `?host=backtimer` (same host-mode check `backtimer.baish.net` uses) has
no Guide link and never renders the Guide screen at all.

**Not done yet — waiting on John:** the actual wording. He's writing it
himself in a separate doc and will share it here; next step is swapping
the `SECTIONS` placeholder content (and the intro paragraph) for his real
text, and adjusting the section structure/headings if his version doesn't
map one-to-one onto the six tabs.

## Nav reordered to Library, Categories, List, Clock, Week, Summary, Backtimer, Guide (2026-09-30)

John's requested reading order. Guide confirmed to go last, after checking
where it had been placed (first, ahead of Library) before making the
change. Purely a reorder of `Nav.tsx`'s `LINKS` array — no other logic
depends on that array's order. In particular, the auto-land-on-Guide
behaviour for a first-ever visit (`loadInitial()` in `state/store.tsx`)
is driven by a separate check, not by `LINKS` position, so it still fires
correctly with Guide moved to the end — verified with a fresh-localStorage
Playwright load after the reorder.

## Fonts self-hosted instead of loaded from Google's CDN (2026-09-30)

Follow-up to a UK GDPR/PECR conversation with John (not code — just
discussing what the app does with data before he opens it up to other
users). One concrete finding from actually checking the code: `organic.css`
was loading Caprasimo and Figtree live from `fonts.googleapis.com`, which
means every visitor's browser contacted Google directly on every page
load, handing over their IP address with no way to know it was happening.
This is a well-known specific gotcha in this space (a German court ruled
on exactly this pattern in 2022) and is trivial to remove entirely rather
than reason about.

Fixed by switching to `@fontsource/caprasimo` and `@fontsource/figtree`
(new `dependencies`), which ship the actual font files and bundle them at
build time instead of fetching them live. `organic.css`'s `@import url(...)` of
Google's CSS2 endpoint became four `@import` lines pulling in exactly the
weights the old URL asked for (Caprasimo 400; Figtree 400/600/700) —
`@fontsource/<font>/<weight>.css`. Vite resolves these like any other
node_modules CSS import and inlines the referenced `.woff2`/`.woff` files
as hashed assets under `dist/assets/`, so the built site is fully
self-contained.

Verified with Playwright against a production build: zero requests to any
non-localhost origin on page load (previously this would have shown
`fonts.googleapis.com`/`fonts.gstatic.com`), and `document.fonts` reports
both Caprasimo 400 and Figtree 400 as `status: "loaded"` from local
(200-status, localhost) `.woff2` files — confirmed visually too, headings
still render in Caprasimo. No visual change, same weights as before.

## Backtimer: legal/contact footer + a Clear button (2026-09-30)

Backtimer is being circulated to trial users before Clockwheel is, so
John wanted its "nothing is sent anywhere, here's who to contact" notice
in place first — Clockwheel's equivalent is going into the Guide screen's
text, which he's writing separately, and can wait.

- `state/store.tsx`: new `resetBacktimer` action —
  `setEdited((s) => ({ ...s, backtimer: seedBacktimer() }))` — wipes the
  out time back to 60:00 and empties the item list. Unlike every other
  destructive action in this app (`removeSegment`, `removeBacktimerItem`,
  `deleteCategory`, …), which all act without a confirmation prompt, this
  one is guarded by a `window.confirm()` in `BacktimerScreen.tsx`
  (`handleClear`) — the first `window.confirm` anywhere in the codebase.
  Justified because there's no library of saved Backtimers to fall back
  on the way there is for clocks: this wipes the *only* copy of whatever
  someone's typed in, so it's meaningfully more destructive than anything
  else a stray click could do here.
- A "Clear" button sits top-right, next to the existing "Add item" button.
- A footer notice, exact wording as given, sits below the table/cards
  (marked `data-noprint="1"` — it's not part of the printed schedule):
  "Thanks for visiting. Backtimer is a free-to-use personal project by
  John Baish. It is not supported by the BBC. Nothing you type here is
  sent anywhere; your data is only saved in your own browser and you can
  clear it at any time. Contact: backtimer@baish.net." The words "clear
  it" are a `<button>` styled as inline underlined text (not a separate
  component — just enough CSS reset to look like a text link) calling the
  same `handleClear`, so both entry points share one confirm-then-reset
  path. The email address is deliberately plain text, not a `mailto:`
  link, per John's instruction.
- Because `BacktimerScreen` is the exact same component regardless of
  which domain rendered it (`App.tsx` just checks `screen === 'backtimer'`
  — see `lib/hostMode.ts` for how the domain-specific bits elsewhere in
  the app work), this footer needed no host-conditional logic at all to
  appear on both `backtimer.baish.net` and Clockwheel's own Backtimer tab.

Verified with Playwright: the exact notice text renders in both contexts;
no `mailto:` link exists anywhere on the page; clicking Clear (or "clear
it") after dismissing the confirm leaves the item list untouched; accepting
it resets to 0 items / 60:00 out time.

## Backtimer: copy tweaks, footer spacing, and a Reverse (display order) button (2026-09-30)

Follow-up round after John actually saw the footer live.

- Empty-state copy (both the mobile-card and desktop-table branches) is now
  "No items yet — check and change your out time above, then add the name
  and duration of the items before it, working backwards." — replacing
  "add the last thing before your out time first."
- Footer: dropped the opening "Thanks for visiting." (John's own call,
  after seeing it live — read as implying he had something to gain from
  visits) and gave it noticeably more breathing room above the divider
  (`marginTop` 'var(--space-6)' → a flat `64` — "a few lines," not the
  existing spacing scale's next step up, which would have been too small
  a jump from --space-6's 26.4px to --space-8's 35.2px).
- **New Reverse button** (`toggleBacktimerReversed` in `store.tsx`,
  persisted as `backtimer.reversed`), sitting on its own centered row
  between the list and the footer — deliberately not grouped with
  Add item/Clear, since it's a view preference rather than a data-editing
  action. Only rendered when there's at least one row (nothing to flip
  otherwise).
  - `reversed` is **display-only** — it never touches `items`' stored
    order or how times are calculated. `BacktimerScreen` now computes
    `computed = withBackTimes(seed, outTime)` (the one true order,
    latest-thing-first) and derives `rows = reversed ? [...computed].reverse() : computed`
    for everything that renders. The "starts in the hour before this one"
    warning stays anchored to `computed`'s last element specifically —
    that's about the underlying data (which item is genuinely earliest),
    not about which end of the list is currently on top, so it must NOT
    read from the flipped `rows`.
  - The one place a flip isn't free: drag-reorder. `useDragReorder` always
    works in on-screen row positions and calls back with those same
    positions; when `reversed`, visual position `i` is the mirror of the
    real array index (`rows.length - 1 - i`), so `commitReorder` in
    `BacktimerScreen.tsx` translates both the `from` and `to` index through
    that mirror before calling `reorderBacktimerItems`. Verified by name:
    added Item A/B/C in that order (so array order is A,B,C — "Add item"
    still always appends), reversed the display (confirmed C,B,A on
    screen), dragged the top row to the bottom (confirmed B,A,C — i.e. C
    moved to the end while B/A's relative order held), then un-reversed
    and confirmed the underlying array is genuinely now C,A,B — the
    mirror-image of what the reversed view showed post-drag, proving the
    translation, not just the display, was correct.
  - "Add item" / Tab-past-the-last-row-adds-a-new-one deliberately keep
    their existing meaning ("append the next-earliest item to the real
    array") regardless of `reversed` — not reinterpreted as "append at
    whichever end is on screen." The new row's input still autofocuses
    (existing behaviour, unchanged), and focusing an off-screen input
    scrolls it into view regardless of which end of a reversed list it
    lands on, so this doesn't strand anyone typing.
  - `reversed` is optional on the `BacktimerState` type
    (`reversed?: boolean`) rather than required, because it was added
    after Backtimer already had real persisted users — `loadInitial()`'s
    shallow `{...defaults, ...parsed}` merge doesn't backfill new fields
    on an already-saved nested object like `backtimer`, so existing saved
    state has no such key at all. Every read treats a missing value as
    `false` (`!!backtimer.reversed`) rather than assuming the field exists.
  - `resetBacktimer()`/Clear already resets to `seedBacktimer()` wholesale,
    which now includes `reversed: false` — confirmed Clear also un-reverses
    as part of wiping everything else back to its starting state.
  - New `IconArrowUpDown` in `lib/icons.tsx` (lucide-react's
    `ArrowUpDown`), following the file's existing `withStroke` pattern.

All of the above verified end-to-end with Playwright against a production
build, in both the desktop-table and mobile-card (narrow) layouts.

## Renamed Clockwheel → Clockmaker (2026-09-30)

John's reasoning: "Clockwheel" looks less like a wheel now that the UI has
moved on, some people may only ever use the List layout (not the circular
Clock face the old name evoked), and a word ending "-er" reads as a
"doing" word — a maker's tool, not a noun for the object it produces.

**What actually changed** (all cosmetic, user-facing text only):
`Nav.tsx`'s brand span, `index.html`'s `<title>`/`og:title`/`twitter:title`,
`GuideScreen.tsx`'s placeholder heading and intro paragraph, two
`importState` error messages in `store.tsx`, and a handful of code
comments (`hostMode.ts`, `vite.config.ts`, `Nav.tsx`, `store.tsx`) for
accuracy. `LibraryScreen.tsx`'s export button now downloads
`clockmaker-YYYY-MM-DD-HHmm.json` instead of `clockwheel-...json` — purely
the filename a browser saves, which nothing in the app ever reads back, so
changing it has zero effect on whether any file (old or new) imports.

**What deliberately did NOT change, and why** — this was the actual point
of thinking it through before touching anything:
- **`STORAGE_KEY = 'clockwheel-state-v2'`** (`store.tsx`) — the
  `localStorage` key everything is actually saved under. Never shown to
  anyone. Changing it would make `loadInitial()` find nothing under the
  new key and treat every existing user (including John, mid-project) as
  brand new — not deleting their old data, just silently never looking at
  it again. Left exactly as-is, permanently; a comment now says so
  explicitly at the declaration, so nobody "fixes" this later by mistake.
- **`app: 'clockwheel'`** — the tag stamped into every exported backup
  JSON's wrapper object, and checked on import
  (`wrapper.app !== 'clockwheel'`). Also never shown to anyone. Left as the
  literal string `'clockwheel'` on both the write side (`exportState`) and
  the read side (`importState`'s check) — so every backup, from before this
  rename, after it, or in the gap between renaming the code and someone
  actually re-exporting, is stamped and read identically. Only the
  *human-readable* wording around that check changed ("Clockmaker export
  file" instead of "Clockwheel export file").
- **The domain.** `clockwheel.baish.net` is unchanged — John's doing the
  DNS side separately, in his own time, and it wasn't this session's place
  to guess a new domain name or pre-emptively point anything at a domain
  that doesn't exist yet (that would just break the thing it was meant to
  fix). So: `og:url` and `og:image` in `index.html` still read
  `https://clockwheel.baish.net/...` — deliberate, commented in place — and
  the actual link-preview image `public/og-clockwheel.png` was
  regenerated in place (same filename, same URL) with "Clockmaker" in the
  artwork instead of "Clockwheel", so the *currently live* domain shows
  correct-looking branding immediately, without waiting on DNS. Follow-up
  once the new domain exists: update `og:url`/`og:image` to match it (and
  probably rename the image file at that point, since nothing will still
  depend on the old path).
- **The GitHub repo name** (`JohnBaish/clockwheel`) and whatever Vercel
  calls the project internally — recommended against renaming either.
  Neither is ever visible to an end user; renaming a GitHub repo mid-flight
  risks Vercel's git integration needing to be reconnected for no visible
  benefit. Treated the same as `STORAGE_KEY` — an internal codename that's
  fine to permanently outlive the product's current display name.

**One expected side effect during the gap before DNS moves:** visiting
`clockwheel.baish.net` now shows a site titled/branded "Clockmaker" — the
domain and the displayed name won't match until John's DNS work is done.
Flagged to him in advance; not a bug.

Not touched: Backtimer's own branding (`backtimer.html`'s tags, its
footer text, `BACKTIMER_HOST` in `hostMode.ts`) — already fully
independent of the word "Clockwheel"/"Clockmaker" either way, confirmed
by the original audit before making any change.

## Time columns get a permanent "read-only" chip (2026-09-30)

John noticed List's Time column and Backtimer's Starts column looked the
same as the genuinely editable Dur column, because `.table tbody tr:hover`
lights up the whole row's background — hovering a Time value drew a pale
box that looked exactly like an invitation to click, even though nothing
happens if you do. His own proposed fix: make that pale box permanent for
Time specifically (not row-triggered), darkening further only on direct
hover, so it reads as a static value rather than an editable one at a
glance — the opposite state to `.plain-input`, which shows nothing until
you're about to interact with it.

Implemented pretty much exactly as he described: new `.time-chip` class
(`global.css`) — `background: var(--color-neutral-100)`, pill-shaped,
`:hover` steps to `var(--color-neutral-200)`. No `cursor: pointer` — there's
nothing to click, so the cursor staying the default arrow matters as much
as the visual treatment. Wrapped around the computed time value specifically
(not the whole `<td>`) in all four places it appears: `ListScreen.tsx`'s
desktop table Time column and narrow-card time span, and the equivalent
pair in `BacktimerScreen.tsx`'s Starts column. Existing conditional
styling (bold+dark for a pinned segment in List, accent color for a
Backtimer item that's rolled into the hour before) moved from the `<td>`
onto the new `<span>` — same logic, just now colouring the chip's text
rather than a bare `<td>`.

## baish.net root domain: a simple 3-link landing page (2026-09-30)

John wants people who wander to bare `baish.net` out of curiosity (rather
than a specific subdomain) to land somewhere useful instead of the old
Blogspot default it currently resolves to. Asked for a simple page, in
keeping with Clockmaker's look, linking to Backtimer, Clockmaker (even
though that subdomain doesn't exist yet — deliberate, per John), and his
blog.

**New files:**
- `landing.html` (project root, sibling to `index.html`/`backtimer.html`) —
  three whole-card links (`.card.link-card`), each with a title and one
  line of description. Not built on the React app at all — no `#root` div,
  no app-mounting script. Its OG/meta tags point at `https://baish.net/`
  directly (unlike Clockmaker's og:url during its own rename — baish.net
  *already* resolves somewhere today, John's just repointing it, so unlike
  a subdomain that doesn't exist at all yet, this URL will be correct the
  moment his DNS change lands, not before and not in some broken interim).
- `src/landing.ts` — the entry script `landing.html`'s `<script type="module">`
  points at. Only imports `organic.css`/`global.css` — deliberately not
  `main.tsx` — so the fonts/colors/`.card` styling match the rest of the
  site without pulling in React or any app code. Confirmed in the build
  output: `landing.html` loads a ~0.7kB CSS-import shim, not the ~260kB
  React bundle `index.html`/`backtimer.html` load.
- New `.link-card` class (`global.css`): `.card` (organic.css) plus a
  link-specific hover/focus state (accent border + faint accent tint) —
  built on the existing card styling rather than a bespoke one, and this
  is the one place in the app where that hover *should* imply "click me",
  unlike the time-chip above.

**Routing (extends the same pattern `backtimer.baish.net` already uses):**
- `vite.config.ts`: added `landing.html` as a third `rollupOptions.input`
  entry, so it gets built as its own real file Vercel/middleware can serve.
- `middleware.ts`: refactored the inline backtimer-specific logic into a
  shared `serveStatic(path, request)` helper (fetches this deployment's own
  static file and rebuilds the Response with just the header it needs —
  same header-corruption fix from the backtimer.baish.net saga, now shared
  rather than duplicated), then added
  `if (host === 'baish.net' || host === 'www.baish.net') return serveStatic('/landing.html', request)`
  alongside the existing backtimer branch. `www.` handled defensively even
  though nothing points there yet — costs nothing, and someone typing the
  www. prefix out of habit shouldn't hit a different result than someone
  who doesn't.

**What this session could and couldn't verify:** `landing.html` itself
(content, links, hover state) was checked directly with Playwright against
a production build — screenshots taken, all three links and their exact
href targets confirmed, `.link-card` hover state confirmed. What could
NOT be verified here: the actual host-based routing in production, since
`vite preview` doesn't run Vercel Edge Middleware at all — that only
executes on Vercel's real infrastructure. Confidence here rests on this
being the identical pattern already proven working for
`backtimer.baish.net` in production (same session, see the link-preview
saga above), applied to one more host string.

**Left for John — advice given, not yet actioned:**
1. **Same Vercel project, not a new one.** A Vercel project already serves
   multiple custom domains simultaneously (`clockwheel.baish.net` and
   `backtimer.baish.net` both point at this one project today) — adding
   `baish.net` as a third custom domain on the *same* project is the same
   action John's already done twice, not a new kind of setup.
2. **The exact DNS record is Vercel's to give, not this session's to
   guess.** A subdomain (`backtimer.baish.net`) usually wants a CNAME; an
   apex/root domain (`baish.net` itself, no subdomain) technically can't
   have one — Vercel's own domain-settings page will show the specific
   record type and value it wants once John adds `baish.net` there. Not
   asserted here from memory, since this session has no live access to
   confirm today's exact value and a wrong guess would be worse than no
   answer.
3. **`www.baish.net`** — code already handles it (see above); John would
   still need to add it as a domain in Vercel/DNS too if he wants it to
   actually resolve, same as the bare domain.

**Follow-up (2026-09-30):** John gave the blog URL —
`https://jbaish.blogspot.com/` — confirming the guess above about Blogspot
custom-domain mappings; swapped in for the `"#"` placeholder. He also
asked to flip the header's visual hierarchy: `<h1>` (heavy Caprasimo) is
now "baish.net" (lowercase, matches how he writes the domain elsewhere),
and `.card-kicker` (small, muted, accent-coloured, already
`text-transform: uppercase` in CSS) now holds "John Baish" — written in
mixed case in the markup since the CSS transforms it to caps regardless,
so the source stays a normal name rather than a hardcoded shout. This page
is now feature-complete on the code side; only John's DNS/Vercel-domain
step remains before it's actually reachable.

## clockmaker.baish.net is live — link-preview tags follow-up (2026-09-30)

John's DNS work landed: `clockmaker.baish.net` now resolves (confirmed via
the CNAME already visible in his DNS panel screenshot, matching
`backtimer`/`clockwheel`'s target, plus his own confirmation it's working).
This was the deferred half of the Clockwheel → Clockmaker rename — at the
time, `index.html`'s `og:url`/`og:image` were deliberately left pointing at
`clockwheel.baish.net` since the new domain didn't exist yet.

- `public/og-clockwheel.png` → renamed to `public/og-clockmaker.png` (`git mv`,
  history preserved) — same image, just the filename catching up now that
  there's a stable domain to serve it from.
- `index.html`: `og:image`/`twitter:image` now
  `https://clockmaker.baish.net/og-clockmaker.png`; `og:url` now
  `https://clockmaker.baish.net/`. Comment above them rewritten — no longer
  explaining a deferred TODO, just stating where they point and why.
- `hostMode.ts`'s top comment updated similarly: was written assuming only
  `clockwheel.baish.net` existed; now notes both domains resolve to the
  same project (`clockwheel.baish.net` wasn't removed — John didn't ask for
  that, and its DNS record is still in place per his own screenshot — it's
  just no longer the primary/branded one).

Not touched: `clockwheel.baish.net` itself keeps working (nothing in this
app treats it specially either way — both it and `clockmaker.baish.net`
fall through to the same "else" branch in `hostMode.ts`/`middleware.ts`
that serves the normal app). Whether to eventually retire that domain is
John's call, not something this session assumed.

## Time-chip follow-up, round 2: it was actually meant for Dur, not Starts/Time (2026-09-30)

John reported not seeing the read-only chip change at all, even after a
hard refresh. Investigation confirmed the code was genuinely live (checked
both this working tree and the GitHub-connected one Vercel deploys from,
rebuilt fresh, measured computed styles in a real browser) — the design
just wasn't what he'd actually meant. Two clarifying rounds:

1. First clarification: he wanted the *box* on Dur (the editable column),
   not Starts/Time — reversed from the initial read of his original
   message. Started applying `.time-chip` (pale permanent pill) to Dur
   inputs too.
2. Second clarification, before that above work was even committed: not
   `.time-chip`'s look at all — he doesn't want Dur *permanently* looking
   like Starts/Time's shaded pill. He wants Dur's *current hover state*
   (the border `.plain-input:hover` already shows) to become its
   *permanent* resting look, and then hovering to go one step further —
   either matching the existing editing/focus look, or a darker version of
   the new resting state, whichever reads better. Chose the latter: reusing
   the focus look for mere hover would blur the distinction between "about
   to click" and "now actually editing," which is worth keeping legible.

**What actually shipped:** new `.outlined-input` class (`global.css`),
applied alongside `.plain-input` on all four Dur inputs (List desktop +
narrow, Backtimer desktop + narrow) — NOT a new standalone class, a
modifier compounded onto `.plain-input` specifically so it doesn't touch
`.plain-input` itself, which is shared by segment/item name fields, the
clock name field, and Backtimer's out-time field — none of which were
asked for or should look any different.
```
.plain-input.outlined-input { border-color: var(--color-neutral-300); }
.plain-input.outlined-input:hover { border-color: var(--color-neutral-500); }
.plain-input.outlined-input:focus-visible { border-color: var(--color-accent); background: var(--color-surface); }
```
Three-step progression: resting (light border, what used to be hover-only)
→ hover (darker border) → focus/editing (accent border + filled
background, unchanged from before).

**A real bug caught by actually testing, not just eyeballing a
screenshot:** the first version omitted that third `:focus-visible` line,
relying on the existing single-class `.plain-input:focus-visible` rule
inherited from above. That rule has lower specificity (one class) than
`.plain-input.outlined-input:hover` (two classes) — and clicking a field
with a mouse leaves the cursor *hovering over it while it's also focused*,
which is the normal way anyone edits Dur. Measuring the actual computed
`border-color` in a headless browser (not just looking at a screenshot)
caught that the darker hover border was silently winning over the accent
focus border in exactly that everyday case — the "now editing" cue would
have almost never actually appeared. Fixed by repeating the
`:focus-visible` rule at matching specificity, declared after `:hover`, so
it wins the tie when both pseudo-classes are true simultaneously. Re-verified
after the fix: hovering shows the darker border, and clicking to edit
(mouse still resting on the field) correctly shows the accent border +
fill, not the hover state bleeding through.

Starts/Time's `.time-chip` was left completely untouched throughout this —
John was explicit that only Dur needed fixing, and that Starts/Time would
be revisited separately afterward if needed at all.

## Starts/Time reverted to pre-chip appearance; Dur's redesign kept (2026-09-30)

The promised revisit: John asked to see the actual pre-change screenshot
(not just take it on trust that his memory of "before" was right) before
deciding. Built a real comparison rather than guessing — added a temporary
`git worktree` at `484bc32` (the commit immediately before `.time-chip`
was introduced), symlinked `node_modules` into it to skip a fresh install,
built and served it on a separate port, and screenshotted List and
Backtimer there. Sent both the "before" and current screenshots side by
side. Verdict: preferred the original Starts/Time look; happy with Dur's
new outlined-border treatment as shipped.

Reverted Starts/Time to the exact pre-`.time-chip` markup — pulled directly
from `git show 484bc32:...` rather than reconstructed from memory, so it's
provably identical to before, not just "close":
- `ListScreen.tsx`: desktop table's Time `<td>` is a plain
  `<td className="mono" style={{...}}>` again (was briefly a `<td><span
  className="mono time-chip">...</span></td>`); the narrow-card Time
  `<span>` just lost the `time-chip` class (it was already a span, no
  structural change needed there).
- `BacktimerScreen.tsx`: identical treatment for the Starts column, both
  desktop and narrow layouts.
- `global.css`: deleted the now-completely-unused `.time-chip` class and
  its explanatory comment outright, rather than leaving dead CSS behind.

Dur's `.outlined-input` (permanent border, darkens on hover, accent
border + fill when focused) is untouched by any of this — confirmed by
measuring its computed border-color post-revert, still showing the
resting-state neutral border as expected. Verified with Playwright against
a fresh build: zero `.time-chip` elements remain anywhere, Time/Starts
cells have a fully transparent background again, Dur's border is
unaffected.

## Backtimer-only nav skips the hamburger on narrow screens (2026-09-30)

John's observation: `backtimer.baish.net`'s nav already has no links (see
`lib/hostMode.ts`/`Nav.tsx` — `links = backtimerOnly ? [] : LINKS`), so the
narrow-screen hamburger there was only ever hiding two things behind an
extra tap — Print and the saved-tag. Not worth the toggle for two items.

- `Nav.tsx`: the `.nav-menu-toggle` button now only renders when
  `!backtimerOnly` (previously rendered unconditionally, with only its CSS
  visibility gated by the breakpoint). `.nav-panel` gets an extra
  `nav-panel-static` class when `backtimerOnly`.
- `global.css`: inside the existing `@media (max-width: 720px)` block,
  `.nav-panel.nav-panel-static { display: contents; }` — same rule the
  wide-screen default already uses, just also applied below the
  breakpoint for this one case. Two classes beats the plain `.nav-panel`
  narrow-screen rule's one-class specificity, no `!important` needed.
- Net effect: Print and the saved-tag now sit directly under the
  "Backtimer" brand as their own line (`.nav`'s existing `flexWrap: 'wrap'`
  handles that naturally — no new layout code needed), rather than being
  hidden until a hamburger tap. Clockmaker's own narrow nav (all 8 links +
  Print + saved-tag) is completely untouched — still collapses behind the
  hamburger exactly as before, verified by opening it and confirming the
  link list appears.
- Verified end-to-end with Playwright at a 390px-wide viewport: standalone
  Backtimer shows zero `.nav-menu-toggle` elements and Print/saved are both
  visible without clicking anything; Clockmaker still shows exactly one
  hamburger, with its links hidden until clicked and visible after.

## baish.net landing page: "(Under development)" next to Clockmaker (2026-10-01)

`landing.html`'s Clockmaker card title: `Clockmaker <span style="font-style:
italic; font-weight: bold;">(Under development)</span>` — inline style, not
a new class, matching this file's existing minimal-CSS approach (no
dedicated stylesheet beyond `src/landing.ts`'s import of the shared design
system). Inherits `.card-title`'s font-family/size/colour, just adding
italic + bold on top.

Worth noting since it's not obvious from the markup alone: `@fontsource/
caprasimo` (the self-hosted font — see the earlier Clockwheel→Clockmaker
font rename entry) only ships one weight/style (400, upright) — there's no
real italic or bold Caprasimo design to switch to. Requesting them anyway
makes the browser synthesize both (faux-slant, faux-embolden) rather than
rendering actual italic/bold glyphs. Didn't assume this would look fine —
built and screenshotted it first. It renders cleanly with no visible
artifacts, so shipped as asked; flagging the mechanism here in case a
future font swap ever needs an italic or bold weight added deliberately
(a synthesized style can look rough on some faces, just not this one).

**Follow-up, same day:** John reported it looked "a bit mushy" on his own
browser once actually live — screen rendering of a synthesized faux-
italic/bold can vary by device/browser in ways a single screenshot here
doesn't catch. Reverted to plain text, no span/style at all — "Clockmaker
(Under development)" now reads in exactly the same regular weight/style
throughout, inheriting `.card-title` with nothing added on top.

## Real favicons for Clockmaker and Backtimer, replacing a leftover placeholder (2026-10-03)

John noticed Backtimer's browser tab showed what he thought might be the
Vercel logo. Checked `public/favicon.svg` directly rather than guessing —
it wasn't Vercel's logo (that's a plain black triangle), but it also had
nothing to do with either app: a purple-to-blue gradient lightning bolt,
almost certainly an unswapped default from whatever scaffold/template this
project originally started from (same `public/` directory `index.html`,
`backtimer.html`, and `landing.html` all pointed at — see the top of this
file's own "original Claude Design handoff" reference). Confirmed by
actually rendering it at 128/32/16px before saying anything, rather than
asserting what it was from the raw SVG markup alone.

**Design:** rather than inventing new iconography, reused the clock-face
language already established in `public/og-clockmaker.png`/
`og-backtimer.png` (circle, hour hand, minute hand, "10:10" position — the
classic near-symmetric clock-logo angle, chosen because it stays legible
at favicon sizes where most other hand positions don't) and the app's own
Organic palette (`#f5ead8` cream, `#c67139` terracotta, `#201e1d` ink).
The two are the *same* glyph with inverted fill, specifically so they're
obviously related but easy to tell apart in a row of browser tabs:
- `public/favicon.svg` (Clockmaker + the baish.net landing page, which
  wasn't asked about specifically but had no reason to go back to the old
  placeholder either): cream disc, terracotta ring, ink hour hand,
  terracotta minute hand.
- `public/favicon-backtimer.svg` (new file): solid terracotta disc, ink
  hour hand, cream minute hand — the inverse, so it reads as "the other
  one" at a glance rather than needing to be studied.
- `backtimer.html`'s `<link rel="icon">` now points at
  `/favicon-backtimer.svg` instead of the shared `/favicon.svg`;
  `index.html` and `landing.html` are unchanged (both already pointed at
  `/favicon.svg`, which is where the redesign landed).

Hand-written SVG (not a screenshot/raster export like the OG images) —
appropriate for a favicon specifically, since it needs to stay crisp at
arbitrary small sizes a browser might request, not just the handful this
session happened to preview.

Before showing anything, rendered both at 128/32/16px — including actual
16px, the real Chrome-tab size — and in simulated light- and dark-theme
tab strips, since "looks fine as a big preview" doesn't guarantee "reads
correctly as a 16px tab icon," and favicon legibility was the entire point
of this request. Sent that comparison for approval before touching any
real file; John confirmed before anything was wired in. Verified
end-to-end after wiring: built, served, and fetched each of the three
HTML entries' actual `<link rel="icon">` target at runtime, confirming the
right file loads for each and that no trace of the old lightning-bolt SVG
(`863bff`) remains anywhere.

## Week screen: "Local"/"Non-local" renamed to "Active"/"Inactive" (2026-10-03)

John's own page heading for this screen has always read "Schedule"
(`WeekHeader.tsx`'s `<h2>`, distinct from the nav tab's label "Week") —
worth noting since he referred to it as "Schedule" and that's genuinely
what the screen calls itself, not a mismatch to chase down.

Audited with a full case-insensitive search for "local" across `src/`
before touching anything, specifically to separate what's user-visible
from what's just an internal name — same principle as `STORAGE_KEY`
surviving the Clockwheel→Clockmaker rename. Seven user-facing strings
changed, pure word-for-word swaps with zero logic changes (confirmed by
testing, not just reading the diff):
- `WeekHeader.tsx`: "X of Y local hours assigned" → "...active hours..."
- `WeekScreen.tsx`: the "Local hours" section label above the grid → "Active hours"
- `WeekScreen.tsx`: "mark them local or non-local" (description line) → "active or inactive"
- `WeekScreen.tsx`: each cell's hover tooltip ("· non-local") → "· inactive"
- `WeekScreen.tsx`: the hover status line top-right of the grid → "inactive"
- `WeekScreen.tsx`: the legend swatch label → "inactive"
- `WeekScreen.tsx`: `outLabel` — the toggle button's own text. This one's
  the trickiest of the seven to get right, since it doesn't show the
  *current* state of the selection, it shows what clicking it would *do*
  (`allOut ? 'Local' : 'Non-local'` → `allOut ? 'Active' : 'Inactive'`) —
  select a currently-inactive block and the button reads "Active" (click
  to activate them); select an active one and it reads "Inactive". Verified
  this round-trips correctly post-rename with Playwright: selected a
  default (inactive) cell, confirmed the button said "Active", clicked it,
  re-selected the same cell, confirmed the button now said "Inactive".

**Deliberately left unchanged** — internal names nobody using the app
ever sees: the `outside` state field, `markLocal`/`doMarkLocal`,
`localKeys()` (`lib/weekStats.ts`), `DEFAULT_LOCAL` (`data/clocks.ts`),
the `.week-toggle-local` CSS class. Also left alone: `GuideScreen.tsx`'s
placeholder copy ("mark which hours are local vs. non-local") — John is
replacing that screen's entire text himself in a separate document he's
actively writing, so editing dead placeholder prose bound for deletion
wasn't worth doing.

Checked for accidental collisions before renaming — confirmed "active"/
"inactive" weren't already used for something unrelated elsewhere in the
app (the only hits were `document.activeElement`, an unrelated browser
API reference, not UI text).

## Backtimer footer notice: standalone-only (2026-10-04)

John's asked whether the "free-to-use personal project... not supported
by the BBC... Contact: backtimer@baish.net" footer could appear only on
the actual `backtimer.baish.net` domain, not Clockmaker's own Backtimer
tab — he's writing a Clockmaker-wide privacy notice for the Guide screen
separately, so this footer duplicating similar ground inside Clockmaker
itself was redundant.

`BacktimerScreen.tsx`'s footer `<div>` (the notice text, the "clear it"
link, everything below the Reverse button) is now wrapped in
`{isBacktimerHost() && (...)}` — same host check `Nav.tsx` already uses to
decide whether to show the full nav or go Backtimer-only. The Reverse
button and the Clear button up near Add Item are untouched and still show
in both contexts; only the footer notice itself is now standalone-only.
Verified with Playwright: Clockmaker's own Backtimer tab no longer shows
any trace of the footer text; `?host=backtimer` (the same override used
throughout this project to test the standalone presentation without real
DNS) still shows it in full.

**Also answered, no code change needed:** John asked whether Backtimer's
Clear button, when used from inside Clockmaker, wipes just Backtimer or
everything. Checked `resetBacktimer` in `store.tsx` —
`setEdited((s) => ({ ...s, backtimer: seedBacktimer() }))` — and it only
ever replaces the `backtimer` key; `clocks`, `categories`, `week`, etc.
are structurally untouched by the spread. Confirmed this wasn't just a
reading of the code but true in practice: built a clock, used Backtimer's
Clear, and the clock was still present in Library afterward. Already
correct, nothing to change here.

**Raised, not yet actioned — his own open question, not a decision made
here:** whether Clockmaker should get an equivalent "clear everything"
function of its own. Given the asymmetry in stakes — Backtimer's state is
one disposable out-time-and-a-list, while Clockmaker's could be months of
real clocks — this isn't being built speculatively. Worth a proper
back-and-forth with John on whether it's wanted at all before writing any
of it. John has since decided against it ("Let's leave it, it's probably
not necessary") — closed, not just deferred.

## Real Guide text, corner-clipping fix, Backtimer BBC sentence (2026-10-04)

John sent over his actual Guide copy (a `.docx`) now that he's about to
let people start using Clockmaker. Three things landed together:

**`GuideScreen.tsx` now carries John's real text**, replacing every
placeholder paragraph: the intro, and one heading+body pair per section —
Library, Categories, List, Clock, Week, Summary, Backtimer — in that
order (note this isn't the same order as the nav bar; it's John's own
walkthrough order, with Backtimer last since it's a separate tool). Text
was extracted from the `.docx` by unzipping it and parsing
`word/document.xml` directly with Python's stdlib `xml.etree.ElementTree`
— neither `pandoc` nor `python-docx` is available in this environment, so
this was the fallback. One extraction artifact needed fixing by hand: the
"Backtimer" heading and its body paragraph had no separator in the raw
XML ("BacktimerThis is a separate tool...") unlike every other section,
which was obviously a parsing quirk and not something John wrote that
way — split back into heading + body to match the other six.

Added a new closing block below the main card, **"About Clockmaker"**
(no visible heading — same quiet treatment as Backtimer's standalone
footer): "Clockmaker is a free-to-use personal project by John Baish.
Nothing you type here is sent anywhere, because your data is only saved
in your browser. Contact: clockmaker@baish.net." Styled to match
`BacktimerScreen.tsx`'s footer exactly (small/muted/centered, divider
above, `data-noprint="1"`) for visual consistency between the two tools'
"about" notices, even though this one isn't host-gated — Clockmaker
doesn't have Backtimer's standalone-vs-embedded split, so it always
shows.

**Fixed the rounded-corner clipping bug** John flagged earlier ("the 'P'
and half the 'l' at the start of 'Placeholder' hang over white space
rather than being within the nice arc of the darker background box"):
the `.card`'s padding was `var(--space-5)`, not generous enough at the
top-left for text to clear the curve. Bumped to `var(--space-6)` — same
design, just enough inset that the first line of real body text now
sits inside the arc instead of overhanging it. Verified visually with a
Playwright screenshot of just the card, not just by reading the CSS
numbers.

**`BacktimerScreen.tsx`**: removed "It is not supported by the BBC."
from the standalone footer notice — one sentence out of the existing
paragraph, nothing else touched. Footer now reads "Backtimer is a
free-to-use personal project by John Baish. Nothing you type here is
sent anywhere; your data is only saved in your own browser and you can
clear it at any time. Contact: backtimer@baish.net." Still host-gated
the same as before (standalone-only, per the previous entry above).

Verified all three with Playwright against a built `vite preview`: Guide
page shows the real section text and no leftover "Placeholder" string
anywhere on the page; standalone Backtimer's footer still has the
"free-to-use personal project" sentence but no longer the BBC one.

## Guide: linked Backtimer URL, "About Clockmaker" as a real section (2026-10-04)

Two follow-ups John asked for right after seeing the Guide page above.

**The `https://backtimer.baish.net` mention in the Backtimer section is
now a real link** (`target="_blank" rel="noopener noreferrer"`, styled
with the same accent colour/underline treatment as the "clear it" link
in Backtimer's own footer). Since only one section needed this, `body`
on `SECTIONS` is now typed `ReactNode` instead of `string` — every other
section still just passes a plain string, which renders fine either way.

**"About Clockmaker" is no longer a footer.** John wants it to read like
every other part of the Guide — same `h3` + `p` treatment, inside the
main card, no divider/no muted-small-centered footer styling — because
he's now deliberately differentiating this from Backtimer's standalone
footer rather than mirroring it (that footer is Backtimer-specific
UI chrome; this is just another paragraph of guidance). So the separate
`<div data-noprint="1">` block below the card is gone, and "About
Clockmaker" is simply the last entry in the `SECTIONS` array, same shape
as Library/Categories/etc. Text unchanged: "Clockmaker is a free-to-use
personal project by John Baish. Nothing you type here is sent anywhere,
because your data is only saved in your browser. Contact:
clockmaker@baish.net." It now sits right above "Go to Library".

Verified with Playwright: the link resolves, opens in a new tab, and
has the expected `rel`; "About Clockmaker" renders as an `h3` like the
other six sections; the old footer text appears exactly once on the
page (inside the card now, not twice or in a stray div below it).

## Delete a clock from the Library (2026-10-04)

John asked whether there was a way to delete a clock at all — there
wasn't; Library cards only ever had Open and Duplicate. He confirmed two
follow-up design questions with a plain "yes": warn if the clock is
currently assigned to any Week hours, and confirm before deleting, the
same way Backtimer's Clear already does.

- `state/store.tsx`: new `removeClock(id)` action. Deletes the clock from
  `clocks`/`clockOrder`, clears every `week[key]` entry that pointed at
  it (so a deleted clock can't be left dangling as an assignment nobody
  can see or edit), and — matching the same defensive pattern
  `importState` already uses when an imported file's `openClockId` no
  longer exists — reassigns `openClockId` and/or `sumSel` to the first
  remaining clock if either was pointing at the one just deleted.
  Deleting the very last clock leaves both pointing at a now-nonexistent
  id, which is fine: `clockOrder` is empty too, and both Library and
  Summary already have an explicit `clockOrder.length === 0` branch
  ("No clocks yet") that never reads `clocks[openClockId]`/`clocks[sumSel]`
  in that state.
- `LibraryScreen.tsx`: a third button, "Delete", next to Open/Duplicate
  on each card — plain `btn-ghost` in neutral grey, not accent-coloured,
  so it doesn't read as the primary action of the row. `handleDelete`
  reuses the same `countUsage(id)` already computed for each card's
  "used N hours a week" tag, and builds the confirm text around it:
  `Delete "Name"? This can't be undone.` alone when unused, or with
  ` It's currently assigned to N hour(s) in the Week schedule — those
  hours will become unassigned.` appended when it's in use. One
  `window.confirm()` — same mechanism as Backtimer's Clear, no new UI
  pattern introduced.
- No per-category-style hard block on deleting an in-use clock (unlike
  `deleteCategory`, which refuses outright while a category's still
  referenced) — deliberately different, because blocking would trap
  someone who genuinely wants to retire a clock that happens to still be
  scheduled; the warning plus confirm is the whole safeguard, same
  weight as Backtimer's Clear wiping real typed-in data.

Verified end-to-end with Playwright: duplicated the seed clock so there
were two; deleting the unused one shows a plain confirm with no warning
sentence, and dismissing it leaves both clocks untouched; assigned the
duplicate to one Week cell, then deleting it shows the warning
correctly naming "1 hour", and accepting it removes the clock *and*
clears that Week cell back to unassigned (checked by hostname-free
title-attribute read, not just that the card vanished); deleting the
last remaining clock leaves Library showing its existing "No clocks
yet" empty state with no crash, and Summary's clock picker/table don't
blow up either on zero clocks.

## Guide copy additions; Library card now shows song count, "Not assigned"/"Used" (2026-10-04)

Three small John-authored wording/display changes, all text or display
order — no new behaviour.

- **`GuideScreen.tsx`'s Categories section**: "You can delete the
  example ones." → "You can delete the example ones, but we suggest you
  keep “Music” because it drives a song count function." — flagging that
  the "Music"-named category isn't just an example like the others,
  since `songCount()` (`lib/clockStats.ts`) keys off a category literally
  named "Music" (case-insensitive) to drive both EditorHeader's "N songs"
  tag and, as of this same change, the Library card's own song-count line
  below.
- **`GuideScreen.tsx`'s List section**: inserted a new sentence right
  after "Build your hour here.": "First, name your clock, then choose
  the hour to which it relates in the dropdown just above the name —
  this hour will appear in the centre of the circle of your finished
  clock." Describes the small "The [hour ▾] hour" control that sits
  above the name field in `EditorHeader.tsx` (shared by Clock and List),
  which the List section hadn't mentioned at all before.
- **`LibraryScreen.tsx`'s per-card display, reworked per explicit
  instruction** (name, then song count, then week-usage — in that
  order, replacing the old name/usage/news-junction-count layout):
  - Swapped `newsJunctionCount` for `songCount` as the card's second
    line (now reading e.g. "8 songs") — the news-junction count is
    gone from Library entirely, not just reordered; nothing else in the
    app still shows it (EditorHeader already switched from news
    junctions to songs back on 2026-09-27).
  - The usage line (now third, was second) is the same `countUsage(id)`
    computation as before, just reworded: "not in the week" →
    "Not assigned" (capital N), "used N hour(s) a week" → "Used N
    hour(s) a week" (capital U). The header's own separate summary chip
    ("N not in the week" / "all in use") was left exactly as-is — John
    asked specifically about the per-card line, not that chip, and
    there was no reason to assume he meant both.

Verified with Playwright: Guide page contains both new sentences intact;
a Library card with no segments in the "Music" category and no Week
assignment reads "Example" / "8 songs" / "Not assigned", in that order;
assigning it to one Week hour and re-checking shows "Used 1 hour a week"
with a capital U; confirmed "news junction" no longer appears anywhere
on the Library screen.

## Print moved out of the nav, into each screen's own header; added to Guide (2026-10-04)

John's observation: Print sitting in the nav bar (visible only on
Clock/List/Backtimer, appearing/disappearing as you navigate) read as
disconnected from the content it actually acted on. Proposed, and John
approved, relocating it into each screen's own action row — same place
Duplicate/Copy image (Clock+List) and Add item/Clear (Backtimer) already
live — and giving it a small icon so it reads consistently with
Backtimer's existing "+ Add item" icon-plus-label pattern. Also added a
Print button to Guide for the first time, since Print now lives per-screen
rather than behind one shared nav-bar condition that would have needed a
fourth screen name added to it.

- `lib/icons.tsx`: new `IconPrint` (lucide-react's `Printer`, same
  `withStroke()` wrapper every other icon here uses).
- `components/EditorHeader.tsx` (shared by Clock+List): a new `btn-ghost`
  Print button, accent-coloured text, first in the existing right-aligned
  group ahead of Duplicate/Copy image/Done — deliberately `btn-ghost`
  rather than `btn-secondary` like Duplicate/Copy image, so it still
  reads as the lightest-weight action of the four, matching the weight
  it had as a nav-bar ghost button before.
- `screens/BacktimerScreen.tsx`: Print added to the existing toolbar row,
  immediately before "Add item" — it, not Add item, now carries the
  `marginLeft: 'auto'` that pins the Print/Add item/Clear trio to the
  right edge.
- `screens/GuideScreen.tsx`: new — Guide's header (previously just the
  "Start here" kicker + `<h2>`) is now a flex row with Print added at
  the right, `marginLeft: 'auto'`. The "Go to Library" button at the
  bottom of the card picked up `data-noprint="1"` on its wrapping div
  (it had none before, since Guide never had anything to print) — Print
  itself prints exactly as described earlier for the Categories/List
  text additions, i.e. the card's actual content, so the on-screen-only
  button needed explicitly excluding.
- `components/Nav.tsx`: the old nav-bar Print button (the
  `screen === 'clock' || screen === 'list' || screen === 'backtimer'`
  conditional block) is gone outright, not just hidden — Print no longer
  has any presence in the nav at all, on any screen. One knock-on fix:
  that old button carried `marginLeft: backtimerOnly ? 'auto' : undefined`
  to keep itself (and, by extension, the saved-tag following it) pinned
  to the right edge of the Backtimer-only nav's wrapped second line
  (`.nav-brand`'s own `margin-right: auto` only pushes items on its own
  flex line, not a line wrapped below it — see the 2026-09-30
  "Backtimer-only nav skips the hamburger" entry for why that distinction
  matters here). With Print gone, that `marginLeft: 'auto'` moved onto
  the saved-tag itself, so it still sits flush right under the
  "Backtimer" brand on that host rather than drifting left now that
  nothing precedes it.

Nothing about *how* printing itself works changed — same `window.print()`
call, same `data-noprint`/`.print-only`/`.print-clock-card` CSS this
project has used since Print was first built (2026-09-27 entry above);
this was purely about where the trigger button lives and what it looks
like.

Verified with Playwright on a built `vite preview`: exactly one Print
button renders on each of Clock/List/Backtimer/Guide and zero on
Library/Week/Summary/Categories (where Print was never relevant);
`emulateMedia({ media: 'print' })` on all four confirms both `.nav` and
the new Print button itself are hidden in the printed output on every
one of them (not just that the button looks right on screen); the
standalone `?host=backtimer` nav was re-checked and the saved-tag still
sits right-aligned on its own line with no Print button anywhere in the
nav, matching the pre-existing layout contract from the 2026-09-30 entry.

**Follow-up, same day — narrow-screen regression caught and fixed.**
John asked whether this looked right on phones. Checking at 390px wide
surfaced a real bug this change introduced: `EditorHeader.tsx`'s
right-aligned button group (now Print + Duplicate + Copy image + Done —
four buttons, one more than before) had `flex: 'none'` on the group
itself, which sets `flex-shrink: 0` — so the browser never constrained
the group's width to fit the row at all, and it rendered as one
unbroken line wide enough to push "Done" off the right edge of the
screen entirely. Adding `flexWrap: 'wrap'` alone didn't fix it (a flex
item that refuses to shrink never gets narrow enough for its own
`flex-wrap` to have anything to wrap against) — the actual fix was
dropping `flex: 'none'` so the group can shrink to the row's available
width, at which point `flexWrap: 'wrap'` correctly drops Done onto its
own second line instead of overflowing. Verified by measuring
`document.body.scrollWidth` against the viewport at 390px before (30px
of real horizontal overflow) and after (0) on both Clock and List.

**Also found and, per John's go-ahead, now fixed — pre-existing, unrelated
to Print.** The same narrow-screen check turned up a second, separate
source of the same 30px overflow: the clock name field
(`EditorHeader.tsx`'s `<textarea rows={1}>`) has never had an explicit
width — a bare `<textarea>` falls back to its default `cols="20"`
intrinsic width, which at this field's 32px heading font renders
roughly 400px wide regardless of the actual name's length, bumping
against the `maxWidth: 420` already on its containing block
(`git log` confirms this div/textarea pairing dates to Print's original
2026-09-27 commit — well before today, not something this session's
relocation work touched or introduced).

Fixed with the same flexbox idiom already used two lines below it for
the tags block (`minWidth: 0` — a flex item's default `min-width: auto`
refuses to shrink below its content's min-content size, which is
exactly what was pinning this one wide): the name-block div dropped
`flex: 'none'` (which disabled shrinking outright via `flex-shrink: 0`)
in favour of the default `flex: 0 1 auto` plus an explicit
`minWidth: 0`, and the textarea itself gained `width: '100%'` so it
tracks whatever width its now-properly-shrinkable container actually
has, instead of falling back to its own oversized intrinsic default.
`maxWidth: 420` stayed exactly as it was — still the same desktop cap,
confirmed unchanged by screenshot comparison before/after.

Verified: zero horizontal overflow at 390px on both Clock and List, with
the default short "Example" name; re-tested with a deliberately long
50-character name typed in at 390px — the field correctly wraps onto
multiple lines within the viewport (no new overflow), confirming this
fix reinforces rather than conflicts with the existing 40-char-cap/
auto-grow-height wrapping behaviour from the 2026-09-28 "name field now
wraps" entry above. Also re-screenshotted the same long name at desktop
width to confirm no regression there — field still caps at 420px and
wraps exactly as before.

## Comprehensive narrow-screen audit; dead Save button removed; Week/Summary phone fixes (2026-10-04)

John asked for a full narrow-screen pass across every screen this
session hadn't already checked (Library, Categories, Week, Summary),
plus the standalone Backtimer domain and the baish.net landing page —
on top of the Clock/List fixes already shipped above. Checked each with
real content (multiple clocks, an import error banner, an assigned Week
cell, a Backtimer item) at 390px, both for raw horizontal overflow
(`document.body.scrollWidth` vs. viewport) and by actually looking at
the screenshots, not just the overflow number.

**Clean, no changes needed:** Library (one card and three), Categories,
the error banner, standalone Backtimer (nav and an added item), and the
`baish.net` landing page.

**Found and removed: a dead "Save" button on Week.** `WeekHeader.tsx`
had a `btn-primary` "Save" button, top-right, with no `onClick` at all —
confirmed via `git log --follow` that it's had no handler since the
very first commit (`07de92e`, the original scaffold), predating every
other part of this app. Since the whole app autosaves on every change
(the nav's "saved Xs ago" tag is the only save-state indicator anywhere)
and there's no concept of unsaved state for this button to meaningfully
gate, it was simply removed — along with the now-empty wrapper div that
existed only to hold it. Confirmed desktop Week looks byte-for-byte the
same minus the button (the header's other two tags just reflow to fill
the space `margin-left: auto` used to reserve).

**Week's grid cells are unreadable on a phone — fixed.** A clock named
"Daytime Mix" truncated to "Da…" in a ~45px-wide cell; indistinguishable
from any other clock starting "Da…". Considered and rejected making the
whole 7-day grid horizontally scrollable (the same pattern Summary's
table already uses) — planning a week by swiping a dense grid sideways
felt like a worse interaction than what shipped instead:
- `WeekScreen.tsx` now checks `useIsNarrow(720)` (same hook/breakpoint
  `ListScreen.tsx`/`BacktimerScreen.tsx` already use) and, only below
  that width, stops rendering the in-cell name `<span>` and its padding
  — a filled cell becomes a plain colour block, same visual language the
  empty/inactive states already use (dashed border / hatch), rather than
  cramming illegible text into it. Desktop is completely unaffected —
  verified by renaming a clock to "Daytime Mix" and confirming the
  in-cell text still renders in full at 1200px.
- The status line above the grid (`hoverLabel`, previously driven only
  by `onMouseEnter` — mouse-only, no equivalent on a touchscreen) now
  falls back to the single selected cell when nothing's being hovered:
  `activeKey = hover ?? (selKeys.length === 1 ? selKeys[0] : null)`.
  Tapping a cell already calls `pickKeys` via the existing
  `onMouseDown` handler (touch reliably triggers this), so this one
  change makes tapping any cell on a phone show its full day/hour/clock
  name at the top of the screen — the same information the in-cell text
  used to carry, just relocated somewhere there's room to show it in
  full. The full-name colour legend below the grid was already there
  and needed no change; between the two, there's no longer any clock
  identifiable only by a truncated 2-character fragment.
- Verified with Playwright: renamed the seed clock to "Daytime Mix",
  assigned it to a cell at 390px, confirmed zero `<span>` elements exist
  inside that cell (plain colour block) and zero horizontal overflow;
  tapped the cell and confirmed the status line read
  "Mon 06:00 · Daytime Mix" in full; re-ran the same scenario at 1200px
  and confirmed the in-cell text is back, reading "Daytime Mix"
  unabridged, with no Save button and no other visual change.

**Summary's hidden columns on a phone now have a hint.** The table was
already properly horizontally scrollable (`overflow: auto`,
`scrollWidth` 691 vs. `clientWidth` 355 at 390px — confirmed by
scrolling it programmatically and screenshotting Days/Last changed
rendering correctly once scrolled to), but nothing told anyone that.
`SummaryScreen.tsx` now shows a small `data-noprint="1"` line — "Swipe
the table sideways to see Days and Last changed →" — directly above the
table, only when `useIsNarrow(720)` is true; nothing changes at desktop
widths. Verified the hint renders exactly once at 390px and exactly
zero times at 1200px.

## Clockmaker's "(Under development)" dropped from the landing page; Backtimer footer now points to it (2026-10-04)

Two small follow-ups once John was happy with Clockmaker's state.

- `landing.html`: the Clockmaker card's title was `Clockmaker (Under
  development)` (added 2026-10-01, then quickly reverted from a bold-
  italic treatment back to plain text the same day — see that entry
  above). Now just `Clockmaker`, since it's no longer accurate — John's
  letting people use it. `card-body` copy ("Build broadcast radio
  clocks, ready to print for any hour.") was already fine and untouched.
- `BacktimerScreen.tsx`'s standalone footer gained one sentence, placed
  exactly where asked — after "...you can clear it at any time." and
  before "Contact: backtimer@baish.net.": "A companion set of tools to
  build and visualise clock hours is available at
  https://clockmaker.baish.net." The URL is a real link (`target=
  "_blank" rel="noopener noreferrer"`, same accent-colour/underline
  treatment as the "clear it" link right before it in the same sentence,
  and the same treatment `GuideScreen.tsx` already uses for its own
  backtimer.baish.net link). Still wrapped in the existing
  `isBacktimerHost()` check, so — like the rest of this footer — it only
  ever appears on the standalone `backtimer.baish.net` domain, never
  inside Clockmaker's own Backtimer tab.

Verified with Playwright: landing page's Clockmaker card reads exactly
"Clockmaker" with no trace of "Under development" anywhere on the page;
standalone Backtimer's footer contains the new sentence with a working,
correctly-attributed link to clockmaker.baish.net, sitting between the
existing "clear it at any time" and "Contact:" text exactly as asked;
confirmed Clockmaker's own Backtimer tab still shows none of this
footer at all, matching its existing standalone-only scope.

## A third favicon for baish.net: a lowercase "b" (2026-10-04)

John asked for a favicon for the baish.net landing page specifically —
it had been using the shared Clockmaker one (`/favicon.svg`) by default
since that file existed, per the 2026-10-03 favicon entry above, but
baish.net isn't Clockmaker, so a dedicated mark made more sense once
asked for. He wanted a lowercase "b" that matched the other two in
colour and style, not a third clock glyph (baish.net is John's own
landing hub, not a clock tool — a letter mark fits what it actually is
better than another clock face would).

**`public/favicon-baish.svg`** (new file) — hand-drawn vector, same
reasoning as the other two favicons for why it's hand-drawn rather than
relying on an actual font: a standalone favicon SVG can't reliably load
an external webfont at the tiny sizes it needs to render crisply at, so
the letterform is built from the same primitives the clock glyphs use
(a `<line>` and `<circle>`), not text. Construction: the disc and ring
are byte-identical to `favicon.svg`'s (`#f5ead8` cream fill, `#c67139`
terracotta stroke, same `r="21"` circle) — picked over mirroring
Backtimer's solid-terracotta-disc treatment instead, since baish.net's
own card styling already leans on the cream/terracotta-ring look. The
"b" itself: a vertical ink (`#201e1d`) stroke for the ascender/stem
(`stroke-width="4.5"`, `stroke-linecap="round"` — the exact same weight
and cap style as both clock glyphs' hour/minute hands) from y=9 to y=36,
plus a terracotta circle (same `4.5` stroke-width, unfilled) for the
bowl, centred so its left edge overlaps the stem and its bottom sits on
the same baseline the stem's foot does. The ink-stem/terracotta-bowl
split mirrors how both clock glyphs always split their two strokes
between the same two colours (just inverted which part gets which
colour between Clockmaker and Backtimer) — this is the three icons'
shared "style," not just their shared palette.

- `landing.html`'s `<link rel="icon">` now points at
  `/favicon-baish.svg` instead of the shared `/favicon.svg`.
  `index.html` (Clockmaker) and `backtimer.html` are untouched — each
  keeps its own existing icon exactly as before.

Before touching any real file, rendered the new glyph at 128/32/16px
next to both existing favicons, and in simulated light- and dark-theme
browser tab strips — the same verification method used for the original
two — and sent that comparison for approval. John confirmed before
anything was wired in. Verified after wiring: fetched each of the three
HTML entries' actual `<link rel="icon">` target at runtime and confirmed
`index.html` still serves `/favicon.svg`, `backtimer.html` still serves
`/favicon-backtimer.svg`, and `landing.html` now serves
`/favicon-baish.svg` (200, `image/svg+xml`) — no cross-contamination
between the three.

## Clockmaker's link-preview tagline rewritten; "out time" hyphenated throughout (2026-10-04)

Two unrelated wording changes John asked for together.

**Tagline: "Build broadcast radio clocks, ready to print for any hour."
→ "Display a broadcast hour in a circular layout."** Changed everywhere
it appeared:
- `index.html`'s `meta[name=description]`, `og:description`, and
  `twitter:description` (three tags, one string).
- `landing.html`'s Clockmaker card's `card-body` paragraph.
- `public/og-clockmaker.png` — the tagline is baked into this image as
  rendered text, not read from any meta tag (flagged the same way back
  in the 2026-09-29 "clocks not clockwheels" entry, and true again
  here). No generator script survived from whenever that image was
  first made, so it was rebuilt from scratch: a standalone HTML page
  (not part of the app) laying out a hand-drawn CSS clock face (tick
  marks, an ink hour hand, a terracotta minute hand, in the same
  "10:10" position the favicons use) next to "Clockmaker" and the new
  tagline, in the app's own palette and self-hosted Caprasimo font
  (loaded straight from `node_modules/@fontsource/caprasimo` by file
  path, so this doesn't depend on network access either), screenshotted
  with Playwright at the same 1200×630 the original used. A close visual
  match to the original composition, not a pixel-identical clone of it
  — the point was a faithful same-family replacement carrying the new
  words, not forensic reproduction of a lost original.

**"out time" → "out-time", every user-facing occurrence, five places:**
`landing.html`'s Backtimer card description, `backtimer.html`'s three
meta-description tags (one string, same "why the image needed
regenerating too" logic doesn't apply here — these are read from the
tag directly, not baked into an image), and inside the app itself —
`BacktimerScreen.tsx`'s "Out-time" field label, its Clear confirm
dialog ("reset the out-time back to 60:00?"), both empty-state messages
(desktop table and mobile cards — "check and change your out-time
above…"), and `GuideScreen.tsx`'s Backtimer section ("Set the
out-time, then add items…"). Left alone, deliberately: every "out time"
inside source comments and identifiers (`outTime`, `setBacktimerOutTime`,
`normalizeOutTime`, `parseOutTime`, JSDoc prose in `data/backtimer.ts`
and `lib/time.ts`) — none of that is ever shown to anyone, same
STORAGE_KEY-style reasoning this file has used for every prior
display-text-only rename.

Verified with Playwright: `index.html`'s three description tags and
`landing.html`'s Clockmaker card both read the exact new tagline, with
no trace of the old one anywhere; `og-clockmaker.png` loads (200,
`image/png`) from the built output; all five "out-time" sites read
correctly (the Backtimer field label checked case-insensitively, since
its CSS uppercases it to "OUT-TIME" — the source text is "Out-time"),
and a body-text regex for a lingering unhyphenated " out time" comes up
empty on `landing.html`, `?host=backtimer`'s Backtimer screen, and the
Guide screen.

## Library gets its own local-storage-warning footer (2026-10-05)

John wanted a warning at the bottom of Library that data is only saved
in the local browser, in the same visual style as standalone Backtimer's
footer, with wording based on Guide's Library section but much shorter.
Drafted two options, John picked a cross between them.

`LibraryScreen.tsx` gained a footer `<div>` below the clock-card grid
(or the empty-state message, when there are no clocks), styled
identically to `BacktimerScreen.tsx`'s standalone footer — same
`marginTop: 64`/divider/centered/muted/`data-noprint="1"` treatment,
just not host-gated, since Library has no standalone-vs-embedded split
the way Backtimer does. Text: "Your clocks are saved automatically, but
only in this browser, on this device. Use Export to back up your work
or move it to another browser." Unlike Guide's fuller Library paragraph,
this intentionally drops the Import-replaces-not-merges detail — that's
instructional depth that belongs in Guide, not a short footer warning.

Verified with Playwright against a built `vite preview`: footer text
renders exactly once on Library at both 1200px and 390px (hamburger menu
opened first to reach the Library link at narrow width), zero horizontal
overflow at 390px, and the footer stays in the DOM (just CSS-hidden,
same `data-noprint` mechanism as everywhere else) under
`emulateMedia({ media: 'print' })`.

## Privacy wording: scoped to "your content," Clockmaker's Guide now
## mentions anonymous visit analytics (2026-10-06)

John is about to turn on Vercel Web Analytics (page-view/visit
telemetry — no cookies, no persistent visitor id, but it does send
basic visit data like URL/referrer/rough location/device type to
Vercel on every page load). Before doing that, he wanted the app's
existing "nothing is sent anywhere" / "your data is not collected"
style claims checked against whether they'd still be true once
Analytics is live, and adjusted if not.

Worked through this by scope, not by wholesale rewrite: a claim scoped
to "the data/clocks you enter/build" stays true regardless of Web
Analytics, since Analytics has no access to the app's state — it only
ever sees page-level visit metadata, never anything typed into a
clock or Backtimer. A claim scoped to "your data" broadly (no
qualifier) is the one that actually breaks, since a reader would
reasonably take "your data" to include the fact of their visit too.

- **`BacktimerScreen.tsx`'s standalone footer**: "Nothing you type here
  is sent anywhere; your data is only saved in your own browser and
  you can clear it at any time." → "The data you enter here is not
  collected; it's only saved in your own browser and you can clear it
  at any time." Already scoped correctly ("the data you enter here"),
  so no analytics-related change needed beyond the wording John asked
  for — confirmed true either way.
- **`GuideScreen.tsx`'s Library section**: "...there's no account and
  nothing is sent anywhere." → "...there are no individual user
  accounts, and your clock info is not sent anywhere." Also already
  scoped to "your clock info" specifically, so this one's fine
  unchanged by the Analytics question too.
- **`GuideScreen.tsx`'s "About Clockmaker" section — the one that
  actually needed rescoping**: originally "Nothing you type here is
  sent anywhere, because your data is only saved in your browser." The
  broad "your data is only saved in your browser" framing would have
  been misleading once Analytics is live. Rewritten, and — John's own
  call, not assumed — given an explicit added sentence disclosing the
  analytics rather than just avoiding contradicting it: "Clockmaker is
  a free-to-use personal project by John Baish. The clocks you build
  here are not collected; they're only saved in your browser. We
  collect anonymous visit statistics (no cookies, no personal data) to
  see how the site is used. Contact: clockmaker@baish.net."

**Worth knowing: this ships the analytics-disclosure sentence ahead of
Analytics actually being turned on.** "We collect anonymous visit
statistics..." is not true yet as of this commit — it becomes true the
moment John enables Vercel Web Analytics for the project, which is a
dashboard action outside this repo, not something this session can do.
Flagged to him directly so the gap is deliberate, not an oversight.

Verified with Playwright against a built `vite preview`: Guide's
Library section reads the new wording with the old "no account"
phrasing gone; Guide's About section reads the new three-sentence
paragraph with the analytics-disclosure sentence present and the old
wording gone; standalone Backtimer (`?host=backtimer`) reads the new
footer sentence with the old wording gone, and the "clear it" link and
the clockmaker.baish.net companion-tools sentence right after it are
both still intact and unaffected.

## Vercel Web Analytics wired in (2026-10-06)

Follow-up to the privacy-wording entry above: John is turning on Vercel
Web Analytics for real now. Walked through Vercel's own "Get Started"
screens with him first (he was looking at the Next.js-flavoured
instructions by default) — two things don't map onto this project
as-is: (1) this is a plain Vite + React app, not Next.js, so the
React-specific integration applies, not the Next one; (2) more
importantly, this project has **three** HTML entry points
(`index.html`/`backtimer.html` both load `src/main.tsx`'s real React
app; `landing.html` deliberately does not — see the 2026-09-30 "baish.net
root domain" entry for why, it's a ~0.7kB CSS-only shim specifically to
avoid pulling in the ~260kB React bundle for a 3-link static page).
Vercel's docs only show you the React-component path, which would have
silently missed `landing.html`. Declined Vercel's "Implement with
Vercel Agent" auto-PR option for the same reason — an automated agent
with no knowledge of this project's non-standard 3-entry build would be
more likely to get that split wrong than to get it right.

- `npm i @vercel/analytics` (`^2.0.1`), one new runtime dependency.
- `src/main.tsx`: added `<Analytics />` (from `@vercel/analytics/react`)
  as a sibling of `<App />` inside the existing `<StrictMode>` root.
  Since both `index.html` and `backtimer.html` load this exact same
  file, this one addition covers both domains — no host-conditional
  logic needed, same as everything else that lives in the shared
  `main.tsx`/`App` tree.
- `src/landing.ts`: added `inject()` from the non-React `@vercel/analytics`
  entry point instead — the React component needs React mounted, which
  this file specifically avoids. Same underlying tracking mechanism
  either way, just the import that doesn't require React.
- Noted, not fixed: `npm install` surfaced one pre-existing high-severity
  advisory (`source-map-js`, via `vite → postcss`) — unrelated to this
  change (confirmed via `npm ls source-map-js`, it was already in the
  tree before `@vercel/analytics` was added), and it's a build-time-only
  tool, not something that ships to a visitor's browser. Left alone,
  flagged to John for awareness rather than silently fixed or silently
  ignored.

**What this does and doesn't track**: none of Clockmaker's screens
(Library/Clock/List/Week/etc.) are separate URLs — they're all one page
with internal React state, no real navigation — so Analytics registers
one page-view per actual page load (i.e. per visit to the domain), not
one per screen someone clicks into. Expected behaviour for a
single-page app, not a bug or a gap in the integration.

Verified with Playwright against a built `vite preview`: all three
pages (`index.html`, `?host=backtimer`, `landing.html`) load with zero
uncaught page errors; confirmed the browser actually attempts a request
to `/_vercel/insights/script.js` on page load (the one Vercel-specific
network call this integration adds) — it 404s in local preview, as
expected, since that endpoint only exists on real Vercel infrastructure,
not `vite preview`'s plain static server. Not verified: real data
appearing in Vercel's dashboard, which needs an actual production
deploy and a real visit — that's John's next step once this ships.

**Sequencing note, tying back to the privacy-wording entry above**: the
Guide screen's "We collect anonymous visit statistics..." sentence was
shipped slightly ahead of this. As of this commit, both are true
together — the code that actually sends the anonymous visit data now
exists, so once this deploys and John confirms data is flowing in
Vercel's dashboard, the Guide text and the real behaviour are in sync.

## `og-backtimer.png` rebuilt — was silently missing its brand font (2026-10-06)

John spotted it himself, from real WhatsApp link-preview screenshots:
Clockmaker's shared-link card showed "Clockmaker" in the bold Caprasimo
display font, but Backtimer's card showed "Backtimer" in a plain
generic serif — visibly inconsistent between the two apps' previews.

Root cause, found by reading the actual two PNGs pixel-for-pixel rather
than guessing from the file list: `og-clockmaker.png` was rebuilt on
2026-10-04 (see that entry above) using a template that loads Caprasimo
from a **local, self-hosted file** (`node_modules/@fontsource/
caprasimo/.../*.woff2` via a `file://` URL) — specifically so it
doesn't depend on network access. `og-backtimer.png` was never
rebuilt at that time and still came from the *original* template
(`og_template.html`, from the very first per-domain-OG-image work,
2026-09-29), which loaded Caprasimo with a live `@import
url('https://fonts.googleapis.com/...')`. This sandbox has no general
outbound network access (confirmed repeatedly elsewhere in this
project) — so that `@import` has always silently failed here, and the
browser fell back to a plain generic `serif` for the title, which is
exactly what shipped. Nobody caught it at the time because the
original build never had anything to visually compare it against.

**Also found and fixed while rebuilding it**: the image's tagline text
still read "...to hit your out time." (unhyphenated) — missed during
the 2026-10-04 "out-time" hyphenation pass, since that work correctly
caught the matching text in `backtimer.html`'s `<meta>` tag but didn't
think to check this image, where the same words are separately baked
in as rendered pixels, not read from the tag at all.

Fix: new template (not reusing `og-clockmaker-template.html` directly,
since Backtimer's clock illustration is its own fine-ticked SVG design
from the original `og_template.html`, deliberately not touched/
redesigned here — only the font-loading mechanism and the text were
wrong) — same `@font-face { src: url('file://...') }` self-hosted
Caprasimo approach as `og-clockmaker.png`, same clock SVG/hand angles
Backtimer's image always had, title text unchanged ("Backtimer"),
tagline corrected to "...to hit your out-time." Rendered with
Playwright at the same 1200×630, same as every other OG image in this
project.

Built and screenshotted for approval before touching the real file —
same pattern as every other image asset in this project (favicons, the
Clockmaker OG rebuild). John confirmed before it was wired in.

Verified after wiring: fetched `/og-backtimer.png` from a built `vite
preview` (200, `image/png`) and confirmed `backtimer.html`'s `og:image`
tag still correctly points at it (unchanged path, only the file's
contents changed) — same filename, so no HTML/meta changes were needed
anywhere, just the asset itself.

**Follow-up, same day — layout matched to Clockmaker's.** John's next
WhatsApp check showed Backtimer's card still looked bigger. Cause: the
two images still used different layouts — the 2026-10-04 Clockmaker
rebuild used a 72px title / 27px tagline / 440px clock, while Backtimer
kept the original template's 96px / 30px / 380px. Rebuilt Backtimer on
Clockmaker's exact absolute positions and sizes (clock at 96,95 at
440px; text block at 592,225; 72px title; 27px tagline), keeping
Backtimer's own clock illustration, just scaled to fill the same
440px dial. Pixel-checked afterwards: both titles' ink spans rows
233–286 (54px tall) in their images — same font, same size, same
baseline; only the width differs, because the words differ. John
noticed the cards still *feel* slightly different; that comes from
Backtimer's bolder clock (black ticks/hands vs. Clockmaker's pale dial)
and the taglines wrapping differently, not the type. He chose to
keep Backtimer's bolder clock as-is.

## Backtimer getting-started walkthrough + phone data entry — LIVE (built 2026-10-13 on branch `backtimer-walkthrough`, merged to `main` 2026-10-13)

John reshaped the 2026-10-12 idea: not a guide to how Backtimer works,
but a quick, **interactive** start — the cards collect the out-time and
the first item, so people finish with a real working row. Built on a
separate branch for him to try on its Vercel preview URL before
anything reaches `main`/the live domains.

**Agreed behaviour:**
- Shows whenever Backtimer opens with an **empty list** and the "Don't
  show this again" box hasn't been ticked — covers a first visit, every
  Clear, and existing Clockmaker users who've never used the tab.
- In **both** places: standalone `backtimer.baish.net` and Clockmaker's
  Backtimer tab (`BacktimerScreen` is shared, so no host check needed).
- **Skip** (top right) and **Don't show this again** on every card.
  Whatever's been typed on the current card is kept on Skip.
- A panel fixed near the bottom of the screen (not a blocking modal), so
  the real list stays visible and card 4 can point at the new row. A
  300px spacer is added below the page while it's open so nothing is
  stuck behind it.

**Wording (John's, lightly edited and agreed 2026-10-13).** Computer
wording uses the column names; phone wording (`useIsNarrow(720)`, where
the list is cards with no column headings) swaps them out:
1. **Set your out-time** — "When do you want your sequence to finish,
   in minutes and seconds? (Top of hour displays as 60:00.)" (bracketed
   sentence added at John's request after go-live, 2026-10-13) [field, pre-filled, hint e.g. 29:30] "You
   can change this later in the OUT-TIME box at the top left."
2. **Name your last item** — "What shall we call the last item before
   your out-time?" [e.g. Travel] Computer: "…in the ITEM column." Phone:
   "…by tapping its name."
3. **How long is it?** — "How long is **{name}**, in minutes and
   seconds?" [e.g. 2:30] Computer: "…in the DUR column." Phone: "…by
   tapping its duration."
4. **There's your first start time** — Computer: "…now shows in the
   STARTS column." Phone: "…now shows under its name." Then: Add more
   items with "+ Add item", or by pressing Tab in the last duration box.
   Each new item runs before the one above it. Drag the ⋮⋮ handle…,
   and press "Reverse" to see your items in running order instead of
   backwards. [Done]

**Code:**
- `src/components/BacktimerWalkthrough.tsx` (new) — the panel. Commits
  each card on Next (and on Skip, silently ignoring invalid input):
  out-time via `parseOutTime`+`normalizeOutTime`; name creates the item
  via the new `insertBacktimerItem(name)` (or renames it if the person
  went Back); duration via `parseDur`. Enter = Next, Escape = Skip.
- `state/store.tsx`: `backtimerWalkthroughOff?: boolean` at the **top
  level** of `PersistedState`, deliberately *not* inside `backtimer`, so
  Clear (`resetBacktimer` → `seedBacktimer()`) can't wipe it. New
  actions `setBacktimerWalkthroughOff` and `insertBacktimerItem(name)`
  (returns the new id — plain `addBacktimerItem` returns nothing).
- `screens/BacktimerScreen.tsx`: `showWalk` state, initialised from
  "list empty && not ticked off"; `handleClear` reopens it after a
  confirmed Clear. The existing "focus the newest row's name field"
  effect is suppressed while the walkthrough is open, otherwise the item
  the walkthrough creates would yank focus out of the panel.

**Verified with Playwright (21 checks, all passing)** on a built `vite
preview`: shows on first visit (standalone and Clockmaker tab, not on
Guide); empty-name error; focus stays in the panel after the item is
created; card 3 uses the typed name; Back-then-rename edits the same
item (still one item); out-time 29:30 + 2:30 → table shows 27:00; Done
closes; reload with items → not shown; Clear → shown; tick + Skip →
closed, and not shown after another Clear or a reload; phone wording on
cards 2 and 4 at 390px, no sideways overflow; Skip on card 1 keeps a
typed out-time. Screenshots checked at 1200px and 390px.

**Round 2 (2026-10-13), from John's first look at the desktop preview:**
- On the desktop table, the card is no longer fixed to the bottom of the
  window. It sits in the page directly under Reverse, the same gap below
  Reverse (17.6px, `--space-4`) as Reverse is below the table's bottom
  line. Before the first item exists, Reverse isn't shown, so the card
  sits that same gap below the table.
- Reverse and the card are both centred on the middle of the **Item**
  column, not the page. `BacktimerScreen` measures the Item `<th>`'s
  centre relative to the table (`itemCentre`, re-measured on resize) and
  `centreOnItem()` places a zero-width flex box there, so the child
  overhangs equally on both sides. Phones keep the floating bottom panel
  (`floating` prop) and normally centred Reverse — no Item column there.
- Card 4: the ⇅ icon now sits before "Reverse" (inside the quotes, like
  "+ Add item"), and "in running order" → "with the earliest first".
- Measured with Playwright at 1280px: Item column, Reverse and card
  centres all 450.4px; line→Reverse and Reverse→card gaps both 17.6px.
  All 21 earlier checks still pass.

**Round 3 (2026-10-13), from John's first look on his phone:**
- **Card position on phones:** right at the top, between the toolbar
  (Print / Add item / Clear) and the list, not under Reverse as on
  desktop. iPhone's number keypad has no Return key and covers roughly
  the bottom 40% of the screen, so a card lower down would hide its own
  Next button. At 390×844 the Next button's bottom edge sits at 437px on
  card 1 and 397px on card 3 — both clear of the keypad. Desktop
  placement is unchanged. The fixed bottom panel and its spacer are gone.
- **Keyboard opening:** a phone only opens its keyboard when focus
  happens during a tap. So on touch screens (`(pointer: coarse)`)
  nothing is focused when the card first appears (no more "60:00
  highlighted but no keypad"). Tapping the box focuses it and selects its
  contents (deferred `setSelectionRange`, since the tap otherwise moves
  the cursor). Next/Back render the new card with `flushSync` and focus
  its box inside the same tap handler, so the keyboard opens straight
  away. Desktop still auto-focuses card 1.
- **The ":" problem:** the number keypad (`inputMode="numeric"`) has no
  ":". The two time boxes now use `inputMode="decimal"` (digits plus a
  "." key) and turn "." or "," into ":" as it's typed (`toColon`). On
  touch screens the hint reads "e.g. 29:30 · tap . for :" (card 1) and
  "tap . for :" (card 3). The main Backtimer boxes were never affected:
  they have no `inputMode`, so phones show the full keyboard, where ":"
  is on the numbers page.
- **Card buttons on phones:** Back and Next/Done sit together on the
  right, with "Don't show this again" on its own line beneath (on card 4
  "Done" used to wrap onto its own line).
- Verified with Playwright in a touch-emulated 390×844 phone (18 checks:
  no pre-focus, tap selects, "."/"," → ":", Next/Back focus the next box
  within the tap, positions above, saved values) plus the earlier 21
  checks and the desktop centring/gap measurements, all passing. Not
  verifiable here: a real iPhone's keyboard actually appearing. That
  needs John's phone.

**Round 4 (2026-10-13): phone data entry in the main lists — Backtimer
AND the clock List screen** (John asked to look at duration entry on a
phone after the walkthrough; he approved all six suggestions, "do it
all", applied to both screens):
1. **Digits keypad** — every minutes:seconds box (Backtimer's Dur and
   Out-time, List's Dur) has `inputMode="decimal"` and turns "." or ","
   into ":" as typed. Shared helpers now live in `src/lib/timeInput.ts`
   (`toColon`, `selectAllSoon`, `isTouch`); the walkthrough uses them too.
2. **No iPhone zoom** — iPhone zooms the page when a box with text under
   16px is tapped. In the ≤720px media query, `.plain-input` is 16px; List's
   category `<select>` gets `fontSize: 16` inline on narrow screens (its
   inline `font: inherit` would beat a stylesheet rule). Visible side
   effect: category pills and name text are a little bigger on phones.
3. **Bigger tap targets** — `.list-cards .plain-input` min-height 44px;
   phone Dur box 56→76px wide.
4. **Phones have no Tab key** — a full-width "+ Add item" / "+ Add segment"
   button under the last card on narrow screens (`btn-secondary`).
5. **Add opens the keyboard** — both Add buttons (toolbar and bottom) use
   `addItemAndFocus` / `addSegmentAndFocus`: `flushSync` the add, then
   focus the new name box inside the same tap. `addBacktimerItem` and
   `addSegment` now return the new id for this.
6. **Selection + "3:"** — tapping a time box selects its value; on touch
   screens this is deferred one tick (a tap otherwise moves the cursor);
   on computers it's immediate `select()` as before. Deferring it on
   computers too caused a real race in testing: keystrokes typed before
   the deferred select-all got overwritten. `parseMmSs` now accepts "3:"
   as 3:00 (used by both durations and out-times).
Desktop is unchanged apart from "."→":" and "3:" being accepted: no
second Add button, table text still 14px, Tab from the last Dur still
adds a row. Verified with Playwright (22 checks across Backtimer phone,
List phone and desktop List, three clean runs), plus the earlier
walkthrough suites (21 + 18) and desktop centring measurements.
Not verifiable here: real-iPhone keyboard and zoom behaviour.

**Merged to `main` (2026-10-13)** after John tried every round on the
branch's Vercel preview and approved it all. The branch was left in
place on GitHub; it's fully merged, so it can be deleted any time.

## House style guide for new tools (2026-10-15)

John is starting a new project, **Flowcharter**, in a new chat, and wants
it to match Clockmaker/Backtimer. Rather than point a new session at this
long, Clockmaker-specific history file, wrote **`HOUSE-STYLE.md`** (repo
root): which files to copy (`organic.css`, parts of `global.css`, icons,
`useIsNarrow`, `timeInput`), the palette/type/spacing tokens, component
conventions (action row, buttons, cards, footer notice, step-through
cards), phone rules, favicon and link-preview recipes, data/privacy
(approved wording, analytics), hosting, and how John likes to work. Every
value was checked against the code, not written from memory.

Also added **`design/og-image-template.html`** (since renamed
`design/og-clockmaker.html`, alongside `og-backtimer.html` and
`og-baish.html`), the link-preview image
template (the earlier ones only ever lived in temporary scratch folders
and were lost). Fonts load from `node_modules` by relative path. Its
tagline uses Figtree 600 rather than "any sans-serif": rendering the
original template on a different machine showed the generic sans-serif
differs from machine to machine, so the existing two images' taglines
(rendered in whatever sans the first machine had, Arial-like) can't be
reproduced exactly. The title and layout reproduce pixel-for-pixel.

## All three link-preview images rebuilt from `design/`; baish.net gets one (2026-10-15)

John asked for this so the Flowcharter project wouldn't inherit any
loose ends. `design/` now holds the source for each image —
`og-clockmaker.html` (also the template for new tools), `og-backtimer.html`,
`og-baish.html` — each loading Caprasimo 400 and Figtree 600 from
`node_modules` by relative path.
- **Clockmaker and Backtimer** re-rendered from those sources. Only the
  tagline changed (now Figtree 600 instead of the old machine-dependent
  generic sans). Pixel-checked against the previous images: drawings
  identical; titles on the same rows with only anti-aliasing differences
  (under 0.4% of title pixels differ noticeably).
- **baish.net** had no preview image (text-only card, `twitter:card`
  "summary"). New `public/og-baish.png`: the favicon's lowercase "b"
  redrawn at 440px on a plain `#ebddc5` dial (a version with a terracotta
  ring was tried and dropped: it read as busier than the Clockmaker image
  and clipped at the edge), title "baish.net", tagline "John Baish’s
  websites" (John's wording). `landing.html`: `og:title`/`twitter:title`
  → "baish.net" (matches the image heading, as Clockmaker/Backtimer do; the
  browser tab `<title>` stays "John Baish"), all three descriptions →
  "John Baish’s websites", added `og:image`/`twitter:image`, `twitter:card`
  → `summary_large_image`. Served as a plain static file on baish.net
  (`middleware.ts` only intercepts `/`).
- Verified: all three PNGs 1200×630, both fonts confirmed loaded at
  render time, all three served 200 `image/png` from a built `vite
  preview`, `landing.html`'s tags correct in the built output.
- `HOUSE-STYLE.md` §7 now says previews are done for every existing site;
  a new tool only needs its own.

## Copy image (Clock screen) now uses the brand fonts — LIVE (built 2026-10-15 on branch `copy-image-fonts`, merged to `main` 2026-10-15)

Found while planning Flowcharter: the PNG from **Copy image** on the Clock
screen showed the Caprasimo text (`:00/:15/:30/:45`, the hour in the hub)
in a plain serif, and the Figtree labels in the device's generic sans.
Cause: `copyClockImage` serialises the SVG and loads it as a standalone
image, which can't see the page's web fonts — the same reason it already
inlines two colour variables.
- **Fix** (`src/lib/exportImage.ts`): the `<style>` block inserted into the
  SVG now starts with `@font-face` rules for the faces the clock face uses —
  Caprasimo 400, Figtree 600 and 700 — each in @fontsource's latin and
  latin-ext subsets, with the same `unicode-range`s as the page's CSS. The
  files are imported with Vite's `?url` (same hashed files the page already
  loads, so no extra download in practice), fetched, and turned into data
  URLs. This happens on the first copy only; the result is cached. If the
  fetch fails, the image is still copied with fallback fonts, as before,
  and the next copy tries again. ClockFace sets `fontFamily` as literal
  names (`Figtree,sans-serif`, `Caprasimo,serif`), not CSS variables, so
  nothing else needed resolving. Figtree 400 isn't used in the face, so it
  isn't embedded.
- **List image left alone, confirmed:** `copyListImage` draws text directly
  on a canvas, which uses the page's loaded fonts. Checked in Chromium: the
  copied list image shows Caprasimo for the title and Figtree for the rows,
  and all four faces it asks for (Caprasimo 400, Figtree 400/600/700) are
  already loaded by the time the button can be pressed.
- **Verified** in Chromium (Playwright, 1200px, 2× pixel ratio, real
  clipboard read-back) against the built app: before the fix, the copied
  clock had the serif/generic-sans fallbacks; after, it matches the
  on-screen clock's fonts. Same result on the very first copy in a fresh
  page, and pixel-identical across four fresh runs. A clock named
  "Łódź Ść" also comes out in Figtree (latin-ext subset).
- **Not checked:** Safari and Firefox (only Chromium is available here),
  and real phones. Safari has historically been less reliable with fonts
  inside SVG images (unconfirmed for current versions), and is strict
  about clipboard writes that happen after a delay; if a copy there
  fails, the existing fallback downloads the file instead. The
  copied image's background is still the cream `--color-bg`, not the
  darker card colour behind the clock on screen — that was already the
  case and was left alone.

## Import asks before replacing everything — LIVE (built 2026-10-15 on branch `import-confirm`, merged to `main` 2026-10-15)

John asked whether Import warned that it would wipe what's already
there. It didn't: picking a valid file replaced everything at once (all
clocks, the Week, categories and Clockmaker's own Backtimer list; the
export holds the whole saved state), with no undo. Only the Guide's
Library paragraph mentioned it.
- `importState(json, confirm?)` in `src/state/store.tsx`: the optional
  `confirm` callback runs only **after** the file has passed every
  validation check, so a bad file still just shows its error banner and
  nobody is asked to approve a file that would be rejected anyway.
  Returning false cancels with nothing changed and no message.
- `LibraryScreen` passes a plain `window.confirm()` (the house-style
  pattern for destructive actions, like Clear and Delete). Wording is
  John's, verbatim, with the real file name in the quotes: "Replace
  everything in Clockmaker (clocks, categories and weekly allocation) with
  the contents of “<file name>”? This can’t be undone. Press Cancel and
  then use Export first if you want to save your current work."
- Left alone: the Library footer (deliberately short) and the Guide text
  (already says Import replaces rather than merges).
- Verified with Playwright against a built `vite preview`, at 1200px and
  at 390px with touch emulation: a non-Clockmaker file → no dialog, error
  banner, nothing changed; a real export + Cancel → one dialog with the
  exact text and file name, nothing changed; + OK → clocks replaced. The
  dialog itself is drawn by the browser, so its look varies by browser
  and phone and couldn't be screenshotted here.

## Standalone Backtimer gets its own Export and Import — LIVE (built 2026-10-15 on branch `backtimer-export`, merged to `main` 2026-10-15)

John saw a user this morning who needed it: backtimer.baish.net is its own
origin with its own storage, and had no way to back up a list or move it
to another browser. Clockmaker's Library Export already includes
Clockmaker's own Backtimer tab, so this is **standalone only** (gated on
`isBacktimerHost()`); Clockmaker's Backtimer tab is unchanged.
- **File:** `backtimer-YYYY-MM-DD-HHMM.json`, holding only the Backtimer
  (`{ app: 'backtimer', version: 1, exportedAt, backtimer }`: out-time,
  items, Reverse). The download code moved out of `LibraryScreen` into
  `src/lib/download.ts` (`downloadJson(text, prefix)`), shared by both
  Exports so the names match; Clockmaker's filename is unchanged.
- **Store:** `exportBacktimer()` and `importBacktimer(json, confirm?)`,
  same contract as `importState`. It validates (out-time a number 0–3600,
  items an array of `{ n: string, d: number ≥ 0 }`), gives imported items
  fresh ids, caps names at 50 like the name box, and replaces only
  `backtimer`. A Clockmaker export picked by mistake gets its own message
  ("That's a Clockmaker export file. Import it in Clockmaker instead.").
  Clockmaker's Import already rejects a Backtimer file as "doesn't look
  like a Clockmaker export file".
- **Screen:** Import and Export as ghost buttons in the toolbar, between
  Add item and Clear; a dismissable error banner like Library's. The
  confirmation (draft wording, mirroring Clockmaker's) is asked only after
  the file passes validation; accepting it closes the walkthrough if it's
  open (a fresh browser importing a backup) and stops the screen jumping
  into the last item's name box, which it otherwise does when the item
  count grows.
- **Verified** with Playwright against a built `vite preview`, at 1200px
  and at 390px with touch emulation (12 checks each, plus one on
  Clockmaker's tab): filename and file contents; three kinds of bad file
  → message, no dialog, nothing changed; Cancel → nothing changed; OK →
  out-time, items and Reverse arrive, walkthrough closes, nothing
  focused, start times correct; no sideways overflow. On a phone the
  toolbar wraps to three lines, with Import/Export/Clear on the last.
- **Round 2 (same day), from John's look at the preview:**
  - Import/Export restyled to match Clockmaker's Library buttons
    (`btn btn-secondary`, outlined, 13.5px, padding 8px 16px) instead of
    ghost text buttons.
  - Walkthrough: Return now presses **Done** on the last card. That card
    has no box, so focus used to be left nowhere (pressing Return in the
    duration box on card 3 unmounts that box) and Return did nothing.
    `focusField()` now focuses the Done button when there's no box to
    focus. Checked: keyboard-only run (Return on every card) closes the
    walkthrough with the item saved; clicking Next on card 3 then Return
    does too; on a touch-emulated phone tapping through still works.
- **Approved and merged:** John approved the drafted confirmation wording
  as-is, and the standalone footer gained a sentence after "…clear it at
  any time.": "Use Export to back up your list or move it to another
  browser." (his approval of the suggested wording).

## Flowcharter added to the baish.net landing page (2026-10-16, branch `landing-flowcharter`)

John asked for Flowcharter (its own repo, `JohnBaish/flowcharter`, live at
`https://flowcharter.baish.net/`) to join the landing page now. `landing.html`
gains a fourth card, third in the list (after Clockmaker, before John's Blog,
keeping the tools alphabetical): title **Flowcharter**, line "Create a flowchart
from a list, or build it step by step." (John's wording). The head comment now
says four links. Nothing else changed.

**Verified:** `npm run build` clean; `vite preview` of `/landing.html` in
Chromium at 1200px and 390px (touch): four cards in the agreed order, all four
links correct, brand fonts loaded, no errors, no sideways scroll.
**Couldn't be checked:** the real baish.net (served by `middleware.ts` only on
that host).

## `og-baish.png`: stem no longer pokes into the ring (2026-10-16)

John asked whether the orange ring in baish.net's link preview was
properly round, since it looked wobbly in WhatsApp. Measured: it is (outer
edge within ~0.6px of its radius all the way round); the wobble is
WhatsApp's shrinking and JPEG compression. But checking turned up a real
flaw: the black stem's right edge (x = −40 + 11) sat 1 design unit
(1.3px) inside the ring's hole (inner edge at 16 − 46 = −30), leaving a
thin dark sliver down the hole's left side. `design/og-baish.html`'s stem
moved from x = −40 to −41, so the two edges meet exactly, the same way
`favicon-baish.svg` is drawn; nothing else changed. Re-rendering the old
source first matched the live PNG pixel for pixel, so the stem move is
the only difference; pixels darker than the dial inside the hole went
from 20 to 0. Before/after shown to John and approved before replacing
`public/og-baish.png` (still 1200×630, both fonts loaded at render time).

## House style: the "fresh look" review procedure (2026-10-17, branch `fresh-look`)

John asked for the way the Flowcharter review was done and reported (2026-10-17,
in `JohnBaish/flowcharter`) to be written up as part of the house style, usable
in existing and new projects, with a name he can invoke. Named **fresh look**
(his own words). New file `.claude/skills/fresh-look/SKILL.md`: a Claude Code
skill, so typing `/fresh-look` in a thread for any repo that has it on `main`
runs it. Anything typed after the command narrows the focus, e.g.
`/fresh-look phones only`. Saying "do a fresh look" also works. It covers
getting ready (read the notes, review live `main`, run the checks), using the
app at 1200px and 390px with touch, proving each suspect with a targeted test,
sorting findings by size and priority, the numbered report layout, and logging
John's decisions afterwards. Above all, it changes nothing until John says.
`HOUSE-STYLE.md` gains §11 (a summary) and a row in §1's copy list. This repo
holds the master copy of both; Flowcharter has a copy.

Not verified by running it: Claude Code only picks up the skill from a
repo's `main` in a new session, so `/fresh-look` becomes available once this
branch is merged. No app code changed.

**Same day, at John's request:** the procedure now (1) spells out the
"Suggested order" section he liked: every numbered item is placed in a group
(quick fixes, decisions, optional, optional extras, left alone), ending with a
coverage line. A coverage check before sending is required, because the first
Flowcharter report's list missed three items. (2) Always sends the report as an A5 PDF
in the brand fonts too, for reading on his phone: `report-template.html` (the
approved look) and `make-pdf.mjs`, both beside `SKILL.md`. The script is copied
into a scratchpad folder that has Playwright (Node looks for Playwright beside
the script). It stops if a brand font didn't load. Then check page pictures
before sending. Tested: the template renders in Caprasimo/Figtree, and a wrong
repo path stops with the font error. `HOUSE-STYLE.md` §1 and §11 updated to
match.

**Merged into `main` (2026-10-17)** at John's say-so, in both repos, so
`/fresh-look` is available to new threads. No app code changed.

**Numbering (2026-10-17), at John's request:** every point in a fresh-look
report is now numbered, never bulleted, including "would leave alone" and
"couldn't check" (e.g. 7.1, 8.1), so he can reply by number. The Suggested
order's coverage line and check now include the "would leave alone" items.
`SKILL.md`, `report-template.html` and `HOUSE-STYLE.md` §11 updated;
Flowcharter has the copy. A small agreed wording change, so committed straight
to `main`.

## Licence: none, deliberately (2026-10-17, notes only)

Decided with John in the Flowcharter thread: no licence for Clockmaker,
Backtimer or Flowcharter for now. The repos are public, but without a licence
normal copyright applies. If wanted later: MIT for code, optionally CC BY for
Guide text and images. No change made.

## One contact address: workshop@baish.net (2026-10-17)

At John's request, `backtimer@baish.net` and `clockmaker@baish.net` were
replaced everywhere they're shown with the single address
`workshop@baish.net`, and made live straight away:
- `src/screens/BacktimerScreen.tsx`: the standalone Backtimer footer,
  "…Contact: workshop@baish.net."
- `src/screens/GuideScreen.tsx`: the Guide's "About Clockmaker" section,
  "…Contact: workshop@baish.net."
- `HOUSE-STYLE.md` §8: new tools use the shared `workshop@baish.net`
  (the example used to be `backtimer@baish.net`).
Older entries in this file still mention the old addresses; they're
records of what was true at the time and were left as they are. No
link-preview image, meta tag or landing-page text ever contained an
address. Verified: no old address left in the built site; in a browser,
the standalone Backtimer footer and the Guide both show the new address
and neither shows an old one.

## Search (SEO) work — decisions so far (2026-10-17, in progress, nothing built yet)

John brought three SEO briefs from a separate Claude chat (hub, Clockmaker,
Backtimer). Checked against the code: titles are just the names; the page
files are empty shells filled in by JavaScript; no canonical tags; no
robots.txt or sitemap; neither tool links back to baish.net. Not in the
briefs: Backtimer's `Nav.tsx` resets `document.title` to "Backtimer" at
runtime, so a new title must change there too; clockwheel.baish.net is a
duplicate of Clockmaker, which a canonical tag resolves.

Plan: Step 1 (invisible: titles, search descriptions, canonical, robots.txt
and per-site sitemaps, the tab-title fix) on a branch; Step 2 (visible
explanatory text and a link back to the hub) needs John's wording and layout
decisions; Step 3 is John's: Google Search Console via a DNS TXT record.
Structured data skipped for now.

Decisions:
- **Search description and link-preview description are separate.** Only
  `<meta name="description">` changes; `og:description`/`twitter:description`
  and the preview pictures stay as they are.
- **Wording (approved 2026-10-17):** the drafts, with Backtimer saying
  "radio and TV":
  - Clockmaker: "Clockmaker – free radio hot clock & format clock maker" /
    "Free hot clock maker for radio. Build a format clock for each hour, see
    it as a circle or a list, plan your week and print it. Works in your
    browser."
  - Backtimer: "Backtimer – free backtiming calculator for radio and TV" /
    "Free backtiming calculator for radio and TV. Enter your out-time and
    items, and see exactly when each one needs to start to hit the news on
    time."
  - Hub: "baish.net – free radio and flowchart tools by John Baish" / "Free
    browser tools by John Baish: Clockmaker for radio hot clocks, Backtimer
    for backtiming, and Flowcharter for flowcharts."
  - **Reminder (John):** when tools are added to or changed on baish.net,
    update the hub's title and description to match.

**Step 1 built (2026-10-17, branch `seo-step1`):**
- `index.html`, `backtimer.html`, `landing.html`: new `<title>` and
  `<meta name="description">`, plus `<link rel="canonical">`
  (clockmaker / backtimer / www.baish.net). Preview tags unchanged except the
  hub's `og:url`, `og:image` and `twitter:image`, now on www.baish.net.
- `Nav.tsx`: the standalone Backtimer's runtime `document.title` now matches
  `backtimer.html`'s title (it used to reset the tab to "Backtimer").
- `middleware.ts`: matcher now `/`, `/robots.txt`, `/sitemap.xml`. Each known
  host gets its own robots.txt (allow all, plus a Sitemap line) and a
  one-address sitemap.xml naming its main address. clockwheel.baish.net gets
  robots.txt only (its canonical points at Clockmaker). Unknown hosts
  (preview addresses) aren't intercepted. `/` handling unchanged.
- Verified: build and lint clean; middleware typechecks; middleware called
  directly for all six host types × both files gives the expected output, and
  doesn't intercept `/` for Clockmaker; in Chromium against `vite preview`,
  each page's tab title, description, canonical and preview tags are as
  above, including the standalone Backtimer after the app has started.
  **Can't be checked before going live:** `vite preview` and Vercel preview
  addresses don't run the per-host middleware, so the real robots.txt and
  sitemap.xml can only be checked on the live domains after merging.
- **www or not: www.baish.net is the main address.** John typed baish.net
  and the browser ended up at https://www.baish.net (Vercel's redirect; his
  DNS panel shows both the bare domain's A record and the www CNAME
  pointing at Vercel, so nothing changes there). In Step 1, the hub's
  canonical, `og:url`, `og:image`/`twitter:image` and sitemap use
  `https://www.baish.net/`, and any new links to the hub use it too.
  `middleware.ts` already serves the landing page on both hosts.
- **Step 2 decisions (2026-10-17):** visible text for Backtimer only as a
  new section (below the list, above the footer, folded-away parts that
  open on click; standalone backtimer.baish.net only); Clockmaker's extra
  material goes into the Guide; the hub page gets no new text. As little
  as possible: no FAQ (Google stopped showing FAQ dropdowns for most sites
  in 2023, so it would only add words). Claude drafts, John edits. A
  one-line link to www.baish.net in Backtimer's footer and in the Guide's
  "About Clockmaker". **"Hot clock" is American:** use it, but say it's
  used in some places and not others, alongside "format clock",
  "broadcast clock" and "clockwheel" (John's research, 2026-10-17: US
  origin, also Spanish-language radio; UK says "format clock" or "the
  clock").
- **When done:** update `HOUSE-STYLE.md` with the choices made, and write a
  handover .md for the Flowcharter project describing what was done and why.

### SEO Steps 1 and 2 — LIVE (branch `seo-step1`, merged to `main` 2026-10-17)

Parked earlier the same day, picked up again and finished in a later session.
- **Step 1** (titles, search descriptions, canonical tags, per-host
  robots.txt/sitemap.xml, Backtimer's runtime tab title) — as described above.
  **Still to check on the live sites:** backtimer.baish.net/robots.txt,
  clockmaker.baish.net/sitemap.xml and www.baish.net/sitemap.xml (preview
  addresses don't run the per-host middleware).
- **Guide: "Format clocks, hot clocks and broadcast clocks"**, John's own
  wording, placed **last, just before "About Clockmaker"**. John asked whether
  it had to be high up for search: no. Google indexes the whole rendered page
  (no confirmed weight for position on a page this short), and a fresh
  visitor, which Google's crawler always is, lands on the Guide. Only
  typography tidied (a double space, straight quotes made curly). Note: his
  body text dropped "broadcast clock", so that term is only in the heading.
- **Standalone Backtimer explainer**, John's edited wording.
  `<section className="backtimer-about">` in `BacktimerScreen.tsx`, between
  Reverse/walkthrough and the footer, gated on `isBacktimerHost()`,
  `data-noprint`. Visible h3 "A free backtiming calculator for radio and TV"
  (kept from the draft), then two native `<details>`: "What is backtiming?"
  and "How do I use Backtimer?" (a numbered list), closed at start. Styles in
  `global.css` (`.backtimer-about`): 640px wide, centred, Guide body text
  size/colour, accent summaries between dividers; hover underline only under
  `@media (hover: hover)` (it stuck after a tap on phones) and no tap flash.
- **Link back to the hub:** "More free tools at www.baish.net." (domain
  linked to https://www.baish.net/, new tab) just before "Contact:" in
  standalone Backtimer's footer and in the Guide's "About Clockmaker" (whose
  body became a ReactNode for the link).
- **Verified** in Chromium against `vite preview`, 1200px and 390px with
  touch: Guide section last-but-one; explainer closed at start, both parts open
  on click/tap, above the footer, hidden in print, absent from Clockmaker's own
  Backtimer tab; both hub links present with the exact sentence; no sideways
  scroll, no page errors; build clean, lint warnings unchanged (8, all
  pre-existing). John approved the screenshots before merging.
- **Live checks passed (John, 2026-10-17):** the three robots.txt/sitemap
  addresses showed the right text.
- **Step 3 done (John, 2026-10-17):** Search Console Domain property for
  baish.net (DNS TXT), three sitemaps submitted, each main address tested
  live and indexing requested. "URL is not on Google" beforehand was the
  normal not-yet-crawled state.
- **Handover written (2026-10-17):** new `SEO-HANDOVER.md` (repo root): what
  was done and why, what was deliberately not done, and an 18-step checklist
  for a new tool (Flowcharter now, Hindcaster later), including plain
  `public/robots.txt`/`sitemap.xml` for a one-domain project and the hub
  card + hub title/description update in this repo. `HOUSE-STYLE.md` gains
  §12 (summary), a §1 row, and a §9 reminder; its "as of" date is now
  2026-10-17. Docs only, no app code, so committed straight to `main`.

## Backtimer explainer left-aligned and moved down — LIVE (2026-10-17, merged to `main` the same day)

At John's request, the standalone Backtimer's "A free backtiming calculator
for radio and TV" section now starts at the page's left margin, in line with
the table and the footer's line, instead of being centred. One change:
`.backtimer-about`'s `margin: 64px auto 0` → `64px 0 0` in `global.css`. It
keeps its 640px width so lines of text stay easy to read; phones look the
same as before (the block already filled the width). Measured in Chromium
against `vite preview`: section, heading, dividers, table and footer all
start at the same x (26.4px) at both 1000px and 390px; no sideways scroll,
no page errors.

**Follow-up, same day:** John finds the explainer clutter (it's there for
search), so it now sits lower, nearer the footer, leaving more clear space
under Reverse: the section's top margin 64 → 160px, and the footer's top
margin (inline in `BacktimerScreen.tsx`) 64 → 32px. The footer only ever
appears with the explainer (both are standalone-only), so its smaller margin
doesn't affect anything else. Measured at 1000px and 390px: Reverse → section
160px, section → footer line 32px, left edges still aligned, no sideways
scroll.

## Fresh look of Clockmaker and Backtimer, and the agreed fixes (reviewed 2026-10-17, built and live 2026-10-18)

Full `/fresh-look` review of live `main` at e8f971b (report delivered as a
PDF and as a side-panel page; nothing changed during the review). John's
decisions, item by item, and what was built for each:

- **2.1** Deleting every clock, then List/Clock (or Summary's "Open clock")
  gave a blank page. *Yes:* `App.tsx` shows "No clocks yet. Press New clock
  to start one." on Clock/List when the open clock doesn't exist, and
  Summary hides "Open clock" in that state.
- **2.2** A busy clock's short items kept labels that didn't fit (only 6
  callouts allowed), spilling over neighbours. *Option b:* `ClockFace.tsx`
  leaves such slices as colour only (`inner` now also requires `ratio <= 1`).
  The Example clock is unaffected (13 inline + 5 callouts, all 18 named).
- **2.3** An hour over 60:00 is drawn over its own start. *Leave.*
- **3.1** Week's "Search clocks" box did nothing. *Option a:* it filters by
  name (case-insensitive), shows "No clocks match …", clears on reopen.
- **3.2** Phones could only select one hour, a whole day or a whole row.
  *Yes:* on touch, tapping an hour adds/removes it (`onPointerDown` with
  `pointerType !== 'mouse'`; a `fromTouch` ref skips the tap's follow-up
  mouse-down). Phones get tap wording instead of the Ctrl/Cmd sentence.
  Mouse behaviour (click, Shift-click, drag, copy/paste) unchanged.
- **3.3** "Choose a clock" only closed with Cancel. *Yes:* Escape and a
  click/tap outside close it.
- **4.1/4.2** Categories reordering didn't work on touch, and dragging in a
  name box dragged the row. *Yes:* switched to `useDragReorder` on the grip
  only (`list-card-grip` with `margin: 0 -8px`, so the row layout is as before).
- **5.1** Backtimer accepted out-times over 60:00, giving odd starts and an
  Export that Import refused. *Option a:* over 60:00 is treated as
  unreadable (box reverts); the walkthrough says "Please enter a time up to
  60:00." Not handled: anyone whose saved out-time is already over 60:00
  keeps it until they change it (very unlikely to exist).
- **6.1** Four boxes under 16px made iPhone zoom. *Yes:* `.input` joins
  `.plain-input` at 16px on phones; EditorHeader's hour picker and
  Summary's clock picker set 16px inline on narrow screens.
- **6.2** Phone-card bins were 28×24px. *Yes:* `.list-card-delete` gives a
  44×44 tap area with negative margins (card size unchanged).
- **6.3** Back left the site. *Yes:* each Clockmaker screen has its own
  address (`#lib`, `#week` …; `src/lib/screenHash.ts`). `App.tsx` pushes a
  history entry per screen change (the first render only replaces) and
  follows `popstate`/`hashchange`; `loadInitial()` opens the screen named in
  the address, else the saved one, as before. Standalone Backtimer's address
  is left alone.
- **6.4** A hand-edited backup naming a missing category imported, then
  blanked the page. *Yes:* `importState` also checks every clock, segment,
  category and Week entry refers to something real; fixes `sumSel`; fills a
  missing category text colour with `contrastInk`.
- **6.5** "0 clocks · all in use". *Yes:* the second tag is hidden with no clocks.
- **6.6** A Backtimer file in Clockmaker's Import got a generic message.
  *Yes:* "That’s a Backtimer export file. Import it at backtimer.baish.net instead."
- **7.1–7.9** (phone buttons 34–36px, small face labels on phones, three-line
  standalone toolbar, walkthrough Skip leaving 1:00, no-confirm deletes,
  Backtimer over an hour, Week not keyboard-friendly, empty wedge under
  60:00, 8 lint warnings). *Leave.*

John agreed to skip a preview and go straight live after a second full
check. Verified with Playwright against a built `vite preview`, at 1200px
and at 390px with touch: 77 + 53 + 39 targeted checks covering every item
above plus regressions (first visit → Guide, walkthrough end to end, List
Tab/arrow keys, Library open/duplicate/done, print, Copy image, Reverse,
Clear, Export→Import round trips, landing page), and the full screen sweep
again (no sideways scroll, no errors, no phone box under 16px). Build clean;
lint at the 8 known warnings. `HOUSE-STYLE.md` §6 updated (16px `.input`,
44px icon tap areas, taps instead of Shift, Back stays inside the tool,
handle-only drag). **Still for John to check on a real iPhone:** no zoom on
the four boxes (6.1), tapping hours on Week (3.2), and the Back gesture (6.3).

## Two-tab warning and the number rule — LIVE (built 2026-10-18 on branch `claude/tender-ramanujan-qr02ud`, merged to `main` 2026-10-18)

Two ideas from Flowcharter's handover (`design/handover-clockmaker-2026-10-18.md`
in `JohnBaish/flowcharter`), checked against Clockmaker's code first and then
agreed with John point by point.

**1. Warning when Clockmaker was changed in another tab.** Before this,
Clockmaker saved its whole state on every change, including just moving
between screens, and never listened for other tabs. Proved in a real
browser: tab A creates a clock, tab B (older) only clicks to Categories, and
the saved copy loses the new clock. Now:
- `src/lib/staleCopy.ts` (`savedCopyDiffers`): compares the other tab's
  saved text with this tab's state using sorted-key JSON, ignoring `screen`,
  `openClockId`, `sumSel` and `lastEditedAt` (navigation and stamp, not work).
  Unreadable or missing text means no warning.
- `store.tsx`: a `storage` listener (added once; reads the latest state through
  a ref) sets `changedElsewhere`; while it is true the save effect does nothing,
  so the older tab can't overwrite the newer one. Exposed on the context.
- `App.tsx`: dark `.stale-bar` above the nav, "Clockmaker was changed in
  another tab. Reload to see the changes. Until you do, this tab won’t save
  anything." (John approved; "Backtimer" on the standalone host, which uses the
  same storage). `Nav.tsx` hides the "saved … ago" tag while stopped.
  `.stale-bar` / `.stale-btn` in `global.css`: one row on a computer, stacked
  with a 44px button on a phone, hidden when printing.
- Importing a backup in one tab warns every other open tab (intended).
- Left alone: the known tiny gap (second tab opened in the same few
  milliseconds as a save). Not checked: Safari, real iPhones (Safari private
  windows may not share storage between tabs at all).

**2. Number rule** (one to nine as words, 10 and above as digits), written
into `HOUSE-STYLE.md` §13 (and §14 for the tab pattern). Helpers in
`src/lib/words.ts`. John's decisions, group by group:
- *Counted in a sentence, now follows the rule:* the Delete-clock warning in
  Library ("assigned to three hours … those hours will become unassigned";
  one hour is "one hour … that hour will become unassigned", which also fixes
  the old "1 hour … those hours"); the Week picker's "for three hours"; the
  category refusal ("still used by four segments", which can't actually be
  reached from the screen, since the delete button is disabled while a category
  is in use; it's a safety net).
- *Changed from what I first proposed:* "the only hour/segment" for one would
  read as if it were the single one that exists, so one is plain "one hour",
  "one segment". John was told in the report.
- *Left as digits (his call):* times and dates; names and labels ("Step 2 of
  4", "Mon 06:00", seed names "Song 1"); and all short count tags and lines:
  Library "3 clocks", "2 not in the week", card lines "8 songs" and "Used 1
  hour a week"; header "8 songs"; "5 categories" and "used 3 times"; List
  "18 segments"; Backtimer "4 items"; Week header "12 of 83 active hours
  assigned", "71 unassigned"; the Week selection pill "3 hours".
- The Guide and Backtimer explainer already used words; no change.

**Verified** in Chromium against a built `vite preview` (build clean; lint at
the 8 known warnings, none new): at 1200px and 390px with touch, and on the
standalone-Backtimer host — no bar after opening two tabs; screen change alone
gives no bar; no bar in the editing tab; bar in the other with the exact
wording; saved tag hidden; the stale tab clicking around leaves the saved work
untouched; Reload clears the bar, shows the new clock and saving resumes (and
the other tab is then warned); no sideways scroll; button 36px (computer) or
44px (phone); hidden in print; import warns the other tab; first visit still
lands on the Guide. Number wording read from the real Delete-clock dialog for
0, 1, 3, 9 and 10 hours, and the Week picker for one hour; `countOf` checked
for 0 to 100.

### 2026-10-18 — SEO handover: Flowcharter's row added (docs only, straight to `main`)

At John's say-so (checklist step 18): Flowcharter's title, search description
and canonical added as a column in `SEO-HANDOVER.md` §1's table, plus a short
note under the introduction. The work itself is in `JohnBaish/flowcharter`
(merged there 2026-10-18; Search Console steps still to do). No code changed.

## Add segment, Add category and Add item moved next to their labels — LIVE (2026-10-20, branch `claude/awesome-goodall-9wwfqt`, merged to `main` the same day)

John found Add segment hard to spot on a computer, sitting at the far right
of List's toolbar. It now sits just right of "N segments · drag to reorder"
(`ListScreen.tsx`: dropped `marginLeft: 'auto'`). To match, Add category
now sits just right of the "N categories" tag (`CategoriesScreen.tsx`: the
same change on its button's wrapper). Nothing else changed. Phones: List
looks exactly as before (the button there was already just right of the
label, and its label already wrapped to two lines, which is unchanged);
Categories' button now sits at the left under the heading instead of the
right. Checked in Chromium at 1200px and 390px: no sideways scroll.
Backtimer's Add item was left on the right (not asked).

**Follow-up, same day:** John saw that Add category wasn't level with the
word "Categories": the row centred it on the kicker and heading together.
The "User-defined" kicker now sits above the row, so the heading, tag and
button are centred on each other (measured: all three centres at the same
y at 1200px). Phones unchanged (the button wraps under the heading).
Backtimer: two mock-ups shown to John (Add item just after the "items ·
drag to reorder" tag, or just after the total). He chose the second:
`BacktimerScreen.tsx`'s toolbar Add item now follows the "total" tag and
comes *before* the overrun warning tag, so it doesn't jump along when that
warning appears. Print/Import/Export/Clear stay on the right; the phone's
extra Add item under the last card is unchanged. Verified in Chromium at
1200px and 390px (touch): Add item still adds a row and focuses its name;
order total → Add item → warning with an overrun; Add segment and Add
category still add; no sideways scroll, no page errors.

## Hindcaster added to the baish.net landing page; hub title and description (2026-10-20, branch `landing-hindcaster`)

John (from a Hindcaster session, stage 7 of `JohnBaish/hindcaster`): Hindcaster
(live at `https://hindcaster.baish.net/`) joins the landing page. `landing.html`
gains a fifth card, fourth in the list (after Flowcharter, before John's Blog,
keeping the tools alphabetical): title **Hindcaster**, line "Look back at
yesterday's weather anywhere in England." (John's choice of Claude's drafts). By
John's standing reminder, the hub's search wording changes too: `<title>`
"baish.net – free browser tools by John Baish" (general, so it needn't change
with each new kind of tool) and description "Free browser tools by John Baish:
Clockmaker for radio clocks, Backtimer for backtiming, Flowcharter for flowcharts
and Hindcaster for yesterday's weather." (155 characters; John: "radio clocks"
rather than "hot clocks", which is American, as this is only the hub). The `og:` tags are unchanged. The head
comment now says five links. `SEO-HANDOVER.md`: Hindcaster's column in the §1
table, a note on how it followed the checklist, and items 11 and 12 updated.

**Verified:** `npm run build` clean; `vite preview` of `/landing.html` in
Chromium at 1200px and 390px (touch): five cards in the agreed order, all five
links correct, the new title and description in the page, brand fonts loaded,
no errors, no sideways scroll. **Couldn't be checked:** the real baish.net
(served by `middleware.ts` only on that host).

**Merged to `main` 2026-10-20** at John's word (fast-forward; build clean first).

## Fresh-look PDF script: every font style checked (2026-10-22, straight to `main`)

The fresh-look PDF script (`.claude/skills/fresh-look/make-pdf.mjs`) checked only the
brand font styles a report happened to use: an unused style shows as "unloaded",
which also ends in "loaded", so it passed unchecked. It now loads every brand style
and accepts only ": loaded". Tested: the right repo path gives all four loaded and
a PDF; a wrong path stops with the font message and no PDF. Found while making the
house-style questions PDF from Hindcaster (question I3); John said yes. Copied to
Hindcaster; Flowcharter still has the old copy.

## House style: what Hindcaster taught us (2026-10-22, branch `house-style-hindcaster`)

John answered 39 questions comparing Hindcaster's work with the house style
(PDF "House style: questions from Hindcaster", 22 October). `HOUSE-STYLE.md`
gains: "models, not laws" at the top; §5 safety net, label-and-value phone
cards, print rules; §6 code boxes and lists of choices; §7 favicon fallback
and the options page; §8 not sending data as a core value, private-window
storage, Hindcaster's privacy sentence, other people's data (ask John
first); §9 Vercel lessons, keys and tokens, cron-job.org for timed jobs;
§10 starting a project, numbered question batches, handovers, labelled
options, accuracy and corrections, network sites, git safety, preview
servers; §11 and the fresh-look skill: every real data state, every
generated sentence; §12 search defaults can be broken on purpose, one-page
tools; new §15 Wording ("less than"/"more than", no sentence ending in a
preposition, month-first dates, "to" for ranges, one time style per tool,
rounding). Then, from John's later answers: B3 (work facts out with code,
in §10), E3 (charts, §5) and H3 (automatic checks, §10). **Still open:** F2 (Backtimer's fold-out lines are 39px on a phone;
pictures sent), J2 (explained again), and A4 (standing permission to merge,
to discuss). Not merged.

**Then (same day):** John agreed J2 and the proposal for A4 (when to merge
without asking: notes, documents, review files and checking scripts; never
anything visitors could see, prototype branches, scheduled jobs, secrets,
settings or deleting), now in `HOUSE-STYLE.md` §10. Under that rule, merged
to `main` (notes only). F2 agreed: done separately (Backtimer's fold-out
lines taller on phones).

## Backtimer's fold-out lines taller on phones — LIVE (2026-10-22, straight to `main`)

F2 from the house-style questions, agreed by John: on phones (≤720px) the
standalone Backtimer's "What is backtiming?" and "How do I use Backtimer?"
lines are now 46px tall (were 39px, under the house style's 44px), by
`padding: 12px 0` on `.backtimer-about summary` in `global.css`. Computers
unchanged (39px). Verified in Chromium against `vite preview` at 390px with
touch and at 1200px: heights 46 and 39, both parts still open on tap or
click, no sideways scroll, no page errors; build clean, lint at the 8 known
warnings.

## Safety net and automatic checks (K1, K2) (2026-10-22, branch `house-style-k1-k2`)

From the house-style follow-up questions, both agreed by John. **K1:**
`src/components/SafetyNet.tsx` wraps the screens in `App.tsx` (keyed by
screen): if one fails while drawing, "Sorry, this screen couldn’t be shown.
Your clocks are still saved in this browser." with **Go to the Library**
("Your list is …" and **Reload the page** on the standalone Backtimer, and on
the Library itself). Wording Claude's, for John to confirm. **K2:**
`npm run check` (`scripts/check-sums.ts`, Node runs it directly): 12 checks of
the sums, including the ones fixed after real use (0:00 as the top of the
hour, rows before :00 reading as the hour before, "3:" as 3:00, "." for ":"),
the hour balance, clock times, the number rule and the two-tab comparison.
`HOUSE-STYLE.md` §5 and §10 now point to both.

**Verified:** build clean, lint at the 8 known warnings, checks 12 of 12;
breaking `normalizeOutTime` and `wrapHour` on purpose made the matching
checks fail. In Chromium at 1200px and 390px with touch, a scratch build with
a deliberate fault in Week and Backtimer: the message and button show (44px
on a phone), Go to the Library opens the Library; the real build shows no
message on Week or the standalone Backtimer; no errors, no sideways scroll.

**Merged to `main` 2026-10-22** at John's word (he confirmed the safety-net
wording). `HOUSE-STYLE.md` re-copied to Hindcaster and Flowcharter.

## House style §16: starting a new tool (2026-10-22, docs only, straight to `main`)

At John's request: a checklist for starting a new tool, with the prompt he
pastes into the first thread (handover in the repo under any name but
`CLAUDE.md`, thread started on `main`, Claude copies the house-style files
from here, then spec, plan, notes and numbered questions before any
building). §10's "Starting a project" points to it. Re-copied to Hindcaster
and Flowcharter.

## The baish.net overview PDF (2026-10-22, docs only, straight to `main`)

At John's request, a 24-page PDF describing every baish.net site (purpose,
features, design system with hex colours, tech and hosting, status, issues and
ideas), with 32 captioned screenshots at 1440px and 390px, for sharing with
Claude in other chats. Saved in `design/overview/` with its source
(`overview.html`) and `make.sh`, which builds the three repos' `main`, serves
them locally, takes the screenshots (`capture.mjs`, with sample content typed
in), prepares them (`prep.py`) and writes the PDF (`pdf.mjs`, which stops on
anything spilling off a page). `LIVE=1` photographs the live sites instead.
The screenshots themselves (`img/`) aren't kept in git; `make.sh` remakes
them. Made from local builds because this session's network blocks
`*.baish.net`. **To keep up to date:** HOUSE-STYLE §16 now says to update it
after each new tool goes live, with John allowing `baish.net` and its
subdomains in the environment first; §1 lists it. Verified: `make.sh` run end
to end from the repo (24 pages, about 6 MB, fonts loaded, no overflow, no
page errors or sideways scrolling, preview servers stopped afterwards).
Re-copied `HOUSE-STYLE.md` to Hindcaster and Flowcharter.

## Typing boxes 16px on any touch screen — LIVE (2026-10-22, branch `touch-16px`, merged the same day)

After a look at the sites at iPad and iPhone Duo sizes (from the Hindcaster
thread): iPads and an opened-out iPhone Duo are wider than 720px, so they get
the computer layout, whose typing boxes were 11–15px; an iPhone zooms in when
such a box is tapped, and an iPad may too (not confirmed). John agreed (after
before/after pictures) to make them 16px on any touch screen. `global.css`:
`.plain-input, .input` 16px under `@media (pointer: coarse)`; the three inline
sizes (List's category pill, the hour picker, Summary's clock picker) use
`isNarrow || isTouch()`. Computers with a mouse are unchanged (screenshots
compared pixel for pixel). `HOUSE-STYLE.md` §6 now says so, and that tablets
get the computer layout. The same change was made in Hindcaster and
Flowcharter.

**Verified:** build clean, lint the known warnings, checks 12 of 12. In
Chromium with touch at 744px (iPad mini), 820, 890×626 (Duo, estimated),
1032 and 1180: every typing box and list 16px; no sideways scroll, no errors
on any screen; at 1200px with a mouse, unchanged; phones unchanged.
**Couldn't be checked:** a real iPad.

## House style §15: times with a full stop (2026-10-23, branch `house-style-times`, merged the same day)

John chose, after before/after pictures from Hindcaster, "9.30am" rather than
"9:30am" for clock times written for reading. §15 now says so (on the hour:
"3pm", "midday", "midnight"), for new tools too. Clockmaker's 24-hour "06:00"
and the minutes:seconds timings in Clockmaker and Backtimer ("29:30", "60:00")
are unchanged. No 12-hour times appear in Clockmaker, Backtimer, Flowcharter or
the landing page, so no app code changed here. Re-copied to Hindcaster and
Flowcharter.

## House style §2 and §16: dark mode as an option (2026-10-23, docs only, straight to `main`)

John asked, after Hindcaster's dark mode went live, for the house style to
record it as the option for future dark modes. §2 no longer says "Light theme
only — there is no dark mode": light stays the default house look, and dark mode
is optional tool by tool, with Hindcaster's agreed colours (its "option B", a
step lighter than a first near-black version John found too dark), their
contrast, and how it's built (dark values in the tool's `global.css`, screen
only so printing stays light; the switch at the top right; `localStorage` and a
few lines in `index.html` so there's no flash; light by default; the footer
line). §16 gains step 9: late in the design, ask John whether a new tool should
have dark mode. Clockmaker, Backtimer and Flowcharter are unchanged (John may
come back to them). Re-copied to Hindcaster.

## House style §15: temperatures stay "20°C" (2026-10-23, docs only, straight to `main`)

John looked at mock-ups of Hindcaster with "20 °C" (the SI rule: a space
before °C) and chose to keep "20°C", as the Met Office writes it. §15 now says
so, so it isn't reopened. No app code changed. Re-copied to Hindcaster and
Flowcharter.

## Lightreader added to the baish.net landing page (2026-10-28, branch `landing-lightreader`)

John (from the Lightreader session, `JohnBaish/lightreader`, now live at
`https://lightreader.baish.net/`): a sixth card, after Hindcaster and before John's Blog
(tools alphabetical): **Lightreader**, "Sunrise, sunset and light-based facts for English
places you choose." (its link-preview wording, John's choice). The hub's search description:
naming every tool came to 191 characters (Google cuts at about 155), so John chose option A,
"Free browser tools by John Baish: radio clocks, backtiming, flowcharts, yesterday's weather,
and sunrise and sunset times." (122). Title and `og:` tags unchanged; the head comment now says
six links. `SEO-HANDOVER.md`: Lightreader's column in the §1 table, the new hub description,
items 11 and 12.

**Verified:** `npm run build` clean; `vite preview` of `/landing.html` in Chromium at 1200px and
390px (touch): six cards in order, every link right, brand fonts loaded, no errors, no sideways
scroll. Pictures in Lightreader's repo, `design/previews/baish-hub-lightreader-*.png`.
**Couldn't be checked:** the real www.baish.net (served by `middleware.ts` only on that host).

**Merged to `main` 2026-10-28** at John's word (fast-forward; build clean first).

## House style §2 and §16: dark mode follows the device, and every tool has one (2026-10-29, docs only)

John, replacing his 23 October choices: dark mode follows the device's own light or dark setting
until the visitor uses the switch (only a choice that differs from the device is kept), and every
tool has a dark mode, built in from the start rather than asked about late in the design. §2 and
§16 step 9 updated. Hindcaster and Lightreader changed and live the same day. Mock-ups of dark
mode for Clockmaker, Backtimer, Flowcharter and the landing page went to John; nothing in this
repo's app changed yet. Re-copied to Hindcaster, Flowcharter, Lightreader and Refueller.

## Dark mode mock-ups for Clockmaker, Backtimer and the landing page (2026-10-29, design only)

John asked for dark mode for the tools that don't have it, mock-ups first. Made by adding the house
dark colours (HOUSE-STYLE §2) and a pretend switch in the browser only, on built pages; nothing in the
app changed. `design/previews/dark-mode-2026-10-29/`: the Guide, Library, Clock, List, Week and
Categories, standalone Backtimer (walkthrough and a list), and the landing page, at 1200px and 390px
with touch. The CSS used is beside them: `dark.css` (Hindcaster's colours, plus the ramp steps
Clockmaker uses that Hindcaster didn't: neutral-200 to -600 and -900, accent-200) and
`clock-face.css` (the clock face's ink ticks, `:00` labels and hub hour in the text colour; Copy image
and printing would stay light). Noted for John: the "News" category is pure black, which sits darker
than the dark page; category colours are the user's own and were left alone. Checked: no errors, no
sideways scroll. Waiting for John before anything is built.

**Same day, John's follow-up:** the List's category pills looked too bright on the dark page. Two
calmer versions mocked up (pictures `pills-{now,B,C}-*.png`, script `pills-mock.cjs`), dark mode
only: **B** outlined (no fill, a border in the category colour, cream text); **C** tinted (the
colour at 22% on the page, text the colour lightened). A darker fill with cream text was tried on
paper and dropped: it falls to 3.1:1 for the pale colours. Both B and C pass 4.5:1 for every seed
colour; colours darker than the page (News's black) keep their own fill with cream text and a faint
edge. Waiting for John's choice.

**John's choices (same day):** pills option B (outlined), since the clock face keeps its full
colours; Flowcharter's chart on the filled card. The Categories screen (where colours are chosen)
was shown again from the first round of mock-ups; it needs no special treatment.

## Dark mode built for Clockmaker, Backtimer and the baish.net page (2026-10-29, branch `claude/sharp-ritchie-uzbr9y`, not merged)

**John:** build it, with outlined pills (B) and nothing else changed from the mock-ups; he'll look at
the preview later today. **What:**
- `src/lib/theme.ts` (no React, so `landing.ts` can use it): follows the device until the visitor
  uses the switch; only a choice that differs from the device is kept, key `clockwheel-theme`
  (each domain keeps its own); live change when the device changes. The same rule in a few lines in
  `index.html`, `backtimer.html` and `landing.html`, before the page draws.
- `src/components/ThemeSwitch.tsx`, last in the nav bar (`order: 1`); on the baish.net page,
  `landing.ts` adds the same switch at the top right (`.landing-switch`).
- `global.css`: the house dark colours under `@media screen` (so printing stays light), plus the ramp
  steps Clockmaker uses that Hindcaster doesn't; the List's pills outlined (`.cat-pill` with the
  colour in `--pill`; `data-darker` keeps a fill for colours darker than the page, via
  `darkerThanDarkPage()` in `color.ts`); the clock face's ink in the text colour.
- `exportImage.ts`: the two colours inlined into Copy image are now fixed light values, so a copy
  made in dark mode is the same light image as ever.
- **Phones, both themes:** the nav bar's side padding is now the page's own 17.6px (was 26.4px) and
  its gaps tighter, so the switch fits on the top row at 375px; a 320px screen wraps it to a
  second row.

**Verified:** `npx tsc -b`, lint (the 8 known warnings; a ninth, from the mock-up script saved this
morning, fixed), `npm run check` (12), build. In Chromium at 1200px and 390px with touch, for
Clockmaker, the standalone Backtimer and the baish.net page: light and dark devices open to match;
the switch's choice kept across a reload; setting it back to match the device clears it; the page
follows the device changing live; prints light; no errors; no sideways scroll on any screen in
dark. Pills: Music outlined with cream text, News black with cream text. Clock face ticks in the
text colour. Copy image of the clock and of the list compared pixel for pixel in light and dark:
identical. **Couldn't be checked:** a real phone; Safari.

**For John:** the Library footer and the Guide say clocks are saved only in this browser; they
don't mention the light or dark choice (Hindcaster's footer does). Wording left as it is.

**Footer wording, then merged and live (2026-10-29):** John approved a line about the light or dark choice. Library footer:
"Your clocks are saved automatically, but only in this browser, on this device, along with your choice of light or dark
mode if you change it. Use Export …". Standalone Backtimer footer, a separate sentence after "clear it at any time." (so
"clear it", which doesn't reset the theme, stays true): "Your choice of light or dark mode, if you change it, is also kept
only in this browser." The Guide and the baish.net page are unchanged. Checked at 1200px and 390px with touch, in light
and dark: the wording shows, no errors, no sideways scroll. At John's word, the branch was merged to `main` with the dark mode work.

### 2026-10-29 — project tracker line (notes only, straight to `main`)

At John's request: a line near the top asking future sessions to update
this project's file in the project tracker (`JohnBaish/baish.net-directory`)
when something significant changes.

### 2026-10-29 — House style: the project tracker (docs only, straight to `main`)

At John's request: §10 now describes the project tracker
(`JohnBaish/baish.net-directory`) and when to update it; §16's first-thread
prompt asks for the tracker line in a new tool's `CLAUDE.md`, and a new step 10
adds the tool to the tracker. Re-copied to Flowcharter, Hindcaster, Lightreader
and Refueller.

## House style: sharper dark-mode text; no bold Caprasimo (2026-10-30, docs only, straight to `main`)

From Riverwatcher's mock-up (John, on a MacBook): §2 now has dark mode also set finer text smoothing
(`-webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale` on `body`, in the
screen-only dark block), as Macs draw light-on-dark text with soft, heavy edges; §3 now says anything
inheriting Caprasimo is never set bold (small labels inside headings use Figtree). Re-copied to
Flowcharter, Hindcaster, Lightreader, Refueller and Riverwatcher.

## Sharper dark-mode text — LIVE (2026-10-30, branch `dark-text-smoothing`, merged the same day)

Macs draw light text on a dark page with heavy, soft edges, most of all the Caprasimo headings (found in
Riverwatcher's mock-up; "way better" with finer smoothing, John, on a MacBook). `global.css`, in the
screen-only dark block straight after the dark colours: `:root[data-theme="dark"] body {
-webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale; }`. Only macOS browsers use it;
light mode unchanged. Dark mode always sets `data-theme="dark"`, including when following the device
(checked in `theme.ts` and the scripts in `index.html`, `backtimer.html` and `landing.html`). Covers
Clockmaker, Backtimer and the baish.net page (`landing.ts` imports the same `global.css`). The house
style rules were added in the previous entry.

**Verified:** build, lint (known warnings only), `npm run check`. In Chromium at 1200px and 390px with
touch, light and dark devices, every screen (Clockmaker's eight, standalone Backtimer, the baish.net page): smoothing `antialiased` in dark only, `auto` in light; no
errors; no sideways scroll. No element drawn in Caprasimo above weight 400 (no faked bold) on any screen.
**Couldn't be checked:** how a Mac actually draws the text (this container runs Linux); John to look on
his MacBook.

### 2026-10-31 — House style: the tracker checker (docs only, straight to `main`)

At John's request: §10 and the tracker line near the top now ask sessions to run
`node site/check-tracker.mjs` in `JohnBaish/baish.net-directory` before committing there, and say
why (the tracker website reads each `INDEX.md` line by its exact pattern; two lines had strayed).
Re-copied to Flowcharter, Hindcaster, Lightreader and Refueller. No app code changed.

### 2026-10-31 — House style: tracker changes straight to `main` (docs only, straight to `main`)

A Storykeeper session saved its tracker update on its own branch, as sessions are told to push only
to their own branch. At John's request, §10 and the tracker line near the top now give his standing
permission to push tracker changes straight to `main` in `JohnBaish/baish.net-directory`, even when
the session was given its own branch. The tracker's own `CLAUDE.md` now also brings any such stray
changes onto `main`. Re-copied to Flowcharter, Hindcaster, Lightreader and Refueller; Storykeeper's
notes updated too. No app code changed.

## Refueller added to the baish.net landing page (2026-11-01, branch `landing-refueller`, merged the same day)

John (from the Refueller session, `JohnBaish/refueller`, live at `https://refueller.baish.net/`): a seventh card, after Lightreader
and before John's Blog (tools alphabetical): **Refueller**, "Petrol and diesel prices near you, and the cheapest on your journey."
(Claude's draft, John agreed). The hub's search description, by John's standing reminder: "Free browser tools by John Baish: radio
clocks, backtiming, flowcharts, yesterday's weather, sunrise and sunset times, and fuel prices." (135 characters). Title and `og:` tags
unchanged; the head comment now says seven links and names the Refueller repo. `SEO-HANDOVER.md`: Refueller's column in the §1 table,
and items 11 and 12.

**Verified:** `vite build` clean; `vite preview` of `/landing.html` in Chromium at 1200px and 390px (touch), light and dark: seven
cards in order, every link right, brand fonts loaded, no errors, no sideways scroll. Vercel's preview built. **Couldn't be checked:**
the real www.baish.net (served by `middleware.ts` only on that host; this session's network blocks it).

## The baish.net overview updated for Riverwatcher (2026-11-02, docs only, straight to `main`)

Riverwatcher went live and onto the hub the same day. `design/overview/`: `baish-net-overview.md` gains a Riverwatcher section
(written from its `SPEC.md`, `CLAUDE.md` and the live site), its line in "At a glance", the hub's new card and description, eight
live sites, and the "Under way" list now only Storykeeper; Refueller's section brought up to date (sorting, and "The wider
picture" by council area, county, region and country). The pictures: `capture.mjs`, `make.sh` and `prep.py` take Riverwatcher too
(RG4 on a computer and a phone, the chooser, Berkshire, England, dark mode, its favicon and preview picture);
`build-pictures.py` adds four Riverwatcher pages and updates every caption that names a time or day.
`baish-net-pictures-2026-11-02.pdf` (23 A4 pages, 36 figures) replaces the November 1st PDF, made with `LIVE=1` from the live
sites at about 6.45pm. **Verified:** no page errors and no sideways scrolling in any picture, all fonts loaded, nothing spilling
off a page, every page looked at.

## Riverwatcher added to the baish.net landing page (2026-11-02, branch `landing-riverwatcher`, merged the same day)

John (from the Riverwatcher session, `JohnBaish/riverwatcher`, live at `https://riverwatcher.baish.net/`): an eighth card, after
Refueller and before John's Blog (tools alphabetical): **Riverwatcher**, "River levels in your chosen area, with historical
comparisons." (its link-preview line; John's choice, option a). The hub's search description, by John's standing reminder:
"Free browser tools by John Baish: radio clocks, backtiming, flowcharts, yesterday's weather, sunrise and sunset times, fuel
prices and river levels." (148 characters). Title and `og:` tags unchanged; the head comment now says eight links and names the
Riverwatcher repo. `SEO-HANDOVER.md`: Riverwatcher's column in the §1 table, and items 11 and 12.

**Verified:** `vite build` clean; `vite preview` of `/landing.html` in Chromium at 1200px and 390px (touch), light and dark: eight
cards in order, every link right, brand fonts loaded, no errors, no sideways scroll. **Couldn't be checked:** the real
www.baish.net until it deploys.

## The baish.net overview, in two parts; Lightreader's 24-hour times (2026-11-01, docs only, straight to `main`)

John (from the Refueller session) chose to split the overview (option C): the words as a text file a chat reads easily, and
a pictures-only PDF. With `baish.net` and its subdomains now allowed in the environment, the pictures come from the live
sites. **What (`design/overview/`):** `baish-net-overview.md`, every site (the hub, Backtimer, Clockmaker, Flowcharter,
Hindcaster, and now Lightreader and Refueller), "Under way" (Riverwatcher, Storykeeper), what the sites have in common
(including dark mode on every site), the principles, and five possible themes (Claude's, labelled). Flowcharter's and
Hindcaster's sections come from the October overview, the tracker and the live sites, as this session couldn't open their
repos. `baish-net-pictures-2026-11-01.pdf` (19 A4 pages, 5.7 MB, 30 figures): every site at 1440px and 390px with touch,
a dark-mode page, and the favicons and link-preview pictures fetched from the live sites. `capture.mjs` (seven sites, live
or five repos served locally, dark-mode set), `prep.py` (halves and strips; phone pictures at three-quarters size),
`build-pictures.py` (new: lays out `pictures.html`), `make.sh` (now writes the pictures PDF, and fetches icons and preview
pictures from the live sites with `LIVE=1`), `README.md` rewritten. The October PDF and `overview.html` removed (in git
history). `HOUSE-STYLE.md`: §1 and §16 describe the two parts; §15 adds Lightreader's 24-hour times ("06:48") as an agreed
exception beside Clockmaker's.

**Verified:** `LIVE=1 bash design/overview/make.sh` run end to end: 33 pictures, no page errors, no sideways scrolling,
brand fonts loaded on every one; the PDF has no page that spills over, no missing picture, all fonts loaded; every page
looked at. Captions re-checked against the retaken pictures (Lightreader's "Now" time corrected to 14:29). **Not checked:**
the local mode of `make.sh` (it now builds five repos; only the live mode was run).

## The overview checked against Flowcharter's and Hindcaster's repos (2026-11-01, docs only, straight to `main`)

With both repos now in the session, their sections of `design/overview/baish-net-overview.md` were checked against
their notes, `index.html` and code (titles, colours, features, status). All correct; two additions: Full screen is
offered on tablets too (Flowcharter), and "Compared with a year ago" can be moved to the top of the page, remembered on
the device (Hindcaster). The "How to read this" note no longer says their repos couldn't be opened. `HOUSE-STYLE.md` and
`SEO-HANDOVER.md` re-copied to both (Flowcharter `58d442e`, Hindcaster `9053131`). The pictures PDF is unchanged.

## House style §10: tidy branches as you go (2026-11-01, docs only, straight to `main`)

John asked for a check of unmerged branches across all the repos, then agreed the usual practice: delete a branch as
soon as it's merged; keep unmerged ones only for work worth returning to, noted in the project's notes; tag dead
unmerged work before deleting. Added to §10's git safety, with two findings from the check: cloud copies are often
shallow, which makes merged branches look unmerged; and cloud sessions can't delete branches or push tags (GitHub
refused both with 403), so sessions list the branches for John to delete. Re-copied to Flowcharter, Hindcaster,
Lightreader, Refueller and Riverwatcher. No app code changed.

## "Delete merged branches" workflow (2026-11-01, straight to `main`)

A "Delete merged branches" workflow (`.github/workflows/tidy-branches.yml`, Run workflow only, nothing scheduled): deletes only branches fully merged into `main`, never `main`, and only if a branch hasn't moved since it was checked; "Only list" (ticked by default) changes nothing; named unmerged branches can be added, each kept as an `archive/<name>` tag first. Added because cloud sessions can't delete branches (John: automate it, with no danger to the websites; the sites build from `main`, and deletions made by the job start no other workflows). Tested against a pretend GitHub here: the trial changed nothing; the real run deleted the merged branch and the named one (kept as a tag), and refused `main`. House style §10 now says every repo has it; re-copied to the other tools.

## House style §10: sessions run "Delete merged branches" themselves (2026-11-01, docs only, straight to `main`)

John: a session should delete merged branches itself. Found in the Refueller session: a cloud session can't delete a branch directly,
but it can start the "Delete merged branches" workflow with the GitHub tools (done there: a trial run, then the real run, deleting
`feature-sort` and `sort-mockups`). §10 no longer asks sessions to list branches for John; after a merge they run the workflow
themselves, trial run first, check the branches are gone and note it in the log; an unmerged branch is named only when John says it's
dead. To be re-copied to the other repos.

## House style §2: reviewing dark mode colours (2026-11-05, docs only, straight to `main`)

From the tracker (`JohnBaish/baish.net-directory`), where John chose option D (a colour for each group) to
make its dark mode more colourful: §2 now has "Reviewing dark mode colours", the way to mock up and choose
options, for the other tools' coming dark-mode reviews (Storykeeper, Lightreader, Hindcaster, Refueller,
Riverwatcher). No app code changed; not yet re-copied to the other repos.

## The clock face fits a phone held sideways — LIVE (2026-11-09, branch `claude/bold-rubin-n8utv4`, merged the same day)

From a check of every site on a sideways iPhone (John: make the fixes and merge each without asking): on an iPhone held sideways
(844×390) the clock face was 756×607, so the whole clock couldn't be seen at once. On a screen less than 500px tall, `global.css` sets
`--face-max-h` (the screen's height less 24px) and `ClockFace.tsx` caps the face's width with it, keeping its shape: now 456×366 at
844×390 and 369×296 at 667×320. Upright phones (302×242) and computers (760×610) unchanged; Copy image sizes the picture from the drawing
itself, so it's unaffected. Checked: build, `npm run check` (12), the Clock screen in Chromium at those sizes, no errors.

## House style and fresh look: a phone held sideways (2026-11-09, docs only, straight to `main`)

John asked whether the fresh-look reviews had checked a phone held sideways (Storykeeper's holiday map went wrong that way on
November 8th). They hadn't: only 1200×860 and 390×844. A check of every site sideways found Refueller's boxes at 15px (iPhone zooms),
Storykeeper's tree catching the swipe and its maps taller than the screen, Flowcharter's tall charts with no Full screen, and charts
and the clock face slightly too tall; all fixed and live the same day. At John's request the review now does every pass at three sizes
(adding 844×390 with touch, and a look at 667×320) and measures what goes wrong sideways (`.claude/skills/fresh-look/SKILL.md`, the
report template's line); HOUSE-STYLE §6 gains "A phone held sideways" (short screens are `max-height: 500px`; keep the top small; cap
charts and maps by width with `--ar`; draggable things shorter than the screen; 16px boxes), and §10 and §11 check at the third size.
Re-copied to the other repos.

## Roadteller added to the baish.net landing page (2026-11-11, branch `landing-roadteller`, merged with the redesign below)

John (from the Roadteller session, `JohnBaish/roadteller`, live at `https://roadteller.baish.net/`): a ninth card, after
Riverwatcher and before John's Blog (tools alphabetical): **Roadteller**, "Collisions on nearby roads, compared with traffic
levels." (its link-preview line). The hub's search description, John's choice: "Free browser tools by John Baish: radio
clocks, backtiming, flowcharts, weather, daylight, fuel prices, river levels and road collisions." (137 characters; naming
road collisions in the old wording came to 165). Head comment: nine links, the Roadteller repo. `SEO-HANDOVER.md`:
Roadteller's column, the hub's new description, items 11 and 12. **Kept on the branch at John's request**: more work on
baish.net is to come before it's merged. **Verified:** `vite build`; `/landing.html` in Chromium at 1200px, 390px and
844×390 with touch, light and dark: nine cards in order, the link right, no errors, no sideways scroll.

## baish.net redesigned: three coloured panels — LIVE (2026-11-11, branch `claude/practical-tesla-vyyqcj`, merged the same day)

John asked for a redesign now that Roadteller and Nightreader are joining. Options A to E shown as a
private page (https://claude.ai/artifact/2hmiqdNV7YHTuPvp3K3fdK); he chose **E**. `landing-roadteller`
(the Roadteller card, `SEO-HANDOVER.md` and its log entry) was merged into this branch first.
- `landing.html`: three panels, "The sky and weather" (Lightreader, Nightreader, Hindcaster), "Near
  you" (Refueller, Roadteller, Riverwatcher), "Producing and planning" (Backtimer, Clockmaker,
  Flowcharter), in John's order, each heading in its own colour (night blue, green, terracotta; dark
  versions under `@media screen`). Computer (more than 1,000px): three columns, headings centred,
  each site with the drawing from its link-preview picture (`public/hub/*.webp`, 192px, cropped from
  each site's `og-*.png` at 86,85 to 546,545, 1 to 4 KB each). Below 1,000px (smaller computers,
  tablets, phones held sideways) the sites' own small icons, inline, instead; below 720px one column
  with headings left-aligned (John agreed Claude's recommendation). Pictures hidden on smaller screens
  aren't downloaded (`loading="lazy"`).
- John's Blog is now the footer: "Also available: John's Blog, daily entries from 2006 to 2010, kept
  for nostalgia." No extra line under "baish.net" (John).
- **NEW tags** (John's rule): shown for three weeks from the day a site goes on baish.net, never more
  than three at once, the oldest dropping first. `src/lib/newTags.ts` (`newSites`, `ukToday`), run by
  `src/landing.ts` from each row's `data-launched`; a check in `npm run check`. Only sites from now on
  carry a date (Roadteller November 10th, Nightreader November 11th, as John set for this exercise);
  earlier sites carry none, so Refueller and Riverwatcher aren't marked though they joined within
  three weeks. Without JavaScript, no tags.
- Search description: "planets" added to John's Roadteller wording ("…weather, daylight, planets, fuel
  prices, river levels and road collisions.", 146 characters); John agreed.

**Verified:** `npm run check` (13), lint (the two known warnings), build; Chromium against `vite
preview` at 1200px, 900px, 844 by 390, 390px and 320px (the last four with touch), light and dark: nine
sites, no sideways scrolling, no errors, both fonts; NEW on Nightreader and Roadteller today, only
Nightreader on December 1st, none on December 2nd. **Couldn't be checked:** www.baish.net itself (only
served there by `middleware.ts`), a real phone.

**Merged to `main` (2026-11-11)** at John's word (fast-forward; checks 13 and build first). John: Nightreader
may go public now; the NEW dates stay November 10th and 11th, so the two tags drop off in the right order.
Still for John: check www.baish.net, and in Search Console ask Google to look at www.baish.net again.

**The overview's pictures remade (2026-11-11, docs only, straight to `main`):** `design/overview/` now photographs Roadteller
(RG14, West Berkshire, a first visit, phone, dark) and Nightreader (RG4, a first visit, phone, dark) too (`capture.mjs`,
`prep.py`, `make.sh`, `build-pictures.py`), and the redesigned hub. `baish-net-pictures-2026-11-11.pdf` (30 A4 pages, 45
figures, from the live sites at about 11.30am) replaces the November 2nd PDF. Every caption naming a time or figure checked
against its new picture. **Verified:** no page errors, no sideways scrolling, brand fonts loaded in every picture; the PDF has
no page that spills over, no missing picture, all fonts loaded; every page looked at. Not run: `make.sh`'s local mode.

## baish.net: new pictures for Backtimer and Clockmaker — LIVE (2026-11-11, branch `claude/practical-tesla-vyyqcj`, merged the same day)

John found the two clock pictures on the redesigned hub not as good as they could be: they were fine-line clock dials
cut from the link-preview pictures, busy (Backtimer) or faint (Clockmaker), unlike the other seven sites' bold
shapes, and alike. After three rounds of drawings on the live page (light and dark) he chose: Clockmaker, a clock
wheel of segments in its own category colours (option C); Backtimer, a clock at 10:10 with an ink dot at 12 and a
terracotta arrow running backwards from it to :35, the rest of the hour a faint line (option H). Sources in
`design/hub-pictures/` (with how to remake them); `public/hub/backtimer.webp` and `clockmaker.webp` replaced.
The small icons shown below 1,000px wide are unchanged. **Checked:** build, `npm run check` (13); the built page at
1200px, light and dark: no errors, no sideways scrolling.

**Then (same day):** John asked for a faint ring round Clockmaker's wheel, as Backtimer's, tried at full, 75% and 50%
width; he chose 75% (4.5px, ink at 40%, its inside edge on the wheel). Both new pictures also given the thin cream rim the
other seven have (a 92px dial on a cream square), which they'd lacked. Rebuilt and checked as above.

**Decided (same day):** on phones and screens under 1,000px the two sites keep their own tab icons, like the
other seven. John looked at a mock-up with the new drawings shrunk into their place and chose to leave them.

## The overview gains the two private sites (2026-11-12, docs only, straight to `main`)

At John's word (Debs now has Tenniserver, so nothing needs keeping secret): Tenniserver and Motoracer added to
`design/overview/`. `baish-net-overview.md`: a "The private sites" section (what they share, then each site: purpose, what it
covers and does, its three looks, how it's built, where it stands), lines in "How to read this", "At a glance" and "What the
sites have in common", and theme 6 (Claude's). Pictures: `capture-private.mjs` (new) photographs both from local builds, always,
as they're behind Cloudflare Access (Tenniserver's 10am update, Motoracer's of 5.50pm on November 11th; a first visit's spoiler
question, then "No, show both"); `make.sh` builds and serves them on ports 4309 and 4310 even with `LIVE=1`; `prep.py` and
`build-pictures.py` add seven pages after the icons page (three for Tenniserver, four for Motoracer, each with its six looks and
icons), and the cover lists both. `baish-net-pictures-2026-11-12.pdf` (37 pages, 62 figures) replaces the November 11th PDF.
**How it was made:** this session's environment doesn't allow `baish.net`, so the public sites weren't retaken: the PDF is the
November 11th PDF's pages 2 to 30 (unchanged, figure numbers checked identical) with a new cover and the seven new pages
(README says so). **Verified:** 27 pictures, no page errors, no sideways scrolling, every site's fonts loaded; the new pages and
cover with no overflow and all fonts loaded; every new page looked at, every caption checked against its picture. Not run: a full
`make.sh` (needs `baish.net` allowed).


## Dark mode a step darker, to match the other tools — LIVE (2026-11-14, branch `dark-step`, merged the same day)

After the dark colour review of Riverwatcher, Lightreader, Refueller and Hindcaster (house style §2, options 5 and 7), John agreed
the other sites follow suit so they all match. `global.css`, one block at the end, dark mode on screen only: the page `#24211e`
(was `#2a2723`) and cards lifted with a shadow. Covers Clockmaker, the standalone Backtimer and the baish.net page (`landing.ts`
imports the same file). Light mode, printing and Copy image unchanged (Copy image already uses fixed light colours).
**Verified:** `tsc -b`, lint, `npm run check` (13), build; Chromium, the Guide, Library, Clock, Week, standalone Backtimer and the
baish.net page at 1200px, 390px and 844×390 with touch, light and dark: dark page `#24211e`, light unchanged, no errors, no
sideways scroll. **Couldn't check:** a real phone or Mac.

## House style §2: the darker dark mode and colour by state (2026-11-14, docs only, straight to `main`)

After the dark colour review (options 5 and 7, now live on every site), §2 records the new page colour
`#24211e`, the card shadow, raised panels `#403b35` with `#ea9862` accents, and the rule for coloured
state edges. Re-copied to Riverwatcher, Lightreader, Refueller, Hindcaster and Flowcharter.

## House style §17: sharing a picture (2026-11-17, docs only, straight to `main`)

After testing what apps do with a shared picture (iPhone: WhatsApp, Gmail, Messages; Android: WhatsApp, Gmail; the test
page and results are in Lightreader's notes), John agreed: every Share button sends a sentence (agreed with him as part of
each tool's design), a link to the same place sent separately, and a title; no "today" or "yesterday"; a full postcode cut
to its first half. New §17, and a line in §16 step 9. Built in Lightreader (live) and Nightreader, Hindcaster,
Riverwatcher, Refueller and Roadteller (on branches, for John to try site by site). No app code here.

## Rainfaller added to the baish.net page (2026-11-17, branch `landing-rainfaller`, not merged)

John (from the Rainfaller session, `JohnBaish/rainfaller`, live at `https://rainfaller.baish.net/`): a tenth site, after
Hindcaster in "The sky and weather": **Rainfaller**, "How much rain has fallen nearby, so far today?" (its tagline), picture
`public/hub/rainfaller.webp` cropped from its link-preview picture as the others are, NEW from November 17th (so three tags:
Nightreader, Roadteller, Rainfaller). That column now has four sites, so John chose option C from mock-ups: the panels end
together (`align-items: stretch`, rows `flex: 1`), and above 1,000px a four-site panel (`.hub-four`) has tighter rows and
78px pictures. The search description gains "rainfall" (156 characters). Head comment updated.
**Verified:** checks (13), build; `/landing.html` in Chromium at 1200px, 900px, 844×390 and 390px (the last three with
touch), light and dark: ten sites, panels end level on a computer, three NEW tags, no errors, no sideways scroll.

**Merged to `main` (2026-11-17)** at John's word (after he looked at the branch preview); checks and build clean first.
Checked live: www.baish.net lists Rainfaller with its picture (200). `landing-rainfaller` deleted with the "Delete merged
branches" workflow (trial run, then the real run).

## House style: the "Delete merged branches" job listed for new tools (2026-11-17, docs only, straight to `main`)

Rainfaller's fresh look found it had no `tidy-branches.yml` (it had been started without it). At John's request, so new
tools get it: §1's table lists `.github/workflows/tidy-branches.yml` (copy into every project in its first thread), §16's
first-thread prompt copies it, §10 says so, and the fresh-look review now checks the house-style files are there. The
workflow was copied into Rainfaller the same day. The other six tools already have it (checked); `riverwatcher-data` and
`hindcaster-canada` haven't, and the private repos weren't checked. Re-copied to Rainfaller and Hindcaster; the other tools
get it with their next re-copy. No app code changed.

## Trainchecker added to the baish.net page — LIVE (2026-11-18, branch `claude/laughing-hawking-8d2b6w`, merged 2026-11-21)

John (from the Trainchecker session, `JohnBaish/trainchecker`, stage 5): an eleventh site in "Near you" (John's
choice of panel), second, so the column reads Refueller, Trainchecker, Roadteller, Riverwatcher (John, the same day):
**Trainchecker**, "Are the trains OK? (With gentle, natural answers.)" (John's line, chosen from a second mock-up
over the tagline), picture `public/hub/trainchecker.webp` cropped from its link-preview picture at (86, 85)
to (546, 545) as the others are, small icon its favicon, NEW from November 18th. "Near you" now has four sites, so it
takes `.hub-four` like "The sky and weather". With four NEW dates, the rule of three drops Roadteller's tag (the
oldest) a day before its three weeks end. The search description, John's choice: "Free browser tools by John Baish:
radio clocks, backtiming, flowcharts, weather, rainfall, daylight, planets, fuel prices, rivers, roads and trains."
(148 characters). Head comment updated. `SEO-HANDOVER.md`: Trainchecker's column, the hub's new description, a note.

**Verified:** checks (13), build; `/landing.html` in Chromium at 1200px, 900px, 844×390 and 390px (the last three
with touch), light and dark: 11 sites, panels end level on a computer, NEW on Nightreader, Rainfaller and
Trainchecker, no errors, no sideways scroll. **Before merging:** trainchecker.baish.net must exist (John adds the
domain in Vercel and the DNS record), or the card links nowhere; set `data-launched` to the day it actually goes on.

**Roadteller's NEW tag removed (2026-11-21, same branch):** at John's request, Roadteller's `data-launched` date taken
off in `landing.html`, so it's never marked NEW again (the rule of three had already dropped it). NEW now shows on
Nightreader, Rainfaller and Trainchecker. Checked: `npm run check` (13), build; `/landing.html` in Chromium at 1200px
and 390px with touch: those three tags only, no errors, no sideways scroll. Screenshots sent to John before merging.

## House style §7: a Home Screen icon and short name for every tool (2026-11-27, docs only, straight to `main`)

From Trainchecker (live there the same day): iPhones ignore an SVG favicon for "Add to Home Screen" and offer the
whole search title as the name. §7 now asks every tool for a 180×180 `apple-touch-icon.png` and an
`apple-mobile-web-app-title`, with how to draw and show the options; §16 step 8 names the Home Screen icon. Clockmaker,
Backtimer, the baish.net page and the other tools don't have one yet. Re-copied to Trainchecker.

## November 27th 2026: a Home Screen icon, short name and manifest; live (`main`; Claude Code)

Clockmaker, Backtimer and the baish.net page each get a Home Screen icon (`public/apple-touch-icon-*.png`, from `design/home-icons/`, John's choices; Backtimer at ten to two), a short name and a manifest (`public/manifest-*.webmanifest`, start "/"), so "Add to Home Screen" on an iPhone offers "Clockmaker", "Backtimer" or "baish.net" and opens the front page. Tried first on Trainchecker, where the name line alone didn't work on John's iPhone and the manifest did. Checks and build clean. Not checked: a real iPhone.

## November 30th 2026: House style §5: fold arrows (docs only, straight to `main`; Claude Code)

From Riverwatcher (John): every fold's arrow says what it does: pointing down, a fold you can open; pointing up, open, tap
to close. Agree the arrow per site; the chevron used by Trainchecker and Riverwatcher is the starting point. New
"Folds" paragraph in §5. Re-copied to Riverwatcher; the other tools get it with their next re-copy. No app code changed.

## December 5th 2026: a `/pace` command for John's weekly Claude usage (`main`; Claude chat)

Not part of any website. `.claude/skills/pace/` (SKILL.md plus `pace.mjs`): John types `/pace 41` with the
percentage of his weekly limit used, and gets the target for the current UK time from his plan (reset Wednesday
14:00, only 06:00 to 22:00 counts, 112 active hours, flat overnight), the difference in points and in active hours,
and what's left. Lives here because every Code session John opens includes this repo; a pointer near the top of this
file covers the iPhone app, where repo skills may not show as slash commands. Script checked against nine figures
from John's "Weekly usage targets" table (Thursday 06:00 7%, Saturday 07:00 37%, Tuesday 13:00 85%, etc.), all
matching. Not checked: `/pace` in the desktop Code tab and on the iPhone. Merged straight to `main` at John's request,
since that's the only way to try it; no app code changed, so nothing visible on the sites.

**Same day, at John's request:** the reply is now two lines in whole numbers. The second line gives
the points more or less than the target and the time the plan was, or will be, at John's figure
("8 points less than the target: where the plan had you yesterday at 2.30pm"), to the nearest
quarter of an hour. The "active hours in hand" figure was dropped (it measured the plan's
timetable, not Claude usage), as was the "% left" line. The script now writes the reply itself.
Checked: targets still match the table; less, more, on target, overnight, Wednesday either side of
the reset, and bad input.

**Then (same day):** one paragraph, John's wording: "**Saturday 08:12.** Target now: 38%. You've used 30%,
eight points less than the target, which is where the plan had you yesterday at 3.30pm." Points follow the
number rule (one to nine as words). Checked: less, more, on target, one point, 18 points, before the reset.
**Then:** the time at the start in house style too ("**Saturday 8.12am.**"; "midday", "midnight").

## December 15th 2026: House style §17: WhatsApp's contact shortcuts drop the sentence (docs only, straight to `main`; Claude Code)

Found by John sharing Trainchecker's new "Share this train" picture: on an iPhone, the WhatsApp contacts along the top of
the share sheet send only the picture and link; the WhatsApp app icon keeps the sentence. Added to §17's test findings so
it isn't chased as a bug. No app code changed. Re-copied to Trainchecker; the other tools get it with their next re-copy.

## December 17th 2026: the Home Screen version shares instead of printing; live (branch `claude/charming-carson-oz9z09`, merged the same day; Claude Code)

From Lightreader (John): a Home Screen app has no printing, so every Print button did nothing there. John agreed, and
said to merge when happy: in the Home Screen version only (`isHomeScreenApp()`, new `src/lib/homeScreen.ts`:
`display-mode: standalone` or Safari's `navigator.standalone`), (1) on Clock and List, Print is hidden and "Copy image"
becomes "Share image", which opens the phone's share sheet (it can print, save or send the picture); (4) on Backtimer
(standalone and Clockmaker's tab), Print becomes "Share list", a new picture of the list (`shareBacktimerImage()` in
`exportImage.ts`: "Backtimer · out at 29:30", then Starts, Item, Dur in the order on screen, a start in the hour
before in the accent colour); (5) the Guide's Print is hidden. `deliver()` shares when given words and in the Home
Screen version, else copies or downloads as before. Words (drafts for John): "The Example clock (10:00), from
Clockmaker." / "The Example clock as a list (10:00), from Clockmaker.", title "Clockmaker: Example", link
clockmaker.baish.net; "A list backtimed to 29:30, from Backtimer.", title "Backtimer", link backtimer.baish.net. The
clock's fonts are fetched ahead in the Home Screen version, so the share sheet opens soon after the tap (a phone
only allows it then). Safari and computers unchanged. **Verified:** tsc, lint (one more warning of the known kind,
for the new share icon in `icons.tsx`), checks (13), build; Chromium at 390px with touch, the Home Screen mode faked
and the share sheet replaced by a recorder: Clock, List and Backtimer (standalone and tab) share their pictures and
words, no Print anywhere; Safari mode and 1200px unchanged; no errors, no sideways scroll. **Couldn't check:** a real
iPhone.

Then the branch was deleted with "Delete merged branches" (trial run first, then the real run), along with the merged `claude/friendly-cannon-t2wqin` (December 5th); `main` is the only branch.
