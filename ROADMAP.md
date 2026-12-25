# Roadmap

Planned work for Wrapt, roughly in priority order. Tick things off here as they're done.

## Next up
- [ ] **Real drive checks** (see the list below): most of what's under Done has only been tested on simulated drives.

## Needs a real drive
Simulated drives and the smoke test pass; these depend on a real phone, car and road.
- Voice: loud and clear enough over the car, right voice picked, each turn said early enough
- The instruction now stays up until you reach the junction (it used to change about 25 m before)
- Arrow and map: smooth on real GPS, faces the right way at lights with the phone in a magnetic mount
- Round trips and several stops: "Stop reached" at the right moment, straight on to the next one
- Reroutes: miss a turn on purpose; sit in a big car park (it should ask once, not over and over)
- Speed limit sign changes at the right spot (Rhuddlan to Dyserth, 20 to 60)
- Camera warnings: fixed ones, coming back past the same one later, and possible mobile sites (A548 Prestatyn Road, A547 Rhuddlan)
- Losing signal: airplane mode mid-route, then miss a turn, then signal back
- Main roads choice (Rhuddlan to Prestatyn), quiet map, road bubbles and turn arrows
- Battery: percent used and how warm the phone gets on a normal shift, compared with before
- Phone on its side while driving
- Lane arrows: Queensferry, or the A483 roundabouts in Chester (nothing shows around Rhyl and Rhuddlan, lanes aren't mapped there yet)
- Live traffic with a real TomTom key: colours match the road, each direction on its own (left) side, queues easy to see on your own route
- New styles (Winter, Night Drive, USA Roads, Germany, High Contrast, France, Paper Atlas, Blueprint): easy to read in daylight and at night, sounds and voices suit them
- Saved places on a few Prestatyn businesses

## Tried, can't do
- **Domino's driver app**: tested 14 Dec with a full Android build that handles `geo:`, `google.navigation:` and maps links. Domino's only lists its own fixed set of apps, so only Domino's can add Wrapt. Links from other apps still open in Wrapt.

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
- Possible mobile cameras outside Wales: `tools/fetch_mobile_cams.py` takes one function per area. Checked December 2026, none of these can be added as they are:
  - Scotland is the best candidate: safetycameras.gov.scot has a page per site with its position. A fetcher was tried on GitHub and couldn't find the list of pages: the camera front page is a scripted map with no links, /sitemap/ is gone, and another page answered 403 (maybe the site refusing scripts). Try again once the site can be opened from Claude's environment (last attempt: commit 3adb34d)
  - No mobile site list found: Cheshire (fixed cameras only), West Mercia incl. Shropshire (fixed only), Lancashire, Staffordshire, Lincolnshire
  - Road names only, no positions, so a site could be miles out: Merseyside (90 sites), West Yorkshire, Avon and Somerset, Gloucestershire, Devon and Cornwall, Dorset, North Yorkshire, Northern Ireland
  - Greater Manchester: open data, but from 2014
  - Worth another look: West Midlands (names a side road for many sites, so junctions could be looked up), Kent (has a map, positions not confirmed), Ireland (Garda zones as a KMZ file, stretches of road rather than points)
- Android Auto and Apple CarPlay (native app + Google/Apple navigation approval)
- Play Store release of the Android app (needs a paid developer account, a proper signing key and 12 testers for 14 days). Griffin uses the test APK for now.
- Better hard-address lookup (paid UK address data, like PostTag uses)

## Done
- Four more map styles: High Contrast (black map for night driving, bigger text, wider roads), France, Paper Atlas and Blueprint.
- Test and bug-fix pass (Dec 2026), with simulated drives on real routes: trips back to where you started no longer "arrive" before setting off; a stop on a dead end isn't skipped; START appears when the destination was picked before GPS locked on; ended routes don't come back; a camera warns again when you pass it later; distances to turns follow the road; the map isn't redrawn while parked and no longer rebuilds itself mid-drive; opens quickly on weak signal; phone on its side fixed.
- Spoken turn-by-turn directions, with a switch and voice choice in Settings and a mute button while driving
- Android app for Griffin's own phone (full screen, in `android/`, built by GitHub Actions as a test release), which opens map links from other apps
- Google place details: key made and working (pasted in Settings on each device, capped per day)
- Navigation preferences (avoid tolls, motorways, ferries, unpaved roads, back lanes) and optional TomTom road closures
- Lane guidance: a row of lane arrows under the turn card while driving, in every style (Settings switch, on by default). Lanes come from OpenStreetMap, so it only shows where they're mapped: good around Chester, Queensferry and Llandudno Junction, none yet in Rhyl, Rhuddlan, St Asaph, Bodelwyddan or Abergele. Says nothing when it can't be sure which lane is right.
- Live traffic (optional, free TomTom key in Settings, Live Traffic in Map Details): slow, heavy, queuing and closed roads coloured per map style, each side of the road on its own, drawn over your route. Clear roads are green except while driving. Refreshes every 3 minutes, stops at 90,000 tiles a month per device (free tier is 200,000). Built from TomTom's docs with made-up traffic.
- Four new map styles: Winter and Night Drive (game styles, day/night with Auto), USA Roads and Germany (country styles with their own road signs, town signs and lettering).
- Stops: changing destination keeps your stops (X still clears them); right-click / long press with a route set offers Add stop here and Change destination. Fixed the stop search list (squashed distance text, see-through in GTA VI).
- Losing signal: pressing START downloads the map and speed limits (with traffic lights) along the whole route. The app itself, the map engine and every map area you've seen are saved on the phone, so it opens and draws with no data. With no signal a "No signal" banner shows, reroutes wait instead of failing every few seconds, and happen the moment signal is back. Needs a real drive check (try airplane mode mid-route).
- Possible mobile camera warnings (Settings, off by default): amber banner, single beep and spoken warning near GoSafe mobile camera van sites in Wales. Site list refreshed weekly and on the 1st by the cams workflow. Needs a real drive check (A548 Prestatyn Road, A547 Rhuddlan).
- Saved places: a blip saved on a business or map feature stays linked to it (OSM id, Google place id when a key is set) with a saved copy of its name, type, hours, phone and address. Opening it checks the live map: shows current hours, notices renames, follows small moves, and falls back to the saved copy if the place is deleted. Open/closed badge on linked blips (worked out on the phone), styled for every map style. Needs a real check on a few Prestatyn businesses.
- New game style: Pixel Quest (Day / Night / Auto at sunset), an original 16-bit RPG overworld look with Jersey 10 pixel font, square pixel badges, RPG menu panels, quest gem waypoint, chiptune sounds.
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
