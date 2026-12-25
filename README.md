# toronto-rapid-transit-explorer
Interactive Toronto rapid transit map and trip planner.

## Updating the data and pages

Run these in order:

1. `python tools/refresh.py` rebuilds the walking network, places and routes in `data/` from City of Toronto, TTC and OpenStreetMap sources.
2. `python tools/developments.py` rebuilds the development database (`data/dev.json`, `data/dev-detail.json`). Projects and their status come from the City's Development Pipeline.
3. `python tools/context.py` rebuilds the extra census figures and the Major Transit Station Areas.
4. `node tools/landmarks.mjs` refreshes landmarks and station photos (`tools/landmarks.json`, `tools/photos.json`) from Wikipedia and Wikimedia Commons. It is slow on purpose and can be stopped and restarted. Project photos in `tools/project-photos.json` are picked by hand.
5. `node tools/build.mjs` generates every page in `stations/`, `neighbourhoods/`, `development/`, `infrastructure/`, `compare/`, `research/`, `stories/`, `updates/` and `partners/`, the sitemap, the search list, the map data, and the menus and homes figures in `index.html`.

GitHub runs step 5 itself each time `main` changes (`.github/workflows/static.yml`), so the published site is always built from the generators. The generated pages stored in this repository can be older than the ones on the site.

Edit the generators, not the generated pages. When a file in `assets/` or `data/` changes, raise `VER` in `tools/build.mjs` so browsers fetch the new copy.

`assets/report.js` makes the printable area report at `#report/<place>`. `assets/sample-location-report.pdf` is a finished example and is not rebuilt by the build step.

Transit project status, dates and sources are written by hand in `tools/infra.mjs`. Change a status only with a source, and update `CHECKED` when you re-read them.

## The monthly update

1. Keep a copy of `data/dev.json`, then run steps 1, 2 and 5 above.
2. `node tools/changes.mjs <the old dev.json>` lists projects that are new, moved to a new status, or changed size.
3. Add an issue at the top of `ISSUES` in `tools/updates.mjs`. Every item needs a date and a source you have read. Leave out anything you could not confirm.
4. Add the same milestones to `tools/infra.mjs`, raise `VER`, and build again. The page, the project links and the feed at `updates/feed.xml` are made from that list.

Stories are written in `index.html` (`ARTS`) and published as pages in `stories/`. `embed.html` is the card other websites can show; `partners/` makes the code for it.
