# Downloads mobile speed camera sites into mobile-cams.json. Each safety camera partnership publishes its own list in its
# own format, so each has its own function in SOURCES below. Only lists that give a position for every site are used.
# If one source is down or its page has changed, last week's sites for that area are kept and the others still update.
#   python3 tools/fetch_mobile_cams.py            all areas
#   python3 tools/fetch_mobile_cams.py Scotland   just the named areas
import html, json, os, re, sys, time, urllib.error, urllib.parse, urllib.request, urllib.robotparser
from concurrent.futures import ThreadPoolExecutor
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'mobile-cams.json')
UA = 'Mozilla/5.0 (compatible; Wrapt mobile camera list; github.com/fartgun/wrapt)'


def get(url, tries=3):
    for n in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=60) as r:
                return r.read().decode('utf-8', 'replace')
        except urllib.error.HTTPError as e:
            if e.code in (403, 404, 410) or n == tries - 1: raise
        except OSError:
            if n == tries - 1: raise
        time.sleep(3 * (n + 1))


def clean(s): return re.sub(r'\s+', ' ', html.unescape(s)).strip(' ,/')


# Wales: GoSafe, the Welsh road casualty reduction partnership, lists the sites its vans currently work from
# on its camera map and updates it as sites are added or retired.
def wales():
    m = re.search(r'var pois\s*=\s*(\[.*?\]\]);', get('https://www.gosafe.org/camera-map/'), re.S)
    if not m: raise ValueError('camera list not found on the GoSafe camera map page')
    # each row: name, lat, lon, type, link, type, local authority, id, speed limit
    for r in json.loads(m.group(1)):
        if len(r) < 9 or r[3].strip().lower() != 'mobile': continue
        name = clean(r[0])
        yield r[2], r[1], r[8], '' if re.fullmatch(r'\d+', name) else name, r[6]   # some sites are only a number


# Scotland: Police Scotland's three safety camera units share one site with a page for every camera site, giving its
# type, speed limit and position. The pages are listed by unit, then by council.
SITE = 'https://www.safetycameras.gov.scot'
SCOT = SITE + '/cameras/safety-camera-locations/'


def scot_links(page, base=SCOT):
    # links can be ordinary, relative, or inside the map's script data (with escaped slashes)
    page = html.unescape(page).replace('\\/', '/')
    urls = [urllib.parse.urljoin(base, h) for h in re.findall(r'href\s*=\s*["\']?([^"\'\s>#?]+)', page, re.I)]
    urls += re.findall(r'/cameras/safety-camera-locations/[\w%.~/-]+', page)
    out = set()
    for u in urls:
        m = re.search(r'/cameras/safety-camera-locations/((?:[\w%.~-]+/?){1,3})$', u)
        if m: out.add(m.group(1).strip('/'))
    return out


# The front page draws its map with a script, so it links to nothing. The council pages below it do list their sites.
UNITS = ('north', 'east', 'west')
COUNCILS = """aberdeen aberdeen-city aberdeenshire angus argyll-and-bute city-of-edinburgh clackmannanshire dumfries-and-galloway dundee
dundee-city east-ayrshire east-dunbartonshire east-lothian east-renfrewshire edinburgh falkirk fife glasgow glasgow-city highland inverclyde
midlothian moray na-h-eileanan-siar north-ayrshire north-lanarkshire orkney-islands perth-and-kinross renfrewshire scottish-borders
shetland-islands south-ayrshire south-lanarkshire stirling west-dunbartonshire west-lothian""".split()


def scot_try(path):   # a page that may not exist
    try: return get(SCOT + path + '/')
    except urllib.error.HTTPError as e:
        if e.code in (404, 410): return ''
        raise


def scot_site(page):
    head = re.search(r'<h1[^>]*>(.*?)</h1>', page, re.S)
    text = re.sub(r'<(script|style)\b.*?</\1>', ' ', page, flags=re.S)
    text = clean(re.sub(r'<[^>]+>', ' ', text))
    if not re.search(r'Camera Type\s*:?\s*Mobile\b', text, re.I): return None
    # the page also gives the start and end of the whole route: only the plain Latitude / Longitude is the camera site
    lat = re.search(r'(?<!Start )(?<!End )\bLatitude\s*:?\s*(-?\d+\.\d+)', text)
    lon = re.search(r'(?<!Start )(?<!End )\bLongitude\s*:?\s*(-?\d+\.\d+)', text)
    if not (lat and lon and head): return None
    limit = re.search(r'Speed Limit\s*:?\s*(\d+)', text)   # "National Speed Limit" can be 60 or 70, so it is left blank
    return lon.group(1), lat.group(1), limit.group(1) if limit else '', clean(re.sub(r'<[^>]+>', ' ', head.group(1)))


