# Wrapt (repo: fartgun/wrapt)

Navigation web app with "map skins": game-inspired (GTA VI style), UK road-sign and Standard (Google-like) maps.
Live at https://fartgun.github.io/wrapt/ (GitHub Pages, deploys automatically on push to `main`).
Owner: Griffin (Prestatyn, North Wales). Drives for Domino's, so phone navigation matters most.

## Product rules (don't break these)
- **Phone = navigation.** Route preview first, then START for turn-by-turn. Travel mode (drive/cycle/walk) is picked in the preview only.
- **PC = explorer only.** Routes can be previewed with times, never started. PC must not ask for location on load.
- Style families, in this order: Standard (Auto/Light/Dark, Auto follows device dark mode), High Contrast, UK Roads, USA Roads, Germany, France, then GTA VI, Pixel Quest, Night Drive (Sunset/Night) and Winter (these four Auto/Day/Night, Auto follows sunrise/sunset), then Paper Atlas and Blueprint. Grouped as Standard / Countries / Games / Drawn; more of each will be added.
- Everything in a style must match it: UK Roads uses UK road-sign look (Transport font, UK sign icons like the sign 880 speed camera); GTA VI uses Bebas Neue, pastel badge icons, cursor + sounds; Pixel Quest (ui `px`) uses Jersey 10, square pixel badges, navy RPG menu panels, chiptune sounds; USA Roads (ui `usa`) uses Overpass, green guide signs, interstate / US route shields, the SPEED LIMIT sign; Germany (ui `ger`) uses DINish, yellow / blue / white signs by road type, yellow town signs; Night Drive (ui `syn`) uses Exo 2, neon panels, a grid sea, synth sounds; Winter (ui `snow`) uses Nunito, snow-capped badges and turn board, bell sounds. Falling snow shows in Map Select only, never while driving. France (ui `fra`) uses Barlow, blue / green / white signs by road type, red and yellow road number tabs, red-edged town signs; High Contrast (ui `hc`, for night driving) uses Atkinson Hyperlegible Next, a black map, one yellow route, bigger text and wider roads; Paper Atlas (ui `paper`) uses Alegreya, cream panels with double ink rules, wax seal blips; Blueprint (ui `blue`) uses Wrapt Draft (cut-down Saira, renamed because "Saira" is a reserved name), white lines on squared blue paper. High Contrast, France, Paper Atlas and Blueprint are not game styles, so no crosshair or sounds.
- Crosshair cursor and map sounds exist only in game styles (themes with `game: true`; `isGame()` in app.js). Places are tappable in every style.
- Map Details = what's drawn on the map. Settings = behaviour (navigation preferences: avoid tolls/motorways/ferries/unpaved/back lanes, TomTom key for closures and traffic; camera alerts, possible mobile cameras, alert sound, spoken directions + voice, speed limit sign, lane guidance, crosshair, sounds, Google key).
- Griffin dislikes em dashes in UI text. Keep copy plain and British English.

## Files
- `index.html` - markup. Scripts load in order: maplibre (unpkg 4.7.1), pmtiles, `mapstyle.js`, `skins.js`, `app.js`, `gta.js`, `traffic.js`, `places.js`, `voice.js`, `lanes.js`. Bump the `?v=` numbers on every release.
- `mapstyle.js` - themes (`THEMES`), `makeStyle()`, POI icon glyphs (`GLYPH`, `BY_SUB`, `BY_CLASS`, `TINT`), Overture buildings source.
- `skins.js` + `skins.css` - the styles added after Pixel Quest (USA Roads, Germany, France, Night Drive, Winter, High Contrast, Paper Atlas, Blueprint): badges, blips, player, waypoint, cursor, road number signs, map textures, sounds, voice, panel looks. **To add a style:** theme + family in `mapstyle.js`, an entry in `VI_SKINS`, a CSS block, traffic colours in `COL` (`traffic.js`), the font in `fonts/` (web font + glyph folder, check it has Welsh ŵ ŷ) and in `sw.js`, and the lists in the smoke test. Anything a skin leaves out falls back to the standard look. Optional theme settings in `mapstyle.js`: `woodPattern`, `waterPattern`, `overPattern` (texture over the whole map; `ensureExtras` in app.js loads it because MapLibre never asks for missing background images), `bldLine` (building outlines), `textK` / `roadK` (bigger text / wider roads), `waterFont`, `placeUpper`, `c.roadHalo`.
- `app.js` - core: location, follow camera, routing (driving: FOSSGIS Valhalla in OSRM format, falls back to OSRM; cycle/walk: FOSSGIS OSRM; alternatives in preview), search (Photon + postcodes.io + Nominatim house names), PC directions panel, blips, picker. Debug handle: `window.__vimap`.
- `gta.js` - Web Audio sounds, crosshair cursor, phone selection card, place clicks.
- `places.js` - place cards (OSM via Nominatim/Overpass, optional Google Places), Map Details, Settings, speed cameras + alerts, voice search, phone search sheet (Home/Work/Saved/Nearby), app-feel bits.
- `traffic.js` - optional live traffic layer (TomTom key from Settings). Tiles go through a `wtraffic://` MapLibre protocol that counts, caps, caches and refreshes them; `places.js` calls `viTraffic.set()` from `applyDetails()`. Colours per style in `COL`.
- `voice.js` - spoken turn-by-turn (browser speech synthesis), per-style voice settings (`STYLE`), mute button while driving, `window.viSay`/`window.viVoice` for places.js.
- `lanes.js` - lane guidance row in the turn card (phone, driving only). Junction lanes come from the router's `intersections[].lanes`; Valhalla leaves out the lanes at roundabout entries, so those come from `turn:lanes` on the roads in `limTiles` (`tl`), matched to the exit's angle. Shows nothing when unsure: a wrong lane is worse than none. Colours use `currentColor`/`--lane`, so new styles work without extra rules.
- `style.css` - all styling. Theme tokens on `body[data-ui=std|uk|gta|px][data-mode=light|dark]` (newer styles in `skins.css`); `body.game` in game styles; `body.pc` / `body.phone` for layout.
- `sw.js` - service worker. App files network-first; map engine (unpkg) + web fonts cache-first; OpenFreeMap tiles cache-first in a capped cache (`wrapt-tiles-v1`) so seen areas work offline. Bump `CACHE` name (`vimap-vNN`) on every release. Offline handling lives in app.js (`setOffline`, `probe`, `corridor` downloads tiles + speed limits along the route on START).
- `fonts/` - hand-made SDF glyph PBFs (all 256 ranges must exist or MapLibre drops whole tiles). Generator: `tools/glyphs.py <font.ttf> "<Stack Name>" [raise]` (Jersey 10 was made with raise 3 so it centres in shields; needs freetype-py, numpy, scipy). DINish had no Welsh letters: its ŵ ŷ were added from its own w, y and circumflex.
- `cams-gb.json` - all GB/Ireland speed cameras, refreshed weekly by `.github/workflows/cams.yml` (`tools/fetch_cams.py`).
- `mobile-cams.json` - mobile camera sites (`p`: `[lon, lat, limit, name, council, area]`; `areas`: source, date and count for each area), refreshed by the same workflow weekly and on the 1st. `tools/fetch_mobile_cams.py` has one function per area in `SOURCES`; only Wales so far (the `pois` list on gosafe.org/camera-map). An area that fails keeps its old sites. Only add lists that give a position for every site; ROADMAP.md says which partnerships were checked. Settings names the areas in the file. Used by the opt-in "Possible mobile cameras" setting (off by default, phone only): warning banner names the site, and the sites are drawn on the map (layer `x-mobcams`, van icon `poi-mobile_camera-`, shown with Speed Cameras on in Map Details). Warnings follow the Settings switches only, not whether cameras are drawn.
- `ROADMAP.md` - planned work.
- `tests/` - Playwright smoke test (own `package.json`; `node_modules/` and `out/` are gitignored).

