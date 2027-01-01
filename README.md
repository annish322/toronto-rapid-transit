# toronto-rapid-transit-explorer
Interactive Toronto rapid transit map and trip planner.

## Updating the data and pages

Run these in order:

1. `python tools/refresh.py` rebuilds the walking network, places and routes in `data/` from City of Toronto, TTC and OpenStreetMap sources.
2. `python tools/developments.py` rebuilds the development database (`data/dev.json`, `data/dev-detail.json`). Projects and their status come from the City's Development Pipeline.
3. `python tools/context.py` rebuilds the extra census figures and the Major Transit Station Areas.
4. `node tools/landmarks.mjs` refreshes landmarks and station photos (`tools/landmarks.json`, `tools/photos.json`) from Wikipedia and Wikimedia Commons. It is slow on purpose and can be stopped and restarted. Project photos in `tools/project-photos.json` are picked by hand.
   `node tools/bikes.mjs` recounts bike parking near stations from City open data. Architect credits in `tools/architects.json` are kept by hand, each with its source.
   `node tools/stations.mjs` reads every station's page on ttc.ca and writes entrances, levels and platform notes to `tools/station-official.json`. `tools/station-photos.json` holds hand-picked photos: the first is used where `photos.json` has none, the rest make the gallery. `tools/station-profiles.mjs` holds the written profiles of the main interchanges, each with its sources, and `LIFTS` for elevators newer than the TTC's own page.
5. Research data. Run these when the source changes; the build reads what they write.
   - `node tools/timetable.mjs <ttc.zip> <weekday> <go.zip> <weekday>` packs the TTC and GO timetables into `data/net.json`. `node tools/reach.test.mjs` then checks travel times against the commute table.
   - `node tools/access.mjs` works out how many residents are within 30 and 45 minutes of each neighbourhood, today and with each line being built (`tools/access.json`). Assumed speeds for new lines are `ASSUME` in `assets/reach.js`.
   - `node tools/profiles.mjs` reads the City's neighbourhood profiles for 2001 to 2021 (`tools/profiles.json`).
   - `node tools/permits.mjs` matches approved projects with active building permits (`tools/permits.json`). Run it after step 2.
   - `node tools/service.mjs <ttc gtfs.zip> <weekday> <Saturday> <Sunday>` writes `data/service.json`, how often every route comes. Run it when the TTC changes its schedule, about every six weeks, and update the dates in `tools/more.mjs` and `tools/about.html`.
   - `node tools/delays.mjs <subway.csv> <lrt.csv> <last month>` writes `tools/delays.json` from the TTC delay logs. Update the months named in `tools/more.mjs` and `tools/about.html`.
   - `node tools/whatif.mjs` works out travel times with each unbuilt line and writes `tools/whatif.json`. Run it after `data/net.json` changes.
   - `node tools/blocks.mjs <empty folder>` collects 2021 census counts for 3,743 small areas from Statistics Canada and writes `data/blocks.bin`. It takes about six minutes. Run it again only for a new census or after step 1 changes the street network.
   - `node tools/venues.mjs <empty folder>` writes `data/venues.json`: places to eat, shops and gyms from OpenStreetMap, and employment land from the City's zoning by-law. Run it after `blocks.mjs`.
   - `node tools/footprints.mjs` writes `data/footprints.json`, the red station outlines in the 3D city.
   - `node tools/route.test.mjs` checks that walks drawn on the map are as long as the walks measured.
6. `node tools/build.mjs` generates every page in `stations/`, `neighbourhoods/`, `development/`, `infrastructure/`, `compare/`, `research/`, `guides/`, `stories/`, `updates/`, `partners/`, `business/` and `about/`, `404.html`, the sitemap, the search list, the map data, and the menus and homes figures in `index.html`.
7. `node tools/check.mjs` checks the finished pages: totals that should agree, links, page titles and the sitemap. It changes nothing.
8. `node tools/share.mjs` makes the picture shown when a station or neighbourhood page is shared (`assets/share/`). It photographs the site's own 3D city, so serve the site first; the notes at the top of the file say how. It makes only the pictures whose name, figure or outline changed since last time (`tools/share-done.json`). Run step 6 again after adding a place, so its page points to the new picture.

GitHub runs step 6 itself each time `main` changes (`.github/workflows/static.yml`), so the published site is always built from the generators. The generated pages stored in this repository can be older than the ones on the site.

