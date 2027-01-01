# The 3D city

How the 3D explorer works, what was wrong with the one it replaced, and how to rebuild its data. [AUDIT.md](AUDIT.md) measures how accurate it is, centre by centre.

## Source and its limits

City of Toronto, [3D Massing](https://open.toronto.ca/dataset/3d-massing/), multipatch geodatabase, 2026 release (published December 9, 2026). The City refreshes it once a year. Open Government Licence – Toronto.

- Coordinates are Web Mercator (EPSG:3857), heights in metres above sea level.
- **Heights above ground.** Surveyed buildings start at the ground. City Planning models start 10 m below it, which shows when their base is compared with the buildings next door, so `3-pack.mjs` takes 10 m, or for some a little less, off 3,748 of them. Where the laser survey of 2023 shows a different depth, the survey decides (206 models). That gives 553 m for the CN Tower, 223 m for the TD Bank Tower and 239 m for Commerce Court West, the published heights. First Canadian Place comes out at 287 m, 11 m under its published height. `ground.json` corrects 2,008 surveyed buildings whose base is too low, by comparison with the building heights in the City's outline edition of the same release.
- 443,680 models in 165 layers. About 440,000 are measured buildings, half of them with real roof shapes. 3,422 are detailed models from City Planning, among them the CN Tower, Rogers Centre, City Hall and most of downtown. **Those are not all measured, and some are not built yet.** See "Does it stand today?".
- The City says the model is for illustration only and does not promise that it is complete or up to date. Some places are plain: **BMO Field is a solid block** in the City's data, with no pitch or stands.
- Models that hold a whole block are cut into the towers that stand apart. 93 models that appear in two layers, and 189 surveyed copies of buildings that also have a detailed model, are dropped. Result, with the towers added from other sources: 443,669 buildings.
- The model has no colours. Walls, windows, balconies, rooftop units and night lights are drawn by `assets/city.js` and are illustration. Each finished building has one of 124 façade styles, chosen from records where there are any. See "What a building looks like".
- The ground is flat. Ravines and the Scarborough Bluffs are not raised or cut.
- Outside Toronto the city covers the map squares (about 3.5 km wide) within 1.6 km of a GO or TTC station. See "Around the stations outside Toronto". Elsewhere there are no buildings.

### Does it stand today?

`status/3-classify.mjs` asks three independent records about each model of 12 m or more: the laser survey of 2023, OpenStreetMap, and the City's active building permits. `status/status.json` keeps the evidence for every model that did not simply stand.

| Status in `city/` | Meaning |
| --- | --- |
| 0 | Stands, or measured by a city |
| 1 | Under construction: planned shape and height, drawn as a bare frame (style 170) |
| 2 | Finished since the laser survey: shape from plans |
| 3 | Height estimated from OpenStreetMap |
| 4 | Not confirmed by any record |
| 5 | Added by `status/4-towers.mjs`: OpenStreetMap outline, height from the laser survey |

Planned models without a record of a start, and buildings torn down for a site, are left out.

Streets, water, piers and railways come from OpenStreetMap through OpenFreeMap. Street widths are typical metres for each class of street, not surveyed.

### Ground and trees

All from City of Toronto Open Data.

| Dataset | Used for |
| --- | --- |
| [Forest and Land Cover](https://open.toronto.ca/dataset/forest-and-land-cover/), 2018 | Lawn, dry grass, paving and tree cover on the ground |
| [Topographic Mapping, Physical Location of Trees](https://open.toronto.ca/dataset/topographic-mapping-physical-location-of-trees/) | 1,249,665 trees with measured heights |
| [Street Tree Data](https://open.toronto.ca/dataset/street-tree-data/) | Species for 219,221 of those, and 304,879 more trees. **Their height is estimated from trunk size** |
| [Heritage Register](https://open.toronto.ca/dataset/heritage-register/) | `heritage.json`, 12,739 points |

Another 541,772 trees are **placed by us**, about 9 m apart, where the land cover shows closed canopy but no mapped tree. They take the average height of their neighbours. Crown shapes and leaf colours are illustration: conifers, red-leaved and flowering trees follow the species where it is known.

The land cover is from 2018, so sites rebuilt since then can show old ground.

## What a building looks like

The shape of nearly every building is measured. Its walls are not: no open dataset describes façades. So `arch/` gathers what is on record about each building, and `arch/4-classify.mjs` picks a style from `assets/city-styles.js` in this order:

1. **A photograph of that building.** 112 buildings in `arch/landmarks.json`, chosen by eye from openly licensed photos on Wikimedia Commons. The file names are in the list. The photos themselves are not in this project
2. **Its recorded wall material or colour**, from OpenStreetMap or Wikidata
3. **A likely look** for its use, size and period. The shares in `W` follow what the recorded buildings of each period show: towers of the 1960s and 70s are mostly brick or concrete, towers since 2005 mostly glass

| On record | Buildings of 1,427,123 |
| --- | --- |
| Use | 105,733 |
| Year, or year of a permit at the address | 159,576 |
| Façade: photograph, material or colour | 9,176 |

Of the 2,667 towers of 45 m or more, 554 have a façade on record (109 photograph, 232 material, 213 colour). **The other 2,113 have a generalized look, and so does nearly every smaller building.** The building card says which it is.

| Dataset | Used for | Licence |
| --- | --- | --- |
| OpenStreetMap building tags | Use, material, colour, year, name | ODbL. The use, material and year stored in `city/` are derived from it and stay under the same licence |
| [Wikidata](https://www.wikidata.org/) P186, P1101, P2048 | Material, year | CC0 |
| Toronto [apartment building registration](https://open.toronto.ca/dataset/apartment-building-registration/) | Year and use of rental apartment buildings | Open Government Licence – Toronto |
| Toronto building permits, [cleared](https://open.toronto.ca/dataset/building-permits-cleared-permits/) and [active](https://open.toronto.ca/dataset/building-permits-active-permits/) | Use and year of new buildings since 2000 | Open Government Licence – Toronto |
| Toronto [address points](https://open.toronto.ca/dataset/address-points-municipal-toronto-one-address-repository/) | Matching permits and registry to buildings | Open Government Licence – Toronto |
| Toronto [zoning by-law](https://open.toronto.ca/dataset/zoning-by-law/) | A hint of use where nothing else is known. Not shown as a fact | Open Government Licence – Toronto |
| Mississauga 3D model attributes | Use and year | City of Mississauga terms |

Known limits:

- A permit belongs to an address, not a building. Permits on sites over 15,000 m² and from 2024 on are left out, because the old building may still stand.
- Where no year is known, a tower takes the period of towers near it, and a smaller building draws one from the census shares of its neighbourhood. Outside Toronto, old styles are used only within 350 m of a building recorded as built by 1945, or in 24 town centres built up in the 1800s (`OLD` in the script). **The period is not the building's age**, and the card shows no year.
- A City Planning model can hold several towers and their base as one building. They then share one style.
- Neighbourhood names are never used to pick a style.

Storeys and window bays are fitted to each wall. A low wall at the foot of a tower is drawn as its podium, and a short one on top as its machine room, from the measured shape. Balconies, windows and glass are illustration.

## Around the stations outside Toronto

52 stations: 50 on GO lines, Highway 407 and Vaughan Metropolitan Centre. 183 new squares, and 41 squares on Toronto's edge that are completed. 27 of the new ones were added in January 2027 for the rest of downtown Oshawa, Milton and Burlington, and for Bramalea. Toronto's own buildings, trees and ground are not changed by it: packing without `AROUND` gives the same files as before.

| Part | Source | Limits |
| --- | --- | --- |
| Mississauga buildings | City of Mississauga 3D massing model (roofs checked against laser surveys of 2021 and 2024) | The City calls it a general picture: roof types are approximated from land use. `7-mississauga.mjs` corrects about 300 records that start below ground. `8-towers.mjs` adds 13 buildings it lacks or shows much lower |
| Other buildings | Outlines of the municipalities or OpenStreetMap, raised to the laser surface of NRCan's CanElevation HRDEM (1 m cells) by `around/roof.mjs` | Surveys of 2014 to 2025; `data/around.json` has the years of each square. Low sheds and outlines without a building in the survey are left out |
| Towers newer than the survey | OpenStreetMap height or storeys | An estimate, 3.25 m per storey (`storeys.mjs`: what measured towers here come to). The building card says "not measured" |
| Trees | Crowns found in the same laser surface; species from the street tree lists of Mississauga and York Region | About 60% of the City's mapped trees were found in a test square inside Toronto; the middle height difference was 0.8 m. `9-ground.mjs` drops tall thin things (masts, signs, power lines, half-built towers) and anything on a highway or railway; only 5% of what it drops in the test square is near a tree the City has mapped |
| Ground | Laser surface, map tiles and Sentinel-2 greenness, summer 2026, 10 m | Coarser than Toronto's 2018 land cover. Greenness was calibrated on four Toronto squares |
| Periods | Mississauga's year built, or its shares for the unknown ones; elsewhere neutral | Outside Mississauga the period says nothing about age |

**Roofs compared with the City of Toronto's model** on one Toronto square, middle error: houses 0.43 m, large low buildings 0.61 m, mid-rise 1.45 m, towers 2.15 m.

The laser survey has no returns from water, so empty survey cells there are normal: `4-survey-gaps.mjs` checks that every gap is water.

Regions far from the lake (`regions.mjs`) have their own overview files in `city/r/`, loaded only when the view is near them; from high up, their ground is loaded as far as the view reaches.

## What was wrong before (December 2026 audit)

| Found | Effect | Now |
| --- | --- | --- |
| Building heights were multiplied by 9 at zoom 9.5, by 4 at 11, by 1 at 13.5 | The city shrank while you flew toward it | True heights at every zoom |
| The tilt never followed the zoom, and a fast wheel could throw the camera to zoom 21 | You ended up looking at nothing | One damped spring for zoom and tilt; its target may lead by 1.7 levels at most, and zoom stops at 18.6 |
| Every flight took 3.2 s, whether 200 m or 20 km | Short hops dragged, long ones rushed | 0.9 to 5.6 s, by distance |
| An intro flight ran on load; keys stopped dead | Felt out of control | Starts in place; keys ease in and out |
| Windows, roofs, shadows and street edges appeared at fixed zooms | Popping | Levels of detail dissolve over 0.4 s, and the old one stays until the new one has arrived |
| Outlines raised to one height | Rogers Centre was a box | The City's real shapes |
| Transit lines drawn over every tower | Hid the city | Solid on the ground, faint where a building stands in front |

## How it is drawn

`assets/city-camera.js` owns every movement. `assets/city.js` draws the buildings, shadows and haze as a custom WebGL 2 layer inside MapLibre; `assets/city-land.js` draws ground, water and trees; `assets/city-worker.js` downloads and unpacks their files off the main thread.

| Level | File | Holds | Used |
| --- | --- | --- | --- |
| a | `city/a.bin`, 0.9 MB | 14,487 tall or large buildings | Always in memory; the wide view |
| b | `city/13/x-y.bin`, 73 files, 13.0 MB | Every building, simplified | Within about 9 km of the camera |
| c | `city/15/x-y.bin`, 886 files, 33.9 MB | Every building with its roof | Within about 1.8 km |

| Ground | `city/g.bin`, 1.9 MB, and `city/g/x-y.bin`, 73 files, 15.8 MB | Ground cover for the whole city, and sharper squares | Overview always; squares near the camera |
| Trees | `city/t/x-y.bin`, 73 files, 8.2 MB | Every tree, 5 bytes each | Fewer and wider with distance, until the ground colour takes over |
| Water | `city/w.bin`, 0.3 MB | Water shapes and distance from shore | Always |

Only what is in view is downloaded, nearest first, and a flight fetches its destination while it is on the way. There are three quality settings. A device whose graphics card falls behind drops one, losing reach, then shadows, fine texture and pixel density, and climbs back when it copes. Built-in graphics chips start on the middle one. Unused files leave memory beyond 300 MB (110 MB on phones). A file that fails is retried; if it keeps failing, the simpler level stays and a note offers to try again.

### File format

Gzip, then: number of buildings, then the byte length of six streams, then the streams. All numbers are variable-length integers; signed ones are zigzag coded.

1. For each building: cell (0 to 15), façade style, height, vertex count, triangle count, evidence, year less 1800 (0 if unknown), use + 16 × status. Evidence is where the use comes from (1 OpenStreetMap, 2 permit, 3 registry, 4 Mississauga, 5 zoning), plus 8 × what the façade follows (1 material, 2 colour, 3 photograph), plus 32 × where the year comes from (1 permit, 2 registry, 3 Mississauga, 4 OpenStreetMap, 5 Wikidata, 6 heritage register, no year)
2. Its centre, as steps from the one before
3. to 5. Vertex x, y and z, as steps
6. Triangle corners, as steps

Lengths are in tenths of a metre. `a.bin` holds many of these, after a list of tile x, tile y and byte length.

## Rebuild

Needs Node 22.13 or later, 6 GB of disk and about 10 GB of memory. Download the multipatch file from the City and unzip it. In another folder, `LAND` below, put the other four datasets: Forest and Land Cover (geodatabase) unzipped in `lc/x`, tree locations (WGS84 shapefile) in `tp/x`, the street tree CSV in `st` and the Heritage Register (WGS84 shapefile) in `hr/x`. Then in this folder:

```
npm install
node 0-sources.mjs LAND
node 4-cover.mjs LAND
node 1-export.mjs <path to the .gdb folder>
node 2-shape.mjs 0 1
STYLES=ARCH/styles.v8 node 3-pack.mjs
node --max-old-space-size=9000 5-ground.mjs LAND
```

`3-pack.mjs` reads the map tiles that `0-sources.mjs` saved, so copy or link `LAND/mvt` to `mvt` in this folder first. It rewrites `city/index.json`, so `5-ground.mjs` must run after it.

### Around the stations outside Toronto

Needs another 25 GB of disk. Work in an empty folder, `GTA` below, with `npm install` done in this folder. Run every `around/` script from inside `GTA`.

```
node .../around/1-tiles.mjs <repo>          squares to build, tiles.json
node .../around/2-boundaries.mjs            municipal boundaries
node .../around/3-get.mjs mvt               map tiles
node .../around/3-get.mjs out <name>        outlines: york, brampton, oakville, burlington, milton, pickering, durham, niagara, kitchener, barrie, mississauga
node .../around/3-water.mjs                 coarser tiles for the open lake
node .../around/3-trees.mjs miss            and again with york
node .../around/3-greenness-find.mjs, 3-greenness.mjs, 3-greenness-again.mjs   Sentinel-2
node .../around/4-survey.mjs                laser surveys, about 20 GB; can be stopped and started again
node .../around/4-survey-check.mjs, 4-survey-gaps.mjs
node .../around/5-outlines.mjs
node .../around/6-raise.mjs 0/4             and 1/4 to 3/4 beside it
node .../around/9-ground.mjs 0/2            and 1/2
node .../around/10-nested.mjs 0/4           to 3/4, after the Mississauga steps below
```

For Mississauga, download the 3D model (geopackages) and run `MISS=<folder> node 2-shape.mjs` in this folder, move `b1m` to `GTA`, then run `7-mississauga.mjs` and `8-towers.mjs` there. Last, in this folder, after the Toronto steps:

```
(the status steps below)
export AROUND=GTA STATUS=ACC/status.json,ACC/heights.json
LIST=ARCH/list.v8 node --max-old-space-size=11000 3-pack.mjs
(the façade steps below)
STYLES=ARCH/styles.v8 node --max-old-space-size=11000 3-pack.mjs
node 7-around.mjs GTA <copy of city/ as 5-ground.mjs left it>
cd GTA && node .../8-data.mjs <repo>
```

### Status

In another folder, `ACC` below, put the City's active building permits as `active.csv`. In `GTA`, run `OUT=lidar_t node .../around/4-survey.mjs <Toronto's squares>`, 6 GB. Then, inside `ACC`:

```
node .../status/1-osm.mjs                   again until nothing is missing
node .../status/2-active.mjs
node .../status/3-classify.mjs <b1> GTA ARCH/addr.json status.json heights.json
node .../status/5-outside.mjs GTA status.json
(in this folder) NOTOWERS=1 LIST=ACC/list.v8 node 3-pack.mjs
node .../status/4-towers.mjs list.v8 GTA
(in GTA) BY=byt OUT=b1t LIDAR=lidar,lidar_t node .../around/6-raise.mjs 0/1
(after the last pack) node .../status/6-tallest.mjs ARCH/list.v8 write
```

### Façades

In an empty folder, `ARCH` below, save the datasets above as `reg.csv`, `perm00.csv` and `permits.csv`, `addr.csv`, `zone.json` (GeoJSON) and `wdP186.csv`, `wdP1101.csv`, `wdP2048.csv` (Wikidata query results). Run from inside `ARCH`:

```
node .../arch/1-osm.mjs                     building tags, politely; run again until no part is missing
node .../arch/2-permits.mjs, 2-addresses.mjs
node .../arch/3-link.mjs                    facts for each building of list.v8
node .../arch/4-classify.mjs ARCH <repo>    styles.v8
```

Step 2 can be shared: `node 2-shape.mjs 0 5` to `4 5` run side by side in about a minute. Then raise `VER` in `tools/build.mjs`.

## Measured before the December 30 art pass, December 27, 2026

Windows 11, RTX 4060 Ti, 1440 × 900, files served from the same computer. One frame, processor and graphics card together:

| View | Median | 95th percentile |
| --- | --- | --- |
| Whole city | 3.4 to 9.5 ms | 4.6 to 12.6 ms |
| Downtown, 1.9 million triangles | 4.6 ms | 5.5 ms |
| Union Station | 4.8 ms | 6.1 ms |
| CN Tower | 5.8 ms | 7.1 ms |
| Phone-sized view on the same computer | 2.7 ms | 3.6 ms |

60 frames a second allows 16.7 ms. Flights between downtown, Union Station, the CN Tower, North York and Scarborough: no stall over 50 ms, no frame without buildings, no unexpected turn. The point under the pointer drifts by up to 4 px over a normal zoom. City models in memory levelled off at 183 MB after 26 stops across the city.

## Measured, December 30, 2026

Same computer, 1385 × 670 map. One frame, processor and graphics card together, before and after ground, trees, water and new façades were added:

| View | Before, median | After, median | Triangles after | Draw calls after |
| --- | --- | --- | --- | --- |
| Harbour and skyline | 6.6 ms | 7.3 to 9.8 ms | 2.2 million | 144 |
| Downtown | 6.9 ms | 7.4 ms | 2.8 million | 121 |
| King and Bay | 6.8 ms | 5.7 ms | 1.7 million | 30 |
| Annex | 5.1 ms | 5.6 ms | 2.7 million | about 115 |
| Port Lands | 4.5 ms | 6.1 ms | 2.1 million | 106 |

During flights from the whole city to downtown, Scarborough, High Park, Etobicoke and North York, the median gap between frames was about 15 ms and nearly all were under 31 ms. The longest in the last run was 36 ms. City files in memory stayed under 300 MB.

## Measured with façade styles, December 31, 2026

Same computer, 1440 × 900, one frame, median. The published version and this one, measured one after the other:

| View | Before | With styles |
| --- | --- | --- |
| Union Station | 6.7 to 8.0 ms | 7.2 to 7.9 ms |
| Annex | 7.5 to 8.5 ms | 7.6 to 7.8 ms |
| Square One | 8.3 ms | 6.2 ms |
| Vaughan Metropolitan Centre | 7.3 ms | 5.6 ms |
| Hamilton | 7.7 ms | 5.9 ms |

Buildings take about 15% more graphics memory, because every wall now carries its own bottom and top. Styles are looked up for each pixel, not each corner: passing them from the corners made central Toronto about 30% slower.

Not tested: real phones, a physical trackpad, integrated graphics, Safari or Firefox, or a slow connection.
