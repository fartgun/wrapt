# Downloads mobile speed camera sites into mobile-cams.json. Each safety camera partnership publishes its own list in its
# own format, so each has its own function in SOURCES below. Only lists that give a position for every site are used.
# If one source is down or its page has changed, last week's sites for that area are kept and the others still update.
#   python3 tools/fetch_mobile_cams.py            all areas
#   python3 tools/fetch_mobile_cams.py Wales      just the named areas
import html, json, os, re, sys, time, urllib.error, urllib.request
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


# area: function, bounding box (west, south, east, north: a site outside it is a typo in the source), fewest sites to accept, credit
SOURCES = {
    'Wales': (wales, (-5.4, 51.3, -2.6, 53.5), 100, 'GoSafe (gosafe.org camera map)'),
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