def allowed(url):
    robots = urllib.robotparser.RobotFileParser()
    try: robots.parse(get(re.match(r'https?://[^/]+', url).group(0) + '/robots.txt').splitlines())
    except urllib.error.HTTPError as e:
        if e.code in (404, 410): return True   # no rules
        raise
    return robots.can_fetch(UA, url)


def scotland():
    if not allowed(SCOT): raise ValueError('robots.txt asks us not to read the site pages')
    pages, seen = {}, set()
    with ThreadPoolExecutor(4) as pool:
        for path, page in zip(UNITS, pool.map(scot_try, UNITS)): seen |= scot_links(page, SCOT + path + '/')
        councils = sorted({p for p in seen if p.count('/') == 1} | {f'{u}/{c}' for u in UNITS for c in COUNCILS})
        for path, page in zip(councils, pool.map(scot_try, councils)):
            if not page: continue
            found = {p for p in scot_links(page, SCOT + path + '/') if p.count('/') == 2}
            print(f'  Scotland: {path} lists {len(found)} sites')
            if not found: print('   links:', sorted(set(re.findall(r'(?:href|src)\s*=\s*["\']?([^"\'\s>]+)', page)))[:60])
            seen |= found
        sites = sorted(p for p in seen if p.count('/') == 2)
        print(f'  Scotland: {len(sites)} site pages')
        for path, page in zip(sites, pool.map(lambda p: get(SCOT + p + '/'), sites)): pages[path] = scot_site(page)
    print(f'  Scotland: {sum(1 for s in pages.values() if s)} are mobile sites')
    for path, s in pages.items():
        if s: yield *s, path.split('/')[1].replace('-', ' ').title().replace(' And ', ' and ')


# area: function, bounding box (west, south, east, north: a site outside it is a typo in the source), fewest sites to accept, credit
SOURCES = {
    'Wales': (wales, (-5.4, 51.3, -2.6, 53.5), 100, 'GoSafe (gosafe.org camera map)'),
    'Scotland': (scotland, (-7.7, 54.6, -0.7, 60.9), 50, 'Police Scotland Safety Cameras (safetycameras.gov.scot)'),
}


def tidy(rows, box, area):
    pts = {}
    for lon, lat, limit, name, council in rows:
        try: k = (round(float(lon), 5), round(float(lat), 5))
        except ValueError: continue
        if not (box[0] < k[0] < box[2] and box[1] < k[1] < box[3]): continue
        pts.setdefault(k, [*k, str(limit).strip(), clean(name), clean(council), area])   # both directions often share a point
    return sorted(pts.values())


def main(only):
    try:
        with open(OUT, encoding='utf-8') as f: old = json.load(f)
    except (OSError, ValueError): old = {}
    # files written before there was more than one area are all Wales
    keep = {a: [[*p[:5], a] for p in old.get('p', []) if (p[5] if len(p) > 5 else 'Wales') == a] for a in SOURCES}
    info = old.get('areas') or {'Wales': {'updated': old.get('updated', '')}}
    pts, areas, failed = [], {}, []
    for area, (fetch, box, least, credit) in SOURCES.items():
        rows, updated = keep[area], info.get(area, {}).get('updated', '')
        if not only or area in only:
            try:
                new = tidy(fetch(), box, area)
                if len(new) < max(least, len(rows) // 2): raise ValueError(f'only {len(new)} sites (had {len(rows)})')
                rows, updated = new, time.strftime('%Y-%m-%d')
            except Exception as e:
                failed.append(area); print(f'{area}: failed, keeping {len(rows)} old sites: {e!r}')
        if rows:
            areas[area] = {'source': credit, 'updated': updated, 'n': len(rows)}
            pts += rows; print(f'{area}: {len(rows)} mobile camera sites')
    if not pts: sys.exit('no sites at all, not saving')
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump({'areas': areas, 'p': pts}, f, separators=(',', ':'), ensure_ascii=False)
    if failed: sys.exit('failed: ' + ', '.join(failed))   # shows as a warning on the workflow run; the file is still good


if __name__ == '__main__': main(sys.argv[1:])
