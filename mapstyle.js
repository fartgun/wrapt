// Map styles for Wrapt, on OpenFreeMap vector tiles (OpenStreetMap / OpenMapTiles schema).
// Labels use our own glyph files in /fonts (Transport Heavy for UK, Bebas Neue for VI).
(function () {
// street furniture and other clutter we never draw as places
const POI_SKIP = ['bollard', 'gate', 'waste_basket', 'telephone', 'recycling', 'shelter', 'bench', 'drinking_water', 'lift_gate',
  'toilets', 'information', 'garden', 'brownfield', 'entrance', 'stile', 'cycle_barrier', 'sally_port', 'toll_booth', 'parking', 'bicycle_parking', 'motorcycle_parking', 'post_box', 'vending', 'atm', 'charging_station', 'office'];
// Overture Maps buildings: global footprints (OSM + Microsoft/Google/Esri ML outlines), read straight from their public PMTiles
const OVB_DEFAULT = '2026-11-18.0';
let OVB_ON = false;
try {
  if (window.pmtiles && window.maplibregl && !/(^|;)ovb=off/.test(localStorage.getItem('vimap.ovb.flags') || '')) {
    maplibregl.addProtocol('pmtiles', new pmtiles.Protocol().tile); OVB_ON = true;
  }
} catch {}
function ovbUrl() {
  let rel = OVB_DEFAULT; try { rel = JSON.parse(localStorage.getItem('vimap.ovb.rel') || 'null')?.r || OVB_DEFAULT; } catch {}
  return `pmtiles://https://overturemaps-extras-us-west-2.s3.us-west-2.amazonaws.com/tiles/${rel}/buildings.pmtiles`;
}
// check for a newer Overture release now and then (used from the next launch)
try {
  const c = JSON.parse(localStorage.getItem('vimap.ovb.rel') || 'null');
  if (!c || Date.now() - c.t > 5 * 864e5) fetch('https://stac.overturemaps.org/catalog.json').then(r => r.json()).then(j => {
    if (j.latest) localStorage.setItem('vimap.ovb.rel', JSON.stringify({ r: j.latest, t: Date.now() }));
  }).catch(() => {});
} catch {}
window.viOvbOff = () => { OVB_ON = false; };
const FONT_URL = new URL('fonts/', location.href).href + '{fontstack}/{range}.pbf';

const THEMES = [
  {
    id: 'std-light', name: 'Standard', ui: 'std', mode: 'light', font: 'Inter Regular', fontBold: 'Inter SemiBold', upper: false, day: true,
    c: {
      land: '#f5f4f1', res: '#efede8', park: '#cdeac0', wood: '#bfe0ae', grass: '#dcefd2', sand: '#f6edcf',
      water: '#a8d5f5', waterEdge: '#93c6ea', river: '#a8d5f5', aero: '#e8e6e1', rail: '#b4b2ad', path: '#cfcac0',
      minor: '#ffffff', minorCase: '#dcd8d0', tertiary: '#ffffff', tertiaryCase: '#d3cfc6',
      secondary: '#ffffff', secondaryCase: '#cfc9bd', primary: '#fde293', primaryCase: '#e0b94a',
      trunk: '#fcd27a', trunkCase: '#d6a43a', motorway: '#f9b968', motorwayCase: '#cc8a2e',
      bld: ['#e9e6e0', '#e2ded6', '#d9d4ca', '#cfc9bd'], bldOpacity: 0.95,
      label: '#3c4043', halo: '#ffffff', roadLabel: '#5f6368', waterLabel: '#3f7fb0', boundary: '#9e9aa4',
      route: '#1a73e8', route2: '#9334e6', routeCase: '#ffffff',
      sky: { 'sky-color': '#b5daf7', 'horizon-color': '#f1f4f6', 'fog-color': '#f1f2f2',
        'sky-horizon-blend': 0.5, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.85, 'atmosphere-blend': 0.6 },
      light: '#ffffff'
    }
  },
  {
    id: 'std-dark', name: 'Standard', ui: 'std', mode: 'dark', font: 'Inter Regular', fontBold: 'Inter SemiBold', upper: false, day: false,
    c: {
      land: '#1d1f22', res: '#212327', park: '#1f3326', wood: '#1c2f23', grass: '#202f25', sand: '#2d2b25',
      water: '#0f2a40', waterEdge: '#173a57', river: '#0f2a40', aero: '#25272b', rail: '#45484d', path: '#3a3d42',
      minor: '#383b40', minorCase: null, tertiary: '#41454b', tertiaryCase: null,
      secondary: '#4a4e55', secondaryCase: null, primary: '#5d6168', primaryCase: null,
      trunk: '#6b6f77', trunkCase: null, motorway: '#8a7445', motorwayCase: null,
      bld: ['#2a2d31', '#303338', '#373a40', '#40444a'], bldOpacity: 0.95,
      label: '#e3e5e8', halo: '#1d1f22', roadLabel: '#b6bac0', waterLabel: '#7fa7c7', boundary: '#6b6f77',
      route: '#5b9cf6', route2: '#c58af9', routeCase: '#0b1f3a',
      sky: { 'sky-color': '#0b0d10', 'horizon-color': '#2a2e34', 'fog-color': '#1d1f22',
        'sky-horizon-blend': 0.5, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.8, 'atmosphere-blend': 0.6 },
      light: '#ffffff'
    }
  },
  {
    // High Contrast, for driving at night: black map, grey roads that get lighter as they get bigger, one bright route. Bigger lettering and
    // wider roads for reading at a glance. Atkinson Hyperlegible Next (made by the Braille Institute for low vision)
    id: 'hc', name: 'High Contrast', ui: 'hc', mode: 'dark', font: 'Atkinson Next Bold', upper: false, day: false,
    textK: 1.25, roadK: 1.25, shieldInk: { m: '#ffffff', a: '#ffffff', b: '#ffffff' }, bldLine: '#4d4d4d',
    c: {
      land: '#000000', res: '#0b0b0b', park: '#052612', wood: '#041d0e', grass: '#03150a', sand: '#1f1a08',
      water: '#04243d', waterEdge: '#4aa8f0', river: '#0d4a78', aero: '#141414', rail: '#7a7a7a', path: '#5c5c5c',
      minor: '#5e5e5e', minorCase: '#000000', tertiary: '#7c7c7c', tertiaryCase: '#000000',
      secondary: '#9a9a9a', secondaryCase: '#000000', primary: '#b8b8b8', primaryCase: '#000000',
      trunk: '#d2d2d2', trunkCase: '#000000', motorway: '#ececec', motorwayCase: '#000000',
      bld: ['#1b1b1b', '#212121', '#282828', '#303030'], bldOpacity: 1,
      label: '#ffffff', halo: '#000000', roadLabel: '#ffffff', waterLabel: '#9fd4ff', boundary: '#ff9df0',
      route: '#ffe100', route2: '#00e5ff', routeCase: '#000000',
      sky: { 'sky-color': '#000000', 'horizon-color': '#1c1c1c', 'fog-color': '#000000',
        'sky-horizon-blend': 0.5, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.85, 'atmosphere-blend': 0.6 },
      light: '#ffffff'
    }
  },
  {
    id: 'uk', name: 'UK Roads', ui: 'uk', mode: 'light', font: 'Transport Heavy', upper: false, day: true,
    c: {
      land: '#f4f2ec', res: '#ebe7de', park: '#cfe5bf', wood: '#b9d9a4', grass: '#dcebcc', sand: '#f3e6bd',
      water: '#9ccbe8', waterEdge: '#7fb6db', river: '#9ccbe8', aero: '#e4e0d6', rail: '#9b968c', path: '#bdb6a8',
      minor: '#ffffff', minorCase: '#c9c2b5',
      tertiary: '#ffe27a', tertiaryCase: '#c7a93f',
      secondary: '#f7a93b', secondaryCase: '#b8741a',
      primary: '#e2463b', primaryCase: '#9c2a22',
      trunk: '#14874a', trunkCase: '#0b5a30',
      motorway: '#2f7fd0', motorwayCase: '#174f8c',
      bld: ['#e2ddd3', '#d6d0c4', '#c9c2b4', '#bdb5a6'], bldOpacity: 0.95,
      label: '#1b1b1b', halo: '#ffffff', roadLabel: '#2b2b2b', waterLabel: '#2f6f9e', boundary: '#8f7aa8',
      route: '#7b2ff7', route2: '#e8710a', routeCase: '#ffffff',
      sky: { 'sky-color': '#a9d4f2', 'horizon-color': '#eef3f6', 'fog-color': '#eef0f0',
        'sky-horizon-blend': 0.5, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.85, 'atmosphere-blend': 0.6 },
      light: '#ffffff'
    }
  },
  {
    // USA Roads: road atlas colours, green guide signs, interstate and US route shields. Overpass (Highway Gothic)
    id: 'usa', name: 'USA Roads', ui: 'usa', mode: 'light', font: 'Overpass Bold', upper: false, day: true,
    shieldInk: { m: '#ffffff', a: '#111111', b: '#111111' }, placeInk: '#ffffff',
    c: {
      land: '#f7f2e4', res: '#efe8d5', park: '#cfe0b4', wood: '#bcd5a0', grass: '#e0e8c8', sand: '#f3e3b8',
      water: '#a9d3e6', waterEdge: '#86bcd6', river: '#a9d3e6', aero: '#e6dfce', rail: '#8d877a', path: '#c4b9a0',
      minor: '#ffffff', minorCase: '#cdc3ac',
      tertiary: '#fff3c4', tertiaryCase: '#c9b06a',
      secondary: '#ffd966', secondaryCase: '#b98f1f',
      primary: '#f08c2e', primaryCase: '#a9540e',
      trunk: '#d8432f', trunkCase: '#8f2417',
      motorway: '#2459a8', motorwayCase: '#c0273a',
      bld: ['#e2d8c4', '#d8ccb4', '#cbbda2', '#bdae91'], bldOpacity: 0.95,
      label: '#22252b', halo: '#ffffff', roadLabel: '#30343b', waterLabel: '#2d6a86', boundary: '#8a6fa0',
      route: '#b5179e', route2: '#00796b', routeCase: '#ffffff',
      sky: { 'sky-color': '#9fcdee', 'horizon-color': '#f7efd9', 'fog-color': '#f3eee0',
        'sky-horizon-blend': 0.5, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.85, 'atmosphere-blend': 0.6 },
      light: '#ffffff'
    }
  },
  {
    // Germany: blue Autobahn, yellow Bundesstrasse, yellow town signs. DINish (the DIN 1451 road sign letters)
    id: 'ger', name: 'Germany', ui: 'ger', mode: 'light', font: 'DINish Bold', upper: false, day: true,
    shieldInk: { m: '#ffffff', a: '#111111', b: '#111111' }, placeInk: '#111111',
    c: {
      land: '#f3f4ee', res: '#e9e8e2', park: '#c5e0b0', wood: '#a5cc93', grass: '#d9ead0', sand: '#efe6c4',
      water: '#8fc3ea', waterEdge: '#6da9d8', river: '#8fc3ea', aero: '#dfe1df', rail: '#6f7378', path: '#b5b7b0',
      minor: '#ffffff', minorCase: '#bfc1bb',
      tertiary: '#ffffff', tertiaryCase: '#8d9089',
      secondary: '#ffe98a', secondaryCase: '#a38a1c',
      primary: '#ffcc00', primaryCase: '#7a6200',
      trunk: '#ffcc00', trunkCase: '#4a3c00',
      motorway: '#1c5fb0', motorwayCase: '#0c3568',
      bld: ['#ddd8d0', '#d2ccc2', '#c5beb2', '#b7afa2'], bldOpacity: 0.95,
      label: '#17191c', halo: '#ffffff', roadLabel: '#26292d', waterLabel: '#1d5f96', boundary: '#8a6fa0',
      route: '#d4003c', route2: '#00857a', routeCase: '#ffffff',
      sky: { 'sky-color': '#9ccaf0', 'horizon-color': '#eff4f7', 'fog-color': '#eef0ec',
        'sky-horizon-blend': 0.5, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.85, 'atmosphere-blend': 0.6 },
      light: '#ffffff'
    }
  },
  {
    // France: the yellow and red road map every French glovebox has, red N and yellow D road numbers, town signs with a red
    // edge, street names like blue enamel plaques. Barlow (close to the French road sign letters)
    id: 'fra', name: 'France', ui: 'fra', mode: 'light', font: 'Barlow Bold', upper: false, day: true,
    shieldInk: { m: '#ffffff', a: '#ffffff', b: '#111111' }, placeInk: '#111111', placeUpper: true,
    c: {
      land: '#fbf8ef', res: '#f3ead8', park: '#cfe6b8', wood: '#afd395', grass: '#e6efd3', sand: '#f6e7bd',
      water: '#a3d0ea', waterEdge: '#78b3d6', river: '#a3d0ea', aero: '#e6e2d8', rail: '#4f4a44', path: '#bdb3a0',
      minor: '#ffffff', minorCase: '#c2b9a8',
      tertiary: '#fff6c9', tertiaryCase: '#b8a469',
      secondary: '#ffdd3c', secondaryCase: '#a58410',
      primary: '#ee5a44', primaryCase: '#9a2114',
      trunk: '#dc2f24', trunkCase: '#84130c',
      motorway: '#ffc928', motorwayCase: '#c3170f',
      bld: ['#e8dcc8', '#dfd0b8', '#d3c2a6', '#c6b394'], bldOpacity: 0.95,
      label: '#1c1b19', halo: '#ffffff', roadLabel: '#ffffff', roadHalo: '#17408b', waterLabel: '#1f6a99', boundary: '#8a6fa0',
      route: '#1a3fd6', route2: '#00806a', routeCase: '#ffffff',
      sky: { 'sky-color': '#a4d1f2', 'horizon-color': '#f4f6f3', 'fog-color': '#f3f2ea',
        'sky-horizon-blend': 0.5, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.85, 'atmosphere-blend': 0.6 },
      light: '#ffffff'
    }
  },
  {
    id: 'vi-night', name: 'GTA VI Night', ui: 'gta', mode: 'dark', font: 'Bebas Neue', upper: true, day: false, game: true,
    c: {
      land: '#1f1c4e', res: '#211e52', park: '#13695a', wood: '#11604f', grass: '#13695a', sand: '#2f2b62',
      water: '#3c3b8c', waterEdge: '#4b4aa0', river: '#3c3b8c', aero: '#26235a', rail: '#55588a', path: '#6d7099',
      minor: '#8d92b6', minorCase: null,
      tertiary: '#8d92b6', tertiaryCase: null,
      secondary: '#9a9fc2', secondaryCase: null,
      primary: '#a3a8c9', primaryCase: null,
      trunk: '#aab0d0', trunkCase: null,
      motorway: '#b4b9d8', motorwayCase: null,
      bld: ['#5b6cb2', '#6274bb', '#6b7fc4', '#7489cf'], bldOpacity: 1,
      label: '#ffffff', halo: '#000000', roadLabel: '#ffffff', waterLabel: '#ffffff', boundary: '#8d92b6',
      route: '#ff81b4', route2: '#23f0d7', routeCase: '#ffffff',
      sky: { 'sky-color': '#0b0a26', 'horizon-color': '#3a3780', 'fog-color': '#26235e',
        'sky-horizon-blend': 0.5, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.8, 'atmosphere-blend': 0.6 },
      light: '#ffffff'
    }
  },
  {
    id: 'vi-day', name: 'GTA VI Day', ui: 'gta', mode: 'light', font: 'Bebas Neue', upper: true, day: true, game: true,
    c: {
      land: '#bfdca5', res: '#cfe2b8', park: '#93c97a', wood: '#7fbd6a', grass: '#a6d38f', sand: '#ecdcaa',
      water: '#4fa9dc', waterEdge: '#3f97cc', river: '#4fa9dc', aero: '#d6dcc4', rail: '#8e9686', path: '#e9eedd',
      minor: '#ffffff', minorCase: '#a9b896',
      tertiary: '#ffffff', tertiaryCase: '#a9b896',
      secondary: '#ffffff', secondaryCase: '#98a885',
      primary: '#fff6d6', primaryCase: '#98a885',
      trunk: '#fff0b8', trunkCase: '#8f9c7a',
      motorway: '#ffe58a', motorwayCase: '#8f9c7a',
      bld: ['#f2efe4', '#ebe6d8', '#e2dccb', '#d8d1be'], bldOpacity: 1,
      label: '#ffffff', halo: '#000000', roadLabel: '#ffffff', waterLabel: '#ffffff', boundary: '#6e7f63',
      route: '#ff81b4', route2: '#23f0d7', routeCase: '#ffffff',
      sky: { 'sky-color': '#6fbfec', 'horizon-color': '#f3f0dc', 'fog-color': '#e8eedb',
        'sky-horizon-blend': 0.5, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.85, 'atmosphere-blend': 0.6 },
      light: '#fffaf0'
    }
  },
  {
    // Pixel Quest: an original 16-bit RPG overworld look. Grass and forest, dirt-track roads,
    // terracotta roofs, gold quest route, square pixel icons, Jersey 10
    id: 'px-day', name: 'Pixel Quest Day', ui: 'px', mode: 'light', font: 'Jersey 10', upper: false, day: true, game: true, px: true,
    c: {
      land: '#8ccf62', res: '#a9d97a', park: '#5fb948', wood: '#2f8f46', grass: '#7cc955', sand: '#f1d98a',
      water: '#3f7fe0', waterEdge: '#bfe6ff', river: '#3f7fe0', aero: '#c9d79a', rail: '#6b5a44', path: '#e9d49a',
      minor: '#efd9a0', minorCase: '#9c7442',
      tertiary: '#f3dc9f', tertiaryCase: '#93693a',
      secondary: '#f6d88a', secondaryCase: '#8c6232',
      primary: '#f7cd6a', primaryCase: '#7f5426',
      trunk: '#e7e2d4', trunkCase: '#5e574b',
      motorway: '#e7e2d4', motorwayCase: '#4f483d',
      bld: ['#e98a62', '#d9734f', '#c65f42', '#b04e38'], bldOpacity: 1,
      label: '#ffffff', halo: '#2a1d10', roadLabel: '#ffffff', waterLabel: '#ffffff', boundary: '#6b3fa0',
      route: '#ffd23f', route2: '#ff4f7b', routeCase: '#2a1d10',
      sky: { 'sky-color': '#5fb3ff', 'horizon-color': '#d9f1ff', 'fog-color': '#cfe9c0',
        'sky-horizon-blend': 0.5, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.85, 'atmosphere-blend': 0.6 },
      light: '#fffaf0'
    }
  },
  {
    id: 'px-night', name: 'Pixel Quest Night', ui: 'px', mode: 'dark', font: 'Jersey 10', upper: false, day: false, game: true, px: true,
    c: {
      land: '#1e3a3a', res: '#24433f', park: '#1d5142', wood: '#123a30', grass: '#1f4a3e', sand: '#4a4a52',
      water: '#16245e', waterEdge: '#5a7fe0', river: '#16245e', aero: '#2a3f45', rail: '#5c5f78', path: '#6f7488',
      minor: '#6c7391', minorCase: '#141a2e',
      tertiary: '#7a819e', tertiaryCase: '#141a2e',
      secondary: '#8a90aa', secondaryCase: '#141a2e',
      primary: '#d9b45c', primaryCase: '#2a1d10',
      trunk: '#e8c66a', trunkCase: '#2a1d10',
      motorway: '#f2d47a', motorwayCase: '#2a1d10',
      bld: ['#3d4a73', '#46557f', '#50608c', '#5b6c99'], bldOpacity: 1,
      label: '#ffffff', halo: '#0b0f1e', roadLabel: '#ffffff', waterLabel: '#bcd0ff', boundary: '#b08ae0',
      route: '#ffd23f', route2: '#ff4f7b', routeCase: '#0b0f1e',
      sky: { 'sky-color': '#070a1c', 'horizon-color': '#2b3a6e', 'fog-color': '#1e2f3a',
        'sky-horizon-blend': 0.5, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.8, 'atmosphere-blend': 0.6 },
      light: '#c8d4ff'
    }
  },
  {
    // Winter: fresh snow, gritted dark roads between snow banks, frosted pines, warm brick houses. Nunito.
    // Icons, markers, cursor and sounds for this and Night Drive live in skins.js
    id: 'snow-day', name: 'Winter Day', ui: 'snow', mode: 'light', font: 'Nunito ExtraBold', upper: false, day: true, game: true, woodPattern: 'pat-snow-day',
    c: {
      land: '#edf3f9', res: '#e2eaf3', park: '#cfe3da', wood: '#b3d2c5', grass: '#e0ecec', sand: '#efe7d6',
      water: '#9ccbe6', waterEdge: '#ffffff', river: '#9ccbe6', aero: '#d8e0ea', rail: '#8494a6', path: '#b9c8d8',
      minor: '#a9b9ca', minorCase: '#ffffff',
      tertiary: '#94a8bd', tertiaryCase: '#ffffff',
      secondary: '#7d95ae', secondaryCase: '#ffffff',
      primary: '#5f7d9b', primaryCase: '#ffffff',
      trunk: '#456788', trunkCase: '#ffffff',
      motorway: '#2f5274', motorwayCase: '#ffffff',
      bld: ['#e8c4ad', '#dfb298', '#d39f83', '#c68d70'], bldOpacity: 1,
      label: '#16324f', halo: '#ffffff', roadLabel: '#24415f', waterLabel: '#1f5f8a', boundary: '#7d6fa3',
      route: '#d8213b', route2: '#1b62c4', routeCase: '#ffffff',
      sky: { 'sky-color': '#a8cbe8', 'horizon-color': '#f7fafd', 'fog-color': '#eef4fa',
        'sky-horizon-blend': 0.5, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.8, 'atmosphere-blend': 0.6 },
      light: '#fffaf4'
    }
  },
  {
    id: 'snow-night', name: 'Winter Night', ui: 'snow', mode: 'dark', font: 'Nunito ExtraBold', upper: false, day: false, game: true, woodPattern: 'pat-snow-night',
    c: {
      land: '#263a59', res: '#2c4264', park: '#2a4f55', wood: '#1f4347', grass: '#294559', sand: '#4a4f60',
      water: '#101d36', waterEdge: '#7fa6d1', river: '#101d36', aero: '#30435f', rail: '#7386a3', path: '#5d7597',
      minor: '#6f86a8', minorCase: '#182742',
      tertiary: '#8198b9', tertiaryCase: '#182742',
      secondary: '#96abca', secondaryCase: '#182742',
      primary: '#b0c3dd', primaryCase: '#182742',
      trunk: '#c9d8ec', trunkCase: '#182742',
      motorway: '#e4edf8', motorwayCase: '#182742',
      bld: ['#c98d55', '#d79c62', '#e3ac71', '#efbf86'], bldOpacity: 1,
      label: '#f4f8ff', halo: '#14213a', roadLabel: '#e6eefb', waterLabel: '#a9c8ee', boundary: '#b39ddb',
      route: '#ff5468', route2: '#5cc4ff', routeCase: '#ffffff',
      sky: { 'sky-color': '#0a1226', 'horizon-color': '#4a6796', 'fog-color': '#263a59',
        'sky-horizon-blend': 0.5, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.8, 'atmosphere-blend': 0.6 },
      light: '#dfe9ff'
    }
  },
  {
    // Night Drive: synthwave. Neon roads that glow, a wireframe grid sea, amber to pink route. Exo 2 italic
    id: 'syn-day', name: 'Night Drive Sunset', ui: 'syn', mode: 'light', font: 'Exo 2 Bold Italic', upper: false, day: true, game: true, waterPattern: 'pat-syn-day', roadGlow: true,
    c: {
      land: '#4a2566', res: '#532a70', park: '#3b3a75', wood: '#33356c', grass: '#46306f', sand: '#7a3f6b',
      water: '#c4487a', waterEdge: '#f08a86', river: '#8f3d74', aero: '#5b3478', rail: '#a07bb5', path: '#8a62a6',
      minor: '#9a6fb8', minorCase: '#361a4d',
      tertiary: '#b98ac9', tertiaryCase: '#361a4d',
      secondary: '#e3a8c0', secondaryCase: '#361a4d',
      primary: '#ffc6a0', primaryCase: '#361a4d',
      trunk: '#ffd98a', trunkCase: '#361a4d',
      motorway: '#fff0a6', motorwayCase: '#361a4d',
      bld: ['#6d3a8c', '#7a439a', '#894da8', '#9a59b8'], bldOpacity: 1,
      label: '#ffffff', halo: '#2a0f3d', roadLabel: '#fff3e6', waterLabel: '#ffffff', boundary: '#ffd27a',
      route: '#19e6ff', route2: '#fff14a', routeCase: '#1d0a30',
      sky: { 'sky-color': '#5a2a82', 'horizon-color': '#ff9a5c', 'fog-color': '#7a3676',
        'sky-horizon-blend': 0.7, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.8, 'atmosphere-blend': 0.6 },
      light: '#ffd9c2'
    }
  },
  {
    id: 'syn-night', name: 'Night Drive Night', ui: 'syn', mode: 'dark', font: 'Exo 2 Bold Italic', upper: false, day: false, game: true, waterPattern: 'pat-syn-night', roadGlow: true,
    c: {
      land: '#130a28', res: '#180d32', park: '#0f1f38', wood: '#0c1a30', grass: '#141537', sand: '#2b1538',
      water: '#0a0519', waterEdge: '#b026ff', river: '#2a1259', aero: '#1e1240', rail: '#5a4a86', path: '#43336f',
      minor: '#5b50b8', minorCase: null,
      tertiary: '#5a6fd0', tertiaryCase: null,
      secondary: '#3f95e6', secondaryCase: null,
      primary: '#2fc3f2', primaryCase: null,
      trunk: '#3ce8f0', trunkCase: null,
      motorway: '#8ffcf2', motorwayCase: null,
      bld: ['#341550', '#421a63', '#522078', '#64278f'], bldOpacity: 1,
      label: '#ffffff', halo: '#0c0519', roadLabel: '#e6f7ff', waterLabel: '#e58bff', boundary: '#ff2d95',
      route: '#ff9a1f', route2: '#ff2d95', routeCase: '#ffffff',
      sky: { 'sky-color': '#0a0418', 'horizon-color': '#e0288a', 'fog-color': '#2a0f4d',
        'sky-horizon-blend': 0.7, 'horizon-fog-blend': 0.5, 'fog-ground-blend': 0.85, 'atmosphere-blend': 0.6 },
      light: '#e6d6ff'
    }
  },
  {
    // Paper Atlas: an old printed atlas. Cream paper, sepia ink, engraved sea and woods, italic water names. Alegreya
    id: 'paper', name: 'Paper Atlas', ui: 'paper', mode: 'light', font: 'Alegreya Bold', waterFont: 'Alegreya Bold Italic', upper: false, day: true,
    textK: 1.12, shieldInk: { m: '#fdf5df', a: '#fdf5df', b: '#3b2a1a' },
    woodPattern: 'pat-paper-wood', waterPattern: 'pat-paper-sea', overPattern: 'pat-paper-grain',
    c: {
      land: '#f3e8cb', res: '#ebdcb8', park: '#d9dcae', wood: '#c9d09b', grass: '#e6e3bf', sand: '#f2dda3',
      water: '#b9d3cc', waterEdge: '#4d7a7c', river: '#7fa9a8', aero: '#e2d5b6', rail: '#5b4a38', path: '#a58f6c',
      minor: '#fdf7e6', minorCase: '#ab946e',
      tertiary: '#f9e6a4', tertiaryCase: '#8d7747',
      secondary: '#eec257', secondaryCase: '#7d5a1c',
      primary: '#dd8a45', primaryCase: '#74400f',
      trunk: '#c9553a', trunkCase: '#66200f',
      motorway: '#a83232', motorwayCase: '#4f1212',
      bld: ['#dcc49b', '#d2b88b', '#c6a97a', '#b8996a'], bldOpacity: 0.95,
      label: '#33241a', halo: '#f8efd6', roadLabel: '#46331f', waterLabel: '#1f4f55', boundary: '#a04a3a',
      route: '#1d3f9c', route2: '#7a1f6e', routeCase: '#fffaf0',
      sky: { 'sky-color': '#c9d8cf', 'horizon-color': '#f6ecd2', 'fog-color': '#f0e4c6',
        'sky-horizon-blend': 0.5, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.85, 'atmosphere-blend': 0.6 },
      light: '#fff4dc'
    }
  },
  {
    // Blueprint: a cyanotype drawing. White outlined roads and buildings on squared paper, a yellow pencil route.
    // Wrapt Draft (Saira Semi Condensed, cut down)
    id: 'blue', name: 'Blueprint', ui: 'blue', mode: 'dark', font: 'Wrapt Draft Bold', upper: true, big: false, day: false,
    shieldInk: { m: '#0e3768', a: '#ffffff', b: '#ffffff' },
    woodPattern: 'pat-blue-wood', waterPattern: 'pat-blue-sea', overPattern: 'pat-blue-grid', bldLine: '#a9cdf2',
    c: {
      land: '#124280', res: '#14478a', park: '#15508c', wood: '#144c86', grass: '#134784', sand: '#1d4f8c',
      water: '#0c3060', waterEdge: '#d6e9ff', river: '#7fb0e2', aero: '#1a4f92', rail: '#8fb9e6', path: '#6d9dd0',
      minor: '#1c569f', minorCase: '#86b1de',
      tertiary: '#2362ae', tertiaryCase: '#b4d3f2',
      secondary: '#2f73c2', secondaryCase: '#d3e6fa',
      primary: '#4a8cd8', primaryCase: '#ffffff',
      trunk: '#78aeea', trunkCase: '#ffffff',
      motorway: '#b5d5f7', motorwayCase: '#ffffff',
      bld: ['#1d5396', '#235ca2', '#2b67b0', '#3573bd'], bldOpacity: 0.8,
      label: '#ffffff', halo: '#0c2f5c', roadLabel: '#ffffff', waterLabel: '#d6e9ff', boundary: '#ffd84d',
      route: '#ffd21f', route2: '#ff8a5c', routeCase: '#08234a',
      sky: { 'sky-color': '#0a2a55', 'horizon-color': '#2a65ad', 'fog-color': '#124280',
        'sky-horizon-blend': 0.5, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.85, 'atmosphere-blend': 0.6 },
      light: '#ffffff'
    }
  }
];

function makeStyle(theme, mini) {
  const C = theme.c, F = [theme.font], FB = [theme.fontBold || theme.font];
  const cls = (...v) => ['match', ['get', 'class'], v, true, false];
  const w = (a, b, c) => ['interpolate', ['exponential', 1.6], ['zoom'], 6, a, 12, b, 18, c];
  const name = ['coalesce', ['get', 'name:latin'], ['get', 'name']];
  const txt = theme.upper ? ['upcase', name] : name;
  const big = theme.big ?? (theme.upper || theme.px);   // narrow display fonts (Bebas Neue, Jersey 10) need bigger text
  const K = theme.textK || 1, RK = theme.roadK || 1;   // High Contrast: bigger lettering, wider roads
  const cap = { 'line-cap': 'round', 'line-join': 'round' };   // round in every style so road joins stay flush
  const road = (id, classes, minzoom, color, casing, width) => {
    width = width.map(v => v * RK);
    const out = [];
    // Night Drive: a soft neon glow under the bigger roads
    if (theme.roadGlow && !mini && /secondary|primary|trunk|motorway/.test(id)) out.push({ id: id + '-glow', type: 'line', source: 'omt', 'source-layer': 'transportation', minzoom: Math.max(minzoom, 10),
      filter: cls(...classes), layout: cap,
      paint: { 'line-color': color, 'line-opacity': 0.4, 'line-width': w(width[0] * 3, width[1] * 3, width[2] * 1.9), 'line-blur': w(1, 5, 16) } });
    if (casing) out.push({ id: id + '-case', type: 'line', source: 'omt', 'source-layer': 'transportation', minzoom,
      filter: cls(...classes), layout: cap,
      paint: { 'line-color': casing, 'line-width': w(width[0] + 0.8, width[1] + 1.6, width[2] + 3.5) } });
    out.push({ id, type: 'line', source: 'omt', 'source-layer': 'transportation', minzoom,
      filter: cls(...classes), layout: cap,
      paint: { 'line-color': color, 'line-width': w(...width) } });
    return out;
  };

  const layers = [
    { id: 'bg', type: 'background', paint: { 'background-color': C.land } },
    { id: 'landuse-res', type: 'fill', source: 'omt', 'source-layer': 'landuse',
      filter: cls('residential', 'suburb', 'neighbourhood', 'commercial', 'industrial', 'retail'), paint: { 'fill-color': C.res } },
    { id: 'landcover-wood', type: 'fill', source: 'omt', 'source-layer': 'landcover', filter: cls('wood', 'forest'), paint: { 'fill-color': C.wood } },
    ...(theme.woodPattern && !mini ? [{ id: 'wood-pattern', type: 'fill', source: 'omt', 'source-layer': 'landcover', minzoom: 12, filter: cls('wood', 'forest'), paint: { 'fill-pattern': theme.woodPattern } }] : []),
    { id: 'landcover-grass', type: 'fill', source: 'omt', 'source-layer': 'landcover', filter: cls('grass', 'farmland', 'wetland'), paint: { 'fill-color': C.grass } },
    { id: 'landcover-sand', type: 'fill', source: 'omt', 'source-layer': 'landcover', filter: cls('sand', 'beach'), paint: { 'fill-color': C.sand } },
    { id: 'park', type: 'fill', source: 'omt', 'source-layer': 'park', paint: { 'fill-color': C.park } },
    { id: 'landuse-green', type: 'fill', source: 'omt', 'source-layer': 'landuse',
      filter: cls('cemetery', 'pitch', 'playground', 'garden', 'stadium'), paint: { 'fill-color': C.park } },
    { id: 'water', type: 'fill', source: 'omt', 'source-layer': 'water', paint: { 'fill-color': C.water } },
    ...(theme.waterPattern && !mini ? [{ id: 'water-pattern', type: 'fill', source: 'omt', 'source-layer': 'water', paint: { 'fill-pattern': theme.waterPattern } }] : []),
    { id: 'water-edge', type: 'line', source: 'omt', 'source-layer': 'water', paint: { 'line-color': C.waterEdge, 'line-width': theme.px ? ['interpolate', ['linear'], ['zoom'], 10, 1.2, 16, 3] : 1.2 } },
    { id: 'waterway', type: 'line', source: 'omt', 'source-layer': 'waterway',
      paint: { 'line-color': C.river, 'line-width': ['interpolate', ['linear'], ['zoom'], 8, 0.5, 16, 4] } },
    ...(theme.overPattern && !mini ? [{ id: 'paper-pattern', type: 'background', paint: { 'background-pattern': theme.overPattern } }] : []),   // paper grain, squared paper
    { id: 'aeroway', type: 'fill', source: 'omt', 'source-layer': 'aeroway', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': C.aero } },
    { id: 'rail', type: 'line', source: 'omt', 'source-layer': 'transportation', minzoom: 11,
      filter: cls('rail', 'transit'), paint: { 'line-color': C.rail, 'line-width': 1.5, 'line-dasharray': [3, 2] } },
    { id: 'road-path', type: 'line', source: 'omt', 'source-layer': 'transportation', minzoom: 15,
      filter: cls('path'), paint: { 'line-color': C.path, 'line-width': 1.2, 'line-dasharray': [2, 1.5] } },
    ...road('road-minor', ['minor', 'service', 'track'], 12, C.minor, C.minorCase, [0.4, 1.4, 12]),
    ...road('road-tertiary', ['tertiary'], 10, C.tertiary, C.tertiaryCase, [0.5, 1.8, 14]),
    ...road('road-secondary', ['secondary'], 8, C.secondary, C.secondaryCase, [0.5, 2, 15]),
    ...road('road-primary', ['primary'], 6, C.primary, C.primaryCase, [0.6, 2.4, 17]),
    ...road('road-trunk', ['trunk'], 5, C.trunk, C.trunkCase, [0.7, 2.7, 19]),
    ...road('road-motorway', ['motorway'], 4, C.motorway, C.motorwayCase, [0.9, 3, 21]),
    { id: 'boundary', type: 'line', source: 'omt', 'source-layer': 'boundary', filter: ['<=', ['get', 'admin_level'], 2],
      paint: { 'line-color': C.boundary, 'line-width': 1.2, 'line-dasharray': [4, 3] } }
  ];

  if (!mini) {
    const halo = { 'text-color': C.label, 'text-halo-color': C.halo, 'text-halo-width': theme.px ? 2 : theme.upper ? 1.7 : 1.8 };
    const refOk = ['all', ['has', 'ref'], ['<=', ['length', ['get', 'ref']], 6]];
    const shield = ['case',
      ['==', ['get', 'class'], 'motorway'], 'shield-m',
      ['==', ['get', 'class'], 'trunk'], 'shield-t',
      ['==', ['slice', ['get', 'ref'], 0, 1], 'A'], theme.ui === 'uk' || theme.shieldInk ? 'shield-a' : 'shield-t',
      'shield-b'];
    const SI = theme.shieldInk;
    const shieldInk = SI ? ['case', ['==', ['get', 'class'], 'motorway'], SI.m, ['any', ['==', ['get', 'class'], 'trunk'], ['==', ['slice', ['get', 'ref'], 0, 1], 'A']], SI.a, SI.b] : ['case',
      ['==', ['get', 'class'], 'motorway'], '#ffffff',
      ['==', ['get', 'class'], 'trunk'], '#ffd200',
      ['==', ['slice', ['get', 'ref'], 0, 1], 'A'], theme.ui === 'uk' ? '#000000' : '#ffd200',
      '#000000'];
    // building outlines on the ground (Blueprint, High Contrast)
    if (theme.bldLine) layers.push({ id: 'buildings-line', type: 'line', source: OVB_ON ? 'ovb' : 'omt', 'source-layer': 'building', minzoom: 14.5,
      ...(OVB_ON ? { filter: ['!=', ['get', 'is_underground'], true] } : {}), layout: { 'line-join': 'round' },
      paint: { 'line-color': theme.bldLine, 'line-width': ['interpolate', ['linear'], ['zoom'], 14.5, 0.4, 18, 2.4] } });
    layers.push(
      OVB_ON ? { id: 'buildings-3d', type: 'fill-extrusion', source: 'ovb', 'source-layer': 'building', minzoom: 13,
        filter: ['!=', ['get', 'is_underground'], true],
        paint: {
          'fill-extrusion-color': ['interpolate', ['linear'], ['case', ['has', 'height'], ['to-number', ['get', 'height'], 6], ['has', 'num_floors'], ['*', ['to-number', ['get', 'num_floors'], 2], 3.2], 6], 0, C.bld[0], 12, C.bld[1], 40, C.bld[2], 120, C.bld[3]],
          'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 13, 0, 14.5, ['case', ['has', 'height'], ['to-number', ['get', 'height'], 6], ['has', 'num_floors'], ['*', ['to-number', ['get', 'num_floors'], 2], 3.2], 6]],
          'fill-extrusion-base': ['case', ['has', 'min_height'], ['to-number', ['get', 'min_height'], 0], 0],
          'fill-extrusion-opacity': C.bldOpacity,
          'fill-extrusion-vertical-gradient': true
        } } :
      { id: 'buildings-3d', type: 'fill-extrusion', source: 'omt', 'source-layer': 'building', minzoom: 13,
        paint: {
          'fill-extrusion-color': ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 6], 0, C.bld[0], 12, C.bld[1], 40, C.bld[2], 120, C.bld[3]],
          'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 13, 0, 14.5, ['coalesce', ['get', 'render_height'], 6]],
          'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
          'fill-extrusion-opacity': C.bldOpacity,
          'fill-extrusion-vertical-gradient': true
        } },
      { id: 'road-label', type: 'symbol', source: 'omt', 'source-layer': 'transportation_name', minzoom: 14,
        filter: ['has', 'name'],
        layout: { 'symbol-placement': 'line', 'text-field': txt, 'text-font': F,
          'text-size': ['interpolate', ['linear'], ['zoom'], 14, (big ? 15 : 12) * K, 18, (big ? 23 : 15) * K], 'text-letter-spacing': big ? 0.04 : 0.02,
          'text-max-angle': 30, 'symbol-spacing': 350 },
        paint: { ...halo, 'text-color': C.roadLabel, ...(C.roadHalo ? { 'text-halo-color': C.roadHalo, 'text-halo-width': 2.2 } : {}) } },
      { id: 'road-shield', type: 'symbol', source: 'omt', 'source-layer': 'transportation_name', minzoom: 8,
        filter: ['all', refOk, ['match', ['get', 'class'], ['motorway', 'trunk', 'primary', 'secondary', 'tertiary'], true, false]],
        layout: { 'symbol-placement': 'line', 'symbol-spacing': 500, 'text-field': ['get', 'ref'], 'text-font': F,
          'text-size': (big ? 15 : 12) * K, 'text-rotation-alignment': 'viewport', 'icon-rotation-alignment': 'viewport',
          'icon-image': shield, 'icon-text-fit': 'both', 'icon-text-fit-padding': [2, 5, 1, 5] },
        paint: { 'text-color': shieldInk } },
      { id: 'water-label', type: 'symbol', source: 'omt', 'source-layer': 'water_name',
        filter: cls('ocean', 'sea', 'bay', 'lake', 'strait'),
        layout: { 'text-field': theme.upper ? ['upcase', name] : name, 'text-font': theme.waterFont ? [theme.waterFont] : F, 'text-size': 15 * K, 'text-letter-spacing': 0.15 },
        paint: { 'text-color': C.waterLabel, 'text-halo-color': theme.upper && big ? C.halo : C.water, 'text-halo-width': 1.5 } },
      // places: busy streets show everything once you're zoomed in; importance decides who shows first
      ...[[15, 0, 12], [16, 13, 40], [17, 41, 9999]].map(([mz, r0, r1]) => ({
        id: 'poi-' + mz, type: 'symbol', source: 'omt', 'source-layer': 'poi', minzoom: mz,
        filter: ['all', ['>=', ['get', 'rank'], r0], ['<=', ['get', 'rank'], r1], ['has', 'name'],
          ['!', ['match', ['get', 'class'], POI_SKIP, true, false]]],
        layout: { 'icon-image': ['concat', 'poi-', ['get', 'class'], '-', ['coalesce', ['get', 'subclass'], '']],
          'icon-size': theme.ui === 'std' || theme.ui === 'uk' ? 0.9 : 0.85, 'icon-anchor': 'center', 'text-field': txt, 'text-font': F,
          'text-size': (big ? 17 : 12) * K, 'text-max-width': 8,
          'text-variable-anchor': ['top', 'right', 'left', 'bottom'], 'text-radial-offset': theme.ui !== 'gta' ? 1.05 : 1.15, 'text-justify': 'auto',
          'text-optional': true, 'symbol-sort-key': ['get', 'rank'] },
        paint: halo
      })),
      { id: 'place-small', type: 'symbol', source: 'omt', 'source-layer': 'place',
        filter: cls('suburb', 'neighbourhood', 'quarter', 'village', 'hamlet'), minzoom: 10,
        layout: { 'text-field': txt, 'text-font': FB, 'text-size': (big ? 22 : 14) * K, 'text-letter-spacing': big ? 0.05 : 0 },
        paint: halo },
      { id: 'place-big', type: 'symbol', source: 'omt', 'source-layer': 'place',
        filter: cls('city', 'town', 'country', 'state', 'continent'),
        layout: { 'text-field': theme.placeUpper ? ['match', ['get', 'class'], ['city', 'town'], ['upcase', name], name] : txt, 'text-font': FB,   // French town signs are in capitals
          'text-size': ['interpolate', ['linear'], ['zoom'], 3, (theme.placeInk ? 11 : 14) * K, 10, (big ? 26 : theme.placeInk ? 16 : 20) * K], 'text-letter-spacing': big ? 0.05 : 0,
          // country styles: towns and cities are written on that country's town sign
          ...(theme.placeInk ? { 'icon-image': ['match', ['get', 'class'], ['city', 'town'], 'shield-town', ''], 'icon-text-fit': 'both', 'icon-text-fit-padding': [4, 8, 3, 8] } : {}) },
        paint: theme.placeInk ? { ...halo, 'text-color': ['match', ['get', 'class'], ['city', 'town'], theme.placeInk, C.label], 'text-halo-width': ['match', ['get', 'class'], ['city', 'town'], 0, 1.8] } : halo }
    );
  }

  return {
    version: 8,
    glyphs: FONT_URL,
    sources: { omt: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' },
      ...(OVB_ON && !mini ? { ovb: { type: 'vector', url: ovbUrl(), attribution: '<a href="https://overturemaps.org">Overture Maps</a>' } } : {}) },
    light: { anchor: 'viewport', color: C.light, intensity: 0.3, position: [1.3, 210, 35] },
    layers
  };
}

// ---------- place icons ----------
// Glyphs are 24x24, drawn filled (even-odd) so cut-outs stay crisp at small sizes.
const GLYPH = {
  food: 'M5 2h1.8v6.5h1.5V2h1.8v6.5h1.5V2h1.8v7.5a3.3 3.3 0 01-2.7 3.25V22H7.7v-9.25A3.3 3.3 0 015 9.5zM16 2c2.6 0 4 3.4 4 8v3h-1.5v9H16z',
  burger: 'M3 10.5C3 6.4 7 4 12 4s9 2.4 9 6.5zM2.5 12.5h19V15h-19zM3.5 16.5h17A3.5 3.5 0 0117 20H7a3.5 3.5 0 01-3.5-3.5z',
  coffee: 'M3 8h13v5a5 5 0 01-5 5H8a5 5 0 01-5-5zm13 1h1.5a3 3 0 010 6H16v-2h1.5a1 1 0 000-2H16zM3 19.5h14V22H3zM7 2l1.6 1.2-.8 2.3H6.2l.8-2.3zm4 0l1.6 1.2-.8 2.3h-1.6l.8-2.3z',
  cocktail: 'M3 3h18l-7.5 9v7H17v2.5H7V19h3.5v-7zm4.4 2.2l2 2.3h5.2l2-2.3z',
  pint: 'M5 2h11v3.5h2.2A2.8 2.8 0 0121 8.3v5.4a2.8 2.8 0 01-2.8 2.8H16V22H5zm11 5.8v6.4h2a.8.8 0 00.8-.8V8.6a.8.8 0 00-.8-.8z',
  bread: 'M6.5 3h11A4.5 4.5 0 0120 11v10H4V11a4.5 4.5 0 012.5-8zM8 9v2h2V9zm3.5 0v2h2V9zM15 9v2h2V9z',
  icecream: 'M6.5 9.8a5.5 5.5 0 0111 0zM5.8 11.6h12.4L12 23z',
  bed: 'M2 5h2.8v7.5H21.2A.8.8 0 0122 13.3V20h-2.8v-2.5H4.8V20H2zM6.5 8.2h5.5v3.3H6.5z',
  bag: 'M5 8h14l-1.2 13H6.2zM8.5 8V6.5a3.5 3.5 0 017 0V8h-2.2V6.5a1.3 1.3 0 00-2.6 0V8z',
  tshirt: 'M8.5 3L2 6.3l2.2 5.2 3-1.3V21h9.6V10.2l3 1.3L22 6.3 15.5 3c-.6 1.6-2 2.6-3.5 2.6S9.1 4.6 8.5 3z',
  shoe: 'M2 9h5.5c1 2 2.8 3 5 3.3l5.8 1c2.2.4 3.7 1.8 3.7 3.7V19H2z',
  basket: 'M7.2 2.5L3.6 9H1.5v3.2h1.1l2 9.3h14.8l2-9.3h1.1V9h-2.1l-3.6-6.5-2 1.1L17.7 9H6.3l2.9-5.4zM7.5 13.5h2.2v5H7.5zm3.4 0h2.2v5h-2.2zm3.4 0h2.2v5h-2.2z',
  fuel: 'M3.5 2.5h10v19h-10zm2.2 2.2v5.2h5.6V4.7zM15 6.5l1.6-1.6 4.4 4.4V18a3 3 0 01-6 0v-4.5h-.5v-2.3h2.8V18a.7.7 0 001.4 0v-7.8z',
  scissors: 'M6.5 2.5a3.8 3.8 0 013.2 5.9L12.3 11 19 4.3h3.3L9.7 16.9a3.8 3.8 0 11-3.2-1.9 3.6 3.6 0 011.4.3l2.3-2.3-2.3-2.3A3.8 3.8 0 116.5 2.5zm0 2.4a1.4 1.4 0 100 2.8 1.4 1.4 0 000-2.8zm0 12.5a1.4 1.4 0 100 2.8 1.4 1.4 0 000-2.8zm7.6-4.1l8.2 8.2H19l-6.5-6.6z',
  polish: 'M10 2h4v5.2h-4zM8.8 8.3h6.4v2.3a3 3 0 011.6 2.6V20a2 2 0 01-2 2H9.2a2 2 0 01-2-2v-6.8a3 3 0 011.6-2.6z',
  pill: 'M14.8 3.7a5.2 5.2 0 017.4 7.4L11.1 22.2a5.2 5.2 0 01-7.4-7.4zm-3.3 6.7L6 15.9a2.6 2.6 0 003.7 3.7l5.5-5.5z',
  cross: 'M8.8 2.5h6.4v6.3h6.3v6.4h-6.3v6.3H8.8v-6.3H2.5V8.8h6.3z',
  tooth: 'M7 2.5c2 0 3 1 5 1s3-1 5-1c3 0 4.8 2.5 4.8 5.6 0 3-1.6 4.6-2.1 7.2S18.6 22 16.9 22c-2.1 0-2-5.3-4.9-5.3S9.2 22 7.1 22c-1.7 0-2.3-4.1-2.8-6.7S2.2 11.1 2.2 8.1C2.2 5 4 2.5 7 2.5z',
  bank: 'M14.5 2.5a5 5 0 00-5 5V11H7v2.5h2.5V18H6v3.5h13V18h-6.5v-4.5H16V11h-3.5V7.5a2 2 0 013.5-1.3l2-2A5 5 0 0014.5 2.5z',
  church: 'M10 1.5h4v5h5V11h-5v11.5h-4V11H5V6.5h5z',
  school: 'M12 3L.5 8.5 12 14l9.3-4.4V16h2.2V8.5zM5 12.4V17c0 1.8 3.1 3.2 7 3.2s7-1.4 7-3.2v-4.6l-7 3.4z',
  book: 'M2.5 4h7a3 3 0 012.5 1.3A3 3 0 0114.5 4h7v15.5h-7a2 2 0 00-2.5 1.7 2 2 0 00-2.5-1.7h-7zM4.7 6.2v11.1h4.8c.4 0 .8 0 1.2.2V7.4a1.2 1.2 0 00-1.2-1.2zm14.6 0h-4.8a1.2 1.2 0 00-1.2 1.2v10.1c.4-.2.8-.2 1.2-.2h4.8z',
  bus: 'M5 2.5h14A2.5 2.5 0 0121.5 5v12a2 2 0 01-1.5 1.9V21.5h-3.2v-2.3H7.2v2.3H4V18.9A2 2 0 012.5 17V5A2.5 2.5 0 015 2.5zM5 5.5V11h14V5.5zm1.8 8a1.6 1.6 0 100 3.2 1.6 1.6 0 000-3.2zm10.4 0a1.6 1.6 0 100 3.2 1.6 1.6 0 000-3.2z',
  rail: 'M2 7.5L12 3l10 4.5-1 1.6L12 5 3 9.1zM2 10.5h20v2.2H8.6l11 3.9-.8 2.1L5.9 14.1v-1.4H2zM22 18.2v2.3H2v-2.2h13.4L4.5 14.4l.8-2.1 13 4.6v1.3z',
  plane: 'M21.5 16.5v-2.3L13.5 9V3.8a1.6 1.6 0 00-3.2 0V9l-8 5.2v2.3l8-2.5v5.2l-2.2 1.6v1.8l4-1.2 4 1.2v-1.8l-2.2-1.6V14z',
  car: 'M5 11l1.6-4.8A2 2 0 018.5 5h7a2 2 0 011.9 1.2L19 11a2 2 0 012 2v5h-2v2.5h-3.2V18H8.2v2.5H5V18H3v-5a2 2 0 012-2zm2.2 0h9.6l-1.2-3.8H8.4zM6.8 12.8a1.6 1.6 0 100 3.2 1.6 1.6 0 000-3.2zm10.4 0a1.6 1.6 0 100 3.2 1.6 1.6 0 000-3.2z',
  spanner: 'M21.6 6.3a5.8 5.8 0 01-7.9 6.6l-8 8a2.3 2.3 0 01-3.3-3.3l8-8a5.8 5.8 0 016.6-7.9l-3.5 3.5.5 3.1 3.1.5z',
  post: 'M2 5h20v14H2zm2.3 2.3v.6l7.7 5.3 7.7-5.3v-.6L12 12.6z',
  police: 'M12 1.5l9.5 3.2v6.4c0 5.8-4 10.2-9.5 11.4C6.5 21.3 2.5 16.9 2.5 11.1V4.7zm0 5l-1.4 3.2-3.4.3 2.6 2.3-.8 3.4L12 14l3 1.7-.8-3.4 2.6-2.3-3.4-.3z',
  hall: 'M12 1.5l10.5 5.2v2.6h-21V6.7zM3.5 10.5h3.2v7.5H3.5zm6.9 0h3.2v7.5h-3.2zm6.9 0h3.2v7.5h-3.2zM1.5 19.2h21v3.3h-21z',
  star: 'M12 1.8l3 6.4 7 .8-5.2 4.8 1.4 7-6.2-3.6-6.2 3.6 1.4-7L2 9l7-.8z',
  film: 'M2.5 3.5h19v17h-19zm2.2 2.2v2.2h2.2V5.7zm0 4.4v2.2h2.2v-2.2zm0 4.4v2.2h2.2v-2.2zm12.4-8.8v2.2h2.2V5.7zm0 4.4v2.2h2.2v-2.2zm0 4.4v2.2h2.2v-2.2zM9.1 5.7v12.6h5.8V5.7z',
  dumbbell: 'M.8 9.5h2.4V7.3h3.3v9.4H3.2v-2.2H.8zM7.8 5h3.3v14H7.8zm5.1 0h3.3v14h-3.3zm4.6 2.3h3.3v2.2h2.4v5h-2.4v2.2h-3.3zM11.1 10.7h1.8v2.6h-1.8z',
  phone: 'M7 .8h10A2.2 2.2 0 0119.2 3v18a2.2 2.2 0 01-2.2 2.2H7A2.2 2.2 0 014.8 21V3A2.2 2.2 0 017 .8zm.2 3v13.8h9.6V3.8zm4.8 15.2a1.2 1.2 0 100 2.4 1.2 1.2 0 000-2.4z',
  headphones: 'M12 2.5a9.5 9.5 0 00-9.5 9.5v7.5A2.5 2.5 0 005 22h3.5v-9H4.8V12a7.2 7.2 0 0114.4 0v1h-3.7v9H19a2.5 2.5 0 002.5-2.5V12A9.5 9.5 0 0012 2.5z',
  heart: 'M12 21.5l-1.6-1.4C4.8 15.2 1.5 12.3 1.5 8.4 1.5 5.3 4 2.8 7.1 2.8c1.9 0 3.7.9 4.9 2.2 1.2-1.3 3-2.2 4.9-2.2 3.1 0 5.6 2.5 5.6 5.6 0 3.9-3.3 6.8-8.9 11.7z',
  gift: 'M2.5 7.5h19v4.3h-19zm1 5.5h7.3v8.5H3.5zm9.7 0h7.3v8.5h-7.3zM10.8 7.5h2.4v4.3h-2.4zm1.2 0C10.7 4.5 7 2.6 5.6 4.3S6.9 7.5 12 7.5zm0 0c1.3-3 5-4.9 6.4-3.2S17.1 7.5 12 7.5z',
  diamond: 'M6 3h12l4.5 6.3L12 21.8 1.5 9.3z',
  laundry: 'M4 1.5h16v21H4zm2.2 5v13.8h11.6V6.5zM12 8.8a4.4 4.4 0 110 8.8 4.4 4.4 0 010-8.8zM6.5 2.8h2.2V5H6.5zm3.3 0H12V5H9.8z',
  key: 'M7.5 7a5.5 5.5 0 015.2 3.7H22v3.6h-2v3h-3.3v-3h-4A5.5 5.5 0 117.5 7zm0 3.3a2.2 2.2 0 100 4.4 2.2 2.2 0 000-4.4z',
  dot: 'M12 5.5a6.5 6.5 0 110 13 6.5 6.5 0 010-13z',
  home: 'M12 2.2l10.3 9-1.7 1.9-1.6-1.4V21.5h-5.6v-6.3h-2.8v6.3H5V11.7l-1.6 1.4-1.7-1.9z',
  work: 'M8.3 2.5h7.4v3.3H21.5v15.7h-19V5.8h5.8zm2.3 2.1v1.2h2.8V4.6zM2.5 11.3h19v2.2h-19z',
  person: 'M12 2.2a4.8 4.8 0 110 9.6 4.8 4.8 0 010-9.6zM2.8 22c0-5 4.1-8.2 9.2-8.2s9.2 3.2 9.2 8.2z',
  tree: 'M12 1.5l6.3 8.3h-2.6l4.3 5.7h-6.3V22.5h-3.4v-7H4l4.3-5.7H5.7z',
  parking: 'M5 2.5h8.2a6.2 6.2 0 010 12.4H9.6v6.6H5zm4.6 4.3v3.8h3.6a1.9 1.9 0 000-3.8z',
  umbrella: 'M12 1.8A10.2 10.2 0 0122.2 12h-9.1v7.4a2.6 2.6 0 01-5.2 0v-1.2h2.3v1.2a.4.4 0 00.7 0V12H1.8A10.2 10.2 0 0112 1.8z',
  paw: 'M12 11c3.1 0 6.6 4 6.6 6.9 0 2.2-1.8 3.3-3.6 3.3-1.2 0-2-.7-3-.7s-1.8.7-3 .7c-1.8 0-3.6-1.1-3.6-3.3C5.4 15 8.9 11 12 11zM4.8 6.6a2.3 2.9 0 110 5.8 2.3 2.9 0 010-5.8zm14.4 0a2.3 2.9 0 110 5.8 2.3 2.9 0 010-5.8zM8.9 2a2.4 3 0 110 6 2.4 3 0 010-6zm6.2 0a2.4 3 0 110 6 2.4 3 0 010-6z',
  controller: 'M7 5.8h10a5.2 5.2 0 015.2 5l.4 6.3a2.6 2.6 0 01-4.5 1.9L15.4 16H8.6L5.9 19a2.6 2.6 0 01-4.5-1.9l.4-6.3A5.2 5.2 0 017 5.8zm-.6 3.1v1.9H4.5v2.1h1.9v1.9h2.1v-1.9h1.9v-2.1H8.5V8.9zm9.3.2a1.4 1.4 0 100 2.8 1.4 1.4 0 000-2.8zm-2.7 2.7a1.4 1.4 0 100 2.8 1.4 1.4 0 000-2.8z',
  note: 'M8.8 3.6L21.2 1.5v14.6a3.4 3.4 0 11-2.3-3.2V6.1l-7.8 1.4V18a3.4 3.4 0 11-2.3-3.2z',
  camera: 'M8 3.5h8l1.6 2.6h3.6a1.3 1.3 0 011.3 1.3v11.8a1.3 1.3 0 01-1.3 1.3H2.8a1.3 1.3 0 01-1.3-1.3V7.4a1.3 1.3 0 011.3-1.3h3.6zm4 4.6a4.7 4.7 0 100 9.4 4.7 4.7 0 000-9.4z',
  flag: 'M4.5 1.5h2.4v21H4.5zm3.6 1h12.6l-3.1 5.2 3.1 5.2H8.1z',
  glasses: 'M6 7.8a4.6 4.6 0 110 9.2 4.6 4.6 0 010-9.2zm0 2.6a2 2 0 100 4 2 2 0 000-4zm12-2.6a4.6 4.6 0 110 9.2 4.6 4.6 0 010-9.2zm0 2.6a2 2 0 100 4 2 2 0 000-4zM9.5 11h5v2.6h-5z',
  ball: 'M12 1.8a10.2 10.2 0 110 20.4 10.2 10.2 0 010-20.4zm0 5.4L8.2 10l1.5 4.5h4.6l1.5-4.5z',
  monument: 'M10.5 1.5h3l1.6 16H8.9zM5.5 18.5h13v4h-13z',
  bike: 'M5.8 11.2a4.6 4.6 0 110 9.2 4.6 4.6 0 010-9.2zm0 2a2.6 2.6 0 100 5.2 2.6 2.6 0 000-5.2zm12.4-2a4.6 4.6 0 110 9.2 4.6 4.6 0 010-9.2zm0 2a2.6 2.6 0 100 5.2 2.6 2.6 0 000-5.2zM8.5 4.5h4.2v2h-1.2l.9 2.2h5l-1-2.2h-1.6v-2h2.9l3.6 8.2-1.8.8-1.2-2.7-3.9 5.7h-2.5L9.6 8.6l-2.4 6.7-1.9-.7 3.2-8.2z',
  anchor: 'M12 1.2a2.4 2.4 0 011 4.6v1.7h3.5v2H13v10.3a6.3 6.3 0 005.1-4.9h-2.3l3.6-4 3.6 4h-2.6a8.6 8.6 0 01-8.4 7.5 8.6 8.6 0 01-8.4-7.5H1L4.6 11l3.6 4H5.9a6.3 6.3 0 005.1 4.9V9.5H7.5v-2H11V5.8a2.4 2.4 0 011-4.6z',
  castle: 'M2.5 21.5V7.5h3.2V10h2.1V7.5H11V10h2V7.5h3.2V10h2.1V7.5h3.2v14h-6.8v-4.6a2.7 2.7 0 00-5.4 0v4.6z',
  grave: 'M6.5 20.5V8.8a5.5 5.5 0 0111 0v11.7zm4.3-12.2v2.2H8.6v2.2h2.2v4.6h2.4v-4.6h2.2v-2.2h-2.2V8.3zM3.5 20.5h17v2h-17z',
  info: 'M12 1.8a10.2 10.2 0 110 20.4 10.2 10.2 0 010-20.4zm-1.3 8v8.6h2.6V9.8zM12 5a1.6 1.6 0 100 3.2A1.6 1.6 0 0012 5z',
  briefcase: 'M8.3 3h7.4v3.3H21.5v14.2h-19V6.3h5.8zm2.3 2.1v1.2h2.8V5.1zM2.5 11.5h19v2h-19z',
  speedcam: 'M3 8.2h12.6v8.6H3zm4.2 1.9a2.4 2.4 0 100 4.8 2.4 2.4 0 000-4.8zM16.4 10.3l5-2.3v9l-5-2.3zM5 4.5h5.2v2.6H5zM8 17.6h2.6v4.4H8z',
  // mobile camera van: van body + cab, wheels cut out, camera box on the roof
  mobcam: 'M1.5 9h13.5v8H1.5zM15 11h4.3l3.2 3.4V17H15zM4 17a2.4 2.4 0 104.8 0 2.4 2.4 0 00-4.8 0zm11.2 0a2.4 2.4 0 104.8 0 2.4 2.4 0 00-4.8 0zM4 4h7v3.6H4zm7.6 1l2.4-1.2v3.6l-2.4-1.2z'
};
// which glyph for a place: subclass first (most shops are class "shop"), then class
const BY_SUB = { clothes: 'tshirt', boutique: 'tshirt', fashion: 'tshirt', shoes: 'shoe', gift: 'gift', charity: 'heart', second_hand: 'heart',
  mobile_phone: 'phone', electronics: 'headphones', computer: 'headphones', travel_agency: 'plane', beauty: 'polish', cosmetics: 'polish',
  massage: 'polish', nails: 'polish', tanning: 'polish', hairdresser: 'scissors', barber: 'scissors', jewelry: 'diamond', bakery: 'bread',
  supermarket: 'basket', convenience: 'basket', butcher: 'basket', greengrocer: 'basket', newsagent: 'book', books: 'book', stationery: 'book',
  laundry: 'laundry', dry_cleaning: 'laundry', estate_agent: 'key', alcohol: 'pint', wine: 'pint', car: 'car', car_repair: 'spanner',
  tyres: 'spanner', bicycle: 'spanner', fast_food: 'burger', ice_cream: 'icecream', cafe: 'coffee', pub: 'pint', bar: 'cocktail',
  pharmacy: 'pill', chemist: 'pill', doctors: 'cross', hospital: 'cross', clinic: 'cross', dentist: 'tooth', optician: 'glasses', tattoo: 'polish', pet: 'paw', toys: 'controller', video_games: 'controller', photo: 'camera', camera: 'camera', hifi: 'headphones', doityourself: 'spanner', hardware: 'spanner', paint: 'spanner', locksmith: 'key', garden_centre: 'tree', florist: 'gift', confectionery: 'gift', chocolate: 'gift', sports: 'dumbbell', outdoor: 'dumbbell', mall: 'bag', department_store: 'bag', wholesale: 'basket', frozen_food: 'basket', deli: 'basket', kiosk: 'basket', motorcycle: 'car', car_parts: 'spanner', tram_stop: 'rail', musical_instrument: 'note', artwork: 'star', viewpoint: 'camera', miniature_golf: 'flag', golf_course: 'flag', caravan_site: 'bed', camp_site: 'bed', nursing_home: 'cross', courthouse: 'hall', parcel_locker: 'post', taxi: 'car', estate_agent: 'key', dock: 'anchor', marina: 'anchor', ruins: 'castle',
  bus_station: 'bus', bus_stop: 'bus', station: 'rail', halt: 'rail', cinema: 'film', theatre: 'star', fitness_centre: 'dumbbell', gym: 'dumbbell',
  post_office: 'post', police: 'police', townhall: 'hall', community_centre: 'hall', library: 'book', bank: 'bank', place_of_worship: 'church' };
const BY_CLASS = { restaurant: 'food', fast_food: 'burger', cafe: 'coffee', bakery: 'bread', ice_cream: 'icecream', bar: 'cocktail', beer: 'pint',
  lodging: 'bed', campsite: 'bed', shop: 'bag', clothing_store: 'tshirt', shoe_shop: 'shoe', jewelry: 'diamond', gift: 'gift', books: 'book',
  furniture: 'bag', hardware: 'spanner', florist: 'gift', grocery: 'basket', butcher: 'basket', alcohol_shop: 'pint', fuel: 'fuel',
  school: 'school', college: 'school', kindergarten: 'school', library: 'book', place_of_worship: 'church', hospital: 'cross', doctors: 'cross',
  dentist: 'tooth', pharmacy: 'pill', veterinary: 'cross', bank: 'bank', railway: 'rail', bus: 'bus', attraction: 'star', museum: 'star',
  art_gallery: 'star', cinema: 'film', theatre: 'star', hairdresser: 'scissors', post: 'post', police: 'police', fire_station: 'police',
  town_hall: 'hall', car: 'car', car_repair: 'spanner', sports: 'dumbbell', fitness: 'dumbbell', stadium: 'star', swimming_pool: 'dumbbell',
  golf: 'star', playground: 'star', laundry: 'laundry', mobile_phone: 'phone', aerialway: 'star', ferry_terminal: 'plane', airport: 'plane', parking: 'parking', bicycle_parking: 'parking', park: 'tree', office: 'briefcase', pitch: 'ball', monument: 'monument', bicycle_rental: 'bike', bicycle: 'bike', harbor: 'anchor', sports_centre: 'dumbbell', music: 'note', castle: 'castle', cemetery: 'grave', cycling: 'bike', running: 'dumbbell', escape_game: 'controller', picnic_site: 'tree', water_park: 'umbrella', hackerspace: 'controller', tennis: 'ball', cricket: 'ball', rugby_union: 'ball', sailing: 'anchor', swimming: 'dumbbell', zoo: 'paw', dog_park: 'paw', information: 'info', speed_camera: 'speedcam', mobile_camera: 'mobcam', motorcycle_parking: 'parking', charging_station: 'fuel' };
// [GTA pastel badge, UK solid circle]
const TINT = {
  parking: ['#7cb8ff', '#3367d6'], glasses: ['#9ec5ff', '#1a73e8'], ball: ['#86e0a3', '#188038'], monument: ['#ffe27a', '#5f6368'],
  bike: ['#86e0a3', '#188038'], anchor: ['#9ec5ff', '#1a73e8'], castle: ['#ffe27a', '#5f6368'], grave: ['#d0d0d0', '#5f6368'],
  info: ['#9ec5ff', '#5f6368'], briefcase: ['#e0e0e0', '#5f6368'], speedcam: ['#ff7b7b', '#f29900'], mobcam: ['#ffc04d', '#c2410c'],
  controller: ['#c9b2ff', '#a142f4'], note: ['#c9b2ff', '#a142f4'], flag: ['#86e0a3', '#188038'], paw: ['#ffe27a', '#188038'],
  tree: ['#86e0a3', '#188038'], umbrella: ['#9ec5ff', '#1a73e8'], camera: ['#ffffff', '#5f6368'],
  food: ['#9ec5ff', '#e8710a'], burger: ['#9ec5ff', '#e8710a'], coffee: ['#c9b2ff', '#e8710a'], bread: ['#ffe27a', '#e8710a'], icecream: ['#ffc2dc', '#e8710a'],
  cocktail: ['#ffffff', '#e8710a'], pint: ['#ffe27a', '#e8710a'], bed: ['#86e0a3', '#d6336c'],
  bag: ['#ffffff', '#1a73e8'], tshirt: ['#ffffff', '#1a73e8'], shoe: ['#ffffff', '#1a73e8'], basket: ['#ffffff', '#1a73e8'], gift: ['#ffe27a', '#1a73e8'],
  heart: ['#ffb3c8', '#1a73e8'], phone: ['#86e0a3', '#1a73e8'], headphones: ['#ffe27a', '#1a73e8'], diamond: ['#86e0a3', '#1a73e8'],
  laundry: ['#9ec5ff', '#1a73e8'], key: ['#ffe27a', '#1a73e8'],
  scissors: ['#9ec5ff', '#a142f4'], polish: ['#d6b8ff', '#a142f4'],
  pill: ['#d6b8ff', '#d93025'], cross: ['#ffb3c8', '#d93025'], tooth: ['#ffffff', '#d93025'],
  bank: ['#86e0a3', '#188038'], fuel: ['#9ec5ff', '#5f6368'], car: ['#ffffff', '#5f6368'], spanner: ['#9ec5ff', '#5f6368'],
  bus: ['#9ec5ff', '#1f78b4'], rail: ['#ff8a8a', '#e2363a'], plane: ['#9ec5ff', '#1f78b4'],
  post: ['#ffe27a', '#5f6368'], police: ['#9ec5ff', '#1f4e9c'], hall: ['#86e0a3', '#5f6368'], book: ['#ffffff', '#7b5ea7'],
  school: ['#ffe27a', '#7b5ea7'], church: ['#ffffff', '#5f6368'],
  star: ['#ffe27a', '#12938d'], film: ['#ffe27a', '#12938d'], dumbbell: ['#9ec5ff', '#12938d'], dot: ['#ffffff', '#757575']
};
const OCTAGON = new Set(['bank', 'bag', 'basket', 'gift', 'phone', 'diamond']);

function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function octagon(g, x, y, s) { const k = s * 0.3; g.beginPath(); g.moveTo(x + k, y); g.lineTo(x + s - k, y); g.lineTo(x + s, y + k); g.lineTo(x + s, y + s - k); g.lineTo(x + s - k, y + s); g.lineTo(x + k, y + s); g.lineTo(x, y + s - k); g.lineTo(x, y + k); g.closePath(); }
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }

