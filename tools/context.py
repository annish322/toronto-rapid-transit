"""Rebuild tools/census.json and data/mtsa.json.  Run after tools/refresh.py:  pip install openpyxl pyshp;  python tools/context.py"""
import json

import openpyxl
import pyproj
import shapefile
from shapely.geometry import shape

import refresh as R

R.SOURCES.update({
    "census.xlsx": ("neighbourhood-profiles", "neighbourhood-profiles-2021-158-model"),
    "mtsa.zip": ("minister-approved-major-transit-station-areas", "Major Transit Station Area Delineations"),
})


def census():
    book = openpyxl.load_workbook(R.CACHE / "census.xlsx", read_only=True, data_only=True)
    rows = list(book[book.sheetnames[0]].iter_rows(values_only=True))
    names = [str(n).strip() for n in rows[0][1:]]
    label = lambda i: " ".join(str(rows[i][0]).replace("’", "'").split())

    def find(text, after=0):
        return next(i for i in range(after, len(rows)) if label(i).startswith(text))

    value = lambda i: rows[i][1:]
    share = lambda part, whole: [round(100 * a / b) for a, b in zip(value(part), value(whole))]
    ages, homes, size = find("Total - Distribution (%) of the population by broad age"), find("Total - Occupied private dwellings by structural type"), find("Total - Private households by household size")
    school, commute = find("Total - Highest certificate, diploma or degree for the population aged 25 to 64"), find("Total - Main mode of commuting")
    columns = {
        "kids": [round(v) for v in value(find("0 to 14 years", ages))],
        "seniors": [round(v) for v in value(find("65 years and over", ages))],
        "age": value(find("Median age of the population")),
        "household": value(find("Average household size")),
        "alone": share(find("1 person", size), size),
        "towers": share(find("Apartment in a building that has five", homes), homes),
        "degree": share(find("Bachelor's degree or higher", school), school),
        "rent": value(find("Median monthly shelter costs for rented")),
        "drive": share(find("Car, truck or van", commute), commute),
        "walk": [a + b for a, b in zip(share(find("Walked", commute), commute), share(find("Bicycle", commute), commute))],
    }
    out = {n: {k: v[i] for k, v in columns.items()} for i, n in enumerate(names)}
    (R.ROOT / "tools/census.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")))
    print("census", len(out), names[0], out[names[0]])


def station_areas():
    to_lonlat = None
    file = shapefile.Reader(str(R.CACHE / "mtsa.zip"))
    west, south, east, north = file.bbox
    to_lonlat = pyproj.Transformer.from_crs(7991, 4326, always_xy=True)  # MTM zone 10, NAD27, as in the application file
    features = []
    for item in file.shapeRecords():
        name, kind, policy = item.record[0], item.record[1], item.record[2]
        g = shape(item.shape.__geo_interface__).simplify(8)
        rings = [[[round(c, 5) for c in to_lonlat.transform(*p[:2])] for p in part.exterior.coords] for part in getattr(g, "geoms", [g])]
        features.append({"type": "Feature", "properties": {"n": name.strip(), "p": int(kind.startswith("Protected")), "s": policy},
                         "geometry": {"type": "MultiPolygon", "coordinates": [[r] for r in rings]}})
    (R.OUT / "mtsa.json").write_text(json.dumps({"type": "FeatureCollection", "features": features}, ensure_ascii=False, separators=(",", ":")))
    print("station areas", len(features), sorted(f["properties"]["n"] for f in features))
    k = next(f for f in features if f["properties"]["n"].startswith("Kipling"))
    print("Kipling (should sit around -79.536, 43.637):", k["geometry"]["coordinates"][0][0][:2])


if __name__ == "__main__":
    R.download()
    census()
    station_areas()
