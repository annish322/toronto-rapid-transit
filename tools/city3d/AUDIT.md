# Accuracy audit of the 3D city, January 1, 2027

What was compared, what was found, what changed, and what is still wrong or unknown. Everything here was measured by scripts; nothing is a judgement by eye unless it says so. There is no overall accuracy score, because no single reference covers the area.

## Summary

| | Before | After |
| --- | --- | --- |
| Buildings drawn | 1,215,938 | 1,427,123 |
| Towers of 25 m or more in OpenStreetMap, in the 29 centres, that were absent or under 70% of their height | 49 of 1302 | 4 of 1302 |
| Toronto and Mississauga buildings of 60 m or more that differ from the laser survey by over 6 m | 82 of 1090 | 58 of 1101 |
| Same buildings, 12 m or more: middle difference, and 90% are within | 1.2 m, 5.2 m | 1.1 m, 4.8 m |
| Unfinished buildings drawn as finished | at least 120 | marked and drawn as bare frames |

## What was wrong

1. **Real buildings were thrown away.** `3-pack.mjs` decided that two records were the same building when one's middle lay in the other's bounding box. That removed 72,252 buildings outside Toronto. Only about 1,850 were true duplicates. The rest stood beside an L-shaped or turned neighbour, among them the tallest towers of Mississauga City Centre. It now compares floor plans.
2. **Plans were drawn as buildings.** The City of Toronto's model mixes measured buildings with City Planning models, and some of those are not built. The documentation called all of them measured.
3. **Areas were missing**: much of downtown Oshawa, Milton and Burlington, and all of Bramalea. 27 map squares were added.
4. **Towers were missing from the City's own model**, such as Quartz in CityPlace.
5. **The base of some City Planning models was misjudged**, which made them up to 10 m too tall or too short. 206 were corrected from the laser survey, and 6 more were raised to the height it measured.

6. **"Tallest structure" counted unfinished towers.** It gave 350 m for the St Lawrence area because of SkyTower. `status/6-tallest.mjs` now works it out from finished buildings only (241 m there).

## Status: does it stand today?

`status/3-classify.mjs` checked all 21,078 Toronto models of 12 m or more against three records: the laser survey of 2023, OpenStreetMap (December 2026), and the City's active building permits (December 31, 2026). `status/status.json` lists every model that needed a decision, with its evidence.

| Result | Models | In the city |
| --- | --- | --- |
| Under construction | 119 in Toronto, 1 in Mississauga | Bare frame. The card says "Under construction" and "Planned height" |
| Finished since the survey | 21 | Normal. The card says the shape is from plans, not measured |
| Planned, no record of a start | 5 | Left out. What stood there is shown |
| Torn down for a new site | 4 | Left out |
| **Not confirmed**: no record either way, all under 30 m | 21 | Drawn. The card says "Not confirmed" |

A further 758 buildings that the 2023 survey does not show were kept, because the City surveyed them for its 2026 release. **They were not checked independently.**

63 buildings that the models lack or show far too low were added from OpenStreetMap outlines, 44 of them with a height measured in the laser survey. In all, 85 buildings have an **estimated** height, mostly 3.25 m per storey, and their cards say so.

## Centres

Before → after. Within 900 m of each centre, except towers, which are counted up to 1.6 km.

- **Towers**: absent, or under 70% of the height in OpenStreetMap. Counted for towers of 25 m or more nearest to that centre.
- **Coverage**: share of OpenStreetMap's building area that has a building here.
- **Overlap**: shared area divided by total area. It is low where OpenStreetMap itself is incomplete (Whitby, Newmarket, Milton, Oakville), so compare before with after, not one town with another.
- **Height**: middle difference from the laser survey, and number of buildings compared. Outside Toronto and Mississauga the heights *come from* that survey, so it cannot check them.
- **Status**: models under construction / left out.

