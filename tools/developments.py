"""Rebuild data/dev.json, data/dev-detail.json and tools/commerce.json from City of Toronto open data.

    pip install pandas pyproj shapely
    python tools/developments.py       # downloads to tools/.cache, about 430 MB; run tools/refresh.py first
    node tools/build.mjs               # adds walking distances to stations and regenerates the pages

Projects come from the Development Pipeline. Permits are matched to a project only when the permit's street
address is one of the addresses on the project's planning application AND the permit was applied for after the
planning application was received. Nothing is matched by distance or by name.
"""
import collections, json, re

import pandas as pd
import pyproj
import shapely
from shapely.geometry import Point, shape

import refresh as R

R.SOURCES.update({
    "active.csv": ("building-permits-active-permits", "building-permits-active-permits.csv"),
    "cleared.csv": ("building-permits-cleared-permits", "Cleared Building Permits since 2017.csv"),
    "address.csv": ("address-points-municipal-toronto-one-address-repository", "Address Points - 4326.csv"),
    "muni.geojson": ("former-municipality-boundaries", "Former Municipality Boundaries Data - 4326.geojson"),
})
PERMIT_COLUMNS = ["PERMIT_NUM", "REVISION_NUM", "PERMIT_TYPE", "STRUCTURE_TYPE", "WORK", "STREET_NUM", "STREET_NAME", "STREET_TYPE",
                  "STREET_DIRECTION", "GEO_ID", "APPLICATION_DATE", "ISSUED_DATE", "COMPLETED_DATE", "STATUS", "DWELLING_UNITS_CREATED", "BUILDER_NAME"]
DEAD = re.compile(r"cancel|refused|withdrawn|abandon|revoked|superseded|not accepted", re.I)
HOUSING = r"apartment|condo|multiple|mixed|townhouse|stacked|residential|dormitor|home for the aged|retirement|student"
COMPANY = re.compile(r"\b(inc|ltd|limited|corp|corporation|lp|gp|llp|partnership|developments?|construction|constructors?|contracting|builders?|homes|group|holdings|properties|company|co)\b\.?", re.I)
WORDS = {w: i for i, w in enumerate("zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty".split())}
TYPES = {"OZ": "Rezoning", "SA": "Site plan", "CD": "Condominium", "SB": "Subdivision", "PL": "Part lot control"}


def read(name, **kw):
    return pd.read_csv(R.CACHE / name, dtype=str, keep_default_na=False, **kw)


def address(d):
    return (d.STREET_NUM + " " + d.STREET_NAME + " " + d.STREET_TYPE + " " + d.STREET_DIRECTION).str.split().str.join(" ").str.upper()


def clean(s):
    s = re.sub(r"¿(?=(s|re|t|ve|ll)\b)", "’", s).replace("¿", " ").replace("\xad", "")
    return " ".join(s.split())


def storeys(text):
    """Tallest height in storeys that the description gives for something new, or None. Existing buildings are skipped."""
    t = re.sub(r"\b(" + "|".join(WORDS) + r")(?=[\s-]*(?:\(\d+\)[\s-]*)?stor)", lambda m: str(WORDS[m[1].lower()]), text, flags=re.I)
    best = None
    for m in re.finditer(r"((?:\d{1,3}(?:\.5)?\s*(?:-|–|,|&|/|to|and|or|\s)\s*(?:and\s+)?)*\d{1,3}(?:\.5|½)?)\)?[\s-]*(?:to\s)?stor(?:e?y|ies|eys)", t, re.I):
        before = t[max(0, m.start() - 45):m.start()].lower()
        if re.search(r"existing|demoli|heritage|retain|retention|currently|formerly|from$|from an?\s*$", before.split(".")[-1]):
            continue
        numbers = [int(float(x)) for x in re.findall(r"\d+(?:\.5)?", m[1])]
        numbers = [x for x in numbers if 1 <= x <= 110]
        if numbers:
            best = max(best or 0, *numbers)
    return best


# Projects checked by hand whose permits are filed under other addresses. Add one only with a City source that ties the address to the project.
ALSO_AT = {"19 114197 WET 03 OZ": ["5207 DUNDAS ST W", "970 KIPLING AVE"]}  # Bloor-Kipling Housing Now blocks (City of Toronto / CreateTO)


