# toronto-rapid-transit-explorer
Interactive Toronto rapid transit map and trip planner.

## Updating the data and pages

Run these in order:

1. `python tools/refresh.py` rebuilds the walking network, places and routes in `data/` from City of Toronto, TTC and OpenStreetMap sources.
2. `python tools/developments.py` rebuilds the development database (`data/dev.json`, `data/dev-detail.json`). It matches projects in the City's Development Pipeline to building permits by address. Read the rules at the top of the file before changing a stage.
3. `python tools/context.py` rebuilds the extra census figures and the Major Transit Station Areas.
4. `node tools/build.mjs` generates every page in `stations/`, `neighbourhoods/`, `development/`, `infrastructure/`, `compare/` and `research/`, the sitemap, and the menus and homes figures in `index.html`.

Edit the generators, not the generated pages. When a file in `assets/` or `data/` changes, raise `VER` in `tools/build.mjs` and `AVER` in `index.html` so browsers fetch the new copy.

Transit project status, dates and sources are written by hand in `tools/infra.mjs`. Change a status only with a source, and update `CHECKED` when you re-read them.
