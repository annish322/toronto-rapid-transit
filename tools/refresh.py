"""Rebuild data/streets.bin and data/places.json from City, TTC and OpenStreetMap sources.

    pip install pandas shapely pyproj mapbox-vector-tile
    python tools/refresh.py            # downloads to tools/.cache, about 130 MB
    node tools/build.mjs               # then regenerate the pages

Delete tools/.cache to fetch new copies. Station and planned-stop positions are read
from index.html (SA, GOXY, PLXY). File layouts are described in assets/walk.js.
"""
import collections, concurrent.futures, csv, datetime, gzip, io, json, math, re, struct, time, urllib.request, zipfile, zoneinfo
from pathlib import Path

import mapbox_vector_tile
import numpy as np
import pandas as pd
import pyproj
import shapely
from shapely.geometry import LineString, Point, shape
from shapely.strtree import STRtree

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / "tools/.cache"
OUT = ROOT / "data"
CACHE.mkdir(exist_ok=True)

# Coordinates are stored as 1e-5 degree steps from this corner; must match assets/walk.js.
X0, Y0 = -79.66, 43.56
KX, KY = math.cos(math.radians(43.7)) * 111320, 111132

CKAN = "https://ckan0.cf.opendata.inter.prod-toronto.ca/api/3/action/package_show?id="
SOURCES = {  # cache file: (City package, resource name)
    "ped.geojson": ("pedestrian-network", "Pedestrian Network Data - 4326.geojson"),
    "pipe.csv": ("development-pipeline", "Development Pipeline.csv"),
    "devapp.csv": ("development-applications", "Development Applications.csv"),
    "childcare.geojson": ("licensed-child-care-centres", "Child care centres - 4326.geojson"),
    "green.geojson": ("green-spaces", "Green Spaces - 4326.geojson"),
    "parksfac.geojson": ("parks-and-recreation-facilities", "Parks and Recreation Facilities - 4326.geojson"),
    "schools.geojson": ("school-locations-all-types", "School locations-all types data - 4326.geojson"),
    "libs.geojson": ("library-branch-general-information", "tpl-branch-general-information - 4326.geojson"),
    "hoods.geojson": ("neighbourhoods", "Neighbourhoods - 4326.geojson"),
    "ttc.zip": ("ttc-routes-and-schedules", "TTC Routes and Schedules Data"),
}
# Hospitals with acute care, as OpenStreetMap names them. Check this list by hand when it changes.
ACUTE = {
    "Etobicoke General Hospital", "Hennick Humber Hospital", "St. Joseph's Health Centre", "Toronto Western Hospital",
    "Mount Sinai Hospital", "Toronto General Hospital", "Hospital for Sick Children",
    "Sunnybrook Health Sciences Centre - Bayview Campus", "St. Michael's Hospital", "North York General Hospital",
    "Michael Garron Hospital", "Scarborough Health Network - Birchmount Hospital",
    "Scarborough Health Network - General Campus", "Scarborough Health Network - Centenary Hospital",
}


def fetch(url, tries=4):
    for k in range(tries):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"}), timeout=300).read()
        except OSError:
            if k == tries - 1:
                raise
            time.sleep(2**k)


def download():
    for name, (package, resource) in SOURCES.items():
        if (CACHE / name).exists():
            continue
        found = [r["url"] for r in json.loads(fetch(CKAN + package))["result"]["resources"] if r["name"] == resource]
        if not found:
            raise SystemExit(f"The City no longer lists “{resource}” in {package}. Update SOURCES.")
        (CACHE / name).write_bytes(fetch(found[0]))
        print("downloaded", name)


def features(name):
    return json.loads((CACHE / name).read_text())["features"]