## Data sources (all free unless noted)
- Map tiles: OpenFreeMap (`https://tiles.openfreemap.org/planet`, OpenMapTiles schema).
- 3D buildings: Overture Maps PMTiles (release from `https://stac.overturemaps.org/catalog.json`), falls back to OSM buildings.
- Routing: driving uses `valhalla1.openstreetmap.de/route` (`format: 'osrm'`, `carRoute()` in app.js joins its split roundabout steps; data rebuilt daily, finds main-road alternatives OSRM misses). Cycle/walk and the driving fallback use `routing.openstreetmap.de/routed-car|routed-bike|routed-foot` (data about every 2 days). OSRM and Valhalla both obey access=destination/private. With stops, each leg is asked separately with alternatives and joined (`joinLegs`); "Best order" uses Valhalla `optimized_route`.
- Road closures (optional): TomTom Traffic Incidents (`api.tomtom.com/traffic/services/5/incidentDetails`, road closed only) with a free key pasted in Settings; sent to Valhalla as `exclude_locations`, drawn red/white on the map, cached 10 min per area, capped at 2,400 lookups a month (free tier 2,500). No free live closure feed covers Wales.
- Live traffic (optional): TomTom Orbis vector flow tiles v2 (`api.tomtom.com/maps/orbis/traffic/flow/vector/tile`, layer `Traffic flow`), same key as closures. Free tier 200,000 tiles a month per key, no card; the app stops at 90,000 per device. No key: no requests and no Live Traffic tile in Map Details.
- Search: Photon (komoot), postcodes.io, Nominatim (max 1 request/second, only for house-name lookups and place details).
- Overpass: several mirrors in `OVERPASS` (app.js); some are often down, the app remembers the last one that worked.
- Mobile speed camera sites: GoSafe (Wales) camera map. No English or Scottish sites yet.
- Google Places (optional, paid beyond free tier): user pastes a key in Settings; capped per day.

## Testing
- Smoke test: `tests/smoke.mjs` (run `cd tests && npm install && npx playwright install chromium && npm run smoke`). Loads phone + PC in all 17 style variants with outside servers mocked; checks JS/console errors, map loads, layout rules, PC never asks for location, all glyph ranges exist. `LIVE=1` uses the real network. Runs in GitHub Actions on every push (`.github/workflows/smoke.yml`). In Claude's cloud container set `CHROMIUM_PATH=/opt/pw-browsers/chromium`.
- Add a check to the smoke test when adding a product rule that can break silently.
- Following the route: use `geo(R)` (metres along the route, where each step is) and `projectOnRoute()` (current leg only), never "nearest point on the whole line" or straight-line distance: a trip out and back uses the same road twice.
- Battery: the frame loop must draw nothing while parked (`still()`), and the mini map only runs when it's visible (`miniOn`). The "drives" smoke check counts redraws.
- On its side a phone has little height: the turn panel with lanes on it must stay clear of the speed and speed limit (the lane check covers this).
- Always check: phone (390x844) and PC (1280x800), every style, no console errors.
- Real-data checks on the live site after deploy.

## Deploy
`git push` to `main` -> GitHub Pages builds in about a minute. Then hard refresh twice (service worker).
