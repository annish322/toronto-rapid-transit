# The 3D city

How the 3D explorer works, what was wrong with the one it replaced, and how to rebuild its data.

## Source and its limits

City of Toronto, [3D Massing](https://open.toronto.ca/dataset/3d-massing/), multipatch geodatabase, 2026 release (published December 9, 2026). The City refreshes it once a year. Open Government Licence – Toronto.

- Coordinates are Web Mercator (EPSG:3857), heights in metres above sea level.
- **Heights above ground.** Surveyed buildings start at the ground. City Planning models start 10 m below it, which shows when their base is compared with the buildings next door, so `3-pack.mjs` takes 10 m off 3,721 of them. That gives 553 m for the CN Tower, 223 m for the TD Bank Tower and 239 m for Commerce Court West, the published heights. First Canadian Place comes out at 287 m, 11 m under its published height. `ground.json` corrects 2,008 surveyed buildings whose base is too low, by comparison with the building heights in the City's outline edition of the same release.
- 443,680 models in 165 layers. About 440,000 are measured buildings, half of them with real roof shapes. 3,422 are detailed models from City Planning, among them the CN Tower, Rogers Centre, City Hall and most of downtown.
- The City says the model is for illustration only and does not promise that it is complete or up to date. Some places are plain: **BMO Field is a solid block** in the City's data, with no pitch or stands.
- Models that hold a whole block are cut into the towers that stand apart. 93 models that appear in two layers, and 192 surveyed copies of buildings that also have a detailed model, are dropped. Result: 443,642 buildings.
- The model has no colours. Wall colours, windows and night lights are invented by `assets/city.js` from height and position. Only the buildings listed in `MAT` in `3-pack.mjs` have a material picked to resemble the real one.
- The ground is flat. Ravines and the Scarborough Bluffs are not raised or cut.
- Outside Toronto there are no buildings in the city view.

Streets, water, parks and railways come from OpenStreetMap through OpenFreeMap.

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

`assets/city-camera.js` owns every movement. `assets/city.js` is one custom WebGL 2 layer inside MapLibre; `assets/city-worker.js` downloads and unpacks its files off the main thread.

| Level | File | Holds | Used |
| --- | --- | --- | --- |
| a | `city/a.bin`, 0.9 MB | 14,487 tall or large buildings | Always in memory; the wide view |
| b | `city/13/x-y.bin`, 73 files, 13.0 MB | Every building, simplified | Within about 9 km of the camera |
| c | `city/15/x-y.bin`, 886 files, 33.9 MB | Every building with its roof | Within about 1.8 km |

Only what is in view is downloaded, nearest first, and a flight fetches its destination while it is on the way. A slow device loses reach, then shadows, then pixel density. Unused files leave memory beyond 300 MB (110 MB on phones). A file that fails is retried; if it keeps failing, the simpler level stays and a note offers to try again.

### File format

Gzip, then: number of buildings, then the byte length of six streams, then the streams. All numbers are variable-length integers; signed ones are zigzag coded.

1. For each building: cell (0 to 15), material, height, vertex count, triangle count
2. Its centre, as steps from the one before
3. to 5. Vertex x, y and z, as steps
6. Triangle corners, as steps

Lengths are in tenths of a metre. `a.bin` holds many of these, after a list of tile x, tile y and byte length.

## Rebuild

Needs Node 22.13 or later, 6 GB of disk and about 10 GB of memory. Download the multipatch file from the City, unzip it, and in this folder:

```
npm install
node 1-export.mjs <path to the .gdb folder>
node 2-shape.mjs 0 1
node 3-pack.mjs
```

Step 2 can be shared: `node 2-shape.mjs 0 5` to `4 5` run side by side in about a minute. Then raise `VER` in `tools/build.mjs`.

## Measured, December 27, 2026

Windows 11, RTX 4060 Ti, 1440 × 900, files served from the same computer. One frame, processor and graphics card together:

| View | Median | 95th percentile |
| --- | --- | --- |
| Whole city | 3.4 to 9.5 ms | 4.6 to 12.6 ms |
| Downtown, 1.9 million triangles | 4.6 ms | 5.5 ms |
| Union Station | 4.8 ms | 6.1 ms |
| CN Tower | 5.8 ms | 7.1 ms |
| Phone-sized view on the same computer | 2.7 ms | 3.6 ms |

60 frames a second allows 16.7 ms. Flights between downtown, Union Station, the CN Tower, North York and Scarborough: no stall over 50 ms, no frame without buildings, no unexpected turn. The point under the pointer drifts by up to 4 px over a normal zoom. City models in memory levelled off at 183 MB after 26 stops across the city.

Not tested: real phones, a physical trackpad, integrated graphics, Safari or Firefox, or a slow connection.
