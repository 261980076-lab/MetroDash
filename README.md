# Metro Dash

**Developed by Arham**

[Play Metro Dash online](https://metro-dash-arham.vercel.app/) · [Play without WebGL](https://metro-dash-arham.vercel.app/?cpu=1)

Run along three coastal metro tracks, dodge oncoming trains, slide below signs and take the ramps onto train roofs. Play with arrow keys or swipe on a touch screen.

[Download the project](https://github.com/261980076-lab/MetroDash/archive/refs/heads/main.zip) and extract the ZIP. For instant offline play, open [Build/MetroDash.html](Build/MetroDash.html) from the extracted folder in Chrome or Edge.

Open [START_HERE.txt](START_HERE.txt) for Roman Urdu instructions. The original Unity 6000.7.1f1 project, package lock, launch scene, company name, application identifier and build shortcuts are retained. The controller in the scene loads the world when Play starts. The HTML game is a standalone WebGL and Canvas implementation of the same simulation. It does not require the Unity WebGL build module.

## Game and saves

The six runners are Mango, Nova, Pip, Bolt, Nori and Orbit. Four outfit palettes work on all runners. Each new profile receives 500 coins once. The Unity migration imports the original v1 wallet, best distance, missions, settings and owned outfit mask, adds the welcome grant once, and leaves the v1 record untouched. The browser uses localStorage. Unity uses PlayerPrefs. Private browsing or clearing site data may erase local progress.

The first four encounters introduce dodging, jumping, sliding and ramp access. Follow the coins. Speed and obstacle spacing depend on the selected difficulty and distance. A shield absorbs one hit for up to 18 seconds. Each golden coin adds exactly one coin. The server and both clients compute the score by multiplying whole metres by 1, 1.5 or 2, rounding down, then adding collected coins.

## How to run

- Open Build/MetroDash.html for local play. The browser selects a software renderer when WebGL is unavailable. The optional query parameter `?cpu=1` forces it.
- Run `python Backend/server.py` with Python 3.10+ from this folder for the local leaderboard and profile history. Open http://127.0.0.1:3000/ and select the trophy. The Windows launcher starts the same service. The server serves only the game and its API.
- Unity Hub can open this folder directly. Select MetroDash → Open game scene, then press Play. The editor connects to the local service on loopback when available. Clear Backend Url on the MetroDash Controller to disable requests. Release builds ignore plain HTTP URLs. For a release configure an HTTPS endpoint in the scene and place the service behind an appropriate HTTPS reverse proxy.

### If Unity stalls on GTAODepthPrefilter

The main project uses the Universal Render Pipeline. To generate a separate version using Unity’s Built-in Render Pipeline, run `python Source/Lite/package_lite.py` in the project folder. Extract `Build/MetroDash-Unity-Lite.zip` to a new folder and open MetroDashLite in Unity Hub. Choose MetroDash → Play Metro Dash. This keeps the main project intact.

## Hosting on Vercel

The Vercel project publishes `Build/MetroDash.html` as the home page on each push to main. The four functions in `api/` use `Backend/vercel.js` and a private Vercel Blob store. Connect a private store through Vercel Storage before deploying your own copy. Keep its read/write token in Vercel's environment settings. Production and preview use separate paths.

The hosted service saves guest stats, the last 20 runs, and the best score per player. It checks the last 256 run IDs for duplicates. It uses conditional writes to handle simultaneous runs. The browser still keeps the wallet, outfits and unlocked runners on the current device. Run `node --test Source/Tests/hosted.test.js` after `npm ci` to test without cloud credentials.

## Backend

Backend/server.py is a small private Python and SQLite service. A fresh database is created on first launch. The browser and Unity maintain independent, random guest credentials. The service stores a digest of the guest credential. Do not share the local credential. No email or password is required.

| Route | Result |
| --- | --- |
| GET /api/health | Service status |
| POST /api/runs | Accepts id, metres, coins and difficulty, validates bounds, computes the score and ignores duplicate event IDs |
| GET /api/profile | Guest totals and last 20 runs |
| GET /api/leaderboard | Top five best scores and current guest rank |

The three player endpoints take the X-Metro-Guest header with 32 random bytes encoded as 64 lowercase hex digits. Run IDs use 32 lowercase hex digits. The online client queues up to 100 unfinished submissions for retry at startup, after another run, or when the leaderboard opens. The standalone HTML file never contacts a server. Purchases, settings and unlocks are local. The leaderboard is for casual play. Both servers validate the reported numbers but trust the client to report what happened. Competitive play would require server-side gameplay validation, rate limits and account recovery.

## Source and checks

- Assets/RunnerGame.cs handles the Unity scene, legacy profile import and keyboard, mouse and touchscreen input.
- Assets/MetroDash/Scripts/RunGame.cs contains the shared game state, movement, collisions, camera, procedural route, animation and menus. Assets/Scripts contains the Unity renderers, sound and backend client.
- Assets/MetroDash/Resources/MetroDash contains the mesh data, texture atlas, shader, sprite coordinates and original instrumental loop. Source/Art includes the editable mesh and UI generators. Font licenses are in Source/Licenses.
- Source/Web/build.js translates the limited C# syntax of RunGame into the browser runtime. Source/Web/software.js implements depth-buffered CPU rendering of the same 3D models. After changing the core, run `npm ci` and `npm run build` using Node 22 or newer. The Unity project uses the included generated files directly.
- To run the simulation tests, compile Source/Tests/GameTests.cs and Assets/MetroDash/Scripts/RunGame.cs together as a console app. Source/Tests/browser.py runs browser and API checks with Python Playwright and Chromium. Set the CHROMIUM environment variable to the browser path if needed. Add `--cpu` to turn off WebGL. The tests use an isolated SQLite database.
- The C# simulation and browser builds were exercised in Cloud. The Unity runtime scripts were compiled separately against Unity 2021.3 reference assemblies with the legacy input branch. The actual Unity 6 editor, new Input System, URP shader compilation and Windows and Android builds must be verified with the project’s editor version.

## Cinematic graphics update

Four graphics presets (Low, Medium, High, Ultra). High/Ultra add track detailing and extra scenery; Low reduces scene density and resolution. Ultra is the default for this release; later explicit graphics choices are remembered without resetting coins, outfits or characters. The web renderer continuously adjusts scene resolution based on frame time, and skips geometry outside the camera. WebGL and the CPU fallback share the same meshes and controls. The 60 FPS target is device-dependent. Coins must be physically collected and count exactly once. There is no magnet or multiplier. Existing saved wallets and unlocks are unchanged.

## Challenge update

Hard is the default for new and returning players on this release. Easy and Normal remain selectable, and the new selection is remembered. Hard starts at 21 m/s and accelerates to 37 m/s, with more oncoming trains and a tighter sequence of obstacles. Wallet and character unlock data are unchanged.