| Centre | Source | Towers | Coverage | Overlap | Height | Status |
| --- | --- | --- | --- | --- | --- | --- |
| Financial District | Toronto 3D Massing, Dec 2026; laser 2023 | 2 → 1 of 271 | 93% → 93% | 0.84 → 0.84 | 1.6 → 1.5 m (410) | 5 / 1 |
| South Core | Toronto 3D Massing, Dec 2026; laser 2023 | 2 → 1 of 38 | 92% → 92% | 0.84 → 0.84 | 1.6 → 1.5 m (184) | 3 / 0 |
| CityPlace | Toronto 3D Massing, Dec 2026; laser 2023 | 0 → 0 of 84 | 91% → 91% | 0.78 → 0.78 | 1 → 0.9 m (260) | 3 / 0 |
| King West | Toronto 3D Massing, Dec 2026; laser 2023 | 4 → 0 of 97 | 91% → 92% | 0.77 → 0.77 | 1.1 → 1 m (387) | 3 / 0 |
| East Harbour | Toronto 3D Massing, Dec 2026; laser 2023 | 0 → 0 of 41 | 93% → 93% | 0.79 → 0.79 | 1.4 → 1.4 m (148) | 1 / 0 |
| East Bayfront | Toronto 3D Massing, Dec 2026; laser 2023 | 1 → 0 of 57 | 90% → 91% | 0.79 → 0.80 | 1.6 → 1.5 m (103) | 6 / 0 |
| Yonge-Bloor | Toronto 3D Massing, Dec 2026; laser 2023 | 3 → 0 of 293 | 92% → 92% | 0.80 → 0.80 | 1.4 → 1.3 m (602) | 6 / 1 |
| North York Centre | Toronto 3D Massing, Dec 2026; laser 2023 | 0 → 0 of 69 | 92% → 92% | 0.78 → 0.78 | 1 → 0.9 m (134) | 2 / 0 |
| Finch | Toronto 3D Massing, Dec 2026; laser 2023 | 0 → 0 of 39 | 90% → 90% | 0.77 → 0.77 | 1.1 → 1.1 m (119) | 1 / 0 |
| Scarborough Centre | Toronto 3D Massing, Dec 2026; laser 2023 | 0 → 0 of 19 | 93% → 93% | 0.81 → 0.81 | 2.7 → 1.9 m (32) | 0 / 0 |
| Six Points | Toronto 3D Massing, Dec 2026; laser 2023 | 0 → 0 of 39 | 91% → 91% | 0.78 → 0.78 | 1 → 1 m (46) | 0 / 0 |
| Humber Bay Shores | Toronto 3D Massing, Dec 2026; laser 2023 | 0 → 0 of 20 | 91% → 91% | 0.76 → 0.77 | 1.1 → 1 m (82) | 0 / 0 |
| Mississauga City Centre | Mississauga 3D model, laser 2024 | 6 → 0 of 73 | 72% → 83% | 0.62 → 0.65 | 1 → 1.1 m (68) | not checked |
| Downtown Brampton | Brampton outlines; laser | 1 → 0 of 8 | 80% → 95% | 0.72 → 0.84 | not independent | not checked |
| Vaughan Metropolitan Centre | York Region outlines, to 2025; laser | 0 → 0 of 10 | 91% → 92% | 0.84 → 0.84 | not independent | not checked |
| Downtown Markham | York Region outlines, to 2025; laser | 2 → 1 of 33 | 87% → 90% | 0.79 → 0.81 | not independent | not checked |
| Richmond Hill Centre | York Region outlines, to 2025; laser | 2 → 0 of 18 | 90% → 91% | 0.78 → 0.79 | not independent | not checked |
| Pickering | Pickering outlines, Dec 2026; laser | 0 → 0 of 11 | 86% → 89% | 0.55 → 0.57 | not independent | not checked |
| Ajax | Durham outlines, undated; laser | 0 → 0 of 9 | 89% → 91% | 0.48 → 0.48 | not independent | not checked |
| Whitby | Durham outlines, undated; laser | none mapped | 85% → 87% | 0.32 → 0.32 | not independent | not checked |
| Oshawa | Durham outlines, undated; laser | 12 → 0 of 17 | 40% → 89% | 0.35 → 0.73 | not independent | not checked |
| Downtown Oakville | Oakville outlines, 2019; laser | 1 → 1 of 10 | 65% → 84% | 0.31 → 0.38 | not independent | not checked |
| Midtown Oakville | Oakville outlines, 2019; laser | 2 → 0 of 10 | 78% → 87% | 0.39 → 0.42 | not independent | not checked |
| Downtown Burlington | Burlington outlines, to 2025; laser | 11 → 0 of 27 | 70% → 91% | 0.63 → 0.80 | not independent | not checked |
| Burlington GO | Burlington outlines, to 2025; laser | 0 → 0 of 3 | 87% → 91% | 0.79 → 0.82 | not independent | not checked |
| Newmarket | York Region outlines, to 2025; laser | 0 → 0 of 5 | 60% → 85% | 0.20 → 0.27 | not independent | not checked |
| Aurora | York Region outlines, to 2025; laser | 0 → 0 of 1 | 85% → 90% | 0.51 → 0.53 | not independent | not checked |
| Milton | Milton outlines; laser | none mapped | 79% → 89% | 0.35 → 0.38 | not independent | not checked |
| Georgetown | OpenStreetMap outlines; laser | none mapped | 96% → 99% | 0.96 → 0.99 | not independent | not checked |