function addShield(map, id, theme) {
  const own = /^shield-/.test(id) && window.VI_SKINS?.[theme.ui]?.shield?.(id);   // country styles draw their own road number signs
  if (own) { map.addImage(id, own.img, own.opts); return true; }
  const R = 2, S = 24 * R, [c, g] = canvas(S, S);
  const uk = theme.ui === 'uk';
  const spec = {
    'shield-m': ['#1f5da8', '#ffffff'], 'shield-t': ['#00703c', '#ffffff'],
    'shield-a': ['#ffffff', '#000000'], 'shield-b': ['#ffffff', '#000000']
  }[id];
  if (!spec) return false;
  roundRect(g, 1.5 * R, 1.5 * R, S - 3 * R, S - 3 * R, 4 * R); g.fillStyle = spec[0]; g.fill();
  g.lineWidth = 1.6 * R; g.strokeStyle = spec[1]; g.stroke();
  { roundRect(g, .4 * R, .4 * R, S - .8 * R, S - .8 * R, 5 * R); g.lineWidth = .8 * R; g.strokeStyle = 'rgba(0,0,0,.6)'; g.stroke(); }
  map.addImage(id, g.getImageData(0, 0, S, S), { pixelRatio: R, stretchX: [[6 * R, 18 * R]], stretchY: [[6 * R, 18 * R]], content: [5 * R, 5 * R, 19 * R, 19 * R] });
  return true;
}
function addPoi(map, id, theme) {
  // id = poi-<class>-<subclass>
  const [, cls = '', sub = ''] = id.match(/^poi-([^-]*)-?(.*)$/) || [];
  if (cls === 'railway' && !/station|halt/.test(sub)) { const [c, g] = canvas(2, 2); map.addImage(id, g.getImageData(0, 0, 2, 2)); return true; }
  const key = BY_SUB[sub] || BY_CLASS[cls] || 'dot';
  const [gtaBg, ukBg] = TINT[key] || TINT.dot;
  const R = 2, glyph = new Path2D(GLYPH[key]);
  const skin = window.VI_SKINS?.[theme.ui];
  if (skin) {   // badges drawn in skins.js
    const S = 32 * R, [c, g] = canvas(S, S);
    skin.badge(g, S, R, glyph, TINT[key] || TINT.dot, key);
    map.addImage(id, g.getImageData(0, 0, S, S), { pixelRatio: R });
    return true;
  }
  if (theme.ui === 'px') {
    // Pixel Quest: square badge, hard black outline, solid drop shadow offset down-right (no blur), chunky glyph
    const S = 30 * R, [c, g] = canvas(S, S), w = 22 * R, o = (S - w) / 2;   // badge centred on the point, shadow hangs off bottom right
    g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(o + 2 * R, o + 2 * R, w, w);
    g.fillStyle = '#111111'; g.fillRect(o, o, w, w);
    g.fillStyle = gtaBg; g.fillRect(o + 2 * R, o + 2 * R, w - 4 * R, w - 4 * R);
    g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(o + 2 * R, o + 2 * R, w - 4 * R, 2 * R);   // pixel highlight
    g.save(); g.translate(o + w / 2 - 7.5 * R, o + w / 2 - 7.5 * R); g.scale(15 / 24 * R, 15 / 24 * R); g.fillStyle = '#111111'; g.fill(glyph, 'evenodd'); g.restore();
    map.addImage(id, g.getImageData(0, 0, S, S), { pixelRatio: R });
  } else if (theme.ui !== 'gta') {
    // Google-style: solid colour circle, white ring, bold white glyph, little shadow
    const S = 30 * R, [c, g] = canvas(S, S);
    g.beginPath(); g.arc(S / 2, S / 2 + R, 13 * R, 0, 7); g.fillStyle = 'rgba(0,0,0,.28)'; g.fill();
    g.beginPath(); g.arc(S / 2, S / 2, 13 * R, 0, 7); g.fillStyle = '#ffffff'; g.fill();
    g.beginPath(); g.arc(S / 2, S / 2, 11.2 * R, 0, 7); g.fillStyle = ukBg; g.fill();
    g.save(); g.translate(S / 2 - 7.5 * R, S / 2 - 7.5 * R); g.scale(15 / 24 * R, 15 / 24 * R); g.fillStyle = '#ffffff'; g.fill(glyph, 'evenodd'); g.restore();
    map.addImage(id, g.getImageData(0, 0, S, S), { pixelRatio: R });
  } else {
    // GTA blip style: pastel badge, thick black outline, chunky black glyph
    const S = 32 * R, [c, g] = canvas(S, S), o = 3 * R, w = S - 2 * o;
    const shape = () => OCTAGON.has(key) ? octagon(g, o, o, w) : roundRect(g, o, o, w, w, 7 * R);
    g.save(); g.translate(0, 1.5 * R); shape(); g.fillStyle = 'rgba(0,0,0,.45)'; g.fill(); g.restore();
    shape(); g.fillStyle = gtaBg; g.fill(); g.lineWidth = 1.7 * R; g.strokeStyle = '#111111'; g.lineJoin = 'round'; g.stroke();
    g.save(); g.translate(S / 2 - 8.5 * R, S / 2 - 8.5 * R); g.scale(17 / 24 * R, 17 / 24 * R); g.fillStyle = '#111111'; g.fill(glyph, 'evenodd'); g.restore();
    map.addImage(id, g.getImageData(0, 0, S, S), { pixelRatio: R });
  }
  return true;
}
function addMissingImage(map, id, theme) {
  if (map.hasImage(id)) return;
  const pat = /^pat-/.test(id) && window.VI_SKINS?.[theme.ui]?.pattern?.(theme, id);   // repeating map textures (pines, grid sea, paper)
  if (pat) { map.addImage(id, pat, { pixelRatio: 2 }); return; }
  try { if (!addShield(map, id, theme) && !addPoi(map, id, theme)) { const [c, g] = canvas(2, 2); map.addImage(id, g.getImageData(0, 0, 2, 2)); } } catch {}
}