def tile_pois():
    """Points of interest from OpenFreeMap's OpenStreetMap tiles: [lon, lat, class, subclass, name]."""
    cached = CACHE / "poi.json"
    if cached.exists():
        return json.loads(cached.read_text())
    n = 2**14
    template = json.loads(fetch("https://tiles.openfreemap.org/planet"))["tiles"][0]
    column = lambda lon: int((lon + 180) / 360 * n)
    row = lambda lat: int((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n)

    def one(tile):
        x, y = tile
        raw = fetch(template.format(z=14, x=x, y=y))
        if raw[:2] == b"\x1f\x8b":
            raw = gzip.decompress(raw)
        layer = mapbox_vector_tile.decode(raw, default_options={"y_coord_down": True}).get("poi")
        found = []
        for f in layer["features"] if layer else []:
            e, (px, py), p = layer["extent"], f["geometry"]["coordinates"], f["properties"]
            if 0 <= px < e and 0 <= py < e:  # points in the tile's margin belong to its neighbour
                lat = math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * (y + py / e) / n))))
                found.append([round((x + px / e) / n * 360 - 180, 5), round(lat, 5), p.get("class"), p.get("subclass"), p.get("name")])
        return found

    tiles = [(x, y) for x in range(column(-79.64), column(-79.115) + 1) for y in range(row(43.856), row(43.58) + 1)]
    with concurrent.futures.ThreadPoolExecutor(6) as pool:
        pois = [p for r in pool.map(one, tiles) for p in r]
    cached.write_text(json.dumps(pois))
    return pois


def quantize(lon, lat):
    return int(round((lon - X0) * 1e5)), int(round((lat - Y0) * 1e5))


def to_metres(p):
    return p[0] * KX / 1e5, p[1] * KY / 1e5


def title(s):
    s = re.sub(r"(?<![’'A-Za-z])[a-zà-ÿ]", lambda m: m[0].upper(), s.lower())
    return re.sub(r"\b(Of|The|And|For|At|De|Du)\b", lambda m: m[0].lower() if m.start() else m[0], s).strip()