The 4 towers still listed (390 Bay Street, 10 Queens Quay West, The Granary in Oakville, and a Hydro One building in Markham) were looked at one by one. In all four the laser survey measured a lower building than the storeys in OpenStreetMap suggest, so the survey was followed.

## Known limits

- **Unfinished towers are drawn at their planned height.** No open record says how far each has risen.
- **Status outside Toronto was not checked against permits.** 18 measured buildings there are mapped as construction sites in OpenStreetMap. They stood when surveyed and are still drawn.
- **Mississauga City Centre still lacks about a sixth of the building area on the map.** Of the four largest gaps looked up, one measured 3 to 5 m high in the laser survey of 2015, two were almost bare ground then, and one was uneven ground or trees. What stands there now is not confirmed.
- **Façades are mostly illustration.** 112 buildings follow a photograph and about 9,000 a recorded material or colour. Of 2,667 towers, 2,113 have only a likely look.
- **Podiums and setbacks** are as good as the source: detailed in City Planning models, stepped from the laser surface elsewhere, and plain blocks for most estimated towers.
- Towers outside the covered squares are missing, such as the student residences at Ontario Tech University in north Oshawa.
- Surveys outside Toronto date from 2014 to 2025. A low building newer than that is missing, and one torn down since may still be drawn.
- Nothing was compared with Google Earth or Google Maps, and no data was taken from them.

## Sources examined and not used

| Source | Why |
| --- | --- |
| Mississauga detailed downtown models (25, 2020) | No licence stated |
| Oakville 3D buildings (edited 2022) | The Town says its roof lines are not accurate; the laser survey is better |
| Mississauga building footprints, 2024 | Same year as the 3D model, without heights |
| Markham | No separate footprint set was found. York Region's outlines cover it |

## Speed

Windows 11, RTX 4060 Ti, 1440 × 900, median time to draw one frame. Three runs of the new version and two of the published one, in turn. The first new run was slower in three views while the computer was busy; the range includes it.

| View | Published | New |
| --- | --- | --- |
| Union Station | 8.5 ms | 7.2 to 8.5 ms |
| Annex | 8.5 to 8.9 ms | 6.9 to 13.1 ms |
| Square One | 7.1 to 7.5 ms | 7.1 to 11.0 ms |
| Vaughan Metropolitan Centre | 7.5 to 7.8 ms | 5.4 to 7.8 ms |
| Hamilton | 8.2 to 8.4 ms | 6.1 to 8.1 ms |
| Whole region | 7.6 to 8.0 ms | 6.0 to 13.4 ms |

At phone size on the same computer: 3.4 to 7.7 ms. 60 frames a second allows 16.7 ms. At six places the camera was turned by 0.002° to look for surfaces that flicker; at most 0.14% of pixels changed, and no area did as a whole.

The city data grew from 273 to 306 MB. Only what is in view is downloaded. Not tested: real phones, integrated graphics, Safari, Firefox, slow connections.
