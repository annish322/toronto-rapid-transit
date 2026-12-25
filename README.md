# toronto-rapid-transit-explorer
Interactive Toronto rapid transit map and trip planner.

## Updating the data and pages

`python tools/refresh.py` rebuilds `data/` from City of Toronto, TTC and OpenStreetMap sources. `node tools/build.mjs` then regenerates the pages in `stations/` and `neighbourhoods/`, the sitemap, and the homes figures in `index.html`. Edit the generator, not the generated pages.