def main():
    R.download()
    pipe, apps = read("pipe.csv"), read("devapp.csv")
    apps["key"], apps["address"] = apps["APPLICATION#"].str.strip(), address(apps)
    apps["X"], apps["Y"] = pd.to_numeric(apps.X, errors="coerce"), pd.to_numeric(apps.Y, errors="coerce")
    located = apps.dropna(subset=["X", "Y"])
    by_key, by_address = (located.drop_duplicates(k).set_index(k)[["X", "Y"]] for k in ("key", "address"))
    addresses = {k: set(g) for k, g in apps.groupby("key").address}
    files = {k: r for k, r in apps.drop_duplicates("key").set_index("key").iterrows()}
    files_at = collections.defaultdict(set)
    for k, a in zip(apps.key, apps.address):
        files_at[a].add(k)
    lonlat = pyproj.Transformer.from_crs(7991, 4326, always_xy=True)

    permits = pd.concat([read(f, usecols=PERMIT_COLUMNS) for f in ("active.csv", "cleared.csv")])
    permits["address"] = address(permits)
    permits = permits[~permits.STATUS.str.contains(DEAD)].drop_duplicates(["PERMIT_NUM", "REVISION_NUM", "PERMIT_TYPE", "address"])
    new = permits.WORK.eq("New Building") | permits.PERMIT_TYPE.eq("New Building")
    part = permits.WORK.str.extract(r"Partial Permit - (.*)")[0].fillna("")
    kind = pd.Series("", permits.index)
    kind[permits.PERMIT_TYPE.eq("Demolition Folder (DM)")] = "demolition"
    kind[part.str.contains("Shoring", case=False)] = "shoring"
    kind[part.str.contains("Foundation", case=False)] = "foundation"
    kind[part.str.contains("Structural Framing", case=False)] = "structure"
    building = new & ~permits.PERMIT_TYPE.str.contains(r"Plumbing|Mechanical|Drain|Demolition|Fire|Designated|Temporary|Alternative|DeferredFees|Portable")
    kind[building] = "building"
    permits = permits[kind != ""].assign(kind=kind[kind != ""])
    permits_at = {a: g for a, g in permits.groupby("address")}

    hoods = [(f["properties"]["AREA_NAME"], shape(f["geometry"])) for f in R.features("hoods.geojson")]
    towns = [(f["properties"]["AREA_NAME"], shape(f["geometry"])) for f in R.features("muni.geojson")]
    inside = lambda shapes, p: next((n for n, g in shapes if g.contains(p)), None) or min(shapes, key=lambda s: s[1].distance(p))[0]
    [shapely.prepare(g) for _, g in hoods + towns]

    pipe_at = collections.defaultdict(set)
    for k, a in zip(pipe["Application Number"].str.strip(), pipe.Address):
        for one in addresses.get(k, set()) | {" ".join(a.split()).upper()}:
            pipe_at[one].add(k)
    core, detail, unplaced = [], {}, 0
    for r in pipe.to_dict("records"):
        key, where = r["Application Number"].strip(), " ".join(r["Address"].split()).upper()
        at = by_key.loc[key] if key in by_key.index else by_address.loc[where] if where in by_address.index else None
        if at is None:
            unplaced += 1
            continue
        lon, lat = lonlat.transform(at.X, at.Y)
        point, received, text = Point(lon, lat), r["Date Received"], clean(r["Description"])
        mine = addresses.get(key, set()) | {where} | set(ALSO_AT.get(key, ()))
        homes, res, non = (int(float(r[c] or 0)) for c in ("Proposed Residential Units", "Proposed Residential Gross Floor Area", "Proposed Non-Residential Gross Floor Area"))
        found = [permits_at[a] for a in mine if a in permits_at]
        found = pd.concat(found) if found else permits.iloc[:0]
        found = found[found.APPLICATION_DATE >= received].drop_duplicates(["PERMIT_NUM", "REVISION_NUM", "PERMIT_TYPE"])
        if homes >= 20:  # a detached house on a tower site is someone else's project
            found = found[(found.kind != "building") | found.STRUCTURE_TYPE.str.contains(HOUSING, case=False) & ~found.STRUCTURE_TYPE.str.contains("Detached|Laneway|Garage")
                          | (pd.to_numeric(found.DWELLING_UNITS_CREATED, errors="coerce") > 4)]
        steps, main_permits = [], found[found.kind == "building"]
        for k in ("demolition", "shoring", "foundation", "structure", "building"):
            g = found[found.kind == k]
            if len(g):
                issued = sorted(d for d in g.ISSUED_DATE if d)
                done = sorted(d for d in g.COMPLETED_DATE if d)
                steps.append([k, min(g.APPLICATION_DATE), issued[0] if issued else "", done[-1] if len(done) == len(g) else "", len(g)])
        units, ready = {}, set()
        for p in main_permits.itertuples():
            u = pd.to_numeric(p.DWELLING_UNITS_CREATED, errors="coerce")
            if p.ISSUED_DATE:
                ready.add(p.PERMIT_NUM)
            units[p.PERMIT_NUM] = max(units.get(p.PERMIT_NUM, 0), 0 if pd.isna(u) else int(u))
        issued = bool(main_permits.ISSUED_DATE.ne("").any())
        status = {"Active": "active", "Under Review": "review", "Built": "built"}[r["Pipeline Status"]]
        stage = {"built": 4, "review": 0}.get(status, 3 if issued else 2 if len(main_permits) else 1)
        # Two pipeline projects at one address: the City's files don't say which one a permit belongs to.
        shared = [k for a in mine for k in pipe_at[a] if k != key]
        if shared and stage in (2, 3):
            stage = 1
        kin = {k for a in mine for k in files_at.get(a, ())} - {key}
        related = sorted(({"f": k, "t": TYPES[files[k].APPLICATION_TYPE.strip()], "d": files[k].DATE_SUBMITTED[:10], "s": files[k].STATUS.strip()} for k in kin
                          if files[k].DATE_SUBMITTED[:10] >= "2008"), key=lambda x: x["d"])[-8:]
        builders = sorted({" ".join(b.split()).title() for b in main_permits.BUILDER_NAME if COMPANY.search(b)})
        file = files.get(key)
        x, y = R.quantize(lon, lat)
        ident = len(core)
        core.append([R.title(where), x, y, stage, homes, storeys(text) or 0, 2 if homes and non else 1 if homes else 3, non, received,
                     inside(hoods, point), R.title(inside(towns, point)), key])
        detail[ident] = {k: v for k, v in dict(
            x=text, l=r["Application Information Centre Link"], fs=file.STATUS.strip() if file is not None else "", t=TYPES.get(key[-2:], ""),
            m=max((d[:10] for d in apps.loc[apps.key == key, "COMMUNITY_MEETING_DATE"] if d), default=""), g=res, s=steps, r=related, b=builders,
            u=sum(units.values()), i=sum(units[n] for n in ready), z=len(set(shared)), pn=sorted(units)[:12]).items() if v}
    order = sorted(range(len(core)), key=lambda i: -core[i][4] * 1000 - core[i][7] / 1000)
    fields = ["address", "x", "y", "stage", "homes", "storeys", "type", "nonres", "received", "hood", "town", "file"]
    asof = json.loads((R.OUT / "places.json").read_text())["asof"]
    dump = lambda path, v: path.write_text(json.dumps(v, ensure_ascii=False, separators=(",", ":")))
    dump(R.OUT / "dev.json", {"asof": asof, "latest": max(pipe["Date Received"]), "fields": fields, "rows": [core[i] for i in order]})
    dump(R.OUT / "dev-detail.json", [detail[i] for i in order])
    print("projects", len(core), "not located", unplaced, "stages", collections.Counter(c[3] for c in core))

    # Commercial building permits issued in the last 12 months, placed by the City's address point number.
    everything = pd.concat([read(f, usecols=["PERMIT_NUM", "PERMIT_TYPE", "STRUCTURE_TYPE", "GEO_ID", "ISSUED_DATE", "STATUS"]) for f in ("active.csv", "cleared.csv")])
    year_ago = str(int(asof[:4]) - 1) + asof[4:]
    shop = everything[(everything.ISSUED_DATE > year_ago) & everything.PERMIT_TYPE.str.contains("Building Additions|New Building|Non-Residential")
                      & everything.STRUCTURE_TYPE.str.contains(r"Office|Retail|Restaurant|Mercantile|Bank|Shopping|Personal Service|Store|Hotel|Medical", case=False)
                      & ~everything.STATUS.str.contains(DEAD)].drop_duplicates("PERMIT_NUM")
    spots = read("address.csv", usecols=["ADDRESS_POINT_ID", "geometry"]).drop_duplicates("ADDRESS_POINT_ID").set_index("ADDRESS_POINT_ID").geometry
    out = []
    for g in shop.GEO_ID:
        if g in spots.index:
            lon, lat = json.loads(spots[g])["coordinates"][0][:2]
            out.append(R.quantize(lon, lat))
    eat = []
    for lon, lat, cls, sub, name in R.tile_pois():
        if name and (cls in ("restaurant", "fast_food", "cafe", "bar", "beer", "bakery", "shop", "grocery", "clothing_store", "ice_cream", "alcohol_shop", "bank", "hairdresser", "music", "art_gallery", "furniture")):
            eat.append(R.quantize(lon, lat))
    dump(R.ROOT / "tools/commerce.json", {"permits": out, "shops": eat})
    print("commercial permits", len(shop), "placed", len(out), "shops and restaurants", len(eat))


if __name__ == "__main__":
    main()
