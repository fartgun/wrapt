# Wrapt

Navigation with map skins. Wrapt is a free sat nav web app that works anywhere in the world, with a choice of looks: a clean Standard map, road-sign styles for the UK, USA and Germany, and game-inspired maps. It runs in the browser and installs to your phone's home screen like an app.

**Live:** https://fartgun.github.io/wrapt/

## Phone and PC do different jobs
- **Phone is the sat nav.** Search for a place, see the route preview (with alternative routes and drive, cycle or walk times), then press **START** for turn-by-turn directions, spoken aloud in a voice that suits the map style. The map follows you, reroutes if you go off route, shows the speed limit and warns you about speed cameras.
- **PC is for exploring.** Search, browse places and preview routes with times, but you can't start navigation. The PC version never asks for your location when it loads.

## Map styles
Pick one from **Map Select** (the style button, or `S` on PC). Styles are grouped like this:

| Group | Style | Light / dark |
|---|---|---|
| Standard | **Standard**: a clean, Google-like map | Auto (follows your device's dark mode), Light, Dark |
| Standard | **High Contrast**: black map, bright yellow route, bigger lettering and wider roads for driving at night | |
| Countries | **UK Roads**: OS road-atlas colours, UK route-number shields, Transport typeface, UK sign icons (like the sign 880 speed camera) | |
| Countries | **USA Roads**: green guide signs, interstate and US route shields, SPEED LIMIT signs, Highway Gothic style lettering | |
| Countries | **Germany**: yellow and blue direction signs, yellow town signs, DIN lettering | |
| Countries | **France**: red and yellow road map colours, blue and green direction signs, red-edged town signs, street names like enamel plaques | |
| Games | **GTA VI**: Bebas Neue labels, pastel badge icons, crosshair cursor and map sounds | Auto (follows sunrise and sunset), Day, Night |
| Games | **Pixel Quest**: 16-bit RPG map, pixel badges and chiptune sounds | Auto, Day, Night |
| Games | **Night Drive**: synthwave neon roads, grid sea and synth sounds | Auto, Sunset, Night |
| Games | **Winter**: snowy town, frosted pines, snow-capped icons and bell sounds | Auto, Day, Night |
| Drawn | **Paper Atlas**: an old printed atlas on cream paper, with engraved sea and trees and wax seal blips | |
| Drawn | **Blueprint**: white lines on squared blue paper, with a yellow pencil route | |

The crosshair cursor and map sounds only appear in game styles. Places are tappable in every style.

## Features
- **Search** for addresses, postcodes, businesses and named houses (house name plus postcode). On the phone the search sheet also has Home, Work, Saved places and Nearby, plus voice search.
- **Place cards** with opening hours, distance, contact details, photos and food hygiene ratings where available.
- **Routes** by car, bike or on foot, with up to three alternative routes in the preview.
- **Speed cameras** for all of Great Britain and Ireland, including average speed zones, with an approach banner and beep.
- **Lane guidance**: arrows under the next turn show which lane to be in, where OpenStreetMap has the lanes mapped.
- **Live traffic** and routing around closed roads, both optional, with a free TomTom key pasted in Settings.
- **3D buildings** everywhere, from Overture Maps.
- **Blips**: drop your own saved markers. They're stored in the browser on that device.
- **Map Details** chooses what's drawn on the map. **Settings** covers behaviour: camera alerts, alert sound, spoken directions and voice, speed limit sign, lane guidance, crosshair, sounds and the optional TomTom and Google keys.

## Controls
| Action | PC | Phone |
|---|---|---|
| Search | type in the top bar (`/` jumps there) | tap the search bar |
| Directions | directions button next to the search bar | tap a place, then Directions |
| Set a waypoint or add a blip | right click the map | long press the map |
| Map style | `S` or the style button | style button |
| Pause map / back | `M` or `Esc` | MAP button |
| Recentre and follow | `C` | arrow button |
| Clear route | `X` | X or END on the route bar |
| Tilt and rotate | right-drag or Ctrl+drag | two-finger drag or twist |

## Put it on your phone
Open https://fartgun.github.io/wrapt/ in Chrome on Android, then tap **⋮ > Add to Home screen** (or the install button in the app). It opens full screen with the Wrapt icon.

## Run it on your PC
1. Double-click **start.bat**.
2. Your browser opens at http://localhost:8080.
3. Close the black window when you're done.

## Smoke test
`tests/smoke.mjs` loads the app at phone (390x844) and PC (1280x800) sizes in every map style and fails on JavaScript errors, a map that doesn't load, missing glyph files or broken layout rules (for example PC asking for location). It runs on GitHub after every push to `main` (see the Actions tab). Outside servers are mocked so the result doesn't depend on them being up.

To run it yourself you need [Node.js](https://nodejs.org):
```
cd tests
npm install
npx playwright install chromium
npm run smoke
```
Screenshots land in `tests/out/`. Use `LIVE=1 npm run smoke` to test against the real map and search servers instead.

## Data sources
All free unless noted:
- Map tiles: OpenFreeMap (OpenStreetMap data)
- 3D buildings: Overture Maps, falling back to OpenStreetMap buildings
- Routes: FOSSGIS Valhalla for driving (valhalla1.openstreetmap.de), FOSSGIS OSRM for cycling, walking and as the driving backup (routing.openstreetmap.de)
- Search: Photon by Komoot, postcodes.io, Nominatim (house names and place details)
- Places and speed limits: OpenStreetMap via the Overpass API
- Speed cameras: OpenStreetMap, refreshed weekly by a GitHub job
- Food hygiene ratings: Food Standards Agency
- Google Places (optional, paid beyond the free tier): paste your own key in Settings; capped per day

These are free community servers, so please keep the app for personal use and don't spam requests.

## Credits
- Transport Heavy font: [AG Transport Heavy](https://github.com/smugpie/uk-ire-road-sign-fonts), derived from the UK Traffic Signs working drawings, Crown Copyright, Open Government Licence.
- Bebas Neue and Inter: SIL Open Font License.
- Map data: © OpenStreetMap contributors. Buildings: Overture Maps Foundation.

See [ROADMAP.md](ROADMAP.md) for what's planned next.