window.VI_THEMES = THEMES;
// Map Select families, in order. cat groups them (more countries / games can join later).
// auto: 'system' follows the device dark mode, 'sun' uses sunset/sunrise at your location.
window.VI_FAMILIES = [
  { id: 'standard', name: 'Standard', cat: 'Standard', ui: 'std', variants: [['light', 'Light', 'std-light'], ['dark', 'Dark', 'std-dark']], auto: 'system' },
  { id: 'contrast', name: 'High Contrast', cat: 'Standard', ui: 'hc', theme: 'hc' },
  { id: 'uk', name: 'UK Roads', cat: 'Countries', ui: 'uk', theme: 'uk' },
  { id: 'usa', name: 'USA Roads', cat: 'Countries', ui: 'usa', theme: 'usa' },
  { id: 'germany', name: 'Germany', cat: 'Countries', ui: 'ger', theme: 'ger' },
  { id: 'france', name: 'France', cat: 'Countries', ui: 'fra', theme: 'fra' },
  { id: 'gta6', name: 'GTA VI', cat: 'Games', ui: 'gta', variants: [['day', 'Day', 'vi-day'], ['night', 'Night', 'vi-night']], auto: 'sun' },
  { id: 'pixel', name: 'Pixel Quest', cat: 'Games', ui: 'px', variants: [['day', 'Day', 'px-day'], ['night', 'Night', 'px-night']], auto: 'sun' },
  { id: 'nightdrive', name: 'Night Drive', cat: 'Games', ui: 'syn', variants: [['day', 'Sunset', 'syn-day'], ['night', 'Night', 'syn-night']], auto: 'sun' },
  { id: 'winter', name: 'Winter', cat: 'Games', ui: 'snow', variants: [['day', 'Day', 'snow-day'], ['night', 'Night', 'snow-night']], auto: 'sun' },
  { id: 'atlas', name: 'Paper Atlas', cat: 'Drawn', ui: 'paper', theme: 'paper' },
  { id: 'blueprint', name: 'Blueprint', cat: 'Drawn', ui: 'blue', theme: 'blue' }
];
window.VI_GLYPH = GLYPH;
window.viTheme = id => THEMES.find(t => t.id === id) || THEMES[0];
window.makeViStyle = makeStyle;
window.viAddMissingImage = addMissingImage;
})();
