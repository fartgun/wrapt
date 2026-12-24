# Roadmap

Planned work for Wrapt, roughly in priority order. Tick things off here as they're done.

## Next up
- [ ] **Google place details setup**: walk Griffin through making a Google Cloud account + Places API key (restrict the key to the site's domain), then test the Settings key box. Code is already in `places.js` (`googleDetails`), capped per day.
- [ ] **Spoken turn-by-turn directions** (voice guidance), with an on/off switch in Settings.
- [ ] **Installed Android app** (Trusted Web Activity via PWABuilder/Bubblewrap) for the Play Store.
- [ ] **Show up in the Domino's driver app** as a navigation option: needs the Android app to handle `geo:`, `google.navigation:` and maps links. A website alone can't do this.

## Griffin's testing checklist (fix anything he reports)
Phone, in each style:
- Map Select arrows stay still; Auto / Light-Day / Dark-Night work
- Search: address, postcode, business, house name + postcode
- Tap a place: card shows hours, distance, contact; Directions works
- Route preview: alternative routes, mode times, START, X to end
- Driving: arrow follows smoothly, reroutes when off route, speed limit sign shows
- Camera alert banner + beep, and turning it off in Settings works
- Set Home and Work, then tap them in search
- Map Details tiles all toggle their layers
- Rotating the phone / opening the keyboard doesn't break layout
- Installed to home screen: full screen, Wrapt icon and name

PC:
- No location request on load
- Category chips toggle; empty-map click clears them
- Right-click menu closes when panning
- Directions preview with times only (no START)
- Rotation feels calm

## Later
- Possible mobile cameras outside Wales: the Scotland fetcher is written (Police Scotland gives a position for every site) but has only been tested on made-up pages, so check its first real run of the cams workflow. Checked December 2026, none of these can be added as they are:
  - No mobile site list found: Cheshire (fixed cameras only), West Mercia incl. Shropshire (fixed only), Lancashire, Staffordshire, Lincolnshire
  - Road names only, no positions, so a site could be miles out: Merseyside (90 sites), West Yorkshire, Avon and Somerset, Gloucestershire, Devon and Cornwall, Dorset, North Yorkshire, Northern Ireland
  - Greater Manchester: open data, but from 2014
  - Worth another look: West Midlands (names a side road for many sites, so junctions could be looked up), Kent (has a map, positions not confirmed), Ireland (Garda zones as a KMZ file, stretches of road rather than points)
- Live traffic layer (needs a paid traffic feed, e.g. TomTom or HERE)
- Android Auto and Apple CarPlay (native app + Google/Apple navigation approval)
- More map styles: countries (France, USA, Germany) and more game-inspired styles
- Lane guidance at junctions and roundabouts
- Better hard-address lookup (paid UK address data, like PostTag uses)
- Optional: rename the GitHub repo to `wrapt` (Griffin does this in GitHub Settings; Pages URL becomes fartgun.github.io/wrapt/)

## Done
- Stops: changing destination keeps your stops (X still clears them); right-click / long press with a route set offers Add stop here and Change destination. Fixed the stop search list (squashed distance text, see-through in GTA VI).
- Losing signal: pressing START downloads the map and speed limits (with traffic lights) along the whole route. The app itself, the map engine and every map area you've seen are saved on the phone, so it opens and draws with no data. With no signal a "No signal" banner shows, reroutes wait instead of failing every few seconds, and happen the moment signal is back. Needs a real drive check (try airplane mode mid-route).
- Possible mobile camera warnings (Settings, off by default): amber banner, single beep and spoken warning near GoSafe mobile camera van sites in Wales. Site list refreshed weekly and on the 1st by the cams workflow. Needs a real drive check (A548 Prestatyn Road, A547 Rhuddlan).
- Saved places: a blip saved on a business or map feature stays linked to it (OSM id, Google place id when a key is set) with a saved copy of its name, type, hours, phone and address. Opening it checks the live map: shows current hours, notices renames, follows small moves, and falls back to the saved copy if the place is deleted. Open/closed badge on linked blips (worked out on the phone), styled for every map style. Needs a real check on a few Prestatyn businesses.
- New game style: Pixel Quest (Day / Night / Auto at sunset), an original 16-bit RPG overworld look with Jersey 10 pixel font, square pixel badges, RPG menu panels, quest gem waypoint, chiptune sounds. More theme ideas: Night Drive (synthwave), Blueprint, Paper Atlas, Winter, High Contrast Night, plus the country styles above.
- Quiet map while navigating: only fuel, car parks, hospitals, stations and big landmarks show (Settings switch, on by default). Fixed bus stops showing with Public transport off. Needs a real drive check.
- Google-style turn arrows drawn on the road at the next manoeuvre (every turn when previewing a route and zoomed in), and bubbles naming the next two roads while navigating, with a traffic light icon where OSM has signals at the junction and a roundabout icon with the exit number. Styled per map style (UK Roads as little road signs, GTA VI as game panels). Needs a real drive check.
- While navigating, the route line starts at the arrow and the part you've driven becomes a faded trail (every style), which stays after a reroute. Also fixed reroutes wrongly showing "Routing server slow". Needs a real drive check.
- Driving routes prefer main (A/B) roads over country lanes unless the main road is much slower; the lanes route stays as an alternative (labelled in the route chips). Reroutes while driving pick the same way. Needs a real drive check (Rhuddlan to Prestatyn).
- Extra stops on routes (colour per leg, blending between the style's two route colours), GTA VI pink waypoint, blip colour picker, cyan GTA VI Home
- README rewritten for Wrapt; smoke test (`tests/smoke.mjs`, phone + PC in every style) runs on GitHub after each push
- Rename to Wrapt + new icon, app-feel tweaks, CLAUDE.md
- Alternative routes (up to 3) in route preview, phone and PC
- Settings menu: camera alerts + sound, speed limit sign, crosshair, sounds, Google key
- Speed cameras: all GB/Ireland incl. average speed (weekly GitHub job), UK sign 880 icon, approach warnings
- Global 3D buildings (Overture Maps)
- Place cards in every style (hours, contact, photos, hygiene rating), Map Details sheet
- Drive / cycle / walk with times; route preview then START on phone
- Voice search; phone search sheet with Home / Work / Saved / Nearby
- Named-house search (house name + postcode)