def build_streets():
    """Read the pedestrian network, write streets.bin, and return its nodes and edges."""
    index, nodes, edges = {}, [], []

    def node(p):
        if p not in index:
            index[p] = len(nodes)
            nodes.append(p)
        return index[p]

    for f in features("ped.geojson"):
        pr, g = f["properties"], f["geometry"]
        if pr["ROAD_TYPE"] == "Pending" or pr["SIDEWALK_DESCRIPTION"] == "Roadway under development":
            continue
        for line in g["coordinates"] if g["type"] == "MultiLineString" else [g["coordinates"]]:
            if len(line) < 2:
                continue
            m = [(p[0] * KX, p[1] * KY) for p in line]
            length = sum(math.dist(a, b) for a, b in zip(m, m[1:]))
            simple = [(x / KX, y / KY) for x, y in LineString(m).simplify(3).coords]
            a, b = node(quantize(*line[0][:2])), node(quantize(*line[-1][:2]))
            if a != b or len(simple) >= 3:
                edges.append((a, b, length, [quantize(*c) for c in simple[1:-1]]))

    # Keep the mainland and any other large connected piece (the Toronto Islands).
    parent = list(range(len(nodes)))

    def find(x):
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    for a, b, *_ in edges:
        parent[find(a)] = find(b)
    size = collections.Counter(find(i) for i in range(len(nodes)))
    edges = [e for e in edges if size[find(e[0])] >= 200]

    # Number the nodes in a sweep so that neighbours get close ids, which compresses well.
    sweep = lambda i: (nodes[i][0] // 400, nodes[i][1] if (nodes[i][0] // 400) % 2 else -nodes[i][1])
    used = sorted({x for e in edges for x in e[:2]}, key=sweep)
    new = {old: i for i, old in enumerate(used)}
    nodes = [nodes[i] for i in used]
    edges = [(new[a], new[b], d, s) if new[a] <= new[b] else (new[b], new[a], d, s[::-1]) for a, b, d, s in edges]
    edges.sort(key=lambda e: (e[0], e[1]))

    points = [p for e in edges for p in e[3]]
    a, b = np.array([e[0] for e in edges]), np.array([e[1] for e in edges])
    assert max(len(e[3]) for e in edges) < 256
    buf = struct.pack("<4I", len(nodes), len(edges), len(points), 1)
    buf += np.array(nodes, "<u2").T.tobytes()
    buf += np.diff(a, prepend=0).astype("<u2").tobytes()
    buf += np.minimum(np.round([e[2] * 10 for e in edges]), 65535).astype("<u2").tobytes()
    buf += np.array(points, "<u2").reshape(-1, 2).T.tobytes()
    buf += b"\0" * (-len(buf) % 4)
    buf += (b - a).astype("<u4").tobytes() + np.array([len(e[3]) for e in edges], "u1").tobytes()
    (OUT / "streets.bin").write_bytes(gzip.compress(buf, 9, mtime=0))
    print("streets:", len(nodes), "corners,", len(edges), "segments")
    return nodes, edges


def weekday_stops():
    """Every TTC stop with the routes that serve it on a regular weekday."""
    z = zipfile.ZipFile(CACHE / "ttc.zip")
    read = lambda n: csv.DictReader(io.TextIOWrapper(z.open(n), "utf-8-sig"))
    routes, trips = {r["route_id"]: r for r in read("routes.txt")}, list(read("trips.txt"))
    weekday = {c["service_id"] for c in read("calendar.txt") if c["tuesday"] == "1"}
    trip_route = {t["trip_id"]: t["route_id"] for t in trips if t["service_id"] in weekday}
    served = collections.defaultdict(dict)  # used as an ordered set
    lines = io.TextIOWrapper(z.open("stop_times.txt"), "utf-8-sig")
    header = next(lines).strip().split(",")
    trip, stop = header.index("trip_id"), header.index("stop_id")
    for line in lines:
        cells = line.split(",", 5)
        if cells[trip] in trip_route:
            served[cells[stop]][trip_route[cells[trip]]] = True
    for s in read("stops.txt"):
        if s["stop_id"] in served:
            yield float(s["stop_lon"]), float(s["stop_lat"]), [routes[r] for r in served[s["stop_id"]]]


def main():
    download()
    pois = tile_pois()
    nodes, edges = build_streets()

    lines = [LineString([to_metres(nodes[a]), *map(to_metres, s), to_metres(nodes[b])]) for a, b, _, s in edges]
    line_tree = STRtree(lines)

    def snap(lon, lat, limit=250):
        """Nearest street as [edge, position along it 0-255, metres away], or None."""
        p = Point(*to_metres(quantize(lon, lat)))
        i = int(line_tree.nearest(p))
        d = lines[i].distance(p)
        return None if d > limit else [i, int(round(lines[i].project(p, normalized=True) * 255)), int(round(d))]

    hoods = features("hoods.geojson")
    hood_shapes = [shape(f["geometry"]) for f in hoods]
    hood_tree = STRtree(hood_shapes)
    in_city = lambda lon, lat: any(hood_shapes[i].contains(Point(lon, lat)) for i in hood_tree.query(Point(lon, lat)))

    places, missed = {k: [] for k in "gpmhsuklcdv"}, collections.Counter()

    def add(kind, name, lon, lat, *extra, limit=250):
        x, y = quantize(lon, lat)
        same = lambda n: re.sub(r"\(.*?\)|[^a-z0-9]", "", n.lower())
        # The sources sometimes list one place twice, a building apart. Separate projects can share an address.
        if kind != "d" and any(same(p[0]) == same(name) and math.dist(to_metres(p[1:3]), to_metres((x, y))) < 60 for p in places[kind]):
            return False
        s = snap(lon, lat, limit)
        if s is None:
            missed[kind] += 1
            return False
        places[kind].append([name, *quantize(lon, lat), *s, *extra])
        return True

    # Shops and hospitals from OpenStreetMap
    seen, unnamed = set(), {"g": "Supermarket (name not mapped)", "p": "Pharmacy (name not mapped)"}
    for lon, lat, _, sub, name in pois:
        kind = {"supermarket": "g", "pharmacy": "p", "mall": "m"}.get(sub)
        key = (kind, name, round(lon, 3), round(lat, 3))
        if name and re.match("Bulk Barn|The Source Bulk Foods|Nutrition House", name):
            continue  # tagged as supermarkets, but they don't sell a full grocery range
        if kind and in_city(lon, lat) and (name or kind != "m") and key not in seen:
            seen.add(key)
            add(kind, name or unnamed[kind], lon, lat)
    hospitals = set()
    for lon, lat, _, sub, name in pois:
        if sub == "hospital" and name in ACUTE - hospitals and in_city(lon, lat):
            hospitals.add(name)
            add("h", name.replace(" - Bayview Campus", ""), lon, lat, limit=400)
    if ACUTE - hospitals:
        print("WARNING, hospitals not found:", ACUTE - hospitals)

    # City files. Points are stored as one-point MultiPoints.
    boards = {"English Public": 0, "English Separate": 1, "French Public": 2, "French Separate": 3}
    where = lambda f: f["geometry"]["coordinates"][0]
    for f in features("schools.geojson"):
        p, kind = f["properties"], f["properties"]["SCHOOL_TYPE_DESC"]
        if re.search(r"closed|future address", p["NAME"], re.I):
            continue  # the City lists the temporary site separately
        if kind in ("University", "College"):
            add("u", re.sub(r" \d{3} \d{3}-\d{4}$", "", title(p["NAME"])), *where(f))
        elif kind == "Private":
            add("v", title(p["NAME"]), *where(f))
        else:
            add("s", title(p["NAME"]), *where(f), boards[kind])
    for f in features("childcare.geojson"):
        add("k", f["properties"]["LOC_NAME"].strip(), *where(f), int(f["properties"]["TOTSPACE"] or 0))
    for f in features("libs.geojson"):
        if f["properties"]["PhysicalBranch"] == 1:
            add("l", f["properties"]["BranchName"].strip(), *where(f))
    for f in features("parksfac.geojson"):
        if f["properties"]["TYPE"] == "Community Centre":
            add("c", title(f["properties"]["ASSET_NAME"]), *where(f))

    # Parks: every street corner within 60 m of the edge counts as a way in, at most 40.
    corners = [Point(*to_metres(n)) for n in nodes]
    corner_tree = STRtree(corners)
    by_name = collections.defaultdict(list)
    for f in features("green.geojson"):
        p = f["properties"]
        if p["AREA_CLASS"] == "Park" and p["AREA_NAME"]:
            metres = lambda a: np.column_stack([(a[:, 0] - X0) * KX, (a[:, 1] - Y0) * KY])
            by_name[p["AREA_NAME"].strip()].append(shapely.transform(shape(f["geometry"]), metres).buffer(0))
    parks = []
    for name, shapes in by_name.items():
        for g in shapes:
            if g.area < 500:
                continue
            c = g.representative_point()
            ways = [int(i) for i in corner_tree.query(g.buffer(60)) if corners[i].distance(g) <= 60]
            if not ways:
                nearest = int(corner_tree.nearest(c))
                if corners[nearest].distance(g) > 250:
                    continue
                ways = [nearest]
            if len(ways) > 40:
                ways = ways[:: len(ways) // 40 + 1]
            parks.append([title(name), int(c.x / KX * 1e5), int(c.y / KY * 1e5), round(g.area / 1e4, 1), sorted(ways)])

    # Proposed homes: the pipeline lists each project once; its position comes from the application file.
    apps = pd.read_csv(CACHE / "devapp.csv", low_memory=False)
    text = lambda c: apps[c].fillna("").astype(str).str.strip()
    apps["key"] = apps["APPLICATION#"].str.strip()
    apps["address"] = (text("STREET_NUM") + " " + text("STREET_NAME") + " " + text("STREET_TYPE") + " " + text("STREET_DIRECTION")).str.split().str.join(" ")
    for c in "XY":
        apps[c] = pd.to_numeric(apps[c], errors="coerce")
    apps = apps.dropna(subset=["X", "Y"])
    by_key, by_address = (apps.drop_duplicates(k).set_index(k)[["X", "Y"]] for k in ("key", "address"))
    # EPSG:7991 matched the City's address points; 2019 and 2952 did not.
    to_lonlat = pyproj.Transformer.from_crs(7991, 4326, always_xy=True)
    lost = [0, 0]
    for _, r in pd.read_csv(CACHE / "pipe.csv").iterrows():
        key, address = r["Application Number"].strip(), " ".join(r["Address"].split())
        homes, status = int(r["Proposed Residential Units"]), {"Active": 0, "Under Review": 1, "Built": 2}[r["Pipeline Status"]]
        if status == 2 or homes < 1:
            continue
        at = by_key.loc[key] if key in by_key.index else by_address.loc[address] if address in by_address.index else None
        if at is None or not add("d", title(address), *to_lonlat.transform(at.X, at.Y), homes, status, key):
            lost[0] += 1
            lost[1] += homes
    print(f"homes: {sum(d[6] for d in places['d'])} in {len(places['d'])} projects; no location for {lost[1]} in {lost[0]}")

    # Stations: kind 0 is TTC rapid transit, 1 is GO, 2 is planned.
    facts = json.loads((ROOT / "tools/site-facts.json").read_text())
    lines_at = lambda name: [k for k, line in facts["L"].items() if name in line["s"]]
    project_at = lambda name: next((p["n"] for p in facts["UP"] if name in p["s"]), "")
    page = (ROOT / "index.html").read_text()
    table = lambda name: [r.split("|") for r in re.search(name + r"=`([^`]*)`", page)[1].split(";")]
    ttc = [(r[0], float(r[2]), float(r[1])) for r in table("SA")]
    apart = lambda a, b: math.hypot((a[0] - b[0]) * KX, (a[1] - b[1]) * KY)
    entrances, stations = collections.defaultdict(list), []
    for lon, lat, _, sub, _ in pois:
        if sub == "subway_entrance":
            nearest = min(ttc, key=lambda s: apart((lon, lat), s[1:]))
            if apart((lon, lat), nearest[1:]) <= 350:
                entrances[nearest[0]].append((lon, lat))
    for name, lon, lat in ttc:
        if in_city(lon, lat) or name == "Pioneer Village":  # on the city limit
            ways = [s for s in (snap(*e, 120) for e in entrances[name]) if s] or [snap(lon, lat)]
            if ways != [None]:
                stations.append([name, *quantize(lon, lat), 0, ways, lines_at(name)])
    for constant, kind, limit in (("GOXY", 1, 300), ("PLXY", 2, 250)):
        for r in table(constant):
            lon, lat = float(r[2]), float(r[1])
            s = snap(lon, lat, limit) if in_city(lon, lat) else None
            if s:
                stations.append([r[0], *quantize(lon, lat), kind, [s], project_at(r[0]) if kind == 2 else ""])

    # Surface routes: subway, Lines 5 and 6, and the 300-series night routes are left out.
    routes, stops = {}, []
    for lon, lat, serving in weekday_stops():
        ids = []
        for r in serving:
            number = r["route_short_name"]
            if r["route_type"] != "1" and number not in ("5", "6") and not re.fullmatch(r"3\d\d", number):
                ids.append(routes.setdefault(number, (len(routes), r["route_long_name"].strip(), int(r["route_type"])))[0])
        s = snap(lon, lat, 150)
        if ids and s:
            stops.append([*quantize(lon, lat), *s, *sorted(ids)])

    rings = []
    for f, g in zip(hoods, hood_shapes):
        largest = max(getattr(g, "geoms", [g]), key=lambda part: part.area)
        rings.append([f["properties"]["AREA_NAME"], f["properties"].get("AREA_SHORT_CODE"),
                      [quantize(*p[:2]) for p in largest.simplify(0.00008).exterior.coords]])

    asof = datetime.datetime.fromtimestamp((CACHE / "pipe.csv").stat().st_mtime, zoneinfo.ZoneInfo("America/Toronto")).date().isoformat()
    data = dict(PL=places, PK=parks, ST=stations, RT=[[k, v[1], v[2]] for k, v in routes.items()], SB=stops, HB=rings, asof=asof)
    (OUT / "places.json").write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")))
    print({k: len(v) for k, v in places.items()}, "parks", len(parks), "stations", len(stations), "stops", len(stops), "not placed", dict(missed))


if __name__ == "__main__":
    main()