Edit the generators, not the generated pages. When a file in `assets/` or `data/` changes, raise `VER` in `tools/build.mjs` so browsers fetch the new copy.

Where things are written:

- `tools/pages.mjs`: the station and neighbourhood directories, a page for each live project of 500 homes or more, Station Area Intelligence, sources and methods, `404.html`, and the figures on the home page (between `<!--at:…-->` marks in `index.html`). `ENQUIRY_POST` there is the form address that turns on `business/enquiry.html`.
- `tools/about.html`: the text of the methods page.
- `tools/catchment.mjs`: who and what is within 400 m, 800 m and 1.5 km of a station, on foot. Station pages, the comparison tool and Station Area Intelligence all read it.
- `tools/related.mjs`: the "Read and watch" links from stations, neighbourhoods and projects to tours, stories and articles. It reads the links already on those pages, so there is no list to keep.
- `NAV` in `tools/build.mjs`: the four menus, and which menu each page belongs to.
- `assets/score.js`: the nine business types, the measures and scoring behind Station Area Intelligence, used by both the build and the browser.
- `assets/directory.js`: search, filters and sorting on every directory.
- `--s0` to `--s3` in `assets/site.css` and `index.html`: the colours for under review, approved, built and permit issued. Use them for every development map and list.

`assets/motion.css` and `assets/motion.js` hold the motion shared by the home page and every generated page. All of it is off for visitors who ask for reduced motion.

`assets/report.js` makes the printable area report in twelve sections, at `#report/<place>` or `#report/<place>~for~<business>`, where the business is a key of `PRE` in `assets/score.js`. `assets/sample-location-report.pdf` is a finished example and is not rebuilt by the build step.

Transit project status, dates and sources are written by hand in `tools/infra.mjs`. Change a status only with a source, and update `CHECKED` when you re-read them.

## The 3D city

`city/` holds the buildings, trees, ground cover and water of the 3D explorer, made from the City's 3D Massing model and four other City datasets. [tools/city3d/README.md](tools/city3d/README.md) explains the source and its limits, the audit behind the December 2026 rebuild, the file format, measurements and how to rebuild it.

## History, tours, vehicles, glossary and articles

`tools/more.mjs` makes these pages. The content is in plain lists, one entry each: `tools/unbuilt.mjs` (cancelled plans), `tools/tours.mjs` (guided tours), `tools/fleet.mjs` (vehicles), `tools/glossary.mjs` and `tools/articles.mjs`. Copy an entry to add one. Every entry needs a source, and `""` means unknown, which the page shows as "Data unavailable".

Links into the 3D map: `#home/tour/<tour>/<stop>` and `#home/future/<2026, 2030, 2035 or 2040>` (the older 1 to 4 still work). `#home/<place>@lat,lng,zoom,tilt,turn;l=layers;m=measure;c=colour;t=light` restores a whole view. `#area/<place>~vs~<place>~in~<5, 10 or 15>~show~<categories>` does the same for the walking explorer.

Saved places and collections live in the visitor's browser under `trt-saved` and `trt-sets` (`assets/saved.js`, `assets/collection.js`).

## Neighbourhood research

`tools/research.mjs` makes the research front page, travel-time map, then and now, timeline, field guides, and the scorecard, charts and gallery on every neighbourhood page.

- **Add a field guide or a timeline date:** copy an entry in `tools/guides.mjs`. Each needs a source. The page, card and then-and-now preset follow from it.
- **Add a photo:** add a row to `tools/hood-photos.json` under the neighbourhood's name, or `guide:<slug>`: `[thumbnail path, photographer, licence, Commons file name, caption, category 0 to 4]`. Use only openly licensed files. The first photo is the large one at the top.
- **Aerial photos** come live from the City of Toronto's map service (`assets/aerial.js`). They cover the City of Toronto only.

## The monthly update

1. Keep a copy of `data/dev.json`, then run steps 1, 2 and 6 above.
2. `node tools/changes.mjs <the old dev.json>` lists projects that are new, moved to a new status, or changed size.
3. Add an issue at the top of `ISSUES` in `tools/updates.mjs`. Every item needs a date and a source you have read. Leave out anything you could not confirm.
4. Add the same milestones to `tools/infra.mjs`, raise `VER`, and build again. The page, the project links and the feed at `updates/feed.xml` are made from that list.

Stories are listed in `tools/stories.mjs` and published as pages in `stories/`. `embed.html` is the card other websites can show; `partners/` makes the code for it.
